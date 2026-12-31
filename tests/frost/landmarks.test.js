"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const M = require("../../js/frost/landmarks");
const R = require("../../js/frost/reach");
const S = require("../../js/frost/spoor");
const { world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
test("atlas cards belong to actual sites, traders, guardians and packs, never to search circles", () => {
  const { g } = world(3730);
  assert(g.roam());
  assert.deepEqual(M.counts, {
    site: R.sites.length,
    npc: O.W.list(g).length,
    legend: S.lairs.length,
    camp: R.camps.length,
  });
  const classes = new Set();
  for (const [type, n] of Object.entries(M.counts)) {
    for (let id = 0; id < n; id++) {
      const suffix = "rw-" + type + "-" + id;
      for (let area = 0; area < 6; area++) {
        const ground = "rw-" + M.scenes[area];
        assert.equal(M.cover({ type, id }, area), ground + " " + suffix);
        assert.equal(M.cover({ type, id, trace: 0 }, area), ground);
      }
      assert(!classes.has(suffix));
      classes.add(suffix);
    }
    for (const id of [-1, null, "3", 1.5, n]) assert.equal(M.cover({ type, id }, 3), "rw-cape");
  }
  assert.equal(classes.size, 53);
  for (const type of ["__proto__", "constructor", "unknown", "tent", "pin"])
    assert.equal(M.cover({ type, id: 0 }, 2), "rw-snow");
  assert.equal(M.cover(null, -1), "rw-wood");
});
test("a landscape never discloses an unknown site and frames the nearest site from every doorway", () => {
  const { g, s } = world(2010);
  assert.equal(M.nearby(g, R), null);
  assert(g.roam());
  s.range.seen.fill(0);
  for (const p of R.sites) {
    Object.assign(g.h, R.door(p));
    assert.equal(M.nearby(g, R), null);
  }
  s.range.seen.fill(1);
  for (const p of R.sites) {
    Object.assign(g.h, R.door(p));
    assert.equal(M.nearby(g, R), p);
    for (const ratio of [1.25, 4 / 3, 16 / 10, 16 / 9, 21 / 9, 32 / 9]) {
      const lens = M.lens(p, ratio);
      assert(Object.values(lens).every(Number.isFinite));
      assert(lens.radius > p.r && lens.fov > 25 && lens.fov < 60);
      assert(lens.y + lens.radius * Math.sin(lens.pitch) > 0.3);
      assert.equal(lens.x, p.x);
      assert.equal(lens.z, p.z);
      assert(lens.radius <= lens.r * 7.3);
    }
  }
  g.range.scout = R.door(R.sites[1]);
  assert.equal(M.nearby(g, R), R.sites[1]);
});

test("the traveller and mount fit the clear frame in front of every building on slopes", () => {
  const { sin, cos, abs, tan, PI } = Math;
  for (const q of R.sites) {
    const h = R.door(q);
    for (const aspect of [1.25, 4 / 3, 1.6, 16 / 9, 21 / 9, 32 / 9]) {
      for (const slope of [-0.8, 0, 0.75])
        for (const { half, height } of [
          { half: 1.56, height: 3.31 },
          { half: 0.84, height: 2.65 },
        ]) {
          const p = M.portrait(q, aspect, h, slope, { half, height });
          const f = tan((p.fov * PI) / 360);
          for (const dy of [slope - p.y, slope + height - p.y]) {
            const across = (h.x - p.x) * cos(p.yaw) - (h.z - p.z) * sin(p.yaw);
            const near = (h.x - p.x) * sin(p.yaw) + (h.z - p.z) * cos(p.yaw);
            for (const along of [near - half, near + half]) {
              const k = f * (p.radius - along * cos(p.pitch) - dy * sin(p.pitch));
              const z = (dy * cos(p.pitch) - along * sin(p.pitch)) / k;
              assert(k > 0 && z > -0.781 && z < 0.891, "vertical clearance at " + q.id);
              assert((abs(across) + half) / (k * aspect) < 0.884, "side clearance at " + q.id);
            }
          }
        }
    }
  }
});

test("every atlas plate is a distinct 16:9 image in the portable release and reaches its CSS slot", async () => {
  const sharp = require("sharp");
  const files = require("../../scripts/build-frost");
  const root = path.join(__dirname, "../..");
  const css = fs.readFileSync(path.join(root, "css/landmarks.css"), "utf8");
  assert(files.includes("css/landmarks.css"));
  const seen = new Set();
  for (const [type, count] of Object.entries(M.counts)) {
    for (let id = 0; id < count; id++) {
      const key = type + "-" + id;
      const name = "assets/frost/landmarks/" + key + ".webp";
      assert(files.includes(name));
      assert(css.includes(`.rw-vista.rw-${key} {\n  --rw-vista: url("../${name}");`));
      const bytes = fs.readFileSync(path.join(root, name));
      const { width, height, format } = await sharp(bytes).metadata();
      assert.deepEqual([width, height, format], [864, 486, "webp"]);
      const data = bytes.toString("base64");
      assert(!seen.has(data), key);
      seen.add(data);
    }
  }
  assert.equal(seen.size, 53);
});
