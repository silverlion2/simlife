"use strict";
// Defenders and attackers share one flight model. Flight trails sample
// its parabola backwards and the warning rings follow its actual clock.
FrostFX.barrage = (() => {
  const { T, Form, tau, pi, lit, alloy, release } = Art,
    W = FrostBastion,
    { Strokes } = FrostFX;
  const fire = [0xffb74a, 0x4ecbfa, 0xff4a0b, 0x4bffa5, 0xc647ff];
  const core = [0xffffbe, 0xcdffff, 0xffde61, 0xd7ffb1, 0xffccff];
  const direction = new T.Vector3(),
    right = new T.Vector3(),
    forward = new T.Vector3(0, 0, 1),
    eye = new T.Vector3(),
    tip = new T.Vector3();
  const polar = (a, r, h = 0.015) => [Math.sin(a) * r, h, Math.cos(a) * r];
  const shape = (r, c) => [
    [-r * 0.58, c, 0],
    [-r * 0.078, c, 0.73],
    [0, 0xffd586, 0.99],
    [r * 0.035, c, 0.96],
    [r * 0.103, c, 0],
  ];
  function ram(a) {
    const f = new Strokes(),
      r = 2.37,
      d = a.move;
    const p = shape(r, 0xff3226);
    f.ring(r, p, pi / 2, pi);
    f.band(36, p, (k, w) => [Math.sin(pi * (k - 0.5)) * (r + w), 0, d + Math.cos(pi * (k - 0.5)) * (r + w)]);
    for (const s of [-1, 1]) {
      f.band(2, p, (k, w) => [s * (r + w), 0, k * d]);
      for (let i = 0; i < 4; i++) {
        const z = (d * (i + 0.12)) / 4;
        f.triangle(
          [0.928 * s, 0.02, z - 0.362],
          [0.379 * s, 0.02, z - 0.384],
          [0, 0.02, z + 0.319],
          0xff8d42,
          0.704,
        );
      }
    }
    return f.mesh();
  }
  function sector(a) {
    const f = new Strokes(),
      r = a.range;
    f.ring(
      r,
      [
        [-r, 0xf23114, 0.101],
        [-r * 0.46, 0xe33719, 0.264],
        [-0.131, 0xff3809, 0.448],
        [-0.048, 0xff4523, 0.958],
        [0, 0xffdaa1, 0.959],
        [0.089, 0xff4e31, 0],
      ],
      -a.arc,
      2 * a.arc,
    );
    for (const s of [-1, 1]) {
      f.band(
        2,
        [
          [-0.067, 0xff4a25, 0],
          [0, 0xff935a, 0.94],
          [0.088, 0xff2f12, 0],
        ],
        (k, w) => [
          s * Math.sin(a.arc) * k * r + w * Math.cos(a.arc),
          0.016,
          Math.cos(a.arc) * k * r - s * w * Math.sin(a.arc),
        ],
      );
      f.ring(
        0.675 * r,
        [
          [-0.085, 0xff5428, 0],
          [0, 0xffa23f, 0.56],
          [0.042, 0xff5428, 0],
        ],
        a.arc * s - (s < 0 ? 0 : 0.682),
        0.682,
      );
    }
    return f.mesh();
  }
  function approaching(r, clock) {
    const f = new Strokes(),
      ticks = new Strokes();
    f.ring(r, [
      [-r, 0xff0044, 0.114],
      [-0.41 * r, 0xff234d, 0.194],
      [-0.104 * r, 0xff1143, 0.613],
      [-0.014 * r, 0xff654e, 0.94],
      [0.01 * r, 0xffebb4, 0.939],
      [0.064 * r, 0xfb2a3f, 0],
    ]);
    for (let j = 0; j < 8; j++) {
      const a = (j * pi) / 4;
      f.triangle(
        polar(a - 0.078, r * 0.98),
        polar(a + 0.078, r * 0.98),
        polar(a, r * (j % 2 ? 0.847 : 0.731)),
        0xffddaa,
        0.947,
      );
      ticks.ring(
        r,
        [
          [-0.081, 0xff227d, 0],
          [0, 0xffe0bf, 0.984],
          [0.097, 0xff337a, 0],
        ],
        a + 0.059,
        pi / 4 - 0.118,
      );
    }
    const fixed = f.mesh(),
      contracting = ticks.mesh();
    fixed.add(contracting);
    fixed.userData.advance = () => {
      const u = clock.left / clock.life;
      const parry = clock.left <= 0.18;
      contracting.rotation.y = 2.38 * u;
      contracting.scale.setScalar(0.115 + 0.849 * u);
      fixed.material.color.set(parry ? 0xfff4c4 : 0xffffff);
      fixed.material.opacity = 0.634 + 0.182 * Math.cos(clock.left * 26) + (parry ? 0.185 : 0);
    };
    return fixed;
  }
  function warning(g, e, a) {
    const alarm = new T.Group();
    if (a.kind === 0 || a.kind === 2) {
      const o = a.kind === 0 ? sector(a) : ram(a);
      alarm.add(o);
      alarm.userData.advance = () => {
        o.position.set(a.kind === 0 ? e.x : a.fromX, 0.132, a.kind === 0 ? e.z : a.fromZ);
        o.rotation.y = a.angle;
        o.material.opacity = 0.829 + 0.164 * Math.cos(a.t * 27);
      };
    } else {
      const sights = [];
      const targets = a.kind === 3 ? [...g.siege.gates.filter((q) => q.hp), g.h] : [a];
      for (const dest of targets) {
        const f = new Strokes();
        for (let j = 0; j < 4; j++) {
          const angle = (j * pi) / 2;
          f.ring(
            1.162,
            [
              [-0.063, fire[4], 0],
              [0, 0xf586ff, 0.93],
              [0.082, fire[4], 0],
            ],
            angle + 0.07,
            1.238,
          );
          f.triangle(
            polar(angle, 1.622),
            polar(angle - 0.118, 1.273),
            polar(angle + 0.118, 1.273),
            0xff889d,
            0.969,
          );
        }
        const o = f.mesh();
        sights.push([o, dest]);
        alarm.add(o);
      }
      alarm.userData.advance = () => {
        for (const [o, dest] of sights) {
          o.position.set(dest.x, 0.177, dest.z);
          o.rotation.y = 1.821 * a.t;
          o.scale.setScalar(0.943 + (0.791 * a.t) / a.max);
        }
      };
    }
    return alarm;
  }
  // Each launch captures the actual mouth of the weapon once, just before
  // recoil. Never move the launch point when a turret targets another unit.
  const muzzles = new WeakMap();
  function shot(p) {
    const group = new T.Group(),
      f = new Form(),
      k = p.kind,
      c = fire[k],
      hi = core[k];
    const size = [0.081, 0.13, 0.219, 0.143, 0.235][k];
    if (k === 0) {
      f.rod(lit(hi), 0, 0, -0.397, 0.087, 0.901, 0.079, pi / 2);
      f.tip(alloy(0xb8c7cd), 0, 0, 0.137, 0.244, 0.336, 0.182, pi / 2);
      f.rod(lit(c), 0, 0, -0.047, 0.188, 0.11, 0.188, pi / 2);
    } else {
      if (k === 2 || k === 4) {
        f.orb(alloy(0x382637), 0, 0, 0, 2 * size, 2 * size, 2 * size);
        for (let i = 0; i < 3; i++)
          f.hoop(lit(i ? c : hi), 0, 0, 0, size, 0.029, (i * pi) / 3, i * 0.826, 0, 13);
      } else {
        f.rock(lit(hi), 0, 0, 0, size * 2, size * 2, size * 3.56);
        for (let i = 0; i < 6; i++)
          f.rock(
            lit(c),
            Math.sin((i * tau) / 6) * size,
            Math.cos((i * tau) / 6) * size,
            -0.096,
            0.087,
            0.083,
            0.37,
          );
      }
      f.glow(0, 0, 0, c, size * 7.67, 0.887);
    }
    const orb = f.bake(),
      row = new Strokes(),
      parts = 16;
    const profile = [
      [-1, c, 0],
      [-0.23, c, 0.65],
      [0, hi, 0.97],
      [0.23, c, 0.65],
      [1, c, 0],
    ];
    row.band(parts, profile, () => [0, 0, 0]);
    const mesh = row.mesh(),
      pos = mesh.geometry.getAttribute("position");
    pos.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh, orb);
    const marker = k === 4 ? approaching(2.28, p) : null;
    if (marker) group.add(marker);
    const { x: sx, y: sy, z: sz } = muzzles.get(p) || { x: p.sx, y: p.sy, z: p.sz };
    const dt = Math.min(0.37, p.life * 0.73);
    group.userData.advance = (view) => {
      if (marker) {
        marker.userData.advance();
        marker.position.set(p.tx, 0.159, p.tz);
      }
      const phase = 1 - p.left / p.life,
        dx = p.tx - sx,
        dz = p.tz - sz;
      view.camera.getWorldDirection(eye);
      for (let j = 0; j <= parts; j++) {
        const q = j / parts;
        const u = phase - Math.min(phase, dt / p.life) * (1 - q);
        direction.set(dx, p.end - sy + 4 * (1 - 2 * u) * W.lift[k], dz).normalize();
        right
          .crossVectors(direction, eye)
          .normalize()
          .multiplyScalar(size * (0.11 + 1.861 * q));
        const x = sx + dx * u,
          z = sz + dz * u,
          y = sy + (p.end - sy) * u + 4 * u * (1 - u) * W.lift[k];
        if (j === parts) orb.position.set(x, y, z);
        for (let m = 0; m < profile.length; m++) {
          const w = profile[m][0];
          pos.setXYZ(j * profile.length + m, x + right.x * w, y + right.y * w, z + right.z * w);
        }
      }
      pos.needsUpdate = true;
      orb.quaternion.setFromUnitVectors(forward, direction);
      orb.rotateZ(phase * (k === 0 ? 1 : 7.99));
    };
    return group;
  }
  function step(view) {
    const g = view.game,
      alive = new Set(),
      saved = view.barrage;
    function use(key, make) {
      let o = saved.get(key);
      if (!o) {
        o = make();
        saved.set(key, o);
        view.scene.add(o);
      }
      alive.add(key);
      o.userData.advance(view);
    }
    if (!g.result) {
      for (const p of g.siege.flights) use(p, () => shot(p));
      for (const e of g.enemies) if (e.aim) use(e.aim, () => warning(g, e, e.aim));
    }
    for (const [key, old] of saved)
      if (!alive.has(key)) {
        release(old);
        saved.delete(key);
      }
  }
  function blaze(view, x, y, z, id, r, flash = false) {
    const c = fire[id],
      hi = core[id],
      rand = Art.random((997 + Math.abs(357 * x + 13 * z)) | 0),
      f = new Strokes();
    const n = flash ? 8 : 13;
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      const len = 0.419 + rand() * 0.485,
        h = 0.169 + rand() * (flash ? 0.72 : 0.488);
      f.triangle(
        polar(a - 0.23, 0.112, 0.063),
        polar(a + 0.23, 0.118, 0.112),
        polar(a, len, h),
        i % 2 ? c : hi,
        0.928,
      );
      f.ribbon(
        [
          polar(a, 0.141, 0.016).concat(0.071),
          polar(a, 0.329, h * 0.681).concat(0.127),
          polar(a, len, h).concat(0.009),
        ],
        c,
        0.735,
      );
    }
    if (!flash)
      f.ring(0.975, [
        [-0.284, c, 0],
        [-0.038, c, 0.797],
        [0, hi, 0.83],
        [0.037, c, 0],
      ]);
    const ring = f.mesh(),
      light = Art.halo(c, flash ? 1.337 : 1.157, 0.957);
    light.position.y = 0.102;
    ring.add(light);
    ring.position.set(x, y, z);
    view.timed(ring, flash ? 0.254 : 0.504, (u) => {
      const scale = r * (0.11 + 0.915 * (1 - (1 - u) ** 3));
      ring.scale.set(scale, scale * (1 - u * 0.49), scale);
      ring.rotation.y = 0.291 * u;
      ring.material.opacity = (1 - u * u) ** 2;
      light.material.opacity = (1 - u) ** 2;
    });
  }
  function event(view, type, p) {
    if (type === "launchGate") {
      const hostile = p.kind === 4,
        k = p.kind,
        size = [0.471, 0.861, 1.179, 0.75, 0.88][k];
      tip.set(p.sx, p.sy, p.sz);
      if (hostile) {
        const guns = view.units.get(p.owner)?.userData.muzzles;
        if (guns?.length) {
          const site = guns[Math.max(0, Math.min(guns.length - 1, p.target.id + 1 || 0))];
          site.getWorldPosition(tip);
        }
      } else view.monuments?.userData.muzzle?.(p.owner, tip);
      muzzles.set(p, tip.clone());
      blaze(view, tip.x, tip.y, tip.z, k, size, true);
    } else if (type === "landGate") {
      blaze(
        view,
        p.x,
        p.y,
        p.z,
        p.kind,
        p.kind === 4 ? 2.28 : p.kind === 3 ? 1.28 : W.engines[p.kind].area || 0.644,
      );
    } else if (type === "smashGate") {
      const { unit: e, aim: a } = p;
      if (a.kind === 2) {
        view.sparks(e, 0xe08b47, 38);
        blaze(view, e.x, 0.229, e.z, 2, 2.321);
      } else {
        const swipe = new Strokes();
        for (let j = 0; j < 3; j++) {
          const r = a.range * (0.676 + 0.148 * j);
          swipe.band(
            32,
            [
              [-0.171, 0xff2b13, 0],
              [-0.049, 0xff7737, 0.964],
              [0, 0xffdfb7, 0.972],
              [0.083, 0xff1d14, 0],
            ],
            (k, w) => polar((k * 2 - 1) * a.arc, r + w, 0.16 + 0.481 * k + 0.111 * j),
          );
        }
        const arc = swipe.mesh();
        arc.position.set(e.x, 0, e.z);
        view.timed(arc, 0.259, (u) => {
          arc.rotation.y = a.angle + (u - 0.5) * 0.286;
          arc.scale.setScalar(0.84 + 0.197 * Math.sin(pi * u));
          arc.material.opacity = (1 - u) ** 1.32;
        });
      }
    } else if (type === "hitGate" || type === "repairGate") {
      const { target: q, n } = p,
        heal = type === "repairGate",
        gone = !q.hp;
      view.pulse(q, heal ? 0x76ffad : 0xff3e1c, gone ? 2.87 : 1.38);
      if (!heal) view.sparks(q, 0xff8a29, gone ? 52 : 13);
      if (gone || !view.pc?.numbers)
        view.text.push({
          x: q.x,
          z: q.z,
          t: 0,
          side: 0,
          s: gone ? W.names[q.id] + "破损" : (heal ? "修复 +" : "闸门 −") + n,
          c: heal ? "#a4ffb1" : "#ff926b",
          title: gone,
        });
    } else if (type === "rallyGate") {
      for (const q of p) if (q.hp) blaze(view, q.x, 0.17, q.z, 3, 2.323);
    } else if (type === "checkGate" || type === "lureGate") {
      if (type === "checkGate") view.pulse(p, 0xffff99, 1.73);
      view.text.push({
        x: p.x,
        z: p.z - 0.95,
        t: 0,
        side: 0,
        s: type === "checkGate" ? "打断" : "引敌",
        c: type === "checkGate" ? "#ffec8c" : "#86fcff",
        title: true,
      });
    }
  }
  function labels(view, label) {
    const g = view.game,
      s = g.siege,
      c = view.ctx;
    if (g.result) return;
    if (!view.chase)
      for (const q of s.gates) {
        const [x, y] = view.project({ x: q.x, z: q.z + 1.197 }, 0.062);
        if (y > view.h - 8) continue;
        const w = Frost.clamp(view.h * 0.073, 48, 82);
        if (q.hp === 0) {
          label("已失守", x, y, "#ff885f", 12);
          continue;
        }
        const tint =
          q.flash > 0 ? "#ff5a3e" : q.mend > 0 ? "#d7ffb9" : q.hp < q.max * 0.35 ? "#ff9b4e" : "#61e9ab";
        c.fillStyle = "#0e1318e8";
        c.fillRect(x - w / 2 - 2, y - 2, w + 4, 8);
        c.fillStyle = tint;
        c.fillRect(x - w / 2, y, (w * q.hp) / q.max, 4);
      }
    for (const e of g.enemies) {
      const [x, y] = view.project(e, e.kind === 2 ? 4.31 : e.kind === 1 ? 2.442 : 1.785);
      if (e.aim && e.kind !== 2) label(W.moves[e.aim.kind], x, y - 6, "#ffb697", 12);
      else if (e.lured > 0) label("追击", x, y - 6, "#7cf7ec", 12);
      else if (e.slow > 0 && e.kind !== 2) label("缓速", x, y - 6, "#91e8ff", 11);
    }
    // The ring is also visible to someone playing without floating numbers.
    for (const p of s.flights)
      if (p.kind === 4 && p.left <= 0.53) {
        const [x, y] = view.project({ x: p.tx, z: p.tz }, 0.361);
        const nearby = Math.hypot(p.tx - g.h.x, p.tz - g.h.z) <= 2.28;
        if (nearby)
          label(p.left <= 0.18 ? "格挡！" : "准备格挡", x, y - 8, p.left <= 0.18 ? "#fff8a6" : "#ffb4e6", 14);
      }
  }
  return { step, event, labels };
})();
