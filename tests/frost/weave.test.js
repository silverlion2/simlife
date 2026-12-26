"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const C = require("../../js/frost/civic");
const D = require("../../js/frost/dispatches");
const B = require("../../js/frost/ballads");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");

const trip = (g, i, n, away = false) => {
  g.setRoute(i);
  assert.equal(g.advance(g.s.time + Math.ceil(g.period * n * 1000), away), n);
};
const copy = (s) => F.load(JSON.stringify(s), s.time);
const mill = (g) => assert(g.build(7, { type: 12, style: 0, skin: 0, turn: 0 }));
const shirts = (level = 5) => {
  const g = new F.World(F.initial(0));
  for (let i = 0; i < 4; i++) trip(g, i, level >= 4 ? 2000 : 700);
  for (let i = 0; i < 4; i++) for (let k = 0; k < level; k++) assert(Q.train(g, "banner", i, k));
  return g;
};
const patterns = (level) => {
  const g = shirts(level);
  mill(g);
  trip(g, 0, 60);
  return g;
};
const stitch = (g, i, code) => {
  const quote = Q.loom(g.s, i, code);
  assert(quote?.ready, quote?.reason);
  assert(Q.stitch(g, i, code, quote.stamp));
  return quote;
};

test("a first border uses real production, shared in both directions; a single flag keeps all its old power", () => {
  const g = shirts(2),
    s = g.s,
    a = s.company,
    code = Q.tie(1, 1);
  assert(Q.choose(g, "banner", 0));
  assert.deepEqual(copy(s), s);
  assert(!Object.hasOwn(a, "weave"));
  const single = Q.bonus(s);
  assert.deepEqual(single, { vital: 32, armor: 8 });
  assert.match(Q.loom(s, 0, code).reason, /开市/);
  assert(C.found(g));
  assert.match(Q.loom(s, 0, code).reason, /织造坊/);
  mill(g);
  assert.equal(s.civic.goods[3], 2);
  assert.equal(Q.loom(s, 0, code).reason, "布匹不足");
  trip(g, 0, 5);
  assert.equal(s.civic.goods[3], 4);
  const goods = s.civic.goods.slice(),
    stock = a.loot.slice();
  const q = stitch(g, 0, code);
  assert.deepEqual(a.weave, { pairs: 1, ties: [5, 0, 0, 0] });
  assert.deepEqual(Q.bonus(s), { vital: 16, armor: 4, steel: 3, force: 5 });
  assert.equal(s.tick, 0);
  assert.equal(Q.stitch(g, 0, code, q.stamp), false);
  assert.deepEqual(
    s.civic.goods,
    goods.map((n, j) => (j === 3 ? n - 3 : n)),
  );
  assert.deepEqual(
    a.loot,
    stock.map((n, j) => (j < 2 ? n - 4 : n)),
  );
  assert.deepEqual(copy(s), s);
  assert(C.staff(g, 7, 0));
  const paid = structuredClone([s.civic, a.loot]);
  assert(stitch(g, 1, Q.tie(0, 1)).paid);
  assert(Q.choose(g, "banner", 1));
  assert.deepEqual(Q.bonus(s), { vital: 16, armor: 4, steel: 3, force: 5 });
  assert(Q.choose(g, "banner", 0));
  assert(stitch(g, 0, 0).paid);
  assert.deepEqual(Q.bonus(s), single);
  assert(!Q.stitch(g, 0, code, q.stamp), "stale purchase fails after the border was unlocked");
  assert(stitch(g, 0, code).paid);
  assert.deepEqual([s.civic, a.loot], paid);
  assert.deepEqual(copy(s), s);
});

test("insufficient materials, stopped mills, away orders and stale confirmations never consume partial stock", () => {
  const g = patterns(3),
    s = g.s,
    a = s.company;
  const code = Q.tie(3, 2),
    q = Q.loom(s, 0, code);
  assert(q.ready);
  const refuse = (i = 0, n = code, stamp = q.stamp, world = g) => {
    const before = structuredClone(s);
    assert.equal(Q.stitch(world, i, n, stamp), false);
    assert.deepEqual(s, before);
  };
  for (const [bag, id, min] of [
    [s.civic.goods, 3, 3],
    [a.loot, 0, 4],
    [a.loot, 3, 4],
  ]) {
    const hold = bag[id];
    for (let amount = 0; amount < min; amount++) {
      bag[id] = amount;
      refuse();
    }
    bag[id] = hold;
  }
  assert(C.staff(g, 7, 0));
  assert.match(Q.loom(s, 0, code).reason, /开工/);
  refuse();
  assert(C.staff(g, 7, 1));
  refuse(0, code, q.stamp, { town: false, s });
  for (const i of [0.1, null, 4, -1, Infinity, NaN, "0"]) refuse(i);
  for (const n of [null, 1, 15, 16, -1, 17, 4.5, NaN, Infinity, "14"]) refuse(0, n);
  refuse(0, code, "0.0.0.0");
  assert(Q.train(g, "banner", 0, 3));
  refuse();
  const changed = stitch(g, 0, code);
  refuse(0, code, changed.stamp);
  const now = Q.loom(s, 0, 0);
  assert(Q.stitch(g, 0, 0, now.stamp));
  refuse(0, 0, now.stamp);
});

test("all six recipes, 48 reversible distributions and all four routes conserve the exact stud and speed budget", () => {
  const g = patterns(),
    s = g.s,
    a = s.company;
  const original = structuredClone(a.loot),
    cloth = s.civic.goods[3];
  for (let i = 0; i < 4; i++) {
    Q.choose(g, "banner", i);
    for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      for (let n = 1; n < 5; n++) {
        stitch(g, i, Q.tie(j, n));
        const split = Q.fitting(a);
        const rank = 5 - n;
        assert.equal(split.rank, rank);
        assert.equal(split.other, j);
        assert.equal(split.share, n);
        assert.deepEqual(Q.bonus(s), { ...Q.banners[i].stats(rank), ...Q.banners[j].stats(n) });
        const plain = { ...s, company: { ...a, banner: -1 } };
        let sum = 0;
        for (let lane = 0; lane < 4; lane++) {
          g.setRoute(lane);
          const steps = lane === i ? rank : lane === j ? n : 0;
          assert.equal(Q.attuned(s, lane), steps);
          assert.equal(Q.measure(s, lane).speed - Q.measure(plain, lane).speed, steps * 2);
          assert.equal(g.period, g.periodAt(lane));
          sum += steps;
        }
        assert.equal(sum, Q.topBanner);
        assert(Q.valid(s));
        assert(Q.inscription(a).includes(Q.effect(i, rank)));
        assert(Q.inscription(a).includes(Q.effect(j, n)));
      }
    }
  }
  assert.equal(a.weave.pairs, 63);
  assert.deepEqual(
    a.loot,
    original.map((n) => n - 3 * Q.borderFee.loot),
  );
  assert.equal(s.civic.goods[3], cloth - 6 * Q.borderFee.cloth);
  assert.deepEqual(copy(s), s);
});

test("an active adjustment resets only the affected pace, retains the correct archive and matches real offline pay", () => {
  const g = patterns(3),
    s = g.s;
  assert(Q.choose(g, "banner", 0));
  trip(g, 3, 5);
  g.advance(s.time + Math.floor(g.period * 500));
  const partial = s.tick;
  stitch(g, 0, Q.tie(1, 1));
  assert.equal(s.tick, partial, "unaffected route");
  stitch(g, 1, Q.tie(3, 1));
  assert.equal(s.tick, partial, "unworn standard");
  stitch(g, 0, Q.tie(3, 1));
  assert.equal(s.tick, 0, "current route changed");
  assert(g.recruit());
  assert(H.sign(g, 3, 1));
  assert(R.configure(g, 3, 1, [0, 1, 0]));
  const estimate = g.forecast(3);
  const origin = copy(s);
  const n = g.advance(s.time + 3600000, true);
  assert.equal(n, estimate.runs[3]);
  for (const key of ["runs", "spoils", "cargo", "leaders", "trade", "marks", "shards"])
    assert.deepEqual(s.offline[key], estimate[key]);
  const online = new F.World(origin);
  for (let k = 0; k < n; k++) trip(online, 3, 1);
  for (const key of ["company", "stock", "civic", "quarry", "relics", "tide"])
    assert.deepEqual(online.s[key], s[key]);
  const report = D.read(g).latest,
    row = D.frame(report, 0);
  const before = structuredClone(row);
  const chapter = B.chapter(s, 3);
  stitch(g, 0, 0);
  assert.deepEqual(D.frame(report, 0), before);
  row.state.company.weave.ties[0] = 0;
  assert.deepEqual(D.frame(report, 0), before);
  assert.notEqual(chapter.state.company.weave.ties[0], s.company.weave.ties[0]);
});

test("malformed settings cannot claim an unpaid family, overspend a stud or bypass the required ranks", () => {
  const g = patterns(3),
    s = g.s;
  stitch(g, 0, Q.tie(1, 2));
  for (const mutate of [
    (a) => (a.weave = null),
    (a) => (a.weave.pairs = 64),
    (a) => (a.weave.pairs = 0),
    (a) => (a.weave.pairs = 2),
    (a) => (a.weave.ties = [5]),
    (a) => (a.weave.ties = null),
    (a) => (a.weave.ties[0] = 1),
    (a) => (a.weave.ties[0] = 7),
    (a) => (a.weave.ties[0] = 9),
    (a) => (a.weave.ties[0] = null),
    (a) => (a.weave.ties[0] = "5"),
    (a) => (a.pennants[1] = 1),
    (a) => (a.pennants[0] = 0),
    (a) => a.pennants.fill(1),
  ]) {
    const bad = copy(s);
    mutate(bad.company);
    assert(!Q.valid(bad));
    assert.throws(() => copy(bad), /存档/);
  }
  const closed = copy(s);
  closed.civic.open = false;
  assert(!Q.valid(closed));
});

test("the loom's next supply trip uses real route-specific pace, the current fractional battle and captain count", () => {
  const fs = require("node:fs"),
    vm = require("node:vm");
  const camp = vm.runInNewContext(
    fs.readFileSync(require.resolve("../../js/frost/camp"), "utf8") + "\nFrostCamp",
    { FrostCompany: Q, Frost: F },
  );
  for (const current of [0, 1, 2, 3]) {
    const g = patterns(3);
    const s = g.s;
    assert(Q.choose(g, "banner", 0));
    stitch(g, 0, Q.tie(3, 2));
    g.setRoute(current);
    g.advance(s.time + Math.ceil(g.period * 2711));
    s.company.loot.fill(0);
    for (const goal of [0, 1, 2, 3]) {
      const plan = Q.quote(s, "banner", goal);
      const next = camp.missing(g, plan, goal);
      assert.equal(next.i, goal);
      assert.equal(next.current, goal === current);
      const estimate = Number(next.label.match(/(\d+) 战/)[1]);
      const test = new F.World(copy(s));
      trip(test, goal, estimate - 1);
      assert(test.s.company.loot[goal] < plan.price[goal]);
      trip(test, goal, 1);
      assert(test.s.company.loot[goal] >= plan.price[goal]);
      assert.notEqual(camp.missing(test, Q.quote(test.s, "banner", goal), goal)?.i, goal);
    }
  }
});

test("the four actual travel provisions add once to both halves of a split standard and clear on homecoming", () => {
  const g = patterns(3),
    s = g.s;
  assert(Q.choose(g, "banner", 0));
  stitch(g, 0, Q.tie(2, 1));
  const base = copy(s);
  for (const [i, meal] of C.recipes.entries()) {
    const run = new F.World(copy(base));
    const old = run.attributes.m,
      bonus = Q.bonus(run.s);
    assert(C.pack(run, i));
    const stats = run.attributes;
    for (const [key, n] of Object.entries(meal.stats)) assert.equal(stats.m[key] - old[key], n);
    assert.deepEqual(stats.standard, bonus);
    assert.equal(run.provision.text, meal.text);
    assert.equal(run.h.hp, stats.hp);
    assert(run.enter(0));
    assert.equal(run.s.civic.packed, -1);
    assert.deepEqual(run.attributes.m, stats.m);
    assert.deepEqual(run.attributes.standard, bonus);
    assert.equal(run.h.hp, stats.hp);
    assert.equal(run.provision, meal);
    run.home();
    assert.deepEqual(run.attributes.m, old);
    assert.equal(run.provision, undefined);
  }
});

test("the whale does not consume the packed soup or carry its extra hit points over from town", () => {
  const P = require("./homecoming"),
    Canto = require("../../js/frost/canto");
  const g = P.voyage(3, undefined, undefined, false, true);
  const base = g.attributes.hp;
  if (!g.s.civic.open) assert(C.found(g));
  assert(C.pack(g, 0));
  const town = g.h.hp;
  assert(town > base);
  assert(g.enter(Canto.zone));
  assert.equal(g.s.civic.packed, 0);
  assert.equal(g.provision, undefined);
  assert.equal(g.attributes.hp, base);
  assert.equal(g.h.hp, base);
  g.home();
  assert.equal(g.h.hp, town);
  assert(C.unpack(g));
  assert.equal(g.h.hp, base);
});

test("the market, bank and wrapped supply card never quote an impossible credit or refund", () => {
  const fs = require("node:fs"),
    vm = require("node:vm");
  const guild = vm.runInNewContext(
    fs.readFileSync(require.resolve("../../js/frost/guild"), "utf8") + "\nFrostGuild",
    {
      FrostCompany: Q,
      Frost: F,
      FrostCivic: C,
      FrostDistrict: {},
      FrostFolk: { jobs: () => 0 },
      FrostWatch: require("../../js/frost/watch"),
      FrostBrigade: {},
      FrostLockyard: { entry: () => "" },
    },
  );
  const g = patterns(3),
    s = g.s,
    c = s.civic;
  assert(g.build(8, { type: 10, turn: 0, skin: 0, style: 0 }));
  const ui = guild.state();
  const render = (tab) => {
    const view = { buttons: {}, body: "" };
    ui.tab = tab;
    const before = structuredClone(s);
    guild.panel(g, ui, {
      btn: (key, label, kind, disabled) => {
        view.buttons[key] = { label, disabled };
        return "";
      },
      resource: (i) => F.resources[i],
      title: (_, body) => {
        view.body = body;
      },
    });
    assert.deepEqual(s, before);
    return view;
  };
  const limit = 999999999;
  c.bank = 47;
  s.stock[4] = limit - 1;
  const sales = render(2);
  const sale = "portDeal:1,-1," + C.quote(c, 1).sell;
  assert.match(sales.buttons.portDraw.label, /金币 1</);
  assert(sales.buttons[sale].disabled);
  assert.match(sales.buttons[sale].label, /满/);
  assert.equal(C.collect(g), 1);
  assert.equal(c.bank, 46);
  assert.equal(s.stock[4], limit);
  assert(render(2).buttons.portDraw.disabled);
  c.seals = limit;
  assert.match(render(2).buttons["portDeliver:0,0"].label, /港印/);
  c.seals = 0;
  c.bank = limit;
  assert.match(render(2).buttons["portDeliver:0,0"].label, /金库/);
  c.goods[6] = 2;
  c.goods[1] = 2;
  assert(C.pack(g, 0));
  const panel = render(3);
  const meal = panel.body.split('class="port-work packed"')[1].split('class="port-work ')[0];
  assert(meal.includes("已装入"));
  assert(!meal.includes("warning"), "no missing ingredient warnings after payment");
  assert(!panel.buttons.portUnpack.disabled);
  c.goods[1] = C.room(s) - 1;
  assert(render(3).buttons.portUnpack.disabled);
  assert(!C.unpack(g));
  c.goods[1]--;
  assert(C.unpack(g));
});

test("eight offline hours with a mixed standard match hourly settlement even on the final slots in storage", () => {
  const g = patterns(3),
    s = g.s;
  assert(Q.choose(g, "banner", 0));
  stitch(g, 0, Q.tie(3, 2));
  assert(g.recruit());
  assert(H.sign(g, 3, 1));
  assert(R.configure(g, 3, 1, [0, 1, 0]));
  s.company.loot[3] = 999999995;
  s.stock[4] = 999999996;
  s.tide.glass = 999999998;
  const saved = copy(s),
    hourly = new F.World(saved);
  const start = s.time;
  g.advance(start + 9 * 3600000, true);
  for (let i = 1; i <= 8; i++) hourly.advance(start + i * 3600000, false);
  for (const f of ["laps", "company", "stock", "quarry", "tide", "civic", "relics", "tideworks"])
    assert.deepEqual(s[f], hourly.s[f]);
  assert.equal(s.offline.seconds, 8 * 3600);
  assert.equal(s.offline.spoils[3], 4);
  assert.equal(s.offline.cargo[4], 3);
  assert.equal(s.offline.glass, 1);
  assert.equal(s.offline.capped, true);
  assert.deepEqual(copy(s), s);
});
