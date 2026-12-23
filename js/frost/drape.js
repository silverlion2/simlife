"use strict";
// Pose the cloth in the same local frame as the back plate. Sample
// true joint endpoints after the hand constraints and lower-body IK.
Art.drape = (() => {
  const { T } = Art,
    F = FrostFabric;
  function bind(mesh, legs, arms, weight = 1) {
    // The lamplighter uses a closed gown with its own radial constraints.
    if (!mesh?.userData.fly) return;
    const { geometry } = mesh;
    const { widthSegments: width, heightSegments: height } = geometry.parameters;
    const position = geometry.attributes.position;
    const skin = F.create(width, height, position.array, weight, mesh.userData.harness);
    const old = new T.Matrix4(),
      frame = new T.Matrix4(),
      inverse = new T.Matrix4(),
      relative = new T.Matrix4();
    const start = new T.Vector3(),
      end = new T.Vector3(),
      at = new T.Vector3(),
      size = new T.Vector3();
    const base = new T.Quaternion(),
      goal = new T.Quaternion(),
      drag = new T.Quaternion();
    const a = new T.Vector3(),
      b = a.clone(),
      c = a.clone();
    const contacts = new Float32Array(8 * 8);
    const floor = new Float32Array(4);
    let last = -Infinity,
      previous = null;
    mesh.userData.inertia = skin;
    mesh.userData.obstacles = contacts;
    function legsAndArms() {
      inverse.copy(mesh.matrixWorld).invert();
      let slot = 0;
      const mark = (point, bone, y = 0, z = 0) =>
        point.set(0, y, z).applyMatrix4(bone.matrixWorld).applyMatrix4(inverse);
      for (const l of legs) {
        mark(a, l.thigh);
        mark(b, l.shin);
        mark(c, l.shin, -0.471, -0.032);
        F.capsule(contacts, slot++, a, b, 0.181);
        F.capsule(contacts, slot++, b, c, 0.151);
      }
      for (const arm of arms) {
        mark(a, arm.upper);
        mark(b, arm.lower);
        mark(c, arm.lower, -0.352, 0.027);
        F.capsule(contacts, slot++, a, b, 0.178);
        F.capsule(contacts, slot++, b, c, 0.137);
      }
    }
    function floorPlane() {
      const m = frame.elements;
      const radius = Math.hypot(m[1], m[5], m[9]) || 1;
      floor[0] = m[1] / radius;
      floor[1] = m[5] / radius;
      floor[2] = m[9] / radius;
      floor[3] = (0.028 - m[13]) / radius;
    }
    return function follow(u, t) {
      // The corpse has its own fold-and-spread constraint against
      // the ground. Never integrate a jump from a previous location.
      if (u.fall) {
        previous = null;
        last = -Infinity;
        return;
      }
      const target = position.array;
      const dt = t - last;
      const moved = dt !== 0;
      if (moved) {
        mesh.matrixWorld.decompose(end, goal, size);
        legsAndArms();
        if (dt <= 0 || dt > 0.257 || start.distanceToSquared(end) > 24 * size.y * size.y) {
          F.reset(skin, target);
          frame.copy(mesh.matrixWorld);
          floorPlane();
          F.fit(skin, contacts, floor);
        } else {
          const hit = u.reaction?.hit;
          if (hit && previous !== hit) F.impulse(skin, hit.side || 0, hit.forward || 0, hit.force ?? 1);
          previous = hit;
          const span = Math.min(0.142, Math.max(0.003, dt));
          const steps = Math.max(1, Math.ceil(span * 68));
          // The player can instantly reverse direction with WASD.
          // Bound the momentum of this discontinuity independently
          // of how often the camera is drawn.
          const angle = base.angleTo(goal);
          if (angle > steps * 0.201) base.slerp(goal, 1 - (steps * 0.201) / angle);
          const travel = start.distanceTo(end);
          if (travel > steps * 0.192 * size.y) start.lerp(end, 1 - (steps * 0.192 * size.y) / travel);
          old.compose(start, base, size);
          for (let j = 1; j <= steps; j++) {
            at.lerpVectors(start, end, j / steps);
            drag.slerpQuaternions(base, goal, j / steps);
            frame.compose(at, drag, size);
            relative.copy(frame).invert().multiply(old);
            floorPlane();
            F.step(skin, span / steps, relative.elements, target, contacts, floor);
            old.copy(frame);
          }
        }
        start.copy(end);
        base.copy(goal);
        last = t;
        mesh.userData.worn = true;
      }
      target.set(skin.points);
      position.needsUpdate = true;
      if (moved) geometry.computeVertexNormals();
    };
  }
  return { bind };
})();
