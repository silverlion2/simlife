"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  const toggle = page.locator("#clashTutor button");
  const results = page.locator("#drillScore dd");
  await enter("$k", "yard", "practiceZone:2", "practiceMode:4", "practiceStart");
  await ready();
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  // The owl circles before committing. A shield raised on entry
  // keeps its old bearing and can let the low feather pass the rim.
  await page.waitForFunction(
    () => document.querySelector("#clashTutor span")?.textContent.includes("横移到两羽之间"),
    null,
    { timeout: 240000 },
  );
  await page.keyboard.down("Shift");
  try {
    await page.waitForFunction(
      () => /截羽|反击/.test(document.querySelectorAll("#drillScore dd")[2]?.textContent),
      null,
      { timeout: 300000 },
    );
    const stats = await results.allTextContents();
    console.log("Owl drill", stats.join(" / "));
    assert.match(stats[2], /盾面截羽|盾缘截羽|反击/);
    assert.match(stats[4], /^0\.\d\d 米$/);
    await capture("owl-catch");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").first().click();
  const caption = await page.locator("#reviewInfo").textContent();
  console.log("Owl review", caption);
  assert.match(caption, /截羽|架反冰羽/);
  assert.match(caption, /中羽/);
  await capture("owl-review");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 1024, height: 720 });
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  await page.waitForFunction(
    () => document.querySelectorAll("#drillScore dd")[2]?.textContent === "中招",
    null,
    { timeout: 240000 },
  );
  const wound = await results.allTextContents();
  assert.match(wound[5], /^[1-9]\d* \/ 0$/);
  await capture("owl-hit");
  await enter("$F3");
  await page.locator("#reviewMarks button").first().click();
  const hit = await page.locator("#reviewInfo").textContent();
  assert.match(hit, /冰羽命中.*中羽/);
  await capture("owl-wound");
  console.log("Owl wound", hit);
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  const after = await save();
  for (const key of ["equip", "wins", "zoom", "kills", "party"]) assert.deepEqual(after[key], before[key]);
  assert.deepEqual(errors, []);
  console.log("PASS PC quill heights, guard, low hit, F3, slow drill, Z and return to town");
}
module.exports = { lesson };
