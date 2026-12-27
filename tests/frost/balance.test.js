"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  M = require("../../js/frost/melee"),
  B = require("../../js/frost/ballistics"),
  K = require("../../js/frost/kits"),
  S = require("../../js/frost/bulwark");
const vault = require("../../js/frost/vault")(F, "test.balance", false);
const ids = A.weapons.map((_, i) => i);
const bands = A.stations.map((_, i) => i);
const close = (x, y) => assert(Math.abs(x - y) < 1e-8, x + " != " + y);
function shop(id = 0) {
  const s = F.initial(1);
  s.wins.fill(1);
  s.stock.fill(2345);
  s.sigil = -1;
  s.equip[0] = A.styled({ ...s.equip[0], base: 234 }, id, 1, 4);
  return new F.World(
    s,
    () => {},
    () => 0.5,
  );
}
function drill(id, band, mode = 0, zone = 0) {
  const g = shop(id);
  if (band !== undefined) assert(A.temper(g, 0, "weight", band));
  const events = [];
  g.emit = (type, p) => events.push({ type, p });
  assert(D.practice(g, zone, mode));
  g.intro = 0;
  const get = (type) => events.filter((v) => v.type === type).map((v) => v.p);
  return { g, h: g.h, e: g.enemies[0], get };
}
function step(g, t, hz = 90) {
  while (t > 1e-9) {
    const dt = Math.min(1 / hz, t);
    g.step(dt);
    t -= dt;
  }
}
test("a detent belongs to the weapon, installs once and preserves socket contents, finish and forged rolls", () => {
  const g = shop(),
    s = g.s;
  const w = s.equip[0];
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 0));
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 1));
  w.imprint.mods = [{ id: A.table.findIndex((t) => t.key === "force"), rank: 2, roll: 79 }];
  const before = structuredClone(s);
  const q = A.quote(g, 0, "weight", 4);
  assert.deepEqual(s, before);
  assert.deepEqual(q.cost, [0, 6, 2, 1, 18]);
  assert.deepEqual(q.next, { ...w.imprint, weight: 4 });
  q.cost.fill(0);
  q.next.stones[0] = 5;
  assert(A.temper(g, 0, "weight", 4));
  assert.deepEqual(w.imprint, { ...before.equip[0].imprint, weight: 4 });
  assert(A.saved(w));
  const stock = s.stock.slice();
  assert.deepEqual(
    stock,
    before.stock.map((n, i) => n - A.fittingCost[i]),
  );
  assert(!A.temper(g, 0, "weight", 4));
  assert(!A.quote(g, 0, "weight", 4));
  for (const n of [0, 2, 4, 3, 1, 0]) {
    assert.deepEqual(A.quote(g, 0, "weight", n).cost, [0, 0, 0, 0, 0]);
    assert(A.temper(g, 0, "weight", n));
    assert.equal(g.attributes.balance.band, n);
    assert.equal(s.equip[0], w);
    assert.deepEqual(w.imprint, { ...before.equip[0].imprint, weight: n });
    assert.deepEqual(s.stock, stock);
  }
  assert.deepEqual(s.arsenal, before.arsenal);
  assert.deepEqual(vault.read(vault.pack(s), s.time), s);
  assert.deepEqual(K.find([w], -1, "迅捷 配重", 0), [0]);
});
test("old weapons keep neutral response, bad seats and missing materials cannot debit or alter a save", () => {
  const g = shop(),
    s = g.s;
  const legacy = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(legacy, s);
  const idle = g.attributes;
  assert.equal(idle.balance.fitted, false);
  assert.equal(idle.balance.beat, 1);
  const save = structuredClone(s);
  for (const n of ["1", null, -1, 1.9, 5, [], {}, NaN]) {
    assert(!A.quote(g, 0, "weight", n));
    assert(!A.temper(g, 0, "weight", n));
    const bad = structuredClone(save);
    bad.equip[0].imprint.weight = n;
    assert.throws(() => F.load(JSON.stringify(bad), s.time));
  }
  for (let slot = 1; slot < A.slots.length; slot++) {
    assert(!A.temper(g, slot, "weight", 2));
    const m = { ...A.profile(s.equip[slot]), forged: true, weight: 0 };
    assert(!A.validItem({ ...s.equip[slot], imprint: m }));
  }
  assert.deepEqual(s, save);
  s.stock[3] = 0;
  const broke = structuredClone(s);
  assert(!A.temper(g, 0, "weight", 0));
  assert.deepEqual(s, broke);
  s.stock[3] = 3;
  assert(A.temper(g, 0, "weight", 2));
  assert.equal(g.attributes.balance.fitted, true);
  assert.deepEqual(A.compare(idle, g.attributes, D.preview(s)), []);
  assert(D.practice(g, 0, 0));
  const playing = structuredClone(s);
  assert(!A.temper(g, 0, "weight", 0));
  assert.deepEqual(s, playing);
});
test("all 35 physical positions trade speed for hit damage, inertia and pressure without buffing specials", () => {
  const table = structuredClone(A.weapons);
  for (const id of ids) {
    const g = shop(id);
    const base = g.attributes;
    let previous = null;
    for (const n of bands) {
      assert(A.temper(g, 0, "weight", n));
      const s = g.attributes,
        b = s.balance;
      const x = A.estimate(s, D.preview(g.s));
      assert.equal(b.fitted, true);
      assert(b.beat > 0.85 && b.beat < 1.15);
      close(b.inertia, b.beat ** 2);
      if (previous) {
        assert(previous.y < b.y && previous.step < x.step);
        assert(previous.power < b.power && previous.pressure < A.pressure(s));
        assert(previous.min < x.min && previous.max < x.max);
      }
      previous = { ...x, ...b, pressure: A.pressure(s) };
      for (const src of ["art", "flurry", "salvo", "riposte", "meteor", "gravity", "star", "toll", "echo"]) {
        const e = { kind: 0, hp: 1, max: 1 };
        assert.equal(A.factor(s, 0, e, 0, src), A.factor(base, 0, e, 0, src));
      }
      for (let i = 1; i < 5; i++) assert.equal(A.interval(base, i, 3), A.interval(s, i, 3));
      if (n === 2) assert.deepEqual(A.compare(base, s, D.preview(g.s)), []);
      else assert(A.compare(base, s, D.preview(g.s)).some((v) => v.text.includes("破防力")));
      for (const haste of [1, 1.85])
        for (const spread of [false, true])
          for (const combo of [0, 1, 2]) {
            const cd = A.interval({ ...s, haste }, 0, 0.46) * 0.7;
            if (B.ranged(id)) assert(B.drawTime(id, b.beat) < cd);
            else {
              const motion = M.timeline(id, combo, cd, spread, b.beat);
              assert(motion.wind > 0 && motion.wind + motion.half < motion.life && motion.life < cd);
            }
          }
    }
  }
  assert.deepEqual(A.weapons, table);
});
test("normal attacks land once at the expected release, in the preview range with measured recoil", () => {
  for (const id of ids) {
    const measures = [];
    for (const n of bands) {
      const { g, h, e, get } = drill(id, n);
      const x = A.estimate(g.attributes, D.preview(g.s));
      const b = g.attributes.balance;
      g.use(0);
      close(h.cd[0], x.step);
      if (B.ranged(id)) {
        const draw = B.drawTime(id, b.beat);
        close(g.art.volley.draw.span, draw);
        close(h.swing, 0.32 * b.beat);
        step(g, draw - 1e-5);
        assert.equal(get("loose").length, 0);
        step(g, 2e-5);
        assert.equal(get("loose").length, 1);
        assert.equal(get("hit").length, 0);
      } else {
        const c = g.art.cut,
          ref = M.timeline(id, 0, x.step, false, b.beat);
        close(c.life, ref.life);
        close(c.wind, ref.wind);
        close(c.inertia, b.inertia);
        step(g, c.wind - c.half - 1e-5);
        assert.equal(get("hit").length, 0);
      }
      step(g, 0.272);
      const [hit] = get("hit");
      assert.equal(get("hit").length, 1, [id, n].join("/"));
      assert(hit.n >= x.min && hit.n <= x.max, [id, n, x.min, hit.n, x.max].join("/"));
      measures.push([hit.n, hit.contact.point.speed, hit.contact.force, e.strain]);
    }
    for (let i = 1; i < measures.length; i++)
      measures[i].forEach((v, j) =>
        assert(v > measures[i - 1][j], [id, i, j, JSON.stringify(measures)].join("/")),
      );
  }
});
test("shield wear follows the actual detent, an empowered attack does not inherit its multiplier", () => {
  for (const id of ids) {
    const special = [];
    for (const n of bands) {
      const { g, e } = drill(id, n, 7, 1);
      const hp = e.buckler.hp;
      const expected = S.pressure(g.attributes, id, 1);
      g.use(0);
      step(g, 0.369);
      assert.equal(hp - e.buckler.hp, expected, [id, n, expected].join("/"));
      assert.equal(g.tally.measuredHits, 0);
      assert.equal(g.tally.sweetHits, 0);
      const other = drill(id, n, 7, 1);
      other.g.hit(other.e, 80, id === 3 ? "salvo" : "art", other.h, 1.117);
      special.push(hp - other.e.buckler.hp);
    }
    assert.equal(new Set(special).size, 1);
  }
});
test("the intercept hint and real crossings agree for all twenty-five melee fittings", () => {
  for (const id of [0, 1, 2, 5, 6])
    for (const n of bands)
      for (const hz of [24, 90, 180]) {
        const { g, e, h, get } = drill(id, n, 3, 1);
        Object.assign(e, { x: 0, z: 0, angle: 0, hp: e.max * 0.98, cool: 0 });
        Object.assign(h, { x: 0, z: 2.293, angle: Math.PI });
        g.ai(e, 0.001);
        const w = e.wind;
        const key = [id, n, hz].join("/");
        const at = h.hp;
        step(g, w.max - 0.388, hz);
        for (let i = 0; i < 118 && !D.intercept(g); i++) step(g, 0.002, hz);
        assert.equal(D.intercept(g), e, key);
        g.use(0);
        assert(g.art.cut.crossing, key);
        step(g, w.t + 0.038, hz);
        assert.equal(get("bind").length, 1, key);
        assert.equal(h.hp, at, key);
        assert.equal(g.tally.binds, 1, key);
      }
});
test("full town recall can retune a paid detent, while gear-only and mid-fight draws keep its live setting", () => {
  const g = shop(1),
    s = g.s;
  const w = s.equip[0];
  assert(K.save(g, 0, "斧柄"));
  assert(A.temper(g, 0, "weight", 0));
  assert(A.refit(g, 0, 2, 4, 3));
  assert(K.save(g, 1, "锤柄"));
  assert(A.temper(g, 0, "weight", 4));
  assert(K.apply(g, 0));
  assert.equal(s.equip[0], w);
  assert.equal(w.imprint.skin, 1);
  assert.equal(w.imprint.weight, 4);
  // The axe bookmark predates the fitting. The hammer bookmark includes
  // a paid band zero, but a gear-only change must not retune the haft.
  const paid = s.stock.slice();
  assert(K.apply(g, 1, false));
  assert.equal(s.equip[0], w);
  assert.equal(w.imprint.skin, 2);
  assert.equal(w.imprint.weight, 4);
  assert.equal(K.preview(g, 1).retune, 1);
  assert(K.apply(g, 1));
  assert.equal(s.equip[0], w);
  assert.equal(w.imprint.weight, 0);
  assert.deepEqual(s.stock, paid);
  // Retune away from the bookmark so the draw test can tell if combat
  // inadvertently applies the full in-town preset.
  assert(A.temper(g, 0, "weight", 4));
  s.bag.push(A.styled(A.blank(0), 3, 2, 3));
  assert(g.equip(0));
  const bow = s.equip[0];
  const price = s.stock.slice();
  assert(A.temper(g, 0, "weight", 0));
  assert.deepEqual(
    s.stock,
    price.map((v, i) => v - A.fittingCost[i]),
  );
  assert(K.save(g, 2, "弓梢"));
  assert(D.practice(g, 0, 1));
  const first = g.attributes;
  assert(first.balance.beat < 1);
  for (const i of [0, 2, 1, 2]) {
    assert(K.draw(g, i));
    step(g, 1.4);
    assert.equal(g.s.equip[0], i === 2 ? bow : w);
    assert.equal(g.attributes.balance.band, i === 2 ? 0 : 4);
    assert.equal(g.s.equip[0].imprint.skin, [1, 2, 3][i]);
    assert.deepEqual(g.attributes.balance, A.balance([1, 2, 3][i], i === 2 ? 0 : 4));
  }
  assert.deepEqual(g.attributes, first);
  assert.equal(bow.imprint.weight, 0);
  assert.equal(w.imprint.weight, 4);
  assert.deepEqual(vault.read(vault.pack(s), s.time), s);
});

test("changing the physical grip moves the impact band and only a live edge can relieve the wrist", () => {
  const P = require("../../js/frost/physics");
  for (const id of ids) {
    const off = A.balance(id).bandRange;
    if (id > 2) {
      assert.equal(off, null);
      continue;
    }
    const seen = new Set();
    for (const seat of bands) {
      const zone = A.balance(id, seat).bandRange;
      assert(zone.low > 1.41 && zone.high < 2.91 && zone.high > zone.low);
      seen.add(zone.low);
    }
    assert.equal(seen.size, 5);
    assert.equal(A.leverage(off, NaN), 0);
    const contact = { point: { arm: id, speed: 1, elastic: 0.42 }, yaw: 1 };
    const a = { h: {} },
      b = { h: {} };
    P.grip(a, contact);
    P.grip(b, { ...contact, leverage: off.pressure });
    close(b.h.grip.force, 0.74 * a.h.grip.force);
    const { g, e } = drill(id, 3);
    g.hit(e, 1, "blade");
    g.hit(e, 1, "art");
    g.hit(e, 1, "meteor");
    assert.equal(g.tally.measuredHits, 0);
    assert.equal(g.tally.sweetHits, 0);
  }
});

test("large foes use the same offset for the reach check and the contact meter, restarting clears both counters", () => {
  for (const id of [0, 1, 2]) {
    const { g, h, e, get } = drill(id, 2, 3, 0);
    const { low, pressure } = g.attributes.balance.bandRange;
    const distance = low + 1.15 + 0.23;
    g.zone = 3;
    Object.assign(e, { x: 0, z: 0, angle: 0, cool: 9 });
    Object.assign(h, { x: 0, z: distance, angle: Math.PI });
    g.ai = () => {};
    g.use(0, e);
    step(g, 0.33);
    const hit = get("hit")[0];
    assert(hit, "centre too far for a normal foe " + id);
    close(hit.contact.range, distance);
    assert.equal(hit.contact.leverage, pressure);
    assert.equal(g.tally.sweetHits, 1);
    assert.equal(g.tally.measuredHits, 1);
    assert(D.practice(g, 0, 3, true));
    assert.equal(g.tally.measuredHits, 0);
    assert.equal(g.tally.sweetHits, 0);
  }
});
