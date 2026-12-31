"use strict";
// Use the live road clock and the unbundled Three rig. A frame may read
// the contract but never advance the road, create footprints or pay cargo.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const R = require("../../js/frost/reach"),
  L = require("../../js/frost/lanes");
const Train = require("../../js/frost/packtrain");
const Staff = require("../../js/frost/flagstaff"),
  Stitch = require("../../js/frost/stitch");
const Art = require("./fauna-rig")([]);
// Record the actual loom's placements. Browser checks handle the subpixel
// highlights on each tile, this fixture only needs its first fill colour.
function fabric() {
  const canvas = { stamps: [] };
  const c = {
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect(x, y, w, h) {
      if (!x && !y && w === canvas.width && h === canvas.height) {
        canvas.base = this.fillStyle;
        canvas.stamps.length = 0;
      }
    },
    drawImage(tile, x, y) {
      canvas.stamps.push([tile.base, x / tile.width, y / tile.height]);
    },
  };
  canvas.getContext = () => c;
  return canvas;
}
const context = vm.createContext({
  Art,
  FrostPacktrain: Train,
  FrostFlagstaff: Staff,
  FrostStitch: Stitch,
  document: { createElement: fabric },
});
for (const name of ["flagstaff-art", "pack-mule"]) {
  const filename = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { T, packMule: A } = Art;
const named = (root, name) => root.getObjectsByProperty("name", name);
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, a + " vs " + b);
function rig(software = false) {
  Art.configure(software);
  Art.detail = software ? "fast" : "fine";
  const s = { lanes: L.initial(), packtrain: Train.initial() };
  const game = { s, h: { x: 0, z: 0 }, range: { time: 0 } };
  const view = {
    game,
    scene: new T.Scene(),
    camera: new T.PerspectiveCamera(),
    feedback: 1,
    software,
    quality: Art.detail,
  };
  const root = A.build(view);
  view.scene.add(root);
  function route(nodes, tier = 2, dye = 3) {
    const lines = s.lanes.lines.slice();
    lines[0] = {
      nodes: nodes.map((q) => L.fit(typeof q === "number" ? R.sites[q] : R.point(...q))),
      tier,
      dye,
    };
    s.lanes = { ...s.lanes, stamps: 63, lines };
    s.packtrain.slot = 0;
    assert(Train.direction(s).ready);
  }
  function advance(dt, follow = true) {
    game.range.time += dt;
    Train.clock(game, dt);
    const p = Train.pose(game);
    if (follow && p) {
      game.h.x = p.x + 4;
      game.h.z = p.z;
      view.camera.position.set(p.x + 4, 2.77, p.z + 6);
    }
    A.step(view, root, dt);
    root.updateMatrixWorld(true);
    return p;
  }
  const surface = () => root.getObjectByName("驿骡").userData.hitSurface;
  return { view, game, s, root, route, advance, surface };
}
function valid(geom) {
  const { position } = geom.attributes;
  for (const a of Object.values(geom.attributes)) assert(a.array.every(Number.isFinite));
  assert(geom.index.array.every((i) => i < position.count));
  geom.computeBoundingBox();
  const b = geom.boundingBox;
  assert(b.min.y > -0.002 && b.min.y < 0.051 && b.max.y > 1.91 && b.max.y < 2.3);
  assert(b.max.x < 0.78 && b.min.x > -0.78);
  assert(b.max.z < 1.6 && b.min.z > -1.34);
}
test("the courier stays lazy off screen, follows the scout and releases its two draws", () => {
  const { view, game, s, root, route, advance, surface } = rig(true);
  assert(!advance(0) && !root.visible);
  route([0, 1]);
  const home = Train.pose(game);
  const at = (x, z) => ({ x: home.x + x, z: home.z + z });
  game.h = at(58, -44);
  advance(0, false);
  assert(!root.visible && !root.children.length);
  game.range.scout = { ...at(2, 2), y: 22 };
  advance(0, false);
  assert(root.visible);
  const { geom, draw } = surface();
  valid(geom);
  assert(draw.geometry.index.count < geom.index.count);
  const compact = draw.geometry;
  const draws = [];
  root.traverseVisible((o) => {
    if (o.isMesh) draws.push(o);
  });
  assert.equal(draws.length, 2);
  const shadow = draws.find((o) => o.userData.floorContact);
  assert(shadow && !shadow.castShadow);
  assert.equal(shadow.geometry.index.count, 30);
  const snapshot = structuredClone(s);
  const version = geom.attributes.position.version;
  advance(0, false);
  assert.equal(geom.attributes.position.version, version);
  assert.deepEqual(s, snapshot);
  game.h = at(0, 0);
  Object.assign(game.range.scout, at(-76, 45));
  advance(0.024, false);
  assert(!root.visible, "the parked rider must not hold a remote rig open");
  game.range.scout = null;
  view.camera.position.set(home.x, 2.1, home.z + 4);
  advance(0.02, false);
  assert(!root.visible, "a mule must not mask the player's chest");
  advance(19.8);
  assert(root.visible && surface().draw === draw);
  valid(geom);
  const bind = geom.attributes.position.array.slice();
  const frame = geom.attributes.position.version;
  const current = Train.pose(game);
  game.h = { x: current.x, z: current.z };
  advance(0, false);
  assert(!root.visible);
  advance(0);
  assert(root.visible);
  assert.equal(geom.attributes.position.version, frame);
  view.quality = Art.detail = "fine";
  advance(0);
  assert.equal(draw.geometry, geom);
  assert.deepEqual(bind, geom.attributes.position.array);
  s.packtrain.slot = -1;
  advance(0.016);
  assert(!root.visible);
  let disposed = 0;
  for (const obj of [geom, compact, shadow.geometry, shadow.material])
    obj.addEventListener("dispose", () => disposed++);
  Art.release(root);
  assert.equal(disposed, 4);
  assert(!root.parent);
});

test("a passing courier keeps the same stance while the camera, cutout and inspection change", () => {
  const { view, game, root, route, advance, surface } = rig(true);
  route([0, 1]);
  const p = advance(4.26);
  const { geom, draw } = surface();
  const before = geom.attributes.position.array.slice();
  const fast = draw.material;
  const shader = { uniforms: {}, vertexShader: "void main() {}", fragmentShader: "void main() {}" };
  fast.onBeforeCompile(shader);
  const focus = shader.uniforms.packFocus.value;
  assert.match(shader.fragmentShader, /discard/);
  assert.match(shader.vertexShader, /vPackLens/);
  game.h = { x: p.x, z: p.z - 1.6 };
  view.camera.position.set(p.x, 2.42, p.z + 4.8);
  advance(0, false);
  assert(root.visible);
  near(focus.x, p.x);
  near(focus.z, p.z - 1.6);
  near(focus.y, 1.12);
  assert(focus.w > 0 && focus.w < 1);
  game.range.ride = { on: true };
  advance(0, false);
  near(focus.y, 1.47);
  game.range.scout = { ...game.h, y: 11 };
  advance(0, false);
  near(focus.w, 0);
  game.range.scout = null;
  view.quality = Art.detail = "fine";
  advance(0, false);
  const fine = draw.material;
  const restore = Art.studioSurface(view.scene);
  const photo = draw.material;
  restore();
  assert.equal(draw.material, fine);
  assert.equal(new Set([fast, fine, photo]).size, 3);
  view.quality = Art.detail = "fast";
  advance(0, false);
  assert.equal(draw.material, fast);
  assert.ok(geom.attributes.position.array.every((x, i) => Math.abs(x - before[i]) < 1e-6));
  const released = [];
  for (const m of [fast, fine, photo]) m.addEventListener("dispose", () => released.push(m));
  Art.release(root);
  assert.equal(released.length, 3);
  assert.equal(new Set(released).size, 3);
});

function silk(draw) {
  const mat = draw.material,
    source = mat.isShaderMaterial ? mat : T.ShaderLib.phong;
  const shader = { uniforms: {}, vertexShader: source.vertexShader, fragmentShader: source.fragmentShader };
  mat.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /discard/);
  assert.match(shader.vertexShader, /vPackLens/);
  if (shader.uniforms.packSilk) {
    assert.match(shader.vertexShader, /vPackUV/);
    assert.match(shader.fragmentShader, /texture2D\(packSilk/);
  } else assert.doesNotMatch(shader.fragmentShader, /packSilk/);
  return shader.uniforms.packSilk?.value;
}

test("only a visible raised standard with personal stitches replaces the road diamond", () => {
  const { root, s, route, advance, surface } = rig();
  route([0, 7], 2, 1);
  advance(0);
  const plain = surface();
  assert(!silk(plain.draw));
  const dots = "1234567".repeat(90).slice(0, Stitch.blank.length);
  for (const [level, hidden, on, grid] of [
    [0, false, true, dots],
    [1, true, true, dots],
    [1, false, false, dots],
    [2, false, true, ""],
    [3, false, true, Stitch.blank],
    [1, false, true, "8" + dots.slice(1)],
  ]) {
    s.flagstaff = { ...Staff.initial(hidden), level };
    s.stitch = { ...Stitch.initial(), on, dots: grid };
    advance(0);
    assert.equal(surface(), plain);
  }
  s.stitch.dots = dots;
  const before = structuredClone(s);
  advance(0);
  const { draw, geom } = surface(),
    map = silk(draw);
  assert(map?.isCanvasTexture && map.generateMipmaps);
  assert(map.image.width * map.image.height < 70000);
  assert.equal(map.image.base, "#75aa6c");
  assert.equal(map.image.stamps.length, 625);
  for (const [i, cell] of map.image.stamps.entries())
    assert.deepEqual(cell, [Stitch.colors[dots[i]], i % 25, Math.floor(i / 25)]);
  assert.notEqual(draw.material.customProgramCacheKey(), plain.draw.material.customProgramCacheKey());
  assert(geom.index.count <= plain.geom.index.count && geom.index.count < 18000 * 3);
  assert(geom.attributes.position.count <= plain.geom.attributes.position.count);
  const draws = [];
  root.traverseVisible((o) => { if (o.isMesh) draws.push(o); });
  assert.equal(draws.length, 2);
  assert.deepEqual(s, before);
  valid(geom);
  Art.release(root);
});

test("the woven field crosses three live hinges and shares fast, fine and inspection materials", () => {
  const { root, view, s, route, advance, surface } = rig(true);
  route([0, 1]);
  s.flagstaff = { ...Staff.initial(), level: 1 };
  s.stitch = { ...Stitch.initial(), on: true, dots: Stitch.samples[0] };
  advance(4.3);
  const { geom, draw, parts } = surface(),
    { position, rest, finish } = geom.attributes;
  const hinges = named(root, "帜片");
  assert.equal(hinges.length, 7);
  const fabric = parts.filter((q) => hinges.includes(q.joint.parent) && finish.getX(q.offset / 3) === -2);
  assert.equal(fabric.length, 7);
  for (const q of fabric) {
    for (let j = 0; j < q.n.length; j += 3) near(q.n[j], 1);
  }
  const panel = [];
  for (let i = 0; i < rest.count; i++) if (finish.getX(i) === -2 && rest.getX(i) < -0.5) panel.push(i);
  assert.equal(panel.length, 16);
  for (const [k, i] of panel.entries()) {
    const column = Math.floor(k / 4) + Number(k % 4 === 1 || k % 4 === 2);
    near(rest.getX(i), -2 + column / 4);
    near(rest.getY(i), Number(k % 4 >= 2));
  }
  const map = silk(draw),
    upload = map.version,
    fast = draw.geometry;
  assert(fast.index.count < geom.index.count && fast.attributes.rest === rest);
  const point = (i) => new T.Vector3().fromBufferAttribute(position, panel[i]);
  const angle = hinges[2].rotation.y;
  for (let k = 0; k < 17; k++) {
    advance(1 / 24);
    for (let i = 0; i < 12; i += 4) {
      assert(point(i + 1).distanceTo(point(i + 4)) < 1e-6);
      assert(point(i + 2).distanceTo(point(i + 7)) < 1e-6);
    }
  }
  assert(Math.abs(angle - hinges[2].rotation.y) > 0.01);
  const restore = Art.studioSurface(view.scene);
  assert.equal(draw.geometry, geom);
  assert.equal(silk(draw), map);
  restore();
  assert.equal(draw.geometry, fast);
  view.quality = Art.detail = "fine";
  advance(0);
  assert.equal(silk(draw), map);
  assert.equal(map.version, upload);
  const pose = position.version;
  s.stitch.dots = Stitch.blank.slice(1) + "7";
  advance(0);
  assert.equal(surface().draw, draw);
  assert.equal(silk(draw), map);
  assert.equal(map.version, upload + 1);
  assert.deepEqual(map.image.stamps, [[Stitch.colors[7], 24, 24]]);
  assert.equal(position.version, pose);
  let released = 0;
  map.addEventListener("dispose", () => released++);
  route([0, 1], 2, 0);
  advance(0);
  assert.equal(released, 1);
  const dyed = silk(surface().draw);
  assert.equal(dyed.image.base, "#bd5940");
  dyed.addEventListener("dispose", () => released++);
  s.flagstaff.hidden = true;
  advance(0);
  assert.equal(released, 2);
  assert(!silk(surface().draw));
  Art.release(root);
  assert.equal(released, 2);
});

test("loaded creels carry six distinct return goods, with a matching road colour and reusable rig", () => {
  const { root, game, s, route, advance, surface } = rig();
  const routes = [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 7],
    [8, 0],
    [0, 11],
  ];
  const colours = [0xbd5940, 0x75aa6c, 0xd0933e, 0x69b6c9];
  let released = 0;
  const goods = new Set();
  for (const [zone, pins] of routes.entries()) {
    const dye = zone % 4;
    route(pins, zone % 3, dye);
    const first = advance(0);
    assert(!first.loaded && first.zone === zone);
    const { draw, geom, parts } = surface();
    geom.addEventListener("dispose", () => released++);
    assert.equal(released, zone);
    assert.equal(root.children.length, 1);
    assert.equal(named(root, "藤筐").length, 2);
    const colour = geom.attributes.color,
      match = new T.Color(colours[dye]),
      sample = new T.Color();
    let dyed = 0;
    for (let i = 0; i < colour.count; i++) {
      sample.fromBufferAttribute(colour, i);
      if (Math.abs(match.r - sample.r) + Math.abs(match.g - sample.g) + Math.abs(match.b - sample.b) < 1e-6)
        dyed++;
    }
    assert(dyed > 100);
    const cargo = named(root, "归货");
    assert.equal(cargo.length, 2);
    assert(cargo.every((o) => o.position.y < -0.37));
    const material = parts.filter((o) => o.joint.parent.name === "归货");
    assert(material.length >= 2);
    goods.add(material.map((q) => q.indexCount).join());
    // The simulation advances independently while the player is away.
    for (let i = 0; i < 400 && !Train.pose(game).loaded; i++) {
      Train.clock(game, 0.5);
      game.range.time += 0.5;
    }
    assert(Train.pose(game).loaded);
    const snapshot = structuredClone(s);
    advance(0);
    assert.equal(surface().draw, draw);
    assert(cargo.every((o) => o.position.y > -0.093));
    assert.deepEqual(s, snapshot);
    valid(geom);
    assert(geom.index.count < 18000 * 3);
  }
  assert.equal(goods.size, 6);
  Art.release(root);
  assert.equal(released, 6);
});

test("walk, trot, corner, terminal pivot and loaded departure keep planted hooves fixed in world space", () => {
  const { root, s, route, advance, surface } = rig();
  route([0, [0, 14], [9, 14]]);
  const before = structuredClone(s),
    start = advance(0);
  const feet = named(root, "蹄"),
    { geom } = surface();
  assert.equal(feet.length, 4);
  const previous = feet.map(() => null),
    counts = [0, 0, 0, 0];
  const pos = new T.Vector3(),
    axis = new T.Quaternion();
  let walk = false,
    trot = false,
    curve = false,
    pivot = 0,
    outbound = true,
    loadedHeight = -1,
    home = false;
  let air = 0,
    checks = 0,
    turningLocks = 0;
  for (let i = 0; i < 995; i++) {
    const p = advance(i % 3 === 0 ? 1 / 21 : 1 / 42);
    assert(root.visible && surface().geom === geom);
    near(root.position.x, p.x);
    near(root.position.z, p.z);
    near(root.rotation.y, p.angle);
    const locked = feet.filter((o) => o.userData.planted).length;
    if (p.speed > 0.86 && p.speed < 1.84 && locked === 3) walk = true;
    if (p.speed > 2.87 && locked === 2 && feet[0].userData.planted === feet[3].userData.planted)
      trot = true;
    if (p.speed > 0 && Math.abs(p.turn) > 0.1) curve = true;
    if (!p.speed && Math.abs(p.turn) > 0.1) pivot++;
    if (p.loaded && outbound) {
      loadedHeight = root.getObjectByName("归货").position.y;
      outbound = false;
    }
    for (let j = 0; j < 4; j++) {
      const f = feet[j],
        a = previous[j];
      f.getWorldPosition(pos);
      f.getWorldQuaternion(axis);
      air = Math.max(air, f.position.y);
      assert(f.position.y >= -1e-7 && f.position.y < 0.188);
      for (let k = 0; k < j; k++) assert(f.position.distanceTo(feet[k].position) > 0.143, "crossed hooves");
      if (f.userData.planted) {
        near(f.position.y, 0);
        if (a) {
          assert(pos.distanceTo(a.pos) < 1e-7);
          assert(1 - Math.abs(axis.dot(a.axis)) < 1e-7);
          checks++;
          if (Math.abs(p.turn) > 0.15) turningLocks++;
        } else counts[j]++;
        previous[j] = { pos: pos.clone(), axis: axis.clone() };
      } else previous[j] = null;
    }
    if (p.loaded && p.speed > 1.5) {
      home = true;
      break;
    }
  }
  assert(start.waiting && home && curve && walk && trot && pivot > 30);
  assert(air > 0.14 && checks > 600 && turningLocks > 50 && counts.every((c) => c > 13));
  assert(loadedHeight < -0.36 && root.getObjectByName("归货").position.y > -0.09);
  assert.deepEqual(s, before);
  valid(geom);
  Art.release(root);
});

test("at a full store the hooves settle while the ears, cloth and breathing remain alive and pause cleanly", () => {
  const { view, root, s, route, advance, surface } = rig();
  route([0, 1]);
  advance(2.4);
  s.packtrain.boxes[0] = Train.room;
  const p = advance(0.024);
  assert(p.waiting);
  const ears = named(root, "长耳"),
    tail = root.getObjectByName("尾穗"),
    cloth = named(root, "帜片").at(-1);
  const { geom } = surface(),
    body = root.getObjectByName("背脊");
  assert.equal(ears.length, 2);
  const sample = () => {
    const span = [[], [], [], []];
    for (let i = 0; i < 115; i++) {
      const a = advance(1 / 25);
      near(p.distance, a.distance);
      if (i < 12) continue;
      assert(named(root, "蹄").every((o) => o.userData.planted && o.position.y === 0));
      [body.position.y, ears[0].rotation.x - ears[1].rotation.x, tail.rotation.z, cloth.rotation.y].forEach(
        (q, j) => span[j].push(q)
      );
    }
    return span.map((a) => Math.max(...a) - Math.min(...a));
  };
  const normal = sample();
  assert(normal.every((n) => n > 0.006));
  view.feedback = 0;
  assert(sample().every((n, i) => n < normal[i] * 0.46));
  const v = geom.attributes.position.version;
  advance(0);
  assert.equal(geom.attributes.position.version, v);
  Art.release(root);
});

test("the road pennon follows a gust, holds seven seams and never pulls the pack or feet", () => {
  function measure(side, hz) {
    const { view, game, root, route, s, advance } = rig();
    route([0, 1]);
    const initial = advance(2.4);
    s.packtrain.boxes[0] = Train.room;
    const axis = new T.Vector3(Math.cos(initial.angle), 0, -Math.sin(initial.angle));
    const air = { cross: side * axis.x, down: side * axis.z };
    view.rangeGround = { userData: { highlands: { air, coating: air } } };
    view.feedback = 2;
    for (let n = 0; n < 2 * hz; n++) {
      air.time = game.range.time + 1 / hz;
      advance(1 / hz);
    }
    const hinges = named(root, "帜片");
    const at = (o) => o.getWorldPosition(new T.Vector3());
    const a = at(hinges[0]);
    const tip = () => hinges.at(-1).localToWorld(new T.Vector3(0, 0, -0.071));
    assert.equal(hinges.length, 7);
    for (let i = 1; i < 7; i++) near(at(hinges[i]).distanceTo(at(hinges[i - 1])), 0.071);
    const point = tip();
    const delta = point.clone().sub(a);
    assert(delta.length() <= 0.4970001 && delta.length() > 0.441);
    const frame = [a, ...named(root, "蹄").map(at)].flatMap((p) => p.toArray());
    advance(0);
    near(point.distanceTo(tip()), 0);
    Art.release(root);
    return { reach: delta.dot(axis), frame };
  }
  let span;
  for (const hz of [24, 60, 120]) {
    const left = measure(-0.92, hz);
    const calm = measure(0, hz);
    const right = measure(0.92, hz);
    assert.deepEqual(left.frame, calm.frame);
    assert.deepEqual(right.frame, calm.frame);
    assert(left.reach < calm.reach - 0.168 && right.reach > calm.reach + 0.188);
    assert(left.reach < 0 && right.reach > 0);
    const width = right.reach - left.reach;
    assert(!span || Math.abs(span - width) < 0.005);
    span = width;
  }
});
