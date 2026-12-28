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
    "workshop", "patrol", "traffic", "handcarts", "streetcraft", "breadline",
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
