"use strict";
// Exercise the actual handoffs. Read the rig again at the very same game
// instant, even for an input rendered during a hit stop. A guard can be
// live at that instant, so its shield has priority over the old weapon.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const F = FrostFencing, S = FrostFX.surface, T = THREE;
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const report = {
    cases: 0, rolls: 0, guards: 0, casts: 0, charges: 0, seeks: 0, hits: 0,
    contacts: 0, strings: 0, poles: 0, clearance: 0, redraws: 0, frames: 0, parries: 0,
    start: 0, angle: 0, shield: 0, reach: 0, turn: 0, spark: 0, impact: 0, steps: 0, sweeps: 0,
  };
  const curve = [vec(0, 0.296), vec(0.017, 0.735), vec(-0.064, 1.027), vec(-0.169, 1.18)];
  let where;
  const check = (ok, why, value) => {
    if (!ok) throw Error([where, why, JSON.stringify(value)].join(" "));
  };
  function state(g) {
    const a = g.art, h = g.h;
    return JSON.stringify([g.time, g.s, h.hp, h.mp, h.angle, h.x, h.z, h.cd, h.dash, h.swing,
      a.guard, a.recoil, a.parried, a.serial, a.volley.flying.length, a.casting.pending.length,
      a.cut?.age, a.volley.draw?.life, a.released, g.tally, g.enemies[0].hp]);
  }
  for (let id = 0; id < 7; id++) {
    const s = Frost.initial(0);
    s.wins.fill(1);
    s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], id % 3, 1, 1);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    const foe = Art.contours.actor(() => Art.warrior(0, 0));
    const { hilt, buckler, secondBlade, footsteps, mantle } = hero.userData;
    const hands = [hilt, secondBlade ?? buckler];
    const joints = [...hands, mantle, ...footsteps.soles.map(({ leg }) => leg.ankle)];
    const shaft = hilt.children.find((o) => o.userData.nocked);
    const checks = id === 6 ? [curve] : id < 3 ? [[vec(0, 0.25), vec(0, [1.92, 1.87, 1.53][id])]] : [];
    if (id === 1 || id === 2) {
      const edge = Art.armaments.faces[id];
      checks.push([vec(0.012 - edge.x, edge.y), vec(edge.x - 0.003, edge.y)]);
    }
    function equipment() {
      if (id === 3) {
        const lines = hilt.userData.lines;
        const [a, b] = lines.map(o => vec(0, 1, 0).applyMatrix4(o.matrixWorld));
        check(a.distanceTo(b) < 1e-4 && Math.abs(lines[0].scale.y + lines[1].scale.y - 2.086) < 1e-5,
          "bowstring slipped");
        if (shaft.scale.x > 0.01) check(a.distanceTo(shaft.getWorldPosition(vec())) < 1e-4, "arrow detached");
        report.strings++;
      }
      if (id === 5) {
        const [a, b] = hands.map(o =>
          hilt.worldToLocal(vec(0, -Art.physique.body.forearm, 0).applyMatrix4(o.parent.matrixWorld)));
        check(Math.max(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) < 0.001 &&
          a.y - b.y > 0.288 && a.y - b.y < 0.98, "missed shaft", [a, b]);
        report.poles++;
      }
      if (checks.length) {
        const shell = Art.clearance.shell(hero);
        for (const tool of id === 6 ? hands : [hilt]) {
          const p = tool.getWorldPosition(vec()), q = tool.getWorldQuaternion(new T.Quaternion());
          for (const path of checks)
            check(Art.clearance.clear(shell, p, q, path), "metal crossed armour", [tool === hilt, shell.obstacle === buckler]);
          report.clearance++;
        }
      }
    }
    function drill(hz, source, exit, age, seek = 0) {
      const label = [id, hz, source, exit, age].join("/");
      where = label;
      const g = new Frost.World(structuredClone(s), (event, p) => {
        if (event === "backswing" && !p.crossing) S.windup(view, p);
        if (event === "contact") S.resolve(view, p);
      }, () => 0.49);
      const view = {
        hero, game: g, units: new Map(), t: 0, impactId: 0, quality: Art.detail,
        scene: new T.Scene(), timed() {}, fx: [], text: [], elapsed: 0, feedback: 0,
      };
      check(F.practice(g, 0, 0), "no practice");
      const e = g.enemies[0], h = g.h, dt = 1 / hz;
      g.intro = g.combo = 0;
      g.time = 1;
      Object.assign(h, { x: 0, z: 0, angle: 0, combo: 2 });
      Object.assign(e, { x: 0, z: 1.78, angle: Math.PI, cool: 9, ward: 0, buckler: null });
      g.sight = e;
      g.enemies = [e];
      view.units.set(e, foe);
      const project = () => {
        hero.userData.pose(F.pose(g), g.time, g);
        hero.updateMatrixWorld(true);
        const inv = hero.getWorldQuaternion(new T.Quaternion()).invert();
        return joints.map((joint) => ({
          p: hero.worldToLocal(joint.getWorldPosition(vec())),
          q: joint.getWorldQuaternion(new T.Quaternion()).premultiply(inv),
        }));
      };
      function draw(again = false) {
        const prior = state(g);
        view.t = g.time;
        foe.userData.pose(e, g.time, g);
        foe.updateMatrixWorld(true);
        const sample = project();
        if (again) {
          const repeat = project();
          sample.forEach(({ p, q }, i) => check(repeat[i].p.distanceTo(p) < 1e-5 &&
            repeat[i].q.angleTo(q) < 1e-5, "shift on a repeated draw", i));
          report.redraws++;
        }
        check(state(g) === prior, "render advanced the clock, inventory or damage");
        report.frames++;
        return sample;
      }
      draw();
      g.step(dt);
      draw();
      if (exit === "stride" || exit === "close") {
        const close = exit === "close", ticks = Math.round(hz * (close ? 1 / 6 : 0.1));
        if (close) g.direction(0, 1);
        else g.direction(-1, 0);
        let found;
        for (let i = 0; i < ticks; i++) {
          g.step(dt);
          found = draw(i === ticks - 1);
          if (close) equipment();
        }
        g.direction(0, 0);
        g.use(0, e);
        check(g.art.cut || g.art.volley.draw, "missed the running attack");
        const opening = draw(true);
        for (let i = 0; i < 3; i++) {
          const d = opening[i].p.distanceTo(found[i].p), angle = opening[i].q.angleTo(found[i].q);
          check(d < 0.001 && angle < 0.001, "snapped out of the last step", [i, d, angle]);
        }
        for (let i = 0; i < hz * 0.31 && !g.tally.hits; i++) {
          g.step(dt);
          draw();
          equipment();
        }
        check(g.tally.hits > 0, "late contact after the last step");
        report.steps++;
        report.cases++;
        return;
      }
      if (source === 0) g.use(0, e);
      else if (source === 4) {
        check(F.wind(g, e), "no charge");
        report.charges++;
      } else {
        check(FrostChannel.begin(g, source, "cast"), "no cast");
        report.casts++;
      }
      let before = draw();
      for (let i = 0; i < Math.round(age * hz); i++) {
        g.step(exit === "sweep" ? Math.min(dt, age - i * dt) : dt);
        before = draw();
      }
      if (exit === "sweep" || exit === "return") {
        const rear = exit === "sweep";
        if (rear) g.sight = null;
        check(F.wind(g, rear ? { x: h.x, z: h.z - 3 } : e), "missed the second wind-up");
        draw(true);
        if (!rear) {
          for (let i = 0; i < 9; i++) {
            g.step(dt);
            draw();
            equipment();
          }
        } else {
          g.step(0.032);
          const held = draw(), heading = hero.rotation.y;
          check(F.release(g), "no early release");
          const first = draw(true);
          check(Math.abs(Math.sin(0.5 * (hero.rotation.y - heading))) < 1e-5, "pivot on key-up");
          for (let i = 0; i < 2; i++)
            check(first[i].p.distanceTo(held[i].p) < 1e-5 && first[i].q.angleTo(held[i].q) < 1e-5,
              "dropped a blade on key-up");
          const c = g.art.assault, at = c.parts[0].wind - c.parts[0].half;
          for (let i = 0; i < 6; i++) {
            const previous = hero.rotation.y;
            g.step(at / 6);
            draw(true);
            check(Math.abs(Math.sin(0.5 * (hero.rotation.y - previous))) < 0.34, "instant reverse");
          }
          check(Math.abs(Math.sin(0.5 * (hero.rotation.y - c.angle))) < 1e-5, "late twin blade");
        }
        report.sweeps++;
        report.cases++;
        return;
      }
      const parry = exit === "parry", guard = exit === "guard" || parry;
      if (guard) {
        check(F.guard(g, e, "Shift"), "guard failed");
        report.guards++;
      } else {
        g.direction(0.11, -1);
        g.use(4);
        check(h.dash === 0.18, "roll failed");
        report.rolls++;
      }
      check(!g.art.volley.draw && !g.art.cut && !g.art.held && !FrostChannel.active(g), "stale action");
      let sample = draw(true);
      const shield = guard && FrostShieldRush.freeHand(id);
      for (let i = 0; i < joints.length; i++) {
        const d = sample[i].p.distanceTo(before[i].p), angle = sample[i].q.angleTo(before[i].q);
        if (!shield) {
          check(d < 1e-4 && angle < 1e-4, "instantaneous pose change", [i, d, angle]);
        } else if (!i) {
          // The point may turn to avoid a raised shield. The sword hand
          // must stay on the same mark throughout that correction.
          check(d < 0.001 && angle < 0.16, "abandoned the loaded wrist", [d, angle]);
        } else continue;
        report.start = Math.max(report.start, d);
        report.angle = Math.max(report.angle, angle);
      }
      equipment();
      if (seek) {
        // Keep identical action clocks and change only the presentation
        // time. A cold render of the same pose must give the same grip.
        g.time += seek;
        const jumped = draw(true)[0];
        const reference = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
        reference.userData.pose(F.pose(g), g.time, g);
        reference.updateMatrixWorld(true);
        const expected = reference.userData.hilt;
        const at = reference.worldToLocal(expected.getWorldPosition(vec()));
        const facing = expected.getWorldQuaternion(new T.Quaternion())
          .premultiply(reference.getWorldQuaternion(new T.Quaternion()).invert());
        check(at.distanceTo(jumped.p) < 0.0002 && facing.angleTo(jumped.q) < 0.0002,
          "stale grip after time jump", [seek, at.distanceTo(jumped.p), facing.angleTo(jumped.q)]);
        Art.release(reference);
        report.seeks++;
        report.cases++;
        return;
      }
      // A missile or spell already in flight remains live after a roll.
      let count = g.tally.hits;
      const live = g.art.volley.flying.length + g.art.casting.pending.length;
      for (let j = 1; j <= Math.ceil(0.176 * hz); j++) {
        where = label + " +" + j;
        g.step(dt);
        const next = draw(j === 2);
        check(g.tally.hits - count <= live && !g.art.cut && !g.art.volley.draw, "orphaned attack",
          [g.tally.hits - count, live, g.art.volley.flying.length, g.art.casting.pending.length]);
        equipment();
        if (shield && !parry && j * dt >= 0.08) {
          const board = FrostGuardFace.frame(g, true);
          check(board, "guard surface missing");
          const axis = vec(board.x, board.y, board.z).applyAxisAngle(vec(0, 1, 0), h.angle).add(vec(h.x, 0, h.z));
          const d = buckler.getWorldPosition(vec()).distanceTo(axis);
          const turn = new T.Quaternion().setFromEuler(new T.Euler(board.pitch, board.yaw, board.roll, "YXZ"));
          const twist = next[1].q.angleTo(turn);
          check(d < 0.001 && twist < 0.001, "shield missed the active contact plane", [d, twist, h.angle, h.x, h.z]);
          const ray = { x: j % 2 ? 0.276 : -0.168, z: 2, vx: 0, vz: -6 };
          const end = { x: h.x, z: h.z, angle: h.angle, board };
          const hit = FrostGuardFace.flight(g, ray, null, 0.25, 0.167, () => 1.34, 0, 1, 0, end);
          check(hit, "bolt missed a guarded board");
          const spark = S.intercept(hero, { block: { id, stop: hit.stop, rise: hit.stop.y, angle: 0 }, angle: 0 });
          check(spark && hero.userData.catchers.includes(spark.part), "spark on the wrong object");
          const centre = vec(ray.x, 1.34, ray.z - 1.5 * hit.fraction);
          const miss = Math.abs(centre.distanceTo(spark.world) - 0.167);
          check(miss < 0.019, "spark beyond the projectile", miss);
          report.spark = Math.max(report.spark, miss);
          report.shield = Math.max(report.shield, d);
          report.contacts++;
        }
        const d = next[0].p.distanceTo(sample[0].p), turn = next[0].q.angleTo(sample[0].q);
        check(d < 26 / hz && turn < 56 / hz, "delayed snap", [d, turn]);
        report.reach = Math.max(report.reach, d * hz);
        report.turn = Math.max(report.turn, turn * hz);
        sample = next;
        if (parry && j === Math.max(1, Math.round(hz * 0.039))) {
          g.hurt(15, e, "claw", e);
          check(g.tally.blocked === 1 && g.art.recoil > 0 && g.art.parried === 1, "failed early parry");
          const struck = draw(true), shift = struck[0].p.distanceTo(next[0].p);
          check(shift < 0.001 && struck[0].q.angleTo(next[0].q) < 0.16,
            "wrist jumped on parry", [shift, struck[0].q.angleTo(next[0].q)]);
          count = g.tally.hits;
          report.impact = Math.max(report.impact, shift);
          report.parries++;
          sample = struck;
          equipment();
        }
      }
      if (guard && !parry) {
        g.hurt(15, e, "claw", e);
        check(g.tally.blocked === 1 && g.art.recoil > 0, "failed parry");
        draw(true);
        report.hits++;
      }
      report.cases++;
    }
    for (const hz of [24, 60, 120]) {
      drill(hz, 0, "guard", hz === 60 ? 0.133 : 0.092);
      drill(hz, 0, "parry", hz === 60 ? 0.133 : 0.092);
      drill(hz, 0, "dodge", hz === 60 ? 0.183 : 0.071);
      drill(hz, 0, "stride", 0);
    }
    drill(40, 4, "dodge", 0.35);
    if (id === 0 || id === 6) drill(60, 0, "close", 0);
    if (id === 6) {
      drill(24, 0, "sweep", 0.155);
      drill(60, 0, "return", 0.05);
    }
    for (const dt of [-0.305, 0.421]) drill(40, 4, "dodge", 0.35, dt);
    for (const [i, at] of [0.083, 0.15, 0.133].entries()) drill(60, i + 1, "dodge", at);
    Art.release(hero);
    Art.release(foe);
  }
  check(
    report.cases === 130 && report.guards === 42 && report.parries === 21 && report.hits === 21 &&
    report.seeks === 14 && report.steps === 23 && report.sweeps === 2 &&
    report.contacts >= 90 && report.poles >= 190 && report.strings >= 180 &&
    report.clearance >= 1000 && report.redraws >= 300 && report.frames >= 2900,
    "incomplete interruption coverage",
    report,
  );
  return report;
}

desktop(
  "cancel-rigs",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.log("Interrupted grips", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 240000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
