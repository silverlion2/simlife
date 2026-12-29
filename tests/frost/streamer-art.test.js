"use strict";
// Draw with the real 3D meshes on CPU, including the wolf's moving antler.
// No renderer, image decoding, input globals or browser storage required.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model");
const S = require("../../js/frost/streamer");
const W = require("../../js/frost/wild");
const Chase = require("../../js/frost/chase");
const Art = require("./fauna-rig")(["paws", "hydraulics", "creatures"]);
const ctx = vm.createContext({ Art, FrostStreamer: S, FrostChase: Chase });
for (const name of ["effects", "streamer-art"]) {
  const filename = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const A = vm.runInContext("FrostStreamerArt", ctx),
  T = Art.T;
const point = () => new T.Vector3();
const { abs, PI } = Math;
function fixture(zone, wave, fast = false) {
  const save = F.initial(0);
  save.wins = [2, 2, 2];
  const g = new F.World(
    save,
    (k, p) => {
      if (k === "streamer") A.event(view, p);
    },
    () => 0.5
  );
  assert(g.enterMoot(zone));
  if (wave > 1) {
    g.enemies = [];
    g.wave = wave - 1;
    g.spawn();
  }
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 80);
  camera.position.set(0, 19, 23);
  camera.lookAt(0, 0.77, 0);
  camera.updateMatrixWorld();
  const view = {
    w: 1280,
    h: 800,
    game: g,
    camera,
    scene: new T.Scene(),
    units: new Map(),
    text: [],
    fx: [],
    quality: fast ? "fast" : "fine",
    feedback: fast ? 0 : 1,
    timed(o, life, tick) {
      this.scene.add(o);
      this.fx.push({ o, life, tick });
    },
    project(p, y) {
      const v = point().set(p.x, y, p.z).project(camera);
      return [((1 + v.x) * this.w) / 2, ((1 - v.y) * this.h) / 2];
    },
  };
  A.mount(view);
  const root = A.root(view);
  const update = (dt = 0) => {
    A.update(view, dt);
    view.scene.updateMatrixWorld(true);
  };
  update();
  return { view, g, s: S.current(g), root, update };
}
function measure(root) {
  const v = point(),
    bounds = new T.Box3();
  let calls = 0,
    faces = 0;
  root.traverseVisible((o) => {
    assert(o.matrixWorld.elements.every(Number.isFinite), o.name);
    if (!o.isMesh) return;
    calls++;
    const g = o.geometry;
    assert(g.index && g.index.count > 0);
    faces += g.index.count / 3;
    for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      bounds.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
  });
  return { calls, faces, bounds };
}
function stitch(root) {
  const cloth = root.getObjectByName("Woven forked tails");
  const p = cloth.geometry.attributes.position;
  const rows = p.count / 18 - 1;
  assert(rows === 13 || rows === 24);
  for (let i = 1; i < rows - 3; i++) {
    // The two central threads have different lengths, reproduced
    // identically at both levels of detail before the forked hem.
    for (const d of [0, 1]) {
      const j = 9 * (d * (rows + 1) + i) + 4;
      const step = point()
        .fromBufferAttribute(p, j)
        .distanceTo(point().fromBufferAttribute(p, j - 9));
      assert(abs(step * rows - (0.719 + 0.124 * d)) < 0.00002, "stretched cloth " + step * rows);
    }
  }
  return p.array.slice();
}
test("a fresh or repeated scene retains one pose, finite ground geometry and a bounded number of draws", () => {
  for (const fast of [false, true])
    for (const zone of [0, 1, 2])
      for (const wave of [1, 2, 3]) {
        const { view, g, root, update, s } = fixture(zone, wave, fast);
        const before = JSON.stringify(g.moot);
        const cloth = stitch(root);
        const { calls, faces, bounds } = measure(root);
        assert(calls <= 12 && calls >= 4 && faces < 6600);
        assert(bounds.min.y >= 0 && bounds.max.y < 3.5);
        update(0.45);
        assert.deepEqual(stitch(root), cloth);
        assert.equal(JSON.stringify(g.moot), before);
        s.age = 0.513;
        update(0.025);
        if (!fast) assert.notDeepEqual(stitch(root), cloth);
        const mesh = root.getObjectByName("Woven forked tails");
        let released = 0;
        mesh.geometry.addEventListener("dispose", () => released++);
        A.mount(view);
        assert.equal(released, 1);
        assert.equal(root.parent, null);
        assert.equal(view.scene.children.length, 1);
        g.moot.stage = null;
        update();
        assert(!A.root(view) && !view.scene.children.length);
      }
});

test("the sliding eye, reversible shuttle and rotating sector use the logical footprint at every sampled frame", () => {
  for (const [zone, wave] of [
    [0, 1],
    [1, 2],
    [2, 2],
  ]) {
    const { view, root, s, update } = fixture(zone, wave);
    const pin = root.getObjectByName("Captured favour");
    const rotor = root.getObjectByName("Following wind");
    const trail = root.getObjectByName("Spun fire");
    for (let i = 0; i < 88; i++) {
      s.age = i * 0.113;
      view.camera.position.set(12 * Math.sin(s.age), 14, 12 * Math.cos(s.age));
      view.camera.lookAt(0, 0, 0);
      view.camera.updateMatrixWorld();
      update(0.113);
      if (rotor) {
        assert.equal(rotor.rotation.y, S.gate(s).angle);
        assert(Math.abs(rotor.parent.position.x - s.center.x) < 1e-8);
        const p = pin.getWorldPosition(point()),
          x = p.x - s.center.x,
          z = p.z - s.center.z;
        const lead = Chase.wrap(Math.atan2(x, z) - S.gate(s).angle) * s.side;
        assert(lead > 0 && lead < s.arc - 0.1);
        assert(abs(Math.hypot(x, z) - s.radius) <= s.width - 0.25);
      } else {
        const p = trail ? S.shuttle(s) : S.knot(s);
        assert(pin.getWorldPosition(point()).distanceTo(point().set(p.x, p.y, p.z)) < 1e-6);
        if (trail) assert.equal(trail.visible, !p.wait && p.u > 0);
      }
      const clasp = pin.getObjectByName("Chased clasp");
      const facing = point().set(0, 0, 1).transformDirection(clasp.matrixWorld);
      const camera = point().setFromMatrixColumn(view.camera.matrixWorld, 2);
      assert(facing.dot(camera) > 0.49, "edge-on seal");
      stitch(root);
    }
    Art.release(root);
  }
});

test("the pin stays on a live wolf through crouch and flight and is released into a fixed pickup on death", () => {
  const { view, g, root, s, update } = fixture(0, 2);
  const e = s.owner,
    actor = Art.creature(1);
  g.h.inv = 2;
  view.scene.add(actor);
  view.units.set(e, actor);
  assert(W.begin(g, e));
  const clasp = root.getObjectByName("Bail");
  const count = actor.userData.hitSurface.parts.length;
  let leap = false;
  for (let i = 0; i < 42; i++) {
    g.step(0.025);
    actor.userData.pose(e, g.time, g);
    const jaw = actor.userData.fangs.tip(0);
    update(0.025);
    const antler = actor.userData.fangs.head.localToWorld(point().set(s.side * 0.531, 0.703, -0.151));
    assert(clasp.position.distanceTo(antler) < 1e-6);
    assert(jaw.distanceTo(actor.userData.fangs.tip(0)) < 1e-7);
    assert.equal(actor.userData.hitSurface.parts.length, count);
    assert(measure(root).bounds.min.y >= 0);
    leap ||= !!e.hunt?.fired;
  }
  assert(leap);
  const where = root.getObjectByName("Captured favour").position;
  const origin = where.clone();
  g.hit(e, 1e6, "direct");
  assert(s.drop);
  view.units.delete(e);
  Art.release(actor);
  update();
  assert.equal(where.distanceTo(origin), 0);
  s.age += 0.21;
  update();
  const falling = where.clone();
  update();
  assert(where.distanceTo(origin) > 0.01 && where.distanceTo(falling) === 0);
  s.age += 0.39;
  update();
  assert(!clasp.visible && where.x === s.drop.x && where.z === s.drop.z);
  assert(measure(root).bounds.min.y >= 0);
  Art.release(root);
});

test("the off-screen objective uses the combat bearing, stays inside enemy pointers and yields to labels", () => {
  const { view, g, root } = fixture(0, 1);
  const rotations = [],
    used = [];
  const c = {
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    stroke() {},
    fill() {},
    rotate(a) {
      rotations.push(a);
    },
  };
  A.paint(view, c, [], used);
  assert(!used.length, "the visible cord should not have a pointer");
  const p = S.cue(g).point,
    w = view.w,
    h = view.h;
  view.project = () => [-1e5, -1e5]; // pursuit's return value behind the lens
  for (const azimuth of [0, PI * 0.5, PI, -PI * 0.5]) {
    view.chase = { azimuth };
    const expected = Chase.indicator(view.chase, g.h, p);
    const bar = {
      x: w * (0.5 + 0.322 * Math.sin(expected)),
      y: h * (0.477 - 0.211 * Math.cos(expected)),
      half: 20,
      top: 5,
      bottom: 7,
    };
    used.length = 0;
    A.paint(view, c, [bar], used);
    assert.equal(used.length, 1);
    assert.equal(rotations.pop(), expected);
    const { x, y, size } = used[0];
    const high = y - size * 0.5;
    assert(high > 90 && high < h - 78 && x > 24 && x < w - 24);
    assert(abs(x - bar.x) > bar.half + 18 || abs(high - bar.y) > 25);
    assert(Math.hypot((x / w - 0.5) / 0.378, (high / h - 0.477) / 0.282) < 0.89);
  }
  view.frozen = true;
  A.paint(view, c);
  assert(!rotations.length);
  Art.release(root);
});

test("gold and silver action badges leave visor space, switch immediately and reserve their places for numbers", () => {
  const { view, g, root, s, update } = fixture(2, 1);
  const tags = [];
  const c = {
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    fillText(text, x, y) {
      tags.push({ text, x, y });
    },
  };
  const bars = [s.silver, s.gold].map((e, i) => ({
    e,
    x: 258 + i * 169,
    y: 293,
    half: 34,
    top: 6,
    bottom: 9,
  }));
  const used = [{ x: 210, y: 307, w: 22, size: 31 }];
  const blocked = [used[0], { x: 304, y: 307, w: 22, size: 31 }];
  A.paint(view, c, bars, used);
  assert.deepEqual(
    tags.map((t) => t.text),
    ["法", "刃"]
  );
  assert(tags[0].x > bars[0].x);
  assert.equal(used.length, 3);
  tags.length = 0;
  A.paint(view, c, bars, blocked);
  assert.deepEqual(
    tags.map((t) => t.text),
    ["刃"]
  );
  tags.length = 0;
  S.hit(g, s.silver, 13, "frost");
  update();
  assert(!root.getObjectByName("Captured favour").visible);
  assert(root.getObjectByName("Gold favour").visible);
  A.paint(view, c, bars, []);
  assert.deepEqual(
    tags.map((t) => t.text),
    ["刃"]
  );
  Art.release(root);
});

test("a single cosmetic return hides the objective immediately and expires cleanly, including reduced feedback", () => {
  for (const fast of [true, false]) {
    const { view, g, s, root, update } = fixture(1, 1, fast);
    const a = S.wing(s);
    g.h.x = s.owner.x + Math.sin(a);
    g.h.z = s.owner.z + Math.cos(a);
    const origin = root.getObjectByName("Captured favour").getWorldPosition(point());
    if (fast) view.pc = { numbers: 2 };
    S.hit(g, s.owner, 2, "art");
    assert.equal(view.fx.length, 1);
    assert.equal(view.text.length, fast ? 0 : 1);
    assert.equal(root.visible, false);
    const fx = view.fx[0],
      before = JSON.stringify(g.moot);
    assert(fx.life > 0 && fx.life < 1);
    assert.equal(!!fx.o.getObjectByName("Woven forked tails"), !fast);
    if (!fast) assert(fx.o.getObjectByName("Captured favour").position.distanceTo(origin) < 1e-6);
    for (const u of [0, 0.25, 0.639, 1]) {
      fx.tick(u);
      update();
      assert.equal(root.visible, false);
      assert(measure(fx.o).bounds.min.y > 0);
    }
    assert.equal(JSON.stringify(g.moot), before);
    g.wave++;
    fx.tick(1);
    assert(!fx.o.visible);
    Art.release(fx.o);
    update();
    assert.equal(view.scene.children.length, 0);
  }
});
