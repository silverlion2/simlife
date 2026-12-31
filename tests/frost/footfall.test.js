"use strict";
// The street tests already check contact height. A stationary ankle
// above the right Y can still skid across the cobbles in a tight turn.
// Follow the same point on the sole in two consecutive camera frames.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model");
const drawing = new Proxy({
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  createRadialGradient: () => ({ addColorStop() {} }),
}, { get: (o, k) => o[k] ?? (() => {}) });
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostCivic: require("../../js/frost/civic"),
  FrostBorough: require("../../js/frost/borough"),
  FrostWatch: require("../../js/frost/watch"),
  FrostStitch: require("../../js/frost/stitch"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: { createElement: () => ({ getContext: () => drawing }) },
});
for (const name of [
  "three", "daylight", "art", "contours", "smith", "townsfolk", "visage", "patina",
  "town", "workshop", "patrol", "traffic", "handcarts", "streetcraft", "citizens",
  "curtain-art", "faience", "parcels", "procession",
]) {
  const file = name === "three" ? "vendor/three-180.min.js" : "js/frost/" + name + ".js";
  const filename = path.resolve(__dirname, "../..", file);
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const A = vm.runInContext("Art", ctx), T = A.T;
// Retain the shoe pivots returned to each production actor without
// exporting any test-only state from the game.
const feet = new WeakMap();
for (const name of ["walker", "teamster"]) {
  const build = A.streetcraft[name];
  A.streetcraft[name] = (root, ...args) => {
    const rig = build(root, ...args);
    feet.set(root, rig.legs);
    return rig;
  };
}
function soles(actor) {
  actor.updateWorldMatrix(true, true);
  const close = actor.userData.approach;
  const legs = close?.root.visible ? close.legs ?? feet.get(close.root) : feet.get(actor);
  assert(legs[1].shoe.position.x - legs[0].shoe.position.x > 0.15, "crossed ankles");
  return legs.map(({ shoe, knee }) => {
    assert(Math.abs(knee.upper.scale.y - 1) < 0.00001 && Math.abs(knee.lower.scale.y - 1) < 0.00001);
    const v = new T.Vector3(0, -0.098, 0).applyMatrix4(shoe.matrixWorld);
    assert(Number.isFinite(v.x + v.y + v.z));
    return v;
  });
}
function measure() {
  const totals = new Map();
  let last = null;
  return {
    add(actor, bucket, hz) {
      const next = soles(actor);
      if (last && bucket) {
        for (let i = 0; i < 2; i++) {
          // Heel-only and toe-only contacts are allowed to rock.
          const a = last[i], b = next[i];
          if (Math.max(a.y, b.y) - actor.position.y > 0.0025 * actor.scale.y) continue;
          const slip = Math.hypot(a.x - b.x, a.z - b.z) * hz;
          if (!totals.has(bucket)) totals.set(bucket, []);
          totals.get(bucket).push(slip);
        }
      }
      last = next;
    },
    check(key, count, limit) {
      const values = totals.get(key) ?? [];
      assert(values.length >= count, key + " contacts " + values.length);
      const average = values.reduce((s, v) => s + v, 0) / values.length;
      assert(average < limit, key + " planted sole speed " + average + " m/s");
    },
  };
}
const way = [{ x: -9, z: 4 }, { x: -9, z: 1 }, { x: -6, z: 1 }];
const porter = (lane, size) => A.residents.porter({ kind: "wheat", speed: 1.281, way, lane }, 3, size);

test("porters sidestep on the corner and back around their load in both districts", () => {
  for (const size of [1, 0.709]) {
    const actor = porter(size === 1 ? 0.21 : 0.491, size);
    assert.equal(actor.scale.z, size);
    const start = soles(actor);
    const { walk, haul } = actor.userData;
    walk(0);
    for (const [i, v] of soles(actor).entries()) assert(v.distanceTo(start[i]) < 0.00001);
    const first = haul.cycle - haul.tick;
    const probe = {};
    let builds = 0;
    const sections = haul.sections;
    haul.sections = (visit) => { builds++; sections(visit); };
    // Installing paving after assembly cannot move an inland route.
    const street = new T.Group();
    street.userData.paving = {};
    street.add(actor);
    for (const hz of [30, 60, 120]) {
      const sample = measure();
      let prior = 0;
      for (let i = 0; i < haul.cycle * hz / 2; i++) {
        const time = first + i / hz;
        haul.probe(time, probe);
        walk(time, null, 1 / hz);
        assert.equal(actor.position.x, probe.x);
        assert.equal(actor.position.z, probe.z);
        const turning = Math.abs(haul.heading - prior) * hz > 0.32;
        const key = haul.pivot > 0 && haul.pivot < 1 ? "depot" : turning ? "corner" : "street";
        sample.add(actor, key, hz);
        prior = haul.heading;
      }
      sample.check("street", hz, 0.13);
      sample.check("corner", hz * 0.13, 0.32);
      sample.check("depot", hz * 0.32, 0.43);
    }
    assert.equal(builds, 0, "same route through restarts and clock seeks");
    A.release(street);
  }
});

test("a crew samples only the current leg and reuses both sides of a quay edit", () => {
  const street = new T.Group(), actor = A.residents.porter({ kind: "wheat", nodes: [8, 16, 18, 10] }, 0);
  street.add(actor);
  const { walk, haul: m } = actor.userData, origin = m.cycle - m.tick;
  assert.equal(actor.scale.z, 1);
  assert(m.waterfront);
  const sections = m.sections, point = {};
  let builds = 0, calls = 0;
  const active = new Set();
  m.sections = (visit) => {
    builds++;
    sections((start, end, sample) => visit(start, end, (t, probe) => {
      calls++;
      active.add(start);
      return sample(t, probe);
    }));
  };
  let at = 0, best = Infinity;
  for (let j = 1; j < 512; j++) {
    const t = m.cycle * j / 1024;
    m.probe(origin + t, point);
    const d = Math.hypot(point.x + 0.5885 * point.sin - 11.4, point.z + 0.5885 * point.cos - 16.7);
    if (d < best) {
      best = d;
      at = t;
    }
  }
  assert(best < 0.35);
  function stamp(side, size = 0.927, tick = at) {
    // A new mesh need not change either kerb. Only an obstruction
    // reaching into a passing lane changes its horizontal clearance.
    street.userData.paving = Object.assign(() => 0, {
      high: (x) => side && (x - 11.4) * side > -0.119 ? 0.831 : 0.088,
    });
    actor.scale.setScalar(size);
    walk(origin + tick);
    return soles(actor);
  }
  const open = stamp(0), first = calls;
  assert(first > 0);
  assert.equal(active.size, 1);
  stamp(0);
  assert.equal(calls, first, "new masonry with the same clearance");
  stamp(0, 0.927, m.cycle / 2 + at);
  assert.equal(active.size, 2, "outward samples cannot stand in for the return leg");
  assert.equal(builds, 1);
  const closed = stamp(1), both = calls;
  assert.equal(builds, 2);
  assert(closed[0].distanceTo(open[0]) > 0.09);
  for (const [side, previous] of [[0, open], [1, closed]]) {
    for (const [i, v] of stamp(side).entries()) assert(v.distanceTo(previous[i]) < 0.00001);
    assert.equal(calls, both, "undo and redo reuse the same footprints");
  }
  stamp(1, 0.709);
  assert.equal(builds, 3, "changing scale needs a fresh route");
  for (const [i, v] of stamp(1).entries()) assert(v.distanceTo(closed[i]) < 0.00001);
  assert.equal(builds, 3);
  for (const [i, v] of stamp(0).entries()) assert(v.distanceTo(open[i]) < 0.00001);
  assert.equal(builds, 4, "the oldest approach was evicted");
  A.release(street);
});

test("retained quay deliveries step over the actual raised tiles and settle again on plain paving", () => {
  const { FrostBorough: B, FrostCivic: C, FrostStitch: W } = ctx;
  const game = new F.World(F.initial(0));
  assert(C.develop(game, B.quote(game.s, B.settlement())));
  const tiles = game.s.civic.south.tiles, road = tiles.find((t) => t.at === B.gate + B.width);
  const centre = B.point(road.at), life = A.procession.newLife(), probe = {};
  function update() {
    const net = B.network(tiles), work = B.crew(net, C.roster(game.s).free);
    life.userData.update(net, work, -1, new Set(work.stages.map((s) => s.t.at)), 4);
    return life.children.find((p) => p.userData.line?.path.includes(road.at));
  }
  const actor = update(), u = actor.userData, m = u.haul;
  const plain = m.cycle, designs = B.architect.families.street.designs.map((d) => d[1]);
  designs.push(B.architect.decorate(designs[2], W.samples[1]));
  m.rate = 1;
  for (const [index, craft] of designs.entries()) {
    road.craft = craft;
    road.r = index === 2 ? 1 : 0;
    assert.equal(update(), actor, "decoration does not replace an active crew");
    assert.equal(m.cycle, plain);
    const model = A.parcels.fitting(road);
    model.rotation.y = road.r * Math.PI / 2;
    const height = A.residents.paving(model);
    let contacts = 0;
    function contact(v) {
      const x = v.x - centre.x, z = v.z - centre.z;
      if (Math.max(Math.abs(x), Math.abs(z)) > 1.24) return;
      const h = height(x, z);
      assert(h >= 0.029 && h < 0.08);
      const gap = v.y - A.parcels.worldY - h;
      assert(gap >= -0.006, "boot or wheel in the inlay " + index + ": " + gap);
      if (gap < 0.011) contacts++;
    }
    let y;
    u.study = index === designs.length - 1;
    for (let n = 0; n < m.cycle * 30; n++) {
      const t = n / 30;
      m.probe(t, probe);
      if (Math.abs(probe.z - centre.z) > 2.57) {
        y = undefined;
        continue;
      }
      u.walk(t, u.study ? centre : null);
      assert.equal(actor.position.x, probe.x);
      assert.equal(actor.position.z, probe.z);
      if (y != null) assert(Math.abs(actor.position.y - y) < 0.01, "chassis jerk on " + index);
      y = actor.position.y;
      for (const v of soles(actor)) contact(v);
      for (const d of [-1, 1])
        contact(new T.Vector3(d * 0.426, 0.001, 1.255).applyMatrix4(actor.matrixWorld));
    }
    assert(contacts > 70, "ground contact " + index);
    A.release(model);
  }
  delete road.craft;
  assert.equal(update(), actor);
  assert.equal(life.userData.quayStones, null);
  A.release(life);
});

test("switching to a close driver or seeking across a hairpin preserves the footprints and both grips", () => {
  const actor = A.residents.porter({ kind: "wheat", way: [...way, way[1], way[0]] }, 3);
  const u = actor.userData, m = u.haul;
  const visitor = { x: -7, z: 2 };
  const first = m.cycle - m.tick;
  const points = [];
  m.sections((a, b) => points.push(a + (b - a) * 0.412));
  assert(points.length >= 6, "both directions and the in-lane hairpin");
  for (const at of points.reverse()) {
    const time = first + at;
    u.study = false;
    u.walk(time);
    const far = soles(actor);
    u.walk(time + 1.8);
    u.study = true;
    u.walk(time, visitor);
    const near = soles(actor);
    for (const [i, arm] of u.approach.arms.entries()) {
      assert(far[i].distanceTo(near[i]) < 0.00001);
      const grip = new T.Vector3(i ? 0.234 : -0.234, 0.795, 0.251);
      assert(arm.glove.position.distanceTo(grip) < 0.00001);
      assert(arm.shoulder.distanceTo(arm.wrist) < arm.elbow.a + arm.elbow.b);
    }
  }
  A.release(actor);
});

test("yielding at a crossing lowers the moving shoe without shifting the crew to a depot stance", () => {
  const actor = porter(0.491);
  actor.scale.setScalar(0.709);
  const { walk, haul } = actor.userData;
  const first = haul.cycle - haul.tick;
  let lifts = 0;
  for (let i = 1; i < 25; i++) {
    const time = first + i / 7;
    haul.rate = 1;
    walk(time);
    const before = soles(actor);
    const distance = haul.distance;
    haul.rate = 0;
    walk(time);
    const still = soles(actor);
    assert.equal(haul.distance, distance);
    for (let j = 0; j < 2; j++) {
      const a = before[j], b = still[j];
      assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.008);
      assert(Math.abs(b.y - actor.position.y) < 0.001);
      if (a.y - b.y > 0.024) lifts++;
    }
  }
  assert(lifts > 5);
  A.release(actor);
});

test("all six residents brace for a visitor behind them and return smoothly to their own beats", () => {
  const game = new F.World(F.initial(0));
  game.s.wins[0] = game.s.wins[1] = 1;
  game.s.buildings[0].level = 2;
  game.s.tide.tower = 1;
  const people = A.residents(game);
  // Flat street to separate horizontal skid from the six north steps.
  people.userData.cobbles = () => 0;
  const residents = people.children.filter((o) => o.userData.neighbor != null);
  assert.equal(residents.length, 6);
  for (const hz of [30, 60, 120]) {
    const sample = measure();
    for (const actor of residents) {
      const { walk } = actor.userData;
      const frame = 1 / hz;
      for (let j = 0; j < hz; j++) walk(j * frame, null, frame);
      const at = actor.position.clone(), heading = actor.rotation.y;
      const guest = { x: at.x - 1.93 * Math.sin(heading), z: at.z - 1.93 * Math.cos(heading) };
      sample.add(actor, null, hz);
      for (let i = 0; i < hz * 3; i++) {
        const engaged = i < 2 * hz;
        walk(1 + i * frame, engaged ? guest : null, frame);
        if (engaged) assert(actor.position.distanceTo(at) < 0.00001);
        sample.add(actor, i < hz ? "turn" : engaged ? "rest" : "depart", hz);
      }
    }
    sample.check("turn", 2 * hz, 0.31);
    sample.check("rest", 7 * hz, 0.075);
    sample.check("depart", 1.4 * hz, 0.33);
  }
  A.release(people);
});
