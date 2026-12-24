"use strict";
const assert = require("node:assert/strict");
// Locate the mint sight over the moving lane from the drawn canvas.
// No synthetic hit, forced timer, world mutation or auto-targeting.
function locate() {
  const canvas = document.querySelector("#effects"),
    ctx = canvas.getContext("2d");
  const w = canvas.width,
    h = canvas.height;
  const p = ctx.getImageData(0, 0, w, h).data;
  const sx = w / innerWidth,
    sy = h / innerHeight;
  const bins = [];
  for (let y = Math.floor(0.12 * h); y < 0.74 * h; y++) {
    for (let x = Math.floor(0.22 * w); x < 0.83 * w; x++) {
      const i = (w * y + x) * 4;
      if (p[i + 3] < 222 || p[i + 1] < 250 || Math.abs(p[i] - 192) > 4 || Math.abs(p[i + 2] - 241) > 5)
        continue;
      bins.push({ x: x / sx, y: y / sy });
    }
  }
  if (bins.length < 10) return null;
  const middle = (values) => values.sort((a, b) => a - b)[values.length >> 1];
  return { x: middle(bins.map((b) => b.x)), y: middle(bins.map((b) => b.y)), count: bins.length };
}
async function lesson({ page, ready, enter, save, check, capture, errors, loc, press }) {
  const before = await save();
  await enter("$k", "yard", "practiceMode:1");
  await check("lane-menu");
  await enter("practiceShoot");
  await ready();
  const panel = page.locator("#archeryMode");
  await panel.waitFor();
  const points = panel.locator("li");
  const strip = page.locator("#drillScore");
  const all = async () => strip.innerText();
  const shape = async (label) => {
    await ready();
    const width = await strip.evaluate((a) => [
      a.clientWidth,
      a.scrollWidth,
      Math.ceil(a.getBoundingClientRect().bottom) - innerHeight,
    ]);
    console.log(label, width, (await all()).replace(/\s+/g, " "));
    await capture("lane-" + label);
    assert(width[1] <= width[0] + 1 && width[2] < -78);
    assert.deepEqual(errors, []);
  };
  await shape("start");
  assert.equal(await points.count(), 6);
  assert.match(await all(), /原装镞/);
  await enter("loanHead:0");
  await ready();
  await panel.getByText(/长梭针/).waitFor();
  await shape("needle");
  const guide = loc("leadGuide");
  await enter("leadGuide");
  assert.equal(await guide.getAttribute("aria-pressed"), "false");
  await shape("blind");
  await enter("leadGuide");
  const pick = async (i) => {
    const p = await page.waitForFunction(locate, null, { timeout: 140000 });
    const at = await p.jsonValue();
    console.log("Sight", i, at);
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction(
      (i) => ["miss", "full", "hit"].includes(document.querySelectorAll("#archeryMode li")[i]?.dataset.score),
      i,
      { timeout: 110000 },
    );
    await ready();
  };
  await pick(0);
  await shape("lead");
  for (let i = 1; i < 6; i++) await pick(i);
  await strip.getByText("走靶 · 完赛").waitFor();
  await shape("finish");
  const scores = (await points.allTextContents()).map((a) => Number(a) || 0);
  assert(
    scores.some((n) => n > 0),
    scores.join("/"),
  );
  assert.equal(
    scores.reduce((a, b) => a + b, 0),
    parseInt(await strip.locator("b").textContent()),
  );
  await enter("leadTempo", "$z");
  await ready();
  assert.equal(await loc("leadTempo").getAttribute("aria-pressed"), "false");
  assert.match(await all(), /长梭针/);
  await page.setViewportSize({ width: 1280, height: 720 });
  await shape("reset");
  await enter("$t", "home");
  await ready();
  await panel.waitFor({ state: "hidden" });
  const end = await save();
  assert.deepEqual(end.equip, before.equip);
  assert.deepEqual(end.fights, before.fights);
  assert.deepEqual(errors, []);
  console.log("PASS six moving targets by pointer, score and free loan", scores);
}
module.exports = { lesson };
