"use strict";
const assert = require("node:assert/strict");
// A stock sword, default camera and the same visible click target as a
// fresh PC profile. A second scene should not retain the old collision.
async function lesson({ page, ready, enter, check, save, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:5", "practiceStart");
  await ready();
  const integrity = (n) =>
    page.waitForFunction(
      (n) => document.querySelector("#drillScore dd:nth-of-type(2)")?.textContent === n,
      n,
    );
  await integrity("100 / 100");
  assert.equal(await page.locator("#drillScore dt:nth-of-type(2)").textContent(), "货堆耐久");
  await check("crate-begin");
  await page.mouse.click(772, 438);
  await integrity("66 / 100");
  await check("crate-first");
  await page.mouse.click(767, 435);
  await integrity("32 / 100");
  await page.mouse.click(767, 435);
  await integrity("已破拆");
  await check("crate-fall");
  await enter("$z");
  await ready();
  await integrity("100 / 100");
  await enter("$t", "home");
  await ready();
  const after = await save();
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(after.delve, before.delve);
  assert.deepEqual(errors, []);
  console.log("PASS fresh PC, cargo targeting, three strikes, disassembly, new load and clean return");
  await enter("$i", "outfit:0", "tab:0", "form:3", "applyFit", "$Escape");
  await ready();
  const bow = await save();
  await enter("$k", "yard", "practiceMode:6");
  await check("bank-instruction");
  await enter("practiceRange");
  await ready();
  const bank = (n) =>
    page.waitForFunction(
      (n) => document.querySelector("#drillScore dd:nth-of-type(4)")?.textContent === String(n),
      n,
    );
  await bank(0);
  assert.deepEqual(await page.locator("#drillScore dt").allTextContents(), [
    "总伤害",
    "上次接触",
    "反弹次数",
    "反弹命中",
    "货堆耐久",
    "试射",
  ]);
  await check("bank-start");
  await page.mouse.click(751, 313);
  await bank(1);
  assert.equal(await page.locator("#drillScore dd:nth-of-type(5)").textContent(), "100 / 100");
  assert.equal(await page.locator("#drillScore dd:nth-of-type(3)").textContent(), "1");
  await check("bank-hit");
  await enter("$z");
  await ready();
  await bank(0);
  await enter("$t", "home");
  await ready();
  assert.deepEqual((await save()).equip, bow.equip);
  assert.deepEqual(errors, []);
  console.log("PASS longbow, practice guide, shot behind intact cover and PC reset");
}
module.exports = { lesson };
