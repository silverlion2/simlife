"use strict";
// An automatic fitting uses physical inventory positions, never generated
// loot. The search can use a detached World. A trip back to the tailor must
// still match the original inventory and the exact hero that opened the hall.
const FrostOutfitter = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal,
    F = typeof module !== "undefined" ? require("./model") : Frost,
    D = typeof module !== "undefined" ? require("./fencing") : FrostFencing,
    T = typeof module !== "undefined" ? require("./fittings") : FrostFittings;
  const finalists = 12,
    breadth = 24;
  const papers = new WeakMap();
  const seals = new WeakMap();
  const worn = A.slots.map((_, slot) => slot);
  const source = (g) => T.design(g, { family: 1, target: 2 }, worn);
  function open(g) {
    if (!T.active(g) || (!g.s.bag.length && !g.s.kits.chest.length)) return null;
    const proof = source(g);
    if (!proof) return null;
    const mirror = new F.World(structuredClone(g.s));
    const catalogue = source(mirror);
    if (!catalogue) return null;
    const book = Object.freeze({
      bag: g.s.bag.length,
      chest: g.s.kits.chest.length,
      protected: proof.all.filter((row) => row.item.locked).length,
    });
    papers.set(book, { proof, mirror, catalogue });
    return book;
  }
  // References to live items stay private to the original ticket. Two
  // equal-looking drops can have different owners in saved equipment sets.
  const loose = () => worn.map(() => -1);
  function identify(book, item) {
    return papers.get(book)?.proof.all.find((row) => row.item === item && row.from)?.id ?? -1;
  }
  function describe(book) {
    const c = papers.get(book)?.catalogue;
    if (!c) return null;
    return {
      room: c.room,
      groups: c.bySlot.map((items) =>
        items.map(({ slot, id, item, from, at, reserve }) => ({
          id,
          slot,
          from,
          at,
          reserve,
          locked: !!item.locked,
          name: F.gearName(item),
          tier: item.tier,
          main: A.statText(slot, F.power(item) + A.sharedBonus(item)),
          secondary: item.bonus && !A.sharedBonus(item) ? A.statText(item.attr, item.bonus) : "",
          kit: !!item.kit,
        }))
      ),
    };
  }
  function validate(book, pins, locker, protect, chosen) {
    const c = papers.get(book)?.catalogue;
    if (
      !c ||
      !Number.isInteger(pins) ||
      pins < 0 ||
      pins >= 1 << worn.length ||
      typeof locker !== "boolean" ||
      typeof protect !== "boolean" ||
      !Array.isArray(chosen) ||
      chosen.length !== worn.length
    )
      return { issue: "invalid", slot: -1 };
    let reserved = 0,
      specified = 0;
    for (const i of worn) {
      const id = chosen[i];
      if (id === -1) continue;
      const part = Number.isInteger(id) && id >= worn.length && c.all[id];
      if (!part || part.slot !== i || !part.from) return { issue: "invalid", slot: i };
      if (pins & (1 << i)) return { issue: "pin", slot: i };
      if (protect && c.worn[i].item.locked) return { issue: "worn", slot: i };
      if (protect && part.item.locked) return { issue: "locked", slot: i };
      if (!locker && part.from === 2) return { issue: "chest", slot: i };
      if (part.reserve && ++reserved > c.room) return { issue: "space", slot: i };
      specified++;
    }
    return { issue: "", slot: -1, reserved, specified };
  }
  // Exact inventory costs are evaluated against the same rows as manual
  // fitting. For example, replacing a bound shield from the chest can cost
  // the last free slot that was needed for a bound weapon.
  function* search(book, pins = 0, locker = true, protect = true, chosen = loose()) {
    const check = validate(book, pins, locker, protect, chosen);
    if (check.issue) return null;
    const paper = papers.get(book);
    const { catalogue: c, mirror: g } = paper;
    const start = chosen.map((id, i) => (id < 0 ? i : id));
    const lists = c.bySlot.map((items, i) => {
      if (start[i] !== i) return [c.all[start[i]]];
      const current = c.worn[i];
      if (pins & (1 << i) || (protect && current.item.locked)) return [current];
      return items.filter(
        (row) =>
          !row.from ||
          ((locker || row.from === 1) && (!protect || !row.item.locked) && (!row.reserve || c.room))
      );
    });
    const active = lists.filter((q) => q.length > 1);
    // Orders are independent of item price and rarity. Retain expertise in
    // distinct grips early, and in pairs of set pieces whose individual
    // parts would both lose to a solo item. These estimates only shortlist
    // contenders. Every number shown in the table comes from actual bouts.
    const rate = T.scenario(g.s, 0).metrics;
    const cache = new Map();
    function review(ids, room) {
      const key = ids.join(".");
      if (cache.has(key)) return cache.get(key);
      const picked = ids.map((i) => c.all[i]);
      const equip = picked.map((row) => row.item);
      const stat = g.assess(equip);
      const [dps, spells, guard] = rate(stat);
      const skin = A.profile(equip[0]).skin,
        art = D.forms[skin];
      const hit = stat.attack * stat.weapon.damage * art.power * (1 + stat.crit * (stat.critDamage - 1));
      const wall = 1 / ((1 - A.mitigation(stat, 0, 1, 0)) * (1 - stat.block * 0.6) * (1 - stat.evasion));
      const bulk = stat.hp * wall;
      const blend = Math.cbrt(Math.max(1, dps) * Math.max(1, spells) * bulk);
      const value = [
        dps,
        hit + dps * (4 - art.wind),
        spells,
        wall,
        blend,
        guard,
        bulk,
        stat.crit,
        stat.leech,
      ];
      const counted = A.sets.map((_, i) => (i ? Math.min(6, stat.counts[i] || 0) : 0));
      const move = picked.filter((row) => row.from);
      const trial = { ids, room, key, skin, move, counted, value };
      cache.set(key, trial);
      return trial;
    }
    // Start with just the requested pieces substituted. Charge space for
    // both hands before exploring other slots and never offer a row that
    // removes a requested item, including on the reverse shortlist pass.
    const seed = review(start, c.room - check.reserved);
    const tie = (a, b) =>
      b.value[4] - a.value[4] ||
      a.move.length - b.move.length ||
      b.room - a.room ||
      (a.key < b.key ? -1 : a.key === b.key ? 0 : 1);
    const best = (rows, grade) => {
      let top = null;
      for (const r of rows)
        if (!top || grade(r) > grade(top) || (grade(r) === grade(top) && tie(r, top) < 0)) top = r;
      return top;
    };
    function narrow(rows, limit) {
      const unique = Array.from(new Set(rows));
      if (unique.length <= limit) return unique;
      const keep = new Set();
      const take = (r) => {
        if (r && keep.size < limit) keep.add(r);
      };
      for (let i = 0; i < 7; i++) take(best(unique, (r) => r.value[i]));
      for (let i = 1; i < A.sets.length; i++) {
        const top = best(unique, (r) => r.counted[i]);
        if (top.counted[i]) take(top);
      }
      for (let i = 0; i < A.weapons.length; i++)
        take(
          best(
            unique.filter((r) => r.skin === i),
            (r) => r.value[1]
          )
        );
      for (let i = 7; i < 9; i++) take(best(unique, (r) => r.value[i]));
      for (const row of unique.sort(tie)) {
        if (keep.size >= limit) break;
        take(row);
      }
      return Array.from(keep);
    }
    let current = [seed],
      pruned = false;
    let stage = 0;
    function* swap(front, list, pass) {
      const rows = [];
      const slot = list[0].slot;
      let step = 0;
      for (const prior of front) {
        const room = prior.room + Number(c.all[prior.ids[slot]].reserve);
        for (const part of list) {
          if (part.reserve && !room) continue;
          const next = prior.ids.slice();
          next[slot] = part.id;
          rows.push(review(next, room - Number(part.reserve)));
          if (++step % 24 === 0) yield { pass, stage, steps: active.length, visits: cache.size };
        }
      }
      stage++;
      yield { pass, stage, steps: active.length, visits: cache.size };
      return rows;
    }
    for (const list of active) {
      const rows = yield* swap(current, list, 0);
      if (rows.length > breadth) pruned = true;
      current = narrow(rows, breadth);
    }
    if (pruned) {
      // Reconsider early choices now that late set bonuses and both hand
      // slots are known. Preserve the no-change option throughout.
      stage = 0;
      for (const list of active.slice().reverse()) {
        const rows = yield* swap(current, list, 1);
        current = narrow([seed, ...rows], breadth);
      }
    }
    const choices = current.filter((r) => r !== seed);
    // The unmodified reference is always a separate row. Include a
    // direct comparison for just the requested gear even in a full chest.
    const only = check.specified ? [seed] : [];
    const exact = !pruned && choices.length + only.length < finalists;
    const ranked = [...only, ...narrow(choices, finalists - 1 - only.length)];
    function offer(r, i) {
      const family = r.counted.indexOf(Math.max(...r.counted)) || 1;
      const count = r.counted[family];
      const target = T.goals.find((n) => n >= count) ?? 6;
      const rows = r.move.map((m) =>
        Object.freeze({ slot: m.slot, from: m.from, at: m.at, name: F.gearName(m.item) })
      );
      const summary = A.names[0][r.skin] + (count >= 2 ? " · " + A.sets[family].name + " ×" + count : "");
      const plan = Object.freeze({
        label: i + 1 + "　" + summary + "　换 " + rows.length + " 件",
        details: Object.freeze(rows),
        gear: Object.freeze(r.ids.map((id) => c.all[id].item)),
      });
      seals.set(plan, { paper, ids: r.ids.slice(), family, target, sample: JSON.stringify(plan.gear) });
      return plan;
    }
    return { plans: ranked.map(offer), visits: cache.size, exact, parts: active.length };
  }
  function prepare(g, plan) {
    const ticket = seals.get(plan);
    if (!ticket || !T.fresh(g, ticket.paper.proof) || ticket.sample !== JSON.stringify(plan.gear))
      return null;
    const { family, target, ids } = ticket;
    const proposal = T.design(g, { family, target }, ids);
    if (!proposal?.changes.length || JSON.stringify(proposal.equip) !== ticket.sample) return null;
    return proposal;
  }
  return { open, search, prepare, finalists, describe, identify, loose, validate };
})();
if (typeof module !== "undefined") module.exports = FrostOutfitter;
