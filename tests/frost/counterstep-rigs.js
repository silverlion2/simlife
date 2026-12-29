"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

// Evade a pounce down its own lane. Both actors then have to turn almost
// 180 degrees for the riposte. Use real inputs and let the wolf choose its
// landing point, including the point at which its AI changes bearing.
async function run(hz) {
  localStorage.setItem("frost.quality", "fine");
  await Art.ready();
  const get = (id) => document.getElementById(id);
  get("entryHaven").hidden = get("loading").hidden = get("hud").hidden = true;
  const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const direction = new THREE.Vector3();
  const check = (ok, key) => {
    if (!ok) throw Error([hz, frame, key].join(" / "));
  };
  let frame = 0, view;
  const contacts = [[], []];
  const worlds = contacts.map((events, i) => {
    const world = new Frost.World(Frost.initial(0), (type, p) => {
      if (!i) view?.event(type, p);
      if (type === "contact") events.push([frame, p.source, p.n]);
    }, () => 0.37);
    check(FrostFencing.practice(world, 0, 4), "practice");
    return world;
  });
  const [game, twin] = worlds;
  view = new FrostView(game, get("world"), get("effects"));
  if (!view.chase) FrostPursuit.start(view);
  const worldState = (w) => JSON.stringify([w.time, w.h, ...w.enemies].map((u) =>
    typeof u === "number" ? u : [u.x, u.z, u.angle, u.hp, u.walk, u.swing, u.dash, u.stun]));
  const step = (span) => {
    const dt = span * FrostSchool.tempo(game);
    for (const w of worlds) {
      w.step(dt);
      FrostRhythm.tick(w, span, dt);
    }
    return dt;
  };
  const draw = (dt) => view.draw(dt, true);
  const rig = () => {
    const enemy = view.units.get(game.enemies[0]);
    const torso = enemy.userData.tack.parent;
    torso.getWorldDirection(direction);
    const yaw = Math.atan2(direction.x, direction.z);
    // The recording stores quaternions. Euler angles can change branches
    // at the seam even for two identical orientations.
    view.hero.getWorldDirection(direction);
    const heading = Math.atan2(direction.x, direction.z);
    const grip = view.hero.userData.hilt.getWorldPosition(direction);
    return [yaw, heading, grip.x, grip.y, grip.z];
  };
  const poses = new Map();
  let prev, turnAt, body = 0, hero = 0, path = 0, crossed = 0;
  const at = (i) => frame === Math.round(i * hz / 60);
  for (; frame < 4.36 * hz; frame++) {
    for (const w of worlds) {
      if (at(136)) {
        w.direction(0.411, -0.912);
        w.use(4);
      }
      if (at(138)) w.direction(0, 0);
      if (at(160)) w.use(0);
    }
    const dt = FrostCadence.run(view, 1 / hz, step, draw,
      (t) => worlds.forEach((w) => FrostRhythm.tick(w, t, 0)));
    draw(dt);
    check(worldState(game) === worldState(twin), "pose changed combat");
    const point = rig(), target = game.enemies[0].angle;
    // Follow the full counter-turn until the first blade contact has settled.
    if (prev && frame / hz > 2.4 && frame / hz < 3.28) {
      if (turn(target, prev.target) > 2.9) {
        crossed++;
        turnAt = view.t;
      }
      const delta = turn(point[0], prev.point[0]);
      body = Math.max(body, delta);
      path += delta;
      hero = Math.max(hero, turn(point[1], prev.point[1]));
    }
    poses.set(view.t, point);
    prev = { target, point };
  }
  check(crossed === 1 && path > 2.75 && path < 3.42, "missing turn or spun twice " + path);
  check(body * hz < 11 && hero * hz < 22, "snapped rotation " + [body, hero]);
  check(JSON.stringify(contacts[0]) === JSON.stringify(contacts[1]), "contact mismatch");
  const live = rig(), state = worldState(game);
  FrostStill.start(view);
  const review = view.frozen.review;
  const picks = review.tape.clips.flatMap((c, i) =>
    poses.has(c.time) && c.time >= turnAt && c.time < turnAt + 0.39 ? [i] : []);
  check(picks.length >= 9, "lost the about-face in review");
  let error = 0;
  for (const i of [...picks].reverse().concat(picks)) {
    const clip = FrostRewind.seek(view, review, i);
    const wanted = poses.get(clip.time);
    rig().forEach((value, k) => {
      error = Math.max(error, k < 2 ? turn(value, wanted[k]) : Math.abs(value - wanted[k]));
    });
  }
  FrostStill.stop(view);
  check(error < 0.00001, "seek moved a joint " + error);
  check(state === worldState(game), "replay changed encounter");
  check(rig().every((q, i) => Math.abs(q - live[i]) < 1e-8), "live pose lost");
  return { hz, body, hero, path, seeks: 2 * picks.length, error, contacts: contacts[0] };
}

desktop("counterstep", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  for (const hz of [60, 30, 120]) {
    const page = await open();
    const result = await page.evaluate(run, hz);
    console.log(result);
    assert.deepEqual(result.contacts.map(([, source, n]) => [source, n]), [
      ["blade", 26], ["blade", 26], ["blade", 53],
    ]);
    await page.close();
    check();
  }
}, { width: 768, height: 720, timeout: 240000 }).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
