"use strict";
// The near view of a wall clock. A pawl falls against a tooth, the case
// takes the impulse, then the hammer releases once when the train locks.
const FrostSpringAudio = (() => {
  const { abs, cos, sin, PI, min, max, exp, floor } = Math;
  const hz = 24000, turn = 2 * PI / hz;
  const clips = new WeakMap();
  // Case vibration, rim vibration, decay time and winding speed.
  // The wood cases absorb more of the upper modes than the metal ones.
  const cases = [
    [462, 1093, .141, .935], [614, 1217, .174, 1.048],
    [428, 946, .184, .902], [489, 1012, .192, .976],
    [407, 1049, .153, .953], [576, 1163, .171, 1.022],
  ];
  const bell = 6;
  // 0 and 1 are alternating sides of the escapement. 2 through 5 are
  // the two crown wheels, each with a forward and a reverse stroke.
  // The hammer tail is several times longer than the other samples.
  // Yield between modes so work can be spread across the first turns.
  function* make(ctx, id, kind) {
    const [box, rim, decay] = cases[id];
    const duration = kind === bell ? 1.19 : kind < 2 ? .145 : .131;
    const buffer = ctx.createBuffer(1, Math.ceil(hz * duration), hz);
    const data = buffer.getChannelData(0);
    let seed = 19463 + id * 1209 + kind * 5569;
    function resonance(at, frequency, life, weight) {
      const start = floor(at * hz), end = min(data.length, start + Math.ceil(6.7 * life * hz));
      const loss = exp(-1 / (life * hz)), angle = frequency * turn;
      const a = 2 * cos(angle) * loss, b = loss * loss;
      let current = sin(angle) * weight, prev = 0;
      for (let i = start; i < end; i++) {
        data[i] += current;
        const next = a * current - b * prev;
        prev = current;
        current = next;
      }
    }
    function scrape(at, life, cutoff, weight) {
      const start = floor(at * hz), end = min(data.length, start + Math.ceil(6 * life * hz));
      const loss = exp(-1 / (life * hz)), filter = 1 - exp(-cutoff * turn);
      let low = 0, fast = 0, gain = weight;
      for (let i = start; i < end; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) | 0;
        fast += .81 * (seed / 2147483648 - fast);
        low += filter * (fast - low);
        data[i] += (fast - low) * gain;
        gain *= loss;
      }
    }
    function catchTooth(at, size, power) {
      scrape(at, .0026, 1476, power);
      resonance(at, size * 3487, .0039, .36 * power);
      resonance(at + .001, size * 1662, .006, .24 * power);
    }
    if (kind === bell) {
      // The catch settles first. A single brass strike excites a split
      // pair of rim modes and shorter-lived, inharmonic shell vibrations.
      catchTooth(.031, .881, .39);
      const at = .098;
      scrape(at, .008, 504, .52);
      resonance(at, box * .61, .031, .30);
      yield;
      resonance(at, rim, decay, .45);
      yield;
      resonance(at, rim * 1.0067, decay * .88, .174);
      yield;
      resonance(at, rim * 1.786, decay * .63, .226);
      yield;
      resonance(at, rim * 2.704, .061, .228);
      resonance(at, rim * 4.207, .033, .122);
      if (id === 2) catchTooth(at + .025, .969, .23);
    } else if (kind < 2) {
      const side = kind ? .914 : 1.037;
      catchTooth(0, side, .68);
      resonance(.002, box * side, .013, .38);
      resonance(.004, rim, .009, .26);
      catchTooth(kind ? .014 : .011, 1.073, .34);
      // The twin hammers actually touch the metal at every reversal.
      if (id === 2) resonance(.001, rim * 1.786, .026, .33);
    } else {
      // Winding gathers tension, unwinding releases it. An uneven drag
      // between teeth makes the two directions distinct at the same speed.
      const back = kind % 2, wide = kind < 4;
      const size = wide ? .851 : 1.124;
      scrape(.001, .028, 577, .153);
      const teeth = back ? [0, .009, .023, .048] : [0, .021, .038, .051];
      for (const [j, t] of teeth.entries()) {
        const weight = back ? .46 - .086 * j : .234 + .081 * j;
        catchTooth(t, size, weight);
      }
      const seat = back ? .06 : .068;
      catchTooth(seat, size, back ? .57 : .91);
      resonance(seat, wide ? 514 : 779, .014, .37);
      resonance(seat + .003, size * 1973, .011, .24);
    }
    if (kind === bell) yield;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      if (i >= 189) data[i] += .138 * data[i - 189];
      if (i >= 379) data[i] -= .055 * data[i - 379];
      data[i] *= min(1, (data.length - 1 - i) / 192);
      peak = max(peak, abs(data[i]));
    }
    if (kind === bell) yield;
    const scale = .8 / peak;
    for (let i = 0; i < data.length; i++) data[i] *= scale;
    return buffer;
  }

  function create(ctx, bus) {
    const voices = new Set();
    let old = -1, running = false, time = 0, stroke = 0, repair = 0;
    let end = false, lastClick = -1, preparing = false;
    const ready = () => ctx && bus && bus.gain?.value !== 0 && ctx.state !== "closed" &&
      (ctx.state === "running" || typeof ctx.startRendering === "function");
    function sample(id, kind, immediate) {
      let bank = clips.get(ctx);
      if (!bank) clips.set(ctx, (bank = []));
      // Both wheels are shared parts. Only the escapement and hammer
      // depend on the case, so at most 22 short mono samples are retained.
      const key = kind >= 2 && kind < bell ? kind : id * 7 + kind;
      const clip = bank[key] ??= { build: make(ctx, key < 7 ? 0 : id, kind) };
      while (clip.build) {
        const part = clip.build.next();
        if (part.done) {
          clip.data = part.value;
          clip.build = null;
        }
        if (!immediate) break;
      }
      return clip.data;
    }
    function play(id, kind, volume, pan, speed = 1) {
      const source = ctx.createBufferSource(), level = ctx.createGain();
      const side = ctx.createStereoPanner?.();
      source.buffer = sample(id, kind, true);
      source.playbackRate.value = speed;
      level.gain.value = volume;
      source.connect(level);
      if (side) {
        side.pan.value = pan;
        level.connect(side).connect(bus);
      } else level.connect(bus);
      function release() {
        voices.delete(stop);
        source.onended = null;
        source.disconnect();
        level.disconnect();
        side?.disconnect();
      }
      function stop() {
        if (ready()) {
          level.gain.setTargetAtTime(0, ctx.currentTime, .003);
          source.stop(ctx.currentTime + .023);
        } else {
          source.stop();
          release();
        }
      }
      source.onended = release;
      voices.add(stop);
      source.start();
    }
    function hush() {
      for (const stop of voices) stop();
      voices.clear();
      lastClick = -1;
      preparing = false;
    }
    function update(dt, signal) {
      if (end) return;
      const id = signal?.id;
      if (!ready() || !Number.isInteger(id) || !cases[id]) {
        if (old >= 0) hush();
        old = -1;
        return;
      }
      const { active, rate = 1, dial = 0 } = signal;
      const t = signal.time ?? (time + (active ? dt * rate : 0));
      if (old !== id) {
        // Switching pages, reopening an already repaired clock, or
        // recovering the audio device must not replay the last repair.
        hush();
      } else {
        const won = signal.repair > repair;
        // A fast reset and fresh repair must not stack successive rings.
        if (won || (running && !active)) hush();
        const wheel = abs(dial);
        if (signal.stroke > stroke && (wheel === 1 || wheel === 2) &&
            ctx.currentTime - lastClick >= .034) {
          const kind = 2 * wheel + Number(dial < 0);
          play(id, kind, won ? .055 : .079, wheel === 1 ? -.19 : .19, cases[id][3]);
          lastClick = ctx.currentTime;
        }
        if (won) play(id, bell, .119, .018);
        // No timers or work on unopened clocks. A quick finish drains
        // any remaining steps immediately in the same play() call.
        else if (signal.stroke > stroke) preparing = true;
        else if (preparing) preparing = !sample(id, bell, false);
        // Use the same clock as the pendulum. Never queue a burst after
        // a dropped frame. The rate changes spacing, not pitch.
        const second = floor(t + 1e-8);
        if (running && active && !won && t > time && t - time <= 1 &&
            second === floor(time + 1e-8) + 1) {
          const left = second % 2;
          play(id, left, rate === 3 ? .032 : .042, left ? -.112 : .112);
        }
      }
      old = id;
      running = active;
      time = t;
      stroke = signal.stroke;
      repair = signal.repair;
    }
    function dispose() {
      if (!end) hush();
      end = true;
    }
    return { update, dispose };
  }
  return { create };
})();
if (typeof module !== "undefined") module.exports = FrostSpringAudio;
