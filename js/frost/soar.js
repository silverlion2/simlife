"use strict";
// Free flight controls the scout while the rider waits below. The sky
// models and map use the same coordinates. Preserve pair order within
// each biome because the twelve ids are saved in the kite log.
const FrostSoar = (() => {
  /** @typedef {{x:number,z:number,y?:number}} Destination */
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { sin, cos, atan2, hypot, abs, sign, min, max, sqrt, exp, ceil, PI } = Math;
  const { x: westEast, z: northSouth } = R.bounds;
  const spots = Object.freeze(
    [
      [-21, 19, 14],
      [-73, 14, 0],
      [58, 17, -22],
      [83, 25, -57],
      [-45, 27, -70],
      [8, 18, -82],
      [91, 22, 34],
      [66, 13, 84],
      [0, 15, 31],
      [0, 21, 90],
      [-69, 26, 49],
      [-45, 14, 72],
    ].map(([x, y, z], id) => Object.freeze({ x, y, z, id, zone: R.biome(x, z) })),
  );

  const low = 12.25,
    high = 32,
    glide = 10.4,
    fast = 17.1;
  const clamp = (v, a, b) => min(b, max(a, v));
  const control = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
  const wrap = (a) => atan2(sin(a), cos(a));
  const ease = (a, b, rate, dt) => a + (b - a) * (1 - exp(-rate * dt));
  const approach = (v, target, amount) => v + clamp(target - v, -amount, amount);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
  const light = R.sites.find((p) => p.kind === "cape");
  // The forest lies below the basic glide floor. Let the stream of air
  // rise over the high lantern and settle on the other side of the cape.
  function floorAt(x, z) {
    if (!light) return low;
    const t = clamp((24 - hypot(x - light.x, z - light.z)) / 19, 0, 1);
    return low + 4.25 * t * t * (3 - 2 * t);
  }
  function create(p) {
    if (!finite(p)) return null;
    const x = clamp(p.x, -westEast, westEast),
      z = clamp(p.z, -northSouth, northSouth);
    const y = max(15, floorAt(x, z));
    const speed = min(3.8, sqrt(28 * min(westEast - abs(x), northSouth - abs(z))));
    return {
      x,
      y,
      z,
      angle: Number.isFinite(p.angle) ? wrap(p.angle) : PI,
      age: 0,
      speed,
      climb: 0,
      bank: 0,
      dive: 0,
      boost: 0,
      goal: /** @type {Destination|null} */ (null),
      hover: false,
      level: 15,
      vy: 0,
      spin: 0,
      surge: 0,
      edgeX: 0,
      edgeZ: 0,
      arc: 0,
      lastX: x,
      lastY: y,
      lastZ: z,
    };
  }
  function go(a, p) {
    if (!a || !finite(p) || abs(p.x) > westEast || abs(p.z) > northSouth) return false;
    const { x, z } = p;
    a.goal = Number.isFinite(p.y) ? { x, z, y: clamp(p.y, floorAt(x, z), high) } : { x, z };
    a.hover = false;
    a.arc = a.edgeX = a.edgeZ = a.surge = 0;
    return true;
  }
  function hold(a) {
    if (!a) return false;
    a.goal = null;
    a.hover = true;
    a.arc = a.edgeX = a.edgeZ = a.surge = 0;
    return true;
  }
  // Banking at the rim starts about one turn radius before the edge.
  // Commit to the nearer tangent until the nose clears both sides of
  // a corner. This avoids spinning back and forth on a head-on approach.
  function guide(a, turn) {
    const x = sin(a.angle),
      z = cos(a.angle);
    const lead = 3 + 1.04 * a.speed;
    if (a.edgeX && (x * a.edgeX < -0.35 || westEast - a.x * a.edgeX > 29)) a.edgeX = 0;
    if (a.edgeZ && (z * a.edgeZ < -0.35 || northSouth - a.z * a.edgeZ > 29)) a.edgeZ = 0;
    if (!a.edgeX && x * sign(a.x) > -0.05 && westEast - abs(a.x) < max(1, lead * abs(x))) a.edgeX = sign(a.x);
    if (!a.edgeZ && z * sign(a.z) > -0.05 && northSouth - abs(a.z) < max(1, lead * abs(z)))
      a.edgeZ = sign(a.z);
    if (!a.edgeX && !a.edgeZ) {
      a.arc = 0;
      return turn;
    }
    const away = wrap(atan2(-a.edgeX, -a.edgeZ) - a.angle);
    if (!a.arc) {
      // When either way is equally good, favour the player's bank,
      // then the direction which gives the most room over the coast.
      const centre = wrap(atan2(-a.x, -a.z) - a.angle);
      const bias = turn || (abs(a.spin) > 0.035 ? a.spin : centre);
      a.arc = abs(away) > 2.67 ? sign(bias) || 1 : sign(away) || 1;
    }
    return a.arc;
  }
  function altitude(a, lift, dt) {
    const dest = a.goal?.y;
    const delta = dest === undefined ? 0 : dest - a.level;
    const up = 7.1,
      down = 8.8;
    let target = dest === undefined ? lift * (lift > 0 ? up : down) : clamp(delta * 3.24, -down, up);
    const margin = target > 0 ? high - a.level : a.level - low;
    const limit = sqrt(38 * margin);
    target = clamp(target, -limit, limit);
    a.vy = ease(a.vy, target, 10, dt);
    a.level = clamp(a.level + a.vy * dt, low, high);
    if ((a.level === low && a.vy < 0) || (a.level === high && a.vy > 0)) a.vy = 0;
    if (dest !== undefined && abs(dest - a.level) < min(0.025, 7 * dt) && abs(a.vy) < 0.27) {
      a.level = dest;
      a.vy = 0;
    }
    const before = a.y;
    a.y = max(a.level, floorAt(a.x, a.z));
    const vy = (a.y - before) / dt;
    a.climb = ease(a.climb, clamp(vy / (vy > 0 ? up : down), -1, 1), 11, dt);
    a.dive = ease(a.dive, max(0, -a.climb), 9, dt);
  }
  function stroke(a, turn, drive, lift, dt) {
    const q = a.goal,
      dx = q ? q.x - a.x : 0,
      dz = q ? q.z - a.z : 0;
    const distance = hypot(dx, dz);
    const tolerance = min(0.015, 3 * dt);
    const yaw = 2.31 - 0.87 * min(1, a.speed / fast);
    let steering = 0;
    if (q) {
      if (distance > tolerance) {
        let error = wrap(atan2(dx, dz) - a.angle);
        if (abs(error) > 3.04 && abs(a.spin) > 0.03) error = sign(a.spin) * abs(error);
        steering = clamp(error * 4.68, -yaw, yaw);
      }
    } else if (!a.hover) {
      // +Z is forward. A right turn from the gate goes from PI to PI/2.
      steering = yaw * guide(a, -turn);
    } else steering = -yaw * turn;
    a.spin = ease(a.spin, steering, q ? 11.6 : 8.65, dt);
    a.angle = wrap(a.angle + a.spin * dt);
    const lean = clamp(-a.spin / yaw, -1, 1) * (0.21 + 0.79 * min(1, a.speed / 7));
    a.bank = ease(a.bank, lean, 11.5, dt);
    const x = sin(a.angle),
      z = cos(a.angle);
    const alignment = q && distance > 0 ? clamp((x * dx + z * dz) / distance, 0, 1) : 0;
    let wanted = 0;
    if (q) {
      // Brake on approach and flare over the pin. Climbing in place
      // remains possible after reaching its horizontal coordinates.
      wanted = min(14.25, sqrt(21.8 * distance), 3.8 * distance) * alignment * alignment;
    } else if (!a.hover) {
      // Carry some speed out of a dive. Pulling up gradually spends it,
      // while braking opens the wings and bleeds it off quickly.
      a.surge = max(a.dive, a.surge * exp(-(drive < 0 ? 5 : 1.1) * dt));
      const cruise =
        glide + max(0, drive) * (fast - glide) + 2.66 * a.dive + 1.44 * a.surge - 1.96 * max(0, a.climb);
      wanted = cruise * (1 + min(0, drive)) * (1 - 0.115 * abs(a.bank));
    }
    // The bird can launch on the very edge looking out to sea. Brake
    // smoothly there while it turns, even under sustained boost.
    // A tangent to the rim has no outward motion. Disregard roundoff
    // at multiples of PI / 2 when following a pin on that same rim.
    const lead = a.angle + a.spin * min(0.45, a.speed / 31);
    const vx = max(sign(a.x) * x, sign(a.x) * sin(lead)),
      vz = max(sign(a.z) * z, sign(a.z) * cos(lead));
    const dxMax = vx > 1e-6 ? (westEast - abs(a.x)) / vx : Infinity;
    const dzMax = vz > 1e-6 ? (northSouth - abs(a.z)) / vz : Infinity;
    const limit = min(dxMax, dzMax);
    wanted = min(wanted, sqrt(26 * limit));
    a.speed = approach(a.speed, wanted, (wanted > a.speed ? 8.45 : 13.7) * dt);
    if (!q && drive <= -0.98 && a.speed < 0.065) {
      a.speed = 0;
      if (!a.hover) hold(a);
    }
    const room = min(
      abs(x) > 1e-6 ? (westEast - sign(x) * a.x) / abs(x) : Infinity,
      abs(z) > 1e-6 ? (northSouth - sign(z) * a.z) / abs(z) : Infinity,
    );
    a.speed = min(a.speed, sqrt(32 * room));
    let move = a.speed * dt;
    if (q && a.speed < 0.52 && (distance <= tolerance || (move >= distance && alignment > 0.99))) {
      a.x = q.x;
      a.z = q.z;
      a.speed = 0;
    } else {
      move = min(move, room);
      a.x = clamp(a.x + x * move, -westEast, westEast);
      a.z = clamp(a.z + z * move, -northSouth, northSouth);
    }
    altitude(a, lift, dt);
    a.boost = ease(a.boost, clamp((a.speed - glide) / (fast - glide), 0, 1), 7, dt);
    if (q && a.x === q.x && a.z === q.z && (q.y === undefined || a.level === q.y)) hold(a);
  }
  function fly(a, input, dt) {
    if (!a || !Number.isFinite(dt) || dt <= 0) return false;
    const turn = control(input?.turn),
      drive = control(input?.drive),
      lift = control(input?.lift);
    if (turn || drive || lift) {
      a.goal = null;
      if (drive > -0.98) a.hover = false;
    }
    a.lastX = a.x;
    a.lastY = a.y;
    a.lastZ = a.z;
    const span = min(0.25, dt),
      n = ceil(span / 0.0167);
    a.age += span;
    for (let i = 0; i < n; i++) stroke(a, turn, drive, lift, span / n);
    return true;
  }
  // In scaled coordinates the silk and its lower ribbons form a sphere.
  // Test the full traversed segment, including glancing wingtip catches.
  function touch(a, p) {
    if (!finite(a) || !Number.isFinite(a.y) || !finite(p) || !Number.isFinite(p.y)) return false;
    const radius = 3.48,
      height = radius / 3.08;
    const x = p.x - a.x,
      y = (p.y - 0.48 - a.y) * height,
      z = p.z - a.z;
    const u = (a.lastX ?? a.x) - a.x,
      v = ((a.lastY ?? a.y) - a.y) * height,
      w = (a.lastZ ?? a.z) - a.z;
    const size = u * u + v * v + w * w;
    const t = size ? clamp((x * u + y * v + z * w) / size, 0, 1) : 0;
    return (x - t * u) ** 2 + (y - t * v) ** 2 + (z - t * w) ** 2 <= radius ** 2;
  }
  return { spots, create, go, hold, fly, touch };
})();
if (typeof module !== "undefined") module.exports = FrostSoar;
