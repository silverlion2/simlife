"use strict";
const assert = require("node:assert/strict");
function prepare(g) {
  const { bastion: o, company } = g.s;
  o.wins[0] = 1;
  o.best[0] = 775;
  o.shells = 4;
  company.loot = [6, 6, 6, 6];
}
async function verify({ page, ready, enter, press, save, check, loc }) {
  const before = await save();
  const cursor = async () => Number(await page.inputValue("#bolt-track"));
  const seek = async (pos) =>
    page.locator("#bolt-track").evaluate((el, n) => {
      el.value = String(n);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, pos);
  const fits = async () => page.locator("#content").evaluate((c) => c.scrollHeight - c.clientHeight);
  await enter("$F4", "wallSlot:0");
  await check("windlass-stock");
  await enter("wallRack");
  await check("windlass-range");
  assert((await fits()) <= 1, "range must fit");
  await press("Space");
  await page.waitForFunction(() => Number(document.querySelector("#bolt-track").value) > 12);
  await press("Space");
  assert((await cursor()) > 0);
  await press("r");
  assert.equal(await cursor(), 0);
  await press("Period");
  assert((await cursor()) > 0);
  await press("Comma");
  assert((await cursor()) < 50);
  await enter("wallDrill:1", "$h");
  assert.match(await page.innerText("#bolt-status"), /命中 1/);
  await enter("wallArrow:1");
  await seek(1000);
  assert.match(await page.innerText("#bolt-damage"), /未命中/);
  await check("windlass-evade");
  await enter("wallDrill:0");
  await seek(565);
  await check("windlass-column");
  await seek(1000);
  assert.match(await page.innerText("#bolt-status"), /命中 3/);
  await enter("wallOrder", "wallDecline");
  assert.deepEqual((await save()).bastion, before.bastion);
  await enter("wallOrder", "wallArrow:2");
  assert.equal(await loc("wallForged").count(), 0);
  await seek(822);
  await enter("wallLens:2", "examine", "detail:1");
  await check("windlass-tether");
  await enter("$Escape", "wallDrill:2");
  await seek(782);
  await check("windlass-boss");
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("wallOrder");
  await check("windlass-order");
  assert((await fits()) <= 1, "smith order must fit");
  assert.deepEqual((await save()).bastion, before.bastion);
  await enter("wallForged");
  assert(await loc("wallSelect").isDisabled());
  assert.equal((await save()).bastion.shells, 2);
  assert.deepEqual((await save()).bastion.rack, { forged: 2, load: [2, 0, 0] });
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter(
    "wallWorkshop",
    "wallSlot:1",
    "wallType:0",
    "wallEquip",
    "wallRack",
    "wallArrow:2",
    "wallSelect",
  );
  assert.equal((await save()).bastion.shells, 2);
  await enter("wallArrow:1", "wallOrder", "wallForged");
  const final = await save();
  assert.equal(final.bastion.shells, 1);
  assert.deepEqual(final.bastion.rack, { forged: 3, load: [2, 1, 0] });
  // The concurrent moon-sand expedition is still running while the
  // player is in the range. Verify debit and passive income separately.
  const [amber, steel, sand, pearl] = final.company.loot;
  assert.deepEqual([amber, steel, pearl], [2, 2, 4]);
  assert(sand >= before.company.loot[2]);
  await page.reload();
  await ready();
  assert.deepEqual((await save()).bastion, final.bastion);
  await enter("$F4");
  await check("windlass-gates");
  await enter("wallRank:1", "wallGo");
  await ready();
  await check("windlass-field");
  console.log("PASS desktop ballista firing, replays, single-purchase fitting and restoration");
}
module.exports = { verify, prepare };
