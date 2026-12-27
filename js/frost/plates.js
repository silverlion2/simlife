"use strict";
// The shell, its sockets and the flying fragment share one set of proportions.
// The mounts remain part of the articulated skeleton even when the skin is
// batched into a single draw. Never split the main armour mesh on impact.
Art.plates = (() => {
  const { Form, T, alloy, lit, tau } = Art;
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
      if(!side&&p.night)Art.nightmask.bell(f);
      else ornament(f, p, side);
      return f.bake();
    };
    const node = forge();
    node.position.z = 0.045;
    base.add(node);
    rack.set(side, { node, forge, gem: p.gem });
  }

  function soldier(actor, body, arms, spec) {
    const p = palette(spec.zone, spec.gem, spec.vault ? 3 : spec.boss ? 2 : spec.elite ? 1 : 0);
    if(spec.night)Object.assign(p,Art.nightmask.pins(spec));
    if (spec.knell) {
      Object.assign(p, { inlay: spec.steel, trim: spec.edge });
      for (const [i, d] of sides.entries())
        pin(actor, arms[i].upper, p, d, [d * 0.094, 0.001, 0.193], [-0.317, d * 0.517, -d * 0.041], 0.669);
      pin(actor, body, p, 0, [0, 1.455, 0.305], [0.071, 0, 0], 0.704);
      return;
    }
    const furnace = spec.zone === 1;
    for (const [i, d] of sides.entries()) {
      const drum = arms[i].trunnion;
      if (drum) {
        pin(actor, drum, p, d, [d * 0.086, -0.005, 0.318], [-0.023, d * 0.063, -d * 0.046], 0.812);
        // The hammer catch runs down its slot. The opposite one lifts
        // over the raised shield.
        const rail = d < 0 ? new T.Vector3(0, -0.81, 1) : new T.Vector3(0.63, 3.39, 1);
        actor.userData.plates.get(d).slot = rail.normalize();
      } else
        pin(
          actor,
          arms[i].upper,
          p,
          d,
          [d * 0.106, 0.035, 0.189],
          [-0.427, d * 0.54, -d * 0.096],
          spec.mage ? 0.778 : spec.boss ? 1.123 : 0.961,
        );
    }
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
  const anchor = new T.Vector3(), pivot = new T.Vector3();
  function pose(actor, unit) {
    const rack = actor.userData.plates;
    if (!rack) return;
    const r = unit.reaction,
      u = r ? 1 - r.life / r.span : 1;
    const shake = r ? Math.sin(u * 16.4) * (1 - u) ** 2 * r.hit.force : 0;
    for (const [side, plate] of rack) {
      const { node } = plate;
      const gone = FrostArmor.gone(unit, side);
      // A second strike or companion can refresh the combined pose
      // before its "hit" reaches the renderer. Retain only the single
      // pre-break transform and only for that very hit, including any
      // shaft still fixed to the released fitting.
      if (!gone || plate.release?.hit !== r?.hit) plate.release = null;
      if (plate.launched !== r?.hit) plate.launched = null;
      if (gone && node.visible && r?.hit.part === side && plate.launched !== r.hit)
        plate.release = { hit: r.hit, frame: node.matrixWorld.clone() };
      // Stretched pins no longer carry the weight symmetrically. The
      // loose side hangs low at rest, then rocks on a fresh impulse.
      const fatigue = (unit.fasteners?.[side + 1] || 0) * 0.01;
      const flex = gone ? null : FrostLoadpath.panel(r, side, fatigue);
      const droop = (flex?.slack ?? fatigue) ** 2;
      const struck = r?.hit.wear?.part === side || (r?.hit.wear?.split && side);
      const rock = flex ? 0 : shake * (struck ? 1 + fatigue * 1.113 : 0.746);
      // A tiny scale is needed for skins whose vertices are part of a
      // shared buffer. Unbatched meshes also honour the visibility bit.
      node.visible = !gone;
      node.scale.setScalar(gone ? 0.0001 : 1);
      node.rotation.set(
        rock * 0.174 - droop * 0.229,
        side * (0.114 * rock + droop * 0.138),
        side * (0.098 * rock - 0.371 * droop),
      );
      node.position.set(side * droop * 0.034, -droop * 0.084, 0.045 + Math.abs(rock) * 0.025 + droop * 0.029);
      if (flex) {
        // Closing this transform about the rivet keeps its head on
        // the strap while the lower lip of the plate is vibrating.
        pivot.set(-side * 0.116, 0.124, -0.028);
        anchor.copy(pivot).applyQuaternion(node.quaternion);
        node.rotateX(flex.pitch).rotateY(flex.turn).rotateZ(flex.roll);
        node.position.add(anchor).sub(pivot.applyQuaternion(node.quaternion));
      }
    }
  }
  function position(view, hit) {
    const weapon = hit.point?.arm;
    const aimed = hit.source === "blade" && weapon >= 0 && weapon <= 2 && !hit.defender && !hit.block;
    const part = hit.part ?? (aimed ? hit.local : null);
    if (part == null) return null;
    for (const [unit, actor] of view.units) {
      if (unit.x !== hit.x || unit.z !== hit.z) continue;
      const node = actor.userData.plates?.get(part)?.node;
      if (node?.visible) return node.getWorldPosition(new T.Vector3());
    }
    return null;
  }
  function burst(view, unit, hit) {
    const plate = view.units.get(unit)?.userData.plates?.get(hit.part);
    const previous = plate?.release?.hit === hit ? plate.release.frame : null;
    if (!plate || plate.launched === hit || (!plate.node.visible && !previous)) return;
    plate.launched = hit;
    plate.release = null;
    if (view.fx.filter((f) => f.o.userData.splinter).length >= (view.quality === "fast" ? 5 : 10)) return;
    const o = plate.forge();
    Art.articulate(o, false)();
    o.userData.splinter = true;
    const start = new T.Vector3(),
      initial = new T.Quaternion();
    if (!previous) plate.node.updateWorldMatrix(true, false);
    (previous ?? plate.node.matrixWorld).decompose(start, initial, o.scale);
    o.position.copy(start);
    o.quaternion.copy(initial);
    FrostFX.surface.transfer(view, view.units.get(unit), o, plate.node, previous);
    const side = hit.part || hit.yaw;
    const material = hit.material === "bronze" ? "bronze" : hit.material === "scale" ? "scale" : "plate";
    const point = FrostFX.contact?.measured(hit.point) ?? hit.point;
    // Force the first part of the trajectory away from the ribcage even
    // if struck from behind or the remaining clasp is on the far shoulder.
    const rx = start.x - unit.x,
      rz = start.z - unit.z;
    const out = Math.hypot(rx, rz) > 0.025 ? Math.atan2(rx, rz) : unit.angle + side * 0.94;
    return FrostFX.loose.throwPiece(view, o, unit, {
      material,
      release(body) {
        const velocity = FrostLoadpath.separate(
          body,
          unit,
          hit,
          point,
          o.scale.x,
          out,
          FrostPhysics.surfaces[material][0],
        );
        if (!plate.slot) return velocity;
        // A slotted pin guides just the initial direction. Retain the
        // measured strike's energy and moment, even on a late frame.
        const impulse = new T.Vector3(velocity.vx, velocity.vy, velocity.vz);
        const speed = impulse.length();
        const rail = new T.Vector3(0, 0, 1).applyQuaternion(initial);
        const alignment = impulse.dot(rail) / speed;
        // A glancing blow shears the short shield-side lip before it
        // can lift the catch. The hammer-side slot is open to gravity.
        if (side > 0 && alignment < 1 / 3) return velocity;
        rail.copy(plate.slot).applyQuaternion(initial).addScaledVector(impulse, 0.034 / speed);
        // A stop keeps the lower chute pitched away from the advancing
        // gauntlet as the shoulder rolls up. A blow driven into the seat
        // is deflected outwards by the flange in proportion to its normal
        // energy, saturating at the same angle that shears the upper lip.
        if (side < 0) rail.y = Math.min(rail.y, -0.7 * Math.hypot(rail.x, rail.z));
        const x = Math.sin(out),
          z = Math.cos(out),
          press = Math.min(1, Math.max(0, -3 * alignment));
        const bias = Math.max(press * press, 0.12 - x * rail.x - z * rail.z);
        rail.x += x * bias;
        rail.z += z * bias;
        rail.setLength(speed);
        velocity.vx = rail.x;
        velocity.vy = rail.y;
        velocity.vz = rail.z;
        return velocity;
      },
    });
  }
  return { pin, palette, soldier, shellback, wolf, spider, owl, drake, clock, pose, position, burst };
})();
