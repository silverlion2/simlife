"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/soundscape");
const O = require("../../js/frost/outlands");
const W = require("../../js/frost/weather");
const { world } = require("./hunt-fixture");

test("six seamless stereo beds are bounded, repeatable and independent of the loot stream", () => {
  assert.equal(A.layers.length, 6);
  let count = 0;
  for (let layer = 0; layer < A.layers.length; layer++) {
    const a = A.grain(layer, 0),
      b = A.grain(layer, 1);
    count += a.byteLength + b.byteLength;
    assert.deepEqual(a, A.grain(layer, 0));
    assert.equal(a.length, b.length);
    let xy = 0,
      xx = 0,
      yy = 0,
      dc = 0;
    for (let i = 0; i < a.length; i++) {
      assert(Math.abs(a[i]) < 0.92 && Math.abs(b[i]) < 0.92);
      xy += a[i] * b[i];
      xx += a[i] ** 2;
      yy += b[i] ** 2;
      dc += a[i];
    }
    const power = Math.sqrt(xx / a.length),
      correlation = xy / Math.sqrt(xx * yy);
    assert(power > 0.115 && power < 0.122);
    assert(Math.abs(dc / a.length) < 0.001);
    assert(correlation > 0.52 && correlation < 0.81);
    assert(Math.abs(a[0] - a.at(-1)) < 0.21);
  }
  assert(count < 2500000);
});

test("fine rain has distinct short splashes with headroom above the steady patter", () => {
  const layer = A.layers.indexOf("rain"),
    span = Math.round(0.008 * A.rate(layer));
  for (const ch of [0, 1]) {
    const pcm = A.grain(layer, ch);
    assert(pcm.every((sample) => Math.abs(sample) < 0.8));
    const energy = [];
    for (let i = 0; i + span <= pcm.length; i += span) {
      let work = 0;
      for (let j = i; j < i + span; j++) work += pcm[j] ** 2;
      energy.push(Math.sqrt(work / span));
    }
    energy.sort((a, b) => a - b);
    const soft = energy[Math.floor(0.1 * energy.length)],
      loud = energy[Math.floor(0.9 * energy.length)];
    assert(soft > 0.05 && loud > soft * 1.7);
  }
});

test("sound follows the listening camera, nearby bank, tent, actual wing load and combat", () => {
  const { g, s } = world(212);
  assert(g.roam());
  const r = g.range;
  const face = (side) => ({
    camera: { matrixWorld: { elements: [side, 0, 0] } },
    rangeScout: { userData: { brush: 0.62 } },
  });
  const x = O.R.channel(1, 22) - 7;
  Object.assign(g.h, { x, z: 22 });
  const inland = A.levels(g, face(1));
  assert(inland[2][0] > 0.028 && inland[2][1] > 0.25);
  assert(inland[4][0] === 0);
  assert(A.levels(g, face(-1))[2][1] < -0.25);
  s.range.tent = { x: x - 3, z: 22, angle: 0 };
  const old = JSON.stringify(s);
  const camp = A.levels(g, face(1));
  assert(camp[3][1] < -0.35 && camp[3][0] > 0.06);
  r.anger = true;
  const battle = A.levels(g, face(1));
  assert(battle[2][0] < camp[2][0] * 0.5 && battle[3][0] < camp[3][0] * 0.5);
  r.anger = false;
  r.scout = { x: 0, z: 0, speed: 16, y: 29, bank: 0.45 };
  const sky = A.levels(g, face(1));
  assert(sky[0][0] > inland[0][0] * 1.5);
  assert(sky[3][0] === 0 && sky[2][0] === 0 && sky[4][0] > 0.08);
  assert.equal(JSON.stringify(s), old);
});

test("rain follows the camera and front, quiets under canvas and leaves combat cues room", () => {
  const { g, s } = world(218);
  const face = (x, z = 0) => A.levels(g, { camera: { matrixWorld: { elements: [x, 0, z] } } });
  assert(face(1).every((row) => row[0] === 0));
  assert(g.roam());
  Object.assign(g.h, { x: 0, z: 55 });
  const r = g.range;
  r.sun = 0;
  const clear = face(1);
  assert.equal(clear[5][0], 0);
  r.sun = undefined;
  assert.deepEqual(face(1), clear);
  r.sun = 0.5;
  const rain = face(1);
  assert(rain[5][0] > 0.05 && rain[5][1] < -0.28);
  assert.equal(face(-1)[5][1], -rain[5][1]);
  assert(face(0, 1)[5][1] < -0.04);
  assert.deepEqual(rain.slice(2, 5), clear.slice(2, 5));
  r.anger = true;
  assert(face(1)[5][0] < 0.5 * rain[5][0]);
  r.anger = false;
  s.range.tent = { x: 0, z: 55, angle: 0 };
  const old = JSON.stringify(s);
  const under = face(1);
  assert(under[0][0] < 0.5 * rain[0][0] && under[1][0] < 0.5 * rain[1][0]);
  assert(under[3][0] > 0.09);
  assert(under[5][0] > 0.015 && under[5][0] < 0.5 * rain[5][0]);
  assert(Math.abs(under[5][1]) < 0.4 * Math.abs(rain[5][1]));
  assert(under[5][2] < rain[5][2] - 0.18);
  r.scout = { x: 0, z: 55, speed: 14, y: 24, bank: 0.22 };
  const sky = face(1);
  assert(sky[5][0] < rain[5][0] && sky[5][0] > under[5][0]);
  assert.equal(sky[5][1], rain[5][1]);
  assert.equal(JSON.stringify(s), old);
});

test("a scout hears the low snowy gale and dry ash at its own position, with no wet taps", () => {
  const { g } = world(239);
  assert(g.roam());
  const view = { rangeScout: { userData: { brush: 0.32 } } };
  function sample(x, z, front) {
    g.range.scout = { x, z, speed: 14, y: 19, bank: -0.45 };
    g.range.sun = W.watch(x, z, 0, front);
    return A.levels(g, view);
  }
  for (const [x, z, dir] of [
    [-15, -54, -1],
    [60, -26, 1],
  ]) {
    const clear = sample(x, z, 0);
    const crossing = sample(x, z, 1);
    assert.equal(crossing[5][0], 0);
    assert(crossing[0][0] > clear[0][0]);
    assert((crossing[1][0] - clear[1][0]) * dir > 0);
    assert((crossing[0][2] - 1) * dir > 0.04 && (crossing[1][2] - 1) * dir > 0.1);
    assert.deepEqual(clear.slice(2, 5), crossing.slice(2, 5));
  }
});

test("one source per layer survives pauses, stops on hiding, muting and returning, and reuses PCM", () => {
  const { g } = world();
  const rates = [];
  let buffers = 0,
    sources = 0,
    stops = 0;
  const param = () => ({
    value: 0,
    setTargetAtTime(v) {
      assert(Number.isFinite(v));
      this.value = v;
    },
  });
  const channel = () => ({
    connect(node) {
      return node;
    },
    gain: param(),
    pan: param(),
  });
  const ctx = {
    currentTime: 0,
    createGain: channel,
    createStereoPanner: channel,
    createBuffer(channels, frames, rate) {
      assert.equal(rate, A.rate(buffers));
      assert.equal(channels, 2);
      buffers++;
      return { copyToChannel() {} };
    },
    createBufferSource() {
      const node = channel();
      node.playbackRate = param();
      node.playbackRate.value = 1;
      rates.push(node.playbackRate);
      sources++;
      node.start = () => assert(node.buffer);
      node.stop = (t) => {
        stops++;
        assert(t > ctx.currentTime && t < ctx.currentTime + 0.5);
      };
      return node;
    },
  };
  const step = A.create(ctx, {});
  const play = (hold = false, hidden = false) => {
    ctx.currentTime += 0.16;
    step(g, {}, hold, hidden);
  };
  g.s.sound = true;
  play();
  assert.equal(sources, 0);
  assert(g.roam());
  for (let j = 0; j < 30; j++) {
    play();
    play(true);
    play();
  }
  Object.assign(g.h, { x: 0, z: 55 });
  g.range.sun = 0.5;
  play();
  const exposed = rates[5].value;
  assert(exposed > 1);
  g.s.range.tent = { x: 0, z: 55, angle: 0 };
  play();
  assert(rates[5].value < exposed - 0.18);
  g.range.sun = 0;
  play();
  assert.equal(rates[5].value, 1);
  assert.equal(sources, 6);
  assert.equal(stops, 0);
  play(true, true);
  play(true, true);
  assert.equal(stops, 6);
  play();
  g.s.sound = false;
  play();
  play();
  assert.equal(stops, 12);
  g.s.sound = true;
  play();
  assert(O.leave(g));
  play();
  assert.equal(stops, 18);
  assert.equal(sources, stops);
  assert.equal(buffers, 6);
});
