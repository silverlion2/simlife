"use strict";
const assert = require("node:assert/strict");
const K = require("../../js/frost/kits"),
  A = require("../../js/frost/arsenal");
function prepare(g) {
  for (let i = 0; i < 3; i++) {
    A.refit(g, 0, [0, 3, 5][i], i, 2);
    A.refit(g, 9, i, i, 1);
    assert(K.save(g, i, ["赤钢剑盾", "松林弓手", "长戟先锋"][i]));
  }
}
async function lesson({ page, ready, enter, save, check, errors }) {
  const before = await save();
  await enter("$i", "tab:5");
  await check("arms-plans");
  assert.deepEqual(await page.locator(".kit-tabs kbd").allTextContents(), ["1", "2", "3"]);
  await enter("$Escape", "$k", "yard", "practiceMode:1", "practiceStart");
  await ready();
  const active = async (i) => {
    await page.waitForFunction((slot) => {
      const selected = document.querySelector('#fieldArms [data-arms="' + slot + '"]');
      return (
        selected?.getAttribute("aria-pressed") === "true" &&
        [...document.querySelectorAll("#fieldArms b")].every((n) => n.hidden)
      );
    }, i);
    const noOverlap = await page.evaluate(() => {
      const rect = (id) => document.getElementById(id).getBoundingClientRect();
      const bar = rect("fieldArms");
      return bar.left >= rect("skills").right && bar.right <= rect("nav").left && bar.bottom <= innerHeight;
    });
    assert(noOverlap, "rack cuts into another HUD control");
  };
  await active(2);
  await enter("$2");
  await active(1);
  await check("arms-bow");
  await page.setViewportSize({ width: 960, height: 600 });
  await ready();
  await page.locator('[data-arms="0"]').click();
  await active(0);
  await check("arms-sword");
  await enter("$Escape", "controls", "rebind:17", "$7");
  assert(await page.locator("#content").evaluate((n) => n.scrollHeight <= n.clientHeight + 1));
  await check("arms-layout");
  await enter("close", "$7");
  await active(2);
  await check("arms-pole");
  await enter("$t", "home");
  await ready();
  const after = await save();
  assert.deepEqual(after.kits, before.kits);
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(after.bag, before.bag);
  assert.deepEqual(after.wins, before.wins);
  assert.deepEqual(errors, []);
  console.log("PASS carried hand sets, custom bindings, pointer, desktop layout and item conservation");
}
module.exports = { prepare, lesson };
