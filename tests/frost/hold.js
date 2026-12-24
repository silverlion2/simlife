"use strict";
const assert = require("node:assert/strict");

async function lesson({ page, ready, enter, save, check, capture, errors }) {
  const before = await save();
  const button = page.locator("#brace");
  const cells = page.locator("#drillScore dd");
  const last = () => cells.nth(2).textContent();
  await enter("$i", "tab:0", "outfit:9", "form:1");
  assert.match(await page.locator(".alter p").textContent(), /137°/);
  await enter("form:2");
  assert.match(await page.locator(".alter p").textContent(), /125°/);
  await check("brace-tower");
  await enter("resetFit", "tab:2");
  assert.match(await page.locator(".traits-body").textContent(), /持盾臂力/);
  await enter("$Escape", "$k", "yard", "practiceMode:2");
  assert.match(await page.locator(".drill-boss").textContent(), /臂力 72/);
  await enter("practiceStart");
  await ready();
  await enter("$z");
  await page.keyboard.down("Shift");
  try {
    await page.waitForFunction(() =>
      document.querySelector("#fervor.holding b")?.textContent.includes("臂力"),
    );
    await page.waitForFunction(
      () => document.querySelectorAll("#drillScore dd")[1]?.textContent.startsWith("1 /"),
      null,
      { timeout: 220000 },
    );
    await page.waitForFunction(
      () => parseFloat(document.querySelectorAll("#drillScore dd")[2]?.textContent) > 4,
    );
    await capture("brace-block");
    assert.match(await last(), /厘米/);
    await page.waitForFunction(
      () => document.querySelectorAll("#drillScore dd")[1]?.textContent.endsWith("/ 1"),
      null,
      { timeout: 220000 },
    );
    await page.waitForFunction(() => document.querySelector("#fervor:not(.holding)"));
  } finally {
    await page.keyboard.up("Shift");
  }
  await enter("$F3");
  await page.locator("#reviewBar").waitFor();
  const tags = page.locator("#reviewMarks button.guard");
  const breakdown = await page
    .locator("#reviewMarks button")
    .evaluateAll((marks) => marks.map((m) => m.title));
  assert(
    breakdown.some((x) => /持盾|平架|高架|力竭|截弹/.test(x)),
    JSON.stringify(breakdown),
  );
  console.log(breakdown);
  await tags.last().click();
  assert.match(await page.locator("#reviewInfo").textContent(), /臂力/);
  await page.locator("#reviewTravel").waitFor();
  await enter("$ArrowRight");
  await check("brace-replay");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$z");
  await ready();
  assert.equal(await cells.nth(1).textContent(), "0 / 0");
  const pt = await button.boundingBox();
  await page.mouse.move(pt.x + pt.width / 2, pt.y + pt.height / 2);
  await page.mouse.down();
  try {
    await page.locator("#fervor.holding").waitFor();
    await capture("brace-small");
    await page.mouse.move(42, 82);
  } finally {
    await page.mouse.up();
  }
  await page.waitForFunction(() => document.querySelector("#fervor:not(.holding)"));
  await enter("$Escape", "controls", "adjust:right,4", "close", "$z");
  await ready();
  await page.mouse.move(478, 246);
  // Each hold starts fresh. A screenshot can take longer than a full
  // stamina bar when the PC test runs on a software renderer.
  async function holdRight(during) {
    await page.mouse.down({ button: "right" });
    try {
      await page.locator("#fervor.holding").waitFor();
      await during();
    } finally {
      await page.mouse.up({ button: "right" });
    }
    await page.waitForFunction(() => document.querySelector("#fervor:not(.holding)"));
  }
  async function lowerShield() {
    await page.waitForFunction(() => document.querySelector("#brace b")?.textContent === "持盾");
  }
  await holdRight(async () => {
    await page.mouse.wheel(0, -180);
    await page.locator("#brace.high-guard").waitFor();
    await page.keyboard.press("PageDown");
    await lowerShield();
    console.log("PASS wheel up to PageDown");
  });
  await enter("$z");
  await ready();
  await holdRight(async () => {
    await page.keyboard.press("PageUp");
    await page.locator("#brace.high-guard").waitFor();
    await page.mouse.wheel(0, 140);
    await lowerShield();
    console.log("PASS PageUp to wheel down");
  });
  await enter("$z");
  await ready();
  await holdRight(async () => {
    await page.mouse.wheel(0, -180);
    await page.locator("#brace.high-guard").waitFor();
    assert.equal(await button.locator("b").textContent(), "高架");
    await capture("brace-high");
  });
  await enter("$z");
  await ready();
  await holdRight(async () => {
    await page.keyboard.down("d");
    try {
      await capture("brace-turn");
    } finally {
      await page.keyboard.up("d");
    }
  });
  await enter("$t", "home");
  await ready();
  const after = await save();
  assert.equal(after.zoom, before.zoom, "changing stance cannot zoom the scene");
  assert.deepEqual(after.wins, before.wins);
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(errors, []);
  console.log(
    "PASS wheel and keyboard elevation, sustained PC guard, exhaustion, recoil replay, release outside button and reset",
  );
}
module.exports = { lesson };
