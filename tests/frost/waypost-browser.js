"use strict";
// The same map drafts are usable by mouse or keyboard on a new career.
// Drive the game clock forward between screenshots on long trips only.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F, world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { R } = O;
const wide = process.argv.includes("--wide");
function observe() {
  const hud = FrostRoamUI.hud;
  FrostRoamUI.hud = function (g, ...args) {
    window.field = g;
    FrostRoamUI.hud = hud;
    return hud(g, ...args);
  };
}
async function play({ open, origin, key, context, check, ready, shot, saved }) {
  const p = await open(context, "empty"),
    press = (k) => p.keyboard.press(k);
  p.on("pageerror", (e) => console.error(e.stack));
  const panel = (id) => p.locator('#window[data-page="' + id + '"]:visible').waitFor();
  const content = (a) => p.locator('#content [data-act="' + a + '"]:visible').first();
  const click = (a) => content(a).click();
  const none = async () => {
    for (const k of ["#veil", "#transition"]) await p.locator(k).waitFor({ state: "hidden" });
    check();
  };
  const enter = async (s) => {
    s.sound = false;
    s.time = Date.now();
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
    await p.evaluate(observe);
    assert(await p.locator("#roamGate").isVisible());
  };
  const outside = async () => {
    await none();
    await p.locator("#roamGuide:visible").waitFor();
    await p.waitForFunction(() => window.field?.range && window.field.range.time > 0);
  };
  const capture = async (label) => {
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    );
    await p.evaluate(() => {
      const ui = document.querySelector("#veil").hidden
        ? "#roamStack button,#roamTalk"
        : ".wp-in button,.wp-tabs button,.rw-choose button,.rw-rest button,.rw-row button,.rw-help button,.rw-filter button,#content .rw-return";
      for (const b of document.querySelectorAll(ui)) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (
          r.top < -0.5 ||
          r.left < -0.5 ||
          r.bottom > innerHeight + 1 ||
          r.right > innerWidth + 1 ||
          b.scrollWidth > b.clientWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1
        )
          throw Error("Clipped control " + b.dataset.act + " " + b.textContent);
      }
    });
    await shot(p, label);
  };

  const { s } = world();
  s.paused = true;
  await enter(s);
  await press("Shift+g");
  await outside();
  // Pausing outside the arch must not offer the dungeon fieldbook. The
  // current biome, map and contextual guide agree on this first outing.
  await press("Escape");
  await panel("menu");
  assert((await p.locator(".rest-status").textContent()).includes(R.regions[R.biome(R.spawn.x, R.spawn.z)]));
  assert.equal(await content("roam").locator("kbd").textContent(), "M");
  assert.equal(await content("manual").locator("kbd").textContent(), "F1");
  assert.equal(await content("fieldbook").count(), 0);
  await press("m");
  await panel("roam");
  await press("m");
  await outside();
  await press("Escape");
  await panel("menu");
  await press("F1");
  await panel("manual");
  await press("F1");
  await outside();
  await press("F1");
  await panel("manual");
  assert.match(await p.locator("#handbook nav [aria-pressed=true]").textContent(), /旷野与水路/);
  await p.locator("#manualQuery").fill("驿道");
  await p.locator("#folio article").filter({ hasText: "北门的六枚路印" }).waitFor();
  await capture("handbook");
  await press("F1");
  await outside();
  await press("z");
  await p.waitForFunction(() => window.field.range.ride.mix > 0.995);
  const chart = async () => {
    await press("m");
    await panel("roam");
    await press("l");
    await p.locator(".wp-in").waitFor();
  };
  const load = async () => (await saved(p)).lanes;
  const delay = async () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const pos = async (x, z) => {
    const r = await p.locator(".wp-spread canvas").boundingBox();
    return [r.x + ((124 + x) * r.width) / 248, r.y + ((107 + z) * r.height) / 214];
  };
  await chart();
  await capture("blank");
  await press("y");
  await click("rwLaneTier:2");
  await click("rwLaneDye:3");
  await capture("sample");
  assert.equal((await load()).lines[0], null);
  await click("rwLaneWipe");
  for (const [x, z] of [
    [0, 55],
    [0, 31],
    [0, 18],
  ]) {
    await p.mouse.click(...(await pos(x, z)));
    await delay();
  }
  await capture("draw");
  assert(await content("rwLaneApply").isEnabled());
  await p.mouse.move(...(await pos(0, 31)));
  await p.mouse.down();
  await p.mouse.move(...(await pos(13, 37)), { steps: 4 });
  await p.mouse.up();
  await delay();
  await p.mouse.move(...(await pos(27, 11)));
  await capture("change");
  await press("Control+z");
  await delay();
  await p.mouse.move(...(await pos(0, 28)));
  await p.mouse.wheel(0, -67);
  await delay();
  await capture("zoom");
  await p.locator('[data-wp="0"]').click();
  await click("rwLaneApply");
  await content("rwLaneGo").waitFor();
  const road = (await load()).lines[0];
  assert.equal(road.dye, 3);
  assert.equal(road.tier, 2);
  console.log("installed", road);
  assert.equal(road.nodes.length, 3);
  assert(Math.abs(road.nodes[1].x) < 1.1);
  await capture("pass");
  await press("m");
  await outside();
  await capture("above");
  await press("F2");
  await capture("ride");
  await chart();
  await click("rwLaneGo");
  await outside();
  const advance = async () =>
    p.evaluate(() => {
      const g = window.field;
      for (let n = 0; n < 5400 && g.range.relay; n++) g.step(0.022);
      return { stamp: g.s.lanes.stamps, arrival: g.range.arrival, position: [g.h.x, g.h.z] };
    });
  const arrival = await advance();
  console.log("north", arrival);
  assert.equal(arrival.arrival?.type, "lane");
  assert.equal(arrival.stamp, 1);
  await capture("forest");
  await chart();
  await capture("seal");
  await press("r");
  await click("rwLaneGo");
  await outside();
  assert.equal((await advance()).stamp, 17);
  await capture("reverse");
  await chart();
  await click("rwLaneEdit");
  await click("rwLaneTier:1");
  await capture("rework");
  await click("rwLaneApply");
  await content("rwLaneGo").waitFor();
  assert.equal((await load()).lines[0].tier, 1);
  await click("rwLaneDismantle");
  await capture("remove");
  await press("Escape");
  await content("rwLaneGo").waitFor();
  await press("e");
  await press("y");
  await click("rwLaneApply");
  await content("rwLaneGo").waitFor();
  await press("l");
  await content("rwLanes").waitFor();
  await capture("both");
  await press("m");
  await outside();
  await press("t");
  await panel("leave");
  await click("home");
  await none();
  const data = await saved(p);
  assert.equal(data.lanes.stamps, 17);
  assert.deepEqual(data.lanes.lines.map(Boolean), [true, true, false, false, false, false]);
  await p.reload();
  await ready(p);
  await p.evaluate(observe);
  await press("Shift+g");
  await outside();
  await chart();
  await click("rwLaneDismantle");
  await click("rwLaneApply");
  await delay();
  const after = await load();
  assert.equal(after.lines[0], null);
  assert(after.lines[1]);
  assert.equal(after.stamps, 17);
  await capture("reloaded");
  check();
}
desktop(wide ? "lights-wide" : "lights", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 55000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
