"use strict";
// Resolve the head before the hit changes any fastener. Body shots,
// bench trials and shield contacts share incidence and surface tables.
// All tuning is dimensionless except release speed and insertion depth.
const FrostFletching = (() => {
  const { min, max, cos, round } = Math;
  const cost = [4, 6, 1, 0, 18];
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x));
  const styles = [
    {
      name: "原装镞",
      speed: 1,
      shield: 1,
      passes: 0,
      through: 0.794,
      color: 0xe4c277,
      note: "沿用原装箭。第三箭可穿三敌，满蓄力可穿四敌。",
    },
    {
      name: "四棱锥",
      speed: 0.938,
      shield: 1.083,
      passes: 0,
      through: 0.748,
      color: 0x92d8ec,
      note: "正中钢板更易松开甲扣。擦到硬面会偏转，轻甲收益低。",
    },
    {
      name: "燕尾刃",
      speed: 0.976,
      shield: 0.783,
      passes: -1,
      through: 0.684,
      color: 0xda6f49,
      note: "宽刃在皮革和甲隙里咬得更深。硬甲容易折杆，遇敌即停。",
    },
    {
      name: "铜鼓锤",
      speed: 0.853,
      shield: 1.638,
      passes: -1,
      through: 0,
      color: 0xe8ab50,
      note: "钝头推人破盾，接触后弹落。不能贯穿或借墙折射。",
    },
    {
      name: "长梭针",
      speed: 1.117,
      shield: 0.812,
      passes: 1,
      through: 0.893,
      color: 0x75d6b0,
      note: "适合纵列。可多穿一敌，损失较少，击退和首击伤害偏低。",
    },
  ];
  const valid = (id) => Number.isInteger(id) && id >= 0 && id < styles.length;
  const read = (m) => (m?.skin === 3 && valid(m.head) ? m.head : 0);
  const targets = [
    ["皮革", "leather"],
    ["松木", "wood"],
    ["钢板", "plate"],
    ["晶甲", "crystal"],
    ["甲隙", "hide"],
  ];
  const labels = { exit: "贯穿", pin: "留箭", glance: "偏转", split: "折杆", rebound: "弹落" };
  const skin = {
    cloth: 0.054,
    hide: 0.136,
    leather: 0.209,
    wood: 0.343,
    bone: 0.512,
    scale: 0.651,
    bronze: 0.774,
    plate: 0.903,
    crystal: 0.872,
    bell: 0.937,
    stone: 1,
  };
  // Height at the leading tip in metres. Horizontal speed is the
  // calibrated range velocity. A vertical wall changes its tangential
  // velocity at one instant, without ever resetting its flight clock.
  const gravity = 9.81,
    release = 1.538;
  const shaft = 1.21,
    nose = 0.088,
    lead = 1.372;
  function zero(speed, range, target = 1.24) {
    const t = range / speed;
    return (target - release) / t + 0.5 * gravity * t;
  }
  function elevation(speed, range = 8.25, target = 1.114, horizon = 13.21) {
    // Keep the default chest shot usable out to the end of its range.
    return max(zero(speed, horizon, 0.35), zero(speed, clamp(range, 6.45, horizon), target));
  }
  /** @typedef {{rise?:number,after?: {age:number,kick?:number}}} Arc */
  const noArc = /** @type {Arc|null} */ (null);
  function altitude(t, shot = noArc) {
    const change = shot?.after;
    return (
      release +
      t * ((shot?.rise ?? 0) - 0.5 * gravity * t) +
      (change?.kick ?? 0) * max(0, t - (change?.age ?? 0))
    );
  }
  function vertical(t, shot = noArc) {
    const change = shot?.after;
    return (shot?.rise ?? 0) - gravity * t + (change && t >= change.age ? (change.kick ?? 0) : 0);
  }
  function impact(t, shot, slide) {
    const vy = vertical(t, shot);
    return { y: altitude(t, shot), vy, kick: (slide - 1) * vy };
  }
  function launch(id, count, charged) {
    const s = styles[id];
    return { speed: (charged ? 31 : 27.4) * s.speed, count: s.passes < 0 ? 1 : count + s.passes };
  }
  // Holding the bow changes both the shaft envelope and the number
  // of bodies it can cross. The sight and the release use one profile.
  const wind = (beat = 1) => 0.097 * beat;
  const width = (charge = -1) => (charge < 0 ? 0.143 : 0.268 + 0.14 * charge);
  const span = (held = false) => (held ? 13.7 : 13.21);
  function volley(id, combo = 0, charge = -1) {
    const held = charge >= 0;
    const passes = held ? (charge >= 0.999 ? 4 : 2) : combo === 2 ? 3 : 1;
    return { ...launch(id, passes, held), r: width(charge), length: span(held) };
  }
  // The projectile keeps its actual travel direction, even on a bank.
  // Bearing is the local inward normal at the first swept intersection.
  function resolve(id, material, incidence, count = 1, gap = false, shield = false) {
    const c = clamp(incidence),
      hardness = skin[material] ?? 0.7;
    const hard = hardness >= 0.588,
      mild = hardness <= 0.263;
    const bite = clamp((c - 0.12) / 0.88);
    let harm = 1,
      force = 1,
      wear = 1,
      catchAngle = 0.679,
      pierce = 0.17;
    if (id === 1) {
      harm = hard ? 0.86 + 0.34 * bite : mild ? 0.867 : 0.96 + 0.062 * bite;
      force = 0.914 + 0.068 * c;
      wear = hard ? 1.012 + 0.52 * bite : 1.056;
      catchAngle = 0.556;
      pierce = 0.39;
    } else if (id === 2) {
      harm = (gap ? 1.453 : mild ? 1.322 : hard ? 0.723 : 1.064) * (0.848 + 0.152 * bite);
      force = 0.842 + 0.079 * c;
      wear = hard ? 0.914 : 1.136;
      catchAngle = 0.748;
      pierce = 0.052;
    } else if (id === 3) {
      harm = 0.714 + 0.101 * c;
      force = 1.23 + 0.5 * bite;
      wear = 0.94;
      catchAngle = 0.494;
      pierce = 0;
    } else if (id === 4) {
      harm = 0.927 - 0.12 * hardness;
      force = 0.627 + 0.062 * c;
      wear = 0.864;
      catchAngle = 0.532;
      pierce = 0.311;
    }
    const ricochet = hard && c < catchAngle;
    const thick = hardness >= 0.744;
    const passes = !shield && count > 1 && styles[id].passes >= 0 && (!id || !ricochet);
    // Standard arrows preserve their old penetration and damage. Rigid
    // guards retain wooden shafts in the timber but deflect every iron hit.
    const result = passes
      ? "exit"
      : id === 3
        ? "rebound"
        : shield
          ? material === "wood"
            ? "pin"
            : "glance"
          : ricochet
            ? "glance"
            : thick && (id === 2 || (!id && c > 0.887))
              ? "split"
              : "pin";
    const depth =
      result === "pin"
        ? clamp((0.068 + 0.139 * bite + 0.111 * pierce) * (1 - 0.659 * hardness), 0.03, 0.251)
        : 0;
    if (id && result === "glance") {
      harm *= 0.698;
      force *= 0.682;
    }
    return {
      id,
      result,
      depth,
      force,
      harm,
      wear,
      material,
      c,
      angle: round((Math.acos(c) * 180) / Math.PI),
    };
  }
  function trial(id, target, angle, count) {
    return resolve(id, targets[target][1], cos((angle * Math.PI) / 180), count, target === 4);
  }
  const index = ["exit", "pin", "glance", "split", "rebound"];
  return {
    gravity,
    release,
    shaft,
    nose,
    lead,
    zero,
    elevation,
    altitude,
    vertical,
    impact,
    styles,
    valid,
    read,
    targets,
    labels,
    launch,
    wind,
    width,
    span,
    volley,
    resolve,
    trial,
    index,
    cost,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFletching;
