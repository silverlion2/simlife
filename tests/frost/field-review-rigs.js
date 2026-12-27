"use strict";
// Real mainland waves. No forced hits, removed opponents, edited equipment
// or simulated victories. Exercise the same rig, fall and F3 paths as play.
const desktop = require("./pc-fixture");
const expedition = require("./lightkeeper");

async function inspect({ save, zone, follow, frames }) {
  await Art.ready();
  const $ = (id) => document.getElementById(id);
  const F = Frost,
    R = FrostRewind;
  localStorage.setItem("frost.quality", "fine");
  for (const id of ["loading", "hud", "entryHaven"]) $(id).hidden = true;
  const check = (value, why) => {
    if (!value) throw Error(zone + " / " + g.wave + " / " + report.frames + " / " + why);
  };
  const report = {
    zone,
    follow,
    frames: 0,
    cuts: 0,
    marks: 0,
    solos: 0,
    shown: 0,
    retired: 0,
    released: 0,
    flights: 0,
    peak: 0,
  };
  function world(callback) {
    let seed = 3;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const state = F.load(JSON.stringify(save), save.time);
    return new F.World(state, callback, random);
  }
  let v;
  const g = world((type, data) => v?.event(type, data)),
    twin = world(() => {});
  for (const w of [g, twin]) check(w.enter(zone, 1, -1, follow), "enter");
  v = new FrostView(g, $("world"), $("effects"));
  v.pc = FrostPC.fresh();
  while (v.garrison?.pending) v.garrison.prepare();
  const parked = new Set(),
    flight = new Map();
  let take;
  function snapshot(w) {
    const { h, summary, enemies, shots, wave, result, time, s } = w;
    return JSON.stringify([
      time,
      wave,
      h.x,
      h.z,
      h.hp,
      h.mana,
      h.angle,
      h.pots,
      shots.length,
      result,
      summary,
      enemies.map((e) => [e.x, e.z, e.hp, e.stun, e.walk, e.swing]),
      s.level,
      s.xp,
      s.gold,
    ]);
  }
  async function study(t, model) {
    const original = JSON.stringify(g.s),
      before = snapshot(g),
      living = Array.from(v.units);
    check(!model.parent && !model.visible, "visible after the fall");
    const data = model.userData.hitSurface;
    const geom = data?.geom ?? model.getObjectByProperty("isMesh", true)?.geometry;
    check(geom, "fallen mesh");
    geom.addEventListener("dispose", () => {
      report.released++;
    });
    report.retired++;
    const unit = t.enemies.find(([, m]) => m === model)[0];
    check(!g.enemies.includes(unit) && !v.units.has(unit), "retired opponent still active");
    FrostStill.start(v);
    const { review: r } = v.frozen;
    check(r?.tape === t && $("reviewHead").textContent.includes("秘境回看"), "no timeline");
    const mark = r.marks.find((m) => m.hit.subject === unit) ?? r.marks.at(-1);
    if (mark) {
      mark.tag.click();
      FrostStill.act(v, "focus");
      check(r.focus === mark && Number.isFinite(v.frozen.radius), "contact close-up");
      if (!report.marks) {
        FrostStill.draw(v);
        await window.captureImpact();
      }
      report.marks++;
      const p = v.frozen;
      if (mark.hit.subject === unit && model.visible) {
        const pose = () => [p.x, p.y, p.z, p.yaw, p.pitch, p.radius, p.panX, p.panY, p.roll].join("/");
        const prior = pose(),
          title = $("stillTitle").textContent,
          origin = p.all[p.index];
        FrostStill.act(v, "solo");
        check(p.solo && p.all[p.index] === unit, "lost subject during solo");
        if (!report.solos && !zone) {
          FrostStill.draw(v);
          await window.captureSolo();
        }
        check(
          Math.abs(p.x - model.position.x) < 0.001 && Math.abs(p.z - model.position.z) < 0.001,
          "wrong solo position",
        );
        FrostStill.act(v, "solo");
        check(!p.solo && p.all[p.index] === origin && r.focus === mark, "lost contact focus");
        check(pose() === prior && title === $("stillTitle").textContent, "did not restore close-up");
        FrostStill.act(v, "solo");
        FrostStill.act(v, "latest");
        check(!model.visible && !p.all.includes(unit) && !p.solo, "empty solo camera");
        report.solos++;
      }
    }
    const slot = t.tracks.findIndex((x) => x.root === model);
    const first = t.clips.findIndex((c) => !c.rigs[slot].absent && c.rigs[slot].pose[10]);
    if (first >= 0) {
      const frame = R.seek(v, r, first);
      const q = frame.rigs[slot].pose;
      check(
        model.visible && model.parent === v.scene && Math.abs(model.position.x - q[0]) < 1e-5,
        "missing opponent",
      );
      check(!v.units.has(unit), "review revived a combatant");
      report.shown++;
    }
    for (let i = 0; i < t.clips.length; i += 17) R.seek(v, r, i);
    // Check both Esc from a past frame and End followed by Esc.
    FrostStill.act(v, "first");
    if (report.retired % 2 === 0) FrostStill.act(v, "latest");
    FrostStill.stop(v);
    check(!v.frozen && !model.parent && !model.visible, "ghost after review");
    check(living.length === v.units.size && living.every(([e, a]) => v.units.get(e) === a), "roster changed");
    check(original === JSON.stringify(g.s) && before === snapshot(g), "rewind changed simulation");
  }
  async function validate(t) {
    if (take !== t) {
      check(report.released === report.retired, "leaked previous wave");
      take = t;
      report.cuts++;
    }
    const count = t.clips.length + t.lead.length;
    check(t.bytes >= 0 && t.bytes <= R.byteLimit && count <= R.frames, "budget");
    check(v.units.size + t.fallen.size === t.enemies.length, "roster gap");
    report.peak = Math.max(report.peak, t.bytes);
    const frame = t.lead.at(-1) ?? t.clips.at(-1);
    const meshes = new Set();
    for (const { o } of v.fx)
      if (o.userData.ballistic)
        o.traverseVisible((child) => {
          if (child.geometry) meshes.add(child.geometry);
        });
    for (const part of frame.effects.entries) {
      const geom = part.source.geometry;
      if (!meshes.has(geom)) continue;
      check(!part.arrays.length, "repeated rigid mesh");
      const pos = geom.attributes.position.array;
      if (!flight.has(geom)) flight.set(geom, pos.slice());
      else {
        const start = flight.get(geom);
        check(
          pos.every((p, i) => p === start[i]),
          "loose vertices changed",
        );
        report.flights++;
      }
    }
    if (R.available(v))
      for (const o of t.parked)
        if (!parked.has(o)) {
          parked.add(o);
          await study(t, o);
        }
  }
  function advance(w, n) {
    const h = w.h;
    const target = w.kindling && FrostKindling.aim(w.kindling);
    if (!(n % 3)) {
      if (target && F.distance(h, target) > 0.47) w.direction(target.x - h.x, target.z - h.z);
      else w.direction(0, 0);
    }
    if (!(n % 7) && w.enemies.length) {
      if (h.hp < 0.48 * w.attributes.hp && h.pots) w.use(5);
      if (w.nearest(h, 4.2)) w.use(1);
      w.use(3);
      w.use(2);
    }
    if (!target || w.nearest(h, 2.3)) w.use(0);
    w.step(0.025);
    w.advance(w.s.time + 25);
  }
  for (let i = 0; i < frames && !g.result; i++) {
    if (i === 4) check(FrostPC.setting(v.pc, "review", 1), "opt-in");
    advance(g, i);
    advance(twin, i);
    v.draw(0.025, true);
    report.frames++;
    check(snapshot(g) === snapshot(twin), "different outcome without review");
    if (i < 4) check(!v.rewind && !v.rewindImpact && !R.available(v), "default captured frames");
    else await validate(v.rewind);
  }
  check(report.marks > 0 && report.shown > 0, "no falls to check");
  if (!zone)
    check(report.cuts > 1 && report.flights > 0 && report.solos > 0, "no second wave, flight or solo");
  check(FrostPC.setting(v.pc, "review", 0), "turn off");
  R.forget(v);
  v.draw(0.025, true);
  check(!v.rewind && !R.available(v) && !v.rewindImpact && !v.rewindBeasts, "forgot disabled option");
  check(report.released === report.retired, "leaked the last wave");
  check(v.gl.getContext().getError() === 0, "graphics error");
  return report;
}
desktop(
  "field-review",
  async ({ open, context, check, shot }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    for (const zone of [0, 1, 2]) {
      const save = expedition.route({ last: zone - 1 }).g.s;
      const page = await open();
      await page.exposeFunction("captureImpact", () => shot(page, "impact-" + zone));
      await page.exposeFunction("captureSolo", () => shot(page, "solo-" + zone));
      try {
        console.log(
          "Mainland F3",
          await page.evaluate(inspect, { save, zone, follow: zone !== 1, frames: zone ? 260 : 326 }),
        );
        check();
      } finally {
        await page.close();
      }
    }
  },
  { width: 960, height: 600, timeout: 300000 },
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
