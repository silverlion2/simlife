"use strict";
// At close quarters a flank guard can be nearly opposite the firing
// line. Measure the hands relative to the belt as the character turns.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const F = FrostFencing, v = (x, y, z) => new THREE.Vector3(x, y, z);
  const report = { shots: 0, winds: 0, holds: 0, hooks: 0, tips: 0, launches: 0, frames: 0, shift: 0, turn: 0 };
  for (const id of [3, 4]) {
    const events = [];
    const g = new Frost.World(Frost.initial(0), (type) => {
      if (type === "loose" || type === "contact") events.push([type, g.time]);
    }, () => 0.594);
    g.s.wins.fill(1);
    FrostArsenal.refit(g, 0, id, 3);
    // Both the buckler and bow are on one forearm. Capture the actual
    // gloves, including the free hand, without changing the pose solver.
    const rig = Art.longarms.rig;
    let hero, hands;
    try {
      Art.longarms.rig = (chest, arms, ...args) => {
        hands = arms.map((a) => a.fist);
        return rig(chest, arms, ...args);
      };
      hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    } finally {
      Art.longarms.rig = rig;
    }
    const { hilt, buckler } = hero.userData;
    const shaft = hilt.children.find((o) => o.userData.nocked), lines = hilt.userData.lines;
    function drill(hz, angle, stop = 0) {
      const check = (ok, why, ...detail) => {
        if (!ok) throw Error(why + " " + JSON.stringify([id, hz, angle, stop, g.time, ...detail]));
      };
      check(F.practice(g, 0, 0, !!g.practice), "practice");
      const h = g.h, e = g.enemies[0];
      g.intro = g.combo = 0;
      Object.assign(h, { x: 0, z: 0, angle, combo: 2 });
      Object.assign(e, { x: 0, z: 1.183, angle: Math.PI, cool: 9, elite: 0, ward: 0 });
      g.enemies = [e];
      g.sight = e;
      events.length = 0;
      let prev;
      const state = () => [g.time, h.angle, h.swing, e.hp, g.tally.hits, g.art.volley.draw?.life,
        g.art.volley.snap?.age, g.art.elapsed, g.art.released, events.length].join();
      const pin = (line) => hero.worldToLocal(v(0, 1).applyMatrix4(line.matrixWorld));
      const fit = () => id === 3 ? pin(lines[0]) : hilt.userData.orbit.star.scale.x;
      function read(seam = false, freeze = false) {
        const before = state(), u = F.pose(g);
        function pose() {
          hero.userData.pose(u, g.time, g);
          hero.updateMatrixWorld(true);
          const inv = hero.getWorldQuaternion(new THREE.Quaternion()).invert();
          return [hilt, buckler, ...hands].map((o) => ({
            p: hero.worldToLocal(o.getWorldPosition(v())),
            q: o.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv),
          }));
        }
        const now = pose(), again = freeze && pose();
        if (freeze) report.holds++;
        for (const [i, { p, q }] of now.entries()) {
          if (again)
            check(p.distanceTo(again[i].p) < 1e-5 && q.angleTo(again[i].q) < 1e-5, "moving on pause", i);
          if (!prev) continue;
          const d = p.distanceTo(prev[i].p), turn = q.angleTo(prev[i].q);
          if (seam) check(d < 0.001 && turn < 0.001, "input jump", i, d, turn);
          else if (hz === 120 && g.art.volley.draw) {
            check(d < 0.34 && turn < 0.58, "guard snapped", i, d, turn);
            report.shift = Math.max(report.shift, d);
            report.turn = Math.max(report.turn, turn);
          }
        }
        const grip = now[id === 3 ? 3 : 2];
        check(grip.p.distanceTo(now[0].p) < 1e-4 && grip.q.angleTo(now[0].q) < 1e-4, "loose grip");
        if (id === 3) {
          const a = pin(lines[0]);
          const cord = lines[0].scale.y + lines[1].scale.y;
          check(a.distanceTo(pin(lines[1])) < 1e-4 && Math.abs(cord - 2.086) < 1e-5, "split string");
          if (shaft.scale.x > 0.01)
            check(a.distanceTo(hero.worldToLocal(shaft.getWorldPosition(v()))) < 1e-4, "arrow detached");
          if (u.action?.drawing >= 0.68) {
            check(a.distanceTo(now[2].p) < 1e-4, "missed hook");
            report.hooks++;
          }
          if (u.action?.drawing >= 0.87) {
            const line = u.action.nocked;
            const tip = hero.worldToLocal(v(0, 0, FrostFletching.shaft).applyMatrix4(shaft.matrixWorld));
            check(tip.distanceTo(v(line.x ?? 0, line.y, line.z)) < 0.001, "missed flight line");
            report.tips++;
          }
          if (u.bowSnap?.age === 0) {
            const t = u.bowSnap.tail;
            check(a.distanceTo(v(t.x, t.y, t.z)) < 1e-4, "missed release");
            report.launches++;
          }
        }
        check(state() === before, "pose advanced simulation");
        report.frames++;
        prev = now;
      }
      read();
      g.use(0, e);
      const draw = g.art.volley.draw;
      check(draw?.id === id, "ordinary draw");
      read(true, true);
      const duration = draw.span * (stop || 1);
      for (let t = 0; t < duration - 1e-8; t += 1 / hz) {
        g.step(Math.min(1 / hz, duration - t));
        read(false, duration - t <= 1 / hz + 1e-8);
      }
      if (stop) {
        const old = fit();
        g.art.valor = 100;
        check(F.wind(g, { x: 0, z: -3 }) && !g.art.volley.draw && !events.length, "interrupted shot escaped");
        read(true, true);
        check((id === 3 ? old.distanceTo(fit()) : Math.abs(old - fit())) < 1e-4, "lost serving or pulse");
        for (let i = 0; i < Math.ceil(0.141 * hz); i++) {
          g.step(1 / hz);
          read();
        }
        check(F.release(g), "charged release");
        read(false, true);
        report.winds++;
      } else {
        check(events[0]?.[0] === "loose" && Math.abs(events[0][1] - draw.span) < 1e-6, "late shot", events);
        check(Math.abs(Math.sin((hero.rotation.y - draw.yaw) / 2)) < 1e-6, "wrong bearing");
        for (let i = 0; i < Math.ceil(0.06 * hz); i++) {
          g.step(1 / hz);
          read();
        }
        check(events.length === 2 && events[1][0] === "contact" && g.tally.hits === 1, "wrong contact count", events);
        report.shots++;
      }
    }
    for (const angle of [-1.5, 0, 1.5, Math.PI]) drill(120, angle);
    drill(24, -1.5);
    drill(60, 1.5);
    drill(24, 1.5, 0.15);
    drill(60, -1.5, 0.46);
    drill(120, Math.PI, 0.88);
    Art.release(hero);
  }
  if (report.shots !== 12 || report.winds !== 6 || report.launches !== 9 || !report.hooks || !report.tips)
    throw Error("Missing ranged turns " + JSON.stringify(report));
  return report;
}
desktop(
  "ranged-turn",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.log("Close bow and staff turns", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 120000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
