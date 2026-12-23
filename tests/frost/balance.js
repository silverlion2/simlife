"use strict";
// Drive the self-contained PC build. The equipment sheet, model canvas,
// original save and reloaded weapon must all agree after a paid and a free edit.
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
async function lesson({ page, ready, enter, check, save, loc, errors }) {
  const original = await save();
  const hero = new F.World(original);
  const piece = original.equip[0];
  const s = A.profile(piece);
  assert.equal(s.weight, undefined);
  const readout = () => page.locator(".balance-readout").textContent();
  const table = () =>
    page
      .locator(".weight-choice")
      .evaluateAll((rows) =>
        rows.map((node) => [
          node.getAttribute("aria-pressed"),
          ...Array.from(node.querySelectorAll("span"), (span) => span.textContent),
        ]),
      );
  const inspect = () => page.locator("#mannequin").evaluate((node) => node.toDataURL("image/png").length);
  const checkFits = async () => {
    const area = await page.locator("#content").evaluate((c) => {
      const a = c.getBoundingClientRect();
      const b = c.querySelector(".weight-result button.primary").getBoundingClientRect();
      return [b.bottom <= a.bottom + 1, b.top >= a.top, b.right <= a.right];
    });
    assert.deepEqual(area, [true, true, true]);
  };
  await enter("$i", "outfit:1", "tab:3", "recipe:3");
  await checkFits();
  const range = async (n) => {
    const band = A.balance(s.skin, n).bandRange;
    const txt = await page.locator(".weight-help").textContent();
    assert(txt.includes(band.low.toFixed(2) + "–" + band.high.toFixed(2) + " 米"), txt);
    assert(txt.includes("+" + band.pressure + "%"), txt);
  };
  assert.match(await readout(), /原装.*均衡/);
  await range(2);
  assert(await loc("temper").isDisabled());
  const plain = await inspect();
  const rows = await table();
  const stat = hero.attributes;
  for (let n = 0; n < 5; n++) {
    const q = { ...stat, balance: A.balance(s.skin, n) };
    const x = A.estimate(q, D.preview(original));
    assert.deepEqual(rows[n], [
      String(n === 2),
      x.step.toFixed(3) + " 秒",
      x.min + "–" + x.max,
      Math.round(100 * A.pressure(q)) + "%",
      String(x.dps),
    ]);
  }
  await enter("weight:4");
  await check("weight-axe");
  assert.match(await readout(), /预览.*重击/);
  await range(4);
  assert.notEqual(await inspect(), plain);
  assert.deepEqual((await save()).equip[0], piece);
  await enter("spin:1", "weight:0", "decline");
  assert.deepEqual((await save()).equip[0], piece);
  await enter("weight:4", "temper");
  const paid = await save();
  assert.deepEqual(paid.equip[0].imprint, { ...s, forged: true, weight: 4 });
  assert.deepEqual(paid.arsenal.stones, original.arsenal.stones);
  assert.equal(paid.stock[3], original.stock[3] - 1);
  assert(await loc("temper").isDisabled());
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("weight:0");
  await checkFits();
  await check("weight-small");
  await enter("testCut");
  await page.locator('[data-act="fitFocus"]:has-text("特写")').waitFor();
  assert.equal((await save()).equip[0].imprint.weight, 4);
  await enter("temper", "tab:0", "form:3", "finish:1", "applyFit", "tab:3", "recipe:3");
  assert.match(await readout(), /长弓.*已装.*迅捷/);
  await enter("weight:3");
  await page.setViewportSize({ width: 1280, height: 720 });
  await checkFits();
  await check("weight-bow");
  await enter("testCut", "temper", "$Escape");
  const free = await save();
  assert.equal(free.stock[3], paid.stock[3]);
  const expect = A.styled(paid.equip[0], 3, 1);
  expect.imprint.weight = 3;
  assert.deepEqual(free.equip[0], expect);
  await page.reload();
  await ready();
  await enter("$i", "tab:2");
  assert.match(await page.locator(".traits-body").textContent(), /武器配重\s*沉稳/);
  assert.equal((await save()).equip[0].imprint.weight, 3);
  await enter("tab:3", "recipe:3", "weight:4", "outfit:1");
  assert.equal(await page.locator(".weight-bench").count(), 0);
  assert.equal((await save()).equip[0].imprint.weight, 3);
  assert.deepEqual(errors, []);
  console.log(
    "PC smith checked five computed rows, preview & cancellation, install, free tuning, form change and reload",
  );
}
module.exports = { lesson };
