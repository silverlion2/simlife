"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const vm = require("node:vm"),
  fs = require("node:fs");
const F = require("../../js/frost/model");
const { bearing, cue, signal } = require("../../js/frost/injury");
const T = vm.runInNewContext(
  fs.readFileSync(require.resolve("../../vendor/three-180.min.js"), "utf8") + "\nTHREE",
  { AbortController },
);
const h = { x: -4, z: 3.4 };

function lens(w, h, pitch = 32.54, yaw = 0) {
  const eye = new T.OrthographicCamera(-w / 122, w / 122, h / 122, -h / 122, 0.1, 108);
  eye.position.setFromSphericalCoords(32, ((90 - pitch) * Math.PI) / 180, yaw);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  return eye;
}
test("incoming glint sits at the intersection of the camera ray and screen rim", () => {
  for (const [w, height] of [
    [1280, 720],
    [1440, 900],
    [3440, 1440],
  ])
    for (const pitch of [31.65, 32.54, 65])
      for (let i = 0; i < 32; i++) {
        const camera = lens(w, height, pitch, (i * Math.PI) / 16);
        const m = camera.matrixWorld.elements;
        for (let j = 0; j < 16; j++) {
          const o = {
            x: h.x + Math.sin((j * Math.PI) / 8) * 7.2,
            z: h.z + Math.cos((j * Math.PI) / 8) * 7.2,
          };
          const p = new T.Vector3(o.x, 0, o.z)
            .project(camera)
            .sub(new T.Vector3(h.x, 0, h.z).project(camera));
          const a = bearing(m, w, height, h, o);
          const size = Math.max(Math.abs(p.x), Math.abs(p.y));
          assert(a.x >= 0 && a.x <= 100 && a.y >= 0 && a.y <= 100);
          assert([a.x, a.y].some((edge) => edge === 0 || edge === 100));
          assert(Math.abs(a.x - 50 * (1 + p.x / size)) < 1e-7);
          assert(Math.abs(a.y - 50 * (1 - p.y / size)) < 1e-7);
          const back = bearing(m, w, height, o, h);
          assert(Math.abs(a.x + back.x - 100) < 1e-7);
          assert(Math.abs(a.y + back.y - 100) < 1e-7);
          assert.equal(Math.abs(back.rotation - a.rotation), 180);
        }
      }
});
test("shallow lens maintains a rear cue and unknown, near-zero or non-finite sources have no bearing", () => {
  const m = lens(1200, 900, 0).matrixWorld.elements;
  const face = (x, z) => bearing(m, 1200, 900, h, { x: h.x + x, z: h.z + z });
  assert.deepEqual(face(-10, 0), { x: 0, y: 50, rotation: -90 });
  assert.deepEqual(face(0, 1), { x: 50, y: 100, rotation: 180 });
  assert.deepEqual(face(4, 0), { x: 100, y: 50, rotation: 90 });
  assert.deepEqual(face(0, -2), { x: 50, y: 0, rotation: 0 });
  for (const o of [null, h, { x: NaN, z: 1 }, { x: Infinity, z: 1 }, { x: h.x + 0.01, z: h.z }])
    assert.equal(bearing(m, 1200, 900, h, o), null);
  assert.equal(bearing([], 1200, 900, h, { x: 4, z: 9 }), null);
  assert.equal(bearing(m, 0, 0, h, { x: 2, z: 4 }), null);
});
test("damage scales with life lost, with a ceiling and a true off setting", () => {
  const tap = cue(3, 240, 1),
    slam = cue(60, 240, 1);
  assert(tap.strength < slam.strength && tap.duration < slam.duration);
  assert.deepEqual(tap, cue(30, 2400, 1));
  assert(cue(60, 240, 2).strength > slam.strength);
  assert.deepEqual(cue(84, 240, 2), cue(6000, 240, 2));
  for (const [amount, hp, level] of [
    [1, 100, 0],
    [0, 100, 2],
    [1, 0, 1],
  ])
    assert.equal(cue(amount, hp, level), null);
});
test("a new hit replaces the previous cue and clears the location for a source-free drain", () => {
  let diffuse,
    cancelled = 0,
    played = 0;
  const node = {
    style: {},
    classList: {
      toggle(key, yes) {
        assert.equal(key, "diffuse");
        diffuse = yes;
      },
    },
    animate(frames, options) {
      assert.equal(frames.at(-1).opacity, 0);
      assert(options.duration <= 285);
      played++;
      return {
        cancel() {
          cancelled++;
        },
      };
    },
  };
  const view = { feedback: 1, camera: lens(1440, 900), w: 1440, h: 900 };
  const g = { attributes: { hp: 200 }, h };
  signal(node, view, g, 18, { x: h.x + 1, z: h.z });
  assert.equal(diffuse, false);
  assert.equal(node.style.left, "100%");
  assert.equal(node.style.top, "50%");
  signal(node, view, g, 30, null);
  assert.equal(diffuse, true);
  assert.equal(node.style.transform, "");
  assert.equal(node.style.left, "");
  assert.equal(cancelled, 1);
  view.feedback = 0;
  signal(node, view, g, 10, h);
  assert.equal(played, 2);
  assert.equal(cancelled, 2);
});
test("a fully absorbed hit stays quiet, a wound retains its source and existing damage payload", () => {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (...e) => events.push(e),
    () => 0.74,
  );
  assert(g.enter(0, 1, -1, true));
  const origin = { x: g.h.x + 1, z: g.h.z };
  const life = g.h.hp;
  g.art.barrier = 7;
  g.h.ward = 6;
  g.h.inv = 0;
  g.hurt(10, origin);
  assert.equal(g.h.hp, life);
  assert.equal(g.h.ward, 3);
  assert(!events.some((e) => e[0] === "hurt"));
  g.h.inv = 0;
  g.hurt(8, origin);
  assert.equal(g.h.hp, life - 5);
  g.h.inv = 0;
  g.hurt(4);
  assert.deepEqual(
    events.filter((e) => e[0] === "hurt"),
    [
      ["hurt", 5, origin],
      ["hurt", 4, null],
    ],
  );
});
