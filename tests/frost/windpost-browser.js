"use strict";
const { world, hunt, cape, clear, roundTrip, F, M, P } = require("./hunt-fixture");
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
async function play({ open, origin, key, context, check, ready, shot, act, saved }) {
  const p = await open(context, "empty");
  const sign = p.locator("#windSign");
  const see = (screen) => p.locator('#window[data-page="' + screen + '"]:visible').waitFor();
  const press = (k) => p.keyboard.press(k);
  const click = (id) => act(p, id);
  async function checkSize(label) {
    const result = await p.evaluate(() => {
      const errors = [];
      const cards = [
        ...document.querySelectorAll(
          "#content,.wp-letter,.wp-page,.wp-task,.wp-head,.wp-path,.wp-letter button,.wp-prize,.wp-letter footer"
        ),
      ];
      const box = document.querySelector("#content").getBoundingClientRect();
      for (const el of cards) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (
          el.scrollWidth - el.clientWidth > 2 ||
          el.scrollHeight - el.clientHeight > 2 ||
          r.left < box.left - 2 ||
          r.right > box.right + 2 ||
          r.bottom > box.bottom + 2 ||
          r.top < box.top - 2
        )
          errors.push([
            el.dataset.act || el.className || el.tagName,
            Math.round(r.width),
            Math.round(r.height),
            el.scrollWidth,
            el.scrollHeight,
          ]);
      }
      return errors;
    });
    assert.deepEqual(result, []);
    await shot(p, label);
  }
  async function arrive(s) {
    await p.goto(origin + "empty");
    s.sound = false;
    s.time = Date.now();
    roundTrip(s);
    await p.evaluate(
      ({ s, key }) => {
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", "fast");
        localStorage.setItem("frost.tutorial", "true");
      },
      { s, key }
    );
    await p.goto(origin);
    await ready(p);
    await sign.waitFor();
    check();
  }
  await arrive(F.initial(0));
  await shot(p, "square");
  await sign.click();
  await see("windpost");
  await checkSize("first");
  await click("wpSize");
  await press("Escape");
  await p.locator('#windSign[data-size="small"]').waitFor();
  await press("Shift+m");
  await see("windpost");
  await click("wpSize");
  await click("wpTask:0");
  await see("pennants");
  await click("pennant:1");
  await click("wpBack");
  await see("windpost");
  assert.equal(P.order(await saved(p)), 1);
  await click("wpTask:1");
  await see("flagstaff");
  await click("staffApply");
  await click("staffBack");
  await see("windpost");
  await checkSize("prepared");
  await click("courier");
  await see("courier");
  await click("flyBack");
  await see("windpost");
  await click("wpTask:2");
  await see("moot");
  assert.equal(await p.locator('[data-act="mhFlag:1"]').getAttribute("aria-pressed"), "true");
  await press("Escape");
  const knight = world();
  Object.assign(knight.s, await saved(p));
  knight.g = new F.World(knight.s);
  hunt(knight.g);
  await arrive(knight.s);
  await sign.click();
  await see("windpost");
  await checkSize("reply");
  const a = await saved(p);
  assert.equal(a.moot.marks, 1);
  await click("wpReply:0");
  await checkSize("sealed");
  const b = await saved(p);
  assert.equal(b.moot.marks, 2);
  assert.equal(b.moot.letters, 1);
  await click("wpPage:1");
  await click("wpTask:1");
  await see("moot");
  assert.equal(await p.locator('[data-act="mhZone:1"]').getAttribute("aria-pressed"), "true");
  await p.reload();
  await ready(p);
  assert.equal((await saved(p)).moot.marks, 2);
  await press("Shift+m");
  await see("windpost");
  await checkSize("second");
  const full = cape();
  clear(full.g);
  full.g.home();
  const { s } = full;
  s.flagstaff.level = 3;
  for (let i of [0, 1]) {
    s.roost.wins[i] = 1;
    s.roost.stars[i] = 3;
    s.roost.score[i] = 6080;
  }
  await arrive(s);
  await sign.click();
  for (const i of [0, 1, 2]) {
    await see("windpost");
    if (i !== 0) await click("wpPage:" + i);
    await click("wpReply:" + i);
    await checkSize("complete-" + i);
  }
  const finish = await saved(p);
  assert.equal(finish.moot.letters, 3);
  assert.equal(finish.moot.marks, s.moot.marks + 3);
  assert(finish.pennants.cloth >= s.pennants.cloth + 2);
  roundTrip(finish);
  await click("wpMarket");
  await see("moot");
  await click("mhItem:0");
  await click("mhFit");
  await click("mhSlot:1");
  assert((await p.textContent(".as-plan")).includes("免加收"));
  await p.reload();
  await ready(p);
  await press("Shift+m");
  await see("windpost");
  assert.equal(await p.locator('[data-act^="wpReply:"]').count(), 0);
  await checkSize("answered");
  check();
  console.log(
    "PASS introduction, direct links, prepared hunt, three posted replies and permanent postmark"
  );
}
desktop(wide ? "windpost-wide" : "windpost", play, wide ? { width: 1440, height: 900 } : {}).catch(
  (err) => {
    console.error(err);
    process.exitCode = 1;
  }
);
