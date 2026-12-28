"use strict";
// Tide-line fighting is a temporary view of the player's actual quay.
// The construction mesh remains the source of truth for rooflines, paving
// and dyes. Never edit the save, roster, service network or tile objects.
Art.breaches = (() => {
  const { T, Form, pi, tau } = Art, B = FrostBorough, P = Art.parcels, F = B.curtain;
  const { abs, cos, sin, min, max, sqrt, floor } = Math;
  const battles = new WeakMap();
  const clamp = (n) => max(0, min(n, 1));
  const gold = 0xd6a762, steel = 0x495166, elm = 0x694631;
  const stone = [0xc6b8a9, 0x978e87, 0x7f7a77, 0x79776e, 0xb6a592];
  const paint = [0xc96343, 0x427f83, 0x48576f, 0x825773, 0xbe863a, 0x547058];
  const seed = Art.random;
  const matrix = new T.Matrix4(), offset = new T.Vector3(), size = new T.Vector3();
  const q = new T.Quaternion(), tilt = new T.Euler(), colour = new T.Color();
  function batch(root, name, geometry, material, count) {
    const mesh = new T.InstancedMesh(geometry, material, max(1, count));
    mesh.name = name;
    mesh.frustumCulled = mesh.visible = false;
    mesh.count = 0;
    root.add(mesh);
    return mesh;
  }
  function place(mesh, color, x, y, z, sx, sy, sz, rx, ry, rz) {
    if (!mesh || mesh.count >= mesh.instanceMatrix.count) return;
    matrix.compose(offset.set(x, y, z), q.setFromEuler(tilt.set(rx, ry, rz)), size.set(sx, sy, sz));
    mesh.setMatrixAt(mesh.count, matrix);
    if (color != null) mesh.setColorAt(mesh.count, colour.setHex(color));
    mesh.count++;
  }
  function upload(mesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  // Draw spans are sorted by address within each material. Copy an index
  // buffer only on its first casualty. Never allocate a new GL index on a
  // hit and never discard a shared material, its UVs or the picking table.
  function catalogue(d, r) {
    const by = new Map(), rows = [], gates = [];
    let area = 0;
    for (const site of r.sites) {
      if (site.k <= 0) continue;
      const tile = site.tile || d.net.cells[site.at];
      const [w, h] = B.sizeOf(site.k, tile.r);
      const lot = {
        site, w, h, tile, spans: [], broken: false, dark: false, marks: 0,
        mill: d.docks.userData.mills.get(site.at), hue: paint[tile.c] ?? paint[0],
      };
      by.set(site.at, lot);
      area += w * h;
      if (lot.mill) lot.turning = lot.mill.visible;
      if (site.k === F.gate) {
        lot.joins = lot.mask = d.net.fort.joins[site.at];
        for (let side = 0; side < 4; side++) {
          const yaw = (2 - side + tile.r) * pi / 2;
          gates.push({ lot, yaw, side, dx: sin(yaw), dz: cos(yaw), fall: 0 });
        }
      }
    }
    for (const { group } of d.docks.userData.blocks.values()) for (const mesh of group.children) {
      const { structures: spans, tall } = mesh.userData;
      if (!spans?.length && tall === undefined) continue;
      const g = mesh.geometry;
      const lamp = mesh.material === Art.lit(0).material || mesh.material === Art.spill || !!g.attributes.pane;
      const row = { g, lamp, atlas: mesh.material.map === Art.maps[0], spans: [], tall, start: g.drawRange.start, count: g.drawRange.count };
      rows.push(row);
      if (!spans) continue;
      for (let i = 0; i < spans.length; i += 3) {
        const lot = by.get(spans[i]);
        if (!lot) {
          // Courtyard furniture is stored before battle. Its span ends at
          // the paving boundary, which is never part of this cut. Keep the
          // same mask through nearby collapses and restore on return.
          if (d.docks.userData.network?.cells[spans[i]]?.k === 21) {
            row.furniture = true;
            row.spans.push({ lot: null, row, lo: spans[i + 1], hi: spans[i + 2] });
          }
          continue;
        }
        const entry = { lot, row, lo: spans[i + 1], hi: spans[i + 2] };
        lot.spans.push(entry);
        row.spans.push(entry);
      }
    }
    return { by, gates, rows, area };
  }
  function cut(row) {
    const g = row.g, buffer = g.index.array;
    const original = row.indices ??= buffer.slice();
    let start = 0, write = 0;
    for (const { lot, lo, hi } of row.spans) {
      if (lot && !lot.broken && !lot.gate && !(row.lamp && lot.dark)) continue;
      buffer.set(original.subarray(start, lo), write);
      write += lo - start;
      start = hi;
    }
    buffer.set(original.subarray(start), write);
    g.setDrawRange(0, write + (row.tall ?? original.length) - start);
    g.index.needsUpdate = true;
  }
  function scorch(span, level) {
    const { row, lo, hi } = span;
    if (row.lamp) return;
    const { color, position } = row.g.attributes;
    const initial = row.color ??= color.array.slice();
    // Heights and seams give a scorched cornice a different silhouette
    // on a high merchant's home than on a cottage sharing its material.
    const indices = row.indices || row.g.index.array;
    const a = position.array, b = color.array;
    for (let i = lo; i < hi; i++) {
      const p = 3 * indices[i];
      const h = a[p + 1];
      const soot = 0.218 + 0.069 * sin(a[p] * 3.6 + h) + 0.093 * cos(a[p + 2] * 2.46 - h * 2);
      const mask = clamp(0.3 + h * 0.41) * level * soot;
      b[p] = initial[p] * (1 - mask * 0.82);
      b[p + 1] = initial[p + 1] * (1 - mask * 1.07);
      b[p + 2] = initial[p + 2] * (1 - mask * 1.16);
    }
    color.needsUpdate = true;
  }
  function renew(d) {
    d.serial = (d.serial || 0) + 1;
    if (d.view.gl?.shadowMap) d.view.gl.shadowMap.needsUpdate = true;
    // A software scene has a retained colour AND depth target. Invalidate
    // once per group of changes, never once per projectile or rubble chip.
    if (d.cache) d.cache.key = "";
    if (d.pose && d.camera) Art.survey.position(d);
  }

  // The existing portcullis ends 2.618m above a passing cart. Slip the
  // sliding grate behind its teeth. Clip the top in the masonry pocket
  // instead of stretching its bars or sliding them through the roof.
  function grate(root, n) {
    if (!n) return null;
    const f = new Form();
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.266;
      f.box(steel, x, 1.507, 0, 0.074, 2.706, 0.086);
      f.box(0x394259, x, 0.231, 0, 0.128, 0.137, 0.139);
      const rim = [[x - 0.094, 0.251, 0], [x, 0.251, 0.092], [x + 0.094, 0.251, 0], [x, 0.251, -0.092]];
      for (let j = 0; j < 4; j++) f.face(j === 1 ? 0xb0b4ae : steel, [rim[j], [x, 0.024, 0], rim[(j + 1) % 4]]);
      for (const h of [0.473, 1.316, 2.171])
        f.box(i % 2 ? 0x855c2e : gold, x, h, 0, 0.108, 0.143, 0.162);
    }
    for (const h of [0.473, 1.316, 2.171]) {
      f.box(elm, 0, h, 0, 2.532, 0.121, 0.111);
      f.box(steel, 0, h + 0.048, 0, 2.526, 0.036, 0.123);
    }
    for (const s of [-1, 1]) {
      f.beam(steel, [0, 0.485, 0.096 * s], [0.79, 1.312, 0.096 * s], 0.046, 0.084);
      f.beam(steel, [0, 0.485, 0.096 * s], [-0.79, 1.312, 0.096 * s], 0.046, 0.084);
      f.box(gold, 0, 1.316, 0.096 * s, 0.414, 0.411, 0.051, 0, 0, pi * 0.25);
      f.box(0x70302a, 0, 1.316, 0.131 * s, 0.312, 0.309, 0.047, 0, 0, pi * 0.25);
      f.box(gold, 0, 1.316, 0.167 * s, 0.135, 0.132, 0.042, 0, 0, pi * 0.25);
    }
    const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = "varying float gateHeight;\n" + shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\ngateHeight = (instanceMatrix * vec4(transformed, 1.)).y;");
      shader.fragmentShader = "varying float gateHeight;\n" + shader.fragmentShader.replace("#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif (gateHeight > 2.72) discard;");
    };
    return batch(root, "九齿落闸", f.bake().children[0].geometry, material, n);
  }
  function lower(state, r, dt) {
    const mesh = state.shutters;
    if (!mesh) return;
    mesh.count = 0;
    for (const side of state.gates) {
      const { lot, dx, dz, yaw } = side;
      if (lot.broken || lot.mask & (1 << side.side)) continue;
      const { x, z, closed } = lot.site;
      // Look along the direction of each arch. A friendly patrol can
      // enter one side without lifting all four grates for its pursuers.
      let lift = false, occupied = false;
      if (closed) for (const u of r.guards) {
        if (u.hp <= 0 || u.y > 2.53) continue;
        const a = u.x - x, b = u.z - z;
        const distance = a * dx + b * dz - 1.339, normal = abs(distance);
        if (abs(a * dz - b * dx) > 1.316 || normal > 2.152) continue;
        if (normal <= 0.872) occupied = lift = true;
        else if (distance * (u.vx * dx + u.vz * dz) < 0) lift = true;
      }
      const shut = !!closed && !lift;
      if (state.reduced || occupied || !dt && side.set !== shut) side.fall = +shut;
      else side.fall = clamp(side.fall + (shut ? 2.361 : -5.825) * dt);
      side.set = shut;
      if (!side.fall) continue;
      const u = side.fall;
      // Gravity takes up the slack, then the teeth rebound against the sill.
      const bounce = u > 0.83 ? Math.sin((u - 0.83) / 0.17 * pi) * 0.081 : 0;
      const height = 0.047 + 2.697 * (1 - min(1, u / 0.83) ** 2) + bounce;
      place(mesh, null, x + dx * 1.339, height, z + dz * 1.339, 1, 1, 1, 0, yaw, 0);
    }
    upload(mesh);
  }

  // Broken masonry and roofing keep the same local atlas as the town.
  // One irregular coping stone, one slivered board and a soot mask batch
  // all the ruins. Leave both axial paths clear on multi-cell structures.
  function brick() {
    const f = new Form(), tile = Art.tile(2, 0xeeeeea);
    const rim = [[-0.49, -0.38], [-0.38, -0.5], [0.35, -0.48], [0.47, -0.33],
      [0.5, 0.341], [0.256, 0.5], [-0.401, 0.435], [-0.483, 0.32]];
    const corner = (i, up) => {
      const [x, z] = rim[i % 8], factor = up ? 0.854 : 1;
      return [x * factor, up ? 0.416 + 0.106 * sin(i % 8 * 5.61) : -0.5, z * factor];
    };
    for (let i = 0; i < 8; i++) {
      const a = corner(i, true), b = corner(i + 1, true);
      f.face(tile, [corner(i, false), a, b, corner(i + 1, false)], undefined, [0.49, 0.841, 0.911, 0.47]);
      f.face(tile, [b, a, [0, 0.519, 0]], [b, a, [0, 0.519, 0]].map(([x, , z]) => [x + 0.5, z + 0.5]));
    }
    return f.bake().children[0].geometry;
  }
  // A windmill occupies only the first quadrant of its rotated field.
  // The other three leave stubble, broken rails and split grain heads.
  // A public garden leaves its stone planters and scattered blossom.
  function planting(layers, x, z, garden, rng) {
    const [rocks, beams, ash] = layers;
    for (let k = 0; k < 4; k++) {
      const dx = k & 1 ? 1 : -1, dz = k & 2 ? 1 : -1;
      const u = x + dx * (1.151 + 0.147 * rng());
      const v = z + dz * (1.184 + 0.119 * rng());
      place(ash, null, u, 0.142, v, 2.013, 2.733, 1, -pi / 2, 0, 0);
      if (garden) {
        place(rocks, 0xbbb3a6, u, 0.197, v, 0.927, 0.351, 0.521, 0, rng() * 0.321, 0.197);
        place(beams, 0x6b492d, u, 0.322, v, 0.126, 0.744, 0.187, rng() * 0.397, 0, dx * 0.56);
        place(beams, 0xaf7142, u - dx * 0.113, 0.362, v, 0.714, 0.113, 0.149, 0, 0.796, -dx * 0.423);
      } else {
        place(rocks, 0xb3803f, u, 0.146, v, 0.551, 0.132, 0.916, 0, rng() * pi, 0.133);
        place(beams, 0x986440, u, 0.33, v, 0.113, 0.697, 0.163, dz * 0.36, dx * 0.362, rng());
        place(beams, 0xaf8753, u, 0.228, v, 1.122, 0.092, 0.115, 0, dx * dz * 0.656, rng() * 0.414);
        place(beams, 0xc69957, u, 0.141, v, 1.147, 0.078, 0.091, 0, dx * dz * 0.336, 0.192);
      }
    }
    for (let k = 0; k < 19; k++) {
      const u = x + (k & 1 ? 1 : -1) * (0.88 + rng() * 0.581);
      const v = z + (k & 2 ? 1 : -1) * (0.737 + rng() * 0.751);
      if (garden) {
        const leaf = k < 11;
        const hue = leaf ? k % 2 ? 0x658546 : 0x828d2b : k % 2 ? 0xe38190 : 0xf1bf8f;
        place(rocks, hue, u, leaf ? 0.316 : 0.404, v, leaf ? 0.331 : 0.151, 0.173, 0.287, 0, rng() * tau, rng());
      } else {
        place(rocks, k % 3 ? 0xf0c066 : 0x848633, u, 0.154, v,
          0.071 + rng() * 0.106, 0.104, 0.576, rng() * 0.3, rng() * pi, rng());
      }
    }
  }
  function ruins(state) {
    if (!state.ruin) {
      const solid = () => new T.MeshLambertMaterial({ map: Art.maps[0], vertexColors: true, side: T.DoubleSide });
      const soot = new T.MeshBasicMaterial({ map: Art.haze, transparent: true, depthWrite: false,
        color: 0x1b100e, opacity: 0.916, polygonOffset: true, polygonOffsetUnits: -1 });
      const f = new Form();
      f.box(Art.tile(0, 0xf1e8dd), 0, 0, 0, 1, 1, 1);
      const { root, area } = state;
      state.ruin = [
        batch(root, "崩落石块", brick(), solid(), area * 23),
        batch(root, "断梁残瓦", f.bake().children[0].geometry, solid(), area * 15),
        batch(root, "烟熏地基", new T.PlaneGeometry(1, 1), soot, area * 5),
      ];
    }
    const [rocks, beams, ash] = state.ruin;
    rocks.count = beams.count = ash.count = 0;
    for (const lot of state.by.values()) {
      if (!lot.broken) continue;
      const { site, w, h, hue } = lot;
      const keep = F.fort(lot.tile), gate = site.k === F.gate;
      const rng = seed(398 * site.at + 517);
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const x = site.x + (i - (w - 1) * 0.5) * B.cell;
        const z = site.z + (j - (h - 1) * 0.5) * B.cell;
        place(ash, null, x, 0.127, z, 5.321, 5.321, 1, -pi / 2, 0, 0);
        const turn = lot.tile.r;
        const mill = i === Number(turn > 1) && j === Number(turn === 1 || turn === 2);
        if (site.k === 10 || site.k === 4 && !mill) {
          planting(state.ruin, x, z, site.k === 10, rng);
          continue;
        }
        for (let k = 0; k < 23; k++) {
          const a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1;
          const base = k < 4, high = k >= 4 && k < 8;
          const span = base ? (keep ? 0.813 : 0.696) : high ? 0.628 : 0.188 + rng() * 0.331;
          const y = base ? 0.457 : high ? 0.34 : span * 0.673;
          const dx = base || high ? 1.173 + rng() * 0.149 : 0.647 + rng() * 0.86;
          const dz = base || high ? 1.177 + rng() * 0.135 : 0.685 + rng() * 0.855;
          const ink = k === 5 || k === 7 ? hue : stone[floor(rng() * stone.length)];
          place(rocks, ink, x + a * dx, (high ? 0.49 : 0.096) + y * 0.48, z + b * dz,
            span, y, span * 0.826, rng() * 0.42, rng() * pi, rng() * 0.496 - 0.22);
        }
        for (let k = 0; k < 4; k++) {
          const a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1;
          const h = 0.381 + rng() * 0.171;
          place(ash, null, x + a * 1.214, 0.142, z + b * 1.209, 2.958, 2.981, 1, -pi / 2, 0, 0);
          place(beams, gate ? steel : 0xc89a79, x + a * 1.111, h, z + b * 1.169,
            1.563, gate ? 0.124 : 0.191, 0.194, 0, a * b * 0.793, a * 0.422);
          place(beams, k === 3 ? 0xb9a189 : hue, x + a * (0.98 + rng() * 0.211), h + 0.197, z + b * 1.191,
            0.424, 0.084, 0.618, 0.295, rng() * pi, 0.493);
          place(beams, 0x9c735a, x + a * 0.691, h * 0.614, z + b * 1.517,
            1.332, 0.114, 0.134, 0.472, 0.122, a * 0.313);
        }
        const u = rng() < 0.5 ? -1 : 1, v = rng() < 0.5 ? -1 : 1;
        for (let n = 0; n < 3; n++)
          place(beams, gate ? steel : n ? 0x755446 : 0xab8162,
            x + u * (1.131 + n * 0.231), 0.551, z + v * 1.247,
            gate ? 0.079 : 0.164, 1.294 - n * 0.172, gate ? 0.093 : 0.186, v * (0.349 + 0.104 * n), 0, u * 0.26);
      }
    }
    for (const layer of state.ruin) upload(layer);
  }

  // Reunite the split normals of the same timber or stone. Otherwise
  // individual triangles would fold apart, even splitting a roof tile in
  // half. Work only on the fallen address, once at the moment of failure.
  function courses(points, vertices) {
    const groups = new Int32Array(vertices / 3), shared = new Map();
    function find(i) {
      while (groups[i] !== i) {
        groups[i] = groups[groups[i]];
        i = groups[i];
      }
      return i;
    }
    for (let i = 0; i < groups.length; i++) {
      groups[i] = i;
      for (let v = i * 9; v < i * 9 + 9; v += 3) {
        const key = (Math.round(points[v] * 4096) * 131072 + Math.round(points[v + 1] * 4096)) *
          131072 + Math.round(points[v + 2] * 4096);
        const before = shared.get(key);
        if (before === undefined) shared.set(key, i);
        else groups[find(i)] = find(before);
      }
    }
    const box = new Map(), pivots = new Float32Array(vertices * 4);
    for (let i = 0; i < groups.length; i++) {
      const id = groups[i] = find(i);
      if (!box.has(id)) box.set(id, [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      const bounds = box.get(id);
      for (let v = i * 9; v < i * 9 + 9; v += 3) for (let k = 0; k < 3; k++) {
        bounds[k] = min(bounds[k], points[v + k]);
        bounds[k + 3] = max(bounds[k + 3], points[v + k]);
      }
    }
    for (let i = 0; i < vertices; i++) {
      const a = box.get(groups[floor(i / 3)]);
      for (let k = 0; k < 3; k++) pivots[4 * i + k] = (a[k] + a[k + 3]) * 0.5;
      pivots[4 * i + 3] = (a[4] - a[1]) * 0.5;
    }
    return pivots;
  }
  const rotation = `
    attribute vec4 course;
    uniform float age;
    mat2 rotateCourse(float a) {
      float co = cos(a), si = sin(a);
      return mat2(co, si, -si, co);
    }
  `;
  const angles = `
    #include <beginnormal_vertex>
    float phase = .5 + .49 * sin(dot(course.xyz, vec3(27.43, 17.08, 119.79)));
    float t = max(0., age - .053 * phase - .011 * course.y);
    float spin = (phase * 2. - 1.) * 1.16 * t;
    mat2 tip = rotateCourse(spin);
    mat2 yaw = rotateCourse(t * (.41 - .69 * phase));
    objectNormal.xy = tip * objectNormal.xy;
    objectNormal.xz = yaw * objectNormal.xz;
  `;
  const tumble = `
    #include <begin_vertex>
    vec3 localPart = position - course.xyz;
    localPart.xy = tip * localPart.xy;
    localPart.xz = yaw * localPart.xz;
    float clearance = max(course.y - course.w - .077, 0.);
    float groundTime = sqrt(clearance / 23.5);
    float dropHeight = min(clearance, 23.5 * t * t);
    float settle = smoothstep(.01, .281, t - groundTime);
    vec2 side = normalize(course.xz + vec2(.25, .21)) * (.236 + phase * .663);
    transformed = course.xyz + (1. - settle) * localPart;
    transformed.xz += side * t;
    transformed.y = max(.074, transformed.y - dropHeight - course.w * settle);
  `;
  function shatter(state, lot, start) {
    if (state.reduced || state.shards.length >= (state.fast ? 2 : 5)) return;
    const parts = lot.spans.filter(({ row }) => !row.lamp);
    const n = parts.reduce((total, span) => total + span.hi - span.lo, 0);
    if (!n || n > (state.fast ? 85000 : 186000)) return;
    const geo = new T.BufferGeometry(), phase = { value: 0 };
    const points = new Float32Array(n * 3), normals = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3), uv = new Float32Array(n * 2).fill(-1);
    const { x, z } = lot.site;
    let j = 0;
    for (const { row, lo, hi } of parts) {
      const g = row.g, indices = row.indices || g.index.array;
      const p = g.attributes.position.array, normal = g.attributes.normal.array, dye = g.attributes.color.array;
      for (let i = lo; i < hi; i += 3) {
        for (let k = 0; k < 3; k++, j++) {
          const source = 3 * indices[i + k];
          for (let d = 0; d < 3; d++) {
            points[j * 3 + d] = p[source + d] - (d === 0 ? x : d === 2 ? z : 0);
            colors[j * 3 + d] = dye[source + d] * 0.816;
            normals[j * 3 + d] = normal[source + d];
          }
          if (row.atlas) {
            uv[j * 2] = g.attributes.uv.getX(indices[i + k]);
            uv[j * 2 + 1] = g.attributes.uv.getY(indices[i + k]);
          }
        }
      }
    }
    geo.setAttribute("position", new T.BufferAttribute(points, 3));
    geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    geo.setAttribute("course", new T.BufferAttribute(courses(points, n), 4));
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    const surface = new T.MeshLambertMaterial({ map: Art.maps[0], vertexColors: true, side: T.DoubleSide });
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.age = phase;
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>",
        "diffuseColor.rgb *= mix(vec3(.68), texture2D(map, vMapUv).rgb, step(0., vMapUv.x));");
      shader.vertexShader = rotation + shader.vertexShader
        .replace("#include <beginnormal_vertex>", angles)
        .replace("#include <begin_vertex>", tumble);
    };
    const shell = new T.Mesh(geo, surface);
    shell.position.set(x, 0, z);
    shell.name = "坍塌 · " + lot.site.at;
    state.root.add(shell);
    state.shards.push({ shell, phase, start });
  }
  function shards(state, time) {
    const list = state.shards;
    for (let i = list.length - 1; i >= 0; i--) {
      const part = list[i];
      part.phase.value = max(0, time - part.start);
      if (state.reduced || part.phase.value >= 0.943) {
        Art.release(part.shell);
        list.splice(i, 1);
      }
    }
  }

  function clouds(root, n) {
    const smoke = new T.PlaneGeometry(1, 1);
    smoke.setAttribute("dissolve", new T.InstancedBufferAttribute(new Float32Array(n), 1));
    const ink = new T.MeshBasicMaterial({
      map: Art.haze, depthWrite: false, transparent: true, opacity: 0.84, side: T.FrontSide,
    });
    ink.onBeforeCompile = (shader) => {
      shader.vertexShader = "attribute float dissolve; varying float fogFade;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfogFade = dissolve;");
      shader.fragmentShader = "varying float fogFade;\n" + shader.fragmentShader.replace("#include <opaque_fragment>",
        "diffuseColor.a *= fogFade;\n#include <opaque_fragment>");
    };
    return batch(root, "灰泥尘烟", smoke, ink, n);
  }
  function particles(state) {
    const { root, fast } = state;
    const n = fast ? 48 : 96;
    state.flakes = [
      batch(root, "翻落碎石", new T.IcosahedronGeometry(0.49), new T.MeshLambertMaterial(), n),
      batch(root, "迸裂木屑", new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), n),
      batch(root, "崩口火星", new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), n),
      clouds(root, n),
    ];
    for (const mesh of state.flakes) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  function burst(state, e, lot) {
    const fall = e.kind === "fall", mend = e.kind === "mend";
    const fort = lot && F.fort(lot.tile);
    // The strike event carries a vector from attacker to building centre.
    // Move the dust back to the exposed facade. A large workshop's cells
    // still constitute a single target, a single repair and a single fall.
    const extent = !lot ? 0 : 1.48 / max(abs(e.vx) / lot.w, abs(e.vz) / lot.h, 0.2);
    const x = e.x - (fall ? 0 : (e.vx || 0) * extent);
    const z = e.z - (fall ? 0 : (e.vz || 0) * extent) - (lot ? 0 : 1.726);
    const rng = seed(e.id * 765 + 811);
    const amount = state.fast ? (fall ? 35 : mend ? 6 : 9) : (fall ? 60 : mend ? 9 : 15);
    if (!state.flakes) particles(state);
    const maxCount = state.fast ? 150 : 296;
    const chips = state.chips;
    for (let i = 0; i < amount && chips.length < maxCount; i++) {
      const kind = mend ? 2 : i % 5 === 0 ? 3 : i % 5 === 1 ? 2 : +(rng() < (fort ? 0.19 : 0.54));
      const hot = kind === 2, mist = kind === 3;
      const wind = rng() * tau, spread = fall ? 0.34 + rng() * 1.177 : 0.383 * rng();
      const angle = wind + rng() - 0.5, radius = 0.083 + rng() * 0.219;
      const speed = (hot ? 4.731 : mist ? 0.674 : 1.511) * (0.25 + rng());
      const origin = mist ? (fall ? 0.57 + rng() * 1.07 : e.y) : fall ? 0.551 + rng() * (fort ? 3.321 : 2.479) : e.y;
      const y = origin + (rng() - 0.47) * 0.357;
      const v = (mend ? 1.13 : hot ? 3.793 : 1.229) * (0.658 + rng());
      const tint = mend ? 0x81ffe0 : mist ? (fort ? 0xb4aba3 : 0xc7a382) :
        hot ? (i % 2 ? 0xffd581 : 0xff8f3c) : kind === 1 ? (i % 3 ? 0x9f6239 : 0xe6a758) :
        i % 3 && lot ? lot.hue : stone[floor(rng() * stone.length)];
      const floorY = 0.126 + radius * 0.17;
      const impact = sqrt(v * v + 29.18 * max(0, y - floorY));
      chips.push({
        kind, tint, x: x + spread * sin(wind), y, z: z + spread * cos(wind),
        radius, spin: rng() * 15.26 - 7.63, vx: sin(angle) * speed, vz: cos(angle) * speed, v,
        start: e.time + (fall ? 0.29 : 0.069) * rng(), impact: (v + impact) / 14.59,
        floorY, rebound: impact * (0.212 + rng() * 0.183),
        span: mist ? 1.489 + rng() * 0.53 : hot ? 0.275 + rng() * 0.319 : 1.241 + rng() * 0.411,
      });
    }
  }
  function spray(state, d, r) {
    const events = r.events;
    if (events?.length && events[events.length - 1].id > state.seq) {
      for (const e of events) {
        if (e.id <= state.seq) continue;
        state.seq = e.id;
        if (e.side !== "place" || state.reduced || r.time - e.time > 0.74) continue;
        const lot = state.by.get(e.at);
        if (e.kind === "mend" || e.kind === "fall" || (e.kind === "dent" && !lot?.broken))
          burst(state, e, lot);
      }
    }
    const list = state.chips;
    if (!list.length) return;
    const meshes = state.flakes;
    for (const mesh of meshes) mesh.count = 0;
    let keep = 0;
    for (const p of list) {
      const t = r.time - p.start;
      if (t >= p.span || state.reduced) continue;
      list[keep++] = p;
      if (t < 0) continue;
      const mesh = meshes[p.kind], phase = t / p.span;
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      if (p.kind === 3) {
        const w = (2.316 + 0.945 * p.radius) * (0.531 + phase * 1.971);
        const pos = offset.set(p.x + p.vx * t, p.y + t * (1.738 + p.radius), p.z + p.vz * t);
        const cam = d.camera?.quaternion;
        matrix.compose(pos, cam || q.identity(), size.set(w, w * 0.779, w));
        mesh.setMatrixAt(mesh.count, matrix);
        mesh.geometry.attributes.dissolve.setX(mesh.count, clamp(phase * 11) * (1 - phase) ** 1.59);
        mesh.setColorAt(mesh.count++, colour.setHex(p.tint));
        continue;
      }
      // Gravity, one inelastic bounce and a short roll. Compute from the
      // event age, so a 15 fps PC never tunnels through the street deck.
      const bounce = max(0, t - p.impact);
      const fly = min(p.impact, t);
      const roll = min(bounce, 2 * p.rebound / 14.59);
      const advance = fly + roll * 0.446;
      const x = p.x + p.vx * advance, z = p.z + p.vz * advance;
      const y = bounce > 0 ? p.floorY + p.rebound * roll - 7.295 * roll * roll :
        p.y + p.v * fly - 7.295 * fly * fly;
      const s = p.radius * clamp((1 - phase) * 4);
      if (p.kind === 2) {
        const spark = 0.027 * (1 - phase);
        place(mesh, p.tint, x, y, z, spark, s * 0.521, spark, -p.vz * 0.214, 0, p.vx * 0.214);
      } else if (p.kind === 1) {
        place(mesh, p.tint, x, y, z, s * 1.312, s * 0.212, s * 0.16,
          p.spin * advance, p.v * advance, p.spin * advance * clamp(1 - bounce * 3.6));
      } else place(mesh, p.tint, x, y, z, s, s * 0.697, s * 0.851,
        p.v * advance, p.spin * advance, advance * 3.763);
    }
    list.length = keep;
    meshes[3].geometry.attributes.dissolve.needsUpdate = true;
    for (const mesh of meshes) upload(mesh);
  }

  function crossing(state, lot, r, power) {
    let joins = lot.joins;
    if (!joins) return false;
    // A former connection may have fallen during this same volley.
    // Consult the already-resolved snapshot, not the order of rendering.
    for (let side = 0; side < 4; side++) {
      if (!(joins & (1 << side))) continue;
      const other = B.around[lot.site.at][side];
      if (!r.by.get(other)?.hp) joins &= ~(1 << side);
    }
    if (joins === lot.mask && (!lot.gate || !power)) return false;
    if (lot.gate) {
      Art.release(lot.gate);
      lot.gate = null;
    }
    lot.mask = joins;
    if (!lot.broken && joins !== lot.joins) {
      const gate = P.gatehouse(lot.tile, joins, !lot.dark);
      gate.position.set(lot.site.x, 0, lot.site.z);
      gate.rotation.y = lot.tile.r * pi / 2;
      gate.name = "重开闸洞 · " + lot.site.at;
      state.root.add(gate);
      lot.gate = gate;
    }
    return true;
  }
  function rebuild(state, d, r) {
    let changed = false, rubble = false, fire = false;
    const dirty = state.dirty;
    if (state.first) for (const row of state.rows) {
      if (row.furniture) {
        dirty.add(row);
        changed = true;
      }
      if (row.tall === undefined) continue;
      row.g.setDrawRange(0, row.tall);
      changed = true;
    }
    for (const lot of state.by.values()) {
      const site = lot.site;
      const broken = site.hp <= 0;
      const dark = F.fort(lot.tile) && !site.supplied;
      const power = lot.dark !== dark;
      lot.dark = dark;
      let mask = power;
      if (lot.broken !== broken) {
        if (broken) {
          if (lot.gate) {
            Art.release(lot.gate);
            lot.gate = null;
          }
          if (site.down < 0.618) shatter(state, lot, r.time - site.down);
        }
        lot.broken = broken;
        if (lot.mill) lot.mill.visible = !broken && lot.turning;
        rubble = mask = true;
      }
      if (site.k === F.tower && (mask || state.first)) fire = true;
      if (!broken && site.k === F.gate && crossing(state, lot, r, power)) mask = true;
      if (mask) {
        for (const span of lot.spans) dirty.add(span.row);
        changed = true;
      }
      if (broken) continue;
      const marks = site.hp <= site.max * 0.286 ? 2 : site.hp <= site.max * 0.637 ? 1 : 0;
      if (lot.marks !== marks) {
        for (const span of lot.spans) scorch(span, marks);
        lot.marks = marks;
        changed = true;
      }
    }
    state.first = false;
    for (const row of dirty) cut(row);
    dirty.clear();
    if (rubble) ruins(state);
    if (fire && d.sally) d.sally.flameRevision = (d.sally.flameRevision || 0) + 1;
    if (changed) renew(d);
  }
  function drop(d) {
    const state = battles.get(d);
    if (!state) return;
    battles.delete(d);
    for (const row of state.rows) {
      const g = row.g;
      if (row.indices) {
        g.index.array.set(row.indices);
        g.index.needsUpdate = true;
      }
      if (row.indices || row.tall !== undefined) g.setDrawRange(row.start, row.count);
      if (row.color) {
        g.attributes.color.array.set(row.color);
        g.attributes.color.needsUpdate = true;
      }
    }
    for (const lot of state.by.values()) if (lot.mill) lot.mill.visible = lot.turning;
    Art.release(state.root);
    renew(d);
  }
  function step(d, r, dt) {
    if (!r || !d.life || !d.docks) return drop(d);
    const version = d.docks.userData.version;
    let state = battles.get(d);
    if (!state || state.r !== r || state.version !== version || state.docks !== d.docks || state.root.parent !== d.life) {
      if (state) drop(d);
      const root = new T.Group();
      root.name = "南堤 · 破口与落闸";
      root.position.y = P.worldY - d.life.position.y;
      d.life.add(root);
      state = {
        ...catalogue(d, r), root, r, docks: d.docks, version,
        first: true, dirty: new Set(), shards: [], chips: [], seq: -1,
      };
      state.shutters = grate(root, state.gates.length);
      battles.set(d, state);
    }
    state.fast = d.view.software || d.view.quality === "fast";
    // When the final blow ends a wave only rubble may remain on the
    // planning board. A tactical pause during a live wave freezes instead.
    state.reduced = d.view.feedback === 0 || r.phase !== "live";
    rebuild(state, d, r);
    lower(state, r, max(0, dt));
    shards(state, r.time);
    spray(state, d, r);
  }
  return { step, drop };
})();
