"use strict";
// Every line refers to the original object. A name, grid position or roll is
// never sufficient to identify loot, especially when two pieces are identical.
const FrostGlean = (() => {
  const H = typeof module !== "undefined" ? require("./hallmark") : FrostHallmark;
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const labels = ["全部", "稀有以上", "仅传说", "仅标记"];
  const sort = ["品质", "距离", "秒伤", "生存"];
  const storage = "frost.dropLabels";
  const marked = new WeakMap();
  const gold = (piece) => piece.imprint?.hallmark > 0;
  const good = (i) => Number.isInteger(i) && i >= 0 && i < labels.length;
  const prefs = (raw) => (typeof raw === "string" && /^[0-3]$/.test(raw) ? Number(raw) : 0);
  const state = () => ({ order: 0, pick: null, before: false, body: false, source: 0, lines: [] });
  const on = (g) => !g.town && !g.result && !g.practice;
  const ground = (g, piece) => g.drops.find((item) => item.gear === piece);
  const held = (g, piece) =>
    g.s.bag.includes(piece)
      ? "背包"
      : g.s.kits.chest.includes(piece)
        ? "私库"
        : g.s.equip.includes(piece)
          ? "穿戴中"
          : "";
  function mark(g, piece) {
    if (!on(g) || !piece || (!ground(g, piece) && !(g.trophies.includes(piece) && held(g, piece))))
      return false;
    if (get(g) === piece) marked.delete(g.trophies);
    else marked.set(g.trophies, piece);
    return true;
  }
  const get = (g) => marked.get(g.trophies);
  function visible(g, piece, mode) {
    if (get(g) === piece || !mode) return true;
    if (mode === 3) return false;
    return gold(piece) || piece.tier >= mode + 1;
  }
  function value(g, row) {
    const p = row.piece,
      slot = p.slot,
      worn = g.s.equip,
      trial = worn.slice();
    trial[slot] = p;
    const next = g.assess(trial);
    const metrics = H.forecast(g, next);
    const stance = D.preview(g.s);
    // The third stroke and the overall forecast must face the same armour
    // and resistance, especially with material-specific arrowheads.
    const stats = A.compare(g.attributes, next, stance, stance, metrics.zone, H.opponent(g, metrics.zone));
    const plan = row.item ? H.delivery(g, p) : null;
    const waiting = row.item && g.hunt?.step === 2 && g.hunt.gear === p;
    const cost = plan?.path === "replace" ? g.s.bag[plan.index] : null;
    return {
      ...row,
      metrics,
      trial,
      stats,
      plan,
      waiting: !!waiting,
      cost,
      dps: metrics.after.dps - metrics.before.dps,
      life: metrics.after.life - metrics.before.life,
    };
  }
  function list(g, sortBy = 0, source = 0) {
    if (!on(g)) return [];
    const rows = [],
      seen = new Set();
    for (const item of g.drops)
      if (!seen.has(item.gear)) {
        const piece = item.gear;
        seen.add(piece);
        if (source !== 2)
          rows.push({ item, piece, location: "地面", distance: Math.hypot(g.h.x - item.x, g.h.z - item.z) });
      }
    if (source !== 1)
      for (const piece of g.trophies) {
        if (seen.has(piece)) continue;
        const location = held(g, piece);
        if (!location) continue;
        seen.add(piece);
        rows.push({ item: null, piece, location, distance: Infinity });
      }
    const quality = (a, b) =>
      Number(gold(b.piece)) - Number(gold(a.piece)) ||
      b.piece.tier - a.piece.tier ||
      A.profile(b.piece).level - A.profile(a.piece).level ||
      Number(!!a.item) - Number(!!b.item) ||
      (a.item && b.item ? a.distance - b.distance : 0);
    return rows
      .map((row) => value(g, row))
      .sort((a, b) => {
        if (sortBy === 1) return a.distance - b.distance || quality(a, b);
        if (sortBy === 2) return b.dps - a.dps || b.life - a.life || quality(a, b);
        if (sortBy === 3) return b.life - a.life || b.dps - a.dps || quality(a, b);
        return quality(a, b);
      });
  }
  function open(g, u, reset = false) {
    if (reset) {
      u.source = 0;
      u.pick = get(g) || null;
      u.before = false;
    }
    u.lines = list(g, u.order, u.source);
    const old = u.lines.find((row) => row.piece === u.pick);
    if (!old) {
      u.pick = u.lines[0]?.piece || null;
      u.before = false;
    }
    return old || u.lines[0] || null;
  }
  function change(g, u, cmd, n) {
    if (!on(g)) return false;
    if (cmd === "glPick" && Number.isInteger(n) && u.lines[n]) {
      u.pick = u.lines[n].piece;
      u.before = false;
    } else if (cmd === "glStep" && u.lines.length && [1, -1].includes(n)) {
      const k = u.lines.findIndex((row) => row.piece === u.pick);
      u.pick = u.lines[(k + n + u.lines.length) % u.lines.length].piece;
      u.before = false;
    } else if (cmd === "glWear" && u.pick && [0, 1].includes(n)) u.before = !!n;
    else if (cmd === "glBody" && u.pick) u.body = !u.body;
    else if (cmd === "glSort") u.order = (u.order + 1) % sort.length;
    else if (cmd === "glFrom" && [0, 1, 2].includes(n)) u.source = n;
    else if (cmd === "glMark") return mark(g, u.pick);
    else return false;
    return true;
  }
  // A marked bounty cannot be claimed by pathing to it before settlement.
  // Use the same click path as a world label, including walls and doors.
  function route(g, u) {
    const row = u.lines.find((a) => a.piece === u.pick);
    if (!on(g) || !row?.item || row.waiting || !g.drops.includes(row.item) || row.item.gear !== u.pick)
      return null;
    if (g.hunt?.step === 2 && g.hunt.gear === u.pick) return null;
    return row.item;
  }
  return {
    labels,
    sort,
    storage,
    good,
    prefs,
    state,
    on,
    held,
    mark,
    get,
    visible,
    list,
    open,
    change,
    route,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGlean;
