"use strict";
// Inspect the production Three mesh, including both posed surfaces that
// temporarily replace the standing cape. No GPU or simulation tick.
const inspect = require("./hallmark-rigs");
async function sample() {
  const T = THREE, A = FrostArsenal;
  const s = Frost.initial(0);
  s.shoals = { ...s.shoals, paint: 1 };
  s.flagstaff = { ...FrostFlagstaff.initial(), level: 1 };
  s.stitch = { ...FrostStitch.initial(), on: true, dots: FrostStitch.samples[0] };
  s.storm = { tack: [3, 3, 3] };
  const saved = JSON.stringify(s);
  const h = { hp: 1, max: 1, x: -65, z: -89, angle: 0, walk: 0, swing: 0, cast: 0, combo: 2, dash: 0 };
  const ride = { on: true, mix: 0, angle: 0, speed: 0, turn: 0, distance: 0 };
  const boat = { angle: 0, speed: 0, turn: 0, distance: 0, cover: 0 };
  const g = { h, s, time: 0, range: { ride, skiff: null, sun: 0.75 }, emit() {} };
  const view = { game: g, feedback: 2 };
  const hart = Art.hart.build(view), skiff = Art.skiff.build(view);
  const air = { cross: 0, down: 0, cover: 0, time: 0 };
  const p = new T.Vector3(), q = p.clone(), center = p.clone(), local = new T.Matrix4();
  const stats = { poses: 0, redraws: 0, steady: 0, contacts: 0, fit: 0, variance: 0, seeks: 0, gripGap: 1 };
  const triangle = new T.Triangle(), grip = new T.Vector3();
  let where;
  const check = (ok, issue) => {
    if (!ok) throw Error(issue + " at " + where);
  };
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
  function make(id, cut) {
    const kit = s.equip.slice();
    kit[0] = A.styled(kit[0], id, 2);
    kit[8] = A.styled(FrostHallmark.sample({ ...kit[8], tier: 3, soul: 0 }, 2), cut, 1);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, kit));
    const data = hero.userData, r = data.saddleRig(), cape = r.cape;
    const { position, normal, uv, color } = cape.geometry.attributes;
    const { inertia: f, obstacles } = cape.userData;
    const pin = data.hitSurface.parts.find((o) => o.joint.parent === cape)?.joint;
    const anchor = f.width + 1 + Math.round(f.width * (f.yoke ? 0.723 : 0.5));
    const weave = uv.array.slice(), tint = color.array.slice(), map = cape.material.map;
    const joints = [r.body, r.upper, r.head, ...r.legs.flatMap((l) => [l.shin, l.ankle]),
      ...r.arms.flatMap((a) => [a.fist, a.weapon])];
    function fit() {
      const a = f.points;
      for (let i = f.first; i < a.length; i += 3) {
        p.fromArray(a, i);
        check(p.distanceTo(q.fromArray(a, i - f.first)) < f.stop[i / 3] * 1.045, "overstretched thread");
        check(p.applyMatrix4(cape.matrixWorld).y > 0.019, "under floor");
        for (let j = 0; j < obstacles.length; j += 8) {
          const x = a[i] - obstacles[j], y = a[i + 1] - obstacles[j + 1], z = a[i + 2] - obstacles[j + 2];
          const dx = obstacles[j + 3], dy = obstacles[j + 4], dz = obstacles[j + 5];
          const t = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) * obstacles[j + 7]));
          const d = (x - dx * t) ** 2 + (y - dy * t) ** 2 + (z - dz * t) ** 2;
          check(d >= obstacles[j + 6] ** 2 - 0.00001, "through limb");
          stats.contacts++;
        }
      }
    }
    function draw(dt, load, verify = false, world) {
      view.hero = hero;
      Art.rider.reset(view);
      Art.skiff.reset(view);
      data.breeze = load;
      data.pose(h, g.time, world);
      if (verify) fit();
      const before = verify && f.points.slice();
      if (ride.mix) Art.rider.step(view, Art.hart.step(view, hart, dt), dt);
      if (g.range.skiff) Art.skiff.step(view, skiff, dt);
      if (verify) {
        check(same(before, f.points), "seat modified the walk solver");
        check(same(uv.array, weave) && same(color.array, tint) && cape.material.map === map, "stitches moved");
        check(pin && Math.abs(p.fromBufferAttribute(position, anchor).distanceTo(pin.position) - 0.033) < 1e-5,
          "detached clasp");
        check(normal.array.every(Number.isFinite) && cape.castShadow, "invalid shading");
        local.copy(hero.matrixWorld).invert().multiply(cape.matrixWorld);
        for (let n = 0; n < position.count; n++) {
          p.fromBufferAttribute(position, n);
          check(cape.geometry.boundingSphere.containsPoint(p), "escaped shadow bounds");
          p.applyMatrix4(local);
          if (ride.mix === 1) check(p.y > 1.14, "through the croup");
          if (g.range.skiff) {
            check(p.y > 0.34 && (Math.abs(p.x) <= 0.36 || p.y > 0.54), "through a gunwale");
            check(Math.hypot(p.x - 0.256, p.z + 1.478) > 0.066, "through the banner pole");
          }
        }
        if (g.range.skiff && data.buckler) {
          // A handle can poke through between two clear vertices.
          // Check the drawn cloth triangles against the upper end cap.
          const board = data.buckler, index = cape.geometry.index.array;
          grip.set(0, 0.184, -Art.craft.gripDepth).applyMatrix4(board.matrixWorld);
          for (let i = 0; i < index.length; i += 3) {
            triangle.a.fromBufferAttribute(position, index[i]).applyMatrix4(cape.matrixWorld);
            triangle.b.fromBufferAttribute(position, index[i + 1]).applyMatrix4(cape.matrixWorld);
            triangle.c.fromBufferAttribute(position, index[i + 2]).applyMatrix4(cape.matrixWorld);
            triangle.closestPointToPoint(grip, p);
            stats.gripGap = Math.min(stats.gripGap, grip.distanceTo(p) - 0.06 * board.scale.x);
          }
          check(stats.gripGap > 0.015, "through the shield grip");
        }
        stats.fit++;
      }
      stats.poses++;
      center.set(0, 0, 0);
      for (let i = position.count - f.width - 1; i < position.count; i++)
        center.add(p.fromBufferAttribute(position, i));
      return center.divideScalar(f.width + 1).applyMatrix4(cape.matrixWorld).x;
    }
    function redraw() {
      const arrays = [position.array, normal.array, f.points, f.velocity, pin.matrixWorld.elements,
        ...r.upper.userData.flaps.map((o) => o.matrixWorld.elements)];
      const kept = arrays.map((a) => a.slice());
      draw(0, air);
      check(arrays.every((a, i) => same(a, kept[i])), "redraw advanced cloth");
      stats.redraws++;
    }
    return { hero, draw, redraw, joints, position, normal, flaps: r.upper.userData.flaps };
  }
  // A fresh calm or fully sheltered actor must follow the unmodified
  // solver exactly, including the plate joints and interpolated normals.
  const still = make(0, 0), knight = make(0, 0);
  const tape = {
    game: { practice: { mode: 0 } }, hero: knight.hero, units: new Map(), items: new Map(), fx: [],
    light: new T.DirectionalLight(), scene: new T.Scene(), gl: { shadowMap: {} },
  };
  const frames = [];
  const arena = new Frost.World(Frost.initial(0), () => {}, () => 0.5);
  arena.enter(0);
  for (let i = 0; i <= 48; i++) {
    where = "shelter/" + i;
    const t = g.time = air.time = i / 48;
    air.cross = i >= 8 && i < 16 ? 0 : 1;
    air.cover = i < 16 || i > 24 ? 0 : 1;
    const outside = i < 8 ? arena : undefined;
    still.draw(1 / 48, null, false, outside);
    knight.draw(1 / 48, air, false, outside);
    if (i >= 24 && i % 4 === 0) {
      tape.t = t;
      FrostRewind.record(tape);
      frames.push([knight.position.array.slice(), knight.normal.array.slice()]);
    }
    check(still.joints.every((o, j) => o.matrixWorld.equals(knight.joints[j].matrixWorld)), "IK affected");
    if (i <= 24) {
      check(same(still.position.array, knight.position.array) && same(still.normal.array, knight.normal.array)
        && still.flaps.every((o, j) => o.matrixWorld.equals(knight.flaps[j].matrixWorld)), "false wind");
      stats.steady++;
    } else if (t === 1) {
      for (let j = 0; j < 2; j++) {
        const a = still.flaps[j], b = knight.flaps[j];
        check(a.position.equals(b.position) && b.rotation.z - a.rotation.z > 0.075, "waist hinge");
      }
    }
  }
  // The tape owns exact surface samples. Looking around a suspended
  // sweep must not integrate another gust or write the live velocities.
  const take = FrostRewind.open(tape);
  const f = knight.hero.userData.saddleRig().cape.userData.inertia;
  const live = f.velocity.slice();
  tape.frozen = {};
  for (const n of [1, 4, 6, 0, 3, 2, 5]) {
    FrostRewind.seek(tape, take, n);
    check(same(frames[n][0], knight.position.array) && same(frames[n][1], knight.normal.array), "F3 sample");
    stats.seeks++;
  }
  FrostRewind.close(tape, take);
  check(same(f.velocity, live) && same(frames.at(-1)[0], knight.position.array), "F3 changed live motion");
  // A rewind to an earlier instant cannot inherit the previous gust.
  g.time = air.time = 0;
  air.cross = 0;
  still.draw(1 / 48);
  knight.draw(1 / 48, air);
  check(same(still.position.array, knight.position.array) &&
    still.flaps.every((o, j) => o.matrixWorld.equals(knight.flaps[j].matrixWorld)), "stale gust after seek");
  Art.release(still.hero);
  // Measure displacement relative to the same unforced motion, in world
  // space. Reverse the gust, then turn a full half-circle under it.
  for (const scene of ["foot", "hart", "skiff"]) {
    ride.mix = +(scene === "hart");
    g.range.skiff = scene === "skiff" ? boat : null;
    let reference;
    for (const hz of [120, 60, 24]) {
      const rest = [], moved = [];
      for (const loaded of [false, true]) {
        for (let i = 0; i <= hz * 5; i++) {
          const t = g.time = air.time = i / hz;
          where = [scene, hz, t, loaded].join("/");
          h.angle = ride.angle = boat.angle = Math.PI * Math.max(0, Math.min(1, t - 2.5));
          air.cross = t <= 0.5 ? 0 : t <= 1.5 ? 1 : t <= 4.25 ? -1 : 0;
          const x = knight.draw(1 / hz, loaded ? air : null, scene === "skiff" && i === hz);
          if ((i * 12) % hz) continue;
          if (!loaded) rest.push(x);
          else moved.push(x - rest[moved.length]);
        }
      }
      const min = scene === "skiff" ? 0.16 : 0.3;
      check(moved[6] === 0 && moved[7] > 0 && moved[7] < 0.09, "abrupt gust");
      check(moved[12] > min && moved[24] < -min && moved[48] < -min, "world direction");
      check(moved[36] < -0.042 && Math.abs(moved[60]) < 0.04, "headwind or stale tail");
      reference ??= moved;
      moved.forEach((n, i) => (stats.variance = Math.max(stats.variance, Math.abs(n - reference[i]))));
    }
  }
  check(stats.variance < 0.062, "frame-rate dependent sweep");
  Art.skiff.reset(view);
  Art.release(knight.hero);

  const hit = { force: 1.43, side: 0.79, forward: -0.68, yaw: 0.67, school: 0 };
  for (const id of [0, 3, 5, 6]) {
    const actor = make(id, id % 3);
    for (const scene of ["foot", "hart", "skiff"]) {
      const foot = scene === "foot";
      ride.mix = +(scene === "hart");
      g.range.skiff = scene === "skiff" ? boat : null;
      const dt = 1 / 36;
      Object.assign(h, { x: -65, z: -89 });
      ride.distance = boat.distance = 0;
      g.time += 1;
      for (let i = 0; i <= 72; i++) {
        where = [id, scene, i].join("/");
        const t = i * dt;
        air.time = g.time += dt;
        air.cross = Math.cos(t * 3.72);
        air.down = Math.sin(t * 3.72);
        const run = t > 0.2 && t < 1.63;
        h.dash = foot && t > 0.757 && t < 0.9 ? 0.14 : 0;
        h.swing = foot && t > 0.96 && t < 1.3 ? 1.3 - t : 0;
        h.reaction = foot && t > 1.374 && t < 2 ? { hit, span: 0.625, life: 2 - t } : null;
        const speed = run ? (foot ? (h.dash ? 13 : 5.3) : ride.mix ? 10.6 : 3.25) : 0;
        ride.speed = boat.speed = speed;
        ride.turn = boat.turn = t > 0.42 && t < 1.426 ? 3.47 : 0;
        const angle = 3.47 * Math.max(0, Math.min(1, t - 0.42)) + (t < 1.63 ? 0 : Math.PI * 0.86);
        h.angle = ride.angle = boat.angle = angle;
        ride.distance += speed * dt;
        boat.distance += speed * dt;
        h.walk = foot && run ? ride.distance * 2.35 : 0;
        h.x += Math.sin(angle) * speed * dt;
        h.z += Math.cos(angle) * speed * dt;
        actor.draw(dt, air, true);
        if (i % 13 === 7) actor.redraw();
      }
      Art.rider.reset(view);
      Art.skiff.reset(view);
    }
    Art.release(actor.hero);
  }
  check(JSON.stringify(s) === saved, "save changed");
  return stats;
}
inspect(sample, "Verified overland mantle, tassets and seated folds").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
