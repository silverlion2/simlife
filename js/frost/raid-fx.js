"use strict";
// All fixtures and telegraphs live in warehouse metres. In particular the
// director never lerps a projectile past a wall while the simulation waits.
FrostFX.raid = (() => {
  const { T, Form, tau, pi, tile, alloy, lit, release, random } = Art;
  const { Strokes } = FrostFX,
    R = FrostRaidCombat;
  const { max, min, sin, cos, abs, atan2, hypot } = Math;
  const clamp = (t) => max(0, min(1, t));
  const iron = alloy(0x434e59),
    brass = alloy(0xc89451),
    silver = alloy(0xffedc7);
  const timber = tile(0, 0x78412b),
    rope = tile(0, 0xd19252),
    black = tile(0, 0x201b1a);
  const amber = lit(0xff972d),
    birch = tile(0, 0xe6b373);
  const sides = [-1, 1];
  function groundStroke(stroke, y) {
    const o = stroke.mesh(false);
    o.position.y = y;
    o.renderOrder = 4;
    return o;
  }
  // Paired, opposed wedges leave a narrow lane in the center for the
  // actual crossbow quarrel. A rising front times the end of the draw.
  function tell(width, heavy = false) {
    const f = new Strokes();
    const color = heavy ? 0xff5028 : 0xff8537;
    f.band(
      1,
      [
        [-1.13, 0xc4170d, 0],
        [-0.94, color, 0.71],
        [-0.88, 0xffbf57, 0.96],
        [-0.8, 0xbb1610, 0.56],
        [0, 0x8f130d, 0.12],
        [0.8, 0xbb1610, 0.56],
        [0.88, 0xffbf57, 0.96],
        [0.94, color, 0.71],
        [1.13, 0xc4170d, 0],
      ],
      (t, w) => [w * width, 0, t]
    );
    for (const side of sides)
      for (let j = 0; j < 4; j++) {
        const v = 0.963 - j * 0.244;
        f.triangle(
          [side * 0.88 * width, 0.007, v - 0.049],
          [side * 0.88 * width, 0.007, v],
          [side * 0.19 * width, 0.007, v + 0.033],
          0xffbc71,
          0.94
        );
      }
    const o = groundStroke(f, 0.119);
    o.userData.danger = true;
    return o;
  }
  function arc() {
    const f = new Strokes();
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      f.ring(
        0.69,
        [
          [-0.053, 0xff932e, 0.1],
          [-0.026, 0xffeb88, 0.84],
          [0, 0xffac34, 0.96],
          [0.027, 0xf79223, 0],
        ],
        a,
        0.37
      );
    }
    return groundStroke(f, 0.125);
  }
  function guide() {
    const line = new Strokes();
    for (const side of sides) {
      const p = side * 1.288;
      const start = line.positions.length;
      line.ring(
        0.173,
        [
          [-0.035, 0x8dddf2, 0.82],
          [0.004, 0xedfffd, 0.97],
          [0.08, 0x78fff7, 0],
        ],
        0,
        tau
      );
      // Move just this endpoint, leaving the two brass inlays apart.
      for (let i = line.positions.length - 3; i >= start; i -= 3) line.positions[i] += p;
      for (let j = 0; j < 5; j++) {
        const x = side * (j * 0.213 + 0.054);
        line.band(
          1,
          [
            [-0.046, 0x8be9ff, 0],
            [-0.016, 0x89ecff, 0.92],
            [0.016, 0xf7fbff, 0.9],
            [0.046, 0x89efff, 0],
          ],
          (t, w) => [x + t * side * 0.142, 0, w]
        );
      }
    }
    return groundStroke(line, 0.104);
  }
  function cable() {
    const stake = new Form(),
      wire = new Form();
    for (const s of sides) {
      const x = 1.294 * s;
      stake.turn(
        iron,
        x,
        0,
        0,
        [
          [0.01, 0.142],
          [0.063, 0.164],
          [0.129, 0.111],
          [0.413, 0.068],
          [0.438, 0.102],
          [0.483, 0.091],
          [0.519, 0.066],
        ],
        1,
        9
      );
      for (const y of [0.126, 0.355, 0.459]) stake.rod(brass, x, y, 0, 0.113, 0.034, 0.113);
      for (const z of sides)
        stake.beam(iron, [x, 0.289, 0.028 * z], [x + s * 0.126, 0.052, 0.2 * z], 0.062);
      stake.hoop(brass, x, 0.318, 0, 0.095, 0.021);
      stake.box(amber, x, 0.51, 0, 0.098, 0.031, 0.098);
      for (let i = 0; i < 4; i++) stake.hoop(rope, x, 0.255 + i * 0.028, 0, 0.087, 0.013, pi / 2);
      stake.glow(x, 0.543, 0, 0xffb249, 0.62, 0.55);
    }
    // Three right-hand strands sag to the wheel hub. Catch light at the
    // two ends and along alternating wire ridges, even in the wide camera.
    for (let j = 0; j < 3; j++) {
      const path = [];
      for (let i = 0; i <= 76; i++) {
        const t = i / 76,
          a = t * tau * 12 + (j * tau) / 3;
        path.push([2.558 * (t - 0.5), 0.32 - 0.437 * t * (1 - t) + sin(a) * 0.02, cos(a) * 0.02, 0.022]);
      }
      wire.sweep([silver, brass, iron][j], path, 5);
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.243,
        y = 0.21 + 0.067 * x * x;
      wire.beam(i ? brass : amber, [x - 0.043, y, 0], [x + 0.043, y, 0], 0.111, 0.105, true);
      if (i % 2 === 0) wire.box(silver, x, y, 0.011, 0.083, 0.155, 0.043, 0, 0, pi / 4);
    }
    const root = new T.Group(),
      body = stake.bake(),
      cord = wire.bake();
    root.add(body, cord);
    return { root, body, cord };
  }
  function swivel(side) {
    const origin = R.A.gun(side);
    const body = new Form(),
      limbs = new Form(),
      string = new Form();
    const post = new T.Group();
    post.position.set(origin.x, origin.y, origin.z);
    body.turn(
      iron,
      0,
      0,
      0,
      [
        [-1.095, 0.266],
        [-0.915, 0.21],
        [-0.873, 0.127],
        [-0.329, 0.112],
        [-0.264, 0.231],
        [-0.206, 0.228],
        [-0.179, 0.197],
      ],
      1,
      12
    );
    body.rod(brass, 0, -0.227, 0, 0.26, 0.047, 0.26);
    for (const d of sides) {
      limbs.box(timber, d * 0.128, -0.16, 0.118, 0.11, 0.143, 1.543);
      limbs.box(iron, d * 0.112, -0.077, 0.175, 0.064, 0.073, 1.236);
      limbs.beam(brass, [d * 0.189, -0.19, -0.297], [d * 0.923, 0.015, 0.288], 0.036);
      limbs.beam(iron, [0, 0, 0.57], [d * 0.661, 0.03, 0.407], 0.121, 0.127);
      limbs.beam(iron, [d * 0.661, 0.03, 0.406], [d * 0.975, 0.056, 0.236], 0.086, 0.091);
      limbs.beam(brass, [d * 0.949, 0.053, 0.251], [d * 0.992, 0.058, 0.213], 0.102, 0.104);
      limbs.rod(brass, d * 0.237, -0.103, -0.477, 0.146, 0.064, 0.146, 0, 0, pi / 2);
      string.beam(birch, [d * 0.975, 0.056, 0], [0, 0.012, -0.731], 0.021);
    }
    limbs.box(brass, 0, -0.062, 0.575, 0.385, 0.12, 0.074);
    const rot = limbs.bake();
    const spool = string.bake();
    spool.position.z = 0.236;
    rot.add(spool);
    post.add(body.bake(), rot);
    let recoil = 1,
      angle = atan2(-origin.x, -9 - origin.z);
    const tellers = [tell(0.255), tell(0.271), tell(0.255)];
    const lamp = Art.halo(0xff7532, 1.49, 0.49);
    lamp.position.set(0, 0.125, 0.726);
    rot.add(lamp);
    return {
      post,
      tellers,
      update(r, dt) {
        const deck = r.cover?.side === side ? r.cover : null;
        recoil = clamp(recoil + dt * 1.62);
        for (let i = 0; i < 3; i++) {
          const line = tellers[i];
          line.visible = !!deck;
          if (!deck) continue;
          const ray = deck.rays[i];
          const start = abs((ray.x - side * 1.683) / sin(ray.angle));
          const a = R.A.project(ray, start);
          line.position.set(a.x, 0.114, a.z);
          line.rotation.y = ray.angle;
          line.scale.z = abs(3.366 / sin(ray.angle));
          line.material.opacity = 0.43 + 0.57 * clamp(1 - deck.left / deck.time);
        }
        if (deck) {
          const a = deck.angle - angle;
          angle += atan2(sin(a), cos(a)) * min(1, dt * 16);
        }
        rot.rotation.y = angle;
        rot.rotation.x = -0.133 * sin(pi * recoil) * Math.exp(-recoil);
        spool.scale.z = 0.097 + 0.903 * recoil;
        lamp.visible = !!deck || recoil < 0.25;
        lamp.material.opacity = deck
          ? 0.93 - 0.51 * clamp(deck.left / deck.time)
          : 0.93 * clamp(1 - recoil * 4);
      },
      shot() {
        recoil = 0;
      },
    };
  }
  function bolt() {
    const f = new Form();
    f.beam(birch, [0, 0, -0.791], [0, 0, -0.104], 0.038, 0.038, true);
    f.turn(
      silver,
      0,
      0,
      0,
      [
        [-0.18, 0.024],
        [-0.158, 0.027],
        [-0.14, 0.054],
        [-0.013, 0.009],
        [0, 0.002],
      ],
      1,
      6,
      pi / 2
    );
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3,
        c = 0.075 * cos(a),
        s = 0.075 * sin(a);
      f.face(i ? brass : silver, [
        [0, 0, -0.564],
        [c, s, -0.684],
        [c, s, -0.788],
        [0, 0, -0.766],
      ]);
    }
    const tip = f.glow(0, 0, -0.155, 0xffb04f, 0.47, 0.82);
    const stem = f.bake();
    const streak = new Strokes();
    for (let i = 0; i < 2; i++) {
      streak.band(
        7,
        [
          [-0.088, 0xff7530, 0],
          [-0.014, 0xffbd4b, 0.68],
          [0, 0xfff3bf, 0.95],
          [0.014, 0xffde6b, 0.76],
          [0.088, 0xff8626, 0],
        ],
        (t, w) => [i ? 0 : (1 - t) * w, i ? (1 - t) * w : 0, -0.143 - 1.449 * t]
      );
    }
    const trail = streak.mesh();
    stem.add(trail);
    return { stem, trail, tip };
  }
  // Each chip is a wedge tumbling around its long grain. One instanced
  // draw per impact. Keep the projectile and hammer paths unobstructed.
  function splinters(view, p, y, angle, power, wood = true) {
    if (!view.feedback) return;
    const seed = (p.x * 10493 + p.z * 3853 + view.game.time * 911) | 0;
    const rng = random(seed);
    const count = Math.ceil((view.feedback === 2 ? 22 : 14) * power);
    const stock = new T.ConeGeometry(1, 1, 4);
    const m = new T.MeshStandardMaterial({
      roughness: wood ? 0.806 : 0.38,
      metalness: wood ? 0.084 : 0.61,
    });
    const chips = new T.InstancedMesh(stock, m, count);
    chips.frustumCulled = false;
    chips.position.set(p.x, y, p.z);
    const obj = new T.Object3D(),
      color = new T.Color();
    const bits = Array.from({ length: count }, (_, i) => {
      const phi = angle + (rng() - 0.5) * 2.637,
        speed = (1.296 + rng() * 2.275) * power;
      const vy = (0.389 + rng() * 3.569) * power;
      const t = (vy + Math.sqrt(vy * vy + 2 * 9.81 * max(y - 0.033, 0))) / 9.81;
      chips.setColorAt(
        i,
        color.setHex(
          wood ? [0xa15a2b, 0x663d25, 0xe4ac66, 0xf6cc8f][i % 4] : [0x394653, 0xe4b16e, 0x697780][i % 3]
        )
      );
      return {
        t,
        s: sin(phi) * speed,
        c: cos(phi) * speed,
        vy,
        roll: rng() * tau,
        spin: 4 + rng() * 15,
        size: (0.012 + rng() * 0.043) * power,
        span: wood ? 2.4 + rng() * 4.3 : 1 + rng() * 2.4,
      };
    });
    const apply = (u) => {
      const t = u * 1.419;
      for (let i = 0; i < count; i++) {
        const b = bits[i],
          after = max(0, t - b.t);
        const dist = min(t, b.t) + min(0.24, after) * 0.26;
        const lift = after
          ? 0.033 + max(0, after * (0.18 * (9.81 * b.t - b.vy) - 4.905 * after))
          : max(0.027, y + t * (b.vy - 4.905 * t));
        obj.position.set(b.s * dist, lift - y, b.c * dist);
        const size = b.size * clamp((1 - u) * 4.8);
        obj.rotation.set(
          b.spin * dist,
          b.roll + 0.61 * b.spin * dist,
          after > 0.116 ? pi / 2 : b.roll + dist * 4.26
        );
        obj.scale.set(size, b.span * size, size * 0.632);
        obj.updateMatrix();
        chips.setMatrixAt(i, obj.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
    };
    apply(0);
    view.timed(chips, 1.419, apply);
  }
  // A snapped half-rope springs back to its stake before falling. Its
  // two halves share the last sagged position of the intact centre joint.
  function recoil(view, p) {
    if (!view.feedback) return;
    for (const side of sides) {
      const f = new Form();
      f.sweep(
        rope,
        Array.from({ length: 17 }, (_, i) => {
          const t = i / 16;
          return [-side * 1.29 * t, -0.112 * t * (2 - t), 0.009 * sin(t * 16), 0.036];
        }),
        7
      );
      const end = f.bake();
      const anchor = new T.Group();
      anchor.position.set(p.x + side * cos(p.angle) * 1.294, 0.316, p.z - side * sin(p.angle) * 1.294);
      anchor.rotation.y = p.angle;
      anchor.add(end);
      view.timed(anchor, 0.754, (u) => {
        const t = clamp(u * 1.12);
        end.rotation.z = -side * (0.35 * sin(pi * t) - 0.155 * t);
        end.rotation.y = side * (1.046 * (1 - (1 - t) ** 3) + 0.24 * sin(t * tau));
        anchor.position.y = 0.315 - 0.168 * t * t;
        end.scale.setScalar(clamp((1 - u) * 5));
      });
    }
  }
  function warning() {
    const root = new T.Group();
    const stock = [tell(0.38), tell(0.254), tell(0.658, true), tell(0.56, true)];
    const rush = arc();
    root.add(...stock, rush);
    function paint(r, e) {
      const w = e.wind,
        a = e.plunderState.action;
      const id = a === "thrust" ? 0 : a === "bolt" ? 1 : a === "rush" ? 2 : 3;
      const line = stock[id];
      for (const s of stock) s.visible = s === line;
      const range = w.range;
      const obstacle = R.D.obstacle(r.map, e, w, 0.056);
      const length = obstacle ? min(range, obstacle.at) : range;
      const start = id >= 2 ? 0.92 : 0.26;
      root.rotation.y = e.angle;
      root.position.set(e.x, 0, e.z);
      line.position.z = start;
      line.scale.z = max(0.01, length - start);
      line.material.opacity = 0.467 + 0.53 * (1 - clamp(w.t / w.max));
      rush.visible = id >= 2;
      rush.position.z = length;
      rush.scale.setScalar(0.74 + 0.58 * clamp(w.t / w.max));
    }
    return { root, paint };
  }
  function create(view) {
    const g = view.game,
      r = g.raid;
    const root = new T.Group(),
      rope = cable(),
      post = guide();
    const decks = sides.map(swivel);
    root.add(rope.root, post);
    for (const d of decks) root.add(d.post, ...d.tellers);
    view.scene.add(root);
    const signs = [],
      shots = [];
    const update = (dt) => {
      const t = g.time,
        p = R.preview(g);
      post.visible = !!p && p.range <= 4.12;
      if (post.visible) {
        post.position.set(p.x, 0.101, p.z);
        post.rotation.y = p.angle;
        post.material.opacity = view.feedback ? 0.64 + sin(t * 3.69) * 0.15 : 0.72;
      }
      const c = r.cable;
      rope.root.visible = !!c;
      if (c) {
        rope.root.position.set(c.x, 0.028, c.z);
        rope.root.rotation.y = c.angle;
        const k = view.feedback ? clamp(c.age / 0.174) : 1;
        rope.body.scale.y = 0.05 + 0.95 * (1 - (1 - k) ** 3);
        rope.cord.scale.y = 0.13 + 0.87 * k + 0.18 * sin(k * pi);
        rope.cord.scale.x = 0.94 + 0.06 * k;
      }
      for (const deck of decks) deck.update(r, dt);
      let mark = 0;
      for (const e of g.enemies) {
        if (!e.wind || e.hp <= 0 || e.plunder == null) continue;
        if (!signs[mark]) {
          const q = warning();
          signs.push(q);
          root.add(q.root);
        }
        const q = signs[mark++];
        q.root.visible = true;
        q.paint(r, e);
      }
      while (mark < signs.length) signs[mark++].root.visible = false;
      const total = r.bolts.length + r.watch.flights.length;
      for (let i = 0; i < max(total, shots.length); i++) {
        const friendly = i >= r.bolts.length && i < total;
        const b = friendly ? R.Q.Watch.ray(r.watch.flights[i - r.bolts.length]) : r.bolts[i];
        if (!shots[i]) {
          const s = bolt();
          shots.push(s);
          root.add(s.stem);
        }
        const { stem, trail } = shots[i];
        stem.visible = !!b;
        if (!b) continue;
        stem.position.set(b.x, b.y, b.z);
        stem.rotation.set(b.pitch ?? atan2(0.21 + 0.402 * b.age, b.speed), b.angle, 0, "YXZ");
        trail.material.color.setHex(friendly ? 0x49faff : 0xffffff);
        if (friendly) trail.material.color.b = 3.82;
        trail.scale.z = clamp((b.speed * b.age) / 1.57);
        trail.material.opacity = view.feedback ? 0.85 : 0.38;
      }
    };
    const event = (type, p) => {
      const heavy = p.kind === "rush" || p.kind === "smash";
      const text = (s, color, at = p, title = false) => {
        if (view.pc?.numbers === 2 && !title) return;
        view.text.push({ x: at.x, z: at.z, t: 0, side: 18, s, c: color, title });
      };
      const flash = (color, n) => {
        if (view.feedback) view.sparks(p, color, n);
      };
      if (type === "raidSnap") {
        text("绊轮 −" + p.damage, "#9ffff0", p, true);
        splinters(view, p, 0.296, p.angle, 1.13, false);
        recoil(view, p);
        flash(0xffbb5b, 17);
      } else if (type === "raidBrace") {
        text("盾卫挡下 " + p.saved, "#aaebff");
      } else if (type === "raidPin") {
        flash(0xafefe7, 5);
      } else if (type === "raidGate") {
        splinters(view, p, p.y, p.angle + pi, heavy ? 1.25 : 0.68);
        text("仓门 −" + p.n, "#ff9479");
        if (heavy) flash(0xfba44c, 9);
      } else if (type === "raidClash") {
        if (p.to === "wall" && p.wall?.material === "wood") splinters(view, p, p.y, p.angle + pi, 0.723);
        else if (heavy && (p.solid || p.parried)) splinters(view, p, p.y, p.angle + pi, 0.938, false);
      } else if (type === "raidLoose" && p.rays) {
        decks[p.side < 0 ? 0 : 1].shot();
      } else if (type === "raidMend") {
        text("修缮 +" + p.value, "#a3ffdc");
        flash(0xfad370, 11);
      } else if (type === "raidOpen" && !p.plunderState.snag) {
        text("后轴暴露", "#ffe0a2", p);
      } else if (type === "raidTie") {
        flash(0xfde2a5, 5);
      }
    };
    const labels = (label) => {
      if (g.result) return;
      const d = r.door;
      const [x, y] = view.project(d, 2.708);
      if (
        x > 50 &&
        x < view.w - 50 &&
        y > 85 &&
        y < view.h - 92 &&
        !g.enemies.some((e) => e.hp > 0 && R.D.distance(e, d) < 2.3)
      ) {
        const c = view.ctx,
          w = max(58, min(128, view.h * 0.123)),
          u = x - w * 0.5;
        c.save();
        c.fillStyle = "#0b0c12ee";
        c.fillRect(u - 2, y - 3, w + 4, 9);
        c.fillStyle = d.hp > d.max * 0.4 ? "#89ebc7" : "#ff8c5a";
        c.fillRect(u, y - 1, (w * d.hp) / d.max, 5);
        label(R.Q.B.address(r.at) + " 仓门", x, y - 9, "#ffe2a3", max(12, min(17, w * 0.137)));
        c.restore();
      }
    };
    update(0);
    return { update, event, labels, dispose: () => release(root) };
  }
  return { create };
})();
