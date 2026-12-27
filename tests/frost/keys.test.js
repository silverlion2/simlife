"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const PC = require("../../js/frost/desktop"),
  D = require("../../js/frost/fencing"),
  F = require("../../js/frost/model");
test("the keyboard map is unique and reserved shortcuts are outside the profile", () => {
  const p = PC.fresh();
  assert.equal(PC.action(p, "ShiftRight"), "ShiftLeft");
  assert(PC.assign(p, 1, "KeyJ"));
  assert.equal(PC.hot(p, 0), "Q");
  assert.equal(PC.action(p, "KeyJ"), "KeyQ");
  assert.equal(PC.action(p, "KeyQ"), "KeyJ");
  for (const code of [
    "Escape",
    "KeyI",
    "KeyY",
    "KeyK",
    "KeyM",
    "KeyH",
    "KeyG",
    "KeyT",
    "KeyO",
    "KeyC",
    "KeyB",
    "KeyN",
    "KeyP",
    "KeyU",
    "ArrowUp",
    "F11",
    "ControlLeft",
    "AltRight",
  ]) {
    assert(!PC.allowed(code));
    assert(!PC.assign(p, 1, code));
    assert.equal(PC.action(p, code), code);
  }
  for (const code of ["Digit7", "Numpad7", "Space", "ShiftRight", "KeyV"]) assert(PC.assign(p, 7, code));
  assert.equal(PC.action(p, "KeyL"), "");
  assert.equal(new Set(p.keys).size, PC.defaults.length);
  assert.deepEqual(PC.read(JSON.stringify(p)), p);
  assert(!PC.assign(p, PC.defaults.length, "Space"));
  assert(!PC.setting(p, "right", -1));
  assert(PC.setting(p, "right", 5));
  assert(PC.setting(p, "focus", 2));
  assert.equal(PC.read(JSON.stringify(p)).focus, 2);
});
test("mainland review is a local opt-in and upgrading keeps physical keys and existing readouts", () => {
  const p = PC.fresh();
  assert.equal(p.review, 0);
  assert(PC.assign(p, 1, "Digit3"));
  assert(PC.setting(p, "meter", 1));
  assert(PC.setting(p, "ink", 1));
  const old = { ...p };
  delete old.review;
  assert.deepEqual(PC.read(JSON.stringify(old)), p);
  assert(PC.setting(p, "review", 1));
  assert.deepEqual(PC.read(JSON.stringify(p)), p);
  for (const bad of [null, -1, true, 0.5, 2, "1"]) {
    assert(!PC.setting(p, "review", bad));
    assert.deepEqual(PC.read(JSON.stringify({ ...p, review: bad })), PC.fresh());
  }
});
test("incomplete, duplicate and stale layouts all recover without changing the campaign", () => {
  const p = PC.fresh();
  for (const bad of [
    null,
    {},
    false,
    "",
    [],
    { ...p, aim: 5 },
    { ...p, version: 2 },
    { ...p, keys: p.keys.slice(0, 9) },
    { ...p, keys: p.keys.map(() => "KeyQ") },
    { ...p, right: "5" },
    { ...p, meter: 7 },
  ])
    assert.deepEqual(PC.read(JSON.stringify(bad)), PC.fresh());
  assert.deepEqual(PC.read("{"), PC.fresh());
  const first = PC.fresh();
  first.keys.fill("KeyW");
  assert.equal(PC.fresh().keys[0], "KeyJ");
});
test("free aim is independent of movement, tracks the cursor, and clears on cancel", () => {
  const g = new F.World(F.initial(0));
  assert(D.practice(g, 0, 1));
  g.direction(0, 1);
  const h = g.h,
    point = { x: h.x + 5, z: h.z };
  assert(D.wind(g, point));
  for (let i = 0; i < 8; i++) g.step(0.01);
  assert(h.z > point.z);
  assert(Math.abs(h.angle - Math.PI / 2) < 0.1);
  g.art.aim = { x: h.x - 2, z: h.z };
  g.step(0.01);
  assert(Math.abs(h.angle + Math.PI / 2) < 0.1);
  D.cancel(g);
  g.step(0.01);
  assert.equal(g.art.aim, null);
  assert.equal(h.angle, 0);
});

test("existing fourteen-key layouts keep V when bound to another action", () => {
  const old = PC.fresh();
  old.keys.length = 14;
  old.keys[0] = "KeyV";
  old.meter = 1;
  const p = PC.read(JSON.stringify(old));
  assert.deepEqual(p.keys.slice(0, 14), old.keys);
  assert.equal(p.meter, 1);
  assert.equal(PC.action(p, "KeyV"), "KeyJ");
  assert.equal(PC.action(p, "KeyJ"), "KeyV");
  assert.equal(new Set(p.keys).size, PC.defaults.length);
  assert(PC.assign(p, 14, "Numpad1"));
  assert.equal(PC.action(p, "Numpad1"), "KeyV");
});

test("fifteen-key profiles preserve numeric attacks and still reach every new loadout", () => {
  const p = PC.fresh();
  const swapped = PC.fresh();
  assert(PC.assign(swapped, 7, "Digit3"));
  assert.equal(PC.action(swapped, "KeyL"), "Digit3");
  assert.equal(PC.action(swapped, "Digit3"), "KeyL");
  p.keys.length = 15;
  p.keys[0] = "Digit2";
  p.keys[1] = "Digit1";
  p.keys[5] = "Numpad3";
  p.focus = 2;
  const mapped = PC.read(JSON.stringify(p));
  assert.deepEqual(mapped.keys.slice(0, 15), p.keys);
  assert.equal(PC.action(mapped, "Digit1"), "KeyQ");
  assert.equal(PC.action(mapped, "Digit2"), "KeyJ");
  assert.equal(PC.action(mapped, "Numpad3"), "KeyF");
  assert.equal(mapped.focus, 2);
  assert.equal(new Set(mapped.keys).size, PC.defaults.length);
  for (let i = 0; i < 3; i++) {
    assert.equal(PC.action(mapped, mapped.keys[15 + i]), "Digit" + (i + 1));
    assert(PC.assign(mapped, 15 + i, "Numpad" + (1 + i)));
    assert.equal(PC.action(mapped, "Numpad" + (1 + i)), "Digit" + (i + 1));
  }
  assert.deepEqual(PC.read(JSON.stringify(mapped)), mapped);
});
