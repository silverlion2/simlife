"use strict";
// Run with real mouse, keyboard, WebGL, HUD and the portable asset sheet.
// Both weapons must work on the very same item with all its fittings intact.
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
async function marksman({ page, ready, enter, press, save, check }) {
  const initial = await save();
  for (const [id, dye, type, attack, art] of [
    [3, 5, "长弓", "连矢", "穿云"],
    [4, 6, "星杖", "星火", "星涡"],
  ]) {
    const tag = id === 3 ? "bow" : "staff";
    const original = (await save()).equip[0];
    await enter("$i", "tab:0", "outfit:0", "form:" + id, "finish:" + dye);
    const expected = A.styled(original, id, dye);
    assert.match(await page.textContent(".locker .gear-heading"), new RegExp(type));
    const drawing = Number(await page.getAttribute("[data-act='outfit:0'] [data-fitting]", "data-fitting"));
    assert.equal(drawing, A.portrait(expected, initial.tide));
    await check(tag + "-detail");
    await enter("testCut");
    await ready();
    assert.deepEqual((await save()).equip[0], original);
    await enter("applyFit", "$Escape");
    assert.deepEqual((await save()).equip[0].imprint, expected.imprint);
    await page.waitForFunction(
      (n) => document.querySelector("#skill0 [data-fitting]")?.dataset.fitting === String(n),
      drawing,
    );
    assert((await page.getAttribute("#skill0", "aria-label")).includes(attack));
    await enter("$k", "skillTab:0");
    assert.match(await page.textContent(".study-intro"), new RegExp(attack));
    assert.match(await page.textContent(".study-path"), /散射/);
    await check(tag + "-skills");
    await enter("yard", "practiceZone:0", "practiceMode:1", "practiceStart");
    await ready();
    await page.waitForSelector("#drillScore");
    assert.equal(await page.textContent("#wind b"), art);
    const strike = () =>
      page.waitForFunction(() => Number(document.querySelector("#drillScore dd").textContent) > 0);
    await press("j");
    await strike();
    await press("z");
    await ready();
    await page.waitForFunction(() => Number(document.querySelector("#drillScore dd").textContent) === 0);
    await page.keyboard.down("l");
    await page.waitForFunction(() => document.querySelector("#fervor b").textContent.startsWith("战意 65"));
    await page.keyboard.up("l");
    await strike();
    await check(tag + "-attack");
    await enter("$t", "home");
    await ready();
    assert.equal((await save()).kills, initial.kills);
  }
  await page.reload();
  await ready();
  assert.equal(A.profile((await save()).equip[0]).skin, 4);
  assert.match(await page.getAttribute("#skill0", "aria-label"), /星火/);
  console.log("PASS ranged portraits, try-on, arrow and star attacks, charge, HUD and saved loadout");
}
module.exports = { marksman };
