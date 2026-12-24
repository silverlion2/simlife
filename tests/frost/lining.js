"use strict";
const assert = require("node:assert/strict");
const P = require("../../js/frost/lining");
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
  const worn = async () => (await save()).equip[1];
  const fit = async () => {
    const check = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const c = box("#content"),
        ok = box(".pad-bench .weight-help"),
        bar = box(".pad-bench .bench-bar");
      const controls = [...document.querySelectorAll(".pad-bench button")].map((o) =>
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
  const proof = page.locator(".pad-demonstration strong");
  const image = () => page.locator("#mannequin").evaluate((n) => n.toDataURL().length);
  const name = () => page.locator(".pad-bench .balance-readout").textContent();
  await enter("$i", "tab:3", "recipe:5", "lining:1");
  await ready();
  assert.match(await name(), /束肋带/);
  assert.equal(await proof.textContent(), "19 → 24");
  await check("pad-belt");
  await fit();
  const belt = await image();
  assert.deepEqual(await worn(), before.equip[1]);
  await enter("lining:2");
  await ready();
  assert.notEqual(belt, await image());
  await enter("padTest:1");
  assert.equal(await proof.textContent(), "17 → 24");
  await ready();
  await check("pad-yoke");
  await enter("decline");
  assert.deepEqual(await worn(), before.equip[1]);
  await enter("lining:2", "temper");
  assert.equal((await worn()).imprint.lining, 2);
  const paid = await save();
  checkStock(before, paid, P.cost);
  assert(await loc("temper").isDisabled());
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("lining:4", "padTest:0");
  await ready();
  await check("pad-spring");
  await fit();
  await enter("lining:3", "padTest:2");
  await ready();
  await fit();
  assert.equal(await proof.textContent(), "18 → 23");
  assert.equal((await worn()).imprint.lining, 2);
  await check("pad-scales");
  await enter("temper", "$Escape");
  assert.equal((await worn()).imprint.lining, 3);
  checkStock(paid, await save());
  await page.reload();
  await ready();
  await enter("$i", "tab:2");
  assert.match(await page.locator(".traits-body").textContent(), /叠鳞片/);
  await enter("$Escape", "$k", "yard", "practiceMode:2", "practiceRelay");
  await ready();
  await enter("duelTempo");
  const score = "#drillScore dd[data-ward=miss]";
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 6, score, { timeout: 480000 });
  await enter("wardRead:5");
  const receipt = page.locator("#wardReceipt");
  assert.match(await receipt.textContent(), /叠鳞片.*缓冲 4/);
  console.log((await page.locator(score).allTextContents()).join(" / "));
  await capture("pad-score");
  await enter("$F3");
  await page.locator("#reviewBar").waitFor();
  await page.locator("#reviewMarks button").last().click();
  assert.match(await page.locator("#reviewInfo").textContent(), /叠鳞片.*缓冲 4/);
  await capture("pad-review");
  await enter("still:exit");
  await ready();
  await enter("$i", "tab:3", "recipe:5", "lining:2");
  assert(await loc("temper").isDisabled());
  await enter("outfit:3");
  assert.equal(await page.locator(".pad-bench").count(), 0);
  await enter("$Escape", "$t", "home");
  await ready();
  assert.equal((await worn()).imprint.lining, 3);
  assert.deepEqual(errors, []);
  console.log(
    "PASS PC sprung lining, preview, same-point double blows, mount, reload, wear, F3 and field locks",
  );
}
module.exports = { lesson };
