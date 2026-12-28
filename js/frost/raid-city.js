"use strict";
// The quay is copied from the player's ledger once, when the alarm is
// sounded. All positions below are in metres from the I1 bridgehead.
Art.raidCity = (() => {
  const { T, Form, pi, tile, lit, alloy, random } = Art,
    B = FrostBorough,
    P = Art.parcels;
  const { sin, cos, max, min, abs, floor, round } = Math;
  const { ashlar, granite, cut, post, oak, pine, char, iron, trim, bronze } = Art.townKit;
  const sides = [-1, 1],
    half = B.cell / 2,
    origin = B.point(B.gate).z,
    state = new WeakMap();
  const black = alloy(0x292f39),
    copper = alloy(0xc17843),
    brass = alloy(0xe9b25d),
    lapis = tile(0, 0x315870),
    gold = lit(0xffbf60),
    wick = lit(0xffe7a9);
  const local = (at) => {
    const p = B.point(at);
    return { x: p.x, z: p.z - origin };
  };
  const raised = new T.Vector3();

  // Store the silhouette of each roof from the fixed orthographic
  // boom, including every overhang and gable. A sloping roof is not a
  // box of its full height. A small lane beside a spire should stay
  // visible right up to the point where the spire actually meets it.
  const incline = 23 / 18.23,
    perMetre = 4,
    bins = 48;
  function sample(row, j, q, z) {
    if (j < 0 || j >= bins) return;
    row.far[j] = min(row.far[j], q);
    row.near[j] = max(row.near[j], q);
    row.edge[j] = max(row.edge[j], z);
  }
  function profile(row, geom, begin, end) {
    const p = geom.attributes.position.array,
      a = geom.index.array;
    for (let i = begin; i < end; i++) {
      const k = 3 * a[i],
        h = p[k + 1];
      if (h < 0.23) continue;
      const u = (p[k] - row.x) * perMetre + bins / 2,
        z = p[k + 2] - origin,
        q = z - h * incline;
      let col = floor(u);
      sample(row, col, q, z);
      const m = 3 * a[i % 3 === 2 ? i - 2 : i + 1];
      const v = (p[m] - row.x) * perMetre + bins / 2;
      if (floor(v) === col) continue;
      const depth = p[m + 2] - origin,
        dq = depth - p[m + 1] * incline - q;
      const step = v > u ? 1 : -1;
      for (let e = col + (step > 0 ? 1 : 0); (v - e) * step > 0; e += step) {
        const t = (e - u) / (v - u);
        const cast = q + t * dq,
          front = z + t * (depth - z);
        sample(row, col, cast, front);
        col += step;
        sample(row, col, cast, front);
      }
    }
  }
  function crosses(row, p, margin, door) {
    const a = max(0, floor((p.x - row.x - margin) * perMetre + bins / 2)),
      b = min(bins - 1, floor((p.x - row.x + margin) * perMetre + bins / 2));
    const eyes = p.z - (p === door ? 2.35 : p.kind === 2 ? 2.47 : 1.89) * incline;
    const toe = p.z - 0.172 + (row.hidden ? 0.27 : 0);
    for (let j = a; j <= b; j++) {
      if (row.edge[j] < p.z - 0.026 || row.far[j] > toe || row.near[j] < eyes) continue;
      return true;
    }
    return false;
  }

  // No engines are firing in the lanes. If a district carries a battery
  // of like machines, draw one copy of each joint for the whole battery.
  // Matrices include the player's orientation and the real resting angle
  // of all five cables. Do this on the raid copy only, never on F6's rigs.
  function batteries(docks, stamp) {
    const machines = docks.userData.trebuchets;
    if (machines.size < 2) return;
    const grades = new Map();
    for (const [at, obj] of machines) {
      const level = obj.userData.grade;
      if (!grades.has(level)) grades.set(level, []);
      grades.get(level).push({ at, obj });
    }
    const seat = new T.Matrix4(),
      cable = new T.Matrix4(),
      basis = new T.Matrix4();
    docks.updateWorldMatrix(true, true);
    for (const list of grades.values()) {
      if (list.length < 2) continue;
      const base = list[0].obj,
        inv = base.matrixWorld.clone().invert();
      const bank = new T.Group();
      bank.name = "Engines at rest";
      base.traverseVisible((src) => {
        if (!src.isMesh) return;
        const count = src.isInstancedMesh ? src.count : 1,
          n = list.length * count;
        const batch = new T.InstancedMesh(src.geometry.clone(), src.material, n);
        batch.castShadow = src.castShadow;
        batch.receiveShadow = src.receiveShadow;
        // The low-tier follow lens must retain the instance transform.
        batch.userData.solidGround = true;
        const ids = new Uint8Array(n);
        seat.multiplyMatrices(inv, src.matrixWorld);
        let i = 0;
        for (const { at, obj } of list)
          for (let j = 0; j < count; j++) {
            basis.multiplyMatrices(obj.matrix, seat);
            if (src.isInstancedMesh) {
              src.getMatrixAt(j, cable);
              basis.multiply(cable);
            }
            batch.setMatrixAt(i, basis);
            ids[i++] = at + 1;
          }
        stamp(batch, ids, true);
        bank.add(batch);
      });
      docks.add(bank);
      for (const { at, obj } of list) {
        machines.delete(at);
        Art.release(obj);
      }
    }
  }

  // The street panorama stores ownership in alpha. Add lanterns to
  // colour as usual but leave that channel alone. Otherwise a glow
  // across open water can falsely grow a house's cache to map size.
  function preserveTag(m) {
    m.blending = T.CustomBlending;
    m.blendSrc = T.SrcAlphaFactor;
    m.blendDst = T.OneFactor;
    m.blendSrcAlpha = T.ZeroFactor;
    m.blendDstAlpha = T.OneFactor;
  }
  // Keep the lot id in one extra byte per vertex. A batch may contain
  // roofs from 25 plots, so lifting an entire mesh would open a false
  // passage through every building in that part of the city. Exterior
  // paving, the foundation and knee walls remain in both passes.
  function occluders(docks, raid) {
    const sentries = new Set((raid.stations || []).map((u) => u.i));
    const mode = { value: 0 },
      mask = { value: new Float32Array(224) },
      rows = [];
    for (const t of raid.tiles) {
      if (!t.k || t.k === 21) continue;
      const p = P.center(t),
        [w, d] = B.sizeOf(t.k, t.r);
      rows.push({
        id: t.at + 1,
        x: p.x,
        z: p.z - origin,
        rx: w * half,
        rz: d * half,
        top: sentries.has(t.at) ? 8.218 : Art.survey.crown(t),
        hidden: false,
        target: t.at === raid.at,
        rig: sentries.has(t.at) || t.k === 19 || t.k === 4,
        far: new Float32Array(bins).fill(Infinity),
        near: new Float32Array(bins).fill(-Infinity),
        edge: new Float32Array(bins).fill(-Infinity),
      });
    }
    const slots = Array(224);
    for (const row of rows) slots[row.id] = row;
    const materials = new Map();
    function stamp(mesh, ids, instanced = false) {
      // These lots already own a sightline shutter. A second generic
      // cut around the portrait centre would carve the facade behind
      // a guard, even if the whole wall faces away from the lens.
      // Keep the shared lamp glass in the same close-camera cut as
      // its street posts when software applies the reduced depth pass.
      mesh.userData.ownShutter = !mesh.material.isMeshBasicMaterial;
      const geom = mesh.geometry;
      geom.setAttribute(
        "dockLot",
        instanced ? new T.InstancedBufferAttribute(ids, 1) : new T.BufferAttribute(ids, 1),
      );
      const mat = mesh.material;
      if (!materials.has(mat)) {
        const copy = mat.clone();
        if (mat.defines) copy.defines = { ...mat.defines };
        copy.userData.sharedMap = true;
        if (mat.transparent && mat.blending === T.AdditiveBlending) preserveTag(copy);
        const base = mat.onBeforeCompile,
          key = mat.customProgramCacheKey();
        copy.customProgramCacheKey = () => key + "|quay-mask";
        copy.onBeforeCompile = function (shader, renderer) {
          base.call(this, shader, renderer);
          shader.uniforms.raidMode = mode;
          const door = raid.door;
          shader.uniforms.raidGate = { value: new T.Vector4(door.x, door.z, raid.at + 1, cos(door.angle)) };
          shader.uniforms.raidCut = mask;
          shader.vertexShader =
            `
            uniform vec4 raidCut[56];
            attribute float dockLot; varying vec2 raidPlace;
            varying vec3 raidMark;
          ` +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              `
            #include <begin_vertex>

            int lot=int(dockLot+.5);
            vec4 localPos=vec4(position,1.);
            #ifdef USE_INSTANCING
              localPos=instanceMatrix*localPos;
            #endif
            vec3 spot=(modelMatrix*localPos).xyz;
            raidPlace=spot.xz;
            raidMark=vec3(dockLot,raidCut[lot/4][lot%4],spot.y);
          `,
            );
          shader.fragmentShader =
            `
            uniform float raidMode; uniform vec4 raidGate; varying vec2 raidPlace;
            varying vec3 raidMark;
          ` +
            shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              `
            #include <opaque_fragment>
            if(raidMark.x>.5 && raidMark.z>.435){
              // A north-facing entrance is on the far side of the store.
              // Cut just the width of its gate through the near rafters.
              if(isOrthographic&&raidGate.w<-.5&&abs(raidMark.x-raidGate.z)<.5){
                vec2 nearest=raidPlace-raidGate.xy;
                if(abs(nearest.x)<1.641&&nearest.y-raidMark.z*1.262<.193)discard;
              }

              if(raidMode<-.5) discard;
              if(raidMode<.5 && raidMark.y>.001) {
                float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
                if(grain<raidMark.y) discard;
              }
              if(raidMode>.5 && ${mat.transparent ? "false" : "true"})gl_FragColor.a=(abs(raidMark.x-127.5)<1.?raidMark.x+95.:raidMark.x)/255.;
            }
          `,
            );
        };
        materials.set(mat, copy);
      }
      mesh.material = materials.get(mat);
    }
    for (const { group } of docks.userData.blocks.values()) {
      for (const mesh of group.children) {
        const { structures, tall } = mesh.userData,
          geom = mesh.geometry;
        // Combat clears trees and boulders on vacant, walkable lots.
        if (tall !== undefined) geom.setDrawRange(0, tall);
        if (!structures) continue;
        const ids = new Uint8Array(geom.attributes.position.count),
          index = geom.index.array;
        for (let i = 0; i < structures.length; i += 3) {
          const id = structures[i] + 1;
          if (sentries.has(id - 1)) Art.raidPosts.furl(mesh, structures[i + 1], structures[i + 2]);
          profile(slots[id], geom, structures[i + 1], structures[i + 2]);
          for (let j = structures[i + 1]; j < structures[i + 2]; j++) ids[index[j]] = id;
        }
        stamp(mesh, ids);
      }
    }

    for (const u of raid.stations || []) {
      const platform = Art.raidPosts.gallery(u);
      for (const o of platform.children)
        if (o.isMesh) stamp(o, new Uint8Array(o.geometry.attributes.position.count).fill(u.i + 1));
      docks.add(platform);
    }
    const sealed = Art.raidHarbor.seal(raid.net.cells[raid.at]);
    for (const o of sealed.children)
      if (o.isMesh) stamp(o, new Uint8Array(o.geometry.attributes.position.count).fill(raid.at + 1));
    docks.add(sealed);
    batteries(docks, stamp);
    for (const list of [docks.userData.mills, docks.userData.trebuchets]) {
      for (const [at, obj] of list)
        obj.traverse((mesh) => {
          if (mesh.isMesh) stamp(mesh, new Uint8Array(mesh.geometry.attributes.position.count).fill(at + 1));
        });
    }
    return { rows, mode, mask };
  }

  // Signed slab intersection along the ray *towards* the camera. This
  // also handles F2 or a yawed photo camera. Expand on exit only, so a
  // fighter skirting a corner cannot strobe a roof on and off.
  function covers(row, cam, p, door) {
    const m = cam.matrixWorld.elements;
    const x = p.x - row.x,
      z = p.z - row.z;
    const margin = (p === door ? 0.336 : p.kind === 2 ? 1.049 : 0.431) + (row.hidden ? 0.123 : 0);
    const rx = row.rx + margin,
      rz = row.rz + margin;
    const dx = cam.isOrthographicCamera ? m[8] * 120 : m[12] - p.x,
      dz = cam.isOrthographicCamera ? m[10] * 120 : m[14] - p.z,
      dy = cam.isOrthographicCamera ? m[9] * 120 : m[13] - 0.21;
    if (cam.isOrthographicCamera && abs(dx) < 0.00001 && abs(dz / dy - incline) < 0.0001 && !row.rig) {
      if (row.target && door) {
        if (p === door) return false;
        if (cos(door.angle) < -0.5 && abs(p.x - door.x) + margin < 1.625 && p.z <= door.z) return false;
      }
      if (abs(x) > row.rx + margin + 0.241 || z > row.rz + 0.168 || z < -row.rz - row.top * incline - 0.5)
        return false;
      return crosses(row, p, margin, door);
    }
    if (cam.isPerspectiveCamera && row.target && door) {
      // A subject and lens both on the street side of the threshold
      // never look through the warehouse. Its lintel lies *at* the
      // silhouette boundary, where a generous body margin alone would
      // erase the whole building in the very portraits facing its door.
      const nx = sin(door.angle),
        nz = cos(door.angle);
      const street = (p.x - door.x) * nx + (p.z - door.z) * nz;
      const eye = (m[12] - door.x) * nx + (m[14] - door.z) * nz;
      if ((p === door || street >= 0.21) && eye >= 0.313) return false;
    }
    let a = 0,
      b = 1;
    if (abs(dx) < 0.00001) {
      if (abs(x) > rx) return false;
    } else {
      const t = -x / dx,
        s = rx / abs(dx);
      a = max(a, t - s);
      b = min(b, t + s);
    }
    if (abs(dz) < 0.00001) {
      if (abs(z) > rz) return false;
    } else {
      const t = -z / dz,
        s = rz / abs(dz);
      a = max(a, t - s);
      b = min(b, t + s);
    }
    return b > a && b * b * (dx * dx + dz * dz) > 0.012 && 0.21 + a * dy < row.top + 0.06;
  }

  function cover(v, table, gate, boat, duty) {
    const { rows, mask: flags, mode } = table,
      units = [],
      frustum = new T.Frustum(),
      matrix = new T.Matrix4();
    let signature = "",
      previous = -1;
    function mask(cam, hero, enemies, door) {
      if (mode.value) return signature;
      matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix);
      units.length = 0;
      if (hero) units.push(hero);
      if (door) units.push(door);
      for (const e of enemies || []) {
        if (e.hp <= 0 || !frustum.containsPoint(raised.set(e.x, 1, e.z))) continue;
        units.push(e);
      }
      const t = v.t ?? 0,
        dt = t - previous;
      previous = t;
      const hard = v.software || dt <= 0 || dt > 0.215 || v.feedback === 0 || cam.isPerspectiveCamera;
      gate.focus(units);
      if (boat) boat(cam.isPerspectiveCamera ? units : []);
      let code = "";
      for (const row of rows) {
        let hiding = false;
        for (const p of units)
          if (covers(row, cam, p, door)) {
            hiding = true;
            break;
          }
        row.hidden = hiding;
        const amount = flags.value[row.id];
        flags.value[row.id] = hard
          ? Number(hiding)
          : hiding
            ? min(1, amount + dt / 0.076)
            : max(0, amount - dt / 0.177);
        if (hiding) code += row.id + ".";
      }
      duty(flags.value, frustum);
      return (signature = code);
    }
    function setRoofs(show) {
      mode.value = show === undefined ? 0 : show ? 1 : -1;
    }

    // The top panorama carries the actual fragment owner's address in
    // alpha, not a box approximation. Store only its visible pixels and
    // their matching street samples. One dirty silhouette can then be
    // replaced without touching a neighbour or re-rendering the sky.
    function capture(rgba, base, w, h) {
      const byId = Array(224),
        tiles = [];
      // The world view reserves alpha 127/128 for moving water.
      for (const row of rows) {
        const tag = row.id === 127 || row.id === 128 ? row.id + 95 : row.id;
        byId[tag] = { id: row.id, tag, x: w, y: h, r: -1, b: -1, mix: 1 };
      }
      for (let y = 0, i = 3; y < h; y++)
        for (let x = 0; x < w; x++, i += 4) {
          const q = byId[rgba[i]];
          if (!q) continue;
          q.x = min(x, q.x);
          q.r = max(x, q.r);
          q.y = min(y, q.y);
          q.b = max(y, q.b);
        }
      let pixels = 0;
      const top = new Uint32Array(rgba.buffer, rgba.byteOffset, w * h),
        street = new Uint32Array(base.buffer, base.byteOffset, w * h);
      for (const q of byId) {
        if (!q || q.r < 0) continue;
        const tw = (q.w = q.r - q.x + 1),
          th = (q.h = q.b - q.y + 1),
          span = tw * th;
        const c = (q.sprite = document.createElement("canvas"));
        c.width = tw;
        c.height = th * 2;
        const ctx = c.getContext("2d"),
          img = ctx.createImageData(tw, th * 2),
          data = new Uint32Array(img.data.buffer);
        for (let y = q.y, j = 0; y <= q.b; y++)
          for (let x = q.x, i = y * w + q.x; x <= q.r; x++, i++, j++) {
            if (rgba[4 * i + 3] !== q.tag) continue;
            rgba[i * 4 + 3] = base[i * 4 + 3] = 255;
            data[j] = top[i];
            data[j + span] = street[i];
          }
        ctx.putImageData(img, 0, 0);
        tiles.push(q);
        pixels += span * 2;
      }
      return { tiles, pixels, last: null, signature: null };
    }
    function updateBackdrop(canvas, cuts, t) {
      const dt = t - (cuts.last ?? -10);
      cuts.last = t;
      if (cuts.signature === signature) return;
      cuts.signature = signature;
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      for (const q of cuts.tiles) {
        const target = flags.value[q.id] ? 0 : 1;
        if (q.mix === target) continue;
        const step = dt <= 0 || v.feedback === 0 ? 1 : dt / (target ? 0.17 : 0.085);
        q.mix += Math.sign(target - q.mix) * min(step, abs(target - q.mix));
        if (q.mix !== target) cuts.signature = null;
        const { sprite, x, y, w, h } = q;
        ctx.globalAlpha = 1;
        ctx.drawImage(sprite, 0, h, w, h, x, y, w, h);
        if (q.mix) {
          ctx.globalAlpha = q.mix;
          ctx.drawImage(sprite, 0, 0, w, h, x, y, w, h);
        }
      }
      ctx.restore();
    }
    return { mask, setRoofs, capture, updateBackdrop };
  }

  function inlay(f, raid) {
    // Riveted bands meet the next band exactly on the street boundary,
    // including bends. The grain of the tiny guards points toward the
    // store, even when the player's street doubles back on itself.
    const route = raid.route.map(local);
    route.unshift({ x: 0, z: -14.51 });
    route.push(raid.door);
    const rand = random(904337 + raid.at);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1],
        b = route[i],
        len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.1) continue;
      const dx = (b.x - a.x) / len,
        dz = (b.z - a.z) / len,
        angle = Math.atan2(dx, dz),
        y = i === 1 ? -0.011 : 0.061;
      const pt = (u, v, h = y) => [a.x + u * dx + v * dz, h, a.z + u * dz - v * dx];
      for (const s of sides) {
        for (let j = 0.29; j < len - 0.12; j += 0.421) {
          const wear = s * (0.833 + 0.012 * (rand() - 0.5));
          const p = pt(j, wear);
          f.box(rand() < 0.5 ? bronze : brass, ...p, 0.084, 0.021, 0.114 + rand() * 0.067, 0, angle);
          if (j % 1.253 < 0.421) f.box(gold, ...pt(j, wear, y + 0.018), 0.064, 0.01, 0.092, 0, angle);
        }
        for (let j = 1.659; j < len - 0.14; j += 3.72) {
          f.beam(black, pt(j - 0.203, s * 0.281), pt(j, 0.0), 0.099, 0.04);
          const h = y + 0.056;
          f.face(gold, [
            pt(j - 0.203, s * 0.281, h),
            pt(j - 0.24, s * 0.258, h),
            pt(j - 0.042, 0, h),
            pt(j + 0.022, 0, h),
          ]);
        }
      }
    }
  }
  function scene(g) {
    const raid = g.raid,
      city = g.s?.civic,
      season = city ? FrostCivic.season(city) : 0;
    const docks = P.assemble(raid.tiles, season, null, {
      compact: true,
      network: raid.net,
      keels: city?.south?.keels || 0,
      // Leave the original paving and linked water, with an open lane
      // matching the temporary collision map made by FrostRaidRoad.
      veil: new Set([B.gate, ...raid.tiles.filter((t) => t.k === 21).map((t) => t.at)]),
    });
    docks.position.set(0, -P.worldY, -origin);
    const f = new Form();
    inlay(f, raid);
    Art.raidHarbor.shutters(f, raid);
    const terrain = Art.patina.bake(f, true),
      time = { value: 0 };
    terrain.name = "South Embankment · under arms";
    terrain.userData.seaTime = time;
    terrain.add(docks);
    const harbor = Art.raidHarbor.harbor(terrain, time, raid.flank);

    state.set(terrain, { harbor, table: occluders(docks, raid) });
    const lightMaps = new Map();
    terrain.traverse((o) => {
      const m = o.material;
      if (!m?.transparent || m.blending !== T.AdditiveBlending) return;
      if (!lightMaps.has(m)) {
        const x = m.clone();
        x.userData.sharedMap = true;
        preserveTag(x);
        lightMaps.set(m, x);
      }
      o.material = lightMaps.get(m);
    });
    return terrain;
  }

  // The threshold itself can eclipse an attacker rushing a north-facing
  // store. Only lift iron between the lens and a fighter. Keep the posts,
  // coat of arms and the door's damage state everywhere else.
  function aperture(gate, site, door = site) {
    const bodies = { value: new Float32Array(48) },
      materials = new Map();
    gate.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return;
      const src = o.material;
      if (!materials.has(src)) {
        const m = src.clone(),
          base = src.onBeforeCompile;
        m.userData.sharedMap = true;
        m.customProgramCacheKey = () => src.customProgramCacheKey() + "|stockade";
        m.onBeforeCompile = function (shader, renderer) {
          base.call(this, shader, renderer);
          shader.uniforms.gateBodies = bodies;
          shader.vertexShader =
            "varying vec3 guardSpot;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              `
            #include <begin_vertex>
            guardSpot=(modelMatrix*vec4(position,1.)).xyz;
          `,
            );
          shader.fragmentShader =
            `
            varying vec3 guardSpot;
            uniform vec4 gateBodies[12];
          ` +
            shader.fragmentShader.replace(
              "#include <clipping_planes_fragment>",
              `
            #include <clipping_planes_fragment>
            if(guardSpot.y>.192 && gateBodies[0].w>0.){
              // At arm's length in F2/F3, find the distance to the
              // ray through this fragment instead of using the camera
              // axis. The two are identical only in the high view.
              vec3 ray=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(guardSpot-cameraPosition);
              float vertical=max(.0001,dot(ray.xz,ray.xz));
              float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
              for(int i=0;i<12;i++){
                vec4 body=gateBodies[i];
                if(body.w<=0.)break;
                vec3 v=vec3(body.x,0.,body.y)-guardSpot;
                v.y+=clamp(dot(v.xz,ray.xz)*ray.y/vertical-v.y,.24,body.z);
                float depth=dot(v,ray);
                if(depth>0.){
                  vec3 offset=v-ray*depth;
                  float r=body.w*(.65+.59*grain);
                  if(dot(offset,offset)<r*r)discard;
                }
              }
            }
          `,
            );
        };
        materials.set(src, m);
      }
      o.material = materials.get(src);
    });
    return (units) => {
      const a = bodies.value;
      let i = 0;
      for (const unit of units) {
        if (unit === door || abs(unit.x - site.x) > 5 || abs(unit.z - site.z) > 6) continue;
        a[i++] = unit.x;
        a[i++] = unit.z;
        a[i++] = unit.kind === 2 ? 2.237 : 1.843;
        a[i++] = unit.kind === 2 ? 1.062 : 0.571;
        if (i === a.length) break;
      }
      if (i < a.length) a[i + 3] = 0;
    };
  }

  // A repair leaves fresh timber on the very door that took the hit.
  // The first bar ties the leaves together below the escutcheon; the
  // diagonal splint then braces the hanging edge. Counters and drill
  // progress are read from combat time, including a frozen F3 frame.
  function brace(n, crew) {
    const wood = new Form(),
      pins = new Form(),
      timber = tile(0, 0xf1b976),
      split = tile(0, 0xffd896),
      head = alloy(0xf2cf91);
    const at = (k, d, h = 0, z = 0) => [
      n ? -0.401 - 0.675 * k : -1.139 + 2.278 * k,
      (n ? 0.786 + 0.573 * k : 0.598) + h,
      -0.123 + d * (0.229 + z),
    ];
    for (const d of sides) {
      wood.beam(timber, at(0, d), at(1, d), 0.187, 0.112);
      wood.beam(split, at(0.022, d, 0.072, 0.044), at(0.982, d, 0.072, 0.044), 0.031, 0.023);
      for (const u of [0.086, 0.912])
        wood.beam(iron, at(u, d, -0.093, 0.033), at(u, d, 0.093, 0.033), 0.081, 0.083);
    }
    for (const u of [0.086, 0.912, 0.499])
      for (const d of sides) {
        pins.rock(iron, ...at(u, d, 0, 0.087), 0.112, 0.096, 0.063);
        pins.rock(head, ...at(u, d, 0, 0.12), 0.071, 0.071, 0.032);
      }
    const clamps = Art.raidPosts.clamps(wood, at, n, crew);
    const obj = wood.bake(),
      studs = pins.bake();
    obj.add(studs);
    obj.name = n ? "Carpenter · splint" : "Carpenter · crossbar";
    const heads = studs.children[0].geometry;
    const strike = heads.index.count / 3;
    function step(raid, calm, whole) {
      const built = raid.repairs || 0;
      obj.visible = whole && built > n;
      if (!obj.visible) return;
      const age = calm || built > n + 1 ? 4.2 : max(0, 4.2 - (raid.joinery || 0));
      clamps(age, calm);
      const slip = max(0, 1 - age / 0.321) ** 2;
      obj.position.y = -0.327 * slip;
      obj.rotation.z = (n ? -0.178 : 0.081) * slip;
      heads.setDrawRange(0, strike * min(3, max(0, floor((age - 0.153) / 0.172))));
    }
    return { obj, step };
  }

  function split(f, s, d, k) {
    const points = k
      ? [
          [0.864, 1.104],
          [0.679, 1.036],
          [0.774, 1.013],
          [0.407, 0.773],
          [0.542, 0.801],
          [0.332, 0.688],
        ]
      : [
          [0.224, 1.219],
          [0.464, 1.137],
          [0.397, 1.045],
          [0.811, 0.792],
          [0.708, 0.836],
          [1.065, 0.554],
        ];
    const fresh = tile(0, 0xebac67);
    for (let i = 1; i < points.length; i++) {
      const at = (n, r) => [s * points[n][0], points[n][1] + r, -0.123 + d * (0.212 + 0.004 * n)];
      const w = 0.014 + 0.022 * sin((pi * i) / points.length);
      f.face(char, [at(i - 1, -w), at(i, -w), at(i, w), at(i - 1, w)]);
      f.beam(fresh, at(i - 1, w), at(i, w), 0.022, 0.029);
    }
  }

  // Both faces carry real hinge straps. The road may reach this
  // warehouse from the opposite side of its public counters.
  function barricade(raid) {
    const door = raid.door;
    const root = new T.Group(),
      frame = new Form(),
      panel = new Form(),
      scars = [new Form(), new Form()];
    const sideLight = [];
    root.name = "Storehouse · last threshold";
    root.position.set(door.x, 0, door.z);
    root.rotation.y = door.angle;
    const rng = random(634);
    frame.box(granite, 0, 0.074, -0.094, 3.11, 0.136, 0.437);
    frame.box(bronze, 0, 0.153, -0.066, 3.045, 0.052, 0.357);
    for (const s of sides) {
      const x = 1.327 * s;
      frame.box(ashlar, x, 0.321, -0.119, 0.452, 0.481, 0.521);
      frame.box(cut, x, 0.546, -0.119, 0.492, 0.113, 0.557);
      frame.box(post, x, 1.113, -0.133, 0.284, 1.97, 0.326);
      frame.box(lapis, x, 1.304, -0.133, 0.17, 1.341, 0.347);
      for (const y of [0.679, 0.844, 1.658, 1.936]) {
        frame.box(y > 1 ? bronze : iron, x, y, -0.131, 0.344, 0.099, 0.397);
        for (const d of sides) frame.rock(brass, x, y, -0.131 + d * 0.203, 0.073, 0.063, 0.067);
      }
      frame.box(black, x, 2.037, -0.132, 0.447, 0.108, 0.457);
      frame.rod(trim, x, 2.135, -0.131, 0.33, 0.116, 0.33);
      frame.rod(wick, x, 2.302, -0.131, 0.276, 0.262, 0.276);
      for (let i = 0; i < 6; i++) {
        const a = (i * pi) / 3;
        frame.rod(iron, x + 0.138 * cos(a), 2.295, -0.131 + 0.138 * sin(a), 0.035, 0.327, 0.035);
      }
      frame.rod(copper, x, 2.438, -0.131, 0.402, 0.063, 0.402);
      frame.tip(black, x, 2.546, -0.131, 0.397, 0.171, 0.397);
      frame.rock(trim, x, 2.656, -0.131, 0.086, 0.118, 0.086);
      const lamp = Art.halo(0xff9f35, 2.52, 0.71);
      lamp.position.set(x, 2.292, -0.131);
      sideLight.push(lamp);
      root.add(lamp);
      // Iron-edged paired leaves, stepped central crest.
      for (let i = 0; i < 5; i++) {
        const h = 1.634 - 0.033 * i * i + 0.015 * rng();
        const px = s * (0.119 + 0.229 * i);
        panel.box(tile(0, [0xad7243, 0x955839, 0x794d36][i % 3]), px, 0.158 + h / 2, -0.123, 0.219, h, 0.163);
        panel.box(black, px, 0.171 + h, -0.123, 0.226, 0.073, 0.198);
        panel.box(brass, px, 0.213 + h, -0.123, 0.223, 0.024, 0.188);
        panel.box(lapis, px, 0.21 + h / 2, -0.123, 0.085, h - 0.214, 0.177);
      }
      for (const d of sides) {
        const z = -0.123 + 0.127 * d;
        for (const y of [0.383, 1.207]) {
          panel.box(iron, s * 0.642, y, z, 1.129, 0.147, 0.079);
          panel.box(bronze, s * 0.642, y + 0.031, z, 1.137, 0.026, 0.089);
          panel.rod(black, s * 1.157, y, z, 0.112, 0.253, 0.112);
          for (let i = 0; i < 4; i++)
            panel.rock(brass, s * (0.204 + i * 0.268), y - 0.013, z + d * 0.046, 0.074, 0.066, 0.038);
        }
        panel.beam(oak, [s * 0.11, 0.474, z], [s * 1.067, 1.126, z], 0.105, 0.09);
        panel.box(copper, s * 0.061, 1.01, z, 0.071, 1.58, 0.082);
        // Leave the diagonal repair and its two turn screws a clear run.
        const x = s * 0.888;
        panel.rod(iron, x, 0.942, z + d * 0.087, 0.112, 0.157, 0.112, pi / 2);
        panel.hoop(bronze, x, 0.858, z + d * 0.144, 0.105, 0.021);
        for (let k = 0; k < 2; k++) {
          const cuts = scars[k];
          split(cuts, s, d, k);
          for (let j = 0; j < 6; j++) {
            const a = 0.317 + 0.417 * rng(),
              y = 0.724 + 0.414 * rng();
            const px = s * a,
              pz = z + 0.061 * d;
            cuts.beam(char, [px, y, pz], [px * (1.323 + rng()), y + 0.72 * (rng() - 0.45), pz], 0.038, 0.012);
            cuts.beam(pine, [px, y - 0.04, pz], [px * 1.062, y + 0.031, pz + 0.137 * d], 0.057, 0.052);
          }
        }
      }
    }
    for (const d of sides) {
      const z = -0.123 + d * 0.196;
      panel.box(black, 0, 1.149, z, 0.618, 0.618, 0.123, 0, 0, pi / 4);
      panel.box(brass, 0, 1.149, z + 0.039 * d, 0.539, 0.539, 0.081, 0, 0, pi / 4);
      panel.box(lapis, 0, 1.149, z + 0.068 * d, 0.451, 0.451, 0.052, 0, 0, pi / 4);
      // A sheaf stamped in relief on the copper boss.
      panel.box(trim, 0, 1.121, z + 0.098 * d, 0.033, 0.388, 0.039);
      for (const s of sides)
        for (let i = 0; i < 3; i++)
          panel.rock(
            i === 2 ? gold : brass,
            s * (0.079 - i * 0.012),
            1.038 + i * 0.093,
            z + 0.122 * d,
            0.087,
            0.169,
            0.057,
            0,
            0,
            -s * 0.616,
          );
      panel.rock(gold, 0, 1.325, z + 0.123 * d, 0.076, 0.168, 0.051);
    }
    const leaf = panel.bake(),
      hang = frame.bake(),
      damage = scars.map((f) => f.bake());
    const props = [0, 1].map((n) => brace(n, raid.crew?.[1]));
    leaf.add(...damage, ...props.map((q) => q.obj));
    const shields = Art.raidPosts.shields(leaf, raid);
    root.add(hang, leaf);
    const flash = Art.halo(0xff8b22, 3.78, 0.86);
    flash.position.set(0, 1.155, 0.21);
    root.add(flash);
    const foot = Art.shadow(3.75, 1.17, 0.827);
    foot.position.set(0, 0.096, -0.107);
    root.add(foot);
    function step(t, calm) {
      const health = min(1, max(0, door.hp / max(1, door.max)));
      const k = min(1, max(0, (door.flash || 0) / 0.27));
      const wobble = calm ? 0 : k * k * sin(k * 10.4);
      for (const q of props) q.step(raid, calm, health > 0);
      shields(t, calm, health > 0);
      damage[0].visible = health < 0.69;
      damage[1].visible = health < 0.35;
      leaf.rotation.x = -0.186 * wobble - 0.049 * (1 - health);
      leaf.rotation.z = 0.039 * wobble + 0.022 * (1 - health);
      leaf.position.z = -0.057 * wobble;
      if (!health) leaf.rotation.x = -1.367;
      for (let i = 0; i < 2; i++) {
        sideLight[i].material.color.setHex(health <= 0.35 ? 0xff4826 : 0xff9f35);
        sideLight[i].material.opacity = 0.613 + (calm ? 0 : 0.069 * sin(t * 14.6 + i) + 0.048 * cos(t * 8.644));
      }
      flash.visible = k > 0;
      flash.material.opacity = (calm ? 0.29 : 1) * k;
    }
    return { root, step, focus: aperture(root, door) };
  }

  function atmosphere() {
    const count = 177,
      rng = random(1183),
      s = new Float32Array(count * 3),
      p = new Float32Array(count * 3);
    for (let i = 0; i < s.length; i++) s[i] = rng();
    const geom = new T.BufferGeometry();
    const pos = new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position", pos);
    const streak = new T.PointsMaterial({
      color: 0xf3ce9a,
      size: 0.071,
      map: Art.haze,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const dust = new T.Points(geom, streak);
    dust.frustumCulled = false;
    function move(t, hero, small, calm) {
      dust.visible = !calm;
      if (calm) return;
      const n = small ? 58 : count;
      const width = 26,
        depth = 30;
      for (let i = 0; i < n * 3; i += 3) {
        const speed = 0.619 + s[i + 2] * 0.377;
        const x = width * s[i] + 0.95 * t * speed + 0.467 * cos(t * speed + s[i + 2] * 27);
        const z = depth * s[i + 1] - 0.637 * t * speed + 0.331 * sin(1.63 * t * speed + s[i] * 47);
        p[i] = x - width * round((x - hero.x) / width);
        p[i + 2] = z - depth * round((z - hero.z) / depth);
        const y = 8 * s[i + 2] - 0.417 * t * speed;
        p[i + 1] = y - 8 * floor(y / 8);
      }
      pos.needsUpdate = true;
      geom.setDrawRange(0, n);
    }
    return { dust, move };
  }

  function light(v, light) {
    const { sky, sun, rim, scene } = v,
      door = v.game.raid.door;
    scene.background?.set(0x273541);
    scene.fog.color.set(0x273541);
    sky.color.set(0x96bde3);
    sky.groundColor.set(0x776374);
    sky.intensity = 1.084;
    sun.color.set(0xa3ccff);
    sun.intensity = 1.817;
    sun.position.set(-24, 45, -19);
    sun.target.position.set(0, 0, 14);
    Object.assign(sun.shadow.camera, { left: -43, right: 43, bottom: -43, top: 43, far: 127 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.000131;
    rim.color.set(0xff9a54);
    rim.intensity = 1.078;
    rim.position.set(11, 5, 8);
    if (v.gl) v.gl.shadowMap.needsUpdate = true;
    light(door.x + sin(door.angle) * 0.667, 2.687, door.z + cos(door.angle) * 0.667, 0xff953e, 31, 7.649);
    light(-2.502, 1.902, -7.67, 0xff8426, 33, 7.625);
    light(2.53, 1.96, -3.18, 0xff933a, 21, 6.737);
  }
  function create(v, terrain) {
    const { table, harbor } = state.get(terrain),
      raid = v.game.raid,
      air = new T.Group();
    // A photograph can be aimed at the sail itself. Cut only the cloth
    // actually hiding a fighter, not the entire focus of the portrait.
    const boat = harbor.boat && aperture(harbor.boat, raid.flank, raid.door);
    const gate = barricade(raid),
      dust = atmosphere();
    v.scene.add(air);
    air.add(gate.root, dust.dust);
    const duty = Art.raidPosts.duty(air, v);
    const smoke = Art.raidHarbor.kindle(air, harbor, terrain.userData.seaTime);
    let closed = false;
    function update(t) {
      const calm = v.feedback === 0,
        small = v.quality === "fast" || (v.software && v.quality !== "fine");
      terrain.userData.seaTime.value = calm ? 0 : t;
      gate.step(v.game.time ?? t, calm);
      smoke(small, calm, v.game.h || raid.door);
      dust.move(t, v.game.h || raid.door, small, calm);
    }
    update(v.t || 0);
    return {
      ...cover(v, table, gate, boat, duty),
      light,
      update,
      sector: { x: 0, z: 15, dx: 32, dz: 33 },
      dispose() {
        if (closed) return;
        closed = true;
        Art.release(air);
        state.delete(terrain);
      },
    };
  }
  return { scene, create };
})();
