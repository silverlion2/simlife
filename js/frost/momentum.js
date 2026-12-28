"use strict";
// A visual bearing for free movement. World can reverse in one tick.
// Keep that bearing for damage, targeting and navigation. Only the
// shoulders, eyes and the local frame of the walking rig turn in stages.
Art.momentum = (() => {
  const { PI, atan2, sin, cos, hypot, exp, abs, min, max, tanh } = Math;
  const wrap = (q) => atan2(sin(q), cos(q));
  const clamp = (q) => min(1, max(0, q));
  const ease = (x) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };
  // The slide moves at full speed on the first tick. Dip at take-off
  // and unload the chest before the heel plants, keeping the original
  // 180 ms for the travel and the game's separate invulnerability clock.
  const dive = (time) => time > 0 ? ease((0.18 - time) / 0.071) * ease(time / 0.074) : 0;

  // Reuse the sweep forecast that guides the wrist. Keep this off
  // the simulation and let an unexpected earlier collision win.
  const approach = new WeakMap();
  function forecast(cut, at) {
    approach.set(cut, min(at, cut.wind));
  }
  // A hand waiting for a forehand, a return cut or an overhead strike.
  // The old stroke can finish without returning the blade to neutral.
  // Turn the grip as a unit, preserving roll along the blade axis and
  // the lengths of the two links as the elbow follows the shoulder.
  function chamber(id, body, chest, head, arms) {
    const { T } = Art;
    const right = arms[0];
    const high = id ? 1.956 : 1.861, reach = id ? 0.594 : 0.676;
    const vec = () => new T.Vector3(), quat = () => new T.Quaternion();
    const point = vec(), guide = vec(), current = vec(), aim = vec(), grip = vec();
    const shoulder = quat(), elbow = quat(), weapon = quat(), axis = quat(), local = quat();
    return (stage, k, coil) => {
      const back = stage === 0, overhead = stage === 1;
      shoulder.copy(right.upper.quaternion);
      elbow.copy(right.lower.quaternion);
      weapon.copy(chest.quaternion).multiply(shoulder).multiply(elbow).multiply(right.weapon.quaternion);

      // Stay outside the visor on the upswing. After the heavy strike
      // keep the wrist low and let the head follow a little later.
      const twist = (back ? 0.343 : overhead ? -0.202 : -0.255) * coil;
      const pitch = (back ? 0.073 : overhead ? -0.072 : 0.104) * coil;
      chest.rotation.y += twist;
      chest.rotation.x += pitch;
      chest.rotation.z += (back ? -0.065 : 0.05) * coil;
      head.rotation.y -= 0.87 * twist;
      head.rotation.x -= 0.71 * pitch;
      body.position.y -= 0.049 * coil;
      Art.measure.tucked(arms[1], chest, (back ? 0.692 : 0.286) * k, true);
      if (back) {
        point.set(id ? -0.53 : -0.413, 1.54, reach);
        aim.set(0.671, 0.821, 0.244);
      } else if (overhead) {
        point.set(-0.673, high, reach);
        aim.set(-0.311, 1.61, 0.098);
      } else {
        point.set(-0.811, 1.218, reach);
        aim.set(-0.849, 0.619, 0.221);
      }
      guide.set(-1, overhead ? -0.285 : -0.674, -0.51);
      Art.longarms.grasp(right, chest, point, guide, grip, local);
      right.upper.quaternion.slerp(shoulder, 1 - k);
      right.lower.quaternion.slerp(elbow, 1 - k);
      current.set(0, 1, 0).applyQuaternion(weapon);
      aim.normalize().lerp(current, 1 - k).normalize();
      axis.setFromUnitVectors(current, aim);
      right.weapon.quaternion.copy(chest.quaternion)
        .multiply(right.upper.quaternion).multiply(right.lower.quaternion)
        .invert().multiply(axis).multiply(weapon);
    };
  }
  // Store only the timing of the last follow-through. Neither the target
  // set nor a queued attack survives a cancel or a room change here.
  function recovery(id, body, chest, head, arms) {
    const draw = chamber(id, body, chest, head, arms);
    let last = null;
    const beat = {};
    return (u, t, g, gait, reset) => {
      const cut = u.cut;
      if (reset || !g?.art || g.town || !(g.combo > 0) || g.result || u.fall ||
          u.action || u.change || u.spell || u.stun > 0 || u.dash > 0 ||
          u.castTime > 0 || u.showCut || u.reaction || u.resistance ||
          (cut && (cut !== g.art.cut || cut.id !== id || cut.wide || cut.crossing ||
            cut.special || cut.fixture || cut.bite?.solid)) ||
          (!cut && (u.cast !== 0 || u.swing > 0))) {
        last = null;
        return;
      }
      let available = 1;
      if (cut) {
        const end = cut.wind + cut.half;
        if (cut.age >= end) {
          const wait = g.h.cd[0];
          beat.stage = cut.combo;
          beat.start = t - cut.age;
          beat.end = end;
          beat.life = cut.life;
          beat.period = cut.age + wait;
          last = beat;
          available = ease((cut.age - end) / (cut.life - end));
        } else if (cut.age < cut.wind - cut.half && last && (last.stage + 1) % 3 === cut.combo) {
          available = 1 - ease(cut.age / (cut.wind - cut.half));
        } else {
          last = null;
          return;
        }
      }
      if (!last || available <= 0) return;
      const { stage, start, end, life, period } = last;
      const age = t - start;
      const from = life - min((life - end) * 0.57, 0.11);
      const progress = ease((age - from) / max(0.064, period - from));
      const release = 1 - ease((age - period - 0.079) / (0.264 + id * 0.05));
      // In close order the measured, tucked grip already is the right
      // guard. Do not sweep a pommel across a breastplate to re-open it.
      const space = 1 - Art.measure.crowded(g, u, false);
      const settle = progress * release * space * (1 - 0.55 * gait.run);
      if (settle <= 0) return;
      // Lead with the belt and shoulder. The last part of the recovery
      // draws the palm back from extension without stopping at neutral.
      const shift = ease((age - from + 0.045) / max(0.081, period - from)) * release * available * space;
      const amount = (stage === 2 ? 0.576 : 0.811) * settle * available;
      draw(stage, amount, shift);
    };
  }
  // The same labelled foot can be the leading or the trailing one.
  // Read the planted phase, even if a short step is interrupted.
  function bind(actor, p, weapon, body, chest, head, arms) {
    const mass = p.boss ? 1.28 : p.elite ? 1.08 : 1;
    const rate = (p.hero ? 21.7 : p.mage ? 20.9 : 18.4) / mass;
    let at = -Infinity, x = 0, z = 0, zone, yaw = 0, omega = 0, steer = 0;
    let side = 0, ahead = 1, source = null;
    let soft = false, reset = false, relaxed = false;
    let pivot = null, offset = 0, span = 0;
    const gather = p.hero && weapon < 3 ? recovery(weapon, body, chest, head, arms) : null;

    function face(u, t, g) {
      const target = u.angle || 0;
      const dt = t - at;
      const dx = u.x - x, dz = u.z - z, distance = hypot(dx, dz);
      reset = dt < 0 || dt > 0.153 || zone !== g?.zone || source !== g?.h ||
        distance > 1.62 * actor.scale.y || (!dt && distance > 0.221);
      relaxed = !!g?.town;
      source = g?.h;
      const evading = p.hero && u.dash > 0;
      soft = !(u.fall || u.action || u.bowSnap || u.spell || u.wind || u.cut ||
        u.change || u.castTime > 0 || u.swing > 0 || u.stun > 0 ||
        u.reaction || u.spellDue || u.breach > 0 || u.buckler?.lift > 0 || u.rush || u.charging ||
        u.intent || u.showCut || u.resistance || actor.userData.bind || g?.result);
      // A normal one-hand cut can start with the enemy behind the
      // knight. Turn into the blow during its existing wind-up. Start
      // from the displayed belt, never the newly acquired target line.
      const c = u.cut;
      const drawing = p.hero && c && c === g?.art?.cut && c.id <= 2 &&
        !reset && !u.fall && !u.reaction && !u.action && !u.stun && !u.resistance &&
        !c.crossing && !c.wide && !c.special && !c.fixture && !c.stopped &&
        !c.bite && !c.wall && !c.taken?.size && c.age < c.wind;
      if (!drawing) pivot = null;
      else if (pivot !== c) {
        offset = wrap(yaw - target);
        if (abs(offset) > PI - 0.001) offset = (omega < 0 ? 1 : -1) * abs(offset);
        span = max(c.wind - c.half, (approach.get(c) || 0) * 0.91);
        pivot = c;
      }
      // Formation.survey already integrates acceleration for a sentry.
      // A second filter here would turn its planted foot off the mark.
      if (reset || !soft || u.squad) {
        yaw = target;
        if (pivot && c.age < span) {
          // Ease out of the pivot by the first predicted touch. Read
          // stroke time so a hit stop or a second camera can't advance it.
          const q = clamp(c.age / span);
          yaw += offset * (1 - q) * (1 - 0.83 * q * q);
        }
        omega = soft && u.squad ? u.squad.rate || 0 : 0;
        steer = tanh(omega * 0.049);
        side = 0;
        ahead = 1;
      } else if (dt > 0) {
        // Exact damped response to a constant target over dt. Branch at
        // pi only once, continuing the current turn if there is one.
        let error = wrap(yaw - target);
        if (abs(error) > PI - 0.001) error = (omega < 0 ? 1 : -1) * abs(error);
        const speed = evading ? 29.8 : rate;
        const decay = exp(-speed * dt), v = omega + speed * error;
        const next = (error + v * dt) * decay;
        omega = (omega - v * speed * dt) * decay;
        // A sighted stance has an exact target line. Leave small sight
        // corrections to the aiming solver instead of chasing the reticle.
        yaw = target + next;
        if ((abs(next) < 0.0006 && abs(omega) < 0.018) ||
            (p.hero && !evading && (g?.sight || g?.lock) && (p.pole || abs(next) < 0.08))) {
          omega = 0;
          yaw = target;
        }
        steer = tanh(omega * 0.049);
        if (distance > 0.0005) {
          const k = 1 - exp(-dt * 22);
          const fwd = (dx * sin(yaw) + dz * cos(yaw)) / distance;
          const right = (dx * cos(yaw) - dz * sin(yaw)) / distance;
          ahead += (fwd - ahead) * k;
          side += (right - side) * k;
        }
      }
      at = t;
      x = u.x;
      z = u.z;
      zone = g?.zone;
      return yaw;
    }
    function carry(u, gait, t) {
      if (!gait || !soft) return;
      const slide = dive(u.dash);
      const run = gait.run;
      const speed = clamp((gait.pace - 0.6) / 5.55);
      const push = (0.3 + 0.7 * speed) * run;
      const phase = 2 * PI * (gait.phase - gait.duty * 0.5);
      const support = cos(phase), swing = sin(phase);
      const piston = sin(2 * phase - 0.46);
      const load = support * run * (0.052 - 0.026 * speed);
      const brake = u.dash > 0 ? 0 : min(1, hypot(gait.vx, gait.vz) * 0.174) * (1 - run);
      const breath = relaxed ? (1 - run) * sin(t * 1.29 + 0.38 * sin(0.69 * t)) : 0;
      // Press over the support leg, let the shoulder float up after
      // contact and let the gaze lead a reversal. Rotate about the belt
      // rather than making the whole spine a pendulum about the floor.
      const pitch = (0.041 * speed + 0.019 * piston) * run - 0.066 * brake + 0.013 * breath;
      const roll = -0.068 * steer * run - 0.051 * side * push - 0.026 * support * run;
      const turn = 0.212 * steer + 0.054 * support * push + 0.051 * breath - 0.167 * slide;
      body.position.x -= load;
      body.position.y -= 0.052 * brake + 0.025 * steer * steer;
      chest.position.z -= 1.11 * pitch;
      chest.position.x += 1.11 * roll;
      chest.rotation.x += pitch;
      chest.rotation.z += roll;
      chest.rotation.y += turn;
      head.rotation.y += 0.332 * steer - turn * 0.57;
      head.rotation.x -= 0.78 * pitch + 0.038 * push + 0.29 * slide;
      head.rotation.z -= 0.71 * roll;
      // The pauldron leads the bracer, the bracer leads the grip. A
      // raised shield has a shorter stroke, heavier tools a slower one.
      const lag = p.hero && (weapon === 1 || weapon === 2) ? 1.3 : 1;
      for (let i = 0; i < 2; i++) {
        const arm = arms[i], d = i ? 1 : -1;
        const drive = (arm.hasShield ? 0.58 : 1) * d;
        const reach = (0.35 + 0.65 * abs(ahead)) * push;
        const lead = (support * 0.137 + swing * 0.077) * reach;
        const curl = sin(phase - 0.508 * lag) * 0.138 * reach;
        arm.upper.rotation.x += drive * (lead + 0.097 * steer) - 0.115 * brake;
        arm.upper.rotation.z += d * (0.044 * run + 0.028 * piston * push) + 0.033 * side * run;
        arm.lower.rotation.x += drive * curl - 0.098 * push + 0.048 * brake;
        arm.weapon.rotation.x -= drive * (curl + sin(phase - 0.87 * lag) * 0.094 * reach);
        arm.weapon.rotation.z -= 0.075 * steer + d * (0.029 * breath + 0.057 * brake);
        if (slide && p.hero && weapon < 3) {
          // The shield leads, the weapon trails outside the hip.
          arm.upper.rotation.x -= (i ? 0.315 : -0.277) * slide;
          arm.upper.rotation.z += d * 0.127 * slide;
          arm.lower.rotation.x -= (i ? 0.168 : 0.115) * slide;
          arm.weapon.rotation.x -= (i ? -0.33 : 0.114) * slide;
        }
      }
    }
    // The armour takes the impact first. The knees take the load while
    // the neck checks the initial snap, then the near elbow and finally
    // the wrist return to guard. Fixed two-handed grips and an active
    // counter have their own chains. Never move a contact at age zero.
    function yieldToBlow(u, gait) {
      const r = u.reaction;
      if (!r?.hit.defender || !gait || gait.flinch || u.action || u.grip || u.cut ||
          u.change || u.bowSnap || u.spell || u.castTime > 0 || u.dash > 0 ||
          u.swing > 0 || u.fall || u.resistance || r.hit.block || r.hit.lethal) return;
      const hit = r.hit, t = 1 - r.life / r.span;
      if (!(t > 0 && t < 1)) return;
      const load = min(1.24, hit.force) * (1 - 0.55 * gait.run);
      const catchUp = ease(t / 0.20) * ease((0.49 - t) / 0.28) * load;
      const absorb = ease((t - 0.075) / 0.337) * ease((0.888 - t) / 0.433) * load;
      const returnToGuard = ease((t - 0.346) / 0.325) * ease((1 - t) / 0.283) * load;
      const side = hit.side || 0, forward = hit.forward ?? -1;
      const torque = 0.623 * side + 0.377 * (hit.yaw || 0);
      const dip = 0.124 * absorb - 0.045 * returnToGuard;
      body.position.y -= 0.113 * absorb;
      body.position.x += 0.087 * side * absorb;
      body.position.z += 0.086 * forward * absorb;
      chest.position.z += dip * forward;
      chest.rotation.x -= dip * forward;
      chest.rotation.y += torque * (0.171 * absorb - 0.086 * returnToGuard);
      chest.rotation.z -= 0.133 * side * absorb;
      head.rotation.y -= torque * (0.172 * catchUp + 0.126 * absorb);
      head.rotation.x += forward * (0.139 * absorb - 0.213 * catchUp - 0.103 * returnToGuard);
      head.rotation.z += side * 0.193 * catchUp;
      if (p.pole || p.bow) return;
      for (let i = 0; i < 2; i++) {
        const a = arms[i], d = i ? 1 : -1;
        const weight = (1 - 0.38 * side * d) * (a.hasShield ? 0.78 : 1);
        a.upper.rotation.z += weight * d * (0.216 * absorb - 0.057 * returnToGuard);
        a.upper.rotation.x += weight * forward * (0.193 * absorb - 0.148 * catchUp);
        a.lower.rotation.x -= weight * (0.312 * absorb - 0.147 * returnToGuard);
        a.weapon.rotation.z += weight * d * (0.177 * absorb - 0.133 * returnToGuard);
      }
    }
    function follow(u, t, g, gait) {
      if (gather && gait) gather(u, t, g, gait, reset);
      if (p.hero && u.reaction) yieldToBlow(u, gait);
    }
    return { face, carry, follow };
  }
  return { bind, dive, forecast };
})();
