"use strict";
// Mechanical sound effects on the ordinary spatial effects bus. Trigger
// the return at the wheel's actual turning point so a stopped wheel falls silent.
const FrostRegaliaAudio = (() => {
  const audio = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  // The ten shards draw a single breath. A freeze suspends the same
  // turn and may bring its visual warning back after the ice breaks.
  const heard = new WeakMap();
  function scatter(context, bus, e, g, camera) {
    if (!context || !bus || heard.get(e) === e.turn) return;
    heard.set(e, e.turn);
    const { ring, breath } = audio.voice(context, bus, e, g.h, camera);
    breath(394, 2492, 1.87, 0.138, 0.082);
    ring([567, 419, 1516][g.zone], [921, 818, 2213][g.zone], 0.117, 0.034);
  }
  function play(context, bus, p, hero, camera) {
    if (p.kind === "hit") return; // the live armour or heel already sounded
    const { ring, breath } = audio.voice(context, bus, p, hero, camera);
    const act = p.kind;
    if (!p.zone) {
      if (act === "tell") {
        // Leather takes the strain as the pawl skips through the teeth.
        breath(492, 834, 1.67, 0.493, 0.204);
        for (const t of [0, 0.148, 0.237, 0.292]) {
          breath(2327, 1388, 0.917, 0.058, 0.143, t);
          ring(381, 157, 0.102, 0.059, t + 0.006);
        }
        ring(94, 168, 0.378, 0.063, 0.239, true);
      } else if (act === "release" || act === "turn") {
        const out = act === "release";
        const length = Math.min(0.592, 0.492 * p.state.span);
        breath(out ? 2108 : 489, out ? 472 : 2271, 1.59, length, 0.392);
        ring(out ? 559 : 245, out ? 248 : 719, length, 0.042, 0.007, true);
        breath(3422, 933, 3.89, 0.123, 0.119);
      } else {
        ring(241, 61, 0.327, 0.182);
        ring(1523, 1060, act === "break" ? 0.371 : 0.154, 0.076, 0.005);
        breath(2835, 406, 0.767, 0.249, 0.296);
      }
    } else if (p.zone === 1) {
      if (act === "tell") {
        // The paired piston locks engage just apart.
        for (const t of [0, 0.151]) {
          ring(182, 62, 0.371, 0.141, t);
          ring(831, 705, 0.246, 0.035, t + 0.021);
          breath(794, 253, 0.841, 0.213, 0.357, t);
        }
        breath(337, 2873, 2.94, 0.579, 0.232, 0.166);
      } else if (act === "release") {
        breath(427, 1764, 1.025, 0.531, 0.352);
        ring(143, 69, 0.495, 0.134, 0.016, true);
      } else if (act === "break") {
        breath(4686, 556, 0.734, 0.691, 0.511);
        ring(706, 87, 0.382, 0.091);
        ring(164, 41, 0.432, 0.164);
      } else {
        ring(118, 33, 0.612, 0.267);
        breath(562, 114, 0.84, 0.573, 0.571);
        ring(1164, 932, 0.418, 0.068, 0.033);
      }
    } else {
      if (act === "tell") {
        breath(618, 3448, 6.86, 0.669, 0.357);
        for (let j = 0; j < 4; j++) ring(1246 + j * 11, 1303 + j * 51, 0.443, 0.016, j * 0.086);
      } else if (act === "release") {
        breath(2629, 361, 2.42, 0.639, 0.377);
        ring(2191, 623, 0.485, 0.028, 0.024, true);
        ring(296, 197, 0.623, 0.073, 0.107, true);
      } else {
        // Short inharmonic collisions inside the splintered mirror.
        const f = act === "break" ? 1 : 0.65;
        for (let i = 0; i < 6; i++) {
          const at = i * 0.021;
          ring(2133 + 1473 * Math.sin(1.18 * i), 1441 + 772 * Math.sin(i), 0.202, 0.063 * f, at);
          breath(3985, 1884, 0.974, 0.148, 0.131 * f, at);
        }
        ring(136, 47, 0.524, 0.149 * f);
      }
    }
  }
  return { play, scatter };
})();
if (typeof module !== "undefined") module.exports = FrostRegaliaAudio;
