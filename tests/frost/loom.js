"use strict";
const assert = require("node:assert/strict");
const H = require("../../js/frost/heraldry");
async function loom({ page, ready, enter, press, save, errors, check, loc }) {
  const before = await save();
  const panel = () => enter("$i", "tab:0", "loomOpen");
  const code = page.locator("#loomCode");
  const fits = async () => {
    const values = await page.evaluate(() => {
      const clipped = [...document.querySelectorAll(".loom button,.loom-row span")]
        .filter((o) => o.clientWidth && o.scrollWidth > o.clientWidth + 2)
        .map((o) => o.textContent);
      const all = document.querySelectorAll(".loom-division svg");
      const c = document.querySelector("#content");
      return [clipped, new Set([...all].map((o) => o.innerHTML)).size, c.scrollHeight - c.clientHeight];
    });
    assert.deepEqual(values, [[], 6, 0]);
  };
  await panel();
  await fits();
  await enter("loomsymbol:9", "loomfield:4", "loomcounter:2", "loommetal:3", "loomtrim:1");
  const original = await code.inputValue(),
    n = H.unpack(original);
  assert.deepEqual(H.read(n), { ...H.initial(), symbol: 9, field: 4, counter: 2, metal: 3, trim: 1 });
  assert.equal((await save()).bastion.device, before.bastion.device);
  await check("heraldry-cloak");
  await enter("loomsample:1", "spin:1", "loomdivision:2", "loomapply:0");
  await check("heraldry-relief");
  await press("Control+z");
  assert.equal(H.read(H.unpack(await code.inputValue())).apply, 7);
  await press("Control+y");
  assert.equal(H.read(H.unpack(await code.inputValue())).apply, 6);
  await enter("loomsample:2");
  await page.setViewportSize({ width: 960, height: 600 });
  await fits();
  await check("heraldry-flag");
  await page.setViewportSize({ width: 1366, height: 768 });
  await code.fill("broken!");
  await press("Enter");
  assert(!(await code.evaluate((i) => i.validity.valid)));
  await code.fill(original.toLowerCase());
  await press("Enter");
  await loc("loomsymbol:9").waitFor();
  assert.equal(await code.inputValue(), original);
  assert.equal((await save()).bastion.device, before.bastion.device);
  await enter("loomsample:3", "loomSave");
  let stored = await save();
  assert.equal(stored.bastion.device, n);
  assert.deepEqual(stored.equip, before.equip);
  await check("heraldry-worn");
  await enter("$Escape", "$Escape");
  await ready();
  await check("heraldry-harbor");
  await page.reload();
  await ready();
  await panel();
  assert.equal(await code.inputValue(), original);
  // Finishes are individual and free. Staging, resetting, then saving
  // must leave the chosen crest and the other gear slots intact.
  await enter("$Escape", "outfit:0", "polish:2");
  assert.equal(await loc("polish:2").getAttribute("aria-pressed"), "true");
  assert.deepEqual((await save()).equip, before.equip);
  await enter("resetFit");
  assert(await loc("applyFit").isDisabled());
  await enter("polish:2", "applyFit", "outfit:8", "polish:4", "fitFocus");
  assert.equal(await loc("polish:4").getAttribute("aria-label"), "斜纹");
  assert.equal((await save()).equip[0].imprint.polish, 2);
  assert.deepEqual((await save()).equip[8], before.equip[8]);
  await check("armory-weave");
  await enter("applyFit", "$Escape");
  await ready();
  await page.reload();
  await ready();
  await enter("$i", "tab:0", "outfit:8");
  assert.equal(await loc("polish:4").getAttribute("aria-pressed"), "true");
  await enter("outfit:0");
  assert.equal(await loc("polish:2").getAttribute("aria-pressed"), "true");
  const fitted = await save();
  assert.equal(fitted.bastion.device, n);
  assert.equal(fitted.equip[0].imprint.polish, 2);
  assert.equal(fitted.equip[8].imprint.polish, 4);
  for (let i = 1; i < 12; i++) if (i !== 8) assert.deepEqual(fitted.equip[i], before.equip[i]);
  await enter("fitFocus");
  await check("armory-hammered");
  await enter("loomOpen");
  await enter("loomRemove", "$Escape");
  assert.equal((await save()).bastion.device, n);
  await enter("loomRemove", "loomClear");
  assert.equal((await save()).bastion.device, 0);
  await press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "PASS metal and weave fitting, heraldry editing, assignment, invalid and valid imports, undo, preview, save and removal",
  );
}
module.exports = { loom };
