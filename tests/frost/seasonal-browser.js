"use strict";
// Normal campaign fixtures and only shipped controls. Run with --source
// for an isolated source snapshot or against dist/FrostHarbor.html.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  V = require("../../js/frost/convoy");
const P = require("./homecoming"),
  W = require("./posthouse-browser"),
  desktop = require("./pc-fixture");

function charter() {
  const s = W.profile(),
    g = P.run(7, s),
    c = s.civic;
  s.paused = false;
  g.setRoute(0);
  g.advance(s.time + 620000);
  for (const [site, type, skin] of [
    [5, 10, 2],
    [10, 8, 1],
    [6, 14, 3],
  ])
    assert(g.build(site, { type, style: 1, skin, turn: 0 }));
  assert(C.sail(g, V.proposal(c, C.pier(s), 0, 0, 1)));
  const travelUntil = (condition) => {
    for (let i = 0; i < 900 && !condition(); i++) g.advance(s.time + 1000);
    assert(condition());
  };
  travelUntil(() => V.phase(c.convoy.legs[0]) === 2);
  const saves = [];
  for (let q = 0; q < 4; q++) {
    travelUntil(() => c.day >= q * C.quarter);
    assert.equal(C.season(c), q);
    for (const [id, qty] of C.festivalCost.entries()) {
      while (c.goods[id] < qty) assert(C.trade(g, id, 1, C.quote(c, id).buy));
    }
    if (q === 1 || q === 3) assert(C.celebrate(g));
    const copy = structuredClone(s);
    copy.paused = true;
    assert.deepEqual(F.load(JSON.stringify(copy), copy.time), copy);
    saves.push(copy);
  }
  return saves;
}
module.exports = { charter };

async function verify({ context, key, origin, open, ready, saved, shot, act, check }) {
  const page = await open(context, "empty");
  const press = (k) => page.keyboard.press(k);
  const now = Date.now();
  await page.clock.setFixedTime(now);
  const wait = async (n = 2) =>
    page.evaluate(
      (n) =>
        new Promise((resolve) => {
          function loop() {
            if (--n <= 0) return resolve();
            requestAnimationFrame(loop);
          }
          requestAnimationFrame(loop);
        }),
      n,
    );
  const text = async (selector, sample) =>
    page.waitForFunction(
      ({ selector, sample }) => document.querySelector(selector)?.textContent.includes(sample),
      { selector, sample },
    );
  const frame = async (name) => {
    await wait();
    await shot(page, name);
  };
  const sky = async (label) => {
    await press("l");
    await text("#streetLight", label);
  };
  const scenery = async (name) => {
    await press("h");
    await page.waitForSelector("#strollHud", { state: "hidden" });
    await frame(name);
    await press("h");
    await page.waitForSelector("#strollHud:visible");
  };
  for (const [q, s] of charter().entries()) {
    if (q) await page.goto(origin + "empty");
    s.time = now;
    await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
    await page.goto(origin);
    await ready(page);
    const expected = structuredClone(s.civic);
    const season = ["spring", "summer", "autumn", "winter"][q];
    if (q === 0) {
      await press("o");
      await act(page, "portTab:3");
      await act(page, "portFeast");
      expected.festival = expected.works[2] ? 6 : 4;
      expected.goods = expected.goods.map((n, i) => n - C.festivalCost[i]);
      await text('[data-act="portFeast"]', "还剩");
      assert(await page.locator('[data-act="portFeast"]').isDisabled());
      assert.deepEqual((await saved(page)).civic, expected);
      await press("Escape");
      await page.waitForSelector("#window", { state: "hidden" });
    }
    await frame(season + "-square");
    await press("b");
    await press("w");
    await page.waitForSelector("#strollHud:visible");
    await text("#streetDay", C.seasons[q] + " " + (s.civic.day + 1) + " 日");
    await frame(season + "-avenue");
    await press("r");
    await text("#streetTitle", "东港船台");
    await sky("晴昼");
    if (q === 0) await frame("spring-clear");
    await sky("月夜");
    if (expected.festival) await scenery(season + "-festival");
    await press("r");
    await text("#streetTitle", "灯塔栈道");
    await frame(season + "-north");
    if (q === 0) {
      for (let j = 0; j < 6; j++) await press("r");
      await text("#strollAct", "鹿铃号");
      await text("#strollAct", "返航");
      await frame("spring-return");
      await press("e");
      await page.waitForSelector('#window[data-page="trade"]');
      await text("#content", "榆木湾");
      await frame("spring-contract");
      await press("Escape");
    } else {
      if (q === 2) {
        await sky("暮色");
        await press("g");
        await page.waitForSelector("#strollAct .neighbor-art");
        await press("z");
        await page.waitForSelector("#fireside:visible");
        await frame("autumn-medallion");
        await press("Escape");
        await page.waitForSelector("#strollHud:visible");
      }
      await press("Escape");
      await page.waitForSelector("#buildHud:visible");
      await press("Escape");
    }
    const after = await saved(page);
    assert.deepEqual(after.civic, expected);
    for (const k of ["stock", "bag", "equip", "buildings", "road"]) assert.deepEqual(after[k], s[k]);
    check();
  }
  console.log(
    "Verified four charter seasons, paid festival, promenade, lighting, resident and locked freight.",
  );
}
if (require.main === module)
  desktop("calendar", verify, { width: 1440, height: 900, timeout: 120000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
