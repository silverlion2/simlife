"use strict";
// Analytic two-link IK. Build the contact profile from the equipped
// sabaton, including raised toe fittings. The sole can roll without
// shearing a rigid metal greave or touching combat hit detection.
Art.footing = (() => {
  const { T } = Art;
  const { sin, cos, sqrt, min, max, abs } = Math;
  const cap = (v, a, b) => min(b, max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  const a = new T.Vector3(),
    b = a.clone(),
    v = a.clone(),
    knee = a.clone(),
    y = a.clone(),
    x = a.clone(),
    z = a.clone();
  const frame = new T.Matrix4(),
    inv = new T.Matrix4(),
    spin = new T.Quaternion(),
    angles = new T.Euler();
  // Lower hull in each ankle's sagittal plane. Contact cost is constant
  // with respect to the tessellation of the boot.
  function rim(parts, ankle, sole = null) {
    const profile = [];
    inv.copy(ankle.matrixWorld).invert();
    for (const part of parts) {
      let n = part.joint;
      while (n && n !== ankle) n = n.parent;
      if (!n) continue;
      frame.multiplyMatrices(inv, part.joint.matrixWorld);
      const p = part.p;
      for (let i = 0; i < p.length; i += 3) {
        v.fromArray(p, i).applyMatrix4(frame);
        if (v.y < 0.019) profile.push([v.z, v.y]);
        if (sole && v.y < -0.061) sole.expandByPoint(v);
      }
    }
    const hull = [];
    profile.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const p of profile) {
      let n = hull.length;
      if (n && p[0] === hull[n - 1][0]) continue;
      while (n >= 2) {
        const a = hull[n - 2],
          b = hull[n - 1];
        if ((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0]) > 1e-9) break;
        hull.pop();
        n--;
      }
      hull.push(p);
    }
    return new Float32Array(hull.flat());
  }
  function fit(f, sole, margin = 0.011) {
    const s = sin(f.pitch),
      c = cos(f.pitch),
      ring = sole.rim;
    let height = 0,
      offset = 0;
    // Find the lowest vertex after the pitch. Translate around that
    // point to compensate for the horizontal displacement of the toe.
    for (let i = 0; i < ring.length; i += 2) {
      const z = ring[i],
        y = ring[i + 1],
        h = z * s - y * c;
      if (height < h) {
        height = h;
        offset = z * (1 - c) - y * s;
      }
    }
    const az = sin(f.turn),
      bz = cos(f.turn);
    sole.target.set(f.x + offset * az, height + f.clearance + margin, f.z + offset * bz);
    sole.contact = height;
    sole.tilt = f.pitch;
    sole.turn = f.turn;
  }
  // The world supplies the root's height. Only add the difference at
  // the final footprint, after pivots and stride limits. The tangent
  // rotation belongs to the visible pad and never changes gait events.
  const up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3(),
    bank = new T.Quaternion();
  function grade(actor, p, s, c, air = 0, root = actor.position) {
    const altitude = actor.userData.altitude;
    if (!altitude || actor.userData.paving || air >= 0.541) return null;
    const scale = actor.scale.y;
    const wx = root.x + scale * (c * p.x + s * p.z),
      wz = root.z + scale * (c * p.z - s * p.x);
    const weight = 1 - ease(cap((air - 0.164) / 0.377, 0, 1));
    const lift = ((altitude(wx, wz) - altitude(root.x, root.z)) * weight) / scale;
    // Sample across the pad, rather than snapping its angle to either
    // side of a triangle edge while the heel rolls over the ridge.
    const span = 0.146 * scale;
    const dx = (weight * (altitude(wx + span, wz) - altitude(wx - span, wz))) / (2 * span);
    const dz = (weight * (altitude(wx, wz + span) - altitude(wx, wz - span))) / (2 * span);
    normal.set(s * dz - c * dx, 1, -s * dx - c * dz);
    const length = normal.length();
    p.y += lift + max(0, p.y - air) * (length - 1);
    if (length === 1) return null;
    return bank.setFromUnitVectors(up, normal.multiplyScalar(1 / length));
  }

  // Conform the existing translucent draw, including the long shadows
  // of leaping quadrupeds. A single flat quad can cut through a crest.
  function shade(actor, mesh, origin) {
    const altitude = actor.userData.altitude;
    if (actor.userData.paving || (!altitude && !mesh.userData.onHill)) return;
    const geo = mesh.geometry;
    if (altitude && geo.parameters.widthSegments === 1) {
      const { width, height } = geo.parameters;
      // A returning hero reuses the denser grid on the town stairs.
      const hero = !!actor.userData.saddleRig;
      mesh.geometry = new T.PlaneGeometry(width, height, hero ? 10 : 4, hero ? 8 : 4);
      geo.dispose();
    }
    mesh.userData.onHill = !!altitude;
    mesh.userData.relief = null;
    const p = mesh.geometry.attributes.position;
    const { x, z } = origin ?? actor.position,
      scale = actor.scale.y;
    const s = sin(actor.rotation.y) * scale,
      c = cos(actor.rotation.y) * scale;
    const sr = sin(mesh.rotation.z),
      cr = cos(mesh.rotation.z);
    const h = altitude ? altitude(x, z) : 0;
    let dirty = false;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) * mesh.scale.x,
        b = p.getY(i) * mesh.scale.y;
      const u = mesh.position.x + cr * a - sr * b,
        v = mesh.position.z - sr * a - cr * b;
      const dy = altitude ? (altitude(x + c * u + s * v, z + c * v - s * u) - h) / scale : 0;
      if (abs(p.getZ(i) - dy) < 1e-6) continue;
      p.setZ(i, dy);
      dirty = true;
    }
    if (dirty) p.needsUpdate = true;
  }
  function bend(sole, hip, foot, turn, pole = 1, slope = null) {
    const { l1, l2, leg } = sole;
    v.subVectors(foot, hip);
    const dist = max(0.001, v.length());
    v.multiplyScalar(1 / dist);
    const reach = cap(dist, abs(l1 - l2) + 0.001, l1 + l2 - 0.0001);
    const along = (reach * reach + l1 * l1 - l2 * l2) / (2 * reach);
    // The pole vector points in the direction of the boot, opening
    // the knee outward a little at a wide guard.
    x.set(sin(turn), 0, cos(turn)).cross(v).normalize();
    z.crossVectors(v, x).normalize();
    knee
      .copy(hip)
      .addScaledVector(v, along)
      .addScaledVector(z, pole * sqrt(max(0, l1 * l1 - along * along)));
    y.subVectors(hip, knee).normalize();
    z.crossVectors(x, y);
    leg.thigh.quaternion.setFromRotationMatrix(frame.makeBasis(x, y, z));
    leg.shin.rotation.set(
      pole * Math.acos(cap((reach * reach - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)),
      0,
      0,
    );
    spin.copy(leg.thigh.quaternion).multiply(leg.shin.quaternion).invert();
    leg.ankle.quaternion.setFromEuler(angles.set(sole.tilt, sole.turn, 0, "YXZ"));
    if (slope) leg.ankle.quaternion.premultiply(slope);
    leg.ankle.quaternion.premultiply(spin);
  }
  // How much of the turn takes place at a full sprint. Keep the blend
  // continuous as a runner slows across the threshold into a walking cut.
  const sprint = (pace) => ease(cap((pace - 4.55) / 1.13, 0, 1));
  // The reticle and weapon can turn a half-circle in a single tick.
  // Let the pelvis and sabatons follow in their own time. Keep two
  // separate poses: the gait planner owns timing, footfalls and torso
  // height; the visible feet own the IK solution and printed marks.
  function pivot(actor, soles, state, load) {
    const plan = state.feet,
      shown = plan.map((f) => ({ ...f }));
    const wrap = (q) => Math.atan2(sin(q), cos(q));
    const quarter = Math.PI / 2;
    let scale = actor.scale.y,
      driveX = 0,
      driveZ = 0;
    let switchLead = false,
      firstPush = false,
      release = false;
    let dt = 0,
      time = 0,
      yaw = 0,
      heading = 0,
      s = 0,
      c = 1;

    function advance(u, t, angle = u.angle || 0) {
      for (const p of soles) {
        if (u.fall && state.t !== -Infinity)
          p.lastHip = time || !p.leg.thigh.position.equals(p.hip) ? p.leg.thigh.position.clone() : null;
        p.leg.thigh.position.copy(p.hip);
      }
      state.feet = plan;
      if (u.fall) {
        state.t = -Infinity;
        state.freeze = true;
        for (const f of plan) f.strike = 0;
        return null;
      }
      dt = t - state.t;
      scale = actor.scale.y;
      const dx = u.x - state.x,
        dz = u.z - state.z,
        moving = state.active;
      FrostFootwork.advance(state, u, t, scale, !!actor.userData.paving);
      // In town the stride planner samples a future stair before the
      // body has finished turning. Keep that planned footprint in world
      // space and express it in the displayed frame just before the IK.
      if (actor.userData.paving) angle = u.angle || 0;
      // Use the unmodified gait to schedule contacts. Refit both soles
      // around the displayed pelvis while it is catching up to the turn.
      const arc = abs(wrap(angle - heading));
      s = sin(angle);
      c = cos(angle);
      // A teleport, a prepared pivot and the dedicated stagger reactions
      // each specify a complete stance. Never carry a previous step in.
      const reset =
        u.pierRelax != null ||
        dt < 0 ||
        dt > 0.153 ||
        Math.hypot(dx, dz) > 1.62 * scale ||
        (!dt && !state.freeze);
      if (reset) {
        settled = false;
        crossing.fill(0);
        swivel = step = null;
        load.at = -Infinity;
        load.rush = false;
      }
      if (reset || state.catch || state.swivel || state.flinch) {
        switchLead = firstPush = release = false;
        yaw = angle;
        time = 0;
      } else if (!state.freeze) {
        const snap = arc > max(0.171, dt * 9.43) || abs(wrap((u.angle || 0) - angle)) > 0.018;
        // A dash carries both boots. Otherwise retain world anchors and
        // unweight the sole before the foot swings around its support.
        driveX = state.dash ? dx : 0;
        driveZ = state.dash ? dz : 0;
        if (state.dash) time = 0.144;
        else if (moving && !state.active && time) time = max(time, 0.172);
        else if (snap || (actor.userData.paving && !moving && state.active)) time = 0.247;
        else time = max(0, time - dt);
        // While braking, the planned step can run out of reach just
        // before toe-off. Bleed the correction into the air phase.
        if (!time && moving && state.active) {
          for (let i = 0; i < 2; i++) {
            const f = plan[i],
              p = soles[i];
            if (
              f.down &&
              p.down &&
              !f.strike &&
              Math.hypot(f.stampX - p.plantX, f.stampZ - p.plantZ) > 0.001 * scale
            )
              time = 0.116;
          }
        }
        const reversing = moving && state.active && state.braking && !actor.userData.paving;
        // Free the old toe just before the corrective step comes
        // down. On the last part of an about-face the knees can now
        // swing into the new lane without forcing the boots across.
        const pivot = state.redirect;
        const error = wrap((u.angle || 0) - angle);
        release = reversing && pivot && pivot.span - pivot.age < 0.053 && abs(error) > 0.89;
        const following = actor.userData.paving || !state.active ? 11.34 : 9.44;
        const pivotRate = reversing ? (release ? 23.84 : 16.29) : following;
        const anticipate = reversing ? cap(error * 0.684, -0.68, 0.68) : 0;
        const turn = yaw + cap(wrap(angle + anticipate - yaw), -dt * pivotRate, dt * pivotRate);
        yaw = time ? angle + cap(wrap(turn - angle), -quarter, quarter) : angle;
        if (snap && arc > 2.5) {
          // For an about-face choose the arc that avoids crossing legs.
          const [a, b] = soles;
          const along = (b.plantZ - a.plantZ) * c + (b.plantX - a.plantX) * s;
          yaw = angle - (along > 0 ? quarter : -quarter);
        }
        // The planted shoe limits how far the pelvis can lead a turn.
        // Keep enough space between the knees while turning over it.
        const guarded = state.braking || state.shortStep > 0 || actor.userData.paving;
        if (moving && state.active && time && !release && guarded) {
          for (let i = 0; i < 2; i++) {
            const f = plan[i], p = soles[i];
            if (!f.down || !p.down || f.strike) continue;
            const x = (p.plantX - u.x) / scale, z = (p.plantZ - u.z) / scale;
            const center = Math.atan2(-z * f.d, x * f.d);
            const room = Math.acos(min(1, 0.139 / Math.hypot(x, z)));
            const aim = center + cap(wrap(yaw - center), -room, room);
            yaw = angle + cap(wrap(aim - angle), -quarter, quarter);
          }
        }
        // On a hard left start the old right heel is still supporting
        // the turn. Transfer the lead only between two scheduled stamps.
        const [left, right] = plan;
        switchLead =
          state.active &&
          left.down &&
          !right.down &&
          !left.strike &&
          !right.strike &&
          (switchLead || (!moving && state.pace > 4.35 && snap && wrap(yaw - (u.angle || 0)) > 1.15));
        if (!moving) firstPush = switchLead;
        else if (!state.active || snap || time < 0.094) firstPush = false;
      }
      priorHeading = heading;
      heading = angle;
      return state;
    }

    function reach(u) {
      const rolling = state.active || !!state.settle;
      const cautious = actor.userData.paving || state.dash;
      const height = cautious ? 0.316 : 0.386 - 0.048 * ease(min(1, time / 0.121));
      const high = rolling && max(soles[0].target.y, soles[1].target.y) > height;
      if (!time && !high) return;
      const off = wrap(yaw - heading),
        sd = sin(off),
        cd = cos(off);
      // Turn the hip sockets less than the feet, keeping the femurs
      // seated inside the belt on the first frame of a reversal.
      const hipX = cos(off * 0.52),
        hipZ = sin(off * 0.52);
      const fade = cap(time / 0.108, 0, 1),
        w = fade * fade * (3 - 2 * fade);
      const pace = state.active ? state.pace : 0;
      const lift = time > 0.222 && state.active;
      const pitchRate = dt * (lift ? 4.26 : 8.12);
      const minRoom = 0.104;
      const cutback = state.braking || state.shortStep > 0;
      state.feet = shown;
      for (let i = 0; i < 2; i++) {
        const p = soles[i],
          f = shown[i];
        p.leg.thigh.position.set(p.hip.x * hipX, p.hip.y, -p.hip.x * hipZ);
        if (state.freeze) {
          // A held frame must use the same target, without another
          // iteration of the smoother or another sound or scrape.
          f.strike = 0;
          f.scuff = null;
          f.kind = "";
          fit(f, p);
          continue;
        }
        Object.assign(f, plan[i]);
        if (time) {
          if (switchLead) {
            const other = plan[1 - i];
            f.down = other.down;
            f.locked = other.locked;
            f.clearance = other.clearance;
            f.pitch = other.pitch;
          }
          // Swing toward the forthcoming contact in world space, even
          // while the chest is still catching up to the new heading.
          if (state.active && state.braking && (!f.down || f.strike)) {
            const advance = wrap((u.angle || 0) - heading);
            const x = f.x, z = f.z;
            f.x = x * cos(advance) + z * sin(advance);
            f.z = z * cos(advance) - x * sin(advance);
          }
          const x = (p.plantX - u.x + driveX) / scale,
            z = (p.plantZ - u.z + driveZ) / scale;
          const dx = x * c - z * s - f.x,
            dz = z * c + x * s - f.z,
            d = Math.hypot(dx, dz);
          const push = firstPush && i === 1;
          // A hard cut may overextend the stance or carry the pelvis
          // directly over a planted ankle. Unload the boot before the
          // knee clearance constraint would push it across the floor.
          const span = Math.hypot(x, z);
          if (state.active && cutback && f.down && !f.strike && !switchLead &&
              (release || !p.down || span > 0.547 || (!actor.userData.paving && span < minRoom))) {
            f.clearance = min(0.079, p.raised + dt * 2.18);
            f.down = f.locked = false;
          }
          if (state.active && cutback && !f.down) f.clearance = max(f.clearance, p.raised - dt * 2.69);
          const grounded = f.clearance < 0.023 && p.raised < 0.023;
          let rate;
          if (grounded) rate = max(2.17, pace * (push ? 0.76 : 0.45));
          else if (actor.userData.paving) rate = max(3.56, pace * (push ? 2.27 : lift ? 1.21 : 1.82));
          else if (state.braking) {
            // Unload the trailing heel before swinging the boot around.
            // Without this short ramp the first frame of a hard turn
            // drives a nearly straight knee through its entire preload.
            const fast = sprint(pace);
            const age = state.redirect?.age ?? 1;
            const heel = ease(cap((0.027 - age) / 0.021, 0, 1)) * (1 - fast);
            const trail = ease(cap((0.083 - age) / 0.06, 0, 1)) * fast;
            rate = max(9.24 - 5.4 * heel, pace * (2.41 - 1.5 * heel - 0.21 * fast - 0.32 * trail));
          } else rate = max(5.72, pace * 2.485);
          // Once the visible boot lands, use its contact for the rest
          // of the stance. A filtered swing may have fallen short of
          // the planned print. Never complete that swing on the floor.
          if (rolling && f.down && p.down && !f.strike) {
            f.x += dx;
            f.z += dz;
          } else if (d > rate * dt) {
            const r = w * (1 - (rate * dt) / d);
            f.x += r * dx;
            f.z += r * dz;
          }
          // Keep the knee and boot to the outside of the planted leg.
          const away = (f.x * cd - f.z * sd) * f.d;
          const room = cutback && p.down && f.down && !actor.userData.paving ? minRoom : 0.137;
          const outward = max(0, room - away) * f.d;
          f.x += outward * cd;
          f.z -= outward * sd;
          if (rolling) {
            const r = Math.hypot(f.x, f.z);
            if (r > 0.571) {
              f.x *= 0.571 / r;
              f.z *= 0.571 / r;
            }
          }
          const turn = wrap(p.direction - heading - f.turn);
          const roll = p.angle - f.pitch;
          f.turn += w * (turn - cap(turn, -dt * 9.94, dt * 9.94));
          if (abs(off) > 0.03) f.turn = off + f.d * cap(wrap(f.turn - off) * f.d, -0.117, 0.644);
          if (state.braking && state.active) {
            const prior = wrap(p.direction - heading);
            f.turn = prior + cap(wrap(f.turn - prior), -dt * 17.1, dt * 17.1);
          }
          f.pitch += w * (roll - cap(roll, -pitchRate, pitchRate));
          f.clearance -= w * max(0, f.clearance - p.raised - dt * (lift ? 1.38 : 2.18));
          fit(f, p);
        }
        // Pitch already lifts the heel above the ground. Avoid adding
        // a full second lift on top, which would put an armoured knee
        // through the belt during a sprint. Keep an air gap at toe-off.
        const excess = p.target.y - height;
        if ((rolling || state.dash) && excess > 0 && f.clearance > 0.029) {
          const trim = cautious ? 0.71 * excess : 0.634 * excess * excess / (excess + 0.021);
          f.clearance -= min(f.clearance - 0.029, trim);
          fit(f, p);
        }
      }
    }
    // The weapon solver has already measured how far the shoulders
    // must descend. Now plant the visible boots without changing that
    // height or the sweep of an edge resolved between two samples.
    // Only the player uses these timed cuts. Enemy contacts must stay
    // on the original stance used by the weapon surface solver.
    const visible = actor.userData.mantle ? soles.map(() => ({})) : null;
    const display = visible && plan.map((f) => ({ ...f }));
    const crossing = [0, 0];
    let step = null, swivel = null, settled = false, priorHeading = 0;
    function start(cut) {
      const rush = cut.special && cut.travel > 0.18;
      if (!rush && (cut.age > dt + 0.007 || !visible.every((p) => p.down))) return null;
      const origin = visible.map((p) => {
        const dx = (p.plantX - state.x) / scale;
        const dz = (p.plantZ - state.z) / scale;
        return { x: c * dx - s * dz, z: s * dx + c * dz, turn: wrap(p.direction - heading), pitch: p.angle };
      });
      if (rush && cut.advanced > 0.015) {
        for (let i = 0; i < 2; i++) {
          const d = plan[i].d;
          Object.assign(origin[i], { x: d * 0.237, z: -d * 0.089, turn: d * 0.137, pitch: 0 });
        }
      }
      return { lead: cut.combo === 1 ? 1 : 0, id: cut.id, combo: cut.combo, origin, age: cut.age, life: cut.life, rush };
    }
    function thrust(f, p, cut, front) {
      const { age } = cut;
      const dist = cut.travel / scale;
      const gone = cut.advanced / scale, left = dist - gone;
      const reach = min(1, dist / 1.23), phase = cap(gone / dist, 0, 1);
      // A couched lance can carry the knight several metres. Drive off
      // the back toe, float through the middle and brake over the front
      // heel. Measure the stance windows from actual, clipped travel.
      if (front) {
        const landing = min(dist * 0.097, 0.097);
        const open = ease(cap((age - 0.014) / 0.16, 0, 1));
        const fold = ease(cap((phase - 0.508) / 0.392, 0, 1));
        const end = 0.144 + min(0.194, left);
        f.x = p.x + (f.d * 0.253 - p.x) * open;
        f.z = p.z + (0.368 - p.z) * open + fold * (end - 0.368);
        f.turn = p.turn + (f.d * 0.11 - p.turn) * open;
        const clear = ease(cap((left - landing) / min(dist * 0.39, 0.86), 0, 1));
        f.pitch = (1 - open) * p.pitch - 0.168 * open * ease(cap(left / 0.37, 0, 1));
        f.clearance = open * clear * (0.082 + reach * 0.079);
        return age > 0.014 && left > landing;
      }
      const thrust = min(0.19, dist * 0.156);
      const arc = ease(cap((gone - thrust) / min(0.754, dist * 0.386), 0, 1));
      const close = ease(cap((age - 0.242) / 0.163, 0, 1));
      const push = ease(cap(gone / thrust, 0, 1));
      const fold = arc * (1 - close);
      f.x = p.x + (f.d * 0.256 - p.x) * arc;
      f.z = p.z - min(thrust, gone) + arc * (-0.137 - p.z + thrust) - 0.30 * fold;
      f.turn = p.turn + (f.d * 0.178 - p.turn) * arc;
      f.pitch = p.pitch * (1 - push) + 0.249 * push * (1 - close) + 0.39 * fold;
      f.clearance = fold * (0.056 + 0.065 * reach);
      return gone > thrust && close < 1;
    }
    function strike(f, p, cut, front) {
      const age = cut.age;
      if (!front) {
        const rise = sin(Math.PI * cap(age / cut.life, 0, 1));
        f.x = p.x;
        f.z = p.z;
        f.turn = p.turn;
        f.pitch = p.pitch * (1 - ease(cap(age / 0.071, 0, 1))) + 0.097 * rise * rise;
        return false;
      }
      const wind = cut.wind || cut.parts?.[0].wind || cut.life * 0.313;
      const land = cap(wind - 0.009, 0.063, 0.121), gather = cut.life - 0.027;
      const back = min(land + 0.094, gather - min(0.119, cut.life * 0.359));
      const out = cap(age / land, 0, 1), home = cap((age - back) / (gather - back), 0, 1);
      const stride = ease(out) - ease(home);
      const x = f.d * (cut.overhead ? 0.293 : 0.279);
      const z = cut.overhead ? 0.292 : cut.combo === 1 ? 0.139 : 0.254;
      f.x = p.x + (x - p.x) * stride;
      f.z = p.z + (z - p.z) * stride;
      f.turn = p.turn + (f.d * 0.079 - p.turn) * stride;
      f.pitch = p.pitch * (1 - ease(out)) + 0.112 * sin(2 * Math.PI * out) - 0.133 * sin(2 * Math.PI * home);
      f.clearance = (cut.overhead ? 0.081 : 0.066) * sin(Math.PI * out) ** 2 + 0.054 * sin(Math.PI * home) ** 2;
      return out > 0 && out < 1 || home > 0 && home < 1;
    }
    // Aiming can reverse during a step without changing travel
    // direction. Support until the heel would cross the other lane,
    // then transfer with a short arc, keeping the normal strike clock.
    function turning(u) {
      if (!state.active || state.braking || (!time && !u.cut) || actor.userData.paving ||
        state.dash || state.catch || state.swivel) return false;
      const off = wrap(yaw - heading), sd = sin(off), cd = cos(off);
      let active = false;
      for (let j = 0; j < 2; j++) {
        const f = Object.assign(display[j], state.feet[j]), p = visible[j];
        if (!f.down || f.strike || p.down) crossing[j] = 0;
        const x = (p.plantX - state.x) / scale, z = (p.plantZ - state.z) / scale;
        const a = c * x - s * z, b = s * x + c * z;
        const shift = Math.hypot(f.x - a, f.z - b);
        if (!f.strike && f.down && (shift > 0.00001 || !p.down)) {
          const room = (a * cd - b * sd) * f.d;
          if (p.down && room >= 0.107 && Math.hypot(x, z) < 0.546) {
            f.x = a;
            f.z = b;
          } else {
            const k = min(1, (crossing[j] + dt) / 0.089);
            crossing[j] = k * 0.089;
            f.clearance = 0.077 * sin(k * Math.PI);
            f.down = f.locked = k === 1;
          }
          active = true;
        }
        // The pelvis may turn faster than an airborne heel. Limit its
        // speed in world space, including through the contact frame.
        const travel = dt * max(11.94, 2.47 * state.pace);
        if ((u.cut || crossing[j]) && shift > travel && (!f.down || !p.down)) {
          const w = travel / shift;
          f.x = a + (f.x - a) * w;
          f.z = b + (f.z - b) * w;
          active = true;
        }
        if (!f.down && f.clearance < 0.008) {
          f.clearance = 0.008;
          active = true;
        }
      }
      return active;
    }
    // A thrust can carry the knight past the selected target. The
    // recovery, or the next cut, turns the shoulders first. Turn the
    // trailing boot around the lead one, then transfer the load while
    // that lead heel comes around. The last step may outlive the cut.
    function aboutFace(u) {
      if (!swivel) {
        const pole = u.poleFacing;
        const span = pole
          ? pole.angle - u.cut.angle + wrap(u.cut.angle - priorHeading)
          : wrap(u.angle - priorHeading);
        if (!pole && (!time || !u.cut || abs(span) < 0.94 || !visible.every((p) => p.down))) return false;
        const origin = visible.map((p, i) => {
          const x = plan[i].d * (p.plantX - state.x) / scale;
          const z = plan[i].d * (p.plantZ - state.z) / scale;
          return { arc: wrap(Math.atan2(-z, x) - priorHeading), length: Math.hypot(x, z),
            turn: wrap(p.direction - priorHeading) };
        });
        swivel = { origin, at: state.t - dt, from: priorHeading, span };
        step = null;
      }
      const r = swivel, age = state.t - r.at, delta = r.from - heading;
      if (r.landed && (!time || abs(wrap(delta + r.span)) > 0.348)) return false;
      for (let i = 0; i < 2; i++) {
        const f = Object.assign(display[i], state.feet[i]), p = r.origin[i];
        const front = i === 0;
        const k = cap((age - (front ? 0.101 : 0)) / (front ? 0.129 : 0.101), 0, 1);
        const reach = ease(k);
        const end = front ? r.span + 0.36 : p.arc + r.span * 0.577;
        const phase = p.arc + (end - p.arc) * reach + delta;
        const length = p.length + (0.253 - p.length) * reach;
        const foot = ease(cap((age - (front ? 0.034 : 0)) / (front ? 0.198 : 0.173), 0, 1));
        f.x = f.d * length * cos(phase);
        f.z = -f.d * length * sin(phase);
        f.turn = wrap(delta + foot * r.span + p.turn);
        f.pitch = 0.144 * sin(2 * Math.PI * k);
        f.clearance = 0.098 * sin(Math.PI * k);
        const close = front ? 0 : cap((age - 0.232) / 0.122, 0, 1);
        if (close) {
          f.x += (0.237 - f.x) * ease(close);
          f.z += (-0.089 - f.z) * ease(close);
          f.pitch = -0.117 * sin(2 * Math.PI * close);
          f.clearance = 0.071 * sin(Math.PI * close);
          r.landed = close === 1;
        }
        land(f, visible[i], k > 0 && k < 1 || close > 0 && close < 1, front ? 0.51 : close ? 0.4 : 0.77);
      }
      return true;
    }
    function land(f, p, air, weight) {
      // Replace the planner's touchdown, including its sound/print id.
      if (f.strike) state.steps--;
      f.down = f.locked = !air;
      f.air = air ? (p.air || 0) + dt : 0;
      f.strike = 0;
      f.kind = "";
      if (!air) {
        f.clearance = 0;
        if (!p.down) {
          f.strike = weight;
          state.steps++;
          f.kind = "step";
        }
      }
    }
    // If a guard or a cancelled cut takes over mid-step, finish the
    // transfer on the already unloaded side instead of resetting both.
    function gather() {
      if (!step || step.rush) return false;
      const p = visible[step.lead], target = step.origin[step.lead];
      if (!step.recover) {
        const dx = (p.plantX - state.x) / scale, dz = (p.plantZ - state.z) / scale;
        const x = c * dx - s * dz, z = s * dx + c * dz;
        const d = Math.hypot(x - target.x, z - target.z);
        if (d < 0.013 && p.down) return false;
        step.recover = { x, z, turn: wrap(p.direction - heading), pitch: p.angle,
          gap: p.raised, at: state.t - dt, span: cap(0.065 + 0.28 * d, 0.073, 0.122) };
      }
      const r = step.recover;
      const k = cap((state.t - r.at) / r.span, 0, 1), w = 1 - ease(k);
      for (let j = 0; j < 2; j++) {
        const front = j === step.lead;
        const f = Object.assign(display[j], state.feet[j]);
        const from = front ? r : step.origin[j], to = step.origin[j];
        f.x = to.x + w * (from.x - to.x);
        f.z = to.z + w * (from.z - to.z);
        f.turn = to.turn + w * wrap(from.turn - to.turn);
        f.pitch = front ? r.pitch * w - 0.095 * sin(2 * Math.PI * k) : visible[j].angle * w;
        f.clearance = front ? w * r.gap + (0.053 - 0.41 * r.gap) * sin(Math.PI * k) ** 2 : 0;
        land(f, visible[j], front && k < 1, 0.451);
      }
      if (k === 1) step = null;
      return true;
    }
    function stance(u) {
      const clear = actor.userData.paving || state.active || state.dash || state.catch ||
        state.flinch || state.swivel || state.settle || dt > 0.153 || dt <= 0 || u.pierRelax != null;
      if (!clear && aboutFace(u)) return true;
      swivel = null;
      if (clear || time || u.poleFacing) {
        step = null;
        return turning(u);
      }
      if (!step && !settled && !u.cut && !u.action) return false;
      const a = u.action;
      const cut = u.cut || (a?.id < 3 && a.strike > 0 ? {
        life: 0.425, age: 0.425 * (1 - a.strike), wind: 0.128, combo: u.combo, id: a.id, overhead: true,
      } : null);
      if (!cut && gather()) return true;
      const finish = step && !cut && step.age > step.life * 0.69;
      if (!cut?.life) step = null;
      else if (!step || step.recover || step.id !== cut.id || step.combo !== cut.combo || cut.age < step.age)
        step = start(cut);
      if (step) step.age = cut.age;
      let active = false;
      for (let i = 0; i < 2; i++) {
        const p = visible[i], f = Object.assign(display[i], state.feet[i]);
        if (step) {
          const front = i === step.lead, push = step.rush ? thrust : strike;
          const air = push(f, step.origin[i], cut, front);
          land(f, p, air, front ? (step.rush ? 1.07 : 0.615) : 0.42);
          active = true;
        } else if ((p.down || finish) && f.down && !f.strike && !f.scuff && !f.braced) {
          const dx = (p.plantX - state.x) / scale, dz = (p.plantZ - state.z) / scale;
          const x = c * dx - s * dz, z = s * dx + c * dz;
          const turn = wrap(p.direction - heading);
          if (abs(turn) < 0.49 && Math.hypot(x - f.x, z - f.z) < 0.254 &&
            f.d * x > 0.135 && Math.hypot(x - f.d * 0.17, z) < 0.227) {
            f.x = x;
            f.z = z;
            f.turn = turn;
            active = true;
          }
        }
      }
      return active;
    }
    function place(u, body) {
      if (!visible) return;
      if (!state.freeze) settled = stance(u);
      if (!settled) return;
      if (state.freeze) {
        for (const f of display) {
          f.strike = 0;
          f.kind = "";
          f.scuff = null;
        }
      }
      for (let j = 0; j < 2; j++) {
        const p = soles[j];
        ankleTarget(body, p);
        record(state.feet[j], p, p, b, 0, 1);
      }
      state.feet = display;
      for (let j = 0; j < 2; j++) fit(display[j], soles[j]);
    }
    function record(f, p, q, foot, sd, cd) {
      // Undo the toe roll and include any reach limit from the IK pass.
      const dx = foot.x - p.target.x, dz = foot.z - p.target.z;
      const x = f.x + dx * cd - dz * sd,
        z = f.z + dz * cd + dx * sd;
      q.plantX = state.x + scale * (c * x + s * z);
      q.plantZ = state.z + scale * (c * z - s * x);
      q.direction = heading + f.turn;
      q.angle = f.pitch;
      q.raised = f.clearance;
      q.down = f.down;
      q.air = f.air;
    }
    function keep(f, p, foot, sd, cd) {
      const print = visible ? visible[+(f.d > 0)] : p;
      record(f, p, print, foot, sd, cd);
      if (visible && !settled) Object.assign(p, print);
      // An Euler X angle includes twist when the leg points sideways.
      // Use the actual hip-to-knee line projected into the sagittal
      // plane. Ease in before the yaw singularity, not after it flips.
      const leg = p.leg;
      leg.plateTravel = state.active || state.dash || time > 0;
      const q = cap((abs(f.turn) - 0.49) * 3, 0, 1);
      if (time && q > 0) {
        y.set(0, -1, 0).applyQuaternion(leg.thigh.quaternion);
        const lift = Math.atan2(y.z, -y.y),
          raw = -leg.thigh.rotation.x;
        leg.plateStride = raw + (lift - raw) * q * q * (3 - 2 * q);
      } else leg.plateStride = null;
      if ((time || settled) && f.down) {
        f.heading = print.direction;
        f.stampX = print.plantX;
        f.stampZ = print.plantZ;
      }
    }
    return { advance, reach, place, keep };
  }
  // Fold each hinged tasset over *both* thighs. A lateral step can
  // put the right knee below the left panel, especially with a drawn
  // bow. Work in the belt frame so a turned chest cannot drag the
  // panel through a thigh. No changes to the weapon or spine.
  const courses = [0.393, 0.674];
  function tasset(upper, legs, i) {
    const leg = legs[i],
      basic = cap(leg.plateStride ?? -leg.thigh.rotation.x, 0.061, 1.29);
    const hinge = upper.userData.flaps[i].position;
    if (leg.strap) hinge.copy(leg.strap);
    if (!leg.plateTravel) return basic;
    const tilt = 0.057 + 0.318 * max(0, upper.rotation.x),
      rest = tilt + 0.67 * basic;
    let target = rest;
    spin.copy(upper.quaternion).invert();
    for (const { thigh, shin } of legs) {
      v.subVectors(thigh.position, upper.position).applyQuaternion(spin).sub(hinge);
      x.copy(shin.position).applyQuaternion(thigh.quaternion).applyQuaternion(spin);
      // The two widest courses of the cuisse. A panel has about 86 mm
      // either side of its centre. Roll it off the far side gradually.
      for (const at of courses) {
        y.copy(v).addScaledVector(x, at);
        const side = max(0, abs(y.x - (i ? 0.012 : -0.012)) - 0.086);
        if (side >= 0.195) continue;
        const radius = sqrt(max(0, 0.128 ** 2 - side * side)),
          drop = max(0.148, -y.y);
        const angle = Math.atan2(y.z, drop) + Math.asin(radius / Math.hypot(y.z, drop)) - 0.093;
        const k = min(1, (0.195 - side) / 0.134);
        target = max(target, rest + (min(1.14, angle) - rest) * k * k * (3 - 2 * k));
      }
    }
    const stride = target === rest ? basic : min(leg.sliding ? 1.592 : 1.376, (target - tilt) / 0.67);
    if (leg.sliding && stride > 1.15) {
      // A fully raised knee can catch the hinge itself. Let the leather
      // suspension ride up the edge of the belt as the plate folds.
      leg.strap ??= hinge.clone();
      const lift = min(1, (stride - 1.15) / 0.27);
      const t = ease(lift);
      hinge.y += 0.029 * t;
      hinge.z += 0.02 * t;
    }
    return stride;
  }
  function ankleTarget(body, p) {
    a.copy(p.leg.thigh.position).add(body.position);
    b.copy(p.target);
    const flat = (p.l1 + p.l2 - 0.0009) ** 2 - (a.y - b.y) ** 2;
    const side = b.x - a.x,
      front = b.z - a.z;
    const delta = side * side + front * front;
    if (delta > flat && delta > 0) {
      const w = sqrt(max(0, flat) / delta);
      b.x = a.x + side * w;
      b.z = a.z + front * w;
    }
  }
  // A heavy cut can carry the belt all the way past the hips. Seat both
  // femurs under it together, leaving the blade and shoulders untouched.
  // Preserve the exact boot targets of the unshifted pose. As the rear
  // leg straightens its reach sets a ceiling on the new hip height.
  const seat = new T.Vector3();
  function balance(upper, soles, cut) {
    const height = soles[0].hip.y;
    seat.set(0, height, 0).applyQuaternion(upper.quaternion).add(upper.position);
    seat.y -= height;
    // Transfer weight before the head of an axe reaches the target.
    // The follow-through can stop at the face of a shield. Keep the
    // transfer tied to the attack clock rather than the grip's recoil.
    let drive = 0;
    if (cut?.overhead && !cut.wide && cut.half > 0) {
      const phase = (cut.age - cut.wind) / cut.half;
      const x = cap((phase + 1.08) / 1.07, 0, 1);
      const y = cap((phase - 0.28) / 1.38, 0, 1);
      drive = 0.223 * ease(x) * (1 - ease(y));
    }
    seat.z -= drive;
    // Small shifts are a twist of the waist. Share larger ones between
    // the lower spine and the hip, continuously through the transition.
    const reach = Math.hypot(seat.x, seat.z);
    if (reach <= 0.17 && !drive) return false;
    const slack = 0.17 + 0.052 * Math.tanh((reach - 0.17) / 0.052);
    seat.multiplyScalar(reach <= 0.17 ? 0 : 1 - slack / reach);
    seat.z += drive;
    seat.y = min(0, seat.y);
    return true;
  }
  const spans = [a.clone(), a.clone()];
  function support(body, soles) {
    // Intersect the desired travel with the disks reachable by each leg.
    // A trailing boot that has no room to slide limits the whole pelvis.
    const length = seat.x * seat.x + seat.z * seat.z;
    const maxDrop = 0.091 - seat.y * 0.83;
    let factor = 1;
    for (let i = 0; i < 2; i++) {
      const p = soles[i];
      ankleTarget(body, p);
      const r = spans[i].subVectors(a, b);
      const d = r.x * seat.x + r.z * seat.z;
      const flat = (p.l1 + p.l2 - 0.0009) ** 2 - max(0, r.y - maxDrop) ** 2;
      const budget = max(0, flat - r.x * r.x - r.z * r.z);
      if (length + 2 * d > budget && length > 0)
        factor = min(factor, (sqrt(d * d + budget * length) - d) / length);
    }
    seat.multiplyScalar(factor);
    for (let i = 0; i < 2; i++) {
      const p = soles[i],
        r = spans[i];
      const dx = r.x + seat.x,
        dz = r.z + seat.z;
      seat.y = min(seat.y, sqrt(max(0.0176, (p.l1 + p.l2 - 0.0009) ** 2 - dx * dx - dz * dz)) - r.y);
    }
  }
  // The heel and ball of each boot use the same lower hull as IK. The
  // toe cap can project far ahead of the point that rests on the floor.
  function footprint(profile, bounds) {
    let low = Infinity,
      back = Infinity,
      toe = -Infinity;
    for (let i = 1; i < profile.length; i += 2) low = min(low, profile[i]);
    for (let i = 0; i < profile.length; i += 2) {
      if (profile[i + 1] > low + 0.024) continue;
      back = min(back, profile[i]);
      toe = max(toe, profile[i]);
    }
    if (!(toe > back) || bounds.isEmpty()) return null;
    const width = cap((bounds.max.x - bounds.min.x) * 0.5, 0.071, 0.147);
    const half = min(0.67 * width, 0.31 * (toe - back));
    function pad(z, k) {
      let j = 2;
      while (j + 2 < profile.length && profile[j] < z) j += 2;
      const t = cap((z - profile[j - 2]) / max(0.00001, profile[j] - profile[j - 2]), 0, 1);
      const y = profile[j - 1] + (profile[j + 1] - profile[j - 1]) * t;
      return { local: new T.Vector3(0, y, z), value: new T.Vector4(0, 0, 1, width * k) };
    }
    return [pad(back + half, 1.09), pad(toe - half, 1.203)];
  }
  // Reuse the body shadow draw. Project the current bones just before
  // rendering so a paused photo or a tape seek also gets its own stance.
  function contact(actor, soles) {
    const shade = actor.children.find((o) => o.userData.floorContact);
    if (!shade || soles.length !== 2 || soles.some((p) => !p.pads)) return;
    const { material, geometry } = shade;
    const pads = soles.flatMap((s) => s.pads.map((p) => p.value));
    const plane = new T.Vector3(geometry.parameters.width, geometry.parameters.height, 1);
    const inverse = new T.Matrix4(),
      point = new T.Vector3();
    shade.onBeforeRender = () => {
      const ground = actor.userData.paving || actor.userData.altitude;
      inverse.copy(shade.matrixWorld).invert();
      // As a fallen body reaches the ground its wider contact takes over.
      plane.z = cap(1 - 3.7 * abs(shade.scale.x - 1), 0, 1);
      if (!plane.z) return;
      for (const sole of soles) {
        for (const pad of sole.pads) {
          point.copy(pad.local).applyMatrix4(sole.leg.ankle.matrixWorld);
          const lift = ground ? (point.y - ground(point.x, point.z)) / actor.scale.y : 0;
          point.applyMatrix4(inverse);
          pad.value.set(point.x, point.y, max(0, ground ? lift : point.z + shade.position.y), pad.value.w);
        }
      }
    };
    material.customProgramCacheKey = () => "contact-boots";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.soleSpan = { value: pads };
      shader.uniforms.solePlane = { value: plane };
      shader.fragmentShader =
        `
        uniform vec4 soleSpan[4];
        uniform vec3 solePlane;
        float underBoot(vec2 uv,vec4 heel,vec4 ball){
          vec2 along=ball.xy-heel.xy;
          float phase=clamp(dot(uv-heel.xy,along)/max(.00001,dot(along,along)),0.,1.);
          vec4 centre=mix(heel,ball,phase);
          vec2 delta=uv-centre.xy;
          float radius=centre.w+.534*centre.z;
          float penumbra=dot(delta,delta)/(radius*radius);
          float dark=.714*exp2(-1.36*penumbra)+.286*exp2(-.326*penumbra);
          return dark*(1.-smoothstep(.014,.263,centre.z));
        }
      ` +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        vec2 point=(vMapUv-.5)*solePlane.xy;
        vec4 body=texture2D(map,clamp(point/vec2(1.98,1.41)+.5,.0,1.));
        float left=underBoot(point,soleSpan[0],soleSpan[1]);
        float right=underBoot(point,soleSpan[2],soleSpan[3]);
        vec2 border=abs(vMapUv-.5);
        float fade=1.-smoothstep(.422,.5,max(border.x,border.y));
        float feet=1.-(1.-left)*(1.-right);
        float gathered=1.-(1.-.46*body.a)*(1.-feet*fade);
        diffuseColor.rgb*=max(body.rgb,vec3(.0018,.0012,.0044));
        diffuseColor.a*=mix(body.a,gathered,solePlane.z);
      `,
        );
    };
  }
  function bind(actor, body, legs, upper, walking = true) {
    actor.updateMatrixWorld(true);
    const soles = legs.map((leg) => {
      const bounds = new T.Box3();
      const line = rim(actor.userData.hitSurface.parts, leg.ankle, bounds);
      const sole = { leg, rim: line, pads: footprint(line, bounds) };
      if (!walking) return sole;
      return {
        ...sole,
        hip: leg.thigh.position.clone(),
        target: new T.Vector3(),
        l1: -leg.shin.position.y,
        l2: -leg.ankle.position.y,
        prev: new T.Quaternion(),
        shin: new T.Quaternion(),
        boot: new T.Quaternion(),
      };
    });
    contact(actor, soles);
    // Portraits pose the joints directly. They need footprints but must
    // not start a second walk cycle or make sound on the turntable.
    if (!walking) return null;
    const state = FrostFootwork.create();
    let lastY = 0,
      live = false;
    actor.userData.footsteps = { state, soles };
    const load = { at: -Infinity, last: new T.Vector3(), rush: false };
    const turn = pivot(actor, soles, state, load);
    const begin = turn.advance;
    // The bow solves both hands backward from a fixed launch point.
    // Resolve the travelling hip first so the final boot placement
    // cannot lower that point after the string has been drawn.
    let aligned = false;
    function align(u) {
      for (let i = 0; i < 2; i++) fit(state.feet[i], soles[i]);
      turn.reach(u);
      // Use the displayed ankle after the pivot, including heel roll.
      // A small reserve in a travelling knee keeps the two-link solver
      // out of the straight-leg singularity at the end of a long stride.
      const walking = state.active || state.settle || state.feet.some((f) => f.braced);
      const limit = body.position.y - 0.164;
      for (const p of soles) {
        const hip = p.leg.thigh.position,
          target = p.target;
        const dx = target.x - hip.x - (walking ? body.position.x : 0),
          dz = target.z - hip.z - (walking ? body.position.z : 0);
        const span = p.l1 + p.l2 - (walking ? 0.011 : 0.002);
        const maxRise = sqrt(max(0.0176, span * span - dx * dx - dz * dz));
        const goal = maxRise + target.y - hip.y;
        const blend = walking ? max(0, 0.034 - abs(goal - body.position.y)) : 0;
        body.position.y = max(limit, min(body.position.y, goal) - blend * blend / 0.136);
      }
      aligned = true;
    }
    function place(u) {
      if (u.fall) {
        load.at = -Infinity;
        load.rush = false;
        // Ease the last planted pose into the authored knee buckle.
        if (!live) return;
        const w = max(0, 1 - u.fall / 0.156) ** 2;
        for (const o of soles) {
          if (o.lastHip) o.leg.thigh.position.lerp(o.lastHip, w);
          o.leg.thigh.quaternion.slerp(o.prev, w);
          o.leg.shin.quaternion.slerp(o.shin, w);
          o.leg.ankle.quaternion.slerp(o.boot, w);
        }
        body.position.y += (lastY + 0.017) * w;
        return;
      }
      if (!aligned) align(u);
      aligned = false;
      turn.place(u, body);
      const offset = actor.userData.paving ? (u.angle || 0) - actor.rotation.y : 0;
      const sd = sin(offset), cd = cos(offset);
      if (offset) {
        for (const p of soles) {
          const { x, z } = p.target;
          p.target.x = cd * x + sd * z;
          p.target.z = cd * z - sd * x;
          p.turn += offset;
        }
      }
      if (actor.userData.paving) Art.stairs.stand(actor, body, soles, state);
      const field = !!upper && !actor.userData.paving;
      // Carry the officer's weight through the cut while the torso
      // is still leaning forward out of the rush.
      const order = u.kind === 0 && (u.charging || u.wind) && FrostWarband.role(u);
      load.rush =
        (order?.zone === 0 &&
          order.leader === u &&
          (order.phase === "run" || (!!u.wind && u.wind === order.edge))) ||
        (load.rush && u.swing > 0 && !u.wind);
      const bearing =
        field && (actor.userData.mantle ? u.cut?.id <= 2 : load.rush || u.stun > 0 || u.reaction?.life > 0);
      let loaded = false;
      if (bearing) {
        loaded = balance(upper, soles, u.cut);
        load.at = loaded ? state.t : -Infinity;
        if (loaded) load.last.copy(seat);
      } else if (field && state.t >= load.at && state.t < load.at + 0.089) {
        // The attack may be interrupted before the authored recovery.
        // Keep its weight on the bent knee for the next fraction of a step.
        const t = (state.t - load.at) / 0.089;
        seat.copy(load.last).multiplyScalar(1 - ease(t));
        loaded = true;
      } else load.at = -Infinity;
      if (loaded) support(body, soles);
      const terrain = actor.userData.altitude && !actor.userData.paving;
      const sn = terrain ? sin(actor.rotation.y) : 0,
        cs = terrain ? cos(actor.rotation.y) : 1;
      for (let i = 0; i < 2; i++) {
        const f = state.feet[i],
          p = soles[i],
          l = p.leg;
        ankleTarget(body, p);
        if (loaded) {
          l.thigh.position.add(seat);
          a.add(seat);
        }
        let slope = null;
        if (terrain) {
          const before = b.y;
          slope = grade(actor, b, sn, cs, f.clearance);
          if (b.y < before) {
            // Yield at the hip socket only when the downhill leg runs
            // out of length. Leave the weapon, guard and bow line intact.
            const span = p.l1 + p.l2 - 0.0009;
            const reach = sqrt(max(0, span * span - (b.x - a.x) ** 2 - (b.z - a.z) ** 2));
            const lower = min(before - b.y, max(0, a.y - b.y - reach));
            l.thigh.position.y -= lower;
            a.y -= lower;
          }
        }
        // Retain the turn of the combat pose without dragging the
        // planted boot when the torso drives a heavy cut.
        const swivel = cap(l.thigh.rotation.y - f.d * 0.18, -0.35, 0.35);
        // Open the knees under a sprinting turn without separating the
        // boots or moving a planted heel to make room for the armour.
        const open = state.active && !actor.userData.paving ? state.brake * sprint(state.pace) : 0;
        bend(p, a, b, p.turn + f.d * (0.071 + 0.246 * open) + swivel * 0.391, 1, slope);
        turn.keep(f, p, b, sd, cd);
        l.sliding = field;
        if (field && (loaded || bearing || u.cut || u.charging || u.wind || u.swing > 0))
          l.plateTravel = true;
        p.prev.copy(l.thigh.quaternion);
        p.shin.copy(l.shin.quaternion);
        p.boot.copy(l.ankle.quaternion);
      }
      live = true;
      lastY = body.position.y;
    }
    return { begin, align, place };
  }
  return { bind, rim, fit, bend, tasset, grade, shade };
})();
