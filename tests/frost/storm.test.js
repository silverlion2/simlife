"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { R } = O;
const T = require("../../js/frost/storm");
const A = require("../../js/frost/arsenal");
const S = require("../../js/frost/spoor");
const W = require("../../js/frost/weather");
const K = require("../../js/frost/kits");
const Cadence = require("../../js/frost/cadence");
const D = require("../../js/frost/fencing");
const persisted = (s) => F.load(JSON.stringify(s), s.time);

function seal(id = 0, rank = 1) {
  const o = world(97);
  const { s, g } = o;
  assert.ok(g.roam());
  const l = S.lairs[id];
  Object.assign(g.h, { x: l.x, z: l.z + 3.5 });
  O.remember(g);
  for (const p of R.sites)
    if (p.kind === "cairn" && p.zone === id) s.range.seen[p.id] = s.range.done[p.id] = 1;
  if (rank > 0) {
    s.range.stars[id] = 1;
    s.storm.wins[id] = s.storm.ranks[id] = rank - 1;
    for (let k = 0; k < rank - 1; k++) s.storm.best[3 * id + k] = 22000;
  }
  assert.ok(T.valid(s));
  return { ...o, l };
}
function trial(id = 0, rank = 1) {
  const o = seal(id, rank);
  const hunt = S.begin(o.g, id, rank);
  assert.ok(hunt);
  return { ...o, hunt, e: hunt.foe };
}
function moments(g, t, dt = 0.025) {
  for (let k = 0; k < Math.ceil(t / dt); k++) g.step(Math.min(dt, t - k * dt));
}
function kill(o) {
  const { g, e, l, hunt, s } = o;
  const gold = s.stock[4],
    before = s.bag.length;
  g.hit(e, e.hp * 1000);
  assert(!g.range.spoor);
  assert.equal(s.bag.length, before);
  assert.equal(g.drops.length, 0);
  assert(s.stock[4] > gold);
  assert(s.storm.offers[l.id]);
  const q = structuredClone(s);
  g.down(e);
  g.reward(e);
  O.fallen(g, e);
  assert.equal(T.earn(g, hunt), false);
  assert.deepEqual(s, q);
  assert.deepEqual(persisted(s).storm, s.storm);
}

test("the first coat does not start an unsolicited rematch and no difficulty can be skipped", () => {
  for (const { id } of S.lairs) {
    const { g, s, l } = seal(id, 0);
    assert(!S.begin(g, id, 1));
    const base = S.begin(g, id);
    assert(base);
    g.hit(base.foe, 1e6);
    assert.equal(s.range.stars[id], 1);
    assert.deepEqual(s.storm, T.initial());
    assert(!S.unlocked(s, id) && S.marked(s, id));
    assert.equal(O.spot(g).verb, "风暴试炼");
    assert(!g.range.spoor && !g.range.gust);
    for (const bad of [undefined, null, false, -1, 0, 1.5, "1", 2, 3]) assert(!S.begin(g, id, bad));
    assert(!S.begin(g, 3, 1));
    assert(!S.begin(g, id + 1, 1));
    const h = S.begin(g, id, 1);
    assert(h && h.storm);
    assert.equal(h.foe.hp, T.stats(l, 1).hp);
    assert(!S.begin(g, id, 1));
    const a = structuredClone(s);
    g.reward(h.foe);
    assert.deepEqual(s, a);
    g.h.z = l.z + l.escape + 0.1;
    O.tick(g, 0.03);
    assert(!g.range.spoor);
    assert.deepEqual(s.storm, T.initial());
    g.hit(h.foe, 1e9);
    g.reward(h.foe);
    O.fallen(g, h.foe);
    assert.deepEqual(s.storm, T.initial());
  }
});

test("a storm follows its exact clearing and subsides without shifting the island's daylight", () => {
  for (const { id } of S.lairs) {
    const { g, s, l } = trial(id, 2);
    const { range: r } = g;
    r.sun = s.range.sun = W.watch(l.x, l.z, 0, false);
    const time = r.sun;
    const start = g.time;
    assert.equal(W.name(W.at(g)), "晴");
    moments(g, 1.28);
    const w = W.at(g);
    assert.ok(w[["rain", "ash", "snow"][id]] > 0.96);
    assert.equal(W.name(W.sample(g.h.x, g.h.z, r.sun)), "晴");
    g.h.z = l.z + 11.5;
    moments(g, 0.05);
    assert(!r.spoor && r.gust.mix > 0.9);
    moments(g, 2.15);
    assert.equal(r.gust, null);
    assert.equal(W.name(W.at(g)), "晴");
    assert(Math.abs((g.time - start) / W.cycle + time - r.sun) < 1e-6);
    assert.deepEqual(persisted(s).storm, s.storm);
  }
});

test("the lock samples the moving knight at the same instant at 12, 60 and 165 Hz", () => {
  for (const hz of [12, 60, 165]) {
    const { g, l, hunt: p, events } = trial(1);
    const { h } = g;
    const dt = 1 / hz;
    const z = h.z;
    p.foe.x = l.x - 4;
    p.foe.z = l.z;
    for (let k = 0; k < Math.ceil(3.08 * hz); k++) {
      p.age += dt;
      h.z = z + p.age * 1.84;
      T.advance(g, p, dt);
    }
    const b = p.storm.pulse;
    assert.ok(b.latched && b.landed);
    assert(Math.abs(b.z - z - b.lock * 1.84) < 1e-6);
    assert(g.h.hp === g.attributes.hp);
    assert.equal(events.filter(([k]) => k === "skyLock").length, 1);
    assert.equal(events.filter(([k]) => k === "skyfall").length, 1);
    assert(!T.insideBolt(b, h));
  }
});
test("the central eye of the return wave is safe; the echo telegraphs and locks a second location", () => {
  for (const rank of [1, 2, 3]) {
    const { g, hunt: p, events } = trial(0, rank);
    const x = g.h.x,
      z = g.h.z,
      dmg = [];
    g.hurt = (n, b) => dmg.push([n, b.x]);
    p.foe.x = x - 5;
    let start = -1;
    for (let k = 0; k < 301; k++) {
      p.age += 0.025;
      if (p.age > 3.0 && p.age < 4.48) g.h.x = x + 3.1;
      if (p.age >= 4.48) g.h.x = x - 1.8;
      T.advance(g, p, 0.025);
      const a = T.phase(p);
      if (!a) continue;
      const b = p.storm.pulse;
      if (a.echo && start < 0) start = p.age;
      assert(a.left >= 0 && a.progress >= 0 && a.progress <= 1);
      if (a.ring) {
        assert(!T.insideBolt(b, { x, z }, true));
        assert(T.insideBolt(b, { x: x + 2.5, z }, true));
        assert(!T.insideBolt(b, { x: x + 5, z }, true));
      }
    }
    const strikes = events.filter(([k]) => k === "skyfall");
    assert.equal(strikes.length, rank);
    assert.equal(dmg.length, rank);
    assert.equal(strikes.filter(([, p]) => p.ring).length, Number(rank > 1));
    if (rank === 3) {
      assert(start > 4.1);
      assert.equal(dmg[2][1], x - 1.8);
    } else assert.equal(start, -1);
  }
});

test("three kills, three tiers: one sealed item per win, the full set of tack, and faster times survive reloads", () => {
  const seen = new Set();
  for (const { id } of S.lairs) {
    const o = seal(id);
    const { g, s, l } = o;
    for (let rank = 1; rank <= 3; rank++) {
      const hunt = S.begin(g, id, rank);
      assert.ok(hunt);
      const e = hunt.foe;
      const emit = g.emit.bind(g);
      const saves = [];
      g.emit = (k, p) => {
        if (k === "rangeClear") saves.push(persisted(s));
        return emit(k, p);
      };
      moments(g, 0.28);
      const before = structuredClone(s);
      kill({ ...o, e, hunt });
      assert.equal(saves.length, 1);
      assert.deepEqual(saves[0].storm, s.storm);
      assert.deepEqual(s.range.stars, before.range.stars);
      assert.equal(s.storm.wins[id], rank);
      assert.equal(s.storm.ranks[id], rank);
      assert.equal(s.storm.tack[id], rank);
      assert.equal(s.storm.best[id * 3 + rank - 1], 280);
      assert(!S.begin(g, id, rank));
      const receipt = s.storm.offers[id];
      assert.equal(O.spot(g).verb, "选择猎获");
      assert(!T.claim(g, l, -1, receipt));
      assert(!T.claim(g, l, T.slots[id][0], { ...receipt }));
      const old = structuredClone(s);
      for (const slot of T.slots[id]) {
        const gear = T.preview(s, id, slot);
        assert(A.validItem(gear), JSON.stringify(gear));
        assert.equal(gear.slot, slot);
        assert.equal(gear.imprint.family, id + 1);
        const reload = persisted(s);
        reload.kills++;
        reload.arsenal.serial++;
        assert.deepEqual(T.preview(reload, id, slot), gear);
        seen.add(slot);
      }
      assert.deepEqual(s, old);
      const selected = T.slots[id][rank];
      const shown = T.preview(s, id, selected);
      assert.deepEqual(T.claim(g, l, selected, receipt), shown);
      assert.equal(saves.length, 2);
      assert.deepEqual(saves[1].bag.at(-1), shown);
      assert.deepEqual(saves[1].storm, s.storm);
      assert(!T.claim(g, l, selected, receipt));
      assert(!T.earn(g, hunt));
      assert(!s.storm.offers[id]);
      g.emit = emit;
      g.step(0.025);
    }
    const oldStyle = [0, 0, 0];
    oldStyle[id] = 1;
    assert(T.equip(s, oldStyle));
    oldStyle[id] = 3;
    assert.equal(s.storm.tack[id], 1);
    const hunt = S.begin(g, id, 1);
    assert(hunt);
    moments(g, 0.12);
    kill({ ...o, e: hunt.foe, hunt });
    assert.equal(s.storm.ranks[id], 3);
    assert.equal(s.storm.tack[id], 1);
    assert.equal(s.storm.wins[id], 4);
    assert.equal(s.storm.best[id * 3], 120);
  }
  assert.equal(seen.size, 12);
});
test("guiding the fall into a casting beast interrupts it once and charges the saved stone sockets", () => {
  for (const { id } of S.lairs) {
    const o = trial(id, 3);
    const { g, hunt, e, s, events } = o;
    const target = { x: g.h.x, z: g.h.z };
    const before = e.hp;
    // Move the eye onto a fixed foe, wait for the lock, then avoid it.
    for (let k = 0; k < 115; k++) {
      hunt.age += 0.025;
      if (hunt.age < 1.6) Object.assign(g.h, { x: e.x, z: e.z });
      else Object.assign(g.h, target);
      T.advance(g, hunt, 0.025);
    }
    assert(e.stun > 0 && e.hp < before && g.h.hp === g.attributes.hp);
    assert.equal(hunt.storm.count, 1);
    assert.equal(events.filter(([k, p]) => k === "skyfall" && p.linked).length, 1);
    g.random = () => 0.45;
    kill(o);
    const q = s.storm.offers[id];
    assert(q.charged && q.tier === 3);
    for (const slot of T.slots[id]) {
      const gear = T.preview(s, id, slot);
      assert(A.validItem(gear));
      assert.equal(gear.imprint.holes, 3);
    }
    assert.equal(s.storm.guided[id * 3 + 2], 1);
  }
});
test("an uncollected storm trophy stays behind when both inventories fill; a later return uses a free locker", () => {
  const o = trial(1);
  const { s, g, l } = o;
  g.step(0.025);
  kill(o);
  const item = s.storm.offers[1];
  const chosen = T.preview(s, 1, 5);
  s.bag = Array.from({ length: K.carry }, () => structuredClone(chosen));
  s.kits.chest = Array.from({ length: K.capacity }, () => structuredClone(chosen));
  assert.equal(T.destination(s), "");
  assert.equal(T.claim(g, l, 5, item), null);
  assert.equal(s.storm.offers[1], item);
  assert(O.leave(g));
  assert.equal(T.claim(g, l, 5, item), null);
  const q = persisted(s);
  assert.deepEqual(q.storm, s.storm);
  const after = new F.World(
    q,
    () => {},
    () => 0.68
  );
  assert(after.roam());
  q.kits.chest.pop();
  assert.equal(T.destination(q), "装备箱");
  assert(!T.claim(after, l, 5, item));
  Object.assign(after.h, { x: l.x + 2, z: l.z });
  assert.deepEqual(T.claim(after, l, 5, q.storm.offers[1]), chosen);
  assert.deepEqual(persisted(q).kits.chest.at(-1), chosen);
});
test("a live pursuit can block another trial but not the trophy just earned", () => {
  const o = trial(2);
  const { g, s, l } = o;
  g.step(0.025);
  // Chain lightning can catch a member of a nearby patrol during the fight.
  const sentry = g.enemies
    .filter((p) => p.nest != null)
    .sort((a, b) => R.gap(g.h, a) - R.gap(g.h, b))[0];
  assert(sentry);
  g.hit(sentry, 3, "chain");
  assert(O.active(sentry));
  kill(o);
  const offer = s.storm.offers[l.id];
  const slot = T.slots[l.id][0];
  const expected = T.preview(s, l.id, slot);
  const status = () => ({
    hero: [g.h.hp, g.h.mp, g.h.pots, g.h.inv, ...g.h.cd],
    crew: g.enemies.filter(O.active).map((p) => [p.nest, p.member, p.hp, p.cool, p.x, p.z]),
    anger: g.range.anger,
    wins: s.storm.wins.slice(),
    stock: s.stock.slice(),
  });
  const before = status();
  assert(before.anger && before.crew.length);
  const prompt = O.spot(g);
  assert.equal(prompt.verb, "选择猎获");
  g.range.rescue = true;
  assert(!O.interact(g, prompt));
  assert(!T.claim(g, l, slot, offer));
  g.range.rescue = false;
  assert(!O.interact(g, prompt).busy);
  assert.deepEqual(T.claim(g, l, slot, offer), expected);
  assert.equal(T.claim(g, l, slot, offer), null);
  assert.equal(s.bag.length, 1);
  assert.deepEqual(status(), before);
  assert(O.interact(g, O.spot(g)).busy);
  assert(!S.begin(g, l.id, 1));
  assert.deepEqual(persisted(s), s);
});

test("a trial has no open-world or death penalty and cannot pay out after retreat", () => {
  for (let id = 0; id < 3; id++) {
    const { s, g, e, l, hunt } = trial(id, 3);
    moments(g, 1.74);
    assert(hunt.storm.pulse);
    const pre = structuredClone(s.storm);
    if (id === 0) g.hurt(1e8);
    else if (id === 1) Object.assign(g.h, { x: l.x, z: l.z + 12 });
    else O.leave(g);
    g.step(0.05);
    assert(!g.range?.spoor);
    g.hit(e, 1e9);
    O.fallen(g, e);
    assert.deepEqual(s.storm, pre);
    assert.deepEqual(persisted(s).storm, pre);
  }
});
test("missing storm data migrates while impossible scores, rewards and mounted combinations stay invalid", () => {
  const o = trial(1);
  kill(o);
  const { s } = o;
  const old = structuredClone(s);
  delete old.storm;
  assert.deepEqual(persisted(old).storm, T.initial());
  for (const mutate of [
    (q) => (q.ranks[0] = 1),
    (q) => (q.tack[1] = 3),
    (q) => (q.ranks[1] = 2),
    (q) => (q.best[3] = 0),
    (q) => (q.guided[4] = 1),
    (q) => (q.wins[1] = 0),
    (q) => (q.offers[1].rank = 3),
    (q) => (q.offers[1].tier = 3),
    (q) => (q.offers[1].charged = true),
    (q) => (q.offers[1].seed = 0),
    (q) => q.offers.push(null),
    (q) => (q.extra = 1),
  ]) {
    const bad = structuredClone(s);
    mutate(bad.storm);
    assert(!T.valid(bad), String(mutate));
    assert.throws(() => persisted(bad), /存档格式不符/, String(mutate));
  }
  for (const set of [null, [], ["0", 0, 1], [1, 0, 0], [0, 2, 0], [0, -1, 0], [0, 0.5, 0]])
    assert(!T.equip(s, set));
  assert(T.equip(s, [0, 0, 0]));
  assert.deepEqual(persisted(s).storm, s.storm);
});

test("finishers can choose gear across the clearing, but a new fight requires returning to its seal", () => {
  for (const { id } of S.lairs) {
    const o = trial(id),
      { g, l, s } = o;
    kill(o);
    const receipt = s.storm.offers[id],
      slot = T.slots[id][1];
    Object.assign(g.h, { x: l.x + l.escape + 0.01, z: l.z });
    assert(!O.spot(g)?.legend);
    assert(!O.interact(g, { id, legend: true }));
    assert(!T.claim(g, l, slot, receipt));
    g.h.x = l.x + l.escape - 0.27;
    const spot = O.spot(g);
    assert(spot?.legend);
    assert(!O.interact(g, spot).busy);
    assert.equal(spot.verb, "选择猎获");
    assert(T.claim(g, l, slot, receipt));
    assert(!O.spot(g)?.legend);
    assert(!S.begin(g, id, 1));
  }
});

function arena(id, rank, hz) {
  const { g, l, events } = seal(id, rank);
  g.h.z = l.z + 3.9;
  const hunt = S.begin(g, id, rank);
  const view = { game: g, hold: 0 };
  const tick = (dt = 1 / hz) =>
    Cadence.run(view, dt, (step) => {
      g.step(step);
      return step;
    });
  // Deliver a press at an exact timestamp, then leave whole display
  // frames to the clock. In particular, never split one at contact.
  const until = (time) => {
    while (g.time < time - 1e-8) tick(Math.min(1 / hz, time - g.time));
  };
  while (!hunt.cast && g.time < 2) tick();
  assert(hunt.cast);
  const roll = (bearing) => {
    g.direction(Math.sin(bearing), Math.cos(bearing));
    g.use(4);
    assert(g.h.dash > 0);
    g.direction(0, 0);
  };
  return { g, hunt, events, tick, until, roll };
}

test("the marked cuts, lightning and returning ring sample a dodge at contact across display rates", () => {
  for (const [id, rank] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
    [1, 2],
  ]) {
    for (const hz of [24, 40, 60, 120]) {
      for (const lead of hz === 40 ? [0.41999, 0.42, 0.42001] : [0.415]) {
        const { g, hunt, until, tick, roll } = arena(id, rank, hz);
        const c = hunt.cast;
        let time = g.time - c.age + c.first;
        const walk = (a) => g.direction(Math.sin(a), Math.cos(a));
        if (rank) {
          // Leave the lock, then return to the centre for the bolt, or
          // cross the ring's damaging band after the first strike.
          until(1.52);
          const b = hunt.storm.pulse;
          const back = () => Math.atan2(b.x - g.h.x, b.z - g.h.z);
          g.direction(1, 0);
          until(2.18);
          g.direction(0, 0);
          time = rank === 1 ? b.hit : b.end;
          if (rank === 2) {
            until(3.21);
            walk(back());
            until(3.65);
            g.direction(0, 0);
          }
          until(time - lead);
          roll(rank === 1 ? back() : -Math.PI / 2);
        } else {
          if (id === 2) {
            walk(c.angle + Math.PI);
            until(time - 0.99);
            g.direction(0, 0);
          }
          until(time - lead);
          // Run along the first scar, through the press, or down the
          // centre of a feather. Each landing must stay in the warning.
          if (id === 0) {
            roll(c.zones[0].angle);
            walk(c.zones[0].angle + Math.PI);
          } else roll(id === 1 ? c.angle + Math.PI : c.angle);
        }
        const before = g.tally.taken;
        while (g.time < time + 1e-8) tick();
        const info = JSON.stringify({ id, rank, hz, lead });
        assert.equal(g.tally.taken > before, lead >= 0.42, info);
        assert.equal(g.parries, Number(lead < 0.42), info);
      }
    }
  }
});

test("one dodge covers simultaneous impacts once and lets a shield catch a later crossing", () => {
  // At 40 Hz these impacts are 15 ms apart. Change only the instant
  // of the dodge. A shield may catch the second after immunity expires.
  for (const start of [2.328, 2.325, 2.322]) {
    for (const guard of [false, true]) {
      const { g, hunt, events, until, tick, roll } = arena(0, 1, 40);
      until(1.525);
      g.direction(1, 0);
      until(2.17);
      g.direction(0, 0);
      until(start);
      const bolt = hunt.storm.pulse;
      roll(Math.atan2(bolt.x - g.h.x, bolt.z - g.h.z));
      for (let i = 0; i < 15; i++) tick();
      if (guard) assert(D.guard(g, hunt.foe));
      tick();
      assert(!bolt.landed && !hunt.cast.hit);
      tick();
      assert(bolt.landed && (!hunt.cast || hunt.cast.hit));
      assert.equal(events.filter(([name]) => name === "parry").length, 1);
      assert.equal(g.parries, 1);
      assert.equal(g.art.parried, Number(guard && start <= 2.325));
      assert.equal(g.tally.taken > 0, !guard && start <= 2.325);
      assert.equal(g.h.inv > 0, start <= 2.325);
      assert(!g.evading);
    }
  }
});
