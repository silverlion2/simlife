"use strict";
// Exercise the public port commands on an earned exchange, not a synthetic
// balance sheet. No route ticks, market receipts or civic credits are gifted.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/watch");
const N = require("../../js/frost/neighbors");
const { run } = require("./homecoming");
const { metropolis } = require("./metropolis");
const reload = (s) => F.load(JSON.stringify(s), s.time);
let seed;
const harbor = () => run(2, reload((seed ??= metropolis().s)));
function buy(g, i, n) {
  while (n) {
    const step = n >= 5 ? 5 : 1;
    assert(C.trade(g, i, step, C.quote(g.s.civic, i).buy));
    n -= step;
  }
}
function exportLot(g, lane) {
  const { s } = g;
  const o = C.order(s, lane);
  const before = s.stock[4];
  const goods = s.civic.goods.slice();
  o.cost.forEach((n, i) => buy(g, i, n));
  const paid = before - s.stock[4];
  assert(C.fulfill(g, lane, o.id, o.stamp));
  assert.equal(C.collect(g), o.payout);
  assert.deepEqual(s.civic.goods, goods);
  return { o, paid };
}
test("full-price ships are finite and independent, excess cargo always loses money on immediate resale", () => {
  const g = harbor(), { s } = g, c = s.civic;
  assert.equal(c.works[2], 1);
  C.collect(g);
  const before = structuredClone(s);
  for (const lane of [2, 0, 1]) {
    for (let i = 0; i < 12; i++) {
      const { o, paid } = exportLot(g, lane);
      const base = o.cost.reduce((n, qty, k) => n + qty * C.prices[k], 6);
      if (i >= 4) {
        assert(o.payout < paid, o.name + " must not earn money solely from purchases");
        assert.equal(o.seals, 0);
        assert.equal(o.payout, base);
      } else {
        assert.equal(o.payout, Math.round(1.3 * base));
        assert.equal(o.seals, lane + 1);
      }
      assert.equal(o.remaining, Math.max(0, 4 - i));
      assert.equal(c.manifests[lane], Math.min(i + 1, 4));
    }
  }
  assert.deepEqual(c.manifests, [4, 4, 4]);
  assert.deepEqual(c.orders, before.civic.orders.map((n) => n + 12));
  assert.equal(c.seals - before.civic.seals, 24);
  assert(s.stock[4] < before.stock[4]);
  assert.equal(c.day, before.civic.day);
  assert.equal(s.time, before.time);
  assert.deepEqual(reload(s), s);
  // Every request under every price schedule, including autumn wheat.
  for (let season = 0; season < 4; season++) {
    const probe = reload(s), f = probe.civic;
    f.day = season * C.quarter;
    for (let i = 0; i < 4; i++) {
      for (const lane of [0, 1, 2]) {
        const o = C.order(probe, lane);
        assert(o.payout < o.cost.reduce((n, qty, k) => n + qty * C.quote(f, k).buy, 0));
        assert.equal(o.seals, 0);
        f.orders[lane]++;
      }
    }
  }
});
test("midnight refreshes permits once, without reordering cargo, overwriting a forecast or repeating a ticket", () => {
  const g = harbor(), { s } = g, c = s.civic;
  C.collect(g);
  const first = C.order(s, 0);
  for (let i = 0; i < 4; i++) exportLot(g, 0);
  const fifth = C.order(s, 0);
  assert.equal(first.id, fifth.id);
  assert(fifth.ready && !fifth.remaining);
  assert(!C.fulfill(g, 0, first.id, first.stamp));
  const before = structuredClone(s);
  const p = C.forecast(s, F.route(s), C.pace - 1);
  assert.notEqual(p.next.civic.manifests, c.manifests);
  assert.deepEqual(p.next.civic.manifests, [4, 0, 0]);
  const night = C.outlook(s, F.route(s));
  assert(!Object.hasOwn(night.next.civic, "manifests"));
  assert.deepEqual(s, before);
  const away = run(3, reload(s));
  away.advance(away.s.time + Math.ceil(away.period * C.pace * 1000), true);
  C.advance(s, F.route(s), C.pace);
  assert.deepEqual(c, night.next.civic);
  assert.deepEqual(away.s.civic, c);
  assert(!C.fulfill(g, 0, fifth.id, fifth.stamp));
  assert.equal(C.order(s, 0).remaining, 4);
  assert.equal(C.order(s, 0).id, fifth.id);
  assert.deepEqual(reload(s), s);
});
test("cargo deliveries still advance the tailor's accepted commission without minting new seals", () => {
  const g = harbor(), { s } = g;
  C.collect(g);
  for (let i = 0; i < 4; i++) exportLot(g, 1);
  for (const phase of [0, 1, 2]) {
    assert(N.accept(g, 4, phase));
    if (phase < 2) assert(N.claim(g, 4, phase));
  }
  C.collect(g);
  const before = s.civic.seals;
  for (const n of [1, 2]) {
    exportLot(g, 1);
    assert.equal(s.neighbors.progress[4], n);
  }
  assert(N.ready(s, 4));
  assert.equal(s.civic.seals, before);
  assert.deepEqual(reload(s), s);
});
test("a workshop under emergency closure cannot dispatch orders even with all required goods", () => {
  const g = harbor(), { s } = g, c = s.civic;
  assert(W.charter(g, -1));
  // Keep patrols at the hall to allow ordinary incidents on distant lots.
  const roads = C.inspect(s).roads;
  for (let i = 0; i < 3; i++) assert(W.deploy(g, i, s.buildings[0].site, false, C.plots, roads));
  const found = new Set();
  for (let n = 0; n < 60 && found.size < 2; n++) {
    if (C.roster(s).level(10)) {
      for (const k of [2, 3, 5, 7]) if (c.goods[k] < 8) buy(g, k, 5);
    }
    C.advance(s, F.route(s), C.pace);
    for (const [lane, type] of [[1, 10], [2, 14]]) {
      if (found.has(type) || C.roster(s).level(type)) continue;
      assert(W.closed(s.buildings.find((b) => b.type === type)));
      const o = C.order(s, lane), before = structuredClone(s);
      assert(C.fits(c.goods, o.cost));
      assert(!o.open && !o.ready && !C.fulfill(g, lane, o.id));
      if (type === 10) assert(!C.trade(g, 1, 1, C.quote(c, 1).buy));
      assert.deepEqual(s, before);
      found.add(type);
    }
  }
  assert.equal(found.size, 2);
});
test("a legacy harbor needs no counters, invalid counters cannot manufacture available ships", () => {
  const g = run();
  assert(C.found(g));
  const { s } = g, c = s.civic;
  assert(!Object.hasOwn(c, "manifests"));
  assert.equal(C.order(s, 0).remaining, 4);
  assert(C.fulfill(g, 0, C.order(s, 0).id));
  assert.deepEqual(c.manifests, [1, 0, 0]);
  const legacy = reload(s);
  delete legacy.civic.manifests;
  assert.deepEqual(reload(legacy), legacy);
  assert.equal(C.order(legacy, 0).remaining, 4);
  for (const bad of [null, {}, [], [0, 0, 0], [1, 0], [1, 0, 0, 0], [2, 0, 0], [0, 1, 0],
    [5, 0, 0], [-1, 0, 0], [0.5, 0, 0], ["1", 0, 0]]) {
    const corrupt = structuredClone(s);
    corrupt.civic.manifests = bad;
    assert.throws(() => reload(corrupt), /存档/);
  }
});

function portDesk(g) {
  const fs = require("node:fs"), vm = require("node:vm");
  const guild = vm.runInNewContext(fs.readFileSync(require.resolve("../../js/frost/guild"), "utf8") + "\nFrostGuild", {
    Frost: F, FrostCivic: C, FrostCompany: require("../../js/frost/company"), FrostDistrict: {},
    FrostFolk: { jobs: () => 0 }, FrostWatch: W, FrostBrigade: { commands: [] },
  });
  const ui = guild.state();
  ui.tab = 2;
  function page() {
    const before = structuredClone(g.s), buttons = {};
    let body;
    guild.panel(g, ui, {
      btn(key, label, cls, disabled) {
        buttons[key] = { label, disabled };
        return label;
      },
      resource: (i) => F.resources[i],
      title: (_, html) => { body = html; },
    });
    assert.deepEqual(g.s, before);
    assert(!/undefined|NaN|\bnull\b/.test(body));
    return { buttons, body };
  }
  const click = (key) => {
    const [cmd, param] = key.split(":");
    return guild.act(g, ui, cmd, param, { say() {}, chime() {} });
  };
  return { page, click };
}
test("the rendered market requires a deliberate bulk confirmation and invalidates it at midnight", () => {
  const g = harbor(), { s } = g, c = s.civic;
  const { page, click } = portDesk(g);
  C.collect(g);
  for (let i = 0; i < 4; i++) {
    const o = C.order(s, 0), button = "portDeliver:0," + o.id;
    o.cost.forEach((n, k) => buy(g, k, n));
    assert.equal(page().buttons[button].label, "交货");
    assert(click(button));
    assert(!click(button));
  }
  const bulk = "portCargo:0,0", send = "portCargoSend:0,0";
  const q = page();
  assert(!q.buttons["portDeliver:0,0"]);
  assert.match(q.body, /船额 0\/4/);
  assert.match(q.body, /无港印/);
  assert.match(q.body, /入夜/);
  assert.equal(q.buttons[bulk].label, "散货出口");
  const before = structuredClone(s);
  assert(!click("portDeliver:0,0") && !click(send));
  assert(!click(bulk));
  assert.equal(page().buttons[send].label, "确认出口");
  assert(!click("portCargoBack"));
  assert(!page().buttons[send] && !click(send));
  assert.deepEqual(s, before);
  click(bulk);
  page();
  C.advance(s, F.route(s), C.pace);
  const next = structuredClone(s);
  assert(!click(send));
  const refreshed = page();
  assert(!refreshed.buttons[send] && !refreshed.buttons[bulk]);
  assert.match(refreshed.body, /船额 4\/4/);
  assert.deepEqual(s, next);
  // A later same-day bulk sale pays exactly what was confirmed.
  for (let i = 0; i < 4; i++) {
    const o = C.order(s, 0);
    if (!o.ready) o.cost.forEach((n, k) => buy(g, k, n));
    assert(C.fulfill(g, 0, o.id));
  }
  const cargo = C.order(s, 0);
  if (!cargo.ready) cargo.cost.forEach((n, k) => buy(g, k, n));
  const gold = c.bank, seals = c.seals;
  page();
  click(bulk);
  page();
  assert(click(send));
  assert.equal(c.bank, gold + cargo.payout);
  assert.equal(c.seals, seals);
  assert(!click(send));
});

test("pausing the squad preserves the paid list, the treasury ceiling never spends a failed delivery", () => {
  const g = harbor(), s = g.s, c = s.civic, cap = 999999999;
  C.collect(g);
  for (let i = 0; i < 4; i++) exportLot(g, 0);
  exportLot(g, 1);
  s.paused = true;
  const paused = run(8, reload(s));
  paused.advance(s.time + 1200000, true);
  assert.deepEqual(paused.s.civic, c);
  assert.deepEqual(paused.s.civic.manifests, [4, 1, 0]);
  const saved = reload(paused.s);
  const resumed = run(8, saved);
  saved.paused = false;
  resumed.advance(saved.time + Math.ceil(resumed.period * C.pace * 1000), true);
  assert(!Object.hasOwn(saved.civic, "manifests"));
  assert.deepEqual(reload(saved), saved);
  const cargo = C.order(s, 0), ship = C.order(s, 1);
  assert(cargo.ready && ship.ready);
  c.bank = cap - cargo.payout + 1;
  assert(!C.order(s, 0).ready);
  const before = structuredClone(c);
  assert(!C.fulfill(g, 0, cargo.id, cargo.stamp));
  assert.deepEqual(before, c);
  c.seals = cap;
  c.bank = 0;
  assert(!C.order(s, 1).ready && !C.fulfill(g, 1, ship.id));
  c.bank = cap - cargo.payout;
  assert(C.fulfill(g, 0, cargo.id, cargo.stamp));
  assert.equal(c.bank, cap);
  assert.equal(c.seals, cap);
  assert.deepEqual(c.manifests, [4, 1, 0]);
  assert.deepEqual(reload(s), s);
});
