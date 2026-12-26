"use strict";
// Mechanical and material cues. A stroke, lock or impact only sounds
// when it actually happens; interruption leaves no queued attack.
const FrostMarionetteAudio = (() => {
  const spatial = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  function play(context, bus, p, hero, camera) {
    const { ring, breath } = spatial.voice(context, bus, p, hero, camera);
    // Bearing chatter and a short resonant knock through the timber.
    function click(delay, level = 1) {
      ring(251, 84, 0.114, 0.071 * level, delay);
      ring(693, 429, 0.043, 0.037 * level, delay + 0.008);
      breath(1827, 713, 1.41, 0.059, 0.218 * level, delay);
    }
    switch (p.kind) {
      case "tell":
        if (p.id === 0) {
          click(0);
          click(0.171, 0.87);
          breath(717, 2583, 1.381, 0.547, 0.221, 0.113);
          ring(843, 1931, 0.394, 0.028, 0.127, true);
        } else if (p.id === 1) {
          breath(368, 1491, 1.424, 0.436, 0.193);
          for (const t of [0, 0.139, 0.235, 0.297, 0.341]) click(t, 0.581);
          ring(127, 246, 0.349, 0.084, 0, true);
        } else {
          // The split rim hums under the increasing load of the cord.
          ring(238, 596, 0.619, 0.048, 0, true);
          ring(358, 819, 0.587, 0.036, 0.019, true);
          breath(1631, 3723, 5.614, 0.624, 0.254);
          click(0.309);
        }
        break;
      case "release":
      case "second":
        if (p.id === 2) {
          breath(4217, 648, 1.751, 0.553, 0.419);
          ring(619, 214, 0.548, 0.073, 0.014, true);
          ring(1377, 474, 0.461, 0.028, 0.049);
        } else {
          const k = p.kind === "second" ? 0.795 : 1;
          breath(438 * k, 2751 * k, 0.942, 0.198, 0.337);
          breath(2083 * k, 438 * k, 1.321, 0.299, 0.312, 0.098);
          ring(173 * k, 56, 0.213, 0.071);
          ring(1719 * k, 614 * k, 0.289, 0.027, 0.083);
        }
        break;
      case "lock":
      case "link":
        click(0, 1.334);
        breath(1828, 523, 1.31, 0.436, 0.257, 0.046);
        if (p.kind === "link") {
          ring(1258, 1127, 0.393, 0.054, 0.023);
          ring(1997, 1921, 0.277, 0.037, 0.037);
        } else ring(333, 108, 0.176, 0.081, 0.041);
        break;
      case "land":
        ring(149, 39, 0.42, 0.164);
        ring(772, 539, 0.161, 0.05, 0.028);
        breath(836, 144, 0.671, 0.369, 0.477);
        for (const t of [0.091, 0.146, 0.181]) breath(2637, 1029, 0.861, 0.105, 0.147, t);
        break;
      case "strike":
        breath(1169, 326, 0.791, 0.171, 0.229);
        ring(249, 53, 0.121, 0.077);
        break;
      case "break":
        click(0);
        click(0.073);
        breath(813, 239, 0.827, 0.279, 0.234, 0.077);
        break;
      case "cut":
      case "fallen":
        // A high, short pluck followed by silk ripping off the spindle.
        ring(1479, 331, 0.144, 0.088);
        ring(2296, 576, 0.091, 0.046, 0.009);
        breath(3141, 889, 1.471, 0.291, 0.392, 0.029);
        click(0.083);
        if (p.kind === "fallen") {
          ring(168, 43, 0.61, 0.139, 0.022, true);
          breath(1298, 272, 0.941, 0.617, 0.379, 0.041);
        }
        break;
      case "ground":
        // The bar itself lands after the lamp cords are already loose.
        ring(129, 37, 0.316, 0.181);
        breath(738, 136, 0.727, 0.243, 0.34);
        for (const t of [0, 0.031, 0.13, 0.24]) click(t, t === 0 ? 0.61 : 0.446);
        break;
      case "dead":
        for (const t of [0, 0.041, 0.123, 0.264, 0.42]) click(t, 0.917);
        for (const f of [1726, 2891, 3921]) ring(f, f * 0.591, 0.341, 0.026, 0.014);
        breath(2646, 487, 1.094, 0.557, 0.227);
        ring(121, 32, 0.641, 0.133, 0.126);
        break;
    }
  }
  return { play };
})();
if (typeof module !== "undefined") module.exports = FrostMarionetteAudio;
