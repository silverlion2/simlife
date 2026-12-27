"use strict";
// Connect two impacts on the actual practice rigs. During a stop the
// new force belongs in velocity, not a jump of the chest or sword.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const F = FrostFencing,
    T = THREE,
    Tape = FrostRewind;
  const report = { exchanges: 0, poses: 0, holds: 0, seeks: 0, jump: 0, plate: 0, floor: 9 };
  const hero = Art.contours.actor(() => Art.warrior(-1, -1, Frost.initial(0).equip));
  const scene = new T.Scene(),
    light = new T.DirectionalLight();
  scene.add(hero);
  let where;
  function check(ok, why, value = "") {
    if (!ok) throw Error([where, why, value].join(" "));
  }
  function run(enemy, zone, kind, cause, rate, delay) {
    where = [zone, kind, cause, rate, delay].join("/");
    const s = Frost.initial(0);
    s.wins = [2, 2, 2];
    const g = new Frost.World(
      s,
      () => {},
      () => 0.43,
    );
    check(F.practice(g, zone, 2), "practice");
    const u = g.enemies[kind];
    g.enemies = [u];
    g.intro = 0;
    g.time = 0.5;
    Object.assign(u, { x: 0, z: 0, angle: 0, buckler: null, cool: 1.7 });
    Object.assign(g.h, { x: 0.17, z: 1.623, angle: Math.PI });
    const rig = enemy.userData,
      hilt = rig.hilt;
    const head = rig.hitSurface.parts.find((p) => p.region === "头部").joint;
    const chest = rig.plates?.get(0)?.node || rig.hitSurface.parts.find((p) => p.region === "躯干").joint;
    const feet = rig.footsteps.soles.map((p) => p.leg.ankle);
    const view = {
      scene,
      game: g,
      units: new Map([[u, enemy]]),
      hero,
      light,
      items: new Map(),
      fx: [],
      gl: { shadowMap: {} },
    };
    const film = rate === 60,
      clips = [];
    const dt = 1 / rate,
      at = (joint) => joint.getWorldPosition(new T.Vector3());
    function pose() {
      rig.pose(u, g.time, g);
      enemy.updateMatrixWorld(true);
      const low = Art.motion.support(hilt.parent.userData.sole);
      report.floor = Math.min(report.floor, low);
      check(low >= 0.009, "weapon below floor", low);
      report.poses++;
      return {
        joints: [head, hilt, ...feet].map(at),
        plate: at(chest),
        arm: hilt.getWorldQuaternion(new T.Quaternion()),
      };
    }
    function record() {
      if (!film) return;
      view.t = g.time;
      hero.userData.pose(F.pose(g), g.time, g);
      hero.updateMatrixWorld(true);
      Tape.record(view);
      clips[view.rewind.clips.length - 1] = hilt.matrixWorld.clone();
    }
    function compare(before, after, held) {
      const jump = Math.max(
        before.arm.angleTo(after.arm),
        ...before.joints.map((v, j) => v.distanceTo(after.joints[j])),
      );
      const plate = before.plate.distanceTo(after.plate);
      // A fitted plate can rock on its own pin while the joint stays put.
      check(jump < 1e-5, "stepped at impact", jump);
      check(plate < (held ? 1e-5 : 0.005), "plate left the chest", plate);
      report.jump = Math.max(report.jump, jump);
      report.plate = Math.max(report.plate, plate);
      if (held) report.holds++;
    }
    pose();
    if (cause === "stray") g.crossfire(u, { x: -1.37, z: -1.3 });
    if (cause === "freeze") FrostConditions.freeze(u, 0.8);
    if (cause === "parry") {
      check(F.guard(g, u), "raising guard");
      g.hurt(30, u, "claw", u);
      check(g.art.parried, "missed parry");
    }
    let before = pose();
    record();
    for (let i = 0; i < Math.max(1, Math.round(delay * rate)); i++) {
      g.step(dt);
      before = pose();
      record();
    }
    check(u.stun > 0 && !u.breach, "first interruption missing");
    const flex = ["x", "y", "z", "r"],
      old = flex.map((k) => u.flex?.[k] || 0);
    u.strain = FrostImpact.limit(u) - 0.001;
    g.hit(u, 7, "blade", g.h, 1);
    check(u.reaction?.hit.broken && u.staggered > 0, "no breach");
    check(
      flex.every((k, i) => u.flex[k] === old[i]),
      "spring reset",
    );
    const hit = pose();
    compare(before, hit, false);
    compare(hit, pose(), true);
    let motion = 0;
    for (let i = 0; i < Math.ceil(0.15 * rate); i++) {
      g.step(dt);
      const step = pose();
      motion = Math.max(motion, step.arm.angleTo(hit.arm));
      if (i === 2) compare(step, pose(), true);
      record();
    }
    check(motion > 0.05, "recoil missing", motion);
    if (film) {
      const live = hilt.matrixWorld.clone();
      const tape = Tape.open(view);
      check(tape && clips.length === tape.tape.clips.length, "incomplete replay");
      view.frozen = {};
      for (const k of [1, clips.length - 3, 0, Math.floor(clips.length / 2), 2]) {
        Tape.seek(view, tape, k);
        const diff = clips[k].elements.map((n, i) => Math.abs(n - hilt.matrixWorld.elements[i]));
        check(Math.max(...diff) < 1e-5, "replay moved hilt");
        report.seeks++;
      }
      Tape.close(view, tape);
      view.frozen = null;
      check(live.equals(hilt.matrixWorld), "rewind altered live pose");
    }
    report.exchanges++;
  }
  for (let zone = 0; zone < 3; zone++)
    for (let kind = 0; kind < 2; kind++) {
      const actor = Art.contours.actor(() => Art.warrior(kind, zone));
      scene.add(actor);
      for (let i = 0; i < 6; i++)
        run(
          actor,
          zone,
          kind,
          ["stray", "freeze", "parry"][i % 3],
          [24, 40, 60, 120][(zone + kind + i) % 4],
          i < 3 ? 0.049 : 0.2,
        );
      scene.remove(actor);
      Art.release(actor);
    }
  Art.release(hero);
  return report;
}
desktop(
  "second-contact",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Consecutive hits during a stun", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
