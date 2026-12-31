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
  // Stick-slip of steel hobnails. Space the ridges along the scuff,
  // slowing the clicks as the boot comes to rest. Hard paving rings,
  // snow breaks up and the water sheet outlasts the metal.
  // Keep the substrate impulse and excite the parts actually mounted
  // on the boot. A woven sole damps the heel, the two leaves ring in
  // succession and a pair of studs catches twice on a hard surface.
  function hardware(sound, id, roll, scraping, ground) {
    if (!id) return;
    const { tone, rasp, data } = sound;
    const soft = ground === "snow" || ground === "water" || ground === "ash" || ground === "earth";
    const level = (soft ? 0.54 : 1) * (scraping ? 0.81 : 1);
    if (id === 1) {
      for (const t of [0.002, 0.007, roll, roll + 0.013]) {
        tone(t, 2918, 0.012, 0.133 * level, -0.103);
        rasp(t, 5911, 0.006, 0.205 * level, 0.0008);
      }
      tone(0.006, 1917, 0.049, 0.056 * level);
    } else if (id === 2) {
      for (let i = 0; i < data.length; i++) data[i] *= 0.684;
      rasp(0.004, 756, 0.035, 0.282, 0.0032);
      rasp(roll, 1274, 0.023, 0.163, 0.004);
      tone(0.006, 157, 0.038, 0.11, 0.312);
    } else if (id === 3) {
      tone(0.001, 91, 0.068, 0.326 * level, 0.81);
      tone(0.009, 283, 0.051, 0.211 * level, 0.042);
      tone(roll, 146, 0.062, 0.188 * level, -0.042);
      rasp(0.003, 1707, 0.023, 0.287 * level, 0.001);
    } else if (id === 4) {
      tone(0.001, 527, 0.054, 0.141 * level, -0.219);
      tone(0.017, 847, 0.039, 0.124 * level, -0.148);
      tone(roll, 1053, 0.067, 0.071 * level, 0.181);
      rasp(roll, 2711, 0.017, 0.199 * level, 0.0012);
    }
  }
  function scrape(rate, ground, right, sole = 0) {
    const [lo, hi, tail, cutoff, bits] = rows[ground];
    const wet = ground === "water" || ground === "deck";
    const soft = ground === "earth" || ground === "snow" || ground === "ash";
    const hard = ground === "ice" || ground === "stone" || ground === "bronze";
    const { tone, rasp, random, data } = instrument(
      rate,
      right ? 1.027 : 0.979,
      lo * 2377 + (right ? 17 : 0),
      wet ? 0.316 : soft ? 0.248 : 0.291,
    );
    const span = wet ? 0.153 : soft ? 0.132 : 0.143;
    rasp(0, cutoff * 0.706, span * 0.528, wet ? 0.369 : 0.542, 0.007);
    rasp(0.007, cutoff * (hard ? 1.696 : 0.823), span * 0.742, wet ? 0.451 : 0.223, 0.012);
    const teeth = soft ? 36 : wet ? 19 : 15;
    for (let i = 0; i < teeth; i++) {
      const p = (i + random() * 0.63) / teeth;
      const t = span * (1 - Math.sqrt(1 - p));
      const pressure = (0.861 + 0.225 * random()) * (1 - p * 0.73);
      const grain = 0.761 + random() * 0.651;
      rasp(t, cutoff * grain, soft ? 0.0051 : 0.0038, pressure * (wet ? 0.227 : 0.341), 0.00071);
      if (hard)
        tone(
          t,
          (hi * 0.658 + 1491) * (0.953 + grain * 0.049),
          0.003 + 0.077 * tail,
          0.054 * pressure,
          -0.032,
        );
      if (wet) tone(t + 0.014, 441 + random() * 1679, 0.0038, 0.078 * pressure, -0.362);
      if (!wet && (i % 4 === 1 || soft)) tone(t, lo * grain * 1.971, 0.009, pressure * 0.066, 0.157);
    }
    if (hard) tone(0.009, hi + 712, 0.361 * tail, 0.082, -0.068);
    if (soft) rasp(0.023, cutoff * 0.823, 0.046, Math.min(0.341, 0.006 * bits), 0.021);
    hardware({ tone, rasp, data }, sole, 0.047, true, ground);
    return finish(data, rate);
  }
  function render(rate, kind, right, strike = false, sole = 0) {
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
    if (!strike) hardware({ tone, rasp, data }, sole, roll, false, kind);
    return finish(data, rate);
  }
  // Two edges of a cloven hoof, then the body of the ground resonating.
  // The leading and trailing legs differ in weight and contact duration.
  function hoof(rate, ground, right, front) {
    const [lo, hi, tail, filter] = rows[ground] || rows.earth;
    const hard = ground === "stone" || ground === "wood" || ground === "ice";
    const wood = ground === "wood";
    const { data, tone, rasp, random } = instrument(
      rate, (front ? 1.024 : .913) * (right ? 1.031 : .982), 13691 + lo * 11 + (right ? 107 : 0) + (front ? 37 : 0), wood ? .32 : .226
    );
    const split = .0081 + random() * .005;
    tone(.001, lo * .814, tail, .365, .79);
    tone(.0025, hi * .872, tail * .48, hard ? .252 : .109, .372);
    tone(split, lo * 1.68, .014, .155, .164);
    rasp(.0008, filter * 1.55, hard ? .011 : .032, .58, .0007);
    rasp(split, filter, .029, .393, .002);
    if (wood) {
      tone(.008, 175, .064, .132, .032);
      tone(.014, 577, .052, .111, .012);
      rasp(.032, 948, .028, .093, .011);
    } else if (ground === "snow") {
      rasp(.025, 2718, .055, .185, .007);
    } else if (ground === "ash") {
      rasp(.012, 936, .052, .208, .0048);
    } else if (ground === "water") {
      rasp(.019, 3649, .062, .23, .004);
    }
    return finish(data, rate);
  }
  // Oars, a cast float, a bite and lifting a wet catch differ in body,
  // timing and the droplet train. Each is synthesised once at device rate.
  function river(rate, action, right=false) {
    const index=["oar","skiff","castLine","nibble","fishLanded"].indexOf(action);
    if (index < 0) return new Float32Array(0);
    const { tone,rasp,random,data }=instrument(rate,right?1.057:.961,347+index*79+(right?128:0),.56);
    const scale=[.61,1.07,.24,.33,.92][index];
    const at=index===2?.185:.014;
    if(index===2) {
      rasp(0,2800,.055,.146,.014);
      rasp(.03,1270,.086,.186,.012);
    }
    if(index===0||index===1) {
      // Creak under the rowlock pin before the spoon breaks the film.
      tone(0,281,.019,.045,.44);
      tone(.012,798,.021,.017,-.27);
      rasp(.009,761,.049,.097,.008);
    }
    const hz=[101,79,472,882,153][index];
    tone(at,hz,.032,.163,-.49);
    tone(at+.032,hz*1.61,.027,.073,-.32);
    if(index===3) {
      tone(.14,1075,.041,.105,-.41);
      rasp(.11,1245,.072,.118,.018);
    }
    rasp(at,688,.142,.73*scale,.031);
    rasp(at+.044,2778,.091,.28*scale,.013);
    for(let i=0;i<5+scale*27;i++){
      const t=random(),f=1590+1990*random();
      const pos=at+.031+t*t*.28;
      rasp(pos,f,.006+random()*.009,.15*(1-.6*t),.0008);
      tone(pos+.003,f*.62,.006,.026,-.71);
    }
    return finish(data,rate);
  }
  function finish(data, rate) {
    for (let i = 0; i < data.length; i++)
      data[i] = Math.tanh(data[i] * 1.483) * Math.min(1, (data.length - i - 1) / (rate * 0.028));
    return data;
  }
  // The heel still hits the stone underneath a thin puddle. Mix a
  // separate burst of air and collapsing droplets into that recording,
  // preserving the sole and the timing of the first impact.
  function filmDepth(value) {
    return value > 0.69 ? 1 : value > 0.15 ? 0.5 : 0;
  }
  function spray(rate, dry, right, depth, slide = false, slam = false) {
    if (!(depth > 0)) return dry;
    const { tone, rasp, random, data } = instrument(
      rate,
      right ? 1.034 : 0.972,
      (right ? 729 : 137) + (slam ? 75 : slide ? 148 : 0),
      dry.length / rate,
    );
    const gain = Math.min(1, depth) * (slam ? 1.13 : slide ? 0.692 : 0.86);
    rasp(0.002, 1787, 0.024, 0.345, 0.0019);
    rasp(slide ? 0.021 : 0.011, 4198, slide ? 0.058 : 0.036, 0.411, 0.0031);
    // The smaller air pockets break first. The return spray scatters
    // over time. A sliding sole leaves a longer, less forceful trail.
    const count = slam ? 41 : slide ? 24 : 30;
    for (let k = 0; k < count; k++) {
      const u = random();
      const t = 0.013 + u * u * (slide ? 0.183 : 0.161);
      const radius = 0.91 + 1.497 * random() + 0.485 * u;
      const hz = 3280 / radius;
      const amp = (0.117 + 0.193 * random()) * (1 - 0.43 * u);
      rasp(t, hz * 2.68, 0.0041 + 0.005 * random(), amp, 0.00047);
      if (k % 2 === 0) tone(t + 0.001, hz, 0.0053 * radius, amp * 0.237, -0.58);
    }
    finish(data, rate);
    const match = new Float32Array(dry.length);
    const bed = 1 - gain * 0.229;
    for (let j = 0; j < match.length; j++) {
      const mixed = bed * dry[j] + gain * 0.719 * data[j];
      const peak = Math.max(0, Math.abs(mixed) - 0.76);
      match[j] = mixed - Math.sign(mixed) * (peak - peak / (1 + 4.35 * peak));
    }
    return match;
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
  // Project the blade velocity into the facet normal and tangent.
  // 'right' comes from the current camera, so a glancing stroke travels
  // in the same direction as the edge in either orbit.
  function stroke(q, facet, right) {
    if (!q || ![0, 1, 2, 5, 6].includes(q.arm) || !(q.speed > 0) || !Number.isFinite(q.edge + q.speed))
      return null;
    const { nx, ny, nz } = facet ?? {};
    const n = Math.hypot(nx, ny, nz);
    const x = n > 1e-6 ? nx / n : Math.sin(q.normal ?? q.edge);
    const y = n > 1e-6 ? ny / n : 0;
    const z = n > 1e-6 ? nz / n : Math.cos(q.normal ?? q.edge);
    const vertical = q.vertical || 0;
    const scale = 1 / Math.hypot(1, vertical);
    const vx = Math.sin(q.edge) * scale,
      vy = vertical * scale,
      vz = Math.cos(q.edge) * scale;
    const dot = vx * x + vy * y + vz * z;
    const side =
      (vx - dot * x) * (right?.[0] ?? 1) +
      (vy - dot * y) * (right?.[1] ?? 0) +
      (vz - dot * z) * (right?.[2] ?? 0);
    const closing = Math.min(1, Math.abs(dot));
    const slide = Math.sqrt(Math.max(0, 1 - closing * closing));
    const speed = Math.min(2.52, q.speed);
    return { arm: q.arm, closing, slide, speed, travel: side * Math.min(0.319, 0.067 + 0.119 * speed) };
  }
  // The steel answers in its own modes as well as the plate it touches.
  // The haft damps the heavier tools. Scrape noise follows stick and slip.
  const modes = {
    0: [628, 1.972, 3.318, 6.145, 0.14],
    1: [449, 2.54, 4.24, 6.12, 0.101],
    2: [321, 2.11, 3.083, 5.38, 0.059],
    5: [518, 2.708, 4.617, 7.189, 0.097],
    6: [966, 1.87, 2.877, 4.713, 0.088],
  };
  // The iron shoe is tied to the dense butt of the ash shaft. It
  // sounds lower and dies away sooner than the thin crescent.
  const ferrule = [286, 2.259, 3.27, 5.147, 0.057];
  function steel(rate, arm, sliding, pommel = false) {
    const [hz, a, b, c, tail] = arm === 5 && pommel ? ferrule : modes[arm];
    const { tone, rasp, random, data } = instrument(
      rate,
      1,
      1317 + arm * 11 + (sliding ? 79 : 0),
      sliding ? 0.277 : tail * 3.9,
    );
    if (sliding) {
      const peak = hz * (arm === 2 ? 4.1 : 5.72);
      rasp(0, peak, 0.053, 0.695, 0.0034);
      let t = 0.005;
      for (let i = 0; i < 13; i++) {
        const fade = (1 - i / 13) ** 1.124;
        const scale = (0.713 + random() * 0.681) * fade;
        rasp(t, peak * (0.781 + random() * 0.43), 0.003 + random() * 0.007, 0.679 * scale, 0.0009);
        tone(t, hz * b * (0.796 + fade * 0.183), 0.011, 0.069 * scale, 0.043);
        t += 0.003 + random() * 0.006 + 0.01 * (1 - fade);
      }
      tone(0.008, hz * a, 0.044, 0.087, -0.186);
    } else {
      rasp(0, hz * 3.65, 0.009, 0.68, 0.0006);
      tone(0, hz, tail, 0.257, 0.014);
      tone(0.001, hz * a, tail * 0.785, 0.154, 0.007);
      tone(0.002, hz * b, tail * 0.563, 0.116, 0.018);
      tone(0, hz * c, tail * 0.315, 0.096, -0.005);
      tone(0.006, hz * 1.009, tail * 0.711, 0.046);
      if (arm === 2 || arm === 1 || pommel) tone(0.004, hz * 0.389, 0.041, 0.204, 0.418);
    }
    return finish(data, rate);
  }
  function filing(rate, ground) {
    const [lo, hi, tail, filter] = rows[ground] ?? rows.stone;
    const soft = ground === "ash" || ground === "snow" || ground === "earth";
    const wet = ground === "water";
    const { tone, rasp, random, data } = instrument(rate, 1, 7132 + hi, 0.246);
    if (wet) {
      // Brief steam hiss, without a sustained hard impact.
      rasp(0, 6612, 0.04, 0.65, 0.002);
      for (let i = 0; i < 5; i++) rasp(random() * 0.046, 4106 + random() * 2903, 0.009, 0.392, 0.0007);
    } else if (soft) {
      rasp(0, filter, 0.014, 0.314, 0.001);
      rasp(0.003, filter * 2.17, 0.018, 0.152, 0.003);
    } else {
      const hard = ground === "bronze" || ground === "ice" || ground === "stone";
      const f = hard ? 2474 + hi : 1661 + hi;
      rasp(0, filter * 1.48, 0.008, 0.672, 0.0006);
      tone(0, f, hard ? 0.021 : 0.011, 0.25, 0.012);
      tone(0.001, f * 1.546, 0.018, 0.083, -0.046);
      tone(0, hi, tail * 0.467, 0.106);
      tone(0.002, lo * 2.41, 0.011, 0.103);
    }
    return finish(data, rate);
  }
  return { rows, river, render, hoof, scrape, filmDepth, spray, scatter, filing, steel, stroke };
})();
if (typeof module !== "undefined") module.exports = FrostFoley;
