"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const G = require("../../js/frost/gadgets");
const Road = require("../../js/frost/postroad");

function make(seed = 121) {
  const s = F.initial(0),
    events = [];
  const g = new F.World(
    s,
    (kind, data) => events.push([kind, data]),
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  return { g, s, events };
}
function delivery(s, id) {
  s.road.wins[id]++;
  assert(G.unlock(s, id));
  assert(G.valid(s));
}
function forge(g, id, level, style) {
  delivery(g.s, id);
  for (let r = 1; r < level; r++) {
    g.gain(G.cost(id, r));
    assert(G.upgrade(g, id, r));
  }
  if (style) assert(G.tune(g, id, style));
  assert(G.carry(g, id));
}

test("a delivery grants its own plan once, with no automatic equip or resource windfall", () => {
  const { g, s } = make();
  const stock = [...s.stock],
    before = structuredClone(s.equip),
    original = g.attributes;
  assert(G.valid(s));
  assert.equal(G.equipped(s), null);
  assert.equal(G.carry(g, 0), false);
  for (const i of [1, 0, 2]) {
    assert.equal(G.unlock(s, i), false);
    delivery(s, i);
    assert.equal(G.unlock(s, i), false);
    assert.equal(s.gadgets.active, -1);
    assert.equal(G.carry(g, i), true);
    assert.equal(G.equipped(s).id, i);
    assert.equal(G.carry(g, -1), true);
  }
  assert.deepEqual(s.stock, stock);
  assert.deepEqual(s.equip, before);
  assert.deepEqual(g.attributes, original);
  assert.deepEqual(s.gadgets.level, [1, 1, 1]);
  assert.deepEqual(G.initial(s), s.gadgets);
});

test("foreign blueprints, sparse arrays, unreached styles and invalid ids never become usable", () => {
  const { g, s } = make();
  for (const id of [-8, -1, 3, 0.5, "0", "map", "__proto__", null, NaN]) {
    assert(!G.unlock(s, id));
    assert(!G.tune(g, id, 1));
    assert(!G.carry(g, id));
    assert(!G.upgrade(g, id, 1));
    assert.equal(G.cost(id, 1), null);
    assert.equal(G.recipe(id), null);
  }
  for (const patch of [
    { active: 0 },
    { active: "0" },
    { active: null },
    { version: 2 },
    { level: [1, 0, 0] },
    { level: [0, 1, 0] },
    { style: [0, 0, 1] },
    { style: [0, 0, 0, 0] },
    { level: [, 0, 0] },
    { style: [0, 0, -1] },
    { level: [0, "0", 0] },
  ]) {
    const copy = { ...s, gadgets: { ...s.gadgets, ...patch } };
    assert(!G.valid(copy));
    assert.equal(G.equipped(copy), null);
  }
  delivery(s, 1);
  for (const value of [0, -1, 4, 2.6, "1", undefined, null]) {
    const copy = { ...s, gadgets: { ...s.gadgets, level: [0, value, 0] } };
    assert(!G.valid(copy));
  }
  assert(!G.tune(g, 1, 1));
  s.gadgets.style[1] = 1;
  assert(!G.valid(s));
});

test("upgrading checks every material and the quoted rank again, tuning remains free in town", () => {
  for (const id of [0, 1, 2]) {
    const { g, s } = make();
    delivery(s, id);
    assert(G.carry(g, id));
    for (const level of [1, 2]) {
      const price = G.cost(id, level);
      for (const slot of [1, 2, 3]) {
        s.stock = [...price];
        s.stock[slot]--;
        const before = [...s.stock];
        assert(!G.upgrade(g, id, level));
        assert.deepEqual(s.stock, before);
        assert.equal(s.gadgets.level[id], level);
      }
      s.stock = price.map((n) => n + 100);
      assert(G.upgrade(g, id, level));
      assert(!G.upgrade(g, id, level));
      assert(G.tune(g, id, 1));
      assert(!G.tune(g, id, 1));
      assert(G.tune(g, id, 0));
      assert.deepEqual(s.stock, [100, 100, 100, 100, 100]);
      assert.equal(s.gadgets.level[id], level + 1);
      assert(G.valid(s));
    }
    assert.equal(G.cost(id, 3), null);
    assert(!G.upgrade(g, id, 3));
    assert(G.equipped(s).mastered);
    s.road.wins[id]++;
    assert(!G.unlock(s, id));
    assert(G.equipped(s).mastered);
    assert.equal(s.gadgets.active, id);
  }
});

test("field deployments never allow free refits or purchases from an open shop", () => {
  const { g, s } = make();
  forge(g, 0, 2, 1);
  delivery(s, 1);
  g.gain(G.cost(0, 2));
  assert(g.enter(0));
  const before = structuredClone(s.gadgets),
    stock = [...s.stock];
  assert(!G.tune(g, 0, 0));
  assert(!G.carry(g, 1));
  assert(!G.carry(g, -1));
  assert(!G.upgrade(g, 0, 2));
  assert.deepEqual(s.gadgets, before);
  assert.deepEqual(s.stock, stock);
  g.home();
  assert(G.upgrade(g, 0, 2));
});
const P = require("../../js/frost/desktop");
const D = require("../../js/frost/fencing");
const B = require("../../js/frost/bulwark");
const C = require("../../js/frost/conditions");

test("eighteen-key desktop layouts keep their physical keys, even when Digit4 was taken", () => {
  const old = P.fresh();
  assert.equal(P.action(old, "Digit4"), "Digit4");
  old.keys.length = 18;
  old.keys[2] = "Digit4";
  old.keys[8] = "Numpad8";
  old.aim = 1;
  const mapped = P.read(JSON.stringify(old));
  assert.deepEqual(mapped.keys.slice(0, 18), old.keys);
  assert.equal(mapped.aim, 1);
  assert.equal(P.action(mapped, "Digit4"), "KeyE");
  assert.equal(P.action(mapped, mapped.keys[18]), "Digit4");
  assert(P.assign(mapped, 18, "Numpad2"));
  assert.equal(P.action(mapped, "Numpad2"), "Digit4");
  assert.deepEqual(P.read(JSON.stringify(mapped)), mapped);
});

function field(id, style = 0, level = style ? 2 : 1, men = 1) {
  const state = make(),
    { g } = state;
  forge(g, id, level, style);
  assert(g.enter(0));
  assert.equal(g.gadget.p.id, id);
  g.intro = 40;
  g.enemies = g.enemies.slice(0, men);
  const [e] = g.enemies;
  g.enemies.forEach((enemy, i) =>
    Object.assign(enemy, {
      x: 0,
      z: 1 - 1.5 * i,
      kind: 0,
      hp: 1000,
      max: 1000,
      angle: 0,
      buckler: null,
      wind: null,
      stun: 0,
      cool: 20,
    }),
  );
  return { ...state, e, a: g.gadget, p: g.gadget.p };
}
function run(g, duration, step = 0.025) {
  for (let i = 1; i <= Math.round(duration / step); i++) g.step(step);
}
function advance(g, dt, history = G.capture(g, null)) {
  g.time += dt;
  G.step(g, dt, history);
}

test("an equipped mechanism never enters training, a town or a post-result action", () => {
  for (const id of [0, 1, 2]) {
    const { g, a, s } = field(id);
    const saved = structuredClone(s.gadgets);
    g.h.dash = 0.5;
    assert(!G.use(g));
    g.h.dash = 0;
    assert(G.use(g));
    assert(!G.use(g));
    const when = a.ready;
    g.recall();
    assert.equal(g.gadget, a);
    assert.equal(a.ready, when);
    g.spawn();
    assert.equal(a.action, null);
    assert(!G.use(g));
    assert.equal(G.remaining(g), when);
    g.time = when;
    assert(G.use(g));
    g.finish(false);
    assert(!G.use(g));
    assert.equal(a.action, null);
    g.home();
    assert.equal(g.gadget, null);
    assert(!G.use(g));
    assert(D.practice(g, 0, 1));
    g.recall();
    assert.equal(g.gadget, null);
    assert(!G.use(g));
    assert.equal(G.absorb(g, 100, g.h, "claw"), 0);
    assert.deepEqual(s.gadgets, saved);
  }
});

test("snare winds up, binds guards without ice, and cannot stun bosses or invulnerable targets", () => {
  const { g, a, e, p, events } = field(0, 0, 1, 3);
  const [, boss, shield] = g.enemies;
  boss.kind = 2;
  Object.assign(shield, { x: 1.2, z: 1, shield: true });
  assert(G.use(g));
  run(g, 0.55);
  assert.equal(e.hp, e.max);
  assert.equal(a.hits, 0);
  run(g, 0.1);
  assert.equal(a.hits, 2);
  assert(e.hp < e.max && boss.hp < boss.max && shield.hp === shield.max);
  assert(e.stun > p.lock - 0.1 && C.ice(e) === 0);
  assert.equal(boss.stun, 0);
  assert(boss.strain > 0);
  assert.equal(g.tally.hits, 2);
  assert.equal(g.tally.dealt[0], 2000 - e.hp - boss.hp);
  assert.equal(events.filter(([k, v]) => k === "gearwork" && v.cue === "snap").length, 1);
  run(g, 1.6);
  assert.equal(a.hits, 2);
  assert.equal(a.action, null);
});

test("delayed pressure rewards an ambush but ignores a sweep completed before arming", () => {
  function crossed(wait) {
    const { g, a, e, events } = field(0, 1, 3);
    const impacts = [];
    const impact = g.hit.bind(g);
    g.hit = (...args) => {
      impacts.push(args);
      return impact(...args);
    };
    e.x = -3;
    assert(G.use(g, { x: 0, z: e.z }));
    advance(g, 0.2);
    let old = G.capture(g, null);
    e.x = 3;
    advance(g, 0.2, old);
    assert.equal(a.hits, 0);
    advance(g, wait);
    old = G.capture(g, null);
    e.x = -3;
    advance(g, 0.08, old);
    assert.equal(a.hits, 1);
    assert.equal(impacts[0][2], "snare");
    return {
      force: impacts[0][4],
      power: impacts[0][1],
      mastery: events.find(([k, v]) => k === "gearwork" && v.cue === "snap")[1].feature,
    };
  }
  const immediate = crossed(0.31),
    patient = crossed(1.88);
  assert(!immediate.mastery && patient.mastery);
  assert(Math.abs(patient.force / immediate.force - 1.4) < 1e-8);
  assert(Math.abs(patient.power / immediate.power - 1.4) < 1e-8);
});

test("an unused trap expires without a hit, duplicate deployment or a refund bypass", () => {
  const { g, a, e, p } = field(0);
  e.x = 4;
  assert(G.use(g, { x: 0, z: -100 }));
  assert.equal(a.action.z, g.h.z - p.reach);
  advance(g, 8);
  assert.equal(a.action, null);
  assert.equal(a.hits, 0);
  assert.equal(G.remaining(g), 4);
  assert(!G.use(g));
});

test("aegis pays only for post-armor wounds, obeys radius and walls, and records true mitigation", () => {
  const { g, a, e, p } = field(1, 1, 3);
  assert(G.use(g));
  const hp = g.h.hp,
    reserve = a.action.left;
  assert.equal(reserve, Math.round((g.attributes.hp * p.capacity) / 100));
  assert.equal(G.cover(g), p.reduction + 15);
  g.h.ward = 80;
  g.hurt(35, e, "claw");
  assert.equal(a.action.left, reserve);
  assert.equal(g.h.hp, hp);
  const wardSpent = 80 - g.h.ward;
  assert(wardSpent > 0);
  g.h.inv = 0;
  g.h.ward = 0;
  g.hurt(35, e, "claw");
  assert.equal(a.prevented, Math.floor(wardSpent * 0.67));
  assert.equal(g.h.hp, hp - wardSpent + a.prevented);
  assert.equal(g.tally.absorbed, wardSpent + a.prevented);
  assert.equal(g.tally.taken, wardSpent - a.prevented);
  g.h.x = 1.5;
  assert.equal(G.cover(g), 52);
  const original = g.combatFloor;
  g.combatFloor = (x) => x < 0.4 || x > 0.9;
  assert.equal(G.cover(g), 0);
  g.combatFloor = original;
  g.h.x = 3;
  assert.equal(G.cover(g), 0);
  assert.equal(G.absorb(g, 100, e, "spell"), 0);
  g.h.x = 0;
  assert.equal(G.absorb(g, 100, e, "direct"), 0);
  assert.equal(G.absorb(g, 10000, e, "spell"), reserve - Math.floor(wardSpent * 0.67));
  assert.equal(G.absorb(g, 100, e, "claw"), 0);
  assert.equal(G.cover(g), 0);
  assert.equal(a.prevented, reserve);
  run(g, 0.3);
  assert.equal(a.action, null);
});

test("elapsed field time cannot be spent after the boundary or between attempts", () => {
  const { g, a, e, p } = field(1);
  assert(G.use(g));
  g.advance(3600_000);
  assert.equal(G.remaining(g), p.reload);
  assert.equal(G.cover(g), p.reduction);
  g.time = p.life;
  assert.equal(G.absorb(g, 100, e, "claw"), 0);
  g.home();
  assert(g.enter(0));
  assert.notEqual(g.gadget, a);
  assert.equal(g.gadget.action, null);
  assert.equal(G.remaining(g), 0);
});

test("route settlement, recovery and reload own the unlock; no timed rewards or live flight survive", () => {
  const { g, s } = make();
  const reload = () => F.load(JSON.stringify(s), s.time);
  const legacy = structuredClone(s);
  delete legacy.road;
  delete legacy.gadgets;
  assert.deepEqual(F.load(JSON.stringify(legacy), s.time), s);
  for (const i of [0, 1, 2]) {
    s.wins[i] = 1;
    assert(Road.available(s, i));
    for (const repeat of [false, true]) {
      const j = Road.permit(g, i, 1);
      j.stage = 5;
      j.choices = [0, 0];
      s.road.journey = Road.clone(j);
      assert(Road.valid(s));
      g.caravan = { time: 80, cart: { hp: 200, max: 300 }, j, cleared: false };
      assert(!Road.deliver(g));
      assert.equal(s.gadgets.level[i], repeat ? 1 : 0);
      g.caravan.cleared = true;
      assert(Road.deliver(g));
      assert.equal(g.caravan.paid.device, repeat ? "" : G.types[i].name);
      assert.equal(s.gadgets.level[i], 1);
      assert(!Road.deliver(g));
      assert.equal(s.gadgets.active, -1);
      assert.deepEqual(reload(), s);
      g.caravan = null;
    }
  }
  g.gain(G.cost(1, 1));
  assert(G.upgrade(g, 1, 1));
  assert(G.carry(g, 1));
  assert(G.tune(g, 1, 1));
  assert(g.enter(0));
  assert(G.use(g));
  assert.equal(G.cover(g), 52);
  const restored = reload();
  assert.equal(restored.gadget, undefined);
  assert.deepEqual(restored.gadgets, s.gadgets);
  assert.equal(new F.World(restored).gadget, null);
  const captured = structuredClone(s);
  delete captured.gadgets;
  const rebuilt = F.load(JSON.stringify(captured), s.time);
  assert.deepEqual(rebuilt.gadgets, G.initial(s));
  for (const invalid of [{ active: 7 }, { level: [1, 1, 1] }, { level: [0, 2, 1] }, { style: [0, 2, 0] }]) {
    const damaged = structuredClone(s);
    Object.assign(damaged.gadgets, invalid);
    assert.throws(() => F.load(JSON.stringify(damaged), s.time));
  }
});

test("continuous contact catches crossing, grazing and stationary overlap, never a near miss", () => {
  const q = (x, z) => ({ x, z }),
    zero = q(0, 0);
  assert.equal(G.crossing(zero, zero, q(0.5, 0), q(0.5, 0), 1), 0);
  assert.equal(G.crossing(zero, zero, q(1.01, 0), q(1.01, 0), 1), Infinity);
  assert.equal(G.crossing(q(-3, 1), q(3, 1), zero, zero, 1), 0.5);
  assert.equal(G.crossing(q(-3, 1.01), q(3, 1.01), zero, zero, 1), Infinity);
  assert.equal(G.crossing(q(-3, 0), q(3, 0), q(3, 0), q(-3, 0), 1), 5 / 12);
  const { g, e, a } = field(2);
  e.x = -2;
  e.z = 3.2;
  assert(G.use(g, { x: 0, z: -1 }));
  const old = G.capture(g, null);
  e.x = 2;
  advance(g, 0.1, old);
  assert.equal(a.hits, 1);
  assert(e.hp < e.max);
});

test("shuttle passes use first-contact order, per-leg limits and 3D return heading", () => {
  for (const step of [1 / 24, 1 / 60, 1 / 120]) {
    const { g, a } = field(2, 0, 3, 4);
    const [near, second, third, far] = g.enemies;
    g.enemies.reverse();
    const contacts = [];
    const hit = g.hit.bind(g);
    g.hit = (e, amount, source, origin, ...args) => {
      contacts.push({ e, amount, source, origin });
      return hit(e, amount, source, origin, ...args);
    };
    assert(G.use(g));
    for (let t = 0; t < 2; t += step) advance(g, step);
    assert.deepEqual(
      contacts.map((x) => x.e),
      [near, second, third, third, second, near],
    );
    assert(contacts.every((c) => c.source === "shuttle"));
    assert(contacts[0].origin.z > near.z);
    assert(contacts[5].origin.z < near.z);
    assert(contacts[5].amount > contacts[0].amount * 1.6);
    assert.equal(far.hp, far.max);
    assert.equal(a.hits, 6);
    assert(a.caught > 0);
    assert.equal(a.action, null);
  }
});

test("short-rebound style turns on one strike; moving the hero bends the return path", () => {
  const { g, e, a, p } = field(2, 1, 3, 2);
  const other = g.enemies[1];
  assert(G.use(g));
  advance(g, 0.2);
  assert.equal(a.hits, 1);
  assert(a.action.turn >= 0 && a.action.turn < p.reach / p.speed && !a.action.back);
  assert.equal(other.hp, other.max);
  e.x = -2;
  g.h.x = 4;
  other.x = 2;
  other.z = (g.h.z + a.action.z) * 0.5;
  for (let i = 0; i < 30; i++) advance(g, 0.025);
  assert.equal(a.hits, 2);
  assert(other.hp < other.max);
  assert(a.caught > 0);
});

test("a raised buckler reflects a frontal shuttle; approaching from behind drains no shield", () => {
  for (const facing of [0, Math.PI]) {
    const { g, e, a } = field(2, 1, 2);
    e.angle = facing;
    e.buckler = B.create(0, true);
    const shield = e.buckler.hp;
    assert(G.use(g));
    advance(g, 0.17);
    assert(a.action.turn >= 0);
    if (facing === 0) {
      assert.equal(a.hits, 0);
      assert.equal(e.hp, e.max);
      assert(e.buckler.hp < shield);
      assert.equal(g.tally.flanks, 0);
      const deflected = e.buckler.hp;
      for (let i = 0; i < 30; i++) advance(g, 0.025);
      assert.equal(a.hits, 0);
      assert.equal(e.hp, e.max);
      assert.equal(e.buckler.hp, deflected);
      assert.equal(g.tally.flanks, 0);
    } else {
      assert.equal(a.hits, 1);
      assert.equal(e.buckler.hp, shield);
      assert.equal(g.tally.flanks, 1);
    }
  }
});

test("a wall blocks the trap radius, the field and both legs of a thrown blade", () => {
  for (const id of [0, 1, 2]) {
    const { g, a, e } = field(id);
    g.combatFloor = (x, z) => z < 2.18 || z > 2.58;
    assert(G.use(g));
    if (id === 0) assert(a.action.z > 2.58);
    if (id === 1) {
      g.h.z = e.z;
      assert.equal(G.cover(g), 0);
    }
    for (let i = 0; i < 90; i++) advance(g, 0.025);
    assert.equal(a.hits, 0);
    assert.equal(e.hp, e.max);
  }
});

test("quick taps preserve assisted aim while a held key uses the actual, clipped mouse point", () => {
  const quick = { x: 1, z: 3 },
    mouse = { x: -5, z: 4 };
  for (const id of [0, 2]) {
    const { g, a } = field(id);
    assert(G.press(g, "Digit4"));
    assert(!G.press(g, "Digit4"));
    assert(!G.command(g));
    assert(!G.use(g, mouse));
    advance(g, 0.03);
    assert.equal(G.guide(g, mouse), null);
    assert(!G.release(g, "Numpad4", quick, mouse));
    assert.equal(a.uses, 0);
    assert.equal(a.ready, 0);
    assert(G.release(g, "Digit4", quick, mouse));
    assert.equal(a.uses, 1);
    assert(!a.aim);
    assert(!G.release(g, "Digit4", quick, mouse));
    assert(a.action.angle > 0);
    assert.equal(a.ready, 0.03 + a.p.reload);

    const { g: h, a: b } = field(id);
    h.combatFloor = (x, z) => x >= -1.71;
    assert(G.press(h, "Numpad8"));
    advance(h, G.hold + 0.03);
    const guide = G.guide(h, mouse);
    assert(guide.blocked);
    assert(guide.x >= -1.71 && guide.x < -1.55);
    assert.equal(guide.z, h.h.z);
    assert(!b.action);
    assert(G.release(h, "Numpad8", quick, mouse));
    assert.equal(b.action.angle, guide.angle);
    if (id === 0) {
      assert.equal(b.action.x, guide.x);
      assert.equal(b.action.z, guide.z);
    } else {
      advance(h, 0.24);
      assert(b.action.obstacle);
      assert(Math.abs(guide.x - b.action.x) <= 0.121);
    }
    assert.equal(b.uses, 1);
    assert.equal(b.secondary, 0);
  }
});

test("disarming a held mechanism never banks a later activation, even with matched replacement gear", () => {
  const invalidate = [
    (g) => {
      g.h.dash = 0.25;
    },
    (g) => {
      g.gadget.ready = g.time + 1;
    },
    (g) => {
      g.h.hp = 0;
    },
    (g) => {
      g.art.change = { waiting: true };
    },
    (g) => {
      g.wave++;
    },
    (g) => {
      g.result = "defeat";
    },
    (g) => {
      g.s.equip[0] = structuredClone(g.s.equip[0]);
    },
    (g) => {
      g.s.equip[9] = {};
    },
    (g) => {
      g.enemies.forEach((e) => (e.shield = true));
    },
    (g) => {
      g.spawn();
    },
    (g) => {
      g.home();
    },
  ];
  for (const id of [0, 2])
    for (const invalidateAim of invalidate) {
      const { g, a } = field(id);
      assert(!G.press(g, ""));
      assert(G.press(g, "Digit4"));
      advance(g, 0.22);
      assert(G.guide(g, { x: 0, z: -2 }));
      assert(G.cancel(g));
      assert(!G.cancel(g));
      assert(!G.release(g, "Digit4", null, null));
      assert(G.press(g, "ShiftRight"));
      assert(!G.release(g, "ShiftLeft", null, null));
      invalidateAim(g);
      advance(g, 0.01);
      assert(!G.release(g, "ShiftRight", null, null));
      assert.equal(a.uses, 0);
      assert(!a.action);
      if (g.gadget) assert.equal(a.aim, null);
    }
});

test("the fixed shield and the mouse button deploy immediately with no extra key-up cast", () => {
  const { g, a } = field(1);
  assert(G.press(g, "Digit4"));
  assert(G.cover(g) > 0);
  assert(!G.release(g, "Digit4", null, null));
  assert(!G.command(g));
  assert(!a.aim);
  assert.equal(a.uses, 1);
  for (const id of [0, 2]) {
    const { g: h, a: u } = field(id);
    assert(G.command(h));
    assert(!u.aim);
    assert(u.action);
    assert.equal(u.uses, 1);
    assert(!G.command(h));
  }
});

test("secondary snare catches a target in the outer band only and respects cover, time and rank", () => {
  for (const style of [0, 1])
    for (const wait of [0.31, 1.4]) {
      const { g, a, e, p, events } = field(0, style, 3);
      const destination = { x: 0, z: e.z };
      e.x = 5;
      assert(G.use(g, destination));
      const ready = a.ready;
      assert(!G.command(g));
      advance(g, a.action.armed + wait);
      assert(!G.command(g));
      e.x = p.radius - 0.066;
      const normal = g.clearSight.bind(g);
      g.clearSight = () => false;
      assert(!G.command(g));
      g.clearSight = normal;
      e.shield = true;
      assert(!G.command(g));
      e.shield = false;
      assert.equal(G.alternate(g), "snap");
      assert(G.press(g, "Digit4"));
      assert(!G.release(g, "Digit4", null, null));
      assert(!G.command(g));
      assert.equal(G.alternate(g), "");
      assert.equal(a.hits, 1);
      assert.equal(a.uses, 1);
      assert.equal(a.secondary, 1);
      assert.equal(a.ready, ready);
      assert(e.hp < e.max && e.stun > 0);
      const snaps = events.filter(([name, event]) => name === "gearwork" && event.cue === "snap");
      assert.equal(snaps.length, 1);
      assert.equal(snaps[0][1].feature, wait >= 1.2);
      advance(g, 3.5);
      assert(!G.command(g));
    }
});

test("early recall reverses only a live outbound blade and never restarts the cooldown", () => {
  const { g, a, e, events } = field(2, 0, 3, 2);
  const other = g.enemies[1];
  assert(G.use(g));
  const ready = a.ready;
  advance(g, 0.061);
  assert(!G.command(g));
  advance(g, 0.167);
  assert(e.hp < e.max && other.hp === other.max);
  const z = a.action.z;
  assert.equal(G.alternate(g), "recall");
  assert(G.command(g));
  assert.equal(a.action.turn, a.action.age);
  assert(!G.command(g));
  advance(g, G.pause - 0.005);
  assert.equal(a.action.z, z);
  assert(!G.press(g, "Numpad5"));
  advance(g, 0.035);
  assert(a.action.z > z);
  assert(!G.command(g));
  for (let i = 0; i < 20; i++) advance(g, 0.03);
  assert.equal(a.action, null);
  assert.equal(a.uses, 1);
  assert.equal(a.secondary, 1);
  assert.equal(a.hits, 2);
  assert.equal(other.hp, other.max);
  assert.equal(a.ready, ready);
  assert.equal(events.filter(([name, event]) => name === "gearwork" && event.cue === "turn").length, 1);
});

test("a moving blade completes before a queued handover, a stationary snare never locks the loadout", () => {
  const K = require("../../js/frost/kits");
  for (const id of [0, 2]) {
    const { g, s } = make();
    forge(g, id, 1, 0);
    const first = s.equip[0];
    assert(K.save(g, 0, "早霜"));
    s.bag.push({ ...first, base: first.base + 8, kit: 0 });
    assert(g.equip(0));
    assert(g.enter(0));
    g.intro = 40;
    const other = s.equip[0];
    for (const e of g.enemies) {
      e.hp = e.max = 5000;
      e.x = 4;
    }
    assert(G.use(g, { x: 0, z: -5 }));
    assert(K.draw(g, 0));
    assert.equal(g.art.change.ready, id === 0);
    run(g, 0.55);
    assert.equal(s.equip[0], id === 2 ? other : first);
    if (id === 2) {
      assert(g.gadget.action.retired < 0);
      assert(!G.command(g));
    } else {
      assert(g.gadget.action.sprung < 0);
    }
    run(g, 1.4);
    assert.equal(s.equip[0], first);
    assert.equal(g.gadget.uses, 1);
    assert.equal(g.gadget.secondary, 0);
  }
});

test("the recap counts only lost HP and identifies a field’s contribution to existing shield totals", () => {
  for (const id of [0, 2]) {
    const { g, a, e } = field(id);
    assert.equal(G.report(g), null);
    e.hp = 1;
    assert(G.command(g));
    run(g, 1.8);
    assert.equal(a.hits, 1);
    assert.equal(a.damage, 1);
    assert.deepEqual(G.report(g), { title: G.types[id].name + " × 1", amount: "伤害 1", detail: "命中 1" });
    g.home();
    assert.equal(G.report(g), null);
  }
  const { g, a, e } = field(1);
  assert(G.command(g));
  g.h.ward = 3;
  g.hurt(62, e, "spell");
  assert(a.prevented > 0);
  assert.equal(g.tally.absorbed, 3 + a.prevented);
  assert.equal(G.report(g).amount, "分摊 " + a.prevented);
  assert.equal(G.report(g).detail, "已计入护盾吸收");
});
