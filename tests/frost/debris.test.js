"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const D = require("../../js/frost/debris"),
  P = require("../../js/frost/physics");
function stream(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function energy(p) {
  const translation = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
  const spin = (p.wx * p.wx + p.wy * p.wy + p.wz * p.wz) / p.invI;
  return 0.5 * (translation + spin) + 16.9 * p.y;
}
test("closed fracture shells carry individual fracture planes and no free edges", () => {
  const r = stream(131);
  const shapes = new Set();
  for (const key of Object.keys(P.surfaces)) {
    const { vertices, faces, tones } = D.flake(key, r),
      edges = new Map();
    assert.equal(tones.length * 3, faces.length);
    assert(tones.every((t) => Number.isFinite(t) && t > 0.1));
    assert(vertices.every(Number.isFinite));
    shapes.add(vertices.join());
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2];
      assert(a !== b && b !== c && a !== c);
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        assert(u >= 0 && 3 * u < vertices.length);
        const k = u + ":" + v;
        assert(!edges.has(k));
        edges.set(k, [v, u].join(":"));
      }
    }
    for (const opposite of edges.values()) assert(edges.has(opposite), key);
  }
  assert.equal(shapes.size, Object.keys(P.surfaces).length);
});
test("rotating hulls strike the actual corner, dissipate energy and settle with no vertical gap", () => {
  const random = stream(89);
  for (const [material, [bounce, , friction]] of Object.entries(P.surfaces)) {
    for (let n = 0; n < 24; n++) {
      const q = D.part(D.flake(material, random), 0.053, 0.121, 0.041, random);
      q.x = 0.438;
      q.y = 1.4 * random() + 0.63;
      q.z = 0.814;
      const a = random() * Math.PI * 2,
        v = random() * 5;
      q.vx = Math.sin(a) * v;
      q.vz = Math.cos(a) * v;
      q.vy = random() * 10 - 4;
      const start = energy(q);
      for (let i = 0; i < 360 && !q.rest; i++) {
        D.step(q, 0, bounce, 0.189 + friction * 0.937);
        assert(q.y + D.support(q) >= -1e-7);
        assert(Math.abs(Math.hypot(q.qx, q.qy, q.qz, q.qw) - 1) < 1e-11);
        assert(energy(q) <= start + 0.0001);
      }
      assert(q.rest && q.bounces >= 1, material);
      assert.equal(q.y + D.support(q), 0);
      const still = { ...q };
      D.step(q, 0, bounce, 0.189 + friction * 0.937);
      assert.deepEqual(q, still);
    }
  }
});
test("long and short draws of the same burst match and covered corners deflect shards", () => {
  function run(frames, inside) {
    const r = stream(31);
    const p = D.part(D.flake("wood", r), 0.048, 0.148, 0.019, r);
    Object.assign(p, { y: 0.433, vx: 3.13, vy: 1.83, vz: 3.164 });
    let steps = 0;
    for (const age of frames)
      while (steps < Math.floor(age / D.dt + 1e-6)) {
        steps++;
        D.step(p, 0, 0.172, 0.64, inside);
      }
    return p;
  }
  const hall = (x, z) => x < 0.53 && z < 0.53;
  const a = run([0.297, 0.48], hall),
    b = run(
      Array.from({ length: 29 }, (_, n) => Math.min(0.48, (n + 1) / 60)),
      hall,
    );
  assert.deepEqual(a, b);
  assert(a.x < 0.53 && a.z < 0.53);
  const open = run([0.48], null);
  assert(open.x > 1 && open.z > 1);
});

test("an asymmetric detached mesh reports the contact point speed only at impact", () => {
  const data = new Float32Array([
    0.097, 0.41, 0.032, 0.053, 0.16, 0.192, -0.164, 0.11, -0.171, 0.046, -0.25, -0.092,
  ]);
  const p = D.body(data);
  assert(Math.abs(p.radius - Math.hypot(...data.slice(0, 3))) < 1e-6);
  Object.assign(p, { x: 0.2, y: 0.252, z: 0.39, vy: -2.4, vx: 0.817, wx: -6.164, wz: 4 });
  const speed = D.step(p, 0.014, 0.178, 0.632);
  assert(speed > 1 && speed < 4);
  assert.equal(p.bounces, 1);
  assert(Math.abs(p.y + D.support(p) - 0.014) < 1e-8);
  for (let i = 0; i < 720 && !p.rest; i++) {
    D.step(p, 0.014, 0.178, 0.632);
    assert(p.y + D.support(p) >= 0.014 - 1e-7);
  }
  assert(p.rest);
  assert.equal(D.step(p, 0.014, 0.178, 0.632), 0);
});

test("oblique impulses transfer spin at the actual tip, with no energy added by friction", () => {
  const rng = stream(8573),
    vertices = new Float32Array([0.814, 0.14, 0.041, -0.742, -0.031, -0.147, 0.154, 0.18, 0.037]);
  for (let i = 0; i < 320; i++) {
    const p = D.body(vertices);
    const t = rng() * Math.PI * 2,
      nx = Math.cos(t),
      nz = Math.sin(t);
    const ry = rng() * 0.143 + 0.012,
      rx = 0.12 + rng() * 0.62,
      rz = 0.134 - rng() * 0.37;
    Object.assign(p, {
      vx: -nx * (3 + rng() * 4),
      vz: -nz * (3 + rng() * 4),
      vy: -0.632 + rng() * 1.9,
      wx: rng() * 2,
      wy: rng() * 2,
      wz: rng() * 2,
    });
    const before = energy(p);
    const incoming = D.rebound(p, rx, ry, rz, nx, 0, nz, 0.311, 0.416);
    assert(incoming > 0 && energy(p) < before);
    assert(Number.isFinite(p.wx + p.wy + p.wz));
  }
  const p = D.body(vertices);
  p.vx = 3.4;
  const still = { ...p };
  assert.equal(D.rebound(p, 0, 0.72, 0, 1, 0, 0, 0.321, 0.44), 0);
  assert.deepEqual(p, still);
  assert(D.rebound(p, 0, 0.72, 0, -1, 0, 0, 0.321, 0.44) > 3.39 && p.wz > 0);
});
