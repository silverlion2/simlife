"use strict";
// Opening a survey must never convert an estimate to a real warehouse.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { beginner, city, run } = require("./raid-run");
const R = require("../../js/frost/raid-combat"),
  { Q } = R,
  B = Q.B;
const Book = require("../../js/frost/grainbook");
const fine = process.argv.includes("--fine"),
  width = fine ? 1536 : 960,
  height = fine ? 960 : 540;
const maker = process.argv.includes("--town") ? city : process.argv.includes("--empty") ? run : beginner;
desktop(
  "raid-survey-" + maker.name + "-" + width,
  async ({ open, context, key, origin, ready, saved, shot, check }) => {
    const { s } = maker(),
      ops = Book.site(s),
      q = B.quote(s, ops),
      at = ops.at(-1).at;
    const p = await open(context, "empty");
    s.time = Date.now();
    await p.clock.setFixedTime(s.time);
    await p.evaluate(
      ([k, s]) => {
        localStorage.setItem(k, JSON.stringify(s));
        localStorage.setItem("frost.quality", "fast");
      },
      [key, s]
    );
    await p.goto(origin);
    await ready(p);
    const tap = (k) => p.keyboard.press(k);
    const sq = (k) =>
      p
        .locator('.sq-modal [data-sq="' + k + '"]:visible')
        .first()
        .click({ timeout: 15000 });
    const panel = (name) => p.waitForSelector('.sq-cardbox[data-name="' + name + '"]');
    const snap = async (name) => {
      await shot(p, name);
      const clipped = await p
        .locator(
          ".sq-cardbox,.sq-cardbox main,.ra-rehearse,.ra-choose,.ra-reading,.sq-cardbox footer,.ra-delay,.ra-time"
        )
        .evaluateAll((items) =>
          items
            .filter(
              (e) =>
                e.clientWidth + 1 < e.scrollWidth ||
                e.clientHeight + 1 < e.scrollHeight ||
                e.getBoundingClientRect().bottom > innerHeight + 1
            )
            .map((e) => [e.className, e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight])
        );
      assert.deepEqual(clipped, []);
    };
    await tap("F6");
    await p.waitForSelector("#southHud");
    await tap("y");
    await sq("grainPlan");
    await tap("b");
    await panel("survey");
    const expected = Q.survey(s, at, { ...(s.civic.south || B.initial()), tiles: q.tiles }),
      flight = R.rehearse(expected);
    assert.equal(await p.innerText(".ra-delay strong"), flight.time.toFixed(1) + " 秒");
    const slider = p.locator("[data-sq-clock]");
    await sq("surveyRush");
    assert.match(await p.innerText(".ra-time output"), /蓄势/);
    await snap("charge");
    if (expected.towers) {
      const post = expected.positions.at(-1);
      await p.locator('[data-raid-post="' + post.i + '"]').click();
      assert((await p.innerText(".ra-reading")).includes(B.address(post.i) + " 单塔试射"));
      await snap("arch");
      await sq("surveyTower:1");
      assert.match(await p.innerText(".ra-reading"), /当值/);
    }
    await slider.press("End");
    assert.match(await p.innerText(".ra-time output"), /撞门/);
    await snap("impact");
    await slider.press("ArrowLeft");
    assert.doesNotMatch(await p.innerText(".ra-time output"), /撞门/);
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "0");
    await tap("Space");
    await p.waitForFunction(() => +document.querySelector("[data-sq-clock]").value > 0);
    await sq("surveyTier:1");
    assert.equal(await p.innerText(".ra-delay strong"), R.rehearse(expected, 1).time.toFixed(1) + " 秒");
    await sq("surveyLocate");
    await p.waitForSelector(".sq-modal", { state: "hidden" });
    await tap("Enter");
    await panel("confirm");
    await sq("raid");
    await panel("survey");
    await tap("b");
    await panel("confirm");
    const old = await saved(p);
    assert.deepEqual(old.stock, s.stock);
    assert.deepEqual(Q.stores(old), []);
    await sq("build");
    await panel("larder");
    const now = await saved(p);
    assert.deepEqual(Q.stores(now), [at]);
    assert.deepEqual(
      now.stock,
      s.stock.map((n, i) => n - q.payment[i])
    );
    assert.deepEqual(Q.plan(now, at).route, expected.route);
    await tap("b");
    await p.waitForSelector("#window[data-page=raid]");
    assert((await p.innerText(".ra-address")).includes(B.address(at)));
    check();
    console.log("PASS draft → single tower → cart clock → one paid order → signed raid");
  },
  { width, height, timeout: 60000 }
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
