"use strict";
const inspect = require("./hallmark-rigs");

// Loading may assemble armour, but cannot sample combat RNG, spawn enemies,
// give a free frame of movement or share marks between identical soldiers.
async function verify() {
  await Art.ready();
  const ok = (v, why) => {
    if (!v) throw Error(why);
  };
  const report = { rooms: 0, waves: 0, actors: 0, components: 0, disposed: 0 };
  const world = (zone) => {
    const r = { rolls: 0, events: 0 };
    const g = new Frost.World(
      Frost.initial(0),
      () => r.events++,
      () => {
        r.rolls++;
        return 0.412;
      },
    );
    g.s.wins.fill(4);
    g.s.best = 6;
    ok(g.enter(zone, 1, -1, zone !== 1), "room locked");
    return { g, r };
  };
  const draft = (g, r) =>
    JSON.stringify([g.s, g.h, g.enemies, g.wave, g.intro, g.time, g.ration, g.summary, r]);
  const make = (game, garrison) =>
    Object.assign(Object.create(FrostView.prototype), {
      game,
      garrison,
      scene: new THREE.Scene(),
      units: new Map(),
      quality: "fine",
      treads: { contact() {} },
      t: 0,
    });
  for (const zone of [0, 1, 2]) {
    Art.configure(zone === 1);
    const { g, r } = world(zone);
    const original = draft(g, r);
    const cast = Art.garrison(g);
    ok(cast?.pending && !cast.count, "missing cast");
    const assembled = new Set(),
      snapshots = new Set();
    const factory = Art.contours.actor;
    Art.contours.actor = (f) => {
      const actor = factory(f);
      ok(!actor.parent && !assembled.has(actor), "an actor is already in the world");
      assembled.add(actor);
      const positions = actor.userData.hitSurface.geom.attributes.position.array;
      ok(!snapshots.has(positions.buffer), "another actor owns the same armour");
      snapshots.add(positions.buffer);
      return actor;
    };
    try {
      while (cast.pending) {
        const n = cast.count;
        cast.prepare();
        ok(cast.count === n + 1 && cast.count <= cast.total, "progress stuck");
      }
      cast.prepare();
    } finally {
      Art.contours.actor = factory;
    }
    ok(assembled.size === cast.total && cast.total === 10 + zone * 2, "missing reserve");
    ok(original === draft(g, r), "loading changed combat or the save");
    const direct = make(g, null),
      live = make(g, cast);
    for (let wave = 1; wave <= 3; wave++) {
      if (wave > 1) {
        g.enemies = [];
        g.spawn();
      }
      live.poseUnits();
      direct.poseUnits();
      ok(live.units.size === g.enemies.length, "missing enemy");
      for (const e of g.enemies) {
        const a = live.units.get(e),
          b = direct.units.get(e);
        ok(assembled.delete(a), "assembled twice or missed the pool");
        for (const key of ["position", "normal", "color", "finish"]) {
          const data = (m) => m.userData.hitSurface.geom.attributes[key].array;
          const x = data(a),
            y = data(b);
          ok(x.length === y.length, "different surface " + key);
          for (let i = 0; i < x.length; i++)
            if (!Object.is(x[i], y[i])) throw Error([zone, wave, key, i, x[i], y[i]].join("/"));
          report.components += x.length;
        }
        report.actors++;
      }
      report.waves++;
    }
    ok(!assembled.size, "unused soldiers");
    cast.release();
    Art.release(live.scene);
    Art.release(direct.scene);
    report.rooms++;
  }
  const { g } = world(0);
  const early = Art.garrison(g);
  const factory = Art.contours.actor;
  Art.contours.actor = (f) => {
    const o = factory(f);
    o.userData.hitSurface.geom.addEventListener("dispose", () => report.disposed++);
    return o;
  };
  try {
    for (let i = 0; i < 5; i++) early.prepare();
  } finally {
    Art.contours.actor = factory;
  }
  const one = early.take(g.enemies[0]);
  ok(one, "first soldier never arrived");
  early.release();
  early.release();
  ok(report.disposed === 4 && !early.pending && !early.take(g.enemies[0]), "bad early retreat");
  Art.release(one);
  ok(report.disposed === 5, "disposed live actor too early");
  for (const flag of [
    "town",
    "trail",
    "delve",
    "vigil",
    "caravan",
    "practice",
    "prism",
    "siege",
    "boarding",
    "wreck",
    "finale",
  ]) {
    ok(Art.garrison({ ...g, [flag]: true }) === null, "allocated for " + flag);
  }
  return report;
}
inspect(verify, "Verified the three staged arena casts").catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
