"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const G = require("../../js/frost/grainbook");
const D = require("../../js/frost/quay-draft");
const R = require("../../js/frost/requisition");
const P = require("../../js/frost/quaypatterns");
const { run } = require("./homecoming");
const { market } = require("./breadline-run");
const a = B.index, home = a(7, 1), other = a(9, 1);
const remove = (at) => ({ op: "remove", at });
const move = (from, at) => ({ op: "move", from, at, r: 2 });
const plan = (...history) => ({ history, futureOps: [], selected: home, tab: 2, grid: true, cut: false, layer: "home" });
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert(!q.error && q.afford, q.error || JSON.stringify(q.payment));
  assert(C.develop(g, q));
}
function city() {
  const g = run();
  build(g, B.settlement());
  return g;
}
function desk(g, markup = false) {
  let saves = 0;
  const notices = [], visits = [];
  const view = { game: g, gl: { domElement: { style: {} } } };
  const parts = new Map();
  const node = {
    replaceChildren() {}, classList: { remove() {}, toggle() {} }, children: [],
    querySelector(name) {
      if (!parts.has(name)) parts.set(name, { querySelector() {} });
      return parts.get(name);
    },
  };
  const survey = {
    enter(d) { view.south = d; d.viewport = true; d.pose = { a: 0 }; },
    exit() { view.south = null; },
    update() {}, paint() {}, fit() {}, focus() {}, position() {},
  };
  const env = {
    Frost: F, FrostBorough: B, FrostCivic: C, FrostQuayDraft: D,
    FrostGrainbook: G, FrostGrainDesk: require("../../js/frost/grain-desk"),
    FrostQuayside: { setup() {}, render() {} }, Art: { survey },
    document: { querySelector: () => node },
  };
  if (markup) {
    const ui = fs.readFileSync(require.resolve("../../js/frost/quayside"), "utf8");
    env.FrostQuayside = vm.runInNewContext(ui + "\nFrostQuayside", env);
  }
  const src = fs.readFileSync(require.resolve("../../js/frost/south"), "utf8");
  const S = vm.runInNewContext(src + "\nFrostSouth", env);
  env.FrostSouth = S;
  const open = (options = {}) => {
    S.start(view, {
      save() { saves++; return true; }, say(msg) { notices.push(msg); }, note() {}, chime() {}, resource: () => "",
      leave(where, at) { visits.push([where, at]); }, ...options,
    });
    return view.south;
  };
  return {
    view, S, open, visits, notices, saves: () => saves,
    modal: () => parts.get(".sq-modal")?.innerHTML,
    top: () => parts.get(".sq-top")?.innerHTML,
    act: (cmd) => S.act(view.south, cmd),
    press: (code, ctrlKey = false) => S.key(view, { code, ctrlKey, target: {}, preventDefault() {} }),
    tick: () => S.draw(view, 0),
  };
}
test("comfort nights follow the active desk, including its brush and live difficulty switch", () => {
  const g = city(), { s } = g, b = desk(g, true);
  assert(C.comfort(g, true));
  function night(day) {
    const wood = s.stock[0];
    g.designing = b.S.designing(b.view.south, b.view.build);
    assert.equal(g.advance(s.time + Math.ceil((C.pace - s.tick) * 1000 * g.period)), C.pace);
    assert.equal(s.civic.day, day);
    assert(s.stock[0] > wood, "even held nights deliver expedition cargo");
    if (b.view.south) b.tick();
  }
  night(1);
  b.view.build = true;
  night(1); // Old town planning, no south desk.
  const d = b.open(); // The shared camera keeps build on while inspecting F6.
  assert.match(b.top(), /5 战入夜/);
  night(2);
  b.act("place:0");
  assert.equal(d.mode, "place");
  assert(!d.q.changed);
  assert.match(b.top(), /营造 · 暂缓入夜/);
  night(2);
  b.act("comfort");
  b.act("restMode:0");
  assert.match(b.top(), /5 战入夜/);
  night(3);
  b.act("comfort");
  b.act("restMode:1");
  assert.match(b.top(), /营造 · 暂缓入夜/);
  night(3);
  b.press("Escape");
  assert.match(b.top(), /5 战入夜/);
  night(4);
});
test("undoing the last change releases comfort nights even when the camera or redo history remains", () => {
  const g = run(), b = desk(g), d = b.open();
  const held = () => b.S.designing(d, true);
  assert(!held());
  b.act("village");
  assert(d.q.payment.some((n) => n > 0));
  assert(d.q.changed && held());
  b.press("KeyZ", true);
  assert(d.q.payment.every((n) => n === 0));
  assert.equal(d.futureOps.length, 1);
  assert(!d.q.changed && !held());
  b.press("KeyY", true);
  assert(d.q.changed && held());
  b.press("Enter");
  b.press("Enter");
  assert(g.s.civic.south && !held());
  b.act("locate:" + home);
  b.act("spin");
  assert(d.q.payment.every((n) => n === 0)); // A free edit is still a change.
  assert(d.q.changed && held());
  for (let i = 0; i < 3; i++) b.act("spin");
  assert.equal(d.history.length, 4);
  assert(!d.q.changed && !held());
});
test("depart for a dungeon while the signed party hauls the missing wood, then explicitly approve once", () => {
  const g = market(), s = g.s, b = desk(g);
  assert(g.setRoute(1));
  const old = b.open();
  b.act("village");
  b.press("Enter");
  const bill = old.q, order = R.plan(g, bill.payment);
  assert.equal(order.status, "send");
  assert.equal(order.forecast.count, 5);
  assert(R.send(g, bill.payment, order.stamp));
  const dispatched = structuredClone(s);
  b.act("stash");
  assert.equal(b.view.south, null);
  assert.equal(b.saves(), 0);
  assert.deepEqual(s, dispatched);
  assert(D.available(g) && !D.preview(g).current.afford);
  b.S.act(old, "build");
  assert.equal(s.civic.south, null);
  assert(g.enter(0));
  g.use(1);
  g.step(0.025);
  assert(!D.preview(g));
  g.advance(order.forecast.seconds * 1000 + 1);
  g.home();
  assert.deepEqual(s.stock, order.forecast.stock);
  assert.equal(s.civic.day, 1);
  const draft = b.open();
  assert.equal(draft.dialog, "resume");
  assert(!b.S.designing(draft));
  assert(draft.paper.current.afford && !draft.paper.saved.afford);
  b.press("Enter");
  assert.equal(draft.dialog, "");
  assert.equal(draft.estimate, null);
  assert(!D.available(g) && b.S.designing(draft));
  b.press("KeyZ", true);
  assert(!draft.q.changed);
  b.press("KeyY", true);
  assert.equal(draft.q.stamp, bill.stamp);
  b.act("build");
  assert.equal(s.civic.south, null);
  b.press("Enter");
  assert.equal(draft.dialog, "confirm");
  b.press("Enter");
  b.act("build");
  assert.equal(b.saves(), 1);
  assert.equal(s.civic.south.revision, 1);
  assert.deepEqual(s.stock, order.forecast.stock.map((n, i) => n - bill.payment[i]));
  assert.deepEqual(s.civic.south.tiles, bill.tiles);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
test("full history, redos and the source batch survive a night without freezing residents or refunds", () => {
  const g = city(), s = g.s;
  const finish = { op: "finish", at: home, k: 1, ...P.prime("house", 1) };
  const source = plan([finish], [move(home, a(6, 2))], [remove(other)]);
  source.futureOps = [[B.place(a(4, 6), 1)], [B.place(a(4, 5))]];
  source.grainDraft = source.history[1];
  source.marketStore = a(9, 2);
  source.yardDraft = source.futureOps[0];
  source.sallyDraft = source.history[0];
  const original = structuredClone(source);
  const before = structuredClone(s);
  assert.equal(D.store(g, source), "");
  source.history[1][0].at = other;
  source.futureOps.length = 0;
  assert.deepEqual(s, before);
  C.advance(s, 0, C.pace, true);
  const offered = D.preview(g);
  assert(!offered.error, offered.error);
  assert.equal(offered.saved.displaced, 0);
  assert.equal(offered.current.displaced, 2);
  offered.current.payment.fill(0);
  const resumed = D.resume(g, offered.id);
  assert.deepEqual(resumed, original);
  assert.equal(resumed.grainDraft, resumed.history[1]);
  assert.equal(resumed.yardDraft, resumed.futureOps[0]);
  assert.equal(resumed.sallyDraft, resumed.history[0]);
  const q = B.quote(s, resumed.history.flat());
  assert.equal(q.displaced, 2);
  const carried = q.tiles.find((t) => t.at === a(6, 2));
  assert.equal(carried.kin, home);
  assert.equal(carried.h, 1);
  assert.equal(carried.craft, finish.craft);
  assert(!D.resume(g, offered.id));
  assert(C.develop(g, q));
  assert.equal(s.civic.south.tiles.find((t) => t.at === a(6, 2)).h, 1);
});
test("recheck a stored warehouse demolition at resume, not only when opening the choice", () => {
  const g = run(), s = g.s;
  const site = G.site(s), at = site.at(-1).at;
  build(g, site);
  function transfer(count) {
    assert(B.larder.sign(g, B.larder.quote(g, at, "transfer", 0, count)));
  }
  const b = desk(g);
  const src = b.open({ initialLot: at });
  b.act("demolish");
  assert.equal(src.q.removed, 1);
  b.act("walk");
  b.act("stash");
  assert.equal(b.visits[0][0], "walk");
  const d = b.open();
  const saved = d.paper.id;
  transfer(5);
  b.press("Enter");
  assert.equal(d.dialog, "resume");
  assert.equal(d.paper.id, saved);
  assert.match(d.paper.error, /储备/);
  assert.equal(d.history.length, 0);
  assert.equal(b.saves(), 0);
  transfer(-5);
  b.tick();
  assert(!d.paper.error);
  b.press("Enter");
  assert.equal(d.q.removed, 1);
  assert.equal(d.q.stamp, B.quote(s, [remove(at)]).stamp);
  b.press("Enter");
  transfer(1);
  b.press("Enter");
  assert.equal(b.saves(), 0);
  assert.equal(B.larder.total(s.civic.south.tiles.find((t) => t.at === at)), 1);
});
test("the parked drawing follows neither another world nor a loaded save, and stale IDs cannot overwrite or delete", () => {
  const g = run(), source = plan([B.place(a(8, 1))]);
  assert.equal(D.store(g, source), "");
  const first = D.preview(g);
  assert(!D.available(new F.World(g.s)));
  const clone = F.load(JSON.stringify(g.s), g.s.time);
  assert(!D.available(new F.World(clone)));
  assert(D.store(g, source));
  assert(D.store(g, source, first.id + 1));
  assert.equal(D.store(g, source, first.id), "");
  assert(!D.drop(g, first.id));
  assert(!D.resume(g, first.id));
  assert(D.available(g));
  const saved = g.s;
  g.s = clone;
  assert(!D.available(g));
  g.s = saved;
  assert(!D.available(g));
});
test("parking without signing keeps a resting expedition at home", () => {
  const g = market(), b = desk(g, true);
  g.s.paused = true;
  const before = structuredClone(g.s);
  b.open();
  b.act("village");
  b.press("F6");
  assert.match(b.modal(), /暂存不会派出远征/);
  b.act("stash");
  assert.match(b.notices.at(-1), /小队仍在休整/);
  assert.deepEqual(g.s, before);
  assert(D.available(g));
});
test("visit a specific home without stealing focus, then decline, reconsider, replace and explicitly discard", () => {
  const g = city(), b = desk(g), before = structuredClone(g.s);
  b.open({ initialLot: home });
  b.act("spin");
  b.press("KeyH");
  b.press("F6");
  assert(!b.view.south.clean);
  b.press("Enter");
  const first = D.preview(g);
  const special = b.open({ initialLot: other, visiting: other });
  assert.equal(special.dialog, "");
  assert.equal(special.selected, other);
  b.press("F6");
  const d = b.open();
  b.press("Escape");
  assert.equal(d.dialog, "");
  assert(!d.q.changed && d.stored);
  b.act("plans");
  b.act("resume");
  b.act("dropDraft");
  b.press("Escape");
  assert.equal(d.dialog, "resume");
  b.press("Escape");
  b.act("locate:" + other);
  b.act("demolish");
  b.press("F6");
  b.act("stash");
  assert.equal(d.dialog, "replaceDraft");
  b.press("Enter");
  assert.equal(d.dialog, "replaceDraft");
  b.press("Escape");
  assert.equal(D.preview(g).id, first.id);
  assert.equal(d.q.removed, 1);
  b.press("F6");
  b.act("stash");
  b.act("replaceNow");
  assert.notEqual(D.preview(g).id, first.id);
  assert.equal(D.preview(g).current.removed, 1);
  const discard = b.open();
  b.act("dropDraft");
  b.press("Enter");
  assert(D.available(g));
  b.act("dropNow");
  assert.equal(discard.dialog, "");
  assert(!D.available(g));
  assert.equal(b.saves(), 0);
  assert.deepEqual(g.s, before);
});

test("a new lot with an identical facade must never inherit an old demolition or a moved household's redos", () => {
  for (const undo of [false, true]) {
    const g = city(), q = plan([B.place(a(11, 4))]);
    const action = undo ? move(home, a(6, 2)) : remove(home);
    (undo ? q.futureOps : q.history).push([action]);
    assert.equal(D.store(g, q), "");
    const pickup = D.preview(g);
    const before = g.s.civic.south.tiles, replacement = [remove(home), B.place(home, 1)];
    build(g, replacement);
    D.built(g, before, replacement);
    assert.deepEqual(g.s.civic.south.tiles.find((t) => t.at === home), before.find((t) => t.at === home));
    const kept = structuredClone(g.s);
    const blocked = D.preview(g);
    assert.match(blocked.error, /H2 地块已变/);
    assert.equal(blocked.current, null);
    assert(!D.resume(g, pickup.id));
    assert(D.available(g));
    assert.deepEqual(g.s, kept);
    assert(D.drop(g, blocked.id));
  }
});
test("unrelated building work on a clean desk does not invalidate a pending move or redirect an occupied doorstep", () => {
  const g = city(), b = desk(g);
  const dest = a(6, 2);
  assert.equal(D.store(g, plan([move(home, dest)])), "");
  const old = D.preview(g);
  const clean = b.open();
  b.press("Escape");
  b.act("locate:" + other);
  b.act("spin");
  b.press("Enter");
  b.press("Enter");
  assert.equal(b.saves(), 1);
  assert(!D.preview(g).error);
  assert.equal(D.preview(g).id, old.id);
  assert(clean.stored);
  b.press("F6");
  const resumed = b.open();
  b.press("Enter");
  assert.equal(resumed.q.moved, 1);
  assert.equal(resumed.q.tiles.find((t) => t.at === dest).kin, home);
  assert.equal(resumed.q.tiles.find((t) => t.at === other).r, 1);
  b.press("Enter");
  b.press("Enter");
  assert.equal(b.saves(), 2);
  assert(!D.available(g));
  assert(!g.s.civic.south.tiles.some((t) => t.at === home));
});
test("a fresh road under a stored remove-after-place cannot turn the draft into a refund", () => {
  const g = city(), at = a(11, 6);
  // Placing a road over a road is normally a legal no-op.
  const source = plan([B.place(at)], [remove(at), B.place(a(11, 5))]);
  assert.equal(D.store(g, source), "");
  const id = D.preview(g).id;
  build(g, [B.place(at)]);
  const live = B.quote(g.s, source.history.flat());
  assert(!live.error && live.removed === 1);
  assert.match(D.preview(g).error, /L7/);
  assert(!D.resume(g, id));
  const ui = desk(g, true), d = ui.open();
  assert.match(ui.modal(), /L7 地块已变/);
  assert.match(ui.modal(), /data-sq="restore"[^>]+disabled/);
  ui.press("Enter");
  assert.equal(d.dialog, "resume");
  assert.equal(d.history.length, 0);
  ui.press("Escape");
  assert(D.available(g));
});
test("all undone edits can be parked again until the player is ready to redo them", () => {
  const g = run(), b = desk(g);
  b.open();
  b.act("village");
  b.press("F6");
  b.press("Enter");
  const d = b.open();
  b.press("Enter");
  b.press("KeyZ", true);
  assert(!d.q.changed);
  b.press("F6");
  assert.equal(d.dialog, "leave");
  b.press("Enter");
  const parked = D.preview(g);
  assert.equal(parked.steps, 0);
  assert.equal(parked.redo, 1);
  assert.equal(parked.current.built, 0);
  const ready = b.open();
  b.press("Enter");
  b.press("KeyY", true);
  assert.equal(ready.q.built, 17);
  assert.equal(b.saves(), 0);
});
test("returning from a discard question reprices the whole drawing after the party delivers", () => {
  const g = market(), b = desk(g, true);
  assert.equal(D.store(g, plan(B.settlement())), "");
  const d = b.open();
  assert(!d.paper.current.afford);
  assert.match(b.modal(), /尚缺 木材 28/);
  assert.doesNotMatch(b.modal(), /data-sq="restore"[^>]+disabled/);
  b.act("dropDraft");
  g.advance(g.s.time + 50001);
  b.tick();
  b.press("Escape");
  assert.equal(d.dialog, "resume");
  assert(d.paper.current.afford);
  assert.match(b.modal(), /物资已齐/);
  assert.equal(b.saves(), 0);
});
test("current credit caps, and not a stored estimate, decide the final refund", () => {
  const g = city(), b = desk(g);
  const src = plan([remove(other)]);
  assert.equal(D.store(g, src), "");
  assert(!D.preview(g).saved.capped);
  g.s.stock[0] = 999999999;
  const overlay = desk(g, true);
  overlay.open();
  assert.match(overlay.modal(), /暂存时估价/);
  assert.match(overlay.modal(), /仓库余量有限/);
  overlay.press("Escape");
  overlay.press("F6");
  const d = b.open();
  assert(d.paper.current.capped);
  b.press("Enter");
  b.press("Enter");
  assert(d.estimate.capped);
  const old = d.estimate.stamp;
  g.s.stock[0] -= 1;
  b.tick();
  assert.notEqual(old, d.q.stamp);
  b.press("Enter");
  assert.equal(b.saves(), 0);
  assert(g.s.civic.south.tiles.find((t) => t.at === other));
  b.press("Enter");
  b.press("Enter");
  assert.equal(b.saves(), 1);
  assert.equal(g.s.stock[0], 999999999);
});
test("replay 128 mixed drawings after real night settlements with whole undo groups and exact payment", () => {
  let checks = 0;
  for (let seed = 1; seed <= 128; seed++) {
    const g = city(), s = g.s, hand = seed % 2 ? home : other;
    const newSite = a(4 + seed % 7, 8 + seed % 3);
    const list = [
      [move(hand, newSite)], [remove(hand === home ? other : home)],
      [B.place(hand, 10)], [{ op: "rise", at: a(8, 1), k: 0 }],
      B.avenue(8, 6, 8 + (seed % 3), 6),
    ];
    const split = 1 + seed % list.length;
    const active = list.slice(0, split), future = list.slice(split).reverse();
    const drawing = { ...plan(...active), futureOps: future };
    assert.equal(D.store(g, drawing), "");
    C.advance(s, seed % 4, C.pace * (1 + (seed % 8)), true);
    const now = structuredClone(s);
    const offer = D.preview(g);
    assert(!offer.error, offer.error);
    const resumed = D.resume(g, offer.id);
    assert.deepEqual(resumed.history, active);
    assert.deepEqual(resumed.futureOps, future);
    const q = B.quote(s, resumed.history.flat());
    assert.deepEqual(offer.current.payment, q.payment);
    assert.equal(offer.current.displaced, q.displaced);
    while (resumed.history.length) resumed.futureOps.push(resumed.history.pop());
    while (resumed.futureOps.length) {
      resumed.history.push(resumed.futureOps.pop());
      const next = B.quote(s, resumed.history.flat());
      assert(!next.error, next.error);
      assert.deepEqual(next.tiles, B.quote(s, list.slice(0, resumed.history.length).flat()).tiles);
      checks++;
    }
    assert.deepEqual(now, s);
    if (q.afford) {
      assert(C.develop(g, q));
      assert(!C.develop(g, q));
      assert.deepEqual(s.stock, now.stock.map((n, i) => n - q.payment[i]));
    }
  }
  assert.equal(checks, 640);
});
test("a larder started from Y still opens its own ledger after shelving, undo, redo and construction", () => {
  const g = run(), b = desk(g), site = G.site(g.s), at = site.at(-1).at;
  b.open();
  b.press("KeyY");
  b.act("grainPlan");
  b.press("F6");
  b.act("stash");
  assert.equal(g.s.civic.south, null);
  const d = b.open();
  b.press("Enter");
  b.press("KeyZ", true);
  assert.equal(d.grainDraft, d.futureOps[0]);
  b.press("KeyY", true);
  assert.equal(d.grainDraft, d.history[0]);
  b.press("Enter");
  b.press("Enter");
  assert.equal(d.dialog, "larder");
  assert.equal(d.grain.at, at);
  assert.equal(d.selected, at);
  assert.equal(b.saves(), 1);
  assert.equal(B.larder.total(d.net.cells[at]), 0);
});

test("a house fire suspends expansion, including a redo, until real settlement restores standing", () => {
  for (const undone of [false, true]) {
    const g = city(), s = g.s;
    C.advance(s, 0, C.pace * 4, true);
    const t = s.civic.south.tiles.find((t) => t.at === home);
    assert.equal(t.h, 4);
    const extension = [{ op: "rise", at: home, k: 1, permit: 1 }];
    const page = plan([B.place(a(8, 6))]);
    (undone ? page.futureOps : page.history).push(extension);
    assert.equal(D.store(g, page), "");
    const old = D.preview(g);
    assert(!old.error);
    t.risk = 101;
    assert.match(D.preview(g).error, /扑灭火情/);
    assert(!D.resume(g, old.id));
    C.advance(s, 0, C.pace, true);
    assert.match(D.preview(g).error, /安居需达 4 点/);
    C.advance(s, 0, C.pace * 2, true);
    const restored = D.resume(g, old.id);
    assert.deepEqual(restored.history, page.history);
    assert.deepEqual(restored.futureOps, page.futureOps);
    assert.equal(t.l, 1);
    assert.equal(t.h, 4);
  }
});
