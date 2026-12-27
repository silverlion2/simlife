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
test("opening the bag during a real shot cannot give the arrow a hammer's damage or armour rolls", () => {
  const s = F.initial(0);
  const g = new F.World(s, () => {}, () => 0.87);
  const hammer = A.styled(s.equip[0], 2, 0);
  s.bag.push(hammer, { ...A.blank(1), base: 12 }, A.blank(3));
  assert(A.refit(g, 0, 3, 1));
  assert(K.save(g, 0, "长弓"));
  round(s);
  assert(g.enter(0));
  const bow = s.equip[0];
  const enemy = g.enemies[0];
  const hp = enemy.hp;
  const stat = g.attributes;
  g.use(0);
  assert(g.art.volley.draw);
  assert(!g.equip(0));
  frames(g, 0.11);
  assert.equal(g.art.volley.flying.length, 1);
  assert.equal(enemy.hp, hp);
  const before = structuredClone(s);
  for (const at of [0, 1]) {
    assert.match(K.wearBlock(g, s.bag[at].slot), /Esc.*攻击结算/);
    assert(!g.equip(at));
  }
  assert(!A.refit(g, 0, 2, 0));
  assert(!K.tryGrip(g, 0));
  assert(!K.apply(g, 0));
  assert.deepEqual(s, before);
  assert.strictEqual(g.attributes, stat);
  assert.strictEqual(s.equip[0], bow);
  assert.strictEqual(s.bag[0], hammer);
  // Browsing, locking and clearing unrelated items remain available.
  assert.deepEqual(K.find(s.bag, 0, "", 0), [0]);
  assert(g.lockItem(1));
  assert(g.salvage(2));
  frames(g, 0.41);
  assert.equal(hp - enemy.hp, 22);
  assert.equal(g.tally.dealt[0], 22);
  assert.equal(K.wearBlock(g, 0), "");
  assert(g.combo > 0);
  assert(g.equip(0));
  assert.equal(g.combo, 0);
  assert.strictEqual(s.equip[0], hammer);
  assert.strictEqual(s.bag[0], bow);
  round(s);
});
test("a paused bag observes the same attack windows as drawing a saved pair", () => {
  const g = paired();
  const a = g.art;
  const gates = [
    [a, "cut", {}],
    [a, "assault", {}],
    [a, "released", 0.1],
    [a.casting, "pending", [{}]],
    [a.casting, "echo", {}],
    [a.volley, "wells", [{}]],
    [a, "follow", [{}]],
    [g.h, "swing", 0.2],
    [g, "gadget", { p: { id: 2 }, action: { retired: -1 } }],
  ];
  for (const [owner, key, value] of gates) {
    const prior = owner[key];
    owner[key] = value;
    assert(K.draw(g, 0), key);
    const queue = a.change;
    assert(!queue.ready, key);
    assert(!g.equip(9), key);
    assert(!g.equip(1), key);
    assert.strictEqual(a.change, queue, key);
    owner[key] = prior;
    D.cancelChange(g);
    assert.equal(K.wearBlock(g, 9), "", key);
  }
  for (const [owner, key] of [
    [g.h, "dash"],
    [g, "evading"],
    [g.h, "stun"],
    [a, "held"],
    [a, "guard"],
    [a, "recoil"],
  ]) {
    const prior = owner[key];
    owner[key] = 1;
    assert(!K.draw(g, 0), key);
    assert.match(K.wearBlock(g, 0), /Esc.*动作结束/);
    assert(!g.equip(0), key);
    owner[key] = prior;
  }
  assert(g.equip(1));
  g.home();
  assert(g.equip(9));
});
test("walking targets keep their bow while the bag still accepts non-weapon changes", () => {
  const g = hero();
  assert(A.refit(g, 0, 3, 1));
  assert(D.shoot(g, 0));
  assert.match(K.wearBlock(g, 0), /走靶.*离场/);
  assert(!g.equip(0));
  assert(g.equip(1));
  assert.equal(D.weapon(g.s), 3);
  g.home();
  assert(g.equip(0));
  assert.equal(D.weapon(g.s), 0);
});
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
  const draw = g.art.change;
  assert(!g.equip(1));
  assert.strictEqual(g.art.change, draw);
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

const fixtures = require("./fittings-fixture");
const fitting = require("../../js/frost/fittings");
const objects = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
function rowFor(g, page, target) {
  const board = K.alternatives(g, page, target.slot);
  assert(board && K.available(g, board));
  const row = board.rows.find((r) => r.entry.piece === target);
  assert(row);
  const ticket = K.difference(g, board, row);
  assert(ticket);
  return ticket;
}

test("a first clear can edit a dormant sword plan from worn twin blades without paying for a reset", () => {
  const journey = require("./homecoming"),
    W = require("../../js/frost/writ");
  const g = journey.run(3),
    s = g.s;
  assert(W.confirm(g, W.open(g)));
  assert.equal(K.alternatives(g, 0, 0), null);
  assert(K.save(g, 0, "初雪"));
  assert.deepEqual(K.alternatives(g, 0, 0).rows, []);
  assert(g.enter(0));
  assert.equal(K.alternatives(g, 0, 0), null);
  assert.equal(journey.duel(g, true), "victory");
  g.home();
  const where = s.bag.findIndex((p) => p.slot === 0 && A.profile(p).skin === 6);
  assert(g.equip(where));
  assert(A.train(g, 2));
  assert(g.learn(1));
  assert(K.save(g, 1, "暮林"));
  const old = structuredClone(s),
    target = s.equip[0],
    original = s.bag[where];
  const order = objects(s),
    ticket = rowFor(g, 0, target);
  assert.deepEqual(s, old);
  assert.equal(ticket.row.entry.from, 0);
  assert.equal(ticket.before.cost, A.respecFee + D.respecFee);
  assert.equal(ticket.after.cost, ticket.before.cost);
  assert.equal(A.profile(ticket.after.equip[0]).skin, 0);
  assert.equal(A.profile(target).skin, 6);
  assert(ticket.row.scores[0] > ticket.list.scores[0]);
  const receipt = K.replace(g, ticket);
  assert(K.reversible(g, receipt));
  assert.equal(original.kit, undefined);
  assert.equal(target.kit, 3);
  assert.deepEqual(s.stock, old.stock);
  assert.deepEqual(s.talents, old.talents);
  assert.deepEqual(s.arsenal.points, old.arsenal.points);
  assert.deepEqual(s.kits.plans, old.kits.plans);
  assert.equal(A.profile(target).skin, 6);
  assert.deepEqual(K.preview(g, 0).stat, ticket.after.stat);
  assert(objects(s).every((p, i) => p === order[i]));
  round(s);
  assert.equal(K.replace(g, ticket), null);
  assert(K.undo(g, receipt));
  assert(!K.undo(g, receipt));
  assert.deepEqual(s, old);
  assert.equal(K.replace(g, ticket), null);
  assert(K.replace(g, rowFor(g, 0, target)));
  assert(K.apply(g, 0));
  assert.equal(s.stock[4], old.stock[4] - ticket.before.cost);
  assert.deepEqual(g.attributes, ticket.after.stat);
  assert.equal(A.profile(s.equip[0]).skin, 0);
  round(s);
});

test("each plan compares one physical item in its own weapon form, stance, attributes and lattice", () => {
  const g = hero(),
    s = g.s;
  const current = fixtures.piece(0, 1, 5),
    candidate = fixtures.piece(0, 2, 12);
  current.soul = 2;
  s.equip[0] = current;
  s.equip[1] = fixtures.piece(1, 1);
  s.equip[2] = fixtures.piece(2, 2);
  s.heritage.active[0] = 0;
  s.bag[0] = candidate;
  assert(K.save(g, 0, "重刺"));
  for (let i = 0; i < 8; i++) assert(D.advance(g, 0));
  assert(D.select(g, 0, 2));
  assert(A.train(g, 1));
  assert(A.refit(g, 0, 0, 4, 3));
  assert(K.save(g, 1, "引锋"));
  s.heritage.active[0] = -1;
  assert(A.refit(g, 0, 1, 4, 2));
  assert(K.save(g, 2, "壁垒"));
  assert(g.equip(1));
  assert(K.transfer(g, false, [0]));
  for (const page of [0, 1, 2]) {
    const saved = structuredClone(s);
    const ticket = rowFor(g, page, candidate);
    const { before, after, row, list } = ticket;
    assert.equal(row.entry.from, 2);
    assert.equal(A.profile(after.equip[0]).skin, s.kits.plans[page].looks[0][0]);
    assert.equal(A.profile(after.equip[0]).polish, s.kits.plans[page].polish[0]);
    assert(after.equip.every((_, i) => i === 0 || before.parts[i].piece === after.parts[i].piece));
    assert.equal(before.stat.counts[1], 2);
    assert.equal(after.stat.counts[1], 1);
    assert.equal(before.stat.counts[2], 1);
    assert.equal(after.stat.counts[2], 2);
    assert(ticket.effects.some((e) => e.text.includes(A.sets[1].name) && !e.positive));
    assert(ticket.effects.some((e) => e.text.includes(A.sets[2].name) && e.positive));
    assert.equal(
      ticket.effects.some((e) => e.text.includes("回猎") && e.text.includes("休眠")),
      page !== 2,
    );
    for (const [v, score] of [
      [before, list.scores],
      [after, row.scores],
    ]) {
      const initial = fitting.opening(v, v.stat, 0);
      assert.deepEqual(score, [
        A.estimate(v.stat, D.preview(v)).dps,
        Math.max(initial.frost.total, initial.fire.total),
        fitting.scenario(v, 0, 1).metrics(v.stat)[2],
      ]);
    }
    assert.deepEqual(s, saved);
    const receipt = K.replace(g, ticket);
    assert(K.hands(s, page).locked);
    assert.deepEqual(K.preview(g, page).stat, after.stat);
    const other = new F.World(round(s));
    assert(!K.undo(other, receipt));
    assert(K.apply(other, page));
    assert.deepEqual(other.attributes, after.stat);
    assert.equal(A.estimate(other.attributes, D.preview(other.s)).dps, row.scores[0]);
    assert(K.undo(g, receipt));
    assert.deepEqual(s, saved);
    assert(!K.hands(s, page).locked);
  }
});

test("a full bag and vault can rebind even the last alternative, without moving or unlocking either item", () => {
  const s = fixtures.locker(2),
    g = new F.World(s);
  const old = s.equip[4],
    target = s.kits.chest.at(-1);
  old.locked = target.locked = true;
  for (const i of [0, 1, 2]) assert(K.save(g, i, "密柜" + i));
  assert(K.replace(g, rowFor(g, 1, target)));
  assert.equal(old.kit, 5);
  assert.equal(target.kit, 2);
  const initial = structuredClone(s),
    refs = objects(s);
  const t = rowFor(g, 0, target);
  assert.equal(t.list.rows.length, 108);
  assert.equal(t.list.counts[4], 108);
  assert.equal(t.row.id, 107);
  assert.equal(t.row.entry.at, 71);
  assert(t.list.rows.every((r) => r.scores.every(Number.isFinite)));
  const receipt = K.replace(g, t);
  assert.equal(target.kit, 3);
  assert.equal(old.kit, 4);
  assert(old.locked && target.locked);
  assert(objects(s).every((p, i) => p === refs[i]));
  assert.equal(s.bag.length, 36);
  assert.equal(s.kits.chest.length, 72);
  assert.equal(K.preview(g, 2).parts[4].piece, old);
  round(s);
  assert(K.undo(g, receipt));
  assert.deepEqual(s, initial);
  assert(objects(s).every((p, i) => p === refs[i]));
});

test("legacy pages inherit their current settings after a single-slot change and retain all omissions", () => {
  const g = hero(),
    s = g.s;
  assert(K.save(g, 0, "旧簿"));
  const page = s.kits.plans[0];
  for (const key of [
    "poses",
    "polish",
    "badges",
    "patina",
    "seals",
    "talisman",
    "device",
    "bond",
    "gadget",
  ])
    delete page[key];
  const old = structuredClone(page);
  round(s);
  const ticket = rowFor(g, 0, s.bag[2]);
  const before = s.stock.slice();
  g.advance(s.time + Math.ceil(g.period * 1000));
  assert.notDeepEqual(s.stock, before);
  const income = s.stock.slice();
  const receipt = K.replace(g, ticket);
  assert(receipt);
  assert.deepEqual(s.stock, income);
  assert.deepEqual(s.kits.plans[0], old);
  round(s);
  g.advance(s.time + Math.ceil(g.period * 1000));
  const second = s.stock.slice();
  assert(K.undo(g, receipt));
  assert.deepEqual(s.stock, second);
  assert.deepEqual(s.kits.plans[0], old);
  round(s);
});

test("stale or forged confirmations never transfer a protection to a different physical item", () => {
  for (const change of [
    (g) => g.salvage(0),
    (g) => g.s.bag.reverse(),
    (g) => {
      g.s.bag[0] = structuredClone(g.s.bag[0]);
    },
    (g) => {
      g.s.equip[0] = structuredClone(g.s.equip[0]);
    },
    (g) => {
      g.s.kits.plans[0] = structuredClone(g.s.kits.plans[0]);
    },
    (g) => g.lockItem(0),
    (g) => K.transfer(g, false, [0]),
    (g) => K.rename(g, 0, "更名"),
    (g) => K.remove(g, 0),
    (g) => g.equip(2),
    (g) => g.forge(0),
    (g) => {
      g.s.bag[0].plus++;
    },
    (g) => {
      g.s.bag[0].bonus++;
    },
    (g) => {
      g.s.kits.chest = g.s.bag;
    },
    (g) => {
      g.s.equip[0].kit = 0;
    },
    (g) => {
      g.practice = {};
    },
    (g) => {
      g.result = "victory";
    },
    (g) => {
      g.gadget = {};
    },
    (g) => g.enter(0),
    (g) => g.home(),
  ]) {
    const g = hero(),
      s = g.s;
    assert(K.save(g, 0, "刻记"));
    const t = rowFor(g, 0, s.bag[0]);
    assert.equal(K.difference(g, t.list, { ...t.row }), null);
    assert.equal(K.replace(g, { ...t }), null);
    change(g);
    const after = structuredClone(s);
    assert(!K.available(g, t.list), String(change));
    assert.equal(K.difference(g, t.list, t.row), null);
    assert.equal(K.replace(g, t), null);
    assert.deepEqual(s, after);
  }
});

test("bad equipment, duplicate ownership and overfilled stores never open as a source", () => {
  for (const breakIt of [
    (s) => s.bag.push(s.equip[0]),
    (s) => s.kits.chest.push(s.bag[0]),
    (s) => {
      s.bag[0].name = "<bad>";
    },
    (s) => {
      s.bag[1].plus = -1;
    },
    (s) => {
      s.bag[0].soul = 5;
    },
    (s) => {
      s.bag[0].base = Infinity;
    },
    (s) => {
      s.bag[0].imprint = null;
    },
    (s) => {
      s.bag[0].slot = 12;
    },
    (s) => {
      s.bag[0].slot = -1;
    },
    (s) => {
      s.bag[0].locked = 1;
    },
    (s) => {
      s.bag[0].kit = 1;
    },
    (s) => {
      s.bag[0] = null;
    },
    (s) => {
      delete s.bag[0];
    },
    (s) => {
      s.equip.reverse();
    },
    (s) => {
      s.kits.plans[0].looks[0] = [44, 0];
    },
    (s) => {
      s.bag = Array.from({ length: 37 }, () => A.blank(0));
    },
    (s) => {
      s.kits.chest = Array.from({ length: 73 }, () => A.blank(0));
    },
  ]) {
    const g = hero();
    assert(K.save(g, 0, "刻记"));
    breakIt(g.s);
    assert.equal(K.alternatives(g, 0, 0), null, String(breakIt));
  }
  for (const freeze of [(s) => Object.freeze(s.bag[0]), (s) => Object.freeze(s.equip[0])]) {
    const g = hero();
    assert(K.save(g, 0, "刻记"));
    const t = rowFor(g, 0, g.s.bag[0]);
    freeze(g.s);
    const old = structuredClone(g.s);
    assert.equal(K.replace(g, t), null);
    assert.deepEqual(g.s, old);
  }
});

test("an obsolete undo cannot restore a destroyed item or cancel a newer revision", () => {
  for (const mutate of [
    (g) => g.salvage(0),
    (g) => g.lockItem(0),
    (g) => K.transfer(g, false, [0]),
    (g) => K.remove(g, 0),
    (g) => g.enter(0),
    (g) => {
      g.s.bag[0] = structuredClone(g.s.bag[0]);
    },
    (g) => K.replace(g, rowFor(g, 0, g.s.bag[1])),
  ]) {
    const g = hero(),
      s = g.s;
    assert(K.save(g, 0, "刻记"));
    assert(g.equip(0));
    const receipt = K.replace(g, rowFor(g, 0, s.equip[0]));
    assert(K.reversible(g, receipt));
    mutate(g);
    const after = structuredClone(s);
    assert(!K.reversible(g, receipt), String(mutate));
    assert(!K.undo(g, receipt));
    assert.deepEqual(s, after);
  }
});

test("only an owned, inspectable shelf item can link to an unbound saved page", () => {
  const marks = require("../../js/frost/hallmark");
  const g = hero(),
    s = g.s,
    piece = s.bag[0];
  assert.deepEqual(K.recommend(g, piece), { first: true, from: 1, page: 0, piece });
  assert.equal(K.recommend(g, structuredClone(piece)), null);
  assert.equal(K.recommend(g, s.equip[0]), null);
  assert(s.kits.plans.every((p) => p === null));
  assert(K.save(g, 0, "首航"));
  const saved = structuredClone(s);
  assert.equal(K.recommend(g, s.equip[0]), null);
  assert.equal(K.recommend(g, structuredClone(piece)), null);
  assert.equal(K.recommend(g, marks.sample(piece, 1)), null);
  assert.equal(K.recommend(g, undefined), null);
  const next = K.recommend(g, piece);
  assert(next && next.piece === piece);
  assert.equal(next.from, 1);
  assert.equal(next.page, 0);
  assert.deepEqual(s, saved);
  const ticket = rowFor(g, 0, piece),
    proof = K.replace(g, ticket);
  assert(proof);
  assert.equal(K.recommend(g, piece), null);
  assert(K.undo(g, proof));
  assert.deepEqual(s, saved);
  for (const key of ["result", "gadget", "practice"]) {
    const old = g[key];
    g[key] = {};
    assert.equal(K.recommend(g, piece), null);
    g[key] = old;
  }
  assert(g.equip(0));
  assert.equal(K.recommend(g, piece), null);
  assert.equal(K.recommend(g, s.bag[0]), null);
  assert(K.save(g, 1, "次航"));
  assert.equal(K.recommend(g, s.bag[0]).page, 1);
  assert(g.equip(0));
  assert.equal(K.recommend(g, piece).page, 0);
  assert(K.transfer(g, false, [0]));
  assert.equal(K.recommend(g, piece).from, 2);
  const linked = rowFor(g, 0, piece);
  assert(K.replace(g, linked));
  assert.equal(K.recommend(g, piece), null);
  assert(K.save(g, 2, "等风"));
  assert.equal(K.recommend(g, piece).page, 2);
  const restored = new F.World(round(s));
  assert.equal(K.recommend(restored, piece), null);
  assert.equal(K.recommend(restored, restored.s.kits.chest[0]).page, 2);
  assert(g.enter(0));
  assert.equal(K.recommend(g, piece), null);
});

test("shelf suggestions use the exact gains of each independent page and do not mutate full holdings", () => {
  const g = new F.World(fixtures.locker(1)),
    s = g.s;
  for (let i = 0; i < 3; i++) {
    assert(A.refit(g, 0, [2, 0, 5][i], i, 0));
    assert(K.save(g, i, ["山峦", "薄暮", "暖冬"][i]));
  }
  const before = structuredClone(s);
  const fronts = A.slots.map((_, slot) => s.kits.plans.map((p, i) => K.alternatives(g, i, slot)));
  const seen = new Set();
  for (const item of [...s.bag, ...s.kits.chest]) {
    const suggestion = K.recommend(g, item);
    assert(suggestion);
    const { page, which, delta, old, next, piece, from } = suggestion;
    assert.equal(piece, item);
    assert.equal(from, s.bag.includes(item) ? 1 : 2);
    const scores = fronts[item.slot].map((board) => {
      const entry = board.rows.find((r) => r.entry.piece === item);
      return entry.scores.map((v, i) => v - board.scores[i]);
    });
    seen.add(page);
    const best = fronts[item.slot][page];
    assert.equal(old, best.scores[which]);
    assert.equal(delta, scores[page][which]);
    assert.equal(next, old + delta);
    const firstBetter = [0, 1, 2].find((metric) => scores.some((v) => v[metric] > 0));
    if (firstBetter !== undefined) {
      assert.equal(which, firstBetter);
      assert.equal(delta, Math.max(...scores.map((v) => v[which])));
    } else assert(delta <= 0);
  }
  assert(seen.size > 1);
  assert.deepEqual(s, before);
  const item = s.bag[1];
  assert(K.recommend(g, item));
  item.imprint.mods[0].rank = 6;
  assert.equal(K.recommend(g, item), null);
});

test("a withdrawn or salvaged item can never be substituted by an equal-looking clone", () => {
  const g = hero(),
    s = g.s,
    piece = s.bag[0];
  assert(K.save(g, 0, "余烬"));
  assert(K.recommend(g, piece));
  const ticket = rowFor(g, 0, piece);
  assert(g.salvage(0));
  assert.equal(K.recommend(g, piece), null);
  const copy = structuredClone(piece);
  s.bag.unshift(copy);
  assert(K.recommend(g, copy));
  assert.equal(K.recommend(g, piece), null);
  const spent = structuredClone(s);
  assert.equal(K.replace(g, ticket), null);
  assert.deepEqual(s, spent);
  assert.equal(copy.kit, undefined);
});
