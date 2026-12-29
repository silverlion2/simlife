"use strict";
// Use the PC controls from the starting pavement through a reload. The
// profile has three earned trophies and enough supplies for both upgrades.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const S = require("../../js/frost/flagstaff");
const desktop = require("./pc-fixture");

async function verify({ context, key, origin, open, ready, saved, shot, check }) {
  const s = F.initial(Date.now());
  Object.assign(s, { sound: false, wins: [1, 1, 1], best: 1 });
  Object.assign(s.moot, {
    wins: [1, 1, 1],
    best: [3, 2, 3],
    high: [1, 1, 1],
    colors: [1, 2, 4],
    marks: 11,
    learned: 273,
  });
  s.pennants.cloth = 4;
  const restore = (record) => F.load(JSON.stringify(record), record.time);
  assert.deepEqual(restore(s), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  const button = (name) => p.locator('#content button[data-act="' + name + '"]:visible').first();
  const click = (name) => button(name).click();
  const press = (key) => p.keyboard.press(key);
  const selected = async (name) =>
    assert.equal(await button(name).getAttribute("aria-pressed"), "true", name);
  const fit = async (label) => {
    const affected = await p
      .locator(".staff-hall button:visible, #content, #mannequin")
      .evaluateAll((list) =>
        list
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.x < 0 ||
              r.y < 0 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              r.width < 24 ||
              r.height < 24 ||
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1
            );
          })
          .map((el) => el.id || el.dataset.act || el.className)
      );
    assert.deepEqual(affected, [], "all controls and model fit on PC");
    await shot(p, label);
  };

  await shot(p, "01-foundation");
  // This point is on the actual unclaimed compass at 960 x 600.
  await p.mouse.click(593, 434);
  await selected("staffLevel:1");
  await fit("02-bench");
  await click("staffFrame:1");
  await press("Control+z");
  await selected("staffFrame:0");
  assert(await button("staffReset").isDisabled());
  await press("Control+y");
  await selected("staffFrame:1");
  await click("staffLevel:3");
  assert(await button("staffApply").isDisabled());
  await press("Escape");
  assert.deepEqual((await saved(p)).flagstaff, S.initial());

  await press("Shift+t");
  await click("flagstaff");
  await selected("staffFrame:0");
  await click("staffFrame:1");
  await click("staffBase:1");
  await click("staffMetal:2");
  await click("staffUndo");
  await selected("staffMetal:0");
  await click("staffRedo");
  await selected("staffMetal:2");
  await click("staffTab:1");
  await click("staffDye:1");
  await click("staffCut:1");
  await click("staffCrest:1");
  await fit("03-tailor");
  await click("staffView:2");
  await selected("staffView:2");
  await fit("04-storm");
  await click("staffCrest:1");
  await selected("staffView:-1");
  await press("Control+z");
  await selected("staffCrest:0");
  await press("Control+Shift+z");
  await selected("staffCrest:1");
  await click("staffApply");
  const first = await saved(p);
  assert.deepEqual(first.flagstaff, {
    ...S.initial(),
    level: 1,
    frame: 1,
    base: 1,
    metal: 2,
    dye: 1,
    cut: 1,
    crest: 1,
  });
  assert.deepEqual(first.stock, s.stock);
  assert(await button("staffApply").isDisabled());
  await click("staffBack");
  await click("flagstaff");
  await selected("staffFrame:1");

  await click("staffLevel:2");
  await click("staffTab:2");
  assert(await button("staffSlot:2").isDisabled());
  await click("staffPlace:2");
  await click("staffSlot:1");
  await click("staffPlace:1");
  await fit("05-gallery");
  await click("staffApply");
  const second = await saved(p);
  assert.equal(second.moot.marks, 10);
  assert.equal(second.pennants.cloth, 3);
  assert.deepEqual(S.display(second), [2, 1]);

  await p.setViewportSize({ width: 1440, height: 900 });
  await click("staffLevel:3");
  await click("staffSlot:2");
  await click("staffPlace:0");
  await click("staffTab:0");
  await click("staffFrame:2");
  await click("staffBase:2");
  await click("staffMetal:1");
  await click("staffTab:1");
  await click("staffDye:2");
  await click("staffCrest:2");
  await click("staffCut:2");
  await click("staffTab:2");
  await fit("06-crown");
  await click("staffApply");
  const last = await saved(p);
  assert.deepEqual(restore(last), last);
  assert.deepEqual(last.flagstaff, {
    ...S.initial(),
    level: 3,
    frame: 2,
    base: 2,
    metal: 1,
    dye: 2,
    cut: 2,
    crest: 2,
    exhibits: [2, 1, 0],
  });
  assert.equal(last.pennants.cloth, 0);
  assert.equal(last.moot.marks, 4);
  assert.deepEqual(last.stock, [57, 42, 6, 0, 56]);
  await click("examine");
  await press("ArrowRight");
  await press("l");
  await press("+");
  assert.notEqual(await p.textContent(".staff-hall output"), "100%");
  await press("0");
  assert.equal(await p.textContent(".staff-hall output"), "100%");
  await fit("07-showcase");
  await press("Escape");
  await press("Escape");
  await shot(p, "08-square");
  await p.reload();
  await ready(p);
  assert.deepEqual((await saved(p)).flagstaff, last.flagstaff);
  await p.mouse.click(889, 567);
  await selected("staffLevel:3");
  await selected("staffFrame:2");
  await click("staffTab:2");
  await selected("staffPlace:2");
  await click("staffSlot:1");
  await selected("staffPlace:1");
  await click("staffSlot:2");
  await selected("staffPlace:0");
  await fit("09-restored");
  check();
}

if (require.main === module)
  desktop("flagstaff", verify, { width: 960, height: 600 }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = verify;
