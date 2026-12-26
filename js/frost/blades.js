"use strict";
// All ranges are written in world units. The amber/blue arc is an actual
// guard cone. The blade traces read the *live* hit query as it turns and grows.
FrostFX.blades = (() => {
  const { pi, tau } = Art,
    { Strokes } = FrostFX,
    D = FrostFencing;
  const polar = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const gold = 0xffab38,
    cyan = 0x65e8ff,
    ember = 0xff5314,
    pearl = 0xfffada;
  const ease = (u) => 1 - (1 - u) ** 3;
  const thin = (c, w = 1) => [
    [-0.063 * w, c, 0],
    [-0.018 * w, c, 0.55],
    [0, pearl, 0.91],
    [0.009 * w, c, 0.98],
    [0.03 * w, c, 0],
  ];
  function show(v, strokes, x, y, z, duration, tick, add = true) {
    const mesh = strokes.mesh(add);
    mesh.position.set(x, y, z);
    v.timed(mesh, duration, (u) => tick(mesh, u));
    return mesh;
  }
  function wheel(s, c, n, small = false) {
    s.ring(1, [[-0.99, c, 0.018], [-0.29, c, 0.045], [-0.11, c, 0.115], [-0.058, c, 0.07], ...thin(c, 0.51)]);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      s.ring(0.916, thin(c, 0.31), a + 0.019, tau / n - 0.081);
      s.triangle(polar(a, 0.978), polar(a - 0.019, 0.94), polar(a, 0.819), c, 0.54);
      s.triangle(polar(a, 0.978), polar(a + 0.019, 0.94), polar(a, 0.819), pearl, 0.87);
      if (!small && i % 2 === 0)
        s.ring(
          0.624,
          [
            [-0.02, c, 0],
            [0, c, 0.26],
            [0.005, c, 0],
          ],
          a + 0.124,
          (tau / n) * 2 - 0.218,
        );
    }
  }
  function wind(v, p) {
    const g = v.game,
      a = g.art,
      serial = a.serial,
      f = D.forms[p.id];
    const s = new Strokes(),
      c = f.color;
    if (p.id === 3) FrostFX.volley.fan(v, p, f);
    else if (!p.id || p.id === FrostTechniques.pole) {
      for (const d of [-1, 1]) {
        s.band(1, [[-1, c, 0.05], [-0.55, c, 0.038], [-0.12, c, 0.211], ...thin(c, 1.42)], (u, w) => [
          d * (1 + w),
          0,
          u,
        ]);
        s.band(1, thin(c, 0.37), (u, w) => [d * u, 0, 1 + w]);
        for (let i = 0; i < 5; i++) {
          const z = i * 0.17;
          s.triangle([d * 0.87, 0, z], [d * 0.87, 0, z + 0.027], [d * 0.17, 0, z + 0.092], c, 0.521);
        }
      }
    } else wheel(s, c, p.id === 1 ? 10 : 8);
    if (p.id !== 3)
      show(v, s, 0, 0.092, 0, f.wind + 0.13, (m) => {
        m.visible = a.held && a.serial === serial;
        if (!m.visible) return;
        const b = D.shape(g);
        m.position.set(b.x, 0.092, b.z);
        m.scale.set(b.r, 1, b.id && b.id !== FrostTechniques.pole ? b.r : b.length);
        m.rotation.y = b.angle + (b.id === 1 ? 0.56 * b.charge : 0);
        m.material.opacity = 0.4 + 0.54 * b.charge;
      });
    const coil = new Strokes();
    for (let j = 0; j < 3; j++) {
      coil.band(
        27,
        [
          [-0.121, c, 0],
          [-0.02, c, 0.68],
          [0, pearl, 0.92],
          [0.064, c, 0],
        ],
        (u, w) => {
          const k = Math.sin(u * pi);
          return polar((tau * j) / 3 + 2.98 * u, 0.94 - 0.118 * u, 0.19 + u * 1.27 + w * k);
        },
      );
    }
    show(v, coil, 0, 0, 0, f.wind + 0.13, (m) => {
      m.visible = a.held && a.serial === serial;
      if (!m.visible) return;
      const q = D.amount(g);
      m.position.set(p.h.x, 0, p.h.z);
      m.rotation.y = p.h.angle - q * 7.2;
      m.material.opacity = 0.18 + q * 0.58;
      m.scale.y = 0.52 + q * 0.69;
    });
  }
  function guard(v) {
    const { h, art: a } = v.game;
    const s = new Strokes();
    const half = Math.acos(0.058),
      n = 9;
    s.ring(1.43, [[-0.977, cyan, 0], [-0.14, cyan, 0.133], ...thin(cyan)], -half, half * 2);
    for (let i = 0; i < n; i++) {
      const start = -half + (half * 2 * i) / n,
        l = (half * 2) / n;
      s.band(
        6,
        [
          [0.09, cyan, 0.021],
          [0.42, cyan, 0.046],
          [1, cyan, 0.235],
          [1.027, 0xffffff, 0.98],
          [1.062, cyan, 0],
        ],
        (u, y) => {
          const angle = start + l * (0.026 + u * 0.948);
          return polar(
            angle,
            1.43 - 0.16 * y,
            0.052 + y * (1.105 + 0.396 * Math.cos(angle) + 0.087 * Math.sin(u * pi)),
          );
        },
      );
      const mid = start + l / 2;
      s.triangle(polar(mid - 0.044, 1.416), polar(mid + 0.044, 1.416), polar(mid, 1.591), pearl, 0.89);
    }
    show(v, s, h.x, 0.087, h.z, D.brace + 0.02, (m, u) => {
      m.visible = a.guard > 0;
      m.rotation.y = h.angle;
      const r = ease(Math.min(1, u * 4));
      m.scale.set(0.79 + 0.21 * r, 0.58 + 0.42 * r, 0.79 + 0.21 * r);
      m.material.opacity = a.guard > D.brace - D.perfect ? 0.967 : 0.441;
    });
  }
  function deflect(v, p) {
    const c = p.strong ? gold : cyan;
    v.text.push({
      x: p.x,
      z: p.z,
      t: 0,
      side: 0,
      s: p.strong ? "完美架反" : "架挡",
      c: p.strong ? "#ffdc75" : "#72e5ff",
      title: true,
    });
    v.pulse(p, c, p.strong ? 2.49 : 1.52);
    if (p.strong && v.feedback) v.hold = Math.max(v.hold, v.feedback === 2 ? 0.091 : 0.062);
  }
  function thrust(v, p) {
    const arc = new Strokes(),
      base = new Strokes();
    for (const d of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        arc.band(
          32,
          [
            [-0.29, 0x238edf, 0],
            [-0.11, cyan, 0.31],
            [-0.038, cyan, 0.878],
            [0, 0xffffff, 0.965],
            [0.019, cyan, 0.55],
            [0.097, 0x5abbff, 0],
          ],
          (u, w) => {
            const h = Math.sin(u * pi);
            return [
              d * (0.066 + (p.r * (0.98 - i * 0.303) + w) * h ** 0.72),
              1.12 + (0.29 + u * 0.37) * Math.sin(u * 4.23 + i * 2.24) * h + d * w,
              (0.361 + u * (p.length - 0.32)) * (1 - i * 0.051),
            ];
          },
        );
      }
      base.band(
        18,
        [
          [-0.412, 0x5aabff, 0],
          [-0.098, 0x5aabff, 0.167],
          [-0.024, cyan, 0.81],
          [0, 0xfffeda, 0.893],
          [0.078, cyan, 0],
        ],
        (u, w) => [d * (0.169 + w + 0.714 * p.r * Math.sin(pi * u)), 0, p.length * u],
      );
    }
    arc.ribbon(
      [
        [0, 1.12, 0.47, 0.021],
        [0, 1.18, p.length * 0.285, 0.31],
        [0, 1.2, p.length * 0.83, 0.112],
        [0, 1.21, p.length, 0.023],
      ],
      0xf7feff,
      0.924,
    );
    show(v, arc, p.x, 0, p.z, 0.412, (m, u) => {
      m.rotation.y = p.angle;
      m.scale.z = 0.45 + 0.55 * ease(Math.min(1, u * 3.6));
      m.scale.x = 0.26 + ease(u) * 0.84;
      m.material.opacity = 1 - u ** 1.32;
    });
    show(v, base, p.x, 0.091, p.z, 0.7, (m, u) => {
      m.rotation.y = p.angle;
      m.material.opacity = (1 - u) ** 1.6;
      m.scale.x = 0.93 + u * 0.49;
    });
  }
  function cyclone(v, p, second = false, light = false) {
    const s = new Strokes(),
      n = light ? 1 : 2,
      d = second ? -1 : 1;
    const hot = second ? 0xffdfaa : gold;
    for (let j = 0; j < n; j++) {
      const a = (p.angle || 0) + j * pi;
      s.band(
        63,
        [
          [-1.372, 0xe84411, 0],
          [-0.613, 0xff5219, 0.114],
          [-0.176, hot, 0.496],
          [-0.03, 0xffeda7, 0.94],
          [0, 0xfffbea, 0.914],
          [0.078, hot, 0.817],
          [0.257, ember, 0],
        ],
        (u, w) => {
          const k = Math.sin(u * pi),
            turn = a + u * (light ? tau : 4.27) * d;
          return polar(
            turn,
            p.r * (1 - 0.36 * (1 - u) ** 2) + w * k,
            k * 0.36 - 0.518 * (u - 0.5) + w * (0.169 - u * 0.28),
          );
        },
      );
      for (let i = 0; i < 4; i++) {
        const path = [];
        for (let l = 0; l <= 23; l++) {
          const u = l / 23,
            k = Math.sin(pi * u),
            turn = a + (u * 2.2 + 1.269 - 0.427 * i) * d;
          path.push([
            ...polar(turn, p.r * (0.764 + i * 0.053) - 0.488 * (1 - u) ** 2, 0.098 * i + 0.57 * (0.53 - u)),
            0.054 * k,
          ]);
        }
        s.ribbon(path, i % 2 ? hot : pearl, 0.82);
      }
    }
    show(v, s, p.x, second ? 0.446 : 0.878, p.z, light ? 0.29 : 0.421, (m, u) => {
      m.rotation.y = (ease(u) * 4.699 - 1.4) * d;
      const k = 0.641 + 0.473 * ease(u);
      m.scale.set(k, 1, k);
      m.material.opacity = (1 - u ** 1.5) * (light ? 0.611 : 1);
    });
    if (!light) v.pulse(p, second ? gold : ember, p.r);
  }
  function hammer(v, p) {
    const floor = new Strokes(),
      tail = new Strokes();
    for (let j = 0; j < 13; j++) {
      const a = (j * tau) / 13,
        k = j % 2 ? 0.791 : 0.992,
        path = [];
      for (let i = 0; i <= 8; i++) {
        const r = i / 8,
          pt = polar(a + Math.sin(6.27 * j + 3.57 * i) * 0.119, p.r * r * k);
        path.push([...pt, 0.307 * (1 - r) + 0.021]);
        if (i > 2 && i % 3 === 0) {
          floor.ribbon(
            [
              [...pt, 0.081],
              [...polar(a + 0.224, p.r * (r + 0.124) * k), 0.053],
              [...polar(a + 0.32, p.r * (r + 0.23) * k), 0.003],
            ],
            gold,
            0.916,
          );
        }
      }
      floor.ribbon(path, j % 3 ? ember : gold, 1);
      const rise = 0.73 + 1.74 * (0.52 + Math.cos(7.4 * j) * 0.49);
      tail.ribbon(
        [
          [...polar(a, 0.091), 0.312],
          [...polar(a, 0.75, rise * 0.44), 0.154],
          [...polar(a, 1.45, rise), 0.005],
        ],
        j % 2 ? gold : ember,
      );
    }
    floor.ring(p.r, thin(ember, 2.36));
    show(v, floor, p.x, 0.114, p.z, 0.924, (m, u) => {
      const k = 0.423 + 0.58 * ease(Math.min(1, u * 4.2));
      m.scale.set(k, 1, k);
      m.material.opacity = (1 - u * u) * 0.937;
    });
    show(v, tail, p.x, 0.14, p.z, 0.462, (m, u) => {
      m.scale.setScalar(0.17 + 1.25 * ease(u));
      m.material.opacity = (1 - u) ** 2;
    });
    v.sparks(p, gold, 42);
    v.pulse(p, ember, p.r);
  }
  function warArt(v, p) {
    if (!p.id) thrust(v, p);
    else if (p.id === 1) cyclone(v, p);
    else if (p.id === 2) hammer(v, p);
    if (p.charge >= 0.999)
      v.text.push({
        x: v.game.h.x,
        z: v.game.h.z,
        t: 0,
        side: 0,
        title: true,
        c: D.forms[p.id].color,
        s: D.forms[p.id].name,
      });
  }
  function zone(v, p) {
    // Four embers share one footprint and a single timer on screen.
    const cold = p.kind === "iceEcho";
    if (p.kind === "embers" && p.delay < 2) return;
    const s = new Strokes(),
      c = cold ? cyan : ember;
    wheel(s, c, cold ? 6 : 9, true);
    if (!cold) {
      for (let i = 0; i < 49; i++) {
        const a = i * 2.4,
          r = 0.148 + (i % 13) * 0.059;
        s.triangle(
          polar(a, r),
          polar(a + 0.079, r + 0.066),
          polar(a - 0.081, r + 0.001, 0.062 + 0.234 * (i % 5)),
          i % 2 ? gold : ember,
          0.41,
        );
      }
    }
    const life = p.delay;
    show(v, s, p.x, 0.073, p.z, life + 0.09, (m, u) => {
      const at = p.follow || p;
      m.visible = p.delay > 0;
      m.position.set(at.x, 0.073, at.z);
      m.scale.set(p.r, 1, p.r);
      m.rotation.y = u * 0.66;
      m.material.opacity = 0.33 + 0.236 * Math.sin(1.47 + life * 12.57 * u);
    });
    if (p.kind === "stars") {
      const comet = new Strokes();
      comet.ribbon(
        [
          [0, 0, 0, 0.27],
          [0.4, 1.18, -0.09, 0.396],
          [1.05, 3.12, -0.13, 0.046],
        ],
        gold,
      );
      show(v, comet, p.x, 0.07, p.z, life, (m) => {
        const h = (p.delay / life) * 6.32;
        m.position.set(p.x + h * 0.37, h, p.z - h * 0.064);
      });
    }
  }
  function seal(v, p) {
    const s = new Strokes(),
      electric = 0xb38eff;
    s.ribbon(
      [
        [-0.12, 0.41, 0, 0.074],
        [0.22, 0.054, 0, 0.077],
        [-0.23, -0.006, 0, 0.073],
        [0.081, -0.496, 0, 0.045],
      ],
      electric,
    );
    for (const side of [-1, 1]) {
      s.ribbon(
        [
          [0, 0.61, 0, 0.021],
          [side * 0.386, 0, 0, 0.086],
          [0, -0.61, 0, 0.021],
        ],
        electric,
      );
    }
    const marker = {};
    p.resonance = marker;
    show(v, s, p.x, 1, p.z, 4.2, (m, u) => {
      m.visible = p.mark > 0 && p.hp > 0 && p.resonance === marker;
      m.position.set(p.x, (p.kind === 2 ? 3.31 : 2.36) + 0.1 * Math.sin(u * 28), p.z + 0.29);
      m.rotation.x = -0.454;
      m.material.opacity = 0.823 + 0.12 * Math.cos(u * 19);
    });
  }
  function rime(v, h) {
    const s = new Strokes(),
      a = v.game.art;
    for (let i = 0; i < 6; i++) {
      const angle = (i * tau) / 6;
      const x = polar(angle, 0.91, 1.53),
        l = polar(angle - 0.167, 0.92, 0.964),
        r = polar(angle + 0.167, 0.92, 0.964),
        low = polar(angle, 0.86, 0.567);
      s.triangle(l, x, low, cyan, 0.22);
      s.triangle(r, x, low, 0x99ebff, 0.69);
      s.ribbon(
        [
          [...low, 0.03],
          [...r, 0.064],
          [...x, 0.036],
        ],
        cyan,
      );
    }
    const generation = (v.rime = (v.rime || 0) + 1);
    show(v, s, h.x, 0.07, h.z, 6.19, (m, u) => {
      m.visible = a.barrier > 0 && generation === v.rime;
      m.position.set(h.x, 0.132 * Math.sin(u * 28), h.z);
      m.rotation.y = u * tau;
      m.material.opacity = Math.min(1, a.ice * 2) * 0.701;
    });
  }
  // Twin blades leave separate warm and cold afterimages. A two-hand
  // thrust draws a spear of light *along* the path, instead of describing
  // a fictitious fan. Use animation time so hit stop freezes the light too.
  function technique(v, c) {
    const T = FrostTechniques,
      a = v.game.art,
      h = v.game.h;
    const twin = c.id === T.pair;
    for (const [i, p] of c.parts.entries()) {
      const lunge = p.mode === "couch",
        straight = lunge || p.mode === "jab";
      const tint = twin && p.hand > 0 ? cyan : gold,
        glow = tint === cyan ? 0x2374f0 : ember;
      const stroke = new Strokes(),
        rows = v.quality === "fast" ? 22 : 36;
      const silk = straight
        ? [
            [-1, glow, 0],
            [-0.53, tint, 0.21],
            [-0.446, pearl, 0.72],
            [-0.351, tint, 0.17],
            [-0.084, tint, 0.725],
            [0, pearl, 1],
            [0.093, tint, 0.926],
            [0.311, glow, 0.35],
            [0.446, pearl, 0.673],
            [0.508, tint, 0.169],
            [1, glow, 0],
          ]
        : [
            [0.422, glow, 0],
            [0.687, glow, 0.171],
            [0.824, tint, 0.377],
            [0.897, tint, 0.918],
            [0.922, pearl, 1],
            [0.947, tint, 0.628],
            [0.973, glow, 0.101],
            [1, pearl, 0.946],
            [1.018, tint, 0.413],
            [1.078, glow, 0],
          ];
      stroke.band(rows, silk, () => [0, 0, 0]);
      const mesh = stroke.mesh();
      mesh.frustumCulled = false;
      mesh.visible = false;
      if (!twin && !c.special && (!c.wide || v.fitting) && v.hero?.userData.hilt) {
        steelTrace(v, c, mesh, rows, silk, p.wind - p.half, p.wind + p.half);
        continue;
      }
      if (twin && !c.special && (!c.wide || v.fitting) && v.hero?.userData.secondBlade) {
        steelTrace(v, c, mesh, rows, silk, p.wind - p.half, p.wind + p.half, p.hand);
        continue;
      }
      mesh.rotation.y = c.angle;
      const { position: pos, color: rgba } = mesh.geometry.attributes;
      const start = lunge ? 0.048 : p.wind - p.half,
        end = p.wind + p.half;
      const lag = lunge ? 0.173 : twin ? 0.117 : 0.143;
      v.timed(mesh, c.life + 0.214, () => {
        mesh.visible = (c.special ? a.assault : a.cut) === c && c.age >= start && c.age < end + lag;
        if (!mesh.visible) return;
        mesh.position.set(c.special ? c.x : h.x, 0, c.special ? c.z : h.z);
        const tip = Math.min(c.age, end),
          tail = Math.max(start, c.age - lag);
        const fading = Math.max(0, 1 - (c.age - tip) / lag);
        for (let j = 0; j <= rows; j++) {
          const t = j / rows,
            age = tail + (tip - tail) * t;
          const s = T.sample(c, i, age);
          const head = lunge
            ? Math.min(c.length, 1.231 + 2.719 * T.extend(age) + T.advance(c, age))
            : 1.561 + 2.849 * (s.phase * 0.5 + 0.5);
          const ring = Math.sin(pi * t);
          const fade =
            fading *
            (0.153 + 0.847 * t) *
            Math.min(1, 6 * t) *
            (straight ? 1 : 1 - 0.681 * Math.abs(s.phase) ** 5);
          const reach = p.reach / (c.blade + (twin ? 0.829 : 0.679));
          for (let k = 0; k < silk.length; k++) {
            const n = j * silk.length + k,
              [radius, , alpha] = silk[k];
            if (straight) {
              const w = radius * (lunge ? 0.784 : 0.521) * Math.sqrt(ring);
              const spin = t * 1.841 + age * 18;
              const x = s.x * (lunge ? 0.535 : 0.681) + w * Math.cos(spin);
              pos.setXYZ(n, x, s.y + w * Math.sin(spin), head);
            } else {
              const r = radius * (1 + (reach - 1) * Math.min(1, Math.max(0, (radius - 0.53) / 0.47)));
              const ripple = radius > 0.963 ? 0.049 * Math.sin(s.phase * 13.8 + p.hand * 1.97) : 0;
              pos.setXYZ(n, s.x * r, Math.max(0.081, 1.29 + (s.y - 1.29) * r + ripple), s.z * r);
            }
            rgba.setW(n, alpha * fade);
          }
        }
        pos.needsUpdate = rgba.needsUpdate = true;
      });
    }
  }
  function tipSpark(v, p) {
    const cut = v.game.art?.cut;
    const measured = Art.staffwork.spark(cut, p);
    // A regular contact already ejects ballistic sparks. Keep the short
    // edge glint on the same triangle, fanning out of the armour.
    if (!measured && cut?.id === FrostTechniques.pole && !cut.wide && !cut.special) return;
    const { x, y, z } = measured?.world ?? { x: p.x, y: 1.13, z: p.z };
    const n = measured?.surface;
    const s = new Strokes();
    for (let i = 0; i < 7; i++) {
      const turn = (tau * i) / 7;
      const r = 0.49 + 0.432 * (i % 2);
      s.ribbon(
        [
          [0, 0, measured ? 0 : -0.261, 0.066],
          [0.116 * Math.cos(turn), 0.137 * Math.sin(turn), 0.193, 0.121],
          [r * Math.cos(turn), r * Math.sin(turn), i % 2 ? 0.652 : 1.293, 0.001],
        ],
        gold,
        0.881,
      );
    }
    const flash = show(v, s, x, y, z, measured ? 0.158 : 0.223, (m, u) => {
      m.scale.setScalar((measured ? 0.541 : 1) * (0.191 + 0.977 * ease(u)));
      m.material.opacity = (1 - u) ** 1.57;
    });
    if (n) flash.rotation.set(-Math.asin(Math.max(-1, Math.min(1, n.y))), Math.atan2(n.x, n.z), 0, "YXZ");
    else {
      flash.rotation.y = p.angle;
      v.sparks(p, gold, 7);
    }
  }
  // Keep the wake on the posed steel even where a close parry or
  // shoulder strike changes its arc. Store world positions so running
  // cannot drag the old trail forward with the next step.
  function steelTrace(v, cut, mesh, rows, profile, start, end, hand = 0) {
    const { T } = Art;
    const { position, color } = mesh.geometry.attributes;
    const history = [];
    const pole = cut.id === FrostTechniques.pole;
    const contact = hand || pole ? null : Art.longarms.edgePoint(new T.Vector3(), cut);
    const section = (mark = null) =>
      profile.map(([length]) => {
        if (pole)
          return Art.staffwork.trail(
            mark,
            (length - profile[0][0]) / (profile.at(-1)[0] - profile[0][0]),
            new T.Vector3(),
          );
        const t = length / profile.at(-1)[0];
        return hand ? Art.sabers.edge(t, new T.Vector3()) : contact.clone().multiplyScalar(t);
      });
    const curves = new Map();
    const root = new T.Vector3(),
      offset = new T.Vector3(),
      orientation = new T.Quaternion();
    function record(t) {
      if (history.length && history[history.length - 1].t >= t) return;
      const hilt = hand > 0 ? v.hero?.userData.secondBlade : v.hero?.userData.hilt;
      if (!hilt) return;
      hilt.updateWorldMatrix(true, false);
      const point =
        history.length >= 32
          ? history.shift()
          : { origin: new T.Vector3(), rotation: new T.Quaternion(), t: 0 };
      const mark = pole ? Art.staffwork.active(cut) : null;
      if (!curves.has(mark)) curves.set(mark, section(mark));
      point.band = curves.get(mark);
      // When a turning target changes the striking end, the old samples
      // still describe valid poses. Trace the newly exposed metal along
      // those poses instead of drawing a chord through both hands.
      if (pole && history.at(-1)?.band !== point.band) for (const prior of history) prior.band = point.band;
      point.t = t;
      point.origin.setFromMatrixPosition(hilt.matrixWorld);
      point.rotation.setFromRotationMatrix(hilt.matrixWorld);
      history.push(point);
    }
    record(0);
    const lag = Math.min(pole ? 0.081 : hand ? 0.074 : 0.104, cut.life - end);
    v.timed(mesh, cut.life + 0.122, () => {
      mesh.visible = false;
      if (v.game.art.cut !== cut || cut.age >= end + lag) return;
      record(Math.min(cut.age, end));
      if (history.length < 2 || cut.age < start) return;
      mesh.visible = true;
      const tip = Math.min(cut.age, end),
        tail = Math.max(start, history[0].t, cut.age - lag);
      const fading = 1 - (cut.age - tip) / lag;
      let index = 1;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          age = tail + (tip - tail) * t;
        while (index < history.length - 1 && history[index].t < age) index++;
        const a = history[index - 1],
          b = history[index];
        const u = Math.max(0, Math.min(1, (age - a.t) / (b.t - a.t)));
        root.lerpVectors(a.origin, b.origin, u);
        orientation.slerpQuaternions(a.rotation, b.rotation, u);
        const fade = fading * (0.066 + 0.934 * t) * Math.min(1, t * 6) * Math.min(1, (age - start) * 47);
        for (let k = 0; k < profile.length; k++) {
          const id = j * profile.length + k;
          offset.lerpVectors(a.band[k], b.band[k], u).applyQuaternion(orientation).add(root);
          position.setXYZ(id, offset.x, Math.max(0.044, offset.y), offset.z);
          color.setW(id, profile[k][2] * fade * (hand ? 0.817 : 1));
        }
      }
      position.needsUpdate = color.needsUpdate = true;
    });
  }
  function slash(v, cut) {
    const h = v.game.h;
    const sweep = new Strokes();
    const width = cut.overhead ? 0.19 : 0.131;
    const color = cut.id === 2 ? 0xff8f24 : cut.id === 1 ? 0xffb633 : 0xffdc82;
    const rows = v.quality === "fast" ? 22 : 36;
    const silk = [
      [0.43, ember, 0],
      [0.694, ember, 0.091],
      [0.847, color, 0.226],
      [0.972, color, 0.68],
      [1, pearl, 1],
      [1.019, color, 0.79],
      [1.052, ember, 0.312],
      [1.156, ember, 0.03],
      [1.19, color, 0.287],
      [1.202, pearl, 0.572],
      [1.211, color, 0.57],
      [1.255, ember, 0.068],
      [1.329, ember, 0],
    ];
    sweep.band(rows, silk, () => [0, 0, 0]);
    const mesh = sweep.mesh();
    mesh.frustumCulled = false;
    if (cut.id <= 2 && (!cut.wide || v.fitting) && v.hero?.userData.hilt) {
      return steelTrace(v, cut, mesh, rows, silk, cut.wind - cut.half, cut.wind + cut.half);
    }
    mesh.rotation.y = cut.angle;
    const { position: pos, color: rgba } = mesh.geometry.attributes;
    const start = cut.wind - cut.half,
      end = cut.wind + cut.half,
      lag = Math.min(cut.life - end, width);
    v.timed(mesh, cut.life + 0.122, () => {
      mesh.visible = v.game.art.cut === cut && cut.age >= start && cut.age < end + lag;
      if (!mesh.visible) return;
      mesh.position.set(h.x, 0, h.z);
      const tip = Math.min(cut.age, end),
        tail = Math.max(start, cut.age - lag);
      const fading = Math.max(0, 1 - (cut.age - tip) / lag);
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          age = tail + (tip - tail) * t;
        const { x, y, z, phase } = FrostMelee.sample(cut, age, Art.longarms.stops.get(cut));
        const fade = (1 - 0.841 * Math.abs(phase) ** 5) * fading * (0.07 + 0.93 * t) * Math.min(t * 6, 1);
        for (let k = 0; k < silk.length; k++) {
          const i = j * silk.length + k;
          const [radius, , alpha] = silk[k];
          const r = radius + (cut.wide && radius > 1.18 ? 0.157 : 0);
          const wave = radius > 1.17 ? 0.022 * Math.sin(phase * 15 + cut.id) : 0;
          pos.setXYZ(i, x * r, Math.max(0.086, 1.262 + (y - 1.262) * r + wave), z * r);
          rgba.setW(i, alpha * fade);
        }
      }
      pos.needsUpdate = rgba.needsUpdate = true;
    });
  }
  function trace(v,p) {
    return p.parts ? technique(v,p) : slash(v,p);
  }
  function event(v, type, p) {
    switch (type) {
      case "technique":
        return technique(v, p);
      case "halberdTip":
        return tipSpark(v, p);
      case "backswing":
        if (p.crossing) return;
        if (p.id <= 2 || FrostTechniques.uses(p.id)) FrostFX.surface.windup(v, p);
        return trace(v, p);
      case "drawSteel":
        return wind(v, p);
      case "guard":
        return guard(v);
      case "deflect":
        return deflect(v, p);
      case "warArt":
        return warArt(v, p);
      case "sweep":
        return cyclone(v, p, false, true);
      case "echoZone":
        return zone(v, p);
      case "chargeMark":
        return seal(v, p);
      case "rime":
        return rime(v, p);
      case "reprise": {
        if (p.kind === "returnCut") return cyclone(v, p, true);
        const c = p.kind === "iceEcho" ? cyan : gold;
        v.pulse(p, c, p.r);
        v.sparks(p, c, p.kind === "embers" ? 7 : 18);
        if (p.kind === "stars") FrostFX.eruption(v, p, false);
        break;
      }
    }
  }
  return { event, trace };
})();
