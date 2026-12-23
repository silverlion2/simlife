"use strict";
// Distances are metres in a character's unscaled frame. A footprint is
// stored in world space during stance, while swing targets are relative
// to the hips. Input alone never drives the cycle.
const FrostFootwork = (() => {
  const { PI, abs, sin, cos, min, max, hypot, exp } = Math,
    tau = 2 * PI;
  const cap = (q, a = 0, b = 1) => max(a, min(b, q));
  const smooth = (t) => {
    const k = cap(t);
    return k * k * (3 - 2 * k);
  };
  const wrap = (t) => Math.atan2(sin(t), cos(t));
  function create() {
    return {
      x: 0,
      z: 0,
      t: -Infinity,
      walk: 0,
      phase: 0,
      run: 0,
      step: 0,
      drop: 0,
      pace: 0,
      dash: false,
      freeze: false,
      active: false,
      vx: 0,
      vz: 0,
      lean: 0,
      bank: 0,
      compression: 0,
      downward: 0,
      steps: 0,
      feet: [-1, 1].map((d) => ({
        d,
        x: d * 0.237,
        z: -d * 0.089,
        turn: d * 0.137,
        pitch: 0,
        clearance: 0,
        recover: false,
        locked: false,
        down: false,
        stampX: 0,
        stampZ: 0,
        heading: 0,
        air: 0,
        strike: 0,
        kind: "",
      })),
    };
  }
  function lock(f, x, z, s, c, scale, a) {
    f.stampX = x + scale * (c * f.x + s * f.z);
    f.stampZ = z + scale * (c * f.z - s * f.x);
    f.heading = a + f.turn;
    f.locked = true;
  }
  function plant(f, x, z, s, c, scale, a) {
    if (!f.locked || abs(wrap(f.heading - a)) > 0.531) return false;
    const X = (f.stampX - x) / scale,
      Z = (f.stampZ - z) / scale;
    const tx = c * X - s * Z,
      tz = s * X + c * Z;
    if (tx * f.d < 0.086 || tx * f.d > 0.567 || abs(tz) > 0.524 || hypot(tx - f.d * 0.169, tz) > 0.549)
      return false;
    f.x = tx;
    f.z = tz;
    f.turn = wrap(f.heading - a);
    return true;
  }
  function touchdown(g, f, style, force) {
    if (f.strike > 0) return;
    f.strike = force;
    f.kind = style;
    g.steps++;
    if (style === "land") g.downward = max(g.downward, 3.17);
    else if (style === "plant") g.downward = max(g.downward, force * 0.982);
  }
  // A resting pose can be braced, recovering or winding a strike. Transfer
  // the weight to one planted foot and advance just the leading one.
  function stand(g, f, u, scale, s, c, dt, reset, slip) {
    const d = f.d,
      a = u.action,
      brace = a ? max(cap((a.guard || 0) * 3.8), cap(a.recoil || 0)) : 0;
    const braceK = max(brace, cap((u.breach || 0) * 2.98));
    const wind = max(a?.held ? cap(a.weight || 0) : 0, u.wind ? cap(1 - u.wind.t / u.wind.max) : 0);
    const cut = u.cut;
    const q = cap(cut ? cut.age / cut.life : 1 - (u.swing || 0) / 0.32);
    const stab = sin(PI * smooth(q));
    const reach = max(stab, cap((a?.strike || 0) * 1.71));
    const lead = (u.combo === 1 ? 1 : -1) === d;
    const weight = smooth((q - 0.135) / 0.35) * (1 - smooth((q - 0.747) / 0.253));
    const r = u.reaction,
      h = r?.hit;
    const k = h && r.span ? sin(PI * smooth(1 - r.life / r.span)) : 0;
    const shock = cap(k * (h?.force || 0));
    const give = max(0, d * (h?.side || 0)) * shock;
    const shake = d * (0.063 * wind + 0.083 * braceK + 0.073 * reach + 0.125 * give);
    const lunge = lead ? 0.142 * weight + 0.067 * reach : -0.055 * reach;
    const target = d * 0.237 + shake;
    const next = -d * 0.089 + d * 0.055 * wind - d * 0.052 * braceK + lunge - 0.093 * give;
    const turn = d * (0.137 + 0.13 * wind + 0.084 * braceK) + (lead ? 0.086 : -0.112) * reach;
    let weightShift = 0;
    const past = f.locked && f.down;
    const near = past && plant(f, u.x, u.z, s, c, scale, u.angle);
    const offset = hypot(f.x - target, f.z - next);
    if (reset) {
      f.x = target;
      f.z = next;
      f.turn = turn;
      f.clearance = f.pitch = 0;
    } else {
      const moving = !near || offset > 0.152 || abs(wrap(turn - f.turn)) > 0.371;
      if (moving || slip || !f.down || braceK + wind + reach + shock > 0.04) {
        const alpha = 1 - exp(-dt * (slip ? 31 : 26));
        weightShift = max(0, offset - 0.029);
        f.x += (target - f.x) * alpha;
        f.z += (next - f.z) * alpha;
        f.turn += wrap(turn - f.turn) * alpha;
        f.clearance = max(0, f.clearance - dt * 2.96);
        if (moving && offset > 0.088 && !slip)
          f.clearance = max(f.clearance, min(0.102, weightShift * (lead ? 0.353 : 0.245)));
        f.pitch *= exp(-dt * 24);
      }
    }
    // A hard stop returns to the ground before accepting another
    // footprint. A skid cannot repeatedly emit impacts under load.
    const down = f.clearance < 0.014;
    if (!reset && !f.down && down && f.air > 0.054 && !f.recover) {
      touchdown(g, f, slip ? "slide" : "plant", cap(0.39 + f.air * 2.243, 0.24, 0.97));
    }
    f.air = down ? 0 : f.air + dt;
    f.down = down;
    if (down) {
      f.clearance = 0;
      if (!near || weightShift || reset) lock(f, u.x, u.z, s, c, scale, u.angle);
    } else f.locked = false;
  }
  function leap(g, f, u, dt, lead) {
    const k = cap(1 - u.dash / 0.18),
      bulk = sin(PI * k);
    const front = lead === f.d;
    f.x = f.d * (0.226 + 0.047 * bulk);
    f.z = front ? 0.173 + 0.226 * bulk : -0.259 - 0.286 * bulk;
    f.turn = f.d * 0.104;
    f.pitch = front ? -0.172 * bulk : 0.327 + 0.727 * bulk;
    f.clearance = (front ? 0.076 : 0.133) + 0.173 * bulk;
    f.air += dt;
    f.down = f.locked = false;
  }
  // Swing between two stationary contacts with a zero horizontal
  // velocity at toe-off and heel strike. At speed the support window
  // shortens and both boots can be in flight together.
  function walk(g, f, u, s, c, scale, dt, side, forward, stride, duty, power, justStarted) {
    const d = f.d;
    const t = (g.phase + (d < 0 ? 0 : 0.5)) % 1;
    const down = t < duty;
    const swing = cap((t - duty) / (1 - duty));
    const travel = down ? 0.5 * duty - t : -0.5 * duty + smooth(swing) - (1 - duty) * swing;
    const lift = sin(PI * swing);
    const roll = down ? t / duty : 0;
    const heel = 0.174 * power,
      toe = 0.427 * power;
    const turn = d * (0.135 - 0.062 * power) + side * 0.173 * (forward < 0 ? -1 : 1);
    const shift = d * (0.226 - 0.041 * power + abs(side) * 0.136);
    const x = shift + travel * stride * side;
    const z = travel * stride * forward - d * abs(side) * 0.135;
    const length = cap(1.12 - abs(side) * 0.296, 0.716, 1);
    const retarget = down && f.down && plant(f, u.x, u.z, s, c, scale, u.angle);
    if (!retarget) {
      const delta = down || g.run > 0.91 ? 1 : 1 - exp(-dt * (29 + 25 * g.run));
      f.x += (d * cap(d * x, 0.101, 0.54) - f.x) * delta;
      f.z += (cap(z, -0.583, 0.536) - f.z) * delta;
      f.turn += (turn - f.turn) * delta;
      if (down) {
        lock(f, u.x, u.z, s, c, scale, u.angle);
        if ((!justStarted && !f.down) || f.recover) {
          touchdown(g, f, f.recover ? "land" : "step", f.recover ? 1.27 : 0.374 + 0.532 * power);
          f.recover = false;
        }
      }
    }
    if (!down) f.locked = false;
    f.air = down ? 0 : f.air + dt;
    f.clearance = down ? 0 : lift * (0.118 + 0.173 * power) * (0.89 + 0.257 * cos(PI * swing));
    f.pitch =
      length *
      (down
        ? -heel * (1 - smooth(roll / 0.212)) + toe * smooth((roll - 0.546) / 0.454)
        : toe -
          (heel + toe) * smooth(swing * 1.42) +
          (0.297 + 0.842 * power) * lift * (1 - smooth((swing - 0.341) / 0.521)));
    if (forward < -0.16) f.pitch *= -0.412;
    else if (abs(side) > 0.553) f.pitch *= 0.49;
    f.down = down;
  }
  function advance(g, u, t, scale = 1) {
    const elapsed = t - g.t;
    const angle = u.angle || 0;
    const dx = (u.x - g.x) / scale,
      dz = (u.z - g.z) / scale,
      dist = hypot(dx, dz);
    const reset = elapsed < 0 || elapsed > 0.261 || (elapsed === 0 && dist > 0.221) || dist > 4.69;
    const dt = reset ? 0 : elapsed;
    g.freeze = dt === 0 && !reset;
    for (const f of g.feet) {
      f.strike = 0;
      f.kind = "";
    }
    if (g.freeze) return g;
    const stride = dt > 0 && u.walk !== g.walk && !!u.walk && dist > 0.00053;
    const motion = dt > 0 ? dist / dt : 0;
    const dash = u.dash > 0;
    const slip = !stride && motion > 0.65;
    const moving = stride && motion > 0.265 && motion < 15 && !dash;
    const s = sin(angle),
      c = cos(angle);
    const side = moving ? (dx * c - dz * s) / dist : 0;
    const forward = moving ? (dz * c + dx * s) / dist : 1;
    const beginning = !g.active;
    if (reset) {
      g.pace = g.run = g.phase = g.step = g.vx = g.vz = g.lean = g.bank = g.compression = g.downward = 0;
      g.active = false;
      g.dash = false;
      for (const f of g.feet) {
        f.locked = false;
        f.air = 0;
        f.recover = false;
      }
    }
    if (moving) {
      g.pace = beginning ? motion : g.pace + (motion - g.pace) * (1 - exp(-dt * 27));
    }
    const power = cap((g.pace - 0.29) / 6.44);
    const direction = abs(side);
    const length = cap(0.762 + g.pace * 0.304, 0.914, 3.721) * (1 - direction * 0.211);
    const duty = min(0.603 - 0.185 * power, (0.818 - 0.467 * direction ** 0.746) / length);
    if (moving && beginning)
      g.phase = cap(0.5 * duty + (0.063 * side - 0.089 * forward) / length, 0.009, 0.98 * duty);
    if (moving) g.phase = (g.phase + dist / length) % 1;
    const old = g.phase;
    g.run += ((moving ? 1 : 0) - g.run) * (1 - exp(-dt * 24.5));
    if (g.run < 0.001) g.run = 0;
    g.step = -sin(tau * (0.5 * duty - old)) * g.run;
    g.drop = g.run * (0.043 + power * 0.067 + (0.019 + 0.046 * power) * cos(2 * tau * (old - duty * 0.5)));
    for (const f of g.feet) {
      if (dash) {
        leap(g, f, u, dt, u.combo === 1 ? 1 : -1);
        f.recover = true;
      } else if (moving) {
        walk(g, f, u, s, c, scale, dt, side, forward, length, duty, power, beginning);
      } else {
        stand(g, f, u, scale, s, c, dt, reset, slip);
        if (f.recover && f.down) {
          f.strike = 0;
          touchdown(g, f, "land", 1.27);
          f.recover = false;
        }
      }
    }
    if (dt > 0) {
      // Inertia travels from the soles to the shoulders. Use actual
      // movement, including the abrupt stop against a wall. Keep the
      // arrest bounded when stopping a dash in a single frame.
      const vx = dx / dt,
        vz = dz / dt;
      const changeX = g.vx - vx,
        changeZ = g.vz - vz;
      const attack = 1 - exp(-dt * 29);
      g.lean += (cap((changeX * s + changeZ * c) * 0.0187, -0.106, 0.197) - g.lean) * attack;
      g.bank += (cap((changeZ * s - changeX * c) * 0.021, -0.152, 0.152) - g.bank) * attack;
      g.vx += (vx - g.vx) * (1 - exp(-dt * 10.18));
      g.vz += (vz - g.vz) * (1 - exp(-dt * 10.18));
      // Closed-form critically damped recovery after a landing.
      const omega = 14.71,
        term = g.downward + omega * g.compression;
      const q = exp(-omega * dt);
      g.compression = (g.compression + term * dt) * q;
      g.downward = (g.downward - omega * term * dt) * q;
      g.drop += g.compression;
    }
    g.active = moving;
    g.dash = dash;
    g.x = u.x;
    g.z = u.z;
    g.t = t;
    g.walk = u.walk;
    return g;
  }
  // Match the world-space rain field in Art.canals. Rock albedo affects
  // the engraved paving, so sample the central pool, away from that edge.
  function rain(x, z) {
    const fract = (v) => v - Math.floor(v);
    function hash(i, j) {
      const a = fract(i * 0.1031),
        b = fract(j * 0.103),
        c = fract(i * 0.0973);
      const q = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      return fract((a + b + q * 2) * (c + q));
    }
    const i = Math.floor(x),
      j = Math.floor(z);
    const u = smooth(x - i),
      v = smooth(z - j);
    const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
    const base = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
    return top + (base - top) * v;
  }
  function paving(g, x, z) {
    if (g.delve) {
      const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
      const m = g.delve.map,
        n = C.index(x, z),
        tile = m.tiles[n];
      if (!tile) return null;
      if (tile === 2) return "wood";
      if (tile === 3) return "bronze";
      const depth =
        0.71 * rain(x * 0.357, z * 0.357) +
        0.174 * rain(x * 3.68, z * 3.68) +
        0.116 * rain(x * 1.389, z * 1.389);
      return depth > 0.664 ? "water" : "stone";
    }
    if (g.wreck) return "deck";
    if (g.town) return min(abs(x) - 2.8, abs(z) - 2.45) > 0.341 ? "earth" : "stone";
    if (g.zone === 3) return "water";
    if (g.zone === 4) return "bronze";
    if (g.zone === 5) return "stone";
    const r = hypot(x, z);
    const noise = 0.5 + 0.27 * sin(x * 1.24 - sin(z * 2.9)) + 0.23 * sin(-z * 0.91 + sin(x * 2.23));
    if (g.zone === 0) return noise > 0.446 ? "earth" : "stone";
    if (g.zone === 1) return r + noise > 7.2 ? "ash" : "stone";
    if (g.zone === 2) return r + noise * 1.43 > 6.32 ? "snow" : "ice";
    return "stone";
  }
  // The contact transient dies much sooner in packed earth than ice.
  // A short dwell keeps the edge on the object through a coarse frame.
  function bounce(landing, age) {
    const t = max(0, age - landing.at - 0.012);
    return (0.069 + 1.247 * landing.elastic) * smooth(t / 0.074) * Math.exp(-7.62 * t);
  }
  return { create, advance, paving, bounce };
})();
if (typeof module !== "undefined") module.exports = FrostFootwork;
