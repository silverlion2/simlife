"use strict";
// The arbalest's pivot, serving and bolt all occupy one frame. Every
// distance here is in metres, every clock is in simulation seconds.
const FrostWindlass = (() => {
  const { abs, sin, cos, sqrt, hypot, min, max, atan, atan2, exp, PI } = Math;
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const heads = [
    {
      name: "引潮矢",
      color: "#f4ce85",
      speed: 28,
      weight: 1,
      leader: 1.5,
      hits: 1,
      r: 0.076,
      shells: 0,
      loot: [0, 0, 0, 0],
      note: "跟随移动中的目标。对首领多造成五成伤害。",
    },
    {
      name: "破列钉",
      color: "#fca16b",
      speed: 38,
      weight: 1.04,
      leader: 1.08,
      hits: 3,
      r: 0.085,
      shells: 1,
      loot: [0, 4, 0, 0],
      note: "出弩后直射，最多穿三只。每次贯穿失去两成威力，适合纵列。",
    },
    {
      name: "双锚索",
      color: "#74e3da",
      speed: 22,
      weight: 0.86,
      leader: 1,
      hits: 1,
      r: 0.107,
      shells: 2,
      loot: [4, 0, 0, 2],
      note: "双锚入地后牵制目标，首领更快挣脱。",
    },
  ];
  const initial = () => ({ forged: 0, load: [0, 0, 0] });
  const validIndex = (id) => Number.isInteger(id) && id >= 0 && id < heads.length;
  const ready = (rack, id) => validIndex(id) && (!id || !!(rack.forged & (1 << (id - 1))));
  function valid(o) {
    const r = o?.rack;
    return (
      !!r &&
      Object.keys(r).length === 2 &&
      Number.isInteger(r.forged) &&
      r.forged >= 0 &&
      r.forged <= 3 &&
      (!r.forged || o.wins[0] > 0) &&
      Array.isArray(r.load) &&
      r.load.length === 3 &&
      r.load.every((id) => ready(r, id))
    );
  }
  function offer(s, gate, id) {
    if (!validIndex(id) || !Number.isInteger(gate) || gate < 0 || gate >= 3) return null;
    const o = s.bastion,
      stock = heads[id],
      owned = ready(o.rack, id);
    const unlocked =
      o.wins[0] > 0 && o.shells >= stock.shells && stock.loot.every((n, k) => s.company.loot[k] >= n);
    const equipped = o.kinds[gate] === 0 && o.rack.load[gate] === id;
    return { stock, gate, id, owned, equipped, can: o.kinds[gate] === 0 && !equipped && (owned || unlocked) };
  }
  function fit(g, gate, id, buy = false) {
    const q = offer(g.s, gate, id);
    if (!g.town || !q?.can || buy !== !q.owned) return false;
    const o = g.s.bastion;
    if (!q.owned) {
      o.shells -= q.stock.shells;
      q.stock.loot.forEach((n, k) => (g.s.company.loot[k] -= n));
      o.rack.forged |= 1 << (id - 1);
    }
    o.rack.load[gate] = id;
    return true;
  }
  const axle = 1.879,
    rail = 0.137,
    tail = -0.873,
    point = 1.528,
    length = point - tail,
    gravity = 9.81;
  // Each torsion spring carries a rigid laminated arm. The hook slides
  // along the rail, constrained by the two equal halves of the cable.
  const pivot = { x: 0.442, z: 0.684 },
    hook = { x: 1.497, z: -0.068 };
  const sideLength = hypot(hook.x, hook.z - tail);
  function arm(t) {
    const dx = hook.x - pivot.x,
      dz = hook.z - pivot.z;
    const x = pivot.x + dx * cos(t) - dz * sin(t),
      z = pivot.z + dx * sin(t) + dz * cos(t);
    return { x, z, nock: z - sqrt(max(0, sideLength ** 2 - x * x)) };
  }
  const loose = 0.36;
  const stroke = arm(loose).nock - tail;
  const castTime = (speed) => (PI * 0.5 * stroke) / speed;
  // A relaxed spring reaches peak speed at zero extension. The same
  // displacement drives the arm pins and projectile until release.
  const cast = (age, speed) => stroke * (1 - cos(clamp(age / castTime(speed)) * PI * 0.5));
  const angles = Array.from({ length: 97 }, (_, i) => arm((loose * i) / 96).nock);
  function swing(nock) {
    let i = 0,
      j = angles.length - 1;
    while (j - i > 1) {
      const k = (i + j) >> 1;
      if (angles[k] < nock) i = k;
      else j = k;
    }
    return (loose * (i + clamp((nock - angles[i]) / (angles[j] - angles[i])))) / 96;
  }
  // The working stroke follows the travelling butt. The drum takes
  // back the cord before the next quarrel drops into the guide.
  function mechanism(reload, age, speed) {
    const wind = ease((reload - 0.135) / 0.493);
    const spent = age - castTime(speed);
    const drive =
      spent < 0
        ? swing(tail + cast(age, speed))
        : (loose + 0.019 * exp(-26 * spent) * sin(98 * spent)) * (1 - wind);
    const t = clamp(drive, 0, loose + 0.007);
    const joint = arm(t);
    const feed = ease((reload - 0.627) / 0.246);
    const recoil = sin(PI * clamp(spent / 0.199)) * exp(-7.6 * max(0, spent));
    return {
      ...joint,
      angle: t,
      feed,
      wind,
      recoil,
      shaft: reload >= 0.627,
      drum: (joint.nock - tail) / 0.172,
      catch: ease((reload - 0.561) / 0.096),
    };
  }
  // Solve the elevation from the trunnion. Raising the bed also
  // moves the muzzle. A single pitch then fixes both the rendered stock
  // and the projectile's initial tangent. Speed is level in free flight.
  function muzzle(x, z, angle, pitch) {
    const reach = point * cos(pitch) + rail * sin(pitch);
    return {
      x: x + sin(angle) * reach,
      z: z + cos(angle) * reach,
      y: axle + rail * cos(pitch) - point * sin(pitch),
      reach,
    };
  }
  function when(distance, speed, pitch) {
    const run = stroke * cos(pitch),
      release = castTime(speed / cos(pitch));
    return distance < run
      ? ((release * 2) / PI) * Math.acos(1 - clamp(distance / run))
      : release + (distance - run) / speed;
  }
  function aim(sx, sz, goal, load, vx = 0, vz = 0) {
    const head = heads[load],
      speed = head.speed;
    let t = 0,
      tx = goal.x,
      tz = goal.z,
      pitch = 0;
    for (let i = 0; i < 10; i++) {
      tx = goal.x + vx * t;
      tz = goal.z + vz * t;
      const d = max(2.482, hypot(tx - sx, tz - sz));
      const reach = point * cos(pitch) + rail * sin(pitch);
      t = when(d - reach, speed, pitch);
      const fall = max(0, t - castTime(speed / cos(pitch)));
      pitch = clamp(
        atan((axle - goal.y + rail / cos(pitch) - gravity * fall * fall * 0.5) / d),
        -0.273,
        0.592,
      );
    }
    const angle = atan2(tx - sx, tz - sz);
    const start = muzzle(sx, sz, angle, pitch);
    const ax = sin(angle) * speed,
      az = cos(angle) * speed,
      ay = -Math.tan(pitch) * speed;
    const release = castTime(speed / cos(pitch));
    const run = (stroke * cos(pitch)) / speed;
    const land = release + (ay + sqrt(ay * ay + 2 * gravity * (start.y + ay * run - 0.062))) / gravity;
    return {
      sx,
      sz,
      tx,
      tz,
      end: goal.y,
      load,
      speed,
      pitch,
      angle,
      start,
      ax,
      ay,
      az,
      release,
      run,
      duration: t,
      land,
    };
  }
  function at(q, t) {
    const free = max(0, t - q.release);
    const along = t < q.release ? q.run * (1 - cos((PI * 0.5 * t) / q.release)) : q.run + free;
    return {
      x: q.start.x + q.ax * along,
      z: q.start.z + q.az * along,
      y: q.start.y + q.ay * along - gravity * free * free * 0.5,
    };
  }
  const data = () => ({
    shots: 0,
    strikes: 0,
    through: 0,
    ties: 0,
    parted: 0,
    multi: 0,
    held: 0,
    denied: 0,
    damage: 0,
  });
  return {
    heads,
    validIndex,
    initial,
    ready,
    valid,
    offer,
    fit,
    data,
    axle,
    rail,
    tail,
    point,
    length,
    pivot,
    hook,
    sideLength,
    stroke,
    when,
    castTime,
    cast,
    loose,
    arm,
    mechanism,
    aim,
    muzzle,
    at,
    gravity,
  };
})();
if (typeof module !== "undefined") module.exports = FrostWindlass;
