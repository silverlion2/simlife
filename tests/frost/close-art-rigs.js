"use strict";
// Charge from the close guard and let go on the exact input boundary.
// Compare the same two wrists before and after each command, even when
// the target starts behind the character or a second cut is available.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const F = FrostFencing,
    R = FrostRhythm,
    T = THREE;
  Art.configure(false);
  Art.detail = "fine";
  const report = {
    casts: 0,
    waves: 0,
    handovers: 0,
    multi: 0,
    frames: 0,
    stills: 0,
    checks: 0,
    soles: 0,
    held: 0,
    seams: 0,
    slip: 0,
    feet: 0,
    rates: {},
  };
  const ensure = (v, msg, at) => {
    if (!v) throw Error(msg + " " + JSON.stringify(at));
  };
  const vec = () => new T.Vector3(),
    basis = () => new T.Matrix4(),
    turn = (m) => new T.Quaternion().setFromRotationMatrix(basis().extractRotation(m));
  const from = vec(),
    to = vec(),
    a = vec(),
    b = vec(),
    c = vec(),
    spot = vec(),
    ray = new T.Ray(),
    broad = new T.Box3(),
    local = new T.Box3(),
    inverse = basis();
  // Use chords inside the actual tapered sabers. The flare at the last
  // 29 mm is the point, where a normal contact is allowed to embed.
  const edge = [
    [0, 0.296, 0],
    [0.017, 0.735, 0],
    [-0.064, 1.027, 0],
    [-0.171, 1.186, 0],
  ].map((p) => vec().set(...p));
  for (const id of [0, 1, 2, 6]) {
    const s = Frost.initial(0);
    s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], id % 3, 1, 1);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    const { hilt, secondBlade, buckler, hitSurface, footsteps } = hero.userData;
    const wrists = [hilt, secondBlade ?? buckler];
    const blades = secondBlade ? [hilt, secondBlade] : [hilt];
    const { parts, geom } = hitSurface;
    const boots = footsteps.soles.map(({ leg }) =>
      parts.filter(({ joint }) => {
        for (let p = joint; p; p = p.parent) if (p === leg.ankle) return true;
        return false;
      }),
    );
    const body = parts
      .filter((p) => !blades.includes(p.joint) && geom.attributes.finish.getX(p.offset / 3) !== 2)
      .map((p) => ({
        box: new T.Box3().setFromArray(p.p),
        joint: p.joint,
        start: p.indexStart,
        end: p.indexStart + p.indexCount,
      }));
    function shaft(tool, low, high, margin, shorten, at) {
      from.copy(low).applyMatrix4(tool.matrixWorld);
      to.copy(high).applyMatrix4(tool.matrixWorld);
      const limit = from.distanceTo(to) - shorten;
      broad.setFromPoints([from, to]);
      ray.origin.copy(from).applyMatrix4(inverse);
      ray.direction.subVectors(to, from).transformDirection(inverse);
      const { position } = geom.attributes;
      const index = geom.index.array;
      report.checks++;
      for (const { box, joint, start, end } of body) {
        if (!broad.intersectsBox(local.copy(box).applyMatrix4(joint.matrixWorld))) continue;
        for (let j = start; j < end; j += 3) {
          a.fromBufferAttribute(position, index[j]);
          b.fromBufferAttribute(position, index[j + 1]);
          c.fromBufferAttribute(position, index[j + 2]);
          if (!ray.intersectTriangle(a, b, c, false, spot)) continue;
          const distance = ray.origin.distanceTo(spot) * hero.scale.x;
          if (distance >= margin && distance <= limit)
            throw Error("weapon crossed body " + [...at, tool === hilt ? 0 : 1, distance]);
        }
      }
    }
    const low = vec(),
      high = vec();
    function bladesClear(at) {
      if (id === 6) {
        for (const tool of blades)
          for (let i = 1; i < edge.length; i++) shaft(tool, edge[i - 1], edge[i], 0, i === 3 ? 0.029 : 0, at);
        return;
      }
      shaft(hilt, low.set(0, 0, 0), high.set(0, [1.92, 1.87, 1.53][id], 0), 0.25, 0, at);
      if (id) {
        const { x, y } = Art.armaments.faces[id];
        shaft(hilt, low.set(-x, y, 0), high.set(x, y, 0), 0.012, 0.003, at);
      }
    }
    function drill(hz, duration, behind, yaw) {
      const where = [id, hz, duration, behind, yaw];
      const dt = 1 / hz;
      const events = [];
      const g = new Frost.World(
        JSON.parse(JSON.stringify(s)),
        (name, p) => {
          if (name === "warArt") events.push(p);
        },
        () => 0.53,
      );
      ensure(F.practice(g, 0, 1), "practice", where);
      const h = g.h,
        e = g.enemies[0],
        dir = behind ? -1.35 : 1.35;
      Object.assign(h, { x: 0, z: 0, angle: yaw });
      Object.assign(e, {
        x: Math.sin(yaw) * dir,
        z: Math.cos(yaw) * dir,
        cool: 4,
        angle: yaw + (behind ? 0 : Math.PI),
        kind: 0,
        buckler: null,
      });
      const aim = { x: 8 * Math.sin(yaw), z: 8 * Math.cos(yaw) };
      g.sight = behind ? null : e;
      g.lock = null;
      g.enemies = [e];
      let previous = null;
      const rate = (report.rates[hz] ??= { shift: 0, turn: 0 });
      function sample(label, stationary = false, freeze = false) {
        const u = F.pose(g),
          time = g.time,
          at = [...where, label, time];
        const pose = () => {
          hero.userData.pose(u, time, g);
          hero.updateMatrixWorld(true);
          inverse.copy(hero.matrixWorld).invert();
          return wrists.map((j) => inverse.clone().multiply(j.matrixWorld));
        };
        const curr = pose();
        if (freeze) {
          const repeat = pose();
          for (const [i, m] of curr.entries())
            ensure(
              m.elements.every((v, j) => Math.abs(v - repeat[i].elements[j]) < 1e-5),
              "moving on pause",
              [...at, i],
            );
          report.stills++;
        }
        if (previous)
          for (let j = 0; j < 2; j++) {
            const m = curr[j],
              old = previous[j];
            const d = from.setFromMatrixPosition(m).distanceTo(to.setFromMatrixPosition(old));
            const arc = turn(m).angleTo(turn(old));
            if (stationary) {
              ensure(d < 0.001 && arc < 0.001, "input jump", [...at, j, d, arc]);
              report.slip = Math.max(report.slip, d);
              report.seams++;
            } else {
              const [shift, rotation] = { 24: [1.49, 2.86], 40: [0.94, 1.94], 120: [0.41, 0.71] }[hz];
              ensure(d < shift && arc < rotation, "abrupt stroke", [...at, j, d, arc]);
              rate.shift = Math.max(rate.shift, d);
              rate.turn = Math.max(rate.turn, arc);
            }
          }
        for (const [j, foot] of boots.entries()) {
          const y = Art.motion.support(foot) / hero.scale.y;
          const drift = Math.abs(y - footsteps.state.feet[j].clearance - 0.011);
          ensure(drift < 0.001, "heel left ground", [...at, j, y, drift]);
          report.feet = Math.max(report.feet, drift);
          report.soles++;
        }
        bladesClear(at);
        previous = curr;
        report.frames++;
      }
      sample("ready");
      ensure(F.wind(g, aim), "windup", where);
      sample("held", true, true);
      // End just short of automatic release. Crossing the exact threshold
      // must not add a second gesture on the first free pose.
      const cap = F.forms[id].wind;
      const hold = duration === 1 ? cap - 1e-7 : duration;
      while (g.art.elapsed < hold - 1e-8 && g.art.held) {
        g.step(Math.min(dt, hold - g.art.elapsed));
        sample("windup");
        report.held++;
      }
      const before = g.tally.hits;
      if (duration === 1) g.step(2e-7);
      else ensure(F.release(g), "loose", where);
      sample("released", true, true);
      const event = events[0];
      ensure(
        events.length === 1 &&
          g.art.strikes === 1 &&
          Math.abs(event.charge - Math.min(1, duration / cap)) < 1e-6,
        "changed charge",
        where,
      );
      report.casts++;
      if (id === 6) {
        ensure(
          g.art.assault?.parts.length === (duration === 1 ? 5 : duration >= 0.55 ? 4 : 3),
          "flurry count",
          where,
        );
        report.multi++;
      } else {
        ensure(g.tally.hits - before === Number(F.covers(event, e)), "wave missed on release", [
          ...where,
          g.tally.hits - before,
          event,
        ]);
        report.waves++;
      }
      const end = (g.art.assault?.life ?? 0.425) + dt;
      for (let j = 1; j <= Math.ceil(hz * end); j++) {
        g.step(dt);
        R.tick(g, dt, dt);
        sample("strike", false, j === Math.ceil(hz * 0.117));
        if (!behind && !g.art.assault && h.cd[0] <= 0) {
          R.strike(g, null, true, 0);
          ensure(g.art.cut?.id === id, "could not chain", where);
          sample("follow", true, true);
          report.handovers++;
          break;
        }
      }
    }
    for (const hz of [24, 40, 120])
      for (const duration of [0, 0.165, 0.55, 1]) {
        drill(hz, duration, false, 0);
        if (hz !== 24) drill(hz, duration, true, Math.PI);
      }
    Art.release(hero);
  }
  ensure(
    report.casts === 80 &&
      report.waves === 60 &&
      report.handovers === 48 &&
      report.multi === 20 &&
      report.stills === 288,
    "coverage",
    report,
  );
  return report;
}
desktop(
  "close-art",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Charged thrust, sweep, maul and paired flurry", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
