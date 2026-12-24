"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceZone:0", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#pact");
  assert.equal(await page.locator("#pact").getAttribute("data-hits"), "0");
  await enter("$v");
  await page.waitForFunction(() => document.getElementById("pact").dataset.hits === "9", null, {
    timeout: 360000,
  });
  await capture("kiln-yard");
  await enter("$F3");
  const buttons = page.locator("#reviewMarks button.ally");
  await buttons.first().waitFor();
  const marks = await buttons.evaluateAll((nodes) => nodes.map((b) => b.title));
  assert.equal(marks.length, 9, marks.join(" / "));
  for (let i = 1; i <= 3; i++) {
    const hits = marks.filter((s) => s.includes("第 " + i + " 波"));
    assert.equal(hits.length, 3);
    assert(hits.every((s) => s.includes("炉炮") && s.includes("米")));
  }
  console.log(marks);
  await buttons.nth(1).click();
  await capture("kiln-ring");
  await buttons.first().click();
  const input = page.locator("#reviewSeek");
  const first = Number(await input.inputValue());
  const end = Number(await input.getAttribute("max"));
  const box = await input.boundingBox();
  async function at(dt) {
    const n = first + dt;
    await page.mouse.click(box.x + 6 + ((box.width - 12) * n) / end, box.y + box.height * 0.5);
    const t = Number(await input.inputValue());
    assert(Math.abs(n - t) < 49, "requested " + n + " got " + t);
    console.log("from impact", t - first);
  }
  await at(-204);
  await capture("kiln-flight");
  await at(-403);
  await enter("$Tab", "$Tab", "$Tab", "$Tab", "$l");
  await ready();
  assert.match(await page.locator("#stillTitle").textContent(), /铜腹熔蛛/);
  await capture("kiln-launch");
  await at(-534);
  await capture("kiln-load");
  await buttons.nth(5).click();
  await enter("$c");
  await ready();
  await capture("kiln-hem");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  assert.equal((await save()).quarry.active, before.quarry.active);
  assert.deepEqual(errors, []);
  console.log("PASS mortar aim, 3 fronts, 9 labels, posed muzzle, replay and return");
}
module.exports = { lesson };
