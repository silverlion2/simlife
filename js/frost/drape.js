"use strict";
// Pose the cloth in the same local frame as the back plate. Sample
// true joint endpoints after the hand constraints and lower-body IK.
Art.drape = (() => {
  const { T } = Art,
    F = FrostFabric;
  function bind(mesh, legs, arms, weight = 1, fitted = false) {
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
    // The hero's metal clasp has a short stiff backing. Spread its load
    // over the upper rows instead of pinning an isolated cloth vertex.
    // The bow has its own rigid harness already.
    function yoke(target) {
      if (!skin.yoke) {
        const { points, velocity, first } = skin;
        for (let j = 1; j <= 3; j++) {
          const strength = j === 1 ? 0.968 : j === 2 ? 0.866 : 0.334;
          for (let i = 0; i <= width; i++) {
            const x = (2 * i) / width - 1;
            const k = strength * (1 - 0.87 * x * x);
            for (let h = 0; h < 3; h++) {
              const n = j * first + i * 3 + h;
              points[n] += (target[n] - points[n]) * k;
              velocity[n] *= 1 - k;
            }
          }
        }
      }
      mesh.userData.beltGuide?.(skin.points, skin.velocity);
      F.fit(skin, contacts, floor);
    }
    // Pulling a warp thread taut can leave a point just inside a bent
    // knee. Slide that point along the circle where the limb and its
    // maximum thread length meet. Extending the thread to clear the knee
    // would create a visible spike on the following frame.
    const joint = new T.Vector3(),
      radial = joint.clone(),
      point = joint.clone();
    const anchor = joint.clone(),
      axis = joint.clone(),
      normal = joint.clone();
    function clearFold() {
      const { points: p, first, stop, velocity } = skin;
      normal.fromArray(floor);
      for (let i = first; i < p.length; i += 3) {
        const limit = stop[i / 3] * 1.0438;
        point.fromArray(p, i);
        anchor.fromArray(p, i - first);
        if (point.distanceToSquared(anchor) > limit * limit) point.sub(anchor).setLength(limit).add(anchor);
        for (let pass = 0; pass < 3; pass++) {
          let touching = false;
          for (let j = 0; j < contacts.length; j += 8) {
            const r = contacts[j + 6];
            const x = point.x - contacts[j],
              y = point.y - contacts[j + 1],
              z = point.z - contacts[j + 2];
            const dx = contacts[j + 3],
              dy = contacts[j + 4],
              dz = contacts[j + 5];
            const u = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) * contacts[j + 7]));
            radial.set(x - u * dx, y - u * dy, z - u * dz);
            if (radial.lengthSq() >= r * r - 1e-7) continue;
            joint.copy(point).sub(radial);
            if (radial.lengthSq() < 1e-8) radial.set(0, 0, -1);
            point.copy(radial.setLength(r + 0.00012)).add(joint);
            if (point.distanceToSquared(anchor) > limit * limit) {
              const distance = axis.subVectors(joint, anchor).length();
              if (distance > 1e-5) {
                axis.multiplyScalar(1 / distance);
                const cut = (distance * distance + limit * limit - r * r) / (2 * distance);
                const span = Math.sqrt(Math.max(0, limit * limit - cut * cut));
                radial.projectOnPlane(axis);
                if (radial.lengthSq() < 1e-10) radial.set(0, 0, -1).projectOnPlane(axis);
                point
                  .copy(anchor)
                  .addScaledVector(axis, Math.min(limit, Math.max(-limit, cut)))
                  .add(radial.setLength(span));
              }
            }
            axis.subVectors(point, joint).normalize();
            radial.fromArray(velocity, i);
            radial.addScaledVector(axis, -Math.min(0, axis.dot(radial))).toArray(velocity, i);
            touching = true;
          }
          if (!touching) break;
          point.addScaledVector(normal, Math.max(0, floor[3] - point.dot(normal)));
          if (point.distanceToSquared(anchor) > limit * limit) point.sub(anchor).setLength(limit).add(anchor);
        }
        point.toArray(p, i);
      }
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
        if (fitted) {
          yoke(target);
          clearFold();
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
