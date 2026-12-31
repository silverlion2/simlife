"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm");
const B = require("../../js/frost/borough"), C = require("../../js/frost/civic");
const F = require("../../js/frost/model"), G = require("../../js/frost/grainbook");
const Charter = require("../../js/frost/sally-charter");
const { run } = require("./homecoming"), { sign } = require("./breadline-run");
const i = B.index, H2 = i(7, 1), H3 = i(7, 2), I5 = i(8, 4);
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert(q.changed && q.afford && C.develop(g, q), q.error || "unaffordable lot");
}
function start(ration = 1, market = true) {
  const g = run();
  assert(g.recruit());
  build(g, G.site(g.s));
  assert(Charter.apply(g, Charter.review(g, true).token));
  if (market) build(g, G.market(g.s));
  sign(g, { quay: 1, ration, menu: 2 });
  return g;
}
function next(g, n = 1) {
  const old = g.s.civic.day;
  g.advance(g.s.time + Math.ceil(n * C.pace * g.period * 1000));
  assert.equal(g.s.civic.day, old + n);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
}
function withoutPatrol() {
  const g = start();
  next(g);
  for (const [site, type] of [[7, 8], [8, 9]]) assert(g.build(site, { type, turn: 0, skin: 0, style: 0 }));
  return g;
}

// Exercise the actual inspector, alert actions and projected map labels.
// Only the DOM and drawing surface are replaced. Time passes via World.
const Art = {
  pi: Math.PI, tau: 2 * Math.PI,
  parcels: { center: (t) => B.point(t.at), worldY: 0 },
  procession: { route: (_net, run) => run.path.map(B.point) },
};
const env = vm.createContext({
  AbortController, Art, FrostBorough: B, FrostCivic: C, Frost: F,
  FrostGrainDesk: require("../../js/frost/grain-desk"),
  FrostFoundry: require("../../js/frost/foundry"),
});
function load(file) {
  const path = require.resolve(file);
  return vm.runInContext(fs.readFileSync(path, "utf8"), env, { filename: path });
}
load("../../vendor/three-180.min");
const T = Art.T = vm.runInContext("THREE", env);
load("../../js/frost/survey");
load("../../js/frost/quayside");
load("../../js/frost/south");
const south = vm.runInContext("FrostSouth", env);
Object.assign(Art.survey, {
  enter(d) {
    d.view.south = d;
    d.viewport = true;
    d.pose = { a: 0, h: 30 };
    d.camera = new T.OrthographicCamera(-28, 28, 21, -21, 0.1, 120);
    const z = B.point(H3).z;
    d.camera.position.set(0, 60, z);
    d.camera.up.set(0, 0, -1);
    d.camera.lookAt(0, 0, z);
    d.camera.updateMatrixWorld();
    d.veil = new Set();
  },
  update() {},
  fit() {},
  focus(d, at) { d.focused = at; },
});
function open(g) {
  const parts = new Map(), tags = [];
  const root = {
    children: [], classList: { toggle() {} },
    querySelector(id) {
      if (!parts.has(id)) parts.set(id, { querySelector() {} });
      return parts.get(id);
    },
  };
  env.document = { querySelector: () => root };
  const ctx = new Proxy({
    measureText: (s) => ({ width: s.length * 12 }),
    fillText(s) { tags.push({ label: s, color: this.fillStyle }); },
  }, { get: (object, k) => object[k] ?? (() => {}) });
  const view = { game: g, w: 1600, h: 1200, mood: 0, t: 0, ctx, gl: { domElement: { style: {} } } };
  south.start(view, { resource: () => "", note() {} });
  const d = view.south;
  return {
    panel: () => parts.get(".sq-panel").innerHTML.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "),
    awards() {
      south.act(d, "awards");
      return parts.get(".sq-modal").innerHTML.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    },
    act: (code) => south.act(d, code),
    focus: () => d.focused,
    rations() {
      south.act(d, "map:3");
      Art.survey.marks(d);
      return tags;
    },
  };
}

test("the contracts separate emergency meals in the forecast from earned stamps", () => {
  const g = run(), s = g.s;
  const preview = open(g);
  preview.act("village");
  assert.match(preview.awards(), /图纸试算 · 救济 0 户/);
  assert.equal(s.civic.south, null);

  build(g, G.site(s));
  assert(C.comfort(g, true));
  next(g);
  assert(g.relocate(3, 4));
  build(g, G.market(s));
  const first = (page) => page.split("初来乍到")[1].split("炉火犹温")[0];
  const before = structuredClone(s);
  const page = open(g).awards();
  assert.match(page, /入夜预报 · 救济 1 户/);
  assert.match(page, /不计入契约户数，安居和税收照常/);
  assert.match(first(page), /待达成/);
  assert.deepEqual(s, before);

  next(g);
  const quay = s.civic.south;
  assert.equal(quay.last.served, 2);
  assert(quay.last.coin > 0);
  assert(quay.tiles.filter((t) => t.k === 1).every((t) => t.h > 0));
  assert(!B.claim(g, 0));
  assert.match(open(g).awards(), /入夜预报 · 救济 2 户/);
  assert(g.setRoute(3));
  const fish = open(g).awards();
  assert.match(fish, /入夜预报 · 救济 0 户/);
  assert.match(first(fish), /待达成/);
  next(g);
  assert.match(first(open(g).awards()), / 领取 /);
  assert(B.claim(g, 0));
  assert.match(first(open(g).awards()), /已领取/);
  assert(!B.claim(g, 0));
});

test("fire warnings precede ignition and an active closure persists through the last missed service", () => {
  const g = withoutPatrol();
  next(g, 13);
  const early = open(g);
  assert.equal(g.s.civic.south.last.lit, 0);
  assert.match(early.panel(), /今夜起火预警 · 2 处/);
  early.act("issue:fire");
  assert.equal(early.focus(), H2);
  assert.match(early.panel(), /火险 95% 今夜将起火/);
  next(g);
  assert.equal(g.s.civic.south.last.served, 2);
  assert.equal(g.s.civic.south.last.lit, 2);
  const fire = open(g);
  assert.match(fire.panel(), /当前火情 2 处 · 夜后 2 处/);
  fire.act("issue:fire");
  assert.doesNotMatch(fire.panel(), /10[012]%/);
  assert.match(fire.panel(), /火情停用 明日仍停用/);
  next(g, 2);
  const ending = open(g);
  assert.match(ending.panel(), /当前火情 2 处 · 夜后 0 处/);
  ending.act("issue:fire");
  assert.match(ending.panel(), /火情停用 夜后恢复/);
  next(g);
  assert.equal(g.s.civic.south.last.served, 0);
  assert.doesNotMatch(open(g).panel(), /当前火情|今夜起火预警/);
  next(g);
  assert.equal(g.s.civic.south.last.served, 2);
});
test("the alert follows the burning house past an earlier high-risk address", () => {
  const g = withoutPatrol();
  build(g, [{ op: "remove", at: H2 }]);
  next(g);
  build(g, [B.place(H2, 1)]);
  next(g, 13);
  const home = (id) => g.s.civic.south.tiles.find((t) => t.at === id);
  assert(home(H2).risk >= 85 && !B.danger(home(H2)));
  assert(B.danger(home(H3)));
  const d = open(g);
  d.act("issue:fire");
  assert.equal(d.focus(), H3);
});
test("the previous receipt shows half servings eaten, even on the night no new crate opens", () => {
  const g = start(0);
  build(g, [{ op: "remove", at: H3 }]);
  for (const expected of [1, 0]) {
    next(g);
    assert.equal(g.s.civic.south.last.used, expected);
    assert.match(open(g).panel(), /送餐 · 实收 0.5 份/);
  }
});
test("old receipts without the portions ledger still report their original whole meals", () => {
  const g = start(), c = g.s.civic;
  next(g);
  delete c.south.last.supper;
  delete c.edict.quay;
  delete c.edict.last.quay;
  const previous = run(1, F.load(JSON.stringify(g.s), g.s.time));
  assert.match(open(previous).panel(), /送餐 · 实收 2 份/);
});
test("partly delivered double rations lead to the larder and mark shortages, not successful delivery", () => {
  const g = start(2, false), L = B.larder;
  assert(L.sign(g, L.quote(g, I5, "transfer", 0, 5)));
  assert(L.sign(g, L.quote(g, I5, "plan", 1)));
  const d = open(g);
  assert.match(d.panel(), /常平仓 · 开仓赈粮/);
  const tags = d.rations().filter((t) => t.label === "缺 1 份");
  assert.equal(tags.length, 2);
  const full = open(start(0)).rations().filter((t) => t.label === "已达");
  assert.equal(full.length, 2);
  assert.notEqual(tags[0].color, full[0].color);
});
