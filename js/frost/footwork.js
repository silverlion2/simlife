"use strict";
// Distances are metres in a character's unscaled frame. A footprint is
// stored in world space during stance, while swing targets are relative
// to the hips. Input alone never drives the cycle.
const FrostFootwork = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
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
      bearing: 0,
      hip: 0,
      swivel: null,
      catch: null,
      nextCatch: 0,
      carry: 0,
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
        scuff: null,
        braced: false,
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
  // The support shoe sticks until the ankle would overextend. Once the
  // body has carried it past that point only the excess travel leaves
  // a scrape. Measure travel from the previous world anchor, never dt*v.
  function hold(f, u, s, c, scale, dt, r) {
    const x = f.stampX,
      z = f.stampZ;
    const last = f.locked && f.down;
    const tx = last ? ((x - u.x) * c - (z - u.z) * s) / scale : f.x;
    const tz = last ? ((z - u.z) * c + (x - u.x) * s) / scale : f.z;
    const away = cap(tx * f.d, 0.141, 0.452);
    const room = Math.sqrt(max(0.025, 0.422 ** 2 - (away - 0.212) ** 2));
    f.x = f.d * away;
    f.z = cap(tz, -room, room);
    f.turn = last ? cap(wrap(f.heading - u.angle), -0.412, 0.412) : f.turn;
    f.down = true;
    f.clearance = f.air = 0;
    lock(f, u.x, u.z, s, c, scale, u.angle);
    const slipX = f.stampX - x,
      slipZ = f.stampZ - z;
    const d = hypot(slipX, slipZ);
    if (last && d > 0.001 * scale && dt > 0) {
      const speed = d / (dt * scale);
      const dot = (slipX * r.dx + slipZ * r.dz) / d;
      if (speed > 0.166 && dot > 0.43) {
        f.scuff = { id: r.id, x, z, dx: slipX, dz: slipZ, speed };
        f.pitch +=
          (cap(((slipX * s + slipZ * c) / (dt * scale)) * -0.041, -0.136, 0.179) - f.pitch) *
          (1 - exp(-dt * 62));
        return;
      }
    }
    f.pitch *= exp(-dt * 36);
  }
  function reachStep(f, r, k, first, u, s, c, scale) {
    const swing = sin(PI * k),
      alpha = smooth(k);
    const lateral = cap((r.dx * c - r.dz * s) * f.d, -0.217, 1);
    const z = r.dx * s + r.dz * c;
    const distance = first ? 0.104 + 0.182 * r.force : 0.032;
    const target = f.d * (0.244 + lateral * distance);
    const forward = -0.091 * f.d + distance * z;
    f.x = r.x + (target - r.x) * alpha;
    f.z = r.z + (forward - r.z) * alpha;
    f.turn = r.turn + wrap(f.d * (0.143 + 0.148 * lateral) - r.turn) * alpha;
    f.pitch = r.pitch * (1 - alpha) + swing * ((0.246 - 0.46 * k) * z + 0.057 * f.d);
    f.clearance = r.clearance * (1 - alpha) + swing * swing * (first ? 0.096 + 0.081 * r.force : 0.084);
    f.down = f.locked = false;
    if (k >= 1) {
      f.pitch = f.clearance = f.air = 0;
      f.down = true;
      lock(f, u.x, u.z, s, c, scale, u.angle);
    }
  }
  function lift(r, f) {
    r.x = f.x;
    r.z = f.z;
    r.pitch = f.pitch;
    r.turn = f.turn;
    r.clearance = f.clearance;
  }
  // One recovery step for a check, two for a full shove. Pick the leg
  // on the falling side, plant it, then free the first support. Velocity
  // alone cannot trigger a step when a wall cancels the displacement.
  function catchStep(g, u, dt, s, c, scale, dx, dz, moving) {
    const dist = hypot(dx, dz);
    const vx = u.knockX || 0,
      vz = u.knockZ || 0;
    const speed = hypot(vx, vz) / scale;
    const dot = vx * dx + vz * dz;
    let r = g.catch;
    if (
      !dt ||
      g.dash ||
      u.dash > 0 ||
      u.fall ||
      u.rush ||
      u.sweep ||
      u.hunt ||
      u.intent ||
      u.kind === 2 ||
      dt > 0.134 ||
      dist > 1.46 ||
      (moving && (!r || r.age > 0.102))
    ) {
      g.catch = null;
      return false;
    }
    if (!r) {
      if (speed < 0.79 || dist < dt * 2.67 || dot < dist * speed * scale * 0.6 || dist < 0.001) return false;
      // Recover the magnitude at the start of this sample from the
      // observed displacement and residual speed of a damped shove.
      const start = speed + dist * P.drag;
      if (start < 4.31) return false;
      const forward = dx * s + dz * c,
        side = dx * c - dz * s;
      const j = side - 0.28 * forward > 0 ? 1 : 0;
      const force = cap((start - 3.11) / 10.64, 0.164, 1);
      g.nextCatch++;
      r = g.catch = {
        age: 0,
        id: g.nextCatch,
        dx: dx / dist,
        dz: dz / dist,
        j,
        force,
        first: 0.139 + 0.058 * force,
        second: force > 0.336 ? 0.149 : 0,
        landed: false,
      };
      lift(r, g.feet[j]);
    }
    r.age += dt;
    const f = g.feet[r.j],
      b = g.feet[r.j ^ 1];
    if (!r.landed) {
      hold(b, u, s, c, scale, dt, r);
      const k = cap(r.age / r.first);
      reachStep(f, r, k, true, u, s, c, scale);
      f.air = k === 1 ? 0 : f.air + dt;
      if (k < 1) return true;
      r.landed = true;
      touchdown(g, f, "plant", 0.68 + 0.54 * r.force);
      f.braced = b.braced = true;
      if (!r.second) {
        g.catch = null;
        return true;
      }
      lift(r, b);
      // Keep the supporting shoe down for the contact sample, then
      // release it. A scrape must end on the floor, even at 24 Hz.
      return true;
    } else hold(f, u, s, c, scale, dt, r);
    const k = cap((r.age - r.first) / r.second);
    reachStep(b, r, k, false, u, s, c, scale);
    b.air = k === 1 ? 0 : b.air + dt;
    if (k === 1) {
      touchdown(g, b, "plant", 0.394 + 0.31 * r.force);
      g.catch = null;
    }
    return true;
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
    // Keep the recovered stance until a new action or a turn actually
    // calls for a foot change. Never pay a second, phantom landing for
    // interpolating back to the default pose.
    if (
      f.braced &&
      near &&
      !reset &&
      !slip &&
      !f.recover &&
      !brace &&
      !cut &&
      !(u.wind || u.swing > 0 || a?.held || a?.strike > 0)
    ) {
      f.pitch *= exp(-dt * 31);
      return;
    }
    f.braced = false;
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
  // A planted sentry changes feet during a turn. Its support shoe stays at
  // a fixed world position. Advancing the other shoe slightly beyond the
  // hips gives the body room to turn over it on the following step.
  function swivel(g, u, s, c, scale, dt) {
    const a = u.angle;
    const omega = wrap(a - g.bearing) / dt;
    let p = g.swivel;
    if (!p) {
      if (abs(omega) < 0.317 || g.feet.some((f) => !f.locked || !f.down)) return false;
      const i = omega > 0 ? 0 : 1;
      const offset = (j) => wrap(a + g.feet[j].d * 0.137 - g.feet[j].heading);
      const first = offset(i) * Math.sign(omega),
        other = offset(1 - i) * Math.sign(omega);
      const j = other > first + 0.006 ? 1 - i : i;
      if (max(first, other) < 0.126) return false;
      const f = g.feet[j];
      const span = cap(0.521 / min(5.05, abs(omega) + 1.251), 0.1, 0.148);
      const duration = dt >= 0.067 ? max(0.106, min(0.158, 0.569 / abs(omega))) : span;
      p = g.swivel = { index: j, age: g.carry, duration, x: f.stampX, z: f.stampZ, heading: f.heading };
    }
    const f = g.feet[p.index],
      base = g.feet[1 - p.index];
    const bx = (base.stampX - u.x) / scale,
      bz = (base.stampZ - u.z) / scale;
    const x = bx * c - bz * s,
      z = bz * c + bx * s;
    if (
      !base.locked ||
      x * base.d < 0.062 ||
      hypot(x - 0.214 * base.d, z) > 0.45 ||
      abs(wrap(base.heading - a)) > 1.2
    )
      return false;
    base.x = x;
    base.z = z;
    base.turn = wrap(base.heading - a);
    base.pitch = base.clearance = 0;
    const t = cap((p.age += dt) / p.duration),
      w = smooth(t);
    const reach = cap(omega * p.duration * (1.514 - t), -0.825, 0.825);
    const angle = a + reach;
    const fs = sin(angle),
      fc = cos(angle);
    const tx = u.x + f.d * scale * (0.237 * fc - 0.089 * fs);
    const tz = u.z + f.d * scale * (-0.237 * fs - 0.089 * fc);
    const dx = (p.x + (tx - p.x) * w - u.x) / scale;
    const dz = (p.z + (tz - p.z) * w - u.z) / scale;
    const lift = sin(t * PI);
    f.x = cap((dx * c - dz * s) * f.d, 0.105, 0.423) * f.d;
    f.z = dz * c + dx * s;
    f.turn = wrap(p.heading + wrap(angle + f.d * 0.137 - p.heading) * w - a);
    f.pitch = 0.106 * lift * cos(t * PI);
    f.clearance = 0.077 * lift;
    f.down = f.locked = t >= 1;
    f.air = f.down ? 0 : p.age;
    if (f.down) {
      lock(f, u.x, u.z, s, c, scale, a);
      touchdown(g, f, "plant", 0.472);
      g.carry = max(0, p.age - p.duration);
      g.swivel = null;
    }
    g.drop += 0.018 * lift;
    g.hip += base.d * 0.031 * lift;
    return true;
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
      f.scuff = null;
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
    g.hip = 0;
    const catching = catchStep(g, u, dt, s, c, scale, dx, dz, moving);
    const turning = !!(
      !catching &&
      u.squad &&
      !u.wind &&
      !moving &&
      !dash &&
      !slip &&
      !(u.stun > 0 || u.swing > 0 || u.reaction || u.buckler?.lift > 0) &&
      dt > 0 &&
      dt < 0.134 &&
      motion < 0.29 &&
      swivel(g, u, s, c, scale, dt)
    );
    g.bearing = angle;
    if (!turning) {
      g.swivel = null;
      g.carry = 0;
    }
    for (const f of g.feet) {
      if (!catching && (turning || reset || moving || dash)) f.braced = false;
      if (turning || catching) continue;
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
