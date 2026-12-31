"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  J = require("../../js/frost/journal"),
  K = require("../../js/frost/fencing"),
  D = require("../../js/frost/delve"),
  A = require("../../js/frost/arsenal");
const { start } = require("./descent");
function instance() {
  const s = F.initial(1),
    saved = [];
  const g = new F.World(
    s,
    (type) => {
      if (type === "end") saved.push(JSON.stringify(s));
    },
    () => 0.54,
  );
  assert(g.enter(0));
  g.intro = 0;
  return { s, g, saved };
}
test("submillimetre blocks keep the same signed coordinates before and after saving", () => {
  const { g } = instance();
  for (const [x, y, dx, dy] of [
    [-0.00048, -0.4732, 0, -473],
    [0.00029, -0.00049, 0, 0],
    [-0.00051, 0.0005, -1, 1],
    [-0.002, 0.013, -2, 13],
  ]) {
    g.art.block = { shield: 0, stop: { x, y } };
    J.deflect(g, 0);
    const row = g.trace.guard.strikes.at(-1);
    assert.deepEqual(row, JSON.parse(JSON.stringify(row)));
    assert.deepEqual(row.slice(3, 5), [dx, dy]);
  }
});

test("the saved receipt precedes the outcome notification and survives retries, reloads and refits", () => {
  const { s, g, saved } = instance();
  g.step(0.02);
  const e = g.enemies[0];
  e.hp = e.max = 10000;
  g.hit(e, 103, "blade");
  g.hurt(27);
  g.step(0.031);
  g.hurt(4);
  g.finish(true);
  const r = s.fights[0];
  assert.equal(r.grip, 0);
  assert.equal(r.result, 1);
  assert.equal(J.total(r), 10000 - e.hp);
  assert.equal(J.loss(r), 27);
  assert.equal(r.last, 27);
  assert.equal(saved.length, 1);
  assert.equal(Object.hasOwn(r, "equip"), false);
  assert.deepEqual(F.load(saved[0], 1), s);
  g.tally.dealt[0] += 100;
  g.trace.frames[0][1] = 15;
  assert.deepEqual(F.load(saved[0], 1), s);
  g.finish(false);
  assert.equal(s.fights.length, 1);
  g.home();
  assert(A.refit(g, 0, 2, 0));
  assert.equal(r.grip, 0);
  assert(g.enter(0));
  g.hurt(1e6);
  const dead = s.fights[0];
  assert.equal(dead.grip, 2);
  assert.equal(dead.result, 0);
  assert.equal(dead.frames.at(-1)[1], 0);
  assert.equal(dead.last, dead.life);
  assert.equal(J.similar(s.fights, 0), 1);
  assert.equal(J.similar(s.fights, 1), -1);
  assert.deepEqual(F.load(JSON.stringify(s), 1), s);
});
test("a long battle down-samples cumulative endpoints without losing hits, breaks or weapon changes", () => {
  const { s, g } = instance();
  let max = 0;
  for (let k = 0; k <= 20480; k++) {
    g.time = k * 0.125;
    if (k === 8200) s.equip[0] = A.styled(s.equip[0], 5, 1);
    if (k % 53 === 0) g.tally.dealt[k % 4] += 17;
    if (k % 79 === 0) g.tally.wounds[k % 4] += 7;
    if (k % 123 === 0) g.breaks++;
    if (k % 177 === 0) {
      g.tally.gaps++;
      g.tally.hits++;
    }
    J.mark(g);
    max = Math.max(max, g.trace.frames.length);
  }
  g.tally.dealt[1] += 205;
  g.tally.hits++;
  g.h.hp = 7;
  g.finish(false);
  const r = s.fights[0],
    frames = r.frames.map((_, i) => J.slice(r, i));
  assert.equal(r.ms, 2560000);
  assert.equal(max, J.capacity);
  assert(frames.length <= max);
  assert.equal(frames.at(-1).end, r.ms);
  assert.equal(frames.at(-1).grip, 5);
  assert.equal(frames[0].grip, 0);
  const value = (k) => frames.reduce((n, row) => n + row[k], 0);
  for (const [key, count] of Object.entries({
    dealt: J.total(r),
    wounds: J.loss(r),
    breaks: g.breaks,
    gaps: g.tally.gaps,
  }))
    assert.equal(value(key), count, key);
  assert.equal(
    J.total(r),
    g.tally.dealt.reduce((a, b) => a + b, 0),
  );
  assert.equal(J.dps(r), Math.round(J.total(r) / 2560));
  assert.equal(frames.at(-1).hp, Math.round((7 * 100) / r.life));
  assert.equal(J.slice(r, 49), null);
  assert(JSON.stringify(r).length < 3500);
  assert(J.valid(s.fights));
});
test("a partial last sample can include a lethal wound exactly at a compaction boundary", () => {
  for (const step of [39, 40, 41, 75, 76, 80, 81]) {
    const { g, s } = instance();
    for (let i = 0; i <= step; i++) {
      g.time = i * 0.5;
      J.mark(g);
    }
    g.hurt(1e5);
    const r = s.fights[0];
    assert.equal(r.frames.at(-1)[1], 0);
    assert.equal(r.frames.at(-1)[3], r.life);
    assert.equal(r.frames.at(-1)[0], step * 500);
    assert.equal(J.loss(r), r.last);
    assert(J.valid(s.fights));
  }
});
test("practice, cancelled sorties and idle squad receipts never evict a real outing", () => {
  const { g, s } = instance();
  for (let k = 1; k <= 8; k++) {
    g.time = k;
    g.finish(true);
    g.home();
    assert(g.enter(0));
  }
  g.step(0.01);
  g.home();
  const expected = [8000, 7000, 6000, 5000, 4000, 3000];
  assert.deepEqual(
    s.fights.map((r) => r.ms),
    expected,
  );
  assert(K.practice(g, 0, 0));
  g.step(0.05);
  g.hit(g.enemies[0], 1e9, "blade");
  g.finish(true);
  g.finish(false);
  g.home();
  assert.equal(g.trace.frames.length, 0);
  assert.deepEqual(
    s.fights.map((r) => r.ms),
    expected,
  );
  const raw = JSON.stringify(s);
  assert.deepEqual(F.load(raw, s.time + 3600e3).fights, s.fights);
  assert.equal(J.similar(s.fights, -1), -1);
  assert.equal(
    J.similar([s.fights[0], { ...s.fights[1], mode: 1 }, { ...s.fights[1], tier: 3 }, s.fights[2]], 0),
    3,
  );
});
test("retreat and defeat in the drowned district preserve the actual wax and never count as victories", () => {
  for (const retreat of [true, false]) {
    const g = start(7, 5);
    assert(D.camp(g));
    const d = g.delve;
    d.cargo = 11;
    g.finish(true);
    assert.equal(g.s.fights.length, 0);
    d.freight[0].hp = 0;
    if (retreat) assert(D.retreat(g));
    else g.hurt(1e6);
    const r = g.s.fights[0];
    assert.equal(r.mode, 5);
    assert.equal(r.result, retreat ? 2 : 0);
    assert.equal(r.cargo, 1);
    assert.equal(r.wax, retreat ? 11 : 0);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});
test("old campaigns gain an empty journal and malformed numeric or timeline data is rejected", () => {
  const { g, s } = instance();
  const old = structuredClone(s);
  delete old.fights;
  assert.deepEqual(F.load(JSON.stringify(old), 1).fights, []);
  g.time = 1;
  J.mark(g);
  g.time = 2;
  g.finish(true);
  const r = s.fights[0];
  for (const change of [
    (f) => f.push(...Array(7).fill(r)),
    (f) => (f[0].result = 2),
    (f) => (f[0].band = 6),
    (f) => (f[0].grip = 7),
    (f) => (f[0].zone = 9),
    (f) => (f[0].mode = 11),
    (f) => (f[0].life = -1),
    (f) => (f[0].gold = "<u>bad</u>"),
    (f) => (f[0].gear = 0.2),
    (f) => (f[0].suit[1][1] = 6),
    (f) => (f[0].suit[0][1] = 1),
    (f) => f[0].suit[2].push(100),
    (f) => (f[0].suit[8][9] = 2),
    (f) => (f[0].info = "rewards"),
    (f) => delete f[0].wax,
    (f) => f[0].frames.push([1002, 1, 1]),
    (f) => (f[0].frames[0][1] = 101),
    (f) => (f[0].frames[0][6] = 7),
    (f) => (f[0].frames[0][2] = 8),
    (f) => (f[0].frames[0][0] = 2001),
    (f) => (f[0].dealt[3] = 1),
    (f) => f[0].wounds.pop(),
    (f) => (f[0].frames = Array(41).fill(r.frames[0])),
    (f) => (f[0].frames.at(-1)[3] = 150),
    (f) => (f[0].ms = 2100),
  ]) {
    const copy = structuredClone(s);
    change(copy.fights);
    assert.throws(() => F.load(JSON.stringify(copy), 1), /存档格式/, String(change));
  }
});

test("six real sorties, a full backpack and seventy-two rolled storage pieces stay inside the portable limit", () => {
  const K = require("../../js/frost/kits");
  const vault = require("../../js/frost/vault")(F, "round.journal", false);
  const g = require("./metropolis").metropolis();
  const s = g.s;
  assert.equal(s.fights.length, J.limit);
  assert(g.enter(4));
  for (const [store, max] of [
    [s.bag, K.carry],
    [s.kits.chest, K.capacity],
  ]) {
    while (store.length < max) {
      const i = store.length,
        slot = i % A.slots.length;
      const gear = g.roll({ ...A.blank(slot), tier: 3, plus: 20, base: 3100 + i, locked: true }, true);
      gear.imprint.holes = 3;
      gear.imprint.stones = [1, 2, 3];
      gear.imprint.forged = true;
      gear.imprint.polish = i % 5;
      assert(A.validItem(gear));
      store.push(gear);
    }
    assert.equal(store.length, max);
  }
  g.home();
  const body = vault.pack(s);
  const bytes = Buffer.byteLength(body);
  assert(bytes <= vault.maxBytes, `${bytes} exceeds ${vault.maxBytes}`);
  assert.deepEqual(vault.read(body, s.time), s);
  const stores = new Map();
  const memory = {
    getItem: (k) => stores.get(k) ?? null,
    setItem: (k, v) => stores.set(k, v),
    removeItem: (k) => stores.delete(k),
  };
  const fresh = F.initial(s.time);
  const next = vault.replace(memory, fresh, s, s.time);
  assert.deepEqual(next.data.fights, []);
  assert.deepEqual(vault.prior(memory, s.time), s);
});

// Resolve real staff bolts, including the wrist pose and the shield
// solver, before inspecting the persisted ledger.
function launched(hz) {
  const M = require("../../js/frost/missiles");
  const B = require("../../js/frost/brace");
  const s = F.initial(351);
  let block;
  s.stock[3] = 1;
  const g = new F.World(
    s,
    (kind, p) => {
      if (kind === "deflect") block = p.block;
    },
    () => 0.74,
  );
  assert(A.refit(g, 9, 2, 1));
  assert(A.temper(g, 9, "edging", 1));
  assert(g.enter(0));
  const e = g.enemies[0];
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  Object.assign(e, { x: 0, z: 5.303, angle: Math.PI, kind: 1, stun: 28, cool: 27 });
  g.enemies = [e];
  assert(K.guard(g, e, "Shift"));
  for (let j = 0; j < hz / 2; j++) g.step(1 / hz);
  const wind = M.channel(g, e);
  wind.t = 0;
  M.loose(g, e, wind);
  for (let j = 0; j < hz; j++) g.step(1 / hz);
  assert(block?.stop);
  B.release(g);
  g.finish(false);
  return { s, g, block, r: s.fights[0] };
}
test("physical deflections keep actual board coordinates, impulse, arm cost and final life loss across clocks", () => {
  for (const hz of [24, 40, 60, 120]) {
    const { s, g, block, r } = launched(hz);
    const q = r.guard;
    assert.equal(q.full, 1);
    assert.equal(q.steady, 1);
    assert.equal(q.held, 1235);
    assert.equal(q.raised, 0);
    assert.equal(q.hits, 1);
    assert.equal(q.strikes.length, 1);
    assert.equal(q.effort, Math.round(10 * g.art.brace.spent));
    const p = J.readPoint(q.strikes[0]);
    assert.equal(p.skin, 2);
    assert.equal(p.edge, 1);
    assert.equal(p.area, 0);
    assert.equal(p.x, Math.round(1000 * block.stop.x));
    assert.equal(p.y, Math.round(1000 * block.stop.y));
    assert.equal(p.speed, Math.round(100 * block.speed));
    assert.equal(p.paid, 10 * block.paid);
    assert.equal(p.harm, J.loss(r));
    assert.equal(p.harm, 4);
    assert.equal(p.source, 1);
    assert.equal(p.style, 2);
    g.trace.guard.strikes[0][1] = 1;
    block.stop.x = 0;
    assert.equal(q.strikes[0][1], 2);
    assert.deepEqual(F.load(JSON.stringify(s), s.time).fights, [r]);
  }
});
test("the capture window keeps the newest measured contacts and ignores angle-only responses", () => {
  const G = require("../../js/frost/guardface");
  const s = F.initial(531);
  s.stock[3] = 1;
  const g = new F.World(
    s,
    () => {},
    () => 0.74,
  );
  assert(A.temper(g, 9, "edging", 2));
  assert(g.enter(0));
  const aim = { x: g.h.x, z: g.h.z - 6 };
  const board = G.proof(0, 2, G.gauges[0][1]);
  assert.equal(board.edging, 2);
  const n = J.pointLimit + 12;
  for (let k = 0; k < n + 1; k++) {
    g.time = 2 * k;
    g.art.defense = 0;
    g.h.inv = 0;
    assert(K.guard(g, aim));
    g.hurt(18, k === n ? aim : { ...aim, board }, "missile");
  }
  g.finish(false);
  const r = s.fights[0],
    q = r.guard;
  assert.equal(q.full, n + 1);
  assert.equal(r.parries, n + 1);
  assert.deepEqual(r.edging, [2, n]);
  assert.equal(q.hits, n);
  assert.equal(q.strikes.length, J.pointLimit);
  assert.equal(q.strikes[0][0], (n - J.pointLimit) * 2000);
  assert.equal(q.strikes.at(-1)[0], (n - 1) * 2000);
  assert(q.strikes.every((a) => a[5] === 2 && a[6] === 0 && a[11] === 0));
  assert.deepEqual(F.load(JSON.stringify(s), s.time).fights, [r]);
});
test("a held high guard records its cost through a fatigue break with no invented contacts", () => {
  const B = require("../../js/frost/brace");
  for (const hz of [24, 40, 60, 120]) {
    const { s, g } = instance();
    g.intro = 10;
    assert(K.guard(g, null, "Shift"));
    assert(B.adjust(g, true));
    for (let j = 0; j < 6 * hz; j++) g.step(1 / hz);
    g.finish(false);
    const q = s.fights[0].guard;
    assert(q.held > 2000 && q.held < 5000);
    assert(Math.abs(q.held - q.raised - 92) <= 1);
    assert.equal(q.effort, Math.round(B.capacity(g.attributes) * 10));
    assert.equal(q.tired, 1);
    assert.deepEqual(q.strikes, []);
  }
});
test("classical receipts survive export while strike locations and extra fields are bounded", () => {
  const { s, r } = launched(60);
  const old = structuredClone(s);
  delete old.fights[0].guard;
  assert.deepEqual(F.load(JSON.stringify(old), s.time), old);
  for (const change of [
    (q) => (q.info = "bad"),
    (q) => (q.steady = 2),
    (q) => (q.hits = 3),
    (q) => (q.full = 4),
    (q) => (q.effort = -1),
    (q) => (q.raised = q.held + 1),
    (q) => (q.held = r.ms + 1),
    (q) => q.strikes[0].pop(),
    (q) => (q.strikes[0][0] = r.ms + 1),
    (q) => (q.strikes[0][1] = 3),
    (q) => (q.strikes[0][2] = 10),
    (q) => (q.strikes[0][3] = 611),
    (q) => (q.strikes[0][4] = -841),
    (q) => (q.strikes[0][5] = 2),
    (q) => (q.strikes[0][6] = 0),
    (q) => (q.strikes[0][7] = "/"),
    (q) => (q.strikes[0][8] = -1),
    (q) => (q.strikes[0][9] = 861),
    (q) => (q.strikes[0][10] = 2),
    (q) => (q.strikes[0][11] = 0.25),
  ]) {
    const copy = structuredClone(s);
    change(copy.fights[0].guard);
    assert.throws(() => F.load(JSON.stringify(copy), s.time), /存档格式/, String(change));
  }
  assert(!J.valid([{ ...r, wall: {} }]));
});
test("a companion and a three-gate defence survive changing the active beast and cannot inject extra rewards", () => {
  const { metropolis } = require("./metropolis");
  const H = require("../../js/frost/quarry");
  const g = metropolis(),
    s = g.s;
  require("./vigil").prepare(g);
  const records = structuredClone(s.fights);
  assert(H.equip(g, -1));
  g.recall();
  assert(!g.pet);
  assert.deepEqual(F.load(JSON.stringify(s), s.time).fights, records);
  const r = records[2];
  assert.equal(r.mode, 3);
  assert.equal(r.pact[0], 3);
  assert(r.pact[3] > 0 && r.pact[4] > 0 && r.pact[5] > 0);
  assert(r.wall.damage > 0 && r.wall.shots > 0);
  assert.equal(r.wall.gates.length, 3);
  assert.equal(r.wall.bolts.length, 3);
  const [west, middle, east] = r.wall.bolts;
  assert(west && west[0] === 0 && west[1] > 0 && west[2] > 0 && west[4] > 0);
  assert(!middle && !east);
  const older = structuredClone(r);
  delete older.wall.bolts;
  assert(J.valid([older]));
  for (const change of [
    (x) => (x.pact[0] = 4),
    (x) => (x.pact[0] = 1),
    (x) => (x.pact[1] = 0),
    (x) => (x.pact[2] = 2),
    (x) => (x.pact[3] = 1.5),
    (x) => (x.pact[4] = x.hits + 1),
    (x) => (x.pact[5] = x.absorbed + 1),
    (x) => x.pact.push(4),
    (x) => x.wall.gates.pop(),
    (x) => (x.wall.gates[0][2] = x.wall.gates[0][3] + 1),
    (x) => (x.wall.gates[1][0] = 4),
    (x) => (x.wall.gates[2][1] = 0),
    (x) => (x.wall.repairs = -1),
    (x) => x.wall.bolts.pop(),
    (x) => (x.wall.bolts[0] = null),
    (x) => (x.wall.bolts[0][0] = 3),
    (x) => (x.wall.bolts[0][1] = x.wall.shots + 1),
    (x) => (x.wall.bolts[0][2] = x.wall.bolts[0][1] + 1),
    (x) => (x.wall.bolts[0][3] = 1),
    (x) => (x.wall.bolts[0][4] = x.wall.damage + 1),
    (x) => (x.wall.bolts[0][5] = 1),
    (x) => (x.wall.bolts[0][6] = 750),
    (x) => (x.wall.bolts[1] = x.wall.bolts[0]),
    (x) => (x.wall.bolts[2] = []),
    (x) => (x.wall.shells = 3),
    (x) => delete x.wall,
    (x) => delete x.guard,
  ]) {
    const copy = structuredClone(r);
    change(copy);
    assert(!J.valid([copy]), String(change));
  }
});
