"use strict";
// The three notional rails are ellipses in metres. Distance is measured
// at the moving chest, not at its position when the player starts drawing.
const FrostRange = (() => {
  const C = typeof module !== "undefined" ? require("./fletching") : FrostFletching;
  const { sin, cos, atan2, hypot, PI, max, min, round } = Math;
  const rails = [
    [0.192, 3.73, 0.361, 0.824, -0.81],
    [-2.633, 4.01, 0.359, -0.917, 0.06],
    [-5.788, 4.23, 0.429, 0.984, 2.473],
  ];
  const order = [0, 1, 2, 0, 2, 1],
    names = ["近道", "中道", "远道"];
  const limit = order.length;
  function path(id, t) {
    const [z, a, b, w, offset] = rails[id];
    const k = w * t + offset,
      s = sin(k),
      c = cos(k);
    return { x: a * s, z: z + b * c, angle: atan2(w * a * c, -w * b * s) };
  }
  const tally = (r) => r.trials.reduce((sum, m) => sum + m.points, 0);
  function create(
    head,
    previous = /** @type {{guided:boolean,slow:boolean,records:number[]}|null} */ (null),
  ) {
    const records = previous?.records ?? [0, 0, 0, 0, 0];
    return {
      head,
      records,
      slow: true,
      guided: previous?.guided ?? true,
      elapsed: 0,
      finished: false,
      trials: /** @type {any[]} */ ([]),
    };
  }
  // Rehearsal fittings belong to this visit. Return a copy for the rig
  // even when borrowing an unworn head, without mutating the saved slot.
  function outfit(g) {
    const gear = g.s.equip;
    const lane = g.practice?.shooting;
    if (!lane || gear[0].imprint?.skin !== 3) return gear;
    const look = gear.slice();
    look[0] = { ...gear[0], imprint: { ...gear[0].imprint, head: lane.head } };
    return look;
  }
  function move(g, e) {
    const r = g.practice.shooting;
    const p = path(e.runner, r.elapsed);
    const dist = hypot(p.x - e.x, p.z - e.z);
    if (dist > 0.000001) e.walk += dist * 4.618;
    Object.assign(e, p);
  }
  function prepare(
    g,
    head,
    previous = /** @type {{guided:boolean,slow:boolean,records:number[]}|null} */ (null),
  ) {
    const r = create(head, previous);
    const p = g.practice;
    p.shooting = r;
    p.slow = previous?.slow ?? true;
    r.slow = p.slow;
    Object.assign(g.h, { x: 0, z: 5.457, angle: PI });
    for (const [runner, e] of g.enemies.entries()) {
      Object.assign(e, path(runner, 0), {
        runner,
        walk: 0,
        tutor: runner,
        kind: 0,
        elite: 0,
        creature: 0,
        buckler: null,
      });
    }
    g.sight = g.enemies[0];
    g.combatStats = null;
  }
  function target(g) {
    const r = g.practice?.shooting;
    return r ? g.enemies.find((e) => e.runner === order[r.trials.length]) : null;
  }
  function predict(g, charge = -1) {
    const e = target(g);
    if (!e) return null;
    const r = g.practice.shooting;
    const combo = g.combo > 0 ? (g.h.combo + 1) % 3 : 0;
    const draw = charge < 0 ? C.wind(g.attributes.balance?.beat) : 0;
    const { speed, r: radius, length, count: passes } = C.volley(r.head, combo, charge);
    const h = g.h;
    // The maximum transverse speed is below a fifth of the slowest
    // arrow. Successive estimates converge within a fraction of a mm.
    let dt = draw;
    for (let i = 0; i < 8; i++) {
      const at = path(e.runner, r.elapsed + dt);
      const d = hypot(at.x - h.x, at.z - h.z);
      dt = draw + max(0, d - C.lead - 0.501 - radius) / speed;
    }
    const p = path(e.runner, r.elapsed + dt);
    const distance = hypot(p.x - h.x, p.z - h.z);
    const yaw = atan2(p.x - h.x, p.z - h.z),
      sn = sin(yaw),
      cs = cos(yaw);
    let crossings = 0;
    const hit = 0.501 + radius;
    for (const runner of g.enemies) {
      if (runner === e || runner.runner == null) continue;
      let t = draw,
        along = 0,
        across = 0;
      for (let i = 0; i < 7; i++) {
        const other = path(runner.runner, r.elapsed + t);
        along = (other.x - h.x) * sn + (other.z - h.z) * cs;
        across = (other.x - h.x) * cs - (other.z - h.z) * sn;
        t = draw + max(0, along - C.lead) / speed;
      }
      // At centre passage the two actors are still moving across
      // each other. Project onto their relative direction, allowing
      // one centimetre for chords between consecutive foot poses.
      const [, a, b, w, phase] = rails[runner.runner],
        k = w * (r.elapsed + t) + phase;
      const vx = a * w * cos(k),
        vz = -b * w * sin(k);
      const closing = speed - vx * sn - vz * cs;
      const gap = (Math.abs(across) * closing) / hypot(closing, vx * cs - vz * sn);
      if (along > 0 && along < distance && gap < hit + 0.01) crossings++;
    }
    return {
      ...p,
      speed,
      radius,
      passes,
      dt,
      shift: hypot(p.x - e.x, p.z - e.z),
      distance,
      angle: yaw,
      crossings,
      blocked: crossings >= passes,
      long: distance > length + hit,
    };
  }
  function release(g, serial) {
    const r = g.practice?.shooting;
    if (!r || r.trials.length >= limit) return null;
    const slot = r.trials.length;
    const row = {
      serial,
      runner: order[slot],
      points: 0,
      angle: -1,
      contacts: 0,
      settled: false,
      assist: r.guided,
      slow: g.practice.slow,
    };
    r.trials.push(row);
    if (g.practice.started < 0) g.practice.started = g.time;
    g.sight = target(g) ?? null;
    return row;
  }
  function strike(row, e, tip) {
    if (!row || row.settled || !tip) return;
    row.contacts++;
    if (row.runner !== e.runner || row.points) return;
    // Only the requested moving target can award a mark. A fan shares
    // one row, so hitting another guard never inflates the same score.
    row.angle = tip.angle;
    row.points = round(40 + 60 * tip.c * tip.c);
  }
  // The signed lateral error is sampled at the closest approach in
  // relative motion. Measure the remaining clearance to the hit volume,
  // not the distance to the runner's origin after a frame has passed.
  function pass(row, sn, cs, dx, dz, vx, vz, length, radius) {
    if (row.points || row.settled) return;
    const x = sn - vx,
      z = cs - vz;
    const at = min(length, max(0, (x * dx + z * dz) / (x * x + z * z || 1)));
    const rx = x * at - dx,
      rz = z * at - dz;
    const d = hypot(rx, rz);
    if (row.near && row.near.d <= d) return;
    const side = rx * cs - rz * sn;
    const drift = vx * cs - vz * sn;
    const cm = max(1, round((d - radius) * 100));
    const aligned = Math.abs(side) > 0.75 * d && Math.abs(drift) > 0.012;
    const hint = aligned ? (side * drift < 0 ? "落后" : "超前") : "偏离";
    row.near = { d, cm, hint };
  }
  function feedback(row) {
    if (!row) return "等待放箭";
    if (row.points) return row.points + " 分 · " + row.angle + "°";
    if (!row.settled) return "飞行中";
    if (row.contacts) return "误中他靶";
    if (!row.near) return "射空";
    const { cm, hint } = row.near;
    return hint + " " + (cm < 100 ? cm + " 厘米" : (cm / 100).toFixed(1) + " 米");
  }
  function settle(g) {
    const r = g.practice?.shooting;
    if (!r || r.finished) return;
    const active = g.art.volley.flying;
    for (const row of r.trials) {
      if (!row.settled && !active.some((p) => p.trial === row)) row.settled = true;
    }
    if (r.trials.length === limit && r.trials.every((q) => q.settled)) {
      r.finished = true;
      r.records[r.head] = max(r.records[r.head], tally(r));
      g.practice.finished = g.time;
    }
  }
  return {
    create,
    valid: C.valid,
    rails,
    order,
    names,
    limit,
    path,
    move,
    outfit,
    prepare,
    target,
    predict,
    release,
    strike,
    pass,
    feedback,
    settle,
    tally,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRange;
