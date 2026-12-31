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
  // The bell reset the clocks. Keep the second breach clear of artillery recoil.
  silence(g);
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

const O = require("../../js/frost/ordnance");
function firing({
  boss = false,
  d = 16,
  x = 0,
  y = 0.6,
  level = 0,
  hz = 60,
  delay = 0.091,
  skin = 0,
  edge = 0,
  aimHero = false,
  inv = false,
  shift = 0,
  side = 0,
  turn = 0,
  order = 0,
  carry = false,
  afterLaunch = null,
} = {}) {
  const s = F.initial(30);
  s.wins[0] = 1;
  s.buildings[0].level = 2;

  s.equip[9] = A.styled(s.equip[9], skin, 1);
  if (edge) s.equip[9].imprint = { ...s.equip[9].imprint, edging: edge, forged: true };
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (
        ["launchGate", "roundGate", "deflect", "contact", "hitGate", "landGate", "roundReturned"].includes(k)
      )
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!g.enter(5)) throw Error("NO");
  g.intro = 0;
  const e = g.enemies[0],
    gate = g.siege.gates[1],
    h = g.h;
  g.enemies = [e];
  g.siege.gates.forEach((t) => (t.clock = 300));
  Object.assign(e, {
    kind: boss ? 2 : 1,
    turn: order,
    angle: 0,
    x: side,
    z: gate.z - d,
    lane: 1,
    hp: 5000,
    max: 5000,
  });
  Object.assign(h, { x, z: gate.z - y, angle: Math.PI, inv: inv ? 999 : 0 });
  W.wind(g, e, boss ? 3 : 1, aimHero ? null : gate);
  while (!g.siege.flights.length && g.time < 2) g.step(1 / hz);
  const p = g.siege.flights.find((a) => a.target.id === (aimHero ? -1 : 1));
  if (!p) throw Error("No flight");
  if (!carry) g.siege.flights = [p];
  const shot = { ...p };
  e.cool = 50;
  if (afterLaunch) afterLaunch(g, p, e, gate);
  let acted = null;
  while (g.siege.flights.length && g.time < 8 && !g.result) {
    if (acted === null && p.left <= delay) {
      acted = p.left;
      if (level) {
        D.guard(
          g,
          turn ? { x: h.x + Math.sin(turn) * 3, z: h.z - Math.cos(turn) * 3 } : e,
          level > 1 ? "Shift" : null,
        );
        if (level === 3) B.adjust(g, true);
      }
      if (shift) g.direction(shift, 0);
    }
    g.step(1 / hz);
  }
  const block = events.find((o) => o.k === "deflect")?.p.block;
  const land = events.find((o) => o.k === "landGate")?.p.contact;
  return {
    g,
    e,
    gate,
    h,
    p,
    shot,
    events,
    block,
    land,
    detail: [
      g.tally.taken,
      gate.max - gate.hp,
      g.art.parried,
      g.siege.stops,
      5000 - e.hp,
      block?.stop?.y?.toFixed(2),
      land?.kind,
      land?.gate?.material,
      Math.round(1000 * (acted ?? -1)),
    ],
  };
}
function gunTrial(z = 0, hold = 0, hz = 60, when = 0.11) {
  const s = F.initial(31);
  s.wins[0] = s.wins[1] = 1;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (
        ["roundGate", "deflect", "contact", "hitGate", "landGate", "launchGate", "roundReturned"].includes(k)
      )
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!D.artillery(g, z)) throw Error("academy");
  const a = g.practice,
    w = a.sluice,
    e = g.enemies[0],
    h = g.h;
  const sample = [],
    armed = [];
  const step = 1 / hz;
  if (hold === 1 || hold === 2) {
    D.guard(g, null, "Shift");
    if (hold === 2) B.adjust(g, true);
  }
  for (let j = 0; j < 30 * hz && a.finished == null; j++) {
    const p = w.flights[0];
    if (hold === 3 && p && !p.returning && p.left <= when && armed.length < w.rounds) {
      if (D.guard(g, e)) armed.push(p.left);
    }
    g.step(step);
    if (w.hero && sample.length < w.rounds)
      sample.push([w.hero.status, w.hero.height.toFixed(2), w.hero.loss, w.gate.hp, g.tally.taken]);
  }
  return {
    g,
    e,
    h,
    w,
    a,
    events,
    armed,
    sample,
    values: [sample, w.blocked, w.reflected, w.returns, a.finished?.toFixed(2)],
  };
}

test("one trajectory reaches each marked slat, preserves material and survives a lateral launch", () => {
  for (const hz of [12, 24, 60, 240])
    for (const [order, [index, material]] of [
      [4, "plate"],
      [3, "wood"],
      [6, "wood"],
      [5, "plate"],
      [2, "wood"],
    ].entries()) {
      const { shot, land, gate, detail, events } = firing({
        hz,
        d: 11,
        side: order === 2 ? 4 : 0,
        x: 3,
        order,
      });
      assert.equal(land.gate.index, index);
      assert.equal(land.wall, gate);
      assert.equal(land.gate.material, material);
      assert.deepEqual(detail.slice(0, 5), [0, 17, 0, 0, 0]);
      const { x, y, z } = O.at(shot, shot.arrival);
      assert(Math.hypot(x - shot.tx, y - shot.end, z - shot.tz) < 1e-7);
      assert.equal(events.filter((a) => a.k === "roundGate").length, 1);
      assert.equal(events.filter((a) => a.k === "hitGate").length, 1);
      assert.equal(gate.impacts.length, 1);
      assert(land.age < shot.arrival && land.age > shot.arrival - 0.18);
    }
});
test("range, guard height and the returning shell agree from 12 to 240 ticks per second", () => {
  for (const hz of [...refresh, 24]) {
    const row = { hz, d: 7.8, y: 1.84, delay: 0.75 };
    assert.deepEqual(firing({ ...row, level: 2 }).detail.slice(0, 5), [33, 17, 0, 0, 0]);
    const high = firing({ ...row, level: 3 });
    assert.deepEqual(high.detail.slice(0, 5), [10, 0, 0, 1, 0]);
    assert.equal(high.land.kind, "shield");
    assert(high.land.y > 1.9);
    const tap = firing({ hz, d: 7.8, y: 0.58, delay: 0.111, level: 1 });
    assert.deepEqual(tap.detail.slice(0, 5), [0, 0, 1, 1, 38]);
    const refl = tap.events.find((a) => a.k === "roundReturned");
    assert(tap.events.find((a) => a.k === "landGate").t > refl.t);
    assert(tap.land.returning && tap.land.victim === tap.e && tap.e.lured > 0);
  }
});
test("a vacated target cannot draw a guided hit, a collapsed wall cannot be struck twice", () => {
  const a = firing({ d: 11, aimHero: true, delay: 0.62, shift: 1 });
  assert.equal(a.land.kind, "land");
  assert.equal(a.g.tally.taken, 0);
  assert(Math.abs(a.h.x - a.shot.tx) > O.blast);
  assert.equal(a.p.target.id, -1);
  const b = firing({
    d: 11,
    x: 3,
    afterLaunch(g, p, e, gate) {
      gate.hp = 0;
    },
  });
  assert.equal(b.land.kind, "land");
  assert(!b.events.some((r) => r.k === "hitGate"));
  const c = firing({ d: 11, level: 1, turn: Math.PI });
  assert.deepEqual(c.detail.slice(0, 5), [33, 17, 0, 0, 0]);
});
test("a moving opponent can take the return before the battery, the shell can also miss both", () => {
  for (const miss of [false, true]) {
    const g = field();
    silence(g);
    const victim = g.enemies[0],
      owner = g.enemies[1];
    Object.assign(victim, { x: 2, z: 0 });
    Object.assign(owner, { x: 8, z: 4, kind: 1 });
    const p = {
      owner,
      actors: new Map([[victim, { x: -2, z: 0 }]]),
      sx: 0,
      sy: 0.53,
      sz: -2,
      vx: 0,
      vy: 0,
      vz: 50,
      elapsed: 0,
      r: 0.095,
      duration: 0.081,
      returning: true,
    };
    if (miss) victim.hp = 0;
    const hit = O.trace(g, p, p.duration, O.capture(g));
    if (miss) assert.equal(hit.kind, "land");
    else {
      assert.equal(hit.kind, "return");
      assert.equal(hit.victim, victim);
      assert(hit.age > 0 && hit.age < 0.04);
    }
  }
  assert.equal(
    O.flesh({ x: 0, z: 0, y: 3 }, { x: 0, z: 0, y: 2.4 }, { x: 0, z: 0 }, { x: 0, z: 0 }, 0.38, 1.92, 0.12),
    Infinity,
  );
  assert(
    Math.abs(
      O.flesh({ x: 0, z: 0, y: 3 }, { x: 0, z: 0, y: 1 }, { x: 0, z: 0 }, { x: 0, z: 0 }, 0.38, 1.92, 0.12) -
        0.48,
    ) < 1e-8,
  );
});
test("both cannon lessons count real return hits independently of guard attempts and reset without rewards", () => {
  for (const hz of [12, 30, 60, 120, 240])
    for (const z of [0, 2]) {
      const { g, w, a } = gunTrial(z, 3, hz);
      assert.deepEqual([w.blocked, w.reflected, w.returns, g.tally.taken], [3, 3, 3, 0]);
      assert(w.passes.every((r) => r.returned && !r.loss));
      assert(w.gate.hp === w.gate.max && a.finished > a.started);
      assert(!g.siege && !g.result);
      assert(D.practice(g, z, 9, true));
      const s = g.practice.sluice;
      assert(s.artillery && !s.rounds && !s.blocked && !s.returns && !s.flights.length && !s.gate.impacts);
      g.home();
      assert.deepEqual(g.s.bastion, W.initial());
    }
  const fail = gunTrial(1);
  assert.deepEqual(
    fail.w.passes.map((p) => p.loss),
    [17, 17, 17],
  );
  assert(!fail.w.gate.hp && !fail.g.result);
});

test("standing still behind each fitted shield predicts the measured contact and preserves the artillery receipt", () => {
  const J = require("../../js/frost/journal");
  for (const skin of [0, 1, 2])
    for (const y of [0.58, 1.84]) {
      const high = !skin && y === 1.84;
      const { g, h, gate, shot, land } = firing({ d: 7.8, y, skin, level: high ? 3 : 2, delay: 0.78 });
      assert.equal(land.kind, "shield");
      g.finish(false);
      const r = g.s.fights[0],
        point = J.readPoint(r.guard.strikes[0]);
      assert.equal(point.source, 5);
      assert.equal(point.skin, skin);
      assert.equal(point.style, 2);
      assert.equal(point.raised, Number(high));
      assert.equal(point.harm, 10);
      assert.equal(r.wall.stops, 1);
      assert(J.valid(g.s.fights));
      assert.deepEqual(reload(g.s).fights[0].guard, r.guard);
      const other = {
        ...g,
        h: { ...h, z: gate.z - y, x: 0, inv: 0 },
        art: { ...g.art, brace: { raised: false } },
      };
      const cue = O.forecast(other, shot);
      assert.equal(cue.kind, high ? "high" : "flat");
      assert(Math.abs(cue.left - land.age) < 0.000003);
      for (const id of [3, 5, 6]) {
        const equip = g.s.equip.slice();
        equip[0] = A.styled(equip[0], id, 0);
        assert.equal(O.forecast({ ...other, s: { ...g.s, equip } }, shot).kind, "dodge");
      }
      assert.equal(O.forecast({ ...other, h: { ...h, x: 6 } }, shot), null);
      assert.equal(O.forecast(other, { ...shot, returning: true }), null);
      assert.equal(shot.elapsed, 0);
    }
});

// The same lane with different feet, shield heights and remaining arm strength.
const R = require("../../js/frost/ram");
function batter({
  d = 8,
  y = 2.9,
  x = 0,
  skin = 0,
  edge = 0,
  mode = 0,
  at = mode === 1 ? 1.187 : 0.74,
  hz = 60,
  turn = 0,
  side = 0,
  late = null,
  fury = false,
  hero = false,
  gone = false,
  tap = 0,
} = {}) {
  const s = F.initial(30);
  s.wins[0] = 1;
  s.buildings[0].level = 2;

  s.equip[9] = A.styled(s.equip[9], skin, 1);
  if (edge) s.equip[9].imprint = { ...s.equip[9].imprint, edging: edge, forged: true };
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (
        [
          "ramGate",
          "endRam",
          "deflect",
          "contact",
          "hitGate",
          "checkGate",
          "lureGate",
          "parry",
          "guardSpent",
        ].includes(k)
      )
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!g.enter(5)) throw Error("NO");
  g.intro = 0;
  const e = g.enemies[0],
    gate = g.siege.gates[1],
    h = g.h;
  g.enemies = [e];
  g.siege.gates.forEach((t) => (t.clock = 300));
  Object.assign(e, {
    kind: 2,
    turn: 1,
    angle: 0,
    x: side,
    z: gate.z - d,
    lane: 1,
    hp: fury ? 2000 : 5000,
    max: 5000,
  });
  Object.assign(h, { x, z: gate.z - y, angle: Math.PI, inv: mode === 4 ? 99 : 0 });
  W.wind(g, e, 2, hero ? null : gate);
  const q = e.aim.ram;
  let high = false,
    used = false;
  if (gone) gate.hp = 0;
  for (let j = 0; j < 3 * hz && !q.halt && !g.result; j++) {
    if (!used && g.time >= at - 1e-9) {
      used = true;
      if (mode > 0 && mode < 4) {
        D.guard(g, { x: h.x + Math.sin(turn) * 3, z: h.z - Math.cos(turn) * 3 }, mode > 1 ? "Shift" : null);
        if (mode === 3) high = B.adjust(g, true);
        if (tap) g.art.brace.spent = tap;
      }
      if (late) late(g, q, e, gate);
    }
    g.step(1 / hz);
  }
  const m = q.mark,
    w = q.wall;
  return {
    g,
    q,
    gate,
    h,
    e,
    events,
    summary: [
      g.tally.taken,
      gate.max - gate.hp,
      g.siege.stops,
      m?.kind,
      m?.part,
      m?.age.toFixed(3),
      m?.parry,
      m?.exhausted,
      w?.kind,
      w?.gate?.index,
      w?.gate?.material,
      q.travelled.toFixed(2),
      q.pushed.toFixed(2),
      q.v.toFixed(2),
      q.halt,
    ],
  };
}
function ramTrial(z = 0, mode = 0, hz = 60) {
  const s = F.initial(31);
  s.wins[0] = s.wins[1] = 1;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (["collision", "ramGate", "endRam", "deflect", "contact", "hitGate", "checkGate"].includes(k))
        events.push({ k, p, t: g.time });
    },
    () => 0.887,
  );
  if (!D.batter(g, z)) throw Error("academy");
  const a = g.practice,
    w = a.sluice,
    e = g.enemies[0],
    h = g.h;
  const sample = [],
    armed = [],
    cues = [];

  const step = 1 / hz;
  for (let j = 0; j < 32 * hz && a.finished == null; j++) {
    const q = e.aim?.ram;
    const left = q ? R.cue(g, e) : null;
    if (q && armed.length < w.rounds) {
      if (!cues[w.rounds - 1]) cues[w.rounds - 1] = left;
      if (mode === 1 && left?.left <= 0.144) {
        if (D.guard(g, e)) armed.push([left.left, q.elapsed]);
      }
      if ((mode === 2 || mode === 3) && q.elapsed >= 0.614) {
        if (D.guard(g, e, "Shift")) {
          armed.push([left?.left, q.elapsed]);
          if (mode === 3) B.adjust(g, true);
        }
      }
    }
    g.step(step);
    if (w.lastRam && sample.length < w.rounds) {
      const t = w.lastRam,
        m = t.mark;
      B.release(g);
      sample.push([
        m?.kind,
        m?.part,
        m?.parry,
        m?.harm,
        t.wall?.kind,
        t.wall?.cost,
        +(m?.age ?? 0).toFixed(3),
        +t.pushed.toFixed(2),
        m?.endure,
      ]);
    }
  }
  return {
    g,
    e,
    h,
    w,
    a,
    events,
    armed,
    sample,
    cues,
    values: [sample, w.blocked, w.reflected, w.stops, w.gate.hp, a.finished?.toFixed(2)],
  };
}
test("the moving ram finds one chest, carries it against one slat and pays the remainder once", () => {
  for (const hz of [...refresh, 24]) {
    const { q, g, h, e, gate, events, summary } = batter({ hz });
    assert.deepEqual(summary.slice(0, 3), [63, 13, 0]);
    assert(q.wall.crush && q.wall.gate.index === 4);
    assert(q.mark.age < q.wall.age && q.mark.speed > q.wall.speed && q.pushed > 2.13);
    assert.equal(events.filter((a) => a.k === "contact").length, 1);
    assert.equal(events.filter((a) => a.k === "hitGate").length, 1);
    assert.equal(events.filter((a) => a.k === "ramGate").length, 1);
    const strike = events.find((a) => a.k === "contact").p;
    assert(!strike.throughGuard);
    assert(Math.abs(gate.z - h.z - 0.504) < 0.003);
    assert(Math.abs(h.z - e.z - (R.prow + R.width)) < 0.003);
    assert(e.brake && e.swing > 0 && !e.aim);
    assert.equal(q.wall.gate.material, "wood");
    assert(q.halt);
    march(g, 11);
    assert.equal(gate.max - gate.hp, 13);
  }
});
test("flat cover, an overhead miss, fatigue and a tap leave separate momentum and journal outcomes", () => {
  const J = require("../../js/frost/journal");
  for (const hz of [12, 24, 60, 120, 240]) {
    const raised = batter({ hz, mode: 3 });
    assert.deepEqual(raised.summary.slice(0, 3), [63, 13, 0]);
    assert(raised.events.find((r) => r.k === "contact").p.throughGuard);
    const firm = batter({ hz, mode: 2 });
    assert.deepEqual(firm.summary.slice(0, 3), [19, 0, 1]);
    assert(firm.q.mark.endure && firm.q.mark.paid > 40 && firm.q.mark.saved);
    assert.equal(firm.q.v, 0);
    const counter = batter({ hz, mode: 1 });
    assert.deepEqual(counter.summary.slice(0, 3), [0, 0, 1]);
    assert(counter.e.hp < 5000 && counter.q.mark.parry && counter.q.travelled < firm.q.travelled);
    assert(Math.abs(counter.q.mark.age - 1.307) < 0.00012);
    const tight = batter({ hz, mode: 2, y: 0.58 });
    assert.deepEqual(tight.summary.slice(0, 3), [20, 6, 0]);
    const spent = batter({ hz, mode: 2, y: 0.75, at: 0.85, tap: 42 });
    assert(spent.q.mark.exhausted && spent.q.wall.crush);
    assert(spent.q.mark.residual > firm.q.mark.residual);
    assert.equal(spent.q.wall.cost, 13);
    assert(spent.g.tally.taken > tight.g.tally.taken);
    firm.g.finish(false);
    const r = firm.g.s.fights[0];
    assert(J.valid([r]));
    assert.equal(r.wall.stops, 1);
    assert.equal(J.readPoint(r.guard.strikes[0]).source, 6);
    assert.deepEqual(reload(firm.g.s).fights[0].guard, r.guard);
  }
});
test("the outer bronze slips off a flank, a late entry behind it is safe and a ruined gate has no support", () => {
  for (const hz of [12, 30, 60, 120, 240]) {
    const graze = batter({ hz, x: 2.249 });
    assert.deepEqual(graze.summary.slice(0, 3), [30, 31, 0]);
    assert.equal(graze.q.mark.part, 3);
    assert(graze.h.x > 2.32 && graze.q.mark.square < 0.26);
    assert(!graze.q.wall.crush);
    for (const row of [
      { x: R.radius + R.width + 0.001 },
      {
        x: 3,
        at: 1.446,
        late(g, q, e) {
          g.h.x = 0;
          g.h.z = e.z - 0.49;
        },
      },
    ]) {
      const safe = batter({ ...row, hz });
      assert(!safe.q.mark);
      assert.deepEqual(safe.summary.slice(0, 3), [0, 33, 0]);
    }
    const inv = batter({ hz, mode: 4 });
    assert(inv.q.mark.avoided);
    assert.deepEqual(inv.summary.slice(0, 3), [0, 33, 0]);
    const open = batter({ hz, x: 4, gone: true });
    assert(open.q.halt && !open.q.wall && !open.q.mark && open.q.travelled > 6);
    assert(!open.events.some((r) => r.k === "hitGate"));
  }
});
test("a roll ends only the current ram displacement sample and cannot count as knockback", () => {
  const g = new F.World(F.initial(30), () => {}, () => 0.887);
  assert(D.batter(g, 0));
  const wall = g.practice.sluice;
  for (let i = 0; i < 60 * 6 && !wall.passes[0]?.before; i++) g.step(1 / 60);
  const first = wall.passes[0];
  assert(first.before);
  const travel = first.travel, x = g.h.x;
  g.direction(1, 0);
  g.use(4);
  g.direction(0, 0);
  for (let i = 0; i < 60 * 7 && g.practice.finished == null; i++) g.step(1 / 60);
  assert(g.h.x > x + 1);
  assert.equal(first.travel, travel);
  assert(wall.passes.slice(1).some((p) => p.travel > 0));
});
test("the three ram lessons use the charge clock, count genuine arrests and cannot affect the live city", () => {
  for (const z of [0, 1, 2])
    for (const hz of [12, 60, 240]) {
      const r = ramTrial(z, 1, hz),
        w = r.w;
      assert(r.a.finished > r.a.started);
      assert.deepEqual([w.stops, w.blocked, w.reflected, w.gate.hp], [3, 3, 3, 99]);
      assert(!r.g.result && !r.g.siege);
      assert(Math.abs(r.cues[0].left - r.sample[0][6]) < 0.003);
      assert(w.passes.every((p) => p.stop && !p.loss));
      assert(D.practice(r.g, z, 9, true));
      const s = r.g.practice.sluice;
      assert(s.ram && !s.artillery && !s.rounds && !s.stops && !s.lastRam && !s.reflected);
      assert(r.g.practice.slow);
      r.g.home();
      assert.deepEqual(r.g.s.bastion, W.initial());
    }
  const caught = ramTrial(2, 2);
  assert(caught.w.passes.every((p) => p.loss > 0));
  assert(caught.w.lastRam.wall.crush);
  assert(caught.w.blocked > caught.w.stops);
});
test("gate claws, ram and cannon judge the instant of contact during a roll or tap", () => {
  // Centre lane. Measured first contact with the chest and raised plate
  // in seconds since wind-up (claws, ram) or departure (cannon).
  for (const [kind, d, y, turn, body, plate] of [
    [0, 2.06, 0.68, 0, 0.540011, 0.49118],
    [2, 3.58, 0.89, 0, 0.772633, 0.747422],
    [2, 8, 2.9, 1, 1.352546, 1.307011],
    [1, 16, 1.7, 0, 1.195623, 1.158877],
  ]) {
    for (const hz of [40, 120]) {
      for (const lead of [0.175, 0.185, 0.415, 0.425, 0.455, 0.465]) {
        const s = F.initial(30);
        s.wins[0] = 1;
        s.buildings[0].level = 2;
        const g = new F.World(s, () => {}, () => 0.887);
        assert(g.enter(5));
        g.intro = 0;
        const h = g.h,
          e = g.enemies[0],
          gate = g.siege.gates[1];
        g.enemies = [e];
        silence(g);
        Object.assign(e, { kind, turn, angle: 0, x: 0, z: gate.z - d, lane: 1 });
        Object.assign(h, { x: 0, z: gate.z - y, angle: Math.PI, inv: 0 });
        W.wind(g, e, kind === 2 && !turn ? 0 : kind, gate);
        if (kind === 1) {
          while (!g.siege.flights.length && g.time < 2) g.step(1 / hz);
          assert(g.siege.flights.length);
        }
        e.cool = 50;
        const start = g.time - (g.siege.flights[0]?.elapsed || 0);
        const tap = lead < 0.2 || lead > 0.45;
        const input = start + (tap ? plate : body) - lead;
        if (!tap) h.x = 3.96;
        while (g.time < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - g.time));
        const hp = h.hp;
        if (tap) assert(D.guard(g, e));
        else {
          g.direction(-1, 0);
          g.use(4);
          assert(h.dash > 0);
          g.direction(0, 0);
        }
        while (g.time < input + lead + 0.072 && !g.result) g.step(1 / hz);
        const dodge = kind !== 1 && lead === 0.415;
        assert.equal(g.parries, Number(dodge));
        assert.equal(g.art.parried, Number(lead === 0.175));
        assert.equal(g.tally.blocked, Number(tap && lead < 0.46));
        assert.equal(hp === h.hp, lead === 0.175 || dodge);
        // A shell can outlast a roll and find us still in its path.
        if (kind === 1 && lead === 0.415) {
          assert(Math.abs(g.siege.lastRound.age + start - input - 0.42) < 1e-6);
        }
      }
    }
  }
});
test("an occupied off hand cannot parry a real artillery shell by facing it", () => {
  for (const skin of [3, 5, 6]) {
    const row = firing({
      d: 7.8,
      y: 0.58,
      level: 1,
      afterLaunch(g) {
        g.s.equip[0] = A.styled(g.s.equip[0], skin, 0);
      },
    });
    assert.equal(row.land.kind, "body");
    assert.equal(row.block, undefined);
    assert(!row.g.art.parried && row.g.tally.taken > 0 && row.gate.hp < row.gate.max);
  }
});

test("a backstop hit rebounds from the board that actually trapped the knight across frame rates", () => {
  for (const rate of [12, 24, 60, 120, 240]) {
    const r = ramTrial(2, 0, rate);
    const impacts = r.events.filter((e) => e.k === "collision");
    assert.equal(impacts.length, 2);
    assert(impacts.every(({ p }) => p.material === "wood" && p.panelIndex === 4));
    assert.equal(r.w.gate.hp, 37);
  }
});
test("a free knock into a steel gate strap bounces harder and slides further than into bare timber", () => {
  function rebound(offset, index, material) {
    const g = field();
    silence(g);
    g.enemies.length = 0;
    g.intro = 0;
    const gate = g.siege.gates[1],
      events = [];
    const hp = gate.hp;
    Object.assign(g.h, {
      x: gate.x + offset,
      z: gate.z - 0.487,
      knockX: 0.28,
      knockZ: 7,
      bruise: 0,
      scrape: 0,
    });
    g.emit = (k, p) => {
      if (k === "collision") events.push([p.material, p.panelIndex]);
    };
    require("../../js/frost/physics").travel(g, g.h, 0.03);
    assert.deepEqual(events, [[material, index]]);
    assert.equal(gate.hp, hp);
    assert(g.h.knockZ < 0 && g.h.knockX > 0);
    return g.h;
  }
  const oak = rebound(0, 4, "wood"),
    strap = rebound(-0.71, 2, "plate");
  assert(-strap.knockZ > -oak.knockZ * 1.8);
  assert(strap.knockX > oak.knockX);
});
