"use strict";
// Exercise the full path from a live side battle to an equipped companion.
// Nothing writes a mark or simulates a key through an in-game shortcut.
const assert = require("node:assert/strict");
async function hunters({ page, ready, enter, save, errors, check, loc, press }) {
  await page.setViewportSize({ width: 1366, height: 768 });
  const before = await save();
  assert.equal(before.quarry.active, -1);
  await enter("$p");
  if (before.paused) await enter("pauseParty");
  await enter("quarry", "huntRoad:0", "huntLevel:3", "huntShow:11");
  assert(await loc("huntSign").isDisabled());
  await check("hunt-test");
  await page.setViewportSize({ width: 960, height: 600 });
  const fits = () => page.locator("#content").evaluate((n) => n.scrollHeight - n.clientHeight);
  await enter("huntPause");
  assert.equal(await loc("huntPause").textContent(), "播放");
  await page.locator("#huntScrub").fill("803");
  await check("hunt-preview");
  assert((await fits()) < 2);
  await enter("huntMode:1");
  assert(await loc("huntQuote:0").isDisabled());
  await check("hunt-wild");
  assert((await fits()) < 2);
  await enter("huntMode:0", "huntLevel:1", "huntSign");
  assert.equal((await save()).quarry.tier[0], 1);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForFunction(() => {
    const c = document.querySelector("#partyStage");
    return Number(c?.dataset.hunt) === 1 && Number(c.dataset.progress) > 0.25;
  });
  await check("hunt-live");
  await enter("quarry", "huntLevel:2");
  await page.waitForSelector('[data-act="huntSign"]:enabled');
  await check("hunt-signed");
  await enter("huntStop", "party", "report", "logTab:0");
  assert.match(await page.textContent("#supplyReport"), /棘牙 \+\d/);
  await check("hunt-ledger");
  await enter("$Escape", "quarry", "huntMode:1", "huntQuote:0", "huntCancel", "huntQuote:0");
  const bank = await save();
  assert.equal(bank.quarry.tier[0], 0);
  assert(bank.quarry.marks[0] >= 2);
  await check("hunt-confirm");
  await enter("huntTrain:0");
  const after = await save();
  assert.equal(after.quarry.rank[0], 1);
  assert.equal(after.quarry.marks[0], bank.quarry.marks[0] - 2);
  assert.equal(after.quarry.active, 0);
  assert.equal(await loc("huntTrain:0").count(), 0);
  await check("hunt-friend");
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("huntAuto");
  assert.equal((await save()).quarry.auto, false);
  await check("hunt-tamed");
  assert((await fits()) < 2);
  await enter("huntAuto");
  await enter("huntEquip");
  assert.equal((await save()).quarry.active, -1);
  await enter("huntEquip");
  await page.reload();
  await ready();
  assert.deepEqual((await save()).quarry, after.quarry);
  await check("hunt-town");
  await enter("$k", "yard", "practiceZone:0", "practiceMode:0", "practiceStart");
  await ready();
  await page.waitForSelector("#pact");
  assert.equal(await page.textContent("#pact kbd"), "V");
  assert.equal(await page.getAttribute("#pact", "data-casts"), "0");
  await check("hunt-yard");
  // The wolf can miss its first committed leap after a kill. Leave
  // time for another command and cooldown under software rendering.
  const hit = () =>
    page.waitForFunction(() => Number(document.getElementById("pact").dataset.hits) > 0, null, {
      timeout: 300000,
    });
  await press("v");
  await hit();
  await check("hunt-claw");
  assert.equal(await page.getAttribute("#pact", "data-casts"), "1");
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter("$F2");
  await ready();
  await enter("$F3");
  await page.waitForSelector("#stillHud");
  await enter("$Tab", "$Tab", "$l");
  assert.match(await page.textContent("#stillTitle"), /荆角猎狼/);
  await check("hunt-still");
  await enter("$Escape", "$F2");
  await ready();
  await enter("$t", "home");
  await ready();
  assert(!(await page.isVisible("#pact")));
  await enter("$F4", "wallGo");
  await ready();
  // Continuous weapon contacts avoid a full lightning wipe before the
  // companion's wind-up when this character rolls three critical strikes.
  await press("Tab");
  await page.keyboard.down("j");
  await hit();
  await page.keyboard.up("j");
  await check("hunt-assist");
  await enter("$p", "quarry", "huntMode:1");
  assert(await loc("huntEquip").isDisabled());
  await enter("$Escape", "$Escape", "$t", "home");
  await ready();
  assert.equal((await save()).quarry.active, 0);
  assert.deepEqual(errors, []);
  console.log("PASS PC signed contract, rehearsal, combat, promotion, payment and persistent companion");
}
module.exports = { hunters };
