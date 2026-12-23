"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, check, save, loc }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:8");
  await check("volley-picker");
  await enter("practiceStart");
  await ready();
  const wait = (text) =>
    page.waitForFunction((s) => document.querySelector("#clashTutor>span")?.textContent.includes(s), text, {
      timeout: 60000,
    });
  const tally = (index, text) =>
    page.waitForFunction(
      ([i, t]) => document.querySelectorAll("#drillScore dd")[i]?.textContent === t,
      [index, text],
      { timeout: 60000 },
    );
  await wait("Shift 架反");
  await enter("$Shift");
  await tally(0, "1 / 0");
  await wait("疾步");
  await wait("按 空格");
  await enter("$Space");
  await tally(0, "1 / 1");
  await tally(2, "0 / 0");
  await wait("离开红圈");
  await page.keyboard.down("s");
  try {
    await wait("已移出落点");
  } finally {
    await page.keyboard.up("s");
  }
  await tally(1, "1");
  await wait("三项达成");
  assert.equal(await page.locator("#drillScore b").first().textContent(), "达成 3 / 3");
  await check("volley-safe");
  assert.equal(await page.locator("#drillScore dd").nth(2).textContent(), "0 / 0");
  assert.equal(await loc("duelTempo").getAttribute("aria-pressed"), "true");
  await enter("duelTempo");
  await page.waitForFunction(
    () => document.querySelector("#clashTutor button").getAttribute("aria-pressed") === "false",
  );
  await enter("$z");
  await ready();
  await tally(0, "0 / 0");
  await enter("$t", "home");
  await ready();
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$k", "yard", "practiceMode:8");
  await check("volley-small");
  const after = await save();
  assert.deepEqual(after.wins, before.wins);
  assert.equal(after.stock[3], before.stock[3]);
  assert.equal(after.kills, before.kills);
  assert(after.laps >= before.laps);
  console.log("Deflected a shot, dodged into a crossfire, left the lob target and returned safely.");
}
module.exports = { lesson };
