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
  await enter("loomRemove", "$Escape");
  assert.equal((await save()).bastion.device, n);
  await enter("loomRemove", "loomClear");
  assert.equal((await save()).bastion.device, 0);
  await press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "PASS heraldry editing, assignment, invalid and valid imports, undo, preview, save and removal",
  );
}
module.exports = { loom };
