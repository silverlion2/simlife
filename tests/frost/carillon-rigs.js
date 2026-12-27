"use strict";
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const ensure = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const C = Art.carillon,
    T = THREE,
    K = FrostKnell;
  const s = Frost.initial(0),
    b = s.saga.bells;
  const view = { game: { s }, landscape: new T.Group(), t: 1, feedback: 1, stroll: { x: 23, z: 0 } };
  const shells = new Set();
  let vertices = 0,
    sounded = 0,
    frames = 0,
    gap = Infinity,
    edge = Infinity,
    height = Infinity;
  for (let code = 0; code < 27; code++) {
    const have = new Set();
    for (let i = 0; i < 3; i++) {
      const n = Math.floor(code / 3 ** i) % 3;
      b.wins[i] = n ? 17 : 0;
      b.answered[i] = n === 2 ? 3 : 0;
      b.rank[i] = n ? 7 : 0;
      if (n) have.add(i);
    }
    const before = JSON.stringify(s);
    const stamp = C.stamp(s);
    ensure(!shells.has(stamp), "distinct recovery stamps");
    shells.add(stamp);
    const old = view.carillon;
    C.install(view);
    ensure(!C.changed(view) && !old?.live.parent, "stale hanging");
    const row = view.carillon;
    C.install(view);
    ensure(view.carillon === row, "unnecessary rebuild");
    if (!code) {
      ensure(!row && !C.lookout(view) && view.landscape.children.length === 0, "unearned peal");
      continue;
    }
    ensure(C.lookout(view) && view.landscape.children.length === 1, "one stand");
    const found = [];
    C.find(view, ({ x, z }, { bell }) => {
      found.push(bell);
    });
    ensure(found.join() === Array.from(have).join(), "unearned bell available");
    row.live.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.getAttribute("position");
      ensure(pos.array.every(Number.isFinite), "finite frame and shell");
      vertices += pos.count;
    });
    const geom = row.rack.userData.hitSurface.geom;
    const pos = geom.attributes.position;
    const still = pos.array.slice();
    const parts = row.rack.userData.hitSurface.parts;
    const ranges = row.bells.map((bell) => {
      const spans = [];
      for (const p of parts)
        for (let o = p.joint; o; o = o.parent) {
          if (o !== bell.node) continue;
          spans.push([p.offset, p.offset + p.p.length]);
          break;
        }
      ensure(spans.length >= 3, "including clapper");
      return spans;
    });
    view.t += 6;
    for (let i = 0; i < 3; i++) {
      const notes = [],
        note = (...args) => notes.push(args);
      ensure(C.pull(view, i, note) === have.has(i), "wrong cord");
      if (!have.has(i)) {
        ensure(!notes.length, "empty hook sounds");
        continue;
      }
      ensure(!C.pull(view, i, note), "repeated sound within lockout");
      ensure(
        notes.length === 7 && Math.abs(notes[2][0] - [191, 147, 223][i] * (b.answered[i] ? 1.31 : 1)) < 1e-8,
        "bronze spectrum",
      );
      ensure(C.prompt(view, i).includes(b.answered[i] ? K.regions[i].memory : "震碎铃甲"), "hearing");
      sounded++;
    }
    for (let j = 0; j <= 19; j++) {
      C.advance(view, view.t + j / 5);
      if (j === 1)
        ensure(
          pos.array.some((a, i) => Math.abs(a - still[i]) > 0.02),
          "frozen housing",
        );
      frames++;
      let prior = Infinity;
      for (const spans of ranges) {
        let l = Infinity,
          r = -Infinity;
        for (const [a, end] of spans)
          for (let k = a; k < end; k += 3) {
            const x = pos.array[k],
              y = pos.array[k + 1],
              z = pos.array[k + 2];
            if (!Number.isFinite(x + y + z)) throw Error("unstable swing");
            l = Math.min(l, x);
            r = Math.max(r, x);
            edge = Math.min(edge, 1.131 - Math.abs(x), 1.584 - Math.abs(z) - 1.299);
            height = Math.min(height, y);
          }
        gap = Math.min(gap, prior - r);
        prior = l;
      }
    }
    ensure(row.still && pos.array.every((a, i) => Math.abs(a - still[i]) < 0.00001), "rest");
    const version = pos.version;
    C.advance(view, view.t + 4);
    ensure(version === pos.version, "idle pier uploads");
    const id = row.bells[0].i;
    view.t += 12;
    ensure(C.prompt(view, id).includes("17 次"), "expired memory");
    view.feedback = 0;
    C.pull(view, id, () => {});
    C.advance(view, view.t + 0.21);
    ensure(
      pos.array.every((a, i) => Math.abs(a - still[i]) < 0.00001),
      "reduced motion",
    );
    view.feedback = 1;
    ensure(before === JSON.stringify(s), "sound changed save");
  }
  ensure(gap > 0.14 && height > 1.31 && edge > 0.02, "clearance " + [gap, height, edge]);
  b.wins.fill(0);
  b.answered.fill(0);
  b.rank.fill(0);
  C.install(view);
  ensure(!view.carillon && !view.landscape.children.length, "new campaign inherited stand");
  return { profiles: shells.size, vertices, frames, sounded, gap, height, edge };
}
run(inspect, "Pier").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
