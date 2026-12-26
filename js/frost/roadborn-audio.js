"use strict";
// Short spatial sounds on the combat bus. A counter interrupts the move
// before "release", so a disabled auger never plays a delayed launch.
const FrostRoadbornAudio = (() => {
  const spatial = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  function play(context, bus, p, hero, camera) {
    if (["touch", "rest", "cart", "parry", "dead"].includes(p.kind)) return;
    const { ring, breath } = spatial.voice(context, bus, p, hero, camera);
    const { kind, zone } = p,
      id = p.action?.id;
    if (kind === "backstroke") {
      breath(295, 1221, 1.06, 0.336, 0.248);
      breath(1537, 558, 1.764, 0.286, 0.143, 0.096);
    } else if (kind === "tell") {
      if (zone === 0) {
        // A chesty bellow and two hoof scrapes.
        ring(id === 0 ? 88 : 139, 53, 0.542, 0.132, 0, true);
        breath(327, 161, 0.883, 0.529, 0.409);
        for (const t of [0.079, 0.289]) {
          breath(1467, 812, 0.676, 0.178, 0.268, t);
          ring(216, 97, 0.149, 0.061, t);
        }
      } else if (id === 2) {
        breath(583, 2698, 3.54, 0.679, 0.304);
        ring(159, 809, 0.682, 0.047, 0, true);
        for (const t of [0, 0.119, 0.191, 0.237, 0.263]) breath(2119, 632, 1.047, 0.082, 0.182, t);
      } else if (id === 3) {
        for (const t of [0, 0.147]) {
          ring(286, 59, 0.228, 0.158, t);
          ring(1281, 993, 0.277, 0.038, t + 0.023);
          breath(1734, 694, 0.677, 0.127, 0.251, t);
        }
        breath(388, 1944, 1.68, 0.511, 0.271, 0.171);
      } else {
        breath(518, 2124, 2.311, 0.627, 0.356);
        if (id === 4) for (const k of [1, 1.044, 1.513]) ring(k * 1381, k * 2027, 0.567, 0.019, 0, true);
        else ring(244, 104, 0.539, 0.073, 0.061, true);
      }
    } else if (kind === "release") {
      if (id === 0) {
        ring(102, 45, 0.428, 0.187);
        for (const t of [0, 0.047, 0.162, 0.226]) {
          breath(617, 129, 0.8, 0.166, 0.321, t);
          ring(184, 37, 0.119, 0.094, t);
        }
      } else if (id === 1) {
        breath(194, 1312, 1.493, 0.447, 0.44);
        ring(218, 62, 0.416, 0.093, 0.021, true);
      } else if (id === 2) {
        breath(2154, 644, 1.162, 0.602, 0.413);
        ring(809, 223, 0.511, 0.082, 0, true);
      } else if (id === 3) {
        breath(2394, 288, 0.983, 0.385, 0.434);
        ring(1417, 836, 0.407, 0.047);
        ring(194, 41, 0.324, 0.104);
      } else if (id === 4) {
        breath(3722, 1257, 3.27, 0.611, 0.363);
        ring(1945, 1165, 0.703, 0.033, 0.027, true);
        ring(587, 448, 0.649, 0.046, 0.016, true);
      } else {
        breath(3318, 277, 1.166, 0.651, 0.468);
        ring(431, 91, 0.428, 0.058, 0.098, true);
      }
    } else if (kind === "second") {
      breath(1781, 318, 0.872, 0.366, 0.381);
      ring(881, 549, 0.311, 0.057);
      ring(216, 53, 0.219, 0.094);
    } else if (kind === "pin") {
      ring(1904, 1047, 0.199, 0.073);
      breath(2667, 1449, 1.491, 0.243, 0.243);
    } else {
      const brittle = zone === 2;
      breath(brittle ? 2711 : 617, 149, 0.687, 0.541, 0.448);
      ring(118, 31, 0.482, 0.197);
      for (let j = 0; j < 4; j++) {
        const f = (zone === 0 ? 267 : brittle ? 2337 : 1611) * (1 + 0.543 * Math.sin(j * 2.44));
        ring(f, 0.527 * f, 0.167, 0.058, j * 0.024);
        breath(3 * f, 334, 0.913, 0.151, 0.184, j * 0.027);
      }
    }
    if (kind === "tell" && p.action.cartThreat) {
      // The warning clapper is on the wagon, not on the attacking animal.
      const c = p.action.threatened.p;
      const tag = spatial.voice(context, bus, c, hero, camera);
      for (const t of [0, 0.136]) {
        tag.ring(1168, 1124, 0.22, 0.062, t);
        tag.ring(2029, 2006, 0.173, 0.031, t);
      }
    }
  }
  return { play };
})();
if (typeof module !== "undefined") module.exports = FrostRoadbornAudio;
