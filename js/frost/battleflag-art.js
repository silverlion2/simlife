"use strict";
// All telegraphs live on the actual arena floor. A single batch carries
// the compass ticks, knots and broken double rim on each discipline.
const FrostBattleflagArt = (() => {
  const { T, tau } = Art,
    { Strokes } = FrostFX;
  const F = FrostBattleflag;
  const { sin, cos, hypot, atan2, PI, min, max } = Math;
  const ink = [0xff6121, 0x42d5ff, 0xae65ff, 0xff3010];
  const light = [0xffdf75, 0xd8ffff, 0xf7dfff, 0xff9b47];
  const alpha = (x) => max(0, min(1, x));
  const pos = (a, d, y = 0) => [sin(a) * d, y, cos(a) * d];
  const rim = (i, w = 1) => [
    [-0.124 * w, ink[i], 0],
    [-0.026 * w, ink[i], 0.74],
    [-0.011 * w, light[i], 1],
    [0.014 * w, light[i], 0.96],
    [0.038 * w, ink[i], 0.56],
    [0.125 * w, ink[i], 0],
  ];
  function mesh(group, f, name, y = 0) {
    const obj = f.mesh();
    obj.name = name;
    obj.position.y = y;
    group.add(obj);
    return obj;
  }
  function crest(group, i, r) {
    const f = new Strokes(),
      n = i === 0 ? 9 : i === 2 ? 4 : 6;
    f.ring(r, rim(i));
    f.ring(0, [
      [0, ink[i], 0.13],
      [r * 0.53, ink[i], 0.038],
      [r * 0.94, ink[i], 0.12],
      [r, ink[i], 0.21],
    ]);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        span = tau / n,
        d = i === 3 ? 0.69 : 0.425;
      f.ring(r - 0.173, rim(i, 0.35), a + 0.047, span - 0.094);
      f.band(2, rim(i, 0.61), (p, w) =>
        pos(a + ((p - 0.5) * 0.44) / r, r - 0.096 - d * (1 - Math.abs(p * 2 - 1)) + w)
      );
      for (const k of [-1, 1]) {
        f.triangle(
          pos(a, r + 0.19),
          pos(a + (0.083 * k) / r, r + 0.011),
          pos(a, r - 0.133),
          light[i],
          0.82
        );
        if (i === 1) {
          f.band(1, rim(i, 0.31), (p, w) => pos(a + k * p * 0.109, r - 0.82 + p * 0.22 + w));
          f.band(1, rim(i, 0.28), (p, w) => pos(a + w / r, r - 1.31 + 0.89 * p));
        }
        if (i === 3)
          f.triangle(
            pos(a + 0.099 * k, r - 0.47),
            pos(a, r - 1.01),
            pos(a - 0.218 * k, r - 0.07),
            0xff3917,
            0.53
          );
      }
    }
    if (i === 3) {
      for (let j = 0; j < 16; j++) {
        const a = (j * tau) / 16;
        f.band(
          1,
          [
            [0, ink[3], 0.1],
            [0.123, ink[3], 0.46],
          ],
          (u, w) => pos(a + w, 0.25 + u * (r - 0.3))
        );
      }
    }
    return mesh(group, f, "Hunt compass", 0.074);
  }
  function filament(group, i, r) {
    const f = new Strokes();
    for (let j = 0; j < 51; j++) {
      const a = j * 2.39996,
        d = r * (0.84 + 0.14 * sin(j * 2)),
        w = 0.024 + 0.015 * sin(j * 9);
      const h = 0.11 + 0.24 * (sin(j * 3.6) + 1);
      const lerp = (t) => pos(a + 0.074 * t, d - 0.233 * t, 0.1 + h * t);
      f.triangle(pos(a - w, d, 0.08), pos(a + w, d, 0.08), lerp(0.66), ink[i], i === 0 ? 0.37 : 0.25);
      const p = lerp(1);
      f.triangle([p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], lerp(1.21), light[i], 0.85);
    }
    return mesh(group, f, "Drift");
  }
  // Local Z runs along the chain. Vary actual length each frame so the
  // glowing chord still meets a moving hero even in shoulder view.
  function cable(group, i, wide = 0) {
    const f = new Strokes();
    for (const side of wide ? [-1, 1] : [0]) {
      f.band(24, rim(i, wide ? 0.51 : 1.04), (u, w) => [
        wide ? side * wide + w : w + 0.095 * sin(u * 36.24) * sin(PI * u),
        wide ? 0.083 : 0.95 + 0.18 * sin(u * 55.61) * sin(PI * u),
        u,
      ]);
    }
    return mesh(group, f, wide ? "Wire width" : "Filament");
  }
  const connect = (obj, p, q) => {
    obj.position.set(p.x, 0, p.z);
    obj.rotation.y = atan2(q.x - p.x, q.z - p.z);
    obj.scale.z = max(0.001, hypot(p.x - q.x, p.z - q.z));
  };
  function mount(view) {
    const root = new T.Group(),
      m = view.game.moot,
      i = m.standard;
    root.name = "Field standard";
    const pole = FrostFlagstaffArt.banner(view.game.s, i),
      area = new T.Group();
    root.add(pole, area);
    const field = crest(area, i, i === 2 ? 0.94 : F.radius[i]);
    const mist = filament(area, i, i === 2 ? 0.96 : F.radius[i]);
    const wire = i === 2 ? cable(root, 2) : null;
    const limits = wire ? cable(root, 2, F.radius[2]) : null;
    const shadow = Art.shadow(1.07, 0.82, 0.66);
    area.add(shadow);
    const heat = m.hard ? crest(root, 3, 2.28) : null;
    let lapse;
    if (heat) {
      const f = new Strokes();
      f.ring(1, rim(3, 1.47));
      lapse = mesh(root, f, "Fissure", 0.12);
    }
    const shield = new Strokes();
    for (let i = 0; i < 4; i++) shield.ring(0.862, rim(1, 0.55), (i * PI) / 2 + 0.172, 1.227);
    const ward = mesh(root, shield, "Field ward", 0.084);
    const sight = new Strokes(),
      d = i === 2 ? 2.5 : F.radius[i];
    sight.ring(d, rim(i, 0.64));
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2;
      sight.ring(0.39, rim(i, 0.59), a + 0.26, 1.05);
      sight.triangle(pos(a, 0.077), pos(a - 0.23, 0.337), pos(a + 0.23, 0.337), light[i], 1);
    }
    const mark = mesh(root, sight, "Flag landing sight", 0.148),
      tether = cable(root, i);
    view.scene.add(root);
    const relay = F.trained(view.game.s) ? FrostFlagRelayArt.create(view, root) : null;
    view.battleflag = {
      root,
      pole,
      area,
      field,
      mist,
      wire,
      limits,
      heat,
      lapse,
      ward,
      mark,
      tether,
      relay,
    };
    update(view);
  }
  function update(view) {
    const r = view.battleflag,
      g = view.game,
      m = g.moot,
      f = m?.field;
    if (!r) return;
    r.root.visible = !!f && !g.result;
    if (r.relay) FrostFlagRelayArt.update(r.relay, view);
    if (!r.root.visible) return;
    const h = g.h,
      b = f.flag,
      i = m.standard,
      flow = view.feedback !== 0,
      t = flow ? f.age : 0;
    const aim = view.flagAim;
    r.mark.visible = r.tether.visible = !!(
      aim?.show &&
      aim.field === f &&
      aim.point &&
      (aim.wing ? aim.wing === b && F.liftOpen(g, b) : !b)
    );
    if (r.mark.visible) {
      r.mark.position.set(aim.point.x, 0.148, aim.point.z);
      r.mark.rotation.y = 0.31 * t;
      connect(r.tether, aim.point, aim.wing || h);
      r.mark.material.opacity = aim.wing && !aim.valid ? 0.22 : 1;
      r.tether.scale.y = 0.29;
      r.tether.material.opacity = 0.72;
    }
    r.ward.visible = f.shell > 0;
    if (r.ward.visible) {
      r.ward.position.set(h.x, 0.1, h.z);
      r.ward.rotation.y = 0.57 * t;
    }
    if (r.heat) {
      r.heat.visible = r.lapse.visible = !!f.flare;
      if (f.flare) {
        const a = f.flare,
          done = alpha(1 - a.t / 1.36);
        r.heat.position.set(a.x, 0.131, a.z);
        r.lapse.position.set(a.x, 0.135, a.z);
        r.lapse.scale.setScalar(0.21 + done * (a.r - 0.21));
        r.heat.material.opacity = 0.67 + 0.31 * done;
      }
    }
    if (r.wire) r.wire.visible = r.limits.visible = !!b && !b.flying;
    r.pole.visible = r.area.visible = !!b;
    if (!b) return;
    const w = b.wing;
    const moving = b.flying && !w ? alpha(b.age / b.flight) : 1;
    const age = w ? b.age - w.start - w.duration : b.age;
    const lift = sin(moving * PI),
      settle = b.flying ? 0 : sin(30 * age) * Math.exp(-14 * age);
    const x = b.a.x + (b.x - b.a.x) * moving,
      z = b.a.z + (b.z - b.a.z) * moving;
    const height = w && b.flying ? 1.08 * sin((PI * w.t) / w.duration) : (1 - moving) * 1.25 + lift * 1.39;
    r.pole.position.set(x, height + 0.025, z);
    r.pole.rotation.set(-lift * 0.49, 0.062, (w ? 0 : -0.064) + lift * 1.04 + settle * 0.1, "YXZ");
    r.pole.scale.setScalar(0.82 + 0.042 * settle);
    r.pole.userData.wind?.(t);
    const landing = w && b.flying ? w.to : b;
    r.area.position.set(landing.x, 0, landing.z);
    r.field.rotation.y = (i === 1 ? -0.103 : 0.126) * t;
    r.field.material.opacity = b.flying ? 0.29 : 0.8 + 0.14 * sin(t * 4.9);
    r.mist.visible = !b.flying && flow;
    r.mist.rotation.y = -0.271 * t;
    r.mist.scale.y = 0.98 + 0.25 * sin(6 * t);
    if (r.wire && !b.flying) {
      connect(r.wire, b, h);
      connect(r.limits, b, h);
      r.limits.material.opacity = 0.44;
      r.wire.material.opacity = 0.95 + 0.05 * sin(23 * t);
    }
  }
  function streak(f, p, q, i, width, turn, phase = 0, height = 0.8) {
    const samples = 13,
      points = [];
    const dx = q.x - p.x,
      dz = q.z - p.z,
      l = hypot(dx, dz) || 1;
    for (let j = 0; j <= samples; j++) {
      const u = j / samples,
        b = sin(PI * u);
      const n = turn * (sin(32 * u + phase) * 0.19 + sin(7 * u + phase) * 0.2) * b;
      points.push([
        dx * u - (n * dz) / l,
        height + 0.21 * sin(28 * u) * b,
        dz * u + (n * dx) / l,
        width * (0.36 + 0.64 * b),
      ]);
    }
    f.ribbon(points, ink[i], 0.94);
  }
  // Evocations have a small tell. The falcon swoops toward its living
  // quarry, and the falling ember reaches its spot on the damage frame.
  function inbound(view, p) {
    const i = p.school,
      w = view.game.wave,
      f = new Strokes();
    const fly = p.name === "wing",
      arrow = p.name === "rain",
      bolt = p.name === "strike";
    if (view.feedback === 0 || !p.r) return;
    if (fly) {
      for (const s of [-1, 1]) {
        f.triangle([0, 0.12, 0.27], [s * 0.89, 0.22, -0.33], [s * 0.35, 0.11, -0.33], light[1], 1);
        for (let j = 1; j <= 5; j++) {
          const h = 1 - j * 0.107;
          f.triangle(
            [s * 0.16, 0.04, 0.086],
            [s * h, 0.21, -0.33],
            [s * h * 0.67, 0.19, -0.84],
            ink[1],
            0.8
          );
        }
      }
      f.ribbon(
        [
          [0, 0.021, 0.56, 0.12],
          [0, 0.102, 0.01, 0.46],
          [0, 0.17, -1.77, 0.004],
        ],
        0x9de6ff
      );
    } else if (p.name === "ghost") {
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        f.triangle(pos(a, 0.63), pos(a + 0.47, 0.62), pos(a + 0.12, 0.24, 1.78), 0x99dbff, 0.47);
      }
      f.ring(0.78, rim(i, 0.75));
    } else {
      const n = arrow ? 14 : 1;
      for (let j = 0; j < n; j++) {
        const u = j * 2.4,
          r = 0.69 * Math.sqrt(j),
          x = sin(u) * r,
          z = cos(u) * r;
        const w = arrow ? 0.095 : bolt ? 0.54 : 0.86;
        f.ribbon(
          [
            [x, 0, z, w * 0.16],
            [x, 0.26, z, w],
            [x, 0.89, z - 0.31, w * 0.73],
            [x, 2.6, z - 0.99, w * 0.08],
          ],
          ink[i]
        );
        if (arrow) f.triangle([x - 0.071, 0.31, z], [x + 0.071, 0.31, z], [x, 0, z], light[i], 1);
      }
    }
    const o = f.mesh();
    const { x, z } = view.game.h;
    const dx = p.x - x,
      dz = p.z - z;
    const yaw = atan2(dx, dz);
    const tick = (phase) => {
      const u = alpha(phase);
      o.visible = w === view.game.wave && !view.game.result;
      if (fly) {
        o.rotation.y = yaw;
        o.rotation.x = 0.15 + u * 0.32;
        o.position.set(x + dx * u, 0.84 + sin(PI * u) * 1.4, z + dz * u);
      } else if (p.name === "ghost") {
        o.rotation.y = u * PI;
        o.position.set(p.x, 0.025, p.z);
        o.material.opacity = 0.62 + 0.28 * u;
      } else {
        const y = (1 - u * u) * 6.3;
        o.position.set(p.x, 0.09 + y, p.z - y * 0.4);
      }
    };
    tick(0);
    view.timed(o, p.r, tick);
  }
  function event(view, p) {
    if (!view.battleflag || p.name === "warning" || p.name === "throw" || p.name === "lift") return;
    if (["wing", "meteorFall", "ghost", "rain", "strike"].includes(p.name)) return inbound(view, p);
    const i = p.school,
      flow = view.feedback !== 0;
    const n = p.name,
      wave = view.game.wave;
    const soft = n === "beat" || n === "wire" || n === "flame" || n === "firepath";
    if (!flow && soft) return;
    const f = new Strokes();
    const r = p.r || 0.67;
    const ray = !!p.end;
    const heavy = ["blast", "volcano", "vent", "crown", "hammer", "arc", "meteor", "arrows"].includes(n);
    const fan = ["glass", "net", "crystal", "falcon", "floe", "guard", "heal", "spring"].includes(n);
    const lightness = soft ? 0.44 : heavy ? 1.19 : 0.78;
    const life = soft ? 0.32 : heavy ? 0.52 : 0.41;
    if (ray) {
      const dx = p.end.x - p.x,
        dz = p.end.z - p.z;
      const yaw = atan2(dx, dz);
      if (n === "return" || n === "sickle") {
        for (const side of [-1, 1])
          f.band(23, rim(i, 0.76), (t, w) => {
            const u = t * PI;
            const width = side * sin(u) * (n === "sickle" ? 1.43 : 0.24) + w;
            return [t * dx + cos(yaw) * width, 1 + 0.78 * sin(u), t * dz - sin(yaw) * width];
          });
      } else if (n === "firepath") {
        for (let j = 0; j < 23; j++) {
          const u = j / 22,
            x = u * dx,
            z = u * dz;
          const v = 0.42 * sin(16 * u + 0.3),
            a = x + cos(yaw) * v,
            b = z - sin(yaw) * v;
          f.triangle(
            [a - 0.14, 0.04, b - 0.08],
            [a + 0.13, 0.04, b + 0.08],
            [a + 0.13, 0.64 + 0.21 * sin(52 * u), b + 0.11],
            ink[i],
            0.84
          );
        }
      } else
        for (let j = 0; j < (soft ? 1 : 3); j++)
          streak(f, p, p.end, i, soft ? 0.11 : 0.21, 1 + j * 0.52, j * 2);
    } else {
      f.ring(r, rim(i, lightness));
      if (fan || heavy) {
        const num = heavy ? 18 : 11;
        for (let j = 0; j < num; j++) {
          const a = (tau * j) / num;
          const h = (heavy ? 1.46 : 0.86) * (0.7 + 0.3 * sin(j * 81.1));
          const v = fan ? 0.71 : 0.34;
          f.triangle(pos(a - 0.09, r * v), pos(a + 0.095, r * v), pos(a, r * 0.982, h), ink[i], 0.41);
          f.triangle(pos(a + 0.005, r * v), pos(a + 0.098, r * v), pos(a, r * 0.982, h), light[i], 0.35);
        }
      }
      if (n === "hammer" || n === "echo")
        f.ribbon(
          [
            [0, 0.1, 0, 0.54],
            [0.52, 1.81, 0.1, 0.23],
            [-0.36, 1.72, 0.16, 0.21],
            [0.27, 3.4, -0.29, 0.234],
            [0.1, 5.46, 0.28, 0.26],
          ],
          ink[i]
        );
      if (n === "blade") f.band(45, rim(i, 1.85), (u, w) => pos(u * 4.8, 0.89 * r + w, 0.47 + u * 0.9));
      if (n === "heal")
        for (const a of [0, 1, 2])
          f.band(23, rim(i, 0.8), (v, w) => pos((a * tau) / 3 + v * 2.4, 0.57 + w, v * 1.7));
    }
    const object = f.mesh();
    object.name = "Flag " + p.name;
    object.position.set(p.x, 0.084, p.z);
    const tick = (phase) => {
      const u = alpha(phase);
      object.visible = view.game.wave === wave && !view.game.moot?.draft;
      const size = flow ? 1 - 0.85 * (1 - u) ** 4 : 0.88;
      if (!ray) object.scale.set(size, n === "hammer" ? 1 : size, size);
      object.material.opacity = alpha((1 - u ** 1.3) * (soft ? 0.59 : 0.91) * (flow ? 1 : 0.58));
    };
    tick(0);
    view.timed(object, life, tick);
  }
  return { mount, update, event };
})();
