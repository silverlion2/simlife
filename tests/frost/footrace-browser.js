"use strict";
// Run the journal clock with the desktop controls. The fixture contains
// two actual, comparable hunts, with several casts and long dashes.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { baseline } = require("./rival-browser");
const P = require("../../js/frost/pacesetter");

async function verify({ open, context, key, origin, ready, act, shot, saved, check }) {
  const s = baseline(),
    r = s.fights[0],
    line = P.read(r);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ s, key }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { s, key }
  );
  await p.goto(origin);
  await ready(p);
  const go = (name) => act(p, name);
  const press = (code) => p.keyboard.press(code);
  const at = async () => Number(await p.locator(".fr-tape canvas").getAttribute("aria-valuenow"));
  const pressed = async (name) =>
    (await p.locator('button[data-act="' + name + '"]').getAttribute("aria-pressed")) === "true";
  const inspect = async (label) => {
    const overflow = await p
      .locator("#content, .fr-room, .fr-book, .fr-panels, .fr-room button, .fr-flag, .fr-tools, .fr-arts")
      .evaluateAll((items) =>
        items
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.x < 0 ||
              r.y < 0 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1 ||
              (el.tagName === "BUTTON" && (r.width < 24 || r.height < 24))
            );
          })
          .map((el) => el.dataset.act || el.className || el.id)
      );
    assert.deepEqual(overflow, []);
    await shot(p, label);
  };
  await press("F9");
  await go("raceBook");
  await p.locator(".fr-room").waitFor();
  assert(await pressed("frOverlay"));
  assert.equal(P.at(line, await at()).flag, line.flags[0]);
  await inspect("route");
  await go("frOverlay");
  assert(!(await pressed("frOverlay")));
  await press("3");
  assert.equal(await at(), line.ends[1]);
  await go("frLeg:1");
  assert.equal(await at(), line.ends[0]);
  await press("ArrowRight");
  assert.equal(await at(), line.ends[0] + 500);
  await press("Shift+ArrowLeft");
  assert.equal(await at(), line.ends[0] - 1500);
  await press("BracketRight");
  assert.equal(P.at(line, await at()).flag, line.flags[1]);
  await go("frFlag:-1");
  assert.equal(P.at(line, await at()).flag, line.flags[0]);
  await go("frMove:4");
  assert.equal(P.at(line, await at()).move, 4);
  await go("frZoom");
  assert(await pressed("frZoom"));
  await inspect("dash");
  await press("z");
  assert(!(await pressed("frZoom")));
  const map = await p.locator(".fr-map canvas").boundingBox();
  const k = Math.min(map.width * 0.43, map.height * 0.421) / 10.7;
  const hit = line.flags[2];
  const flagX = map.x + map.width * 0.5 + k * hit.x,
    flagY = map.y + map.height * 0.5 + k * hit.z;
  await p.mouse.move(flagX, flagY);
  await p.locator(".fr-tip:visible").waitFor();
  assert.match(await p.locator(".fr-tip").innerText(), /旗/);
  await p.mouse.click(flagX, flagY);
  assert.equal(P.at(line, await at()).flag, hit);
  const wheel = async (delta) => {
    await p.mouse.wheel(0, delta);
    const value = delta < 0 ? "true" : "false";
    await p.locator('[data-act="frZoom"][aria-pressed="' + value + '"]').waitFor();
  };
  await wheel(-100);
  await wheel(100);
  const track = await p.locator(".fr-tape canvas").boundingBox();
  const x = (v) => track.x + 10 + v * (track.width - 20),
    y = track.y + track.height / 2;
  await p.mouse.move(x(0.1), y);
  await p.mouse.down();
  await p.mouse.move(x(0.55), y, { steps: 5 });
  await p.mouse.up();
  assert(Math.abs((await at()) / r.ms - 0.55) < 0.003);
  await press("End");
  assert.equal(await at(), r.ms);
  await press("Home");
  assert.equal(await at(), 0);
  await go("frRate");
  await press("Space");
  await p.waitForFunction(
    () => Number(document.querySelector(".fr-tape canvas").getAttribute("aria-valuenow")) > 200
  );
  await press("Space");
  const stopped = await at();
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))
  );
  assert.equal(await at(), stopped);
  await p.setViewportSize({ width: 1440, height: 900 });
  await go("frOverlay");
  await go("frMove:3");
  assert.equal(P.at(line, await at()).move, 3);
  await inspect("spell");
  await go("frBack");
  await p.locator("#window[data-page=battles]").waitFor();
  assert.deepEqual((await saved(p)).fights, s.fights);
  await go("raceBook");
  assert(await pressed("frOverlay"));
  assert(!(await pressed("frZoom")));
  assert.equal(P.at(line, await at()).flag, line.flags[0]);
  await press("Escape");
  await p.locator("#window[data-page=battles]").waitFor();
  check();
}
if (require.main === module)
  desktop("footrace", verify, { width: 960, height: 600, timeout: 55000 }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = verify;
