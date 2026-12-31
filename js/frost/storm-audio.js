"use strict";
// The storm has one eye at a time. A latched eye only makes its own
// warning. All impacts, including the hollow wave, come from combat.
const FrostStormAudio = (() => {
  const { min, max, round, sin, cos, exp, PI, sqrt } = Math;
  const rate = 24000;
  const radians = (2 * PI) / rate;
  const frame = (t) => round(t * rate);
  const length = { lock: 1.063, bolt: 0.718, linked: 0.718, wave: 0.465 };

  // Four lazily baked mono sounds. Filtered gusts, short flexing modes
  // and corona discharge share one buffer and one panner per event.
  function bake(ctx, key) {
    const buffer = ctx.createBuffer(1, frame(length[key]), rate);
    const pcm = buffer.getChannelData(0);
    let seed = -2143763205;
    function white() {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return seed / 2147483648;
    }

    // Air under changing pressure. Move the centre and bandwidth of
    // this damped resonance together, keeping the low end audible.
    function air(at, duration, from, to, q, level, attack = 0.04) {
      const start = frame(at),
        n = frame(duration);
      let u = 0,
        v = 0;
      for (let j = 0; j < n; j += 32) {
        const theta = radians * (from + (to - from) * (j / n));
        const k = exp(-theta / (2 * q));
        const p = 2 * k * cos(theta),
          r = k * k,
          w = sin(theta) * sqrt(1 - r);
        const end = min(j + 32, n);
        for (let i = j; i < end; i++) {
          const t = i / n;
          const y = w * white() + p * u - r * v;
          v = u;
          u = y;
          const a = t < attack ? t / attack : (1 - t) / (1 - attack);
          pcm[start + i] += level * y * a * a * (3 - 2 * a);
        }
      }
    }
    function bend(at, duration, from, to, level) {
      const start = frame(at),
        n = frame(duration);
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const a = 1 - i / n,
          b = a * a * a;
        phase += radians * (to + (from - to) * b * b);
        pcm[start + i] += sin(phase) * level * b * min(1, i / 21);
      }
    }

    if (key === "lock") {
      // The clasp closes, then thin filaments gather above it. Leave
      // a gap before impact and space below the guardian's own call.
      air(0, 0.045, 5210, 1255, 1.11, 0.082);
      bend(0.002, 0.136, 1841, 1583, 0.039);
      bend(0.006, 0.084, 3380, 2997, 0.024);
      air(0.031, 0.28, 777, 1332, 1.48, 0.021, 0.24);
      air(0.094, 0.81, 1239, 2676, 3.14, 0.022, 0.68);
      air(0.267, 0.774, 2153, 4396, 4.53, 0.027, 0.82);
      for (let i = 0; i < 12; i++) {
        const t = 0.953 - 0.8 * (i / 12) ** 2 + 0.009 * white();
        air(t, 0.024 + 0.012 * white(), 5310, 1782, 1.3, 0.042 + 0.014 * white());
      }
    } else if (key === "wave") {
      // A rolling skirt of air instead of a second bolt. The ridge
      // sharpens as it passes, leaving only a muffled ground wash.
      air(0, 0.246, 203, 1662, 1.42, 0.099, 0.36);
      air(0.036, 0.227, 619, 3174, 2.83, 0.061, 0.55);
      air(0.101, 0.354, 305, 88, 1.53, 0.087, 0.083);
      bend(0.068, 0.298, 163, 55, 0.071);
    } else {
      // The channel tears open, followed by cracks from its shorter
      // branches, then a low pressure front reflected by the cliffs.
      air(0, 0.053, 4923, 816, 1.32, 0.157);
      air(0.004, 0.116, 1753, 293, 1.04, 0.116);
      air(0.012, 0.169, 330, 112, 1.13, 0.121);
      bend(0.007, 0.255, 191, 56, 0.103);
      for (const t of [0.019, 0.044, 0.061, 0.099, 0.147]) {
        air(t, 0.016 + 0.008 * white(), 3541, 1333, 1.74, 0.093 * (1 - t * 5));
      }
      air(0.045, 0.363, 168, 84, 1.68, 0.09, 0.082);
      air(0.152, 0.407, 292, 73, 1.27, 0.065, 0.16);
      bend(0.129, 0.481, 106, 45, 0.084);
      air(0.304, 0.398, 137, 58, 1.04, 0.053, 0.13);
      if (key === "linked") {
        // Two contacts with the same bronze fitting. Their high,
        // inharmonic partials sit above the receding thunder.
        for (const [at, k] of [
          [0.164, 1],
          [0.327, 0.81],
        ]) {
          air(at, 0.021, 5130, 2192, 0.89, 0.051 * k);
          bend(at, 0.135, 1821, 1787, 0.069 * k);
          bend(at + 0.001, 0.096, 3126, 3104, 0.039 * k);
          bend(at + 0.003, 0.073, 4619, 4583, 0.024 * k);
        }
      }
    }
    return buffer;
  }

  const point = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.z);

  // The eye is fixed in world space when the seal turns gold. It is
  // usually directly under the player at this instant. Reproject it as
  // the player dodges and the camera turns, even during hit stop.
  function position(v, h, camera, now, first = false) {
    const x = v.x - h.x,
      z = v.z - h.z;
    const m = camera?.matrixWorld?.elements;
    const side = m ? (x * m[0] + z * m[2]) * 0.134 : 0;
    const gain = 1 / (1 + 0.047 * Math.hypot(x, z));
    // The edge of the outgoing wash closes around the listener.
    const spread = v.key === "wave" ? min(1, (now - v.start) / 0.31) : 0;
    const pan = max(-0.72, min(0.72, side || 0)) * (1 - 0.77 * spread);
    if (first || Math.abs(gain - v.volume) > 0.001) {
      if (first) v.gain.gain.value = gain;
      else v.gain.gain.setTargetAtTime(gain, now, 0.028);
      v.volume = gain;
    }
    if (v.stereo && (first || Math.abs(pan - v.pan) > 0.001)) {
      if (first) v.stereo.pan.value = pan;
      else v.stereo.pan.setTargetAtTime(pan, now, 0.019);
      v.pan = pan;
    }
    v.next = now + 0.016;
  }

  function create(ctx, out) {
    const clips = new Map();
    /** @type {{key:string, start:number, next:number, x:number, z:number,
     * source:AudioBufferSourceNode, gain:GainNode, stereo?:StereoPannerNode,
     * hero:object, storm:object} | null} */
    let live = null;
    const ready = () =>
      ctx &&
      out &&
      out.gain?.value !== 0 &&
      ctx.state !== "closed" &&
      (ctx.state === "running" || typeof ctx.startRendering === "function");
    function sample(key) {
      if (!clips.has(key)) clips.set(key, bake(ctx, key));
      return clips.get(key);
    }
    // The trial begins with a moving eye, before the first sound. Fill
    // at most one buffer per idle slice during that approach.
    if (ctx && out && !ctx.startRendering && typeof requestIdleCallback === "function") {
      const queue = Object.keys(length);
      function warm() {
        if (!ready()) return;
        const key = queue.find((k) => !clips.has(k));
        if (!key) return;
        sample(key);
        if (clips.size < queue.length) requestIdleCallback(warm);
      }
      requestIdleCallback(warm);
    }

    function hush() {
      if (!live) return;
      const { source, gain, start } = live;
      live = null;
      const t = ctx.currentTime;
      if (t <= start || !ready()) source.stop();
      else {
        gain.gain.setTargetAtTime(0, t, 0.003);
        source.stop(t + 0.021);
      }
    }

    function play(type, p, g, camera) {
      const storm = g?.range?.spoor?.storm;
      if (
        !storm ||
        g.range.rescue ||
        !g.s?.sound ||
        !ready() ||
        !point(p) ||
        !point(g.h) ||
        (type !== "skyLock" && type !== "skyfall") ||
        !Number.isInteger(p.rank) ||
        p.rank < 1 ||
        p.rank > 3
      )
        return false;
      const key = type === "skyLock" ? "lock" : p.ring ? "wave" : p.linked ? "linked" : "bolt";
      // Real cues are at least 1.24 s apart. Duplicate events must not
      // stack the pressure front or double the two bronze returns.
      if (live && ctx.currentTime - live.start < 0.09) return false;
      hush();
      const clip = sample(key);
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        stereo = ctx.createStereoPanner?.();
      source.buffer = clip;
      source.playbackRate.value = 1 + (p.rank - 2) * (key === "lock" ? 0.012 : -0.02);
      source.connect(gain);
      if (stereo) gain.connect(stereo).connect(out);
      else gain.connect(out);
      const v = { key, x: p.x, z: p.z, start: ctx.currentTime, next: 0, source, gain, stereo, hero: g.h, storm };
      position(v, g.h, camera, v.start, true);
      source.onended = () => {
        if (live === v) live = null;
        source.disconnect();
        gain.disconnect();
        stereo?.disconnect();
      };
      source.start(v.start);
      live = v;
      return true;
    }

    function step(g, camera, paused) {
      const v = live;
      if (!v) return;
      if (
        paused ||
        !g?.s?.sound ||
        !ready() ||
        !g.range ||
        g.range.rescue ||
        g.h !== v.hero ||
        (v.key === "lock" && g.range.spoor?.storm !== v.storm)
      )
        return hush();
      if (ctx.currentTime >= v.next) position(v, g.h, camera, ctx.currentTime);
    }
    return { play, step, hush };
  }
  return { create };
})();
if (typeof module !== "undefined") module.exports = FrostStormAudio;
