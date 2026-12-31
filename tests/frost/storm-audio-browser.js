"use strict";
// Render through the desktop compressor. The listener dodges after the
// gold cue, then orbits the same point without moving the thunderbolt.
const desktop = require("./pc-fixture");
async function thunder() {
  const report = [];
  for (const hz of [44100, 48000]) {
    const ctx = new OfflineAudioContext(2, hz * 8, hz);
    const bus = FrostMusic.create(ctx);
    const mixer = FrostStormAudio.create(ctx, bus.effects);
    const g = {
      h: { x: 0, z: 55 },
      s: { sound: true },
      range: { time: 0, sun: 0.5, anger: true, spoor: { storm: {} } },
    };
    const camera = { matrixWorld: { elements: [1, 0, 0] } };
    const at = { x: 0, z: 55, rank: 2 };
    const play = (type, fields = {}) => mixer.play(type, { ...at, ...fields }, g, camera);
    const step = (paused = false) => mixer.step(g, camera, paused);
    const starts = [];
    const cue = (type, fields) => {
      if (!play(type, fields) || play(type, fields)) throw Error("Missing or doubled " + type);
      starts.push(ctx.currentTime);
    };
    const beds = FrostSoundscape.create(ctx, bus.effects);
    const run = [
      [
        0.14,
        () => {
          g.h.x = 4;
          step();
        },
      ],
      [
        0.52,
        () => {
          camera.matrixWorld.elements[0] = -1;
          step();
        },
      ],
      [1.24, () => cue("skyfall", { linked: true })],
      [2.62, () => cue("skyfall", { ring: true })],
      [2.78, () => step()],
      [2.91, () => step()],
      [3.46, () => cue("skyfall")],
      [4.43, () => cue("skyLock")],
      [4.58, () => step(true)],
      [4.76, () => step()],
      [
        4.96,
        () => {
          g.s.sound = false;
          if (play("skyfall")) throw Error("Audible while muted");
        },
      ],
      [
        5.26,
        () => {
          g.s.sound = true;
          cue("skyLock");
        },
      ],
      [5.39, () => mixer.hush()],
      [
        5.83,
        () => {
          g.h.x = 0;
          beds(g, { camera }, false);
          cue("skyfall", { linked: true, rank: 3 });
          bus.impact({ material: "plate", force: 0.76, angle: 0 });
          bus.strike(7);
        },
      ],
      [6.74, () => beds(g, { camera }, true, true)],
    ];
    cue("skyLock");
    const stops = run.map(([t]) => ctx.suspend(t));
    const rendering = ctx.startRendering();
    for (let i = 0; i < stops.length; i++) {
      await stops[i];
      run[i][1]();
      await ctx.resume();
    }
    const buffer = await rendering;
    const l = buffer.getChannelData(0),
      r = buffer.getChannelData(1);
    let peak = 0,
      edge = 0;
    for (const channel of [l, r])
      for (let i = 1; i < channel.length; i++) {
        peak = Math.max(peak, Math.abs(channel[i]));
        edge = Math.max(edge, Math.abs(channel[i] - channel[i - 1]));
      }
    function rms(data, a, b, delta = false) {
      let sum = 0,
        n = 0;
      for (let i = Math.round(a * hz); i < Math.round(b * hz); i++) {
        const v = delta ? data[i] - data[i - 1] : data[i];
        sum += v * v;
        n++;
      }
      return Math.sqrt(sum / n);
    }
    const side = (a, b) => rms(r, a, b) / rms(l, a, b);
    const left = 1 / side(0.265, 0.44),
      right = side(0.71, 0.93);
    const before = side(2.69, 2.75),
      after = side(2.98, 3.02);
    // Compare high-frequency transients in the two metal windows with
    // the same impact missing its guardian.
    const echoes = [0.17, 0.334].map(
      (t) =>
        rms(r, starts[1] + t, starts[1] + t + 0.046, true) /
        rms(r, starts[3] + t, starts[3] + t + 0.046, true)
    );
    const quiet = Math.max(
      ...[
        [1.13, 1.21],
        [4.72, 5.21],
        [5.47, 5.8],
        [7.16, 7.98],
      ].flatMap(([a, b]) => [rms(l, a, b), rms(r, a, b)])
    );
    const bolt = rms(r, 1.25, 1.31),
      mix = rms(l, 5.84, 6.12);
    const row = { hz, peak, edge, left, right, before, after, echoes, quiet, bolt, mix };
    if (
      !(
        peak > 0.08 &&
        peak < 0.82 &&
        edge < 0.48 &&
        left > 1.8 &&
        right > 1.8 &&
        before > 1.8 &&
        after < 1.55 &&
        after > 1 &&
        echoes.every((x) => x > 2) &&
        quiet < 0.00002 &&
        bolt > 0.025 &&
        mix > 0.012
      )
    )
      throw Error("Storm effects " + JSON.stringify(row));
    report.push(row);
  }
  return report;
}
desktop(
  "storm-audio",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.log(JSON.stringify(await page.evaluate(thunder)));
    check();
  },
  { rig: true, timeout: 60000 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
