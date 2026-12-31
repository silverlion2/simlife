"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/storm-audio");
const Storm = require("../../js/frost/storm");

const camera = (x = 1, z = 0) => ({ matrixWorld: { elements: [x, 0, z] } });
const at = { x: 0, z: 0, rank: 2 };
function fixture(stereo = true) {
  const sources = [],
    buffers = [];
  const param = () => ({
    value: 1,
    setTargetAtTime(value, time, lag) {
      assert(Number.isFinite(value + time + lag) && lag > 0);
      this.value = value;
    },
  });
  const node = (data) => ({
    ...data,
    connect(next) {
      this.out = next;
      return next;
    },
    disconnect() {
      this.out = null;
    },
  });
  const out = node({ gain: param() });
  const ctx = {
    currentTime: 0,
    state: "running",
    createBuffer(ch, n, sampleRate) {
      assert.equal(ch, 1);
      const data = new Float32Array(n);
      const b = { sampleRate, getChannelData: () => data };
      buffers.push(b);
      return b;
    },
    createGain: () => node({ gain: param() }),
    createBufferSource() {
      const voice = node({
        playbackRate: param(),
        start(t) {
          this.startTime = t;
        },
        stop(t = ctx.currentTime) {
          this.stopTime = t;
        },
      });
      sources.push(voice);
      return voice;
    },
  };
  if (stereo) ctx.createStereoPanner = () => node({ pan: param() });
  const game = { s: { sound: true }, h: { x: 0, z: 0, hp: 152 }, range: { sun: 0, spoor: { storm: {} } } };
  const mixer = A.create(ctx, out);
  const play = (type = "skyfall", p = at) => mixer.play(type, p, game, camera());
  return { ctx, game, out, mixer, play, sources, buffers };
}

test("storm cues stay silent without a trial, active device or valid event", () => {
  const { ctx, game: g, out, play, buffers, mixer } = fixture();
  assert(!A.create(null, null).play("skyLock", at, g));
  ctx.state = "suspended";
  assert(!play());
  ctx.state = "running";
  out.gain.value = 0;
  assert(!play());
  out.gain.value = 1;
  g.s.sound = false;
  assert(!play());
  g.s.sound = true;
  assert(!play("skyLock", { ...at, x: NaN }));
  assert(!play("skyfall", { ...at, rank: 4 }));
  assert(!play("prowl"));
  g.range.spoor = null;
  assert(!play());
  g.range = null;
  mixer.step(g);
  assert.equal(buffers.length, 0);
});

test("four short PCM buffers separate the clasp, bolt, hollow wave and two bronze returns", () => {
  const { ctx, play, buffers, sources } = fixture();
  for (const e of [
    ["skyLock", at],
    ["skyfall", at],
    ["skyfall", { ...at, linked: true }],
    ["skyfall", { ...at, ring: true }],
  ]) {
    ctx.currentTime += 1.38;
    assert(play(...e));
    sources.at(-1).onended();
  }
  assert.equal(buffers.length, 4);
  const pcm = buffers.map((b) => b.getChannelData(0));
  assert(pcm.reduce((n, p) => n + p.byteLength, 0) < 300000);
  const hz = buffers[0].sampleRate;
  const power = (p, a = 0, b = p.length / hz) => {
    const x = p.subarray(Math.round(a * hz), Math.round(b * hz));
    return Math.sqrt(x.reduce((r, v) => r + v * v, 0) / x.length);
  };
  const [lock, bolt, linked, wave] = pcm;
  for (const x of pcm) {
    assert(x.every((y) => Math.abs(y) < 0.31));
    assert(x[0] === 0 && x.at(-1) === 0);
    assert(power(x) > 0.008 && power(x) < 0.065);
  }
  assert(lock.length / hz < 1.14 && power(lock, 0.7, 0.9) > power(lock, 0.18, 0.38) * 1.6);
  assert(power(bolt, 0, 0.03) > power(wave, 0, 0.03) * 3);
  assert(power(wave, 0.09, 0.17) > power(wave, 0, 0.03) * 2);
  const bronze = linked.map((v, i) => v - bolt[i]);
  assert.equal(power(bronze, 0, 0.15) + power(bronze, 0.302, 0.322) + power(bronze, 0.47), 0);
  assert(power(bronze, 0.16, 0.2) > 0.022 && power(bronze, 0.32, 0.36) > 0.018);
  ctx.currentTime += 1;
  assert(play());
  assert.equal(sources.at(-1).buffer, buffers[1]);
  assert.equal(buffers.length, 4);
});

test("the fixed eye pans as the listener dodges and turns, then retires on pause or retreat", () => {
  const { game: g, ctx, play, mixer, sources } = fixture();
  assert(play("skyLock"));
  const first = sources[0],
    gain = first.out,
    pan = gain.out.pan;
  assert.equal(pan.value, 0);
  assert(!play("skyLock"));
  assert.equal(sources.length, 1);
  g.h.x = 4;
  ctx.currentTime = 0.16;
  mixer.step(g, camera(), false);
  assert(pan.value < -0.5 && gain.gain.value < 0.86);
  ctx.currentTime = 0.23;
  mixer.step(g, camera(-1), false);
  assert(pan.value > 0.5);
  g.h.x = 0;
  g.h.z = 3;
  ctx.currentTime = 0.27;
  mixer.step(g, camera(0, 1), false);
  assert(pan.value < -0.35);
  ctx.currentTime = 0.31;
  mixer.step(g, camera(-1), true);
  assert(first.stopTime > 0.31 && first.stopTime < 0.34);
  ctx.currentTime = 0.37;
  mixer.step(g, camera(), false);
  assert.equal(sources.length, 1);
  assert(play("skyLock"));
  first.onended();
  assert.equal(first.out, null);
  ctx.currentTime = 0.62;
  g.range.spoor = null;
  mixer.step(g, camera(), false);
  assert(sources[1].stopTime < 0.65);
  const mono = fixture(false);
  assert(mono.play());
  assert.equal(mono.sources[0].out.out, mono.out);
  mono.mixer.hush();
  mono.mixer.hush();
  assert.equal(mono.sources[0].stopTime, 0);
});

test("a lethal linked strike may finish ringing until the listener changes or mutes", () => {
  for (const leave of [false, true]) {
    const { game: g, ctx, play, mixer, sources } = fixture();
    assert(play("skyfall", { ...at, linked: true }));
    g.range.spoor = null;
    ctx.currentTime = 0.1;
    mixer.step(g, camera(), false);
    assert.equal(sources[0].stopTime, undefined);
    ctx.currentTime = 0.16;
    if (leave) g.h = { ...g.h };
    else g.s.sound = false;
    mixer.step(g, camera(), false);
    assert(sources[0].stopTime < 0.19);
  }
});

test("third-rank storm emits the real lock, linked bolt, wave and new unlinked bolt only", () => {
  const { game: g, ctx, mixer, sources } = fixture();
  const s = g.range.spoor;
  s.storm = Storm.create(g, g.h, 3);
  s.foe = { x: 0, z: 0, hp: 100 };
  const calls = [];
  g.crossfire = () => {};
  g.hurt = () => assert.fail("the listener moved outside both strike areas");
  g.emit = (type, p) => {
    assert(mixer.play(type, p, g, camera()));
    calls.push([type, p.ring, p.linked, ctx.currentTime]);
  };
  for (let i = 1; i <= 328; i++) {
    s.age = ctx.currentTime = i * 0.025;
    g.h.x = s.age > 1.65 && s.age < 6.25 ? 5.9 : 0;
    Storm.advance(g, s, 0.025);
    mixer.step(g, camera(), false);
  }
  assert.deepEqual(
    calls.map((x) => x.slice(0, 3)),
    [
      ["skyLock", undefined, undefined],
      ["skyfall", false, true],
      ["skyfall", true, false],
      ["skyLock", undefined, undefined],
      ["skyfall", false, false],
    ]
  );
  assert.equal(sources.length, 5);
  assert.equal(sources[0].buffer, sources[3].buffer);
  assert.notEqual(sources[1].buffer, sources[4].buffer);
  for (const i of [1, 4]) assert(Math.abs(calls[i][3] - calls[i - 1][3] - 1.24) < 0.026);
});
