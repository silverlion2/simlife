"use strict";
const assert = require("node:assert/strict");
// Use the player's controls and the live HUD. Rebuilding the dummy
// must remove its damage and leave the equipped items untouched.
async function lesson({ page, ready, enter, save, check, errors }) {
  const before = await save();
  const meter = page.locator("#focusFoe .armor-meter");
  const values = () => meter.locator("strong").allTextContents();
  const score = () => page.locator("#drillScore dd").allTextContents();
  await enter("$k", "yard", "practiceMode:0");
  const stance = page.locator('[data-act="practiceProfile"]');
  assert.match(await stance.textContent(), /侧向/);
  await enter("practiceProfile");
  assert.match(await stance.textContent(), /正面/);
  await enter("practiceProfile");
  await check("armor-lineup");
  await enter("practiceStart");
  await ready();
  await enter("$Tab");
  await meter.waitFor({ state: "visible" });
  const zone = page.locator("#focusFoe .strike-band");
  await zone.waitFor({ state: "visible" });
  assert.equal(await zone.getAttribute("data-range"), "sweet");
  assert.match(await zone.textContent(), /发力区.+削韧 \+20%/);
  const clean = ["左肩 100", "胸扣 联锁", "右肩 100"];
  assert.deepEqual(await values(), clean);
  assert.equal((await score())[5], "100 · 锁 · 100");
  await enter("$j");
  await page.waitForFunction(
    () => document.querySelector("#drillScore dd:nth-of-type(6)")?.textContent !== "100 · 锁 · 100",
  );
  const partial = await values();
  assert.equal(partial[1], clean[1]);
  assert.equal(partial.filter((v) => v.includes("100")).length, 1);
  assert(!partial.some((v) => v.includes("缺口")));
  assert.equal((await score())[6], "1 / 1");
  await check("armor-first");
  await require("./review").inspect({ page, ready, check, enter, errors });
  await page.keyboard.down("j");
  try {
    await page.waitForFunction(
      () => {
        const chips = document
          .querySelector("#drillScore dd:nth-of-type(5)")
          ?.textContent.split(" / ")
          .map(Number);
        return chips?.[0] === 3 && chips[1] >= 2;
      },
      undefined,
      { timeout: 120000 },
    );
  } finally {
    await page.keyboard.up("j");
  }
  assert.deepEqual(await values(), ["左肩 缺口", "胸扣 缺口", "右肩 缺口"]);
  assert.equal((await score())[5], "破 · 破 · 破");
  await check("armor-open");
  await enter("$z");
  await ready();
  await enter("$Tab");
  await meter.waitFor({ state: "visible" });
  assert.deepEqual(await values(), clean);
  assert.equal((await score())[4], "0 / 0");
  await enter("$t", "home");
  await ready();
  assert.deepEqual((await save()).equip, before.equip);
  assert.deepEqual(errors, []);
  console.log("PASS solo armour, locked chest, exposed shoulders, precise strikes, reset and safe return");
}
module.exports = { lesson };
