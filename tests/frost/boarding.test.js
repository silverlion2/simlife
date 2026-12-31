"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/boarding-course");
const S = require("../../js/frost/boarding-steel");
const B = require("../../js/frost/boarding");
const C = require("../../js/frost/trajectory");
const Cold = require("../../js/frost/conditions");
const P = require("../../js/frost/physics");
const I = require("../../js/frost/impact");
const G = require("../../js/frost/fencing");
const Q = require("../../js/frost/counterplay");
const A = require("../../js/frost/arsenal");
const rates = [10, 24, 60, 144, 240];
function fight(rank = 1, arm = 0) {
  const save = F.initial(0),
    events = [];
  let draws = 0;
  const g = new F.World(
    save,
    (type, p) => {
      if (type === "boarding") events.push(p.kind);
    },
    () => {
      draws++;
      return 0.5;
    },
  );
  A.refit(g, 0, arm, 1, 1);
  // Like the parent voyage, prepare the area before beginning the duel.
  g.zone = 2;
  g.rank = rank;
  g.intro = 0;
  g.wave = 3;
  const b = B.begin(g);
  const e = b.captain,
    m = b.gunner,
    h = g.h;
  return { g, b, e, m, h, events, s: B.read(e), u: B.read(m), random: () => draws };
}
const set = (actor, x, z) => Object.assign(actor, { x, z });
const near = (a, b, err = 1e-6) => assert.ok(Math.abs(a - b) < err, JSON.stringify({ a, b, err }));
function launch(id, rank = 1, arm = 0, hz = 60) {
  const fixture = fight(rank, arm),
    { g, b, e, m, h, s, u } = fixture;
  set(e, -1.8, -7.2);
  set(h, -1.8, -0.75);
  const post = b.guns[0];
  Object.assign(m, post.stand);
  if (id === "sweep" || id === "butt") {
    set(e, 0, -7.2);
    set(h, 0, -4.59);
  }
  if (id === "winch") {
    set(e, 0.54, -7.5);
    set(h, 0.54, -4.063);
  }
  if (id === "prick" || id === "load") set(h, 0.74, -4.16);
  if (id === "prick") set(h, m.x - 1.869, m.z);
  const actor = id === "load" || id === "prick" ? u : s;
  b.prior.set(m, S.snap(m));
  b.prior.set(e, S.snap(e));
  assert(B.launch(g, actor, id));
  const a = actor.a;
  const tick = (dt = 1 / hz, prior = C.snap(g)) => {
    g.time += dt;
    B.tick(g, dt, prior);
    if (!b.retreat && !g.result) g.ai(actor.e, dt, prior);
  };
  const until = (test, n = 5) => {
    for (let i = 0; i <= Math.ceil(n * hz); i++) {
      if (test()) return;
      if (g.result || b.retreat) break;
      tick();
    }
    assert.fail([id, hz, actor.phase, actor.reason, g.time, ...fixture.events].join(" "));
  };
  return { ...fixture, actor, a, tick, until };
}
test("all three radii slide along the deck, route around both guns and stop at the rail", () => {
  let seed = 68191;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const r of [0.424, 0.477, 0.729]) {
    const pos = () => D.fit((random() - 0.5) * 17, (random() - 0.5) * 24, r);
    for (let i = 0; i < 290; i++) {
      const a = pos(),
        b = pos();
      const path = D.route(a, b, r);
      assert(path.length);
      for (const p of path) {
        assert(D.clear(a, p, r));
        D.move(a, p.x - a.x, p.z - a.z, r);
        assert(D.inside(a.x, a.z, r));
      }
      near(S.distance(a, b), 0);
      const angle = random() * Math.PI * 2,
        speed = random() * 37.44;
      D.move(a, speed * Math.sin(angle), speed * Math.cos(angle), r);
      assert(D.inside(a.x, a.z, r));
      assert(S.distance(a, b) <= speed + 1e-6);
    }
  }
  assert.deepEqual(D.route({ x: 0, z: 4 }, { x: Infinity, z: 3 }), []);
});
test("walking around the captain preserves normal pushback and a dodge can still cross him", () => {
  const r = D.officers[0][0] + D.reach;
  for (const hz of rates) {
    const { g, e, h, m } = fight();
    set(e, -2.117, -3.11);
    set(h, e.x, e.z + 3.59);
    set(m, 4.63, 7.17);
    Cold.freeze(e, 9);
    Cold.freeze(m, 9);
    g.direction(0, -1);
    for (let j = 0; j < hz; j++) {
      g.step(1 / hz);
      assert(S.distance(e, h) >= r - 0.01 && h.z > e.z);
    }
    assert(S.distance(e, h) < r + 0.02);
    g.use(4);
    for (let j = 0; j < hz * 0.38; j++) g.step(1 / hz);
    assert(h.z < e.z - r);
    assert(D.inside(h.x, h.z));
  }
});
test("sailors walk around moving bodies without poisoning the cached deck graph", () => {
  const r = D.officers[1][0];
  const start = { x: -2.23, z: -7.24 },
    goal = { x: -2.23, z: 2.39 };
  const crew = [
    { x: -2.23, z: -4.13, r: 0.729 },
    { x: -2.174, z: -1.415, r: 0.424 },
  ];
  const first = D.route(start, goal, r);
  const detour = D.route(start, goal, r, crew);
  assert(detour.length > first.length);
  const probe = { ...start };
  for (const next of detour) {
    assert(D.clear(probe, next, r, crew));
    D.move(probe, next.x - probe.x, next.z - probe.z, r, crew);
    near(S.distance(probe, next), 0);
    assert(crew.every((body) => S.distance(probe, body) >= r + body.r - 1e-7));
  }
  near(S.distance(probe, goal), 0);
  assert.deepEqual(D.route(start, goal, r), first);
  const { g, b, h, m, u, e } = fight();
  set(e, -1.53, 3.74);
  Object.assign(h, b.guns[0].stand);
  set(m, h.x - 1.62, h.z - 1.07);
  u.close = 4;
  for (let j = 0; j < 180 && !B.gunReady(u); j++) {
    g.ai(m, 1 / 60, C.snap(g));
    assert(S.distance(m, h) > r + D.reach - 0.01);
    assert(D.inside(m.x, m.z, r));
  }
  assert(B.gunReady(u));
  assert(S.distance(m, b.guns[0].post) < 1.81);
  assert(S.distance(m, b.guns[0].stand) > 0.89);
});
test("the same timber blocks walking, targeting and projectiles without altering exploration", () => {
  const { g, b, h, e, m } = fight(),
    p = D.posts[0];
  set(h, p.x, p.z + 4.1);
  set(e, p.x, p.z - 4.1);
  assert(!g.clearSight(h, e));
  assert(!g.combatFloor(p.x, p.z));
  assert.equal(P.obstacle(g, h, e).id, 0);
  assert.notEqual(g.nearest(h), e);
  g.click({ x: p.x, z: p.z - 1.74 });
  assert(g.target && b.path.length);
  g.direction(-1, 0);
  assert.equal(g.target, null);
  assert.equal(b.path.length, 0);
  g.hit(e, 24, "arrow");
  assert.equal(e.hp, e.max);
  assert.equal(P.profile(g, e)[0], 0.729);
  assert.equal(P.profile(g, m)[0], 0.477);
  assert.equal(I.armour(g, e), "bronze");
  assert.equal(I.armour(g, m), "leather");
  g.home();
  assert.equal(g.boarding, null);
  assert(g.enter(0, 1));
  assert.equal(P.obstacle(g, h, e), null);
  assert(g.clearSight(h, e));
});
test("a locked hook is a straight, finite trajectory. Entering cover catches the hook, not the player", () => {
  for (const hz of rates) {
    const q = fight(),
      { g, e, h, s, b } = q,
      p = D.posts[0];
    set(e, p.x, p.z - 4.53);
    set(h, p.x, p.z + 4.01);
    assert(B.launch(g, s, "hook"));
    const a = s.a;
    assert.equal(a.stop.id, 0);
    const time = a.tell + a.span * a.until;
    const before = h.hp;
    for (let i = 0; i < 3 * hz && s.phase !== "open"; i++) {
      const old = C.snap(g);
      g.time += 1 / hz;
      if (a.locked) h.x += 0.31 / hz;
      B.ai(g, e, 1 / hz, old);
    }
    near(g.time, time, 1 / hz + 1e-6);
    assert.equal(b.snags, 1);
    assert.equal(s.reason, "foul");
    near(h.hp, before);
    assert(e.opening > 1 && e.turned);
    const tip = S.piston(a, a.at);
    near(Math.hypot(tip.xx - p.x, tip.zz - p.z), p.r + a.t.width, 2e-5);
    const n = B.damage(g, e, 100);
    assert(n > 100);
    g.hit(e, 24, "blade");
    assert.equal(g.tally.returns, 0);
    set(h, p.x, e.z + 2.19);
    g.hit(e, 24, "blade");
    assert.equal(g.tally.returns, 1);
  }
});
test("a hook cannot drag a dodging runner, and a swivel round uses one defence", () => {
  for (const id of ["hook", "load"])
    for (const hz of [40, 60, 120])
      for (const lead of [0.175, 0.185, 0.415, 0.425, 0.44, 0.455, 0.465]) {
        const cannon = id === "load";
        if (!cannon && lead === 0.44) continue;
        const { g, h, e, m, a, b } = launch(id);
        (cannon ? e : m).stun = 6;
        const tap = lead < 0.2 || lead > 0.45;
        const until = (t) => {
          while (g.time < t - 1e-8 && !g.result) g.step(Math.min(t - g.time, 1 / hz));
        };
        let hit;
        if (cannon) {
          const p = S.shot(a.post, a.angle, a.mark);
          const body = S.trace(g, p, p.duration, C.snap(g));
          // On this straight pass the shield boss meets the ball 26.68 ms
          // before the chest. A late tap must not extend to body contact.
          hit = a.tell + body.age - (tap ? 0.02668 : 0);
        } else hit = a.tell + a.span * S.touch(a, 0, 1, h, h, D.reach).u;
        const hp = h.hp;
        if (!tap) {
          until(a.lock);
          if (cannon) h.x -= 3.96;
          else h.z += 3.96;
        }
        const input = hit - lead;
        until(input);
        if (tap) assert(G.guard(g, cannon ? a.post : e));
        else {
          g.direction(cannon ? 1 : 0, cannon ? 0 : -1);
          g.use(4);
          g.direction(0, 0);
          if (lead === 0.44) {
            until(input + 0.32);
            assert(G.guard(g, a.post, "Shift"));
          }
        }
        while (g.time < hit + 0.06 && !g.result) g.step(1 / hz);
        const key = [id, hz, lead].join("/");
        const evaded = lead === 0.415 || lead === 0.44;
        const caught = lead === 0.425 || lead === 0.465;
        assert.equal(g.parries, Number(evaded), key);
        assert.equal(g.art.parried, Number(lead === 0.175), key);
        assert.equal(b.rebounds, Number(cannon && lead === 0.175), key);
        assert.equal(b.dragged, Number(!cannon && caught), key);
        assert.equal(g.tally.blocked, Number(tap && !caught), key);
        assert.equal(h.hp < hp, !(evaded || lead === 0.175), key);
      }
});

test("hook pulls the body toward the windlass. A dash or a real weapon impact frees it", () => {
  for (const method of ["dash", "steel", "stay"]) {
    const { g, b, e, h, s, tick, until } = launch("hook");
    const d = S.distance(e, h);
    until(() => s.phase === "drag");
    assert.equal(b.dragged, 1);
    tick(0.135);
    assert(S.distance(e, h) < d - 0.45);
    if (method === "dash") g.use(4);
    if (method === "steel") g.hit(e, 21, "arrow");
    until(() => s.phase !== "drag");
    if (method === "stay") {
      assert.equal(b.escaped, 0);
      assert(S.distance(e, h) >= 1.656 && S.distance(e, h) < 2.216);
    } else {
      assert.equal(b.escaped, 1);
      assert.equal(s.reason, "sever");
      assert(e.opening > 0);
    }
  }
});
test("freezing an officer pauses the edge and delays the guard cue; wet powder cannot relight", () => {
  for (const id of ["hook", "sweep", "prick"]) {
    const { g, b, actor, a, h, until, tick } = launch(id);
    const e = actor.e;
    tick(B.cue(g, e).eta - 0.037);
    assert.equal(actor.phase, "strike");
    const ready = B.cue(g, e);
    const old = [actor.clock, a.elapsed, a.at, h.hp];
    Cold.freeze(e, 0.521);
    assert.equal(B.cue(g, e).kind, "blade");
    near(B.cue(g, e).eta, ready.eta + 0.521);
    assert.match(B.hint(g), /暂止/);
    tick(0.301);
    near(B.cue(g, e).eta, ready.eta + 0.22);
    assert.deepEqual([actor.clock, a.elapsed, a.at, h.hp], old);
    until(() => B.cue(g, e)?.eta < 0.118);
    assert(G.guard(g, e));
    until(() => !B.running(actor));
    assert.equal(b.parries, 1);
    assert.equal(old.at(-1), h.hp);
  }
  const { g, b, m, u, a, tick, until } = launch("load");
  until(() => a.locked);
  Cold.freeze(m, 0.411);
  assert.equal(B.cue(g, m), null);
  tick();
  assert.equal(u.reason, "disarm");
  for (let i = 0; i < 60; i++) tick();
  assert.equal(b.disarms, 1);
  assert.equal(b.rounds.length, 0);
});
test("the second-tier recall is independently avoidable and uses the original chain segment", () => {
  for (const rank of [1, 2, 3]) {
    const { g, h, s, a, until } = launch("hook", rank);
    until(() => a.locked);
    const heading = a.angle;
    const hp = h.hp;
    h.x -= 1.52;
    until(() => s.phase === "recover" || s.a !== a);
    assert.equal(h.hp, hp);
    assert.equal(a.angle, heading);
    if (rank === 1) {
      assert.equal(s.a, a);
      continue;
    }
    const back = s.a;
    assert.equal(back.id, "recall");
    const start = S.piston(a, 1),
      end = S.piston(back, 0);
    near(S.distance(start, end), 0);
    assert.equal(B.cue(g, s.e).kind, "clear");
    h.x += 1.52;
    const cue = B.cue(g, s.e);
    assert.equal(cue.kind, "blade");
    assert(cue.eta >= back.tell);
    until(() => back.spent);
    assert(h.hp < hp);
  }
});
test("the return comes from behind; a timed un-aimed tap may face it without stealing the target", () => {
  for (const control of ["idle", "point", "mouse", "move", "sight", "lock", "path", "outside"]) {
    const { g, h, e, b, s, a, until } = launch("hook", 2);
    until(() => a.locked);
    assert.equal(B.incoming(g), null);
    h.x -= 1.52;
    until(() => s.a !== a);
    assert.equal(s.a.id, "recall");
    const hp = h.hp;
    if (control !== "outside") h.x += 1.52;
    assert.equal(B.incoming(g), null);
    if (control === "outside") {
      until(() => s.phase === "strike");
      assert.equal(B.incoming(g), null);
      assert.equal(B.cue(g, e).kind, "clear");
      until(() => !B.running(s));
      assert.equal(h.hp, hp);
      continue;
    }
    until(() => B.cue(g, e)?.eta < 0.107);
    const hit = B.cue(g, e);
    assert.equal(hit.kind, "blade");
    assert(Math.cos(S.bearing(h, hit.source) - S.bearing(h, e)) < -0.99);
    if (control === "move") g.direction(0, -1);
    if (control === "sight") g.sight = e;
    if (control === "lock") g.lock = e;
    if (control === "path") g.target = { x: e.x, z: e.z };
    const point = control === "mouse" ? e : control === "point" ? hit.source : null;
    const pass = control === "idle" || control === "point";
    const badge = Q.read(
      g,
      e,
      () => point,
      () => "9",
    );
    assert.equal(badge.tone, pass ? "counter" : "danger", control);
    assert.equal(g.art.guard, 0);
    assert(G.guard(g, point));
    assert(Math.cos(g.h.angle - S.bearing(h, pass ? hit.source : e)) > 0.99999, control);
    until(() => s.phase !== "strike" && s.phase !== "wind");
    assert.equal(b.parries, pass ? 1 : 0, control);
    assert.equal(h.hp === hp, pass, control);
  }
});
test("a selected gunner's long fuse cannot suppress a nearer captain guard cue", () => {
  const { g, e, h, m, u, s } = launch("load");
  set(e, h.x, h.z - 1.96);
  assert(B.launch(g, s, "butt"));
  g.sight = m;
  assert.equal(B.cue(g, m).kind, "gun");
  for (let i = 0; i < 26; i++) {
    const before = C.snap(g);
    const dt = 1 / 60;
    g.time += dt;
    B.tick(g, dt, before);
    g.ai(e, dt, before);
    g.ai(m, dt, before);
  }
  assert(B.gunReady(u));
  const incoming = B.cue(g, m);
  assert.equal(incoming.kind, "blade");
  assert.equal(incoming.source, e);
  near(incoming.eta, B.cue(g, e).eta);
  assert.equal(g.sight, m);
  assert.equal(g.art.guard, 0);
});
test("the unarmed chain fouls inside the cutting ring, on both turns and independently of step size", () => {
  const post = D.posts[0],
    distance = 1.344;
  // The ring's heel misses the entire post. Only the taut cable
  // reaches it when the sweep turns through the centre line.
  assert(distance + post.r + S.sweep.width < S.sweep.heel);
  const angle = Math.asin((post.r + S.shackle) / distance);
  const u = 0.5 - angle / S.sweep.arc;
  for (const side of [-1, 1])
    for (const hz of rates) {
      const { g, b, e, h, s, events } = fight();
      set(e, post.x, post.z - distance);
      set(h, post.x, post.z + 1.4);
      s.side = side;
      assert(B.launch(g, s, "sweep"));
      const { a } = s;
      assert(a.stop?.cable);
      assert.equal(a.stop.id, post.i);
      near(a.until, u);
      near(S.distance(a.stop, post), post.r + S.shackle);
      assert.equal(B.cue(g, e).kind, "clear");
      const hp = h.hp;
      for (let i = 0; i < hz * 3 && s.phase !== "open"; i++) {
        const old = C.snap(g);
        g.time += 1 / hz;
        B.ai(g, e, 1 / hz, old);
      }
      near(g.time, a.tell + a.span * u, 1 / hz + 1e-5);
      near(a.at, u);
      assert.equal(h.hp, hp);
      assert.equal(s.reason, "foul");
      assert(a.taut && s.winchDue);
      assert.equal(b.snags, 1);
      assert(events.includes("foul") && events.includes("hooked"));
      assert.match(B.hint(g), /铁索缠柱/);
    }
});
test("a captain beside the mast switches hands before starting a sweep through timber", () => {
  const post = D.posts[0];
  for (const side of [-1, 1]) {
    const { g, e, h, s } = fight();
    set(e, post.x, post.z - 1.344);
    set(h, e.x + side * 2.93, e.z);
    s.side = side;
    s.ready = 0;
    const attempt = S.weapon({ x: e.x, z: e.z, side, angle: S.bearing(e, h) }, "sweep");
    assert(attempt.stop?.cable && attempt.until === 0);
    B.ai(g, e, 1 / 60, C.snap(g));
    assert.equal(s.a?.id, "sweep");
    assert.equal(s.a.side, -side);
    assert(s.a.until > 0.5);
    assert.equal(B.cue(g, e).kind, "blade");
  }
});
test("swept steel has a safe inner pocket. The held, late and exact guard paths are distinct", () => {
  for (const hz of rates) {
    const q = launch("sweep", 1, 0, hz);
    const { g, e, h, b, s, a, tick, until } = q;
    const cue = B.cue(g, e);
    assert.equal(cue.kind, "blade");
    const time = cue.eta;
    until(() => a.elapsed >= time - 1.19 / hz);
    if (a.elapsed < time - 0.039) tick(time - 0.039 - a.elapsed);
    const key = (i) => (i === 6 ? "9" : "J");
    const mark = Q.read(g, e, () => null, key);
    assert.equal(mark.tone, "counter");
    assert(mark.text.includes("9"));
    const hp = h.hp;
    assert(G.guard(g, e));
    until(() => b.parries);
    assert.equal(b.parries, 1);
    assert.equal(s.reason, "parry");
    assert.equal(h.hp, hp);
    near(g.time, time, 1 / hz + 1e-5);
  }
  for (const v of [1.238, 4.78]) {
    const { e, g, h, s, until } = launch("sweep");
    h.z = e.z + v;
    const hp = h.hp;
    assert.equal(B.cue(g, e).kind, "clear");
    until(() => s.phase === "recover");
    assert.equal(h.hp, hp);
  }
  for (const early of [true, false]) {
    const { e, g, h, b, a, until } = launch("sweep");
    const eta = B.cue(g, e).eta;
    const hp = h.hp;
    if (early) {
      assert(G.guard(g, e));
      g.art.guard = 0.09;
    }
    until(() => a.spent);
    if (!early) assert(G.guard(g, e));
    assert.equal(b.parries, 0);
    assert.equal(!!g.art.block, early);
    assert(g.time >= eta && h.hp < hp);
  }
});
test("seven loadouts can meet the hook at the flashed edge. Rendering a cue never advances a cast", () => {
  for (let grip = 0; grip < 7; grip++) {
    const { g, e, s, a, b, random, until } = launch("hook", 1, grip);
    assert.equal(G.weapon(g.s), grip);
    const before = JSON.stringify(a),
      draws = random();
    for (let i = 0; i < 60; i++) assert(B.cue(g, e));
    assert.equal(JSON.stringify(a), before);
    assert.equal(random(), draws);
    until(() => B.cue(g, e)?.eta < 0.121);
    assert(G.guard(g, e));
    until(() => s.phase === "open");
    assert.equal(b.parries, 1);
    assert.equal(g.art.parried, 1);
    assert.equal(g.tally.taken, 0);
    assert.equal(b.dragged, 0);
  }
});
test("the captain can secure a new line and cross the deck. Parry arrests his centre at the contact", () => {
  for (const guard of [false, true]) {
    const { e, g, h, s, a, b, until } = launch("winch");
    assert(a.end && a.anchor);
    assert(D.clear(e, a.end, 0.729));
    const distance = S.distance(e, a.end),
      start = S.snap(e);
    assert(distance > 2.684);
    Object.assign(h, S.along(e, a.angle, distance * 0.57));
    until(() => a.taut);
    if (guard) {
      until(() => B.cue(g, e)?.eta < 0.105);
      assert(G.guard(g, e));
    }
    until(() => !B.running(s));
    if (guard) {
      assert.equal(b.parries, 1);
      assert.equal(g.tally.taken, 0);
      assert(S.distance(start, e) > 0 && S.distance(start, e) < distance - 0.15);
    } else {
      assert(g.tally.taken > 0);
      near(S.distance(e, a.end), 0);
    }
    assert(D.inside(e.x, e.z, 0.729));
  }
});
test("the rushing shoulder guides the knight aside or stops early at a true mast pinch", () => {
  for (const jammed of [false, true]) {
    let prior = null;
    for (const hz of rates) {
      const { g, h, e, s, a, tick } = launch("winch", 1, 0, hz);
      const distance = S.distance(e, a.end);
      Object.assign(h, S.along(e, a.angle, distance * (jammed ? 1.03 : 0.57)));
      const start = S.snap(h);
      for (let j = 0; j < hz * 4 && B.running(s); j++) {
        tick();
        assert(D.inside(h.x, h.z));
        assert(D.inside(e.x, e.z, D.officers[0][0]));
        assert(S.distance(e, h) > D.officers[0][0] + D.reach - 0.01);
      }
      assert.equal(s.phase, "recover");
      assert(g.tally.taken > 0);
      if (jammed) {
        assert(S.distance(a.end, e) > 0.53 && a.at < 0.94);
      } else {
        near(S.distance(e, a.end), 0);
        assert(S.distance(h, start) > 1.2);
      }
      if (prior) {
        near(S.distance(e, prior.e), 0, jammed ? 0.009 : 1e-6);
        near(S.distance(h, prior.h), 0, jammed ? 0.009 : 1e-6);
      }
      prior = { e: S.snap(e), h: S.snap(h) };
    }
  }
});
test("the cannon locks before release. Spilling powder takes two normal contacts or one break", () => {
  for (const kind of ["chip", "break", "fire"]) {
    const { g, b, m, u, a, until } = launch("load");
    until(() => a.locked);
    const alpha = a.angle;
    g.h.z += 2;
    if (kind === "chip") {
      g.hit(m, 12, "arrow");
      assert(B.gunReady(u));
      g.hit(m, 12, "arrow");
    } else if (kind === "break") {
      m.strain = I.limit(m) - 1;
      g.hit(m, 17, "blade");
    }
    until(() => u.phase !== "wind");
    assert.equal(alpha, a.angle);
    if (kind === "fire") {
      assert.equal(b.rounds.length, 1);
      const p = b.rounds[0];
      near(p.angle, alpha);
      assert(!p.returning);
      const hit = S.trace(g, p, p.duration, C.snap(g));
      assert.equal(hit.kind, "floor");
      near(hit.y, p.r);
    } else {
      assert.equal(b.disarms, 1);
      assert.equal(u.phase, "open");
      assert(m.opening > 0);
      assert.equal(b.rounds.length, 0);
    }
  }
});
function fire(q) {
  const { b, e, m, h } = q;
  Object.assign(m, b.guns[0].stand);
  set(h, 0.74, -4.16);
  set(e, 2.746, -2.583);
  const post = b.guns[0].post;
  const p = S.shot(post, S.bearing(post, h), h);
  b.rounds.push(p);
  b.prior.set(e, S.snap(e));
  b.prior.set(m, S.snap(m));
  return p;
}
test("a shell can brush the capstan rim, or clear that same fitting before striking the rail", () => {
  const { g, b, e, h } = fight();
  set(h, 4.92, 7);
  set(e, 3.83, 8.44);
  const mount = b.guns[1].post;
  const post = D.posts[1];
  const clearance = (point) =>
    Math.hypot(Math.max(0, S.distance(point, post) - post.r), Math.max(0, point.y - post.height)) - S.ring;
  for (const target of [
    { x: -1, z: -6.45 },
    { x: -0.4, z: -7.65 },
  ]) {
    const p = S.shot(mount, S.bearing(mount, target), target);
    const predicted = S.stop(p);
    if (target.x === -1) {
      assert.equal(predicted.point.id, post.i);
      near(clearance(predicted.point), 0, 2e-6);
      assert(clearance(S.at(p, predicted.age - 0.001)) > 0);
    } else {
      assert.equal(predicted.point.id, -1);
      near(predicted.point.z, -D.edge.z + S.ring, 1e-6);
      for (let k = 0; k <= 300; k++) assert(clearance(S.at(p, (predicted.age * k) / 300)) > 0);
    }
    for (const hz of rates) {
      const shot = { ...p };
      let hit = null;
      for (let i = 0; i < hz * 2 && !hit; i++) {
        hit = S.trace(g, shot, 1 / hz, C.snap(g));
        shot.elapsed += 1 / hz;
      }
      assert.equal(hit.kind, "deck");
      assert.equal(hit.wall.id, predicted.point.id);
      near(hit.age, predicted.age, 1e-9);
      near(S.distance(hit, predicted.point), 0, 1e-8);
    }
  }
});
test("a locked swivel counts down actual impact across launch and honours a side step or a crossing officer", () => {
  for (const hz of rates) {
    const { g, b, e, h, m, a, tick, random } = launch("load", 1, 0, hz);
    const gun = b.guns[0].post;
    assert.equal(B.cue(g, m).kind, "gun");
    const dt = 1 / hz;
    tick(a.tell - dt * 0.47);
    assert(a.locked);
    const initial = B.cue(g, e);
    assert.equal(initial.kind, "round");
    assert.match(
      Q.read(
        g,
        e,
        () => gun,
        () => "9",
      ).text,
      /铁弹/,
    );
    assert.match(
      Q.read(
        g,
        e,
        () => ({ x: h.x - 1, z: h.z }),
        () => "9",
      ).text,
      /转身迎弹/,
    );
    assert.equal(b.rounds.length, 0);
    const read = random();
    const snap = JSON.stringify(a);
    const z = h.z;
    h.z += 1.772;
    assert.equal(B.cue(g, m).kind, "gun");
    assert.equal(B.cue(g, e), null);
    h.z = z;
    const original = S.snap(e);
    set(e, h.x + 1.842, h.z);
    assert.equal(B.cue(g, e), null);
    Object.assign(e, original);
    assert.deepEqual(B.cue(g, e), initial);
    assert.equal(JSON.stringify(a), snap);
    assert.equal(read, random());
    tick(dt);
    const p = b.rounds[0];
    near(p.elapsed, dt * 0.53);
    const next = B.cue(g, e);
    assert.equal(next.kind, "round");
    near(initial.eta - next.eta, dt);
    near(initial.span, next.span);
    near(S.distance(p, S.at(p, p.elapsed)), 0);
  }
});
test("a guard against a loaded muzzle needs the same physical facing, with a fair cue before launch", () => {
  for (let arm = 0; arm < 7; arm++)
    for (const d of [1.1, 1.29, 1.57, 1.8, 1.96, 2.36])
      for (const side of [0, Math.PI / 2, Math.PI]) {
        const { g, h, e, b, a, tick } = launch("load", 1, arm);
        const post = b.guns[0].post;
        set(h, post.x - d, post.z);
        const dir = { x: h.x + Math.cos(side), z: h.z + Math.sin(side) };
        tick(a.tell - 0.117);
        const hit = B.cue(g, e);
        assert.equal(hit.kind, "round");
        assert(hit.eta >= 0.1169 && hit.eta < 0.153);
        const facing = !side,
          hp = h.hp;
        const badge = Q.read(
          g,
          e,
          () => dir,
          () => "9",
        );
        assert.equal(badge.tone, facing ? "counter" : "danger");
        assert.equal(b.rounds.length, 0);
        assert(G.guard(g, dir));
        assert.equal(B.cue(g, e).held, C.snap(g).board ? facing : undefined);
        tick(0.159);
        assert.equal(b.rebounds, +facing, [arm, d, side].join(" "));
        assert.equal(h.hp === hp, facing);
      }
});
test("an emergence partway through a step excludes time before the fuse finished", () => {
  for (const clear of [true, false]) {
    const { g, h, m, b, a, tick } = launch("load");
    const post = b.guns[0].post;
    set(h, post.x - 1.45, post.z);
    tick(a.tell - 0.131);
    const prior = C.snap(g);
    prior.z += 1.78;
    if (clear) h.z -= 1.78;
    const hp = h.hp;
    tick(0.149, prior);
    assert.equal(h.hp === hp, clear);
    assert.equal(b.cannonHits, +!clear);
    assert.equal(b.rounds.length, +clear);
    assert.equal(B.read(m).phase, "recover");
  }
});
test("the exposed captain takes a friendly broadside only if it reaches him before the runner", () => {
  for (const hz of rates) {
    const q = fight(),
      { g, b, e, h, s } = q,
      p = fire(q);
    e.z = -4.16;
    b.prior.set(e, S.snap(e));
    const hit = S.trace(g, p, p.duration, C.snap(g));
    assert.equal(hit.kind, "cross");
    assert.equal(hit.victim, e);
    const hp = h.hp,
      draws = q.random();
    while (b.rounds.length) B.tick(g, 1 / hz, C.snap(g));
    assert.equal(b.crossfire, 1);
    near(h.hp, hp);
    near(e.max - e.hp, g.tally.strayDamage);
    assert(e.breach > 0);
    assert.equal(s.reason, "broadside");
    assert.equal(g.tally.hits, 0);
    assert.equal(q.random(), draws);
    near(S.distance(p, hit), 0, 1e-4);
  }
});
test("a rolling iron ball uses real height, a closed moving shield and a separate return flight", () => {
  for (const hz of rates) {
    const q = fight(),
      { g, b, e, h } = q,
      p = fire(q),
      gun = b.guns[0].post;
    const first = S.trace(g, p, p.duration, C.snap(g));
    assert.equal(first.kind, "body");
    const guard = B.cue(g, e);
    assert.equal(guard.kind, "round");
    near(guard.eta, first.age);
    assert(G.guard(g, gun));
    const contact = S.trace(g, p, p.duration, C.snap(g));
    assert.equal(contact.kind, "shield");
    assert(contact.age < first.age && contact.board);
    const hp = h.hp;
    B.tick(g, contact.age + 0.0001, C.snap(g));
    assert.equal(b.rebounds, 1);
    assert(p.returning);
    assert.equal(e.hp, e.max);
    assert.equal(b.turned, 0);
    assert.equal(g.art.parried, 1);
    near(h.hp, hp);
    while (b.rounds.length) B.tick(g, 1 / hz, C.snap(g));
    assert.equal(b.turned, 1);
    assert(e.hp < e.max);
    assert.equal(b.crossfire, 0);
    assert.equal(g.tally.strayDamage, 0);
  }
});
test("a same-frame parry samples the moving target when the shield was struck", () => {
  for (const velocity of [3.14, 6.61, 10.811]) {
    let previous = null;
    // At 3 Hz the deflection and the return can finish inside one tick.
    for (const hz of [3, ...rates]) {
      const q = fight(),
        { g, b, h, e } = q,
        round = fire(q);
      set(e, 4.77, -2.812);
      b.prior.set(e, S.snap(e));
      g.sight = e;
      assert(G.guard(g, b.guns[0].post));
      const hit = S.trace(g, round, round.duration, C.snap(g));
      const predicted = S.bearing(hit, { x: e.x, z: e.z + velocity * hit.age });
      for (let i = 0; i < hz * 2 && b.rounds.length; i++) {
        e.z += velocity / hz;
        B.tick(g, 1 / hz, C.snap(g));
      }
      assert.equal(b.rebounds, 1);
      assert.equal(b.turned, velocity > 10 ? 0 : 1);
      assert.equal(b.rounds.length, 0);
      near(round.angle, predicted, 1e-7);
      if (previous) {
        near(S.distance(round, previous), 0, 1e-6);
        near(round.y, previous.y, 1e-6);
      }
      previous = { ...round };
    }
  }
});
test("a last-minute step can miss a reflected ball, and a reversed guard cannot stop one", () => {
  for (const reverse of [false, true]) {
    const q = fight(),
      { g, b, e, h } = q,
      p = fire(q);
    const hp = h.hp;
    assert(G.guard(g, reverse ? { x: -3, z: h.z } : b.guns[0].post));
    const hit = S.trace(g, p, p.duration, C.snap(g));
    B.tick(g, hit.age + 0.0001, C.snap(g));
    if (reverse) {
      assert.equal(hit.kind, "body");
      assert.equal(b.parries, 0);
      assert.equal(b.cannonHits, 1);
      assert(h.hp < hp);
    } else {
      assert.equal(b.rebounds, 1);
      set(e, 3.59, -7.6);
      b.prior.set(e, S.snap(e));
      B.tick(g, 1.7, C.snap(g));
      assert.equal(b.turned, 0);
      assert.equal(e.hp, e.max);
    }
  }
});
test("an ally in the hook's path is dragged instead, breaking a live loading order", () => {
  const { g, b, e, h, m, s, u } = fight();
  const stand = b.guns[0].stand;
  Object.assign(m, stand);
  set(e, stand.x - 2.83, stand.z);
  set(h, stand.x + 1.454, stand.z);
  b.prior.set(m, S.snap(m));
  const hp = h.hp;
  assert(B.launch(g, s, "hook"));
  const step = () => {
    const before = C.snap(g);
    B.tick(g, 0.02, before);
    B.ai(g, e, 0.02, before);
  };
  for (let i = 0; i < 39; i++) step();
  assert(B.launch(g, u, "load"));
  assert(B.gunReady(u));
  for (let i = 0; i < 60 && s.phase !== "drag"; i++) step();
  assert.equal(s.a.caught, m);
  assert.equal(b.crossfire, 1);
  assert.equal(b.dragged, 0);
  assert.equal(b.disarms, 1);
  assert(!B.gunReady(u));
  assert(m.hp < m.max);
  near(h.hp, hp);
  const d = S.distance(m, e);
  for (let i = 0; i < 60 && s.phase === "drag"; i++) step();
  assert(S.distance(m, e) < d);
});
test("surrender clears all pending rounds and pays only the officers the player actually defeated", () => {
  for (const first of [true, false]) {
    const q = fight(),
      { g, e, b, m, h, events } = q;
    fire(q);
    g.lock = g.target = m;
    const wins = g.s.wins.slice();
    if (first) g.hit(m, m.max * 5);
    g.hit(e, e.max * 5);
    assert(b.retreat && !b.finished);
    assert.equal(b.rounds.length, 0);
    assert.equal(g.target, null);
    assert.equal(g.lock, null);
    assert.equal(B.read(m).reason, first ? "fallen" : "strike");
    assert.equal(g.s.kills, 0); // Both rewards wait for the campaign's gangway receipt.
    assert.equal(g.summary.kills, g.s.kills);
    const hp = h.hp;
    B.down(g, e);
    B.down(g, m);
    B.tick(g, 1.1, C.snap(g));
    assert(!b.finished);
    B.tick(g, 0.311, C.snap(g));
    assert(b.finished);
    assert.equal(events.filter((t) => t === "colors").length, 1);
    assert.equal(g.s.kills, 0); // Both rewards wait for the campaign's gangway receipt.
    assert.equal(h.hp, hp);
    assert.deepEqual(g.s.wins, wins);
  }
});
