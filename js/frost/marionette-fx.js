"use strict";
// Pavement cues deliberately stay legible with feedback disabled. The
// same metre-space edge, support radius and lock times drive the damage.
FrostFX.marionette = (() => {
  const { T, tau } = Art;
  const { Strokes } = FrostFX;
  const M = FrostMarionette;
  const { sin, cos, atan2, acos, asin, abs, hypot, sqrt, min, max, PI } = Math;
  const clamp = (x, l = 0, h = 1) => max(l, min(h, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ink = 0x47111e,
    vermilion = 0xe34822,
    warning = 0xff7438,
    brass = 0xecac51,
    light = 0xffe3a0,
    white = 0xfffadd,
    jade = 0x236957,
    teal = 0x48ffd9,
    ice = 0xb2fff5;
  function ground(group, strokes, p, name, y = 0.122, angle = 0, add = false) {
    const mesh = strokes.mesh(add);
    mesh.name = name;
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = angle;
    group.add(mesh);
    return mesh;
  }
  const rim = (base = warning, center = light, dark = ink) => [
    [-0.119, base, 0],
    [-0.058, dark, 0.934],
    [-0.033, base, 0.996],
    [0.008, center, 1],
    [0.033, base, 0.997],
    [0.061, dark, 0.847],
    [0.144, base, 0],
  ];
  const glow = (base = warning, hot = white) => [
    [-0.143, base, 0],
    [-0.046, base, 0.423],
    [0, hot, 0.934],
    [0.047, base, 0.387],
    [0.138, base, 0],
  ];
  function chevron(m, x, z, theta, size, color = light) {
    const pt = (w, h) => [
      x + size * (cos(theta) * w + sin(theta) * h),
      0.004,
      z + size * (cos(theta) * h - sin(theta) * w),
    ];
    for (const d of [-1, 1]) {
      m.triangle(pt(0, 0.391), pt(0, 0.084), pt(d * 0.341, -0.199), ink);
      m.triangle(pt(0, 0.334), pt(0, 0.102), pt(d * 0.29, -0.131), color);
    }
  }
  const radial = (angle, r) => [sin(angle) * r, 0, cos(angle) * r];
  function strip(m, theta, r, len, colors) {
    const x = sin(theta),
      z = cos(theta);
    m.band(2, colors, (u, w) => [(r + len * u) * x + w * z, 0.004, (r + len * u) * z - w * x]);
  }
  // Half-angle subtended by the knight at a moving finite radial edge.
  // This accounts for both rounded end caps without drawing dozens of
  // overlapping capsules, and keeps the inner opening clear.
  function spread(d, t, r) {
    const q = clamp(sqrt(max(0, d * d - r * r)), t.heel, t.tip);
    return acos(clamp((d * d + q * q - r * r) / (2 * d * q), -1, 1));
  }
  function scissors(group, a, t) {
    const m = new Strokes(),
      r = t.width + FrostPhysics.knightRadius;
    const lo = t.heel - r,
      hi = t.tip + r;
    const sign = Math.sign(t.arc),
      left = min(t.angle, t.angle + t.arc);
    const width = abs(t.arc);
    const second = t.first > 0;
    const flame = second ? brass : warning;
    const inside = second ? 0xb76419 : vermilion;
    const curve = (u, distance, delta = 0) => {
      const offset = spread(distance, t, r);
      const theta = left - offset + (width + 2 * offset) * u;
      return radial(theta + delta / distance, distance);
    };
    const fill = [];
    for (let j = 0; j <= 18; j++) {
      const d = mix(lo, hi, 0.5 - 0.5 * cos((PI * j) / 18));
      fill.push([d, inside, j === 0 || j === 18 ? 0.512 : 0.246]);
    }
    m.band(44, fill, (u, d) => curve(u, d));
    m.ring(hi, rim(flame), left, width);
    m.ring(lo, rim(flame), left, width);
    for (const d of [0, 1])
      m.band(28, rim(flame), (u, k) => curve(d, mix(lo, hi, 0.5 - 0.5 * cos(u * PI)), k));
    const radius = hi - 0.496;
    for (let j = 0; j < 4; j++) {
      const theta = t.angle + (t.arc * (j + 0.5)) / 4;
      chevron(
        m,
        radius * sin(theta),
        radius * cos(theta),
        theta + (sign * PI) / 2,
        0.791,
        second ? white : light,
      );
    }
    const map = ground(group, m, a, second ? "回剪刃口" : "起剪刃口", second ? 0.102 : 0.118);
    const live = edge(group, a, t);
    return (s) => {
      const pending = second && !a.tracks[0].spent;
      map.visible = !t.spent && a.at <= t.last;
      map.material.opacity = (pending ? 0.342 : 0.896) + 0.074 * sin(13.53 * s.clock);
      live(s);
    };
  }
  // A ruler beneath the moving edge and a short bright core in the air.
  // Both end at the same changing wall intersection as the red silk.
  function edge(group, a, t) {
    const m = new Strokes(),
      n = new Strokes();
    strip(m, 0, 0, 1, glow());
    strip(n, 0, 0, 1, glow(vermilion, light));
    n.band(2, glow(vermilion, light), (u, w) => [0, w, u]);
    const lane = ground(group, m, a, "实刃投影", 0.139, 0, true);
    const beam = ground(group, n, a, "实刃", t.y, 0, true);
    return (s) => {
      const live = s.phase === "move" && !t.spent && a.at >= t.first && a.at <= t.last;
      lane.visible = beam.visible = live;
      if (!live) return;
      const line = M.segment(a, t);
      const len = hypot(line.xx - line.x, line.zz - line.z);
      for (const mesh of [lane, beam]) {
        mesh.position.x = line.x;
        mesh.position.z = line.z;
        mesh.rotation.y = line.angle;
        mesh.scale.z = len;
      }
    };
  }
  // A contracting shield appears at the threatened runner, not on a
  // particular weapon. A perfect window is the same on all seven grips.
  function parry(group, a, g) {
    const h = g.h;
    const m = new Strokes(),
      n = new Strokes();
    n.ring(0.665, rim(brass, white));
    for (let j = 0; j < 4; j++) m.ring(0.665, rim(teal, ice, jade), (j * PI) / 2 - 0.419, 0.838);
    const rimOuter = ground(group, m, h, "收环", 0.147);
    const target = ground(group, n, h, "架挡时机", 0.146);
    return () => {
      const cue = M.parry(g, a);
      target.visible = rimOuter.visible = !!cue && cue.ready && cue.until <= 0.821;
      if (!target.visible) return;
      // A desktop frame is integrated in 25 ms slices. Let the rings
      // meet where even the trailing end of that slice can still parry.
      const p = clamp((cue.until - cue.meet) / 0.571);
      target.position.set(h.x, 0.146, h.z);
      rimOuter.position.set(h.x, 0.147, h.z);
      rimOuter.scale.setScalar(1 + p * 0.813);
      rimOuter.rotation.y = p * 1.458;
      rimOuter.material.opacity = 1 - p * 0.537;
      target.material.opacity = 0.826 - p * 0.39;
    };
  }
  function weight(group, a, f) {
    const r = f.r + FrostPhysics.knightRadius;
    const m = new Strokes();
    m.ring(r, rim());
    m.ring(0, [
      [0.014, vermilion, 0.347],
      [0.643 * r, ink, 0.284],
      [r, warning, 0.119],
    ]);
    for (let j = 0; j < 8; j++) {
      const angle = (tau * j) / 8;
      strip(m, angle, r - 0.19, 0.122, [
        [-0.046, ink, 0.737],
        [0, light, 1],
        [0.046, ink, 0.737],
      ]);
    }
    const target = ground(group, m, f, "落灯边界", 0.127);
    const b = new Strokes();
    for (let j = 0; j < 3; j++) b.ring(r, rim(warning), (tau * j) / 3 - 0.752, 1.504);
    const ring = ground(group, b, f, "落灯时机", 0.132);
    const n = new Strokes();
    for (let j = 0; j < 4; j++) {
      const angle = (j * PI) / 2;
      chevron(n, 0.568 * r * sin(angle), 0.568 * r * cos(angle), angle, 0.726, white);
    }
    const locked = ground(group, n, f, "灯已锁定", 0.137);
    return () => {
      const earlier = a.falls[0];
      const overlap = f !== earlier && !earlier.spent && hypot(earlier.x - f.x, earlier.z - f.z) < 0.381;
      const shown = !f.spent && a.elapsed >= f.track && (!overlap || f.locked);
      target.visible = ring.visible = shown;
      locked.visible = shown && f.locked;
      if (!shown) return;
      const draw = clamp((a.elapsed - f.track) / (f.lock - f.track));
      const down = clamp((a.elapsed - f.lock) / (f.land - f.lock));
      for (const mesh of [target, ring, locked]) {
        mesh.position.x = f.x;
        mesh.position.z = f.z;
      }
      const scale = f.locked ? max(0.063, 1 - down) : 1.424 - 0.424 * draw;
      ring.scale.setScalar(scale);
      ring.rotation.y = 1.441 * (draw + down);
      ring.material.opacity = f.locked ? 1 : 0.714;
      target.material.opacity = f.locked ? 0.917 + 0.081 * sin(down * tau * 3) : 0.658;
      locked.scale.setScalar(0.841 + 0.448 * down);
    };
  }
  function anvil(group, a) {
    const m = new Strokes(),
      r = a.anvil.r,
      k = r / 0.876;
    m.ring(0, [
      [0.024, jade, 0.646],
      [0.714 * r, jade, 0.521],
      [r, teal, 0.36],
    ]);
    m.ring(r, rim(teal, ice, jade));
    m.ring(0.383 * k, rim(teal, light, jade));
    for (let j = 0; j < 8; j++) {
      const theta = (tau * j) / 8;
      chevron(m, 0.697 * r * sin(theta), 0.697 * r * cos(theta), theta + PI, 0.457 * k, ice);
    }
    const wheel = ground(group, m, a.anvil, "引灯压轮", 0.141);
    const n = new Strokes();
    n.ring(1.112, glow(teal, ice));
    for (let j = 0; j < 4; j++) {
      const theta = (tau * j) / 4;
      chevron(n, 1.161 * sin(theta), 1.161 * cos(theta), theta + PI, 0.743, ice);
    }
    const guide = ground(group, n, a.anvil, "入轮", 0.137, 0, true);
    return (s) => {
      const linked = a.falls.some((f) => f.link);
      wheel.visible = !a.frayed;
      guide.visible = !a.frayed && !linked;
      wheel.rotation.y = linked ? 0 : s.clock * 0.716;
      wheel.material.opacity = linked ? 0.419 : 0.952;
      guide.scale.setScalar(k * (0.887 + 0.141 * sin(s.clock * 3.88)));
    };
  }
  function fan(group, a, t, map) {
    const r = FrostPhysics.knightRadius + t.width;
    const m = new Strokes();
    const direction = Math.sign(t.arc);
    const first = t.angle,
      last = first + t.arc;
    const angles = [];
    for (let i = 0; i <= 104; i++) angles.push(mix(first, last, i / 104));
    // Add both sides of each occlusion discontinuity; a fixed angular
    // grid can otherwise smear the red fan across half a side street.
    for (const wall of map?.walls || []) {
      for (const d of [-1, 1])
        for (const e of [-1, 1]) {
          const angle = atan2(wall.x - a.x + d * (wall.r + 0.041), wall.z - a.z + e * (wall.r + 0.041));
          const delta = atan2(sin(angle - first), cos(angle - first));
          if (delta / t.arc > 0.0001 && delta / t.arc < 0.9999)
            angles.push(first + delta - 0.00002, first + delta + 0.00002);
        }
    }
    angles.sort((x, y) => direction * (x - y));
    const limits = angles.map((v) => M.roadEnd(a, v, 0.041));
    const fade = [
      [0, ink, 0.142],
      [0.051, vermilion, 0.241],
      [0.242, vermilion, 0.225],
      [0.96, vermilion, 0.187],
      [1, warning, 0.457],
    ];
    m.band(angles.length - 1, fade, (u, w, i) => radial(angles[i], mix(t.heel - r, limits[i], w)));
    m.band(angles.length - 1, rim(), (u, w, i) => radial(angles[i], limits[i] + min(0.033, w)));
    m.ring(t.heel - r, rim(), min(first, last), abs(t.arc));
    for (const angle of [first, last]) {
      const start = t.heel - r,
        end = M.roadEnd(a, angle, 0.054);
      const offset = angle === first ? -direction : direction;
      m.band(
        8,
        [
          [0, warning, 0.411],
          [0.866 * r, vermilion, 0.311],
          [r, ink, 0.571],
        ],
        (u, w) => [
          sin(angle) * mix(start, end, u) + offset * w * cos(angle),
          0,
          cos(angle) * mix(start, end, u) - offset * w * sin(angle),
        ],
      );
      strip(m, angle, start, end - start, rim(warning));
    }
    for (let i = 0; i < 3; i++) {
      const a0 = first + (t.arc * (i + 0.5)) / 3;
      for (const d of [2.511, 4.779, 7.493]) {
        if (M.roadEnd(a, a0, 0.045) < d + 0.4) continue;
        chevron(m, sin(a0) * d, cos(a0) * d, a0 + (direction * PI) / 2, 0.822);
      }
    }
    const sheet = ground(group, m, a, "月轮扫域", 0.109);
    const live = edge(group, a, t);
    return (s) => {
      sheet.visible = !t.spent;
      sheet.material.opacity = 0.817 + 0.128 * sin(s.clock * 8.603);
      live(s);
    };
  }
  function doorway(group, a) {
    const r = FrostPhysics.knightRadius + a.tracks[0].width;
    const start = max(1.48, r / sin(a.gap) + 0.102);
    const end = min(7.124, M.roadEnd(a, a.axis, 0.084) - 0.2);
    const m = new Strokes();
    // Inset from both dangerous edges by the actual support radius.
    // The near point of the slit is narrower than the far end.
    for (const d of [-1, 1]) {
      m.band(19, rim(teal, ice, jade), (u, w) => {
        const radius = mix(start, end, u),
          delta = a.gap - asin(r / radius);
        return radial(a.axis + d * delta + w / radius, radius);
      });
    }
    for (let d = start + 0.42; d < end - 0.221; d += 1.146)
      chevron(m, sin(a.axis) * d, cos(a.axis) * d, a.axis, 0.779, teal);
    const door = ground(group, m, a, "放线缺口", 0.153);
    const mark = M.hub(a);
    const n = new Strokes();
    n.ring(0.37, glow(teal, ice));
    for (let i = 0; i < 4; i++) {
      const angle = (tau * i) / 4;
      chevron(n, 0.467 * sin(angle), 0.467 * cos(angle), angle + PI, 0.36, white);
    }
    const reel = ground(group, n, mark, "可断线轴", mark.y, 0, true);
    const o = new Strokes();
    const half = acos(M.spindle.flank);
    const theta = a.angle + (a.side * PI) / 2;
    o.ring(1.577, rim(teal, ice, jade), theta - half, 2 * half);
    for (const d of [-0.43, 0, 0.43]) {
      const angle = theta + d;
      chevron(o, 1.83 * sin(angle), 1.83 * cos(angle), angle + PI, 0.599, ice);
    }
    const flank = ground(group, o, a, "线轴亮侧", 0.159);
    return (s, view) => {
      door.visible = !!a.tracks.find((t) => !t.spent);
      door.material.opacity = 0.873 + 0.103 * sin(s.clock * 7.49);
      flank.visible = reel.visible = M.exposed(s);
      const scale = 0.893 + 0.106 * sin(s.clock * 13.21);
      reel.scale.setScalar(scale);
      if (view.camera?.quaternion) {
        reel.quaternion.copy(view.camera.quaternion);
        reel.rotateX(PI / 2);
      }
      flank.material.opacity = 0.757 + 0.21 * sin(s.clock * 10.76);
    };
  }
  function warningGroup(view, p) {
    const s = M.read(p.owner),
      a = s?.action;
    if (!a || !M.running(s)) return;
    const group = new T.Group();
    group.name = "牵灯傀师 · " + a.move.name;
    const tasks =
      a.id === 0
        ? [...a.tracks.map((t) => scissors(group, a, t)), parry(group, a, view.game)]
        : a.id === 1
          ? [anvil(group, a), ...a.falls.map((f) => weight(group, a, f))]
          : [...a.tracks.map((t) => fan(group, a, t, view.game.vigil?.map)), doorway(group, a)];
    let timer;
    const update = () => {
      group.visible = !view.game.result && s.action === a && M.running(s) && p.owner.hp > 0;
      // A frozen puppet must keep its warning for the entire stun.
      if (timer) timer.age = group.visible ? 0 : timer.life;
      if (!group.visible) return;
      for (const task of tasks) task(s, view);
    };
    update();
    view.timed(group, a.tell + a.span + 2.133, update);
    timer = view.fx?.find((f) => f.o === group);
  }
  // Chip motion has a first impact with the street and one damped
  // bounce. Re-inspecting the same pose never changes contact times.
  function scatter(view, p) {
    if (view.feedback === 0) return;
    const broken = p.kind === "cut" || p.kind === "fallen",
      dead = p.kind === "dead",
      land = p.kind === "land" || p.kind === "ground";
    const count = (view.feedback === 2 ? 1 : 0.576) * (broken ? 21 : dead ? 27 : land ? 14 : 8);
    const n = Math.round(count);
    const group = new T.Group();
    group.name = dead ? "碎瓷" : broken ? "断丝" : "击地";
    const rig = view.units?.get(p.owner)?.userData.marionette;
    const source = new T.Vector3(p.x, p.y || 0.11, p.z);
    if (dead) rig?.head.getWorldPosition(source);
    const pulse = new Strokes();
    pulse.ring(1, glow(broken ? teal : warning, broken ? ice : light));
    const ring = ground(group, pulse, p, "断丝回震", 0.124, 0, true);
    // A long simulation tick may contain an entire landing. The scene
    // still holds the airborne pose until the next draw, so use the
    // locked contact for the cage that actually tore free on the brake.
    const landed =
      broken && p.id === 1 ? M.read(p.owner)?.action?.falls.find((f) => f.link && f.spent) : null;
    const spots = [];
    const rand = Art.random(7141 + p.id * 247 + p.count * 863);
    const g = new T.OctahedronGeometry(0.5);
    const mat = new T.MeshPhongMaterial({ color: 0xffffff, emissive: 0x4b240d, specular: 0xe9d7ab });
    const chips = new T.InstancedMesh(g, mat, n);
    chips.frustumCulled = false;
    const particle = new T.Object3D();
    const tint = new T.Color();
    for (let j = 0; j < n; j++) {
      const pos = source.clone();
      if (broken && rig) {
        const holder = rig.lamps[p.id * 2 + (j % 2)];
        if (landed?.slot === holder.slot) pos.set(landed.x, holder.h + 0.212, landed.z);
        else holder.lamp.getWorldPosition(pos);
      }
      const angle = tau * rand(),
        f = rand(),
        speed = (land ? 2.761 : 1.873) * (0.426 + f);
      const vy = land ? 1.451 + rand() * 2.344 : 0.421 + rand() * 1.884;
      const y = max(0.062, pos.y - 0.061);
      const time = (vy + sqrt(vy * vy + 19.62 * y)) / 9.81;
      const rebound = (time * 9.81 - vy) * (0.168 + rand() * 0.141);
      const spin = (rand() - 0.5) * 21.09;
      spots.push({ pos, y, time, rebound, vy, spin, speed, angle, f });
      chips.setColorAt(
        j,
        tint.set(dead && j % 3 ? 0xf0f5ee : broken && j % 2 ? 0xb62122 : j % 3 ? 0xfab347 : 0xffebba),
      );
    }
    group.add(chips);
    const span = dead ? 1.224 : broken ? 1.061 : 0.776;
    const update = (u) => {
      const elapsed = u * span;
      const expand = clamp(elapsed / 0.491);
      ring.scale.setScalar(0.181 + (1 - (1 - expand) ** 3) * (land ? 1.358 : broken ? 2.073 : 0.931));
      ring.material.opacity = 0.861 * (1 - expand) ** 2;
      spots.forEach(({ pos, y, time, rebound, vy, spin, speed, angle, f }, j) => {
        const after = max(0, elapsed - time),
          air = min(time, elapsed);
        const hop = clamp(after, 0, (2 * rebound) / 9.81);
        const d = speed * (air + 0.457 * hop + 0.091 * max(0, after - hop));
        const lift = after > 0 ? hop * (rebound - 4.905 * hop) : y + air * (vy - 4.905 * air);
        const size = (0.034 + 0.071 * f) * clamp((1 - u) * 4.134);
        particle.position.set(pos.x + sin(angle) * d, 0.062 + max(0, lift), pos.z + cos(angle) * d);
        particle.rotation.set((air + hop) * spin, angle, spin * air);
        particle.scale.set(size * (broken ? 0.151 : 0.646), size * (broken ? 1.94 : 1), size * 0.294);
        particle.updateMatrix();
        chips.setMatrixAt(j, particle.matrix);
      });
      chips.instanceMatrix.needsUpdate = true;
    };
    update(0);
    view.timed(group, span, update);
  }
  function event(view, p) {
    if (p.kind === "tell") warningGroup(view, p);
    else if (["cut", "fallen", "break", "dead", "land", "ground"].includes(p.kind)) scatter(view, p);
  }
  function message(p, say, guard = "Shift") {
    const s = M.read(p.owner);
    if (p.kind === "tell" && s?.turns[p.id] === 1) {
      say(
        ["双环合拢时，面向傀师按 " + guard, "入青环引灯，锁定后闪开", "绕到亮侧击断线轴，或走进缺口"][p.id],
        M.moves[p.id].tell * 1000,
      );
    } else if (p.kind === "link") say("压轮已咬住，离开红圈", 827);
    else if (p.kind === "cut") say("悬丝断裂 " + p.count + "/3　·　趁机追击", 1157);
    else if (p.kind === "fallen") say("三对悬丝全断　·　十字坠地", 1542);
  }
  return { event, message };
})();
