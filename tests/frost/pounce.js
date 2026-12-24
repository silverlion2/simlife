"use strict";
const assert = require("node:assert/strict");

async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  const speed = page.locator("#clashTutor button");
  const score = page.locator("#drillScore b");
  const details = page.locator("#drillScore dd");
  await enter("$k", "yard", "practiceMode:4", "practiceStart");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "true");
  await page.keyboard.down("Shift");
  try {
    await page.locator("#fervor.holding").waitFor();
    await page.waitForFunction(
      () => document.querySelector("#drillScore b")?.textContent.includes("接住 1 / 1"),
      null,
      { timeout: 240000 },
    );
    const values = await details.allTextContents();
    console.log("Wolf drill", values.join(" / "));
    assert.match(values[1], /持盾|架反/);
    assert.match(values[2], /盾面|盾缘/);
    assert.match(values[3], /^2\.\d\d 米$/);
    assert.match(values[4], /^\d+ \/ \d+$/);
    await capture("fang-yard");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").first().click();
  const caption = await page.locator("#reviewInfo").textContent();
  console.log("Wolf review", caption);
  assert.match(caption, /盾[面缘]拦狼|架反扑咬/);
  await capture("fang-review");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 1024, height: 720 });
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  assert.equal(await score.textContent(), "接住 0 / 0");
  await page.waitForFunction(
    () => document.querySelector("#drillScore b")?.textContent.includes("接住 0 / 1"),
    null,
    { timeout: 240000 },
  );
  const leak = await details.allTextContents();
  console.log("Bite", leak.join(" / "));
  assert.match(leak[1], /中招|被动格挡/);
  assert.match(leak[2], /骑士胸甲|弧肩|板甲手套|缨盔|狮扣腰带|北星坠|嵌石戒/);
  assert.match(leak[3], /^1\.\d\d 米$/);
  await capture("fang-wound");
  await enter("$F3");
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").first().click();
  assert.match(await page.locator("#reviewInfo").textContent(), /扑咬/);
  await capture("fang-wound-review");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  const after = await save();
  for (const k of ["equip", "wins", "zoom", "kills", "party"]) assert.deepEqual(after[k], before[k]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS wolf leaping, PC speed, intercept, receipts, F3 armour hit and held shield, Z and return",
  );
}
module.exports = { lesson };
