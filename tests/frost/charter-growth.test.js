"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { run, duel } = require("./homecoming"),
  { opening, nights } = require("./first-snow");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic");
const B = require("../../js/frost/borough"),
  D = require("../../js/frost/deeds");
const A = require("../../js/frost/architect");
const street = (name) => B.index(name.charCodeAt(0) - 65, Number(name.slice(1)) - 1);
const tile = (g, name) => g.s.civic.south.tiles.find((t) => t.at === street(name));
const put = (name, k) => B.place(street(name), k);
const rise = (name, permit, k) => ({ op: "rise", at: street(name), k, permit });
const permit = (name, k, branch) => ({ op: "permit", at: street(name), k, permit: branch });
const propose = (g, ...ops) => B.quote(g.s, ops);
const read = (s) => F.load(JSON.stringify(s), s.time);
const forecast = (g) => C.outlook(g.s, F.route(g.s));
function build(g, ...ops) {
  const q = propose(g, ...ops);
  assert.equal(q.error, "");
  assert(q.afford && q.changed, "cannot afford " + q.payment);
  const debit = g.s.stock.map((n, i) => n - q.payment[i]);
  assert(C.develop(g, q));
  assert.deepEqual(g.s.stock, debit);
  assert(!C.develop(g, q));
  return q;
}
function refused(g, op, message) {
  const before = structuredClone(g.s),
    q = propose(g, op);
  assert.match(q.error, message);
  assert(!C.develop(g, q));
  assert.deepEqual(g.s, before);
}
function hunt(g) {
  assert(g.enter(0));
  assert.equal(duel(g, true), "victory");
  g.home();
}
function ready(permit) {
  const g = opening({ farm: true });
  nights(g, 4);
  assert.equal(tile(g, "H2").h, 4);
  if (permit) build(g, rise("H2", permit, 1));
  return g;
}
// This route uses a new level-one character, two real expeditions into
// the forest for the council seals and the materials earned during play.
test("a first farm street can buy each storey, but only after housing, council and supply requirements", () => {
  const g = opening({ farm: true }),
    { s } = g;
  const home = () => tile(g, "H2");
  assert.equal(g.hall, 1);
  assert.equal(s.level, 1);
  nights(g, 3);
  refused(g, rise("H2", 1), /安居.*4/);
  nights(g);
  refused(g, rise("H2"), /工匠户/);
  assert.equal(home().h, 4);
  assert.deepEqual(build(g, rise("H2", 1, 1)).payment, [12, 4, 0, 0, 8]);
  assert.deepEqual([home().l, home().h, home().permit, B.population(home())], [2, 4, 1, 4]);
  refused(g, rise("H2"), /议事厅.*2/);
  hunt(g);
  hunt(g);
  assert(g.upgrade(s.buildings[0]));
  refused(g, rise("H2"), /安居.*9/);
  build(g, put("H4", 10), put("I7", 0), put("J7", 8));
  nights(g);
  build(g, put("G5", 9), put("I8", 0), put("G8", 11));
  nights(g);
  build(g, put("I9", 0), put("J9", 12), put("H9", 7));
  assert(C.setTax(g, 0));
  nights(g, 2);
  assert.equal(home().h, 9);
  refused(g, rise("H2", 2), /定业/);
  assert.deepEqual(build(g, rise("H2")).payment, [18, 6, 0, 0, 12]);
  assert.equal(home().permit, 1);
  refused(g, rise("H2"), /议事厅.*3/);
  nights(g, 4);
  assert(g.upgrade(s.buildings[0]));
  assert(!propose(g, rise("H2")).afford);
  nights(g);
  assert.deepEqual(build(g, rise("H2")).payment, [24, 8, 0, 0, 16]);
  assert.equal(s.civic.day, 13);
  assert.deepEqual([home().l, home().h, B.population(home()), D.labor(home())], [4, 19, 14, 3]);
  assert.equal(D.roof(home()), "行会府邸");
  refused(g, rise("H2"), /最高/);
  assert.deepEqual(read(s), s);
});

test("worker deeds supply actual labor, merchant households pay on service and both survive relocation", () => {
  const labor = ready(1),
    shop = ready(2),
    baseline = ready();
  const inspect = (g) => {
    const next = forecast(g);
    const { south } = next.result.ledger;
    const row = south.by.get(street("H2"));
    assert.equal(row.plate.food, 1);
    return [south.workers, row.levy, next.next.civic.south.last.coin];
  };
  const [hands, tax, total] = inspect(baseline);
  assert.deepEqual(inspect(labor), [hands + 1, tax, total]);
  assert.deepEqual(inspect(shop), [hands, tax + 2, total + 2]);
  for (const g of [labor, shop]) {
    const h = tile(g, "H2"),
      residents = B.population(h);
    const seal = A.families.house.designs[2][1];
    const q = build(
      g,
      { op: "finish", at: h.at, k: 1, craft: seal, c: 5, r: 3 },
      { op: "move", from: h.at, at: street("E5"), r: 1 }
    );
    assert.equal(q.displaced, 0);
    assert(q.payment.every((n) => !n));
    const moved = tile(g, "E5");
    assert.deepEqual(moved, { ...h, at: street("E5"), kin: h.at, r: 1, c: 5, craft: seal });
    assert.equal(B.household(moved), B.household(h));
    const removal = propose(g, { op: "remove", at: moved.at });
    assert.equal(removal.displaced, residents);
    assert.deepEqual(removal.credit, [9, 3, 0, 0, 6]);
    const row = forecast(g).result.ledger.south.by.get(moved.at);
    assert(!row.open && !row.levy);
    nights(g, 2);
    assert.deepEqual([moved.h, B.population(moved), D.labor(moved), D.building(moved)], [0, 0, 0, 1]);
    assert(!C.develop(g, removal));
    build(g, { op: "move", from: moved.at, at: h.at, r: 2 });
    nights(g);
    const back = tile(g, "H2");
    assert.equal(back.l, 2);
    assert.equal(back.permit, h.permit);
    assert.equal(B.household(back), B.household(h));
    assert(!Object.hasOwn(back, "kin"));
    assert.equal(back.craft, seal);
    assert(B.population(back) > 0);
    assert.deepEqual(read(g.s), g.s);
  }
});

test("old estimates cannot restore lost standing, ignore a fire, switch trades or import a free family", () => {
  const g = ready(),
    { s } = g;
  for (const branch of [-1, 0, 3, 1.5, true, null, "1", [1]]) refused(g, rise("H2", branch), /升级方向/);
  refused(g, permit("H2", 1, 2), /扩建/);
  refused(g, rise("H2", 1, 2), /地块/);
  const valid = propose(g, rise("H2", 1, 1));
  const h = tile(g, "H2");
  h.risk = 101;
  refused(g, rise("H2", 1), /灭火/);
  assert(!C.develop(g, valid));
  h.risk = 0;
  h.h = 3;
  assert(!C.develop(g, valid));
  h.h = 4;
  valid.tiles.find((t) => t.at === h.at).l = 4;
  valid.payment.fill(0);
  const before = s.stock.slice();
  assert(C.develop(g, valid));
  assert.equal(tile(g, "H2").l, 2);
  assert.equal(before[0] - s.stock[0], 12);
  refused(g, permit("H2", 1, 2), /扩建/);
  build(g, { ...put("E5", 1), permit: 2, h: 19, l: 4 });
  const forged = tile(g, "E5");
  assert.deepEqual([forged.h, forged.l, forged.permit], [0, 1, undefined]);
  const copy = read(s);
  for (const [name, change] of [
    ["H2", { permit: undefined }],
    ["H2", { permit: 0 }],
    ["H2", { permit: 3 }],
    ["H2", { permit: "1" }],
    ["H2", { l: 3 }],
    ["E5", { permit: 2 }],
    ["I2", { l: 2, permit: 1 }],
  ]) {
    const broken = structuredClone(copy);
    Object.assign(
      broken.civic.south.tiles.find((t) => t.at === street(name)),
      change
    );
    assert.throws(() => read(broken), /存档格式/);
  }
});

let unloaded;
// Pay for the hall with the original party, without opening either bank's
// food ledger until the building under test can be commissioned.
function council() {
  if (!unloaded) {
    const g = run();
    hunt(g);
    hunt(g);
    g.advance(g.s.time + Math.ceil(90 * g.period * 1000));
    assert(g.upgrade(g.s.buildings[0]));
    assert(g.upgrade(g.s.buildings[0]));
    assert(!g.s.civic.open && g.hall === 3);
    unloaded = read(g.s);
  }
  return run(1, structuredClone(unloaded));
}
function workshop(k, branch) {
  const g = council();
  build(g, put("J1", k), rise("J1", branch, k));
  assert(B.regulate(g, 1));
  return g;
}
function operate(g) {
  const probe = forecast(g),
    w = probe.result.ledger.south;
  nights(g);
  assert.deepEqual(g.s.civic, probe.next.civic);
  assert.deepEqual(read(g.s), g.s);
  return w.by.get(street("J1"));
}

test("every craft grants one real output on a full shift or frees one worker, without double production", () => {
  for (const [kind, product, normal] of [
    [4, 0, 6],
    [5, 1, 6],
    [6, 6, 4],
    [11, 3, 4],
    [12, 5, 4],
    [13, 7, 2],
  ]) {
    const g = workshop(kind, 1),
      other = workshop(kind, 2);
    const craft = operate(g),
      shifts = operate(other);
    const main = (row) => row.production.find((p) => p.kind === product).amount;
    assert.equal(main(shifts), normal, B.types[kind].name);
    assert.equal(main(craft), normal + 1);
    assert.equal(craft.team - shifts.team, 1);
    assert.equal(craft.cargo, shifts.cargo);
    assert.equal(g.s.civic.last.harvest[product] - other.s.civic.last.harvest[product], 1);
    assert.deepEqual(g.s.civic.last.used, other.s.civic.last.used);
    if (kind === 13) assert.deepEqual(craft.production.slice(1), shifts.production.slice(1));
    build(g, { op: "priority", at: craft.at, priority: 0 });
    const idle = operate(g);
    assert(!idle.open && !idle.production.length && !idle.cargo);
  }
  const bakery = workshop(5, 1),
    c = bakery.s.civic;
  const first = operate(bakery);
  assert.equal(first.production[0].amount, 7);
  assert.equal(c.goods[0], 2);
  assert.equal(operate(bakery).production[0].amount, 3);
  assert.equal(operate(bakery).production.length, 0);
  const capped = workshop(5, 1);
  capped.s.civic.goods[1] = C.room(capped.s) - 6;
  assert.equal(operate(capped).production[0].amount, 6);
  assert.equal(capped.s.civic.last.waste[1], 1);
  assert.equal(capped.s.civic.goods[1], C.room(capped.s));
});

test("a service charter reaches two further road steps, while rotating staff retains the normal radius", () => {
  for (const k of D.outlets) {
    const long = workshop(k, 1),
      short = workshop(k, 2);
    const a = tile(long, "J1"),
      b = tile(short, "J1");
    assert.equal(B.reach(a) - B.reach(b), 2);
    assert.equal(B.staffed(a) - B.staffed(b), 1);
  }
  for (const branch of [1, 2]) {
    const g = workshop(3, branch);
    build(g, ...B.avenue(8, 0, 8, 12), put("H13", 1));
    const { south } = forecast(g).result.ledger;
    const stall = south.by.get(street("J1")),
      home = south.by.get(street("H13"));
    assert(stall.open && home.open);
    assert.equal(stall.team, branch === 1 ? 2 : 1);
    if (branch === 1) {
      assert.equal(home.from[3], stall);
      assert.equal(stall.visits.find((v) => v.at === home.at).cost, 24);
      assert.equal(home.plate.food, 1);
    } else {
      assert.equal(home.from[3], null);
      assert.equal(home.plate.food, 0);
    }
  }
});

test("legacy tiered workshops choose one trade once, without a second bill or forged staffing", () => {
  const source = workshop(5);
  const g = run(1, read(source.s)),
    { s } = g;
  const old = tile(g, "J1");
  assert.equal(old.l, 2);
  assert.equal(old.permit, undefined);
  const before = structuredClone(s.stock);
  refused(g, permit("J1", 4, 2), /扩建/);
  refused(g, permit("K1", 5, 2), /扩建/);
  const paid = build(g, permit("J1", 5, 2));
  assert.equal(paid.improved, 1);
  assert.deepEqual(s.stock, before);
  assert.equal(B.staffed(tile(g, "J1")), B.staffed(old) - 1);
  refused(g, permit("J1", 5, 1), /扩建/);
  refused(g, rise("J1", 1), /定业/);
  build(g, rise("J1"));
  assert.equal(tile(g, "J1").permit, 2);
  assert.equal(tile(g, "J1").l, 3);
  assert.deepEqual(read(s), s);
  const unsupported = council();
  build(unsupported, put("J1", 20));
  refused(unsupported, rise("J1", 2), /升级方向/);
});

test("blueprints retain a paid workshop choice and facade, never import a household or a free upgrade", () => {
  const source = ready(1),
    home = tile(source, "H2"),
    style = A.families.house.designs[1][1];
  build(source, { op: "finish", at: home.at, k: 1, craft: style, c: 4, r: 1 });
  const shop = workshop(3, 1);
  const blueprint = B.design([...shop.s.civic.south.tiles, tile(source, "H2")]);
  const h = blueprint.find((t) => t.k === 1),
    stall = blueprint.find((t) => t.k === 3);
  assert.equal(h.l, 1);
  assert(!("permit" in h || "h" in h || "risk" in h));
  assert.equal(stall.permit, 1);
  assert.deepEqual(B.readDesign(blueprint), blueprint);
  const fake = structuredClone(blueprint);
  Object.assign(
    fake.find((t) => t.k === 1),
    { l: 4, h: 19, permit: 2, risk: 102 }
  );
  assert.deepEqual(B.readDesign(fake), blueprint);
  fake.find((t) => t.k === 3).permit = 8;
  assert.equal(B.readDesign(fake), null);
  const mature = council(),
    cold = run();
  for (const g of [mature, cold]) {
    const draft = B.applyDesign(B.initial().tiles, blueprint, g.hall);
    const q = build(g, ...draft.ops),
      family = tile(g, "H2"),
      market = tile(g, "J1");
    assert.deepEqual([family.l, family.permit, family.craft, family.h], [1, undefined, style, 0]);
    assert.equal(market.l, g === mature ? 2 : 1);
    assert.equal(market.permit, g === mature ? 1 : undefined);
    assert.equal(q.payment[0], B.types[1].cost[0] + B.types[3].cost[0] * (g === mature ? 3 : 1));
    const again = B.applyDesign(g.s.civic.south.tiles, blueprint, g.hall);
    assert.equal(again.skipped, 2);
    assert.deepEqual(again.ops, []);
    assert.deepEqual(read(g.s), g.s);
  }
});
