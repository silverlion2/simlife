"use strict";
// The four quarters of the charter. This is a read-only projection of the
// city calendar. The simulation alone owns production, market opening,
// festival duration, voyages and the passage of days.
Art.seasonal = (() => {
  const { T, Form, pi, tau, lit, tile, alloy, random } = Art;
  const { sin, cos, abs, sqrt, min, max, floor } = Math;
  const C = FrostCivic;
  const sides = [-1, 1];
  const wood = tile(0, 0xb48262),
    dark = tile(0, 0x754333);
  const bronze = alloy(0xc2955b),
    ink = 0x1b2434;
  const snow = 0xe1eff2,
    gold = 0xe9b762;
  const season = (c) => (c?.open ? C.season(c) : -1);
  const clip = (v) => max(0, min(1, v));
  function smooth(v) {
    v = clip(v);
    return v * v * (3 - 2 * v);
  }
  // Soil and verge tints are multipliers in linear light, applied only
  // to the old town's terrain. Row zero is the undisturbed starting port.
  const soil = [
    [
      [0.61, 0.78, 0.62, 0],
      [1, 1, 1],
    ],
    [
      [0.582, 0.927, 0.513, 0],
      [0.732, 1.09, 0.717],
    ],
    [
      [0.506, 0.842, 0.371, 0],
      [0.679, 0.978, 0.494],
    ],
    [
      [1.091, 0.691, 0.381, 0],
      [1.393, 0.712, 0.336],
    ],
    [
      [0.731, 0.823, 0.917, 0.842],
      [0.937, 1.096, 1.314],
    ],
  ];
  const pale = [0xffc3c6, 0xffdee0, 0xf391ae, 0xfdf0d3];
  const warm = [0xe0a132, 0x9c3621, 0xec743a, 0xf0ce6a];
  const ribbons = [0xcb4565, 0x167b77, 0xb85620, 0x306087];
  const trim = [0xffd7c9, 0xa2f4e0, 0xffd477, 0xd5eeff];

  function frond(f, cell, tint, x, y, z, w, h, a, lean = 0, shade = 0.52) {
    const dx = cos(a) * w * 0.5,
      dz = sin(a) * w * 0.5;
    const sx = -sin(a) * h * lean,
      sz = cos(a) * h * lean;
    const paint = cell < 0 ? Art.leaf(1, tint) : { material: Art.orchard, cell, tint };
    f.face(
      paint,
      [
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [x + dx + sx, y + h, z + dz + sz],
        [x - dx + sx, y + h, z - dz + sz],
      ],
      undefined,
      [shade, shade, 1, 0.94],
    );
  }
  // Keep a narrow trunk in the same walking footprint as the conifers.
  // Boughs fork above the visitor's head. The forks and leaf angles are
  // seeded per plot, so a neighbouring construction never moves the tree.
  function tree(f, x, z, h, q, rng, trim) {
    f.sweep(
      dark,
      [
        [x, 0, z, 0.041 * h],
        [x, 0.38 * h, z, 0.031 * h],
        [x + 0.11, h * 0.96, z, 0.004 * h],
      ],
      6,
    );
    const start = rng() * tau;
    const base = max(2.275, h * 0.415);
    const height = h - base;
    for (let i = 0; i < 10; i++) {
      const fwd = i / 10;
      const a = start + i * 2.397 + rng() * 0.4;
      const reach = h * (0.196 + 0.044 * rng()) * (1 - 0.61 * fwd * fwd);
      const length = trim ? reach * trim(x + 0.083, z,
        sin(a) * reach * 0.535, cos(a) * reach * 0.535, reach * 0.605) : reach;
      const dx = sin(a) * length,
        dz = cos(a) * length;
      const y = base + fwd * height * 0.721;
      const top = y + height * (0.175 + 0.148 * rng());
      const startX = x + 0.11 * clip((y / h - 0.38) / 0.58);
      const p = [startX, y, z],
        elbow = [x + dx * 0.54 + 0.076, y + (top - y) * 0.32, z + dz * 0.54],
        end = [x + dx + 0.083, top, z + dz];
      f.sweep(
        wood,
        [
          [...p, 0.011 * h],
          [...elbow, 0.008 * h],
          [...end, 0.002 * h],
        ],
        5,
      );
      for (const d of sides) {
        const fork = [
          elbow[0] + dx * 0.335 + d * dz * 0.258,
          top + h * (0.046 + 0.043 * rng()),
          elbow[2] + dz * 0.335 - d * dx * 0.258,
        ];
        f.beam(dark, elbow, fork, 0.025);
        if (q === 3) {
          // A broken white ridge sits on the horizontal limb. The last
          // twigs are bare, preserving their forked silhouette against sky.
          const y = elbow[1] + 0.004 * h;
          f.face(d < 0 ? 0x99aecb : snow, [
            [elbow[0], y + 0.029, elbow[2]],
            [elbow[0] + d * dz * 0.056, y, elbow[2] - d * dx * 0.056],
            [end[0], end[1] + 0.011, end[2]],
          ]);
          // The twigs taper into the sky. Open ends are buried in the
          // branch or subpixel, saving the end caps for the drooping firs.
          f.sweep(
            wood,
            [
              [...fork, 0.0097],
              [
                fork[0] + dx * 0.119 - d * dz * 0.113,
                fork[1] + h * 0.062,
                fork[2] + dz * 0.119 + d * dx * 0.113,
                0.0018,
              ],
            ],
            4,
          );
        }
      }
      if (q === 3) continue;
      const tint =
        q === 2
          ? new T.Color(2.82 + rng() * 1.61, 0.357 + rng() * 0.419, 0.172)
          : q === 0 && i % 5
            ? 0xffe3e0
            : 0xe1efba;
      const radius = h * (0.237 + 0.042 * rng());
      const crown = radius * (trim?.(end[0] - 0.17 * dx, end[2] - 0.17 * dz, 0, 0, radius * 1.13) ?? 1);
      const cell = q === 0 && i % 5 ? 1 : 0;
      for (let k = 0; k < 5; k++) {
        const angle = a + (tau * k) / 5;
        frond(
          f,
          cell,
          tint,
          end[0] - 0.17 * dx,
          top - 0.352 * crown,
          end[2] - 0.17 * dz,
          crown * 1.153,
          crown * 0.987,
          angle,
          0.56 + 0.418 * rng(),
          0.475,
        );
      }
    }
  }

  // The planter sits on an existing masonry section. The two open
  // crossings through the parapet stay completely clear.
  function planter(f, x, z, q, rng) {
    f.box(wood, x, 0.927, z, 0.814, 0.199, 0.837);
    for (const d of sides) {
      f.box(dark, x + d * 0.392, 0.934, z, 0.062, 0.212, 0.87);
      f.box(bronze, x + d * 0.409, 0.923, z, 0.046, 0.071, 0.878);
    }
    f.box(0x422c26, x, 1.033, z, 0.748, 0.042, 0.798);
    if (q === 3) {
      f.rock(snow, x, 1.082, z, 0.91, 0.296, 0.935);
      for (let j = 0; j < 5; j++) frond(f, -1, 0xcae5f4, x, 1.125, z, 0.698, 0.391, j * 1.237, 0.638);
      return;
    }
    const cell = [1, 2, 3][q];
    for (let j = 0; j < 7; j++) {
      const a = j * 2.397 + rng() * 0.351;
      const b = j === 6 ? 0 : 0.219;
      frond(
        f,
        cell,
        0xffffff,
        x + cos(a) * b,
        0.993,
        z + sin(a) * b,
        0.621 + 0.19 * rng(),
        0.414 + rng() * 0.283,
        a + 0.68,
        0.427,
      );
    }
  }
  function litter(f, q, x, y, z, size, a, rng) {
    const color = (q === 0 ? pale : warm)[floor(rng() * 4)];
    const px = size * cos(a),
      pz = size * sin(a);
    const mid = [x, y + size * 0.213, z];
    const stem = [x - px, y, z - pz],
      end = [x + px, y + 0.014, z + pz];
    for (const d of sides) {
      const leaf = [x + d * pz * 0.472, y + 0.004, z - d * px * 0.472];
      f.face(color, [stem, leaf, mid], undefined, [0.53, 0.91, 1]);
      f.face(color, [mid, leaf, end], undefined, [1, 0.88, 0.73]);
    }
  }
  function lantern(f, x, z, q, side) {
    // Paired overhead brackets project *out* over the planter strip and
    // leave the sightline to the clock and the centre pennants intact.
    const u = x + side * 0.626;
    f.beam(wood, [x, 3.964, z], [u + side * 0.118, 3.964, z], 0.074);
    f.beam(bronze, [x, 3.397, z], [u - side * 0.053, 3.939, z], 0.041);
    f.box(bronze, u, 3.811, z, 0.027, 0.298, 0.028);
    // Pleated silk over eight bronzed ribs. Vary the radiance across the
    // paper so the wick remains readable when looking up from the street.
    const light = lit([0xff9c84, 0xffd68c, 0xffad5d, 0x87defc][q]);
    const silk = [
      [-0.243, 0.116, 0.27],
      [-0.139, 0.213, 0.76],
      [-0.041, 0.231, 1.97],
      [0.136, 0.213, 0.89],
      [0.239, 0.122, 0.33],
    ];
    const at = (j, a, r = silk[j][1]) => [u + sin(a) * r, 3.343 + silk[j][0], z + cos(a) * r];
    for (let i = 0; i < 8; i++) {
      const a = (i - 0.5) * (pi / 4),
        b = a + pi / 4;
      for (let j = 1; j < silk.length; j++) {
        const k = j - 1,
          lo = silk[k][2],
          hi = silk[j][2];
        const edge = (n, d) => at(n, a + d, silk[n][1] + 0.004);
        f.face(light, [at(k, a), at(k, b), at(j, b), at(j, a)], undefined, [lo, lo * 0.7, hi * 0.7, hi]);
        f.face(ink, [edge(k, -0.043), edge(k, 0.043), edge(j, 0.043), edge(j, -0.043)]);
      }
    }
    for (const d of sides) {
      f.box(ribbons[q], u, 3.341 + d * 0.249, z, 0.253, 0.068, 0.253, 0, pi / 4);
      f.box(bronze, u, 3.341 + d * 0.284, z, 0.283, 0.028, 0.283, 0, pi / 4);
      f.box(ribbons[q], u, 3.323, z + d * 0.218, 0.108, 0.108, 0.018, 0, 0, pi / 4);
      f.box(bronze, u, 3.323, z + d * 0.231, 0.062, 0.062, 0.018, 0, 0, pi / 4);
    }
    f.box(ribbons[q], u - side * 0.213, 3.334, z, 0.021, 0.131, 0.131, pi / 4);
    f.box(trim[q], u - side * 0.227, 3.334, z, 0.013, 0.073, 0.073, pi / 4);
    f.box(bronze, u, 2.967, z, 0.024, 0.192, 0.024);
    f.tip(ribbons[q], u, 2.847, z, 0.106, 0.172, 0.104);
  }
  // Reuse the six pairs of seed values from the old snow heaps. Connected
  // crests share normals so backlit snow follows the paving into shadow.
  function drift(f, x, z, d, rng) {
    const gust = Array.from({ length: 6 }, () => [rng(), rng()]);
    const surface = f.start(0xb2c8d9),
      base = surface.p.length / 3;
    const where = new T.Vector3(),
      normal = new T.Vector3();
    for (let row = 0; row <= 10; row++) {
      const v = row / 5 - 1,
        j = Math.floor(row / 2);
      const k = min(j + 1, 5),
        mid = (row % 2) / 2;
      const n = (1 - mid) * gust[j][0] + mid * gust[k][0],
        m = (1 - mid) * gust[j][1] + mid * gust[k][1];
      const c = x + d * (0.045 + n * 0.149),
        w = 0.29 + 0.165 * m,
        h = 0.138 + 0.121 * n + 0.039 * m;
      for (let i = 0; i <= 5; i++) {
        const u = i * 0.4 - 1,
          h2 = (1 - u * u) * (1 - v * v),
          shear = 0.089 * sin(4.1 * v + u + n * 1.276);
        where.set(c + u * w + shear, -0.017 + h * h2, z + 1.066 * v + u * 0.104 * m);
        normal.set((2 * h * u * (1 - v * v)) / w, 1, 2 * h * v * (1 - u * u)).normalize();
        f.vertex(surface, where, normal, 0, 0, 0.372 + 0.396 * h2 + 0.137 * m + shear);
        if (i && row) {
          const a = base + row * 6 + i;
          surface.idx.push(a - 7, a - 1, a, a, a - 6, a - 7);
        }
      }
    }
  }
  function decorate(f, s) {
    const q = season(s.civic);
    if (q < 0) return;
    const rng = random(61855);
    for (const d of sides) {
      for (const z of [-12.97, -8.41, 8.41, 9.55, 11.83]) planter(f, d * 3.61, z, q, rng);
      for (const z of [-5.313, 4.958, 6.142, 10.223, -14.976]) {
        const x = d * 3.124;
        if (q === 3) {
          drift(f, x, z, d, rng);
        } else {
          for (let j = 0; j < 8; j++) {
            const a = j * 2.397;
            frond(
              f,
              [1, 2, 3][q],
              0xf9f2cf,
              x,
              0.073,
              z + 0.312 * sin(a),
              0.568,
              0.358 + rng() * 0.318,
              a,
              0.533,
            );
          }
        }
      }
      if (q === 0 || q === 2) {
        for (let i = 0; i < 11; i++) {
          const at = 2.57 * rng() + i * 2.74 - 15.229;
          for (let j = 0; j < 11; j++) {
            const x = d * (2.516 - (0.441 + rng() * 0.957) * rng() ** 2);
            const z = at + (rng() - 0.5) * 1.933;
            if (Math.hypot(x, z) < 3.43) continue;
            litter(f, q, x, 0.017, z, (0.043 + 0.068 * rng()) * (q === 2 ? 1.15 : 0.819), rng() * tau, rng);
          }
        }
      }
      if (s.civic.festival) for (const z of [-5.4, 5.5, 12.04]) lantern(f, 2.933 * d, z, q, d);
    }
  }

  // Local +Z faces out from the coat. A brass pin extends into the
  // original costume, so the same rosette works over an apron and mail.
  function insignia(q, festival, id) {
    const f = new Form(),
      brass = alloy(gold),
      rim = alloy(0x935628);
    const edge = [0xdab18d, 0x83c5ba, 0xd3a355, 0xa0bbc9][q],
      ribbon = [0x853144, 0x205856, 0x874322, 0x274760][q];
    f.box(rim, 0, 0, -0.03, 0.044, 0.029, 0.136);
    for (const d of sides) {
      const y = -0.143 + (d === 1 ? -0.039 : 0.018) + 0.016 * sin(id);
      const x = 0.031 * d;
      const cloth = d === -1 ? edge : ribbon;
      f.face(cloth, [
        [x - 0.022, y + 0.027, 0.032],
        [x + 0.022, y + 0.019, 0.032],
        [d * 0.018 + 0.022, 0.017, 0.004],
        [d * 0.018 - 0.022, 0.017, 0.004],
      ]);
      for (const k of sides) {
        f.face(cloth, [
          [x + k * 0.022, y - 0.014, 0.041],
          [x + k * 0.022, y + 0.029, 0.032],
          [x, y + 0.025, 0.033],
        ]);
      }
      if (festival) f.beam(brass, [x, y + 0.041, 0.031], [d * 0.018, -0.009, 0.012], 0.005);
    }
    f.rod(brass, 0, 0, 0.016, 0.118, 0.021, 0.118, pi / 2);
    f.rod(ribbon, 0, 0, 0.026, 0.099, 0.016, 0.099, pi / 2);
    const point = (a, r, z) => [r * sin(a), r * cos(a), z];
    if (q === 0) {
      // Five folded cherry petals with a raised heart.
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        const heart = point(a, 0.049, 0.058);
        for (const d of sides) {
          const lip = point(a + d * 0.194, 0.076, 0.055);
          f.face(d < 0 ? 0xca7a79 : 0xeac7aa, [
            [0, 0, 0.039],
            point(a + d * 0.526, 0.048, 0.043),
            lip,
            heart,
          ]);
          f.face(edge, [lip, heart, point(a, 0.068, 0.048)]);
        }
      }
    } else if (q === 1) {
      // The shell fans open towards the shoulder.
      const base = [0, -0.044, 0.049];
      for (let j = -3; j <= 3; j++) {
        const seg = (k, s) => [0.079 * sin((j + k) * 0.31), -0.034 + 0.109 * cos((j + k) * 0.31), s];
        for (const d of sides)
          f.face(d === 1 ? 0x4195a2 : 0xa8e2cd, [base, seg(d * 0.5, 0.041), seg(0, 0.061)]);
      }
      f.rock(brass, 0, -0.044, 0.053, 0.032, 0.027, 0.022);
    } else if (q === 2) {
      // A little wheat ear. The curved awns protrude beyond the rim.
      for (const d of sides) {
        const stalk = [d * 0.042, 0.088, 0.045];
        f.beam(brass, [0, -0.043, 0.052], stalk, 0.008);
        for (let j = 0; j < 4; j++) {
          const x = d * (0.019 + j * 0.007),
            y = 0.001 + j * 0.021;
          f.rock(
            j % 2 ? 0xe59526 : edge,
            x,
            y,
            0.05,
            0.023,
            0.049,
            0.021,
            0,
            0,
            -d * (j % 2 ? 0.864 : 0.096),
          );
        }
      }
    } else {
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6;
        for (const d of sides)
          f.face(d < 0 ? edge : 0x66bdd3, [
            [0, 0, 0.058],
            point(a + d * 0.419, 0.033, 0.044),
            point(a, 0.081, 0.04),
          ]);
      }
    }
    f.rock(festival ? lit(0xffcd6d) : brass, 0, 0, 0.063, 0.041, 0.041, 0.029);
    const group = f.bake();
    Art.articulate(group, false)();
    group.name = "霜港 · " + C.seasons[q] + "襟章";
    group.userData.quarter = q;
    group.userData.festival = festival;
    // A lapel rosette leaves both the cuirass and the face clear.
    // Retain the original pin length on the heavy coat and the apron.
    const span = festival ? 0.662 : 0.569;
    group.scale.set(span, span, 0.817);
    // The baker's plait lies over her right shoulder. Pin the rosette
    // on the left strap to keep it visible when she looks down.
    const side = id === 1 ? -1 : 1;
    group.position.set(side * 0.103, 1.413, id === 1 ? 0.145 : 0.154);
    group.rotation.y = side * 0.23;
    return group;
  }
  // Called after Art.neighbor has finished assembling the moving torso.
  // Reparenting an actor at midnight preserves the walk and talk clocks.
  function dress(person, c) {
    const u = person.userData;
    if (!u.coat) return;
    const q = season(c),
      festival = q >= 0 && !!c.festival;
    u.festival = festival;
    const old = u.clasp;
    if (old) {
      if (old.userData.quarter === q && old.userData.festival === festival) return;
      Art.release(old);
      u.clasp = null;
    }
    if (q < 0) return;
    u.clasp = insignia(q, festival, u.neighbor ?? 0);
    u.coat.add(u.clasp);
  }

  // An indexed stream per material. No particle owns an Object3D and
  // a turn of the camera or a new season never touches the save's RNG.
  // Soft edges on the two folded triangles. Work in coordinates along
  // and across the fold. The blossom has a small notch at the wide tip,
  // the leaf a darker midrib. One tiny mask is owned by each live stream.
  function leafMap(spring) {
    const n = 32,
      rgba = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        const a = (x + y + 1) / n - 1,
          b = (x - y) / n;
        const tip = spring ? 0.172 * smooth((a - 0.412) * 4) * Math.exp(-136 * b * b) : 0;
        const h = (a + tip) / (spring ? 0.806 : 0.893),
          w = b / (spring ? 0.476 + 0.099 * a : 0.416 - 0.026 * a);
        const tint = spring ? 255 : 255 - 69 * smooth(1 - abs(b) * 12);
        rgba[i] = rgba[i + 1] = rgba[i + 2] = tint;
        rgba[i + 3] = 255 * smooth((1 - h * h - w * w) * 3.24);
      }
    const map = new T.DataTexture(rgba, n, n);
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    return map;
  }
  class Stream {
    constructor(capacity, glow, name, spring = false) {
      const p = new T.BufferGeometry();
      const uv = [],
        indices = [];
      for (let i = 0; i < capacity; i++) {
        const j = i * 4;
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        indices.push(j, j + 1, j + 2, j + 2, j + 3, j);
      }
      p.setIndex(indices);
      p.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      this.xyz = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage);
      this.rgba = new T.BufferAttribute(new Float32Array(capacity * 16), 4).setUsage(T.DynamicDrawUsage);
      p.setAttribute("position", this.xyz);
      p.setAttribute("color", this.rgba);
      p.setDrawRange(0, 0);
      const surface = new T.MeshBasicMaterial({
        map: glow ? Art.haze : leafMap(spring),
        vertexColors: true,
        side: T.DoubleSide,
        depthWrite: false,
        transparent: true,
        fog: !glow,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
      });
      surface.forceSinglePass = true;
      this.mesh = new T.Mesh(p, surface);
      this.mesh.name = name;
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      this.right = new T.Vector3();
      this.up = new T.Vector3();
      this.count = 0;
    }
    open(camera) {
      this.right.setFromMatrixColumn(camera.matrixWorld, 0);
      this.up.setFromMatrixColumn(camera.matrixWorld, 1);
      this.count = 0;
    }
    // A kite folded around its long diagonal, with its narrow side leading.
    leaf(x, y, z, len, width, turn, roll, pitch, tint, opacity) {
      const a = cos(turn),
        b = sin(turn);
      const tilt = cos(pitch),
        sway = sin(pitch);
      const ax = a * tilt * len,
        ay = sway * len,
        az = b * tilt * len;
      const h = width * cos(roll),
        r = width * sin(roll);
      const bx = -b * h - a * r * sway,
        by = r * tilt,
        bz = a * h - b * r * sway;
      const j = this.count++ * 4,
        p = this.xyz;
      p.setXYZ(j, x - ax, y - ay, z - az);
      p.setXYZ(j + 1, x + bx, y + by, z + bz);
      p.setXYZ(j + 2, x + 0.734 * ax, y + 0.734 * ay + width * 0.226, z + 0.734 * az);
      p.setXYZ(j + 3, x - bx, y - by, z - bz);
      const { r: red, g, b: blue } = tint;
      this.rgba.setXYZW(j, red * 0.59, g * 0.47, blue * 0.38, opacity);
      this.rgba.setXYZW(j + 1, red, g, blue, opacity);
      this.rgba.setXYZW(j + 2, red * 0.751, g * 0.667, blue * 0.646, opacity);
      this.rgba.setXYZW(j + 3, red * 0.928, g * 0.867, blue * 0.841, opacity);
    }
    // Draw a glow in the camera plane. A tail aligns it with the velocity
    // projected onto that plane, so a spark never vanishes when seen edge on.
    spark(x, y, z, r, tint, alpha, dx = 0, dy = 0, dz = 0) {
      if (alpha <= 0.006) return;
      const u = this.right,
        v = this.up;
      const a = dx * u.x + dy * u.y + dz * u.z,
        b = dx * v.x + dy * v.y + dz * v.z;
      const len = sqrt(a * a + b * b),
        scale = len > 0.0001 ? r / len : 0;
      const p = scale ? a * scale : r,
        q = b * scale;
      const ax = u.x * p + v.x * q + dx * 0.5,
        ay = u.y * p + v.y * q + dy * 0.5,
        az = u.z * p + v.z * q + dz * 0.5;
      const bx = v.x * p - u.x * q,
        by = v.y * p - u.y * q,
        bz = v.z * p - u.z * q;
      x -= dx * 0.5;
      y -= dy * 0.5;
      z -= dz * 0.5;
      const j = this.count++ * 4;
      this.xyz.setXYZ(j, x - ax - bx, y - ay - by, z - az - bz);
      this.xyz.setXYZ(j + 1, x + ax - bx, y + ay - by, z + az - bz);
      this.xyz.setXYZ(j + 2, x + ax + bx, y + ay + by, z + az + bz);
      this.xyz.setXYZ(j + 3, x - ax + bx, y - ay + by, z - az + bz);
      for (let k = 0; k < 4; k++) this.rgba.setXYZW(j + k, tint.r, tint.g, tint.b, alpha);
    }
    finish() {
      const visible = this.count > 0;
      this.mesh.visible = visible;
      this.mesh.geometry.setDrawRange(0, this.count * 6);
      if (visible) this.xyz.needsUpdate = this.rgba.needsUpdate = true;
    }
  }
  // World-space wrapping is centred on the visitor, not the screen. A
  // free turn at a fixed spot does not spin the petals with the camera.
  const fold = (x) => x - 34 * floor((x + 17) / 34);
  function air(q) {
    const glow = q === 1 || q === 3;
    const n = [236, 127, 191, 467][q];
    const rng = random(7873 + q * 71);
    const stream = new Stream(n * (q === 1 ? 2 : 1), glow, ["落英", "流萤", "风叶", "细雪"][q], q === 0);
    const hues = [pale, [0xffe374, 0xffeda2, 0xb4f890], warm, [0xe9faff, 0xffffff, 0xdceeff]][q].map(
      (c) => new T.Color(c),
    );
    const seed = Array.from({ length: n }, () => ({
      x: rng() * 34,
      z: rng() * 34,
      angle: rng() * tau,
      offset: rng(),
      len: 0.529 + 0.716 * rng(),
      rate: 0.688 + 0.634 * rng(),
      color: hues[floor(rng() * hues.length)],
    }));
    stream.step = (v, t, cam, small, steady) => {
      const near = v.parley || v.stroll;
      const source = near ? cam.position : v.game.h;
      const count = floor(n * (small ? 0.726 : 1) * (steady ? 0.48 : 1) * (near ? 1 : 0.83));
      const scale = v.mood === 2 ? (glow ? 1 : 0.656) : glow ? 0.827 : 1;
      const height = [7.34, 1.97, 6.44, 8.642][q];
      const wind = [0.43, 0.19, 0.987, 0.386][q];
      const time = steady ? t * 0.526 : t;
      const gust = sin(time * 0.759);
      stream.open(cam);
      for (let i = 0; i < count; i++) {
        const p = seed[i],
          u = time * p.rate,
          a = p.angle;
        const phase = (p.offset + u * (q === 3 ? 0.179 : 0.11)) % 1;
        const dx = fold(p.x - source.x + wind * u + sin(a + u * 1.096) * 0.483 + gust * wind * 0.76);
        const dz = fold(p.z - source.z + 0.149 * u + cos(a + u * 0.877) * 0.616);
        const x = source.x + dx,
          z = source.z + dz;
        let weight = smooth((17 - max(abs(dx), abs(dz))) * 0.326) * scale;
        if (near) {
          const d2 = dx * dx + dz * dz;
          weight *= v.parley ? 0.467 * smooth((d2 - 13.175) / 19.31) : smooth((d2 - 1.32) / 4.322);
        }
        // Blossom and autumn leaves gather along the gardens, not on
        // the exposed timber span. Keep this fade world-anchored so
        // petals never stick to the masonry as the visitor turns.
        if (!glow && z > 25 && z < 42.5 && abs(x) < 4)
          weight *= 1 - smooth((z - 25) * 0.44) * smooth((42.5 - z) * 0.24) * smooth((4 - abs(x)) * 0.58);
        if (!glow || q === 3) weight *= smooth(min(phase * 18, (1 - phase) * 12.46));
        if (weight < 0.04) continue;
        const floor = z > 28 ? 0.59 : abs(x) > 17.89 ? 0.67 : 0.032;
        if (q === 1) {
          // Lower lamps follow the flowers, pulsing independently rather
          // than matching the clock or the flash of a combat strike.
          if (z < 27.62 && (abs(x) > 18.54 || abs(z) > 20.57)) continue;
          const y = floor + 0.32 + p.offset * height + 0.174 * sin(u * 1.573 + a) + 0.096 * cos(u * 2.174);
          const shine = 0.378 + 0.297 * sin(2.81 * u + a) + 0.239 * cos(1.747 * u - a);
          const alpha = weight * clip(shine + 0.137);
          stream.spark(x, y, z, p.len * 0.158, p.color, alpha);
          stream.spark(x, y, z, p.len * 0.041, p.color, alpha);
          continue;
        }
        const y = floor + height * (1 - phase) + 0.091 * sin(a + u * 1.742);
        if (q === 3) {
          stream.spark(x, y, z, p.len * 0.066, p.color, weight * 0.825, 0.016, 0.031, 0.01);
          continue;
        }
        const a2 = a + u * 2.091;
        const len = (q === 0 ? 0.066 : 0.09) * p.len;
        stream.leaf(
          x,
          y,
          z,
          len,
          len * (q === 0 ? 0.984 : 0.798),
          a + u * 1.721,
          a2 + 0.39 * gust,
          0.866 * sin(a2),
          p.color,
          weight * 0.841,
        );
      }
      stream.finish();
    };
    return stream;
  }

  // Paper lights in a single instanced draw. The glowing envelope has a
  // real rim and a suspended brass cup, visible when viewed from below.
  function skyLanterns() {
    const f = new Form();
    const point = (n, h, r) => [sin((n * pi) / 4) * r, h, cos((n * pi) / 4) * r];
    for (let j = 0; j < 8; j++) {
      const strip = (c, y0, r0, y1, r1, a, b) =>
        f.face(
          c,
          [point(j, y0, r0), point(j + 1, y0, r0), point(j + 1, y1, r1), point(j, y1, r1)],
          undefined,
          [a, a, b, b],
        );
      strip(0xff6433, -0.189, 0.104, -0.11, 0.171, 0.679, 1);
      strip(0xffad60, -0.11, 0.171, 0.193, 0.193, 1, 0.648);
      strip(0xe75731, 0.193, 0.193, 0.268, 0.112, 0.738, 0.568);
      strip(0xc14b27, 0.268, 0.112, 0.284, 0.001, 0.612, 0.591);
    }
    f.box(0xffdd8a, 0, -0.163, 0, 0.128, 0.116, 0.126);
    for (const d of sides) f.beam(0x552c15, [0.103 * d, -0.185, 0], [0.059 * d, -0.294, 0], 0.018);
    f.box(0xa55928, 0, -0.291, 0, 0.129, 0.056, 0.139);
    const source = f.bake().children[0];
    const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
    const paper = new T.InstancedMesh(source.geometry, m, 20);
    paper.instanceMatrix.setUsage(T.DynamicDrawUsage);
    paper.frustumCulled = false;
    paper.name = "祈愿灯";
    return paper;
  }
  // Launch from open water on each shore. The south emplacements only
  // exist if the walk can cross to the new quarter. Angles are defined in
  // the harbour frame and do not track the viewer's head.
  const moorings = [
    // East of the sail and its rigging from the shipyard overlook.
    [43.2, 9.74, 1.114, 0],
    [1.85, -40.2, 3.247, 1],
    [-40.1, -16.4, 5.719, 2],
    [-14.1, 35.7, 8.059, 3],
    [43.4, 66.7, 3.884, 0],
    [-41.2, 72.2, 6.845, 2],
    [4.3, 102.7, 1.578, 3],
  ];
  function show(q) {
    const stream = new Stream(1000, true, "海港庆典 · 礼花");
    const paper = skyLanterns(),
      dummy = new T.Object3D();
    const group = new T.Group();
    group.add(stream.mesh, paper);
    const rng = random(94278 + q);
    const amber = new T.Color(0xff9738),
      white = new T.Color(0xfff0bd);
    const colors = [
      [0xff7898, 0xffc8bf, 0xffafdf],
      [0x66e9eb, 0xc3ffa6, 0xffd983],
      [0xff7132, 0xffb32d, 0xffdc89],
      [0x92caff, 0xc6f6ff, 0x85ffe4],
    ][q].map((c) => new T.Color(c));
    // A five-lobed flower, willow, sheaf, then a six-rayed winter star.
    const stars = Array.from({ length: 60 }, (_, i) => {
      const a = (i * tau) / 60;
      const theta = q === 3 ? ((i % 6) * pi) / 3 + (rng() - 0.5) * 0.087 : a + 0.031 * rng();
      const r =
        q === 0 ? 0.766 + 0.185 * cos(5 * a) : q === 3 ? 0.232 + 0.079 * floor(i / 6) : 0.462 + 0.539 * rng();
      const vertical =
        q === 0 || q === 3 ? cos(theta) * r : q === 1 ? 0.69 - rng() * 1.26 : 0.238 + 0.724 * rng();
      return {
        x: sin(theta) * r,
        y: vertical,
        z: q === 0 || q === 3 ? 0.359 * (rng() - 0.5) : cos(theta) * r,
        life: 1.313 + 0.726 * rng(),
        radius: 0.109 + 0.064 * rng(),
        color: colors[floor(3 * rng())],
      };
    });
    function charge(age, x, z, axisX, axisZ, second, fade, small) {
      // First the accelerating fuse, then a drag-limited ballistic spray.
      const height = second ? 7.784 : 9.528;
      const power = second ? 2.689 : 3.456;
      const climb = 1.172;
      const elapsed = age - climb;
      if (age < 0 || elapsed > 2.056) return;
      if (elapsed < 0) {
        const u = age / climb;
        for (let j = 0; j < 14; j++) {
          const lag = j * 0.0142;
          const p = u - lag;
          if (p < 0) continue;
          const y = 0.163 + height * p * (2 - p);
          const offset = sin(8 * p) * lag * 0.944;
          stream.spark(
            x + offset,
            y,
            z + 0.137 * cos(23 * p) * lag,
            0.119,
            amber,
            fade * (1 - 4 * lag),
            0,
            0.359 - 0.231 * p,
            0,
          );
          if (!j) stream.spark(x, y, z, 0.232, white, fade);
        }
        return;
      }
      const u = elapsed,
        v = 1 - Math.exp(-u * 1.577);
      const drag = power * 1.184 * v,
        fall = u * (0.629 - u * 1.871);
      const lift = height + 0.163 + fall;
      stream.spark(x, lift, z, 0.87 + u * 1.984, white, 0.657 * fade * clip(1 - u * 1.643));
      stream.spark(x, lift, z, 3.472 + u * 1.846, colors[0], 0.196 * fade * clip(1 - u * 0.955));
      for (let j = 0; j < stars.length; j++) {
        const s = stars[j];
        const delta = s.life - u;
        if (delta <= 0) continue;
        const pulse = clip(delta * 1.613) * (0.894 + 0.103 * sin(j + u * 11.37));
        const dx = s.x * axisX + s.z * axisZ,
          dz = s.x * axisZ - s.z * axisX;
        const rate = (1 - v) * power * 0.375;
        const a = x + drag * dx + 0.269 * u,
          b = lift + drag * s.y,
          c = z + drag * dz - 0.084 * u;
        stream.spark(
          a,
          b,
          c,
          s.radius,
          s.color,
          pulse * fade,
          dx * rate,
          s.y * rate + 0.052 - 0.463 * u,
          dz * rate,
        );
        // Keep the star itself whole even at low quality. The fine sparks
        // lag behind it, and extinguish shortly after the main charge.
        stream.spark(a, b, c, s.radius * 0.874, second ? amber : white, pulse * fade);
        if (!small && j % 2 && u > 0.108) {
          const d = 0.103 + 0.059 * cos(j * 2.791);
          const slip = power * 1.184 * (1 - v) * (Math.exp(d * 1.577) - 1);
          const drop = d * (3.742 * u - 0.629 - 1.871 * d);
          stream.spark(
            a - slip * dx,
            b - slip * s.y + drop,
            c - slip * dz,
            s.radius * 0.66,
            amber,
            0.582 * pulse * fade,
          );
        }
      }
    }
    function step(cam, time, south, small, weight) {
      stream.open(cam);
      let count = 0;
      for (let i = 0; i < moorings.length; i++) {
        if (i >= 4 && !south) break;
        const [x, z, offset, side] = moorings[i];
        const range = Math.hypot(cam.position.x - x, cam.position.z - z);
        if (range >= 58 || range < 7.2) continue;
        const axisX = [0, 1, 0, -1][side],
          axisZ = [1, 0, -1, 0][side];
        const fade = smooth((58 - range) / 24) * smooth((range - 7) / 6.5) * weight;
        // Four shore stations can be nearby, but no viewer looks into two
        // harbours at once. Skip long journeys behind the camera.
        const m = cam.matrixWorld.elements;
        if ((x - cam.position.x) * m[8] + (z - cam.position.z) * m[10] > range * 0.18) continue;
        const age = (time + offset) % 8.312;
        charge(age, x - 3.43 * axisX, z - 3.43 * axisZ, axisX, axisZ, false, fade, small);
        charge(age - 0.784, x + 2.28 * axisX, z + 2.28 * axisZ, axisX, axisZ, true, fade, small);
        for (let j = 0; j < 4; j++) {
          const t = (time * 0.063 + offset * 0.796 + j * 0.259) % 1;
          const size = (0.81 + 0.237 * sin(j * offset)) * smooth(t * 9) * smooth((1 - t) * 6) * fade;
          if (size < 0.04 || count >= paper.instanceMatrix.count) continue;
          const d = (j - 1.5) * 5.18 + 2.863 * t + 0.54 * cos(time * 0.546 + j);
          const a = x + axisX * d + axisZ * 3.013,
            b = 0.61 + 9.873 * t + 0.168 * sin(j + time),
            c = z + axisZ * d - axisX * 3.013;
          dummy.position.set(a, b, c);
          dummy.rotation.set(0.087 * sin(time + j), j + 0.681 * t, 0.113 * cos(time * 0.728));
          dummy.scale.setScalar(size);
          dummy.updateMatrix();
          paper.setMatrixAt(count++, dummy.matrix);
          stream.spark(a, b, c, 0.961 * size, amber, 0.43 * fade);
        }
      }
      paper.visible = count > 0;
      paper.count = count;
      if (count) paper.instanceMatrix.needsUpdate = true;
      stream.finish();
    }
    return { group, step };
  }

  function stamp(s) {
    const q = season(s.civic);
    return q < 0 ? "" : "/season/" + q;
  }
  function changed(v) {
    const c = v.game.s.civic,
      q = season(c);
    return (v.seasonal?.quarter ?? -1) !== q || (q >= 0 && !!c.festival !== v.seasonal.festival);
  }
  function install(v) {
    const terrain = v.landscape?.children.find((obj) => obj.userData.year);
    terrain?.userData.plant?.(v.game.s.buildings);
    if (!changed(v)) return;
    const c = v.game.s.civic,
      q = season(c);
    terrain?.userData.year(q, ...soil[q + 1]);
    if (v.seasonal) Art.release(v.seasonal.live);
    v.seasonal = null;
    if (q < 0) return;
    const live = new T.Group(),
      weather = air(q);
    live.name = C.seasons[q];
    live.add(weather.mesh);
    live.visible = false;
    v.scene.add(live);
    v.seasonal = { quarter: q, festival: !!c.festival, weather, live, sky: null };
  }
  function plan(v, b) {
    if (!v.seasonal || (b.type !== 8 && b.type !== 10 && b.type !== 14)) return b;
    return { ...b, harborQuarter: v.seasonal.quarter };
  }
  function advance(v, t) {
    const s = v.seasonal;
    if (!s) return;
    const p = v.parley,
      w = v.stroll,
      steady = v.feedback === 0;
    if (v.people)
      for (const actor of v.people.children) {
        const u = actor.userData;
        if (!u.clasp) continue;
        // A portrait is a child rig. Its own rosette replaces the one on
        // the parent's hidden body only for the duration of the exchange.
        u.clasp.visible = actor !== p?.actor || !p.portrait?.userData.coat;
        u.festival = s.festival && !steady && !p;
      }
    // Preserve unobstructed sunny, construction and map views. This is
    // checked each frame so L, motion reduction and dialogue are immediate.
    s.live.visible = v.mood !== 1 && !v.south && (!v.build || !!w || !!p);
    if (!s.live.visible) return;
    const small = v.quality === "fast" || (v.software && v.quality !== "fine");
    const cam = p?.camera ?? w?.camera ?? v.camera;
    s.weather.step(v, t, cam, small, steady);
    const running =
      !steady &&
      (w || p) &&
      v.game.s.civic.works[0] &&
      Math.abs(cam.position.z - 3.318) < 9.5 &&
      Art.traffic?.spray;
    if (running) {
      if (!s.spray) {
        s.spray = new Stream(48, true, "Quay fountain droplets");
        s.live.add(s.spray.mesh);
      }
      Art.traffic.spray(s.spray, cam, t);
    } else if (s.spray) s.spray.mesh.visible = false;
    const fade = p ? smooth(1 - (p.age ?? 1) * 3.88) : 1;
    const enabled = s.festival && !steady && !!w && fade > 0;
    if (enabled && !s.sky) {
      s.sky = show(s.quarter);
      s.live.add(s.sky.group);
    }
    if (s.sky) {
      s.sky.group.visible = enabled;
      if (enabled) s.sky.step(cam, w.age ?? t, !!w.quay, small, fade);
    }
  }
  return { stamp, changed, install, advance, plan, tree, decorate, dress };
})();
