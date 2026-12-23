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
}
module.exports = { lesson };
