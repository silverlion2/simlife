"use strict";
// A level-one settlement after a free plot exchange. The mouse operates
// both ledgers, drafts, signs, visits the gate and reopens a saved receipt.
const assert = require("node:assert/strict");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const O = require("../../js/frost/ordinance");
const W = require("../../js/frost/wardplan");
const { settlement } = require("./ordinance-layout");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const width = small ? 960 : 1440, height = small ? 540 : 900;

async function play({ context, origin, key, check, act, ready, saved, shot }) {
  const g = settlement(), s = g.s;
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
  const verify = async () => {
    const actual = await saved(p);
    for (const k of ["civic", "buildings", "stock", "route", "level", "equip", "company"])
      assert.deepEqual(actual[k], s[k], k);
    assert.deepEqual(F.load(JSON.stringify(actual), s.time), actual);
    check();
  };
  const click = async (...commands) => {
    for (const cmd of commands) {
      await act(p, cmd);
      check();
    }
  };
  const confirm = async (q) => {
    await click("portEdictSign");
    assert(C.edictApply(g, q.ticket));
    await verify();
  };
  const fit = async (name) => {
    const issues = await p.locator("#content").evaluate((area) => {
      const bad = [];
      for (const el of [area, ...area.querySelectorAll(".edict-sheet > *, .edict-lever, button")]) {
        const padding = el.matches(".port-nav button.active") ? 7 : 2;
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + padding)
          bad.push([el.id || el.dataset.act || el.className, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      }
      return bad;
    });
    assert.deepEqual(issues, [], name);
    await p.mouse.move(12, 16);
    await p.waitForFunction(() => !document.querySelector("#notice").textContent);
    await shot(p, name);
  };
  const first = { tax: 0, ration: 2, menu: 2, tap: 2, watch: 4 };
  await p.keyboard.press("o");
  await click("portTab:3", "portTab:7");
  await p.waitForSelector(".edict-sheet");
  await verify();
  await click("portEdictSet:0,0", "portEdictSet:4,6", "portEdictReset");
  await verify();
  await click("portEdictSet:0,0", "portEdictSet:1,2", "portEdictSet:2,2", "portEdictSet:3,1");
  assert.match(await p.locator(".edict-hint").innerText(), /只酿不饮/);
  await click("portEdictSet:3,2", "portEdictSet:4,4");
  await fit("first-draft");
  await verify();
  await click("portEdictYear", "portEdictDay:19");
  assert.equal(await p.locator(".edict-plot .prior").count(), 1);
  await verify();
  await click("portEdictBack");
  const forecast = C.edictQuote(g, first);
  await confirm(forecast);
  assert.equal(O.muster(s), 0);
  const until = s.time + Math.ceil(5000 * g.period);
  await p.clock.setFixedTime(until);
  assert.equal(g.advance(until), 5);
  assert.deepEqual(s.civic.edict.last, forecast.next);
  assert.equal(O.muster(s), 1);
  await p.waitForSelector('[data-act="portEdictDate:1"]:enabled');
  await click("portEdictDate:1");
  await fit("first-receipt");
  assert.equal(await p.locator(".edict-meter").getAttribute("aria-valuenow"), String(forecast.next.favor));
  await click("portEdictDate:0", "portEdictSet:0,2", "portEdictSet:1,0");
  assert.match(await p.locator(".edict-diff").innerText(), /较现令/);
  await fit("new-order");
  const policy = { ...first, tax: 2, ration: 0 };
  const plan = W.edictYear(g, policy);
  const shortage = plan.trial.findIndex((r) => r.hungry);
  assert(shortage > 0);
  await click("portEdictYear");
  assert.equal(await p.locator(".edict-plot .prior").count(), 3);
  await click("portEdictJump:" + shortage);
  assert.equal(await p.locator(".edict-days [aria-pressed=true]").innerText(), String(plan.trial[shortage].day));
  await click("portEdictDay:3");
  assert.equal(await p.locator(".edict-days [aria-pressed=true]").innerText(), String(plan.trial[3].day));
  await fit("winter");
  await click("portEdictBack");
  const revision = C.edictQuote(g, policy);
  await confirm(revision);
  assert.equal(O.muster(s), 1);
  await click("portEdictDate:1");
  assert.equal(await p.locator(".edict-lever button.active").first().innerText(), "轻税");
  assert.equal(await p.locator('[data-act="portEdictSign"]').count(), 0);
  await click("portEdictDate:0");
  assert.equal(await p.locator(".edict-lever button.active").first().innerText(), "重税");
  await click("muster");
  await p.waitForSelector('#window[data-page="bastion"] [data-act="edict"]');
  assert.match(await p.locator("#content").innerText(), /出勤 1 \/ 4 人/);
  await shot(p, "muster");
  await click("edict");
  await p.waitForSelector(".edict-sheet");
  await verify();
  await p.reload();
  await ready(p);
  await verify();
  await p.keyboard.press("o");
  await click("portTab:7", "portEdictDate:1");
  assert.equal(await p.locator(".edict-watch .on").count(), 1);
  await verify();
  console.log("PASS civic desk, signed daily settlement, paid guard and reload at", width, height);
}
desktop("ordinance-pc-" + width, play, { width, height, timeout: 140000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
