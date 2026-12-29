"use strict";
// The shell beetle and the furnace walk on the same two-link construction.
// Each foot can stay planted through a turn. A body hit moves the hip, not
// the planted claw. The knee is the intersection of two spheres, selected
// on the side of the outward pole.
Art.striders = (() => {
  const { T, tau, pi } = Art;
  const { cap, smooth } = Art.deepfolk;
  const { sin, cos, abs, sqrt } = Math;
  const up = new T.Vector3(0, 1, 0);
  function shaft(node, a, b, length, direction) {
    direction.subVectors(b, a);
    const reach = direction.length();
    node.position.copy(a);
    node.quaternion.setFromUnitVectors(up, direction.normalize());
    // Telescoping by at most a millimetre in normal gait. The supports
    // also retract, with a hard stop, when the trunk lies on the floor.
    node.scale.y = cap(reach / length, 0.61, 1.01);
  }
  function leg(parent, forms, side, offset, l1, l2, heavy = false) {
    const [coxa, tibia, foot] = forms.map((f) => f.bake());
    const hip = new T.Vector3(),
      end = hip.clone(),
      knee = hip.clone(),
      v = hip.clone(),
      axis = hip.clone(),
      pole = hip.clone();
    parent.add(coxa, tibia, foot);
    const pin = new T.Vector3();
    let planted = false,
      airborne = false,
      heading = 0;
    function place(
      u,
      scale,
      phase,
      travel,
      lift,
      stand,
      pace,
      anchor,
      x,
      y,
      z,
      swing = 0,
      drop = 0,
      drive = null,
    ) {
      const frac = (phase / tau + offset + 32) % 1;
      const touch = frac < stand,
        air = cap((frac - stand) / (1 - stand));
      const arc = sin(pi * air);
      const crest = drive ? arc * (0.64 + 0.36 * arc) : arc;
      const step = touch ? 0.5 - frac / stand : smooth(air) - 0.5;
      const yaw = drive ? drive.angle : u.angle || 0,
        sa = sin(yaw),
        ca = cos(yaw);
      const span = travel * pace;
      if (!drive) z += step * span;
      y += lift * crest * pace;
      x += side * lift * 0.231 * crest * pace;
      let twist = 0;
      if (drive && !drop && drive.release < 1) {
        // Advance around the pivot as well as along the route. Plant
        // for the middle of the next support interval. Release from the
        // previous world patch with zero speed at either end of flight.
        const ahead = 0.5 * stand + (touch ? -frac : Math.min(0.32, 1 - frac));
        const a = ahead * drive.turn,
          c = cos(a),
          s = sin(a);
        const tx = c * x + s * z + ahead * (drive.across + 0.5 * a * drive.along);
        const tz = c * z - s * x + ahead * (drive.along - 0.5 * a * drive.across);
        const wx = u.x + (ca * tx + sa * tz) * scale;
        const wz = u.z + (ca * tz - sa * tx) * scale;
        if (!planted || drive.reset || (airborne && touch)) {
          pin.set(wx, 0, wz);
          heading = yaw + a;
        }
        planted = true;
        airborne = !touch;
        const k = smooth(air);
        const dx = (pin.x + (wx - pin.x) * k - u.x) / scale;
        const dz = (pin.z + (wz - pin.z) * k - u.z) / scale;
        const hold = 1 - drive.release;
        x += hold * (ca * dx - sa * dz - x);
        z += hold * (sa * dx + ca * dz - z);
        const delta = Art.animalMotion.wrap(yaw + a - heading);
        twist = hold * cap(Art.animalMotion.wrap(heading + k * delta - yaw), -0.72, 0.72);
      } else if (drive || !touch || pace < 0.39 || u.stun || u.order || u.rush || u.fall || u.flex)
        planted = false;
      else {
        if (planted) {
          const px = (pin.x - u.x) / scale,
            pz = (pin.z - u.z) / scale;
          const a = px * ca - pz * sa,
            b = px * sa + pz * ca;
          if (Math.hypot(a - x, b - z) < travel * 0.461) {
            x = a;
            z = b;
          } else planted = false;
        }
        if (!planted) pin.set(u.x + (x * ca + z * sa) * scale, 0, u.z + (-x * sa + z * ca) * scale);
        planted = true;
      }
      hip.copy(anchor);
      end.set(x, y, z);
      axis.subVectors(end, hip);
      const raw = axis.length() || 0.01;
      axis.multiplyScalar(1 / raw);
      const distance = cap(raw, abs(l2 - l1) + 0.0001, l1 + l2 - 0.0001);
      const mid = (l1 * l1 - l2 * l2 + distance * distance) / (distance * 2);
      const high = sqrt(Math.max(0, l1 * l1 - mid * mid)) * (1 - 0.549 * drop);
      pole.set(side * (0.913 + 0.781 * drop), 1.827 - 1.97 * drop, swing);
      pole.addScaledVector(axis, -pole.dot(axis)).normalize();
      knee.copy(hip).addScaledVector(axis, mid).addScaledVector(pole, high);
      if (drop > 0) knee.y = Math.max(knee.y, y + l1 * 0.24);
      end.copy(hip).addScaledVector(axis, distance);
      shaft(coxa, hip, knee, l1, v);
      shaft(tibia, knee, end, l2, v);
      foot.position.copy(end);
      const roll = heavy ? 0 : drop;
      foot.rotation.set(
        -0.451 * crest * pace + 0.47 * roll,
        side * 0.709 + swing * 0.181 + twist,
        side * 0.721 * roll,
      );
    }
    return { coxa, tibia, foot, hip, knee, end, place };
  }
  // Contact tests use the moving armour itself, including broken plates.
  // A limb with a moving pivot is allowed to fold above the floor.
  function floor(actor, segments, omit = []) {
    const parts = new Map(segments.map((q) => [q, []]));
    for (const p of actor.userData.hitSurface.parts) {
      for (let q = p.joint; q; q = q.parent) {
        if (omit.includes(q)) break;
        if (parts.has(q)) {
          parts.get(q).push(p);
          break;
        }
      }
    }
    return (offset, weight = 0) => {
      actor.updateMatrixWorld(true);
      for (const [node, skin] of parts) {
        const bottom = (Art.motion.support(skin) - actor.position.y) / actor.scale.y;
        const delta = offset - bottom;
        if (Number.isFinite(delta)) node.position.y += delta > 0 ? delta : delta * weight;
      }
    };
  }
  function imprints(actor, limbs, w, h) {
    const plane = Art.shadow(w, h, 0.87);
    const ink = new T.InstancedMesh(plane.geometry, plane.material, limbs.length);
    ink.frustumCulled = false;
    actor.add(ink);
    const shoe = new T.Object3D();
    shoe.rotation.x = -pi * 0.5;
    return (opacity) => {
      for (let j = 0; j < limbs.length; j++) {
        const { end } = limbs[j];
        const u = 1 - cap((end.y - 0.118) * 1.219);
        shoe.position.set(end.x, 0.034, end.z);
        shoe.scale.setScalar(0.294 + 0.735 * u);
        shoe.updateMatrix();
        ink.setMatrixAt(j, shoe.matrix);
      }
      ink.material.opacity = opacity;
      ink.instanceMatrix.needsUpdate = true;
    };
  }
  return { leg, floor, imprints };
})();
