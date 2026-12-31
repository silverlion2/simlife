"use strict";
// Build the production articulated meshes. Only the 2D cloth and shadow
// canvases are inert for this CPU test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const gradient = () => ({ addColorStop() {} });
const pen = {
  createLinearGradient: gradient,
  createRadialGradient: gradient,
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
for (const method of `arc beginPath bezierCurveTo clearRect clip closePath createPattern drawImage fill
fillRect lineTo moveTo putImageData quadraticCurveTo rect restore rotate save scale setLineDash
stroke strokeRect transform translate`.split(/\s+/))
  pen[method] = () => {};
const context = vm.createContext({
  AbortController,
  atob,
  document: { createElement: () => ({ getContext: () => pen }) },
});
const base = path.resolve(__dirname, "../..");
const req = (s) => require(path.join(base, "js/frost", s));
context.Frost = req("model");
for (const name of `Armor Arsenal Conditions Fabric Footwork GuardFace Heraldry Likeness Limbs
Livery Loadpath Melee Pounce Quake Wild ShieldRush Tiller Warband
Breakwater Brazier Ordnance Pincer Ram Partners`.split(/\s+/))
  context["Frost" + name] = req(name.toLowerCase());
for (const k of `three daylight art pose-stream contours loadpath-art animal-motion motion bindsteel measure
drape footing paws smith host-armor bestiary armaments panoply physique goldwork leg-armor
attire vambrace-art insignia archer glance invocation brocade emblems plates likeness-rig diadem
foe-tailor watchful momentum warrior hydraulics creatures effects mortar carapace companions`.split(
  /\s+/
)) {
  const file = k === "three" ? "vendor/three-180.min.js" : "js/frost/" + k + ".js";
  vm.runInContext(fs.readFileSync(path.join(base, file), "utf8"), context, { filename: file });
}
const { Art, state, Arsenal } = vm.runInContext(
  "({Art,state:Frost.initial(0),Arsenal:FrostArsenal})",
  context
);
const T = Art.T;
Art.configure(true);
Art.detail = "fast";

const idle = {
  x: 0,
  z: 0,
  angle: 0,
  walk: 0,
  hp: 100,
  max: 100,
  swing: 0,
  flash: 0,
  cast: 0,
  dash: 0,
  stun: 0,
  combo: 1,
};
function knight(config = {}) {
  const { equip = state.equip, kind = -1, zone = -1, variant = {} } = config;
  const a = Art.contours.actor(() => Art.warrior(kind, zone, equip, false, null, variant));
  const u = { ...idle };
  a.userData.pose(u, 0);
  a.updateMatrixWorld(true);
  return a;
}

function assertStreams(surface) {
  const { geom, draw } = surface;
  for (const key of ["position", "normal", "color", "finish"]) {
    assert.ok(geom.attributes[key].array.every(Number.isFinite), key);
    assert.equal(draw.geometry.attributes[key], geom.attributes[key], key);
  }
  assert.ok(draw.geometry.index.count < geom.index.count);
}

function plumeTint(actor) {
  const root = actor.getObjectByName("sallet-feathers");
  const { parts, geom } = actor.userData.hitSurface;
  const feather = parts.find((p) => p.joint === root);
  assert.equal(feather.garment, 4);
  const { finish, polish, color } = geom.attributes;
  const lo = feather.offset / 3,
    hi = lo + feather.p.length / 3;
  for (let i = lo; i < hi; i++) {
    assert.equal(finish.getX(i), -3);
    assert.equal(polish.getX(i) >> 3, 5);
  }
  return new T.Color().fromBufferAttribute(color, lo);
}

test("The helmet carries a flexible dyed plume, independently of the cape and visor", () => {
  const actor = knight();
  const data = actor.userData;
  assertStreams(data.hitSurface);
  assert.ok(data.hitSurface.geom.attributes.position.count < 65536);
  const { head, cape } = data.saddleRig();
  assert.equal(Art.foeTailor.visor(actor), head);
  assert.ok(cape.material.vertexColors && cape.material.map);
  const cloth = cape.geometry.attributes.color.array;
  assert.ok(cloth.every(Number.isFinite));
  const fan = actor.getObjectByName("sallet-feathers");
  const crimp = new T.Vector3(0, 0.249, -0.024);
  const pose = (i) => {
    data.pose({ ...idle, angle: Math.min(i, 6) * 0.16 }, i / 30);
    actor.updateMatrixWorld(true);
    assert.ok(crimp.clone().applyMatrix4(fan.matrix).distanceTo(crimp) < 1e-9);
  };
  for (let i = 1; i <= 9; i++) pose(i);
  assert.ok(fan.rotation.y < -0.042, "plume follows behind a right turn");
  const held = fan.matrix.clone();
  pose(9);
  assert.ok(held.equals(fan.matrix), "replaying a held frame");
  for (let i = 10; i <= 28; i++) pose(i);
  assert.ok(Math.abs(fan.rotation.y) < 0.031, "settles into a small idle sway");
  const dye = state.equip.map((v, i) => (i === 4 ? Arsenal.styled(v, 0, 5, 1) : v));
  const green = knight({ equip: dye });
  const rose = plumeTint(actor),
    pine = plumeTint(green);
  assert.ok(rose.r > rose.g && pine.g > pine.r);
  assert.deepEqual(cloth, green.userData.saddleRig().cape.geometry.attributes.color.array);
  const bare = knight({ variant: { likeness: { ...context.FrostLikeness.base, helm: 2 } } });
  assert.equal(bare.getObjectByName("sallet-feathers"), undefined);
  for (const a of [actor, green, bare]) Art.release(a);
});

test("Each region keeps its own collar and jointed sleeves on a field caster", () => {
  for (let zone = 0; zone < 3; zone++) {
    const mage = knight({ kind: 1, zone, variant: { elite: 2 } });
    const skin = mage.userData.hitSurface;
    assert.ok(skin.geom.attributes.position.count <= 41000);
    assertStreams(skin);
    const finish = skin.geom.attributes.finish;
    let count = 0;
    mage.traverse((o) => {
      if (o.isMesh) count++;
    });
    assert.ok(count <= 3);
    // Fur in the pines, a pierced brass throat in the furnace,
    // then a ruff of overlapping vanes in the north.
    let mantle = 0,
      sleeves = 0;
    for (const p of skin.parts) {
      const material = finish.getX(p.offset / 3);
      if (p.region === "躯干" && Math.abs(material - [-2, 0.911, -3][zone]) < 0.001)
        mantle += p.p.length / 3;
      if (p.region === "上臂") sleeves += p.p.length / 3;
    }
    assert.ok(mantle > 900);
    assert.ok(sleeves > 1500);
    Art.release(mage);
  }
});

const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
test("Gaits and surface normals agree at full and reduced detail, with or without SIMD", () => {
  for (const id of [1, 2, 3]) {
    const build = () => Art.contours.actor(() => Art.creature(id));
    const stream = Art.poseStream;
    let fallback;
    try {
      Art.poseStream = null;
      fallback = build();
    } finally {
      Art.poseStream = stream;
    }
    const accelerated = build();
    const a = fallback.userData.hitSurface,
      b = accelerated.userData.hitSurface;
    assertStreams(a);
    assertStreams(b);
    const initial = Buffer.from(bytes(a.geom.attributes.position.array));
    for (let i = 0; i <= 5; i++) {
      const sample = {
        x: i * 0.034,
        z: i * 0.06,
        angle: 0.12 * i,
        hp: 10,
        max: 10,
        walk: 0.25 * i,
        creature: id,
        kind: 0,
      };
      for (const actor of [fallback, accelerated]) actor.userData.pose({ ...sample }, i / 12);
      for (const key of ["position", "normal"]) {
        const lhs = a.geom.attributes[key].array,
          rhs = b.geom.attributes[key].array;
        assert.ok(lhs.every(Number.isFinite));
        assert.ok(bytes(lhs).equals(bytes(rhs)), key);
      }
    }
    assert.ok(!initial.equals(bytes(a.geom.attributes.position.array)));
    Art.release(fallback);
    Art.release(accelerated);
  }
});

// Measure actual mounted vertices and all four corners of every
// projected patch. The view is solely responsible for lifting the root.
function contacts(actor, id) {
  const m = actor.userData;
  const feet =
    id === 3
      ? []
      : id === 2
        ? m.press.legs.map((l) => l.foot)
        : id === 1
          ? m.paws.map((l) => l.foot)
          : m.footsteps.soles.map((s) => s.leg.ankle);
  return feet.map((foot) =>
    m.hitSurface.parts.filter((part) => {
      for (let p = part.joint; p; p = p.parent) if (p === foot) return true;
      return false;
    })
  );
}
const ramp = (x, z) => Math.max(0, 0.152 * x - 0.129 * z - 0.781);
function fieldActor(id) {
  return id > 0
    ? Art.contours.actor(() => Art.creature(id))
    : knight({ kind: id, zone: id, equip: id === 0 ? [] : state.equip });
}
test("boots, pads, tripods and soft shadows follow inclined ground during a running turn", () => {
  const real = req("elevation").y;
  const point = new T.Vector3();
  for (const id of [-1, 0, 1, 2, 3]) {
    const actor = fieldActor(id),
      group = new T.Group();
    group.add(actor);
    const m = actor.userData,
      feet = contacts(actor, id);
    const shade = actor.children.find((o) => o.userData.floorContact);
    const planes = actor.children.length;
    let supports = 0;
    for (const altitude of [ramp, real]) {
      m.altitude = altitude;
      const bonded = altitude === ramp && id > 0;
      const scale = bonded ? 0.671 : id === 2 ? 1.18 : 1;
      actor.scale.setScalar(scale);
      let x = -20,
        z = -55,
        t = 0;
      for (let i = 0; i < 19; i++) {
        const running = i >= 5;
        const angle = running ? 0.082 * (i - 5) : i * 1.24;
        if (running) {
          x += 0.114 * Math.sin(angle);
          z += 0.114 * Math.cos(angle);
        }
        const floor = altitude(x, z);
        const unit = {
          ...idle,
          kind: id < 0 ? -1 : 0,
          creature: Math.max(0, id),
          x,
          z,
          angle,
          walk: running ? (i - 5) * 0.359 : 0,
        };
        if (bonded) Object.assign(unit, { x: 0, z: 0, bonded: true, footOrigin: { x, z } });
        group.position.set(bonded ? x : 0, bonded ? floor : 0, bonded ? z : 0);
        t += i > 5 ? 1 / 30 : 0.5;
        m.pose(unit, t);
        assert.ok(actor.position.y === 0);
        if (!bonded) actor.position.y += floor;
        group.updateMatrixWorld(true);
        assert.equal(actor.children.length, planes);
        const p = shade.geometry.attributes.position;
        assert.ok(p.count >= 25 && p.count <= 99);
        for (let j = 0; j < p.count; j++) {
          point.fromBufferAttribute(p, j).applyMatrix4(shade.matrixWorld);
          const gap = point.y - altitude(point.x, point.z);
          assert.ok(Math.abs(gap - scale * shade.position.y) < 2e-6);
        }
        for (const [k, parts] of feet.entries()) {
          const f = id === 2 ? m.press.legs[k].contact : m.footsteps.state.feet[k];
          const supporting = id === 2 ? !f.air : (id === 1 ? f.locked : f.down) && f.clearance < 0.006;
          let low = Infinity;
          for (const { p, joint } of parts)
            for (let n = 0; n < p.length; n += 3) {
              point.fromArray(p, n).applyMatrix4(joint.matrixWorld);
              low = Math.min(low, point.y - altitude(point.x, point.z));
            }
          assert.ok(low >= -0.002, "buried foot " + [id, k, i, low]);
          if (!running || supporting) {
            supports++;
            assert.ok(low < 0.024, "foot lost support " + [id, k, i, low]);
          }
        }
      }
    }
    assert.ok(id === 3 || supports >= feet.length * 11);
    m.altitude = null;
    m.pose({ ...idle }, 7);
    const p = shade.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getZ(i)) < 1e-6);
    Art.release(actor);
  }
});

test("a steep cross-slope cannot change a strike, pounce, ram or dive", () => {
  for (const id of [-1, 1, 2, 3]) {
    const pick = (m) =>
      id === 1
        ? [m.fangs.head, m.fangs.mouth]
        : id === 2
          ? [m.press.punch, m.press.frame]
          : id === 3
            ? m.pinion
            : m.saddleRig().arms.flatMap((a) => [a.fist, a.weapon]);
    const pair = [fieldActor(id), fieldActor(id)];
    pair[1].userData.altitude = ramp;
    const [a, b] = pair.map((model) => pick(model.userData));
    const cut = req("melee").timeline(0, 2, 0.613);
    for (let i = 0; i <= 10; i++) {
      const t = i / 11;
      cut.age = t * cut.life;
      const pose = id > 0 ? req("wild").demo(id, t) : { cut, swing: cut.life - cut.age, combo: 2 };
      for (const model of pair) {
        model.userData.pose({ ...idle, ...pose, x: -20, z: -55 }, t);
        model.updateMatrixWorld(true);
      }
      for (let j = 0; j < a.length; j++) assert.ok(a[j].matrixWorld.equals(b[j].matrixWorld));
    }
    pair.forEach(Art.release);
  }
});

test("all four companion shadows and spinning seals bank with the road and level out in town", () => {
  const draw = vm.runInContext("FrostFX.companions.draw", context);
  const s = context.Frost.initial(0);
  const view = {
    game: { s, range: {} },
    scene: new T.Scene(),
    gl: { shadowMap: {} },
  };
  const x = -20,
    z = -55;
  for (let id = 0; id < 4; id++) {
    s.quarry.rank[id] = 1;
    view.game.pet = { id, x, z, angle: 0.61, walk: 0 };
    view.game.town = false;
    view.rangeGround = { userData: { highlands: { altitude: ramp } } };
    draw(view, 0.43);
    const { body, rig, mark } = view.companion;
    const rotation = mark.quaternion.clone();
    const seal = Buffer.from(bytes(mark.geometry.attributes.position.array));
    body.position.y = ramp(x, z);
    body.updateMatrixWorld(true);
    const shadow = rig.children.find((o) => o.userData.floorContact);
    const point = new T.Vector3();
    for (const model of [mark, shadow]) {
      const points = model.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        point.fromBufferAttribute(points, i).applyMatrix4(model.matrixWorld);
        const lift = point.y - ramp(point.x, point.z);
        assert.ok(lift > 0.01 && lift < 0.05, "marker left the slope " + [id, lift]);
      }
    }
    if (id === 3) {
      const toes = new Set();
      for (const { joint, p } of rig.userData.hitSurface.parts) {
        for (let i = 0; i < p.length; i += 3) {
          if (Math.abs(p[i + 1] - 1.763) > 0.0001) continue;
          toes.add(joint);
          point.fromArray(p, i).applyMatrix4(joint.matrixWorld);
          const lift = point.y - ramp(point.x, point.z);
          assert.ok(lift > 0 && lift < 0.012);
        }
      }
      assert.equal(toes.size, 6);
    }
    draw(view, 0.86);
    assert.ok(Math.abs(mark.quaternion.angleTo(rotation) - 0.43 * 0.59) < 1e-6);
    view.rangeGround = null;
    view.game.town = true;
    draw(view, 0.94);
    assert.ok(!mark.visible && mark.rotation.x === 0 && mark.rotation.z === 0);
    assert.ok(seal.equals(bytes(mark.geometry.attributes.position.array)));
    const positions = shadow.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) assert.ok(Math.abs(positions.getZ(i)) < 1e-6);
  }
  Art.release(view.scene);
});
