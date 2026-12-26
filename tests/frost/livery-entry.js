"use strict";
// Exercise the first real save at the smallest supported desktop size.
// The outfit is earned by this visit. Do not seed progress, gear or dyes.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const L = require("../../js/frost/livery");
const N = require("../../js/frost/likeness");
const A = require("../../js/frost/arsenal");
desktop("livery-entry", async ({ open, ready, act, shot, saved, check }) => {
  const p = await open();
  const press = (key) => p.keyboard.press(key);
  const button = (cmd) => p.locator('[data-act="' + cmd + '"]:visible').first();
  const pier = (cmd) => p.locator('[data-inlet="' + cmd + '"]:visible').first();
  const focused = () =>
    p.evaluate(() => document.activeElement.dataset.act || document.activeElement.dataset.inlet);
  const draw = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const actions = async (...commands) => {
    for (const cmd of commands) {
      assert(!(await button(cmd).isDisabled()), cmd);
      await act(p, cmd);
    }
  };
  const checkBook = async () => {
    const error = await p.locator("#content").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [
        ...el.querySelectorAll(
          ".lv-studio button,.lv-attire button,.lv-tools button,.lv-save button,.lv-confirm button",
        ),
      ]
        .filter((b) => b.clientWidth)
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            b.scrollWidth > b.clientWidth + 2 ||
            b.scrollHeight > b.clientHeight + 2 ||
            r.left < box.left - 1 ||
            r.right > box.right + 1 ||
            r.bottom > box.bottom + 1 ||
            !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        })
        .map((b) => b.dataset.act);
    });
    assert.deepEqual(error, []);
  };
  await p.waitForSelector("#entryDepart");
  assert.equal(await p.locator(".entry-outfits").count(), 0);
  assert.equal(await saved(p), null);
  await press("6");
  await draw();
  await shot(p, "fresh-halberd");
  await press("Enter");
  await ready(p);
  const base = await saved(p);
  assert.equal(base.level, 1);
  assert.deepEqual(base.bag, []);
  assert.equal(A.profile(base.equip[0]).skin, 5);
  assert.equal(L.index(base), -1);
  const untouched = async () => {
    const next = await saved(p);
    assert.deepEqual(next.equip, base.equip);
    assert.deepEqual(next.kits.plans, base.kits.plans);
    assert.deepEqual(next.prism, base.prism);
    assert.deepEqual(next.wins, base.wins);
    assert.deepEqual(next.bag, base.bag);
    assert.equal(next.level, base.level);
    assert.equal(N.read(next).face, N.read(base).face);
    return next;
  };
  await press("i");
  await actions("tab:0", "dressOpen", "dressAccessories");
  await checkBook();
  assert(await button("dressChoice:1").isDisabled());
  await actions("dressMemory:1", "dressChoice:1", "dressChoice:17", "dressChoice:34", "dressChoice:49");
  await checkBook();
  for (const id of [18, 65, 68]) assert(await button("dressChoice:" + id).isDisabled());
  await button("dressChoice:1").focus();
  await press("ArrowRight");
  assert.equal(await focused(), "dressChoice:2");
  assert.equal(await button("dressChoice:1").getAttribute("aria-pressed"), "true");
  await actions("dressStudy:2");
  await draw();
  await shot(p, "draft-close");
  await actions("dressStudy:3", "dressReal");
  await checkBook();
  assert.equal(L.index(await untouched()), -1);
  await actions("dressReal", "dressStudy:0", "dressSave");
  assert.equal(await focused(), "dressCancel");
  await checkBook();
  await press("Escape");
  assert.equal(await focused(), "dressSave");
  assert.equal(L.index(await untouched()), -1);
  await actions("dressSave", "dressYes");
  const first = await untouched();
  const m = { helm: 1, paint: 1, ink: 2, side: 1, mantle: 0 };
  assert.deepEqual(L.memory(first), m);
  assert.deepEqual(L.active(first).memory, m);
  await actions("dressRevert");
  const back = await untouched();
  assert.deepEqual(L.memory(back), L.memory(base));
  assert.deepEqual(back.kits.livery, first.kits.livery);
  await shot(p, "reverted");
  await actions("dressSave", "dressYes", "dressBack");
  assert.deepEqual(L.memory(await untouched()), m);
  await p.reload({ timeout: 240000 });
  await ready(p);
  const restarted = await untouched();
  assert.deepEqual(L.memory(restarted), m);
  assert.deepEqual(restarted.kits.livery, first.kits.livery);
  await press("Escape");
  await act(p, "muster");
  await pier("portrait").click();
  await pier("outfit:0").focus();
  await press("Home");
  assert.equal(await focused(), "outfit:-1");
  assert.equal(await pier("outfit:-1").getAttribute("aria-pressed"), "true");
  await press("ArrowRight");
  assert.equal(await focused(), "outfit:0");
  assert.equal(await pier("outfit:0").getAttribute("aria-pressed"), "true");
  await draw();
  await shot(p, "pier-page");
  await pier("outfit:-1").click();
  await press("Escape");
  await p.waitForSelector('[data-act="muster"]');
  const cancelled = await untouched();
  assert.deepEqual(cancelled.kits.livery, first.kits.livery);
  assert.deepEqual(L.memory(cancelled), m);
  check();
}).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
