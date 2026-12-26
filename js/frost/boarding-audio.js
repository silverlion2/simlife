"use strict";
// Non-musical positional effects. Each event is dispatched by actual
// contact or an officer's change of action, so an extinguished fuse
// cannot play a postponed cannon blast after the player interrupts it.
const FrostBoardingAudio = (() => {
  const space = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  function play(context, bus, p, hero, camera) {
    const { ring, breath } = space.voice(context, bus, p, hero, camera);
    function latch(delay = 0, k = 1) {
      ring(319, 106, 0.113, 0.113 * k, delay);
      ring(1633, 1198, 0.059, 0.042 * k, delay + 0.007);
      breath(2766, 1097, 1.49, 0.081, 0.261 * k, delay);
    }
    function rattle(level, fast = 1) {
      let i = 0;
      for (const t of [0, 0.027, 0.054, 0.091, 0.149, 0.227]) {
        const shift = 1 + (i % 3) * 0.126;
        const weight = level * (1 - i * 0.109);
        ring(1797 * shift, 1511 * shift, 0.101, 0.029 * weight, t * fast);
        breath(2198 * shift, 814, 1.677, 0.061, 0.178 * weight, t * fast + 0.003);
        i++;
      }
    }
    function hit(wood, mult = 1) {
      ring(wood ? 141 : 277, wood ? 44 : 87, 0.3, 0.134 * mult);
      ring(wood ? 667 : 2031, wood ? 276 : 1683, wood ? 0.133 : 0.314, 0.047 * mult, 0.013);
      breath(wood ? 711 : 1826, wood ? 157 : 441, 1.103, 0.296, 0.326 * mult, 0.008);
      if (wood) for (const t of [0.042, 0.096, 0.133]) breath(2668, 849, 1.48, 0.071, 0.171 * mult, t);
    }
    switch (p.kind) {
      case "hook":
        rattle(0.863, 1.33);
        breath(339, 1388, 1.513, 0.447, 0.187, 0.127);
        ring(91, 186, 0.347, 0.069, 0.047, true);
        break;
      case "sweep":
        latch(0, 0.783);
        rattle(0.638, 1.184);
        breath(479, 1189, 2.511, 0.444, 0.271, 0.162);
        breath(841, 324, 1.813, 0.328, 0.173, 0.264);
        break;
      case "recall":
        rattle(0.947, 0.497);
        ring(491, 123, 0.337, 0.073, 0.069, true);
        breath(1433, 331, 1.298, 0.354, 0.167);
        break;
      case "butt":
        latch();
        latch(0.113, 0.753);
        breath(412, 1928, 0.931, 0.327, 0.224, 0.074);
        break;
      case "prick":
        ring(2193, 1564, 0.209, 0.043);
        breath(1321, 3144, 2.137, 0.299, 0.257);
        break;
      case "winch":
        latch();
        rattle(0.884, 0.783);
        ring(177, 471, 0.412, 0.061, 0.084, true);
        breath(827, 2726, 1.329, 0.391, 0.27, 0.147);
        break;
      case "load":
        if (!p.quick) {
          hit(true, 0.681);
          latch(0.154, 0.756);
          latch(0.324, 0.763);
        } else {
          rattle(0.581, 0.41);
          ring(2174, 1473, 0.089, 0.069);
          ring(2318, 1443, 0.116, 0.063, 0.117);
        }
        break;
      case "lock":
        latch(0, 1.138);
        ring(1473, 893, 0.211, 0.048, 0.043);
        break;
      case "fuse":
        breath(2136, 4281, 1.557, 0.587, 0.304);
        for (const t of [0, 0.096, 0.139, 0.273, 0.323]) breath(3771, 2016, 1.684, 0.061, 0.127, t);
        break;
      case "snuff":
        breath(3127, 563, 0.739, 0.257, 0.253);
        break;
      case "fire":
        // The breech cracks first. The deck below it resonates longer
        // than the high-frequency powder cloud leaving the muzzle.
        breath(2946, 417, 0.766, 0.121, 0.381);
        ring(173, 39, 0.539, 0.212, 0.009);
        ring(81, 31, 0.621, 0.137, 0.018, true);
        breath(646, 131, 0.71, 0.644, 0.501, 0.014);
        breath(1007, 299, 0.954, 0.476, 0.187, 0.089);
        latch(0.187, 0.598);
        break;
      case "burst":
        hit(p.wood, 1.028);
        breath(1981, 214, 0.917, 0.366, 0.232, 0.03);
        break;
      case "return":
        ring(1882, 2861, 0.191, 0.089);
        latch(0.029);
        breath(537, 3141, 1.362, 0.213, 0.341);
        break;
      case "loose":
        breath(361, 2331, 1.141, 0.174, 0.296);
        breath(2537, 383, 0.947, 0.299, 0.342, 0.041);
        ring(142, 59, 0.186, 0.091);
        if (p.action !== "butt" && p.action !== "prick") rattle(0.77, 0.611);
        break;
      case "secured":
      case "hooked":
      case "rail":
        hit(p.wood);
        rattle(0.617, 0.813);
        break;
      case "landing":
      case "gunner":
        hit(true, 0.843);
        break;
      case "catch":
        latch(0, 1.217);
        rattle(0.841, 0.547);
        ring(172, 396, 0.197, 0.046, 0.054, true);
        break;
      case "sever":
        ring(2113, 518, 0.189, 0.076);
        rattle(0.746, 1.051);
        breath(1777, 376, 1.354, 0.223, 0.319);
        break;
      case "oath":
        breath(424, 1861, 0.681, 0.367, 0.297);
        breath(1623, 171, 0.812, 0.481, 0.334, 0.123);
        latch(0.18, 0.876);
        break;
      case "colors":
        // A free shackle, the dropped iron, then a flap of sailcloth.
        rattle(0.734, 1.496);
        ring(182, 45, 0.434, 0.147, 0.369);
        breath(477, 134, 0.91, 0.398, 0.326, 0.393);
        latch(0.423, 0.898);
        latch(0.538, 0.563);
        breath(1789, 346, 0.813, 0.433, 0.29, 0.537);
        break;
    }
  }
  return { play };
})();
if (typeof module !== "undefined") module.exports = FrostBoardingAudio;
