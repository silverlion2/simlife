"use strict";
// The iron shore is a side contract, never a fourth story gate. Only
// reclaimed registers and completed hunts go home on the harbor record.
const FrostAbbey = (() => {
  const F = typeof module !== "undefined" ? require("./flail") : FrostFlail;
  const { sin, cos, PI, atan2, min, max, hypot, abs, round } = Math;
  const { distance, point, bearing, clamp } = F;
  const title = "断链修院", boss = "曳锚人";
  const tiers = [
    { name: "退潮", hp: 4875, speed: 2.83, wind: 1.09, rate: 0.94, harm: 32, poise: 335,
      line: "船工把一只手套钉在绞盘上。进修院当晚，他仍盼着第二天有人来顶班。" },
    { name: "赤浪", hp: 12730, speed: 3.18, wind: 0.967, rate: 1.028, harm: 38, poise: 414,
      line: "链底还拴着撤离船的缆绳。那天他举起锤，是要把满船的人推向海里。" },
    { name: "黑帆", hp: 28610, speed: 3.57, wind: 0.873, rate: 1.135, harm: 47, poise: 502,
      line: "港务簿上有两行字。末船四十七人，已到。岸上解缆一人，未归。" },
  ];
  // Physical positions stay the same after a board is exchanged. The
  // banners at those positions show exactly which item can be recovered.
  const boards = [
    { name: "兵械", slots: [0, 6, 9], price: [0, 0, 0, 0] },
    { name: "铁卫", slots: [5, 1, 4], price: [4, 2, 0, 0] },
    { name: "远行", slots: [11, 3, 7], price: [4, 0, 0, 2] },
    { name: "誓礼", slots: [2, 8, 10], price: [0, 2, 4, 0] },
  ];
  const sites = [
    { x: -4.47, z: -0.622, name: "西", tint: 0x75d4db, dye: 1 },
    { x: 0, z: 2.296, name: "南", tint: 0xffca6a, dye: 5 },
    { x: 4.47, z: -0.622, name: "东", tint: 0xe693b9, dye: 4 },
  ];
  const cap = 999999999;
  const ok = (n, k = cap) => Number.isInteger(n) && n >= 0 && n <= k;
  const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
  const initial = () => ({ wins: [0, 0, 0], best: [0, 0, 0], seals: [0, 0, 0], full: 0, boards: 1 });
  function can(s, rank) {
    if (!Number.isInteger(rank) || rank < 1 || rank > 3) return false;
    return !!s.wins?.[rank - 1] && (rank === 1 || !!s.abbey?.wins?.[rank - 2]);
  }
  const owns = (s, board) => ok(board, 3) && !!(s.abbey.boards & (1 << board));
  function valid(s) {
    const q = s.abbey;
    if (!q || ![q.wins, q.best, q.seals].every((a) => Array.isArray(a) && a.length === 3)) return false;
    if (!ok(q.full, 7) || !ok(q.boards, 15) || !(q.boards & 1) || (q.boards > 1 && !q.wins[0])) return false;
    for (let i = 0; i < 3; i++) {
      const won = q.wins[i], marks = q.seals[i], full = q.full & (1 << i);
      if (!ok(won) || !ok(q.best[i]) || !ok(marks, 7) || !!won !== !!q.best[i]) return false;
      if (won ? !can(s, i + 1) : marks) return false;
      if ((full && marks !== 7) || (won === 1 && marks === 7 && !full)) return false;
    }
    return true;
  }
  function price(s, board) {
    if (!s.abbey.wins[0] || !ok(board, 3) || owns(s, board)) return null;
    return boards[board].price;
  }
  function forge(g, board) {
    const cost = price(g.s, board), bag = g.s.company.loot;
    if (!g.town || g.result || !cost || !cost.every((n, i) => n <= bag[i])) return false;
    cost.forEach((n, i) => { bag[i] -= n; });
    g.s.abbey.boards |= 1 << board;
    return true;
  }
  function begin(g, board) {
    const level = g.rank - 1, q = tiers[level];
    const owner = {
      x: 0, z: -3.723, angle: 0, kind: 2, chainbearer: true, name: boss,
      stun: 0, swing: 0, flash: 0, walk: 0, turn: 0, cool: 0.432, opening: 0,
      hp: q.hp, max: q.hp, toughness: q.poise,
    };
    g.enemies.push(owner);
    return {
      owner, q, level, board, serial: 0, phase: 0, seconds: 0,
      posts: sites.map((post, id) => ({ ...post, id, slot: boards[board].slots[id], broken: false, time: -1 })),
      order: /** @type {number[]} */ ([]), mask: 0, hits: 0, tumbles: 0, parries: 0, deflected: 0,
      skip: /** @type {any} */ (null),
      action: /** @type {any} */ (null), release: /** @type {any} */ (null),
      finished: false, failed: false, granted: false, elapsed: 0, first: false, best: false, unlocked: false,
      prize: /** @type {any} */ (null),
    };
  }
  const dead = (g) => !g.abbey || g.result || g.abbey.finished || g.abbey.failed || !g.abbey.owner.hp;

  // Predict the *remaining* sweep. The tip on the HUD and a keyboard
  // guard without a mouse aim take the same bearing as the impact.
  function cue(g) {
    const r = g.abbey, a = r?.action;
    if (!a || dead(g) || a.rebound) return null;
    const span = a.legs.at(-1).end;
    for (const leg of a.legs) {
      if (leg.touched || leg.end < a.t) continue;
      const t = F.touch(leg, a.t, span, g.h);
      if (t < 0 || (a.stop && t >= a.stop.t - 1e-7)) continue;
      return { a, leg, eta: t - a.t, clear: false, span: leg.end, source: F.source(leg, t, a.start) };
    }
    return { a, leg: null, eta: max(0, (a.stop?.t ?? span) - a.t), clear: true, span, source: undefined };
  }
  function free(r, x, z, width = 0.966) {
    return hypot(x, z) <= F.rim && r.posts.every((p) => p.broken || hypot(x - p.x, z - p.z) >= width);
  }
  // Slide along the circular metal drum, even if dash travel spans
  // more than a full drum diameter in one tick.
  function move(r, unit, dx, dz) {
    const width = unit === r.owner ? 1.174 : 0.966;
    const count = max(1, min(256, Math.ceil(hypot(dx, dz) / 0.189)));
    for (let n = 0; n < count; n++) {
      let x = unit.x + dx / count, z = unit.z + dz / count;
      const d = hypot(x, z);
      if (d > F.rim) {
        x *= F.rim / d;
        z *= F.rim / d;
      }
      for (const p of r.posts) {
        if (p.broken) continue;
        const a = x - p.x, b = z - p.z, l = hypot(a, b);
        if (l < width) {
          x = p.x + (l ? a / l : 1) * (width + 1e-7);
          z = p.z + (l ? b / l : 0) * (width + 1e-7);
        }
      }
      unit.x = x;
      unit.z = z;
    }
  }
  // Waypoints only guide click-to-move and AI approach. Aim, attacks,
  // recoil and manual travel never take a shortcut through a post.
  function steer(r, from, to) {
    const d = distance(from, to);
    if (d < 0.01) return to;
    const dx = (to.x - from.x) / d, dz = (to.z - from.z) / d;
    const width = from === r.owner ? 1.274 : 1.067;
    let first = d, target = to;
    for (const p of r.posts) {
      if (p.broken) continue;
      const ax = p.x - from.x, az = p.z - from.z;
      const ahead = ax * dx + az * dz, side = ax * dz - az * dx;
      if (ahead <= 0 || ahead >= first || abs(side) >= width) continue;
      first = ahead;
      const shift = side > 0 ? -width - 0.12 : width + 0.12;
      // Aim at a tangent of the clearance circle instead of its back.
      const back = min(ahead, (width * width) / max(0.01, ahead));
      target = { x: p.x + dz * shift - dx * back, z: p.z - dx * shift - dz * back };
    }
    return target;
  }
  function destination(r, p) {
    const x = p.x, z = p.z;
    for (const a of r.posts) {
      if (!a.broken && distance(p, a) < 0.995) return point(a, bearing(a, p), 1.013);
    }
    return hypot(x, z) > F.rim ? point({ x: 0, z: 0 }, atan2(x, z), F.rim - 0.04) : p;
  }
  const signal = (g, event, data = {}) => g.emit("tether", { event, ...data });
  const wrap = (v) => atan2(sin(v), cos(v));
  const origin = (e) => ({ x: e.x, z: e.z });
  function path(r, a, h) {
    const d = distance(a.start, h);
    a.angle = d < 0.02 ? r.owner.angle : bearing(a.start, h);
    const forward = sin(a.angle) * a.start.x + cos(a.angle) * a.start.z;
    const rad = F.rim + 0.227;
    const edge = Math.sqrt(max(0, forward ** 2 + rad ** 2 - a.start.x ** 2 - a.start.z ** 2)) - forward;
    a.reach = a.kind === 1 ? clamp(d, 3.312, 4.594) :
      a.kind === 2 ? min(edge, clamp(d, 1.088, 2.814)) : min(max(1.287, edge), clamp(d + 1.471, 4.597, 11.946));
    a.legs = F.plan(a.start, a.angle, a.reach, a.kind, a.side, a.wind, a.rate, a.reverse);
    a.stop = F.catchAt(a.legs, r.posts);
    a.end = a.legs.at(-1).end;
    r.owner.angle = a.angle;
    a.version++;
  }
  function order(g, kind) {
    const r = g.abbey, e = r.owner;
    const wind = r.q.wind * [1.324, 1.024, 0.895][kind] * (r.phase ? 0.928 : 1);
    const a = {
      kind, serial: ++r.serial, wind, start: origin(e), angle: e.angle, t: 0,
      side: e.turn % 2 ? -1 : 1, rate: r.q.rate * (r.phase ? 1.048 : 1),
      track: kind === 0 ? wind * 0.445 : 0,
      reverse: kind === 1 && (r.level === 2 || (r.level === 1 && r.phase)),
      version: 0, rebound: null,
    };
    r.action = a;
    e.opening = 0;
    e.turned = false;
    e.turn++;
    path(r, a, g.h);
    signal(g, "wind", { a });
  }
  function release(r, a, t, reason, p = null) {
    const head = tip(a, t);
    r.release = { head, age: 0, reason, angle: a.angle, kind: a.kind, side: a.side, post: p,
      hold: p ? 1.142 : reason === "counter" ? 0.378 : 0, serial: a.serial };
    r.action = null;
    const e = r.owner;
    e.swing = 0;
    e.turned = !!p || reason === "counter";
    e.opening = p ? 1.994 : e.turned ? 1.487 : reason === "stun" ? 0.443 : a.kind === 2 ? 0.765 : 0.466;
    e.cool = e.opening + (p ? 0.311 : 0.593) / r.q.rate;
  }
  function current(a) {
    if (!a) return null;
    if (a.rebound) return a.rebound;
    return a.legs.find((leg) => !leg.touched && leg.end > a.t && (!a.stop || a.stop.t >= leg.t));
  }
  function tip(a, t = a.t) {
    if (a.rebound && t >= a.rebound.t) return F.pos(a.rebound, t);
    let prev = a.legs[0];
    for (const leg of a.legs) {
      if (t < leg.t) {
        if (leg === prev) break;
        const u = F.smooth(clamp((t - prev.end) / (leg.t - prev.end)));
        return F.lerp(F.pos(prev, prev.end), F.pos(leg, leg.t), u);
      }
      // A later stroke may already be planned. Never interpolate the
      // pause before that stroke while this one is still in flight.
      if (t <= leg.end) return F.pos(leg, t);
      prev = leg;
    }
    return F.pos(prev, t);
  }
  function haul(g, a, p, t) {
    const r = g.abbey;
    if (p && !p.broken) {
      p.broken = true;
      p.time = r.seconds;
      r.order.push(p.id);
      r.mask |= 1 << p.id;
      if (a.rebound) r.deflected++;
      release(r, a, t, "snag", p);
      signal(g, "snag", { p, first: r.order.length === 1, head: r.release.head });
    } else {
      release(r, a, t, "counter");
      signal(g, "counter", { head: r.release.head });
    }
  }
  function strike(g, a, leg, t) {
    const r = g.abbey, e = r.owner, h = g.h;
    const before = g.art.parried, dodge = g.parries, life = h.hp;
    const o = F.source(leg, t, a.start), head = F.pos(leg, t);
    leg.touched = true;
    g.hurt(round(r.q.harm * leg.load), o, "claw", e, g.time - (a.t - t));
    // Counter damage and reflected thorns can kill the enemy inline.
    if (g.parries > dodge) r.tumbles++;
    if (h.hp < life) r.hits++;
    if (g.art.parried > before) r.parries++;
    if (dead(g) || r.action !== a) return;
    if (g.art.parried > before) {
      // The guard sends the head back into the closest accessible drum.
      // Only a hit at the end of the return flight earns its seal.
      const post = r.posts.filter((p) => !p.broken && distance(head, p) < 6.439)
        .sort((p, q) => distance(p, head) - distance(q, head))[0];
      const q = post ? { x: post.x, z: post.z, y: 1.079 } : { ...origin(e), y: 1.632 };
      a.rebound = F.deflect(head, q, t);
      a.stop = F.catchAt([a.rebound], r.posts);
      a.version++;
      signal(g, "turn", { head, post });
    } else {
      signal(g, "hit", { head, damage: life - h.hp, dodged: g.parries > dodge });
    }
  }
  function advance(g, a, dt, prior) {
    const r = g.abbey, e = r.owner;
    const t0 = a.t, t1 = t0 + dt;
    a.t = t1;
    if (t0 < a.track) {
      const k = min(1, (a.track - t0) / dt);
      path(r, a, { x: F.mix(prior.x, g.h.x, k), z: F.mix(prior.z, g.h.z, k) });
      if (t1 >= a.track) signal(g, "lock", { a });
    }
    if (!a.rebound) {
      for (const leg of a.legs) {
        if (t1 < leg.t) break;
        const cutoff = a.stop?.t ?? a.end;
        if (t0 < leg.t && cutoff >= leg.t) {
          e.swing = 0.32;
          signal(g, "loose", { a, leg });
        }
        if (!leg.touched && t0 <= leg.end) {
          const t = F.touch(leg, t0, t1, prior, g.h);
          if (t >= 0 && (!a.stop || t < cutoff - 1e-7)) strike(g, a, leg, t);
          if (dead(g) || r.action !== a) return;
          if (a.rebound) break;
        }
        if (a.stop?.leg === leg && t1 >= cutoff) return haul(g, a, a.stop.post, cutoff);
        if (t0 < leg.end && t1 >= leg.end && (leg.id === 0 || leg.id === 2))
          signal(g, "land", { head: F.pos(leg, leg.end) });
      }
    }
    if (a.rebound) {
      const t = a.stop?.t ?? a.rebound.end;
      if (t1 >= t) haul(g, a, a.stop?.post, t);
    } else if (t1 >= a.end) release(r, a, a.end, "spent");
  }
  function ai(g, e, dt, prior) {
    const r = g.abbey;
    if (dead(g) || e !== r.owner || g.intro > 0) return;
    r.seconds += dt;
    const a = r.action;
    if (r.release && (r.release.age += dt) > r.release.hold + 0.802) r.release = null;
    // A cold stun can stop a wind-up. It cannot suspend a flying iron
    // ball in mid-air. Damage, shield and dodge keep their normal rules.
    if (a) {
      if (e.stun > 0 && a.t < a.wind) return release(r, a, a.t, "stun");
      return advance(g, a, dt, prior || g.h);
    }
    if (e.stun > 0) {
      r.skip = null;
      return;
    }
    if (r.skip) {
      const leap = r.skip;
      const progress = (t) => F.smooth(clamp(t / leap.span));
      const x = e.x, z = e.z;
      const step = (progress(leap.t + dt) - progress(leap.t)) * leap.length;
      move(r, e, step * sin(leap.angle), step * cos(leap.angle));
      e.walk -= 2.509 * hypot(e.x - x, e.z - z);
      e.angle = bearing(e, g.h);
      if ((leap.t += dt) >= leap.span) {
        signal(g, "step", { e });
        r.skip = null;
      }
      return;
    }
    e.cool = max(0, e.cool - dt);
    if (e.opening > 0 || (r.release && r.release.age < r.release.hold)) return;
    if (!r.phase && e.hp < e.max * 0.48) {
      r.phase = 1;
      e.cool = max(e.cool, 0.603);
      signal(g, "surge");
    }
    const h = g.h;
    const d = distance(e, h), aim = bearing(e, h);
    e.angle += clamp(wrap(aim - e.angle), -4.974 * dt, 4.974 * dt);
    // The chain has to clear the stones before a wide swing. Vault
    // back from a close opponent once a cycle, favouring open floor.
    if (e.turn % 3 === 2 && e.cool < 0.282 && d < 4.116 && r.skipped !== e.turn) {
      r.skipped = e.turn;
      const length = clamp(5.492 - d, 1.311, 4.293);
      const sign = r.serial % 2 ? 1 : -1;
      for (const side of [0.261, -0.39, 0.983, -1.173, 1.411, -1.571]) {
        const angle = aim + PI + side * sign;
        const p = point(e, angle, length), mid = point(e, angle, length * 0.5);
        if (!free(r, p.x, p.z, 1.45) || !free(r, mid.x, mid.z, 1.38)) continue;
        r.skip = { angle, t: 0, span: 0.462, length };
        e.cool = 0;
        return;
      }
    }
    if (!e.cool && abs(wrap(aim - e.angle)) < 0.32) {
      if (e.turn % 3 === 2 && d >= 2.614 && d < 5.253) return order(g, 1);
      if (!e.turn || (d > 4.747 && d < 11.556) || (e.turn % 3 === 0 && d < 5)) return order(g, 0);
      if (d <= 2.773) return order(g, 2);
      if (d < 4.747) return order(g, 1);
    }
    const towards = steer(r, e, h);
    const heading = bearing(e, towards) + (d < 2.19 ? (e.turn % 2 ? 1 : -1) * 1.32 : 0);
    const speed = !e.turn ? 0 : dt * r.q.speed * clamp((d - 1.481) / 2, 0.295, 1);
    const x = e.x, z = e.z;
    if (speed) g.moveBy(e, sin(heading) * speed, cos(heading) * speed);
    e.walk += 3.846 * hypot(e.x - x, e.z - z);
  }
  function down(g, e) {
    const r = g.abbey;
    if (!r || g.result || r.failed || r.finished) return;
    if (e !== r.owner || e.hp > 0) return;
    if (r.action) release(r, r.action, r.action.t, "down");
    r.skip = null;
    r.finished = true;
    g.emit("death", e);
  }
  function settle(g) {
    const r = g.abbey, s = g.s;
    if (!r || !r.finished || r.granted || r.failed || g.result || r.owner.hp > 0 || g.h.hp <= 0 ||
        !can(s, g.rank) || !owns(s, r.board) || g.rank !== r.level + 1) return false;
    const j = r.level, a = s.abbey;
    r.elapsed = clamp(round(g.time * 1000), 1, cap);
    r.granted = true;
    r.first = !a.wins[j];
    r.best = r.first || r.elapsed < a.best[j];
    if (r.best) a.best[j] = r.elapsed;
    a.wins[j] = min(cap, 1 + a.wins[j]);
    a.seals[j] |= r.mask;
    r.unlocked = r.mask === 7 && !(a.full & (1 << j));
    if (r.mask === 7) a.full |= 1 << j;
    return true;
  }
  const slot = (r) => r.posts[r.order[0]]?.slot;
  const core = (r) => 1 + r.level + max(0, r.order.length - 1);
  function award(r, gear) {
    if (!r.granted || r.prize) return;
    r.prize = gear;
    if (r.order.length && gear.imprint) {
      gear.imprint.holes = max(gear.imprint.holes, r.order.length);
      gear.imprint.dye = r.posts[r.order[0]].dye;
    }
  }
  return { title, boss, tiers, boards, sites, initial, can, owns, valid, price, forge, begin, cue, current, bits,
    free, move, steer, destination, tip, ai, down, settle, slot, core, award };

})();
if (typeof module !== "undefined") module.exports = FrostAbbey;
