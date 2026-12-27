"use strict";
// Project actual posed front-line rigs and their helmets. A camera may enter
// the pack from any angle. Inspect the same occupied areas the HUD draws.
const run = require("./hallmark-rigs");
async function inspect() {
  const T = THREE,
    F = Frost;
  await Art.ready();
  Art.configure(false);
  Art.detail = "fast";
  const make = (zone, tick = 0) => {
    let seed = 3;
    const g = new F.World(
      F.initial(0),
      () => {},
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32,
    );
    g.s.wins.fill(4);
    g.s.best = 6;
    g.enter(zone, 1, -1, true);
    const scene = new T.Scene(),
      gl = { shadowMap: { needsUpdate: false } };
    const v = Object.assign(Object.create(FrostView.prototype), {
      game: g,
      scene,
      gl,
      units: new Map(),
      quality: "fast",
      treads: { contact() {} },
      t: tick * 0.02,
      h: 600,
      w: 960,
      lootLabels: [],
      items: new Map(),
      cast: new T.Raycaster(),
      chase: {},
      camera: new T.PerspectiveCamera(49.5, 1.6, 0.093, 184),
    });
    const hero = (v.hero = v.forgeKnight(g.s.equip));
    scene.add(hero);
    for (let i = 0; i < tick; i++) g.step(0.02);
    hero.userData.pose(FrostFencing.pose(g), v.t, g);
    v.poseUnits();
    v.camera.position.set(g.h.x + 0.61, 4.04, g.h.z + 5.9);
    v.camera.lookAt(g.h.x, 0.91, g.h.z - 1.664);
    v.camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    return v;
  };
  const stats = { bars: 0, views: 0, mask: 0, bunch: 0, checked: 0 };
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = 128;
  canvas.height = 18;
  for (let z = 0; z < 3; z++)
    for (let t of [30, 85, 135, 169, 209]) {
      const v = make(z, t);
      const g = v.game,
        h = g.h;
      for (let a = 0; a < 36; a++)
        for (let i = 0; i < 4; i++) {
          const r = [4.5, 6.34, 7.7, 5.8][i],
            height = [2.22, 3.88, 7.9, 11.16][i];
          v.camera.position.set(
            h.x + r * Math.sin((a * Math.PI) / 18),
            height,
            h.z + r * Math.cos((a * Math.PI) / 18),
          );
          v.camera.lookAt(h.x, 1.23, h.z);
          v.camera.updateMatrixWorld(true);
          const heads = FrostPursuit.visors(v);
          const seen = [];
          for (const b of FrostVitality.layout(v, heads)) {
            if (b.x < 0 || b.x > v.w || b.y < 0 || b.y > v.h) continue;
            if (
              heads.some(
                (h) => Math.abs(b.x - h.x) < h.w + b.w / 2 && b.y - 2 < h.y && b.y + 6 > h.y - h.size,
              )
            )
              stats.mask++;
            if (seen.some((c) => Math.abs(b.x - c.x) < (c.w + b.w) * 0.5 + 2 && Math.abs(b.y - c.y) < 9))
              stats.bunch++;
            seen.push(b);
            stats.bars++;
          }
          stats.views++;
        }
      const enemy = g.enemies.find((e) => e.kind !== 2 && e.hp > 0);
      if (enemy) {
        const e = { ...enemy, max: 100, hp: 64 };
        FrostVitality.lose(g, e, 18);
        const sample = (x) =>
          Array.from(ctx.getImageData(x, 9, 1, 1).data)
            .slice(0, 3)
            .join(",");
        FrostVitality.ribbon(ctx, g, e, 64, 7, 100);
        if (sample(87) !== "255,247,214" || sample(110) !== "52,32,34" || sample(55) === sample(87))
          throw Error("cut or remaining HP not legible");
        g.time += 0.6;
        FrostVitality.ribbon(ctx, g, e, 64, 7, 100);
        if (sample(87) !== sample(110)) throw Error("old damage did not fade");
        stats.checked++;
      }
      Art.release(v.scene);
    }
  if (stats.mask || stats.bunch || stats.bars < 4600 || stats.checked < 12)
    throw Error(JSON.stringify(stats));
  return stats;
}
run(inspect, "Checked painted combat wounds and clear sight of visors").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
