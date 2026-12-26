"use strict";
// Verify the packed atlas as consumed by the real side-view controller.
// Inspect its opaque extents against both HUDs, including the wind-up,
// the glancing blow, the broken guard and the two beats of a fall.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const sharp = require("sharp");
const R = require("../../js/frost/relics");

function stage(light = () => {}, height = 6400) {
  const image = class {
    naturalWidth = 3840;
    naturalHeight = height;
    complete = true;
  };
  const js = fs.readFileSync(require.resolve("../../js/frost/sentries"), "utf8");
  const actors = vm.runInNewContext(js + "\nFrostSentries", { FrostRelics: R, Image: image });
  const skip = () => {};
  const view = actors.create({
    text(c, label, x, y, size, tint, align) {
      c.label = { label, x, y, size, align };
    },
    light,
    pulse: skip,
    burst: skip,
    slash: skip,
    clamp: (x) => Math.min(1, Math.max(0, x)),
  });
  assert(view.assets());
  return view;
}
function pose(n) {
  if (n < 6) return { at: -0.25, t: (n + 0.5) / 11 };
  if (n < 9) return { at: 0.33, t: (n - 5.5) / 6 };
  if (n < 16) return { at: 1 + [-0.329, -0.214, -0.12, -0.043, 0.041, 0.133, 0.203][n - 9] };
  if (n < 18) return { at: 0.22, age: 0.073, last: { crit: n === 17, amount: 18 } };
  return { at: 0.22, dead: n === 18 ? 0.313 : 0.809 };
}
test("all eight sentries clear their own cell, the title, the boss gauge and both expedition headers", async () => {
  const { data, info } = await sharp(require.resolve("../../assets/frost/sentries.png"))
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [3840, 6400, 1]);
  const stageView = stage(),
    legacy = stage(undefined, 4096);
  for (let slot = 0; slot < 8; slot++) {
    const i = slot % 4,
      boss = slot >= 4,
      site = R.sites[i],
      y = [402, 356, 373, 362][i];
    const plan = {
      boss,
      health: 1139,
      name: boss ? site.guardian : site.enemy,
      search: { armor: 133, kind: 0 },
      hits: [],
      counters: [1],
    };
    const stats = { retreat: 0, hp: 1047, armor: 105 };
    for (let n = 0; n < 20; n++) {
      const frame = slot * 20 + n;
      const sx = (frame % 8) * 480,
        sy = Math.floor(frame / 8) * 320;
      let l = 480,
        r = 0,
        t = 320,
        b = 0,
        count = 0;
      for (let j = 0; j < 320; j++)
        for (let k = 0; k < 480; k++) {
          if (data[(sy + j) * 3840 + sx + k] < 32) continue;
          l = Math.min(l, k);
          t = Math.min(t, j);
          r = Math.max(r, k);
          b = Math.max(b, j);
          count++;
        }
      assert(count > 1650 && Math.min(l, t, 479 - r, 319 - b) >= 6, "overscan at cell " + frame);
      const { at, t: time = 0, age = 1, last = null, dead = 0 } = pose(n);
      for (const mini of [true, false]) {
        const bars = [];
        let cell;
        const canvas = new Proxy(
          {
            drawImage(image, ...args) {
              cell = args;
            },
            fillRect(...args) {
              bars.push(args);
            },
          },
          { get: (o, k) => o[k] ?? (() => {}) },
        );
        const x = at < 0 ? 965 : 741;
        stageView.strike(canvas, plan, i, x, y, 501, time, at, age, dead, last, mini, stats);
        assert.deepEqual(cell.slice(0, 4), [sx, sy, 480, 320]);
        const current = cell;
        // Width, height and the point planted on the road must agree with
        // the source rig, also after a knockdown or a cached atlas upgrade.
        const scale = current[6] / 480;
        assert(Math.abs(current[7] - 320 * scale) < 1e-8, "squashed silhouette at " + frame);
        if (n < 9 || n >= 18) {
          const ground = y + 3 + dead * 8 - (slot === 3 ? 6 : 0);
          assert(Math.abs(current[5] + 270 * scale - ground) < 1e-8, "foot pivot at " + frame);
        }
        legacy.strike(canvas, plan, i, x, y, 501, time, at, age, dead, last, mini, stats);
        assert.deepEqual(cell.slice(0, 4), [(frame % 10) * 384, Math.floor(frame / 10) * 256, 384, 256]);
        assert.deepEqual(cell.slice(4), current.slice(4));
        bars.length = 0;
        stageView.health(canvas, plan, i, x, y, stats, age, last, mini);
        const title = canvas.label;
        assert.equal(title.label, plan.name + "  1047 甲 105");
        const [bx, by, bw, bh] = bars[0],
          hp = bars[3],
          plate = bars[4];
        assert(Math.abs(hp[2] / (bw - 6) - 1047 / 1139) < 1e-8);
        assert(Math.abs(plate[2] / (bw - 6) - 105 / 133) < 1e-8);
        const header = mini ? 103 : 55,
          footer = mini ? 465 : 422;
        const top = cell[5] + (cell[7] * t) / 320,
          bottom = cell[5] + (cell[7] * (b + 1)) / 320;
        const labelTop = title.y - title.size - 2,
          labelBottom = title.y + title.size * 0.15;
        const tag = frame + " " + (mini ? "mini" : "main");
        assert(by >= header && labelTop >= header && by + bh < footer && labelBottom < footer, tag);
        assert(top >= header && bottom <= footer, tag + " near heading or footer: " + top + ".." + bottom);
        if (title.align === "right") assert(title.x < bx, tag);
        else assert(labelBottom < by, tag);
        if (mini) assert(bottom + 1 < Math.min(by, labelTop), tag + " lower HUD at " + bottom);
        else assert(top > Math.max(by + bh, labelBottom) + 1, tag + " upper HUD at " + top);
      }
    }
  }
});
test("frost bolts leave the weapon before the trail forms, and run through the same point on a replay", () => {
  const lights = [];
  const stageView = stage((c, x, y, r, color, a) => {
    assert(a > 0 && a < 0.7);
    if (r < 40) lights.push([x, y, a]);
  });
  for (const slot of [2, 6, 7]) {
    const plan = { boss: slot >= 4, search: { armor: 0 }, hits: [], counters: [1] };
    const canvas = new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) });
    const sample = (u) => {
      lights.length = 0;
      const at = 1 + (u - 1) * 0.193;
      const { ox, sy } = stageView.strike(canvas, plan, slot % 4, 741, 356, 501, 0, at, 1, 0, null, true, {
        retreat: 0,
      });
      const origin = ox - (slot === 7 ? 97 : 38);
      for (const [i, [x]] of lights.entries()) {
        assert(x < origin && x >= 543);
        if (i) assert(x < lights[i - 1][0]);
      }
      if (u > 0 && u < 1) {
        const [x, y] = lights.at(-1);
        assert(Math.abs(x - origin - (543 - origin) * u) < 1e-7);
        assert(Math.abs(y - sy - ((plan.boss ? 105 : 77) - 79) * u + 27 * Math.sin(Math.PI * u)) < 1e-7);
      }
      return lights.slice();
    };
    const release = sample(0.01);
    assert.equal(release.length, 1);
    for (let n = 1; n <= 131; n++) sample(n / 115);
    assert.equal(sample(1.16).length, 0);
    assert.deepEqual(sample(0.01), release);
  }
});
