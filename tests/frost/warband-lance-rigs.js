"use strict";
// Follow a real ice volley from its last warning through the return
// to guard. The wrist must turn with the sword, not just the blade tip.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE;
  const result = { casts: 0, frames: 0, holds: 0, arrows: 0, peak: 0, axis: 0, socket: 0 };
  const prior = new T.Quaternion(),
    rotation = new T.Quaternion(),
    forward = new T.Vector3(),
    saved = new T.Vector3(),
    launch = new T.Vector3();
  function run(room, rate, low) {
    const label = [room || "wave", rate, low ? "fast" : "fine"].join("/");
    const check = (condition, text, value = "") => {
      if (!condition) throw Error([label, text, value].join(" "));
    };
    Art.configure(low);
    Art.detail = low ? "fast" : "fine";
    const s = Frost.initial(0);
    s.wins = [3, 3, 3];
    const g = new Frost.World(
      s,
      () => {},
      () => 0.5,
    );
    if (room) {
      check(g.explore(2), "locked expedition");
      const site = g.trail.rooms.find((r) => r.kind === room);
      Object.assign(g.h, { x: site.x, z: site.z + 3.89 });
    } else {
      check(g.enter(2), "locked clearing");
      g.enemies = [];
      g.spawn();
    }
    const dt = 1 / rate;
    const order = () => FrostWarband.current(g);
    for (let n = 0; n < rate * 8 && order()?.phase !== "signal"; n++) g.step(dt);
    // Start alternate runs half a tick off the draw.
    if (low) g.step(dt * 0.51);
    const band = order();
    check(band?.phase === "signal", "missed tell");
    const owner = band.leader,
      lane = band.lanes[0];
    check(owner.kind === 0 && lane.owner === owner, "did not find sword bearer");
    const actor = Art.contours.actor(() =>
      Art.warrior(0, 2, [], false, null, { elite: owner.elite, vault: !!room }),
    );
    const rig = actor.userData;
    function pose() {
      rig.pose(owner, g.time, g);
      actor.updateMatrixWorld(true);
      rig.hilt.getWorldQuaternion(rotation);
      forward.set(0, 1, 0).applyQuaternion(rotation);
    }
    let launchAt = null,
      struck = false,
      seen = false,
      returned = false;
    for (let i = 0; i < 4 * rate; i++) {
      if (low && !struck && launchAt != null && g.time - launchAt >= 0.092) {
        // A real hit on the way down still needs room for recoil.
        const hp = owner.hp;
        g.hit(owner, 2, "arrow");
        check(owner.hp < hp && owner.hp > 0, "arrow missed");
        struck = true;
        result.arrows++;
      }
      pose();
      if (lane.loose && launchAt == null) {
        check(owner.arcCast === lane.orb && owner.swing > 0, "cancelled volley");
        launchAt = g.time;
        result.casts++;
      }
      if (!lane.loose && band.age >= band.span - 0.073) {
        const tip = actor.getObjectByName("Ice lance socket");
        check(tip?.visible, "unlit point before launch");
        const gap = tip
          .getWorldPosition(launch)
          .distanceTo(new T.Vector3(lane.start.x, lane.y, lane.start.z));
        check(gap < 0.008, "point left missile origin", gap);
        result.socket = Math.max(result.socket, gap);
        seen = true;
      }
      if (launchAt != null) {
        check(seen, "missed the warning sample");
        const angle = prior.angleTo(rotation) / dt;
        const turn = saved.angleTo(forward) / dt;
        result.peak = Math.max(result.peak, angle);
        result.axis = Math.max(result.axis, turn);
        result.frames++;
        check(angle < 15, "wrist snapped during release", angle);
        check(turn < 15, "shaft doubled back", turn);
      }
      prior.copy(rotation);
      saved.copy(forward);
      if (launchAt != null && i % 3 === 0) {
        pose();
        check(prior.angleTo(rotation) < 0.002, "same pose drifted with the clock stopped");
        result.holds++;
      }
      if (launchAt != null && g.time - launchAt > 0.34) {
        check(!(owner.swing > 0), "release never ended");
        const tip = actor.getObjectByName("Ice lance socket");
        check(!tip.visible, "late glint");
        returned = true;
        break;
      }
      g.step(dt);
    }
    Art.release(actor);
    check(!low || struck, "missing return strike");
    check(returned, "incomplete volley");
  }
  for (const room of ["", "light"])
    for (const rate of [30, 40, 60, 120]) run(room, rate, rate === 30 || rate === 60);
  return result;
}
desktop(
  "warband-lance",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Ice volley and blade recovery", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
