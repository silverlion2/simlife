"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");

async function casting({ page, ready, enter, press, save, errors, dir }) {
  const before = await save();
  const shot = async (tag) => {
    await page.screenshot({ path: path.join(dir, "cast-" + tag + ".png") });
    assert.deepEqual(errors, []);
    console.log("Captured", tag);
  };
  const score = (hits) =>
    page.waitForFunction((n) => {
      const rows = document.querySelectorAll("#drillScore dd");
      return rows[2] && parseInt(rows[2].textContent, 10) === n;
    }, hits);
  await enter("$k", "yard", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#drillScore");
  await score(0);
  await enter("$e", "$q", "$r");
  await score(9);
  assert.match(await page.locator("#drillScore dd").nth(5).textContent(), /3\s*\/\s*3/);
  await shot("combo");
  // A defensive cancel clears a held key and does not start its cooldown.
  await press("z");
  await ready();
  await score(0);
  await page.keyboard.down("e");
  await press("Shift");
  await page.keyboard.up("e");
  await page.waitForFunction(() => document.querySelector("#brace").classList.contains("spent"));
  assert.equal(await page.locator("#skill2 span").textContent(), "");
  await score(0);
  await page.keyboard.down("e");
  await page.waitForFunction(() =>
    document.querySelector("#skill2.gathering span")?.textContent.includes("%"),
  );
  await shot("meteor");
  await page.keyboard.up("e");
  await score(3);
  await press("z");
  await ready();
  await score(0);
  await page.click("#skill1");
  await score(3);
  await page.mouse.move(5, 5);
  await press("F2");
  await ready();
  await page.keyboard.down("r");
  await page.waitForFunction(() =>
    document.querySelector("#skill3.gathering span")?.textContent.includes("%"),
  );
  await shot("conduct");
  await page.keyboard.up("r");
  await score(6);
  await press("F3");
  await page.waitForSelector("#stillHud");
  await shot("motion");
  await press("Escape");
  await ready();
  const after = await save();
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(after.wins, before.wins);
  assert.deepEqual(errors, []);
  console.log("PASS keyboard rolls, hold/release, interrupted windup, mouse quick cast and camera");
}
module.exports = { casting };
