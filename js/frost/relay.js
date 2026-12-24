"use strict";
// Visiting instructors keep their own arms and armour. The yard still
// supplies its footing, walls, difficulty, ambient light and provisions.
const FrostRelay = (() => {
  const { hypot, sin, cos, atan2, min, max, abs } = Math;
  const posts = [
    [0, -3.734, -1.759],
    [0, 0, -3.883],
    [0, 3.734, -1.759],
  ];
  const order = [0, 1, 2, 1, 0, 2];
  const state = () => ({
    wait: 0.198,
    answers: [],
    pending: null,
    interrupted: false,
    defended: 0,
    selected: -1,
  });
  const index = (r) => order[r.answers.length];
  const active = (g) => g.enemies[index(g.practice.relay)];
  const advanced = (r) => r.answers.length >= 3;
  // Record one receipt per committed strike, at the end of the normal
  // combat step. Never roll damage again, infer it from life (wards and
  // practice revivals), or count a passive armour roll as a manual stop.
  function mark(g) {
    const t = g.tally;
    g.practice.relay.pending = {
      taken: t.taken,
      absorbed: t.absorbed,
      padding: g.h.padding?.last,
      blocked: t.blocked,
      binds: t.binds,
      parries: g.parries,
    };
  }
  function grade(g, before) {
    const t = g.tally;
    const block = g.art.block;
    if (t.binds > before.binds) return "交锋";
    if (t.blocked > before.blocked) {
      if (!block) return "被动格挡";
      if (block.exhausted) return "力竭";
      if (block.strong) return "架反";
      if (!block.endure) return "短架";
      return block.stop?.high ? "高架" : "平架";
    }
    if (g.parries > before.parries) return "疾步";
    if (t.taken > before.taken || t.absorbed > before.absorbed) {
      if (g.art.brace.broken > 0) return "力竭";
      if (g.art.brace.raised) return "越盾";
      if (g.art.guard > 0) return "侧漏";
      return "中招";
    }
    return "避开";
  }
  function tick(g, dt) {
    const r = g.practice.relay;
    const e = active(g);
    if (!e || g.intro > 0) return;
    r.wait = max(0, r.wait - dt);
    if (!r.pending || e.wind) return;
    const before = r.pending;
    r.pending = null;
    // Stunning the instructor can cancel their attack. Don't advance to
    // the next one until the same edge has actually moved.
    r.interrupted = !(e.swing > 0) && g.tally.binds === before.binds;
    if (r.interrupted) {
      r.wait = 0.773;
      return;
    }
    const result = grade(g, before);
    const hit = g.tally.blocked > before.blocked ? g.art.block : null;
    const stopped = !!hit && !hit.exhausted;
    const bearing = atan2(e.x - g.h.x, e.z - g.h.z) - g.h.angle;
    if (stopped) r.defended++;
    if (g.practice.started < 0) g.practice.started = g.time;
    r.answers.push({
      id: e.tutor,
      result,
      stopped,
      side: abs(atan2(sin(bearing), cos(bearing))),
      paid: hit?.paid || 0,
      high: g.art.brace.level > 0.5,
      edge: hit?.stop
        ? {
            x: hit.stop.x,
            y: hit.stop.y,
            rim: hit.stop.rim,
            ...(hit.stop.edging ? { edging: hit.stop.edging } : {}),
          }
        : null,
      // A fresh push replaces the displacement reading. Keeping this
      // one lets the last steps settle without losing earlier distances.
      drift: hit?.endure ? g.practice.displacement : null,
      loss: g.tally.taken - before.taken,
      ward: g.tally.absorbed - before.absorbed,
      padding: g.h.padding?.last !== before.padding ? g.h.padding?.last : undefined,
      at: g.time,
    });
    if (!active(g)) {
      r.selected = r.answers.length - 1;
      g.practice.finished = g.time;
    } else r.wait = advanced(r) ? 1.016 : 1.269;
  }
  function approach(g, e, dt) {
    const r = g.practice.relay,
      h = g.h;
    if (e.swing > 0 || e.staggered > 0 || e.breach > 0) return false;
    const dx = h.x - e.x,
      dz = h.z - e.z;
    const aim = atan2(dx, dz);
    const turn = atan2(sin(aim - e.angle), cos(aim - e.angle));
    const limit = dt * 5.457;
    e.angle += max(-limit, min(limit, turn));
    const next = e.tutor === index(r);
    if (next && (r.wait > 0 || r.pending)) return false;
    const [, x, z] = posts[e.tutor];
    const side = next ? dx : x - e.x,
      forward = next ? dz : z - e.z;
    const d = hypot(side, forward);
    const reach = next ? [1.512, 1.448, 1.57][e.tutor] : 0;
    const gap = d - reach;
    if (gap > 0.001) {
      const speed = next ? (advanced(r) ? 3.482 : 2.478) : 2.836;
      const stride = min(gap, dt * speed);
      g.moveBy(e, (stride * side) / d, (stride * forward) / d);
      e.walk += stride * 4.41;
      return false;
    }
    if (!next || abs(turn) > limit || g.h.hp <= 0) return false;
    const last = r.answers.at(-1);
    if (last && g.time - last.at < (advanced(r) ? 1.968 : 2.331)) return false;
    r.interrupted = false;
    mark(g);
    return true;
  }
  function tempo(g) {
    if (!g.practice.slow) return 1;
    const e = active(g);
    if (!e || g.intro > 0 || g.practice.relay.wait > 0) return 1;
    const w = e.wind;
    if (!w) return hypot(e.x - g.h.x, e.z - g.h.z) < 3.6 ? 0.604 : 1;
    return w.t > w.span ? 0.294 : 0.149;
  }
  return { posts, order, state, active, approach, tick, tempo };
})();
if (typeof module !== "undefined") module.exports = FrostRelay;
