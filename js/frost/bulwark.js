"use strict";
// A shield is a finite surface. Its centre and size are shared by the
// hand solver, the visible guard and the simulation. Enemies keep their
// normal health, stagger and armour even while their shield is raised.
const FrostBulwark = (() => {
  const tips = typeof module !== "undefined" ? require("./fletching") : FrostFletching;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { cos, sin, abs, hypot, atan2, min, max } = Math;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const styles = [
    {
      name: "藤木圆盾",
      ...P.shields[0],
      hp: 89,
      turn: 0.775,
      weak: "天陨",
    },
    {
      name: "赤炉铜盾",
      ...P.shields[1],
      hp: 123,
      turn: 0.531,
      weak: "雷链",
    },
    {
      name: "霜晶鸢盾",
      ...P.shields[2],
      hp: 99,
      turn: 0.633,
      weak: "重击",
    },
  ];
  // The character sheet's force already includes weapon type. Armour
  // affixes, runes and set bonuses raise the same quantity.
  const effort = [37, 50, 46, 39, 0, 39, 34];
  function pressure(stats, arm, zone, strong = false, gain = 1, basic = true) {
    if (!effort[arm]) return 0;
    const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
    const force = basic ? A.pressure(stats) : stats.weapon.force * (1 + stats.m.force * 0.01);
    const low = zone === 2 && (strong || arm === 2) ? styles[2].hp : 1;
    return max(low, Math.round(effort[arm] * gain * force));
  }
  const strikeKinds = new Set(["blade", "cross", "arrow", "salvo", "art", "flurry", "riposte", "shuttle"]);
  const rising = 0.233,
    falling = 0.181;
  function create(zone, lesson = false) {
    const s = styles[zone];
    return {
      zone,
      hp: s.hp,
      lift: lesson ? 1 : 0,
      wait: 0,
      hold: lesson ? 1 : 0,
      lesson,
      age: 0,
      back: 0,
      twist: 0,
    };
  }
  const scale = P.guardScale,
    centre = P.shieldFace;
  function ready(e) {
    const a = e.buckler;
    return !!(
      a &&
      a.hp > 0 &&
      a.lift >= 0.887 &&
      !e.wind &&
      !(e.stun > 0) &&
      !(e.breach > 0) &&
      !(e.opening > 0) &&
      e.hp > 0
    );
  }
  function lower(a, delay) {
    a.hold = 0;
    a.wait = max(a.wait, delay);
  }
  // The guard can pivot a little but cannot snap to a target that dashes
  // past it. After committing there is time to circle or bait the swing.
  function step(g, e, dt) {
    const a = e.buckler;
    if (!a) return false;
    a.wait = max(0, a.wait - dt);
    a.age += dt;
    if (a.hp <= 0) return a.lesson;
    if (e.stun > 0 || e.wind || e.hp <= 0 || e.opening > 0 || e.breach > 0) lower(a, 0.434);
    const x = g.h.x - e.x,
      z = g.h.z - e.z;
    const d = hypot(x, z);
    const bearing = atan2(x, z);
    if (g.intro > 0) return false;
    if (
      !a.hold &&
      !a.wait &&
      e.swing <= 0 &&
      (d < 4.549 || a.lesson) &&
      d > 0.649 &&
      (!e.squad || cos(bearing - e.angle) > 0.985)
    ) {
      if (!e.squad) e.angle = bearing;
      a.hold = a.lesson ? 1 : 1.014;
      a.age = 0;
      a.twist = a.back = 0;
      a.ring = null;
    }
    if (a.hold > 0) {
      const pivot = styles[a.zone].turn * dt;
      e.angle += clamp(atan2(sin(bearing - e.angle), cos(bearing - e.angle)), -pivot, pivot);
      a.lift = min(1, a.lift + dt / rising);
      if (a.lift >= 1 && !a.lesson) {
        a.hold = max(0, a.hold - dt);
        if (!a.hold) lower(a, 3.41);
      }
      if (!a.lesson && d > 1.371 && cos(bearing - e.angle) > 0.295) {
        const delta = min(dt * (a.zone === 1 ? 1.426 : 1.783), d - 1.371);
        const ox = e.x,
          oz = e.z;
        g.moveBy(e, delta * sin(e.angle), delta * cos(e.angle));
        e.walk += hypot(e.x - ox, e.z - oz) * 4.673;
      }
      e.cool = max(0, e.cool - dt);
      return true;
    }
    if (a.lift > 0) a.lift = max(0, a.lift - dt / falling);
    return a.lesson || (!e.wind && e.stun <= 0 && a.lift > 0);
  }
  // Resolve the ray through the front plane. The lower corners of a
  // heater and rim of a round shield are hollow outside their outline.
  function meet(e, origin, arm, strong = false) {
    // A paired finisher crosses the face at chest height on both beats.
    // Prediction, HUD and impact must use the same point on a raised guard.
    const high = strong && arm !== 3 && arm !== 6;
    if (!ready(e)) return null;
    const a = e.buckler;
    const p = P.shieldFrame(e);
    const sn = sin(p.angle),
      cs = cos(p.angle);
    const dx = origin.x - e.x,
      dz = origin.z - e.z;
    const toward = dx * sn + dz * cs;
    if (toward <= 0.241 || dx * sin(e.angle) + dz * cos(e.angle) <= 0.241) return null;
    const radius = [0.063, 0.129, 0.185, 0.024, 0.045, 0.073, 0.051][arm] || 0.04;
    const y = high ? 0.265 : arm === 3 ? 0.046 : -0.014;
    const dy = abs(y) / p.h;
    const half = p.w * P.guardSpan(a.zone, y / p.h);
    // Solve z + curve*((slope*z-x)/w)^2 = zBoss - rise.
    // A flat projection at the boss misses an edge once the grip turns.
    const slope = (dx * cs - dz * sn) / toward,
      curve = p.curve / (p.w * p.w);
    const rise = p.curve * dy * dy;
    const b = 1 - 2 * curve * slope * p.x,
      c = p.z - rise - curve * p.x * p.x;
    const disc = b * b + 4 * curve * slope * slope * c;
    if (disc < 0) return null;
    const depth = (2 * c) / (b + Math.sqrt(disc));
    if (!(depth > 0)) return null;
    const x = slope * depth - p.x;
    if (abs(x) > half + radius) return null;
    const offset = clamp(x, -half, half);
    const across = p.x + offset,
      side = offset / p.w;
    const reach = p.z - p.curve * side * side - rise;
    return { x: e.x + across * cs + reach * sn, z: e.z - across * sn + reach * cs, y: p.y + y, side };
  }
  const charged = (source) => source === "art" || source === "salvo" || source === "riposte";
  // A slow projectile and the rebounding rim can cross more than once
  // in a tick. Follow time forward. Search only for an entering root,
  // testing the outline at that instant, before carrying a pin with the
  // same plate coordinate to the pose at the end of the frame.
  function sweptFace(e, o, dx, dz, height, drift, now) {
    const { remaining, spin, vx, vz } = drift;
    const nose = o.nose ?? 0.088,
      width = o.radius ?? 0.04;
    const X = o.x - e.x + dx * nose + vx * remaining;
    const Z = o.z - e.z + dz * nose + vz * remaining;
    const ux = dx - vx,
      uz = dz - vz;
    const length = hypot(ux, uz) * remaining;
    if (hypot(X, Z) > 1.469 + width + length) return null;
    let across = 0,
      depth = 0,
      y = 0;
    const at = (t) => {
      const tail = remaining - max(0, t);
      const p = P.shieldFrame(e, tail / o.speed);
      const facing = p.angle - spin * tail;
      const sn = sin(facing),
        cs = cos(facing);
      const x = X + ux * t,
        z = Z + uz * t;
      const dist = hypot(o.x - o.ox + dx * (t + nose), o.z - o.oz + dz * (t + nose));
      y = height(o.id, (o.after?.age ?? 0) + max(0, dist - nose) / o.speed, o);
      across = x * cs - z * sn - p.x;
      depth = x * sn + z * cs - p.z;
      return depth + p.curve * ((across / p.w) ** 2 + ((y - p.y) / p.h) ** 2);
    };
    const steps = Math.min(
      512,
      Math.max(1, Math.ceil(max((remaining / o.speed) * 480, length / 0.079, abs(spin * remaining) * 32))),
    );
    let lo = 0,
      left = at(lo);
    // A release inside one arrowhead's length of the board can start
    // slightly embedded. Never catch a shot entering through the back.
    if (left <= 0) {
      lo = -max(0, 2 * nose - 0.004);
      left = at(lo);
    }
    // The instant of the impulse is a corner of this curve. Its
    // one-sided velocities can straddle zero even when both endpoint
    // separations are positive. Visit that point explicitly.
    const impulse = remaining - e.buckler.age * o.speed;
    for (let i = lo < 0 ? 0 : 1; i <= steps; i++) {
      let upper = (i * remaining) / steps;
      if (impulse > lo && impulse < upper) {
        upper = impulse;
        i--;
      }
      const right = at(upper);
      if (left > 0 && right <= 0) {
        let a = lo,
          b = upper;
        for (let j = 0; j < 22; j++) {
          const m = (a + b) * 0.5;
          if (at(m) > 0) a = m;
          else b = m;
        }
        const t = (a + b) * 0.5;
        at(t);
        const u = abs(across) / (now.w + width),
          v = (y - now.y) / (now.h + width + 0.005);
        if (abs(v) <= 1 && u <= P.guardSpan(e.buckler.zone, v)) {
          const c = cos(now.angle),
            s = sin(now.angle);
          const X = now.x + across,
            Z = now.z + depth;
          return {
            at: max(0, t),
            mark: { x: e.x + X * c + Z * s, z: e.z - X * s + Z * c, y, side: clamp(across / now.w, -1, 1) },
          };
        }
      }
      lo = upper;
      left = right;
    }
    return null;
  }
  // Intersect a straight arrow with the convex face before testing a
  // body capsule. Estimate the arrow height at the actual crossing, not
  // at the end of the current frame. All distances are measured from
  // the leading end of the arrow (8.8 cm ahead of the draw origin).
  function flight(
    e,
    o,
    dx,
    dz,
    height,
    drift = /** @type {{vx:number,vz:number,remaining:number,spin:number}|null} */ (null),
  ) {
    if (!ready(e)) return null;
    const vx = drift?.vx || 0,
      vz = drift?.vz || 0,
      remaining = drift?.remaining || 0,
      spin = drift?.spin || 0;
    const nose = o.nose ?? 0.088,
      width = o.radius ?? 0.04;
    const p = P.shieldFrame(e);
    const recoil = e.buckler.back > 0 && e.buckler.age < 0.814 + remaining / o.speed;
    if (drift && remaining > 0 && (spin || recoil)) return sweptFace(e, o, dx, dz, height, drift, p);
    // t includes the arrowhead. Gravity stays in the world frame.
    // Translation and yaw are relative to the moving convex plate.
    const x = o.x - e.x + vx * (remaining + nose),
      z = o.z - e.z + vz * (remaining + nose);
    const zone = e.buckler.zone,
      curve = p.curve;
    let t = 0,
      y = p.y,
      rise = 0,
      u = 0,
      side = 0;
    const sn = sin(p.angle),
      cs = cos(p.angle);
    const toward = -((dx - vx) * sn + (dz - vz) * cs);
    const start = x * sn + z * cs;
    if (toward < 0.178 || start < p.z - 0.322) return null;
    const lateral = x * cs - z * sn - p.x;
    const cross = (dx - vx) * cs - (dz - vz) * sn;
    const qa = curve * (cross / p.w) ** 2;
    const qb = -toward + (2 * curve * cross * lateral) / (p.w * p.w);
    // Refine the entry root of the parabola at the crossing height.
    for (let i = 0; i < 5; i++) {
      const last = t;
      const qc = start - p.z + curve * (lateral / p.w) ** 2 + rise;
      const disc = qb * qb - 4 * qa * qc;
      if (disc < 0 || qb >= 0) return null;
      t = (2 * qc) / (-qb + Math.sqrt(disc));
      if (!Number.isFinite(t) || t < -nose + 0.004 || t > 16.5) return null;
      const length = hypot(o.x + dx * t - o.ox, o.z + dz * t - o.oz);
      y = height(o.id, (o.after?.age ?? 0) + max(0, length - nose) / o.speed, o);
      rise = curve * ((y - p.y) / p.h) ** 2;
      u = abs(lateral + cross * t) / (p.w + width);
      side = clamp((lateral + cross * t) / p.w, -1, 1);
      if (i >= 3 && abs(t - last) < 1e-9) break;
    }
    const v = (y - p.y) / (p.h + width + 0.005);
    if (abs(v) > 1 || u > 1) return null;
    if (u > P.guardSpan(zone, v)) return null;
    const at = max(0, t - nose);
    return {
      at,
      mark: { x: o.x + dx * t + vx * (remaining - at), z: o.z + dz * t + vz * (remaining - at), y, side },
    };
  }
  function hurt(g, e, a, loss, source, origin, mark, strong, combo, pass, school) {
    const s = styles[a.zone];
    const n = min(a.hp, max(1, Math.round(loss)));
    a.hp -= n;
    const broken = a.hp <= 0;
    if (g.practice && g.practice.started < 0) g.practice.started = g.time;
    const drive = source === "shieldDrive";
    const angle = drive ? mark.angle : (origin.shaftYaw ?? atan2(e.x - origin.x, e.z - origin.z));
    const face = centre(e);
    const normal = drive
      ? angle
      : e.angle + face.yaw + Math.atan2(2 * face.curve * mark.side, face.w) + Math.PI;
    const tip =
      origin.head === undefined
        ? null
        : tips.resolve(origin.head, s.material, cos(angle - normal), 1, false, true);
    const side = pass ? -pass.hand : combo === 1 ? -1 : 1;
    const force = clamp(0.617 + loss / 174, 0.523, 1.683);
    const hit = {
      e,
      x: e.x,
      z: e.z,
      angle,
      side: mark.side,
      forward: -1,
      yaw: side,
      force,
      star: -1,
      school,
      source,
      combo,
      part: null,
      crit: false,
      n,
      lethal: false,
      broken,
      defender: false,
      fromX: origin.x,
      fromZ: origin.z,
      heavy: strong || broken,
      boss: false,
      material: s.material,
      block: true,
      shieldFace: true,
      shaftSlope: origin.shaftSlope,
      tip,
      pommel: origin.pommel === true,
    };
    const q = P.contact(g, e, hit);
    q.x = mark.x;
    q.y = mark.y;
    q.z = mark.z;
    q.normal = normal;
    const push = drive ? angle : angle + mark.side * 0.222;
    if (drive) {
      q.push = angle;
      q.speed = mark.speed;
    }
    const weight = P.profile(g, e)[1];
    const speed = clamp(q.speed, 0.667, 2.761) / Math.sqrt(weight);
    P.strikeShield(a, clamp(speed * 0.776, 0.46, 1.33), clamp(mark.side + 0.37 * side, -1, 1));
    P.transmit(e, { point: { ...q, push, speed: 0.652 * speed }, local: 1, yaw: a.twist });
    P.kick(e, push, 0.652 * speed, a.twist * 0.481, -0.07, weight);
    if (drive) {
      g.tally.bashes++;
      g.tally.bashWear += n;
    } else if (!school && source !== "stray") {
      P.grip(g, { ...hit, point: q });
      if (g.art.cut?.id < 3 && source === "blade") g.art.cut.stopped = true;
      g.tally.blockedByShield++;
    }
    if (broken) {
      a.lift = 1;
      a.hold = 0;
      e.wind = null;
      e.stun = max(e.stun, 1.16);
      e.staggered = max(e.staggered || 0, 0.51);
      e.cool = max(e.cool, 0.731);
      e.opening = 1.319;
      e.turned = false;
      e.knockX = sin(push) * speed * 1.91;
      e.knockZ = cos(push) * speed * 1.91;
      g.tally.shieldsBroken++;
      g.tally.openings++;
    } else {
      e.knockX = sin(push) * speed * 0.637;
      e.knockZ = cos(push) * speed * 0.637;
    }
    if (drive) {
      e.knockX = sin(push) * mark.speed;
      e.knockZ = cos(push) * mark.speed;
    }
    g.emit("shieldHit", { ...hit, point: q });
  }
  // A blocked blow must not trigger leech, a free execution, a combo
  // explosion or a second hit on the same target. A spell still deals its
  // full health damage if it also destroys the shield.
  function receive(g, e, source, origin, stroke, pass, force) {
    if (!ready(e)) return 0;
    const a = e.buckler;
    if (!strikeKinds.has(source)) {
      const fire = a.zone === 0 && source === "meteor",
        storm = a.zone === 1 && source === "chain";
      if (fire || storm) {
        const sn = sin(e.angle),
          cs = cos(e.angle),
          q = centre(e);
        const from = { x: e.x + sn, z: e.z + cs };
        hurt(
          g,
          e,
          a,
          a.hp,
          source,
          from,
          { x: e.x + q.z * sn + q.x * cs, y: q.y, z: e.z + q.z * cs - q.x * sn, side: 0 },
          true,
          -1,
          null,
          fire ? 1 : 3,
        );
      }
      return 0;
    }
    const shuttle = source === "shuttle";
    const arm = source === "arrow" || source === "salvo" || shuttle ? 3 : g.s.equip[0]?.imprint?.skin || 0;
    const combo = source === "blade" ? g.h.combo : stroke;
    const strong = charged(source) || (combo === 2 && (!pass || pass.last));
    const mark = arm === 3 && "shieldRay" in origin ? origin.shieldRay : meet(e, origin, arm, strong);
    if (!mark) {
      // One chance per committed stance. Sidestepping doesn't also
      // deplete the shield or apply an unearned break stun.
      lower(a, 0.965);
      a.lift = min(0.86, a.lift);
      e.cool = max(e.cool, 0.56);
      g.tally.flanks++;
      g.emit("flank", { x: e.x, z: e.z });
      return 1;
    }
    const gain = source === "art" ? clamp(force * 1.37, 1.55, 3.331) : strong ? 1.846 : 1;
    // A thrown blade crosses the same raised rim as an arrow but has
    // neither the equipped weapon's mass nor a fitted arrowhead.
    const loss = shuttle ? 31 * force * (1 + g.attributes.m.force * 0.01) : pressure(
      g.attributes,
      arm,
      a.zone,
      strong,
      arm === 5
        ? gain * clamp(force, 0.88, 1.39)
        : arm === 3
          ? gain * tips.styles[origin.head ?? 0].shield
          : gain,
      source === "blade" || source === "cross" || source === "arrow",
    );
    hurt(g, e, a, loss, source, origin, mark, strong, combo, pass, 0);
    return -1;
  }
  function bash(g, e, mark, loss) {
    hurt(g, e, e.buckler, loss, "shieldDrive", g.h, mark, true, -1, null, 0);
  }
  function stray(g, e, origin, mark) {
    const i = e.buckler.zone;
    hurt(g, e, e.buckler, [26, 34, 32][i], "stray", origin, mark, false, -1, null, i);
  }
  return { styles, pressure, create, centre, ready, scale, step, meet, flight, receive, stray, bash, smooth };
})();
if (typeof module !== "undefined") module.exports = FrostBulwark;
