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
  const equal = (x, y, key) => {
    ok(x.length === y.length, "different surface " + key);
    for (let i = 0; i < x.length; i++)
      if (!Object.is(x[i], y[i])) throw Error([key, i, x[i], y[i]].join("/"));
    report.components += x.length;
  };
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
  const poseStream = Art.poseStream;
  for (const zone of [0, 1, 2]) {
    Art.configure(zone === 1);
    // The last room uses plain typed arrays throughout, including
    // its initial tailoring and the pose of the final wave.
    Art.poseStream = zone === 2 ? null : poseStream;
    const { g, r } = world(zone);
    const original = draft(g, r);
    const cast = Art.garrison(g);
    ok(cast?.pending && !cast.count, "missing cast");
    const assembled = new Set(),
      snapshots = new Set();
    const joints = new Set(),
      lamps = new Set();
    const factory = Art.contours.actor;
    Art.contours.actor = (f) => {
      const actor = factory(f);
      ok(!actor.parent && !assembled.has(actor), "an actor is already in the world");
      assembled.add(actor);
      const { geom, parts, base } = actor.userData.hitSurface;
      const local = new Set([base.buffer]);
      for (const { array } of Object.values(geom.attributes)) local.add(array.buffer);
      for (const { p, n } of parts) {
        local.add(p.buffer);
        local.add(n.buffer);
      }
      // The pose stream may share a memory page within one rig, never
      // with a neighbour. A dent or flash is local to a single fighter.
      for (const memory of local) {
        ok(!snapshots.has(memory), "another actor owns the same armour");
        snapshots.add(memory);
      }
      actor.traverse((part) => {
        ok(!joints.has(part), "shared limb");
        joints.add(part);
        if (part.isSprite) {
          ok(!lamps.has(part.material), "shared lamp");
          lamps.add(part.material);
        }
      });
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
        const surface = a.userData.hitSurface,
          directSurface = b.userData.hitSurface;
        for (const [key, attr] of Object.entries(directSurface.geom.attributes))
          equal(surface.geom.attributes[key].array, attr.array, [zone, wave, key]);
        for (const quality of ["fast", "normal", "fine"]) {
          for (const item of [surface, directSurface]) Art.contours.choose(item.draw, quality);
          equal(surface.draw.geometry.index.array, directSurface.draw.geometry.index.array, [
            zone,
            wave,
            quality,
          ]);
        }
        const points = (actor) => {
          const out = [];
          actor.traverse((o) => {
            if (o.isSprite)
              out.push(...o.matrixWorld.elements, o.material.opacity, o.material.color.getHex());
          });
          return out;
        };
        equal(points(a), points(b), [zone, wave, "glow"]);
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
  Art.poseStream = poseStream;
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
