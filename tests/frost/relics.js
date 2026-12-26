"use strict";
// The desktop path earns all test materials in regular company battles.
// Use a fresh clock for the portable save and freeze supply during comparison.
const assert = require("node:assert/strict");
const R = require("../../js/frost/relics");
function prepare(g) {
  const s = g.s;
  for (const [i, l, n] of [
    [0, 1, 10],
    [2, 1, 10],
    [3, 1, 10],
    [1, 1, 10],
    [1, 2, 32],
  ]) {
    assert(R.configure(g, i, l, [0, 1, 0]));
    assert.equal(g.advance(s.time + Math.ceil(g.period * 1000 * n)), n);
    assert(R.stop(g, i));
  }
  assert.equal(s.relics.sites[1].best, 2);
  s.paused = true;
}
async function journey({ page, ready, enter, save, check, loc, original }) {
  await enter("$p", "reliquary", "digSite:1", "digForge:0", "digWear", "digRank");
  assert(await loc("digWear").isDisabled(), "preview of the next rank can't remove the equipped charm");
  await enter("digForge:1", "digForm:1", "digWear", "digLevel:3", "digWay:0,2");
  const s = await save(),
    r = s.relics.sites[1];
  assert.equal(s.relics.active, 1);
  assert.equal(r.tier, 2);
  assert.equal(r.form, 1);
  assert.equal(r.level, 2, "orders stay in the editor");
  assert.equal(original.relics.sites[1].shards - r.shards, 44);
  assert.equal(original.company.loot[1] - s.company.loot[1], 29);
  assert.equal(original.stock[3] - s.stock[3], 1);
  assert(
    await page.evaluate(() => {
      const vistas = [...document.querySelectorAll(".relic-vista")];
      return (
        vistas.length === 5 &&
        vistas.every(
          (el) =>
            el.dataset.route === el.dataset.region &&
            el.getContext("2d").getImageData(21, 42, 1, 1).data[3] > 240,
        )
      );
    }),
    "all route backgrounds rendered",
  );
  await check("relic-orders");
  await enter("digInspect", "digMove");
  await check("relic-belfry");
  await enter("$Escape", "digStart");
  const current = await save();
  assert(!current.paused);
  assert.deepEqual(current.relics.sites[1].ways, [2, 1, 0]);
  assert.equal(current.relics.sites[1].level, 3);
  // Pause in a regular encounter even on slow software WebGL.
  await page.waitForSelector('#partyStage[data-search]:not([data-search="0"])');
  await enter("pauseParty");
  assert((await save()).paused);
  await page.evaluate(async () => {
    const image = FrostSentries.request();
    await image.decode();
    if (!/^data:image\/(?:png|webp);base64,/.test(image.src) || image.naturalWidth !== 3840)
      throw Error("Missing portable sentry sheet");
  });
  await check("relic-expedition");
  await page.reload();
  await ready();
  await enter("$i", "tab:0", "reliquary");
  assert(await loc("digForm:1").evaluate((b) => b.classList.contains("active")));
  assert((await save()).relics.sites[1].running);
  await page.setViewportSize({ width: 960, height: 600 });
  await enter("digForm:0", "digWear", "digStop");
  assert.equal((await save()).relics.sites[1].form, 0);
  await check("relic-gear");
  await enter("digBack", "$Escape", "$k", "yard", "practiceZone:0", "practiceMode:5", "practiceStart");
  await ready();
  await page.waitForSelector("#soulTrack .relic-clock");
  await enter("$j");
  await page.waitForFunction(() => {
    const text = document.querySelector("#drillScore dd:last-child")?.textContent;
    return text && text.split("/").every((n) => Number(n) > 0);
  });
  await check("relic-training");
  await enter("$t", "home");
  await ready();
  const done = await save();
  assert.equal(done.relics.active, 1);
  assert.equal(done.relics.sites[1].running, false);
  assert.equal(done.stock[3], s.stock[3], "a drill grants no extra campaign loot");
  console.log("Relic forge, preview isolation, supply and collision drill OK");
}
module.exports = { prepare, journey };
