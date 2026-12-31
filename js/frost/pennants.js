"use strict";
// A standing signal can be overridden for one captain. The signal is
// committed when the two lines meet, before the earliest attack. Nothing
// here starts a second clock, changes the squad's damage or pays a preview.
const FrostPennants = (() => {
  const H = typeof module !== "undefined" ? require("./quarry") : FrostQuarry;
  const names = ["破锋", "列盾", "截索"];
  const threats = ["铜锁", "火箭", "吊网"];
  const capacity = 999;
  const meet = 0.208;
  const initial = () => ({
    version: 1,
    cloth: 0,
    scraps: 0,
    order: -1,
    once: -1,
    locked: /** @type {number|null} */ (null),
    away: /** @type {ReturnType<typeof record>|null} */ (null),
  });
  const natural = (x, high) => Number.isSafeInteger(x) && x >= 0 && x <= high;
  const signal = (x) => Number.isInteger(x) && x >= -1 && x < names.length;
  function valid(s) {
    const p = s.pennants;
    if (
      !p ||
      p.version !== 1 ||
      Object.keys(p).length !== 7 ||
      !natural(p.cloth, capacity) ||
      !natural(p.scraps, 2) ||
      !signal(p.order) ||
      !signal(p.once) ||
      !(p.locked === null || (signal(p.locked) && s.laps % 5 === 4))
    )
      return false;
    const a = p.away;
    if (a === null) return true;
    const batch = s.offline;
    if (!a || !batch || Object.keys(a).length !== 6 || a.end !== batch.end) return false;
    const losses = batch.hunts - batch.catches;
    return (
      natural(a.end, 8640000000000000) &&
      natural(a.issued, batch.leaders) &&
      a.issued > 0 &&
      natural(a.won, a.issued) &&
      natural(a.matched, a.won) &&
      a.issued - a.won <= losses &&
      a.won <= batch.leaders - losses &&
      natural(a.bonus, Math.ceil(a.matched / 3)) &&
      a.bonus >= Math.floor(a.matched / 3) &&
      natural(a.cloth, Math.min(capacity, a.won + a.bonus)) &&
      a.cloth >= a.matched + a.bonus
    );
  }
  // Only the standing signal accompanies the knight into a 3D battle.
  const order = (s) => s.pennants?.order ?? -1;
  const captain = (s) => s.laps % 5 === 4;
  const locked = (s) => captain(s) && (s.tick >= meet || s.pennants?.locked != null);
  const override = (s) => (locked(s) && s.pennants.locked === null ? -1 : s.pennants.once);
  function command(p, index) {
    if (p.locked !== null && !index) return p.locked;
    if (index === Number(p.locked !== null) && p.once >= 0) return p.once;
    return p.order;
  }
  const active = (s) => (s.pennants && captain(s) ? command(s.pennants, 0) : -1);
  function choose(s, id, once = false) {
    const p = s.pennants;
    if (!p || !signal(id) || typeof once !== "boolean" || id === (once ? override(s) : p.order))
      return false;
    // The old plan is only needed if a new input would overwrite it.
    // -1 is a real choice here. An unsigned captain cannot earn a late fee.
    if (locked(s) && p.locked === null) {
      p.locked = active(s);
      p.once = -1;
    }
    if (once) p.once = id;
    else p.order = id;
    return true;
  }
  const threat = (route, sequence) => (route + sequence) % threats.length;
  // Locate the next captain the player can still command, including a
  // signed change of route before it. A detour counts whole battles.
  function next(s) {
    const skip = Number(locked(s));
    const offset = 4 - (s.laps % 5) + skip * 5;
    const book = s.company.itinerary;
    let route = s.tide.sailing ? 3 : s.route;
    if (book) {
      let index = offset;
      route = book.home;
      for (const [i, , count] of book.legs) {
        if (index < count) {
          route = i;
          break;
        }
        index -= count;
      }
    }
    const once = override(s);
    return {
      route,
      offset,
      once,
      id: once >= 0 ? once : order(s),
      need: threat(route, H.ordinal(s) + skip),
    };
  }
  function reward(p, issued, won, matched, wins = [!!matched], repeat = 0) {
    const room = capacity - p.cloth;
    // A full store cannot consume a corner the crew already saved. On
    // overflow, replay just the successful loads that fit (at most 999
    // bits from a 12-captain pattern plus any one-off orders, no duels).
    if (won + Math.floor((p.scraps + matched) / 3) > room) {
      matched = 0;
      let at = 0,
        left = room,
        loose = p.scraps;
      while (left > 0) {
        left--;
        if (wins[at++] && (left || loose < 2)) {
          matched++;
          if (++loose === 3) {
            left--;
            loose = 0;
          }
        }
        if (at === wins.length) at = repeat;
      }
    }
    const pieces = p.scraps + matched;
    const bonus = Math.floor(pieces / 3);
    const cloth = Math.min(room, won + bonus);
    return { issued, won, matched, bonus, cloth, scraps: pieces % 3 };
  }
  // At contact the board switches to the next captain. Project the
  // pending load before quoting what a successful follow-up will bring.
  function preview(s, plan) {
    const p = locked(s) ? snapshot(s, s.tide.sailing ? 3 : s.route, 1) : s.pennants;
    const issued = Number(plan.id >= 0);
    return reward(p, issued, issued, Number(plan.id === plan.need));
  }
  // One simultaneous action, attached to an existing contact. A hunter
  // can end the fight on the first swing, before any shot or retaliation.
  function encounter(s, route, plan) {
    const id = active(s);
    if (id < 0 || !plan.boss || plan.search || !plan.hits.length) return null;
    const need = threat(route, H.ordinal(s));
    const hit =
      plan.hits.find((h) => (id === 2 ? h.lane === 1 : h.lane === 0 && h.turn === 1)) || plan.hits[0];
    const at = id === 1 ? (plan.hunt?.responses[0]?.at ?? plan.counters[0] ?? hit.at) : hit.at;
    const win = !plan.hunt || plan.hunt.win;
    const finish = plan.hunt?.finish ?? plan.hits[plan.hits.length - 1].at;
    const cargo = reward(s.pennants, 1, Number(win), Number(win && need === id));
    return { id, need, at, lane: id === 1 ? 0 : hit.lane, finish, win, ...cargo };
  }
  // The three loads divide the twelve bounty patterns. After at most
  // two explicit commands, every later result repeats on that same cycle.
  // A failed bounty still pays its old cargo, but yields no sailcloth.
  function tally(s, route, n, batch = /** @type {{catches:number}|null} */ (null)) {
    const p = s.pennants;
    const leaders = Math.floor(((s.laps % 5) + n) / 5);
    const wins = [];
    let issued = 0,
      won = 0,
      matched = 0,
      repeat = 0;
    if (leaders && (p.order >= 0 || p.once >= 0 || (p.locked !== null && p.locked >= 0))) {
      const tier = s.quarry.tier[route],
        start = H.ordinal(s);
      const prefix = Number(p.locked !== null) + Number(p.once >= 0);
      const known = !tier || batch?.catches === leaders;
      const lost = tier && batch?.catches === 0;
      for (let j = 0; j < Math.min(leaders, prefix + H.cycle); j++) {
        const id = command(p, j);
        if (id < 0) continue;
        const times = j < prefix ? 1 : 1 + Math.floor((leaders - j - 1) / H.cycle);
        const sequence = (start + j) % H.cycle;
        issued += times;
        if (lost || (!known && !H.duel(s, route, tier, sequence).hunt.win)) continue;
        won += times;
        const saved = id === threat(route, sequence);
        wins.push(saved);
        if (j < prefix) repeat++;
        if (saved) matched += times;
      }
    }
    return { leaders, ...reward(p, issued, won, matched, wins, repeat) };
  }
  function apply(p, row) {
    p.cloth += row.cloth;
    p.scraps = row.scraps;
    if (row.leaders) {
      if (p.locked === null || row.leaders > 1) p.once = -1;
      p.locked = null;
    }
  }
  function snapshot(s, route, offset) {
    if (!s.pennants) return initial();
    const p = { ...s.pennants, away: null };
    if (offset) apply(p, tally(s, route, offset));
    return p;
  }
  const session = new WeakMap();
  const record = (end) => ({ end, issued: 0, won: 0, matched: 0, bonus: 0, cloth: 0 });
  function add(dest, row) {
    dest.issued += row.issued;
    dest.won += row.won;
    dest.matched += row.matched;
    dest.bonus += row.bonus;
    dest.cloth += row.cloth;
  }
  // Called only by World.advance, before laps and quarry history advance.
  // Each signed leg posts once. Saved receipt numbers never grant cargo.
  function deposit(s, route, n, away = false, batch = /** @type {{catches:number}|null} */ (null)) {
    const p = s.pennants;
    const row = tally(s, route, n, batch);
    apply(p, row);
    const end = Math.floor(s.time);
    if (away && p.away && p.away.end !== end) p.away = null;
    if (!row.issued) return row;
    let log = session.get(s);
    if (!log) session.set(s, (log = { online: record(0) }));
    log.last = { route, away, ...row };
    if (away) add((p.away ??= record(end)), row);
    else add(log.online, row);
    return row;
  }
  const online = (s) => session.get(s)?.online;
  const last = (s) => session.get(s)?.last;
  return {
    names,
    threats,
    capacity,
    meet,
    initial,
    valid,
    order,
    locked,
    active,
    choose,
    next,
    preview,
    encounter,
    tally,
    snapshot,
    record,
    add,
    deposit,
    online,
    last,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPennants;
