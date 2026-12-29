"use strict";
// A paid bounty redirects one natural boss roll. No unclaimed item, currency
// balance or random seed is ever persisted alongside the contract.
const FrostHallmark = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const E = typeof module !== "undefined" ? require("./engram") : FrostEngram;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const Y = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const { credit } = typeof module !== "undefined" ? require("./company") : FrostCompany;
  // The mark survives dyeing, polishing, refitting and a loadout swap.
  const marks = [
    { name: "鹿角誓约", dye: 5, polish: 2, rim: 0xffd18b, stone: 0x8effbe, detail: "黄铜鹿角绞住一枚绿髓石" },
    {
      name: "烬心之牙",
      dye: 2,
      polish: 3,
      rim: 0xffb05a,
      stone: 0xff572a,
      detail: "赤铜熔齿咬合成炽热的炉口",
    },
    { name: "无冕冰华", dye: 1, polish: 1, rim: 0xd0ebff, stone: 0x74e8ff, detail: "六棱银刃托起寒冰晶簇" },
    {
      name: "沉潮龙鳍",
      dye: 6,
      polish: 4,
      rim: 0xecbbff,
      stone: 0x50ffdc,
      detail: "双翼鳍骨上嵌着发光的海珠",
    },
    { name: "日蚀轮钟", dye: 3, polish: 1, rim: 0xffda79, stone: 0xff9f34, detail: "十二道金刻围绕黑色日轮" },
  ];
  const index = (n, list) => Number.isInteger(n) && n >= 0 && n < list.length;
  const options = (slot) => A.table.filter((q) => q.allowed.includes(slot));
  const fee = (zone) => 4 + zone * 3;
  const same = (x, y) => !!x && !!y && x.zone === y.zone && x.slot === y.slot && x.mod === y.mod;
  const legal = (zone, slot, mod) =>
    index(zone, marks) && index(slot, A.slots) && index(mod, A.table) && A.table[mod].allowed.includes(slot);
  const clears = (s, zone) => (zone === 4 ? s.saga?.wins : zone === 3 ? s.tide?.kills : s.wins?.[zone]);
  const limit = (zone) => (zone === 4 ? 999999999 : 1e9);
  const room = (g, zone) => g.clears(zone) <= limit(zone) - 2;
  function valid(s) {
    if (!s?.arsenal || !Array.isArray(s.equip) || !Array.isArray(s.bag) || !Array.isArray(s.kits?.chest))
      return false;
    const order = s.arsenal.hunt;
    if (
      order !== undefined &&
      (!order ||
        Array.isArray(order) ||
        !legal(order.zone, order.slot, order.mod) ||
        (order.wins !== 0 && order.wins !== 1) ||
        !(clears(s, order.zone) > order.wins))
    )
      return false;
    // The issuing clear is unique to one piece per region even if every
    // other stat happens to be identical. Moving or refitting keeps it.
    /** @type {number[][]} */
    const used = marks.map(() => []);
    for (const item of [...s.equip, ...s.bag, ...s.kits.chest]) {
      const m = item?.imprint;
      if (m?.hallmark === undefined) continue;
      const zone = m.hallmark - 1;
      if (
        !index(zone, marks) ||
        !A.validItem(item) ||
        !Number.isInteger(m.huntWin) ||
        m.huntWin < 3 ||
        m.huntWin > clears(s, zone) - (zone === order?.zone ? order.wins : 0) ||
        item.name !== marks[zone].name + "·" + A.names[item.slot][m.skin]
      )
        return false;
      if (used[zone].some((n) => Math.abs(n - m.huntWin) < 2)) return false;
      used[zone].push(m.huntWin);
    }
    return true;
  }
  // Require an explicit reference to the previous contract when replacing
  // one. Repeating an old confirmation cannot spend a second set of runes.
  function sign(g, proposal, prior = undefined) {
    if (!g.town || !proposal || prior !== g.s.arsenal.hunt || same(prior, proposal)) return false;
    const { zone, slot, mod } = proposal;
    if (
      !legal(zone, slot, mod) ||
      !g.clears(zone) ||
      !room(g, zone) ||
      !g.accessible(zone) ||
      g.s.stock[2] < fee(zone)
    )
      return false;
    g.s.stock[2] -= fee(zone);
    g.s.arsenal.hunt = { zone, slot, mod, wins: 0 };
    return true;
  }
  // Shared with the return route on the loot screen. Several encounters
  // borrow a standard zone, wave and climate without defeating its boss.
  // Lighting the lamps during a regular run still counts as a normal clear.
  const standard = (g) =>
    !g.town &&
    index(g.zone, marks) &&
    !g.practice &&
    !g.leg &&
    !g.trail &&
    !g.siege &&
    !g.wreck &&
    !g.delve &&
    !g.caravan &&
    !g.vigil &&
    !g.boarding &&
    !g.raid &&
    !g.abbey &&
    !g.prism &&
    // A cape encounter borrows the court arena without advancing its
    // victory counter. Its reward must not require a court receipt.
    !g.gale &&
    !g.finale;
  function active(g) {
    const q = g.s.arsenal.hunt;
    if (!q || q.zone !== g.zone || g.result || !standard(g) || !g.clears(q.zone)) return null;
    // Old saves can already have a contract at the clear counter's cap.
    // Retry paid rewards after pack overflow, without issuing two crests
    // under the same capped serial or making the next save unloadable.
    if (
      !room(g, q.zone) &&
      [...g.s.equip, ...g.s.bag, ...g.s.kits.chest].some(
        (p) => p?.imprint?.hallmark === q.zone + 1 && p.imprint.huntWin > limit(q.zone) - 2,
      )
    )
      return null;
    return q;
  }
  function target(g) {
    return g.wave === 3 && !g.hunt ? active(g) : null;
  }
  // When the locker also fills, a normal wave must not consume the last
  // place that existed for the second-step prize on departure.
  function reserve(g, next) {
    // The selected night piece rolls only when the final room is
    // secure. Reserve space for it throughout the crossing.
    if (g.trail?.night && !g.trail.night.granted) return true;
    return !next.imprint?.hallmark && active(g)?.wins === 1;
  }
  function sample(piece, zone) {
    const m = marks[zone];
    const imprint = A.profile(piece);
    delete imprint.huntWin;
    imprint.mods = imprint.mods.map((q) => ({ ...q }));
    imprint.stones = imprint.stones.slice();
    return {
      ...piece,
      name: m.name + "·" + A.names[piece.slot][piece.imprint?.skin || 0],
      imprint: { ...imprint, dye: m.dye, polish: m.polish, hallmark: zone + 1 },
    };
  }
  function mark(g, order, gear) {
    const step = order.wins + 1;
    const clear = Math.min(limit(order.zone), g.clears(order.zone) + 1);
    if (step === 2) {
      // Substitute an ID, never a higher roll or an extra affix. An item
      // that already rolled the requested ID retains its entire affix list.
      const q = gear.imprint.mods;
      if (!q.some((m) => m.id === order.mod)) q[0].id = order.mod;
      Object.assign(gear, sample(gear, order.zone), { locked: true });
      gear.imprint.huntWin = clear;
    }
    return { order, gear, step, clear, settled: false };
  }
  // World.finish advances this region's clear count before collecting
  // sealed items. A deferred pickup from a lost or abandoned wave has
  // neither the current commission nor its earned clear.
  const resolving = (g, run) =>
    !!run &&
    !run.settled &&
    !g.result &&
    run.order === g.s.arsenal.hunt &&
    run.order.zone === g.zone &&
    run.clear === g.clears(g.zone) &&
    standard(g);
  // The marked piece stays on the ground until the victory transaction.
  // Abandoning, dying, saving mid-fight or running an expedition cannot
  // collect a reward while also keeping the commission ready to repeat.
  function settle(g) {
    const run = g.hunt;
    if (!resolving(g, run)) return;
    run.settled = true;
    if (run.step === 1) run.order.wins = 1;
    else if (g.trophies.includes(run.gear)) delete g.s.arsenal.hunt;
    // A completely stuffed pack and locker leave the paid second step intact.
  }
  // Auto-salvaged drops never reach the historical trophy list. Remember
  // resolved objects as well, so two callbacks for one pickup (including
  // checkpoint settlement) cannot credit the same item twice.
  const claimed = new WeakMap();
  function claim(g, gear) {
    if (!gear || typeof gear !== "object") return false;
    if (
      gear.imprint?.hallmark !== undefined &&
      (g.hunt?.gear !== gear || g.hunt.step !== 2 || !resolving(g, g.hunt))
    )
      return false;
    let seen = claimed.get(g);
    if (
      seen?.has(gear) ||
      g.s.bag.includes(gear) ||
      g.s.kits.chest.includes(gear) ||
      g.s.equip.includes(gear)
    )
      return false;
    if (!seen) claimed.set(g, (seen = new WeakSet()));
    seen.add(gear);
    return true;
  }
  // Still recycle ordinary items first. The rescue prize and a paid
  // commission can reserve the final space. Seals, blueprints and records
  // have no physical item to reserve. All their rare drops use the locker.
  function wantsLocker(g, next, weakest) {
    const finalSpace = g.s.kits.chest.length === K.capacity - 1;
    const rescue = g.wreck && !g.wreck.destination && g.wreck.prize !== next;
    return !(
      g.practice ||
      g.s.kits.chest.length >= K.capacity ||
      (finalSpace && (rescue || reserve(g, next))) ||
      next.tier < 2 ||
      !next.imprint?.mods.length ||
      (weakest && weakest.tier < 2 && next !== g.trail?.night?.prize && next !== g.abbey?.prize)
    );
  }
  // A quote is for ONE physical item, evaluated against the pack as it
  // stands now. Crossing another drop en route can change the next quote.
  function delivery(g, next) {
    const s = g.s;
    const voyage = g.wreck?.prize === next || g.raid?.prize === next;
    const locker = s.kits.chest.length < K.capacity;
    if (voyage && s.bag.length >= K.carry && locker)
      return { path:"rescue", index:-1, hold:false };
    const hold = !locker && s.bag.length < K.carry &&
      !!((g.wreck && !g.wreck.destination && !voyage) || reserve(g, next));
    if (s.bag.length < K.carry - Number(hold))
      return { path:"bag", index:-1, hold:false };
    // Same-slot replacement needs clear dominance. Locked pieces, prizes
    // and upgraded items are subject to the live outrank rules.
    let index = -1;
    s.bag.forEach((piece, i) => {
      if (g.raid?.prize === piece || g.wreck?.prize === piece || !A.outranks(next, piece)) return;
      const old = s.bag[index];
      if (!old || old.tier > piece.tier || (old.tier === piece.tier && old.base > piece.base)) index = i;
    });
    const path = wantsLocker(g, next, s.bag[index]) ? "locker" : index < 0 ? "recycle" : "replace";
    return { path, index, hold };
  }
  function stow(g, next, weakest) {
    if (!wantsLocker(g, next, weakest)) return false;
    g.s.kits.chest.push(next);
    g.trophies.push(next);
    g.summary.gear++;
    g.emit("loot", next);
    g.say("背包已满，" + next.name + " 已送入私库");
    return true;
  }
  // Bound the precise range of the natural roll for the given rank. Use
  // the same level and tier functions as Arsenal so preview cannot drift.
  function range(zone, rank, mod) {
    const low = A.modRank(A.itemLevel(zone, rank, 0, 0), 0),
      high = A.modRank(A.itemLevel(zone, rank, 0, 3), 1);
    return {
      low,
      high,
      min: A.quality({ id: mod, rank: low }, 0),
      max: A.quality({ id: mod, rank: high }, 100),
    };
  }
  function focus(g) {
    if (g.zone >= 0) return g.zone;
    if (g.s.arsenal.hunt) return g.s.arsenal.hunt.zone;
    for (let i = marks.length - 1; i > 0; i--) if (g.accessible(i)) return i;
    return 0;
  }
  // Use the actual port and final enemy, never the temporarily exposed
  // or already wounded enemy instance. Arrows react to material as well
  // as resistance. The reference in town is the first port / last night.
  function opponent(g, zone) {
    const e = {
      kind: 2,
      hp: 1,
      max: 1,
      ...(g.raid && zone===g.zone ? {plunder:2}:{}),
      ...(zone === 2 && g.boarding ? { boarder: 0 } : {}),
      ...(zone === 5 ? { carapace: true } : {}),
      ...(zone === 6 ? { deep: 4, armor: g.wreck?.port ?? 0 } : {}),
      ...(zone === 8 ? { marionette: (g.vigil?.chapter ?? 2) === 2 } : {}),
    };
    return { ...e, material: I.armour({ zone }, e) };
  }
  function measure(g, zone, rank) {
    // Both the lantern bearer's echoes and the captain's hook use
    // physical contact. The deck guns still fire separate ice missiles.
    const school = I.typeFor((g.raid && zone===g.zone) || (zone === 2 && (g.prism || g.boarding)) ? "claw" : "spell", zone),
      target = opponent(g, zone),
      stance = D.preview(g.s);
    const metrics = (a) => ({
      dps: A.estimate(a, stance, zone, 2, target).dps,
      life: Math.round(a.hp / (1 - A.mitigation(a, zone, rank, school))),
    });
    return { school, metrics };
  }
  function forecast(g, next, zone = focus(g), rank = g.town ? 1 : g.rank) {
    const { school, metrics } = measure(g, zone, rank);
    return { zone, school, rank, before: metrics(g.attributes), after: metrics(next) };
  }
  // Rank complete candidate builds. A set activation or the loss of an
  // inscription changes these results. Ties preserve the bag's order.
  function ranked(g, items, ids, key) {
    const { metrics } = measure(g, focus(g), g.town ? 1 : g.rank);
    const scores = ids.map((i) => {
      const trial = g.s.equip.slice();
      trial[items[i].slot] = items[i];
      return { i, value: metrics(g.assess(trial))[key] };
    });
    return scores.sort((a, b) => b.value - a.value).map((q) => q.i);
  }
  // Capture physical references, never filtered list positions. The backdrop
  // may be redrawn between preview and confirmation, but newly acquired,
  // protected or modified equipment must never enter the confirmed batch.
  const loose = (item) => !A.saved(item) && item.tier <= 2;
  function batch(g, ids) {
    if (!Array.isArray(ids)) return null;
    const all = g.s.bag.slice(),
      shown = ids.map((i) => all[i]);
    if (
      !ids.every(Number.isInteger) ||
      !shown.every(Boolean) ||
      new Set(shown).size !== ids.length ||
      new Set(all).size !== all.length
    )
      return null;
    return {
      all,
      shown,
      filtered: false,
      rare: false,
      keep: new Set(),
      source: all.map((item) => JSON.stringify(item)),
    };
  }
  // Protect the best upgrade to each print in this scope. Returning from
  // a hunt or running out of lamp marrow does not invalidate a future
  // rubbing. The workshop still checks town, price and item on extraction.
  function printPlan(s, rows, held = new Set()) {
    const available = new Set();
    const best = new Map();
    for (const piece of rows) {
      if (piece.locked || piece.kit) continue;
      for (const mod of piece.imprint?.mods || []) {
        if (!E.better(mod, s.delve.prints[mod.id])) continue;
        available.add(mod);
        const prior = best.get(mod.id);
        if (!prior || E.better(mod, prior.mod)) best.set(mod.id, { mod, pieces: [piece] });
        else if (!E.better(prior.mod, mod)) prior.pieces.push(piece);
      }
    }
    // A rubbing consumes its host. If a helmet carries A and B and another
    // carries an identical A, pair the helmet with B and the other with A.
    // Match already retained gear first, then only add necessary spares.
    const choice = new Map();
    function match(group, seen, heldOnly) {
      for (const piece of group.pieces) {
        if (seen.has(piece) || (heldOnly && !held.has(piece))) continue;
        seen.add(piece);
        const other = choice.get(piece);
        if (other !== undefined && !match(best.get(other), seen, heldOnly)) continue;
        choice.set(piece, group.mod.id);
        return true;
      }
      return false;
    }
    const groups = [...best.values()].sort((a, b) => a.pieces.length - b.pieces.length);
    const missing = groups.filter((group) => !match(group, new Set(), true));
    for (const group of missing) match(group, new Set(), false);
    return { available, choice, add: [...choice.keys()].filter((piece) => !held.has(piece)) };
  }
  // Quantity previews use the same capacity rule as World.gain. Group
  // repeated stones and shared soul ores before applying the remaining room.
  function recovery(s, targets, gross) {
    const ore = Y.ores.map(() => 0);
    const stones = A.stones.map(() => 0);
    const lost = [];
    for (const item of targets) {
      if (item.soul) ore[Y.bySlot[item.slot].school] += Y.value(item);
      for (const id of item.imprint?.stones || []) stones[id]++;
    }
    const fit = (key, held, amounts) =>
      amounts.map((amount, i) => {
        const n = credit(held[i], amount);
        if (n < amount) lost.push({ key, i, amount: amount - n });
        return n;
      });
    return {
      income: fit("stock", s.stock, gross),
      ore: fit("ore", s.heritage.ore, ore),
      stones: fit("stones", s.arsenal.stones, stones),
      lost,
      capped: !!lost.length,
    };
  }
  function quote(g, b) {
    const income = g.s.stock.map(() => 0);
    const stale =
      !Array.isArray(b?.all) ||
      !Array.isArray(b?.shown) ||
      !Array.isArray(b?.source) ||
      !(b.keep instanceof Set) ||
      b.all.length !== g.s.bag.length ||
      b.shown.some((item) => !b.all.includes(item)) ||
      new Set(b.shown).size !== b.shown.length ||
      b.all.some((p, i) => p !== g.s.bag[i] || JSON.stringify(p) !== b.source[i]);
    if (stale) return { targets: [], rows: [], ...recovery(g.s, [], income), rares: 0, stale: true };
    const pool = (b.filtered ? b.shown : b.all).filter(loose);
    const rares = pool.filter((p) => p.tier === 2).length;
    const rows = pool.filter((p) => p.tier <= 1 || b.rare);
    const targets = rows.filter((p) => !b.keep.has(p));
    for (const item of targets) {
      const q = g.salvageQuote(b.all.indexOf(item));
      q.income.forEach((n, i) => (income[i] += n));
    }
    return { targets, rows, ...recovery(g.s, targets, income), rares, stale: false };
  }
  function dismantle(g, b) {
    const { targets } = quote(g, b);
    if (!targets.length) return false;
    const ordered = targets.map((p) => b.all.indexOf(p)).sort((a, b) => b - a);
    if (
      new Set(ordered).size !== ordered.length ||
      ordered.some((i) => i < 0 || g.salvageQuote(i).targets[0] !== b.all[i])
    )
      return false;
    for (const i of ordered) g.salvage(i);
    return true;
  }
  return {
    marks,
    room,
    options,
    fee,
    same,
    valid,
    sign,
    standard,
    target,
    reserve,
    sample,
    mark,
    settle,
    claim,
    stow,
    delivery,
    range,
    focus,
    opponent,
    forecast,
    ranked,
    loose,
    batch,
    printPlan,
    recovery,
    quote,
    dismantle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostHallmark;
