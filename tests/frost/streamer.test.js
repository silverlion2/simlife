"use strict";
// Mainland simulations use the same actors, hit routing and controller
// as a live hunt. The small geometry cases also exercise individual
// subframes that are hard to arrange by steering in the real room.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const S = require("../../js/frost/streamer");
const M = require("../../js/frost/moot");
const D = require("../../js/frost/fencing");
const C = require("../../js/frost/channel");
const W = require("../../js/frost/wild");
const R = require("../../js/frost/regalia");
const A = require("../../js/frost/arsenal");
const { sin, cos, hypot, PI, abs } = Math;
const at = (p, a, d) => ({ x: p.x + sin(a) * d, z: p.z + cos(a) * d });
const gap = (p, q) => hypot(q.x - p.x, q.z - p.z);
const rates = [10, 24, 60, 144];

function room(
  zone,
  wave,
  { hz = 60, rank = 1, hard = false, standard = 0, weapon = 0, entry = null } = {}
) {
  const save = F.initial(0);
  save.wins = [4, 4, 4];
  if (hard) {
    save.moot.wins[zone] = save.moot.high[zone] = save.moot.colors[zone] = 1;
    save.moot.learned = 3;
    save.best = 1;
  }
  if (weapon) {
    const o = save.equip[0];
    o.imprint = A.profile(o);
    o.imprint.skin = weapon;
  }
  const log = [];
  let seed = 1;
  const g = new F.World(
    save,
    (name, p) => {
      if (name === "wave") assert.equal(S.current(g).wave, p);
      if (name === "streamer") assert.equal(g.moot.score[g.wave - 1], true);
      log.push([name, p]);
    },
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  );
  assert(g.enterMoot(zone, rank, standard, hard));
  const h = g.h;
  if (wave > 1) {
    if (entry) Object.assign(h, entry);
    g.enemies = [];
    g.wave = wave - 1;
    g.spawn();
  }
  const s = S.current(g);
  const move = (p) => g.direction(p.x - h.x, p.z - h.z);
  const tick = () => g.step(1 / hz);
  const until = (fn, seconds = 6) => {
    for (let i = 0; i < hz * seconds && !fn() && !g.result; i++) tick();
    assert(fn(), "timeout " + [s.kind, hz, hard, weapon].join("/"));
  };
  const events = (name) => log.filter(([k]) => k === name).map(([, p]) => p);
  return { g, h, s, move, tick, until, events, seed: () => seed };
}

function cue(g) {
  const tip = S.cue(g);
  assert(tip.name.length > 0 && tip.name.length <= 7 && tip.tip.length > 0 && tip.tip.length <= 15);
  assert(tip.progress >= 0 && tip.progress <= 1);
  if (!tip.done) {
    assert(tip.point && Number.isFinite(tip.point.x) && Number.isFinite(tip.point.z));
    assert(g.combatFloor(tip.point.x, tip.point.z));
  } else {
    assert.equal(tip.name, "夺旗");
    assert.equal(tip.progress, 1);
    assert.equal(tip.point, null);
  }
  return tip;
}
function won({ g, s, events }) {
  assert.equal(s.won, true);
  const flags = events("streamer");
  assert.equal(flags.length, 1);
  assert.equal(flags[0].kind, s.kind);
  assert.equal(flags[0].wave, g.wave);
  assert.equal(flags[0].zone, g.zone);
  assert(Number.isFinite(flags[0].x + flags[0].z));
  assert(cue(g).done);
  const bits = [false, false, false];
  bits[g.wave - 1] = true;
  assert.deepEqual(g.moot.score, bits);
  S.deploy(g);
  S.tick(g, 1 / 20, g.h);
  if (s.owner) S.hit(g, s.owner, 1, "art");
  assert.equal(events("streamer").length, 1);
  assert.equal(S.current(g), s);
}

test("six optional encounters and three crowns do not consume a loot roll, a save write or a paused frame", () => {
  const seen = new Set();
  const regular = new F.World(F.initial(0));
  assert(regular.enter(0));
  S.deploy(regular);
  S.tick(regular, 0.016, regular.h);
  S.hit(regular, regular.enemies[0], 1, "art");
  assert.equal(S.current(regular), null);
  assert(!S.cue(regular).name);
  for (const zone of [0, 1, 2])
    for (const wave of [1, 2, 3])
      for (const rank of [1, 2, 4]) {
        const { g, h, s, seed } = room(zone, wave, { rank });
        const saved = JSON.stringify(g.s),
          number = seed(),
          status = cue(g);
        assert(S.briefs[zone][wave - 1].length);
        if (wave !== 3) seen.add(status.name);
        else assert.equal(s.owner.kind, 2);
        if (s.kind === "twins") assert.notEqual(s.silver, s.gold);
        if (s.kind === "flank") assert(s.owner && !s.owner.buckler && !s.owner.creature);
        if (s.kind === "wolf") assert.equal(s.owner.creature, 1);
        for (let i = 0; i < 15; i++) {
          S.deploy(g);
          S.tick(g, 0, h);
          assert.deepEqual(cue(g), status);
        }
        assert.equal(S.current(g), s);
        assert.equal(s.age, 0);
        assert.equal(seed(), number);
        assert.equal(JSON.stringify(g.s), saved);
        g.home();
        assert.equal(S.current(g), null);
      }
  assert.equal(seen.size, 6);
});

// The driver acts through normal movement, guard, spell, lock and dash
// inputs. No health, cooldown, aim, clock or stage is edited mid-fight.
function play(b, variant = false) {
  const { g, s, h, move } = b;
  if (s.kind === "cord") {
    const point = variant ? S.knot(s, s.age + 0.1) : cue(g).point;
    move(point);
    if (variant && gap(h, point) < 1) {
      g.direction(0, 0);
      D.guard(g, point, "hold");
    } else if (!variant && gap(h, point) < 3.59) g.use(4);
  } else if (s.kind === "wolf") {
    if (s.owner.hunt?.time > 0) g.use(2, s.owner);
  } else if (s.kind === "flank" || s.kind === "crown") {
    const boss = s.kind === "crown";
    if ((!boss || S.chase(s)) && S.inside(s, h) && gap(h, s.owner) < 4.7) g.use(1);
    else {
      const p = at(s.owner, S.wing(s), boss ? 1.87 : 1.41);
      move(p);
      if (gap(h, p) < (boss ? 3.99 : 3.75)) g.use(4);
    }
  } else if (s.kind === "shuttle") {
    const p = S.shuttle(s);
    if (!p.wait && gap(h, p) < (variant ? 3.41 : 2.03)) {
      if (!variant) D.guard(g, p, "hold");
      else {
        move(p);
        g.use(4);
      }
    }
  } else if (s.kind === "twins") {
    if (!s.next) g.use(3);
    else {
      g.lock = g.target = s.owner;
      g.use(0);
    }
  } else move(S.gate(s, s.age + 0.27));
}

test("live campaigns can recover every streamer from either flank with all seven grips at 10–144 Hz", () => {
  const grips = new Set();
  for (const zone of [0, 1, 2])
    for (const wave of [1, 2, 3])
      for (const [i, hz] of rates.entries())
        for (const hard of [false, true]) {
          const weapon = (i + 4 * Number(hard)) % 7;
          const b = room(zone, wave, { hz, weapon, hard, standard: i % 2 });
          grips.add(weapon);
          b.until(() => {
            if (!b.s.won && !b.g.moot.draft) play(b);
            return b.s.won;
          });
          won(b);
        }
  assert.equal(grips.size, 7);
  for (const [zone, wave] of [
    [0, 1],
    [1, 2],
  ])
    for (const hz of rates) {
      const b = room(zone, wave, { hz, hard: true });
      b.until(() => {
        if (!b.s.won) play(b, true);
        return b.s.won;
      });
      won(b);
    }
});

test("holding basic attack cannot auto-collect the objectives, and a missed flag never gates the draft or victory", () => {
  for (const zone of [0, 1, 2]) {
    for (const wave of [1, 2, 3]) {
      const { g, s, tick, events } = room(zone, wave, { hz: 24 });
      for (let i = 0; i < 216 && !g.moot.draft && !g.result; i++) {
        g.use(0);
        tick();
      }
      assert(!s.won && !events("streamer").length);
    }
    const { g, tick, events } = room(zone, 1);
    for (let wave = 1; wave <= 3; wave++) {
      assert.equal(g.wave, wave);
      for (const e of g.enemies) g.hit(e, 1e7, "direct");
      tick();
      if (wave < 3) {
        assert(g.moot.draft && !S.current(g));
        assert(M.choose(g, g.moot.draft[0], g.moot.revision));
      }
    }
    assert.equal(g.result, "victory");
    assert.equal(M.count(g.moot), 0);
    assert.equal(events("streamer").length, 0);
  }
});

test("both camp choices stop live commands and old hit volumes without refunding skill cooldowns", () => {
  for (const wave of [1, 2])
    for (const action of [
      "fire",
      "guard",
      "bow guard",
      "hold",
      "release",
      "aim",
      "dash",
      "channel",
      "arrow",
    ]) {
      const weapon = action === "bow guard" || action === "arrow" ? 3 : 0;
      const { g, h, events, tick } = room(0, wave, { weapon, hz: 40 });
      const a = g.art,
        last = g.enemies[0];
      const aim = { x: 0, z: wave === 1 ? 5.2 : -3.8 };
      if (wave === 2) h.z = -1;
      Object.assign(last, aim);
      for (const e of g.enemies) if (e !== last) g.hit(e, 1e6, "direct");
      if (action === "fire") {
        g.s.discipline.path[2] = 1;
        last.hp = 1;
        g.use(2, aim);
        assert(a.follow.length && last.hp <= 0);
      } else if (action === "guard") assert(D.guard(g, last));
      else if (action === "hold" || action === "bow guard") assert(D.guard(g, last, "hold"));
      else if (action === "channel") assert(C.begin(g, 2, "cast", aim));
      else if (action === "arrow") {
        g.use(0, last);
        tick();
        assert(a.volley.draw);
      } else if (action === "dash") {
        g.use(4);
        assert(h.dash > 0);
      } else {
        assert(D.wind(g, last));
        if (action === "release") {
          for (let i = 0; i < 7; i++) tick();
          assert(D.release(g) && a.released > 0);
        }
      }
      if (last.hp > 0) g.hit(last, 1e6, "direct");
      tick();
      assert(g.moot.draft && !S.current(g));
      assert(!a.guard && !a.brace.ease && !a.brace.level && !a.press && !a.block && !a.recoil);
      assert(
        !a.held && !a.released && !a.aim && !a.cut && !a.spring && !a.assault && !a.change && !a.prime
      );
      assert(!a.follow.length && !a.casting.pending.length && !a.casting.echo);
      assert(!a.volley.draw && !a.volley.snap && !a.volley.flying.length && !a.volley.wells.length);
      assert(!g.shots.length && !g.danger.length && !g.target && !g.lock && !g.sight && !g.moot.field);
      assert(!h.walk && !h.dash && !h.swing && h.cast === -1);
      const cooldown = h.cd.slice(),
        time = g.time,
        hpHits = events("hit").length;
      if (action === "fire") assert(cooldown[2] > 4);
      if (action === "dash") assert(cooldown[4] > 0);
      g.use(1);
      g.step(1.5);
      assert.equal(g.time, time);
      assert.deepEqual(h.cd, cooldown);
      assert(M.choose(g, g.moot.draft[0], g.moot.revision));
      cooldown[4] = 0;
      assert.deepEqual(h.cd, cooldown);
      assert(h.inv >= 0.45 && S.current(g).wave === wave + 1);
      for (let i = 0; i < 30; i++) tick();
      assert.equal(events("hit").length, hpHits, action + " struck the new formation");
      assert(g.enemies.every((e) => e.hp === e.max));
    }
});

test("a swept dash cuts the finite rope even on its final frame, walking and grazing the extended line do not", () => {
  for (const action of ["walk", "miss", "dash"]) {
    const b = room(0, 1);
    const { g, s, h, events, seed } = b;
    const pivot = at(s.a, s.angle, action === "miss" ? -0.96 : s.length / 2);
    const before = at(pivot, s.angle - PI / 2, 0.83);
    Object.assign(h, at(pivot, s.angle + PI / 2, 0.81), { dash: -0.021 });
    const saved = JSON.stringify(g.s),
      number = seed();
    const life = g.enemies.map((e) => e.hp);
    S.tick(g, 0.1, { ...before, dash: action === "walk" ? 0 : 0.078 });
    assert.equal(s.won, action === "dash");
    assert.equal(seed(), number);
    assert.equal(JSON.stringify(g.s), saved);
    assert.deepEqual(
      g.enemies.map((e) => e.hp),
      life
    );
    assert.equal(events("hit").length, 0);
    if (s.won) {
      won(b);
      assert(gap(events("streamer")[0], pivot) < 0.001);
      assert(events("streamer")[0].struck.length);
      assert(g.enemies.some((e) => e.stun > 1));
      g.time += 1.1;
      assert(!cue(g).tip.includes("失衡"));
    }
  }
});

test("a real first-frame freeze gets wolf credit before impact clears the crouch, even on a lethal hit", () => {
  for (const lethal of [false, true]) {
    const b = room(0, 2);
    const { g, h, s, events } = b;
    const e = s.owner;
    Object.assign(h, at(e, 0, 3.5));
    if (lethal) e.hp = 1;
    assert(W.begin(g, e));
    assert.equal(e.hunt.time, e.hunt.max);
    g.use(1);
    assert.equal(e.hunt, null);
    assert.equal(events("disrupt").length, 1);
    assert.equal(e.hp <= 0, lethal);
    won(b);
  }
  for (const source of ["blade", "bannerIce", "scorch", "pet", "starArc", "direct"]) {
    const { g, s } = room(0, 2);
    assert(W.begin(g, s.owner));
    S.hit(g, s.owner, 1, source);
    assert(!s.won);
  }
  const { g, s } = room(0, 2);
  S.hit(g, s.owner, 1, "meteor");
  assert(!s.won);
  s.owner.landingBite = { held: false };
  S.hit(g, s.owner, 1, "riposte");
  assert(!s.won, "a bolt reflected after a missed bite is not a catch");
});

test("an actual jaw catch counts once, a raised shield facing away and an invulnerable pass do not", () => {
  for (const action of ["hold", "back", "immune"]) {
    const b = room(0, 2);
    const { g, h, s, events } = b;
    const e = s.owner;
    g.enemies = [e];
    Object.assign(h, { x: 0, z: 1 });
    Object.assign(e, { x: 0, z: -3.5 });
    if (action === "immune") h.inv = 2;
    assert(W.begin(g, e));
    assert(D.guard(g, action === "back" ? { x: 0, z: 4 } : e, "hold"));
    b.until(() => !e.hunt, 2);
    b.tick();
    assert.equal(s.won, action === "hold");
    if (s.won) {
      won(b);
      assert(events("deflect")[0].block.bite);
    }
  }
});

test("only a deliberate hit from the lit flank can cut the clasp, and the sector rotates with the guard", () => {
  const b = room(1, 1);
  const { g, h, s } = b;
  s.owner.angle = PI - 0.134;
  Object.assign(h, at(s.owner, S.wing(s) + s.arc + 0.001, 2));
  S.hit(g, s.owner, 3, "frost");
  assert(!s.won);
  s.owner.angle += 0.004;
  assert(S.inside(s, h));
  for (const source of ["bannerFire", "bannerArc", "echo", "scorch", "starFire"])
    S.hit(g, s.owner, 7, source);
  S.hit(g, s.owner, 0, "art");
  assert(!s.won);
  g.hit(s.owner, 1e6, "blade");
  won(b);
});

test("gold and silver require distinct bodies, ordered attacks and a fresh attempt after expiry", () => {
  const b = room(2, 1, { hard: true });
  const { g, s } = b;
  S.hit(g, s.gold, 80, "blade");
  S.hit(g, s.silver, 21, "bannerIce");
  assert(!s.next);
  g.use(3);
  assert(s.next && !s.won && s.owner === s.gold);
  S.hit(g, s.gold, 10, "chain");
  S.hit(g, s.silver, 50, "blade");
  assert(!s.won);
  S.tick(g, s.window + 0.01, g.h);
  assert(!s.next && s.owner === s.silver);
  S.hit(g, s.gold, 24, "blade");
  assert(!s.won);
  S.hit(g, s.silver, 14, "meteor");
  assert.equal(cue(g).progress, 0.5);
  S.hit(g, s.gold, 28, "arrow");
  won(b);
});

test("a fallen carrier leaves a recoverable favour even if the second twin was already defeated", () => {
  for (const [zone, wave] of [
    [0, 2],
    [1, 1],
    [2, 1],
  ]) {
    const b = room(zone, wave);
    const { g, s, h } = b;
    if (s.gold) g.hit(s.gold, 1e7, "direct");
    g.hit(s.owner, 1e7, "direct");
    for (let i = 0; i < (s.gold ? 2 : 1); i++) {
      assert(s.drop && cue(g).tip.includes("拾缨"));
      Object.assign(h, at(s.drop, 0, S.dropRadius(s) + 0.2));
      S.tick(g, 0.05, { ...h, dash: 0.05 });
      assert(!s.won);
      Object.assign(h, s.drop);
      S.tick(g, 0.05, { ...h, dash: 0 });
      assert(!s.won);
      if (zone === 1) assert(D.guard(g, s.drop));
      S.tick(g, 0.05, { ...h, dash: zone === 1 ? 0 : 0.05 });
    }
    won(b);
  }
});

test("the shuttle waits in each catch, then crosses a real board or a closing dash in either direction", () => {
  for (const reverse of [false, true])
    for (const action of ["back", "board", "bow", "dash", "escape", "cross"]) {
      const b = room(1, 2, { hard: true, weapon: action === "bow" ? 3 : 0 });
      const { g, h, s } = b;
      const start = reverse ? s.b : s.a,
        a = s.angle + (reverse ? PI : 0);
      const mid = at(start, a, s.length * 0.5);
      s.age = reverse ? s.half : 0;
      Object.assign(h, start);
      S.tick(g, s.tell - 0.05, { ...at(start, a, 1.8), dash: 0.18 });
      assert(!s.won && S.shuttle(s).wait > 0);
      const dash = ["dash", "escape", "cross"].includes(action);
      const bearing = a + (action === "dash" ? PI : action === "cross" ? PI / 2 : 0);
      const before = { ...at(mid, bearing, dash ? -1.1 : 0), dash: dash ? 0.18 : 0 };
      Object.assign(h, at(mid, bearing, dash ? 1.1 : 0));
      if (!dash) assert(D.guard(g, action === "back" ? at(mid, a, 2) : start));
      // Neither endpoint overlaps the player. The swept approach,
      // including the release boundary, must still detect the stop.
      S.tick(g, s.travel + 0.1, before);
      assert.equal(s.won, ["board", "bow", "dash"].includes(action), action);
      if (s.won) won(b);
    }
});

test("the turntable counts forward distance inside the moving arc, tolerates a stumble and rejects passive movement", () => {
  for (const hz of rates)
    for (const standard of [0, 1]) {
      const b = room(2, 2, { standard, hz, entry: { x: 9.7, z: 1.1 } });
      const { g, h, s } = b;
      for (let i = 0; i < 48; i++) {
        const d = at(s.center, (i * PI) / 24, s.radius + s.width);
        assert(g.combatFloor(d.x, d.z));
      }
      const run = (duration, sign = 1) => {
        for (let i = 0; i < duration * hz && !s.won; i++) {
          const old = S.gate(s);
          Object.assign(h, S.gate(s, s.age + sign / hz));
          S.tick(g, 1 / hz, old);
        }
      };
      run(1.3);
      assert.equal(s.run, 0, "carried without movement input");
      g.direction(0.35, 0.7);
      run(1.3, -1);
      assert.equal(s.run, 0, "against the arrows");
      run(0.5);
      assert(abs(s.run - s.radius * abs(s.speed) * 0.5) < 0.003);
      const start = s.run;
      S.tick(g, 0.7, h);
      assert.equal(s.run, start);
      S.tick(g, 0.5, h);
      assert(s.run > 0 && s.run < start);
      run(1);
      won(b);
    }
});

test("on rank one the wheel, valve and mirror each award one banner and one opening with no extra damage", () => {
  for (const zone of [0, 1, 2])
    for (const hz of [10, 60, 144]) {
      const b = room(zone, 3, { hz, entry: { x: 0, z: 1 } });
      const { g, h, s, events, until } = b,
        e = s.owner;
      until(() => !!R.read(e));
      const q = R.read(e);
      assert.equal(cue(g).tip, q.move.prompt);
      function reach(p) {
        const x = p.x - h.x,
          z = p.z - h.z;
        g.direction(x, z);
        until(() => gap(h, p) < 0.08 || (p.x - h.x) * x + (p.z - h.z) * z <= 0, 2);
        g.direction(0, 0);
      }
      if (zone === 0) {
        reach(R.world(q, 2.36, 5));
        until(() => q.at >= 0.5 && gap(R.wheel(q), h) < 2.4);
        assert(D.guard(g, R.wheel(q)));
      } else if (zone === 1) {
        reach(R.world(q, 2.13, 0));
        assert(R.valveOpen(q));
        g.use(0);
      } else reach(at(e, q.gap, 4));
      until(() => s.won);
      won(b);
      assert.equal(q.outcome, "break");
      assert.equal(g.tally.openings, 1);
      assert.equal(events("hurt").length, 0);
      assert(e.opening > 1);
      g.hit(e, 1, "blade");
      g.hit(e, 1, "blade");
      assert.equal(events("punish").length, 1);
      assert.equal(events("streamer").length, 1);
    }
});

test("a back attack needs a recent dash and deliberate attack in the same wave", () => {
  for (const hard of [false, true]) {
    const b = room(0, 3, { hard }),
      { g, h, s } = b;
    Object.assign(h, at(s.owner, S.wing(s), 2));
    S.hit(g, s.owner, 1, "blade");
    assert(!s.won);
    S.tick(g, 0.1, { ...h, dash: 0.074 });
    S.hit(g, s.owner, 1, "bannerArc");
    assert(!s.won);
    S.tick(g, 1.28, h);
    assert.equal(S.chase(s), !hard);
    S.hit(g, s.owner, 1, "art");
    assert.equal(s.won, !hard);
  }
});
