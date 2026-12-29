"use strict";
// Short, dry mono recordings made in memory. A moving sound is a single
// source, panner and gain, even when it contains dozens of tiny impacts.
// The game supplies every contact. A wind-up never schedules its blow.
const FrostHuntAudio = (() => {
  const banks = new WeakMap();
  const limit = (v, min, max) => Math.max(min, Math.min(max, v));

  function tools(samples, key, rate) {
    const turn = (Math.PI * 2) / rate;
    const frame = (t) => Math.round(t * rate);
    // Private repeatable noise. Never depend on the world's random stream.
    let seed = 7393;
    for (const c of key) seed = (Math.imul(seed, 67) + c.charCodeAt(0)) >>> 0;
    const roll = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

    // A moving air resonance. The white source is compensated for bandwidth
    // so a low wing wash stays audible beside the high rustle of sailcloth.
    /** @param {Float32Array|null} [source] */
    function air(at, len, from, to, q, level, crest = 0.06, source = null) {
      const start = frame(at),
        n = Math.min(frame(len), samples.length - start);
      let z1 = 0,
        z2 = 0,
        a = 0,
        b = 0,
        feed = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        if (!(i % 48)) {
          const w = turn * (from + (to - from) * t);
          const d = Math.sin(w) / (2 * q);
          const r = 1 / (1 + d);
          a = 2 * Math.cos(w) * r;
          b = (d - 1) * r;
          feed = source ? d * r : Math.sqrt(d * r);
        }
        const x = (source ? source[i] : roll() * 2 - 1) * feed;
        const v = x + z1;
        z1 = z2 + a * v;
        z2 = -x + b * v;
        const k = t < crest ? t / crest : (1 - t) / (1 - crest);
        samples[start + i] += v * level * k * k * (3 - 2 * k);
      }
    }

    // Damped bending modes of a shaft, loose ferrule or chip. A large
    // frequency drop gives the short pressure wave on a ground strike.
    function mode(at, len, hz, level, end = hz) {
      const start = frame(at),
        n = Math.min(frame(len), samples.length - start);
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const t = 1 - i / n;
        const u = t * t * t;
        phase += turn * (end + (hz - end) * u * u);
        samples[start + i] += level * Math.sin(phase) * u * t * Math.min(1, i / 19);
      }
    }
    function fold(at, scale) {
      air(at, 0.106, 866, 239, 0.84, scale, 0.19);
      air(at, 0.067, 2890, 1156, 0.67, scale * 0.56);
      air(at + 0.052, 0.056, 1497, 327, 0.93, scale * 0.44);
    }
    function chips(at, spread, n, base, amount) {
      for (let j = 0; j < n; j++) {
        const t = at + spread * roll(),
          f = base * (0.72 + 1.38 * roll());
        const k = (0.4 + 0.6 * roll()) * amount;
        air(t, 0.012 + 0.033 * roll(), f, f * 0.69, 2.7, k);
        mode(t, 0.041 + 0.072 * roll(), f, k * 0.62);
      }
    }
    // Air pockets trapped in breaking water produce very short, rising
    // resonances. Scatter their sizes and onsets beneath the fine spray.
    function foam(at, span, n, base, level) {
      for (let i = 0; i < n; i++) {
        const u = roll(),
          t = at + span * u * u;
        const hz = base * (0.53 + 2.62 * roll() ** 2);
        const k = level * (1 - u * 0.62) * (0.64 + roll() * 0.68);
        air(t, 0.019 + 0.025 * roll(), 1857, 5108, 0.69, k);
        mode(t, 0.034 + 0.058 * roll(), hz, k, hz * (1.18 + 0.24 * roll()));
      }
    }
    function iron(at, k) {
      mode(at, 0.37, 562, 0.32 * k);
      mode(at, 0.61, 1479, 0.29 * k);
      mode(at + 0.003, 0.255, 2714, 0.15 * k);
      air(at, 0.038, 3458, 1294, 0.69, 0.49 * k);
    }
    // A single breath through a small syrinx. Its pitch follows the
    // pressure rise and drops sharply as the bird opens its bill.
    function chirp(at, len) {
      const start = frame(at),
        n = Math.min(frame(len), samples.length - start);
      let phase = 0,
        breath = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n,
          peak = t < 0.31 ? t / 0.31 : (1 - t) / 0.69;
        breath += (roll() - 0.5 - breath) * 0.071;
        const hz = 1314 + peak * 817 + 37 * Math.sin(turn * i * 31) + 257 * breath;
        phase += turn * hz;
        const wave = Math.sin(phase) + 0.22 * Math.sin(phase * 2.02 + 0.48);
        samples[start + i] += peak * (1.14 - 0.28 * peak) * (wave + 0.31 * breath);
      }
      air(at, len, 2448, 1342, 3.42, 0.39, 0.36);
    }
    // A flexible throat, excited by asymmetric, irregular pulses. Slide
    // two formants independently of the vocal folds. No tuned intervals.
    function bellow(at, len, from, crest, end, jaw) {
      const n = frame(len),
        glottis = new Float32Array(n);
      let cycle = 0,
        breath = 0,
        pressure = 0,
        jitter = 0,
        beat = 0,
        rasp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const s = t < 0.36 ? t / 0.36 : (1 - t) / 0.64;
        const f = (t < 0.36 ? from : end) * (1 - s) + crest * s;
        pressure += 0.022 * (roll() - 0.5 - pressure);
        cycle += (f * (1 + jitter + pressure + 0.058 * Math.sin(i * turn * 9.46))) / rate;
        if (cycle >= 1) {
          cycle--;
          jitter = 0.096 * (roll() - 0.5);
          beat++;
        }
        const width = 0.31 + 0.22 * s;
        const k = Math.min(1, cycle / width);
        const pulse = k * k * (1 - k) * 6.75;
        breath += 0.29 * (roll() - 0.5 - breath);
        // An upper membrane rasps against the vibrating gill slit. Its
        // speed follows the air pressure, not a harmonic of the low call.
        rasp += turn * f * (3.85 + jaw + 1.21 * s + 3.61 * pressure);
        const snarl = Math.sin(rasp + 0.93 * Math.sin(cycle * Math.PI * 2));
        glottis[i] =
          pulse * (beat % 2 ? 1 : 0.62) + breath * (0.17 + pulse) + (0.16 + 0.54 * pulse) * snarl;
      }
      air(at, len, 192 * jaw, 107 * jaw, 2.36, 1.5, 0.31, glottis);
      air(at, len, 363 * jaw, 887 * jaw, 3.33, 1.87, 0.47, glottis);
      air(at, len, 1378 * jaw, 485 * jaw, 5.84, 1.52, 0.51, glottis);
      air(at, len, 892 * jaw, 487 * jaw, 1.7, 0.069, 0.38);
      air(at, len, 141, 64, 0.94, 0.094, 0.41);
    }
    return { roll, air, mode, fold, chips, foam, iron, bellow, chirp };
  }

  // Each recipe is a duration in seconds and a set of material layers.
  /** @type {Record<string, [number, (layers: ReturnType<typeof tools>) => void]>} */
  const recipes = {
    cast: [
      0.34,
      ({ air, fold, iron }) => {
        iron(0, 0.17);
        fold(0.008, 0.34);
        air(0.014, 0.26, 558, 1886, 1.22, 0.36, 0.32);
        air(0.046, 0.286, 2505, 484, 7.48, 0.35, 0.37);
        air(0.08, 0.245, 913, 356, 18.74, 0.246, 0.25);
        fold(0.143, 0.27);
        fold(0.204, 0.16);
      },
    ],
    recall: [
      0.418,
      ({ air, fold, iron, mode }) => {
        air(0, 0.137, 249, 689, 1.28, 0.45);
        air(0.022, 0.272, 472, 2697, 2.48, 0.43, 0.76);
        air(0.087, 0.223, 158, 886, 0.97, 0.44, 0.65);
        fold(0.19, 0.45);
        mode(0.263, 0.14, 279, 0.61, 89);
        iron(0.271, 0.62);
        fold(0.302, 0.31);
      },
    ],
    iron: [
      0.392,
      ({ iron, fold }) => {
        iron(0, 0.73);
        fold(0.027, 0.29);
      },
    ],
    stake: [
      0.574,
      ({ mode, air, iron, fold, chips }) => {
        mode(0, 0.29, 194, 1.11, 47);
        air(0, 0.205, 407, 78, 1.28, 0.54, 0.029);
        air(0, 0.082, 1225, 366, 1.3, 0.64, 0.031);
        iron(0.001, 1.28);
        mode(0.009, 0.523, 949, 0.373, 924);
        mode(0.034, 0.174, 148, 0.51, 79);
        iron(0.039, 0.56);
        chips(0.016, 0.204, 15, 1324, 0.19);
        fold(0.099, 0.51);
        fold(0.183, 0.25);
      },
    ],
    canvas: [
      0.26,
      ({ air, fold }) => {
        air(0, 0.26, 501, 197, 1.26, 0.35, 0.41);
        fold(0.041, 0.38);
        fold(0.137, 0.22);
      },
    ],
    // A wick sputtering in a draught. The very short dry crack stays
    // local while a separate breath follows the spark to the hunter.
    wick: [
      0.024,
      ({ air, mode }) => {
        air(0, 0.014, 4391, 1354, 0.82, 0.63);
        mode(0, 0.024, 1038, 0.82, 451);
        air(0.006, 0.017, 863, 3617, 1.16, 0.51);
        air(0.011, 0.011, 3178, 1597, 3.41, 0.64);
      },
    ],
    embers: [
      0.696,
      ({ air, mode, roll }) => {
        air(0, 0.676, 115, 392, 1.05, 0.72, 0.26);
        air(0, 0.52, 633, 2016, 0.76, 0.29, 0.37);
        mode(0, 0.22, 162, 0.38, 39);
        for (let i = 0; i < 32; i++) {
          const t = roll() * 0.628;
          air(t, 0.012 + 0.037 * roll(), 3730, 895, 1.02, 0.48 * (1 - t));
        }
      },
    ],
    frost: [
      0.516,
      ({ air, mode, chips }) => {
        air(0, 0.102, 2843, 914, 0.72, 0.54);
        air(0.01, 0.447, 3357, 7636, 3.4, 0.14, 0.18);
        mode(0.018, 0.341, 2035, 0.36, 2087);
        mode(0.032, 0.446, 3351, 0.27, 3439);
        chips(0.006, 0.165, 16, 2314, 0.36);
        chips(0.214, 0.181, 9, 3094, 0.14);
      },
    ],
    arc: [
      0.364,
      ({ air, mode }) => {
        for (const t of [0, 0.013, 0.046, 0.122, 0.149]) {
          const k = 1 - 3.72 * t;
          air(t, 0.033, 6072, 831, 0.76, k, 0.045);
          air(t + 0.004, 0.046, 1073, 187, 0.65, 0.74 * k);
        }
        mode(0.013, 0.254, 316, 0.65, 66);
        air(0.024, 0.33, 223, 67, 0.77, 0.46);
      },
    ],
    arrows: [
      0.361,
      ({ air, mode, roll }) => {
        for (let j = 0; j < 8; j++) {
          const t = roll() * 0.224;
          air(t, 0.038, 2931, 849, 2.6, 0.44);
          mode(t + 0.006, 0.116, 374 + 81 * j, 0.32, 186);
          air(t + 0.008, 0.073, 814, 434, 1.14, 0.39);
        }
      },
    ],
    seize: [
      0.952,
      ({ air, mode, iron, fold, chips }) => {
        mode(0, 0.27, 153, 0.72, 61);
        iron(0.004, 0.57);
        air(0.009, 0.512, 226, 1315, 0.89, 0.53, 0.54);
        fold(0.028, 0.49);
        fold(0.127, 0.47);
        fold(0.208, 0.64);
        air(0.115, 0.387, 799, 3113, 6.7, 0.193, 0.61);
        // Twin fasteners meet at the gauntlet, then loose brass settles.
        mode(0.416, 0.434, 713, 0.426);
        mode(0.417, 0.321, 1753, 0.261);
        iron(0.464, 0.972);
        mode(0.468, 0.461, 2782, 0.258);
        mode(0.469, 0.48, 1213, 0.324);
        chips(0.495, 0.264, 14, 2498, 0.213);
        air(0.471, 0.426, 4137, 1708, 3.32, 0.128);
      },
    ],
    cry: [
      1.24,
      ({ bellow, air, fold }) => {
        air(0, 0.308, 551, 122, 1.15, 0.21, 0.42);
        fold(0.088, 0.148);
        bellow(0.068, 1.132, 39, 68, 29, 1.03);
        air(0.491, 0.51, 470, 76, 1.23, 0.22, 0.32);
      },
    ],
    surge: [
      0.862,
      ({ bellow, air, chips }) => {
        air(0, 0.411, 86, 748, 0.68, 0.19, 0.27);
        bellow(0.009, 0.836, 44, 86, 64, 1.37);
        chips(0.128, 0.451, 13, 2864, 0.066);
      },
    ],
    split: [
      0.55,
      ({ chips, bellow, air, mode }) => {
        bellow(0.021, 0.511, 66, 88, 31, 1.39);
        mode(0, 0.212, 243, 0.69, 63);
        for (const t of [0, 0.029, 0.052, 0.135]) air(t, 0.072, 2351, 446, 1.65, 0.51);
        chips(0.031, 0.251, 17, 2704, 0.21);
      },
    ],
    fall: [
      1.366,
      ({ bellow, air, fold, chips, mode }) => {
        bellow(0, 1.15, 85, 63, 23, 0.81);
        air(0.07, 0.48, 1566, 173, 0.89, 0.287, 0.64);
        fold(0.245, 0.244);
        fold(0.328, 0.269);
        mode(0.418, 0.536, 121, 0.797, 34);
        air(0.406, 0.684, 264, 66, 1.11, 0.622);
        air(0.447, 0.867, 2376, 472, 1.2, 0.272, 0.163);
        chips(0.426, 0.461, 23, 1773, 0.154);
      },
    ],
    draw: [
      0.956,
      ({ air, fold, bellow }) => {
        bellow(0.008, 0.86, 31, 46, 69, 0.91);
        air(0, 0.911, 213, 721, 1.55, 0.32, 0.78);
        fold(0.55, 0.215);
        fold(0.74, 0.207);
      },
    ],
    wing: [
      0.624,
      ({ air, mode, fold }) => {
        air(0, 0.33, 1285, 376, 0.8, 0.43, 0.29);
        air(0.056, 0.54, 212, 61, 1.21, 0.91, 0.27);
        mode(0.139, 0.33, 107, 0.443, 43);
        fold(0.014, 0.29);
        fold(0.093, 0.34);
        fold(0.195, 0.23);
      },
    ],
    rush: [
      0.418,
      ({ air, mode }) => {
        air(0, 0.276, 946, 167, 1.27, 0.524, 0.47);
        air(0.05, 0.351, 411, 58, 1.15, 0.841, 0.29);
        air(0.06, 0.263, 3225, 477, 1.61, 0.194, 0.25);
        mode(0.085, 0.316, 116, 0.35, 49);
      },
    ],
    dive: [
      0.76,
      ({ air, mode, fold }) => {
        air(0, 0.664, 451, 62, 1.62, 0.71, 0.53);
        air(0.051, 0.386, 581, 1613, 3.72, 0.44, 0.68);
        air(0.211, 0.396, 2321, 338, 2.54, 0.28, 0.24);
        mode(0.297, 0.401, 116, 0.491, 49);
        air(0.312, 0.441, 321, 58, 1.34, 0.78, 0.19);
        fold(0.411, 0.248);
        fold(0.492, 0.189);
      },
    ],
    barb: [
      0.389,
      ({ air, chips }) => {
        air(0, 0.346, 253, 1937, 2.12, 0.44, 0.76);
        air(0.084, 0.29, 122, 771, 1.12, 0.49, 0.57);
        chips(0.107, 0.138, 8, 1426, 0.24);
      },
    ],
    whip: [
      0.334,
      ({ air, mode }) => {
        air(0, 0.144, 473, 2443, 1.63, 0.45, 0.74);
        air(0.089, 0.207, 4594, 365, 1.31, 0.55);
        air(0.099, 0.051, 3466, 719, 0.58, 0.89, 0.035);
        mode(0.102, 0.198, 261, 0.62, 57);
        air(0.115, 0.206, 411, 111, 1, 0.61);
      },
    ],
    // The barbed tip crosses the hunter at half a revolution.
    sweep: [
      0.88,
      ({ air, mode, chips }) => {
        air(0, 0.558, 117, 857, 1.41, 0.57, 0.66);
        air(0.123, 0.401, 621, 3072, 4.37, 0.47, 0.73);
        air(0.329, 0.188, 1385, 4838, 1.61, 0.35, 0.47);
        air(0.432, 0.076, 5715, 528, 0.66, 1.24, 0.036);
        mode(0.439, 0.244, 307, 0.81, 71);
        air(0.446, 0.351, 1513, 218, 1.33, 0.51);
        chips(0.492, 0.18, 9, 1453, 0.17);
        air(0.571, 0.308, 142, 55, 1.12, 0.394, 0.23);
      },
    ],
    undertow: [
      0.928,
      ({ air, fold }) => {
        air(0, 0.9, 241, 69, 1.05, 0.64, 0.46);
        air(0.061, 0.827, 1932, 507, 0.74, 0.27, 0.53);
        air(0.153, 0.66, 234, 883, 5.12, 0.23, 0.81);
        fold(0.341, 0.158);
        fold(0.625, 0.19);
      },
    ],
    steam: [
      0.81,
      ({ air, chips }) => {
        air(0, 0.784, 528, 171, 2.47, 0.47, 0.61);
        air(0.219, 0.56, 1513, 3922, 0.69, 0.216, 0.55);
        chips(0, 0.313, 7, 920, 0.27);
      },
    ],
    suck: [
      1.28,
      ({ air, fold }) => {
        air(0, 1.28, 117, 663, 1.31, 0.68, 0.86);
        air(0.078, 1.19, 472, 2282, 5.64, 0.27, 0.78);
        air(0.443, 0.815, 881, 129, 2.81, 0.37, 0.59);
        for (const t of [0.018, 0.274, 0.481, 0.647, 0.79, 0.91, 1.01, 1.09, 1.158])
          fold(t, 0.23 + t * 0.317);
      },
    ],
    charge: [
      0.978,
      ({ air, chips }) => {
        air(0, 0.956, 422, 1835, 4.33, 0.41, 0.83);
        air(0.174, 0.765, 1326, 4259, 2.23, 0.33, 0.79);
        chips(0.154, 0.708, 33, 3091, 0.33);
        air(0.369, 0.566, 232, 96, 1.3, 0.39, 0.53);
      },
    ],
    slam: [
      0.786,
      ({ mode, air, chips }) => {
        mode(0, 0.388, 154, 0.98, 42);
        mode(0.051, 0.514, 86, 0.544, 31);
        air(0, 0.494, 374, 57, 1.17, 0.83, 0.047);
        air(0, 0.171, 1342, 434, 0.71, 0.64);
        air(0.044, 0.713, 1714, 356, 1.14, 0.34, 0.154);
        chips(0.047, 0.391, 26, 1573, 0.25);
      },
    ],
    // Keep the long wash behind the animal. The sharpest transients are
    // reserved for a local impact on the pole or the knight.
    surf: [
      2.35,
      ({ air, foam }) => {
        air(0, 2.35, 146, 79, 0.94, 0.67, 0.41);
        air(0, 2.34, 247, 476, 0.75, 0.54, 0.62);
        air(0.019, 2.33, 1293, 2372, 0.54, 0.36, 0.37);
        for (const t of [0, 0.41, 0.74, 1.15, 1.48, 1.82]) {
          air(t, 0.601, 5234, 1847, 0.72, 0.34, 0.21);
          air(t + 0.038, 0.447, 582, 154, 1.23, 0.29, 0.25);
          foam(t + 0.057, 0.402, 12, 741, 0.21);
        }
      },
    ],
    spout: [
      0.801,
      ({ air, foam, iron }) => {
        iron(0, 0.36);
        air(0, 0.134, 711, 5813, 1.42, 1.02, 0.13);
        air(0.007, 0.287, 293, 1046, 0.82, 0.77, 0.16);
        air(0.027, 0.651, 3933, 1302, 0.69, 0.53, 0.21);
        air(0.134, 0.667, 815, 361, 1.25, 0.34, 0.26);
        foam(0.046, 0.34, 36, 941, 0.39);
        foam(0.19, 0.229, 18, 714, 0.48);
        air(0.276, 0.295, 1961, 664, 0.92, 0.34, 0.14);
        foam(0.366, 0.337, 24, 1105, 0.39);
      },
    ],
    surgeHit: [
      0.49,
      ({ air, mode }) => {
        air(0, 0.103, 1533, 417, 0.57, 0.48, 0.68);
        mode(0.042, 0.367, 163, 1.05, 46);
        air(0.047, 0.373, 261, 58, 0.95, 0.93, 0.09);
        air(0.051, 0.412, 1795, 312, 0.71, 0.53, 0.053);
      },
    ],
    drench: [
      0.548,
      ({ air, foam, mode }) => {
        air(0, 0.134, 3474, 582, 0.54, 0.74, 0.062);
        mode(0.003, 0.209, 141, 0.76, 54);
        air(0.009, 0.314, 661, 114, 0.78, 0.78, 0.13);
        air(0.049, 0.495, 962, 245, 1.65, 0.42, 0.18);
        air(0.13, 0.217, 315, 638, 2.44, 0.48, 0.17);
        foam(0.032, 0.107, 14, 419, 0.56);
        foam(0.152, 0.14, 15, 578, 0.58);
        foam(0.297, 0.148, 12, 793, 0.51);
      },
    ],
    // The falcon tucks before the downstroke. The outer primaries
    // spread in sequence; the second brush is the recovery, not a hit.
    vanes: [
      0.339,
      ({ air, fold, roll }) => {
        air(0, 0.083, 473, 1241, 1.62, 0.36, 0.65);
        air(0.037, 0.241, 445, 82, 1.37, 0.87, 0.24);
        air(0.066, 0.208, 1736, 342, 1.12, 0.48, 0.32);
        for (let i = 0; i < 8; i++) air(0.064 + i * 0.011, 0.044, 3495 + 1381 * roll(), 713, 2.42, 0.18);
        fold(0.203, 0.31);
        air(0.208, 0.131, 764, 183, 1.53, 0.26);
      },
    ],
    // Air through a narrow hoop and two little leather tabs brushing
    // the rim. Keep the common pickup light; only the mail has a clasp.
    hoop: [
      0.237,
      ({ air, mode }) => {
        air(0, 0.169, 519, 1843, 4.13, 0.51, 0.49);
        air(0.023, 0.211, 2025, 551, 2.3, 0.36, 0.31);
        for (const t of [0.017, 0.052]) {
          air(t, 0.046, 2964, 951, 1.19, 0.36);
          mode(t, 0.121, 438, 0.23, 249);
        }
        mode(0.046, 0.189, 1843, 0.23);
        mode(0.049, 0.107, 3729, 0.11);
      },
    ],
    rook: [
      0.18,
      ({ air, bellow }) => {
        bellow(0, 0.18, 319, 517, 238, 3.17);
        air(0.027, 0.15, 2437, 1891, 3.14, 0.051);
      },
    ],
    kestrel: [
      0.179,
      ({ mode, air, chirp }) => {
        // The talons close around the ring as the wings take its weight.
        air(0, 0.067, 3537, 891, 1.02, 0.74);
        mode(0, 0.125, 722, 0.66);
        mode(0.003, 0.137, 1753, 0.39);
        chirp(0.032, 0.147);
      },
    ],
    // Separate the windlass, string, incoming shaft and splintering
    // wood. A dodge or pause must never trigger an impact by itself.
    ratchet: [
      0.238,
      ({ mode, air }) => {
        air(0, 0.15, 987, 2042, 1.61, 0.31, 0.46);
        for (const t of [0.006, 0.039, 0.079, 0.136]) {
          air(t, 0.035, 4827, 1253, 1.17, 0.48);
          mode(t, 0.086, 1163, 0.413);
          mode(t + 0.008, 0.046, 574, 0.27);
        }
        mode(0.138, 0.1, 347, 0.763, 194);
        mode(0.139, 0.098, 2544, 0.289);
      },
    ],
    string: [
      0.216,
      ({ mode, air }) => {
        air(0, 0.093, 3678, 656, 1.31, 0.71);
        air(0.006, 0.147, 1149, 303, 1.15, 0.46);
        mode(0.003, 0.18, 312, 0.84, 113);
        mode(0.009, 0.205, 684, 0.53, 422);
        mode(0.013, 0.197, 1346, 0.31, 746);
        air(0.041, 0.048, 2145, 712, 1.31, 0.34);
      },
    ],
    shaft: [
      0.329,
      ({ air }) => {
        air(0, 0.325, 2692, 847, 17.75, 0.487, 0.63);
        air(0.007, 0.309, 4187, 691, 1.6, 0.27, 0.47);
        air(0.072, 0.257, 793, 198, 1.39, 0.39, 0.51);
      },
    ],
    splinter: [
      0.226,
      ({ air, mode, chips }) => {
        air(0, 0.062, 2476, 627, 1.13, 0.81);
        mode(0, 0.159, 314, 0.793, 98);
        mode(0.007, 0.108, 836, 0.41);
        chips(0.009, 0.063, 11, 1554, 0.37);
        chips(0.081, 0.072, 6, 887, 0.29);
      },
    ],
  };

  // Each flight layer has a level, optional playback rate and delay.
  /** @type {Record<string, [string, number, number?, number?][]>} */
  const courier = {
    pounce: [["vanes", 0.206]],
    ring: [["hoop", 0.112]],
    mail: [
      ["hoop", 0.121, 0.91],
      ["iron", 0.163, 1.18, 0.063],
      ["iron", 0.107, 1.13, 0.149],
    ],
    miss: [["canvas", 0.053, 0.84]],
    strike: [
      ["surgeHit", 0.2, 1.48],
      ["rook", 0.141, 0.93, 0.041],
    ],
    warn: [["ratchet", 0.171]],
    fire: [
      ["string", 0.194],
      ["shaft", 0.112, 1, 0.491],
    ],
    block: [
      ["splinter", 0.223],
      ["iron", 0.081, 1.4, 0.012],
    ],
    hurt: [
      ["surgeHit", 0.227, 0.94],
      ["canvas", 0.159, 0.82, 0.037],
    ],
    win: [["seize", 0.24, 1.13]],
    lost: [
      ["vanes", 0.131, 0.67],
      ["canvas", 0.079, 0.68, 0.17],
    ],
  };
  const low = new Set([
    "cry",
    "surge",
    "split",
    "fall",
    "draw",
    "wing",
    "dive",
    "suck",
    "slam",
    "surf",
    "surgeHit",
    "drench",
  ]);
  const short = new Set([
    "hoop",
    "vanes",
    "ratchet",
    "string",
    "shaft",
    "splinter",
    "rook",
    "kestrel",
    "wick",
  ]);
  function bake(ctx, key) {
    const [len, fill] = recipes[key];
    const rate = short.has(key) ? 18000 : low.has(key) ? 22050 : 32000;
    const buffer = ctx.createBuffer(1, Math.round(len * rate), rate);
    const data = buffer.getChannelData(0);
    fill(tools(data, key, rate));
    // Remove DC, taper at both ends and rein in occasional sharp grains.
    let dc = 0,
      peak = 0;
    for (let i = 0; i < data.length; i++) {
      dc += (147 / rate) * (data[i] - dc);
      const v = data[i] - dc;
      data[i] = (v / (1 + 0.49 * Math.abs(v))) * Math.min(1, i / 12, (data.length - i - 1) / 238);
      peak = Math.max(peak, Math.abs(data[i]));
    }
    for (let i = 0; i < data.length; i++) data[i] /= peak;
    return buffer;
  }

  function library(ctx) {
    let bank = banks.get(ctx);
    if (!bank) {
      bank = { clips: new Map(), live: new Set(), ready: new Map(), take: 0, warming: null };
      banks.set(ctx, bank);
    }
    return bank;
  }
  function sample(ctx, bank, key) {
    let clip = bank.clips.get(key);
    if (!clip) {
      clip = bake(ctx, key);
      bank.clips.set(key, clip);
    }
    return clip;
  }
  // A visit to the preparations desk can fill the cache before combat.
  // Only one sound per idle window. Missing the desk is harmless: play()
  // can make that sound on demand, with no decoder or external asset.
  // Start with either encounter's first cue even if the player skips
  // through the desk. Postpone the trophy and later attacks until then.
  const queue = [...new Set(["cast", "cry", "stake", "draw", ...Object.keys(recipes)])];
  const airQueue = [
    ...new Set(
      Object.values(courier)
        .flat()
        .map(([key]) => key)
    ),
  ];
  function prepare(ctx, out, type = "") {
    if (
      !ctx ||
      !out ||
      ctx.state === "closed" ||
      out.gain?.value === 0 ||
      typeof requestIdleCallback !== "function"
    )
      return false;
    const bank = library(ctx);
    const wants = type === "airmail" ? airQueue : queue;
    if (wants.every((k) => bank.clips.has(k))) return false;
    if (bank.warming) {
      // Switching desks must not spawn a second idle job.
      if (wants === queue) bank.warming = queue;
      return false;
    }
    let tries = 0;
    bank.warming = wants;
    function warm(deadline) {
      const key = bank.warming.find((k) => !bank.clips.has(k));
      if (!key || ++tries > 120 || !out.gain?.value || ctx.state !== "running") {
        bank.warming = null;
        return;
      }
      if (deadline.timeRemaining() >= 8) sample(ctx, bank, key);
      requestIdleCallback(warm);
    }
    requestIdleCallback(warm);
    return true;
  }

  const elements = ["embers", "frost", "arc"];
  // Tells, direct hits and secondary splashes have separate budgets. For
  // example a chain through six targets is heard as one travelling snap.
  const spells = {
    warning: ["steam", 0.102, 0.86],
    vent: ["embers", 0.206, 0.74],
    meteorFall: ["rush", 0.064, 0.76],
    meteor: ["slam", 0.194, 1.31],
    rain: ["canvas", 0.061, 0.74],
    arrows: ["arrows", 0.15, 1],
    wing: ["canvas", 0.067, 1.17],
    ghost: ["canvas", 0.038, 0.8],
    strike: ["arc", 0.042, 1.48],
    net: ["canvas", 0.107, 1.35],
    guard: ["iron", 0.084, 1.19],
    spring: ["frost", 0.042, 0.71],
    heal: ["frost", 0.034, 0.81],
    jump: ["arc", 0.068, 1.46],
    arc: ["arc", 0.147, 0.94],
    blast: ["embers", 0.178, 1.02],
    volcano: ["embers", 0.181, 0.78],
    sickle: ["whip", 0.117, 1.41],
    crystal: ["frost", 0.125, 1.05],
    crown: ["embers", 0.163, 1.06],
    blade: ["embers", 0.077, 1.41],
    flame: ["embers", 0.041, 1.28],
    firepath: ["embers", 0.047, 1.44],
    glass: ["frost", 0.138, 1.17],
    floe: ["frost", 0.127, 0.94],
    falcon: ["whip", 0.079, 1.53],
    hammer: ["arc", 0.143, 0.86],
    echo: ["arc", 0.083, 0.8],
  };
  const motions = {
    ram: ["draw", "dive"],
    tail: ["barb", "sweep"],
    vortex: ["undertow", "suck", "wing"],
    bolt: ["charge", "canvas", "arc"],
    breach: ["wing", "rush", "slam"],
  };
  const calls = {
    start: ["cry", 0.259],
    change: ["surge", 0.245],
    break: ["split", 0.252],
    death: ["fall", 0.306],
  };
  const point = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);
  function position(p, h, camera) {
    const m = camera?.matrixWorld?.elements;
    const x = p.x - h.x,
      z = p.z - h.z;
    const side = m ? (m[0] * x + m[2] * z) * 0.134 : 0;
    const distance = Math.hypot(x, z);
    return { pan: limit(side || 0, -0.72, 0.72), volume: 1 / (1 + distance * 0.047) };
  }
  function stop(ctx, bank, v) {
    const t = ctx.currentTime;
    if (t <= v.start || (ctx.state !== "running" && !ctx.startRendering)) v.source.stop(t);
    else {
      const param = v.gain.gain;
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
      else param.cancelScheduledValues(t);
      param.setTargetAtTime(0, t, 0.004);
      v.source.stop(t + 0.024);
    }
    bank.live.delete(v);
  }
  function hush(ctx) {
    const bank = banks.get(ctx);
    if (!bank) return;
    for (const v of bank.live) stop(ctx, bank, v);
    bank.ready.clear();
  }
  function play(ctx, out, type, p, h, camera) {
    const air = type === "airmail";
    const lamp = type === "wayfire";
    if (
      !ctx ||
      !out ||
      out.gain?.value === 0 ||
      ctx.state === "closed" ||
      (ctx.state !== "running" && typeof ctx.startRendering !== "function") ||
      (!air && !lamp && type !== "flagArt" && type !== "streamer" && type !== "gale")
    )
      return false;
    if (air) {
      if (!Number.isFinite(p?.x) || !Number.isFinite(p.y) || !Object.hasOwn(courier, p.type)) return false;
    } else if (!point(h) || !point(p)) return false;
    const bank = library(ctx);
    const now = ctx.currentTime,
      name = air ? p.type : p.name;
    const lift = type === "flagArt" && name === "lift";
    // The bolt reports its endpoint at contact. Keep the spark on the
    // raised wing and let the travelling crack cross the listener.
    const bolt = type === "gale" && p.motion === "bolt" && name === "hit";
    const tide = type === "gale" && p.motion === "tide";
    const surf = tide && name === "flood";
    // Only a nearby pickup travels to the glove. A direct flag throw
    // can light a distant lamp without bringing any sound back to us.
    const caught = lamp && name === "take" && Math.hypot(p.x - h.x, p.z - h.z) <= 2;
    let startAt = bolt && point(p.origin) ? p.origin : p;
    let endAt = air ? null : type === "streamer" || caught ? h : p.end;
    let midway = 0.5;
    if (surf && point(endAt)) {
      // A wall, not a point at the centre of the board. Follow the
      // section passing through the listener, even far from the boss.
      const x = endAt.x - p.x,
        z = endAt.z - p.z;
      const u = ((h.x - p.x) * x + (h.z - p.z) * z) / (x * x + z * z || 1);
      if (x || z) {
        startAt = { x: h.x - u * x, z: h.z - u * z };
        endAt = { x: startAt.x + x, z: startAt.z + z };
        midway = limit(u, 0.04, 0.96);
      }
    }
    // On the side stage the listener sits a short way ahead of the
    // falcon. The bolt sweeps past that point unless the talons stop it.
    const origin = air
      ? { pan: limit((p.x - 582) / 1300, -0.61, 0.74), volume: 1 }
      : position(startAt, h, camera);
    const target =
      air && name === "fire"
        ? { pan: -0.52, volume: 1 }
        : point(endAt)
          ? position(endAt, h, camera)
          : origin;
    const distance = point(endAt) ? Math.hypot(startAt.x - endAt.x, startAt.z - endAt.z) : 0;
    function along(t) {
      return position(
        {
          x: startAt.x + (endAt.x - startAt.x) * t,
          z: startAt.z + (endAt.z - startAt.z) * t,
        },
        h,
        camera
      );
    }
    const trim = type === "flagArt" ? 0.711 : type === "streamer" ? 0.84 : 0.769;
    let played = false;
    function gate(group, delay) {
      if (now < (bank.ready.get(group) || 0)) return false;
      bank.ready.set(group, now + delay);
      return true;
    }
    function fire(key, level, speed = 1, travel = 0, sweep = 0, delay = 0, from = 0) {
      if (!key) return;
      if (bank.live.size >= 10) {
        if (level < 0.16) return;
        stop(ctx, bank, bank.live.values().next().value);
      }
      const clip = sample(ctx, bank, key);
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      const pan = ctx.createStereoPanner?.();
      source.buffer = clip;
      // Small changes in weave and pressure without shifting timed throws.
      const variance = (((bank.take++ * 5) % 11) - 5) * 0.007;
      const timed =
        name === "throw" ||
        surf ||
        key === "shaft" ||
        (lift && key === "vanes") ||
        (type === "gale" && (name === "strike" || name === "wind"));
      source.playbackRate.value =
        speed * (timed ? 1 : 1 + variance * (key === "hoop" || key === "rook" ? 2.6 : 1));
      source.connect(gain);
      if (pan) gain.connect(pan).connect(out);
      else gain.connect(out);

      const start = ctx.currentTime + delay;
      const amplitude = level * trim;
      const first = distance && from ? along(from) : origin;
      gain.gain.setValueAtTime(amplitude * first.volume, start);
      pan?.pan.setValueAtTime(first.pan, start);
      if (travel > 0) {
        if (distance) {
          const near = along(from + (1 - from) * midway);
          gain.gain.linearRampToValueAtTime(amplitude * near.volume, start + travel * midway);
          pan?.pan.linearRampToValueAtTime(near.pan, start + travel * midway);
        }
        if (sweep) {
          pan?.pan.linearRampToValueAtTime(limit(origin.pan - sweep, -0.89, 0.89), start + travel * 0.25);
          pan?.pan.linearRampToValueAtTime(limit(origin.pan + sweep, -0.89, 0.89), start + travel * 0.75);
        }
        gain.gain.linearRampToValueAtTime(amplitude * target.volume, start + travel);
        pan?.pan.linearRampToValueAtTime(target.pan, start + travel);
      }
      const v = {
        source,
        gain,
        start,
        tide,
        lift,
        stage: type === "gale" ? name : "",
        shaft: key === "shaft" ? p.id : null,
      };
      bank.live.add(v);
      source.onended = () => {
        bank.live.delete(v);
        source.disconnect();
        gain.disconnect();
        pan?.disconnect();
      };
      source.start(start);
      played = true;
    }

    if (air) {
      if (!gate("air/" + name, 0.052)) return false;
      if ((name === "block" || name === "hurt") && Number.isInteger(p.id)) {
        for (const v of bank.live) if (v.shaft === p.id) stop(ctx, bank, v);
      }
      for (const [key, level, rate, delay] of courier[name])
        fire(key, level, rate, key === "shaft" ? 0.291 : 0, 0, delay);
    } else if (lamp) {
      if (!Number.isInteger(p.school) || !elements[p.school]) return false;
      // The bird may already have planted the flag next to the light.
      // These are separate contacts even when they share a single tick.
      if (name === "take" && gate("wick", 0.12)) {
        fire("wick", 0.135);
        if (caught) {
          fire("barb", 0.11, 1.72, 0.168);
          fire("iron", 0.071, 2.06, 0.046, 0, 0.122, 0.73);
        } else fire("barb", 0.084, 2.1);
      } else if (name === "light" && gate("beacon", 0.12)) {
        // Let a newly planted pole finish its initial impact before
        // the ferrule resonates. An established pole responds at once.
        const ring = Math.max(now, bank.ready.get("stake") || 0, bank.ready.get("replant") || 0) - now;
        fire(elements[p.school], 0.181, [1.56, 1.21, 0.94][p.school], 0, 0, ring);
        fire("iron", 0.126, 1.16, 0, 0, ring + 0.091);
      }
    } else if (type === "flagArt") {
      const element = elements[p.school];
      if (!Number.isInteger(p.school) || !element) return false;
      if (name === "throw" && gate("cast", 0.11)) {
        const flight = 0.207 + Math.min(9.6, distance) * 0.022;
        fire("cast", 0.197, 0.34 / flight, flight);
      } else if (lift && point(p.end) && Number.isFinite(p.r) && p.r > 0 && gate("lift", 0.14)) {
        // Both strokes follow one flight. The second starts where the
        // first left off, even when the flag crosses behind the listener.
        const span = limit(p.r, 0.3, 0.7),
          wing = recipes.vanes[0];
        const cry = span * 0.41 - 0.079;
        fire("vanes", 0.173, wing / (span * 0.66), span);
        fire("kestrel", 0.108, 0.968, span - cry, 0, cry, cry / span);
        fire("vanes", 0.143, wing / (span * 0.55), span * 0.55, 0, span * 0.45, 0.45);
      } else if (name === "stake" && gate("replant", 0.12)) {
        // Only physical contact can give the pole a new foothold.
        for (const v of bank.live) if (v.lift) stop(ctx, bank, v);
        fire("stake", 0.232, 1.037);
        fire("splinter", 0.116, 0.835, 0, 0, 0.012);
      } else if (name === "land" && gate("stake", 0.12)) {
        fire("stake", 0.231);
        fire(element, 0.161, 1, 0, 0, 0.027);
      } else if (name === "return" && gate("recall", 0.115)) {
        fire("recall", 0.203, 1, 0.269);
      } else if ((name === "beat" || name === "wire") && gate("pulse", 0.315)) {
        fire("canvas", 0.042);
        fire(element, 0.028, 1.41, name === "wire" ? 0.21 : 0);
      } else if (Object.hasOwn(spells, name)) {
        const [clip, volume, ratio] = spells[name];
        const quiet = volume < 0.09;
        if (gate(quiet ? "fleck" : "spell", quiet ? 0.139 : 0.075))
          fire(clip, volume, ratio, distance ? 0.173 : 0);
      }
    } else if (type === "streamer") {
      if (gate("trophy", 0.38)) {
        // The recovered clasp comes home. Stagger ripples stay where
        // the rope was cut, in the same frame as FrostStreamerArt.
        fire("seize", p.kind === "crown" ? 0.297 : 0.254, 1, 0.65);
        if (p.struck?.length) fire("wing", 0.094, 1.28);
      }
    } else {
      const phase = p.phase === 2 ? 2 : p.phase === 1 ? 1 : 0;
      const effort = 1 + phase * 0.047;
      if (Object.hasOwn(calls, name)) {
        if (!gate(name, name === "death" ? 0.6 : 0.24)) return false;
        // Breaking the shell can interrupt a dive or a suction pass. Fade
        // only the animal, never a coincident flag or weapon contact.
        if (name !== "start")
          for (const v of bank.live) if (v.stage && (!v.tide || name === "death")) stop(ctx, bank, v);
        const [key, volume] = calls[name];
        fire(key, volume, name === "change" ? effort : 1);
      } else if (tide) {
        if (surf && gate("flood", 0.5)) {
          const span = Number.isFinite(p.r) && p.r > 0 ? limit(p.r, 1.5, 3.4) : recipes.surf[0];
          fire("surf", 0.073, recipes.surf[0] / span, span);
        } else if (name === "split" && gate("split", 0.18)) {
          // Only the part touching the pole breaks. The rest of the
          // crest keeps travelling while the pressure returns to the ray.
          fire("spout", 0.184);
          fire("surgeHit", 0.229, 1, 0.071);
        } else if (name === "wash" && gate("wash", 0.18)) {
          fire("drench", 0.172);
        }
      } else if (Object.hasOwn(motions, p.motion)) {
        const [prepare, release, impact] = motions[p.motion];
        if (name === "wind" && gate("wind", 0.12)) {
          const stretch = p.r > 0 ? limit(recipes[prepare][0] / p.r, 0.62, 1.38) : 1;
          fire(prepare, 0.146 * effort, stretch);
        }
        if (name === "strike" && gate("stroke", 0.09)) {
          for (const v of bank.live) if (v.stage === "wind") stop(ctx, bank, v);
          const span = limit(p.delay || p.r || recipes[release][0], 0.105, 1.44);
          let sweep = 0;
          if (p.motion === "tail") {
            const m = camera?.matrixWorld?.elements;
            const x = h.x - p.x,
              z = h.z - p.z;
            const tangent = m && Math.hypot(x, z) ? (m[0] * z - m[2] * x) / Math.hypot(x, z) : 1;
            sweep = (p.side < 0 ? -0.39 : 0.39) * tangent;
          }
          const level = release === "canvas" ? 0.079 : release === "suck" ? 0.134 : 0.232;
          fire(
            release,
            level,
            limit(recipes[release][0] / span, 0.72, 1.7),
            p.motion === "bolt" ? 0 : span,
            sweep
          );
        }
        if (name === "hit" && impact && gate("clash", 0.08)) {
          for (const v of bank.live) if (v.stage === "strike") stop(ctx, bank, v);
          fire(impact, 0.257 * effort, 1, bolt ? 0.078 : 0);
          if (bolt) fire("slam", 0.096, 1.19);
        }
      }
    }
    return played;
  }
  return { play, hush, prepare };
})();
if (typeof module !== "undefined") module.exports = FrostHuntAudio;
