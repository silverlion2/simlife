"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const G = require("../../js/frost/tactics");
const Chart = require("../../js/frost/tactics-chart");
const R = require("../../js/frost/roadborn");
const K = require("../../js/frost/regalia");
const M = require("../../js/frost/marionette");
const B = require("../../js/frost/boarding");
const S = require("../../js/frost/boarding-steel");
const I = require("../../js/frost/impact");
const A = require("../../js/frost/arsenal");
const T = require("../../js/frost/threat");
const N = require("../../js/frost/nightfall");
const C = require("../../js/frost/canto");
const P = require("../../js/frost/physics");
const state = () => ({ ...G.state(), role: 0, zone: 0, elite: 1, dents: 0, port: 0 });
function lesson(page, i, rank = 1) {
  const s = state();
  assert.ok(G.open(s, page, i, rank));
  const l = G.lesson(s);
  assert.equal(l.slot, i);
  assert.equal(l.page, page);
  return l;
}
test("Y follows the locked officer, watch chapter, living keeper and previous sea charts", () => {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.51,
  );
  const s = state();
  g.rank = 2;
  g.zone = 2;
  const b = B.begin(g),
    combat = JSON.stringify(g.s),
    cast = B.read(b.captain);
  g.lock = b.gunner;
  G.focus(g, s);
  assert.equal(G.profile(s).name, b.gunner.name);
  g.lock = null;
  g.sight = b.captain;
  G.focus(g, s);
  assert.equal(G.profile(s).name, b.captain.name);
  const study = G.lesson(s);
  assert.notEqual(study.moves[0].g, g);
  for (const c of study.moves) G.seek(c, c.tell + 0.01, 3);
  assert.equal(JSON.stringify(g.s), combat);
  assert.equal(cast.phase, "watch");
  assert.equal(cast.clock, 0);
  assert.equal(b.captain.dents, 0);
  g.sight = null;
  g.boarding = null;
  g.enemies = [];
  for (let i = 0; i < 3; i++) {
    g.zone = N.zone;
    g.vigil = { chapter: i };
    G.focus(g, s);
    assert.equal(G.profile(s).name, N.nights[i].boss);
    g.vigil = null;
    g.zone = i;
    g.caravan = {};
    G.focus(g, s);
    assert.equal(G.profile(s).name, R.names[i]);
    g.lock = { kind: 1 };
    G.focus(g, s);
    assert.equal(s.page, "");
    assert.equal(s.role, 1);
    g.caravan = null;
    const c = lesson("crown", i).moves[0];
    g.lock = c.e;
    G.focus(g, s);
    assert.equal(s.page, "crown");
    assert.equal(s.slot, i);
    g.lock = null;
  }
  g.finale = {};
  g.zone = C.zone;
  G.focus(g, s);
  assert.equal(s.page, "");
  assert.equal(s.zone, C.zone);
  assert.equal(s.role, 2);
  for (const zone of [0, 2, 6, 8, 7, 5, 8, 0, 1, 4, 3, 8, 7]) {
    assert.ok(G.region(s, zone));
    assert.equal(s.page, zone === N.zone ? "night" : "");
    if (zone === 6) assert.equal(s.role, 4);
  }
  assert.equal(G.region(s, -1), false);
  assert.equal(G.open(s, "sea", 2), false);
  assert.equal(G.open(s, "toString", 0), false);
  assert.equal(G.open(s, "sea", NaN), false);
});
function snap(c, t) {
  const q = G.seek(c, t, 2);
  const { e, s, a } = c;
  return [
    q,
    e.x,
    e.z,
    e.angle,
    e.dents,
    e.walk,
    e.wind?.t,
    e.swing,
    s?.clock,
    s?.phase,
    s?.age,
    s?.rest,
    s?.at,
    s?.stumble,
    a?.prep,
    a?.at,
    a?.locked,
    c.gun?.heat,
    c.gun?.smoke,
  ];
}
test("All 25 lessons seek backwards on independent clocks, without save edits or reward rolls", () => {
  let count = 0;
  for (const page of G.branches)
    for (const i of G.pages[page].keys()) {
      const l = lesson(page, i);
      const study = lesson(page, i);
      assert.notEqual(l.moves[0].e, study.moves[0].e);
      for (const c of l.moves) {
        const old = JSON.stringify(c.g.s);
        const ttl = c.e.hp,
          n = I.limit(c.e);
        const weak = A.resistance(l.zone, c.e, 0);
        assert.ok(n > 0 && c.tell > 0 && c.span > 0 && c.rest > 0);
        for (let phase = 0; phase < 3; phase++) {
          const t = G.mark(c, phase);
          assert.equal(G.timeline(c, t).phase, phase);
          const frame = snap(c, t);
          G.seek(c, c.duration, 3);
          assert.equal(A.resistance(l.zone, c.e, 0), weak - 9);
          G.seek(c, -1);
          assert.equal(c.e.dents, 0);
          assert.deepEqual(snap(c, t), frame);
        }
        assert.equal(G.timeline(c, c.duration + 99).t, c.duration);
        assert.equal(G.timeline(c, -19).t, 0);
        assert.equal(JSON.stringify(c.g.s), old);
        assert.equal(c.e.hp, ttl);
        assert.equal(I.limit(c.e), n);
        assert.equal(study.moves[0].e.dents || 0, 0);
        G.seek(c, 0);
        count++;
      }
    }
  assert.equal(count, 25);
});
test("The cyan routes clear the sampled blades with room for a knight, except the marked lure", () => {
  const distance = (p, l) => {
    const x = l.xx - l.x,
      z = l.zz - l.z,
      a = x * x + z * z;
    const d = a ? Math.max(0, Math.min(1, ((p.x - l.x) * x + (p.z - l.z) * z) / a)) : 0;
    return Math.hypot(p.x - l.x - d * x, p.z - l.z - d * z) - l.r;
  };
  for (const page of G.branches)
    for (const i of G.pages[page].keys()) {
      for (const c of lesson(page, i).moves) {
        const ch = Chart.plan(c);
        assert.ok(ch.tracks.length && ch.left < ch.right && ch.top < ch.bottom);
        if (ch.lure) {
          assert.equal(c.name, M.moves[1].name);
          assert.equal(ch.target, c.a.anvil);
          continue;
        }
        for (const t of ch.tracks) {
          for (const l of t.edges) assert.ok(distance(ch.target, l) > P.knightRadius, c.name);
        }
      }
    }
});
test("Projection, moving body and contact clocks use live paths on every difficulty", () => {
  for (let rank = 1; rank <= 3; rank++)
    for (const page of G.branches)
      for (const i of G.pages[page].keys()) {
        const { moves } = lesson(page, i, rank);
        for (const c of moves) {
          const { e, s, id, a, g } = c;
          const plan = Chart.plan(c);
          const q = G.seek(c, c.tell + c.span * 0.579);
          if (id === "road") {
            assert.equal(s, R.read(e));
            assert.equal(s.action, a);
            assert.equal(a.prep, 1);
            const pos = R.body(a, q.at);
            assert.deepEqual([e.x, e.z, e.angle], [pos.x, pos.z, pos.angle]);
            assert.deepEqual(plan.tracks[0].edge(q.at), R.segment(a.tracks[0], q.at));
          } else if (id === "loom") {
            assert.equal(s, M.read(e));
            assert.equal(s.action, a);
            if (a.tracks.length) assert.deepEqual(plan.tracks[0].edge(q.at), M.segment(a, a.tracks[0]));
          } else if (id === "steel") {
            const t = T.blade(e.wind),
              l = plan.tracks[0].edge(q.at);
            assert.ok(Math.hypot(t.x * t.l - l.xx, t.z * t.l - l.zz) < 1e-8);
          } else if (id === "regalia") {
            assert.equal(s, K.read(e));
            assert.equal(s.phase, "move");
            assert.equal(s.at, q.at);
            if (i === 0) {
              const p = K.wheel(s),
                line = plan.tracks[0].edge(q.at);
              assert.equal(p.z, line.zz);
            }
          } else if (id === "toll") {
            assert.equal(c.impacts.length, 2);
            assert.equal(c.impacts[0], g.danger[0].max);
            assert.equal(g.danger[0].t, 0);
            assert.ok(g.danger[1].t > 0);
          } else if (id === "echo") {
            assert.equal(c.other.mimic, true);
          } else {
            assert.equal(s, B.read(e));
            assert.equal(s.a, a);
            assert.equal(g.rank, rank);
            assert.equal(a.tell, B.moves[id].tell * [1, 0.939, 0.878][rank - 1]);
            if (id === "load") {
              assert.equal(S.stop(c.ball).age, c.span);
              assert.ok(c.gun.smoke > 0);
            } else {
              assert.deepEqual(plan.tracks[0].edge(q.at), S.piston(a, a.at));
              if (id === "sweep") assert.equal(a.until, 1);
              if (id === "hook") {
                assert.equal(a.stop.id, 0);
                G.seek(c, c.duration - 0.17);
                assert.equal(s.reason, "foul");
                assert.equal(s.phase, "open");
              }
              if (id === "winch") assert.equal(a.pivot, 0);
            }
          }
        }
      }
});
test("Counter prompts open and close on the actual exposure or lock frame", () => {
  for (const page of G.branches)
    for (const i of G.pages[page].keys()) {
      for (const c of lesson(page, i).moves) {
        for (let k = 0; k <= 90; k++) {
          const time = (k * c.duration) / 90;
          const cue = G.cue(c, G.timeline(c, time));
          assert.ok(cue.length >= 2, c.name);
          G.seek(c, time);
          if (c.id === "regalia" && i === 1) assert.equal(cue === "亮阀暴露", K.valveOpen(c.s));
          if (c.id === "loom") assert.equal(cue === "亮轴暴露", M.exposed(c.s));
          if (c.id === "road") assert.equal(cue === "背炉暴露", R.vent(c.s));
          if (c.id === "hook" || c.id === "load")
            assert.equal(cue === "锁定", c.s.phase === "wind" && c.a.locked);
        }
      }
    }
});

const Probe = require("../../js/frost/tactics-probe");

test("A stationary knight touches the locked path at the indicated instant on all 75 tier and move combinations", () => {
  function distance(p, l) {
    const x = l.xx - l.x,
      z = l.zz - l.z,
      den = x * x + z * z;
    const d = den ? Math.max(0, Math.min(1, ((p.x - l.x) * x + (p.z - l.z) * z) / den)) : 0;
    return Math.hypot(p.x - l.x - x * d, p.z - l.z - z * d) - l.r - P.knightRadius;
  }
  // Independent signed distances at the contact clock. A low bolt and a
  // descending cannonball have different vertical rules; a timed ground
  // eruption has a discrete clock rather than an entering edge.
  function gap(c, p, t) {
    const phase = Math.max(0, Math.min(1, (t - c.tell) / c.span));
    if (c.id === "toll" || (c.id === "loom" && c.a.falls.length)) {
      const drops = c.id === "toll" ? c.g.danger : c.a.falls;
      return Math.min(
        ...drops.map((f, i) => {
          const at = c.id === "toll" ? c.impacts[i] : f.land;
          return t < at - 1e-9 ? Infinity : S.distance(p, f) - f.r - (c.id === "toll" ? 0 : P.knightRadius);
        }),
      );
    }
    if (c.id === "regalia" && c.s.zone === 2)
      return Math.abs(S.distance(p, c.s.start) - K.radius(c.s, phase)) - K.frost;
    if (c.id === "steel") {
      const pose = T.blade(c.w, phase);
      return T.distance(c.w, pose, p.x - c.origin.x, p.z - c.origin.z);
    }
    if (c.id === "load") {
      const shot = S.at(c.ball, t - c.tell);
      const r = P.knightRadius,
        top = P.profile(c.g, c.g.h)[3] + 0.296;
      return Math.hypot(S.distance(p, shot), Math.max(r - shot.y, shot.y - (top - r), 0)) - r - c.ball.r;
    }
    return Math.min(
      ...Chart.plan(c).tracks.map((l) =>
        phase < l.first - 1e-10 || phase > l.last + 1e-10 ? Infinity : distance(p, l.edge(phase)),
      ),
    );
  }
  let checked = 0;
  for (let k = 1; k <= 3; k++)
    for (const page of G.branches)
      for (const i of G.pages[page].keys()) {
        for (const c of lesson(page, i, k).moves) {
          const p = c.g.h,
            trace = Probe.test(c, p),
            id = [page, k, c.name].join("/");
          assert.equal(trace.kind, "impact", id);
          assert.ok(trace.time >= c.tell - 1e-7 && trace.time <= c.tell + c.span + 1e-7, id);
          const error = gap(c, p, trace.time);
          assert.ok(error < 0.00064, id + " missed by " + error);
          if (trace.time > c.tell + 0.002)
            assert.ok(gap(c, p, trace.time - 0.002) > 0, id + " before contact");
          const d = Chart.plan(c),
            suggest = Probe.test(c, d.target);
          if (d.lure) assert.ok(suggest.lure, id);
          else if (c.id === "regalia" && c.s.zone === 2) assert.equal(suggest.kind, "counter", id);
          else assert.equal(suggest.kind, "clear", id);
          assert.equal(Probe.test(c, c.origin).kind, "blocked", id);
          checked++;
        }
      }
  assert.equal(checked, 75);
});
test("Test marks survive reverse scrubbing without latching weapons or mutating rewards", () => {
  for (const page of G.branches)
    for (const i of G.pages[page].keys()) {
      for (const c of lesson(page, i, 3).moves) {
        const d = Chart.plan(c),
          f = Chart.frame(c, 252, 164),
          points = [d.target, c.g.h, c.origin];
        for (let x = 0; x <= 5; x++)
          for (let y = 0; y <= 4; y++) points.push(f.point(20 + x * 42, 15 + y * 33));
        const snapshot = JSON.stringify(c.g.s),
          checks = points.map((p) => Probe.test(c, p));
        for (const n of [1, 0.372, 0.637, 0.241, 0]) {
          G.seek(c, n * c.duration);
          const before = JSON.stringify([
            c.e.hp,
            c.g.h.hp,
            c.g.tally,
            c.gun?.heat,
            c.ball?.elapsed,
            c.s?.phase,
            c.a?.at,
          ]);
          for (let j = 0; j < points.length; j++) {
            const p = points[j];
            const physical = f.point(p.x * f.unit + f.x, p.z * f.unit + f.y);
            assert.ok(S.distance(p, physical) < 1e-9);
            assert.deepEqual(Probe.test(c, p), checks[j], c.name + " after " + n);
          }
          assert.equal(
            JSON.stringify([c.e.hp, c.g.h.hp, c.g.tally, c.gun?.heat, c.ball?.elapsed, c.s?.phase, c.a?.at]),
            before,
          );
          assert.equal(snapshot, JSON.stringify(c.g.s));
        }
        assert.equal(Probe.test(c, { x: NaN, z: 1 }), null);
      }
    }
});
