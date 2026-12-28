"use strict";
// The deck markers and wheel motion use the same positions, progress
// and protection radius as collisions. One root owns all wave geometry.
FrostFX.relief = (() => {
  const { T, tau, release } = Art;
  const { Strokes } = FrostFX, R = FrostRelief;
  const tint = ["#ffdd92", "#92ffee", "#ffac7e"];
  function bound() {
    const ring = new Strokes();
    for (let j = 0; j < 16; j++) {
      const arc = tau / 16, a = (j + 0.5) * arc;
      ring.ring(R.rules.radius, [
        [-0.172, 0xffffff, 0], [-0.044, 0xffffff, 0.15],
        [-0.018, 0xffffff, 0.88], [0.011, 0xffffff, 0.83], [0.048, 0xffffff, 0],
      ], a - 0.158, 0.316);
      if (j % 4) continue;
      const polar = (u, r) => [Math.sin(u) * r, 0.003, Math.cos(u) * r];
      const angle = j * arc, r = R.rules.radius;
      ring.triangle(polar(angle - 0.031, r), polar(angle + 0.031, r), polar(angle, r - 0.185), 0xffffff);
    }
    return ring.mesh();
  }
  function guide() {
    const stroke = new Strokes();
    for (let j = 0; j < 2; j++) for (const d of [-1, 1]) {
      const z = 0.52 * j;
      const a = [d * 0.394, 0, z - 0.147], b = [0, 0, z + 0.122];
      const c = [0, 0, z + 0.01], e = [d * 0.394, 0, z - 0.211];
      stroke.triangle(a, b, c, 0xffffff, 0.87);
      stroke.triangle(a, c, e, 0xffffff, 0.72);
    }
    return stroke.mesh();
  }
  function wake() {
    const trail = new Strokes();
    for (const d of [-1, 1]) {
      trail.band(2, [
        [-0.76, 0xffffff, 0], [0, 0xffdfa0, 0.194], [0.71, 0xffffff, 0],
      ], (k, w) => [d * (0.729 - w * (0.13 + k * 0.019)), 0.011, 0.046 - 2.65 * k]);
    }
    return trail.mesh();
  }
  function install(view, cart) {
    const root = new T.Group(), route = new T.Group();
    const wagon = Art.relief.build(cart.load);
    const boundary = bound(), arrow = guide(), streak = wake();
    route.position.y = 0.034;
    route.add(boundary, arrow, streak);
    root.add(wagon, route);
    view.scene.add(root);
    return { root, route, wagon, cart, boundary, arrow, streak };
  }
  function step(view, dt) {
    const g = view.game, c = g.siege?.relief?.cart;
    if (view.relief?.cart !== c) {
      if (view.relief) release(view.relief.root);
      view.relief = c ? install(view, c) : null;
    }
    if (!c) return;
    const { root, route, wagon, boundary, arrow, streak } = view.relief;
    root.position.set(c.x, 0, c.z);
    Art.relief.tick(wagon, {
      moved: c.moved, speed: c.speed, hp: c.hp, max: c.max, outcome: c.outcome,
      lane: c.lane, feedback: !!view.feedback,
      hit: c.hit, time: g.time, repair: c.repair, sprint: c.sprint,
    }, dt);
    route.visible = !g.result && c.outcome === "moving";
    if (!route.visible) return;
    const near = R.near(g, c), tint = c.hit || c.blocker ? 0xff7957 : near ? 0x77ffd4 : R.colors[c.load];
    const offset = view.feedback ? 0.105 * Math.sin(g.time * 4.5) : 0;
    boundary.material.color.setHex(tint);
    boundary.material.opacity = near ? 0.62 : 0.414;
    arrow.visible = c.goal - c.z > 1.478;
    arrow.position.z = 1.659 + offset;
    arrow.material.color.setHex(tint);
    arrow.material.opacity = c.sprint > 0 ? 0.99 : 0.743;
    streak.visible = !!view.feedback && c.sprint > 0 && c.speed > 1.1;
    streak.scale.z = Math.min(1, c.speed / 5);
  }
  function event(view, p) {
    const { kind, cart: c } = p;
    if (kind === "depart" || !c) return;
    const ink = R.colors[c.load], name = R.names[c.load];
    const text = (s, color, title = false) => {
      if (view.pc?.numbers === 2 && !title) return;
      view.text.push({ x: c.x, z: c.z, t: 0, side: -18, s, c: color, title });
    };
    if (kind === "rush") {
      view.pulse(c, ink, 1.53);
      text(name + "冲刺", tint[c.load]);
    } else if (kind === "shove") {
      if (view.feedback) view.sparks(p.enemy, 0xffad51, 12);
    } else if (kind === "hit") {
      if (view.feedback) view.sparks(c, 0xf7824b, 8);
      if (c.hp) text(name + " −" + p.n, "#ff986a");
    } else if (kind === "mend") {
      text("修车 +" + p.n, "#98ffd2");
    } else if (kind === "lost") {
      if (view.feedback) view.sparks(c, 0xf7824b, 19);
      text(name + "失陷", "#ff8858", true);
    } else if (kind === "arrived") {
      view.pulse(c, ink, 1.827);
      const reward = ["号令 +" + Math.round(c.received), "修闸 +" + c.received, "器械提速"][c.load];
      text(name + "入关" + (c.received >= 0.5 && !c.unopposed ? "　" + reward : ""), "#a8ffdf", true);
    }
  }
  function labels(view, label) {
    const g = view.game, q = g.siege?.relief, c = q?.cart;
    if (g.result || !R.pending(g)) return;
    let [x, y] = view.project(c, 2.54);
    const w = Frost.clamp(view.h * 0.079, 53, 87);
    if (x < 0 || x > view.w || y < 23 || y > view.h - 12) return;
    // A pursuer's wind-up takes priority over a floating cargo label.
    for (const e of g.enemies) {
      if (e.hp <= 0 || Math.abs(c.x - e.x) > 3.75) continue;
      const [u, v] = view.project(e, e.kind === 2 ? 4.31 : e.kind === 1 ? 2.442 : 1.785);
      if (Math.abs(x - u) < w && Math.abs(y - v) < 31) x = u + (x < u ? -w : w);
    }
    const ink = c.hit || c.blocker ? "#ff9d78" : c.repair ? "#92ffdb" : tint[c.load];
    label(R.names[c.load], x, y - 6, ink, 13);
    const ctx = view.ctx;
    ctx.fillStyle = "#0d1419e8";
    ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, 8);
    ctx.fillStyle = ink;
    ctx.fillRect(x - w / 2, y, w * c.hp / c.max, 4);
  }
  return { step, event, labels };
})();
