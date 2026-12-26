"use strict";
// A GPU is unnecessary to check street-space motion, planted soles,
// chassis clearances and visibility through inspection or conversation.
// Three computes the pose and camera. No image is sent to a display.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  P = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostCivic: C,
  FrostFootways: P,
  FrostBorough: require("../../js/frost/borough"),
  FrostWatch: require("../../js/frost/watch"),
  FrostConvoy: require("../../js/frost/convoy"),
  FrostParley: require("../../js/frost/parley"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        translate() {},
        beginPath() {},
        lineTo() {},
        stroke() {},
        arc() {},
        fill() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const name of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "townsfolk",
    "visage",
    "patina",
    "town",
    "workshop",
    "patrol",
    "traffic",
    "handcarts",
    "streetcraft",
    "citizens",
    "seasonal",
    "parcels",
    "procession",
    "promenade",
    "fjord",
    "tributes",
    "harborlife",
    "face-to-face",
  ].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  T = A.T,
  W = ctx.FrostWatch;
const near = (x, y, eps = 0.00001) => assert(Math.abs(x - y) < eps, x + " vs " + y);
const line = [
  { x: 0, z: 0 },
  { x: 0, z: 5 },
  { x: 4, z: 5 },
  { x: 4, z: 1 },
];
function order(i) {
  return { ward: i < 3 ? i : undefined, kind: i < 3 ? "patrol" : "wheat", way: line, level: 3 };
}
function scan(group) {
  let draws = 0,
    tris = 0,
    colour = 0;
  group.traverseVisible((o) => {
    if (o.isSprite) {
      draws++;
      return;
    }
    if (!o.isMesh) return;
    draws++;
    const { attributes, index, drawRange } = o.geometry,
      p = attributes.position,
      c = attributes.color;
    const count = Math.min(drawRange.count, index?.count ?? p.count);
    tris += (count / 3) * (o.isInstancedMesh ? o.count : 1);
    assert(p.array.every(Number.isFinite), "invalid vertex on " + o.name);
    if (c) {
      assert(c.array.every(Number.isFinite), "invalid tint on " + o.name);
      for (const value of c.array) colour = (Math.imul(31, colour) + Math.round(value * 237)) | 0;
    }
    if (o.isInstancedMesh) assert(o.instanceMatrix.array.every(Number.isFinite));
  });
  return { draws, tris, colour };
}

// Use actual skin vertices, excluding the helmets, hood, apron, beard
// and other equipment. This catches a stretched root or a stale distant
// head even when profile metadata claims the correct proportions.
function anatomy(actor) {
  actor.updateWorldMatrix(true, true);
  const head = actor.getObjectByName("resident-head");
  const { geom, parts } = actor.userData.hitSurface;
  const skin = parts.find((p) => p.joint === head && geom.attributes.finish.getX(p.offset / 3) === -1);
  assert(skin);
  let upper = -Infinity,
    lower = Infinity,
    width = 0;
  for (let j = 0; j < skin.p.length; j += 3) {
    lower = Math.min(lower, skin.p[j + 1]);
    upper = Math.max(upper, skin.p[j + 1]);
    width = Math.max(width, Math.abs(skin.p[j]));
  }
  const at = (x, y) => head.localToWorld(new T.Vector3(x, y, 0));
  const crown = at(0, upper),
    chin = at(0, lower),
    length = crown.distanceTo(chin);
  const height = crown.y - actor.getWorldPosition(new T.Vector3()).y;
  const ratio = height / length,
    span = at(width, 0).distanceTo(at(-width, 0));
  assert(height > 1.64 && height < 1.91, "actor height " + height);
  assert(ratio >= 7.25 && ratio <= 7.75, "head to body " + ratio);
  assert(span < length * 0.926 && span > length * 0.733, "face width including ears " + span);
  const actorArm = (d) => actor.getObjectByName(d + "-upper-arm")?.getWorldPosition(new T.Vector3());
  const l = actorArm("left"),
    r = actorArm("right");
  if (l && r) {
    const shoulderWidth = l.distanceTo(r);
    assert(
      shoulderWidth > height * 0.17 && shoulderWidth < height * 0.22,
      "shoulder centers " + shoulderWidth,
    );
    assert(l.y / height > 0.77 && l.y / height < 0.84, "shoulder height " + l.y);
  }
  return { height, length };
}
test("all six residents keep adult proportions, moving garments and planted steps in both street rigs", () => {
  const heights = new Set();
  for (let i = 0; i < 6; i++) {
    let plain;
    for (const close of [false, true]) {
      const actor = A.neighbor(i, undefined, close, true);
      const u = actor.userData;
      const body = anatomy(actor);
      const info = scan(actor);
      if (close) {
        near(plain.height, body.height, 0.006);
        near(plain.length, body.length, 0.004);
        assert(info.draws === 1 && info.tris < 80500);
      } else {
        plain = body;
        heights.add(Math.round(body.height * 100));
        assert(info.draws === 2 && info.tris < 15500);
      }
      const { geom, parts } = u.hitSurface;
      const p = geom.attributes.position.array;
      const standing = p.slice();
      const fronts = parts.filter((q) => q.joint === u.coat).map((q) => [q.p, q.p.slice()]);
      let travel = 0;
      for (const phase of [0.184, 1.74, 3.379, 5.069, 5.903]) {
        u.stride(phase * 0.67, phase, 1, Math.sin(phase), phase > 3 ? 0.73 : 0);
        let sole = 10;
        for (let j = 1; j < p.length; j += 3) sole = Math.min(sole, p[j]);
        assert(sole > -0.003 && sole < 0.008, "planted heel " + i + " " + sole);
        for (const [current, rest] of fronts) {
          for (let j = 2; j < rest.length; j += 3) {
            if (rest[j - 1] < 0.847 && rest[j] > 0.104)
              travel = Math.max(travel, Math.abs(current[j] - rest[j]));
          }
        }
        assert(geom.attributes.normal.array.every(Number.isFinite));
      }
      assert(travel > 0.04, "the leading leg moves the coat or apron");
      u.stride(0, 0, 0);
      assert(
        standing.every((v, j) => Math.abs(v - p[j]) < 0.000001),
        "no drift in the folds or soles",
      );
      A.release(actor);
    }
  }
  assert(heights.size >= 5, "distinct statures");
});

test("the three stranded passengers kneel on a shin then rise onto both boots", () => {
  for (const i of [2, 3, 5]) {
    const g = A.neighbor(i),
      u = g.userData,
      { geom, parts } = u.hitSurface;
    const p = geom.attributes.position.array,
      rest = p.slice();
    const soles = parts.filter((part) => part.joint.position.y === -0.438);
    assert(soles.length);
    for (let d = 0; d <= 24; d++) {
      const amount = 1 - d / 24;
      u.stride(d / 48, (d * 11) / 48, 0, 0, 0.71 * amount, 0, amount);
      const low = [Infinity, Infinity, Infinity];
      for (const { joint, p: local, offset } of soles) {
        for (let j = 1; j < local.length; j += 3) {
          const zone = joint.parent.position.x > 0 ? 0 : local[j] < -0.1 ? 1 : 2;
          low[zone] = Math.min(low[zone], p[j + offset]);
        }
      }
      near(low[0], 0, 0.005);
      near(low[1], 0, 0.005);
      if (d === 0) near(low[2], 0, 0.005);
      else assert(low[2] > 0.01);
      assert(geom.attributes.normal.array.every(Number.isFinite));
    }
    u.stride(0, 0, 0);
    assert(
      rest.every((v, j) => Math.abs(v - p[j]) < 0.000001),
      "no permanent pleat after standing up",
    );
    A.release(g);
  }
});

test("arc-length delivery clocks traverse both depots continuously in either direction", () => {
  const paths = [
    { way: line },
    { nodes: [0] },
    { way: [line[0], line[0], line[1], line[2], line[2]] },
    {
      way: [
        { x: -0.1, z: 3 },
        { x: 0.1, z: 0.2 },
        { x: -0.1, z: -3.103 },
      ],
      lane: 0.491,
      speed: 1.322,
    },
    { nodes: [0, 3, 4, 6, 10] },
    { nodes: [0, 1, 13] },
    { nodes: [0, 1, 4, 6, 10, 14, 16, 18] },
  ];
  for (const [index, delivery] of paths.entries()) {
    const group = new T.Group();
    const copy = structuredClone(delivery);
    const step = A.traffic.journey(group, { kind: "cloth", ...delivery }, index);
    const clock = group.userData.haul;
    const dt = clock.cycle / Math.ceil(50 * clock.cycle);
    const position = () =>
      new T.Vector3(
        group.position.x + 0.5885 * Math.sin(group.rotation.y),
        0,
        group.position.z + 0.5885 * Math.cos(group.rotation.y),
      );
    let previous;
    let stops = 0;
    for (let j = 0; j < Math.ceil(clock.cycle / dt) + 2; j++) {
      const t = j * dt;
      const swing = step(t);
      const center = position();
      assert(Number.isFinite(clock.phase) && Math.abs(swing) <= 1.000001);
      assert(clock.pace >= 0 && clock.pace <= 1);
      if (clock.depot > 0.05) stops++;
      if (previous) {
        const velocity = center.distanceTo(previous.center) / dt;
        assert(velocity < 3.76, "one-frame delivery jump at " + t + " speed " + velocity);
        assert(Math.abs(clock.heading - previous.heading) / dt < 9, "discontinuous turn");
      }
      previous = { center, heading: clock.heading };
    }
    assert(stops > 60, "both stops represented");
    step(3.319);
    const origin = position(),
      yaw = clock.heading,
      dist = clock.distance;
    step(3.319 + clock.cycle);
    near(origin.distanceTo(position()), 0);
    near(clock.heading - yaw, Math.PI * 2);
    assert(clock.distance > dist);
    step(3.319);
    near(origin.distanceTo(position()), 0);
    near(clock.distance, dist);
    assert.deepEqual(delivery, copy);
    A.release(group);
  }
});
test("three working crews and a carter keep contact while turning, inspecting and resuming", () => {
  const colors = new Set();
  for (let i = 0; i < 4; i++) {
    const detail = i % 2 ? "fine" : "fast";
    A.detail = detail;
    const group = A.residents.porter(order(i), i);
    const u = group.userData,
      m = u.haul;
    const before = scan(group);
    const street = anatomy(group);
    assert(before.draws <= 5 && before.tris < 15500);
    assert(!u.approach);
    const view = { x: 1.8, z: 3.71 };
    u.study = true;
    u.walk(0.04, view);
    const rig = u.approach,
      cart = rig.carriage;
    const close = anatomy(rig.root);
    near(street.length, close.length, 0.004);
    near(street.height, close.height, 0.056);
    const info = scan(group);
    assert(info.tris > 40000 && info.tris <= 75000 && info.draws <= 10, JSON.stringify(info));
    colors.add(info.colour);
    assert(rig.root.visible && !u.hitSurface.draw.visible && !m.cart.visible);
    const detailSurface = rig.root.userData.hitSurface;
    const finishes = detailSurface.geom.getAttribute("finish");
    assert(finishes.array.some((v) => v > 0.85 && v <= 1.2));
    assert(finishes.array.some((v) => v < -1.5));
    if (i < 3)
      assert(
        finishes.array.some((v) => v > 1.5),
        "working light",
      );
    let lifted = 0,
      grounded = 0,
      turned = 0;
    const samples = 30;
    for (let frame = 0; frame <= samples; frame++) {
      const t = 0.04 + (frame * m.cycle) / samples;
      u.walk(t, view);
      for (const foot of rig.legs) {
        near(foot.knee.upper.scale.y, 1);
        near(foot.knee.lower.scale.y, 1);
        const a = foot.shoe.rotation.x;
        const sole = (z) => foot.shoe.position.y - 0.098 * Math.cos(a) - Math.sin(a) * z;
        const clearance = Math.min(sole(-0.067), sole(0.19));
        assert(clearance > -0.00001);
        if (clearance < 0.009) grounded++;
        if (clearance > 0.037) lifted++;
      }
      for (const [j, arm] of rig.arms.entries()) {
        const d = j ? 1 : -1;
        near(arm.elbow.upper.scale.y, 1);
        near(arm.elbow.lower.scale.y, 1);
        const target = new T.Vector3(0.234 * d, 0.795, cart.base.position.z - 0.926);
        near(arm.glove.position.distanceTo(target), 0);
        // Full-size adults reach the same shaft from a higher shoulder.
        // The elbow can still flex at the longest stride and tightest turn.
        const reach = arm.wrist.distanceTo(arm.shoulder);
        assert(reach > 0.39 && reach < arm.elbow.a + arm.elbow.b - 0.009);
        assert(arm.elbow.a + arm.elbow.b < 0.63);
      }
      const [left, right] = cart.wheels;
      near(left.position.y - 0.338, 0.001);
      near((left.rotation.x - right.rotation.x) * 0.338, m.heading * 0.852);
      if (Math.abs(m.heading) > 0.71) turned++;
    }
    assert(lifted > 6 && grounded > samples - 2 && turned > 4);
    if (i < 3) {
      const visitor = { ...view, inspect: group };
      const pose = () =>
        cart.deck.children.map((part) => [...part.position.toArray(), ...part.quaternion.toArray()]);
      const t = m.cycle + 0.04;
      const point = group.position.clone(),
        distance = m.distance,
        phase = m.phase;
      u.walk(t + 0.28, visitor);
      const parts = pose();
      u.walk(t + 0.63, visitor);
      assert(rig.arms.some((a) => Math.abs(a.fingers.rotation.z) > 0.312));
      u.walk(t + 0.92, visitor);
      near(point.distanceTo(group.position), 0);
      near(m.distance, distance);
      near(m.phase, phase);
      const changed = pose().filter((part, j) =>
        part.some((v, n) => Math.abs(v - parts[j][n]) > 0.0001),
      ).length;
      assert(changed >= 2, "the lamp and the on-board mechanism have independent pivots");
      const { visit } = rig;
      let raised = false;
      for (let frame = 5; frame <= 32; frame++) {
        u.walk(t + 0.28 + 0.131 * frame, visitor);
        const { side, grasp, tool } = visit;
        for (const [j, arm] of rig.arms.entries()) {
          const d = j ? 1 : -1;
          near(arm.elbow.lower.scale.y, 1);
          near(arm.elbow.upper.scale.y, 1);
          if (side !== d || !grasp)
            near(arm.glove.position.distanceTo(new T.Vector3(0.234 * d, 0.795, 0.251)), 0);
          else if (grasp === 1) {
            near(arm.glove.position.distanceTo(tool.position), 0);
            near(arm.glove.quaternion.angleTo(tool.quaternion), 0);
          }
        }
        if (visit.show === 1) {
          assert(visit.tool.position.y > 1.16);
          raised = true;
        }
      }
      assert(raised, "inspectors raise their own working tool");
      assert(visit.grasp > 0 && visit.show === 0);
      u.walk(t + 4.62, view);
      assert(point.distanceTo(group.position) < 0.67);
      u.walk(t + 5.3, view);
      assert.equal(visit.grasp, 0);
      near(visit.show, 0);
      const quiet = { ...visitor, steady: true };
      u.walk(t + 5.8, quiet);
      const fixed = detailSurface.geom.attributes.position.array.slice();
      u.walk(t + 8.2, quiet);
      assert.equal(visit.show, 1);
      assert(
        fixed.every((v, j) => Math.abs(v - detailSurface.geom.attributes.position.array[j]) < 0.000001),
        "reduced inspection is a still pose",
      );
    }
    u.study = false;
    u.walk(0);
    assert(!rig.root.visible && u.hitSurface.draw.visible && m.cart.visible);
    assert.deepEqual(scan(group), before);
    A.release(group);
  }
  assert.equal(colors.size, 4);
});
test("the camera follows one walker, seasons survive dialogue and hot-swapping the street", () => {
  const game = new F.World(F.initial(0));
  let people = A.residents(game);
  const [first, second] = people.children;
  assert(first && second);
  const u = first.userData;
  const aim = (actor, age = 0) => ({
    x: actor.position.x,
    z: actor.position.z + 2.05,
    yaw: 0,
    age,
    quay: { life: new T.Group() },
    pace: 0,
  });
  const target = aim(first, 0);
  assert.equal(A.streetcraft.focus(people, target), null);
  target.age = 0.3;
  assert.equal(A.streetcraft.focus(people, target), first);
  assert.equal(A.streetcraft.focus(people, { ...target, pace: 0.8 }), null);
  assert.equal(A.streetcraft.focus(people, { ...target, drag: {} }), null);
  assert.equal(A.streetcraft.focus(people, { ...target, station: true }), null);
  assert.equal(A.streetcraft.focus(people, { ...target, z: 65 }), null);
  assert.equal(A.streetcraft.focus(people, null), null);
  assert(!u.approach, "passing by costs no portrait");
  target.last = 0;
  people.userData.walk(1, target, 0.016);
  const close = u.approach.root;
  assert(close.visible && !u.hitSurface.draw.visible && !u.clasp);
  const view = scan(close);
  assert(view.draws === 1 && view.tris >= 36000 && view.tris < 80500);
  assert(!second.userData.approach);
  assert(C.found(game));
  const refresh = () => {
    const old = people;
    people = A.residents(game, old);
    A.release(old);
    assert.equal(people.children[0], first);
    people.userData.walk(1.1, target, 0.067);
    assert(!u.clasp.visible && close.userData.clasp.visible);
    assert.equal(u.clasp.userData.quarter, C.season(game.s.civic));
    assert.equal(close.userData.clasp.userData.quarter, C.season(game.s.civic));
  };
  refresh();
  const pin = close.userData.clasp;
  game.s.civic.day += C.quarter;
  refresh();
  assert.equal(pin.parent, null);
  const speaking = { ...target, actor: first, portrait: {}, inspect: first };
  people.userData.walk(2, speaking, 0.067);
  assert(
    !close.visible && !u.hitSurface.draw.visible && !u.clasp.visible,
    "conversation owns the face and rosette",
  );
  people.userData.walk(2.2, null, 0.12);
  assert(!close.visible && u.hitSurface.draw.visible && u.clasp.visible);
  people.userData.walk(2.3, { ...aim(first), last: 0 }, 0.067);
  assert(close.visible && !u.clasp.visible);
  assert.equal(u.approach.root, close, "cached rig reused");
  A.release(people);
});
test("G to Z lends one body to conversation and returns its skin, pose, shadow and rosette", () => {
  const Faces = vm.runInContext("FrostFaces", ctx);
  const game = new F.World(F.initial(0));
  assert(C.found(game));
  const before = structuredClone(game.s);
  const people = A.residents(game);
  const [guard, baker] = people.children;
  const fjord = new T.Group();
  fjord.userData.advance = () => {};
  const stroll = {
    inspect: guard,
    fjord,
    x: guard.position.x,
    z: guard.position.z + 2.07,
    cache: { key: "lane" },
  };
  people.userData.walk(1, stroll, 0.016);
  const body = guard.userData.approach.root;
  const { draw, geom } = body.userData.hitSurface;
  const pin = body.userData.clasp,
    material = draw.material;
  let releases = 0,
    ratio = 2;
  geom.addEventListener("dispose", () => releases++);
  const view = {
    people,
    game,
    stroll,
    scene: new T.Scene(),
    light: new T.PointLight(),
    sun: new T.DirectionalLight(),
    gl: { getPixelRatio: () => ratio, setPixelRatio: (r) => (ratio = r), shadowMap: {} },
    w: 960,
    h: 600,
    t: 1,
    mood: 0,
    software: true,
    fx: [],
    hero: new T.Group(),
    ring: new T.Group(),
    ctx: { clearRect() {} },
    cameraStep() {},
    landscape: new T.Group(),
    chimneys: new T.Group(),
    machines: new T.Group(),
    houses: new T.Group(),
    gate: { userData: { rotor: new T.Group(), spin() {} } },
    seaTime: { value: 0 },
  };
  view.scene.fog = new T.Fog(0, 3, 27);
  view.light.position.set(1, 2, 3);
  view.landscape.visible = false;
  for (const [i, quality, cancel] of [
    [0, "fast", false],
    [0, "auto", true],
    [0, "fine", false],
    [1, "fast", false],
  ]) {
    view.quality = quality;
    assert(Faces.start(view, i));
    assert(!Faces.start(view, i), "reopening must leave ownership alone");
    const b = view.parley;
    assert.equal(b.borrowed, i === 0);
    assert.equal(b.portrait === body, i === 0);
    let shaders = 0,
      temporary = 0;
    b.shading?.addEventListener("dispose", () => shaders++);
    if (i) b.portrait.userData.hitSurface.geom.addEventListener("dispose", () => temporary++);
    if (!cancel) {
      b.cache = { draw() {}, dispose() {} };
      b.sentence = "去看看灯。";
      const street = b.actor.userData.hitSurface.geom.getAttribute("position");
      const prior = street.version;
      Faces.draw(view, 0.064);
      assert(b.portrait.visible && b.portrait.userData.speak.open > 0);
      assert(!b.actor.userData.hitSurface.draw.visible && !b.actor.userData.clasp.visible);
      assert(!view.hero.visible && !view.ring.visible);
      if (b.shading) assert.equal(b.portrait.userData.hitSurface.draw.material, b.shading);
      b.exhibit = i;
      const face = b.portrait.userData.hitSurface.geom.getAttribute("position");
      const held = face.version;
      Faces.setup(view, b);
      for (let step = 0; step < 6; step++) Faces.draw(view, 0.115);
      assert(!b.actor.visible);
      assert.equal(face.version, held, "the lamp view suspends skinning");
      b.exhibit = -1;
      Faces.setup(view, b);
      Faces.draw(view, 0.055);
      assert(b.actor.visible && b.portrait.visible && face.version > held);
      assert.equal(street.version, prior, "hidden body does not skin while the portrait speaks");
    }
    view.gl.shadowMap.needsUpdate = false;
    Faces.stop(view);
    Faces.stop(view);
    near(b.actor.position.distanceTo(b.subject), 0);
    assert.equal(temporary, i);
    assert.equal(shaders, quality === "fine" ? 0 : 1);
    assert.equal(releases, 0);
    assert.equal(body.userData.speak, null);
    assert.equal(body.userData.clasp, pin);
    assert.equal(draw.material, material);
    assert(body.visible && pin.visible && guard.visible && !guard.userData.hitSurface.draw.visible);
    assert(!baker.userData.approach && baker.userData.hitSurface.draw.visible);
    assert(view.hero.visible && view.ring.visible && !view.landscape.visible);
    assert(view.gl.shadowMap.needsUpdate && stroll.fresh && stroll.cache.key === "");
    assert(view.scene.fog.near === 3 && view.scene.fog.far === 27 && ratio === 2);
    assert(view.light.position.equals(new T.Vector3(1, 2, 3)));
  }
  assert.deepEqual(game.s, before);
  A.release(people);
  assert.equal(releases, 1);
});
test("a visitor directly behind a neighbor gets a bounded turn without a sliding root", () => {
  const people = A.residents(new F.World(F.initial(0)));
  const walker = people.children[0],
    origin = walker.position.clone();
  const start = walker.rotation.y;
  const visitor = { x: origin.x - 2.1 * Math.sin(start), z: origin.z - 2.1 * Math.cos(start) };
  const angle = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  let time = 0;
  for (const dt of [0.18, 0.016, 0.067, 0.18, 0.09, 0.029, 0.1, 0.18, 0.18, 0.18]) {
    const previous = walker.rotation.y;
    time += dt;
    walker.userData.walk(time, visitor, dt);
    near(origin.distanceTo(walker.position), 0);
    assert(angle(walker.rotation.y - previous) <= 5.93 * dt);
    assert(walker.userData.hitSurface.geom.attributes.position.array.every(Number.isFinite));
  }
  assert(angle(start + Math.PI - walker.rotation.y) < 0.01);
  A.release(people);
});
test("G keeps the speaker in view while a moving trolley crosses and clears the shot", () => {
  const Street = vm.runInContext("FrostPromenade", ctx);
  const game = new F.World(F.initial(0));
  const before = structuredClone(game.s);
  const people = A.residents(game);
  const first = people.children[0];
  const w = { grid: P.make().finish(), camera: new T.PerspectiveCamera() };
  Street.visit({ game, people, stroll: w });
  assert.equal(w.visiting, first);
  const z = first.position.z + 0.37;
  const cart = A.residents.porter(
    {
      kind: "goods",
      lane: 0,
      speed: 1.6,
      way: [
        { x: first.position.x - 1.1, z },
        { x: first.position.x + 4.5, z },
      ],
    },
    0,
  );
  const follower = A.residents.porter(
    {
      kind: "water",
      lane: 0,
      speed: 1.6,
      way: [
        { x: first.position.x - 4.84, z },
        { x: first.position.x + 4.2, z },
      ],
    },
    0,
  );
  people.add(cart, follower);
  let hidden = 0;
  const speeds = [];
  for (let i = 0; i <= 26; i++) {
    const previous = cart.position.x;
    const rear = follower.position.x;
    people.userData.walk(i / 6, w, 1 / 6);
    speeds.push(follower.position.x - rear);
    if (!cart.visible && Math.abs(cart.position.x - previous) > 0.11) hidden++;
    assert(first.userData.approach.root.visible);
    assert.equal(A.streetcraft.focus(people, w), first);
  }
  assert(hidden >= 6, "crossing cart continues moving through the hidden section");
  assert(cart.visible, "reappears beyond the speaker");
  assert(follower.userData.waiting && follower.visible, "the next driver waits clear of the speaker");
  assert(
    speeds.some((dx) => dx > 0.08 && dx < 0.22),
    "slows before the stop",
  );
  for (const dx of speeds.slice(-4)) near(dx, 0);
  const where = follower.position.clone(),
    wheels = follower.userData.haul.distance;
  assert(first.position.x - where.x > 2.05);
  Street.rotate(w, -0.1, 0);
  assert.equal(w.visiting, null);
  people.userData.walk(26 / 6 + 0.05, w, 0.05);
  const dx = follower.position.x - where.x;
  assert(dx > 0 && dx < 0.036, "gradual release");
  near(follower.userData.haul.distance - wheels, dx);
  people.userData.walk(26 / 6 + 0.21, w, 0.16);
  assert(follower.position.x > where.x + 0.06);
  assert(!follower.userData.waiting);
  assert.deepEqual(game.s, before);
  A.release(people);
});
test("two approaches to a stopped patrol form a queue and depart without jumping", () => {
  const game = new F.World(F.initial(0));
  const people = A.residents(game);
  const before = structuredClone(game.s);
  const pump = A.residents.porter(
    {
      ward: 0,
      kind: "patrol",
      lane: 0,
      level: 1,
      way: [
        { x: 0, z: -5 },
        { x: 0, z: 5 },
      ],
    },
    0,
  );
  const station = pump.position.clone();
  const z = station.z + 1.177;
  function crossing(start) {
    return A.residents.porter(
      {
        kind: "cloth",
        lane: 0,
        speed: 1.6,
        way: [
          { x: start, z },
          { x: 4, z },
        ],
      },
      0,
    );
  }
  const front = crossing(-4.11),
    rear = crossing(-7.57);
  people.add(rear, front, pump);
  const w = { x: 0.1, z: station.z + 3.45, inspect: pump };
  const original = people.children.slice();
  let stamp = 0;
  const along = [];
  let pauseAt = null;
  for (let i = 0; i < 34; i++) {
    const dt = [0.18, 0.135, 0.078, 0.119][i % 4];
    stamp += dt;
    people.userData.walk(stamp, w, dt);
    near(station.distanceTo(pump.position), 0);
    near(front.position.z, z);
    near(rear.position.z, z);
    assert.equal(front.userData.crossing, false);
    assert.equal(rear.userData.crossing, false);
    assert(front.position.x - rear.position.x > 2.31, "carriers do not ride over each other's heels");
    assert(-front.position.x > 2.31, "clearance at a perpendicular axle");
    if (front.userData.waiting && rear.userData.waiting) {
      along.push(front.userData.haul.distance, rear.userData.haul.distance);
      pauseAt ??= stamp;
    }
  }
  assert(pauseAt !== null && stamp - pauseAt > 0.64, "pause through several frames");
  for (let i = 1; i <= 6; i++) near(along.at(-i), along.at(-i - 2));
  assert(front.visible && rear.visible);
  assert(
    people.children.every((p, i) => original[i] === p),
    "G keeps street order",
  );
  const x = front.position.x,
    y = rear.position.x;
  people.userData.walk(stamp + 0.08, null, 0.08);
  for (const [p, old] of [
    [front, x],
    [rear, y],
  ]) {
    assert(p.position.x > old && p.position.x - old < 0.04);
    assert(!p.userData.waiting);
  }
  people.userData.walk(stamp + 0.24, null, 0.16);
  assert(front.position.x - x > 0.13 && rear.position.x - y > 0.13);
  assert.deepEqual(game.s, before);
  A.release(people);
});
test("the actual watch can wait for inspection and switching crews evicts the oldest rig", () => {
  const game = new F.World(F.initial(0)),
    s = game.s;
  s.buildings[0].level = 2;
  assert(C.found(game) && W.charter(game, -1));
  assert(W.deploy(game, 0, s.buildings[0].site, false, F.plots, C.roadMap(s.civic.paving)));
  const people = A.residents(game);
  const crews = people.children.filter((p) => p.userData.delivery?.ward != null);
  assert.equal(crews.length, 3);
  assert.equal(crews[0].userData.delivery.nodes.length, 1);
  const before = structuredClone(s);
  const visit = (person, i) => {
    const p = person.position;
    const town = { x: p.x, z: p.z + 2.818, inspect: person };
    people.userData.walk(1.1 + i * 0.45, town, 0.1);
    assert.equal(A.streetcraft.focus(people, town), person);
    const visible = people.children.filter((p) => p.userData.approach?.root.visible);
    assert.equal(visible.length, 1);
    assert.equal(visible[0], person);
    assert(people.userData.studies.length <= 3);
  };
  const old = people.children[0];
  visit(old, 0);
  const detail = old.userData.approach.root;
  let disposed = 0;
  detail.userData.hitSurface.geom.addEventListener("dispose", () => disposed++);
  for (let i = 0; i < 3; i++) visit(crews[i], i + 1);
  assert.equal(old.userData.approach, null);
  assert.equal(disposed, 1);
  assert.equal(detail.parent, null);
  assert.equal(people.userData.refresh(), false);
  assert.deepEqual(s, before);
  assert(W.charter(game, 1));
  assert(people.userData.refresh());
  assert.equal(people.userData.studies.length, 0);
  assert(crews.every((p) => p.parent === null));
  A.release(people);
});
test("a shared southern lane uses the smaller carter only from street level", () => {
  const B = ctx.FrostBorough;
  const game = new F.World(F.initial(0));
  const quote = B.quote(game.s, B.settlement());
  assert(C.develop(game, quote));
  const state = structuredClone(game.s);
  const net = B.network(game.s.civic.south.tiles),
    work = B.crew(net, C.roster(game.s).free);
  const life = A.procession.newLife(),
    docks = new T.Group(),
    cam = new T.PerspectiveCamera();
  docks.userData.mills = new Map();
  // The block preview can hide unfinished chimney stacks while the
  // carters retain their real routes and dispatch order.
  life.userData.update(net, work, -1, new Set(work.stages.map((s) => s.t.at)), 4);
  life.userData.advance(0.016, 1, cam, docks);
  const carts = life.children.filter((p) => p.userData.delivery);
  assert(carts.length > 0 && carts.length <= 4);
  assert(carts.every((p) => !p.userData.approach));
  const selected = carts[0];
  const p = selected.position,
    y = selected.rotation.y;
  const guest = {
    x: p.x + 0.417 * Math.sin(y),
    z: p.z + 0.417 * Math.cos(y) + 1.724,
    yaw: 0,
    age: 1,
    quay: { life },
  };
  life.userData.advance(0.016, 1.02, cam, docks, guest);
  guest.age += 0.28;
  life.userData.advance(0.016, 1.04, cam, docks, guest);
  const framed = carts.filter((p) => p.userData.approach?.root.visible);
  assert.equal(framed.length, 1);
  const actor = framed[0],
    u = actor.userData;
  near(actor.scale.y, 0.709);
  assert(u.approach && u.study && !u.hitSurface.draw.visible);
  life.userData.advance(0.05, 1.19, cam, docks);
  assert(!u.study && u.hitSurface.draw.visible && !u.approach.root.visible);
  life.userData.update(net, { stages: [], walks: [] }, -1, null, 4);
  assert.equal(actor.parent, null);
  assert.equal(life.userData.studies.length, 0);
  assert.equal(life.userData.candidate, null);
  assert.deepEqual(game.s, state);
  A.release(life);
});
test("the inspector sees a crew beyond an overhanging wall without changing its service route", () => {
  const Street = vm.runInContext("FrostPromenade", ctx);
  const game = new F.World(F.initial(0)),
    s = game.s;
  s.buildings[0].level = 2;
  assert(C.found(game) && W.charter(game, -1));
  const delivery = {
    ward: 0,
    kind: "patrol",
    way: [
      { x: 0, z: -7 },
      { x: 0, z: 7 },
    ],
    level: 2,
  };
  const car = A.residents.porter(delivery, 0);
  car.userData.walk(1.47);
  const location = car.position.clone();
  const landscape = new T.Group(),
    people = new T.Group();
  landscape.add(people);
  people.add(car);
  const wall = new T.Mesh(new T.BoxGeometry(0.98, 1.6, 1.05), new T.MeshBasicMaterial());
  wall.position.set(location.x, 1.27, location.z + 0.091);
  landscape.add(wall);
  const map = P.make();
  map.block(wall.position.x, wall.position.z, 0.5, 0.55);
  const w = { grid: map.finish(), branches: P.make().finish(), camera: new T.PerspectiveCamera() };
  const view = { game, landscape, people, stroll: w };
  const old = structuredClone(s);
  const eye = new T.Vector3(location.x + 2.4, 1.82, location.z);
  const aim = new T.Vector3(location.x, 1.54, location.z + 0.1);
  assert(!A.streetcraft.glass(view, location.x, location.z)(eye, aim));
  assert(Street.watch(view));
  assert.equal(w.inspect, car);
  assert(P.clear(w.grid, w.x, w.z));
  const stopped = car.position.clone();
  assert(stopped.distanceTo(location) > 0.73, "choose a clear stop before cutting to this angle");
  const open = A.streetcraft.glass(view, stopped.x, stopped.z);
  eye.set(w.x, w.camera.position.y, w.z);
  aim.set(stopped.x, 1.54, stopped.z + 0.1);
  assert(open(eye, aim));
  car.userData.walk(3.71, w);
  near(stopped.distanceTo(car.position), 0);
  car.userData.walk(3.72);
  assert(stopped.distanceTo(car.position) < 0.04, "release at the same point");
  assert.deepEqual(s, old);
  A.release(landscape);
});
test("scaled southern chassis and ordinary chassis cover a metre on the same road", () => {
  const a = new T.Group(),
    b = new T.Group();
  b.scale.setScalar(0.709);
  const data = {
    kind: "cloth",
    speed: 1.4,
    way: [
      { x: 0, z: 0 },
      { x: 0, z: 14 },
    ],
  };
  const one = A.traffic.journey(a, data, 0),
    two = A.traffic.journey(b, data, 0);
  let start = 0;
  for (const stamp of [1, 2]) {
    one(stamp);
    two(stamp);
    const l = a.userData.haul,
      r = b.userData.haul;
    near(a.position.z + 0.5885, b.position.z + 0.5885 * b.scale.z);
    near(l.distance, r.distance * b.scale.z);
    near(l.phase, r.phase * b.scale.z);
    if (stamp === 1) start = r.distance;
    else near((r.distance - start) * b.scale.z, data.speed);
  }
  A.release(a);
  A.release(b);
});

test("the pike is carried by a bent wrist clear of the vambrace, knees and paving on both rigs", () => {
  const v = new T.Vector3(),
    toShaft = new T.Matrix4();
  for (const walking of [false, true])
    for (const portrait of [false, true]) {
      const actor = A.neighbor(0, undefined, portrait, walking),
        u = actor.userData,
        shaft = actor.getObjectByName("watch-pike"),
        flag = actor.getObjectByName("watch-pennant"),
        sword = actor.getObjectByName("watch-hanger");
      assert.equal(shaft.parent.name, "left-bracer");
      assert.equal(flag.parent, shaft);
      const { geom, parts } = u.hitSurface;
      let clearance = 1,
        roll = 0,
        swing = 0;
      const neutral = geom.attributes.position.array.slice();
      for (const phase of [0, 0.614, 1.57, 2.854, 4.712, 5.664, 6.418, 7.037]) {
        const time = 0.19 + phase * 0.719;
        if (phase > 6.5) u.speak = { open: 0.78, emphasis: 0.6, tilt: 0.08, nod: 0.13, armLift: 0.88 };
        u.stride(time, phase, phase > 6 ? 0 : 1, Math.sin(time), phase > 4 ? 0.81 : 0);
        actor.updateMatrixWorld(true);
        const bottom = shaft.localToWorld(new T.Vector3(0, -0.946, 0)),
          top = shaft.localToWorld(new T.Vector3(0, 1.157, 0));
        assert(bottom.y > 0.01 && top.y > 2.1, "iron tip or ferrule entered the ground");
        assert(top.sub(bottom).normalize().y > 0.98, "unrestrained swing");
        roll = Math.max(roll, Math.abs(flag.rotation.y));
        swing = Math.max(swing, Math.abs(sword.rotation.x - 0.617));
        // Move each other joint's actual source vertices into shaft space.
        // This detects a shaft that was simply moved to the side in front view.
        for (const part of parts) {
          if (part.joint === shaft || part.joint === flag) continue;
          toShaft.copy(shaft.matrixWorld).invert().multiply(part.joint.matrixWorld);
          for (let j = 0; j < part.p.length; j += 3) {
            v.fromArray(part.p, j).applyMatrix4(toShaft);
            if (v.y < -0.946 || v.y > 1.157) continue;
            const radius = v.y > 0.859 ? 0.047 : v.y > 0.681 ? 0.023 : Math.abs(v.y) < 0.151 ? 0.0185 : 0.016;
            clearance = Math.min(clearance, Math.hypot(v.x, v.z) - radius);
          }
        }
      }
      assert(clearance > 0.009, "touching the shaft outside the glove");
      assert(roll > 0.1 && swing > 0.09);
      delete u.speak;
      u.stride(0, 0, 0);
      const back = geom.attributes.position.array;
      assert(
        back.every((k, j) => Math.abs(k - neutral[j]) < 1e-6),
        "weapon drifted after speech",
      );
      A.release(actor);
    }
});

test("street drivers keep their badge, blink and independent dyes below inspection range", () => {
  const looks = new Set();
  for (let i = 0; i < 4; i++) {
    const duty = order(i),
      ref = structuredClone(duty);
    const group = A.residents.porter(duty, i),
      u = group.userData;
    const eyes = group.getObjectByName("worker-eyes");
    const skull = u.worker.skull;
    const t = 0.193 + (3.143 + 0.164 * skull) * 3 - (skull * 0.451 + i * 0.749 + 0.69);
    const before = scan(group);
    looks.add(before.colour);
    const material = u.hitSurface.draw.material;
    u.walk(t, null);
    assert(eyes.scale.y < 0.1);
    u.walk(t + 0.4, null);
    assert.equal(eyes.scale.y, 1);
    assert.equal(u.hitSurface.draw.material, material);
    assert(!u.approach, "a distant worker loaded the studio model");
    assert.deepEqual(duty, ref);
    A.release(group);
    if (i < 3) {
      for (const close of [false, true]) {
        const badges = new Set();
        for (let rank = 0; rank <= 3; rank++) {
          const form = new A.Form();
          A.patrol.uniform(form, i, rank, close);
          const jacket = form.bake(),
            info = scan(jacket);
          badges.add(info.colour);
          A.release(jacket);
        }
        assert.equal(badges.size, 4, "the uniform lost a service stripe");
      }
    }
  }
  assert.equal(looks.size, 4);
});
