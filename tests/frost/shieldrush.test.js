"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/fencing"),
  R = require("../../js/frost/shieldrush"),
  A = require("../../js/frost/arsenal"),
  P = require("../../js/frost/physics"),
  B = require("../../js/frost/bulwark");
function yard(zone = 0, id = 0, skin = 0, distance = 1.28, side = 0, elite = 0) {
  const s = F.initial(1);
  s.equip[0] = A.styled(s.equip[0], id, 1, 4);
  s.equip[9] = A.styled(s.equip[9], skin, 1, 4);
  s.wins = [1, 1, 1];
  const events = [];
  const g = new F.World(
    s,
    (kind, p) => events.push({ kind, p }),
    () => 0.53,
  );
  C.practice(g, zone, 7);
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  e.x = side;
  e.z = distance;
  e.angle = Math.PI;
  e.elite = elite;
  h.x = h.z = h.angle = 0;
  const get = (type) => events.filter((a) => a.kind === type).map((a) => a.p);
  return { g, e, h, a: e.buckler, get };
}
function wait(g, t, hz = 120) {
  for (let i = 0; i < Math.ceil(t * hz); i++) {
    const dt = Math.min(1 / hz, t - i / hz);
    if (dt > 0) g.step(dt);
  }
}

test("opposing convex shields meet on both finite faces at arbitrary world bearings", () => {
  const { e, h } = yard();
  let faces = 0,
    rims = 0;
  for (let zone = 0; zone < 3; zone++)
    for (const elite of [0, 1])
      for (let skin = 0; skin < 3; skin++) {
        e.buckler = B.create(zone, true);
        e.elite = elite;
        const f = R.face(skin);
        for (const shift of [0, 0.133, -0.154, 0.326, -0.371, 0.518, -0.501])
          for (const yaw of [-0.31, 0, 0.26]) {
            let initial;
            for (let j = 0; j < 18; j++) {
              const a = (j * Math.PI) / 9,
                s = Math.sin(a),
                c = Math.cos(a);
              Object.assign(h, { angle: a, x: 1.714, z: -2.581 });
              Object.assign(e, {
                angle: a + Math.PI + yaw,
                x: h.x + s * 1.674 + c * shift,
                z: h.z + c * 1.674 - s * shift,
              });
              const hit = R.pair(h, f, e);
              if (j === 0) initial = hit;
              else assert.equal(!!hit, !!initial);
              if (!hit) continue;
              faces++;
              if (Math.abs(hit.side) > 0.999 || Math.abs(hit.own) > 0.999) rims++;
              assert(Math.abs(hit.depth - initial.depth) < 1e-5);
              assert(Math.abs(hit.side - initial.side) < 1e-4);
              assert(Math.abs(Math.hypot(hit.nx, hit.nz) - 1) < 1e-9);
              const x = f.x + f.w * hit.own,
                z = f.z - f.curve * hit.own ** 2;
              const err = Math.hypot(
                hit.x + (s * hit.depth) / hit.push - h.x - c * x - s * z,
                hit.z + (c * hit.depth) / hit.push - h.z + s * x - c * z,
              );
              assert(err < 0.003, "unpaired faces " + [zone, skin, shift, yaw, err]);
              assert(hit.side >= -1 && hit.side <= 1 && hit.own >= -1 && hit.own <= 1);
            }
          }
      }
  assert(faces > 4000 && rims > 10, "missing rims " + [faces, rims]);
});
test("raising a shield settles both feet without rolling an attack, block or riposte", () => {
  for (const zone of [0, 1, 2])
    for (const skin of [0, 1, 2])
      for (const elite of [0, 1]) {
        const { g, h, e, get, a } = yard(zone, 0, skin, 1.215, 0, elite);
        e.z = B.centre(e).z + 0.424;
        const start = e.z;
        assert(C.guard(g, e));
        assert(g.art.press.front.back > 0.251);
        const life = a.hp,
          hp = h.hp;
        wait(g, 0.21);
        const x = R.pair(h, g.art.press.front, e);
        assert(x && Math.abs(x.depth) < 0.002, JSON.stringify(x));
        assert(g.art.press.front.back < 0.003 && h.z < -0.08 && e.z > start + 0.12);
        assert.equal(a.hp, life);
        assert.equal(h.hp, hp);
        assert.equal(get("shieldHit").length, 0);
        assert.equal(g.tally.bashes + g.tally.blocked + g.tally.shieldsBroken + g.art.parried, 0);
        assert(g.art.guard > 0);
        wait(g, 0.3);
        assert(!g.art.press);
      }
});
test("one deliberate tap drives either shield away, scales with mass and cannot be auto-triggered", () => {
  const step = (zone, id, skin, hz, elite = 0, offset = 0) => {
    const { g, e, h, a, get } = yard(zone, id, skin, 1.51, offset, elite);
    const health = e.hp,
      armor = a.hp,
      valor = g.art.valor;
    assert(C.guard(g, { x: 0, z: 2 }));
    g.use(0);
    wait(g, 0.093, hz);
    assert.equal(g.tally.bashes, 0);
    const z = e.z,
      b = h.z;
    assert(R.available(g));
    assert(C.drive(g));
    assert(!C.drive(g));
    assert.equal(C.defend(g, e, "claw", e), 1);
    assert(!C.incomingGuard(g, e));
    wait(g, 0.024, hz);
    assert.equal(a.hp, armor);
    wait(g, 0.15, hz);
    assert.equal(g.tally.bashes, 1);
    assert(!g.art.press && g.art.block?.press && g.art.recoil > 0 && g.art.guard === 0);
    assert(!C.guard(g));
    assert(!C.drive(g));
    const [hit] = get("shieldHit");
    assert.equal(hit.n, armor - a.hp);
    assert.equal(g.tally.bashWear, hit.n);
    assert.equal(hit.material, B.styles[zone].material);
    assert.equal(hit.point.arm, -1);
    assert.equal(hit.source, "shieldDrive");
    assert.equal(g.tally.blockedByShield + g.tally.blocked + g.art.parried, 0);
    assert.equal(g.art.valor, valor);
    assert.equal(e.hp, health);
    assert(e.flex && h.flex && e.knockZ > 0 && h.knockZ < 0);
    wait(g, 0.372, hz);
    assert(!g.art.block && !g.art.recoil && g.art.defense > 0);
    assert.equal(get("shieldDrive").length, 1);
    assert.equal(get("shieldHit").length, 1);
    return { n: hit.n, push: e.z - z, back: b - h.z, x: e.x };
  };
  for (let zone = 0; zone < 3; zone++)
    for (const id of [0, 1, 2, 4]) {
      const groups = [40, 60, 120, 240].map((hz) => step(zone, id, id % 3, hz));
      for (const p of groups) {
        assert(p.n >= 48 && p.push > 0.285 && p.back > 0.11, JSON.stringify(p));
        assert(Math.abs(p.n - groups[0].n) <= 1);
        assert(Math.abs(p.push - groups[0].push) < 0.027);
      }
      const light = groups[0],
        heavy = step(zone, id, id % 3, 120, 1);
      assert(heavy.push < light.push * 0.785, JSON.stringify([light, heavy]));
      const edge = step(zone, id, id % 3, 120, 0, 0.571);
      assert(edge.n < light.n && edge.x > 0.61);
    }
});
test("a shove cannot reach behind or through a wall and the other grips keep their parry", () => {
  for (const reason of ["far", "rear", "turned", "wall", "broken", "asleep", "late", 3, 5, 6]) {
    const { g, e, h, get, a } = yard(1, typeof reason === "number" ? reason : 0);
    if (reason === "far") e.z = 2.87;
    if (reason === "rear") e.angle = 0;
    if (reason === "wall") g.clearSight = () => false;
    if (reason === "broken") a.hp = 0;
    if (reason === "asleep") {
      g.delve = {};
      e.awake = false;
    }
    assert(C.guard(g, reason === "turned" ? { x: 0, z: -3 } : e));
    if (reason === "late") wait(g, 0.355);
    assert(!R.available(g), String(reason));
    assert(!C.drive(g));
    assert.equal(get("shieldDrive").length, 0);
    if (typeof reason === "number") {
      assert.equal(C.defend(g, e, "claw", e), 0);
      assert.equal(g.art.parried, 1);
      assert.equal(g.tally.bashes, 0);
    }
  }
  for (const action of ["lower", "dash", "hide", "wall", "dead", "miss"]) {
    const { g, e, h, get, a } = yard();
    assert(C.guard(g, e));
    assert(C.drive(g));
    const before = a.hp;
    if (action === "lower") {
      a.lift = 0;
      a.hold = 0;
      a.wait = 1;
    }
    if (action === "dash") g.use(4, { x: 0, z: -5 });
    if (action === "hide") g.enemies = [];
    if (action === "wall") g.clearSight = () => false;
    if (action === "dead") e.hp = 0;
    if (action === "miss") e.x += 4;
    wait(g, 0.21);
    assert.equal(get("shieldHit").length, 0, action);
    assert.equal(a.hp, before);
    assert.equal(g.tally.bashes, 0);
    assert.equal(g.art.press, null);
  }
});
test("guard and force gear strengthen a shove, a broken board yields one opening without leech or impact on another foe", () => {
  const { g, e, h, get, a } = yard();
  const stats = g.attributes;
  const boosted = { ...stats, block: 0.35, armor: 67, m: { ...stats.m, force: 42 } };
  assert(R.strength(boosted) > R.strength(stats) + 32);
  assert(R.strength({ ...stats, block: 0.26 }) > R.strength(stats));
  assert(R.strength({ ...stats, armor: 24 }) > R.strength(stats));
  assert(R.strength({ ...stats, m: { ...stats.m, force: 35 } }) > R.strength(stats));
  const other = { ...e, x: 0.16, z: e.z + 0.627, buckler: B.create(0, true) };
  g.enemies.push(other);
  a.hp = 9;
  h.hp = 27;
  const hp = e.hp;
  assert(C.guard(g, e));
  assert(C.drive(g));
  wait(g, 0.13);
  assert.equal(a.hp, 0);
  assert.equal(e.hp, hp);
  assert.equal(h.hp, 27);
  assert.equal(other.buckler.hp, B.styles[0].hp);
  assert.equal(get("shieldHit").length, 1);
  assert.equal(g.tally.bashes, 1);
  assert.equal(g.tally.shieldsBroken, 1);
  assert.equal(g.tally.bashWear, 9);
  assert.equal(g.tally.openings, 1);
  assert(e.opening > 1 && e.staggered > 0);
  assert.equal(get("hit").length, 0);
});
