"use strict";
// Compare the actual moving surface to the two-pass pose used as the
// reference, including the frame on which the character steps ashore.
const inspect = require("./hallmark-rigs");
async function sample() {
  const A = FrostArsenal, s = Frost.initial(0);
  const g = new Frost.World(s, () => {}, () => 0.48);
  g.roam();
  const { h, range } = g, { ride } = range;
  const boat = { angle: 0, turn: 0, distance: 0, speed: 0, cover: 0 };
  const gust = { cross: 0, down: -0.43, cover: 0, time: 0 };
  const stats = { frames: 0, weapons: 0, saved: 0, flashes: 0, coats: 0, clasps: 0 };
  function ensure(ok, why) {
    if (!ok) throw Error(why + " at weapon " + stats.weapons + ", frame " + stats.frames);
  }
  function equal(a, b, label) {
    ensure(a.length === b.length, label + " size");
    for (let i = 0; i < a.length; i++)
      if (a[i] !== b[i] || !Number.isFinite(a[i])) throw Error(label + "[" + i + "] at " + stats.frames);
  }
  function fixture(id) {
    const kit = s.equip.map((item, i) => {
      const piece = { ...item, tier: id % 4, soul: i % 2 };
      const decorated = id % 2 ? FrostHallmark.sample(piece, (i + id) % 5) : piece;
      return A.styled(decorated, i ? (i + id) % 3 : id, (id + i) % 8);
    });
    const hero = Art.contours.actor(() =>
      Art.warrior(-1, -1, kit, false, null, {
        likeness: { ...FrostLikeness.base, helm: id % 3, face: id % 6 },
        ornament: id % 3,
      }),
    );
    const u = hero.userData, rig = u.saddleRig(), surface = u.hitSurface.geom.attributes;
    const view = { game: g, feedback: 2, hero };
    const hart = Art.hart.build(view), skiff = Art.skiff.build(view);
    const film = { strength: -0.4, field: new Float32Array(surface.position.count).fill(0.72) };
    function draw(dt, single, wet) {
      const moving = !!range.skiff || ride.mix > 0;
      Art.skiff.reset(view);
      Art.rider.reset(view);
      u.breeze = gust;
      u.cinders = wet ? film : null;
      const before = surface.position.version;
      u.pose(h, g.time, g, single && moving);
      if (h.reaction) ensure(u.lightPulse > 0, "missing impact");
      const seat = Art.hart.step(view, hart, dt);
      if (ride.mix > 0) Art.rider.step(view, seat, dt);
      Art.skiff.step(view, skiff, dt);
      const skip = single && moving && !wet && !h.reaction;
      ensure(surface.position.version - before === 1 + (moving && !skip), "wrong number of poses");
      if (skip) stats.saved++;
    }
    function close() {
      Art.skiff.reset(view);
      Art.rider.reset(view);
      for (const model of [hero, hart, skiff]) Art.release(model);
    }
    return { draw, close, surface, rig, skiff };
  }
  for (const id of A.names[0].keys()) {
    Art.detail = ["fine", "auto", "fast"][id % 3];
    const a = fixture(id), b = fixture(id);
    if (a.rig.cape.userData.pinMark) stats.clasps++;
    Object.assign(ride, { on: true, rapid: false, angle: 0, distance: 0, speed: 8, turn: 1.2 });
    Object.assign(h, { x: 0, z: 55, angle: 0, walk: 0 });
    function frame(i, wet = false, struck = false) {
      const dt = 1 / [30, 60, 120][i % 3];
      gust.time = g.time += dt;
      gust.cross = Math.sin(g.time * 5.16);
      h.walk += 0.13;
      h.angle = boat.angle = ride.angle += 0.051;
      boat.distance += dt * boat.speed;
      ride.distance += dt * ride.speed;
      h.reaction = struck ? {
        life: 0.193, span: 0.27,
        hit: { defender: true, force: 1.08, side: 0.64, forward: -0.6, yaw: 0.21, school: 0 },
      } : null;
      a.draw(dt, false, wet);
      b.draw(dt, true, wet);
      for (const name of ["position", "normal", "color"])
        equal(a.surface[name].array, b.surface[name].array, name);
      for (const name of ["position", "normal"])
        equal(a.rig.cape.geometry.attributes[name].array, b.rig.cape.geometry.attributes[name].array, "cape");
      equal(a.rig.cape.userData.inertia.points, b.rig.cape.userData.inertia.points, "cloth history");
      if (range.angling) ensure(a.skiff.userData.tip.equals(b.skiff.userData.tip), "rod tip");
      if (wet) stats.coats++;
      if (struck) stats.flashes++;
      stats.frames++;
    }
    for (const [i, mix] of [0, 0.11, 0.6, 1, 1, 1, 1, 0.71, 0.23, 0].entries()) {
      ride.mix = mix;
      if (i === 7) Object.assign(ride, { on: false, rapid: true });
      frame(i, i === 4, i === 7);
    }
    range.skiff = boat;
    const bridge = FrostReach.bridges[1];
    boat.speed = 6.5;
    h.x = bridge.x;
    for (const [i, d] of [-7, -3.5, 0, 3.8, 6.7].entries()) {
      h.z = bridge.z + d;
      boat.cover = FrostSkiff.cover(h.x, h.z);
      frame(i, i === 1, i === 3);
    }
    boat.speed = 0;
    for (const [i, phase] of ["turn", "cast", "fight", "lift", "show"].entries()) {
      range.angling = {
        phase, angle: h.angle, age: 0.39, time: 0.54 * (i + 1), tension: 0.55,
        rush: i === 2, reeling: i === 2,
      };
      frame(i);
    }
    range.angling = range.skiff = null;
    frame(0);
    a.close();
    b.close();
    stats.weapons++;
  }
  ensure(stats.saved >= stats.weapons * 14 && stats.clasps > 0, "missing transport coverage");
  return stats;
}
if (require.main === module)
  inspect(sample, "Verified single-pass mounted and rowing surfaces").catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = sample;
