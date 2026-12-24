"use strict";
const { test } = require("node:test");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  B = require("../../js/frost/ballistics"),
  C = A.fletching;
const assert = require("node:assert/strict");
function archer(id, mode = 0) {
  const s = F.initial(0),
    hits = [],
    effects = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "hit") hits.push(p);
      if (["contact", "redirectArrow", "shieldHit", "obstacle", "arrowFall"].includes(k))
        effects.push({ k, p });
    },
    () => 0.87,
  );
  assert(A.refit(g, 0, 3, 1));
  if (id) {
    s.stock = s.stock.map((a) => a + 20);
    assert(A.temper(g, 0, "head", id));
  }
  assert.equal(g.attributes.head, id);
  if (mode >= 0) assert(D.practice(g, 0, mode));
  return { g, e: g.enemies[0], h: g.h, s, hits, effects };
}
function sample(
  id,
  { gap = false, offset = 0, thin = false, combo = false, hz = 60, limit = 0.614, material = 1 } = {},
) {
  const a = archer(id, 1);
  const { g, e, h } = a;
  Object.assign(h, { x: 0, z: 3.25, angle: Math.PI });
  g.intro = 0;
  if (combo) g.combo = h.combo = 1;
  const n = thin ? 5 : 1;
  g.enemies = Array.from({ length: n }, (_, i) =>
    Object.assign(i ? structuredClone(e) : e, {
      z: 0 - i * 1.572,
      x: offset,
      hp: 5555,
      max: 5555,
      angle: 0,
      dents: gap ? 3 : 0,
      tutor: material,
      stun: 2,
      wind: null,
    }),
  );
  g.use(0, { x: 0, z: -10 });
  for (let j = 0; j < limit * hz; j++) g.step(1 / hz);
  return a;
}
function board(head, zone = 0) {
  const a = archer(head, -1);
  a.s.wins[0] = 1;
  assert(D.practice(a.g, zone, 7));
  a.g.intro = 0;
  const e = a.g.enemies[0];
  a.g.use(0, e);
  for (let j = 0; j < 79; j++) a.g.step(1 / 120);
  return a.effects.find((p) => p.k === "shieldHit")?.p;
}
test("five interchangeable heads are quoted on the worn bow only and survive shape changes without leaking effects", () => {
  const { g, s } = archer(0, -1);
  const old = JSON.stringify(s);
  for (const bad of [0, -1, 5, 2.1, NaN, "1", 99, null]) assert.equal(A.quote(g, 0, "head", bad), null);
  assert.equal(A.quote(g, 1, "head", 1), null);
  const q = A.quote(g, 0, "head", 2);
  assert.deepEqual(q.cost, C.cost);
  q.cost[0] = 0;
  assert.equal(C.cost[0], 4);
  assert.equal(JSON.stringify(s), old);
  const start = s.stock.slice();
  assert(A.temper(g, 0, "head", 2));
  const spent = start.map((a, i) => a - C.cost[i]);
  assert.deepEqual(s.stock, spent);
  for (const id of [4, 3, 0, 1]) {
    assert(A.temper(g, 0, "head", id));
    assert.equal(g.attributes.head, id);
    assert.deepEqual(s.stock, spent);
  }
  const suit = s.equip[0],
    first = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(first.equip[0], suit);
  assert(A.refit(g, 0, 1, 1));
  assert.equal(g.attributes.head, 0);
  assert(!A.temper(g, 0, "head", 4));
  assert.equal(suit.imprint.head, 1);
  assert(A.refit(g, 0, 3, 2));
  assert.equal(g.attributes.head, 1);
  for (const head of [null, "3", 1.5, 5, true])
    assert(!A.validItem({ ...suit, imprint: { ...suit.imprint, head } }));
  assert(!A.validItem({ ...suit, imprint: { ...suit.imprint, forged: false } }));
  assert(!A.validItem({ ...suit, slot: 1, imprint: { ...suit.imprint, skin: 0 } }));
});
test("an unfunded fitting, a repeated click and a field change spend nothing", () => {
  const { g, s } = archer(0, -1);
  s.stock[0] = 3;
  const old = JSON.stringify(s);
  assert(!A.temper(g, 0, "head", 3));
  assert.equal(JSON.stringify(s), old);
  s.stock[0] = 4;
  assert(A.temper(g, 0, "head", 3));
  assert(!A.temper(g, 0, "head", 3));
  assert(D.practice(g, 0, 0));
  const frame = JSON.stringify(s);
  assert(!A.temper(g, 0, "head", 2));
  assert.equal(JSON.stringify(s), frame);
});
test("the explanatory curve for each head matches the real contact, at six simulation rates", () => {
  for (const hz of [12, 24, 40, 60, 120, 240]) {
    const steel = [],
      open = [];
    for (let id = 0; id < 5; id++) {
      const p = sample(id, { hz }).hits[0],
        q = sample(id, { hz, gap: true }).hits[0];
      assert.equal(p.contact.tip.material, "plate");
      assert(p.contact.point.material === "plate" && q.contact.point.material === "hide");
      assert(q.contact.gap > 0);
      const count = C.launch(id, 1, false).count;
      assert.deepEqual(p.contact.tip, C.trial(id, 2, 0, count));
      assert.deepEqual(q.contact.tip, C.trial(id, 4, 0, count));
      steel.push(p);
      open.push(q);
    }
    assert.deepEqual(
      steel.map((p) => p.n),
      [22, 26, 16, 18, 18],
    );
    assert.deepEqual(
      open.map((p) => p.n),
      [27, 24, 39, 22, 25],
    );
    assert(steel[1].contact.wear.wear > steel[0].contact.wear.wear);
    assert(steel[3].contact.force > steel[0].contact.force);
    const skim = sample(0, { hz, offset: 0.537 }).hits[0].contact.tip;
    assert.equal(skim.angle, 56);
    assert.equal(skim.result, "glance");
  }
});
test("penetrating heads conserve one shaft across a packed rank and stop on the last target", () => {
  for (const hz of [12, 24, 60, 240]) {
    const hits = sample(4, { thin: true, combo: true, hz }).hits;
    assert.deepEqual(
      hits.map((q) => q.n),
      [36, 32, 29, 26],
    );
    assert.deepEqual(
      hits.map((q) => q.contact.tip.result),
      ["exit", "exit", "exit", "pin"],
    );
    const expect = [3, 3, 1, 1, 4];
    for (let id = 0; id < 5; id++) {
      const a = sample(id, { thin: true, combo: true, hz });
      assert.equal(a.hits.length, expect[id]);
      assert.equal(a.g.art.volley.flying.length, 0);
    }
  }
});
test("wood catches a point and bronze turns it. The blunt head rebounds and spends more guard", () => {
  for (const z of [0, 1]) {
    const strikes = C.styles.map((_, id) => board(id, z));
    assert.deepEqual(
      strikes.map((e) => e.n),
      [34, 37, 27, 56, 28],
    );
    for (const [i, e] of strikes.entries()) {
      assert.equal(e.tip.id, i);
      assert.equal(e.tip.result, i === 3 ? "rebound" : z ? "glance" : "pin");
      assert.equal(e.tip.material, z ? "bronze" : "wood");
    }
  }
});
test("the bronze training guide and live arrow agree that blunt ammunition cannot bank", () => {
  const R = require("../../js/frost/ricochet");
  for (const id of [0, 1, 2, 3, 4]) {
    const { g, effects } = archer(id, -1);
    assert(D.practice(g, 0, 5, false, true));
    g.intro = 0;
    const shown = R.guide(g, g.h.angle);
    assert.equal(Boolean(shown.at), id !== 3);
    g.click(R.board);
    for (let i = 0; i < 125; i++) g.step(1 / 120);
    assert.equal(g.tally.bankShots, id === 3 ? 0 : 1);
    assert.equal(
      effects.some((e) => e.k === "redirectArrow"),
      id !== 3,
    );
    if (id === 3) assert(effects.some((e) => e.k === "arrowFall" && !e.p.split));
    else {
      const impact = effects.find((e) => e.k === "contact")?.p;
      assert(impact && impact.tip.id === id);
      assert.notEqual(impact.tip.result, "exit");
    }
  }
});
test("the shaft and its recovered pitch share the height tangent at different speeds", () => {
  for (const id of C.styles.keys())
    for (const charged of [true, false]) {
      const { speed } = C.launch(id, 1, charged);
      for (const t of [0.001, 0.091, 0.132, 0.229, 0.261]) {
        const eps = 0.000001;
        const drop = (B.height(3, t - eps) - B.height(3, t + eps)) / (2 * eps * speed);
        assert(Math.abs(B.slope(t, speed) - drop) < 0.00001);
      }
    }
});

function realShove(id) {
  const { g, hits } = archer(id, -1);
  assert(g.enter(0));
  g.intro = 0;
  const h = g.h,
    e = g.enemies[0];
  g.enemies = [e];
  Object.assign(e, { x: 0, z: 0, kind: 0, angle: 0, hp: 1000, max: 1000, stun: 1.5, wind: null });
  Object.assign(h, { x: 0, z: 3.25 });
  g.use(0, { x: 0, z: 0 });
  let k = 0,
    v = 0;
  for (let j = 0; j < 76; j++) {
    g.step(1 / 120);
    if (hits.length && !k) k = -e.knockZ;
    v = Math.max(v, Math.abs(e.z));
  }
  return [k, v, hits.length, hits[0].contact.point.speed];
}
test("a living guard recoils and slides according to the actual arrowhead", () => {
  const needle = realShove(4),
    base = realShove(0),
    hammer = realShove(3);
  for (const r of [needle, base, hammer]) assert.equal(r[2], 1);
  for (const i of [0, 1, 3]) {
    assert(needle[i] > 0 && needle[i] < base[i] && hammer[i] > base[i] * 1.65);
  }
});

const journal = require("../../js/frost/journal");
function flight(id, count = 5, wide = false) {
  const { g, s } = archer(id, -1);
  assert(g.enter(0));
  g.intro = 0;
  const h = g.h,
    e = g.enemies[0];
  const half = 0.4;
  Object.assign(h, { x: 0, z: 3.25, angle: Math.PI });
  g.enemies = Array.from({ length: 5 }, (_, i) => {
    const angle = wide ? B.offsets(5, half)[i] : 0,
      r = wide ? 4.7 : 3 + i * 1.665;
    return Object.assign(i ? structuredClone(e) : e, {
      x: -r * Math.sin(angle),
      z: 3.25 - r * Math.cos(angle),
      kind: 0,
      angle,
      hp: 1000,
      max: 1000,
      stun: 1.5,
      wind: null,
    });
  });
  B.unleash(g, { id: 3, count, angle: Math.PI, charge: 1, half, r: 0.12, length: 12 }, 15, 1);
  for (let j = 0; j < 94; j++) g.step(1 / 120);
  return { g, s };
}
test("fan and pierced rows have equal body counts but different connected shaft receipts", () => {
  for (const [wide, arrows] of [
    [true, [4, 5, 5, 5, 0, 0, 1]],
    [false, [4, 5, 1, 5, 0, 1, 5]],
  ]) {
    const { g, s } = flight(4, 5, wide);
    g.finish(false);
    assert.equal(g.tally.hits, 5);
    const r = s.fights[0];
    assert.deepEqual(r.arrows, arrows);
    const rows = journal.arrowStats(r.arrows);
    assert.deepEqual(rows, journal.arrowStats(g.trace.arrows));
    assert.deepEqual(F.load(JSON.stringify(s), s.time + 30000).fights, s.fights);
    const old = structuredClone(r);
    delete old.arrows;
    assert(journal.valid([old]));
    for (const bad of [
      [4, 5, 1, 6, 0, 1, 6],
      [4, 5, 0, 1, 0, 1, 1],
      [5, 1, 1, 1, 0, 0, 1],
      [4, 1, 1, 3, 2, 1, 5],
      [4, 4, 3, 5, 0, 2, 3],
      [4, 4, 1, 5, 0, 1, 4],
      [4, 1, 1, 5, 0, 2, 5],
      [4, 1, 1, 5, 0, 0, 5],
      [4, 0, 0, 0, 0, 0, 1],
      [4, 1, 1, 4, 0, 1, 3.5],
      [4, 0, 0, 0, 0, 0],
      null,
      "missing",
    ]) {
      assert(!journal.valid([{ ...r, arrows: bad }]), JSON.stringify(bad));
    }
  }
});
test("arrows count stopped shields, ignore misses and reset independently of a well", () => {
  const { g, s } = archer(3, -1);
  s.wins[0] = 1;
  assert(D.practice(g, 0, 7));
  g.intro = 0;
  g.use(0, g.enemies[0]);
  for (let j = 0; j < 90; j++) g.step(1 / 120);
  assert.deepEqual(g.trace.arrows, { shots: 1, connected: 1, bodies: 0, stopped: 1, multi: 0, best: 1 });
  assert.equal(g.tally.hits, 0);
  const run = archer(3, -1).g;
  assert(run.enter(0));
  const p = { id: 3, count: 5, angle: 0, charge: 1, half: 0.4, r: 0.12, length: 12 };
  run.intro = 0;
  run.enemies.forEach((e) => Object.assign(e, { z: -6, x: 0, stun: 1 }));
  run.h.z = 2;
  B.unleash(run, p, 12, 1);
  B.unleash(run, { id: 4, r: 0.2, x: 3, z: 3 }, 13, 1);
  for (let j = 0; j < 90; j++) run.step(1 / 120);
  assert.deepEqual(run.trace.arrows, { shots: 5, connected: 0, bodies: 0, stopped: 0, multi: 0, best: 0 });
  run.finish(false);
  assert.deepEqual(run.s.fights[0].arrows, [3, 5, 0, 0, 0, 0, 0]);
});
test("the attribute projection accounts for the target shell and inactive heads give no damage", () => {
  const imp = require("../../js/frost/impact");
  const base = archer(0, -1).g.attributes;
  for (let zone = 0; zone < 5; zone++)
    for (let kind = 0; kind < 3; kind++) {
      const shell = imp.armour({ zone }, { kind });
      for (let id = 1; id < 5; id++) {
        const stat = archer(id, -1).g.attributes;
        const head = C.resolve(id, shell, 1);
        const value = A.estimate(stat, 0, zone, kind);
        const ref = A.estimate({ ...base, attack: base.attack * head.harm }, 0, zone, kind);
        assert.deepEqual(value, ref);
      }
    }
  const s = F.initial(0),
    g = new F.World(s);
  assert.deepEqual(A.estimate(g.attributes, 0), A.estimate({ ...g.attributes, head: 4 }, 0));
});

test("the full draw, tip trajectory and spent reach agree exactly at release", () => {
  for (const id of C.styles.keys())
    for (const z of [4.1, 7.3, 11.8]) {
      const { g, h, e } = archer(id);
      g.intro = 0;
      Object.assign(h, { x: 0, z: 0, angle: 0 });
      Object.assign(e, { x: 0, z, angle: Math.PI });
      g.use(0, e);
      const line = B.nocked(g);
      const waiting = g.art.volley.draw;
      B.step(g, waiting.span);
      const arrow = g.art.volley.flying[0];
      const close = (a, b) => assert(Math.abs(a - b) < 1e-9, a + " = " + b);
      close(arrow.z + C.nose, line.z);
      close(arrow.left + arrow.z, 13.21);
      close(arrow.x, 0);
      close(arrow.speed * arrow.t, arrow.z);
      close(B.height(3, arrow.t, arrow), line.y);
      close(Math.atan(B.slope(arrow.t, arrow.speed, arrow)), line.pitch);
      const t = 0.272,
        dt = 0.031;
      const y = (u) => B.height(3, u, arrow);
      close(y(t + dt) + y(t - dt) - 2 * y(t), -C.gravity * dt * dt);
      close((y(t - dt) - y(t + dt)) / (2 * dt * arrow.speed), B.slope(t, arrow.speed, arrow));
      assert(y(t + dt) < y(t));
      assert(y(13.21 / arrow.speed) > 0.3);
    }
});
test("the initial reach catches an adjacent target, a moving shield and a crate before free flight", () => {
  for (const shield of [false, true]) {
    const { g, hits, effects, s } = archer(1, -1);
    s.wins[0] = 1;
    assert(D.practice(g, 0, shield ? 7 : 0));
    g.intro = 0;
    const e = g.enemies[0];
    Object.assign(g.h, { x: 0, z: 1.52, angle: Math.PI });
    Object.assign(e, { x: 0, z: 0, angle: 0 });
    const previous = new Map([[e, { x: 0.18, z: 0, angle: 0.1 }]]);
    g.use(0, e);
    B.step(g, g.art.volley.draw.span, previous);
    assert(!g.art.volley.flying.length);
    if (shield) {
      const p = effects.find((e) => e.k === "shieldHit")?.p;
      assert(p && Number.isFinite(p.shaftSlope));
      assert.equal(hits.length, 0);
    } else assert.equal(hits[0]?.contact.tip?.id, 1);
    assert.equal(g.trace.arrows.connected, 1);
  }
  const { g } = archer(1, -1);
  assert(D.practice(g, 0, 5));
  g.intro = 0;
  const crate = g.practice.freight[0];
  Object.assign(g.h, { x: crate.x, z: crate.z + crate.d + 0.51, angle: Math.PI });
  g.use(0, crate);
  B.step(g, g.art.volley.draw.span);
  assert(crate.hp < 100);
  assert.equal(g.art.volley.flying.length, 0);
  assert.equal(g.trace.arrows.connected, 0);
});
test("the projected copper crossing is continuous in height, with a real tangential loss at the bend", () => {
  const R = require("../../js/frost/ricochet");
  for (const id of [0, 1, 2, 4]) {
    let prior;
    for (const hz of [12, 24, 30, 60, 144, 240]) {
      const { g, effects } = archer(id, -1);
      assert(D.practice(g, 0, 5, false, true));
      g.intro = 0;
      const path = R.guide(g, g.h.angle);
      const { points, turn } = R.trajectory(g, path);
      const seen = points[turn];
      assert.deepEqual(points[turn], points[turn + 1]);
      g.click(R.board);
      for (let i = 0; i < hz; i++) g.step(1 / hz);
      const bank = effects.find((e) => e.k === "redirectArrow")?.p;
      const hit = effects.find((e) => e.k === "contact")?.p.entry;
      assert(bank && hit);
      const arc = { rise: C.elevation(bank.speed), after: bank };
      const same = (a, b) => assert(Math.abs(a - b) < 0.000001, a + " / " + b);
      same(bank.y, seen.y);
      same(bank.age, seen.age);
      same(C.vertical(bank.age, arc), bank.vy * path.slide);
      assert(Math.abs(C.vertical(bank.age, arc)) < Math.abs(bank.vy));
      for (const point of points) same(C.altitude(point.age, arc), point.y);
      const age = (hit.slope * bank.speed * bank.ratio + arc.rise + bank.kick) / C.gravity;
      same(C.altitude(age, arc), hit.height);
      assert(hit.height < bank.y && hit.height > 0);
      if (prior) {
        same(hit.slope, prior.slope);
        same(hit.height, prior.height);
      }
      prior = hit;
    }
  }
});
