"use strict";
// Exercise real Three meshes and the street's centimetre collision grid.
// Only the canvas texture context is replaced on a headless node runner.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  P = require("../../js/frost/footways"),
  V = require("../../js/frost/convoy");
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostCivic: C,
  FrostConvoy: V,
  FrostKnell: require("../../js/frost/knell"),
  FrostFootways: P,
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const name of [
  "vendor/three-180.min",
  ...["daylight", "art", "town", "harborlife", "carillon", "promenade", "land"].map((f) => "js/frost/" + f),
]) {
  const file = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  W = vm.runInContext("FrostPromenade", ctx),
  T = A.T,
  H = A.harborlife;
function scan(root) {
  root.updateMatrixWorld(true);
  const point = new T.Vector3(),
    bounds = new T.Box3();
  let draws = 0,
    triangles = 0;
  root.traverseVisible((o) => {
    if (!o.isMesh && !o.isSprite) return;
    draws++;
    if (o.isSprite || o.material.transparent) return;
    const g = o.geometry,
      p = g.attributes.position;
    triangles += g.index.count / 3;
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      assert(point.toArray().every(Number.isFinite));
      bounds.expandByPoint(point);
    }
  });
  return { draws, triangles, bounds };
}
function create() {
  const view = {
    scene: new T.Group(),
    landscape: new T.Group(),
    game: new F.World(F.initial(0)),
    gate: { userData: {} },
    lampScale: 1,
  };
  view.scene.add(view.landscape);
  return view;
}
// Rendering fixtures isolate the four phases, using the normal freight
// terms for each destination rather than a duplicate pricing formula.
function leg(i, phase = 3) {
  const l = {
    port: i,
    day: i,
    load: 3,
    tier: 1,
    mode: phase === 1 ? 2 : 0,
    pressure: 1,
    saved: -1,
    guard: 0,
    elapsed: 0,
  };
  const terms = V.terms(l);
  if (phase === 2) l.elapsed = terms.out;
  if (phase === 3) l.elapsed = terms.days;
  assert.equal(V.phase(l), phase);
  return l;
}
test("the harbour stays unchanged until open contracts exist, and emergency signals outrank inbound ships", () => {
  const v = create(),
    c = v.game.s.civic;
  H.update(v, 1);
  assert.equal(H.lookout(v), undefined);
  assert.equal(v.scene.children.length, 1);
  c.open = true;
  c.day = 15;
  c.convoy = V.initial();
  H.update(v, 1);
  assert.equal(v.scene.children.length, 1);
  const legs = (c.convoy.legs = Array.from({ length: 4 }, (_, i) => leg(i, i)));
  const saved = structuredClone(c);
  H.update(v, 1);
  const { slots, live } = v.harborlife;
  assert.equal(live.parent, v.scene);
  assert.equal(live.children.length, 4);
  assert.equal(H.lookout(v), H.berths[1].lookout);
  const poles = slots.map((q) => q.root);
  const light = slots[1].light.material.opacity;
  const docked = slots[3].boat.position.clone();
  for (let i = 0; i < 4; i++) {
    assert.equal(!!slots[i].boat, i > 1);
    const line = H.describe(v, i).join(" ");
    for (const word of [V.routes[i].nameplate, V.routes[i].name, V.states[i], V.winds[V.terms(legs[i]).wind]])
      assert(line.includes(word));
  }
  H.update(v, 4.32);
  assert.notEqual(slots[1].light.material.opacity, light);
  assert(docked.distanceTo(slots[3].boat.position) > 0.01);
  assert.deepEqual(c, saved);
  c.day++;
  legs[0].elapsed++;
  H.update(v, 5);
  for (let i = 0; i < 4; i++) assert.equal(slots[i].root, poles[i]);
  assert(H.describe(v, 0)[1].includes(V.winds[V.terms(legs[0]).wind]));
  for (const i of [1, 3, 2, 0]) {
    assert.equal(H.lookout(v), H.berths[i].lookout);
    legs[i] = null;
    H.update(v, 7 + i);
    assert(!v.scene.getObjectById(poles[i].id));
  }
  assert.equal(H.lookout(v), undefined);
  assert.equal(v.scene.children.length, 1);
  A.release(v.scene);
});
test("even the four fully loaded lighters keep the east gangways clear and can all be reached on foot", () => {
  const v = create(),
    c = v.game.s.civic;
  c.open = true;
  c.day = 19;
  c.convoy = V.initial();
  c.convoy.legs = Array.from({ length: 4 }, (_, i) => leg(i));
  const quay = new A.Form();
  A.harbor(quay);
  v.landscape.add(quay.bake());
  H.update(v, 2.16);
  const { live, slots } = v.harborlife;
  const measure = scan(live);
  // One cedar surface, one lamp cage, one folded pennant, one soft
  // halo and one moving hull per occupied berth, even at maximum load.
  assert(measure.draws <= 4 * 5);
  for (const slot of slots) {
    assert(scan(slot.root).draws <= 5);
    let wood = 0;
    slot.root.traverseVisible((node) => {
      if (node.isMesh && node.material.map && !node.material.transparent) wood++;
    });
    assert.equal(wood, 1, "both cedar posts share their texture and draw");
  }
  assert(measure.triangles < 9200);
  v.software = true;
  v.vantage = 3;
  H.update(v, 3);
  assert.equal(live.parent, v.landscape);
  const grid = W.survey(v);
  for (let i = 0; i < 4; i++) {
    const { counter, lookout } = H.berths[i];
    const [, x, z, yaw] = lookout;
    assert(P.clear(grid, x, z), "signal " + i);
    assert(P.visible(grid, { x, z }, counter, 0.729), "counter " + i);
    const a = Math.atan2(x - counter.x, z - counter.z);
    assert(Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))) < 0.78);
    const { bounds } = scan(slots[i].root);
    assert(bounds.min.x > 20 && bounds.max.x < 24.5);
    for (const berth of P.berths) assert(bounds.max.z < berth - 1.2 || bounds.min.z > berth + 1.2);
  }
  v.stroll = { grid, place: P.lookouts.length - 1, camera: new T.PerspectiveCamera() };
  H.update(v, 4);
  W.lookout(v);
  assert.equal(v.stroll.place, P.lookouts.length);
  assert(P.clear(grid, v.stroll.x, v.stroll.z));
  W.lookout(v);
  assert.equal(v.stroll.place, 0);
  assert.equal(live.parent, v.scene);
  A.release(v.scene);
});
