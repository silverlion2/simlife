"use strict";
// No GL is required here. watchfire-pc.js separately opens the live
// district and compiles both the overview and close-range heat shaders.
const desktop = require("./pc-fixture");
const { earn } = require("./laurels-pc");
async function inspect(s) {
  await Art.ready();
  const T = THREE, B = FrostBorough, W = Art.watchfire;
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const close = (a, b) => Math.abs(a - b) < 0.00001;
  const masonry = [];
  for (const [k, budget, height] of [[16, 1150, 3.455], [17, 5800, 7.539], [18, 4950, 7.738]]) {
    const wall = Art.parcels.fitting({ at: 28, k, c: 0, r: 0, h: 0, l: 1 });
    let draws = 0, triangles = 0;
    wall.traverse((m) => {
      if (!m.isMesh) return;
      const g = m.geometry;
      triangles += g.index.count / 3;
      draws++;
      check(g.attributes.position.array.every(Number.isFinite), "invalid masonry");
      check(g.attributes.normal.array.every(Number.isFinite), "invalid masonry normal");
    });
    check(draws <= 6 && triangles <= budget, "unbatched masonry");
    check(close(new T.Box3().setFromObject(wall).max.y, height), "broken skyline");
    masonry.push({ k, draws, triangles });
    Art.release(wall);
  }
  const q = { net: B.network(s.civic.south.tiles), life: new T.Group(), pose: { h: 37 } };
  const v = { t: 2, software: true, feedback: 1, quality: "fine", south: q, mood: 1 };
  const rig = () => q.life.getObjectByName("南堤烽火");
  const counts = [];
  function checkFire(n, steps = 21, grains = 27) {
    W.step(v, q);
    counts.push(n);
    if (!n) return check(!rig(), "fire survived loss of supply");
    const [flame, air] = rig().children;
    check(q.life.children.length === 1 && rig().children.length === 2, "overdraw");
    check(flame.count === n && air.geometry.instanceCount === grains * n, "source count");
    check(flame.material.defines.STEPS === steps, "quality tier");
    const anchor = air.geometry.attributes.anchor;
    for (let i = 0; i < n; i++) {
      const matrix = new T.Matrix4();
      flame.getMatrixAt(i, matrix);
      const a = matrix.elements, j = i * grains;
      check(close(a[12], anchor.getX(j)) && close(a[14], anchor.getZ(j)), "drifting smoke");
      const bed = a[13] - 0.978 * a[0] - Art.parcels.worldY;
      check(bed > 6.014 && bed < 6.139, "flame detached from coals");
      check(close(a[13], anchor.getY(j) + 0.781 * a[0]), "heat detached from flame");
    }
  }
  checkFire(3, 7, 10);
  q.pose.h = 24;
  checkFire(3);
  const same = rig();
  q.pose.h = 30;
  checkFire(3);
  check(rig() === same, "quality toggled on camera jitter");
  const uniforms = same.children[1].material.uniforms;
  const image = new T.Texture();
  W.background(v, image, new T.Vector2(1536, 960));
  check(uniforms.backdrop.value === image && close(uniforms.texel.value.x, 1 / 1536), "blur sample");
  W.background(v);
  check(uniforms.backdrop.value === null && !uniforms.texel.value.x, "stale colour buffer");
  image.dispose();
  let freed = 0;
  same.children.forEach((m) => m.geometry.addEventListener("dispose", () => freed++));
  const towers = q.net.fort.parts.filter((p) => p.k === B.curtain.tower);
  const by = new Map(towers.map(({ at }) => [at, { hp: 57, supplied: true }]));
  const [west, middle, east] = Array.from(by.keys());
  q.sally = { r: { time: 3.25, by }, flameRevision: 1 };
  q.sally.focus = 0;
  q.sally.r.guards = [{ id:0, hp:57, x:1, z:-3, y:5.46 }];
  checkFire(3);
  const focus = uniforms.sentry.value;
  check(focus === same.children[0].material.uniforms.sentry.value && focus.w > .8 &&
    close(focus.y, Art.parcels.worldY + 6.5), "lost sightline to the tower guard");
  q.sally.focus = 2;
  const start = performance.now();
  for (let i = 0; i < 1200; i++) {
    v.t += 1 / 60;
    W.step(v, q);
  }
  const cpu = performance.now() - start;
  check(same === rig() && !focus.w && uniforms.time.value === 3.25, "wind moved during tactical pause");
  by.get(west).supplied = false;
  q.sally.flameRevision++;
  checkFire(2);
  check(freed === 2 && same.parent === null, "leaking stale flame buffers");
  by.get(east).hp = 0;
  q.sally.flameRevision++;
  checkFire(1);
  q.veil = new Set([middle]);
  checkFire(0);
  q.sally = null;
  checkFire(2);
  q.veil = null;
  v.feedback = 0;
  v.quality = "fast";
  checkFire(3, 11, 7);
  check(!rig().children[0].userData.time.value, "disabled motion");
  q.net = null;
  checkFire(0);
  Art.release(q.life);
  return { masonry, counts, cpu1200frames: cpu };
}
desktop("watchfire-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log("Cressets", await page.evaluate(inspect, earn()));
  check();
}, { rig: true }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
