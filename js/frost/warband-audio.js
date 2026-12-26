"use strict";
// Non-musical cues, routed through the same effects bus as weapon
// contacts. Position is relative to the live camera, including pursuit.
const FrostWarbandAudio = (() => {
  const hiss = new WeakMap();
  function noise(a) {
    const old = hiss.get(a);
    if (old) return old;
    const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * 0.72), a.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 29371;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    hiss.set(a, buffer);
    return buffer;
  }
  function voice(a, bus, p, h, camera) {
    const at = a.currentTime;
    const x = p.x - h.x,
      z = p.z - h.z;
    const m = camera?.matrixWorld.elements;
    const pan = a.createStereoPanner ? a.createStereoPanner() : a.createGain();
    if (pan.pan && m) pan.pan.value = Math.max(-0.72, Math.min(0.72, (m[0] * x + m[2] * z) * 0.134));
    pan.connect(bus);
    const attenuation = 1 / (1 + 0.047 * Math.hypot(x, z));
    function contour(length, level, wait, attack, core = false) {
      const v = a.createGain();
      const t = at + wait;
      v.gain.setValueAtTime(0.00001, t);
      v.gain.linearRampToValueAtTime(attenuation * level, t + attack);
      if (core) v.gain.linearRampToValueAtTime(0.71 * attenuation * level, t + length * 0.62);
      v.gain.exponentialRampToValueAtTime(0.00001, t + length);
      v.connect(pan);
      return v;
    }
    function ring(f, to, length, level, wait = 0, core = false) {
      const o = a.createOscillator();
      const t = at + wait;
      o.type = core ? "triangle" : "sine";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(to, t + length);
      o.connect(contour(length, level, wait, core ? 0.081 : 0.004, core));
      o.start(t);
      o.stop(t + length);
    }
    function breath(f, to, q, length, level, wait = 0) {
      const n = a.createBufferSource(),
        filter = a.createBiquadFilter();
      n.buffer = noise(a);
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(f, at + wait);
      filter.frequency.exponentialRampToValueAtTime(to, at + wait + length);
      n.connect(filter).connect(contour(length, level, wait, Math.min(0.071, length * 0.127)));
      n.start(at + wait);
      n.stop(at + wait + length);
    }
    return { ring, breath };
  }
  function play(a, bus, p, h, camera) {
    const { ring, breath } = voice(a, bus, p, h, camera);
    if (p.kind === "signal") {
      // The standard's brass fittings snap open, followed by the
      // forest horn, furnace bell or a pair of sliding ice splinters.
      breath(2782, 1046, 1.07, 0.162, 0.134);
      ring(497, 338, 0.172, 0.058, 0.009);
      if (!p.zone) {
        ring(137, 187, 0.658, 0.093, 0.067, true);
        ring(273, 376, 0.571, 0.093, 0.091, true);
        breath(468, 827, 3.2, 0.493, 0.107, 0.071);
      } else if (p.zone === 1) {
        ring(281, 248, 0.877, 0.107, 0.031);
        ring(797, 756, 0.653, 0.063, 0.033);
        ring(1823, 1675, 0.541, 0.028, 0.037);
        breath(301, 108, 0.88, 0.693, 0.329, 0.029);
      } else {
        breath(729, 2937, 10.2, 0.492, 0.326);
        ring(784, 1122, 0.443, 0.028, 0.059, true);
        ring(1197, 1004, 0.37, 0.019, 0.083, true);
      }
    } else if (p.kind === "release" || p.kind === "pulse") {
      const floor = p.kind === "pulse";
      breath(floor ? 436 : 1242, 109, 0.77, floor ? 0.69 : 0.323, floor ? 0.643 : 0.29);
      ring(floor ? 102 : 153, 34, floor ? 0.576 : 0.28, floor ? 0.197 : 0.083);
    } else {
      breath(2195, 412, 1.173, 0.236, 0.273);
      ring(1027, 807, 0.119, 0.091);
      ring(182, 62, 0.325, 0.129, 0.039);
    }
  }
  return { play, voice };
})();
if (typeof module !== "undefined") module.exports = FrostWarbandAudio;
