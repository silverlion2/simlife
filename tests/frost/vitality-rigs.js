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
      chase: FrostChase.state(),
      pc: FrostPC.fresh(),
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
  const stats = { unmasked: 0, court: 0, bars: 0, views: 0, mask: 0, bunch: 0, checked: 0 };
  const scores = { digits: 0, mask: 0, overlap: 0, tag: 0, lost: 0, nearHUD: 0, drift: 0 };
  const words = ["发力　70", "−26", "电火 13", "断扣 164", "破防"];
  const hit = document.createElement("canvas").getContext("2d"),
    notices = [];
  hit.fillText = (s, x, y) => {
    if (!words.includes(s)) return;
    const size = parseFloat(hit.font.split("px")[0].replace("bold ", ""));
    notices.push({ x, y, w: hit.measureText(s).width * 0.5, size });
  };
  function crowd(v, heads, bars) {
    // Read actual canvas calls for a clash, an echoed hit, and a break at
    // the front of the group. Sample when both fighters are in the frame.
    const h = v.game.h;
    const enemies = bars.map((b) => b.e).sort((a, b) => F.distance(h, a) - F.distance(h, b));
    const e = enemies[0];
    if (!e) return;
    const p = [e, h, e, enemies[1] || e, e];
    for (const q of p) {
      const [x, y] = v.project(q, 2.4);
      if (x < 100 || x > v.w - 100 || y < 121 || y > v.h - 100) return;
    }
    v.ctx = hit;
    v.text = words.map((s, i) => ({
      s,
      x: p[i].x,
      z: p[i].z,
      c: "#ff0",
      t: 0.03 * (4 - i),
      side: i === 1 ? -18 : 0,
      echo: i === 2,
      crit: i === 3,
      title: i === 4,
    }));
    notices.length = 0;
    v.labels(1 / 60);
    if (notices.length !== words.length)
      throw Error(
        "missing impact " +
          JSON.stringify({
            projected: p.map((q) => v.project(q, 2.4)),
            notices,
            chase: !!v.chase,
            w: v.w,
            h: v.h,
          }),
      );
    for (const [i, b] of notices.entries()) {
      const touches = (o) => Math.abs(b.x - o.x) < o.w + b.w && b.y - o.y < b.size && o.y - b.y < o.size;
      if (heads.some(touches)) scores.mask++;
      if (notices.slice(0, i).some(touches)) scores.overlap++;
      if (bars.some((q) => touches({ x: q.x, y: q.y + q.bottom, w: q.half, size: q.top + q.bottom })))
        scores.tag++;
      if (b.x < b.w || b.x + b.w > v.w || b.y < b.size || b.y > v.h) scores.lost++;
      if (b.y < b.size + 82 && Math.abs(b.x - v.w / 2) < 195 + b.w) scores.nearHUD++;
      scores.drift = Math.max(scores.drift, Math.round(Math.abs(b.x - v.project(p[i], 2.4)[0])));
      scores.digits++;
    }
  }
  function verify(v) {
    const heads = FrostPursuit.visors(v);
    const seen = [];
    if (!v.chase) {
      // Independently project the helmet, even if the new screen guard
      // was accidentally disabled for a camera or an equipment swap.
      const joint = v.hero.userData.hitSurface.parts.find((q) => q.garment === 4).joint;
      const eye = new T.Vector3(0, 0.074, 0.173).applyMatrix4(joint.matrixWorld).project(v.camera);
      const px = (1 + eye.x) * v.w * 0.5,
        py = (1 - eye.y) * v.h * 0.5;
      if (!heads.some((o) => Math.abs(o.x - px) < 1 && o.size >= 8 && Math.abs(o.y - o.size * 0.5 - py) < 1))
        throw Error("missing wearer's visor");
      for (const b of FrostVitality.layout(v, []))
        if (heads.some((h) => Math.abs(b.x - h.x) < h.w + b.w / 2 && b.y - 2 < h.y && b.y + 6 > h.y - h.size))
          stats.unmasked++;
      stats.court++;
    }
    for (const b of FrostVitality.layout(v, heads)) {
      if (b.x < 0 || b.x > v.w || b.y < 0 || b.y > v.h) continue;
      if (heads.some((h) => Math.abs(b.x - h.x) < h.w + b.w / 2 && b.y - 2 < h.y && b.y + 6 > h.y - h.size))
        stats.mask++;
      if (seen.some((c) => Math.abs(b.x - c.x) < (c.w + b.w) * 0.5 + 2 && Math.abs(b.y - c.y) < 9))
        stats.bunch++;
      seen.push(b);
      stats.bars++;
    }
    crowd(v, heads, seen);
    stats.views++;
  }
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
          verify(v);
        }
      const { run, rise } = Art.vespers.court;
      v.chase = null;
      for (const [w, height] of [
        [960, 600],
        [1280, 720],
        [1920, 1080],
        [3440, 1440],
      ])
        for (const ink of [true, false])
          for (const zoom of [0.7, 1, 1.2, 1.5]) {
            const y = (15.47 / zoom) * 0.5,
              x = (y * w) / height;
            const camera = new T.OrthographicCamera(-x, x, y, -y, 0.1, 105);
            Object.assign(v, { camera, w, h: height, pc: { ink } });
            camera.position.set(h.x, rise, h.z + run);
            camera.lookAt(h.x, 0.77, h.z);
            camera.updateMatrixWorld(true);
            verify(v);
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
  if (
    stats.mask ||
    stats.bunch ||
    stats.bars < 4600 ||
    stats.checked < 12 ||
    stats.court !== 480 ||
    !stats.unmasked
  )
    throw Error(JSON.stringify(stats));
  if (
    scores.digits < 1810 ||
    scores.mask ||
    scores.overlap ||
    scores.lost ||
    scores.tag ||
    scores.nearHUD ||
    scores.drift > 184
  )
    throw Error(JSON.stringify(scores));
  return { stats, scores };
}
run(inspect, "Checked painted combat wounds and clear sight of visors").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
