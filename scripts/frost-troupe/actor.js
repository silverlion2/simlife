"use strict";
const { sides, pose, add, sub, unit, joint, project, along } = require("./pose");
const cloth = require("./cloth");
const wood = require("./heartwood");
const foes = require("./foes");
const garb = require("./garb"),
  arms = require("./arms"),
  faces = require("./portrait");
const { hypot, PI, max, min, sin, cos } = Math;
// Mesh templates live for a single member. The cloth is fitted between
// joints after a pose is solved, so it cannot change the grip or reach.
module.exports = function make(A, id) {
  const p = garb.dye(A, id);
  const T = A.T,
    v = (a) => new T.Vector3(...a),
    up = v([0, 1, 0]);
  const root = new T.Group(),
    cache = new Map();
  function part(label, fn, at = [0, 0, 0]) {
    let o = cache.get(label);
    if (!o) {
      const f = new A.Form();
      fn(f);
      o = f.bake();
      o.name = label || "cloth";
      if (label) cache.set(label, o);
    }
    root.add(o);
    o.position.fromArray(at);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    return o;
  }
  function turn(o, lean, yaw = 0, roll = 0) {
    o.rotation.set(roll, -yaw, -lean, "ZXY");
    return (q) => v(q).applyQuaternion(o.quaternion).add(o.position).toArray();
  }
  let data;
  function bone(name, leg, upper, side, start, end, nominal) {
    const o = part(name + side, (f) => (id === 8 ? wood.bough : garb.limb)(f, p, leg, upper, side), start),
      delta = sub(end, start);
    o.quaternion.setFromUnitVectors(up, v(unit(delta)));
    o.scale.y = hypot(...delta) / nominal;
    data.lengths[name + side] = o.scale.y;
    return o;
  }
  function build([mode, k]) {
    root.clear();
    const q = foes.weight(pose(id, mode, k));
    const { feet, seat, pitch, breath, twist, drive, hurt, follow, flex, all } = q;
    const chest = part(
      id === 8 && q.fall ? null : "torso",
      (f) => (id === 8 ? wood.trunk : garb.torso)(f, p, q.death),
      seat,
    );
    chest.name = "torso";
    const body = turn(chest, pitch, twist, 0.023 * flex - 0.076 * drive);
    chest.scale.x = p.width;
    chest.scale.z = p.width;
    chest.scale.y = 1 + 0.008 * breath;
    if (q.fall) chest.position.y += max(0, -foes.floor(chest));
    const skull = body([1.66, 50.93, 0]);
    const head = part(
      "head",
      (f) => (id === 8 ? wood.crown(f, p) : p.enemy ? foes.visor(f, p) : faces.head(f, p)),
      skull,
    );
    const face = turn(
      head,
      0.044 + 0.043 * drive + 0.017 * breath - 0.24 * hurt - 1.26 * q.death,
      0.463 - 0.24 * drive,
    );
    if (q.fall) head.position.y += max(0, -foes.floor(head));
    const shoulders = sides.map((s) =>
      body([0.63, 35.492 + s * (0.77 + q.pull * 2.62 + 2.7 * drive) - 0.61 * all, 14.48 * s * p.width]),
    );
    const r = { part, p, stance: q, body, shoulders, face };
    if (p.enemy) foes.regalia(r, turn);
    const tool = p.enemy ? foes.grip(r) : arms.grip(r);
    const pegs = [],
      knees = [];
    data = { mode, k, body, face, lengths: {}, tool, shoulders };
    for (const [j, s] of sides.entries()) {
      const shoe = feet[j];
      const ankle = [shoe.x, shoe.y + 6.7, shoe.z];
      const hip = add(seat, [s * 2.18, 0, s * 6.44 * p.width]);
      const foot = part("boot" + s, (f) => (id === 8 ? wood.root : garb.boot)(f, p), ankle);
      turn(foot, -shoe.pitch, s * 0.144);
      if (q.fall) foot.position.y += max(0, -foes.floor(foot));
      if (shoe.clearance !== undefined) {
        // Iron boots and splayed roots pivot on different toe shapes.
        foot.position.y += shoe.clearance - foes.floor(foot);
        ankle[1] = foot.position.y;
      }
      const knee = joint(ankle, hip, [1, 1.31 * q.death, s * 0.341], 32, 34);
      knees.push(knee);
      pegs.push(ankle);
      bone("thigh", true, true, s, knee, hip, 34);
      bone("shin", true, false, s, ankle, knee, 32);
      const hand = tool.hands[j],
        top = shoulders[j];
      const pole =
        q.fall && q.death > 0.45
          ? [-0.61, 1.276, s * 0.74]
          : id === 1 && s === 1 && q.strike
            ? [-2.68 * drive - 0.31, -0.87 + 0.431 * drive, 1.07]
            : [-0.44, -1.39, s * 0.95];
      const elbow = joint(top, hand, pole, 23, 22.9);
      const upper = bone("upper", false, true, s, elbow, top, 23);
      if (!p.enemy && s === 1) {
        // Project the actual gem seat and its surface normal. A high
        // elbow turns the pauldron edge-on while the wrist stays visible.
        const centre = upper.localToWorld(v(garb.clasp(p))).toArray();
        const axis = v([0, 0, 1]).applyQuaternion(upper.quaternion).toArray();
        const facing = project([0, axis[2], -axis[1]])[1];
        data.clasp = [...project(centre), ...project(axis), facing];
      }
      if (q.fall) upper.position.y += max(0, -foes.floor(upper));
      const arm = bone("fore", false, false, s, hand, elbow, 22.9);
      const glove = part("fist" + s, (f) => garb.fist(f, p, s), hand);
      glove.rotation.z = tool.angle;
    }
    r.knees = knees;
    if (id !== 8)
      part(null, (f) => {
        cloth.cloak(f, r);
        cloth.skirts(f, r);
        if (q.fall) foes.fold(f, q);
      });
    const brooch = add(shoulders[1], [0, -1, 6.1]);
    const anchors = [brooch, tool.tip, tool.base].map(project);
    data.pegs = pegs;
    data.knees = knees;
    data.anchors = anchors;
  }
  return {
    root,
    pose: build,
    get data() {
      return data;
    },
    weave: 2.6,
  };
};
