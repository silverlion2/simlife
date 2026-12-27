"use strict";
// Compare exact PC mouse hits with Three's normal full-resolution triangle
// test in the production rigs. No GPU read-back, timing sleeps or hit boxes.
const run = require("./hallmark-rigs");
async function inspect() {
  const T = THREE,
    F = Frost,
    S = FrostSightline;
  await Art.ready();
  Art.configure(false);
  function check(v, why) {
    if (!v) throw Error(why);
  }
  let probes = 0,
    hits = 0,
    overlaps = 0,
    layouts = 0,
    changes = 0,
    labels = 0,
    ranges = 0;
  function slow(cast, actor) {
    const solid = [];
    actor.traverseVisible((o) => {
      if (o.isMesh && o.castShadow) solid.push(o);
    });
    return cast.intersectObjects(solid, false)[0]?.distance ?? Infinity;
  }
  const accelerated = S.distance;
  function measure(cast, actor, why) {
    const d = slow(cast, actor);
    const copy = cast.ray.clone();
    const a = accelerated(cast, actor);
    check(d === a || Math.abs(d - a) < 1e-9, why + " " + [d, a]);
    check(copy.equals(cast.ray), "modified the shared ray");
    probes++;
    if (Number.isFinite(d)) hits++;
    return Number.isFinite(d);
  }
  function make(zone) {
    let seed = 3;
    const game = new F.World(
      F.initial(0),
      () => {},
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32,
    );
    game.s.wins.fill(4);
    game.s.best = 6;
    game.enter(zone, 2, -1, true);
    game.wave = 2;
    game.spawn();
    const boss = game.enemies.find((e) => e.kind === 2);
    check(boss, "missing boss");
    const bands = game.enemies.filter((e) => e.kind !== 2);
    check(bands.length > 1, "missing followers");
    // Real actors placed on a single sightline. A hammer, wing or shield
    // reaching across a neighbour counts only where the ray actually hits.
    const near = bands[0],
      far = bands[1];
    game.enemies = [far, boss, near];
    Object.assign(far, { x: 0.11, z: -0.73, angle: 0.73 });
    Object.assign(boss, { x: -0.09, z: 0, angle: 0 });
    Object.assign(near, { x: 0.02, z: 0.71, angle: -0.61 });
    game.h.x = 0;
    game.h.z = 3.4;
    const scene = new T.Scene(),
      gl = { shadowMap: { needsUpdate: false }, domElement: document.createElement("canvas") };
    const v = Object.assign(Object.create(FrostView.prototype), {
      game,
      scene,
      gl,
      pc: FrostPC.fresh(),
      units: new Map(),
      quality: "fast",
      treads: { contact() {} },
      t: 0,
      h: 600,
      w: 960,
      lootLabels: [],
      items: new Map(),
      cast: new T.Raycaster(),
      floor: new T.Plane(new T.Vector3(0, 1, 0), 0),
    });
    const hero = (v.hero = v.forgeKnight(game.s.equip));
    scene.add(hero);
    hero.userData.pose(FrostFencing.pose(game), 0, game);
    return v;
  }
  function pose(v, k) {
    Art.detail = v.quality = ["fast", "auto", "fine"][k];
    const [far, boss, near] = v.game.enemies;
    boss.swing = k === 1 ? 0.164 : 0;
    Object.assign(near, { dents: k, walk: 0.47 * k });
    if (k === 2) {
      near.buckler.hp = 0;
      near.breach = 1;
      near.stun = 0.5;
      near.reaction = {
        life: 0.188,
        span: 0.24,
        hit: { force: 1.1, side: 0.67, forward: -0.73, yaw: -0.16, school: 0 },
      };
    }
    far.angle -= 0.16;
    v.t += 0.079;
    v.poseUnits();
    v.scene.updateMatrixWorld(true);
  }
  function aim(v, k) {
    const top = k === 1;
    const c = (v.camera = top
      ? new T.OrthographicCamera(-9.6, 9.6, 6, -6, 0.1, 93)
      : new T.PerspectiveCamera(49.5, 1.6, 0.093, 184));
    v.chase = top ? null : {};
    const [x, y, z] = [
      [0.01, 2.27, 7.16],
      [0.011, 17.2, 9.4],
      [6.94, 2.5, 0.12],
    ][k];
    c.position.set(x, y, z);
    c.lookAt(0, 1.26, 0);
    c.updateMatrixWorld(true);
  }
  function sample(v) {
    const cast = v.cast;
    const scene = [...v.units.values()];
    const [cx, cy] = v.project(v.game.enemies[1], 1.52);
    const scale = FrostPursuit.unit(v, v.game.enemies[1]);
    for (const dx of [-1.68, -0.86, -0.27, -0.12, 0, 0.11, 0.34, 0.95, 1.74])
      for (const dy of [-1.44, -0.72, -0.16, 0.314, 0.83, 1.36]) {
        const x = cx + dx * scale,
          y = cy + dy * scale;
        cast.setFromCamera({ x: (x * 2) / v.w - 1, y: 1 - (y * 2) / v.h }, v.camera);
        if (scene.filter((actor, i) => measure(cast, actor, [v.game.zone, v.quality, i, dx, dy])).length > 1)
          overlaps++;
        const actual = v.combatAt(x, y, true);
        S.distance = slow;
        try {
          const control = v.combatAt(x, y, true);
          check(control === actual, "different target depth");
        } finally {
          S.distance = accelerated;
        }
      }
    layouts++;
  }
  const focus = document.createElement("section");
  focus.innerHTML =
    "<b></b><span></span><small></small><div><i></i></div><output class='strike-band'><u></u><mark></mark></output><aside class='armor-meter'><strong></strong><strong></strong><strong></strong></aside><em></em>";

  let now = 400;
  function pointer(v) {
    const g = v.game;
    const el = v.gl.domElement,
      p = v.pc,
      m = v.camera.matrixWorld.elements;
    const [far, boss, near] = g.enemies;
    const [x, y] = v.project(near, 1.28);
    const read = () => FrostPC.target(g, p, focus, m, v.underMouse);
    const step = (advance = 75) => S.update(v, (now += advance));
    const point = (a = x, b = y) =>
      S.observe(v, FrostViewport.pointer(v, { clientX: a, clientY: b, pointerType: "mouse" }));
    const ref = v.combatAt(x, y, true);
    const snapshot = () => JSON.stringify([g.h, g.target, g.lock, g.sight, g.move, g.s.equip]);
    const before = snapshot();
    point();
    step();
    check(
      el.dataset.intent === "attack" && g.enemies.includes(ref) && v.underMouse === ref,
      "hover priority",
    );
    check(!read() && !focus.hidden && focus.classList.contains("reading-foe"), "hover issued mark");
    check(focus.querySelector("b").textContent.includes(FrostStill.name(g, ref, false)), "wrong name");
    check(focus.querySelector("span").textContent === ref.hp + " / " + ref.max, "wrong hp");
    check(snapshot() === before, "read-only hover changed a command");
    for (const who of g.enemies) {
      g.lock = who;
      check(read() === who && !focus.classList.contains("reading-foe"), "lock priority");
    }
    g.lock = null;
    g.sight = far;
    check(read() === far, "camera priority");
    g.sight = null;
    const fee = { x: near.x, z: near.z, gear: g.s.equip[0] };
    g.drops = [fee];
    v.lootLabels = [{ x, y, w: 20, h: 8, item: fee }];
    step();
    check(
      el.dataset.intent === "claim" && !v.underMouse && !read() && focus.hidden,
      "loot label leaked target",
    );
    g.drops = [];
    step();
    check(v.underMouse === ref, "stale label stole hover");
    v.lootLabels = [];
    v.walkPointer = {};
    step();
    check(!v.underMouse && el.dataset.intent === "move", "steering must not target");
    v.walkPointer = null;
    point();
    step();
    const same = v.underMouse;
    S.modifier(v, { key: "Control", ctrlKey: true });
    step(1);
    check(!v.underMouse && el.dataset.intent === "move", "attack cursor under Ctrl");
    S.modifier(v, { key: "Control", ctrlKey: false });
    step(1);
    check(v.underMouse === same && el.dataset.intent === "attack", "stale stationary cursor after Ctrl");
    v.uiScale = 2;
    point(x * 2, y * 2);
    step();
    check(same && v.underMouse === same, "ui scale");
    v.uiScale = 1;
    point();
    step();
    p.focus = 2;
    check(read() === g.nearest(g.h, 11), "nearest preference");
    p.focus = 0;
    step();
    check(!read() && focus.hidden && !v.cursorSpot && !el.dataset.intent, "preference off");
    p.focus = 1;
    point();
    step();
    v.frozen = {};
    step();
    check(!v.underMouse && !v.cursorSpot && !el.dataset.intent, "still picked");
    v.frozen = null;
    point();
    step();
    S.clear(v);
    check(!v.underMouse && !v.cursorSpot && !el.dataset.intent, "leave");
    labels++;
    // Verify region-specific names and plate feedback even for enemies
    // using the same base class. Keep the player's real order unchanged.
    for (const mob of [
      { knell: true },
      { mooring: 0 },
      { hollow: 1, elite: 1 },
      { roadborn: 0 },
      { raider: true },
    ]) {
      const e = { ...near, ...mob, buckler: undefined, dents: 1, breach: 1.2 };
      if (mob.raider) g.caravan = {};
      g.enemies.push(e);
      v.underMouse = e;
      check(
        !read() &&
          focus.classList.contains("open") &&
          focus.textContent.includes(FrostStill.name(g, e, false)),
        "missing enemy identity",
      );
      g.enemies.pop();
      v.underMouse = null;
      g.caravan = null;
    }
    check(snapshot() === before, "inspecting changed the hero");
  }
  function seam(v) {
    const unit = v.units.get(v.game.enemies[1]);
    const s = unit.userData.hitSurface;
    check(s?.draw, "no articulated surface");
    const cast = v.cast;
    const g = s.geom;
    const old = s.draw.material;
    const m = (s.draw.material = old.clone());
    try {
      for (const side of [T.FrontSide, T.BackSide, T.DoubleSide]) {
        m.side = side;
        const pos = g.attributes.position;
        for (let j = 0; j < 12; j++) {
          const target = new T.Vector3()
            .fromBufferAttribute(pos, Math.floor((pos.count * (j + 0.3)) / 12))
            .applyMatrix4(s.draw.matrixWorld);
          const axis = new T.Vector3().setComponent(j % 3, j % 2 ? 1 : -1);
          cast.set(target.clone().addScaledVector(axis, -6), axis);
          measure(cast, unit, "axis");
          cast.near = 5.85;
          cast.far = 6.13;
          measure(cast, unit, "near/far");
          cast.near = 0;
          cast.far = Infinity;
          ranges++;
        }
      }
      const mask = cast.layers.mask;
      cast.layers.disableAll();
      check(!measure(cast, unit, "layers"), "invisible layer");
      cast.layers.mask = mask;
      unit.visible = false;
      check(!measure(cast, unit, "hidden"), "hit invisible model");
      unit.visible = true;
      const count = g.drawRange.count;
      g.setDrawRange(0, 6);
      measure(cast, unit, "limited draw range");
      g.setDrawRange(0, count);
      const piece = new T.Mesh(new T.BoxGeometry(0.6, 0.2, 0.3), m);
      piece.castShadow = true;
      piece.position.set(0, 1, 5);
      unit.add(piece);
      unit.updateMatrixWorld(true);
      cast.set(
        unit.localToWorld(new T.Vector3(0, 1, 8)),
        new T.Vector3(0, 0, -1).transformDirection(unit.matrixWorld),
      );
      check(measure(cast, unit, "separate moving plate"), "separate mesh");
      const live = accelerated(cast, unit);
      piece.visible = false;
      measure(cast, unit, "lost plate");
      check(accelerated(cast, unit) > live, "missing plate still interactive");
      piece.removeFromParent();
      piece.geometry.dispose();
      changes++;
    } finally {
      s.draw.material = old;
      m.dispose();
    }
  }
  for (const z of [0, 1, 2]) {
    const v = make(z);
    for (const k of [0, 1, 2]) {
      pose(v, k);
      aim(v, k);
      sample(v);
      pointer(v);
    }
    seam(v);
    Art.release(v.hero);
    for (const actor of v.units.values()) Art.release(actor);
  }
  check(overlaps > 10 && hits > 70 && hits < probes, "insufficient direct hits or occlusion");
  return { layouts, probes, hits, overlaps, changes, labels, ranges };
}
run(inspect, "Checked mouse targets against full-resolution combat meshes").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
