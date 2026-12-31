"use strict";
// Draft a finite expedition for the shortage on a construction bill.
// The only write path is an existing itinerary or waking the same crew.
// No item, escrow, building, provision or reward is created by a quote.
const FrostRequisition = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const I = typeof module !== "undefined" ? require("./itinerary") : FrostItinerary;
  const { min, max, ceil, floor } = Math;
  const eps = 1e-7,
    cap = 999999999;
  function valid(payment) {
    if (!Array.isArray(payment) || payment.length !== 5) return false;
    for (let i = 0; i < 5; i++)
      if (!Number.isSafeInteger(payment[i]) || Math.abs(payment[i]) > cap) return false;
    return true;
  }
  const missing = (stock, goal) => goal.map((n, i) => max(0, n - stock[i]));
  const covers = (stock, goal, cargo) => goal.every((n, i) => stock[i] + cargo[i] >= n);
  function pace(g) {
    const income = F.district(g.s.buildings).income;
    return F.jobs.map((_, i) => {
      const team = Q.measure(g.s, i);
      return { period: g.periodAt(i), cargo: g.output(i, income, team), bonus: 1 + team.extra };
    });
  }
  // Project deposits using the same storage cap and fifth-victory clock
  // as the live world. Stop at the first victory that can pay this bill,
  // even in the middle of an existing order. Subsequent orders stay live.
  function project(g, goal, segments) {
    const s = g.s,
      proof = Object.create(g);
    const copy = (proof.s = { ...s, stock: s.stock.slice(), tide: { ...s.tide } });
    const legs = [];
    let count = 0,
      seconds = 0,
      leaders = 0;
    for (const [route, quota] of segments) {
      if (!quota) continue;
      copy.tide.sailing = route === 3;
      if (route !== 3) copy.route = route;
      const period = proof.periodAt(route);
      const carry = !count && route === I.here(s) ? s.tick : 0;
      let n = quota,
        amount = proof.shipment(route, n);
      const done = covers(copy.stock, goal, amount.cargo);
      if (done) {
        let lo = 1;
        while (lo < n) {
          const mid = floor((lo + n) / 2);
          if (covers(copy.stock, goal, proof.shipment(route, mid).cargo)) n = mid;
          else lo = mid + 1;
        }
        if (n !== quota) amount = proof.shipment(route, n);
      }
      seconds += (n - carry) * period;
      leaders += amount.leaders;
      count += n;
      legs.push({ route, count: n, seconds, cargo: amount.cargo });
      amount.cargo.forEach((v, i) => (copy.stock[i] += v));
      copy.laps = min(cap, copy.laps + n);
      if (done) return { count, seconds, leaders, legs, stock: copy.stock };
    }
    return null;
  }
  // Every regular route produces the same background income. Forest
  // specialises in timber, mine in iron and ruins in runes. For a fixed
  // number of fights and sea legs the minimum of each specialist is
  // independent, so spare wins can all go to the fastest land patrol.
  function optimize(g, need, home, stay) {
    const routes = pace(g),
      r = routes.map((x) => x.cargo);
    const periods = routes.map((x) => x.period);
    const fastest = min(...periods);
    const land = [0, 1, 2].sort(
      (a, b) => periods[a] - periods[b] || Number(b === home) - Number(a === home) || a - b
    )[0];
    const bonus = routes[0].bonus;
    const wood = r[1][0],
      iron = r[0][1],
      rune = r[0][2],
      gold = r[0][4];
    const cut = r[0][0] - wood,
      dig = r[1][1] - iron,
      ink = r[2][2] - rune;
    const tollW = wood - r[3][0],
      tollI = iron - r[3][1];
    // A later ruleset can remove a specialism. Never sign a plan based
    // on a production table the closed-form solver does not understand.
    if (
      min(cut, dig, ink, gold) <= 0 ||
      min(tollW, tollI) < 0 ||
      r[2][0] !== wood ||
      r[2][1] !== iron ||
      r[1][2] !== rune ||
      r[3][2] !== rune ||
      routes.some((x) => x.cargo[4] !== gold || x.bonus !== bonus)
    )
      return null;
    const base = max(
      1,
      ceil(need[0] / r[0][0]),
      ceil(need[1] / r[1][1]),
      ceil(need[2] / (r[2][2] + bonus)),
      ceil(need[4] / gold)
    );
    let best = stay ? stay.seconds : Infinity,
      choice = /** @type {number[]|null} */ (null);
    for (let n = base; n <= I.maximum && n * fastest < best - eps; n++) {
      const captains = floor(((g.s.laps % 5) + n) / 5);
      const magic = max(0, ceil((need[2] - n * rune - bonus * captains) / ink));
      if (magic > n) continue;
      // If the sea is slower it is dominated for all four supplies.
      const maxSea = periods[3] < periods[land] ? n - magic : 0;
      for (let sea = 0; sea <= maxSea; sea++) {
        const a = max(0, ceil((need[0] - n * wood + tollW * sea) / cut));
        const b = max(0, ceil((need[1] - n * iron + tollI * sea) / dig));
        const spare = n - sea - a - b - magic;
        if (spare < 0) break;
        const seconds =
          a * periods[0] + b * periods[1] + magic * periods[2] + sea * periods[3] + spare * periods[land];
        if (seconds < best - eps) {
          best = seconds;
          choice = [a, b, magic, sea];
          choice[land] += spare;
        }
      }
    }
    if (!choice) return null;
    const order = [];
    for (let i = 0; i < 4; i++) if (i !== home && choice[i]) order.push([i, choice[i]]);
    // Real quotas must stop before the permanent route. It continues on
    // its own clock even when its next wins complete the purchase.
    return order.length ? order : null;
  }
  function plan(g, payment) {
    if (!g?.town || !valid(payment)) return null;
    const s = g.s,
      book = I.current(s);
    const goal = payment.map((n) => max(0, n)),
      need = missing(s.stock, goal);
    const home = book?.home ?? I.here(s),
      paused = s.paused;
    if (!need.some(Boolean)) return { status: "ready", need };
    if (need[3]) return { status: "core", need };
    const suffix = book ? book.legs.map(([i, , n]) => [i, n]) : [];
    const stay = project(g, goal, [...suffix, [home, I.maximum]]);
    const proposal = book ? null : optimize(g, need, home, stay);
    const faster = proposal ? project(g, goal, [...proposal, [home, I.maximum]]) : null;
    const change = faster && (!stay || faster.seconds < stay.seconds - eps);
    const forecast = change ? faster : stay;
    if (!forecast) return { status: "long", need };
    const order = change
      ? forecast.legs.filter((x) => x.route !== home).map((x) => [x.route, x.count])
      : [];
    const status = book ? "book" : order.length ? "send" : "stay";
    const signable = !!order.length || paused;
    // A clock tick may shorten the ETA without changing the decision.
    // A different order, bill, rest state or route needs a new preview.
    const stamp = JSON.stringify([payment, s.stock, s.laps, status, paused, home, order, book]);
    return { status, goal, need, home, order, paused, signable, forecast, stay, stamp };
  }
  function send(g, bill, stamp) {
    const p = plan(g, bill);
    if (!p?.signable || !p.order || p.stamp !== stamp) return false;
    if (p.order.length && !I.sign(g, p.home, p.order)) return false;
    if (p.paused) g.s.paused = false;
    return true;
  }
  return { plan, send };
})();
if (typeof module !== "undefined") module.exports = FrostRequisition;
