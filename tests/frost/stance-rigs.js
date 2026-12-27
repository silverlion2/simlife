"use strict";
// Exercise the load transfer with and without a belt joint on the same
// live rig. Keep the original weapon, shield and planted foot trajectories.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  const T = THREE;
  const report = {
    poses: 0,
    exchanges: 0,
    stops: 0,
    holds: 0,
    falls: 0,
    reach: 0,
    drift: 0,
    gap: 0,
    panel: 1,
    sole: 0,
    bend: 0,
    travel: 0,
    stopsHeld: 0,
    lift: 0,
  };
  const hip = new T.Vector3(),
    anchor = hip.clone(),
    delta = hip.clone(),
    point = hip.clone(),
    local = new T.Matrix4(),
    frame = local.clone();
  let where;
  function check(ok, key, value = "") {
    if (!ok) throw Error([where, key, value].join(" "));
  }
  function branch(child, roots) {
    for (let j = child; j; j = j.parent) if (roots.includes(j)) return true;
    return false;
  }
  function rigs(build) {
    // Omit the optional spine argument on the reference. Both models
    // still run the full authored pose and ankle solver independently.
    const actor = build(),
      bind = Art.footing.bind;
    let ref;
    try {
      Art.footing.bind = (m, root, legs) => bind(m, root, legs);
      ref = build();
    } finally {
      Art.footing.bind = bind;
    }
    const rig = actor.userData;
    const {
      hilt,
      hitSurface: { parts },
      footsteps: { soles },
    } = rig;
    const upper = hilt.parent.parent.parent;
    const belt = upper.userData.flaps.map((panel) => panel.position.clone());
    const panels = parts.filter(({ joint }) => branch(joint, upper.userData.flaps));
    const shoes = soles.map(({ leg }) => parts.filter(({ joint }) => branch(joint, [leg.ankle])));
    const bones = soles.flatMap(({ leg }) => [leg.thigh, leg.shin, leg.ankle]);
    check(panels.length && shoes.every((p) => p.length), "missing shells");
    const tracks = ({ userData: r }) =>
      [
        r.hilt.parent.parent.parent.parent,
        r.hilt.parent.parent.parent,
        r.hilt.parent.parent,
        r.hilt.parent,
        r.hilt,
        r.guardPlate || r.buckler,
        ...r.footsteps.soles.map(({ leg }) => leg.ankle),
      ].filter(Boolean);
    const actual = tracks(actor),
      target = tracks(ref);
    const locks = [...bones, ...upper.userData.flaps, hilt];
    const seat = () => hip.copy(bones[0].position).lerp(bones[3].position, 0.5);
    function step(u, t, g, held = false) {
      const prev = held ? locks.map((o) => o.matrixWorld.clone()) : null;
      for (const m of [actor, ref]) {
        m.userData.pose(u, t, g);
        m.updateMatrixWorld(true);
      }
      report.poses++;
      for (const [i, panel] of upper.userData.flaps.entries()) {
        const rise = belt[i].distanceTo(panel.position);
        check(rise < 0.036, "tasset left its suspension", rise);
        report.lift = Math.max(report.lift, rise);
      }
      for (let i = 0; i < actual.length; i++) {
        const drift = Math.max(
          ...actual[i].matrixWorld.elements.map((x, j) => Math.abs(x - target[i].matrixWorld.elements[j])),
        );
        report.drift = Math.max(report.drift, drift);
        check(drift < 1e-5, "blade, shield or boot changed trajectory", drift);
      }
      if (prev) {
        for (let k = 0; k < locks.length; k++) {
          const drift = Math.max(
            ...prev[k].elements.map((x, j) => Math.abs(x - locks[k].matrixWorld.elements[j])),
          );
          check(drift < 1e-5, "held frame advanced", [k, drift]);
        }
        report.holds++;
      }
      const y = soles[0].hip.y;
      anchor.set(0, y, 0).applyQuaternion(upper.quaternion).add(upper.position);
      const gap = anchor.distanceTo(seat());
      const travel = delta.set(0, y, 0).distanceTo(hip);
      report.gap = Math.max(report.gap, gap);
      report.travel = Math.max(report.travel, travel);
      check(gap < 0.248, "belt left pelvis", gap);
      const width = soles[0].hip.distanceTo(soles[1].hip);
      check(Math.abs(bones[0].position.distanceTo(bones[3].position) - width) < 1e-5, "widened stance");
      for (const [i, p] of soles.entries()) {
        const { thigh, shin, ankle } = p.leg;
        const span = (a, b) =>
          a.getWorldPosition(point).distanceTo(b.getWorldPosition(delta)) / actor.scale.y;
        check(
          Math.abs(span(thigh, shin) - p.l1) < 1e-5 && Math.abs(span(shin, ankle) - p.l2) < 1e-5,
          "scaled bone",
        );
        const extension = span(thigh, ankle) / (p.l1 + p.l2);
        check(extension < 1, "hyperextension", extension);
        report.reach = Math.max(report.reach, extension);
        report.bend = Math.max(report.bend, shin.rotation.x);
        const error = Math.abs(
          Art.motion.support(shoes[i]) / actor.scale.y - rig.footsteps.state.feet[i].clearance - 0.011,
        );
        check(error < 0.001, "lifted sole", error);
        report.sole = Math.max(report.sole, error);
        local.copy(thigh.matrixWorld).invert();
        for (const shell of panels) {
          frame.multiplyMatrices(local, shell.joint.matrixWorld);
          for (let j = 0; j < shell.p.length; j += 3) {
            point.fromArray(shell.p, j).applyMatrix4(frame);
            if (point.y < -0.121 && point.y > -0.91 * p.l1)
              report.panel = Math.min(report.panel, Math.hypot(point.x, point.z));
          }
        }
        check(report.panel > 0.078, "panel crossed thigh", report.panel);
      }
      return travel;
    }
    function stop(u, t, g) {
      const before = seat().clone();
      u.cut = null;
      u.swing = 0;
      const w = step(u, t, g);
      const backwards = Math.hypot(hip.x - before.x, hip.z - before.z);
      check(backwards < 0.03, "instant recoil", backwards);
      report.stopsHeld = Math.max(report.stopsHeld, w);
      step(u, t + 0.038, g);
      step(u, t + 0.038, g, true);
      const end = step(u, t + 0.113, g);
      check(end < 1e-5, "weight not released", end);
      report.stops++;
    }
    function fall(u, t, g) {
      const ankle = (l) => upper.parent.worldToLocal(l.ankle.getWorldPosition(new T.Vector3()));
      const last = soles.map((p) => ankle(p.leg));
      for (const fall of [0.000001, 0.213]) {
        rig.pose({ ...u, hp: 0, walk: 0, fall }, t + fall, g);
        actor.updateMatrixWorld(true);
        for (const [i, p] of soles.entries()) {
          if (fall < 0.001) check(ankle(p.leg).distanceTo(last[i]) < 0.0001, "hip jumped at collapse");
          else check(p.leg.thigh.position.equals(p.hip), "collapse retained a brace");
        }
      }
      report.falls++;
    }
    return {
      step,
      stop,
      fall,
      drop() {
        Art.release(actor);
        Art.release(ref);
      },
    };
  }
  for (const id of [0, 1, 2]) {
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.38,
    );
    g.enter(0, 1, -1, true);
    g.s.equip[0] = FrostArsenal.styled(g.s.equip[0], id, id);
    const r = rigs(() => FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip));
    // On the opening diagonal the right knee crosses under both
    // tassets. Keep the hinge attached through the spell and release.
    const angle = -2.285;
    for (let i = 1; i <= 12; i++) {
      where = ["running", id, i].join("/");
      g.time = i / 40;
      const distance = 6.14 * g.time;
      const u = {
        ...g.h,
        x: Math.sin(angle) * distance,
        z: 4 + Math.cos(angle) * distance,
        angle,
        walk: 12 * g.time,
        swing: 0.32 - g.time,
        combo: 0,
        cast: 2,
      };
      r.step(u, g.time, g);
      if (i === 4) r.step(u, g.time, g, true);
    }
    for (const [j, combo] of [2, 1, 0, 2, 2, 2].entries()) {
      const cut = FrostMelee.timeline(id, combo, 0.59, j === 3);
      const span = [24, 17, 16, 27, 40, 30][j];
      const u = { ...g.h, combo, angle: 0, walk: 0, x: 0, z: 0 };
      for (let i = -1; i <= span; i++) {
        where = ["hero", id, j, i].join("/");
        cut.age = Math.max(0, i / span) * cut.life;
        u.cut = i < 0 || i === span ? null : cut;
        u.swing = u.cut ? cut.life - cut.age : 0;
        g.time = 1 + j * 2 + cut.age + (i < 0 ? -0.02 : 0);
        const weight = r.step(u, g.time, g);
        if (j >= 4 && i / span > 0.394) {
          check(weight > 0.08, "no lead into overhead", weight);
          r.step(u, g.time, g, true);
          if (j === 4) r.stop(u, g.time, g);
          else r.fall(u, g.time, g);
          break;
        }
      }
    }
    r.drop();
  }
  for (const z of [0, 1, 2])
    for (const kind of [0, 1]) {
      const state = Frost.initial(0);
      state.wins = [2, 2, 2];
      const g = new Frost.World(
        state,
        () => {},
        () => 0.43,
      );
      check(FrostFencing.practice(g, z, 2), "practice");
      const u = g.enemies[kind];
      g.enemies = [u];
      g.intro = 0;
      g.time = 0.5;
      Object.assign(u, { x: 0, z: 0, angle: 0, buckler: null, cool: 1.7 });
      Object.assign(g.h, { x: 0.17, z: 1.623, angle: Math.PI });
      const r = rigs(() => Art.contours.actor(() => Art.warrior(kind, z)));
      const dt = 1 / [24, 40, 60][z];
      r.step(u, g.time, g);
      g.crossfire(u, { x: -1.37, z: -1.3 });
      let peak = 0;
      for (let i = 0; i <= Math.ceil(0.48 / dt); i++) {
        where = ["stun", z, kind, i].join("/");
        if (i === 4) {
          u.strain = FrostImpact.limit(u) - 0.001;
          g.hit(u, 7, "blade", g.h, 1);
        }
        peak = Math.max(peak, r.step(u, g.time, g));
        if (i === 7) r.step(u, g.time, g, true);
        g.step(dt);
      }
      check(peak > 0.25, "no brace under broken guard", peak);
      report.exchanges++;
      r.drop();
    }
  check(report.lift > 0.02, "did not exercise moving tassets");
  return report;
}

desktop(
  "stance",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Planted lunges and staggered hips", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
