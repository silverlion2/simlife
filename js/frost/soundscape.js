"use strict";
// Non-tonal outdoor sounds. Every bed starts as filtered noise. The audio
// generator is local to a context and never advances the game's RNG.
const FrostSoundscape = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const W = typeof module !== "undefined" ? require("./weather") : FrostWeather;
  const { sin, cos, min, max, sqrt, abs, floor, PI } = Math;
  const clamp = (x) => min(1, max(0, x));
  const sampleRate = 16000;
  const layers = ["wind", "leaves", "water", "fire", "wing", "rain"];
  const shower = layers.indexOf("rain");
  // The shower lives below 6 kHz. Keep all six stereo buffers under 2.5 MB.
  const rate = (layer) => (layer === shower ? 12000 : sampleRate);
  const length = [4.81, 3.29, 4.13, 3.91, 1.73, 2.159];
  const band = [
    [43, 201],
    [520, 2280],
    [156, 953],
    [81, 571],
    [114, 552],
    [420, 2330],
  ];
  // Crosslap the tail of the continuous filtered stream with its head.
  // Each channel shares some air with the other but has its own texture.
  function grain(layer, side) {
    const hz = rate(layer);
    const n = floor(hz * length[layer]),
      lap = 2048;
    const out = new Float32Array(n + lap);
    const [bass, edge] = band[layer];
    const factor = (f) => 1 - Math.exp((-2 * PI * f) / hz);
    const l = factor(bass),
      h = factor(edge);
    let seed = 80833 + layer * 101,
      other = 1317 + side * 247 + layer * 767;
    let a = 0,
      b = 0,
      c = 0,
      rush = 0.1,
      burst = 0,
      spray = 0,
      body = 0;
    for (let i = 0; i < out.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      other = (Math.imul(22695477, other) + 1) >>> 0;
      const x = seed / 2147483648 - 1,
        y = other / 2147483648 - 1;
      const white = x * 0.72 + y * 0.48;
      a += h * (white - a);
      b += h * (a - b);
      c += l * (b - c);
      let v = b - c;
      // Swells, foliage and flame crackle all have short, irregular tails.
      if (layer === shower) {
        // Many soft, shared taps pass through the canopy. A few close
        // ones hit only one side. Each starts with a brief spray and
        // leaves a broader, lower splash, without a pitched resonator.
        if (x > 0.9927) burst = max(burst, 0.7 + 0.31 * y);
        if (y > 0.99816) burst = max(burst, 0.57 + 0.28 * x);
        if (x > 0.9969 || y > 0.9992) rush = max(rush, 0.56 + 0.36 * y);
        burst *= 0.98017;
        rush *= 0.9963;
        spray += 0.39 * (burst - spray);
        body += 0.041 * (c - body);
        v =
          v * (0.267 + 0.273 * rush) +
          (c - body) * (0.31 + 0.394 * rush) +
          (white - b) * (0.047 + 0.794 * spray);
      } else if (layer === 3) {
        if (x > 0.99836) burst = 1.14 + 0.82 * y;
        burst *= 0.993;
        v = v * 0.85 + white * (0.016 + burst * 0.45);
      } else {
        if (x > 0.99911) rush = 0.59 + 0.41 * y;
        rush *= 0.99969;
        if (layer === 2) v = v * (0.77 + rush * 0.49) + (white - a) * (0.023 + rush * 0.042);
        else if (layer === 1) v = v * (0.66 + rush * 0.87);
        else if (layer === 4) v = v + 0.083 * (a - b);
        else v = v * (0.76 + rush * 0.46);
      }
      out[i] = v;
    }
    let energy = 0;
    for (let j = 0; j < n; j++) {
      if (j < lap) {
        const angle = j * ((PI * 0.5) / lap);
        out[j] = out[j] * sin(angle) + out[j + n] * cos(angle);
      }
      energy += out[j] ** 2;
    }
    const gain = 0.12 / sqrt(energy / n);
    for (let j = 0; j < n; j++) out[j] = max(-0.91, min(0.91, out[j] * gain));
    return out.subarray(0, n);
  }

  // Sources track the listener, which can be the bird on the far bank.
  // The camera's right vector makes panning work in either chase direction.
  function levels(g, view) {
    if (!g?.range || !(g.range.scout || g.h)) return layers.map(() => [0, 0]);
    const r = g.range,
      a = r.scout,
      p = a || g.h,
      { x, z } = p;
    const time = r.time || 0,
      air = clamp((a?.y || 0) / 31.75);
    const high = a?.speed || 0,
      rowing = r.skiff ? abs(r.skiff.speed || 0) : 0;
    const calm = r.anger || r.spoor ? 0.42 : 1;
    const shore = R.shore(x, z);
    const channel = R.water(x, z);
    const wet = clamp(1 - max(0, channel) / 17);
    const sea = clamp(1 - max(0, shore) / 20);
    const nearby = 1 - 0.91 * air;
    const rock = R.biome(x, z);
    const gust = 0.75 + 0.21 * sin(time * 0.91 + 0.044 * z) + 0.16 * cos(time * 1.37 + 0.047 * x);
    const crest = sin(time * 1.61 + z * 0.043 + x * 0.065);
    const right = view?.camera?.matrixWorld?.elements;
    const rx = right?.[0] ?? 1,
      rz = right?.[2] ?? 0;
    const along = (dx, dz) => max(-0.83, min(0.83, (dx * rx + dz * rz) / max(2, Math.hypot(dx, dz))));
    const pan =
      channel > 0 ? along(R.water(x - 1, z) - R.water(x + 1, z), R.water(x, z - 1) - R.water(x, z + 1)) : 0;
    const trees = rock === 0 ? 1 : rock === 2 ? 0.56 : rock === 5 ? 0.48 : rock === 4 ? 0.27 : 0.12;
    let heat = 0,
      firePan = 0;
    function flame(dx, dz) {
      const weight = clamp(1 - Math.hypot(dx, dz) / 9);
      if (weight > heat) {
        heat = weight;
        firePan = along(dx, dz);
      }
    }
    const t = g.s?.range?.tent;
    if (t) {
      const s = sin(t.angle),
        c = cos(t.angle);
      flame(t.x + 1.07 * c + 1.551 * s - x, t.z + 1.551 * c - 1.07 * s - z);
    }
    for (const site of R.sites)
      if (site.id && R.warp(site) && R.done(g.s, site.id)) flame(site.x - x, site.z - z);
    const brush = a ? view?.rangeScout?.userData?.brush || 0 : 0;
    // Wind components point downwind. The patter comes from the
    // weather-facing side, so rotate it with the camera. Heavy flakes
    // hush the canopy while dry ash excites the leaf band.
    const { rain, snow, ash, gust: pressure, cloud, shelter, windX, windZ } = W.at(g);
    const front = 0.73 * (rain + snow + ash) + 0.27 * cloud;
    const source = -(windX * rx + windZ * rz);
    const shelterAir = 1 - 0.58 * shelter;
    const airBed = gust * (0.036 + 0.033 * sea + 0.028 * Number(rock === 2) + 0.061 * air + 0.004 * high);
    const wind =
      (airBed + pressure * (0.003 * cloud + 0.011 * rain + 0.026 * snow + 0.013 * ash)) * shelterAir;
    const foliage = trees * gust * 0.043 * (1 - 0.43 * snow - 0.13 * rain);
    const rustle =
      (foliage + (0.016 * ash + 0.012 * rain * trees) * pressure) * (1 - 0.8 * air) * (1 - 0.61 * shelter);
    const drops =
      rain * (0.054 + 0.014 * trees + 0.012 * pressure) * (1 - 0.57 * air) * (1 - 0.61 * shelter);
    // Let small spatter change speed with passing eddies. Under a
    // canvas roof the remaining taps are slower, duller and closer.
    const eddy = 0.034 * sin(time * 1.321 + z * 0.031) + 0.036 * cos(time * 0.638 + x * 0.11);
    const speed = 1 + rain * (0.13 * pressure - 0.091 + eddy - 0.232 * shelter);
    return [
      [
        calm * wind,
        0.14 * sin(time * 0.47) * (1 - 0.67 * front) + 0.28 * source * front * shelterAir,
        1 - 0.106 * snow + 0.063 * ash,
      ],
      [
        calm * rustle,
        -0.21 * cos(time * 0.98) * (1 - 0.57 * front) + 0.349 * source * front * shelterAir,
        1 - 0.143 * snow + 0.157 * ash - 0.053 * rain,
      ],
      [calm * nearby * wet * (0.054 + 0.029 * sea + 0.012 * crest + 0.004 * rowing), pan * 0.74],
      [calm * nearby * heat * 0.14, firePan],
      [0.16 * brush, a?.bank * 0.34 || 0],
      [calm * drops, rain ? 0.438 * rain * source * (1 - 0.72 * shelter) : 0, speed],
    ];
  }

  function create(ctx, bus) {
    const bank = [];
    /** @type {ReturnType<typeof begin>[] | null} */
    let live = null;
    let muted = false,
      next = 0;
    function prepare(layer) {
      if (!bank[layer]) {
        const a = grain(layer, 0),
          b = grain(layer, 1);
        const buffer = ctx.createBuffer(2, a.length, rate(layer));
        buffer.copyToChannel(a, 0);
        buffer.copyToChannel(b, 1);
        bank[layer] = buffer;
      }
    }
    // Prepare one texture per idle slice during character selection or
    // town. On an immediate departure, build only what's still missing.
    if (
      typeof requestIdleCallback === "function" &&
      ctx.state !== "closed" &&
      typeof ctx.startRendering !== "function"
    ) {
      let head = 0;
      function warm() {
        if (ctx.state === "closed" || live) return;
        prepare(head++);
        if (head < layers.length) requestIdleCallback(warm);
      }
      requestIdleCallback(warm);
    }
    function begin(layer) {
      prepare(layer);
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      source.loop = true;
      source.buffer = bank[layer];
      gain.gain.value = 0;
      source.connect(gain).connect(pan).connect(bus);
      source.start();
      return { source, gain: gain.gain, pan: pan.pan, speed: 1 };
    }
    // A pause fades the sound without rewinding the noise. Leaving, muting
    // or hiding the window releases all source nodes, even in a paused menu.
    function step(g, view, paused, hidden = false) {
      const now = ctx.currentTime;
      if (hidden || !g?.range || !g.s.sound) {
        if (live)
          for (const { source, gain } of live) {
            gain.setTargetAtTime(0, now, 0.044);
            source.stop(now + 0.264);
          }
        live = null;
        next = 0;
        return;
      }
      if (paused) {
        if (live && !muted) for (const { gain } of live) gain.setTargetAtTime(0, now, 0.065);
        muted = true;
        return;
      }
      if (!muted && now < next) return;
      muted = false;
      next = now + (g.range.scout ? 0.017 : 0.069);
      live ??= layers.map((_, i) => begin(i));
      const current = levels(g, view);
      for (let i = 0; i < live.length; i++) {
        const { gain, pan } = live[i];
        const [amount, bias, speed] = current[i];
        if (speed !== undefined && speed !== live[i].speed) {
          live[i].source.playbackRate?.setTargetAtTime(speed, now, 0.285);
          live[i].speed = speed;
        }
        gain.setTargetAtTime(amount, now, i === 4 ? 0.017 : 0.157);
        pan.setTargetAtTime(bias, now, 0.129);
      }
    }
    return step;
  }
  return { create, layers, grain, levels, sampleRate, rate };
})();
if (typeof module !== "undefined") module.exports = FrostSoundscape;
