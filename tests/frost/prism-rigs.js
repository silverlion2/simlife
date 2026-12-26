"use strict";
// Offscreen CPU QA for the actual skin. Every point, including the
// unsupported arm, articulated toe and tip, is read *after* batching.
const desktop = require("./pc-fixture");
async function inspect({ quick }) {
  await Art.ready();
  const { abs, min, max, sin, cos, hypot } = Math;
  Art.configure(true);
  Art.detail = "fine";
  const { T } = Art,
    F = FrostFacets,
    P = FrostPrism,
    V = (...a) => new T.Vector3(...a);
  const point = V();
  const report = {
    poses: 0,
    vertices: 0,
    gear: 0,
    high: 0,
    ground: 100,
    threads: 100,
    boot: 0,
    hands: 0,
    swing: 0,
    shaft: 0,
    active: 0,
    peak: 0,
    cues: 0,
    tips: [],
    top: 0,
    miss: 0,
  };
  const check = (q, m) => {
    if (!q) throw Error(m + " " + JSON.stringify(report));
  };
  const copy = (x) => Array.from(x);
  for (const level of quick ? [0] : [0, 1, 2]) {
    const g = { rank: level + 1, enemies: [], h: { x: 1.4, z: 2.24 }, emit() {} };
    const p = (g.prism = P.begin(g)),
      e = p.owner;
    const actor = Art.contours.actor(() => Art.backlight.create(level));
    const rig = actor.userData,
      kit = rig.backlight;
    const surf = rig.hitSurface,
      { geom } = surf;
    const pos = geom.attributes.position.array;
    const cloth = actor.getObjectByName("藏灯礼袍");
    const hem = cloth.geometry.attributes.position.array;
    report.gear = max(report.gear, geom.index.count / 3);
    check(kit.vanes.length === 15 && rig.plates.size === 3, "broken fitting count");
    for (const m of Object.values(geom.attributes)) check(m.array.every(Number.isFinite), "malformed skin");
    let at = "";
    function sample(dt = 1 / 60, fallen = false) {
      p.age += dt;
      const before = JSON.stringify([p, g.h]);
      if (fallen) rig.pose(e, p.age);
      else rig.pose(e, p.age, g);
      report.poses++;
      report.vertices += pos.length / 3;
      check(JSON.stringify([p, g.h]) === before, "pose mutates simulation");
      let bottom = 10,
        top = 0;
      for (let i = 1; i < pos.length; i += 3) {
        bottom = min(bottom, pos[i]);
        top = max(top, pos[i]);
      }
      report.high = max(top, report.high);
      if (bottom < report.ground) {
        report.ground = bottom;
        let at0 = 0;
        for (let i = 1; i < pos.length; i += 3) if (bottom === pos[i]) at0 = i;
        report.lowPart =
          surf.parts.find((a) => a.offset <= at0 && at0 < a.offset + a.p.length)?.joint.name + "/" + at;
      }
      for (let j = 1; j < hem.length; j += 3) report.threads = min(report.threads, hem[j]);
      check(Number.isFinite(bottom + top + report.threads), "nonfinite " + at);
      if (report.poses % 22 === 1) {
        check(
          pos.every(Number.isFinite) &&
            geom.attributes.normal.array.every(Number.isFinite) &&
            hem.every(Number.isFinite),
          "nonfinite vectors",
        );
        const old = pos.slice(),
          cloth = hem.slice();
        surf.repose();
        check(
          pos.every((v, i) => abs(v - old[i]) < 1e-6) && hem.every((v, i) => abs(v - cloth[i]) < 1e-6),
          "F3 changed pose",
        );
        check(rig.covering({ part: surf.parts[0], match: 0 }, {}).elastic >= 0, "contact material");
      }
      for (const a of kit.legs) {
        const d = a.foot.position.distanceTo(a.sole.target);
        if (d > report.boot) {
          report.boot = d;
          report.bootAt = at;
        }
      }
      for (const { hand, d } of kit.arms) {
        const hit = point
          .set(0, -d * 0.153, 0)
          .applyQuaternion(kit.handle.quaternion)
          .add(kit.handle.position);
        const error = hit.distanceTo(hand.position);
        if (error > report.hands) {
          report.hands = error;
          report.handAt = at;
        }
      }
      const a = p.host;
      if (a && a.t >= a.wind && P.progress(a) < 1) {
        const u = P.progress(a),
          blade = F.edge(a.shape, u);
        const tip = kit.tip.getWorldPosition(point);
        if (a.shape.form === "fan") {
          const world = F.polar(blade, blade.angle, blade.reach);
          const error = F.distance(world, tip);
          if (error > report.swing) {
            report.swing = error;
            report.swingAt = at;
          }
          check(F.gap(a.shape, tip) < F.foot, "tip misses fan " + at);
          report.active++;
        } else if (a.i === 1 && u > 0.67) {
          const world = F.polar(a.shape, a.shape.angle, a.shape.reach);
          report.shaft = max(F.distance(world, tip), report.shaft);
        }
      }
    }
    // Both leading shoulders, including full wind-down. All actions
    // come from P.ai rather than a parallel list of visual prototypes.
    for (const [i, index] of [
      [0, 0],
      [0, 5],
      [1, 1],
      [2, 2],
      [3, 3],
    ]) {
      e.x = 0.526;
      e.z = -1.57;
      e.turn = (index + 6 - 2 * level) % 6;
      e.cool = e.stun = e.opening = 0;
      const direction = -2.975 + 0.651 * index + level;
      e.angle = direction;
      Object.assign(g.h, F.polar(e, direction, i === 3 ? 7.8 : 2.13));
      p.host = p.previous = null;
      P.ai(g, e, 0, g.h);
      const a = p.host;
      check(a?.i === i, "encounter mismatch " + [i, level, e.turn, a?.i]);
      const count = quick ? 33 : 89;
      for (let j = 0; j <= count; j++) {
        a.t = (a.wind * j) / count;
        at = [level, i, index, "wind", j].join("/");
        sample(a.wind / count);
      }
      for (let j = 0; j <= count; j++) {
        a.t = a.wind + (a.duration * j) / count;
        at = [level, i, index, "live", j].join("/");
        sample(a.duration / count);
      }
      report.tips.push([
        level,
        i,
        index,
        ...kit.tip
          .getWorldPosition(point)
          .toArray()
          .map((v) => +v.toFixed(3)),
      ]);
      a.contact = true;
      P.ai(g, e, 0.002, g.h);
      check(!p.host && p.previous?.a === a, "missing recovery");
      for (let j = 0; j <= count / 2; j++) {
        at = [level, i, index, "rest", j].join("/");
        sample(0.69 / (count * 0.5));
      }
    }
    // Full sprint, abrupt turn, parry, return from a break and collapse.
    for (let j = 0; j < 125; j++) {
      const a = j * 0.031;
      e.x = sin(a) * 2.1;
      e.z = cos(a) * 2.1;
      e.angle = a - 0.643;
      e.walk += 0.141;
      at = "turn" + j;
      sample();
    }
    for (let j = 0; j < 83; j++) {
      e.turned = true;
      e.opening = max(0, 1.25 - j / 60);
      e.dents = min(3, Math.floor(j / 18));
      e.firstBreak = 1;
      e.reaction = {
        span: 0.351,
        life: 0.351 - (j % 21) / 60,
        hit: {
          force: 3.34,
          forward: -1,
          yaw: j > 18 ? 0.724 : -0.69,
          side: j > 38 ? -0.623 : 0.786,
          school: j % 4,
          part: 1,
        },
      };
      at = "impact" + j;
      sample();
      if (e.dents === 3)
        check(
          [...rig.plates.values()].every((v) => !v.node.visible),
          "lost pin still visible",
        );
    }
    for (const lamp of p.stations) {
      lamp.used = true;
      lamp.time = p.age;
      for (let j = 0; j < 25; j++) {
        at = "open" + lamp.index;
        sample(1 / 40);
      }
    }
    check(
      kit.vanes.every(({ vane }) => !vane.visible),
      "unused mirror",
    );
    for (let j = 0; j < 95; j++) {
      e.fall = (j + 0.1) / 95;
      at = "fall" + j;
      sample(0, true);
    }
    let released = 0;
    for (const item of [geom, cloth.geometry, cloth.material.map, cloth.material])
      item.addEventListener("dispose", () => released++);
    Art.release(actor);
    check(released === 4, "material leak");
  }
  const camera = new T.PerspectiveCamera();
  camera.updateMatrixWorld();
  const h = { x: 0, z: 0 },
    mark = { x: 4, z: 0 };
  for (const event of [
    "capture",
    "wind",
    "lock",
    "sweep",
    "return",
    "strike",
    "unfold",
    "retrace",
    "supply",
    "anchor",
  ]) {
    const positive = event === "anchor" || event === "return";
    const a = {
      mark,
      start: mark,
      shape: F.line(mark, 0.41, 5, 0.36),
      sample: 1,
      i: 3,
      damage: 34,
      lit: positive ? 1 : -1,
      duration: 0.351,
    };
    const ctx = new OfflineAudioContext(2, 52111, 44100),
      bus = ctx.createGain();
    bus.connect(ctx.destination);
    FrostMirrorAudio.play(
      ctx,
      bus,
      event === "supply" ? { event } : { event: event === "anchor" ? "lock" : event, a },
      h,
      camera,
    );
    const sound = await ctx.startRendering();
    const peaks = [0, 1].map((i) => sound.getChannelData(i).reduce((n, v) => max(n, abs(v)), 0));
    check(
      (event === "supply" ? abs(peaks[1] - peaks[0]) < 0.001 : peaks[1] > peaks[0]) &&
        peaks[0] > 0.001 &&
        peaks[1] < 0.893,
      "spatial " + event + peaks,
    );
    check(
      sound
        .getChannelData(1)
        .slice(-1200)
        .every((v) => v === 0),
      "unbounded tail",
    );
    report.peak = max(report.peak, peaks[1]);
    report.cues++;
  }
  return report;
}
desktop(
  "prism-rigs",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const page = await open();
    const r = await page.evaluate(inspect, { quick: process.argv.includes("--quick") });
    console.log(r);
    if (
      !(
        r.ground >= -0.001 &&
        r.threads > 0.024 &&
        r.boot < 0.001 &&
        r.hands < 0.001 &&
        r.swing < 0.001 &&
        r.shaft < 0.001 &&
        r.active > 81
      )
    )
      throw Error("clearance, grips or cut");
    check();
    console.log("PASS articulated keeper, point, planted boots, cloth, plate mounts, optics and cues");
  },
  { rig: true, timeout: 240000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
