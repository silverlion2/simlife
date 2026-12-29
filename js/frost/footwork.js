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
      duty: 0,
      bearing: 0,
      hip: 0,
      swivel: null,
      catch: null,
      settle: null,
      redirect: null,
      shortStep: 0,
      driveTime: 0,
      brakeTime: 0,
      braking: 0,
      launch: 0,
      brake: 0,
      absorb: 0,
      push: 0,
      stanceLoad: 0, // +1 over the left foot (d = -1), -1 over the right.
      nextCatch: 0,
      flinch: 0,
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
        start: null,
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
    if (first && r.withdraw) {
      f.clearance += 0.08 * swing * swing;
      f.pitch -= 0.164 * swing;
    }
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
      const start = speed + dist * (u.bootDrag || P.drag);
      if (start < 4.31) return false;
      const forward = dx * s + dz * c,
        side = dx * c - dz * s;
      const leg = u.reaction?.hit?.fang?.leg;
      const j = leg ? +(leg > 0) : side - 0.28 * forward > 0 ? 1 : 0;
      const force = cap((start - 3.11) / 10.64, 0.164, 1);
      g.nextCatch++;
      r = g.catch = {
        age: 0,
        id: g.nextCatch,
        withdraw: !!leg,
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
      brace = a ? max(cap((a.guard || 0) * 3.8), cap(a.recoil || 0), cap(a.ease || 0)) : 0;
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
      !g.flinch &&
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
    // A trapped boot lifts clear of the bite, with the sole on the
    // other side bearing the weight. Never add a second recovery step
    // if knockback is already moving the feet.
    if (g.flinch * d > 0 && !slip) {
      f.clearance = max(f.clearance, abs(g.flinch) * 0.141);
      f.pitch = -abs(g.flinch) * 0.181;
    }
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
  // Load, then extend the supporting leg. The toe is still pushing as
  // the other heel comes through. Keep the pressure signals tied to
  // actual distance and contact; an input held at a wall has no cycle.
  function transfer(g, moving, dt, power, dx, dz, settling) {
    const pace = 0.29 + 0.71 * power;
    const t = g.phase % 0.5;
    const mid = g.duty * 0.5;
    const roll = t / g.duty;
    const load = smooth(roll / 0.372) * smooth((0.982 - roll) / 0.61);
    const toe = smooth((roll - 0.473) / 0.398) * smooth((1.136 - roll) / 0.265);
    const k = cos(tau * (g.phase - mid));
    g.driveTime = moving ? min(0.226, g.driveTime + dt) : 0;
    g.launch = pace * smooth(g.driveTime / 0.053) * smooth((0.226 - g.driveTime) / 0.173);
    // Detect a reversal even when speed is unchanged. The old velocity
    // is still available here; the locomotion filter updates last.
    const v = hypot(g.vx, g.vz);
    const stopping = settling && g.active;
    const corner = moving && g.active && v > 0.57 && (g.redirect || dx * g.vx + dz * g.vz < 0);
    if (stopping || (corner && !g.braking)) {
      g.brakeTime = 0;
      g.braking = cap(v / 5.87);
    }
    g.brakeTime = min(0.239, g.brakeTime + dt);
    if (g.brakeTime >= 0.239 || !dt || !(moving || settling)) g.braking = 0;
    g.brake = g.braking * smooth(g.brakeTime / 0.067) * smooth((0.239 - g.brakeTime) / 0.172);
    g.absorb = pace * load * g.run;
    g.push = pace * toe * g.run;
    if (settling) return;
    g.stanceLoad = k * g.run;
    // Start over the planted boot without immediately assuming the
    // full running crouch. Cushion a forward strike before toe-off.
    const enter = moving ? smooth(g.driveTime / 0.092) : 1;
    const height = 0.031 + 0.028 * power + (0.041 + 0.046 * power) * k * k + 0.014 * load;
    const stride = height + (0.094 - height) * g.brake * 0.647;
    // Stay low across the shortened transfer. Rising with the normal
    // stride would straighten the arriving knee just as the heel lands.
    const cushion = g.shortStep > 0
      ? 0.035 * smooth(g.shortStep / 0.31) * smooth((1 - g.shortStep) / 0.41) * (1 - k * k)
      : 0;
    g.drop = (stride + cushion) * g.run * (0.36 + 0.64 * enter) + 0.038 * g.launch + 0.046 * g.brake;
  }
  // Stop on the boot already bearing weight. If stopped in flight,
  // finish the incoming heel strike first, then gather the other leg.
  // Capture once per stop. Repeatedly easing both legs to the default
  // guard would pull both feet off the ground at the very same time.
  function stop(g, u, s, c, scale, dt) {
    if (!g.settle) {
      const [left, right] = g.feet;
      const incoming = +(g.phase < 0.5);
      let j = incoming;
      if (left.down && right.down) j = 1 - incoming;
      else if (left.down || right.down) j = +right.down;
      const lead = g.feet[j];
      const side = (g.vx * c - g.vz * s) / max(0.01, g.pace);
      const forward = (g.vx * s + g.vz * c) / max(0.01, g.pace);
      const along = side * lead.x + forward * lead.z;
      const force = cap(g.pace / 6.13);
      const landing = lead.down ? 0 : 0.019 + 0.026 * cap(lead.clearance / 0.178);
      const travel = (along < -0.048 ? 1 : -1) * (0.123 + 0.044 * force);
      const legs = g.feet.map((f) => {
        const first = f === lead;
        const duration = first ? landing : landing + 0.106 + 0.039 * force;
        const x = f.d * 0.237 + side * travel;
        const z = -f.d * 0.039 + forward * travel;
        return {
          x: f.x,
          z: f.z,
          pitch: f.pitch,
          turn: f.turn,
          clearance: f.clearance,
          tx: first ? f.x : f.d * cap(f.d * x, 0.155, 0.357),
          tz: first ? cap(f.z, -0.422, 0.422) : z,
          duration,
        };
      });
      const height = max(0, g.drop - g.compression);
      const crouch = max(0.065 + 0.047 * force, min(height + 0.006, 0.151));
      g.settle = { j, legs, age: 0, landing, height, crouch, support: g.stanceLoad };
    }
    const r = g.settle;
    r.age += dt;
    const load = smooth((r.age - r.landing) / 0.053);
    const release = smooth((r.age - r.landing - 0.063) / 0.139);
    // Don't pop up with the fading arm swing. Let the incoming foot
    // take the weight before the belt rises back into guard.
    const fold = smooth(r.age / (r.landing + 0.058));
    g.drop = (r.height + (r.crouch - r.height) * fold) * (1 - release);
    g.stanceLoad = (r.support * (1 - load) - g.feet[r.j].d * load) * (1 - release);
    g.absorb = max(g.absorb, g.brake * load);
    for (let i = 0; i < 2; i++) {
      const f = g.feet[i],
        p = r.legs[i];
      f.braced = true;
      if (f.down) {
        plant(f, u.x, u.z, s, c, scale, u.angle);
        f.pitch *= exp(-dt * 21);
        continue;
      }
      const first = i === r.j;
      const t = cap(r.age / p.duration);
      const h = smooth(t);
      f.x = p.x + (p.tx - p.x) * h;
      f.z = p.z + (p.tz - p.z) * h;
      f.turn = p.turn + (0.138 * f.d - p.turn) * h;
      f.pitch = p.pitch * (1 - smooth(t * (first ? 0.741 : 1.127)));
      f.clearance = p.clearance * (1 - h) + (first ? 0 : 0.064 * sin(PI * t) ** 2);
      f.air += dt;
      if (t >= 1) {
        f.down = true;
        f.clearance = 0;
        lock(f, u.x, u.z, s, c, scale, u.angle);
        if (f.air > 0.054) touchdown(g, f, "plant", first ? 0.69 + 0.31 * g.braking : 0.433);
        f.air = 0;
      }
    }
    if (r.age > r.landing + 0.239) g.settle = null;
  }
  // Swing between two stationary contacts with zero horizontal
  // velocity at toe-off and heel strike. The first stride is shorter:
  // interpolate from the actual rear foot to the first future print.
  function walk(g, f, u, s, c, scale, dt, side, forward, stride, duty, power, justStarted) {
    const d = f.d;
    const t = (g.phase + (d < 0 ? 0 : 0.5)) % 1;
    const down = t < duty;
    const swing = cap((t - duty) / (1 - duty));
    const travel = down ? 0.5 * duty - t : -0.5 * duty + smooth(swing) - (1 - duty) * swing;
    const lift = sin(PI * swing);
    const roll = down ? t / duty : 0;
    const heel = 0.045 + 0.151 * power,
      toe = 0.078 + 0.385 * power;
    const turn = d * (0.135 - 0.062 * power) + side * 0.173 * (forward < 0 ? -1 : 1);
    const shift = d * (0.226 - 0.041 * power + abs(side) * 0.136);
    const stagger = -d * abs(side) * 0.135;
    const x = shift + travel * stride * side;
    const z = travel * stride * forward + stagger;
    // Roll heel-to-ball when travelling forward. A retreat lands on
    // the toe instead; blend continuously through a lateral step.
    const rollWeight = 0.414 + 0.586 * smooth(forward / 0.89) - 0.827 * smooth(-forward / 0.864);
    if (justStarted || down) f.start = null;
    if (justStarted && !down && d > 0 && !f.recover) {
      const at = t - hypot(u.x - g.x, u.z - g.z) / (scale * stride);
      if (at > duty) {
        f.start = {
          at,
          x: g.x + scale * (f.x * c + f.z * s),
          z: g.z + scale * (f.z * c - f.x * s),
          turn: f.turn,
          pitch: f.pitch,
          clearance: f.clearance,
        };
      }
    }
    const r = f.start;
    if (r) {
      const t0 = cap((t - r.at) / (1 - r.at));
      const step = smooth(t0), arc = sin(PI * t0) ** 2;
      const dx = (r.x - u.x) / scale, dz = (r.z - u.z) / scale;
      const path = stride * (0.5 * duty + 1 - t);
      const tx = (dx * c - dz * s) * (1 - step) + (shift + side * path) * step;
      const tz = (dz * c + dx * s) * (1 - step) + (stagger + forward * path) * step;
      f.x = d * cap(d * tx, 0.101, 0.54);
      f.z = cap(tz, -0.583, 0.536);
      f.turn = r.turn + (turn - r.turn) * step;
      const curl = (0.146 + 0.19 * power) * arc * (1 - smooth((t0 - 0.256) / 0.455));
      f.pitch = r.pitch * (1 - step) + rollWeight * (curl - heel * smooth((t0 - 0.437) / 0.42));
      f.clearance = r.clearance * (1 - step) + (0.085 + 0.079 * power) * arc;
    } else {
      if (!(down && f.down && plant(f, u.x, u.z, s, c, scale, u.angle))) {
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
      // First fold the heel up behind the knee, then drive the knee
      // through and open the shin for the next heel strike.
      const knee = power * max(0, forward) * smooth((swing - 0.327) / 0.251) * smooth((0.82 - swing) / 0.242);
      f.clearance = down ? 0 : lift * (0.121 + 0.128 * power) * (0.825 + 0.063 * cos(PI * swing)) + 0.043 * knee;
      f.pitch = rollWeight * (down
        ? -heel * (1 - smooth(roll / 0.273)) + toe * smooth((roll - 0.363) / 0.637)
        : toe - (heel + toe) * smooth(swing * 1.313) +
          (0.236 + 0.813 * power) * lift * (1 - smooth((swing - 0.271) / 0.467)));
    }
    if (!down) {
      f.locked = false;
      if (g.redirect) {
        const r = g.redirect;
        f.clearance = max(f.clearance, 0.098 * sin(PI * r.age / r.span));
      }
    }
    f.air = down ? 0 : f.air + dt;
    f.down = down;
  }
  function advance(g, u, t, scale = 1, paved = false) {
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
      g.settle = null;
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
    g.duty = duty;
    if (moving && beginning)
      g.phase = cap(0.5 * duty + (0.063 * side - 0.089 * forward) / length, 0.009, 0.98 * duty);
    if (!moving || beginning) {
      g.redirect = null;
      g.shortStep = 0;
    }
    // Cut a step when the travel direction changes suddenly. Keeping
    // the old stride would carry the pelvis beyond the supporting foot
    // before the incoming leg can reach the new line of travel.
    // Finish a committed transfer even if the input reverses again.
    if (
      moving && !beginning && !g.redirect && abs(wrap(angle - g.bearing)) > 0.798 &&
      !u.squad && !u.cut && !u.action && !u.wind && !(u.swing > 0) &&
      dx * g.vx + dz * g.vz < 0.413 * dist * hypot(g.vx, g.vz)
    ) {
      const remaining = 0.5 - g.phase % 0.5;
      const free = min(g.feet[0].air, g.feet[1].air);
      const travel = remaining * length / g.pace;
      const span = paved ? cap(travel, 0.087, 0.108) : min(cap(travel, 0.092, 0.108), max(0.074, 0.127 - free));
      g.redirect = { phase: g.phase, remaining, span, age: 0 };
    }
    if (g.redirect) {
      const r = g.redirect;
      r.age += dt;
      const t = cap(r.age / r.span);
      const shorten = !paved && power < 0.739;
      const progress = shorten ? t + 0.68 * (smooth(t) - t) : t;
      g.phase = (r.phase + r.remaining * progress + max(0, r.age - r.span) * motion / length) % 1;
      if (r.age >= r.span) {
        g.redirect = null;
        g.shortStep = shorten ? duty + 0.42 : 0;
      }
    } else if (moving) {
      // The first foot after a cutback lands closer to the hips.
      // A slow walker would outrun that short stance if it waited
      // a full step for the other leg. Fade back to the original cadence
      // over the next transfer. Town steps still obey their stair targets.
      const short = g.shortStep > 0
        ? 1.14 * smooth((0.739 - power) / 0.438) * smooth(g.shortStep / 0.65)
        : 0;
      const catchUp = paved ? 1 : 1 + 0.441 * g.brake * power + short;
      const step = (dist / length) * catchUp;
      g.shortStep = max(0, g.shortStep - step);
      g.phase = (g.phase + step) % 1;
    }
    g.run += ((moving ? 1 : 0) - g.run) * (1 - exp(-dt * 24.5));
    if (g.run < 0.001) g.run = 0;
    g.step = sin(tau * (g.phase - 0.5 * duty)) * g.run;
    const settling =
      dt > 0 && !moving && !dash && !slip && !g.dash && !g.catch && (g.active || !!g.settle) &&
      !u.wind && !u.cut && !u.action && !u.reaction && !u.intent && !u.rush && !u.fall && !u.change &&
      !(u.swing > 0 || u.stun > 0 || u.breach > 0 || u.buckler?.lift > 0) &&
      dist < 0.001 && abs(wrap(angle - g.bearing)) < 0.001 && !g.feet.some((f) => f.recover);
    if (!settling) g.settle = null;
    transfer(g, moving, dt, power, dx, dz, settling);
    g.hip = 0;
    const response = u.reaction;
    const fang = response?.hit?.fang;
    g.flinch = 0;
    if (fang?.leg && !u.fall && !dash && !moving) {
      const age = response.span - response.life;
      const weight = smooth((age - 0.016) / 0.083) * (1 - smooth((age - 0.111) / 0.141));
      g.flinch = fang.leg * weight * min(1, fang.load / (u.kind === 2 ? 2.73 : 1));
    }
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
    if (settling && !turning && !catching) stop(g, u, s, c, scale, dt);
    for (const f of g.feet) {
      if (!catching && (turning || reset || moving || dash)) f.braced = false;
      if (turning || catching || settling) continue;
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
  const { paving } = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  // The contact transient dies much sooner in packed earth than ice.
  // A short dwell keeps the edge on the object through a coarse frame.
  function bounce(landing, age) {
    const t = max(0, age - landing.at - 0.012);
    return (0.069 + 1.247 * landing.elastic) * smooth(t / 0.074) * Math.exp(-7.62 * t);
  }
  return { create, advance, paving, bounce };
})();
if (typeof module !== "undefined") module.exports = FrostFootwork;
