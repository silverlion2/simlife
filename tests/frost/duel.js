"use strict";
// Play the lesson in the exported game. No simulation state is injected.
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, check, save, loc }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:6");
  await check("blade-lesson");
  await enter("practiceStart");
  await ready();
  const label = "#clashTutor>span";
  const wait = (part) =>
    page.waitForFunction(({ label, part }) => document.querySelector(label)?.textContent.includes(part), {
      label,
      part,
    });
  const count = () => page.locator("#drillScore dd").nth(1).textContent();
  assert.equal(await loc("duelTempo").getAttribute("aria-pressed"), "true");
  await wait("J 交锋");
  await enter("$j");
  await wait("J 追斩");
  assert.equal(await count(), "1 / 0");
  await enter("$j");
  await page.waitForFunction(() => document.querySelectorAll("#drillScore dd")[1]?.textContent === "1 / 1");
  await check("blade-return");
  await enter("duelTempo");
  await page.waitForFunction(
    () => document.querySelector("#clashTutor button").getAttribute("aria-pressed") === "false",
  );
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$z");
  await ready();
  assert.equal(await count(), "0 / 0");
  assert(
    await page.evaluate(() => {
      const drill = document.querySelector("#drillScore").getBoundingClientRect();
      const party = document.querySelector("#expedition").getBoundingClientRect();
      return drill.bottom < party.top;
    }),
    "lesson scoreboard clears expedition",
  );
  await enter("$t", "home");
  await ready();
  await enter("$k", "yard");
  await check("blade-small");
  const after = await save();
  assert.deepEqual(after.wins, before.wins);
  assert.equal(after.stock[3], before.stock[3]);
  assert(after.laps >= before.laps);
  console.log("First day, timed blade contact and quick return OK");
}
module.exports = { lesson };
