"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, enter, save, check, ready, errors }) {
  const before = await save();
  const controls = page.locator("#dummyMode"),
    guide = page.locator("#focusFoe .strike-band");
  const selected = () => controls.locator('[aria-pressed="true"]').textContent();
  const speed = page.locator("#drillScore dd:nth-of-type(2)");
  const amount = page.locator("#drillScore dd:nth-of-type(3)");
  const active = async (n) => {
    await enter("practiceTarget:" + n);
    await ready();
    await guide.waitFor();
    assert.equal(await selected(), ["固定靶", "轻甲靶", "重甲靶"][n]);
    assert.equal(await guide.getAttribute("data-range"), "heel");
    if (n) assert.equal(await amount.textContent(), "—");
  };
  await enter("$k", "yard", "practiceMode:0", "practiceStart");
  await ready();
  await enter("$Tab");
  await guide.waitFor();
  assert.equal(await selected(), "固定靶");
  await active(1);
  await check("pressure-light");
  await page.keyboard.down("j");
  try {
    await page.waitForFunction(
      () =>
        document.querySelector("#focusFoe .strike-band")?.dataset.range === "sweet" &&
        parseFloat(document.querySelector("#drillScore dd:nth-of-type(3)")?.textContent) > 0.54,
    );
  } finally {
    await page.keyboard.up("j");
  }
  assert.match(await guide.textContent(), /22%/);
  assert(parseFloat(await speed.textContent()) > 6);
  await check("pressure-reach");
  await enter("$F3");
  const travel = page.locator("#reviewTravel");
  await page.locator("#reviewBar").waitFor();
  await enter("still:lastHit");
  await travel.waitFor();
  const start = await travel.textContent();
  assert.match(start, /位移.*速度/);
  await enter("$ArrowRight", "$ArrowRight");
  await page.waitForFunction((x) => document.querySelector("#reviewTravel").textContent !== x, start);
  await check("pressure-replay");
  await enter("still:exit");
  await ready();
  await page.setViewportSize({ width: 960, height: 600 });
  await ready();
  await active(2);
  await enter("$j");
  await page.waitForFunction(
    () => parseFloat(document.querySelector("#drillScore dd:nth-of-type(3)")?.textContent) > 0,
  );
  await check("pressure-plate");
  const fit = await page.evaluate(() => {
    const rect = (q) => document.querySelector(q).getBoundingClientRect();
    const panel = rect("#drillScore"),
      card = rect("#expedition");
    return (
      panel.bottom < card.top && panel.right < rect("#focusFoe").left && panel.top > rect("#status").bottom
    );
  });
  assert(fit, "target controls conflict with a combat panel");
  await enter("$z");
  await ready();
  assert.equal(await selected(), "重甲靶");
  assert.equal(await amount.textContent(), "—");
  await active(0);
  await enter("$t", "home");
  await ready();
  const after = await save();
  for (const key of ["wins", "equip", "bag", "gold", "xp"]) assert.deepEqual(after[key], before[key]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS movable practice targets, armour mass, tip cue, motion replay, lap reset and campaign isolation",
  );
}
module.exports = { lesson };
