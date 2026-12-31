"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { run } = require("./homecoming");
const { journey, play } = require("./abbey-run");
const F = require("../../js/frost/model");
const A = require("../../js/frost/abbey");
const K = require("../../js/frost/kits");
const G = require("../../js/frost/fencing");
const J = require("../../js/frost/journal");
const H = require("../../js/frost/hallmark");
const C = require("../../js/frost/counterplay");
const Flail = require("../../js/frost/flail");
const restore = (s) => F.load(JSON.stringify(s), s.time);
let beats;
const stage = (rank = 1) => restore((beats ??= journey())[rank - 1]);
function hunt(rank = 1, emit = () => {}) {
  const g = run(3, stage(rank), emit);
  assert(g.enterAbbey(rank));
  return g;
}
function until(g, ready, steps = 300) {
  while (!ready() && steps-- > 0 && !g.result) g.step(0.025);
  assert(ready(), "expected event did not occur");
}
function finish(g) {
  const r = g.abbey;
  g.hit(r.owner, r.owner.max * 100, "blade", g.h);
  assert(r.finished);
  assert(!r.granted);
  g.step(0.025);
  assert.equal(g.result, "victory");
}

test("an existing harbor gets an empty register without changing the fighter", () => {
  const fresh = F.initial(0);
  delete fresh.abbey;
  const g = run(3, restore(fresh));
  assert.deepEqual(g.s.abbey, A.initial());
  assert.deepEqual(g.s.equip, fresh.equip);
  assert.equal(g.s.level, 1);
  assert(!g.enterAbbey());
  const ready = stage();
  delete ready.abbey;
  assert(run(3, restore(ready)).enterAbbey());
});

test("each chapter requires its own cleared region and the preceding abbey win", () => {
  for (let n = 1; n <= 3; n++) {
    const s = stage(n);
    for (const q of [-1, 0, "1", 0.25, 1, 2, 3, 4, null, NaN, Infinity]) {
      assert.equal(A.can(s, q), Number.isInteger(q) && q >= 1 && q <= n);
    }
    const g = run(13, s);
    for (const choice of [1, 2, 3, "0", NaN, null, 17]) assert(!g.enterAbbey(n, choice));
    assert(g.enterAbbey(n));
    assert.equal(g.zone, n - 1);
    assert(!g.enterAbbey(n));
    assert(!g.enter(0));
    assert.equal(H.target(g), null);
    assert.equal(g.abbey.owner, g.enemies[0]);
    if (n > 1) {
      const waiting = stage(1);
      waiting.wins[n - 1]++;
      assert(!A.can(waiting, n));
    }
  }
});

test("standing behind a drum diverts the first cast, releases once and opens a riposte", () => {
  const notes = [];
  const g = hunt(1, (type, p) => { if (type === "tether") notes.push(p.event); });
  const r = g.abbey, h = g.h;
  const before = h.hp;
  until(g, () => !!r.action);
  assert.equal(r.action.stop.post.id, 1);
  assert(A.cue(g).clear);
  const bar = C.read(g, r.owner, () => null, () => "G");
  assert.equal(bar.tone, "clear");
  assert.match(bar.text, /南盘/);
  until(g, () => !!r.release);
  assert.equal(h.hp, before);
  assert.equal(r.hits, 0);
  assert.deepEqual(r.order, [1]);
  assert.equal(r.mask, 2);
  assert.equal(A.slot(r), 6);
  assert.equal(notes.filter((n) => n === "snag").length, 1);
  assert(r.owner.turned && r.owner.opening > 1.7);
  assert.equal(g.combatFloor(0, r.posts[1].z), true);
  const data = restore(g.s);
  assert.deepEqual(data.abbey, A.initial());
  const e = r.owner;
  g.hit(e, 4, "blade", h);
  assert(!e.turned && !e.opening);
  assert(!r.action, "spent chain does not deal a second hit");
});

test("a locked cast does not follow a sidestep, and the return can still reach it", () => {
  const g = hunt();
  const r = g.abbey;
  g.h.x = 3.993;
  until(g, () => r.action && r.action.t >= r.action.track);
  const a = r.action, q = A.cue(g);
  assert(!q.clear);
  const angle = a.angle;
  const mark = { x: g.h.x, z: g.h.z };
  g.h.x = -1.3;
  assert(A.cue(g).clear);
  until(g, () => a.t > a.legs[0].end);
  assert.equal(r.hits, 0);
  assert.equal(a.angle, angle);
  Object.assign(g.h, mark);
  const back = A.cue(g);
  assert.equal(back.leg.id, 3);
  until(g, () => !r.action);
  assert.equal(r.hits, 1);
  assert.equal(r.parries, 0);
  assert(!r.mask);
});

test("the chain head reaches the body on the same clock as its cue", () => {
  for (const hz of [40, 60, 120])
    for (const lead of [0.18, 0.415, 0.42]) {
      const g = hunt();
      g.h.x = 3.111;
      until(g, () => {
        const c = A.cue(g);
        return c && !c.clear && c.a.t >= c.a.track;
      });
      const cue = A.cue(g);
      const hit = g.time + cue.eta;
      const input = hit - lead;
      if (lead > 0.4) g.h.z -= 3.96;
      while (g.time < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - g.time));
      if (lead === 0.18) assert(G.guard(g, cue.source));
      else {
        g.direction(0, 1);
        g.use(4);
        g.direction(0, 0);
      }
      while (g.time < hit + 0.04 && !g.result) g.step(1 / hz);
      assert.equal(g.abbey.tumbles, Number(lead === 0.415));
      assert.equal(g.abbey.parries, Number(lead === 0.18));
      assert.equal(g.abbey.hits, Number(lead === 0.42));
    }
});

test("parry turns the actual head, and retreat cannot farm a seal in mid-flight", () => {
  const g = hunt();
  const r = g.abbey, e = r.owner;
  g.h.x = 3.111;
  until(g, () => {
    const c = A.cue(g);
    return c && !c.clear && c.eta < 0.121;
  });
  const a = r.action;
  assert(G.guard(g));
  until(g, () => !!a.rebound);
  const t = a.rebound.t;
  const head = Flail.pos(a.legs[0], t);
  assert(Flail.distance(head, Flail.pos(a.rebound, t)) < 1e-7);
  assert(!r.mask);
  assert.equal(r.parries, 1);
  assert.equal(A.cue(g), null);
  assert(a.stop && a.stop.t > t);
  g.home();
  assert.equal(g.abbey, null);
  assert(g.enterAbbey());
  const next = g.abbey;
  e.hp = 0;
  g.reward(e);
  g.down(e);
  g.hit(e, 99);
  A.ai(g, e, 2, g.h);
  assert(!next.mask && !next.finished && !next.granted);
  assert.equal(next.owner.hp, next.owner.max);
  assert.equal(g.summary.kills, 0);
});

test("mouse paths skirt iron drums, a large dash cannot cross one, rubble opens the way", () => {
  const g = hunt();
  g.intro = 99;
  const p = g.abbey.posts[1], h = g.h;
  g.moveBy(h, 0, -6);
  assert(h.z > p.z && g.combatFloor(h.x, h.z));
  for (const target of [{ x: 0, z: 0.061 }, { x: 0, z: 5.721 }, { x: 0, z: p.z }]) {
    g.click(target);
    until(g, () => {
      assert(g.combatFloor(h.x, h.z));
      return !g.target;
    });
  }
  assert(Flail.distance(p, h) < 1.24);
  p.broken = true;
  g.moveBy(h, p.x - h.x, p.z - h.z);
  assert(Flail.distance(p, h) < 0.001);
  g.moveBy(h, 0, 90);
  assert(h.z <= Flail.rim + 1e-8);
});

test("defeat, double callback and re-entry never pay an unfinished hunt", () => {
  const g = hunt();
  const r = g.abbey, e = r.owner;
  const xp = g.s.xp, kills = g.s.kills;
  until(g, () => r.mask);
  g.finish(true);
  g.reward(e);
  assert(!r.granted && !g.result);
  g.hurt(1e6);
  assert.equal(g.result, "defeat");
  assert.equal(g.s.fights[0].mode, 11);
  assert.equal(g.s.fights[0].result, 0);
  assert(!A.settle(g));
  g.finish(true);
  assert.equal(g.s.xp, xp);
  assert.equal(g.s.kills, kills);
  assert.deepEqual(restore(g.s).abbey, A.initial());
  g.home();
  assert(g.enter(0));
  const b = g.enemies[0], hp = b.hp;
  g.hit(e, 1e6);
  g.down(e);
  g.reward(e);
  assert.equal(g.s.kills, kills);
  assert.equal(b.hp, hp);
});

test("a natural three-tier journey leaves a separate, replayable battle history", () => {
  const s = stage(4);
  assert.deepEqual(s.wins, [1, 1, 1]);
  assert.deepEqual(s.abbey.wins, [1, 1, 1]);
  assert(s.abbey.best.every((n) => n > 0));
  assert(s.abbey.full);
  const receipts = s.fights.filter((q) => q.mode === 11);
  assert.equal(receipts.length, 3);
  for (const q of receipts) {
    assert(J.valid([q]));
    assert.equal(q.tier, q.zone + 1);
    assert.equal(q.abbey[2], 2);
    assert(q.abbey[3] > 0 && q.abbey[4] > 0);
    assert.equal(q.gear, 1);
    assert.equal(q.core, q.tier + A.bits(q.abbey[1]) - 1);
  }
  const g = run(7, s);
  assert(g.enterAbbey(1));
  assert.equal(play(g), "victory");
  assert(g.abbey.granted);
  const previous = JSON.stringify(g.s);
  g.finish(true);
  g.reward(g.abbey.owner);
  g.down(g.abbey.owner);
  g.step(1);
  assert.equal(JSON.stringify(g.s), previous);
  assert.deepEqual(g.s.wins, [1, 1, 1]);
});

test("all twelve slots can be selected by the first broken drum without changing the natural tier roll", () => {
  const slots = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const g = run(15, stage(2));
    const bag = g.s.company.loot;
    if (i) {
      bag.fill(0);
      assert(!A.forge(g, i));
      const price = A.boards[i].price;
      price.forEach((n, k) => { bag[k] = n; });
      assert(A.forge(g, i));
      assert(!A.forge(g, i));
      assert.deepEqual(bag, [0, 0, 0, 0]);
      assert(A.owns(restore(g.s), i));
    }
    assert(g.enterAbbey(1, i));
    assert(!A.forge(g, (i + 1) % 4));
    const r = g.abbey;
    const p = Flail.point(r.posts[j], Flail.bearing(r.owner, r.posts[j]), 2.2);
    Object.assign(g.h, { x: p.x, z: p.z });
    until(g, () => r.mask);
    assert.deepEqual(r.order, [j]);
    const counts = g.s.wins.slice();
    finish(g);
    assert.deepEqual(g.s.wins, counts);
    assert.equal(r.prize.slot, A.boards[i].slots[j]);
    assert(g.s.bag.includes(r.prize));
    assert.equal(r.prize.plus, 0);
    assert(F.validGear(r.prize));
    slots.push(r.prize.slot);
    assert.deepEqual(restore(g.s).abbey.wins, [2, 0, 0]);
  }
  assert.deepEqual(slots.sort((a, b) => a - b), F.slots.map((_, i) => i));
});

test("a full pack sends the targeted drop into the locker before replacing weaker equipment", () => {
  const g = hunt();
  while (g.s.bag.length < K.carry) g.s.bag.push({ ...g.s.equip[0], locked: true });
  const before = JSON.stringify(g.s.bag);
  until(g, () => g.abbey.mask);
  finish(g);
  assert.equal(JSON.stringify(g.s.bag), before);
  assert.equal(g.recycled, 0);
  assert(g.s.kits.chest.includes(g.abbey.prize));
  assert.equal(restore(g.s).kits.chest.at(-1).slot, 6);
});

test("invalid marks, timings and receipts fail closed", () => {
  const saved = stage(4);
  for (const mutate of [
    (s) => { s.abbey = null; },
    (s) => { s.abbey.boards = 4; },
    (s) => { s.abbey.wins[1] = 0; },
    (s) => { s.abbey.best[0] = -4; },
    (s) => { s.abbey.seals[0] = 9; },
    (s) => { s.abbey.seals[1] = 5; },
    (s) => { delete s.fights[0].abbey; },
    (s) => { s.fights[0].abbey[0] = 4; },
    (s) => { s.fights[0].abbey[2] = 0; },
    (s) => { s.fights[0].abbey[4] = 4; },
    (s) => { s.fights[0].zone = 0; },
    (s) => { s.fights[0].mode = 0; },
  ]) {
    const copy = structuredClone(saved);
    mutate(copy);
    assert.throws(() => restore(copy), /存档/);
  }
});

test("the outbound head stays on its own stroke even when the return stroke has been planned", () => {
  for (const kind of [0,1,2]) for (const side of [-1,1]) {
    const legs = Flail.plan({x:0,z:-3.72}, -0.648, kind ? 4.11 : 10.861, kind, side, 1.124, 1.011, true);
    const a = { legs };
    for (const stroke of legs) {
      for (let i = 0; i < stroke.points.length; ++i) {
        const p = stroke.points[i];
        const q = A.tip(a, stroke.t + i * stroke.step);
        assert(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1e-7);
        if (!i) continue;
        const prev = stroke.points[i-1];
        const mid = A.tip(a,stroke.t + (i - 0.5) * stroke.step);
        for(const axis of ["x","y","z"])assert(Math.abs(mid[axis]-(prev[axis]+p[axis])/2)<1e-7);
      }
    }
    if (legs.length === 2) {
      const halfway = A.tip(a,(legs[0].end + legs[1].t)*.5);
      const p=legs[0].points.at(-1), q=legs[1].points[0];
      assert(Flail.distance(halfway,Flail.lerp(p,q,.5))<1e-7);
    }
  }
});
test("a snag pins the head to the rim instead of sending it past the sheltered hero", () => {
  const g = hunt(1), r = g.abbey;
  until(g, () => r.action && r.action.t >= r.action.wind);
  const { leg, t, post } = r.action.stop;
  until(g, () => !!r.release);
  const head = r.release.head, center = Flail.pos(leg,t);
  assert.deepEqual(head, center);
  const h = head.y - Flail.clamp(head.y,Flail.drum.low,Flail.drum.high);
  assert(Math.abs(Math.hypot(h,Flail.distance(head,post)) - Flail.drum.r - leg.radius)<1e-7);
  assert(head.z < post.z && post.z < g.h.z);
});
