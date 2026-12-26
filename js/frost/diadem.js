"use strict";
// The three shell catches carry the weight of the sovereign's headdress.
// Each cheek latches one side. The bevor unlocks with the breastplate.
// All rigid children join the existing armour mesh and keep its hit regions.
Art.diadem = (() => {
  const { Form, lit, alloy, T } = Art;
  const { mount } = Art.craft;
  const both = [-1, 1];
  const ink = Art.lacquer(0x152034),
    copper = Art.chased(0xac5527),
    shadow = alloy(0x39262b),
    brass = alloy(0xe5a952);
  const ivory = Art.horn(0xe1c394),
    shell = Art.horn(0x996838),
    bronze = alloy(0x805129);
  const plate = Art.chased(0x294975),
    silver = alloy(0xd9f5ff),
    metal = alloy(0x648bbd);
  // Work in the skull's bind coordinates and keep the real pivot for
  // replay, attachment and interpolation. Never move vertices in bind space.
  function hinge(parent, form, side, x, y, z) {
    const joint = new T.Group();
    joint.userData.diadem = side;
    joint.position.set(x, y, z);
    mount(joint, form, -x, -y, -z);
    parent.add(joint);
    return joint;
  }
  function bough(head, base, p, d) {
    const horn = new Form();
    // A sawn core held inside a narrow bronze ferrule. The moving tine
    // reaches forward so its loose end clears the two stationary branches.
    const x = d * 0.234,
      y = 0.422,
      z = 0.111;
    base.sweep(
      bronze,
      [
        [d * 0.212, 0.118, -0.023, 0.061],
        [d * 0.245, 0.243, 0.049, 0.046],
        [x, y, z, 0.053],
      ],
      7,
    );
    base.sweep(
      ivory,
      [
        [d * 0.236, 0.376, 0.093, 0.048],
        [d * 0.252, 0.427, 0.128, 0.038],
        [d * 0.261, 0.446, 0.13, 0.008],
      ],
      6,
    );
    horn.sweep(
      p.edge,
      [
        [x, y, z, 0.047],
        [d * 0.355, 0.498, 0.166, 0.044],
        [d * 0.567, 0.547, 0.128, 0.036],
        [d * 0.702, 0.658, 0.072, 0.018],
        [d * 0.722, 0.761, 0.036, 0.001],
      ],
      7,
    );
    horn.sweep(
      shell,
      [
        [d * 0.252, 0.435, 0.123, 0.053],
        [d * 0.298, 0.464, 0.144, 0.05],
      ],
      7,
    );
    horn.sweep(
      lit(p.gem),
      [
        [d * 0.522, 0.533, 0.137, 0.021],
        [d * 0.517, 0.731, 0.062, 0.002],
      ],
      5,
    );
    return hinge(head, horn, d, x, y, z);
  }
  function ram(head, base, p, d) {
    const horn = new Form();
    const x = d * 0.27,
      y = 0.233,
      z = 0.099;
    // A heavy iron trunnion in front of the two fixed vents. The open
    // crescent hooks back over the flame without passing through it.
    base.sweep(
      copper,
      [
        [d * 0.147, 0.044, -0.018, 0.083],
        [x, y, z, 0.089],
      ],
      8,
    );
    base.sweep(
      shadow,
      [
        [d * 0.259, 0.181, 0.068, 0.092],
        [d * 0.306, 0.227, 0.102, 0.091],
      ],
      8,
    );
    horn.sweep(
      p.edge,
      [
        [x, y, z, 0.082],
        [d * 0.391, 0.337, 0.201, 0.072],
        [d * 0.428, 0.486, 0.244, 0.056],
        [d * 0.363, 0.613, 0.252, 0.044],
        [d * 0.226, 0.574, 0.201, 0.001],
      ],
      8,
    );
    horn.sweep(
      copper,
      [
        [d * 0.341, 0.292, 0.159, 0.082],
        [d * 0.362, 0.311, 0.179, 0.077],
      ],
      8,
    );
    horn.sweep(
      lit(p.gem),
      [
        [d * 0.319, 0.278, 0.21, 0.012],
        [d * 0.377, 0.333, 0.262, 0.02],
        [d * 0.42, 0.481, 0.298, 0.008],
      ],
      5,
    );
    return hinge(head, horn, d, x, y, z);
  }
  // Folded sheet silver around a blue-black keel. The long front
  // bevels face opposite ways on either side of a recessed split.
  function shard(f, p, n) {
    const outer = Math.abs(n) === 2;
    const a = n * Math.PI * (n === 5 ? 0.2 : 0.116),
      dx = Math.sin(a),
      dz = Math.cos(a);
    function v(u, h, r) {
      return [
        dx * r + dz * u * (outer ? 0.75 : 1),
        h,
        dz * r * 1.125 - dx * u + (outer ? 0.108 : Math.abs(n) === 1 ? 0.053 : 0),
      ];
    }
    const upper = n === 5 ? 0.337 : n % 2 ? 0.391 : n ? 0.481 : 0.564;
    const tip = v(n % 2 ? 0.013 : -0.013, upper, n === 0 ? 0.277 : 0.282);
    const b = v(0, n === 5 ? 0.163 : n ? 0.242 : 0.188, 0.238);
    const section = [
      v(-0.048, outer ? 0.328 : 0.276, 0.241),
      v(-0.032, outer ? 0.313 : 0.282, 0.261),
      v(-0.008, 0.265, 0.276),
      v(0.007, 0.265, 0.276),
      v(0.047, outer ? 0.328 : 0.276, 0.241),
      v(0, outer ? 0.291 : 0.256, 0.214),
    ];
    const tints = [silver, plate, lit(p.gem), ink, metal, ink];
    for (let i = 0; i < section.length; i++) {
      const l = section[i],
        r = section[(i + 1) % section.length];
      f.face(i === 1 ? metal : plate, [b, r, l]);
      f.face(tints[i], [l, r, tip]);
    }
  }
  function fan(head, base, p, d) {
    const comb = new Form();
    for (let n = 1; n <= 2; n++) shard(comb, p, d * n);
    // Two split teeth share an articulated rail. Pins overlap both
    // the permanent brow band and the rotating rail at full extension.
    comb.sweep(
      plate,
      [
        [d * 0.071, 0.251, 0.302, 0.017],
        [d * 0.13, 0.259, 0.313, 0.021],
        [d * 0.167, 0.254, 0.301, 0.013],
      ],
      6,
    );
    base.rock(silver, d * 0.132, 0.213, 0.263, 0.056, 0.103, 0.117);
    comb.rock(lit(p.gem), d * 0.13, 0.254, 0.335, 0.021, 0.026, 0.016);
    // The centre and nape teeth stay riveted to the band.
    shard(base, p, d < 0 ? 5 : 0);
    Art.craft.leaf(base, plate, silver, [d * 0.029, 0.124, 0.287], [d * 0.114, 0.179, 0.268], 0.012);
    if (d < 0) {
      Art.craft.leaf(base, metal, silver, [0, 0.083, 0.279], [0, 0.219, 0.296], 0.044, lit(p.gem));
      base.turn(
        ink,
        0,
        0,
        0,
        [
          [0.071, 0.227],
          [0.159, 0.258],
          [0.2, 0.244],
          [0.219, 0.181],
        ],
        1.132,
        14,
      );
      base.turn(
        metal,
        0,
        0,
        0,
        [
          [0.104, 0.239],
          [0.113, 0.252],
          [0.122, 0.246],
        ],
        1.147,
        14,
      );
    }
    base.rock(metal, d * 0.213, 0.151, 0, 0.065, 0.075, 0.072);
    return hinge(head, comb, d, d * 0.132, 0.257, 0.303);
  }
  // The two halves of the chin catch sit on the faceplate. Opening
  // them frees the existing jaw and reveals the core under the guard.
  function clasp(root, p) {
    const kiln = p.zone === 1,
      grove = p.zone === 0;
    const base = new Form(),
      y = kiln ? -0.121 : grove ? -0.166 : -0.102,
      z = kiln ? 0.369 : grove ? 0.41 : 0.313;
    if (!kiln) {
      base.rock(grove ? bronze : ink, 0, y, z - 0.02, 0.149, 0.113, 0.049);
      base.rock(lit(p.gem), 0, y, z - 0.005, 0.054, 0.063, 0.025);
      mount(root, base);
    }
    return both.map((d) => {
      const cover = new Form();
      if (kiln) {
        for (let k = 0; k < 2; k++)
          cover.box(k ? brass : shadow, d * (0.01 + 0.016 * k), y, z, 0.01, 0.084 - 0.035 * k, 0.013);
        cover.box(copper, d * 0.019, y + 0.043, z - 0.001, 0.037, 0.017, 0.015);
        cover.rock(brass, d * 0.028, y + 0.044, z + 0.008, 0.012, 0.012, 0.008);
      } else if (!grove) {
        cover.sweep(
          plate,
          [
            [d * 0.011, y - 0.011, z + 0.007, 0.016],
            [d * 0.031, y, z + 0.007, 0.017],
            [d * 0.041, y + 0.018, z - 0.009, 0.013],
          ],
          5,
        );
        cover.sweep(
          silver,
          [
            [d * 0.004, y - 0.016, z + 0.021, 0.005],
            [d * 0.032, y + 0.004, z + 0.025, 0.006],
            [d * 0.04, y + 0.019, z, 0.004],
          ],
          4,
        );
      } else {
        const trim = brass;
        cover.sweep(
          shell,
          [
            [d * 0.013, y - 0.023, z + 0.011, 0.024],
            [d * 0.041, y, z + 0.009, 0.032],
            [d * 0.064, y + 0.024, z - 0.013, 0.017],
          ],
          5,
        );
        cover.sweep(
          trim,
          [
            [d * 0.003, y - 0.028, z + 0.029, 0.009],
            [d * 0.044, y + 0.004, z + 0.038, 0.009],
            [d * 0.059, y + 0.024, z + 0.005, 0.006],
          ],
          4,
        );
      }
      const node = hinge(root, cover, 0, d * 0.071, y + 0.031, z - 0.011);
      return { node, d, x: node.position.x };
    });
  }
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function pull(u, side) {
    const r = u.reaction,
      h = r?.hit;
    const f = (u.fasteners?.[side + 1] || 0) * 0.01;
    const strain = FrostLoadpath.panel(r, side, f);
    const slack = strain?.slack ?? f;
    const gone = FrostArmor.gone(u, side);
    // The time of release follows that particular hit (also in F3).
    // A hard stop leaves one slight rebound. Loading a later record or
    // examining the figure in the guide restores the settled pose directly.
    let open = gone ? 1 : 0;
    if (gone && h?.part === side && r.span > 0 && Number.isFinite(r.life)) {
      const k = clamp((r.span - r.life) / Math.min(0.18, r.span));
      // The stop takes the weight at 72% of the release, then settles.
      const t = Math.min(1, k / 0.72);
      open = t * t * (3 - 2 * t) - 0.065 * Math.sin((Math.max(0, k - 0.72) / 0.28) * Math.PI) ** 2;
    }
    return {
      amount: open + (1 - open) * slack * slack * 0.181,
      pitch: strain?.pitch || 0,
      roll: strain?.roll || 0,
      turn: strain?.turn || 0,
    };
  }
  function fit(p, head) {
    head.userData.crowned = true;
    const mode = p.zone,
      base = new Form(),
      make = [bough, ram, fan][mode];
    const wings = both.map((d) => ({ d, node: make(head, base, p, d) }));
    mount(head, base);
    // The frost helm's rails are sprung. A chin strike against the
    // raised gorget pushes them back into their guide on the faceplate.
    const carriage = mode === 2 ? new T.Group() : head;
    if (carriage !== head) head.add(carriage);
    const locks = clasp(carriage, p),
      jaw = head.userData.expression.gate;
    const [dip, swivel, fold] = [
      [0.057, -0.95, -0.356],
      [0.367, -0.258, -0.184],
      [0.031, -0.252, -0.263],
    ][mode];
    return (u) => {
      for (const { d, node } of wings) {
        const { amount, pitch, turn, roll } = pull(u, d);
        node.rotation.set(
          dip * amount + 0.247 * pitch,
          d * swivel * amount + 0.284 * turn,
          d * fold * amount + 0.236 * roll,
        );
      }
      const key = pull(u, 0),
        a = key.amount;
      jaw.rotation.x += a * 0.087;
      if (mode === 2) {
        const contact = clamp(((u.fall || 0) - 0.167) / 0.129);
        const press = contact * contact * (3 - 2 * contact);
        carriage.position.set(0, 0.044 * press, -0.064 * press);
      }
      for (const { node, d, x } of locks) {
        node.position.x = x + d * a * (mode === 1 ? 0.028 : 0.029);
        node.rotation.set(
          key.pitch * 0.186,
          d * a * (mode === 1 ? -0.034 : 0.131),
          d * a * (mode === 1 ? 0.006 : 0.44),
        );
      }
    };
  }
  // A raised hammer must still pass outside the brow. Under the
  // weight of the helm the knees and pelvis take the larger share of
  // the impulse. A wound-up mechanism also needs a small counterstep.
  // m and shock are freshly sampled pose values, not the simulation.
  const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  function brace(u, body, m, shock, buckle) {
    // A shell breach makes the lord vulnerable but does not, by
    // itself, interrupt a committed attack. Only a timed stagger
    // throws the full weight down. Carry it on the supporting leg.
    const interrupted = smooth((u.staggered || 0) / 0.084);
    body.position.y -= buckle * 0.252 * interrupted;
    const tilt = buckle * (u.staggered == null ? 0.133 : 1 - 0.84 * interrupted);
    if (!u.reaction) return tilt;
    const s = FrostRegalia.read(u);
    const loaded =
      FrostRegalia.running(s) || s?.phase === "recover"
        ? smooth(s.age / (s.move.tell * 0.192)) * (1 - smooth((s.recoil || 0) / 0.24))
        : 0;
    body.position.x += (m.side - 0.31 * m.twist) * (0.128 - 0.159 * loaded);
    body.position.z += m.along * (0.11 - 0.059 * loaded);
    body.position.y -= m.k * (0.048 - 0.03 * loaded);
    m.side *= 0.25 - 0.141 * loaded;
    m.twist *= 0.25 - 0.084 * loaded;
    m.along *= 0.25 - 0.046 * loaded;
    if (shock) {
      shock.nod *= 0.58;
      shock.yaw *= 0.58;
      shock.bank *= 0.58;
    }
    return tilt;
  }
  return { fit, brace };
})();
