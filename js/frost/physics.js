"use strict";
// Combat uses metres, seconds and kinematic feet. A hit changes the velocity
// of the feet and excites a damped joint above them. Ground, shoulder and
// weapon reactions consume the very same impulse. No RNG or rendering here.
const FrostPhysics = (() => {
  const quake = typeof module !== "undefined" ? require("./quake") : FrostQuake;
  const traction = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const armor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const limbs = typeof module !== "undefined" ? require("./limbs") : FrostLimbs;
  const crates = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const { sin, cos, hypot, min, max, abs, exp, sqrt } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  // Horizontal support radius, inertial mass (guard = 1), centre of chest,
  // height of upper shoulder, half-width of the impact volume.
  const guard = [0.449, 1, 1.208, 1.552, 0.392],
    mage = [0.393, 0.774, 1.18, 1.451, 0.341];
  const knight = [0.424, 1.324, 1.26, 1.518, 0.41],
    elite = [0.538, 1.563, 1.378, 1.734, 0.484];
  const ray = [0.937, 4.6, 1.34, 1.64, 0.821],
    restingRay = [0.937, 4.6, 0.82, 1.056, 0.821];
  const lord = [0.899, 4.08, 1.793, 2.319, 0.741],
    dragon = [1.519, 9, 2.16, 2.768, 1.35];
  const wild = [
    [0.501, 0.941, 1.02, 1.326, 0.443],
    [0.638, 1.384, 0.742, 1.111, 0.615],
    [0.489, 0.764, 1.492, 1.758, 0.432],
  ];
  // Finite spines for solid parts of a long animal. The head and
  // haunches extend the familiar support disc. Antlers, tail, swinging
  // feet and flying feathers remain soft. Distances are from the pivot.
  const spines = [
    [0.369, 0.917],
    [0.416, 0.539],
    [0.096, 0.277],
  ];
  const span = (e) => (e.creature ? spines[e.creature - 1] : null);
  // Minimise |b + v t - a - u s| over both spines. A point body has
  // a zero interval. When the spines are parallel either endpoint can
  // start the projection. Refitting s after clamping t handles the rim.
  function closest(a, b, dx, dz) {
    const A = span(a),
      B = span(b);
    const sa = A ? sin(a.angle || 0) : 0,
      ca = A ? cos(a.angle || 0) : 0;
    const sb = B ? sin(b.angle || 0) : 0,
      cb = B ? cos(b.angle || 0) : 0;
    const along = dx * sa + dz * ca,
      across = dx * sb + dz * cb,
      c = sa * sb + ca * cb;
    const det = 1 - c * c;
    let s = A ? clamp(det > 1e-8 ? (along - c * across) / det : along, -A[0], A[1]) : 0;
    const t = B ? clamp(s * c - across, -B[0], B[1]) : 0;
    if (A) s = clamp(along + t * c, -A[0], A[1]);
    const x = dx + t * sb - s * sa,
      z = dz + t * cb - s * ca;
    return { x, z, r2: x * x + z * z, ax: a.x + s * sa, az: a.z + s * ca };
  }
  // Relative to its pivot the same wolf is long head on and narrow on
  // the flank. Query the finite axis for walks, range cues and grip.
  function toSpine(e, dx, dz, facing) {
    const span = spines[e.creature - 1];
    const sn = sin(facing),
      cs = cos(facing);
    const along = clamp(dx * sn + dz * cs, -span[0], span[1]);
    const x = dx - along * sn,
      z = dz - along * cs;
    return { x, z, d: hypot(x, z) };
  }
  // A very short moving segment against a translating, turning body.
  // Advance by no more than clearance / relative speed. A rotating
  // spine can meet the tooth midway even with both end poses clear.
  // Round bodies keep the analytic quadratic in trajectory.capsule.
  function spineSweep(e, a, b, u, v, r) {
    const extent = span(e);
    if (!extent) return Infinity;
    const A = u.angle || 0,
      B = v.angle || 0;
    const turn = Math.atan2(sin(B - A), cos(B - A));
    const x = a.x - u.x,
      z = a.z - u.z;
    const vx = b.x - v.x - x,
      vz = b.z - v.z - z;
    const bound = hypot(vx, vz) + abs(turn) * max(...extent);
    let t = 0;
    // Sub-millimetre convergence normally takes two to six projections.
    for (let j = 0; j < 32; j++) {
      const q = toSpine(e, x + t * vx, z + t * vz, A + t * turn);
      if (q.d <= r + 0.00008) return t;
      if (q.d - r > bound * (1 - t) || bound < 1e-9) return Infinity;
      t += (q.d - r) / bound;
    }
    return Infinity;
  }
  function distanceToBody(h, e, facing = e.angle || 0) {
    const x = h.x - e.x,
      z = h.z - e.z;
    return span(e) ? toSpine(e, x, z, facing).d : hypot(x, z);
  }
  const heldCore = (e) => quake.planted(e) && !e.shield;
  function animalContact(e, dx, dz, radius) {
    // The outriggers clear the floor around a raised boiler. Its central
    // press remains solid even when the wave has already passed the player.
    if (heldCore(e)) {
      const d = hypot(dx, dz),
        depth = radius + quake.hub - d;
      if (depth <= 0 || d < 1e-6) return null;
      return { nx: dx / d, nz: dz / d, depth };
    }
    if (!span(e) || e.hunt || e.hp <= 0 || e.shield) return null;
    const { x, z, d } = toSpine(e, dx, dz, e.angle || 0);
    const depth = radius + wild[e.creature - 1][0] - d;
    if (depth <= 0 || d < 0.00001) return null;
    return { nx: x / d, nz: z / d, depth };
  }
  const deep = [
    [0.509, 0.927, 1.103, 1.373, 0.476],
    [0.649, 1.311, 0.967, 1.267, 0.629],
    [1.107, 6, 2.098, 2.655, 0.94],
    [1, 6, 1.579, 1.987, 0.879],
    [1, 10, 1.793, 2.263, 1.011],
  ];
  const hollows = [
    [0.525, 1.252, 1.264, 1.604, 0.479],
    [0.381, 0.742, 1.291, 1.597, 0.357],
    [0.589, 0.875, 0.705, 0.986, 0.525],
    [1.158, 5.6, 1.901, 2.335, 1.115],
    [1.287, 8.5, 2.22, 2.903, 1.252],
    [0.966, 4.127, 1.962, 2.48, 0.891],
  ];
  const shell = [
    [0.576, 1.222, 0.721, 0.981, 0.513],
    [0.642, 1.593, 0.963, 1.236, 0.597],
    [1.012, 5.3, 1.371, 1.872, 0.935],
  ];
  const stay = [0.927, 9, 1.465, 1.89, 0.85];
  const plunderers = [[.45,1.14,1.233,1.953,.42],[.415,1.06,1.226,1.891,.404],[1.03,12.3,1.257,2.32,.916]];
  const puppet = [1, 4.23, 1.526, 2.176, 0.873];
  const roadProfiles = [
    [1.11, 5.2, 1.58, 2.23, 0.802],
    [1.153, 6.18, 1.31, 2.01, 1.05],
    [1.016, 3.41, 1.56, 2.149, 0.934],
  ];
  function profile(g, u) {
    if (u === g.h) return knight;
    if (u.gale) return u.motion === "break" ? restingRay : ray;
    if (u.plunder != null) return plunderers[u.plunder];
    if (u.chainbearer) return [0.64, 3.123, 1.586, 1.991, 0.597];
    if (u.lookingGlass) return [0.611, 2.67, 1.426, 1.772, 0.542];
    if (u.mooring != null) return stay;
    if (u.boarder != null) return (typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath).officers[u.boarder];
    if (u.marionette) return puppet;
    if (u.roadborn != null) return roadProfiles[u.roadborn];
    if (u.hollow != null) return hollows[u.hollow];
    if (u.deep != null) return deep[u.deep];
    if (u.carapace) return shell[u.kind];
    if (u.creature) return wild[u.creature - 1];
    if (u.kind === 2) return g.zone >= 3 && !g.vigil ? dragon : lord;
    return u.elite ? elite : u.kind === 1 ? mage : guard;
  }
  // Only the free-standing solo target participates in normal inertial
  // movement. The knight cannot walk it across the yard between blows.
  const freeTarget = (g, e) => g.practice?.mode === 0 && g.practice.dummy > 0 && g.enemies[0] === e;
  const fixed = (g, e) =>
    e.anchor || e.kind === 2 || e.deep >= 2 || e.shield || (g.practice?.mode < 2 && !freeTarget(g, e));
  function startThrow(g, e, speed, wave = false) {
    const player = (g.practice?.mode === 2 || (wave && g.practice?.mode === 4 && g.zone === 1)) && e === g.h;
    if (!player && !freeTarget(g, e)) return;
    const kick = { x: e.x, z: e.z, initial: speed, distance: 0, speed, angle: 0, at: g.time, player };
    g.practice.displacement = kick;
    g.emit("targetDrift", kick);
    return kick;
  }
  function measureThrow(g) {
    const reading = g.practice?.displacement;
    if (!reading || !reading.speed) return;
    const e = reading.player ? g.h : g.enemies[0];
    if (!reading.player && !freeTarget(g, e)) return;
    // Stop measuring a blocked strike once walking or a dash takes over.
    if (reading.player && (e.dash > 0 || (!g.art.guard && (g.move.x || g.move.z)))) {
      reading.speed = 0;
      return;
    }
    reading.distance = hypot(e.x - reading.x, e.z - reading.z);
    if (reading.distance > 0.001) reading.angle = Math.atan2(e.x - reading.x, e.z - reading.z);
    reading.speed = hypot(e.knockX || 0, e.knockZ || 0);
  }
  const bound = (e) => !!(e.hunt || e.order || e.sweep || e.wind || e.rush || e.intent || e.charging);
  const phase = (e) => e.rush || e.intent?.shape === "dive" || e.hunt?.leap;
  const materials = ["plate", "cloth", "bone", "plate", "bronze", "crystal"];
  const core = ["leather", "cloth", "bone", "bronze", "stone", "cloth"];
  function backing(g, e, raw, side) {
    if (e === g.h || e.anchor || e.gale) return raw;
    const outer = e.hollow != null ? materials[e.hollow] : raw;
    const exposed = armor.gone(e, armor.slot(side));
    if (!exposed) return outer;
    if (e.hollow != null) return core[e.hollow];
    if (e.plunder === 2) return "wood";
    if (e.marionette) return "wood";
    if (e.deep != null || e.carapace || g.zone === 3) return "scale";
    if (e.creature) return e.creature === 2 ? "bronze" : "hide";
    if (e.roadborn != null) return ["hide", "bronze", "scale"][e.roadborn];
    return e.kind === 1 ? "cloth" : e.kind === 2 ? "leather" : "hide";
  }
  // Normal restitution, acoustic tail, tangential friction. Metal on
  // metal rings and glances off. A soft backing catches a trailing edge.
  const labels = {
    plate: "甲片",
    bell: "心钟",
    bronze: "青铜",
    crystal: "冰晶",
    scale: "鳞甲",
    bone: "骨甲",
    stone: "石柱",
    wood: "木材",
    leather: "鞣皮",
    hide: "皮肉",
    cloth: "织物",
  };
  const surfaces = {
    plate: [0.327, 1, 0.233],
    bell: [0.385, 1.09, 0.182],
    bronze: [0.311, 0.816, 0.24],
    crystal: [0.286, 0.941, 0.211],
    scale: [0.223, 0.663, 0.316],
    bone: [0.22, 0.507, 0.42],
    stone: [0.181, 0.462, 0.524],
    wood: [0.158, 0.351, 0.471],
    leather: [0.117, 0.278, 0.68],
    hide: [0.081, 0.195, 0.712],
    cloth: [0.048, 0.126, 0.774],
  };
  const arms = [1, 1.24, 1.537, 0.696, 0.838, 1.141, 0.651];
  const edged = (s) => s === "blade" || s === "art" || s === "cross" || s === "flurry" || s === "riposte";
  function contact(g, u, p) {
    const [radius, mass, chest, cap, width] = profile(g, u);
    const arm = p.plume
      ? -1
      : edged(p.source)
        ? g.s?.equip?.[0]?.imprint?.skin || 0
        : p.source === "arrow" || p.source === "salvo"
          ? 3
          : p.source === "spark"
            ? 4
            : -1;
    const swing = arm >= 0 && arm !== 3 && arm !== 4;
    const pommel = arm === 5 && p.pommel === true;
    const thrust = (arm === 5 && (p.combo === 0 || p.source === "art")) || arm === 3 || arm === 4;
    const drop = !thrust && swing && arm !== 6 && (p.combo === 2 || (p.source === "art" && arm === 2));
    const material = p.wave
      ? traction.plates[p.wave.sole].material
      : p.shieldFace
        ? p.material
        : p.part != null && !p.gap
          ? u.hollow != null
            ? materials[u.hollow]
            : p.material
          : backing(g, u, p.material, p.side);
    const elastic = surfaces[material][0];
    const across = swing && !drop && !thrust;
    const incidence = across ? 0.71 : drop ? 0.171 : thrust ? 0.038 : 0.149;
    const side = clamp(0.318 * p.side + p.yaw * incidence, -0.873, 0.873);
    const push = p.entry?.quarrel ? p.entry.yaw : p.angle + Math.asin(side) * 0.696;
    // For a grazing arrow the entry bearing and trajectory differ.
    // Carry both with the struck body as it turns after impact.
    const pin = arm === 3 || p.entry?.quarrel ? p.entry : null;
    const normal = pin ? pin.yaw + pin.twist : p.angle - Math.asin(side) * 0.672;
    const position = pin ? pin.bearing + pin.twist : normal;
    const y = drop
      ? cap - 0.022
      : chest + (cap - chest) * (across ? (p.combo === 1 ? 0.471 : 0.139) : thrust ? 0.326 : 0.44);
    const scale = min(width, radius);
    return {
      x: pin?.quarrel?.x ?? p.x - sin(position) * scale,
      y: pin?.height ?? y,
      z: pin?.quarrel?.z ?? p.z - cos(position) * scale,
      arm,
      material,
      mass,
      elastic,
      drop,
      thrust,
      across,
      normal,
      push,
      pommel,
      edge: pommel ? p.angle + 0.344 : p.angle + p.yaw * (across ? 1.205 : thrust ? 0.061 : 0.276),
      angle: u.angle || 0,
      speed: p.force * (arm < 0 ? 1 : arms[arm]) * (p.heavy ? 1.173 : 1),
      vertical: pommel ? -0.061 : drop ? -1.354 : across ? p.yaw * -0.294 : thrust ? 0.03 : 0.179,
    };
  }

  // The trunk responds as a damped oscillator. State is kept in world
  // coordinates so turning mid-recovery cannot turn an old shove with it.
  function kick(u, theta, speed, spin, down, mass) {
    const k = (u.flex ??= { x: 0, z: 0, r: 0, y: 0, vx: 0, vz: 0, vr: 0, vy: 0, age: 0, w: 30, d: 14 });
    k.age = 0;
    k.w = 32 / sqrt(clamp(mass, 0.72, 2.63));
    k.d = 14 / sqrt(clamp(mass, 0.736, 1.683));
    const drive = (speed * 6.23) / clamp(mass, 0.71, 3.129);
    k.vx = clamp(k.vx + sin(theta) * drive, -16, 16);
    k.vz = clamp(k.vz + cos(theta) * drive, -16, 16);
    k.vr = clamp(k.vr + spin * drive, -13, 13);
    k.vy = clamp(k.vy + down * drive, -12, 9);
  }
  function decay(e, dt) {
    limbs.step(e, dt);
    const k = e.flex;
    if (k) {
      if ((k.age += dt) > 0.857) e.flex = null;
      else {
        const { d, w } = k,
          tail = exp(-d * dt),
          a = tail * cos(w * dt),
          b = (tail * sin(w * dt)) / w;
        const q = a + b * d,
          r = a - b * d,
          l = b * (w * w + d * d);
        for (const key of ["x", "z", "r", "y"]) {
          const x = k[key],
            v = k["v" + key];
          k[key] = q * x + b * v;
          k["v" + key] = r * v - l * x;
        }
      }
    }
    if (e.grip && (e.grip.t += dt) > 0.324) e.grip = null;
    if (e.bruise > 0) e.bruise = max(0, e.bruise - dt);
    if (e.scrape > 0) e.scrape = max(0, e.scrape - dt);
  }
  function grip(g, hit) {
    const q = hit.point;
    if (q.arm < 0 || q.arm === 3 || q.arm === 4 || !g.h) return;
    const cut = g.art?.cut;
    if (!hit.ground && cut && q.arm === cut.id && q.arm < 3 && !cut.wide && !cut.bite) {
      const sn = sin(cut.angle),
        cs = cos(cut.angle);
      const dx = q.x - g.h.x,
        dz = q.z - g.h.z;
      const d = dx * sn + dz * cs;
      const x = dx * cs - dz * sn;
      if (d > 0.431 && hypot(x, d) < 2.997)
        cut.bite = {
          x,
          y: q.y,
          z: d,
          point: q,
          at: cut.age,
          drop: cut.overhead,
          elastic: q.elastic,
          solid: hit.block === true,
        };
    }
    const recoil = q.speed * (0.18 + q.elastic * 1.92) * (hit.leverage ? 0.74 : 1);
    const last = g.h.grip;
    if (last && last.t < 0.032 && last.force > recoil) return;
    g.h.grip = { t: 0, force: min(1.913, recoil), dir: hit.yaw, drop: q.drop, thrust: q.thrust, arm: q.arm };
  }
  function respond(g, e, p, muted) {
    const q = contact(g, e, p);
    const strike = p.incoming;
    if (strike) {
      const [radius, , , cap, width] = profile(g, e);
      const attack = strike.id;
      q.normal = strike.normal;
      q.edge = strike.angle + (attack === 0 ? 1.17 : 0);
      if (strike.landing) Object.assign(q, strike.landing);
      else {
        q.x = p.x - sin(q.normal) * min(radius, width);
        q.y = clamp(strike.y, 0.511, cap + 0.266);
        q.z = p.z - cos(q.normal) * min(radius, width);
      }
      q.drop = attack === 1;
      q.across = attack === 0;
      q.thrust = attack === 2;
      q.speed *= [1.109, 1.458, 1.02][attack] * (strike.load ?? 1);
      q.vertical = strike.pincer?.vertical ?? (strike.bite ? -0.767 : [-0.347, -1.588, 0.143][attack]);
      q.push = attack === 0 ? strike.angle + 1.068 : strike.angle;
      if (strike.ram) {
        const diff = strike.normal - strike.angle;
        q.push += 0.877 * Math.atan2(sin(diff), cos(diff));
        q.vertical = strike.ram.vertical;
      }
      // Deform the lining before transmitting momentum to joints and feet.
      // The contact, incoming weapon speed and direction stay unchanged.
      if (strike.padding) {
        q.speed *= 1 - strike.padding.travel;
        q.vertical *= 1 - strike.padding.travel;
      }
    }
    if (p.fang || p.pincer) {
      const { angle, normal, landing, load } = p.fang || p.pincer;
      Object.assign(q, landing);
      q.normal = normal;
      q.edge = angle;
      q.push = angle + Math.atan2(sin(normal - angle), cos(normal - angle)) * 0.38;
      q.speed *= load;
      q.vertical = (p.pincer ? (p.pincer.part % 2 ? -0.619 : 0.772) : -0.857) * load;
      q.drop = q.thrust = q.across = false;
    }
    if (p.round) {
      const a = p.round;
      q.x = a.x;
      q.y = a.y;
      q.z = a.z;
      q.down = a.down;
      q.normal = a.normal;
      q.push = q.edge = a.angle;
      q.vertical = clamp(a.vy * 0.168, -2.8, 1.1);
      q.speed *= a.load;
      q.thrust = true;
    }
    const plume = p.plume;
    if (plume) {
      q.x = plume.x;
      q.y = plume.y;
      q.z = plume.z;
      q.normal = plume.normal;
      q.edge = q.push = plume.angle;
      q.vertical = plume.vy * 0.217;
      q.speed *= plume.outbound ? 1.167 : 0.838;
      q.thrust = true;
    }
    if (p.heat) {
      const a = p.heat.angle;
      const [radius, , , cap] = profile(g, e);
      q.x = e.x - sin(a) * radius * 0.79;
      q.z = e.z - cos(a) * radius * 0.79;
      q.y = min(cap * 0.161, 0.236);
      q.down = -0.86;
      q.edge = q.push = q.normal = a;
      q.vertical = p.heat.index === 1 ? 1.26 : 0.56;
    }
    const wave = p.wave;
    if (wave) {
      // Transmit the blow from below through a supporting ankle.
      // Ground type sets the impulse and boot tread sets sliding drag.
      q.x = wave.x - 0.117 * sin(wave.angle);
      q.z = wave.z - 0.117 * cos(wave.angle);
      q.y = 0.042;
      q.down = -0.936;
      q.normal = q.edge = q.push = wave.angle;
      q.vertical = 1.525 * wave.load;
      q.speed *= wave.load;
      q.drop = q.thrust = q.across = false;
      if (!muted && !p.lethal && !(e.dash > 0)) {
        const drive = (2.85 + 0.024 * min(32, p.n)) * wave.load;
        e.knockX = (e.knockX || 0) + sin(q.push) * drive;
        e.knockZ = (e.knockZ || 0) + cos(q.push) * drive;
        wave.drift = startThrow(g, e, drive, true);
      }
    }
    p.point = q;
    p.material = q.material;
    if (training(g)) g.kinetics.latest = p.material;
    if (!muted && p.source !== "direct") {
      limbs.strike(e, p);
      kick(e, q.push, q.speed, p.yaw * (q.across ? 0.841 : 0.173) - 0.33 * p.side, q.vertical * 0.54, q.mass);
      if (!p.defender && !p.heat && !p.fang && !p.pincer && !p.plume && !p.round) grip(g, p);
      if (!p.lethal && p.defender && p.source === "claw" && !g.art?.assault && !(e.dash > 0)) {
        const load = strike?.load ?? 1;
        const braced =
          !p.throughGuard && (g.art?.guard > 0 || (load > 1 && g.art?.recoil > 0 && g.art.block?.boss));
        const remaining = 1 - (strike?.padding?.travel || 0);
        const drive =
          clamp(0.671 * remaining + q.speed + 0.018 * p.n, 0.69 * remaining, 2.75 * load * remaining) *
          (braced ? 0.313 : 1);
        e.knockX = sin(q.push) * drive;
        e.knockZ = cos(q.push) * drive;
      }
    }
    return q;
  }
  // Floor integration and contact resolution do not enter the damage or
  // proc pipeline. Neither a chain of impacts nor a ricochet rerolls loot.
  const drag = 13;
  function clear(e) {
    e.knockX = e.knockZ = 0;
    e.scrape = e.bruise = 0;
    if (e.bootDrag) e.bootDrag = 0;
    e.grip = e.flex = e.shocks = null;
  }
  // A drill uses the same collision routines as expeditions, with three
  // reusable samples of the port's construction. Half-extents in metres.
  const yard = [
    { x: 0, z: -1.587, w: 1.751, d: 0.369, y: 1.362, material: "wood" },
    { x: -4.857, z: -0.183, w: 0.631, d: 0.631, y: 2.645, material: "stone" },
    { x: 4.857, z: -0.183, w: 0.671, d: 0.671, y: 2.061, material: "bronze" },
  ];
  const training = (g) => g.practice?.mode === 5;
  const posts = (g) => g?.practice?.posts || yard;
  const drills = (x, z, pad = 0.402, g = /** @type {any} */ (null)) =>
    posts(g).find((b) => abs(b.x - x) < b.w + pad && abs(b.z - z) < b.d + pad);
  const reach = () => (typeof module !== "undefined" ? require("./reach") : FrostReach);
  function obstacle(g, a, b, pad = 0.029) {
    if (g.range) return reach().obstacle(a, b, pad);
    if (g.raid) return (typeof module !== "undefined" ? require("./raid-road") : FrostRaidRoad).obstacle(g.raid.map, a, b, pad);
    if (g.boarding) return (typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath).sweep(a, b, pad);
    if (g.vigil) return (typeof module!=="undefined"?require("./alleys"):FrostAlleys).obstacle(g.vigil.map,a,b,pad);
    if (!training(g) && !g.delve) return null;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const size = max(abs(dx), abs(dz));
    if (size > 138 || !Number.isFinite(size)) return null;
    if (training(g)) {
      let t = 2,
        nx = 0,
        nz = 0,
        post;
      const fixtures = posts(g);
      const extra = g.practice?.freight?.[0];
      for (const block of extra?.hp ? [...fixtures, extra] : fixtures) {
        const x = a.x - block.x,
          z = a.z - block.z;
        const w = block.w + pad,
          r = block.d + pad;
        if ((!dx && abs(x) > w) || (!dz && abs(z) > r)) continue;
        const tx = dx ? ((dx > 0 ? -w : w) - x) / dx : -Infinity;
        const tz = dz ? ((dz > 0 ? -r : r) - z) / dz : -Infinity;
        const enter = max(0, tx, tz);
        const leave = min(1, !dx ? 1 : ((dx > 0 ? w : -w) - x) / dx, !dz ? 1 : ((dz > 0 ? r : -r) - z) / dz);
        if (enter <= leave && enter < t) {
          t = enter;
          post = block;
          nx = tx > tz ? Math.sign(dx) : 0;
          nz = tx > tz ? 0 : Math.sign(dz);
        }
      }
      if (post)
        return {
          x: a.x + t * dx,
          z: a.z + t * dz,
          height: post.y,
          nx,
          nz,
          at: t * hypot(dx, dz),
          material: post.material,
          crate: post === extra ? extra : null,
        };
    } else {
      const map = g.delve.map;
      const cells = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
      // Resolve the *first* contact, including grazing hits where the
      // missile's centre never enters the solid cell. The normal points
      // inward. A tiny inset keeps material queries stable on grid seams.
      const contact = cells.sweep(map, a, Math.atan2(dx, dz), hypot(dx, dz), max(0.001, pad));
      if (!contact || !map.blocks[contact.id]) return null;
      const { id, nx, nz } = contact;
      const x = contact.x + 0.002 * nx,
        z = contact.z + 0.002 * nz;
      const normal = { nx, nz, at: contact.distance };
      const fitting = cells.furnishing(map, id);
      if (fitting)
        return { x, z, ...normal, height: fitting.height, material: fitting.material, crate: null };
      const crate = g.delve.freight?.find((q) => q.id === id && q.hp);
      if (crate) return { x, z, ...normal, height: crate.y, material: "wood", crate };
      const gate = map.blocks[id] === 3;
      return {
        x,
        z,
        ...normal,
        height: gate ? 4.18 : 2.47,
        material: gate ? "bronze" : hardSurface(g, x, z),
        crate: null,
      };
    }
    return null;
  }
  function clash(
    g,
    block,
    theta,
    arm,
    heavy = false,
    defender = false,
    cut = /** @type {any} */ (null),
    momentum = sqrt(cut?.inertia ?? 1),
    elevation = /** @type {number|null} */ (null),
    head = /** @type {number|null} */ (null),
  ) {
    if (!block) return;
    const y = min(elevation ?? (heavy ? 1.477 : arm === 3 ? 0.974 : 1.182), block.height - 0.113);
    const material = block.material;
    const force = defender
      ? 0.487
      : momentum * (arm === 3 ? 0.552 : arm === 4 ? 0.665 : heavy ? 1.194 : 0.813);
    const point = {
      x: block.x,
      z: block.z,
      y,
      arm,
      material,
      elastic: surfaces[material][0],
      speed: force * 1.14,
      drop: heavy,
      across: false,
      thrust: arm === 3 || arm === 5,
      edge: theta,
      normal: theta,
      vertical: 0,
    };
    const hit = {
      x: block.x,
      y,
      z: block.z,
      material,
      head,
      yaw: cut?.sign || 1,
      defender,
      point,
      speed: force * 4.93,
      angle: theta + Math.PI,
      force,
      block: true,
      heavy,
    };
    if (cut) grip(g, hit);
    if (training(g)) g.kinetics.latest = material;
    g.emit("obstacle", hit);
    if (block.crate) {
      if (cut) cut.blockedByCargo = true;
      crates.strike(g, block.crate, hit, theta, arm, defender ? 0.791 : momentum);
    }
  }
  function fieldSurface(x, z) {
    const R = reach();
    return R.rockProfile(R.contact(x, z, 0.52));
  }
  function hardSurface(g, x, z) {
    if (g.range) return fieldSurface(x, z)?.material ?? "stone";
    if (g.gale) return "stone";
    if (g.raid) return z < -1.86 ? "wood" : "stone";
    if (g.boarding) return (typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath).material(x,z);
    if (training(g))
      return drills(x, z, 0.492, g)?.material || crates.near(g, x, z, 0.188)?.material || "stone";
    if (g.delve) {
      const cells = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
      const key = cells.index(x, z);
      if (g.delve.map.blocks[key] === 3) return "bronze";
      const fitting = cells.furnishing(g.delve.map, key);
      if (fitting) return fitting.material;
      for (const b of g.delve.map.columns) {
        if (g.delve.map.blocks[b.id] === 1 && abs(x - b.x) < 1.064 && abs(z - b.z) < 1.064)
          return b.kind === 2 ? "wood" : "stone";
      }
      return "stone";
    }
    if (g.wreck || g.zone === 3 || (g.zone === 0 && !g.siege)) return "wood";
    return g.zone === 2 ? "crystal" : g.zone === 4 ? "bronze" : "stone";
  }
  function gateContact(g, e, vx, vz) {
    const s = g.siege ?? g.practice?.sluice;
    if (!s?.gates) return null;
    const d = hypot(vx, vz);
    if (d < 0.00001) return null;
    const ram = s.lastRam?.wall;
    if (
      e === g.h &&
      ram?.crush &&
      ram.wall.hp &&
      g.time - s.lastRam.at < 0.138 &&
      vx * ram.gate.nx + vz * ram.gate.nz < 0 &&
      hypot(e.x - ram.landing.x, e.z - ram.landing.z) < 0.892
    )
      return ram.gate;
    // Classify the actual band or board met at body height, even in a
    // rotated drill. March along the blocked actor's incident direction.
    const shutter = typeof module !== "undefined" ? require("./breakwater") : FrostBreakwater;
    const [radius, , chest] = profile(g, e);
    const start = { x: e.x, y: chest * 0.861, z: e.z };
    const scale = (radius + 0.355) / d;
    const end = { x: e.x + vx * scale, y: start.y, z: e.z + vz * scale };
    let first = /** @type {any} */ (null);
    for (const gate of s.gates) {
      const q = shutter.gateFace(gate, start, end, 0.061, g.time, g.time);
      if (q && (!first || q.time < first.time) && vx * q.nx + vz * q.nz < -0.00001) first = q;
    }
    return first;
  }
  function bump(
    g,
    e,
    x,
    z,
    nx,
    nz,
    speed,
    other = /** @type {any} */ (null),
    plate = /** @type {any} */ (null),
    panel = /** @type {any} */ (null),
  ) {
    const block = !other;
    if (speed < 1.72 || e.bruise > 0 || (e.scrape > 0 && block)) return;
    const a = Math.atan2(nx, nz),
      force = clamp(speed * 0.214, 0.361, 1.68);
    const [, mass, y] = profile(g, e);
    e.bruise = 0.096;
    if (block) e.scrape = 0.279;
    if (e !== g.h && !fixed(g, e) && !bound(e) && speed > 3.47) {
      const hold = clamp((speed - 3.47) * 0.056, 0.082, 0.223);
      e.stun = max(e.stun || 0, hold);
      e.staggered = max(e.staggered || 0, hold);
    }
    kick(e, a + Math.PI, force * 1.394, sin(a - e.angle) * 0.693, -0.387, mass);
    if (other) kick(other, a, force, 0.44 * sin(a - other.angle), -0.153, profile(g, other)[1]);
    if (plate) {
      const shield = plate.holder.buckler;
      strikeShield(shield, clamp(speed * 0.116, 0.23, 1.23), plate.side);
    }
    const collar = other && heldCore(other);
    const ram = collar
      ? quake.ram(other.hunt.max > 0 ? 1 - other.hunt.time / other.hunt.max : 0, other.hunt.active || 0)
      : null;
    const material = collar
      ? "bronze"
      : plate
        ? shields[plate.holder.buckler.zone].material
        : other
          ? other.hollow != null
            ? materials[other.hollow]
            : other.creature
              ? "hide"
              : other.kind === 1
                ? "cloth"
                : "plate"
          : (panel?.material ?? hardSurface(g, x, z));
    limbs.collide(e, a + Math.PI, force, surfaces[material][0], mass);
    if (other) limbs.collide(other, a, force, surfaces[material][0], profile(g, other)[1]);
    if (g.kinetics) g.kinetics[block ? "walls" : "clashes"]++;
    g.relicCollision?.(e, other, speed);
    if (training(g)) g.kinetics.latest = material;
    const wall = g.range && block ? fieldSurface(x, z) : null;
    const lift = panel?.landing.y ?? (ram ? ram.gap + 0.066 : (plate?.y ?? y * 0.861));
    g.emit("collision", {
      x,
      z,
      y: wall ? min(lift, wall.height - 0.056) : lift,
      panelIndex: panel?.index,
      angle: a + Math.PI,
      material,
      force,
      speed,
      block,
      yaw: sin(a - e.angle) > 0 ? 1 : -1,
      boss: !!other && other.kind === 2,
      defender: e === g.h,
      heavy: speed > 3.45,
    });
    if (block && material === "wood" && (g.delve || training(g))) {
      const q = crates.near(g, x, z, training(g) ? 0.161 : 0.007);
      if (q) crates.strike(g, q, { x, z, y: y * 0.861, heavy: speed > 3.45 }, a, -1, speed, true);
    }
  }
  function crash(g, e, point, vx, vz) {
    const { nx, nz } = point;
    const speed = Math.max(0, vx * nx + vz * nz);
    // Drive velocity before compression is higher than the recoil of
    // a loose body. Saturate only the response, not the travel distance.
    if (speed < 1.72) return false;
    const impact = Math.min(10.1, speed * 0.41 + 1.132);
    bump(g, e, point.x + 0.012 * nx, point.z + 0.012 * nz, nx, nz, impact);
    const heavy = e.kind === 2;
    const hold = clamp(0.114 + impact * (heavy ? 0.057 : 0.075), 0.173, 0.853);
    e.stun = Math.max(e.stun || 0, hold);
    e.staggered = Math.max(e.staggered || 0, hold);
    e.recover = Math.max(e.recover, hold + (heavy ? 0.326 : 0.205));
    e.cool = Math.max(e.cool, e.recover + 0.316);
    if (!fixed(g, e)) {
      const bounce = Math.min(4.46, speed * 0.153);
      e.knockX = -nx * bounce;
      e.knockZ = -nz * bounce;
    }
    return true;
  }
  // Resolve the initial oblique contact at body width. Carry only the
  // tangential component over the remainder of this frame, then let the
  // normal impulse separate the bodies on the next step.
  function glancing(g, e, vx, vz, factor, nx, nz, px, pz) {
    const panel = gateContact(g, e, vx, vz);
    if (panel) {
      const length = hypot(panel.nx, panel.nz);
      if (length > 0.001) {
        nx = -panel.nx / length;
        nz = -panel.nz / length;
      }
      px = panel.landing.x;
      pz = panel.landing.z;
    }
    const normal = vx * nx + vz * nz;
    if (normal <= 0) return false;
    const tx = vx - normal * nx,
      tz = vz - normal * nz;
    const [elastic, , friction] = surfaces[panel?.material ?? hardSurface(g, px, pz)];
    const tangent = clamp(1 - friction * normal * 0.149, 0.516, 0.959);
    e.knockX = (tx * tangent - nx * normal * elastic) * factor;
    e.knockZ = (tz * tangent - nz * normal * elastic) * factor;
    bump(g, e, px, pz, nx, nz, normal, null, null, panel);
    return true;
  }
  function travel(g, e, dt) {
    const vx = e.knockX || 0,
      vz = e.knockZ || 0;
    if (!vx && !vz) return;
    // Drag, not the launch velocity, belongs to the sole. Deflect and
    // transfer the full impulse on an immediate collision, while the
    // wearer comes to rest sooner on a surface the tread bites into.
    let friction = drag;
    if (e === g.h) {
      friction = drag / traction.travel(g);
      e.bootDrag = friction;
    }
    const factor = exp(-dt * friction),
      length = (1 - factor) / friction;
    const x = e.x,
      z = e.z,
      dx = vx * length,
      dz = vz * length;
    if ((g.delve || g.range) && length > 0) {
      const distance = hypot(dx, dz);
      const hit = g.range
        ? reach().sweepBody(e, dx, dz)
        : (typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb).sweep(
            g.delve.map, e, Math.atan2(dx, dz), distance, profile(g, e)[0] * 0.874
          );
      if (hit && distance > 1e-9 && vx * hit.nx + vz * hit.nz > 0) {
        const { nx, nz } = hit;
        const ratio = min(1, hit.distance / distance);
        g.moveBy(e, dx * ratio, dz * ratio);
        // On a round surface solve for velocity at impact, then integrate
        // the rebound through the unused portion of this very tick. With
        // exponential drag the remaining speed is affine in distance.
        const at = g.range ? 1 - ratio * (1 - factor) : 1;
        if (glancing(g, e, vx * at, vz * at, factor / at, nx, nz, hit.x + 0.002 * nx, hit.z + 0.002 * nz)) {
          const out = g.range ? 0 : e.knockX * nx + e.knockZ * nz;
          const tail = ((1 - ratio) * length) / max(0.001, factor);
          g.moveBy(e, (e.knockX - out * nx) * tail, (e.knockZ - out * nz) * tail);
          return;
        }
      }
    }
    g.moveBy(e, dx, dz);
    let nx = x + dx - e.x,
      nz = z + dz - e.z;
    if (abs(nx) + abs(nz) > 1e-7) {
      let gap = hypot(nx, nz);
      // Use the circular wall normal even if an axis was accepted by
      // the sliding floor solver. On grids, use the blocked component.
      if (!g.range && !g.raid && !g.boarding && !g.vigil && !g.caravan && !g.trail && !g.siege && !g.delve && !g.wreck && g.zone !== 3 && hypot(x, z) > (g.prism?9.6:10.35)) {
        nx = x;
        nz = z;
        gap = hypot(x, z);
      }
      nx /= gap;
      nz /= gap;
      if (glancing(g, e, vx, vz, factor, nx, nz, e.x + nx * 0.287, e.z + nz * 0.287)) return;
    }
    e.knockX = vx * factor;
    e.knockZ = vz * factor;
    if (abs(e.knockX) + abs(e.knockZ) < 0.035) e.knockX = e.knockZ = 0;
  }

  // In the horizontal plane a raised shield is a finite curved plate.
  // These are the same dimensions seen by the grip and projectile solvers.
  // Relief measures the projected support of the raised decoration
  // against a second curved guard, including its tilt at the grip.
  // A blade can enter the gaps and uses the bare working surface.
  const shields = [
    {
      material: "wood",
      relief: 0.116,
      friction: 0.148,
      curve: 0.087,
      width: 0.408,
      height: 0.414,
      depth: 0.201,
    },
    {
      material: "bronze",
      relief: 0.061,
      friction: 0.109,
      curve: 0.075,
      width: 0.401,
      height: 0.491,
      depth: 0.224,
    },
    {
      material: "crystal",
      relief: 0.096,
      friction: 0.127,
      curve: 0.153,
      width: 0.338,
      height: 0.447,
      depth: 0.256,
    },
  ];
  // Horizontal half-span in units of the plate's nominal width at
  // signed height v. Reuse these exact corners in the smith's mesh.
  function guardSpan(zone, v) {
    if (abs(v) > 1) return 0;
    if (zone === 0) return sqrt(max(0, 1 - v * v));
    if (zone === 1) return v >= 0 ? 1 - 1.363 * max(0, v - 0.8) : min(1, (1 + v) / 0.377);
    return min(1, (1 - abs(v)) / 0.527);
  }
  function guardRim(zone) {
    const heights =
      zone === 1
        ? [-1, -0.83, -0.623, -0.29, 0, 0.39, 0.8, 1]
        : [-1, -0.749, -0.473, -0.218, 0, 0.218, 0.473, 0.749, 1];
    const right = heights.map((y) => [guardSpan(zone, y), y]);
    const left = right
      .filter(([x]) => x > 0)
      .reverse()
      .map(([x, y]) => [-x, y]);
    if (zone === 1) right.push([0, 1]);
    return right.concat(left);
  }
  const guardScale = (e) => (e.elite ? 1.038 : 0.91);
  // A rigid plate held at the knuckles has both a normal and a torsional
  // mode. Keep the two modal coordinates and their quadratures so another
  // hit adds momentum without teleporting the plate to the rest pose.
  // Values are angular frequency (rad/s), damping (/s) and compliance.
  const modes = [
    [33.4, 11.36, 1.09], // bent wood
    [39.8, 13.41, 0.824], // heavy bronze
    [48.1, 12.76, 0.959], // stiff crystal
  ];
  function shieldMode(a, ago = 0) {
    const t = max(0, (a.age || 0) - ago);
    if (!(a.back > 0) || t > 0.814) return { bend: 0, turn: 0, velocity: 0, spin: 0 };
    const [rate, damp, compliance] = modes[a.zone];
    const decay = exp(-damp * t);
    const sn = sin(rate * t) * decay,
      cs = cos(rate * t) * decay;
    const twist = rate * 0.871 * t;
    const s = sin(twist) * decay,
      c = cos(twist) * decay;
    const pulse = a.back * compliance;
    const { bend = 0, turn = 0, velocity = pulse, spin = pulse * a.twist } = a.ring || {};
    return {
      bend: bend * cs + velocity * sn,
      turn: turn * c + spin * s,
      velocity: velocity * cs - bend * sn,
      spin: spin * c - turn * s,
    };
  }
  function strikeShield(a, back, twist) {
    const state = shieldMode(a);
    const pulse = back * modes[a.zone][2];
    state.velocity = clamp(state.velocity + pulse, -1.9, 1.9);
    state.spin = clamp(state.spin + pulse * twist, -1.64, 1.64);
    a.ring = state;
    a.age = 0;
    a.back = back;
    a.twist = twist;
  }
  function shieldFace(e, ago = 0) {
    const a = e.buckler,
      style = shields[a.zone],
      k = guardScale(e);
    const state = shieldMode(a, ago);
    // Soft handle travel is bounded at the forearm. Keep the vertical
    // boss height fixed as the elbow takes up the normal displacement.
    const bend = clamp(state.bend, -0.51, 1.07),
      turn = clamp(state.turn, -0.93, 0.93);
    return {
      bend,
      turn,
      yaw: 0.355 * turn,
      travel: 0.134 * bend * k,
      curve: style.curve * k,
      x: (0.032 + 0.047 * turn) * k,
      y: 1.379 * k,
      z: (0.431 + 0.201 + style.depth - 0.134 * bend) * k,
      w: style.width * k,
      h: style.height * k,
    };
  }
  // Express the centre and a finite convex horizontal slice in the
  // plate's current orthonormal frame, relative to the soldier's root.
  function shieldFrame(e, ago = 0) {
    const p = shieldFace(e, ago);
    const s = sin(p.yaw),
      c = cos(p.yaw);
    return { ...p, x: c * p.x - s * p.z, z: s * p.x + c * p.z, angle: e.angle + p.yaw };
  }
  // The closest point on z(u)=tip-curve*u*u gives a cubic. Fold the
  // profile about its centre so the positive outer root is unique, even
  // when the knight started this tick inside the face. At the rim use
  // a round contact instead of extending the plate into an infinite wall.
  // The idle die has a rounded face in front of the two front wheels.
  // Resist a walk into the shaft while leaving both flanks free. The
  // moving strike over this support is swept separately by raid-arms.
  function dieContact(e, dx, dz, radius) {
    if (e.hp <= 0) return null;
    const sn = sin(e.angle), cs = cos(e.angle);
    const s = dx * sn + dz * cs, lateral = dx * cs - dz * sn;
    const center = 1.345;
    if (s <= .65 || s > 1.665 + radius) return null;
    const z = max(0, s - center), norm = hypot(lateral, z);
    const depth = radius + .32 - norm;
    if (depth <= 0 || norm < .0001) return null;
    const nx = (lateral * cs + z * sn) / norm, nz = (-lateral * sn + z * cs) / norm;
    return {
      holder:e, nx,nz,depth,side:lateral,y:1.079,
      x:e.x+dx-nx*(radius-depth), z:e.z+dz-nz*(radius-depth)
    };
  }
  function shieldContact(e, dx, dz, radius) {
    if(e.plunder===2)return dieContact(e,dx,dz,radius);
    const a = e.buckler;
    if (!a || a.hp <= 0 || !(a.lift > 0.23) || e.hp <= 0 || e.stun > 0 || e.breach > 0 || e.opening > 0)
      return null;
    const face = shieldFrame(e);
    const sn = sin(face.angle),
      cs = cos(face.angle);
    const forward = dx * sn + dz * cs;
    if (forward <= 0.145) return null;
    const k = clamp((a.lift - 0.23) / 0.77);
    const weight = k * k * (3 - 2 * k);
    const reach = face.z * weight;
    if (forward >= reach + radius) return null;
    const x = dx * cs - dz * sn - face.x * weight;
    if (abs(x) >= face.w + radius) return null;
    const z = forward - reach;
    const curve = face.curve * weight,
      w = face.w,
      side = x < 0 ? -1 : 1;
    const c = 2 * curve * curve,
      b = w * w + 2 * curve * z,
      h = w * abs(x);
    let u = 1;
    if (h < 1e-7) u = 0;
    else if (b + c > h) {
      for (let i = 0; i < 6; i++) {
        const q = c * u * u;
        u = (2 * q * u + h) / (3 * q + b);
      }
    }
    const px = side * w * u,
      pz = -curve * u * u;
    let localX, localZ, depth;
    if (u >= 1) {
      // Sliding past the tip should never tug a player sideways,
      // even if the contact passes just behind the rounded rim.
      const sx = x - px,
        sz = z - pz,
        d = hypot(sx, sz);
      if (d >= radius || d < 0.000001 || sz < -0.181) return null;
      localX = sx / d;
      localZ = sz / d;
      depth = radius - d;
    } else {
      const n = (2 * curve * u * side) / w;
      localZ = 1 / hypot(1, n);
      localX = n * localZ;
      depth = radius - (x - px) * localX - (z - pz) * localZ;
      if (depth <= 0) return null;
    }
    const xx = px + weight * face.x,
      zz = pz + reach;
    return {
      depth,
      holder: e,
      side: u * side,
      nx: localX * cs + localZ * sn,
      nz: -localX * sn + localZ * cs,
      y: face.y,
      x: e.x + xx * cs + zz * sn,
      z: e.z - xx * sn + zz * cs,
    };
  }
  // Soft gear can brush past another body. Once the shoulders themselves
  // meet, a sprint should slide around the foe, even if ordinary settling
  // is slower than the player. Test the whole proposed stride first.
  function shoulders(g, e, dx = 0, dz = 0) {
    if (
      e.creature || e.plunder === 2 || e.shield || e.gale || e.intent || e.order ||
      e.sweep || e.charging || phase(e) || !grounded(g, e) || g.practice?.mode < 2 || g.range?.ride?.on
    ) return 0;
    let x = g.h.x - e.x, z = g.h.z - e.z;
    if (dx || dz) {
      const t = clamp(-(x * dx + z * dz) / (dx * dx + dz * dz));
      x += dx * t;
      z += dz * t;
    }
    const r = knight[4] + profile(g, e)[4];
    return x * x + z * z < r * r ? r : 0;
  }
  function slipPast(g, e, radius, ox, oz) {
    const h = g.h;
    const dx = h.x - e.x, dz = h.z - e.z;
    const d = hypot(dx, dz);
    if (d < 1e-5) return;
    const vx = h.x - ox, vz = h.z - oz;
    const nx = dx / d, nz = dz / d;
    const into = -(vx * nx + vz * nz);
    if (into <= 0 || !g.clearSight(h, e)) return;
    const load = min(into, radius - d);
    const across = vx * nz - vz * nx;
    let side = across < -1e-7 ? -1 : 1;
    // A direct approach can take either shoulder. Prefer the open side.
    if (
      abs(across) < 0.16 * into &&
      !g.combatFloor(e.x + side * radius * nz, e.z - side * radius * nx) &&
      g.combatFloor(e.x - side * radius * nz, e.z + side * radius * nx)
    ) side = -side;
    // Blend the blocked portion towards a tangent of the same length.
    // The foot can slow down or turn but this cannot add speed or damage.
    const skim = side * 0.62 * (load / into) * (hypot(vx, vz) - abs(across));
    g.moveBy(h, load * nx + skim * nz, load * nz - skim * nx);
  }
  // Walk against the raised plate in short spatial increments. Resolving
  // once after a long step sends a perfectly centred approach sliding
  // around the rim on a slow frame. Static friction holds a direct push,
  // while deliberate lateral movement still slides past the finite edge.
  function stride(g, dx, dz) {
    const h = g.h;
    if (
      g.evading > 0 ||
      h.dash > 0 ||
      g.art?.assault ||
      !g.enemies.some(
        (e) =>
          abs(e.x - h.x) < 2.15 + abs(dx) &&
          abs(e.z - h.z) < 2.15 + abs(dz) &&
          (e.plunder === 2 || e.buckler?.lift > 0.23 ||
            (e.creature && (!e.hunt || heldCore(e)) && e.hp > 0) || shoulders(g, e, dx, dz)),
      )
    )
      return g.moveBy(h, dx, dz);
    const n = clamp(Math.ceil(hypot(dx, dz) / 0.019), 1, 96);
    const x = dx / n,
      z = dz / n;
    for (let i = 0; i < n; i++) {
      const ox = h.x,
        oz = h.z;
      g.moveBy(h, x, z);
      for (const e of g.enemies) {
        if (abs(h.x - e.x) > 2.15 || abs(h.z - e.z) > 2.15) continue;
        const hit = e.buckler || e.plunder===2
          ? shieldContact(e, h.x - e.x, h.z - e.z, knight[0])
          : e.creature && animalContact(e, h.x - e.x, h.z - e.z, knight[0]);
        if (!hit) {
          const radius = shoulders(g, e);
          if (radius) slipPast(g, e, radius, ox, oz);
          continue;
        }
        const { nx, nz } = hit;
        const vx = h.x - ox,
          vz = h.z - oz;
        const incoming = heldCore(e)
          ? hypot(ox - e.x, oz - e.z) - hypot(h.x - e.x, h.z - e.z)
          : -(vx * nx + vz * nz);
        if (incoming <= 0) continue;
        const load = min(incoming, hit.depth);
        const across = vx * nz - vz * nx;
        const friction =
          (e.buckler ? shields[e.buckler.zone].friction : heldCore(e) ? surfaces.bronze[2] * 0.55 : 0.045) *
          load;
        // Only the part of the stride after contact experiences friction.
        const stick = clamp((across * load) / incoming, -friction, friction);
        g.moveBy(h, load * nx - stick * nz, load * nz + stick * nx);
      }
    }
  }
  // Only the part of a stride that travels should drive the boots.
  // The remainder loads the shoulder against the obstacle. Store it in
  // world space so a reversal unloads the old side before taking weight.
  function walk(g, dx, dz, dt) {
    const h = g.h;
    const distance = hypot(dx, dz);
    let pushX = 0,
      pushZ = 0;
    if (distance > 1e-7) {
      const x = h.x,
        z = h.z;
      stride(g, dx, dz);
      const movedX = h.x - x,
        movedZ = h.z - z;
      const advance = clamp(hypot(movedX, movedZ) / distance);
      if (advance > 0.001) h.walk += dt * 12 * advance;
      pushX = (dx - movedX) / distance;
      pushZ = (dz - movedZ) / distance;
    } else h.walk = 0;
    const load = hypot(pushX, pushZ);
    if (g.evading > 0 || h.dash > 0 || g.art?.assault) {
      delete h.resistance;
      return;
    }
    if (load < 0.001 && !h.resistance) return;
    const q = (h.resistance ??= { x: 0, z: 0 });
    const k = 1 - exp(-dt * (load > 0.1 ? 19.3 : 27.7));
    q.x += (pushX / max(1, load) - q.x) * k;
    q.z += (pushZ / max(1, load) - q.z) * k;
    if (hypot(q.x, q.z) < 0.001) delete h.resistance;
  }
  // Inverse-mass projection gives heavy bodies a firm foothold. An actor
  // following an authored attack path is kinematic until it lands. Ordinary
  // walking steers monsters around the player without carrying them along.
  function separate(g, a, b, dt, passive = false) {
    if (phase(a) || phase(b)) return;
    if (b === g.h && heldCore(a)) {
      separate(g, b, a, dt, passive);
      return;
    }
    const dx = b.x - a.x,
      dz = b.z - a.z;
    if (abs(dx) > 3.4 || abs(dz) > 3.4) return;
    // Use the exact same radius for ordinary steps, dash landings and
    // knockback. The long shell remains a valid weapon target above it.
    const core = a === g.h && heldCore(b);
    const A = profile(g, a),
      B = profile(g, b),
      sum = core ? knight[0] + quake.hub : A[0] + B[0];
    const d2 = dx * dx + dz * dz;
    // The live plate is only on the approach side. Passing the rim
    // or breaking the shield restores the ordinary capsule immediately.
    let plate = /** @type {ReturnType<typeof shieldContact>} */ (null);
    if ((a.buckler || b.buckler || a.plunder===2 || b.plunder===2) && d2 < (sum + 0.647) ** 2) {
      const left = shieldContact(a, dx, dz, B[0]);
      const right = shieldContact(b, -dx, -dz, A[0]);
      if (left && (!right || left.depth >= right.depth)) plate = left;
      else if (right) {
        plate = right;
        plate.nx *= -1;
        plate.nz *= -1;
      }
    }
    const animal = !core && (a.creature || b.creature) ? closest(a, b, dx, dz) : null;
    const gap2 = animal?.r2 ?? d2;
    if ((!plate && gap2 >= sum * sum) || ((g.raid || g.delve || training(g)) && !g.clearSight(a, b))) return;
    const hero = a === g.h;
    const d = sqrt(gap2);
    if (plate && (plate.depth < sum - d || plate.nx * dx + plate.nz * dz < 0.035)) plate = null;
    if (!plate && d >= sum) return;
    // If a landing put the centre on a spine, use the incoming side
    // until the closest points separate again.
    const collapsed = d < 0.0001;
    const size = collapsed ? sqrt(d2) : d;
    const nx = plate
        ? plate.nx
        : size < 0.0001
          ? core
            ? -sin(a.angle || 0)
            : cos(a.angle || 0)
          : (collapsed ? dx : (animal?.x ?? dx)) / size,
      nz = plate
        ? plate.nz
        : size < 0.0001
          ? core
            ? -cos(a.angle || 0)
            : -sin(a.angle || 0)
          : (collapsed ? dz : (animal?.z ?? dz)) / size;
    const approach = ((a.knockX || 0) - (b.knockX || 0)) * nx + ((a.knockZ || 0) - (b.knockZ || 0)) * nz;
    const body = hero && approach < 0.92;
    // Walking into a planted plate deflects the knight. A real impulse
    // still moves both bodies according to the carried masses.
    const kinematic = fixed(g, b) || bound(b) || (body && plate?.holder === b);
    const ma = fixed(g, a) || bound(a) || (body && !kinematic) ? 0 : 1 / A[1];
    const mb = kinematic ? 0 : 1 / B[1];
    if (!ma && !mb) return;
    const push = core
      ? min(max(0, sum - d), dt * 13.2)
      : plate
        ? min(max(0, plate.depth - 0.0007) * 0.995, dt * 14.9)
        : min(max(0, sum - d - 0.001) * 0.91, dt * (passive ? 3.14 : 8.87));
    const correction = push / (ma + mb);
    if (ma) g.moveBy(a, -nx * ma * correction, -nz * ma * correction);
    if (mb) g.moveBy(b, nx * mb * correction, nz * mb * correction);
    if (approach <= 0.09 || passive) return;
    const impulse = (approach * (core ? 1 + surfaces.bronze[0] : 1.185)) / (ma + mb);
    if (ma) {
      a.knockX = (a.knockX || 0) - nx * impulse * ma;
      a.knockZ = (a.knockZ || 0) - nz * impulse * ma;
    }
    if (mb) {
      b.knockX = (b.knockX || 0) + nx * impulse * mb;
      b.knockZ = (b.knockZ || 0) + nz * impulse * mb;
    }
    const contactX = core ? b.x - nx * quake.hub : (plate?.x ?? (animal?.ax ?? a.x) + nx * A[0]),
      contactZ = core ? b.z - nz * quake.hub : (plate?.z ?? (animal?.az ?? a.z) + nz * A[0]);
    const flip =
      !ma ||
      (mb > 0 &&
        (a.knockX || 0) * nx + (a.knockZ || 0) * nz + (b.knockX || 0) * nx + (b.knockZ || 0) * nz < 0);
    if (!core && flip) bump(g, b, contactX, contactZ, -nx, -nz, approach, a, plate);
    else bump(g, a, contactX, contactZ, nx, nz, approach, b, plate);
  }
  const grounded = (g, e) => e.hp > 0 && !e.anchor && (!g.delve || e.awake);
  function pairs(g, dt, passive) {
    const enemies = g.enemies;
    for (let j = 0; j < enemies.length; j++) {
      const e = enemies[j];
      if (!grounded(g, e)) continue;
      if (
        g.h.dash <= 0 &&
        g.h.hp > 0 &&
        !g.art?.assault &&
        !g.evading &&
        (!passive || !bound(e) || heldCore(e))
      )
        separate(g, g.h, e, dt, passive);
      for (let i = j + 1; i < enemies.length; i++) {
        const b = enemies[i];
        if (grounded(g, b)) separate(g, e, b, dt, passive);
      }
    }
  }
  // Cap travel between contact checks. The exponential drift itself is
  // integrated exactly, including a final partial frame.
  function advance(g, dt) {
    if (g.town || g.result || dt <= 0) return;
    const h = g.h;
    if (g.practice?.mode < 2 || h.dash > 0 || g.art?.assault) h.knockX = h.knockZ = 0;
    let speed = hypot(h.knockX || 0, h.knockZ || 0);
    for (const e of g.enemies) {
      if (fixed(g, e) || e.rush || !grounded(g, e)) e.knockX = e.knockZ = 0;
      else speed = max(speed, hypot(e.knockX || 0, e.knockZ || 0));
    }
    if (!speed) return measureThrow(g);
    let time = min(1, dt);
    const step = min(0.011, 0.079 / speed);
    for (let j = 0; time > 1e-8 && j < 256; j++) {
      const part = min(time, step);
      travel(g, h, part);
      for (const e of g.enemies) travel(g, e, part);
      pairs(g, part, false);
      time -= part;
    }
    measureThrow(g);
  }
  function settle(g, dt) {
    if (!g.result && !g.town && !(g.practice?.mode < 2)) pairs(g, dt, true);
  }
  // Solve the last several metres separately from the live unit. The
  // corpse and equipment cannot push the player, collect loot, or claim a
  // second kill. Fixed stations give identical poses when scrubbing a photo.
  function slide(g, x, z, vx, vz, friction = 0.553, drag = 6.07) {
    const path = [{ x, z }];
    let wall = 0;
    const step = 1 / 60,
      dragged = exp(-drag * step),
      delta = (1 - dragged) / drag;
    for (let i = 1; i <= 60; i++) {
      if (abs(vx) + abs(vz) < 0.076) break;
      const nextX = x + vx * delta,
        nextZ = z + vz * delta;
      if (g.combatFloor(nextX, nextZ)) {
        x = nextX;
        z = nextZ;
      } else {
        const alongX = g.combatFloor(nextX, z),
          alongZ = g.combatFloor(x, nextZ);
        if (alongX && (!alongZ || abs(vx) > abs(vz))) {
          wall = max(wall, abs(vz));
          x = nextX;
          vx *= friction;
          vz *= -0.173;
        } else if (alongZ) {
          wall = max(wall, abs(vx));
          z = nextZ;
          vz *= friction;
          vx *= -0.173;
        } else {
          wall = max(wall, hypot(vx, vz));
          vx *= -0.161;
          vz *= -0.161;
        }
      }
      path.push({ x, z });
      vx *= dragged;
      vz *= dragged;
    }
    return { path, wall };
  }
  function position(track, t, out) {
    const mark = clamp(t * 60, 0, track.path.length - 1);
    const i = Math.floor(mark);
    const a = track.path[i],
      b = track.path[i + 1] || a;
    out.x = a.x + (b.x - a.x) * (mark - i);
    out.z = a.z + (b.z - a.z) * (mark - i);
    return out;
  }
  function fall(g, e) {
    const hit = e.reaction?.hit;
    const q = hit?.point;
    if (!q || e.anchor || e.kind === 2 || e.deep >= 2 || hit.source === "direct") return null;
    const theta = q.push;
    const force = (q.speed * (hit.heavy ? 4.62 : hit.crit ? 4.16 : 3.518)) / max(0.82, q.mass);
    const v = min(10.61, force * (q.drop ? 0.74 : 1));
    const vx = sin(theta) * v + (e.knockX || 0) * 0.32;
    const vz = cos(theta) * v + (e.knockZ || 0) * 0.32;
    const track = slide(g, e.x, e.z, vx, vz);
    const end = track.path[track.path.length - 1];
    let headroom = 1;
    for (let j = 1; j <= 8; j++) {
      const d = j * 0.247;
      if (!g.combatFloor(end.x + sin(theta) * d, end.z + cos(theta) * d)) {
        headroom = (j - 1) * 0.125;
        break;
      }
    }
    const spin = clamp(
      (hit.side * 0.42 + hit.yaw * (q.across ? 0.257 : 0.071)) * (0.482 + v * 0.093),
      -0.92,
      0.92,
    );
    const launch = clamp((v - 1.9) * 0.307, 0, 1.742) * (q.drop ? 0.361 : 1);
    const trapped = 1 - headroom;
    const lift = track.wall > 1.46 ? 0.074 : 0.029;
    return { track, spin, launch, trapped, lift, angle: e.angle };
  }
  function tumble(action, u, out) {
    out.fall = u;
    if (!action) return;
    const { track, spin, launch, trapped, lift, angle } = action;
    position(track, u * 0.979, out);
    const fraction = 1 - exp(-7.394 * u);
    out.angle = angle + spin * fraction;
    out.pressure = trapped;
    const t = max(0, u - 0.419);
    out.height = max(0, u * (launch - u * 7.422)) + lift * sin(min(1, t * 6.371) * Math.PI);
  }
  return {
    fall,
    slide,
    position,
    tumble,
    yard,
    posts,
    labels,
    training,
    drills,
    obstacle,
    clash,
    knightWidth: knight[0],
    profile,
    fixed,
    freeTarget,
    startThrow,
    backing,
    contact,
    materials,
    surfaces,
    hardSurface,
    kick,
    respond,
    decay,
    grip,
    transmit: limbs.strike,
    clear,
    crash,
    drag,
    travel,
    shields,
    guardSpan,
    guardRim,
    guardScale,
    shieldFace,
    shieldFrame,
    strikeShield,
    shieldContact,
    distanceToBody,
    toSpine,
    spineSweep,
    knightRadius: knight[0],
    stride,
    walk,
    separate,
    advance,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPhysics;
