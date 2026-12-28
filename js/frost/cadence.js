"use strict";
// Integrate in game seconds, account for hit stop in wall seconds. A
// contact may occur on the first of several substeps in a slow display
// frame. Present it once before spending the rest of that frame's time.
const FrostCadence = (() => {
  const limit = 0.18;
  const step = 0.025;
  function reset(view) {
    view.carry = view.elapsed = 0;
    view.land = false;
  }
  function contact(view, p) {
    if (!view.game.practice && !(view.feedback && (p.caught || p.force >= 0.48))) return;
    if (!p.bump || p.source !== "groundStrike") view.land = true;
  }
  // At low display rates a projectile may reach its victim before the
  // next paint. During a drill keep the intervening real poses without
  // an extra GPU submission. Record only active attacks and reactions.
  function kinetic(g) {
    return !!(
      g.pet?.craft ||
      g.pet?.landingBite ||
      g.pet?.claws ||
      g.pet?.ward?.hit ||
      g.h?.reaction ||
      g.pet?.plumes ||
      g.pet?.field ||
      g.art?.cut ||
      g.art?.press ||
      g.shots?.length ||
      g.danger?.length ||
      g.art?.volley?.flying?.length ||
      g.enemies?.some(
        (e) =>
          e.hunt || e.landingBite || e.claws || e.reaction || e.wind || e.aim || e.hit > 0 || e.bruise > 0,
      )
    );
  }
  // DOM timestamps and requestAnimationFrame share the performance time
  // origin. Include deferred contact time, but never a hidden-tab backlog.
  function since(view, last, stamp) {
    if(!Number.isFinite(stamp)||!Number.isFinite(last)||stamp<last)return 0;
    return Math.min(limit,(stamp-last)*.001+(view.carry||0));
  }
  /**
   * @param {(dt: number) => void} [sample]
   * @param {(dt: number) => void} [onHold]
   */
  function run(view, dt, advance, sample, onHold) {
    let remaining = Math.min(limit, dt + (view.carry || 0));
    let time = 0;
    reset(view);
    while (remaining > 1e-8) {
      const pause = Math.min(view.hold, remaining);
      view.hold -= pause;
      if(pause)onHold?.(pause);
      remaining -= pause;
      if (remaining < 1e-8) break;
      const span = Math.min(step, remaining);
      view.elapsed = time;
      time += advance(span);
      remaining -= span;
      if (view.land) {
        // Consume only the hit stop already elapsed since this substep.
        // A later frame can catch up, up to the normal suspension cap.
        const stopped = Math.min(view.hold, remaining);
        view.hold -= stopped;
        if(stopped)onHold?.(stopped);
        view.carry = remaining - stopped;
        break;
      }
      // A sample consumes the elapsed pose time. A hit is always left
      // for the visible paint, as is the final slice of a slow frame.
      if (
        sample &&
        view.game.practice &&
        time >= 1 / 60 - 1e-7 &&
        remaining >= 1 / 60 &&
        kinetic(view.game)
      ) {
        view.elapsed = 0;
        sample(time);
        time = 0;
      }
    }
    view.elapsed = 0;
    return time;
  }
  // The stage and the small overlay share a simulation, never a paint
  // clock. Carry the fractional interval across display refreshes so a
  // 144 Hz monitor does not silently turn a 60 Hz budget into 48 Hz.
  // An urgent pose spends the next interval now. Never replay a backlog.
  function canvasClock(hz) {
    const period = 1000 / hz;
    let next = -Infinity, last = -Infinity;
    return (now, contact = false, busy = false) => {
      if (now === last) return false;
      const elapsed = now - last;
      const late = now + 0.7 - next;
      if (elapsed > 0 && !contact && (late < 0 || (busy && elapsed + 0.7 < period * 2))) return false;
      if (last === -Infinity || elapsed < 0 || contact || late >= period * 2)
        next = now + period;
      else next += period * (1 + Math.floor(late / period));
      last = now;
      return true;
    };
  }
  return { run, reset, contact, since, canvasClock };
})();
if (typeof module !== "undefined") module.exports = FrostCadence;
