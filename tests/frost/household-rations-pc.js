"use strict";
// Day three welcomes a resident, day ten loses one. Use a settled island,
// the shipped promenade shortcuts and the real player HUD at both sizes.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const { market, sign } = require("./breadline-run");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small"), width = small ? 960 : 1536, height = small ? 540 : 960;
const photos = process.argv.includes("--photos");
const moved = process.argv.includes("--moved");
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
  for (let day = 1; day <= (moved ? 4 : 10); day++) {
    C.advance(s, F.route(s), C.pace);
    if (day !== 3 && day !== (moved ? 4 : 10)) continue;
    const name = moved ? "moved-" + day : day === 3 ? "arrive" : "depart";
    const r = s.civic.edict.last;
    if (moved) assert(day === 3 ? g.relocate(3, 7) : g.relocate(7, 3));
    const forecast = C.outlook(s, F.route(s)).next.civic.edict.last.plates[0], paid = r.plates[0];
    assert.equal(forecast.site !== paid.site, moved);
    assert.equal(r.settlers - r.settlersBefore, day === 3 ? 1 : moved ? 0 : -1);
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
    const quantity = forecast.food + "/" + forecast.need;
    await read("广场粮摊", C.key(forecast.site), "拟配 " + quantity, "今夜 " + quantity);
    await shot(p, name + "-forecast");
    if (photos) {
      await press("h");
      for (let i = 0; i < 4; i++) await press("Equal");
      await frames(2);
      await shot(p, name + "-counter");
      await press("h");
    }
    await press("v");
    await read("上夜交班", C.key(paid.site), "民心 " + r.favorBefore + "→" + r.favor,
      "面包 " + paid.bread + " · 鲜鱼 " + paid.fish, "户税 " + paid.tax + " 金",
      "实领 " + paid.food + "/" + paid.need, day === 3 ? "迁入 1" : moved ? "缺水" : "迁出 1");
    if (day !== 3) await read(moved ? "断路" : "缺粮 2 份");
    await frames(small && !photos ? 2 : 9);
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
