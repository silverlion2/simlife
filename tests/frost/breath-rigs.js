"use strict";
// CPU only. Exercise the real field head, tack, facial expressions and the
// raised still-frame render, replacing only the final WebGL submission.
const inspect = require("./hallmark-rigs");
async function sample() {
  const T = THREE, s = Frost.initial(0), B = Art.breath, y = FrostElevation.y;
  const stats = { frames: 0, maxQuads: 0, plume: 0, jaw: 0, lift: 0, delta: 0, snow: 0 };
  const ensure = (value, message) => {
    if (!value) throw Error(message + " at frame " + stats.frames);
  };
  const ride = { on: false, mix: 0, speed: 0, turn: 0, distance: 0, angle: 0 };
  const range = { ride, sun: .1 };
  const h = { x: -16, z: -72, hp: 100, max: 100, walk: 0, angle: 0, swing: 0,
    cast: 0, dash: 0, flash: 0, stun: 0, combo: 1 };
  const game = { s, h, time: 0, range };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(41, 1.5, .01, 99);
  const view = {
    game, scene, camera, t: 0, feedback: 2, sun: new T.DirectionalLight(),
    rangeGround: new T.Group(), units: new Map(), items: new Map(), barrage: new Map(), fx: [],
  };
  view.rangeGround.userData.highlands = { altitude: y, shadowY: y(h.x,h.z) };
  const stag = view.rangeHart = Art.hart.build(view);
  const v = view.breath = B.build(view);
  scene.add(view.rangeGround, stag, v);
  const [mesh] = v.children, { geometry, material } = mesh;
  const { position: p, mist: m } = geometry.attributes, { mouth, muzzle } = material.uniforms;
  ensure(v.children.length === 1 && !material.depthWrite && material.depthTest, "one depth-tested batch");
  ensure(y(h.x, h.z) > 1.5, "test moved off slope");
  function equip(helm, face, weapon) {
    if (view.hero) {
      Art.rider.reset(view);
      Art.release(view.hero);
    }
    const likeness = { ...FrostLikeness.base, helm, face };
    const gear = s.equip.slice();
    gear[0] = FrostArsenal.styled(gear[0], weapon, 0);
    const hero = view.hero = Art.contours.actor(() => Art.warrior(-1, -1, gear, false, null, { likeness }));
    hero.userData.altitude = y;
    scene.add(hero);
    return hero.userData.saddleRig().head;
  }
  const local = (u, head) => head.worldToLocal(v.localToWorld(u.value.clone()));
  function frame(dt, pose = true) {
    stats.frames++;
    game.time = view.t += dt;
    camera.position.set(h.x + 3, 2, h.z + 2);
    if (pose) {
      Art.rider.reset(view);
      view.hero.userData.pose(h, view.t, game);
      const seat = Art.hart.step(view, stag, dt);
      if (ride.mix) Art.rider.step(view, seat, dt);
    }
    B.step(view, dt);
    const count = geometry.drawRange.count / 6;
    ensure(v.visible === (count > 0) && count <= p.count / 4, "batch range");
    stats.maxQuads = Math.max(stats.maxQuads, count);
    let area = 0, hart = 0, cx = 0;
    for (let j = 0; j < count * 4; j += 4) {
      const radius = m.getX(j), alpha = m.getY(j), deer = m.getW(j) > 0;
      const offset = new T.Vector3().fromBufferAttribute(p, j);
      const gap = offset.distanceTo((deer ? muzzle : mouth).value);
      ensure(gap <= 1.081 && radius < .38 && alpha > 0 && alpha < .2, "finite, restrained breath");
      stats.plume = Math.max(stats.plume, gap);
      const a = radius * radius * alpha;
      area += a;
      cx += a * offset.x;
      if (deer) hart++;
    }
    return { area, hart, cx: area ? cx / area : 0 };
  }

  // First the default closed sallet. Test exactly the same time interval
  // at different frame rates with the same head pose and compare opacity.
  const closed = equip(0, 0, 5);
  frame(0);
  const origin = local(mouth, closed);
  ensure(origin.distanceTo(new T.Vector3(0, -.112, .24)) < .001, "sallet slots");
  function observe(hz, sun, cross = 0, running = false) {
    view.feedback = 0;
    view.t = 0;
    h.z = -72;
    frame(0, false);
    view.feedback = 2;
    range.sun = sun;
    if (cross) range.gust = { mix: 1, front: { ...FrostWeather.sample(h.x, h.z, sun), windX: cross, windZ: 0 } };
    let integral = 0, weighted = 0, extra = 0;
    for (let i = 0; i < hz * 3; i++) {
      if (running) {
        h.z += 5 / hz;
        view.hero.position.z = h.z;
      }
      const a = frame(1 / hz, false);
      integral += a.area / hz;
      weighted += a.area * a.cx;
      if (view.t > 2.66) extra += a.area;
    }
    delete range.gust;
    return { integral, x: weighted / (integral * hz), extra };
  }
  const fine = observe(120, .1), clear = observe(60, .3);
  for (const rate of [30, 60])
    stats.delta = Math.max(stats.delta, Math.abs(observe(rate, .1).integral / fine.integral - 1));
  stats.snow = fine.integral / clear.integral;
  ensure(stats.delta < .025 && stats.snow > 1.23 && stats.snow < 1.65, "refresh rate or weather");
  ensure(observe(60, .1, .8).x > observe(60, .1, -.8).x + .075, "wind did not carry cooled vapour");
  ensure(fine.extra === 0 && observe(60, .1, 0, true).extra > 0, "runner did not take a second breath");
  h.z = -72;
  range.sun = .1;

  // The bare and half-helmed lower lips deform in the expression stream.
  for (const [helm, face, blade] of [[1, 3, 3], [2, 5, 6]]) {
    const head = equip(helm, face, blade);
    const skin = view.hero.userData.hitSurface.parts.find(a => a.joint === head && a.expression);
    for (let j = 0; j < 15; j++) {
      h.angle += .29;
      h.swing = Math.max(0, .31 - j / 30);
      frame(1 / 30);
      const q = local(mouth, head);
      let gap = 1;
      for (let i = 0; i < skin.p.length; i += 3)
        gap = Math.min(gap, Math.hypot(skin.p[i] - q.x, skin.p[i+1] - q.y, skin.p[i+2] - q.z));
      stats.jaw = Math.max(stats.jaw, gap);
      ensure(gap < .005 && Math.abs(q.y + .101) < .022 && q.z > .147, "vent left moving lips");
    }
  }
  const before = view.hero.userData.saddleRig().head;
  h.angle = 0;
  Object.assign(ride, { on: true, mix: 1 });
  view.t = 0;
  let air;
  for (let j = 0; j < 44; j++) air = frame(1/30);
  ensure(air.hart && v.visible && air.hart < geometry.drawRange.count / 6, "both exhaling");
  const skull = stag.getObjectByName("枕骨");
  const stagNose = new T.Vector3(0, -.136, .523);
  ensure(local(muzzle, skull).distanceTo(stagNose) < .001, "nostril location");
  const tip = local(mouth, before);
  const at = { x: h.x, z: h.z, all: [h, {}], solo: true, index: 0 };
  view.frozen = at;
  const version = m.version;
  B.step(view, .05);
  ensure(version === m.version && v.visible, "photo advanced time");
  let shots = 0;
  view.gl = { render() {
    shots++;
    const show = !at.index;
    ensure(v.visible === (show && !at.review) && view.hero.visible === show && stag.visible === show, "F3 solo");
    if (!show || at.review) return;
    stats.lift = v.position.y;
    ensure(stats.lift > 1.5 && stats.lift === stag.position.y, "wrong rise");
    ensure(local(mouth, before).distanceTo(tip) < .001 &&
      local(muzzle, skull).distanceTo(stagNose) < .001, "raised face alignment");
  } };
  FrostStill.render(view);
  at.index = 1;
  FrostStill.render(view);
  at.index = 0;
  at.review = { active: true, tape: { enemies: new Map(), fallen: new Map() } };
  FrostStill.render(view);
  ensure(shots === 3 && v.visible && v.position.y === 0 && m.version === version, "photo leaked state");
  view.frozen = null;
  ride.speed = 9;
  ride.turn = 2.5;
  for (let i = 0; i < 50; i++) {
    ride.distance += .15;
    h.angle = ride.angle += i === 20 ? 2.9 : ride.turn / 60;
    h.x += Math.sin(h.angle) * .15;
    h.z += Math.cos(h.angle) * .15;
    frame(1 / 60);
    ensure(local(muzzle, skull).distanceTo(stagNose) < .001, "canter pulled jets off muzzle");
  }
  ride.mix = 0;
  ride.on = false;
  ensure(!frame(.02).hart, "floating stag breath");
  function prime() {
    view.t = 1.18;
    frame(.01);
    for (let j = 0; j < 10; j++) frame(.03, false);
    ensure(v.visible, "missing breath before cut");
  }
  prime();
  h.z -= 17;
  frame(.02);
  ensure(!v.visible, "teleport trail");
  prime();
  view.t += 50 * Math.PI / 2.48;
  frame(.01, false);
  ensure(!v.visible, "replayed old samples after time jump");
  for (const key of ["scout", "pitch", "skiff"]) {
    prime();
    range[key] = {};
    frame(.03, false);
    ensure(!v.visible, key + " retained vapour");
    delete range[key];
  }
  prime();
  view.feedback = 0;
  frame(.03, false);
  ensure(!v.visible, "disabled effects");
  view.feedback = 1;
  prime();
  camera.position.set(80, 90, 0);
  B.step(view, .03);
  ensure(!v.visible, "distant draw");
  prime();
  game.range = null;
  frame(.03, false);
  ensure(!v.visible, "range exit");
  game.range = range;
  prime();
  Object.assign(h, { x: 0, z: 47 });
  frame(.03);
  for (let j = 0; j < 130; j++) ensure(!frame(.03, false).area, "warm day");
  Object.assign(h, { x: -16, z: -72 });
  view.quality = "fast";
  frame(.03);
  let resumed = false;
  for (let j = 0; j < 100; j++) if (frame(.03, false).area) resumed = true;
  ensure(resumed, "failed to resume in snow");
  let disposed = 0;
  for (const resource of [geometry, material]) resource.addEventListener("dispose", () => disposed++);
  Art.release(v);
  Art.release(view.hero);
  Art.release(stag);
  ensure(disposed === 2 && !v.parent, "leaked puff stream");
  return stats;
}
if (require.main === module)
  inspect(sample, "Verified cold-weather breath and raised rider sockets").catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
module.exports = sample;
