"use strict";
const assert = require("node:assert/strict");

async function lesson({ page, ready, enter, save, check, capture, errors }) {
  const before = await save();
  const cue = page.locator("#clashTutor span");
  const speed = page.locator("#clashTutor button");
  const lines = page.locator("#drillScore dd[data-ward]");
  const status = page.locator("#drillScore b");
  await enter("$k", "yard", "practiceMode:2");
  await check("relay-yard");
  await enter("practiceRelay");
  await ready();
  assert.equal(await lines.count(), 6);
  assert.match(await page.locator("#place small").textContent(), /荆藤斧卫/);
  assert.equal(await speed.getAttribute("aria-pressed"), "true");
  await enter("$z");
  await ready();
  await page.keyboard.down("Shift");
  try {
    await page.locator("#fervor.holding").waitFor();
    await page.locator("#drillScore dd[data-ward=stop]").first().waitFor({ timeout: 240000 });
    assert.match(await lines.first().textContent(), /平架|架反/);
  } finally {
    await page.keyboard.up("Shift");
  }
  await capture("relay-sweep");
  await page.waitForFunction(
    () => document.querySelector("#place small")?.textContent.includes("炉渣重卫"),
    null,
    { timeout: 240000 },
  );
  await enter("duelTempo");
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#drillScore dd[data-ward=stop], #drillScore dd[data-ward=miss]").length ===
      6,
    null,
    { timeout: 420000 },
  );
  const answers = await lines.allTextContents();
  console.log("Receipts", answers.join(" / "));
  assert.match(await status.textContent(), /守住 1 \/ 6/);
  assert.match(await cue.textContent(), /轮战结束/);
  assert.match(answers[5], /中招|被动格挡/);
  await enter("wardRead:0");
  const receipt = page.locator("#wardReceipt");
  assert.match(await receipt.textContent(), /耗力|精准迎击/);
  await capture("relay-score");
  await enter("wardRead:1");
  assert.match(await receipt.textContent(), /劈斩/);
  await capture("relay-wound");
  await enter("$F3");
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").last().click();
  const caption = await page.locator("#reviewInfo").textContent();
  assert.match(caption, /受击/);
  assert.match(caption, /骑士胸甲|弧肩|板甲手套|缨盔|狮扣腰带|北星坠|嵌石戒/);
  console.log("Marked", caption);
  await capture("relay-review");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 1024, height: 720 });
  await enter("$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  assert.match(await status.textContent(), /守住 0 \/ 6/);
  assert(await receipt.isHidden());
  await enter("duelTempo");
  await capture("relay-restart");
  assert(
    await page
      .locator("#drillScore")
      .evaluate((el) => el.getBoundingClientRect().bottom < innerHeight && el.scrollWidth <= el.clientWidth),
  );
  await enter("$t", "home");
  await ready();
  const after = await save();
  for (const k of ["equip", "wins", "zoom", "discipline", "party"]) assert.deepEqual(after[k], before[k]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS PC six-strike defence, open yard, keyboard hold, receipts, speed, F3 review, reset, return and equipment",
  );
}
module.exports = { lesson };
