"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const path = require("node:path"),
  sharp = require("sharp");
const Crew = require("../../js/frost/troupe");
const Data = require("../../js/frost/pilgrims");
const Scenic = require("../../js/frost/scenic");
const { timeline, actors } = Crew;
const almost = (a, b, epsilon = 0.00001) => assert(Math.abs(a - b) < epsilon, `${a} vs ${b} (${epsilon})`);
test("the complete troupe fits six packed sheets, including the fringes of falling bodies", async () => {
  assert.deepEqual(actors.map((actor) => actor.atlas), [0, 1, 1, 1, 0, 0, 2, 2, 3, 3, 4, 4]);
  let total = 0;
  for (const [i, dimensions] of Data.sheets.entries()) {
    const [width, height] = dimensions;
    assert(width <= 4096 && height <= 4096 && width % 4 === 0 && height % 4 === 0);
    const file = path.resolve(__dirname, "../../assets/frost/troupe" + i + ".webp");
    const { data, info } = await sharp(file)
      .extractChannel("alpha")
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [width, height, 1]);
    const rects = [];
    for (const [id, a] of actors.entries()) {
      assert(a.scale > 1.8);
      const expected =
        id >= 6
          ? ["run", "idle", "attack", "recoil", "fall", "kneel", "settle", "arrive"]
          : id === 0 || id === 3
            ? ["run", "idle", "attack", "recoil", "brace", "arrive", "depart", "retreat", "yield", "parry"]
            : ["run", "idle", "attack", "arrive", "depart", "retreat"];
      assert.deepEqual(Object.keys(a.clips), expected);
      for (const [name, frames] of Object.entries(a.clips)) {
        const extra = ["arrive", "depart", "retreat", "yield", "parry"].includes(name);
        if ((extra ? Data.crossing : a.atlas) !== i) continue;
        assert.equal(frames.length, timeline[name].length || timeline[name]);
        for (const [k, frame] of frames.entries()) {
          assert.equal(Crew.sheet(frame), i);
          total++;
          const [x, y, w, h, left, foot] = frame;
          assert(frame.length === 14 && frame.every(Number.isFinite));
          assert(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
          assert(left > 0 && left < w && foot > 0 && foot < h);
          const code = `${id} ${name} ${k}`;
          for (let j = 6; j < 14; j += 2) {
            const px = left + frame[j] * a.scale,
              py = foot - frame[j + 1] * a.scale;
            assert(px > 0 && px < w && py > 0 && py < h, code + " joint " + j);
          }
          for (const [u, v, m, n] of rects)
            assert(x + w <= u || x >= u + m || y + h <= v || y >= v + n, code + " overlap");
          rects.push(frame);
          let solid = 0,
            margin = 0;
          for (let j = 0; j < h; j++)
            for (let r = 0; r < w; r++) {
              const alpha = data[(y + j) * width + x + r];
              if (alpha > 100) solid++;
              if (r <= 2 || j <= 2 || r >= w - 3 || j >= h - 3) margin += alpha;
            }
          assert(solid > 3100, code + " empty");
          assert.equal(margin, 0, code + " must not bleed into its neighbour");
        }
      }
    }
  }
  assert.equal(Data.sheets.length, 6);
  assert.equal(Data.crossing, 5);
  assert.equal(total, 1210);
});
test("all earlier sets of crops, equipment anchors, sole pressures and strike surfaces survive the rebake", () => {
  assert.equal(timeline.run, 24);
  assert.equal(timeline.attack.length, 30);
  const times = [
    -0.38, -0.292, -0.221, -0.161, -0.124, -0.09, -0.064, -0.039, -0.019,
    0, 0.033, 0.068, 0.121, 0.196, 0.275, 0.37, 0.425,
  ];
  const original = {
    recoil: [0, 0.035, 0.079, 0.143, 0.206, 0.252],
    brace: [0, 0.042, 0.1, 0.167, 0.233],
    fall: [0, 0.116, 0.237, 0.39, 0.535, 0.683, 0.825, 0.975],
  };
  const before = [], previous = [], expanded = [];
  for (const actor of actors) {
    for (const [mode, rows] of Object.entries(actor.clips)) {
      if (mode === "kneel" || mode === "settle" || Crew.sheet(rows[0]) === Data.crossing) continue;
      for (const [k, row] of rows.entries()) {
        // Only the atlas number and packing origin are allowed to move.
        const entry = [actor.scale, mode, row.slice(2), actor.guides[mode][k], actor.surfaces?.[mode]?.[k]];
        expanded.push(entry);
        if (original[mode] && !original[mode].includes(timeline[mode][k])) continue;
        previous.push(entry);
        if (mode === "attack" && !times.includes(timeline.attack[k])) continue;
        if (mode === "run" && k % 2) continue;
        before.push(entry);
      }
    }
  }
  assert.equal(expanded.length, 958);
  assert.equal(
    createHash("sha256").update(JSON.stringify(expanded)).digest("hex"),
    "867a10d914a448a1eec1febb1f60090a110d43099a51643f48cd3e48de7dc0ce",
  );
  assert.equal(previous.length, 826);
  assert.equal(
    createHash("sha256").update(JSON.stringify(previous)).digest("hex"),
    "3ee25d267112e1ed782f85ad863b22fb0a61b8e8248a17b786bd613ae63ecf29",
  );
  assert.equal(before.length, 526);
  assert.equal(
    createHash("sha256").update(JSON.stringify(before)).digest("hex"),
    "16f264b3682927fcbe8f7676e9f08a7a96041ce968dce3045657b5f11ea79266",
  );
});
test("a grounded thrust lands at the tip and braces meet each of the six counter weapons", () => {
  for (const id of [0, 3]) {
    const f = Crew.lead(id, 0, 0, -1, false);
    for (const gap of [127, 156, 169, 194, 281]) {
      const l = Scenic.lunge(id, gap, 139, 0);
      almost(l.stride + f[8], gap, 0.24);
      almost(l.air + f[9], 139, 0.24);
    }
    for (const guard of [false, true]) {
      const defense = Crew.lead(id, 0, 1, 0, guard);
      assert.strictEqual(defense, actors[id].clips[guard ? "brace" : "recoil"][0]);
      const [x, h] = Crew.block(defense, guard);
      for (let enemy = 6; enemy < 12; enemy++) {
        const [distance, rise] = Crew.strike(enemy).slice(8, 10);
        for (const gap of [164, 175, 179, 184]) {
          const step = Crew.reach(enemy, gap, guard, id);
          almost(gap - step - distance * Crew.build[enemy], x);
          almost(rise * Crew.build[enemy], h, 2.6);
        }
      }
    }
  }
});
test("contact boundaries retain loaded missiles on the near side, including after an arbitrary seek", () => {
  for (const beat of [0.34, 0.62, 0.86, 0.95, 1.04, 1.34, 1.95, 2.93, 3.713]) {
    assert.equal(Scenic.beat(Scenic.tick(beat)), beat);
  }
  for (const id of [1, 2, 4, 5]) {
    const k = timeline.attack.indexOf(0);
    assert.strictEqual(Crew.cast(id, -0.000001), actors[id].clips.attack[k - 1]);
    assert.strictEqual(Crew.cast(id, 0), Crew.strike(id));
    assert.strictEqual(Crew.cast(id, 0.001), Crew.strike(id));
    const [, , , , , , , , , , , , x, y] = Crew.strike(id);
    assert(x > 10 && y > 72 && y < 120);
  }
  for (let id = 0; id < 12; id++) {
    for (const key of Object.keys(actors[id].clips)) {
      if (key === "idle" || key === "run") {
        const snapshots = [];
        for (let k = -96; k < 173; k++) snapshots.push(Crew.travel(id, k / 78, key === "run"));
        assert.equal(new Set(snapshots).size, timeline[key]);
        for (let k = 172; k >= -96; k--)
          assert.strictEqual(Crew.travel(id, k / 78, key === "run"), snapshots[k + 96]);
      } else {
        for (const [j, t] of timeline[key].entries())
          assert.strictEqual(Crew.frame(id, key, t), actors[id].clips[key][j]);
      }
    }
  }
});
test("camp cards preserve a single body scale, keep the tip and heel inside, and do not stretch", () => {
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 5; k++) {
      const box = Crew.portrait(i, k);
      for (const [w, h] of [
        [306, 324],
        [144, 91],
        [144, 165],
        [180, 182],
      ]) {
        const fitted = Crew.fit(i, box, w, h),
          r = fitted.scale / actors[i].scale;
        const left = fitted.x - box[4] * r,
          top = fitted.y - box[5] * r;
        assert(left > 0 && top > 0 && left + r * box[2] < w && top + r * box[3] < h);
      }
    }
});

test("every land impact has a sampled material and an outward unit normal for the steel layer", () => {
  const Foley = require("../../js/frost/foley");
  const tally = new Set();
  const touch = timeline.attack.indexOf(0);
  let samples = 0;
  for (const actor of actors.slice(6)) {
    for (const mode of ["attack", "recoil"]) {
      const clips = actor.clips[mode];
      assert.equal(actor.surfaces[mode].length, mode === "attack" ? clips.length : 1);
      for (const [i, row] of actor.surfaces[mode].entries()) {
        assert.equal(row.length, 13);
        for (const [k, face] of row.entries()) {
          const { inset, face: actual } = Crew.profile(clips[i], 68 + k * 2);
          assert.equal(inset, Math.max(0, actor.guides[mode][i][k + 4] - 1));
          assert.equal(actual, face);
          const kind = Crew.material(0, {}, {}, face);
          assert.equal(kind, face[0]);
          tally.add(kind);
          almost(Math.hypot(...face.slice(1)), 100, 0.87);
          for (const id of [0, 3]) {
            const { point, facet } = Crew.stroke(id, touch, face);
            const motion = Foley.stroke(point, facet, null);
            assert.equal(motion.arm, id ? 2 : 0);
            assert.equal(point.material, kind);
            assert(Number.isFinite(motion.travel) && motion.speed > 0);
            almost(motion.slide ** 2 + motion.closing ** 2, 1);
          }
          samples++;
        }
      }
    }
  }
  assert.equal(samples, 2418);
  assert.deepEqual(tally, new Set(["wood", "plate", "bronze", "crystal", "leather", "cloth"]));
  const scout = Crew.foe(0, false);
  const frame = Crew.enemy(scout, 0, false, 1, 0, 0);
  const low = Crew.profile(frame, 90 / Crew.build[scout]).face;
  const high = Crew.profile(frame, 95 / Crew.build[scout]).face;
  assert.equal(low[0], "plate");
  assert.equal(high[0], "leather");
  assert.equal(Crew.material(3, {}, { absorbed: 2 }, high), "plate");
  assert.equal(Crew.material(0, { hunt: true }, {}), "hide");
  assert.equal(Crew.material(3, {}, {}), "scale");
  assert.equal(Crew.stroke(1, touch, low), null, "arrow should not ring like the sword");
});
