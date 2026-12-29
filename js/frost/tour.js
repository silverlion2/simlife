"use strict";
// Each region and standard may appear exactly once before the headland.
// The log is a chain of secured stops, never a serialised combat scene.
// Other hunts, a defeat, an import or viewing a rival cannot advance it.
const FrostTour = (() => {
  const M = typeof module !== "undefined" ? require("./moot") : FrostMoot;
  const G = typeof module !== "undefined" ? require("./gale") : FrostGale;
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const names = ["寻灯", "逐浪", "破晓"];
  const edges = ["荆枝", "焰羽", "凌霜", "九曜"];
  const cap = 1e9;
  const row = () => [0, 0, 0];
  const initial = () => ({
    version: 1,
    wins: row(),
    best: row(),
    fast: row(),
    gold: row(),
    claimed: [...row(), ...row()],
    seed: 0,
    run: null,
    last: null,
  });
  const nat = (x, max = cap) => Number.isSafeInteger(x) && x >= 0 && x <= max;
  const fields = (o, n) => !!o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).length === n;
  const array = (a, n) => Array.isArray(a) && a.length === n;
  const distinct = (xs) => new Set(xs).size === xs.length;
  const total = (r) => r.legs.reduce((n, l) => n + l[3], 0);
  const elapsed = (r) => r.legs.reduce((n, l) => n + l[4], 0);
  const pool = (r) => (r ? [...new Set(r.legs.flatMap((l) => l.slice(5)))] : []);
  const taken = (r, z, q) => !!r && r.legs.some((l) => l[0] === z || l[1] === q);
  const risk = (rank, leg) => leg < 3 && (rank === 3 || (rank === 2 && leg === 2));
  // Defensive save checks also establish the evidence for each prize tier.
  function valid(s) {
    const b = s?.tour;
    if (
      !fields(b, 9) ||
      b.version !== 1 ||
      !nat(b.seed, 0xffffffff) ||
      ![b.wins, b.best, b.fast, b.gold].every((a) => array(a, 3)) ||
      !array(b.claimed, 6)
    )
      return false;
    let wins = 0;
    for (let i = 0; i < 3; i++) {
      const n = b.wins[i],
        gold = b.gold[i];
      if (
        !nat(n, s.gale.wins[i]) ||
        !nat(gold, n) ||
        !nat(b.best[i], n ? 12 : 0) ||
        !!gold !== b.best[i] >= 6 ||
        !nat(b.fast[i], 4 * cap) ||
        !!n !== !!b.fast[i] ||
        (n && (b.fast[i] < 4 || (i && !b.wins[i - 1]))) ||
        !nat(b.claimed[i * 2], n - gold) ||
        !nat(b.claimed[i * 2 + 1], gold)
      )
        return false;
      wins += n;
    }
    if (!!wins !== !!b.last || (!wins && b.seed)) return false;
    if (wins || b.run) {
      if (!G.unlocked(s)) return false;
      for (let z = 0; z < 3; z++) {
        const need = 1 + wins + Number(Array.isArray(b.run?.legs) && b.run.legs.some((l) => l?.[0] === z));
        if (s.moot.wins[z] < Math.min(cap, need)) return false;
        for (let i = 0; i < 3; i++) if (b.wins[i] && s.moot.high[z] < i + 1) return false;
        if (b.wins[2] && s.moot.trials[z] < 3) return false;
      }
    }
    function check(r, full) {
      if (r === null) return true;
      if (
        !fields(r, 2) ||
        !nat(r.rank, 3) ||
        !r.rank ||
        (r.rank > 1 && !b.wins[r.rank - 2]) ||
        !G.available(s, r.rank) ||
        !Array.isArray(r.legs) ||
        !r.legs.length ||
        (full ? r.legs.length !== 4 : r.legs.length > 3)
      )
        return false;
      const zones = new Set(),
        flags = new Set(),
        book = new Set();
      for (let i = 0; i < r.legs.length; i++) {
        const a = r.legs[i];
        if (!array(a, 7) && !(i === 3 && s.flagstaff.level === 3 && array(a, 8))) return false;
        const [z, q, score, lights, ms, ...ids] = a;
        if (
          !nat(q, 2) ||
          !nat(score, 3) ||
          !nat(lights, 3) ||
          !nat(ms) ||
          !ms ||
          !distinct(ids) ||
          ids.some((id) => !M.has(s, id))
        )
          return false;
        if (i < 3) {
          if (
            !nat(z, 2) ||
            zones.has(z) ||
            flags.has(q) ||
            !(s.moot.colors[z] & (1 << q)) ||
            score > s.moot.best[z] ||
            r.rank > s.moot.high[z] ||
            (risk(r.rank, i) && r.rank > s.moot.trials[z])
          )
            return false;
          zones.add(z);
          flags.add(q);
          ids.forEach((id) => book.add(id));
        } else if (
          z !== 3 ||
          !(s.gale.colors & (1 << q)) ||
          score > s.gale.best[r.rank - 1] ||
          ids.some((id) => !book.has(id))
        )
          return false;
      }
      if (!full) return true;
      const i = r.rank - 1,
        n = total(r),
        ms = elapsed(r);
      return (
        n <= b.best[i] &&
        ms >= b.fast[i] &&
        !!b.wins[i] &&
        (n >= 6 ? b.gold[i] > 0 : b.wins[i] > b.gold[i]) &&
        (b.wins[i] !== 1 || (n === b.best[i] && ms === b.fast[i]))
      );
    }
    return check(b.run, false) && check(b.last, true);
  }
  const rankOpen = (g, rank) =>
    nat(rank, 3) &&
    rank > 0 &&
    g.s.tour.wins[rank - 1] < cap &&
    G.available(g.s, rank) &&
    (rank === 1 || g.s.tour.wins[rank - 2] > 0) &&
    [0, 1, 2].every((z) => g.accessible(z, rank));
  // Each stop contributes the two *newly drafted* arts to the final pool.
  // A tier-three staff can carry one earlier art through a regional leg.
  function choices(s) {
    if (s.tour.run) return pool(s.tour.run);
    return M.arts.filter((a) => M.has(s, a.id)).map((a) => a.id);
  }
  function allowed(g, book, rank, z, q, ids) {
    if (!g.town || g.result || book !== g.s.tour || !rankOpen(g, rank) || !nat(q, 2) || !Array.isArray(ids))
      return false;
    const s = g.s,
      r = book.run,
      n = r?.legs.length || 0;
    if ((r && r.rank !== rank) || !distinct(ids) || Array.from(ids).some((id) => !choices(s).includes(id)))
      return false;
    if (n === 3) return z === 3 && G.can(g, rank, q, ids);
    return (
      nat(z, 2) &&
      !taken(r, z, q) &&
      ids.length <= (s.flagstaff.level === 3 ? 1 : 0) &&
      M.request(g, z, rank, q, risk(rank, n), ids[0] ?? -1)
    );
  }
  const journey = (rank, leg, details) => ({ rank, leg, lights: 0, wisp: null, done: false, ...details });
  function launch(g, book, rank, z, q, ids) {
    if (!allowed(g, book, rank, z, q, ids)) return false;
    const i = book.run?.legs.length || 0;
    if (!(i === 3 ? g.enterGale(rank, q, ids) : g.enterMoot(z, rank, q, risk(rank, i), ids[0] ?? -1)))
      return false;
    g.moot.tour = journey(rank, i, { book, z, q, ids: ids.slice() });
    return true;
  }
  // A timed comparison repeats the arena rules, but never advances a
  // route. Its source record might be older than a traveller's last run.
  function practice(g, leg) {
    if (!g.moot || g.moot.tour || !nat(leg, 3) || !!g.gale !== (leg === 3)) return false;
    g.moot.tour = journey(g.rank, leg, { echo: true });
    return true;
  }
  function retry(g) {
    const t = g.moot?.tour;
    if (g.result !== "defeat" || !t || t.echo || g.s.tour !== t.book) return false;
    g.home();
    return launch(g, t.book, t.rank, t.z, t.q, t.ids);
  }
  function retire(g, book) {
    if (!g.town || g.result || book !== g.s.tour || !book.run) return false;
    g.s.tour = { ...book, run: null };
    return true;
  }
  function finish(g) {
    const m = g.moot,
      t = m?.tour;
    if (
      !t ||
      t.echo ||
      t.done ||
      t.book !== g.s.tour ||
      g.result !== "victory" ||
      !nat(t.lights, 3) ||
      g.rank !== t.rank ||
      m.standard !== t.q ||
      !m.settled
    )
      return false;
    const b = t.book,
      r = b.run,
      i = t.rank - 1;
    if (t.leg !== (r?.legs.length || 0) || (t.leg === 3) !== !!g.gale) return false;
    const arts = g.gale ? m.learned : m.learned.slice(-2);
    const leg = [
      t.z,
      t.q,
      M.count(m),
      t.lights,
      Math.max(1, Math.min(cap, Math.round(g.time * 1000))),
      ...arts,
    ];
    const log = { rank: t.rank, legs: [...(r?.legs || []), leg] };
    t.done = true;
    t.log = log;
    if (!g.gale) {
      g.s.tour = { ...b, run: log };
      return true;
    }
    const next = { ...b, run: null, last: log };
    for (const name of ["wins", "best", "fast", "gold"]) next[name] = b[name].slice();
    if (!b.last) next.seed = m.seed;
    t.first = !b.wins[i];
    const score = total(log),
      time = elapsed(log);
    t.ninth = score >= 9 && b.best.every((n) => n < 9);
    t.record = !b.fast[i] || time < b.fast[i];
    t.grade = score >= 6 ? 3 : 2;
    if (b.wins[i] < cap) {
      next.wins[i]++;
      if (t.grade === 3) next.gold[i]++;
    } else t.grade = 0;
    next.best[i] = Math.max(b.best[i], score);
    if (t.record) next.fast[i] = time;
    g.s.tour = next;
    return true;
  }
  // A claim counter for each tier and grade keeps storage constant. A
  // voucher cannot change value by visiting the market or rolling another.
  function available(b, i) {
    if (!nat(i, 5)) return 0;
    const r = i >> 1;
    return (i % 2 ? b.gold[r] : b.wins[r] - b.gold[r]) - b.claimed[i];
  }
  const tickets = (b) => b.claimed.reduce((sum, n, i) => sum + available(b, i), 0);
  function pattern(book, i, family, slot) {
    if (!book || available(book, i) <= 0 || !nat(family, 2) || !nat(slot, A.slots.length - 1)) return null;
    const rank = 1 + (i >> 1),
      tier = 2 + (i & 1);
    let seed = (book.seed ^ Math.imul(i + 1, 0x462af11) ^ Math.imul(book.claimed[i] + 1, 0x5bc13b5)) >>> 0;
    const roll = (limit) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed / 4294967296) * limit);
    };
    // All three sets use the same headland level and base stat roll.
    const bench = { s: { arsenal: { serial: roll(999999999) }, kills: 0 }, lootZone: 2, rank };
    const gear = A.decorate(
      bench,
      {
        slot,
        tier,
        attr: roll(4),
        base: 13 + 2 * rank + 3 * tier + roll(4),
        bonus: tier * 3,
        plus: 0,
        name: "灯匠·" + A.slots[slot],
      },
      true,
      roll(2000)
    );
    const m = gear.imprint;
    m.family = family + 1;
    m.dye = [5, 2, 1][family];
    const set = A.sets[m.family];
    if (!set) return null;
    gear.name = set.name + "·" + A.names[slot][m.skin];
    return gear;
  }
  function claim(g, book, i, family, slot, chest = false) {
    const s = g.s;
    if (!g.town || g.result || s.tour !== book || typeof chest !== "boolean") return false;
    const target = chest ? s.kits.chest : s.bag;
    if (target.length >= (chest ? K.capacity : K.carry)) return false;
    const gear = pattern(book, i, family, slot);
    if (!gear || !A.validItem(gear)) return false;
    const claimed = book.claimed.slice();
    claimed[i]++;
    target.push(gear);
    s.tour = { ...book, claimed };
    return true;
  }
  return {
    initial,
    valid,
    total,
    elapsed,
    pool,
    taken,
    risk,
    rankOpen,
    choices,
    allowed,
    launch,
    retry,
    retire,
    practice,
    finish,
    available,
    tickets,
    pattern,
    claim,
    names,
    edges,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTour;
