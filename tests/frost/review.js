"use strict";
const assert = require("node:assert/strict");
async function inspect({ page, enter, ready, check, errors }) {
  const meter = () => page.locator("#drillScore dd").allTextContents();
  const label = (q) => page.locator(q).textContent();
  const rail = page.locator("#reviewSeek");
  assert.match(await label("#stillButton"), /回看/);
  await enter("$F3");
  await ready();
  await page.waitForSelector("#reviewBar");
  const before = await meter();
  const end = Number(await rail.inputValue());
  assert(end > 0);
  assert((await page.locator("#reviewMarks button").count()) >= 1, "no marked impacts");
  await enter("$ArrowUp");
  await ready();
  const impact = Number(await rail.inputValue());
  assert(impact > 0 && impact <= end, "impact beyond recording");
  assert(Number(await label("#reviewValue")) > 0);
  assert.match(await label("#reviewInfo"), /命中|破防|暴击/);
  assert.match(await label("#reviewInfo"), /发力 2\.12 米/);
  await check("review-contact");
  await enter("$c");
  await ready();
  assert.equal(Number(await rail.inputValue()), impact);
  await check("review-close");
  await enter("still:focus");
  await ready();
  await check("review-reverse");
  await enter("$ArrowLeft");
  assert(Number(await rail.inputValue()) < impact);
  await enter("still:next");
  assert.equal(Number(await rail.inputValue()), impact);
  await enter("$g");
  assert.equal(await label("#reviewSpeed"), "0.5×");
  await enter("$Home");
  assert.equal(await rail.inputValue(), "0");
  await enter("$Space");
  await page.waitForFunction(() => Number(document.getElementById("reviewSeek").value) > 0);
  // The software renderer may take several wall-clock minutes to draw every
  // frame in the 0.5x clip when multiple desktop tests share a machine.
  await page.waitForFunction(() => document.getElementById("reviewAhead").disabled, null, {
    timeout: 360000,
  });
  await enter("still:lastHit", "$l", "$Tab");
  await ready();
  await page.setViewportSize({ width: 1024, height: 720 });
  await ready();
  await check("review-detail");
  const fit = await page.locator("#reviewBar").evaluate((n) => {
    const b = n.getBoundingClientRect();
    return (
      b.left >= 0 &&
      b.right <= innerWidth &&
      b.top >= 0 &&
      b.bottom < innerHeight &&
      n.scrollWidth <= n.clientWidth + 1
    );
  });
  assert(fit, "review controls cropped");
  const box = await rail.boundingBox();
  await page.mouse.click(box.x + box.width * 0.21, box.y + box.height / 2);
  assert(Number(await rail.inputValue()) <= end * 0.55, "pointer seek ignored");
  await enter("$End");
  assert.equal(Number(await rail.inputValue()), end);
  await page.locator("#reviewMarks button").last().click();
  assert.equal(Number(await rail.inputValue()), impact);
  await enter("$h");
  assert(!(await page.isVisible("#reviewBar")));
  await enter("$h");
  assert(await page.isVisible("#reviewBar"));
  assert.deepEqual(await meter(), before, "practice advanced during inspection");
  await enter("$Escape");
  await page.setViewportSize({ width: 1366, height: 768 });
  await ready();
  assert(!(await page.isVisible("#stillHud")));
  assert.deepEqual(errors, []);
  console.log("PASS frame controls, marker seek, live pause, detail, keyboard and pointer");
}
module.exports = { inspect };
