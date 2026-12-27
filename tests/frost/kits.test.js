"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  K = require("../../js/frost/kits");
const vault = require("../../js/frost/vault")(F, "test.kits", false);
function hero() {
  const s = F.initial(1);
  s.wins = [1, 1, 1];
  s.level = 6;
  s.points = 18;
  s.stock.fill(1998);
  const g = new F.World(s);
  s.bag.push(...s.equip.map((item, i) => ({ ...item, base: 14 + i })));
  return g;
}
function round(s) {
  const copy = vault.read(vault.pack(s), s.time);
  assert.deepEqual(copy, s);
  return copy;
}
test("a physical set can live in multiple plans with independent styles, without cloning stones or gear", () => {
  const g = hero(),
    s = g.s,
    blade = s.equip[0];
  assert(K.save(g, 0, "晨辉"));
  assert(A.refit(g, 0, 2, 6));
  assert(A.refit(g, 1, 2, 5));
  assert(g.dye(2));
  assert(g.equipSigil(1));
  assert(K.save(g, 1, "黑潮 II"));
  assert(g.forge(0));
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 0));
  assert.equal(blade.kit, 3);
  assert(g.equip(0));
  assert(g.equip(1));
  assert(K.transfer(g, false, [0, 1, 4]));
  assert.equal(s.kits.chest[0], blade);
  const order = new Set([...s.bag, ...s.equip, ...s.kits.chest]);
  const before = JSON.stringify(s),
    v = K.preview(g, 0);
  assert.equal(v.items, 2);
  assert.equal(v.looks, 2);
  assert.equal(v.parts[0].from, 2);
  assert.equal(JSON.stringify(s), before);
  assert(K.apply(g, 0));
  assert.equal(g.s.equip[0], blade);
  assert.deepEqual(g.attributes, v.stat);
  assert.equal(A.profile(blade).skin, 0);
  assert.equal(s.tide.style, 0);
  assert.equal(s.sigil, -1);
  assert(!K.apply(g, 0));
  assert(K.apply(g, 1));
  assert.equal(s.tide.style, 2);
  assert.equal(s.sigil, 1);
  assert.equal(A.profile(blade).skin, 2);
  assert.equal(A.profile(blade).dye, 6);
  assert.deepEqual(A.profile(blade).stones, [0]);
  assert.equal(s.arsenal.stones[0], 0);
  assert.equal(blade.plus, 1);
  assert.deepEqual(new Set([...s.bag, ...s.equip, ...s.kits.chest]), order);
  assert.equal([...s.bag, ...s.equip, ...s.kits.chest].filter((o) => o === blade).length, 1);
  const resumed = new F.World(round(s));
  assert(K.apply(resumed, 0));
  assert.deepEqual(resumed.attributes, v.stat);
});
test("a complete book prices changes fairly, keeps newly earned points and can also recall gear only", () => {
  const g = hero(),
    s = g.s;
  for (let i = 0; i < 11; i++) assert(D.advance(g, 0));
  assert(D.select(g, 0, 2));
  assert(A.train(g, 0));
  assert(K.save(g, 1, "剑舞"));
  assert(D.reset(g));
  assert(A.respec(g));
  assert.equal(K.preview(g, 1).cost, 0);
  assert(g.equip(0));
  assert(D.advance(g, 2));
  assert(A.train(g, 2));
  s.level++;
  s.points++;
  assert(K.save(g, 2, "坠星"));
  const quote = K.preview(g, 1);
  assert.equal(quote.cost, 80);
  s.stock[4] = 79;
  const raw = JSON.stringify(s);
  assert(!K.apply(g, 1));
  assert.equal(JSON.stringify(s), raw);
  assert(K.apply(g, 1, false));
  assert.equal(s.stock[4], 79);
  assert.deepEqual(s.talents, [0, 0, 1, 0]);
  assert.deepEqual(s.arsenal.points, [0, 0, 1, 0]);
  s.stock[4] = 80;
  assert(K.apply(g, 1));
  assert.equal(s.stock[4], 0);
  assert.equal(s.points, 8);
  assert.equal(A.free(s), 11);
  assert.deepEqual(s.talents, [8, 0, 0, 0]);
  assert.deepEqual(s.discipline.master, [3, 0, 0, 0]);
  assert.deepEqual(s.discipline.path, [2, 0, 0, 0]);
  assert.deepEqual(g.attributes, quote.stat);
  assert.equal(quote.free, s.points);
  round(s);
});
test("reserved items survive explicit, batch and overflow salvage until the last reference is released", () => {
  const g = hero(),
    s = g.s,
    item = s.equip[1];
  assert(K.save(g, 0, "雾海"));
  assert(K.save(g, 1, "林泉"));
  assert(g.equip(1));
  assert(!g.salvage(1));
  for (let i = s.bag.length; i < 36; i++) s.bag.push(A.blank(1));
  g.summary = { gear: 0 };
  g.collect({ gear: { ...A.blank(1), tier: 3, base: 40 } });
  assert(s.bag.includes(item));
  assert(g.salvage(-1));
  assert.equal(s.bag.length, 2);
  assert.equal(s.bag[0], item);
  assert(K.remove(g, 0));
  assert(!g.salvage(0));
  assert(K.rename(g, 1, "守望"));
  assert.equal(item.kit, 2);
  assert(K.save(g, 1, "换装"));
  assert(!("kit" in item));
  assert(g.salvage(0));
  assert(K.apply(g, 1) === false);
  round(s);
});
test("town storage respects capacity, atomic moves, original indices and search terms", () => {
  const g = hero(),
    s = g.s,
    stash = s.kits.chest;
  const first = s.bag[1],
    second = s.bag[3];
  assert(!K.transfer(g, false, [1, 1]));
  assert(!K.transfer(g, false, [1, -1]));
  assert(K.transfer(g, false, [3, 1]));
  assert.deepEqual(stash, [second, first]);
  assert(g.lockItem(0, true));
  assert.deepEqual(K.find(stash, -1, "锁定", 3), [0]);
  assert.deepEqual(K.find(stash, 1, "", 0), [1]);
  assert(g.equip(1, true));
  assert.equal(s.equip[1], first);
  assert(A.craft(g, 3, 1));
  const crafted = s.bag.at(-1);
  const name = A.table[crafted.imprint.mods[0].id].name;
  assert.deepEqual(K.find(s.bag, 3, A.sets[1].name + " " + name, 2), [s.bag.length - 1]);
  assert.deepEqual(K.find(stash, -1, "<不匹配>", 1), []);
  while (stash.length < 71) stash.push(A.blank(2));
  const bag = s.bag.slice();
  assert(!K.transfer(g, false, [1, 2]));
  assert.deepEqual(s.bag, bag);
  assert(K.transfer(g, false, [1]));
  assert.equal(stash.length, 72);
  while (s.bag.length < 36) s.bag.push(A.blank(1));
  assert(!K.transfer(g, true, [0]));
  round(s);
  assert(g.enter(0));
  assert(!K.save(g, 1, "远航"));
  assert(!g.equip(0, true));
  assert(!g.lockItem(0, true));
  assert(!K.transfer(g, false, [1]));
  assert(!K.transfer(g, true, [0]));
});

test("plan validation rejects missing or duplicate holdings, foreign branches and unsafe names", () => {
  const g = hero(),
    s = g.s;
  const legacy = JSON.parse(JSON.stringify(s));
  delete legacy.kits;
  assert.deepEqual(F.load(JSON.stringify(legacy), 1).kits, K.initial());
  for (const name of ["", " ", "\t", "\n", "<img>", "A".repeat(13), null, "'"]) {
    assert(!K.save(g, 0, name));
  }
  assert(K.save(g, 0, "曳光 1"));
  for (const bug of [
    (x) => delete x.equip[1].kit,
    (x) => (x.bag[3].kit = 1),
    (x) => (x.equip[0].kit = 4),
    (x) => (x.equip[0].kit = 0),
    (x) => x.kits.plans.pop(),
    (x) => x.kits.chest.push(null),
    (x) => (x.kits.chest = Array(73).fill(A.blank(1))),
    (x) => x.kits.version++,
    (_, p) => (p.name = "<b>"),
    (_, p) => (p.looks[1][0] = 3),
    (_, p) => (p.looks[1][1] = 8),
    (_, p) => (p.looks[0] = null),
    (_, p) => (p.training[0] = 11),
    (_, p) => (p.discipline.path[1] = 1),
    (_, p) => p.talents.fill(7),
    (_, p) => (p.sigil = 3),
    (_, p) => (p.style = 7),
    (_, p) => (p.discipline.master[0] = 2),
  ]) {
    const broken = round(s);
    bug(broken, broken.kits.plans[0]);
    assert.throws(() => F.load(JSON.stringify(broken), 1), /存档格式/);
  }
  assert(g.enter(1));
  assert(!K.remove(g, 0));
  assert(!K.rename(g, 0, "战斗"));
  assert(!K.apply(g, 0));
});
test("swapping plans across both full containers never changes the holdings", () => {
  const g = hero(),
    s = g.s;
  while (s.bag.length < 36) s.bag.push(A.blank(s.bag.length % 12));
  while (s.kits.chest.length < K.capacity) s.kits.chest.push(A.blank(s.kits.chest.length % 12));
  const gather = () => [...s.equip, ...s.bag, ...s.kits.chest];
  const holdings = new Set(gather());
  for (let i = 0; i < 3; i++) {
    assert(K.save(g, i, "方案 " + i));
    if (i < 2) for (let j = 0; j < 12; j++) g.equip(j, !!(i % 2));
  }
  for (let i = 0; i < 300; i++) {
    if (i % 7 === 4) g.equip(i % 36, !!(i % 2));
    assert(K.apply(g, i % 3));
    assert(s.equip.every((item, index) => K.member(item, i % 3) && item.slot === index));
    assert.equal(s.bag.length, 36);
    assert.equal(s.kits.chest.length, 72);
    assert(gather().every((item) => holdings.has(item)));
    assert.equal(new Set(gather()).size, holdings.size);
  }
  round(s);
});

test("all 560 inventory portraits reference their own slot, shape and finish inside the baked sheet", () => {
  const fs = require("node:fs"),
    path = require("node:path");
  const image = fs.readFileSync(path.join(__dirname, "../../assets/frost/fittings.png"));
  const { rows, columns } = A.portraits;
  assert.equal(image.readUInt32BE(16), columns * 96);
  assert.equal(image.readUInt32BE(20), rows * 96);
  const cells = new Set();
  const visit = (n) => {
    assert(Number.isInteger(n) && n >= 0 && n < rows * columns);
    assert(!cells.has(n));
    cells.add(n);
  };
  for (let slot = 0; slot < A.slots.length; slot++)
    for (let skin = 0; skin < A.names[slot].length; skin++) {
      const item = A.blank(slot);
      item.imprint = { ...A.profile(item), skin };
      for (item.tier = 0; item.tier <= 3; item.tier++) visit(A.portrait(item));
      item.tier = 2;
      for (let style = 0; style < 3; style++) visit(A.portrait(item, { style, crest: 1 }));
      for (let dye = 1; dye < A.dyes.length; dye++) {
        item.imprint.dye = dye;
        visit(A.portrait(item));
        assert.equal(A.portrait(item, { style: 2, crest: 3 }), A.portrait(item));
      }
    }
  assert.equal(cells.size, 560);
  assert.equal(cells.size, rows * columns);
});

test("independent metal and weave selections round-trip on twelve live parts without affecting combat stats", () => {
  const g = hero(),
    s = g.s;
  const before = g.attributes;
  const roster = s.equip.slice();
  assert(K.save(g, 0, "原装"));
  for (let i = 0; i < 12; i++) {
    const id = 1 + (i % 4);
    assert(A.refit(g, i, 0, 0, id));
    assert.equal(A.profile(s.equip[i]).polish, id);
    assert(!A.refit(g, i, 0, 0, id));
    assert(!A.refit(g, i, 0, 0, 5));
  }
  assert.deepEqual(g.attributes, before);
  assert(K.save(g, 1, "百炼"));
  assert.deepEqual(K.find(s.equip, -1, "缎面 披风", 0), [8]);
  assert.deepEqual(K.find(s.equip, -1, "镜磨", 0), [0, 4]);
  assert.deepEqual(K.find(s.equip, -1, "锤纹", 0), [1, 5, 9]);
  assert.equal(K.preview(g, 0).looks, 12);
  assert(K.apply(g, 0));
  assert(s.equip.every((o) => !A.profile(o).polish));
  assert(K.apply(g, 1));
  assert(s.equip.every((o, i) => o === roster[i] && A.profile(o).polish === 1 + (i % 4)));
  assert(A.refit(g, 1, 1, 2));
  assert.equal(A.profile(s.equip[1]).polish, 2);
  assert(K.apply(g, 1));
  const old = round(s);
  delete old.kits.plans[1].polish;
  delete old.equip[3].imprint.polish;
  const legacy = round(old);
  assert.equal(A.profile(legacy.equip[3]).polish, 0);
  assert.equal(A.profile(legacy.equip[4]).polish, 1);
  for (const n of [null, -1, 1.252, 5, "2", {}, []]) {
    const data = structuredClone(s);
    data.kits.plans[0].polish[8] = n;
    assert.throws(() => F.load(JSON.stringify(data), 1));
    const gear = structuredClone(s);
    gear.equip[3].imprint.polish = n;
    assert.throws(() => F.load(JSON.stringify(gear), 1));
  }
});

function frames(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 100); i++) g.step(0.01);
}
test("only a carried weapon and shield move on the handover frame, preserving rolls, resources and cooldowns", () => {
  const g = hero(),
    s = g.s;
  assert(A.refit(g, 0, 4, 4, 1));
  assert(A.refit(g, 9, 2, 6, 2));
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 0));
  assert(K.save(g, 0, "星杖"));
  const weapon = s.equip[0],
    shield = s.equip[9];
  for (const i of [0, 1, 8, 9]) assert(g.equip(i));
  assert(A.refit(g, 0, 6, 2, 3));
  assert(A.refit(g, 9, 1, 3, 2));
  assert(K.save(g, 1, "双刃"));
  const blade = s.equip[0];
  const others = s.equip.filter((q) => q.slot !== 0 && q.slot !== 9);
  const inventory = new Set([...s.equip, ...s.bag]);
  assert(!K.draw(g, 0));
  assert(D.practice(g, 0, 1));
  const events = [];
  g.emit = (kind, p) => events.push({ kind, p });
  g.h.hp = 39;
  g.h.mp = 43;
  g.h.cd[1] = 3.712;
  const stats = g.attributes;
  const valor = g.art.valor,
    pots = g.h.pots;
  const record = () =>
    JSON.stringify([
      s.stock,
      s.tide,
      s.kits.plans,
      s.arsenal,
      s.talents,
      s.discipline,
      s.bastion,
      s.heritage,
    ]);
  const saved = record();
  assert(!K.draw(g, 1));
  assert(!K.draw(g, 2));
  assert(!K.draw(g, -1));
  assert(K.draw(g, 0));
  assert(!K.draw(g, 0));
  assert(!D.wind(g));
  g.use(0);
  assert(!g.art.cut);
  frames(g, 0.18);
  assert.equal(g.attributes, stats);
  assert.equal(s.equip[0], blade);
  s.bag.reverse();
  const at = s.bag.indexOf(weapon);
  round(s);
  frames(g, 0.03);
  assert(g.art.change.taken);
  assert.equal(D.weapon(s), 4);
  assert.equal(s.equip[0], weapon);
  assert.equal(s.equip[9], shield);
  assert.equal(s.bag[at], blade);
  assert.deepEqual(A.profile(weapon).stones, [0]);
  assert.deepEqual(g.attributes, g.assess(s.equip));
  assert.notEqual(g.attributes, stats);
  assert.equal(g.h.hp, 39);
  assert.equal(g.h.pots, pots);
  assert.equal(g.art.valor, valor);
  assert(g.h.mp < 47 && g.h.mp >= 43);
  assert(g.h.cd[1] > 3.48);
  for (const piece of others) assert.equal(s.equip[piece.slot], piece);
  assert.deepEqual(new Set([...s.equip, ...s.bag]), inventory);
  assert.equal(record(), saved);
  round(s);
  frames(g, 0.34);
  assert(!g.art.change);
  assert(!K.draw(g, 1));
  frames(g, 0.88);
  assert(K.draw(g, 1));
  frames(g, 0.46);
  assert.equal(s.equip[0], blade);
  assert.equal(g.tally.draws, 2);
  assert.equal(events.filter((q) => q.kind === "sheathe").length, 2);
  assert.deepEqual(
    events.filter((q) => q.kind === "drawArms").map((q) => q.p.id),
    [4, 6],
  );
  assert.deepEqual(new Set([...s.equip, ...s.bag]), inventory);
  assert.equal(record(), saved);
  round(s);
});
test("stored hands stay at the harbour while unrelated stored pieces never block a carried pair", () => {
  const g = hero(),
    s = g.s;
  const item = s.equip[9];
  assert(K.save(g, 0, "远航"));
  assert(g.equip(9));
  assert(g.equip(1));
  assert(K.transfer(g, false, [9, 1]));
  assert(K.hands(s, 0).locked);
  assert(D.practice(g, 0, 1));
  assert(!K.draw(g, 0));
  assert(s.kits.chest.includes(item));
  g.home();
  assert(K.transfer(g, true, [s.kits.chest.indexOf(item)]));
  assert(!K.hands(s, 0).locked);
  assert(D.practice(g, 0, 1));
  assert(K.draw(g, 0));
  frames(g, 0.31);
  assert.equal(s.equip[9], item);
  assert.equal(s.kits.chest.length, 1);
  assert.equal(s.kits.chest[0].slot, 1);
  round(s);
});

function paired(id = 3) {
  const g = hero(),
    s = g.s;
  assert(K.save(g, 0, "剑盾"));
  assert(A.refit(g, 0, id, 2, 1));
  assert(A.refit(g, 9, 1, 4, 2));
  assert(K.save(g, 1, "弓手"));
  assert(D.practice(g, 0, 0));
  g.intro = 0;
  return g;
}
test("the outgoing bow owns its flight while a buffered draw blocks repeat fire", () => {
  const g = paired(),
    s = g.s,
    e = g.enemies[0];
  const events = [];
  g.emit = (kind, p) => events.push([kind, p.source]);
  g.h.x = e.x = 0;
  e.z = g.h.z - 8.57;
  g.use(0, e);
  assert(g.art.volley.draw);
  assert(K.draw(g, 0));
  assert.equal(g.art.change.ready, false);
  let flight = 0;
  for (let j = 0; j < 160; j++) {
    g.use(0, e);
    frames(g, 0.01);
    if (g.art.volley.flying.length) {
      flight++;
      assert.equal(D.weapon(s), 3);
      assert(g.art.change && !g.art.change.ready);
    }
    if (g.art.change?.taken) break;
  }
  assert(flight > 19);
  const hit = events.findIndex((q) => q[0] === "contact" && q[1] === "arrow");
  assert(hit >= 0 && hit < events.findIndex((q) => q[0] === "sheathe"), JSON.stringify(events));
  assert.equal(g.tally.draws, 1);
  assert.equal(g.tally.hits, 1);
  assert.equal(D.weapon(s), 0);
  assert.equal(A.profile(s.equip[9]).skin, 0);
  frames(g, 0.56);
  assert.equal(g.tally.hits, 1);
  round(s);
});
test("emergency actions interrupt the draw without cloning or rewinding an already equipped item", () => {
  for (const early of [true, false])
    for (const action of ["dash", "guard", "bag", "home"]) {
      const g = paired(),
        s = g.s,
        weapon = s.equip[0];
      assert(K.draw(g, 0));
      frames(g, early ? 0.16 : 0.23);
      if (action === "guard") assert(D.guard(g));
      if (action === "dash") g.use(4);
      if (action === "bag") assert(g.equip(1));
      if (action === "home") g.home();
      assert(!g.art.change);
      frames(g, 0.69);
      assert.equal(D.weapon(s), early ? 3 : 0);
      assert.equal(s.equip[0], weapon);
      assert.equal(s.bag.filter((x) => x === weapon).length, 0);
      if (action !== "home") assert.equal(g.tally.draws, early ? 0 : 1);
      round(s);
    }
});
test("a long-lived field holds a queued swap and settles before the drawn weapon is live", () => {
  const g = paired(4),
    a = g.art;
  a.follow.push({ x: 9, z: 9, r: 0.15, power: 7, kind: "returnCut", delay: 0.82 });
  assert(K.draw(g, 0));
  frames(g, 0.7);
  assert(!a.change.ready);
  frames(g, 0.16);
  assert(a.change.ready);
  frames(g, 0.31);
  assert.equal(D.weapon(g.s), 0);
  frames(g, 1.44);
  a.follow.push({ x: 9, z: 9, r: 0.14, power: 1, kind: "afterburn", delay: 3.46 });
  assert(K.draw(g, 1));
  frames(g, 2.51);
  assert(!a.change);
  assert.equal(g.tally.draws, 1);
  frames(g, 1.25);
  assert.equal(D.weapon(g.s), 0);
  assert(K.draw(g, 1));
  g.result = { win: false };
  K.drawStep(g, 0.38);
  assert(!g.art.change);
  assert.equal(D.weapon(g.s), 0);
});

const G = require("../../js/frost/gadgets"),
  road = require("../../js/frost/postroad");
function deliver(g, id) {
  if (id && !g.s.road.wins[id - 1]) deliver(g, id - 1);
  assert(road.available(g.s, id));
  const j = road.permit(g, id, 1);
  j.stage = 5;
  j.choices = [0, 0];
  g.s.road.journey = road.clone(j);
  g.caravan = { time: 94, cart: { hp: 240, max: 300 }, j, cleared: true };
  assert(road.deliver(g));
  g.caravan = null;
  assert(G.carry(g, id));
}

test("one suit remembers distinct instruments and settings, never their ranks or the price of an upgrade", () => {
  const g = hero(),
    s = g.s,
    gear = s.equip.slice(),
    stock = s.stock.slice();
  const upgrade = (id, level) => {
    assert(G.upgrade(g, id, level));
    G.cost(id, level).forEach((v, i) => (stock[i] -= v));
    assert.deepEqual(s.stock, stock);
  };
  deliver(g, 0);
  assert(K.save(g, 0, "拦路"));
  upgrade(0, 1);
  assert(G.tune(g, 0, 1));
  assert(K.save(g, 1, "破盾"));
  upgrade(0, 2);
  deliver(g, 1);
  upgrade(1, 1);
  assert(G.tune(g, 1, 1));
  assert(K.save(g, 2, "守车"));
  deliver(g, 2);
  upgrade(2, 1);
  assert(G.tune(g, 2, 1));
  assert.deepEqual(
    s.kits.plans.map((p) => p.gadget),
    [
      [0, 0],
      [0, 1],
      [1, 1],
    ],
  );
  assert(gear.every((piece) => piece.kit === 7));
  const original = JSON.stringify(s);
  const v = K.preview(g, 0);
  assert.equal(v.items, 0);
  assert.equal(v.looks, 0);
  assert(v.differs && v.swap);
  assert.deepEqual(v.carrier, G.recipe(0, 3, 0));
  assert.equal(v.cost, 0);
  assert.equal(K.preview(g, 0, false).carrier, undefined);
  assert(!K.apply(g, 0, false));
  // The public preview is not an authority for either level or payment.
  v.carrier.level = 0;
  v.carrier.style = 1;
  assert.equal(JSON.stringify(s), original);
  for (const i of [0, 1, 0, 2, 1, 2]) {
    const mask = s.gadgets.style.slice();
    const [id, style] = s.kits.plans[i].gadget;
    mask[id] = style;
    const expected = K.preview(g, i).carrier;
    assert(K.apply(g, i));
    assert(!K.apply(g, i));
    assert.deepEqual(G.equipped(s), expected);
    assert.deepEqual(s.gadgets.style, mask);
    assert.deepEqual(s.gadgets.level, [3, 2, 2]);
    assert.deepEqual(s.stock, stock);
    assert(gear.every((piece, slot) => piece === s.equip[slot]));
  }
  const reload = new F.World(round(s));
  assert(K.apply(reload, 0));
  assert(reload.enter(0));
  assert.deepEqual(reload.gadget.p, G.recipe(0, 3, 0));
  assert.equal(reload.gadget.uses, 0);
});

test("unrecorded instruments survive a legacy switch, explicit empty hooks remove only the carried item", () => {
  const g = hero(),
    s = g.s;
  assert(K.save(g, 0, "旧页"));
  assert(!Object.hasOwn(s.kits.plans[0], "gadget"));
  deliver(g, 2);
  assert(G.upgrade(g, 2, 1));
  assert(G.tune(g, 2, 1));
  assert(G.carry(g, -1));
  assert(K.save(g, 1, "轻装"));
  assert(G.carry(g, 2));
  assert(K.save(g, 2, "折锋"));
  assert(g.equip(0));
  const saved = new F.World(round(s));
  const before = structuredClone(saved.s.gadgets);
  assert.equal(K.preview(saved, 0).carrier, undefined);
  assert(K.apply(saved, 0));
  assert.deepEqual(saved.s.gadgets, before);
  assert.equal(K.preview(saved, 1).carrier, null);
  assert(!K.apply(saved, 1, false));
  assert(K.apply(saved, 1));
  assert.deepEqual(saved.s.gadgets, { ...before, active: -1 });
  assert(K.apply(saved, 2));
  assert.deepEqual(saved.s.gadgets, before);
  assert(K.save(saved, 1, "改记折锋"));
  assert.deepEqual(saved.s.kits.plans[1].gadget, [2, 1]);
  assert(K.remove(saved, 1));
  assert.deepEqual(saved.s.gadgets, before);
  round(saved.s);
});

test("tampered pages cannot grant an undelivered instrument, skip its second rank or smuggle extra state", () => {
  const g = hero(),
    s = g.s;
  deliver(g, 0);
  assert(K.save(g, 0, "棘索"));
  deliver(g, 1);
  assert(G.upgrade(g, 1, 1));
  round(s);
  for (const bad of [
    null,
    0,
    "01",
    {},
    [],
    [0],
    [0, 0, 999],
    [-1, 1],
    [-2, 0],
    [2, 0],
    [0, 1],
    [0, false],
    [0, null],
    [0, "0"],
    [0, -1],
    [2, 2],
    [0.1, 0],
    ["2", 0],
    [3, 0],
    [{ toString: 0 }, 1],
  ]) {
    const imported = structuredClone(s);
    imported.kits.plans[0].gadget = bad;
    assert.throws(() => F.load(JSON.stringify(imported), s.time), JSON.stringify(bad));
  }
  const before = structuredClone(s);
  const preview = K.preview(g, 0);
  preview.p.gadget[1] = 1;
  assert(!K.preview(g, 0));
  assert(!K.apply(g, 0));
  preview.p.gadget[1] = 0;
  assert.deepEqual(s, before);
});

test("fees settle before switching a mechanism, and a field swap cannot cancel or refresh an active ward", () => {
  const g = hero(),
    s = g.s;
  deliver(g, 2);
  assert(K.save(g, 0, "月梭"));
  deliver(g, 1);
  assert(G.upgrade(g, 1, 1));
  assert(G.tune(g, 1, 1));
  assert(A.train(g, 3));
  assert(g.equip(0));
  assert(K.save(g, 1, "壁垒"));
  s.stock[4] = A.respecFee - 1;
  const before = structuredClone(s);
  assert(!K.apply(g, 0));
  assert.deepEqual(s, before);
  assert(K.apply(g, 0, false));
  assert.deepEqual(s.gadgets, before.gadgets);
  assert.deepEqual(s.stock, before.stock);
  s.stock[4]++;
  assert(K.apply(g, 0));
  assert.equal(s.stock[4], 0);
  assert.equal(s.gadgets.active, 2);
  assert(K.apply(g, 1));
  assert(g.enter(0));
  assert(G.use(g));
  assert.equal(G.cover(g), 52);
  const live = g.gadget,
    action = live.action,
    ready = live.ready;
  assert(!K.apply(g, 0));
  assert(!K.save(g, 0, "战中覆盖"));
  assert(K.draw(g, 0));
  frames(g, 0.52);
  assert.equal(g.gadget, live);
  assert.equal(live.action, action);
  assert.equal(live.ready, ready);
  assert.equal(live.uses, 1);
  assert(K.hands(s, 0).keepGadget);
  assert(!K.hands(s, 1).keepGadget);
  assert.equal(G.cover(g), 52);
  assert.deepEqual(s.gadgets, before.gadgets);
  assert(K.hands(s, 0).worn);
  assert.equal(new F.World(round(s)).gadget, null);
});
