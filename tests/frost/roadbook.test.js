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
    FrostDispatches: requireGame("dispatches"),
    FrostCivic: requireGame("civic"),
    FrostRelics: requireGame("relics"),
    FrostQuarry: requireGame("quarry"),
    FrostPennants: requireGame("pennants"),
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
  assert.doesNotMatch(root.innerHTML, /帆布/);
  assert.deepEqual(s, written);
  const P = requireGame("pennants");
  assert(P.choose(s, 1));
  assert(P.choose(s, 2, true));
  const ordered = structuredClone(s);
  report.refresh(g, 3, () => "");
  assert.equal(root.innerHTML.match(/帆布 \+\d+/g)?.length, 4);
  assert.deepEqual(s, ordered);
  assert.equal(P.online(s), undefined);
  g.advance(240000, true);
  const settled = structuredClone(s);
  assert(!I.current(s));
  report.refresh(g, 1, () => "");
  assert.match(root.innerHTML, /星语遗址 3 战 → 松影哨道 5 战 → 月沉海峡 8 战 → 沉铁矿道/);
  assert(root.innerHTML.includes("帆布 +" + s.pennants.cloth));
  assert.deepEqual(s, settled);
});

const D = requireGame("dispatches"),
  Relics = requireGame("relics"),
  Hunt = requireGame("quarry");
function depart(phase) {
  const g = new F.World(F.initial(0)),
    s = g.s;
  s.party = phase % 2 ? 4 : 12;
  s.laps = 600 + (phase % 5);
  s.company.rank.fill(phase % 2 ? 1 : 8);
  s.company.active = phase % 2 ? [0, 1, 2] : [3, 4, 5];
  s.company.wins.fill(5);
  s.company.formation = phase % 4;
  if (phase % 3 === 0) {
    s.stock.fill(999999921);
    s.company.loot.fill(999999981);
    s.tide.glass = 999999994;
  }
  for (let i = 0; i < 4; i++) {
    if ((i + phase) % 2 === 0) assert(Relics.configure(g, i, 1, [0, 1, 2]));
    else assert(Hunt.sign(g, i, 1));
  }
  g.setRoute(3);
  s.tick = 0.411;
  assert(
    I.sign(g, 1, [
      [3, 12],
      [2, 26],
      [0, 19],
    ]),
  );
  return g;
}
test("each offline film is pinned to the exact single fight, across partial fifths, expeditions, hunts and overflow", () => {
  const settle = (g, n) => {
    if (n > 0) assert.equal(g.advance(g.s.time + Math.ceil((n - g.s.tick) * g.period * 1000)), n);
  };
  const kinds = new Set();
  for (let phase = 0; phase < 12; phase++) {
    const g = depart(phase),
      s = g.s;
    const cursor = new F.World(structuredClone(s));
    assert(I.stop(cursor.s));
    assert(g.advance(28800000, true) > 57);
    const before = structuredClone(s),
      picks = D.crossing(g);
    assert.deepEqual(
      picks.map((p) => p.route),
      [3, 2, 0, 1],
    );
    for (const [j, pick] of picks.entries()) {
      const { route, item, offset, moment, number } = pick;
      const arrival = s.offline.legs[j],
        n = F.runCount(arrival);
      assert.equal(item.count, n);
      assert.equal(offset + item.start.laps + 1, number);
      assert(offset >= 0 && offset < n);
      kinds.add(moment);
      if (j) assert(cursor.setRoute(route));
      settle(cursor, offset);
      settle(cursor, 1);
      const one = D.frame(D.read(cursor).latest, 0);
      const pin = D.frame(item, offset);
      assert.equal(pin.state.route, route);
      assert.equal(pin.state.laps + 1, number);
      for (const key of ["cargo", "marks", "glass", "spoils", "shards", "plan"])
        assert.deepEqual(pin[key], one[key], `${route} ${moment} ${key}`);
      settle(cursor, n - offset - 1);
    }
    assert.deepEqual(s, before);
    assert.deepEqual(s.stock, cursor.s.stock);
    assert.deepEqual(s.company, cursor.s.company);
    assert.deepEqual(s.quarry, cursor.s.quarry);
    assert.deepEqual(s.relics, cursor.s.relics);
  }
  assert(kinds.has("悬赏") && kinds.has("首领"));
});
test("a pinned mixed report survives pausing and ordinary arrivals, while a reloaded archive never invents a session replay", () => {
  const g = depart(3),
    s = g.s;
  const span = I.forecast(g, I.current(s));
  const ms = Math.ceil(1000 * (span.legs[0].until + span.legs[1].period * 1.5));
  assert.equal(g.advance(ms, true), 13);
  assert.equal(I.current(s).legs[0][2], 25);
  assert.equal(D.crossing(g).length, 2);
  const pair = D.crossing(g);
  s.paused = true;
  const pause = structuredClone(s.offline);
  assert.equal(g.advance(ms + 3600000, true), 0);
  assert.deepEqual(s.offline, pause);
  assert.deepEqual(D.crossing(g), pair);
  s.paused = false;
  assert.equal(g.advance(s.time + Math.ceil(g.period * 1000)), 1);
  assert.deepEqual(D.crossing(g), pair);
  const imported = new F.World(F.load(JSON.stringify(s), s.time));
  assert.deepEqual(imported.s.offline, pause);
  assert.equal(D.crossing(imported), null);
  assert.equal(D.crossing(new F.World(s)), null);
  assert.equal(g.advance(s.time + Math.ceil(g.period * 1000), true), 1);
  assert(!s.offline.legs);
  assert.equal(D.crossing(g), null);
  assert.equal(D.read(g).offline.count, 1);
});
test("a failed opening room or final lone skirmish remains available across a long offline interval", () => {
  const s = F.initial(0),
    g = new F.World(s);
  g.setRoute(1);
  s.party = 2;
  s.laps = 3;
  Object.assign(s.relics.sites[1], { running: true, level: 1, at: 7, light: 1 });
  assert(
    I.sign(g, 0, [
      [1, 239],
      [2, 1],
    ]),
  );
  g.advance(28800000, true);
  const [a, b] = D.crossing(g);
  assert.equal(a.moment, "受挫");
  assert.equal(a.offset, 0);
  assert.equal(D.frame(a.item, a.offset).plan.search.after, 0);
  assert.equal(b.moment, "末战");
  assert.equal(b.offset, 0);
});

test("only a manual route change warns of lost orders, through transfers, rest and completion", () => {
  const { g, s } = setup();
  const danger = (i) => R.redirect(s, i, "派小队", "改道");
  for (let i = 0; i < 4; i++) assert.equal(danger(i), "派小队");
  assert(
    I.sign(g, 1, [
      [2, 1],
      [3, 1],
      [0, 1],
    ]),
  );
  for (const route of [2, 3, 0, 1]) {
    assert.equal(F.route(s), route);
    const start = structuredClone(s);
    for (const pause of [true, false]) {
      s.paused = pause;
      for (let i = 0; i < 4; i++) {
        const risk = route !== 1 && i !== route;
        assert.equal(R.disrupts(s, i), risk);
        if (risk) {
          assert.match(danger(i), /^改道<i class="rb-cut"/);
          assert(danger(i).includes(F.jobs[i].name));
          assert(danger(i).includes("中止路书"));
        } else assert.equal(danger(i), "派小队");
      }
    }
    assert.deepEqual(s, start);
    assert.equal(g.advance(s.time + Math.ceil(g.period * 1000)), 1);
  }
  assert.equal(I.current(s), undefined);
});

test("bounties, relics, convoy, bridge and camp all honor the same signed route and report only actual cancellations", () => {
  const C = requireGame("civic"),
    V = requireGame("convoy");
  const scope = {
    Frost: F,
    FrostRoadbook: R,
    FrostCompany: Q,
    FrostQuarry: requireGame("quarry"),
    FrostRelics: requireGame("relics"),
    FrostTalismans: {},
    FrostConvoy: V,
    FrostCivic: C,
    FrostTideworks: requireGame("tideworks"),
    Art: { lockspan: { install() {}, defaults: () => ({}) } },
    document: { getElementById() {}, querySelector() {} },
  };
  const H = ui("bounties", "FrostBounties", scope),
    T = ui("reliquary", "FrostReliquary", scope),
    M = ui("charter", "FrostCharter", scope),
    L = ui("lockyard", "FrostLockyard", scope);
  const tasks = [
    (g, h, d) => H.act(g, { ...H.state(), index: d }, "huntSign", 0, h),
    (g, h, d) => T.act(g, { ...T.state(), index: d }, {}, "digStart", "", h),
    (g, h, d) => {
      const s = g.s;
      s.buildings[0].level = 2;
      assert(C.found(g));
      s.civic.goods.fill(30);
      assert(C.sail(g, V.proposal(s.civic, C.pier(s), d, 1, 1)));
      M.act(g, { ...M.state(), port: d }, "coEscort", 0, h);
    },
    (g, h, d) => {
      let stamps = 0;
      const view = { stampHarbor() { stamps++; } };
      L.act(g, view, L.state(), "lockRoute", String(d), { ...h, wallet() {}, save() {} });
      assert.equal(stamps, 1);
    },
    (g, h, d, c) => c.act(g, c.state(), "campSail", String(d), h),
  ];
  for (const apply of tasks)
    for (const d of [2, 3])
      for (const active of [false, true]) {
        const { g, s, c, events, tools } = setup();
        s.party = 3;
        assert(g.setRoute(2));
        s.tick = 0.52;
        s.paused = true;
        if (active) assert(I.sign(g, 3, [[2, 7]]));
        const original = structuredClone(I.current(s));
        apply(g, tools, d, c);
        const stopped = d !== 2 && active;
        assert.equal(F.route(s), d);
        assert.deepEqual(I.current(s), stopped ? undefined : original);
        assert.equal(
          events.some((x) => x.includes("路书已停")),
          stopped,
        );
        if (d !== 2) assert.equal(s.tick, 0);
      }
});
