"use strict";
// Short Foley from glass, leather and brass resonances. Each impact is
// triggered by a resolved contact, and routed through the effects bus.
const FrostMirrorAudio = (() => {
  const Audio = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  const R = typeof module !== "undefined" ? require("./prism") : FrostPrism;
  function play(ctx, bus, { event, a }, hero, camera) {
    const origin = a
      ? (event === "lock" && a.lit >= 0) || event === "return"
        ? a.mark
        : R.source(a) || a.mark
      : hero;
    const { ring, breath } = Audio.voice(ctx, bus, origin, hero, camera);
    function rattle(volume = 1) {
      for (const [start, pitch] of [
        [0, 1514],
        [0.013, 2931],
        [0.047, 1773],
        [0.074, 4101],
      ]) {
        const v = volume * (1 - start * 7);
        breath(pitch, Math.max(500, pitch * 0.431), 3.267, 0.062, 0.221 * v, start);
        ring(pitch, pitch * 0.954, 0.112, 0.026 * v, start + 0.006);
      }
    }
    if (event === "supply") {
      breath(1027, 229, 0.81, 0.274, 0.087);
      ring(661, 546, 0.234, 0.026, 0.012);
    } else if (event === "capture") {
      breath(517, 3832, 2.641, 0.291, 0.223);
      ring(513, 1469, 0.276, 0.042, 0.003, true);
      ring(1384, 3128, 0.214, 0.02, 0.053, true);
    } else if (event === "lock") {
      // The marked lamp resonates in metal. A loose echo cracks.
      if (a.lit >= 0) {
        const f = [421, 339, 538][a.lit];
        ring(f, f * 0.964, 0.51, 0.054, 0.004);
        ring(2.39 * f, 2.29 * f, 0.396, 0.027, 0.006);
        breath(1374, 458, 1.414, 0.171, 0.177);
        rattle(0.493);
      } else {
        rattle(1.14);
        ring(142, 69, 0.236, 0.077, 0.031);
      }
    } else if (event === "wind") {
      ring([117, 229, 129, 371][a.i], a.i === 3 ? 957 : 217, 0.358, 0.041, 0.008, true);
      breath(a.i === 2 ? 428 : 701, 1311, 1.772, 0.227, 0.107);
    } else if (event === "sweep" || event === "unfold") {
      const shadow = !!a.sample;
      if (shadow && a.lit >= 0) return;
      const bend = a.returning;
      const edge = a.shape.form === "line",
        start = edge ? 3221 : 1749,
        end = edge ? 411 : 212;
      breath(
        bend ? end : start,
        bend ? start : end,
        edge ? 2.478 : 1.141,
        Math.min(0.567, a.duration + 0.073),
        shadow ? 0.284 : 0.32,
      );
      breath(243, 113, 1.671, 0.164, 0.162, 0.05);
      ring(shadow ? 1882 : 732, edge ? 116 : 66, 0.183, 0.043, 0.008);
    } else if (event === "retrace") {
      breath(381, 4148, 4.73, 0.313, 0.189);
      ring(202, 996, 0.242, 0.041, 0.01, true);
      rattle(0.484);
    } else if (event === "return") {
      rattle(1.151);
      breath(2392, 160, 1.1, 0.471, 0.372);
      ring(133, 49, 0.385, 0.163, 0.019);
      ring(746, 578, 0.411, 0.034, 0.043);
      ring(1076, 843, 0.293, 0.018, 0.061);
    } else if (event === "strike" && a.damage > 0) {
      ring(96, 45, 0.217, 0.092, 0.003);
      if (a.sample) rattle(0.713);
    }
  }
  return { play };
})();
if (typeof module !== "undefined") module.exports = FrostMirrorAudio;
