"use strict";
// The same casts that deal damage drive these meshes. A warning never
// runs ahead of a hit-stop or lingers after a limb has been disabled.
FrostFX.undertow = (() => {
  const { Form, lit, alloy, T, pi, tau, release } = Art;
  const { mount, crest } = Art.craft;
  const { Strokes } = FrostFX;
  const { sin, cos } = Math;
  const { clamp } = Frost;
  const W = FrostWreck;
  const dry = [0x7eff9c, 0x8beaff, 0xffb63a];
  const hot = 0xff4421,
    gold = 0xffc955,
    light = 0xffefb8;
  const sky = 0x90f4ff,
    teal = 0x28ffc5;
  const point = (a, r, h = 0.009) => [sin(a) * r, h, cos(a) * r];
  const line = (color = hot, edge = 0xffda7b, shade = 0.377) => [
    [-0.583, color, 0],
    [-0.169, color, shade],
    [-0.043, color, 0.933],
    [0, edge, 0.984],
    [0.043, color, 0.887],
    [0.151, color, 0],
  ];
  function add(o, mesh, y = 0.089, order = 2) {
    mesh.position.y = y;
    mesh.renderOrder = order;
    o.add(mesh);
    return mesh;
  }
  function dial(g, r, color, high = light) {
    const marks = new Strokes(),
      pulse = new Strokes();
    marks.ring(r, line(color, high));
    marks.ring(r, [
      [-r, color, 0.284],
      [-0.238, color, 0.149],
      [0.001, color, 0.019],
    ]);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      marks.triangle(
        point(a - 0.069, r + 0.119),
        point(a + 0.069, r + 0.119),
        point(a, r - 0.224),
        high,
        0.882,
      );
    }
    pulse.ring(r, [
      [-0.163, color, 0],
      [-0.031, high, 0.736],
      [0.014, color, 0.912],
      [0.044, color, 0],
    ]);
    pulse.ring(r * 0.349, [
      [0, high, 0.743],
      [0.031, color, 0.419],
      [0.067, color, 0],
    ]);
    const plate = add(g, marks.mesh()),
      tally = add(g, pulse.mesh(), 0.093, 3);
    return (u) => {
      plate.material.opacity = 0.686 + u * 0.314;
      tally.scale.setScalar(Math.max(0.011, 1.044 - u));
      tally.material.opacity = 0.81;
    };
  }
  function supply(b) {
    const o = new T.Group(),
      f = new Form(),
      span = new Strokes();
    const color = dry[b.id],
      glow = lit(color),
      gilt = alloy(0xd79c54),
      copper = alloy(0x8a5734),
      iron = alloy(0x243046);
    const w = Art.tile(0, 0x8c5836);
    const panels = [0x205c4a, 0x264b71, 0xa53122];
    f.box(0x322424, 0, 0.467, 0, 1.41, 0.892, 0.933);
    f.box(panels[b.id], 0, 0.55, 0, 1.431, 0.767, 0.966);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        f.box(w, 0.632 * s, 0.539, 0.489 * k, 0.187, 0.892, 0.103);
        f.rock(copper, s * 0.661, 0.671, k * 0.536, 0.143, 0.139, 0.105);
        f.rock(gilt, s * 0.601, 0.377, k * 0.549, 0.11, 0.112, 0.085);
      }
      f.box(w, 0, 0.152, s * 0.449, 1.491, 0.219, 0.178);
      f.box(gilt, 0, 0.168, s * 0.538, 1.521, 0.064, 0.049);
      f.box(w, 0, 0.912, s * 0.449, 1.512, 0.137, 0.19);
      f.box(glow, 0, 0.852, s * 0.512, 1.391, 0.047, 0.037);
      f.box(iron, s * 0.469, 0.643, 0, 0.117, 1.001, 1.066);
      f.box(gilt, s * 0.465, 1.164, 0, 0.119, 0.053, 1.086);
      f.hoop(gilt, s * 0.729, 0.62, 0, 0.194, 0.052, 0, pi / 2);
      f.rod(copper, 0, 0.592, s * 0.516, 0.583, 0.201, 0.583, pi * 0.5);
      f.hoop(gilt, 0, 0.593, s * 0.621, 0.282, 0.035);
      if (b.id === 0) {
        f.box(glow, 0, 0.587, s * 0.639, 0.102, 0.427, 0.01);
        f.box(glow, 0, 0.587, s * 0.638, 0.397, 0.106, 0.01);
      } else if (b.id === 1) {
        f.rock(glow, 0, 0.56, s * 0.646, 0.313, 0.469, 0.093);
        f.box(glow, 0, 0.668, s * 0.635, 0.398, 0.094, 0.048);
      } else {
        f.orb(iron, 0, 0.533, s * 0.628, 0.32, 0.321, 0.16);
        f.tip(glow, 0, 0.718, s * 0.654, 0.204, 0.17, 0.122, 0.082, 0, -0.337);
      }
    }
    f.box(w, 0, 1.041, 0, 1.391, 0.187, 1.034);
    crest(f, iron, gilt, color, 0, 1.086, 0.528, 0.162, 6);
    for (let k = 0; k < 7; k++) {
      const x = 0.386 * sin((k * tau) / 7),
        z = 0.236 * cos((k * tau) / 7);
      if (b.id === 0) {
        f.rod(gilt, x, 1.373, z, 0.097, 0.161, 0.097);
        f.orb(k % 2 ? glow : 0x2d6958, x, 1.244, z, 0.232, 0.28, 0.227);
      } else if (b.id === 1) {
        f.hoop(k % 2 ? gilt : iron, x, 1.231, z, 0.218, 0.047, pi / 2, 0.172, k * 0.281, 12);
      } else f.orb(k % 3 ? iron : gilt, x, 1.246, z, 0.271, 0.258, 0.268);
    }
    f.glow(0, 1.042, 0, color, 1.934, 0.578);
    const body = mount(o, f);
    span.ring(1.86, [
      [-0.459, color, 0],
      [-0.042, color, 0.472],
      [0, color, 0.816],
      [0.051, color, 0],
    ]);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      span.ring(
        1.682,
        [
          [0, color, 0.958],
          [0.049, color, 0.609],
        ],
        a + 0.093,
        0.489,
      );
      span.triangle(point(a - 0.096, 1.492), point(a + 0.096, 1.492), point(a, 1.266), color, 0.794);
    }
    const halo = add(o, span.mesh());
    o.position.set(b.x, 0, b.z);
    o.userData.advance = (v) => {
      body.rotation.y = 0.271 * sin(v.t * 1.583 + b.id);
      halo.rotation.y = v.t * 0.396;
      halo.material.opacity = 0.701 + 0.198 * sin(v.t * 5);
    };
    return o;
  }
  function lane(p) {
    const o = new T.Group(),
      f = new Strokes(),
      advance = new Strokes();
    const { r, length: d } = p,
      palette = p.id === 2 ? 0xff7427 : p.id === 5 ? 0xf34256 : 0xff4a21;
    const band = line(palette);
    f.ring(r, band, pi / 2, pi);
    f.band(32, band, (k, w) => [sin(pi * (k - 0.5)) * (r + w), 0, d + cos(pi * (k - 0.5)) * (r + w)]);
    f.band(
      1,
      [
        [-r, palette, 0.08],
        [0, palette, 0.326],
        [r, palette, 0.08],
      ],
      (k, w) => [w, 0, k * d],
    );
    for (const s of [-1, 1]) {
      f.band(1, band, (k, w) => [s * (r + w), 0.003, k * d]);
      for (let z = 0.651; z < d - 0.027; z += 1.42) {
        f.ribbon(
          [
            [s * 0.51 * r, 0.01, z - 0.488, 0.017],
            [s * 0.213 * r, 0.014, z - 0.204, 0.051],
            [0, 0.01, z, 0.062],
          ],
          gold,
          0.691,
        );
      }
    }
    const shaft = add(o, f.mesh());
    advance.band(
      1,
      [
        [-0.761, palette, 0],
        [-0.073, palette, 0.872],
        [0, light, 0.943],
        [0.103, palette, 0],
      ],
      (k, w) => [(k * 2 - 1) * r, 0.018, w],
    );
    const cue = add(o, advance.mesh(), 0.106, 3);
    o.position.set(p.x, 0, p.z);
    o.rotation.y = p.angle;
    o.userData.advance = () => {
      const u = clamp(1 - p.t / p.max, 0, 1);
      cue.position.z = d * u;
      shaft.material.opacity = 0.616 + u * 0.439;
    };
    return o;
  }
  function sphere(p) {
    const g = new T.Group();
    const update = [];
    if (p.id === 1 || p.id === 3) {
      for (const pos of p.targets) {
        const o = new T.Group();
        g.add(o);
        o.position.set(pos.x, 0, pos.z);
        update.push(dial(o, p.r, 0xff5217));
      }
    } else {
      g.position.set(p.x, 0, p.z);
      update.push(dial(g, 3.238, 0xff6736));
    }
    g.userData.advance = () => {
      for (const set of update) set(clamp(1 - p.t / p.max, 0, 1));
    };
    return g;
  }
  function shell(p) {
    const o = new T.Group(),
      impact = new T.Group();
    impact.position.set(p.x, 0, p.z);
    o.add(impact);
    const ball = new Form(),
      big = p.id === 3;
    const f = new Strokes(),
      r = big ? 0.283 : 0.207;
    ball.orb(alloy(0x331e26), 0, 0, 0, r * 2, r * 2, r * 2);
    for (let i = 0; i < 4; i++)
      ball.hoop(lit(i % 2 ? 0xff5424 : gold), 0, 0, 0, r, 0.032, i * 0.762, i * 0.441, 0, 12);
    ball.glow(0, 0, 0, hot, r * 8.131, 0.997);
    const body = mount(o, ball);
    const crest = dial(impact, p.r, hot);
    const start = p.owner.deep === 4 ? 3.04 : big ? 3.372 : 2.29;
    const angle = p.owner.fired?.angle || 0;
    const d = big ? (p.owner.deep === 4 ? 0.68 : 1.78) : 0.676;
    const ox = p.fromX + d * sin(angle),
      oz = p.fromZ + d * cos(angle);
    const path = (u, v) =>
      v.set(
        ox + (p.x - ox) * u,
        0.013 + start * (1 - u) + (big ? 12.93 : 9.92) * u * (1 - u),
        oz + (p.z - oz) * u,
      );
    const tip = new T.Vector3(),
      dir = new T.Vector3();
    for (let i = 0; i < 4; i++)
      f.band(
        11,
        [
          [-r, hot, 0],
          [0, i % 2 ? gold : hot, 0.817],
          [r, hot, 0],
        ],
        (k, w) => [cos(i * 1.361) * w * k, sin(i * 1.361) * w * k, 1 - k],
      );
    const tail = add(o, f.mesh(), 0, 3);
    const up = new T.Vector3(0, 0, 1);
    o.userData.advance = (v) => {
      const u = clamp(1 - p.t / p.max, 0, 1);
      crest(u);
      body.rotation.set(v.t * 7, u * 13, u);
      path(u, body.position);
      path(Math.max(0, u - 0.222), tip);
      dir.subVectors(tip, body.position);
      tail.position.copy(body.position);
      tail.scale.z = dir.length();
      if (tail.scale.z > 0.001) tail.quaternion.setFromUnitVectors(up, dir.normalize());
    };
    return o;
  }
  function ring(p) {
    const o = new T.Group(),
      f = new Strokes(),
      g = new Strokes();
    o.position.set(p.x, 0, p.z);
    const wave = [
      [-0.829, 0x2174db, 0],
      [-0.526, sky, 0.482],
      [-0.262, teal, 0.687],
      [-0.043, 0xffbc5e, 0.952],
      [0, light, 0.997],
      [0.496, 0xf05f36, 0.728],
      [0.609, hot, 0],
    ];
    f.ring(1, wave);
    const crest = add(o, f.mesh(), 0.104, 5);
    const radii = crest.geometry.attributes.position;
    radii.setUsage(T.DynamicDrawUsage);
    for (let j = 0; j < 14; j++) {
      const a = (j * tau) / 14;
      g.band(
        8,
        [
          [-0.12, sky, 0],
          [0, sky, 0.819],
          [0.096, sky, 0],
        ],
        (k, w) => point(a + k * 0.37, 1 + w, 0.082 + 0.211 * sin(pi * k)),
      );
    }
    const sparks = add(o, g.mesh());
    const pre = new Strokes();
    pre.ring(0.681, line(gold, light));
    const buildup = add(o, pre.mesh(), 0.109);
    crest.frustumCulled = false;
    o.userData.advance = (v) => {
      buildup.visible = p.t > 0;
      sparks.visible = crest.visible = !buildup.visible;
      if (buildup.visible) {
        buildup.scale.setScalar(1 + p.t * 2.167);
        return;
      }
      // Expanding the profile would widen it and lie about contact.
      // Keep the half-width fixed at .55 as the radius grows.
      for (let j = 0; j < radii.count; j++) {
        const a = (Math.floor(j / wave.length) * tau) / 96,
          delta = wave[j % wave.length][0];
        const r = Math.max(0, p.r + delta);
        radii.setXYZ(j, r * sin(a), 0.069 * (1 + cos(delta * 4.02)), r * cos(a));
      }
      radii.needsUpdate = true;
      const r = Math.max(0.009, p.r - 0.289);
      sparks.scale.set(r, 1, r);
      sparks.rotation.y = v.t * 1.987;
      sparks.material.opacity = 0.799 / Math.max(1.19, r * 0.447);
      crest.material.opacity = p.spent ? 0.481 : 1;
    };
    return o;
  }
  function current(p) {
    const o = new T.Group(),
      f = new Strokes();
    o.position.set(p.x, 0, p.z);
    const mark = dial(o, p.r, 0xe83863);
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      f.band(
        27,
        [
          [-0.147, 0x1e5cc1, 0],
          [-0.066, 0x357eef, 0.441],
          [0, 0xca75ff, 0.94],
          [0.096, sky, 0.356],
          [0.227, 0x9042e9, 0],
        ],
        (k, w) => point(a + k * 2.481, p.r * (0.097 + k * 0.86) + w, 0.174 + 0.237 * cos((k + j) * 3.654)),
      );
    }
    const swirl = add(o, f.mesh(), 0.111, 3);
    o.userData.advance = (v) => {
      const k = clamp(1 - p.t / p.max, 0, 1);
      mark(k);
      swirl.rotation.y = -3.147 * v.t;
      swirl.scale.setScalar(0.617 + 0.383 * k);
      swirl.material.opacity = p.t > 0 ? 0.127 + 0.249 * k : Math.min(1, (3.57 + p.t) * 2.77);
    };
    return o;
  }
  // Local +Z is the perpendicular to the safe strip, along it +X.
  // Coordinates and width are taken directly from the wave event.
  function breaker(p) {
    const o = new T.Group(),
      f = new Strokes(),
      curl = new Strokes(),
      markers = new Strokes();
    const rng = Art.random(2749);
    if (!p.along) o.rotation.y = pi / 2;
    const half = 10.194,
      tint = 0xf05e37;
    const a = p.safe - p.r,
      b = p.safe + p.r;
    f.band(
      4,
      [
        [-half, 0x9e1f31, 0.456],
        [a - 0.074, 0xc31e22, 0.442],
        [a, tint, 0.822],
        [a + 0.066, teal, 0.87],
        [a + 0.39, teal, 0.148],
        [p.safe, teal, 0.058],
        [b - 0.412, teal, 0.159],
        [b - 0.061, teal, 0.937],
        [b, tint, 0.809],
        [b + 0.071, 0xc31e22, 0.436],
        [half, 0x9e1f31, 0.441],
      ],
      (u, z) => [(u * 2 - 1) * 10.277, 0.019, z],
    );
    for (let j = -5; j <= 5; j++) {
      const x = 1.939 * j;
      for (const d of [-1, 1]) {
        const k = p.safe + d * p.r;
        markers.triangle(
          [x - 0.289, 0.046, k - d * 0.24],
          [x + 0.289, 0.046, k - d * 0.24],
          [x, 0.046, k - d * 0.733],
          teal,
          0.933,
        );
        for (let i = 0; i < 6; i++) {
          const z = k + (i * 0.839 + 0.627) * d;
          if (Math.abs(z) > 9.933) continue;
          f.band(
            1,
            [
              [-0.109, tint, 0],
              [0, tint, 0.493],
              [0.16, tint, 0],
            ],
            (t, w) => [x + (t - 0.5) * 1.893, 0.023, z + (2 * t - 1) * 0.49 + w],
          );
        }
      }
    }
    for (let j = 0; j < 55; j++) {
      const x = (rng() - 0.5) * 20.42,
        span = rng() * 0.617 + 0.327,
        y = rng() * 0.734;
      curl.ribbon(
        [
          [x, 0.007, 0.223, 0.017],
          [x + 0.096, 0.117, 0.232, 0.096],
          [x + 0.198, 0.248 + y, 0.091, 0.081],
          [x + span * 0.768, 0.317 + y, -0.197, 0.024],
          [x + span, 0.232 + y, -0.273, 0.007],
        ],
        j % 2 ? sky : 0x5ea6ff,
        0.789,
      );
    }
    curl.band(
      68,
      [
        [-0.67, 0x3072ff, 0],
        [-0.338, 0x369dff, 0.453],
        [0, sky, 0.826],
        [0.191, light, 0.647],
        [0.287, tint, 0],
      ],
      (k, w) => [k * 20.47 - 10.235, 0.294 + 0.201 * sin(61 * k) + 0.101 * sin(k * 111 + w), w],
    );
    const danger = add(o, f.mesh(false), 0.113, 2),
      safe = add(o, markers.mesh(), 0.128, 4);
    const lips = [add(o, curl.mesh(), 0.122, 4), add(o, curl.mesh(), 0.122, 4)];
    lips[1].rotation.y = pi;
    o.userData.advance = (v) => {
      const u = clamp(1 - p.t / p.max, 0, 1);
      danger.material.opacity = 0.493 + 0.511 * u;
      safe.material.opacity = 0.876 + 0.121 * sin(19 * v.t);
      lips[0].position.z = -half + (a + half) * u;
      lips[1].position.z = half - (half - b) * u;
      for (const mesh of lips) {
        mesh.scale.y = 0.778 + 0.242 * sin(21 * v.t) + 0.363 * u;
        mesh.material.opacity = 0.421 + 0.539 * u;
      }
    };
    return o;
  }
  function step(view) {
    const g = view.game,
      w = g.wreck,
      saved = view.barrage,
      alive = new Set();
    function see(data, make) {
      alive.add(data);
      let o = saved.get(data);
      if (!o) {
        o = make(data);
        saved.set(data, o);
        view.scene.add(o);
      }
      o.userData.advance(view);
    }
    if (!g.result) {
      if (g.wave === 1) for (const b of w.boxes) if (!b.claimed) see(b, supply);
      for (const e of g.enemies) if (e.cast) see(e.cast, [0, 2, 5].includes(e.cast.id) ? lane : sphere);
      for (const p of w.hazards)
        see(p, p.id === 7 ? current : p.id === 6 ? breaker : p.id === 4 ? ring : shell);
    }
    for (const [key, o] of saved)
      if (!alive.has(key)) {
        release(o);
        saved.delete(key);
      }
  }
  function plash(v, x, y, z, r, color = sky) {
    const f = new Strokes(),
      rng = Art.random(4572 + Math.round(367 * x + 273 * z));
    const bursting = color === gold || color === hot;
    const shine = bursting ? light : 0xfaffff;
    const n = bursting ? 19 : 24;
    for (let j = 0; j < n; j++) {
      const a = ((j + rng() * 0.963) * tau) / n,
        h = 0.213 + rng() * 0.927,
        len = 0.581 + rng() * 0.564;
      f.ribbon(
        [
          [...point(a, 0.057, 0.019), 0.071],
          [...point(a, 0.241, 0.19 * h), 0.162],
          [...point(a + 0.113, len * 0.576, 0.715 * h), 0.129],
          [...point(a + 0.164, len * 0.867, h), 0.047],
          [...point(a + 0.266, len, h * (bursting ? 1.382 : 0.916)), 0.008],
        ],
        j % 2 ? color : shine,
        j % 2 ? 0.736 : 0.889,
      );
      const angle = a + 0.127;
      f.triangle(
        point(angle - 0.049, len, h),
        point(angle + 0.049, len, h),
        point(angle + 0.11, len * 1.113, h * 1.076),
        shine,
        0.856,
      );
    }
    f.ring(0.812, [
      [-0.36, color, 0],
      [-0.048, color, 0.782],
      [0.018, shine, 0.913],
      [0.224, color, 0],
    ]);
    const spray = f.mesh();
    spray.position.set(x, y + 0.116, z);
    spray.renderOrder = 4;
    v.timed(spray, bursting ? 0.393 : 0.588, (u) => {
      const k = 1 - (1 - u) ** 3;
      const q = r * (0.137 + k);
      spray.scale.set(q, 0.072 + r * (1 - u) * sin(pi * u ** 0.52), q);
      spray.material.opacity = 1 - u * u;
    });
  }
  function event(view, type, p) {
    const w = view.game.wreck;
    if (type === "haul") {
      plash(view, p.x, 0, p.z, 1.577, dry[p.id]);
      view.sparks(p, dry[p.id], 19);
    }
    if (type === "wave" && p === 3) {
      for (const e of w.body) plash(view, e.x, 0.189, e.z, e.deep === 4 ? 4.939 : 2.931);
    }
    if (type === "disarm" || type === "bronze" || type === "redBell") {
      const broken = type === "disarm";
      plash(
        view,
        p.x,
        broken ? 0.681 : 1.238,
        p.z,
        broken ? 2.242 : 3.697,
        broken ? gold : type === "bronze" ? teal : hot,
      );
      view.sparks(p, broken ? gold : light, 37);
    }
    if (type === "wreckBurst") {
      plash(view, p.x, 0.034, p.z, p.r, hot);
      view.sparks(p, gold, 22);
    }
    if (type === "cutCord") {
      view.pulse(p, 0x9befff, 1.941);
      view.sparks(p, sky, 32);
    }
    if (type === "dragged" || type === "riptide") plash(view, p.x, 0, p.z, 1.307);
    if (type === "wash") {
      for (const d of [-1, 1])
        for (let i = -3; i <= 3; i++) {
          const q = p.safe + d * (p.r + 0.354);
          plash(view, p.along ? i * 3 : q, 0.059, p.along ? q : i * 3, 1.866);
        }
    }
    if (type === "wreckSwing") {
      if (p.id === 1 || p.id === 3) {
        const z = p.z + 1.832 * cos(p.angle),
          x = p.x + 1.832 * sin(p.angle);
        plash(view, x, p.id === 3 ? 3.204 : 2.461, z, 0.643, hot);
      } else if (p.id === 0 || p.id === 2 || p.id === 5) {
        const f = new Strokes(),
          c = p.id === 0 ? sky : p.id === 2 ? gold : 0xff6b46;
        for (let j = 0; j < 9; j++) {
          const x = (j - 4) * p.r * 0.191;
          f.ribbon(
            [
              [x * 0.528, 0.957, 0.1, 0.077],
              [x * 0.948, 0.717, p.length * 0.51, 0.139],
              [x, 1.106, p.length * 0.988, 0.026],
            ],
            j % 3 ? c : light,
            0.694,
          );
        }
        const arc = f.mesh();
        arc.position.set(p.x, 0, p.z);
        arc.rotation.y = p.angle;
        view.timed(arc, 0.279, (u) => {
          arc.scale.y = 0.627 + 0.712 * u;
          arc.material.opacity = (1 - u) ** 2;
        });
      } else if (p.id === 4) plash(view, p.x, 0.073, p.z, 2.941, gold);
    }
  }
  function labels(view, label) {
    const g = view.game,
      w = g.wreck;
    if (g.result) return;
    if (g.wave === 1)
      for (const b of w.boxes) {
        if (b.claimed) continue;
        const [x, y] = view.project(b, 1.842);
        label(W.goods[b.id], x, y - 3, ["#91ffab", "#9fe3ff", "#ffcd69"][b.id], 13);
      }
    for (const e of g.enemies) {
      if (e.deep === 4 || (e.deep < 2 && !e.cast)) continue;
      const [x, y] = view.project(e, [2.211, 3.223, 5.181, 4.318][e.deep]);
      if (e.cast) label(W.castNames[e.cast.id], x, y - 7, e.cast.t < 0.246 ? "#fff1ae" : "#ff9d71", 13);
      else label(W.names[e.deep], x, y - 6, "#ffdfac", 12);
    }
    for (const p of w.hazards) {
      if (p.id === 6) {
        const targets = p.along
          ? { x: clamp(g.h.x, -8, 8), z: p.safe }
          : { x: p.safe, z: clamp(g.h.z, -8, 8) };
        const [x, y] = view.project(targets, 0.379);
        const safe = Math.abs((p.along ? g.h.z : g.h.x) - p.safe) <= p.r;
        label(safe ? "已避潮" : "进入青色通道", x, y - 9, safe ? "#98ffd7" : "#fff6b7", 14);
      } else if (
        (p.id === 1 || p.id === 3) &&
        p.t <= 0.386 &&
        Math.hypot(p.x - g.h.x, p.z - g.h.z) < p.r + 0.36
      ) {
        const [x, y] = view.project(p, 1.07);
        label(p.t < 0.164 ? "格挡！" : "炮火将至", x, y - 2, p.t < 0.164 ? "#fff2af" : "#ff994f", 14);
      }
    }
  }
  return { event, labels, step };
})();
