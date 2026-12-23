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
  function run(view, dt, advance) {
    let remaining = Math.min(limit, dt + (view.carry || 0));
    let time = 0;
    reset(view);
    while (remaining > 1e-8) {
      const pause = Math.min(view.hold, remaining);
      view.hold -= pause;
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
        view.carry = remaining - stopped;
        break;
      }
    }
    view.elapsed = 0;
    return time;
  }
  return { run, reset, contact };
})();
if (typeof module !== "undefined") module.exports = FrostCadence;
