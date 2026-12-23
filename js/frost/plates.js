"use strict";
// The shell, its sockets and the flying fragment share one set of proportions.
// The mounts remain part of the articulated skeleton even when the skin is
// batched into a single draw. Never split the main armour mesh on impact.
Art.plates = (() => {
  const { Form, T, alloy, lit, pi, tau } = Art;
  const { mount, leaf, brooch, crest } = Art.craft;
  const sides = [-1, 1];
  const enamel = [0x355542, 0x642920, 0x21537f, 0x13565b, 0x373458];
  const metals = [0xb68a4d, 0xda8439, 0x99bfda, 0xa87945, 0xcb9a58];
  const light = [0xffdc9b, 0xffda8c, 0xc6faff, 0xf9d788, 0xffde9c];
  const jewels = [0xa5ff86, 0xff771f, 0x6ffbff, 0x36ffdb, 0xbb90ff];
  const socket = alloy(0x302526);
  function palette(id, gem = jewels[id], rank = 0) {
    return {
      id,
      gem,
      rank,
      inlay: alloy(enamel[id]),
      trim: alloy(metals[id]),
      gold: alloy(light[id]),
      dark: alloy(rank > 1 ? 0x3a3038 : 0x292935),
    };
  }
  // The tapered outline is pressed in two planes with a raised edge and a
  // darker underside. Both edges are visible when the piece turns in flight.
  function shell(f, p, core) {
    const { trim, inlay, gold, dark } = p;
    const outline = [
      [0, 0.18],
      [-0.145, 0.136],
      [-0.215, 0.058],
      [-0.193, -0.052],
      [-0.101, -0.167],
      [0, -0.242],
      [0.101, -0.167],
      [0.193, -0.052],
      [0.215, 0.058],
      [0.145, 0.136],
    ];
    const rim = outline.map(([x, y]) => [x, y, -0.722 * x * x - 0.82 * y * y]);
    const inner = rim.map(([x, y, z]) => [x * 0.855, y * 0.856, z + 0.024]);
    const peak = [0, -0.024, 0.086];
    const back = rim.map(([x, y, z]) => [x * 0.925, y * 0.942, z - 0.054]);
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      f.face(i % 3 === 0 ? gold : trim, [rim[i], rim[j], inner[j], inner[i]]);
      f.face(inlay, [inner[i], inner[j], peak]);
      f.face(trim, [back[i], back[j], rim[j], rim[i]]);
      f.face(dark, [[0, 0, 0.012], back[j], back[i]]);
      if (i === 2 || i === 8 || i === 5 || (core && i % 2 === 0)) {
        const [x, y, z] = rim[i];
        f.rock(gold, x * 0.922, y * 0.932, z + 0.018, 0.028, 0.026, 0.027);
      }
    }
    for (const s of sides) leaf(f, trim, gold, [s * 0.122, 0.112, 0.012], [s * 0.066, -0.118, 0.042], 0.025);
  }
  function ornament(f, p, side) {
    const { id, gem, rank, trim, inlay, gold, dark } = p;
    const core = side === 0;
    if (core) {
      // A different central catch for each faction.
      if (id === 0) {
        for (const d of sides)
          for (let j = 0; j < 3; j++)
            leaf(
              f,
              trim,
              gold,
              [d * 0.016, -0.073, 0.083],
              [d * (0.16 - 0.033 * j), 0.013 + j * 0.073, 0.029],
              0.033,
            );
        leaf(f, trim, gold, [0, 0.153, 0.033], [0, -0.227, 0.012], 0.052, lit(gem));
        brooch(f, gold, gem, 0, 0.005, 0.097, 0.053, 5);
      } else if (id === 1 || id === 4) {
        const spokes = id === 4 ? 12 : 8;
        for (let j = 0; j < spokes; j++) {
          const a = (tau * j) / spokes;
          f.box(trim, Math.sin(a) * 0.114, Math.cos(a) * 0.114, 0.064, 0.032, 0.045, 0.026, 0, 0, -a);
        }
        f.hoop(gold, 0, 0, 0.084, 0.088, 0.014, 0, 0, 0, spokes * 2);
        if (id === 4) crest(f, trim, gold, gem, 0, 0, 0.096, 0.108, 8);
        else
          for (const y of [-0.036, 0, 0.036]) {
            f.beam(lit(gem), [-0.049, y, 0.096], [0.049, y, 0.096], 0.017);
          }
      } else {
        crest(f, trim, gold, gem, 0, 0.002, 0.085, 0.164, 6);
        leaf(f, inlay, gold, [0, -0.051, 0.093], [0, -0.29, 0.014], 0.036, lit(gem));
      }
      return;
    }
    if (id === 0) {
      // A socketed antler and two split tines.
      f.sweep(
        trim,
        [
          [side * 0.104, 0.016, 0.015, 0.053],
          [side * 0.191, 0.141, -0.024, 0.041],
          [side * 0.265, 0.21, -0.128, 0.022],
          [side * 0.261, 0.328, -0.26, 0.002],
        ],
        7,
      );
      f.sweep(
        gold,
        [
          [side * 0.174, 0.124, -0.01, 0.022],
          [side * 0.177, 0.213, -0.027, 0.017],
          [side * 0.142, 0.274, -0.072, 0.002],
        ],
        5,
      );
      for (let j = 0; j < 3; j++)
        leaf(
          f,
          j === 1 ? inlay : trim,
          gold,
          [side * 0.009, 0.015, 0.087],
          [side * (0.146 + 0.08 * j), 0.231 - 0.1 * j, -0.066],
          0.038,
        );
      leaf(f, inlay, gold, [0, 0.048, 0.073], [0, -0.213, 0.013], 0.036, lit(gem));
    } else if (id === 1) {
      // The brass vents are hollow and lined with coals.
      for (let j = 0; j < 2; j++) {
        const x = side * (0.085 + 0.087 * j),
          y = 0.183 + 0.083 * j;
        f.turn(
          dark,
          x,
          y,
          -0.081,
          [
            [-0.142, 0.056],
            [0.004, 0.056],
            [0.041, 0.041],
            [0.053, 0.055],
            [0.078, 0.055],
            [0.078, 0.037],
            [0.048, 0.037],
          ],
          1,
          8,
          -0.452,
          0,
          -side * 0.321,
        );
        f.rod(lit(gem), x + side * 0.018, y + 0.049, -0.105, 0.072, 0.012, 0.072, -0.452, 0, -side * 0.321);
        f.rod(trim, x, y, -0.081, 0.125, 0.035, 0.125, -0.452, 0, -side * 0.321);
      }
      for (let j = 0; j < 3; j++) {
        const y = 0.054 - j * 0.052;
        f.beam(trim, [-0.131, y + 0.034, 0.042], [0.131, y + 0.034, 0.042], 0.023, 0.035);
        for (const d of sides) f.beam(lit(gem), [d * 0.052, y, 0.082], [d * 0.131, y, 0.036], 0.011);
      }
    } else {
      // Fins, glass and clockwork all fold out from the same pair of bosses.
      const n = id === 4 ? 4 : 3;
      for (let j = 0; j < n; j++) {
        const y = 0.118 - j * 0.066;
        const a = [side * 0.045, y - 0.045, 0.079];
        const b = [
          side * (0.184 + 0.076 * j),
          y + (id === 3 ? 0.119 : 0.261) - 0.047 * j,
          -0.183 - j * 0.021,
        ];
        leaf(
          f,
          id === 4 && j % 2 ? gold : inlay,
          id === 3 ? trim : gold,
          a,
          b,
          0.061,
          j === 1 ? lit(gem) : trim,
          0.382,
        );
      }
      if (id === 4) f.hoop(gold, 0, 0, 0.076, 0.116, 0.012, 0, 0, 0, 14);
      else leaf(f, trim, gold, [0, 0.116, 0.044], [0, -0.233, 0.014], 0.037, lit(gem));
    }
    if (rank >= 2) crest(f, trim, gold, gem, 0, -0.004, 0.091, 0.089, rank === 3 ? 7 : 5);
    else brooch(f, rank ? gold : trim, gem, 0, -0.004, 0.092, rank ? 0.058 : 0.048, 5);
  }
  function clasp(p) {
    const f = new Form();
    f.rock(socket, 0, 0, -0.027, 0.315, 0.322, 0.089);
    f.hoop(p.trim, 0, 0, 0.022, 0.076, 0.014, 0, 0, 0, 10);
    f.rock(lit(p.gem), 0, 0.003, 0.007, 0.095, 0.128, 0.046);
    // Short irregular fissures and bent pins remain on the underlying armour.
    for (const d of sides) {
      f.sweep(
        p.gold,
        [
          [d * 0.019, -0.019, 0.036, 0.013],
          [d * 0.072, -d * 0.04, 0.031, 0.012],
          [d * 0.106, -d * 0.018, 0.017, 0.007],
          [d * 0.137, -d * 0.035, 0.005, 0.002],
        ],
        4,
      );
      f.rock(socket, d * 0.101, 0.039, 0.014, 0.036, 0.044, 0.025);
    }
    return f;
  }
  function pin(actor, parent, p, side, xyz, rotation, scale) {
    const rack = (actor.userData.plates ??= new Map());
    const base = mount(parent, clasp(p), ...xyz);
    base.rotation.set(...rotation);
    base.scale.setScalar(scale);
    const forge = () => {
      const f = new Form();
      shell(f, p, side === 0);
      ornament(f, p, side);
      return f.bake();
    };
    const node = forge();
    node.position.z = 0.045;
    base.add(node);
    rack.set(side, { node, forge, gem: p.gem });
  }

  function soldier(actor, body, arms, spec) {
    const p = palette(spec.zone, spec.gem, spec.vault ? 3 : spec.boss ? 2 : spec.elite ? 1 : 0);
    for (const [i, d] of sides.entries())
      pin(
        actor,
        arms[i].upper,
        p,
        d,
        [d * 0.106, 0.035, 0.189],
        [-0.427, d * 0.54, -d * 0.096],
        spec.mage ? 0.778 : spec.boss ? 1.123 : 0.961,
      );
    const furnace = spec.zone === 1;
    pin(
      actor,
      body,
      p,
      0,
      [0, furnace ? 1.5 : 1.449, furnace ? 0.403 : 0.301],
      [furnace ? 0 : 0.18, 0, 0],
      furnace ? (spec.mage ? 0.952 : 1.069) : spec.mage ? 0.741 : spec.boss ? 0.91 : 0.797,
    );
  }
  function wolf(actor, throat) {
    const p = palette(0, 0xffc24a);
    for (const d of sides)
      pin(actor, throat, p, d, [d * 0.507, -0.062, 0.179], [-0.243, d * 1.12, -d * 0.197], 1.14);
    pin(actor, throat, p, 0, [0, -0.443, 0.486], [0.178, 0, 0], 0.849);
  }
  function spider(actor, chamber, head) {
    const p = palette(1, 0xffaa48);
    for (const d of sides)
      pin(actor, chamber, p, d, [d * 0.464, 0.213, 0.305], [-0.527, d * 1.056, -d * 0.17], 1.36);
    pin(actor, head, p, 0, [0, 0.328, 0.134], [-0.937, 0, 0], 0.923);
  }
  function owl(actor, body) {
    const p = palette(2);
    for (const d of sides)
      pin(actor, body, p, d, [d * 0.385, 0.137, 0.313], [-0.259, d * 0.817, -d * 0.393], 0.889);
    pin(actor, body, p, 0, [0, -0.069, 0.617], [0.308, 0, 0], 0.698);
  }
  function drake(actor, chest, neck) {
    const p = palette(3, jewels[3], 2);
    for (const d of sides)
      pin(actor, chest, p, d, [d * 0.661, 0.311, 0.387], [-0.496, d * 0.916, -d * 0.096], 2.16);
    pin(actor, neck, p, 0, [0, 0.278, 0.785], [0.164, 0, 0], 1.971);
  }
  function clock(actor, body, arms) {
    const p = palette(4, jewels[4], 3);
    for (const [i, d] of sides.entries())
      pin(actor, arms[i].upper, p, d, [d * 0.214, 0.012, 0.358], [-0.203, d * 0.62, -d * 0.23], 2.074);
    pin(actor, body, p, 0, [0, -0.617, 0.56], [0.169, 0, 0], 1.613);
  }
  function shellback(actor, body, snail) {
    const p = palette(3, snail ? 0xcf99ff : 0x1ceadd, 2);
    for (const d of sides)
      pin(
        actor,
        body,
        p,
        d,
        snail ? [d * 0.607, 0.463, 0.431] : [d * 1.171, 0.081, 0.64],
        snail ? [-0.44, d * 1.08, -d * 0.321] : [-0.317, d * 0.736, -d * 0.207],
        snail ? 1.23 : 1.396,
      );
    pin(actor, body, p, 0, [0, snail ? 0.56 : 0.254, snail ? 1.137 : 1.142], [-0.51, 0, 0], 0.974);
  }
  function pose(actor, unit) {
    const rack = actor.userData.plates;
    if (!rack) return;
    const dents = unit.dents || 0;
    const r = unit.reaction,
      u = r ? 1 - r.life / r.span : 1;
    const shake = r ? Math.sin(u * 16.4) * (1 - u) ** 2 * r.hit.force : 0;
    for (const [side, { node }] of rack) {
      const gone = side === 0 ? dents === 3 : dents >= 2 || (dents === 1 && unit.firstBreak === side);
      // A tiny scale is needed for skins whose vertices are part of a
      // shared buffer. Unbatched meshes also honour the visibility bit.
      node.visible = !gone;
      node.scale.setScalar(gone ? 0.0001 : 1);
      node.rotation.set(shake * 0.174, side * 0.114 * shake, side * 0.098 * shake);
      node.position.z = 0.045 + Math.abs(shake) * 0.025;
    }
  }
  function position(view, hit) {
    if (hit.part == null) return null;
    for (const [unit, actor] of view.units) {
      if (unit.x !== hit.x || unit.z !== hit.z) continue;
      const node = actor.userData.plates?.get(hit.part)?.node;
      if (node?.visible) return node.getWorldPosition(new T.Vector3());
    }
    return null;
  }
  function burst(view, unit, hit) {
    const plate = view.units.get(unit)?.userData.plates?.get(hit.part);
    if (!plate || !plate.node.visible) return;
    if (view.fx.filter((f) => f.o.userData.splinter).length >= (view.quality === "fast" ? 5 : 10)) return;
    const o = plate.forge();
    o.userData.splinter = true;
    const start = new T.Vector3(),
      initial = new T.Quaternion();
    plate.node.updateWorldMatrix(true, false);
    plate.node.matrixWorld.decompose(start, initial, o.scale);
    o.position.copy(start);
    o.quaternion.copy(initial);
    const side = hit.part || hit.yaw,
      weight = o.scale.x;
    // Force the first part of the trajectory away from the ribcage even
    // if struck from behind or the remaining clasp is on the far shoulder.
    const rx = start.x - unit.x,
      rz = start.z - unit.z;
    const out = Math.hypot(rx, rz) > 0.025 ? Math.atan2(rx, rz) : unit.angle + side * 0.94;
    const theta = out + 0.61 * Math.sin(hit.angle - out) + side * (hit.part ? 0.258 : 0.79);
    const dx = Math.sin(theta),
      dz = Math.cos(theta);
    const speed = (3.1 + 1.25 * hit.force) / Math.sqrt(weight);
    const radius = 0.081 * weight + 0.025;
    const h = Math.max(0.02, start.y - radius);
    const gravity = 20.5,
      vy = 2.16 + 0.71 * hit.force;
    const impact = Math.sqrt(vy * vy + 2 * gravity * h);
    const landing = (vy + impact) / gravity;
    const bounce = impact * 0.318;
    const end = landing + (2 * bounce) / gravity;
    const life = end + (view.quality === "fast" ? 1.17 : 2.38);
    const spin = new T.Quaternion(),
      axis = new T.Vector3(dz, 0.412 * side, -dx).normalize();
    const settle = new T.Quaternion().setFromEuler(new T.Euler(-pi * 0.5, 0, theta + pi * 0.54));
    view.timed(o, life, (u) => {
      const t = u * life;
      // Closed form flight, energy loss on first bounce and friction on
      // landing. Identical flight at 30 and 144 Hz and under frame holds.
      const air = Math.min(t, landing);
      const ground = Math.max(0, t - landing);
      const slide =
        speed *
        ((1 - Math.exp(-0.92 * air)) / 0.92 + Math.exp(-0.92 * air) * 0.152 * (1 - Math.exp(-4.56 * ground)));
      const height = ground
        ? Math.max(0, bounce * ground - gravity * 0.5 * ground * ground)
        : h + vy * t - gravity * 0.5 * t * t;
      const sink = Math.max(0, (u - 0.822) / 0.178) ** 2;
      o.position.set(
        start.x + dx * slide,
        radius + height - sink * (radius + 0.487 * weight),
        start.z + dz * slide,
      );
      spin.setFromAxisAngle(axis, (-(air + 0.51 * ground) * 12.9) / Math.sqrt(weight));
      o.quaternion
        .multiplyQuaternions(spin, initial)
        .slerp(settle, Math.min(1, ground / (end - landing + 0.089)));
    });
  }
  return { pin, palette, soldier, shellback, wolf, spider, owl, drake, clock, pose, position, burst };
})();
