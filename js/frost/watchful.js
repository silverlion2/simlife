"use strict";
// Only the neck anticipates a marked opponent. Turning toward a side target
// cannot turn the game character, its feet, grips, collision arc or camera.
// The eyes (if visible) use the remaining angle from the new head axis.
Art.watchful = (() => {
  const { atan2, sin, cos, hypot, abs, exp, min, max } = Math;
  const smooth = (x) => {
    x = max(0, min(x, 1));
    return x * x * (3 - 2 * x);
  };
  // Exact response of a critically damped spring at a fixed bearing. The
  // eyelids and pupils lead, then the heavier visor catches up at a slower rate.
  function damp(s, target, dt, frequency) {
    const d = s.value - target,
      f = s.speed + frequency * d,
      k = exp(-frequency * dt);
    s.value = target + (d + f * dt) * k;
    s.speed = (s.speed - frequency * f * dt) * k;
  }
  function eyes(foe) {
    if (foe.knell) return 2.31;
    if (foe.boarder != null) return foe.boarder === 1 ? 1.69 : 1.95;
    if (foe.hollow != null) return [1.84, 2.18, 1.12][foe.hollow] ?? 1.92;
    if (foe.deep != null) return [1.49, 2.21, 3.12, 2.74][foe.deep] ?? 2.24;
    if (foe.carapace) return foe.kind === 1 ? 1.55 : 1.21;
    if (foe.creature) return [1.38, 1.19, 1.56][foe.creature - 1] ?? 1.42;
    if (foe.kind === 2 || foe.marionette) return 3.1;
    return foe.elite ? 2.14 : 1.91;
  }
  return (head, weapon) => {
    const yaw = { value: 0, speed: 0 },
      pitch = { value: 0, speed: 0 };
    const upper = head.parent;
    let last = NaN,
      zone,
      clock = -1;
    // Tighten the arc when the long weapons are carried beside the cheek.
    const stop = [0.538, 0.462, 0.454, 0.411, 0.426, 0.45, 0.515][weapon] ?? 0.43;
    return (unit, t, world) => {
      let dt = t - last;
      const hard =
        !world ||
        world.result ||
        unit.fall ||
        unit.stun > 0 ||
        unit.reaction ||
        unit.dash > 0 ||
        unit.change ||
        unit.action ||
        unit.cut ||
        unit.spell ||
        unit.bowSnap ||
        unit.swing > 0 ||
        unit.resistance;
      if (hard || !(dt >= 0 && dt < 0.342) || world.zone !== zone || world.time < clock) {
        pitch.value = pitch.speed = yaw.value = yaw.speed = 0;
        dt = 0;
      }
      zone = world?.zone;
      clock = world?.time;
      last = t;
      if (hard) return;
      let a = 0,
        b = 0;
      const foe = world.lock || world.sight;
      if (foe?.hp > 0 && !foe.shield && !foe.veiled && !foe.fall && world.enemies?.includes(foe)) {
        const dx = foe.x - unit.x,
          dz = foe.z - unit.z,
          range = hypot(dx, dz);
        const side = dx * cos(unit.angle) - dz * sin(unit.angle);
        const front = dx * sin(unit.angle) + dz * cos(unit.angle);
        const angle = atan2(side, front);
        const strength =
          smooth((1.52 - abs(angle)) / 0.376) *
          smooth((range - 0.269) / 0.599) *
          smooth((12.9 - range) / 2.63);
        if (strength > 0 && (!world.clearSight || world.clearSight(unit, foe))) {
          const tip = atan2(Art.physique.body.head - eyes(foe), range);
          a = strength * min(stop, max(-stop, 0.81 * angle - upper.rotation.y - head.rotation.y));
          b = strength * min(0.159, max(-0.17, 0.73 * tip - upper.rotation.x - head.rotation.x));
        }
      }
      if (dt > 0) {
        damp(yaw, a, dt, 20.35);
        damp(pitch, b, dt, 18.2);
      }
      // Keep the breathing motion at rest and beneath a settling glance.
      if (abs(yaw.value) > 0.00001) head.rotation.y += yaw.value;
      if (abs(pitch.value) > 0.00001) head.rotation.x += pitch.value;
    };
  };
})();
