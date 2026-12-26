"use strict";
// Only the portable distribution has to pay the base64 cost. Native and
// loose web builds keep the original PNGs. Images already in WebP are
// never recompressed. No image data belongs to a saved campaign.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

function difference(a, b, lossless) {
  assert.equal(a.info.width, b.info.width, "texture width");
  assert.equal(a.info.height, b.info.height, "texture height");
  const src = a.data,
    dst = b.data;
  assert.equal(src.length, dst.length, "texture length");
  let peak = 0;
  for (let p = 0; p < src.length; p += 4) {
    if (src[p + 3] !== dst[p + 3]) throw Error("opacity changed at pixel " + p / 4);
    // Fully transparent pixels have no visible colour. Native WebP
    // encoders are allowed to canonicalise their unused RGB bytes.
    if (src[p + 3] === 0) continue;
    peak = Math.max(
      peak,
      Math.abs(src[p] - dst[p]),
      Math.abs(src[p + 1] - dst[p + 1]),
      Math.abs(src[p + 2] - dst[p + 2]),
    );
  }
  if (peak > (lossless ? 0 : 2)) throw Error("RGB outside transfer tolerance: " + peak);
  return peak;
}

const decode = (data) => sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function texture(file, dir) {
  const source = fs.readFileSync(file);
  const info = await sharp(source).metadata();
  assert.equal(info.format, "png");
  assert.equal(info.space, "srgb");
  const lossless = info.hasAlpha;
  const options = lossless ? { lossless: true, effort: 5 } : { nearLossless: true, quality: 67, effort: 4 };
  const stamp = hash(source) + "-" + hash(JSON.stringify([options, sharp.versions])).slice(0, 12);
  const out = path.join(dir, stamp + ".webp");
  const original = await decode(source);
  const checked = async (bytes) => {
    const webp = await sharp(bytes).metadata();
    assert.equal(webp.format, "webp");
    assert.equal(webp.width, info.width);
    assert.equal(webp.height, info.height);
    const peak = difference(original, await decode(bytes), lossless);
    return { bytes, peak, lossless, size: source.length, pixels: info.width * info.height };
  };
  if (fs.existsSync(out)) {
    try {
      return await checked(fs.readFileSync(out));
    } catch (e) {
      console.warn(path.basename(file), "cache rejected:", e.message);
    }
  }
  const result = await checked(await sharp(source).webp(options).toBuffer());
  const temporary = out + "." + process.pid;
  fs.writeFileSync(temporary, result.bytes);
  fs.renameSync(temporary, out);
  return result;
}

async function pack(root, files) {
  sharp.cache(false);
  const dir = path.join(root, "artifacts", "texture-cache");
  fs.mkdirSync(dir, { recursive: true });
  const packed = new Map(),
    stats = [];
  for (const name of files) {
    if (!name.endsWith(".png") || name.endsWith("/compass.png")) continue;
    const { bytes, ...metrics } = await texture(path.join(root, name), dir);
    stats.push({ name, ...metrics, packed: bytes.length, sha256: hash(bytes) });
    if (bytes.length < metrics.size) packed.set(name, bytes);
  }
  const sum = (field) => stats.reduce((n, t) => n + t[field], 0);
  const report = {
    converted: packed.size,
    lossless: stats.filter((t) => t.lossless).length,
    pixels: sum("pixels"),
    source: sum("size"),
    packed: sum("packed"),
    peak: Math.max(...stats.map((t) => t.peak)),
  };
  fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify({ report, stats }, null, 2) + "\n");
  console.log("Rechecked portable textures", report);
  return packed;
}
module.exports = { pack, difference, texture };
