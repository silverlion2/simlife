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
    scale = FrostPartners.sizes;
  const dye = (s) => FrostLivery.cloakDye(s);
  const livery = (s, id) => (s.quarry.rank[id] ? { id, rank: s.quarry.rank[id], dye: dye(s) } : null);
  const key = (b) => (b ? [b.id, b.rank, b.dye].join("-") : "");
  // Split tabs with an embroidered edge. The front point is weighted with
  // a rank badge and the back one trails behind the shoulder.
  function trim(group, { id, rank, dye }) {
    const [, shade, border, gem, drape] = FrostLivery.palette[dye];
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
    const gun = id === 1 ? FrostFX.mortar.install(group.parent.parent, scale[id]) : null;
    return (t, speed, action, unit) => {
      gun?.(t, unit);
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
    return s.mesh(false);
  }
  // A translucent scalloped plate with a chased rim. Keep the centre
  // on the same curved surface used to report the intercepted blow.
  function aegis() {
    const group = new T.Group();
    const C = FrostPincer;
    const jade = 0x3ee0c6,
      deep = 0x127e89,
      glaze = 0x93ffe3,
      trim = 0xffdb8f;
    const s = new Strokes();
    const at = (u, v, layer = 0) => {
      const w = (u - 0.5) * C.arc * 0.966;
      const y = (v - 0.5) * (0.843 - 0.242 * (2 * u - 1) ** 2) + 0.047 * Math.cos(Math.PI * 2 * (u - 0.5));
      const [x, h, z] = C.shieldPoint(w, y);
      return [x, h, z + layer];
    };
    s.band(
      12,
      [
        [0, deep, 0],
        [0.084, deep, 0.092],
        [0.21, jade, 0.12],
        [0.65, deep, 0.177],
        [0.94, jade, 0.06],
        [1, glaze, 0],
      ],
      (u, v) => at(u, v),
    );
    for (const side of sides) {
      const rim = (u, v) => at(u, side < 0 ? v : 1 - v, 0.004);
      s.band(
        12,
        [
          [0, jade, 0],
          [0.021, glaze, 0.534],
          [0.029, trim, 0.867],
          [0.038, deep, 0.313],
          [0.071, deep, 0],
        ],
        rim,
      );
      s.band(
        12,
        [
          [0.079, deep, 0],
          [0.097, glaze, 0.401],
          [0.111, deep, 0],
        ],
        rim,
      );
      s.band(
        8,
        [
          [0, deep, 0],
          [0.014, glaze, 0.64],
          [0.036, jade, 0.19],
          [0.062, jade, 0],
        ],
        (u, v) => at(side < 0 ? v : 1 - v, 0.033 + u * 0.934, 0.005),
      );
      for (let j = 0; j < 3; j++) {
        const y = 0.31 + j * 0.154;
        s.triangle(
          at(0.5, y, 0.007),
          at(0.5 + side * 0.36, y + 0.121, 0.007),
          at(0.5 + side * 0.064, y + 0.087, 0.019),
          j === 1 ? glaze : jade,
          0.479,
        );
      }
      const centre = at(0.5, 0.526, 0.044);
      s.triangle(
        at(0.5, 0.381, 0.01),
        centre,
        at(0.5 + 0.146 * side, 0.494, 0.012),
        side < 0 ? jade : deep,
        0.728,
      );
      s.triangle(
        at(0.5, 0.693, 0.01),
        centre,
        at(0.5 + 0.146 * side, 0.494, 0.012),
        side < 0 ? trim : glaze,
        0.887,
      );
    }
    const panel = s.mesh();
    panel.renderOrder = 3;
    for (let i = 0; i < C.panelCount; i++) {
      const o = i ? panel.clone() : panel;
      if (i) o.material = panel.material.clone();
      group.add(o);
    }
    return group;
  }
  function armor(view, fx, p) {
    const guard = p.ward;
    if (!guard) {
      if (fx.guard) fx.guard.visible = false;
      return;
    }
    if (!fx.guard) {
      fx.guard = aegis();
      view.scene.add(fx.guard);
    }
    const g = view.game;
    const shell = fx.guard;
    shell.visible = true;
    shell.position.set(g.h.x, 0, g.h.z);
    const hit = guard.hit;
    const fade = hit ? 1 : Math.min(1, p.expires * 2.44);
    shell.children.forEach((o, j) => {
      const q = FrostPincer.vane(guard, j, g.time);
      const light = q.rise * q.fade * fade;
      o.visible = light > 0.001;
      if (!o.visible) return;
      o.position.set(Math.sin(q.angle) * q.r, q.y, Math.cos(q.angle) * q.r);
      o.rotation.set(-q.bend, q.angle, q.twist, "YXZ");
      o.scale.set(1, 1 - 0.51 * q.bend, 1);
      const m = o.material;
      const k = Math.max(0, q.load * 6.134);
      m.color.setRGB(1 + k * 2.72, 1 + k * 0.413, 1 - k * 0.451);
      m.opacity = light * (0.634 + 0.086 * Math.sin(5.2 * g.time + j * 0.47) + 0.336 * k);
    });
  }
  function receive(view, hit) {
    const s = new Strokes();
    const c = colors[3];
    const at = (k, d) => [d * Math.cos(k), d * Math.sin(k), 0];
    for (let j = 0; j < 17; j++) {
      const angle = (tau * j) / 17;
      const d = 0.082 + 0.147 * (0.5 + 0.5 * Math.sin(191 * j));
      s.triangle(at(angle - 0.241, 0.039), at(angle + 0.157, 0.048), at(angle, d), j % 4 ? c : white, 0.948);
    }
    const flake = s.mesh();
    flake.position.set(hit.x, hit.y, hit.z);
    flake.rotation.y = hit.normal;
    view.timed(flake, 0.238, (t) => {
      flake.scale.setScalar((0.245 + Math.sqrt(t)) * hit.load);
      flake.material.opacity = (1 - t) ** 2;
    });
    // Emit a separate, zero-damage marker even if another ward also
    // fires or the blow penetrates to the knight in this tick.
    if (FrostRewind.encounter(view)) {
      const event = {
        angle: hit.normal + pi,
        source: "beastShell",
        force: hit.load,
        panel: hit,
        n: 0,
        material: "crystal",
      };
      FrostRewind.mark(view, event, {
        ...hit,
        nx: Math.sin(hit.normal),
        ny: 0,
        nz: Math.cos(hit.normal),
        garment: "潮甲",
      });
      if (view.game.practice) view.land = true;
    }
  }
  function draw(v, t) {
    const p = v.game.pet,
      b = p ? livery(v.game.s, p.id) : null;
    let fx = v.companion;
    if (fx && fx.key !== key(b)) {
      release(fx.body);
      if (fx.guard) release(fx.guard);
      fx = v.companion = null;
    }
    if (!b) return;
    if (!fx) {
      const body = new T.Group(),
        rig = Art.contours.actor(() => actor(b)),
        mark = seal(p.id);
      rig.scale.setScalar(scale[p.id]);
      body.add(rig, mark);
      v.scene.add(body);
      fx = v.companion = { key: key(b), body, rig, mark, guard: null };
      v.gl.shadowMap.needsUpdate = true;
    }
    fx.body.visible = !v.build && !v.game.range?.skiff;
    if(!fx.body.visible&&fx.guard)fx.guard.visible=false;
    if (!fx.body.visible) return;
    fx.body.position.set(p.x, 0, p.z);
    fx.rig.userData.altitude = v.rangeGround?.userData.highlands?.altitude;
    fx.rig.userData.pose(
      {
        x: 0,
        z: 0,
        angle: p.angle,
        walk: p.walk,
        hp: 1,
        max: 1,
        hunt: p.hunt,
        aim: p.aim,
        swing: p.swing,
        footOrigin: p,
        bonded: true,
        claws: p.claws,
        landingBite: p.landingBite,
      },
      t,
    );
    if (!p.id && !v.game.result) v.treads?.contact(fx.rig);
    fx.mark.visible = !v.game.town;
    fx.mark.material.opacity = p.craft?.time > 0 ? 0.937 : 0.625;
    // Rebuild the spin before banking its plane. A reused companion
    // returns to level immediately outside the Reach.
    fx.mark.position.y = 0.045;
    fx.mark.rotation.set(0, t * 0.59, 0);
    if (fx.rig.userData.altitude) {
      const slope = Art.footing.grade(fx.rig, fx.mark.position, 0, 1, 0, p);
      if (slope) fx.mark.quaternion.premultiply(slope);
    }
    armor(v, fx, p);
  }
  function event(v, type, p) {
    if (type === "pactWind") {
      if (p.id === 2) FrostFX.quills.gather(v, p);
      if (p.id === 1) FrostFX.mortar.load(v, p);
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
      if (p.id === 0 || p.id === 3) return;
      if (p.id === 1) FrostFX.mortar.fire(v, v.game.pet.field);
      else v.sparks(p.from, colors[2], 10);
    } else if (type === "pactBurn") FrostFX.mortar.wave(v, p);
    else if (type === "pactGuard") receive(v, p);
  }
  return { actor, livery, draw, event };
})();
