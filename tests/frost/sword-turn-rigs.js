"use strict";
// Run the opening fight twice with the starting sword. Check the actual
// steel on a manual armour break, an automatic return cut and F3 seeks.
const desktop = require("./pc-fixture");

async function inspect(auto) {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE;
  const scene = new T.Scene();
  scene.fog = new T.Fog(0, 9.82, 39.85);
  const save = Frost.initial(0);
  const game = new Frost.World(save, event, Art.random(8));
  let view, mark, held, brace, damage, snapshot;
  function check(ok, reason, value = "") {
    if (!ok) throw Error([game.time, reason, value].join(" / "));
  }
  function event(type, p) {
    if (!view) return;
    view.event(type, p);
    const cut = game.art?.cut;
    if (
      type !== "contact" || p.defender || p.source !== "blade" || p.lethal || p.block ||
      cut?.id !== 0 || cut.bite?.point !== p.point
    ) return;
    const target = game.enemies.find((e) => e.x === p.x && e.z === p.z);
    if (auto && (cut.combo !== 1 || target?.kind !== 2)) return;
    if (!auto && (!p.broken || !p.gap)) return;
    const spot = FrostFX.contact.measured(p.point);
    check(spot, "missing surface spark");
    if (!auto) {
      const actor = view.units.get(target);
      const pick = FrostFX.surface.edges.get(spot);
      if (pick?.part?.site?.joint !== "elbow") return;
      check(pick === actor.userData.hitSurface.spot, "missing arm anchor");
      check(actor.userData.contactMarks.get(p.point)?.point === spot, "wrong recoil surface");
      check(spot.garment === "右前臂" && spot.material === "plate", "wrong arm or finish", spot.garment);
      brace = pick;
      damage = p.n;
    }
    mark = new T.Vector3(spot.x, spot.y, spot.z);
  }
  check(game.enter(0, 1), "entry");
  view = Object.assign(Object.create(FrostView.prototype), {
    game, scene, w: 1536, h: 864, t: 0, elapsed: 0, hold: 0, freeAt: 0, carry: 0, impactId: 0,
    software: false, quality: "fine", feedback: 1, pc: { ...FrostPC.fresh(), review: !auto },
    aftermath: 0, gl: { shadowMap: {} },
    units: new Map(), items: new Map(), fx: [], text: [],
    ring: new T.Mesh(new T.RingGeometry(0.82, 0.86), new T.MeshBasicMaterial()),
    camera: new T.PerspectiveCamera(49.5, 16 / 9, 0.093, 184),
    focus: { x: game.h.x, z: game.h.z }, lens3: { zoom: 1.55 },
    chase: { ...FrostChase.state(), trim: { update() {} }, sky: { userData: { advance() {} } } },
    light: new T.PointLight(0xffffff, 3.6, 4), frostTint: new T.Color(),
    treads: { update() {}, contact() {}, strike() {} },
    cameraStep(dt) { FrostPursuit.step(this, dt); },
  });
  view.hero = view.forgeKnight(save.equip);
  scene.add(view.hero, view.ring, view.light);
  const { hilt, hitSurface } = view.hero.userData;
  const ids = hitSurface.geom.index.array;
  const blade = hitSurface.parts.filter((part) => part.joint === hilt);
  function distance(point) {
    const tri = new T.Triangle(), nearest = new T.Vector3();
    const local = hilt.worldToLocal(point.clone());
    let gap = Infinity;
    for (const part of blade) {
      const at = (corner, i) => corner.fromArray(part.p, 3 * ids[i] - part.offset);
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        at(tri.a, i);
        at(tri.b, i + 1);
        at(tri.c, i + 2);
        // The guard and pommel share the joint, but cannot cut.
        if (Math.max(tri.a.y, tri.b.y, tri.c.y) < 0.43) continue;
        tri.closestPointToPoint(local, nearest).applyMatrix4(hilt.matrixWorld);
        gap = Math.min(gap, point.distanceTo(nearest));
      }
    }
    return { gap, station: local.y };
  }
  function step(seconds) {
    if (auto) FrostAutoBattle.step(game);
    else {
      if (game.h.hp < game.attributes.hp * 0.47 && game.h.pots) game.use(5);
      if (game.enemies.length) game.use(0);
    }
    const dt = seconds * FrostSchool.tempo(game);
    game.step(dt);
    FrostRhythm.tick(game, seconds, dt);
    return dt;
  }
  function pose(dt) {
    view.draw(dt, true);
    view.hero.updateMatrixWorld(true);
    for (const actor of view.units.values()) actor.updateMatrixWorld(true);
    view.text.length = 0;
  }
  pose(0);
  game.direction(0, 0);
  if (auto) check(FrostAutoBattle.start(game), "auto battle");
  const period = 1 / 40;
  const grip = new T.Vector3(), prior = new T.Vector3(), turn = new T.Quaternion(), last = new T.Quaternion();
  const report = { contacts: 0, holds: 0, gap: 0, grip: 0, angle: 0, replay: 0 };
  function review() {
    const tape = FrostRewind;
    const state = () => JSON.stringify([game.time, save, game.h.hp, game.tally, game.enemies.map((e) => e.hp)]);
    const before = state(), ui = tape.open(view);
    check(ui, "no tape");
    const i = ui.tape.clips.findIndex((c) => Math.abs(c.time - snapshot.time) < 1e-6);
    check(i > 0 && i < ui.tape.clips.length - 1, "missing arm strike on tape", i);
    const hit = ui.tape.clips[i].hit;
    check(hit && hit.value === damage && hit.garment === "右前臂" && hit.material === "plate",
      "wrong arm record");
    check(snapshot.mark.distanceTo(hit) < 1e-6, "recorded spark moved");
    view.frozen = {};
    for (const frame of [i - 1, i, i + 1, i, 0, i]) {
      tape.seek(view, ui, frame);
      if (frame !== i) continue;
      const point = brace.joint.localToWorld(brace.local.clone());
      const drift = point.distanceTo(snapshot.mark);
      check(drift < 1e-5 && Math.abs(distance(point).gap - snapshot.gap) < 1e-5,
        "arm contact moved on replay", drift);
      report.replay = Math.max(report.replay, drift);
    }
    tape.close(view, ui);
    view.frozen = null;
    check(before === state(), "review changed combat");
    tape.forget(view);
  }
  for (let frame = 0; frame < 900 && !game.result; frame++) {
    const dt = FrostCadence.run(view, period, step, undefined, (t) => FrostRhythm.tick(game, t, 0));
    game.advance(save.time + 1000 * period);
    pose(dt);
    hilt.getWorldPosition(grip);
    hilt.getWorldQuaternion(turn);
    if (held) {
      check(!dt && held.elements.every((x, i) => Math.abs(x - hilt.matrixWorld.elements[i]) < 1e-5),
        "blade moved in hit stop");
      if (brace) {
        const point = brace.joint.localToWorld(brace.local.clone());
        check(point.distanceTo(snapshot.mark) < 1e-5, "guard moved on hit stop");
      }
      report.holds++;
      if (view.hold < period) held = null;
    }
    if (mark) {
      const { gap, station } = distance(mark);
      check(gap < 0.04, auto ? "return stroke missed its spark" : "tip missed forearm", gap);
      report.contacts++;
      report.gap = Math.max(report.gap, gap);
      if (!auto) {
        check(station > 1.7 && view.hold > period * 2, "missed tip contact");
        check(brace.world.distanceTo(mark) < 1e-6, "misplaced spark");
        snapshot = { mark, gap, time: view.t };
        held = hilt.matrixWorld.clone();
      } else if (station < 1) {
        report.grip = grip.distanceTo(prior);
        report.angle = turn.angleTo(last);
        check(report.grip < 0.29 && report.angle < 0.52, "short stroke snapped", [report.grip, report.angle]);
        check(view.hold >= period, "missing close hit stop");
        held = hilt.matrixWorld.clone();
      }
      mark = null;
    }
    if (snapshot && view.t - snapshot.time > 0.074) break;
    prior.copy(grip);
    last.copy(turn);
  }
  if (auto) check(game.result === "victory" && report.contacts >= 3 && report.holds,
    "missing boss contacts", report.contacts);
  else {
    check(snapshot && report.holds >= 2, "missing forearm hit");
    review();
  }
  Art.release(scene);
  return report;
}

desktop("sword-turn", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log("First captain return stroke", await page.evaluate(inspect, true));
  console.log("Forearm after a plate breaks", await page.evaluate(inspect, false));
  check();
}, { rig: true, timeout: 180000 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
