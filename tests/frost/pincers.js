"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceZone:0", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#pact");
  const status = () =>
    page
      .locator("#pact")
      .evaluate((b) => [b.title, b.innerText, b.dataset.hits, b.dataset.casts, b.dataset.absorbed]);
  console.log("Crab ready", await status());
  await enter("$v");
  await ready();
  console.log("After command", await status(), errors.slice(0, 3));
  await page.waitForFunction(() => document.getElementById("pact").dataset.hits === "2", null, {
    timeout: 300000,
  });
  await enter("$F3");
  const marks = page.locator("#reviewMarks button.ally");
  await marks.first().waitFor();
  assert.equal(await marks.count(), 2);
  const labels = await marks.evaluateAll((nodes) => nodes.map((b) => b.title));
  console.log(labels);
  for (const d of ["左螯", "右螯"]) assert(labels.some((s) => s.includes(d) && s.includes("米")));
  await marks.first().click();
  await ready();
  await capture("clamp-yard");
  await enter("$c", "$l");
  await ready();
  await capture("clamp-left");
  await marks.last().click();
  await enter("$c");
  await ready();
  await capture("clamp-right");
  await enter("$Tab", "$Tab", "$Tab", "$Tab");
  await ready();
  assert.match(await page.locator("#stillTitle").textContent(), /锯足潮蟹/);
  await capture("clamp-pair");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  await enter("$k", "yard", "practiceZone:0", "practiceMode:4", "practiceStart");
  await ready();
  await enter("$z");
  await ready();
  await enter("$v");
  await ready();
  console.log("Duel", await status(), errors.slice(0, 3));
  await page.waitForFunction(() => Number(document.getElementById("pact").dataset.absorbed) > 0, null, {
    timeout: 360000,
  });
  await enter("$F3");
  const panel = page.locator('#reviewMarks button.ally[title*="抵消"]');
  await panel.first().waitFor();
  console.log(await panel.first().getAttribute("title"));
  await panel.first().click();
  assert.match(await page.locator("#reviewInfo").textContent(), /铁潮.*第 [1-9] 片.*抵消/);
  await ready();
  await capture("clamp-wall");
  await enter("$c", "$l");
  await ready();
  await capture("clamp-panel");
  await enter("$ArrowRight", "$ArrowRight");
  await ready();
  await capture("clamp-rebound");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  assert.equal((await save()).quarry.active, before.quarry.active);
  assert.deepEqual(errors, []);
  console.log("PASS independent claws, two marks, replay, nine panels, interception, keyboard return");
}
module.exports = { lesson };
