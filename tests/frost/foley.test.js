"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/foley");
const W = require("../../js/frost/footwork");
const C = require("../../js/frost/catacomb");
test("heel, toe and harness recordings are distinct for both feet and all walking surfaces", () => {
  const total = new Set();
  for (const [name] of Object.entries(F.rows)) {
    for (const right of [false, true]) {
      const pcm = F.render(44100, name, right);
      assert.equal(Math.abs(pcm.at(-1)), 0);
      assert(pcm.every((n) => Number.isFinite(n) && Math.abs(n) < 1));
      const rms = Math.sqrt(pcm.reduce((n, p) => n + p * p, 0) / pcm.length);
      assert(rms > 0.026 && rms < 0.193);
      total.add(Math.round(rms * 1e8));
    }
  }
  assert.equal(total.size, Object.keys(F.rows).length * 2);
});
test("repeated wet deck contact plays the same local buffer and has an audible release", () => {
  const a = F.render(48000, "deck", true),
    b = F.render(48000, "deck", true);
  assert.deepEqual(a, b);
  assert(a.slice(7000).some((v) => Math.abs(v) > 0.04));
});
test("terrain foley reads the paving under each foot including galleries, boardwalks and missing deck", () => {
  const seen = new Set();
  for (const [zone, x, z, material] of [
    [1, 12, -2, "ash"],
    [2, 3, 0, "ice"],
    [2, 10, 1, "snow"],
    [3, 4, -2, "water"],
    [5, -4, 8, "stone"],
  ]) {
    assert.equal(W.paving({ zone }, x, z), material);
  }
  assert.equal(W.paving({ wreck: {} }, 2, -1), "deck");
  assert.equal(W.paving({ town: true }, 2, 0), "stone");
  assert.equal(W.paving({ town: true }, 9, 9), "earth");
  for (let floor = 0; floor < 3; floor++) {
    const map = C.make(floor, 2 + floor),
      g = { delve: { map } };
    for (let k = 0; k < map.tiles.length; k++) {
      const { x, z } = C.point(k),
        m = W.paving(g, x, z);
      if (!map.tiles[k]) {
        assert.equal(m, null);
        continue;
      }
      if (map.tiles[k] === 2) assert.equal(m, "wood");
      if (map.tiles[k] === 3) assert.equal(m, "bronze");
      assert(m in F.rows);
      seen.add(m);
    }
  }
  assert.deepEqual([...seen].sort(), ["bronze", "stone", "water", "wood"]);
});

test("blades hitting soil, snow and hard paving have no second footfall or harness click", () => {
  const hiss = new Set();
  for (const surface of Object.keys(F.rows)) {
    const sample = F.render(48000, surface, false, true);
    assert.notDeepEqual(sample, F.render(48000, surface, false));
    assert(sample.every((n) => Number.isFinite(n) && Math.abs(n) <= 1));
    assert(Math.abs(sample.at(-1)) < 0.0001);
    const energy = (t, n) => sample.slice(t * 48, (t + n) * 48).reduce((sum, v) => sum + v * v, 0);
    assert(energy(0, 30) > energy(130, 30) * 1.2);
    hiss.add(Math.round(energy(0, 132) * 1e6));
  }
  assert.equal(hiss.size, 9);
});

test("ice fracture, loose armour and the actual landing surface colour the impact independently", () => {
  const compare = new Set();
  for (const kind of ["split", "thaw", "steam", "arc", "crystal", "plate", "bronze", "scale"]) {
    const rate = 32000;
    for (const area of ["stone", "water", "snow", "wood"]) {
      const a = F.scatter(rate, kind, area);
      assert.deepEqual(a, F.scatter(rate, kind, area));
      assert(a.every((n) => Number.isFinite(n) && Math.abs(n) <= 1));
      assert.equal(Math.abs(a.at(-1)), 0);
      const power = a.reduce((s, n) => s + n * n, 0) / a.length;
      assert(power > 0.00021 && power < 0.0625, kind + " " + area + " " + power);
      const id = Math.round(power * 1e8);
      assert(!compare.has(id));
      compare.add(id);
      if (["split", "thaw", "steam", "arc"].includes(kind)) break;
    }
  }
});
