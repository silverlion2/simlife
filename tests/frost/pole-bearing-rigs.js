"use strict";
// Resolve a real jab against a moving target. Sample the same clock
// twice so freezing between hits cannot consume an extra elbow step.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    F = FrostFencing,
    S = FrostFX.surface;
  Art.configure(false);
  Art.detail = "fine";
  const report = { attacks: 0, contacts: 0, holds: 0, stationary: 0, shift: 0, roll: 0, seam: 0, drift: 0 };
  const poseError = (left, right) =>
    Math.max(
      ...left.map((m, i) => Math.max(...m.elements.map((v, j) => Math.abs(v - right[i].elements[j])))),
    );
  const assert = (ok, label, where) => {
    if (!ok) throw Error(label + " " + JSON.stringify(where));
  };
  const s = Frost.initial(0);
  s.equip[0] = FrostArsenal.styled(s.equip[0], 5, 1, 4);
  s.equip[9] = FrostArsenal.styled(s.equip[9], 2, 1, 1);
  const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
  const { hilt, buckler } = hero.userData;
  const foe = Art.contours.actor(() => Art.warrior(0, 0));
  const joints = [hilt, buckler, hilt.parent, buckler.parent];
  const p = (m) => new T.Vector3().setFromMatrixPosition(m);
  const q = (m) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
  for (const hz of [24, 40, 120])
    for (const distance of [1.194, 1.35, 1.93, 2.68, 3.7]) {
      const dt = 1 / hz,
        where = [hz, distance];
      const g = new Frost.World(
        JSON.parse(JSON.stringify(s)),
        (type, data) => {
          if (type === "backswing" && !data.crossing) S.windup(view, data);
          if (type === "contact") {
            S.resolve(view, data);
            report.contacts++;
          }
        },
        () => 0.53,
      );
      assert(F.practice(g, 0, 1), "practice", where);
      const e = g.enemies[0],
        h = g.h;
      Object.assign(h, { x: 0, z: 0, angle: 0, combo: 2 });
      Object.assign(e, { x: 0, z: distance, angle: Math.PI, cool: 2, kind: 0, buckler: null });
      g.combo = 0;
      g.sight = e;
      g.enemies = [e];
      const view = {
        scene: new T.Scene(),
        game: g,
        hero,
        units: new Map([[e, foe]]),
        t: 0,
        impactId: 0,
        quality: "fine",
        fx: [],
        text: [],
        elapsed: 0,
        feedback: 0,
        timed(o) {
          this.scene.add(o);
        },
      };
      function pose() {
        hero.userData.pose(F.pose(g), g.time, g);
        hero.updateMatrixWorld(true);
        const inv = hero.matrixWorld.clone().invert();
        return joints.map((j) => inv.clone().multiply(j.matrixWorld));
      }
      function enemy() {
        view.t = g.time;
        foe.userData.pose(e, g.time, g);
        foe.updateMatrixWorld(true);
      }
      enemy();
      let last = pose();
      const before = report.contacts;
      FrostRhythm.strike(g, null, true, 0);
      const c = g.art.cut;
      assert(c?.id === 5 && Art.staffwork.tracked(c), "unmeasured attack", where);
      for (let n = 0; n <= Math.ceil(hz * 0.51); n++) {
        const label = [...where, n];
        enemy();
        const now = pose();
        if (!n) {
          const d = poseError(now.slice(0, 2), last);
          assert(d < 1e-5, "lifted guard before time advanced", [...label, d]);
          report.stationary = Math.max(report.stationary, d);
        }
        if (n % 5 === 0 || !g.art.cut || (report.contacts !== before && Math.abs(c.age - c.wind) < dt)) {
          const snap = [g.time, g.tally.hits, h.hp, e.hp, c.age].join();
          const drift = poseError(now, pose());
          assert(drift < 1e-5, "drift on repeat pose", [...label, drift]);
          assert([g.time, g.tally.hits, h.hp, e.hp, c.age].join() === snap, "clock changed", label);
          report.drift = Math.max(report.drift, drift);
          report.holds++;
        }
        if (hz === 120)
          for (const i of [0, 1]) {
            const shift = p(now[i]).distanceTo(p(last[i])),
              roll = q(now[i]).angleTo(q(last[i]));
            report.shift = Math.max(report.shift, shift);
            report.roll = Math.max(report.roll, roll);
            assert(shift < 0.45 && roll < 0.87, "abrupt stroke", [...label, i, shift, roll]);
            if (!g.art.cut) {
              assert(shift < 0.04 && roll < 0.12, "snapped guard on return", [...label, i, shift, roll]);
              report.seam = Math.max(report.seam, shift);
            }
          }
        if (!g.art.cut) break;
        last = now;
        g.step(dt);
        FrostRhythm.tick(g, dt, dt);
      }
      assert(!g.art.cut && report.contacts === before + 1, "lost pole impact", [
        ...where,
        report.contacts - before,
      ]);
      report.attacks++;
      for (const o of [...view.scene.children]) Art.release(o);
    }
  Art.release(hero);
  Art.release(foe);
  assert(report.attacks === 15 && report.holds >= 80, "coverage", report);
  return report;
}
desktop(
  "pole-bearing",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Pole stance, contact and freeze", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
