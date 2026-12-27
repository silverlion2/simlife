"use strict";
// Walk a real town with a blank harbor and real sabatons. The check reads
// every low boot vertex independently of the compressed support profile.
const rig = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE;
  const game = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.5,
  );
  const terrain = Art.terrain(-1, true);
  const ground = Art.residents.paving(terrain);
  const stats = {
    frames: 0,
    held: 0,
    loads: 0,
    soles: 0,
    sounds: 0,
    clearance: 1,
    maxLift: 0,
    maxHop: 0,
    stalls: 0,
  };
  const at = new T.Vector3(),
    local = new T.Matrix4(),
    inverse = new T.Matrix4();
  function boots(actor, s) {
    const ankle = s.leg.ankle;
    const points = [];
    inverse.copy(ankle.matrixWorld).invert();
    for (const part of actor.userData.hitSurface.parts) {
      let node = part.joint;
      while (node && node !== ankle) node = node.parent;
      if (!node) continue;
      local.multiplyMatrices(inverse, part.joint.matrixWorld);
      for (let i = 0; i < part.p.length; i += 3) {
        at.fromArray(part.p, i).applyMatrix4(local);
        if (at.y < 0.04) points.push(at.clone());
      }
    }
    if (points.length < 400) throw Error("missing boot");
    return points;
  }
  const expect = (ok, ...args) => {
    if (!ok) throw Error(args.join(" "));
  };
  function air(space, ankle) {
    const m = ankle.matrixWorld.elements;
    let gap = Infinity;
    for (const v of space) {
      const x = m[12] + m[0] * v.x + m[4] * v.y + m[8] * v.z;
      const z = m[14] + m[2] * v.x + m[6] * v.y + m[10] * v.z;
      const y = m[13] + m[1] * v.x + m[5] * v.y + m[9] * v.z;
      gap = Math.min(gap, y - ground(x, z));
    }
    return gap;
  }
  const ring = new T.Mesh(new T.RingGeometry(0.827, 0.86, 72));
  ring.rotation.x = -Math.PI / 2;
  const view = {
    game,
    ring,
    scene: new T.Scene(),
    camera: new T.PerspectiveCamera(),
    feedback: true,
    t: 0,
    people: { userData: { paving: ground } },
    footSound(o) {
      if (!o.scrape) stats.sounds++;
    },
  };
  const prints = FrostFX.treads.create(view);
  const gear = game.s.equip.slice();
  for (let id = 0; id < 3; id++) {
    gear[3] = FrostArsenal.styled(game.s.equip[3], id, 0, 2);
    const actor = (view.hero = FrostView.prototype.forgeKnight.call(view, gear));
    const {
      pose,
      footsteps: { soles, state },
    } = actor.userData;
    actor.userData.paving = ground;
    actor.updateWorldMatrix(true, true);
    const space = soles.map((s) => boots(actor, s));
    const feet = [new T.Vector3(), new T.Vector3()];
    function pass(label, x, z, yaw, orders, hz = 60) {
      const dt = 1 / hz,
        limit = dt * 10.6;
      Object.assign(game.h, { x, z, angle: yaw, walk: 0 });
      let n = 0,
        last = 0;
      for (const [dx, dz, frames] of orders) {
        game.direction(dx, dz);
        for (let j = 0; j < Math.round((frames * hz) / 60); j++) {
          const name = [label, hz, id, n].join("/");
          game.step(dt);
          const h = game.h,
            knight = FrostFencing.pose(game);
          view.t = game.time;
          pose(knight, game.time, game);
          ring.position.set(h.x, 0.049, h.z);
          Art.stairs.marks(view);
          actor.updateWorldMatrix(true, true);
          expect(actor.position.x === h.x && actor.position.z === h.z, name, "shifted world position");
          const height = actor.position.y;
          if (n && hz === 60) {
            stats.maxLift = Math.max(stats.maxLift, Math.abs(last - height));
            expect(Math.abs(last - height) < 0.098, name, "abrupt torso", last, height);
          }
          last = height;
          for (const [i, p] of soles.entries()) {
            const f = state.feet[i],
              ankle = p.leg.ankle;
            const gap = air(space[i], ankle);
            stats.clearance = Math.min(stats.clearance, gap);
            expect(gap > -0.0015, name, i, "through paving", gap);
            if (f.strike) {
              expect(gap < 0.034, name, i, "audible before contact", gap);
              stats.loads++;
            }
            if (f.down && p.clearance < 0.01) {
              expect(gap < 0.033, name, i, "floating", gap);
              stats.soles++;
            }
            if (p.pending) stats.stalls++;
            at.setFromMatrixPosition(ankle.matrixWorld);
            const rise = Math.abs(at.y - feet[i].y);
            if (n && hz === 60) {
              stats.maxHop = Math.max(stats.maxHop, rise);
              expect(rise < limit, name, i, "boot popped", rise);
            }
            feet[i].copy(at);
          }
          prints.contact(actor, true);
          prints.update();
          if (n % 7 === 0) {
            const shade = actor.userData.contactShade;
            shade.onBeforeRender();
            for (const { leg, pads } of soles) {
              for (const { local, value } of pads) {
                at.copy(local).applyMatrix4(leg.ankle.matrixWorld);
                const expected = Math.max(0, (at.y - ground(at.x, at.z)) / actor.scale.y);
                expect(Math.abs(expected - value.z) < 1e-6, name, "air at heel or toe", expected, value.z);
                shade.worldToLocal(at);
                expect(Math.hypot(at.x - value.x, at.y - value.y) < 1e-6, name, "lost boot shadow");
              }
            }
            for (const mesh of [ring, actor.userData.contactShade]) {
              mesh.updateWorldMatrix(true, false);
              const attr = mesh.geometry.attributes.position;
              for (let k = 0; k < attr.count; k++) {
                at.fromBufferAttribute(attr, k).applyMatrix4(mesh.matrixWorld);
                const gap = at.y - ground(at.x, at.z);
                expect(Math.abs(gap - mesh.position.y) < 0.0001, name, "marker", gap);
              }
            }
          }
          if (n % 11 === 0) {
            const count = stats.sounds;
            pose(knight, game.time, game);
            actor.updateWorldMatrix(true, true);
            prints.contact(actor, true);
            expect(count === stats.sounds, name, "echo on idle frame");
            for (const [i, p] of soles.entries()) {
              const delta = at.setFromMatrixPosition(p.leg.ankle.matrixWorld).distanceTo(feet[i]);
              expect(delta < 1e-6, name, "boot moved on pause", delta);
            }
            stats.held++;
          }
          stats.frames++;
          n++;
        }
      }
    }
    pass("out", 0.23, -6, Math.PI, [
      [0, -1, 66],
      [0, 0, 21],
    ]);
    pass("back", 0.23, -12, 0, [
      [0, 1, 66],
      [0, 0, 13],
    ]);
    pass("pivot", -1.3, -6, 2.7, [
      [0.38, -1, 45],
      [-1, 0, 8],
      [-0.47, 1, 50],
      [0, 0, 31],
    ]);
    pass("kerb", 1.1, 5.4, 1.2, [
      [1, 0.25, 20],
      [-1, 0.3, 23],
      [0.36, -1, 32],
      [0, 0, 16],
    ]);
    pass("wall", -4.1, -8.8, 1.5, [
      [1, 0, 80],
      [0, 0, 22],
    ]);
    pass("lip", -2.43, -10.2, Math.PI, [
      [0, -1, 11],
      [0, 1, 19],
      [1, 0, 9],
      [0, -1, 22],
      [0, 0, 13],
    ]);
    for (const hz of [24, 144])
      pass(
        "side",
        0.218,
        -11.8,
        0.254,
        [
          [0.19, 1, 59],
          [0, 0, 10],
        ],
        hz,
      );
    actor.userData.paving = null;
    actor.position.y = 0;
    Art.stairs.marks(view);
    expect(!ring.userData.relief, "town leaked into combat");
    Art.release(actor);
  }
  expect(
    stats.loads > 65 && stats.stalls > 0 && stats.sounds === stats.loads,
    "step sounds",
    stats.loads,
    stats.stalls,
    stats.sounds,
  );
  return stats;
}
rig(inspect, "Boots and marker over the old town").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
