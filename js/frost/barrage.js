"use strict";
// Defenders and attackers share one flight model. Flight trails sample
// its parabola backwards and the warning rings follow its actual clock.
FrostFX.barrage = (() => {
  const { T, Form, tau, pi, lit, alloy, release } = Art,
    W = FrostBastion,
    O = FrostOrdnance,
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
    const R = FrostRam,
      q = a.ram,
      radius = R.radius + R.width;
    const lane = new T.Group(),
      front = new Strokes(),
      tail = new Strokes(),
      sides = new Strokes(),
      lip = new Strokes(),
      arrows = new Strokes();
    const edge = shape(0.948, 0xff3b1f),
      strips = 80;
    // Project the union of the seven cups against the knight. Use rigid
    // sections so replay can freeze the actual safe exit behind the bar.
    const x = (k) => (2 * k - 1) * radius;
    const section = (k) => R.envelope(x(k), R.width);
    front.band(strips, edge, (k, w) => [x(k), 0, section(k).front + w]);
    tail.band(strips, edge, (k, w) => [x(k), 0, section(k).back - w]);
    lip.band(strips, shape(0.63, 0xffce53), (k, w) => [
      (2 * k - 1) * R.radius,
      0.026,
      R.envelope((k * 2 - 1) * R.radius, 0).front + w,
    ]);
    const interval = section(1);
    for (const s of [-1, 1]) {
      sides.band(3, edge, (k, w) => [s * (radius + w), 0, k]);
      const n = Math.max(1, Math.ceil(a.move / 1.62));
      for (let i = 0; i < n; i++) {
        const z = ((i + 0.352) * a.move) / n;
        arrows.triangle(
          [1.021 * s, 0.02, z - 0.218],
          [0.621 * s, 0.02, z - 0.297],
          [0.083 * s, 0.02, z + 0.37],
          0xff9132,
          0.581,
        );
      }
    }
    const end = front.mesh(),
      back = tail.mesh(),
      rails = sides.mesh(),
      marks = arrows.mesh(),
      line = lip.mesh();
    lane.add(end, back, rails, marks, line);
    lane.userData.advance = (opacity) => {
      const from = q.travelled;
      // A block spends momentum, so even the furthest reachable boundary
      // can retreat. Never paint a lane the braked ram cannot reach.
      const to = q.resistance > 0 ? Math.min(q.move, from + (q.v * q.v) / (2 * q.resistance)) : q.move;
      end.position.z = to;
      back.position.z = line.position.z = from;
      rails.position.z = from + interval.back;
      rails.scale.z = Math.max(0.0001, to + interval.front - rails.position.z);
      marks.position.z = from + interval.front;
      marks.scale.z = Math.max(0.0001, (to - from) / Math.max(q.move, 0.0001));
      marks.visible = to - from > 0.747;
      end.material.opacity =
        back.material.opacity =
        rails.material.opacity =
        marks.material.opacity =
          opacity;
      line.material.opacity = 0.812 + 0.159 * Math.cos(28 * q.elapsed);
    };
    return lane;
  }

  // Project the actual upper and lower serrations on the floor.
  // The white tooth is the leading hand. The inner channel of a wide
  // close remains clear instead of displaying a solid damage sector.
  function paths(a) {
    const q = a.clutch;
    const f = new Strokes();
    const B = FrostBreakwater;
    const n = 26;
    for (const d of [-1, 1]) {
      const high = q.high && q.lead === d;
      const ring = Array.from({ length: n + 1 }, (_, j) => B.tips(0.25 + (0.661 * j) / n, d, q));
      for (let tooth = 0; tooth < 2; tooth++) {
        const k = tooth ? 0.038 : 0.076;
        const at = (j, w) => {
          const h = ring[j][tooth],
            v = ring[Math.min(n, j + 1)][tooth],
            u = ring[Math.max(0, j - 1)][tooth];
          const theta = Math.atan2(v.x - u.x, v.z - u.z);
          return [h.x + Math.cos(theta) * w, 0.012 * tooth, h.z - Math.sin(theta) * w];
        };
        f.band(
          n,
          [
            [-k * 4, 0xe22c21, 0],
            [-k, 0xff2e18, 0.39],
            [0, d === q.lead ? 0xffdb99 : 0xff8458, 0.89],
            [k, 0xff421f, 0.39],
            [k * 4, 0xe43518, 0],
          ],
          (u, w) => at(Math.round(u * n), w),
        );
        for (const j of [7, 15, 22])
          f.triangle(at(j, -k * 1.63), at(j, k * 1.63), at(j + 2, 0), high ? 0xffec77 : 0xff663d, 0.94);
      }
      if (high) {
        for (let i = 0; i < 2; i++) {
          const h = ring[13 + i * 3][0];
          f.triangle([h.x - 0.147, 0, h.z], [h.x + 0.147, 0, h.z], [h.x, 0.25, h.z], 0xffdb81, 0.938);
        }
      }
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
      const left = Math.max(0, clock.arrival - clock.elapsed);
      const u = left / clock.arrival;
      const parry = left <= 0.18;
      contracting.rotation.y = 2.38 * u;
      contracting.scale.setScalar(0.115 + 0.849 * u);
      fixed.material.color.set(parry ? 0xfff4c4 : 0xffffff);
      fixed.material.opacity = 0.634 + 0.182 * Math.cos(left * 26) + (parry ? 0.185 : 0);
    };
    return fixed;
  }
  function warning(g, e, a) {
    const alarm = new T.Group();
    if (a.kind === 0 || a.kind === 2) {
      const o = a.kind === 0 ? paths(a) : ram(a);
      alarm.add(o);
      alarm.userData.advance = () => {
        o.position.set(a.kind === 0 ? e.x : a.fromX, 0.132, a.kind === 0 ? e.z : a.fromZ);
        o.rotation.y = a.angle;
        const opacity = 0.829 + 0.164 * Math.cos(a.t * 27);
        if (a.kind === 2) o.userData.advance(opacity);
        else o.material.opacity = opacity;
      };
    } else {
      const sights = [];
      const targets = a.guns ?? (a.kind === 3 ? [...g.siege.gates.filter((q) => q.hp), g.h] : [a]);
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
  // The lip and rivets fit inside the swept radius. The speed line starts
  // at the fuse behind the casting to keep its leading face readable.
  function casting(f, r, c, hi) {
    const iron = alloy(0x38404b),
      band = alloy(0x995834),
      lip = alloy(0xe4b770);
    const ring = (paint, points, n = 24) =>
      f.turn(
        paint,
        0,
        0,
        0,
        points.map(([z, u]) => [r * z, r * u]),
        1,
        n,
        pi / 2,
      );
    const profile = Array.from({ length: 17 }, (_, i) => {
      const angle = pi * (i / 16 - 0.5);
      return [0.943 * Math.sin(angle), 0.943 * Math.cos(angle)];
    });
    ring(iron, profile);
    ring(band, [
      [-0.185, 0.923],
      [-0.142, 0.962],
      [0.142, 0.962],
      [0.185, 0.923],
    ]);
    for (const side of [1, -1]) {
      const z = side * r;
      f.hoop(lip, 0, 0, 0.13 * z, 0.957 * r, 0.019 * r, 0, 0, 0, 26);
      f.hoop(lit(c), 0, 0, 0.478 * z, 0.821 * r, 0.043 * r, 0, 0, 0, 26);
      f.hoop(band, 0, 0, 0.55 * z, 0.784 * r, 0.045 * r, 0, 0, 0, 26);
      f.hoop(lip, 0, 0, 0.822 * z, 0.49 * r, 0.045 * r, 0, 0, 0, 20);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10,
        x = Math.cos(a),
        y = Math.sin(a);
      f.rock(lip, 0.958 * r * x, 0.958 * r * y, 0, 0.093 * r, 0.093 * r, 0.105 * r);
      if (i % 2 === 0) continue;
      f.sweep(
        band,
        [-0.794, -0.62, -0.414, -0.276, 0, 0.276, 0.414, 0.62, 0.794].map((z) => {
          const q = r * Math.sqrt(0.94 ** 2 - z ** 2);
          return [q * x, q * y, z * r, 0.042 * r];
        }),
        5,
      );
    }
    ring(band, [
      [0.823, 0.436],
      [0.91, 0.345],
      [0.944, 0.31],
      [0.944, 0.223],
      [0.876, 0.185],
    ]);
    ring(lit(c), [
      [0.908, 0.24],
      [0.961, 0.196],
      [0.971, 0.103],
    ]);
    ring(
      lit(hi),
      [
        [0.962, 0.106],
        [0.98, 0.071],
        [0.986, 0],
      ],
      12,
    );
    ring(
      lip,
      [
        [-0.945, 0.27],
        [-0.88, 0.331],
        [-0.834, 0.36],
      ],
      12,
    );
    ring(
      lit(c),
      [
        [-0.973, 0.11],
        [-0.966, 0.218],
        [-0.943, 0.246],
      ],
      12,
    );
    f.glow(0, 0, -r, c, 4.62 * r, 0.69);
    f.glow(0, 0, -r, hi, 1.71 * r, 0.52);
  }
  function shot(p) {
    const group = new T.Group(),
      f = new Form(),
      k = p.kind,
      c = p.returning ? 0xffbd54 : !k ? [fire[0], 0xf87830, 0x73e3ce][p.load] : fire[k],
      hi = p.returning ? 0xffffdc : core[k];
    const size = k === 4 ? p.r : [0.031, 0.13, 0.219, 0.143][k];
    if (k === 0) {
      Art.quarrel(f, p.load);
    } else {
      if (k === 4) casting(f, size, c, hi);
      else if (k === 2) {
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
      if (k !== 4) f.glow(0, 0, 0, c, size * 7.67, 0.887);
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
    if (!k || k === 4) for (const tint of profile) tint[2] *= k ? 0.614 : 0.265;
    row.band(parts, profile, () => [0, 0, 0]);
    const mesh = row.mesh(),
      pos = mesh.geometry.getAttribute("position");
    pos.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh, orb);
    const marker = k === 4 && !p.returning ? approaching(O.blast, p) : null;
    group.userData.orb = orb;
    if (marker) group.add(marker);
    const { x: sx, y: sy, z: sz } = (k !== 4 && muzzles.get(p)) || { x: p.sx, y: p.sy, z: p.sz };
    const duration = k === 4 ? p.duration : p.life;
    const dt = Math.min(k === 4 ? (p.returning ? 0.054 : 0.186) : k ? 0.37 : 0.108, duration * 0.73);
    group.userData.advance = (view) => {
      if (marker) {
        marker.userData.advance();
        marker.position.set(p.tx, 0.159, p.tz);
      }
      const phase = k === 4 ? p.elapsed / duration : 1 - p.left / p.life,
        dx = p.tx - sx,
        dz = p.tz - sz;
      view.camera.getWorldDirection(eye);
      for (let j = 0; j <= parts; j++) {
        const q = j / parts;
        const u = phase - Math.min(phase, dt / duration) * (1 - q);
        if (!k) direction.set(p.vx, p.vy, p.vz).normalize();
        else if (k === 4) direction.set(p.vx, p.vy - O.gravity * u * duration, p.vz).normalize();
        else direction.set(dx, p.end - sy + 4 * (1 - 2 * u) * W.lift[k], dz).normalize();
        right
          .crossVectors(direction, eye)
          .normalize()
          .multiplyScalar(size * (k === 4 ? 0.046 + 0.877 * q : 0.11 + 1.861 * q));
        const { x, y, z } =
          k === 4
            ? O.at(p, u * duration)
            : !k
              ? j === parts
                ? p
                : W.quarrel.trail(p, u * duration)
              : {
                  x: sx + dx * u,
                  z: sz + dz * u,
                  y: sy + (p.end - sy) * u + 4 * u * (1 - u) * W.lift[k],
                };
        if (j === parts) orb.position.set(x, y, z);
        for (let m = 0; m < profile.length; m++) {
          const w = profile[m][0];
          const back = k === 4 ? size * q * 0.94 : 0;
          pos.setXYZ(
            j * profile.length + m,
            x + right.x * w - back * direction.x,
            y + right.y * w - back * direction.y,
            z + right.z * w - back * direction.z,
          );
        }
      }
      pos.needsUpdate = true;
      if (!k) {
        const roll = W.quarrel.roll(p);
        orb.rotation.set(-Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), Math.atan2(p.vx, p.vz), roll, "YXZ");
      } else {
        orb.quaternion.setFromUnitVectors(forward, direction);
        orb.rotateZ(k === 4 ? p.elapsed * (p.returning ? -21.2 : 11.8) : phase * 7.99);
      }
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
      if (g.siege?.muster) for (const p of g.siege.muster.flights) use(p, () => Art.parapet.shot(p));
      for (const p of g.siege?.flights ?? g.practice?.sluice?.flights ?? [])
        use(p.returning ? p.contact : p, () => shot(p));
      for (const e of g.enemies) {
        if (e.aim) use(e.aim, () => warning(g, e, e.aim));
        const line = e.hobbled;
        if (line && e.hp > 0) use(line, () => Art.mooring(view.units.get(e), line));
      }
    }
    for (const [key, old] of saved)
      if (!alive.has(key)) {
        release(old);
        saved.delete(key);
      }
  }
  // Lazy, shared, tile-free powder cloud. Each octave disturbs the edge
  // and the interior density. Sprite normals follow the review camera too.
  let vapour;
  function grains() {
    if (vapour) return vapour;
    vapour = Art.texture(128, (ctx, n) => {
      const rand = Art.random(81803);
      const fields = [4, 9, 17, 31, 73].map((k) => {
        const seeds = Array.from({ length: (k + 1) ** 2 }, () => rand() - 0.5);
        const blend = (a, b, k) => a + (b - a) * k * k * (3 - 2 * k);
        return (x, y) => {
          const i = (x * k) | 0,
            j = (y * k) | 0,
            start = j * (k + 1) + i;
          return blend(
            blend(seeds[start], seeds[start + 1], x * k - i),
            blend(seeds[start + k + 1], seeds[start + k + 2], x * k - i),
            y * k - j,
          );
        };
      });
      const img = ctx.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const x = ((i % n) + 0.5) / n,
          y = (((i / n) | 0) + 0.5) / n;
        const r = 2 * Math.hypot(x - 0.5, y - 0.5);
        let gas = 0,
          weight = 0.89;
        for (const f of fields) {
          gas += weight * f(x, y);
          weight *= 0.631;
        }
        const a = Math.max(0, 1 - r);
        const tone = 222 + gas * 83;
        img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = tone;
        img.data[4 * i + 3] =
          255 * Math.max(0, Math.min(1, a * 1.65 + gas * 0.753 - 0.17)) * Math.min(1, a * 5.4);
      }
      ctx.putImageData(img, 0, 0);
    });
    return vapour;
  }
  function exhaust(view, p, mark = null) {
    const { x, y, z } = mark ?? { x: p.sx, y: p.sy, z: p.sz };
    const rand = Art.random(Math.abs(Math.floor(x * 11781 + z * 4378 + y * 1103)) + 192);
    const timber = mark?.gate?.material === "wood";
    const dir = mark
      ? new T.Vector3(mark.gate?.nx ?? 0, 0.56, mark.gate?.nz ?? 0).normalize()
      : new T.Vector3(p.vx, p.vy, p.vz).normalize();
    const basis = new T.Quaternion().setFromUnitVectors(forward, dir);
    const clouds = new T.Group(),
      life = mark ? 0.536 : 0.829;
    const warm = new T.Color(timber ? 0xffbf7d : mark ? 0xffd29a : 0xffcc94);
    const faded = new T.Color(timber ? 0xab7d55 : mark ? 0x867c79 : 0x7e7a85);
    const density = mark ? 0.66 : 0.82;
    const n = mark ? 4 : p.owner.kind === 2 ? 5 : 7;
    const plumes = [];
    for (let j = 0; j < n; j++) {
      const m = new T.SpriteMaterial({ map: grains(), transparent: true, opacity: 0, depthWrite: false });
      m.userData.sharedMap = true;
      const sprite = new T.Sprite(m),
        a = j * 2.4 + rand(),
        s = 0.55 + rand() * 0.75;
      const k = (j + 0.22 * rand()) / n;
      const push = new T.Vector3(
        Math.cos(a) * (0.076 + 0.34 * k),
        Math.sin(a) * (0.076 + 0.34 * k),
        0.24 + 1.152 * k,
      ).applyQuaternion(basis);
      plumes.push({ sprite, push, a, s, speed: rand() * 2 - 1, delay: (1 - k) * 0.119 });
      clouds.add(sprite);
    }
    clouds.position.set(x, y, z);
    clouds.userData.powder = true;
    view.timed(clouds, life, (u) => {
      for (const q of plumes) {
        const t = Math.max(0, (u - q.delay) / (1 - q.delay));
        const spread = (1 - Math.exp(-6 * t)) * (mark ? 0.642 : 0.979);
        const { sprite: o } = q;
        o.position.copy(q.push).multiplyScalar(spread);
        o.position.y += t * t * 0.69 * q.s;
        o.position.x += t * 0.18;
        o.scale.setScalar((0.203 + 1.41 * Math.sqrt(t)) * q.s * (mark ? 0.635 : 1));
        o.material.rotation = q.a + q.speed * t;
        o.material.opacity = density * Math.min(1, t * 12.7) * (1 - t) ** 1.64;
        o.material.color.copy(faded).lerp(warm, Math.exp(-12.47 * t));
      }
    });
    if (mark) return;

    const f = new Strokes(),
      cone = new T.Group();
    cone.position.set(x, y, z);
    cone.quaternion.copy(basis);
    // Hot powder clears the mouth in a tapered cone, then the cold
    // cloud continues past the gun as the barrel slides back.
    for (let j = 0; j < 13; j++) {
      const a = (tau * j) / 13,
        s = Math.sin(a),
        c = Math.cos(a);
      const nose = 0.318 + rand() * 0.491;
      const spread = 0.08 + rand() * 0.223;
      f.triangle(
        [0.09 * c + 0.059 * s, 0.09 * s - 0.059 * c, 0.006],
        [0.09 * c - 0.059 * s, 0.09 * s + 0.059 * c, 0.006],
        [spread * c, spread * s, nose],
        j % 3 ? 0xff7c23 : 0xffe88a,
        0.737,
      );
    }
    const hot = f.mesh(),
      core = Art.halo(0xffd9a1, 1.38, 0.818);
    cone.add(hot, core);
    core.position.z = 0.129;
    view.timed(cone, 0.112, (t) => {
      hot.scale.set(0.72 + t * 0.82, 0.72 + t * 0.82, 0.238 + Math.sin(t * 2.14));
      hot.material.opacity = (1 - t) ** 1.52;
      core.material.opacity = (1 - t) ** 2 * 0.927;
    });

    const sparks = new Strokes(),
      paths = [];
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        d = 0.546 + rand() * 2.37;
      const v = new T.Vector3(d * Math.cos(a), d * Math.sin(a), 2.27 + rand() * 6.31).applyQuaternion(basis);
      const axis = new T.Vector3(Math.sin(a), -Math.cos(a), 0).applyQuaternion(basis);
      paths.push({ v, axis, l: 0.252 + rand() * 0.221, w: 0.006 + rand() * 0.009 });
      sparks.triangle([0, 0, 0], [0, 0, 0], [0, 0, 0], i % 2 ? 0xff8527 : 0xffd788, 0.92);
    }
    const mesh = sparks.mesh(),
      pos = mesh.geometry.attributes.position;
    mesh.position.set(x, y, z);
    pos.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    view.timed(mesh, 0.477, (t) => {
      for (const [i, q] of paths.entries()) {
        const age = Math.min(q.l, t * 0.477),
          tail = Math.max(0, age - 0.027);
        const { v, axis } = q,
          w = q.w * (1 - (age / q.l) ** 3);
        const a = (1 - Math.exp(-3.72 * age)) / 3.72,
          b = (1 - Math.exp(-3.72 * tail)) / 3.72;
        for (const d of [-1, 1])
          pos.setXYZ(
            i * 3 + (d === 1 ? 1 : 0),
            v.x * a + d * w * axis.x,
            v.y * a + d * w * axis.y - 0.5 * O.gravity * age * age,
            v.z * a + d * w * axis.z,
          );
        pos.setXYZ(i * 3 + 2, v.x * b, v.y * b - 0.5 * O.gravity * tail * tail, v.z * b);
      }
      mesh.material.opacity = (1 - t) ** 0.691;
      pos.needsUpdate = true;
    });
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
    if (type === "watchLoose" && !p.log) {
      blaze(view, p.sx, p.sy, p.sz, 0, 0.165, true);
    } else if (type === "watchStrike") {
      const { x, y, z } = p.spot;
      blaze(view, x, y, z, 0, p.log ? 0.358 : 0.217, true);
    } else if (type === "urgeGate") {
      blaze(view, p.x, 0.18, p.z, 0, 1.705);
    } else if (type === "braceGate") {
      const gate = p.gate;
      blaze(view, gate.x, 0.719, gate.z - 0.314, 1, 0.524, true);
      if (p.saved && !view.pc?.numbers)
        view.text.push({ x: gate.x, z: gate.z + 0.629, t: 0, side: -17, s: (p.plate ? "披膊拦炮　挡 " : "架板　挡 ") + p.saved, c: "#9ee7ff" });
    } else if (type === "launchGate") {
      const hostile = p.kind === 4,
        k = p.kind,
        size = [0.471, 0.861, 1.179, 0.75, 0.88][k];
      tip.set(p.sx, p.sy, p.sz);
      if (!hostile) {
        if (k === 0) tip.set(p.bolt.aim.start.x, p.bolt.aim.start.y, p.bolt.aim.start.z);
        else view.monuments?.userData.muzzle?.(p.owner, tip);
        muzzles.set(p, tip.clone());
      }
      if (hostile) exhaust(view, p);
      else blaze(view, tip.x, tip.y, tip.z, k, size, true);
    } else if (type === "quarrelStrike") {
      const actor = view.units.get(p.e);
      const seat = Art.carapace.pin(p.spot);
      if (seat) seat.joint.localToWorld(tip.copy(seat.at));
      else tip.set(p.x, p.y, p.z);
      blaze(view, tip.x, tip.y, tip.z, p.load === 2 ? 3 : 0, p.pass ? 0.206 : 0.371, true);
      if (!p.pass && p.load !== 2 && actor) {
        const bolt = Art.fixture(actor, p);
        const life = p.e.hp > 0 ? 1.474 : p.e.kind === 2 ? 0.884 : 0.656;
        view.timed(bolt, life, (u) => {
          bolt.userData.set(u * life);
          bolt.scale.setScalar(Math.min(1, (1 - u) * 7.57));
        });
      }
    } else if (type === "cutMooring") {
      const moored = view.barrage.get(p.line);
      if (moored) {
        view.barrage.delete(p.line);
        for (const post of p.line.posts)
          blaze(view, post.x, 0.236, post.z, 3, p.reason === "overload" ? 0.458 : 0.251, true);
        view.timed(moored, 0.23, (u) => moored.userData.advance(view, u));
      }
    } else if (type === "moorCarapace") {
      for (const post of p.line.posts) blaze(view, post.x, 0.136, post.z, 3, 0.279, true);
    } else if (type === "roundReturned") {
      blaze(view, p.x, p.y, p.z, 0, 0.38, true);
    } else if (type === "landGate") {
      if (!p.kind) {
        if (!p.impact && p.y < 0.35) blaze(view, p.x, p.y, p.z, 0, 0.287, true);
        return;
      }
      if (p.kind === 4 && p.contact?.kind !== "land") {
        if (p.contact?.gate) exhaust(view, p, p.contact);
        // The shield, hull or plank owns the sparks at actual contact.
        // Keep the violet flash small enough to see the first reaction.
        blaze(view, p.x, p.y, p.z, p.returning ? 0 : 4, p.contact?.held ? 0.29 : 0.482, true);
        return;
      }
      blaze(
        view,
        p.x,
        p.y,
        p.z,
        p.kind,
        p.kind === 4 ? 2.28 : p.kind === 3 ? 1.28 : W.engines[p.kind].area || 0.644,
      );
    } else if (type === "ramGate") {
      const m = p.mark;
      exhaust(view, p, { ...m.landing, gate: m.gate });
    } else if (type === "endRam" && p.mark?.parry) {
      const a = p.mark.landing;
      blaze(view, a.x, a.y, a.z, 0, 0.388, true);
    } else if (type === "hitGate" || type === "repairGate") {
      const { target: q, n } = p,
        heal = type === "repairGate",
        gone = !q.hp;
      if (!p.claw || gone) view.pulse(q, heal ? 0x76ffad : 0xff3e1c, gone ? 2.87 : 1.38);
      if (!heal && (!p.claw || gone)) view.sparks(q, 0xff8a29, gone ? 52 : 13);
      if (gone || !view.pc?.numbers)
        view.text.push({
          x: q.x,
          z: q.z,
          t: 0,
          side: 0,
          s: gone ? (q.drill ? "木闸" : W.names[q.id]) + "破损" : (heal ? "修复 +" : "闸门 −") + n,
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
      else if (e.hobbled) label(e.hobbled.tension > 0.81 ? "锚索绷紧" : "锚索牵制", x, y - 6, "#8df4db", 12);
      else if (e.lured > 0) label("追击", x, y - 6, "#7cf7ec", 12);
      else if (e.slow > 0 && e.kind !== 2) label("缓速", x, y - 6, "#91e8ff", 11);
    }
    // A broadside can carry four warnings. Call the nearest danger above
    // the knight once. The floor rings keep showing the separate fuses.
    let cue = null;
    for (const p of s.flights) {
      const a = O.forecast(g, p);
      if (a && a.left <= 0.624 && (!cue || a.left < cue.left)) cue = a;
    }
    if (cue) {
      const { left, kind } = cue;
      const tall = FrostBrace.elevation(g.art.brace) > 0.53;
      const hold = g.art.brace.raised;
      const warning =
        kind === "blast"
          ? "避开爆风"
          : kind === "dodge"
            ? "侧身闪避"
            : kind === "high"
              ? hold && tall
                ? "保持高架"
                : "抬盾截弹 ↑"
              : hold
                ? tall
                  ? "放平盾面 ↓"
                  : "平架迎弹"
                : left <= 0.167
                  ? "现在架反"
                  : "准备架挡";
      const [x, y] = view.project(g.h, 2.46);
      label(warning, x, y - 9, left <= 0.178 ? "#fff4a3" : "#ffc7d5", 14);
    }
  }
  return { step, event, labels, shot };
})();
