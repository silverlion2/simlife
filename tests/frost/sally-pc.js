"use strict";
// Use normal town inventory and wages. The only instrumentation observes
// the active viewport and simulation state, never awards or moves a unit.
const assert = require("node:assert/strict");
const { city, beginner } = require("./sally-run");
const F = require("../../js/frost/model");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small"),
  full = process.argv.includes("--full");
const initial = process.argv.includes("--initial");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
async function test({ context, origin, key, open, ready, saved, check, shot }) {
  const s = initial ? F.initial(Date.now()) : (small ? beginner() : city()).s;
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
        ".ss-core,.ss-inn,.ss-info,.ss-banner,.ss-unit,.ss-bottom,.ss-command,.ss-line,.ss-veil article,.sq-top,.sq-cardbox,.sq-cardbox main"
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
  const act = (cmd) =>
    p
      .locator('[data-sally="' + cmd + '"]')
      .first()
      .click({ timeout: 10000 });
  await press("F6");
  await p.waitForFunction(() => window.south?.docks);
  await snap("district");
  await press("F5");
  if (initial) {
    await snap("founding");
    await sq("quarterPlan");
    await snap("charter");
    assert.equal((await saved(p)).civic.south, null);
    await press("Enter");
    await snap("invoice");
    await sq("build");
    await snap("before-hire");
    await sq("swapWard");
    await snap("swap");
    await sq("submitWard");
    assert.equal((await saved(p)).buildings.find((b) => b.type === 2).site, 3);
    await sq("enlist");
    await snap("enlist");
    await sq("submitWard");
    await snap("hired");
    const signed = await saved(p);
    assert.equal(signed.civic.edict.ready, 0);
    // The ordinary expedition timer pays the first two wages. No
    // reserve, favor or troops are added by the fixture.
    const span = await p.evaluate(() => Math.ceil(5000 * window.south.view.game.period));
    await p.clock.setFixedTime(s.time + span);
    await p.waitForFunction(() => window.south.view.game.s.civic.edict.ready === 1);
    await snap("one");
    await p.clock.setFixedTime(s.time + 2 * span);
    await p.waitForFunction(() => window.south.view.game.s.civic.edict.ready === 2);
  }
  await snap("choices");
  await p.locator('[data-sq="garrison:1"]').click({ timeout: 10000 });
  await p.waitForSelector("#sallyHud", { timeout: 10000 });
  await snap("plan");
  await press("F1");
  await snap("manual");
  await press("Escape");
  await press("c");
  await snap("tower");
  await press("Home");
  if (full) {
    // Move a carpenter using a projected ground click, then restore
    // the regular formation without resetting resources or cooldowns.
    const spot = async (at) => {
      const pt = await p.evaluate((at) => {
        const pos = FrostBorough.point(at);
        return Art.survey.project(window.south, pos.x, pos.z);
      }, at);
      await p.mouse.click(pt.x, pt.y);
    };
    await press("2");
    const previous = await p.evaluate(() => window.south.sally.r.guards[1].at);
    const square = small || initial ? 46 : 44;
    await spot(square);
    assert.equal(await p.evaluate(() => window.south.sally.r.guards[1].at), square);
    await spot(previous);
    assert.equal(await p.evaluate(() => window.south.sally.r.guards[1].at), previous);
    await press("1");
    await press("t");
    for (const wave of [1, 2, 3]) {
      await press("Space");
      await p.waitForFunction(() => window.south.sally.r.phase === "live");
      await p.waitForFunction(() => window.south.sally.r.clock > 2.4);
      await press("Space");
      await snap("attack-" + wave);
      const stopped = await p.evaluate(() => window.south.sally.r.time);
      await frame();
      assert.equal(await p.evaluate(() => window.south.sally.r.time), stopped);
      await press("Space");
      await p.waitForFunction(() => window.south.sally.r.phase !== "live", null, { timeout: 155000 });
      await snap("report-" + wave);
    }
    await p.waitForSelector(".ss-veil article.ss-report");
    const end = await saved(p);
    assert.equal(end.civic.sally.wins[0], 1);
    assert.deepEqual(F.load(JSON.stringify(end), end.time), end);
    await act("again:2");
    await p.waitForFunction(() => window.south.sally.r.rank === 2);
    await snap("second");
  }
  await press("Space");
  await frame();
  await press("Space");
  await snap("pause");
  await act("gate");
  await snap("open");
  await press("v");
  await snap("aid");
  await press("Escape");
  await press("Escape");
  await snap("leave");
  await act("return");
  await snap("back");
  assert(await p.locator("#southHud").isVisible());
  assert(await p.locator("#sallyHud").isHidden());
  const latest = await saved(p);
  assert.deepEqual(F.load(JSON.stringify(latest), latest.time), latest);
  if (full) assert.equal(latest.civic.sally.wins[0], 1);
  await press("F6");
  await frame();
  check();
}
desktop("sally-" + width + (initial ? "-start" : ""), test, { width, height, timeout: 90000 }).catch(
  (e) => {
    console.error(e);
    process.exitCode = 1;
  }
);
