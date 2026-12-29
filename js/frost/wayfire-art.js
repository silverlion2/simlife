"use strict";
// The waylight is a real object on the court. All mesh data is static.
// Rewind can use its normal transform, visibility and colour samples for
// the pickup, the hand-off and all three effects, with no extra tracks.
const FrostWayfireArt = (() => {
  const { T, Form, alloy, lit, tau } = Art;
  const { Strokes } = FrostFX;
  const W = FrostWayfire;
  const { max, min, hypot, cos, sin, atan2, PI } = Math;
  const clamp = (u) => min(1, max(0, u));
  const ease = (u) => {
    const x = clamp(u);
    return x * x * (3 - 2 * x);
  };
  const hands = [-1, 1];
  const dark = alloy(0x243345),
    copper = alloy(0xac612c),
    brass = alloy(0xf1b954);
  const inlay = lit(0xffdf8b),
    vitreous = lit(0xa2fa55),
    white = lit(0xfffac5);
  const green = 0x9df951,
    pale = 0xffffc2;
  const on = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r];

  // Antler tines, forge escapement, anchor flukes and a ray's raised
  // wing tips reward close inspection. The common aperture stays clear
  // from both sides of the field so the little moving flame reads first.
  function ornament(f, d, map, low) {
    const neck = (ink, path) =>
      f.sweep(
        ink,
        path.map(([x, y, z, r]) => [d * x, y, z, r]),
        low ? 5 : 7
      );
    const panel = (ink, points) => {
      const p = points.map(([x, y, z]) => [d * x, y, z]);
      f.face(ink, d < 0 ? p.reverse() : p);
    };
    const stud = (ink, x, y, r, z = 0) => f.rock(ink, x * d, y, z, r, r * 1.4, r);
    if (map === 0) {
      neck(brass, [
        [0.39, 0.77, 0, 0.054],
        [0.514, 1.081, 0, 0.047],
        [0.51, 1.211, 0.039, 0.027],
        [0.419, 1.392, 0.073, 0.006],
      ]);
      neck(copper, [
        [0.478, 1.016, 0, 0.047],
        [0.656, 1.156, 0.039, 0.028],
        [0.697, 1.314, 0.098, 0.003],
      ]);
      if (!low)
        neck(inlay, [
          [0.571, 1.095, 0.017, 0.018],
          [0.579, 1.276, 0.056, 0.001],
        ]);
      for (let i = 0; i < 2; i++) {
        const y = 0.698 + i * 0.147;
        panel(alloy(0x377944), [
          [0.366, y, 0],
          [0.497, y - 0.012, 0.12],
          [0.664, y + 0.142, 0.03],
          [0.451, y + 0.128, -0.025],
        ]);
        panel(lit(0xccdd69), [
          [0.362, y, 0.02],
          [0.49, y + 0.061, 0.13],
          [0.651, y + 0.134, 0.052],
        ]);
      }
    } else if (map === 1) {
      for (let i = 0; i < 5; i++) {
        const a = 0.436 + 0.548 * i;
        f.box(
          i === 2 ? brass : copper,
          d * 0.465 * sin(a),
          0.982 + 0.465 * cos(a),
          0,
          0.12,
          0.171,
          0.165,
          0,
          0,
          -d * a
        );
        if (!low) stud(inlay, 0.467 * sin(a), 0.982 + 0.467 * cos(a), 0.041, 0.081);
      }
      f.box(dark, 0.523 * d, 0.989, 0, 0.17, 0.11, 0.16);
      stud(vitreous, 0.58, 0.989, 0.098, 0.051);
      neck(brass, [
        [0.347, 0.608, 0.02, 0.048],
        [0.593, 0.727, 0.02, 0.022],
        [0.593, 0.929, 0.02, 0.022],
      ]);
    } else if (map === 2) {
      neck(brass, [
        [0.086, 0.32, 0, 0.082],
        [0.393, 0.419, 0, 0.055],
        [0.62, 0.604, 0.043, 0.044],
        [0.69, 0.861, 0.043, 0.011],
      ]);
      panel(brass, [
        [0.544, 0.673, 0.031],
        [0.729, 0.962, 0.041],
        [0.775, 0.56, 0.031],
      ]);
      panel(inlay, [
        [0.647, 0.582, 0.062],
        [0.729, 0.947, 0.072],
        [0.767, 0.564, 0.062],
      ]);
      f.beam(copper, [0.093 * d, 1.365, 0], [0.534 * d, 1.365, 0], 0.062);
      stud(brass, 0.548, 1.365, 0.107);
      if (!low)
        neck(inlay, [
          [0.518, 1.369, 0.03, 0.011],
          [0.548, 1.117, 0.025, 0.014],
          [0.479, 0.98, 0.005, 0.011],
        ]);
    } else {
      neck(brass, [
        [0.265, 0.619, 0, 0.046],
        [0.53, 0.934, 0.06, 0.04],
        [0.729, 1.403, -0.014, 0.012],
      ]);
      panel(alloy(0x3a7980), [
        [0.322, 0.746, 0],
        [0.686, 1.382, 0],
        [0.673, 0.992, -0.042],
        [0.486, 0.6, -0.062],
      ]);
      panel(lit(0x79eac7), [
        [0.363, 0.77, 0.044],
        [0.71, 1.361, 0.032],
        [0.528, 0.822, 0.065],
      ]);
      neck(inlay, [
        [0.248, 1.326, 0.084, 0.022],
        [0.544, 1.172, 0.054, 0.019],
        [0.719, 1.39, 0, 0.009],
      ]);
      if (!low) for (let j = 0; j < 3; j++) stud(white, 0.457 + 0.051 * j, 0.677 + 0.081 * j, 0.041, 0.064);
    }
  }
  function lantern(map, low) {
    const form = new Form(),
      n = low ? 7 : 10;
    form.turn(
      dark,
      0,
      0,
      0,
      [
        [0, 0.196],
        [0.054, 0.297],
        [0.094, 0.297],
        [0.194, 0.205],
        [0.41, 0.094],
        [0.513, 0.217],
        [0.589, 0.276],
      ],
      1,
      n
    );
    form.turn(
      brass,
      0,
      0,
      0,
      [
        [0.055, 0.302],
        [0.108, 0.302],
        [0.133, 0.243],
      ],
      1,
      n
    );
    form.turn(
      copper,
      0,
      0,
      0,
      [
        [0.482, 0.125],
        [0.562, 0.335],
        [0.614, 0.315],
        [0.671, 0.199],
      ],
      1,
      n
    );
    form.turn(
      vitreous,
      0,
      0,
      0,
      [
        [0.528, 0.276],
        [0.55, 0.303],
      ],
      1,
      n
    );
    form.hoop(brass, 0, 0.989, 0, 0.413, 0.038, 0, 0, 0, low ? 12 : 20);
    if (!low) form.hoop(copper, 0, 0.989, -0.045, 0.379, 0.02, 0, 0, 0, 16);
    for (const d of hands) {
      ornament(form, d, map, low);
      form.sweep(
        dark,
        [
          [0, 0.151, 0, 0.087],
          [d * 0.208, 0.3, 0, 0.07],
          [d * 0.395, 0.644, 0, 0.047],
          [d * 0.393, 0.958, 0, 0.042],
        ],
        5
      );
      form.rock(inlay, d * 0.412, 0.977, 0.051, 0.089, 0.134, 0.09);
    }
    form.rock(brass, 0, 1.42, 0, 0.144, 0.212, 0.146);
    form.rock(white, 0, 1.42, 0.058, 0.069, 0.126, 0.065);
    if (map >= 2) form.hoop(brass, 0, 1.57, 0, 0.093, 0.027, 0, 0, 0, 10);
    const model = form.bake();
    model.name = ["Tine lantern", "Furnace lantern", "Anchor lantern", "Sail lantern"][map];
    return model;
  }
  function crystal() {
    const f = new Form();
    const palette = [white, lit(0x73ef5b), vitreous, lit(0xd7fc75)];
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        b = a + PI / 4;
      const edge = [on(a, 0.174), on(b, 0.174)];
      f.face(palette[i % 4], [...edge, [0, 0.322, 0]]);
      f.face(palette[(i + 2) % 4], [...edge.reverse(), [0, -0.251, 0]]);
    }
    f.hoop(inlay, 0, 0, 0, 0.194, 0.013, PI / 2, 0, 0, 8);
    const star = f.bake();
    star.name = "Pilot flame";
    return star;
  }
  function mesh(f, name) {
    const o = f.mesh();
    o.name = name;
    return o;
  }
  function compass() {
    const f = new Strokes();
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2;
      f.band(
        12,
        [
          [-0.104, green, 0],
          [-0.022, green, 0.68],
          [0.009, pale, 1],
          [0.035, green, 0.44],
          [0.083, green, 0],
        ],
        (u, r) => on(a + 0.16 + u * (PI / 2 - 0.32), W.pickup + r)
      );
      for (const d of hands) {
        f.triangle(on(a, 0.773), on(a + d * 0.129, 1.143), on(a, 1.057), d === 1 ? pale : green, 0.96);
        f.triangle(on(a, 1.349), on(a + d * 0.087, 1.189), on(a, 1.151), pale, 0.89);
      }
      f.band(
        8,
        [
          [-0.071, green, 0],
          [0, green, 0.52],
        ],
        (u, r) => on(a + 0.217 + 1.137 * u, 0.654 + r)
      );
    }
    return mesh(f, "Pilot bearings");
  }
  function drift(low) {
    const f = new Strokes();
    for (let i = 0; i < (low ? 9 : 19); i++) {
      const a = 2.39996 * i,
        y = 0.416 * sin(2.781 * i),
        r = 0.252 + 0.183 * cos(a * 7) ** 2;
      const p = on(a, r, y),
        b = on(a + 0.163, r, y + 0.088),
        c = on(a - 0.054, r - 0.054, y + 0.038);
      f.triangle(p, b, c, i % 3 ? green : pale, 0.831);
    }
    return mesh(f, "Way sparks");
  }
  function arrow() {
    const f = new Strokes();
    for (const d of hands)
      for (const k of [0, 1]) {
        const z = 0.85 + k * 0.319;
        f.triangle(
          [0, 0, z + 0.254],
          [d * 0.309, 0, z],
          [0, 0, z + 0.134],
          k ? green : pale,
          k ? 0.97 : 0.68
        );
      }
    return mesh(f, "Pilot bearing");
  }

  function fan(low) {
    const f = new Strokes(),
      n = low ? 9 : 14;
    for (let i = 0; i <= n; i++) {
      const angle = W.arc * ((2 * i) / n - 1),
        d = i % 2 ? 0.85 : 1;
      const sparks = 0xffb547,
        hot = 0xff4614;
      f.band(
        7,
        [
          [-1, hot, 0],
          [0, i % 2 ? sparks : hot, 0.76],
          [1, hot, 0],
        ],
        (u, w) => {
          const radius = (0.227 + u * (W.reach - 0.227)) * d;
          return on(
            angle + 0.085 * w + 0.038 * sin(8 * u + i) * sin(PI * u),
            radius,
            0.152 + 0.27 * sin(PI * u) + 0.091 * cos(6 * u + i) + 0.17 * u * (1 + w)
          );
        }
      );
      const h = W.reach * d;
      f.triangle(
        on(angle, h, 0.238),
        on(angle - 0.02, h - 1.59, 0.18),
        on(angle + 0.021, h - 1.989, 0.149),
        pale,
        0.65
      );
      if (i % 2)
        f.triangle(
          on(angle, h * 0.793, 1.415),
          on(angle - 0.074, h * 0.719, 0.109),
          on(angle + 0.074, h * 0.799, 0.319),
          hot,
          0.639
        );
    }
    return mesh(f, "Signal fire");
  }
  function shell() {
    const f = new Strokes();
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        h = i % 2 ? 1.357 : 1.754;
      for (const d of hands) {
        f.triangle(
          on(a, 0.823, 0.216),
          on(a + d * 0.306, 0.78, 0.914),
          on(a, 0.867, h),
          d === 1 ? 0xa6fcff : 0x39adff,
          d === 1 ? 0.46 : 0.31
        );
        f.triangle(
          on(a, 0.867, h),
          on(a + d * 0.306, 0.78, 0.914),
          on(a, 0.848, h - 0.261),
          0xe6ffff,
          0.77
        );
      }
    }
    return mesh(f, "Signal ice");
  }
  function bolt() {
    const f = new Strokes();
    const path = [];
    for (let i = 0; i <= 13; i++) {
      const u = i / 13;
      path.push([
        0.18 * sin(41.183 * u) * sin(PI * u),
        0.85 + 0.44 * sin(u * PI) + 0.153 * cos(u * 51.12),
        u,
        0.193,
      ]);
    }
    f.ribbon(path, 0xa54cff, 0.951);
    f.ribbon(
      [
        [0.27, 2.623, 1, 0.08],
        [-0.067, 1.714, 1, 0.171],
        [0.141, 1.397, 1, 0.34],
        [-0.028, 0.088, 1, 0.21],
      ],
      0xedbcff
    );
    return mesh(f, "Signal lightning");
  }
  function mount(view) {
    const battle = view.battleflag,
      g = view.game;
    if (!g.moot?.tour || !battle || battle.wayfire) return;
    const low = view.quality === "fast" || (view.software && view.quality !== "fine");
    const root = new T.Group(),
      source = lantern(g.gale ? 3 : g.zone, low),
      well = compass();
    const spark = crystal(),
      glow = Art.halo(green, 1.78, 0.61),
      ash = drift(low),
      guide = arrow();
    const charge = [fan, shell, bolt][g.moot.standard](low);
    const fork = g.moot.standard === 2 ? bolt() : null;
    root.name = "Harbour signal";
    root.add(source, well, spark, glow, ash, guide, charge);
    if (fork) root.add(fork);
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = false;
    });
    battle.root.add(root);
    battle.wayfire = { root, source, well, spark, glow, ash, guide, charge, fork };
    update(view);
  }
  function connect(bolt, a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    bolt.position.set(a.x, 0, a.z);
    bolt.rotation.y = atan2(dx, dz);
    bolt.scale.z = max(0.009, hypot(dx, dz));
  }
  function flash(r, fx, t, h, flow) {
    const { charge, fork } = r,
      school = fx.school;
    const u = clamp(t / [0.471, 0.637, 0.394][school]);
    charge.visible = u < 1;
    const fade = 1 - ease(u);
    charge.material.opacity = fade * (flow ? 0.971 : 0.377);
    if (school === 0) {
      charge.position.set(fx.x, 0, fx.z);
      charge.rotation.y = fx.angle;
      const size = flow ? 1 - 0.284 * (1 - u) ** 6 : 1;
      charge.scale.set(size, 0.787 + 0.576 * fade, size);
    } else if (school === 1) {
      charge.position.set(h.x, 0, h.z);
      charge.rotation.y = flow ? u * 1.318 : 0;
      charge.scale.y = flow ? 0.596 + 0.51 * ease(u * 4) : 1;
    } else {
      const [a = fx, b] = fx.targets;
      connect(charge, fx, a);
      fork.visible = !!b && u < 1;
      if (b) connect(fork, a, b);
      if (flow) charge.material.opacity *= 0.81 + 0.19 * cos(31 * u);
      fork.material.opacity = charge.material.opacity;
    }
  }
  function update(view) {
    const g = view.game,
      battle = view.battleflag,
      r = battle?.wayfire;
    if (!r) return;
    const w = W.current(g);
    if (!w || (w.lit && w.age - w.lit.time > 0.699)) {
      r.root.visible = false;
      return;
    }
    const { source, well, spark, glow, ash, guide, charge, fork } = r;
    r.root.visible = true;
    const flow = view.feedback !== 0,
      t = flow ? w.age : 0;
    const taken = w.take !== null;
    const left = taken ? w.age - w.take : -1,
      deposit = w.lit,
      since = deposit ? w.age - deposit.time : -1;
    const shrink = taken ? (flow ? 1 - ease(left / 0.253) : 0) : 1;
    source.visible = well.visible = shrink > 0.01;
    source.position.set(w.x, 0.011, w.z);
    source.scale.setScalar(shrink);
    well.position.set(w.x, 0.088, w.z);
    well.material.opacity = shrink * (0.749 + 0.169 * sin(t * 4.88));
    well.rotation.y = 0.108 * t;
    const b = g.moot.field.flag,
      h = g.h;
    // The shoulder camera can leave the lamp off-screen when the player
    // pursues a retreating enemy. Reuse the return arrow at their feet,
    // but keep it out of the path between the two existing objectives.
    const lost = !taken && view.chase && hypot(w.x - h.x, w.z - h.z) > 3.5;
    guide.visible = !!lost || (taken && !deposit && !!b && !b.flying);
    if (guide.visible) {
      const point = lost ? w : b;
      guide.position.set(h.x, 0.154, h.z);
      guide.rotation.y = atan2(point.x - h.x, point.z - h.z);
      guide.material.opacity = (lost ? 0.594 : 0.83) + 0.166 * sin(5 * t);
    }

    // The shoulder light is never a second simulated projectile. On
    // deposit, use the captured hand position so turning away cannot
    // drag the flame back across the court.
    const carrier = deposit?.hand || h,
      side = (w.stage + w.map) % 2 ? 1 : -1;
    const time = flow ? (deposit?.time ?? w.age) : 0;
    const collect = taken ? (flow ? ease((time - w.take) / 0.204) : 1) : 0;
    const release = deposit ? (flow ? ease(since / 0.186) : 1) : 0;
    const x = w.x + (carrier.x + side * 0.57 - w.x) * collect;
    const z = w.z + (carrier.z + 0.207 - w.z) * collect;
    const y = 0.971 + 0.596 * collect + 0.091 * sin(time * 4.03) + 1.047 * sin(collect * PI);
    spark.position.set(
      x + ((deposit?.x ?? x) - x) * release,
      y + (2.389 - y) * release + 0.94 * sin(PI * release),
      z + ((deposit?.z ?? z) - z) * release
    );
    const flare = deposit ? 1 - ease((since - 0.177) / 0.252) : 1;
    spark.visible = glow.visible = flare > 0.01;
    spark.rotation.y = t * 2.017;
    spark.scale.setScalar((1 - 0.198 * collect) * flare);
    glow.position.copy(spark.position);
    glow.material.opacity = flare * (flow ? 0.594 + 0.128 * cos(t * 6.1) : 0.465);
    glow.scale.setScalar(1.713 + 0.198 * sin(t * 5.276) + 0.917 * sin(PI * release));
    ash.visible = flow && spark.visible;
    ash.position.copy(spark.position);
    ash.rotation.y = t * 3.117;
    ash.scale.setScalar(flare);
    charge.visible = false;
    if (fork) fork.visible = false;
    if (deposit) flash(r, deposit, since, h, flow);
  }
  return { mount, update };
})();
