"use strict";
// Run identical practice attacks with and without SIMD. Check every
// component, including signed zero when the actor's normal is vertical.
const inspect = require("./hallmark-rigs");
async function verify() {
  await Art.ready();
  const ensure = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const factory = Art.poseStream;
  ensure(typeof factory === "function", "missing field pose kernel");
  const totals = {
    frames: 0,
    actors: 0,
    components: 0,
    dents: 0,
    faces: 0,
    bends: 0,
    contacts: 0,
    recovery: 0,
    rigidParts: 0,
    batches: 0,
  };
  // Audit the actual kernel boundary. One invocation may contain a
  // mixture of finishes, but never two pivots or a temporarily bent part.
  function measured(length, parts, face) {
    const stream = factory(length, parts, face);
    ensure(stream, "field pose kernel unavailable");
    const place = stream.apply;
    const at = new Map(parts.filter((part) => part.p.length).map((part) => [part.offset, part]));
    const rigid = (part) => part.p.buffer === stream.buffer && part.n.buffer === stream.buffer;
    stream.apply = (matrix, start, count) => {
      const first = at.get(start);
      ensure(first && count > 0, "invalid rigid range");
      let i = start;
      while (i < start + count) {
        const part = at.get(i);
        ensure(part?.joint === first.joint && rigid(part), "mixed joint or bent surface");
        totals.rigidParts++;
        i += part.p.length;
      }
      ensure(i === start + count, "partial rigid part");
      const next = at.get(i);
      ensure(next?.joint !== first.joint || !rigid(next), "split rigid batch");
      totals.batches++;
      place(matrix, start, count);
    };
    return stream;
  }
  function create(id, fast, software) {
    let view,
      impacts = 0;
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "contact") {
          const point = FrostFX.surface.resolve(view, p);
          ensure(point?.facet, "hit has no facet " + id);
          impacts++;
        }
      },
      () => 0.594,
    );
    g.s.wins[0] = 1;
    FrostArsenal.refit(g, 0, id, 4);
    if (id === 3) ensure(FrostArsenal.temper(g, 0, "head", 1), "no bodkin");
    ensure(FrostFencing.practice(g, 1, 0), "practice");
    const e = g.enemies[0],
      h = g.h;
    g.intro = 0;
    Object.assign(e, { x: 0, z: 0, angle: 0, strain: 0 });
    Object.assign(h, { x: 0, z: 2.24, angle: Math.PI, combo: 2 });
    g.sight = e;
    const look = { ...FrostLikeness.base, helm: id % 2, hair: id };
    Art.configure(software);
    let hero, guard;
    try {
      Art.poseStream = fast ? measured : null;
      hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide, { likeness: look }));
      guard = Art.contours.actor(() => Art.warrior(0, 1));
    } finally {
      Art.poseStream = factory;
    }
    const scene = new THREE.Scene();
    scene.add(hero, guard);
    for (const [m, u] of [
      [hero, h],
      [guard, e],
    ]) {
      m.userData.pose(u, 0.032);
      const skin = m.userData.hitSurface;
      const buffer = skin.geom.attributes.position.array.buffer;
      ensure((buffer === skin.geom.attributes.normal.array.buffer) === fast, "pose path " + id);
      if (fast) {
        ensure(
          buffer.byteLength < 96 * 65536 && skin.parts.some((p) => p.p.buffer === buffer),
          "invalid bound buffer",
        );
        const rig = m.userData;
        if (rig.expression) totals.faces++;
      }
      totals.actors++;
    }
    view = {
      game: g,
      hero,
      impactId: 0,
      quality: "fine",
      units: new Map([[e, guard]]),
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
        scene.add(o);
      },
    };
    const skin = guard.userData.hitSurface;
    const original = hero.userData.hitSurface.parts.map((p) => p.p);
    g.use(0, e);
    function step(j) {
      if (j === 37 && skin.wear) FrostFX.wear.clear(guard);
      if (j < 37) g.step(1 / 60);
      const pose = FrostFencing.pose(g);
      if (j >= 37) Object.assign(pose, { walk: j * 0.083, angle: j * 0.06, guard: 1, swing: 0 });
      hero.userData.pose(pose, j / 60 + 0.032);
      guard.userData.pose(e, j / 60 + 0.032);
      if (!fast) return;
      if (id === 3 && hero.userData.hitSurface.parts.some((p, k) => p.p !== original[k])) totals.bends++;
      if (skin.wear?.deformed?.size > 0) totals.dents++;
      if (impacts && !skin.wear && j >= 37) totals.recovery++;
      if (j === 36) totals.contacts += impacts;
    }
    return { step, hero, guard, scene };
  }
  for (let id = 0; id < 7; id++) {
    const a = create(id, false, !!(id % 2)),
      b = create(id, true, !!(id % 2));
    const pairs = [];
    for (const which of ["hero", "guard"]) {
      const x = a[which].userData.hitSurface.geom.attributes;
      const y = b[which].userData.hitSurface.geom.attributes;
      for (const key of ["position", "normal", "color"]) {
        ensure(x[key].count === y[key].count, "mismatched " + key);
        const bits = (a) => new Uint32Array(a.buffer, a.byteOffset, a.length);
        pairs.push({ which, key, x: bits(x[key].array), y: bits(y[key].array) });
      }
    }
    for (let j = 0; j < 52; j++) {
      a.step(j);
      b.step(j);
      for (const { which, key, x, y } of pairs) {
        for (let n = 0; n < x.length; n++)
          if (x[n] !== y[n]) throw Error([which, key, id, j, n, x[n], y[n]].join(" "));
        totals.components += x.length;
      }
      totals.frames++;
    }
    Art.release(a.scene);
    Art.release(b.scene);
  }
  ensure(totals.actors === 28 && totals.contacts >= 7 && totals.faces === 3, "incomplete training set");
  ensure(totals.bends && totals.dents && totals.recovery, "missing bow or fitted armour deformation");
  ensure(totals.batches > 0 && totals.rigidParts > totals.batches * 2, "missing joint batches");
  return totals;
}
inspect(verify, "Verified scalar and SIMD poses bit for bit").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
