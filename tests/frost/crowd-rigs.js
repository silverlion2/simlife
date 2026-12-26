"use strict";
// Exercise a real packed wave without a GPU. Geometry checks run outside
// the timing window. Timings are observations, not machine-specific gates.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE;
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  // WebGL 2 reserves 65535 as primitive restart for a 16-bit element
  // list. A late part may straddle that exact index. An omitted part,
  // conversely, must not force the reduced list to keep 32-bit storage.
  for (const vertices of [65534, 65535, 65536, 65537, 131075]) {
    const part = (offset, count, list) => ({
      mesh: { geometry: { attributes: { position: { count } }, index: { array: new Uint16Array(list) } } },
      offset: offset * 3,
    });
    const start = vertices - 3;
    const parts = [part(0, start, [0, 1, 2, 3, 4, 5]), part(start, 3, [0, 1, 2])];
    Art.contours.note({ compact: { omitted: [0, 3] } }, parts[0].mesh.geometry);
    const chosen = Art.contours.levels(parts, 9, vertices).compact;
    check(chosen.BYTES_PER_ELEMENT === (vertices > 65535 ? 4 : 2), "display index width");
    check(
      chosen.length === 6 && chosen[0] === 3 && chosen[5] === vertices - 1,
      "wrapped or lost a boundary vertex",
    );
    check(chosen.buffer.byteLength === chosen.byteLength, "temporary index buffer retained");
    Art.contours.note({ compact: { omitted: [0, 3] } }, parts[1].mesh.geometry);
    const small = Art.contours.levels(parts, 9, vertices).compact;
    check(small instanceof Uint16Array && small.length === 3 && small[2] === 5, "unneeded wide indices");
  }
  // Compare the economical contact path with a full scan from both
  // sides of the floor. Wear can move a previously clear point in-place.
  function limb(champion) {
    const actor = new T.Group(),
      bone = new T.Group();
    actor.add(bone);
    const p = new Float32Array([0.24, -0.41, 0.32, -0.38, 0.27, 0.1, -0.08, -0.54, -0.26, 0.14, 0.24, 0.67]);
    const surface = { parts: [{ joint: bone, p }] };
    Object.assign(actor.userData, { champion, hilt: bone, hitSurface: surface });
    return (i) => {
      if (i === 125) surface.wear = {};
      if (i >= 125) p[1] = -1.38 + 0.29 * Math.sin(i);
      const h = i >= 125 ? 0.81 : 0.37 + Math.cos(i * 0.29) * 0.34;
      actor.rotation.set(0.08 * Math.sin(i), 0.041 * i, 0.08 * Math.cos(i));
      actor.scale.set(1.04, 0.91, 1.23);
      bone.position.set(0.24, h, 0.13);
      bone.rotation.set(Math.sin(i) * 0.53, i * 0.72, 0.48 * Math.sin(i * 0.71));
      const before = bone.quaternion.clone();
      Art.motion.stopAtGround(actor, bone, 0.033);
      return { q: bone.quaternion, changed: !before.equals(bone.quaternion) };
    };
  }
  const detailed = limb(true),
    field = limb(false);
  let changed = 0;
  for (let i = 0; i < 160; i++) {
    const a = detailed(i),
      b = field(i);
    check(a.q.equals(b.q), "different floor solution at " + i);
    if (b.changed) changed++;
  }
  check(changed > 10 && changed < 150, "missed ground or airborne checks");
  Art.configure(true);
  Art.detail = "fast";
  const s = Frost.initial(0);
  s.wins = [3, 3, 3];
  const g = new Frost.World(
    s,
    () => {},
    () => 0.5,
  );
  check(g.enter(2, 2), "unable to enter");
  g.wave = 1;
  g.enemies = [];
  g.spawn();
  const view = Object.assign(Object.create(FrostView.prototype), {
    game: g,
    t: 0,
    feedback: 1,
    quality: "fast",
    software: true,
    units: new Map(),
    scene: new T.Scene(),
    treads: { contact() {} },
    timed() {},
    camera: new T.PerspectiveCamera(),
  });
  const inv = new T.Matrix4(),
    local = new T.Matrix4();
  let vertices = 0,
    frames = 0,
    poses = 0,
    full = 0,
    fast = 0;
  const sample = () => {
    for (const actor of view.units.values()) {
      const sf = actor.userData.hitSurface;
      if (!sf) continue;
      const { position, normal } = sf.geom.attributes;
      inv.copy(actor.matrixWorld).invert();
      const x = position.array,
        y = normal.array;
      let next = 0,
        first = 0;
      for (const part of sf.parts) {
        const { joint, offset, p, n } = part;
        check(p !== x && n !== y && p.length === n.length, "bind channels alias the moving skin");
        check(offset === next && part.indexStart === first, "gap in a merged surface");
        next += p.length;
        first += part.indexCount;
        const a = local.multiplyMatrices(inv, joint.matrixWorld).elements;
        for (let j = 0, k = offset; j < p.length; j += 3, k += 3) {
          for (let d = 0; d < 3; d++) {
            const U = p[j] * a[d] + p[j + 1] * a[d + 4] + p[j + 2] * a[d + 8] + a[d + 12];
            const N = n[j] * a[d] + n[j + 1] * a[d + 4] + n[j + 2] * a[d + 8];
            check(
              x[k + d] === Math.fround(U) && y[k + d] === Math.fround(N),
              "position or normal drifted from joint",
            );
          }
          vertices++;
        }
      }
      check(next === x.length && first === sf.geom.index.count, "missing contact triangles");
    }
  };
  const collected = new Set(),
    draws = [];
  let disposed = 0;
  function testPick(surface) {
    const { draw, geom } = surface;
    draws.push(draw);
    const point = new T.Vector3(),
      axis = point.clone(),
      origin = axis.clone();
    const triangle = new T.Triangle();
    for (let f = 0; f < geom.index.count; f += 3) {
      const id = (k) => geom.index.getX(f + k);
      triangle.setFromAttributeAndIndices(geom.attributes.position, id(0), id(1), id(2));
      if (triangle.getArea() > 1e-5) break;
    }
    triangle.getMidpoint(point).applyMatrix4(draw.matrixWorld);
    triangle.getNormal(axis).transformDirection(draw.matrixWorld);
    origin.copy(point).addScaledVector(axis, 0.34);
    const ray = new T.Raycaster(origin, axis.negate(), 0, 1);
    let prior;
    for (const detail of ["fine", "auto", "fast"]) {
      Art.contours.choose(draw, detail);
      const g = draw.geometry;
      if (!collected.has(g)) {
        collected.add(g);
        g.addEventListener("dispose", () => disposed++);
      }
      const a = g.index.array;
      check(a.buffer.byteLength === a.byteLength, "view retains the whole scratch buffer");
      check(g.attributes.position === geom.attributes.position, "display skin diverged from contact surface");
      const hits = ray.intersectObject(draw, false);
      check(draw.geometry === g && hits.length > 0, "picking left the wrong detail active");
      const sample = hits.map((h) => h.faceIndex + "@" + h.distance).join(",");
      if (prior) check(sample === prior, "low detail changed a raycast");
      prior = sample;
    }
  }
  const times = [];
  const start = performance.now();
  view.poseUnits();
  const build = performance.now() - start;
  check(view.units.size >= 7, "wave too small");
  const visible = () => {
    let n = 0;
    for (const actor of view.units.values()) n += actor.userData.hitSurface?.draw.geometry.index.count || 0;
    return n;
  };
  for (const actor of view.units.values()) if (actor.userData.hitSurface) testPick(actor.userData.hitSurface);
  fast = visible();
  const restore = Art.contours.photo(view.scene);
  full = visible();
  check(full > fast, "inspection did not restore the full draw");
  restore();
  check(fast === visible(), "failed to restore combat detail");
  for (let i = 0; i < 185 && !g.result; i++) {
    g.step(1 / 60);
    view.t = g.time;
    const now = performance.now();
    view.poseUnits();
    times.push(performance.now() - now);
    poses += view.units.size;
    frames++;
    if (i % 46 === 0) sample();
  }
  check(frames > 150 && poses > 1000 && vertices > 100000, "missing actors or invalid pose");
  times.sort((a, b) => a - b);
  const ms = (t) => Math.round(t * 100) / 100;
  Art.release(view.scene);
  check(disposed === collected.size, "an alternate geometry leaked or was released twice");
  for (const draw of draws) {
    const g = draw.geometry;
    Art.contours.choose(draw, "fine");
    check(draw.geometry === g, "released draw retained display records");
  }
  return {
    frames,
    poses,
    vertices,
    disposed,
    fast: fast / 3,
    full: full / 3,
    buildMs: ms(build),
    medianMs: ms(times[Math.floor(times.length / 2)]),
  };
}
run(inspect, "Verified moving surfaces in a seven-enemy wave").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
