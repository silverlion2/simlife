"use strict";
// The coastal stockpile comes from a played campaign. Only desktop inputs
// sign voyages, cancel a settlement, fight the boss and collect the return.
const assert = require("node:assert/strict");
const V = require("../../js/frost/convoy");
async function rescue({ page, ready, enter, press, save, errors, check, loc }) {
  const before = await save();
  if (!before.paused) await enter("$p", "pauseParty", "$Escape");
  const frozen = await save();
  assert.equal(frozen.paused, true);
  await enter("$F7", "coPort:0", "coMode:2", "coReview");
  await check("trade-contract");
  await enter("$Escape", "coReview", "coOK");
  const signed = await save();
  const leg = signed.civic.convoy.legs[0],
    id = leg.id;
  assert.equal(V.phase(leg), 1);
  assert.notDeepEqual(signed.civic.goods, frozen.civic.goods);
  await enter("coRank:1", "coRank:1");
  await check("trade-distress");
  assert.match(await page.textContent(".co-distress"), /三孔传奇/);
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("coLoss");
  await check("trade-claim");
  await enter("coBack");
  assert.deepEqual((await save()).civic.convoy, signed.civic.convoy);
  const size = await page.locator(".co-scroll").evaluate((e) => [e.scrollHeight, e.clientHeight]);
  assert(size[0] <= size[1] + 1, "Grade selection scrolls " + size);
  await page.setViewportSize({ width: 1280, height: 800 });
  // Leaving the deck without winning must not return a duplicate cargo.
  await enter("coRescue");
  await ready();
  assert.match(await page.textContent("#place"), /断潮海眼/);
  await enter("$Tab", "$y", "role:4", "water:2", "replay:2");
  await check("wreck-bestiary");
  await enter("role:1", "replay:0", "$Escape", "$t", "home");
  await ready();
  assert.deepEqual((await save()).civic.convoy, signed.civic.convoy);
  await enter("$F7");
  assert(!(await loc("coRescue").isDisabled()));
  await enter("coRescue");
  await ready();
  await check("wreck-fight");
  await press("r");
  await page.keyboard.down("j");
  const report = loc("coReport");
  let met = false;
  for (let i = 0; i < 141 && !(await report.count()); i++) {
    if (!met && (await page.isVisible("#bossMeter"))) {
      met = true;
      await check("wreck-bell");
    }
    await press(["q", "e", "r", "x", "l"][i % 5]);
    await page.waitForTimeout(187);
  }
  await page.keyboard.up("j");
  await report.waitFor();
  await check("wreck-victory");
  assert(met);
  assert.match(await page.textContent(".co-prize"), /武器|头盔|披风/);
  const cleared = await save(),
    returning = cleared.civic.convoy.legs[0];
  assert.equal(returning.id, id);
  assert.equal(V.phase(returning), 2);
  assert(returning.saved >= 0 && returning.saved <= 3);
  assert.deepEqual(cleared.wins, before.wins);
  await enter("coReport");
  await ready();
  await check("trade-returning");
  assert.equal(await loc("coRescue").count(), 0);
  await page.reload();
  await ready();
  assert.deepEqual((await save()).civic.convoy, cleared.civic.convoy);
  await enter("$F7", "coPort:1", "coMode:2", "coReview", "coOK", "coLoss", "coOK");
  const other = await save();
  assert.equal(other.civic.convoy.loss[1], 1);
  assert.equal(other.civic.convoy.legs[1], null);
  assert.deepEqual(other.civic.convoy.legs[0], returning);
  await enter("coTab:2");
  await check("trade-settled");
  await enter("$Escape", "$p", "pauseParty", "$Escape");
  assert.equal((await save()).paused, false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS charter, distress, creature replay, salvage combat, settlement, independent voyages and restore",
  );
}
module.exports = { rescue };
