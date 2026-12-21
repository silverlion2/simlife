"use strict";
// An isolated mid-campaign profile earned with the public game rules.
// Fixed seed and elapsed time keep the city, knight and party reproducible.
const assert = require("node:assert/strict");
const { World, initial, load, power } = require("../../js/frost/model");
function progress() {
  let seed = 3,
    time = 0;
  const g = new World(
      initial(0),
      () => {},
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    ),
    s = g.s;
  g.forge(0);
  g.claim();
  g.learn(0);
  g.learn(0);
  for (const zone of [0, 1, 2, 2, 2, 1]) {
    assert.ok(g.enter(zone));
    for (let i = 0; i < 2400 && !g.result; i++) {
      if (g.hero.hp < g.attributes.hp * 0.5 && g.hero.pots) g.use(5);
      if (g.nearest(g.hero, 4)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
      g.step(0.025);
      time += 25;
      g.advance(time);
    }
    assert.equal(g.result, "victory");
    g.home();
    for (let i = s.bag.length - 1; i >= 0; i--) {
      const item = s.bag[i];
      if (power(item) > power(s.equip[item.slot])) g.equip(i);
    }
    while (s.points && s.talents[0] < 8) g.learn(0);
  }
  g.advance(time + 2900000);
  for (let i = 0; i < 3; i++) assert(g.upgrade(s.buildings[0]));
  for (const [site, type, style, skin, turn] of [
    [7, 2, 0, 2, 0],
    [8, 2, 1, 0, 0],
    [11, 2, 0, 3, 1],
    [12, 2, 0, 1, 0],
    [16, 2, 2, 2, 0],
    [1, 3, 1, 0, 1],
    [2, 4, 1, 3, 0],
    [5, 5, 2, 2, 0],
    [6, 7, 1, 0, 0],
    [9, 6, 0, 1, 1],
    [10, 3, 1, 2, 0],
    [13, 4, 0, 1, 0],
    [14, 2, 1, 2, 0],
    [15, 5, 2, 1, 0],
    [18, 6, 0, 3, 0],
  ])
    assert(
      g.build(site, { type, style, skin, turn, ornament: 1 + ((site + type) % 3) }),
      [site, type, style, skin, turn].join(" "),
    );
  for (const b of s.buildings.slice(1, 8)) g.upgrade(b);
  for (let i = 0; i < 4; i++) g.recruit();
  while (g.task[3]) g.claim();
  for (let i = 0; i < 3; i++) g.forge(0);
  s.mini = true;
  // Discover the strait and build its lighthouse using normal expedition income.
  assert(g.setRoute(3));
  g.advance(time + 2980000);
  assert(g.improveTide("tower"));
  s.time = time + 2980000;
  assert.deepEqual(s, load(JSON.stringify(s), s.time));

  return s;
}
module.exports = progress;

// Reach the last two lighthouse forms with actual victories. Useful for
// photo regression and inspecting a tower that cannot be built at day one.
module.exports.seasoned = function seasoned(level = 3) {
  assert([1, 2, 3].includes(level));
  const s = progress();
  let seed = 456,
    time = s.time;
  const g = new World(
    s,
    () => {},
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  const { tidePlans } = require("../../js/frost/model");
  for (const kind of ["crest", "tower", "crest", "tower", "crest"]) {
    const t = s.tide;
    if (t[kind] >= level) continue;
    const plan = tidePlans[kind][t[kind]];
    while (t.scales < plan.scales) {
      assert(g.enter(3, t.kills + 1));
      for (let j = 0; j < 4800 && !g.result; j++) {
        const h = g.h;
        if (h.hp < g.attributes.hp * 0.54 && h.pots) g.use(5);
        if (g.nearest(h, 4)) g.use(1);
        g.use(3);
        g.use(2);
        g.use(0);
        g.step(0.025);
        g.advance((time += 25));
      }
      assert.equal(g.result, "victory");
      g.home();
    }
    g.advance((time += 152000));
    assert(g.improveTide(kind));
  }
  assert.equal(s.tide.tower, level);
  assert.equal(s.tide.crest, level);
  assert.deepEqual(s, load(JSON.stringify(s), s.time));
  return s;
};

// Recreate the recorded character via the same style and medal commands as
// in the harbor. The regular campaign never embeds this showcase preset.
module.exports.elite = function elite() {
  const character = module.exports.seasoned(3);
  const game = new World(character);
  assert(game.dye(2));
  assert(game.equipSigil(1));
  game.salvage(-1);
  assert(character.bag.length < 36);
  return character;
};
