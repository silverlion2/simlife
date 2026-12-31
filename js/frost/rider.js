"use strict";
// A riding pass over the equipped field knight. All targets are expressed
// in the stag's local frame, +Z forward. The walking controller still owns
// the underlying pose, shoe contacts and cloth solver throughout the ride.
Art.rider = (() => {
  const { T, pi } = Art;
  const { min, max, sin, cos, tanh } = Math;
  const { hip, stance } = Art.physique.body;
  const rise = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
  const mix = (a, b, t) => a + (b - a) * t;
  const arch = (a, b, c, t) => rise(a, b, t) * (1 - rise(b, c, t));
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const axis = new T.Vector3(0, 1, 0);
  const to = q(),
    angles = new T.Euler(),
    local = new T.Matrix4(),
    inv = new T.Matrix4();
  const dest = v(),
    guide = v(),
    tip = v(),
    joint = v(),
    grip = q(),
    base = v(),
    offset = v();
  const active = new WeakMap();

  // Placements are relative to the top of the pad. Preserve each physical
  // item, its finish, scale, and all ornaments and light sources beneath it.
  // Handles sit in the near leather sling. Long shafts stand in a bucket.
  const slots = [
    [-0.523, 0.214, -0.062, -0.051, -0.493, -0.869], // blade
    [-0.524, 0.167, 0.004, -0.051, -0.239, -0.97], // axe
    [-0.527, 0.168, 0.009, -0.044, -0.234, -0.971], // maul
    [-0.605, 0.037, -0.493, -0.032, 0.682, -0.731], // travelling bow
    [-0.648, 0.136, -0.547, -0.037, 0.861, -0.499], // star staff
    [-0.662, 0.092, -0.527, -0.039, 0.881, -0.472], // polearm
    [-0.507, 0.174, -0.13, -0.041, -0.463, -0.884], // crossed sabres
  ];
  function luggage(hero, skin) {
    const { hilt, buckler, secondBlade } = hero.userData;
    const f = new Art.Form(),
      steel = Art.alloy(0xb28048),
      hide = 0x51291d;
    const rack = [];
    function sling(node, [x, y, z, u, w, d], points) {
      const origin = new T.Vector3(x, y, z);
      const direction = new T.Vector3(u, w, d).normalize();
      const turn = q().setFromUnitVectors(axis, direction);
      if (skin !== 3) {
        // Lay a wide crossguard flat alongside the saddle. The cutting
        // face points outward instead of crossing the animal's spine.
        const x = v()
          .crossVectors(direction, tip.set(-1, 0, 0))
          .normalize();
        const z = v().crossVectors(x, direction);
        turn.setFromRotationMatrix(local.makeBasis(x, direction, z));
      }
      if (skin === 0) {
        // A lined guard covers the cutting edge while leaving the
        // crosspiece, fittings and set jewels of the actual blade visible.
        f.turn(
          0x62341f,
          x,
          y,
          z,
          [
            [0.548, 0.113],
            [0.723, 0.115],
            [1.141, 0.097],
            [1.735, 0.079],
            [1.93, 0.027],
            [1.935, 0],
          ],
          0.469,
          10,
          turn,
        );
        f.turn(
          steel,
          x,
          y,
          z,
          [
            [1.748, 0.085],
            [1.774, 0.088],
            [1.931, 0.034],
            [1.951, 0],
          ],
          0.511,
          10,
          turn,
        );
        for (const [at, r] of [
          [0.558, 0.119],
          [0.613, 0.121],
          [0.981, 0.114],
          [1.046, 0.108],
          [1.739, 0.087],
        ]) {
          const a = origin.clone().addScaledVector(direction, at);
          f.rod(steel, a.x, a.y, a.z, r * 2, 0.023, r * 1.189, turn);
        }
      }
      // The loops are part of the mount, independent of the weapon joint.
      // Their buckles sit against the outer face of the existing pannier.
      for (const j of points) {
        const a = origin.clone().addScaledVector(direction, j);
        const b = [-0.25, -0.041, max(-0.592, min(-0.083, a.z))];
        const width = skin === 3 ? 0.155 : skin === 0 ? 0.166 : 0.145;
        f.beam(hide, b, a.toArray(), 0.076, 0.054);
        f.rod(hide, a.x, a.y, a.z, width, 0.068, width, turn);
        f.box(steel, a.x - width * 0.47, a.y, a.z, 0.027, 0.044, 0.067, turn);
      }
      rack.push({ node, origin, turn, side: -1 });
    }
    const ties = skin === 3 ? [-0.241, 0.191] : skin >= 4 && skin <= 5 ? [-0.318, -0.105] : [0.365, 0.624];
    sling(hilt, slots[skin], ties);
    if (secondBlade) sling(secondBlade, [-0.535, 0.025, -0.196, -0.021, -0.542, -0.839], [0.28, 0.564]);
    rack.push({
      node: buckler,
      origin: new T.Vector3(0.467, -0.143, -0.494),
      turn: q().setFromEuler(angles.set(0.11, pi / 2, -0.177, "YXZ")),
      side: 1,
    });
    for (const h of [-0.21, 0.051]) f.beam(hide, [0.229, h, -0.31], [0.49, h, -0.487], 0.082);
    const tack = f.bake();
    tack.name = "Saddle slings";
    tack.visible = false;
    hero.add(tack);
    return { rack, tack };
  }

  // Find the underside at the ball of the fitted boot. The stirrup passes
  // here, not under the heel or the ornamental point of a sabaton.
  function boot({ leg, l1, l2, rim }) {
    const ball = 0.117;
    let sole = -0.144;
    for (let i = 2; i < rim.length; i += 2) {
      const a = rim[i - 2],
        b = rim[i];
      if (a <= ball && b >= ball && b > a) sole = mix(rim[i - 1], rim[i + 1], (ball - a) / (b - a));
    }
    // The field IK writes to its supplied joint chain. Keep its state
    // separate from the solver used for footfalls and skid marks.
    return { leg, l1, l2, turn: 0, tilt: 0, sole: new T.Vector3(0, sole, ball) };
  }
  function frame(hero) {
    const rig = hero.userData.saddleRig();
    const { body, upper, head, arms, legs, cape } = rig;
    const fitted = luggage(hero, hero.userData.outfit[0]);
    const nodes = [hero, body, upper, head, ...upper.userData.flaps];
    for (const leg of legs) nodes.push(leg.thigh, leg.shin, leg.ankle);
    const rooted = nodes.length;
    for (const arm of arms) nodes.push(arm.upper, arm.lower, arm.fist);
    for (const item of fitted.rack) nodes.push(item.node);
    const tracks = nodes.map((node) => ({ node, point: v(), turn: q(), angles: new T.Euler() }));
    const cloth = cape.geometry.attributes;
    const size = cloth.position.array.length;
    const state = {
      ...rig,
      ...fitted,
      hero,
      tracks,
      rooted,
      boots: hero.userData.footsteps.soles.map(boot),
      fabric: new Float32Array(size),
      normals: new Float32Array(size),
      seat: q(),
      active: false,
      phase: 0,
    };
    active.set(hero, state);
    return state;
  }
  function capture(s) {
    for (const { node, point, turn, angles } of s.tracks) {
      point.copy(node.position);
      turn.copy(node.quaternion);
      angles.copy(node.rotation);
    }
    const cloth = s.cape.geometry.attributes;
    s.fabric.set(cloth.position.array);
    s.normals.set(cloth.normal.array);
    s.shadow = s.shade.material.opacity;
    s.active = true;
  }
  // Called before the next walking pose, weapon swap or scene disposal.
  // Never feed IK targets, postural offsets or sail lift back into a walk.
  function reset(view) {
    const s = active.get(view.hero);
    if (!s) return;
    if (!view.game.range?.ride?.mix) s.phase = 0;
    if (!s.active) return;
    for (const { node, point, turn, angles } of s.tracks) {
      node.position.copy(point);
      node.quaternion.copy(turn);
      // The underlying walk writes individual Euler axes. A quaternion
      // round trip can leave X and Z at π when heading away from the
      // viewer, mirroring the next yaw input on alternate frames.
      if (!node.rotation.equals(angles)) node.rotation.copy(angles);
    }
    const cloth = s.cape.geometry.attributes;
    cloth.position.array.set(s.fabric);
    cloth.normal.array.set(s.normals);
    cloth.position.needsUpdate = cloth.normal.needsUpdate = true;
    s.tack.visible = false;
    s.shade.material.opacity = s.shadow;
    s.active = false;
  }

  function stow(s, p, w) {
    const { hero, tack } = s;
    hero.updateMatrixWorld(true);
    for (const { node, origin, turn, side } of s.rack) {
      // The bow belongs to the opposite hand and paired blades have a
      // second independent grip. Resolve the actual parent, not a slot.
      local.copy(node.parent.matrixWorld).invert().multiply(hero.matrixWorld);
      dest.copy(origin).applyQuaternion(s.seat).add(p.seat).applyMatrix4(local);
      to.setFromRotationMatrix(local).multiply(s.seat).multiply(turn);
      node.position.lerp(dest, w);
      offset.set(side * 0.511, 0.138, 0).multiplyScalar(sin(w * pi));
      offset.applyQuaternion(grip.setFromRotationMatrix(local));
      node.position.add(offset);
      node.quaternion.slerp(to, w);
    }
    tack.visible = w > 0.86;
    tack.position.copy(p.seat);
    tack.quaternion.copy(s.seat);
    tack.scale.setScalar(0.84 + 0.16 * rise(0.86, 1, w));
  }

  // Bring the inside hand onto the reins first. The trailing hand presses
  // against the cantle while the rider vaults, then takes the second rein.
  const oldUpper = q(),
    oldLower = q(),
    oldFist = q();
  function hands(s, p, m, vault, release) {
    for (let i = 0; i < 2; i++) {
      const arm = s.arms[i],
        d = i ? 1 : -1;
      dest.copy(p.reins[i]);
      if (i) {
        const back = 1 - rise(0.449, 0.843, m);
        offset.set(-0.197, 0.128, -0.161).applyQuaternion(s.seat).add(p.seat);
        dest.lerp(offset, back);
        dest.y += 0.263 * arch(0.486, 0.671, 0.839, m);
        dest.x += 0.304 * arch(0.404, 0.661, 0.826, m);
      }
      dest.sub(s.body.position);
      guide.set(d * (0.47 + 0.273 * vault), -0.76, -0.439);
      // Transfer the grip itself. Independent upper-arm and elbow
      // blends can send the wrist far outside the path to the cantle.
      const reach = release * rise(0, i ? 0.347 : 0.269, m);
      if (reach < 1) {
        oldUpper.copy(arm.upper.quaternion);
        oldLower.copy(arm.lower.quaternion);
        oldFist.copy(arm.fist.quaternion);
        offset.copy(arm.lower.position).applyQuaternion(oldUpper);
        tip
          .copy(arm.fist.position)
          .applyQuaternion(oldLower)
          .applyQuaternion(oldUpper)
          .add(offset)
          .add(arm.upper.position)
          .applyQuaternion(s.upper.quaternion)
          .add(s.upper.position);
        dest.lerp(tip, 1 - reach);
        guide.lerp(offset.applyQuaternion(s.upper.quaternion).normalize(), 1 - reach);
      }
      Art.longarms.grasp(arm, s.upper, dest, guide, tip, grip);
      // The hand pivot is the centre of the rolled fingers. Turn the
      // knuckles out a little without losing the actual cord in the grip.
      to.setFromEuler(angles.set(0.247 + 0.29 * p.pitch, -d * 0.255, -d * 0.119 + 0.333 * p.roll, "YXZ"));
      arm.fist.quaternion.copy(grip).multiply(to);
      if (reach < 1) {
        const twist = 1 - rise(0, 0.359, reach);
        arm.upper.quaternion.slerp(oldUpper, twist);
        arm.lower.quaternion.slerp(oldLower, twist);
        arm.fist.quaternion.slerp(oldFist, 1 - reach);
      }
    }
  }
  // An ankle target alone leaves two different knee branches halfway
  // through the vault. Pose the free thigh and calf in a continuous arc
  // around the haunch, preserving bone lengths and one hinge at the knee.
  const arc = (...keys) => new T.CatmullRomCurve3(keys.map((p) => new T.Vector3(...p).normalize()));
  const thigh = arc(
    [0.13, -0.951, 0.353],
    [-0.166, -0.904, 0.392],
    [-0.557, -0.828, 0.097],
    [-0.731, -0.436, -0.524],
    [-0.526, -0.089, -0.846],
    [0.111, 0.055, -0.989],
    [0.768, -0.022, -0.638],
    [0.947, -0.258, -0.19],
    [0.881, -0.41, 0.237],
  );
  const calf = arc(
    [-0.337, -0.842, -0.432],
    [-0.282, -0.686, -0.671],
    [0.066, -0.43, -0.904],
    [0.456, -0.123, -0.88],
    [0.744, -0.071, -0.67],
    [0.96, -0.178, -0.178],
    [0.806, -0.571, 0.173],
    [0.218, -0.962, -0.128],
    [-0.132, -0.863, -0.426],
  );
  const hinge = new T.Matrix4(),
    yAxis = v(),
    zAxis = v(),
    xAxis = v();
  function vaultLeg(l, m, weight, foot) {
    const u = min(1, max(0, (m - 0.21) / 0.576));
    thigh.getPoint(u, yAxis).normalize().negate();
    calf.getPoint(u, zAxis).normalize().negate();
    const knee = Math.acos(min(1, max(-1, yAxis.dot(zAxis))));
    xAxis.crossVectors(yAxis, zAxis).normalize();
    zAxis.crossVectors(xAxis, yAxis);
    grip.setFromRotationMatrix(hinge.makeBasis(xAxis, yAxis, zAxis));
    l.thigh.quaternion.slerp(grip, weight);
    l.shin.rotation.x = mix(l.shin.rotation.x, knee, weight);
    l.ankle.quaternion.copy(l.thigh.quaternion).multiply(l.shin.quaternion).invert().multiply(foot);
  }
  // The mounting foot takes the load. The far heel clears the rolled
  // cantle in a separate arc before the ball lands in the far stirrup.
  function legs(s, p, m, swing, posting) {
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1,
        b = s.boots[i],
        l = b.leg;
      const bank = d * 0.123 * p.roll;
      l.thigh.position.set(d * (stance + 0.012), hip + bank, -d * 0.023 * swing);
      const bootPitch = -0.126 + 0.042 * posting + 0.168 * p.pitch;
      b.turn = d * (0.084 + 0.138 * swing);
      b.tilt = bootPitch + (i ? 0.611 * swing : 0.283 * arch(0.031, 0.226, 0.413, m));
      to.setFromEuler(angles.set(b.tilt, b.turn, 0, "YXZ"));
      dest.copy(p.stirrups[i]).sub(offset.copy(b.sole).applyQuaternion(to));
      if (i && m < 0.949) {
        tip.set(
          -0.659 + 1.234 * rise(0.359, 0.669, m),
          0.167 + 1.107 * rise(0.169, 0.669, m),
          -0.129 - 0.416 * rise(0.218, 0.637, m),
        );
        dest.lerp(tip, 1 - rise(0.669, 0.949, m));
      } else if (!i && m < 0.359) {
        tip.set(-0.447, 0.157, 0.043);
        dest.lerp(tip, 1 - rise(0.004, 0.359, m));
        dest.z += 0.128 * arch(0.038, 0.237, 0.359, m);
      }
      dest.sub(s.body.position);
      const pole = d * (0.61 + (i ? 0.747 * swing - 0.581 * arch(0.108, 0.237, 0.378, m) : 0.249 * swing));
      Art.footing.bend(b, l.thigh.position, dest, pole);
      if (i && m > 0.215 && m < 0.796)
        vaultLeg(l, m, rise(0.215, 0.303, m) * (1 - rise(0.691, 0.796, m)), to);
      // The real tassets hang over the raised thigh. Keep their pivots
      // at the belt even as the rib cage rotates independently above it.
      const plate = s.upper.userData.flaps[i];
      const lift = tip.set(0, -1, 0).applyQuaternion(l.thigh.quaternion);
      lift.z += 0.149;
      lift.x += d * 0.047;
      if (i && swing > 0) lift.y -= 0.187 * swing;
      lift.normalize();
      guide.set(0, -1, 0);
      to.setFromUnitVectors(guide, lift);
      plate.quaternion.copy(s.upper.quaternion).invert().multiply(to);
      plate.position.set(d * 0.113, hip + 0.026, 0.148);
    }
  }
  function balance(s, p, m, t, vault) {
    const pace = rise(0.16, 11.8, p.speed),
      gallop = p.gallop;
    const steer = tanh(p.turn * 0.44);
    const phase = p.phase,
      beat = sin(phase - 0.49);
    const canter = sin(phase * 2 - 0.69);
    const posting = mix(canter, beat, gallop) * pace;
    const swing = arch(0.241, 0.611, 0.897, m);
    const push = rise(0.167, 0.582, m);
    const across = 1 - rise(0.363, 0.826, m);
    const lift = max(0.095, 0.124 + 0.026 * pace + 0.033 * posting - 0.217 * p.bob);
    const pelvis = s.body.position;
    s.hero.quaternion.setFromAxisAngle(axis, p.angle);
    s.body.quaternion.identity();
    s.seat.setFromEuler(angles.set(p.pitch, 0, p.roll));
    pelvis.x = p.seat.x - 0.559 * across + 0.012 * pace * sin(phase) + 0.019 * steer;
    pelvis.y =
      mix(-0.025, p.seat.y + lift - hip, push) -
      0.114 * arch(0.025, 0.154, 0.313, m) +
      0.267 * arch(0.295, 0.576, 0.91, m);
    pelvis.z = p.seat.z - 0.061 * across - 0.111 * swing + 0.026 * posting;
    // Bend about the pelvis, not the model origin at ground level.
    // The shoulder leads acceleration and the gaze anticipates turns.
    const lean = 0.052 + 0.206 * pace + 0.029 * posting + 0.219 * p.pitch + 0.481 * vault;
    const roll = 0.419 * p.roll - steer * (0.061 + 0.118 * pace) - 0.237 * across + 0.014 * sin(phase) * pace;
    const twist = 0.129 * steer + 0.041 * pace * cos(phase - 0.714) + 0.315 * vault;
    s.upper.quaternion.setFromEuler(angles.set(lean, twist, roll, "YXZ"));
    base.set(0, hip, 0);
    s.upper.position.copy(base).applyQuaternion(s.upper.quaternion).negate().add(base);
    s.upper.position.y += 0.006 * sin(2.48 * t) + 0.008 * pace * cos(phase * 2 + 0.288);
    s.head.quaternion.setFromEuler(
      angles.set(
        -0.79 * lean + 0.022 * cos(phase - 0.413) * pace + 0.083 * vault,
        0.252 * steer - 0.547 * twist + 0.056 * sin(t * 1.113),
        -0.751 * roll,
        "YXZ",
      ),
    );
    legs(s, p, m, swing, posting);
    return pace;
  }

  // Keep the solver's collar, clasp, vent, and fold spacing. Re-drape only
  // the free rows over the croup. This pass writes the display surface,
  // leaving the inertia and velocity buffers available for the next pose.
  function train(s, p, t, pace, amount) {
    const cape = s.cape,
      geom = cape.geometry,
      a = geom.attributes.position;
    const { widthSegments: cols, heightSegments: rows } = geom.parameters;
    const hem = cape.userData.vent?.hem;
    local.copy(s.hero.matrixWorld).invert().multiply(cape.matrixWorld);
    inv.copy(local).invert();
    const crosswind = 0.151 * tanh(p.turn * 0.591) * pace;
    const air = s.breeze?.active && s.breeze.project(s.hero.matrixWorld);
    for (let i = 0; i <= cols; i++) {
      const k = (2 * i) / cols - 1;
      base.fromBufferAttribute(a, 2 * (cols + 1) + i).applyMatrix4(local);
      for (let j = 3; j <= rows; j++) {
        const at = j * (cols + 1) + i,
          d = (j - 2) / (rows - 2),
          trim = hem?.[at] ?? 0;
        const u = d * (1 - 0.529 * trim),
          sq = u * u;
        const wake = sin(t * 3.67 + k * 4.62 - 5.413 * u);
        const fold = sin(13 * k - 0.376 * cos(t * 2.27) + 2.1 * u);
        const float = pace * sin(p.phase - 3.146 * u + 0.582 * k);
        offset.fromBufferAttribute(a, at).applyMatrix4(local);
        const spread = mix(base.x, offset.x, d * 0.747);
        let z = base.z - u * (0.533 + 0.34 * pace) - sq * (0.642 - 0.095 * pace) + 0.053 * fold * u;
        const y =
          base.y -
          0.79 * u +
          (0.114 + 0.439 * pace) * sq +
          0.057 * fold * u +
          (0.043 * wake + 0.099 * float) * sq;
        // The underlying cloth already carries the sideways momentum.
        // Keep the fold under the saddle roll, then let the trailing
        // section rise and twist before evaluating the croup clearance.
        const gust = air && air.trail(u, k);
        if (gust) z += gust.z;
        // A narrow ridge just above the saddle roll gives way to the
        // wind-driven hem past the tail. Tuck the sides inside the bags.
        const dz = p.seat.z - z;
        const floor =
          p.seat.y +
          0.237 -
          0.231 * rise(0.35, 0.936, dz) -
          0.531 * rise(0.897, 1.493, dz) +
          sin(p.pitch) * dz +
          0.041 * Math.abs(p.roll);
        const x =
          spread * (1 - 0.237 * arch(0.22, 0.63, 0.98, u)) + sq * (0.057 * wake + crosswind + 0.054 * float);
        tip.set(x, max(y, floor), z);
        if (gust) {
          tip.x += gust.x;
          tip.y += gust.y;
        }
        offset.lerp(tip, amount).applyMatrix4(inv);
        a.setXYZ(at, offset.x, offset.y, offset.z);
      }
    }
    a.needsUpdate = true;
    geom.computeVertexNormals();
  }

  function step(view, p) {
    const hero = view.hero;
    if (!hero?.userData.saddleRig) return;
    const ride = view.game.range?.ride;
    if (!p || !ride || !(p.mix > 0)) return;
    const s = active.get(hero) ?? frame(hero);
    if (s.active) reset(view);
    capture(s);
    const t = view.game.time,
      fast = ride.rapid && !ride.on;
    // Combat can interrupt the vault while the free leg is still over
    // the haunch. Unwind from that pose instead of snapping to seated.
    if (!fast) s.phase = p.mix;
    const m = fast ? max(p.mix, s.phase || 1) : p.mix;
    const release = fast ? mix(p.mix / m, rise(0, m, p.mix), rise(0.58, 1, m)) : 1;
    const blend = release * rise(0, 0.269, m);
    const vault = arch(0.048, 0.486, 0.872, m);
    const pace = balance(s, p, m, t, vault);
    if (blend < 1) {
      for (let i = 0; i < s.rooted; i++) {
        const { node, point, turn } = s.tracks[i];
        node.position.lerp(point, 1 - blend);
        node.quaternion.slerp(turn, 1 - blend);
      }
    }
    hands(s, p, m, vault, release);
    const straps = release * rise(0.007, 0.458, m);
    s.shade.material.opacity = s.shadow * (1 - rise(0.151, 0.652, p.mix));
    stow(s, p, straps);
    train(s, p, t, pace, release * rise(0.21, 0.592, m));
    s.updateMesh();
  }
  return { step, reset };
})();
