"use strict";
// Earn both standards by escorting the carts. Use only shipped controls
// to hoist them and move between the street, district and active siege.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const B = require("../../js/frost/borough");
const R = require("../../js/frost/relief");
const W = require("../../js/frost/winter");

function earn() {
  const g = require("./winter-run").beginner(71);
  assert(g.enterWinter(1, 1));
  for (let i = 0; i < 6300 && !g.result; i++) {
    const c = g.siege.relief.cart;
    const x = c.x + (c.x > 0 ? -1.39 : 1.39) - g.h.x, z = c.z - g.h.z + 0.18;
    const d = Math.hypot(x, z);
    const moving = R.pending(g) && d > 0.16;
    g.move.x = moving ? x / d : 0;
    g.move.z = moving ? z / d : 0;
    if (R.canRush(g)) assert(R.rush(g));
    if (g.enemies.length) {
      if (g.nearest(g.h, 4.6)) g.use(1);
      for (const key of [3, 2, 0]) g.use(key);
    }
    g.step(1 / 60);
  }
  assert.equal(g.result, "victory");
  assert.equal(g.siege.relief.saved, 3);
  g.home();
  for (const n of [0, 1, 2]) assert(W.owns(g.s.civic.winter, n));
  const at = (x, z, k, dye = 0) => B.place(B.index(x, z), k, 0, dye);
  const ops = [
    ...B.avenue(4, 2, 12, 2), at(4, 2, 17), at(12, 2, 17, 1),
    at(3, 2, 16), at(13, 2, 16, 1), at(2, 2, 18), at(14, 2, 18, 1),
    at(5, 3, 1), at(7, 3, 2), at(10, 3, 1, 3), at(11, 3, 3),
  ];
  assert(C.develop(g, B.quote(g.s, ops)));
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g.s;
}

async function run({ context, origin, key, open, ready, act, shot, check, saved }) {
  const s = earn();
  console.log("Escorted all carts. Returned to town at level", s.level);
  const p = await open(context, "empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([key, s]) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", innerWidth < 1000 ? "fast" : "fine");
  }, [key, s]);
  await p.goto(origin);
  check();
  await ready(p);
  const press = (k) => p.keyboard.press(k);
  const go = (command) => act(p, command);
  const settle = () => p.evaluate(() =>
    new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const frame = async (label) => {
    await p.mouse.move(7, 25);
    await settle();
    await shot(p, label);
  };
  const observe = async () => p.evaluate(() => {
    const original = Art.laurels.step;
    Art.laurels.step = (view) => {
      original(view);
      window.readEnsigned = () => {
        const ids = [];
        const v = view.south?.life ?? view.scene;
        v.traverseVisible((mesh) => {
          if (mesh.userData.laurel) ids.push(mesh.userData.laurel);
        });
        const center = FrostBorough.point(FrostBorough.index(8, 1));
        const lot = view.south && Art.survey.project(view.south, center.x, center.z, 5.216);
        return { ids, siege: !!view.game.siege, street: !!view.stroll, south: !!view.south, lot };
      };
    };
  });
  const scan = () => p.evaluate(() => window.readEnsigned());
  const close = async () => {
    await press("Escape");
    await p.waitForSelector("#window", { state: "hidden" });
  };
  const raise = async (id) => {
    await press("F4");
    await go("winter:1");
    await go("winterFlag:" + id);
    assert.equal((await saved(p)).civic.winter.flag, id);
    await close();
    await settle();
    assert.deepEqual((await scan()).ids, id ? [id, id] : []);
    check();
  };
  const street = async (name) => {
    await press("b");
    await p.waitForSelector("#streetWalk");
    await press("w");
    await p.waitForSelector("#strollHud");
    await press("r");
    await p.waitForFunction(() => document.querySelector("#streetTitle").textContent === "双旌潮门");
    await frame(name + "-street");
    await press("h");
    await frame(name + "-gate");
    if (name === "fire") {
      await press("l");
      await frame("fire-day");
      await press("l");
      await frame("fire-night");
    }
    await press("b");
    await p.waitForSelector("#strollHud", { state: "hidden" });
    if (await p.locator("#streetWalk").isVisible()) await press("Escape");
    await settle();
  };
  await observe();
  await raise(1);
  await frame("wheat-town");
  await street("wheat");
  await raise(0);
  await raise(2);
  await street("fire");
  await p.reload();
  await ready(p);
  await observe();
  await settle();
  assert.deepEqual((await scan()).ids, [2, 2]);
  await press("F6");
  await p.waitForSelector("#southHud");
  await frame("district");
  const district = await scan();
  assert(district.south);
  assert.deepEqual(district.ids, [2, 2, 2]);
  await p.mouse.dblclick(district.lot.x, district.lot.y);
  await frame("district-detail");
  await press("F6");
  await p.waitForSelector("#southHud", { state: "hidden" });
  await press("F4");
  await go("wallRank:1");
  await go("wallGo");
  await p.waitForFunction(() => window.readEnsigned()?.siege);
  await p.waitForSelector("#transition", { state: "hidden" });
  await frame("watch");
  const watch = await scan();
  assert(watch.siege);
  assert.deepEqual(watch.ids, [2, 2, 2]);
  check();
}
module.exports = { earn };
if (require.main === module) {
  const small = process.argv.includes("--small");
  const width = small ? 960 : 1536, height = small ? 540 : 960;
  desktop("laurels-pc-" + width, run, { width, height, timeout: 90000 }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
