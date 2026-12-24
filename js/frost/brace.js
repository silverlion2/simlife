"use strict";
// Holding a shield keeps the original short counter window. A lower,
// maintained stance absorbs additional frontal blows using arm strength.
// Only the encounter owns fatigue, never equipment or the save file.
const FrostBrace = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const E = typeof module !== "undefined" ? require("./edging") : FrostEdging;
  const R = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const { min, max, sqrt, abs, cos, sin, round } = Math;
  const lowerAfter = 0.265,
    steady = 0.172,
    drain = 13;
  // Wider boards catch glancing swings. A taller board transfers more
  // of the load into the ground, but takes more effort to keep aloft.
  const forms = [
    { drain, turn: 198, transfer: 1 },
    { drain: 15, turn: 169, transfer: 0.94 },
    { drain: 17, turn: 142, transfer: 0.735 },
  ].map((q, i) =>
    E.patterns.map((edge, id) => {
      const cosine = 0.661 - 0.554 * R.face(i, undefined, id).w;
      const half = Math.acos(cosine);
      return {
        drain: q.drain + edge.drain,
        turn: q.turn - edge.turn,
        transfer: q.transfer,
        cosine,
        half,
        arc: round((360 * half) / Math.PI),
      };
    }),
  );
  const form = (skin, edging = 0) => (forms[skin] || forms[0])[E.valid(edging) ? edging : 0];
  const plate = (g) => form(g.s.equip[9]?.imprint?.skin, E.worn(g));
  // This shift describes the board origin, before the arm solver.
  // Roll the crown over the visor, drawing the grip in at the same time.
  const high = { x: -0.033, y: 0.467, z: -0.057, pitch: -0.548, roll: -0.043 };
  const lifting = 0.183,
    settling = 0.149,
    overhead = 6;
  const lowering = 0.222;
  const state = () => ({
    trigger: /** @type {string|null} */ (null),
    raised: false,
    high: false,
    level: 0,
    follow: false,
    ease: 0,
    age: 0,
    spent: 0,
    delay: 0,
    broken: 0,
    hits: 0,
  });
  const capacity = (stats) =>
    round(
      72 +
        min(33, sqrt(max(0, stats.armor)) * 4.1) +
        min(0.48, stats.block) * 69 +
        min(18, max(0, stats.m.force) * 0.182),
    );
  function read(g) {
    const s = g.art.brace;
    const limit = capacity(g.attributes);
    return { limit, left: max(0, limit - s.spent) };
  }
  function elevation(s) {
    return s.level > 0 ? s.level * s.level * (3 - 2 * s.level) : 0;
  }
  // A wheel notch sets a position. Repeated wheel events cannot
  // accelerate the lift or restore the perfect window.
  function adjust(g, up) {
    const a = g.art,
      s = a.brace;
    if (s.trigger == null || g.town || g.result || a.press || g.h.hp <= 0) return false;
    s.high = up;
    return true;
  }
  function release(g, token = /** @type {string|null} */ (null)) {
    const a = g.art,
      s = a.brace;
    if (!s || s.trigger == null || (token != null && token !== s.trigger)) return;
    if ((s.raised || s.follow) && !(a.press?.stroke >= 0)) {
      if (s.raised) s.ease = lowering;
      a.guard = 0;
      a.press = null;
      a.defense = max(a.defense, 0.49);
    }
    s.raised = false;
    s.follow = false;
    s.trigger = null;
    s.high = false;
    // Leave the wrist at its current height through the release pose.
    s.age = 0;
  }
  function start(g, token, id) {
    const s = g.art.brace;
    s.raised = false;
    s.follow = false;
    s.age = 0;
    s.hits = 0;
    s.level = 0;
    s.high = false;
    s.ease = 0;
    s.trigger = token != null && R.freeHand(id) && read(g).left >= plate(g).drain ? token : null;
  }
  function tire(g, hit) {
    const a = g.art,
      s = a.brace;
    s.spent = capacity(g.attributes);
    s.broken = hit ? 0.84 : 0.52;
    s.delay = 0.83;
    release(g);
    a.defense = max(a.defense, hit ? 1.344 : 0.944);
    g.tally.exhausted++;
    g.emit("guardSpent", { x: g.h.x, z: g.h.z, hit });
  }
  function advance(g, dt) {
    const a = g.art,
      s = a.brace;
    s.broken = max(0, s.broken - dt);
    s.ease = max(0, s.ease - dt);
    if (
      s.ease &&
      (g.h.dash > 0 || g.h.swing > 0 || a.cut || a.assault || a.held || a.change || g.town || g.result)
    )
      s.ease = 0;
    if (s.trigger != null) {
      if (g.town || g.result || g.h.hp <= 0 || g.h.dash > 0 || g.evading > 0 || a.press?.stroke >= 0) {
        release(g);
      } else {
        s.age += dt;
        if (s.follow) a.guard = steady;
        if (s.age >= lowerAfter) {
          s.raised = true;
          // Never reopen the perfect window or restart the guard animation.
          a.guard = steady;
          a.defense = max(a.defense, 0.49);
          const span = min(dt, s.age - lowerAfter);
          const board = plate(g);
          const previous = s.spent;
          s.spent += span * board.drain;
          // Integrate the moving arm, including a partial frame when it
          // reaches the stop. Lowering is faster than hoisting the board.
          const before = s.level;
          if (!a.recoil && !a.press)
            s.level = s.high ? min(1, before + span / lifting) : max(0, before - span / settling);
          const delta = s.level - before;
          const moving = abs(delta) * (delta > 0 ? lifting : settling);
          s.spent += max(0, delta) * 2.5 + overhead * (s.level * span - 0.5 * delta * moving);
          // WASD can turn the guard, never slide a locked board sideways.
          // Recoil must finish before the next pivot. Rotation itself
          // costs arm strength in proportion to the angle travelled.
          const move = g.move;
          if (!(a.press?.front.back > 0.0001) && !a.recoil && (move?.x || move?.z)) {
            const target = Math.atan2(move.x, move.z);
            const delta = target - g.h.angle;
            const arc = Math.atan2(sin(delta), cos(delta));
            const limit = ((board.turn * Math.PI) / 180) * span;
            const turn = min(limit, max(-limit, arc));
            g.h.angle += turn;
            s.spent += abs(turn) * 2.5;
          }
          const book = g.trace.guard;
          const paid = min(s.spent, capacity(g.attributes)) - previous;
          // Only debit the part of the frame before exhaustion. Measure
          // time past mid-lift against the linear elevation of the forearm.
          const captured = span * min(1, max(0, paid) / max(1e-9, s.spent - previous));
          book.effort += max(0, paid);
          book.held += captured;
          const crossed = (0.5 - before) * (delta > 0 ? lifting : -settling);
          if (before >= 0.5) book.raised += s.level >= 0.5 ? captured : min(captured, crossed);
          else if (s.level > 0.5) book.raised += max(0, captured - crossed);
          s.delay = 0.54;
          if (read(g).left <= 0) tire(g, false);
        }
        return;
      }
    }
    if (!a.recoil && !s.ease) s.level = 0;
    if (s.spent > 0) {
      const time = max(0, dt - s.delay);
      s.delay = max(0, s.delay - dt);
      if (!a.guard && time > 0) s.spent = max(0, s.spent - time * capacity(g.attributes) * 0.31);
    }
  }
  // Once planted, the shield has a finite guard cone. Small shields
  // leave a wider opening at the shoulder. A tap still turns into the hit.
  function covers(g, incident) {
    if (!g.art.brace?.raised) return cos(incident) >= 0.058;
    return cos(incident) >= plate(g).cosine;
  }
  function cost(block) {
    return round(
      (block.missile ? 13.5 : block.boss ? 33 : 22) *
        block.load *
        (1 + 0.36 * abs(block.side)) *
        E.struck(block).effort,
    );
  }
  function absorb(g, block) {
    const a = g.art,
      s = a.brace;
    const active = s.raised;
    if (!active) {
      // An impact during the opening tap must not swallow a held input.
      // The counter fires once. Until the key is released, settle back
      // into the ordinary guard without granting another perfect window.
      if (s.trigger != null) {
        s.follow = true;
        a.guard = steady;
      }
      return block.strong ? 0 : 0.32;
    }
    const { limit, left } = read(g);
    const price = cost(block),
      paid = min(price, left);
    const short = 1 - paid / price;
    s.spent += paid;
    s.hits++;
    g.tally.braces++;
    g.trace.guard.effort += paid;
    s.delay = 0.54;
    const broken = price >= left;
    const normal = g.h.angle + block.angle + Math.PI;
    const stop = block.stop,
      drop = stop?.stroke === 1,
      sweep = stop?.stroke === 0;
    // A broad axe travels tangent to its radius. Friction only
    // transfers part of that motion. A descending hammer is largely
    // carried by the legs, with only a fraction driving the feet back.
    const axis = sweep ? stop.direction + Math.PI / 2 : (stop?.direction ?? normal);
    const delta = axis - normal;
    const lateral = Math.atan2(sin(delta), cos(delta)) * (sweep ? 0.604 : drop ? 0.201 : 0.738);
    const push = normal + lateral;
    const force =
      (block.missile ? 1.28 : block.boss ? 4.53 : 3.21) *
      block.load *
      plate(g).transfer *
      E.struck(block).push *
      (drop ? 0.738 : 1);
    const speed = min(8.6, ((force + (broken ? 3.78 : 0)) * sqrt(92 / limit)) / sqrt(P.profile(g, g.h)[1]));
    // This impulse also applies if an existing ward absorbs all chip
    // damage. The subsequent wound must not send a second impulse.
    g.h.knockX = sin(push) * speed;
    g.h.knockZ = cos(push) * speed;
    P.startThrow(g, g.h, speed);
    // The shield delivers one impulse to the ribs, whether or not a ward
    // absorbs the life cost. A glancing stop twists the trunk more.
    P.kick(
      g.h,
      push,
      speed * (drop ? 0.119 : 0.089),
      block.side * 0.477 - 0.508 * sin(lateral),
      drop ? -1.533 : sweep ? -0.263 : -0.063,
      P.profile(g, g.h)[1],
    );
    block.endure = true;
    block.paid = paid;
    block.exhausted = broken;
    block.speed = speed;
    if (broken) tire(g, true);
    else a.guard = steady;
    return 0.32 + 0.5 * short;
  }
  return {
    state,
    capacity,
    read,
    start,
    release,
    advance,
    covers,
    cost,
    absorb,
    lowerAfter,
    elevation,
    adjust,
    high,
    overhead,
    lifting,
    settling,
    steady,
    drain,
    form,
    plate,
    lowering,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBrace;
