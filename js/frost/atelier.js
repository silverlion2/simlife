"use strict";
// The drawing desk owns a bounded edit history, not a second building.
// A transferable drawing deliberately omits orientation, site, trade,
// residents, staff, level, inventory and every production field.
const FrostAtelier = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const shelf = 3;
  const historyLimit = 32;
  const sessions = new WeakMap();
  const lastEdit = new WeakMap();

  const id = (value, max = 3) => Number.isInteger(value) && value >= 0 && value <= max;
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function vector(a, n, check) {
    if (!Array.isArray(a) || a.length !== n || Object.keys(a).length !== n) return false;
    for (let i = 0; i < n; i++) if (!has(a, i) || !check(a[i])) return false;
    return true;
  }
  // joinery = ridge, facing, glazing, city arms, metal edging. The
  // original kit is represented by an absent field in both directions.
  const validJoinery = (a) => a === undefined || vector(a, 5, id);
  function drawing(q) {
    return (
      !!q &&
      typeof q === "object" &&
      !Array.isArray(q) &&
      has(q, "skin") &&
      id(q.skin) &&
      has(q, "style") &&
      id(q.style, 2) &&
      has(q, "ornament") &&
      id(q.ornament) &&
      Object.keys(q).length === (has(q, "joinery") ? 4 : 3) &&
      validJoinery(q.joinery)
    );
  }
  function valid(s) {
    return (
      Array.isArray(s?.buildings) &&
      s.buildings.every((b) => b && validJoinery(b.joinery)) &&
      (s.folios === undefined || vector(s.folios, shelf, (q) => q === null || drawing(q)))
    );
  }
  /** @returns {[number,number,number,number,number] | undefined} */
  function cut(a) {
    if (!a?.some(Boolean)) return undefined;
    return [a[0], a[1], a[2], a[3], a[4]];
  }
  function copy(b) {
    const joinery = cut(b.joinery);
    return { skin: b.skin, style: b.style, ornament: b.ornament ?? 0, ...(joinery ? { joinery } : {}) };
  }
  function snapshot(b, turn = b.turn) {
    const plan = copy(b);
    if (plan.joinery) Object.freeze(plan.joinery);
    return Object.freeze({ ...plan, turn });
  }
  function matches(a, b) {
    if (!a || !b || a.skin !== b.skin || a.style !== b.style || (a.ornament ?? 0) !== (b.ornament ?? 0))
      return false;
    for (let i = 0; i < 5; i++) if ((a.joinery?.[i] ?? 0) !== (b.joinery?.[i] ?? 0)) return false;
    return true;
  }
  const same = (a, b) => matches(a, b) && a.turn === b.turn;

  // The owner and target identity are deliberately kept out of the
  // transferable plan. Swapping lots, demolishing and rebuilding on the
  // same site or changing save slots invalidates an old open editor.
  function open(g, site, newPlan) {
    if (!g?.town || g.result || !id(site, C.plots.length - 1) || C.plots[site].need > g.hall) return null;
    const target = g.s.buildings.find((b) => b.site === site);
    if (target ? newPlan !== undefined : !newPlan || !id(newPlan.type, 14) || !newPlan.type) return null;
    const base = target ?? newPlan;
    if (
      !id(base.style, 2) ||
      !id(base.skin) ||
      !id(base.turn) ||
      (base.ornament !== undefined && !id(base.ornament)) ||
      !validJoinery(base.joinery)
    )
      return null;
    const before = snapshot(base);
    const memory = target && lastEdit.get(target);
    const previous = memory && same(memory.after, before) ? memory.before : null;
    const trail = { stack: [before], at: 0, site };
    const desk = Object.freeze({
      get site() {
        return trail.site;
      },
      type: base.type,
      existing: !!target,
      before,
      previous,
      get current() {
        return trail.stack[trail.at];
      },
      get canUndo() {
        return trail.at > 0;
      },
      get canRedo() {
        return trail.at + 1 < trail.stack.length;
      },
      get changed() {
        return !same(trail.stack[trail.at], before);
      },
    });
    sessions.set(desk, { owner: g, save: g.s, target, trail });
    return desk;
  }
  function active(desk) {
    const session = sessions.get(desk);
    if (!session) return null;
    const { owner: g, save, target } = session;
    if (!g.town || g.result || g.s !== save || C.plots[desk.site].need > g.hall) return null;
    if (save.buildings.find((b) => b.site === desk.site) !== target) return null;
    if (target && (target.type !== desk.type || !same(target, desk.before))) return null;
    return session;
  }
  function close(desk) {
    sessions.delete(desk);
  }
  // Only an unbuilt house can be tried on another vacant plot. Switching
  // sites carries the same draft, undo stack and unfiled custom parts.
  // Renovations can never relocate a building as a side effect of saving.
  function place(desk, site) {
    const session = active(desk);
    if (!session || session.target || site === desk.site || !id(site, C.plots.length - 1)) return false;
    const { owner, save, trail } = session;
    if (C.plots[site].need > owner.hall || save.buildings.some((b) => b.site === site)) return false;
    trail.site = site;
    return true;
  }
  function push(desk, next) {
    const session = active(desk);
    if (!session || same(next, desk.current)) return false;
    const trail = session.trail;
    trail.stack.length = trail.at + 1;
    trail.stack.push(next);
    if (trail.stack.length > historyLimit + 1) trail.stack.shift();
    trail.at = trail.stack.length - 1;
    return true;
  }
  function undo(desk, redo = false) {
    const session = active(desk);
    if (!session || !(redo ? desk.canRedo : desk.canUndo)) return false;
    session.trail.at += redo ? 1 : -1;
    return true;
  }
  function reset(desk, previous = false) {
    const appearance = previous ? desk?.previous : desk?.before;
    return !!appearance && push(desk, appearance);
  }
  function change(desk, field, value) {
    if (!active(desk)) return false;
    const now = desk.current;
    if (field === "turn") {
      if (value !== 1 && value !== -1) return false;
      return push(desk, snapshot(now, (now.turn + 4 + value) % 4));
    }
    if (!id(value, field === "style" ? 2 : 3)) return false;
    if (field === "skin" || field === "style" || field === "ornament")
      return push(desk, snapshot({ ...now, [field]: value }));
    if (!id(field, 4)) return false;
    const joinery = cut(now.joinery) ?? [0, 0, 0, 0, 0];
    joinery[field] = value;
    return push(desk, snapshot({ ...now, joinery }));
  }
  // A drawing carries no absolute compass direction. A shop on the
  // opposite quay keeps facing its own street.
  function apply(desk, q) {
    return !!active(desk) && drawing(q) && push(desk, snapshot(q, desk.current.turn));
  }
  function folio(desk, i) {
    const q = id(i, shelf - 1) && active(desk)?.save.folios?.[i];
    return drawing(q) ? copy(q) : null;
  }
  // The caller supplies the drawing visible when the overwrite/erase
  // prompt opened. Never silently replace a more recently filed one.
  function file(desk, i, expected = null, erase = false) {
    const session = active(desk);
    if (!session || !id(i, shelf - 1)) return false;
    const s = session.save;
    const current = s.folios?.[i] ?? null;
    if (current ? !drawing(expected) || !matches(current, expected) : expected !== null || erase)
      return false;
    const next = erase ? null : copy(desk.current);
    if (matches(current, next)) return false;
    const folios = s.folios?.slice() ?? Array(shelf).fill(null);
    folios[i] = next;
    if (folios.some(Boolean)) s.folios = folios;
    else delete s.folios;
    return true;
  }
  // Produce a transient studio model with live level and civic standing.
  // Resetting the joinery must not retain the old property's value.
  function model(desk, original = false) {
    const session = active(desk);
    if (!session) return null;
    const b = session.target;
    const appearance = original ? desk.before : desk.current;
    return {
      site: desk.site,
      type: desk.type,
      level: b?.level ?? 1,
      standing: b?.standing,
      ...copy(appearance),
      turn: appearance.turn,
    };
  }
  function commit(g, desk) {
    const session = active(desk);
    if (!session || g !== session.owner) return false;
    const b = session.target,
      appearance = desk.current;
    if (!b) {
      // World.build remains the sole purchase and opening transaction.
      if (!g.build(desk.site, { type: desk.type, ...copy(appearance), turn: appearance.turn })) return false;
    } else if (desk.changed) {
      b.skin = appearance.skin;
      b.style = appearance.style;
      b.turn = appearance.turn;
      if (b.ornament !== undefined || appearance.ornament) b.ornament = appearance.ornament;
      const finish = cut(appearance.joinery);
      if (finish) b.joinery = finish;
      else delete b.joinery;
      lastEdit.set(b, { before: desk.before, after: appearance });
    }
    close(desk);
    return true;
  }
  return {
    shelf,
    validJoinery,
    valid,
    cut,
    open,
    close,
    place,
    matches,
    undo,
    reset,
    change,
    apply,
    folio,
    file,
    model,
    commit,
  };
})();
if (typeof module !== "undefined") module.exports = FrostAtelier;
