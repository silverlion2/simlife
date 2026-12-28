"use strict";
// Fresh level-one harbor. A staffed mill and the first five patrols are
// enough for a first pair. No item, save field or stat is granted here.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const S = require("../../js/frost/saddlery");
const desktop = require("./pc-fixture");
const { workshop } = require("./saddlery-layout");
const small = process.argv.includes("--small");
const width = small ? 960 : 1440, height = small ? 540 : 900;
async function play({ context, origin, key, check, act, ready, saved, shot, file }) {
  const g = workshop(), s = g.s;
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await context.newPage();
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, { key, s });
  await p.goto(origin);
  await ready(p);
  const click = async (...commands) => {
    for (const cmd of commands) {
      await act(p, cmd);
      check();
    }
  };
  const verify = async () => {
    const actual = await saved(p);
    for (const k of ["civic", "buildings", "stock", "route", "level", "equip", "company"])
      assert.deepEqual(actual[k], s[k], k);
    assert.deepEqual(F.load(JSON.stringify(actual), s.time), actual);
    check();
  };
  const move = async (op) => {
    await click("portRivet" + op);
    assert(S.perform(g, op.toLowerCase(), S.quote(g).ticket), op);
    await verify();
  };
  const snap = async (name) => {
    await p.mouse.move(8, 8);
    await p.waitForFunction(() => !document.querySelector("#notice").textContent);
    await shot(p, name);
  };
  const open = async () => {
    await p.keyboard.press("o");
    await click("portTab:1", "portRivet");
    await p.waitForSelector(".rivet-desk");
    check();
  };
  await open();
  await verify();
  await snap("bill");
  await move("Order");
  await snap("curing");
  const until = s.time + Math.ceil(4000 * g.period);
  await p.clock.setFixedTime(until);
  assert.equal(g.advance(until), 4);
  assert.equal(S.guards(s), 1);
  await p.waitForSelector('[data-act="portRivetIssue"]:enabled');
  await snap("ready");
  await move("Issue");
  await snap("crate");
  await move("Return");
  await move("Fit");
  await snap("attached");
  await move("Pick");
  await move("Fit");
  await click("portRivetView");
  await p.waitForSelector('#window[data-page="bag"] [data-act="outfit:5"][aria-pressed=true]');
  assert.match(await p.locator('[data-act="outfit:5"]').getAttribute("title"), /侧鳞披膊/);
  await snap("worn");
  await click("fitFocus");
  await snap("shoulder");
  await click("spin:1");
  await snap("turned");
  if (process.argv.includes("--capture")) {
    await click("examine");
    for (let i = 0; i < 3 && await p.locator(".case-light span").innerText() !== "月光"; i++)
      await p.keyboard.press("l");
    await click("detail:1");
    await file(p, () => p.keyboard.press("f"), "lames.png");
    await click("detail:-1");
    await p.keyboard.press("Escape");
    check();
  }
  await click("spin:-1", "spin:-1");
  await snap("flank");
  await verify();
  await p.reload();
  await ready(p);
  await verify();
  await open();
  assert.equal(await p.locator('[data-act="portRivetPick"]:enabled').count(), 1);
  await verify();
  console.log("PASS legal level-one commission, returning a crate, wearing a pair and reloading at", width, height);
}
desktop("saddlery-pc-" + width, play, { width, height, timeout: 100000 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
