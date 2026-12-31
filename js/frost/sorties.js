"use strict";
// A finite series belongs to this live world. Never serialize it, credit a
// reward from this layer, or simulate a fight while the PC is away.
const FrostSorties = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const A = typeof module !== "undefined" ? require("./auto-battle") : FrostAutoBattle;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const G = typeof module !== "undefined" ? require("./glean") : FrostGlean;
  const runs = new WeakMap();
  const delay = 6;
  const defaults = () => ({ count: 1, quality: 0, slot: -1, store: false });
  const valid = (p) =>
    !!p &&
    [1, 3, 5].includes(p.count) &&
    [0, 2, 3].includes(p.quality) &&
    (p.store === undefined || typeof p.store === "boolean") &&
    Number.isInteger(p.slot) &&
    p.slot >= -1 &&
    p.slot < F.slots.length;
  const copy = ({ count, quality, slot, store = false }) => ({ count, quality, slot, store });
  // A room can drop at most one item per enemy. Allow the next departure
  // only if the bag alone can take a perfect all-drop roll. No reliance on
  // automatic dismantling or low probabilities. Moving loot into a locker
  // requires a separate, explicit choice in this particular series.
  function reserve(g) {
    const room = g.zone < 3 ? [1, 2, 3].reduce((n, w) => n + F.lineup(g.zone, g.rank, w).length, 0) : 1;
    return { room, free: K.carry - g.s.bag.length, locker: K.capacity - g.s.kits.chest.length };
  }
  // This quote is a read-only town projection. In particular, do not call
  // enter() for a preview. It would consume a ration and roll the first wave.
  function offer(g, zone, rank) {
    if (!g.town || !Number.isInteger(zone) || zone < 0 || zone >= 3 || !g.accessible(zone, rank))
      return null;
    const attributes = g.attributes;
    return {
      s: g.s,
      hero: g.h,
      zone,
      rank,
      kindling: g.s.kindling.follow,
      ration: g.s.civic.packed,
      attributes,
      h: { pots: attributes.pots },
      bag: g.s.bag.slice(),
      chest: g.s.kits.chest.slice(),
      equip: g.s.equip.slice(),
    };
  }
  const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((p, i) => p === b[i]);
  function validOffer(g, o) {
    return (
      !!o &&
      g.town &&
      o.s === g.s &&
      o.hero === g.h &&
      Number.isInteger(o.zone) &&
      o.zone >= 0 &&
      o.zone < 3 &&
      g.accessible(o.zone, o.rank) &&
      g.s.kindling.follow === o.kindling &&
      o.ration === g.s.civic.packed &&
      same(o.bag, g.s.bag) &&
      same(o.chest, g.s.kits.chest) &&
      same(o.equip, g.s.equip)
    );
  }
  function launch(g, o, options, plan, acceptOverflow = false) {
    if (!valid(plan) || !validOffer(g, o)) return false;
    const { room, free } = reserve(o);
    if (room > free && acceptOverflow !== true) return false;
    // Use exactly the normal departure. Nothing can be earned until the
    // first visible arena starts stepping its own live character.
    if (!g.enter(o.zone, o.rank, -1, o.kindling)) return false;
    return A.start(g, options) && configure(g, plan);
  }
  // A separate, one-use permission for the town departure. It never
  // grants access to other items in the bag during the following series.
  function packing(o) {
    const { room, free, locker } = reserve(o);
    const need = room - free;
    if (need <= 0 || need > locker) return null;
    const indices = o.bag
      .map((_, i) => i)
      .filter((i) => {
        const p = o.bag[i];
        return !p.locked && !p.kit && !p.soul && !p.imprint?.hallmark;
      })
      .sort((a, b) => {
        const x = o.bag[a],
          y = o.bag[b];
        return x.tier - y.tier || x.plus - y.plus || F.power(x) - F.power(y) || a - b;
      })
      .slice(0, need);
    if (indices.length < need) return null;
    // The same object can acquire a lock, a socket or a different tuning
    // while the list is open. Refuse changes even at the same position.
    const stamp = JSON.stringify(indices.map((i) => o.bag[i]));
    return { offer: o, indices, stamp };
  }
  function launchPacked(g, o, options, plan, ticket) {
    if (!valid(plan) || !validOffer(g, o) || ticket?.offer !== o) return false;
    const fresh = packing(o);
    if (!fresh || fresh.stamp !== ticket.stamp || !same(ticket.indices, fresh.indices)) return false;
    if (!K.transfer(g, false, fresh.indices)) return false;
    const next = offer(g, o.zone, o.rank);
    if (launch(g, next, options, plan)) return true;
    if (g.town && g.s === o.s) {
      g.s.bag.splice(0, g.s.bag.length, ...o.bag);
      g.s.kits.chest.splice(0, g.s.kits.chest.length, ...o.chest);
    }
    return false;
  }
  function current(g) {
    const b = runs.get(g);
    if (!b) return null;
    if (
      b.save !== g.s ||
      g.trace !== b.trace ||
      g.h !== b.hero ||
      g.zone !== b.zone ||
      g.rank !== b.rank ||
      !!g.kindling !== b.seek ||
      g.town
    ) {
      runs.delete(g);
      return null;
    }
    return b;
  }
  function configure(g, plan) {
    if (!valid(plan)) return false;
    const auto = A.current(g);
    if (!auto) return false;
    const b = current(g);
    if (b) {
      if (b.phase !== "fight" || auto !== b.pilot || (plan.count > 1 && plan.count <= b.rows.length))
        return false;
      // "This fight only" cancels both the stop target and locker
      // permission, even after the first room of an existing series.
      b.plan = plan.count === 1 ? defaults() : copy(plan);
      b.options = A.settings(auto.options);
      if (plan.count === 1 && !b.rows.length) runs.delete(g);
      return true;
    }
    if (plan.count === 1) return true;
    runs.set(g, {
      save: g.s,
      hero: g.h,
      trace: g.trace,
      zone: g.zone,
      rank: g.rank,
      seek: !!g.kindling,
      pilot: auto,
      options: A.settings(auto.options),
      plan: copy(plan),
      rows: [],
      finds: [],
      upcoming: [],
      stored: 0,
      phase: "fight",
      reason: "",
      left: 0,
      match: null,
    });
    return true;
  }
  function close(g) {
    return runs.delete(g);
  }
  function stop(b, why) {
    b.phase = "stop";
    b.upcoming = [];
    b.reason = why;
    b.left = 0;
  }
  function halt(g) {
    const b = current(g);
    if (b?.phase !== "wait") return false;
    stop(b, "manual");
    return true;
  }
  // Keep the exact equipment objects in acquisition order. An older
  // copy with the same roll cannot become eligible by changing indices.
  function delivery(g, b) {
    const { free, room, locker } = reserve(g),
      n = room - free;
    if (n <= 0) return [];
    if (!b.plan.store || n > locker) return null;
    const items = [];
    for (const p of b.finds) {
      if (!p.locked && !p.kit && g.s.bag.includes(p) && !items.includes(p)) items.push(p);
      if (items.length === n) return items;
    }
    return null;
  }
  function block(g, b) {
    if (!g.accessible(b.zone, b.rank) || g.s.civic.packed !== -1) return "route";
    const move = delivery(g, b);
    if (!move) return "room";
    if (b.phase === "fight") b.upcoming = move;
    else if (move.length !== b.upcoming.length || move.some((p, i) => b.upcoming[i] !== p)) return "route";
    return "";
  }
  const held = (s, item) => s.bag.includes(item) || s.equip.includes(item) || s.kits.chest.includes(item);
  // Called by the normal end event *after* the journal and the save have
  // settled. Only consider actual kept equipment from this one encounter.
  function finish(g, saved) {
    const b = current(g);
    if (!g.result || b?.phase !== "fight") return false;
    const win = g.result === "victory",
      rec = g.s.fights[0];
    const kept = g.trophies.filter((p) => held(g.s, p));
    b.finds.push(...kept);
    const q = b.plan;
    const targets = kept.filter(
      (p) => q.quality && p.tier >= q.quality && (q.slot < 0 || p.slot === q.slot)
    );
    targets.sort((x, y) => y.tier - x.tier || F.power(y) - F.power(x));
    b.match = targets[0] || null;
    b.rows.push({
      win,
      ms: rec?.ms || 0,
      kills: g.summary.kills,
      gold: g.summary.gold,
      core: g.summary.core,
      gear: kept.length,
      legends: kept.filter((item) => item.tier === 3).length,
    });
    const why =
      saved !== true
        ? "save"
        : !win
          ? "defeat"
          : b.match
            ? "goal"
            : g.recycled
              ? "recycle"
              : G.get(g)
                ? "pinned"
                : b.rows.length >= q.count
                  ? "quota"
                  : block(g, b);
    if (why) stop(b, why);
    else {
      b.phase = "wait";
      b.left = delay;
    }
    return true;
  }
  // Countdown is fed only by rendered, visible result frames. No setTimeout,
  // offline catch-up or queue survives a level transition or a stale callback.
  function tick(g, dt) {
    const b = current(g);
    if (b?.phase !== "wait" || !(dt > 0 && Number.isFinite(dt))) return false;
    b.left = Math.max(0, b.left - Math.min(0.2, dt));
    return b.left < 1e-7;
  }
  function depart(g, save) {
    const b = current(g);
    if (b?.phase !== "wait" || g.result !== "victory" || b.rows.length >= b.plan.count) return false;
    b.phase = "leaving";
    // A failed disk write keeps this result available. A conflict can
    // change the world; never spend a ration or open a different map.
    const why = block(g, b);
    if (why || save() !== true) {
      stop(b, why || "save");
      return false;
    }
    if (current(g) !== b || g.result !== "victory" || block(g, b)) {
      stop(b, "route");
      return false;
    }
    const { zone, rank, seek } = b;
    runs.delete(g);
    const indices = b.upcoming.map((p) => g.s.bag.indexOf(p));
    g.home();
    // Use the ordinary whole-batch transaction during the real town
    // transition. No writes occur on inspection, stop, defeat or reload.
    if (indices.length && !K.transfer(g, false, indices)) return false;
    b.stored += indices.length;
    b.upcoming = [];
    if (!g.enter(zone, rank, -1, seek) || !A.start(g, b.options)) return false;
    Object.assign(b, { phase: "fight", left: 0, hero: g.h, trace: g.trace, pilot: A.current(g) });
    runs.set(g, b);
    return true;
  }
  function totals(b) {
    const sum = { wins: 0, kills: 0, gold: 0, core: 0, gear: 0, legends: 0, ms: 0 };
    for (const row of b.rows) {
      sum.wins += Number(row.win);
      for (const k of ["kills", "gold", "core", "gear", "legends", "ms"]) sum[k] += row[k];
    }
    return sum;
  }
  return {
    defaults,
    valid,
    copy,
    delay,
    reserve,
    offer,
    validOffer,
    launch,
    packing,
    launchPacked,
    current,
    configure,
    close,
    halt,
    finish,
    tick,
    depart,
    totals,
  };
})();
if (typeof module !== "undefined") module.exports = FrostSorties;
