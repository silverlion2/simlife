"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  K = require("../../js/frost/knell"),
  T = require("../../js/frost/trail");
const A = require("../../js/frost/arsenal"),
  H = require("../../js/frost/hallmark"),
  Y = require("../../js/frost/heritage");
const B = require("../../js/frost/kits");
const W = require("../../js/frost/wake-log");
const J = require("../../js/frost/journal");
const { sailed, play } = require("./knell-run");
const load = (s) => F.load(JSON.stringify(s), s.time);
test("an old ship gets three silent bells and keeps its ordinary trail and next draw", () => {
  const a = sailed(),
    b = sailed(),
    s = a.s;
  const old = structuredClone(s);
  delete old.saga.bells;
  assert.deepEqual(load(old), s);
  const empty = new F.World(F.initial(0));
  assert(!empty.explore(0, 1, 0));
  const before = JSON.stringify(s);
  for (const bad of [-2, 0.5, 3, null, true, "2", NaN, Infinity]) {
    assert(!a.explore(1, 1, bad));
    assert(!a.explore(bad, 1, 0));
    assert(!a.explore(0, bad, 0));
  }
  assert(!a.explore(0, s.wins[0] + 2, 0));
  assert.equal(JSON.stringify(s), before);
  assert(a.explore(0));
  assert(b.explore(0, 1, 2));
  assert(!a.trail.night);
  assert.equal(a.trail.seed, b.trail.seed);
  assert.deepEqual(a.trail.spans, b.trail.spans);
  assert.equal(a.random(), b.random());
  assert.deepEqual(a.s, b.s);
  for (const key of ["ship", "crest", "kills"]) {
    const q = structuredClone(old);
    (key === "ship" ? q.saga : q.tide)[key] = 0;
    assert(!K.available(q, 0));
  }
});
test("sealed floors use the same linked spans and never route through a missing bridge", () => {
  for (let seed = 0; seed < 140; seed++) {
    const t = T.make(seed % 3, seed * 71);
    t.night = K.create(t, seed % 3);
    assert.equal(t.rooms.filter((r) => r.kind === "light" && r.known).length, 2);
    assert(!K.vaultOpen(t));
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++) {
        const chain = K.route(t, i, j);
        assert.equal(chain[0], i);
        assert.equal(chain.at(-1), j);
        assert.equal(new Set(chain).size, chain.length);
        assert.equal(chain.length, K.route(t, j, i).length);
        for (let k = 1; k < chain.length; k++) {
          const p = t.rooms[chain[k - 1]],
            q = t.rooms[chain[k]];
          assert(p.links.includes(q.id));
          assert(T.line(t, p, q));
        }
      }
  }
});
function board(g, room, dx = 0, dz = 0) {
  const h = g.h;
  h.x = room.x + dx;
  h.z = room.z + dz;
  g.target = g.lock = null;
  assert(T.inside(g.trail, h.x, h.z));
}
function stepUntil(g, condition, cap = 3200) {
  for (let i = 0; i < cap && !g.result && !condition(); i++) g.step(0.025);
  assert(condition(), JSON.stringify([g.time, g.result, g.trail.night.state, g.trail.active]));
}
function clear(g) {
  for (const e of g.enemies) if (e.hp > 0) g.hit(e, 1e8);
  g.step(0.025);
}
test("a retreat across a bridge cannot lock it, a guard can pursue to the rim of a visited floor", () => {
  const g = sailed(78);
  assert(g.explore(1, 1, 2));
  const t = g.trail,
    n = t.night;
  const dock = t.rooms[7],
    exit = t.rooms[dock.links[0]];
  board(g, dock, (exit.x - dock.x) * 0.54, (exit.z - dock.z) * 0.54);
  stepUntil(g, () => n.state === "hunt" && n.next < 0);
  assert.equal(t.active, -1);
  assert.equal(n.node, exit.id);
  assert(!exit.visited);
  board(g, dock, 0, 5.78);
  stepUntil(g, () => n.state === "enter");
  assert.equal(t.active, 7);
  assert.equal(t.last, 7);
  assert(T.inside(t, g.h.x, g.h.z));
  stepUntil(g, () => n.owner);
  const hp = n.owner.hp;
  assert(hp > 0 && n.owner.bellArmor);
  assert(!T.travel(g, exit));
  clear(g);
  assert.equal(t.active, -1);
  assert.equal(t.lamps, 0);
  assert.equal(n.state, "quiet");
  assert.equal(t.visited, 1);
  assert(T.travel(g, exit));
  assert(!n.granted);
  g.finish(true);
  assert(!g.result);
  g.finish(false);
  assert.equal(g.result, "defeat");
  assert.deepEqual(g.s.saga.bells, K.initial());
  g.home();
  assert(g.explore(1, 1, 2));
  const retry = g.trail;
  assert.notEqual(retry.night, n);
  const ledger = JSON.stringify(g.s);
  g.reward(n.owner);
  g.down(n.owner);
  assert.equal(JSON.stringify(g.s), ledger);
  assert(!retry.night.owner);
});
test("the pursuer doesn't open treasure, drink the spring or pay a lamp twice", () => {
  for (const kind of ["spring", "chest", "vault", "light"]) {
    const g = sailed(8);
    assert(g.explore(0, 1, 0));
    const t = g.trail,
      n = t.night,
      r = t.rooms.find((q) => q.kind === kind);
    board(g, r, 0, 3.53);
    g.step(0.025);
    if (kind === "light") clear(g);
    const earned = t.lamps;
    stepUntil(g, () => n.owner);
    if (kind === "light") assert(n.lured && !n.owner.bellArmor && n.owner.stun > 1);
    clear(g);
    assert(!g.result);
    assert.equal(t.lamps, earned);
    assert.equal(r.cleared, kind === "light");
    assert.equal(t.active, -1);
    assert(!t.chest && !t.spring);
    board(g, r);
    g.step(0.025);
    assert.equal(t.chest, kind === "chest");
    assert.equal(t.spring, kind === "spring");
    assert.equal(t.lamps, earned);
    assert.equal(t.active, -1);
  }
});
function fill(g, bags, boxes) {
  for (const [list, count] of [
    [g.s.bag, bags],
    [g.s.kits.chest, boxes],
  ]) {
    list.length = 0;
    while (list.length < count) list.push({ ...A.blank(0), locked: true });
  }
  load(g.s);
}
test("both kinds of last space are held for the chosen piece and an already full port respects locks", () => {
  for (const status of ["bag", "chest", "full"]) {
    const g = sailed(13);
    fill(g, B.carry - Number(status === "bag"), B.capacity - Number(status === "chest"));
    const s = g.s;
    const old = [...s.bag, ...s.kits.chest];
    assert(g.explore(0, 1, 2));
    const t = g.trail,
      n = t.night;
    const lamp = t.rooms.find((r) => r.kind === "light");
    board(g, lamp);
    g.step(0.025);
    clear(g);
    stepUntil(g, () => n.owner);
    clear(g);
    assert.equal(t.lamps, 1);
    assert(n.lured);
    const other = t.rooms.find((r) => r.kind === "light" && r !== lamp);
    board(g, other);
    g.step(0.025);
    clear(g);
    assert(K.vaultOpen(t));
    const spare = g.roll({ ...A.blank(0), tier: 3, base: 390 }, true);
    assert(!["bag", "locker", "replace"].includes(H.delivery(g, spare).path));
    g.collect({ gear: spare, x: 0, z: 0 });
    board(g, t.rooms[1]);
    g.step(0.025);
    g.hit(n.keeper, 1e8);
    assert.equal(n.prize, null);
    assert(!n.granted);
    const kills = s.kills;
    g.reward(n.keeper);
    assert.equal(s.kills, kills);
    g.finish(true);
    assert(!g.result);
    clear(g);
    assert.equal(g.result, "victory");
    assert.equal(n.prize.slot, 8);
    assert.equal(n.prize.imprint.holes, 3);
    assert.equal(s.kits.chest.includes(n.prize), status === "chest");
    assert.equal(s.bag.includes(n.prize), status === "bag");
    assert.equal(g.trophies.includes(n.prize), status !== "full");
    assert.deepEqual(s.fights[0].survey.prize.slice(0, 5), [
      { bag: 1, chest: 2, full: 3 }[status],
      n.prize.tier,
      n.prize.imprint.skin,
      n.prize.base,
      3,
    ]);
    for (const p of old) assert(s.bag.includes(p) || s.kits.chest.includes(p));
    assert.equal(s.bag.length, B.carry);
    assert.equal(s.kits.chest.length, B.capacity);
    assert.deepEqual(load(s), s);
  }
});

test("an expanding front has one swept hit, even for a dash that begins before the bell sounds", () => {
  for (const zone of [0, 1, 2]) {
    const { wind, speed, arc } = K.regions[zone];
    const w = { x: 0, z: 0, zone, wind, speed, arc, angle: 0, turn: 1, age: 0 };
    assert(!K.touch(w, w, w, wind - 0.4, wind - 0.01));
    const from = { x: 0, z: 3 },
      to = { x: 0, z: -3 };
    const start = wind - 0.03,
      end = wind + 0.27;
    const whole = K.touch(w, from, to, start, end);
    assert(whole?.safe);
    assert.equal(K.safe(w, to, whole.age), zone === 2);
    assert(!K.safe(w, { x: 1, z: 0 }, whole.age));
    assert(Math.abs(whole.point.z - K.radius(w, whole.age) - K.rim) < 1e-8);
    for (const hz of [15, 20, 30, 60, 90, 120, 144]) {
      let hit;
      for (let time = start; time < end && !hit; time += 1 / hz) {
        const p = (t) => ({ x: 0, z: 3 - (t - start) * 20 });
        hit = K.touch(w, p(time), p(time + 1 / hz), time, time + 1 / hz);
      }
      assert(Math.abs(hit.age - whole.age) < 1e-8);
      assert(hit.safe);
    }
    const behind = wind + 1 / speed;
    assert(K.touch(w, w, from, behind, behind + 0.08)?.safe);
    assert(!K.touch(w, w, w, behind, behind + 0.08));
    assert(!K.touch(w, { x: 11, z: 0 }, { x: 12, z: 0 }, wind, wind + 0.08));
    assert(!K.touch(w, { x: 2, z: 0 }, { x: 2 + speed, z: 0 }, wind, wind + 1));
    assert.equal(K.aperture(w, wind), 0);
    assert.equal(K.aperture(w, wind - 0.25), 0);
    assert.equal(!!K.aperture(w, 0), zone === 2);
  }
});
test("the three sound patterns and all nine choices complete on real campaign equipment", () => {
  const worn = new Set();
  let parried = 0,
    trapped = 0;
  for (let z = 0; z < 3; z++)
    for (let pick = 0; pick < 3; pick++) {
      const log = [];
      const g = sailed(194 + pick * 37, (kind, msg) => {
        if (kind === "knell") log.push(msg.event);
      });
      const s = g.s;
      const before = structuredClone(s);
      assert(g.explore(z, 1, pick));
      const t = g.trail,
        n = t.night;
      assert(!g.explore(z, 1, pick));
      let last = null,
        calls = 0;
      const outcome = play(g, pick === 2, () => {
        if (n.state === "hunt") {
          // Ignore the barrier that keeps fighters in their own room.
          assert(T.inside({ ...t, active: -1 }, n.x, n.z));
          assert(K.eta(t) >= 0);
          if (last) assert(F.distance(n, last) < 0.224);
          last = { x: n.x, z: n.z };
        }
        if (n.state === "enter") assert.equal(n.room, t.active);
        if (n.tolls > calls) {
          calls++;
          const [a, b] = n.waves;
          assert(a);
          assert.equal(n.waves.length, z === 1 ? 2 : 1);
          if (b) {
            assert(Math.abs(b.angle - a.angle - Math.PI) < 1e-8);
            assert(b.wind > a.wind + 1);
          }
        }
      });
      assert.equal(outcome, "victory");
      assert(log.includes("wake") && log.includes("quiet"));
      assert.equal(log.filter((e) => e === "vow").length, 1);
      parried += Number(log.includes("parry"));
      trapped += Number(log.includes("lamp"));
      assert(n.granted && n.unbound && n.spent && n.bright);
      assert.equal(t.lamps, 2);
      assert.equal(s.saga.recovered[z], 1);
      assert.equal(s.saga.bells.wins[z], 1);
      assert.equal(s.saga.bells.answered[z], 1);
      assert.equal(s.saga.bells.rank[z], 1);
      assert.deepEqual(s.wins, before.wins);
      assert.equal(n.prize.slot, K.regions[z].slots[pick]);
      assert.equal(n.prize.imprint.family, z + 1);
      assert.equal(n.prize.imprint.holes, 3);
      assert(n.prize.soul >= 1 && Y.bySlot[n.prize.slot].school === z);
      assert.equal(g.trophies.filter((p) => p === n.prize).length, 1);
      assert(s.bag.includes(n.prize) || s.kits.chest.includes(n.prize));
      worn.add(n.prize.slot);
      const row = s.fights[0],
        q = row.survey;
      assert.equal(row.mode, 1);
      assert.equal(q.seed, t.seed);
      assert.deepEqual(q.night, [pick, n.returns - n.perfect, n.perfect]);
      assert.deepEqual(q.prize.slice(0, 5), [
        s.bag.includes(n.prize) ? 1 : 2,
        n.prize.tier,
        n.prize.imprint.skin,
        n.prize.base,
        n.prize.imprint.holes,
      ]);
      assert(W.valid(row, A));
      assert.deepEqual(W.trophy(row, A), n.prize);
      assert.equal(W.locate(s, row, A), n.prize);
      const copy = structuredClone(n.prize);
      assert.equal(W.locate({ ...s, bag: [...s.bag, copy] }, row, A), null);
      const port = { equip: [], kits: { chest: [] }, bag: [copy] };
      copy.plus++;
      copy.imprint.dye = 0;
      assert.equal(W.locate(port, row, A), copy);
      copy.imprint.mods[0].roll = (copy.imprint.mods[0].roll + 1) % 101;
      assert.equal(W.locate(port, row, A), null);
      assert.equal(q.events.filter((e) => e[1] === W.codes.arrive).length, t.visited);
      assert.equal(q.events.filter((e) => e[1] === W.codes.vow).length, 1);
      assert.equal(q.events.filter((e) => e[1] === W.codes.quiet).length, 1);
      const how = n.lured ? W.codes.lamp : n.firstParry ? W.codes.parry : W.codes.answer;
      assert(q.events.some((e) => e[1] === how && e[2] === n.room));
      const ticks = W.ticks(q);
      assert(ticks.every((a, i) => i === 0 || a.ms > ticks[i - 1].ms));
      assert.deepEqual(ticks[0].hero, { x: 0, z: T.span });
      assert.deepEqual(ticks[0].bell, { x: t.rooms[1].x, z: t.rooms[1].z });
      assert.equal(ticks.at(-1).bell, null);
      assert.equal(ticks.at(-1).hp, row.frames.at(-1)[1]);
      assert.equal(ticks.at(-1).ms, row.ms);
      const first = W.chart(row, 0).t;
      assert.equal(first.visited, 1);
      assert(!T.vaultOpen(first));
      const { t: end, index } = W.chart(row, row.ms);
      assert.equal(index, q.events.length - 1);
      assert(T.vaultOpen(end));
      assert.deepEqual(end.rooms, t.rooms);
      for (const which of ["hero", "bell"]) {
        const lines = W.strokes(end, ticks, which);
        assert(!lines[0]);
        assert(lines.some(Boolean));
        for (let i = 1; i < lines.length; i++)
          if (lines[i]) assert(T.line(end, ticks[i - 1][which], ticks[i][which]));
      }
      assert(s.laps > before.laps);
      const json = JSON.stringify(s);
      g.finish(true);
      g.reward(n.keeper);
      g.step(0.025);
      g.collect({ gear: n.prize });
      assert.equal(JSON.stringify(s), json);
      g.home();
      assert.deepEqual(load(s), s);
    }
  assert.equal(worn.size, 9);
  assert(trapped >= 3 && parried >= 3);
});
test("no lamp or timed block earns two sockets, and no forged record can light a pier", () => {
  const g = sailed(9),
    s = g.s;
  assert(g.explore(0, 2, 0));
  const t = g.trail,
    n = t.night;
  const guard = t.rooms.find((r) => r.kind === "guard");
  board(g, guard);
  g.step(0.025);
  clear(g);
  stepUntil(g, () => n.waves.length);
  assert(n.owner.bellArmor);
  const w = n.waves[0];
  const bearing = w.angle + Math.PI;
  // Stay in the hostile arc, then let the same front pass a second time.
  let count = 0;
  const hurt = g.hurt.bind(g);
  g.hurt = (power, o, ...args) => {
    if (o === w) count++;
    return hurt(power, o, ...args);
  };
  board(g, w, Math.sin(bearing) * 1.28, Math.cos(bearing) * 1.28);
  stepUntil(g, () => w.spent);
  assert.equal(count, 1);
  board(g, w, Math.sin(bearing) * 2.05, Math.cos(bearing) * 2.05);
  for (let i = 0; i < 6; i++) g.step(0.025);
  assert.equal(count, 1);
  clear(g);
  for (const lamp of t.rooms.filter((r) => r.kind === "light")) {
    board(g, lamp);
    g.step(0.025);
    clear(g);
  }
  board(g, t.rooms[1]);
  g.step(0.025);
  clear(g);
  assert.equal(g.result, "victory");
  assert(!n.unbound && !n.bright);
  assert.equal(n.prize.imprint.holes, 2);
  assert.equal(s.fights[0].survey.prize[4], 2);
  assert(
    !s.fights[0].survey.events.some(([, k]) =>
      [W.codes.answer, W.codes.lamp, W.codes.parry, W.codes.vow].includes(k),
    ),
  );
  assert.deepEqual(s.saga.bells, { wins: [1, 0, 0], rank: [2, 0, 0], answered: [0, 0, 0] });
  load(s);
  for (const [key, value] of [
    ["rank", [0, 0, 0]],
    ["rank", [99, 0, 0]],
    ["wins", [2, 0, 0]],
    ["answered", [2, 0, 0]],
    ["rank", [1, 0]],
    ["wins", null],
    ["answered", [0, 0.5, 0]],
    ["wins", [-1, 0, 0]],
  ]) {
    const copy = structuredClone(s);
    copy.saga.bells[key] = value;
    assert.throws(() => load(copy), /存档/);
  }
  const prior = n.keeper;
  g.home();
  g.down(prior);
  g.reward(prior);
  assert(g.explore(0, 1, 1));
  assert.equal(play(g, true), "victory");
  assert.equal(s.saga.bells.rank[0], 2);
  assert.equal(s.saga.bells.wins[0], 2);
  load(s);
});

test("the bell's first crest honours the dodge and perfect guard at contact before opening its shell", () => {
  const D = require("../../js/frost/fencing");
  for (const hz of [40, 120])
    for (const lead of [0.175, 0.185, 0.415, 0.42]) {
      const g = sailed(17);
      assert(g.explore(1, 1, 0));
      const t = g.trail,
        n = t.night,
        room = t.rooms.find((r) => r.kind === "guard");
      board(g, room);
      g.step(0.025);
      clear(g);
      stepUntil(g, () => n.waves.length === 2);
      const w = n.waves[0];
      const angle = Math.atan2(room.x - w.x, room.z - w.z);
      const x = Math.sin(angle),
        z = Math.cos(angle);
      const defend = lead < 0.2;
      const d = 1.94,
        from = d + (defend ? 0 : 3.96);
      board(g, w, x * from, z * from);
      assert(!K.safe(w, g.h, w.wind));
      const contact = w.wind + (d - K.rim) / w.speed;
      const input = contact - lead;
      while (w.age < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - w.age));
      if (defend) assert(D.guard(g, w));
      else {
        g.direction(-x, -z);
        g.use(4);
        g.direction(0, 0);
      }
      for (let i = 0; i < hz && !w.spent; i++) g.step(1 / hz);
      assert(Math.abs(w.contact - contact) < 1e-8);
      assert.equal(g.parries, Number(lead === 0.415));
      assert.equal(g.art.parried, Number(lead === 0.175));
      assert.equal(n.returns, Number(lead === 0.175));
      assert.equal(n.unbound, lead === 0.175);
    }
});

test("the second peal takes the guide even on a stagger, a lethal shield return still opens a third socket", () => {
  const D = require("../../js/frost/fencing");
  for (const lethal of [false, true]) {
    const signals = [];
    const g = sailed(17, (kind, p) => {
      if (kind === "knell") signals.push(p.event);
    });
    assert(g.explore(1, 1, 0));
    const t = g.trail,
      n = t.night;
    board(
      g,
      t.rooms.find((r) => r.kind === "guard"),
    );
    g.step(0.025);
    clear(g);
    stepUntil(g, () => n.waves.length === 2);
    const [a, b] = n.waves;
    const e = n.owner;
    assert.equal(K.incoming(n), a);
    assert(Math.abs(b.angle - a.angle - Math.PI) < 1e-8);
    const range = 1.54;
    board(g, a, -Math.sin(a.angle) * range, -Math.cos(a.angle) * range);
    const first = a.wind + (range - K.rim) / a.speed;
    stepUntil(g, () => a.age >= first - 0.117);
    assert(!a.spent);
    if (lethal) e.hp = 1;
    assert(D.guard(g, a));
    stepUntil(g, () => a.spent);
    assert(Math.abs(a.contact - first) < 1e-8);
    assert(g.art.parriedAt > 0 && g.art.parriedAt === g.time);
    assert.equal(n.returns, 1);
    assert(n.unbound);
    assert.equal(signals.filter((s) => s === "parry").length, 1);
    if (lethal) {
      assert.equal(n.state, "quiet");
      assert(!K.incoming(n));
      assert.equal(e.hp <= 0, true);
      for (const r of t.rooms.filter((r) => r.kind === "light")) {
        board(g, r);
        g.step(0.025);
        clear(g);
      }
      board(g, t.rooms[1]);
      g.step(0.025);
      clear(g);
      assert.equal(g.result, "victory");
      assert.equal(n.prize.imprint.holes, 3);
      load(g.s);
      const q = g.s.fights[0].survey;
      const returned = q.events.findIndex(([, kind]) => kind === W.codes.parry);
      assert(returned > 0);
      assert.equal(q.events[returned + 1][1], W.codes.quiet);
      assert.equal(q.events[returned][0], q.events[returned + 1][0]);
      assert.equal(q.night[2], 1);
    } else {
      assert.equal(n.state, "duel");
      assert(e.stun > 0);
      assert.equal(K.incoming(n), b);
      assert.equal(b.contact, -1);
      assert(K.safe(b, g.h));
      stepUntil(g, () => b.spent);
      assert.equal(K.incoming(n), undefined);
      assert.equal(n.returns, 2);
      assert.equal(signals.filter((s) => s === "answer").length, 1);
    }
  }
});

test("voyage charts keep the dock, every milestone and the closing step through hours and six entries", () => {
  const g = sailed(766);
  const v = require("../../js/frost/vault")(F, "ledger.path", false);
  const s = g.s;
  s.fights = [];
  // Compress time between observations. Repeated sample thinning may
  // discard an intermediate position, never the arrival or the ending.
  for (let j = 0; j < J.limit; j++) {
    assert(g.explore(0, 1, j % 2 ? j % 3 : -1));
    for (let i = 1; i < 2880; i++) {
      g.time = i * 7.5;
      J.mark(g);
    }
    g.time += 0.01;
    g.h.hp = 0;
    g.finish(false);
    const r = s.fights[0];
    assert.equal(r.result, 0);
    assert.equal(s.fights.length, j + 1);
    const q = r.survey;
    assert.equal(!!q.night, !!(j % 2));
    assert.equal(q.prize, undefined);
    assert(q.samples.length <= W.capacity && q.samples.length >= W.capacity / 2);
    assert.equal(q.samples[0][0], 0);
    const ticks = W.ticks(q);
    assert.equal(ticks[0].hp, 100);
    assert.equal(ticks.at(-1).hp, 0);
    assert.equal(ticks.at(-1).ms, r.ms);
    assert.equal(r.ms, Math.round(g.time * 1000));
    assert.equal(!!ticks[0].bell, !!(j % 2));
    g.home();
  }
  assert.equal(J.similar(s.fights, 0), 2);
  assert.equal(J.similar(s.fights, 1), 3);
  assert.equal(J.similar(s.fights, 5), -1);
  // Stress the portable budget at the exact limit with a locked bag
  // and chest. Keep the last real tick of every chart.
  fill(g, B.carry, B.capacity);
  for (const row of s.fights) {
    const a = row.survey.samples;
    while (a.length < W.capacity) a.splice(1, 0, [W.capacity - a.length, a[0][1]]);
  }
  const bytes = v.pack(s);
  assert(Buffer.byteLength(bytes) <= v.maxBytes);
  assert.deepEqual(v.read(bytes, s.time), s);
  const prior = structuredClone(s);
  for (const row of prior.fights) delete row.survey;
  assert.deepEqual(load(prior), prior);
});

test("only coherent room, bell, life and award records pass the normal save reader", () => {
  const g = sailed(622);
  assert(g.explore(1, 1, 1));
  assert.equal(play(g, true), "victory");
  g.home();
  const s = g.s;
  const r = s.fights[0];
  assert(r.survey.prize);
  assert.deepEqual(load(s), s);
  const invalid = [
    (q, r) => (r.mode = 0),
    (q, r) => (r.result = 0),
    (q) => (q.seed = 2 ** 32),
    (q) => (q.events[0][2] = 2),
    (q) => (q.events[1][0] = -1),
    (q) => q.events.splice(1, 0, q.events[0]),
    (q) => q.events.at(-1)[0]++,
    (q) => q.events.pop(),
    (q) => (q.events.find((e) => e[1] === W.codes.quiet)[2] = 9),
    (q) =>
      q.events.splice(
        q.events.findIndex((e) => e[1] === W.codes.encounter),
        1,
      ),
    (q) => (q.samples[0][0] = 1),
    (q) => (q.samples[0][1] = 0),
    (q) => (q.samples[0][1] = 2 ** 51),
    (q) => (q.samples[1][1] = q.samples[0][1] + 27),
    (q) => q.samples.at(-1)[1]--,
    (q) => q.samples.pop(),
    (q) => q.samples.push(q.samples.at(-1)),
    (q) => (q.samples = Array(W.capacity + 1).fill([0, 1])),
    (q) => (q.prize[0] = 0),
    (q) => (q.prize[1] = 4),
    (q) => (q.prize[2] = 99),
    (q) => (q.prize[3] = -1),
    (q) => (q.prize[4] = 2),
    (q) => (q.prize[5] = 101),
    (q) => (q.prize[10] = 9),
    (q) => (q.prize[11] = null),
    (q) => (q.prize[14] = q.prize[11]),
    (q) => (q.prize[15] = 0),
    (q) => (q.prize[16] = 101),
    (q) => q.prize.pop(),
    (q) => (q.night[0] = 3),
    (q, r) => (q.night[2] = r.parries + 1),
    (q) => delete q.night,
    (q) => delete q.prize,
    (q) => (q.extra = "text"),
    (q, r) => (r.survey = null),
  ];
  for (const mutate of invalid) {
    const bad = structuredClone(r);
    mutate(bad.survey, bad);
    assert.equal(J.valid([bad]), false, String(mutate));
    assert.throws(() => load({ ...s, fights: [bad] }), /存档/, String(mutate));
  }
});
