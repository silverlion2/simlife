"use strict";
// Real PC controls on a brand new, unmodified campaign. Grounded, mounted,
// flight, still camera, kite pair, chart, wayfinding and the decorated port.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F } = require("./hunt-fixture");
const wide = process.argv.includes("--wide");
function observe() {
  const hud = FrostRoamUI.hud;
  FrostRoamUI.hud = function (g, ...args) {
    window.field = g;
    const next = FrostView.prototype.draw;
    FrostView.prototype.draw = function (...args) {
      window.flightView = this;
      return next.apply(this, args);
    };
    FrostRoamUI.hud = hud;
    return hud(g, ...args);
  };
}
async function play({ open, origin, key, context, check, ready, shot, saved }) {
  const p = await open(context, "empty"),
    press = (k) => p.keyboard.press(k);
  p.on("pageerror", (err) => console.error(err.stack));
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

  const air = p.locator("#airHud:visible");
  const launch = async () => {
    await press("F6");
    await air.waitFor();
    await p.waitForFunction(() => window.field?.range?.scout?.age > 0);
    assert(!(await p.locator("#hud").isVisible()));
    check();
  };
  const flight = () =>
    p.evaluate(() => {
      const g = window.field,
        a = g.range.scout,
        v = window.flightView;
      return {
        x: a.x,
        z: a.z,
        y: a.y,
        angle: a.angle,
        age: a.age,
        goal: a.goal,
        hover: a.hover,
        sky: v.rangeScout.visible,
        kites: v.rangeKites.visible,
        seen: FrostKites.count(g.s),
        err: v.gl.getContext().getError(),
        ride: g.range.ride.on,
      };
    });
  const at = async (label) => {
    check();
    await p.evaluate(() => {
      const pins = [...document.querySelectorAll("#content .air-kite")];
      if (pins.length) {
        if (pins.length !== 12) throw Error("missing pin");
        const c = document.querySelector("#content");
        if (c.scrollHeight - c.clientHeight > 1 || c.scrollWidth - c.clientWidth > 1)
          throw Error("chart overflow");
      }
      const buttons = pins.length
        ? [...document.querySelectorAll("#content button")]
        : [...document.querySelectorAll("#airHud button")];
      for (const b of buttons) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(b).visibility === "hidden") continue;
        if (
          r.x < -0.5 ||
          r.y < -0.5 ||
          r.right > innerWidth + 0.5 ||
          r.bottom > innerHeight + 0.5 ||
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("button") !== b
        )
          throw Error("covered " + b.dataset.act + " " + JSON.stringify(r));
      }
    });
    console.log(label, await flight());
    await shot(p, label);
  };
  const atKite = async (id) => {
    await p.evaluate((i) => {
      const g = window.field;
      for (let n = 0; n < 1400 && g.range.scout.goal; n++) g.step(0.02);
      if (!FrostKites.has(g.s, i)) throw Error("missing kite " + i);
    }, id);
    await p.waitForFunction(
      () => window.flightView?.rangeScout?.position.distanceTo(window.field.range.scout) < 0.18
    );
    check();
  };
  await enter(F.initial(0));
  await press("Shift+g");
  await outside();
  if (wide) await press("F2");
  await press("z");
  await p.waitForFunction(() => window.field.range.ride.mix > 0.8);
  await capture("saddle");
  await launch();
  await at("first");
  await p.waitForFunction(() => window.field.s.kites.mask !== 0, null, { timeout: 155000 });
  await press("x");
  await at("dragon");
  assert.equal((await saved(p)).kites.display, 8);
  assert((await flight()).ride);
  await press("m");
  await panel("roam");
  await click("rwKite:8");
  await at("map");
  await click("rwDisplay:-1");
  assert.equal((await saved(p)).kites.display, -1);
  await press("ArrowRight");
  await press("Enter");
  await none();
  await atKite(9);
  assert.equal((await saved(p)).pennants.cloth, 2);
  await at("pair");
  await press("m");
  await panel("roam");
  await click("rwKite:9");
  await click("rwDisplay:9");
  assert.equal((await saved(p)).kites.display, 9);
  await press("m");
  await none();
  await press("F1");
  await panel("manual");
  assert.match(await p.locator("#folio").textContent(), /放隼巡野/);
  await press("F1");
  await none();
  await air.waitFor();
  await press("h");
  await p.locator("#airHud.air-clean").waitFor();
  await press("h");
  await p.locator("#airHud:not(.air-clean)").waitFor();
  await press("F3");
  await p.locator("#stillHud:visible").waitFor();
  const t = (await flight()).age;
  await press("r");
  await press("l");
  await capture("bird");
  assert.equal((await flight()).age, t);
  assert.match(await p.locator("#stillTitle").textContent(), /信隼/);
  await press("F3");
  await p.locator("#stillHud").waitFor({ state: "hidden" });
  await press("Tab");
  await p.waitForFunction(() => !!window.field.range.scout.goal);
  await p.keyboard.down("a");
  await p.keyboard.down("Space");
  await p.waitForFunction(
    () =>
      window.field.range.scout.input.turn === -1 &&
      window.field.range.scout.climb > 0 &&
      !window.field.range.scout.goal
  );
  // The pilot lifted both controls while a modifier was still held.
  await p.keyboard.down("Control");
  await p.keyboard.up("a");
  await p.keyboard.up("Space");
  await p.keyboard.up("Control");
  assert.deepEqual(await p.evaluate(() => window.field.range.scout.input), { turn: 0, drive: 0, lift: 0 });
  await p.mouse.move(512, 314);
  await p.mouse.down({ button: "middle" });
  await p.mouse.move(244, 319);
  await p.mouse.up({ button: "middle" });
  assert(await p.evaluate(() => Math.abs(window.field.range.scout.orbit) > 1));
  await press("r");
  await press("m");
  await panel("roam");
  const c = p.locator(".rw-chart canvas"),
    box = await c.boundingBox();
  await c.click({ position: { x: box.width * 0.5, y: box.height * 0.565 } });
  await click("rwFlyTo");
  await none();
  await p.evaluate(() => {
    const g = window.field;
    for (let n = 0; n < 1600 && g.range.scout.goal; n++) g.step(0.02);
  });
  assert((await flight()).hover);
  await press("Enter");
  await outside();
  assert(await p.evaluate(() => !!window.field.range.active));
  assert(await p.evaluate(() => window.field.range.ride.on === true));
  await capture("road");
  await p.evaluate(() => window.field.direction(0, 0, true));
  await p.locator("#roamScout").click();
  await air.waitFor();
  await press("Escape");
  await outside();
  assert.equal(await p.evaluate(() => !!window.flightView.chase), wide);
  await press("t");
  await panel("leave");
  await click("home");
  await none();
  await p.waitForFunction(() => window.flightView?.harborKite?.userData.kiteId === 9);
  assert.equal((await saved(p)).kites.display, 9);
  await capture("port");
  await press("b");
  await p.locator("#sight:visible").waitFor();
  await press("v");
  await press("ArrowLeft");
  await p.locator("#kiteStand:visible").waitFor();
  await p.evaluate(() => {
    const card = document.querySelector("#kiteStand"),
      c = card.getBoundingClientRect();
    if (c.left < 0 || c.bottom > document.querySelector("#cameraTools").getBoundingClientRect().top)
      throw Error("Wharf controls outside the window or intersecting the camera bar");
    for (const el of card.querySelectorAll("span, button, b, small")) {
      const r = el.getBoundingClientRect();
      if (r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom)
        throw Error("Wharf label outside its panel " + el.textContent);
      if (
        el.matches("button") &&
        !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      )
        throw Error("Covered wharf button " + el.title);
    }
  });
  await capture("harbor");
  await press("q");
  await p.waitForFunction(() => window.flightView?.harborKite?.userData.kiteId === 8);
  await capture("copper");
  await p.locator('#kiteStand [data-act="airCycle:1"]').click();
  await p.waitForFunction(() => window.flightView?.harborKite?.userData.kiteId === 9);
  await p.locator('#kiteStand [data-act="airCycle:-1"]').click();
  await p.waitForFunction(() => window.flightView?.harborKite?.userData.kiteId === 8);
  await press("e");
  assert.equal((await saved(p)).kites.display, 9);
  await p.reload();
  await ready(p);
  await p.evaluate(observe);
  await press("Shift+g");
  await outside();
  assert.equal(await p.evaluate(() => window.field.range.scout), null);
  check();
}
desktop(wide ? "sky-wide" : "sky", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 88000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
