"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const sharp = require("sharp");
const { difference, texture } = require("../../scripts/frost-textures");
const decoded = (data, width = 1, height = 1) => ({ data, info: { width, height } });

test("a packed sprite must keep every coverage byte and the unpremultiplied edge colour", () => {
  const src = decoded([40, 51, 93, 1, 229, 128, 24, 0], 2);
  const next = decoded([40, 51, 93, 1, 0, 0, 0, 0], 2);
  assert.equal(difference(src, next, true), 0);
  next.data[2]++;
  assert.throws(() => difference(src, next, true), /RGB/);
  next.data[3]--;
  assert.throws(() => difference(src, next, false), /opacity/);
  assert.throws(() => difference(src, decoded(next.data.slice(0, 4)), true), /width/);
});

test("an opaque texture may lose at most two levels per channel, never a pixel of resolution", () => {
  const img = decoded([10, 90, 180, 255]);
  assert.equal(difference(img, decoded([8, 91, 182, 255]), false), 2);
  assert.throws(() => difference(img, decoded([10, 93, 180, 255]), false), /RGB/);
  assert.throws(() => difference(img, decoded([10, 90, 180, 255], 1, 2), false), /height/);
});

test("portable cache revalidates pixels, recovers a damaged entry and only packs the current PNG", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "frost-encode-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "test.png");
  const write = (v, alpha) =>
    sharp({
      create: {
        width: 16,
        height: 12,
        channels: alpha ? 4 : 3,
        background: { r: 17, g: v, b: 33, alpha: 0.51 },
      },
    })
      .png()
      .toFile(file);
  await write(102, true);
  const first = await texture(file, dir);
  assert(first.lossless);
  assert.equal(first.peak, 0);
  assert.equal(first.pixels, 192);
  const name = fs.readdirSync(dir).find((f) => f.endsWith(".webp"));
  assert(name);
  fs.writeFileSync(path.join(dir, name), "incomplete");
  assert.deepEqual((await texture(file, dir)).bytes, first.bytes);
  await write(44, false);
  const next = await texture(file, dir);
  assert(!next.lossless);
  assert.notDeepEqual(next.bytes, first.bytes);
  assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith(".webp")).length, 2);
});
