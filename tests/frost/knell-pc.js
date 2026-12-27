"use strict";
// Exercise the shipped input router and real WebGL expedition, starting at
// the shipyard with a normal save. Browser code only sees public controls.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { sailed, play } = require("./knell-run");
const F = require("../../js/frost/model");
const K = require("../../js/frost/knell");
const H = require("../../js/frost/heritage");
const wide = process.argv.includes("--wide");
const w = wide ? 1440 : 960,
  h = wide ? 900 : 600;
async function inspect({ open, ready, act, saved, shot, key, check }) {
  const p = await open(undefined, "empty");
  const game = sailed();
  const s = game.s;
  assert(game.explore(1, 1, 2));
  assert.equal(play(game, true), "victory");
  game.home();
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  await p.evaluate(
    ([key, s]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    [key, s],
  );
  await p.goto(new URL("/", p.url()).href);
  await ready(p);
  const cmd = (a) => act(p, a);
  const press = (a) => p.keyboard.press(a);
  const wait = (q) => p.waitForSelector(q, { state: "visible" });
  const focus = (a) => p.evaluate((a) => document.activeElement?.dataset.act === a, a);
  const save0 = await saved(p);
  // The outing above left a physical prize in the player's real
  // inventory. Its read-only chart must lead to this exact piece.
  const first = save0.fights[0];
  const W = require("../../js/frost/wake-log");
  const A = require("../../js/frost/arsenal");
  const prize = W.locate(save0, first, A);
  assert(prize);
  await press("F9");
  await cmd("battleMode:3");
  await wait("#wakeTime");
  assert.match(await p.textContent(".jr-hero"), /夜渡/);
  assert.equal(await p.locator("#wakeTime").inputValue(), String(first.ms));
  await p.locator("#wakeTime").press("Home");
  assert.equal(await p.locator("#wakeTime").inputValue(), "0");
  assert.equal(await p.locator(".wc-room.lit").count(), 1);
  await p.locator(".wc-moment.peal").first().click();
  assert.match(await p.textContent('.wc-moment[aria-current="true"]'), /灯火破甲/);
  await shot(p, "walk-log");
  await p.locator("button.wc-loot").click();
  await wait("#wakeItems .dossier");
  assert((await p.textContent("#wakeItems")).includes(prize.name));
  await cmd("battlePrize:0");
  await wait(".loot-grid .chosen");
  assert((await p.locator(".loot-grid .chosen").getAttribute("title")).includes(prize.name));
  await press("Escape");
  await p.waitForSelector("#veil", { state: "hidden" });
  assert.deepEqual((await saved(p)).fights, save0.fights);
  await press("n");
  await cmd("isle:1");
  await cmd("knell:0");
  await wait(".kb-page");
  assert(await focus("knell:0"));
  assert.equal(await p.locator(".kb-seal.bright").count(), 1);
  await cmd("knellPick:1");
  assert(await focus("knellPick:1"));
  await cmd("chartRank:1");
  assert.equal(await p.textContent(".dial-setting b"), "第 2 阶");
  await shot(p, "orders");
  await cmd("knell:1");
  assert.equal(await p.textContent(".dial-setting b"), "第 1 阶");
  const current = K.regions[1];
  assert((await p.textContent(".kb-legend")).includes(current.memory));
  await cmd("knellPick:2");
  assert((await p.textContent(".kb-reward")).includes(H.bySlot[current.slots[2]].name));
  await cmd("knellBack");
  assert(await focus("knell:1"));
  await cmd("knell:1");
  await shot(p, "foundry");
  await cmd("knellStart");
  await ready(p);
  await p.waitForFunction(() => document.querySelector("#place").textContent.includes("夜渡"));
  await shot(p, "landing");
  await press("m");
  await wait(".kb-pin");
  assert.equal(await p.locator(".waypoint").count(), 9);
  assert.equal(await p.locator(".waypoint.beacon:enabled").count(), 2);
  assert((await p.textContent(".kb-status")).includes("离开码头"));
  const rooms = p.locator(".ws-map"),
    next = p.locator(".waypoint.beacon").first();
  await next.focus();
  assert.match(await p.textContent(".ws-reading"), /引航灯/);
  assert.equal(await rooms.getAttribute("data-route"), "quiet");
  assert((await p.getAttribute(".ws-path", "d")).length > 2);
  await press("ArrowRight");
  assert(!(await next.evaluate((e) => e === document.activeElement)));
  const modes = p.locator(".ws-choice button");
  await modes.last().click();
  assert.equal(await rooms.getAttribute("data-route"), "direct");
  await modes.first().click();
  assert.equal(await rooms.getAttribute("data-route"), "quiet");
  await next.hover();
  await shot(p, "chart");
  if (wide) await next.click();
  else {
    await next.focus();
    await press("Enter");
  }
  await p.waitForFunction(() => /追来|灯火|执铃人进场/.test(document.querySelector("#place").textContent));
  check();
  await press("m");
  await wait(".kb-status");
  await shot(p, "pursuit");
  await cmd("leave");
  await cmd("home");
  await ready(p);
  await p.reload();
  await ready(p);
  const after = await saved(p);
  assert.deepEqual(after.saga.bells, save0.saga.bells);
  assert.deepEqual(after.equip, save0.equip);
  assert(after.laps >= save0.laps);
  console.log("PASS night selection, ranking, targeted loot, atlas travel, pursuit and retreat");
}
desktop("knell-pc-" + w, inspect, { width: w, height: h, timeout: 150000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
