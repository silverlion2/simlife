"use strict";
// CPU-only Three checks on the assembled field knight and moving stag.
const inspect = require("./hallmark-rigs");
async function sample() {
  const T = THREE,
    s = Frost.initial(0),
    A = FrostArsenal;
  const point = new T.Vector3(),
    other = point.clone(),
    local = new T.Matrix4(),
    inverse = new T.Matrix4();
  const frame = new T.Quaternion(),
    euler = new T.Euler();
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const stats = { frames: 0, weapons: 0, ankle: 0, hand: 0, skid: 0, transfer: 0, interrupt: 0 };
  const ensure = (ok, msg) => {
    if (!ok) throw Error(msg + " at frame " + stats.frames);
  };
  for (const style of A.names[0].keys()) {
    const gear = s.equip.map((it, i) => A.styled({ ...it, tier: style % 4 }, i ? style % 3 : style, style));
    const likeness = { ...FrostLikeness.base, helm: style % 3, face: style % 6 };
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, gear, false, null, { likeness }));
    const u = hero.userData,
      r = u.saddleRig();
    const h = { x: 3, z: 6, angle: 0, swing: 0, walk: 0, cast: 0, combo: 0, dash: 0, hp: 1, max: 1 };
    const ride = { on: true, mix: 0, speed: 0, turn: 0, distance: 0, angle: 2.936 };
    const g = { h, time: 0, range: { ride } };
    const view = { game: g, hero, feedback: 2 };
    const mount = Art.hart.build(view);
    const joints = [
      hero,
      r.body,
      r.upper,
      r.head,
      ...r.upper.userData.flaps,
      ...r.legs.flatMap((l) => [l.thigh, l.shin, l.ankle]),
      ...r.arms.flatMap((a) => [a.upper, a.lower, a.fist, a.weapon]),
      u.buckler,
    ];
    const anklePart = u.hitSurface.parts.find((part) => part.joint === r.legs[0].shoe);
    ensure(anklePart, "missing boot");
    const items = [u.hilt, u.buckler, u.secondBlade].filter(Boolean);
    const holders = items.map(() => new T.Vector3());
    const cloth = r.cape.geometry.attributes.position.array;
    const inertia = r.cape.userData.inertia.points;
    let maxKnee = 0;
    const lastKnee = new T.Vector3();
    const lastPalm = new T.Vector3(),
      lastFoot = new T.Vector3();
    let interrupt = false;
    function move(dt) {
      g.time += dt;
      h.angle = ride.angle;
      h.x += Math.sin(ride.angle) * ride.speed * dt;
      h.z += Math.cos(ride.angle) * ride.speed * dt;
      ride.distance += ride.speed * dt;
      h.walk = ride.distance * 2.35;
      u.pose(h, g.time);
      const p = Art.hart.step(view, mount, dt);
      const before = joints.map((o) => [o.position.clone(), o.quaternion.clone(), o.rotation.clone()]);
      const fabric = cloth.slice(),
        solver = inertia.slice(),
        footfalls = u.footsteps.state.steps;
      const shadow = r.shade.material.opacity;
      Art.rider.step(view, p, dt);
      ensure(same(solver, inertia) && u.footsteps.state.steps === footfalls, "walk solver advanced");
      ensure(mount.visible === ride.mix > 0, "stale mount");
      inverse.copy(mount.matrixWorld).invert();
      const locate = (node) => point.setFromMatrixPosition(node.matrixWorld).applyMatrix4(inverse);
      if (ride.mix > 0) {
        locate(r.legs[1].shin);
        if (ride.mix < 1 && ride.on && lastKnee.lengthSq())
          maxKnee = Math.max(maxKnee, lastKnee.distanceTo(point));
        lastKnee.copy(point);
        locate(r.arms[1].fist);
        if (ride.on && ride.mix < 1 && lastPalm.lengthSq())
          stats.transfer = Math.max(stats.transfer, lastPalm.distanceTo(point));
        lastPalm.copy(point);
        if (interrupt) {
          point.set(0, -0.144, 0.117).applyMatrix4(r.legs[1].ankle.matrixWorld).applyMatrix4(inverse);
          if (!ride.on) stats.interrupt = Math.max(stats.interrupt, lastFoot.distanceTo(point));
          lastFoot.copy(point);
        }
      }
      if (view.rangeGround && ride.mix > 0.45) {
        // The mounting-side foot and hand must take the rider's weight
        // even while the opposite leg is still sweeping over the seat.
        const gap = point
          .set(0, -0.144, 0.117)
          .applyMatrix4(r.legs[0].ankle.matrixWorld)
          .applyMatrix4(inverse)
          .distanceTo(p.stirrups[0]);
        ensure(gap < 0.002, "lost the supporting stirrup on a slope " + gap);
        ensure(locate(r.arms[0].fist).distanceTo(p.reins[0]) < 0.001, "lost the near rein");
      }
      if (ride.mix === 1) {
        const hips = locate(r.legs[0].thigh).y - p.seat.y;
        ensure(hips > 0.045 && hips < 0.263, "unseated pelvis");
        for (let i = 0; i < 2; i++) {
          const leg = r.legs[i],
            arm = r.arms[i];
          const gap = locate(arm.fist).distanceTo(p.reins[i]);
          const distance = point
            .set(0, -0.144, 0.117)
            .applyMatrix4(leg.ankle.matrixWorld)
            .applyMatrix4(inverse)
            .distanceTo(p.stirrups[i]);
          ensure(gap < 0.001, "fingers lost the reins " + gap);
          ensure(distance < 0.002, "boot lost the stirrup " + distance);
          ensure(Math.abs(locate(leg.shin).x - p.seat.x) > 0.295, "knee inside the flank");
          stats.ankle = Math.max(stats.ankle, distance);
          stats.hand = Math.max(stats.hand, gap);
        }
        // Read the actual packed boot vertex. Repositioning a hidden
        // skeleton alone would leave the foot mesh at ground level.
        local.copy(hero.matrixWorld).invert().multiply(anklePart.joint.matrixWorld);
        point.fromArray(anklePart.p).applyMatrix4(local);
        other.fromArray(u.hitSurface.geom.attributes.position.array, anklePart.offset);
        ensure(point.distanceTo(other) < 0.0001, "field mesh did not follow the stirrup");
        frame.setFromEuler(euler.set(p.pitch, 0, p.roll)).invert();
        for (let j = 0; j < items.length; j++) {
          locate(items[j]).sub(p.seat).applyQuaternion(frame);
          ensure(j === 1 ? point.x > 0.4 : point.x < -0.4, "weapon on wrong side");
          if (holders[j].lengthSq()) stats.skid = Math.max(stats.skid, holders[j].distanceTo(point));
          else holders[j].copy(point);
        }
        ensure(r.shade.material.opacity === 0, "walker shadow beneath mount");
        const old = joints.map((node) => node.matrixWorld.clone());
        Art.rider.step(view, p, 0);
        for (let i = 0; i < joints.length; i++)
          ensure(old[i].equals(joints[i].matrixWorld), "posed twice advanced a joint");
      }
      Art.rider.reset(view);
      for (let i = 0; i < joints.length; i++) {
        const node = joints[i];
        ensure(
          node.position.equals(before[i][0]) &&
            node.quaternion.equals(before[i][1]) &&
            node.rotation.equals(before[i][2]),
          "persistent joint offset",
        );
      }
      ensure(
        same(cloth, fabric) && shadow === r.shade.material.opacity,
        "cloth or footprint changed on reset",
      );
      stats.frames++;
    }
    for (let i = 0; i <= 27; i++) {
      ride.mix = i / 27;
      move(1 / 60);
    }
    ensure(maxKnee < 0.385, "knee snapped during vault " + maxKnee);
    for (let i = 0; i < 24; i++) {
      ride.speed = Math.min(13.2, i * 1.7);
      ride.turn = Math.cos(i * 0.224) * 2.17;
      ride.angle += ride.turn / 30;
      if (ride.angle > Math.PI) ride.angle -= Math.PI * 2;
      move(1 / 30);
    }
    ride.on = false;
    ride.rapid = style % 2 === 1;
    ride.speed = 0;
    for (let i = 5; i >= 0; i--) {
      ride.mix = i / 6;
      move((ride.rapid ? 0.12 : 0.35) / 6);
    }
    // An ambush or an attack interrupts the swing before the free
    // ankle has reached the far stirrup. Follow the same hero through
    // the interruption and its short fade back to the walking solver.
    interrupt = true;
    lastKnee.set(0, 0, 0);
    lastPalm.set(0, 0, 0);
    Object.assign(ride, { rapid: false, on: true, turn: 0 });
    for (let i = 1; i <= 14; i++) {
      ride.mix = i / 27;
      move(1 / 60);
    }
    ride.on = false;
    ride.rapid = true;
    while (ride.mix > 0) {
      ride.mix = Math.max(0, ride.mix - 1 / (0.12 * 60));
      move(1 / 60);
    }
    // Vary the aspect of a 20% slope across all seven loadouts.
    // Retest the reins, stirrups, fitted blades and drape while turning.
    interrupt = false;
    lastKnee.set(0, 0, 0);
    lastPalm.set(0, 0, 0);
    Object.assign(ride, { on: true, rapid: false, angle: h.angle, turn: 0, speed: 0 });
    const aspect = ride.angle + (style * 2 * Math.PI) / 7;
    const altitude = (x, z) => 8 + 0.2 * (x * Math.sin(aspect) + z * Math.cos(aspect));
    hero.userData.altitude = altitude;
    view.rangeGround = { userData: { highlands: { altitude } } };
    for (let i = 1; i <= 27; i++) {
      ride.mix = i / 27;
      move(1 / 60);
    }
    for (let i = 1; i <= 31; i++) {
      ride.speed = Math.min(13.2, i * 0.631);
      ride.turn = style % 2 ? 2.49 : -2.49;
      ride.angle += ride.turn / 30;
      move(1 / 30);
    }
    ride.on = false;
    ride.turn = 0;
    for (let i = 9; i >= 0; i--) {
      ride.speed *= 0.61;
      ride.mix = i / 10;
      move(0.035);
    }
    Art.release(hero);
    Art.release(mount);
    stats.weapons++;
  }
  ensure(stats.transfer < 0.33, "arm snapped to cantle " + stats.transfer);
  ensure(
    stats.interrupt > 0 && stats.interrupt < 0.92,
    "jumped into a seat on interruption " + stats.interrupt,
  );
  ensure(stats.skid < 0.0001, "weapon slipped on saddle");
  return stats;
}
if (require.main === module)
  inspect(sample, "Verified mounted poses").catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = sample;
