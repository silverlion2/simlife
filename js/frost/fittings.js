"use strict";
// A trial borrows references to real items. No proposed layout, copied
// imprint, inventory index or rollback token goes into the saved game.
const FrostFittings = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const H = typeof module !== "undefined" ? require("./hallmark") : FrostHallmark;
  const Y = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const J = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const R = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const C = typeof module !== "undefined" ? require("./brace") : FrostBrace;
  const L = typeof module !== "undefined" ? require("./lattice") : FrostLattice;
  /** @typedef {ReturnType<typeof F.initial>["equip"][number]} Item */
  /** @typedef {{item:Item,id:number,at:number,slot:number,from:number,reserve:boolean,family:number}} Part */
  /** @typedef {{selected:Part[],value:number[],moves:number,reach:number,chest:number}} Evaluation */
  const n = A.slots.length;
  const goals = [2, 4, 6];
  const origins = ["身上", "背包", "私库"];
  const styles = ["普攻", "战技", "承伤"];
  const active = (g) => !!g?.town && !g.practice && !g.result;
  const index = (i, a) => Number.isInteger(i) && i >= 0 && i < a.length;
  const family = (i) => i > 0 && index(i, A.sets);
  const slot = (i) => index(i, A.slots);
  const group = (gear) => gear.imprint?.family || 0;
  const stores = (s) => [s.equip, s.bag, s.kits.chest];
  const refs = (g) => stores(g.s).map((list) => list.slice());
  const trials = new WeakMap(),
    receipts = new WeakMap();
  // One count per body part, no matter how many donor pieces have
  // accumulated. An entry in the private locker counts toward a set too.
  function stock(s, id) {
    if (!family(id)) return null;
    const shelves = stores(s).map((list) => list.filter((piece) => group(piece) === id));
    const slots = A.slots.map((_, i) => shelves.map((row) => row.filter((item) => item.slot === i).length));
    const count = slots.filter((row) => row.some(Boolean)).length;
    const worn = shelves[0].length,
      missing = slots.findIndex((row) => !row.some(Boolean));
    const need = [0, 9].filter((i) => s.equip[i].kit && !slots[i][0] && !slots[i][1] && slots[i][2]).length;
    const reachable = count - Math.max(0, need - (K.carry - s.bag.length));
    return {
      slots,
      count,
      worn,
      missing,
      reachable,
      held: shelves.map((items) => items.length),
      next: goals.find((goal) => worn < goal) || 6,
    };
  }

  // All comparison cards use one shared enemy profile. Spell estimates
  // are direct, uncharged first contacts at the real talent levels and
  // cooldowns. Do not make all three hits benefit from a frozen target.
  function scenario(s, zone, rank = 1) {
    if (!index(zone, H.marks) || !Number.isSafeInteger(rank) || rank < 1) return null;
    const school = I.typeFor("spell", zone);
    const normal = { kind: 2, hp: 1, max: 1 },
      frozen = { ...normal, stun: 0.6, iceTime: 0.6 };
    const stance = D.preview(s),
      heavy = s.discipline.path[2] === 3;
    const frost = (1.65 * D.strength(s, 1)) / F.skills[1].cd;
    const fire = (3.9 * D.strength(s, 2) * (heavy ? 1.42 / 1.25 : 1)) / F.skills[2].cd;
    const storm = (2.5 * D.strength(s, 3)) / F.skills[3].cd;
    const metrics = (stat) => {
      const crit = 1 + stat.crit * (stat.critDamage - 1);
      const hit =
        frost * A.factor(stat, zone, frozen, 2, "frost") +
        fire * A.factor(stat, zone, normal, 1, "meteor") +
        storm * A.factor(stat, zone, normal, 3, "chain");
      return [
        A.estimate(stat, stance, zone, 2).dps,
        Math.round((hit * stat.attack * crit) / stat.cooldown),
        Math.round(stat.hp / (1 - A.mitigation(stat, zone, rank, school))),
      ];
    };
    return { school, zone, rank, metrics };
  }

  // Compare two complete three-hit openings after the search, never for
  // every item candidate. Fixed intervals represent a short tap followed
  // by a little reaction time. Neither route assumes a frozen final hit.
  // The private target holds its own rune primer and receives no blows
  // from other damage sources. None of the campaign RNG is consumed.
  function opening(s, stat, zone) {
    if (!index(zone, H.marks)) return null;
    const interval = 0.5;
    const duration = D.freezeWindow(stat, true);
    const crit = 1 + stat.crit * (stat.critDamage - 1);
    const source = ["", "frost", "meteor", "chain"];
    const school = [0, 2, 1, 3];
    const raw = [0, 1.65, 3.9 * (s.discipline.path[2] === 3 ? 1.42 : 1), 2.5];
    const cost = F.skills.slice(1, 4).reduce((a, skill) => a + skill.cost, 0);
    const bonus = Math.round((A.onIce(stat, "meteor") - 1) * 100);
    function route(first) {
      const actor = { attributes: stat, time: 0, town: false };
      const foe = { kind: 2, hp: 1, max: 1, stun: 0, iceTime: 0 };
      let end = -1;
      const hits = [first, 3 - first, 3].map((id, i) => {
        actor.time = i * interval;
        // Cold is applied before the contact. Under these timings both
        // orders always quench and the last bolt always finds dew.
        if (id === 1) end = actor.time + duration;
        foe.stun = foe.iceTime = Math.max(0, end - actor.time);
        const frozen = foe.iceTime > 0;
        const mod = A.factor(stat, zone, foe, school[id], source[id]);
        const power = stat.attack * D.strength(s, id) * raw[id] * mod * (id === 3 ? 1.2 : 1);
        const pulse = L.strike(actor, foe, source[id], false, stat.lattice?.channels);
        const star = pulse ? pulse.amount * A.factor(stat, zone, foe, pulse.id, "star") : 0;
        return { id, frozen, star: Math.round(star * crit), damage: Math.round((power + star) * crit) };
      });
      const total = hits.reduce((a, v) => a + v.damage, 0);
      const burst = hits.reduce((a, v) => a + v.star, 0);
      return { first, hits, total, burst };
    }
    const frost = route(1),
      fire = route(2);
    const lead = frost.total - fire.total;
    // Without a frozen-target multiplier the same two primers discharge
    // in reverse order. Rounding each complete contact can still move
    // the total by a point or two. Never suggest a non-existent ice perk.
    const tip = !lead
      ? "两种顺序持平。天陨先手有 3.5 秒接霜旋。"
      : !bonus
        ? "星痕触发顺序不同，逐击取整后仅差 " + Math.abs(lead) + " 点。"
        : lead > 0
          ? "趁冻结施放天陨，天陨增伤 " + bonus + "%。"
          : "先用天陨，再让雷链在解冻前命中。";
    return {
      interval,
      duration: Number(duration.toFixed(3)),
      cost,
      bonus,
      frost,
      fire,
      best: lead > 0 ? "frost" : "fire",
      tip,
    };
  }

  // A hit from the nominated boss cannot use resistance or crit beyond
  // a cap, even when the rolled line on the item is higher. These are
  // differences in effective limits, not extra damage or armor grants.
  function waste(stat, zone) {
    const m = stat.m,
      rows = [];
    function add(name, raw, max) {
      const extra = Math.round((raw - max) * 100) / 100;
      if (extra > 0) rows.push({ name, extra });
    }
    add("暴击", stat.excessCrit * 100, 0);
    add("移速", (stat.excessSpeed / 6.1) * 100, 0);
    add("暴伤", m.fury, 200);
    add("攻速", m.haste, 85);
    add("冷却", m.tempo, 55);
    add("疾步", m.dash, 45);
    add("吸血", m.leech, 16);
    add("格挡", m.block, 50);
    add("冻结", m.freeze, 60);
    for (const [i, key] of ["resFire", "resIce", "resStorm"].entries()) {
      add(A.schools[i + 1] + "抗性", m.resist + m[key], 75);
      // An elemental hit cannot push the target below -45 resistance.
      if (index(zone, H.marks))
        add(A.schools[i + 1] + "穿透", m.pierce, 45 + A.resistance(zone, { kind: 2 }, i + 1));
    }
    return rows;
  }

  // Use the real weapon and selected branches. The active look can
  // change cloth and metal, but it cannot lend a different combat form.
  function stance(s, equip, stats, zone) {
    const hero = { equip, discipline: s.discipline };
    const id = D.weapon(hero),
      attack = D.skill(hero, 0, F.skills[0]);
    const style = D.forms[id],
      tier = stats.balance,
      guard = R.freeHand(id);
    const estimate = A.estimate(stats, D.preview(s), zone, 2);
    return {
      id,
      name: A.weapons[id].name,
      attack: attack.name,
      style: style.name,
      cooldown: style.cool * stats.cooldown,
      wind: style.wind,
      detail: A.weapons[id].detail,
      action: style.detail,
      strike: D.variant(hero, 0),
      chain: D.variant(hero, 3),
      weight: A.stations[tier.band],
      reach: tier.bandRange,
      distance: B.reach(id) || J.lock(id),
      guard,
      stamina: guard ? C.capacity(stats) : 0,
      min: estimate.min,
      max: estimate.max,
      step: estimate.step,
      tipMin: estimate.tipMin,
      tipMax: estimate.tipMax,
      third: estimate.finisher,
      idleLeech: B.ranged(id) ? Math.round(stats.leech * 1000) / 10 : 0,
    };
  }

  const full = (v) =>
    v.length === 3 && v[0].length === n && v[1].length <= K.carry && v[2].length <= K.capacity;
  function intact(v) {
    if (!full(v)) return false;
    const all = v.flat();
    return (
      all.length === v.reduce((a, b) => a + b.length, 0) &&
      new Set(all).size === all.length &&
      all.every((piece) => A.validItem(piece) && Y.validItem(piece)) &&
      v[0].every((piece, i) => piece.slot === i)
    );
  }
  // Do not invalidate a plan for passive income. Recheck both the
  // physical references and their contents, not just the array indexes.
  function token(g, layout) {
    return JSON.stringify([layout, g.attributes, g.s.talents, g.s.discipline, g.s.heritage.active]);
  }
  function same(g, previous) {
    if (!active(g) || g !== previous.session || g.h !== previous.avatar || g.s !== previous.owner)
      return false;
    const v = stores(g.s);
    return (
      v.every(
        (list, i) =>
          list.length === previous.layout[i].length &&
          previous.layout[i].every((piece, j) => piece === list[j]),
      ) && token(g, v) === previous.token
    );
  }
  const witness = (g, layout = refs(g)) => ({
    owner: g.s,
    session: g,
    avatar: g.h,
    layout,
    token: token(g, layout),
  });
  // A bound weapon or shield must remain accessible to the three combat
  // keys. A displaced one goes to the bag rather than the private locker.
  function rows(layout) {
    const [worn, bag] = layout;
    const all = /** @type {Part[]} */ ([]),
      bySlot = /** @type {Part[][]} */ (A.slots.map(() => []));
    for (const [from, list] of layout.entries())
      for (const [at, item] of list.entries()) {
        const slot = item.slot;
        const reserve = from === 2 && (slot === 0 || slot === 9) && !!worn[slot].kit;
        const row = { item, from, at, id: all.length, slot, reserve, family: group(item) };
        all.push(row);
        bySlot[slot].push(row);
      }
    return { all, bySlot, room: K.carry - bag.length };
  }
  function layoutFor(previous, selected) {
    const next = previous.map((list) => list.slice());
    const emptied = [];
    const [worn, bag, chest] = next;
    for (const row of selected) {
      if (!row.from) continue;
      const old = worn[row.slot];
      if (row.reserve) {
        bag.push(old);
        emptied.push(row.at);
      } else next[row.from][row.at] = old;
      worn[row.slot] = row.item;
    }
    for (const i of emptied.sort((a, b) => b - a)) chest.splice(i, 1);
    return next;
  }
  function install(g, layout) {
    for (const [i, list] of stores(g.s).entries()) list.splice(0, list.length, ...layout[i]);
    g.home();
  }
  function fresh(g, plan) {
    const change = trials.get(plan);
    return (
      !!change &&
      same(g, change.before) &&
      Array.isArray(plan.selected) &&
      label(plan) === change.label &&
      change.next[0].every((piece, i) => piece === plan.selected[i]?.item)
    );
  }
  function apply(g, plan) {
    const change = trials.get(plan);
    if (!change?.count || !fresh(g, plan)) return null;
    trials.delete(plan);
    install(g, change.next);
    const receipt = { count: change.count };
    receipts.set(receipt, { previous: change.before.layout, after: witness(g) });
    return receipt;
  }
  function undo(g, receipt) {
    const done = receipts.get(receipt);
    if (!done || !same(g, done.after)) return false;
    receipts.delete(receipt);
    install(g, done.previous);
    return true;
  }

  const empty = () => Array(n).fill(-1);
  const label = (q) =>
    JSON.stringify([q.family, q.zone, q.rank, q.target, q.focus, q.pins, q.selected.map((row) => row?.id)]);
  const count = (list, id) => list.filter((row) => row.family === id).length;
  const saved = (list) => list.filter((row) => row.reserve).length;
  const assign = (list, row) => {
    const trial = list.slice();
    trial[row.slot] = row;
    return trial;
  };
  function coverage(goals, at, room) {
    let free = 0,
      locked = 0;
    for (let i = at; i < goals.length; i++)
      if (goals[i].some((row) => !row.reserve)) free++;
      else locked++;
    return free + Math.min(locked, room);
  }
  const limit = 240;
  // Count before enumerating. At 120 physical pieces there can be
  // hundreds of millions of arrangements for one set threshold alone.
  function combinations(options, twins, need) {
    const ways = Array(need + 1).fill(0);
    ways[0] = 1;
    for (const list of options)
      for (let i = need; i > 0; i--) ways[i] = Math.min(limit + 1, ways[i] + ways[i - 1] * list.length);
    return twins.reduce((k, list) => Math.min(limit + 1, k * (list.length + 1)), ways[need]);
  }
  function changesFor(s, from, to, before, after) {
    const effects = A.compare(before, after, D.preview(s));
    // A soul stays bound to its own physical item. Active seals retain
    // their selected channel even if this swap would silence one.
    for (const id of s.heritage.active) {
      const seal = Y.forms[id];
      if (!seal) continue;
      const left = Y.rank(from[seal.slot]),
        right = Y.rank(to[seal.slot]);
      if (left === right) continue;
      const mark = (n) => (n ? n + " 阶" : "无魂阶");
      effects.unshift({
        text: "魂印 · " + seal.name + "　" + mark(left) + " → " + mark(right),
        positive: right > left,
      });
    }
    return effects;
  }
  /** @param {number[]|null} fixed */
  function design(g, options = {}, fixed = null) {
    if (!active(g) || !options) return null;
    const { family: id, target, focus = 0, zone = H.focus(g), rank = 1, pins = empty() } = options;
    if (
      !family(id) ||
      !goals.includes(target) ||
      !index(focus, styles) ||
      !Array.isArray(pins) ||
      pins.length !== n
    )
      return null;
    const enemy = scenario(g.s, zone, rank);
    if (!enemy) return null;
    const rate = enemy.metrics;
    const layout = refs(g);
    if (!intact(layout) || new Set(stores(g.s)).size !== 3 || !K.valid(g.s, A.validItem) || !H.valid(g.s))
      return null;
    const { all, bySlot, room } = rows(layout),
      worn = all.slice(0, n);
    const start = worn.slice();
    const groups = /** @type {Part[][]} */ ([]),
      twins = /** @type {Part[][]} */ ([]);
    for (let i = 0; i < n; i++) {
      const pinned = pins[i];
      if (pinned !== -1) {
        if (!index(pinned, all) || all[pinned].slot !== i) return null;
        start[i] = all[pinned];
        continue;
      }
      const list = bySlot[i].filter((row) => row.from && row.family === id);
      if (list.length) (worn[i].family === id ? twins : groups).push(list);
    }
    const free = room - saved(start),
      have = count(start, id);
    if (free < 0) return null;
    const maximum = have + coverage(groups, 0, free);
    const need = Math.max(0, Math.min(target, maximum) - have);
    const exact = !fixed && combinations(groups, twins, need) <= limit;
    const cache = /** @type {Map<string,Evaluation>} */ (new Map());
    const before = g.assess(g.s.equip);
    function review(selected) {
      const key = selected.map((row) => row.id).join(",");
      let result = cache.get(key);
      if (!result) {
        const stat = g.assess(selected.map((row) => row.item));
        result = {
          selected,
          value: rate(stat),
          moves: selected.filter((row) => row.from).length,
          reach: saved(selected),
          chest: selected.filter((row) => row.from === 2).length,
        };
        cache.set(key, result);
      }
      return result;
    }
    // When the selected performance is equal, retain other protections
    // before preferring fewer moves and avoiding a trip to the locker.
    const order = [focus, ...[2, 0, 1].filter((i) => i !== focus)];
    function compare(a, b) {
      for (const i of order) if (a.value[i] !== b.value[i]) return b.value[i] - a.value[i];
      return a.moves - b.moves || a.reach - b.reach || a.chest - b.chest;
    }
    let best = /** @type {Evaluation|null} */ (null);
    function consider(next) {
      if (!best || compare(next, best) < 0) best = next;
    }
    function optimize(selected, i, budget) {
      if (i === twins.length) return consider(review(selected));
      optimize(selected, i + 1, budget);
      for (const row of twins[i])
        if (Number(row.reserve) <= budget)
          optimize(assign(selected, row), i + 1, budget - Number(row.reserve));
    }
    function visit(selected, cursor, left, budget) {
      if (!left) return optimize(selected, 0, budget);
      for (let i = cursor; i <= groups.length - left; i++) {
        for (const row of groups[i]) {
          const free = budget - Number(row.reserve);
          if (free < 0 || coverage(groups, i + 1, free) < left - 1) continue;
          visit(assign(selected, row), i + 1, left - 1, free);
        }
      }
    }
    if (fixed !== null) {
      // Manual comparisons are binding. Keep every other slot exactly as
      // shown until the player explicitly asks for another recommendation.
      if (!Array.isArray(fixed) || fixed.length !== n) return null;
      const physical = worn.map((_, i) => all[fixed[i]]);
      if (
        physical.some(
          (row, i) => !row || row.slot !== i || row.id !== fixed[i] || (pins[i] >= 0 && row.id !== pins[i]),
        ) ||
        saved(physical) > room
      )
        return null;
      best = review(physical);
    } else if (exact) visit(start, 0, need, free);
    else {
      // Large lockers use three parallel candidates. Preserve a path for
      // the remaining free bag slots, then test each competing item against
      // the whole chosen set. No claim of a globally optimal solution.
      const bySlotScore = groups.map((list) =>
        list
          .map((row) => ({ row, trial: review(assign(start, row)) }))
          .sort((a, b) => compare(a.trial, b.trial))
          .map((q) => q.row),
      );
      let frontier = [{ trial: review(start), cursor: 0 }];
      for (let left = need; left > 0; left--) {
        const next = [];
        for (const { trial, cursor } of frontier)
          for (let i = cursor; i <= groups.length - left; i++) {
            const row = bySlotScore[i].find((row) => {
              const remaining = room - trial.reach - Number(row.reserve);
              return remaining >= 0 && coverage(groups, i + 1, remaining) >= left - 1;
            });
            if (row) next.push({ trial: review(assign(trial.selected, row)), cursor: i + 1 });
          }
        frontier = next.sort((a, b) => compare(a.trial, b.trial)).slice(0, 3);
      }
      if (!frontier.length) return null;
      best = frontier[0].trial;
      for (let i = 0; i < n; i++) {
        const chosen = best.selected[i];
        if (pins[i] !== -1 || chosen.family !== id) continue;
        for (const row of bySlot[i]) {
          if (row.family !== id || row === best.selected[i]) continue;
          const next = assign(best.selected, row);
          if (saved(next) <= room) consider(review(next));
        }
      }
    }
    if (!best) return null;
    const selected = best.selected,
      changes = selected.filter((row) => row.from),
      equip = selected.map((row) => row.item);
    const after = g.assess(equip);
    const trial = {
      family: id,
      target,
      focus,
      zone,
      rank,
      school: enemy.school,
      pins: pins.slice(),
      worn,
      selected,
      bySlot,
      all,
      room,
      changes,
      equip,
      counted: count(selected, id),
      available: stock(g.s, id),
      manual: !!fixed,
      exact,
      visits: cache.size,
      maximum,
      blocked: have + groups.length - maximum,
      held: pins.filter((i) => i >= 0).length,
      current: enemy.metrics(before),
      scores: best.value,
      before,
      after,
      previous: stance(g.s, g.s.equip, before, zone),
      style: stance(g.s, equip, after, zone),
      familiar: opening(g.s, before, zone),
      proposed: opening(g.s, after, zone),
      oldWaste: waste(before, zone),
      waste: waste(after, zone),
      effects: changesFor(g.s, g.s.equip, equip, before, after),
    };
    const next = layoutFor(layout, selected);
    if (!intact(next)) return null;
    trials.set(trial, { before: witness(g, layout), label: label(trial), count: changes.length, next });
    return trial;
  }
  function choice(plan, row) {
    if (!row || !index(row.id, plan.all) || plan.all[row.id] !== row) return null;
    const pins = plan.pins.slice();
    pins[row.slot] = row.id;
    const cost = pins.reduce((v, i) => v + Number(i >= 0 && plan.all[i].reserve), 0);
    return cost > plan.room ? null : pins;
  }

  function tailor(g, plan, row) {
    if (!fresh(g, plan)) return null;
    const pins = choice(plan, row);
    if (!pins) return null;
    const fixed = assign(plan.selected, row).map((v) => v.id);
    return design(g, { ...plan, pins }, fixed);
  }

  // Isolate just one change for manual fitting. All other parts remain
  // exactly as previewed, even when this would lose a set bonus.
  function compareOne(g, plan, row, reference = null) {
    if (!active(g) || !row || !index(row.id, plan.all) || plan.all[row.id] !== row) return null;
    const baseline = reference ?? plan.selected[row.slot];
    if (!index(baseline.id, plan.all) || plan.all[baseline.id] !== baseline || baseline.slot !== row.slot)
      return null;
    const selected = assign(plan.selected, row),
      equip = selected.map((v) => v.item);
    const original = assign(plan.selected, baseline).map((v) => v.item);
    const before = baseline === plan.selected[row.slot] ? plan.after : g.assess(original);
    const after = g.assess(equip),
      enemy = scenario(g.s, plan.zone, plan.rank);
    if (!enemy) return null;
    return {
      baseline,
      before,
      current: enemy.metrics(before),
      oldWaste: waste(before, plan.zone),
      equip,
      after,
      scores: enemy.metrics(after),
      previous: stance(g.s, original, before, plan.zone),
      style: stance(g.s, equip, after, plan.zone),
      effects: changesFor(g.s, original, equip, before, after),
      waste: waste(after, plan.zone),
      fits: saved(selected) <= plan.room,
    };
  }

  // A family pattern guarantees that family. The alternative commission
  // guarantees a slot and a line, never a particular family or percentile.
  function route(g, q, preferred) {
    const slotId = slot(preferred) ? preferred : Math.max(0, q.available.missing);
    const zone = q.family - 1;
    const family = A.sets[q.family];
    const list = H.options(slotId);
    const wand = q.after.weapon === A.weapons[4];
    const resistance = ["armor", "resFire", "resIce", "resStorm"][q.school];
    const keys = [
      ["giant", wand ? "storm" : "steel", "crit", "haste", "flat", "fury", "combo", "force"],
      ["magic", "pierce", "tempo", "giant", "storm", "fire", "ice", "crit", "flat", "mana"],
      [resistance, "vital", q.school ? "resist" : "block", "regen", "armor", "block", "leech", "potion"],
    ][q.focus];
    const mod = keys.map((key) => list.find((m) => m.key === key)).find(Boolean) || list[0];
    return {
      slot: slotId,
      zone,
      family,
      mod,
      cost: A.craftCost(q.family),
      open: g.clears(zone) > 0,
      available: g.accessible(zone),
      fee: H.fee(zone),
    };
  }

  return {
    goals,
    styles,
    origins,
    empty,
    active,
    stock,
    scenario,
    design,
    choice,
    apply,
    undo,
    waste,
    compareOne,
    route,
    opening,
    fresh,
    tailor,
    stance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFittings;
