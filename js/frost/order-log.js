"use strict";
// Keep player settings, active inputs and actor references out of saves.
// The clock belongs to the same per-encounter trace used by the journal.
const FrostOrderLog = (() => {
  const live = new WeakMap();
  const fields = ["raised", "dodged", "potions", "signals"];
  const keys = [...fields, "taken", "last"];
  function empty() {
    return { ms: [0, 0, 0, 0], raised: 0, dodged: 0, potions: 0, signals: 0, taken: 0, last: 0 };
  }
  const time = (g) => Math.round(g.time * 1000);
  const total = (r) => r.ms.reduce((a, b) => a + b, 0);
  function join(g, session) {
    const o = live.get(g.trace) || { past: empty() };
    o.start = time(g);
    o.session = session;
    live.set(g.trace, o);
  }
  // Differences of adjacent journal timestamps telescope. Switching modes
  // often at a fractional frame rate cannot accumulate rounding error.
  function accrue(g, o, row) {
    if (o.session) row.ms[o.session.options.mode] += Math.max(0, time(g) - o.start);
  }
  function switchMode(g) {
    const o = live.get(g.trace);
    if (!o?.session) return;
    accrue(g, o, o.past);
    o.start = time(g);
  }
  function add(row, s) {
    if (s) for (const k of fields) row[k] += s[k];
  }
  function handover(g) {
    const o = live.get(g.trace);
    if (!o?.session) return;
    accrue(g, o, o.past);
    add(o.past, o.session);
    o.past.taken++;
    o.past.last = time(g);
    o.session = null;
  }
  function receipt(g) {
    const o = live.get(g.trace);
    if (!o) return;
    const row = { ...o.past, ms: o.past.ms.slice() };
    accrue(g, o, row);
    add(row, o.session);
    return total(row) > 0 ? row : undefined;
  }
  function valid(row, mode, elapsed) {
    if (
      !row ||
      mode !== 0 ||
      !Number.isSafeInteger(elapsed) ||
      !Array.isArray(row.ms) ||
      row.ms.length !== 4 ||
      Object.keys(row).length !== keys.length + 1
    )
      return false;
    const ok = (n) => Number.isSafeInteger(n) && n >= 0;
    for (let i = 0; i < 4; i++) if (!ok(row.ms[i])) return false;
    if (!keys.every((k) => Object.hasOwn(row, k) && ok(row[k]))) return false;
    if (!row.taken && row.last !== 0) return false;
    return (
      row.last <= elapsed &&
      total(row) > 0 &&
      total(row) <= elapsed &&
      fields.every((k) => row[k] <= elapsed + 1)
    );
  }
  return { join, switchMode, handover, receipt, valid, total };
})();
if (typeof module !== "undefined") module.exports = FrostOrderLog;
