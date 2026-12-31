"use strict";
// Walk the city stairs and pass through both sides of the same north gate.
// The decorated harbour is the result of six real escorted trips.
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
    await p.evaluate(() => {
      const camera = FrostView.prototype.cameraStep;
      FrostView.prototype.cameraStep = function (...args) {
        window.sightline = this;
        window.field = this.game;
        return camera.apply(this, args);
      };
    });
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
  const { D } = O;
  assert(g.roam());
  assert(O.ride(g));
  for (const [i, sample] of [
    [0, [-10, 32], 8, 1],
    [1, [7, 13], 2],
    [2, 9, 3],
    [0, [21, 45], 12, 7],
    [8, [12, 30], 0],
    [0, [-29, 47], 11],
  ].entries()) {
    const nodes = sample.map((p) => D.L.fit(Array.isArray(p) ? R.point(...p) : R.sites[p]));
    assert(D.change(g, i, { nodes, dye: i % 4, tier: 2 }, null));
    assert(D.open(g, i));
    for (let j = 0; j < 5000 && g.range.relay; j++) g.step(0.025);
    assert(D.has(s, i), "missing seal " + i);
  }
  assert.equal(D.count(s), 6);
  assert(O.leave(g));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  await enter(s);
  await p.waitForFunction(() => window.sightline?.game?.town);
  await p.keyboard.down("w");
  await p.waitForFunction(() => field.move.z < 0);
  await p.evaluate(() => {
    for (let k = 0; k < 100 && field.h.z > -7.54; ++k) field.step(0.024);
  });
  await p.keyboard.up("w");
  await p.locator("#northSign:visible").waitFor();
  await capture("steps");
  // A focused HUD button keeps its native Enter even when a world action
  // is in range. Leaving the panel restores proximity controls.
  await p.locator("#expedition").focus();
  await press("Enter");
  await panel("party");
  await press("Escape");
  await none();
  await press("Enter");
  await outside();
  await p.waitForFunction(() => window.field?.range?.time > 0.01);
  const banner = await p.evaluate(() => ({
    z: field.h.z,
    sign: document.getElementById("northSign").hidden,
    where: field.s.range.where[1],
    n: field.s.lanes.stamps,
  }));
  assert(
    banner.sign && Math.abs(banner.z - 55) < 0.02 && Math.abs(banner.where - 55) < 0.02 && banner.n === 63,
    JSON.stringify(banner)
  );
  await press("m");
  await panel("roam");
  await capture("six");
  await press("l");
  await p.locator(".wp-stamp .on").first().waitFor();
  assert.equal(await p.locator(".wp-stamp .on").count(), 6);
  await capture("album");
  await press("m");
  await outside();
  await p.locator("#expedition").focus();
  await press("NumpadEnter");
  await panel("party");
  await press("Escape");
  await outside();
  await press("NumpadEnter");
  await panel("roamTalk");
  await click("rwInside");
  await none();
  await p.locator("#northSign:visible").waitFor();
  assert.equal(await p.evaluate(() => field.h.z), -7.42);
  assert.equal(await p.locator("#roamGate span").textContent(), "续探");
  await press("b");
  await p.locator("#sight:visible").waitFor();
  await press("v");
  await press("ArrowLeft");
  await p.waitForFunction(() => sightline.vantage === 8 && sightline.northgate);
  await capture("arch");
  await press("l");
  await capture("sun");
  await press("l");
  await capture("night");
  await press("v");
  await press("w");
  await p.waitForFunction(() => !!sightline.stroll);
  let found = false;
  for (let i = 0; i < 16; i++) {
    await press("r");
    if (await p.evaluate(() => Math.abs(sightline.stroll.z + 3.31) < 0.19)) {
      found = true;
      break;
    }
  }
  assert(found, "missing north lookout");
  await capture("up");
  const near = await p.evaluate(() => ({
    x: sightline.stroll.x,
    z: sightline.stroll.z,
    angle: sightline.stroll.yaw,
    hit: sightline.stroll.interest,
  }));
  console.log("interest", near);
  assert(near.hit?.north);
  await press("e");
  await outside();
  assert.equal((await saved(p)).lanes.stamps, 63);
  assert(Math.abs(await p.evaluate(() => field.h.z - 55)) < 0.1);
  check();
}
desktop(wide ? "arch-wide" : "arch", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 60000,
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
