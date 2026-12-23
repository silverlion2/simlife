"use strict";
const assert = require("node:assert/strict"),
  H = require("../../js/frost/heritage");
// Campaign rewards can already be equipped. Choose a real pair of
// weapons whose seals can trade places and leave room to preview a rank.
function prepare(g) {
  const s = g.s;
  function available() {
    const donor = H.donors(s, 0)[0];
    return donor && s.bag.includes(donor) && donor.soul < H.limit(s.equip[0]);
  }
  if (available()) return;
  for (let i = 0; i < s.bag.length; i++) {
    if (s.bag[i].slot !== 0) continue;
    assert(g.equip(i));
    if (available()) return;
    assert(g.equip(i));
  }
  assert.fail("Expected two weapons with compatible seals after the campaign");
}
async function souls({ page, ready, enter, save, errors, check, loc }) {
  const before = await save(),
    donors = H.donors(before, 0);
  assert(donors.length > 0);
  const from = before.bag.indexOf(donors[0]);
  assert(from >= 0);
  await enter("$i", "tab:7", "soulPick:0");
  const fits = () => page.locator("#content").evaluate((n) => n.scrollHeight <= n.clientHeight + 1);
  assert.equal(await page.locator(".seal-track").count(), 3);
  assert.equal(await page.locator(".seal-pick").count(), 12);
  await enter("soulReceive", "soulDonor:0");
  await check("souls-transfer");
  assert(await fits());
  assert.deepEqual((await save()).heritage, before.heritage);
  await enter("$Escape", "soulReceive", "soulDonor:0", "soulOK");
  const swapped = await save();
  assert.equal(swapped.equip[0].soul, donors[0].soul);
  assert.equal(swapped.bag[from].soul, before.equip[0].soul);
  assert.deepEqual(swapped.heritage.ore, before.heritage.ore);
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("soulAsk");
  assert(await fits());
  await check("souls-rank");
  await enter("$Escape", "$ArrowDown");
  assert.equal(await loc("soulPick:4").getAttribute("aria-pressed"), "true");
  await enter("soulAsk", "soulOK", "soulPick:10", "soulAsk", "soulOK");
  const used = await save();
  assert.equal(used.heritage.ore[0], before.heritage.ore[0] - 1);
  assert.equal(used.heritage.ore[2], before.heritage.ore[2] - 1);
  assert.deepEqual(used.heritage.active, [0, 4, 10]);
  await check("souls-short");
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter("tab:5", "kitPick:1", "kitWrite", "tab:7", "soulPick:1", "soulAsk", "soulOK");
  assert.deepEqual((await save()).heritage.active, [0, 4, 10]);
  await loc("soulPick:1").click({ button: "right" });
  assert.deepEqual((await save()).heritage.active, [1, 4, 10]);
  await check("souls-table");
  await enter("tab:5", "kitPick:1", "kitWhole:0");
  assert(await loc("kitEdit:confirm").isDisabled());
  await enter("kitWhole:1", "kitEdit:confirm", "kitApply");
  const again = await save();
  assert.deepEqual(again.heritage.active, [0, 4, 10]);
  await page.reload();
  await ready();
  assert.deepEqual((await save()).heritage, again.heritage);
  await enter("$k", "yard", "practiceMode:1", "practiceStart");
  await ready();
  await page.waitForSelector("#soulTrack > div");
  assert.equal(await page.locator("#soulTrack > div").count(), 3);
  await page.setViewportSize({ width: 960, height: 600 });
  const clear = () =>
    page.evaluate(() => {
      const a = document.getElementById("soulTrack").getBoundingClientRect();
      return ["wallWatch", "drillScore", "focusFoe", "vitals"].every((id) => {
        const b = document.getElementById(id).getBoundingClientRect();
        return !b.width || a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
      });
    });
  await enter("$Tab", "$q");
  await page.waitForSelector("#soulTrack > div:nth-child(3):not(.ready)");
  assert(await clear());
  await check("souls-cooldown");
  await page.keyboard.down("j");
  try {
    await page.waitForSelector("#soulTrack > div:first-child:not(.ready)");
  } finally {
    await page.keyboard.up("j");
  }
  await enter("$i", "tab:7", "soulPick:0");
  assert(await loc("soulSet").isDisabled());
  await enter("$Escape", "$t");
  const log = await page.locator(".soul-awards").textContent();
  assert.match(log, /回猎\s*×\s*[1-9]/);
  assert.match(log, /雪葬\s*×\s*[1-9]/);
  assert.match(log, /伤害\s*[1-9]/);
  await check("souls-damage");
  assert(await fits());
  await enter("home");
  await ready();
  assert(!(await page.isVisible("#soulTrack")));
  assert.deepEqual((await save()).heritage, again.heritage);
  await enter("$F4", "wallGo");
  await ready();
  await page.waitForSelector("#wallWatch");
  assert(await clear());
  await check("souls-gates");
  await enter("$t", "home");
  await ready();
  assert.deepEqual(errors, []);
  console.log(
    "PASS physical soul exchange, costs, desktop controls, saved seals, cooldown HUD, practice and siege",
  );
}
module.exports = { souls, prepare };
