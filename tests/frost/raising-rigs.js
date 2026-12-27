"use strict";
// Follow ordinary close-range draws and returns across a whole cycle.
// Practice without a contact forecast also exercises the pole's free swing.
// rigs.js separately verifies measured releases and actual pole impacts.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    F = FrostFencing;
  Art.configure(false);
  Art.detail = "fine";
  const assert = (ok, label, where) => {
    if (!ok) throw Error(label + " " + JSON.stringify(where));
  };
  const report = { cases: 0, samples: 0, holds: 0, arrows: 0, staves: 0, clear: 0, rates: {} };
  const v = () => new T.Vector3();
  const q = (m) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
  function state(g) {
    const a = g.art;
    return JSON.stringify([
      g.time,
      g.h.hp,
      g.h.cd,
      g.h.swing,
      g.h.mp,
      g.h.angle,
      g.enemies[0].hp,
      a.volley.draw?.life,
      a.volley.snap?.age,
      a.volley.flying.length,
      a.cut?.age,
    ]);
  }
  for (const skin of [3, 4, 5]) {
    const s = Frost.initial(0);
    s.equip[0] = FrostArsenal.styled(s.equip[0], skin, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], skin % 3, 1, 1);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    const { hilt, buckler } = hero.userData;
    const shaft = hilt.children.find((m) => m.userData.nocked),
      lines = hilt.userData.lines;
    for (const hz of [24, 40, 120])
      for (const distance of [1.35, 1.93, 3.7]) {
        const where = [skin, hz, distance];
        const dt = 1 / hz;
        const stats = (report.rates[hz] ??= { shift: 0, roll: 0, rest: 0, first: 0 });
        const [step, roll] = { 24: [0.805, 86], 40: [0.525, 55], 120: [0.193, 21] }[hz];
        const g = new Frost.World(
          JSON.parse(JSON.stringify(s)),
          () => {},
          () => 0.53,
        );
        assert(F.practice(g, 0, 1), "practice", where);
        const e = g.enemies[0];
        Object.assign(g.h, { x: 0, z: 0, angle: 0 });
        Object.assign(e, { x: 0, z: distance, angle: Math.PI, cool: 2, kind: 0, buckler: null });
        g.sight = e;
        g.enemies = [e];
        const open = Object.create(g);
        open.enemies = [];
        function sample(u, game = g) {
          hero.userData.pose(u, g.time, game);
          hero.updateMatrixWorld(true);
          const inv = hero.matrixWorld.clone().invert();
          return [hilt, buckler].map((j) => inv.clone().multiply(j.matrixWorld));
        }
        const fixed = (left, right, why, label) => {
          for (let i = 0; i < 2; i++)
            assert(
              left[i].elements.every((n, k) => Math.abs(n - right[i].elements[k]) < 1e-5),
              why,
              [...label, i],
            );
        };
        const idle = sample(F.pose(g));
        FrostRhythm.strike(g, null, true, 0);
        assert(g.art.cut?.id === skin || g.art.volley.draw?.id === skin, "strike", where);
        let previous = idle;
        for (let n = 0; n <= Math.ceil(hz * 0.455); n++) {
          const label = [...where, n];
          const before = state(g);
          const u = F.pose(g);
          const pose = sample(u);
          if (!n) fixed(idle, pose, "jerk on first frame", label);
          if (!n || n === Math.ceil(hz * 0.038) || n === Math.ceil(hz * 0.236)) {
            fixed(pose, sample(u), "changed on freeze", label);
            report.holds++;
          }
          if (skin === 3) {
            const a = v().set(0, 1, 0).applyMatrix4(lines[0].matrixWorld);
            const b = v().set(0, 1, 0).applyMatrix4(lines[1].matrixWorld);
            assert(
              a.distanceTo(b) < 0.0001 && Math.abs(lines[0].scale.y + lines[1].scale.y - 2.086) < 0.00001,
              "loose cord",
              [...label, a.distanceTo(b), lines[0].scale.y + lines[1].scale.y, u.bowSnap?.age, shaft.scale.x],
            );
            if (shaft.scale.x > 0.01) {
              assert(a.distanceTo(v().setFromMatrixPosition(shaft.matrixWorld)) < 0.0001, "lost nock", label);
              report.arrows++;
            }
          }
          if (skin === 5) {
            const palm = (j) =>
              hilt.worldToLocal(v().set(0, -Art.physique.body.forearm, 0).applyMatrix4(j.parent.matrixWorld));
            const a = palm(hilt),
              b = palm(buckler);
            assert(
              Math.max(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) < 0.001 &&
                a.y - b.y > 0.288 &&
                a.y - b.y < 0.98,
              "lost rear grip",
              [...label, a, b],
            );
            report.staves++;
          } else if (distance === 3.7 || u.action?.drawing > 0.81 || u.bowSnap?.age < 0.025) {
            // Compare the same unit, release clock and flight against open air.
            fixed(pose, sample(u, open), "tucked into a clear sightline", label);
            report.clear++;
          }
          assert(state(g) === before, "drawing advanced combat", label);
          for (let i = 0; i < 2; i++) {
            const shift = v()
              .setFromMatrixPosition(previous[i])
              .distanceTo(v().setFromMatrixPosition(pose[i]));
            const turn = (q(previous[i]).angleTo(q(pose[i])) * 180) / Math.PI;
            stats.shift = Math.max(stats.shift, shift);
            stats.roll = Math.max(stats.roll, turn);
            if (!n) stats.first = Math.max(stats.first, shift);
            if (skin !== 5 && n * dt >= 0.32 && n * dt < 0.32 + dt) {
              stats.rest = Math.max(stats.rest, shift);
              assert(shift < 3 / hz, "snap on return", [...label, i, shift]);
            }
            assert(shift < step && turn < roll, "abrupt effort", [...label, i, shift, turn]);
          }
          previous = pose;
          report.samples++;
          g.step(dt);
          FrostRhythm.tick(g, dt, dt);
        }
        report.cases++;
      }
    Art.release(hero);
  }
  assert(
    report.cases === 27 &&
      report.holds === 81 &&
      report.arrows > 30 &&
      report.staves > 240 &&
      report.clear > 150,
    "coverage",
    report,
  );
  return report;
}
desktop(
  "raising",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Ranged draws and pole recovery", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
