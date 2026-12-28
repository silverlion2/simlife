"use strict";
// Transient effects share the city's bus. A simultaneous collapse,
// splash and screen of arrows must not stack the same echo twenty times.
const FrostSallyAudio = (() => {
  const W = typeof module !== "undefined" ? require("./warband-audio") : null;
  const groups = [
    "land",
    "gate",
    "wound",
    "dent",
    "burst",
    "mend",
    "knock",
    "block",
    "fall",
    "wave",
    "rest",
    "won",
    "lost",
    "launch",
    "winch",
    "sling",
    "ordnance",
  ];
  function group(audio, bus) {
    const mix = audio.createGain();
    mix.gain.value = 0.75;
    mix.connect(bus);
    const entries = new Map();
    let last = -1,
      off = false;
    function sound(e, camera, p) {
      if (!groups.includes(e.kind) || !Number.isFinite(e.x + e.z)) return;
      const tag = e.kind + (e.kind === "launch" ? e.source : "");
      const time = audio.currentTime;
      if (time - (entries.get(tag) ?? -2) < (tag === "dent" ? 0.153 : 0.074)) return;
      entries.set(tag, time);
      const delta = Math.min(1, 14 / p.h);
      const ui = ["wave", "won", "lost", "rest"].includes(tag);
      const listener = ui ? e : { x: e.x + (p.x - e.x) * delta, z: e.z + (p.z - e.z) * delta };
      const { ring, breath } = (W || FrostWarbandAudio).voice(audio, mix, e, listener, camera);
      const stone = (g) => {
        breath(2847, 562, 1.311, 0.097, 0.19 * g);
        breath(921, 127, 0.721, 0.21, 0.217 * g, 0.057);
        ring(237, 79, 0.108, 0.072 * g);
      };
      const iron = (g, s) => {
        for (const [f, t, k] of [
          [378, 0.37, 1],
          [827, 0.19, 0.74],
          [1361, 0.49, 0.42],
          [2004, 0.17, 0.34],
          [2743, 0.081, 0.21],
        ])
          ring(f * s, f * s * 0.981, t, g * k);
        breath(4393, 1151, 0.81, 0.092, g * 1.87);
      };
      const snap = (s, g) => {
        breath(3247 * s, 978 * s, 2.8, 0.051, 0.144 * g);
        ring(411 * s, 152 * s, 0.11, 0.071 * g);
        breath(1272 * s, 347 * s, 1.03, 0.17, 0.138 * g, 0.029);
      };
      switch (tag) {
        case "land":
          breath(369, 1234, 0.75, 0.26, 0.28);
          breath(1548, 437, 1.2, 0.447, 0.176, 0.091);
          break;
        case "winch":
          for (let i = 0; i < 4; i++) {
            breath(1647, 832, 2.94, 0.053, 0.093, i * 0.11);
            ring(297 - i * 15, 128, 0.086, 0.053, i * 0.11);
          }
          breath(481, 743, 4.8, 0.33, 0.102, 0.043);
          break;
        case "sling":
          snap(0.47, 1.37);
          ring(168, 39, 0.314, 0.14);
          breath(493, 2371, 1.61, 0.395, 0.187, 0.009);
          break;
        case "ordnance":
          if (e.n === 0) {
            stone(1.74);
            ring(157, 34, 0.426, 0.203);
            for (let i = 0; i < 3; i++) breath(2026 - i * 221, 210, 1.31, 0.235, 0.127, 0.118 + i * 0.089);
          } else if (e.n === 1) {
            iron(0.03, 1.97);
            breath(3798, 1419, 1.68, 0.14, 0.194);
            ring(138, 45, 0.273, 0.118);
            breath(1073, 139, 0.77, 1.064, 0.326, 0.048);
          } else {
            snap(0.83, 1.02);
            breath(3374, 216, 0.91, 0.531, 0.227);
            for (let i = 0; i < 4; i++) ring(502 + i * 92, 277, 0.138, 0.053, 0.057 * i);
          }
          break;
        case "launchbolt":
          snap(1.36, 1.03);
          breath(2086, 408, 2.6, 0.21, 0.067, 0.047);
          break;
        case "launchfire":
          snap(0.82, 1.38);
          breath(993, 198, 0.67, 0.39, 0.219, 0.072);
          break;
        case "launchshell":
          ring(163, 38, 0.247, 0.145);
          breath(1009, 137, 0.59, 0.347, 0.288);
          breath(643, 3279, 4.97, 0.428, 0.094, 0.083);
          break;
        case "gate":
          for (let i = 0; i < 4; i++) breath(1100 + i * 173, 412, 2.31, 0.093, 0.125, i * 0.061);
          ring(e.n ? 116 : 88, 43, 0.33, 0.144, 0.206);
          stone(0.73);
          break;
        case "burst":
          ring(117, 34, 0.332, 0.174);
          breath(2711, 476, 0.98, 0.126, 0.194);
          breath(486, 87, 0.52, 0.422, 0.271, 0.043);
          break;
        case "fall":
          stone(1.47);
          ring(85, 29, 0.624, 0.163);
          for (let i = 0; i < 5; i++)
            breath(1961 - i * 116, 103, 0.81, 0.369, 0.22 - i * 0.027, 0.106 * i + 0.062);
          break;
        case "block":
          iron(0.029, 1.714);
          stone(0.42);
          break;
        case "knock":
          iron(0.062, 0.766);
          ring(121, 39, 0.322, 0.143);
          break;
        case "dent":
          stone(0.947);
          break;
        case "wound":
          if (e.source === "shell") return;
          if (e.side === "guard") iron(0.053, 0.873);
          else snap(0.64, 0.83);
          ring(146, 52, 0.123, 0.076);
          break;
        case "mend":
          snap(0.663, 0.823);
          iron(0.028, 1.56);
          break;
        case "wave":
          iron(0.067, 0.693);
          ring(132, 48, 0.523, 0.114);
          break;
        case "rest":
          iron(0.062, 1.137);
          break;
        case "won":
          iron(0.085, 1.272);
          breath(343, 2345, 0.91, 0.681, 0.139, 0.097);
          break;
        case "lost":
          ring(97, 33, 0.736, 0.157);
          stone(1.33);
          break;
      }
    }
    function hear(r, camera, pose) {
      if (off) return;
      for (const e of r.events)
        if (e.id > last) {
          last = e.id;
          sound(e, camera, pose);
        }
    }
    function stop() {
      if (off) return;
      off = true;
      mix.gain.setTargetAtTime(0, audio.currentTime, 0.012);
      setTimeout(() => mix.disconnect(), 125);
    }
    return { hear, stop };
  }
  return { group, groups };
})();
if (typeof module !== "undefined") module.exports = FrostSallyAudio;
