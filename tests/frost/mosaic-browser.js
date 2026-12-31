"use strict";
// Start with a traveller's atlas. From the bag on, use the shipped
// wardrobe, needle, buttons, shortcuts, import, and normal autosave.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const H = require("../../js/frost/heraldry");
const O = require("../../js/frost/outlands");
const W = require("../../js/frost/stitch");
const L = require("../../js/frost/road-silk");
const C = require("../../js/frost/clockwork");
const wide = process.argv.includes("--wide");
async function inspect({ open, context, ready, origin, key, shot, saved, check }) {
  const s = F.initial(Date.now());
  s.sound = false;
  const g = new F.World(s);
  assert(g.roam());
  for (const p of L.places[2]) L.discover(g, p);
  if (wide) {
    for (const [i, p] of C.stones.entries()) {
      Object.assign(g.h, O.R.door(p));
      O.remember(g);
      O.interact(g, O.spot(g));
      const tray = C.tray(s, i);
      while (!tray.solved) assert(C.turn(s, tray, C.hint(tray).key));
      assert(C.mend(s, tray));
    }
  }
  assert(O.leave(g));
  s.stitch = { v: 1, on: true, dots: W.samples[0], edge: 0 };
  const page = await open(context, "empty");
  await page.clock.setFixedTime(s.time);
  await page.evaluate(
    ({ s, key }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { s, key }
  );
  const keypress = (k) => page.keyboard.press(k);
  const find = (a) => page.locator('#content [data-act="' + a + '"]:visible').first();
  const click = (a) => find(a).click();
  const input = page.locator("#loomCode");
  const snapshot = async (label) => {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );
    check();
    const issues = await page
      .locator(
        "#content,.loom-choices,.loom-choices button,.stitch-room button,#mannequin,#stitchCanvas,.stitch-label,.stitch-note"
      )
      .evaluateAll((list) =>
        list.flatMap((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return [];
          const dw = el.scrollWidth - el.clientWidth,
            dh = el.scrollHeight - el.clientHeight;
          if (
            r.left < 0 ||
            r.right > innerWidth + 1 ||
            r.top < 0 ||
            r.bottom > innerHeight + 1 ||
            dw > 2 ||
            dh > 2
          )
            return [[el.dataset.act || el.id || el.className, dw, dh]];
          return [];
        })
      );
    await shot(page, label);
    assert.deepEqual(issues, []);
  };
  const panel = async () => {
    await ready(page);
    await keypress("i");
    if (!(await find("loomOpen").isVisible())) await click("tab:0");
    await click("loomOpen");
    await input.waitFor();
  };
  await page.goto(origin);
  await panel();
  const original = await input.inputValue();
  assert.equal(H.unpack(original), H.encode(H.initial()));
  await click("loomNeedle");
  await find("stitchFlag").waitFor();
  await snapshot("owl");
  await click("stitchAtlas");
  assert.equal(await find("stitchGears").isDisabled(), !wide);
  await snapshot("oath");
  if (wide) {
    await click("stitchGears");
    await click("stitchView:0");
    await snapshot("spring");
    await keypress("Control+s");
    await input.waitFor();
    assert.equal(H.read(H.unpack(await input.inputValue())).dots, C.silk);
    assert.equal((await saved(page)).bastion.device, 0);
    await click("loomNeedle");
    await click("stitchAtlas");
  }
  assert(await find("stitchTake:1").isDisabled());
  await click("stitchTake:2");
  await click("stitchView:0");
  // Zoom in, paint a different pattern, then undo. The crest may be
  // several millimetres wide. Each committed stroke must keep the crop.
  const model = page.locator("#mannequin"),
    scale = page.locator("#content .studio-tools output");
  await model.press("=");
  await model.press("=");
  assert.equal(await scale.textContent(), "150%");
  await click("stitchSample:3");
  assert.equal(await scale.textContent(), "150%");
  await keypress("Control+z");
  assert.equal(await scale.textContent(), "150%");
  await snapshot("shield");
  await keypress("Control+s");
  await input.waitFor();
  const moon = await input.inputValue();
  const d = H.read(H.unpack(moon));
  assert.equal(d.dots, L.patterns[2]);
  assert.equal((await saved(page)).bastion.device, 0);
  await model.press("=");
  await click("loomtrim:1");
  assert.equal(await scale.textContent(), "125%");
  await keypress("Control+z");
  assert.equal(await input.inputValue(), moon);
  assert.equal(await scale.textContent(), "125%");
  await snapshot("relief");
  if (wide) {
    await click("examine");
    for (let i = 0; i < 4; i++) await click("detail:1");
    await shot(page, "enamel");
    await keypress("Escape");
  }
  await click("loomsample:0");
  await snapshot("cloth");
  await click("loomsample:2");
  await snapshot("harbor");
  await click("loomNeedle");
  await click("stitchFlag");
  await click("stitchClear");
  assert(await find("stitchSave").isDisabled());
  assert.match(await page.locator(".stitch-heading").textContent(), /上一稿/);
  await keypress("Control+s");
  assert(await find("stitchSave").isDisabled());
  await keypress("Control+z");
  await keypress("Control+z");
  assert(await find("stitchSwitch").isDisabled());
  await keypress("6");
  const canvas = page.locator("#stitchCanvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box.width * 0.1, y: box.height * 0.06 } });
  await click("stitchView:2");
  await snapshot("fit");
  await keypress("Escape");
  await find("stitchLeave").waitFor();
  await click("stitchCancel");
  await click("stitchSave");
  const edited = await input.inputValue();
  const dots = H.read(H.unpack(edited)).dots;
  assert.equal(dots[27], "6");
  assert.notEqual(edited, moon);
  await keypress("Control+z");
  assert.equal(await input.inputValue(), moon);
  await keypress("Control+y");
  assert.equal(await input.inputValue(), edited);
  await click("loomsymbol:9");
  assert.equal(H.read(H.unpack(await input.inputValue())).symbol, 9);
  assert.equal(H.read(H.unpack(await input.inputValue())).dots, undefined);
  await input.fill(moon);
  await keypress("Enter");
  assert.equal(await input.inputValue(), moon);
  await click("loomSave");
  const worn = await saved(page);
  assert.equal(worn.bastion.device, moon);
  assert.deepEqual(worn.stitch, s.stitch);
  assert.deepEqual(worn.equip, s.equip);
  assert.deepEqual(worn.stock, s.stock);
  await page.reload();
  await panel();
  assert.equal(await input.inputValue(), moon);
  await click("loomNeedle");
  await click("stitchSample:3");
  await click("stitchBack");
  await click("stitchLeave");
  assert.equal(await input.inputValue(), moon);
  await click("loomRemove");
  await click("loomClear");
  assert.equal((await saved(page)).bastion.device, 0);
  assert.deepEqual((await saved(page)).stitch, s.stitch);
  // A character with no banner can also borrow a share code. A trim is
  // deliberately omitted and there is no silent overwrite of their flag.
  await page.goto(origin + "empty");
  const blank = F.initial(s.time);
  blank.sound = false;
  await page.evaluate(({ blank, key }) => localStorage.setItem(key, JSON.stringify(blank)), { blank, key });
  await page.goto(origin);
  await panel();
  await click("loomNeedle");
  await snapshot("empty");
  await click("stitchReadFlag");
  await page.locator("#stitchInput").fill(W.encode({ dots: L.patterns[4], edge: 4 }));
  await keypress("Control+Enter");
  await click("stitchSave");
  const example = H.read(H.unpack(await input.inputValue()));
  assert.equal(example.dots, L.patterns[4]);
  assert.equal(example.trim, H.initial().trim);
  await click("loomSave");
  const copy = await saved(page);
  assert.deepEqual(copy.stitch, blank.stitch);
  assert.deepEqual(copy.tour, blank.tour);
  assert.equal(L.take(copy, 4), null);
  check();
}
desktop(
  wide ? "mosaic-wide" : "mosaic",
  inspect,
  wide ? { width: 1440, height: 900 } : { width: 960, height: 600 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
