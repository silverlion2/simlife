"use strict";
// The real ornament and articulated knight, without a GPU. Exercise
// the same display camera, cloth, guard triangles and tape as the game.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE, A = FrostArsenal, M = Art.mirrors;
  const ensure = (condition, message) => {
    if (!condition) throw Error(message);
  };
  const equal = (a, b, d = 0) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= d);
  const stats = { angles: 0, frames: 0, stills: 0, seeks: 0, falls: 0, jump: 0, gap: 1, triangles: 0, showcase: 0 };
  const s = Frost.initial(0), game = new Frost.World(s);
  const gear = s.equip.slice();
  const base = {
    x: 0, z: 0, walk: 0, cast: 0, flash: 0, swing: 0, dash: 0, combo: 1, angle: 0, hp: 100, max: 100,
  };
  const p = new T.Vector3(), u = p.clone(), v = p.clone();
  const position = (o) => o.userData.hitSurface.geom.attributes.position;

  // Use the production turntable and the cabinet's actual aspect ratio.
  // The stubbed renderer only captures camera matrices. A player without
  // a single win may still look at all the locked rewards.
  const view = Object.create(FrostView.prototype);
  const screen = document.createElement("div");
  screen.className = "showpiece";
  screen.innerHTML =
    '<div class="prism-case-top"></div>' +
    '<canvas width="899" height="785" id="glassPiece"></canvas>' +
    '<div class="studio-tools"><output></output><button data-act="detail:-1"></button>' +
    '<button data-act="detail:1"></button></div>';
  document.body.append(screen);
  const canvas = screen.querySelector("canvas");
  canvas.tabIndex = 0;
  const target = document.createElement("canvas");
  let subject, camera;
  Object.assign(view, {
    game,
    studio: {
      domElement: target,
      setSize(w, h) {
        target.width = w;
        target.height = h;
      },
      render(scene, cam) {
        subject = scene.children[0];
        camera = cam;
        scene.updateMatrixWorld(true);
        cam.updateMatrixWorld(true);
      },
    },
  });
  const frame = new T.Box3();
  function visible(o) {
    const vertices = position(o);
    frame.makeEmpty();
    for (let k = 0; k < vertices.count; k++) {
      const pt = p.fromBufferAttribute(vertices, k).applyMatrix4(o.matrixWorld).project(camera);
      ensure(Math.abs(pt.x) < 0.96 && Math.abs(pt.y) < 0.96, "clipped ornament " + pt.toArray());
      frame.expandByPoint(pt);
    }
    stats.angles++;
    return frame.getSize(p);
  }
  const hint = () => screen.querySelector(".prism-case-top").textContent;
  function space(options = {}) {
    return canvas.dispatchEvent(new KeyboardEvent("keydown", {
      code: "Space", key: " ", bubbles: true, cancelable: true, ...options,
    }));
  }
  function proveControls(model, quiet) {
    const before = position(model).array.slice();
    const original = view.inspection.replay;
    let calls = 0;
    view.inspection.replay = (sample) => {
      calls++;
      view.inspection.study(sample(0.36));
    };
    canvas.focus();
    ensure(canvas.getAttribute("aria-keyshortcuts") === "Space", "missing keyboard hint");
    ensure(hint().includes(quiet ? "切换定格" : "试摇"), "wrong motion preference");
    ensure(space({ ctrlKey: true }), "intercepted browser shortcut");
    ensure(!space() && hint().includes("复位"), "Space not handled");
    const hold = position(model).array.slice();
    ensure(!equal(before, hold), "trial never moved");
    ensure(quiet ? !calls : calls === 1, "did not respect motion preference");
    space({ repeat: true });
    ensure(equal(hold, position(model).array), "repeated key moved or reset the prize");
    canvas.dispatchEvent(new MouseEvent("dblclick", { button: 0, bubbles: true }));
    ensure(equal(before, position(model).array, 1e-6), "double-click failed to return to rest");
    view.inspection.replay = original;
  }
  const jewels = [];
  for (let id = 1; id <= 4; id++) {
    const before = JSON.stringify(s);
    view.feedback = id % 2;
    M.preview(view, canvas, id);
    proveControls(subject, view.feedback === 0);
    ensure(subject.userData.ornament === id, "wrong prize " + id);
    const g = subject.userData.hitSurface.geom;
    const start = position(subject).array.slice();
    ensure(jewels.every((q) => !equal(q, start)), "repeated jewel geometry " + id);
    jewels.push(start);
    stats.showcase = Math.max(stats.showcase, g.index.count / 3);
    for (let j = 0; j < 12; j++) {
      view.inspection.turn(Math.PI / 6);
      ensure(visible(subject).y > 1.34, "unreadable single prize");
    }
    view.inspection.study({ sample: 0.318 });
    const moved = position(subject).array.slice();
    visible(subject);
    ensure(!equal(moved, start), "stuck casting");
    view.inspection.study({ sample: 0.318 });
    ensure(equal(moved, position(subject).array, 1e-6), "animation advanced during pause");
    view.inspection.study({ sample: 1 });
    ensure(equal(start, position(subject).array, 1e-6), "jewel did not settle");
    ensure(before === JSON.stringify(s), "viewing a locked prize changed the save");
  }

  for (const weapon of A.names[0].keys()) {
    const id = (weapon % 4) + 1;
    s.equip[0] = A.styled(gear[0], weapon, 0);
    const before = JSON.stringify(s);
    M.preview(view, canvas, 0);
    ensure(!hint() && space(), "old trial still active");
    ensure(!subject.userData.ornament, "taking off the ornament left a mount");
    view.feedback = weapon % 2;
    M.preview(view, canvas, id, undefined, true);
    const rig = subject.userData.ornament;
    ensure(rig?.id === id, "wrong worn model " + weapon);
    const live = position(subject).array.slice();
    proveControls(rig.root, view.feedback === 0);
    ensure(equal(position(subject).array, live), "trial moved the combat rig");
    ensure(visible(rig.root).y > 0.4, "worn prize too small " + weapon);
    const crop = view.inspection.crop();
    ensure(crop.zoom >= 2 && crop.offset < 0, "camera missed rear belt");
    view.inspection.magnify(0);
    ensure(view.inspection.crop().zoom === 1, "full body reset failed");
    visible(rig.root);
    ensure(before === JSON.stringify(s), "preview changed actual clothing");
  }
  s.equip[0] = gear[0];
  view.clearStudio();
  ensure(space() && !hint(), "closed cabinet still owns Space");
  screen.remove();

  const local = new T.Matrix4();
  const prior = p.clone();
  const plain = Art.warrior(-1, -1, gear, false);
  const worn = Art.warrior(-1, -1, gear, false, null, { ornament: 1 });
  ensure(!plain.userData.ornament, "unearned attachment");
  const capeOf = (o) => o.userData.mantle.children.find((q) => q.userData.inertia);
  ensure(!capeOf(plain).userData.beltGuide, "unearned cloth constraint");
  ensure(
    equal(plain.userData.hitSurface.geom.index.array, worn.userData.hitSurface.geom.index.array),
    "changed guard topology",
  );
  for (const [t, swing] of [[0, 0], [0.04, 0.276], [0.2, 0.116]]) {
    for (const actor of [plain, worn]) actor.userData.pose({ ...base, swing }, t);
    ensure(equal(position(plain).array, position(worn).array), "ornament moved the weapon or target");
  }
  Art.release(plain);
  Art.release(worn);

  // Put every grip through a sharp reversal and a cut at each refresh
  // rate. Use the dynamic cape and its real garment width for contact.
  for (const weapon of A.names[0].keys()) {
    const coat = weapon % 3;
    const id = 1 + (weapon % 4);
    const armor = gear.map((item, i) => {
      const prize = FrostHallmark.sample({ ...item, tier: 2 }, (i + weapon) % 5);
      return A.styled(prize, i ? (i + coat + 1) % 3 : weapon, 0);
    });
    const variant = {
      ornament: id,
      regalia: { badges: 63, patina: coat },
      gadget: FrostGadgets.recipe(coat, 3, 1),
      likeness: { ...FrostLikeness.base, helm: coat },
    };
    const actor = Art.contours.actor(() => Art.warrior(-1, -1, armor, false, null, variant));
    const rig = actor.userData.ornament, cape = capeOf(actor);
    const { root, clip, plate, hinge } = rig;
    const gem = position(root);
    const surface = root.userData.hitSurface;
    const cloth = cape.geometry.attributes.position, skin = cape.userData.inertia;
    const stride = cape.geometry.parameters.widthSegments + 1;
    ensure(root.parent === cape && cape.userData.beltGuide, "missing cloth support");
    stats.triangles = Math.max(stats.triangles, surface.geom.index.count / 3);
    ensure(root.children.filter((o) => o.isMesh).length === 1, "unbatched jewel");
    ensure(!!rig.rotor === (id === 2), "wrong moving parts");
    const g = new Frost.World(Frost.initial(0), () => {}, () => 0.51);
    g.s.equip = armor;
    g.enter(0);
    const unit = g.h;
    for (const rate of [15, 30, 60, 144]) {
      let lo = 1, hi = -1;
      for (let i = 0; i <= rate * 0.72; i++) {
        const t = i / rate;
        unit.x = 1.5 * Math.min(t, 0.23) - 1.7 * Math.max(t - 0.23, 0);
        unit.z = 3.6;
        unit.walk = 8.9 * Math.min(t, 0.5);
        unit.angle = t < 0.112 ? 0 : t < 0.329 ? 1.51 : -1.46;
        unit.dash = t > 0.24 && t < 0.421 ? 0.15 : 0;
        unit.combo = 2;
        unit.swing = t > 0.426 ? 0.74 - t : 0;
        g.time = rate + t;
        const pose = FrostFencing.pose(g);
        actor.userData.pose(pose, g.time, g);
        actor.updateMatrixWorld(true);
        local.copy(plate.matrixWorld).invert().multiply(cape.matrixWorld);
        if (i) stats.jump = Math.max(stats.jump, prior.distanceTo(clip.position));
        prior.copy(clip.position);
        hi = Math.max(hi, hinge.rotation.z);
        lo = Math.min(lo, hinge.rotation.z);
        for (let j = stride; j < cloth.count; j++) {
          u.fromBufferAttribute(cloth, j);
          v.fromBufferAttribute(cloth, j - stride);
          ensure(u.distanceTo(v) < skin.stop[j] * 1.045, "stretched thread " + j);
          u.applyMatrix4(local);
          if (u.x * u.x + u.y * u.y < 0.126 ** 2) stats.gap = Math.min(stats.gap, -u.z);
        }
        ensure((gem.getY(i) + surface.geom.attributes.normal.getX(i)) ** 2 < 10, "invalid surface");
        if (i === Math.floor(rate * 0.39)) {
          const locked = gem.array.slice();
          actor.userData.pose(pose, g.time, g);
          ensure(equal(locked, gem.array, 1e-6), "held joint drift");
          stats.stills++;
        }
        stats.frames++;
      }
      ensure(hi - lo > 0.051, "stiff suspension at " + rate);
    }
    // The hero remains on screen after a defeat. Follow both shoulders
    // all the way down and check every metal edge against the floor.
    for (const side of [-0.91, 0.19, 0.85]) {
      for (const direction of [-1, 1]) {
        const forward = direction * Math.sqrt(1 - side * side);
        const reaction = { life: 0.127, span: 0.236, hit: { force: 1.46, side, forward, yaw: 0.48, school: 0 } };
        for (const fall of [0.12, 0.314, 0.402, 0.54, 0.69]) {
          actor.userData.pose({ ...base, hp: 0, angle: 0.74, fall, reaction }, 5 + fall);
          actor.updateMatrixWorld(true);
          const m = root.matrixWorld.elements;
          for (let i = 0; i < gem.count; i++) {
            const y = m[1] * gem.getX(i) + m[5] * gem.getY(i) + m[9] * gem.getZ(i) + m[13];
            ensure(y > -0.001, "pendant crossed the floor");
          }
          stats.falls++;
        }
      }
    }
    Art.release(actor);
  }
  ensure(stats.jump < 0.037 && stats.gap > 0.024 && stats.gap < 0.5, "broken fastener or clipped cloth");
  ensure(stats.triangles < 3300 && stats.showcase < 6800, "ornament triangle budget");

  // The recorder stores the rigid joints and cape. Seeking must rebuild
  // the secondary mesh at the exact sample without running the integrator.
  const hero = Art.warrior(-1, -1, gear, false, null, {
    ornament: 2,
    likeness: { ...FrostLikeness.base, helm: 2 },
  });
  const tape = {
    game: { practice: { mode: 0 } },
    hero,
    units: new Map(),
    items: new Map(),
    fx: [],
    light: new T.DirectionalLight(),
    scene: new T.Scene(),
    gl: { shadowMap: {} },
  };
  const jewel = position(hero.userData.ornament.root);
  const cloth = capeOf(hero).geometry.attributes.position;
  const shots = [];
  for (let i = 0; i < 9; i++) {
    tape.t = 2.017 + 0.073 * i;
    const pose = {
      ...base,
      x: -i * 0.041,
      walk: i * 0.521,
      angle: i < 4 ? -0.363 : 1.225,
      swing: i < 4 ? 0 : Math.max(0, 0.291 - 0.073 * (i - 4)),
    };
    hero.userData.pose(pose, tape.t);
    FrostRewind.record(tape);
    shots.push([jewel.array.slice(), cloth.array.slice()]);
  }
  const recording = FrostRewind.open(tape);
  ensure(recording?.tape.clips.length === shots.length, "lost training frames");
  ensure(!equal(shots[0][0], shots[4][0]), "no movement on tape");
  tape.frozen = {};
  for (const i of [1, 6, 0, 3, 8, 4, 2, 5, 0, 7]) {
    FrostRewind.seek(tape, recording, i);
    ensure(equal(shots[i][0], jewel.array, 1e-6), "wrong jewel on seek " + i);
    ensure(equal(shots[i][1], cloth.array), "wrong cape on seek " + i);
    stats.seeks++;
  }
  FrostRewind.close(tape, recording);
  ensure(equal(shots.at(-1)[0], jewel.array), "F3 left the wheel in the past");
  ensure(equal(shots.at(-1)[1], cloth.array), "F3 bent the live cloth");
  Art.release(hero);
  return stats;
}
run(inspect, "Verified the four earned ornaments, cabinet, guard, cape and wheel on tape").catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
