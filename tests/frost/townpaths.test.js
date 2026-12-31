"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = F.townPaths;
const W = require("../../js/frost/footways");
const O = require("../../js/frost/outlands");
const { office } = require("../../js/frost/postroad");

function local(b, x, z) {
  const origin = F.plots[b.site];
  const { angle } = P.house(b);
  return {
    x: origin.x + x * Math.cos(angle) + z * Math.sin(angle),
    z: origin.z - x * Math.sin(angle) + z * Math.cos(angle),
  };
}
function at(s, p) {
  return P.free(s, p.x, p.z);
}
function travel(g, point) {
  g.click(point);
  assert.equal(g.target, point);
  for (let i = 0; g.target && i < 500; i++) {
    g.step(i % 2 ? 0.025 : 0.047);
    assert(at(g.s, g.h));
  }
  assert(!g.target, "click did not finish " + JSON.stringify(point));
}
test("the starting smithy turns the running hero along its plinth, not through the southwest wall", () => {
  const g = new F.World(F.initial(0));
  const smith = g.s.buildings[1];
  assert.equal(P.house(smith).angle, 0.71);
  assert(!at(g.s, { x: -7.982338, z: 3.991169 }));
  for (const [x, z, n] of [[0, 1, 32], [-1, 0, 52], [0, -1, 20]]) {
    g.direction(x, z);
    for (let i = 0; i < n; i++) {
      g.step(0.025);
      assert(at(g.s, g.h));
    }
  }
  assert(g.h.z > 3.4 && g.h.x > -6.7, "held movement slides along the rotated entry");
  const from = local(smith, 0, 4.415);
  const far = local(smith, 0, -4.26);
  g.moveBy(from, far.x - from.x, far.z - from.z);
  assert(at(g.s, from));
  assert(F.distance(from, far) > 6.8, "a long step cannot tunnel through the forge");
});
test("click around the hall, stop before a blocked target and let manual input take over", () => {
  const g = new F.World(F.initial(0));
  const beyond = { x: -14, z: -10.7 };
  travel(g, beyond);
  assert(F.distance(g.h, beyond) < 0.056);
  travel(g, F.plots[0]);
  assert(F.distance(g.h, F.plots[0]) > 2.27);
  assert(F.distance(g.h, F.plots[0]) < 3.1);
  g.click({ x: 0, z: 0 });
  g.direction(1, 0);
  assert.equal(g.target, null);
  g.direction(0, 0);
  travel(g, F.portal);
  assert(F.distance(g.h, F.portal) < 0.056);
  const who = { x: -0.86, z: 13.4 };
  g.click(who);
  for (let i = 0; i < 110; i++) {
    assert.equal(g.target, who, "the conversation owns the same moving goal");
    who.x = -0.86 + 0.3 * Math.cos(i / 25);
    who.z = 13.4 + Math.sin(i / 25);
    g.step(0.025);
    if (F.distance(g.h, who) < 2.24) break;
  }
  assert(F.distance(g.h, who) < 2.24);
});
test("all 19 sites, every quarter turn and every upgrade tier leave the gate, portal and central street open", () => {
  const s = F.initial(0);
  s.civic.open = true;
  s.road.wins = [1, 1, 1];
  for (let turn = 0; turn < 4; turn++) for (let level = 1; level <= 4; level++) {
    s.buildings = F.plots.map((_, site) => ({
      site, type: site % 15, turn, level, skin: 0, style: 0, ornament: 2,
    }));
    for (const b of s.buildings) {
      const { w, d } = P.house(b);
      if (![8, 10, 11].includes(b.type)) {
        for (const x of [w, -w]) for (const z of [d, -d]) assert(!at(s, local(b, x, z)));
      }
    }
    for (const x of [-1.55, 0, 1.55]) {
      const h = { x, z: 18 };
      P.move(s, h, 0, -36);
      assert.equal(h.x, x);
      assert(Math.abs(h.z + 18) < 0.001);
    }
    assert(at(s, F.portal));
    assert(at(s, O.northGate));
    assert(at(s, { x: 0, z: -7.42 }));
  }
});
test("a live turn refreshes the wall, frees a displaced hero and preserves save data", () => {
  const s = F.initial(0), b = s.buildings[1];
  const h = local(b, 1.614, 3.312);
  assert(!at(s, h));
  b.turn++;
  assert(at(s, h));
  const target = { x: 0, z: 0 };
  P.destination(s, h, target);
  b.turn--;
  assert(!at(s, h));
  const before = JSON.stringify(s);
  P.move(s, h, 0.028, -0.07);
  assert(at(s, h));
  assert(P.steer(s, h, target));
  assert.equal(JSON.stringify(s), before);
  assert(F.load(before, s.time));
});
test("the post counter's inset corners and a newly founded granary cannot trap a route", () => {
  const g = new F.World(F.initial(0));
  g.s.road.wins = [1, 0, 0];
  Object.assign(g.h, { x: -13.606, z: 13.609 });
  travel(g, { x: -3.0282, z: -3.3807 });
  assert(!office.blocked(g.s, g.h.x, g.h.z));
  assert(office.near(g));
  Object.assign(g.h, { x: -4.2, z: -2.5 });
  g.s.civic.open = true;
  assert(!at(g.s, g.h));
  travel(g, { x: 0, z: 0 });
  assert(F.distance(g.h, { x: 0, z: 0 }) < 0.056);
});
test("walking out of a newly founded stand follows a held direction at either frame rate", () => {
  const s = F.initial(0);
  s.civic.open = true;
  for (const dz of [0.11, 0.01, -0.01, -0.11]) {
    const h = { x: -4.2, z: -2.5 };
    P.move(s, h, 0, dz);
    assert(P.free(s, h.x, h.z));
    assert((h.z + 2.5) * Math.sign(dz) > 1.1);
    assert(Math.abs(h.z + 2.5) < 1.22);
    assert(Math.abs(h.x + 4.2) < 1e-6);
  }
});
test("walking the north gate, returning from the wilds and starting a fresh order", () => {
  const g = new F.World(F.initial(0));
  travel(g, O.northGate);
  assert(O.withinGate(g.h));
  assert(O.depart(g));
  assert(!g.town && g.range);
  assert(O.enterCity(g));
  assert(g.town && at(g.s, g.h));
  assert.deepEqual([g.h.x, g.h.z], [0, -7.42]);
  travel(g, { x: 0, z: 8 });
  assert(g.h.z > 7.94);
  g.home();
  assert(at(g.s, g.h));
  assert(!g.target);
});
test("a low eave above the sloping quay leaves feet free and eases the eye beneath it", () => {
  const plan = W.make(), floorOnly = W.make().finish();
  for (const x of [-18.54, -17, 18.54, 20.81]) {
    plan.mesh(new Float32Array([-0.3, 0, -0.14, 0.3, 0, -0.14, 0, 0, 0.19]), null,
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 2.438, 0.61, 1]);
  }
  const map = plan.finish();
  assert.deepEqual(map, floorOnly, "cosmetic finishes must not obstruct a walking lane");
  for (const x of [-18.54, 18.54]) {
    assert(W.clear(map, x, 0.61));
    assert(W.eyeFloor(map, x, 0.61) + 1.816 < 2.438 - 0.12);
    let last = W.floor(x, -2);
    for (let j = -200; j <= 300; j++) {
      const y = W.eyeFloor(map, x, j / 100);
      assert(Math.abs(y - last) < 0.007, "eye changes smoothly even at a cell boundary");
      last = y;
    }
    assert.equal(last, W.floor(x, 3));
  }
  for (const x of [-17, 20.81]) assert.equal(W.eyeFloor(map, x, 0.61), W.floor(x, 0.61));
});
test("a South Quay frontage cannot strand a walker in a detached garden or coastal pocket", () => {
  const B = require("../../js/frost/borough");
  const plan = W.make(B.walking);
  for (const side of [-1, 1]) {
    plan.block(side * 1.1, 64, 0.08, 1.17);
    plan.block(0, 64 + side * 1.1, 1.17, 0.08);
  }
  plan.block(0, 87.8, 2.1, 0.1);
  for (const side of [-1, 1]) plan.block(side * 2, 88.5, 0.12, 0.76);
  const grid = plan.finish();
  const frontages = W.fromPier(grid);
  assert.equal(frontages, W.fromPier(grid));
  for (const z of [64, 88.5]) {
    assert(W.clear(grid, 0, z));
    assert(!W.clear(frontages, 0, z));
    const p = W.nearest(frontages, 0, z);
    assert(W.clear(grid, p.x, p.z));
    assert(Math.hypot(p.x, p.z - z) < 2, "stay beside the selected parcel");
  }
  const rebuilt = W.make(B.walking).finish();
  assert(W.clear(W.fromPier(rebuilt), 0, 64), "removing the fence reopens the original view");
});
