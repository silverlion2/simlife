"use strict";
// Visible radius uses the same line-of-sight samples as the attack. No
// light is painted through the training posts or across a locked door.
FrostFX.amulets = (() => {
  const { Strokes } = FrostFX,
    { T, tau, pi } = Art;
  const { sin, cos } = Math;
  const ivory = [0xf8ffd5, 0xffefb9, 0xffe9ff, 0xeaffff];
  const ink = [0x1ee776, 0xff6816, 0xb750ff, 0x2ad4ff];
  const tint = (id, w) => [
    [-w, ink[id], 0],
    [-w * 0.242, ink[id], 0.604],
    [0, ivory[id], 1],
    [w * 0.31, ink[id], 0.53],
    [w, ink[id], 0],
  ];
  const polar = (a, r, h = 0) => [sin(a) * r, h, cos(a) * r];
  function radius(g, p, a) {
    const x = sin(a),
      z = cos(a),
      q = { x: 0, z: 0 };
    const through = (r) => {
      q.x = p.x + r * x;
      q.z = p.z + r * z;
      return g.clearSight(p, q);
    };
    if (through(p.r)) return p.r;
    let lo = 0,
      hi = p.r;
    for (let j = 0; j < 7; j++) {
      const mid = (lo + hi) * 0.5;
      if (through(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  // The small flash rides the actual swinging lantern. No detached
  // cutouts or screen-space offsets when turning with a polearm.
  function kindle(v, id) {
    const relic = v.hero?.userData.talisman;
    if (!relic) return;
    relic.pulse();
    const s = new Strokes(),
      anchor = new T.Vector3();
    for (let j = 0; j < 8; j++) {
      const a = (j * pi) / 4,
        r = j % 2 ? 0.25 : 0.424;
      s.ribbon(
        [
          [0, 0, 0, 0.061],
          [sin(a) * r * 0.38, cos(a) * r * 0.38, 0, 0.051],
          [sin(a) * r, cos(a) * r, 0, 0.001],
        ],
        ink[id],
      );
    }
    for (let j = 0; j < 4; j++) {
      const a = ((j + 0.5) * pi) / 2;
      s.band(14, tint(id, 0.024), (k, w) => [
        sin(a + k * 1.17) * (0.191 + w),
        cos(a + k * 1.17) * (0.191 + w),
        0.01,
      ]);
    }
    const o = s.mesh();
    o.name = "Relic clasp";
    o.userData.fixedTo = v.hero;
    const follow = (t) => {
      if (!v.hero || relic !== v.hero.userData.talisman) {
        o.visible = false;
        return;
      }
      relic.jewel.getWorldPosition(anchor);
      o.position.copy(anchor);
      o.quaternion.copy(v.camera.quaternion);
      o.scale.setScalar(0.451 + 0.686 * sin(pi * t));
      o.material.opacity = (1 - t * t) * (v.feedback ? 0.953 : 0.51);
    };
    follow(0.01);
    v.timed(o, 0.388, follow);
  }
  // Wide ribbons and forked sparks can reach beyond a sampled ray,
  // especially at the corner of a pillar. Resolve the expanded vertices
  // once on emission, then scale inwards for every subsequent frame.
  function cover(g, p, vertices) {
    if (!g.delve && !FrostPhysics.training(g)) return;
    const q = { x: 0, z: 0 };
    for (let i = 0; i < vertices.length; i += 3) {
      const x = vertices[i],
        z = vertices[i + 2];
      q.x = p.x + x;
      q.z = p.z + z;
      if (g.clearSight(p, q)) continue;
      const length = Math.hypot(x, z);
      if (!length) continue;
      const cap = Math.max(0, radius(g, p, Math.atan2(x, z)) - 0.012);
      const d = Math.min(cap / length, 1);
      vertices[i] *= d;
      vertices[i + 2] *= d;
    }
  }
  function sphere(v, p) {
    const { id, r } = p;
    const wait = !!p.delay;
    const s = new Strokes(),
      n = 88,
      outer = [];
    for (let j = 0; j <= n; j++) outer.push(radius(v.game, p, (j * tau) / n));
    // Sweep from inside the rim. A stationary ring during wind-up gives
    // the player a read on the delayed echo's fixed centre.
    const band = wait ? 0.049 : 0.153;
    s.band(n, tint(id, band), (k, w, j) => polar(k * tau, Math.max(0, outer[j] + w - band)));
    for (let j = 0; j < n; j += 2) {
      const a = (j * tau) / n,
        d = outer[j];
      if (d < 0.56) continue;
      const w = j % 4 ? 0.034 : 0.067;
      const b = wait ? (j % 4 ? 0.104 : 0.264) : id === 1 ? 0.411 : 0.199;
      const front = polar(a, d - 0.137);
      const left = polar(a - 0.011, d - 0.144 - b),
        right = polar(a + 0.011, d - 0.144 - b);
      const tip = polar(a, Math.max(0.07, d - 0.176 - b * 1.49), w);
      s.triangle(front, left, tip, ivory[id], 0.89);
      s.triangle(front, right, tip, ink[id], 0.82);
      if (!wait && j % 4 === 0) {
        const high = id === 3 ? 0.69 : id === 2 ? 0.91 : 0.22;
        const edge = Math.max(0.11, d * 0.9);
        const h = high * (0.66 + 0.34 * sin(j * 7.374));
        if (id === 3) {
          const peak = polar(a, edge + 0.141, h + 0.348);
          s.triangle(front, polar(a - 0.031, edge), peak, ink[id], 0.761);
          s.triangle(front, polar(a + 0.027, edge), peak, ivory[id], 0.381);
        } else if (id === 2) {
          const path = [];
          for (let i = 0; i <= 7; i++) {
            const k = i / 7;
            path.push([
              ...polar(a + 0.11 * sin(k * pi * 6 + j), edge * (1 - k), 0.023 + sin(k * pi) * h + 0.142 * k),
              0.031 + 0.061 * k,
            ]);
          }
          s.ribbon(path, ink[id], 0.878);
        } else
          s.ribbon(
            [
              [...polar(a, d * 0.57, 0.092), 0.033],
              [...polar(a - 0.013, d * 0.84, h), 0.096],
              [...polar(a, d - 0.04, 0.017), 0.014],
            ],
            ink[id],
          );
      }
    }
    if (id === 2) {
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8,
          b = j % 2 ? 0.55 : 0.972;
        s.triangle([0, 0.026, 0], polar(a - 0.46, 0.284, 0.027), polar(a, b, 0.036), ink[id], 0.81);
        s.triangle([0, 0.026, 0], polar(a + 0.46, 0.284, 0.027), polar(a, b, 0.036), ivory[id], 0.73);
      }
      s.ring(0.474, tint(id, 0.061));
      if (!wait)
        s.ribbon(
          [
            [0, 0, 0, 0.291],
            [0, 0.473, 0, 0.169],
            [-0.36, 2.64, 0.091, 0.093],
            [0.061, 3.115, 0, 0.056],
            [0.065, 5.82, 0.49, 0.014],
          ],
          ink[id],
        );
    }
    cover(v.game, p, s.positions);
    const o = s.mesh();
    o.position.set(p.x, 0.085, p.z);
    o.name = wait ? "Relic preview" : "Relic field";
    const life = p.delay || (id === 1 ? 0.341 : 0.526);
    const update = (t) => {
      const span = wait ? 1 : 1 - (1 - t) ** 5 * 0.944;
      o.scale.set(span, wait ? 1 : 0.528 + 0.751 * sin(pi * t), span);
      o.material.opacity = (v.feedback ? 0.97 : 0.582) * (wait ? 0.43 + 0.41 * t : (1 - t * t) ** 2);
    };
    update(0.001);
    v.timed(o, life, update);
  }
  function strands(v, p) {
    const s = new Strokes(),
      { id, form } = p;
    for (const j of [0, 1, 2, 3]) {
      const q = tau * j * 0.25;
      const mark = form && id === 1;
      s.band(26, tint(id, 0.066), (k, w) => {
        const a = q + (id === 3 ? 1 : -1) * k * (mark ? 0.913 : 2.312);
        const gap = mark ? 0.697 : 0.532 + 0.362 * sin(pi * k);
        return polar(a, gap + w * sin(pi * k), mark ? 0.112 + 0.241 * k : 0.139 + 1.812 * k);
      });
      if (mark) {
        s.triangle(polar(q - 0.13, 0.8), polar(q + 0.13, 0.8), polar(q, 0.433, 0.151), ivory[id], 0.764);
      }
    }
    const o = s.mesh();
    const tracked = form && id === 1 && p.phase === "trigger" ? v.game.relic.marked : null;
    const wake = (id === 0 && !form) || id === 3;
    o.name = tracked ? "Resonant target" : "Relic ascent";
    const time = tracked ? FrostTalismans.huntLife : wake ? 0.711 : 0.474;
    const update = (t) => {
      if (tracked && v.game.relic.marked !== tracked) {
        o.visible = false;
        return;
      }
      const to = tracked || (wake ? v.game.h : p);
      o.position.set(to.x, 0.036, to.z);
      o.rotation.y = (id === 3 ? -1 : 1) * t * (tracked ? 5 : 1.36);
      const width = tracked ? 1 + 0.079 * sin(21 * t) : 0.624 + 0.46 * sin(pi * t);
      o.scale.set(width, tracked ? 1 : 0.811 + 0.46 * t, width);
      o.material.opacity = (v.feedback ? 0.946 : 0.56) * (tracked ? Math.min(1, (1 - t) * 9) : 1 - t * t);
    };
    update(0);
    v.timed(o, time, update);
  }
  function event(v, p) {
    if (p.phase === "trigger") {
      kindle(v, p.id);
      const site = FrostRelics.sites[p.id];
      if (v.pc?.numbers !== 2)
        v.text.push({ x: p.x, z: p.z, t: 0, side: -36, s: site.procs[p.form], c: site.color, title: true });
    }
    if (p.r) sphere(v, p);
    else strands(v, p);
  }
  return { event, radius };
})();
