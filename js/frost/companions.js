"use strict";
// The same articulated animal can fight wild, wear harbor colors in the
// stable and move with the knight. Tack is built before the joint palette.
FrostFX.companions = (() => {
  const { T, Form, alloy, chased, lit, tau, pi, release } = Art;
  const { mount, leaf, brooch, chain } = Art.craft;
  const { Strokes } = FrostFX;
  const colors = [0xb0ef6e, 0xff903a, 0x78deff, 0x3ffbd4],
    white = 0xfff5c9;
  const polar = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const sides = [-1, 1],
    scale = [0.598, 0.516, 0.493, 0.631];
  const dye = (s) => s.equip[8]?.imprint?.dye || 0;
  const livery = (s, id) => (s.quarry.rank[id] ? { id, rank: s.quarry.rank[id], dye: dye(s) } : null);
  const key = (b) => (b ? [b.id, b.rank, b.dye].join("-") : "");
  // Split tabs with an embroidered edge. The front point is weighted with
  // a rank badge and the back one trails behind the shoulder.
  function trim(group, { id, rank, dye }) {
    const [, shade, border, gem, drape] = FrostArsenal.dyes[dye];
    const rim = alloy(dye ? border : 0xedbe67),
      bronze = chased(0x895330);
    const jewel = dye ? gem : colors[id];
    const f = new Form(),
      ribbons = [];
    function pendant(parent, x, y, z, yaw, size) {
      const tab = new Form();
      const line = (side, delta = 0) => [
        [0.228 * side, 0.137, 0.022 + delta],
        [0.201 * side, -0.089, 0.021 + delta],
        [0.166 * side, -0.216, 0.058 + delta],
        [0.099 * side, -0.343, 0.072 + delta],
        [0, -0.451, 0.087 + delta],
      ];
      const spine = line(0, 0.046);
      for (const d of sides) {
        const side = line(d);
        for (let i = 1; i < side.length; i++) {
          const patch = [spine[i - 1], side[i - 1], side[i], spine[i]];
          if (i === side.length - 1) patch.pop();
          tab.face(drape, d < 0 ? patch : patch.reverse(), undefined, [0.79, 0.963, 0.88, 1.0]);
        }
        tab.sweep(
          rim,
          line(d, 0.012).map((q) => [...q, 0.012]),
          5,
        );
        tab.sweep(
          bronze,
          line(0.826 * d, 0.023)
            .slice(1)
            .map((q) => [...q, 0.011]),
          5,
        );
        leaf(tab, rim, bronze, [0.124 * d, 0.021, 0.08], [0.022 * d, -0.242, 0.126], 0.034);
      }
      tab.rod(bronze, 0, 0.119, 0.025, 0.071, 0.458, 0.071, 0, 0, pi / 2);
      for (let i = 0; i < rank; i++) {
        const x = (i - (rank - 1) / 2) * 0.081;
        tab.rock(lit(jewel), x, 0.123, 0.066, 0.052, 0.055, 0.028, 0.16, 0, 0.69);
      }
      brooch(tab, rim, jewel, 0, -0.079, 0.079, 0.094, 6);
      tab.hoop(rim, 0, -0.1, 0.094, 0.161, 0.009, 0, 0, 0, 16);
      const hang = mount(parent, tab, x, y, z);
      hang.scale.setScalar(size);
      hang.rotation.order = "YXZ";
      hang.rotation.y = yaw;
      ribbons.push(hang);
    }
    function kite(parent, x, y, z, sz, angle) {
      const crest = new Form();
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6;
        leaf(crest, bronze, rim, [0, 0, 0], [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.011], 0.069);
      }
      brooch(crest, bronze, jewel, 0, 0, 0.069, 0.137, 6);
      const piece = mount(parent, crest, x, y, z);
      piece.scale.setScalar(sz);
      piece.rotation.x = angle;
    }
    switch (id) {
      case 0: {
        // Saddle cloth drapes over the spine, with a front and rear girth.
        for (const d of sides) {
          const rib = (z) => [
            [0, 0.481, z],
            [0.171 * d, 0.434, z],
            [0.302 * d, 0.322, z],
            [0.398 * d, 0.114, z],
            [0.432 * d, -0.066, z],
          ];
          const bands = [-0.613, -0.524, -0.361, -0.131, -0.042, 0.041].map(rib);
          for (let j = 1; j < bands.length; j++) {
            const a = bands[j - 1],
              b = bands[j];
            for (let k = 1; k < a.length; k++) {
              const section = [a[k - 1], b[k - 1], b[k], a[k]];
              f.face(
                j === 1 || j === 5 ? shade : drape,
                d === 1 ? section : section.reverse(),
                undefined,
                [0.95, 1, 0.74, 0.716],
              );
            }
          }
          for (const z of [-0.598, -0.532, -0.028, 0.024])
            f.sweep(
              rim,
              rib(z).map((q) => [...q, 0.017]),
              5,
            );
          chain(f, rim, [0.443 * d, 0.103, -0.582], [0.49 * d, 0.165, -0.05], 0.199, 0.028, 11);
          pendant(group, d * 0.439, 0.086, -0.317, (d * pi) / 2, 1.276);
        }
        kite(group, 0, 0.48, -0.296, 0.966, -pi / 2);
        break;
      }
      case 1: {
        // A pressure indicator crowned by an enamel finial. The side tabs
        // hang clear of the reciprocating pistons.
        f.rod(bronze, 0, 0.761, 0, 0.179, 0.29, 0.179);
        f.hoop(rim, 0, 0.89, 0, 0.135, 0.019, pi / 2, 0, 0, 18);
        f.rock(lit(jewel), 0, 0.956, 0, 0.167, 0.261, 0.174);
        for (const d of sides) {
          f.sweep(
            rim,
            [
              [0.156 * d, 0.636, -0.092, 0.034],
              [0.731 * d, 0.383, 0.113, 0.04],
              [0.97 * d, 0.267, 0.121, 0.038],
            ],
            8,
          );
          f.rock(bronze, d * 0.96, 0.265, 0.125, 0.164, 0.16, 0.146);
          pendant(group, d * 0.954, 0.104, 0.099, d * pi * 0.551, 1.125);
        }
        pendant(group, 0, 0.187, -0.759, pi, 1.63);
        break;
      }
      case 2: {
        // Messenger's stole behind the wings, plus the throat medallion.
        f.hoop(rim, 0, 0.177, 0.04, 0.478, 0.027, pi / 2, 0, 0, 24);
        for (const d of sides) {
          f.sweep(
            drape,
            [
              [0, 0.057, -0.51, 0.126],
              [0.421 * d, 0.172, -0.184, 0.104],
              [0.512 * d, 0.171, 0.051, 0.096],
              [0.374 * d, 0.129, 0.423, 0.097],
              [0, 0.054, 0.59, 0.119],
            ],
            9,
          );
          chain(f, rim, [0.414 * d, 0.139, 0.394], [0, -0.077, 0.596], 0.151, 0.025, 12);
          pendant(group, 0.228 * d, 0.189, -0.441, d * 2.956, 1.17);
        }
        kite(group, 0, 0.017, 0.594, 0.869, 0.27);
        break;
      }
      case 3: {
        // A mooring saddle with a pair of forked ship's colors.
        f.rod(bronze, 0, 0.627, -0.091, 1.142, 0.244, 1.055);
        f.hoop(rim, 0, 0.749, -0.091, 0.475, 0.062, pi / 2, 0, 0, 25);
        f.rod(drape, 0, 0.768, -0.091, 0.869, 0.086, 0.869);
        kite(group, 0, 0.836, -0.091, 1.73, -pi / 2);
        for (const d of sides) {
          f.sweep(
            rim,
            [
              [0.345 * d, 0.682, -0.119, 0.062],
              [0.814 * d, 0.497, -0.251, 0.065],
              [1.323 * d, 0.194, -0.319, 0.052],
            ],
            8,
          );
          f.rock(bronze, d * 1.317, 0.217, -0.318, 0.251, 0.261, 0.23);
          pendant(group, 1.32 * d, -0.039, -0.311, d * pi * 0.626, 2.1);
          f.sweep(
            bronze,
            [
              [0.324 * d, 0.704, -0.332, 0.077],
              [0.449 * d, 1.007, -0.443, 0.064],
              [0.721 * d, 1.49, -0.909, 0.042],
            ],
            7,
          );
          leaf(f, rim, lit(jewel), [0.548 * d, 1.24, -0.681], [0.797 * d, 1.625, -0.956], 0.146, bronze);
        }
        break;
      }
    }
    mount(group, f);
    return (t, speed, action) => {
      ribbons.forEach((m, i) => {
        m.rotation.x = -0.192 - 0.149 * action - 0.106 * speed + 0.065 * Math.sin(t * 6.4 + i * 1.981);
        m.rotation.z =
          0.057 * Math.sin(t * 3.441 + i) + (i === 1 ? -1 : 1) * (0.179 * action + 0.112 * speed);
      });
    };
  }
  function actor(b, studio = false) {
    const work = (group) => trim(group, b);
    return b.id === 3 ? Art.carapace(0, studio, work) : Art.creature(b.id + 1, studio, work);
  }
  function seal(id) {
    const s = new Strokes(),
      c = colors[id];
    const line = [
      [-0.036, c, 0],
      [-0.012, c, 0.538],
      [0, white, 0.672],
      [0.019, c, 0],
    ];
    for (let j = 0; j < 4; j++) {
      const a = j * pi * 0.5;
      s.ring(0.531, line, a + 0.126, pi * 0.5 - 0.252);
      s.triangle(polar(a, 0.637), polar(a - 0.105, 0.521), polar(a + 0.105, 0.521), c, 0.789);
      s.triangle(polar(a, 0.38), polar(a - 0.105, 0.521), polar(a + 0.105, 0.521), white, 0.636);
    }
    const o = s.mesh(false);
    o.position.y = 0.045;
    return o;
  }
  function aegis() {
    const s = new Strokes(),
      c = colors[3];
    for (let j = 0; j < 9; j++) {
      const a = (tau * j) / 9;
      s.band(
        10,
        [
          [-0.541, c, 0],
          [-0.23, c, 0.22],
          [0, c, 0.117],
          [0.54, c, 0],
        ],
        (u, w) => polar(a + (u - 0.5) * 0.687, 0.804 - 0.225 * w * w, 0.681 + w),
      );
      const ridge = (k, h) => [...polar(a + k, 0.796 - 0.192 * (h - 0.67) ** 2, h), 0.035];
      s.ribbon(
        [
          ridge(-0.322, 0.818),
          ridge(0, 1.031),
          ridge(0.322, 0.818),
          ridge(0.322, 0.48),
          ridge(0, 0.241),
          ridge(-0.322, 0.48),
          ridge(-0.322, 0.818),
        ],
        c,
        0.874,
      );
    }
    return s.mesh();
  }
  function flight(v, p) {
    const fx = v.companion;
    if (fx.flock === p.plumes) return;
    if (fx.bolts) release(fx.bolts);
    fx.flock = p.plumes;
    fx.bolts = null;
    if (!p.plumes) return;
    const group = new T.Group();
    for (const r of p.plumes.rays) group.add(FrostFX.hunt.feather({ ...r, flight: { r: 0.32 } }));
    v.scene.add(group);
    fx.bolts = group;
  }
  function draw(v, t) {
    const p = v.game.pet,
      b = p ? livery(v.game.s, p.id) : null;
    let fx = v.companion;
    if (fx && fx.key !== key(b)) {
      release(fx.body);
      if (fx.bolts) release(fx.bolts);
      if (fx.guard) release(fx.guard);
      fx = v.companion = null;
    }
    if (!b) return;
    if (!fx) {
      const body = new T.Group(),
        rig = actor(b),
        mark = seal(p.id);
      rig.scale.setScalar(scale[p.id]);
      body.add(rig, mark);
      v.scene.add(body);
      fx = v.companion = { key: key(b), body, rig, mark, bolts: null, flock: null, guard: null };
      v.gl.shadowMap.needsUpdate = true;
    }
    fx.body.visible = !v.build;
    if (!fx.body.visible) return;
    fx.body.position.set(p.x, 0, p.z);
    fx.rig.userData.pose(
      { x: 0, z: 0, angle: p.angle, walk: p.walk, hp: 1, max: 1, hunt: p.hunt, aim: p.aim, swing: p.swing },
      t,
    );
    fx.mark.visible = !v.game.town;
    fx.mark.material.opacity = p.craft?.time > 0 ? 0.937 : 0.625;
    fx.mark.rotation.y = t * 0.59;
    flight(v, p);
    if (fx.bolts)
      for (const [i, o] of fx.bolts.children.entries()) {
        const r = fx.flock.rays[i];
        o.visible = !r.ended;
        o.position.set(r.x, 0.876, r.z);
      }
    if (p.shield) {
      if (!fx.guard) {
        fx.guard = aegis();
        v.scene.add(fx.guard);
      }
      fx.guard.visible = true;
      fx.guard.position.set(v.game.h.x, 0.061, v.game.h.z);
      fx.guard.rotation.y = t * 1.25;
      fx.guard.material.opacity = Math.min(1, p.expires * 2) * (0.69 + 0.121 * Math.sin(t * 7));
    } else if (fx.guard) fx.guard.visible = false;
  }
  function streak(v, p) {
    const s = new Strokes(),
      color = colors[p.id],
      crab = p.id === 3;
    const d = Math.hypot(p.to.x - p.from.x, p.to.z - p.from.z);
    for (const side of sides)
      for (let j = 0; j < (crab ? 1 : 3); j++) {
        const trail = [];
        for (let n = 0; n <= 14; n++) {
          const u = n / 14,
            arc = Math.sin(u * pi);
          trail.push([
            side * (0.124 + 0.093 * j + arc * (crab ? 0.624 : 0.211)),
            0.49 + 0.086 * j + arc * (crab ? 0.147 : 0.534),
            u * d,
            0.009 + arc * (crab ? 0.197 : 0.094),
          ]);
        }
        s.ribbon(trail, color, 0.872);
      }
    const blade = s.mesh();
    blade.position.set(p.from.x, 0.097, p.from.z);
    blade.rotation.y = p.angle;
    v.timed(blade, p.span + 0.14, (u) => {
      const age = Math.min(1, u * 1.437);
      blade.scale.z = 0.001 + age * age * (3 - 2 * age);
      blade.material.opacity = 0.752 * (1 - u * u);
    });
  }
  function furnace(v, p) {
    const s = new Strokes(),
      fire = colors[1],
      ember = 0xff400b;
    s.ring(p.r, [
      [-p.r, ember, 0.129],
      [-0.31, fire, 0.221],
      [-0.11, ember, 0.323],
      [-0.032, white, 0.815],
      [0, fire, 0.747],
      [0.159, ember, 0],
    ]);
    for (let j = 0; j < 20; j++) {
      const a = j * 2.399 + p.count,
        d = 0.45 + p.r * 0.762 * Math.abs(Math.sin(a * 3.64));
      const peak = 0.387 + 0.647 * Math.cos(a * 7) ** 2;
      s.ribbon(
        [
          [...polar(a, d), 0.141],
          [...polar(a + 0.088, d, 0.126), 0.121],
          [...polar(a + 0.118, d - 0.119, peak * 0.522), 0.073],
          [...polar(a + 0.316, d - 0.046, peak), 0.006],
        ],
        fire,
        0.681,
      );
    }
    const heat = s.mesh();
    heat.position.set(p.x, 0.083, p.z);
    v.timed(heat, 0.526, (u) => {
      heat.rotation.y = 0.596 * u;
      heat.scale.y = 0.201 + 1.174 * Math.sin(pi * u);
      heat.material.opacity = (1 - u) * 0.737;
    });
  }
  function event(v, type, p) {
    if (type === "pactWind") {
      const c = p.craft,
        s = new Strokes(),
        hue = colors[p.id];
      s.ring(0.937, [
        [-0.243, hue, 0],
        [-0.029, hue, 0.587],
        [0, white, 0.972],
        [0.042, hue, 0],
      ]);
      const o = s.mesh();
      v.timed(o, c.max, (t) => {
        o.position.set(p.x, 0.122 + t * 0.589, p.z);
        o.scale.setScalar(1 - 0.61 * t);
        o.material.opacity = c === p.craft ? 0.856 : 0;
      });
    } else if (type === "pactStrike") {
      if (p.id === 0 || p.id === 3) streak(v, p);
      else if (p.id === 1) {
        const orb = Art.halo(0xff8b37, 1.186, 0.821);
        v.timed(orb, 0.166, (u) => {
          orb.position.set(
            p.from.x + (p.to.x - p.from.x) * u,
            0.889 * (1 - u) + Math.sin(u * pi) * 1.266,
            p.from.z + (p.to.z - p.from.z) * u,
          );
        });
      } else v.sparks(p.from, colors[2], 10);
    } else if (type === "pactBurn") furnace(v, p);
    else if (type === "pactGuard") {
      v.sparks(v.game.h, colors[3], 13);
      v.pulse(v.game.h, colors[3], 1.529);
    }
  }
  return { actor, livery, draw, event };
})();
