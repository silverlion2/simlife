"use strict";
// Inspect the real Three.js assemblies in a CPU-only browser. Read back
// the toothed perimeters, not an ideal pitch circle or a second gear model.
const inspect = require("./hallmark-rigs");

async function sample() {
  const T = THREE, tau = 2 * Math.PI;
  const { period, create } = Art.oathClock;
  const stats = { models: 0, frames: 0, seeks: 0, meshes: 0, vertices: 0, triangles: 0,
    toothPairs: 0, clearance: 1, backlash: 0 };
  let where = "";
  function check(ok, text) {
    if (!ok) throw Error(where + " " + text);
  }
  const close = (a, b) => Math.abs(a - b) < 1e-6;
  check(period === 12, "wind time");

  // Find the complete contour on the back face. It includes the high
  // and low corners of every tooth but excludes spoke and axle vertices.
  function outline(parts, wheel, teeth) {
    const rings = parts.filter(a => a.joint === wheel);
    let outer = 0;
    for (const { p } of rings)
      for (let j = 0; j < p.length; j += 3)
        outer = Math.max(outer, Math.hypot(p[j], p[j + 1]));
    const points = new Map();
    for (const { p } of rings) {
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j], y = p[j + 1];
        if (Math.abs(p[j + 2]) > 1e-6 || Math.hypot(x, y) < outer - 0.023) continue;
        points.set(Math.atan2(y, x), new T.Vector3(x, y, 0));
      }
    }
    check(points.size === teeth * 4, "tooth count on " + wheel.name);
    const path = [...points.entries()].sort((a, b) => a[0] - b[0]).map(a => a[1]);
    const current = path.map(v => v.clone());
    return () => {
      for (let j = 0; j < path.length; j++)
        current[j].copy(path[j]).applyMatrix4(wheel.matrixWorld);
      return { path: current, x: wheel.position.x, y: wheel.position.y, outer };
    };
  }
  function gap(a, b) {
    let best = 1;
    for (const { x, y } of a.path) {
      if ((x - b.x) ** 2 + (y - b.y) ** 2 > (b.outer + 0.003) ** 2) continue;
      let inside = false;
      for (let j = 0; j < b.path.length; j++) {
        const u = b.path[j], v = b.path[(j + 1) % b.path.length];
        const dx = v.x - u.x, dy = v.y - u.y;
        if ((u.y > y) !== (v.y > y) && x < dx * (y - u.y) / dy + u.x) inside = !inside;
        const along = ((x - u.x) * dx + (y - u.y) * dy) / (dx * dx + dy * dy);
        const k = Math.max(0, Math.min(1, along));
        best = Math.min(best, (u.x + k * dx - x) ** 2 + (u.y + k * dy - y) ** 2);
      }
      check(!inside, "interpenetrating gear teeth");
    }
    return Math.sqrt(best);
  }
  function mesh(parts, axle, side, small, pose) {
    const ring = outline(parts, axle, 48), wheel = outline(parts, side, 16), pinion = outline(parts, small, 12);
    for (let j = 0; j <= 96; j++) {
      pose(j * period / (48 * 96));
      const middle = wheel();
      for (const other of [ring(), pinion()]) {
        const distance = Math.min(gap(middle, other), gap(other, middle));
        check(distance > 0.00015 && distance < 0.0018, "loose fit or clipping " + distance);
        stats.clearance = Math.min(stats.clearance, distance);
        stats.backlash = Math.max(stats.backlash, distance);
        stats.toothPairs++;
      }
    }
  }
  const checkBounds = (p) => {
    for (let j = 0; j < p.length; j += 3)
      if (!(Math.abs(p[j]) <= 0.68 && Math.abs(p[j + 1]) <= 0.66 && p[j + 2] >= 0 && p[j + 2] <= 0.315))
        throw Error(where + " outside alcove " + p.slice(j, j + 3));
  };
  const art = [["howl", "jaw"], ["pinion", "flight"], ["hammer", "clapper"],
    ["lens", "beam", "constellation"], ["schooner"], ["raven", "key"]];
  const faces = new Set();
  for (let id = 0; id < 6; id++) {
    let open = 0;
    for (const awake of [true, false]) {
      where = "oath clock " + id + (awake ? " wound" : " shut");
      Art.configure(!!(id % 2));
      Art.detail = id % 2 ? "auto" : "fine";
      const g = create(id, awake);
      const group = g.getObjectByName("movement"), surface = group.userData.hitSurface;
      const { position, normal } = surface.geom.attributes;
      const p = position.array;
      const nodes = name => {
        const found = [];
        g.traverse(o => { if (o.name === name) found.push(o); });
        return found;
      };
      const pose = (...args) => {
        g.userData.pose(...args);
        check(p === position.array, "allocated another movement");
        stats.frames++;
      };
      let vertices = 0, draws = 0, triangles = 0, disposed = 0;
      g.traverse(o => {
        if (!o.isMesh) return;
        const geom = o.geometry;
        draws++;
        vertices += geom.attributes.position.count;
        triangles += geom.index.count / 3;
        checkBounds(geom.attributes.position.array);
        for (const attr of Object.values(geom.attributes))
          check(attr.array.every(Number.isFinite), "invalid " + o.name + " vertices");
        check(o.receiveShadow && o.castShadow, "missing shadow");
        geom.addEventListener("dispose", () => disposed++);
      });
      check(draws <= 3 && triangles <= 65000 && vertices < 63500, "clock budget");
      stats.meshes = Math.max(stats.meshes, draws);
      stats.vertices = Math.max(stats.vertices, vertices);
      stats.triangles = Math.max(stats.triangles, triangles);
      stats.models++;
      const minute = nodes("minute")[0], hour = nodes("hour")[0], bob = nodes("pendulum")[0];
      const [axle] = nodes("wheel-48"), sides = nodes("wheel-16"), small = nodes("wheel-12");
      check(axle && sides.length === 2 && small.length === 4, "missing clockwork");
      check(close(minute.rotation.z, -tau / 6) && close(hour.rotation.z, -5 * tau / 6), "starting hands");
      if (!awake) {
        const inert = p.slice(), version = position.version;
        check(triangles > open + 1000, "shutter missing");
        for (let j = -4; j < 12; j++) pose(j * 0.687, [j, j + 3]);
        check(position.version === version && p.every((v, j) => v === inert[j]), "closed case ran");
      } else {
        open = triangles;
        faces.add(vertices);
        const parts = art[id].flatMap(name => {
          const all = nodes(name);
          check(all.length, "missing " + name);
          return all.map(o => ({ o, matrix: o.matrixWorld.clone(), moved: false }));
        });
        const standard = p.slice();
        for (let j = 0; j < 144; j++) {
          const t = j / 12, a = t * tau / period;
          pose(t);
          checkBounds(p);
          check(close(axle.rotation.z, -a), "barrel phase");
          check(sides.every(o => close(o.rotation.z, 3 * a + Math.PI / 16)), "side wheel phase");
          check(small.every(o => close(o.rotation.z, -4 * a)), "pinion phase");
          check(close(minute.rotation.z, -(2 + t) * tau / 12), "silver hand");
          check(close(hour.rotation.z, -(10 + t / 12) * tau / 12), "gold hand");
          if (!(j % 12)) {
            const side = j % 24 ? -1 : 1;
            check(side * bob.rotation.z > 0.3, "escapement beat");
            if (id === 2) {
              const hammer = nodes("hammer").find(o => side * o.position.x > 0);
              check(Math.abs(hammer.rotation.z) < 1e-6, "missed the bell");
              const tip = new T.Vector3(-side * 0.155, 0.055, 0).applyMatrix4(hammer.matrixWorld);
              check(close(side * tip.x, 0.115) && close(tip.y, 0.262), "hammer position");
            }
          }
          for (const it of parts) {
            if (!it.o.matrixWorld.equals(it.matrix)) it.moved = true;
          }
        }
        check(parts.every(it => it.moved), "static automaton");
        check(normal.array.every(Number.isFinite), "invalid moving normals");
        pose(period, [2, 10]);
        check(p.every((v, j) => v === standard[j]), "automaton cycle");
        pose(period * 12);
        check(p.every((v, j) => v === standard[j]), "hour cycle");
        for (const a of [-5.25, 3, 27.416]) {
          const b = 2 * a - 5.5;
          pose(-0.625, [a, b]);
          check(close(minute.rotation.z, -a * tau / 12) && close(hour.rotation.z, -b * tau / 12), "manual dial");
          checkBounds(p);
          const held = p.slice();
          pose(4396.61);
          pose(-0.625, [a, b]);
          const revision = position.version;
          pose(-0.625, [a, b]);
          check(position.version === revision, "paused clock uploaded vertices");
          check(p.every((v, j) => v === held[j]), "pause and reverse drift");
          stats.seeks++;
        }
        if (!id) mesh(surface.parts, axle, sides[1], small[2], pose);
      }
      Art.release(g);
      check(disposed === draws, "leaked geometry");
    }
  }
  check(faces.size === 6, "identical clocks");
  return stats;
}
inspect(sample, "Verified six winding clocks, setting wheels, clearances and escapement").catch(e => {
  console.error(e);
  process.exitCode = 1;
});
