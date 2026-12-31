"use strict";
// Real offline PCM through the desktop effects compressor. Neither the
// scene renderer nor a music track is started.
const desktop = require("./pc-fixture");

async function listen() {
  const report = [];
  function check(condition, why) {
    if (!condition) throw Error(why);
  }
  function room(hz, seconds) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * hz), hz);
    const bus = FrostMusic.create(ctx).effects;
    const sources = [], create = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => {
      const node = create();
      sources.push(node);
      return node;
    };
    const a = FrostHearthAudio.create(ctx, bus);
    const feet = { x: -2.7, z: -1.65, yaw: 0, stride: 0 };
    const u = { feet, mode: "table", plan: FrostLodge.blank(), time: 0 };
    const step = (talking = false, dt = .02) => a.step(dt, u, talking);
    async function render(events) {
      const stops = events.map(([t]) => ctx.suspend(t));
      const out = ctx.startRendering();
      for (const [i, [, action]] of events.entries()) {
        await stops[i];
        action();
        await ctx.resume();
      }
      const frame = await out;
      return [frame.getChannelData(0), frame.getChannelData(1)];
    }
    return { u, a, bus, step, sources, feet, render };
  }
  for (const hz of [44100, 48000]) {
    const rms = (samples, t0, t1, slope = false) => {
      const start = Math.round(t0 * hz), end = Math.round(t1 * hz);
      let gain = 0;
      for (let i = start; i < end; i++) gain += (samples[i] - (slope ? samples[i - 1] : 0)) ** 2;
      return Math.sqrt(gain / (end - start));
    };
    const { a, u, feet, step, render, bus, sources } = room(hz, 3.95);
    u.seat = { x: 1.8, z: 0, r: 1, kind: 14 };
    u.guest = { center: { x: 1.8, z: 0 }, close: { x: 2.74, z: -.12 } };
    // A real-time device awaiting resume has no advancing clock. Do not
    // queue the previous conversation while waiting for sound permission.
    const asleep = FrostHearthAudio.create({
      state: "suspended", currentTime: 0,
      createBufferSource() { throw Error("queued a source on a suspended device"); },
    }, bus);
    asleep.step(.02, { ...u, mode: "inside" }, false);
    asleep.step(.02, { ...u, mode: "inside" }, true);
    asleep.dispose();
    step();
    check(!sources.length, "sound while arranging furniture");
    const [l, r] = await render([
      [.13, () => { u.mode = "inside"; step(); }],
      [.56, () => { feet.yaw = Math.PI; step(); }],
      [.98, () => { Object.assign(feet, { x: 0, z: 2.57, yaw: 0 }); step(); }],
      [1.34, () => { feet.z = -1.96; step(); }],
      [1.68, () => { u.time = .22; step(); }],
      [1.72, () => {
        check(sources.length === 1, "a warp or a turn made a footstep");
        u.time = .26;
        step();
        step();
        check(sources.length === 2, "spark missing or doubled");
      }],
      [1.97, () => { step(true); }],
      [2.08, () => { step(true); }],
      [2.36, () => { step(true); }],
      [2.68, () => {
        check(sources.length === 4, "chair or paper repeated in conversation");
        step();
        u.mode = "table";
        step();
      }],
      [2.85, () => { bus.gain.value = 0; u.mode = "inside"; step(); }],
      [3.07, () => {
        check(sources.length === 4, "sources created while muted");
        bus.gain.value = 1;
        step();
        check(sources[4].buffer === sources[0].buffer, "rebuilt the fire on reentry");
      }],
      [3.32, () => { step(true); }],
      [3.36, () => { a.dispose(); a.dispose(); }],
      [3.6, () => { step(); }],
    ]);
    const side = (from, to) => rms(r, from, to) / rms(l, from, to);
    const right = side(.33, .53), left = 1 / side(.78, .94), portrait = side(2.53, 2.66);
    const falloff = rms(l, 1.52, 1.67) / rms(l, 1.18, 1.32);
    let peak = 0;
    for (const channel of [l, r]) for (const v of channel) peak = Math.max(peak, Math.abs(v));
    const silence = Math.max(...[l, r].flatMap(c => [rms(c, 0, .12), rms(c, 2.77, 3.04), rms(c, 3.44, 3.94)]));
    const field = { hz, peak, silence, right, left, portrait, falloff };
    check(right > 2 && left > 2 && portrait > 1.6 && falloff > 1.45, JSON.stringify(field));
    check(silence < .000001 && peak > .017 && peak < .165, JSON.stringify(field));

    // Read the note with no host. Rapid page repeats are quiet. Once
    // settled, the next page must sound without a stray chair creak.
    const letter = room(hz, 1.17);
    letter.u.mode = "inside";
    letter.u.pageTurn = 0;
    letter.step();
    const turn = () => { letter.u.pageTurn++; letter.step(true); };
    await letter.render([
      [.1, turn], [.19, turn], [.31, turn],
      [.57, () => {
        check(letter.sources.length === 2, "missing letter or repeated page");
        turn();
      }],
      [.84, () => letter.step(true)],
      [1.04, () => {
        check(letter.sources.length === 3, "paper turn without a host");
        check(letter.sources.slice(1).every(s => s.buffer.duration > .36), "chair in empty house");
        letter.a.dispose();
      }],
    ]);

    // The same two heel contacts, first left then right. Subtract a pass
    // with the same camera motion but stationary feet to isolate the sole.
    async function pass(x, finish, rug, still) {
      const { a, u, feet, step, sources, render } = room(hz, .967);
      u.mode = "inside";
      u.plan.look[0] = finish;
      u.plan.look[2] = rug;
      Object.assign(feet, { x, z: .71, stride: .75 * Math.PI - .08 });
      step();
      const advance = (dz) => {
        feet.z -= dz;
        if (!still) feet.stride += dz * 5.16;
        step(false, dz / 1.744);
        step();
      };
      const channels = await render([
        [.14, () => advance(.041)],
        [.489, () => advance(.598)],
        [.83, () => a.dispose()],
      ]);
      check(sources.length === (still ? 1 : 3), "duplicate or missing contact");
      return channels;
    }
    async function contact(x, finish, rug, reference) {
      const data = await pass(x, finish, rug, false);
      const base = reference || await pass(x, finish, rug, true);
      const [l, r] = data.map((c, j) => c.map((v, i) => v - base[j][i]));
      const first = rms(l, .142, .341), second = rms(r, .492, .691);
      check(first > 1.13 * rms(r, .142, .341) && second > 1.13 * rms(l, .492, .691), "sole panning");
      check(rms(l, .83, .95) < 1e-6 && rms(r, .83, .95) < 1e-6, "step outlasted exit");
      return { first, second, edge: rms(l, .142, .341, true) / first };
    }
    const reference = await pass(0, 0, 0, true);
    const steps = [];
    for (let i = 0; i < 4; i++) steps.push(await contact(0, i, 0, reference));
    const wool = await contact(0, 3, 2, reference);
    const rightEdge = await contact(2.036, 3, 3);
    const leftEdge = await contact(-2.036, 3, 1);
    const [oak, slate, clay, marble] = steps;
    const row = { ...field, steps, wool, leftEdge, rightEdge };
    check(oak.edge < clay.edge && clay.edge < slate.edge && slate.edge < marble.edge, JSON.stringify(row));
    check(wool.edge < marble.edge * .3 && wool.first < marble.first * .86, JSON.stringify(row));
    check(Math.abs(rightEdge.first - wool.first) < .00001 && Math.abs(leftEdge.second - wool.second) < .00001,
      "missed the woven edge");
    check(Math.abs(rightEdge.second - marble.second) < .00001 && Math.abs(leftEdge.first - marble.first) < .00001,
      "muffled bare paving beside the rug");
    report.push(row);
  }
  return report;
}
desktop("hearth-audio", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log(JSON.stringify(await page.evaluate(listen)));
  check();
}, { source: true }).catch(e => {
  console.error(e);
  process.exitCode = 1;
});
