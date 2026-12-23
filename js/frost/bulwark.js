"use strict";
// A shield is a finite surface. Its centre and size are shared by the
// hand solver, the visible guard and the simulation. Enemies keep their
// normal health, stagger and armour even while their shield is raised.
const FrostBulwark = (() => {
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
  const strikeKinds = new Set(["blade", "cross", "arrow", "salvo", "art", "flurry", "riposte"]);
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
    const sn = sin(e.angle),
      cs = cos(e.angle);
    const dx = origin.x - e.x,
      dz = origin.z - e.z;
    const toward = dx * sn + dz * cs;
    if (toward <= 0.241) return null;
    const shape = centre(e);
    const x = ((dx * cs - dz * sn) / toward) * shape.z;
    const radius = [0.063, 0.129, 0.185, 0.024, 0.045, 0.073, 0.051][arm] || 0.04;
    const y = high ? 0.265 : arm === 3 ? 0.046 : -0.014;
    const dy = abs(y) / shape.h;
    const fade =
      a.zone === 0
        ? Math.sqrt(max(0, 1 - dy * dy))
        : a.zone === 1
          ? 1 - 0.134 * dy
          : 1 - 0.631 * max(0, dy - 0.39);
    const half = shape.w * fade;
    if (abs(x - shape.x) > half + radius) return null;
    const side = clamp((x - shape.x) / half, -0.977, 0.977);
    const across = shape.x + side * half;
    const depth = shape.z - shape.curve * side * side - (high ? 0.061 : 0);
    return { x: e.x + across * cs + depth * sn, z: e.z - across * sn + depth * cs, y: shape.y + y, side };
  }
  const charged = (source) => source === "art" || source === "salvo" || source === "riposte";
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
    const p = centre(e);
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
      side = 0,
      facing = e.angle;
    // Refine the surface height and angle at contact. Do not turn a
    // shield past the end of this frame when checking a future ray.
    for (let i = 0; i < (spin ? 6 : 4); i++) {
      facing = e.angle - spin * max(0, remaining - max(0, t - nose));
      const sn = sin(facing),
        cs = cos(facing);
      const toward = -((dx - vx) * sn + (dz - vz) * cs);
      const start = x * sn + z * cs;
      if (toward < 0.178 || start < p.z - 0.322) return null;
      const lateral = x * cs - z * sn - p.x;
      const cross = (dx - vx) * cs - (dz - vz) * sn;
      // Entry root of the parabola at this height.
      const qa = curve * (cross / p.w) ** 2;
      const qb = -toward + (2 * curve * cross * lateral) / (p.w * p.w);
      const qc = start - p.z + curve * (lateral / p.w) ** 2 + rise;
      const disc = qb * qb - 4 * qa * qc;
      if (disc < 0 || qb >= 0) return null;
      t = (2 * qc) / (-qb + Math.sqrt(disc));
      if (!Number.isFinite(t) || t < -nose + 0.004 || t > 16.5) return null;
      const length = hypot(o.x + dx * t - o.ox, o.z + dz * t - o.oz);
      y = height(o.id, (o.after?.age ?? 0) + max(0, length - nose) / o.speed);
      rise = curve * ((y - p.y) / p.h) ** 2;
      u = abs(lateral + cross * t) / (p.w + width);
      side = clamp((lateral + cross * t) / p.w, -1, 1);
    }
    const v = (y - p.y) / (p.h + width + 0.005);
    if (abs(v) > 1 || u > 1) return null;
    if (zone === 0 && u * u + v * v > 1) return null;
    if (zone === 1 && ((v > 0.8 && u > 1 - 1.363 * (v - 0.8)) || (v < -0.623 && u > 2.63 * (1 + v))))
      return null;
    if (zone === 2 && u > 1 - 1.818 * max(0, abs(v) - 0.473)) return null;
    const at = max(0, t - nose);
    // Keep the dent and pinned shaft attached to that point as the
    // shield finishes the rest of its motion, including a yaw wrap.
    const theta = e.angle - facing;
    const mx = o.x + dx * t - e.x + vx * (remaining - at),
      mz = o.z + dz * t - e.z + vz * (remaining - at);
    return {
      at,
      mark: {
        x: e.x + mx * cos(theta) + mz * sin(theta),
        z: e.z + mz * cos(theta) - mx * sin(theta),
        y,
        side,
      },
    };
  }
  function hurt(g, e, a, loss, source, origin, mark, strong, combo, pass, school) {
    const s = styles[a.zone];
    const n = min(a.hp, max(1, Math.round(loss)));
    a.hp -= n;
    const broken = a.hp <= 0;
    if (g.practice && g.practice.started < 0) g.practice.started = g.time;
    const drive = source === "shieldDrive";
    const angle = drive ? mark.angle : atan2(e.x - origin.x, e.z - origin.z);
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
      pommel: origin.pommel === true,
    };
    const q = P.contact(g, e, hit);
    q.x = mark.x;
    q.y = mark.y;
    q.z = mark.z;
    q.normal = drive ? angle : e.angle + Math.PI;
    const push = drive ? angle : angle + mark.side * 0.222;
    if (drive) {
      q.push = angle;
      q.speed = mark.speed;
    }
    const weight = P.profile(g, e)[1];
    const speed = clamp(q.speed, 0.667, 2.761) / Math.sqrt(weight);
    a.age = 0;
    a.back = clamp(speed * 0.776, 0.46, 1.33);
    a.twist = clamp(mark.side + 0.37 * side, -1, 1);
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
          { x: e.x + q.z * sn, y: q.y, z: e.z + q.z * cs, side: 0 },
          true,
          -1,
          null,
          fire ? 1 : 3,
        );
      }
      return 0;
    }
    const arm = source === "arrow" || source === "salvo" ? 3 : g.s.equip[0]?.imprint?.skin || 0;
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
    const loss = pressure(
      g.attributes,
      arm,
      a.zone,
      strong,
      arm === 5 ? gain * clamp(force, 0.88, 1.39) : gain,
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
