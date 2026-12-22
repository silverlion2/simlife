"use strict";
// Appoint the watch, give the pump a short beat, then meet each crew and
// inspect the same orders from the street. Pause the expedition just for
// the walk so that nighttime dispatch cannot change the subject mid-photo.
const assert = require("node:assert/strict");
const path = require("node:path");
async function patrol({ page, dir, ready, press, enter, save, errors, check }) {
  await page.setViewportSize({ width: 1280, height: 720 });
  const before = await save();
  assert(!before.civic.watch && !before.paused);
  await enter("$p", "pauseParty", "close", "$o", "portTab:5");
  await check("watch-office");
  await enter("portWatch:-1", "portCrew:0", "portSite:0", "portStop:0");
  assert.equal((await save()).civic.watch.crews[0].end, 0);
  await enter("portCrew:1", "portSite:7", "portPost:7", "portSite:14", "portStop:14", "portDrill:1,0");
  const active = await save();
  const target = { post: 7, end: 14, rank: 1 };
  assert.deepEqual(active.civic.watch.crews[1], target);
  assert(active.civic.watch.active);
  await check("watch-route");
  await enter("portCharter");
  await check("watch-log");
  await enter("portWatch:1");
  assert(!(await save()).civic.watch.active);
  await enter("portWatch:0", "close", "$b");
  await ready();
  await press("w");
  await page.waitForSelector("#streetWatch");
  for (const [i, title] of ["铜泵水车", "巡回药房", "绞盘工车"].entries()) {
    await press("j");
    await page.waitForFunction((t) => document.getElementById("strollAct").textContent.includes(t), title);
    await page.screenshot({ path: path.join(dir, "watch-crew" + i + ".png") });
    console.log("Inspected", title);
    await press("e");
    await page.waitForSelector(".watch-ledger");
    assert.match(await page.textContent(".watch-ledger"), new RegExp(title));
    await press("Escape");
    await page.waitForSelector("#strollHud");
  }
  await press("Escape");
  await page.waitForSelector("#strollHud", { state: "hidden" });
  await press("Escape");
  await page.waitForSelector("#hud");
  await enter("$p", "pauseParty", "close");
  await page.reload();
  await ready();
  const restored = await save();
  assert(!restored.paused);
  assert.deepEqual(restored.civic.watch.crews, active.civic.watch.crews);
  assert(restored.civic.watch.active);
  assert.deepEqual(errors, []);
  console.log("PASS Watch crews, single-stop route, dispatch, drilling, street consultation, pause and save");
}
module.exports = { patrol };
