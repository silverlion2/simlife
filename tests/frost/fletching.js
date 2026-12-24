"use strict";
const assert = require("node:assert/strict");
const C = require("../../js/frost/fletching");
const F = require("../../js/frost/model");
function history(g) {
  const A = require("../../js/frost/arsenal");
  for (const id of [1, 4]) {
    const s = structuredClone(g.s);
    const trial = new F.World(
      s,
      () => {},
      () => 0.58,
    );
    assert(A.refit(trial, 0, 3, 1));
    assert(A.temper(trial, 0, "head", id));
    assert(trial.enter(0));
    let count = 0;
    for (; count < 3600 && !trial.result; count++) {
      if (!(count % 2)) trial.use(0);
      trial.step(1 / 40);
    }
    if (!trial.result) trial.finish(false);
    assert(trial.result && s.fights[0]?.arrows[0] === id);
    g.s.fights = s.fights;
  }
}
function materials(start, end, price = []) {
  const cargo = new F.World(structuredClone(start)).shipment(start.route, end.laps - start.laps).cargo;
  assert.deepEqual(
    end.stock,
    start.stock.map((a, i) => a + cargo[i] - (price[i] || 0)),
  );
}
async function lesson({ page, ready, enter, save, check, capture, errors, loc }) {
  const { fights } = await save();
  const arrows = fights[0].arrows;
  await enter("$F9");
  const data = page.locator(".jr-detail dl");
  await data.waitFor();
  assert(arrows[5] > 0);
  for (const [key, value] of require("../../js/frost/journal").arrowStats(arrows)) {
    const field = data.locator("div").filter({ has: page.locator("dt").filter({ hasText: key }) });
    assert.equal(await field.locator("dd").textContent(), value);
  }
  await check("shaft-history");
  await capture("shaft-history");
  await enter("battleMode:1");
  const suits = page.locator(".jr-pieces .jr-piece");
  assert.match(await suits.first().textContent(), /长梭针/);
  assert.match(await suits.nth(1).textContent(), /四棱锥/);
  await check("shaft-comparison");
  await capture("shaft-comparison");
  await enter("$Escape");
  const before = await save();
  const marks = page.locator(".arrow-bench [data-effect]");
  const suit = page.locator("#mannequin");
  const read = () => suit.evaluate((el) => el.toDataURL().length);
  const shot = async (label, expected) => {
    await ready();
    await capture("shaft-" + label);
    const fit = await page.evaluate(() => {
      const frame = document.querySelector("#content").getBoundingClientRect();
      return [...document.querySelectorAll(".arrow-bench button,.arrow-bench small")]
        .filter((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.width > 0 &&
            (r.top < frame.top - 1 ||
              r.bottom > frame.bottom + 1 ||
              r.left < frame.left - 1 ||
              r.right > frame.right + 1 ||
              n.scrollWidth > n.clientWidth + 2)
          );
        })
        .map(
          (n) =>
            n.textContent +
            " " +
            [n.clientWidth, n.scrollWidth, Math.ceil(n.getBoundingClientRect().bottom - frame.bottom)],
        );
    });
    assert.deepEqual(fit, []);
    if (expected) assert.deepEqual(await marks.allTextContents(), expected);
    await check("shaft-" + label);
  };
  await enter("$i", "tab:3", "recipe:7", "head:2");
  await shot("steel", ["折杆", "留箭", "折杆", "弹落", "贯穿"]);
  const first = await read();
  assert(first > 1000);
  const unpaid = await save();
  assert.deepEqual(unpaid.equip, before.equip);
  materials(before, unpaid);
  await enter("headAngle:2", "headFace:4");
  await shot("weak", ["留箭", "留箭", "留箭", "弹落", "贯穿"]);
  await enter("headFire");
  await page.waitForFunction(() => document.querySelector("#mannequin")?.style.opacity === "0");
  await page.waitForTimeout(490);
  await capture("shaft-proof");
  await page.waitForFunction(() => document.querySelector("#mannequin")?.style.opacity === "");
  await enter("fitBow");
  const converted = await save();
  assert.equal(converted.equip[0].imprint.skin, 3);
  assert.equal(converted.equip[0].imprint.head, undefined);
  materials(before, converted);
  await enter("temper");
  const paid = await save();
  materials(converted, paid, C.cost);
  assert.equal(paid.equip[0].imprint.head, 2);
  assert(await loc("temper").isDisabled());
  await enter("head:1", "headFace:2", "headAngle:0");
  await shot("bodkin");
  await enter("head:3", "fitFocus");
  await shot("blunt");
  await enter("fitFocus", "head:4", "headShot:1");
  await shot("needle");
  await enter("temper", "$Escape");
  const after = await save();
  materials(paid, after);
  assert.equal(after.equip[0].imprint.head, 4);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await ready();
  await enter("$i", "tab:3", "recipe:7", "headShot:2");
  await shot("small", ["贯穿", "贯穿", "折杆", "弹落", "贯穿"]);
  assert.equal(await page.locator(".arrow-bench").getAttribute("data-preview"), "4");
  await enter("tab:2");
  assert.match(await page.locator("#content").textContent(), /长弓箭镞/);
  assert.match(await page.locator("#content").textContent(), /30\.6 米\/秒/);
  await enter("$Escape", "$k", "yard", "practiceMode:0", "practiceStart");
  await ready();
  await enter("$Tab", "$j");
  await page.waitForFunction(
    () => parseInt(document.querySelector("#drillScore b")?.textContent.replace(/\D/g, "")) > 0,
    null,
    { timeout: 160000 },
  );
  await page.locator("#drillScore dl").getByText("命中箭 / 离弦").waitFor();
  await enter("$F3");
  await ready();
  await page.locator("#reviewMarks button").first().waitFor({ timeout: 120000 });
  const titles = await page.locator("#reviewMarks button").evaluateAll((a) => a.map((q) => q.title));
  console.log("Trial", titles);
  assert(titles.some((t) => t.includes("长梭针") && t.includes("贯穿")));
  await enter("$c");
  await capture("shaft-exit");
  assert.deepEqual(errors, []);
  console.log("PASS PC fletcher, live target, paid assembly, free refit, reload and shot review");
}
module.exports = { lesson, history };
