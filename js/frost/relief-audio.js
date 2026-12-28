"use strict";
// One-shots at the position of the axle or the enemy's actual contact.
// They use the effects bus, so pause, focus loss and mute remain global.
const FrostReliefAudio = (() => {
  const bus = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  const kinds = ["depart", "rush", "hit", "shove", "mend", "arrived", "lost"];
  function play(ctx, out, p, hero, camera) {
    const { kind, cart: c } = p;
    if (!c || !kinds.includes(kind)) return;
    const { ring, breath } = bus.voice(ctx, out, (kind === "shove" && p.enemy) || c, hero, camera);
    // The two iron rings of the axle follow the load. A sack, a box
    // of tools and a brass lantern do not sound alike when they land.
    function load(t, f) {
      if (c.load === 0) {
        breath(452, 128, 1.5, 0.21, 0.32 * f, t);
        ring(92, 56, 0.134, 0.094 * f, t + 0.016);
      } else if (c.load === 1) {
        for (const [x, hz] of [
          [0, 1053],
          [0.018, 1707],
          [0.043, 794],
        ]) {
          ring(hz, hz * 0.938, 0.092, 0.022 * f, t + x);
          breath(hz * 2, hz, 3, 0.059, 0.163 * f, t + x);
        }
      } else {
        breath(1962, 967, 2, 0.072, 0.19 * f, t);
        ring(1812, 1772, 0.344, 0.031 * f, t + 0.006);
        ring(3108, 3057, 0.198, 0.013 * f, t + 0.006);
      }
    }
    function spoke(t, f) {
      ring(218, 119, 0.098, 0.056 * f, t);
      breath(952, 454, 1.46, 0.098, 0.251 * f, t + 0.005);
    }
    switch (kind) {
      case "depart":
        breath(623, 336, 8.1, 0.412, 0.24);
        spoke(0.076, 0.87);
        spoke(0.255, 0.63);
        load(0.12, 0.67);
        break;
      case "rush":
        breath(168, 1387, 0.74, 0.436, 0.234);
        for (const [i, t] of [0, 0.119, 0.201, 0.26, 0.306].entries()) spoke(t, 1.26 - i * 0.174);
        break;
      case "mend":
        ring(405, 291, 0.156, 0.026);
        breath(347, 1233, 1.7, 0.137, 0.114);
        ring(806, 745, 0.082, 0.026, 0.084);
        break;
      case "shove":
        ring(122, 45, 0.17, 0.112);
        breath(845, 157, 0.81, 0.253, 0.316);
        breath(3014, 1856, 1.8, 0.052, 0.225);
        break;
      case "hit": {
        const source = p.source;
        const f = Math.min(1.18, 0.56 + Math.sqrt(p.n || 1) * 0.096);
        if (source === 2) {
          ring(94, 29, 0.31, 0.126 * f);
          breath(363, 81, 2, 0.28, 0.54 * f);
        } else if (source === 1) {
          breath(982, 213, 1.19, 0.37, 0.46 * f);
          breath(3470, 810, 1.45, 0.11, 0.33 * f, 0.024);
          ring(116, 51, 0.247, 0.107 * f);
        } else {
          ring(616, 201, 0.079, 0.053 * f);
          breath(2127, 446, 1.17, 0.166, 0.34 * f);
        }
        load(0.038, 0.66 * f);
        break;
      }
      case "arrived":
        spoke(0, 0.73);
        breath(1768, 246, 3.2, 0.224, 0.3);
        ring(181, 96, 0.192, 0.091, 0.172);
        load(0.201, 1.1);
        break;
      case "lost":
        breath(1769, 116, 0.89, 0.549, 0.341, 0.038);
        ring(86, 25, 0.395, 0.159, 0.049);
        spoke(0.198, 1.03);
        load(0.278, 1.163);
        spoke(0.478, 0.56);
        break;
    }
  }
  return { kinds, play };
})();
if (typeof module !== "undefined") module.exports = FrostReliefAudio;
