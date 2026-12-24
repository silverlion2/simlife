"use strict";
const assert = require("node:assert/strict");
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  const score = page.locator("#drillScore"),
    records = score.locator("dd"),
    speed = page.locator("#clashTutor button");
  const marks = page.locator("#reviewMarks button");
  const trial = async (key, goal) => {
    await page.waitForFunction(
      ({ key, goal }) => Number(document.getElementById("drillScore").dataset[key]) === goal,
      { key, goal },
      { timeout: 240000 },
    );
    const text = await records.allTextContents();
    console.log("Shutter", key, text.join(" / "));
    return text;
  };
  const seek = async (pattern, name) => {
    await page.locator("#reviewBar").waitFor();
    const labels = await marks.evaluateAll((nodes) => nodes.map((n) => n.title));
    console.log(labels);
    const i = labels.findIndex((s) => pattern.test(s));
    assert(i >= 0, "missing rewind " + pattern);
    await marks.nth(i).click();
    await ready();
    await capture(name + "-wide");
    await enter("$c", "$l");
    await ready();
    await capture(name);
  };
  await enter("$k", "yard", "practiceMode:9", "practiceZone:0");
  await ready();
  await capture("quay-lesson");
  await enter("practiceStart");
  await page.keyboard.down("Shift");
  try {
    await ready();
    await page.locator("#fervor.holding").waitFor();
    assert.equal(await speed.getAttribute("aria-pressed"), "true");
    console.log("Sentry", await score.innerText());
    const text = await trial("held", 1);
    assert.match(text[1], /持盾|架反/);
    assert.match(text[2], /左螯.*米/);
    assert.equal(await score.getAttribute("data-gate"), "57");
    await capture("quay-brace");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await seek(/盾.*螯|架反.*螯/, "quay-rim");
  await enter("still:exit");
  await ready();
  await enter("duelTempo", "$z");
  await ready();
  assert.equal(await speed.getAttribute("aria-pressed"), "false");
  const harm = await trial("gate", 38);
  assert.match(harm[4], /橡木|铁箍/);
  await enter("$F3");
  await seek(/橡木闸板|护门铁箍/, "quay-slat");
  await enter("$ArrowRight", "$ArrowRight", "$ArrowRight");
  await ready();
  await capture("quay-spring");
  await enter("still:exit");
  await ready();
  await trial("gate", 0);
  await capture("quay-ruin");
  await enter("$t", "home");
  await ready();
  await enter("$k", "yard", "practiceMode:9", "practiceZone:1", "practiceStart");
  await page.keyboard.down("Shift");
  try {
    await page.locator("#fervor.holding").waitFor();
    await page.mouse.move(644, 411);
    await page.mouse.wheel(0, -102);
    await ready();
    const raised = await trial("held", 1);
    assert.match(raised[2], /右螯.*米/);
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await seek(/盾.*右螯/, "quay-high");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  assert.deepEqual((await save()).bastion, before.bastion);
  assert.deepEqual(errors, []);
  console.log(
    "PASS live sluice, two elevations, deflection, rebound, ruin, practice retained no gate damage",
  );
}
module.exports = { lesson };
