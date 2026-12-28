"use strict";
// Render real stereo buffers in Chromium without opening an audio device.
const desktop = require("./pc-fixture");
async function exercise() {
  const checks = [
    ["raidArrive", { plunder: 2 }],
    ["raidBeach"],
    ["raidDeck"],
    ["raidBrace"],
    ["raidVolley"],
    ...["thrust", "bolt", "smash", "rush"].map((action) => ["raidWind", { plunderState: { action } }]),
    ["raidLoose"],
    ["raidLoose", { rays: [{}] }],
    ["raidThrow"],
    ["raidThrow", { heavy: true }],
    ["raidClash", { kind: "rush", solid: true }],
    ["raidClash", { to: "wall", wall: { material: "wood" } }],
    ["raidGate", { n: 6 }],
    ["raidGate", { n: 24 }],
    ["raidMend"],
    ["raidTie"],
    ["raidLift"],
    ["raidOpen"],
    ["raidSnap", { fast: true }],
    ["raidSnap", { fast: false }],
  ];
  const hero = { x: 0, z: -7 };
  const camera = new THREE.PerspectiveCamera(46, 1.6, 0.12, 144);
  const rows = [];
  const ok = (b, msg) => {
    if (!b) throw Error(msg);
  };
  async function render(rate, events, mute = false) {
    const a = new OfflineAudioContext(2, Math.ceil(rate * 1.15), rate),
      out = a.createGain();
    out.gain.value = mute ? 0 : 1;
    out.connect(a.destination);
    for (const [type, args] of events)
      FrostRaidAudio.play(a, out, type, { x: 5, z: -7, ...args }, hero, camera);
    const b = await a.startRendering();
    return [0, 1].map((k) => {
      const s = b.getChannelData(k);
      let peak = 0,
        rms = 0;
      for (const v of s) {
        peak = Math.max(peak, Math.abs(v));
        rms += v * v;
      }
      ok(
        s.subarray(-720).every((v) => !v),
        "unfinished effect"
      );
      return { peak, rms: Math.sqrt(rms / s.length) };
    });
  }
  for (const rate of [44100, 48000])
    for (const side of [1, -1]) {
      camera.position.set(hero.x, 4, hero.z + side * 12);
      camera.lookAt(hero.x, 0, hero.z);
      camera.updateMatrixWorld();
      let max = 0,
        min = 1;
      for (const cue of checks) {
        const stereo = await render(rate, [cue]);
        const top = stereo[side > 0 ? 1 : 0],
          far = stereo[side > 0 ? 0 : 1];
        ok(top.peak > 0.006 && top.peak < 0.89, cue[0] + " peak " + top.peak);
        ok(top.rms > 2 * far.rms, cue[0] + " pan " + JSON.stringify(stereo));
        max = Math.max(max, top.peak);
        min = Math.min(min, top.peak);
      }
      const clash = await render(rate, [
        ["raidSnap", { fast: true }],
        ["raidOpen"],
        ["raidVolley"],
        ["raidThrow"],
      ]);
      ok(
        clash.every((v) => v.peak < 0.99),
        "coincident effects clipping"
      );
      const silent = await render(rate, checks, true);
      ok(
        silent.every((v) => !v.peak),
        "mute"
      );
      const infantry = await render(rate, [["raidArrive", { plunder: 0 }]]);
      ok(
        infantry.every((v) => !v.peak),
        "axle on foot"
      );
      rows.push({ rate, side, max, min, cues: checks.length });
    }
  return rows;
}
desktop(
  "raid-sound",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    for (const row of await p.evaluate(exercise)) console.log(JSON.stringify(row));
    check();
  },
  { rig: true, timeout: 123000 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
