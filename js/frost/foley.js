"use strict";
// A local shoe, articulated metal and granular surface. Render a short
// mono impulse once per material/foot, then pan and pitch at contact.
// Values are heel modes (Hz), decay, friction cutoff and grit count.
const FrostFoley = (() => {
  const rows = {
    stone: [130, 447, 0.043, 2280, 12],
    wood: [114, 278, 0.077, 1284, 6],
    bronze: [221, 864, 0.132, 3140, 3],
    water: [82, 554, 0.031, 3944, 34],
    snow: [86, 191, 0.037, 1158, 62],
    ice: [180, 1837, 0.077, 4187, 14],
    ash: [104, 341, 0.038, 1806, 37],
    deck: [126, 337, 0.092, 2288, 26],
    earth: [93, 166, 0.04, 872, 39],
  };
  const tau = Math.PI * 2;
  function instrument(rate, pitch, seed, length) {
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const data = new Float32Array(Math.ceil(rate * length));
    const offset = (t) => Math.floor(t * rate);
    const tone = (time, hz, tauSec, gain, drop = 0) => {
      let phase = 0;
      const dt = 1 / rate,
        freq = tau * hz * pitch * dt,
        fall = Math.exp(-dt / tauSec);
      const sweep = Math.exp(-dt / 0.013);
      for (let i = offset(time), k = 0; i < data.length && gain > 0.00008; i++, k++) {
        data[i] += Math.sin(phase) * gain * Math.min(1, (k * dt) / 0.0013);
        phase += freq * (1 + drop);
        gain *= fall;
        drop *= sweep;
      }
    };
    const rasp = (time, hz, seconds, gain, attack) => {
      const dt = 1 / rate,
        a = 1 - Math.exp(-tau * dt * hz),
        h = 1 - Math.exp(-tau * dt * hz * 0.134);
      const fade = Math.exp(-dt / seconds);
      let low = 0,
        base = 0;
      for (let i = offset(time), k = 0; i < data.length && gain > 0.0001; i++, k++) {
        low += (random() * 2 - 1 - low) * a;
        base += (low - base) * h;
        data[i] += (low - base) * gain * Math.min(1, (k * dt) / attack);
        gain *= fade;
      }
    };
    return { tone, rasp, random, data };
  }
  function render(rate, kind, right, strike = false) {
    const [lo, hi, tail, filter, bits] = rows[kind];
    const wet = kind === "water" || kind === "deck";
    const soft = kind === "earth" || kind === "snow" || kind === "ash";
    const wood = kind === "wood" || kind === "deck";
    const hard = kind === "bronze" || kind === "ice";
    const pitch = right ? 1.036 : 0.961;
    const { tone, rasp, random, data } = instrument(
      rate,
      pitch,
      2377 + lo * 41 + (right ? 17 : 0),
      hard ? 0.491 : wet ? 0.35 : 0.284,
    );
    const roll = 0.043 + random() * 0.029,
      heel = soft ? 0.18 : wet ? 0.226 : 0.293;
    if (strike) {
      // Wide blow and the much shorter bite of a cutting edge. A buried
      // head absorbs the high partials before the handle springs back.
      tone(0.0007, lo * 0.84, tail * 0.83, 0.461, 1.113);
      tone(0.0009, hi * 0.931, tail * 1.134, soft ? 0.062 : 0.214, 0.039);
      tone(0.005, 109, 0.073, 0.127, 0.819);
      rasp(0.0007, filter * (soft ? 1.21 : 1.76), soft ? 0.054 : 0.025, 0.927, 0.0008);
      rasp(soft ? 0.025 : 0.066, filter * 0.642, soft ? 0.043 : 0.025, 0.34, 0.009);
      if (!soft) {
        tone(0.001, hi * 2.174, tail * 0.661, 0.091, 0.013);
        tone(0.024, wood ? 172 : 673, 0.076, 0.061);
      }
    } else {
      // Heel, resonating substrate, then the ball of the foot coming down.
      tone(0.001, lo, tail * 0.697, heel, 0.596);
      tone(0.002, hi, tail, wood ? 0.121 : hard ? 0.086 : soft ? 0.031 : 0.064, 0.076);
      tone(roll, lo * 0.836, 0.032, 0.143, 0.235);
      rasp(0.001, filter, soft ? 0.052 : 0.018, 0.62, 0.0017);
      rasp(roll, filter * 1.17, wet ? 0.054 : 0.033, 0.288, 0.005);
      if (wood) {
        tone(0.003, hi * 1.594, 0.062, 0.064);
        tone(0.042, lo * 2.572, 0.041, 0.085);
        rasp(0.016, 913, 0.066, 0.179, 0.023);
      }
      if (hard) {
        tone(0.003, hi * 1.614, tail * 0.61, 0.044);
        tone(0.017, hi * 2.076, tail * 0.35, 0.037);
      }
    }
    // Crush a few grains underfoot. Splashes re-enter after the boot has
    // rolled, with a short upward chirp from the collapsing air pockets.
    for (let j = 0; j < bits; j++) {
      const u = random();
      const delay = wet ? 0.027 + 0.204 * u * u : 0.008 + 0.12 * u;
      const cutoff = filter * (0.628 + random() * 1.773);
      rasp(delay, cutoff, wet ? 0.008 : 0.0032, 0.055 + 0.165 * random(), 0.00074);
      if (wet && j % 3 === 0) tone(delay, 1173 + random() * 1048, 0.012, 0.028 + random() * 0.024, -0.761);
    }
    // Separate the shin harness from the initial hard transient.
    if (!strike) {
      const clip = 0.058 + random() * 0.046;
      rasp(clip, 6182, 0.017, 0.104, 0.0007);
      tone(clip, 1664, 0.019, 0.025, 0.012);
      tone(clip + 0.017, 2401, 0.022, 0.016);
    }
    return finish(data, rate);
  }
  function finish(data, rate) {
    for (let i = 0; i < data.length; i++)
      data[i] = Math.tanh(data[i] * 1.483) * Math.min(1, (data.length - i - 1) / (rate * 0.028));
    return data;
  }
  // A shell first opens at a stressed point, then the detached pieces
  // sound at each actual landing. The early waves are the fragment's
  // bending modes, followed by the surface responding to the impact.
  function scatter(rate, kind, ground = "stone") {
    const [low, high, tail, cutoff] = rows[ground] || rows.stone;
    const crack = kind === "split" || kind === "thaw";
    const glass = kind === "crystal";
    const wood = kind === "wood" || kind === "bone" || kind === "scale";
    const soft = ground === "snow" || ground === "earth" || ground === "ash";
    const water = ground === "water";
    const { tone, rasp, random, data } = instrument(
      rate,
      1,
      low * 19 + kind.charCodeAt(1),
      kind === "steam" ? 0.695 : crack ? 0.371 : 0.46,
    );
    if (kind === "steam") {
      // Compressive tick, escaping vapour, then individual droplets.
      tone(0, 649, 0.033, 0.151, 0.473);
      tone(0.002, 1701, 0.041, 0.103, 0.134);
      rasp(0.0006, 7054, 0.018, 0.627, 0.001);
      rasp(0.014, 4716, 0.172, 0.683, 0.041);
      rasp(0.052, 1847, 0.138, 0.493, 0.046);
      for (let i = 0; i < 9; i++) {
        const delay = 0.126 + random() * 0.32;
        tone(delay, 1107 + random() * 1482, 0.006, 0.024, -0.63);
        rasp(delay, 4338, 0.004, 0.214, 0.001);
      }
    } else if (kind === "arc") {
      tone(0, 91, 0.082, 0.218, 2.42);
      rasp(0.001, 8641, 0.024, 0.861, 0.0007);
      tone(0.003, 313, 0.024, 0.187, 0.411);
      for (let j = 0; j < 12; j++) {
        const t = 0.006 + random() ** 1.981 * 0.251;
        const s = 0.161 + 0.785 * random();
        rasp(t, 2484 + random() * 5816, 0.003 + 0.009 * random(), s * 0.721, 0.00024);
        tone(t, 783 + random() * 1427, 0.004, s * 0.048, 0.751);
      }
    } else if (crack) {
      const broken = kind === "split";
      const n = broken ? 18 : 8;
      tone(0, broken ? 361 : 1728, 0.043, 0.216, 0.685);
      tone(0.004, 2139, 0.067, 0.123, 0.001);
      rasp(0.002, 5734, 0.03, 0.913, 0.00058);
      for (let k = 0; k < n; k++) {
        const t = 0.003 + 0.155 * random() ** 1.78;
        const hz = 1243 + random() ** 0.55 * 3379;
        tone(t, hz, 0.014 + 0.016 * random(), 0.036 + 0.071 * random(), -0.116);
        rasp(t, hz * 1.58, 0.004, 0.19 + random() * 0.581, 0.00039);
      }
    } else {
      // Soft ground truncates the ringing. The clunk under the metal
      // and the pitched air pockets on wet stone have separate onsets.
      const decay = (soft ? 0.337 : water ? 0.509 : 1) * (wood ? 0.35 : 1);
      const f = glass ? 2354 : wood ? 524 : kind === "bronze" ? 839 : 967;
      tone(0.0005, low, tail * 0.681, glass ? 0.076 : 0.319, 0.379);
      tone(0.0008, high, tail * 0.81, 0.099, 0.029);
      rasp(0.0003, cutoff * 1.763, soft ? 0.036 : 0.012, 0.86, 0.00063);
      for (const [mode, ratio, ring] of [
        [1, 0.251, 0.093],
        [1.683, 0.138, 0.067],
        [2.193, 0.121, 0.038],
        [2.751, 0.076, 0.051],
      ]) {
        tone(0.001, f * mode, ring * decay, ratio, 0.006);
      }
      if (water) {
        for (let i = 0; i < 6; i++)
          tone(0.026 + random() * 0.09, 871 + random() * 1527, 0.013, 0.061, -0.815);
        rasp(0.013, 3718, 0.049, 0.328, 0.006);
      } else if (glass) {
        for (let k = 0; k < 3; k++) {
          const t = 0.027 + 0.136 * random(),
            hz = 2179 + 1258 * random();
          tone(t, hz, 0.047 * decay, 0.089);
          rasp(t, 5809, 0.006, 0.181, 0.0011);
        }
      } else rasp(0.009, cutoff * 0.63, 0.041, 0.298, 0.009);
    }
    return finish(data, rate);
  }
  return { rows, render, scatter };
})();
if (typeof module !== "undefined") module.exports = FrostFoley;
