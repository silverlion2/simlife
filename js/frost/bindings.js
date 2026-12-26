"use strict";
// Caps a chain under tension. Both sets of cheek pieces are on sprung
// pivots. The decorated steel parts can be dented, loosened and thrown
// off by the same local contact model as a cuirass.
Art.bindings = (() => {
  const { T, pi, tau, Form, lit, alloy } = Art;
  const { sin, cos, sqrt, abs } = Math;
  const ash = alloy(0x252838),
    iron = alloy(0x5e6a76),
    gold = alloy(0xca803c),
    brass = alloy(0xf7c065),
    edge = alloy(0xffdfa0),
    dark = alloy(0x603a2d),
    jade = alloy(0x237273),
    wind = alloy(0x386783),
    wine = alloy(0x9e4038),
    fire = lit(0xff7c29),
    pearl = lit(0xfff3b7),
    ice = lit(0x7cf6f7);
  const styles = [jade, wind, wine],
    sides = [-1, 1];
  const local = (parent, child, x = 0, y = 0, z = 0) => {
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  };
  const arc = (a, r, y) => [r * sin(a), y, r * cos(a)];
  function teeth(f, color, trim, r, step, width, depth, count, x = 0, y = 0, z = 0) {
    f.hoop(color, x, y, z, r, width * 0.66, 0, 0, 0, count * 2);
    f.hoop(trim, x, y, z + depth * 0.46, r - width * 0.26, width * 0.192, 0, 0, 0, count * 2);
    for (let j = 0; j < count; j++) {
      const a = (j * tau) / count;
      f.box(color, x + r * sin(a), y + r * cos(a), z, step, width, depth, 0, 0, -a);
      f.rock(trim, x + r * sin(a), y + r * cos(a), z + depth * 0.52, step * 0.55, step * 0.55, depth * 0.23);
    }
  }
  function base(f, tint, phase) {
    f.turn(
      ash,
      0,
      0,
      0,
      [
        [-0.31, 0.82],
        [0.095, 0.92],
        [0.186, 1.026],
        [0.265, 0.921],
        [0.335, 0.864],
        [0.465, 0.752],
        [0.505, 0.006],
      ],
      1,
      18,
    );
    f.hoop(brass, 0, 0.234, 0, 0.908, 0.073, pi / 2, 0, 0, 32);
    f.hoop(iron, 0, 0.104, 0, 0.982, 0.046, pi / 2, 0, 0, 32);
    f.turn(
      tint,
      0,
      0,
      0,
      [
        [0.312, 0.863],
        [0.389, 0.852],
        [0.418, 0.768],
        [0.519, 0.689],
        [0.55, 0.601],
        [0.568, 0.433],
      ],
      1,
      16,
    );
    for (let i = 0; i < 12; i++) {
      const a = (tau * (i + 0.5)) / 12;
      const face = (r, y) => arc(a, r, y);
      f.rock(brass, ...face(0.854, 0.401), 0.126, 0.105, 0.136);
      if (i % 2) continue;
      f.beam(dark, face(0.494, 0.558), face(0.927, 0.207), 0.203, 0.18);
      f.beam(gold, face(0.557, 0.568), face(0.97, 0.274), 0.124, 0.161);
      f.box(ash, ...face(0.977, 0.202), 0.248, 0.309, 0.254, 0, a);
      f.hoop(gold, ...face(0.986, 0.33), 0.116, 0.04, pi / 2, 0, 0, 9);
      f.rod(brass, ...face(0.979, 0.365), 0.15, 0.122, 0.15);
      f.rock(phase === 1 ? ice : fire, ...face(0.979, 0.412), 0.131, 0.102, 0.127);
    }
  }
  function core(phase) {
    const f = new Form();
    f.orb(fire, 0, 0, 0, 0.794, 0.875, 0.802);
    f.orb(pearl, 0, 0, 0, 0.797, 0.722, 0.824);
    f.hoop(gold, 0, 0, 0, 0.431, 0.034, pi / 2);
    for (let i = 0; i < 6; i++) {
      const a = (pi * i) / 6;
      f.hoop(i % 2 ? brass : gold, 0, 0, 0, 0.42, 0.018, 0, a);
    }
    for (const v of sides) {
      f.turn(
        gold,
        0,
        v * 0.44,
        0,
        [
          [-0.084, 0.113],
          [0, 0.148],
          [0.083, 0.059],
        ],
        1,
        10,
      );
      f.rock(pearl, 0, v * 0.521, 0, 0.16, 0.209, 0.157);
    }
    if (phase === 2) {
      for (const s of sides) f.hoop(ice, 0, 0, 0, 0.49, 0.012, 0.47 * s, s * 0.3);
    }
    return f.bake();
  }
  function hub(f, tint, phase) {
    f.turn(
      ash,
      0,
      0.38,
      0,
      [
        [0.017, 0.561],
        [0.095, 0.696],
        [0.271, 0.52],
        [0.482, 0.417],
        [0.578, 0],
      ],
      1,
      16,
    );
    f.hoop(gold, 0, 0.711, 0, 0.517, 0.088, pi / 2);
    f.hoop(brass, 0, 0.783, 0, 0.431, 0.037, pi / 2);
    for (const a of sides) {
      f.beam(dark, [a * 0.465, 0.6, -0.327], [a * 0.462, 1.711, -0.439], 0.205, 0.19);
      f.beam(tint, [a * 0.467, 0.688, -0.214], [a * 0.407, 1.61, -0.356], 0.15, 0.173);
      f.beam(gold, [a * 0.584, 0.583, -0.323], [a * 0.571, 1.424, -0.445], 0.083, 0.177);
      f.turn(
        brass,
        a * 0.71,
        1.362,
        -0.48,
        [
          [-0.184, 0.178],
          [-0.08, 0.184],
          [-0.074, 0.223],
          [0.02, 0.203],
          [0.065, 0.131],
          [0.107, 0],
        ],
        1,
        12,
        0,
        0,
        (-a * pi) / 2,
      );
      f.hoop(brass, a * 0.449, 1.826, -0.53, 0.223, 0.046, 0, pi / 2);
    }
    f.beam(ash, [-0.694, 1.363, -0.492], [0.694, 1.363, -0.492], 0.532, 0.532, true);
    // A greased capstan with strand grooves and gold ratchet flanges.
    for (let j = -5; j <= 5; j++) {
      f.hoop(
        abs(j) === 5 ? gold : j % 2 ? dark : iron,
        j * 0.076,
        1.363,
        -0.502,
        abs(j) === 5 ? 0.402 : 0.343,
        0.057,
        0,
        pi / 2,
        0,
        15,
      );
    }
    f.beam(gold, [0, 1.434, -0.461], [0, 1.819, -0.53], 0.2, 0.303);
    f.hoop(brass, 0, 1.879, -0.53, 0.251, 0.069, pi / 2);
    f.hoop(iron, 0, 1.933, -0.57, 0.172, 0.072, 0, pi / 2);
    f.hoop(gold, 0, 1.217, 0.14, 0.59, 0.087);
    f.hoop(dark, 0, 1.217, 0.166, 0.498, 0.041);
    // The three locks use a split fin, a pair of crossbow limbs, and a
    // bell cage. Their profiles stay distinct at the battlefield zoom.
    if (phase === 2) {
      f.turn(
        tint,
        0,
        0,
        -0.209,
        [
          [1.791, 0.433],
          [1.881, 0.492],
          [1.931, 0.42],
          [2.132, 0.307],
          [2.208, 0.105],
        ],
        1,
        18,
      );
      f.hoop(gold, 0, 1.887, -0.209, 0.44, 0.046, pi / 2);
      f.hoop(brass, 0, 2.233, -0.209, 0.167, 0.054, 0, pi / 2);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        f.sweep(
          brass,
          [
            [sin(a) * 0.463, 1.892, cos(a) * 0.463 - 0.209, 0.034],
            [sin(a) * 0.31, 2.132, cos(a) * 0.31 - 0.209, 0.03],
            [0, 2.231, -0.209, 0.02],
          ],
          6,
        );
      }
    }
  }
  function fin(f, phase, s, tint) {
    const profile =
      phase === 0
        ? [
            [0.03, 0.18],
            [0.271, 0.673],
            [0.676, 1.133],
            [0.625, 0.684],
            [0.442, 0.312],
            [0.388, -0.213],
            [0.193, -0.356],
          ]
        : [
            [0.017, 0.186],
            [0.317, 0.565],
            [0.963, 0.704],
            [0.733, 0.477],
            [0.452, 0.26],
            [0.393, -0.217],
            [0.112, -0.248],
          ];
    const ridge = [0.242 * s, 0.168, 0.124];
    for (let j = 0; j < profile.length; j++) {
      const v = ([x, y]) => [x * s, y, 0];
      const p = v(profile[j]),
        q = v(profile[(j + 1) % profile.length]);
      const l = [...p],
        r = [...q];
      l[2] = r[2] = -0.177;
      const front = [p, q, ridge],
        back = [r, l, [ridge[0], ridge[1], -0.203]],
        side = [q, p, l, r];
      for (const [face, m] of [
        [front, j === 0 ? brass : tint],
        [side, dark],
        [back, gold],
      ])
        f.face(m, s > 0 ? face.reverse() : face);
      f.beam(j === 1 || j === 2 ? edge : gold, p, q, 0.058, 0.079);
    }
    f.sweep(
      brass,
      [
        [0.069 * s, -0.151, 0.082, 0.041],
        [0.248 * s, 0.142, 0.143, 0.046],
        [0.25 * s, 0.325, 0.127, 0.042],
        [(phase === 0 ? 0.672 : 0.931) * s, phase === 0 ? 1.101 : 0.7, 0.01, 0.009],
      ],
      5,
    );
    if (phase === 0) {
      for (let j = 0; j < 3; j++) {
        f.tip(
          gold,
          (0.412 + 0.082 * j) * s,
          0.064 + 0.158 * j,
          -0.052,
          0.113,
          0.379,
          0.119,
          0,
          0,
          -s * 0.793,
        );
      }
    } else {
      f.sweep(
        iron,
        [
          [0.027 * s, -0.21, -0.115, 0.041],
          [0.586 * s, 0.263, -0.095, 0.036],
          [0.939 * s, 0.694, -0.065, 0.024],
        ],
        6,
      );
      f.rock(ice, 0.804 * s, 0.634, 0.035, 0.142, 0.102, 0.139);
    }
  }

  function mount(actor, parent, side, phase, tint) {
    const forge = () => {
      const f = new Form();
      if (side) {
        f.rod(dark, 0, 0, 0, 0.701, 0.251, 0.694, pi / 2);
        f.rod(tint, 0, 0, 0.106, 0.589, 0.196, 0.589, pi / 2);
        f.hoop(brass, 0, 0, 0.192, 0.224, 0.045);
        for (let i = 0; i < 8; i++) {
          const a = i * pi * 0.25;
          f.rock(edge, 0.227 * sin(a), 0.227 * cos(a), 0.229, 0.065, 0.064, 0.072);
        }
        f.rock(phase === 1 ? ice : fire, 0, 0, 0.231, 0.278, 0.277, 0.14);
        f.hoop(gold, 0, 0, 0.243, 0.131, 0.024);
        f.sweep(
          brass,
          [
            [0, 0.26, 0, 0.054],
            [0, 0.13, 0.248, 0.036],
            [0, -0.126, 0.248, 0.035],
            [0, -0.261, 0.031, 0.051],
          ],
          5,
        );
      } else {
        f.hoop(gold, 0, 0, 0, 0.482, 0.056);
        f.hoop(edge, 0, 0, 0.06, 0.442, 0.019);
        for (let i = 0; i < 4; i++) {
          const a = pi * 0.5 * i;
          const path = (r, d, z) => [r * sin(a) + d * cos(a), r * cos(a) - d * sin(a), z];
          const gem = path(0.437, 0, 0.091);
          f.beam(gold, path(0.49, 0, 0), path(0.19, 0, 0.138), 0.128, 0.105);
          for (const s of sides) {
            f.sweep(
              brass,
              [
                [...path(0.454, s * 0.171, 0.048), 0.031],
                [...gem, 0.036],
                [...path(0.187, 0, 0.185), 0.016],
              ],
              6,
            );
          }
          f.rock(tint, ...gem, 0.144, 0.143, 0.105);
          f.rock(ice, ...path(0.437, 0, 0.142), 0.076, 0.077, 0.043);
        }
      }
      return f.bake();
    };
    const node = local(parent, forge(), 0, 0, 0.045);
    actor.userData.plates.set(side, { node, forge });
  }
  function make(e) {
    const phase = e.mooring,
      tint = styles[phase],
      actor = new T.Group(),
      housing = new T.Group();
    const wood = new Form(),
      rear = new Form();
    base(wood, tint, phase);
    const foot = local(actor, wood.bake());
    actor.add(housing);
    actor.userData.plates = new Map();
    actor.userData.champion = true;
    actor.userData.resting = true;
    actor.userData.hook = local(housing, new T.Object3D(), 0, 1.928, -0.624);
    hub(rear, tint, phase);
    const aura = rear.glow(0, 1.28, 0.723, 0xff8729, 2.569, 0.819);
    local(housing, rear.bake());
    const yokes = [],
      cogs = [];
    for (const s of sides) {
      const y = new Form(),
        gear = new Form();
      y.beam(dark, [-s * 0.136, -0.611, -0.329], [s * 0.098, 0.307, -0.076], 0.233, 0.256);
      y.beam(gold, [-s * 0.112, -0.551, -0.107], [s * 0.056, 0.127, 0.135], 0.13, 0.185);
      if (phase < 2) fin(y, phase, s, tint);
      else {
        for (let j = 0; j < 3; j++) {
          const a = s * (j + 0.3) * 0.373;
          const path = (r) => [sin(a) * r, cos(a) * r, -0.124];
          y.beam(dark, path(0.071), path(0.871), 0.162, 0.213);
          y.beam(gold, path(0.329), path(0.923), 0.111, 0.235);
          y.rock(edge, ...path(0.925), 0.162, 0.185, 0.182);
          y.rock(fire, ...path(0.781), 0.143, 0.145, 0.421);
        }
      }
      y.hoop(gold, 0, 0, 0.238, 0.367, 0.044);
      y.hoop(iron, 0, 0, 0.23, 0.32, 0.051);
      const hinge = local(housing, y.bake(), 0.662 * s, 1.246, -0.007);
      yokes.push(hinge);
      const socket = local(hinge, new T.Group(), 0, 0, 0.241);
      mount(actor, socket, s, phase, tint);
      teeth(gear, gold, edge, 0.337, 0.102, 0.151, 0.113, 11);
      const tooth = local(hinge, gear.bake(), 0, 0, 0.084);
      cogs.push(tooth);
    }
    const shell = local(housing, new T.Group(), 0, 1.235, 0.153);
    const star = local(shell, core(phase));
    const ring = new Form();
    teeth(ring, gold, brass, 0.609, 0.1, 0.137, 0.114, 21);
    const rotor = local(shell, ring.bake(), 0, 0, 0.147);
    const shield = local(shell, new T.Group(), 0, 0, 0.403);
    mount(actor, shield, 0, phase, tint);
    const back = new Form();
    if (phase === 2) {
      teeth(back, brass, edge, 1.026, 0.191, 0.276, 0.155, 21);
      back.hoop(tint, 0, 0, 0, 0.849, 0.091, 0, 0, 0, 36);
      back.hoop(gold, 0, 0, 0.082, 0.833, 0.03);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        back.beam(gold, [0.764 * sin(a), 0.764 * cos(a), 0], [1.015 * sin(a), 1.015 * cos(a), 0], 0.1);
      }
    }
    const halo = local(housing, back.bake(), 0, 1.284, -0.127);
    const sync = Art.articulate(actor, false);
    const clamp = (x) => Math.max(0, Math.min(1, x));
    actor.userData.pose = (unit, t, g) => {
      const c = g?.finale;
      const fall = unit.fall || 0,
        release = clamp(fall * 3.764);
      const opening = clamp(4.7 * (c?.window || 0)) * (1 - clamp(((c?.wake || 0) - 0.423) * 4.225));
      const recoil = clamp((unit.flash || 0) * 7.44);
      const r = unit.reaction;
      const impulse = r ? clamp(r.life / r.span) : 0;
      const twist = r ? sin((1 - impulse) * 13.73) * impulse * impulse * r.hit.force : 0;
      const born = g ? clamp((g.time - c.born) * 2.15) : 1;
      const clock = t * 0.481 + phase * 2.231,
        kick = twist * 0.088 + recoil * 0.026;
      // Only the upper housing kicks. The driven foot has no translation
      // in the simulation and has to remain bolted to the deck.
      actor.position.set(unit.x ?? e.x ?? 0, 0.012, unit.z ?? e.z ?? 0);
      foot.position.y = -(1 - born) * 0.252 - fall ** 3 * 0.754;
      housing.position.y =
        -((1 - born) ** 2) * 1.786 - (1 - cos(release * pi * 0.5)) * 0.425 - fall * fall * 1.238;
      housing.rotation.set(
        -0.026 - kick * cos(r?.hit.angle || 0) - release * 0.561,
        twist * 0.025,
        kick * sin(r?.hit.angle || 0) + fall * 0.554,
      );
      housing.scale.setScalar(1 - 0.997 * clamp((fall - 0.471) / 0.529));
      const spin = (clock + sin(t * 2.314) * 0.034) * (phase % 2 ? -1 : 1) + opening * 0.531;
      for (const [i, h] of yokes.entries()) {
        const s = sides[i];
        h.rotation.z = -s * (0.051 + opening * 0.459 + kick * 0.714 + release * 0.99);
        h.position.x = s * (0.662 + opening * 0.174 + release * 0.321);
        h.position.y = 1.246 - opening * 0.12;
        cogs[i].rotation.z = -s * spin * 1.909;
      }
      halo.rotation.z = -spin * 0.534;
      shell.rotation.x = -0.238 - 0.04 * sin(clock);
      shell.position.y = 1.235 + opening * 0.295 + abs(kick) * 0.201;
      rotor.rotation.z = spin;
      shield.rotation.z = opening * pi * 0.25;
      star.rotation.y = -t * 1.27;
      star.rotation.x = 0.3 * sin(t * 1.7);
      star.scale.setScalar(0.925 + opening * 0.43 + 0.046 * sin(t * 6.14));
      aura.position.y = shell.position.y + 0.024;
      aura.material.opacity = (0.657 + 0.16 * sin(t * 4.898) + opening * 0.143) * (1 - release);
      aura.scale.setScalar(2.168 + 1.138 * opening + recoil * 0.591);
      actor.userData.lightPulse = 0.399 * recoil + 0.292 * (c?.wake || 0);
      Art.plates.pose(actor, unit);
      sync();
    };
    return actor;
  }
  return { make };
})();
