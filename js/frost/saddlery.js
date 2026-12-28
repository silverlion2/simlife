"use strict";
// One curing frame and one sealed crate at the gatehouse. The day counter
// already advances on live and offline deliveries. No pending timer can
// mint a second item when the city reopens or a save is loaded.
const FrostSaddlery = (() => {
  const cap = 999999999;
  const int = (n, top = cap) => Number.isInteger(n) && n >= 0 && n <= top;
  const civic = () => typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const arsenal = () => typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const guards = (s) => (typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance).muster(s);
  const costs = Object.freeze({ cloth: 2, jar: 1, iron: 2, resin: 1 });
  const title = "侧鳞披膊";
  const worn = (s) => s.equip?.[5]?.imprint?.rivet === true;
  const issued = (s) => s.civic?.saddlery?.issued === true;
  const fresh = () => ({ job: null, issued: false });
  const tickets = new WeakMap();
  function valid(s) {
    const c = s.civic, q = c?.saddlery;
    if (q == null) return !worn(s) && !(Array.isArray(s.bag) && s.bag.some((i) => i?.imprint?.rivet));
    if (!c.open || !int(c.day) || typeof q !== "object" || Array.isArray(q) ||
        Object.keys(q).length !== 2 || typeof q.issued !== "boolean" || (q.issued && !c.day)) return false;
    const j = q.job;
    // A frame with no duration holds a detached, already cured pair.
    return j === null || (!!j && typeof j === "object" && !Array.isArray(j) &&
      Object.keys(j).length === 2 && int(j.start, c.day) && int(j.days, 2) &&
      j.start + j.days <= cap && !!(j.start + j.days));
  }
  function progress(c) {
    const job = c.saddlery?.job;
    if (!job) return null;
    const due = job.start + job.days;
    return { due, days: job.days, left: Math.max(0, due - c.day), ready: c.day >= due };
  }
  function quote(g) {
    const s = g.s, c = s.civic;
    if (!g.town || g.result || !c?.open || !valid(s) || !int(c.day)) return null;
    const frame = progress(c);
    const piece = s.equip[5];
    if (piece?.slot !== 5 || !arsenal().validItem(piece)) return null;
    const smith = s.buildings.some((b) => b.type === 1);
    const days = frame?.days ?? (civic().roster(s).level(12) ? 1 : 2);
    const bill = {
      cloth: c.goods[3], jar: c.goods[5], iron: s.stock[1], resin: s.company.loot[0],
    };
    const paid = Object.keys(bill).every((k) => int(bill[k]) && bill[k] >= costs[k]);
    const crew = guards(s);
    const reserved = issued(s);
    const attached = worn(s);
    // Lock the term and recipient, not the running stock totals. A new
    // delivery does not invalidate the terms. Consumption still requires
    // every material at the instant the order is placed.
    const ticket = Object.freeze({});
    tickets.set(ticket, { g, s, piece, stock: c.saddlery, stamp: JSON.stringify([c.day, days, c.saddlery, piece, crew]) });
    return {
      bill, smith, days, crew, frame, attached, reserved, ticket,
      order: smith && !frame && paid && !(reserved && attached) && c.day + days <= cap,
      fit: !!frame?.ready && !attached,
      pick: !frame && attached && c.day > 0,
      issue: !!frame?.ready && !reserved && crew > 0,
      return: !frame && reserved,
    };
  }
  function perform(g, action, ticket) {
    const signed = tickets.get(ticket);
    if (!signed || signed.g !== g || signed.s !== g.s || signed.piece !== g.s.equip[5] ||
        signed.stock !== g.s.civic.saddlery) return false;
    const q = quote(g);
    if (!q || signed.stamp !== tickets.get(q.ticket).stamp || q[action] !== true) return false;
    tickets.delete(ticket);
    const s = g.s, c = s.civic;
    const stock = c.saddlery ?? fresh();
    // Use a new record on every transfer. A planning snapshot or an
    // offline receipt can never share a mutable bench with the live town.
    const loose = () => ({ start: c.day, days: 0 });
    if (action === "order") {
      c.goods[3] -= costs.cloth;
      c.goods[5] -= costs.jar;
      s.stock[1] -= costs.iron;
      s.company.loot[0] -= costs.resin;
      c.saddlery = { ...stock, job: { start: c.day, days: q.days } };
    } else if (action === "fit" || action === "pick") {
      const a = arsenal(), item = s.equip[5];
      const next = { ...a.profile(item), forged: true };
      if (action === "fit") next.rivet = true;
      else delete next.rivet;
      if (!a.validItem({ ...item, imprint: next })) return false;
      item.imprint = next;
      c.saddlery = { ...stock, job: action === "pick" ? loose() : null };
    } else if (action === "issue") {
      c.saddlery = { issued: true, job: null };
    } else if (action === "return") {
      c.saddlery = { issued: false, job: loose() };
    } else return false;
    return true;
  }
  // Project the source into the hero's local frame, never into the
  // camera. Both lames cover a sixty-degree sector around the arm. An
  // oblique shot receives less protection as it nears the exposed edge.
  function deflection(hero, origin) {
    if (!origin) return null;
    const dx = origin.x - hero.x, dz = origin.z - hero.z, r = Math.hypot(dx, dz);
    if (!Number.isFinite(r) || r < 1e-6 || !Number.isFinite(hero.angle)) return null;
    const { sin, cos } = Math;
    const front = (dx * sin(hero.angle) + dz * cos(hero.angle)) / r;
    if (Math.abs(front) > 0.5 + 1e-10) return null;
    const side = dx * cos(hero.angle) - dz * sin(hero.angle) > 0 ? 1 : -1;
    return { side, rate: 0.32 * (1 - 2 * front * front) };
  }
  function engage(g, origin, source, manual, passive, damage) {
    if (source !== "missile" || passive || manual !== 1 || origin?.board || damage < 2 || !worn(g.s))
      return damage;
    const hit = deflection(g.h, origin);
    if (!hit) return damage;
    const saved = Math.min(damage - 1, Math.round(damage * hit.rate));
    if (!saved) return damage;
    // A single reaction drives both the moving plate and the floating
    // shoulder receipt. The cuirass journal only tallies melee padding.
    g.h.rivet = { side: hit.side, at: g.time };
    g.emit("padding", { zone: 3, saved, rivet: hit.side });
    return damage - saved;
  }
  // Called once by the gate watch upon entry to a real siege. An empty
  // watch or a practice drill never opens the crate.
  function deploy(g) {
    if (g.zone !== 5 || g.practice || !issued(g.s) || !guards(g.s) || !valid(g.s)) return false;
    g.s.civic.saddlery = { ...g.s.civic.saddlery, issued: false };
    return true;
  }
  return { valid, issued, deploy, guards, title, costs, worn, progress, quote, perform, deflection, engage };
})();
if (typeof module !== "undefined") module.exports = FrostSaddlery;
