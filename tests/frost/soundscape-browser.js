"use strict";
// Measure the actual Web Audio stream (including 12 and 16 kHz resampling).
// Orbiting reverses bank direction, the map fades it and recall removes it.
const desktop = require("./pc-fixture");
async function river() {
  const A = FrostSoundscape;
  const sr = 48000,
    seconds = 14,
    ctx = new OfflineAudioContext(2, sr * seconds, sr);
  const score = FrostMusic.create(ctx);
  const play = A.create(ctx, score.effects);
  const g = new Frost.World(Frost.initial(0));
  if (!g.roam()) throw Error("Missing shore");
  g.s.sound = true;
  const { x, z } = FrostReach.point(FrostReach.channel(1, 22) - 7, 22);
  Object.assign(g.h, { x, z });
  g.s.range.tent = { x: x + 1, z, angle: 0 };
  const v = { camera: { matrixWorld: { elements: [1, 0, 0] } } };
  const stops = [
    [
      1,
      () => {
        v.camera.matrixWorld.elements[0] = -1;
        play(g, v, false);
      },
    ],
    [2, () => play(g, v, true)],
    [
      3,
      () => {
        g.range.scout = { x: 0, z: 5, speed: 16, y: 27, bank: 0 };
        v.rangeScout = { userData: { brush: 0.82 } };
        play(g, v, false);
      },
    ],
    [
      4,
      () => {
        v.rangeScout.userData.brush = 0;
        play(g, v, false);
      },
    ],
    [5, () => play(g, v, false, true)],
    // A dry and a rainy pass at the same inland point. Keep bank, fire and
    // wing silent here so the peak front and cover can be measured alone.
    [
      6,
      () => {
        g.range.scout = null;
        g.range.sun = 0;
        g.s.range.tent = null;
        Object.assign(g.h, { x: 0, z: 55 });
        v.camera.matrixWorld.elements[0] = 1;
        play(g, v, false);
      },
    ],
    [
      7,
      () => {
        g.range.sun = 0.5;
        play(g, v, false);
      },
    ],
    [
      8,
      () => {
        v.camera.matrixWorld.elements[0] = -1;
        play(g, v, false);
      },
    ],
    [
      9,
      () => {
        g.range.anger = true;
        play(g, v, false);
      },
    ],
    [
      10,
      () => {
        g.range.anger = false;
        // Tent preview has the same canvas cover but no lit campfire.
        g.range.pitch = { x: 0, z: 55, angle: 0 };
        play(g, v, false);
      },
    ],
    [11, () => play(g, v, true)],
    [
      12,
      () => {
        g.range.pitch = null;
        play(g, v, false);
      },
    ],
    [
      13,
      () => {
        g.s.sound = false;
        play(g, v, false);
      },
    ],
  ];
  play(g, v, false);
  const waits = stops.map(([when]) => ctx.suspend(when));
  const done = ctx.startRendering();
  for (let i = 0; i < stops.length; i++) {
    await waits[i];
    stops[i][1]();
    await ctx.resume();
  }
  const result = await done;
  let peak = 0,
    edge = 0;
  const taps = new Float64Array(seconds);
  const measures = [0, 1].map((ch) => {
    const pcm = result.getChannelData(ch);
    for (let i = 1; i < pcm.length; i++) {
      peak = Math.max(peak, Math.abs(pcm[i]));
      edge = Math.max(edge, Math.abs(pcm[i] - pcm[i - 1]));
    }
    return Array.from({ length: seconds }, (_, n) => {
      let e = 0;
      const t0 = ((n + 0.64) * sr) | 0,
        t1 = ((n + 0.96) * sr) | 0;
      for (let i = t0; i < t1; i++) {
        e += pcm[i] ** 2;
        // First differences measure bright, fast patter above the air bed.
        taps[n] += (pcm[i] - pcm[i - 1]) ** 2;
      }
      return Math.sqrt(e / (t1 - t0));
    });
  });
  const [l, r] = measures;
  const energy = (n) => Math.hypot(l[n], r[n]);
  const brightness = Math.sqrt(taps[7] / taps[6]);
  if (
    !(
      peak > 0.032 &&
      peak < 0.6 &&
      edge < 0.28 &&
      r[0] > l[0] * 1.42 &&
      l[1] > r[1] * 1.42 &&
      Math.max(l[2], r[2], l[5], r[5]) < 0.00002 &&
      l[3] > l[4] * 1.22 &&
      r[3] > r[4] * 1.22 &&
      energy(7) > energy(6) * 1.4 &&
      brightness > 2 &&
      l[7] > r[7] * 1.3 &&
      r[8] > l[8] * 1.3 &&
      energy(9) < energy(8) * 0.65 &&
      energy(10) < energy(8) * 0.65 &&
      r[12] > l[12] * 1.3 &&
      Math.max(l[11], r[11], l[13], r[13]) < 0.00002
    )
  )
    throw Error("Outdoor mix " + JSON.stringify({ peak, edge, brightness, measures }));
  return { peak, edge, brightness, measures };
}
desktop(
  "soundscape",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    console.log(JSON.stringify(await p.evaluate(river)));
    check();
  },
  { rig: true, timeout: 60000 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
