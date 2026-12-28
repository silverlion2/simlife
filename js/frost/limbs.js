"use strict";
// A translated impulse excites the ribcage in physics.js. Store its short
// torsional response separately, in the struck joint's local frame. No
// world displacement, RNG, damage, or pose writes from this module.
const FrostLimbs = (() => {
  const { abs, sin, cos, min, max, exp, sqrt, tanh } = Math;
  const lifetime = 0.72;
  const cap = 6;
  const clamp = (x, a, b) => min(b, max(a, x));
  const pace = (hard, heft) => clamp((0.8 + 0.49 * hard) / sqrt(heft), 0.71, 1.41);
  const hardness = (elastic) => clamp((elastic - 0.048) / 0.337, 0, 1);
  // Link an impulse to its own immutable contact, even if the next
  // hand struck in the same tick. Mesh samples live on the actor only.
  const contacts = new WeakMap();
  const handWeapon = (q) =>
    q?.speed > 0 && ((q.arm >= 0 && q.arm <= 2) || q.arm === 5 || q.arm === 6);
  // Only use combat data to spend wall time. A different camera, level
  // of detail, or face exposed under a pauldron must not change when
  // the next command can begin. Preserve breach and boss kill timing.
  function beat(hit, duration) {
    const q = hit.point;
    if (!duration || hit.broken || (hit.lethal && hit.boss) || hit.defender || hit.caught || hit.bump)
      return duration;
    if (!handWeapon(q)) return duration;
    const inertia = clamp(sqrt(q.speed), 0.62, 1.71);
    const stop = 0.49 + 0.55 * inertia + (q.drop ? 0.14 : q.pommel ? -0.057 : 0);
    return min(0.057, duration * stop);
  }
  // Physics already applied the bulk material's return through the
  // grip. Only correct the difference at the visible face. At most a
  // small part of a sideways scrape is returned along the haft.
  function recoil(point, elastic, closing) {
    const change = (elastic - point.elastic) / (point.elastic + 0.18 / 1.92);
    return clamp(0.57 * change + (closing - 0.5) * hardness(elastic) * 0.43, -0.48, 0.61);
  }
  function add(u, part, push, hit, down, speed, elastic, mass, open, twist) {
    if (!(speed > 0) || u.fall) return;
    const hard = hardness(elastic);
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
    const shock = {
      age: 0,
      part,
      force,
      hard,
      pace: pace(hard, heft),
      along: cos(push - hit),
      side: sin(push - hit),
      down: clamp(down, -0.63, 1.41),
      twist: clamp(twist, -1, 1),
    };
    shocks.push(shock);
    return shock;
  }
  function energy(s) {
    return s.force * exp(-s.age * s.pace * 9);
  }
  function strike(u, p) {
    const q = p.point;
    // Use the facing at time of contact. Later turning cannot move an
    // initial blow from the left shoulder to the right one.
    const shock = add(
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
    if (shock) contacts.set(shock, q);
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
  // Distance along an arm expressed in seconds of travel through
  // the joints. Start at the joint actually struck, in either direction.
  const times = { shoulder: 0, elbow: 0.024, wrist: 0.053 };
  function measure(point, joint, side, torque) {
    const hard = hardness(point.elastic);
    const wrist = joint === "wrist";
    const travel = joint === "leg" ? 0.049 : joint === "waist" ? 0.026 : 0;
    const start = times[joint];
    const neck = joint === "head" ? 0 : 0.031 + (start || travel);
    const arms = [-1, 1].map((d) => {
      const direct = d === side && start != null;
      const opposite = d === -side && start != null;
      const via = opposite ? 0.043 + start : joint === "head" ? 0.031 : travel || 0.011;
      const delay = (t) => direct ? abs(t - start) : via + t;
      return {
        pitch: delay(times.shoulder),
        bend: delay(times.elbow),
        twist: delay(times.wrist),
        weight: direct ? (wrist ? 1.02 : 1.26) : opposite ? 0.298 : 0.757 - 5.45 * travel,
        direct,
      };
    });
    return {
      point, joint, side, hard, neck, arms,
      pace: pace(hard, sqrt(max(0.62, point.mass))),
      // The same blow near the grip transmits less torque than at the
      // end of a blade. A hammer head has limited room to turn the hand.
      pitch: bound(torque.pitch * 1.73, 0.72),
      roll: bound(torque.roll * 1.68, 0.66),
      turn: bound(torque.turn * 1.59, 0.69),
    };
  }
  // A reflex blink closes on the struck side before the other lid.
  // The hinged jaw and gaze trail the blow. Overlapping blows can hold
  // the eyes shut, but never add up to a jaw wider than its stop.
  const smooth = (t) => {
    const u = clamp(t, 0, 1);
    return u * u * (3 - 2 * u);
  };
  function wince(face, hit, elapsed, force) {
    if (elapsed <= 0) return;
    const head = hit.joint === "head", far = hit.joint === "leg" || hit.joint === "wrist";
    const speed = head ? 0.023 : 0.036;
    const drive = clamp(force * (head ? 1.58 : far ? 0.639 : 1.13), 0, 1.28);
    const side = hit.side || clamp(hit.turn * 1.38 - 0.6 * hit.roll, -0.85, 0.85);
    for (let i = 0; i < 2; i++) {
      const near = side * (i ? 1 : -1);
      const age = elapsed - max(0, -near) * 0.019;
      const close = smooth(age / speed) * (1 - smooth((age - 0.062) / 0.142));
      face.blink[i] = max(face.blink[i], min(1, drive * close * (0.937 + 0.312 * near)));
    }
    const lag = max(0, elapsed - 0.016);
    const open = min(1, drive * smooth(lag / 0.069) * (1 - smooth((lag - 0.074) / 0.197)));
    if (open > face.knock) {
      face.knock = open;
      face.side = side;
      face.gaze = -side * open * cos(lag * 13.15);
    }
  }
  function sample(u, marks = /** @type {WeakMap<object, ReturnType<typeof measure>>|null} */ (null)) {
    if (!u.shocks?.length || u.fall) return null;
    const arms = [joint(), joint()];
    const latest = u.reaction?.hit?.point;
    const facial = !latest || marks?.has(latest);
    let face = /** @type {null|{ blink:number[], knock:number, side:number, gaze:number }} */ (null);
    let nod = 0,
      bank = 0,
      yaw = 0;
    for (const s of u.shocks) {
      const { along, side, down, twist } = s;
      const hit = marks?.get(contacts.get(s));
      const hard = hit?.hard ?? s.hard;
      const t = s.age * (hit?.pace ?? s.pace);
      const fade = clamp((lifetime - s.age) * 8, 0, 1);
      const load = hit ? (1.18 - 0.39 * hard) / (1.18 - 0.39 * s.hard) : 1;
      const f = s.force * fade * fade * (3 - 2 * fade) * load;
      if (hit && facial) {
        face ??= { blink: [0, 0], knock: 0, side: 0, gaze: 0 };
        wince(face, hit, t - hit.neck, f);
      }
      const crown = hit?.joint === "head";
      const neck = wave(t - (hit?.neck ?? 0.035), crown ? 32 : 24, 11.8) * f * (crown ? 1.65 : 1);
      nod += neck * (0.12 * along + 0.065 * down);
      bank += neck * (0.108 * side - 0.057 * (hit?.side ?? s.part));
      yaw += neck * (0.103 * twist - 0.072 * side);
      if (crown) {
        nod += 0.21 * neck * hit.pitch;
        bank += 0.19 * neck * hit.roll;
        yaw += 0.24 * neck * hit.turn;
      }
      for (let i = 0; i < 2; i++) {
        const d = i ? 1 : -1;
        const direct = d === s.part;
        const opposite = s.part === -d;
        const path = hit?.arms[i];
        const local = t - (path?.pitch ?? (opposite ? 0.032 : direct ? 0 : 0.01));
        if (local <= 0 && !path?.direct) continue;
        const drive = f * (path?.weight ?? (direct ? 1 : opposite ? 0.232 : 0.675));
        const a = arms[i];
        const shoulder = drive * wave(local, 34, 14);
        const foreTime = path ? t - path.bend : local - 0.021;
        const handTime = path ? t - path.twist : local - 0.066;
        const elbow = drive * wave(foreTime, 27, 11.5);
        const wrist = drive * wave(handTime, 23, 9.5);
        // A steel rim sends a short second vibration down the forearm.
        const ring = hard * drive * wave(handTime, 93, 22);
        a.pitch += shoulder * (-0.36 * along + 0.071 * down + d * 0.066 * twist);
        a.roll += shoulder * (0.303 * side + d * (0.204 - 0.079 * down));
        a.turn += shoulder * (0.075 * side - 0.131 * twist);
        a.flex += elbow * (0.34 * along + 0.164 * down - 0.188 * abs(side));
        a.forearm += elbow * (0.161 * twist - 0.093 * side);
        a.wrist += (wrist + 0.279 * ring) * (-0.251 * along - 0.162 * down);
        a.tilt += (wrist + 0.314 * ring) * (0.242 * side + 0.154 * twist + d * 0.082);
        if (hit && path?.direct) {
          if (hit.joint === "wrist") {
            a.wrist += (wrist + ring * 0.388) * hit.pitch * 0.478;
            a.tilt += (wrist + ring * 0.357) * hit.roll * 0.527;
            a.forearm += elbow * hit.turn * 0.369;
          } else if (hit.joint === "elbow") {
            a.flex += elbow * hit.pitch * 0.434;
            a.forearm += elbow * hit.turn * 0.295;
          } else {
            a.pitch += shoulder * hit.pitch * 0.326;
            a.roll += shoulder * hit.roll * 0.372;
            a.turn += shoulder * hit.turn * 0.413;
          }
        }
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
    return { arms, face, nod: bound(nod, 0.198), bank: bound(bank, 0.177), yaw: bound(yaw, 0.213) };
  }
  return { strike, collide, step, handWeapon, beat, recoil, measure, sample, lifetime, cap };
})();
if (typeof module !== "undefined") module.exports = FrostLimbs;
