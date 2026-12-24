"use strict";
const assert = require("node:assert/strict");
const H = require("../../js/frost/quarry");
function prepare(g, id = 2) {
  g.s.party = 6;
  g.setRoute(id);
  assert(H.sign(g, id, 1));
  const now = g.s.time;
  g.s.time -= 65000;
  assert(g.advance(now) >= 5);
  assert(H.train(g, id, 0));
  g.recall();
  assert.equal(g.pet.id, id);
}
async function lesson({ page, ready, enter, save, capture, errors }) {
  const before = await save();
  await enter("$k", "yard", "practiceZone:0", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#pact");
  await enter("$F2");
  await ready();
  const pact = page.locator("#pact");
  assert.equal(await pact.getAttribute("data-hits"), "0");
  await enter("$v");
  await page.waitForFunction(() => document.getElementById("pact").dataset.hits === "3", null, {
    timeout: 240000,
  });
  await capture("pinions-hit");
  await enter("$F3");
  const buttons = page.locator("#reviewMarks button");
  await buttons.first().waitFor();
  assert.equal(await buttons.count(), 3);
  const labels = [],
    stops = [];
  const times = page.locator("#reviewSeek");
  for (let i = 0; i < 3; i++) {
    await buttons.nth(i).click();
    const caption = await page.locator("#reviewInfo").textContent();
    labels.push(caption);
    stops.push(Number(await times.inputValue()));
    console.log("Frost fan", caption);
    if (i === 0) {
      await capture("pinions-contact");
      await enter("$ArrowLeft");
      const interval = stops[0] - Number(await times.inputValue());
      assert(interval > 0 && interval < 47, "flight missed an active step, gap in ms " + interval);
      await capture("pinions-flight");
      for (let n = 0; n < 5; n++) await page.keyboard.press("ArrowLeft");
      await capture("pinions-draw");
    }
  }
  assert(labels.every((s) => /协攻羽刃.*米/.test(s)));
  assert(labels.some((s) => s.includes("喙羽")));
  await capture("pinions-last");
  console.log("fan stops", stops);
  const current = async (i) => {
    assert.equal(await page.locator("#reviewInfo").textContent(), labels[i]);
    assert.equal(Number(await times.inputValue()), stops[i]);
    assert.equal(await buttons.nth(i).getAttribute("class"), "ally selected");
  };
  await enter("$ArrowUp", "$c");
  await ready();
  await current(1);
  await capture("pinions-bill");
  await enter("$ArrowUp", "$c");
  await ready();
  await current(0);
  await capture("pinions-wing");
  await enter("$ArrowDown");
  await current(1);
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  assert.equal((await save()).quarry.active, before.quarry.active);
  assert.deepEqual(errors, []);
  console.log("PASS PC V, feather fan, three aimed contacts, flight rewind, home");
}
module.exports = { prepare, lesson };
