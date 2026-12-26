"use strict";
// Shipboard threats share one dynamic paint layer. The lane edges trace
// the knight's centre at contact, including both end caps, not the
// visual size of the point. No option disables the danger layer.
FrostFX.boarding = (() => {
  const O = FrostBoarding,
    S = FrostBoardSteel,
    D = FrostBoardPath;
  const { T, tau } = Art,
    { Strokes } = FrostFX;
  const { mix, clamp } = S;
  const { abs, sin, cos, PI, min, max, atan2, hypot, sqrt, ceil } = Math;
  const black = 0x421721,
    red = 0xd3361d,
    orange = 0xff5729,
    warm = 0xff983d,
    yellow = 0xffcb5d,
    white = 0xfff1cd;
  const sea = 0x12515a,
    mint = 0x42eac8,
    ice = 0xc4fff3;
  const burning = [black, orange, white],
    jaws = [black, red, warm],
    returning = [sea, mint, ice],
    leading = [black, warm, white];
  const floor = 0.095;
  const polar = (p, a, r, h = floor) => [p.x + r * sin(a), h, p.z + r * cos(a)];
  const angle = (a, b) => atan2(b.x - a.x, b.z - a.z);
  function ink(palette, alpha = 1, k = 1) {
    return [
      [-0.111 * k, palette[1], 0],
      [-0.065 * k, palette[0], 0.75 * alpha],
      [-0.039 * k, palette[1], 0.976 * alpha],
      [0, palette[2], alpha],
      [0.033 * k, palette[1], 0.976 * alpha],
      [0.056 * k, palette[0], 0.651 * alpha],
      [0.106 * k, palette[1], 0],
    ];
  }
  function point(p, a, d, x = 0, y = floor) {
    return [p.x + sin(a) * d + cos(a) * x, y, p.z + cos(a) * d - sin(a) * x];
  }
  function ring(m, p, r, colors, start = 0, span = tau, y = floor) {
    if (abs(span) < 0.0001) return;
    m.band(max(3, ceil(abs(span) * 9 * min(1.736, r + 0.21 + abs(colors.at(-1)[0])))), colors, (t, w) =>
      polar(p, start + span * t, r + w, y),
    );
  }
  function chevron(m, p, a, w, k, fade = 1) {
    const q = (x, z, y = 0.009) => point(p, a, z * w, x * w, floor + y);
    for (const d of [-1, 1]) {
      m.triangle(q(0, 0.361), q(0, -0.096), q(d * 0.383, -0.198), black, fade);
      m.triangle(q(0, 0.304), q(0, 0.036), q(d * 0.291, -0.114), k, fade);
    }
  }
  // A capsule is the Minkowski sum of the blade's straight path and
  // the two support radii. Extend around its endpoints with half-discs.
  function lane(m, x, z, v, w, r, color, fade, lock, flow, style = "iron") {
    const head = { x, z },
      toe = { x: v, z: w },
      a = angle(head, toe),
      n = hypot(v - x, w - z);
    const shade = style === "iron" ? red : color[1],
      light = lock ? color[2] : color[1];
    const fill = 0.309 * fade;
    const edge = ink(color, fade, lock ? 1 : 0.84);
    m.band(
      1,
      [
        [-r, shade, fill],
        [-r * 0.411, shade, fill * 0.64],
        [r * 0.411, shade, fill * 0.64],
        [r, shade, fill],
      ],
      (u, t) => point(head, a, n * u, t),
    );
    for (const d of [-1, 1]) {
      const p = d < 0 ? head : toe,
        theta = d < 0 ? a + PI / 2 : a - PI / 2;
      ring(
        m,
        p,
        0,
        [
          [0, shade, 0.144 * fade],
          [r, shade, fill],
        ],
        theta,
        PI,
      );
      ring(m, p, r, edge, theta, PI);
      m.band(1, edge, (u, t) => point(head, a, u * n, d * r + t));
    }
    const gap = style === "gun" ? 0.693 : 0.979;
    const dash = lock ? 0.669 : 0.431;
    const center = style === "gun" ? 0.041 : 0.028;
    for (let i = -1; i < n / gap; i++) {
      const start = max(0, (i + flow) * gap),
        end = min(n, (i + flow + dash) * gap);
      if (end <= start) continue;
      m.band(
        1,
        [
          [-center, black, 0.672 * fade],
          [0, light, 0.979 * fade],
          [center, black, 0.658 * fade],
        ],
        (u, t) => point(head, a, mix(start, end, u), t, floor + 0.006),
      );
    }
    const count = max(1, Math.floor(n / 2.386));
    for (let j = 0; j < count; j++) {
      const d = (n * (j + 0.63)) / count;
      const q = S.along(head, a, d);
      chevron(m, q, a, clamp(n * 0.457, 0.329, 0.882), light, fade);
    }
    if (style === "winch")
      m.band(
        1,
        [
          [-0.08, white, 0.234],
          [0, white, 1],
          [0.08, white, 0.234],
        ],
        (u, k) => point(head, a, n * u, k, floor + 0.004),
      );
  }
  function rocker(m, a, u, fade) {
    const t = a.t,
      lo = t.heel - t.width - D.reach,
      hi = t.tip + t.width + D.reach;
    const r = t.width + D.reach;
    const start = t.angle + t.arc * u,
      span = t.arc * (a.until - u);
    if (abs(span) < 0.00001) return;
    // The safe opening is circular. Finish each end with a pair of
    // quarter arcs connected by a line tangent to both contact circles.
    ring(
      m,
      t,
      0,
      [
        [lo, red, 0.42],
        [lo + 0.11, red, 0.21],
        [hi - 0.136, red, 0.22],
        [hi, red, 0.448],
      ],
      start,
      span,
    );
    ring(m, t, lo, ink(burning, fade), start, span);
    ring(m, t, hi, ink(burning, fade), start, span);
    ring(m, t, lo - 0.207, ink(returning, 0.829, 0.742), start, span);
    const sign = Math.sign(span);
    for (const [theta, d] of [
      [start, -sign],
      [start + span, sign],
    ]) {
      const low = S.along(t, theta, t.heel),
        high = S.along(t, theta, t.tip),
        line = ink(burning, fade);
      for (const [p, delta] of [
        [low, PI],
        [high, 0],
      ]) {
        const sweep = (d * (delta ? -1 : 1) * PI) / 2;
        ring(
          m,
          p,
          0,
          [
            [0, red, 0.211],
            [r, red, 0.412],
          ],
          theta + delta,
          sweep,
        );
        ring(m, p, r, line, theta + delta, sweep);
      }
      m.band(
        1,
        [
          [0, red, 0.229],
          [d * r, red, 0.399],
        ],
        (u, w) => point(t, theta, mix(t.heel, t.tip, u), w),
      );
      m.band(1, line, (u, w) => point(t, theta, mix(t.heel, t.tip, u), d * r + w));
    }
    const count = max(1, Math.round(abs(span) * 1.354));
    for (let j = 0; j < count; j++) {
      const theta = start + (span * (j + 0.392)) / count;
      chevron(m, S.along(t, theta, hi - 0.551), theta + (sign * PI) / 2, 0.842, white, fade);
    }
  }
  function blade(m, s, time) {
    const a = s.a,
      id = a.id,
      t = a.t;
    if (a.spent || (s.phase !== "wind" && s.phase !== "strike")) return;
    const k = clamp(a.elapsed / a.tell),
      lock = a.locked;
    const fade = (lock ? 0.887 : 0.616) + 0.084 * sin(time * 12.146);
    const u = s.phase === "strike" ? min(a.until, a.at) : 0;
    const at = S.piston(a, u),
      end = S.piston(a, a.until);
    const reverse = id === "recall";
    if (t.arc) rocker(m, a, u, fade);
    else {
      const x = reverse ? at.xx : at.x,
        z = reverse ? at.zz : at.z,
        v = reverse ? end.x : end.xx,
        w = reverse ? end.z : end.zz;
      lane(
        m,
        x,
        z,
        v,
        w,
        t.width + D.reach,
        lock ? burning : jaws,
        fade,
        lock,
        (time * 1.79) % 1,
        id === "winch" ? "winch" : "iron",
      );
    }
    // A visible turquoise collar tells the player where a fouled
    // shackle will open the coat. The rail cannot trap the weapon.
    if (a.stop?.id >= 0 && (id === "hook" || id === "sweep")) {
      const post = D.posts[a.stop.id];
      ring(m, post, post.r + 0.084, ink(returning, 0.936, 0.961));
    }
    if (s.phase === "wind") {
      const r = s.role ? 0.634 : 0.879;
      ring(m, s.e, r, ink(leading, 0.854, 0.807), a.angle - PI, 2 * PI * k);
    } else {
      const edge = angle(at, { x: at.xx, z: at.zz });
      const d = hypot(at.xx - at.x, at.zz - at.z);
      // A brief flash travelling on the actual contact edge.
      m.band(
        1,
        [
          [-0.121, red, 0],
          [0, white, 0.811],
          [0.121, red, 0],
        ],
        (u, x) => point(at, edge, u * d, x, t.y + 0.033),
      );
      m.band(1, ink(burning, 0.944, 2.103), (u, w) => point(at, edge, d * u, w, floor + 0.013));
    }
  }
  function warning(g, m, s, t) {
    const e = s.e;
    if (s.phase === "open") {
      const r = s.role ? 0.672 : 0.927;
      const q = clamp(1 - s.age / s.rest);
      for (let j = 0; j < 4; j++) ring(m, e, r, ink(returning, 0.955), (j * PI) / 2, 0.364 + 1.113 * q);
      return;
    }
    if (e.hp <= 0 || !O.running(s)) return;
    if (!O.gunReady(s)) {
      // The same clock animates both hands and paint, including a
      // frost lock in the middle of a swing. Only a broken blade clears.
      blade(m, s, s.clock);
      return;
    }
    if (e.stun > 0) return;
    const a = s.a,
      p = S.shot(a.post, a.angle, a.mark),
      result = S.stop(p);
    const heavy = a.locked;
    const fade = heavy ? 0.973 : 0.711;
    const colors = heavy ? leading : jaws;
    lane(
      m,
      p.x,
      p.z,
      result.point.x,
      result.point.z,
      p.r + D.reach,
      colors,
      fade,
      heavy,
      (t * 1.541) % 1,
      "gun",
    );
    ring(m, a.post, a.post.r + 0.122, ink(colors), a.angle - PI, tau * clamp(a.elapsed / a.tell));
    // A prediction, never a reservation. Either officer may still step
    // into or clear the line before the moving ball reaches him.
    const hit = S.trace(g, p, p.duration, FrostTrajectory.snap(g));
    if (hit?.kind === "cross") {
      const boss = hit.victim;
      for (let j = 0; j < 4; j++) ring(m, boss, 0.994, ink(returning, 0.981), (j * PI) / 2 - 0.327, 0.654);
    }
  }
  // Ground paint and air trails are refilled in place, including when
  // the two officers' attacks overlap. There is no per-frame geometry bake.
  function streaming(parent) {
    const m = new Strokes(),
      live = m.mesh(false);
    live.name = "出刃与炮线";
    live.renderOrder = 7;
    live.frustumCulled = false;
    live.raycast = () => {};
    parent.add(live);
    const geometry = new T.BufferGeometry();
    const pos = new T.BufferAttribute(new Float32Array(8192 * 3), 3).setUsage(T.DynamicDrawUsage);
    const tint = new T.BufferAttribute(new Float32Array(8192 * 4), 4).setUsage(T.DynamicDrawUsage);
    const ix = new T.BufferAttribute(new Uint16Array(49152), 1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("position", pos);
    geometry.setAttribute("color", tint);
    geometry.setIndex(ix);
    live.geometry.dispose();
    live.geometry = geometry;
    const send = (attr, array) => {
      attr.array.set(array);
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, array.length);
      attr.needsUpdate = true;
    };
    return {
      m,
      apply() {
        live.visible = m.indices.length > 0;
        if (live.visible) {
          send(pos, m.positions);
          send(tint, m.colors);
          send(ix, m.indices);
        }
        geometry.setDrawRange(0, m.indices.length);
        m.positions.length = m.colors.length = m.indices.length = 0;
      },
    };
  }
  function intercept(g, m) {
    const hit = O.cue(g, g.boarding.captain);
    if (!hit || hit.eta > 0.733 || (hit.kind !== "blade" && hit.kind !== "round")) return;
    const meet = FrostFencing.perfect - 0.025;
    const q = clamp((hit.eta - meet) / (0.733 - meet));
    const h = g.h;
    const a = angle(h, hit.source);
    // Count down around the feet; only the guard HUD can determine
    // whether the player's chosen facing will actually take the blow.
    ring(m, h, 0.619, ink(leading, 0.972, 0.749), a - 0.91, 1.82, 0.132);
    ring(m, h, 0.619 + 0.569 * q, ink(returning, 1 - 0.54 * q, 0.924), a - 0.643, 0.643 * 2, 0.137);
  }
  // Raised weld, two shallow turned grooves and temper marks. Derive
  // scale from the collision radius so the spinning belt cannot cut a
  // shield before the solver sees the actual iron. One shared pool,
  // no new per-frame geometry and no consumption of the loot stream.
  function casting() {
    const g = new T.SphereGeometry(1, 36, 22);
    const pos = g.attributes.position,
      colour = [];
    const rust = new T.Color(0x9a6045),
      patina = new T.Color(0x293441),
      steel = new T.Color(0x8999a4);
    const edge = new T.Color(0xcca063),
      soot = new T.Color(0x171e29),
      paint = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const slag = sin(17 * x + 2.13 * z) * sin(12 * y + 21 * z) * cos(6 * y - 14 * x);
      const angle = atan2(y, x),
        b = abs(z);
      const shoulder = clamp(1 - abs(b - 0.173) / 0.151);
      const turn = clamp(1 - abs(b - 0.292) / 0.113);
      const stud = clamp((cos(angle * 6) - 0.549) * 3.79) * shoulder;
      const k = S.ring * (0.962 + 0.009 * slag + 0.013 * shoulder - 0.014 * turn + 0.011 * stud);
      pos.setXYZ(i, x * k, y * k, z * k);
      paint
        .copy(patina)
        .lerp(steel, 0.32 + 0.244 * slag)
        .lerp(rust, clamp((slag - 0.284) * 0.857))
        .lerp(soot, turn * 0.892)
        .lerp(steel, 0.546 * shoulder)
        .lerp(edge, stud);
      colour.push(paint.r, paint.g, paint.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colour, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshPhongMaterial({ vertexColors: true, specular: 0x725f51, shininess: 16 }));
  }
  function pellet(parent) {
    const root = new T.Group(),
      core = casting();
    const halo = Art.halo(orange, 1.36, 0.729);
    const band = new T.Mesh(
      new T.TorusGeometry(S.ring * 0.958, S.ring * 0.042, 8, 32),
      new T.MeshPhongMaterial({ color: yellow, specular: 0x8f674c, emissive: 0x5f2614, shininess: 24 }),
    );
    root.add(core, band, halo);
    core.castShadow = core.receiveShadow = true;
    root.name = "霜膛铁弹";
    for (const node of root.children) node.raycast = () => {};
    parent.add(root);
    return {
      root,
      pose(p, t) {
        root.position.set(p.x, p.y, p.z);
        root.rotation.y = p.angle;
        band.rotation.x = t * 19.44;
        band.rotation.y = 0.411;
        core.rotation.copy(band.rotation);
        band.material.emissive.set(p.returning ? 0x124245 : 0x5f2614);
        halo.material.color.set(p.returning ? mint : orange);
        band.material.color.set(p.returning ? ice : yellow);
      },
    };
  }
  function shot(m, p, round, t) {
    round.root.visible = true;
    round.pose(p, t);
    const colors = p.returning ? returning : burning;
    const result = S.stop(p);
    lane(
      m,
      p.x,
      p.z,
      result.point.x,
      result.point.z,
      p.r + D.reach,
      colors,
      0.856,
      true,
      (t * 3.149) % 1,
      "gun",
    );
    ring(m, p, 0.364, ink(colors, 0.871, 0.921));
    // An arcing ribbon behind the real centre of mass. Rebound assigns
    // a new origin and resets elapsed, so the tail cannot leak through
    // the shield to the far side of the knight on the reversal frame.
    const path = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const h = S.at(p, max(0, p.elapsed - 0.102 * (1 - k)));
      path.push([h.x, h.y, h.z, (0.044 + k * 0.156) * 1.284]);
    }
    m.ribbon(path, p.returning ? mint : orange, 0.831);
  }
  function field(view, parent) {
    const g = view.game,
      b = g.boarding,
      paint = streaming(parent),
      pool = [];
    const captain = O.read(b.captain),
      mate = O.read(b.gunner);
    return (t) => {
      for (const item of pool) item.root.visible = false;
      if (!b.retreat && !g.result) {
        const m = paint.m;
        warning(g, m, mate, t);
        warning(g, m, captain, t);
        b.rounds.forEach((p, i) => shot(m, p, (pool[i] ??= pellet(parent)), t));
        intercept(g, m);
      }
      paint.apply();
    };
  }
  // Powder and steam leave together. The flash is short and sharp; a
  // lower velocity cloud continues downwind after the barrel recoils.
  function discharge(view, p) {
    const group = new T.Group(),
      hot = view.feedback === 2;
    const angle = p.angle,
      dx = sin(angle),
      dz = cos(angle);
    const flash = Art.halo(0xff963d, 2.2, 1),
      star = Art.halo(0xffeb96, 0.872, 1);
    group.position.set(p.x, p.y, p.z);
    group.add(flash, star);
    const rng = Art.random(3266 + p.role);
    const mist = [];
    for (let i = 0; i < (hot ? 5 : 3); i++) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: Art.haze,
          color: i === 0 ? 0xffdcc1 : 0xe7e9ee,
          transparent: true,
          depthWrite: false,
        }),
      );
      group.add(sprite);
      mist.push({
        sprite,
        delay: i * 0.023,
        side: (rng() - 0.5) * 0.756,
        pace: 0.381 + rng() * 0.531,
        spin: rng(),
      });
    }
    const length = 0.941;
    const draw = (u) => {
      const blast = max(0, 1 - u / 0.166) ** 2;
      flash.material.opacity = blast * (hot ? 1 : 0.711);
      flash.scale.setScalar((3.824 - 1.667 * blast) * (hot ? 1 : 0.746));
      star.material.opacity = blast;
      star.scale.setScalar(2.339 * (1 - 0.676 * blast));
      star.position.set(dx * 0.187, 0.064, dz * 0.187);
      for (const { sprite, delay, side, pace, spin } of mist) {
        const v = clamp((u - delay) * 1.143);
        const dist = (1 - (1 - v) ** 3) * pace;
        sprite.position.set(
          dx * dist + side * dz * v + v * 0.17,
          0.042 + v * (0.561 + pace * 0.553),
          dz * dist - side * dx * v,
        );
        sprite.scale.setScalar((0.389 + 2.949 * v) * (0.78 + pace));
        sprite.material.opacity = 0.532 * (1 - v) ** 2 * clamp(v / 0.071);
        sprite.material.rotation = spin + side * v;
      }
    };
    draw(0);
    view.timed(group, length, draw);
  }
  function scatter(view, p) {
    const shot = p.kind === "burst",
      hot = view.feedback === 2;
    const detour = p.kind === "return" || p.kind === "sever";
    const warm = p.kind === "fire";
    const power = shot ? 1.356 : detour ? 1.177 : warm ? 0.941 : 0.867;
    const n = ceil((hot ? 17 : 9) * power);
    const rand = Art.random(11751 + Math.round((p.z + 12) * 6 + (p.x + 7) * 139));
    const root = new T.Group(),
      particle = new T.Object3D(),
      tint = new T.Color();
    const chips = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), n);
    chips.frustumCulled = false;
    root.add(chips);
    const y = max(0.078, p.y),
      h = y - 0.064;
    const items = [];
    for (let i = 0; i < n; i++) {
      const angle = p.angle + (rand() - 0.5) * (warm ? 1.11 : 5.733);
      const speed = power * (warm ? 2.138 + rand() * 4.13 : 0.812 + rand() * 2.713);
      const vy = (rand() * 2.713 - 0.647) * power;
      const r = 0.027 + rand() * 0.052;
      const time = (vy + sqrt(vy * vy + 19.62 * h)) / 9.81;
      const bounce = (9.81 * time - vy) * (0.181 + rand() * 0.163);
      items.push({ angle, speed, vy, r, time, bounce, spin: rand() * 22 });
      const color = detour
        ? i % 2
          ? mint
          : ice
        : p.wood
          ? i % 3
            ? 0x9f623d
            : 0xe8b26a
          : i % 3
            ? yellow
            : white;
      chips.setColorAt(i, tint.set(color));
    }
    const hoop = new Strokes();
    hoop.ring(0.624, ink(detour ? returning : leading, 0.837, 1.15));
    const ringFx = hoop.mesh();
    ringFx.position.set(p.x, 0.136, p.z);
    ringFx.visible = !warm;
    root.add(ringFx);
    const span = 0.843;
    function draw(u) {
      const t = u * span,
        v = clamp(u / 0.416);
      ringFx.material.opacity = (1 - v) ** 2;
      ringFx.scale.setScalar(0.3 + (1 - (1 - v) ** 3) * power);
      for (const [i, q] of items.entries()) {
        const { angle, speed, vy, r, time, bounce, spin } = q;
        const air = min(time, t),
          after = max(0, t - time);
        const hop = min(after, (2 * bounce) / 9.81);
        const d = (air + 0.43 * hop + 0.036 * max(0, after - hop)) * speed;
        const height = t < time ? y + air * (vy - 4.905 * air) : 0.064 + hop * (bounce - 4.905 * hop);
        const size = r * clamp((1 - u) * 3.821);
        particle.position.set(p.x + sin(angle) * d, height, p.z + cos(angle) * d);
        particle.rotation.set((air + hop) * spin, angle, 0.087 * t * spin);
        particle.scale.set(0.279 * size, (p.wood ? 0.873 : 0.332) * size, (warm ? 2.188 : 1.328) * size);
        particle.updateMatrix();
        chips.setMatrixAt(i, particle.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
    }
    draw(0);
    view.timed(root, span, draw);
  }
  function event(view, p) {
    if (view.feedback === 0) return;
    if (p.kind === "fire") discharge(view, p);
    if (
      ["fire", "burst", "hooked", "secured", "return", "rail", "sever", "landing", "snuff"].includes(p.kind)
    )
      scatter(view, p);
  }
  const first = new WeakMap();
  function message(p, say, guard = "Shift") {
    if (p.kind === "colors") {
      say("白旗升起　·　折锚，断索，归港。", 1477);
      return;
    }
    const once = first.get(p.unit) || new Set();
    const teach = (text, span) => {
      if (once.has(p.kind)) return;
      once.add(p.kind);
      first.set(p.unit, once);
      say(text, span);
    };
    if (p.kind === "hook") teach("引铁钩撞上桅杆或绞盘，可扯开护甲", 1723);
    else if (p.kind === "recall") teach("倒卷钩从身后飞回 · 横移或回身按 " + guard, 931);
    else if (p.kind === "fuse") teach("朝炮口按 " + guard + " 精准架挡，铁弹会反射", 1571);
    else if (p.kind === "sweep") teach("贴近舰长，进青色内圈避开锚翼", 1129);
    else if (p.kind === "oath") say("披风展开　·　留意借桅冲锋", 1473);
    else if (p.kind === "gunner") say("炮长倒下　·　舷炮停火", 1438);
    else if (p.kind === "disarm") say("火捻熄灭　·　装填中断", 929);
    else if (p.kind === "foul") say(p.cable ? "铁索缠柱　·　追击舰长" : "铁钩卡死　·　追击舰长", 1013);
    else if (p.kind === "sever") say("断索脱身　·　追击舰长", 971);
    else if (p.kind === "broadside") say("铁弹命中军官　·　护甲震开", 1297);
    else if (p.kind === "crossed") say("炮长被锚钩拖走", 963);
  }
  return { field, event, message };
})();
