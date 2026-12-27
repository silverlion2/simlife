"use strict";
// Three real expeditions and a visit to the pier with public mouse and
// keyboard controls. R must preserve the original ship and lighthouse stops.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const { sailed, play } = require("./knell-run");
const F = require("../../js/frost/model");
const K = require("../../js/frost/knell");
const wide = process.argv.includes("--wide"),
  fine = process.argv.includes("--fine");
const w = wide ? 1440 : 960,
  h = wide ? 900 : 600;
async function inspect({ open, ready, saved, key, shot, check, file }) {
  const game = sailed();
  for (let z = 0; z < 3; z++) {
    assert(game.explore(z, 1, z));
    assert.equal(play(game, true), "victory");
    game.home();
  }
  const s = game.s;
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(undefined, "empty");
  await p.evaluate(
    ([key, s, quality]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    [key, s, fine ? "fine" : "fast"],
  );
  await p.goto(new URL("/", p.url()).href);
  await ready(p);
  const press = (k) => p.keyboard.press(k);
  const reach = (word) =>
    p.waitForFunction(
      (word) => {
        const e = document.querySelector("#strollAct");
        return !e.hidden && e.textContent.includes(word);
      },
      word,
      { timeout: 29000 },
    );
  const ring = async (z) => {
    const q = K.regions[z];
    await reach(q.bell);
    assert.match(await p.textContent("#strollAct"), /夜渡 1 次/);
    if (z === 1) await shot(p, "pier");
    if (z === 0) await p.locator("#strollAct").click();
    else await press("e");
    await reach(s.saga.bells.answered[z] ? q.memory : "震碎铃甲");
    const fits = await p.locator("#strollAct").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        // The two decorative diamonds intentionally overhang the frame.
        [...el.querySelectorAll("strong, small, em")].every((n) => {
          const a = n.getBoundingClientRect();
          return n.scrollWidth <= n.clientWidth + 1 && a.left >= r.left && a.right <= r.right;
        }) &&
        r.left >= 0 &&
        r.right < innerWidth &&
        r.top > 0 &&
        r.bottom < innerHeight
      );
    });
    assert(fits, "pier inscription fits");
    await shot(p, ["rook", "forge", "star"][z]);
  };
  await press("b");
  await ready(p);
  await press("w");
  await p.waitForSelector("#strollHud");
  await press("r");
  await reach("远征旗舰");
  await press("r");
  await ring(1);
  const turn = async (d) => {
    await p.mouse.move(w / 2, h * 0.4);
    await p.mouse.down();
    await p.mouse.move(w / 2 + d, h * 0.4, { steps: 2 });
    await p.mouse.up();
  };
  await turn(-125);
  await ring(0);
  await turn(250);
  await ring(2);
  await turn(-125);
  await reach(K.regions[1].bell);
  if (fine) {
    const png = await file(p, () => press("f"), "carillon.png");
    const data = fs.readFileSync(png);
    assert(data.readUInt32BE(16) >= 3000);
    await press("l");
    await shot(p, "dusk");
    await press("l");
    await shot(p, "dawn");
  }
  await press("r");
  await reach("北港灯塔");
  await press("Escape");
  await p.waitForSelector("#strollHud", { state: "hidden" });
  const after = await saved(p);
  assert.deepEqual(after.saga.bells, s.saga.bells);
  assert.deepEqual(after.equip, s.equip);
  check();
  console.log("PASS all three dock bells, mouse and keyboard, unchanged gear and records");
}
desktop("carillon-" + w + (fine ? "-fine" : ""), inspect, { width: w, height: h, timeout: 132000 }).catch(
  (e) => {
    console.error(e);
    process.exitCode = 1;
  },
);
