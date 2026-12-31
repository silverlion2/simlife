"use strict";
// A clinker skiff in the same metre scale as the knight. The water plane
// owns the surface, the tilted hull owns every rowlock and hand target.
// Wake crests, blade vortices and falling drops retain their world positions.
Art.skiff = (() => {
  const { T, pi, tau, alloy, tile, lit } = Art;
  const { Work } = Art.waystones;
  const { sin, cos, min, max, abs, tanh, atan2, sqrt } = Math;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const Q = () => new T.Quaternion();
  const ease = (a, b, t) => T.MathUtils.smoothstep(t, a, b);
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const mix = (a, b, u) => a + (b - a) * u;
  const sides = [-1, 1],
    sea = -0.4;
  const locker = 0.609,
    pivotY = 0.587,
    pivotZ = 0.337,
    handle = 0.527,
    spoon = 1.529;
  const hipY = 0.569,
    hipZ = -0.127;
  const oak = tile(0, 0xb37744),
    pine = tile(0, 0xe4b979),
    walnut = tile(0, 0x754530);
  const pitch = tile(0, 0x452d26),
    rawhide = tile(0, 0x713823),
    cord = 0xd6b783;
  const brass = alloy(0xffca68),
    copper = alloy(0xd98b44),
    steel = alloy(0x575661);
  const dyes = [
    [0x875133, 0xb87940, 0xf7cf85, 0xb23528], // amber oak
    [0x144d50, 0x258a7d, 0xf6e1b6, 0x309d8b],
    [0x6a2121, 0xba402a, 0xffc66e, 0xb52e25],
    [0x182540, 0x293f70, 0xffbd46, 0x2b4685],
  ];
  const deckPlans = new WeakMap(),
    crew = new WeakMap();
  const matrix = new T.Matrix4(),
    relative = new T.Matrix4();
  const euler = new T.Euler(),
    turn = Q();
  const v = V(),
    u = V(),
    target = V(),
    guide = V(),
    grip = Q(),
    aim = V(),
    tip = V();
  const vertical = V(0, 1, 0),
    down = V(0, -1, 0);

  // Stem to transom, each station defines the waterline and sheer. The
  // overlapping edges are separate strips, including their inner faces.
  const spine = [
    [-1.533, 0.328, 0.471],
    [-1.31, 0.407, 0.431],
    [-1.019, 0.478, 0.391],
    [-0.641, 0.552, 0.353],
    [-0.337, 0.584, 0.343],
    [0, 0.597, 0.342],
    [0.272, 0.59, 0.356],
    [0.539, 0.561, 0.373],
    [0.823, 0.501, 0.407],
    [1.047, 0.431, 0.443],
    [1.239, 0.337, 0.493],
    [1.413, 0.217, 0.538],
    [1.541, 0.101, 0.588],
    [1.593, 0.022, 0.626],
  ];
  const planks = [
    [0.149, -0.273],
    [0.591, -0.17],
    [0.813, -0.045],
    [0.909, 0.093],
    [0.967, 0.232],
    [1, 0.351],
  ];
  function plank([z, r, h], d, j, lip = 0) {
    const [run, y] = planks[j],
      level = (y + 0.273) / 0.624;
    const loft = (h - 0.351) * level;
    return [
      d * (run * r + lip),
      y + loft + (1 - level) * 0.139 * abs(z / 1.6) ** 3,
      z * (0.935 + 0.065 * level),
    ];
  }
  function shell(f, d, a, b, edge) {
    const t = spine.length - 1;
    for (let j = 1; j < planks.length; j++) {
      const coat = [pitch, pitch, walnut, a, b, a][j];
      for (let i = 0; i < t; i++) {
        const n = d > 0 ? i : i + 1,
          k = d > 0 ? i + 1 : i;
        const p = spine[n],
          q = spine[k];
        const bottom = plank(p, d, j - 1, 0.014),
          next = plank(q, d, j - 1, 0.014);
        const upper = plank(p, d, j),
          end = plank(q, d, j);
        const stripe = (s, h) => [(s[0] + 1.54) / 3.2, 0.1 + (j - 1) * 0.149 + h * 0.113];
        f.face(
          coat,
          [bottom, upper, end, next],
          [stripe(p, 0), stripe(p, 1), stripe(q, 1), stripe(q, 0)],
          [0.731, 1.146, 1.146, 0.731],
        );
        f.face(pitch, [plank(p, d, j - 1), bottom, next, plank(q, d, j - 1)]);
        if (j > 2)
          f.face(
            j === 5 ? oak : walnut,
            [
              plank(p, d, j - 1, -0.029),
              plank(q, d, j - 1, -0.029),
              plank(q, d, j, -0.029),
              plank(p, d, j, -0.029),
            ],
            undefined,
            [0.524, 0.524, 0.871, 0.871],
          );
        if (j > 3 && i % 2 === 1) {
          const [x, y, z] = plank(p, d, j - 1, 0.016);
          f.rock(copper, x, y + 0.034, z, 0.037, 0.041, 0.042);
        }
      }
    }
    const rail = (paint, j, off, dy, r) =>
      f.sweep(
        paint,
        spine.map((p) => {
          const [x, y, z] = plank(p, d, j, off);
          return [x, y + dy, z, r];
        }),
        6,
      );
    rail(edge, 4, 0.017, 0.027, 0.021);
    rail(oak, 5, -0.009, 0.012, 0.044);
    rail(steel, 5, 0.017, 0.004, 0.019);
    rail(brass, 5, 0.007, 0.037, 0.014);
    for (const i of [1, 2, 3, 5, 7, 8, 10, 11]) {
      const p = spine[i];
      f.sweep(
        pine,
        [2, 3, 4, 5].map((j) => [...plank(p, d, j, -0.042), 0.028]),
        5,
      );
    }
    // An inlaid paired wave at the prow and stern.
    for (const i of [0, 1, 8, 9, 10, 11]) {
      const p = spine[i],
        q = spine[i + 1];
      const [x, y, z] = plank(p, d, 5, 0.013),
        [w, h, k] = plank(q, d, 5, 0.013);
      f.sweep(
        edge,
        [
          [x, y - 0.029, z, 0.009],
          [(x + w) / 2, (y + h) / 2 - 0.077, (z + k) / 2, 0.018],
          [w, h - 0.029, k, 0.009],
        ],
        4,
      );
    }
    // Forged rowlock at the height of the oarsman's belt.
    const x = d * locker;
    f.beam(oak, [d * 0.519, 0.183, pivotZ], [x, 0.559, pivotZ], 0.083);
    f.beam(steel, [d * 0.556, 0.374, pivotZ - 0.152], [x, 0.517, pivotZ], 0.033);
    for (const y of [0.392, 0.483, 0.524]) f.rod(copper, x, y, pivotZ, 0.133, 0.026, 0.129);
    f.hoop(brass, x, pivotY, pivotZ, 0.084, 0.016, 0, pi / 2);
    f.rod(steel, x, 0.497, pivotZ, 0.081, 0.092, 0.082);
  }
  function deck(f, a, b, edge, cloth) {
    for (const d of sides) shell(f, d, a, b, edge);
    for (const i of [0, spine.length - 1]) {
      const p = spine[i];
      for (let j = 1; j < planks.length; j++) {
        const d = i ? 1 : -1;
        f.face(j === 5 ? a : walnut, [
          plank(p, -d, j - 1),
          plank(p, d, j - 1),
          plank(p, d, j),
          plank(p, -d, j),
        ]);
      }
      const [x, y, z] = plank(p, 1, 5);
      f.beam(oak, [-x, y, z], [x, y, z], 0.082);
      f.beam(brass, [-x, y + 0.038, z], [x, y + 0.038, z], 0.024);
    }
    // Dry floorboards close the bottom just above the water. The legs
    // brace against a raised stretcher independent of the rocking hull.
    for (let i = -3; i <= 3; i++) {
      const l = 1.433 - (i / 3) ** 2 * 0.493;
      const x = i * 0.141;
      f.box(i % 2 ? oak : walnut, x, 0.047, -0.024, 0.146, 0.079, 2 * l);
      if (abs(i) < 3) for (const d of sides) f.rock(steel, x, 0.093, d * (l - 0.129), 0.044, 0.019, 0.042);
    }
    f.box(pine, 0, 0.087, 0.957, 0.74, 0.052, 0.382);
    f.box(oak, 0, 0.139, 1.153, 0.646, 0.063, 0.081);
    for (const z of [-1.176, hipZ, 1.292]) {
      const y = z > 1 ? 0.377 : z < -1 ? 0.318 : 0.368;
      const width = z > 1 ? 0.533 : z < -1 ? 0.803 : 1.106;
      const l = z > 1 ? 0.276 : 0.309;
      f.box(pine, 0, y, z, width, 0.063, l);
      for (const d of sides) {
        f.box(walnut, d * width * 0.37, y - 0.119, z, 0.107, 0.271, l * 0.76);
        f.box(brass, d * width * 0.401, y + 0.035, z, 0.044, 0.017, l + 0.013);
        f.rock(steel, d * width * 0.401, y + 0.044, z, 0.04, 0.022, 0.039);
      }
    }
    f.box(rawhide, 0, 0.421, hipZ, 0.591, 0.037, 0.323);
    f.box(cloth, 0, 0.444, hipZ, 0.567, 0.018, 0.302);
    for (const d of sides) f.box(edge, 0.233 * d, 0.455, hipZ, 0.026, 0.009, 0.311);
    // Brass cap and swept beak, with a horn cleat set behind the lamp.
    f.sweep(
      brass,
      [
        [0, 0.087, 1.533, 0.036],
        [0, 0.436, 1.587, 0.061],
        [0, 0.694, 1.639, 0.048],
        [0, 0.749, 1.607, 0.027],
        [0, 0.72, 1.562, 0.011],
      ],
      7,
    );
    for (const z of [-1.324, 1.269]) {
      const y = z < 0 ? 0.368 : 0.421;
      f.rod(steel, 0, y + 0.038, z, 0.073, 0.081, 0.067);
      f.rod(copper, 0, y + 0.081, z, 0.048, 0.298, 0.048, 0, 0, pi / 2);
    }
    for (let n = 0; n < 4; n++)
      f.hoop(cord, 0.163, 0.355 + n * 0.024, -1.143, 0.124 - n * 0.008, 0.021, pi / 2);
    f.sweep(
      cord,
      [
        [0.13, 0.429, -1.207, 0.018],
        [0.012, 0.396, -1.29, 0.017],
        [-0.099, 0.429, -1.361, 0.017],
        [-0.078, 0.444, -1.444, 0.016],
        [0.01, 0.461, -1.52, 0.015],
      ],
      6,
    );
    // Two leather-lined chocks cradle the equipped weapon along the
    // port gunwale. Opposite them, a short strap hangs the shield outside.
    for (const [x, z] of [
      [-0.539, -0.596],
      [-0.572, 0.087],
    ]) {
      f.sweep(
        rawhide,
        [
          [x, 0.312, z, 0.038],
          [x, 0.437, z, 0.037],
          [-0.462, 0.415, z, 0.035],
          [-0.374, 0.377, z, 0.03],
          [-0.374, 0.469, z, 0.027],
        ],
        6,
      );
      f.rock(copper, x - 0.029, 0.392, z, 0.043, 0.074, 0.052);
      f.box(brass, -0.374, 0.456, z, 0.067, 0.034, 0.059);
    }
    for (const z of [-0.879, -0.614]) {
      f.sweep(
        rawhide,
        [
          [0.463, 0.289, z, 0.029],
          [0.46, 0.458, z, 0.028],
          [0.526, 0.529, z, 0.031],
          [0.542, 0.381, z, 0.031],
        ],
        6,
      );
      f.rock(brass, 0.51, 0.512, z, 0.071, 0.053, 0.066);
    }
    // A rolled sail and its two leather lashings under the stern seat.
    f.rod(cloth, 0, 0.232, -0.839, 0.247, 0.704, 0.231, 0, 0, pi / 2);
    for (const d of sides) {
      f.rod(rawhide, d * 0.224, 0.232, -0.839, 0.254, 0.072, 0.242, 0, 0, pi / 2);
      f.box(brass, d * 0.224, 0.297, -0.749, 0.054, 0.043, 0.047);
    }
  }

  function lantern(f) {
    const x = -0.111,
      z = 1.407;
    f.rod(oak, x, 0.505, z, 0.081, 0.229, 0.081);
    f.turn(
      brass,
      x,
      0.573,
      z,
      [
        [0, 0.101],
        [0.047, 0.129],
        [0.071, 0.126],
        [0.076, 0.084],
      ],
      1,
      8,
    );
    f.rod(lit(0xffb645), x, 0.768, z, 0.199, 0.242, 0.189);
    f.turn(
      copper,
      x,
      0.852,
      z,
      [
        [0, 0.13],
        [0.043, 0.146],
        [0.064, 0.121],
        [0.101, 0.058],
        [0.125, 0.071],
        [0.141, 0.018],
      ],
      1,
      8,
    );
    for (let i = 0; i < 6; i++) {
      const t = (i * pi) / 3;
      f.rod(steel, x + 0.098 * sin(t), 0.763, z + 0.098 * cos(t), 0.016, 0.219, 0.016);
    }
    f.hoop(brass, x, 1.014, z, 0.053, 0.011);
    return Art.halo(0xff8a27, 1.312, 0.63);
  }

  // A long loom, round leather in the crutch and a cupped blade with a
  // protected heel. All three rotate about the same pin in the gunwale.
  function oar(d, main, trim) {
    const f = new Work();
    f.turn(
      oak,
      0,
      0,
      0,
      [
        [-0.657, 0],
        [-0.656, 0.033],
        [-0.611, 0.037],
        [-0.394, 0.031],
        [-0.232, 0.044],
        [0.041, 0.038],
        [0.691, 0.031],
        [1.136, 0.023],
        [1.233, 0.014],
      ],
      1,
      8,
    );
    for (const [y, r, l, c] of [
      [-handle, 0.041, 0.194, rawhide],
      [-0.643, 0.046, 0.032, brass],
      [-0.414, 0.039, 0.022, brass],
      [-0.042, 0.053, 0.238, rawhide],
      [-0.149, 0.056, 0.034, copper],
      [0.084, 0.052, 0.036, copper],
      [0.921, 0.036, 0.059, brass],
    ])
      f.rod(c, 0, y, 0, r * 2, l, r * 2);
    const width = [0.023, 0.047, 0.081, 0.101, 0.096, 0.074, 0.036];
    const dist = [0.871, 1.014, 1.157, 1.317, 1.429, 1.491, spoon];
    function strip(j, k, a) {
      const g = width[j],
        p = g * k;
      return [p, dist[j], a * (0.019 - 0.011 * abs(k)) + 0.181 * g * k * k];
    }
    for (let j = 1; j < width.length; j++) {
      for (const k of [-1, 0]) {
        const c = j === 6 ? brass : j === 4 ? trim : j > 2 ? main : pine;
        f.face(c, [strip(j - 1, k, 1), strip(j - 1, k + 1, 1), strip(j, k + 1, 1), strip(j, k, 1)]);
        f.face(c, [strip(j - 1, k, -1), strip(j, k, -1), strip(j, k + 1, -1), strip(j - 1, k + 1, -1)]);
      }
      for (const k of sides)
        f.face(walnut, [strip(j - 1, k, -k), strip(j, k, -k), strip(j, k, k), strip(j - 1, k, k)]);
    }
    f.box(brass, 0, spoon, 0, 0.076, 0.017, 0.03);
    f.sweep(
      pine,
      [
        [0, 0.921, 0.025, 0.018],
        [0, 1.201, 0.02, 0.014],
        [0, 1.411, 0.02, 0.008],
      ],
      5,
    );
    const shaft = f.bake();
    shaft.position.set(d * locker, pivotY, pivotZ);
    shaft.name = d < 0 ? "Port oar" : "Starboard oar";
    const mark = new T.Object3D();
    mark.name = "Grip";
    mark.position.y = -handle;
    shaft.add(mark);
    return { shaft, mark, d, tip: V(), last: V(), bank: 0, loaded: false };
  }
  function stain(state, index) {
    if (state.paint === index) return;
    if (state.skin) Art.release(state.skin);
    state.paint = index;
    const [a, b, e, h] = dyes[index],
      f = new Work();
    const main = index ? { tint: b, scale: 1.396 } : tile(0, b, 1.523),
      trim = alloy(e);
    deck(f, index ? { tint: a, scale: 1.832 } : tile(0, a, 1.501), main, trim, Art.patina.canvas(h));
    const light = (state.light = lantern(f));
    light.position.set(-0.111, 0.768, 1.403);
    f.group.add(light);
    const skin = (state.skin = Art.patina.bake(f));
    skin.name = "Clinker planking";
    const old = state.oars;
    state.oars = sides.map((d, i) => {
      const made = oar(d, main, trim),
        last = old?.[i];
      if (last) {
        made.ready = last.ready;
        made.loaded = last.loaded;
        made.bank = last.bank;
        made.last.copy(last.last);
      }
      return made;
    });
    for (const o of state.oars) skin.add(o.shaft);
    screen(skin, state.gate);
    state.hull.add(skin);
  }
  function standard(state, s) {
    const f = s.flagstaff,
      loom = s.stitch?.on ? s.stitch : null;
    const seal = f?.level && !f.hidden ? 1 + (((f.metal * 6 + f.dye) * 6 + f.crest) * 4 + f.cut) : 0;
    if (state.seal === seal && (!seal || (state.dots === loom?.dots && state.border === loom?.edge))) return;
    if (state.flag) Art.release(state.flag);
    state.flag = null;
    state.dots = loom?.dots;
    state.border = loom?.edge;
    state.seal = seal;
    if (!seal) return;
    const flag = (state.flag = FrostFlagstaffArt.banner(s));
    flag.position.set(0.256, 0.433, -1.478);
    flag.scale.setScalar(0.369);
    flag.rotation.y = pi + 0.145;
    screen(flag, state.gate);
    state.hull.add(flag);
  }

  // The cane bends progressively through the last two pieces. The line
  // passes through the same moving eye as the visible brass tip.
  const length = 2.029;
  function lineRod(state) {
    const f = new Work();
    f.rod(rawhide, 0, -0.023, 0, 0.052, 0.641, 0.057);
    for (const y of [-0.349, -0.23, 0.156, 0.271]) f.rod(brass, 0, y, 0, 0.067, 0.033, 0.066);
    const knots = [];
    for (let i = 0; i <= 15; i++)
      knots.push([0, 0.243 + ((length - 0.243) * i) / 15, 0, 0.0214 - (0.014 * i) / 15]);
    f.sweep(pine, knots, 7);
    for (const n of [0, 3, 7, 11, 15]) {
      const [, y, , r] = knots[n];
      f.rod(steel, 0, y, 0, 2.294 * r, 0.037, 2.294 * r);
      f.hoop(brass, 0, y, 0.017 + r, 0.019, 0.005, 0, pi / 2);
    }
    f.rod(brass, -0.047, -0.128, 0.055, 0.122, 0.089, 0.122, 0, 0, pi / 2);
    f.rod(steel, -0.071, -0.128, 0.055, 0.109, 0.047, 0.109, 0, 0, pi / 2);
    f.rod(cord, -0.079, -0.128, 0.055, 0.096, 0.048, 0.096, 0, 0, pi / 2);
    const pole = f.bake();
    pole.name = "Willow and brass";
    const points = pole.children.map((m) => {
      const g = m.geometry,
        p = g.attributes.position,
        n = g.attributes.normal;
      p.setUsage(T.DynamicDrawUsage);
      n.setUsage(T.DynamicDrawUsage);
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.55;
      return { p, n, rest: p.array.slice(), normals: n.array.slice() };
    });
    const r = new Work();
    r.beam(copper, [0, 0, 0], [0, 0.098, 0], 0.021);
    r.rod(walnut, -0.071, 0.095, 0, 0.042, 0.148, 0.042, 0, 0, pi / 2);
    r.rod(brass, -0.148, 0.095, 0, 0.043, 0.029, 0.043, 0, 0, pi / 2);
    const crank = r.bake();
    crank.position.set(-0.102, -0.128, 0.055);
    crank.name = "Reel";
    pole.add(crank);
    state.hull.add(pole);
    return { pole, crank, points, flex: 0, spin: 0 };
  }
  function flexRod(rod, load) {
    if (rod.flex === load) return;
    rod.flex = load;
    for (const { p, n, rest, normals } of rod.points) {
      for (let i = 0; i < p.count; i++) {
        const j = i * 3,
          y = rest[j + 1];
        if (y < 0.276) continue;
        const b = clamp((y - 0.276) / (length - 0.276)),
          bend = load * b * b;
        // Shorten the axial projection as the tip folds under tension.
        const a = bend * 1.714;
        const c = cos(a),
          s = sin(a),
          z = rest[j + 2];
        p.setXYZ(i, rest[j], y - 0.532 * bend * bend * b - z * s, z * c + bend * b);
        n.setXYZ(
          i,
          normals[j],
          normals[j + 1] * c - normals[j + 2] * s,
          normals[j + 2] * c + normals[j + 1] * s,
        );
      }
      p.needsUpdate = n.needsUpdate = true;
    }
  }
  function rodTip(rod, point) {
    const a = rod.flex;
    return point
      .set(0, length - 0.532 * a * a - 0.0244 * sin(a * 1.714), 0.0244 * cos(a * 1.714) + a)
      .applyMatrix4(rod.pole.matrixWorld);
  }

  // The surface uses one dynamic batch, with an explicit budget even at
  // maximum speed. Samples age in world space. Turning the hull leaves
  // the old wake in the channel, and stopping lets it break up naturally.
  function disturbance(group) {
    const cap = 728,
      geom = new T.BufferGeometry(),
      index = [];
    const xyz = new T.BufferAttribute(new Float32Array(cap * 12), 3).setUsage(T.DynamicDrawUsage);
    const rgba = new T.BufferAttribute(new Float32Array(cap * 16), 4).setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) {
      const j = i * 4;
      index.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    geom.setAttribute("position", xyz);
    geom.setAttribute("color", rgba);
    geom.setIndex(index);
    const foam = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexColors: true,
      }),
    );
    // One interpolated cross-section for the whole wash, including the
    // short copper reflections at the bow. The eddies cross the edges of
    // each strip in world space, so they never rotate with the oarsman.
    const tWash = { value: 0 };
    const wash = new Float32Array(cap * 8);
    for (let i = 0; i < cap; i++) wash.set([0, -1, 0, 1, 1, 1, 1, -1], i * 8);
    geom.setAttribute("wake", new T.BufferAttribute(wash, 2));
    foam.material.onBeforeCompile = (shader) => {
      shader.uniforms.ebbClock = tWash;
      shader.vertexShader =
        "attribute vec2 wake;varying vec4 breakwater;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nbreakwater=vec4(wake,(modelMatrix*vec4(transformed,1.)).xz);",
        );
      shader.fragmentShader =
        `varying vec4 breakwater;
        uniform float ebbClock;
        float sprayGrain(vec2 p){
          vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
          k+=dot(k,k.yzx+33.33);
          return fract((k.x+k.y)*k.z);
        }
        float sprayNoise(vec2 p){
          vec2 cell=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(sprayGrain(cell),sprayGrain(cell+vec2(1.,0.)),f.x),
                     mix(sprayGrain(cell+vec2(0.,1.)),sprayGrain(cell+vec2(1.)),f.x),f.y);
        }
      ` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec2 beach=breakwater.zw;
          float hour=ebbClock;
          float drift=sin(11.9*beach.x+8.6*beach.y+hour*2.15)+cos(10.6*beach.x-9.3*beach.y+hour*2.437);
          float grain=2.*sprayNoise(beach*13.42+drift*.546+hour*vec2(.519,-.614))-1.;
          float bubble=2.*sprayNoise(beach*43.69+grain*1.844+hour*.722)-1.;
          float crossline=abs(breakwater.y+.141*drift+.277*grain);
          float edge=smoothstep(0.,.269,min(breakwater.x,1.-breakwater.x));
          float streak=1.-smoothstep(.11,.99,crossline+.079*bubble);
          float ridge=smoothstep(-.59,.651,grain+.194*drift+.366*bubble+.086);
          outgoingLight+=vec3(.22,.21,.17)*ridge*streak;
          diffuseColor.a*=edge*streak*(.226+ridge*1.013);
          #include <opaque_fragment>`,
        );
    };
    foam.name = "Wake and blade pools";
    foam.material.forceSinglePass = true;
    foam.frustumCulled = false;
    const shade = Art.shadow(1.978, 4.312, 0.653);
    shade.position.y = 0.009;
    shade.userData.floorContact = true;
    group.add(foam, shade);
    const trail = Array.from({ length: 52 }, () => ({ age: 10 }));
    const eddies = Array.from({ length: 10 }, () => ({ age: 10 }));
    let next = 0,
      ring = 0,
      count = 0;
    const frost = [0.748, 0.939, 1],
      green = [0.174, 0.486, 0.521],
      lamp = [1, 0.506, 0.108];
    function quad(x, z, u, v, l, k, r, h, c, a, y = 0.017, lift = 0) {
      if (a < 0.008 || count >= cap) return;
      const n = count++ * 4;
      xyz.setXYZ(n, x, y, z);
      xyz.setXYZ(n + 1, u, y, v);
      xyz.setXYZ(n + 2, l, y + lift, k);
      xyz.setXYZ(n + 3, r, y + lift, h);
      for (let i = n; i < n + 4; i++) rgba.setXYZW(i, c[0], c[1], c[2], a);
    }
    function dash(x, z, u, w, width, c, a) {
      const dx = u - x,
        dz = w - z;
      const k = width / max(0.001, sqrt(dx * dx + dz * dz)),
        ax = k * dz,
        az = -k * dx;
      const px = x - dx * 0.228,
        pz = z - dz * 0.228,
        qx = u + dx * 0.228,
        qz = w + dz * 0.228;
      quad(px - ax, pz - az, px + ax, pz + az, qx + ax, qz + az, qx - ax, qz - az, c, a);
    }
    function ellipse(x, z, r, w, a, spin, breaks) {
      const n = 19;
      for (let i = 0; i < n; i++) {
        const t = (i * tau) / n + spin,
          k = t + tau / n;
        const e = r + w * (0.826 + 0.372 * cos(i * 5.22));
        quad(
          x + sin(t) * r,
          z + cos(t) * r,
          x + sin(k) * r,
          z + cos(k) * r,
          x + sin(k) * e,
          z + cos(k) * e,
          x + sin(t) * e,
          z + cos(t) * e,
          frost,
          a * (1 - breaks * 0.48 * (1 + sin(3.139 * i))),
        );
      }
    }
    function disturb(point, lift) {
      const e = eddies[ring];
      ring = (ring + 1) % eddies.length;
      e.x = point.x;
      e.z = point.z;
      e.age = 0;
      e.lift = lift;
    }
    function clear() {
      for (const p of trail) p.age = 10;
      for (const e of eddies) e.age = 10;
    }
    function draw(s, b, dt, fx, night) {
      const t = s.time,
        x = s.origin.x,
        z = s.origin.z,
        angle = b.angle,
        dx = sin(angle),
        dz = cos(angle);
      const pace = s.effort,
        dip = 1 - s.submerge;
      count = 0;
      tWash.value = t;
      shade.rotation.z = angle;
      shade.material.opacity = 0.641 * dip;
      for (const p of trail) p.age += dt;
      for (const e of eddies) e.age += dt;
      const last = trail[(next + trail.length - 1) % trail.length];
      if (
        fx &&
        pace > 0.061 &&
        dt > 0 &&
        (last.age > 0.117 || (x - last.x) ** 2 + (z - last.z) ** 2 > 0.023)
      ) {
        const p = trail[next];
        p.x = x;
        p.z = z;
        p.dx = dx;
        p.dz = dz;
        p.age = 0;
        p.pace = pace * dip;
        next = (next + 1) % trail.length;
      }
      // A wedge of bow pressure, plus intermittent white edges at the rail.
      const strength = fx ? (0.104 + 0.833 * pace) * dip : 0.138 * dip;
      for (const d of sides) {
        for (let i = 1; i < spine.length - 2; i++) {
          const [j, r] = spine[i],
            [k, q] = spine[i + 1];
          const u = 0.026 * sin(t * 4.28 - i * 0.917),
            w = 0.068 + 0.093 * pace;
          const a = d * (r + 0.018 + u),
            b = d * (q + 0.016 + u);
          dash(dx * j + dz * a, dz * j - dx * a, dx * k + dz * b, dz * k - dx * b, w, green, strength * 0.52);
          const v = d * w * (0.344 + 0.269 * sin(t * 4.37 + i));
          dash(
            dx * j + dz * (a + v),
            dz * j - dx * (a + v),
            dx * k + dz * (b + v),
            dz * k - dx * (b + v),
            w * 0.584,
            frost,
            strength * (0.641 + 0.361 * sin(i * 4.76 - t * 5.47)),
          );
        }
        let oldX = -0.69 * dx + d * 0.562 * dz,
          oldZ = -0.69 * dz - d * 0.562 * dx;
        for (let i = 0; i < trail.length; i++) {
          const p = trail[(next + trail.length - 1 - i) % trail.length];
          if (p.age > 1.126) break;
          const age = p.age / 1.126;
          const wobble = sin(i * 3.437 + t * 3.291);
          const span = d * (0.562 + age * (0.592 + 0.694 * p.pace) + 0.036 * wobble);
          const a = p.x - x + span * p.dz - 0.69 * p.dx,
            h = p.z - z - span * p.dx - 0.69 * p.dz;
          const alpha = 0.741 * p.pace * (1 - age) ** 1.49;
          if ((oldX - a) ** 2 + (oldZ - h) ** 2 < 1.2) {
            dash(oldX, oldZ, a, h, 0.197 + 0.213 * age, green, alpha * 0.611);
            dash(oldX, oldZ, a, h, 0.117 + 0.049 * wobble, frost, alpha);
            const offset = d * (0.184 + 0.201 * age);
            if (wobble > -0.639)
              dash(
                oldX + offset * p.dz,
                oldZ - offset * p.dx,
                a + offset * p.dz,
                h - offset * p.dx,
                0.049 + 0.017 * wobble,
                frost,
                alpha * 0.619,
              );
          }
          oldX = a;
          oldZ = h;
        }
      }
      if (fx)
        for (let i = 0; i < eddies.length; i++) {
          const e = eddies[i],
            t = e.age;
          if (t > 0.787) continue;
          const fade = 1 - t / 0.787;
          const u = e.x - x,
            h = e.z - z;
          ellipse(u, h, 0.064 + 0.861 * t, 0.088 * fade, 0.862 * fade, i * 1.71 + t, 0.829);
          if (t < 0.283)
            for (let j = 0; j < 6; j++) {
              const a = j * 2.712 + i * 0.877,
                dist = 0.031 + t * (0.613 + 0.343 * sin(j * 7.216));
              const l = u + dist * sin(a),
                z = h + dist * cos(a);
              const top = (e.lift + 0.61 * sin(a * 3.27)) * t - 4.9 * t * t;
              if (top <= 0.006) continue;
              const w = 0.037 * fade;
              quad(l - w, z, l, z + w, l + w, z, l, z - w, frost, 0.926 * fade, top, 0.061);
            }
        }
      // Elliptical pools continue expanding with the oars at rest.
      if (fx && pace < 0.35)
        for (let n = 0; n < 2; n++) {
          const phase = (t * 0.416 + n * 0.5) % 1;
          for (const o of s.oars) {
            if (o.tip.y > sea + 0.041) continue;
            ellipse(
              o.tip.x - x,
              o.tip.z - z,
              0.162 + 0.413 * phase,
              0.021,
              0.193 * (1 - phase) * (1 - pace / 0.35) * dip,
              t * 0.27,
              0.416,
            );
          }
        }
      const glow = (0.112 + 0.631 * night) * dip;
      for (let i = 0; i < 7; i++) {
        const wave = i * 0.093 + 1.557,
          slip = -0.111 + 0.064 * sin(2.369 * i + t * 4.58);
        const w = (0.33 - 0.033 * i) * (0.718 + 0.32 * cos(i * 3.748 - t * 4.131));
        dash(
          dx * wave + dz * (slip - w),
          dz * wave - dx * (slip - w),
          dx * wave + dz * (slip + w),
          dz * wave - dx * (slip + w),
          0.057,
          lamp,
          glow * (1 - i / 7),
        );
      }
      geom.setDrawRange(0, count * 6);
      xyz.clearUpdateRanges();
      rgba.clearUpdateRanges();
      if (count) {
        xyz.addUpdateRange(0, count * 12);
        rgba.addUpdateRange(0, count * 16);
        xyz.needsUpdate = rgba.needsUpdate = true;
      }
    }
    return { disturb, draw, clear };
  }

  // Travel under a bridge is automatic. Lead the visible keel into its
  // mouth and cut exactly at the timber lip, instead of sinking the hull.
  // Supply a private shader to the two packed field surfaces only while
  // crossing, restoring the original material before any ordinary pose.
  function beneath(source, gate) {
    const material = source.clone(),
      compile = source.onBeforeCompile.bind(source);
    if (source.isShaderMaterial) material.uniforms = { ...source.uniforms };
    material.defaultAttributeValues = source.defaultAttributeValues;
    material.onBeforeRender = source.onBeforeRender;
    const key = "underpass/" + source.customProgramCacheKey();
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.uniforms.spanGate = gate;
      shader.vertexShader =
        "varying float spanZ;\n" +
        shader.vertexShader.replace(
          /void main\s*\(\s*\)\s*\{/,
          (m) => m + " spanZ=(modelMatrix*vec4(position,1.)).z;",
        );
      shader.fragmentShader =
        "uniform vec2 spanGate; varying float spanZ;\n" +
        shader.fragmentShader.replace(
          "#include <colorspace_fragment>",
          `
        if(spanGate.y!=0.){
          float spanGap=(spanGate.x-spanZ)*spanGate.y;
          if(spanGap<0.)discard;
          gl_FragColor.rgb*=mix(vec3(.123,.146,.177),vec3(1.),smoothstep(0.,.531,spanGap));
        }
        #include <colorspace_fragment>`,
        );
    };
    return material;
  }
  function screen(group, gate) {
    const shared = new Map();
    group.traverse((m) => {
      if (!m.isMesh) return;
      if (!shared.has(m.material)) shared.set(m.material, beneath(m.material, gate));
      m.material = shared.get(m.material);
    });
  }
  function duck(r, s) {
    if (!s.gate.value.y) return;
    const actor = r.hero.userData.hitSurface.draw;
    if (!r.screens) {
      const screens = (r.screens = [{ node: actor }, { node: r.cape }]);
      actor.geometry.addEventListener("dispose", () => {
        for (const cover of screens) cover.shaded?.dispose();
      });
    }
    for (const cover of r.screens) {
      const src = cover.node.material;
      if (src !== cover.src || cover.gate !== s.gate) {
        cover.shaded?.dispose();
        cover.src = src;
        cover.gate = s.gate;
        cover.shaded = beneath(src, s.gate);
      }
      cover.shadow = cover.node.castShadow;
      if (s.submerge > 0.408) cover.node.castShadow = false;
      cover.node.material = cover.shaded;
    }
    r.inShade = true;
  }
  function arch(s, g, b, group) {
    const { x, z } = g.h;
    const span =
      b.cover > 0 && FrostReach.bridges.find((q) => abs(q.z - z) < 4.81 && abs(q.x - x) < q.len * 0.5 + 1.66);
    const side = span ? Math.sign(span.z - z) : 0;
    group.position.set(x, sea, z + side * 1.889 * s.submerge);
    s.gate.value.set(span ? span.z - side * (span.width * 0.5 - 0.003) : 0, side);
    const shadow = side
      ? ease(0, 0.391, (s.gate.value.x - group.position.z) * side - 1.399 * cos(b.angle) * side)
      : 1;
    s.light.visible = shadow > 0;
    s.light.material.opacity *= shadow;
  }
  function plan(group) {
    const hull = new T.Group();
    hull.name = "Skiff";
    group.add(hull);
    const marker = group.userData;
    const state = {
      hull,
      gate: { value: new T.Vector2() },
      wake: disturbance(group),
      origin: marker.origin,
      tip: marker.tip,
      raised: 0,
      effort: 0,
      steer: 0,
      cycle: 0,
      time: 0,
      seat: V(),
      pitch: 0,
      roll: 0,
      stroke: 0,
      hands: [V(), V()],
      fists: [Q(), Q()],
    };
    deckPlans.set(group, state);
    return state;
  }
  function steer(state, g, b, dt, fx, fresh) {
    const a = g.range.angling,
      phase = a?.phase;
    const fast = clamp(abs(b.speed || 0) / 8.7);
    const speed = sqrt(fast);
    const heading = tanh((b.turn || 0) * 0.549);
    const fade = fresh ? 1 : 1 - Math.exp(-11.71 * dt);
    state.steer = mix(state.steer, heading, fade);
    state.effort = mix(state.effort, speed, fade);
    const effort = state.effort;
    const stroke = (state.stroke = max(effort, 0.856 * abs(state.steer)));
    const take = phase === "turn" ? 0.306 : 0.199;
    state.raised = a ? ease(0, take, a.time ?? take) : max(0, state.raised - dt / 0.332);
    const fishing = state.raised;
    if (phase !== "show") state.time = fx ? g.time : 0;
    state.cycle = (state.cycle + dt * (2.063 + stroke * 3.716) * (1 - fishing)) % tau;
    const pulse = state.cycle + 0.176 * sin(state.cycle);
    state.reach = -cos(pulse);
    state.pull = sin(pulse);
    // In accelerating water the stern settles and the bow lifts. The
    // rower's weight shift is out of phase with the relief of the blades.
    const t = state.time,
      motion = fx ? 1 : 0.179;
    state.pitch =
      motion *
      (0.017 * sin(2.273 * t) +
        0.009 * sin(3.946 * t + 0.263) +
        (0.027 * cos(pulse - 0.525) * stroke - 0.036 * fast) * (1 - fishing));
    state.roll =
      motion *
      (0.028 * sin(1.787 * t + 0.487) +
        0.009 * cos(3.541 * t) -
        0.133 * state.steer * (0.27 + 0.73 * effort));
    const dip = (state.submerge = ease(0.063, 0.986, b.cover || 0));
    const bob =
      motion * (0.022 * sin(2.556 * t - 0.663) + 0.012 * cos(t * 3.56) + 0.008 * stroke * cos(pulse * 2));
    state.hull.quaternion.setFromEuler(euler.set(state.pitch, b.angle, state.roll, "YXZ"));
    state.hull.position.set(0, bob - 0.08 * dip, 0);
    state.seat.set(
      0.014 * state.steer,
      hipY + 0.011 * stroke * state.pull * (1 - fishing) - 0.069 * dip,
      hipZ + 0.053 * state.reach * stroke * (1 - fishing),
    );
  }
  // Both hands act on the same rigid shafts that push the water. The
  // sculler faces the channel, driving the grips away from his chest and
  // turning the spoons edge-on to skim the surface during recovery.
  function paddle(s, g, dt, fx) {
    const effort = s.stroke,
      catching = ease(-0.391, 0.279, s.pull);
    const dip = s.submerge;
    const position = s.origin,
      boat = s.hull.quaternion;
    for (let i = 0; i < 2; i++) {
      const o = s.oars[i],
        d = o.d;
      const side = effort * (1 - 0.42 * d * s.steer);
      const stroke = clamp(side, 0, 1.12);
      let yaw = 0.071 + s.reach * 0.649 * stroke + 0.067 * d * s.steer;
      let pitch = 0.394 + stroke * (0.153 * catching - 0.101);
      // Sample the full blade as well as its throat. Narrow streams
      // let the inside blade trail astern without shortening its shaft.
      const check = cos(pitch),
        x = d * check * cos(yaw),
        z = -check * sin(yaw);
      const test = (dist) => {
        v.set(x * dist, -sin(pitch) * dist, z * dist)
          .add(o.shaft.position)
          .applyQuaternion(boat)
          .add(position);
        return FrostReach.water(v.x, v.z);
      };
      const bank = ease(-0.517, 0.119, max(test(spoon), test(spoon - 0.59)));
      o.bank = max(0.68 * bank, mix(o.bank, bank, 1 - Math.exp(-15 * dt)));
      const trail = max(o.bank * 0.763, s.raised * s.raised, dip * 0.891);
      yaw = mix(yaw, 1.527, trail);
      pitch = mix(pitch, 0.119, trail);
      const blade = (1 - catching) * 1.283 * stroke;
      const feather = mix(blade, 1.44, trail);
      const shaft = aim.set(d * cos(pitch) * cos(yaw), -sin(pitch), -cos(pitch) * sin(yaw));
      const wide = u.set(d * sin(pitch) * cos(yaw), cos(pitch), -sin(pitch) * sin(yaw));
      v.crossVectors(wide, shaft);
      const q = o.shaft.quaternion.setFromRotationMatrix(matrix.makeBasis(wide, shaft, v));
      s.hands[i].copy(o.shaft.position).addScaledVector(shaft, -handle);
      s.fists[i].copy(q).multiply(turn.setFromAxisAngle(vertical, d * 0.112));
      q.multiply(turn.setFromAxisAngle(vertical, d * feather));
      o.tip.copy(o.shaft.position).addScaledVector(shaft, spoon).applyQuaternion(boat).add(position);
      const wet = o.tip.y < sea;
      if (dt > 0 && effort > 0.14 && dip < 0.26 && trail < 0.72) {
        if (wet && !o.loaded && o.ready) {
          o.ready = false;
          g.emit?.("oar", { right: d > 0, force: min(1, stroke) });
          if (fx) s.wake.disturb(o.tip, 1.224 + 0.701 * stroke);
        } else if (fx && o.loaded && !wet) s.wake.disturb(o.last, 0.815 + 0.459 * stroke);
      }
      if (o.tip.y > sea + 0.061) o.ready = true;
      o.last.copy(o.tip);
      o.loaded = wet;
    }
  }
  function fishing(s, a, b, dt) {
    s.lift = 0;
    s.cast = 0;
    s.tug = 0;
    s.react = 0;
    s.facing = 0;
    if (!a && !s.raised) {
      s.response = 0;
      if (s.rod) s.rod.pole.visible = false;
      return;
    }
    const rod = s.rod ?? (s.rod = lineRod(s));
    const { pole, crank } = rod;
    const phase = a?.phase;
    const age = a?.age || 0;
    const arch = phase === "cast" ? ease(0, 0.199, age) * (1 - ease(0.199, 0.323, age)) : 0;
    const cast = (s.cast = phase === "cast" ? ease(0.133, 0.302, age) * (1 - ease(0.36, 0.739, age)) : 0);
    const tension = phase === "fight" ? clamp(a.tension || 0) : 0;
    const lift = (s.lift = phase === "lift" ? ease(0, 0.653, age) : phase === "show" ? 1 : 0);
    const react = (s.react = phase === "bite" ? sin(min(0.999, age / 0.413) * pi) : 0);
    const pull = phase === "fight" ? tension * (0.864 + 0.136 * sin(s.time * 9.42)) : react * 0.491;
    const tug =
      (s.response =
      s.tug =
        phase === "show" ? 0 : mix(s.response || 0, pull, 1 - Math.exp(-18 * dt)));
    const bend = tug * (a?.rush ? 0.543 : 0.397) + 0.047 * react + 0.193 * arch + 0.166 * cast;
    const line = a ? a.angle - b.angle : 0;
    const facing = (s.facing = clamp(atan2(sin(line), cos(line)), -0.517, 0.517));
    const idle = sin(s.time * 1.984) * 0.033 * (1 - lift);
    const elev = 0.317 + 1.456 * arch - 0.292 * cast + 0.872 * lift + 0.284 * tug + idle;
    const yaw = facing + 0.074 + 0.043 * arch;
    pole.visible = s.raised > 0.201;
    pole.quaternion.setFromEuler(euler.set(pi / 2 - elev, yaw, 0, "YXZ"));
    pole.position.set(
      0.246 + 0.096 * arch + 0.276 * sin(facing),
      1.007 + 0.306 * arch + 0.088 * lift + 0.093 * react + idle * 0.381,
      0.464 - 0.357 * arch + 0.176 * cast - 0.107 * lift,
    );
    if (phase === "fight" && a.reeling) rod.spin = (rod.spin + dt * 12.5) % tau;
    crank.rotation.x = rod.spin;
    flexRod(rod, clamp(bend, 0, 0.552));
    target
      .set(-0.166, 0.095, 0)
      .applyQuaternion(crank.quaternion)
      .add(crank.position)
      .applyQuaternion(pole.quaternion)
      .add(pole.position);
    const blend = ease(0, 0.819, s.raised);
    s.hands[0].lerp(target, blend);
    s.hands[1].lerp(pole.position, blend);
    s.fists[0].slerp(turn.setFromEuler(euler.set(0.071, 0.422, 1.474, "YXZ")), blend);
    s.fists[1].slerp(pole.quaternion, blend);
  }

  // The field mesh still belongs to the walker. Solve from its equipped
  // joints after each normal pose, leaving every velocity, foot event and
  // cape inertia buffer untouched for the moment the knight steps ashore.
  function rig(hero) {
    const data = hero.userData;
    const r = data.saddleRig();
    const joints = [hero, r.body, r.upper, r.head, ...r.upper.userData.flaps];
    for (const l of r.legs) joints.push(l.thigh, l.shin, l.ankle);
    for (const a of r.arms) joints.push(a.upper, a.lower, a.fist);
    const rack = [];
    function lash(node, x, y, z, q) {
      if (!node) return;
      const mount = { node, center: V(x, y, z), turn: q };
      rack.push(mount);
      joints.push(node);
      return mount;
    }
    const skin = data.outfit[0];
    // Turn the crossguard upright against the port rail. Long polearms
    // rest at an angle to the water and project aft beyond the transom.
    const shaft = skin === 5 ? 0.422 : skin === 4 ? 0.304 : 0.028;
    const angle = Q().setFromEuler(euler.set(-pi / 2 + shaft, 0, 0));
    if (skin !== 3) angle.multiply(turn.setFromAxisAngle(vertical, pi / 2));
    const height = [0.468, 0.479, 0.489, 0.714, 0.608, 0.701, 0.44];
    const aft = [0.569, 0.504, 0.491, 0.034, -0.263, -0.437, 0.223];
    lash(data.hilt, -0.432, height[skin], aft[skin], angle);
    lash(data.secondBlade, -0.412, 0.336, 0.149, angle);
    const shield = lash(data.buckler, 0.472, 0.463, -0.758, Q().setFromEuler(euler.set(0.017, pi / 2, -0.088, "YXZ")));
    // The handle projects inboard, further on a full shield than on a
    // scaled forearm buckler. Its highest end is fixed in the hull frame.
    const gripTop = shield && V(0, 0.184, -Art.craft.gripDepth)
      .multiplyScalar(shield.node.scale.x).applyQuaternion(shield.turn).add(shield.center);
    const p = r.cape.geometry.attributes;
    const state = {
      ...r,
      rack,
      gripTop,
      hero,
      tracks: joints.map((node) => ({ node, point: V(), turn: Q(), angles: new T.Euler() })),
      surface: new Float32Array(p.position.array.length),
      normals: new Float32Array(p.normal.array.length),
      shoes: data.footsteps.soles.map(({ leg, l1, l2 }) => ({ leg, l1, l2, turn: 0, tilt: 0 })),
      active: false,
    };
    crew.set(hero, state);
    return state;
  }
  function reset(view) {
    const r = crew.get(view.hero);
    if (!r?.active) return;
    for (const t of r.tracks) {
      t.node.position.copy(t.point);
      t.node.quaternion.copy(t.turn);
      // A heading past π/2 can round trip as a half turn on both X
      // and Z. The walker reuses those axes when it writes the next yaw.
      if (!t.node.rotation.equals(t.angles)) t.node.rotation.copy(t.angles);
    }
    const a = r.cape.geometry.attributes;
    a.position.array.set(r.surface);
    a.normal.array.set(r.normals);
    a.position.needsUpdate = a.normal.needsUpdate = true;
    r.shade.material.opacity = r.alpha;
    if (r.inShade)
      for (const entry of r.screens) {
        entry.node.material = entry.src;
        entry.node.castShadow = entry.shadow;
      }
    r.inShade = false;
    r.active = false;
  }
  function preserve(r) {
    for (const t of r.tracks) {
      t.point.copy(t.node.position);
      t.turn.copy(t.node.quaternion);
      t.angles.copy(t.node.rotation);
    }
    const p = r.cape.geometry.attributes;
    r.surface.set(p.position.array);
    r.normals.set(p.normal.array);
    r.alpha = r.shade.material.opacity;
    r.shade.material.opacity = 0;
    r.active = true;
  }
  // Keep a little flex in each elbow even when one blade folds against
  // a bank. Intersect the two reach intervals for rotation about the hips.
  // Roll has already tilted the shoulders. Undo only yaw on the target.
  function leanLimit(r, s, desired, twist, roll, breath) {
    if (s.raised > 0.98) return desired;
    const ax = cos(roll),
      ay = sin(roll),
      bx = cos(twist),
      by = sin(twist);
    let floor = -0.719,
      ceiling = 1.203;
    for (let i = 0; i < 2; i++) {
      const arm = r.arms[i],
        joint = arm.upper.position;
      const rise = joint.y - Art.physique.body.hip;
      const x = joint.x * ax - rise * ay,
        y = joint.x * ay + rise * ax,
        z = joint.z;
      const wrist = target.copy(s.hands[i]).sub(s.seat);
      const p = wrist.x * bx - wrist.z * by,
        q = wrist.y - breath,
        h = wrist.z * bx + wrist.x * by;
      const radius = -arm.lower.position.y - arm.fist.position.y - 0.012;
      const span = (p - x) ** 2 + y * y + z * z + q * q + h * h - radius * radius;
      const a = q * y + h * z,
        b = h * y - q * z,
        width = sqrt(a * a + b * b);
      if (width < 1e-5 || span < -2 * width) continue;
      const around = atan2(b, a),
        extent = Math.acos(clamp(span / (2 * width), -1, 1));
      floor = max(floor, around - extent);
      ceiling = min(ceiling, around + extent);
    }
    return clamp(desired, floor, ceiling);
  }
  function sit(r, s) {
    const { hip, stance } = Art.physique.body;
    const { upper, body, head } = r;
    const power = (1 - s.raised) * s.stroke;
    const desired =
      0.127 +
      power * (0.248 * s.reach + 0.068 * s.pull) +
      s.raised * (0.182 * s.cast - 0.231 * s.lift - 0.177 * s.tug - 0.096 * s.react) -
      s.pitch * 0.721 +
      0.713 * s.submerge;
    const twist = 0.118 * s.steer + 0.681 * s.facing + 0.091 * s.raised;
    const roll = -s.roll * 0.622 - 0.078 * s.steer;
    const breath = 0.007 * sin(s.time * 2.316);
    const lean = leanLimit(r, s, desired, twist, roll, breath);
    r.hero.position.copy(s.origin);
    r.hero.quaternion.copy(s.hull.quaternion);
    body.position.copy(s.seat);
    body.position.y -= hip;
    body.quaternion.identity();
    upper.quaternion.setFromEuler(euler.set(lean, twist, roll, "YXZ"));
    v.set(0, hip, 0);
    upper.position.copy(v).applyQuaternion(upper.quaternion).negate().add(v);
    upper.position.y += breath;
    head.quaternion.setFromEuler(
      euler.set(
        -0.74 * lean + 0.071 * s.raised - 0.104 * s.lift + 0.266 * s.submerge,
        0.296 * s.steer - 0.417 * twist + 0.638 * s.facing + 0.067 * cos(s.time * 0.956),
        -0.52 * roll - 0.329 * s.roll,
        "YXZ",
      ),
    );
    for (let i = 0; i < 2; i++) {
      const d = sides[i],
        boot = r.shoes[i],
        leg = boot.leg;
      leg.thigh.position.set(d * stance, hip, 0);
      // A single solid stretcher supports both soles throughout the drive.
      boot.turn = 0.041 * d;
      boot.tilt = 0;
      target.set(0.167 * d, 0.257, 0.837).sub(body.position);
      Art.footing.bend(boot, leg.thigh.position, target, 0.226 * d);
      v.copy(down).applyQuaternion(leg.thigh.quaternion);
      v.z += 0.183;
      v.x += 0.043 * d;
      const flap = upper.userData.flaps[i];
      flap.position.set(0.111 * d, hip + 0.043, 0.119);
      flap.quaternion.copy(upper.quaternion).invert().multiply(turn.setFromUnitVectors(down, v.normalize()));
      const arm = r.arms[i];
      target.copy(s.hands[i]).sub(body.position);
      guide.set(0.816 * d, -0.641, -0.461);
      Art.longarms.grasp(arm, upper, target, guide, tip, grip);
      arm.fist.quaternion.copy(grip).multiply(s.fists[i]);
    }
    r.hero.updateMatrixWorld(true);
    for (const item of r.rack) {
      const node = item.node;
      matrix.copy(node.parent.matrixWorld).invert().multiply(r.hero.matrixWorld);
      node.position.copy(item.center).applyMatrix4(matrix);
      node.quaternion.setFromRotationMatrix(matrix).multiply(item.turn);
    }
  }
  // Drape the free rows of the equipped cape over the stern seat. The
  // clasp, stitched shoulders and vents retain their original attachment.
  function hem(r, s) {
    const cloth = r.cape,
      geom = cloth.geometry,
      p = geom.attributes.position;
    const { widthSegments: w, heightSegments: h } = geom.parameters;
    const split = cloth.userData.vent?.hem;
    matrix.copy(r.hero.matrixWorld).invert().multiply(cloth.matrixWorld);
    relative.copy(matrix).invert();
    const wind = s.effort,
      t = s.time;
    const air = r.breeze?.active && r.breeze.project(r.hero.matrixWorld);
    const grip = r.gripTop;
    for (let i = 0; i <= w; i++) {
      const side = (2 * i) / w - 1;
      v.fromBufferAttribute(p, 2 * (w + 1) + i).applyMatrix4(matrix);
      for (let j = 3; j <= h; j++) {
        const at = j * (w + 1) + i;
        const a = ((j - 2) / (h - 2)) * (1 - 0.479 * (split?.[at] ?? 0));
        const tuck = sin(side * 12.4 + 0.71 * sin(t * 2.41) + a * 2.74);
        const sway = cos(side * 4.39 - 5.87 * a + t * 4.64);
        target.fromBufferAttribute(p, at).applyMatrix4(matrix);
        let x =
          mix(v.x, clamp(target.x, -0.335, 0.335), a * 0.69) + a * a * (0.043 * sway + 0.039 * s.steer);
        let z = v.z - a * (0.436 + 0.137 * wind + 0.031 * tuck) - 0.524 * a * a;
        const y =
          v.y - 0.962 * a + 0.171 * a * a + (0.073 * tuck + 0.076 * wind) * a + 0.091 * wind * sway * a * a;
        const gust = air && air.trail(a, side);
        if (gust) {
          // Lift the free cloth off the transom and the coiled line.
          // The forward part rests on the thwart, inside both rowlocks.
          x += gust.x;
          z += gust.z + a * a * 0.052 * abs(air.x);
        }
        // Gather the starboard selvedge where the shield narrows the
        // gap. Keep neighbouring columns distinct as the hem swings in.
        if (grip && x > 0.265) {
          const over = x - 0.265;
          x -= over * over / (over + 0.145) * (1 - ease(0.371, 0.564, abs(z - grip.z)));
        }
        if (s.flag) {
          const post = s.flag.position;
          z += max(0, post.z + 0.069 - z) * (1 - ease(0.077, 0.265, abs(x - post.x)));
        }
        const seat = max(0.369 + 0.116 * ease(0.691, 0.981, -z) + 0.042 * tuck, y);
        target.set(x, seat + (gust ? gust.y : 0), z);
        // Fold over the chocks and the inward handle, even at anchor.
        target.y += max(0, 0.604 - target.y) * ease(0.24, 0.386, abs(x)) * ease(0.317, 0.59, -z);
        if (grip) {
          const contact = ease(grip.x - 0.215, grip.x - 0.069, x) * (1 - ease(0.168, 0.398, abs(z - grip.z)));
          target.y += max(0, grip.y + 0.092 - target.y) * contact;
        }
        target.applyMatrix4(relative);
        p.setXYZ(at, target.x, target.y, target.z);
      }
    }
    p.needsUpdate = true;
    geom.computeVertexNormals();
  }
  function build(view) {
    const group = new T.Group();
    group.name = "Frost Harbor skiff";
    group.visible = false;
    group.userData.tip = V();
    group.userData.origin = V();
    return group;
  }
  function step(view, group, dt) {
    const g = view.game,
      b = g.range?.skiff;
    if (!b) {
      group.visible = false;
      const previous = deckPlans.get(group);
      if (previous) previous.live = null;
      return;
    }
    const s = deckPlans.get(group) ?? plan(group);
    const fx = view.feedback !== 0;
    const fresh = s.live !== b;
    if (fresh) {
      s.wake.clear();
      s.live = b;
      s.raised = s.response = 0;
      s.cycle = 1.5 * pi;
      for (const o of s.oars || []) {
        o.ready = o.loaded = false;
        o.bank = 0;
      }
    }
    dt = !fresh && g.time === s.clock ? 0 : clamp(dt || 0, 0, 0.1);
    s.clock = g.time;
    group.visible = !(b.cover >= 0.97);
    stain(s, g.s.shoals?.paint ?? 0);
    standard(s, g.s);
    steer(s, g, b, dt, fx, fresh);
    const night = max(0, sin((g.range.sun || 0) * tau));
    s.light.material.opacity = (0.238 + 0.651 * night) * (1 + 0.073 * sin(s.time * 8.271));
    arch(s, g, b, group);
    s.origin.copy(s.hull.position).add(group.position);
    paddle(s, g, dt, fx);
    fishing(s, g.range.angling, b, dt);
    if (s.flag) {
      const air = FrostFlagstaffArt.breeze(view, b.angle + s.flag.rotation.y, (s.air ??= {}));
      s.flag.userData.wind(s.time, air);
    }
    s.wake.draw(s, b, dt, fx, night);
    group.updateMatrixWorld(true);
    if (s.rod?.pole.visible) rodTip(s.rod, s.tip);
    else s.tip.copy(s.origin);
    const hero = view.hero;
    if (!hero?.userData.saddleRig) return;
    const r = crew.get(hero) ?? rig(hero);
    if (r.active) reset(view);
    preserve(r);
    sit(r, s);
    hem(r, s);
    r.updateMesh();
    duck(r, s);
  }
  return { build, step, reset };
})();
