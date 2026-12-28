"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { market, sign } = require("./breadline-run");
const { metropolis } = require("./metropolis");
const { run } = require("./homecoming");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  P = require("../../js/frost/footways"),
  O = require("../../js/frost/ordinance");
const ctx = vm.createContext({
  AbortController, Frost: F, FrostCivic: C, FrostFootways: P, FrostOrdinance: O,
  FrostGatewatch: require("../../js/frost/gatewatch"),
  FrostBorough: require("../../js/frost/borough"),
  FrostWatch: require("../../js/frost/watch"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {}, translate() {}, beginPath() {}, lineTo() {}, stroke() {}, arc() {}, fill() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const script of [
  "vendor/three-180.min",
  ...["daylight", "art", "contours", "smith", "townsfolk", "visage", "patina", "town",
    "workshop", "patrol", "traffic", "handcarts", "streetcraft", "dole", "breadline",
    "citizens", "seasonal", "promenade"].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx), T = A.T, B = A.breadline;
const street = vm.runInContext("FrostPromenade", ctx);
const report = (s, limit = Infinity) => B.prepare(s, C.inspect(s), limit);
const freight = (r, kind) => r.carts.filter((cart) => cart.cargo?.kind === kind);
const driver = (people, kind) => people.children.find((p) => p.userData.delivery?.cargo?.kind === kind);
const manifest = (p) => p.userData.delivery.cargo;
test("the old town distributes only its actual wheat and bread across active workshops", () => {
  for (const g of [market(), metropolis()]) {
    const s = g.s;
    for (let t = 0; t < 21; t++) {
      const before = structuredClone(s);
      const ledger = C.outlook(s, F.route(s)).result.ledger;
      const full = report(s);
      const daily = (kind) => freight(full, kind).reduce((n, q) => n + q.cargo.total, 0);
      assert.equal(daily("bake"), ledger.oldTown.baked);
      assert.equal(daily("wheat"), ledger.oldTown.wheat);
      assert.equal(daily("food"), full.served);
      for (const car of freight(full, "food")) {
        const meal = ledger.ledgers.find((h) => h.site === car.to);
        assert(meal);
        assert.equal(car.cargo.bread, meal.bread);
        assert.equal(car.cargo.fish, meal.fish);
        assert.equal(car.cargo.need, meal.need);
      }
      const reduced = report(s, 4);
      assert.equal(reduced.carts.length, 4);
      for (const kind of B.routes) assert(freight(reduced, kind).length, kind);
      assert(reduced.carts.some((c) => c.cargo === A.traffic.waterLoad));
      assert.deepEqual(s, before);
      if (t === 1) sign(g, { ration: 2, menu: 2, tap: 2 });
      if (t === 12) sign(g, { ration: 0, menu: 1 });
      C.advance(s, t % 4, C.pace);
    }
  }
});
test("a missed street and an empty pantry have different causes and use no invented meals", () => {
  const g = run(), { s } = g;
  assert(C.found(g));
  const start = report(s);
  assert.equal(start.cut, 1);
  assert.equal(start.served, 0);
  assert.equal(start.dish, 0);
  assert(!freight(start, "food").length);
  assert(g.relocate(3, 4));
  sign(g, { ration: 2, menu: 2 });
  C.advance(s, 0, C.pace * 5);
  const late = report(s);
  assert.equal(late.cut, 0);
  assert.equal(late.short, 2);
  assert.equal(late.dish, 0);
  assert.equal(freight(late, "food")[0].cargo.total, 0);
  const before = structuredClone(s);
  const people = A.residents(g);
  const car = driver(people, "food");
  const { haul, walk } = car.userData;
  for (let t = 0; t < haul.cycle; t += 0.1) {
    walk(t);
    assert(!haul.load);
    assert(!car.getObjectByName("配给篮").visible);
  }
  assert.deepEqual(s, before);
  A.release(people);
});
test("loads change in place on the same axle and wait for the stop before returning empty", (t) => {
  const g = market(), { s } = g;
  const read = t.mock.method(C, "outlook");
  const people = A.residents(g);
  const p = driver(people, "food");
  const live = people.userData;
  const cart = p.userData;
  const { haul } = cart;
  for (let i = 0; i < 48; i++) live.walk(i / 13);
  assert.equal(read.mock.callCount(), 1);
  const when = 48 / 13;
  cart.inspection()(haul.departure - haul.tick);
  const distance = haul.distance;
  const visitor = { x: 1, z: -1, yaw: 1, inspect: p, steady: true };
  live.walk(when, visitor);
  assert(Math.abs(haul.distance - distance) < 1e-8);
  assert(haul.load && !haul.returning);
  assert(p.getObjectByName("配给篮").visible);
  const rigs = [p, cart.approach.root];
  const visible = (who, prefix) => Array.from({ length: 5 }, (_, i) => who.getObjectByName(prefix + i).visible).filter(Boolean).length;
  for (const holder of rigs) {
    assert.equal(visible(holder, "烤饼"), 2);
    assert.equal(visible(holder, "鲜鱼"), 0);
  }
  sign(g, { ration: 2, menu: 2 });
  const before = structuredClone(s);
  live.walk(when + 1, visitor);
  assert(Math.abs(haul.distance - distance) < 1e-8);
  assert.equal(driver(people, "food"), p);
  assert.equal(manifest(p).bread, 1);
  assert.equal(manifest(p).fish, 1);
  for (const holder of rigs) {
    assert.equal(visible(holder, "烤饼"), 2);
    assert.equal(visible(holder, "鲜鱼"), 2);
  }
  assert.deepEqual(s, before);
  cart.inspection()(haul.cycle * 0.5);
  live.walk(when + 2, visitor);
  assert(haul.returning && !haul.load);
  for (const holder of rigs) assert(!holder.getObjectByName("配给篮").visible);
  A.release(people);
});
test("the stall receives the carried half of a meal once and detects a live route change", () => {
  const g = market(false), s = g.s;
  sign(g, { ration: 0, menu: 0 });
  C.advance(s, 0, C.pace);
  const day = report(s);
  assert.equal(day.stock[1], s.civic.goods[1] + 0.5);
  assert(!B.changed(s, day));
  sign(g, { ration: 1, menu: 1 });
  assert(B.changed(s, day));
  const next = freight(report(s), "food")[0].cargo;
  assert.equal(next.bread, 0.5);
  assert.equal(next.fish, 0.5);
  const old = report(s);
  C.advance(s, 0, 1);
  assert(B.changed(s, old));
  const updated = report(s);
  s.civic.goods[1]--;
  assert(B.changed(s, updated));
});
test("the counter is solid for a visitor and a knight but never traps either when the city first opens", () => {
  const game = run(), { x, z } = C.granary;
  const u = { x, z: z + 1.03 };
  game.moveBy(u, 0, -0.12);
  assert(u.z < z + 1);
  assert(C.found(game));
  u.z = z + 1.03;
  game.moveBy(u, 0, -0.12);
  assert.equal(u.z, z + 1.03);
  u.z = z;
  for (let i = 0; i < 18; i++) game.moveBy(u, 0, 0.11);
  assert(u.z > z + 1.1);
  const people = A.residents(game);
  const view = { game, people, gate: new T.Group(), landscape: new T.Group() };
  const grid = street.survey(view);
  assert(!P.clear(grid, x, z));
  const w = view.stroll = { grid, camera: new T.PerspectiveCamera() };
  assert(street.bread(view));
  assert(P.clear(grid, w.x, w.z));
  assert(w.granary);
  A.release(people);
});
for (const close of [false, true]) test("both pairs of gloves touch the platter at " + (close ? "street" : "island") + " scale", () => {
  const g = market();
  sign(g, { menu: 1 });
  const save = structuredClone(g.s);
  const stand = B.make(g);
  stand.userData.restock(report(g.s));
  const plate = stand.getObjectByName("入户口粮");
  const eye = { x: -3.51, z: 0.16, pace: close ? 0 : 0.01 };
  stand.userData.walk(5.97, eye);
  const clerk = stand.children.find((p) => p.name === "司粮员" && p.visible);
  const neighbor = stand.children.find((p) => p.name === "领粮人" && p.visible);
  assert.equal(stand.children.filter((p) => p.name === "司粮员").length, close ? 2 : 1);
  const errors = [];
  for (let k = 0; k < 140; k++) {
    const at = k / 25;
    stand.userData.walk(at + 6, eye);
    stand.updateMatrixWorld(true);
    assert(plate.visible);
    assert(plate.position.y > 0.879);
    for (const [person, direction] of [[clerk, 1], [neighbor, -1]]) {
      if (person === clerk ? at < 1.06 || at > 2.58 : at < 2.54) continue;
      for (const d of [-1, 1]) {
        const arm = person.getObjectByName((d < 0 ? "left" : "right") + "-bracer");
        const palm = arm.localToWorld(new T.Vector3(0, -0.327, 0));
        const handle = plate.localToWorld(new T.Vector3(0.151 * d * direction, -0.021, -0.083 * direction));
        const gap = palm.distanceTo(handle);
        if (!(gap < 0.023)) errors.push([at, direction, d, gap]);
      }
    }
  }
  assert.deepEqual(errors.slice(0, 4), []);
  assert.deepEqual(g.s, save);
  A.release(stand);
});
test("K follows grain, bakery, then a real home while spare citizen movement resumes", () => {
  const game = market(), people = A.residents(game);
  const view = { game, people, landscape: new T.Group(), gate: new T.Group(), trees: new T.Group() };
  const grid = street.survey(view);
  const visitor = view.stroll = { grid, camera: new T.PerspectiveCamera() };
  const start = structuredClone(game.s);
  people.userData.walk(4);
  assert(street.bread(view));
  assert(visitor.granary);
  for (const [i, kind] of B.routes.entries()) {
    assert(street.bread(view));
    assert(P.clear(grid, visitor.x, visitor.z));
    assert.equal(manifest(visitor.inspect).kind, kind);
    const { haul } = visitor.inspect.userData;
    const stop = haul.distance;
    people.userData.walk(5 + i, visitor, 0.016);
    assert(visitor.inspect.visible && haul.load && !haul.returning);
    assert(Math.abs(haul.distance - stop) < 1e-7);
  }
  assert(street.bread(view));
  assert(visitor.granary && !visitor.inspect);
  assert.deepEqual(start, game.s);
  A.release(people);
});
test("leaving K spends no additional portrait draws and never rebuilds the serving rig", () => {
  const g = market(), stand = B.make(g);
  const visit = { x: -3.5, z: 0.2, pace: 0, granary: true };
  const visitBudget = () => {
    let draws = 0, triangles = 0;
    stand.traverseVisible((o) => {
      if (!o.isMesh) return;
      draws++;
      triangles += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    });
    return { draws, triangles };
  };
  stand.userData.restock(report(g.s));
  stand.userData.walk(0.5);
  const low = visitBudget();
  stand.userData.walk(0.5, visit);
  const high = visitBudget();
  const count = stand.children.length;
  assert(low.draws < 39 && low.triangles < 53500, JSON.stringify(low));
  assert(high.draws < 39 && high.triangles > low.triangles && high.triangles < 176000, JSON.stringify(high));
  stand.userData.walk(0.71);
  assert.deepEqual(visitBudget(), low);
  stand.userData.walk(0.76, visit);
  assert.deepEqual(visitBudget(), high);
  assert.equal(stand.children.length, count);
  A.release(stand);
});
test("opposing grain carts leave physical clearance between both wheels on the long avenue", () => {
  const g = market(), run = freight(report(g.s), "food")[0];
  const carts = [new T.Group(), new T.Group()];
  carts.forEach((cart, i) => {
    const travel = A.traffic.journey(cart, run, 1);
    const h = cart.userData.haul;
    travel(0);
    const outbound = h.departure;
    const reverse = h.cycle / 2 + (h.departure / 0.417 - outbound);
    travel((i ? reverse : outbound) - h.tick);
    assert.equal(h.returning, !!i);
  });
  const hub = (cart) => new T.Vector3(0, 0, 0.5885).applyAxisAngle(new T.Vector3(0, 1, 0), cart.rotation.y).add(cart.position);
  assert(hub(carts[0]).distanceTo(hub(carts[1])) > 1);
  for (const cart of carts) A.release(cart);
});
const D = A.dole;
function closeDay(g) {
  const s = g.s;
  const estimate = C.outlook(s, F.route(s));
  C.advance(s, F.route(s), C.pace);
  assert.deepEqual(s.civic.edict.last, estimate.next.civic.edict.last);
  return estimate.result.ledger;
}
test("the last signed meal matches every actual house including the split left on the counter", () => {
  for (const ration of [0, 1, 2]) for (const menu of [0, 1, 2]) {
    const g = market(), s = g.s;
    assert.match(D.describe(D.closing(s), 0)[1], /签发治城令/);
    sign(g, { menu, ration, watch: 2 });
    const fresh = report(s);
    assert(!B.changed(s, fresh));
    assert.match(D.describe(fresh.closing, 0)[1], /等待首次日结/);
    for (let i = 0; i < 7; i++) {
      const { ledgers } = closeDay(g);
      const before = structuredClone(s), r = D.closing(s);
      assert.deepEqual([...r.food], ["bread", "fish"].map((k) =>
        ledgers.reduce((sum, h) => sum + h[k], 0)));
      assert.equal(r.list[0].length, r.food.filter(Boolean).length);
      assert.equal(r.list[2].length, r.r.stitched);
      assert.equal(!!r.list[3].length, !!r.r.wage);
      assert(B.changed(s, fresh));
      assert.deepEqual(s, before);
    }
  }
});
test("a paid watchman changes post immediately, leaves when dismissed and never charges twice", () => {
  const g = market(), s = g.s, G = ctx.FrostGatewatch;
  sign(g, { watch: 2, tap: 2 });
  closeDay(g);
  const before = structuredClone(s.civic.edict.last);
  let r = report(s);
  assert.equal(r.closing.duty, "中闸弩卫");
  assert(G.place(g, 0, 0));
  assert(B.changed(s, r));
  r = report(s);
  assert.equal(r.closing.duty, "西闸盾卫");
  assert(G.equip(g, 0, 1));
  assert(B.changed(s, r));
  r = report(s);
  assert.equal(r.closing.duty, "西闸木工");
  sign(g, { joint: 1 });
  assert(B.changed(s, r));
  r = report(s);
  sign(g, { watch: 0 });
  assert(B.changed(s, r));
  const cleared = report(s);
  assert.notEqual(cleared.snapshot, r.snapshot);
  assert.equal(cleared.closing.active, 0);
  assert(!cleared.closing.list[2].length && !cleared.closing.list[3].length);
  assert.match(D.describe(cleared.closing, 3)[1], /已撤岗/);
  assert.deepEqual(s.civic.edict.last, before);
});
test("only an actual brew, meal, or issue calls a receiver to the square", () => {
  const g = market(false), s = g.s;
  s.civic.goods.fill(0);
  sign(g, { watch: 2, tap: 2 });
  closeDay(g);
  const r = report(s), before = structuredClone(s);
  assert(!r.closing.list.flat().length);
  assert.match(D.describe(r.closing, 0)[1], /O 港口贸易补粮/);
  assert.match(D.describe(r.closing, 1)[1], /小麦 2、陶器 1/);
  const stand = B.make(g);
  stand.userData.restock(r);
  for (let page = 0; page < 4; page++) {
    const eye = { ...C.granary, z: 0, granary: true, dole: page };
    stand.userData.walk(page, eye);
    assert(!stand.children.some((o) => o.visible && ["当值闸卫", "领粮人"].includes(o.name)));
  }
  assert.deepEqual(s, before);
  A.release(stand);
  const stores = market(false);
  sign(stores, { tap: 1 });
  closeDay(stores);
  const barrel = D.closing(stores.s);
  assert.deepEqual([...barrel.list[1]], ["cask"]);
  sign(stores, { tap: 0 });
  closeDay(stores);
  assert(!D.closing(stores.s).list[1].length);
  assert.equal(stores.s.civic.edict.brew, barrel.r.brew);
});
test("V keeps the cup below the tap until full and uses one pair of arms for each parcel", () => {
  const g = market(), s = g.s;
  sign(g, { watch: 2, tap: 2, ration: 0 });
  closeDay(g);
  const before = structuredClone(s), stand = B.make(g);
  const eye = { x: -2.75, z: -0.34, granary: true, dole: 0 };
  stand.userData.restock(report(s));
  const find = (name) => stand.children.find((o) => o.visible && o.name === name);
  const errors = [];
  const names = ["上夜家户口粮", "开席酒杯", "军衣布卷", "军粮和饷袋"];
  for (let i = 0; i < 4; i++) {
    eye.dole = i;
    stand.userData.walk(i * 10, eye);
    for (let k = 0; k < 58; k++) {
      const t = 0.41 + k / 11;
      stand.userData.walk(i * 10 + k / 11, eye);
      stand.updateMatrixWorld(true);
      const plate = find(names[i]);
      assert(plate && names.filter((n) => find(n)).length === 1);
      assert.equal(!!find("开席酒桶"), i === 1);
      if (i === 1) {
        const jet = find("开席酒桶").getObjectByName("酒液");
        assert.equal(jet.visible, t > 0.451 && t < 0.998);
        if (jet.visible) {
          const tip = jet.localToWorld(new T.Vector3(0, -1, 0));
          const foam = plate.getObjectByName("麦酒沫").getWorldPosition(new T.Vector3());
          assert(tip.distanceTo(foam) < 0.0001);
        }
      }
      assert.equal(!!find("领粮人"), i < 2);
      assert.equal(!!find("当值闸卫"), i >= 2);
      const clerk = find("司粮员"), customer = find(i < 2 ? "领粮人" : "当值闸卫");
      for (const [person, direction] of [[clerk, 1], [customer, -1]]) {
        if (person === clerk ? t < 1.06 || t > 2.58 : t < 2.54) continue;
        for (const d of [-1, 1]) {
          const palm = person.getObjectByName((d < 0 ? "left" : "right") + "-bracer")
            .localToWorld(new T.Vector3(0, -0.327, 0));
          const handle = plate.localToWorld(new T.Vector3(0.151 * d * direction, -0.021, -0.083 * direction));
          const gap = palm.distanceTo(handle);
          if (!(gap < 0.024)) errors.push([i, t, direction, d, gap]);
        }
      }
    }
  }
  assert.deepEqual(errors.sort((a, b) => b[4] - a[4]).slice(0, 3), []);
  const high = stand.children.length;
  for (let i = 0; i < 10; i++) {
    eye.dole = i % 4;
    stand.userData.walk(40 + i, eye);
    assert.equal(stand.children.length, high);
  }
  assert.deepEqual(s, before);
  A.release(stand);
});
test("V frames the real counter on a dry, unobstructed path and K still follows freight", (t) => {
  const game = market(), s = game.s;
  sign(game, { watch: 2, tap: 2, ration: 0 });
  closeDay(game);
  const before = structuredClone(s);
  const read = t.mock.method(C, "outlook");
  const people = A.residents(game), view = { game, people, landscape: new T.Group(), gate: new T.Group(), trees: new T.Group() };
  const w = view.stroll = { grid: street.survey(view), camera: new T.PerspectiveCamera() };
  for (let i = 0; i < 6; i++) {
    assert(street.dole(view));
    assert(w.granary && P.clear(w.grid, w.x, w.z));
    assert.equal(w.dole, [0, 1, 2, 3, null, 0][i]);
    people.userData.walk(i, w, 0.04);
  }
  assert(street.bread(view));
  assert(w.inspect && !w.granary && w.dole == null);
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(s, before);
  A.release(people);
});
test("the first two real posts share one ration and put their issued gear on their backs", () => {
  const g = market(), s = g.s;
  sign(g, { watch: 2, tap: 2, ration: 0 });
  closeDay(g);
  closeDay(g);
  const stand = B.make(g), G = ctx.FrostGatewatch;
  const eye = { x: -3.257, z: 0.447, granary: true, dole: 3 };
  const visible = (name) => {
    const all = [];
    stand.traverseVisible((o) => { if (o.name === name) all.push(o); });
    return all;
  };
  const report1 = report(s);
  assert.equal(report1.closing.duty, "中闸弩卫、东闸木工");
  stand.userData.restock(report1);
  // The broad visitor-only keep-out zone extends in front of the
  // counter. Test clearance against its actual lip and the rest of town.
  const view = { game: g, people: { userData: {} }, landscape: new T.Group(), gate: new T.Group() };
  const grid = street.survey(view);
  const worst = [0, 0];
  for (let i = 0; i <= 64; i++) {
    stand.userData.walk(i * 0.1, eye);
    assert.equal(visible("背弩").length, 1);
    assert.equal(visible("木槌与起钉钩").length, 1);
    const lead = visible("当值闸卫")[0], mate = visible("闸卫同袍")[0];
    assert(mate.position.distanceTo(lead.position) > 0.667);
    assert(lead.position.z > 0.8 && mate.position.z > 1.1);
    for (const unit of [lead, mate]) {
      const pos = unit.getWorldPosition(new T.Vector3());
      assert(P.clear(grid, pos.x, pos.z), JSON.stringify(pos));
    }
    let calls = 0, tris = 0;
    stand.traverseVisible((o) => {
      if (!o.isMesh) return;
      calls++;
      tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    });
    worst[0] = Math.max(calls, worst[0]);
    worst[1] = Math.max(tris, worst[1]);
  }
  assert(worst[0] < 60 && worst[1] < 205000, JSON.stringify(worst));
  assert(G.equip(g, 4, 2));
  assert(B.changed(s, report1));
  stand.userData.restock(report(s));
  stand.userData.walk(7, eye);
  assert.equal(visible("背盾").length, 1);
  assert.equal(visible("木槌与起钉钩").length, 0);
  for (const visit of [null, { ...eye, dole: 2 }, { ...eye, dole: null }]) {
    stand.userData.walk(9, visit);
    assert(!visible("闸卫同袍").length);
  }
  sign(g, { watch: 0 });
  stand.userData.restock(report(s));
  stand.userData.walk(11, eye);
  assert(!visible("闸卫同袍").length);
  assert(!visible("当值闸卫").length);
  A.release(stand);
});
