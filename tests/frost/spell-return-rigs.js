"use strict";
// Exercise the player's queued keys, not direct simulated casts. The echo
// remains visible for 320 ms but the hand is free sooner for every school.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE,
    C = FrostChannel,
    F = FrostFencing;
  const assert = (ok, label, point) => {
    if (!ok) throw Error(label + " " + JSON.stringify(point));
  };
  function state(g) {
    const { h, art } = g;
    return JSON.stringify([
      g.time,
      h.hp,
      h.mp,
      h.cd,
      h.cast,
      h.x,
      h.z,
      h.angle,
      g.tally.hits,
      g.enemies.map((e) => e.hp),
      art.casting.pending.map((p) => [p.id, p.age, p.held, p.level]),
      art.casting.echo,
    ]);
  }
  const report = { cases: 0, held: 0, attacks: 0, guards: 0, freezes: 0, rates: {} };
  for (let skin = 0; skin < 7; skin++) {
    const s = Frost.initial(0);
    s.equip[0] = FrostArsenal.styled(s.equip[0], skin, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], skin % 3, 1, 1);
    const actor = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    const { hilt, buckler } = actor.userData;
    function sample(g, repeat) {
      const u = F.pose(g);
      const before = state(g);
      const read = () => {
        actor.userData.pose(u, g.time, g);
        actor.updateMatrixWorld(true);
        const inverse = new T.Matrix4().copy(actor.matrixWorld).invert();
        return [hilt, buckler].map((j) => inverse.clone().multiply(j.matrixWorld));
      };
      const pose = read();
      if (repeat) {
        const held = read();
        for (let i = 0; i < 2; i++)
          assert(
            pose[i].elements.every((x, k) => Math.abs(x - held[i].elements[k]) < 1e-5),
            "moved on hold",
            [skin, i],
          );
        report.freezes++;
      }
      assert(state(g) === before, "pose advanced combat", skin);
      return pose.map((m) => ({
        p: new T.Vector3().setFromMatrixPosition(m),
        q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m)),
      }));
    }
    for (const hz of [24, 40, 120]) {
      const dt = 1 / hz;
      // The coarsest sample can include most of the second windup.
      // At 120 Hz the same seam must occupy only a small wrist motion.
      const [travel, turn] = { 24: [0.32, 28], 40: [0.15, 14], 120: [0.06, 5] }[hz];
      const stats = (report.rates[hz] ??= { step: 0, turn: 0, cases: 0 });
      for (const id of [1, 2, 3])
        for (const queue of [false, true]) {
          const where = [skin, hz, id, queue];
          const g = new Frost.World(
            JSON.parse(JSON.stringify(s)),
            () => {},
            () => 0.53,
          );
          assert(F.practice(g, 0, 1), "channel drill", where);
          assert(C.begin(g, id, "first"), "first key", where);
          const p = C.active(g);
          const full = hz === 24 || (hz === 120 && id === 3);
          if (!full) C.lift(g, "first");
          const mana = g.h.mp;
          for (let n = 0; n <= hz && !p.committed; n++) {
            assert(g.h.mp === mana, "premature mana cost", where);
            g.step(dt);
          }
          assert(p.committed && g.h.mp < mana && g.tally.hits > 0, "first release", where);
          assert(p.level === (full ? 1 : 0), "charge level", where);
          const due = full ? p.style.full : p.style.wind;
          assert(p.age >= due - 1e-8 && p.age < due + dt + 1e-8, "shifted release", where);
          if (full) report.held++;
          if (queue) {
            assert(C.begin(g, (id % 3) + 1, "second"), "second key", where);
            C.lift(g, "second");
            assert(!C.active(g), "stole recovery", where);
          }
          // The last simulated frame of the first recovery and the very
          // first on which a new action may take control.
          for (let n = 0; n < hz && p.committed.age + dt < p.style.rest; n++) g.step(dt);
          assert(C.resting(g), "missing recovery", where);
          const before = sample(g, true);
          g.step(dt);
          assert(p.committed.age >= p.style.rest, "wrong release time", where);
          if (queue) assert(C.active(g)?.id === (id % 3) + 1, "late spell", where);
          else assert(!C.occupied(g), "late weapon", where);
          const after = sample(g, true);
          for (let j = 0; j < 2; j++) {
            const stride = before[j].p.distanceTo(after[j].p);
            const roll = before[j].q.angleTo(after[j].q);
            stats.step = Math.max(stats.step, stride);
            stats.turn = Math.max(stats.turn, roll);
            assert(stride < travel && roll < (turn * Math.PI) / 180, "snapped on release", [
              ...where,
              j,
              stride,
              roll,
            ]);
          }
          stats.cases++;
          report.cases++;
          if (!queue) {
            // A waiting spell must never leave an echo in front of a new
            // guard, weapon stroke or ranged draw.
            if (id === 3 && hz === 120) {
              assert(F.guard(g), "late block", where);
              assert(!F.pose(g).spell, "old spell on guard", where);
              report.guards++;
            } else {
              FrostRhythm.strike(g, null, true, 0);
              assert(
                !F.pose(g).spell && (g.art.cut || g.art.volley.draw || g.h.cd[0] > 0),
                "old spell on attack",
                where,
              );
              report.attacks++;
            }
            sample(g, true);
          }
        }
    }
    Art.release(actor);
  }
  assert(
    report.cases === 126 &&
      report.held === 56 &&
      report.attacks === 56 &&
      report.guards === 7 &&
      report.freezes === 315,
    "incomplete handover",
    report,
  );
  return report;
}
desktop(
  "spell-return",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Ready after spell release", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
