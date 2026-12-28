"use strict";
// Short positional effects. Trigger by actual draw, release and impact,
// so interrupting a wind-up never plays its unspent stroke.
const FrostRaidAudio = (() => {
  const bus = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  function play(ctx, out, type, p, h, camera) {
    if (!p || !Number.isFinite(p.x + p.z) || !h || !ctx || !out) return;
    if (type === "raidArrive" && p.plunder !== 2) return;
    const { ring, breath } = bus.voice(ctx, out, p, h, camera);
    const wood = (t, k) => {
      ring(221, 77, 0.122, 0.079 * k, t);
      breath(808, 274, 1.55, 0.122, 0.277 * k, t);
      breath(2386, 1154, 1.65, 0.079, 0.192 * k, t + 0.009);
    };
    const pawl = (t, k) => {
      breath(3966, 1722, 2.32, 0.059, 0.168 * k, t);
      ring(1588, 1197, 0.08, 0.0162 * k, t);
      ring(732, 619, 0.095, 0.022 * k, t + 0.009);
    };
    const hammer = (t, k) => {
      ring(114, 38, 0.242, 0.122 * k, t);
      breath(342, 79, 1.18, 0.38, 0.613 * k, t);
      breath(1396, 352, 1.72, 0.161, 0.28 * k, t + 0.008);
    };
    switch (type) {
      case "raidArrive":
        breath(231, 132, 3.16, 0.555, 0.423);
        wood(0.064, 0.84);
        ring(373, 619, 0.278, 0.047, 0.095, true);
        wood(0.355, 0.77);
        break;
      case "raidBeach":
        breath(368, 1141, 0.906, 0.443, 0.277);
        breath(2604, 1138, 1.01, 0.226, 0.186, 0.059);
        wood(0.209, 0.89);
        pawl(0.24, 0.85);
        break;
      case "raidDeck":
        breath(243, 987, 4.51, 0.467, 0.234);
        for (const t of [0, 0.048, 0.125, 0.241]) pawl(t, 0.914);
        break;
      case "raidWind": {
        const a = p.plunderState.action;
        if (a === "thrust") {
          breath(394, 1109, 1.78, 0.269, 0.293);
          breath(1943, 1192, 4.59, 0.158, 0.148, 0.086);
        } else if (a === "bolt") {
          breath(435, 1017, 5.72, 0.296, 0.23);
          pawl(0.136, 1);
        } else {
          ring(127, 294, 0.532, 0.048, 0, true);
          breath(159, 634, 7.43, 0.62, 0.329);
          for (const t of [0.063, 0.162, 0.247, 0.316, 0.371, 0.415]) pawl(t, 0.87);
          if (a === "rush") wood(0.212, 0.89);
        }
        break;
      }
      case "raidBrace":
        pawl(0.021, 0.8);
        breath(745, 224, 1.71, 0.224, 0.219);
        break;
      case "raidVolley":
      case "raidLoose":
        if (p.rays) {
          hammer(0, 0.746);
          wood(0.073, 0.85);
        } else wood(0, 0.67);
        ring(687, 131, 0.111, 0.038, 0.006);
        breath(4387, 1342, 3.13, 0.166, 0.224, 0.011);
        breath(859, 312, 0.86, 0.317, 0.282, 0.014);
        break;
      case "raidThrow":
        breath(
          p.heavy ? 204 : 751,
          p.heavy ? 82 : 1821,
          0.6,
          p.heavy ? 0.337 : 0.183,
          p.heavy ? 0.399 : 0.192
        );
        if (p.heavy) {
          wood(0.046, 0.72);
          pawl(0.024, 0.65);
        }
        break;
      case "raidClash":
        if (p.kind === "smash" || p.kind === "rush") {
          hammer(0, p.solid ? 1 : 0.681);
          pawl(0.064, 0.713);
        } else if (p.to === "wall" && p.wall?.material === "wood") wood(0, 0.63);
        break;
      case "raidGate":
        if (p.n > 12) hammer(0, 1.09);
        wood(0.017, p.n > 12 ? 1.07 : 0.728);
        for (const t of [0.071, 0.109, 0.196]) breath(2076, 888, 2.43, 0.134, 0.172, t);
        break;
      case "raidMend":
        for (const t of [0, 0.228, 0.433]) {
          wood(t, 0.88);
          pawl(t + 0.005, 0.55);
        }
        break;
      case "raidTie":
        wood(0, 0.71);
        pawl(0.036, 1);
        breath(594, 1485, 2.93, 0.208, 0.215);
        ring(148, 417, 0.189, 0.047);
        break;
      case "raidLift":
        breath(1566, 431, 2.35, 0.247, 0.203);
        pawl(0.149, 0.826);
        break;
      case "raidOpen":
        breath(683, 119, 4.71, 0.257, 0.279);
        pawl(0.128, 0.86);
        break;
      case "raidSnap":
        hammer(0, p.fast ? 1.16 : 0.9);
        breath(3294, 688, 0.92, 0.214, 0.348);
        ring(968, 178, 0.233, 0.061, 0.015);
        wood(0.041, 1);
        pawl(0.114, 1);
        wood(0.287, 0.72);
        break;
    }
  }
  return { play };
})();
if (typeof module !== "undefined") module.exports = FrostRaidAudio;
