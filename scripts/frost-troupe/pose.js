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
  run: 12,
  idle: 6,
  attack: [
    -0.38, -0.292, -0.221, -0.161, -0.124, -0.09, -0.064, -0.039, -0.019, 0, 0.033, 0.068, 0.121, 0.196,
    0.275, 0.37, 0.425,
  ],
  recoil: [0, 0.035, 0.079, 0.143, 0.206, 0.252],
  brace: [0, 0.042, 0.1, 0.167, 0.233],
  fall: [0, 0.116, 0.237, 0.39, 0.535, 0.683, 0.825, 0.975],
};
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
const sides = [-1, 1];
function pose(id, mode, k) {
  const running = mode === "run",
    idle = mode === "idle",
    strike = mode === "attack",
    melee = id === 0 || id === 3 || id >= 6,
    heavy = id === 7 || id === 8 || id === 10 || id === 11,
    u = running ? k / timeline.run : idle ? k / (timeline.idle - 1) : 0,
    t = strike ? timeline.attack[k] : -0.39,
    impact = mode === "recoil" || mode === "brace",
    fall = mode === "fall",
    lag = impact ? timeline[mode][k] : 0;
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
  const feet = sides.map((i) => {
    const b = running ? step(u + (i > 0 ? 0.5 : 0)) : { x: -i * (16 + i * 1.02) - 3, y: 0, pitch: 0 };
    // The forward heel plants before the blade hits. The rear toe drags
    // on recovery so there is always one clearly supported boot.
    b.x += a * (i < 0 ? 9 * drive + 3 * follow : 1.04 * drive) - i * 4 * hurt;
    if (i > 0) {
      b.pitch -= 0.21 * a * drive;
      b.y += a * drive * 2.7;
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
};
