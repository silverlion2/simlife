"use strict";
// Everything is local. Only start loading a track when its scene is heard.
// Horizontal combat remains the active score while the expedition is enlarged.
const FrostMusic = (() => {
  const paths = [
    "assets/frost/harbor.mp3",
    "assets/frost/expedition.mp3",
    "assets/frost/ruins.mp3",
    "assets/frost/storm.mp3",
  ];
  const titles = ["霜港长明", "星帆与桨", "穿越永夜", "覆潮"];
  const levels = [0, 0.29, 0.52, 0.82];
  const theme = (game, page) =>
    ["party", "report", "camp"].includes(page) ? 1 : game.town ? 0 : game.zone === 3 || game.siege ? 3 : 2;
  function create(ctx) {
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -8;
    master.knee.value = 14;
    master.ratio.value = 6;
    master.attack.value = 0.002;
    master.release.value = 0.218;
    master.connect(ctx.destination);
    const effects = ctx.createGain();
    effects.connect(master);
    const tracks = [];
    let current = -1,
      loudness = -1,
      hidden = false;
    function record(i) {
      const el = new Audio();
      el.dataset.score = String(i);
      el.hidden = true;
      el.title = titles[i];
      el.preload = "none";
      el.loop = true;
      el.src = paths[i];
      document.body.append(el);
      // Chromium isolates separate file URLs. In an unpacked desktop
      // installation, play those local tracks through the element directly.
      let bus = null;
      if (location.protocol !== "file:" || paths[i].startsWith("data:")) {
        bus = ctx.createGain();
        bus.gain.value = 0;
        ctx.createMediaElementSource(el).connect(bus).connect(master);
      } else el.volume = 0;
      return { el, bus, delay: 0, ramp: 0 };
    }
    function adjust(track, volume, immediate) {
      const { el, bus } = track;
      clearTimeout(track.delay);
      cancelAnimationFrame(track.ramp);
      if (bus) {
        const level = bus.gain;
        level.cancelScheduledValues(ctx.currentTime);
        if (immediate) level.setValueAtTime(volume, ctx.currentTime);
        else level.setTargetAtTime(volume, ctx.currentTime, 0.216);
      } else {
        const start = performance.now(),
          initial = el.volume;
        const fade = () => {
          const t = immediate ? 1 : Math.max(0, Math.min(1, (performance.now() - start) / 970));
          el.volume = initial + (volume - initial) * (1 - (1 - t) ** 3);
          if (t < 1) track.ramp = requestAnimationFrame(fade);
        };
        fade();
      }
      if (volume > 0) {
        if (el.paused)
          el.play().catch(() => {
            /* Try again on the next user gesture. */
          });
      } else if (immediate) el.pause();
      else track.delay = setTimeout(() => el.pause(), 1260);
    }
    function sync(game, page, gesture = false) {
      const s = game.s,
        paused = document.hidden;
      const next = s.music && !paused ? theme(game, page) : -1;
      const level = next < 0 ? 0 : levels[s.music] * (page === "menu" ? 0.49 : 1);
      const fx = paused || !s.sound ? 0 : 1;
      if (effects.gain.value !== fx) effects.gain.value = fx;
      if (current === next && loudness === level && hidden === paused) {
        if (gesture && next >= 0 && tracks[next]?.el.paused) adjust(tracks[next], level, false);
        return;
      }
      current = next;
      loudness = level;
      hidden = paused;
      if (current >= 0) tracks[current] ??= record(current);
      tracks.forEach((track, i) => adjust(track, i === current ? level : 0, current < 0));
    }
    // Short filtered bursts separate a blade sweep from the pitched hit,
    // crack of thunder and ringing of the forge without shipping samples.
    const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    function strike(kind) {
      if (effects.gain.value === 0) return;
      const [from, to, length, peak, q] = [
        [340, 4130, 0.154, 0.096, 1.24],
        [5680, 1013, 0.44, 0.076, 2.04],
        [742, 71, 0.735, 0.426, 1.32],
        [4700, 113, 0.32, 0.155, 2.13],
        [1867, 192, 0.293, 0.112, 0.5],
        [1221, 5944, 0.29, 0.03, 1.1],
        [4780, 1754, 0.128, 0.115, 5.61],
        [178, 439, 0.22, 0.241, 1.1],
        [1397, 5792, 0.093, 0.069, 2.86],
        [6378, 738, 0.173, 0.125, 1.34],
        [583, 4736, 0.241, 0.083, 3.34],
        [222, 2879, 0.735, 0.143, 1.59],
      ][kind];
      const node = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain();
      node.buffer = hiss;
      const now = ctx.currentTime;
      node.connect(filter).connect(gain).connect(effects);
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, now);
      filter.frequency.exponentialRampToValueAtTime(to, now + length);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + Math.min(length * 0.24, 0.049));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      node.start(now, Math.random() * (1 - length), length);
    }
    // One contact has three layers. The transients are intentionally short
    // so footfalls and danger cues remain perceptible in a crowd.
    let nextImpact = 0,
      lastPower = 0;
    const materials = {
      plate: [3110, 796, 1021, 1.86, 0.305],
      crystal: [5320, 1910, 2947, 4.7, 0.393],
      wood: [1820, 381, 634, 1.41, 0.128],
      cloth: [1140, 181, 264, 0.87, 0.103],
      scale: [2740, 524, 883, 2.23, 0.252],
    };
    function impact(p) {
      if (!effects.gain.value) return;
      const now = ctx.currentTime;
      const power = p.force + (p.broken ? 0.6 : p.lethal ? 0.3 : 0);
      if (now < nextImpact && power <= lastPower + 0.4 && !p.defender) return;
      nextImpact = now + 0.052;
      lastPower = power;
      const level = Math.min(1.42, 0.36 + power * 0.66);
      const [tone, a, b, res, length] = materials[p.material];
      const ratio = (0.96 + 0.082 * Math.random()) * (p.boss ? 0.815 : 1);
      const bus = ctx.createStereoPanner();
      bus.pan.value = Math.sin(p.angle) * 0.271;
      bus.connect(effects);
      function ring(freq, target, duration, amplitude, delay = 0) {
        const oscillator = ctx.createOscillator(),
          gain = ctx.createGain();
        const t = now + delay;
        oscillator.connect(gain).connect(bus);
        oscillator.frequency.setValueAtTime(freq * ratio, t);
        oscillator.frequency.exponentialRampToValueAtTime(target * ratio, t + duration * 0.67);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(amplitude * level, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        oscillator.start(t);
        oscillator.stop(t + duration + 0.005);
      }
      const snap = ctx.createBufferSource(),
        shape = ctx.createBiquadFilter(),
        env = ctx.createGain();
      snap.buffer = hiss;
      snap.connect(shape).connect(env).connect(bus);
      shape.type = "bandpass";
      shape.Q.value = res;
      shape.frequency.setValueAtTime(tone * ratio, now);
      shape.frequency.exponentialRampToValueAtTime(tone * 0.147, now + 0.097);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.384 * level, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.168);
      snap.start(now, Math.random() * 0.72, 0.168);
      ring(p.heavy ? 154 : 212, p.heavy ? 39 : 58, p.heavy ? 0.246 : 0.134, 0.197);
      ring(a, a * 0.978, length, 0.064);
      ring(b, b * 0.999, length * 1.24, 0.036, 0.006);
      if (p.part != null) {
        // The last buckle snaps lower and the free plate rings twice.
        const pitch = p.part === 0 ? 0.69 : 1;
        ring(2133 * pitch, 377 * pitch, 0.071, 0.106, 0.012);
        ring(a * 1.73 * pitch, a * 1.68 * pitch, 0.201, 0.069, 0.068);
        ring(b * 0.674 * pitch, b * 0.687 * pitch, 0.347, 0.046, 0.109);
      }
      if (p.star >= 0) {
        const pitch = [773, 181, 2402, 1494][p.star];
        ring(pitch, pitch * [0.81, 0.24, 1.042, 0.26][p.star], 0.265, 0.079, 0.024);
        ring(pitch * 1.506, pitch * 1.441, 0.318, 0.053, 0.061);
      }
      if (p.broken) {
        ring(292, 62, 0.276, 0.212, 0.039);
        for (let i = 0; i < 4; i++)
          ring(1274 + i * 347, 619 + i * 395, 0.275, 0.064 - i * 0.012, 0.041 + i * 0.034);
      } else if (p.school) {
        const spark = [0, 335, 3310, 1057][p.school];
        ring(spark, spark * [1, 0.18, 0.641, 0.194][p.school], 0.31, 0.061, 0.014);
      }
    }
    return { effects, sync, strike, impact };
  }
  return { create, titles, theme };
})();
