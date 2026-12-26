"use strict";
// Exercise ordinary helm orders. The pilot knows the next bearing and
// the positions of objects on the visible chart, never the next impact.
const assert = require("node:assert/strict");
const Way = require("../../js/frost/seaway");
const Nav = require("../../js/frost/helm");
const H = require("../../js/frost/leadline");
const F = require("../../js/frost/model");
const Game = require("./homecoming");
const { distance, bearing, turn } = H;
function supplies(r, m) {
  const f = r.map.flotsam.find((p) => p.type === "bottle" && !p.taken);
  if (!f) return null;
  if (r.chapter === 6) return m.type === "fight" ? f : null;
  if (r.chapter === 0 && m.i === 0) return null;
  if (r.chapter === 2 && r.map.gates.some((e) => !e.open && f.z < e.z)) return null;
  if (m.type === "escort" && distance(r.boat, r.escort) > 20) return null;
  if (m.z > f.z + 10) return null;
  return f;
}
function run(g, i, k = 1, mode = "casual", options = {}) {
  const r = Nav.create(g, i, k),
    trace = options.trace;
  assert.ok(r, Way.need(g.s, i, k));
  const step = options.step || 18,
    smart = mode === "expert",
    grab = options.bottles ?? smart;
  let input = {},
    dest = null;
  for (let n = 0; n < 60 * (options.limit || 135) && !Nav.finished(r); n++) {
    if (n % step === 0) {
      const m = Nav.goal(r),
        b = r.boat,
        go = grab && supplies(r, m);
      const need = m.type === "ice" || m.type === "horn";
      const escort = m.type === "escort";
      const close = m.distance;
      const aim = go || m;
      const danger = r.shots.some(
        (s) => s.kind === "hostile" && distance(s, b) <= r.pulse * 0.81 && distance(s.end, b) < 12,
      );
      const ice = r.map.crossings.some((e) => !e.gone && distance(e, b) < r.pulse);
      let drift = aim;
      if (escort && !go) {
        const e = r.escort;
        drift = { x: e.x + 8 * Math.sign(e.x + 0.01), z: e.z - 4 };
      }
      const combat = m.type === "fight" || m.type === "lock";
      if (!go && combat && close < 25 && H.clear(r.map, b, m)) {
        if (smart) {
          const a = bearing(m, b) + 0.83;
          drift = { x: m.x + 19 * Math.sin(a), z: m.z - 19 * Math.cos(a) };
        } else drift = null;
      }
      const braking = drift === null || (!go && need && close < 10);
      const angle = drift ? turn(bearing(b, drift) - b.angle) : 0;
      if (braking) {
        if (dest) Nav.order(r, "anchor");
        dest = null;
      } else if (options.keys) {
        dest = drift;
      } else {
        dest = drift;
        Nav.order(r, "point", dest);
      }
      input = { fire: mode !== "sail", brake: braking };
      if (options.keys && !braking) {
        input.rudder = Math.abs(angle - b.turning * 0.22) < 0.17 ? 0 : Math.sign(angle - b.turning * 0.22);
        input.gas = Math.abs(angle) < 1.27 ? 1 : 0;
        input.brake = Math.abs(angle) > 1.69;
      }
      if (need && close < r.pulse - 0.1 && H.clear(r.map, b, m)) Nav.order(r, "bell");
      else if (
        smart &&
        (!need || close > 34) &&
        (danger || ice || (escort && r.escort.hp < r.escort.max - 8))
      )
        Nav.order(r, "bell");
      if (smart && r.crew.route !== 0 && !r.signal && r.ticks > 300 && (combat || escort || i > 2))
        Nav.order(r, "call");
      if (smart && r.crew.route === 0 && go && distance(b, go) < 16) Nav.order(r, "call");
      if (
        smart &&
        !r.windup &&
        !escort &&
        !braking &&
        Math.abs(angle) < 0.33 &&
        distance(b, dest) > 28 &&
        H.clear(r.map, b, dest, 2.93)
      )
        Nav.order(r, "trim");
      if (trace && n % (step * 12) === 0)
        console.log(
          n / 60,
          r.index,
          m.type,
          [b.x, b.z, b.angle, b.hp, close, dest?.x, dest?.z, r.escort?.hp]
            .map((v) => v?.toFixed(1))
            .join(" "),
        );
    }
    Nav.tick(r, input);
    if (options.history) options.history(r, Nav.drain(r));
  }
  return r;
}
const stats = (r) => [
  r.chapter,
  r.rank,
  r.failed || (!r.won ? "limit " + r.index : "won"),
  +(r.ticks / 60).toFixed(1),
  r.boat.hp,
  r.bottles,
  r.rounds,
  r.deflected,
  r.escort?.hp,
  r.harm,
];
function career(options = {}, mode = "expert") {
  const g = Game.voyage(3, undefined, undefined, false, true);
  const logs = [];
  for (let i = 0; i <= 6; i++) {
    for (let k = 1; k <= 3; k++) {
      const r = run(g, i, k, mode, options);
      logs.push(stats(r));
      if (!r.won) break;
      const deposit = Way.dock(g, r);
      assert.ok(deposit);
      F.load(JSON.stringify(g.s), g.s.time);
      if (i === 6) break; // A new contract requires beating the captain in person.
    }
    if (!Way.can(g.s, i + 1)) break;
  }
  return { g, logs };
}
if (require.main === module) {
  const opts = { keys: process.argv.includes("--keys"), trace: process.argv.includes("--trace") };
  console.log(career(opts, process.argv[2] || "expert").logs);
}
module.exports = { run, career, stats };
