"use strict";
// Play the generated file, including the approach from either map,
// in-world shortcuts, victory, optional spending and a cold restoration.
const assert = require("node:assert/strict");
const W = require("../../js/frost/bastion");
async function gates({ page, ready, enter, save, errors, check, loc, press }) {
  await page.setViewportSize({ width: 1366, height: 768 });
  const before = await save();
  assert.deepEqual(before.bastion, W.initial());
  await enter("$t", "bastion", "wallRank:4");
  assert(await loc("wallGo").isDisabled());
  await enter("wallRank:1", "wallSlot:0", "wallType:3");
  assert(await loc("wallEquip").isEnabled());
  await check("wall-bell");
  await enter("wallBack");
  assert.deepEqual((await save()).bastion, before.bastion);
  await enter("$F4", "$n", "bastion", "wallSlot:1", "wallType:0", "wallEquip");
  assert.equal((await save()).bastion.kinds[1], 0);
  await enter("wallType:1", "wallEquip", "wallSlot:2", "examine", "detail:1", "spin:1");
  await check("wall-cannon");
  await enter("$Escape", "wallBack", "$F4");
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$F4");
  await check("wall-windowed");
  const fits = () => page.locator("#content").evaluate((n) => n.scrollHeight - n.clientHeight);
  assert((await fits()) < 2);
  await enter("wallSlot:2");
  await check("wall-workshop");
  assert((await fits()) < 2);
  await enter("wallBack");
  await page.setViewportSize({ width: 1366, height: 768 });
  await check("wall-front");
  await enter("wallGo");
  await ready();
  const bell = loc("rally");
  await bell.waitFor();
  await page.mouse.move(680, 286);
  await press("r");
  await check("wall-gates");
  const report = loc("wallReport");
  let rang = false;
  await page.keyboard.down("j");
  for (let i = 0; i < 88 && !(await report.count()); i++) {
    if (!rang && (await bell.isEnabled())) {
      await press("F4");
      rang = true;
    }
    await press(["r", "e", "x", "q"][i % 4]);
    await page.waitForTimeout(286);
  }
  await page.keyboard.up("j");
  await report.waitFor();
  await check("wall-clear");
  const earned = await save();
  assert(rang);
  assert.equal(earned.bastion.wins[0], 1);
  assert(earned.bastion.shells >= 3);
  assert.deepEqual(earned.wins, before.wins);
  assert(earned.bastion.best[0] > 0);
  await enter("wallReport", "wallSlot:0", "wallUpgrade", "wallSlot:1");
  assert.equal(await loc("wallBuild").count(), 0);
  await enter("wallSlot:0", "wallUpgrade");
  await check("wall-price");
  await enter("wallBuild");
  const final = await save();
  assert.equal(final.bastion.shells, earned.bastion.shells - 1);
  assert.deepEqual(final.bastion.tiers, [2, 1, 1]);
  await enter("wallBack", "wallRank:2");
  assert(await loc("wallGo").isEnabled());
  await page.reload();
  await ready();
  assert.deepEqual((await save()).bastion, final.bastion);
  await enter("$F4");
  assert.match(await page.textContent(".wall-paint"), /第 2 阶/);
  await check("wall-next");
  await enter("$F4");
  assert.deepEqual(errors, []);
  console.log("PASS PC gate defense, fitting, 3D combat, repair signal, payout, construction and restore");
}
module.exports = { gates };
