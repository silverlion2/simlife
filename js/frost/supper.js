"use strict";
// The public counter on the South Bank serves half-units. Imported crates,
// market stock, warehouse loads, the watch and trade always use whole units.
// There is one indivisible leftover at most. It never goes back on sale.
const FrostSupper = (() => {
  const L = typeof module !== "undefined" ? require("./larder") : FrostLarder;
  const rate = (c) => (c.edict?.quay ? [1, 2, 4][c.edict.ration] : 2);
  function plate() {
    return {
      need: 1,
      food: 0,
      bread: 0,
      fish: 0,
      market: 0,
      marketBread: 0,
      marketFish: 0,
      aid: 0,
      pickup: 0,
    };
  }
  const short = (l) => (l.plate ? l.plate.food < l.plate.need : l.meal < 0);
  const fields = [
    "quay",
    "units",
    "homes",
    "hungry",
    "dry",
    "cut",
    "loaves",
    "fish",
    "aid",
    "before",
    "half",
  ];
  function valid(night, land) {
    const s = night.supper;
    if (s === undefined) return true;
    if (
      !night.tick ||
      !s ||
      Object.keys(s).length !== fields.length ||
      !fields.every((k) => Number.isSafeInteger(s[k]) && s[k] >= 0)
    )
      return false;
    if (
      s.quay > 1 ||
      ![1, 2, 4].includes(s.units) ||
      (!s.quay && s.units !== 2) ||
      s.before > 2 ||
      s.half > 2 ||
      s.homes > land ||
      s.hungry > s.homes ||
      s.dry > s.homes ||
      s.cut > s.hungry ||
      s.aid > night.used
    )
      return false;
    const eaten = s.loaves + s.fish;
    const opened = (i, n) => n + Number(s.half === i) - Number(s.before === i);
    if ([opened(1, s.loaves), opened(2, s.fish)].some((n) => n < 0 || n % 2)) return false;
    return (
      night.used * 2 === eaten + Number(!!s.half) - Number(!!s.before) &&
      eaten >= (s.homes - s.hungry) * s.units &&
      eaten <= s.homes * s.units - s.hungry - s.cut * (s.units - 1) &&
      night.served + night.unhealthy === s.homes &&
      night.unhealthy >= Math.max(s.hungry, s.dry) &&
      night.unhealthy <= s.hungry + s.dry
    );
  }
  function history(c) {
    const s = c.south?.last?.supper;
    const r = c.edict?.last;
    // A blank new district has no previous meal. Old (pre-mandate)
    // receipts also predate the counter, even when the town has a charter.
    if (!s) return r?.quay === undefined || !c.south?.last?.tick;
    // A new signature changes tomorrow's rule only. Compare with the
    // receipt, not the new policy or the present number of houses.
    if (c.south.last.tick !== c.day || s.quay !== (r?.quay ?? 0)) return false;
    return !s.quay || s.units === [1, 2, 4][r.ration];
  }
  function deliver(c, work, stores, night, free, remove) {
    const homes = work.homes,
      units = rate(c),
      quay = c.edict?.quay || 0;
    const before = c.south.last.supper?.half || 0;
    const book = (night.supper = {
      quay,
      units,
      homes: homes.length,
      hungry: 0,
      dry: 0,
      cut: 0,
      loaves: 0,
      fish: 0,
      aid: 0,
      before,
      half: before,
    });
    const eat = (l, i, n) => {
      const p = l.plate;
      if (i === 1) {
        p.bread += n / 2;
        book.loaves += n;
      } else {
        p.fish += n / 2;
        book.fish += n;
      }
      p.food += n / 2;
      if (l.meal < 0) l.meal = i;
    };
    const ship = (p, i, n) => {
      p.market |= 1 << i;
      if (i === 1) p.marketBread += n / 2;
      else p.marketFish += n / 2;
    };
    const rounds = units === 4 ? 2 : 1;
    for (const l of homes) l.plate.need = units / 2;
    // Keep the rotating queue from the original single-ration charter.
    // A second round cannot take the next household's first course.
    for (let pass = 0; pass < rounds; pass++) {
      for (let j = 0; j < homes.length; j++) {
        const l = homes[(j + c.day) % homes.length],
          p = l.plate;
        if (!l.open) continue;
        const market = !!l.from[3];
        const first = quay ? (c.edict.menu === 2 ? (c.day + j + pass) % 2 : c.edict.menu) : 0;
        let pending = Math.min(2, units - 2 * p.food);
        if (book.half && (market || L.counter(stores, l))) {
          const i = book.half === 1 ? 1 : 6;
          eat(l, i, 1);
          book.half = 0;
          pending--;
          if (market) ship(p, i, 1);
          else p.pickup++;
        }
        if (!pending) continue;
        // One opened loaf can serve two neighbours. Only a new crate
        // consumes a place on the granary dispatch list.
        const a = first ? 6 : 1,
          b = first ? 1 : 6;
        let kind = market ? (free(a) > 0 ? a : free(b) > 0 ? b : -1) : -1;
        if (kind > 0) {
          remove(kind, 1);
          ship(p, kind, pending);
        } else {
          const preferred = quay ? first : undefined;
          if (!stores.length || !L.assist(c, stores, l, preferred)) continue;
          kind = l.meal;
          p.aid++;
          book.aid++;
        }
        night.used++;
        eat(l, kind, pending);
        if (pending === 1) book.half = kind === 1 ? 1 : 2;
      }
    }
    for (const l of homes) {
      const p = l.plate;
      l.meal = p.food ? (p.bread >= p.fish ? 1 : 6) : -1;
      if (!l.from[2]) book.dry++;
      if (short(l)) {
        book.hungry++;
        if (!p.food && !l.from[3]) book.cut++;
      }
      // Do not animate a second, empty market cart for a relief call.
      if (l.from[3] && !p.market && (p.aid || p.pickup)) {
        l.from[3].targets = l.from[3].targets.filter((at) => at !== l.at);
        l.from[3] = null;
        work.walks = work.walks.filter((leg) => leg.k !== 3 || leg.to !== l.at);
      }
    }
    return book;
  }
  function label(l) {
    const p = l.plate;
    if (!p?.food) return "未分配";
    const source = p.aid ? (p.market ? "街市与常平仓" : "常平仓") : p.pickup ? "分餐台" : "街市";
    const meals = [p.bread ? "面包 " + p.bread : "", p.fish ? "鱼 " + p.fish : ""]
      .filter(Boolean)
      .join("　");
    return source + " · " + meals;
  }
  return { rate, plate, short, valid, history, deliver, label };
})();
if (typeof module !== "undefined") module.exports = FrostSupper;
