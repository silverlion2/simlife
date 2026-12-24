"use strict";
const assert = require("node:assert/strict");
const P = require("../../js/frost/edging");
const F = require("../../js/frost/model");
// The side-scrolling company is still bringing in resources during a
// fitting. Offset actual shipments including the fifth-lap captain.
function checkStock(start, end, price) {
  const g = new F.World(structuredClone(start));
  const cargo = g.shipment(start.route, end.laps - start.laps).cargo;
  assert.deepEqual(
    end.stock,
    start.stock.map((v, i) => v + cargo[i] - (price?.[i] || 0)),
  );
}
async function lesson({ page, ready, enter, save, check, capture, errors, loc }) {
  const before = await save();
  const worn = async () => (await save()).equip[9];
  const fit = async () => {
    const check = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const c = box("#content"),
        ok = box(".rim-bench .weight-help"),
        bar = box(".rim-bench .bench-bar");
      const controls = [...document.querySelectorAll(".rim-bench button")].map((o) =>
        o.getBoundingClientRect(),
      );
      return {
        cropped:
          ok.bottom > c.bottom + 1 ||
          bar.top < c.top - 1 ||
          controls.some((r) => r.left < c.left - 1 || r.right > c.right + 1),
        bottom: Math.round(c.bottom - ok.bottom),
      };
    });
    assert(!check.cropped, JSON.stringify(check));
  };
  const positions = page.locator(".rim-bench [data-stop]");
  const model = page.locator("#mannequin");
  const image = () => model.evaluate((n) => n.toDataURL().length);
  const read = async (name, expected) => {
    await ready();
    assert.deepEqual(await positions.allTextContents(), expected);
    await fit();
    await check("rim-" + name);
  };
  await enter("$i", "tab:3", "recipe:6", "edging:2");
  await read("skirt", ["穿过", "穿过", "裙甲", "穿过", "穿过"]);
  const skirt = await image();
  assert.deepEqual(await worn(), before.equip[9]);
  await enter("edging:1", "rimTest:0");
  await read("crest", ["穿过", "钢檐", "穿过", "穿过", "穿过"]);
  assert.notEqual(await image(), skirt);
  const box = await model.boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.51);
  await page.waitForFunction(() => document.querySelectorAll(".rim-bench [data-stop].hit").length === 5);
  await ready();
  await fit();
  await check("rim-aim");
  await enter("decline");
  assert.deepEqual(await worn(), before.equip[9]);
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("edging:3", "rimTest:2");
  await read("wing", ["穿过", "穿过", "穿过", "翼板", "穿过"]);
  await enter("temper");
  const paid = await save();
  assert.equal(paid.equip[9].imprint.edging, 3);
  checkStock(before, paid, P.cost);
  assert(await loc("temper").isDisabled());
  await enter("edging:4", "rimTest:3");
  await read("cord", ["穿过", "穿过", "穿过", "翼板", "护圈"]);
  await enter("fitFocus");
  await ready();
  await check("rim-worn");
  await enter("edging:2", "temper", "$Escape");
  checkStock(paid, await save());
  assert.equal((await worn()).imprint.edging, 2);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await ready();
  await enter("$i", "tab:2");
  assert.match(await page.locator(".traits-body").textContent(), /垂羽裙甲/);
  await enter("$Escape", "$k", "yard", "practiceZone:2", "practiceMode:4", "practiceStart");
  await ready();
  await enter("duelTempo", "$z");
  await page.waitForFunction(
    () => document.querySelector("#clashTutor span")?.textContent.includes("横移到两羽之间"),
    null,
    { timeout: 240000 },
  );
  await page.keyboard.down("Shift");
  try {
    await page.waitForFunction(
      () => /截羽|漏防|反击/.test(document.querySelectorAll("#drillScore dd")[2]?.textContent),
      null,
      { timeout: 300000 },
    );
    console.log("Rim drill", (await page.locator("#drillScore dd").allTextContents()).join(" / "));
    await capture("rim-owl");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await page.locator("#reviewMarks button").first().click();
  const info = await page.locator("#reviewInfo").textContent();
  console.log("Rim review", info);
  await capture("rim-contact");
  assert.match(info, /裙甲截羽.*中羽.*青铜/);
  await enter("still:exit");
  await ready();
  await enter("$i", "tab:3", "recipe:6", "edging:1");
  assert(await loc("temper").isDisabled());
  await enter("outfit:3");
  assert.equal(await page.locator(".rim-bench").count(), 0);
  await enter("$Escape", "$t", "home");
  await ready();
  assert.equal((await worn()).imprint.edging, 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS PC five rim profiles, comparison, mouse aim, refit, reload, actual low quill, F3 and field locks",
  );
}
module.exports = { lesson };
