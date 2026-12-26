"use strict";
// A finite detour followed by one ordinary route. A leg counts real
// victories, never seconds or a predicted yield. There is no autonomous
// spending, purchase, claim, training or second clock attached to a book.
const FrostItinerary = (() => {
  const maximum = 5000,
    capacity = 3;
  const natural = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi;
  const route = (i) => natural(i, 0, 3);
  const here = (s) => (s.tide?.sailing ? 3 : s.route);
  const current = (s) => s.company?.itinerary;
  // Transient semaphore. The stamp is a sequence of actual destinations
  // after the current leg, ending in the permanent route. The courier
  // appears only on the very next live encounter, never in an old replay.
  const transfers = new WeakMap();
  function trail(s) {
    const plan = current(s);
    if (!plan) return "";
    let result = "";
    for (let n = 1; n < plan.legs.length; n++) result += plan.legs[n][0];
    return result + plan.home;
  }
  const handoff = (s) => transfers.get(s);
  // The first leg can be partly fulfilled. Later legs have not started.
  // Include the permanent route in the distinctness test. In particular,
  // no entry can switch a completed plan back onto itself.
  function legal(book) {
    if (
      !book ||
      typeof book !== "object" ||
      Array.isArray(book) ||
      Object.keys(book).length !== 2 ||
      !route(book.home) ||
      !Array.isArray(book.legs) ||
      !natural(book.legs.length, 1, capacity)
    )
      return false;
    let visited = 1 << book.home;
    for (const [n, leg] of book.legs.entries()) {
      if (!Array.isArray(leg) || leg.length !== 3) return false;
      const [i, quota, remaining] = leg;
      if (
        !route(i) ||
        visited & (1 << i) ||
        !natural(quota, 1, maximum) ||
        !natural(remaining, 1, quota) ||
        (n > 0 && remaining !== quota)
      )
        return false;
      visited |= 1 << i;
    }
    return true;
  }
  function valid(s) {
    const book = current(s);
    return book === undefined || (legal(book) && book.legs[0][0] === here(s));
  }
  function chart(home, order) {
    if (!route(home) || !Array.isArray(order) || !natural(order.length, 1, capacity)) return null;
    const legs = [];
    for (const row of order) {
      if (!Array.isArray(row) || row.length !== 2) return null;
      legs.push([row[0], row[1], row[1]]);
    }
    const book = { home, legs };
    return legal(book) ? book : null;
  }
  function sign(g, home, order) {
    const s = g.s;
    if (!g.town || current(s) !== undefined) return false;
    const book = chart(home, order);
    if (!book) return false;
    const first = book.legs[0][0];
    // A same-route departure preserves the current fractional fight.
    // Starting elsewhere follows the ordinary manual switch rule.
    if (first !== here(s) && !g.setRoute(first)) return false;
    transfers.delete(s);
    s.company.itinerary = book;
    return true;
  }
  function stop(s) {
    transfers.delete(s);
    if (current(s) === undefined) return false;
    delete s.company.itinerary;
    return true;
  }
  // Multiplying and dividing three dissimilar periods can put an
  // arithmetically exact finish a few ULPs below an integer. Align that
  // integer only while a book is running. A stopped clock, ordinary play
  // and fractions outside a nanosecond of a boundary remain untouched.
  function precise(t) {
    const nearest = Math.round(t);
    return nearest > 0 && Math.abs(t - nearest) < 5e-11 ? nearest : t;
  }
  function elapsed(s, dt, period) {
    const t = s.tick + dt / period;
    return dt > 0 && current(s) ? precise(t) : t;
  }
  // Called only when a whole fight is due. 'arrive' owns every single
  // deposit and side effect exactly as on an ordinary single-route run.
  // Never loop over individual victories: even an eight-hour return needs
  // at most three detours and a final stretch on the permanent route.
  function settle(g, period, arrive, blank, append, away) {
    const s = g.s,
      book = current(s);
    transfers.delete(s);
    if (!book) {
      const n = Math.floor(s.tick);
      s.tick -= n;
      return arrive(n, period);
    }
    const pieces = [];
    let delivery = null,
      last;
    while (s.tick >= 1) {
      last = undefined;
      const leg = book.legs[0];
      const n = Math.min(Math.floor(s.tick), leg ? leg[2] : Infinity);
      const transition = !!leg && n === leg[2];
      const excess = s.tick - n;
      s.tick = transition ? 0 : excess;
      const done = arrive(n, period);
      pieces.push(done.batch);
      delivery = done.delivery;
      if (!leg) break;
      leg[2] -= n;
      if (!transition) break;
      book.legs.shift();
      // setRoute validates this destination and clears the old schedule.
      // The as-yet-unfinished suffix remains active on this automatic hop.
      const next = book.legs[0]?.[0] ?? book.home;
      g.setRoute(next);
      if (book.legs.length) s.company.itinerary = book;
      if (!away) last = { from: leg[0], route: next, home: !book.legs.length };
      if (!excess) break;
      // Carry elapsed *time*, not the old route's fraction. In particular
      // a hunt in the destination can have a very different period.
      const remaining = excess * period;
      period = g.period;
      s.tick = precise(remaining / period);
    }
    if (last) transfers.set(s, last);
    if (pieces.length === 1) return { batch: pieces[0], delivery };
    const batch = blank();
    for (const piece of pieces) append(batch, piece);
    if (away) batch.legs = pieces;
    if (delivery) Object.assign(delivery, { days: batch.cityDays, profit: batch.revenue });
    return { batch, delivery };
  }

  // Don't relax the single-route validator. A combined offline receipt
  // must carry each original, individually valid single-route settlement.
  // The aggregate is display data only. Recompute and compare every field,
  // including caps, expedition chests, wards, service days and income.
  function receipt(o, ordinary, blank, append) {
    if (
      !Array.isArray(o.legs) ||
      !natural(o.legs.length, 2, 4) ||
      !natural(o.end, 0, 8640000000000000) ||
      !natural(o.seconds, 0, 28800)
    )
      return false;
    const gathered = blank();
    const keys = Object.keys(gathered);
    if (Object.keys(o).length !== keys.length + 1) return false;
    let visited = 0;
    for (const [n, piece] of o.legs.entries()) {
      if (
        !piece ||
        piece.legs !== undefined ||
        piece.seconds !== 0 ||
        piece.end !== 0 ||
        Object.keys(piece).length !== keys.length ||
        !ordinary(piece)
      )
        return false;
      const i = piece.runs.findIndex((v) => v > 0);
      if (!route(i) || visited & (1 << i) || (n < o.legs.length - 1 && piece.runs[i] > maximum)) return false;
      visited |= 1 << i;
      append(gathered, piece);
    }
    gathered.seconds = o.seconds;
    gathered.end = o.end;
    if (gathered.wards > 1 || gathered.runs.reduce((a, b) => a + b, 0) > 100000) return false;
    return keys.every((k) => {
      const expected = gathered[k],
        actual = o[k];
      return Array.isArray(expected)
        ? Array.isArray(actual) &&
            actual.length === expected.length &&
            expected.every((n, i) => actual[i] === n)
        : actual === expected;
    });
  }

  // Preview finite legs only. Distinct routes keep independent hunts,
  // ruin sites, route tokens and glass. Only the shared stock and captain
  // count need a running mark on this proof. No world clock is advanced.
  function forecast(world, book) {
    if (!legal(book)) return null;
    const s = world.s,
      proof = Object.create(world);
    const copy = (proof.s = { ...s, stock: s.stock.slice(), tide: { ...s.tide } });
    let carry = here(s) === book.legs[0][0] ? s.tick : 0,
      duration = 0,
      leaders = 0;
    const legs = [];
    for (const [i, quota, n] of book.legs) {
      copy.tide.sailing = i === 3;
      if (i !== 3) copy.route = i;
      const period = proof.periodAt(i);
      const amount = proof.shipment(i, n);
      const seconds = (n - carry) * period;
      duration += seconds;
      leaders += amount.leaders;
      carry = 0;
      amount.cargo.forEach((v, k) => (copy.stock[k] += v));
      copy.laps += Math.min(n, Math.max(0, 999999999 - copy.laps));
      legs.push({ route: i, quota, remaining: n, amount, seconds, period, until: duration });
    }
    return { home: book.home, legs, leaders, duration };
  }
  return {
    maximum,
    capacity,
    here,
    current,
    valid,
    chart,
    sign,
    stop,
    elapsed,
    settle,
    receipt,
    forecast,
    trail,
    handoff,
  };
})();
if (typeof module !== "undefined") module.exports = FrostItinerary;
