"use strict";
// Public combat, loot and lift commands seed a once-cleared first district.
// The rest of the run exercises the unmodified portable game via desktop input.
const assert = require("node:assert/strict"),
  { start, leg } = require("./descent"),
  D = require("../../js/frost/delve"),
  H = require("../../js/frost/hollows"),
  A = require("../../js/frost/arsenal");
function departed() {
  const g = start(1, 5);
  assert(D.camp(g));
  assert(leg(g, true).win);
  g.home();
  return g;
}
async function underport({ page, ready, enter, press, save, errors, check, loc, original }) {
  const d = original.delve;
  await press("F8");
  await loc("lnTab:3").waitFor();
  await check("underport");
  await enter("lnTab:2", "lnPage:1");
  await check("memoirs");
  await enter("lnTab:1");
  const seen = new Set();
  for (let i = 0; i < H.atlas.length; ++i) {
    await enter("lnGuard:" + i);
    for (let fury = 0; fury <= (i >= 3 ? 1 : 0); ++fury) {
      if (fury) await enter("lnFury");
      for (const id of new Set(H.atlas[i])) {
        await enter("lnMove:" + id);
        await page.locator(".ln-plate [data-clear]").waitFor({ state: "attached" });
        assert.equal(
          await page.locator(".ln-plate [data-clear]").getAttribute("data-clear"),
          "true",
          "dodge " + id + " phase " + fury,
        );
        assert((await page.locator(".ln-answer").innerText()).includes(H.titles[id]));
        seen.add(id);
      }
    }
    if (i === 3) await check("underport-judge");
  }
  assert.equal(seen.size, 13);
  for (let i = 0; i < 4; ++i) await enter("lnPlay:" + i);
  await page.waitForFunction(() => document.getElementById("mannequin")?.style.opacity === "");
  const ink = await page.locator("#mannequin").evaluate((c) => {
    const a = c.getContext("2d").getImageData(0, 0, c.width, Math.round(0.751 * c.height)).data;
    let n = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i] > 220) n++;
    return n;
  });
  assert(
    ink > 2200,
    "The fallen keeper should still be visible above the pedestal (" + ink + " opaque pixels)",
  );
  await enter("lnTurn:-1");
  await check("underport-wings");
  const mod = original.bag[0].imprint.mods[0];
  await enter("lnTab:3", "rwMode:0", "rwBag:0", "rwMod:0");
  await check("take-imprint");
  await enter("rwCheck");
  await check("review-imprint");
  await press("Escape");
  assert(await loc("rwCheck").isVisible());
  assert.deepEqual((await save()).bag, original.bag);
  await enter("rwCheck", "rwCommit");
  const after = await save();
  assert.equal(after.delve.wax, d.wax - 1);
  assert.deepEqual(after.bag, original.bag.slice(1));
  assert.deepEqual(after.delve.prints[mod.id], mod);
  await page.setViewportSize({ width: 960, height: 600 });
  assert.equal(await page.locator('[data-act^="rwRead:"]').count(), A.table.length);
  await check("imprints-book");
  await enter("rwUse:" + mod.id);
  await check("inscription");
  await enter("rwCheck");
  await check("review-inscription");
  await enter("rwCommit");
  const done = await save();
  assert.equal(done.delve.wax, d.wax - 2 - mod.rank);
  assert.equal(done.delve.etched, 1);
  const changed = done.equip.filter((item, i) => JSON.stringify(item) !== JSON.stringify(original.equip[i]));
  assert.equal(changed.length, 1);
  assert.deepEqual(changed[0].imprint.mods[0], mod);
  await page.reload();
  await ready();
  assert.deepEqual((await save()).delve, done.delve);
  assert.deepEqual((await save()).equip, done.equip);
  await enter("$u", "rwWorkshop", "rwMode:2", "rwRead:" + mod.id);
  await check("imprints-reloaded");
  await enter("$Escape", "$F8", "lnFloor:0", "lnVow:0", "lnVow:0", "lnStart");
  await ready();
  await press("F2");
  await ready();
  assert.equal(await page.getAttribute("#battleCam", "aria-pressed"), "true");
  await check("underport-follow");
  await press("F3");
  await page.waitForSelector("#stillHud");
  assert.equal(await page.textContent("#stillSite"), D.regions[0][0]);
  await press("Escape");
  await ready();
  assert.equal(await page.getAttribute("#battleCam", "aria-pressed"), "true");
  await press("F2");
  await ready();
  await enter("$m", "dpPick:12");
  await check("underport-bridges");
  await enter("dpNear");
  await check("underport-exit");
  await enter("close", "$z");
  assert(await loc("dpLeave").isEnabled());
  await enter("$Escape", "$t", "dpLeave");
  await check("underport-retreat");
  await enter("home");
  await ready();
  const went = await save();
  assert.equal(went.delve.retreats, 1);
  assert.equal(went.delve.wax, done.delve.wax);
  assert.deepEqual(went.delve.prints, done.delve.prints);
  assert.deepEqual(errors, []);
  console.log(
    "Underport, thirteen patterns, miniature poses, cancel, etch, archive, lift and retreat verified",
  );
}
module.exports = { departed, underport };
