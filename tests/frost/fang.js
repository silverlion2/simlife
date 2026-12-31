"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceZone:0", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#pact");
  await enter("$v");
  await page.waitForFunction(() => document.getElementById("pact").dataset.hits === "1", null, {
    timeout: 300000,
  });
  // The follow-through at +106 ms has to be on the tape before pausing.
  // Wait for the in-game cooldown to advance, even on a slow renderer.
  const contact = await page.locator("#pact i").evaluate((el) => parseFloat(el.style.width));
  await page.waitForFunction(
    (first) => parseFloat(document.querySelector("#pact i").style.width) >= Math.min(100, first + 7),
    contact,
  );
  await enter("$F3");
  const marks = page.locator("#reviewMarks button.ally");
  await marks.first().waitFor();
  assert.equal(await marks.count(), 1);
  console.log(await marks.first().getAttribute("title"));
  await marks.first().click();
  await ready();
  const label = await page.locator("#reviewInfo").textContent();
  assert.match(label, /裂甲低扑.*[左右][上下]齿.*米/);
  assert(!label.includes("甲片脱落"));
  assert(Number(await page.locator("#reviewValue").textContent()) > 0);
  await capture("fang-touch");
  await enter("$c", "$l");
  await ready();
  await capture("fang-steel");
  const rail = page.locator("#reviewSeek");
  const first = Number(await rail.inputValue());
  const end = Number(await rail.getAttribute("max"));
  const box = await rail.boundingBox();
  async function seek(dt) {
    const n = first + dt;
    assert(n > 0 && n <= end, "requested pose must have been recorded");
    await page.mouse.click(box.x + 6 + ((box.width - 12) * n) / end, box.y + box.height * 0.5);
    const actual = Number(await rail.inputValue());
    assert(Math.abs(n - actual) < 54, "seek " + n + " got " + actual);
    await ready();
  }
  await seek(-94);
  await capture("fang-air");
  await enter("$Tab", "$Tab", "$Tab", "$Tab");
  await ready();
  assert.match(await page.locator("#stillTitle").textContent(), /荆角猎狼/);
  await capture("fang-reach");
  await seek(-331);
  await capture("fang-coil");
  await marks.first().click();
  await enter("$c", "$c");
  await ready();
  await capture("fang-reverse");
  await seek(106);
  await capture("fang-catch");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  assert.equal((await save()).quarry.active, before.quarry.active);
  assert.deepEqual(errors, []);
  console.log("PASS single bite, tooth and armour, windup, aerial reach, release and keyboard return");
}
module.exports = { lesson };
