"use strict";
// Build a first wall on an open map with the real PC tools. A named
// grid point is projected into the viewport, never clicked by an API.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/bastion");
const { metropolis } = require("./metropolis");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const established = process.argv.includes("--established");
const width = small ? 960 : 1440, height = small ? 540 : 900;
function stronghold() {
  const g = metropolis(), s = g.s;
  const place = (x, y, k, c) => B.place(B.index(x, y), k, 0, c);
  const { wall, gate, tower } = B.curtain;
  const ops = [
    ...B.settlement(), ...B.avenue(3, 6, 13, 6), ...B.avenue(8, 6, 8, 10),
    ...B.avenue(3, 3, 5, 3), ...B.avenue(11, 3, 14, 3),
    place(3, 5, 11), place(5, 5, 7), place(9, 5, 1), place(10, 5, 1, 3), place(11, 5, 9),
    place(13, 5, 2), place(3, 2, 9), place(5, 2, 1, 4), place(11, 1, 8), place(13, 2, 7),
    place(11, 4, 3), place(12, 4, 1, 5), place(5, 4, 1, 0),
    place(8, 7, gate), place(3, 7, tower, 0), place(13, 7, tower, 2),
    place(4, 8, tower, 3), place(7, 8, 10), place(9, 8, 10),
  ];
  for (let x = 4; x <= 12; x++) if (x !== 8) ops.push(place(x, 7, wall, x < 8 ? 0 : 2));
  for (const i of [1, 3, 6, 7, 8, 9]) ops.push({ op: "rise", at: B.index(8, i) });
  const q = B.quote(s, ops);
  assert(!q.error && q.afford && C.develop(g, q), q.error);
  for (let i = 0; i < 2; i++) g.advance(s.time + Math.ceil(5000 * g.period));
  assert(W.available(s, 1));
  return s;
}
async function run({ context, origin, key, open, ready, saved, check, shot, act }) {
  const s = established ? stronghold() : F.initial(Date.now());
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([key, s]) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, [key, s]);
  await p.goto(origin);
  check();
  await ready(p);
  await p.evaluate(() => {
    const draw = FrostSouth.draw;
    FrostSouth.draw = (view, dt) => {
      window.plot = (at) => {
        const pos = FrostBorough.point(at);
        return Art.survey.project(view.south, pos.x, pos.z);
      };
      draw(view, dt);
    };
  });
  const press = (key) => p.keyboard.press(key);
  const frame = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const doIt = (code) => p.locator('#southHud [data-sq="' + code + '"]').first().click({ timeout: 12000 });
  const plot = async (x, y) => {
    const q = await p.evaluate((at) => window.plot(at), B.index(x, y));
    const over = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, q);
    assert.equal(over, "CANVAS", "plot behind " + over + " at " + [x, y, q.x, q.y]);
    return q;
  };
  const choose = async (x, y) => {
    const q = await plot(x, y);
    await p.mouse.click(q.x, q.y);
  };
  const drag = async (x, y, a, b) => {
    const u = await plot(x, y), v = await plot(a, b);
    await p.mouse.move(u.x, u.y);
    await p.mouse.down();
    await p.mouse.move(v.x, v.y, { steps: 3 });
    await p.mouse.up();
  };
  const scene = async (name) => {
    await p.mouse.move(16, 25);
    await frame();
    await shot(p, name);
    const bad = await p.locator(".sq-panel,.sq-scroll,.sq-top,.sq-toolbar,.sq-dock,.sq-cardbox,.sq-wide").evaluateAll(
      (els) => els.filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width && (b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 ||
          b.top < -1 || e.scrollWidth > e.clientWidth + 1);
      }).map((e) => [e.className, e.scrollWidth, e.clientWidth]));
    assert.deepEqual(bad, []);
    check();
  };
  await press("F6");
  await p.waitForFunction(() => !!window.plot);
  if (established) {
    const west = await plot(3, 7), east = await plot(13, 7);
    assert(west.x < east.x);
    await press("5");
    await scene("district");
    await doIt("map:");
    await scene("quay");
    await choose(8, 7);
    assert.match(await p.innerText(".sq-scroll"), /拆门保留街道/);
    await scene("joined");
    await press("j");
    await p.waitForSelector("#strollNear", { timeout: 12000 });
    await scene("road");
    await press("l");
    await scene("market");
    await press("l");
    await scene("moon");
    await p.reload();
    await ready(p);
    const old = await saved(p);
    assert.deepEqual(old.civic.south, s.civic.south);
    await press("F4");
    await p.waitForSelector(".wall-lanes", { timeout: 13000 });
    await scene("order");
    await p.evaluate(() => {
      const live = FrostFX.barrage.step;
      FrostFX.barrage.step = (v) => {
        live(v);
        if (v.game.siege) window.slots = v.game.siege.gates.map((gate) =>
          ({ x: v.project(gate, 1.2)[0], bonus: gate.battery }));
      };
    });
    await act(p, "wallRank:1");
    await act(p, "wallGo");
    await p.waitForFunction(() => window.slots?.length === 3, null, { timeout: 30000 });
    await p.waitForSelector("#transition", { state: "hidden", timeout: 30000 });
    await scene("battle");
    const slots = await p.evaluate(() => window.slots);
    assert(slots[0].x < slots[1].x && slots[1].x < slots[2].x);
    assert.deepEqual(slots.map((q) => q.bonus), B.network(s.civic.south.tiles).fort.lanes);
    assert.notDeepEqual(slots[0].bonus, slots[2].bonus);
    console.log("PASS map and siege agree on west, centre and east", slots);
    return;
  }
  await doIt("place:0");
  await drag(8, 0, 8, 4);
  await press("5");
  await doIt("place:17");
  await choose(8, 3);
  await doIt("place:16");
  await drag(6, 3, 10, 3);
  await press("Control+z");
  await press("Control+y");
  await doIt("place:18");
  await choose(5, 3);
  await choose(11, 3);
  await scene("ramparts");
  assert.match(await p.innerText(".sq-scroll"), /\+16 耐久/);
  await press("1");
  await doIt("place:1");
  await choose(7, 2);
  await choose(9, 2);
  await press("2");
  await doIt("place:2");
  await choose(7, 1);
  await doIt("place:3");
  await choose(9, 1);
  await press("5");
  await scene("plan");
  await press("Enter");
  await scene("estimate");
  assert.equal((await saved(p)).civic.south, null);
  await doIt("build");
  const file = await saved(p), b = file.civic.south;
  assert.deepEqual(F.load(JSON.stringify(file), file.time), file);
  assert.deepEqual(file.stock, [1, 18, 6, 0, 20]);
  assert.deepEqual([0, 1, 2].map((i) => B.battery(b.tiles, i)),
    [{ hp: 0, power: 5 }, { hp: 16, power: 0 }, { hp: 0, power: 5 }]);
  await scene("built");
  await choose(8, 3);
  await scene("gate");
  assert.match(await p.innerText(".sq-scroll"), /拆门保留街道/);
  await press("j");
  await p.waitForSelector("#strollNear", { timeout: 12000 });
  await scene("street");
  await press("l");
  await scene("sunlit");
  await press("l");
  await scene("night");
  await press("e");
  await p.waitForSelector("#southHud", { timeout: 15000 });
  await scene("detail");
  console.log("PASS public construction, fortification quote, load and walk");
}
if (require.main === module) desktop("curtain-" + width + (established ? "-city" : ""), run, { width, height, timeout: 70000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
module.exports = { stronghold };
