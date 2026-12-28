"use strict";
const assert = require("node:assert/strict");
const D = require("./pc-fixture");
const { market } = require("./breadline-run"),
  { metropolis } = require("./metropolis"),
  { build, city } = require("./sally-run");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  G = require("../../js/frost/grainbook"),
  O = require("../../js/frost/ordinance"),
  F = require("../../js/frost/model");
const small = process.argv.includes("--small"),
  roll = process.argv.includes("--roll"),
  trade = process.argv.includes("--trade");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
function fill(g) {
  const c = g.s.civic;
  C.collect(g);
  const cargo = () => {
    const o = C.order(g.s, 0);
    o.cost.forEach((n, i) => {
      while (n-- > 0) assert(C.trade(g, i, 1, C.quote(c, i).buy));
    });
    return o;
  };
  for (let i = 0; i < 4; i++) {
    const o = cargo();
    assert(C.fulfill(g, 0, o.id, o.stamp));
  }
  cargo();
}
async function scenario({ context, open, origin, key, act, shot, saved, ready, check }) {
  const g = trade ? metropolis() : roll ? city() : market(false),
    s = g.s;
  if (trade) fill(g);
  else if (!roll) build(g, G.site(s));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([k, s]) => {
      localStorage.setItem(k, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    [key, s]
  );
  await p.goto(origin);
  await ready(p);
  const poll = async () => {
    const world = await saved(p);
    for (const k of ["civic", "stock", "company", "buildings", "level", "gear"])
      assert.deepEqual(world[k], s[k], k);
    assert.deepEqual(F.load(JSON.stringify(world), world.time), world);
    check();
  };
  const settled = () =>
    p.waitForFunction(
      ([k, day]) => JSON.parse(localStorage.getItem(k))?.civic?.day === day,
      [key, s.civic.day],
      { timeout: 16000 }
    );
  const tap = (k) => p.keyboard.press(k),
    click = (k) => act(p, k);
  const sq = (k) =>
    p
      .locator('.sq-modal [data-sq="' + k + '"]:visible')
      .first()
      .click({ timeout: 15000 });
  const modal = (name) => p.waitForSelector('.sq-cardbox[data-name="' + name + '"]');
  const hide = (q) => p.waitForSelector(q, { state: "hidden" });
  const snap = async (name) => {
    await shot(p, name);
    const bad = await p
      .locator(
        "#content:visible,.sq-modal .sq-cardbox:visible,.edict-sheet>section:visible,.gd-market:visible,.port-order:visible"
      )
      .evaluateAll((els) =>
        els
          .filter(
            (el) =>
              el.clientWidth + 2 < el.scrollWidth ||
              el.clientHeight + 2 < el.scrollHeight ||
              el.getBoundingClientRect().bottom > innerHeight + 0.5
          )
          .map((el) => [
            el.id,
            el.className,
            el.clientHeight,
            el.scrollHeight,
            el.clientWidth,
            el.scrollWidth,
          ])
      );
    assert.deepEqual(bad, []);
  };
  await tap("o");
  if (trade) {
    await click("portTab:2");
    await poll();
    const o = C.order(s, 0);
    assert(o.ready && !o.remaining);
    const id = ":0," + o.id;
    await click("portCargo" + id);
    await snap("bulk");
    await poll();
    await click("portCargoBack");
    await poll();
    await click("portCargo" + id);
    await click("portCargoSend" + id);
    assert(C.fulfill(g, 0, o.id, o.stamp));
    await poll();
    await p.reload();
    await ready(p);
    await poll();
    await tap("o");
    await click("portTab:2");
    assert(await p.locator('[data-act^="portCargo:0,"]').isVisible());
    const until = s.time + Math.ceil(5000 * g.period);
    await p.clock.setFixedTime(until);
    assert.equal(g.advance(until), 5);
    await p.waitForSelector('[data-act^="portDeliver:0,"]');
    await snap("fresh");
    await settled();
    await poll();
    console.log("PASS cargo confirmation, cancellation, lower rate, save, reload and next night");
    return;
  }
  await click("portTab:7");
  if (roll) {
    await click("portEdictSet:1,2");
    await click("portEdictSet:6,1");
    await click("portEdictYear");
    await click("portEdictRoll");
    const r = require("../../js/frost/wardplan").edictYear(
      g,
      { ...O.policy(s), ration: 2, quay: 1 },
      20,
      true
    ).roll;
    const cursor = () => p.locator(".rr-cell[aria-pressed=true]").getAttribute("data-act");
    assert(r.length > 10);
    await click("portEdictHouse:" + r[0].id + ",3");
    await snap("first");
    await tap("PageDown");
    assert.equal(await cursor(), "portEdictHouse:" + r[5].id + ",3");
    await tap("End");
    await snap("second");
    await click("portEdictPage:1");
    assert.equal(await cursor(), "portEdictHouse:" + r[10].id + ",19");
    await snap("third");
    await tap("ArrowUp");
    await tap("ArrowLeft");
    assert.equal(await cursor(), "portEdictHouse:" + r[9].id + ",18");
    await tap("PageUp");
    await tap("Home");
    assert.equal(await cursor(), "portEdictHouse:" + r[4].id + ",0");
    await click("portEdictBack");
    await poll();
    console.log("PASS", r.length, "households, three pages, held draft and no live mutation");
    return;
  }
  await click("portEdictSet:1,0");
  await click("portEdictSet:6,1");
  await snap("charter");
  const q = C.edictQuote(g, { ...O.policy(s), quay: 1, ration: 0 });
  await click("portEdictYear");
  await snap("winter");
  assert.match(await p.innerText(".edict-warnings"), /首次缺粮/);
  assert.match(await p.innerText(".edict-comparison"), /南堤缺餐/);
  await click("portEdictRoll");
  const cursor = () => p.locator(".rr-cell[aria-pressed=true]").getAttribute("data-act");
  assert.equal(await cursor(), "portEdictHouse:24,0");
  assert.match(await p.innerText(".rr-account"), /未配送/);
  await tap("End");
  await tap("ArrowDown");
  await tap("ArrowLeft");
  assert.equal(await cursor(), "portEdictHouse:41,18");
  await tap("ArrowDown");
  assert.equal(await cursor(), "portEdictHouse:-4,18");
  await click("portManage:3");
  await p.waitForSelector('[data-act="portSite:3"][aria-pressed="true"]');
  await click("portTab:7");
  assert.equal(await cursor(), "portEdictHouse:-4,18");
  await click("portEdictHouse:24,5");
  await snap("roll");
  await click("portEdictIssue");
  assert.equal(await cursor(), "portEdictHouse:24,6");
  await click("edictDoor:24");
  await p.waitForSelector("#southHud");
  await poll();
  await tap("F6");
  await hide("#southHud");
  await tap("o");
  await click("portTab:7");
  assert.equal(await cursor(), "portEdictHouse:24,6");
  await tap("Home");
  await click("portEdictGraph");
  await click("portEdictBack");
  await poll();
  await click("portEdictSign");
  assert(C.edictApply(g, q.ticket));
  await poll();
  await click("edictDoor:24");
  await p.waitForSelector("#southHud");
  assert.match(await p.innerText(".sq-panel"), /H2/);
  await tap("y");
  await modal("larder");
  await snap("proposal");
  const ops = G.market(s);
  assert(ops.length > 0);
  await sq("grainMarket");
  await hide(".sq-modal");
  await poll();
  await tap("Control+z");
  await tap("Control+y");
  await tap("Enter");
  await modal("confirm");
  await snap("estimate");
  await poll();
  await sq("build");
  await modal("larder");
  build(g, ops);
  await poll();
  assert.equal(await p.locator(".gd-market").count(), 0);
  await snap("served");
  await tap("Escape");
  await tap("F6");
  await hide("#southHud");
  await tap("o");
  await click("portTab:7");
  const first = C.outlook(s, F.route(s)),
    until = s.time + Math.ceil(5000 * g.period);
  await p.clock.setFixedTime(until);
  assert.equal(g.advance(until), 5);
  assert.deepEqual(s.civic.south.last, first.next.civic.south.last);
  assert.equal(s.civic.south.last.supper.hungry, 0);
  await p.waitForSelector('[data-act="portEdictDate:1"]:enabled');
  await click("portEdictDate:1");
  await snap("receipt");
  assert.match(await p.innerText(".edict-need"), /南堤缺餐 0/);
  await settled();
  await poll();
  await p.reload();
  await ready(p);
  await poll();
  console.log("PASS winter alert → house → granary → reversible market → actual nightly receipt → reload");
}
D("supper-pc-" + width + (trade ? "-trade" : roll ? "-roll" : ""), scenario, {
  width,
  height,
  timeout: 85000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
