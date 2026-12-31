"use strict";
// A case contains drawings only. Construction, delivery and settlement
// always stay with the receiving campaign, even on the original machine.
const FrostFolio = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const P = typeof module !== "undefined" ? require("./quaypatterns") : FrostQuayPatterns;
  const library = "frost.district.layout.v1";
  const format = "FrostHarbor.South";
  const maxBytes = 256 * 1024;
  const pages = ["draft", "saved"];
  const count = (shelf) =>
    P.families.reduce((sum, k) => sum + (shelf?.[k]?.filter(Boolean).length || 0), 0);
  const present = (list) => !!list && list.some((t) => t.at !== B.gate || t.l > 1 || t.craft);
  const same = (a, b) => a.c === b.c && a.r === b.r && a.craft === b.craft;
  const common = ["at", "k", "r", "c", "l", "priority"];
  const shape = (o, keys, others = []) =>
    o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    keys.every((k) => Object.hasOwn(o, k)) &&
    Object.keys(o).every((k) => keys.includes(k) || others.includes(k));
  function checked(list) {
    if (!Array.isArray(list) || list.length > B.ground.length) return null;
    for (const t of list) {
      if (!shape(t, common, ["craft", "permit"])) return null;
      // A residence is drawn at its base level. A household's standing
      // and right to expand cannot move to another player's ledger.
      if (t.k === 1 && (t.l !== 1 || Object.hasOwn(t, "permit"))) return null;
    }
    const plan = B.readDesign(list);
    return present(plan) ? plan : null;
  }
  function shelf(value) {
    if (!shape(value, P.families)) return null;
    for (const id of P.families) {
      const row = value[id];
      if (
        !Array.isArray(row) ||
        row.length !== P.slots ||
        row.some((item) => item !== null && (!shape(item, ["craft", "c", "r"]) || !P.good(id, item)))
      )
        return null;
    }
    // Keep the on-disk format in lockstep with the builder's own drawers.
    const raw = JSON.stringify(value);
    const clean = P.read(raw);
    return count(clean) === count(value) && count(clean) ? clean : null;
  }
  function bind(draft = null, saved = null, styles = null) {
    const page = (tiles) => {
      if (!present(tiles)) return null;
      const clean = checked(B.design(tiles));
      if (!clean) throw Error("街区图纸尚未通过核对");
      return clean;
    };
    const patterns = count(styles) ? shelf(styles) : null;
    if (count(styles) && !patterns) throw Error("请先在营造所核对收藏样式");
    return { format, version: 1, draft: page(draft), saved: page(saved), patterns };
  }
  function read(raw) {
    if (typeof raw !== "string" || !raw || raw.length > maxBytes) return null;
    try {
      const o = JSON.parse(raw);
      if (
        !shape(o, ["format", "version", "draft", "saved", "patterns"]) ||
        o.format !== format ||
        o.version !== 1
      )
        return null;
      const next = { format, version: 1, draft: null, saved: null, patterns: null };
      for (const k of pages) {
        if (o[k] === null) continue;
        const plan = checked(o[k]);
        if (!plan) return null;
        next[k] = plan;
      }
      if (o.patterns !== null) {
        next.patterns = shelf(o.patterns);
        if (!next.patterns) return null;
      }
      return next.draft || next.saved || next.patterns ? next : null;
    } catch {
      return null;
    }
  }
  function encode(book) {
    const raw = JSON.stringify(book);
    const value = read(raw);
    return value ? JSON.stringify(value) : null;
  }
  function details(list) {
    let buildings = 0,
      homes = 0,
      rooms = 0,
      items = 0,
      signs = 0,
      frames = 0;
    for (const t of list || []) {
      if (t.at !== B.gate) buildings++;
      if (B.architect.pattern(t.craft)) signs++;
      if (t.k !== 1) continue;
      homes++;
      const p = B.architect.room(t.craft);
      if (p) {
        rooms++;
        items += p.items.length;
        if (p.look[4] >= 4 && p.look[4] < 10) frames++;
      }
    }
    return { buildings, homes, rooms, items, signs, frames };
  }
  // Do not simulate the proposed town. Price the very operations that
  // will enter undo history, on top of the current, unpaid drawing.
  function preview(s, history, list) {
    const prior = history.flat();
    const base = B.quote(s, prior);
    if (base.error || !list) return null;
    const draft = B.applyDesign(base.tiles, list, s.buildings[0].level);
    if (!draft) return null;
    const { ops, skipped } = draft;
    const fresh = B.quote(s, prior.concat(ops));
    const placed = new Set(ops.map((o) => o.at));
    return { ops, skipped, placed, bill: fresh, added: placed.size, error: fresh.error };
  }
  // Preserve the requested slot on an empty desk. Only after reserving
  // all such slots may a conflicting design move to another empty one.
  // Exact replacement affects occupied source slots, never empty ones.
  function combine(existing, incoming, replace = false) {
    const next = P.read(JSON.stringify(existing));
    const src = shelf(incoming);
    let added = 0,
      skipped = 0,
      overwritten = 0,
      kept = 0;
    if (!src) return null;
    for (const k of P.families) {
      const row = next[k],
        pending = [];
      for (const [i, t] of src[k].entries()) {
        if (!t) continue;
        if (row[i] && same(row[i], t)) {
          kept++;
          continue;
        }
        if (!replace && row.some((v) => v && same(v, t))) {
          kept++;
          continue;
        }
        if (row[i] && !replace) {
          pending.push(t);
          continue;
        }
        if (row[i]) overwritten++;
        else added++;
        row[i] = t;
      }
      for (const t of pending) {
        if (row.some((v) => v && same(v, t))) {
          kept++;
          continue;
        }
        const slot = row.indexOf(null);
        if (slot === -1) skipped++;
        else {
          row[slot] = t;
          added++;
        }
      }
    }
    return { next, added, skipped, overwritten, kept };
  }
  // Each explicit save changes a single local key. A second game window
  // or a failed write cannot silently overwrite the previewed data.
  function store(storage, key, before, value) {
    if (key !== library && key !== P.shelf) return false;
    try {
      const clean = key === library ? checked(value) : shelf(value);
      if (!clean || storage.getItem(key) !== before) return false;
      storage.setItem(key, JSON.stringify(clean));
      return true;
    } catch {
      return false;
    }
  }
  // A touched footprint always travels together. The bridgehead is the
  // sole fixed piece of ground. A moved gate is a paid arch on a new road.
  function cut(list, a, b) {
    if (
      !list ||
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 ||
      b < 0 ||
      a >= B.size ||
      b >= B.size
    )
      return null;
    const [u, v] = B.xy(a),
      [x, z] = B.xy(b);
    const chosen = list.filter(
      (t) =>
        t.at !== B.gate &&
        B.footprint(t.at, t.k, t.r).some((i) => {
          const [ix, iz] = B.xy(i);
          return (
            ix >= Math.min(x, u) && ix <= Math.max(x, u) && iz >= Math.min(z, v) && iz <= Math.max(z, v)
          );
        })
    );
    if (!chosen.length) return null;
    const slots = chosen.flatMap((t) => B.footprint(t.at, t.k, t.r).map(B.xy));
    const xs = slots.map(([x]) => x),
      zs = slots.map(([, z]) => z);
    const left = Math.min(...xs),
      top = Math.min(...zs);
    const width = Math.max(...xs) + 1 - left,
      height = Math.max(...zs) + 1 - top;
    return { chosen, left, top, width, height };
  }
  function place(block, x, z, turn) {
    if (!block || ![x, z, turn].every(Number.isInteger)) return null;
    const r = ((turn % 4) + 4) % 4;
    const width = r % 2 ? block.height : block.width,
      height = r % 2 ? block.width : block.height;
    if (width > B.width || height > B.height) return null;
    const left = Math.min(B.width - width, Math.max(0, x));
    const top = Math.min(B.height - height, Math.max(0, z));
    const tiles = block.chosen.map((t) => {
      const [a, b] = B.xy(t.at);
      let dx = a - block.left,
        dz = b - block.top;
      let [w, h] = B.sizeOf(t.k, t.r);
      for (let i = 0; i < r; i++) {
        // Three's positive yaw takes the south-facing door to the east.
        [dx, dz] = [dz, (i % 2 ? block.height : block.width) - dx - w];
        [w, h] = [h, w];
      }
      return { ...t, at: B.index(left + dx, top + dz), r: B.curtain.fort(t) ? 0 : (t.r + r) % 4 };
    });
    const bad = new Set();
    let reason = "";
    for (const t of tiles) {
      const covered = B.footprint(t.at, t.k, t.r);
      if (!covered.length || covered.some((i) => !B.land(i))) reason = "有建筑伸出海堤";
      else if (covered.includes(B.gate)) reason = "请避开桥头";
      else if (B.types[t.k].waterfront && !covered.some((i) => B.options[i].length < 4))
        reason = B.types[t.k].name + "需要靠海";
      else continue;
      bad.add(t.at);
    }
    const sheet = reason ? null : checked(B.design(B.initial().tiles).concat(tiles));
    return {
      left,
      top,
      width,
      height,
      r,
      tiles,
      sheet,
      bad,
      reason: reason || (!sheet ? "请调整选区" : ""),
    };
  }
  return {
    cut,
    place,
    format,
    maxBytes,
    library,
    bind,
    read,
    encode,
    pages,
    present,
    details,
    preview,
    combine,
    count,
    store,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFolio;
