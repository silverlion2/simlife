"use strict";
// Receipts belong to a single expedition. Picking an item for manual
// dismantling is a separate, town-only transaction with no default targets.
const FrostSalvage = (() => {
  const H = typeof module !== "undefined" ? require("./hallmark") : FrostHallmark;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const Y = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const records = new WeakMap();
  const drafts = new WeakMap();
  let serial = 0;
  function warning(g) {
    const s = g.s;
    const free = K.carry - s.bag.length;
    if (free > 6) return "";
    const spare = K.capacity - s.kits.chest.length;
    return free || spare
      ? `背包余 ${free} 格，私库余 ${spare} 格。超量可能自动分解。`
      : "背包、私库均满。新掉落可能自动分解。";
  }
  // Keep the exact deltas at the moment of settlement. Never derive a
  // reward from the item level later, after a mine or voyage has paid out.
  function record(g, next, index, gross) {
    const { s, trophies } = g;
    const removed = index < 0 ? next : s.bag[index];
    const before = s.stock.slice();
    const ore = s.heritage.ore.slice();
    const source = index < 0 ? "drop" : trophies.includes(removed) ? "field" : "pack";
    const describe = (p) => Object.freeze({ name: p.name, plus: p.plus, tier: p.tier, slot: p.slot });
    const line = {
      removed: describe(removed),
      source,
      at: index,
      incoming: index < 0 ? null : describe(next),
    };
    let done = false;
    return () => {
      if (done || g.trophies !== trophies || g.s !== s || s.bag.includes(removed)) return;
      done = true;
      const difference = (now, old) => now.map((v, i) => Math.max(0, v - old[i]));
      const income = difference(s.stock, before);
      const returned = difference(s.heritage.ore, ore);
      const limited =
        gross.some((n, i) => n > income[i]) ||
        (removed.soul && Y.value(removed) > returned[Y.bySlot[removed.slot].school]);
      const rows = records.get(trophies) ?? [];
      rows.push(
        Object.freeze({
          ...line,
          income: Object.freeze(income),
          ore: Object.freeze(returned),
          limited: !!limited,
        }),
      );
      records.set(trophies, rows);
    };
  }
  function ledger(g) {
    const rows = records.get(g.trophies) || [];
    const income = g.s.stock.map(() => 0);
    const ore = g.s.heritage.ore.map(() => 0);
    let rare = 0;
    for (const r of rows) {
      for (let i = 0; i < income.length; i++) income[i] += r.income[i];
      for (let i = 0; i < ore.length; i++) ore[i] += r.ore[i];
      if (r.removed.tier >= 2) rare++;
    }
    return { rows: rows.slice(), income, ore, rare };
  }

  // Battle receipts preserve the event order. An item that made room
  // for another can itself have been picked up earlier in this run.
  function receipt(g, field = false) {
    const notice = warning(g);
    const F = typeof module !== "undefined" ? require("./model") : Frost;
    const amount = ledger(g);
    const n = amount.rows.length;
    const short =
      field && g.s.bag.length === K.carry && g.s.kits.chest.length === K.capacity
        ? "背包与私库满，可能自动分解。"
        : notice;
    const caution = short ? `<small class="sv-caution">${short}</small>` : "";
    if (!n) return caution;
    function credits(r) {
      const materials = r.ore.flatMap((v, i) => (v ? [Y.ores[i][0] + " +" + v] : []));
      return ["铁矿 +" + r.income[1], "金币 +" + r.income[4], ...materials].join("　");
    }
    const count = (field ? "自动分解 " : "本场自动分解 ") + n + (field ? " 件" : " 件装备");
    const rare = amount.rare ? " · 稀有以上 " + amount.rare : "";
    const rows = amount.rows
      .map((r) => {
        const lost = r.removed,
          name = F.gearName(lost);
        const place =
          r.source === "drop" ? "新掉落" : r.source === "field" ? "本场已拾取" : "背包原件 " + (r.at + 1);
        const reason = r.incoming ? "为「" + F.gearName(r.incoming) + "」腾位" : "拾取时直接分解";
        return `<li><div><span>${place}</span> <b class="t${lost.tier}">${name}</b>
        <small>${reason}</small></div><div>${credits(r)}${r.limited ? "<small>材料已达上限</small>" : ""}</div></li>`;
      })
      .join("");
    return `<details class="sv-events"><summary><span>${count}${rare}</span><b>${credits(amount)}</b></summary>
      <small>下列数字为实际入库量，已计入本场所得。</small>
      <ol>${rows}</ol></details>${caution}`;
  }
  // Set and legendary pieces can be chosen ONE BY ONE. Never include
  // them in ordinary bulk salvage, and never offer protected equipment.
  const eligible = (item) =>
    !!item &&
    !item.locked &&
    !item.kit &&
    !item.plus &&
    !item.soul &&
    !item.imprint?.hallmark &&
    !item.imprint?.forged &&
    !item.imprint?.rolls &&
    !item.imprint?.stones.length;
  const town = (g) => !!g.town && !g.result && !g.practice && !g.gadget;
  const canChoose = (g) => town(g) && g.s.bag.some(eligible);
  const active = (batch) => drafts.has(batch);
  const reviewing = (batch) => !!drafts.get(batch)?.review;
  const inventory = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
  const same = (a, b) =>
    Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  const fingerprint = (g) =>
    JSON.stringify([
      g.s.equip,
      g.s.bag,
      g.s.kits,
      g.s.delve.prints,
      g.s.discipline,
      g.s.talents,
      g.attributes,
      H.focus(g),
    ]);
  function intact(g) {
    const s = g.s;
    const F = typeof module !== "undefined" ? require("./model") : Frost;
    const items = inventory(s);
    return (
      s.equip.length === A.slots.length &&
      s.equip.every((p, i) => p?.slot === i) &&
      s.bag.length <= K.carry &&
      s.kits.chest.length <= K.capacity &&
      new Set(items).size === items.length &&
      items.every(F.validGear) &&
      K.valid(s, F.validGear) &&
      H.valid(s)
    );
  }
  function open(g, batch) {
    if (!canChoose(g) || !batch || active(batch) || H.quote(g, batch).stale || !intact(g)) return false;
    const s = g.s;
    drafts.set(batch, {
      owner: g,
      hero: g.h,
      state: s,
      bag: s.bag,
      items: inventory(s),
      stamp: fingerprint(g),
      all: batch.all.slice(),
      shown: batch.shown.slice(),
      filtered: batch.shown.length < batch.all.length,
      chosen: new Set(),
      review: null,
      compare: -1,
    });
    return true;
  }
  function live(g, batch) {
    const v = drafts.get(batch);
    if (
      !v ||
      !town(g) ||
      v.owner !== g ||
      v.hero !== g.h ||
      v.state !== g.s ||
      v.bag !== g.s.bag ||
      !same(v.items, inventory(g.s)) ||
      !same(v.all, batch.all) ||
      !same(v.shown, batch.shown) ||
      v.stamp !== fingerprint(g) ||
      !intact(g)
    )
      return null;
    return v;
  }
  // The list always uses physical bag positions. The chest and equipped
  // gear are references only and can never become targets here.
  const samePart = (a, b) =>
    a !== b && a.slot === b.slot && (a.imprint?.family || 0) === (b.imprint?.family || 0);
  function peers(g, piece) {
    const list = [];
    [g.s.equip, g.s.bag, g.s.kits.chest].forEach((source, k) => {
      source.forEach((p, i) => {
        if (samePart(p, piece)) list.push({ piece: p, from: k, at: i });
      });
    });
    return list;
  }
  function rows(v) {
    return (v.filtered ? v.shown : v.all).filter(eligible);
  }
  function quote(g, batch) {
    const v = live(g, batch);
    if (!v) return null;
    const options = rows(v);
    const selected = options.filter((p) => v.chosen.has(p));
    if (selected.length !== v.chosen.size) return null;
    const keep = new Set(options.filter((p) => !v.chosen.has(p)));
    const gross = g.s.stock.map(() => 0);
    for (const p of selected) {
      const q = g.salvageQuote(v.all.indexOf(p));
      if (q.targets.length !== 1 || q.targets[0] !== p) return null;
      for (let i = 0; i < gross.length; i++) gross[i] += q.income[i];
    }
    return {
      rows: options,
      targets: selected,
      keep,
      filtered: v.filtered,
      compare: v.compare,
      review: v.review?.id,
      ...H.recovery(g.s, selected, gross),
    };
  }
  const amount = (q) => JSON.stringify([q.income, q.ore, q.stones, q.lost]);
  function change(g, batch, cmd, n) {
    if (cmd === "salvageOpen") return open(g, batch);
    const v = live(g, batch);
    if (!v) return false;
    if (cmd === "salvageEdit" && v.review) {
      v.review = null;
      return true;
    }
    if (v.review) return false;
    const list = rows(v);
    if (cmd === "salvageScope" && !v.chosen.size && (n === 0 || n === 1)) {
      v.filtered = n === 1;
      v.compare = -1;
      return true;
    }
    if (cmd === "salvageClear" && v.chosen.size) {
      v.chosen.clear();
      return true;
    }
    if (cmd === "salvageReview") {
      const q = quote(g, batch);
      if (!q?.targets.length) return false;
      v.review = { id: ++serial, targets: q.targets, amount: amount(q) };
      return true;
    }
    if (cmd === "salvageKeep") {
      const keep = new Set(list.filter((p) => !v.chosen.has(p)));
      const { add } = H.printPlan(g.s, list, keep);
      for (const piece of add) v.chosen.delete(piece);
      return !!add.length;
    }
    if (!Number.isInteger(n) || n < 0 || !list.includes(v.all[n])) return false;
    if (cmd === "salvageCompare") {
      v.compare = v.compare === n ? -1 : n;
      return true;
    }
    if (cmd !== "salvagePick") return false;
    if (v.chosen.has(v.all[n])) v.chosen.delete(v.all[n]);
    else v.chosen.add(v.all[n]);
    return true;
  }
  function settle(g, batch, id) {
    const v = live(g, batch);
    if (!v?.review || id !== v.review.id) return "stale";
    const approved = v.review;
    v.review = null;
    const q = quote(g, batch);
    if (!q?.targets.length || !same(q.targets, approved.targets)) return "stale";
    if (amount(q) !== approved.amount) return "capacity";
    const ids = q.targets.map((p) => v.all.indexOf(p)).sort((a, b) => b - a);
    if (ids.some((i) => i < 0 || g.salvageQuote(i).targets[0] !== v.all[i])) return "stale";
    const bag = g.s.bag;
    const writable = (a, i) => Object.getOwnPropertyDescriptor(a, i)?.writable;
    if (
      !writable(bag, "length") ||
      bag.some((_, i) => !writable(bag, i) || !Object.getOwnPropertyDescriptor(bag, i)?.configurable) ||
      g.s.stock.some((_, i) => !writable(g.s.stock, i))
    )
      return "stale";
    for (const i of ids) g.salvage(i);
    return q.capped ? "limited" : "complete";
  }
  return {
    warning,
    record,
    ledger,
    receipt,
    eligible,
    canChoose,
    active,
    reviewing,
    peers,
    quote,
    change,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostSalvage;
