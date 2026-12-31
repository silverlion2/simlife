"use strict";
// A doorstep visit reads the next actual shift, including the signed itinerary.
// Keep the forecast's tile objects separate from the deed the player owns now.
const FrostHearthLedger = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;

  function expansion(s, t) {
    const D = B.deeds,
      spec = B.types[t.k];
    if (t.l >= spec.top) return null;
    const level = t.l + 1;
    const cost = spec.cost.map((n) => n * level);
    const short = cost.map((n, i) => Math.max(0, n - s.stock[i]));
    const reason = D.needs(t, level, s.buildings[0].level) || (short.some(Boolean) ? "扩建物资不足" : "");
    return {
      level,
      roof: D.homes[level - 1],
      standing: D.standing[level - 1],
      hall: D.hallFor(t, level),
      cost,
      short,
      ready: !reason,
      reason,
    };
  }

  // Emergency bread is eaten at the counter. In particular, the assigned
  // market can have an empty cart even though this family gets a full meal.
  function meal(home) {
    const p = home.plate;
    if (!p.relief) return B.supper.label(home);
    const food = ["面包 " + p.bread, p.fish && "鱼 " + p.fish].filter(Boolean).join("　");
    return food + " · 救济 " + p.relief + " 份";
  }

  const visit = (provider, home) => provider.visits.find((v) => v.at === home.at);
  function services(work, home) {
    const rows = [];
    for (const source of work.stages) {
      const { at, t, granary } = source;
      // Two courses may come from different stores. The last source on
      // home.from[20] alone would hide the first one.
      if (granary) {
        if (!granary.runs.some((run) => run.way === "home" && run.to === home.at)) continue;
      } else if (home.from[t.k] !== source) continue;
      const capacity = granary ? B.larder.pace(t) : B.capacity(t);
      const used = granary ? capacity - granary.left : source.targets.length;
      rows.push({ k: t.k, at, address: B.address(at), used, capacity, cost: visit(source, home).cost / 2 });
    }
    // Keep stores together with the market in the door's service list.
    const order = (k) => B.services.indexOf(k === 20 ? 3 : k);
    return rows.sort((a, b) => order(a.k) - order(b.k) || a.k - b.k || a.at - b.at);
  }

  // A closed or fully booked building is a useful destination only if
  // the actual street network puts this particular house within its route.
  function serviceGap(work, home, k, kind, detail) {
    const gap = { kind, detail, at: home.at };
    if (!home.open && k !== 7) return gap;
    let best = Infinity;
    for (const source of work.stages) {
      if (source.t.k !== k) continue;
      const leg = visit(source, home);
      if (!leg || leg.cost >= best) continue;
      if (source.open && source.targets.length < B.capacity(source.t)) continue;
      const cause = source.open ? "已满额" : source.need[0];
      if (!cause) continue;
      best = leg.cost;
      gap.at = source.at;
      gap.detail = B.types[k].name + cause;
    }
    return gap;
  }

  function issues(work, home, t, served) {
    const list = [];
    const add = (kind, detail, at = home.at) => list.push({ kind, detail, at });
    const gap = (k, kind, detail) => list.push(serviceGap(work, home, k, kind, detail));
    const fire = B.danger(home.t);
    if (!home.linked) add("road", "街道未通桥头");
    if (B.danger(t)) add("fire", fire ? "火情未熄，明日仍停用" : "火情停用，夜后恢复");
    else if (fire) add("fire", "今夜起火，明日停用");
    if (!home.from[2]) gap(2, "water", "今晚未送水");
    if (B.supper.short(home)) {
      const p = home.plate;
      const source = home.from[3] || home.from[20];
      if (p.food) add("food", "还差 " + (p.need - p.food) + " 份口粮", source?.at);
      else if (source)
        add("food", home.need.includes("口粮已预留") ? "口粮已预留" : "缺面包或鱼", source.at);
      else gap(3, "food", "今晚未配送");
    }
    if (!home.warded && (fire || t.risk >= 78 || home.need.includes("需要巡防")))
      gap(7, "watch", "今晚未巡防");
    // The city only assesses amenities and luxury goods after water and
    // a complete meal. Preserve its exact shortage and reservation notices.
    if (!served) return list;
    for (const need of home.need) {
      if (need === "需要浴场") gap(8, "other", need);
      else if (need === "需要授课") gap(9, "other", need);
      else if (need === "窑炉噪声") {
        const at = home.surroundings.find((i) => {
          const l = work.by.get(i);
          return l.open && l.t.k !== 10 && l.t.k !== 21;
        });
        add("other", need, at);
      } else if (need !== "需要巡防") add("other", need);
    }
    return list;
  }

  function read(s, route, at) {
    const c = s?.civic,
      b = c?.south;
    if (!c?.open || !B.land(at) || !Array.isArray(b?.tiles)) return null;
    const t = b.tiles.find((p) => p?.at === at && p.k === 1);
    const hall = s.buildings?.[0]?.level;
    if (!t || !hall || !B.valid(b, hall, true)) return null;
    const { result, next } = C.outlook(s, route);
    const work = result?.ledger?.south;
    const home = work?.by.get(at);
    if (!home) return null;
    const fed = !B.supper.short(home),
      water = !!home.from[2];
    const served = home.open && fed && water;
    return {
      at,
      address: B.address(at),
      now: {
        h: t.h,
        pop: B.population(t),
        level: t.l,
        roof: B.deeds.roof(t),
        permit: t.permit || 0,
        risk: t.risk,
      },
      night: {
        day: next.civic.day,
        turns: C.pace - c.tick,
        h: home.t.h,
        pop: B.population(home.t),
        risk: home.t.risk,
        levy: home.levy,
        open: home.open,
        linked: home.linked,
        fed,
        water,
        watch: home.warded,
        served,
        plate: { relief: 0, ...home.plate },
        meal: meal(home),
        score: home.score,
        needs: home.need.slice(),
      },
      services: services(work, home),
      issues: issues(work, home, t, served),
      upgrade: expansion(s, t),
    };
  }
  return { read };
})();
if (typeof module !== "undefined") module.exports = FrostHearthLedger;
