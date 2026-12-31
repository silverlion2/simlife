"use strict";
// The original keepers grant their own coats once. Only a deliberate
// return to a cleared seal starts a storm. Never serialize a live fight.
const FrostStorm = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const W = typeof module !== "undefined" ? require("./weather") : FrostWeather;
  const { max, min, round, hypot } = Math;
  const slots = [
    [0, 3, 6, 11],
    [1, 5, 7, 9],
    [2, 4, 8, 10],
  ];
  const names = ["银叶冠", "熔铜甲裙", "月光羽披"];
  const levels = ["", "一阶", "二阶", "三阶"];
  const rules = [
    "",
    "把雷引到守护兽身上，能打断它的招式。",
    "雷落后还有一圈余波。回圆心或退到圈外。",
    "余波之后会再落一道雷。等第二次锁定再疾步。",
  ];
  const maxCount = 999999999;
  const triple = () => [0, 0, 0];
  const initial = () => ({
    v: 1,
    ranks: triple(),
    tack: triple(),
    wins: triple(),
    best: Array(9).fill(0),
    guided: Array(9).fill(0),
    offers: /** @type {Array<{rank:number, tier:number, seed:number, charged:boolean, echo?:true}|null>} */ ([
      null,
      null,
      null,
    ]),
  });
  const int = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
  const route = (v) => int(v, 0, 2);
  function list(p, n, check) {
    if (!Array.isArray(p) || p.length !== n) return false;
    for (let i = 0; i < n; i++) if (!check(p[i], i)) return false;
    return true;
  }
  const wearable = (p, tack) => !!p && list(tack, 3, (n, i) => int(n, 0, p.ranks[i]));
  function valid(s) {
    const p = s.storm;
    if (
      !p ||
      p.v !== 1 ||
      Object.keys(p).length !== 7 ||
      !list(p.ranks, 3, (n, i) => int(n, 0, s.range?.stars?.[i] === 1 ? 3 : 0)) ||
      !wearable(p, p.tack) ||
      !list(p.wins, 3, (n, i) => int(n, p.ranks[i], p.ranks[i] ? maxCount : 0)) ||
      !list(p.best, 9, (n, i) => (p.ranks[Math.floor(i / 3)] > i % 3 ? int(n, 1, maxCount) : n === 0)) ||
      !list(p.guided, 9, (n, i) => int(n, 0, p.best[i] ? 99 : 0))
    )
      return false;
    return list(
      p.offers,
      3,
      (a, i) =>
        a === null ||
        (a &&
          Object.keys(a).length === (Object.hasOwn(a,"echo") ? 5 : 4) &&
          (!Object.hasOwn(a, "echo") || a.echo === true) &&
          int(a.rank, 1, p.ranks[i]) &&
          int(a.tier, 2, a.rank === 1 ? 2 : 3) &&
          int(a.seed, 1, maxCount) &&
          typeof a.charged === "boolean" &&
          (!a.charged || p.guided[3 * i + a.rank - 1] > 0))
    );
  }
  function equip(s, tack) {
    if (!wearable(s?.storm, tack)) return false;
    s.storm.tack = tack.slice();
    return true;
  }
  const unlocked = (s, id) => route(id) && s?.range?.stars?.[id] === 1 && !!s.storm;
  const available = (s, id, rank) =>
    unlocked(s, id) && int(rank, 1, min(3, 1 + s.storm.ranks[id])) && s.storm.offers[id] === null;
  const msec = (seconds) => min(maxCount, max(1, round(seconds * 1000)));
  const format = (ms) => (ms ? (ms * 0.001).toFixed(2) + " 秒" : "未挑战");

  // Difficulty belongs to the chosen seal, never to a hidden estimate of
  // the player's outfit. A better weapon really does finish the same run
  // sooner. The ritual can be attempted with the starter party.
  function stats(l, rank) {
    return {
      hp: round(l.hp * [0, 2.7, 7.5, 17.6][rank]),
      toughness: round(l.toughness * [0, 1.42, 2.08, 3.15][rank]),
      power: [0, 1.17, 1.62, 2.23][rank],
    };
  }
  function create(g, l, rank) {
    const { x, z } = g.h;
    const hour = W.watch(l.x, l.z, g.range.sun, true);
    return {
      rank,
      count: 0,
      calls: 0,
      next: 0.31,
      pulse: null,
      power: stats(l, rank).power,
      front: W.sample(l.x, l.z, hour),
      previous: { x, z },
      last: null,
    };
  }
  // One moving eye. The cyan centre follows the knight until the gold
  // line closes. Only the fixed centre can deal damage. The second rank
  // adds a hollow return wave. The third adds a fresh moving eye.
  const follow = 1.18,
    warning = 1.24,
    returnTime = 1.38;
  // Ranged attacks can finish a fight at the very edge of a clearing.
  // The victory prompt follows that whole ring, never a fresh challenge.
  const arena = 11;
  const interactRange = (s, l) => (s.storm?.offers[l.id] ? arena : l.reach);
  const radius = 2.13,
    inside = 2.31,
    outside = 4.82;
  const gap = (p, q) => hypot(p.x - q.x, p.z - q.z);
  const insideBolt = (b, p, ring = false) => {
    const d = gap(b, p);
    return ring ? d >= inside && d <= outside : d <= radius;
  };
  function call(g, s) {
    const p = s.storm;
    const echo = p.rank === 3 && p.calls % 2 === 1;
    const ring = p.rank >= 2 && !echo;
    const start = p.next;
    const lock = start + follow;
    const hit = lock + warning;
    const end = hit + (ring ? returnTime : 0);
    p.pulse = {
      start,
      lock,
      hit,
      end,
      ring,
      echo,
      latched: false,
      landed: false,
      after: false,
      x: g.h.x,
      z: g.h.z,
    };
    p.calls++;
    p.next = start + (p.rank === 3 ? (echo ? 3.76 : 4.44) : p.rank === 2 ? 6.02 : 5.86);
  }
  // This same clock is used by the mesh, the HUD and paused photos.
  function phase(s) {
    const b = s?.storm?.pulse;
    if (!b) return null;
    const time = s.age;
    const chase = time < b.lock,
      ring = b.ring && time >= b.hit;
    const next = chase ? b.lock : ring ? b.end : b.hit;
    const since = chase ? b.start : ring ? b.hit : b.lock;
    return {
      chase,
      ring,
      echo: b.echo,
      age: time - b.start,
      progress: min(1, max(0, (time - since) / (next - since))),
      left: max(0, next - time),
      flash: time - b.hit,
      wave: time - b.end,
    };
  }

  function strike(g, s, b, at, ring) {
    const e = s.foe,
      p = s.storm;
    const linked = !ring && insideBolt(b, e);
    if (linked) p.count = min(99, p.count + 1);
    g.emit("skyfall", { x: b.x, z: b.z, rank: p.rank, ring, linked });
    if (insideBolt(b, at, ring)) {
      const landed = ring ? b.end : b.hit;
      g.hurt(round((ring ? 13 : 21) * p.power), b, "spell", e, g.time - (s.age - landed));
    }
    if (g.range?.spoor !== s || g.range.rescue || e.hp <= 0 || g.h.hp <= 0) return;
    if (linked) {
      p.last = { at: s.age, x: b.x, z: b.z };
      // Resolve the existing physical crossfire path. It disrupts a cast,
      // applies its own stagger, and never multiplies a hero's on-hit perks.
      g.crossfire(e, b);
    }
  }
  function advance(g, s, dt) {
    const p = s.storm;
    if (!p || !Number.isFinite(dt) || dt <= 0) return;
    const t = s.age;
    if (!p.pulse && t >= p.next) call(g, s);
    const b = p.pulse;
    if (b) {
      const at = (instant) => {
        const f = min(1, max(0, (instant - (t - dt)) / dt));
        const a = p.previous;
        return { x: a.x + (g.h.x - a.x) * f, z: a.z + (g.h.z - a.z) * f };
      };
      if (!b.latched) {
        const target = at(min(t, b.lock));
        b.x = target.x;
        b.z = target.z;
        if (t >= b.lock) {
          b.latched = true;
          g.emit("skyLock", { x: b.x, z: b.z, rank: p.rank });
        }
      }
      if (!b.landed && t >= b.hit) {
        b.landed = true;
        strike(g, s, b, at(b.hit), false);
        if (g.range?.spoor !== s) return;
      }
      if (b.ring && !b.after && t >= b.end) {
        b.after = true;
        strike(g, s, b, at(b.end), true);
        if (g.range?.spoor !== s) return;
      }
      if (t >= b.end + 0.47) p.pulse = null;
    }
    p.previous.x = g.h.x;
    p.previous.z = g.h.z;
  }
  // Fade the local cloud out after a kill or a voluntary retreat. The
  // island, map and the other settlements keep their real time of day.
  function wind(g, dt) {
    const r = g.range;
    const p = r.spoor?.storm;
    if (p) {
      if (r.gust?.front !== p.front) r.gust = { front: p.front, mix: 0 };
      r.gust.mix = min(1, r.gust.mix + dt / 1.14);
    } else if (r.gust) {
      r.gust.mix -= dt / 2.03;
      if (r.gust.mix <= 0) r.gust = null;
    }
  }
  const paying = new WeakMap();
  function receipt(g, e) {
    const hunt = paying.get(g);
    return hunt?.foe === e ? hunt : null;
  }
  function reward(g, hunt) {
    paying.set(g, hunt);
    try {
      g.reward(hunt.foe);
    } finally {
      paying.delete(g);
    }
  }
  // Keep at most one sealed choice per guardian. It is not a free roll on
  // every visit. Store the 4 choices' common seed and quality immediately.
  function earn(g, hunt) {
    const { id, age, storm } = hunt;
    const { s } = g,
      p = s.storm;
    if (!storm) return false;
    const { rank, count } = storm;
    if (
      !g.range ||
      g.range.rescue ||
      hunt.foe.hp > 0 ||
      !g.enemies.includes(hunt.foe) ||
      g.rewarded.has(hunt.foe) ||
      !available(s, id, rank)
    )
      return false;
    const last = p.ranks[id],
      i = 3 * id + rank - 1;
    const t = msec(age);
    const record = !p.best[i] || t < p.best[i];
    if (record) p.best[i] = t;
    p.guided[i] = max(p.guided[i], count);
    p.wins[id] = min(maxCount, p.wins[id] + 1);
    if (last < rank) {
      p.ranks[id] = rank;
      if (p.tack[id] === last) p.tack[id] = rank;
    }
    const charged = !!count;
    const chance = rank === 1 ? 0 : rank === 2 ? (charged ? 0.33 : 0.13) : charged ? 0.61 : 0.35;
    const tier = g.random() < chance ? 3 : 2;
    p.offers[id] = { rank, tier, charged, seed: 1 + min(maxCount - 1, Math.floor(g.random() * maxCount)) };
    reward(g, hunt);
    if (hunt.traced) p.offers[id].echo = true;
    const text = levels[rank] + " " + format(t) + (record ? " · 新纪录" : "");
    g.range.name = last < rank ? "解锁" + names[id] + " · " + levels[rank] : "风暴试炼 · " + text;
    g.range.banner = 4.41;
    g.range.lastStorm = { id, rank, time: t, record, count };
    g.emit("rangeClear", hunt.foe);
    g.say((count ? "引雷 " + count + " 次　" : "") + text +
      (hunt.traced ? "　追斩得回火锻法。按 Enter 选装备" : "　按 Enter 选装备，离开后仍可回纹章领取"));
    return true;
  }
  // A successful return over the seal offers one alternative forging of
  // the same drop. Both are deterministic and the receipt is spent once.
  // Preserve all baseline rolls, including item power and socket count.
  function preview(s, id, slot, variant = 0) {
    const q = s?.storm?.offers?.[id];
    if (!q || !route(id) || !slots[id].includes(slot) || !int(variant,0,q.echo ? 1 : 0)) return null;
    const attr = (q.seed + id + slot) % 4;
    const gear = /** @type {any} */ ({
      slot,
      base: 6 + id * 3 + q.rank * 3 + q.tier * 3 + (q.seed % 3),
      tier: q.tier,
      attr,
      bonus: q.tier * (1 + id),
      plus: 0,
      name: "风暴",
    });
    // Previewing or loading a save must not advance the campaign RNG,
    // serial number or the next real dungeon drop.
    const table = { s: { arsenal: { serial: q.seed }, kills: 0 }, rank: q.rank };
    A.decorate(table, gear, true, slot * 73 + id * 43, id);
    if (variant) {
      const original = gear.imprint;
      const options = A.names[slot].length;
      const alt = { ...gear, imprint: undefined, attr: (attr + 2) % 4 };
      const echoes = { s: { arsenal: { serial: q.seed }, kills: 0 }, rank: q.rank };
      A.decorate(echoes, alt, true, 23471 + slot * 47 + id * 313, id);
      const imprint = alt.imprint;
      // A changed outline as well as a new set of affixes. Do not mark
      // this as a player alteration or add a crafting cost.
      if (imprint.skin === original.skin) {
        imprint.skin = (imprint.skin + 1) % options;
        alt.name = gear.name.split("·")[0] + "·" + A.names[slot][imprint.skin];
      }
      imprint.holes = original.holes;
      Object.assign(gear, alt);
    }
    if (q.charged) gear.imprint.holes = q.tier;
    return gear;
  }
  function destination(s) {
    return s.bag.length < K.carry ? "背包" : s.kits.chest.length < K.capacity ? "装备箱" : "";
  }
  // A nearby patrol can still be chasing the victor. Taking a sealed item
  // never ends that pursuit or grants permission to start another fight.
  function claim(g, l, slot, expected, variant = 0) {
    const { s, range: r } = g;
    if (
      !r ||
      r.spoor ||
      r.rescue ||
      !(g.h.hp > 0) ||
      r.skiff ||
      r.scout ||
      r.pitch ||
      g.result ||
      g.town ||
      !l ||
      !unlocked(s, l.id) ||
      !(R.gap(g.h, R.clearings[l.id]) <= arena) ||
      !expected ||
      s.storm.offers[l.id] !== expected
    )
      return null;
    const where = destination(s),
      gear = preview(s, l.id, slot, variant);
    if (!where || !gear) return null;
    s.storm.offers[l.id] = null;
    if (where === "背包") s.bag.push(gear);
    else s.kits.chest.push(gear);
    g.trophies.push(gear);
    g.summary.gear++;
    g.emit("rangeClear", gear);
    g.emit("loot", gear);
    g.say(gear.name + " 已放入" + where);
    return gear;
  }
  return {
    arena,
    interactRange,
    initial,
    valid,
    equip,
    unlocked,
    available,
    stats,
    create,
    phase,
    insideBolt,
    advance,
    wind,
    receipt,
    reward,
    earn,
    claim,
    destination,
    preview,
    slots,
    names,
    levels,
    rules,
    format,
    radius,
    inside,
    outside,
  };
})();
if (typeof module !== "undefined") module.exports = FrostStorm;
