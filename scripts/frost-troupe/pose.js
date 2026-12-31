"use strict";
// Right-handed stage. The ground is XZ, +X is the way down the road and
// +Z is the near side. Distances are in the theatre's 1,200 × 480 plane.
const { PI, sin, cos, max, min, sqrt, hypot } = Math;
const tau = 2 * PI;
const clamp = (u) => min(1, max(0, u));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
function curve(t, keys) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) {
    const end = keys[i],
      begin = keys[i - 1];
    if (t <= end[0]) {
      const f = ease((t - begin[0]) / (end[0] - begin[0]));
      return end.slice(1).map((v, j) => begin[j + 1] + (v - begin[j + 1]) * f);
    }
  }
  return keys.at(-1).slice(1);
}
const timeline = {
  run: 24,
  idle: 6,
  // Preserve the last loaded missile and all three impact heights,
  // including the previous row used for edge velocity and steel foley.
  attack: [
    -0.38, -0.336, -0.292, -0.2565, -0.221, -0.191, -0.161, -0.1425, -0.124, -0.107,
    -0.09, -0.077, -0.064, -0.0515, -0.039, -0.029, -0.019, 0, 0.033, 0.068,
    0.0945, 0.121, 0.1585, 0.196, 0.2355, 0.275, 0.3225, 0.37, 0.3975, 0.425,
  ],
  // Resample the actual joints, boot pressure and cloth at the extra
  // beats. Keep every contact exposure, including the old counter stop.
  recoil: [0, 0.0175, 0.035, 0.057, 0.079, 0.111, 0.143, 0.1745, 0.206, 0.229, 0.252],
  // The body is upright at the end of a glancing blow. Let the
  // weapon hand drop the remaining distance to its resting guard.
  settle: [0.242],
  brace: [0, 0.021, 0.042, 0.071, 0.1, 0.1335, 0.167, 0.2, 0.233],
  fall: [
    0, 0.039, 0.077, 0.116, 0.156, 0.197, 0.237, 0.288, 0.339, 0.39, 0.438,
    0.487, 0.535, 0.584, 0.634, 0.683, 0.73, 0.778, 0.825, 0.875, 0.925, 0.975,
  ],
};
// Keep the upright fall for inspection. In combat the last recoil is
// already leaning back. Carry that grip into the first knee contact.
timeline.kneel = timeline.fall.slice(1, timeline.fall.indexOf(0.237));
function step(t) {
  const u = t - Math.floor(t);
  // heel, full foot, toe-off and the folded leg under the pelvis
  const [x, y, pitch] = curve(u, [
    [0, 19, 0, 0.13],
    [0.075, 14, 0, 0],
    [0.29, -13, 0, 0],
    [0.405, -25, 4, -0.35],
    [0.55, -32, 17, -0.9],
    [0.69, -20, 23, -0.98],
    [0.81, 4, 16, -0.56],
    [0.926, 19, 5, 0.1],
    [1, 19, 0, 0.13],
  ]);
  return { x, y, pitch };
}
// Offset the rising boot, then roll the planted boot around its actual
// sole. Hold the contact exposures (including the low cut) unchanged.
// The same step is shorter for an iron sentinel or a rooted watchman.
const push = [
  // time, front x, clearance, roll, rear x, clearance, roll
  [-0.292, 0, 0, 0, 0, 0, 0],
  [-0.221, -1.7, 3.419, -0.119, 0, 0, 0],
  [-0.161, -4.37, 8.225, -0.208, 1.52, 0, -0.194],
  [-0.124, 0.26, 13.69, -0.115, 2.874, 0, -0.373],
  [-0.09, 5.86, 11.43, 0.135, -3.92, 0, -0.503],
  [-0.064, 6.41, 6.72, 0.224, -4.724, 0, -0.381],
  [-0.039, 3.38, 1.93, 0.176, 0.831, 0, -0.102],
  [-0.019, 0.621, 0, 0.061, 0.32, 0, -0.027],
  [0, 0, 0, 0, 0, 0, 0],
  [0.068, 0, 0, 0, 0, 0, 0],
  [0.121, -1.29, 0, 0.166, -3.67, 6.86, 0.087],
  [0.196, 4.007, 0, 0.224, -7.34, 7.64, -0.018],
  // Catch the weight on the rear foot before the front heel comes up.
  [0.2355, 3.0665, 1.1155, 0.064, 1.031, 0, -0.126],
  [0.275, 2.126, 2.231, -0.096, 1.031, 0, -0.126],
  [0.37, 0, 0, 0, 0, 0, 0],
];
const sides = [-1, 1];
// Distances relative to the last mark, measured on the ground in rig
// units. The leading heel lands after the rear sole has decelerated.
// The first flight of a new charge leaves the other boot supporting it.
timeline.arrive = [-30.5, -25.5, -20.5, -15.5, -10.5, -5.5, -1.75];
timeline.depart = [2.5, 7, 11.5, 16, 20];
timeline.retreat = [1, 9, 17, 26, 34, 44, 53, 65, 76, 86, 96, 104, 114, 122, 130];
timeline.yield = timeline.retreat.slice(0, 3);
timeline.parry = timeline.retreat.slice(0, 3);
const transition = (mode) =>
  mode === "arrive" || mode === "depart" || mode === "retreat" || mode === "yield" || mode === "parry";
function pickup(q, active, rested) {
  if (!q.running) return rested;
  if (!q.rest) return active;
  return active.map((n, i) => n + q.rest * (rested[i] - n));
}
function crossing(id, mode, k) {
  const d = timeline[mode][k];
  if (mode === "retreat" || mode === "yield" || mode === "parry") {
    const q = pose(id, "idle", 2);
    q.mode = mode;
    q.k = k;
    // The first backward step catches a blow. The second one is
    // shorter, so the weapon can settle back on guard before the stop.
    const lift = sin(PI * d / 131);
    const swing = sin(4 * PI * d / 131);
    q.seat[1] -= (4.25 - 1.76 * swing) * lift;
    q.twist += 0.152 * lift * swing;
    q.pitch -= (0.164 + 0.089 * swing) * lift;
    q.wind += 0.32 * lift;
    q.time += 3.6 * lift;
    q.breath = 0.75 * swing;
    // Distances are signed along the road. A stance leg travels the
    // exact opposite distance relative to the pelvis. During its free
    // swing the heel lifts first and passes behind the loaded knee.
    for (let j = 0; j < 2; j++) {
      const foot = q.feet[j];
      const flights = j ? [[27, 68, -85], [104, 131, -151.02]] : [[0, 27, -48], [68, 104, -119.02]];
      const [a, b, end] = flights[+(d >= flights[1][0])];
      const f = clamp((d - a) / (b - a));
      const arc = sin(PI * f);
      const begin = a === flights[0][0] ? foot.x : flights[0][2];
      foot.x = d + begin + (end - begin) * ease(f);
      foot.pitch = -0.56 * arc * arc;
      foot.clearance = 12.56 * arc;
    }
    // A broken guard and a held guard begin in different grips. Transfer
    // the weight into the same backward gait as the uninjured companions.
    if (mode !== "retreat") {
      const caught = pose(id, mode === "parry" ? "brace" : "recoil", 3);
      const hold = 1 - clamp((d - 0.6) / 22.7);
      for (const key of ["pitch", "twist", "wind", "time", "breath", "hurt"])
        q[key] += (caught[key] - q[key]) * hold;
      q.seat = q.seat.map((n, i) => n + (caught.seat[i] - n) * hold);
      q.brace = mode === "parry";
      q.catch = hold;
    }
    return q;
  }
  const arriving = mode === "arrive";
  const active = pose(id, "run", arriving ? 14 : 6);
  const resting = pose(id, "idle", 2);
  const rest = arriving ? ease(1 + d / 33.9) : 1 - ease(d / 22.52);
  const q = { ...active, k, mode, rest };
  for (const key of ["pitch", "twist", "wind", "time", "breath", "flex", "all"])
    q[key] += (resting[key] - q[key]) * rest;
  q.seat = pickup(q, active.seat, resting.seat);
  const foot = arriving ? 1 : 0;
  q.feet[foot] = { ...resting.feet[foot], x: resting.feet[foot].x - d };
  const free = 1 - foot;
  const moving = active.feet[free], quiet = resting.feet[free];
  const u = arriving ? clamp((d + 33.9) / 29.9) : clamp(d / 22.52);
  const w = arriving ? ease(u) : 1 - ease(u);
  q.feet[free] = {
    x: moving.x + (quiet.x - moving.x) * w + (arriving ? -w * d : -10 * sin(PI * u)),
    pitch: moving.pitch * (1 - w),
    clearance: (arriving ? 9.7 : 11.9) * (1 - w) + 8.1 * sin(PI * u),
    z: moving.z + (quiet.z - moving.z) * w,
    y: 0,
  };
  return q;
}
function pose(id, mode, k) {
  if (transition(mode)) return crossing(id, mode, k);
  if (mode === "kneel") {
    const q = pose(id, "fall", timeline.fall.indexOf(timeline.kneel[k]));
    const from = pose(id, "recoil", timeline.recoil.indexOf(0.057));
    const held = 1 - ease(q.death / 0.237);
    q.mode = mode;
    q.k = k;
    q.from = from;
    // Let the head and cape settle independently of the wrist.
    q.hurt = from.hurt * held;
    q.wind += (from.wind - q.wind) * held;
    q.time += (from.time - q.time) * held;
    return q;
  }
  const running = mode === "run",
    idle = mode === "idle",
    strike = mode === "attack",
    melee = id === 0 || id === 3 || id >= 6,
    heavy = id === 7 || id === 8 || id === 10 || id === 11,
    u = running ? k / timeline.run : idle ? k / (timeline.idle - 1) : 0,
    t = strike ? timeline.attack[k] : -0.39,
    impact = mode === "recoil" || mode === "brace",
    fall = mode === "fall",
    lag = impact || mode === "settle" ? timeline[mode][k] : 0;
  const all = running ? sin(tau * u) : 0;
  const breath = idle ? -cos(PI * u) : running ? -cos(2 * tau * (u - 0.125)) : 0;
  const flex = running ? sin(tau * (u + 0.25)) : 0;
  const brace = mode === "brace";
  const [pull, drive, follow] = curve(t, [
    [-0.39, 0, 0, 0],
    [-0.216, 1, 0, 0],
    [-0.119, 1, 0, 0],
    [-0.013, 0, 0.96, 0],
    [0.021, 0, 1, 0.065],
    [0.12, 0, 0.71, 1],
    [0.26, 0, 0.11, 0.5],
    [0.425, 0, 0, 0],
  ]);
  const hurt = impact ? sin(PI * (0.125 + 0.875 * clamp(lag / 0.242))) * (brace ? 0.38 : 1) : 0;
  const death = fall ? timeline.fall[k] : 0;
  const a = melee ? 1 : 0.46;
  const sink = running ? 1.83 : idle ? 0.32 : 0;
  const pushOff = melee && strike && t > -0.292 && t < 0.37 && (t < 0 || t > 0.068) ? curve(t, push) : null;
  const feet = sides.map((i) => {
    const b = running ? step(u + (i > 0 ? 0.5 : 0)) : { x: -i * (16 + i * 1.02) - 3, y: 0, pitch: 0 };
    // Roll around the toe on the way out and the loaded heel on the
    // way back. World translation and airtime are sampled in Scenic.
    b.x += a * (i < 0 ? 9 * drive + 3 * follow : 1.04 * drive) - i * 4 * hurt;
    if (i > 0) {
      b.pitch -= 0.21 * a * drive;
      b.y += a * drive * 2.7;
    }
    if (pushOff) {
      const j = i < 0 ? 0 : 3;
      const reach = id === 8 ? 0.621 : heavy ? 0.816 : 1;
      b.x += pushOff[j] * reach;
      b.clearance = pushOff[j + 1] * reach;
      b.pitch += pushOff[j + 2] * reach;
    }
    return { ...b, z: i * (7.3 + (running ? -1 : 0)) };
  });
  return {
    id,
    mode,
    k,
    melee,
    heavy,
    running,
    strike,
    brace,
    fall,
    t,
    breath,
    flex,
    all,
    drive,
    pull,
    follow,
    hurt,
    death,
    feet,
    seat: [
      a * (8.2 * drive - 6.5 * pull + 1.4 * follow) - 0.7 * all - 4.7 * hurt,
      68.19 +
        breath * sink -
        (running ? 2.7 : 0) -
        a * (6.1 * drive + 2.2 * pull + 4.2 * follow) -
        2.6 * hurt,
      0,
    ],
    pitch:
      (running ? 0.26 : 0.133) +
      (heavy ? 0.081 : 0) +
      a * (0.153 * drive - 0.142 * pull + 0.066 * follow) -
      0.266 * hurt,
    twist:
      (id === 1 || id === 4 || id === 5
        ? 0.214 + 0.579 * drive + 0.342 * follow + 0.437 * pull
        : (id === 3 ? 0.26 : 0.38) + 0.38 * pull - 0.83 * drive - 0.33 * follow) +
      0.18 * flex +
      0.122 * hurt,
    wind:
      (running ? 0.98 : 0.31) + 0.064 * breath + 0.24 * pull + 0.466 * drive + 0.26 * follow + 0.24 * hurt,
    time: running ? u * tau : idle ? u * PI : t * 6.3 + lag * 7.5 + death * 4.8,
  };
}
const add = (a, b, s = 1) => a.map((x, i) => x + s * b[i]);
const sub = (a, b) => add(a, b, -1);
const unit = (v) => v.map((x) => x / (hypot(...v) || 1));
const along = (v, s) => v.map((x) => x * s);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function joint(a, b, pole, upper, lower) {
  const v = sub(b, a),
    d = hypot(...v),
    dir = unit(v),
    p = unit(add(pole, dir, -dot(dir, pole)));
  const x = (d * d + upper * upper - lower * lower) / (2 * max(d, 1e-6));
  const r = sqrt(max(0.01, upper * upper - x * x));
  return add(add(a, dir, min(d, x)), p, r);
}
const project = ([x, y, z]) => [x, y * cos(0.064) - z * sin(0.064)];
module.exports = {
  sides,
  clamp,
  ease,
  curve,
  pose,
  add,
  sub,
  unit,
  dot,
  cross,
  along,
  joint,
  project,
  timeline,
  transition,
  pickup,
};
