"use strict";
// All three goods come from ordinary open-market purchases, the old
// brewery and signed transfers. Inspect the shop the same way a player
// can, including the short walk back from the counting desk.
const { town } = require("./sally-run"),
  desktop = require("./pc-fixture");
const O = require("../../js/frost/ordinance"),
  F = require("../../js/frost/model");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  L = B.larder;
const assert = require("node:assert/strict");
const at = B.index(9, 3);
const small = process.argv.includes("--small");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
function schedule(g, action, value, n = 0) {
  const command = L.quote(g, at, action, value, n);
  assert(command && L.sign(g, command));
}
function complete() {
  const g = town(),
    s = g.s,
    c = s.civic;
  const ops = [
    ...B.avenue(8, 2, 8, 8),
    ...B.avenue(4, 4, 14, 4),
    ...B.avenue(7, 2, 12, 2),
    ...B.avenue(6, 6, 12, 6),
    ...B.avenue(12, 2, 12, 6),
  ];
  for (const i of new Set(ops.map((o) => o.at))) ops.push({ op: "rise", at: i });
  function site(x, y, k, c = B.types[k].dye, l = 1, r = 0) {
    const at = B.index(x, y);
    ops.push(B.place(at, k, r, c));
    for (let i = 1; i < l; i++) ops.push({ op: "rise", at });
  }
  site(9, 3, 20, 1, 3);
  site(11, 3, 1, 0);
  site(7, 3, 1, 3);
  site(6, 3, 2, 0, 2);
  site(5, 3, 1, 1);
  site(13, 3, 2, 3, 2);
  site(14, 3, 1, 3);
  site(9, 1, 11, 3, 2);
  site(11, 1, 1, 1);
  site(13, 5, 1, 2);
  site(7, 5, 10);
  site(5, 5, 1, 1);
  site(11, 5, 10);
  site(13, 6, 1, 0, 1, 3);
  const q = B.quote(s, ops);
  if (q.error || !q.afford) throw Error(q.error || JSON.stringify(q.payment));
  assert(C.develop(g, q));
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(s), menu: 0, tap: 1 }).ticket));
  for (let i = 0; i < 5; i++) {
    g.advance(s.time + Math.ceil(g.period * 5000));
  }
  function fill(i, n) {
    while (i !== 2 && L.balance(c, i) < n) assert(C.trade(g, L.kinds[i], 5, C.quote(c, L.kinds[i]).buy));
    while (n > 0) {
      const amount = n >= 5 ? 5 : 1;
      schedule(g, "transfer", i, amount);
      n -= amount;
    }
  }
  fill(0, 10);
  fill(1, 8);
  fill(2, 7);
  schedule(g, "plan", 1);
  schedule(g, "dest", 1);
  const work = C.outlook(s, F.route(s)).result.ledger.south;
  const l = work.by.get(at);

  assert(l.open && l.granary?.runs.some((r) => r.way === "home" && r.kind === 1));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

async function run({ context, origin, key, open, ready, saved, check, shot }) {
  const s = complete(),
    p = await open(context, "empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([k, state, q]) => {
      localStorage.setItem(k, JSON.stringify(state));
      localStorage.setItem("frost.quality", q);
    },
    [key, s, small ? "fast" : "fine"],
  );
  await p.goto(origin);
  await ready(p);
  check();
  await p.evaluate((at) => {
    // Read-only probe. The camera changes through real mouse gestures.
    const step = Art.stewards.step;
    Art.stewards.step = (d, dt, v = d.view) => {
      step(d, dt, v);
      window.booth = () => {
        const p = Art.parcels.center(d.net.cells[at]);
        const o = d.life.children.find((q) => q.userData.shelf?.at === at);
        const desk = d.life.children.find((q) => q.userData.docket?.at === at);
        const duty = d.work.by.get(at).granary.runs;
        return {
          street: !d.pose,
          selected: d.selected,
          focus: d.pose && Art.survey.project(d, p.x, p.z, 2.94),
          angle: d.pose?.a,
          pitch: d.pose?.pitch,
          span: d.pose?.h,
          visible: o?.visible,
          stock: o?.userData.shelf,
          kind: desk?.userData.docket.kind,
          seconds: desk?.userData.docket.seconds,
          deliveries: duty.filter((r) => r.way === "home").length,
          rigs: d.life.children.filter((q) => q.userData.supply?.at === at).length,
        };
      };
    };
  }, at);
  const press = (k) => p.keyboard.press(k),
    read = () => p.evaluate(() => window.booth());
  const aim = async (button, dx, dy) => {
    const x = Math.floor(width * 0.63),
      y = Math.floor(height * 0.48);
    await p.mouse.move(x, y);
    await p.mouse.down({ button });
    await p.mouse.move(x + dx, y + dy, { steps: 2 });
    await p.mouse.up({ button });
  };
  const settle = async () => {
    await p.mouse.move(6, 12);
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await p.waitForFunction(() => !document.querySelector("#notice").textContent);
  };
  const photo = async (name, ale) => {
    const view = await read();
    assert(view.visible && view.kind === 1 && view.deliveries > 0 && view.rigs > 0);
    assert.deepEqual(view.stock, { at, loaves: 10, brine: 8, ale });
    console.log(name, view);
    await shot(p, name);
    check();
  };
  await press("F6");
  await p.waitForFunction(() => !!window.booth?.().focus);
  const { focus } = await read();
  await p.mouse.dblclick(focus.x, focus.y);
  await p.waitForFunction((a) => window.booth().selected === a, at);
  await press("h");
  await settle();
  const d = await read();
  await aim("middle", Math.round((d.angle - 0.325) / 0.006), Math.round((0.388 - d.pitch) / 0.004));
  if (d.span > 11.5) await press("=");
  if (d.span > 14) await press("=");
  await settle();
  await photo("exchange", 7);
  await press("h");
  await press("j");
  await p.waitForFunction(() => window.booth().street);
  await p.waitForSelector("#strollNear");
  await settle();
  const sign = () => p.innerText("#strollNear");
  assert.match(await sign(), /常平仓.*周济.*邻里/);
  assert.match(await sign(), /面包 10.*腌鱼 8.*麦酒 7/);
  await photo("street", 7);
  await press("h");
  await p.waitForFunction(() => {
    const t = window.booth().seconds;
    return t > 2.238 && t < 3.484;
  });
  await photo("weigh", 7);
  await press("h");
  await press("e");
  await p.waitForSelector("#southHud");
  await p.waitForFunction((a) => window.booth().selected === a, at);
  assert.deepEqual((await saved(p)).civic.south, s.civic.south);
  await press("y");
  const move = p.locator('[data-sq="grainMove:2,-1"]:visible').first();
  await move.waitFor({ state: "visible", timeout: 36000 });
  assert.match(await p.innerText(".gd-mast"), /J4 常平仓.*3 级/);
  await settle();
  await shot(p, "ledger");
  await p.locator('[data-sq="grainEdit:plan,2"]:visible').click();
  await settle();
  await shot(p, "forecast");
  assert.deepEqual((await saved(p)).civic.south, s.civic.south);
  await p.locator('[data-sq="grainReset"]:visible').click();
  await move.click();
  const changed = await saved(p);
  assert.equal(changed.civic.south.tiles.find((t) => t.at === at).ale, 6);
  assert.equal(changed.civic.edict.brew, s.civic.edict.brew + 1);
  assert.deepEqual(F.load(JSON.stringify(changed), changed.time), changed);
  await press("Escape");
  await press("j");
  await p.waitForFunction(() => window.booth().street && window.booth().stock?.ale === 6);
  await settle();
  assert.match(await sign(), /麦酒 6/);
  await photo("withdrawn", 6);
  check();
}
if (require.main === module)
  desktop("storehouse-" + width, run, { width, height, timeout: 136000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { complete, at };
