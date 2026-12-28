"use strict";
// The gauntlet's wrist strap and upper cuff carry a tapered outer saddle.
// Only its joints move. The normal articulated draw, wear and replay paths
// see the same metal as the dressing room, including the moving index.
Art.mainspring = (() => {
  const { T, Form, tau } = Art;
  const { cos, sin, exp, min, max } = Math;
  const sides = [-1, 1];
  const S = FrostMainspring;
  const node = (base, f, x = 0, y = 0, z = 0) => {
    const child = f.bake();
    child.position.set(x, y, z);
    base.add(child);
    return child;
  };
  const cap = (f, c, x, y, z, r) => f.rock(c, x, y, z, r * 2, r * 2, r * 1.23);
  // Cold chisel shoulders give the border a narrow glint, even when the
  // dark, hollowed centre of the bed is turned away from the key light.
  function bed(f, p) {
    const rows = [
      [-0.128, 0.002], [-0.107, 0.029], [-0.092, 0.041], [-0.072, 0.037],
      [-0.029, 0.053], [0.014, 0.057], [0.056, 0.045], [0.082, 0.049],
      [0.101, 0.04], [0.12, 0.018], [0.141, 0.002],
    ];
    const path = [[0, 0.006], [0.82, 0.004], [0.89, 0.007], [1, 0.001], [1, -0.017], [0, -0.024]];
    const paints = [p.dark, p.edge, p.steel, p.steel, p.hide];
    for (const d of sides) {
      const pt = ([y, r], [w, z]) => [d * r * w, y, z - w * w * 0.002];
      for (let j = 1; j < rows.length; j++) {
        const a = rows[j - 1], b = rows[j];
        for (let i = 0; i < paints.length; i++) {
          const quad = [pt(a, path[i]), pt(a, path[i + 1]), pt(b, path[i + 1]), pt(b, path[i])];
          f.face(paints[i], d < 0 ? quad.reverse() : quad);
        }
      }
      f.sweep(p.edge, rows.map((row) => [...pt(row, path[2]), 0.0018]), 5);
      // Pins pass through both bands, with the lower lip lapped in leather.
      for (const [y, width] of [[-0.095, 0.026], [0.091, 0.031]]) {
        f.box(p.hide, d * width, y, -0.012, 0.022, 0.018, 0.034);
        cap(f, p.edge, d * width, y, 0.006, 0.0062);
      }
    }
    f.rock(p.edge, 0, 0.109, 0.005, 0.032, 0.054, 0.013);
    f.rock(p.panel, 0, 0.109, 0.011, 0.018, 0.035, 0.006);
    f.rock(p.edge, 0, -0.099, 0.006, 0.034, 0.044, 0.016);
    f.rock(p.dark, 0, -0.099, 0.013, 0.021, 0.032, 0.008);
  }

  // A ground ridge through a lancet. The edges converge at the free end
  // instead of extruding a flat decoration on the arm.
  function blade(f, p, x, y, z, width, height, sweep = 0) {
    const line = (t, w, rise = 0) => [x + t * sweep + w * width, y + t * height, z + rise];
    const ridge = line(0.37, 0, width * 0.54);
    const foot = line(0, 0), tip = line(1, 0, 0.003);
    for (const d of sides) {
      const flank = line(0.27, d);
      f.face(p.steel, [foot, flank, ridge], undefined, [0.46, 0.71, 1.16]);
      f.face(p.steel, [ridge, flank, tip], undefined, [1.28, d < 0 ? 0.39 : 0.63, 1.1]);
      f.face(p.dark, [foot, tip, flank]);
      f.sweep(p.edge, [[...foot, 0.001], [...flank, 0.0019], [...tip, 0.0005]], 4);
    }
    f.sweep(p.silver, [[...foot, 0.001], [...ridge, 0.0016], [...tip, 0.0005]], 4);
  }

  function swallow(root, f, p) {
    const leaves = [];
    const silver = { ...p, steel: p.silver };
    // The three overlapping vanes open around a shared shoulder pin.
    // Their raised silver centre catches a rim light on the smallest cuff.
    for (const d of sides) {
      const x = d * 0.016;
      const wing = new Form();
      f.rod(p.edge, x, -0.065, 0.016, 0.013, 0.026, 0.013, Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const foot = [d * (2 - i) * 0.004, i * 0.01, 0.006 * i];
        wing.beam(p.steel, [0, 0, 0.004], foot, 0.008, 0.007);
        blade(wing, i === 1 ? silver : p, ...foot, 0.011, 0.083 + i * 0.032, (0.029 - 0.011 * i) * d);
      }
      const hinge = node(root, wing, x, -0.065, 0.011);
      leaves.push(hinge);
      cap(f, p.edge, x, -0.065, 0.029, 0.009);
      cap(f, p.dark, x, -0.065, 0.034, 0.004);
    }
    f.box(p.steel, 0, -0.002, 0.008, 0.013, 0.146, 0.013);
    f.box(p.dark, 0, -0.002, 0.014, 0.004, 0.124, 0.003);
    const bolt = new Form();
    bolt.box(p.edge, 0, -0.008, -0.009, 0.015, 0.032, 0.02);
    blade(bolt, silver, 0, -0.041, 0, 0.015, 0.118);
    bolt.rock(p.inlay, 0, -0.009, 0.009, 0.014, 0.039, 0.007);
    const runner = node(root, bolt, 0, 0.004, 0.029);
    return (k) => {
      for (let i = 0; i < 2; i++) leaves[i].rotation.z = -sides[i] * (0.058 + 0.278 * k);
      runner.position.y = 0.004 - k * 0.029;
    };
  }

  // Two pinions share one tooth pitch. The mating pinion's phase starts
  // half a tooth out. The pale crescent and cut glass orbit their axle.
  function pinion(root, p, teeth, y) {
    const f = new Form(), r = teeth * 0.00235;
    const point = (a, radius, z) => [sin(a) * radius, cos(a) * radius, z];
    for (let i = 0; i < teeth; i++) {
      const a = (i * tau) / teeth;
      for (const [left, right, low, high] of [
        [-0.5, -0.29, -1, -1], [-0.29, -0.18, -1, 1],
        [-0.18, 0.18, 1, 1], [0.18, 0.29, 1, -1], [0.29, 0.5, -1, -1],
      ]) {
        const u = a + left * tau / teeth, v = a + right * tau / teeth;
        const s = r + low * 0.003, t = r + high * 0.003;
        // A rolled bevel flashes from tooth to tooth. Retain the hardened
        // steel flanks and close the brass underside seen through the waist.
        const l = point(u, s - 0.0012, 0.004), h = point(v, t - 0.0012, 0.004);
        const sideA = point(u, s, 0.0026), sideB = point(v, t, 0.0026);
        const baseA = point(u, s, -0.004), baseB = point(v, t, -0.004);
        f.face(p.edge, [l, point(u, r - 0.008, 0.004), point(v, r - 0.008, 0.004), h]);
        f.face(p.silver, [sideA, l, h, sideB]);
        f.face(p.steel, [baseA, sideA, sideB, baseB]);
        f.face(p.edge, [baseB, point(v, r - 0.008, -0.004), point(u, r - 0.008, -0.004), baseA]);
      }
    }
    const inner = r - 0.008;
    f.hoop(p.edge, 0, 0, 0, inner, 0.003, 0, 0, 0, teeth);
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5;
      f.beam(p.steel, [0, 0, 0], point(a, inner, 0), 0.006, 0.008);
    }
    if (teeth > 10) {
      const crescent = [];
      for (let i = 0; i <= 12; i++) {
        const a = i * Math.PI / 12, width = sin(a);
        crescent.push([0.023 * width, -0.024 * cos(a), 0.008, 0.0004 + width * 0.0055]);
      }
      f.sweep(p.silver, crescent, 6);
      f.rock(p.inlay, ...point(-tau / 5, 0.017, 0.005), 0.009, 0.009, 0.007);
    } else cap(f, p.inlay, ...point(tau / 5, 0.012, 0.005), 0.004);
    return node(root, f, 0, y, 0.016);
  }
  function moon(root, f, p) {
    const big = pinion(root, p, 18, 0.021),
      small = pinion(root, p, 10, 0.021 - 28 * 0.00235);
    for (const wheel of [big, small]) {
      const y = wheel.position.y;
      f.rod(p.edge, 0, y, 0.016, 0.013, 0.024, 0.013, Math.PI / 2);
      cap(f, p.silver, 0, y, 0.029, 0.009);
      cap(f, p.dark, 0, y, 0.034, 0.005);
    }
    for (const d of sides) {
      const arm = [[0, 0.094, 0.011, 0.005], [d * 0.019, 0.081, 0.012, 0.004],
        [d * 0.038, 0.056, 0.011, 0.002], [d * 0.047, 0.033, 0.012, 0.0008]];
      f.sweep(p.edge, arm, 5);
      cap(f, p.inlay, d * 0.019, 0.081, 0.016, 0.004);
    }
    return (k) => {
      big.rotation.z = -k * Math.PI * 1.236;
      small.rotation.z = Math.PI / 10 - big.rotation.z * 1.8;
    };
  }

  function ram(root, f, p) {
    const coil = new Form(), slider = new Form();
    for (const d of sides) {
      const x = d * 0.026;
      for (const y of [-0.069, 0.074])
        f.box(p.steel, x, y, 0.011, 0.016, 0.016, 0.019);
      f.rod(p.silver, x, -0.003, 0.018, 0.008, 0.144, 0.008);
      f.rod(p.edge, x, -0.069, 0.018, 0.019, 0.02, 0.019);
      slider.rod(p.steel, x, 0, 0, 0.025, 0.024, 0.025);
      slider.rod(p.edge, x, -0.012, 0, 0.026, 0.006, 0.026);
      const wire = [];
      for (let i = 0; i <= 40; i++) {
        const turn = (d * tau * i) / 8;
        wire.push([x + 0.009 * cos(turn), i * 0.0025, 0.009 * sin(turn), 0.0026]);
      }
      coil.sweep(p.edge, wire, 5);
    }
    const coils = node(root, coil, 0, -0.059, 0.018);
    slider.beam(p.steel, [-0.029, 0, 0], [0.029, 0, 0], 0.017, 0.013);
    slider.rock(p.edge, 0, 0, 0.006, 0.031, 0.043, 0.013);
    blade(slider, p, 0, 0.023, 0.007, 0.015, -0.108);
    slider.rock(p.inlay, 0, -0.006, 0.016, 0.014, 0.029, 0.008);
    const ram = node(root, slider, 0, 0.054, 0.018);
    for (const d of sides) blade(f, p, d * 0.024, 0.059, 0.021, 0.012, 0.038, -d * 0.013);
    return (k) => {
      coils.scale.y = 1 - k * 0.435;
      ram.position.y = 0.054 - k * 0.0435;
    };
  }

  // On the pole and paired blades the advancing cut owns the release
  // clock. Other weapons return from the draw through action.strike.
  function motion(u) {
    const a = u.action, cut = u.cut?.special ? u.cut : null;
    if (a?.held) return { value: a.weight, stroke: a.weight, live: true };
    if (!cut && !(a?.strike > 0)) return null;
    const age = cut ? cut.age : (1 - a.strike) * 0.425;
    const value = cut ? cut.charge : a.drawn;
    if (!Number.isFinite(value) || age > 0.284) return null;
    // A latched bow spring kicks slightly even on an immediate release.
    const t = max(0, age);
    const k = value * exp(-17 * t) * cos(30 * t) + 0.242 * sin(t * 43) * exp(-12 * t);
    return { value, stroke: min(1, max(-0.085, k)), live: t < 0.149 };
  }
  function fit(lower, piece, d) {
    const root = new T.Group();
    const id = piece.spring;
    root.name = "Mainspring";
    root.userData.springRig = id;
    const yaw = d * 1.245;
    root.position.set(0.097 * sin(yaw), -0.205, 0.097 * cos(yaw));
    root.rotation.set(0.12, yaw, 0, "YXZ");
    lower.add(root);
    const tag = (tint) => ({ ...Art.alloy(tint), polish: piece.steel.polish });
    const p = { ...piece, dark: tag(0x241f25), silver: tag(0xe3d7bd) };
    const f = new Form();
    bed(f, p);
    const drive = [null, swallow, moon, ram][id](root, f, p);
    node(root, f);
    const eye = new Form();
    eye.rock(Art.lit(piece.gem), 0, 0, 0, 0.015, 0.024, 0.009);
    const catchLight = node(root, eye, 0, -0.099, 0.011);
    catchLight.name = "Spring latch";
    drive(0);
    return (u) => {
      const sample = motion(u);
      drive(sample?.stroke || 0);
      catchLight.position.z = sample?.live && S.engages(id, S.percent(sample.value)) ? 0.019 : 0.011;
    };
  }
  return { fit };
})();
