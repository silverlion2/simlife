"use strict";
// Production hero mesh and solver, exercised on the CPU in Chromium with
// the same script order the offline desktop client will load.
const inspect = require("./hallmark-rigs");
async function sample() {
  const T = THREE,
    G = Frost,
    A = FrostArsenal,
    L = Art.skiff,
    R = FrostReach;
  const s = G.initial(0),
    p = new T.Vector3(),
    q = p.clone(),
    inv = new T.Matrix4();
  const stats = { frames: 0, weapons: 0, strokes: 0, casts: 0, grip: 0, braces: 0, rod: 0, triangles: 0 };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const ensure = (ok, msg) => {
    if (!ok) throw Error(msg + " at step " + stats.frames + " skin " + stats.weapons);
  };
  const h = { x: -65, z: -89, angle: 0, walk: 0, cast: 0, combo: 0, dash: 0, swing: 0, hp: 1, max: 1 };
  const b = { angle: 0, speed: 0, turn: 0, distance: 0, cover: 0 };
  const sounds = [];
  const g = {
    time: 1,
    range: { skiff: null, sun: 0.75 },
    h,
    s,
    emit(name, event) {
      ensure(
        name === "oar" && typeof event.right === "boolean" && event.force > 0 && event.force <= 1,
        "invalid oar sound",
      );
      sounds.push({ ...event, frame: stats.frames });
      stats.strokes++;
    },
  };
  s.shoals = { ...s.shoals, paint: 0 };
  s.flagstaff = { ...FrostFlagstaff.initial(), level: 1 };
  s.stitch = { ...FrostStitch.initial(), on: true, dots: FrostStitch.samples[0] };
  const view = { game: g, feedback: 2 },
    boat = L.build(view);
  L.step(view, boat, 0);
  ensure(!boat.visible && boat.children.length === 0, "idle boat allocated a deck");
  const locate = (node) => p.setFromMatrixPosition(node.matrixWorld).applyMatrix4(inv);
  const name = (n) => boat.getObjectByName(n);
  let stroke0;
  const paints = new Set();
  for (const id of A.names[0].keys()) {
    const kit = s.equip.map((it, i) => A.styled({ ...it, tier: id % 4 }, i ? id % 3 : id, id));
    const hero = (view.hero = Art.contours.actor(() =>
      Art.warrior(-1, -1, kit, false, null, {
        likeness: { ...FrostLikeness.base, helm: id % 3, face: id % 6 },
      }),
    ));
    const u = hero.userData,
      r = u.saddleRig();
    const packed = u.hitSurface.draw;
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
    const cloth = r.cape.geometry.attributes.position.array;
    const inertia = r.cape.userData.inertia.points;
    const moving = u.hitSurface.parts.find((part) => part.joint === r.legs[1].shoe);
    ensure(moving, "missing articulated boot");
    s.shoals.paint = id % 4;
    g.range.skiff = b;
    const held = () => [name("Port oar"), name("Starboard oar")];
    function frame(dt, rowing = false) {
      g.time += dt;
      h.angle = b.angle;
      u.pose(h, g.time);
      const old = joints.map((node) => [
        node.position.clone(),
        node.quaternion.clone(),
        node.rotation.clone(),
      ]);
      const fabric = cloth.slice(),
        solver = inertia.slice(),
        steps = u.footsteps.state.steps;
      const shadow = r.shade.material.opacity,
        shirt = packed.material,
        clothMat = r.cape.material;
      const casts = packed.castShadow;
      const notes = sounds.length;
      L.step(view, boat, dt);
      ensure(same(solver, inertia) && u.footsteps.state.steps === steps, "walk state contamination");
      ensure(boat.visible === b.cover < 0.97, "unexpected cover");
      ensure(r.shade.material.opacity === 0, "foot shadow on water");
      inv.copy(name("Skiff").matrixWorld).invert();
      ensure(
        boat.userData.origin.distanceTo(new T.Vector3().setFromMatrixPosition(name("Skiff").matrixWorld)) <
          1e-5,
        "wrong water origin",
      );
      ensure(cloth.every(Number.isFinite), "bad cape vertex");
      if (b.cover > 0 && b.cover < 0.97) {
        ensure(packed.material !== shirt && r.cape.material !== clothMat, "missing underpass shadow");
        const m = packed.material;
        const shader = {
          uniforms: {},
          vertexShader: m.vertexShader ?? "void main() {}",
          fragmentShader: m.fragmentShader ?? "void main(){\n#include <colorspace_fragment>\n}",
        };
        m.onBeforeCompile(shader, {});
        ensure(
          shader.vertexShader.includes("spanZ=(modelMatrix") && shader.fragmentShader.includes("spanGap<0."),
          "actor cannot pass under deck",
        );
      }
      if (rowing)
        for (let i = 0; i < 2; i++) {
          const o = held()[i];
          q.copy(locate(o.getObjectByName("Grip")));
          const gap = locate(r.arms[i].fist).distanceTo(q);
          ensure(gap < 0.001, "rowlock slipped " + gap);
          stats.grip = Math.max(gap, stats.grip);
        }
      for (let i = 0; i < 2; i++) {
        q.set(i ? 0.167 : -0.167, 0.257, 0.837);
        const error = locate(r.legs[i].ankle).distanceTo(q);
        ensure(error < 0.001, "loose foot " + error);
        stats.braces = Math.max(error, stats.braces);
      }
      if (g.range.angling && g.range.angling.time > 0.39) {
        const rod = name("Willow and brass");
        ensure(rod.visible && boat.userData.tip.toArray().every(Number.isFinite), "lost rod tip");
        q.copy(locate(rod));
        const gap = locate(r.arms[1].fist).distanceTo(q);
        ensure(gap < 0.001, "rod escaped " + gap);
        stats.rod = Math.max(stats.rod, gap);
      }
      const current = sounds.length;
      ensure(current - notes <= 2, "duplicate blade entry");
      for (let i = notes; i < current; i++) {
        const o = held()[sounds[i].right ? 1 : 0];
        ensure(p.set(0, 1.529, 0).applyMatrix4(o.matrixWorld).y < -0.4, "dry blade emitted sound");
      }
      inv.copy(hero.matrixWorld).invert().multiply(moving.joint.matrixWorld);
      p.fromArray(moving.p).applyMatrix4(inv);
      q.fromArray(u.hitSurface.geom.attributes.position.array, moving.offset);
      ensure(p.distanceTo(q) < 0.0001, "geometry left the boot behind");
      if (stats.frames % 19 === 0 || current > notes) {
        const previous = joints.map((node) => node.matrixWorld.clone());
        L.step(view, boat, 0);
        ensure(sounds.length === current, "paused stroke emitted sound");
        ensure(
          joints.every((n, i) => previous[i].equals(n.matrixWorld)),
          "duplicate draw advanced a joint",
        );
      }
      L.reset(view);
      ensure(
        joints.every(
          (node, i) =>
            node.position.equals(old[i][0]) &&
            node.quaternion.equals(old[i][1]) &&
            node.rotation.equals(old[i][2]),
        ),
        "pose leaked ashore",
      );
      ensure(same(cloth, fabric) && shadow === r.shade.material.opacity, "coat or shadow leak");
      ensure(
        packed.castShadow === casts && packed.material === shirt && r.cape.material === clothMat,
        "bridge shader leak",
      );
      stats.frames++;
    }
    b.speed = b.turn = b.cover = 0;
    b.angle = Math.PI / 2;
    h.x = -60;
    h.z = -99;
    frame(0.016, true);
    let triangles = 0;
    boat.traverseVisible((m) => {
      if (!m.isMesh) return;
      const { attributes, index } = m.geometry;
      ensure(attributes.position.array.every(Number.isFinite), "invalid boat vertex");
      if (attributes.normal) ensure(attributes.normal.array.every(Number.isFinite), "invalid boat normal");
      triangles += index.count / 3;
    });
    ensure(triangles > 5200 && triangles < 13200, "excessive geometry " + triangles);
    stats.triangles = Math.max(stats.triangles, triangles);
    const colors = name("Clinker planking").children.filter((m) => m.isMesh);
    paints.add(
      colors
        .reduce((sum, m) => sum + m.geometry.attributes.color.array.reduce((a, b) => a + b, 0), 0)
        .toFixed(3),
    );
    stroke0 = sounds.length;
    for (let i = 0; i < 81; i++) {
      b.speed = Math.min(8.7, i * 0.631);
      b.turn = i < 52 ? 0 : 2.89 * Math.sin((i - 52) * 0.372);
      b.angle += b.turn / 30;
      b.distance += b.speed / 30;
      h.x += (Math.sin(b.angle) * b.speed) / 30;
      h.z += (Math.cos(b.angle) * b.speed) / 30;
      frame(1 / 30, true);
      if (i === 51)
        for (const right of [false, true]) {
          const n = sounds.slice(stroke0).filter((s) => s.right === right).length;
          ensure(n > 0 && n <= 3, "missing or repeated splash on a straight run " + n);
        }
    }
    // Hug a real riverbank. The shoreward blade lifts by itself,
    // keeping both hands on the grips when the outside blade is driving.
    b.turn = b.angle = 0;
    b.speed = 0;
    h.z = -28;
    h.x = R.channel(1, h.z) + R.width(1, h.z) - 1.735;
    ensure(FrostSkiff.wet(h.x, h.z), "test shoreline became impassable");
    for (let i = 0; i < 14; i++) frame(1 / 30, true);
    const near = held()[1],
      far = held()[0];
    p.set(0, 1.529, 0).applyMatrix4(near.matrixWorld);
    q.set(0, 1.529, 0).applyMatrix4(far.matrixWorld);
    ensure(p.y > q.y + 0.093 && R.water(p.x, p.z) < 0, "oar caught the bank");
    // Cross the actual deck edge at the two-way ferry.
    b.speed = 6;
    b.angle = b.turn = 0;
    h.x = R.bridges[1].x;
    for (const d of [-5.17, -4.62, -3.79, -3.34, -0.3, 3.27, 3.81, 4.43, 5.19]) {
      h.z = R.bridges[1].z + d;
      b.cover = FrostSkiff.cover(h.x, h.z);
      frame(0.025, true);
    }
    b.speed = b.cover = 0;
    const angling = (g.range.angling = {
      angle: 0,
      time: 0,
      phase: "turn",
      age: 0,
      tension: 0,
      rush: false,
      reeling: false,
    });
    const still = new T.Vector3();
    for (const [phase, n] of [
      ["turn", 8],
      ["cast", 17],
      ["wait", 2],
      ["bite", 3],
      ["fight", 10],
      ["lift", 13],
      ["show", 3],
    ]) {
      angling.phase = phase;
      for (let i = 0; i < n; i++) {
        angling.age = i * 0.0625;
        angling.time += 0.0625;
        angling.tension = (1 - Math.cos(i * 0.533)) * 0.5;
        angling.rush = angling.reeling = phase === "fight";
        frame(0.0625);
        if (phase === "show") {
          if (i) ensure(still.distanceTo(boat.userData.tip) < 0.0001, "moving catch display");
          still.copy(boat.userData.tip);
        }
      }
    }
    stats.casts++;
    g.range.angling = null;
    g.range.skiff = null;
    const q0 = hero.quaternion.clone();
    L.step(view, boat, 0.034);
    ensure(!boat.visible && hero.quaternion.equals(q0), "landfall changed the rig");
    Art.release(hero);
    stats.weapons++;
  }
  ensure(paints.size === 4, "paints not distinct");
  let released = 0;
  name("Hunt cloth").material.map.addEventListener("dispose", () => released++);
  Art.release(boat);
  ensure(released === 1, "pennant map leaked");
  return stats;
}
if (require.main === module)
  inspect(sample, "Verified skiff, strokes, arch and casting").catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = sample;
