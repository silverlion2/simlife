"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { city, play, cast } = require("./sally-run");
const Cover = require("../../js/frost/sally-cover"),
  S = require("../../js/frost/sally");
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + " should be " + b);
function gate(k = 17) {
  const t = { x: 0, z: 0, k, hp: 200, at: 21, post: {}, closed: true };
  return { t, r: { cover: Cover.solids([t]), revision: 1 } };
}
const shot = (patch = {}) => ({
  x: 0,
  z: -4,
  y: 1.3,
  vx: 0,
  vz: 27.7,
  vy: 1.2,
  gravity: 20.8,
  age: 0,
  flight: 0.34,
  ...patch,
});
test("Closing either face of a gate catches even a projectile that clears its whole grate between frames", () => {
  const { r, t } = gate();
  for (const dir of [1, -1])
    for (const along of ["x", "z"]) {
      const p = shot({ x: 0, z: 0, vz: 0, [along]: dir * -1.55, ["v" + along]: dir * 27.7 });
      const hit = Cover.intercept(r, p, 1 / 60);
      assert.equal(hit.at, t.at);
      near(hit[along], -dir * (1.339 + 0.046));
      assert(hit.t < 1 / 60);
      t.closed = false;
      assert.equal(Cover.intercept(r, p, 1 / 60), null);
      t.closed = true;
      assert.equal(Cover.intercept(r, { ...p, origin: t.at }, 1 / 60), null);
    }
});
test("A real gate revision invalidates only the unflown portion, and a demolished lintel ceases to block", () => {
  const { r, t } = gate();
  const p = Cover.trace(r, shot());
  assert(p.impact && p.until < p.flight);
  t.closed = false;
  r.revision++;
  Cover.trace(r, p);
  assert.equal(p.impact, null);
  near(p.until, p.flight);
  const age = 4 / p.vz;
  p.z = 0;
  p.age = age;
  p.y += age * (p.vy - 0.5 * p.gravity * age);
  p.vy -= age * p.gravity;
  t.closed = true;
  r.revision++;
  Cover.trace(r, p);
  near(p.impact.z, 1.339 - 0.092 / 2);
  near(p.until, p.age + p.impact.t);
  assert.equal(p.revision, 3);
  t.closed = false;
  assert(Cover.intercept(r, shot({ y: 3.05 }), 0.33), "lintel");
  assert(Cover.intercept(r, shot({ x: 1.5 }), 0.33), "pier");
  t.hp = 0;
  assert.equal(Cover.intercept(r, shot({ y: 3.05 }), 0.33), null);
});
test("Round towers block the low chord but not the high arc or the muzzle of their own archer", () => {
  const { r, t } = gate(18);
  const fast = shot({ x: 0.8 });
  const hit = Cover.intercept(r, fast, 0.3);
  near(hit.z, -Math.sqrt(1.34 ** 2 - 0.8 ** 2));
  assert.equal(Cover.intercept(r, { ...fast, origin: t.at }, 0.3), null);
  assert.equal(Cover.intercept(r, { ...fast, source: t }, 0.3), null);
  assert.equal(Cover.intercept(r, shot({ y: 5.2, vy: 12 }), 0.3), null);
  assert.equal(Cover.intercept(r, shot({ x: 1.45, y: 1.1 }), 0.3), null);
  const overhead = Cover.intercept(r, shot({ z: 0, vz: 0, y: 7, vy: -3 }), 0.4);
  near(overhead.y, 5.98);
  assert.equal(Cover.intercept(r, shot({ z: 1.75, vz: 0, y: 7, vy: -3 }), 0.4), null);
});
test("Joined wall pieces are solid, separated parapets keep their gap, the nearest live wall wins", () => {
  const { r, t } = gate(16);
  const testLine = shot({ x: 1.55 });
  assert.equal(Cover.intercept(r, testLine, 0.34), null);
  const ahead = { ...t, at: 19, z: 2 };
  r.cover = Cover.solids([ahead, t], { 19: 2, 21: 2 });
  assert.equal(Cover.intercept(r, testLine, 0.34).at, 21);
  t.hp = 0;
  assert.equal(Cover.intercept(r, testLine, 0.34).at, 19);
});
test("The first, third and fourth carrier releases use a driven shot, high lob and new firing position", () => {
  const g = city(51, 6);
  play(g, S.create(g), { order: cast, step: 0.25 });
  const r = S.create(g, 2),
    fired = new Map();
  const seen = new Set();
  play(g, r, {
    step: 0.25,
    order(run) {
      for (const e of run.events) {
        if (e.kind !== "launch" || e.source !== "shell" || seen.has(e.id)) continue;
        seen.add(e.id);
        if (!fired.has(e.who)) fired.set(e.who, []);
        fired.get(e.who).push(e);
      }
    },
  });
  const first = Array.from(fired.values())[0];
  assert(first.length >= 4);
  assert.equal(first[0].lob, false);
  assert.equal(first[2].lob, true);
  assert(Math.hypot(first[2].x - first[3].x, first[2].z - first[3].z) > 1.2);
  assert(r.blocked > 0);
  assert.equal(
    r.blocked,
    r.sites.reduce((n, p) => n + (p.stopped || 0), 0)
  );
  for (const releases of fired.values())
    for (let i = 2; i < releases.length; i += 3) assert.equal(releases[i].lob, true);
});
