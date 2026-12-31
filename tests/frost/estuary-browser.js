"use strict";
// Use the shipped PC controls. For long journeys between landmarks, advance
// simulation in small normal steps. No teleport, loot, stat or save edits
// after arrival in the browser.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F, world } = require("./hunt-fixture");
const E = require("../../js/frost/estuary");
const O = require("../../js/frost/outlands");
const { R } = O;
const wide = process.argv.includes("--wide");
function approach() {
  const { s, g } = world();
  assert(g.roam());
  // Start a second playthrough with one oath read. The matching one is
  // just ahead. The challenge, first gear and coat are earned on screen.
  for (const id of [20, 21]) {
    Object.assign(g.h, R.door(R.sites[id]));
    if (id === 20) assert(O.interact(g, { id }));
  }
  assert(O.leave(g));
  assert(O.valid(s));
  return s;
}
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
        ? "#roamStack button,#roamTalk,#boatHud button"
        : ".rw-choose button,.rw-rest button,.rw-row button,.ws-log button,#boatHud button,.rw-help button,.rw-filter button,#content .rw-return";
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
  const walk = async () => {
    await outside();
    const at = await p.evaluate(() => {
      const g = window.field;
      for (let n = 0; g.range.active && n < 2600; n++) g.step(0.025);
      return {
        spot: FrostOutlands.spot(g),
        active: g.range.active,
        arrived: g.range.arrival,
        x: g.h.x,
        z: g.h.z,
      };
    });
    assert(!at.active, JSON.stringify(at));
    assert(at.spot, JSON.stringify(at));
    await p.locator("#roamTalk:visible").waitFor();
    return at.spot;
  };
  const atlas = async () => {
    await press("m");
    await panel("roam");
  };
  const talk = async () => {
    await press("Enter");
    await panel("roamTalk");
  };
  const ride = async () => {
    if (await p.evaluate(() => !window.field.range.ride.on)) await press("z");
    await p.waitForFunction(() => window.field?.range?.ride.mix > 0.97);
  };
  const go = async (id, type = "site") => {
    await atlas();
    await click("rw" + type + ":" + id);
    await click("rwWalk");
    assert.equal((await walk()).id, id);
  };
  const home = async () => {
    await press("t");
    await panel("leave");
    await click("home");
    await none();
    await p.locator("#roamGate:visible").waitFor();
  };

  await enter(F.initial(0));
  await press("Shift+g");
  await outside();
  const cruise = async () => {
    await outside();
    const ok = await p.evaluate(() => {
      const g = window.field;
      const b = g.range.skiff;
      if (!b) return false;
      for (let i = 0; i < 3900 && b.goal; i++) g.step(0.025);
      return !b.goal;
    });
    assert(ok);
    check();
  };
  const swim = async (k) => {
    await atlas();
    await click("rwPool:" + k);
    await click("rwLaunch");
    await cruise();
    assert.equal(await p.evaluate(() => FrostShoals.near(window.field)?.id), k);
  };
  const beat = (phase) => p.waitForFunction((k) => window.field.range.angling?.phase === k, phase);
  await atlas();
  await capture("land");
  await press("h");
  await click("rwPool:0");
  await capture("water");
  await click("rwTrophy");
  await click("rwPaint:3");
  await capture("album");
  assert.equal((await saved(p)).shoals.paint, 0);
  await click("rwSpecies:0");
  await click("rwPool:0");
  await press("Enter");
  await outside();
  await p.evaluate(() => {
    const g = window.field;
    for (let n = 0; g.range.active && n < 950; n++) g.step(0.025);
  });
  await p.locator("#roamLaunch:visible").waitFor();
  assert.equal(await p.evaluate(() => window.field.range.course?.id), 0);
  await capture("bank");
  await press("Enter");
  await cruise();
  await capture("afloat");
  await press("F2");
  await capture("bow");
  await atlas();
  await click("rwPool:0");
  assert.match(await content("rwLine").innerText(), /抛竿\s*↵/);
  await press("Enter");
  await none();
  await beat("bite");
  await capture("float");
  await press("Space");
  await beat("fight");
  await capture("reel");
  await p.keyboard.down("Space");
  try {
    await beat("show");
    await capture("catch");
  } finally {
    await p.keyboard.up("Space");
  }
  const first = (await saved(p)).shoals;
  assert.equal(first.count, 1);
  assert(first.best[0] > 0);
  await p.waitForFunction(() => !window.field.range.angling);
  await atlas();
  await click("rwTrophy");
  await click("rwPaint:1");
  await capture("caught");
  assert.equal((await saved(p)).shoals.paint, 1);
  await press("Escape");
  await outside();
  await press("F2");
  await swim(1);
  await capture("river");
  await press("Space");
  await beat("bite");
  await press("Escape");
  assert.equal(await p.evaluate(() => window.field.range.angling), null);
  await atlas();
  await click("rwPool:4");
  await capture("bridges");
  await click("rwLaunch");
  await outside();
  await p.waitForFunction(() => window.field.h.z < 53);
  await capture("span");
  await cruise();
  await capture("rill");
  await press("Space");
  await beat("bite");
  await p.keyboard.down("Space");
  await beat("fight");
  await capture("line");
  await p.keyboard.up("Space");
  await p.evaluate(() => {
    const g = window.field;
    for (let i = 0; i < 84; i++) g.step(0.025);
  });
  await p.keyboard.down("Space");
  await p.waitForFunction(() => window.field.s.shoals.count === 2);
  await p.keyboard.up("Space");
  await p.waitForFunction(() => !window.field.range.angling);
  await p.locator("#boatDock:visible").waitFor();
  await press("Enter");
  await p.waitForFunction(() => !window.field.range.skiff);
  await capture("landed");
  await home();
  assert.equal((await saved(p)).shoals.count, 2);
  assert.equal((await saved(p)).shoals.paint, 1);
  assert(O.valid(await saved(p)));
  assert(E.A.valid(await saved(p)));
  check();
}
desktop(wide ? "estuary-wide" : "estuary", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 66000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
