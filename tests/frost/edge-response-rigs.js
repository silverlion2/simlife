"use strict";
// Exercise a real first-day weapon, practice AI, socketed armour, contact
// meshes and the F3 pose tape. A silent control repeats every command.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE, tape = FrostRewind, FX = FrostFX;
  const totals = {
    cuts: 0, hits: 0, poses: 0, sparks: 0, soft: 0, seeks: 0,
    sole: 9, drift: 0, head: 0, plane: 0, feet: 9, grip: 0,
    lids: 0, jaw: 0, blocked: 0, split: 0, binds: 0,
  };
  const joints = new Set(), materials = new Set(), sides = new Set();
  const near = (a, b) => Math.abs(a - b) < 0.00001;
  const match = (a, b) => a.elements.every((v, i) => near(v, b.elements[i]));
  let where;
  function check(ok, why, value = "") {
    if (!ok) throw Error([where, why, JSON.stringify(value)].join(" "));
  }

  function play(spec, graphics) {
    const [arm, kind, combo, yaw, rate, feedback, bare, guarded] = spec;
    const dt = 1 / rate, fast = rate === 24;
    const hits = [], history = [], flashes = [];
    let view, rig, u, neighbor, overhead, boots, expression, calls = 0;
    function event(key, p) {
      if (graphics && key === "backswing") FX.surface.windup(view, p);
      if (guarded && key === "shieldHit") {
        hits.push([g.time, key, p.broken, p.n, p.point.x, p.point.y, p.point.z]);
        if (!graphics) return;
        const before = JSON.stringify([p.point, u.shocks, u.buckler]);
        FX.contact.event(view, key, p);
        const q = FX.contact.measured(p.point);
        check(q?.edgeHit && q.garment === FrostBulwark.styles[0].name, "missing raised guard");
        const spot = FX.surface.edges.get(q);
        check(rig.guardPieces.includes(spot.part), "touch passed through shield");
        check(!rig.contactMarks?.has(p.point), "board kicked the arm twice");
        check(before === JSON.stringify([p.point, u.shocks, u.buckler]), "changed guard simulation");
        check(view.rewindImpact?.kind === (p.broken ? "盾裂" : "击盾"), "lost shield replay");
        if (p.broken) totals.split++;
        totals.blocked++;
        return;
      }
      if (key !== "contact" || p.defender || !["blade", "cross"].includes(p.source)) return;
      check(!guarded, "raised shield let a cut through");
      hits.push([g.time, p.source, p.n, p.lethal, p.material, p.point.x, p.point.y, p.point.z]);
      if (!graphics) return;
      const before = JSON.stringify([p.point, u.shocks, p.material]);
      const start = view.fx.length;
      FX.contact.event(view, key, p);
      check(before === JSON.stringify([p.point, u.shocks, p.material]), "contact altered simulation");
      const q = FX.contact.measured(p.point), mark = rig.contactMarks?.get(p.point);
      check(q?.edgeHit && q.garment && mark?.point === q, "missing skin contact", p.source);
      const spot = FX.surface.edges.get(q);
      check(spot === rig.hitSurface.spot && mark.side === spot.part.site.side, "wrong socket");
      check(q.elastic === FrostPhysics.surfaces[q.material][0], "wrong acoustic material");
      check(near(Math.hypot(q.nx, q.ny, q.nz), 1), "bad normal");
      check(near(q.x, spot.world.x) && near(q.y, spot.world.y) && near(q.z, spot.world.z), "displaced hit");
      if (mark.side) {
        check(q.garment.startsWith(mark.side > 0 ? "左" : "右"), "side mismatch", q.garment);
        sides.add(mark.side);
      }
      check(!p.gap || !q.garment.endsWith("甲"), "gone plate was struck", q.garment);
      if (bare) {
        check(p.gap && p.local === 0, "no central opening");
        check(mark.joint === "head", "descending stroke missed crown", q.garment);
        check(!neighbor.userData.hitSurface.spot, "contact transferred to adjacent guard");
        overhead = spot.world.clone();
        totals.head++;
      }
      const local = view.fx.slice(start);
      const burr = local.filter((f) => f.o.renderOrder === 6);
      check(burr.length <= 1, "duplicate contact flash");
      const hard = q.elastic > 0.18 && q.material !== "bone";
      if (hard) {
        check(burr.length === 1, "missing flash", q.garment);
        const f = burr[0];
        check(f.o.material.depthTest && !f.o.material.depthWrite, "flash visible through armour");
        check(!f.o.geometry.attributes.position.version, "static flash was re-uploaded");
        const detached = p.part != null && rig.plates.get(p.part)?.node === spot.joint;
        check(!!spot.released === detached, "wrong fitting released");
        flashes.push({ f, spot, release: detached || p.lethal });
        totals.sparks++;
      } else {
        check(!burr.length, "leather, bone or cloth ignited", q.material);
        check(local.some(({ o }) => o.material?.blending === T.NormalBlending), "luminous debris");
        totals.soft++;
      }
      const returnForce = view.hero.userData.hiltImpact?.get(g.h.grip);
      if (!feedback) check(!view.hold && !view.impulse && returnForce == null, "feedback off");
      else if (p.force >= 0.48) {
        const maximum = (p.broken ? 0.189 : p.lethal || p.crit ? 0.124 : 0.069) * 1.53 * 1.57;
        check(view.impulse?.amount > 0 && view.impulse.amount <= maximum, "unbounded camera");
        check(view.hold >= 0 && view.hold <= 0.096, "unbounded stop");
        if (g.h.grip?.t === 0) {
          const motion = FrostFoley.stroke(p.point, q, null);
          check(near(returnForce, FrostLimbs.recoil(p.point, q.elastic, motion.closing)), "wrong return force");
          totals.grip++;
        }
      }
      check(view.rewindImpact?.garment === q.garment && view.rewindImpact.material === q.material, "F3 label");
      joints.add(mark.joint);
      materials.add(q.material);
      totals.hits++;
    }
    const g = new Frost.World(Frost.initial(0), event, () => {
      calls++;
      return 0.594;
    });
    const writ = FrostWrit.open(g);
    writ.blade = arm;
    check(FrostWrit.confirm(g, writ), "starter equipment");
    check(FrostFencing.practice(g, 0, guarded ? 7 : 2), "practice");
    g.intro = 0;
    u = g.enemies[kind];
    g.enemies = [u];
    Object.assign(u, { x: 0, z: 0, angle: yaw, cool: 5, dents: bare ? 3 : 0 });
    if (!guarded) Object.assign(u, { stun: 1, buckler: null });
    else if (guarded === "split") u.buckler.hp = 1;
    Object.assign(g.h, { x: 0, z: arm === 5 ? 1.65 : 1.88, angle: Math.PI, combo: combo ? combo - 1 : 2 });
    g.combo = combo ? 0.93 : 0;
    g.sight = u;
    function pose() {
      view.t = g.time;
      rig.pose(u, g.time, g);
      view.hero.userData.pose(FrostFencing.pose(g), g.time, g);
      view.scene.updateMatrixWorld(true);
      if (overhead && arm === 0) {
        const point = view.hero.userData.hilt.worldToLocal(overhead);
        check(Math.abs(point.z) < 0.008 && Math.abs(point.x) < 0.293 && point.y > 0.42 && point.y < 1.953,
          "contact outside blade plane", point.toArray());
        totals.plane = Math.max(totals.plane, Math.abs(point.z));
        overhead = null;
      }
      if (expression.wince) {
        const { blink, knock } = expression.wince;
        if (Math.abs(blink[0] - blink[1]) > 0.25 && !u.staggered) {
          const heights = expression.iris.map((eye) => eye.scale.y);
          check((heights[0] - heights[1]) * (blink[0] - blink[1]) < 0, "reversed eye flinch");
          totals.lids++;
        }
        if (knock > 0.43) {
          check(expression.gate.rotation.x > 0.16 && expression.gate.rotation.x <= 0.418, "jaw limit");
          totals.jaw++;
        }
      }
      const ground = Art.motion.support(boots);
      check(ground > 0, "boot below floor", ground);
      totals.feet = Math.min(totals.feet, ground);
      const low = Art.motion.support(rig.hilt.parent.userData.sole);
      totals.sole = Math.min(totals.sole, low);
      check(low >= 0.009, "weapon under floor", low);
      totals.poses++;
    }
    if (graphics) {
      Art.configure(fast);
      Art.detail = fast ? "fast" : "fine";
      const scene = new T.Scene(), camera = new T.PerspectiveCamera();
      const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
      const enemy = Art.contours.actor(() => Art.warrior(kind, 0));
      rig = enemy.userData;
      expression = rig.exposedCrown.userData.expression;
      boots = rig.hitSurface.parts.filter((part) => part.region === "足部");
      check(boots.length > 0, "missing sabatons");
      scene.add(hero, enemy);
      camera.position.set(2, 3, 1.4);
      camera.lookAt(0, 1.4, 0);
      camera.updateMatrixWorld(true);
      view = {
        scene, camera, game: g, hero, feedback,
        units: new Map([[u, enemy]]), items: new Map(), light: new T.PointLight(),
        gl: { shadowMap: {} }, fx: [], text: [], t: 0, impactId: 0, elapsed: 0,
        quality: Art.detail, hold: 0, freeAt: 0, timed: FrostView.prototype.timed,
      };
      if (bare) {
        const other = { ...u, x: 0.45, z: 0.16, dents: 0 };
        neighbor = Art.contours.actor(() => Art.warrior(0, 0));
        scene.add(neighbor);
        neighbor.userData.pose(other, 0, g);
        view.units = new Map([[other, neighbor], [u, enemy]]);
      }
      pose();
    }
    g.use(0, u);
    check(g.art.cut, "draw");
    for (let i = 0; i < Math.ceil(rate * 0.54); i++) {
      g.step(dt);
      if (!graphics) continue;
      pose();
      for (const f of view.fx) {
        if ((f.age += dt) >= f.life) {
          f.o.visible = false;
          continue;
        }
        f.tick(f.age / f.life);
        const a = f.o.geometry?.attributes.position;
        if (a) check(a.array.every(Number.isFinite), "bad effect vertex");
      }
      for (const { f, spot, release } of flashes) {
        if (!f.o.visible || release || !spot.joint.visible) continue;
        const centre = spot.joint.localToWorld(spot.local.clone());
        const drift = centre.distanceTo(f.o.position);
        check(drift < 1e-5, "spark drift", drift);
        totals.drift = Math.max(totals.drift, drift);
      }
      const previous = view.rewind?.clips.length || 0;
      tape.record(view);
      if (view.rewind.clips.length > previous) history.push(rig.hilt.matrixWorld.clone());
    }
    check(hits.length, "miss");
    if (graphics) {
      const live = rig.hilt.matrixWorld.clone();
      const review = tape.open(view);
      check(review && history.length === review.tape.clips.length, "lost frames");
      view.frozen = {};
      const at = review.tape.clips.findIndex((c) => c.hit);
      check(at >= 0, "missing mark");
      for (const index of [at, history.length - 1, 0, at + 1, at]) {
        tape.seek(view, review, index);
        // The newest unpinned slot intentionally resumes the live grip,
        // even at 120 Hz when the stored take ends half a frame earlier.
        check(match(review.active ? history[index] : live, rig.hilt.matrixWorld), "replay drift", index);
        totals.seeks++;
        if (!review.active) continue;
        for (const entry of review.tape.clips[index].effects.entries) {
          if (entry.source.order !== 6) continue;
          check(!entry.arrays.length, "recorded a redundant flash buffer");
          const ghost = review.batch.get(entry.source);
          check(ghost.visible && ghost.matrix.elements.every((v, i) => near(v, entry.matrix[i])), "flash drift");
        }
      }
      tape.close(view, review);
      check(live.equals(rig.hilt.matrixWorld), "F3 changed the live grip");
      tape.forget(view);
      Art.release(view.scene);
      totals.cuts++;
    }
    return JSON.stringify([hits, calls, g.s, g.tally, u.hp, u.x, u.z, u.strain, u.knockX, u.knockZ]);
  }
  // Use the actual coached window. Turning the review camera may
  // change which side of the crossing is visible, never the spark axis.
  function clash(arm) {
    where = "crossing/" + arm;
    let view, impact;
    const g = new Frost.World(Frost.initial(0), (key, p) => {
      if (key !== "bind") return;
      FX.contact.event(view, key, p);
      impact = FX.surface.clashes.get(p.record);
    }, () => 0.5);
    const writ = FrostWrit.open(g);
    writ.blade = arm;
    check(FrostWrit.confirm(g, writ) && FrostFencing.practice(g, 0, 6), "crossing practice");
    const u = g.enemies[0], scene = new T.Scene();
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    const foe = Art.contours.actor(() => Art.warrior(u.kind, 0));
    scene.add(hero, foe);
    view = {
      scene, game: g, hero, camera: new T.PerspectiveCamera(), units: new Map([[u, foe]]),
      fx: [], text: [], t: 0, impactId: 0, elapsed: 0, quality: "fine", timed: FrostView.prototype.timed,
    };
    for (let i = 0; i < 290 && !impact; i++) {
      view.t = g.time;
      if (!g.art.cut && FrostFencing.intercept(g)) g.use(0);
      g.step(0.0125);
    }
    check(g.tally.binds === 1 && impact?.edgeHit, "no weapon crossing");
    const spot = FX.surface.edges.get(impact);
    foe.userData.pose(u, view.t, g);
    const lock = foe.userData.bind;
    check(lock?.crossed && lock.solution, "unseated edge");
    const tip = foe.userData.hilt.localToWorld(lock.solution.edge.clone());
    check(tip.distanceTo(spot.world) < 0.001, "contact missed opposing weapon");
    const pulse = view.fx.find(({ o }) => o.renderOrder === 6);
    if (arm === 5) check(!pulse, "haft ignited");
    else {
      check(pulse?.o.position.distanceTo(spot.world) < 1e-6, "flash outside crossing");
      pulse.tick(0.25);
      pulse.o.updateMatrixWorld(true);
      const original = pulse.o.matrixWorld.clone();
      view.camera.rotation.y += Math.PI;
      view.camera.updateMatrixWorld(true);
      pulse.tick(0.25);
      pulse.o.updateMatrixWorld(true);
      check(match(original, pulse.o.matrixWorld), "rotating camera turned the edge");
      pulse.tick(1);
      check(pulse.o.material.opacity === 0, "permanent flash");
    }
    totals.binds++;
    Art.release(scene);
  }
  for (const arm of [0, 1, 2, 5, 6]) clash(arm);

  const cases = [
    [0, 0, 0, -2.3, 60, 1], [0, 0, 1, 1.119, 60, 1], [0, 1, 2, 0, 24, 0],
    [1, 1, 0, -0.41, 60, 1], [1, 0, 2, -2.3, 60, 0], [2, 0, 0, 0.49, 60, 2],
    [2, 0, 2, 0, 24, 1], [5, 0, 0, -1.07, 60, 1], [5, 0, 0, 1.119, 60, 2],
    [5, 0, 0, 2.3, 60, 0], [5, 1, 1, -0.41, 60, 1], [5, 1, 0, 1.119, 60, 0],
    [6, 0, 2, 0.49, 60, 1], [6, 1, 0, -0.41, 60, 0], [6, 0, 2, -0.41, 120, 2],
    [0, 0, 2, 0, 60, 1, true], [0, 1, 2, 0, 24, 0, true], [0, 0, 2, 0, 120, 2, true],
    [1, 0, 2, 0, 24, 1, true], [2, 1, 2, 0, 24, 1, true],
    [0, 0, 2, 0, 60, 1, true, "held"], [2, 0, 2, 0, 60, 1, true, "split"],
  ];
  for (const spec of cases) {
    where = spec.join("/");
    check(play(spec, false) === play(spec, true), "camera or replay changed combat");
  }
  for (const joint of ["shoulder", "chest", "leg", "wrist", "elbow", "head"]) {
    check(joints.has(joint), "missing joint " + joint, [...joints]);
  }
  check(materials.size >= 5 && sides.size === 2, "insufficient contacts", [...materials]);
  check(totals.blocked === 2 && totals.split === 1, "raised shield coverage", totals);
  check(totals.sparks && totals.soft && totals.hits + totals.blocked > totals.cuts, "missing linked hits or sparks");
  check(totals.lids && totals.jaw && totals.grip, "no visible return through arm or face");
  return { ...totals, joints: [...joints], materials: [...materials] };
}
if (require.main === module) run(inspect, "Measured melee response").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
module.exports = inspect;
