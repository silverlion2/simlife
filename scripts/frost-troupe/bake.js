"use strict";
// One crop per pose with gutters. Rounding only happens on the atlas
// side of the projection. Under the frame the origin stays fixed on the
// road, independent of the position of either foot.
const fs = require("node:fs"),
  path = require("node:path"),
  sharp = require("sharp");
const assert = require("node:assert/strict");
const { kit, geometry, raster } = require("../render-frost-ballads");
const make = require("./actor");
const { floor: bottom } = require("./foes");
const { timeline, project } = require("./pose");
const { min, max, hypot, ceil, floor, round, abs } = Math;
const numeral = (k) => round(100 * k) / 100;
// Isolate both the raw frames and the packed atlas during a verification
// build. Reusing a previous render's cache would hide omitted exposures.
const destination = path.resolve(process.env.FROST_TROUPE_DEST || path.join(__dirname, "../.."));
const out = path.join(destination, "artifacts/troupe");
const modes = (id) =>
  id >= 6
    ? ["run", "idle", "attack", "recoil", "fall", "kneel", "settle", "arrive"]
    : id === 0 || id === 3
      ? ["run", "idle", "attack", "recoil", "brace", "arrive", "depart", "retreat", "yield", "parry"]
      : ["run", "idle", "attack", "arrive", "depart", "retreat"];
async function render(A, id) {
  const actor = make(A, id),
    scale = id < 6 ? 2 : 1.884;
  let worst = 0;
  const clips = [];
  const name = "member-" + id;
  fs.mkdirSync(out, { recursive: true });
  for (const mode of modes(id)) {
    const length = timeline[mode].length || timeline[mode];
    for (let k = 0; k < length; k++) {
      const key = name + "-" + mode + "-" + k,
        frame = [mode, k];
      const geo = geometry(A, actor, frame);
      const { anchors, tool, lengths, pegs } = actor.data;
      const error = max(...Object.values(lengths).map((v) => abs(v - 1)));
      assert(error < 0.005, key + " bone overrun " + error);
      worst = max(worst, error);
      if (mode === "fall" || mode === "kneel")
        for (const prop of actor.root.children) {
          assert(bottom(prop) > -0.001, key + " underground " + prop.name);
        }
      if (mode === "attack" && timeline.attack[k] === 0 && (id === 0 || id === 3)) {
        const [x, h] = anchors[1],
          [u, v] = id === 0 ? [121, 95] : [78, 90];
        assert(hypot(x - u, h - v) < 0.25, key + " strike contact");
      }
      const origin = ceil(-geo.left * scale) + 7,
        foot = ceil(geo.top * scale) + 7;
      const width = origin + ceil(geo.right * scale) + 7,
        height = foot - ceil(geo.bottom * scale) + 7;
      const cell = { width, height, foot, origin, samples: 2 };
      const rgba = raster(geo, scale, cell);
      let occupied = 0;
      for (let i = 3; i < rgba.length; i += 4) occupied += rgba[i] > 64;
      assert(occupied > 3300 && occupied < width * height * 0.95, key + " coverage");
      const filename = key + ".png";
      await sharp(Buffer.from(rgba), { raw: { width, height, channels: 4 } })
        .png({ compressionLevel: 2 })
        .toFile(path.join(out, filename));
      const pins = [...anchors, project(tool.muzzle || tool.tip)].flat().map(numeral);
      const contact = pegs.map(project).flat().map(numeral);
      assert([...pins, ...contact].every(Number.isFinite), key + " registration");
      clips.push({ mode, k, width, height, origin, foot, filename, pins, contact });
    }
  }
  const area = clips.reduce((s, f) => s + f.width * f.height, 0);
  const meta = { id, scale, clips };
  fs.writeFileSync(path.join(out, name + ".json"), JSON.stringify(meta));
  console.log(
    name,
    clips.length,
    (area / 1e6).toFixed(2) + " megapixels",
    "peak length error",
    (100 * worst).toFixed(3) + "%",
  );
}
async function bake(ids) {
  const A = kit();
  for (const id of ids) await render(A, id);
}
if (require.main === module)
  bake(process.argv.slice(2).map(Number)).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { bake, modes, out, destination };
