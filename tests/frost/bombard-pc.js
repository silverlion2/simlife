"use strict";
// Use normal town inventory and wages. The only instrumentation observes
// the active viewport and simulation state, never awards or moves a unit.
const assert = require("node:assert/strict");
const { town } = require("./sally-run");
const F = require("../../js/frost/model");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const C = require("../../js/frost/civic"),
  B = require("../../js/frost/borough");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
async function test({ context, origin, key, open, ready, saved, check, shot }) {
  const g = town(),
    s = g.s;
  assert(C.trade(g, 2, 5, C.quote(s.civic, 2).buy));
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
        ".ss-core,.ss-inn,.ss-info,.ss-banner,.ss-unit,.ss-bottom,.ss-command,.ss-line,.ss-veil article,.sq-top,.sq-cardbox,.sq-cardbox main,.fy-ledger,.fy-lot,.ss-yard,.ss-rounds,.ss-yard button,.fy-job"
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
  await press("p");
  await snap("start");
  await sq("yardPlan");
  await snap("preview");
  assert(!(await saved(p)).civic.south.tiles.some((t) => t.k === 19));
  await press("Enter");
  await sq("build");
  await snap("first");
  const built = await saved(p);
  assert.equal(built.civic.south.tiles.filter((t) => t.k === 19).length, 1);
  assert.deepEqual(
    built.stock,
    s.stock.map((n, i) => n - B.types[19].cost[i])
  );
  await sq("lot:0");
  await sq("lot:2");
  await sq("lot:1");
  await snap("orders");
  await sq("lot:5");
  const credit = await saved(p);
  assert.equal(credit.civic.goods[5], s.civic.goods[5]);
  assert.equal(credit.company.loot[0], s.company.loot[0]);
  await sq("lot:1");
  const issued = await saved(p);
  assert.equal(issued.company.loot[0], s.company.loot[0] - 1);
  assert.deepEqual(
    issued.civic.engine.queue.map((j) => j.kind),
    [0, 2, 1]
  );
  const span = await p.evaluate(() => Math.ceil(5000 * window.south.view.game.period));
  await p.clock.setFixedTime(s.time + span);
  await p.waitForFunction(() => window.south.view.game.s.civic.engine.queue[0]?.progress === 1);
  await snap("progress");
  assert(await p.locator('[data-sq="lot:3"]').isDisabled());
  await p.clock.setFixedTime(s.time + 8 * span);
  await p.waitForFunction(() => !window.south.view.game.s.civic.engine.queue.length);
  await snap("supplied");
  await press("F5");
  await snap("ready");
  await sq("garrison:1");
  await p.waitForSelector(".ss-yard");
  await snap("plan");
  const project = (i, j) =>
    p.evaluate(
      ([i, j]) => {
        const pos = FrostBorough.point(FrostBorough.index(i, j));
        return Art.survey.project(window.south, pos.x, pos.z);
      },
      [i, j]
    );
  const aim = async (i, j) => {
    const pt = await project(i, j);
    assert(pt.x > 0 && pt.y > 0 && pt.x < width && pt.y < height);
    await p.mouse.move(pt.x, pt.y);
    return pt;
  };
  const bins = () => p.evaluate(() => window.south.sally.r.ammo);
  assert.deepEqual(await bins(), [3, 2, 2]);
  await press("z");
  const t = await aim(0, 3);
  await snap("sight");
  await p.mouse.click(t.x, t.y);
  assert.deepEqual(await bins(), [3, 2, 2]);
  await p.mouse.click(t.x, t.y, { button: "right" });
  assert.equal(await p.evaluate(() => window.south.sally.shell), -1);
  await press("Space");
  await p.waitForFunction(() => window.south.sally.r.time > 0);
  await press("Space");
  await act("ammo:0");
  const dead = await aim(7, 3);
  await p.mouse.click(dead.x, dead.y);
  assert.deepEqual(await bins(), [3, 2, 2]);
  await snap("dead-zone");
  await aim(0, 3);
  await snap("lock");
  await p.mouse.click(t.x, t.y);
  const after = await saved(p);
  assert.deepEqual(after.civic.engine.used, [1, 0, 0]);
  assert.deepEqual(after.civic.engine.bins, [2, 2, 2]);
  assert.deepEqual(F.load(JSON.stringify(after), after.time), after);
  await press("Space");
  await p.waitForFunction(() => window.south.sally.r.salvos.length);
  await press("Space");
  await snap("flight");
  await press("Space");
  await p.waitForFunction(() => window.south.sally.r.zones.some((q) => q.kind === 0));
  await press("Space");
  await snap("hit");
  assert(await p.evaluate(() => window.south.sally.r.guns[0].damage > 0));
  await press("Escape");
  await act("return");
  await press("p");
  await snap("balance");
  assert.deepEqual((await saved(p)).civic.engine.used, [1, 0, 0]);
  await press("Escape");
  await press("F6");
  await frame();
  check();
}
desktop("bombard-" + width, test, { width, height, timeout: 90000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
