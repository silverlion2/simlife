"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm"),
  fs = require("node:fs");
const requireGame = (name) => require("../../js/frost/" + name);
const F = requireGame("model"),
  B = requireGame("fieldbook"),
  Q = requireGame("company"),
  I = requireGame("itinerary"),
  R = requireGame("roadbook");
function ui(file, name, scope) {
  const source = fs.readFileSync(require.resolve("../../js/frost/" + file), "utf8");
  return vm.runInNewContext(source + "\n" + name, scope);
}
function setup() {
  const g = new F.World(F.initial(0)),
    events = [];
  const c = ui("camp", "FrostCamp", { Frost: F, FrostCompany: Q, FrostRoadbook: R });
  const editor = c.state(),
    tools = {
      chime() {
        events.push("chime");
      },
      say(text) {
        events.push(text);
      },
    };
  const act = (param) => c.act(g, editor, "campRoad", param, tools);
  c.focus(editor, "roadbook");
  return { c, g, s: g.s, act, editor, tools, events };
}
test("opening and editing the itinerary are free and private to the camp; signing is a single deliberate order", () => {
  const { g, s, act, c, editor, events, tools } = setup();
  s.tick = 0.731;
  s.paused = true;
  const start = structuredClone(s);
  assert.equal(editor.tab, 2);
  assert.match(R.page(g, editor), /data-road="3"/);
  assert.match(R.door(g), /编写路书/);
  assert.equal(R.party(s), "");
  assert.equal(act("sign"), false);
  events.length = 0;
  for (const step of [
    "add,1",
    "add,2",
    "add,3",
    "add,3",
    "earlier,3",
    "take,2",
    "home,3",
    "add,0",
    "earlier,0",
    "more,0",
    "less,1",
    "aim,0",
  ]) {
    assert.equal(act(step), false);
    assert.deepEqual(s, start);
  }
  assert.deepEqual(editor.book.order, [
    [0, 5],
    [1, 4],
  ]);
  assert.equal(editor.book.home, 3);
  assert.equal(act("sign"), true);
  assert.equal(s.paused, true);
  assert.equal(s.tick, start.tick);
  assert.deepEqual(I.current(s), {
    home: 3,
    legs: [
      [0, 5, 5],
      [1, 4, 4],
    ],
  });
  assert.equal(events.length, 2);
  const settled = structuredClone(s);
  for (const stale of ["sign", "add,3", "more,0", "take,0", "earlier,1", "home,2"])
    assert.equal(act(stale), false);
  assert.deepEqual(s, settled);
  assert.match(R.page(g, editor), /继续远征/);
  assert.doesNotMatch(R.page(g, editor), /data-count=/);
  assert.match(R.door(g), /查看路书/);
  assert.match(R.party(s), /5 战后转往沉铁矿道/);
  assert.equal(act("wake"), true);
  assert.equal(act("wake"), false);
  assert.equal(s.paused, false);
  assert.equal(act("stop"), true);
  assert.equal(act("stop"), false);
  assert.equal(s.tick, start.tick);
  s.paused = true;
  assert.deepEqual(s, start);
  c.act(g, editor, "campTab", "1", tools);
  assert(!editor.book);
  assert(!editor.clock);
  assert.equal(act("open"), false);
  assert(!editor.book);
  assert.deepEqual(s, start);
});
test("numeric steps reject scientific notation, fractions, placeholder fields and out-of-range values", () => {
  for (const x of [
    "-",
    "",
    " ",
    "0",
    "0.5",
    "2.5",
    "5e2",
    "-7",
    "7.0",
    "0x12",
    "十",
    "1.1",
    "5001",
    1e9,
    NaN,
    null,
  ])
    assert.equal(R.quota(x), 0);
  for (const n of [1, 2, 25, 2000, 5000]) assert.equal(R.quota(String(n)), n);
  const { g, s, editor, act } = setup();
  s.company.wins = [0, 398, 400, 5000];
  R.page(g, editor);
  act("add,1");
  act("add,2");
  act("add,3");
  act("aim,2");
  act("aim,3");
  assert.deepEqual(editor.book.order, [
    [1, 2],
    [2, 600],
    [3, 105],
  ]);
  for (const [i, quota] of [
    [1, 1],
    [2, 5000],
  ]) {
    editor.book.order[i - 1][1] = quota;
    act((i === 1 ? "less," : "more,") + i);
    assert.equal(editor.book.order[i - 1][1], quota);
  }
  editor.book.order[0][1] = 0;
  const start = structuredClone(s);
  for (const invalid of [
    "add,-1",
    "take,4",
    "wake",
    "stop",
    "sign",
    "add,1,0",
    "earlier,17",
    "home,03",
    "aim,3,9",
    null,
  ]) {
    assert.equal(act(invalid), false);
    assert.deepEqual(s, start);
  }
});
test("eight-hour signpost uses one budget over the remaining legs, with the current fight and a live handover", () => {
  for (const party of [1, 4, 9, 12])
    for (const carry of [0, 0.321, 0.9999])
      for (const home of [0, 1, 2, 3]) {
        const g = new F.World(F.initial(0)),
          s = g.s;
        s.party = party;
        const i = (home + 1) % 4;
        g.setRoute(i);
        s.tick = carry;
        assert(
          I.sign(g, home, [
            [i, home === 0 ? 5 : 5000],
            [(i + 1) % 4, home === 1 ? 5 : 4999],
            [(i + 2) % 4, home === 2 ? 1 : 2800],
          ]),
        );
        // Simulate a few completed fights before departure. This can leave
        // the current leg partly done or move the company to its successor.
        g.advance(61113);
        const remaining = structuredClone(I.current(s).legs);
        const proof = I.forecast(g, I.current(s));
        const dot = R.horizon(proof.legs, 0.05);
        g.advance(s.time + 50);
        g.advance(s.time + 28800000, true);
        const actual = I.current(s);
        if (!actual) {
          assert.equal(dot, null);
          assert.equal(F.route(s), home);
        } else {
          const [where, total, left] = actual.legs[0];
          assert.deepEqual(dot, {
            n: remaining.findIndex(([r]) => r === where),
            route: where,
            done: total - left,
          });
        }
      }
});
test("the last handover can't turn a stale stop or resume into a second departure", () => {
  const { g, s, act, editor } = setup();
  R.page(g, editor);
  act("add,2");
  assert(act("sign"));
  const span = I.forecast(g, I.current(s)).duration;
  g.advance(Math.ceil(span * 1000) + 45);
  assert(!I.current(s));
  const now = structuredClone(s);
  assert.match(R.page(g, editor), /已回常驻路线/);
  for (const stale of ["sign", "add,1", "wake", "stop", "take,2"]) assert(!act(stale));
  assert.deepEqual(s, now);
  assert.equal(act("new"), false);
  assert.equal(editor.book.home, F.route(s));
  assert.deepEqual(editor.book.order, []);
});
test("archive mirrors, the fieldbook and the disconnected receipt distinguish an ordered crossing from fixed-route estimates", () => {
  const { g, s } = setup();
  const book = ui("archives", "FrostArchives", { FrostFieldbook: B, FrostCanto: requireGame("canto") });
  const root = {
    innerHTML: "",
    querySelectorAll() {
      return [];
    },
  };
  const report = ui("reports", "FrostReports", {
    Frost: F,
    FrostCompany: Q,
    FrostCivic: requireGame("civic"),
    FrostRelics: requireGame("relics"),
    FrostQuarry: requireGame("quarry"),
    document: { getElementById: () => root },
  });
  assert.doesNotMatch(book.details(s, "副本"), /路书/);
  assert(
    I.sign(g, 1, [
      [2, 3],
      [0, 5],
      [3, 8],
    ]),
  );
  const written = structuredClone(s);
  const hints = B.sheet(g, { page: 1 });
  assert.match(hints.prose, /星语遗址 3 战.*松影哨道 5 战.*月沉海峡 8 战.*沉铁矿道常驻/);
  assert.match(book.details(s, "副本"), /路书 3 段/);
  report.refresh(g, 3, () => "");
  assert.match(root.innerHTML, /不模拟路书/);
  assert.deepEqual(s, written);
  g.advance(240000, true);
  const settled = structuredClone(s);
  assert(!I.current(s));
  report.refresh(g, 1, () => "");
  assert.match(root.innerHTML, /星语遗址 3 战 → 松影哨道 5 战 → 月沉海峡 8 战 → 沉铁矿道/);
  assert.deepEqual(s, settled);
});
