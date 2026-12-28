"use strict";
// Day three welcomes a resident, day ten loses one. Use a settled island,
// the shipped promenade shortcuts and the real player HUD at both sizes.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const { market, sign } = require("./breadline-run");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small"), width = small ? 960 : 1536, height = small ? 540 : 960;
const photos = process.argv.includes("--photos");
async function run({ context, origin, key, open, ready, saved, check, shot }) {
  const p = await open(context, "empty");
  const press = (key) => p.keyboard.press(key);
  const frames = (n) => p.evaluate((n) => new Promise((resolve) => {
    const tick = () => --n ? requestAnimationFrame(tick) : resolve();
    requestAnimationFrame(tick);
  }), n);
  async function read(...texts) {
    await p.waitForFunction((words) => {
      const near = document.getElementById("strollNear");
      return near.offsetWidth && words.every((text) => near.textContent.includes(text));
    }, texts);
    const bounds = await p.locator("#strollAct, .street-help").evaluateAll((els) =>
      els.filter((e) => {
        const rect = e.getBoundingClientRect();
        return rect.left < 0 || rect.right > window.innerWidth || rect.bottom > window.innerHeight;
      }).map((e) => e.className || e.id));
    assert.deepEqual(bounds, []);
    check();
  }
  const g = market(false), s = g.s;
  sign(g, { ration: 2, menu: 2 });
  const now = Date.now();
  await p.clock.setFixedTime(now);
  for (let day = 1; day <= 10; day++) {
    C.advance(s, F.route(s), C.pace);
    if (day !== 3 && day !== 10) continue;
    const name = day === 3 ? "arrive" : "depart";
    const r = s.civic.edict.last;
    assert.equal(r.settlers - r.settlersBefore, day === 3 ? 1 : -1);
    s.time = now;
    assert.deepEqual(F.load(JSON.stringify(s), now), s);
    await p.evaluate(([key, s, quality]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    }, [key, s, small ? "fast" : "fine"]);
    await p.goto(origin);
    await ready(p);
    await press("b");
    await p.waitForSelector("#buildHud");
    await press("w");
    await p.waitForSelector("#streetBread");
    await press("k");
    const quantity = day === 3 ? "2/2" : "0/2";
    await read("广场粮摊", "拟配 " + quantity, "今夜 " + quantity);
    await shot(p, name + "-forecast");
    if (photos) {
      await press("h");
      for (let i = 0; i < 4; i++) await press("Equal");
      await frames(2);
      await shot(p, name + "-counter");
      await press("h");
    }
    await press("v");
    await read("上夜交班", day === 3 ? "迁入 1" : "迁出 1", "民心 " + r.favorBefore + "→" + r.favor,
      day === 3 ? "面包 1 · 鲜鱼 1" : "缺粮 1 户");
    await frames(photos ? 9 : 2);
    await shot(p, name + "-census");
    if (photos) {
      await press("h");
      for (let i = 0; i < 4; i++) {
        await frames(2);
        await shot(p, name + "-service-" + i);
      }
      await press("h");
    }
    await press("v");
    await read("麦酒");
    const file = await saved(p);
    assert.deepEqual(file.civic, s.civic);
    assert.deepEqual(F.load(JSON.stringify(file), file.time), file);
    await p.goto(origin + "empty");
  }
  console.log("PASS K forecast, V ledger, mixed rations, population and unchanged civic save");
}
desktop("household-rations-" + width, run, { width, height, timeout: 90000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
