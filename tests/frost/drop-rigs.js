"use strict";
// Exercise the production rig, ground projection, ray picking, camera
// and cleanup. The mock renderer only records what the camera can see.
const desktop = require("./pc-fixture");
async function inspectDrops() {
  await Art.ready();
  const A = FrostArsenal, T = THREE;
  Art.configure(true);
  Art.detail = "fast";
  const check = (v, message) => { if (!v) throw Error(message); };
  const piece = (slot, skin = 0, tier = 0) => {
    const g = A.blank(slot);
    g.tier = tier;
    if (tier || skin) g.imprint = { ...A.profile(g), skin, dye: tier ? 2 : 0, polish: tier ? 3 : 0 };
    return g;
  };
  const meshes = (root, physical = true) => {
    const out = [];
    root.traverseVisible((o) => {
      if (o.isMesh && (!physical || !o.material.transparent)) out.push(o);
    });
    return out;
  };
  const footprint = (root) => {
    root.updateMatrixWorld(true);
    const box = new T.Box3();
    for (const mesh of meshes(root)) box.expandByObject(mesh, true);
    return box;
  };
  const stamp = (root) => {
    root.updateMatrixWorld(true);
    return meshes(root, false).map((o) => [o.visible, o.material.opacity, ...o.matrixWorld.elements]).flat().join();
  };
  // The two short swords hang crossed in the case. They open separately
  // on the floor. Verify every vertex and normal after a single rigid
  // transform per blade and the display's uniform fit scale.
  function pair(o, expected) {
    const count = expected.position.count / 2;
    const a = o.geometry.attributes;
    check(a.position.count === count * 2 && Number.isInteger(count), "incomplete matched pair");
    const v = new T.Vector3(), w = v.clone();
    let scale;
    for (const start of [0, count]) {
      const ref = expected.position;
      const point = v.clone().fromBufferAttribute(ref, start);
      let length = 0, area = 0, along = start, apart = start;
      for (let i = start; i < start + count; i++) {
        const d = v.fromBufferAttribute(ref, i).distanceToSquared(point);
        if (d > length) { length = d; along = i; }
      }
      w.fromBufferAttribute(ref, along).sub(point);
      for (let i = start; i < start + count; i++) {
        const d = v.fromBufferAttribute(ref, i).sub(point).cross(w).lengthSq();
        if (d > area) { area = d; apart = i; }
      }
      const basis = (position) => {
        const origin = v.clone().fromBufferAttribute(position, start);
        const x = v.clone().fromBufferAttribute(position, along).sub(origin);
        const z = x.clone().cross(v.fromBufferAttribute(position, apart).sub(origin)).normalize();
        const length = x.length();
        const rot = new T.Matrix4().makeBasis(x.normalize(), z.clone().cross(x), z);
        return { origin, length, rot };
      };
      const base = basis(ref), next = basis(a.position);
      const turn = next.rot.multiply(base.rot.invert());
      scale ??= next.length / base.length;
      let floor = Infinity;
      for (let i = start; i < start + count; i++) {
        v.fromBufferAttribute(ref, i).sub(base.origin).applyMatrix4(turn).multiplyScalar(scale).add(next.origin);
        w.fromBufferAttribute(a.position, i);
        check(v.distanceTo(w) < 0.00001, "warped short sword");
        floor = Math.min(floor, w.applyMatrix4(o.matrixWorld).y);
        v.fromBufferAttribute(expected.normal, i).applyMatrix4(turn).multiplyScalar(scale);
        check(v.distanceTo(w.fromBufferAttribute(a.normal, i)) < 0.00001, "reflected short sword");
      }
      check(Math.abs(floor - 0.042) < 0.002, "floating short sword " + floor);
    }
  }
  const shadow = (root) => meshes(root, false).find((m) => m.userData.floorContact)?.material.map;
  let tested = 0, annotated = 0, full = 0, low = 0, positions = 0, impressions = 0;
  for (const slot of A.slots.keys())
    for (const skin of A.names[slot].keys())
      for (const tier of [0, 3]) {
        const item = piece(slot, skin, tier);
        const held = tier && (slot + skin) % 2 ? FrostHallmark.sample(item, (slot + skin) % 5) : item;
        if (held !== item) annotated++;
        const kit = A.slots.map((_, i) => A.blank(i));
        kit[slot] = held;
        const label = [slot, skin, tier].join("/");
        const before = JSON.stringify(held);
        const reference = Art.warrior(-1, -1, kit, true, null, { part: slot });
        const root = FrostFX.drop(held, { feedback: 0 });
        root.position.y = 0.065;
        root.userData.animate(1);
        const still = stamp(root);
        root.userData.animate(2);
        check(stamp(root) === still, "motion in reduced mode " + label);
        const plain = meshes(root);
        check(plain.length <= 3 && plain.length, "solid calls " + label);
        const count = (a) => a.reduce((n, m) => n + m.geometry.index.count / 3, 0);
        const cheap = count(plain);
        check(cheap > 200 && cheap < 8800, "combat budget " + label + " = " + cheap);
        low += cheap;
        const reset = Art.studioSurface(root);
        const actual = meshes(root), expected = meshes(reference);
        check(actual.length === expected.length, "missing part " + label);
        full += count(actual);
        const compare = (a, b, name) => {
          check(a.length === b.length, "length " + label + "/" + name);
          for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) throw Error("different " + label + "/" + name + "/" + i);
        };
        for (const [i, o] of actual.entries()) {
          const a = o.geometry, b = expected[i].geometry;
          positions += a.attributes.position.count;
          compare(a.index.array, b.index.array, "index");
          const blades = !slot && skin === 6;
          if (blades) pair(o, b.attributes);
          for (const [attr, values] of Object.entries(b.attributes)) {
            if (blades && (attr === "position" || attr === "normal")) continue;
            compare(a.attributes[attr].array, values.array, attr);
          }
          check(a.attributes.position.array.every(Number.isFinite), "nonfinite " + label);
        }
        const bounds = footprint(root);
        check(Math.abs(bounds.min.y - 0.042) < 0.001, "floating " + label + " = " + bounds.min.y);
        check(bounds.max.y < 0.91, "oversize " + label);
        if (!tier) {
          // Contact must span a real patch even for the long spear or a
          // narrow ring. Balancing on a single spike is a false landing.
          const base = new T.Box3(), vertex = new T.Vector3();
          for (const mesh of actual) {
            const p = mesh.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) {
              vertex.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
              if (vertex.y <= 0.052) base.expandByPoint(vertex);
            }
          }
          check(base.getSize(vertex).length() > 0.11, "balanced on a point " + label);
        }
        reset();
        check(cheap === count(meshes(root)) && JSON.stringify(held) === before, "photo changed " + label);
        // The cloth cape uses the common pad. Rigid pickups carry a
        // fitted light mask with a transparent rim instead of a box.
        let freed = 0;
        const ink = shadow(root);
        if (ink?.isDataTexture) {
          const { data, width, height } = ink.image;
          let densest = 0;
          for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
              const alpha = data[(x + y * width) * 4 + 3];
              densest = Math.max(densest, alpha);
              if (!x || !y || x === width - 1 || y === height - 1) check(!alpha, "visible contact rim " + label);
            }
          check(densest > 168 && data.length < 8600, "contact mask " + label);
          ink.addEventListener("dispose", () => freed++);
          impressions++;
        } else check(ink === Art.contact, "unknown shadow " + label);
        Art.release(reference);
        Art.release(root);
        check(freed === Number(ink.isDataTexture === true), "leaked contact map " + label);
        tested++;
      }
  check(tested === 80 && annotated >= 12 && impressions === 74, "shape coverage");
  check(low < full * 0.72, "software detail did not reduce geometry");
  const camera = new T.PerspectiveCamera(52, 1.6, 0.005, 160);
  camera.position.set(0, 3.2, 5.6);
  camera.lookAt(0, 0.4, 0);
  camera.updateMatrixWorld();
  const g = new Frost.World(Frost.initial(0), () => {}, () => 0.478);
  check(g.enter(0), "field");
  const view = Object.assign(Object.create(FrostView.prototype), {
    game: g, scene: new T.Scene(), camera, w: 960, h: 600, software: true, quality: "fast",
    cast: new T.Raycaster(), feedback: 1, t: 0, units: new Map(), items: new Map(),
    fx: [], barrage: new Map(), lootLabels: [], gleanMode: 0, focus: g.h, light: new T.PointLight(), ring: { visible: true },
    chase: { yaw: 0, arm: 6, aim: 1.54, lead: 0, up: 1.63, shoulder: 0, offset: 0, trim: { update() {} } },
    gl: { domElement: document.getElementById("world"), shadowMap: {}, render() {} },
    ctx: { clearRect() {} }, cameraStep() {},
  });
  const add = (gear, x = 0, z = 0) => {
    const item = { gear, x, z };
    g.drops.push(item);
    return item;
  };
  const field = (t) => {
    view.t = t;
    view.objects(0, true);
    view.scene.updateMatrixWorld(true);
  };
  const targets = [add(piece(4)), add(piece(4)), add(piece(4))];
  let poses = 0;
  for (const gear of [piece(0, 5), piece(4, 0), piece(2, 1), piece(8, 2)]) {
    let landed;
    for (const rate of [15, 30, 60, 144]) {
      const root = FrostFX.drop(gear, { feedback: 1 });
      root.position.y = 0.065;
      for (let n = 0; n <= rate; n++) {
        root.userData.animate(n / rate);
        check(footprint(root).min.y >= 0.04198, "below ground " + [rate, gear.slot, n]);
        poses++;
      }
      const print = stamp(root);
      if (landed) check(print === landed, "frame-rate dependent landing");
      landed = print;
      Art.release(root);
    }
  }
  const s = JSON.stringify(g.s);
  field(0);
  const top = footprint(view.items.get(targets[0])).min.y;
  field(0.136);
  const midway = footprint(view.items.get(targets[0])).min.y;
  check(top > midway && midway > 0.1, "fall");
  const frames = () => Array.from(view.items.values(), stamp).join();
  const during = frames();
  const visible = meshes(view.scene, false).length;
  view.gl.shadowMap.needsUpdate = false;
  FrostStill.start(view);
  check(view.gl.shadowMap.needsUpdate, "stale shadow on still");
  FrostStill.act(view, "hide");
  FrostStill.draw(view);
  check(meshes(view.scene, false).length === visible - targets.length, "H hides light only");
  // The PNG path builds a larger temporary target. It must not re-show
  // gameplay markers or resume physics between the two render passes.
  view.landscape = new T.Group();
  view.scene.fog = new T.Fog(0x181621, 32, 51);
  let drawn = 0, read = 0;
  Object.assign(view.gl, {
    capabilities: { maxTextureSize: 1920 },
    getRenderTarget: () => null,
    setRenderTarget() {},
    render() {
      drawn = meshes(view.scene, false).length;
    },
    readRenderTargetPixels(target, x, y, w, h) {
      check(target.width === w && target.height === h, "capture target");
      read = w;
    },
  });
  const png = await view.photograph();
  check(png.type === "image/png" && read === 1920 && drawn === visible - targets.length, "hidden signal in PNG");
  // Solo suppresses the whole tray for the draw. H still controls the
  // hanging light when the photographer returns to the same point.
  FrostStill.act(view, "solo");
  FrostStill.draw(view);
  check(!drawn && meshes(view.scene, false).length === visible - targets.length, "solo failed to restore items");
  const solo = await view.photograph();
  check(solo.type === "image/png" && !drawn, "solo PNG exposed gear");
  FrostStill.act(view, "hide");
  FrostStill.draw(view);
  check(!drawn && meshes(view.scene, false).length === visible, "H disabled solo");
  FrostStill.act(view, "solo");
  FrostStill.draw(view);
  check(drawn === visible, "solo dropped an item");
  check(meshes(view.scene, false).length === visible, "H restore");
  FrostStill.act(view, "hide");
  view.gl.shadowMap.needsUpdate = false;
  FrostStill.stop(view);
  check(view.gl.shadowMap.needsUpdate, "stale shadow on return");
  check(during === frames(), "shutter changed the flight");
  field(0.35);
  check(footprint(view.items.get(targets[0])).min.y > 0.042, "metal did not rebound");
  field(0.8);
  const points = targets.map((target) => view.items.get(target).userData.foot);
  for (let i = 0; i < points.length; i++) {
    check(Frost.distance(points[i], targets[i]) <= 0.439, "moved drop too far");
    for (let j = 0; j < i; j++) check(Frost.distance(points[i], points[j]) >= 0.37, "coincident drops");
  }
  for (const target of targets) check(target.x === 0 && target.z === 0, "moved physical pickup");
  const mark = (item) => {
    const p = view.items.get(item).userData.jewel;
    return view.project(p, p.y);
  };
  let picks = 0;
  for (const orthographic of [false, true]) {
    const prev = view.chase;
    if (orthographic) {
      const cam = new T.OrthographicCamera(-4.8, 4.8, 3, -3, 0.005, 160);
      cam.position.set(0, 7.3, 6);cam.lookAt(0, 0.2, 0);cam.updateMatrixWorld();
      view.chase = null;view.camera = cam;
    }
    field(1);
    for (const item of targets) {
      const xy = mark(item);
      check(view.combatAt(...xy, true) === item, "jewel pick " + [orthographic, ...xy]);
      check(view.combatAt(...xy) !== item, "objective intercepted");
      const center = footprint(view.items.get(item)).getCenter(new T.Vector3());
      const [x, y] = view.project(center, center.y);
      check(view.combatAt(x, y, true) === item, "mesh pick " + [orthographic, x, y]);
      g.h.swing = 0.36;
      check(view.combatAt(x, y, true) !== item, "steals attack");
      g.h.swing = 0;
      picks += 2;
    }
    view.camera = camera;view.chase = prev;
  }
  // Look through the front diamond at the middle of a second helmet.
  // A cast against only the solids would select the wrong piece here.
  {
    const camera = new T.OrthographicCamera(-4.8, 4.8, 3, -3, 0.005, 160);
    camera.position.set(0, 5, 5);
    const items = new Map(), drops = [];
    const lens = Object.assign(Object.create(FrostView.prototype), view, {
      camera, chase: null, items, game: { ...g, drops, enemies: [] },
    });
    for (const z of [0, -0.978]) {
      const d = { gear: piece(4), x: 0, z };
      drops.push(d);
      const actor = FrostFX.drop(d.gear, lens);
      actor.position.set(0, 0.065, z);
      actor.userData.animate(0);
      actor.userData.animate(1);
      actor.updateMatrixWorld(true);
      items.set(d, actor);
    }
    const front = items.get(drops[0]), rear = items.get(drops[1]);
    const sign = front.userData.jewel;
    const center = footprint(rear).getCenter(new T.Vector3());
    camera.position.copy(sign).addScaledVector(new T.Vector3().subVectors(sign, center).normalize(), 7.24);
    camera.lookAt(sign);
    camera.updateMatrixWorld();
    const selected = lens.combatAt(...lens.project(sign, sign.y), true);
    const through = lens.cast.intersectObjects(meshes(rear), false);
    check(through.length && through[0].distance > lens.cast.ray.origin.distanceTo(sign), "bad rear helmet");
    check(selected === drops[0], "rear helmet stole nearer diamond");
    for (const m of items.values()) Art.release(m);
  }
  // Shared ground gets a clear gap between the light arcs. A neighbour
  // can cut the rim, never the suspended jewel or its pickup target.
  let arcs = 0;
  {
    const items = new Map();
    const drops = [0, 1].map(() => ({ gear: piece(4), x: 0, z: 0 }));
    const lens = { camera, feedback: 0, items, game: { ...g, drops, enemies: [] } };
    const put = (d) => {
      const actor = FrostFX.drop(d.gear, lens);
      items.set(d, actor);
      actor.position.set(d.x, 0.065, d.z);
      actor.userData.animate(1);
      actor.updateMatrixWorld(true);
      return actor;
    };
    const left = put(drops[0]);
    const ring = meshes(left, false).find((m) => m.material.transparent && !m.userData.floorContact);
    const { position, color } = ring.geometry.attributes;
    const original = color.array.slice();
    const right = put(drops[1]);
    check(FrostGlean.mark(lens.game, drops[1].gear), "mark rim");
    right.userData.animate(2);
    for (let i = 0; i < color.count; i++) {
      const before = original[4 * i + 3], after = color.getW(i);
      if (position.getY(i) === 0) {
        if (after < before) arcs++;
      } else check(before === after, "cut marker above ground");
    }
    check(arcs > 0, "overlapping ground rings");
    FrostGlean.mark(lens.game, drops[1].gear);
    items.delete(drops[1]);
    Art.release(right);
    check(original.every((a, i) => a === color.array[i]), "dimmed ring after pickup");
    Art.release(left);
  }
  // A filter, pin or casting key can change after painting the label
  // but before the same frame's click. Only a live, visible label may
  // explicitly override the player's currently active attack.
  const second = targets[1];
  const glyph = mark(second);
  const caption = [132, 136];
  const label = { x: caption[0], y: caption[1], w: 32, h: 12, item: second };
  view.lootLabels = [label];
  const hit = (pos) => view.combatAt(...pos, true);
  const request = (point) => {
    g.click(point, (gear) => FrostFX.allowPickup(view, gear));
    const result = g.target;
    g.target = g.lock = null;
    return result;
  };
  const snap = () => {
    const floor = { x: 0.23, z: 0.04 };
    const result = request(floor);
    return result === floor ? "floor" : result;
  };
  check(hit(caption) === second && snap() === targets[0], "ordinary ground click");
  view.gleanMode = 3;
  check(!hit(caption) && !hit(glyph) && snap() === "floor", "stale caption or hidden ground magnet");
  check(FrostGlean.mark(g, second.gear) && snap() === second && hit(caption) === second, "new pin");
  g.hunt = { step: 2, gear: second.gear };
  check(!hit(caption) && !hit(glyph) && snap() === "floor", "unclaimed hunt intercepted click");
  g.hunt = null;
  check(FrostGlean.mark(g, second.gear) && !hit(caption) && snap() === "floor", "expired pin");
  view.gleanMode = 0;
  const obstacle = { x: second.x, z: second.z, hp: 100, kind: 0, shield: 0 };
  const body = new T.Mesh(new T.BoxGeometry(1.52, 2.08, 1.69), new T.MeshBasicMaterial());
  body.castShadow = true;
  body.position.y = 1;
  body.updateMatrixWorld(true);
  view.units.set(obstacle, body);
  g.enemies.push(obstacle);
  check(hit(glyph) === obstacle && hit(caption) === second, "enemy/label priority");
  obstacle.shield = 1;
  view.gleanMode = 3;
  check(request(hit(glyph)) === obstacle, "hidden gear snapped through shield");
  view.gleanMode = 0;
  g.enemies.pop();
  view.units.delete(obstacle);
  Art.release(body);
  let guarded = 0;
  const intentional = () => {
    check(request(hit(caption)) === second && !hit(glyph) && snap() === "floor", "action hijacked " + guarded);
    guarded++;
  };
  check(FrostChannel.begin(g, 2, "right", { x: 2, z: 0 }), "queued cast");
  intentional();
  check(FrostChannel.begin(g, 1, "held"), "second spell");
  intentional();
  FrostChannel.interrupt(g);
  for (const [owner, key, value] of [
    [g.h, "swing", 0.12], [g.h, "dash", 0.1], [g.art, "guard", 0.3],
    [g.art, "cut", {}], [g.art, "assault", {}], [g.art, "change", {}],
    [g.art.volley, "draw", {}], [g.art, "held", true], [g, "gadget", { aim: {} }],
  ]) {
    const before = owner[key];
    owner[key] = value;
    intentional();
    owner[key] = before;
  }
  view.lootLabels = [];
  check(hit(glyph) === second, "failed to recover after aiming");
  view.gleanMode = 3;
  field(1.1);
  check(view.combatAt(...mark(second), true) !== second, "hidden item stole click");
  check(FrostGlean.mark(g, second.gear), "mark");
  field(1.2);
  check(view.combatAt(...mark(second), true) === second, "tagged hidden item not restored");
  check(meshes(view.scene, false).length === visible + 1, "marked accent");
  check(FrostGlean.mark(g, second.gear), "unmark");
  field(1.3);
  check(meshes(view.scene, false).length === visible, "accent lingered");
  const old = view.items.get(second);
  const collect = new Map();
  for (const o of meshes(old, false)) {
    collect.set(o.geometry, 0);
    o.geometry.addEventListener("dispose", () => collect.set(o.geometry, collect.get(o.geometry) + 1));
  }
  g.drops.splice(g.drops.indexOf(second), 1);
  field(1.6);
  check(!view.items.has(second) && !old.parent && [...collect.values()].every((v) => v === 1), "removed item leaked");
  for (let i = 0; i < 20; i++) add(piece(i % 12, i % 3, i % 4), i < 8 ? 10.412 : (i - 14) * 0.15, i < 8 ? 0 : 1);
  view.feedback = 0;
  field(2.1);
  for (const [item, o] of view.items) {
    const point = o.userData.foot;
    check(Frost.distance(point, item) < 0.439 && g.combatFloor(point.x, point.z), "out of bounds");
  }
  check(view.items.size === 22, "pile lost");
  const stop = frames();
  field(4.7);
  check(stop === frames() && s === JSON.stringify(g.s), "idle loot changed");
  const live = [...view.items.values()];
  const resources = new Set();
  for (const item of live) item.traverse((o) => {
    if (o.isMesh) {
      resources.add(o.geometry);
      o.geometry.addEventListener("dispose", () => resources.delete(o.geometry));
    }
  });
  Art.release(view.scene);
  check(resources.size === 0, "abandoned loot leaked");
  // Repeated items share immutable vertex and pixel data only. Picking up
  // either one must leave its neighbour's GPU attributes and LOD live.
  let collected = 0;
  for (const order of [[0, 2, 1], [1, 0, 2]]) {
    const fieldGame = new Frost.World(Frost.initial(0), () => {}, () => 0.436);
    check(fieldGame.enter(0), "fight");
    fieldGame.intro = 0;
    const area = Object.assign(Object.create(FrostView.prototype), view, {
      game: fieldGame, items: new Map(), scene: new T.Scene(), t: 0, gleanMode: 0,
    });
    const drops = [-4.2, 0, 4.2].map((x) => ({ gear: piece(4, 1), x, z: 2 }));
    fieldGame.drops.push(...drops);
    area.objects(0, true);
    for (const d of drops) {
      const box = footprint(area.items.get(d));
      check(Math.abs(box.min.y - 0.042) < 0.001, "copy used a neighbour's world-space support");
    }
    const plate = drops.map((d) => meshes(area.items.get(d))[0]);
    const position = plate.map((o) => o.geometry.attributes.position);
    check(new Set(position).size === 3 && new Set(position.map((a) => a.array)).size === 1, "static copy");
    const maps = drops.map((d) => shadow(area.items.get(d)));
    check(new Set(maps).size === 3 && new Set(maps.map((m) => m.image.data)).size === 1, "shared map lifetime");
    const removed = [], unloaded = [];
    for (const [i, map] of maps.entries()) map.addEventListener("dispose", () => unloaded.push(i));
    for (const [i, o] of plate.entries()) o.geometry.addEventListener("dispose", () => removed.push(i));
    for (const i of order) {
      const d = drops[i];
      fieldGame.click(d);
      check(fieldGame.target === d, "pickup lost original identity");
      fieldGame.h.x = d.x;
      fieldGame.h.z = d.z;
      fieldGame.step(0.025);
      area.t += 0.025;
      area.objects(0.025, true);
      check(!area.items.has(d) && !fieldGame.drops.includes(d), "collected object still drawn");
      check(removed.at(-1) === i && removed.length === fieldGame.trophies.length, "another item was disposed");
      check(unloaded.join() === removed.join(), "another shadow was disposed");
      check(fieldGame.trophies.filter((p) => p === d.gear).length === 1, "wrong reward");
      fieldGame.collect(d);
      check(fieldGame.s.bag.filter((p) => p === d.gear).length === 1, "duplicate reward");
      const end = Art.studioSurface(area.scene);
      for (const rest of fieldGame.drops) {
        const m = meshes(area.items.get(rest))[0];
        check(m.geometry.attributes.position.array === position[0].array, "changed appearance");
        check(m.geometry.index.count > 9000, "detail did not recover");
      }
      end();
      collected++;
    }
    Art.release(area.scene);
  }
  // Filtering is only a pointing aid. Ordinary items and pinned ones
  // use the same 1.85 m walk-over radius; the sealed trophy alone waits.
  const route = new Frost.World(Frost.initial(0), () => {}, () => 0.483);
  check(route.enter(0), "walk-over");
  route.intro = 0;
  route.h.x = route.h.z = 0;
  const walk = [piece(1), piece(3), piece(4), piece(5)].map((gear, i) => ({
    x: i === 3 ? 1.851 : 1.85, z: 0, gear,
  }));
  const hidden = { game: route, gleanMode: 3 };
  route.drops.push(...walk);
  route.hunt = { step: 2, gear: walk[2].gear };
  check(FrostGlean.mark(route, walk[1].gear), "walk-over pin");
  check(!FrostFX.allowPickup(hidden, walk[0].gear, true) && FrostFX.allowPickup(hidden, walk[1].gear), "pin only");
  route.step(0.025);
  check(route.trophies.length === 2 && route.drops.length === 2, "walk-over boundary");
  check(route.drops[0] === walk[2] && route.drops[1] === walk[3], "sealed or distant trophy moved");
  route.h.x += 0.003;
  route.step(0.025);
  check(route.trophies.length === 3 && route.drops.length === 1 && route.drops[0] === walk[2], "walk-over recovery");
  let corners = 0, boundaries = 0;
  const edge = (x, z, valid) => {
    check(g.combatFloor(x, z), "bad boundary fixture " + [x, z]);
    const stage = { game: g, items: new Map(), camera, feedback: 1 };
    for (const gear of [piece(0, 5), piece(9, 2), piece(4, 0)]) {
      const obj = FrostFX.drop(gear, stage);
      const original = { x, z };
      obj.position.set(x, 0.065, z);
      obj.userData.animate(1);
      stage.items.set(gear, obj);
      const foot = obj.userData.foot;
      check(g.combatFloor(foot.x, foot.z) && g.clearSight(original, foot), "crossed wall");
      check(Frost.distance(foot, original) < 0.439, "edge drift");
      for (const time of [1.072, 2.5]) {
        obj.userData.animate(time);
        obj.updateMatrixWorld(true);
        const v = new T.Vector3();
        for (const o of meshes(obj)) {
          const a = o.geometry.attributes.position;
          for (let i = 0; i < a.count; i++) {
            v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
            check(valid(v.x, v.z), "edge clipping " + [x, z, gear.slot, v.x, v.z, time, foot.x, foot.z, foot.yaw]);
            boundaries++;
          }
        }
      }
      corners++;
    }
    for (const obj of stage.items.values()) Art.release(obj);
  };
  g.boarding = {};
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    edge(sx * 6.704, sz * 9.798, (x, z) => FrostBoardPath.inside(x, z, 0));
  const eye = camera.position.clone();
  camera.position.set(4.8497, 3.2, 2.8);
  edge(-6.704, -9.798, (x, z) => FrostBoardPath.inside(x, z, 0));
  g.boarding = null;
  g.vigil = { map: FrostAlleys.make(g.s.buildings) };
  edge(16.706, -19.404, (x, z) => FrostAlleys.open(g.vigil.map, x, z, 0));
  g.vigil = null;
  camera.position.copy(eye);
  for (let zone = 0; zone < 3; zone++) {
    const map = FrostCatacomb.make(zone, 79 + zone);
    g.delve = { map };
    const id = map.tiles.findIndex((t, i) => t && !map.blocks[i] && !FrostCatacomb.free(map, i + 1));
    const p = FrostCatacomb.point(id);
    edge(p.x + 0.514, p.z, (x, z) => FrostCatacomb.inside(map, x, z, 0));
  }
  g.delve = null;
  for (let zone = 0; zone < 3; zone++) {
    const map = FrostWayline.make(zone), { bridge } = map;
    g.caravan = { route: FrostWayline.road(map, 3, [0, 0]), stopped: false };
    for (const side of [-1, 1])
      edge(bridge.x + side * 3.227, bridge.z, (x, z) =>
        Math.abs(x - bridge.x) <= bridge.width * 0.5 && Math.abs(z - bridge.z) <= bridge.length * 0.5,
      );
  }
  // Training uses the same object registry for its short replay. A
  // battlefield draw from a finished run must not become a replay prop.
  const practice = new Frost.World(Frost.initial(0), () => {}, () => 0.52);
  check(FrostFencing.practice(practice, 0, 0), "training");
  practice.reward(practice.enemies[0]);
  check(practice.drops.length === 0 && practice.trophies.length === 0, "practice paid out");
  const stage = Object.assign(Object.create(FrostView.prototype), view, {
    game: practice, scene: new T.Scene(), items: new Map(), units: new Map(), hero: Art.warrior(-1, -1, practice.s.equip),
  });
  stage.scene.add(stage.hero);
  stage.hero.userData.pose(practice.h, 0, practice);
  for (const t of [0, 0.024, 0.06]) {
    stage.t = t;
    stage.objects(0.02, true);
    FrostRewind.record(stage);
  }
  stage.frozen = { dirty: true };
  const replay = FrostRewind.open(stage);
  check(!!replay, "training playback");
  FrostRewind.seek(stage, replay, 0);
  FrostRewind.seek(stage, replay, 1);
  check(stage.items.size === 0 && replay.batch.size === 0, "loot leaked into replay");
  FrostRewind.close(stage, replay);
  Art.release(stage.scene);
  return { tested, annotated, positions, impressions, low, full, picks, guarded, arcs, pile: live.length, collected, corners, boundaries, poses };
}
desktop("drop-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  console.log("Verified combat loot and camera", await p.evaluate(inspectDrops));
  check();
}, { rig: true, timeout: 240000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
