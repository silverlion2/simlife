"use strict";
// A clean campaign and one real shipment. Fix the wall clock, leaving
// animation frames and input untouched, so a slow PC cannot skip the
// moment at which the smith has enough ore for the next temper.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

desktop(
  "smithy",
  async ({ context, key, open, origin, act, shot, saved, ready, check }) => {
    const page = await open(context, "empty");
    const start = Date.now();
    await page.clock.setFixedTime(new Date(start));
    await page.goto(origin);
    await ready(page);
    assert.equal((await saved(page)).level, 1);
    const press = (code) => page.keyboard.press(code);
    const badge = page.locator(".armory .dossier .main-line");
    await press("i");
    await act(page, "tab:0");
    await act(page, "outfit:11");
    assert.equal(await badge.innerText(), "强化到 +1 · 护甲 +4");
    await act(page, "outfit:4");
    assert.equal(await badge.innerText(), "强化到 +1 · 护甲 +3");
    assert.equal((await saved(page)).equip[4].plus, 0);
    await shot(page, "first-helmet");
    await press("Escape");
    await press("u");
    const forecast = page.locator('[data-forge="0"] .smith-forecast');
    const upgrade = page.locator('[data-act="upgradeGear:0"]');
    await upgrade.waitFor();
    assert.equal(await page.locator(".smithy .row").count(), 12);
    assert.equal(await page.locator(".smith-marks .struck").count(), 0);
    await shot(page, "steel");
    for (let slot = 0; slot < 5; slot++) await act(page, "upgradeGear:" + slot);
    const initial = await saved(page);
    assert.equal(initial.equip[0].plus, 1);
    assert.equal(await page.locator(".smith-marks .struck").count(), 1);
    assert.equal(await upgrade.isDisabled(), true);
    const warning = page.locator('[data-forge="0"] .warning');
    assert.equal(await warning.count(), 2);
    assert.match(await warning.first().textContent(), /缺\s*1/);
    assert.match(await warning.last().textContent(), /缺\s*4/);
    assert.match(await forecast.textContent(), /23.*26/);
    await shot(page, "shortfall");
    // A supply tick edits the balance in place. The button currently
    // focused by a keyboard user must survive the entire transaction.
    await page.focus('[data-act="upgradeGear:5"]');
    await page.clock.setFixedTime(new Date(start + 10001));
    await page.waitForSelector('[data-act="upgradeGear:0"]:enabled');
    assert.equal(await warning.count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "upgradeGear:5");
    assert.deepEqual((await saved(page)).equip, initial.equip);
    await shot(page, "restocked");
    await act(page, "upgradeGear:0");
    const charged = await saved(page);
    assert.equal(charged.equip[0].plus, 2);
    assert.deepEqual(charged.stock, [81, 12, 0, 0, 1]);
    assert.equal(await page.locator(".smith-marks .struck").count(), 2);
    assert.equal(await upgrade.isDisabled(), true);
    assert.equal(await upgrade.textContent(), "待扩建");
    assert.doesNotMatch(await forecast.textContent(), /→/);
    assert.equal(await page.locator('[data-forge="0"] .smith-cost [data-metal]').count(), 0);
    for (const [width, height] of [
      [960, 600],
      [1280, 720],
      [1366, 768],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      const issues = await page.evaluate(() => {
        const panel = document.querySelector("#content");
        return [panel, ...panel.querySelectorAll(".row, .row > div, .row small, .row button, .smith-tools")]
          .filter(
            (el) => el.scrollWidth > el.clientWidth + 1 || parseFloat(getComputedStyle(el).fontSize) < 13,
          )
          .map((el) => el.className || el.id);
      });
      assert.deepEqual(issues, []);
      await shot(page, "tempered-" + width);
    }
    await press("Escape");
    await page.reload();
    await ready(page);
    const resumed = await page.evaluate((storage) => JSON.parse(localStorage.getItem(storage)), key);
    assert.deepEqual(resumed.equip, charged.equip);
    assert.deepEqual(resumed.stock, charged.stock);
    await press("i");
    await act(page, "tab:0");
    await act(page, "outfit:4");
    assert.equal(await badge.innerText(), "护甲 +3");
    assert.equal(resumed.equip[4].plus, 1);
    await shot(page, "working-helmet");
    check();
    console.log("Verified five real upgrades, a shortfall, one shipment and the local +2 limit");
  },
  { width: 960, height: 600, timeout: 250000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
