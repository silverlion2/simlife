"use strict";
const assert = require("node:assert/strict");
const T = require("../../js/frost/traction");
async function lesson({ page, ready, enter, save, check, loc, errors }) {
  const before = await save(),
    base = before.equip[3];
  const has = async (id) => assert.equal((await save()).equip[3].imprint?.sole, id);
  const read = () => page.locator(".boot-bench .balance-readout").textContent();
  const fit = async () => {
    const ok = await page.evaluate(() => {
      const get = (s) => document.querySelector(s).getBoundingClientRect();
      const c = get("#content"),
        ok = get(".boot-bench .primary"),
        flip = get(".boot-bench .bench-bar");
      return ok.bottom <= c.bottom + 1 && ok.right <= c.right + 1 && flip.top >= c.top - 1;
    });
    assert(ok, "shoe quote or preview controls cropped");
  };
  const image = () => page.locator("#mannequin").evaluate((n) => n.toDataURL().length);
  await enter("$i", "tab:3", "recipe:4", "footing:1", "sole:1");
  await ready();
  const pattern = () => page.locator("#proofPrint").evaluate((n) => n.toDataURL());
  const first = await pattern();
  assert(first.length > 800);
  await enter("testSole");
  await check("sole-ice");
  await fit();
  assert.match(await read(), /冰牙钉/);
  assert.deepEqual((await save()).equip[3], base);
  const ice = await image();
  await enter("flipSole");
  await ready();
  assert.notEqual(await image(), ice);
  await check("sole-studs");
  await enter("footing:2", "sole:2");
  await ready();
  assert.notEqual(first, await pattern());
  await enter("testSole");
  await check("sole-braid");
  await enter("decline");
  assert.deepEqual((await save()).equip[3], base);
  await enter("sole:3", "temper");
  await has(3);
  const paid = await save();
  assert.equal(paid.stock[3], before.stock[3] - T.cost[3]);
  assert(await loc("temper").isDisabled());
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("flipSole", "sole:4");
  await ready();
  await check("sole-spring");
  await fit();
  await has(3);
  await enter("footing:1", "sole:1", "temper", "$Escape");
  await has(1);
  assert.equal((await save()).stock[3], paid.stock[3]);
  await page.reload();
  await ready();
  await enter("$i", "tab:2");
  assert.match(await page.locator(".traits-body").textContent(), /冰牙钉/);
  await enter("$Escape", "$k", "yard", "practiceZone:2", "practiceMode:0", "practiceStart");
  await ready();
  await page.waitForFunction(() => document.querySelector("#skill4 b").textContent === "冰面");
  await page.locator("#skill4").hover();
  await page.waitForFunction(() => document.querySelector("#tip").textContent.includes("-44%"));
  await check("sole-court");
  await enter("$i", "tab:3", "recipe:4", "sole:2");
  assert(await loc("temper").isDisabled());
  await enter("outfit:0");
  assert.equal(await page.locator(".boot-bench").count(), 0);
  await enter("$Escape", "$t", "home");
  await ready();
  await has(1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS PC sole quotes, five attachments, ground preview, turnover, cold load, actual ice and field locks",
  );
}
module.exports = { lesson };
