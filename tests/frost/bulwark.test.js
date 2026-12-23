"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal");
const C = require("../../js/frost/fencing"),
  B = require("../../js/frost/bulwark"),
  R = require("../../js/frost/ballistics");
function yard(zone = 0, id = 0) {
  const s = F.initial(1);
  s.equip[0] = A.styled(s.equip[0], id, 1, 4);
  s.wins = [1, 1, 1];
  const events = [];
  const g = new F.World(
    s,
    (kind, p) => events.push({ kind, p }),
    () => 0.53,
  );
  assert(C.practice(g, zone, 7));
  g.intro = 0;
  const e = g.enemies[0];
  const get = (type) => events.filter((a) => a.kind === type).map((a) => a.p);
  return { s, g, e, h: g.h, a: e.buckler, get };
}
function wait(g, t, hz = 120) {
  for (let i = 0; i < Math.ceil(t * hz); i++) {
    const delta = Math.min(1 / hz, t - i / hz);
    if (delta > 0) g.step(delta);
  }
}
test("a raised shield has finite width in the enemy frame and cannot cover its back", () => {
  for (let i = 0; i < 3; i++) {
    const { g, e, a, h } = yard(i);
    assert(B.ready(e));
    assert(B.meet(e, h, 0));
    assert(!B.meet(e, { x: 0, z: -1.7 }, 0));
    for (let j = 0; j < 36; j++) {
      e.angle = (j * Math.PI) / 18;
      const loc = (u) => ({ x: e.x + 2 * Math.sin(e.angle + u), z: e.z + 2 * Math.cos(e.angle + u) });
      const face = B.meet(e, loc(0), 0);
      assert(face);
      assert(!B.meet(e, loc(1.254), 1));
      assert(!B.meet(e, loc(2.12), 1));
      assert(Math.abs(Math.hypot(face.x - e.x, face.z - e.z) - B.centre(e).z) < 0.003);
    }
    e.stun = 0.34;
    assert(!B.ready(e));
    e.stun = 0;
    e.breach = 0.26;
    assert(!B.ready(e));
    e.breach = 0;
    a.lift = 0.39;
    assert(!B.ready(e));
    a.lift = 1;
    e.wind = {};
    assert(!B.ready(e));
  }
});
test("all grips strike the shield first. A staff casts through it without giving the flank bonus", () => {
  for (let zone = 0; zone < 3; zone++)
    for (let id = 0; id <= 6; id++) {
      const { g, h, e, a, get } = yard(zone, id);
      const hp = e.hp;
      h.mp = 47;
      const energy = h.mp;
      g.use(0);
      wait(g, 0.331);
      if (id === 4) {
        assert(e.hp < hp);
        assert.equal(g.tally.blockedByShield, 0);
        assert.equal(g.tally.flanks, 0);
        assert.equal(a.hp, B.styles[zone].hp);
        continue;
      }
      const hits = get("shieldHit");
      assert.equal(hits.length, 1);
      assert.equal(g.tally.blockedByShield, 1);
      assert.equal(e.hp, hp);
      assert.equal(hits[0].material, B.styles[zone].material);
      assert.equal(hits[0].point.material, hits[0].material);
      assert.equal(hits[0].point.arm, id);
      assert(a.hp < B.styles[zone].hp);
      assert.equal(get("contact").length, 0);
      assert.equal(g.tally.hits, 0);
      assert(h.mp < energy + 6);
      assert.equal(!!g.tally.shieldsBroken, id === 2 && zone === 2);
    }
});
test("breaking an intact guard throws it once, opens its owner, and leaves the next hit for the body", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, e, a, h, get } = yard(zone);
    for (let i = 0; i < 3; i++) {
      h.combo = i;
      g.hit(e, 125, "blade");
    }
    assert.equal(g.tally.shieldsBroken, 1);
    assert.equal(e.hp, e.max);
    assert.equal(a.hp, 0);
    assert(e.stun > 1 && e.opening > 1);
    const impulse = Math.hypot(e.knockX, e.knockZ);
    assert(impulse > 1);
    assert(get("shieldHit").at(-1).broken);
    g.hit(e, 125, "blade");
    assert(e.hp < e.max);
    assert.equal(e.opening, 0);
    assert.equal(g.tally.shieldsBroken, 1);
    assert.equal(get("punish").length, 1);
    wait(g, 2.164);
    assert.equal(a.hp, 0);
    assert(!B.ready(e));
    assert(C.practice(g, zone, 7, true));
    assert(B.ready(g.enemies[0]));
    assert.equal(g.tally.shieldsBroken, 0);
  }
});
test("a flank rewards one strike, leaves the guard intact and ignores subsequent spells", () => {
  const { g, h, e, a } = yard(1);
  const original = e.hp;
  h.x = 2.423;
  h.z = 0.37;
  g.hit(e, 101, "blade");
  const first = original - e.hp;
  assert.equal(a.hp, B.styles[1].hp);
  assert.equal(g.tally.flanks, 1);
  assert(!B.ready(e));
  const middle = e.hp;
  g.hit(e, 101, "blade");
  assert(Math.abs(first / (middle - e.hp) - 1.45) < 0.019);
  assert.equal(g.tally.flanks, 1);
  g.hit(e, 101, "chain");
  assert.equal(g.tally.shieldsBroken, 0);
});
test("only the intended material fails to fire and lightning. Damage reaches the wearer either way", () => {
  for (let zone = 0; zone < 3; zone++)
    for (const source of ["meteor", "chain", "frost", "scorch", "direct"]) {
      const { g, e, get } = yard(zone);
      const match = (source === "meteor" && zone === 0) || (source === "chain" && zone === 1);
      g.hit(e, 87, source);
      assert(e.hp < e.max);
      assert.equal(g.tally.shieldsBroken, Number(match));
      assert.equal(get("shieldHit").length, Number(match));
      assert.equal(g.tally.blockedByShield, 0);
      assert.equal(g.tally.flanks, 0);
    }
});
test("rotating an arrow through a curved shield keeps the contact at its actual flight height", () => {
  for (let zone = 0; zone < 3; zone++)
    for (const d of [1.46, 2.15, 4.34, 6.47, 10.64]) {
      const { e } = yard(zone, 3);
      for (const turn of [0, 0.722, 2.366, 4.79]) {
        const sn = Math.sin(turn),
          cs = Math.cos(turn);
        e.angle = turn;
        const x = e.x + sn * d,
          z = e.z + cs * d;
        const o = { x, z, ox: x, oz: z, id: 3, speed: 27.4 };
        const hit = B.flight(e, o, -sn, -cs, R.height);
        assert(hit, "arrow missed " + [zone, d, turn]);
        assert(Math.abs(hit.mark.y - R.height(3, hit.at / o.speed)) < 1e-6);
        assert(Math.abs(Math.hypot(hit.mark.x - x, hit.mark.z - z) - hit.at - 0.088) < 1e-6);
        assert(!B.flight(e, { ...o, x: x + cs * 0.74, z: z - sn * 0.74 }, -sn, -cs, R.height));
        assert(!B.flight(e, o, sn, cs, R.height));
        assert(!B.flight(e, o, -sn, -cs, () => 2.41));
      }
    }
});
test("a blocking shield is the first contact even in a long frame or when array order changes", () => {
  for (const hz of [7, 17, 60, 144, 240])
    for (const reverse of [false, true]) {
      const { g, e, h, get } = yard(0, 3);
      h.z = 5.91;
      h.combo = 1;
      g.combo = 0.66;
      const rear = { ...e, buckler: undefined, z: e.z - 1.71 };
      g.enemies.push(rear);
      if (reverse) g.enemies.reverse();
      g.use(0);
      wait(g, 0.64, hz);
      assert.equal(get("shieldHit").length, 1);
      assert.equal(g.tally.hits, 0);
      assert.equal(g.art.volley.flying.length, 0);
      assert.equal(rear.hp, rear.max);
    }
});
test("the first normal expedition stays familiar. Veteran sentries commit to a heading and then strike", () => {
  const { g } = yard();
  g.home();
  assert(g.enter(0, 1));
  assert(!g.enemies.some((e) => e.buckler));
  g.home();
  g.s.wins[0] = 9;
  assert(g.enter(0, 2));
  const e = g.enemies.find((t) => t.buckler);
  assert(e);
  g.intro = 0;
  g.enemies = [e];
  Object.assign(e, { x: 0, z: 1.28, angle: Math.PI, cool: 0.12 });
  Object.assign(g.h, { x: 0, z: 0 });
  wait(g, 0.324);
  assert(B.ready(e));
  g.h.x = 1.4;
  g.h.z = 2.38;
  const start = e.angle;
  wait(g, 0.07);
  assert(Math.abs(e.angle - start) < 0.06);
  g.h.x = 0;
  g.h.z = 0;
  for (let n = 0; n < 238 && !e.wind; n++) g.step(1 / 120);
  assert(e.wind && e.wind.move);
  assert(!B.ready(e));
});

test("force on equipped gear increases actual shield wear by the amount shown at the yard", () => {
  const { g, s, e, a } = yard(1);
  const before = B.pressure(g.attributes, 0, 1);
  g.home();
  const id = A.table.findIndex((m) => m.key === "force");
  s.equip[0].imprint.mods = [{ id, rank: 2, roll: 100 }];
  assert(A.validItem(s.equip[0]));
  assert(C.practice(g, 1, 7));
  g.intro = 0;
  const expected = B.pressure(g.attributes, 0, 1);
  assert(expected > before);
  g.use(0);
  wait(g, 0.268);
  assert.equal(B.styles[1].hp - g.enemies[0].buckler.hp, expected);
  assert(e !== g.enemies[0] && a.hp === B.styles[1].hp);
});
