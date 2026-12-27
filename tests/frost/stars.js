"use strict";
// Validate a save made by the player through the generated PC build. Use a
// real HTML5 drag, both rotation mechanisms, tab changes and a live reaction.
const assert = require("node:assert/strict");
const L = require("../../js/frost/lattice");
// One missing button changes the location of every later cell in a CSS
// grid. Check the real landing points before attempting any HTML5 drag.
async function cells(page) {
  const hit = await page.locator(".star-grid").evaluate((board) => {
    const { left, top, width, height } = board.getBoundingClientRect();
    return Array.from({ length: 25 }, (_, i) => {
      const x = left + (((i % 5) + 0.5) * width) / 5;
      const y = top + ((Math.floor(i / 5) + 0.5) * height) / 5;
      const cell = document.elementFromPoint(x, y)?.closest("[data-cell]");
      return cell && board.contains(cell) ? cell.dataset.act : null;
    });
  });
  assert.deepEqual(hit, Array.from({ length: 25 }, (_, i) => "starCell:" + i));
  assert.equal(await page.locator('.star-grid [data-cell="12"] svg:visible').count(), 1);
}
async function stars({ page, ready, enter, save, errors, check, loc }) {
  await page.setViewportSize({ width: 1366, height: 768 });
  const base = await save();
  assert.deepEqual(base.lattice, L.initial());
  const slot = base.kits.plans.findIndex((p) => !p);
  assert(slot >= 0);
  const quote = L.price(base, 4);
  assert(quote.afford, JSON.stringify(quote));
  await enter("$i", "tab:6", "starTrial");
  await check("stars-trial");
  await cells(page);
  assert.equal(await page.locator(".star-rule.alive").count(), 4);
  await enter("starPick:4", "starQuote", "$Escape");
  assert.equal(await loc("starForge:4,0").count(), 0);
  await enter("starQuote", "tab:5", "tab:6");
  assert.equal(await loc("starForge:4,0").count(), 0);
  assert.deepEqual((await save()).lattice, base.lattice);
  await enter("starQuote", "starForge:4,0", "$r");
  const bought = await save();
  assert.equal(bought.stock[3], base.stock[3] - quote.core);
  assert.equal(bought.lattice.ranks[4], 1);
  assert.deepEqual(bought.lattice.poses, L.blank());
  const drag = async (i, j) => loc("starPick:" + i).dragTo(loc("starCell:" + j));
  await Promise.all([page.locator("#notice").filter({ hasText: "灯芯不能覆盖" }).waitFor(), drag(4, 12)]);
  assert.equal(await page.locator(".star-grid [data-tile='4']").count(), 0);
  await Promise.all([page.locator("#notice").filter({ hasText: "已接通灯芯" }).waitFor(), drag(4, 5)]);
  assert.equal(await page.locator(".star-grid [data-tile='4']").count(), 3);
  assert.equal(await page.textContent(".star-rule:first-child strong"), "77%");
  await check("stars-inlay");
  await enter("$Delete", "$z");
  await loc("starCell:5").click({ button: "right" });
  await enter("starSet");
  const fitted = (await save()).lattice;
  const poses = L.cross();
  poses[4] = 80;
  assert.deepEqual(fitted.poses, poses);
  await enter("tab:5", "kitPick:" + slot, "kitWrite");
  assert.deepEqual((await save()).kits.plans[slot].poses, poses);
  await enter("tab:6", "starEmpty", "starSet", "starTrial", "tab:5", "kitPick:" + slot, "kitWhole:0");
  assert(await loc("kitEdit:confirm").isDisabled());
  await enter("kitWhole:1", "kitEdit:confirm", "kitApply", "tab:6");
  assert(await loc("starSet").isDisabled(), "A stale draft must not overwrite the restored loadout");
  assert.equal(await page.locator(".star-grid [data-tile='4']").count(), 3);
  await page.setViewportSize({ width: 960, height: 600 });
  await check("stars-compact");
  await cells(page);
  await enter("starHelp");
  await check("stars-manual");
  await page.reload();
  await ready();
  assert.deepEqual((await save()).lattice, fitted);
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter("$k", "yard", "practiceZone:2", "practiceMode:0", "practiceStart");
  await ready();
  await page.waitForSelector("#drillScore");
  await enter("$Tab", "$q");
  await page.waitForFunction(() => document.querySelector("#focusFoe").textContent.includes("霜痕"), null, {
    timeout: 15000,
  });
  await enter("$r");
  await page.waitForFunction(() => document.querySelector("#focusFoe").textContent.includes("雷痕"), null, {
    timeout: 15000,
  });
  await check("stars-reaction");
  await enter("$t");
  const log = await page.textContent(".aftermath");
  assert.match(log, /星痕引爆\s*1 次/);
  assert.match(log, /引爆伤害\s*[1-9]/);
  await check("stars-damage");
  await enter("home");
  await ready();
  const end = await save();
  assert.deepEqual(end.lattice, fitted);
  assert.equal(end.kills, base.kills);
  assert.deepEqual(errors, []);
  console.log("PASS starboard placement, payment, keyboard, drag, kits, replay, reaction timer and damage");
}
module.exports = { stars, cells };
