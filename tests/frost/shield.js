"use strict";
const assert = require("node:assert/strict");
// Use the real first-day sword and a held PC input. A blocked attack
// changes the shield meter, not the target's health or the damage score.
async function lesson({ page, ready, enter, check, save, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:7");
  await check("shield-selector");
  const text = page.locator(".yard-grid .drill-boss");
  assert((await text.textContent()).includes("藤木圆盾"));
  assert((await text.textContent()).includes("首击削盾"));
  const cells = page.locator("#drillScore dd");
  await enter("practiceStart");
  await ready();
  assert.equal(await cells.nth(1).textContent(), "89 / 89");
  await enter("$j");
  await page.waitForFunction(() => document.querySelectorAll("#drillScore dd")[2]?.textContent === "1 / 0");
  assert.equal(await cells.nth(0).textContent(), "0");
  assert.equal(await cells.nth(1).textContent(), "52 / 89");
  await check("shield-stop");
  await page.keyboard.down("j");
  try {
    await page.waitForFunction(() =>
      document.querySelectorAll("#drillScore dd")[3]?.textContent.startsWith("1 /"),
    );
  } finally {
    await page.keyboard.up("j");
  }
  assert.equal(await cells.nth(1).textContent(), "0 / 89");
  await check("shield-break");
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$z");
  await ready();
  assert.equal(await cells.nth(1).textContent(), "89 / 89");
  assert.equal(await cells.nth(3).textContent(), "0 / 0");
  await enter("$t", "home");
  await ready();
  await enter("$k", "yard", "practiceMode:7");
  await check("shield-small");
  const after = await save();
  assert.deepEqual(after.wins, before.wins);
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(errors, []);
  console.log("PASS shield interception, wear, break, reset and reward isolation");
}
module.exports = { lesson };
