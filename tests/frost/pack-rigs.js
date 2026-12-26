"use strict";
// The low preset may omit tiny round facets from live companions. The
// field solver, attack endpoints and the photograph keep the full mesh.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE,
    C = FrostFX.companions;
  const check = (value, why) => {
    if (!value) throw Error(why);
  };
  const stats = { pets: [], poses: 0, vertices: 0, footfalls: 0, samples: 0, restored: 0, disposed: 0 };
  const equal = (x, y, name) => {
    check(x.length === y.length, name + " count");
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) throw Error(name + " at " + k);
  };
  // Scan the triangle masks of exactly the same posed vertices. Character
  // gait and orientation are captured in the joint matrices already.
  function outline(surface, heading, tilt) {
    const size = 240,
      position = surface.geom.attributes.position.array;
    const c = Math.cos(heading),
      s = Math.sin(heading),
      h = Math.cos(tilt),
      v = Math.sin(tilt);
    const u = new Float32Array(position.length / 3),
      w = new Float32Array(u.length);
    let lowX = Infinity,
      lowY = Infinity,
      highX = -Infinity,
      highY = -Infinity;
    for (let i = 0, j = 0; i < u.length; i++, j += 3) {
      const a = position[j],
        b = position[j + 1],
        d = position[j + 2];
      u[i] = c * a + s * d;
      w[i] = b * h - v * (c * d - s * a);
      lowX = Math.min(lowX, u[i]);
      highX = Math.max(highX, u[i]);
      lowY = Math.min(lowY, w[i]);
      highY = Math.max(highY, w[i]);
    }
    const scale = (size - 4) / Math.max(highX - lowX, highY - lowY);
    for (let i = 0; i < u.length; i++) {
      u[i] = 2 + (u[i] - lowX) * scale;
      w[i] = 2 + (w[i] - lowY) * scale;
    }
    const scan = (list) => {
      const mask = new Uint8Array(size * size);
      for (let j = 0; j < list.length; j += 3) {
        let a = list[j],
          b = list[j + 1],
          d = list[j + 2];
        if (w[a] > w[b]) {
          const t = b;
          b = a;
          a = t;
        }
        if (w[b] > w[d]) {
          const t = d;
          d = b;
          b = t;
        }
        if (w[a] > w[b]) {
          const t = b;
          b = a;
          a = t;
        }
        const rate = (u[d] - u[a]) / (w[d] - w[a]);
        for (let row = Math.ceil(w[a]); row < w[d]; row++) {
          const x = u[a] + (row - w[a]) * rate;
          const t = row < w[b] ? a : d;
          const y = u[t] + ((row - w[t]) * (u[b] - u[t])) / (w[b] - w[t]);
          const offset = row * size;
          for (let i = Math.ceil(Math.min(x, y)); i < Math.max(x, y); i++) mask[offset + i] = 1;
        }
      }
      return mask;
    };
    const a = scan(surface.geom.index.array),
      b = scan(surface.draw.geometry.index.array);
    let union = 0,
      both = 0;
    for (let i = 0; i < a.length; i++) {
      union += a[i] | b[i];
      both += a[i] & b[i];
    }
    check(union > 800, "empty projected subject");
    stats.samples++;
    return both / union;
  }
  function side(game) {
    return {
      game,
      units: new Map(),
      build: false,
      scene: new T.Scene(),
      gl: { shadowMap: {} },
      treads: {
        contact() {
          stats.footfalls++;
        },
      },
    };
  }
  for (let id = 0; id < 4; id++) {
    const s = Frost.initial(81);
    s.quarry.active = id;
    s.quarry.rank[id] = 3;
    const g = new Frost.World(
      s,
      () => {},
      () => 0.7799,
    );
    FrostFencing.practice(g, 0, 1);
    check(g.pet?.id === id, "missing participant " + id);
    const ref = side(g),
      test = side(g);
    Art.detail = "fast";
    Art.configure(false);
    C.draw(ref, 1);
    Art.configure(true);
    C.draw(test, 1);
    const a = ref.companion.rig,
      b = test.companion.rig;
    const full = a.userData.hitSurface,
      field = b.userData.hitSurface;
    const fast = field.draw.geometry;
    check(full.draw.geometry === full.geom, "hardware under-detailed");
    check(fast.index.count < full.geom.index.count, "no triangle reduction");
    check(
      fast.attributes.position === field.geom.attributes.position &&
        fast.attributes.normal === field.geom.attributes.normal,
      "duplicated animated vertices",
    );
    equal(field.geom.index.array, full.geom.index.array, "collision topology");
    const records = new Set();
    for (const level of ["fine", "auto", "fast"]) {
      Art.contours.choose(field.draw, level);
      records.add(field.draw.geometry);
    }
    check(records.has(field.geom) && field.draw.geometry === fast, "unavailable display levels");
    for (const geo of records) geo.addEventListener("dispose", () => stats.disposed++);
    const pet = { id, full: field.geom.index.count / 3, low: fast.index.count / 3, coverage: 1, claws: 0 };
    stats.pets.push(pet);
    g.sight = g.enemies[0];
    check(g.command(), "companion refused action " + id);
    for (let frame = 0; frame < 80; frame++) {
      g.step(1 / 60);
      Art.detail = frame === 60 ? "fine" : frame === 62 ? "auto" : "fast";
      for (const v of [ref, test]) {
        C.draw(v, 1 + (frame + 1) / 60);
        v.scene.updateMatrixWorld(true);
      }
      check(test.companion.rig === b && ref.companion.rig === a, "unnecessary rebuild");
      check(a.matrixWorld.equals(b.matrixWorld), "stride desynchronised");
      equal(field.geom.attributes.position.array, full.geom.attributes.position.array, "articulation");
      equal(field.geom.attributes.normal.array, full.geom.attributes.normal.array, "surface");
      stats.poses++;
      stats.vertices += full.geom.attributes.position.count;
      if (a.userData.fangs) {
        for (let k = 0; k < 4; k++) {
          check(a.userData.fangs.tip(k).equals(b.userData.fangs.tip(k)), "fang reach");
          pet.claws++;
        }
      }
      if (!(frame % 16)) {
        for (let q = 0; q < 4; q++)
          pet.coverage = Math.min(pet.coverage, outline(field, q * 1.59, q % 2 ? 0.91 : 0.28));
        const restore = Art.contours.photo(test.scene);
        check(field.draw.geometry === field.geom, "F3 lost detail");
        restore();
        check(field.draw.geometry === fast, "F3 did not return to the field");
        stats.restored++;
      }
      if (Art.detail === "fine") check(field.draw.geometry === field.geom, "fine preset lost geometry");
      if (Art.detail === "fast") check(field.draw.geometry === fast, "fast preset lost reduction");
    }
    pet.coverage = +pet.coverage.toFixed(5);
    check(pet.coverage > 0.96, "changed silhouette " + id + " " + pet.coverage);
    const previous = stats.disposed;
    // A tack change must drop every variant and rebuild at the new rank.
    s.quarry.rank[id] = 2;
    C.draw(test, 4);
    check(test.companion.rig !== b && stats.disposed - previous === records.size, "old tack retained " + id);
    Art.release(test.scene);
    Art.release(ref.scene);
    const profile = C.actor({ id, rank: 3, dye: id + 1 }, true);
    const studio = profile.userData.hitSurface;
    check(studio.draw.geometry === studio.geom, "stable portrait was simplified");
    Art.release(profile);
  }
  return stats;
}
run(inspect, "Verified companion silhouettes, contacts and gear changes").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
