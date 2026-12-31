"use strict";
// A trial uses detached copies of the town at the instant it opened.
// The four orders share each opening seed. Their different actions can
// change the order of later rolls. No live RNG or real receipts are read.
const FrostRehearsal = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const A = typeof module !== "undefined" ? require("./auto-battle") : FrostAutoBattle;
  const S = typeof module !== "undefined" ? require("./sorties") : FrostSorties;
  const seeds = Object.freeze([0x5374acdd, 0x63eba155, 0x74abc365, 0x89d34a67, 0x23b1b329]);
  const count = seeds.length;
  const goals = ["速通", "保命", "节药"];
  const hz = 40;
  const steps = hz * 150;
  function* fight(s, zone, rank, seek, options, seed) {
    // The live world owns every service except its own input and dice.
    let r = seed;
    const g = new F.World(
      structuredClone(s),
      () => {},
      () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296
    );
    if (!g.enter(zone, rank, -1, seek) || !A.start(g, options)) throw Error("试战未开始");
    const pilot = A.current(g);
    let low = 1;
    for (let n = 1; n <= steps; ++n) {
      A.step(g);
      g.step(1 / hz);
      g.advance(g.s.time + 1000 / hz);
      low = Math.min(low, Math.max(0, g.h.hp) / g.attributes.hp);
      if (g.result || n === steps) {
        const win = g.result === "victory";
        return {
          win,
          ms: win ? g.s.fights[0].ms : 0,
          lights: win ? g.kindling?.count || 0 : 0,
          life: Math.floor(low * 1000),
          bottles: pilot.potions,
          expired: !g.result,
        };
      }
      // One interrupted long trial cannot hold up Escape on a slower PC.
      if (n % 24 === 0) yield;
    }
  }
  function summarize(mode, samples) {
    const wins = samples.filter((s) => s.win),
      interval = wins.map((s) => s.ms).sort((a, b) => a - b);
    const n = interval.length;
    return {
      mode,
      wins: n,
      lit: wins.filter((s) => s.lights === 2).length,
      life: Math.min(...samples.map((s) => s.life)),
      bottles: samples.reduce((sum, s) => sum + s.bottles, 0),
      ms: n ? Math.round((interval[(n - 1) >> 1] + interval[n >> 1]) / 2) : 0,
      fast: interval[0] || 0,
      slow: interval.at(-1) || 0,
      samples,
    };
  }
  // Compare victories first. A requested double lamp is a second goal.
  // Never let an immediate defeat outrank a slower successful fight.
  function compare(goal, x, y, light) {
    const pass = y.wins - x.wins || (light ? y.lit - x.lit : 0);
    if (pass) return pass;
    const life = y.life - x.life,
      bottles = x.bottles - y.bottles,
      speed = x.ms - y.ms;
    const rank =
      goal === 1
        ? life || bottles || speed
        : goal === 2
          ? bottles || x.slow - y.slow || speed || life
          : speed || life || bottles;
    return rank || x.mode - y.mode;
  }
  function pick(rows, goal, light = true) {
    if (!Number.isInteger(goal) || !goals[goal] || rows.length !== A.modes.length) return -1;
    const best = rows.slice().sort((x, y) => compare(goal, x, y, light))[0];
    return best.wins ? best.mode : -1;
  }
  const signature = (g) =>
    JSON.stringify([
      g.s.level,
      g.s.equip,
      g.attributes,
      g.s.talents,
      g.s.sigil,
      g.s.arsenal,
      g.s.discipline,
    ]);
  const papers = new WeakMap();
  function start(g, o, input) {
    if (!S.validOffer(g, o)) return null;
    const config = A.settings(input),
      base = structuredClone(g.s);
    const samples = A.modes.map(() => []);
    const state = {
      done: 0,
      total: count * samples.length,
      rows: null,
      failed: false,
      goal: 0,
      choice: -1,
      light: o.kindling && config.light,
      paused: !!base.paused,
    };
    function* series() {
      // 2D deliveries can light a lamp, reload a ship or grant a ward.
      // Sample five positions along the same expedition, so hovering
      // over the gate for another second cannot decide the comparison.
      for (const [i, seed] of seeds.entries()) {
        if (!base.paused) base.tick = i / count;
        for (const [mode, bouts] of samples.entries()) {
          bouts.push(yield* fight(base, o.zone, o.rank, o.kindling, { ...config, mode }, seed));
          state.done++;
          yield;
        }
      }
      state.rows = samples.map((list, i) => summarize(i, list));
      state.choice = pick(state.rows, state.goal, state.light);
    }
    papers.set(state, { o, signature: signature(g), config: JSON.stringify(config), job: series() });
    return state;
  }
  function valid(g, o, input, state) {
    const p = papers.get(state);
    return (
      !!p &&
      p.o === o &&
      S.validOffer(g, o) &&
      p.signature === signature(g) &&
      p.config === JSON.stringify(A.settings(input))
    );
  }
  function step(state, until) {
    const p = papers.get(state);
    if (!p || state.failed || state.rows) return false;
    try {
      do {
        if (p.job.next().done) {
          p.job = null;
          return true;
        }
      } while (performance.now() < until);
    } catch {
      p.job = null;
      state.failed = true;
      return true;
    }
    return false;
  }
  function cancel(state) {
    return papers.delete(state);
  }
  function select(state, goal) {
    if (!state?.rows || state.failed || !Number.isInteger(goal) || !goals[goal]) return false;
    state.goal = goal;
    state.choice = pick(state.rows, goal, state.light);
    return true;
  }
  return { start, valid, step, cancel, pick, select, seeds, goals, count, summarize, hz, steps };
})();
if (typeof module !== "undefined") module.exports = FrostRehearsal;
