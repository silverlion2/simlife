"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const D = require("../../js/frost/debrief");
const W = require("../../js/frost/writ");
const PC = require("../../js/frost/desktop");
const Guard = require("../../js/frost/fencing");
const Ice = require("../../js/frost/conditions");
const Ch = require("../../js/frost/channel");

// Exercise the real results template without rendering or simulating a win.
const context = vm.createContext({
  FrostHallmark: require("../../js/frost/hallmark"),
  Frost: F,
  FrostVoyage: require("../../js/frost/voyage"),
  FrostTrail: require("../../js/frost/trail"),
});
for (const name of ["loot", "chronicle"]) {
  const file = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const C = vm.runInContext("FrostChronicle", context);
const btn = (code, title) => "[" + code + "]" + title;
function battle(id = 0, observe = true, seek = true) {
  let g;
  g = new F.World(
    F.initial(0),
    (...p) => {
      if (observe) D.record(g, ...p);
    },
    () => 0.5,
  );
  const draft = W.open(g);
  draft.blade = id;
  assert(W.confirm(g, draft));
  assert(g.enter(0, 1, -1, seek));
  g.intro = 0;
  return g;
}
const read = (g, pc = PC.fresh()) => D.lesson(g, (i) => PC.hot(pc, i));
function engage(g, i = 0) {
  return Object.assign(g.enemies[i], { x: g.h.x, z: g.h.z - 1.4, angle: 0 });
}
const lethal = (g, e = engage(g)) => g.hurt(999, e, "claw");
function fire(g, n = 999) {
  g.hurt(n, { x: g.h.x, z: g.h.z - 2 }, "missile", g.enemies[0]);
}
function rest(g) {
  for (let i = 0; i < 34; i++) g.step(0.025);
}
test("a blade and a missile teach different shield directions, using the current key", () => {
  for (const seek of [true, false]) {
    const g = battle(0, true, seek),
      pc = PC.fresh();
    assert.equal(read(g), "");
    lethal(g);
    assert.equal(g.result, "defeat");
    assert.match(read(g), /刀刃.*Shift 架挡/);
    assert(PC.assign(pc, 6, "Numpad3"));
    assert.match(read(g, pc), /刀刃.*N3 架挡/);
    const f = battle(1, true, seek);
    fire(f);
    assert.match(read(f, pc), /飞弹.*N3 架挡/);
    assert.equal(
      D.lesson(g, () => ""),
      "",
    );
    assert.equal(
      D.lesson(g, () => "<img>"),
      "",
    );
    assert.equal(D.lesson(g, undefined), "");
  }
});
test("bows and staves in a crowd use the equipped frost branch; distant bolts call for movement", () => {
  const pc = PC.fresh();
  assert(PC.assign(pc, 1, "Digit8"));
  for (const id of [3, 4]) {
    for (const path of [0, 1, 2, 3]) {
      const g = battle(id);
      g.s.discipline.path[1] = path;
      lethal(g);
      const name = Guard.variant(g.s, 1)?.[0] || F.skills[1].name;
      assert.match(read(g, pc), new RegExp("8 施放" + name + ".*拉开距离"));
    }
  }
  assert(PC.assign(pc, 4, "KeyF"));
  const archer = battle(3);
  fire(archer);
  assert.match(read(archer, pc), /飞弹.*F 发动疾步/);
  const melee = battle();
  engage(melee, 1);
  lethal(melee);
  assert.match(read(melee), /Q 施放霜旋/);
});
test("the ground callout is attributed at impact, including when the hazard expires this step", () => {
  const g = battle(),
    pc = PC.fresh();
  assert(PC.assign(pc, 4, "Digit9"));
  g.h.hp = 1;
  g.area(g.h, 2.4, 0.012);
  g.step(0.025);
  assert.equal(g.result, "defeat");
  assert.equal(g.danger.length, 0);
  assert.match(read(g, pc), /红圈.*9 发动疾步.*地印/);
  const other = battle();
  other.area(other.h, 2.4, 0.6);
  lethal(other);
  assert.match(read(other), /刀刃/);
  assert.doesNotMatch(read(other), /地印/);
});
test("only a real wound under an available input counts, even if the restriction expires before review", () => {
  for (const block of [
    (g) => Ice.freeze(g.h, 0.7),
    (g) => (g.h.stun = 0.3),
    (g) => (g.art.held = true),
    (g) => (g.intro = 0.6),
    (g) => (g.art.change = { taken: true }),
    (g) => (g.gadget = { aim: {} }),
    (g) => {
      g.art.defense = 0.38;
      g.h.cd[4] = 0.3;
    },
  ]) {
    const g = battle();
    block(g);
    lethal(g);
    assert.equal(g.result, "defeat", String(block));
    Object.assign(g.h, { stun: 0, iceTime: 0 });
    Object.assign(g.art, { held: false, defense: 0, change: null });
    g.h.cd[4] = 0;
    g.intro = 0;
    assert.equal(read(g), "", String(block));
  }
  const g = battle();
  g.h.inv = 0.5;
  lethal(g);
  assert.equal(g.h.hp, g.attributes.hp);
  g.h.inv = 0;
  g.hurt(999);
  assert.equal(read(g), "");
});
test("a frost cooldown, insufficient mana, a pending cast, or an unfreezable crowd cannot advertise frost", () => {
  for (const block of [
    (g) => (g.h.cd[1] = 0.45),
    (g) => (g.h.mp = g.skillCost(1) - 1),
    (g) => Ch.begin(g, 1, "KeyQ"),
    (g) => (g.h.cd[1] = undefined),
    (g) => Ice.freeze(g.enemies[0], 0.7),
    (g) => (g.enemies[0].shield = true),
    (g) => {
      for (const e of g.enemies) Object.assign(e, { kind: 2, x: g.h.x, z: g.h.z - 1.8 });
    },
  ]) {
    const g = battle(3);
    const e = engage(g);
    block(g);
    lethal(g, e);
    g.h.cd[1] = 0;
    g.h.mp = 100;
    assert.match(read(g), /侧面移动.*疾步/, String(block));
    assert.doesNotMatch(read(g), /施放|架挡/);
  }
});
test("a flask hint requires an unused low-life window, a remaining dose and no cooldown", () => {
  for (const state of ["ready", "too fast", "depleted", "drank", "cooldown"]) {
    const g = battle();
    const pc = PC.fresh();
    assert(PC.assign(pc, 5, "Digit6"));
    g.hurt(95);
    assert(g.h.hp < g.attributes.hp / 2);
    if (state === "drank") assert(g.use(5));
    if (state === "depleted") g.h.pots = 0;
    if (state === "cooldown") g.h.cd[5] = 2;
    if (state === "too fast") for (let i = 0; i < 14; i++) g.step(0.025);
    else rest(g);
    g.hurt(999);
    assert.equal(g.result, "defeat");
    if (state === "ready") assert.match(read(g, pc), /6 饮用血瓶/);
    else assert.equal(read(g, pc), "", state);
  }
});
test("the greatest avoidable loss wins, with no stale action, styling or trace carried into the next departure", () => {
  const g = battle();
  fire(g, 18);
  rest(g);
  lethal(g);
  const original = read(g);
  assert.match(original, /刀刃/);
  assert.doesNotMatch(original, /飞弹|血瓶|疾步/);
  g.art.defense = 0.2;
  assert.equal(read(g), "");
  g.art.defense = 0;
  assert.equal(read(g), original);
  const trace = g.trace;
  g.home();
  assert.notEqual(g.trace, trace);
  assert.equal(read(g), "");
  assert(g.enter(0));
  g.intro = 0;
  g.hurt(999);
  assert.equal(read(g), "");
});
test("higher ranks, special outings, replacement weapons, missing traces and victories keep their own report", () => {
  const g = battle();
  lethal(g);
  const lesson = read(g);
  assert(lesson);
  for (const key of [
    "practice",
    "trail",
    "leg",
    "delve",
    "wreck",
    "caravan",
    "finale",
    "siege",
    "vigil",
    "prism",
    "boarding",
  ]) {
    const previous = g[key];
    g[key] = {};
    assert.equal(read(g), "", key);
    g[key] = previous;
  }
  for (const [key, value] of [
    ["zone", 3],
    ["zone", 1],
    ["rank", 2],
    ["result", "victory"],
    ["trace", null],
  ]) {
    const previous = g[key];
    g[key] = value;
    assert.equal(read(g), "", key);
    g[key] = previous;
  }
  g.s.equip[0] = battle(3).s.equip[0];
  assert.equal(read(g), "");
});
test("normal first-rank defeat changes a single sentence, preserving rewards, assistance and actions", () => {
  for (const aid of [false, true]) {
    const g = battle();
    g.s.saga.aid = aid;
    lethal(g);
    const snapshot = () => structuredClone([g.s, g.tally, g.trace, g.h, g.summary]);
    const retained = snapshot(),
      before = C.results(g, { btn }),
      lesson = read(g),
      after = C.results(g, { btn, lesson });
    assert(lesson);
    assert.equal(after.name, before.name);
    assert.equal(after.actions, before.actions);
    assert.equal(after.summary, before.summary.replace("回城升级战技、强化装备后再试。", lesson));
    assert.equal(after.summary.includes("开启战斗援助"), !aid);
    assert.deepEqual(snapshot(), retained);
  }
});
test("observing a full defeat does not alter health, chronology, rewards or save", () => {
  const runs = [battle(3, false), battle(3, true)];
  for (const g of runs) {
    for (let i = 0; i < 3200 && !g.result; i++) g.step(1 / 60);
    assert.equal(g.result, "defeat");
  }
  const project = (g) => [g.s, g.tally, g.trace, g.h, g.time, g.summary, g.result];
  assert.deepEqual(project(runs[0]), project(runs[1]));
  assert.equal(read(runs[0]), "");
  assert(read(runs[1]));
});
