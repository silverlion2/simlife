"use strict";
// The coordinate frame of a crest is fixed when it appears. Height in
// that frame is progress across the court, width is distance along it.
// Both the foam and the combat test use the same two dry intervals.
const FrostTidewall = (() => {
  const { sin, cos, atan2, abs, min, max, hypot } = Math;
  const reach = 11.65,
    half = 0.38,
    gate = 1.92,
    cleft = 2.27;
  const kinds = ["bannerFire", "bannerIce", "bannerArc"];
  const dot = (w, p) => w.dx * p.x + w.dz * p.z;
  const side = (w, p) => w.dz * p.x - w.dx * p.z;
  const at = (w, d, x = 0) => ({ x: w.dx * d + w.dz * x, z: w.dz * d - w.dx * x });
  const progress = (w) => min(1, max(0, w.time / w.span));
  const front = (w) => reach * (2 * progress(w) - 1);
  const open = (w, x) => abs(x - w.gap) <= gate;
  const safe = (w, x) => w.cut !== null && abs(x - w.cut) <= cleft;
  const inside = (w, p) => open(w, side(w, p)) || safe(w, side(w, p));
  function event(g, w, name, p, end) {
    g.emit("gale", {
      name,
      motion: "tide",
      phase: g.gale.phase,
      side: w.repeat ? -1 : 1,
      x: p.x,
      z: p.z,
      end: { x: end.x, z: end.z },
      origin: p,
      r: w.span,
      delay: 0,
    });
  }
  function begin(g, prior = /** @type {any} */ (null)) {
    const r = g.gale;
    if (!r?.level || r.finished || r.failed || g.result) return;
    const flip = r.phase === 1 ? 1 : -1;
    // First approach from the far shore. On the return the backwash
    // crosses the outgoing path, with a second chance to place a flag.
    const angle = prior
      ? prior.angle + flip * 2.59
      : (hypot(g.h.x, g.h.z) > 0.21 ? atan2(g.h.x, g.h.z) : r.owner.angle) + flip * 0.39;
    const w = (r.tide = {
      angle,
      dx: sin(angle),
      dz: cos(angle),
      repeat: !!prior,
      time: prior ? -0.94 : -0.68,
      span: r.level === 1 ? 2.51 : 2.32,
      cut: null,
      through: null,
      contact: null,
      hit: false,
      spent: false,
      gap: 0,
    });
    const x = side(w, g.h);
    w.gap = prior ? -prior.gap : Math.max(-5.55, Math.min(5.55, x + (x > 0 ? -4.6 : 4.6)));
    r.waves++;
    // No player action, dodge or pre-existing flag is cancelled here.
    g.moot.field.lock = 0;
    return w;
  }
  function aim(g) {
    const w = g.gale?.tide;
    if (!w || w.cut !== null || w.spent || w.hit) return null;
    const d = dot(w, g.h),
      x = side(w, g.h);
    if (open(w, x)) return null;
    const beach = front(w) + (max(0, 0.298 + min(0, w.time)) * 2 * reach) / w.span;
    if (beach > d - 0.6) return null;
    return at(w, min(d - 0.36, max(-9.41, d - 2.58, beach)), x);
  }
  function divide(g, w, x, b) {
    const r = g.gale,
      m = g.moot,
      e = r.owner;
    w.cut = x;
    w.spent = true;
    r.splits++;
    const p = { x: b.x, z: b.z };
    event(g, w, "split", p, e);
    // A reflected crest is a flag contact. It cannot trigger a weapon
    // combo, pass the same wave twice or mint a bonus loot roll.
    g.hit(e, e.max * 0.011 + g.attributes.attack * 3.2, kinds[m.standard], p, 0);
  }
  function meet(g, w, x, time) {
    const r = g.gale,
      h = g.h;
    w.hit = true;
    if (safe(w, x)) {
      w.through = "cut";
      r.sheltered++;
      h.mp = min(100, h.mp + 12);
      return;
    }
    if (open(w, x)) {
      w.through = "gate";
      return;
    }
    const p = at(w, dot(w, h) - 1.4, x),
      life = h.hp;
    g.hurt(Math.round(r.t.harm * 0.93), p, "spell", r.owner, time);
    if (h.hp < life) {
      r.hits++;
      r.washed++;
      w.through = "wash";
      event(g, w, "wash", { x: h.x, z: h.z }, p);
    } else w.through = "dodge";
  }
  // A carried standard keeps its original age. Only the time since
  // its latest landing can be used to intercept a swept contact.
  const grounded = (b) => (b.wing ? max(0, b.age - b.wing.start - b.wing.duration) : b.age);
  function advance(g, dt, before = g.h) {
    const r = g.gale,
      w = r?.tide;
    if (!w || r.failed || r.finished || g.result || !(dt > 0)) return;
    const h = g.h,
      start = w.time;
    w.time = min(w.span, w.time + dt);
    if (w.time < 0) return;
    if (start < 0) event(g, w, "flood", at(w, -reach), at(w, reach));
    // Work in real time within the simulation slice. In particular a
    // pole still flying when the wall passed cannot protect the rear.
    const z0 = -reach + (start * 2 * reach) / w.span + half,
      z1 = front(w) + half;
    const d0 = dot(w, before) - z0,
      d1 = dot(w, h) - z1;
    const contact = !w.hit && d1 <= 0 && d0 >= -1e-6 ? max(0, min(1, d0 / (d0 - d1 || 1))) : Infinity;
    const b = g.moot.field.flag;
    let cut = Infinity,
      x = 0;
    if (!w.spent && b && !b.flying) {
      x = side(w, b);
      const d = dot(w, b);
      if (d >= z0 - 1e-8 && d <= z1 + 1e-8 && !open(w, x)) {
        const t = min(1, max(0, (d - z0) / (z1 - z0 || 1)));
        if (grounded(b) + 1e-8 >= dt * (1 - t)) cut = t;
      }
    }
    if (cut <= contact && cut < Infinity) divide(g, w, x, b);
    if (r.finished || r.failed || g.result) return;
    if (contact < Infinity) {
      const from = side(w, before),
        to = side(w, h);
      w.contact = from + (to - from) * contact;
      meet(g, w, w.contact, g.time - dt * (1 - contact));
    }
    if (r.finished || r.failed || g.result) return;
    if (cut > contact && cut < Infinity) divide(g, w, x, b);
    if (w.time >= w.span - 1e-8 && !r.finished) {
      r.tide = null;
      if (r.level === 2 && !w.repeat) begin(g, w);
      else r.owner.cool = 0.31;
    }
  }
  function cue(g) {
    const w = g.gale.tide,
      guarded = inside(w, g.h);
    const tip = w.hit
      ? w.through === "cut"
        ? "借旗避浪 · 魔力 +12"
        : w.through === "wash"
          ? "被潮水击中"
          : w.through === "gate"
            ? "穿过缺口"
            : "避开浪头"
      : guarded
        ? "守住青色水路"
        : w.cut === null
          ? "走进青道，或在浪前插旗"
          : "移到旗后或青道内";
    return { name: w.repeat ? "回潮" : "横海潮", tip, done: w.hit ? w.through !== "wash" : guarded };
  }
  return {
    begin,
    advance,
    grounded,
    cue,
    aim,
    front,
    progress,
    dot,
    side,
    at,
    inside,
    reach,
    half,
    gate,
    cleft,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTidewall;
