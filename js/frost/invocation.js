"use strict";
// Spell gestures in the fighter's frame. The foot solver will absorb the
// load at the hips. Shoulders, off hand and the weapon never scale.
Art.invocation = (() => {
  const { T } = Art;
  const { min, max, cos, sin, exp } = Math;
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const hand = v(),
    toward = v(),
    axis = v(),
    guide = v(),
    up = v().set(0, 1, 0);
  const roll = q(),
    ready = q(),
    inverse = q(),
    shoulder = q(),
    fore = q(),
    start = q(),
    wrist = q();
  const euler = new T.Euler(0, 0, 0, "YXZ");
  const ease = (t) => {
    const x = min(1, max(0, t));
    return x * x * (3 - 2 * x);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  // Slerp each arm from the current breathing/running pose. Blend the
  // held implement in actor space, then recover the local wrist position.
  function reach(chest, arm, object, side, x, y, z, b, elbow) {
    shoulder.copy(arm.upper.quaternion);
    fore.copy(arm.lower.quaternion);
    start.copy(chest.quaternion).multiply(shoulder).multiply(fore).multiply(object.quaternion);
    Art.longarms.grasp(
      arm,
      chest,
      toward.set(x, y, z),
      guide.set(side, -0.76 + elbow, -0.559),
      hand,
      inverse,
    );
    if (b < 1) {
      arm.upper.quaternion.slerp(shoulder, 1 - b);
      arm.lower.quaternion.slerp(fore, 1 - b);
      ready.slerp(start, 1 - b);
      inverse.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion).invert();
    }
    object.quaternion.copy(inverse).multiply(ready);
  }
  function swing(yaw, pitch, twist) {
    axis.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
    ready.setFromUnitVectors(up, axis).multiply(roll.setFromAxisAngle(up, twist));
  }
  const invChest = q(),
    angle = q(),
    along = v(),
    offset = v(),
    plane = v();
  // The short end of a long weapon is a finite segment behind the hand.
  // In the chest plane, the tangent of the armour bounds its projection.
  // A staff can pitch up. A pole instead rotates about the leading grip
  // before the second arm solves its target on the actual shaft.
  function keepClear(chest, grip, vector, length, pole) {
    invChest.copy(chest.quaternion).invert();
    offset.subVectors(grip, chest.position).applyQuaternion(invChest);
    const d = Math.hypot(offset.x, offset.z);
    if (d < 0.001) return;
    const radius = Math.min(d - 0.001, pole ? 0.433 : 0.431);
    const nx = offset.x / d,
      nz = offset.z / d;
    plane.copy(vector).applyQuaternion(invChest);
    const radial = nx * plane.x + nz * plane.z;
    if (radial * length <= d - radius) return;
    const tangent = nz * plane.x - nx * plane.z;
    const limit = Math.sqrt(Math.max(0, d * d - radius * radius));
    if (radial * radius <= Math.abs(tangent) * limit) return;
    let a, c;
    if (pole) {
      const factor = Math.hypot(plane.x, plane.z) / d;
      a = limit * factor;
      c = -radius * factor;
    } else {
      a = Math.max((d - radius) / length, (Math.abs(tangent) * limit) / radius);
      c = tangent;
      plane.y = Math.sqrt(Math.max(0, 1 - a * a - c * c));
    }
    plane.x = a * nx + c * nz;
    plane.z = a * nz - c * nx;
    vector.copy(plane).applyQuaternion(chest.quaternion);
  }
  function ferrule(chest, arm) {
    hand
      .copy(arm.weapon.position)
      .applyQuaternion(arm.lower.quaternion)
      .add(arm.lower.position)
      .applyQuaternion(arm.upper.quaternion)
      .add(arm.upper.position)
      .applyQuaternion(chest.quaternion)
      .add(chest.position);
    along.copy(up).applyQuaternion(ready);
    axis.copy(along);
    keepClear(chest, hand, axis, 1.036, false);
    ready.premultiply(angle.setFromUnitVectors(along, axis));
    arm.weapon.quaternion.copy(inverse).multiply(ready);
  }
  function sample(unit) {
    // Also support a brief follow-through for a direct (unprepared) cast.
    if (unit.fall || unit.dash > 0 || unit.cut || unit.action || unit.showCut) return null;
    if (unit.spell) return unit.spell;
    if (unit.cast > 0 && unit.cast < 4 && unit.swing > 0) {
      const age = 0.32 - unit.swing;
      return { id: unit.cast, opening: ease(age / 0.079), level: 0, age };
    }
    return null;
  }
  // A two-handed shaft has a separate tucked pose near an enemy. Ease
  // both elbow chains to that real guard. Pick the final shaft direction
  // from the wrists after the blend so the rear grip never slides off it.
  const armsFrom = [0, 1].map(() => ({ upper: q(), lower: q() }));
  function frame(out, chest, arm) {
    return out.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion);
  }
  function beginPole(chest, arms) {
    frame(start, chest, arms[0]).multiply(arms[0].weapon.quaternion);
    for (let i = 0; i < 2; i++) {
      armsFrom[i].upper.copy(arms[i].upper.quaternion);
      armsFrom[i].lower.copy(arms[i].lower.quaternion);
    }
  }
  function returnPole(chest, arms, b) {
    const [a, rear] = arms;
    frame(ready, chest, a)
      .multiply(a.weapon.quaternion)
      .slerp(start, 1 - b);
    for (let i = 0; i < 2; i++) {
      const arm = arms[i];
      arm.upper.quaternion.slerp(armsFrom[i].upper, 1 - b);
      arm.lower.quaternion.slerp(armsFrom[i].lower, 1 - b);
      arm.grip
        .copy(arm.fist.position)
        .applyQuaternion(arm.lower.quaternion)
        .add(arm.lower.position)
        .applyQuaternion(arm.upper.quaternion)
        .add(arm.upper.position)
        .applyQuaternion(chest.quaternion)
        .add(chest.position);
      frame(arm.inverse, chest, arm).invert();
    }
    along.copy(up).applyQuaternion(ready);
    axis.subVectors(a.grip, rear.grip).normalize();
    ready.premultiply(angle.setFromUnitVectors(along, axis));
    for (const arm of arms) arm.weapon.quaternion.copy(arm.inverse).multiply(ready);
  }
  function foldPole(chest, arms, world, unit, b) {
    if (b < 1) beginPole(chest, arms);
    Art.staffwork.ready(arms, chest, world, unit);
    if (b < 1) returnPole(chest, arms, b);
  }
  function gesture(form, t, run, step, skin, body, chest, head, arms, legs) {
    const frost = form.id === 1,
      fire = form.id === 2;
    const age = max(0, form.age);
    // The next guard, stroke or spell can start before the afterimage
    // disappears. Settle the weapon by the end of the actual recovery.
    const recovery = FrostChannel.forms[form.id].rest;
    const b = ease(form.opening) * (1 - ease((age / recovery - 0.31) / 0.69));
    if (!b) return 0;
    const power = form.level;
    const impulse = ease(age / (recovery * 0.411));
    const follow = sin(impulse * Math.PI);
    const pulse = age > 0 ? sin(age * 44.6) * exp(-age * 12.61) : 0;
    const arc = impulse + follow * 0.104;
    const weight = b * (1 + 0.179 * power);
    const drift = 0.014 * sin(t * 4.837) + 0.011 * step;
    const lift = sin(t * 5.273) * 0.012 * (1 + power);
    const bow = skin === 3,
      staff = skin === 4,
      pole = skin === 5,
      twin = skin === 6;
    const [main, off] = arms;
    // Crouch into the frost ring, rise to summon a meteor or drive
    // through the forward shoulder to conduct a lightning discharge.
    const lean = frost
      ? 0.12 - 0.146 * arc
      : fire
        ? -0.117 + 0.338 * arc
        : 0.043 + 0.151 * arc - 0.05 * pulse;
    const twist = frost ? 0.339 - 0.714 * arc : fire ? -0.39 + 0.852 * arc : -0.135 + 0.566 * arc;
    const side = frost ? -0.088 + 0.116 * arc : fire ? 0.119 - 0.205 * arc : 0.034 - 0.083 * arc;
    const dip = frost ? 0.162 - 0.092 * arc : fire ? 0.036 + 0.117 * arc : 0.093 + 0.044 * arc;
    const pivot = (pole ? 0.517 : bow ? 0.667 : 1) * twist;
    body.position.y -= (dip + 0.017 * power + 0.046 * follow) * b * (1 - 0.36 * run);
    body.position.x += b * mix(frost ? 0.064 : -0.064, frost ? -0.04 : 0.054, impulse);
    body.position.z += weight * (arc * (frost ? 0.03 : 0.092) - 0.031);
    chest.rotation.x += lean * weight;
    chest.rotation.y = mix(chest.rotation.y, pivot, b);
    chest.rotation.z += side * weight;
    chest.position.z -= b * lean * 0.988;
    head.rotation.y = mix(head.rotation.y, -0.84 * pivot + drift, b);
    head.rotation.x += (-0.765 * lean + (fire ? -0.141 * (1 - impulse) : 0.057) - pulse * 0.015) * b;
    head.rotation.z -= 0.63 * side * weight;
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1;
      legs[i].thigh.rotation.y += b * (0.217 * pivot + 0.09 * d);
      legs[i].thigh.rotation.x -= b * (0.124 + dip - d * lean * 0.871);
      legs[i].shin.rotation.x += b * (0.207 + dip);
    }
    if (pole) {
      if (b < 1) beginPole(chest, arms);
      Art.polearms.raise(arms, chest, t, step, run, {
        blend: b,
        tilt: frost ? 0.666 - 0.847 * arc : fire ? 1.224 - 0.983 * arc : 0.477 - 0.397 * arc + 0.066 * pulse,
        yaw: frost ? -0.578 - 1.04 * arc : fire ? -1.233 + 0.716 * arc : -0.739 + 0.639 * arc,
        high: frost ? -0.076 + 0.181 * arc : fire ? 0.329 - 0.347 * arc : 0.163 - 0.075 * arc,
        front: frost ? 0.115 : 0.088 + 0.048 * arc,
        side: frost ? 0.17 - 0.178 * arc : fire ? 0.097 + 0.12 * arc : 0.227 + 0.133 * arc,
      });
      if (b < 1) returnPole(chest, arms, b);
      return weight;
    }

    const mx =
      (frost ? -0.477 - 0.359 * arc : fire ? -0.617 + 0.215 * arc : -0.564 + 0.327 * arc) -
      (skin === 1 || skin === 2 ? 0.128 * run : 0);
    const my = (frost ? 1.333 + 0.183 * arc : fire ? 2.12 - 0.79 * arc : 1.546 + 0.052 * arc) + lift;
    const mz = frost ? 0.783 - 0.368 * arc : fire ? 0.479 + 0.537 * arc : 0.561 + 0.493 * arc - 0.062 * pulse;
    const yaw = frost ? -0.055 - 1.358 * arc : fire ? -1.305 + 1.295 * arc : -0.523 + 0.592 * arc;
    const tilt = frost
      ? 0.512 - 0.557 * arc
      : fire
        ? 1.234 - 1.316 * arc
        : 0.726 - 0.673 * arc + 0.061 * pulse;
    if (bow) {
      // The bow stays in the left hand. The free right hand traces
      // the sign while the bracer keeps its own orientation.
      ready.setFromEuler(euler.set(0.248 + arc * 0.624, -0.154, 0.311));
      reach(chest, main, main.fist, -1, mx, my, mz, b, fire ? 0.657 : 0);
      frame(roll, chest, off).multiply(off.weapon.quaternion);
      ready.setFromEuler(euler.set(0.084 + arc * 0.16, -0.531 + arc * 0.223, -0.136 - 0.064 * arc));
      reach(chest, off, main.weapon, 1, 0.797 + 0.054 * arc, 1.52 + lift, 0.632 + 0.044 * arc, b, 0);
      wrist.setFromEuler(euler.set(-0.041, 1.293, 0.113 + 0.128 * arc));
      off.weapon.quaternion.copy(inverse).multiply(wrist.slerp(roll, 1 - b));
      return weight;
    }
    swing(yaw, staff ? 0.334 + 0.68 * tilt : tilt, -0.49 + 0.883 * arc);
    reach(chest, main, main.weapon, -1, mx, my, mz, b, fire ? 0.749 : 0.184);
    if (staff) ferrule(chest, main);
    const ox = frost ? 0.383 + 0.458 * arc : fire ? 0.506 + 0.192 * arc : 0.59 + 0.181 * arc;
    const oy = (frost ? 1.383 + 0.09 * arc : fire ? 1.442 - 0.222 * arc : 1.375 - 0.149 * arc) - lift;
    const oz = frost ? 0.801 - 0.502 * arc : fire ? 0.662 - 0.313 * arc : 0.663 - 0.405 * arc;
    if (twin)
      swing(
        frost ? 0.247 + 1.027 * arc : 0.713 + 0.642 * arc,
        frost ? 0.524 - 0.636 * arc : 0.496 - 0.381 * arc,
        0.273 - 0.657 * arc,
      );
    else ready.setFromEuler(euler.set(-0.141 + 0.192 * arc, 0.237 + 0.833 * arc, 0.053 - 0.286 * arc));
    reach(chest, off, off.weapon, 1, ox, oy, oz, b, -0.069);
    return weight;
  }
  return { sample, gesture, keepClear, foldPole };
})();
