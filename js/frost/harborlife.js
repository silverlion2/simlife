"use strict";
// Four visual signals on the east quay. The city owns the contracts, time
// and goods. These models read the locked terms and never settle a cargo.
Art.harborlife = (() => {
  const { T, Form, lit, tile, alloy, lacquer } = Art;
  const V = FrostConvoy;
  const { sin, cos } = Math;
  const timber = 0x553422,
    oak = 0x9c5a32,
    plank = 0xbf8553,
    flax = 0xe8d4af,
    iron = alloy(0x242b37),
    brass = alloy(0xc48f51);
  const cord = 0x987259,
    ink = lacquer(0x143946);
  const cedar = tile(0, 0xc88c63),
    gold = alloy(0xf2cb72);
  const lamps = [0xa1d5ff, 0xff6243, 0xffbf56, 0x6effb6];
  const crests = [0x2e754e, 0xc84e23, 0xa87522, 0x366594];
  const accents = V.routes.map((r) => parseInt(r.hue.slice(1), 16));
  const sides = [-1, 1];
  // Leave both gangways and the central flagship approach clear. A signal
  // staff stands offshore, outside the line of lamps on the plank walk.
  const berths = [-16.861, -6.23, 6.38, 16.83].map((z, i) => {
    const sign = Math.sign(z);
    const x = 20.423;
    const counter = { x: 19.503, z };
    const point = { x: 18.811, z: z + sign * 2.369 };
    const lookout = ["商路信桅", point.x, point.z, Math.atan2(point.x - x - 0.841, point.z - z), -0.105];
    return { x, z, counter, lookout, hullZ: z - (i === 1 || i === 2 ? 0.55 : 0.13) * sign };
  });
  const priorities = [3, 0, 2, 1];
  // The packed surface keeps the emitting glass and unlit wood in one
  // draw. Once baked the entire hull moves on its root transform.
  function combined(f) {
    const g = f.bake();
    Art.articulate(g, false)();
    const geometry = g.userData.hitSurface.geom;
    geometry.attributes.position.setUsage(T.StaticDrawUsage);
    geometry.attributes.normal.setUsage(T.StaticDrawUsage);
    geometry.computeBoundingSphere();
    return g;
  }
  // These sleeves sit on a closed solid. Cap faces would be buried under
  // the wood, glass or cask, so only the outside of each hoop is needed.
  const sleeve = new T.CylinderGeometry(0.5, 0.5, 1, 10, 1, true);
  function collar(f, paint, x, y, z, w, h) {
    f.mesh(sleeve, paint, x, y, z, w, h, w);
  }
  function signal(f, x, y, z, color) {
    f.rod(iron, x, y - 0.212, z, 0.376, 0.084, 0.376);
    collar(f, lit(color), x, y, z, 0.292, 0.402);
    collar(f, brass, x, y, z, 0.307, 0.021);
    f.tip(ink, x, y + 0.258, z, 0.389, 0.16, 0.389);
    for (const d of sides) {
      collar(f, gold, x, y + d * 0.189, z, 0.323, 0.021);
      f.box(iron, x, y, z + d * 0.146, 0.032, 0.387, 0.021);
      f.box(iron, x + d * 0.146, y, z, 0.021, 0.387, 0.032);
    }
    f.box(brass, x - 0.154, y, z, 0.023, 0.082, 0.082, Math.PI / 4);
    f.box(ink, x - 0.166, y, z, 0.009, 0.052, 0.052, Math.PI / 4);
  }
  function staff(i, phase) {
    const f = new Form(),
      red = phase === 1;
    const hue = crests[i],
      heart = lamps[phase];
    f.rod(cedar, 0, 1.415, 0, 0.141, 3.329, 0.141);
    f.rod(cedar, 0, 0.318, 0, 0.297, 1.092, 0.297);
    for (const y of [0.407, 0.779, 1.195, 2.969]) collar(f, brass, 0, y, 0, y < 1 ? 0.332 : 0.186, 0.083);
    f.box(lacquer(hue), 0, 1.326, 0, 0.246, 0.224, 0.374);
    for (const d of sides) f.box(brass, 0, 1.326 + d * 0.111, 0, 0.249, 0.031, 0.392);
    f.box(accents[i], -0.127, 1.326, 0, 0.014, 0.057, 0.304);
    f.box(gold, -0.141, 1.326, 0, 0.026, 0.113, 0.113, Math.PI / 4);
    f.box(ink, -0.156, 1.326, 0, 0.01, 0.079, 0.079, Math.PI / 4);
    f.beam(iron, [0, 2.288, 0], [0, 2.896, -0.419], 0.039);
    f.box(iron, 0, 2.917, -0.347, 0.105, 0.085, 0.891);
    f.box(brass, 0, 2.917, -0.781, 0.119, 0.112, 0.047);
    f.box(gold, -0.054, 2.917, -0.425, 0.013, 0.018, 0.621);
    collar(f, brass, 0, 3.013, 0, 0.173, 0.033);
    f.rod(brass, 0, 2.785, -0.649, 0.024, 0.246, 0.024);
    signal(f, 0, 2.332, -0.649, heart);
    if (red) signal(f, 0, 1.814, -0.649, heart);
    if (phase === 3) signal(f, 0, 3.249, 0, heart);
    else f.orb(brass, 0, 3.102, 0, 0.163, 0.171, 0.164);
    if (red) for (const d of sides) f.box(brass, -0.082, 1.721, 0, 0.069, 0.583, 0.071, d * 0.745);
    return combined(f);
  }
  // The rank of the pennant and the lantern count communicate the same
  // status as the colour. Signal halyards at half mast indicate distress.
  function swallow(i, phase) {
    const f = new Form(),
      red = phase === 1;
    const fabric = red ? 0x991e19 : crests[i];
    const edge = red ? 0xffd089 : accents[i];
    // Follow the *faceted* sail, including its mirrored face. Sampling
    // the smooth curve for the embroidery would bury it inside the folds.
    const point = (u, h, offset = 0) => {
      const left = Math.floor(u * 4) / 4,
        t = (u - left) * 4;
      const cloth = (a) => sin(left * a) * (1 - t) + sin((left + 0.25) * a) * t;
      return [cloth(5.23) * 0.073 + offset, h + cloth(4.12) * 0.058, u * 0.936];
    };
    for (let j = 0; j < 4; j++) {
      const a = j / 4,
        b = (j + 1) / 4;
      for (const [lo, hi, col] of [
        [-0.494, -0.417, edge],
        [-0.417, -0.095, fabric],
        [-0.095, -0.04, edge],
      ]) {
        const tail = phase === 0 && j === 3;
        if (tail) f.face(col, [point(a, lo), point(b, -0.263), point(a, hi)]);
        else f.face(col, [point(a, lo), point(b, lo), point(b, hi), point(a, hi)]);
      }
    }
    for (let j = 0; j <= i; j++) {
      const u = 0.452 + (j - i * 0.5) * 0.145;
      for (const d of sides) {
        const inset = d * 0.009;
        f.face(flax, [
          point(u, -0.369, inset),
          point(u + 0.059, -0.262, inset),
          point(u, -0.132, inset),
          point(u - 0.059, -0.262, inset),
        ]);
      }
    }
    f.box(oak, 0, -0.241, 0.013, 0.076, 0.624, 0.056);
    const g = f.bake();
    g.position.set(0, red ? 2.268 : 2.884, 0.039);
    return g;
  }
  function cargo(f, k, x, y, z) {
    if (k === 4 || k === 5) {
      f.turn(
        k === 4 ? 0xb34e24 : 0x307381,
        x,
        y,
        z,
        [
          [0, 0.084],
          [0.071, 0.121],
          [0.179, 0.128],
          [0.238, 0.077],
          [0.276, 0.063],
          [0.292, 0.081],
        ],
        1,
        8,
      );
      collar(f, flax, x, y + 0.205, z, 0.223, 0.033);
      f.rod(timber, x, y + 0.293, z, 0.13, 0.021, 0.13);
    } else if (k === 6) {
      f.rod(oak, x, y + 0.149, z, 0.252, 0.296, 0.252);
      for (const h of [0.028, 0.247]) collar(f, iron, x, y + h, z, 0.27, 0.033);
      f.rod(plank, x, y + 0.298, z, 0.211, 0.018, 0.211);
    } else if (k === 2) {
      f.box(flax, x, y + 0.112, z, 0.266, 0.232, 0.293);
      for (const s of sides) f.box(timber, x, y + 0.112, z + 0.083 * s, 0.278, 0.237, 0.024);
    } else {
      const color = k === 0 ? 0xf3bb52 : 0xad3426;
      f.rock(color, x, y + 0.116, z, 0.297, 0.254, 0.31);
      f.rod(timber, x, y + 0.218, z, 0.116, 0.041, 0.116);
      f.tip(color, x, y + 0.254, z, 0.145, 0.079, 0.145);
    }
  }
  // A lighter handles the last stretch between the convoy and the pier.
  function lighter(i, leg, manifest) {
    const f = new Form(),
      hue = crests[i],
      edge = accents[i];
    const ribs = [
      [-1.351, 0.058, 0.609],
      [-1.013, 0.397, 0.444],
      [-0.611, 0.506, 0.415],
      [0.59, 0.53, 0.401],
      [1.102, 0.434, 0.484],
      [1.261, 0.302, 0.536],
    ];
    for (const d of sides) {
      const rail = ([z, w, h], k) => [d * w * (0.62 + 0.38 * k), -0.17 + (h + 0.17) * k, z];
      for (let n = 1; n < ribs.length; n++) {
        const p = ribs[n - 1],
          q = ribs[n];
        for (const [lo, hi, col] of [
          [0, 0.441, ink],
          [0.441, 0.519, edge],
          [0.519, 0.932, hue],
          [0.932, 1, oak],
        ]) {
          f.face(col, [rail(p, lo), rail(q, lo), rail(q, hi), rail(p, hi)]);
        }
        f.face(plank, [
          rail(p, 0.851),
          rail(q, 0.851),
          [0, rail(q, 0.851)[1], q[0]],
          [0, rail(p, 0.851)[1], p[0]],
        ]);
        f.beam(brass, rail(p, 1), rail(q, 1), 0.036);
      }
      f.beam(iron, [d * 0.407, 0.389, -0.643], [d * 0.262, 1.074, -0.644], 0.043);
      f.beam(oak, [d * 0.297, 1.109, -0.66], [d * 0.297, 1.109, 0.272], 0.043);
      f.rod(timber, d * 0.397, 0.781, 0.172, 0.048, 0.79, 0.047);
      f.face(hue, [
        [d * 0.493, 1.072, -0.741],
        [d * 0.493, 1.084, 0.249],
        [0, 1.199, 0.249],
        [0, 1.199, -0.741],
      ]);
      f.face(edge, [
        [d * 0.493, 1.072, -0.741],
        [d * 0.493, 1.084, 0.249],
        [d * 0.493, 0.978, 0.249],
        [d * 0.493, 0.965, -0.741],
      ]);
      f.beam(timber, [d * 0.547, 0.539, 0.81], [d * 0.567, 0.543, -0.738], 0.029);
      for (const h of [-0.711, 0.089, 0.799]) {
        f.beam(oak, [d * (h === 0.089 ? 0.515 : 0.46), 0.327, h], [d * 0.554, 0.55, h], 0.038);
      }
      for (let j = 0; j < 5; j++) {
        const z = -0.727 + j * 0.19;
        f.face(edge, [
          [d * 0.493, 0.968, z],
          [d * 0.493, 0.97, z + 0.182],
          [d * 0.498, 0.908, z + 0.089],
        ]);
      }
      f.beam(cord, [d * 0.377, 1.081, 0.172], [d * 0.413, 0.452, 0.762], 0.019);
    }
    f.box(oak, 0, 0.187, 1.244, 0.62, 0.659, 0.073);
    f.box(hue, 0, 0.261, 1.29, 0.397, 0.231, 0.042);
    f.box(iron, 0, 0.274, -1.327, 0.116, 0.646, 0.072);
    f.box(timber, 0, 0.446, -1.162, 0.247, 0.162, 0.126);
    f.rod(brass, 0, 0.545, -1.164, 0.153, 0.036, 0.153);
    f.box(timber, 0, 0.342, 0.424, 0.726, 0.088, 1.113);
    for (let n = 0; n < 5; n++) f.box(n % 2 ? plank : oak, (n - 2) * 0.14, 0.389, 0.424, 0.135, 0.021, 1.096);
    const list = [];
    manifest.cargo.forEach((n, k) => {
      if (n) list.push(k);
    });
    const loads = Math.min(3, leg.load);
    for (let j = 0; j < loads; j++)
      for (let k = 0; k < list.length; k++) {
        cargo(f, list[k], k ? 0.159 : -0.159, 0.402, 0.773 - j * 0.342);
      }
    // The gunwale lamp stays on a separate side from the pier signal.
    f.rod(brass, 0, 0.867, -0.772, 0.057, 1.059, 0.057);
    f.rod(lit(0xffd89b), 0, 1.428, -0.774, 0.138, 0.18, 0.139);
    f.tip(timber, 0, 1.535, -0.77, 0.192, 0.092, 0.191);
    const barge = combined(f);
    barge.name = V.routes[i].nameplate + " · 驳船";
    return barge;
  }
  function output(i, leg, manifest, phase) {
    const channel = berths[i];
    const root = new T.Group(),
      pole = staff(i, phase),
      cloth = swallow(i, phase);
    root.position.set(channel.x, 0, channel.z);
    root.name = V.routes[i].nameplate + " · " + V.states[phase];
    const light = Art.halo(lamps[phase], phase === 1 ? 2.166 : 1.569, 0.67);
    light.position.set(-0.082, 2.336, -0.648);
    root.add(pole, cloth, light);
    const boat = phase >= 2 ? lighter(i, leg, manifest) : null;
    if (boat) root.add(boat);
    const snapshot = {
      root,
      phase,
      leg,
      manifest,
      elapsed: leg.elapsed,
      saved: leg.saved,
      guard: leg.guard,
      boat,
      light,
      step(t, scale, c) {
        const u = t * (0.92 + manifest.wind * 0.209) + i * 2.322;
        cloth.rotation.y = 0.216 * sin(u * 2.97) + 0.083 * cos(u * 6.94);
        cloth.rotation.x = 0.019 + 0.047 * sin(u * 3.22 + i);
        const pulse = phase === 1 ? 0.5 + 0.45 * cos(4.576 * t) : 0.565 + 0.074 * cos(u * 3.07);
        light.material.opacity = pulse * Math.min(1, scale * 0.887 + 0.147);
        if (!boat) return;
        const progress =
          phase === 3
            ? 1
            : Math.min(1, (leg.elapsed - manifest.out + c.tick / FrostCivic.pace) / manifest.back);
        const swell = (0.96 + 0.282 * manifest.wind) * (phase === 3 ? 0.659 : 1);
        boat.position.set(
          22.944 + 0.612 * (1 - progress) + 0.041 * swell * sin(u * 0.736) - channel.x,
          0.022 + 0.051 * swell * sin(u * 1.903),
          channel.hullZ - channel.z + 0.091 * cos(u * 0.848),
        );
        boat.rotation.set(
          0.034 * swell * sin(u * 1.813),
          -0.037 + 0.043 * cos(u * 0.616),
          0.054 * swell * cos(u * 2.294),
        );
      },
    };
    return snapshot;
  }
  function dirty(v) {
    if (v.surfaces)
      for (const [key, layer] of v.surfaces) {
        if (typeof key === "string" && key.startsWith("plan")) layer.design = null;
      }
    if (v.water) v.water.key = "";
    if (v.gl) v.gl.shadowMap.needsUpdate = true;
  }
  function update(v, t) {
    Art.quarterwork?.update(v, t);
    const c = v.game.s.civic,
      f = c.open && c.convoy;
    let state = v.harborlife;
    if (!f || !f.legs.some(Boolean)) {
      if (state) {
        Art.release(state.live);
        v.harborlife = null;
        dirty(v);
      }
      return;
    }
    if (!state) state = v.harborlife = { live: new T.Group(), slots: [null, null, null, null], focus: -1 };
    // Fixed software panoramas keep the hulls in the occlusion pass with
    // the other ships. A live street visit always animates cloth and water.
    const fixed = v.software && v.vantage && !v.stroll;
    const parent = fixed ? v.landscape : v.scene;
    if (state.live.parent !== parent) parent.add(state.live);
    const time = fixed ? 1.096 : t;
    let changed = false,
      best = 4;
    for (let i = 0; i < 4; i++) {
      const leg = f.legs[i];
      let slot = state.slots[i];
      if (!slot && !leg) continue;
      if (
        slot?.leg !== leg ||
        (slot && (slot.elapsed !== leg.elapsed || slot.saved !== leg.saved || slot.guard !== leg.guard))
      ) {
        const manifest = leg && (slot?.leg === leg ? slot.manifest : V.terms(leg));
        const phase = leg ? V.phase(leg, manifest) : -1;
        if (slot && slot.leg === leg && phase === slot.phase) {
          slot.elapsed = leg.elapsed;
          slot.saved = leg.saved;
          slot.guard = leg.guard;
        } else {
          if (slot) Art.release(slot.root);
          slot = state.slots[i] = leg ? output(i, leg, manifest, phase) : null;
          if (slot) state.live.add(slot.root);
          changed = true;
        }
      }
      if (!slot) continue;
      slot.step(time, v.lampScale, c);
      if (priorities[slot.phase] < best) {
        best = priorities[slot.phase];
        state.focus = i;
      }
    }
    if (changed) dirty(v);
  }
  function lookout(v) {
    const id = v.harborlife?.focus;
    return berths[id]?.lookout;
  }
  function find(v, trySpot) {
    const slots = v.harborlife.slots;
    for (let i = 0; i < 4; i++) {
      if (slots[i]) trySpot(berths[i].counter, { merchant: i }, 3.186, -0.978, 0.729);
    }
  }
  function describe(v, i) {
    const p = v.harborlife?.slots[i];
    if (!p) return ["商路信桅", "货单已结清", "四海航会"];
    const { manifest, leg, phase } = p,
      r = V.routes[i];
    const hint = [
      "离抵港还有 " + (manifest.out - leg.elapsed) + " 天",
      "举红灯求援",
      "离返港还有 " + (manifest.days - leg.elapsed) + " 天",
      "港仓腾出空位后卸货",
    ][phase];
    return [
      r.nameplate + "　·　" + r.name + "　" + V.states[phase],
      V.winds[manifest.wind] + "　·　" + hint,
      phase === 1 ? "查看求援" : "四海航会",
    ];
  }
  function mark(v, ctx) {
    const slots = v.harborlife.slots;
    for (let i = 0; i < 4; i++)
      if (slots[i]) {
        const { x, z } = berths[i].counter;
        ctx.fillStyle = "#211c18";
        ctx.fillRect(x - 0.642, z - 0.643, 1.284, 1.286);
        ctx.fillStyle = "#" + lamps[slots[i].phase].toString(16).padStart(6, "0");
        ctx.fillRect(x - 0.442, z - 0.443, 0.884, 0.886);
      }
  }
  return { berths, update, lookout, find, mark, describe };
})();
