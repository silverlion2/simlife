"use strict";
// Real geometry and production street queries. No renderer, network or clock.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model"),
  Q = require("../../js/frost/company"),
  P = require("../../js/frost/footways");
const D = require("../../js/frost/dispatches"),
  B = require("../../js/frost/ballads");
const root = path.resolve(__dirname, "../..");
const canvas = () => ({
  getContext: () =>
    new Proxy(
      {
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    ),
});
const context = vm.createContext({
  AbortController,
  console,
  Frost: F,
  FrostCompany: Q,
  FrostFootways: P,
  document: { createElement: canvas },
  FrostCivic: require("../../js/frost/civic"),
  FrostWatch: require("../../js/frost/watch"),
  FrostNeighbors: require("../../js/frost/neighbors"),
});
const files = [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "patina",
    "obelisk",
    "town",
    "workshop",
    "automata",
    "joinery",
    "picket",
    "smith",
    "patrol",
    "seasonal",
    "land",
    "traffic",
    "promenade",
  ].map((n) => "js/frost/" + n),
];
for (const file of files)
  vm.runInContext(fs.readFileSync(path.join(root, file + ".js"), "utf8"), context, { filename: file });
const { Art, T, Street } = vm.runInContext("({Art,T:Art.T,Street:FrostPromenade})", context);
const R = Art.picket;
const hall = (site = 9) => ({
  site,
  turn: 1,
  style: 0,
  type: 6,
  ornament: 0,
  level: 1,
  skin: 3,
  joinery: [1, 2, 3, 1, 2],
});
function veteran() {
  const s = F.initial(0);
  s.party = 5;
  s.laps = 225;
  s.company.wins.fill(38);
  s.company.active = [3, 4, 5];
  s.company.rank.fill(3);
  s.company.pennants.fill(5);
  s.company.banner = 1;
  s.buildings.push(hall());
  return s;
}
function budget(item) {
  let calls = 0,
    tris = 0;
  item.traverse((m) => {
    if (!m.isMesh || m.material.transparent) return;
    calls++;
    tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
  });
  return { calls, tris };
}

test("a marked barracks lends a stable seal to the squad without altering any paid bonus", () => {
  const empty = F.initial(0);
  assert.equal(Q.badge(empty), 0);
  assert.equal(Q.headquarters(empty), null);
  const s = veteran(),
    g = new F.World(s),
    a = s.company;
  const plain = { ...hall(8), level: 3, joinery: undefined };
  s.buildings.push(plain);
  assert.equal(Q.headquarters(s).site, 9);
  assert.equal(Q.badge(s), 9);
  const second = { ...hall(7), level: 2, joinery: [0, 0, 0, 2, 1] };
  s.buildings.push(second);
  assert.equal(Q.badge(s), 6);
  s.buildings.find((b) => b.site === 9).level = 2;
  s.buildings.reverse();
  assert.equal(Q.headquarters(s).site, 7);
  assert.equal(Q.badge(s), 6);
  const sample = B.chapter(s, 0),
    stats = Q.bonus(s);
  assert.equal(sample.state.badge, 6);
  assert.equal(g.advance(Math.ceil(1000 * g.period)), 1);
  const entry = D.read(g).latest;
  assert.equal(D.frame(entry, 0).state.badge, 6);
  second.joinery[3] = 3;
  assert.equal(Q.badge(s), 7);
  assert.equal(sample.state.badge, 6);
  assert.equal(D.frame(entry, 0).state.badge, 6);
  assert.deepEqual(Q.bonus(s), stats);
  const before = JSON.stringify(s);
  const pole = Art.traffic.standard(a, Q.badge(s));
  assert.equal(pole.userData.badge, 7);
  const charge = budget(pole);
  assert(charge.calls <= 5 && charge.tris <= 6000);
  for (const t of [0, 0.21, 17, 120]) pole.userData.wind(t);
  assert.equal(JSON.stringify(s), before);
  Art.release(pole);
});
test("all eight squads and both specialities fit the old pike stand on either quality path", () => {
  const s = veteran(),
    a = s.company,
    variants = new Set();
  for (const software of [true, false]) {
    Art.configure(software);
    for (let n = 0; n < 8; n++) {
      a.active = [0, 1, 2].map((i) => i + 3 * ((n >> i) & 1));
      a.formation = n % 4;
      for (const trait of [0, 1]) {
        a.trait.fill(trait);
        variants.add(R.stamp(s));
        const before = JSON.stringify(s),
          rack = R.display(hall(), s);
        const { calls, tris } = budget(rack);
        assert(calls <= 4 && tris < 4300);
        assert.deepEqual([...rack.userData.line], Q.line(s));
        rack.position.set(0, 0, 0);
        const box = new T.Box3().setFromObject(rack, true);
        assert(box.min.x > -0.72 && box.max.x < 0.72);
        assert(box.min.y >= 0 && box.max.y < 3.04);
        assert(box.min.z > -0.198 && box.max.z < 0.198);
        assert.equal(JSON.stringify(s), before);
        Art.release(rack);
      }
    }
  }
  assert.equal(variants.size, 16);
});
test("the five original pikes give way once, and changing the roster refreshes only its display", () => {
  Art.configure(true);
  const s = F.initial(0),
    b = hall();
  s.buildings.push(b);
  const v = {
    game: { s, town: true },
    planSignature: "old",
    houses: new T.Group(),
    gl: { shadowMap: {} },
    water: { key: "old" },
  };
  const house = Art.house(b, { companyState: s });
  v.houses.add(house);
  const gear = () => house.children.filter((o) => o.userData.picketDisplay);
  const old = gear()[0];
  assert.equal(old.name, "长枪架");
  assert.equal(R.stamp(s), 0);
  R.refresh(v);
  assert.equal(R.scenery(v), "old");
  s.company.wins[0] = Q.goals[0];
  s.laps = Q.goals[0];
  R.refresh(v);
  assert.equal(old.parent, null);
  assert.equal(gear().length, 1);
  assert.deepEqual([...gear()[0].userData.line], [0]);
  assert.match(R.describe(v, 2)[0], /后援空位/);
  assert.notEqual(R.scenery(v), "old");
  assert(v.gl.shadowMap.needsUpdate);
  assert.equal(v.water.key, "");
  const first = gear()[0],
    key = R.scenery(v);
  s.tick = 0.43;
  s.laps += 30;
  s.company.wins[0] += 30;
  s.company.loot[0] += 7;
  R.refresh(v);
  assert.equal(gear()[0], first);
  assert.equal(R.scenery(v), key);
  s.party = 5;
  s.company.rank.fill(3);
  for (const [field, id, val] of [
    ["active", 4],
    ["trait", 4, 1],
    ["formation", 2],
  ]) {
    const current = gear()[0],
      previous = R.scenery(v);
    assert(Q.choose(v.game, field, id, val));
    const copied = JSON.stringify(s);
    R.refresh(v);
    R.refresh(v);
    assert.equal(gear().length, 1);
    assert.notEqual(gear()[0], current);
    assert.equal(current.parent, null);
    assert.notEqual(R.scenery(v), previous);
    assert.equal(JSON.stringify(s), copied);
  }
  const fixed = R.scenery(v);
  s.paused = true;
  R.refresh(v);
  assert.notEqual(R.scenery(v), fixed);
  assert.match(R.describe(v, 4)[1], /休整/);
  const siege = Art.house(b, { companyState: s, shuttered: true });
  assert(!siege.children.some((o) => o.userData.picketDisplay));
  Art.release(siege);
  Art.release(v.houses);
});
test("eye-level sight clears an occluding planter but not a wall, without changing feet or other prompts", () => {
  const make = (sight) => {
    const m = P.make(null, sight);
    const i = [0, 1, 2, 0, 2, 3];
    for (const [x, h] of [
      [-3, 1.112],
      [3, 2.7],
    ]) {
      const p = new Float32Array([-1, 0, 0, 1, 0, 0, 1, h, 0, -1, h, 0]);
      m.mesh(p, i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1]);
    }
    m.block(0, 0, 0.54, 0.64);
    return m.finish();
  };
  const old = make(false),
    grid = make(true);
  assert.deepEqual(old, grid);
  for (const x of [-3, 0, 3]) {
    const from = { x, z: 1.333 },
      to = { x, z: -1.76 };
    assert(!P.clear(grid, x, 0));
    assert(!P.visible(grid, from, to));
    assert(!P.sight(old, from, to));
    assert.equal(P.sight(grid, from, to), x < 0);
  }
});
test("all nineteen plots and four facings have a clear, selectable street view of every occupied slot", () => {
  Art.configure(true);
  const s = veteran(),
    v = { game: { s, town: true, hall: 4 }, landscape: new T.Group(), gl: { shadowMap: {} } };
  const terrain = Art.terrain(-1, false);
  v.water = terrain.userData.water;
  v.gate = Art.gate();
  v.standard = Art.traffic.standard(s.company, Q.badge(s));
  v.standard.position.set(0.933, 0.065, -3.295);
  v.standard.rotation.y = 0.285;
  s.civic.open = true;
  s.civic.paving.fill(1);
  s.civic.works.fill(1);
  s.civic.festival = 1;
  const active = new T.Group();
  v.landscape.add(v.gate, terrain, active);
  let count = 0;
  try {
    for (let turn = 0; turn < 4; turn++) {
      s.buildings = F.plots.map((_, site) => ({
        ...hall(site),
        turn,
        style: site % 3,
        ornament: site % 4,
        skin: site % 4,
        level: 3,
      }));
      const homes = s.buildings.map((b) => Art.house(b, { companyState: s }));
      active.add(...homes, Art.traffic.streets(v.game), Art.grove(s.buildings, turn));
      const grid = Street.survey(v);
      for (const [site, h] of homes.entries()) {
        // Stress all sites at once but ask for the lens of one at a time.
        v.houses = { children: [h] };
        const w = (v.stroll = { grid, place: 0, camera: new T.PerspectiveCamera() });
        for (const id of s.company.active) {
          const label = [site, turn, id].join("/");
          assert(Street.inspectPicket(v, id), label);
          assert(P.clear(grid, w.x, w.z));
          assert(Number.isInteger(w.fov) && w.fov >= 54 && w.fov <= 79);
          let current = null;
          R.find(v, (p, hit, d, bias, margin) => {
            if (P.sight(grid, w, p, margin) && Math.hypot(p.x - w.x, p.z - w.z) < d) current = hit;
          });
          assert.equal(current?.picket, id, label);
          assert.equal(current?.site, site, label);
          assert(R.describe(v, id)[0].includes(Q.party[id].name));
          Street.rotate(w, Math.PI, 0);
          assert.equal(w.station, false);
          R.find(v, () => assert.fail("rear-facing hint " + label));
          count++;
        }
      }
      for (const child of [...active.children]) Art.release(child);
    }
    assert.equal(count, F.plots.length * 4 * 3);
  } finally {
    Art.release(v.landscape);
    Art.release(v.standard);
  }
});

test("three forthcoming signs use the old clearances; only a change of destination order rebuilds the display", () => {
  const s = veteran(),
    g = new F.World(s),
    I = Q.itinerary;
  s.paused = false;
  g.setRoute(2);
  s.tick = 0.5;
  const empty = R.stamp(s);
  const seen = new Set();
  for (const home of [0, 1, 3]) {
    const arms = [0, 1, 3].filter((i) => i !== home);
    for (let n = 0; n <= 2; n++) {
      assert(I.sign(g, home, [[2, 8], ...arms.slice(0, n).map((i) => [i, 5])]));
      const key = R.stamp(s);
      seen.add(key);
      assert.notEqual(key, empty);
      assert.equal(I.trail(s), arms.slice(0, n).join("") + home);
      for (const software of [true, false]) {
        Art.configure(software);
        const rack = R.display(hall(), s);
        assert.equal(rack.userData.trail, I.trail(s));
        const b = budget(rack);
        assert(b.calls <= 4 && b.tris < 4300, JSON.stringify(b));
        rack.position.set(0, 0, 0);
        const box = new T.Box3().setFromObject(rack, true);
        assert(
          box.min.x > -0.72 &&
            box.max.x < 0.72 &&
            box.min.y >= 0 &&
            box.max.y < 3.04 &&
            box.min.z > -0.198 &&
            box.max.z < 0.198,
        );
        Art.release(rack);
      }
      g.advance(s.time + Math.ceil(g.period * 1000));
      assert.equal(R.stamp(s), key);
      assert(I.stop(s));
      assert.equal(R.stamp(s), empty);
    }
  }
  assert.equal(seen.size, 9);
});
