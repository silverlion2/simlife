"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  Walk = require("../../js/frost/mouse-walk"),
  C = require("../../js/frost/chase");
const T = require("../../js/frost/trail");
const pointer = (x = 80, y = 60, mod = {}) => ({
  pointerType: "mouse",
  type: "pointerdown",
  button: 0,
  buttons: 1,
  pointerId: 11,
  clientX: x,
  clientY: y,
  ...mod,
});
const down = (g) => [+g.move.x.toFixed(4), +g.move.z.toFixed(4)];
const fields = (trail = false) => {
  let seed = 16;
  const g = new F.World(
    F.initial(0),
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32,
  );
  if (trail) {
    g.s.wins[0] = 1;
    assert(g.explore(0));
  } else assert(g.enter(0, 1, -1, true));
  return g;
};
function fixture(path = false) {
  const game = fields(path);
  let current = -1;
  const domElement = {
    setPointerCapture(id) {
      assert.equal(current, -1);
      current = id;
    },
    hasPointerCapture(id) {
      return current === id;
    },
    releasePointerCapture(id) {
      assert.equal(id, current);
      current = -1;
    },
  };
  return {
    game,
    camera: {},
    uiScale: 1,
    gl: { domElement },
    w: 160,
    h: 120,
    free: () => current === -1,
    point(x, y) {
      return { x: game.h.x + (x - 80) / 10, z: game.h.z + (y - 60) / 10 };
    },
  };
}
test("a tap keeps the original click and chasing orders separate", () => {
  const view = fixture(),
    g = view.game;
  const p = { x: 3, z: g.h.z };
  g.click(p);
  assert.equal(g.target, p);
  Walk.begin(view, pointer(110));
  assert(!view.free());
  assert(!Walk.step(view, 0.081));
  Walk.drag(view, pointer(114, 56));
  assert.equal(g.target, p);
  Walk.end(view, pointer());
  assert.equal(g.target, p);
  assert(view.free());
  Walk.begin(view, pointer(110));
  assert(!Walk.step(view, 0.17));
  assert(Walk.step(view, 0.079));
  assert.equal(g.target, null);
  assert.deepEqual(down(g), [1, 0]);
  Walk.end(view, pointer());
  assert.deepEqual(down(g), [0, 0]);
  assert(view.free());
});
test("ending a left drag preserves the right button's capture on the same mouse", () => {
  const view = fixture();
  Walk.begin(view, pointer(110), true);
  view.rightPointer = 11;
  Walk.drag(view, pointer(110, 60, { type: "pointermove", buttons: 2 }));
  assert(!view.walkPointer);
  assert.deepEqual(down(view.game), [0, 0]);
  assert(!view.free());
  view.gl.domElement.releasePointerCapture(11);
  Walk.begin(view, pointer(110, 60, { pointerId: 12 }), true);
  Walk.end(view);
  assert(view.free());
});

test("a drag turns by the new projection and releases after the last friction step", () => {
  const view = fixture(),
    g = view.game;
  g.click(view.point(79, 24));
  Walk.begin(view, pointer(79, 24));
  Walk.drag(view, pointer(80, 10));
  assert.deepEqual(down(g), [0, -1]);
  Walk.drag(view, pointer(120, 90));
  Walk.step(view, 0.016);
  assert.deepEqual(down(g), [0.8, 0.6]);
  view.point = () => ({ x: g.h.x - 1, z: g.h.z });
  Walk.step(view, 0.016);
  assert.deepEqual(down(g), [-1, 0]);
  Walk.end(view, pointer(0, 0, { pointerId: 27 }));
  assert(!view.free());
  Walk.drag(view, pointer(20, 20, { buttons: 2 }));
  assert.deepEqual(down(g), [0, 0]);
  assert(view.free());
});
test("a forced walk clears the attack order, leaves a camera focus and does not spend a skill", () => {
  const view = fixture(),
    g = view.game,
    e = g.enemies[0];
  C.cycle(g, null);
  const focus = g.sight;
  g.click(e);
  g.sight = focus;
  assert.equal(g.lock, e);
  view.point = () => ({ x: e.x, z: e.z });
  Walk.begin(view, pointer(), true);
  for (let i = 0; i < 10; i++) {
    Walk.step(view, 0.02);
    g.step(0.02);
  }
  assert.equal(g.lock, null);
  assert.equal(g.target, null);
  assert.equal(g.sight, focus);
  // Idle timers count down past zero. No action has reset the swing.
  assert(Math.abs(g.h.swing + 0.2) < 1e-8);
  assert(g.h.cd.every((t) => t <= 0));
  Walk.end(view);
  g.click(e);
  view.point = () => g.h;
  Walk.begin(view, pointer(), true);
  assert.equal(g.lock, null);
  assert.equal(g.target, null);
  assert.deepEqual(down(g), [0, 0]);
});
test("an overhead or following lens cannot change collision, displacement, footwork or rewards", () => {
  for (const rate of [24, 30, 60, 144]) {
    const a = fixture(),
      b = fixture();
    a.chase = {};
    Walk.begin(a, pointer(), true);
    for (let i = 0; i < 3 * rate; i++) {
      const dx = i < rate ? 1 : i < rate * 2 ? -1 : 0,
        dz = i < rate * 2 ? 0 : 1;
      Walk.drag(a, pointer(80 + dx * 50, 60 + dz * 50));
      Walk.step(a, 1 / rate);
      b.game.direction(dx, dz);
      a.game.step(1 / rate);
      b.game.step(1 / rate);
    }
    Walk.end(a);
    b.game.direction(0, 0);
    assert.deepEqual(a.game.h, b.game.h);
    assert.deepEqual(a.game.s, b.game.s);
    assert.deepEqual(a.game.summary, b.game.summary);
  }
});
test("no jitter over the boots across changing zoom or monitor scale", () => {
  const v = fixture(),
    g = v.game;
  Walk.begin(v, pointer(90, 60), true);
  const check = (cm, sign) => {
    v.point = () => ({ x: g.h.x + cm / 100, z: g.h.z });
    Walk.step(v, 0.02);
    assert.deepEqual(down(g), [sign, 0]);
  };
  check(21, 1);
  check(15, 0);
  check(-19, 0);
  check(25, 0);
  check(-32, -1);
  v.uiScale = 2;
  v.point = (x, y) => {
    assert.equal(x, 45);
    assert.equal(y, 30);
    return { x: 2, z: g.h.z };
  };
  Walk.step(v, 0.02);
  assert.deepEqual(down(g), [1, 0]);
  Walk.drag(v, pointer(-9, 160));
  v.point = (x, y) => {
    assert.equal(x, 0);
    assert.equal(y, 120);
    return null;
  };
  Walk.step(v, 0.02);
  assert(v.free());
  assert.deepEqual(down(g), [0, 0]);
});
test("a stationary press leaves a plotted bridge path intact, drag yields to manual collision", () => {
  const v = fixture(true),
    g = v.game,
    t = g.trail;
  const path = t.rooms.map((room) => T.path(t, g.h, room)).sort((x, y) => y.length - x.length)[0];
  assert(path.length > 1);
  assert(T.travel(g, path.at(-1)));
  const target = g.target,
    rest = structuredClone(t.path);
  Walk.begin(v, pointer(20, 45));
  for (let i = 0; i < 100; i++) assert(!Walk.step(v, 0.033));
  assert.equal(g.target, target);
  assert.deepEqual(t.path, rest);
  Walk.drag(v, pointer(120, 60));
  assert.equal(g.target, null);
  assert.deepEqual(t.path, []);
  assert.deepEqual(down(g), [1, 0]);
  Walk.end(v);
  assert(v.free());
});
test("late capture loss cannot consume keyboard, replacement hero or another scene", () => {
  for (const reason of ["keyboard", "menu", "camera", "freeze", "end", "replacement", "build", "gadget"]) {
    const v = fixture(),
      g = v.game;
    Walk.begin(v, pointer(145), true);
    switch (reason) {
      case "keyboard":
        g.direction(0, 1);
        break;
      case "menu":
        Walk.end(v);
        break;
      case "camera":
        v.camera = {};
        break;
      case "freeze":
        v.frozen = {};
        break;
      case "end":
        g.result = "victory";
        break;
      case "replacement":
        g.home();
        g.direction(-1, 0);
        break;
      case "build":
        v.build = true;
        break;
      case "gadget":
        g.gadget = { aim: {} };
        break;
    }
    assert(!Walk.step(v, 0.025));
    Walk.end(v, pointer());
    assert(v.free(), reason);
    assert.deepEqual(
      down(g),
      reason === "replacement" ? [-1, 0] : reason === "keyboard" ? [0, 1] : [0, 0],
      reason,
    );
  }
});
test("does not take the wheel, range or existing mouse interactions", () => {
  const v = fixture(),
    g = v.game;
  for (const e of [{ button: 2 }, { button: 1 }, { pointerType: "pen" }]) {
    Walk.begin(v, pointer(80, 50, e), true);
    assert(v.free());
  }
  g.practice = { shooting: {} };
  Walk.begin(v, pointer(), true);
  assert(v.free());
  g.practice = null;
  g.home();
  Walk.begin(v, pointer(), true);
  assert(v.free());
});
