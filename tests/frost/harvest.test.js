"use strict";
// Render the paid shifts through the same modules as the construction desk.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const B = require("../../js/frost/borough"),
  Foot = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: require("../../js/frost/model"),
  FrostCivic: require("../../js/frost/civic"),
  FrostFootways: Foot,
  FrostBorough: B,
  FrostWatch: require("../../js/frost/watch"),
  FrostOrdinance: require("../../js/frost/ordinance"),
  FrostGatewatch: require("../../js/frost/gatewatch"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        translate() {},
        beginPath() {},
        lineTo() {},
        stroke() {},
        arc() {},
        fill() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const script of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "townsfolk",
    "visage",
    "patina",
    "town",
    "workshop",
    "patrol",
    "traffic",
    "handcarts",
    "streetcraft",
    "citizens",
    "land",
    "curtain-art",
    "counterweight",
    "sling",
    "trebuchet",
    "engineyard",
    "storehouse",
    "parcels",
    "harvest",
    "effects",
    "procession",
    "survey",
    "quaywalk",
    "promenade",
  ].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  walk = vm.runInContext("FrostQuayWalk", ctx);
const { Frost: F, FrostCivic: C, FrostOrdinance: O } = ctx;
const oven = B.index(9, 4),
  mill = B.index(6, 4);
function charter() {
  const g = new F.World(F.initial(0));
  assert(C.develop(g, B.quote(g.s, B.settlement())));
  assert(C.edictApply(g, C.edictQuote(g, O.policy(g.s)).ticket));
  assert(B.regulate(g, 1));
  return g;
}
function priority(g, at, priority) {
  assert(C.develop(g, B.quote(g.s, [{ op: "priority", at, priority }])));
}
function publicView(g, life, at, veil = new Set()) {
  const s = g.s,
    c = s.civic;
  const work = C.outlook(s, F.route(s)).result.ledger.south,
    net = B.network(c.south.tiles);
  for (const l of work.stages) l.t = net.cells[l.at];
  life.userData.update(net, work, at, veil, 7);
  const dock = { userData: { mills: new Map() } };
  const eye = {
    quay: { life, work, goods: c.goods, last: c.south.last },
    frontage: at,
    ...A.parcels.center(net.cells[at]),
  };
  const advance = (time) => life.userData.advance(0.021, time, new A.T.PerspectiveCamera(), dock, eye);
  advance(0);
  return {
    work,
    dock,
    advance,
    describe: (site) => walk.describe(eye, { quay: site }).join(" "),
    smoke: (site) => [...life.userData.actors.keys()].some((k) => k.startsWith("s/" + site + "/")),
    batch: life.getObjectByName("南堤今夜出货"),
  };
}
test("a real first bakery cools after three paid shifts without wheat, then reopens without stale racks", () => {
  const g = charter(),
    { s } = g;
  priority(g, mill, 0);
  const life = A.procession.newLife();
  for (let day = 0; day < 4; day++) {
    const before = structuredClone(s);
    const view = publicView(g, life, oven);
    const active = day < 3;
    const production = view.batch.userData.sites.find((t) => t.at === oven);
    assert.equal(production.amount, active ? 3 : 0);
    assert.equal(view.smoke(oven), active);
    assert.equal(!!life.getObjectByName("揉面台")?.visible, active);
    assert.match(view.describe(oven), active ? /今夜面包 \+3/ : /今夜缺小麦/);
    assert.match(view.describe(oven), day ? /上夜全堤烤 3/ : /尚未日结/);
    assert.match(view.describe(mill), /已停工/);
    assert.deepEqual(s, before);
    if (active) C.advance(s, F.route(s), C.pace, true);
  }
  priority(g, mill, 1);
  const view = publicView(g, life, mill);
  assert(view.smoke(oven));
  assert(!!life.getObjectByName("收割台")?.visible);
  assert.match(view.describe(mill), /今夜小麦 \+3/);
  assert.equal(view.batch.userData.sites.length, 2);
  assert(view.batch.children.length <= 6);
  A.release(life);
});
function nights(g, n) {
  for (let i = 0; i < n; i++) C.advance(g.s, F.route(g.s), C.pace, true);
}
test("one wheat does not count as a batch and two credit a single basket", () => {
  const g = charter(),
    { s } = g,
    life = A.procession.newLife();
  nights(g, 1);
  priority(g, mill, 0);
  nights(g, 3);
  assert.equal(s.civic.goods[0], 1);
  const before = publicView(g, life, oven);
  assert(!before.smoke(oven));
  assert.match(before.describe(oven), /缺小麦/);
  assert.equal(before.work.by.get(oven).production.length, 0);
  priority(g, mill, 1);
  nights(g, 1);
  priority(g, mill, 0);
  assert.equal(s.civic.goods[0], 2);
  const good = publicView(g, life, oven);
  assert(good.smoke(oven));
  assert.equal(A.harvest.output(good.work.by.get(oven)).amount, 3);
  assert(good.batch !== before.batch && !before.batch.parent);
  const again = publicView(g, life, oven);
  assert.equal(again.batch, good.batch);
  const cart = [...life.userData.actors.values()].find((p) => p.userData.line?.k === 5);
  assert(cart);
  assert.equal(cart.userData.delivery.cargo, 2);
  priority(g, oven, 0);
  const stopped = publicView(g, life, oven);
  assert(!stopped.smoke(oven));
  assert.match(stopped.describe(oven), /已停工/);
  assert(!life.getObjectByName("揉面台").visible);
  A.release(life);
});
test("only credited grain reaches the binding floor, full shelves stop mill, smoke, kneading and dispatch", () => {
  const g = charter(),
    life = A.procession.newLife();
  nights(g, 24);
  const before = publicView(g, life, mill);
  assert.match(before.describe(oven), /面包需腾 1 格/);
  assert.match(before.describe(mill), /今夜小麦 \+2.*小麦仓满/);
  const hub = new A.T.Group();
  hub.add(new A.T.Group());
  before.dock.userData.mills.set(mill, hub);
  before.advance(0.314);
  assert(hub.children[0].rotation.z < 0);
  nights(g, 1);
  const full = publicView(g, life, mill);
  full.dock.userData.mills.set(mill, hub);
  const turn = hub.children[0].rotation.z;
  full.advance(0.55);
  assert.equal(hub.children[0].rotation.z, turn);
  assert.match(full.describe(mill), /今夜小麦仓满/);
  assert.equal(full.batch.userData.sites.find((t) => t.at === mill).amount, 0);
  const hidden = publicView(g, life, mill, new Set([mill, oven]));
  assert(!hidden.batch);
  assert(!life.getObjectByName("收割台").visible);
  A.release(life);
});

function sign(g, ration, menu) {
  const q = C.edictQuote(g, { ...O.policy(g.s), ration, menu, quay: 1 });
  assert(q?.changed && C.edictApply(g, q.ticket));
}
const marketCar = (life) => life.children.find((o) => o.userData.line?.k === 3);
test("nightly portions, the two cargo rigs and the street sign agree under half and mixed service", () => {
  const g = charter(),
    life = A.procession.newLife();
  const at = B.index(7, 1);
  let first;
  for (const [ration, menu, bread, fish] of [
    [0, 0, 0.5, 0],
    [1, 0, 1, 0],
    [2, 2, 1, 1],
    [2, 1, 0, 2],
  ]) {
    sign(g, ration, menu);
    const before = structuredClone(g.s);
    const view = publicView(g, life, at);
    const actor = marketCar(life),
      data = actor.userData;
    assert.equal(data.line.to, at);
    const q = view.work.by.get(at);
    assert.equal(data.delivery.cargo, (bread ? 2 : 0) | (fish ? 64 : 0));
    assert.equal(data.delivery.portion.bread, bread);
    assert.equal(data.delivery.portion.fish, fish);
    assert.equal(data.delivery.portion.total, bread + fish);
    if (ration === 0) first = actor;
    if (ration === 1) assert.equal(actor, first);
    else assert(view.describe(at).includes(q.plate.food + "/" + q.plate.need + " 份"));
    const clock = data.haul.cycle * (2.197 - (((data.worker.index + 3) * 0.347) % 1));
    data.study = true;
    data.walk(clock, { steady: true });
    const near = data.approach.root;
    assert(near.visible);
    for (const root of [data.haul.cart, near]) {
      const count = (type) => [0, 1, 2, 3, 4].filter((i) => root.getObjectByName(type + i)?.visible).length;
      assert.equal(count("烤饼"), bread * 2);
      assert.equal(count("鲜鱼"), fish * 2);
    }
    assert.deepEqual(g.s, before);
  }
  A.release(life);
});

test("the market wagon carries its own share, never the emergency granary's second course", () => {
  const g = new F.World(F.initial(0)),
    at = B.index(7, 1),
    store = B.index(9, 2);
  const plan = [
    ...B.avenue(8, 0, 8, 3),
    B.place(at, 1),
    B.place(B.index(9, 1), 3),
    B.place(B.index(7, 2), 2),
    B.place(store, 20),
    B.place(B.index(7, 3), 1),
  ];
  assert(C.develop(g, B.quote(g.s, plan)));
  assert(B.regulate(g, 1));
  sign(g, 2, 2);
  const L = B.larder;
  const change = (k, v, n = 0) => assert(L.sign(g, L.quote(g, store, k, v, n)));
  change("transfer", 0, 5);
  for (let i = 0; i < 3; i++) change("transfer", 1, 1);
  change("dest", 1);
  change("plan", 1);
  const life = A.procession.newLife();
  const view = publicView(g, life, at);
  const { line, delivery } = marketCar(life).userData;
  assert.equal(line.to, at);
  assert.equal(delivery.cargo, 2);
  assert.equal(delivery.portion.bread, 1);
  assert.equal(delivery.portion.fish, 0);
  const [trip] = view.work.by.get(store).granary.runs;
  assert.equal(trip.to, at);
  assert.equal(trip.kind, 6);
  assert.match(view.describe(at), /2\/2 份.*街市与常平仓.*面包 1.*鱼 1/);
  const ticket = walk.describe(
    { quay: { work: view.work } },
    { quay: line.from, dispatch: line, cargo: delivery.cargo },
  );
  assert.match(ticket[1], /面包 1 份/);
  assert.doesNotMatch(ticket[1], /鱼/);
  // Before the signed southern sharing rule, callers only supplied meal.
  const target = view.work.by.get(at);
  delete target.plate;
  target.meal = 6;
  life.userData.update(B.network(g.s.civic.south.tiles), view.work, at, null);
  assert.equal(marketCar(life).userData.delivery.cargo, 64);
  A.release(life);
});

test("a merchant cannot load a meal after both public food stores are exhausted", () => {
  const g = charter(),
    life = A.procession.newLife();
  priority(g, mill, 0);
  priority(g, oven, 0);
  nights(g, 5);
  assert(!g.s.civic.goods[1] && !g.s.civic.goods[6]);
  const at = B.index(7, 1);
  sign(g, 2, 0);
  const view = publicView(g, life, at);
  const car = marketCar(life);
  assert.equal(car.userData.delivery.cargo, 0);
  assert(!car.getObjectByName("配给篮"));
  assert.match(view.describe(at), /0\/2 份.*缺口粮/);
  A.release(life);
});

test("both tools stay held in articulated palms during a complete motion", () => {
  for (const at of [mill, oven]) {
    const life = A.procession.newLife(),
      view = publicView(charter(), life, at);
    const station = life.getObjectByName(at === oven ? "揉面台" : "收割台");
    const tools = at === oven ? ["擀面杖", "擀面杖"] : ["收割镰", "麦束"];
    const palm = new A.T.Vector3(),
      handle = new A.T.Vector3();
    let minY = Infinity,
      maxY = -Infinity;
    for (let j = 0; j < 34; j++) {
      view.advance(j * 0.097);
      station.updateWorldMatrix(true, true);
      for (let k = 0; k < 2; k++) {
        const hand = station.getObjectByName(k ? "right-bracer" : "left-bracer");
        const tool = station.getObjectByName(tools[k]);
        palm.set(0, -0.328, 0.012).applyMatrix4(hand.matrixWorld);
        handle.set(0, 0, at === oven ? (k ? -1 : 1) * 0.228 : 0).applyMatrix4(tool.matrixWorld);
        assert(palm.distanceTo(handle) < 0.011);
        minY = Math.min(minY, handle.y);
        maxY = Math.max(maxY, handle.y);
      }
    }
    assert(maxY - minY > (at === oven ? 0.016 : 0.18));
    A.release(life);
  }
});

test("signed changes reach the street within the same minute without rebuilding a single parcel", () => {
  const game = charter(),
    s = game.s;
  const visitor = {},
    view = {
      game,
      scene: new A.T.Scene(),
      landscape: new A.T.Group(),
      water: { reflection: { embankment: { value: 0 } } },
      sun: { target: new A.T.Group(), shadow: { camera: new A.T.OrthographicCamera(), normalBias: 0.01 } },
      gl: { shadowMap: {} },
      software: true,
    };
  walk.init(view, visitor);
  const d = visitor.quay,
    version = d.docks.userData.version;
  const before = d.work,
    previous = s.civic.edict,
    at = B.index(7, 1),
    tick = s.civic.tick;
  sign(game, 0, 1);
  assert.equal(s.civic.edict, previous);
  assert(!walk.refresh(view, visitor));
  assert.equal(s.civic.tick, tick);
  assert.notEqual(d.work, before);
  assert.equal(d.docks.userData.version, version);
  assert.equal(marketCar(d.life).userData.delivery.portion.fish, 0.5);
  assert.match(walk.describe(visitor, { quay: at }).join(" "), /0.5\/0.5 份.*鱼 0.5/);
  const after = d.work;
  for (let i = 0; i < 15; i++) assert(!walk.refresh(view, visitor));
  assert.equal(after, d.work);
  walk.stop(view, visitor);
  assert(!d.life.parent && !d.docks.parent);
});

test("the last three free slots can fill naturally and stop the oven without a change to staffing", () => {
  const g = charter(),
    life = A.procession.newLife();
  nights(g, 2);
  priority(g, B.index(9, 2), 0);
  nights(g, 8);
  const view = publicView(g, life, oven);
  assert.equal(g.s.civic.goods[1], C.roster(g.s).capacity);
  assert(view.work.by.get(oven).team > 0);
  assert(!view.smoke(oven));
  assert.match(view.describe(oven), /今夜面包仓满/);
  A.release(life);
});

test("all yield counts fit upright on the handcart, the ninth loaf bridges its two neighbours", () => {
  for (const kind of [0, 1]) {
    const sizes = kind ? [3, 6, 9] : Array.from({ length: 12 }, (_, i) => i + 1);
    for (const count of sizes) {
      const items = A.harvest.rack(kind, count);
      assert.equal(items.length, count);
      for (const [i, a] of items.entries()) {
        assert(Math.abs(a.x) + a.rx < 0.269);
        assert(Math.abs(a.z - 0.057) + a.rz < 0.362);
        if (!kind) {
          assert.equal(a.open, i === count - 1);
          assert.equal(a.y, i < 6 ? 0.438 : 0.764);
          if (!a.high) assert(a.y + 0.276 < 0.728);
        }
        let contacts = 0;
        for (const b of items.slice(0, i)) {
          if (!kind && a.high !== b.high) continue;
          const gap =
            ((a.x - b.x) / (a.rx + b.rx)) ** 2 +
            ((a.z - b.z) / (a.rz + b.rz)) ** 2 +
            (kind ? ((a.y - b.y) / (a.ry + b.ry)) ** 2 : 0);
          assert(gap > 0.9985, "intersecting cargo " + [kind, count, i, gap]);
          if (gap < 1.01) contacts++;
        }
        if (kind && i >= 6) assert.equal(contacts, 2);
      }
      for (const near of [false, true]) {
        const root = new A.T.Group();
        const fill = A.traffic.stow(root, { batch: kind, total: count }, near);
        const load = root.getObjectByName("南堤货物");
        assert(load);
        fill(1);
        const cage = new A.T.Box3().setFromObject(load, true);
        assert(cage.max.x < 0.323 && cage.min.x > -0.323);
        assert(cage.min.z > -0.359 && cage.max.z < 0.472);
        assert(cage.max.y > 0.72 && cage.max.y < 1.214);
        assert(cage.min.y > 0.441 && cage.min.y <= 0.446, JSON.stringify(cage));
        for (const mesh of load.children) {
          const geo = mesh.geometry;
          assert(geo.attributes.normal.array.every(Number.isFinite));
          assert(geo.index.array.every((i) => i < geo.attributes.position.count));
        }
        fill(0);
        assert(!load.visible);
        A.release(root);
      }
    }
  }
});

test("seasonal repacking preserves the scheduled run and an idle oven has no delivery payload", () => {
  const g = charter(),
    life = A.procession.newLife();
  nights(g, 9);
  const first = publicView(g, life, mill);
  const cart = (k) => life.children.find((p) => p.userData.line?.k === k);
  const wheat = cart(4);
  first.advance(0.123);
  assert.equal(wheat.userData.delivery.portion.total, 3);
  const transit = wheat.userData.transit;
  nights(g, 1);
  const second = publicView(g, life, mill);
  assert.equal(cart(4).userData.delivery.portion.total, 4);
  assert.equal(wheat.parent, null);
  assert.equal(cart(4).userData.transit, transit);
  assert(second.smoke(oven));
  nights(g, 14);
  publicView(g, life, oven);
  assert.equal(cart(5).userData.delivery.cargo, 0);
  assert(!cart(5).getObjectByName("南堤货物"));
  A.release(life);
});
