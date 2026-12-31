"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { R, W } = O;
const art = require("../../js/frost/landmarks");
const kits = require("../../js/frost/kits");
const storm = require("../../js/frost/storm");
const crossroads = require("../../js/frost/crossroads");
const { fight } = require("./lightkeeper");
const source = ["reach-chart", "field-notes", "storm-ui", "loot", "roam-ui"]
  .map((id) => readFileSync(require.resolve("../../js/frost/" + id), "utf8")).join("\n");

// Use the live keyboard reducer, atlas, path planner and conversations. Only
// the canvas paint and HTML container are replaced by recording surfaces.
function chart() {
  const { g, s } = world();
  assert(g.roam());
  const paper = {};
  const { ui, map, advance } = runInNewContext(source + "\n;({ui:FrostRoamUI,map:FrostReachChart,advance:FrostLoot.advance})", {
    Frost: F, FrostOutlands: O, FrostReach: R, FrostSpoor: O.legend(),
    FrostRoadSilk: require("../../js/frost/road-silk"),
    FrostWeather: require("../../js/frost/weather"),
    FrostCrossroads: crossroads,
    FrostKindling: require("../../js/frost/kindling"),
    FrostHallmark: require("../../js/frost/hallmark"),
    FrostSalvage: require("../../js/frost/salvage"),
    FrostStorm: storm,
    FrostKits: kits,
    FrostLandmarks: art, FrostArsenal: require("../../js/frost/arsenal"),
    FrostRoost: require("../../js/frost/roost"),
    FrostWaypostUI: { key: () => false }, FrostWatersUI: { key: () => false },
    document: { querySelector: () => paper },
  });
  map.draw = (c, game, mark, route) => Object.assign(c, { mark, route });
  const u = ui.state();
  const api = {
    screen: "",
    show(screen) {
      api.screen = screen;
      if (screen === "roam") ui.open(g, u);
    },
    close() { api.screen = ""; },
    refresh() {},
    save() { api.saved = JSON.stringify(s); },
    changeScene() {
      if (g.town || g.range) u.from = null;
      api.close();
    },
    title(name, html) { api.html = html; },
    btn(act, label) { return '<button data-act="' + act + '">' + label + "</button>"; },
  };
  function act(command) {
    const [cmd, id] = command.split(":");
    ui.action(g, u, cmd, Number(id), api);
  }
  function key(code) {
    assert(ui.key(g, u, { code, preventDefault() {} }, act));
  }
  function render() {
    if (api.screen === "roamTalk") ui.speak(g, u, api);
    else ui.atlas(g, u, api);
    return api.html;
  }
  function walk() {
    assert(g.range.active);
    for (let i = 0; i < 2200 && g.range.active; i++) g.step(0.025);
    assert(!g.range.active);
    return O.spot(g);
  }
  const open = () => api.show("roam");
  open();
  return { g, s, u, ui, api, open, act, key, render, walk, paper, advance };
}

test("all seven public hearths are keyboard destinations before ignition, then the tent joins them", () => {
  const { g, s, u, open, act, key, render, walk } = chart();
  const prior = structuredClone(s);
  act("rwFilter:1");
  const first = u.picked.id;
  assert(!R.done(s, first));
  const lit = render();
  assert.equal((lit.match(/rw-pin unlit/g) || []).length, 6);
  assert.equal((lit.match(/rw-pin lit/g) || []).length, 1);
  const ids = [];
  for (let i = 0; i < 7; i++) {
    const html = render();
    ids.push(u.picked.id);
    assert.equal(html.includes('data-act="rwWarp"'), u.picked.id === 0);
    assert.match(html, u.picked.id ? /驿火待点亮/ : /驿火已燃/);
    key("ArrowRight");
  }
  assert.deepEqual(ids.sort((a,b) => a-b), R.sites.filter(R.warp).map((p) => p.id));
  assert.equal(u.picked.id, first);
  assert.deepEqual(s, prior);
  act("rwWalk");
  assert.equal(walk().id, first);
  act("rwTalk");
  assert(R.done(s, first));
  act("rwMap");
  assert.equal(u.filter, 1);
  assert.notEqual(u.picked.id, first);
  act("rwsite:" + first);
  assert.match(render(), /data-act="rwWarp"/);
  s.range.tent = O.C.proposal(g, O.C.plots(g)[0]);
  assert(s.range.tent);
  open();
  act("rwFilter:1");
  const places = new Set();
  for (let i = 0; i < 8; i++) {
    places.add(u.picked.id);
    key("ArrowLeft");
  }
  assert.equal(places.size, 8);
  assert(places.has(O.C.id));
});

test("empty wilds cannot issue a stale order and disclose only the journal's search circle", () => {
  const { g, s, u, open, act, key, paper, render } = chart();
  const pinned = g.range.pin = { type: "npc", id: 1 };
  open();
  const before = structuredClone(s);
  act("rwFilter:3");
  key("ArrowRight");
  const blank = render();
  assert.match(blank, /data-act="rwLead"/);
  assert.doesNotMatch(blank, /data-act="rw(?:Pin|Walk|Warp|Talk|Detour)/);
  assert.equal(paper.mark, null);
  assert.equal(paper.route.path.length, 0);
  for (const cmd of ["rwWalk", "rwWarp", "rwPin"]) act(cmd);
  assert.equal(g.range.pin, pinned);
  assert(!g.range.active);
  act("rwLead");
  const html = render();
  const p = R.sites[u.picked.trace];
  assert.equal(p.kind, "cairn");
  assert(!O.charted(s, p));
  assert(!html.includes(p.name));
  assert(!html.includes("rw-site-" + p.id));
  assert(!html.includes('data-act="rwsite:' + p.id + '"'));
  assert.match(html, /寻迹 · 誓石/);
  assert(R.gap(paper.mark, p) > 11 && R.gap(paper.mark, p) < O.radius);
  assert(R.gap(paper.route.path.at(-1), paper.mark) < 0.01);
  assert.deepEqual(s, before);
  act("rwPin");
  assert.equal(g.range.pin.trace, p.id);
  open();
  assert.equal(u.picked, g.range.pin);
  Object.assign(g.h, R.door(p));
  for (let i = 0; i < 10; i++) g.step(0.025);
  open();
  assert.equal(u.picked.id, p.id);
  assert(render().includes("rw-site-" + p.id));
});

test("the first delivery opens another trail without taking over orders, pins or new freight", () => {
  const { g, s, u, open, act, render, walk } = chart();
  assert.equal(u.picked.id, W.target(g).id);
  for (let j = 0; j < 3; j++) {
    const id = W.target(g).id;
    act(j ? "rwFollow" : "rwWalk");
    assert.equal(walk().id, id);
    act("rwTalk");
    if (j < 2) assert.doesNotMatch(render(), /data-act="rwMap"/);
  }
  assert.equal(s.wayfarers.trips, 1);
  assert.match(render(), /data-act="rwMap"/);
  assert.match(render(), /data-act="rwFollow"/);
  act("rwMap");
  assert.equal(u.picked.type, "camp");
  assert(!g.range.active && !g.range.pin);
  assert(render().includes("rw-camp-" + u.picked.id));
  act("rwNext");
  assert.equal(u.picked.type, "npc");
  act("rwPin");
  open();
  assert.equal(u.picked, g.range.pin);
  act("rwWalk");
  open();
  assert.equal(u.picked, g.range.active);
  const spot = walk();
  open();
  assert.equal(u.picked.id, spot.id);
  act("rwTalk");
  open();
  assert(s.wayfarers.order);
  assert.equal(u.picked.type, "npc");
  assert.equal(u.picked.id, W.target(g).id);
});

function clearPack(it, id) {
  const { g, s, act, walk } = it;
  act("rwWalk");
  walk();
  for (let i = 0; i < 520 && !s.range.wins[id]; i++) {
    g.use(0);
    g.step(0.025);
  }
  assert.equal(s.range.wins[id], 1);
}

test("walking to the first pack and winning leads onward, even after the pack returns", () => {
  const it = chart();
  const { g, s, u, act, walk, open, render } = it;
  for (let j = 0; j < 3; j++) {
    act(j ? "rwFollow" : "rwWalk");
    walk();
    act("rwTalk");
  }
  act("rwMap");
  assert.equal(u.picked.type, "camp");
  const id = u.picked.id;
  clearPack(it, id);
  assert(!g.range.active && !g.range.pin && !g.range.arrival);
  open();
  assert.match(render(), /就近推荐/);
  assert(u.picked.type !== "camp" || u.picked.id !== id);
  g.advance(s.time + 360000);
  assert(s.laps >= s.range.due[id]);
  assert(O.leave(g) && g.roam());
  assert.equal(s.range.down[id], 0);
  open();
  assert(u.picked.type !== "camp" || u.picked.id !== id);
});

test("pack completion preserves both a deliberate camp pin and a separate merchant pin", () => {
  for (const command of ["rwcamp:0", "rwnpc:1"]) {
    const it = chart();
    const { g, s, u, open, act } = it;
    s.range.mist.fill(1);
    open();
    act(command);
    act("rwPin");
    const pin = g.range.pin;
    assert(pin);
    open();
    if (command !== "rwcamp:0") act("rwcamp:0");
    clearPack(it, 0);
    open();
    assert.equal(u.picked, pin);
    assert.equal(g.range.pin, pin);
  }
});

test("paired oaths surface a missed cache and a voluntary first challenge, then return to freight", () => {
  const { g, s, u, open } = chart();
  s.wayfarers.trips = 1;
  open();
  assert.notEqual(u.picked.trace, undefined);
  for (const p of R.sites)
    if (p.kind === "cairn" || p.kind === "cache") s.range.seen[p.id] = s.range.done[p.id] = 1;
  s.range.mist.fill(1);
  s.range.wins.fill(1);
  s.range.stars.fill(1);
  const cache = R.sites.find((p) => p.kind === "cache");
  s.range.done[cache.id] = s.range.seen[cache.id] = 0;
  assert(O.charted(s, cache));
  open();
  assert.equal(u.picked.type, "site");
  assert.equal(u.picked.id, cache.id);
  s.range.stars[cache.zone] = 0;
  Object.assign(g.h, R.door(cache));
  open();
  assert.equal(u.picked.id, cache.id);
  assert(O.interact(g, { id: cache.id }));
  open();
  assert.equal(u.picked.type, "legend");
  assert.equal(u.picked.id, cache.zone);
  assert(!g.range.spoor);
  s.range.stars[cache.zone] = 1;
  open();
  assert.equal(u.picked.type, "npc");
  assert.equal(u.picked.id, W.target(g).id);
});

test("a full bag skips caches but not a sealed prize with room in the equipment chest", () => {
  const { g, s, u, open, act, render } = chart();
  const id = 1, l = O.legend().lairs[id];
  for (const p of R.sites)
    if (p.kind === "cairn" && p.zone === id) s.range.done[p.id] = s.range.seen[p.id] = 1;
  s.range.stars[id] = 1;
  s.storm.ranks[id] = s.storm.wins[id] = 1;
  s.storm.best[id * 3] = 31000;
  const offer = s.storm.offers[id] = { rank: 1, charged: false, tier: 2, seed: 97 };
  const cache = R.sites.find((p) => p.kind === "cache" && p.zone === id);
  Object.assign(g.h, R.door(cache));
  s.bag = Array.from({ length: kits.carry }, () => structuredClone(s.equip[0]));
  open();
  assert.equal(u.picked.type, "legend");
  assert.equal(u.picked.id, id);
  assert.match(render(), /待领猎获/);
  s.wayfarers.trips = 1;
  s.kits.chest = Array.from({ length: kits.capacity }, () => structuredClone(s.equip[1]));
  open();
  assert.notEqual(u.picked.type, "legend");
  assert.notEqual(u.picked.id, cache.id);
  act("rwsite:" + cache.id);
  assert.match(render(), /行囊已满/);
  s.kits.chest.pop();
  Object.assign(g.h, { x: l.x, z: l.z });
  open();
  assert.equal(u.picked.type, "legend");
  assert(storm.claim(g, l, storm.slots[id][0], offer));
  assert.equal(s.kits.chest.length, kits.capacity);
  open();
  assert.notEqual(u.picked.type, "legend");
  assert(!s.range.done[cache.id]);
});

test("resting at a tent keeps the next lead and packing does not leave a tent order", () => {
  const { g, s, u, open } = chart();
  s.wayfarers.trips = 1;
  s.range.mist.fill(1);
  const tent = O.C.proposal(g, O.C.plots(g)[0]);
  assert(O.C.pitch(g, tent, 0));
  assert(O.warp(g, O.C.id));
  open();
  const lead = u.picked;
  assert(lead && lead.type !== "tent");
  for (const phase of [2, 0, 1]) {
    assert(O.rest(g, phase));
    open();
    assert.deepEqual(u.picked, lead);
  }
  assert(O.C.take(g));
  open();
  assert.deepEqual(u.picked, lead);
});

test("all landmark cards agree with the journal, including a conversation across the snow line", () => {
  const { g, s, u, open, act, render } = chart();
  s.range.seen.fill(1);
  open();
  for (const p of R.sites) {
    const i = R.biome(p.x, p.z);
    const stamp = art.cover({ type: "site", id: p.id }, i);
    act("rwsite:" + p.id);
    assert.equal(u.picked.id, p.id);
    const card = render();
    assert(card.includes(stamp + '"'));
    assert(card.includes(R.regions[i]));
  }
  const p = R.sites[4];
  Object.assign(g.h, { x: -85, z: -11 });
  for (let i = 0; i < 10; i++) g.step(0.025);
  assert.equal(O.spot(g).id, p.id);
  assert.notEqual(g.range.region, R.biome(p.x, p.z));
  act("rwTalk");
  const arrival = render();
  assert(arrival.includes(art.cover({ type: "site", id: p.id }, R.biome(p.x, p.z))));
  assert(arrival.includes(R.regions[R.biome(p.x, p.z)]));
});

test("the council's missing cores are an optional lead, never a new travel order", () => {
  const { g, s, u, ui, open, act, key, render, paper } = chart();
  const door = R.sites.find((p) => p.kind === "ruin" && p.zone === 0);
  assert.equal(u.picked.type, "npc");
  assert.match(render(), /data-act="rwCore"/);
  act("rwWalk");
  const { active, pin } = g.range;
  open();
  assert.equal(u.picked, active);
  const copy = { code: "KeyC", preventDefault() {} };
  for (const flag of ["ctrlKey", "metaKey", "altKey", "shiftKey", "isComposing"])
    assert(!ui.key(g, u, { ...copy, [flag]: true }, act));
  key("KeyJ");
  assert(!ui.key(g, u, copy, act));
  act("rwCore");
  assert(u.journal);
  assert.equal(u.picked, active);
  key("KeyJ");
  act("rwFilter:3");
  key("KeyC");
  assert.equal(u.filter, 0);
  assert.equal(u.picked.id, door.id);
  assert.match(render(), /议事厅升级还缺 1 枚魂核.*一阶通关得 1 枚.*双灯再得 1 枚/);
  assert(paper.route.path.length > 1);
  assert.equal(g.range.active, active);
  assert.equal(g.range.pin, pin);
  open();
  assert.equal(u.picked, active);
  s.buildings[0].level = 3;
  act("rwCore");
  assert.match(render(), /还缺 2 枚魂核/);
  s.stock[3] = 2;
  open();
  assert.doesNotMatch(render(), /rwCore/);
  act("rwCore");
  assert.equal(u.picked, active);
  s.stock[3] = 0;
  s.buildings[0].level = 4;
  assert.doesNotMatch(render(), /rwCore/);
});

test("a first visit and a quick rematch pay the advertised cores and return to the same door", () => {
  const { g, s, u, ui, api, act, key, render, walk } = chart();
  key("KeyC");
  const gate = u.picked.id;
  render();
  if (u.detour) act("rwDetour:1");
  act("rwWalk");
  assert.equal(walk().id, gate);
  const start = { x: g.h.x, z: g.h.z };
  for (const rank of [1, 2]) {
    act("rwTalk");
    assert.match(render(), /第 1 阶/);
    if (rank === 1) {
      assert.doesNotMatch(render(), /rwStep/);
      act("rwRank:2");
    } else {
      act("rwMode:1");
      assert.equal(F.load(api.saved, s.time).kindling.follow, false);
      act("rwStep:1");
      assert.doesNotMatch(render(), /双灯 ＋/);
    }
    const info = crossroads.plans(g, rank)[0];
    assert.equal(u.reply.rank, rank);
    assert(render().includes("通关魂核 × " + info.cores));
    assert(g.range);
    const prior = s.stock[3];
    act("rwExplore");
    assert.equal(g.rank, rank);
    assert.equal(!!g.kindling, rank === 1);
    const result = fight(g);
    assert(result.won);
    assert.equal(result.lights, rank === 1 ? 2 : 0);
    assert.equal(s.stock[3] - prior, info.cores + (rank === 1 ? 1 : 0));
    assert(ui.back(g, u));
    assert(!ui.back(new F.World(F.load(JSON.stringify(s), s.time)), u));
    api.show("result");
    const won = s.stock[3];
    act("rwReturn");
    assert(R.gap(g.h, start) < 0.001);
    assert.equal(O.spot(g).id, gate);
    assert.equal(s.stock[3], won);
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
    assert(!ui.back(g, u));
  }
  act("rwTalk");
  assert.match(render(), /第 1 阶/);
  assert.match(render(), /近期通关 2 阶.*开放至 3 阶/s);
  assert.match(render(), /rwMode:1" aria-pressed="true"/);
  act("rwRank:2");
  assert.equal(u.reply.rank, 2);
  act("rwMode:0");
  assert.equal(F.load(api.saved, s.time).kindling.follow, true);
});

test("doors respect local unlocks, the best double light and cancellation without a reward", () => {
  const { g, s, u, ui, api, act, render } = chart();
  const door = R.sites.find((p) => p.kind === "ruin" && p.zone === 1);
  Object.assign(g.h, R.door(door));
  act("rwTalk");
  assert.doesNotMatch(render(), /rwExplore|rwMode|rwStep/);
  for (const c of ["rwRank:2", "rwMode:1", "rwExplore"]) act(c);
  assert(g.range && s.kindling.follow);
  api.close();
  s.wins = [7, 4, 0];
  s.best = s.kindling.best[1] = 3;
  act("rwTalk");
  assert.match(render(), /双灯最佳 3 阶.*开放至 5 阶/s);
  act("rwRank:3");
  assert.equal(u.reply.rank, 3);
  act("rwStep:1");
  assert.equal(u.reply.rank, 4);
  for (const c of ["rwRank:0", "rwRank:8", "rwRank:2.5", "rwRank:NaN", "rwStep:2", "rwMode:7"]) act(c);
  assert.equal(u.reply.rank, 4);
  assert.equal(s.kindling.follow, true);
  act("rwRank:5");
  assert.match(render(), /通关魂核 × 10.*双灯 ＋5/);
  assert(g.range);
  const before = [s.wins.slice(), s.stock[3], s.best];
  act("rwMode:1");
  act("rwExplore");
  assert(ui.back(g, u));
  assert.equal(g.zone, 1);
  assert.equal(g.rank, 5);
  assert(!g.kindling);
  api.show("leave");
  act("rwReturn");
  assert.equal(O.spot(g).id, door.id);
  assert.deepEqual([s.wins, s.stock[3], s.best], before);
  act("rwTalk");
  assert.equal(u.reply.rank, 1);
  act("rwStep:-1");
  assert.equal(u.reply.rank, 1);
});

test("taking the next tier on the victory screen keeps the gate even after a defeat", () => {
  const { g, s, u, ui, api, act, advance, render } = chart();
  const door = R.sites.find((p) => p.kind === "ruin" && p.zone === 0);
  Object.assign(g.h, R.door(door));
  act("rwTalk");
  act("rwMode:1");
  act("rwExplore");
  assert(fight(g).won);
  assert(advance(g));
  api.changeScene();
  assert.equal(g.rank, 2);
  assert(!g.kindling);
  assert(ui.back(g, u));
  const earned = s.stock[3];
  for (let n = 0; n < 4800 && !g.result; n++) g.step(0.025);
  assert.equal(g.result, "defeat");
  api.show("result");
  act("rwReturn");
  assert.equal(O.spot(g).id, door.id);
  assert.equal(s.stock[3], earned);
  assert.equal(s.wins[0], 1);
  act("rwTalk");
  s.bag = Array.from({ length: kits.carry }, () => structuredClone(s.equip[0]));
  s.kits.chest = Array.from({ length: kits.capacity }, () => structuredClone(s.equip[1]));
  assert.match(render(), /背包、私库均满/);
});

test("the map appends a journal search area without identifying its hidden object and previews every leg", () => {
  const { g, s, u, ui, act, render, paper, key } = chart();
  const before = structuredClone(s);
  act("rwsite:8");
  key("KeyR");
  assert(u.planning);
  assert.equal(g.range.trip.stops.length, 1);
  key("KeyJ");
  key("Digit1");
  act("rwClue:20");
  assert(!u.journal && u.picked.trace === 20);
  key("KeyR");
  act("rwsite:11");
  key("KeyR");
  const panel = render();
  const secret = R.sites[20];
  assert(!panel.includes(secret.name));
  assert(!panel.includes('data-act="rwsite:20"'));
  assert.match(panel, /行程 3\/6/);
  assert.match(panel, /寻迹 · 誓石/);
  assert.match(panel, /尽量避兽/);
  assert(panel.includes("约 " + Math.ceil(paper.route.length) + " 米"));
  assert.deepEqual(paper.route.legs.map((l) => l.v.id ?? l.v.trace), [8, 20, 11]);
  assert(R.gap(paper.route.legs[1].path.at(-1), secret) > 11);
  assert(!ui.key(g, u, { code: "KeyP" }, act));
  assert(!ui.key(g, u, { code: "KeyR", ctrlKey: true }, act));
  key("KeyX");
  assert.match(render(), /直接穿行/);
  key("Backspace");
  assert.equal(g.range.trip.stops.length, 2);
  key("Escape");
  assert(!u.planning && !u.journal);
  assert.match(render(), /data-act="rwWalk"/);
  assert(!g.range.active);
  assert.deepEqual(s, before);
});

test("manual takeover from the map can continue, clear, or walk just one of the queued legs", () => {
  const { g, s, u, act, open, render, key, walk } = chart();
  const explicit = g.range.pin = { type: "npc", id: 2 };
  for (const id of [8, 1]) {
    act("rwsite:" + id);
    key("KeyR");
  }
  act("rwHalt:0");
  act("rwDepart");
  assert(O.trip.running(g));
  open();
  assert.match(render(), /暂停赶路/);
  act("rwPause");
  assert(!g.target);
  assert.equal(g.range.pin, explicit);
  act("rwDepart");
  assert.equal(walk().id, 8);
  assert(!R.done(s, 8));
  assert.equal(g.range.trip.stops.length, 1);
  open();
  assert(u.planning);
  act("rwSingle");
  act("rwWalk");
  assert(!O.trip.running(g));
  assert.equal(walk().id, 1);
  assert(!R.done(s, 1));
  open();
  act("rwPlan");
  act("rwClear");
  assert(!g.range.trip && !u.planning && !g.target);
});
