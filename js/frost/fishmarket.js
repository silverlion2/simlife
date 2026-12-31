"use strict";
// Landing a catch, making a rubbing and handing over the actual fish
// are separate actions. Never use a lifetime record as a supply of goods.
const FrostFishmarket = (() => {
  const E = typeof module !== "undefined" ? require("./estuary") : FrostEstuary;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const { A, S, harbor } = E;
  const soup = C.recipes[0];
  const { hypot, floor } = Math;
  const fresh = 6;
  // The quay exchanges one local commodity per species. The best catch
  // sells for no more than its fresh portions at ordinary market prices.
  const barter = [1, 2, 3, 0, 4, 5, 7];
  function near(g) {
    const r = g?.range;
    if (!r?.skiff || r.angling || r.skiff.cover || r.anger || !E.free(g) || !g.h) return false;
    return hypot(g.h.x - harbor.x, g.h.z - harbor.z) <= 4.6 && S.wet(g.h.x, g.h.z);
  }
  const inTown = (g) => !!g?.town && !g.result && !g.range && !g.practice;
  function berth(g) {
    if (inTown(g)) return true;
    if (!near(g)) return false;
    E.stop(g);
    g.direction(0, 0, true);
    const b = g.range.skiff;
    b.pace = b.speed = b.turn = 0;
    return true;
  }
  function size(s, id) {
    return Number.isInteger(id) && A.species[id] ? s.shoals.creel?.[id] || 0 : 0;
  }
  function count(s) {
    return s.shoals.creel?.filter(Boolean).length || 0;
  }
  function first(s, held = true) {
    const list = held ? s.shoals.creel : s.shoals.best;
    // Prioritise the rarest, then the largest measured fish.
    return list ? list.reduce((j, n, i) => (n > (list[j] || 0) ? i : j), -1) : -1;
  }
  function grade(id, cm) {
    const f = Number.isInteger(id) && A.species[id];
    if (!f || !Number.isInteger(cm) || cm < f.min || cm > f.max) return 0;
    return f.rare ? 4 : (cm - f.min) * 3 >= (f.max - f.min) * 2 ? 3 : 2;
  }
  function ticket(s, id) {
    const cm = size(s, id);
    if (!grade(id, cm)) return null;
    return { id, cm, serial: s.shoals.count };
  }
  function current(s, slip) {
    const t = slip && ticket(s, slip.id);
    return !!t && t.cm === slip.cm && t.serial === slip.serial;
  }
  function quote(g, id, mode) {
    const s = g.s,
      c = s.civic;
    const pack = mode === "meal",
      trade = mode === "barter";
    const portions = grade(id, size(s, id)),
      kind = trade && portions ? barter[id] : fresh;
    const qty = trade ? floor((portions * C.prices[fresh]) / C.prices[kind]) : portions;
    const stock = c.goods.slice(),
      limit = C.room(s);
    const plan = { kind, qty, portions, stock, limit, pack, trade, reason: "" };
    const refuse = (reason) => ({ ...plan, reason });
    if (!pack && !trade && mode !== "store") return refuse("请选择交货方式。");
    if (!portions) return refuse("鱼篓里没有这尾鱼。");
    if (!near(g) && (!inTown(g) || trade)) return refuse("划到南湾的渔市，可以找船商换货。");
    if (!c.open) return refuse("先到城政开市，鱼会留在篓里。");
    stock[kind] += qty;
    if (pack) {
      if (c.packed !== -1) return refuse("已备好" + C.recipes[c.packed].name + "。");
      if (!C.fits(stock, soup.cost)) return refuse("还缺 " + (soup.cost[1] - stock[1]) + " 份面包。");
      soup.cost.forEach((n, i) => (stock[i] -= n));
    }
    if (stock[kind] > limit) return refuse(C.goods[kind] + "仓还差 " + (stock[kind] - limit) + " 格。");
    return plan;
  }
  // Compute the entire result against live capacity, even with the
  // chart open and the idle convoy working. Stale buttons cannot spend
  // the next catch. A pot uses the same food, recipe and slot as town.
  function deliver(g, slip, mode) {
    const s = g?.s;
    if (!s || !A.valid(s) || !current(s, slip)) return false;
    const q = quote(g, slip.id, mode);
    if (q.reason) return false;
    const c = s.civic;
    q.stock.forEach((n, i) => (c.goods[i] = n));
    s.shoals.creel[slip.id] = 0;
    if (q.pack) {
      c.packed = 0;
      if (inTown(g)) g.home();
    }
    return true;
  }
  return { harbor, near, inTown, berth, first, size, grade, count, ticket, current, quote, deliver, soup };
})();
if (typeof module !== "undefined") module.exports = FrostFishmarket;
