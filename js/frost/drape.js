"use strict";
// Pose the cloth in the same local frame as the back plate. Sample
// true joint endpoints after the hand constraints and lower-body IK.
Art.drape = (() => {
  const { T } = Art,
    F = FrostFabric;
  // Keep the short gust history in world space. When the rider turns,
  // the old wind still blows across the same landmark. This is local to
  // one wardrobe, separate from the shared weather or the recorded pose.
  function breeze() {
    let time = -Infinity,
      pose = -Infinity,
      x = 0, z = 0, fromX = 0, fromZ = 0;
    const tip = new T.Vector3();
    const wind = { active: false, x: 0, y: 0, z: 0, speed: 0, phase: 0, sample, project, trail };
    function sample(air, t) {
      if (!Number.isFinite(air?.time) || !Number.isFinite(air.cross) || !Number.isFinite(air.down)) {
        wind.active = false;
        time = pose = -Infinity;
        return null;
      }
      if (pose === t) return wind.active ? wind : null;
      const dt = air.time - time;
      const open = Math.max(0, Math.min(1, 1 - (air.cover || 0)));
      const cross = air.cross * open, down = air.down * open;
      const jump = dt < 0 || dt > 0.257 || t < pose || t - pose > 0.257;
      const pull = jump ? 1 : -Math.expm1(-dt * 9.3);
      fromX = jump ? cross : x;
      fromZ = jump ? down : z;
      x = fromX + (cross - fromX) * pull;
      z = fromZ + (down - fromZ) * pull;
      pose = t;
      time = air.time;
      wind.phase = time * 5.24;
      wind.speed = Math.hypot(x, z);
      wind.active = wind.speed > 0.0001;
      return wind.active ? wind : null;
    }
    // The full rotation includes the lean of the cuirass, hull or saddle.
    // These three frames are rigid, with uniform character scale.
    function project(matrix, u = 1) {
      const m = matrix.elements,
        scale = Math.hypot(m[0], m[1], m[2]) || 1;
      const a = (fromX + (x - fromX) * u) / scale;
      const b = (fromZ + (z - fromZ) * u) / scale;
      wind.x = a * m[0] + b * m[2];
      wind.y = a * m[4] + b * m[6];
      wind.z = a * m[8] + b * m[10];
      return wind;
    }
    // Both seated poses replace the walking fold over a rigid support.
    // Retain the lateral momentum in that fold, freeing only the tail.
    function trail(d, side) {
      const { x, z, speed, phase } = wind;
      const free = d * d * T.MathUtils.smoothstep(d, 0.18, 0.73);
      const curl = speed * Math.sin(phase - 4.61 * d + 2.48 * side);
      const head = Math.max(0, -z), back = Math.max(0, z);
      const lift = 0.159 * Math.abs(x) + 0.247 * head + 0.067 * back + 0.055 * curl - 0.058 * side * x;
      return tip.set(0.067 * x + 0.023 * curl, Math.max(0, lift), 0.108 * back - 0.081 * head + 0.019 * curl)
        .multiplyScalar(free);
    }
    return wind;
  }
  // Accelerate the free folds before solving thread, limb and ground
  // contacts. A headwind lifts the trailing edge, a following wind
  // presses it toward the back plate and escapes around both sides.
  function pressure(skin, hem, wind, dt, floor) {
    const { x, y, z, speed, phase } = wind;
    const { width, height, first, weight, shock } = skin;
    const across = Math.abs(x), front = Math.max(0, -z), back = Math.max(0, z);
    const tail = 8 * back - 29 * front;
    const lift = 12 * across + 17 * front + 4 * back;
    // Long substeps project the same thread fewer times per second.
    // Limit the extra deflection at 24–30 Hz without adding a solve.
    const step = dt / (weight * (0.66 + 0.34 * weight) * (1 + 16 * Math.max(0, dt - 1 / 120)));
    for (let j = 3; j <= height; j++) {
      const d = (j - 2) / (height - 2);
      const loose = step * d * (0.36 + 0.64 * d);
      const wave = phase - 4.81 * d;
      const ripple = Math.sin(wave) * speed * 4.5;
      const curl = Math.cos(wave) * speed * 4.5;
      const roll = curl - 5.7 * x;
      for (let i = 0; i <= width; i++) {
        const index = j * first + i * 3;
        const side = (2 * i) / width - 1;
        const k = loose * (1 - (hem?.[index / 3] ?? 0));
        const up = lift + d * (ripple + side * roll);
        shock[index] += k * (33 * x + 8 * side * back + up * floor[0]);
        shock[index + 1] += k * (11 * y + up * floor[1]);
        shock[index + 2] += k * (tail + up * floor[2] + d * (side * (ripple + 4 * x) - curl));
      }
    }
  }
  // The cloth above the fork keeps the original grid and attachment
  // coordinates. Below it, use adjacent columns as two independent
  // selvedges. They share the tip, never a triangle across the opening.
  function vent(geometry, cut) {
    const { widthSegments: width, heightSegments: height } = geometry.parameters;
    const center = width / 2,
      stride = width + 1;
    const row = Math.round(height * (cut === 1 ? 0.7 : 0.6));
    const faces = [];
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const a = j * stride + i,
          b = a + stride;
        if (i !== center - 1 || j <= row) faces.push(a, b, a + 1);
        if (i !== center - 1 || j < row) faces.push(b, b + 1, a + 1);
      }
    }
    geometry.setIndex(faces);
    const uv = geometry.attributes.uv;
    const pattern = new Float32Array(width + 1);
    const hem = new Float32Array(stride * (height + 1));
    for (let i = 0; i <= width; i++) {
      const k = i < center ? i / (center - 1) - 1 : i / center - 1;
      pattern[i] = k;
      for (let j = row + 1; j <= height; j++) uv.setX(j * stride + i, (1 + k) / 2);
      for (let j = 0; j <= height; j++) {
        const edge = Math.abs(j > row ? k : (2 * i) / width - 1);
        if (cut === 1) {
          // Leave enough cloth beside the opening to bind both edges.
          hem[j * stride + i] = 0.068 + 0.417 * Math.max(0, 1 - (edge / 0.434) ** 1.42) ** 1.18;
        } else if (cut === 2) {
          // Confine the scallops to the heavy hem; don't run a pointed
          // pleat up through the owner's crest or the shoulder clasp.
          const wave = Math.sin(4 * Math.PI * edge);
          hem[j * stride + i] = 0.141 + 0.076 * edge + 0.097 * wave * wave * (j / height) ** 4;
        }
      }
    }
    // Each fold starts at a common tip, held just behind the knees.
    // The short cut has less loose cloth available to catch the wind.
    const gain = cut === 1 ? 0.727 : cut === 2 ? 0.886 : 1;
    const ease = new Float32Array(height + 1);
    for (let j = row + 1; j <= height; j++) ease[j] = gain * ((j - row) / (height - row)) ** 1.27;
    function hang(p, time, run, wind) {
      for (let j = row + 1; j <= height; j++) {
        for (let i = 0; i <= width; i++) {
          const n = 3 * (j * stride + i),
            side = i < center ? -1 : 1;
          const edge = Math.abs(pattern[i]);
          const curl = (1 - edge) ** 6;
          const gust = Math.sin(2.17 * time + 1.179 * side - 0.393 * j);
          // Split along the inner binding. A long stride should reveal
          // each plated calf without widening the whole silhouette.
          const loose = ease[j] * (1 - 0.693 * edge);
          p[n] += side * loose * (0.073 + 0.158 * run + 0.096 * wind + 0.009 * gust);
          p[n + 1] += loose * (0.043 * curl + 0.034 * run);
          p[n + 2] -= loose * (0.036 * curl + 0.017 * gust);
        }
      }
    }
    // Use the same post-IK shin and boot positions as the collision
    // solver. Only change the resting pattern, not the live vertices:
    // the two free panels have inertia as the feet plant and recover.
    function strideWind(p, legs) {
      for (let leg = 0; leg < 2; leg++) {
        const offset = 8 + leg * 16,
          side = leg ? 1 : -1;
        const heel = legs[offset + 2] + legs[offset + 5];
        const boot = legs[offset + 1] + legs[offset + 4];
        const lift = Math.max(0, Math.min(1, (boot - 0.146) * 4.76));
        const back = Math.max(0, Math.min(1, (-heel - 0.087) * 2.88));
        for (let j = row + 1; j < ease.length; j++) {
          for (let i = leg ? center : 0; i < (leg ? stride : center); i++) {
            const n = 3 * (j * stride + i);
            const pull = ease[j] * (1 - 0.743 * Math.abs(pattern[i]));
            p[n] += side * pull * (0.106 * back + 0.066 * lift);
            p[n + 1] += pull * (0.161 * lift + 0.098 * back);
            p[n + 2] -= pull * (0.112 * back + 0.055 * lift);
          }
        }
      }
    }
    return { row, center, pattern, hem, hang, strideWind };
  }
  function bind(mesh, legs, arms, weight = 1, fitted = false) {
    // The lamplighter uses a closed gown with its own radial constraints.
    if (!mesh?.userData.fly) return;
    const { geometry } = mesh;
    const { widthSegments: width, heightSegments: height } = geometry.parameters;
    const position = geometry.attributes.position;
    const opening = mesh.userData.vent;
    const skin = F.create(width, height, position.array, weight, mesh.userData.harness, opening);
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
    const lowerString = fitted && mesh.userData.harness && arms[0].weapon.userData.lines?.[0];
    const contacts = new Float32Array((lowerString ? 10 : 8) * 8);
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
        mark(c, l.shin, fitted ? l.ankle.position.y + 0.004 : -0.471, -0.032);
        F.capsule(contacts, slot++, a, b, fitted ? 0.147 : 0.181);
        F.capsule(contacts, slot++, b, c, fitted ? 0.127 : 0.151);
      }
      for (const arm of arms) {
        mark(a, arm.upper);
        mark(b, arm.lower);
        mark(c, arm.lower, -0.352, 0.027);
        F.capsule(contacts, slot++, a, b, fitted ? 0.133 : 0.178);
        F.capsule(contacts, slot++, b, c, fitted ? 0.11 : 0.137);
      }
      if (lowerString) {
        // The free hem can sweep between the recurved limb and its cord.
        // Follow the moving tie and the lower part of the drawn string.
        mark(a, arms[0].weapon, -0.55, -0.048);
        mark(b, lowerString);
        mark(c, lowerString, 0.59);
        F.capsule(contacts, slot++, a, b, 0.114);
        F.capsule(contacts, slot++, b, c, 0.083);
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
    // In a lateral lunge the two thigh capsules overlap behind the belt.
    // Projecting in turn can trap a taut thread in the crease. Slide along
    // the circle common to both contacts, clipped to the thread length.
    const left = joint.clone(),
      center = joint.clone(),
      ray = joint.clone(),
      edge = joint.clone();
    function crease(limit, radius) {
      const span = ray.subVectors(joint, left).length();
      if (span < 1e-6 || span >= 2 * radius) return;
      ray.multiplyScalar(1 / span);
      center.lerpVectors(left, joint, 0.5);
      const r = Math.sqrt(radius * radius - span * span * 0.25);
      radial.subVectors(point, center).projectOnPlane(ray);
      if (radial.lengthSq() < 1e-10) return;
      radial.setLength(r);
      if (edge.addVectors(center, radial).distanceToSquared(anchor) <= limit * limit) {
        point.copy(edge);
        return;
      }
      axis.subVectors(anchor, center);
      const d2 = axis.lengthSq(),
        d = axis.projectOnPlane(ray).length();
      if (d < 1e-6) return;
      const cut = (r * r + d2 - limit * limit) / (2 * d);
      if (Math.abs(cut) >= r) return;
      edge.crossVectors(ray, axis.multiplyScalar(1 / d));
      const side = edge.dot(radial) < 0 ? -1 : 1;
      point
        .copy(center)
        .addScaledVector(axis, cut)
        .addScaledVector(edge, side * Math.sqrt(r * r - cut * cut));
    }
    function clearFold() {
      const { points: p, first, stop, velocity } = skin;
      normal.fromArray(floor);
      for (let i = first; i < p.length; i += 3) {
        const limit = stop[i / 3] * 1.0438;
        point.fromArray(p, i);
        anchor.fromArray(p, i - first);
        if (point.distanceToSquared(anchor) > limit * limit) point.sub(anchor).setLength(limit).add(anchor);
        // A rolled edge can touch both calf and thigh. Only points
        // still touching a capsule need another alternating projection.
        // Deep folds during a turn into a dash can ride two different
        // capsule axes. Ordinary vertices leave on their first pass.
        for (let pass = 0; pass < 16; pass++) {
          let touching = false,
            hip = false;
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
            if (pass >= 4 && j === 0) {
              left.copy(joint);
              hip = true;
            }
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
            if (hip && j === 16) crease(limit, r);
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
    return function follow(u, t, wind) {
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
        opening?.strideWind(target, contacts);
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
            if (wind) pressure(skin, opening?.hem, wind.project(frame, (j - 0.5) / steps), span / steps, floor);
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
  return { bind, vent, breeze };
})();
