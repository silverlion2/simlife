"use strict";
// Execute the browser views against real World runs, without a renderer.
// None of these checks grant a reward or synthesize a win in the save.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");
const Y = require("../../js/frost/heritage");
const P = require("./homecoming");

const context = vm.createContext({
  Frost: F,
  FrostArsenal: A,
  FrostHallmark: H,
  FrostSalvage: require("../../js/frost/salvage"),
  FrostKits: K,
  FrostHeritage: Y,
  FrostLivery: require("../../js/frost/livery"),
  FrostLikeness: require("../../js/frost/likeness"),
  FrostVoyage: require("../../js/frost/voyage"),
  FrostTrail: require("../../js/frost/trail"),
  FrostNightfall: require("../../js/frost/nightfall"),
  FrostRoadborn: require("../../js/frost/roadborn"),
  FrostHollows: require("../../js/frost/hollows"),
  FrostConvoy: require("../../js/frost/convoy"),
  FrostLocker: {},
});
for (const name of ["hallmark-ui", "livery-ui", "soulbook", "armory", "loot", "chronicle"]) {
  const file = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const [L, C, Armory] = vm.runInContext("[FrostLoot,FrostChronicle,FrostArmory]", context);
const result = (g) =>
  C.results(g, { btn: (code, title) => `<button data-act="${code}">${title}</button>` });
const card = (g) => L.prize(g, { row: (a, b) => a + b, gear: F.gearName });
function clear(g, zone = 0) {
  assert(g.enter(zone));
  assert.equal(P.duel(g, true), "victory");
}
const pinned = (n) => Array.from({ length: n }, () => ({ ...A.blank(10), locked: true }));

test("the first victory identifies its real gate, keeps save and pickup order intact and estimates fitting", () => {
  const g = P.run(3);
  clear(g);
  const data = structuredClone(g.s),
    objects = g.trophies.slice();
  const r = result(g),
    p = L.spoils(g);
  assert.match(r.summary, new RegExp(F.zones[1].name));
  assert.match(r.actions, /再次挑战.*挑战第 2 阶.*返回霜港/);
  assert.equal(p.total, g.s.bag.length);
  assert.equal(p.location, "背包");
  assert(g.s.bag.includes(p.inspect));
  const text = card(g);
  assert(text.includes(F.gearName(p.inspect)));
  assert.match(text, /inspectPrize/);
  assert.match(text, /首通解锁/);
  assert.match(text, /预估对首领秒伤.*有效生命/);
  assert(!text.includes("undefined") && !text.includes("NaN"));
  assert.deepEqual(g.s, data);
  assert(g.trophies.every((p, i) => p === objects[i]));
});
test("repeating rank one reveals the maximum rank separately from the next playable step", () => {
  const g = P.run(3);
  clear(g);
  g.home();
  clear(g);
  const r = result(g);
  assert.match(r.summary, /已通关 2 次.*第 3 阶.*第 2 阶.*2 枚魂核/);
  assert(!r.summary.includes(F.zones[1].name));
  assert(!card(g).includes("首通解锁"));
  const before = g.s.wins.slice(),
    count = g.s.bag.length;
  assert.equal(L.nextRank(g), 2);
  assert(L.advance(g));
  assert.equal(g.zone, 0);
  assert.equal(g.rank, 2);
  assert.equal(g.result, null);
  assert.deepEqual(g.s.wins, before);
  assert.equal(g.s.bag.length, count);
  assert.equal(L.spoils(g).total, 0);
  assert(!L.advance(g));
});
test("a second click, a locked rank and any special mode cannot force the advance route", () => {
  const g = P.run(3);
  assert(!L.advance(g));
  clear(g);
  const original = g.accessible;
  g.accessible = () => false;
  assert(!L.advance(g));
  g.accessible = original;
  const before = structuredClone(g.s);
  for (const key of ["trail", "leg", "delve", "siege", "wreck", "practice", "caravan", "vigil", "finale"]) {
    const was = g[key];
    g[key] = {};
    assert.equal(L.nextRank(g), 0, key);
    assert.equal(L.spoils(g).inspect, null, key);
    assert(!L.advance(g), key);
    g[key] = was;
  }
  assert.deepEqual(g.s, before);
  g.home();
  assert(g.enter(0));
  g.finish(false);
  assert(!L.advance(g));
  assert(!result(g).actions.includes("nextRank"));
  assert(!result(g).summary.includes("已开启"));
});
test("only retained object identities can be previewed, even if a discarded drop has an identical twin", () => {
  const g = P.run(3);
  assert(g.enter(0));
  const item = { ...A.blank(2), name: "守誓之戒", base: 5 };
  g.collect({ gear: item });
  assert(g.salvage(0));
  g.s.bag.push({ ...item });
  g.finish(false);
  assert.equal(g.summary.gear, 1);
  assert.equal(L.spoils(g).total, 0);
  assert.equal(card(g), "");
});
test("an already worn prize is named once, without an invalid bag shortcut", () => {
  const g = P.run(3);
  assert(g.enter(0));
  const item = { ...A.blank(2), name: "守誓之戒", base: 5 };
  g.collect({ gear: item });
  assert(g.equip(0));
  g.finish(false);
  assert.equal(L.spoils(g).best, item);
  assert.equal(L.spoils(g).location, "穿戴中");
  assert.equal(L.spoils(g).inspect, null);
  assert(!card(g).includes("回城试穿"));
});
test("a full bag sends genuine rares to the private locker and lists discarded items separately", () => {
  const g = P.run(3);
  g.s.bag = pinned(K.carry);
  clear(g);
  const p = L.spoils(g),
    text = card(g);
  assert.equal(p.location, "私库");
  assert.equal(p.total, p.stash);
  assert(g.s.kits.chest.includes(p.inspect));
  assert(p.inspect.tier >= 2);
  assert.match(text, /件装备已存入私库/);
  assert.match(text, /本场自动分解/);
  assert.match(text, /inspectPrize/);
  assert.equal(g.s.bag.length, K.carry);
});
test("all storage full cannot resurrect a drop or create a dead control in the receipt", () => {
  const g = P.run(3);
  g.s.bag = pinned(K.carry);
  g.s.kits.chest = pinned(K.capacity);
  clear(g);
  const p = L.spoils(g),
    text = card(g);
  assert(g.recycled > 0);
  assert.equal(p.total, 0);
  assert.equal(p.inspect, null);
  assert(!text.includes("best-drop"));
  assert(!text.includes("回城试穿"));
  assert(text.includes("自动分解"));
});
test("the signed second victory exposes only the exact trophy's shortcut", () => {
  const g = P.run(9);
  clear(g);
  g.home();
  assert(H.sign(g, { zone: 0, slot: 0, mod: H.options(0)[0].id }));
  clear(g);
  assert.match(card(g), /追猎 1 \/ 2/);
  assert(!card(g).includes("markInspect"));
  g.home();
  clear(g);
  const text = card(g),
    record = L.spoils(g);
  assert.equal(g.hunt.gear, record.inspect);
  assert.equal((text.match(/回城试穿/g) || []).length, 1);
  assert.match(text, /markInspect/);
  assert(!text.includes("inspectPrize"));
  assert(L.cycle(g, 1));
  assert.notEqual(L.spoils(g).inspect, g.hunt.gear);
  assert(!card(g).includes("markInspect"));
  assert(card(g).includes("inspectPrize"));
  assert(L.cycle(g, -1));
  assert.equal(L.spoils(g).inspect, g.hunt.gear);
});
test("stat cards merge matching units only, including belt life and chest units", () => {
  const base = { slot: 0, base: 10, attr: 0, bonus: 2, plus: 1 };
  assert.equal(Armory.mainStats(base), "攻击 +15");
  assert.equal(Armory.mainStats({ ...base, slot: 1, attr: 1 }), "生命 +90");
  assert.equal(Armory.mainStats({ ...base, slot: 7, attr: 1 }), "生命 +38");
  assert.equal(Armory.mainStats({ ...base, slot: 7, attr: 0 }, "<br>"), "生命 +26<br>攻击 +2");
  assert.equal(Armory.mainStats({ ...base, slot: 2, attr: 2 }), A.statText(2, 15));
});

test("the starting outfit shows the real first temper in each untrained slot", () => {
  const labels = [
    "护甲 +3",
    "物理加成 +0.8%",
    "攻速加成 +0.8%",
    "生命 +6",
    "全抗性 +0.6%",
    "格挡率 +1%",
    "法术加成 +1.1%",
    "护甲 +4",
  ];
  for (const [i, label] of labels.entries()) {
    const g = new F.World(F.initial(0));
    const slot = i + 4;
    const p = g.s.equip[slot];
    const before = structuredClone(g.s);
    const line = Armory.info(p, false, g.s.tide, "", { g });
    assert(line.includes("强化到 +1 · " + label));
    assert(!line.includes(Armory.mainStats(p) + "</p>"));
    const q = A.firstStroke(g, p);
    assert.deepEqual(q.lines, A.forgeOutlook(g)[slot].lines);
    assert.equal(q.cost, undefined);
    assert.deepEqual(g.s, before);
    assert(g.forge(slot));
    assert.equal(A.firstStroke(g, p), null);
    const actual = Armory.info(p, false, g.s.tide, "", { g });
    assert(!actual.includes("强化到 +1"));
    assert(actual.includes(Armory.mainStats(p)));
    assert.equal(A.forgeOutlook(g)[slot].lines[0].from, q.lines[0].to);
    if (slot === 11) {
      // The greave's raw 4.5 is rounded down at the character boundary.
      assert.equal(g.attributes.armor, 4);
      assert(actual.includes("护甲 +4.5"));
    }
  }
});
test("zero-base comparisons respect loadout caps, partial benefits and the weapon in the preview", () => {
  const s = F.initial(0);
  s.level = 100;
  s.arsenal.points = [0, 198, 0, 0];
  const imprint = (slot, id, rank) => {
    const p = s.equip[slot];
    p.tier = 2;
    p.imprint = { ...A.profile(p), mods: [{ id, rank, roll: 100 }] };
  };
  imprint(0, 4, 2);
  for (const i of [1, 4, 7, 11]) imprint(i, 18, 5);
  const g = new F.World(F.load(JSON.stringify(s), 0));
  const original = structuredClone(g.s);
  const show = (slot, plan) => Armory.info(g.s.equip[slot], true, g.s.tide, "", { g, plan });
  assert.match(show(6), /攻速加成已满 · 强化到 \+1 无提升/);
  const plan = {
    equip: g.s.equip.slice(),
    training: [0, 196, 0, 0],
  };
  plan.equip[0] = A.styled(g.s.equip[0], 4, 0);
  assert.match(show(6, plan), /攻速加成 \+0\.6%/);
  assert.match(show(6, plan), /上限/);
  assert.match(show(5, plan), /星杖普攻不受益/);
  assert(!show(5).includes("星杖普攻不受益"));
  assert(!show(8).includes("火抗 +"));
  assert.match(show(8), /冰抗 \+0\.6%　雷抗 \+0\.6%/);
  assert.deepEqual(g.s, original);
  assert(g.forge(6));
  assert.equal(g.attributes.haste, 1.85);
  assert(g.forge(8));
  assert.deepEqual(g.attributes.resistances, [0, 75, 0.6, 0.6]);
});
test("a missing smithy, bonus rolls and old event records never masquerade as an available upgrade", () => {
  const g = new F.World(F.initial(0));
  g.s.buildings = g.s.buildings.filter((p) => p.type !== 1);
  const p = g.s.equip[4];
  assert.equal(g.forgeLimit, 0);
  assert.match(Armory.info(p, false, g.s.tide, "", { g }), /先建铁匠铺/);
  assert(!Armory.info(p).includes("强化到 +1"));
  assert.equal(g.forge(4), false);
  const bonus = { ...p, attr: 1, bonus: 1 };
  assert(Armory.info(bonus, false, g.s.tide, "", { g }).includes("生命 +6"));
  assert.equal(A.firstStroke(g, bonus), null);
});

function quote(g, index) {
  let text = "";
  L.quote(g, index, {
    title: (_, html) => (text = html),
    btn: (_, caption) => caption,
    gear: F.gearName,
    row: (name, action) => name + action,
    resource: () => "",
  });
  return text;
}
const stockLimit = 999999999;
test("manual salvage on upper-bound legacy stock quotes zero and never decrements the older balance", () => {
  const s = F.initial(0);
  s.stock[1] = s.stock[4] = stockLimit + 1;
  s.bag.push(A.blank(7), A.blank(10));
  const g = P.run(1, F.load(JSON.stringify(s), 0));
  const b = H.batch(g, [0, 1]),
    q = H.quote(g, b);
  assert.deepEqual(q.income, [0, 0, 0, 0, 0]);
  assert(q.capped);
  assert(q.lost.every(({ amount }) => amount > 0));
  const text = quote(g, b);
  assert(!text.includes("+-"));
  assert.match(text, /铁矿 \+0.*金币 \+0/);
  assert.match(text, /继续分解会损失/);
  assert.equal(L.confirm(g, b), "limited");
  assert.deepEqual(g.s.stock, s.stock);
  assert.equal(L.confirm(g, b), "stale");
});
test("returns pool identical stones and same-school ores before fitting each stock cap", () => {
  const g = P.run(3);
  const stone = 0;
  const item = {
    ...A.blank(7),
    tier: 3,
    soul: 3,
    imprint: { ...A.profile({}), holes: 3, stones: [stone, stone, stone] },
  };
  const school = Y.bySlot[item.slot].school;
  g.s.heritage.ore[school] = stockLimit - 2;
  g.s.arsenal.stones[stone] = stockLimit - 1;
  g.s.bag.push(item);
  const grouped = H.recovery(
    g.s,
    [item, { ...item }],
    g.s.stock.map(() => 0),
  );
  assert.equal(grouped.ore[school], 2);
  assert.equal(grouped.stones[stone], 1);
  assert.equal(grouped.lost.find((p) => p.key === "ore").amount, Y.value(item) * 2 - 2);
  assert.equal(grouped.lost.find((p) => p.key === "stones").amount, 5);
  assert.equal(H.quote(g, H.batch(g, [0])).targets.length, 0);
  const text = quote(g, 0);
  assert(text.includes("返还魂材　" + Y.ores[school][0] + " +2"));
  assert(text.includes("返还符石　" + A.stones[stone][0] + " +1"));
  assert.equal(L.confirm(g, 0), "limited");
  assert.equal(g.s.heritage.ore[school], stockLimit);
  assert.equal(g.s.arsenal.stones[stone], stockLimit);
  assert.equal(g.s.bag.length, 0);
});
test("an intervening expedition credit matters only when it changes actual proceeds", () => {
  for (const batch of [true, false]) {
    const g = P.run(3);
    g.s.bag.push(A.blank(7), A.blank(10));
    g.s.stock[4] = stockLimit - 1;
    const index = batch ? H.batch(g, [0, 1]) : 0;
    quote(g, index);
    g.gain([0, 0, 0, 0, 5]);
    const before = structuredClone(g.s);
    assert.equal(L.confirm(g, index), "capacity");
    assert.deepEqual(g.s, before);
    assert.equal(L.confirm(g, index), "stale");
    quote(g, index);
    g.gain([10, 1, 3, 0, 4]);
    assert.equal(L.confirm(g, index), "limited");
    assert.equal(g.s.bag.length, batch ? 0 : 1);
  }
});
test("the single-item dialog also refuses a different or edited target at the same bag index", () => {
  const g = P.run(9);
  g.s.bag.push(A.blank(7), A.blank(7));
  for (const swap of [true, false]) {
    quote(g, 0);
    if (swap) g.s.bag.reverse();
    else g.s.bag[0].plus = 1;
    assert.equal(L.confirm(g, 0), "stale");
    assert.equal(g.s.bag.length, 2);
  }
});

test("left/right and five-piece jumps wrap by identity without changing bag or locker order", () => {
  const g = P.run(3);
  clear(g);
  const start = L.spoils(g);
  assert(start.total > 5);
  const original = g.s.bag.slice();
  assert(L.cycle(g, -1));
  assert.equal(L.spoils(g).inspect, start.retained.at(-1));
  assert(L.cycle(g, 5));
  assert.equal(L.spoils(g).inspect, start.retained[4]);
  assert(L.cycle(g, -5));
  assert.equal(L.spoils(g).inspect, start.retained.at(-1));
  assert(L.cycle(g, 1));
  assert.equal(L.spoils(g).inspect, start.best);
  for (const n of ["1", 0, null, 2, NaN, Infinity]) assert(!L.cycle(g, n));
  assert(g.s.bag.every((p, i) => p === original[i]));
  const selected = start.retained[2];
  assert(L.cycle(g, 1) && L.cycle(g, 1));
  // A stale selection cannot redirect an action to a same-name replacement.
  const i = g.s.bag.indexOf(selected);
  g.s.bag[i] = { ...selected };
  assert.equal(L.spoils(g).total, start.total - 1);
  assert.equal(L.spoils(g).inspect, start.best);
  g.home();
  assert(!L.cycle(g, 1));
  assert.equal(L.spoils(g).inspect, null);
});
test("a recovered sunken chest can be reviewed but cannot skip the room chart's return action", () => {
  const g = P.run(1);
  clear(g);
  g.home();
  const oldBag = g.s.bag.slice();
  assert(g.explore(0));
  assert.equal(P.duel(g, true), "victory");
  assert(g.trail.chest);
  const { total } = L.spoils(g);
  assert(total > 1);
  const found = new Set();
  for (let i = 0; i < total; i++) {
    const current = L.spoils(g);
    found.add(current.best);
    assert(!oldBag.includes(current.best));
    assert.equal(current.inspect, null);
    assert(!card(g).includes("回城试穿"));
    assert(L.cycle(g, 1));
  }
  assert.equal(found.size, total);
  assert.match(result(g).actions, /nextChart/);
  assert.equal(L.nextRank(g), 0);
});
test("every special result allows read-only paging, including a final-slot rescue shipment", () => {
  const M = vm.runInContext("FrostHallmarkUI", context);
  for (const [key, zone, state, boss] of [
    ["caravan", 1, {}, context.FrostRoadborn.names[1]],
    ["vigil", 8, { chapter: 0 }, context.FrostNightfall.nights[0].boss],
    ["vigil", 8, { chapter: 2 }, context.FrostNightfall.nights[2].boss],
    ["delve", 2, { floor: 2 }, context.FrostHollows.names[5]],
    ["trail", 0, {}, context.FrostTrail.regions[0].keeper],
    ["leg", 0, {}, F.zones[0].boss],
    ["wreck", 6, { port: 2 }, F.zones[6].boss],
    ["siege", 5, {}, F.zones[5].boss],
    ["finale", 7, {}, F.zones[7].boss],
  ]) {
    const g = P.run(1);
    g.enter(0);
    g.zone = zone;
    g[key] = state;
    g.s.bag = pinned(K.carry);
    g.s.kits.chest = pinned(K.capacity - 2);
    for (const slot of [0, 2]) {
      const gear = g.roll({ ...A.blank(slot), tier: 3, base: 14 }, true);
      if (slot === 2 && g.wreck) g.wreck.prize = gear;
      g.collect({ gear });
    }
    g.result = "victory";
    const before = structuredClone(g.s);
    assert(M.gains(g, g.attributes, 0).includes(boss), boss);
    assert.equal(L.spoils(g).total, 2);
    const text = card(g);
    assert(text.includes(g.wreck ? "1 件装备已存入私库" : "2 件装备已存入私库"), key);
    assert(!text.includes("首通解锁") && !text.includes("回城试穿"), key);
    assert.equal(L.spoils(g).inspect, null);
    assert(text.includes("prizeCycle"), key);
    assert(L.cycle(g, -1));
    assert.equal(L.spoils(g).at, 1);
    assert(!L.advance(g));
    assert.deepEqual(g.s, before);
  }
});

test("the whole-bag confirmation reports exactly how many hidden pieces are included", () => {
  const g = P.run();
  g.s.bag = [A.blank(4), A.blank(5), A.blank(6), { ...A.blank(7), locked: true }];
  const b = H.batch(g, [0]);
  assert.match(quote(g, b), /包含筛选外的 2 件/);
  assert(L.adjust(g, b, "keepScrap", 2));
  assert.match(quote(g, b), /包含筛选外的 1 件/);
  assert(L.adjust(g, b, "scopeScrap", 1));
  assert(!quote(g, b).includes("筛选外"));
  assert.equal(L.confirm(g, b), "complete");
  assert.deepEqual(
    g.s.bag.map((p) => p.slot),
    [5, 6, 7],
  );
});

test("the matched piece is the same one offered for fitting, and paging overrides it",()=>{
 const g=P.run(3);
 clear(g);
 const p=L.spoils(g),baseline=structuredClone(g.s);
 assert(p.pages);
 const target=p.retained.at(-1);
 assert.notEqual(target,p.best);
 assert.equal(L.spoils(g,target).best,target);
 assert.equal(L.spoils(g).inspect,target);
 assert.equal(L.spoils(g).at,p.total-1);
 assert(L.cycle(g,1));
 assert.equal(L.spoils(g,target).inspect,p.best);
 assert.deepEqual(g.s,baseline);
});
