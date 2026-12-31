"use strict";
// A visual bearing for free movement. World can reverse in one tick.
// Keep that bearing for damage, targeting and navigation. Only the
// shoulders, eyes and the local frame of the walking rig turn in stages.
Art.momentum = (() => {
  const { PI, atan2, sin, cos, hypot, exp, abs, min, max, tanh } = Math;
  const damping = 0.88, frequency = Math.sqrt(1 - damping * damping);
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
  // A newly acquired flank target changes the close guard immediately.
  // Start both arms from the guard that was actually on screen. Keep the
  // bone lengths, and steer the tool in the fighter's frame so bending
  // the elbow cannot add a second arc to the blade or shield.
  function openingGuard(chest, arms) {
    const q = () => new Art.T.Quaternion();
    const pose = arms.map(() => ({ shoulder: q(), elbow: q(), tool: q() }));
    const chain = q(), tool = q();
    const wrist = (a) => chain.copy(chest.quaternion).multiply(a.upper.quaternion).multiply(a.lower.quaternion);
    return {
      save() {
        for (let i = 0; i < arms.length; i++) {
          const a = arms[i], b = pose[i];
          b.shoulder.copy(a.upper.quaternion);
          b.elbow.copy(a.lower.quaternion);
          b.tool.copy(wrist(a)).multiply(a.weapon.quaternion);
        }
      },
      blend(weight) {
        for (let i = 0; i < arms.length; i++) {
          const a = arms[i], b = pose[i];
          tool.copy(wrist(a)).multiply(a.weapon.quaternion).slerp(b.tool, weight);
          a.upper.quaternion.slerp(b.shoulder, weight);
          a.lower.quaternion.slerp(b.elbow, weight);
          a.weapon.quaternion.copy(wrist(a).invert()).multiply(tool);
        }
      },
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
      // Forget the previous exchange on a seek. If this frame itself
      // contains a recovery, rebuild it from the cut's absolute age.
      if (reset) last = null;
      if (!g?.art || g.town || !(g.combo > 0) || g.result || u.fall ||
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
    const burden = p.hero ? [1, 1.16, 1.32, 1, 1.1, 1.17, 0.93][weapon] ?? 1 : mass;
    const rate = (p.hero ? 16.67 : p.mage ? 16.1 : 14.66) / mass;
    let bank = 0, trail = 0, extension = 1;
    let at = -Infinity, x = 0, z = 0, zone, yaw = 0, omega = 0, steer = 0;
    let side = 0, ahead = 1, source = null;
    let soft = false, reset = false, relaxed = false;
    let pivot = null, offset = 0, span = 0, passed = null;
    let guard = null, resting = null, opening = false;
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
      // Pressure at a wall or against an animal loads the shoulder.
      // Suppress the arm swing, but still let the feet turn away.
      const stepping = !(u.fall || u.action || u.bowSnap || u.spell || u.wind || u.cut ||
        u.change || u.castTime > 0 || u.swing > 0 || u.stun > 0 ||
        u.reaction || u.spellDue || u.breach > 0 || u.buckler?.lift > 0 || u.rush || u.charging ||
        u.intent || u.showCut || actor.userData.bind || g?.result);
      soft = stepping && !u.resistance;
      // A sentry can turn back to the player on the very tick its
      // attack misses. The far end of that swing is still in motion.
      // Let the feet turn under it without adding a running arm swing.
      const miss = !p.hero && !p.boss && !p.knell && !u.wind && u.swing > 0 &&
        !u.fall && !u.reaction && !(u.stun > 0) && !g?.result && actor.userData.bind?.miss;
      // A charged halberd has its own turn after passing a target.
      // Finish that one turn on the same mark. Merely acquiring a
      // distant target with the mouse still needs a planted pivot.
      const finishPass = passed && passed === g?.sight && !g.lock && !u.cut;
      passed = u.poleFacing ? g.sight : null;
      // An ordinary attack can start with the target behind the
      // knight. Turn into it during its existing wind-up. Start
      // from the displayed belt, never the newly acquired target line.
      const c = u.cut;
      // Taking damage can leave the swing intact. Keep turning on its
      // clock while the joints absorb the hit, even if it landed just
      // before acquisition. A block or a forced displacement takes over.
      const hit = u.reaction?.hit;
      const interrupted = u.reaction && (!hit?.defender || hit.block || hit.lethal || hit.broken);
      const a = u.action;
      const draw = a && g?.art?.volley?.draw;
      // At 0.65 m/s the remaining knockback carries the feet just
      // 5 cm under floor drag. Let them plant again for the next turn.
      const pushed = (u.knockX || u.knockZ) && hypot(u.knockX || 0, u.knockZ || 0) > 0.65;
      const mobile = p.hero && !reset && !u.fall && !interrupted && !u.stun &&
        !u.change && !pushed && !(g?.art?.guard > 0);
      // A dodge or a new stride can start as a glancing hit wears off.
      const slip = mobile && hit?.defender && (evading || u.reaction.life < 0.42 * u.reaction.span) &&
        !a && !c && !u.spell && !u.bowSnap;
      const free = mobile && !evading;
      // Walking can resume during a follow-through. Keep the original
      // line through release and until the arrow has cleared the hands.
      // A last-hit spell can clear its own echo when the wave advances.
      // Its wrist is still recovering on the ordinary swing clock.
      const spentSpell = !u.spell && u.cast > 0 && u.cast < 4 && u.swing > 0 && u.swing < 0.32;
      const spentArt = a?.strike > 0 && a.strike < 0.5 && !(g?.combo > 0);
      const recovering = free && !c && (a
        ? (a.ease > 0 || spentArt) && !draw && !a.held && !a.recoil && !a.press
        : u.spell?.age > 0 || spentSpell || (u.bowSnap?.age > 0.15 && u.swing <= 0));
      const blade = free && !a && c && c === g?.art?.cut &&
        (c.id <= 2 || c.id === 5 || c.id === 6) && !c.crossing && !c.wide &&
        !c.special && !c.fixture && !c.stopped && !c.bite && !c.wall && !c.taken?.size && c.age < c.wind;
      // A new draw steers the feet even as the arms finish a charged shot.
      const ranged = free && draw && draw.id === a.id && (a.id === 3 || a.id === 4) &&
        !a.held && !a.guard && !a.press && !a.recoil && !u.bowSnap && draw.life > 0;
      // Spell poses are transient. Follow the live cast itself so that a
      // repeated frame can't restart the pivot after a roll.
      const spell = free && u.spell?.age < 0 && g?.art?.casting?.pending[0];
      const charge = free && a?.held && g?.art?.held && g.art;
      // On a short tap the shoulder can still be turning into a charge
      // on the release tick. The opening slash has its own preparation.
      // Finish the remaining turn by its first possible contact.
      const lead = free && c?.special && c.id === 6 && c === g?.art?.assault &&
        !c.taken?.size && c.parts?.[0];
      const flurry = lead && c.age < lead.wind - lead.half;
      const start = blade || flurry ? c : ranged ? draw : spell || charge || null;
      if (!blade || c !== pivot || g.result || g.town) opening = false;
      if (!start) pivot = null;
      else if (pivot !== start) {
        offset = wrap(yaw - target);
        if (abs(offset) > PI - 0.001) offset = (omega < 0 ? 1 : -1) * abs(offset);
        if (blade) {
          // face() runs before the current pose resets the arms. Take
          // this sample only once, never on a redraw or late replay seek.
          if (resting === g.art && c.id === weapon && abs(offset) > 0.08 &&
              !g.result && !g.town && c.age <= dt + 0.001) {
            (guard ??= openingGuard(chest, arms)).save();
            opening = true;
          }
          // A chase can start a short cut at age zero on the same
          // frame it finishes its last step. Carry the velocity of
          // that step through the handoff, once, even on a redraw.
          if (c.age === 0 && c.parts && offset * omega < 0)
            offset += Math.sign(omega) * min(abs(omega) * dt, abs(offset) * 0.23);
          // The paired finisher has two windows. Only the leading
          // hand sets the deadline for aligning both of them.
          const first = c.parts?.[0] || c;
          span = max(first.wind - first.half, (approach.get(c) ?? first.wind) * 0.98);
        } else if (flurry) {
          span = lead.wind - lead.half;
        } else if (charge) {
          // Turn as the weapon rises. Even an early release takes
          // over immediately at the committed attack heading.
          span = 0.135;
        } else if (spell) {
          // Even the briefest tap must be aligned on the release tick.
          span = spell.style.wind;
        } else {
          // Seat the bow for the last 15% of the draw. The staff
          // only needs to line up its tip before the spark leaves.
          span = draw.span * (draw.id === 3 ? 0.85 : 0.91);
        }
        pivot = start;
      }
      // Formation.survey already integrates acceleration for a sentry.
      // A second filter here would turn its planted foot off the mark.
      const turning = miss || slip || recovering || (stepping && !u.squad);
      if (reset || !turning) {
        yaw = target;
        const age = ranged ? draw.span - draw.life : spell ? spell.age : charge ? charge.elapsed : c?.age;
        if (pivot && age < span) {
          // Ease out of the pivot by the first predicted touch. Read
          // stroke time so a hit stop or a second camera can't advance it.
          const q = clamp(age / span);
          // If the windup and belt turn the same way, give the
          // weapon shoulder a lead and finish more of the pivot on
          // extension. The planted boot brakes before contact.
          const together = blade ? Math.sign(offset) * (pivot.combo === 1 ? -1 : 1) : 0;
          const progress = q - together * (pivot.id ? 0.088 : 0.187) * q * (1 - q);
          const rise = blade || flurry ? 0 : 0.15, brake = pivot.id ? 0.225 : 0.15;
          const travel = 1 - 0.5 * (rise + brake);
          const remain = progress < rise ? travel - progress ** 2 / (2 * rise) :
            progress < 1 - brake ? 1 - 0.5 * brake - progress : (1 - progress) ** 2 / (2 * brake);
          yaw += offset * (remain / travel);
        }
        omega = soft && u.squad ? u.squad.rate || 0 : 0;
        steer = tanh(omega * 0.049);
        side = 0;
        ahead = 1;
      } else if (dt > 0) {
        // Integrate the damped turn exactly. A little less damping
        // spreads an about-face over more frames without delaying the
        // catch. Stop at the first crossing, so the feet never hunt.
        let error = wrap(yaw - target);
        if (abs(error) > PI - 0.001) error = (omega < 0 ? 1 : -1) * abs(error);
        const speed = evading ? 29.8 : rate;
        const drag = evading ? speed : damping * speed;
        const w = evading ? 0 : speed * frequency;
        const decay = exp(-drag * dt), c = cos(w * dt);
        const s = w ? sin(w * dt) / w : dt;
        const next = (error * c + (omega + drag * error) * s) * decay;
        omega = (omega * c - (drag * omega + speed * speed * error) * s) * decay;
        // A sighted stance has an exact target line. Leave small sight
        // corrections to the aiming solver instead of chasing the reticle.
        yaw = target + next;
        if (error * next < 0 || (abs(next) < 0.0006 && abs(omega) < 0.018) ||
            (p.hero && !evading && (g?.sight || g?.lock) && (finishPass || abs(next) < 0.08))) {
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
      // Torso and grip have separate response times. Advance each
      // once per pose, with no stored state in the game or save data.
      if (!soft || reset) {
        bank = trail = 0;
        extension = 1;
      } else if (dt > 0) {
        extension += (abs(ahead) - extension) * (1 - exp(-dt * 15.6));
        bank += (steer - bank) * (1 - exp(-dt * 26 / mass));
        trail += (bank - trail) * (1 - exp(-dt * 15 / burden));
      }
      resting = p.hero && (weapon < 3 || weapon === 6) && soft && !evading && !relaxed &&
        !u.grip && !u.knockX && !u.knockZ ? g?.art : null;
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
      const drive = (0.3 + 0.7 * speed) * run;
      const phase = 2 * PI * (gait.phase - gait.duty * 0.5);
      const contact = cos(phase), swing = sin(phase);
      const planted = gait.stanceLoad ?? contact * run;
      const launch = gait.launch || 0, stop = gait.brake || 0;
      const land = gait.absorb || 0, toe = gait.push || 0;
      const breath = relaxed ? (1 - run) * sin(t * 1.29 + 0.38 * sin(0.69 * t)) : 0;
      const striding = (0.35 + 0.65 * extension) * drive;
      const lead = steer - trail;
      // Step over the planted leg. The belt travels towards the foot
      // before the chest compresses, then the toes send the chest up.
      // Lean about the belt, leaving space at the collar for the chin.
      const shift = planted * (0.067 - 0.033 * speed) - 0.035 * bank * drive;
      const rise = 0.022 * toe - 0.027 * land - 0.019 * stop;
      const pitch = 0.069 * drive + 0.121 * launch - 0.062 * stop +
        0.042 * land - 0.019 * toe + 0.013 * breath;
      const roll = -(0.091 * bank + 0.048 * side + 0.052 * lead) * drive - 0.048 * planted;
      const turn = 0.189 * steer + 0.092 * lead + 0.064 * contact * striding +
        0.045 * swing * drive + 0.051 * breath - 0.167 * slide;
      body.position.x -= shift;
      body.position.y -= 0.032 * bank * bank;
      chest.position.z -= 1.11 * pitch;
      chest.position.x += 1.11 * roll;
      chest.position.y += rise;
      chest.rotation.x += pitch;
      chest.rotation.z += roll;
      chest.rotation.y += turn;
      // The eyes acquire the next lane before the sternum. Let the
      // helmet level out while the shield still follows the turn.
      head.rotation.y += 0.403 * steer + 0.129 * lead - 0.67 * turn;
      head.rotation.x -= 0.78 * pitch + 0.046 * drive + 0.29 * slide - 0.022 * stop;
      head.rotation.z -= 0.75 * roll + 0.041 * bank;
      // Replace the generic parade swing. A loaded arm follows the
      // shoulder, curls through the passing pose and uncurls on the
      // backswing. The heavier hand and the braced shield travel less.
      for (let i = 0; i < 2; i++) {
        const arm = arms[i], d = i ? 1 : -1;
        const shield = arm.hasShield;
        const inertia = shield ? 1.19 : i ? 0.94 : burden;
        const weight = shield ? 0.57 : 1 / inertia;
        const reach = weight * striding;
        const offset = (inertia - 1) * 0.71;
        const stroke = 0.484 * sin(phase + 0.191 - offset) + 0.043 * sin(3 * phase - 0.32);
        const elbow = 0.139 * sin(phase - 0.713 - offset);
        const palm = 0.114 * sin(phase - 1.049 - offset);
        const damp = inertia * (0.107 * bank + 0.065 * lead);
        const tuck = 0.14 * launch + 0.104 * stop + 0.094 * abs(steer);
        arm.upper.rotation.x += d * (stroke * reach - 0.38 * (gait.step || 0) + damp * weight) -
          0.11 * stop + 0.046 * land;
        arm.upper.rotation.z += d * (0.045 * run + 0.041 * toe + 0.052 * tuck) +
          0.064 * side * drive - 0.087 * trail;
        arm.upper.rotation.y -= 0.115 * bank * weight;
        arm.lower.rotation.x += d * elbow * reach - 0.117 * drive - tuck + 0.07 * toe;
        arm.weapon.rotation.x -= d * (elbow * 0.73 + palm) * reach - tuck * 0.61;
        arm.weapon.rotation.z -= 0.123 * trail * inertia + d * (0.029 * breath + 0.075 * stop);
        if (slide && p.hero && weapon < 3) {
          arm.upper.rotation.x -= (i ? 0.315 : -0.277) * slide;
          arm.upper.rotation.z += d * 0.127 * slide;
          arm.lower.rotation.x -= (i ? 0.168 : 0.115) * slide;
          arm.weapon.rotation.x -= (i ? -0.33 : 0.114) * slide;
        }
      }
    }
    // Loadpath and Limbs already resolve the pressure at the struck
    // facet. The rest of the body has to catch that load. Take up the
    // slack in the neck, flex into the planted leg, then draw the two
    // arms back to guard at different times. Sample the impact clock,
    // including during a pause or when seeking a recording.
    function yieldToBlow(u, gait) {
      const r = u.reaction, hit = r.hit;
      if (!hit || !gait || gait.flinch || u.action || u.grip || u.cut || u.wind || u.charging ||
          u.change || u.bowSnap || u.spell || u.castTime > 0 || u.dash > 0 ||
          u.swing > 0 || u.fall || u.resistance || hit.block || hit.lethal ||
          actor.userData.bind || u.buckler?.lift > 0) return;
      const point = hit.point, hero = hit.defender;
      // A chained staff or offhand strike still needs its measured
      // target. Never pull it away before the second edge arrives.
      if (!hero && (!point || !u.flex || point.arm >= 5 || hit.source === "direct")) return;
      const t = 1 - r.life / r.span;
      if (!(t > 0 && t < 1)) return;
      const mark = actor.userData.contactMarks?.get(point);
      const low = mark?.joint === "leg";
      const helm = mark?.joint === "head";
      const heavy = clamp(-(point?.vertical || 0) / 1.5);
      const hard = clamp((point?.elastic || 0) / 0.327);
      const mass = Math.sqrt(max(0.76, min(3.3, point?.mass || 1)));
      const held = p.boss ? 0.37 : u.staggered > 0 ? 0.56 : p.elite ? 0.77 : 1;
      const force = min(1.29, hit.force ?? 0.7) * (1 - 0.55 * gait.run);
      const load = hero ? force : held * force / mass;
      const side = min(1, max(-1, hit.side || 0)), forward = hit.forward ?? -1;
      const torque = 0.623 * side + 0.377 * (hit.yaw || 0);
      // A downward hammer sinks the hips earlier. A high blow reaches
      // the neck first. Let flexible armour distribute the impulse
      // over more of the early part of the reaction.
      const snap = 0.212 - 0.043 * hard - (helm ? 0.048 : 0) + (low ? 0.102 : 0);
      const knee = 0.438 - 0.054 * heavy - (low ? 0.12 : 0) + 0.037 * (mass - 1);
      const catchUp = ease(t / snap) * ease((0.497 - t) / (0.497 - snap)) * load;
      const absorb = ease((t - 0.057) / (knee - 0.057)) * ease((0.916 - t) / (0.916 - knee)) * load;
      const recover = ease((t - 0.381) / 0.302) * ease((1 - t) / 0.317) * load;
      const dip = (hero ? 0.127 : 0.081) * absorb - 0.054 * recover;
      body.position.y -= ((hero ? 0.12 : 0.064) + 0.041 * heavy) * absorb;
      body.position.x += (hero ? 0.087 : 0.029) * side * absorb;
      body.position.z += (hero ? 0.086 : 0.034) * forward * absorb;
      chest.position.z += dip * forward;
      chest.rotation.x -= dip * forward;
      chest.rotation.y += torque * ((hero ? 0.171 : 0.094) * absorb - 0.089 * recover);
      chest.rotation.z -= side * (0.122 * absorb - 0.046 * recover);
      const brace = helm ? 0.24 : 1;
      head.rotation.y -= torque * (brace * 0.18 * catchUp + 0.124 * absorb - 0.081 * recover);
      head.rotation.x += forward * (0.144 * absorb - 0.205 * catchUp * brace - 0.105 * recover);
      head.rotation.z += side * (0.149 * catchUp * brace - 0.077 * absorb);
      if (p.pole || p.bow || p.mage) return;
      for (let i = 0; i < 2; i++) {
        const a = arms[i], d = i ? 1 : -1;
        const near = mark?.side ? mark.side * d : -side * d;
        const weight = (1 + 0.31 * near) * (a.hasShield ? 0.63 : 1) * (hero ? 1 : 0.62);
        const delay = 0.087 - 0.051 * near + (a.hasShield ? 0.037 : 0) + (i ? 0 : 0.092 * (burden - 1));
        const elbow = ease((t - delay) / 0.325) * ease((0.867 - t) / 0.401) * load;
        const grip = ease((t - 1.34 * delay) / 0.362) * ease((0.925 - t) / 0.366) * load;
        const unwind = ease((t - 0.469 - delay) / 0.201) * ease((1 - t) / 0.216) * load;
        a.upper.rotation.z += weight * d * (0.193 * absorb - 0.073 * recover);
        a.upper.rotation.x += weight * forward * (0.199 * absorb - 0.115 * catchUp);
        a.lower.rotation.x -= weight * (0.301 * elbow - 0.127 * unwind);
        a.weapon.rotation.z += weight * d * (0.189 * grip - 0.127 * unwind);
      }
    }
    function follow(u, t, g, gait) {
      if (gather && gait) gather(u, t, g, gait, reset);
      // Transfer only the ready pose. The stroke, measured edge and
      // armour clearance still solve afterwards at the original times.
      if (opening) {
        const duration = min(span * 0.73, 0.09);
        if (u.cut.age < duration) guard.blend(1 - ease(u.cut.age / duration));
      }
      if (u.reaction) yieldToBlow(u, gait);
    }
    return { face, carry, follow };
  }
  return { bind, dive, forecast };
})();
