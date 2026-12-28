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
    "land",
    "curtain-art",
    "counterweight",
    "sling",
    "trebuchet",
    "engineyard",
    "storehouse",
    "manor",
    "grounds",
    "parcels",
    "effects",
    "survey",
    "procession",
    "quaywalk",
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

test("the ring road clears the returning knight and both fountains, including the short watch beat", () => {
  // Collect every straight, turn and terminus next to the two fountain
  // sites, as well as deliveries which cross to the opposite side.
  const routes = [];
  for (const [site, across, outer, north, south] of [
    [3, 4, 5, 0, 7],
    [4, 3, 6, 19, 8],
  ]) {
    const from = [null, north, south, outer];
    const to = site === 3 ? [null, 19, 8, 6] : [null, 0, 7, 5];
    for (const a of from) {
      for (const b of to) routes.push([a, site, across, b].filter((k) => k !== null));
      for (const b of from) if (a !== b || a === null) routes.push([a, site, b].filter((k) => k !== null));
    }
  }
  let closest = Infinity,
    axle = Infinity,
    body = Infinity,
    passage = 0,
    blocked = 0,
    fastest = 0,
    steps = 0;
  for (const [i, nodes] of routes.entries()) {
    const group = new T.Group(),
      reference = new T.Group();
    const local = nodes.length === 1;
    const delivery = local ? { nodes, kind: "patrol", ward: 1 } : { nodes, kind: "food" };
    const road = C.path(nodes);
    const move = A.traffic.journey(group, delivery, i);
    const old = A.traffic.journey(reference, { ...delivery, way: road }, i);
    const haul = group.userData.haul;
    const probe = {};
    near(haul.cycle, reference.userData.haul.cycle);
    const count = Math.ceil(haul.cycle * 40);
    let prev;
    for (let tick = 0; tick <= count; tick++) {
      const t = (haul.cycle * tick) / count;
      haul.probe(t, probe);
      const { x, z, x1, z1, sin, cos } = probe;
      const center = [x + 0.5885 * sin, z + 0.5885 * cos];
      if (prev)
        fastest = Math.max(
          fastest,
          (Math.hypot(center[0] - prev[0], center[1] - prev[1]) * count) / haul.cycle,
        );
      prev = center;
      if (tick % 29 === 0) {
        old(t);
        move(t);
        near(group.position.x, x);
        near(group.position.z, z);
        near(haul.pivot, reference.userData.haul.pivot);
        near(haul.depot, reference.userData.haul.depot);
        assert.equal(haul.returning, reference.userData.haul.returning);
      }
      if (Math.abs(x) > 5 || Math.abs(z) > 6) continue;
      steps++;
      const along = Math.max(0, Math.min(1.243, -x * sin - z * cos));
      closest = Math.min(closest, Math.hypot(x + along * sin, z + along * cos));
      for (const side of [-1, 1]) {
        // In the cart frame test the tyre and bed extents against
        // the outer stone course of each basin, including pivots.
        const dx = side * 2.782 - x1,
          dz = 3.318 - z1;
        const X = Math.abs(dx * cos - dz * sin),
          Z = dx * sin + dz * cos;
        axle = Math.min(axle, Math.hypot(Math.max(0, X - 0.495), Math.max(0, Math.abs(Z - 0.012) - 0.333)));
        body = Math.min(body, Math.hypot(Math.max(0, X - 0.382), Math.max(0, Math.abs(Z + 0.07) - 0.52)));
      }
      // Count the box centres under the knight on the fixed home
      // projection separately from world-space clearance. A few frames
      // at the ends of the turns can still overlap the boots.
      if (Math.abs(x1) < 0.8 && z1 > 0) {
        passage++;
        if (z1 < 2.09) blocked++;
      }
    }
    assert.deepEqual(C.path(nodes), road);
    A.release(group);
    A.release(reference);
  }
  assert.equal(routes.length, 58);
  assert(steps > 30000);
  assert(closest > 1.18, "a cart cut through the homecoming circle: " + closest);
  assert(axle > 0.89 && body > 0.89, "fountain clearance: " + Math.min(axle, body));
  assert(fastest < 3.76);
  assert(passage > 500 && blocked < passage * 0.14);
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
test("a shared southern lane uses the smaller carter only from street level", (t) => {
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
  // At a stop, the worker can still breathe and look around.
  const turnAt = actor.position.clone(),
    wheel = u.haul.distance;
  u.haul.rate = 0;
  u.walk(u.transit.clock, guest);
  const posture = u.approach.pivot.matrix.clone();
  u.haul.gestureTime += 0.71;
  u.walk(u.transit.clock, guest);
  assert(!u.approach.pivot.matrix.equals(posture));
  near(actor.position.distanceTo(turnAt), 0);
  near(u.haul.distance, wheel);
  const far = { ...guest, x: 0, z: -8 };
  const walking = t.mock.method(u, "walk");
  life.userData.advance(0.05, 1.19, cam, docks, far);
  assert(!u.study && u.hitSurface.draw.visible && !u.approach.root.visible);
  assert.equal(walking.mock.callCount(), 1, "dismissing the close-up still restores the distant cart");
  for (let i = 1; i <= 35; i++) {
    life.userData.advance(0.11, 1.19 + i * 0.11, cam, docks, far);
    const p = {};
    u.haul.probe(u.transit.clock, p);
    near(actor.position.x, p.x);
    near(actor.position.z, p.z);
    near(Math.sin(actor.rotation.y), p.sin);
  }
  assert.equal(walking.mock.callCount(), 1, "the invisible driver skips skinning");
  assert.notEqual(wheel, u.haul.distance, "the vehicle still advances along its route");
  life.userData.advance(0.05, 5.09, cam, docks);
  assert.equal(walking.mock.callCount(), 2, "the full planning view needs every driver");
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

test("the right hand finds the moving visor or spectacles with fixed-length bones on both street meshes", () => {
  const m = new T.Matrix4(),
    p = new T.Vector3();
  for (const i of [0, 4])
    for (const close of [false, true]) {
      const person = A.neighbor(i, undefined, close, true);
      const u = person.userData,
        head = u.expression.head;
      const hand = person.getObjectByName("right-bracer");
      const finger = u.hitSurface.parts.filter((part) => part.joint === hand);
      const elbow = hand.position.clone();
      // Model-space contact centre on the rolled lower edge or the temple wire.
      const mark = i === 0 ? new T.Vector3(0.104, 0.056, 0.127) : new T.Vector3(0.09, -0.009, 0.143);
      for (const facing of [-0.93, -0.69, 0, 0.73, 0.93]) {
        for (const age of [0.37, 3.11, 5.713]) {
          u.stride(age, age * 0.411, age > 5 ? 0 : 0.3, facing, 1);
          person.updateMatrixWorld(true);
          const touch = mark.clone().applyMatrix4(head.matrixWorld);
          m.copy(hand.matrixWorld);
          let nearest = 1;
          for (const { p: xyz } of finger)
            for (let j = 0; j < xyz.length; j += 3) {
              if (xyz[j + 1] > -0.38) continue;
              nearest = Math.min(nearest, p.fromArray(xyz, j).applyMatrix4(m).distanceTo(touch));
            }
          assert(nearest < 0.014, "fingertip drift " + i + " " + nearest);
          near(hand.position.distanceTo(elbow), 0);
          for (const joint of [hand, hand.parent]) near(joint.scale.distanceTo(p.set(1, 1, 1)), 0);
        }
      }
      A.release(person);
    }
});

test("sword hilts clear the swinging bracer as both watch officers change stance", () => {
  const m = new T.Matrix4(),
    v = new T.Vector3();
  for (const i of [0, 3])
    for (const close of [false, true]) {
      const person = A.neighbor(i, undefined, close, true);
      const u = person.userData,
        hand = person.getObjectByName("right-bracer");
      const sword = person.getObjectByName("watch-hanger");
      const parts = u.hitSurface.parts.filter((part) => part.joint === sword);
      let gap = 1;
      for (let k = 0; k < 32; k++) {
        const phase = (k * Math.PI) / 12;
        const greet = Math.max(0, (k - 23) / 8);
        u.stride(phase * 0.717, phase, k < 24 ? 1 : 0, Math.sin(phase), greet);
        person.updateMatrixWorld(true);
        m.copy(hand.matrixWorld).invert().multiply(sword.matrixWorld);
        // Test the sword vertices in elbow space against the cylindrical
        // bracer and the flared ends of the cuff.
        for (const { p } of parts)
          for (let j = 0; j < p.length; j += 3) {
            v.fromArray(p, j).applyMatrix4(m);
            const y = Math.max(-0.227, Math.min(-0.02, v.y));
            gap = Math.min(gap, Math.hypot(v.x, v.y - y, v.z) - 0.05);
          }
      }
      assert(gap > 0.003 && gap < 0.15, "bracer clearance " + i + " " + gap);
      A.release(person);
    }
});

test("the herbalist and tailor carry their wares in the free hand and leave them in town", () => {
  for (const i of [2, 4]) {
    const key = i === 2 ? "herbalist-starleaf" : "tailor-bobbin";
    for (const detail of [false, true]) {
      const person = A.neighbor(i, undefined, detail, true);
      const prop = person.getObjectByName(key);
      assert.equal(prop.parent, person.getObjectByName("left-bracer"));
      const at = new T.Vector3(),
        first = prop.getWorldPosition(at).clone();
      const grip = prop.position.clone();
      assert(grip.y < -0.33 && grip.y > -0.397);
      person.userData.stride(0.536, 1.42, 0.946, 0.33, 0);
      assert(prop.getWorldPosition(at).distanceTo(first) > 0.012);
      person.userData.stride(1.437, 1.42, 0, 0, 1);
      near(prop.position.distanceTo(grip), 0);
      assert(person.userData.hitSurface.parts.some((p) => p.joint === prop && p.p.length > 100));
      A.release(person);
    }
    const palette = [0xb67d55, 0x473021, 0x926746, 0x694129, 0xa37145, 0x261918, 0x1d3232, 1.023, 1.013];
    palette[0] = A.complexion(palette[0]);
    const rescue = A.neighbor(i, palette, true, true);
    assert(!rescue.getObjectByName(key));
    A.release(rescue);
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

test("southern masonry keeps the two approaches walkable and the grouped lots pickable after a redesign", () => {
  const B = ctx.FrostBorough,
    S = A.parcels,
    walk = vm.runInContext("FrostPromenade", ctx);
  const town = B.initial();
  for (const op of B.settlement()) assert.equal(B.change(town.tiles, op, 6), "");
  const old = structuredClone(town);
  const docks = S.assemble(town.tiles);
  const marker = docks.children[0];
  const info = scan(docks),
    entrance = scan(marker);
  assert(info.tris < 106000 && info.draws <= 63, JSON.stringify(info));
  assert(entrance.tris < 50000 && entrance.draws === 5, JSON.stringify(entrance));
  const map = () =>
    walk.survey({
      landscape: docks,
      gate: { userData: {} },
      game: { s: { buildings: [] } },
      stroll: { quay: { docks, net: docks.userData.network } },
    });
  const grid = map();
  const quay = vm.runInContext("FrostQuayWalk", ctx);
  const w = {
    grid,
    camera: new T.PerspectiveCamera(),
    quay: { docks, net: docks.userData.network, work: { by: new Map() }, life: { children: [] } },
  };
  assert(walk.quay({ stroll: w }));
  let inReach = false;
  quay.find(w, (p, hit, radius, bias, offset) => {
    if (hit.quay !== B.gate) return;
    assert(Math.hypot(p.x - w.x, p.z - w.z) < radius);
    assert(P.visible(grid, w, p, offset));
    assert(bias < 0);
    inReach = true;
  });
  assert(inReach);
  // The gate uses small subranges of the same two static batches.
  // Turning motion off must recover the exact marks, without drift,
  // repeated uploads or a changed walking map.
  const cloth = marker.children.find((m) => m.geometry.attributes.sails).geometry.attributes;
  const lamp = marker.children.find((m) => m.geometry.attributes.pane).geometry.attributes;
  const parts = [cloth.position, lamp.color];
  const original = parts.map((a) => a.array.slice());
  const rev = () => parts.map((a) => a.version);
  const cold = rev();
  Object.assign(w.quay, { zone: 1, mood: 0, sunZ: 0 });
  w.quay.life.userData = { advance() {} };
  const move = (t, steady = false) => {
    w.steady = steady;
    quay.advance({ t, mood: 0, sun: { position: { z: 0 } } }, w, 0);
  };
  move(1, true);
  assert.deepEqual(rev(), cold);
  move(1.57);
  assert.deepEqual(
    parts.map((a) => a.updateRanges.length),
    [2, 4],
  );
  const warm = rev();
  move(1.57);
  assert.deepEqual(rev(), warm);
  for (const [index, attribute] of parts.entries()) {
    const count = attribute.updateRanges.reduce((n, q) => n + q.count, 0);
    assert(count > 0 && count < 1200);
    for (const { start, count } of attribute.updateRanges) {
      const live = attribute.array,
        base = original[index];
      let peak = 0;
      for (let j = start; j < start + count; j++) peak = Math.max(peak, Math.abs(live[j] - base[j]));
      assert(peak > 0.001 && peak < 0.14);
    }
  }
  assert.deepEqual(map(), grid);
  // The nearest lamps and both tower flags should remain clear of
  // the top controls and town map, also at the minimum desktop size.
  const q = (w.z - 28.11) / 12.46;
  const eye = 1.816 - 0.461 * q * q * (3 - 2 * q) + P.floor(w.x, w.z);
  for (const [width, height] of [
    [960, 600],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
  ]) {
    const cam = w.camera;
    cam.fov = w.fov;
    cam.aspect = width / height;
    cam.position.set(w.x, eye, w.z);
    cam.rotation.set(w.pitch, w.yaw, 0, "YXZ");
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const pt = new T.Vector3(),
      sides = new Set();
    for (const m of marker.children) {
      if (!m.isMesh) continue;
      const { position, sails, pane } = m.geometry.attributes;
      for (let j = 0; j < position.count; j++) {
        const flag = sails?.getX(j),
          lamp = pane && Math.abs(position.getZ(j) - 36.357) < 0.26;
        if (!flag && !(lamp && height === 600)) continue;
        pt.fromBufferAttribute(position, j).applyMatrix4(m.matrixWorld).project(cam);
        const x = (pt.x + 1) * 0.5 * width,
          y = (1 - pt.y) * 0.5 * height;
        assert(
          x > 145 && x < width - 18 && y > 75 && y < height - 151,
          JSON.stringify({ width, height, x, y }),
        );
        if (flag) sides.add(Math.sign(position.getX(j)));
      }
    }
    assert.equal(sides.size, 2);
  }
  move(2);
  move(3, true);
  const still = rev();
  move(4, true);
  assert.deepEqual(rev(), still);
  for (const [i, a] of parts.entries()) assert.deepEqual(a.array, original[i]);
  for (let x = -1; x <= 1; x += 0.5) {
    const p = { x, z: 24 };
    P.move(grid, p, 0, 19);
    near(p.x, x);
    near(p.z, 43);
    P.move(grid, p, 0, -19);
    near(p.x, x);
    near(p.z, 24);
  }
  const p = { x: 0, z: 24 };
  P.move(grid, p, 0, 32);
  near(p.z, 56);
  const u = docks.userData,
    generation = u.version;
  const routes = (snow) => {
    const net = u.network,
      marked = new Set();
    for (const { group } of u.blocks.values()) {
      for (const m of group.children) {
        if (!m.isMesh) continue;
        const { position, route, pane, sails } = m.geometry.attributes;
        const ids = m.userData.owners;
        assert.equal(ids.length, position.count);
        assert(ids.every(B.land));
        for (const attr of [route, pane, sails]) if (attr) assert.equal(attr.count, ids.length);
        if (!route) continue;
        assert.notEqual(m.material, A.soil);
        for (let j = 0; j < ids.length; j++) {
          const key = route.getX(j);
          assert.equal(key >= 64, snow);
          const exit = key % 64;
          if (!exit) continue;
          const i = ids[j],
            site = net.cells[i];
          assert.equal(site.k, 0);
          const ways = B.around[i].map((n, k) => net.cells[n]?.k === 0 || (i === B.gate && !k));
          const bits = ways.reduce((mask, open, k) => mask | (Number(open) << k), 0);
          assert.equal(exit, 1 + bits + (site.l === 2 ? 16 : 0));
          marked.add(i);
        }
      }
    }
    assert.equal(marked.size, town.tiles.filter((t) => !t.k).length);
  };
  routes(false);
  // A roof, windmill or courtyard reached by a real ray should name
  // its authoring lot, even though its material is now a local clone.
  const caster = new T.Raycaster();
  for (const { t } of u.network.sites) {
    const { x, z } = S.center(t);
    caster.set(new T.Vector3(x, 24, z), new T.Vector3(0, -1, 0));
    const hit = caster.intersectObject(docks, true).find((o) => !o.object.material.transparent);
    const q = hit?.object.userData;
    assert.equal(q?.lot ?? q?.owners?.[hit.face.a], t.at, B.types[t.k].name);
  }
  assert.equal(S.assemble(town.tiles, 0, docks), docks);
  assert.equal(u.version, generation);
  assert.deepEqual(town, old);
  const first = B.index(8, 5),
    second = B.index(9, 5);
  assert.equal(B.change(town.tiles, B.place(second), 6), "");
  assert.equal(B.change(town.tiles, { op: "rise", at: first }, 6), "");
  S.assemble(town.tiles, 0, docks);
  assert(u.version > generation && u.version < generation + u.blocks.size);
  routes(false);
  const oldGrid = map(),
    locals = new Set();
  for (const { group } of u.blocks.values())
    for (const m of group.children) if (m.geometry?.attributes.route) locals.add(m.material);
  assert(locals.size > 0);
  const listener = () => shared++;
  let released = 0,
    shared = 0;
  A.soil.addEventListener("dispose", listener);
  A.maps[5].addEventListener("dispose", listener);
  for (const material of locals) material.addEventListener("dispose", () => released++);
  try {
    S.assemble(town.tiles, 3, docks, { compact: true });
    assert.equal(docks.children[0], marker);
    routes(true);
    assert.equal(released, locals.size);
    const after = map();
    for (let i = 0; i < 217; i++) {
      const z = 27 + i * 0.1;
      assert.equal(P.clear(after, 0, z), P.clear(oldGrid, 0, z));
      assert(P.clear(after, 0, z));
    }
    const hidden = new Set([B.index(7, 0)]);
    S.assemble(town.tiles, 3, docks, { compact: true, veil: hidden });
    routes(true);
    S.assemble(town.tiles, 3, docks, { compact: true });
    routes(true);
    A.release(docks);
    assert.equal(shared, 0);
  } finally {
    A.soil.removeEventListener("dispose", listener);
    A.maps[5].removeEventListener("dispose", listener);
  }
});

test("a retained street view moves only the gate cloth and panes and can stop them in the same frame", () => {
  const B = ctx.FrostBorough,
    quay = vm.runInContext("FrostQuayWalk", ctx);
  const { tiles } = B.initial();
  const settings = { streetCache: true };
  const docks = A.parcels.assemble(tiles, 0, null, settings),
    live = docks.userData.gateMotion;
  const w = {
    x: 0,
    z: 33.09,
    camera: new T.PerspectiveCamera(),
    quay: { zone: 1, sunZ: 0, mood: 0, docks, life: { children: [], userData: { advance() {} } } },
  };
  const step = (t, steady = false) => {
    w.steady = steady;
    quay.advance({ t, mood: 0, sun: { position: { z: 0 } } }, w, 0);
    return w.quay.gateMotion;
  };
  const info = scan(live);
  assert.equal(info.draws, 2);
  assert(info.tris > 100 && info.tris < 240);
  assert.equal(live.parent, docks.children[0]);
  const parts = live.children.map(({ geometry: { attributes: a } }) => (a.sails ? a.position : a.color));
  const rest = parts.map((a) => a.array.slice());
  let unloaded = 0;
  for (const m of live.children) {
    for (const tile of [m.geometry, m.material]) tile.addEventListener("dispose", () => unloaded++);
  }
  assert(!step(1, true));
  assert.equal(step(1), live);
  for (const [i, a] of parts.entries()) assert.notDeepEqual(a.array, rest[i]);
  assert.equal(B.change(tiles, B.place(B.index(8, 1)), 6), "");
  A.parcels.assemble(tiles, 3, docks, settings);
  assert.equal(unloaded, 0);
  assert.equal(step(1), live);
  assert(!step(1, true));
  for (const [i, a] of parts.entries()) assert.deepEqual(a.array, rest[i]);
  assert.equal(step(1), live);
  w.z = 65;
  w.quay.zone = 2;
  assert(!step(1.2));
  for (const [i, a] of parts.entries()) assert.deepEqual(a.array, rest[i]);
  A.release(docks);
  assert.equal(unloaded, 4);
});

test("the four real arches pass each cart lane and the masonry blocks walking across a supplied curtain", () => {
  const B = ctx.FrostBorough, S = A.parcels, walk = vm.runInContext("FrostPromenade", ctx);
  const town = B.initial(), at = B.index;
  const place = (x, y, k) => B.place(at(x, y), k);
  const { wall, gate, tower } = B.curtain;
  for (const op of [
    ...B.avenue(8, 0, 8, 6), ...B.avenue(6, 2, 10, 2),
    place(8, 2, gate), place(8, 3, gate), place(8, 4, gate),
    place(7, 4, wall), place(9, 4, wall), place(6, 4, tower), place(10, 4, tower),
  ]) assert.equal(B.change(town.tiles, op, 1), "");
  const docks = S.assemble(town.tiles);
  const net = docks.userData.network;
  const grid = walk.survey({
    landscape: docks, gate: { userData: {} }, game: { s: { buildings: [] } },
    stroll: { quay: { docks, net } },
  });
  for (const side of [-0.81, 0, 0.81]) {
    const a = { ...B.point(at(8, 0)), x: side };
    P.move(grid, a, 0, B.cell * 6);
    near(a.z, B.point(at(8, 6)).z);
    const b = B.point(at(6, 2));
    b.z += side;
    P.move(grid, b, B.cell * 4, 0);
    near(b.x, B.point(at(10, 2)).x);
  }
  for (const site of net.sites.filter((l) => l.t.k !== gate)) {
    const p = B.point(site.at);
    assert(!P.clear(grid, p.x, p.z), B.address(site.at));
    const march = { x: p.x, z: p.z - B.cell };
    assert(P.clear(grid, march.x, march.z));
    P.move(grid, march, 0, 2 * B.cell);
    assert(march.z < p.z - 0.58);
  }
  const revision = docks.userData.version;
  const warm = scan(docks);
  assert(warm.draws <= 61, "fortifications must merge into the original city blocks");
  S.assemble(town.tiles, 0, docks);
  assert.equal(docks.userData.version, revision);
  assert.equal(B.change(town.tiles, { op: "remove", at: at(8, 1) }, 1), "");
  S.assemble(town.tiles, 0, docks);
  assert.equal(docks.userData.network.fort.live, 0);
  assert(scan(docks).tris < warm.tris);
  A.release(docks);
});

test("all southern construction models use the same finite fabrics, hinges and pane channels as the street", () => {
  const B = ctx.FrostBorough;
  const groups = new Set();
  for (const spec of B.types) {
    const { k } = spec;
    const site = {
      at: 110,
      k,
      l: Math.min(spec.top, [14, 7].includes(k) ? 3 : 2),
      c: spec.dye,
      h: k === 1 ? 11 : 0,
      r: 0,
      risk: 0,
      priority: 1,
    };
    // A blank courtyard is just turf. Exercise its optional tiered
    // fountain, compass inlay and lighting in the building budget.
    if (k === 21) site.craft = "343404707";
    const fitting = A.parcels.fitting(site);
    const info = scan(fitting);
    // The counterweight, sling and arms rotate independently of the
    // block. Keep the original budget for every static building.
    const mechanisms = k === 19 ? scan(fitting.children.at(-1)).draws : 0;
    if (k === 19) assert(mechanisms > 0 && mechanisms <= 16, "turntable rig budget " + mechanisms);
    assert(info.tris > 150 && info.draws - mechanisms <= 11, spec.name + " " + JSON.stringify(info));
    const box = new T.Box3().setFromObject(fitting, true);
    assert(box.max.y > 1.31 && box.min.y < 0.12);
    fitting.traverse((m) => {
      if (!m.isMesh) return;
      const attr = m.geometry.attributes;
      const { position, sails, pane, route } = attr;
      assert.equal(m.geometry.userData.polish, undefined);
      for (const a of [sails, pane, route]) {
        if (!a) continue;
        assert.equal(a.count, position.count);
        assert(a.array.every(Number.isFinite));
      }
      if (sails?.array.includes(1)) groups.add(k);
      if (route) {
        assert.equal(k, 0);
        assert(route.array.includes(22));
        const source = { ...T.ShaderLib.lambert };
        m.material.onBeforeCompile(source);
        assert.match(source.vertexShader, /attribute float route/);
        assert.match(source.fragmentShader, /wheelGroove/);
      }
    });
    A.release(fitting);
  }
  for (const k of [1, 3, 7, 11, 12]) assert(groups.has(k), B.types[k].name + " missing dyed cloth");
});

test("southern inspection keeps every building grade between the PC controls while orbiting or resizing", () => {
  const B = ctx.FrostBorough,
    Q = A.survey;
  const bars = {
    ".sq-panel": { offsetWidth: 232 },
    ".sq-top": { offsetHeight: 51 },
    ".sq-dock": { offsetHeight: 126 },
  };
  const d = {
    root: { querySelector: (name) => bars[name] },
    pose: { a: -0.335 },
    view: { w: 960, h: 600, mood: 0, cast: new T.Raycaster() },
    camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 261),
    net: { cells: [] },
    selected: 110,
  };
  const sizes = [
    [960, 600, 232, 51, 126],
    [1280, 720, 232, 51, 126],
    [1920, 1080, 316, 61, 156],
  ];
  for (const { k, top, dye, name } of B.types.slice(1)) {
    const t = { at: d.selected, k, l: 1, h: 0, c: dye, r: 1 };
    if (k === 21) t.craft = "012212131"; // entire rowan canopy in frame
    d.net.cells[t.at] = t;
    Q.focus(d, t.at, true);
    for (let i = 0; i < (k === 1 ? 4 : top); i++) {
      if (k === 1) t.h = i * 5;
      else t.l = i + 1;
      const model = A.parcels.fitting(t),
        centre = A.parcels.center(t);
      model.rotation.y = Math.PI / 2;
      model.position.set(centre.x, A.parcels.worldY, centre.z);
      model.updateMatrixWorld(true);
      const box = new T.Box3();
      model.traverseVisible((m) => {
        if (m.isMesh && !m.material.transparent) box.expandByObject(m, true);
      });
      for (const [w, h, panel, head, foot] of sizes) {
        bars[".sq-panel"].offsetWidth = panel;
        bars[".sq-top"].offsetHeight = head;
        bars[".sq-dock"].offsetHeight = foot;
        Object.assign(d.view, { w, h });
        for (const pitch of [0.261, 0.613, 1.486]) {
          for (let j = 0; j < 8; j++) {
            Q.orbit(d, Math.PI / 4, pitch - d.pose.pitch);
            for (const x of [box.min.x, box.max.x])
              for (const y of [box.min.y, box.max.y])
                for (const z of [box.min.z, box.max.z]) {
                  const q = Q.project(d, x, z, y);
                  if (q.x < panel + 24 || q.x > w - 15 || q.y < head + 12 || q.y > h - foot - 19)
                    assert.fail(JSON.stringify({ name, i, j, pitch, w, h, q }));
                }
          }
        }
      }
      A.release(model);
    }
    const x = 831,
      y = 445;
    const ground = Q.ground(d, x, y);
    Q.zoom(d, -1, x, y);
    const next = Q.ground(d, x, y);
    near(next.x, ground.x);
    near(next.z, ground.z);
    Q.pan(d, 0.19, -0.13);
    const after = Q.project(d, ground.x, ground.z, A.parcels.worldY + 0.067);
    near(after.x, x - (0.19 * d.view.h) / d.pose.h);
    near(after.y, y + (0.13 * d.view.h) / d.pose.h);
  }
  // Retain the same roof when the camera frames all occupied plots,
  // especially while rotating the first street to an almost level view.
  const { tiles } = B.initial();
  for (const op of B.settlement()) assert.equal(B.change(tiles, op, 6), "");
  const at = B.index(7, 0);
  for (let i = 0; i < 2; i++) assert.equal(B.change(tiles, { op: "rise", at }, 6), "");
  d.net = B.network(tiles);
  const tower = A.parcels.fitting(d.net.cells[at]);
  const roof = new T.Box3().setFromObject(tower, true).max.y + A.parcels.worldY;
  const p = B.point(at);
  for (const [w, h, panel, head, foot] of sizes) {
    bars[".sq-panel"].offsetWidth = panel;
    bars[".sq-top"].offsetHeight = head;
    bars[".sq-dock"].offsetHeight = foot;
    Object.assign(d.view, { w, h });
    for (const range of ["all", "plan"]) {
      Q.fit(d, range);
      for (const pitch of [0.261, 0.613, 0.868]) {
        for (let step = 0; step < 16; step++) {
          const yaw = (step * Math.PI) / 8;
          Q.orbit(d, yaw - d.pose.a, pitch - d.pose.pitch);
          const q = Q.project(d, p.x, p.z, roof);
          assert(q.y > head + 12 && q.y < h - foot - 19);
          assert(q.x > panel + 20 && q.x < w - 60);
        }
      }
    }
  }
  A.release(tower);
});

test("the planning cutaway opens only the blocking arch and restores its draw ranges for a photo", () => {
  const B = ctx.FrostBorough,
    Q = A.survey;
  const b = B.initial(),
    at = B.index(7, 0);
  assert.equal(B.change(b.tiles, B.place(at, 1), 1), "");
  const d = {
    root: { querySelector: () => null },
    pose: { a: 0 },
    view: {
      w: 960,
      h: 600,
      mood: 0,
      gl: { shadowMap: {} },
      landscape: new T.Group(),
    },
    camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 261),
    life: { userData: { update() {} } },
    selected: at,
    net: B.network(b.tiles),
    cut: true,
    q: b,
    b,
    season: 0,
    serial: 0,
  };
  Q.focus(d, at, true);
  Q.update(d);
  const arch = d.docks.children[0],
    ray = new T.Raycaster(new T.Vector3(-2.198, 13, B.shore - 0.65), new T.Vector3(0, -1, 0));
  arch.updateWorldMatrix(true, true);
  const peak = () =>
    ray.intersectObject(arch, true).find((hit) => !hit.object.material.transparent)?.point.y ?? 0;
  assert(peak() > 5);
  Q.orbit(d, Math.PI - 0.335);
  Q.update(d);
  assert(peak() < 2);
  assert(d.veil.has(B.gate));
  const key = d.frameKey;
  Q.update(d);
  assert.equal(d.frameKey, key);
  d.clean = true;
  Q.update(d);
  assert.notEqual(d.frameKey, key);
  assert.equal(d.docks.children[0], arch);
  assert(peak() > 5);
  d.clean = d.cut = false;
  Q.update(d);
  assert(peak() > 5);
  A.release(d.docks);
});

test("southern placement caches rotation, refreshes the lot and hull and releases only private materials", () => {
  const B = ctx.FrostBorough;
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    docks = new T.Group();
  scene.fog = new T.Fog(0x6a7480, 31, 66);
  scene.add(sun, docks);
  docks.userData.mills = new Map();
  const instances = new Map();
  const observe = (object) => {
    if (instances.has(object)) return;
    instances.set(object, 0);
    object.addEventListener("dispose", () => instances.set(object, instances.get(object) + 1));
  };
  const shared = [
    A.tile(0).material,
    A.soil,
    A.alloy(0).material,
    A.lit(0).material,
    A.leaf(2).material,
    A.spill,
    A.orchard,
    ...A.maps,
  ];
  const snapshot = () => shared.map((m) => [m.opacity, m.transparent, m.color?.getHex(), m.onBeforeCompile]);
  const stock = snapshot();
  let dropped = 0,
    target = null,
    bakes = 0;
  const count = () => dropped++;
  for (const resource of shared) resource.addEventListener("dispose", count);
  const view = {
    scene,
    sun,
    w: 960,
    h: 600,
    quality: "fast",
    t: 0,
    mood: 0,
    landscape: new T.Group(),
    software: false,
    seaTime: { value: 0 },
    machines: new T.Group(),
    ctx: { clearRect() {} },
    water: { reflection: { embankment: { value: 0 }, perspectiveSea: { value: 0 } } },
    gl: {
      domElement: { style: {} },
      shadowMap: {},
      capabilities: { maxSamples: 4 },
      autoClear: true,
      getDrawingBufferSize: (q) => q.set(960, 600),
      getRenderTarget: () => target,
      setRenderTarget: (v) => {
        target = v;
      },
      render(current) {
        if (target) {
          bakes++;
          observe(target);
          assert(!d.life.visible && !d.ghost.visible);
        } else if (current !== scene) {
          observe(current.children[0].geometry);
          observe(current.children[0].material);
        }
      },
    },
    cityLight() {},
    cameraStep() {},
    refreshCity() {},
    reflectHarbor() {},
  };
  const d = { view, docks, b: B.initial(), season: 0 };
  const paint = (changes = {}, error = "") => {
    const old = d.ghost;
    const subject = Object.assign({}, d.preview?.subject, changes);
    d.preview = { subject, error };
    A.survey.paint(d, 0.016, true);
    if (old === d.ghost) return old;
    if (old) {
      assert.equal(old.parent, null);
      old.traverse((m) => {
        if (m.isMesh) {
          assert.equal(instances.get(m.material), 1);
          assert.equal(instances.get(m.geometry), 1);
        }
      });
    }
    const built = A.parcels.fitting(subject, d.season, d.b.keels);
    const meshList = (o) => {
      const list = [];
      o.traverse((m) => {
        if (m.isMesh) list.push(m);
      });
      return list;
    };
    const normal = meshList(built),
      preview = meshList(d.ghost);
    assert.equal(normal.length, preview.length);
    for (const [i, m] of preview.entries()) {
      const source = normal[i].material;
      assert(!shared.includes(m.material));
      assert.notEqual(m.material, source);
      assert.equal(m.material.onBeforeCompile, source.onBeforeCompile);
      assert.equal(m.material.color.getHex(), error ? 0xff5445 : 0x95fff2);
      assert(m.material.transparent && !m.material.depthWrite && !m.castShadow);
      assert.equal(m.material.opacity, 0.59);
      observe(m.material);
      observe(m.geometry);
    }
    assert.deepEqual(scan(d.ghost), scan(built));
    A.release(built);
    return d.ghost;
  };
  ctx.performance = performance;
  try {
    A.survey.enter(d);
    d.viewport = "960/600";
    d.dirty = false;
    const cottage = paint({ k: 1, at: B.index(7, 1), l: 1, c: 0, h: 0, r: 0 });
    assert.equal(paint({ r: 1 }), cottage);
    near(cottage.rotation.y, Math.PI / 2);
    const next = paint({ at: B.index(8, 1) });
    assert.notEqual(next, cottage);
    assert.notEqual(paint({}, "occupied"), next);
    const mill = paint({ k: 4, at: B.index(6, 4) });
    assert.notEqual(paint({ at: B.index(7, 4) }), mill);
    d.season = 3;
    const shipyard = paint({ k: 15, at: B.index(4, 0) });
    const start = scan(shipyard).tris;
    d.b.keels = 3;
    const launched = paint();
    assert.notEqual(launched, shipyard);
    assert.notEqual(scan(launched).tris, start);
    view.software = true;
    d.frameKey = "same";
    paint();
    paint();
    assert.equal(bakes, 1);
    d.frameKey = "winter shift";
    paint();
    assert.equal(bakes, 2);
    assert.equal(target, null);
    assert(view.gl.autoClear && d.life.visible && !launched.visible);
    assert.equal(d.camera.layers.mask, 1);
    A.survey.exit(d);
    assert.equal(view.south, null);
    assert.equal(launched.parent, null);
    for (const n of instances.values()) assert.equal(n, 1);
    assert.equal(dropped, 0);
    assert.deepEqual(snapshot(), stock);
  } finally {
    delete ctx.performance;
    for (const resource of shared) resource.removeEventListener("dispose", count);
  }
});

test("a grazing panorama keeps the near sea, wet edges and reflection coordinates across zoom and exit", () => {
  const harbor = new A.Form(),
    root = new T.Scene(),
    Q = A.survey;
  A.harbor(harbor);
  const { water } = harbor.group.userData;
  const original = water.sea.geometry,
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0.119),
    ray = new T.Raycaster(),
    axis = new T.Vector2(),
    point = new T.Vector3();
  root.fog = new T.Fog(0x86a1af, 31, 67);
  const v = {
    landscape: new T.Group(),
    scene: root,
    water,
    sun: new T.DirectionalLight(),
    gl: { shadowMap: {}, domElement: { style: {} } },
    ctx: { clearRect() {} },
    cityLight() {},
    cameraStep() {},
    refreshCity() {},
  };
  const bars = {
    ".sq-panel": { offsetWidth: 232 },
    ".sq-dock": { offsetHeight: 126 },
    ".sq-top": { offsetHeight: 51 },
  };
  let removed = 0;
  for (let i = 0; i < 2; i++) {
    const d = { view: v, root: { querySelector: (name) => bars[name] } };
    Q.enter(d);
    for (const [w, h] of [
      [960, 600],
      [1920, 1080],
      [3840, 1080],
    ]) {
      Object.assign(v, { w, h });
      for (const pitch of [0.261, 0.372, 0.931, 1.486])
        for (const area of [55, 136])
          for (const clean of [true, false])
            for (let j = 0; j < 8; j++) {
              d.clean = clean;
              Object.assign(d.pose, { pitch, a: (j * Math.PI) / 4, x: 33, z: 91, h: area });
              Q.position(d);
              const cam = d.camera;
              const arm = cam.position.distanceTo(point.set(33, 0.99, 91));
              near(root.fog.near, arm + 27);
              near(root.fog.far, arm + 89);
              for (const u of [-1, 1]) {
                ray.setFromCamera(axis.set(u, -1), cam);
                assert(ray.ray.intersectPlane(plane, point), "water clipped by near plane");
                assert(Math.abs(point.clone().project(cam).z) <= 1);
                assert(
                  ray.intersectObject(water.sea).length || (Math.abs(point.x) < 19 && Math.abs(point.z) < 22),
                );
              }
            }
    }
    const sheet = water.sea.geometry;
    assert.notEqual(sheet, original);
    sheet.addEventListener("dispose", () => removed++);
    const { position, uv } = sheet.attributes;
    for (let k = 0; k < position.count; k++) {
      near(uv.getX(k), 0.5 + position.getX(k) / 94);
      near(uv.getY(k), 0.5 - position.getZ(k) / 94);
    }
    Q.exit(d);
    assert.equal(removed, i + 1);
    assert.equal(water.sea.geometry, original);
    assert.equal(root.fog.near, 31);
    assert.equal(root.fog.far, 67);
  }
  A.release(harbor.group);
});

test("a raised watchtower clears the controls and the exposed bridge stays clear of large drifting petals", () => {
  const B = ctx.FrostBorough,
    Q = vm.runInContext("FrostQuayWalk", ctx);
  const game = new F.World(F.initial(0));
  assert(C.develop(game, B.quote(game.s, B.settlement())));
  const tiles = game.s.civic.south.tiles,
    at = B.index(7, 0);
  const cam = new T.PerspectiveCamera(61, 1.6, 0.06, 186);
  const v = {
    scene: new T.Scene(),
    landscape: new T.Group(),
    feedback: 0,
    quality: "fine",
    mood: 0,
    stroll: { camera: cam },
    game,
  };
  A.seasonal.install(v);
  for (let stage = 1; stage <= 3; stage++) {
    if (stage > 1) assert.equal(B.change(tiles, { op: "rise", at }, 6), "");
    const net = B.network(tiles);
    v.stroll.quay = { net, work: B.crew(net, C.roster(game.s).free) };
    const { x, z, yaw, pitch, fov } = Q.arrival(v.stroll);
    if (stage === 1) assert.equal(fov, 61);
    const k = (z - 28.11) / 12.46;
    cam.position.set(x, 1.816 - 0.461 * k * k * (3 - 2 * k) + P.floor(x, z), z);
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const roof = A.parcels.fitting(net.cells[at]),
      p = B.point(at);
    const high = new T.Box3().setFromObject(roof, true).max.y;
    const tip = new T.Vector3(p.x, high + A.parcels.worldY, p.z).project(cam);
    assert(tip.y < 0.795 && tip.y > 0.4);
    assert(Math.hypot(x - B.point(B.gate).x, z - B.point(B.gate).z) < 9.851);
    A.release(roof);
  }
  let released = 0;
  for (const quarter of [0, 2]) {
    game.s.civic.day = quarter * C.quarter;
    A.seasonal.install(v);
    const { weather } = v.seasonal;
    const mask = weather.mesh.material.map;
    assert(mask && mask !== A.haze);
    mask.addEventListener("dispose", () => released++);
    const { data, width } = mask.image;
    assert.equal(data[3], 0);
    assert(data[4 * (width + 1) * Math.floor(width * 0.5) + 3] > 240);
    for (const t of [0, 1.4, 11.8, 29.98, 30, 30.02, 40.23]) {
      A.seasonal.advance(v, t);
      assert(weather.count > 34);
      for (let j = 0; j < weather.count * 4; j++) {
        const x = weather.xyz.getX(j),
          z = weather.xyz.getZ(j);
        assert(Math.abs(x) > 2.1 || z < 28 || z > 38);
      }
    }
  }
  A.release(v.scene);
  assert.equal(released, 2);
});

test("south quay silhouettes fit either wagon and stow without leaving a floating load", () => {
  for (const fine of [false, true]) {
    const fingerprints = new Set();
    for (const mask of [1, 2, 4, 8, 16, 32, 64, 128, 132, 144, 40, A.traffic.waterLoad]) {
      const cart = new T.Group(),
        move = A.traffic.stow(cart, mask, fine);
      move(1);
      const full = scan(cart);
      const box = new T.Box3().setFromObject(cart, true);
      assert(box.min.x >= -0.31 && box.max.x <= 0.31);
      assert(box.min.y >= 0.436 && box.max.y <= 1.01);
      assert(box.min.z >= -0.329 && box.max.z <= 0.465);
      assert(full.tris > 0 && full.tris <= (fine ? 2550 : 1150));
      fingerprints.add(full.colour);
      move(0);
      assert.equal(scan(cart).draws, 0);
      move(1);
      assert.deepEqual(scan(cart), full);
      A.release(cart);
    }
    assert.equal(fingerprints.size, 12);
  }
});

test("a baker turns back empty in both street rigs, including the merged skin at a sharp corner", () => {
  const B = ctx.FrostBorough,
    walk = vm.runInContext("FrostQuayWalk", ctx);
  const g = new F.World(F.initial(0));
  assert(C.develop(g, B.quote(g.s, B.settlement())));
  const baseline = structuredClone(g.s);
  const net = B.network(g.s.civic.south.tiles);
  const work = C.outlook(g.s, F.route(g.s)).result.ledger.south;
  const life = A.procession.newLife();
  life.userData.update(net, work, -1, null);
  const u = life.children.find((p) => p.userData.line?.k === 5).userData;
  const { haul, worker, line, delivery } = u;
  assert.equal(delivery.cargo, 2);
  const stagger = ((worker.index + 3) * 0.347) % 1;
  const clock = (q) => (2 + q - stagger) * haul.cycle;
  const w = { quay: { work } },
    p = { quay: line.from, dispatch: line, cargo: delivery.cargo };
  const docks = new T.Group();
  docks.userData.mills = new Map();
  life.userData.advance(0.016, 1, new T.PerspectiveCamera(), docks);
  const visitor = { x: 0, z: B.point(25).z, quay: { work, net, life }, pace: 0, interest: p };
  const priority = () => {
    const candidates = [];
    walk.find(visitor, (pos, hit, radius, bias) => {
      if (hit.dispatch) candidates.push({ line: hit.dispatch, radius, bias });
    });
    return candidates;
  };
  const car = life.children.find((a) => a.userData === u);
  const read = priority().find((entry) => entry.line === line);
  assert(priority().some((entry) => entry.radius < read.radius && entry.bias > read.bias));
  visitor.pace = 1;
  assert(priority().every((entry) => entry.radius < read.radius && entry.bias > read.bias));
  visitor.pace = 0;
  car.visible = false;
  assert(!priority().some((entry) => entry.line === line), "a lost target is discarded immediately");
  car.visible = true;
  for (const close of [false, true]) {
    u.study = close;
    const visit = close ? { steady: true } : null;
    for (const phase of [0.08, 0.29, 0.59, 0.76, 1.12]) {
      u.walk(clock(phase), visit);
      const empty = phase > 0.5 && phase < 1;
      assert.equal(haul.returning, empty);
      assert.equal(haul.load, Number(!empty));
      const joint = (close ? u.approach.carriage.deck : haul.cart).getObjectByName("南堤货物");
      assert.equal(joint.visible, !empty);
      const skin = close ? u.approach.root.userData.hitSurface : u.hitSurface;
      const pos = skin.geom.attributes.position.array;
      let top = -Infinity;
      for (const part of skin.parts)
        if (part.joint === joint)
          for (let i = part.offset + 1; i < part.offset + part.p.length; i += 3) top = Math.max(top, pos[i]);
      // The joint has already been batched with the driver. Hiding only
      // its source mesh would leave the loaves hovering over the bed.
      assert(empty ? Math.abs(top - 0.413) < 0.011 : top > 0.72);
      const [name, detail] = walk.describe(w, { ...p, returning: haul.returning });
      assert.match(name, empty ? /空车回程/ : /配送车去程/);
      assert.match(detail, empty ? /老城仓库 → .*今夜计划 面包/ : /→ 老城仓库.*今夜预计运送 面包/);
    }
    // Sample the depot pause, excluding the road's intermediate pivots.
    for (const [entry, end] of [
      [0.5, 0],
      [1, 1],
    ]) {
      const visitAt = (delay) => u.walk(clock(entry) - (1 - delay) * 1.27, visit);
      visitAt(0);
      near(haul.load, 1 - end);
      visitAt(end ? 0.79 : 0.21);
      assert(haul.load > 0 && haul.load < 1);
      for (const delay of [0.21, 0.41, 0.59, 0.79]) {
        visitAt(delay);
        const { returning, transfer } = haul;
        const [name, order] = walk.describe(w, { ...p, returning, transfer });
        assert.match(name, end ? /停靠取货/ : /停靠卸货/);
        assert.match(order, /→ 老城仓库.*今夜计划 面包/);
      }
      visitAt(0.99);
      near(haul.load, end);
    }
  }
  A.release(life);
  assert.deepEqual(g.s, baseline);
});

test("street dispatches track provisions, orders and the last meal without rebuilding the district each frame", (t) => {
  const B = ctx.FrostBorough,
    walk = vm.runInContext("FrostQuayWalk", ctx);
  const I = require("../../js/frost/itinerary");
  const g = new F.World(F.initial(0)),
    s = g.s;
  assert(C.develop(g, B.quote(s, B.settlement())));
  const baker = s.civic.south.tiles.find((t) => t.k === 5);
  assert(C.develop(g, B.quote(s, [{ op: "priority", at: baker.at, priority: 0 }])));
  const c = s.civic;
  c.goods.fill(0);
  c.goods[1] = c.goods[6] = 2;
  const view = {
      scene: new T.Scene(),
      landscape: new T.Group(),
      game: g,
      software: true,
      feedback: 0,
      sun: new T.DirectionalLight(),
      gl: { shadowMap: {} },
      water: { reflection: { embankment: { value: 0 } } },
    },
    w = {};
  const ledger = t.mock.method(C, "outlook");
  const build = t.mock.method(A.parcels, "assemble");
  const before = structuredClone(s);
  walk.init(view, w);
  const street = w.quay;
  const car = (k) => street.life.children.find((p) => p.userData.line?.k === k);
  const water = car(2);
  const menu = () => car(3).userData.delivery.cargo;
  assert.equal(water.userData.delivery.cargo, A.traffic.waterLoad);
  assert.equal(menu(), 2);
  for (let i = 0; i < 120; i++) assert(!walk.refresh(view, w));
  assert.deepEqual(s, before);
  assert.equal(ledger.mock.callCount(), 1);
  const previous = car(3);
  const cam = new T.PerspectiveCamera();
  for (let i = 0; i < 8; i++) street.life.userData.advance(0.05, 2 + i * 0.05, cam, street.docks);
  const clock = previous.userData.transit.clock;
  assert(Number.isFinite(clock));
  previous.userData.study = true;
  previous.userData.walk(clock, { steady: true });
  assert(previous.userData.approach.root.visible);
  const at = previous.position.clone();
  const yaw = previous.rotation.y,
    distance = previous.userData.haul.distance;
  assert(C.pack(g, 0));
  assert(!walk.refresh(view, w));
  assert.equal(menu(), 0);
  assert(!car(3).getObjectByName("南堤货物"));
  near(car(3).position.distanceTo(at), 0);
  near(car(3).rotation.y, yaw);
  near(car(3).userData.haul.distance, distance);
  near(car(3).userData.transit.clock, clock);
  assert.equal(previous.parent, null);
  assert(!street.life.userData.studies.includes(previous));
  // Sign a single leg on this very route, followed by the fishing run.
  // Today has not changed and no fish have been paid yet.
  assert(I.sign(g, 3, [[F.route(s), 1]]));
  const signed = structuredClone(s);
  assert(!walk.refresh(view, w));
  assert.deepEqual(s, signed);
  assert.equal(menu(), 64);
  near(car(3).position.distanceTo(at), 0);
  assert.equal(c.goods[6], 0);
  assert.equal(car(2), water);
  assert(I.stop(s));
  assert(!walk.refresh(view, w));
  assert.equal(menu(), 0);
  assert(C.unpack(g));
  assert(!walk.refresh(view, w));
  assert.equal(menu(), 2);
  assert.equal(build.mock.callCount(), 1);
  assert.equal(ledger.mock.callCount(), 5);
  assert.equal(car(2), water);
  walk.stop(view, w);
  assert.equal(view.water.reflection.embankment.value, 0);
  assert.equal(street.life.parent, null);
  assert.equal(street.docks.parent, null);
});

test("a mixed shipment sheds full compartments and restarts when capacity returns, with the shipwright inbound", () => {
  const B = ctx.FrostBorough,
    walk = vm.runInContext("FrostQuayWalk", ctx);
  const s = F.initial(0),
    c = s.civic;
  // Use the actual developed layout and inhabited houses so that every
  // workplace has its full shift in this isolated forecast.
  s.buildings[0].level = 3;
  const q = B.quote(s, B.quarter());
  assert.equal(q.error, "");
  c.open = true;
  c.south = B.initial();
  c.south.tiles = q.tiles;
  for (const t of q.tiles) if (t.k === 1) t.h = 19;
  const net = B.network(q.tiles),
    room = C.roster(s).capacity;
  const mask = new Set(q.tiles.map((t) => t.at));
  const life = A.procession.newLife();
  const car = (k) => life.children.find((p) => p.userData.line?.k === k).userData;
  const panel = (u, returning = false) =>
    walk.describe(
      { quay: { work: life.userData.work } },
      {
        quay: u.line.from,
        dispatch: u.line,
        cargo: u.delivery.cargo,
        returning,
      },
    );
  // The raw material switches between clay and flax on alternate nights.
  for (const [day, spice, raw, expected, route = 0] of [
    [0, 10, 10, 144],
    [0, room, 10, 16],
    [1, room, 10, 4],
    [1, room, room, 0],
    [1, 10, room, 128],
    // A returning forest patrol takes the final flax space before
    // tonight's imports. Switching to fish leaves room for one bale.
    [1, 10, room - 1, 128],
    [1, 10, room - 1, 132, 3],
  ]) {
    c.day = day;
    c.goods.fill(10);
    c.goods[7] = spice;
    c.goods[day ? 2 : 4] = raw;
    const before = structuredClone(s);
    const quote = C.outlook(s, route),
      work = quote.result.ledger.south;
    assert.equal(work.vacancies, 0);
    life.userData.update(net, work, -1, mask, 24);
    const merchant = car(13),
      ship = car(15);
    assert.equal(merchant.delivery.cargo, expected);
    assert.equal(!!merchant.haul.cart.getObjectByName("南堤货物"), !!expected);
    assert.equal(ship.delivery.cargo, 40);
    near(ship.delivery.way[0].z, B.shore - 9.81);
    assert.match(panel(ship)[1], /老城仓库 → .*布匹、陶器/);
    assert.match(panel(ship, true)[1], /→ 老城仓库/);
    for (const k of [7, 8, 9, 14]) {
      const service = car(k);
      assert.equal(service.delivery.cargo, null);
      assert(!service.haul.cart.getObjectByName("南堤货物"));
      assert.doesNotMatch(panel(service, true)[0], /空车/);
    }
    const [name, detail] = panel(merchant);
    if (!expected) {
      assert.match(name, /空车/);
      assert.match(detail, /仓满/);
    } else {
      for (const i of [2, 4, 7]) assert.equal(detail.includes(B.provisions[i]), !!(expected & (1 << i)));
    }
    assert.deepEqual(s, before);
    const real = C.advance(before, route, C.pace, true).ledger.south;
    assert.equal(real.by.get(merchant.line.from).cargo, expected);
    assert.deepEqual(before.civic, quote.next.civic);
  }
  c.goods.fill(0);
  const unpaid = C.outlook(s, 3);
  life.userData.update(net, unpaid.result.ledger.south, -1, mask, 24);
  assert.equal(car(15).delivery.cargo, 0);
  assert.match(panel(car(15))[1], /缺陶器/);
  assert.doesNotMatch(panel(car(15))[1], /缺布匹/);
  assert.equal(unpaid.next.civic.south.keels, c.south.keels);
  A.release(life);
});

test("a household distinguishes a reserved final item from an empty shelf without taking the reserve", () => {
  const B = ctx.FrostBorough,
    s = F.initial(0),
    c = s.civic;
  s.buildings[0].level = 3;
  const layout = B.quote(s, B.quarter());
  assert.equal(layout.error, "");
  c.open = true;
  c.south = B.initial();
  c.south.tiles = layout.tiles;
  for (const t of layout.tiles) {
    if (t.k === 1) t.h = 19;
    if ([11, 12, 13, 14, 15].includes(t.k)) t.priority = 0;
  }
  for (const kept of [true, false]) {
    c.goods.fill(2);
    c.goods[1] = 28;
    c.south.rules = kept ? 2 : 1;
    const live = structuredClone(s),
      quote = C.outlook(s, 3);
    const report = quote.result.ledger.south.homes.flatMap((home) => home.need);
    for (const i of [3, 5, 7]) {
      const name = B.provisions[i];
      assert.equal(report.includes(name + "已预留"), kept);
      assert.equal(report.includes("缺" + name), !kept);
      assert.equal(quote.next.civic.goods[i], kept ? 1 : 0);
    }
    C.advance(live, 3, C.pace, true);
    assert.deepEqual(live.civic, quote.next.civic);
  }
});

test("a full shelf, room for two loaves and reserved grain each block baking for the right reason", () => {
  const B = ctx.FrostBorough;
  const g = new F.World(F.initial(0)),
    s = g.s,
    c = s.civic;
  assert(C.develop(g, B.quote(s, B.settlement())));
  const site = (k) => c.south.tiles.find((t) => t.k === k).at;
  assert(C.develop(g, B.quote(s, [{ op: "priority", at: site(4), priority: 0 }])));
  const room = C.roster(s).capacity;
  for (const [grain, slots, rule, reason] of [
    [2, 0, 1, "面包仓满"],
    [2, 1, 1, "面包需腾 2 格"],
    [2, 2, 1, "面包需腾 1 格"],
    [2, 3, 2, "小麦已预留"],
    [1, 3, 1, "缺小麦"],
    [2, 3, 1, ""],
  ]) {
    c.goods.fill(0);
    c.goods[0] = grain;
    c.goods[1] = room - slots;
    B.regulate(g, rule);
    const copy = structuredClone(s),
      quote = C.outlook(s, F.route(s));
    assert.deepEqual(s, copy);
    const forecast = quote.result.ledger.south.by.get(site(5));
    assert.equal(forecast.need.join(""), reason);
    assert.equal(forecast.cargo, reason ? 0 : 2);
    const arrived = C.advance(copy, F.route(s), C.pace, true);
    assert.deepEqual(arrived.ledger.south.by.get(site(5)).made, forecast.made);
    assert.equal(copy.civic.goods[0], reason ? grain : 0);
    assert.deepEqual(copy.civic, quote.next.civic);
  }
});

test("a busy well and a short-stocked market show assigned runs unless the player follows another stop", () => {
  const B = ctx.FrostBorough,
    walk = vm.runInContext("FrostQuayWalk", ctx);
  const s = F.initial(0),
    c = s.civic;
  s.buildings[0].level = 3;
  const q = B.quote(s, B.quarter());
  c.open = true;
  c.south = B.initial();
  c.south.tiles = q.tiles;
  for (const t of q.tiles) {
    if (t.k === 1) t.h = 19;
    if ([4, 5, 6, 8].includes(t.k)) t.priority = 0;
  }
  for (const day of [18, 72]) {
    c.day = day;
    c.goods.fill(0);
    c.goods[1] = day % 14;
    const work = C.outlook(s, day % 4).result.ledger.south;
    const served = (v) => (v.k === 2 ? work.by.get(v.to).open : work.by.get(v.to).meal >= 0);
    for (const line of A.procession.transports(work, -1)) {
      if (![2, 3].includes(line.k)) continue;
      const calls = work.walks.filter((v) => v.from === line.from);
      if (calls.some(served)) assert(served(line));
    }
    const closed = work.walks.find((v) => v.k === 2 && !served(v));
    assert(closed);
    const [first] = A.procession.transports(work, closed.from, 0, closed);
    assert.equal(first, closed);
    const [name, detail] = walk.describe({ quay: { work } }, { quay: first.from, dispatch: first, cargo: 0 });
    assert.match(name, /空车去程/);
    assert.match(detail, /浴场已停工/);
  }
});

test("selected southern services win a visible run and carts yield through the same bends without clipping", (t) => {
  const B = ctx.FrostBorough;
  // The other tests check both worker meshes. Keep every journey and
  // axle but omit the skin updates for this longer fixed-world sweep.
  t.mock.method(A.residents, "porter", (pass, index) => {
    const p = new T.Group();
    const move = A.traffic.journey(p, pass, index);
    p.userData.delivery = pass;
    p.userData.walk = (time) => move(time);
    return p;
  });
  for (const mature of [false, true]) {
    const s = F.initial(0),
      c = s.civic;
    if (mature) {
      s.buildings[0].level = 3;
      const q = B.quote(s, B.quarter());
      assert.equal(q.error, "");
      c.open = true;
      c.south = B.initial();
      c.south.tiles = q.tiles;
      for (const t of q.tiles) if (t.k === 1) t.h = 19;
      c.goods.fill(10);
    } else assert(C.develop(new F.World(s), B.quote(s, B.settlement())));
    const before = structuredClone(s);
    const net = B.network(c.south.tiles),
      work = C.outlook(s, F.route(s)).result.ledger.south;
    for (const l of work.stages) l.t = net.cells[l.at];
    const mask = new Set(work.stages.map((l) => l.at));
    for (const v of work.walks) {
      const list = [...A.procession.transports(work, v.to, v.k)];
      assert.equal(list[0], v);
      assert.equal(new Set(list.map((l) => l.from)).size, list.length);
      // An E inspection starts on the provider, but singles out the
      // visited destination even when that home is served last.
      const trace = A.procession.trace(work, { ...v, path: [] });
      assert.equal(trace, v);
      assert.equal(A.procession.transports(work, v.from, 0, trace)[0], v);
      assert.equal(A.procession.trace(work, { ...v, to: B.gate }), null);
    }
    for (const line of A.procession.transports(work, -1)) {
      if (line.to !== B.gate) continue;
      const applied = A.procession.trace(work, { ...line, path: [] });
      assert.deepEqual([...applied.path], [...line.path]);
      assert.equal(A.procession.trace(work, { ...line, k: 7 }), null);
      const desk = structuredClone(s);
      desk.civic.south.tiles.find((t) => t.at === line.from).priority = 0;
      const next = C.outlook(desk, F.route(desk)).result.ledger.south;
      assert.equal(A.procession.trace(next, line), null, "stopping a shop clears its traced route");
    }
    const scene = A.procession.newLife(),
      u = scene.userData;
    u.update(net, work, -1, mask, mature ? 17 : 7);
    const vehicles = scene.children.filter((p) => p.userData.delivery);
    assert.equal(vehicles.length, mature ? 17 : 5);
    const cam = new T.PerspectiveCamera(),
      docks = { userData: { mills: new Map() } };
    let stopped = false,
      easing = false,
      elapsed = 0;
    const entry = new Map();
    // Check the four actual bed corners in the other cart's frame.
    // A point at the axle alone misses side swipes on a tight turn.
    function corners(a, b) {
      for (const x of [-0.271, 0.271])
        for (const z of [-0.31, 0.31]) {
          const dx = a.x - b.x + x * a.c + z * a.s;
          const dz = a.z - b.z - x * a.s + z * a.c;
          assert(Math.abs(dx * b.c - dz * b.s) >= 0.261 || Math.abs(dx * b.s + dz * b.c) >= 0.3);
        }
    }
    for (let frame = 0; frame < 640; frame++) {
      const dt = [0, 0.033, 0.059, 0.156, 0.016][frame % 5];
      elapsed += dt;
      u.advance(dt, elapsed, cam, docks);
      const discs = [],
        beds = [];
      for (const p of vehicles) {
        const d = p.userData;
        assert(p.visible && !d.transit.queued);
        if (!frame) entry.set(p, d.transit.clock);
        if (elapsed > 1 && d.haul.rate === 0) stopped = true;
        if (d.haul.rate > 0.04 && d.haul.rate < 0.96) easing = true;
        const a = p.rotation.y;
        const c = Math.cos(a),
          s = Math.sin(a);
        const bed = { c, s, x: p.position.x + 0.883 * s, z: p.position.z + 0.883 * c };
        for (const b of beds) {
          const dx = b.x - bed.x,
            dz = b.z - bed.z;
          if (dx * dx + dz * dz < 0.72) {
            corners(b, bed);
            corners(bed, b);
          }
        }
        beds.push(bed);
        // Independent footprints at the driver's chest and loaded deck.
        for (const [along, r] of [
          [0.041, 0.225],
          [0.858, 0.334],
        ]) {
          const x = p.position.x + Math.sin(a) * along,
            z = p.position.z + Math.cos(a) * along;
          for (const q of discs) {
            if (p === q.p) continue;
            const dx = q.x - x,
              dz = q.z - z,
              min = q.r + r - 0.035;
            assert(dx * dx + dz * dz >= min * min);
          }
          discs.push({ p, x, z, r });
        }
      }
    }
    assert(stopped && easing);
    for (const p of vehicles) {
      const { transit, haul } = p.userData;
      assert(transit.clock - entry.get(p) > elapsed * 0.55);
      const at = p.position.clone(),
        distance = haul.distance,
        yaw = p.rotation.y;
      const next = {};
      haul.probe(transit.clock + 2, next);
      assert(Number.isFinite(next.x1 + next.z1));
      // A prediction, a paused render or refreshing the same service
      // must not advance the actor or cause it to change phase.
      u.update(net, work, -1, mask, mature ? 17 : 7);
      u.advance(0, elapsed, cam, docks);
      near(p.position.distanceTo(at), 0);
      near(p.rotation.y, yaw);
      near(haul.distance, distance);
    }
    assert.deepEqual(s, before);
    A.release(scene);
  }
});

test("a one-square handover reserves its turn while another crew can serve a different house", () => {
  const B = ctx.FrostBorough,
    s = F.initial(0);
  s.buildings[0].level = 3;
  const road = B.avenue(8, 0, 8, 11),
    lot = (x, y, k) => B.place(B.index(x, y), k);
  const q = B.quote(s, [
    ...road,
    ...road.map(({ at }) => ({ op: "rise", at })),
    lot(7, 11, 1),
    lot(7, 7, 2),
    lot(9, 7, 8),
    lot(9, 9, 3),
    lot(9, 10, 9),
    lot(9, 11, 7),
    lot(7, 3, 1),
    lot(9, 5, 2),
    lot(9, 2, 3),
    lot(10, 2, 10),
    lot(6, 1, 4),
  ]);
  assert.equal(q.error, "");
  const c = s.civic;
  c.open = true;
  c.south = B.initial();
  c.south.tiles = q.tiles;
  c.goods.fill(14);
  for (const t of q.tiles) if (t.k === 1) t.h = 19;
  const before = structuredClone(s);
  const work = C.outlook(s, F.route(s)).result.ledger.south;
  const home = B.index(7, 11),
    curb = B.index(8, 11);
  const patrol = [...A.procession.transports(work, home, 7)];
  assert.equal(patrol[0].k, 7);
  assert.equal(patrol[0].to, home);
  assert.deepEqual([...patrol[0].path], [curb]);
  assert(!patrol.slice(1).some((v) => v.path[0] === curb || v.path.at(-1) === curb));
  const lunch = patrol.find((v) => v.k === 3);
  assert.equal(lunch.to, B.index(7, 3));
  const market = [...A.procession.transports(work, home, 3)];
  assert.equal(market[0].k, 3);
  assert.equal(market[0].to, home);
  assert(market.some((v) => v.k === 7 && v.path.length > 1));
  assert(work.walks.includes(lunch) && work.walks.includes(market[0]));
  assert.deepEqual(s, before);
});

test("walkable stone heights match the actual quay, six steps, paved roads and moved houses", () => {
  const game = new F.World(F.initial(0));
  const terrain = A.terrain(-1, true);
  const bare = A.residents.paving(terrain);
  const grade = [0.088, 0.152, 0.216, 0.28, 0.344, 0.408];
  for (let i = 0; i < grade.length; i++) near(bare(1.92, -8 - i * 0.39), grade[i]);
  near(bare(2.834, -6.421), 0.1025);
  near(bare(0, 21.217), 0.5145);
  near(bare(1.94, -5.821), 0);
  near(bare.high(0, -6.2, 0.45), 0);
  // The same permanent quay is reused after each city edit. The square
  // and the streets own separate samples, even where the two overlap.
  assert(C.found(game));
  game.s.civic.paving[0] = 1;
  const path = A.traffic.streets(game);
  const lot = new T.Group();
  const building = { ...game.s.buildings[2], turn: 3 };
  lot.add(A.house(building));
  const paving = A.residents.paving(terrain, path, lot);
  const curb = C.curb(0);
  const stone = { x: curb.x, z: curb.z - 0.671 };
  near(bare(stone.x, stone.z), 0);
  near(paving(stone.x, stone.z), 0.068);
  near(paving(stone.x + 0.481, stone.z), 0.082);
  assert(paving(curb.x, curb.z) > 0.13);
  const p = F.plots[building.site];
  assert(paving(p.x, p.z) > 0.2);
  const meshes = [];
  lot.traverse((o) => {
    if (o.isMesh && o.material.depthWrite && !o.material.transparent) meshes.push(o);
  });
  const ray = new T.Raycaster(new T.Vector3(p.x, 0.721, p.z), new T.Vector3(0, -1, 0), 0, 0.721);
  near(paving(p.x, p.z), ray.intersectObjects(meshes, false)[0].point.y);
  lot.position.x = -15.2;
  const moved = A.residents.paving(terrain, path, lot);
  near(moved(p.x, p.z), bare(p.x, p.z));
  near(moved(p.x - 15.2, p.z), paving(p.x, p.z));
  // A broad-phase query may overestimate but must never miss the edge
  // of a step beneath a sole, even at exact half-metre grid boundaries.
  for (const [x, z] of [[2.5, -10], [1.5, -8], [-2, -5.5], [0, 0], [p.x, p.z], [0, 20.5], [32, -32]]) {
    for (const radius of [0, 0.125, 0.45, 0.5, 1.2]) {
      const upper = paving.high(x, z, radius);
      for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++)
        assert(paving(x + a * radius / 8, z + b * radius / 8) <= upper);
    }
  }
  for (const root of [lot, path, terrain]) A.release(root);
});

test("the timber waterfront appears only with an open fourth-rank town, with both slopes in the floor sampler", () => {
  const game = new F.World(F.initial(0));
  const hall = game.s.buildings[0];
  const check = (open, rank) => {
    hall.level = rank;
    if (open && !game.s.civic.open) assert(C.found(game));
    const before = structuredClone(game.s);
    const road = A.traffic.streets(game);
    const ground = A.residents.paving(null, road);
    const stone = A.residents.cobbles(game);
    const points = [[1.72, 18.052], [2.395, 19.432], [4.714, 20.982], [6.8, 23.384], [10.7, 20.789], [11.249, 18.579]];
    for (const [x, z] of points) {
      const y = open && rank === 4 ? A.traffic.slipway(x, z) : 0;
      if (open && rank === 4) assert(y > 0.09);
      for (const side of [-1, 1]) {
        if (!open) {
          assert(ground(x * side, z) <= 0.069);
          continue;
        }
        near(ground(x * side, z), y || stone(x * side, z, true), 0.001);
        near(stone(x * side, z, true), Math.max(y, ground(x * side, z)), 0.001);
        assert(ground.high(x * side, z, 0.191) >= y - 0.0001);
      }
    }
    // Preserve the gap for boats and the stone spine. No invisible plate.
    for (const x of [0, -6, 6]) near(ground(x, 20.92), 0);
    const info = scan(road);
    A.release(road);
    assert.deepEqual(game.s, before);
    return info;
  };
  const unopened = check(false, 4);
  const earlier = check(true, 3);
  const timber = check(true, 4);
  assert(timber.tris > unopened.tris + 1800 && timber.tris < earlier.tris + 8300);
  assert(timber.draws <= earlier.draws + 2);
});

test("waterfront deliveries keep their real stops and transfer times while using separate lanes", () => {
  for (const nodes of [[16, 18], [18, 16], [15, 17], [17, 15]]) {
    const scene = new T.Group(), reference = new T.Group();
    const cargo = { kind: "goods", nodes };
    const move = A.traffic.journey(scene, cargo, 1);
    const old = A.traffic.journey(reference, { ...cargo, way: C.path(nodes) }, 1);
    const m = scene.userData.haul, b = reference.userData.haul;
    assert(m.waterfront && !b.waterfront);
    near(m.cycle, b.cycle);
    const probe = {}, tracks = [];
    for (let i = 0; i < 617; i++) {
      const t = m.cycle * i / 617;
      const previous = scene.position.clone();
      const odometer = m.distance;
      m.probe(t, probe);
      near(previous.distanceTo(scene.position), 0);
      old(t);
      move(t);
      near(probe.x, scene.position.x);
      near(probe.z1, scene.position.z + 1.243 * Math.cos(scene.rotation.y));
      near(Math.abs(probe.sin - Math.sin(scene.rotation.y)), 0);
      near(m.depot, b.depot);
      near(m.pivot, b.pivot);
      assert.equal(m.returning, b.returning);
      const u = Math.abs(probe.x + 0.5885 * probe.sin);
      if (u > 6.819 && u < 7.456) {
        tracks[Number(m.returning)] = probe.z + 0.5885 * probe.cos;
        if (i > 0) near(m.distance - odometer, previous.distanceTo(scene.position), 0.001);
      }
    }
    tracks.sort((a, b) => a - b);
    near(tracks[0], 22.242, 0.002);
    near(tracks[1], 23.75, 0.002);
    A.release(scene);
    A.release(reference);
  }
});

test("a waterfront through-route reads actual facade clearance only once per rebuild", () => {
  const parent = new T.Group(), car = new T.Group();
  parent.add(car);
  const move = A.traffic.journey(car, { kind: "food", nodes: [8, 16, 18, 10] }, 0);
  const m = car.userData.haul;
  let reads = 0;
  function sweep(side) {
    parent.userData.paving = {
      high: (x) => {
        reads++;
        return (x - 11.4) * side > -0.119 ? 0.831 : 0.088;
      },
    };
    const start = reads;
    let seen = 0;
    for (let pass = 0; pass < 2; pass++) {
      const prev = reads;
      for (let i = 0; i < 401; i++) {
        move(m.cycle * i / 401);
        const x = car.position.x + 0.5885 * Math.sin(car.rotation.y);
        const z = car.position.z + 0.5885 * Math.cos(car.rotation.y);
        if (x > 10 && Math.abs(z - 16.7) < 0.05) {
          assert((x - 11.4) * side < -0.112);
          seen++;
        }
      }
      if (pass) assert.equal(reads, prev);
    }
    assert(seen && reads > start && reads - start < 80);
  }
  sweep(-1);
  sweep(1);
  A.release(parent);
});

test("stone crossings clear the lamp foot and parapet with both hubcap models", () => {
  const game = new F.World(F.initial(0));
  game.s.buildings[0].level = 2;
  assert(C.found(game));
  const group = new T.Group();
  group.userData.cobbles = A.residents.cobbles(game);
  const v = new T.Vector3();
  for (const nodes of [[3, 5], [4, 6]]) {
    const actor = A.residents.porter({ kind: "patrol", ward: 0, nodes, level: 3 }, 0);
    const u = actor.userData, m = u.haul;
    group.add(actor);
    for (const close of [false, true]) {
      u.study = close;
      let poses = 0;
      const probe = {};
      for (let i = 0; i < 320; i++) {
        const t = i * m.cycle / 320;
        m.probe(t, probe);
        if (Math.abs(probe.x1) < 2.55 || Math.abs(probe.x1) > 4.41) continue;
        u.walk(t, close ? { x: 1, z: 3 } : null);
        actor.updateWorldMatrix(true, true);
        const wheels = close ? u.approach.carriage.wheels : m.cart.children.slice(0, 2);
        for (const wheel of wheels) {
          wheel.traverseVisible((o) => {
            if (!o.isMesh) return;
            const pos = o.geometry.attributes.position;
            for (let j = 0; j < pos.count; j++) {
              v.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld);
              const x = Math.abs(v.x);
              // The widest step of the cast iron shoe is at ground level.
              if (v.y < 0.117 && Math.hypot(x - 2.83, v.z - 5.51) < 0.241)
                assert.fail("tyre over lantern pedestal");
              if (Math.abs(x - 3.61) < 0.58 && v.z > 6.70) assert.fail("hub against limestone");
            }
          });
        }
        poses++;
      }
      assert(poses > 15);
    }
    group.remove(actor);
    A.release(actor);
  }
});

test("both boots plant on a waterfront slope while hands stay on the shafts and J fits the helmet and axle", () => {
  const Street = vm.runInContext("FrostPromenade", ctx);
  const game = new F.World(F.initial(0));
  game.s.buildings[0].level = 4;
  assert(C.found(game) && W.charter(game, -1));
  const road = A.traffic.streets(game);
  const people = new T.Group();
  const paving = A.residents.paving(null, road);
  people.userData.cobbles = A.residents.cobbles(game);
  people.userData.paving = paving;
  const driver = A.residents.porter({ kind: "patrol", ward: 0, nodes: [16, 18], level: 2 }, 0);
  people.add(driver);
  const landscape = new T.Group();
  landscape.add(road, people);
  const u = driver.userData, m = u.haul;
  const origin = structuredClone(game.s);
  const v = new T.Vector3();
  u.study = true;
  const done = [0, 0];
  let stop;
  for (let i = 0; i < 119; i++) {
    const t = m.cycle * i / 119;
    u.walk(t, { x: 4, z: 18 });
    driver.updateWorldMatrix(true, true);
    const p = driver.position;
    if (p.z > 22.19 && p.x > 6 && p.x < 8.6) stop = t;
    if (p.z < 18.58 || p.z > 20.63 || p.x > 5.1) continue;
    const rig = u.approach;
    let clearance = Infinity;
    for (const [index, leg] of rig.legs.entries()) {
      near(leg.knee.lower.scale.y, 1);
      near(leg.knee.upper.scale.y, 1);
      for (const z of [-0.056, -0.01, 0.092, 0.149, 0.18]) {
        v.set(0, -0.098, z).applyMatrix4(leg.shoe.matrixWorld);
        const gap = v.y - paving(v.x, v.z);
        clearance = Math.min(clearance, gap);
        if (gap < 0.014) done[index]++;
      }
    }
    assert(clearance > -0.02 && clearance < 0.054, "contact " + clearance);
    for (const arm of rig.arms) {
      near(arm.glove.position.distanceTo(v.set(Math.sign(arm.shoulder.x) * 0.234, 0.795, 0.251)), 0);
      assert(arm.shoulder.distanceTo(arm.wrist) < arm.elbow.a + arm.elbow.b);
    }
  }
  assert(done.every((n) => n > 2));
  assert(Number.isFinite(stop));
  u.walk(stop);
  const camera = new T.PerspectiveCamera(57, 960 / 600, 0.058, 176);
  const stroll = { camera, grid: P.make().finish(), branches: P.make().finish() };
  assert(Street.watch({ game, landscape, people, stroll }));
  const at = driver.position.clone();
  assert(at.y > 0.62);
  u.walk(stop + 0.233, stroll);
  driver.updateWorldMatrix(true, true);
  near(driver.position.distanceTo(at), 0);
  camera.fov = stroll.fov;
  camera.updateProjectionMatrix();
  camera.position.set(stroll.x, camera.position.y, stroll.z);
  camera.rotation.set(stroll.pitch, stroll.yaw, 0, "YXZ");
  camera.updateMatrixWorld(true);
  const head = u.approach.root.getObjectByName("resident-head");
  v.set(0, 0.215, 0.051).applyMatrix4(head.matrixWorld).project(camera);
  assert(v.y < 0.89 && Math.abs(v.x) < 0.77);
  for (const side of [-1, 1]) {
    v.set(side * 0.426, 0.001, 1.255).applyMatrix4(driver.matrixWorld).project(camera);
    assert(v.y > -0.856 && Math.abs(v.x) < 0.854);
  }
  const wheels = u.approach.carriage.wheels;
  const yaw = driver.rotation.y, distance = m.distance;
  const angle = wheels.map((w) => w.rotation.x);
  u.walk(stop + 0.233);
  near(driver.position.distanceTo(at), 0);
  near(driver.rotation.y, yaw);
  near(m.distance, distance);
  for (const [i, wheel] of wheels.entries()) near(wheel.rotation.x, angle[i]);
  u.walk(stop + 0.268);
  assert(driver.position.distanceTo(at) < 0.138);
  assert.deepEqual(game.s, origin);
  A.release(landscape);
});

test("opposing waterfront patrols share the working berth without clipping the waiting driver", () => {
  const game = new F.World(F.initial(0));
  game.s.buildings[0].level = 4;
  assert(C.found(game) && W.charter(game, -1));
  const roads = C.roadMap(game.s.civic.paving);
  for (const [id, post, end] of [[0, 16, 18], [1, 18, 16], [2, 15, 17]]) {
    assert(W.deploy(game, id, post, true, F.plots, roads));
    assert(W.deploy(game, id, end, false, F.plots, roads));
  }
  const people = A.residents(game), state = structuredClone(game.s);
  const routes = people.userData.berths;
  assert.equal(routes.length, 3);
  const east = routes.filter((p) => p.userData.delivery.ward !== 2);
  assert.equal(east.length, 2);
  const stations = (actor) => {
    const yaw = actor.rotation.y, { x, z } = actor.position;
    const station = (d, r) => [x + d * Math.sin(yaw), z + d * Math.cos(yaw), r];
    return [station(-0.06, 0.28), station(0.569, 0.214), station(0.915, 0.394), station(1.355, 0.452)];
  };
  const travelled = [];
  let waiting = 0, passing = 0;
  for (let i = 0; i <= 449; i++) {
    for (const [id, actor] of routes.entries()) {
      actor.userData.walk(7 + i / 9);
      const haul = actor.userData.haul;
      if (!i) travelled[id] = haul.distance;
      if (!haul.depot && haul.pace < 0.011) waiting++;
    }
    const [a, b] = east;
    if (a.position.z > 21.5 && b.position.z > 21.5 && Math.abs(a.position.x - b.position.x) < 2.5) passing++;
    for (let j = 1; j < routes.length; j++)
      for (let k = 0; k < j; k++)
        for (const [x, z, r] of stations(routes[j]))
          for (const [u, v, h] of stations(routes[k]))
            assert(Math.hypot(x - u, z - v) >= r + h, "shared turntable " + i);
  }
  assert(waiting > 1 && passing > 1, [waiting, passing].join(","));
  for (const [i, actor] of routes.entries())
    assert(actor.userData.haul.distance > travelled[i] + 18, "clear the berth after yielding");
  // A cached overview uses a fixed stamp. The observer can re-enter
  // much later, then hold one of the same three porters through a cut.
  people.userData.walk(1.7);
  people.userData.walk(319.44);
  const cart = routes[0], pause = cart.position.clone();
  const visitor = { x: pause.x + 1.9, z: pause.z + 1.3, inspect: cart };
  people.userData.walk(320.7, visitor);
  near(cart.position.distanceTo(pause), 0);
  people.userData.walk(320.723);
  assert(cart.position.distanceTo(pause) < 0.135);
  assert(!people.userData.refresh());
  assert.equal(people.userData.berths, routes);
  assert.deepEqual(game.s, state);
  A.release(people);
});

test("G keeps a north-gate resident at eye level without making the observer bob on six steps", () => {
  const Street = vm.runInContext("FrostPromenade", ctx);
  const game = new F.World(F.initial(0));
  game.s.wins[0] = game.s.wins[1] = 1;
  const people = A.residents(game);
  const resident = people.children.find((p) => p.userData.neighbor === 3);
  const old = structuredClone(game.s);
  const terrain = A.terrain(-1, true);
  const ground = (people.userData.paving = A.residents.paving(terrain));
  for (let i = 0; i < 6; i++) {
    const z = -8.1 - i * 0.39;
    const centre = 0.088 + 0.064 * i;
    near(A.residents.northEye(0, z), centre);
    near(people.userData.cobbles(1, z), centre);
  }
  for (let z = -12; z < -6; z += 0.02)
    assert(Math.abs(A.residents.northEye(1, z + 0.02) - A.residents.northEye(1, z)) < 0.009);
  const t = 4.698;
  resident.userData.walk(t, null, t);
  const at = resident.position.clone();
  assert(at.y > 0.32 && at.z < -9.5);
  const camera = new T.PerspectiveCamera(61, 1.6, 0.058, 176);
  const stroll = { last: 2, grid: P.make().finish(), camera };
  Street.visit({ people, game, stroll });
  assert.equal(stroll.visiting, resident);
  near(camera.position.y, 1.816 + A.residents.northEye(stroll.x, stroll.z));
  camera.position.set(stroll.x, camera.position.y, stroll.z);
  camera.rotation.set(stroll.pitch, stroll.yaw, 0, "YXZ");
  camera.updateMatrixWorld(true);
  const eye = at.clone();
  eye.y += resident.userData.gaze * resident.scale.y;
  eye.project(camera);
  near(eye.x, 0);
  assert(eye.y > 0 && eye.y < 0.67);
  resident.userData.walk(t + 0.144, stroll, 0.144);
  near(resident.position.distanceTo(at), 0);
  const point = new T.Vector3();
  let error = 0;
  for (let i = 1; i <= 44; i++) {
    resident.userData.walk(t + 0.144 + i / 9, null, 1 / 9);
    resident.updateMatrixWorld(true);
    const pos = resident.userData.hitSurface.geom.attributes.position.array;
    let gap = Infinity;
    for (let j = 0; j < pos.length; j += 3) {
      if (pos[j + 1] > 0.151) continue;
      point.fromArray(pos, j).applyMatrix4(resident.matrixWorld);
      gap = Math.min(gap, point.y - ground(point.x, point.z));
    }
    error += Math.abs(gap);
  }
  assert(error / 44 < 0.006, "sole error " + error / 44);
  assert.deepEqual(game.s, old);
  A.release(people);
  A.release(terrain);
});

test("a commissioned drawbridge uses both southern lanes, hands off at its own gate, and clears a retired cart", () => {
  const bridge = require("../../js/frost/tideworks");
  ctx.FrostTideworks = bridge;
  const file = path.resolve(__dirname, "../../js/frost/lockspan.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  const game = new F.World(F.initial(0));
  const s = game.s;
  s.buildings[0].level = 4;
  assert(C.found(game));
  const people = A.residents(game);
  const view = { game, people, scene: new T.Scene(), gl: { shadowMap: {} } };
  const get = () => people.children.filter((o) => o.userData.bridge);
  let previous;
  for (const [shift, a, b] of [[0, 16, 18], [1, 17, 15], [2, 15, 17]]) {
    s.tideworks = { ...bridge.initial(), stage: 3, shift, weight: 4, hook: 2, rigs: [42, 0, 0] };
    assert(bridge.valid(s));
    s.buildings.splice(1, s.buildings.length - 1, ...[a, b].map((site, i) => ({
      site, type: bridge.shifts[shift].pair[i], level: 1, style: 0, skin: 0, turn: 0,
    })));
    const old = structuredClone(s);
    const plan = bridge.itinerary(s, shift);
    A.lockspan.install(view);
    const group = get()[0];
    assert(group && get().length === 1);
    A.lockspan.install(view);
    assert.equal(get()[0], group);
    if (previous) assert.equal(previous.parent, null);
    const bays = people.userData.berths;
    assert(bays.includes(group) && !bays.includes(previous));
    previous = group;
    const u = group.userData, m = u.haul;
    assert.deepEqual(u.delivery.nodes, plan.nodes);
    assert.equal(u.delivery.cargo, [1, 16, 8][shift]);
    const reference = new T.Group();
    A.traffic.journey(reference, { ...u.delivery, bridge: false }, 21 + shift);
    near(m.cycle, reference.userData.haul.cycle);
    const load = m.cart.getObjectByName("南堤货物");
    const point = {};
    const direction = new Set();
    let unload, dock;
    for (let i = 0; i < 4096; i++) {
      const t = m.cycle * i / 4096;
      const lastX = point.x, lastZ = point.z;
      m.probe(t, point);
      if (i) assert(Math.hypot(point.x - lastX, point.z - lastZ) < 0.17, "cart jumped at " + t);
      if (i % 8) continue;
      m.coast(t);
      near(group.position.x, point.x);
      assert.equal(load.visible, m.load > 0);
      if (point.z > 22 && Math.abs(point.x) > 6.7 && Math.abs(point.x) < 7.5) {
        direction.add(m.returning);
        near(m.load, Number(!m.returning));
      }
      if (m.transfer === -1) {
        dock = t;
        if (m.load > 0 && m.load < 1) unload = t;
        const x = group.position.x + 0.5885 * point.sin;
        const z = group.position.z + 0.5885 * point.cos;
        near(Math.hypot(x + 10.63, z + 18.28), 0.122);
      }
    }
    assert(direction.size === 2 && Number.isFinite(unload) && Number.isFinite(dock));
    u.study = true;
    u.walk(unload, { x: -11, z: -17 });
    const rig = u.approach;
    near(rig.root.getObjectByName("南堤货物").scale.x, load.scale.x);
    for (const arm of rig.arms) {
      const grip = new T.Vector3(Math.sign(arm.shoulder.x) * 0.234, 0.795, 0.251);
      near(arm.glove.position.distanceTo(grip), 0);
    }
    if (shift === 0) {
      // A local delivery and a returning patrol can already be committed
      // to the bend when the bridge crew arrives from the next block.
      const traffic = [
        A.residents.porter({ kind: "wheat", nodes: [16, 18] }, 0),
        A.residents.porter({ kind: "patrol", ward: 0, nodes: [18, 16] }, 12),
        group,
      ];
      const start = 113.502;
      const clocks = traffic.map(() => start);
      const load = traffic.map(() => ({}));
      for (const driver of traffic) driver.userData.berth.ready = false;
      for (let frame = 0; frame < 1586; frame++) {
        for (const [i, driver] of traffic.entries()) {
          const { berth, haul } = driver.userData;
          const dt = frame === 0 ? 0 : 1 / 13;
          const rate = berth.tick(clocks[i], dt, traffic);
          clocks[i] += berth.lead + dt * rate;
          const p = load[i];
          haul.probe(clocks[i], p);
          driver.position.set(p.x, 0, p.z);
          driver.rotation.y = Math.atan2(p.sin, p.cos);
        }
        for (const a of load.slice(0, 2)) {
          const b = load[2];
          if (a.z1 > 18 && b.z1 > 18)
            assert(Math.hypot(a.x1 - b.x1, a.z1 - b.z1) > 0.871, "blocked bend at " + frame);
        }
      }
      assert(clocks.every((time) => time > start + 50));
      for (const driver of traffic.slice(0, 2)) A.release(driver);
    }
    assert.deepEqual(s, old);
    A.release(reference);
  }
  s.buildings.pop();
  A.lockspan.install(view);
  assert.equal(get().length, 0);
  assert(!people.userData.berths.includes(previous));
  assert(!people.userData.studies.includes(previous));
  A.release(view.scene);
  A.release(people);
});
