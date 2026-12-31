"use strict";
const assert = require("node:assert/strict");
const A = require("../../js/frost/spring-audio");
const D = require("../../js/frost/dial-motion");
const K = require("../../js/frost/clockwork");
const desktop = require("./pc-fixture");

// Advance over an hour on the clock dial without generating long audio
// files. Count individual nodes, pending playbacks and cached PCM bytes.
function endurance() {
  let channels = 0, peak = 0, bytes = 0, starts = 0, buffers = 0;
  const pending = new Set();
  const port = () => {
    channels++;
    return { connect(next) { return next; }, disconnect() { channels--; } };
  };
  const ctx = {
    currentTime: 0, state: "running",
    createGain: () => ({ ...port(), gain: { setTargetAtTime() {} } }),
    createStereoPanner: () => ({ ...port(), pan: {} }),
    createBuffer(ch, n, hz) {
      assert.equal(ch, 1);
      const data = new Float32Array(n);
      buffers++;
      bytes += data.byteLength;
      return { duration: n / hz, getChannelData: () => data };
    },
    createBufferSource: () => ({
      ...port(), playbackRate: {},
      start() {
        starts++;
        this.stopAt = ctx.currentTime + this.buffer.duration / this.playbackRate.value;
        pending.add(this);
        peak = Math.max(peak, pending.size);
      },
      stop(t = ctx.currentTime) { this.stopAt = Math.min(this.stopAt, t); },
    }),
  };
  function advance(dt) {
    ctx.currentTime += dt;
    for (const voice of pending) if (voice.stopAt <= ctx.currentTime) {
      voice.onended?.();
      pending.delete(voice);
    }
  }
  const bus = { gain: { value: 1 } };
  for (const hz of [24, 30, 60, 120]) for (let id = 0; id < 6; id++) {
    const dt = 1 / hz, a = A.create(ctx, bus);
    const s = { id, active: false, rate: 1, time: 0, stroke: 41, dial: -1, repair: 5 };
    const frame = () => { advance(dt); a.update(dt, s); };
    const before = starts;
    frame();
    assert.equal(starts, before);
    for (const dial of [1, -1, 2, -2]) {
      s.stroke++;
      s.dial = dial;
      for (let i = 0; i < 6; i++) frame();
    }
    assert.equal(starts, before + 4);
    for (let i = 0; i < hz * 2; i++) {
      s.stroke++;
      frame();
    }
    const ticks = starts;
    s.stroke++;
    s.repair++;
    s.active = true;
    frame();
    assert.equal(starts, ticks + 2, "missing final tooth or hammer");
    for (const rate of [1, 3]) {
      s.rate = rate;
      const entered = starts;
      for (let j = 0; j < hz * 48; j++) {
        s.time += rate * dt;
        frame();
        a.update(0, s);
      }
      assert.equal(starts - entered, rate * 48, "tick lost or doubled at " + hz);
    }
    const stop = starts;
    s.time += 29;
    frame();
    s.active = false;
    frame();
    ctx.state = "suspended";
    s.stroke++;
    s.repair++;
    frame();
    ctx.state = "running";
    frame();
    assert.equal(starts, stop, "queued sound on pause or resume");
    a.dispose();
    a.dispose();
    s.stroke++;
    frame();
    assert.equal(starts, stop);
    advance(.5);
    assert.equal(channels, 0);
    assert.equal(pending.size, 0);
  }
  // Solve and reset faster than a hammer can decay. Use the actual tooth
  // rules so a final dial turn and its release happen on the same frame.
  const state = { range: { done: [] } };
  for (const stone of K.stones) state.range.done[stone.id] = 1;
  const bench = D.open(state, 0), repeat = A.create(ctx, bus);
  repeat.update(0, bench.signal);
  for (let i = 0; i < 60; i++) {
    D.again(state, bench);
    for (let n = 0; n < 2; n++) {
      const key = K.hint(bench.tray).key;
      assert.ok(D.step(state, bench, key));
      advance(1 / 120);
      D.tick(bench, 1 / 120);
      repeat.update(1 / 120, bench.signal);
    }
    assert.equal(bench.signal.repair, i + 1);
  }
  repeat.dispose();
  advance(.5);
  assert.equal(channels, 0);
  assert.equal(pending.size, 0);
  assert.ok(buffers <= 22 && bytes < 1024 * 1024 && peak <= 7);
  return { starts, peak, buffers, bytes, channels };
}

// Render through the actual PC effects bus with no music, game or GPU.
async function listen(hz) {
  const check = (yes, message) => { if (!yes) throw Error(message); };
  const span = 2.68, end = span * 6;
  const ctx = new OfflineAudioContext(2, Math.ceil((end + 1.66) * hz), hz);
  const bus = FrostMusic.create(ctx).effects;
  const create = ctx.createBufferSource.bind(ctx);
  let live = 0, total = 0;
  ctx.createBufferSource = () => {
    const node = create();
    live++;
    total++;
    node.addEventListener("ended", () => live--);
    return node;
  };
  const clock = FrostSpringAudio.create(ctx, bus), signal = {};
  const events = [];
  function send(at, patch, action) {
    events.push([ctx.suspend(at), () => {
      action?.();
      Object.assign(signal, patch);
      clock.update(.02, signal);
      clock.update(0, signal);
    }]);
  }
  function enter(at, id) {
    send(at, { id, time: 0, dial: 1, stroke: 9, repair: 7, active: false, rate: 1 });
  }
  for (let id = 0; id < 6; id++) {
    const t = id * span;
    enter(t + .01, id);
    for (const [i, dial] of [1, -1, 2, -2].entries()) send(t + .1 + .21 * i, { dial, stroke: 10 + i });
    send(t + .95, { active: true, dial: -1, stroke: 14, repair: 8 });
    send(t + 1.94, { time: .99 });
    send(t + 1.95, { time: 1, rate: 3 });
    send(t + 2.12, { time: 1.51 });
    send(t + 2.29, { time: 2.02 });
    send(t + 2.53, { active: false });
  }
  // Leave mid-ring, reopen an already repaired clock, change switches
  // under mute, restore and leave again before the second strike decays.
  enter(end + .01, 0);
  send(end + .061, { active: true, dial: 1, stroke: 10, repair: 8 });
  enter(end + .18, 1);
  send(end + .37, { dial: -1, stroke: 11, repair: 9 }, () => { bus.gain.value = 0; });
  send(end + .67, {}, () => { bus.gain.value = 1; });
  send(end + .83, { active: true, stroke: 12, repair: 10 });
  send(end + 1, {}, () => { clock.dispose(); clock.dispose(); });
  send(end + 1.23, { time: 1, dial: 1, stroke: 13, repair: 11 });
  const out = ctx.startRendering();
  for (const [wait, act] of events) {
    await wait;
    act();
    await ctx.resume();
  }
  const rendered = await out;
  check(live === 0 && total === 52, "missed, repeated or retained sources " + live + "/" + total);
  const left = rendered.getChannelData(0), right = rendered.getChannelData(1);
  function rms(wave, start, duration, slope = false) {
    const from = Math.round(start * hz), to = Math.round((start + duration) * hz);
    let e = 0;
    for (let i = from; i < to; i++) e += (wave[i] - (slope ? wave[i - 1] : 0)) ** 2;
    return Math.sqrt(e / (to - from));
  }
  let peak = 0, silence = 0;
  for (const channel of [left, right]) {
    for (const x of channel) peak = Math.max(peak, Math.abs(x));
    silence = Math.max(silence, rms(channel, end + .23, .56), rms(channel, end + 1.05, .58));
  }
  check(silence < 1e-7 && peak < .143 && peak > .033, "clock level " + peak + "/" + silence);
  const cases = new Set();
  let weakest = 1;
  for (let id = 0; id < 6; id++) {
    const t = id * span;
    const ratio = at => rms(right, t + at, .12) / rms(left, t + at, .12);
    const clicks = new Set();
    for (let j = 0; j < 4; j++) {
      const at = .1 + j * .21;
      const sound = j < 2 ? left : right;
      const power = rms(sound, t + at, .14);
      check(j < 2 ? ratio(at) < .85 : ratio(at) > 1.17, "reversed wheel");
      check(power > .001, "silent winding");
      clicks.add((rms(sound, t + at, .14, true) / power).toFixed(3));
    }
    check(clicks.size === 4, "indistinct wheel directions");
    const hammer = rms(left, t + 1.05, .122), trail = rms(left, t + 1.39, .15);
    check(hammer > .004 && trail > hammer * .023 && trail < hammer * .32, "bell decay " + trail / hammer);
    cases.add((rms(left, t + 1.05, .122, true) / hammer).toFixed(3));
    check(ratio(1.95) < .91 && ratio(2.29) > 1.10, "escapement side");
    weakest = Math.min(weakest, rms(left, t + 1.95, .12), rms(right, t + 2.29, .12));
  }
  check(cases.size === 6 && weakest > .0006, "missing character or quiet tick");
  return { hz, peak, silence, weakest, total, live };
}

// The lens takes over the same room, even with an occupied chair. The
// fire should retreat towards the centre without playing a conversation.
async function room() {
  const hz = 48000, ctx = new OfflineAudioContext(2, Math.ceil(1.6 * hz), hz);
  const bus = FrostMusic.create(ctx).effects;
  const create = ctx.createBufferSource.bind(ctx);
  let count = 0;
  ctx.createBufferSource = () => { count++; return create(); };
  const fire = FrostHearthAudio.create(ctx, bus), clock = FrostSpringAudio.create(ctx, bus);
  const render = {
    mode: "inside", time: 0, feet: { x: -2.7, z: -1.65, yaw: 0, stride: 0 },
    plan: FrostLodge.blank(), seat: { x: 0, z: .9, r: 0, kind: 1 },
  };
  const state = { range: { done: [] } };
  const refresh = () => {
    fire.step(.02, render, false);
    if (render.dial) clock.update(.02, render.dial.signal);
  };
  refresh();
  const events = [
    [.36, () => { render.dial = FrostDialMotion.open(state, 0); refresh(); }],
    [.57, () => { FrostDialMotion.set(state, render.dial, 1); refresh(); }],
    [.9, () => { render.dial = null; clock.dispose(); refresh(); }],
    [1.36, () => fire.dispose()],
  ];
  const stops = events.map(([at]) => ctx.suspend(at)), pcm = ctx.startRendering();
  for (const [i, [, act]] of events.entries()) {
    await stops[i];
    act();
    await ctx.resume();
  }
  const output = await pcm;
  function volume(at, channel = 1) {
    const wave = output.getChannelData(channel);
    let power = 0;
    for (let j = 0; j < 4800; j++) power += wave[Math.round(at * hz) + j] ** 2;
    return Math.sqrt(power / 4800);
  }
  const centred = volume(.74) / volume(.74, 0);
  const low = volume(.74) / Math.min(volume(.24), volume(1.24));
  if (count !== 1 || !(Math.abs(centred - 1) < .01 && low > .1 && low < .53))
    throw Error("room takeover " + JSON.stringify({ count, centred, low }));
  return { count, centred, low };
}
desktop("spring-audio", async ({ context, open, check }) => {
  console.log(endurance());
  await context.route("**/play.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  for (const rate of [44100, 48000]) console.log(await page.evaluate(listen, rate));
  console.log(await page.evaluate(room));
  check();
}, { source: true, rig: true }).catch(e => {
  console.error(e);
  process.exitCode = 1;
});
