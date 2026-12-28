"use strict";
// Walk the public grain route on a normal PC account. Every command and
// time-sensitive purchase goes through the actual keyboard and mouse UI.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const { market, sign } = require("./breadline-run");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const shortage = process.argv.includes("--short");
const width = small ? 960 : 1440, height = small ? 540 : 900;
async function run({ context, origin, key, open, ready, saved, check, act, shot }) {
  const g = market(!shortage), s = g.s;
  const policy = { ration: 2, menu: 2, tap: 2 };
  if (shortage) {
    sign(g, policy);
    assert.equal(g.advance(g.s.time + Math.ceil(25000 * g.period)), 25);
    assert.equal(C.outlook(s, F.route(s)).result.ledger.ledgers[0].food, 0);
  }
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([key, s]) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, [key, s]);
  await p.goto(origin);
  await ready(p);
  const verify = async () => {
    const file = await saved(p);
    for (const field of ["tick", "civic", "buildings", "company", "equip", "stock", "route", "level"])
      assert.deepEqual(file[field], s[field], field);
    assert.deepEqual(F.load(JSON.stringify(file), file.time), file);
    check();
  };
  const press = (key) => p.keyboard.press(key);
  const frame = () => p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const wait = (locator) => p.waitForSelector(locator, { timeout: 25000 });
  const read = async (text, name) => {
    await p.waitForFunction((text) => {
      const near = document.getElementById("strollNear");
      return near.offsetWidth && near.textContent.includes(text);
    }, text, { timeout: 17000 });
    await frame();
    const bounds = await p.locator("#strollAct, .street-help").evaluateAll((els) =>
      els.filter((e) => {
        const rect = e.getBoundingClientRect();
        return rect.left < 0 || rect.right > window.innerWidth || rect.bottom > window.innerHeight;
      }).map((e) => e.className || e.id));
    assert.deepEqual(bounds, []);
    await shot(p, name);
    check();
  };
  await shot(p, "square");
  await press("b");
  await wait("#buildHud");
  await press("w");
  await wait("#streetBread");
  await press("k");
  await read(shortage ? "缺 2 份" : "足粮", "counter");
  if (shortage) {
    await act(p, "street:bread");
    await read("空车", "empty");
    await verify();
    console.log("PASS starvation, empty return and ledger integrity");
    return;
  }
  await press("e");
  await wait(".edict-sheet");
  for (const cmd of ["portEdictSet:1,2", "portEdictSet:2,2", "portEdictSet:3,2"]) await act(p, cmd);
  await verify();
  await act(p, "portEdictSign");
  sign(g, policy);
  await verify();
  await press("Escape");
  await read("双粮", "banquet");
  if (process.argv.includes("--portrait")) {
    for (let i = 0; i < 7; i++) {
      await frame();
      await shot(p, "handover-" + i);
    }
  }
  await press("l");
  await frame();
  await shot(p, "daylight");
  await press("l");
  await frame();
  await shot(p, "lanterns");
  await press("l");
  await act(p, "street:bread");
  await read("今夜收麦 4 袋", "grain");
  await press("k");
  await read("今夜出炉 3 份", "bakery");
  await press("k");
  await read("面包 1 · 鲜鱼 1", "mixed");
  await press("k");
  await read("广场粮摊", "return");
  await verify();
  await press("e");
  await wait(".edict-sheet");
  await act(p, "portEdictSet:1,0");
  await act(p, "portEdictSet:2,1");
  await act(p, "portEdictSign");
  sign(g, { ration: 0, menu: 1 });
  await press("Escape");
  await read("半粮", "half");
  for (let i = 0; i < 3; i++) await press("k");
  await read("鲜鱼 0.5", "half-fish");
  await press("e");
  await wait('#window[data-page="civic"]');
  await verify();
  await p.reload();
  await ready(p);
  await verify();
  console.log("PASS K grain route, E edict, mixed delivery, half rations and reload");
}
desktop("breadline-" + width + (shortage ? "-short" : ""), run, { width, height, timeout: 125000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
