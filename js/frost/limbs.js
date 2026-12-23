"use strict";
// A translated impulse excites the ribcage in physics.js. Store its short
// torsional response separately, in the struck joint's local frame. No
// world displacement, RNG, damage, or pose writes from this module.
const FrostLimbs = (() => {
  const { abs, sin, cos, min, max, exp, sqrt, tanh } = Math;
  const lifetime = 0.72;
  const cap = 6;
  const clamp = (x, a, b) => min(b, max(a, x));
  function add(u, part, push, hit, down, speed, elastic, mass, open, twist) {
    if (!(speed > 0) || u.fall) return;
    const hard = clamp((elastic - 0.048) / 0.337, 0, 1);
    const heft = sqrt(max(0.62, mass));
    const force = (clamp(speed, 0, 2.5) * (open ? 1.18 : 1) * (1.18 - 0.39 * hard)) / heft;
    const shocks = (u.shocks ??= []);
    // Accommodate overlapping hits without replacing a large fresh blow
    // with a long tail of smaller ones or allocating a queue per frame.
    if (shocks.length === cap) {
      let smallest = 0;
      for (let i = 1; i < cap; i++) if (energy(shocks[i]) < energy(shocks[smallest])) smallest = i;
      if (energy(shocks[smallest]) > force) return;
      shocks.splice(smallest, 1);
    }
    shocks.push({
      age: 0,
      part,
      force,
      hard,
      pace: clamp((0.8 + 0.49 * hard) / sqrt(heft), 0.71, 1.41),
      along: cos(push - hit),
      side: sin(push - hit),
      down: clamp(down, -0.63, 1.41),
      twist: clamp(twist, -1, 1),
    });
  }
  function energy(s) {
    return s.force * exp(-s.age * s.pace * 9);
  }
  function strike(u, p) {
    const q = p.point;
    // Use the facing at time of contact. Later turning cannot move an
    // initial blow from the left shoulder to the right one.
    add(
      u,
      p.local ?? 0,
      q.push,
      p.facing ?? q.angle,
      -q.vertical,
      q.speed,
      q.elastic,
      q.mass,
      p.gap > 0,
      p.yaw,
    );
  }
  function collide(u, push, speed, elastic, mass) {
    const side = sin(push - u.angle);
    add(u, abs(side) < 0.204 ? 0 : side < 0 ? 1 : -1, push, u.angle, 0.28, speed, elastic, mass, false, side);
  }
  function step(u, dt) {
    const a = u.shocks;
    if (!a || !(dt > 0)) return;
    let count = 0;
    for (const s of a) {
      s.age += dt;
      if (s.age < lifetime) a[count++] = s;
    }
    a.length = count;
    if (!count) u.shocks = null;
  }
  // Impulse response of a damped rotational spring. Its time origin is
  // the instant the wave reaches a given joint, not a render frame.
  function wave(t, w, d) {
    return t <= 0 ? 0 : 1.61 * sin(w * t) * exp(-d * t);
  }
  function joint() {
    return { pitch: 0, roll: 0, turn: 0, flex: 0, forearm: 0, wrist: 0, tilt: 0 };
  }
  function bound(x, limit) {
    return limit * tanh(x / limit);
  }
  function sample(u) {
    if (!u.shocks?.length || u.fall) return null;
    const arms = [joint(), joint()];
    let nod = 0,
      bank = 0,
      yaw = 0;
    for (const s of u.shocks) {
      const { along, side, down, twist } = s;
      const t = s.age * s.pace;
      const fade = clamp((lifetime - s.age) * 8, 0, 1);
      const f = s.force * fade * fade * (3 - 2 * fade);
      const neck = wave(t - 0.035, 24, 11.8) * f;
      nod += neck * (0.12 * along + 0.065 * down);
      bank += neck * (0.108 * side - 0.057 * s.part);
      yaw += neck * (0.103 * twist - 0.072 * side);
      for (let i = 0; i < 2; i++) {
        const d = i ? 1 : -1;
        const direct = d === s.part;
        const opposite = s.part === -d;
        const local = t - (opposite ? 0.032 : direct ? 0 : 0.01);
        if (local <= 0) continue;
        const drive = f * (direct ? 1 : opposite ? 0.232 : 0.675);
        const a = arms[i];
        const shoulder = drive * wave(local, 34, 14);
        const elbow = drive * wave(local - 0.021, 27, 11.5);
        const wrist = drive * wave(local - 0.066, 23, 9.5);
        // A steel rim sends a short second vibration down the forearm.
        const ring = s.hard * drive * wave(local - 0.066, 93, 22);
        a.pitch += shoulder * (-0.36 * along + 0.071 * down + d * 0.066 * twist);
        a.roll += shoulder * (0.303 * side + d * (0.204 - 0.079 * down));
        a.turn += shoulder * (0.075 * side - 0.131 * twist);
        a.flex += elbow * (0.34 * along + 0.164 * down - 0.188 * abs(side));
        a.forearm += elbow * (0.161 * twist - 0.093 * side);
        a.wrist += (wrist + 0.279 * ring) * (-0.251 * along - 0.162 * down);
        a.tilt += (wrist + 0.314 * ring) * (0.242 * side + 0.154 * twist + d * 0.082);
      }
    }
    for (const a of arms) {
      a.pitch = bound(a.pitch, 0.54);
      a.roll = bound(a.roll, 0.453);
      a.turn = bound(a.turn, 0.299);
      a.flex = bound(a.flex, 0.571);
      a.forearm = bound(a.forearm, 0.24);
      a.wrist = bound(a.wrist, 0.365);
      a.tilt = bound(a.tilt, 0.427);
    }
    return { arms, nod: bound(nod, 0.198), bank: bound(bank, 0.177), yaw: bound(yaw, 0.213) };
  }
  return { strike, collide, step, sample, lifetime, cap };
})();
if (typeof module !== "undefined") module.exports = FrostLimbs;
