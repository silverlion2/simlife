"use strict";
const assert = require("node:assert/strict");

async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  const speed = page.locator("#clashTutor button");
  const score = page.locator("#drillScore b");
  const details = page.locator("#drillScore dd");
  await enter("$k", "yard", "practiceZone:1", "practiceMode:4", "practiceStart");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "true");
  await page.waitForFunction(
    () =>
      document.querySelector("#drillScore b")?.textContent.includes("避开 0 / 1") &&
      /[1-9]\d* 厘米/.test(document.querySelector("#drillScore dd:last-child")?.textContent),
    null,
    { timeout: 240000 },
  );
  const values = await details.allTextContents();
  console.log("Shock drill", values.join(" / "));
  assert.match(values[1], /震波命中|被动格挡/);
  assert.match(values[2], /^[1-4]\.\d\d 米$/);
  assert.equal(values[3], "石砖");
  assert.equal(values[4], "通用底");
  assert.match(values[5], /^\d+ 厘米 \/ [1-9]\d*$/);
  await capture("press-hit");
  await enter("$F3");
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").first().click();
  const caption = await page.locator("#reviewInfo").textContent();
  console.log("Shock review", caption);
  assert.match(caption, /足底震波/);
  assert.match(caption, /尖头靴.*通用底 · 皮革/);
  await capture("press-review");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 1024, height: 720 });
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  assert.equal(await score.textContent(), "避开 0 / 0");
  // Hold forward through the next wind-up. There must be a usable
  // safe strip all the way around the moving, solid press.
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      () => document.querySelector("#clashTutor span")?.textContent.includes("内圈安全"),
      null,
      { timeout: 300000 },
    );
    const shelf = await page.locator("#clashTutor span").textContent();
    console.log("Clearance", shelf);
    await capture("press-shelf");
    await page.waitForFunction(
      () => document.querySelector("#drillScore b")?.textContent.includes("避开 1 / 1"),
      null,
      { timeout: 300000 },
    );
    const refuge = await details.allTextContents();
    console.log("Refuge", refuge.join(" / "));
    assert.equal(refuge[1], "进入内圈");
    assert.equal(refuge[2], "0.89 米");
    assert.equal(refuge[5], "0 厘米 / 0");
    await capture("press-clear");
  } finally {
    await page.keyboard.up("w");
  }
  await enter("$t", "home");
  await ready();
  const after = await save();
  for (const k of ["equip", "wins", "zoom", "kills", "party"]) assert.deepEqual(after[k], before[k]);
  assert.deepEqual(errors, []);
  console.log("PASS forging press, boot and floor readout, F3 shock contact, tempo, Z and return");
}
module.exports = { lesson };
