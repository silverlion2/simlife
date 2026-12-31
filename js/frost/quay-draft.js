"use strict";
// One drawing per live world. No storage, reserve, quote or simulation is
// carried through a trip. In particular a loaded copy of a save has no slot.
const FrostQuayDraft = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const slots = new WeakMap();
  let serial = 0;
  function slot(g) {
    const page = slots.get(g);
    if (page && page.owner !== g.s) {
      slots.delete(g);
      return null;
    }
    return page;
  }
  const available = (g) => !!slot(g);
  const ready = (g) => g?.town && !g.result;
  // The original objects survive ordinary settlement. Comfort, fire,
  // employment and the contents of a warehouse must come from today.
  // A new house at the same address, even one of the same style, is not
  // proof of identity. Keep the references only for affected addresses.
  const shape = (t) =>
    t && JSON.stringify([t.at, t.k, t.r, t.c, t.l, t.priority, t.permit, t.kin, t.craft]);
  function addresses(ops) {
    const sites = new Set();
    for (const op of ops) {
      sites.add(op.at);
      if (op.op === "move") sites.add(op.from);
    }
    return sites;
  }
  const owners = (g) => B.ownerMap(g.s.civic.south?.tiles || B.initial().tiles);
  function guard(ops, cells) {
    const check = [];
    for (const at of addresses(ops)) {
      const t = cells[at];
      // The bridgehead is permanent and may still be a virtual first tile.
      check.push({ at, original: at === B.gate ? null : t, shape: shape(t) });
    }
    return check;
  }
  function conflict(check, cells) {
    const moved = check.find(({ at, original, shape: before }) =>
      (original && original !== cells[at]) || before !== shape(cells[at])
    );
    return moved ? B.address(moved.at) + " 地块已变，不能沿用原操作" : "";
  }
  // Building an unrelated drawing replaces *all* lot objects. Rebind only
  // untouched original lots proven to survive this particular construction.
  // A demolition followed by an identical replacement still breaks the seal.
  function built(g, before, ops) {
    const page = slot(g);
    if (!page) return;
    const past = B.ownerMap(before), now = owners(g);
    if (!past || !now) return;
    const touched = new Set(Array.from(addresses(ops), (at) => past[at]));
    for (const item of page.check) {
      const t = item.original;
      if (t && past[item.at] === t && !touched.has(t) && item.shape === shape(now[item.at]))
        item.original = now[item.at];
    }
  }
  function brief(q) {
    const { built, improved, moved, removed, displaced, payment, afford, capped } = q;
    return { built, improved, moved, removed, displaced, payment: payment.slice(), afford, capped };
  }
  function store(g, d, replace = 0) {
    if (!ready(g) || (slot(g)?.id ?? 0) !== replace) return "暂存图纸已变化，请重新核对";
    const history = d.history, futureOps = d.futureOps;
    const q = B.quote(g.s, history.flat());
    if (q.error) return q.error;
    if (!q.changed && !futureOps.length) return "图纸没有待建项目";
    // Clone as one graph. The grain, yard and guard desks identify their
    // own batch by reference, even after undoing and later redoing it.
    const groups = history.concat(futureOps);
    const link = (part) => groups.includes(part) ? part : null;
    const sheet = structuredClone({
      history, futureOps, selected: d.selected, tab: d.tab, grid: d.grid, cut: d.cut, layer: d.layer,
      grainDraft: link(d.grainDraft), marketStore: d.marketStore,
      yardDraft: link(d.yardDraft), sallyDraft: link(d.sallyDraft),
    });
    slots.set(g, {
      owner: g.s, id: ++serial, day: g.s.civic.day, sheet, saved: brief(q),
      check: guard(groups.flat(), owners(g)),
    });
    return "";
  }
  function preview(g) {
    if (!ready(g)) return null;
    const page = slot(g);
    if (!page) return null;
    const { id, day, sheet, saved } = page;
    const ops = sheet.history.flat();
    const q = B.quote(g.s, ops);
    let error = conflict(page.check, owners(g)) || q.error;
    // The undone branch also belongs to this drawing. Never reintroduce
    // an invalid move through Ctrl+Y or silently truncate the player's work.
    if (!error && sheet.futureOps.length) {
      const redo = B.quote(g.s, ops.concat(sheet.futureOps.slice().reverse().flat()));
      if (redo.error) error = "重做记录 · " + redo.error;
    }
    return {
      id, day, steps: sheet.history.length, redo: sheet.futureOps.length,
      saved: structuredClone(saved), current: error ? null : brief(q), error,
    };
  }
  function resume(g, id) {
    const live = preview(g);
    if (!live || live.id !== id || live.error) return null;
    const sheet = slot(g).sheet;
    slots.delete(g);
    return sheet;
  }
  function drop(g, id) {
    if (!ready(g) || !id || slot(g)?.id !== id) return false;
    return slots.delete(g);
  }
  return { available, preview, store, resume, drop, built };
})();
if (typeof module !== "undefined") module.exports = FrostQuayDraft;
