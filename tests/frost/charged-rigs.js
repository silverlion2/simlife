"use strict";
// Practical hold, instant tap and first legal follow-up. A thrust may
// ease the actor toward the selected foe only after the hit window;
// the model's charge path and angle remain fixed throughout.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    F = FrostFencing,
    R = FrostRhythm;
  Art.configure(false);
  Art.detail = "fine";
  const report = {
    windups: 0,
    launches: 0,
    instant: 0,
    links: 0,
    turns: 0,
    samples: 0,
    holds: 0,
    seam: 0,
    pass: 0,
    nock: 0,
    rates: {},
  };
  const assert = (yes, which, at) => {
    if (!yes) throw Error(which + " " + JSON.stringify(at));
  };
  const v = () => new T.Vector3();
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const rot = (m) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
  function state(g) {
    const { h, art: a } = g;
    return [
      g.time,
      h.x,
      h.z,
      h.angle,
      h.hp,
      h.mp,
      h.swing,
      ...h.cd,
      g.tally.hits,
      g.enemies[0].hp,
      a.valor,
      a.elapsed,
      a.released,
      a.assault?.age,
      a.assault?.taken.size,
      a.volley.draw?.life,
      a.volley.snap?.age,
      a.volley.flying.length,
      a.volley.wells[0]?.t,
    ].join();
  }
  for (const id of [3, 4, 5]) {
    const s = Frost.initial(0);
    s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], id % 3, 1, 1);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    const { hilt, buckler } = hero.userData;
    function drill(hz, distance, side, lock, next, quick) {
      const dt = 1 / hz,
        where = [id, hz, distance, side, lock, next, quick];
      const stats = (report.rates[hz] ??= { turn: 0, tip: 0, raise: 0 });
      const g = new Frost.World(
        JSON.parse(JSON.stringify(s)),
        () => {},
        () => 0.53,
      );
      assert(F.practice(g, 0, 1), "practice", where);
      const h = g.h,
        e = g.enemies[0];
      g.art.valor = 100;
      Object.assign(h, { x: 0, z: 0, angle: 0 });
      Object.assign(e, { x: side, z: distance, angle: Math.PI, cool: 2, kind: 0, buckler: null });
      g.sight = lock ? e : null;
      g.enemies = [e];
      const project = (u) => {
        hero.userData.pose(u, g.time, g);
        hero.updateMatrixWorld(true);
        const inv = hero.matrixWorld.clone().invert();
        return [hilt, buckler].map((o) => inv.clone().multiply(o.matrixWorld));
      };
      let previous = null,
        heading = 0,
        tip = null;
      function read(n, key = false, hold = false) {
        const at = [...where, n],
          before = state(g),
          u = F.pose(g),
          curr = project(u);
        if (hold) {
          const replay = project(u);
          assert(
            curr.every((m, j) => m.elements.every((p, k) => Math.abs(p - replay[j].elements[k]) < 1e-5)),
            "advanced frozen pose",
            at,
          );
          report.holds++;
        }
        if (previous)
          for (let i = 0; i < 2; i++) {
            const a = previous[i],
              b = curr[i];
            const d = v().setFromMatrixPosition(a).distanceTo(v().setFromMatrixPosition(b));
            const arc = rot(a).angleTo(rot(b));
            if (key) {
              if (key === "link") {
                report.pass = Math.max(report.pass, d);
                assert(d < 0.019 && arc < 0.028, "broken chain", [...at, i, d, arc]);
              } else if (!(quick && id === 3 && key === "release")) {
                // With no preparation time, a bow must meet the airborne arrow
                // at once. Its release is checked at the nock below instead.
                report.seam = Math.max(report.seam, d);
                assert(d < 0.001 && arc < 0.001, "wrist snapped on " + key, [...at, i, d, arc]);
              }
            } else if (id !== 5) {
              const [shift, turn] = { 24: [0.84, 1.47], 40: [0.574, 1.07], 120: [0.223, 0.45] }[hz];
              stats.raise = Math.max(stats.raise, d);
              assert(d < shift && arc < turn, "ranged recoil", [...at, i, d, arc]);
            }
          }
        if (u.bowSnap?.age === 0) {
          const pin = u.bowSnap.tail;
          const p = hero.localToWorld(v().set(pin.x, pin.y, pin.z));
          const [line, other] = hilt.userData.lines;
          const gap = v().set(0, 1, 0).applyMatrix4(line.matrixWorld).distanceTo(p);
          report.nock = Math.max(report.nock, gap);
          assert(
            gap < 0.0001 && Math.abs(line.scale.y + other.scale.y - 2.086) < 0.00001,
            "arrow left string",
            [...at, gap],
          );
        }
        if (id === 5) {
          const root = hero.rotation.y,
            p = hilt.localToWorld(v().set(-0.07, 3.15, 0));
          if (u.cut && (u.cut.age <= 0.371 || !lock))
            assert(Math.abs(wrap(root - u.cut.angle)) < 1e-7, "turned before clearance", at);
          if (tip && n > 0 && lock && (!u.cut || u.cut.age > 0.371)) {
            const yaw = Math.abs(wrap(root - heading)),
              gap = p.distanceTo(tip);
            const [turn, reach] = { 24: [1.16, 2.68], 40: [0.75, 1.9], 120: [0.27, 0.69] }[hz];
            stats.turn = Math.max(stats.turn, yaw);
            stats.tip = Math.max(stats.tip, gap);
            assert(yaw < turn && gap < reach, "unplanted turn", [...at, yaw, gap]);
          }
          if (u.cut)
            assert(Math.abs(wrap(h.angle - u.cut.angle)) < 1e-7, "turn changed attack direction", at);
          heading = root;
          tip = p;
        }
        previous = curr;
        assert(before === state(g), "changed simulation", at);
        report.samples++;
      }
      read(-1);
      assert(F.wind(g, { x: 0, z: 8 }), "wind", where);
      read(0, "wind", true);
      report.windups++;
      if (!quick)
        for (let i = 1; i <= Math.ceil(0.165 * hz); i++) {
          g.step(dt);
          read(-1 - i);
        }
      assert(F.release(g), "release", where);
      read(0, "release", true);
      const c = g.art.assault;
      assert(
        id === 3 ? g.art.volley.flying.length === 7 : id === 4 ? g.art.volley.wells.length === 1 : !!c,
        "no immediate effect",
        where,
      );
      if (quick) report.instant++;
      else report.launches++;
      if (quick) return;
      let linked = false;
      for (let n = 1; n <= Math.ceil(hz * (next ? 0.778 : 0.602)); n++) {
        g.step(dt);
        R.tick(g, dt, dt);
        read(n, false, n === Math.ceil(hz * 0.439));
        if (next && !linked && h.cd[0] <= 0) {
          assert(g.art.released > 0, "no overlap", where);
          R.strike(g, null, true, 0);
          assert(g.art.volley.draw?.id === id, "no follow-up", where);
          read(n + 0.5, "link", true);
          linked = true;
          report.links++;
        }
      }
      if (id === 5) {
        assert(!g.art.assault && c.taken.has(e), "thrust missed", where);
        assert(Math.abs(h.z - c.travel) < 1e-5 && Math.abs(h.x) < 1e-5, "changed distance", [
          ...where,
          h.x,
          h.z,
          c.travel,
        ]);
        const target = lock ? Math.atan2(e.x - h.x, e.z - h.z) : 0;
        assert(Math.abs(wrap(heading - target)) < 1e-6, "lost bearing", where);
        if (lock) report.turns++;
      }
    }
    for (const hz of [24, 40, 120]) {
      if (id === 5) {
        for (const side of [-0.53, 0, 0.53]) drill(hz, 1.35, side, true, false, false);
        drill(hz, 1.35, 0, false, false, false);
      } else {
        drill(hz, 1.35, 0, true, true, false);
        drill(hz, 3.7, 0, false, false, false);
      }
      drill(hz, 1.35, 0, false, false, true);
    }
    Art.release(hero);
  }
  assert(
    report.windups === 33 &&
      report.launches === 24 &&
      report.instant === 9 &&
      report.links === 6 &&
      report.turns === 9 &&
      report.holds >= 96,
    "coverage",
    report,
  );
  return report;
}
desktop(
  "charged",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Held attacks, overlapping draws and pole turns", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
