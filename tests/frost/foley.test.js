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

test("normal incidence, tangential edge travel and camera handedness are independent", () => {
  const point = { arm: 1, edge: 0, vertical: 0, speed: 1.37, normal: 0 };
  const front = F.stroke(point, { nx: 0, ny: 0, nz: -1 }, [1, 0, 0]);
  assert.equal(front.closing, 1);
  assert.equal(front.slide, 0);
  assert.equal(front.travel, 0);
  const skim = { ...point, edge: Math.PI / 2 };
  const left = F.stroke(skim, { nx: 0, ny: 0, nz: -3 }, [-1, 0, 0]);
  const right = F.stroke(skim, {}, [1, 0, 0]);
  assert(left.slide > 0.999 && left.closing < 1e-6);
  assert(left.travel < 0 && right.travel === -left.travel);
  const upward = F.stroke({ ...point, vertical: 1 }, { nx: 0, ny: 1, nz: 0 }, [0, 1, 0]);
  assert(Math.abs(upward.closing - Math.SQRT1_2) < 1e-6);
  assert.equal(upward.travel, 0);
  assert(F.stroke({ ...skim, speed: 0.41 }).travel < right.travel);
  for (const arm of [-1, 3, 4, 8]) assert.equal(F.stroke({ ...point, arm }), null);
  assert.equal(F.stroke({ ...point, speed: NaN }), null);
  assert.equal(F.stroke(null), null);
});
test("filed steel, ploughing and the impact on each floor are deterministic, finite and damped", () => {
  for (const rate of [32000, 48000]) {
    const set = new Set();
    const inspect = (a, b) => {
      assert.deepEqual(a, b);
      assert(a.every((z) => Number.isFinite(z) && Math.abs(z) < 1));
      assert.equal(Math.abs(a.at(-1)), 0);
      const energy = a.reduce((s, f) => s + f * f, 0) / a.length;
      assert(energy > 0.00005 && energy < 0.041);
      set.add(Math.round(energy * 1e10));
      return energy;
    };
    for (const arm of [0, 1, 2, 5, 6])
      for (const sliding of [true, false]) {
        inspect(F.steel(rate, arm, sliding), F.steel(rate, arm, sliding));
        if (arm === 5) {
          const butt = F.steel(rate, arm, sliding, true);
          inspect(butt, F.steel(rate, arm, sliding, true));
          assert.notDeepEqual(butt, F.steel(rate, arm, sliding));
        }
      }
    const floors = {};
    for (const k in F.rows) floors[k] = inspect(F.filing(rate, k), F.filing(rate, k));
    assert.equal(set.size, 12 + Object.keys(F.rows).length);
    assert(floors.snow < floors.ice * 0.1 && floors.earth < floors.stone * 0.2);
  }
});

test("scrape, plant and recovery are separate sources, the two shoes slow differently on every floor", () => {
  const keys = new Set();
  for (const ground of Object.keys(F.rows)) {
    for (const right of [true, false]) {
      const a = F.scrape(32000, ground, right);
      const b = F.scrape(32000, ground, right);
      assert.deepEqual(a, b);
      assert(a.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
      assert.equal(Math.abs(a.at(-1)), 0);
      const rms = Math.sqrt(a.reduce((n, k) => n + k * k, 0) / a.length);
      assert(rms > 0.026 && rms < 0.19);
      assert.notDeepEqual(a, F.render(32000, ground, right));
      keys.add(Math.round(rms * 1e8));
    }
  }
  assert.equal(keys.size, 2 * Object.keys(F.rows).length);
});

test("mounted soles color landings and scrapes on each walking surface without revoicing a dropped weapon", () => {
  for (const material of Object.keys(F.rows)) {
    const strike = F.render(24000, material, true, true);
    for (const scrape of [false, true]) {
      const sounds = new Set();
      for (let id = 0; id < 5; id++) {
        const pcm = scrape ? F.scrape(24000, material, true, id) : F.render(24000, material, true, false, id);
        assert(pcm.every((n) => Number.isFinite(n) && Math.abs(n) < 1));
        const rms = Math.sqrt(pcm.reduce((n, x) => n + x * x, 0) / pcm.length);
        assert(rms > 0.024 && rms < 0.21);
        sounds.add(Math.round(rms * 1e8));
        if (!scrape) assert.deepEqual(F.render(24000, material, true, true, id), strike);
      }
      assert.equal(sounds.size, 5);
    }
  }
});

test("a shallow film adds a second transient without replacing the tread or extending the voice", () => {
  const delta = (a, b) => Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]) ** 2, 0) / a.length);
  assert.deepEqual([undefined, 0, 0.15, 0.151, 0.69, 0.691, 1].map(F.filmDepth), [0, 0, 0, 0.5, 0.5, 1, 1]);
  for (const rate of [44100, 48000])
    for (const surface of ["stone", "earth"]) {
      for (const right of [true, false])
        for (const kind of ["heel", "skid", "slam"]) {
          const skid = kind === "skid",
            slam = kind === "slam";
          const dry = skid ? F.scrape(rate, surface, right, 2) : F.render(rate, surface, right, slam, 2);
          const saved = dry.slice();
          const wet = (level, buf = dry) => F.spray(rate, buf, right, level, skid, slam);
          assert.equal(wet(0), dry);
          const shallow = wet(0.5),
            deep = wet(1);
          assert.deepEqual(deep, wet(1));
          assert.deepEqual(dry, saved);
          assert(delta(deep, dry) > 1.85 * delta(shallow, dry) && delta(shallow, dry) > 0.008);
          for (const pcm of [shallow, deep]) {
            assert.equal(pcm.length, dry.length);
            assert(pcm.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
            assert.equal(Math.abs(pcm.at(-1)), 0);
          }
          if (!slam) {
            const studs = skid ? F.scrape(rate, surface, right, 3) : F.render(rate, surface, right, false, 3);
            assert(delta(wet(1, studs), deep) > 0.01);
          }
        }
    }
});
