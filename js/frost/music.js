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
    page === "party" || page === "report" ? 1 : game.town ? 0 : game.zone === 3 ? 3 : 2;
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
    return { effects, sync, strike };
  }
  return { create, titles, theme };
})();
