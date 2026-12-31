"use strict";
// Inspect a fully charted island at compact and wide PC sizes. Prime
// the private save only. Every pin remains a real DOM click target.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { R } = O;
const wide = process.argv.includes("--wide");
const { profile } = require("./atelier-browser");
function complete() {
  const s = profile(),
    C = O.C;
  const g = new F.World(s);
  assert(g.roam());
  s.range.seen.fill(1);
  s.range.mist.fill(1);
  for (let id = 20; id <= 25; id++) s.range.done[id] = 1;
  for (const t of R.sites) if (R.warp(t)) s.range.done[t.id] = 1;
  s.range.tent = C.proposal(g, C.plots(g)[0]);
  assert(C.valid(s.range.tent));
  O.leave(g);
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
  const overlaps = () =>
    p.evaluate(() => {
      const buttons = [...document.querySelectorAll("#content .rw-pin")];
      const names = buttons.map((b) => b.getAttribute("aria-label"));
      const list = buttons.map((b) => b.getBoundingClientRect());
      const issues = [],
        slight = [];
      for (const [i, r] of list.entries()) {
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2;
        const c = document.elementFromPoint(x, y)?.closest("button");
        if (c !== buttons[i]) issues.push(["covered", names[i], c?.dataset.act]);
        for (let j = i + 1; j < list.length; j++) {
          const q = list[j],
            d = Math.hypot(q.x + q.width / 2 - x, q.y + q.height / 2 - y) - (r.width + q.width) / 2;
          if (d < -0.05) slight.push([names[i], names[j], d.toFixed(2)]);
        }
      }
      return { pins: buttons.length, issues, slight };
    });

  const clean = async (name, count) => {
    await capture(name);
    const q = await overlaps();
    assert.equal(q.pins, count);
    assert.deepEqual(q.issues, []);
    assert.deepEqual(q.slight, []);
    const drift = await p
      .locator("#content")
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
    assert(
      drift.every((x) => x <= 1),
      JSON.stringify(drift)
    );
  };
  await enter(complete());
  await capture("gate");
  await p.locator("#roamGate").click();
  await outside();
  await capture("depart");
  await press("m");
  await panel("roam");
  await clean("map", 54);
  await click("rwlegend:2");
  await clean("lair", 54);
  await click("rwWalk");
  await outside();
  await press("m");
  await panel("roam");
  await clean("route", 54);
  await press("h");
  // The fish market now has its own clickable pier alongside 16 pools.
  assert.equal(await p.locator("#content .rw-pin.rw-school").count(), 16);
  assert.equal(await p.locator("#content .rw-pin.ws-pier").count(), 1);
  await clean("sea", 17);
  await press("Escape");
  check();
}
desktop(wide ? "rich-wide" : "rich", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 84000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
