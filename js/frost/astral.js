"use strict";
FrostFX.astral = (() => {
  const { T, pi, tau, polar } = Art;
  const { Strokes } = FrostFX;
  const { dialAngle, handDelay } = FrostVoyage;
  function hands(p) {
    const shaft = new Strokes(),
      heat = new Strokes(),
      arrow = new Strokes();
    const core = p.inner,
      w = p.width,
      reach = p.r;
    const side = Math.sign(p.arc);
    const bars = [
      [-w, 0xff6338, 0.94],
      [-w + 0.054, 0xffb748, 0.91],
      [-w + 0.119, 0xd72e17, 0.36],
      [0, 0xff8621, 0.67],
      [w - 0.119, 0xd72e17, 0.36],
      [w - 0.054, 0xffb748, 0.91],
      [w, 0xff6338, 0.94],
    ];
    shaft.ring(core, [
      [0, 0xff5626, 0.83],
      [0.045, 0xffcc73, 0.88],
      [0.116, 0xd73817, 0.15],
    ]);
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 2;
      const at = (radius, offset, h = 0.03) => [
        Math.sin(a) * radius + Math.cos(a) * offset,
        h,
        Math.cos(a) * radius - Math.sin(a) * offset,
      ];
      shaft.band(1, bars, (t, x) => at(core + (reach - core) * t, x));
      shaft.triangle(at(reach, 0), at(reach - 0.96, w * 0.744), at(reach - 0.96, -w * 0.744), 0xffecaa, 0.94);
      shaft.ribbon(
        [
          [...at(core, 0), 0.087],
          [...at(reach - 0.8, 0), 0.084],
        ],
        0xffde9d,
      );
      heat.band(
        1,
        [
          [-0.312, 0xff411c, 0],
          [-0.105, 0xff5921, 0.65],
          [0, 0xfff4bc, 0.9],
          [0.105, 0xff7332, 0.63],
          [0.312, 0xff6035, 0],
        ],
        (t, x) => at(core + (reach - core) * t, x, 0.071),
      );
      for (const d of [4.46, 7.63, 9.55]) {
        for (const v of [1, 1.584]) {
          const x = side * (w + v);
          arrow.triangle(
            at(d, x),
            at(d - 0.27, x - 0.394 * side),
            at(d + 0.27, x - 0.394 * side),
            0xffbf60,
            0.91,
          );
        }
      }
    }
    const group = shaft.mesh(false),
      burn = heat.mesh(),
      arrows = arrow.mesh();
    group.add(arrows, burn);
    group.userData.animate = () => {
      const elapsed = p.max - p.t,
        live = elapsed >= handDelay;
      group.rotation.y = dialAngle(p);
      group.material.opacity = p.spent ? 0.24 : live ? 1 : 0.64 + 0.27 * Math.sin(elapsed * 16);
      burn.visible = live && !p.spent;
      arrows.visible = !p.spent;
      arrows.material.opacity = live ? 0.55 : 0.97;
      burn.material.opacity = 0.72 + 0.27 * Math.sin(elapsed * 19);
    };
    return group;
  }
  function eclipse(p) {
    const a = new Strokes(),
      wake = new Strokes(),
      arrows = new Strokes();
    a.ring(p.inner, [
      [0, 0xff3515, 0.91],
      [0.065, 0xffb050, 0.95],
      [0.121, 0xd72f19, 0.6],
      [1.65, 0xb5241f, 0.269],
      [p.r - p.inner, 0x9a1150, 0.47],
    ]);
    a.ring(p.inner, [
      [-0.642, 0x3ddda9, 0.03],
      [-0.135, 0x3ceabe, 0.51],
      [-0.073, 0xb7ffe8, 0.98],
      [0, 0x26c2ab, 0.71],
    ]);
    wake.ring(1, [
      [-0.052, 0xff571b, 0],
      [-0.009, 0xff7422, 0.511],
      [0, 0xffb45b, 0.92],
      [0.007, 0xff2819, 1],
      [0.057, 0xff2018, 0],
    ]);
    for (let i = 0; i < 20; i++) {
      const angle = (tau * i) / 20;
      for (let j = 0; j < 3; j++) {
        const r = 4.93 + j * 0.66;
        for (const s of [-1, 1])
          arrows.triangle(
            polar(r, angle, 0.023),
            polar(r + 0.43, angle + s * 0.058, 0.023),
            polar(r + 0.18, angle, 0.023),
            0xffab76,
            0.84,
          );
      }
    }
    const m = a.mesh(false),
      b = wake.mesh(),
      c = arrows.mesh();
    m.add(b, c);
    m.userData.animate = () => {
      b.scale.setScalar(p.inner + (p.r - p.inner) * Math.max(0, p.t / p.max));
      c.material.opacity = 0.73 + 0.255 * Math.sin(p.t * 13);
      m.material.opacity = 0.68 + 0.28 * (1 - p.t / p.max);
    };
    return m;
  }
  function alarm(p) {
    if (p.shape === "hands") return hands(p);
    if (p.shape === "eclipse") return eclipse(p);
    return FrostFX.tide.telegraph(p);
  }
  function volley(view, p) {
    const shot = new Strokes(),
      color = [0x93ffaf, 0xff7130, 0xca8bff][p.index],
      k = p.index === 1 ? 1.5 : 0.82;
    for (let i = -1; i <= 1; i++) {
      const s = i * 0.453;
      shot.ribbon(
        [
          [3.38 + s, 6.131, 2.85 + s, 0.013],
          [2.2 + s, 4.074, 1.85 + s, 0.312 * k],
          [s, 0.45, s, 0.169 * k],
        ],
        color,
        0.87,
      );
      shot.ring(
        1.25 + k,
        [
          [-0.262, color, 0],
          [-0.092, color, 0.45],
          [0, 0xffe8bd, 0.96],
          [0.043, color, 0.82],
          [0.11, color, 0],
        ],
        i * 2.097,
        1.67,
      );
    }
    const mesh = shot.mesh();
    mesh.position.set(p.x, 0.084, p.z);
    view.timed(mesh, 0.428, (t) => {
      mesh.scale.set(1 + 0.1 * t, 1 - 0.76 * t, 1 + 0.1 * t);
      mesh.material.opacity = 1 - t * t;
    });
    view.sparks(p, color, 14);
  }
  function burst(view, p) {
    const n = new Strokes();
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      n.ribbon(
        [
          [...polar(3.72, a, 0), 0.14],
          [...polar(6, a, 1.24), 0.511],
          [...polar(11, a, 3.4), 0.082],
        ],
        0xbd69ff,
        0.8,
      );
    }
    const flare = n.mesh();
    view.timed(flare, 0.54, (t) => {
      flare.scale.y = 0.33 + Math.sin(pi * t);
      flare.material.opacity = 1 - t * t;
    });
    view.pulse(p, 0xffb371, 11);
  }
  function event(view, type, p) {
    if (type === "volley") volley(view, p);
    if (type === "blast" && p.shape === "eclipse") burst(view, p);
    if (type === "parry") {
      const pos = view.game.h;
      view.pulse(pos, 0x59ffd5, 2.38);
      view.sparks(pos, 0x97fcca, 21);
      view.text.push({ x: pos.x, z: pos.z, t: 0, side: -2, s: "闪避 · 反击", crit: false, c: "#88ffe4" });
    }
    if (type === "cache" || type === "secured" || type === "spring" || type === "elite") {
      const color = type === "spring" ? 0x65ffdc : type === "elite" ? 0xfd5139 : 0xf7c962;
      view.pulse(p, color, 2.81);
      view.sparks(p, color, 24);
    }
    if (type === "barrier") {
      const e = view.game.enemies[0];
      view.pulse(e, p ? 0xb195ff : 0xffe49b, 6.68);
      view.sparks(e, 0xdbaaff, 38);
    }
  }
  return { alarm, event };
})();
