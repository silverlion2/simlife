"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const H = require("../../js/frost/leadline"),
  N = require("../../js/frost/helm"),
  S = require("../../js/frost/seaway");
const F = require("../../js/frost/model"),
  G = require("../../js/frost/gunnery");
const Sim = require("./seafarer"),
  Campaign = require("./homecoming");
let played;
function earned() {
  played ??= JSON.stringify(Sim.career({ keys: true, step: 16 }).g.s);
  return Campaign.run(372, F.load(played, 1e13));
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const load = (s) => F.load(JSON.stringify(s), s.time);

test("opening a pilot log preserves previous progress without granting a ship", () => {
  const g = Campaign.run(),
    s = g.s;
  const legacy = clone(s);
  delete legacy.pilot;
  assert.deepEqual(load(legacy), s);
  const a = [s.level, s.stock.slice(), clone(s.equip), s.saga.ship];
  assert.equal(S.traces(s), null);
  for (const [i, r] of [
    [0, 0],
    [1, 1],
    [0, 2],
    [0, 4],
    [-1, 1],
    [2.2, 1],
    [7, 3],
  ])
    assert.equal(N.create(g, i, r), null);
  assert(!S.fit(g, 1));
  const invalid = N.create(g, 0);
  for (let i = 0; i < 600; i++) N.advance(invalid, 1 / 30);
  assert.equal(invalid.ticks, 0);
  assert(!N.order(invalid, "point", { x: NaN, z: 1 }));
  assert(!N.order(invalid, "point", { x: 0, z: Infinity }));
  assert(!S.dock(g, invalid));
  const won = Sim.run(g, 0, 1, "sail");
  assert(won.won && won.ticks < 60 * 64);
  assert.equal(S.dock(Campaign.run(), won), null);
  assert.deepEqual([s.level, s.stock, s.equip, s.saga.ship], a);
  const data = S.dock(g, won);
  assert(data.first && !data.moored);
  assert.equal(S.dock(g, won), null);
  assert.equal(S.traces(s).wake, 1);
  assert(S.can(s, 0, 2));
  assert(!S.can(s, 1, 1));
  assert.equal(s.saga.ship, 0);
  assert.deepEqual(
    s.stock,
    a[1].map((v, i) => v + data.pay[i]),
  );
  assert.equal(s.level, 1);
  assert.deepEqual(load(s), s);
  const fast = Sim.run(g, 0, 1, "expert");
  const reward = S.dock(g, fast);
  assert.equal(fast.bottles, 2);
  assert.equal(s.pilot.marks[0][0], 7);
  assert(!reward.first && reward.pay[2] === 0);
  assert.equal(reward.best, won.ticks);
  const before = clone(s.pilot);
  const slow = Sim.run(g, 0, 1, "sail");
  assert.equal(S.dock(g, slow).plus, 0);
  assert.deepEqual(s.pilot.best, before.best);
  assert.deepEqual(s.pilot.marks, before.marks);
  assert.deepEqual(load(s), s);
});
test("a gangway is resumable, exclusive and carries no ship reward until the captain yields", () => {
  const g = earned(),
    s = g.s,
    q = s.pilot,
    m = q.moored;
  assert(m && m.rank === 1 && m.ticks > 60 * 18 && q.wins[6][0] === 0);
  assert.equal(S.wake(q), 6);
  assert(q.wins.slice(0, 6).every((row) => row.every((v) => v === 1)));
  assert(q.escort.every((n) => n > 0));
  assert(S.tally(q) >= 49);
  const state = clone(s);
  assert(!N.create(g, 6, 1));
  assert(N.create(g, 5, 1));
  assert(!S.finish(g));
  assert.deepEqual(s, state);
  assert(S.release(g));
  assert(!S.release(g));
  assert.deepEqual(s.stock, state.stock);
  assert(N.create(g, 6, 1));
  assert(!N.create(g, 6, 2));
  const fail = Sim.run(g, 6, 1, "casual");
  assert(!fail.won && fail.failed);
  assert(!S.dock(g, fail));
  assert.equal(q.moored, null);
  assert.deepEqual(s.stock, state.stock);
  const cues = new Set();
  const done = Sim.run(g, 6, 1, "expert", {
    history: (r, events) => events.forEach((e) => cues.add(e.kind)),
  });
  assert(done.won && done.deflected > 0 && cues.has("whistle") && cues.has("reflect"));
  assert(S.dock(g, done).moored);
  assert(!S.dock(g, done));
  assert.deepEqual(s.stock, state.stock);
  assert.deepEqual(load(s), s);
});
test("a damaged log cannot skip ahead, invent a medal, doubly spend or corrupt other saves", () => {
  const s = earned().s;
  for (const mutate of [
    (q) => q.version++,
    (q) => (q.built = 8),
    (q) => (q.proa = 3),
    (q) => q.wins.pop(),
    (q) => q.best[1].pop(),
    (q) => (q.best[0][2] = 0),
    (q) => (q.wins[4][0] = 0),
    (q) => (q.escort[1] = 0),
    (q) => (q.escort[2] = 101),
    (q) => (q.marks[2][1] ^= 4),
    (q) => (q.marks[5][0] ^= 4),
    (q) => (q.marks[5][0] = 2),
    (q) => (q.wins[1][1] = 0.1),
    (q) => (q.moored.hull = 0),
    (q) => (q.moored.rank = 2),
    (q) => (q.moored.ticks = 1),
    (q) => (q.moored.deflected = 1e7),
    (q) => (q.moored.rank = 0),
    (q) => (q.moored.extra = 0),
    (q) => (q.moored.bottles = 3),
    (q) => (q.moored = []),
  ]) {
    const bad = clone(s);
    mutate(bad.pilot);
    assert.throws(() => load(bad), /存档/);
  }
  const young = Campaign.run().s;
  young.pilot = clone(s.pilot);
  assert.throws(() => load(young));
  assert.deepEqual(load(s), s);
});
test("all three figureheads are paid once, change the real ship and leave the hero intact", () => {
  const g = earned(),
    s = g.s,
    gear = clone(s.equip);
  assert(!S.fit(g, 0));
  assert(!S.fit(g, 4));
  const snapshot = s.stock.slice();
  for (const i of [1, 2, 3]) {
    assert(S.design(s, i) && !S.known(s.pilot, i));
    assert(S.fit(g, i));
    S.heads[i].cost.forEach((n, k) => (snapshot[k] -= n));
    assert.deepEqual(s.stock, snapshot);
    assert(!S.fit(g, i));
    assert.deepEqual(load(s), s);
    assert.equal(S.traces(s).proa, i);
    const r = N.create(g, 0, 3);
    assert.equal(r.ship, s.saga.ship);
    assert.equal(r.flag, s.saga.flag);
    assert.equal(r.crest, s.saga.crest);
    N.order(r, "trim");
    assert.equal(r.gust, i === 1 ? 3.45 : 2.45);
    assert.equal(r.pulse, i === 3 ? 19 : 15.2);
  }
  for (const i of [0, 3, 2, 1]) assert(S.fit(g, i));
  assert.deepEqual(s.stock, snapshot);
  assert.deepEqual(s.equip, gear);
  const h = earned();
  h.s.stock[2] = 0;
  const before = clone(h.s);
  assert(!S.fit(h, 3));
  assert.deepEqual(h.s, before);
});
test("the real active route chooses the crew, with no free cooldown or interruption to the expedition", () => {
  const g = earned();
  assert.deepEqual([S.calls.length, S.heads.length], [4, 4]);
  for (const i of [1, 2, 0, 3]) {
    if (F.route(g.s) !== i) assert(g.setRoute(i));
    const r = N.create(g, 2, 1);
    assert.equal(r.crew.route, i);
    assert.equal(r.crew.pair, i === 0);
    assert.equal(r.crew.cooldown, i === 0 ? 19 : 24);
    if (i === 1) {
      assert(!N.order(N.create(g, 0, 1), "call"));
      for (let j = 0; j < 60 * 5; j++) N.tick(r, { gas: 1 });
    }
    const prior = g.s.laps;
    assert(N.order(r, "call"));
    assert(!N.order(r, "call"));
    for (let j = 0; j < 60 * 4; j++) N.tick(r);
    g.advance(g.s.time + 14000);
    assert(g.s.laps > prior);
    assert(r.signal > 0);
  }
  assert.deepEqual(load(g.s), g.s);
});
test("charted rocks, targets and moving ice follow consistent metre coordinates", () => {
  for (let i = 0; i < 7; i++)
    for (let k = 1; k <= 3; k++) {
      const c = H.chart(i, k);
      assert.equal(c.flotsam.filter((p) => p.type === "bottle").length, 2);
      for (const p of [...c.marks, ...c.flotsam, ...c.guns, ...c.mines]) {
        assert(Math.abs(p.x) < c.x && Math.abs(p.z) < c.z);
        assert(H.clear(c, p, p, p.r || 1.6), i + " " + k + " " + p.type);
      }
      assert(
        !H.clear(c, { x: c.rocks[0].x - 20, z: c.rocks[0].z }, { x: c.rocks[0].x + 20, z: c.rocks[0].z }),
      );
      const boat = { x: c.start[0], z: c.start[1] };
      assert(H.clear(c, boat, boat, 3.1));
    }
  // High velocity at the kiln. A near-normal hit must never tunnel to
  // the other side of a lock, nor trap the player when reversing.
  const g = earned(),
    r = N.create(g, 2, 1);
  N.order(r, "trim");
  for (let j = 0; j < 9 * 60; j++) {
    N.tick(r, { gas: 1 });
    assert(r.boat.z > r.map.gates[0].z + 2);
  }
  const z = r.boat.z;
  for (let j = 0; j < 3 * 60; j++) N.tick(r, { gas: -1 });
  assert(r.boat.z > z + 4);
  assert.equal(r.harm.chain > 0, true);
});
test("equal orders at 12, 24, 30, 60, 120 and 144 Hz produce the same physical crossing", () => {
  const g = earned();
  S.release(g);
  const samples = [];
  for (const fps of [12, 24, 30, 60, 120, 144]) {
    const r = N.create(g, 6, 1),
      events = [];
    for (let t = 0; t < 25 && !N.finished(r); t++) {
      if (!t) N.order(r, "trim");
      if (t % 4 === 1) N.order(r, "bell");
      const input = { gas: t < 7 ? 1 : 0, rudder: t > 8 && t < 12 ? 1 : 0, fire: true };
      for (let j = 0; j < fps; j++) {
        N.advance(r, 1 / fps, input);
        events.push(...N.drain(r).map((e) => [e.kind, e.t, e.n]));
      }
    }
    samples.push([r.ticks, r.boat, r.harm, r.shots, r.map.guns, r.rounds, r.deflected, events]);
  }
  assert(samples[0][5] > 6);
  assert(samples[0][7].some((e) => e[0] === "broadside"));
  for (const sample of samples.slice(1)) assert.deepEqual(sample, samples[0]);
});
test("a swarm of shots can be parried only once and the retaliating shot is real", () => {
  const g = earned();
  S.release(g);
  const r = N.create(g, 6, 1);
  let near;
  for (let j = 0; j < 60 * 25; j++) {
    N.tick(r, { gas: r.boat.z > 8 ? 1 : 0 });
    near = r.shots.find((s) => s.kind === "hostile" && H.distance(s, r.boat) < 8);
    if (near) break;
  }
  assert(near);
  const e = near.from;
  assert.equal(e.hp, e.max);
  assert(N.order(r, "bell") && !N.order(r, "bell"));
  const repelled = r.deflected;
  assert(near.removed && repelled >= 1);
  for (let j = 0; j < 60 * 2; j++) N.tick(r);
  assert(e.hp < e.max);
  assert(N.drain(r).some((v) => v.kind === "pierce" && v.extra.kind === "return"));
  assert(!N.order(r, "bell"));
  assert(r.deflected >= repelled);
  assert.equal(typeof G.exposed(e, r.boat), "boolean");
});

test("a pilot can abandon or lose a duel without farming its officers and then finish all three crossings", ()=>{
  const fresh=Campaign.run();
  assert.equal(fresh.beginBoarding(),false);
  let g=earned();
  const stake=s=>[s.kills,s.xp,s.stock,s.wins,s.pilot,s.bag];
  const saved=clone(stake(g.s));
  const tick=(count=117)=>{for(let n=0;n<count;n++)g.step(1/60)};
  for(const action of ["lose","leave","reload"]){
    assert(g.beginBoarding());
    assert(!g.town&&!g.beginBoarding()&&!S.release(g));
    tick(63);
    const b=g.boarding;
    g.finish(true);
    assert(!g.result);
    g.hit(b.gunner,b.gunner.max*5);
    assert(b.gunner.hp<=0);
    assert.equal(g.summary.kills,0);
    assert.equal(g.drops.length,0);
    if(action==="lose"){
      g.finish(false);
      assert.equal(g.result,"defeat");
      assert.equal(g.s.fights[0].mode,9);
      assert.equal(g.s.fights[0].kills,0);
    }
    if(action==="reload"){
      g.hit(b.captain,b.captain.max*5);
      tick(43);
      assert(b.retreat&&!b.finished&&!b.granted);
      g=Campaign.run(384,load(g.s));
    }else g.home();
    assert.deepEqual(stake(g.s),saved);
    assert(g.town&&g.s.pilot.moored&&!g.boarding);
    assert.deepEqual(load(g.s),g.s);
  }
  for(let rank=1;rank<=3;rank++){
    if(rank>1){
      const r=Sim.run(g,6,rank,"expert",{keys:true,step:16});
      assert(r.won);
      assert(S.dock(g,r).moored);
    }
    assert(g.beginBoarding());
    assert.equal(g.rank,rank);
    const b=g.boarding,m=g.s.pilot.moored,kills=g.s.kills;
    tick(63);
    if(rank===2)g.hit(b.gunner,b.gunner.max*5);
    g.hit(b.captain,b.captain.max*5);
    tick(45);
    assert(!b.granted&&b.retreat);
    assert.equal(g.s.kills,kills);
    tick();
    assert.equal(g.result,"victory");
    assert(b.granted&&b.cargo.first);
    assert.equal(g.s.kills,kills+(rank===2?2:1));
    assert.equal(g.summary.kills,g.s.kills-kills);
    assert.equal(g.s.pilot.moored,null);
    assert.equal(g.s.pilot.best[6][rank-1],m.ticks);
    assert.equal(g.s.pilot.wins[6][rank-1],1);
    assert.deepEqual(g.s.wins,saved[3]);
    const report=g.s.fights[0];
    assert.equal(report.mode,9);
    assert.equal(report.deck.length,8);
    assert.equal(report.kills,g.summary.kills);
    assert.equal(report.tier,rank);
    const before=clone(g.s);
    g.finish(true);
    g.reward(b.gunner);
    assert(!S.finish(g));
    assert.deepEqual(g.s,before);
    assert.deepEqual(load(g.s),before);
    g.home();
    assert(!g.beginBoarding());
  }
  for(const edit of [r=>r.deck[0]=-2,r=>r.tier=4,r=>r.mode=0,r=>r.zone=4,r=>delete r.deck,r=>r.deck[5]=1+r.deck[4]]){
    const tampered=clone(g.s);
    edit(tampered.fights[0]);
    assert.throws(()=>load(tampered));
  }
});
test("compass and north-up plotting table resolve identical chart points regardless of zoom or camera",()=>{
  const P=require("../../js/frost/rose");
  const g=earned();
  S.release(g);
  for(let i=0;i<7;i++){
    const r=N.create(g,i,1);
    for(const yaw of [0,1.4,-2.2,Math.PI])for(const wide of [true,false]){
      const p=P.projection(r,yaw,wide);
      for(const t of [r.boat,...r.map.marks,...r.map.guns,...r.map.flotsam]){
        const q=p.screen(t);
        if(Math.hypot(q.x,q.z)>142)continue;
        const result=p.chart(q.x,q.z);
        assert.ok(result&&H.distance(result,t)<1e-7);
      }
      assert.equal(p.chart(172,157),null);
      assert.equal(p.chart(NaN,NaN),null);
    }
  }
});

test("all 63 chart stars can be earned in one campaign using helm orders and real combat skills",()=>{
  // A deliberate re-run for the final timed stamp. The bottle seal
  // from the longer crossing must still be there after the sprint.
  const g=Campaign.run(43,load(earned().s));
  const q=g.s.pilot;
  const ship=g.s.saga.ship,level=g.s.level,gear=clone(g.s.equip);
  const medals=q.marks[3][2];
  assert.equal(medals&3,3);
  const timed=Sim.run(g,3,3,"expert",{keys:true,step:16,bottles:false});
  assert(timed.won&&timed.bottles<2);
  const paid=S.dock(g,timed);
  assert.equal(paid.medal,5);
  assert.equal(paid.plus,4&~medals);
  assert.equal(q.marks[3][2],7);
  assert.equal(S.tally(q),54);
  const bench=g.s.laps;
  for(let k=1;k<=3;k++){
    if(k>1){
      const r=Sim.run(g,6,k,"expert",{keys:true,step:16});
      assert(r.won&&S.dock(g,r).moored);
    }
    const t=q.moored.ticks;
    assert(g.beginBoarding());
    assert.equal(Campaign.duel(g,false),"victory");
    assert.equal(S.tally(q),54+3*k);
    assert.equal(q.best[6][k-1],t);
    assert.equal(g.boarding.cargo.plus,7);
    assert.equal(g.s.fights[0].mode,9);
    assert.equal(g.s.saga.ship,ship);
    assert.deepEqual(g.s.equip,gear);
    g.home();
    assert.deepEqual(load(g.s),g.s);
  }
  assert(g.s.level>=level&&g.s.laps>bench);
  assert(q.marks.every(row=>row.every(n=>n===7)));
});
