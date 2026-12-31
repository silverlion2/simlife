"use strict";
// Use the shipped PC controls. For long journeys between landmarks, advance
// simulation in small normal steps. No teleport, loot, stat or save edits
// after arrival in the browser.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F, world } = require("./hunt-fixture");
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
        ? "#roamStack button,#roamTalk"
        : ".rn-open button,.rw-route button,.rw-choose button,.rw-rest button,.rw-row button,.rw-help button,.rw-filter button,#content .rw-return";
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
  if (!wide) {
    await enter(F.initial(0));
    await press("Shift+g");
    await outside();
    await capture("north-gate");
    await talk();
    await capture("weather");
    await click("rwWeather:1");
    await outside();
    assert(await p.evaluate(() => FrostWeather.at(window.field).rain > 0.98));
    await talk();
    await click("rwWeather:0");
    await outside();
    assert(await p.evaluate(() => FrostWeather.at(window.field).rain === 0));
    await talk();
    await click("rwRest:0");
    await outside();
    await ride();
    await press("F2");
    await capture("mounted");
    await atlas();
    await capture("atlas");
    await click("rwFilter:1");
    assert.equal(await p.locator(".rw-pin.unlit").count(), 6);
    assert.equal(await p.locator(".rw-pin.lit").count(), 1);
    assert.match(await p.locator(".rw-vista small").innerText(), /待点亮/);
    await capture("hearths");
    await press("ArrowLeft");
    await content("rwWarp").waitFor();
    assert.match(await p.locator(".rw-vista small").innerText(), /已燃/);
    await click("rwFilter:3");
    await content("rwLead").waitFor();
    assert.equal(await content("rwWalk").count(), 0);
    assert.equal(await content("rwPin").count(), 0);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.act), "rwLead");
    await capture("unmapped");
    await press("Enter");
    await content("rwWalk").waitFor();
    assert.match(await p.locator(".rw-vista h2").innerText(), /寻迹 · 誓石/);
    assert.doesNotMatch(await p.locator(".rw-vista").getAttribute("class"), /rw-site-/);
    assert.equal(await p.locator(".rw-pin[data-rw=cairn]").count(), 0);
    await capture("first-clue");
    const canvas = p.locator(".rw-chart canvas");
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: box.width * 0.37, y: box.height * 0.51 } });
    await click("rwPin");
    await outside();
    assert(await p.evaluate(() => Number.isFinite(window.field.range.pin.x)));
    await atlas();
    await click("rwLog");
    await capture("journal");
    await content("rwRegion:4").waitFor();
    assert.equal(await content("rwRegion:4").getAttribute("aria-pressed"),"true");
    await press("1");
    await press("ArrowRight");
    await press("ArrowRight");
    assert.equal(await content("rwRegion:2").getAttribute("aria-pressed"),"true");
    await capture("snow-notes");
    await press("v");
    assert.equal(await content("rwBeasts:1").getAttribute("aria-pressed"),"true");
    await press("v");
    await press("ArrowDown");
    assert.match(await p.evaluate(()=>document.activeElement.dataset.act),/^rwClue:/);
    await click("rwClue:18");
    await content("rwDetour:1").waitFor();
    assert.equal(await content("rwDetour:1").getAttribute("aria-pressed"),"true");
    assert.match(await p.locator(".rw-vista h2").innerText(),/寻迹/);
    await capture("trace");
    await press("x");
    assert.equal(await content("rwDetour:0").getAttribute("aria-pressed"),"true");
    await click("rwDetour:1");
    assert(await p.evaluate(()=>!window.field.range.active&&!window.field.s.range.seen[18]&&!window.field.s.range.done[18]));
    await press("j");
    await press("7");
    await capture("guardians");
    await press("Escape");
    await content("rwWalk").waitFor();
    await press("j");
    await click("rwLog");
    await click("rwFilter:2");
    await press("ArrowRight");
    await click("rwsite:11");
    await press("Enter");
    assert.equal((await walk()).id, 11);
    await talk();
    await capture("watch");
    await click("rwRest:1");
    await outside();
    assert.equal((await saved(p)).range.hearth, 11);
    await capture("moon");
    await press("F2");
    await ride();
    await go(1, "npc");
    await talk();
    assert.equal((await saved(p)).wayfarers.order, 2);
    await capture("east");
    await click("rwFollow");
    assert.equal((await walk()).id, 0);
    await talk();
    await click("rwFollow");
    assert.equal((await walk()).id, 2);
    await talk();
    assert.equal((await saved(p)).wayfarers.trips, 1);
    await capture("delivery");
    await content("rwFollow").waitFor();
    await click("rwMap");
    await panel("roam");
    assert.match(await p.locator(".rw-vista h2").innerText(), /兽群|猎群|伏兵|哨群|誓石|誓言/);
    await capture("second-trail");
    await click("rwNext");
    assert.equal(await content("rwFilter:2").getAttribute("aria-pressed"), "true");
    await click("rwsite:0");
    await click("rwWarp");
    await outside();
    await p.locator("#roamTent").click();
    await panel("roamTent");
    await click("rwStyle:2");
    await click("rwDye:3");
    await click("rwCoat:3");
    await press("d");
    await capture("preview");
    await press("Escape");
    await outside();
    assert.equal((await saved(p)).range.tent, null);
    assert.equal((await saved(p)).range.coat, 0);
    await atlas();
    await press("b");
    await panel("roamTent");
    await click("rwStyle:1");
    await click("rwDye:2");
    await press("ArrowLeft");
    await click("rwConfirm");
    await outside();
    const tent = (await saved(p)).range.tent;
    assert.equal(tent.style, 1);
    assert.equal(tent.dye, 2);
    await home();
    await p.reload();
    await ready(p);
    await p.evaluate(observe);
    await p.locator("#roamGate").click();
    await outside();
    await atlas();
    await click("rwtent:35");
    await click("rwWarp");
    await outside();
    await talk();
    await click("rwRest:2");
    await outside();
    await capture("dawn");
    await talk();
    await click("rwTent");
    await panel("roamTent");
    await click("rwPack");
    await click("rwPack");
    await outside();
    assert.equal((await saved(p)).range.tent, null);
    // A bridge offers to lead the traveller to dry, open ground. This is
    // a walking order, distinct from launching the scouting bird.
    await p.evaluate(() => {
      const g = window.field;
      const { x, z } = FrostReach.bridges[0];
      if (!FrostOutlands.travel(g, { x, z })) throw Error("bridge inaccessible");
      for (let n = 0; g.range.active && n < 2200; n++) g.step(0.025);
      if (!FrostReach.bridge(g.h.x, g.h.z)) throw Error("not on bridge");
    });
    await p.locator("#roamTent").click();
    await panel("roamTent");
    await capture("bridge-tent");
    await click("rwClearing");
    await outside();
    await p.evaluate(() => {
      const g = window.field;
      if (g.range.scout) throw Error("flight instead of land travel");
      for (let n = 0; g.range.active && n < 2200; n++) g.step(0.025);
      if (!FrostCamping.plots(g).length) throw Error("no clearing at destination");
    });
    await p.locator("#roamTent").click();
    await panel("roamTent");
    await content("rwConfirm").waitFor();
    await press("Escape");
    await outside();
    await home();
  } else {
    await enter(approach());
    await press("Shift+g");
    await outside();
    await talk();
    await capture("oath");
    await click("rwSearch");
    assert.equal((await walk()).legend, true);
    await atlas();
    await press("j");
    await press("7");
    await capture("oaths");
    await click("rwlegend:0");
    await capture("trail");
    await click("rwTalk");
    await panel("roamTalk");
    await capture("invitation");
    await press("Escape");
    await outside();
    assert(!(await p.evaluate(() => !!window.field.range.spoor)));
    await talk();
    await click("rwTrial");
    await outside();
    await p.waitForFunction(() => window.field.range.spoor?.cast);
    await capture("crossing");
    await p.keyboard.down("j");
    try {
      await p.waitForFunction(() => window.field.range.spoor == null, null, { timeout: 260000 });
    } finally {
      await p.keyboard.up("j");
    }
    assert.equal(await p.evaluate(() => window.field.s.range.stars[0]), 1);
    await capture("wreath");
    await atlas();
    await click("rwsite:0");
    await click("rwWarp");
    await outside();
    await p.locator("#roamTent").click();
    await panel("roamTent");
    await click("rwCoat:1");
    await click("rwStyle:1");
    await click("rwDye:1");
    await capture("woodland");
    await click("rwConfirm");
    await outside();
    assert.equal((await saved(p)).range.coat, 1);
    await ride();
    await capture("coat");
    await go(4);
    await talk();
    assert.match(await p.locator(".rw-vista h2").innerText(), /寒杉雪岭/);
    assert.match(await p.locator(".rw-vista").getAttribute("class"), /rw-site-4\b/);
    await capture("ruin");
    await click("rwExplore");
    await none();
    await p.waitForFunction(() => !!window.field.kindling);
    await press("t");
    await panel("leave");
    await capture("return");
    await click("rwReturn");
    await outside();
    const near = () => p.evaluate(() => FrostOutlands.spot(window.field)?.id);
    assert.equal(await near(), 4);
    await talk();
    await click("rwHunt");
    await panel("moot");
    await press("Escape");
    await outside();
    assert.equal(await near(), 4);
    await talk();
    await click("rwHunt");
    await panel("moot");
    await click("mhStart");
    await none();
    await p.waitForFunction(() => !!window.field.moot);
    await press("t");
    await panel("leave");
    await click("rwReturn");
    await outside();
    assert.equal(await near(), 4);
    await ride();
    await go(8);
    await talk();
    await click("rwFly");
    await panel("courier");
    await press("Escape");
    await outside();
    assert.equal(await near(), 8);
    await ride();
    await go(7);
    await talk();
    await click("rwGale");
    await panel("gale");
    await press("Escape");
    await outside();
    assert.equal(await near(), 7);
    await capture("cape");
    await home();
    assert.equal((await saved(p)).range.stars[0], 1);
  }
  check();
}
desktop(wide ? "reach-wide" : "reach", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 72000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
