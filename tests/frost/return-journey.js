"use strict";
// Exercise the actual victory screen and return path. Only final strikes
// are scripted. Draft picks, payout and the transition use the desktop UI.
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
        : ".rw-choose button,.rw-rest button,.rw-row button,.rw-help button,.rw-filter button,#content .rw-return";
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

  const { g, s } = world();
  assert(g.roam());
  Object.assign(g.h, R.door(R.sites[4]));
  assert(O.leave(g));
  await enter(s);
  await press("Shift+g");
  await outside();
  const near = async () => assert.equal(await p.evaluate(() => FrostOutlands.spot(window.field)?.id), 4);
  await near();
  for (const isHunt of [false, true]) {
    await press("Enter");
    await panel("roamTalk");
    await click(isHunt ? "rwHunt" : "rwExplore");
    if (isHunt) {
      await panel("moot");
      await click("mhStart");
    }
    await none();
    await p.waitForFunction(() => window.field?.moot || window.field?.kindling);
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => {
        const g = window.field;
        g.intro = 0;
        for (const e of g.enemies) if (e.hp > 0) g.hit(e, 1e8);
        g.step(0.025);
      });
      if (isHunt && i < 2) {
        await panel("mootDraft");
        await p.locator('#content [data-act^="mhLearn:"]').click();
        await none();
      }
    }
    await panel("result");
    const label = isHunt ? "hunt" : "ruins";
    await capture(label);
    const snapshot = () =>
      p.evaluate(() => {
        const g = window.field,
          s = g.s;
        return { wins: s.wins, gear: s.bag.length, best: s.best, moot: s.moot, where: s.range.where };
      });
    assert.equal(await p.evaluate(() => window.field.result), "victory");
    const before = await snapshot();
    assert.equal(await p.locator('#content [data-act="rwReturn"]').count(), 1);
    await click("rwReturn");
    await outside();
    await near();
    assert.deepEqual(await snapshot(), before);
    await capture(label + "-home");
    assert.deepEqual((await saved(p)).wins, before.wins);
  }
  await press("t");
  await panel("leave");
  await click("home");
  await none();
  await p.locator("#roamGate:visible").waitFor();
  // Re-opening the town hunt organiser must not send us to the last altar.
  await press("Shift+t");
  await panel("moot");
  await press("Escape");
  await none();
  assert(await p.locator("#roamGate:visible").count());
  check();
}
desktop(wide ? "overland-wide" : "overland", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 58000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
