"use strict";
// The same in-game half ration and first paid guard as a new charter.
// No direct access to the renderer or action handlers in these checks.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const { market, sign } = require("./breadline-run");
const desktop = require("./pc-fixture");
const pair = process.argv.includes("--pair");
const small = process.argv.includes("--small"), width = small ? 960 : 1440, height = small ? 540 : 900;
async function run({ context, origin, key, open, ready, saved, check, act, shot }) {
  const g = market(), s = g.s;
  const quote = sign(g, { tap: 2, watch: 2, ration: 0 });
  C.advance(s, F.route(s), C.pace);
  assert.deepEqual(s.civic.edict.last, quote);
  assert(quote.stitched && quote.duty && quote.served && quote.half === 1);
  if (pair) {
    C.advance(s, F.route(s), C.pace);
    const r = s.civic.edict.last;
    assert(r.served && r.halfBefore === 1 && r.stitched && r.duty === 2);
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
  async function verify() {
    const file = await saved(p);
    for (const field of ["tick", "civic", "buildings", "company", "equip", "bastion", "stock", "route", "level"])
      assert.deepEqual(file[field], s[field], field);
    assert.deepEqual(F.load(JSON.stringify(file), file.time), file);
    check();
  }
  const press = (key) => p.keyboard.press(key);
  const next = async () => p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  async function read(text, label, name) {
    await p.waitForFunction(([text, label]) => {
      const near = document.getElementById("strollNear"), hail = document.getElementById("strollHail");
      return near.offsetWidth && near.textContent.includes(text) && hail.offsetWidth &&
        hail.getAttribute("aria-keyshortcuts") === "V" && hail.textContent.includes(label);
    }, [text, label], { timeout: 17000 });
    await next();
    const bounds = await p.locator("#strollAct, .street-help").evaluateAll((els) =>
      els.filter((e) => {
        const rect = e.getBoundingClientRect();
        return rect.left < 0 || rect.right > window.innerWidth || rect.bottom > window.innerHeight;
      }).map((e) => e.className || e.id));
    assert.deepEqual(bounds, []);
    await shot(p, name);
    if (process.argv.includes("--portrait") && ["ale", "cloth", "watch"].includes(name)) {
      for (let i = 0; i < 4; i++) {
        await next();
        await shot(p, name + i);
      }
    }
  }
  await press("b");
  await p.waitForSelector("#buildHud");
  await press("w");
  await p.waitForSelector("#streetBread");
  await press("k");
  await read("广场粮摊", "上夜交班", "square");
  await act(p, "street:dole");
  await read("面包 0.5", "看麦酒", "food");
  await press("v");
  await read("开席 1 桶", "看军衣", "ale");
  await act(p, "street:dole");
  await read("领布 1 匹", "看军饷", "cloth");
  await press("v");
  await read(pair ? "中闸弩卫、东闸木工" : "中闸弩卫", "回今夜", "watch");
  await press("e");
  await p.waitForSelector(".edict-sheet");
  await verify();
  await act(p, "portEdictSet:4,0");
  await act(p, "portEdictSign");
  sign(g, { watch: 0 });
  await press("Escape");
  await read("已撤岗", "回今夜", "leave");
  await press("v");
  await read("今夜", "上夜交班", "today");
  await press("k");
  await p.waitForFunction(() => document.getElementById("strollNear").textContent.includes("麦车"), null, { timeout: 17000 });
  assert(await p.locator("#strollHail").isHidden());
  await verify();
  await p.reload();
  await ready(p);
  await verify();
  console.log("PASS V ration, tap, cloth, watch, E dismissal, K cargo and reload");
}
desktop("dole-" + width + (pair ? "-pair" : ""), run, { width, height, timeout: 90000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
