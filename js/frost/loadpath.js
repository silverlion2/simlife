"use strict";
// Load carried by the hips and by detached fittings. All inputs are
// already-resolved contacts. No result here feeds back into damage,
// gameplay displacement or the combat angle / timing of a shield.
const FrostLoadpath = (() => {
  const { sin, cos, sqrt, min, max, hypot, exp, tanh } = Math;
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const soft = (x, limit) => limit * tanh(x / limit);
  // Oriented cross product of a contact lever with an impulse.
  function moment(x, y, z, dx, dy, dz) {
    return { pitch: y * dz - z * dy, turn: z * dx - x * dz, roll: x * dy - y * dx };
  }
  // Unit response with a finite delay and a peak at t = tau. Evaluated
  // against simulation time so a paused pose and a replay do not creep.
  function compression(t, tau) {
    const u = max(0, t / tau);
    return u * exp(1 - u);
  }
  const techniques = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  // The next saber or the opposite end of a pole follows a measured
  // target on this skin. Preserve the existing recoil and panel path
  // for these linked swings until the second hand clears its target.
  const linked = (hit) =>
    (hit.source === "blade" || hit.source === "cross") && techniques.uses(hit.point.arm);
  function support(r, angle, scale = 1, mark = /** @type {ReturnType<typeof FrostLimbs.measure>|null} */ (null)) {
    const h = r?.hit,
      p = mark?.point ?? h?.point;
    const low = mark?.joint === "leg";
    if (
      !h || !p ||
      !p.speed ||
      !Number.isFinite(p.y + h.x + h.z + p.push) ||
      h.lethal ||
      (linked(h) && !low) ||
      h.source === "direct" ||
      !(r.life > 0)
    )
      return null;
    const age = r.span - r.life;
    if (!(age > 0) || !(scale > 0)) return null;
    const mass = sqrt(clamp(p.mass || 1, 0.71, 4.41));
    const hard = clamp((p.elastic || 0) / 0.327);
    const speed = min(p.speed, 3.2);
    const load = soft(
      (speed * (1.151 - 0.136 * hard) * (h.broken ? 1.253 : h.gap ? 1.142 : 1)) / mass,
      1.961,
    );
    const x = sin(p.push - angle),
      z = cos(p.push - angle);
    const y = clamp((p.vertical || 0) * 0.697, -1.28, 1.04);
    // In body space the moment arm starts at the pelvis. A high contact
    // pitches the shoulders, a low one sweeps the base of support first.
    const rx = ((p.x ?? h.x) - h.x) / scale,
      rz = ((p.z ?? h.z) - h.z) / scale;
    const side = clamp(rx * cos(angle) - rz * sin(angle), -0.738, 0.738);
    const ahead = clamp(rx * sin(angle) + rz * cos(angle), -0.829, 0.829);
    const rise = clamp(p.y / scale - 0.947, -0.96, 1.284);
    const torque = moment(side, rise, ahead, x, y, z);
    const pace = (0.77 + 0.23 * mass) * (1.138 - 0.138 * hard);
    const t = age / pace;
    const fade = ease(r.life / min(0.161, r.span * 0.485));
    const drive = load * fade;
    // A check below the belt folds the near knee first. Keep the
    // horizontal movement small under a short haft or a linked blade.
    const chest = drive * compression(t - (low ? 0.038 : 0), 0.052);
    const hips = drive * compression(t - (low ? 0 : 0.022), 0.076);
    const brace = drive * compression(t - (low ? 0.011 : 0.043), 0.094);
    const pitch = soft(torque.pitch * 0.156 * chest, 0.193);
    const roll = soft(torque.roll * 0.154 * chest, 0.198);
    const yaw = soft(torque.turn * 0.318 * chest, 0.296);
    return {
      // The pelvis takes up the translation while the shoulder impulse
      // peaks. Compression then transfers load into a supporting knee.
      x: soft((low ? 0.047 : 0.121) * hips * x + 0.037 * brace * torque.roll, 0.171),
      y: -soft(brace * ((low ? 0.129 : 0.074) + 0.041 * max(0, -y) + 0.021 * max(0, -rise)), 0.148),
      z: soft((low ? 0.046 : 0.134) * hips * z - 0.037 * brace * torque.pitch, 0.184),
      pitch,
      roll,
      yaw,
      brace,
      side: x,
      ahead: z,
      unload: low ? mark.side : 0,
    };
  }
  // The struck face rocks on its surviving upper pin. A transmitted
  // load reaches the opposite side later. A stretched fitting sags
  // progressively and rings at a lower frequency than a fresh one.
  function panel(r, side, fatigue) {
    const h = r?.hit,
      p = h?.point;
    if (!p || !p.speed || !Number.isFinite(p.push) || linked(h) || !(r.span > 0)) return null;
    const age = r.span - r.life;
    const direct = h.local === side;
    const strained = h.wear?.part === side || (h.wear?.split && side !== 0);
    const weight = direct ? 1 : strained ? 0.739 : 0.312;
    const delay = direct ? 0 : strained ? 0.009 : 0.028;
    const elapsed = max(0, age - delay);
    const strain = strained ? (h.wear?.wear || 0) * 0.01 : 0;
    const slack = clamp(fatigue - strain * (1 - ease(elapsed / 0.085)));
    const hard = clamp((p.elastic || 0) / 0.327);
    const f = soft(p.speed, 2.427) * weight * (1 + 0.667 * slack);
    const frequency = (42 + 19 * hard) * (1 - 0.32 * slack);
    const decay = 19.6 - 8.1 * slack;
    const wave = f * sin(frequency * elapsed) * exp(-decay * elapsed) * ease(r.life / 0.069);
    const recoil =
      f * sin(frequency * 1.451 * elapsed) * exp(-decay * 1.079 * elapsed) * ease(r.life / 0.063);
    const cross = sin(p.push - (h.facing ?? p.angle ?? 0));
    const lift = clamp(p.vertical || 0, -1.53, 1.429);
    return {
      slack,
      pitch: soft((0.189 - 0.08 * lift) * wave, 0.359),
      turn: soft((side * 0.091 + 0.139 * cross) * wave, 0.268),
      roll: soft((0.073 * side - 0.107 * cross) * recoil, 0.198),
    };
  }
  // Force at release, applied to the *actual* area centre and moment
  // of inertia of the shell with any embedded shafts still attached.
  // A grazing hit can pull a shoulder loose. The recoil of the strained
  // catch must still launch the panel outwards, clear of the torso.
  function separate(body, unit, hit, mark, scale, out, elastic) {
    const q = hit.point || {};
    const speed = clamp(q.speed ?? hit.force, 0.19, 3.67),
      lift = clamp(q.vertical || 0, -1.64, 1.41);
    const size = clamp(scale, 0.38, 2.29),
      mass = sqrt(size);
    const force = (speed * (0.769 + 0.74 * elastic)) / mass;
    const nx = sin(out),
      nz = cos(out);
    const sx = sin(q.push ?? hit.angle),
      sz = cos(q.push ?? hit.angle);
    const side = hit.part || hit.yaw || 1;
    const score = hit.wear?.broken ? 1.213 : 1;
    const strain = (score * (1.163 + 1.374 * elastic)) / mass;
    const cross = sx * nz - sz * nx;
    const slip = clamp(cross * force * 1.137 + side * (q.thrust ? 0.179 : 0.582), -2.881, 2.881);
    const nxSpeed = 0.98 + 0.76 * strain + 0.997 * force;
    const carryX = clamp(unit.knockX || 0, -10, 10) * 0.164;
    const carryZ = clamp(unit.knockZ || 0, -10, 10) * 0.164;
    const normal = clamp(nxSpeed + carryX * nx + carryZ * nz, 1.486, 5.973);
    const tangent = clamp(slip + carryX * nz - carryZ * nx, -3.942, 3.942);
    // Grip recoil and applied force act at different points. Limit a
    // transferred blow on the far side to the radius of this shoulder,
    // not the distance all the way across the wearer's body.
    const x = (mark?.x ?? body.x) - body.x,
      y = (mark?.y ?? body.y) - body.y,
      z = (mark?.z ?? body.z) - body.z;
    const k = min(1, min(body.radius, 0.279 * size) / max(0.001, hypot(x, y, z)));
    const strike = moment(x * k, y * k, z * k, force * sx, force * lift, force * sz);
    const tab = moment(
      side * 0.044 * size * nz,
      0.118 * size,
      -side * 0.044 * size * nx,
      -nx * strain,
      0.493 * strain,
      -nz * strain,
    );
    const gain = body.invI;
    const wx = (strike.pitch + tab.pitch) * gain - 0.558 * nz;
    const wy = (strike.turn + tab.turn) * gain - 0.793 * side;
    const wz = (strike.roll + tab.roll) * gain + 0.558 * nx;
    const limit = 18.84 / mass;
    const spin = 1 / hypot(1, hypot(wx, wy, wz) / limit);
    return {
      vx: nx * normal + nz * tangent,
      vy: clamp(1.432 + 0.486 * strain + force * (0.49 + 0.736 * lift), 0.42, 4.229),
      vz: nz * normal - nx * tangent,
      wx: wx * spin,
      wy: wy * spin,
      wz: wz * spin,
    };
  }
  return { moment, support, panel, separate };
})();
if (typeof module !== "undefined") module.exports = FrostLoadpath;
