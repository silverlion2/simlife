"use strict";
const assert = require("node:assert/strict");

// Feed the exported game only PC input. The modal, lesson prompts,
// health and the post-fight save are the observable state.
async function lesson({ page, ready, enter, check, save, loc, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:3");
  await check("lord-selector");
  assert.match(await page.locator(".yard-grid .drill-boss").textContent(), /棘冠横扫/);
  const wait = (selector, phrase) =>
    page.waitForFunction(
      ({ selector, phrase }) => document.querySelector(selector)?.textContent.includes(phrase),
      { selector, phrase },
    );
  const tutor = "#clashTutor>span";
  const speed = loc("duelTempo");
  await enter("practiceStart");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "true");
  await wait("#place small", "棘冠横扫");
  await wait(tutor, "J 截击");
  await enter("$j");
  await wait(tutor, "追斩 +82%");
  await page.keyboard.down("j");
  try {
    await page.waitForFunction(() => document.querySelectorAll("#drillScore dd")[2]?.textContent === "1 / 1");
  } finally {
    await page.keyboard.up("j");
  }
  await check("lord-return");
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("$z");
  await ready();
  await wait("#place small", "棘冠横扫");
  await check("lord-tell");
  assert(
    await page.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const d = r("drillScore"),
        g = r("clashTutor");
      return d.bottom < r("expedition").top && g.bottom <= d.bottom && d.left >= 0;
    }),
    "score or toggle clipped by the expedition",
  );
  await enter("duelTempo", "$t", "home");
  await ready();
  const after = await save();
  assert.deepEqual(after.wins, before.wins);
  assert.equal(after.stock[3], before.stock[3]);
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(errors, []);
  console.log("PASS giant telegraph, weapon intercept and return, training reset and desktop layout");
}
module.exports = { lesson };
