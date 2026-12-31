"use strict";
// Short, non-musical room sounds built from air, friction and impacts.
// Keep the samples per audio context, never the guest, plan or room.
const FrostHearthAudio = (() => {
  const { abs, sin, cos, PI, floor, exp, min, max, hypot } = Math;
  const rate = 24000;
  const banks = new WeakMap();
  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };
  }

  // Crossfade two spans of the same stream. Low air passing through
  // the grate is continuous. Resin snaps are separate, non-looping taps.
  function embers(ctx) {
    const n = 67339, lap = 1728, rand = random(5721);
    const data = new Float32Array(n + lap);
    let air = 0, grate = 0, low = 0, heat = 0, grit = 0;
    for (let i = 0; i < data.length; i++) {
      const w = rand() * 2 - 1;
      air += .167 * (w - air);
      grate += .133 * (air - grate);
      low += .021 * (grate - low);
      heat += .002 * (grate - heat);
      if (rand() > .9991) grit = .037 + .13 * rand();
      grit *= .987;
      data[i] = (grate - low) * (.74 + 6 * heat) + (w - air) * (.018 + grit);
    }
    for (let j = 0; j < lap; j++) {
      const a = j * (.5 * PI / lap);
      data[j] = sin(a) * data[j] + cos(a) * data[j + n];
    }
    const clip = ctx.createBuffer(1, n, rate);
    clip.copyToChannel(data.subarray(0, n), 0);
    return clip;
  }

  // Floor modes in order of the four finishes, then dense wool. A short
  // heel impulse excites the board or tile, followed by a lighter toe.
  // Each triplet is a resonance, damping time in seconds and relative gain.
  const finishes = [
    [[113, .041, .33], [317, .027, .21], [772, .013, .16]],
    [[174, .023, .21], [726, .011, .19], [2866, .006, .155]],
    [[202, .028, .18], [1089, .021, .19], [2243, .012, .108]],
    [[159, .032, .18], [1643, .018, .16], [3898, .014, .103]],
    [[99, .017, .145], [251, .011, .06]],
  ];
  const chair = 5, paper = 6, spark = 7;
  function transient(ctx, id, variant) {
    const randomize = random(4513 + id * 919 + variant * 329);
    const length = id === paper ? .381 : id === chair ? .322 : id === spark ? .139 : .25;
    const sound = ctx.createBuffer(1, Math.ceil(length * rate), rate);
    const data = sound.getChannelData(0);
    // A short filtered scrape. Separate rise and decay keep folds and
    // scuffs soft while letting a chip or a snapping coal attack quickly.
    function grain(at, span, bass, cut, volume, lift = .003) {
      const start = floor(at * rate), n = min(data.length - start, floor(span * rate));
      const h = 1 - exp(-2 * PI * cut / rate), l = 1 - exp(-2 * PI * bass / rate);
      const decay = exp(-5 / n), rise = exp(-1 / (lift * rate));
      let a = 0, b = 0, c = 0, amp = volume, attack = 1;
      for (let j = 0; j < n; j++) {
        a += h * (2 * randomize() - 1 - a);
        b += h * (a - b);
        c += l * (b - c);
        data[j + start] += (b - c) * amp * (1 - attack);
        attack *= rise;
        amp *= decay;
      }
    }
    function knock(at, hz, time, volume) {
      const first = floor(at * rate), n = min(data.length - first, floor(time * 7 * rate));
      const a = (2 * PI / rate) * hz * (.956 + .088 * randomize());
      const loss = exp(-1 / (time * rate)), b = 2 * cos(a) * loss;
      const pressure = sin(a) * volume;
      let y = 0, last = 0;
      for (let j = 0; j < n; j++) {
        const kick = j === 0 ? 1 : j < 57 ? .32 * (randomize() - .5) : 0;
        const q = b * y - loss * loss * last + pressure * kick;
        last = y;
        y = q;
        data[j + first] += y;
      }
    }
    if (id === spark) {
      for (const at of [0, .0071, .041, .054, .084]) {
        const power = at ? .19 + .22 * randomize() : .84;
        grain(at, .024, 1730, 6830, power, .00031);
        grain(at, .058, 310, 1238, .47 * power, .0008);
      }
    } else if (id === paper) {
      // A page lifts, its stiff edge slips free, then flattens on the lap.
      grain(.001, .187, 840, 4747, .41, .022);
      grain(.096, .151, 172, 1811, .61, .012);
      grain(.163, .204, 1330, 5761, .32, .029);
      for (let i = 0; i < 11; i++)
        grain(.054 + randomize() * .207, .036, 997, 6822, .072 + randomize() * .15, .0012);
    } else if (id === chair) {
      // Friction between mortise and rail, then the cushion settles.
      grain(0, .29, 149, 1208, .39, .024);
      for (let i = 0; i < 14; i++) {
        const p = i / 14, t = .018 + p * (.062 + p * .143);
        knock(t, 411 - p * 168, .0047, .03 + .028 * randomize());
        grain(t, .029, 644, 2820, .091, .0006);
      }
      knock(.206, 139, .017, .084);
    } else {
      const soft = id === 4;
      const toe = .061 + randomize() * .029;
      grain(0, .133, 65, 634, .8);
      grain(.003, .07, 518, [1483, 3787, 2564, 4951, 758][id], soft ? .14 : .45, .001);
      for (const [freq, damping, level] of finishes[id]) {
        knock(.001, freq, damping, level);
        knock(toe, freq, damping * .7, level * .36);
      }
      grain(toe - .013, .153, 438, soft ? 899 : 2589, .249, .008);
    }
    // Short, uneven early wall returns, baked once rather than creating
    // a WebAudio reverb network per step. Taper the cut at the end.
    let peak = 0;
    for (let j = 0; j < data.length; j++) {
      if (j >= 238) data[j] += .106 * data[j - 238];
      if (j >= 417) data[j] -= .061 * data[j - 417];
      data[j] *= min(1, (data.length - 1 - j) / 215);
      peak = max(peak, abs(data[j]));
    }
    for (let j = 0; j < data.length; j++) data[j] *= .8 / peak;
    return sound;
  }

  function create(ctx, bus) {
    const live = new Set();
    const rand = random(340829);
    let fire = null, ended = false, dialogue = false, atClock = false;
    let lastSpark = -1, lastPaper = -1, lastPage = 0, update = 0;
    let lastLevel = 0, lastPan = 0;
    let prevX = 0, prevZ = 0, prevStride = 0, lastTime = 0;
    const ready = () => ctx && bus && bus.gain?.value !== 0 && ctx.state !== "closed" &&
      (ctx.state === "running" || typeof ctx.startRendering === "function");
    function play(id, volume, pan, speed = 1, delay = 0) {
      let bank = banks.get(ctx);
      if (!bank) banks.set(ctx, (bank = []));
      const variant = Number(id >= 0 && rand() < .5);
      const key = id < 0 ? 0 : 1 + 2 * id + variant;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      const stereo = ctx.createStereoPanner?.();
      source.loop = id < 0;
      bank[key] ??= source.loop ? embers(ctx) : transient(ctx, id, variant);
      source.buffer = bank[key];
      source.playbackRate.value = speed;
      gain.gain.value = volume;
      source.connect(gain);
      if (stereo) {
        stereo.pan.value = pan;
        gain.connect(stereo).connect(bus);
      } else gain.connect(bus);
      function disconnect() {
        live.delete(voice);
        source.onended = null;
        source.disconnect();
        gain.disconnect();
        stereo?.disconnect();
      }
      const voice = { source, level: gain.gain, side: stereo?.pan, disconnect };
      live.add(voice);
      source.onended = disconnect;
      source.start(ctx.currentTime + delay);
      return voice;
    }
    function leave() {
      for (const { source, level, disconnect } of live) {
        if (ready()) {
          level.setTargetAtTime(0, ctx.currentTime, .004);
          source.stop(ctx.currentTime + .03);
        } else {
          // A suspended device has no advancing sample clock. Discard
          // queued paper and foot contacts without playing them on resume.
          source.stop();
          disconnect();
        }
      }
      live.clear();
      fire = null;
      lastSpark = lastPaper = -1;
    }
    function step(dt, render, talking) {
      if (ended) return;
      const feet = render?.feet;
      if (!ready() || render?.mode !== "inside" || !feet || !render.plan ||
          !Number.isFinite(feet.x) || !Number.isFinite(feet.z)) {
        if (fire) leave();
        return;
      }
      const { x, z, yaw = 0, stride = 0 } = feet;
      const now = ctx.currentTime, first = !fire;
      const time = render.time ?? (lastTime + dt);
      const seat = render.seat;
      const dial = !!render.dial;
      if (dial) talking = false;
      // The portrait camera moves to the other side of the room without
      // changing the visitor's feet. Use its true right vector for sound.
      const close = talking && render.guest?.close, target = render.guest?.center;
      const eye = close || feet;
      const angle = close && target ? Math.atan2(target.x - eye.x, eye.z - target.z) : yaw;
      const co = cos(angle), si = sin(angle);
      const bearing = (u, v) => {
        const a = u - eye.x, b = v - eye.z;
        return .69 * (a * co + b * si) / max(1.08, hypot(a, b));
      };
      // The clock lens faces the mantel squarely, regardless of where
      // the visitor stood. Leave a quiet bed below the escapement.
      const power = dial ? .022 : (talking ? .069 : .119) / (1 + .356 * hypot(eye.x, eye.z + 2.935));
      const pan = dial ? 0 : bearing(0, -2.935);
      if (!fire) fire = play(-1, 0, pan);
      if (first || now >= update || dialogue !== talking || dial !== atClock) {
        if (first || abs(lastLevel - power) > .0001) {
          fire.level.setTargetAtTime(power, now, .074);
          lastLevel = power;
        }
        if (first || abs(lastPan - pan) > .002) {
          fire.side?.setTargetAtTime(pan, now, .052);
          lastPan = pan;
        }
        update = now + .038;
      }
      if (!first && time > lastTime && time - lastTime < .31 && time - lastSpark > .29) {
        // Three of the visible sparks in Art.lodgeKit.coals, exactly as
        // each leaves the log. Do not catch up on missed or paused frames.
        let pulse = Infinity, index = -1;
        for (const i of [2, 8, 11]) {
          const speed = .382 + (i % 5) * .141, phase = i * .53413;
          const beat = floor(time * speed + phase);
          if (beat === floor(lastTime * speed + phase)) continue;
          // Use the crossing instant, so two close sparks are treated
          // the same at 24 and 120 Hz.
          const hit = (beat - phase) / speed;
          if (hit - lastSpark > .29 && hit < pulse) {
            pulse = hit;
            index = i;
          }
        }
        if (index >= 0) {
          const px = .396 * sin(index * 3.922) + .092 * sin(index * 2);
          play(spark, power * (.47 + .25 * rand()), dial ? .12 * px : bearing(px, -2.963), .79 + .42 * rand());
          lastSpark = pulse;
        }
      }
      // An empty house still has a letter. A seated greeting carries a
      // single shift of weight. Subsequent pages only rustle the paper.
      const page = render.pageTurn ?? 0;
      if (!first && talking && (!dialogue || page !== lastPage) && now - lastPaper > .44) {
        const side = seat ? bearing(seat.x, seat.z) : .076;
        const greeting = !dialogue && seat;
        if (greeting) play(chair, .064, side, seat.kind === 14 ? .83 : seat.kind === 1 ? .93 : 1.11);
        play(paper, dialogue ? .039 : .052, side * .57, .96 + .1 * rand(), greeting ? .12 : 0);
        lastPaper = now;
      }
      lastPage = page;
      // One low point in the camera bob per heel contact. Resolve the
      // point between frames, then offset the left or right sole, so a
      // step astride the edge of a carpet can have two different sounds.
      const foot = floor(stride / PI + .25);
      const travel = hypot(x - prevX, z - prevZ);
      if (!first && !dialogue && !talking && !dial && !atClock && dt > 0 && travel > 0 && travel < .61 &&
          foot === floor(prevStride / PI + .25) + 1 && stride - prevStride <= PI) {
        const t = ((foot - .25) * PI - prevStride) / (stride - prevStride);
        const side = foot % 2 ? -1 : 1;
        const u = prevX + (x - prevX) * t + co * side * .092;
        const v = prevZ + (z - prevZ) * t + si * side * .092;
        const [finish, , rug] = render.plan.look;
        const wool = rug && abs(u) < 2.036 && abs(v - .06) < 1.624;
        const load = min(1, travel / (3.07 * dt));
        const gain = (wool ? .032 : .094) * (.63 + .46 * load + .09 * rand());
        play(wool ? 4 : finish, gain, side * .153, .917 + .1 * load + .094 * rand());
      }
      prevX = x;
      prevZ = z;
      prevStride = stride;
      lastTime = time;
      dialogue = talking;
      atClock = dial;
    }
    function dispose() {
      if (!ended) leave();
      ended = true;
    }
    return { step, dispose };
  }
  return { create };
})();
if (typeof module !== "undefined") module.exports = FrostHearthAudio;
