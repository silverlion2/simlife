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
    assert.deepEqual(B.meet(e, h, 6, true), B.meet(e, h, 6));
    assert.deepEqual(B.meet(e, h, 3, true), B.meet(e, h, 3));
    assert(B.meet(e, h, 5, true).y > B.meet(e, h, 5).y + 0.25);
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

const P = require("../../js/frost/physics");
test("the feet, shield contact and incoming shot all use the same finite curved face", () => {
  let samples = 0;
  const radius = 0.424;
  for (let zone = 0; zone < 3; zone++)
    for (const elite of [0, 1]) {
      const { e } = yard(zone);
      Object.assign(e, { elite, x: -0.317, z: 0.691 });
      const face = B.centre(e);
      for (let i = 0; i < 24; i++) {
        e.angle = (2 * Math.PI * i) / 24;
        const sn = Math.sin(e.angle),
          cs = Math.cos(e.angle);
        for (const side of [-0.99, -0.71, -0.38, 0, 0.22, 0.681, 0.995]) {
          const x = face.x + face.w * side,
            z = face.z - face.curve * side * side;
          const slope = (2 * face.curve * side) / face.w;
          const nx = (slope * cs + sn) / Math.hypot(slope, 1);
          const nz = (cs - slope * sn) / Math.hypot(slope, 1);
          const dx = x * cs + z * sn,
            dz = z * cs - x * sn;
          const hit = P.shieldContact(e, dx + nx * (radius - 0.023), dz + nz * (radius - 0.023), radius);
          assert(hit);
          assert(Math.abs(hit.depth - 0.023) < 1e-7);
          assert(Math.hypot(hit.nx - nx, hit.nz - nz) < 1e-6);
          assert(Math.hypot(hit.x - e.x - dx, hit.z - e.z - dz) < 1e-6);
          assert.equal(
            P.shieldContact(e, dx + nx * (radius + 0.001), dz + nz * (radius + 0.001), radius),
            null,
          );
          samples++;
        }
        assert.equal(P.shieldContact(e, -sn, -cs, radius), null);
        assert.equal(P.shieldContact(e, 0.974 * cs + 0.572 * sn, 0.572 * cs - 0.974 * sn, radius), null);
      }
    }
  assert.equal(samples, 1008);
});
test("the shield stops a head-on approach while an angled step slides past the rim", () => {
  for (let zone = 0; zone < 3; zone++)
    for (const offset of [-0.46, 0, 0.46]) {
      let last = null;
      for (const hz of [40, 60, 120, 240]) {
        const { h, e, g, get, a } = yard(zone);
        h.x = offset;
        const z = e.z;
        g.direction(0, -1);
        wait(g, 1.35, hz);
        g.direction(0, 0);
        assert.equal(get("collision").length, 0);
        assert.equal(get("shieldHit").length, 0);
        assert.equal(g.tally.taken, 0);
        if (offset === 0) {
          assert.equal(e.z, z);
          assert(Math.abs(h.x) < 1e-4);
          assert(Math.abs(h.z - e.z - B.centre(e).z - P.profile(g, h)[0]) < 0.003);
          g.use(0);
          wait(g, 0.36, hz);
          assert.equal(get("shieldHit").length, 1);
          assert(a.hp < B.styles[zone].hp);
        } else {
          // Brushing a shoulder after passing the narrow crystal rim
          // can move the unbraced defender a few millimetres.
          assert(Math.abs(e.z - z) < 0.01);
          assert(h.z < e.z - 3);
          assert(h.x * offset > 0);
        }
        if (last)
          assert(Math.hypot(h.x - last.x, h.z - last.z) < 0.048, "frame-rate drift at " + [zone, offset, hz]);
        last = h;
      }
    }
});
test("a dash or a broken plate lets the player through while an impulse rings the shield itself", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { h, e, a, g, get } = yard(zone);
    h.x = 0.16;
    h.z = 1.52;
    h.knockZ = -8.4;
    wait(g, 0.196);
    const hits = get("collision");
    assert.equal(hits.length, 1);
    assert.equal(hits[0].material, B.styles[zone].material);
    assert.equal(hits[0].y, B.centre(e).y);
    assert(a.back > 0.37 && a.twist > 0.1 && e.z < 0.23);
    assert.equal(a.hp, B.styles[zone].hp);
    const fresh = yard(zone);
    fresh.g.direction(0, -1);
    fresh.g.use(4);
    wait(fresh.g, 0.22);
    assert(fresh.h.z < fresh.e.z);
    assert.equal(fresh.get("collision").length, 0);
    fresh.a.hp = 0;
    assert.equal(P.shieldContact(fresh.e, 0, 1, 0.424), null);
  }
});

// Sample a marker in the plate frame at the current recoil angle.
const framePoint = (p, u, v = 0) => {
  const x = p.x + p.w * u,
    z = p.z - p.curve * (u * u + v * v),
    cs = Math.cos(p.angle),
    sn = Math.sin(p.angle);
  return { x: cs * x + sn * z, y: p.y + p.h * v, z: cs * z - sn * x };
};

test("a second blow pushes the moving face without resetting the wrist", () => {
  const compression = new Set();
  for (let zone = 0; zone < 3; zone++) {
    const { e, a } = yard(zone);
    const rest = B.centre(e);
    P.strikeShield(a, 1.33, 1);
    assert.deepEqual(B.centre(e), rest);
    a.age = 0.037;
    const moment = B.centre(e);
    compression.add(moment.z - rest.z);
    assert(moment.yaw > 0.18 && moment.z < rest.z - 0.04 && moment.x > rest.x + 0.018);
    P.strikeShield(a, 1.33, -1);
    assert.deepEqual(B.centre(e), moment);
    a.age = 0.043;
    assert(B.centre(e).yaw < 0);
    a.age = 1;
    assert.deepEqual(B.centre(e), rest);
  }
  assert.equal(compression.size, 3);
});
test("the turning edge gains and loses real coverage while a step tracks either side", () => {
  let count = 0;
  for (let zone = 0; zone < 3; zone++)
    for (const elite of [0, 1])
      for (const angle of [0, 0.652, 3.126, -2.7]) {
        const { e, a } = yard(zone);
        Object.assign(e, { angle, elite });
        const offset = (d) => ({ x: e.x + 2 * Math.sin(angle + d), z: e.z + 2 * Math.cos(angle + d) });
        assert(!B.meet(e, offset(0.68), 0));
        assert(B.meet(e, offset(0.22), 0));
        P.strikeShield(a, 1.33, 1);
        a.age = 0.037;
        assert(B.meet(e, offset(0.68), 0), [elite, zone, angle].join());
        for (const t of [0.015, 0.029, 0.038, 0.057, 0.084, 0.108, 0.211, 0.53]) {
          a.age = t;
          const p = P.shieldFrame(e);
          for (const u of [-0.992, -0.724, -0.41, 0, 0.36, 0.53, 0.995]) {
            const q = framePoint(p, u);
            const theta = p.angle + Math.atan2(2 * p.curve * u, p.w);
            const nx = Math.sin(theta),
              nz = Math.cos(theta);
            const foot = (d) => P.shieldContact(e, q.x + d * nx, q.z + d * nz, 0.424);
            const h = foot(0.408);
            assert(h);
            assert(Math.abs(h.depth - 0.016) < 1e-6);
            assert(Math.hypot(h.nx - nx, h.nz - nz) < 1e-6);
            assert(Math.hypot(h.x - e.x - q.x, h.z - e.z - q.z) < 1e-6);
            assert(!foot(0.425));
            count++;
          }
        }
        a.age = 0.95;
        assert(!B.meet(e, offset(0.68), 0));
      }
  assert.equal(count, 1344);
});
test("a flying arrow retains its local pin as the plate recoils, travels and turns past pi", () => {
  const speed = 27.4,
    nose = 0.088;
  let total = 0;
  // Compute the future contact first, then fire such that it falls
  // between frames and observe the pin at the end of the frame.

  for (const zone of [0, 1, 2])
    for (const radius of [-0.91, -0.66, -0.32, 0.03, 0.41, 0.72, 0.91])
      for (const twist of [-1, 1])
        for (const lag of [0.009, 0.017, 0.043, 0.059, 0.077, 0.138, 0.211, 0.358])
          for (const hz of [12, 24, 60, 120, 240]) {
            const a = B.create(zone, true),
              e = { angle: Math.PI - 0.003, x: 0, z: 0, buckler: a, hp: 5 };
            P.strikeShield(a, 1.33, twist);
            a.age = lag;
            const p = P.shieldFrame(e);
            const start = framePoint(p, radius, 0.12);
            const sn = Math.sin(p.angle),
              cs = Math.cos(p.angle);
            const t = 0.593 / hz;
            const during = 0.407 / hz;
            const span = t * speed + nose;
            const x = start.x + sn * span,
              z = start.z + cs * span;
            const yaw = 1.115,
              dx = 1.773,
              dz = -0.983;
            a.age = lag + during;
            e.angle += yaw * during;
            e.x = dx * during;
            e.z = dz * during;
            const hit = B.flight(e, { x, z, ox: x, oz: z, speed, nose }, -sn, -cs, () => start.y, {
              vx: dx / speed,
              vz: dz / speed,
              spin: yaw / speed,
              remaining: speed / hz,
            });

            assert(hit);
            const actual = framePoint(P.shieldFrame(e), radius, 0.12);
            const distance = Math.hypot(
              e.x + actual.x - hit.mark.x,
              e.z + actual.z - hit.mark.z,
              hit.at - t * speed,
            );
            assert(distance < 1e-6, [zone, radius, twist, lag, hz, distance].join());
            total++;
          }
  assert.equal(total, 1680);
});
test("a slow orb stops on entry even when a turning rim crosses its path twice", () => {
  const speed = 5.5,
    nose = 0.167;
  let samples = 0,
    earlier = 0,
    embedded = 0;
  for (const zone of [0, 1, 2])
    for (const u of [-0.91, -0.66, -0.32, 0.03, 0.41, 0.72, 0.91])
      for (const twist of [-1, 1])
        for (const lag of [0.009, 0.017, 0.043, 0.059, 0.077, 0.138, 0.211, 0.358])
          for (const hz of [12, 24, 60, 120, 240]) {
            const a = B.create(zone, true),
              e = { angle: 2.93, x: 0, z: 0, buckler: a, hp: 5 };
            P.strikeShield(a, 1.33, twist);
            const t = 0.593 / hz,
              duration = 1 / hz;
            a.age = lag;
            const plane = P.shieldFrame(e);
            const intended = framePoint(plane, u, 0.12);
            const sn = Math.sin(plane.angle),
              cs = Math.cos(plane.angle);
            const x = intended.x + sn * (t * speed + nose),
              z = intended.z + cs * (t * speed + nose);
            // Independently scan signed separations at 12 kHz. A later
            // zero may only be the shield retreating from the projectile.
            function gap(seconds) {
              a.age = lag - t + seconds;
              const p = P.shieldFrame(e),
                s = Math.sin(p.angle),
                c = Math.cos(p.angle);
              const X = x - sn * (nose + speed * seconds),
                Z = z - cs * (nose + speed * seconds);
              return X * s + Z * c - p.z + p.curve * (((X * c - Z * s - p.x) / p.w) ** 2 + 0.12 ** 2);
            }
            let first = 0;
            while (first < t && gap(first) > 0) first += 1 / 12000;
            a.age = lag + duration - t;
            const hit = B.flight(
              e,
              { x, z, ox: x, oz: z, nose, speed, radius: nose * 0.723 },
              -sn,
              -cs,
              () => intended.y,
              { vx: 0, vz: 0, spin: 0, remaining: speed * duration },
            );
            assert(hit);
            const at = hit.at / speed;
            assert(
              at <= t + 1e-6 && Math.abs(first - at) < 1 / 12000 + 1e-6,
              [zone, u, twist, lag, hz, first, at].join(),
            );
            if (at === 0) embedded++;
            else if (at < t - 0.0001) earlier++;
            samples++;
          }
  assert.equal(samples, 1680);
  assert(earlier >= 60 && embedded >= 60);
});
