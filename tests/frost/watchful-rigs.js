"use strict";
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  Art.configure(false);
  const T = THREE,
    A = FrostArsenal;
  function ensure(ok, msg) {
    if (!ok) throw Error(msg);
  }
  const summary = {
    actors: 0,
    turns: 0,
    poses: 0,
    flag: [],
    tests: 0,
    angles: [1, 0],
    rests: 0,
  };
  const basis = new T.Vector3(0, 0, 1);
  const q = new T.Quaternion(),
    matrix = new T.Matrix4(),
    inverse = new T.Matrix4();
  const tool = new T.Box3(),
    tri = new T.Triangle();
  const forward = (node) => basis.clone().applyQuaternion(node.getWorldQuaternion(q));
  function shell(actor, id) {
    const data = actor.userData.hitSurface;
    const blades = data.parts.filter((p) => p.garment === -1);
    ensure(blades.length, "carried weapon missing");
    const caps = data.parts.filter((p) => p.garment === 4);
    const local = caps.map((p) => ({ p, b: new T.Box3().setFromArray(p.p) }));
    const idx = data.geom.index.array;
    return (i) => {
      for (const { p: cap, b } of local) {
        inverse.copy(cap.joint.matrixWorld).invert();
        for (const p of blades) {
          summary.tests++;
          matrix.multiplyMatrices(inverse, p.joint.matrixWorld);
          tool.setFromArray(p.p).applyMatrix4(matrix);
          if (!tool.intersectsBox(b)) continue;
          const read = (v, k) => v.fromArray(p.p, 3 * idx[k] - p.offset).applyMatrix4(matrix);
          for (let j = p.indexStart; j < p.indexStart + p.indexCount; j += 3) {
            read(tri.a, j);
            read(tri.b, j + 1);
            read(tri.c, j + 2);
            if (!b.intersectsTriangle(tri)) continue;
            summary.flag.push([id, i, cap.indexCount, p.indexCount]);
            return;
          }
        }
      }
    };
  }
  const geo = (s) => s.matrixWorld.elements.map((x) => Math.round(x * 100000));
  const align = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 2);
  for (let weapon = 0; weapon < 7; weapon++)
    for (let style = 0; style < 3; style++) {
      const helm = style,
        face = (style * 4 + weapon) % 6;
      const look = { ...FrostLikeness.base, helm, face };
      const gear = Frost.initial(0).equip.map((g, j) => A.styled(g, j ? style : weapon, 0));
      const actor = Art.warrior(-1, -1, gear, false, null, { likeness: look });
      const head = actor.userData.worn.find((p) => p.garment === 4).joint;
      const grip = actor.userData.hilt;
      const pose = actor.userData.pose;
      const u = { x: 0, z: 0, angle: 0, walk: 0, swing: 0, stun: 0, flash: 0, dash: 0, hp: 100 };
      const foe = { kind: 1, hp: 70, x: 3.62, z: 3.18 };
      const g = { lock: foe, enemies: [foe], zone: 1, time: 0, h: u, art: {}, clearSight: () => true };
      summary.actors++;
      const rig = shell(actor, weapon + "-" + style);
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        g.time = t;
        if (i === 11) {
          foe.x *= -1;
          g.sight = foe;
          g.lock = null;
        }
        const text = JSON.stringify(g);
        pose(u, t, g);
        actor.updateMatrixWorld(true);
        summary.poses++;
        ensure(text === JSON.stringify(g), "appearance changed the duel");
        rig(i);
        const a = forward(head),
          yaw = Math.atan2(a.x, a.z);
        if (i === 10 || i === 20) {
          const turn = (i === 10 ? 1 : -1) * yaw;
          summary.angles[0] = Math.min(summary.angles[0], turn);
          summary.angles[1] = Math.max(summary.angles[1], turn);
          ensure(turn > 0.26 && turn < 0.765, "weak or excessive turn " + [weapon, style, yaw]);
          summary.turns++;
        }
      }
      const held = geo(grip),
        frozen = geo(head);
      foe.x *= -1;
      pose(u, g.time, g);
      actor.updateMatrixWorld(true);
      ensure(align(held, geo(grip)) && align(frozen, geo(head)), "drift while frozen " + [weapon, style]);
      const set = () => {
        pose(u, g.time, g);
        actor.updateMatrixWorld(true);
        return geo(head);
      };
      g.clearSight = () => false;
      for (let i = 1; i <= 5; i++) {
        g.time += 0.16;
        set();
      }
      const hidden = geo(head);
      g.sight = null;
      g.time += 1.04;
      set();
      g.time -= 1.04;
      ensure(align(hidden, set()), "tracking through the gates " + [weapon, style]);
      summary.rests++;
      g.clearSight = () => true;
      g.sight = foe;
      for (let i = 0; i < 32; i++) {
        u.walk += 0.396;
        u.z += 0.098;
        foe.x = i < 14 ? 2.18 : -2.35;
        foe.z = u.z + 2.46;
        g.time += 0.027;
        set();
        rig(i + 21);
        summary.poses++;
      }
      Art.release(actor);
    }
  ensure(
    summary.tests > 20000 && !summary.flag.length,
    "weapon entered a head bound " + JSON.stringify(summary.flag.slice(0, 4)),
  );
  return summary;
}
run(inspect, "Checked marked targets and the clearance of live weapons").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
