"use strict";
// Run a new visit entirely through the PC controls. Speed up only the
// walk between stops, with the same small steps as the desktop game.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F } = require("./hunt-fixture");
const wide = process.argv.includes("--wide");
async function play({ open, context, origin, key, check, ready, shot }) {
  const p = await open(context, "empty");
  const press = (k) => p.keyboard.press(k);
  const button = (cmd) => p.locator('#content [data-act="' + cmd + '"]:visible').first();
  const click = (cmd) => button(cmd).click();
  const atlas = async () => {
    await press("m");
    await p.waitForSelector(".rw-chart:visible");
  };
  const outside = async () => {
    await p.waitForSelector("#veil", { state: "hidden" });
    await p.waitForSelector("#roamGuide:visible");
    await p.waitForFunction(() => window.field?.range?.time > 0);
    check();
  };
  const inspect = async (id) => {
    const size = await p.evaluate(() => {
      const content = document.querySelector("#content");
      const clips = [];
      const controls =
        ".rw-choose button,.rw-plan button,.rw-help button,.rw-filter button,.rw-journal,.rw-pin";
      for (const b of content.querySelectorAll(controls)) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (
          r.top < 0 ||
          r.left < 0 ||
          r.bottom > innerHeight + 1 ||
          r.right > innerWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1 ||
          b.scrollWidth > b.clientWidth + 1 ||
          hit?.closest("button") !== b
        )
          clips.push([b.dataset.act, b.scrollWidth - b.clientWidth, b.scrollHeight - b.clientHeight]);
      }
      return {
        clips,
        dx: content.scrollWidth - content.clientWidth,
        dy: content.scrollHeight - content.clientHeight,
      };
    });
    await shot(p, id);
    assert.deepEqual(size.clips, []);
    assert(size.dx <= 1 && size.dy <= 1, JSON.stringify(size));
  };
  const walk = async () => {
    await outside();
    return p.evaluate(() => {
      const g = window.field,
        r = g.range;
      for (let i = 0; i < 6200 && r.active; i++) g.step(0.025);
      return {
        arrived: r.arrival?.id,
        here: FrostOutlands.spot(g)?.id,
        left: r.trip?.stops.length || 0,
        active: !!r.active,
        done: g.s.range.done.slice(1).some(Boolean),
        hearth: g.s.range.hearth,
      };
    });
  };
  const s = F.initial(Date.now());
  s.sound = false;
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
  await p.evaluate(() => {
    const hud = FrostRoamUI.hud;
    FrostRoamUI.hud = function (g, ...args) {
      window.field = g;
      FrostRoamUI.hud = hud;
      return hud(g, ...args);
    };
  });
  await press("Shift+g");
  await outside();
  await atlas();
  await click("rwsite:8");
  await inspect("single");
  await click("rwAdd");
  await press("j");
  await press("1");
  await click("rwClue:20");
  await press("r");
  assert.match(await p.innerText(".rw-plan"), /寻迹/);
  assert.doesNotMatch(await p.innerText(".rw-plan"), /狼群的誓言/);
  for (const id of [1, 11, 12, 7]) {
    await click("rwsite:" + id);
    await press("r");
  }
  await click("rwHalt:0");
  assert.equal(await p.locator(".rw-plan li").count(), 6);
  assert(await button("rwAdd").isDisabled());
  await inspect("plan");
  await press("h");
  assert.equal(await p.locator(".rw-chart .rw-school").count(), 16);
  await press("r");
  await press("h");
  assert.equal(await p.locator(".rw-plan li").count(), 6);
  await press("x");
  assert.equal(await button("rwQuiet").getAttribute("aria-pressed"), "false");
  await click("rwQuiet");
  await click("rwRemove:1");
  await press("Backspace");
  assert.equal(await p.locator(".rw-plan li").count(), 4);
  await press("Enter");
  assert.deepEqual(await walk(), { arrived: 8, here: 8, left: 3, active: false, done: false, hearth: 0 });
  await atlas();
  await inspect("stop");
  await press("Enter");
  await outside();
  await p.keyboard.down("d");
  await p.waitForFunction(() => !window.field.range.active && !!window.field.range.trip);
  await p.keyboard.up("d");
  await atlas();
  assert.equal(await p.locator(".rw-plan li").count(), 3);
  await click("rwDepart");
  assert.deepEqual(await walk(), { arrived: 12, here: 12, left: 0, active: false, done: false, hearth: 0 });
  await atlas();
  await click("rwsite:1");
  await press("r");
  await click("rwSingle");
  await button("rwWalk").waitFor();
  await click("rwPlan");
  await click("rwClear");
  assert(!(await p.evaluate(() => !!window.field.range.trip)));
  await inspect("cleared");
}
desktop(wide ? "foot-plan-wide" : "foot-plan", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 60000,
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
