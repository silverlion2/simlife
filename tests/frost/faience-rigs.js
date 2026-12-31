"use strict";
// Verify emitted triangles in the real turntable lot builder. No substitute
// mesh for screenshots. Every rectangle must survive tiling and colour merges.
const run = require("./hallmark-rigs");
async function validate() {
  await Art.ready();
  const T = THREE,
    B = FrostBorough,
    A = B.architect,
    K = Art.faience,
    W = FrostStitch;
  const check = (ok, n) => {
    if (!ok) throw Error(n);
  };
  const chequer = "12".repeat(312) + "1";
  const solid = "4".repeat(625);
  check(K.plates(chequer).length === 625, "checkerboard");
  check(K.plates(solid).length === 1, "solid");
  check(!K.plates(W.blank).length, "blank");
  let cells = 0,
    pictures = 0,
    tiles = 0,
    maxExtraMeshes = 0,
    maxExtraTriangles = 0;
  for (const dots of [W.blank, chequer, solid, ...W.samples, ...FrostRoadSilk.patterns]) {
    const copy = W.blank.split("");
    for (const r of K.plates(dots)) {
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++) {
          const j = x + y * W.size;
          check(
            x >= 0 && x < W.size && y >= 0 && y < W.size && copy[j] === "0",
            "overlapping or missing plate"
          );
          copy[j] = String(r.k);
          cells++;
        }
    }
    check(copy.join("") === dots, "motif changed after merging");
    pictures++;
  }
  const inspect = (t) => {
    const g = Art.parcels.fitting(t, 2, 3, true);
    const p = K.aim(t);
    const sn = Math.sin(p.tilt),
      cs = Math.cos(p.tilt);
    let meshes = 0,
      triangles = 0,
      front = 0;
    const pt = new T.Vector3();
    const why = JSON.stringify([t.k, t.l, t.craft.slice(0, 9), p]);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const { position, normal } = o.geometry.attributes;
      triangles += (o.geometry.index?.count || position.count) / 3;
      for (let i = 0; i < position.count; i++) {
        pt.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
        const x = (pt.x - p.x) / p.w,
          y = (pt.y - p.y) / p.w,
          z = (pt.z - p.z) / p.w;
        if (
          Math.abs(x) > 0.3751 ||
          Math.abs(cs * z - sn * y) > 0.3751 ||
          Math.abs(y * cs + z * sn - 0.012) > 1e-5
        )
          continue;
        if (cs * normal.getY(i) + sn * normal.getZ(i) > 0.999) front++;
      }
    });
    check(Number.isInteger(triangles) && triangles > 0, "empty " + why);
    Art.release(g);
    return { front, meshes, triangles };
  };
  function compare(k, l, id, base, dots) {
    const t = {
      ...B.initial().tiles[0],
      k,
      l,
      at: B.gate + B.width,
      r: 0,
      h: k === 1 ? 12 : 0,
      craft: base,
    };
    const paint = { ...t, craft: A.decorate(base, dots) };
    const before = inspect(t),
      after = inspect(paint);
    const merged = K.plates(dots).length;
    check(
      after.front >= 4 * merged,
      id + " " + k + " " + base + " lost its paint " + after.front + "/" + 4 * merged
    );
    maxExtraTriangles = Math.max(maxExtraTriangles, after.triangles - before.triangles);
    maxExtraMeshes = Math.max(maxExtraMeshes, after.meshes - before.meshes);
    tiles++;
  }
  for (const { k, designs } of Object.values(A.families)) {
    for (let n = 0; n < designs.length; n++)
      compare(k, 1, A.family(k), designs[n][1], n === 0 ? chequer : W.samples[n % 4]);
  }
  for (let k = 0; k < B.types.length; k++) {
    if (A.family(k) === "yard") compare(k, 1, "door", A.empty, FrostRoadSilk.patterns[2]);
  }
  check(
    maxExtraMeshes <= 2 && maxExtraTriangles <= 1750,
    "render budget: " + maxExtraMeshes + " groups " + maxExtraTriangles + " triangles"
  );
  return { cells, pictures, tiles, maxExtraMeshes, maxExtraTriangles };
}
run(validate, "Checked fired pictures on real lots").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
