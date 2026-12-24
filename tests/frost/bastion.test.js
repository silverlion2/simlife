"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const W = require("../../js/frost/bastion"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal"),
  L = require("../../js/frost/lattice");
const { metropolis } = require("./metropolis"),
  { run, duel, improve } = require("./homecoming");
const baseline = metropolis().s;
const city = () => run(200, structuredClone(baseline));
const reload = (s) => F.load(JSON.stringify(s), s.time);
const field = (v = city()) => {
  assert(v.enter(W.zone));
  return v;
};
function march(g, n) {
  for (let i = 0; i < n; i++) g.step(0.025);
}
const silence = (g) =>
  g.siege.gates.forEach((t) => {
    t.clock = 300;
  });
function wave(g, w) {
  while (g.wave < w && !g.result) {
    for (const e of g.enemies) g.hit(e, 1e6);
    g.step(0.025);
  }
}
test("the fort migrates without deployments or currency and rejects forged progress", () => {
  const s = structuredClone(baseline);
  delete s.bastion;
  assert.deepEqual(reload(s), baseline);
  for (const patch of [
    { version: 4 },
    { kinds: [1, 2, 4] },
    { tiers: [0, 1, 1] },
    { wins: [1, 2, 3] },
    { shells: 4 },
    { tiers: [4, 1, 3] },
    { shells: -1 },
    { wins: [0, 1, 0, 0, 0, 0], best: [0, 1000, 0, 0, 0, 0] },
    { best: [1, 0, 0, 0, 0, 0] },
  ]) {
    const t = reload(s);
    Object.assign(t.bastion, patch);
    assert.throws(() => reload(t), /存档/);
  }
  const g = run();
  assert(!g.enter(5));
  assert(!W.refit(g, 0, 2));
  g.s.wins[0] = 1;
  assert(!g.enter(5));
  g.s.buildings[0].level = 2;
  assert(!g.enter(5, 2));
  assert(g.enter(5, 1));
  assert.equal(g.lootZone, 0);
});
test("gates have one permanent level each. The bill is rechecked for both doctrine and tier", () => {
  const g = field(),
    s = g.s;
  assert(!W.upgrade(g, 0, 0, 1));
  assert(!W.refit(g, 0, 3));
  wave(g, 4);
  assert.equal(g.result, "victory");
  g.home();
  const o = s.bastion;
  assert.equal(o.shells, 4);
  const q = W.quote(s, 0);
  assert(q.can);
  assert(W.refit(g, 0, 1));
  assert(!W.upgrade(g, 0, q.kind, q.tier));
  assert(W.refit(g, 0, 0));
  const before = structuredClone(s);
  assert(W.upgrade(g, 0, 0, 1));
  assert(!W.upgrade(g, 0, 0, 1));
  assert.deepEqual(
    s.stock,
    before.stock.map((x, i) => x - q.cost[i]),
  );
  assert.equal(s.company.loot[0], before.company.loot[0] - q.loot);
  assert.equal(o.shells, before.bastion.shells - q.shells);
  assert.equal(o.tiers[0], 2);
  assert(W.refit(g, 0, 3));
  assert.equal(W.hardware(g, 0).tier, 2);
  assert.deepEqual(reload(s), s);
  assert(g.enter(5, 2));
  assert.equal(g.siege.gates[0].kind, 3);
  assert(g.siege.gates[0].max > g.siege.gates[1].max);
  const committed = structuredClone(s.bastion);
  g.home();
  assert(!g.siege);
  assert.deepEqual(s.bastion, committed);
});
test("six assaults pay the first clear once per rank and leave the main story unchanged", () => {
  const g = city(),
    s = g.s,
    counts = [...s.wins],
    bosses = [s.tide.kills, s.saga.wins];
  for (const rank of [1, 1, 2, 3, 4, 5, 6]) {
    assert(!g.accessible(5, 7));
    const old = s.bastion.wins[rank - 1];
    assert(g.enter(5, rank));
    assert.equal(g.enemies.length, W.ranks(rank, 1).length);
    g.finish(true);
    assert(!g.result);
    wave(g, 3);
    assert.equal(g.enemies.filter((e) => e.kind === 2).length, 1);
    assert(!W.settle(g));
    wave(g, 4);
    assert.equal(g.result, "victory");
    assert.equal(g.summary.core, rank);
    assert.equal(g.siege.award, rank + (old ? 1 : 3));
    assert.equal(s.bastion.wins[rank - 1], old + 1);
    assert.equal(s.bastion.best[rank - 1], 1000);
    const before = structuredClone(s);
    g.finish(true);
    assert(!W.settle(g));
    assert.deepEqual(s, before);
    assert.deepEqual(reload(s), s);
    g.home();
  }
  assert.equal(g.clears(5), 7);
  assert.deepEqual(s.wins, counts);
  assert.deepEqual([s.tide.kills, s.saga.wins], bosses);
});
test("a perfect guard inside the incoming shell protects the lock and draws the firing snail", () => {
  for (const mode of ["early", "away", "perfect", "finisher"]) {
    const g = field();
    wave(g, 2);
    silence(g);
    const gate = g.siege.gates[1],
      e = g.enemies.find((t) => t.kind === 1);
    g.enemies = [e];
    g.intro = 0;
    g.h.x = 0;
    g.h.z = gate.z - 0.6;
    W.wind(g, e, 1, gate);
    march(g, 43);
    const p = g.siege.flights[0];
    assert(p?.kind === 4 && p.y > 0 && p.left > 1);
    // The campaign fixture can now crit for more than a gunner's full
    // health. Check aggro on a durable target and death on a wounded one.
    if (mode === "perfect") e.hp = e.max = Math.max(e.max, g.attributes.attack * 20);
    if (mode === "finisher") e.hp = 1;
    const from = e.hp;
    while (p.left > (mode === "early" ? 0.34 : 0.079)) g.step(0.025);
    assert(D.guard(g, mode === "away" ? { x: 0, z: 12 } : e));
    march(g, 18);
    if (mode === "perfect" || mode === "finisher") {
      assert.equal(gate.hp, gate.max);
      assert.equal(g.siege.stops, 1);
      assert(e.hp < from);
      if (mode === "perfect") {
        assert(e.hp > 0);
        assert(e.lured > 0);
      } else {
        assert(e.hp <= 0);
        assert.equal(e.lured, 0);
        assert(!g.enemies.includes(e));
      }
      assert.equal(g.art.parried, 1);
    } else {
      assert.equal(gate.hp, gate.max - 17);
      assert(!g.art.parried);
      assert.equal(g.siege.stops, 0);
    }
  }
});
test("a charge lures an escort and a breach interrupts the carrier before it can ram", () => {
  const g = field();
  g.intro = 0;
  silence(g);
  const [e] = g.enemies;
  e.z = g.h.z - 1.4;
  e.x = g.h.x;
  e.cool = 0;
  g.hit(e, 2, "art");
  assert(e.lured > 0);
  e.stun = 0;
  e.cool = 0;
  g.step(0.025);
  assert.equal(e.aim.gate, null);
  wave(g, 3);
  silence(g);
  const boss = g.enemies[0],
    gate = g.siege.gates[1];
  g.intro = 0;
  W.wind(g, boss, 2, gate);
  march(g, 30);
  const z = boss.z;
  boss.strain = 429;
  g.hit(boss, 10, "art");
  assert(!boss.aim);
  assert(g.siege.stops > 0);
  march(g, 28);
  assert(boss.breach > 0);
  assert(boss.z - z < 1);
  assert.equal(gate.hp, gate.max);
});
test("countering a running ship hits the correct attacker and leaves finite health", () => {
  const g = field();
  wave(g, 3);
  silence(g);
  const e = g.enemies[0];
  g.enemies = [e];
  g.intro = 0;
  const gate = g.siege.gates[1];
  e.x = gate.x;
  e.z = gate.z - 8;
  g.h.x = gate.x;
  g.h.z = gate.z - 2.9;
  W.wind(g, e, 2, gate);
  const old = e.hp;
  march(g, 49);
  assert(D.guard(g, { x: e.x, z: -8 }));
  march(g, 5);
  assert.equal(g.siege.stops, 1);
  assert(e.hp > 0 && e.hp < old);
  assert.equal(gate.hp, gate.max);
  assert(g.tally.peak > 0);
});
test("a lost gate redirects pressure. A bell cannot revive it. Two breaches end the run", () => {
  const g = field();
  g.intro = 0;
  silence(g);
  const s = g.siege,
    gate = s.gates[0],
    claw = g.enemies[0];
  gate.hp = 1;
  claw.z = gate.z - 1.03;
  g.h.z = 6;
  W.wind(g, claw, 0, gate);
  march(g, 27);
  assert.equal(gate.hp, 0);
  assert.equal(s.broken, 1);
  assert(!g.result);
  march(g, 22);
  assert.equal(claw.lane, 1);
  const q = s.gates[1];
  q.hp = 24;
  assert(!W.call(g));
  s.signal = 100;
  assert(W.call(g));
  assert(!W.call(g));
  assert.equal(gate.hp, 0);
  assert(q.hp > 24);
  assert.equal(s.uses, 1);
  g.enemies = [claw];
  claw.x = q.x;
  claw.z = q.z - 1.2;
  q.hp = 1;
  W.wind(g, claw, 0, q);
  march(g, 31);
  assert.equal(g.result, "defeat");
  assert.equal(s.broken, 2);
  assert.equal(s.award, 0);
  assert.equal(g.s.bastion.shells, 0);
  assert.deepEqual(g.s.buildings, baseline.buildings);
  g.home();
  assert(!g.siege);
});
test("ballista tracks, frost slows, mortar has a fixed ground impact and clinic repairs", () => {
  const g = field(),
    s = g.siege;
  const [e] = g.enemies;
  g.enemies = [e];
  e.z = 3;
  e.x = 0;
  e.stun = 6;
  g.intro = 0;
  for (const q of s.gates) q.clock = 0;
  g.step(0.025);
  assert.equal(s.flights.length, 3);
  const [bolt, cold, bomb] = s.flights;
  assert.equal(bolt.kind, 0);
  assert.equal(cold.kind, 1);
  assert.equal(bomb.kind, 2);
  for (const p of s.flights) {
    assert.equal(p.sz, p.owner.z + W.setback);
    assert.equal(p.owner.angle, Math.atan2(p.tx - p.sx, p.tz - p.sz));
  }
  e.x = 1;
  march(g, 4);
  assert.equal(bolt.tx, 1);
  assert.equal(bomb.tx, 0);
  march(g, 27);
  assert(e.slow > 0);
  assert(s.damage > 0);
  g.home();
  assert(W.refit(g, 0, 3));
  field(g);
  const gate = g.siege.gates[1];
  gate.hp -= 90;
  g.h.z = gate.z - 1;
  g.h.hp -= 60;
  const hp = g.h.hp;
  g.intro = 0;
  march(g, 48);
  assert(g.h.hp > hp && g.siege.repairs > 0);
});
test("a real opening campaign can survive the siege. The same unstaffed line falls", () => {
  const opening = run(3),
    s = opening.s;
  opening.forge(0);
  improve(opening);
  opening.advance(12000);
  opening.enter(0);
  assert.equal(duel(opening), "victory");
  opening.home();
  opening.advance(s.time + 12000);
  improve(opening);
  assert(opening.upgrade(s.buildings[0]));
  const ignored = field(run(3, structuredClone(s)));
  march(ignored, 2700);
  assert.equal(ignored.result, "defeat");
  assert.equal(ignored.siege.broken, 2);
  assert(L.apply(opening, L.cross()));
  assert(A.refit(opening, 0, 3, 5));
  assert(opening.enter(5));
  assert.equal(duel(opening, true), "victory");
  assert(opening.siege.shots > 0);
  assert(s.bastion.shells > 0);
  assert.deepEqual(reload(s), s);
});

test("victory unlocks one ornament. Previews never earn cosmetics and stored looks recheck rank", () => {
  const K = require("../../js/frost/kits");
  const g = city(),
    s = g.s,
    o = s.bastion;
  assert(!W.wear(g, 1, 0));
  assert(!W.wear(g, 0, 4));
  assert(!W.wear(g, -1, 0));
  assert(g.enter(5));
  assert(!W.wear(g, 0, 2));
  wave(g, 3);
  for (const e of g.enemies) g.hit(e, 1e6);
  march(g, 2);
  assert.equal(o.intact[0], 1);
  assert.equal(W.unlocked(o), 1);
  assert(!W.wear(g, 1, 2));
  g.home();
  const stats = g.attributes;
  assert(W.wear(g, 1, 2));
  assert(!W.wear(g, 2, 2));
  assert.deepEqual(g.attributes, stats);
  assert(K.save(g, 0, "守门人"));
  assert(W.wear(g, 0, 3));
  const plan = K.preview(g, 0, false);
  assert(plan.differs);
  assert.equal(plan.tide.badges, 1);
  assert(K.apply(g, 0, false));
  assert.equal(s.bastion.badges, 1);
  assert.equal(s.bastion.patina, 2);
  assert.deepEqual(reload(s), s);
  const fake = structuredClone(s);
  fake.kits.plans[0].badges = 63;
  assert.throws(() => reload(fake), /存档格式/);
  fake.kits.plans[0].badges = 1;
  fake.bastion.badges = 6;
  assert.throws(() => reload(fake), /存档格式/);
  fake.bastion.badges = 1;
  fake.bastion.intact[0] = 2;
  assert.throws(() => reload(fake), /存档格式/);
  const old = structuredClone(s);
  for (const k of ["badges", "patina", "intact"]) delete old.bastion[k];
  delete old.kits.plans[0].badges;
  delete old.kits.plans[0].patina;
  assert.equal(reload(old).bastion.badges, 0);
});

const B = require("../../js/frost/brace");
const P = require("../../js/frost/breakwater");
function clasp({
  boss = false,
  d = 1.78,
  x = 0,
  dist = d,
  hz = 60,
  level = 0,
  wall = true,
  turn = 0,
  hold = 0.44,
  facing = 0,
  evade = false,
} = {}) {
  const s = F.initial(30);
  s.wins[0] = 1;
  s.buildings[0].level = 2;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (["clawGate", "deflect", "contact", "hitGate", "checkGate"].includes(k))
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!g.enter(5)) throw Error("could not enter first siege");
  g.intro = 0;
  const e = g.enemies[0],
    gate = g.siege.gates[1],
    h = g.h;
  g.enemies = [e];
  g.siege.gates.forEach((t) => (t.clock = 300));
  Object.assign(e, { kind: boss ? 2 : 0, turn, angle: 0, x: 0, z: gate.z - d, lane: 1, hp: 5000, max: 5000 });
  Object.assign(h, { x: 0, z: e.z + dist, angle: Math.PI });
  W.wind(g, e, 0, wall ? gate : null);
  h.x = x;
  const q = e.aim.clutch;
  const guard = () => {
    if (!D.guard(g, { x: h.x, z: -5 }, "Shift")) throw Error("guard");
    if (level === 2) B.adjust(g, true);
    h.angle = Math.PI + facing;
  };
  if (level === 1 || level === 2) guard();
  let hp = h.hp,
    used = false;
  for (let t = 0; t < (boss ? 1.08 : 0.86); t += 1 / hz) {
    if (!used && t >= hold) {
      if (level === 3) guard();
      if (evade) {
        h.inv = 0.21;
        g.evading = 0.21;
      }
      used = true;
    }
    g.step(1 / hz);
    if (g.result) break;
  }
  const entry = events.find((t) => t.k === "deflect")?.p.block;

  return {
    g,
    e,
    h,
    q,
    gate,
    events,
    stats: [
      hp - h.hp,
      entry ? (entry.strong ? "parry" : entry.stop?.rim ? "rim" : "plate") : "open",
      gate.max - gate.hp,
      g.siege.stops,
    ],
  };
}
const refresh = [12, 20, 30, 40, 60, 90, 120, 240];

test("shore claws transfer a single blow to a held rim, the low greave or a shutter across tick rates", () => {
  for (const hz of refresh) {
    const open = clasp({ dist: 1.29, hz, level: 2 });
    assert.deepEqual(open.stats, [23, "open", 19, 0]);
    const hit = open.events.find((p) => p.k === "contact").p;
    assert(hit.throughGuard && hit.incoming.pincer.landing.y < 0.602);
    assert.equal(hit.incoming.pincer.d, -1);
    const panel = open.events.find((p) => p.k === "clawGate").p;
    assert.equal(panel.mark.d, 1);
    assert.equal(panel.mark.gate.material, "wood");
    assert.equal(panel.mark.gate.index, 5);
    assert.deepEqual(clasp({ dist: 1.29, hz, level: 1 }).stats, [7, "rim", 0, 0]);
    const defended = clasp({ dist: 1.38, hz, level: 3, hold: 0.4 });
    assert.deepEqual(defended.stats, [0, "parry", 0, 1]);
    assert.equal(defended.q.contacts.filter(Boolean).length, 1);
    assert.equal(defended.gate.impacts, undefined);
  }
});
test("the tall carrier can reach over a flat board, pass around a close body, or lose both arms to a parry", () => {
  for (const hz of refresh) {
    const post = { d: 3.58, boss: true, hz };
    const tall = { ...post, turn: 1, dist: 3.1 };
    assert.deepEqual(clasp({ ...tall, level: 1 }).stats, [43, "open", 27, 0]);
    const caught = clasp({ ...tall, level: 2 });
    assert.deepEqual(caught.stats, [15, "rim", 27, 0]);
    assert(caught.q.contacts[1].board.high);
    assert(caught.q.contacts[1].landing.y > 1.55);
    assert.deepEqual(clasp({ ...post, dist: 2.69, level: 3, hold: 0.58 }).stats, [0, "parry", 0, 1]);
    const gap = clasp({ ...post, dist: 2.02, turn: 3 });
    assert.deepEqual(gap.stats, [0, "open", 27, 0]);
    assert(gap.q.contacts.every((t) => t.gate));
    assert.equal(gap.events.filter((t) => t.k === "hitGate").length, 1);
  }
});
test("an evasion registers once but cannot pin a tooth or protect the gate behind it", () => {
  const d = clasp({ dist: 1.38, evade: true });
  assert.equal(d.g.parries, 1);
  assert.deepEqual(d.stats, [0, "open", 19, 0]);
  assert(d.q.contacts.every((m) => m.gate));
  assert.equal(d.events.filter((v) => v.k === "clawGate").length, 2);
  const plain = clasp({ dist: 1.4, wall: false, x: 1.51 });
  assert.deepEqual(plain.stats, [0, "open", 0, 0]);
  assert(!plain.q.contacts.some(Boolean));
});
test("round tips hit the wooden face, the applied iron and corners, including a moving clamp", () => {
  const gate = { x: 0, z: 0, hp: 100 };
  const probe = (x, y, r = 0.042, time = 0) =>
    P.gateFace(gate, { x, y, z: -0.5 }, { x, y, z: 0.4 }, r, time, time);
  const oak = probe(0.008, 0.663),
    bar = probe(0.008, 0.286);
  assert.equal(oak.material, "wood");
  assert.equal(bar.material, "plate");
  assert(bar.time < oak.time);
  assert.equal(oak.index, 4);
  assert(Math.abs(oak.landing.z + 0.08) < 1e-8);
  assert(Math.abs(bar.landing.z + 0.118) < 1e-8);
  assert(!probe(P.half + 0.067, 0.65));
  assert(probe(P.half + 0.015, 0.65));
  const top = P.planks[8].h + 0.019;
  assert(!probe(P.half + 0.033, top + 0.033));
  P.dent(gate, 1, { gate: oak, landing: oak.landing, load: 1 });
  assert(P.plankPose(gate, 4, 1.016).depth > 0.019);
  assert.equal(P.plankPose(gate, 3, 1.016).depth, 0);
  assert(P.plankPose(gate, 3, 1.061).depth > 0);
  const bent = probe(0.008, 0.663, 0.042, 1.04);
  assert(bent.landing.z > oak.landing.z + 0.076);
  assert(Math.abs(bent.local.z + 0.08) < 1e-7);
  assert.equal(P.plankPose(gate, 4, 1.8).depth, 0);
  gate.hp = 0;
  assert(!probe(0.008, 0.286));
});
test("intact oak blocks a long dash and a walk can slide along its side. Rubble releases the lane", () => {
  const g = field(),
    gate = g.siege.gates[1];
  const h = g.h;
  h.x = 0;
  h.z = gate.z - 3;
  g.moveBy(h, 0, 6);
  assert(h.z <= gate.z - 0.44 && h.z > gate.z - 0.65);
  assert(!g.combatFloor(0, gate.z));
  g.moveBy(h, 2.09, 3.1);
  assert(h.z > gate.z);
  h.x = 0;
  h.z = gate.z - 3;
  gate.hp = 0;
  assert(g.combatFloor(0, gate.z));
  g.moveBy(h, 0, 6);
  assert(h.z > gate.z);
});
function yard(z = 0, hold = 0, hz = 60) {
  const s = F.initial(30);
  s.wins[0] = s.wins[1] = 1;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (["clawGate", "deflect", "contact", "hitGate", "checkGate"].includes(k))
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!D.practice(g, z, 9)) throw Error("no gate training");
  const t = g.practice,
    wall = t.sluice,
    e = g.enemies[0],
    h = g.h;
  const guard = () => {
    if (!D.guard(g, null, "Shift")) return false;
    if (hold === 2) B.adjust(g, true);
    return true;
  };
  let armed = 0,
    tried = false;
  for (let i = 0; i < hz * 18; i++) {
    if (hold !== 3 && hold > 0 && !tried && g.time > 0.3) {
      guard();
      tried = true;
    }
    if (hold === 3 && e.claws?.k >= 0 && e.claws.k < 0.308 && wall.rounds > armed && guard()) {
      armed = wall.rounds;
      B.release(g, "Shift");
    }
    g.step(1 / hz);
    if (t.finished != null) break;
  }

  return { g, e, h, events, t, wall };
}
test("the side-on gate lesson keeps separate defence receipts and cannot spend or award siege progress", () => {
  for (const hz of refresh) {
    const b = yard(2, 3, hz);
    const { g, t, wall } = b;
    assert.equal(wall.rounds, 3);
    assert.equal(wall.stops, 3, "clock " + hz);
    assert.equal(wall.gate.hp, 81);
    assert.equal(g.tally.taken, 0);
    assert.equal(wall.passes.length, 3);
    assert(t.finished > t.started);
    assert(!g.siege && !g.result);
    assert.deepEqual(g.s.bastion, W.initial());
    assert(!g.combatFloor(wall.gate.x, wall.gate.z));
    assert(D.practice(g, 2, 9, true));
    assert.equal(g.practice.sluice.rounds, 0);
    assert.equal(g.practice.sluice.gate.impacts, undefined);
    assert(g.practice.slow);
    g.home();
    assert.deepEqual(g.s.bastion, W.initial());
  }
  const open = yard(0);
  assert.deepEqual(
    open.wall.passes.map((p) => p.loss),
    [19, 19, 19],
  );
  assert.equal(open.wall.gate.hp, 0);
  assert(!open.g.result);
  assert(open.g.combatFloor(open.wall.gate.x, open.wall.gate.z));
  const high = yard(1, 2);
  assert(high.wall.blocked > 0);
  assert(high.wall.passes.some((p) => p.travel > 0.01));
  assert(!high.g.result);
});
