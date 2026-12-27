"use strict";
// From a new character, compare both the first blade and an uncommitted
// refit. Render and export through the shipped camera with normal inputs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const desktop = require("./pc-fixture");
const A = require("../../js/frost/arsenal");

// The blade changes. The fixed moonlit face and shield must not move
// with the swap. Measure RGB in the exported views, outside the controls.
async function sameCamera(trial, original) {
  const read = (file) => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [a, b] = await Promise.all([read(trial), read(original)]);
  const { width, height, channels } = a.info;
  assert(width >= 2000 && channels === 3);
  assert.deepEqual(a.info, b.info);
  const error = (left, top, right, bottom) => {
    let sum = 0,
      samples = 0;
    for (let y = Math.round(top * height); y < Math.round(bottom * height); y++) {
      for (let x = Math.round(left * width); x < Math.round(right * width); x++) {
        const i = (y * width + x) * channels;
        for (let k = i; k < i + channels; k++) {
          sum += Math.abs(a.data[k] - b.data[k]);
          samples++;
        }
      }
    }
    return sum / samples;
  };
  const helmet = error(0.455, 0.11, 0.538, 0.35),
    shield = error(0.52, 0.61, 0.63, 0.79);
  const weapon = error(0.195, 0.12, 0.377, 0.51);
  console.log("Plate comparison", { width, height, helmet, shield, weapon });
  assert(helmet < 0.5 && shield < 0.5 && weapon > 5, "shifted pose or unchanged weapon");
}

async function exercise({ open, ready, saved, act, shot, check, dir }) {
  const p = await open();
  const click = (name) => act(p, name);
  const key = (name) => p.keyboard.press(name);
  const snap = (name) => shot(p, name);
  const canvas = p.locator("#mannequin");
  const control = p.locator('.armory [data-act="fitCompare"]');
  const inventory = () => saved(p).then((s) => s.equip);
  const fingerprint = () =>
    canvas.evaluate((c) => {
      const pixels = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      const box = c.getBoundingClientRect();
      let red = 0,
        green = 0,
        count = 0,
        moment = 0;
      for (let i = 0; i < pixels.length; i += 52) {
        if (pixels[i + 3] < 128) continue;
        red += pixels[i];
        green += pixels[i + 1];
        moment += ((i / 4) % c.width) * pixels[i + 2];
        count++;
      }
      return { width: c.width, height: c.height, aspect: box.width / box.height, red, green, moment, count };
    });
  const inspect = async (name, expanded = false) => {
    assert.equal(await p.locator(".fit-side").innerText(), name);
    assert.equal(await control.getAttribute("aria-label"), name === "原装" ? "看试穿" : "看原装");
    assert.equal(await p.locator(".loupe").first().getAttribute("aria-pressed"), String(expanded));
    const good = await control.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const isHit = (dx, dy) =>
        b.contains(document.elementFromPoint(r.left + dx * r.width, r.top + dy * r.height));
      return (
        b.scrollWidth <= b.clientWidth + 1 &&
        b.scrollHeight <= b.clientHeight + 1 &&
        isHit(0.5, 0.5) &&
        isHit(0.07, 0.2) &&
        isHit(0.92, 0.85)
      );
    });
    assert(good, "the compare button must fit, be legible and remain clickable");
    const metrics = await fingerprint();
    assert(metrics.count > 2000 && Math.abs(metrics.width / metrics.height / metrics.aspect - 1) < 0.004);
    check();
    return metrics;
  };
  async function photo(side) {
    const file = p.waitForEvent("download");
    await key("f");
    const image = await file;
    assert(image.suggestedFilename().includes("行装-" + side + "-月光"));
    const dest = path.join(dir, image.suggestedFilename());
    await image.saveAs(dest);
    assert(fs.statSync(dest).size > 100000);
    return dest;
  }

  await ready(p);
  const start = await saved(p);
  assert.equal(start.level, 1);
  assert(start.equip.every((i) => i.plus === 0 && i.tier === 0));
  await key("i");
  await click("tab:0");
  await click("outfit:0");
  const attack = () => p.locator(".quick-stats").innerText();
  const sword = await attack();
  await click("form:0");
  assert.equal(await control.count(), 0, "there is no difference yet");
  await click("form:2");
  await click("finish:6");
  await click("polish:2");
  const hammer = await attack();
  assert.notEqual(hammer, sword);
  await canvas.focus();
  await key("ArrowLeft");
  const change = await inspect("试穿");
  await snap("refit-iron");
  await key("c");
  const base = await inspect("原装");
  await snap("refit-blade");
  assert.notDeepEqual(change, base);
  assert.equal(await attack(), sword);
  assert.equal(await p.locator('[data-act="applyFit"]').count(), 0);
  assert.equal(await canvas.evaluate((c) => document.activeElement === c), true);
  assert.deepEqual(await inventory(), start.equip);
  await click("resumeFit");
  assert.deepEqual(await inspect("试穿"), change);
  assert.equal(await attack(), hammer);
  console.log("PASS trial hammer, sword, combat sheet and unchanged level-one equipment");
  await click("examine");
  for (const k of ["l", "l", "ArrowLeft", "=", "ArrowUp"]) await key(k);
  const moon = await inspect("试穿", true);
  await snap("refit-moon");
  const a = await photo("试穿");
  await click("fitCompare");
  assert.notDeepEqual(await inspect("原装", true), moon);
  await snap("refit-moon-original");
  const b = await photo("原装");
  await sameCamera(a, b);
  await key("c");
  assert.deepEqual(await inspect("试穿", true), moon);
  assert.equal(await p.locator(".case-light span").innerText(), "月光");
  assert.equal(await p.locator(".studio-tools output").textContent(), "125%");
  await key("Escape");
  await click("resetFit");
  assert.deepEqual(await inventory(), start.equip);
  assert.equal(await control.count(), 0);
  console.log("PASS moonlight, same zoom, horizontal and vertical crop, both PNGs, restore");
  await p.setViewportSize({ width: 960, height: 540 });
  await click("outfit:8");
  await canvas.focus();
  await key("ArrowRight");
  const rear = await fingerprint();
  await click("polish:4");
  const weave = await inspect("试穿");
  await key("c");
  assert.deepEqual(await inspect("原装"), rear);
  await click("fitCompare");
  assert.deepEqual(await inspect("试穿"), weave);
  await click("fitFocus");
  await click("finish:6");
  await click("spin:1");
  const cloth = await inspect("试穿");
  await snap("refit-cloth");
  await click("fitCompare");
  assert.notDeepEqual(await inspect("原装"), cloth);
  await click("examine");
  await inspect("原装", true);
  await key("c");
  await inspect("试穿", true);
  await key("Escape");
  await key("c");
  await inspect("原装");
  assert.deepEqual(await inventory(), start.equip);
  await click("finish:3");
  await inspect("试穿");
  await click("applyFit");
  const after = await inventory();
  assert.equal(A.profile(after[8]).dye, 3);
  assert.equal(A.profile(after[8]).polish, 4, "changing one field lost the rest of the proposal");
  assert.deepEqual(
    after.filter((_, i) => i !== 8),
    start.equip.filter((_, i) => i !== 8),
  );
  assert.equal(await control.count(), 0);
  await key("Escape");
  await p.reload();
  await ready(p);
  assert.deepEqual(await inventory(), after);
  console.log("PASS 960x540, cape angle and weave, changed draft, single save, reload");
}
desktop("refit", exercise, { width: 1600, height: 900, timeout: 240000 }).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
