"use strict";
// The CPU rig keeps the real renderer geometry, cloth and transforms.
// Only path rasterization is stubbed here. kite-rigs checks the pixels.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const A = require("../../js/frost/soar"),
  Art = require("./fauna-rig")([]);
let strokes = 0;
class Path2D {
  constructor(line) {
    assert.equal(typeof line, "string");
    assert.ok(line.startsWith("M") && !/undefined|NaN|Infinity/.test(line));
  }
}
const document = {
  createElement(tag) {
    assert.equal(tag, "canvas");
    return {
      getContext() {
        let depth = 0;
        const stroke = () => {
          strokes++;
        };
        const noop = () => {};
        return {
          save() {
            depth++;
          },
          restore() {
            assert.ok(depth-- > 0);
          },
          clip: noop,
          stroke,
          fill: stroke,
          ellipse: noop,
          lineTo: noop,
          moveTo: noop,
          beginPath: noop,
          scale: noop,
          rotate: noop,
          translate: noop,
          setTransform: noop,
          createLinearGradient() {
            return { addColorStop: noop };
          },
        };
      },
    };
  },
};
const filename = path.resolve(__dirname, "../../js/frost/kite-art.js");
vm.runInNewContext(
  fs.readFileSync(filename, "utf8"),
  { Art, FrostSoar: A, document, Path2D },
  { filename }
);
const { T, kite: K } = Art;
function view(fast = true) {
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xabcadf, 35, fast ? 82 : 103);
  return { scene, game: { s: { kites: { mask: 0 } }, range: {} }, software: fast, feedback: 2 };
}

function files(group) {
  const meshes = [];
  group.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  return meshes;
}
function release(item) {
  const pending = new Set();
  const seen = (object) => {
    pending.add(object);
    object.addEventListener("dispose", () => pending.delete(object));
  };
  for (const o of files(item)) {
    seen(o.geometry);
    seen(o.material);
    if (o.material.map) seen(o.material.map);
  }
  Art.release(item);
  assert.equal(pending.size, 0);
}
test("twelve paintings have bowed frames, a fixed bridle and finite sewn streamers", () => {
  assert.equal(new Set(K.names).size, A.spots.length);
  assert.equal(new Set(K.colors).size, A.spots.length);
  const v = view();
  assert.equal(K.fair(v, -1), null);
  assert.equal(K.fair(v, 12), null);
  for (const low of [true, false])
    for (let i = 0; i < 12; i++) {
      v.software = low;
      const before = strokes;
      const group = K.fair(v, i),
        u = group.userData.kite;
      assert.equal(group.name, K.names[i]);
      assert.ok(strokes - before > 120);
      assert.equal(files(group).length, 3);
      group.position.set(22.5, 4.48, 3.36);
      group.rotation.y = -0.69;
      group.scale.setScalar(0.49);
      const seal = group.position.clone(),
        anchor = new T.Vector3();
      const pos = u.ribbons.mesh.geometry.attributes.position;
      const saved = pos.array.slice();
      let triangles = 0;
      for (const m of files(group)) {
        const f = m.geometry;
        triangles += f.index.count / 3;
        for (const a of Object.values(f.attributes)) assert(!a.array.some((x) => !Number.isFinite(x)));
        assert.ok(!m.castShadow);
        assert.ok(m.userData.ownShutter);
        if (m.material.map) {
          assert.equal(m.material.map.image.width, v.software ? 640 : 1024);
          f.computeBoundingBox();
          assert.ok(f.boundingBox.max.z - f.boundingBox.min.z > 1);
        }
      }
      assert.ok(triangles < (v.software ? 6200 : 11500));
      for (let t = 1; t < 53; t++) {
        K.wave(v, group, t / 11);
        group.updateMatrixWorld();
        u.pivot.getWorldPosition(anchor);
        assert.ok(anchor.distanceTo(seal) < 1e-6);
        assert.equal(group.rotation.y, -0.69);
        assert.equal(group.scale.x, 0.49);
        assert.ok(!pos.array.some((x) => !Number.isFinite(x) || Math.abs(x) > 4.5));
      }
      assert.ok(pos.array.some((n, i) => Math.abs(n - saved[i]) > 0.27));
      v.feedback = 0;
      K.wave(v, group, 100);
      const stamp = pos.version;
      K.wave(v, group, 120);
      assert.equal(stamp, pos.version);
      v.feedback = 2;
      release(group);
    }
});
test("approach, collection, recall and return honour each saved bit without a second burst", () => {
  const v = view(),
    g = v.game,
    r = g.range;
  const root = K.build(v),
    u = root.userData.kites;
  K.step(v, root, 0.025);
  assert.ok(!root.visible);
  const bird = (r.scout = A.create({ x: 0, z: 55, angle: Math.PI }));
  K.step(v, root, 0.025);
  assert.ok(root.visible);
  assert.ok(u.sites[8].socket.visible);
  assert.ok(u.sites.some((s) => !s.group));
  const blueprints = [];
  for (const p of A.spots) {
    Object.assign(bird, { x: p.x, y: p.y, z: p.z + 9 });
    const site = u.sites[p.id],
      socket = site.socket;
    for (let j = 0; j < 30; j++) {
      bird.age += 0.04;
      K.step(v, root, 0.04);
    }
    assert.ok(socket.visible);
    assert.ok(site.group);
    blueprints.push(site.group);
    assert.equal(socket.position.distanceTo(p), 0);
    bird.z = p.z + 2;
    g.s.kites.mask |= 1 << p.id;
    K.step(v, root, 0.025);
    assert.ok(socket.visible);
    assert.ok(u.petals.mesh.visible);
    assert.ok(site.group.userData.kite.fade.value > 0);
    for (let i = 0; i < 32; i++) K.step(v, root, 0.025);
    assert.ok(!socket.visible);
    assert.ok(!u.petals.mesh.visible);
  }
  assert.ok(u.sites.every((s) => !s.socket.visible));
  g.range.scout = null;
  K.step(v, root, 0.025);
  assert.ok(!root.visible);
  g.range.scout = A.create({ x: 0, z: 55, angle: Math.PI });
  K.step(v, root, 0.025);
  assert.ok(!u.petals.mesh.visible);
  assert.ok(u.sites.every((s) => !s.socket.visible));
  g.s.kites.mask = 0;
  v.feedback = 0;
  K.step(v, root, 0.025);
  for (const site of u.sites) assert.equal(site.group, blueprints[site.p.id]);
  assert.equal(u.sites[8].group.scale.x, 1);
  g.s.kites.mask = 1 << 8;
  K.step(v, root, 0.025);
  assert.ok(!u.petals.mesh.visible && !u.sites[8].socket.visible);
  release(root);
});

test("the flight camera defers hidden sails, reuses them on a turn and shows a first-frame recovery", () => {
  const v = view();
  const camera = (v.camera = new T.PerspectiveCamera(57, 16 / 9, 0.15, 188));
  const g = v.game,
    a = (g.range.scout = A.create({ x: 0, z: 55, angle: Math.PI }));
  const root = K.build(v),
    u = root.userData.kites;
  const face = (z) => {
    camera.position.set(0, a.y + 1.4, z < 0 ? 61 : 49);
    camera.lookAt(0, a.y, 55 + z);
    camera.updateMatrixWorld();
    K.step(v, root, 0.02);
  };
  face(-40);
  const target = u.sites[8];
  assert.ok(target.socket.visible);
  assert.equal(u.sites[9].group, null);
  const model = target.group;
  face(41);
  assert.ok(u.sites[9].socket.visible);
  assert.ok(!target.socket.visible);
  face(-40);
  assert.equal(model, target.group);
  g.range.scout = null;
  K.step(v, root, 0.025);
  const p = A.spots[8];
  g.s.kites.mask = 1 << 8;
  g.range.scout = { ...A.create({ x: p.x, z: p.z, angle: Math.PI }), y: p.y, pass: 3.4, report: { id: 8 } };
  K.step(v, root, 0.025);
  assert.ok(u.petals.mesh.visible && !target.socket.visible);
  for (let j = 0; j < 80; j++) K.step(v, root, 0.025);
  assert.ok(!u.petals.mesh.visible);
  release(root);
});
