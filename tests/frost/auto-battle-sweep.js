"use strict";
// Drive ordinary player actions with the actual world, including collision,
// wearables, travelling supplies, loot and the concurrent expedition clock.
// Run the same encounter with a fixed seed to reproduce a bad approach.
const assert = require("node:assert/strict");
const { run, voyage } = require("./homecoming");
const Auto = require("../../js/frost/auto-battle");
const Arms = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const F = require("../../js/frost/model");

function play(
  save,
  zone,
  weapon,
  seed,
  { hz = 40, light = zone < 3, rank = 1, limit = 110, options = {}, trace = null } = {}
) {
  let rejected = 0;
  const g = run(seed, structuredClone(save), (event, message) => {
    if (event === "text" && /魔力不足|药剂已用尽|生命已满|生命与护盾已满|战意不足|落点被/.test(message))
      rejected++;
  });
  Arms.refit(g, 0, weapon, 1);
  assert.equal(D.weapon(g.s), weapon);
  assert(g.enter(zone, rank, -1, light));
  assert(Auto.start(g, options));
  const a = Auto.current(g);
  const dt = 1 / hz;
  let stationary = 0,
    stuck = 0,
    last;
  for (let i = 0; !g.result && i < limit * hz; i++) {
    Auto.step(g);
    if (trace && i % Math.ceil(hz / 5) === 0) trace(g, a, i);
    g.step(dt);
    g.advance(g.s.time + dt * 1000);
    const mark = [
      g.wave,
      g.summary.kills,
      g.kindling?.count,
      g.enemies.reduce((sum, e) => sum + Math.ceil(e.hp), 0),
    ].join(",");
    if (mark === last) {
      stationary += dt;
      stuck = Math.max(stuck, stationary);
    } else stationary = 0;
    last = mark;
  }
  const end = g.result;
  if (end) {
    assert(!Auto.current(g));
    const r = g.s.fights[0];
    assert.equal(r.orders.ms[a.options.mode], r.ms);
    assert.equal(r.orders.taken, 0);
    for (const key of ["raised", "dodged", "potions", "signals"]) assert.equal(r.orders[key], a[key]);
  }
  return {
    zone,
    rank,
    level: save.level,
    weapon,
    seed,
    hz,
    end,
    wave: g.wave,
    hp: Math.round(g.h.hp),
    time: +g.time.toFixed(2),
    lights: g.kindling?.count,
    retries: g.kindling?.retry,
    heals: a.potions,
    guards: a.raised,
    dodge: a.dodged,
    stuck: +stuck.toFixed(2),
    rejected,
    mode: a.options.mode,
    label: a.label,
  };
}
function campaign() {
  const g = voyage(3, undefined, undefined, true, true);
  assert(g.town);
  g.s.saga.aid = false;
  return g.s;
}
// A defeat is a valid outcome. A stalled run, a missed objective or a
// rejected skill is a regression. Include a baseline a fresh hero can win.
function sweep(n = 4, report = console.log, matrix = false) {
  assert(Number.isInteger(n) && n > 0);
  const trained = campaign(),
    start = F.initial(0);
  const all = [];
  for (const mode of matrix ? [0, 1, 2, 3] : [0]) {
    for (const [save, zones] of [
      [start, [0]],
      [trained, [0, 1, 2, 3, 4]],
    ]) {
      for (const rank of matrix && save !== start ? [1, 2] : [1]) {
        for (const zone of zones) {
          const batch = [];
          for (let weapon = 0; weapon < 7; weapon++) {
            for (const hz of matrix ? [24, 40, 60, 90, 144] : [40]) {
              for (let seed = 1; seed <= n; seed++) {
                const row = play(save, zone, weapon, seed, { hz, rank, options: { mode }, limit: 160 });
                all.push(row);
                batch.push(row);
                if (row.end !== "victory" || row.lights < 2 || row.stuck > 7 || row.rejected) report(row);
              }
            }
          }
          report({
            stage: F.zones[zone].name,
            level: save.level,
            rank,
            tactic: Auto.modes[mode].name,
            n: batch.length,
            wins: batch.filter((b) => b.end === "victory").length,
            lit: batch.filter((b) => b.lights === 2).length,
            longest: Math.max(...batch.map((b) => b.time)),
            idle: Math.max(...batch.map((b) => b.stuck)),
            guards: batch.reduce((n, b) => n + b.guards, 0),
            dodges: batch.reduce((n, b) => n + b.dodge, 0),
          });
        }
      }
    }
  }
  return all;
}
if (require.main === module) {
  const matrix = process.argv.includes("--matrix");
  const all = sweep(matrix ? 3 : 4, (row) => console.log(JSON.stringify(row)), matrix);
  const summary = {
    n: all.length,
    wins: all.filter((r) => r.end === "victory").length,
    timeout: all.filter((r) => !r.end).length,
    lit: all.filter((r) => r.lights === 2).length,
    miss: all.filter((r) => r.lights < 2).length,
    idle: Math.max(...all.map((r) => r.stuck)),
    rejected: all.filter((r) => r.rejected).length,
  };
  console.log(JSON.stringify(summary));
  assert.equal(summary.timeout, 0);
  assert.equal(summary.miss, 0);
  assert.equal(summary.rejected, 0);
  assert(summary.idle < 7);
  assert(all.filter((r) => r.level === 1 && r.mode === 0).every((r) => r.end === "victory"));
}
module.exports = { sweep, play, campaign };
