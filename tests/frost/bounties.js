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
  const prices = () => page.locator("[data-hunt-price]").allTextContents();
  // Switch while the party keeps moving. Income can tick between two
  // clicks, but both currency names and the quoted costs must follow
  // the selected animal, even when the contract is still locked.
  for (const [route, mark, ore] of [
    [1, "熔心", "焰钢"],
    [2, "霜翎", "月砂"],
    [3, "螯甲", "潮珠"],
    [0, "棘牙", "松珀"],
  ]) {
    await enter("huntRoad:" + route);
    const cost = await prices();
    assert.equal(cost.length, 2);
    assert.match(cost[0], new RegExp("^" + mark + " [0-9.万]+ / 2$"));
    assert.match(cost[1], new RegExp("^" + ore + " [0-9.万]+ / 4$"));
  }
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
  const next = await prices();
  assert.equal(next[0], "棘牙 " + after.quarry.marks[0] + " / 8");
  assert.match(next[1], /^松珀 [0-9.万]+ \/ 11$/);
  assert.match(next[2], /^魂核 [0-9.万]+ \/ 1$/);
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
  // Test the live siege lock before attacking. A companion hit can
  // finish the last wave during the screenshot and open the recap.
  await enter("$p", "quarry", "huntMode:1");
  assert(await loc("huntEquip").isDisabled());
  await enter("$Escape", "$Escape");
  await page.waitForSelector("#wallWatch");
  await press("Tab");
  assert.equal(await page.getAttribute("#pact", "data-hits"), "0");
  // Attack to signal an assist, then give the wolf its own turn. A
  // high-level knight can otherwise kill every mark before it lands.
  // The companion decides when to act. No V command in this encounter.
  const waitFor = (ready) =>
    page
      .waitForFunction(
        (wantReady) => {
          const ability = document.getElementById("pact");
          if (Number(ability.dataset.hits) > 0) return "hit";
          if (document.querySelector('[data-act="wallReport"]')) return "recap";
          return !ability.disabled === wantReady ? "turn" : false;
        },
        ready,
        { timeout: 180000 },
      )
      .then(async (handle) => {
        const result = await handle.jsonValue();
        await handle.dispose();
        return result;
      });
  let signal = await waitFor(true);
  while (signal === "turn") {
    await page.keyboard.down("j");
    try {
      signal = await waitFor(false);
    } finally {
      await page.keyboard.up("j");
    }
    if (signal === "turn") signal = await waitFor(true);
  }
  const casts = Number(await page.getAttribute("#pact", "data-casts"));
  const strikes = Number(await page.getAttribute("#pact", "data-hits"));
  assert.equal(signal, "hit", "siege ended after " + casts + " attempts without an assist");
  assert(casts > 0 && strikes > 0);
  console.log("Siege companion", casts, "automatic commands and", strikes, "hits");
  await check("hunt-assist");
  await press("t");
  await page.locator('[data-act="home"]:visible, [data-act="wallReport"]:visible').first().waitFor();
  if (await loc("wallReport").isVisible()) {
    await enter("wallReport");
    await loc("wallGo").waitFor();
    await press("Escape");
  } else {
    await enter("home");
  }
  await ready();
  assert.equal((await save()).quarry.active, 0);
  assert.deepEqual(errors, []);
  console.log("PASS PC signed contract, rehearsal, combat, promotion, payment and persistent companion");
}
module.exports = { hunters };
