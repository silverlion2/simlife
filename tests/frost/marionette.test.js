"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../../js/frost/marionette");
const F = require("../../js/frost/model");
const Watch = require("../../js/frost/curfew");
const A = require("../../js/frost/alleys");
const Civic = require("../../js/frost/civic");
const P = require("../../js/frost/physics");
const I = require("../../js/frost/impact");
const R = require("../../js/frost/roadborn");
const D = require("../../js/frost/fencing");
const Arsenal = require("../../js/frost/arsenal");
const { sin, cos, PI, hypot } = Math;
const close = (a, b, tol = 1e-7) => assert(Math.abs(a - b) < tol, [a, b]);
const rates = [10, 24, 60, 144, 240];
function setup(id = 0, rank = 1, d = 2.321, skin = 0) {
  const seed = F.initial(0);
  seed.wins = [2, 2, 2];
  const events = [],
    damage = [];
  let draws = 0;
  const g = new F.World(
    seed,
    (k, p) => {
      if (k === "marionette") events.push({ ...p, time: M.read(p.owner).clock });
    },
    () => {
      draws++;
      return 0.72;
    },
  );
  if (skin) assert(Arsenal.refit(g, 0, skin, 2));
  g.enter(0, 1);
  Object.assign(g, { intro: 0, zone: 8, rank, vigil: Watch.state(g.s, 2, rank), enemies: [] });
  Object.assign(g.h, { x: 0, z: -3.5 + d, angle: PI });
  const n = draws;
  const e = M.spawn(g, 27543),
    s = M.read(e),
    a = id == null ? null : M.prepare(g, s, id);
  const hurt = g.hurt.bind(g);
  g.hurt = (amount, origin, school, owner) => {
    assert.equal(owner, e);
    damage.push({ amount, origin, school, clock: s.clock });
  };
  function until(t, hz = 60) {
    while (s.clock < t - 1e-9 && !g.result && e.hp > 0) {
      const dt = Math.min(t - s.clock, 1 / hz);
      M.step(g, e, dt);
    }
  }
  return { g, s, e, a, events, damage, hurt, until, draws: () => draws - n };
}
test("the harbour master has a single fixed brass body and deterministic strings", () => {
  const { g, s, e, events, until, draws } = setup(null);
  assert.equal(g.vigil.strings, s);
  assert.equal(M.spawn(g, 888), e);
  assert.equal(g.enemies.length, 1);
  assert.deepEqual([e.kind, e.hp, e.x, e.z], [2, 27543, 0, -3.5]);
  assert(P.fixed(g, e));
  assert.equal(P.profile(g, e)[0], 1);
  assert.equal(I.armour(g, e), "bronze");
  assert.equal(I.typeFor("spell", 8), 1);
  assert.equal(M.damage(g, e, 0), 1);
  assert.equal(M.damage(g, e, 1000), 862);
  until(0.86);
  assert.equal(events.length, 0);
  until(0.88);
  assert.equal(s.phase, "tell");
  assert.equal(s.action.id, 0);
  assert.match(M.hint(g), /双剪/);
  assert.equal(draws(), 0);
  const snap = JSON.stringify(s);
  for (const dt of [0, -1, Infinity, NaN]) M.step(g, e, dt);
  assert.equal(JSON.stringify(s), snap);
  g.result = "defeat";
  M.step(g, e, 0.3);
  assert.equal(M.hint(g), "");
  assert.equal(JSON.stringify(s), snap);
});
test("each sweep and lamp pays once at its physical contact, even across warning boundaries", () => {
  for (const id of [0, 1, 2])
    for (const rank of [1, 2, 3]) {
      let baseline;
      for (const hz of [0.2, ...rates]) {
        const { a, s, events, damage, until, draws } = setup(id, rank);
        until(a.tell + a.span + 0.001, hz);
        assert.equal(s.phase, "recover");
        assert.equal(damage.length, id === 2 ? 1 : 2);
        assert.equal(draws(), 0);
        for (const p of damage) {
          assert.equal(p.amount, M.moves[id].damage[rank - 1]);
          assert(p.clock >= a.tell - 1e-8);
          assert(Number.isFinite(p.origin.x + p.origin.z));
        }
        if (id === 1) {
          assert.deepEqual(
            events.map((e) => e.kind),
            ["tell", "lock", "land", "lock", "land"],
          );
          for (let i = 0; i < 2; i++) close(damage[i].clock, a.falls[i].land);
        }
        baseline ??= damage;
        damage.forEach((p, i) => close(p.clock, baseline[i].clock));
      }
    }
});
test("shears, falling lamps and moon cords honour a roll across phase changes", () => {
  for (const id of [0, 1, 2])
    for (const hz of [40, 120])
      for (const lead of [0.415, 0.425]) {
        const { g, e, a, hurt } = setup(id);
        Object.assign(g.vigil, { source: e, phase: "boss" });
        Object.assign(g, { wave: 3, hurt });
        const until = (t) => {
          while (g.time < t - 1e-8 && !g.result) g.step(Math.min(t - g.time, 1 / hz));
        };
        const h = g.h;
        const contact =
          id === 1 ? a.falls[0].land : a.tell + a.span * R.first(a, 0, 1, h, h, P.knightRadius).u;
        if (id === 1) until(a.falls[0].lock);
        h.z += 3.96;
        until(contact - lead);
        const hp = h.hp;
        g.direction(0, -1);
        g.use(4);
        g.direction(0, 0);
        while (g.time < contact + 0.04 && !g.result) g.step(1 / hz);
        const key = [id, hz, lead].join("/");
        assert.equal(g.parries, Number(lead < 0.42), key);
        assert.equal(h.hp < hp, lead > 0.42, key);
      }
});

test("all seven weapon grips can reverse a shear with a real timed guard, with no duplicate breach", () => {
  for (let id = 0; id < 7; id++)
    for (const hz of rates) {
      const { g, e, a, s, until, hurt, events } = setup(0, 1, 2.321, id);
      const impact = R.first(a, 0, 1, g.h, g.h, P.knightRadius);
      const at = a.tell + a.span * impact.u;
      g.hurt = hurt;
      // Use the actual fencing controller. Resolve its synchronous return
      // against a body whose ordinary poise would also break on this hit.
      g.hit = (victim, n, source) => {
        assert.equal(victim, e);
        assert.equal(source, "riposte");
        assert(n > 0);
        M.contact(g, e, { source, broken: true, force: 1 });
      };
      until(at - 0.093, hz);
      assert(D.guard(g, e));
      const health = g.h.hp;
      until(at + 0.03, hz);
      assert.equal(g.h.hp, health);
      assert.equal(g.art.parried, 1);
      assert.equal(s.cuts, 1);
      assert.equal(s.cause, "parry");
      assert.equal(s.phase, "recover");
      assert.equal(g.tally.openings, 1);
      close(s.cutAt[0], at);
      until(a.tell + a.span + 0.01, hz);
      assert.equal(events.filter((e) => e.kind === "cut").length, 1);
      assert.equal(events.filter((e) => e.kind === "second").length, 0);
    }
});
test("the displayed parry cue follows the returning edge, guarding and a late sidestep", () => {
  const cadence = require("../../js/frost/cadence");
  let step = 0;
  cadence.run({ hold: 0 }, 0.18, (dt) => {
    step = Math.max(step, dt);
    return dt;
  });
  for (const side of [-1, 1])
    for (const second of [false, true]) {
      const { g, e, s, hurt, until } = setup(null);
      s.turns[0] = +(side < 0);
      const a = M.prepare(g, s, 0);
      g.hurt = hurt;
      if (second) {
        // Stand outside the first shear and inside the returning arc.
        const angle = -side * 1.173;
        Object.assign(g.h, { x: e.x + 2.43 * sin(angle), z: e.z + 2.43 * cos(angle) });
      }
      const q = M.parry(g, a);
      assert(q);
      assert.equal(q.intercepted, null);
      assert.equal(q.edge, a.tracks[+second]);
      close(q.meet, D.perfect - step);
      until(q.until - 0.493);
      assert.match(M.hint(g), second ? /回剪/ : /绞丝双剪/);
      assert.match(M.hint(g), /0.5 秒后触刃/);
      const original = { x: g.h.x, z: g.h.z };
      g.h.z = e.z + 6;
      assert.equal(M.parry(g, a), null);
      assert.match(M.hint(g), /已离开/);
      Object.assign(g.h, original);
      g.art.defense = 0.47;
      assert(!M.parry(g, a).ready);
      assert.match(M.hint(g), /闪离/);
      g.art.defense = 0;
      until(q.until - q.meet + 0.002);
      assert.match(M.hint(g), /合环架挡/);
      assert(D.guard(g, e));
      assert(M.parry(g, a).held);
      assert.match(M.hint(g), /举盾/);
      until(q.until + 0.01);
      assert.equal(s.cuts, 1);
      assert.equal(g.art.parried, 1);
      assert.match(M.hint(g), /追击/);
    }
});
test("holding a shield physically intercepts the leading edge only when angled into it", () => {
  for (const offset of [0.9, -0.9]) {
    const { g, a, s, e, until, hurt } = setup(0);
    until(a.tell - 0.548);
    assert(D.guard(g, { x: sin(offset), z: g.h.z - cos(offset) }, "KeyV"));
    for (let j = 0; j < 24; j++) D.step(g, 1 / 60);
    assert(g.art.brace.raised);
    const shield = R.first(a, 0, 1, g.h, g.h, P.knightRadius, false, g);
    const body = R.first(a, 0, 1, g.h, g.h, P.knightRadius);
    assert.equal(!!shield.board, offset > 0);
    assert.equal(shield.k < body.k, offset > 0);
    const before = JSON.stringify(g.art);
    const cue = M.parry(g, a);
    assert.equal(cue.intercepted, offset > 0);
    assert(cue.held && !cue.ready);
    close(cue.until, a.tell + a.span * shield.u - a.elapsed);
    assert.match(M.hint(g), offset > 0 ? /迎刃举盾/ : /盾侧露空/);
    assert.equal(JSON.stringify(g.art), before);
    g.hurt = hurt;
    until(a.tell + a.span * body.u + 0.023);
    assert.equal(g.tally.blocked, Number(offset > 0));
    assert.equal(g.art.parried, 0);
    assert.equal(s.count, 0);
    assert(e.hp === e.max);
  }
});
test("the bronze brake is reachable but a stationary marked runner never receives the cut", () => {
  const { g, s, e } = setup(null);
  // The isolated preview keeps its smaller street even without a town.
  g.vigil.map = null;
  let count = 0;
  for (const x of [-1.016, 0, 1.016])
    for (const z of [-5.671, -0.99, 2.953]) {
      Object.assign(e, { x, z });
      for (let h = -4.5; h <= 4.501; h += 0.5)
        for (let k = -16.7; k <= 18.701; k += 0.6) {
          if (hypot(h - x, k - z) < 1.424) continue;
          Object.assign(g.h, { x: h, z: k });
          const a = M.prepare(g, s, 1),
            b = a.anvil,
            f = a.falls[0];
          assert(b.x - b.r >= -4.5 && b.x + b.r <= 4.5 && b.z - b.r >= -16.7 && b.z + b.r <= 18.7);
          assert(hypot(b.x - x, b.z - z) > 1.86);
          assert(hypot(f.x - b.x, f.z - b.z) > b.r);
          assert(hypot(b.x - h, b.z - k) < 3);
          count++;
        }
    }
  assert(count > 8000);
});
test("each lamp commits to its own mark so it can be baited, abandoned or deliberately tanked", () => {
  for (const hz of rates)
    for (const pulse of [0, 1])
      for (const stay of [true, false]) {
        const { g, s, a, events, damage, until } = setup(1);
        const f = a.falls[pulse];
        if (pulse === 1) {
          until(a.falls[0].lock + 0.04, hz);
          g.h.x = -2.3;
          until(a.falls[0].land + 0.03, hz);
        }
        g.h.x = a.anvil.x;
        g.h.z = a.anvil.z;
        until(f.lock + 0.003, hz);
        assert(f.locked && f.link);
        if (!stay) g.h.x = -3.02;
        until(f.land + 0.051, hz);
        assert.equal(s.cuts, 2);
        assert.equal(damage.length, Number(stay));
        assert.equal(events.filter((p) => p.kind === "land").length, pulse + 1);
        assert.equal(s.cause, "brake");
        close(s.cutAt[1], f.land);
      }
});
test("locking a lamp samples interpolated foot position instead of the end of a fast dash", () => {
  const { g, e, a, s, until } = setup(1);
  const f = a.falls[0];
  until(f.lock - 0.05);
  const old = { x: a.anvil.x - 1.27, z: a.anvil.z };
  Object.assign(g.h, { x: a.anvil.x + 1.27, z: a.anvil.z });
  M.step(g, e, 0.1, old);
  assert(f.link);
  close(f.x, a.anvil.x);
  until(f.land + 0.02);
  assert.equal(s.cuts, 2);
});
test("moon cords follow true floor limits and the displayed slit is safe at arm's length", () => {
  for (const side of [-1, 1])
    for (const hz of rates) {
      const { g, s, e, damage, until } = setup(null);
      s.turns[2] = side < 0 ? 1 : 0;
      g.vigil.map = null;
      const a = M.prepare(g, s, 2);
      Object.assign(g.h, { x: e.x + 1.424 * sin(a.axis), z: e.z + 1.424 * cos(a.axis) });
      for (const t of a.tracks)
        for (let i = 0; i <= 100; i++) {
          const l = M.segment(a, t, i / 100);
          assert(l.xx >= -4.5 && l.xx <= 4.5 && l.zz >= -16.7 && l.zz <= 18.7);
          close(Math.min(4.5 - Math.abs(l.xx), l.zz + 16.7, 18.7 - l.zz), 0.041);
        }
      until(a.tell + a.span + 0.02, hz);
      assert.equal(damage.length, 0);
    }
});
test("a weapon must reach the lit side during the exposed turn, and passive damage never steals it", () => {
  for (const source of ["blade", "cross", "arrow", "spark", "art", "flurry", "salvo", "snare", "shuttle"]) {
    for (const side of [-1, 1]) {
      const { g, e, s, until } = setup(null);
      s.turns[2] = side < 0 ? 1 : 0;
      const a = M.prepare(g, s, 2);
      const incoming = a.angle - (side * PI) / 2;
      M.contact(g, e, { source, angle: incoming });
      assert.equal(s.cuts, 0);
      until(a.tell * 0.5);
      M.contact(g, e, { source: "scorch", angle: incoming });
      assert.equal(s.cuts, 0);
      M.contact(g, e, { source, angle: incoming + PI });
      assert.equal(s.cuts, 0);
      M.contact(g, e, { source, angle: incoming, broken: true });
      assert.equal(s.cuts, 4);
      assert.equal(s.cause, "reel");
      assert.equal(g.tally.openings, 1);
    }
  }
  const { g, e, s, a, until } = setup(2);
  until(a.tell + 0.37);
  assert(!M.exposed(s));
  M.contact(g, e, { source: "blade", angle: -PI / 2 });
  assert.equal(s.cuts, 0);
});
test("the lit flank, the counter and the severed hub coincide after a change of facing", () => {
  for (const side of [-1, 1])
    for (const hz of [7, 60, 173]) {
      const { g, s, e, events, until } = setup(null);
      s.turns[2] = side < 0 ? 1 : 0;
      Object.assign(g.h, { x: side * 1.83, z: e.z - 0.41 });
      const a = M.prepare(g, s, 2);
      const strike = (flank) =>
        M.contact(g, e, { source: "blade", angle: a.angle - side * Math.asin(flank) });
      until(a.tell * M.spindle.from - 0.003, hz);
      assert(!M.exposed(s));
      assert(!M.hint(g).includes("攻击"));
      strike(0.97);
      assert.equal(s.cuts, 0);
      until(a.tell * M.spindle.from + 0.003, hz);
      assert(M.exposed(s));
      assert.match(M.hint(g), /亮侧攻击/);
      strike(M.spindle.flank - 0.0001);
      assert.equal(s.cuts, 0);
      until(a.tell + a.span * (M.spindle.until - 0.0005), hz);
      assert(M.exposed(s));
      strike(M.spindle.flank + 0.0001);
      assert.equal(s.cuts, 4);
      const p = events.at(-1);
      assert.equal(p.kind, "cut");
      const offset = M.local(a, p.x, p.z);
      close(offset.x, M.spindle.x * side);
      close(offset.z, M.spindle.z);
      close(p.y, M.spindle.y);
    }
});
test("each severed pair stays slack, the cross falls once, and the remaining arm is still dangerous", () => {
  const { g, e, s, events, damage, until } = setup(0);
  const before = M.damage(g, e, 1000);
  const gHit = g.hurt;
  g.hurt = () => {
    g.art.parried++;
  };
  until(1.716);
  assert.equal(s.count, 1);
  assert(s.rest > 1.5);
  assert(M.damage(g, e, 1000) > before);
  const short = M.prepare(g, s, 0);
  assert.equal(short.tracks.length, 1);
  assert(short.tracks[0].tip < 2.7);
  until(s.clock + short.tell + short.span);
  assert.equal(s.count, 1);
  g.hurt = gHit;
  const a = M.prepare(g, s, 1);
  Object.assign(g.h, { x: a.anvil.x, z: a.anvil.z });
  until(s.clock + a.falls[0].lock + 0.04);
  g.h.x = -3.1;
  until(s.clock + 1.04);
  assert.equal(s.count, 2);
  assert.equal(M.prepare(g, s, 1).falls.length, 1);
  const reel = M.prepare(g, s, 2);
  until(s.clock + 0.64);
  M.contact(g, e, { source: "spark", angle: reel.angle - (reel.side * PI) / 2 });
  assert.equal(s.count, 3);
  assert.equal(s.cuts, 7);
  assert(s.rest > 3);
  assert.equal(s.reason, "fallen");
  assert.match(M.hint(g), /坠地/);
  assert.equal(M.damage(g, e, 1000), 1000);
  assert.equal(events.filter((p) => p.kind === "fallen").length, 1);
  assert(s.cutAt[0] < s.cutAt[1] && s.cutAt[1] < s.cutAt[2]);
  const old = s.cutAt.slice();
  until(s.clock + M.dropDuration - 0.01, 10);
  assert(!events.some((p) => p.kind === "ground"));
  Object.assign(g.h, { x: 0, z: e.z + 1.89 });
  until(s.clock + 5.86);
  assert.equal(s.action.id, 0);
  assert(s.action.frayed);
  assert(damage.length && damage.at(-1).amount < M.moves[0].damage[0]);
  assert.deepEqual(s.cutAt, old);
  const impacts = events.filter((p) => p.kind === "ground");
  assert.equal(impacts.length, 1);
  close(impacts[0].time, Math.max(...old) + M.dropDuration);
});
test("broken poise interrupts without a free cut and death cannot reopen a dangling attack", () => {
  for (const id of [0, 1, 2]) {
    const { g, e, s, events, until, damage } = setup(id);
    until(0.681);
    M.contact(g, e, { source: "scorch", broken: true });
    assert.equal(s.phase, "recover");
    assert.equal(s.count, 0);
    assert.equal(s.reason, "break");
    const old = g.tally.openings;
    M.contact(g, e, { source: "blade", broken: true });
    assert.equal(g.tally.openings, old);
    M.prepare(g, s, id);
    e.hp = 0;
    M.contact(g, e, { source: "arrow", lethal: true, broken: true });
    M.contact(g, e, { source: "arrow", lethal: true });
    const snap = JSON.stringify(s);
    M.step(g, e, 7);
    assert.equal(s.phase, "dead");
    assert.equal(M.hint(g), "");
    assert.equal(events.filter((v) => v.kind === "dead").length, 1);
    assert.equal(JSON.stringify(s), snap);
    assert.equal(damage.length, 0);
  }
});
test("an approaching puppet stays on its central rail and all cuts terminate inside the open road", () => {
  const { g, e, s, draws } = setup(null);
  g.vigil.map = null;
  for (let i = 0; i < 7200; i++) {
    const old = { x: g.h.x, z: g.h.z, angle: g.h.angle };
    g.h.x = 4.3 * sin(i * 0.0131);
    g.h.z = 1 + 17.68 * cos(i * 0.0028);
    M.step(g, e, 1 / 60, old);
    assert(Math.abs(e.x) < 1.017 && e.z >= -5.672 && e.z <= 2.954);
    if (!M.running(s)) continue;
    const a = s.action;
    for (const t of a.tracks) {
      const l = M.segment(a, t);
      assert(Number.isFinite(l.angle + l.z + l.x + l.y + l.xx + l.zz));
      assert(Math.abs(l.xx) <= 4.5 && l.zz >= -16.7 && l.zz <= 18.7);
    }
  }
  assert(s.beat > 15 && s.turns.every((n) => n > 0));
  assert.equal(draws(), 0);
});
test("the actual town clips moon cords at plinths while visible alleys remain dangerous", () => {
  for (const id of [1, 2])
    for (const hz of [0.2, ...rates])
      for (const hidden of [false, true]) {
        const { g, s, e, damage, until } = setup(null);
        const map = g.vigil.map;
        Object.assign(g.h, { x: 11.8, z: hidden ? 2.5 : -3.5 });
        assert(A.open(map, g.h.x, g.h.z));
        assert.equal(g.clearSight(e, g.h), !hidden);
        const a = M.prepare(g, s, id);
        if (id === 1) {
          const f = a.falls[0];
          if (hidden) assert(hypot(f.x - g.h.x, f.z - g.h.z) > 3);
          else close(f.x, g.h.x);
          assert(A.clear(map, e, f, 0.239));
        }
        for (const t of a.tracks) {
          for (let j = 0; j <= 94; j++) {
            const l = M.segment(a, t, j / 94),
              end = { x: l.xx, z: l.zz };
            assert(A.clear(map, e, end, 0.04));
            assert(!A.open(map, l.xx, l.zz, 0.043));
          }
        }
        until(a.tell + a.span + 0.01, hz);
        assert.equal(damage.length, hidden ? 0 : id === 1 ? 2 : 1);
      }
});
test("the brake is outside obstacles and reachable by a lantern on a built-out harbour", () => {
  const { g, s } = setup(null);
  const map = (g.vigil.map = A.make(Civic.plots.map((_, site) => ({ site, type: site % 15 }))));
  let tests = 0;
  for (let x = -16.33; x < 16.33; x += 0.586)
    for (let z = -19.1; z < 19.1; z += 0.514) {
      if (!A.open(map, x, z)) continue;
      Object.assign(g.h, { x, z });
      const a = M.prepare(g, s, 1),
        b = a.anvil;
      assert(A.open(map, b.x, b.z, b.r));
      assert(A.clear(map, a, b, 0.24));
      assert(hypot(b.x - a.x, b.z - a.z) > 1.99);
      assert(hypot(b.x - a.falls[0].x, b.z - a.falls[0].z) > b.r);
      if (A.clear(map, a, g.h, 0.24)) {
        assert(hypot(x - b.x, z - b.z) < 3);
        assert(A.clear(map, g.h, b, A.reach));
      }
      tests++;
    }
  assert(tests > 1000);
});

test("a sliding cord tip can graze a runner at a stone corner in one slow frame", () => {
  let baseline;
  for (const ticks of [1, 9, 60, 160]) {
    const { g, e, s, damage } = setup(null);
    const map = (g.vigil.map = A.make([{ site: 17, type: 5 }]));
    const p = { x: -12.39, z: 16.117 },
      q = { x: -12.438, z: 14.198 };
    Object.assign(e, { x: -0.39, z: 1.914 });
    Object.assign(g.h, p);
    s.turns[2] = 1;
    const a = M.prepare(g, s, 2);
    const through = R.trace(a.tracks[0], 0, 1, p, q, P.knightRadius);
    assert(A.clear(map, p, q, A.reach));
    assert(!A.clear(map, e, through.p, 0.041));
    M.step(g, e, a.tell);
    for (let j = 1; j <= ticks; j++) {
      const prior = { ...g.h };
      g.h.x = p.x + ((q.x - p.x) * j) / ticks;
      g.h.z = p.z + ((q.z - p.z) * j) / ticks;
      M.step(g, e, a.span / ticks, prior);
    }
    assert.equal(damage.length, 1);
    const { clock, origin } = damage[0];
    assert(clock > a.tell + a.span * through.k);
    assert(A.clear(map, e, origin, 0.041));
    close(origin.z, map.walls[0].minZ - 0.041);
    close(origin.d, P.knightRadius + a.tracks[0].width, 0.000011);
    baseline ??= clock;
    close(clock, baseline);
  }
});

test("a player in a narrow cross street can still redirect a lamp without leaving the street", () => {
  for (const side of [-1, 1]) {
    const { g, e, s, until } = setup(null);
    const map = (g.vigil.map = A.make(Civic.plots.map((_, site) => ({ site, type: site % 15 }))));
    // At this corner the lamp clears the western eave by less than a
    // millimetre. A full-sized pressure ring would be behind a wall.
    Object.assign(e, { x: 0.315586, z: 2.2496419 });
    Object.assign(g.h, { x: 10.94559424, z: 7.60628402 });
    s.turns[1] = side < 0 ? 1 : 0;
    const a = M.prepare(g, s, 1),
      b = a.anvil;
    assert(A.clear(map, e, g.h, 0.24));
    assert(!A.clear(map, e, g.h, 0.241));
    assert(b.r < 0.876 && b.x > 9);
    assert(A.open(map, b.x, b.z, b.r));
    assert(A.clear(map, g.h, b, A.reach));
    A.move(map, g.h, b.x - g.h.x, b.z - g.h.z);
    until(a.falls[0].lock + 0.02);
    assert(a.falls[0].link);
    until(a.falls[0].land + 0.01);
    assert.equal(s.count, 1);
    assert.equal(s.cause, "brake");
  }
});

test("the desktop simulation can perform all three counters in both directions with every starting grip", () => {
  const cadence = require("../../js/frost/cadence");
  let step = 0;
  cadence.run({ hold: 0 }, 0.18, (dt) => {
    step = Math.max(step, dt);
    return dt;
  });
  for (const hz of [6, 60])
    for (const side of [-1, 1])
      for (let skin = 0; skin < 7; skin++)
        for (const id of [0, 1, 2]) {
          const { g, e, s, hurt, events } = setup(null, 1, 2.321, skin);
          Object.assign(g.vigil, { source: e, phase: "boss" });
          Object.assign(g, { wave: 3, hurt });
          s.turns[id] = side < 0 ? 1 : 0;
          const view = { game: g, hold: 0, feedback: 0 };
          const a = M.prepare(g, s, id);
          const at = id === 0 ? a.tell + a.span * R.first(a, 0, 1, g.h, g.h, P.knightRadius).u : 0;
          let guarded = false;
          for (let j = 0; j < 4 * hz && !s.count; j++) {
            if (id === 0) {
              if (!guarded && at - s.clock < 0.153) guarded = D.guard(g, e);
            } else {
              const p =
                id === 1
                  ? a.falls[0].locked
                    ? M.world(a, -side * 2, 2.07)
                    : a.anvil
                  : M.world(a, side * 1.61, 0.653);
              const dx = p.x - g.h.x,
                dz = p.z - g.h.z;
              if (hypot(dx, dz) > 0.457) g.direction(dx, dz);
              else {
                g.direction(0, 0);
                if (id === 2 && s.clock > 0.461) g.use(0, e);
              }
            }
            cadence.run(view, 1 / hz, (seconds) => {
              g.step(seconds);
              return seconds;
            });
          }
          assert.equal(g.h.hp, g.attributes.hp);
          assert.equal(s.cuts, 1 << id, "counter " + [id, hz, side, skin]);
          assert.equal(s.cause, ["parry", "brake", "reel"][id]);
          assert.equal(events.filter((p) => p.kind === "cut").length, 1);
          assert.equal(e.hp < e.max, id !== 1);
        }
});
