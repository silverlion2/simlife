"use strict";
// Replay actual keyboard commands, point orders and clocks, with no damage shortcuts
// or coordinates written directly to the hero or to a living enemy.
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/delve"),
  H = require("../../js/frost/hollows"),
  C = require("../../js/frost/catacomb"),
  K = require("../../js/frost/fencing");
const { distance: dist } = C;
const seedRand = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
function start(seed = 1, id = 0, s) {
  const g = new F.World(s || F.initial(100), () => {}, seedRand(seed));
  if (!s) {
    g.forge(0);
    g.claim();
    g.learn(0);
    g.learn(0);
  }
  A.refit(g, 0, id, 5);
  return g;
}
function leg(g, extras = false, trace = false) {
  const d = g.delve,
    h = g.h;
  let start = g.s.time,
    idx = 0,
    max = 0,
    n = 0,
    stalled = 0;
  const rooms = d.stations,
    order = [
      ...(extras ? ["offering", "font", "trade", "prison", "memoir", "sanctum", "watch", "vault"] : []),
      "sluice",
      "keep",
    ].flatMap((q) => rooms.filter((u) => u.kind === q));
  const track = {};
  function tick() {
    g.step(0.025);
    g.advance((start += 25));
    if (!C.inside(d.map, h.x, h.z)) throw Error("hero off map");
    if (g.enemies.some((e) => !C.inside(d.map, e.x, e.z))) throw Error("enemy off map");
    max = Math.max(max, g.enemies.filter((e) => e.awake).length);
    n++;
  }
  const message = [];
  let before = 0;
  for (; idx < order.length && !g.result; idx++) {
    const u = order[idx];
    let k = 0;
    before = g.time;
    for (; k < 7000 && !g.result && !u.done; k++) {
      const enemies = g.enemies,
        foe = g.nearest(g.h, 11.709);
      const target = u.kind === "sanctum" && !u.pack.some((e) => e.hp > 0) ? u.glyphs[d.code[d.codeAt]] : u;
      if (h.hp < 0.61 * g.attributes.hp && h.pots) g.use(5);
      if (foe && dist(foe, h) < 10.71) {
        const r = dist(h, foe);
        const order = foe.order;
        if (order && order.t < 0.139 && order.marks.some((m) => H.covers(m, h))) {
          if ([0, 1, 3, 9].includes(order.id) && r < 3.76) K.guard(g);
          else if (r < 6.6 && foe.kind === 2) g.use(4);
        }
        if (!g.art.held && g.lock !== foe) g.click(foe);
        if (r < 5.03) g.use(1);
        g.use(3);
        g.use(2, foe);
        if (!g.art.held && g.art.valor >= 76 && r < 3) K.wind(g);
        if (r <= 4 || K.weapon(g.s) === 3 || K.weapon(g.s) === 4) g.use(0);
      } else {
        const q = D.near(g);
        if (q && q.id === u.id && !q.blocked && (q.kind !== "sanctum" || q.choice === target.id)) {
          D.choose(g, q.id, q.kind === "offering" ? u.choices[0] : q.kind === "trade" ? 0 : q.choice);
        }
        if (!u.done && (!g.target || g.lock) && dist(target, g.h) > 0.37) {
          if (!D.travel(g, target, u.id)) throw Error("No route " + u.id + " " + g.time);
        }
      }
      tick();
      if (n % 40 === 0)
        track[u.id] = [u.kind, h.x.toFixed(2), h.z.toFixed(2), u.pack.map((e) => e.hp).join("-"), g.h.hp];
    }
    message.push(
      [
        u.id,
        u.kind,
        g.result || u.done,
        h.hp,
        h.pots,
        Math.round(g.time - before),
        g.summary.kills,
        d.cargo,
      ].join("/"),
    );
    if (k === 7000) {
      stalled = u.id + 1;
      break;
    }
    if (!g.result) tick();
  }
  if (stalled || trace)
    console.log(
      stalled ? "STALLED" : "TRACE",
      d.seed,
      message.join(" "),
      stalled
        ? JSON.stringify([
            track[stalled - 1],
            g.target && [g.target.x, g.target.z],
            d.path.length,
            g.h.x,
            g.h.z,
          ])
        : "",
    );
  return {
    seed: d.seed,
    win: g.result === "victory",
    floor: g.zone,
    kills: g.summary.kills,
    stalled,
    seconds: Math.round(g.time),
    max,
    level: g.s.level,
    hp: h.hp,
    damage: g.tally.taken,
    wax: d.banked,
    gear: g.summary.gear,
    parry: g.art.parried,
  };
}
module.exports = { start, leg };
