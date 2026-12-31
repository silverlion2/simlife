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
    ["party", "report", "camp"].includes(page)
      ? 1
      : game.town
        ? 0
        : game.finale ||
            game.zone === 3 ||
            game.siege ||
            game.wreck ||
            (game.delve && game.delve.stations[1].spawned)
          ? 3
          : 2;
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
      bell: [1831, 283, 672, 2.36, 0.871],
      plate: [3110, 796, 1021, 1.86, 0.305],
      crystal: [5320, 1910, 2947, 4.7, 0.393],
      wood: [1820, 381, 634, 1.41, 0.128],
      cloth: [1140, 181, 264, 0.87, 0.103],
      hide: [1316, 141, 207, 1.243, 0.082],
      leather: [1724, 314, 436, 1.451, 0.129],
      bronze: [2551, 572, 1033, 2.67, 0.397],
      bone: [3927, 392, 1359, 1.964, 0.171],
      stone: [1733, 333, 552, 1.32, 0.226],
      scale: [2740, 524, 883, 2.23, 0.252],
    };
    const steelClips = new Map();
    const side = (x) => Math.max(-0.958, Math.min(0.958, x));
    function layer(key, compose, level, pitch, pan, drift, indoors) {
      if (level < 0.002 || !effects.gain.value) return;
      let audio = steelClips.get(key);
      if (!audio) {
        const pcm = compose();
        audio = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
        audio.copyToChannel(pcm, 0);
        steelClips.set(key, audio);
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        stereo = ctx.createStereoPanner();
      const now = ctx.currentTime;
      source.buffer = audio;
      source.playbackRate.value = pitch;
      gain.gain.value = level;
      stereo.pan.setValueAtTime(side(pan), now);
      if (drift) stereo.pan.linearRampToValueAtTime(side(pan + drift), now + 0.099 / pitch);
      source.connect(gain).connect(stereo).connect(effects);
      if (indoors) stereo.connect(chamber());
      source.start(now);
    }
    function steel(motion, p, level, pan, indoors) {
      const { arm, closing, slide, speed, travel } = motion;
      const pommel = arm === 5 && p.point.pommel;
      const profile = pommel ? "ferrule" : arm;
      const material = p.point.material || p.material;
      const metal = material === "plate" || material === "bronze" || material === "bell";
      const crisp = metal
        ? 1
        : material === "stone" || material === "crystal"
          ? 0.796
          : material === "bone" || material === "scale"
            ? 0.558
            : 0.232;
      const volume = level * crisp * (0.452 + Math.min(0.769, speed * 0.436));
      const pitch = (0.937 + Math.min(0.141, speed * 0.073)) * (p.broken ? 0.924 : 1);
      layer(
        "peal" + profile,
        () => FrostFoley.steel(ctx.sampleRate, arm, false, pommel),
        volume * (0.041 + 0.119 * closing),
        pitch,
        pan,
        travel * 0.36,
        indoors,
      );
      if (slide > 0.117) {
        const gain = volume * slide * slide * (arm === 2 || pommel ? 0.089 : 0.206);
        layer(
          "rasp" + profile,
          () => FrostFoley.steel(ctx.sampleRate, arm, true, pommel),
          gain,
          0.698 + speed * 0.262,
          pan,
          travel,
          indoors,
        );
      }
    }
    let nextFiling = 0;
    function filing(note, pan, distance, indoors) {
      if (!effects.gain.value || distance > 11.83 || ctx.currentTime < nextFiling || !(note.energy > 0))
        return;
      nextFiling = ctx.currentTime + 0.034;
      const { material, energy, chip } = note;
      const gain = ((material === "water" ? 0.062 : 0.116) * Math.min(1.2, energy)) / (1 + 0.126 * distance);
      layer(
        "filing/" + material,
        () => FrostFoley.filing(ctx.sampleRate, material),
        gain,
        (chip ? 0.832 : 1.113) + energy * 0.163,
        pan,
        0,
        indoors,
      );
    }
    function impact(
      p,
      pan = Math.sin(p.angle) * 0.271,
      distance = 0,
      facet = null,
      right = null,
      indoors = false,
    ) {
      if (!effects.gain.value) return;
      // Both the blade's rasp and the target's acoustic tail should use
      // the surface actually caught, including a trim over a wooden core.
      if (facet?.edgeHit || (p.creature && facet?.garment))
        p = { ...p, material: facet.material, point: facet };
      const now = ctx.currentTime;
      const power = p.force + (p.broken ? 0.6 : p.lethal ? 0.3 : 0);
      if (now < nextImpact && power <= lastPower + 0.4 && !p.defender) return;
      nextImpact = now + 0.052;
      lastPower = power;
      const level =
        (Math.min(1.42, 0.36 + power * 0.66) * (p.bump ? 0.77 : 1)) /
        (1 + Math.max(0, distance - 3.5) * 0.061);
      const contact = p.point;
      const motion = !p.bump && !p.defender && FrostFoley.stroke(contact, facet, right);
      if (motion) steel(motion, p, level, pan, indoors);
      const hard = FrostPhysics.surfaces[p.material]?.[0] > 0.18;
      const [tone, a, b, res, length] = materials[p.material];
      const ratio =
        (0.96 + 0.082 * Math.random()) *
        (p.boss ? 0.815 : 1) *
        (contact?.arm === 2 ? 0.763 : contact?.arm === 6 ? 1.154 : 1);
      const bus = ctx.createStereoPanner();
      bus.pan.value = Math.max(-0.896, Math.min(0.896, pan));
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
      env.gain.linearRampToValueAtTime((motion ? 0.279 : 0.384) * level, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.168);
      snap.start(now, Math.random() * 0.72, 0.168);
      ring(p.heavy ? 154 : 212, p.heavy ? 39 : 58, p.heavy ? 0.246 : 0.134, 0.197);
      if (p.bump) {
        ring(p.block ? 131 : 108, 39, 0.306, 0.112, 0.021);
        ring(a * 0.673, b * 0.231, 0.146, 0.051, 0.052);
      } else if (contact?.arm === 2 || contact?.drop) {
        ring(119, 41, 0.231, 0.111, 0.012);
        ring(319, 79, 0.148, 0.068, 0.043);
      } else if (contact?.arm === 3) {
        ring(816, 162, 0.086, 0.074);
        ring(802, 539, 0.115, 0.042, 0.058);
      } else if (contact?.across && hard && !motion) {
        ring(3041, 1416, 0.098, 0.036, 0.012);
        ring(4084, 2394, 0.122, 0.021, 0.027);
      } else if (!hard) {
        ring(119, 64, 0.123, 0.103, 0.015);
      }
      if (p.material === "bone" || p.material === "stone" || p.material === "wood") {
        for (let i = 0; i < 3; i++)
          ring(447 + 502 * i, 189 + i * 191, 0.069, 0.032 - 0.005 * i, 0.039 + i * 0.038);
      }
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
    // The circular bowl rings longer than the braced tower shield.
    // A pole receives the blow across its shaft, paired edges answer
    // each other at different pitches. Keep the first transient dry.
    function deflect(block, pan) {
      const { id, strong, missile, boss, load, shield } = block;
      const crossed = id === 6;
      const factor = id === 5 ? 0.76 : crossed ? 1.17 : id === 3 ? 1.23 : [0.994, 1.134, 0.873][shield];
      impact(
        {
          angle: 0,
          force: load * 0.838,
          heavy: !missile,
          defender: true,
          boss,
          material: id === 5 ? "wood" : shield === 1 && id < 5 ? "bronze" : "plate",
          point: { across: !missile, arm: crossed ? 6 : id === 5 ? 5 : -1 },
          block: true,
        },
        pan,
      );
      if (!effects.gain.value) return;
      const t = ctx.currentTime;
      const bus = ctx.createStereoPanner();
      bus.pan.value = Math.max(-0.83, Math.min(0.83, pan));
      bus.connect(effects);
      const partial = (hz, delay, length, gain) => {
        const osc = ctx.createOscillator(),
          fade = ctx.createGain();
        osc.connect(fade).connect(bus);
        osc.frequency.value = hz * factor;
        fade.gain.setValueAtTime(0.0001, t + delay);
        fade.gain.linearRampToValueAtTime(gain * load, t + delay + 0.002);
        fade.gain.exponentialRampToValueAtTime(0.0001, t + delay + length);
        osc.start(t + delay);
        osc.stop(t + delay + length + 0.01);
      };
      if (crossed) partial(1536, 0.021, 0.241, 0.038);
      if (strong) {
        partial(987, 0.016, 0.492, 0.056);
        partial(1479, 0.023, 0.569, 0.033);
        partial(2428, 0.031, 0.417, 0.021);
      } else partial(412, 0.009, 0.192, 0.032);
      if (missile) partial(3136, 0.04, 0.253, 0.029);
    }
    // The two edges vibrate at different pitches and separate in
    // stereo. The fast transient is carried by the actual contact material.
    function cross(p, pan) {
      impact({ ...p, heavy: true, block: true, material: p.point.material }, pan);
      if (!effects.gain.value) return;
      const t = ctx.currentTime;
      const a = [1382, 869, 604, 0, 0, 438, 1793][p.arm],
        b = [1078, 727, 1417][p.style];
      for (const j of [0, 1]) {
        const bus = ctx.createStereoPanner(),
          hz = j ? b : a;
        bus.pan.value = Math.max(-0.922, Math.min(0.922, pan + (j ? 0.227 : -0.227)));
        bus.connect(effects);
        for (const [ratio, gain, life] of [
          [1, 0.046, 0.372],
          [1.631, 0.031, 0.323],
          [2.753, 0.013, 0.197],
        ]) {
          const osc = ctx.createOscillator(),
            fade = ctx.createGain();
          const onset = t + (j ? 0.003 : 0.008);
          const duration = life * (p.arm === 5 && !j ? 0.428 : 1);
          osc.frequency.setValueAtTime(hz * ratio, onset);
          osc.frequency.exponentialRampToValueAtTime(hz * ratio * 0.982, onset + duration);
          fade.gain.setValueAtTime(0.0001, onset);
          fade.gain.linearRampToValueAtTime(gain * Math.sqrt(p.force), onset + 0.002);
          fade.gain.exponentialRampToValueAtTime(0.0001, onset + duration);
          osc.connect(fade).connect(bus);
          osc.start(onset);
          osc.stop(onset + duration + 0.01);
        }
      }
    }
    // The salvage fight has its own acoustic landmarks. The inharmonic
    // double strike warns of the coming shock even with labels disabled.
    // Mixed after a short attack so the first metal click is still heard.
    let lastMortar = 0;
    // A short early reflection and a low-passed return give these buried
    // streets a different scale from combat on the open sea.
    let gallery,
      ventAt = -Infinity;
    const winding = new WeakMap();
    function chamber() {
      if (gallery) return gallery;
      const early = ctx.createDelay(0.25),
        late = ctx.createDelay(0.25);
      const stone = ctx.createBiquadFilter(),
        wet = ctx.createGain(),
        tail = ctx.createGain();
      early.delayTime.value = 0.074;
      late.delayTime.value = 0.129;
      stone.type = "lowpass";
      stone.frequency.value = 2860;
      wet.gain.value = 0.159;
      tail.gain.value = 0.488;
      early.connect(stone).connect(wet).connect(effects);
      wet.connect(late).connect(tail).connect(effects);
      gallery = early;
      return early;
    }
    function underground(g, type, p, right) {
      if (!g.delve) return;
      if (
        !type.startsWith("hollow") &&
        !["delveKeep", "delveSite", "chainPull", "trapBurst", "tone", "inscription", "delveWax"].includes(
          type,
        )
      )
        return;
      if (type === "trapBurst") {
        if (ctx.currentTime - ventAt < 0.058) return;
        ventAt = ctx.currentTime;
      }
      // Stop the preceding telegraph if its owner was staggered or
      // killed. A discarded voice must not produce a phantom release.
      if (type === "hollowStop" || type === "hollowCast" || type === "hollowWind") {
        const actor = type === "hollowStop" ? p : p.source;
        const old = winding.get(actor);
        if (old) {
          const t = ctx.currentTime;
          old.gain.cancelScheduledValues(t);
          old.gain.setTargetAtTime(0.00001, t, 0.012);
          winding.delete(actor);
        }
      }
      acoustic(g, type, p, right || [1, 0, 0]);
    }
    function sea(g, type, p) {
      acoustic(g, type, p, null);
    }
    function acoustic(g, type, p, right) {
      if (!effects.gain.value || (ctx.state !== "running" && typeof ctx.startRendering !== "function"))
        return;
      const now = ctx.currentTime;
      let mixer;
      const output = () => {
        if (!mixer) {
          const rail = ctx.createStereoPanner();
          // Aim at the source of the sound (the descending hammer can
          // land behind the listener). The pan follows a rotated camera.
          const center = type === "hollowCast" && (p.id === 4 || p.id === 12) ? p.marks[0] : (p?.at ?? p);
          const x = (center?.x ?? g.h.x) - g.h.x,
            z = (center?.z ?? g.h.z) - g.h.z;
          const front = right ? (x * right[0] + z * right[2]) / 7.491 : x / 11;
          const width = right ? 0.76 : 0.67;
          rail.pan.value = Math.max(-width, Math.min(width, front));
          rail.connect(effects);
          if (right) {
            const vol = ctx.createGain();
            const distance = Math.hypot(x, z);
            vol.gain.value = 1 / Math.sqrt(1 + (distance * distance) / 81);
            vol.connect(rail);
            rail.connect(chamber());
            mixer = vol;
            if (type === "hollowWind") winding.set(p.source, vol);
          } else mixer = rail;
        }
        return mixer;
      };
      function hit(a, b, gain, duration, delay = 0) {
        const o = ctx.createOscillator(),
          volume = ctx.createGain();
        const t = now + delay;
        o.connect(volume).connect(output());
        o.frequency.setValueAtTime(a, t);
        o.frequency.exponentialRampToValueAtTime(b, t + duration * 0.61);
        volume.gain.setValueAtTime(0.0001, t);
        volume.gain.linearRampToValueAtTime(gain, t + 0.002);
        volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        o.start(t);
        o.stop(t + duration + 0.018);
      }
      function rush(a, b, volume, time, rise, delay = 0) {
        const src = ctx.createBufferSource();
        const eq = ctx.createBiquadFilter(),
          amp = ctx.createGain();
        const t = now + delay;
        src.buffer = hiss;
        src.loop = time > 0.98;
        src.connect(eq).connect(amp).connect(output());
        eq.type = "bandpass";
        eq.Q.value = 0.817;
        eq.frequency.setValueAtTime(a, t);
        eq.frequency.exponentialRampToValueAtTime(b, t + time * 0.916);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.linearRampToValueAtTime(volume, t + rise);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + time);
        src.start(t);
        src.stop(t + time + 0.01);
      }
      function bell(f, level) {
        // Hum, prime, tierce, quint and nominal, then two upper partials.
        const partials = [0.499, 1, 1.176, 1.498, 2.007, 2.673, 3.042];
        for (const [i, k] of partials.entries()) {
          const body = f * k;
          const l = level * [0.982, 0.782, 0.61, 0.591, 0.51, 0.277, 0.162][i];
          hit(body * 1.027, body, l, 2.91 - 0.291 * i, 0.004 * i);
          if (i <= 3) hit(body * 0.989, body * 0.996, 0.32 * l, 2.14 - 0.296 * i, 0.147);
        }
        rush(2917, 731, 0.141, 0.18, 0.003);
      }
      if (right) {
        const { id, max } = p || {};
        const metal = (base, gain, length = 0.62) => {
          hit(base * 1.119, base, gain, length);
          hit(base * 2.514, base * 2.362, gain * 0.431, length * 0.7, 0.014);
          hit(base * 3.618, base * 3.569, gain * 0.267, length * 0.41, 0.005);
          rush(4193, 661, gain * 1.782, 0.172, 0.003);
        };
        switch (type) {
          case "delveKeep":
            bell([137, 111, 288][g.delve.floor], 0.072);
            break;
          case "hollowAlert":
            if (p.kind === 2) break;
            if (!p.hollow) metal(276, 0.044);
            if (p.hollow === 1) {
              hit(397, 533, 0.044, 0.71);
              hit(391, 516, 0.032, 0.611, 0.043);
            }
            if (p.hollow === 2) for (let i = 0; i < 3; i++) rush(2082, 746, 0.164, 0.134, 0.009, 0.052 * i);
            break;
          case "hollowWind":
            if (id === 0) {
              for (let i = 0; i < 4; i++) {
                hit(1703, 1277, 0.023 - i * 0.002, 0.084, 0.093 * i);
                rush(3122, 1972, 0.064, 0.146, 0.006, 0.093 * i);
              }
              rush(268, 1655, 0.043, max, max * 0.75);
            } else if (id === 1 || id === 9 || id >= 10) {
              const pitch = id === 1 ? 567 : id === 9 ? 792 : id === 10 ? 213 : id === 11 ? 411 : 369;
              hit(pitch * 0.88, pitch, 0.041, max * 0.94);
              hit(pitch * 1.187, pitch * 1.512, 0.027, max, 0.06);
              rush(711, 4518, 0.075, max * 0.97, max * 0.69);
              if (id === 10) bell(264, 0.039);
            } else if (id === 2 || id === 8) {
              const level = id === 2 ? 1 : 1.33;
              for (let i = 0; i < 3; i++) hit(237 - i * 32, 92 - i * 13, 0.056 * level, 0.161, 0.109 * i);
              rush(165, 1461, 0.154 * level, max, max * 0.772);
            } else if (id === 3) {
              metal(387, 0.032);
              rush(184, 1721, 0.161, max, max * 0.739);
            } else if (id === 4 || id === 5) {
              metal(id === 4 ? 511 : 311, 0.063, 0.754);
              rush(2863, 247, 0.131, max, 0.784 * max);
            } else {
              hit(112, 92, 0.087, max);
              rush(id === 6 ? 197 : 266, 3838, 0.169, max, max * 0.837);
              for (let i = 0; i < (id === 7 ? 6 : 3); i++)
                hit(839 + i * 154, 513 + i * 87, 0.025, 0.118, 0.089 * i);
            }
            break;
          case "hollowCast":
            if (id === 0) {
              hit(3011, 1317, 0.044, 0.132);
              rush(2537, 193, 0.148, 0.235, 0.007);
            } else if (id === 1 || id === 9) {
              for (let i = 0; i < (id === 9 ? 5 : 2); i++)
                hit(1211 + 316 * i, 527 + 233 * i, 0.026, 0.314, i * 0.035);
              rush(3197, 694, 0.124, 0.429, 0.011);
            } else if (id === 2 || id === 8) {
              rush(742, 107, id === 2 ? 0.279 : 0.391, 0.461, 0.018);
              hit(id === 2 ? 166 : 106, 42, 0.166, 0.452);
            } else if (id === 3) {
              rush(327, 2454, 0.216, 0.271, 0.112);
              rush(2133, 163, 0.339, 0.381, 0.083, 0.062);
              hit(209, 54, 0.091, 0.324);
            } else if (id === 4 || id === 5 || id === 6) {
              metal(id === 4 ? 195 : id === 5 ? 418 : 122, 0.129, 0.991);
              hit(117, 34, 0.285, 0.603);
              rush(3138, 99, 0.313, 0.716, 0.006);
              if (id === 6) rush(817, 2814, 0.121, 0.527, 0.116, 0.031);
            } else if (id === 7) {
              rush(108, 649, 0.451, 0.612, 0.022);
              rush(1612, 277, 0.296, 0.721, 0.056);
              hit(157, 48, 0.19, 0.411);
            } else if (id === 10) {
              bell(154, 0.084);
              rush(2191, 113, 0.37, 1.031, 0.026);
              hit(193, 43, 0.201, 0.816);
            } else {
              const f = id === 11 ? 1451 : 617;
              hit(f, f * 0.428, 0.057, 0.419);
              hit(f * 1.5, 499, 0.031, 0.522, 0.058);
              rush(2571, 188, 0.263, 0.526, 0.019);
              hit(149, 43, 0.13, 0.422);
            }
            break;
          case "hollowFury":
            if (p.kind === 2) bell([168, 120, 411][g.delve.floor], 0.058);
            rush(85, 1467, 0.166, 0.816, 0.317);
            break;
          case "hollowCrash":
            rush(2771, 158, 0.24, 0.341, 0.006);
            hit(p.kind === 2 ? 97 : 181, 39, 0.214, 0.413);
            break;
          case "hollowCheck":
            metal(663, 0.073);
            break;
          case "chainPull":
            for (let i = 0; i < 4; i++) hit(977 - i * 94, 323, 0.038, 0.128, i * 0.052);
            break;
          case "trapBurst":
            rush(p.kind ? 1543 : 582, 106, 0.187, 0.371, 0.014);
            hit(109, 43, 0.093, 0.326);
            break;
          case "tone":
            metal([392, 493.88, 587.33][p], 0.087, 0.891);
            break;
          case "delveSite":
            if (p.kind === "sluice") {
              metal(121, 0.079);
              rush(627, 109, 0.214, 1.136, 0.243);
            } else hit(519, 1137, 0.038, 0.635);
            break;
          case "delveWax":
            hit(1193, 1527, 0.022, 0.202);
            break;
          case "inscription":
            rush(6433, 3123, 0.039, 0.496, 0.064);
            hit(739, 622, 0.036, 0.63);
            break;
        }
        return;
      }
      if (type === "wreckCast") {
        if (p.id === 4) bell(211, 0.061);
        if (p.id === 2)
          for (let j = 0; j < 5; j++) {
            hit(1604 + 71 * j, 717 + 179 * j, 0.053, 0.165, j * 0.059);
            rush(3343, 1431, 0.066, 0.092, 0.002, j * 0.057);
          }
        if (p.id === 3 || p.id === 1) rush(5711, 2627, p.id === 3 ? 0.059 : 0.034, p.max, 0.158);
        if (p.id === 5) rush(131, 783, 0.153, 0.73, 0.477);
      }
      if (type === "wreckSwing") {
        if (p.id === 4) bell(g.wreck.fury ? 158 : 143, 0.109);
        else if (p.id === 1 || p.id === 3) {
          hit(p.id === 1 ? 226 : 166, 42, p.id === 1 ? 0.126 : 0.232, 0.51);
          rush(1641, 92, 0.29, 0.619, 0.009);
        } else if (p.id === 0) rush(2781, 356, 0.156, 0.313, 0.053);
        else {
          rush(4135, 122, 0.242, 0.454, 0.024);
          hit(338, 61, 0.168, 0.438);
        }
      }
      if (type === "wreckBurst" && now > lastMortar + 0.071) {
        lastMortar = now;
        rush(2646, 79, 0.371, 0.72, 0.006);
        hit(109, 38, 0.223, 0.387);
      }
      if (type === "vortex") rush(128, 1662, 0.13, 1.244, 0.886);
      if (type === "swell") {
        rush(197, 1297, 0.192, 1.863, 1.244);
        hit(84, 152, 0.139, 1.266);
      }
      if (type === "wash") {
        rush(843, 116, 0.281, 1.212, 0.036);
        rush(3437, 877, 0.12, 0.853, 0.194, 0.133);
      }
      if (type === "cutCord") {
        hit(1649, 316, 0.096, 0.299);
        hit(592, 188, 0.166, 0.288, 0.05);
      }
      if (type === "disarm") {
        rush(2924, 318, 0.319, 0.632, 0.011);
        for (let i = 0; i < 4; i++) hit(1551 - 141 * i, 314 + 82 * i, 0.053, 0.367, 0.062 * i);
      }
      if (type === "bronze" || type === "redBell") bell(type === "bronze" ? 283 : 182, 0.129);
    }
    const footsteps = new Map();
    function river(action, side=false, power=1) {
      if(!effects.gain.value)return;
      const key="water/"+action+(side?"/right":"/left");
      let clip=footsteps.get(key);
      if(!clip) {
        const data=FrostFoley.river(ctx.sampleRate,action,side);
        if(!data.length)return;
        clip=ctx.createBuffer(1,data.length,ctx.sampleRate);
        clip.copyToChannel(data,0);footsteps.set(key,clip);
      }
      const paddle=action==="oar";
      const source=ctx.createBufferSource(),pan=ctx.createStereoPanner(),level=ctx.createGain();
      source.buffer=clip;
      const weight=Math.max(0,Math.min(1,power));
      source.playbackRate.value=paddle?.92+.13*weight+.044*Math.sin(ctx.currentTime*2.11):1;
      level.gain.value=paddle?.09+.15*weight:action==="nibble"?.52:.34;
      pan.pan.value=paddle?(side?.61:-.61):0;
      source.connect(level).connect(pan).connect(effects);source.start(ctx.currentTime);
    }
    let nearStep = -Infinity,
      ownStep = -Infinity;
    let nextScrape = -Infinity;
    function foot(p) {
      if (!effects.gain.value) return;
      const now = ctx.currentTime;
      if (p.scrape) {
        if (now < nextScrape) return;
        nextScrape = now + 0.074;
        return substrate(p, now, false);
      }
      if (p.hero ? now < ownStep : now < nearStep) return;
      if (p.hero) ownStep = now + (p.hoof ? 0.037 : 0.064);
      else nearStep = now + 0.118;
      substrate(p, now, false);
    }
    function ground(p, pan, distance, inside) {
      if (!effects.gain.value) return;
      if (!p.soft) impact({ ...p, bump: true }, pan, distance);
      substrate(
        {
          material: p.ground,
          film: p.film,
          hero: true,
          land: true,
          right: false,
          force: p.force,
          pan,
          distance,
          id: p.point.arm,
          size: p.point.arm === 2 ? 1.54 : 1,
          inside,
        },
        ctx.currentTime,
        true,
      );
    }
    const nextLoose = new Map();
    function loose(kind, ground, force, size, pan, distance, indoors) {
      if (!effects.gain.value || distance > 13.68) return;
      const now = ctx.currentTime,
        air = kind === "split" || kind === "thaw" || kind === "steam" || kind === "arc";
      const group =
        kind === "steam" || kind === "arc" ? kind : air ? "open" : kind === "crystal" ? "shard" : "plate";
      if (now < (nextLoose.get(group) ?? -Infinity)) return;
      nextLoose.set(group, now + (air ? 0.116 : kind === "crystal" ? 0.057 : 0.046));
      const key = kind + "/" + (air ? "air" : ground);
      let audio = footsteps.get(key);
      if (!audio) {
        const pcm = FrostFoley.scatter(ctx.sampleRate, kind, air ? "stone" : ground);
        audio = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
        audio.copyToChannel(pcm, 0);
        footsteps.set(key, audio);
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        stereo = ctx.createStereoPanner();
      source.buffer = audio;
      source.playbackRate.value = Math.max(
        0.691,
        Math.min(1.297, (0.968 + 0.093 * Math.min(1.3, force)) / Math.sqrt(size)),
      );
      gain.gain.value =
        ((air ? 0.194 : kind === "crystal" ? 0.107 : 0.183) * Math.min(1.391, 0.176 + force)) /
        (1 + 0.127 * distance);
      stereo.pan.value = Math.max(-0.921, Math.min(0.921, pan));
      source.connect(gain).connect(stereo).connect(effects);
      if (indoors) stereo.connect(chamber());
      source.start(now);
    }
    let tryAt = -Infinity;
    function fitting(sole, material) {
      const now = ctx.currentTime;
      if (
        !effects.gain.value ||
        now < tryAt ||
        !FrostTraction.valid(sole) ||
        !Object.hasOwn(FrostFoley.rows, material)
      )
        return;
      tryAt = now + 0.719;
      for (const [id, when, pan, scrape, force] of [
        [0, 0, -0.32, false, 1.04],
        [1, 0.297, 0.28, false, 0.86],
        [2, 0.579, -0.24, true, 0.997],
      ]) {
        substrate(
          { id, material, sole, right: id === 1, distance: 0, pan, size: 1, hero: true, force, scrape },
          now + when,
          false,
        );
      }
    }
    function substrate(p, now, strike) {
      const sole = strike ? 0 : p.sole || 0;
      // Two cached water depths per dry recording. Never key the cache by position.
      const depth = FrostFoley.filmDepth(p.film);
      const id =
        p.material +
        "/" +
        sole +
        (p.hoof ? (p.front ? "-front" : "-rear") : "") +
        (p.scrape ? "-skid" : "") +
        (strike ? "-hit" : p.right ? "-R" : "-L") +
        (depth ? "/rain" + depth : "");
      let buffer = footsteps.get(id);
      if (!buffer) {
        const dry = p.hoof ? FrostFoley.hoof(ctx.sampleRate, p.material, p.right, p.front) : p.scrape
          ? FrostFoley.scrape(ctx.sampleRate, p.material, p.right, sole)
          : FrostFoley.render(ctx.sampleRate, p.material, p.right, strike, sole);
        const pcm = depth ? FrostFoley.spray(ctx.sampleRate, dry, p.right, depth, p.scrape, strike) : dry;
        buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
        buffer.copyToChannel(pcm, 0);
        footsteps.set(id, buffer);
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      source.buffer = buffer;
      const force = 0.41 + 0.69 * p.force;
      source.playbackRate.value = Math.max(
        0.633,
        Math.min(
          1.27,
          (p.scrape
            ? 0.763 + 0.347 * p.force
            : 1.015 + 0.035 * Math.cos(p.id * 3.88) - (p.land ? 0.164 : 0)) / Math.sqrt(p.size),
        ),
      );
      gain.gain.value =
        ((strike ? 0.26 : p.scrape ? 0.21 : p.hoof ? 0.133 : p.hero ? 0.157 : 0.127) * force) /
        (1 + (strike ? 0.097 : 0.282) * p.distance);
      pan.pan.value = Math.max(-0.91, Math.min(0.91, p.pan));
      source.connect(gain).connect(pan).connect(effects);
      if (p.inside) pan.connect(chamber());
      source.start(now);
    }
    return {
      effects,
      sync,
      river,
      strike,
      impact,
      deflect,
      cross,
      sea,
      underground,
      foot,
      ground,
      loose,
      filing,
      fitting,
    };
  }
  return { create, titles, theme };
})();
