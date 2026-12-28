"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { market, sign } = require("./breadline-run");
const { metropolis } = require("./metropolis");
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
    "workshop", "patrol", "traffic", "handcarts", "streetcraft", "dole", "breadline", "citizens"].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx), T = A.T, B = A.breadline;

const eye = { x: C.granary.x + 0.771, z: C.granary.z + 3.132, pace: 0, granary: true };
function counter(g) {
  const stand = B.make(g);
  const refresh = () => {
    const report = B.prepare(g.s, C.inspect(g.s), 4);
    stand.userData.restock(report);
    return report;
  };
  const see = (name) => {
    const found = [];
    stand.traverseVisible((o) => { if (o.name === name) found.push(o); });
    assert(found.length <= 1, name);
    return found[0];
  };
  const frame = (t, visitor = eye) => {
    stand.userData.walk(t, visitor);
    stand.updateMatrixWorld(true);
  };
  return { stand, refresh, frame, see };
}
function budget(stand, close) {
  let draws = 0, faces = 0;
  stand.traverseVisible((o) => {
    if (!o.isMesh) return;
    draws++;
    faces += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    assert(o.matrixWorld.elements.every(Number.isFinite));
  });
  assert(draws < 39 && faces < (close ? 176000 : 53500), JSON.stringify({ draws, faces, close }));
}
test("K serves actual halves, whole loaves, fish or empty palms without replacing the stall", () => {
  const g = market(false), c = g.s.civic;
  sign(g, { ration: 2, menu: 2 });
  const { stand, refresh, see, frame } = counter(g);
  const vertices = new Set();
  for (const [bread, fish] of [[2, 0], [1, 0], [0.5, 0], [0, 0.5], [0, 1], [1, 1], [0, 0]]) {
    c.goods[1] = Math.floor(bread);
    c.goods[6] = Math.floor(fish);
    c.edict.half = bread % 1 ? 1 : fish % 1 ? 2 : 0;
    const before = structuredClone(g.s);
    const r = refresh(), food = bread + fish;
    assert(!B.changed(g.s, r));
    c.edict.half = (c.edict.half + 1) % 3;
    assert(B.changed(g.s, r));
    c.edict.half = before.civic.edict.half;
    frame(1, null);
    budget(stand, false);
    frame(1);
    budget(stand, true);
    assert(see("领粮人"));
    assert.equal(r.serving.food, food);
    assert(B.describe(r)[0].includes(C.key(r.serving.site) + " 拟配 " + food + "/2"));
    assert(B.describe(r)[1].includes("今夜 " + food + "/2"));
    const plate = see("入户口粮");
    if (food) {
      assert.deepEqual({ ...plate.userData.meal }, { bread, fish, food });
      let count = 0;
      plate.traverseVisible((o) => { if (o.isMesh) count += o.geometry.attributes.position.count; });
      assert(!vertices.has(count), "all six parcels need distinct geometry");
      vertices.add(count);
      frame(8.41);
      assert.equal(plate, see("入户口粮"));
    } else {
      const head = see("司粮员").userData.expression.head;
      const left = see("领粮人").getObjectByName("left-bracer");
      const positions = [], angles = [];
      for (let i = 0; i < 72; i++) {
        frame(i / 10);
        assert(!see("入户口粮") && !see("待取口粮") && see("领粮人"));
        angles.push(head.rotation.y);
        positions.push(left.localToWorld(new T.Vector3(0, -0.327, 0)).y);
      }
      assert(Math.max(...angles) - Math.min(...angles) > 0.44);
      assert(Math.max(...positions) - Math.min(...positions) > 0.26);
    }
    assert.equal(stand.children.filter((o) => o.userData.meal).length, Number(!!food));
    assert.deepEqual(g.s, before);
  }
  A.release(stand);
});
test("every old-town address appears in dispatch order, including homes without a rendered cart", () => {
  const g = metropolis(), s = g.s;
  sign(g, { menu: 2, ration: 2 });
  const { stand, refresh, see, frame } = counter(g);
  for (let i = 0; i < 4; i++) {
    const before = structuredClone(s);
    const { ledgers } = C.outlook(s, F.route(s)).result.ledger;
    const r = refresh();
    assert(ledgers.length > r.carts.filter((car) => car.cargo?.kind === "food").length);
    for (const [j, h] of ledgers.entries()) {
      frame(1.1 + 7.41 * j);
      const { site, bread, fish, food, need } = h;
      assert.equal(r.serving.site, site);
      assert(B.describe(r)[0].includes(C.key(site) + " 拟配 " + food + "/" + need));
      const plate = see("入户口粮");
      if (food) assert.deepEqual({ ...plate.userData.meal }, { bread, fish, food });
      else assert(!plate && see("领粮人"));
      budget(stand, true);
    }
    assert.deepEqual(s, before);
    C.advance(s, F.route(s), C.pace);
    const last = refresh().closing;
    const old = { ...eye, dole: 0 };
    const sums = [0, 0];
    frame(30, old);
    assert.equal(last.trays.length, ledgers.length);
    const expected = structuredClone(s);
    for (let j = 0; j < last.trays.length; j++) {
      frame(32 + 7.41 * j, old);
      const { site, food, need, bread, fish, tax } = ledgers[j];
      const plate = see("上夜家户口粮");
      assert(!see("入户口粮"));
      if (food) {
        assert.equal(plate.userData.site, site);
        assert.deepEqual({ ...plate.userData.meal }, { bread, fish, food });
      } else assert(!plate);
      const [title, detail] = A.dole.describe(last, 0);
      assert(title.includes(C.key(site)) && title.includes((j + 1) + "/" + ledgers.length));
      assert(detail.includes("实领 " + food + "/" + need) && detail.includes("户税 " + tax + " 金"));
      sums[0] += bread;
      sums[1] += fish;
      if (j) assert(!see("新居钥匙与铺盖") && !see("迁居路引与铺盖"));
      budget(stand, true);
    }
    frame(32 + 7.41 * last.trays.length, old);
    assert.equal(last.shown, 0);
    assert.deepEqual(s, expected);
    assert.deepEqual(sums, ["bread", "fish"].map((key) => ledgers.reduce((n, h) => n + h[key], 0)));
  }
  A.release(stand);
});
test("V shows last night's census, nod and bundle only in the relevant account", () => {
  const g = market(false), s = g.s;
  sign(g, { ration: 2, menu: 2 });
  const { stand, refresh, see, frame } = counter(g);
  const old = { ...eye, dole: 0 };
  const scenes = new Set();
  for (let day = 1; day <= 10; day++) {
    C.advance(s, 0, C.pace);
    const { settlers, settlersBefore, favorBefore, favor } = s.civic.edict.last;
    const arrives = settlers > settlersBefore, leaves = settlers < settlersBefore;
    const before = structuredClone(s), { closing } = refresh();
    const label = A.dole.describe(closing, 0)[0];
    assert(label.includes("上夜交班") && label.includes("民心 " + favorBefore + "→" + favor));
    assert.equal(label.includes("迁入 1"), arrives);
    assert.equal(label.includes("迁出 1"), leaves);
    const base = 10 * day;
    frame(base);
    assert(!see("新居钥匙与铺盖") && !see("迁居路引与铺盖"));
    frame(base + 1, old);
    for (let j = 0; j < 54; j++) {
      const t = j / 10 + 0.41;
      frame(base + 1 + j / 10, old);
      assert.equal(!!see("新居钥匙与铺盖"), arrives);
      assert.equal(!!see("迁居路引与铺盖"), leaves);
      if (arrives || leaves) {
        const meal = see("上夜家户口粮"), person = see(meal ? "领粮人" : "迁居者");
        assert(person);
        const pack = see(arrives ? "新居钥匙与铺盖" : "迁居路引与铺盖");
        assert.equal(pack.parent, person.userData.coat);
        budget(stand, true);
        scenes.add((arrives ? "in" : "out") + (meal ? " fed" : " hungry"));
        if (meal && t > 2.54) for (const d of [-1, 1]) {
          const arm = person.getObjectByName((d < 0 ? "left" : "right") + "-bracer");
          const handle = meal.localToWorld(new T.Vector3(-d * 0.151, -0.021, 0.083));
          assert(arm.localToWorld(new T.Vector3(0, -0.327, 0)).distanceTo(handle) < 0.024);
        }
      }
    }
    frame(base + 7, { ...eye, dole: 1 });
    assert(!see("新居钥匙与铺盖") && !see("迁居路引与铺盖"));
    frame(base + 8);
    assert(!see("迁居者") && !see("上夜家户口粮"));
    assert.deepEqual(s, before);
  }
  assert(scenes.has("in fed") && scenes.has("out hungry"));
  A.release(stand);
});

test("a left-over half shares a tray with the next day's fish, while V keeps yesterday's cut end", () => {
  const g = market(false), s = g.s;
  sign(g, { ration: 0, menu: 0 });
  C.advance(s, F.route(s), C.pace);
  sign(g, { ration: 1, menu: 1 });
  const before = structuredClone(s);
  const { stand, refresh, frame, see } = counter(g);
  const r = refresh();
  assert.equal(r.half, 1);
  frame(1.1);
  assert.deepEqual({ ...see("入户口粮").userData.meal }, { bread: 0.5, fish: 0.5, food: 1 });
  frame(3.3, { ...eye, dole: 0 });
  assert(!see("入户口粮"));
  assert.deepEqual({ ...see("上夜家户口粮").userData.meal }, { bread: 0.5, fish: 0, food: 0.5 });
  frame(8.4);
  assert(!see("上夜家户口粮"));
  assert.deepEqual({ ...see("入户口粮").userData.meal }, { bread: 0.5, fish: 0.5, food: 1 });
  assert.deepEqual(s, before);
  A.release(stand);
});
test("V keeps both cut ends when one of the foods contributes only half to a large home", () => {
  const g = market(false), s = g.s;
  sign(g, { ration: 2, menu: 2 });
  C.advance(s, 0, C.pace);
  const r = s.civic.edict.last;
  delete r.plates; // prior saves only stored aggregate withdrawals
  // Enumerate every combination that fits a single four-portion address.
  // Whole issues are recorded separately from the half saved at either end.
  const { stand, refresh, frame, see } = counter(g);
  const old = { ...eye, dole: 0 };
  for (let b = 0; b <= 8; b++) for (let f = 0; f + b <= 8; f++) {
    r.halfBefore = b % 2 ? 1 : 0;
    r.half = f % 2 ? 2 : 0;
    r.civil = [Math.floor(b / 2), Math.ceil(f / 2)];
    const { closing } = refresh();
    assert.equal(closing.trays.length, Math.ceil((b + f) / 4));
    const count = [0, 0];
    frame(0, old);
    for (let i = 0; i < closing.trays.length; i++) {
      frame(2 + i * 7.41, old);
      const { bread, fish, food } = see("上夜家户口粮").userData.meal;
      assert(food > 0 && food <= 2);
      count[0] += bread;
      count[1] += fish;
    }
    assert.deepEqual(count, [b / 2, f / 2]);
  }
  // Old inventory-sized fields cannot trigger unbounded allocations.
  r.civil = [999999999, 999999999];
  assert(refresh().closing.trays.length <= r.houses * 2);
  A.release(stand);
});
test("a household slips its meal into the belt pouch before the wrists relax", () => {
  const g = market(false);
  sign(g, { ration: 2, menu: 2 });
  const { stand, frame, see, refresh } = counter(g);
  refresh();
  for (const visitor of [null, eye]) {
    let last = 2, steps = 0;
    for (let i = 0; i <= 33; i++) {
      const t = 5.9 + i * 0.02;
      frame(t - 1.41, visitor);
      const provision = see("入户口粮");
      const bag = see("束口粮袋");
      const offset = bag.worldToLocal(provision.getWorldPosition(new T.Vector3()));
      // The panorama may hold a frame for up to 95 ms between solves.
      assert(visitor ? offset.y < last : offset.y <= last);
      if (offset.y < last) steps++;
      last = offset.y;
      if (t < 6.075) assert.equal(provision.scale.x, 1);
      if (provision.scale.x < 0.5) {
        assert(Math.abs(offset.x) < 0.08 && Math.abs(offset.z) < 0.054);
        assert(offset.y < 0.946 && offset.y > 0.708);
      }
    }
    assert(steps >= 7 && last < 0.805);
    frame(6.7 - 1.41, visitor);
    assert(!see("入户口粮"));
  }
  A.release(stand);
});
test("moving a house changes its K forecast but cannot move or change its signed V receipt", () => {
  const g = market(false), s = g.s, old = { ...eye, dole: 0 };
  sign(g, { ration: 2, menu: 2 });
  for (let i = 0; i < 3; i++) C.advance(s, 0, C.pace);
  const { stand, frame, see, refresh } = counter(g);
  const first = structuredClone(s.civic.edict.last);
  assert.equal(first.settlers - first.settlersBefore, 1);
  assert(g.relocate(3, 7));
  const empty = refresh();
  frame(1.1);
  assert(B.describe(empty)[0].includes(C.key(7) + " 拟配 0/2"));
  assert(!see("入户口粮"));
  frame(5, old);
  frame(7, old);
  const [title, detail] = A.dole.describe(empty.closing, 0);
  assert(title.includes(C.key(3)) && title.includes("迁入 1"));
  assert(detail.includes("实领 2/2") && detail.includes("户税 4 金"));
  assert.equal(see("上夜家户口粮").userData.site, 3);
  assert(see("新居钥匙与铺盖"));
  assert.deepEqual(s.civic.edict.last, first);
  C.advance(s, 0, C.pace);
  const second = structuredClone(s.civic.edict.last);
  assert.deepEqual(second.plates[0], { site: 7, bread: 0, fish: 0, food: 0, need: 2, dry: true,
    market: false, tax: 0 });
  assert(g.relocate(7, 3));
  const fed = refresh();
  frame(8, old);
  frame(10, old);
  assert(!see("上夜家户口粮") && !see("新居钥匙与铺盖") && !see("领粮人"));
  frame(10.2, null);
  assert(!see("问粮人") && !see("领粮人"));
  const [closed, gap] = A.dole.describe(fed.closing, 0);
  assert(closed.includes(C.key(7)) && !closed.includes(C.key(3)));
  for (const text of ["实领 0/2", "户税 0 金", "缺水", "断路"]) assert(gap.includes(text), text);
  frame(15.8);
  assert.equal(see("入户口粮").userData.site, 3);
  assert(B.describe(fed)[0].includes(C.key(3) + " 拟配 2/2"));
  assert.deepEqual(s.civic.edict.last, second);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  A.release(stand);
});
test("a legacy receipt stays aggregate after a move, until the next real settlement", () => {
  const g = market(false), s = g.s;
  sign(g, { ration: 2, menu: 2 });
  C.advance(s, 0, C.pace);
  delete s.civic.edict.last.plates;
  assert(g.relocate(3, 7));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const { stand, frame, see, refresh } = counter(g);
  const old = { ...eye, dole: 0 };
  const legacy = refresh().closing;
  frame(1, old);
  frame(3, old);
  const [title, detail] = A.dole.describe(legacy, 0);
  assert(title.includes("家户领粮") && !title.includes("号"));
  assert(detail.includes("面包 1 · 鲜鱼 1") && !detail.includes("户税"));
  assert.equal(see("上夜家户口粮").userData.site, undefined);
  assert(!Object.hasOwn(s.civic.edict.last, "plates"));
  C.advance(s, 0, C.pace);
  const next = refresh().closing;
  frame(4, old);
  assert(A.dole.describe(next, 0)[0].includes(C.key(7)));
  assert(!see("上夜家户口粮"));
  A.release(stand);
});
test("V keeps an empty or short address in the queue after similar-looking deliveries", () => {
  for (const quay of [0, 1]) {
    const g = metropolis(), s = g.s;
    sign(g, { ration: 2, menu: 2, quay });
    // Six freshly baked loaves for four addresses needing ten portions.
    s.civic.goods.fill(0);
    C.advance(s, F.route(s), C.pace);
    const { plates } = s.civic.edict.last;
    assert(plates.some((p) => p.food < p.need));
    const before = structuredClone(s);
    const old = { ...eye, dole: 0 };
    const { stand, frame, see, refresh } = counter(g);
    let r = refresh();
    frame(0, old);
    for (let i = 0; i < plates.length; i++) {
      const p = plates[i];
      frame(2 + 7.41 * i, old);
      const [title, detail] = A.dole.describe(r.closing, 0);
      assert(title.includes(C.key(p.site)));
      assert(detail.includes("户税 " + p.tax + " 金"));
      assert.equal(detail.includes("缺粮"), p.food < p.need);
      if (p.food < p.need) assert(detail.includes("缺粮 " + (p.need - p.food) + " 份"));
      const meal = see("上夜家户口粮");
      assert.equal(!!meal, !!p.food);
      if (p.food) {
        assert.equal(meal.userData.site, p.site);
        assert.equal(meal.userData.meal.food, p.food);
      } else assert(see("问粮人") && !see("领粮人"));
      // Refreshing the same bill cannot send the line back to door one.
      r = refresh();
      assert.equal(A.dole.describe(r.closing, 0)[0], title);
    }
    assert.deepEqual(s, before);
    A.release(stand);
  }
});
test("V rewinds on a new day even when both signed meals use the same street model", () => {
  const g = market(false), s = g.s, old = { ...eye, dole: 0 };
  sign(g, { ration: 2, menu: 2 });
  const { stand, frame, see, refresh } = counter(g);
  C.advance(s, 0, C.pace);
  const first = refresh().closing;
  frame(0, old);
  frame(6.4, old);
  assert(!see("上夜家户口粮"));
  C.advance(s, 0, C.pace);
  const next = refresh().closing;
  assert.equal(first.key, next.key);
  assert.notEqual(first.r.day, next.r.day);
  frame(6.5, old);
  assert.equal(see("上夜家户口粮").userData.site, next.r.plates[0].site);
  assert(A.dole.describe(next, 0)[0].includes("民心 " + next.r.favorBefore + "→" + next.r.favor));
  A.release(stand);
});
