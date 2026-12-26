"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const Q = require("../../js/frost/sequence");
const C = require("../../js/frost/channel");
const T = require("../../js/frost/temper");
const { piece } = require("./fittings-fixture");

function knight(weapon = 0, hz = 60) {
  const s = F.initial(0);
  const hits = [];
  let draws = 0;
  const g = new F.World(
    s,
    (name, data) => {
      if (name === "hit") hits.push([data.contact.source, data.n]);
    },
    () => {
      draws++;
      return 0.5;
    },
  );
  if (weapon) assert(A.refit(g, 0, weapon, 0));
  const tick = (seconds) => {
    for (let t = 0; t + 0.000001 < seconds; t += 1 / hz) g.step(1 / hz);
  };
  const play = (...ids) => {
    for (const id of ids) assert(C.begin(g, id));
    tick(1.1);
  };
  const ordinary = (count = 1) => {
    let left = count;
    for (let i = 0; i < hz * 3.5 && left; i++) {
      const ready = g.h.cd[0] <= 0;
      g.use(0);
      if (ready && g.h.cd[0] > 0) left--;
      tick(1 / hz);
    }
    tick(0.48);
    assert.equal(left, 0);
  };
  return { s, g, hits, tick, play, ordinary, draws: () => draws };
}
function branch(s, id, path) {
  s.talents[id] = 5;
  s.discipline.path[id] = path;
}
function word(s, slot, id) {
  const target = s.equip[slot];
  target.imprint = A.profile(target);
  Object.assign(target.imprint, {
    holes: A.words[id].code.length,
    stones: A.words[id].code.slice(),
    forged: true,
  });
}

test("the first knight can inspect every route before claiming a reward or spending a point", () => {
  const { s, g } = knight();
  const before = structuredClone(s);
  for (const i of [-1, 4, 0.5, 0 / 0, null, true, {}, undefined]) {
    assert.equal(Q.plan(g, i), null);
    assert(!Q.start(g, i));
  }
  assert(!Q.restart(g));
  assert.equal(Q.status(g), null);
  const plans = Array.from({ length: 4 }, (_, i) => Q.plan(g, i));
  assert.deepEqual(
    plans.map((p) => p.kind),
    ["basic", "frost", "ember", "storm"],
  );
  assert.deepEqual(
    plans.map((p) => p.cost),
    [0, 68, 68, 68],
  );
  assert.deepEqual(s, before);
  for (const [i, p] of plans.entries()) {
    assert(Q.start(g, i));
    assert.equal(g.practice.sequence.stage, 0);
    assert.equal(g.practice.mode, p.mode);
    assert(!Q.start(g, i));
    assert(!D.switchTarget(g, 1));
    assert(Q.restart(g));
    assert.deepEqual(g.s, before);
    assert.deepEqual(F.load(JSON.stringify(s), s.time), before);
    g.home();
    assert.equal(Q.status(g), null);
  }
  assert(g.enter(0));
  assert(!Q.start(g, 1));
  assert(!Q.restart(g));
  assert.equal(Q.status(g), null);
  g.leg = {};
  s.saga.voyage = { boons: [2] };
  assert.equal(Q.plan(g, 2).cost, 9 + 12 + 14);
});

test("seven weapon forms connect three actual blows across 15, 30, 60 and 144 Hz", () => {
  for (const hz of [15, 30, 60, 144])
    for (const id of A.weapons.keys()) {
      const { s, g, hits, tick, ordinary } = knight(id, hz);
      const before = structuredClone(s);
      assert(Q.start(g, 0));
      tick(0.8);
      ordinary(3);
      const q = g.practice.sequence;
      assert.equal(Q.status(g).state, "done", id + " at " + hz);
      const range = g.attributes.balance.bandRange;
      const note = Q.status(g).lines[1];
      if (range) {
        assert.equal(q.rows.filter((r) => r.leverage > 0).length, g.tally.sweetHits);
        assert.equal(note, "发力区 " + g.tally.sweetHits + "/3 · " + range.low + "–" + range.high + " 米");
      } else assert.doesNotMatch(note, /发力区/);
      assert.deepEqual(
        q.rows.map((r) => r.hits),
        [1, 1, id === 6 ? 2 : 1],
      );
      assert.equal(
        q.rows[2].damage,
        hits.slice(2).reduce((n, v) => n + v[1], 0),
      );
      const receipt = structuredClone(q.rows);
      ordinary();
      assert.deepEqual(q.rows, receipt);
      assert.deepEqual(s, before);
    }
});

test("a scripted gust or a keypress earns no contact, and a buffered chain uses real cooldowns", () => {
  const { s, g, hits, tick } = knight();
  assert(Q.start(g, 2));
  const e = g.enemies[0],
    q = g.practice.sequence;
  g.hit(e, 40, "meteor");
  T.reset(e);
  assert.equal(q.stage, 0);
  for (const id of [2, 1, 3]) assert(C.begin(g, id));
  tick(0.08);
  assert.equal(q.stage, 0);
  tick(0.12);
  assert.equal(q.stage, 1);
  assert(Q.status(g).timer > 3.3);
  tick(0.42);
  assert.equal(q.stage, 2);
  assert(Q.status(g).timer > 3.55);
  tick(0.41);
  assert.equal(q.stage, 3);
  assert.equal(g.tally.quenches, 1);
  assert.equal(g.tally.conducted, 1);
  assert.deepEqual(
    q.rows.map((v) => v.damage),
    hits.slice(1).map((v) => v[1]),
  );
  assert.equal(g.s.quest, 0);
  assert.equal(s.bag.length, 0);
});

test("missed ground casts, frost expiry, interrupted combos and gear swaps show why a step failed", () => {
  const { g, tick, ordinary } = knight();
  assert(Q.start(g, 2));
  g.use(2, { x: 8, z: 0 });
  tick(0.7);
  assert.match(Q.status(g).lines[0], /未命中/);
  g.home();
  assert(Q.start(g, 1));
  g.use(1);
  tick(2.2);
  assert.match(Q.status(g).lines[0], /冻结已结束/);
  g.use(2);
  assert.equal(Q.status(g).state, "broken");
  assert.match(Q.status(g).lines[0], /热裂/);
  assert(Q.restart(g));
  assert.equal(Q.status(g).state, "playing");
  assert.equal(g.practice.sequence.total, 0);
  g.home();
  assert(Q.start(g, 0));
  tick(0.8);
  ordinary();
  tick(1.5);
  ordinary();
  assert.equal(Q.status(g).state, "broken");
  assert(Q.restart(g));
  g.s.equip[0] = A.styled(g.s.equip[0], 3, 0);
  assert.match(Q.status(g).lines[0], /兵装/);
  assert(Q.restart(g));
  assert.equal(g.practice.sequence.weapon, 3);
  assert.equal(Q.status(g).state, "playing");
  assert.equal(g.s.level, 1);
});

test("a restart never replays a free cast, spends a ration or mutates a contract", () => {
  const { s, g, tick, play } = knight();
  g.h.mp = 3;
  const before = structuredClone(s);
  for (let i = 0; i < 5; i++) {
    assert(!i ? Q.start(g, 1) : Q.restart(g));
    const q = g.practice.sequence;
    assert(!q.total && !q.stage && !q.error);
    tick(0.74);
    play(1, 2, 3);
    assert.equal(Q.status(g).state, "done");
    assert.equal(g.practice.downs, 0);
    assert.deepEqual(g.s, before);
  }
  g.home();
  assert(D.practice(g, 0, 0));
  assert.equal(Q.status(g), null);
  assert(D.switchTarget(g, 1));
});

test("frost first follows the actual inscription slot and obtains its frozen-target multiplier", () => {
  const practice = (active) => {
    const { s, g, tick, play } = knight();
    if (active) word(s, 4, 4);
    const next = Q.plan(g, 2);
    if (active) {
      assert.equal(next.kind, "frost");
      assert.match(next.source, /头盔·霜火/);
    } else assert.equal(next.kind, "ember");
    assert(Q.start(g, 1));
    tick(0.8);
    play(1, 2, 3);
    return g.practice.sequence;
  };
  assert(practice(true).rows[1].damage > 1.4 * practice(false).rows[1].damage);
  const { s, g } = knight();
  for (let i = 1; i < 7; i++) s.equip[i] = piece(i, 3, i + 10);
  assert.equal(Q.plan(g, 2).kind, "frost");
  assert.match(Q.plan(g, 2).source, /霜庭残卷 6 件/);
});

test("the same ignition earned three ways gives one three-hit primer, including both twin contacts", () => {
  for (const id of A.weapons.keys()) {
    const { s, g, tick, play, ordinary } = knight(id);
    branch(s, 0, 1);
    word(s, 1, 0);
    for (let i = 2; i < 6; i++) s.equip[i] = piece(i, 2, i + 10);
    const p = Q.plan(g, 0);
    assert.equal(p.kind, "kindle");
    assert.match(p.source, /赤痕、胸甲·燎原、赤炉誓火 4 件/);
    assert.match(p.source, /不叠层/);
    assert(Q.start(g, 0));
    tick(0.8);
    ordinary(3);
    assert.equal(g.enemies[0].scorch.left, 3);
    assert.equal(g.practice.sequence.rows[0].hits, id === 6 ? 4 : 3);
    play(1, 3);
    assert.equal(Q.status(g).state, "done");
    assert.equal(g.tally.quenches, 1);
  }
});

test("archers and spell weapons consume a real mark, only a connected discharge completes the sequence", () => {
  for (const id of A.weapons.keys()) {
    const { s, g, hits, tick, ordinary } = knight(id);
    branch(s, 3, 2);
    assert(Q.start(g, 3));
    tick(0.8);
    g.use(3);
    assert.equal(Q.status(g).timer, 4);
    ordinary();
    assert.equal(g.art.marks, 1);
    assert.equal(Q.status(g).state, "done");
    assert.equal(g.practice.sequence.rows[2].damage, hits.find((v) => v[0] === "discharge")[1]);
    assert(Q.restart(g));
    tick(0.8);
    g.use(3);
    tick(4.1);
    ordinary();
    assert.equal(Q.status(g).state, "broken");
    assert.equal(g.art.marks, 0);
  }
});

test("group lessons count simultaneous contacts and actual restored mana, not delayed burns or follow-ups", () => {
  for (const path of [0, 1, 3]) {
    const { s, g, hits, tick, play } = knight();
    branch(s, 3, path);
    branch(s, 2, 1);
    word(s, 1, 5);
    const p = Q.plan(g, 3);
    assert.equal(p.mode, 1);
    assert.match(p.source, /胸甲·风暴眼/);
    if (path === 3) assert.match(p.tip, /两人/);
    assert(Q.start(g, 3));
    tick(0.8);
    play(2, 1, 3);
    tick(2);
    const q = g.practice.sequence;
    assert.deepEqual(
      q.rows.map((row) => row.hits),
      [3, 3, path === 3 ? 2 : 3],
    );
    assert.equal(q.rows[2].linked, path === 3 ? 2 : 3);
    assert.equal(q.returned, path === 1 ? 15 : 0);
    const direct = hits.filter((v) => ["meteor", "frost", "chain"].includes(v[0]));
    assert(hits.length > direct.length);
    assert.equal(
      q.total,
      direct.reduce((n, v) => n + v[1], 0),
    );
  }
});

test("the armour drill reports loss after the actual harness, ward and ice layers", () => {
  const { s, g, tick, ordinary } = knight();
  branch(s, 1, 1);
  const top = s.equip[1];
  top.imprint = { ...A.profile(top), lining: 1 };
  assert(Q.start(g, 1));
  const q = g.practice.sequence;
  assert.equal(q.kind, "guard");
  tick(0.8);
  g.use(1);
  const ward = g.art.barrier;
  assert(ward > 0);
  g.h.ward = 3;
  const src = { x: 0, z: 0, striking: { id: 0, normal: 0, angle: -1.068, load: 1 } };
  const hp = g.h.hp;
  g.hurt(87, src, "claw");
  const d = q.defense;
  assert(d.padding > 0);
  assert.equal(d.frost, ward);
  assert.equal(d.other, 3);
  assert.equal(d.wound, hp - g.h.hp);
  assert.equal(d.load, d.padding + d.frost + d.other + d.wound);
  ordinary();
  assert.equal(Q.status(g).state, "done");
  assert(Q.status(g).lines[0].includes(String(ward)));
  assert(Q.status(g).lines[1].includes("该击失血 " + d.wound));
  assert(Q.status(g).lines[1].includes("其他盾 3"));
});

test("the ice receipt distinguishes the shielded hit from later injuries without crediting imaginary armour", () => {
  const { g, tick, ordinary } = knight();
  assert(D.advance(g, 1) && D.select(g, 1, 1));
  assert(Q.start(g, 1));
  tick(0.8);
  g.use(1);
  const foe = { x: g.h.x, z: g.h.z - 1 };
  g.hurt(11, foe, "claw");
  const recorded = structuredClone(g.practice.sequence.defense);
  assert.equal(recorded.frost, 11);
  assert.equal(recorded.wound, 0);
  tick(0.4);
  g.hurt(44, foe, "claw");
  ordinary();
  assert(g.h.hp < g.attributes.hp);
  const v = Q.status(g);
  assert.equal(v.state, "done");
  assert.deepEqual(g.practice.sequence.defense, recorded);
  assert.match(v.lines[0], /冰铠吸收 11/);
  assert.match(v.lines[1], /该击失血 0/);
  assert.doesNotMatch(v.lines[1], /减伤 0%/);
});

test("the four exercises read the same model, pressure and random stream as unscored practice", () => {
  const simulate = (focus, tutorial) => {
    const { s, g, hits, tick, play, ordinary, draws } = knight(4, 30);
    branch(s, 1, 1);
    branch(s, 3, 1);
    const p = Q.plan(g, focus);
    assert(tutorial ? Q.start(g, focus) : D.practice(g, 0, p.mode));
    tick(0.9);
    if (!focus) ordinary(3);
    else if (focus === 1) {
      play(1);
      tick(4);
      ordinary();
    } else play(2, 1, 3);
    tick(1.2);
    return { s, hits, h: g.h, enemies: g.enemies, tally: g.tally, draws: draws() };
  };
  for (let i = 0; i < 4; i++) assert.deepEqual(simulate(i, true), simulate(i, false));
});

test("an old hero can start immediately, change lessons in K and neither carry nor save casts", () => {
  const old = F.initial(0);
  for (const key of ["discipline", "lattice", "gadgets"]) delete old[key];
  const s = F.load(JSON.stringify(old), 0);
  const g = new F.World(
    s,
    () => {},
    () => 0.5,
  );
  assert.deepEqual(s, F.initial(0));
  assert(Q.start(g, 2));
  const prev = g.practice.sequence;
  const first = g.enemies[0];
  g.use(2);
  assert(g.h.cd[2] > 0);
  assert.equal(prev.stage, 1);
  assert(C.begin(g, 1, "KeyQ"));
  assert(C.begin(g, 3, "KeyR"));
  assert(Q.start(g, 3));
  assert.notEqual(g.enemies[0], first);
  assert.equal(g.enemies.length, 3);
  assert.equal(g.h.cd[2], 0);
  assert.equal(g.h.mp, 100);
  assert.equal(g.art.casting.pending.length, 0);
  assert.equal(g.practice.sequence.total, 0);
  for (let i = 0; i < 200; i++) g.step(1 / 60);
  assert.equal(g.tally.hits, 0);
  assert.equal(prev.stage, 1);
  assert(!Q.start(g, 3));
  assert(!Q.start(g, -1));
  assert.equal(g.practice.sequence.focus, 3);
  assert.equal(Q.status(g).state, "playing");
  assert(D.advance(g, 1));
  assert.match(Q.status(g).lines[0], /技能/);
  assert.equal(Q.status(g).state, "broken");
  assert(!D.select(g, 1, 1));
  const learned = structuredClone(s);
  assert(Q.restart(g));
  assert.equal(Q.status(g).state, "playing");
  assert.equal(g.practice.sequence.ranks[1], 1);
  assert.deepEqual(F.load(JSON.stringify(s), 0), learned);
  g.home();
  assert.equal(Q.status(g), null);
  assert.deepEqual(s, learned);
  assert(D.practice(g, 0, 1));
  assert(!Q.start(g, 0));
  assert(!Q.restart(g));
  assert.equal(Q.status(g), null);
});

test("a stray cast against a wing cannot donate a hit or charge to the next group attempt", () => {
  const { s, g, tick, hits } = knight();
  branch(s, 3, 1);
  assert(Q.start(g, 3));
  const q = g.practice.sequence;
  tick(0.8);
  g.use(2, { x: -5.2, z: 0.2 }, 1);
  tick(0.25);
  assert.equal(g.tally.hits, 1);
  assert.equal(q.stage, 0);
  assert.equal(q.rows[0].hits, 0);
  assert.match(Q.status(g).lines[0], /中间守卫/);
  g.hit(g.enemies[0], 10, "meteor");
  assert.equal(q.total, 0);
  tick(5.2);
  g.lock = g.enemies[2];
  g.use(2);
  g.use(1);
  g.use(3);
  assert.equal(q.stage, 3);
  assert.equal(q.returned, 15);
  assert.equal(q.rows[0].charge, 0);
  assert.deepEqual(
    q.rows.map((v) => v.hits),
    [3, 3, 3],
  );
  assert.equal(
    q.total,
    hits.slice(-9).reduce((a, [, d]) => a + d, 0),
  );
});

test("the book uses the same capped cold windows and multiplicative frozen meteor as live combat", () => {
  for (const hz of [15, 30, 60, 144]) {
    const { s, g, tick } = knight(0, hz);
    for (let i = 1; i < 7; i++) s.equip[i] = piece(i, 3, i + 10);
    word(s, 0, 4);
    word(s, 7, 4);
    word(s, 8, 1);
    const a = g.attributes;
    assert.equal(a.active[4], true);
    assert.equal(a.counts[3], 6);
    assert(a.freeze >= 1.58 && a.freeze <= 1.6);
    const lesson = Q.plan(g, 2);
    assert.match(lesson.source, /霜火.*仅生效一次.*霜庭残卷 6 件.*\+103%/);
    assert.match(lesson.tip, /蓄满霜旋.*满蓄天陨/);
    const expected = Number(D.freezeWindow(a, true).toFixed(2));
    assert(D.skill(s, 1, F.skills[1], a).desc.includes("首领 " + expected + " 秒"));
    const target = { hp: 500, max: 500, kind: 2, stun: 1, iceTime: 1 };
    const baseline = A.factor(a, 0, { ...target, stun: 0 }, 1, "meteor");
    assert(Math.abs(A.factor(a, 0, target, 1, "meteor") / baseline - 2.03) < 1e-9);
    assert.equal(A.onIce(a, "chain"), 1.4);
    assert(Q.start(g, 2));
    tick(0.8);
    g.enemies[0].kind = 2;
    assert(C.begin(g, 1, "KeyQ"));
    tick(0.654);
    assert.equal(g.practice.sequence.stage, 1);
    assert(Q.status(g).timer > 1.25);
    assert(C.begin(g, 2, "KeyE"));
    tick(1.2);
    assert.equal(g.tally.quenches, 1);
    assert.equal(g.practice.sequence.stage, 2);
    assert.deepEqual(
      g.practice.sequence.rows.map((x) => x.charge),
      [1, 1, 0],
    );
  }
});

test("heat, cold and conduction report actual star portions, broken armour, charge and direct crits", () => {
  const L = require("../../js/frost/lattice");
  const { s, g, tick, play } = knight();
  assert(L.apply(g, L.cross()));
  const plan = structuredClone(s);
  assert(Q.start(g, 2));
  tick(0.8);
  g.use(2, null, 0.673);
  play(1, 3);
  const q = g.practice.sequence;
  assert.equal(Q.status(g).state, "done");
  assert.deepEqual(
    q.rows.map((x) => x.charge),
    [0.673, 0, 0],
  );
  assert.deepEqual(
    q.rows.map((x) => x.linked),
    [0, 1, 1],
  );
  assert(q.rows[1].burst > 0 && q.rows[2].burst > 0);
  assert.equal(
    q.rows.reduce((a, r) => a + r.burst, 0),
    g.tally.released,
  );
  assert.equal(
    q.rows.reduce((a, r) => a + r.breach, 0),
    g.breaks,
  );
  assert.equal(
    q.rows.reduce((a, r) => a + r.chip, 0),
    g.tally.chips,
  );
  assert.equal(
    q.rows.reduce((a, r) => a + r.crit, 0),
    g.tally.crits,
  );
  assert.deepEqual(s, plan);
});

test("a perfect parry does not count as a consumed ice layer, replay uses the current aura", () => {
  const { s, g, tick } = knight();
  assert(D.advance(g, 1));
  assert(D.select(g, 1, 1));
  assert(Q.start(g, 1));
  tick(0.8);
  g.use(1);
  const q = g.practice.sequence;
  const src = { x: g.h.x, z: g.h.z - 1 };
  assert(D.guard(g));
  g.hurt(80, src, "claw");
  assert.equal(q.stage, 1);
  assert(!q.defense);
  tick(0.7);
  g.hurt(87, src, "claw");
  assert.equal(q.stage, 2);
  assert.equal(q.defense.frost, D.iceGuard(g.attributes));
  assert.equal(q.defense.wound, g.tally.taken);
  assert(Q.restart(g));
  assert(!g.practice.sequence.defense);
  assert.equal(g.tally.taken, 0);
  assert.equal(g.art.ice, 0);
  assert.equal(g.art.barrier, 0);
});

test("reset compares against one success only and clears the reference after a build or lesson change", () => {
  const { s, g, tick, play, ordinary } = knight();
  const untouched = structuredClone(s);
  assert(Q.start(g, 0));
  tick(0.9);
  ordinary(3);
  const q = g.practice.sequence;
  const a = structuredClone(q.rows);
  assert(!Q.previous(g));
  assert(Q.restart(g));
  const reference = Q.previous(g);
  assert.deepEqual(reference, {
    total: q.total,
    crit: 0,
    duration: Number((q.last - q.first).toFixed(2)),
    wound: null,
  });
  assert.match(Q.status(g).lines[1], /上次/);
  assert.equal(g.practice.sequence.total, 0);
  tick(0.8);
  ordinary();
  assert(Q.restart(g));
  assert.deepEqual(Q.previous(g), reference);
  tick(0.8);
  ordinary(3);
  assert.deepEqual(q.rows, a);
  assert(Q.start(g, 2));
  assert(!Q.previous(g));
  tick(1);
  play(2, 1, 3);
  assert(Q.restart(g));
  assert(Q.previous(g));
  assert.deepEqual(s, untouched);
  assert(D.advance(g, 2));
  assert(!Q.previous(g));
  assert(Q.restart(g));
  assert(!Q.previous(g));
  play(2, 1, 3);
  assert(Q.restart(g));
  assert(Q.previous(g));
  g.home();
  assert(!Q.previous(g));
  assert(Q.start(g, 2));
  assert(!Q.previous(g));
  assert(!JSON.stringify(s).includes("sequence"));
});

test("casting the finisher early explains when the cooldown will outlast dew", () => {
  const { g, tick } = knight();
  assert(Q.start(g, 2));
  tick(0.8);
  g.use(3);
  g.use(2);
  g.use(1);
  assert.equal(g.practice.sequence.stage, 2);
  assert(g.h.cd[3] > Q.status(g).timer);
  assert.match(Q.status(g).lines[0], /雷链冷却赶不上/);
});
