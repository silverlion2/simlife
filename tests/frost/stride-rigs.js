"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

// Measure the assembled boots, not the ideal targets. The lowest point
// moves from heel to toe. Remove that point's offset along the sole to
// measure skidding separately from a legitimate roll around the ankle.
async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const game = new Frost.World(Frost.initial(0), () => {}, () => 0.3812);
  if (!game.enter(0, 1, -1, true)) throw Error("setup");
  const point = new THREE.Vector3();
  const rows = [];
  function measure(sole, scale) {
    const { leg, rim } = sole;
    const foot = leg.ankle.matrixWorld;
    const m = foot.elements;
    let y = Infinity, x, z, heel;
    for (let j = 0; j < rim.length; j += 2) {
      point.set(0, rim[j + 1], rim[j]).applyMatrix4(foot);
      if (!j) heel = point.y / scale;
      if (point.y >= y) continue;
      y = point.y;
      x = (point.x + m[2] * rim[j]) / scale;
      z = (point.z - m[0] * rim[j]) / scale;
    }
    const hip = leg.thigh.getWorldPosition(new THREE.Vector3());
    const knee = leg.shin.getWorldPosition(new THREE.Vector3());
    const ankle = leg.ankle.getWorldPosition(new THREE.Vector3());
    const height = hip.y / scale;
    const flex = hip.sub(knee).angleTo(point.subVectors(knee, ankle));
    return { x, z, heel, height, gap: y / scale, flex, knee, ankle };
  }

  for (const hero of [true, false]) {
    const actor = hero
      ? FrostView.prototype.forgeKnight.call({ game }, game.s.equip)
      : Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 1 }));
    const { footsteps, pose } = actor.userData;
    const { state, soles } = footsteps;
    const scale = actor.scale.y;
    let clock = 0;
    for (const hz of [30, 60, 120]) {
      const row = {
        hero, hz, frames: 0, strikes: 0, drift: 0, flex: 0, heel: 0,
        stopFlex: 0, stopAir: 0, stopTravel: 0, stopRise: 0, pivotDrift: 0, pivotFlex: 0, turnTravel: 0, narrow: 1,
      };
      for (const [end, yaw] of [[0.75, 0], [0.84, 0], [0.93, 0], [0.9, Math.PI], [0.8, Math.PI / 2]]) {
        const u = {
          ...(hero ? game.h : game.enemies[0]),
          kind: hero ? -1 : 0, x: 0, z: 0, angle: 0, walk: 0, swing: 0, hp: 100,
        };
        const stop = Math.round(end * hz);
        const distance = (hero ? 6.16 : 2.36) / hz;
        let previous;
        for (let j = 0; j <= stop + 0.41 * hz; j++) {
          const at = j / hz, time = clock + at;
          const after = j > stop;
          if (after) u.angle = yaw;
          if (j && (!after || yaw)) {
            u.walk += 13 / hz;
            u.x += distance * Math.sin(u.angle);
            u.z += distance * Math.cos(u.angle);
          }
          const check = (ok, what, detail = "") => {
            if (!ok) throw Error([hero ? "hero" : "guard", hz, end, yaw, j, what, detail].join(" "));
          };
          pose(u, time, game);
          actor.updateMatrixWorld(true);
          const boots = soles.map((s) => measure(s, scale));
          let loaded = 0, strikes = 0;
          for (const [k, b] of boots.entries()) {
            const f = state.feet[k];
            check(Math.abs(b.gap - f.clearance - 0.011) < 0.0001, "sole missed floor", b.gap);
            b.down = f.down;
            if (b.down) loaded++;
            if (f.strike) {
              check(b.down && b.gap < 0.012, "strike above floor");
              check(Math.hypot(b.x - f.stampX / scale, b.z - f.stampZ / scale) < 0.001, "misplaced print");
              strikes++;
            }
            if (!j) continue;
            const a = previous[k];
            const travel = a.ankle.distanceTo(b.ankle) / scale;
            const flex = Math.abs(a.flex - b.flex);
            if (a.down && b.down) {
              const slip = Math.hypot(a.x - b.x, a.z - b.z);
              if (after && yaw) row.pivotDrift = Math.max(row.pivotDrift, slip);
              else row.drift = Math.max(row.drift, slip);
            }
            if (after && !yaw) {
              row.stopFlex = Math.max(row.stopFlex, flex);
              row.stopTravel = Math.max(row.stopTravel, travel);
              row.stopRise = Math.max(row.stopRise, Math.abs(a.height - b.height));
            } else if (after) {
              row.pivotFlex = Math.max(row.pivotFlex, flex);
              row.turnTravel = Math.max(row.turnTravel, travel);
            } else if (at > 0.25) {
              if (b.ankle.z < u.z - 0.08 * scale) row.heel = Math.max(row.heel, b.heel);
              row.flex = Math.max(row.flex, b.flex);
            }
          }
          row.narrow = Math.min(row.narrow, boots[0].knee.distanceTo(boots[1].knee) / scale);
          if (after && !yaw && !loaded) row.stopAir = Math.max(row.stopAir, (j - stop) / hz);
          check(strikes < 2, "double footfall");
          if (strikes || j === stop + 2) {
            pose(u, time, game);
            actor.updateMatrixWorld(true);
            check(state.freeze && state.feet.every((f) => !f.strike), "step on frozen frame");
            for (const [k, s] of soles.entries()) {
              const delta = s.leg.ankle.getWorldPosition(point).distanceTo(boots[k].ankle);
              check(delta < 1e-7, "ankle moved on frozen frame", delta);
            }
          }
          previous = boots;
          row.strikes += strikes;
          row.frames++;
        }
        clock += 2;
      }
      rows.push(row);
    }
    // Interrupt a cutback with a body blow. Run both the planted
    // flinch and the sliding, two-step recovery through repeated poses
    // at exactly the same instant, as on a hit stop or a tape seek.
    for (const shove of [0, 11.74]) {
      const u = {
        ...(hero ? game.h : game.enemies[0]),
        kind: hero ? -1 : 0, x: 0, z: 0, angle: 0, walk: 0, swing: 0, hp: 100,
      };
      const joints = [actor.userData.hilt, ...soles.flatMap(({ leg }) => [leg.thigh, leg.shin, leg.ankle])];
      const hit = { defender: hero, force: 1.13, side: 0.83, forward: -0.45, yaw: 1 };
      let checks = 0;
      for (let j = -31; j <= 29; j++) {
        const age = j / 60;
        const t = clock + age;
        if (j < 0) {
          u.angle = j < -5 ? 0 : Math.PI;
          u.walk += 0.2;
          u.z += Math.cos(u.angle) * scale * (hero ? 6.16 : 2.36) / 60;
        } else {
          if (!j) FrostPhysics.kick(u, 1.1, 0.94, 0.41, -0.275, 1.18);
          else FrostPhysics.decay(u, 1 / 60);
          u.reaction = age < 0.24 ? { hit, span: 0.24, life: 0.24 - age } : null;
          u.knockX = scale * shove * Math.exp(-FrostPhysics.drag * age);
          u.x = (scale * shove - u.knockX) / FrostPhysics.drag;
        }
        pose(u, t, game);
        if (j < 0) continue;
        if (state.catch) checks++;
        actor.updateMatrixWorld(true);
        const before = joints.map((joint) => joint.matrixWorld.clone());
        const count = state.steps;
        for (let n = 0; n < 2; n++) {
          pose(u, t, game);
          actor.updateMatrixWorld(true);
          if (!state.freeze || state.steps !== count || state.feet.some((f) => f.strike || f.scuff))
            throw Error("a repeated impact printed or sounded a footfall");
          for (const [i, joint] of joints.entries()) {
            if (!before[i].equals(joint.matrixWorld))
              throw Error(["impact advanced", hero, shove, j, n, i].join(" "));
          }
        }
      }
      if (shove && checks < 10) throw Error("missing catch step");
      clock += 2;
    }
    Art.release(actor);
  }
  return rows;
}

desktop("stride-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  const page = await open();
  const rows = await page.evaluate(inspect);
  for (const r of rows) {
    const id = (r.hero ? "hero " : "guard ") + r.hz;
    assert(r.strikes >= 15 && r.frames >= 180, id + " incomplete cycle");
    assert(r.drift < 0.0001, id + " dragged a loaded foot");
    assert(r.pivotDrift < 0.0001, id + " skated through a reversal");
    assert(r.narrow > 0.285, id + " knees crossed");
    assert(r.flex > (r.hero ? 1.83 : 1.58), id + " straight swing knee");
    assert(r.heel > (r.hero ? 0.5 : 0.317), id + " missed heel recovery");
    assert(r.stopAir < 0.045, id + " suspended after braking");
    assert(r.stopRise * r.hz < 2.11, id + " belt popped up before impact");
    assert(r.stopTravel * r.hz < 5.87 && r.stopFlex * r.hz < 19.5, id + " snapped back into guard");
    assert(r.turnTravel * r.hz < 18.54 && r.pivotFlex * r.hz < 25.72, id + " pivot snapped");
  }
  console.table(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) =>
    [k, typeof v === "number" ? Math.round(v * 10000) / 10000 : v]))));
  check();
}, { rig: true, timeout: 150000 }).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
