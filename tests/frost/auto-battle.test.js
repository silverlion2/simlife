"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const C = require("../../js/frost/channel");
const A = require("../../js/frost/auto-battle");
const { run } = require("./homecoming");
const { play, campaign } = require("./auto-battle-sweep");
const enter = (seek = true, emit) => {
  const g = run(1, undefined, emit);
  assert(g.enter(0, 1, -1, seek));
  return g;
};
function next(g, dt = 0.025) {
  A.step(g);
  g.step(dt);
  g.advance(g.s.time + dt * 1000);
}
test("a single encounter owns its orders, never the campaign, the next hero or a special activity", () => {
  const g = run();
  assert(!A.available(g));
  assert(!A.start(g));
  assert(g.roam());
  assert(!A.start(g));
  g.home();
  assert(D.practice(g, 0, 0));
  assert(!A.start(g));
  g.home();
  const s = campaign(),
    t = run(11, s);
  assert(t.explore(0));
  assert(!A.start(t));
  assert(g.enter(0));
  assert(A.start(g));
  assert(!A.start(g));
  const old = g.h;
  g.home();
  assert(g.enter(0));
  assert.notEqual(old, g.h);
  A.step(g);
  assert(!A.current(g));
  assert(!g.target);
  assert(!g.art.held);
  assert.equal(g.time, 0);
});
test("validated preferences are copied and cannot supply stats or an invalid action", () => {
  assert.deepEqual(A.settings(null), A.defaults());
  const settings = { medicine: 0, mode: 4, aid: false, guard: "yes", dodge: null, power: 999, light: true };
  assert.deepEqual(A.settings(settings), { ...A.defaults(), aid: false, medicine: 0 });
  assert.deepEqual(A.settings({ guard: 0, mode: 1.5, medicine: -1 }), A.defaults());
  const g = enter(),
    save = structuredClone(g.s);
  assert(A.start(g, settings));
  settings.medicine = 1;
  assert.equal(A.current(g).options.medicine, 0);
  assert.deepEqual(g.s, save);
  const before = structuredClone(g.h);
  A.step(g);
  const active = A.current(g);
  assert(Math.hypot(g.move.x, g.move.z) > 0.95);
  for (let i = 0; i < 80; i++) A.step(g);
  assert.equal(active.decisions, 1);
  assert.deepEqual(g.h, before);
  assert(A.stop(g));
  assert(!A.stop(g));
  assert.deepEqual(g.move, { x: 0, z: 0 });
  assert(!g.lock && !g.target);
  assert.deepEqual(g.s, save);
});
test("never steal a held input or release assisted steel after a takeover", () => {
  const g = enter(false);
  assert(C.begin(g, 1, "KeyQ"));
  assert(!A.start(g));
  assert(C.active(g).held);
  C.clear(g);
  assert(D.wind(g));
  assert(!A.start(g));
  assert(g.art.held);
  D.cancel(g);
  assert(D.guard(g, null, "ShiftLeft"));
  assert(!A.start(g));
  D.lower(g);
  assert(A.start(g, { mode: 1 }));
  for (let i = 0; i < 440 && !g.art.held; i++) next(g);
  assert(g.art.held);
  const valor = g.art.valor;
  assert(A.stop(g));
  assert(!g.art.held);
  for (let i = 0; i < 48; i++) next(g);
  assert.equal(g.art.held, false);
  assert(g.art.valor >= valor);
  assert.equal(g.art.released, 0);
});
test("the heal threshold uses carried flasks, respects disabled medicine and normal cooldown", () => {
  for (const [medicine, fraction, use] of [
    [0, 0.1, false],
    [1, 0.31, false],
    [1, 0.3, true],
    [2, 0.45, true],
    [2, 0.46, false],
    [3, 0.6, true],
  ]) {
    const g = enter();
    g.h.hp = g.attributes.hp * fraction;
    const before = g.h.pots,
      health = g.h.hp;
    assert(A.start(g, { medicine }));
    A.step(g);
    assert.equal(A.current(g).potions, +use);
    assert.equal(g.h.pots, before - Number(use));
    assert.equal(g.h.hp > health, use);
    if (use) {
      assert(g.h.cd[5] > 0);
      g.h.hp = health;
      for (let n = 0; n < 5; n++) next(g);
      assert.equal(g.h.pots, before - 1);
    }
  }
});
test("telegraphed danger can trigger the same dash, never a spent or invulnerable hit", () => {
  for (const [dodge, spent, inv, expected] of [
    [true, false, 0, true],
    [true, true, 0, false],
    [false, false, 0, false],
    [true, false, 0.31, false],
  ]) {
    const g = enter();
    const p = { x: g.h.x, z: g.h.z, r: 2, t: 0.12, spent };
    g.danger.push(p);
    g.h.inv = inv;
    assert(A.start(g, { dodge }));
    A.step(g);
    assert.equal(g.h.dash > 0, expected);
    assert.equal(A.current(g).dodged, +expected);
    assert.equal(g.h.cd[4] > 0, expected);
    assert.equal(p.t, 0.12);
  }
});
test("an approaching narrow ring can be timed before its edge reaches the hero", () => {
  const g = enter();
  const p = { shape: "ring", x: g.h.x, z: g.h.z - 3.9, r: 8, t: 0.79, max: 2 };
  assert(!F.dangerAt(p, g.h));
  assert(F.dangerAt({ ...p, t: p.t - 0.17 }, g.h));
  g.danger.push(p);
  assert(A.start(g));
  A.step(g);
  assert(g.h.dash > 0);
});
test("each tactic uses a different legal action set and leaves simultaneous expedition loot intact", () => {
  for (let mode = 0; mode < 4; mode++) {
    const events = [];
    const g = enter(true, (event, data) => events.push([event, event === "gather" ? data.id : null]));
    const equip = structuredClone(g.s.equip),
      start = g.s.company.wins[0];
    assert(A.start(g, { mode }));
    for (let i = 0; i < 3200 && !g.result; i++) next(g);
    const n = (evt) => events.filter(([e]) => e === evt).length;
    const spells = new Set(events.filter(([e]) => e === "gather").map(([, id]) => id));
    assert.equal(g.result, "victory");
    assert.equal(n("end"), 1);
    assert.equal(n("wave"), 3);
    assert.equal(n("kindle"), 2);
    assert.equal(g.s.kindling.best[0], 1);
    assert.equal(g.s.wins[0], 1);
    assert(n("loot") > 0);
    assert(g.s.company.wins[0] > start);
    assert.equal(n("warArt") > 0, mode < 2);
    assert.equal(spells.has(2), mode === 0 || mode === 2);
    assert.equal(spells.has(3), mode === 0 || mode === 2);
    if (mode === 3) assert.equal(spells.size, 0);
    assert.deepEqual(g.s.equip, equip);
    for (let i = 0; i < 20; i++) A.step(g);
    assert(!A.current(g));
    assert(!A.start(g));
    assert.equal(n("end"), 1);
  }
});
test("seven distinct weapon forms can clear from an empty harbor with or without the light objective", () => {
  const start = F.initial(0),
    same = structuredClone(start);
  for (let weapon = 0; weapon < 7; weapon++) {
    const r = play(start, 0, weapon, 17, { hz: weapon % 2 ? 60 : 30 });
    assert.equal(r.end, "victory");
    assert.equal(r.lights, 2);
    assert(r.stuck < 6);
    const q = play(start, 0, weapon, 23, { light: false });
    assert.equal(q.end, "victory");
    assert.equal(q.lights, undefined);
  }
  assert.deepEqual(start, same);
});
test("all five ordinary maps finish, including both timed reflections, without a reinforced save", () => {
  const s = campaign();
  const before = structuredClone(s);
  for (let z = 0; z < 5; z++) {
    const r = play(s, z, z, 3, { rank: 2 });
    assert.equal(r.end, "victory", JSON.stringify(r));
    if (z < 3) assert.equal(r.lights, 2);
    if (z === 4) assert(r.dodge > 0);
  }
  assert.deepEqual(s, before);
});

test("F9 measures each strategy on the combat clock, including a human gap and a second handover", () => {
  const Log = require("../../js/frost/order-log");
  const g = enter();
  const ms = () => Math.round(1000 * g.time),
    frames = (n) => {
      for (let i = 0; i < n; i++) next(g, 1 / 144);
    };
  frames(3);
  const start = ms();
  assert(A.start(g, { mode: 3 }));
  frames(5);
  const switchAt = ms();
  assert(A.revise(g, { mode: 2 }));
  frames(8);
  const release = ms();
  assert(A.stop(g));
  const closed = Log.receipt(g);
  assert.deepEqual(closed.ms, [0, 0, release - switchAt, switchAt - start]);
  assert.equal(closed.last, release);
  frames(17);
  assert.deepEqual(Log.receipt(g), closed);
  const second = ms();
  assert(A.start(g, { mode: 1 }));
  for (let i = 0; i < 45; i++) {
    frames(1);
    assert(A.revise(g, { mode: 1 }));
  }
  const last = ms();
  assert(A.stop(g));
  assert(A.start(g));
  for (let i = 0; i < 2400 && !g.result; i++) next(g);
  assert.equal(g.result, "victory");
  const r = g.s.fights[0],
    o = r.orders;
  assert.deepEqual(o.ms, [r.ms - last, last - second, release - switchAt, switchAt - start]);
  assert.equal(o.taken, 2);
  assert.equal(o.last, last);
  assert.equal(Log.total(o), r.ms - start - (second - release));
  assert.equal(o.raised >= 1, true);
  assert.deepEqual(o, Log.receipt(g));
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time).fights[0].orders, o);
  g.home();
  assert.equal(Log.receipt(g), undefined);
  assert.equal(A.current(g), null);
  assert(g.enter(0));
  assert.equal(Log.receipt(g), undefined);
  assert(!A.revise(g, { mode: 2 }));
});

test("F9 rejects impossible durations, unknown data, wrong activities and invalid actions", () => {
  const J = require("../../js/frost/journal");
  const g = enter();
  assert(A.start(g));
  for (let i = 0; i < 2400 && !g.result; i++) next(g);
  const r = g.s.fights[0];
  assert(J.valid([r]));
  const older = structuredClone(r);
  delete older.orders;
  assert(J.valid([older]));
  for (const overwrite of [
    { ms: [1, 1, 1, r.ms] },
    { ms: [-1, 1, 0, 0] },
    { ms: [0.1, 2, 3, 4] },
    { ms: [1, 1, 1] },
    { ms: [0, 0, 0, 0] },
    { taken: -1 },
    { last: 1, taken: 0 },
    { last: r.ms + 1, taken: 1 },
    { raised: 1e12 },
    { potions: "3" },
    { bonus: 300 },
    { signals: false },
  ]) {
    const bad = { ...r, orders: { ...r.orders, ...overwrite } };
    assert(!J.valid([bad]), JSON.stringify(overwrite));
    const save = { ...g.s, fights: [bad] };
    assert.throws(() => F.load(JSON.stringify(save), g.s.time));
  }
  assert(!J.valid([{ ...r, orders: null }]));
  assert(!J.valid([{ ...r, mode: 1 }]));
  assert(J.valid([{ ...older, mode: 1 }]));
});

test("losing a battle stops the input driver and grants no unearned victory or light record", () => {
  const g = enter();
  assert(A.start(g, { medicine: 0 }));
  for (let n = 0; n < 6; n++) next(g);
  const stamp = g.s.time;
  g.hurt(g.attributes.hp * 100, g.enemies[0], "spell");
  for (let i = 0; i < 12 && !g.result; i++) next(g);
  assert.equal(g.result, "defeat");
  assert(!A.current(g));
  assert(!A.start(g));
  assert.equal(g.s.fights[0].result, 0);
  assert(g.s.fights[0].orders.ms[0] > 0);
  assert.deepEqual(g.s.wins, [0, 0, 0]);
  assert.deepEqual(g.s.kindling.best, [0, 0, 0]);
  const stock = g.s.stock.slice();
  for (let n = 0; n < 40; n++) A.step(g);
  assert.deepEqual(g.s.stock, stock);
  assert(g.s.time >= stamp);
});
