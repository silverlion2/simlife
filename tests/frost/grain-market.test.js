"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { run } = require("./homecoming");
const { ground } = require("../../js/frost/sally");
const { market: oldTown, sign } = require("./breadline-run");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const G = require("../../js/frost/grainbook");
const Desk = require("../../js/frost/grain-desk");
const L = B.larder;
const at = B.index;
const store = at(8, 4);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const tonight = (s) => C.outlook(s, F.route(s)).result.ledger.south;
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert(q.changed && q.afford && !q.error && C.develop(g, q), q.error || q.payment.join(" "));
  return g;
}
const street = (g = run()) => build(g, G.site(g.s));
const move = (g, item, n) => assert(L.sign(g, L.quote(g, store, "transfer", item, n)));
test("the affordable warehouse street can add one staffed market and feed both homes without rebuilding any lot", () => {
  const g = run(), s = g.s;
  assert.deepEqual(G.market(s), []);
  assert.deepEqual(B.quote(s, G.site(s)).payment, [35, 13, 0, 0, 25]);
  assert.deepEqual(B.quote(s, G.homestead(s)).payment, [73, 29, 0, 0, 54]);
  street(g);
  const before = structuredClone(s);
  const homes = tonight(s).homes;
  assert.equal(homes.length, 2);
  assert(homes.every((l) => l.from[2] && !l.from[3] && B.supper.short(l)));
  const ops = G.market(s), q = B.quote(s, ops);
  assert.deepEqual(ops, G.market(reload(s)));
  assert.deepEqual(ops, [B.place(at(9, 2), 3, 3)]);
  assert.deepEqual(q.payment, [8, 3, 0, 0, 6]);
  assert.deepEqual(s, before, "a discarded preview must not spend the ledger");
  assert(C.develop(g, q));
  assert.deepEqual(G.market(s), []);
  assert(!C.develop(g, q));
  assert.deepEqual(s.stock, before.stock.map((n, i) => n - q.payment[i]));
  assert.deepEqual(s.civic.south.tiles.filter((t) => t.k !== 3), before.civic.south.tiles);
  const after = tonight(s);
  const market = after.by.get(ops[0].at);
  assert(market.open && market.team === 1 && market.linked);
  assert(after.homes.every((l) => l.from[3] === market && !B.supper.short(l)));
  const week = G.week(s, F.route(s), store);
  g.advance(s.time + Math.ceil(C.pace * g.period * 1000));
  assert.equal(week[0].serving, 2);
  assert.equal(s.civic.south.last.served, 2);
  assert.equal(s.civic.south.last.used, 2);
  assert.equal(s.civic.last.hungry, 1, "the old town still needs its own public well route");
  assert.deepEqual(reload(s), s);
});
test("a closed but suitable stall, a missing road, a full street and a debit shortfall cannot trigger another offer", () => {
  const farm = run();
  build(farm, G.homestead(farm.s));
  assert.deepEqual(G.market(farm.s), []);
  const working = street();
  build(working, [B.place(at(9, 2), 3), { op: "priority", at: at(9, 2), priority: 0 }]);
  assert.deepEqual(G.market(working.s), []);
  const shut = street();
  build(shut, [{ op: "priority", at: store, priority: 0 }]);
  assert.deepEqual(G.market(shut.s), []);
  const broken = street();
  build(broken, [{ op: "remove", at: at(8, 1) }]);
  assert.deepEqual(G.market(broken.s), []);
  const full = street();
  build(full, [B.place(at(9, 2), 10)]);
  const alt = G.market(full.s);
  assert(alt.length && alt.at(-1).at !== at(9, 2));
  const net = B.network(full.s.civic.south.tiles);
  const slots = B.ground.filter((i) => !net.cells[i] && B.options[i].some((v) => net.roads.includes(v)));
  build(full, slots.map((i) => B.place(i, 10)));
  assert.deepEqual(G.market(full.s), []);
  const poor = street(oldTown());
  assert.equal(poor.s.stock[0], 4);
  assert.deepEqual(G.market(poor.s), []);
});
test("an operating warehouse must retain its worker and the grain bill must respect public reserve policy", () => {
  const busy = street();
  sign(busy, { watch: 6 });
  build(busy, [
    B.place(at(7, 0)), B.place(at(6, 0)),
    ...[[5, 0], [9, 0], [9, 2], [9, 3], [7, 3]].map(([x, y]) => B.place(at(x, y), 2)),
  ]);
  assert.equal(tonight(busy.s).left, 0);
  assert(tonight(busy.s).by.get(store).open);
  assert(B.quote(busy.s, [B.place(at(6, 1), 3)]).afford);
  assert.deepEqual(G.market(busy.s), []);
  sign(busy, { watch: 4 });
  assert(G.market(busy.s).length);
  const g = street();
  move(g, 0, 5);
  move(g, 0, 1);
  for (let i = 0; i < 4; i++) move(g, 1, 1);
  assert.deepEqual(G.market(g.s), []);
  move(g, 0, -1);
  move(g, 0, -1);
  assert(B.regulate(g, 2));
  const offer = G.marketOffer(g.s);
  assert.equal(offer.homes.length, 1);
  assert(B.regulate(g, 1));
  assert.equal(G.marketOffer(g.s).homes.length, 2);
});
test("a watch under joint funding keeps its wage even where the south eats before the garrison", () => {
  const g = street(oldTown(false)), s = g.s;
  build(g, ground.gatePlan(s));
  sign(g, { watch: 2, joint: 1 });
  const proposed = G.market(s);
  assert(proposed.length);
  move(g, 0, 5);
  move(g, 0, 1);
  move(g, 1, 1);
  assert.equal(C.outlook(s, F.route(s)).next.civic.edict.ready, 1);
  const draft = run(1, reload(s));
  build(draft, proposed);
  const harm = C.outlook(draft.s, F.route(draft.s)).next.civic;
  assert.equal(harm.south.last.served, 2);
  assert.equal(harm.edict.ready, 0, "three public portions would leave the guard unpaid");
  assert.deepEqual(G.market(s), []);
  move(g, 1, -1);
  assert.deepEqual(G.market(s), proposed);
  build(g, G.market(s));
  g.advance(s.time + Math.ceil(C.pace * g.period * 1000));
  assert.equal(s.civic.south.last.served, 2);
  assert.equal(s.civic.edict.ready, 1);
  assert.equal(s.civic.last.hungry, 0);
  assert.deepEqual(reload(s), s);
});
test("a full relief route needs no stall, but two partial double rations count as two shortages", () => {
  const g = street(), s = g.s;
  move(g, 0, 5);
  assert(L.sign(g, L.quote(g, store, "plan", 1)));
  assert.deepEqual(G.market(s), []);
  sign(g, { quay: 1, ration: 2 });
  const homes = tonight(s).homes;
  assert(homes.every((l) => l.meal >= 0 && l.plate.food === 1 && l.plate.need === 2));
  const rows = G.week(s, F.route(s), store);
  assert.equal(rows[0].serving, 0);
  assert.equal(rows[0].hungry, 3);
  assert.equal(G.marketOffer(s).homes.length, 2);
  for (const q of rows) {
    g.advance(s.time + Math.ceil(C.pace * g.period * 1000));
    const last = s.civic.south.last;
    assert.equal(q.hungry, s.civic.last.hungry + last.supper.hungry);
    assert.equal(q.serving, last.served);
    assert.deepEqual(reload(s), s);
  }
});
test("the larder advertises the actual gain, upfront cost and one worker only for confirmed warehouse policies", () => {
  const g = street(), s = g.s;
  const helpers = {
    btn: (code, label, cls, hint) => `<button data-sq="${code}" class="${cls}" title="${hint}">${label}</button>`,
    title: (label) => label,
    caption: (label) => label,
    icon: () => "",
    key: (key) => key,
    moneyList: (d, cost) => cost.join("/"),
  };
  function desk() {
    const q = B.quote(s, []), net = B.network(q.tiles), work = tonight(s);
    for (const l of work.stages) l.t = net.cells[l.at];
    return { view: { game: g }, q, work, net, selected: store, day: s.civic.day, dialog: "larder" };
  }
  const d = desk(), before = structuredClone(s);
  const text = () => Desk.dialog(d, helpers).text;
  const first = text();
  assert.match(first, /data-sq="grainMarket"/);
  assert.match(first, /试铺 J3 街市/);
  assert.match(first, /H2、H3/);
  assert.match(first, /今夜多供 2 户 · 用工 1 人/);
  assert.match(first, /8\/3\/0\/0\/6/);
  Desk.act(d, "grainEdit", "plan,2");
  assert.doesNotMatch(text(), /grainMarket/);
  Desk.act(d, "grainReset");
  assert.equal(text(), first);
  d.q = B.quote(s, G.market(s));
  assert.doesNotMatch(text(), /grainMarket/);
  assert.deepEqual(s, before, "previews and drafts never debit or reassign anything");
  assert(C.develop(g, d.q));
  assert.doesNotMatch(Desk.dialog(desk(), helpers).text, /grainMarket/);
});
