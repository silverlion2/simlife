"use strict";
// Use normal town inventory and wages. The only instrumentation observes
// the active viewport and simulation state, never awards or moves a unit.
const assert = require("node:assert/strict");
const { run } = require("./homecoming");
const Book = require("../../js/frost/grainbook");
const F = require("../../js/frost/model");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const farm = process.argv.includes("--farm");
const C = require("../../js/frost/civic"),
  B = require("../../js/frost/borough");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
async function test({ context, origin, key, open, ready, saved, check, shot }) {
  const g = run(),
    s = g.s;
  const ops = farm ? Book.homestead(s) : Book.site(s),
    at = ops.at(-1).at,
    fee = B.quote(s, ops).payment;
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    [key, s]
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const draw = FrostSouth.draw;
    FrostSouth.draw = (v, dt) => {
      window.south = v.south;
      draw(v, dt);
    };
  });
  const press = (k) => p.keyboard.press(k);
  const frame = () =>
    p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const snap = async (name) => {
    await frame();
    check();
    await shot(p, name);
    const clipped = await p
      .locator(
        ".sq-cardbox,.sq-cardbox main,.gd-ledgers,.gd-top,.gd-calendar,.gd-stock,.gd-choices,.gd-day,.gd-store,.gd-policy,.gd-mast,.gd-dispatch,.gd-days,.gd-intro,.gd-night,.gd-keys,.gd-choices button,.sq-cardbox footer"
      )
      .evaluateAll((els) =>
        els
          .filter((el) => {
            const z = el.getBoundingClientRect();
            return (
              z.width &&
              (z.left < -0.5 ||
                z.top < -0.5 ||
                z.right > innerWidth + 0.5 ||
                z.bottom > innerHeight + 0.5 ||
                el.scrollWidth > el.clientWidth + 1)
            );
          })
          .map((el) => [el.className, el.clientWidth, el.scrollWidth])
      );
    assert.deepEqual(clipped, [], name + " has clipped controls " + JSON.stringify(clipped));
  };
  const sq = (cmd) =>
    p
      .locator('[data-sq="' + cmd + '"]:visible')
      .first()
      .click({ timeout: 19000 });
  const tile = (data) => data.civic.south?.tiles.find((t) => t.at === at);
  await press("F6");
  await p.waitForFunction(() => window.south?.docks);
  await press("y");
  await snap("site");
  await sq(farm ? "grainFarm" : "grainPlan");
  await snap("plot");
  assert.equal(tile(await saved(p)), undefined);
  await press("Control+z");
  await press("Control+y");
  await press("Enter");
  await sq("build");
  await snap("empty");
  const built = await saved(p);
  assert.equal(tile(built).k, 20);
  assert.deepEqual(
    built.stock,
    s.stock.map((n, i) => n - fee[i])
  );
  const controls = p.locator(".sq-cardbox main");
  console.log(
    "Ledger dimensions",
    await controls.evaluate((e) => [e.clientWidth, e.clientHeight, e.scrollHeight])
  );
  if (farm) {
    await sq("grainWard");
    await sq("submitWard");
    await snap("repair");
    await sq("grainEdit:plan,2");
    await sq("grainSign");
    const start = await saved(p);
    assert.deepEqual(Book.policy(tile(start)), { plan: 2, dest: 0, keep: 0 });
    assert.equal(start.buildings.find((b) => b.type === 2).site, 3);
    await snap("sow");
    const dt = await p.evaluate(() => Math.ceil(window.south.view.game.period * 5000));
    await p.clock.setFixedTime(s.time + 14 * dt);
    await p.waitForFunction(() => window.south.view.game.s.civic.day >= 14);
    const then = await p.evaluate(() => window.south.view.game.s);
    assert.equal(then.civic.last.hungry + then.civic.south.last.unhealthy, 0);
    assert.equal(then.civic.south.last.served, 2);
    assert.equal(then.civic.south.last.lit, 0);
    await snap("reserve");
    await sq("grainVisit:" + at);
    await snap("farm");
    await press("Home");
    await press("h");
    await snap("lanes");
    return;
  }
  await sq("grainMove:0,5");
  await sq("grainMove:0,-1");
  await sq("grainMove:0,1");
  await sq("grainMove:1,1");
  const full = await saved(p);
  assert.equal(tile(full).loaves, 5);
  assert.equal(tile(full).brine, 1);
  assert.equal(full.civic.goods[1], built.civic.goods[1] - 5);
  assert.equal(full.civic.goods[6], built.civic.goods[6] - 1);
  assert(await p.locator('[data-sq="grainMove:2,1"]').isDisabled());
  await sq("grainEdit:plan,2");
  await sq("grainEdit:dest,1");
  await sq("grainEdit:keep,1");
  await sq("grainDay:2");
  await snap("draft");
  assert.equal(tile(await saved(p)).plan, undefined);
  await sq("grainReset");
  assert(await p.locator('[data-sq="grainSign"]').isDisabled());
  await sq("grainEdit:plan,2");
  await sq("grainEdit:dest,1");
  await snap("order");
  await sq("grainSign");
  const signed = await saved(p);
  assert.deepEqual(Book.policy(tile(signed)), { plan: 2, dest: 1, keep: 0 });
  const dates = Book.week(signed, F.route(signed), at, null);
  await snap("signed");
  await press("o");
  await snap("common");
  await press("y");
  await sq("grainVisit:" + at);
  await snap("route");
  const to = dates[0].runs[0].to;
  await sq("grainSee:" + to);
  assert.equal(await p.evaluate(() => window.south.path), 20);
  await snap("recipient");
  await press("y");
  const duration = await p.evaluate(() => Math.ceil(window.south.view.game.period * 5000));
  for (let j = 0; j < dates.length; j++) {
    await p.clock.setFixedTime(s.time + (j + 1) * duration);
    await p.waitForFunction((n) => window.south.view.game.s.civic.day >= n, j + 1);
    const result = await p.evaluate(() => window.south.view.game.s);
    assert.equal(result.civic.day, dates[j].day);
    assert.equal(B.larder.food(tile(result)), dates[j].stock);
    assert.deepEqual(B.larder.stats(tile(result)), dates[j].delivered);
    assert.equal(result.civic.goods[1] + result.civic.goods[6], dates[j].reserve);
    if (j === 0 || j === 3 || j === 6) await snap("night-" + (j + 1));
  }
  await press("Escape");
  await press("F6");
  await frame();
  check();
}
desktop("larder-" + width + (farm ? "-farm" : ""), test, { width, height, timeout: 85000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
