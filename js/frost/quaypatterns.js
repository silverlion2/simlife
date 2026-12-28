"use strict";
// Design drawers hold visual choices only. The selected building, stock,
// residents, and workshop levels always come from the current live draft.
const FrostQuayPatterns = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const A = B.architect;
  const families = Object.keys(A.families);
  const editable = (k) => (k === 10 ? "court" : A.family(k));
  const slots = 4;
  const shelf = "frost.quay.patterns.v1";
  const prime = (id, n = 0) => {
    const [, craft, c] = A.families[id].designs[n];
    return { craft, c, r: 0 };
  };
  const good = (id, t) =>
    !!t &&
    t.craft !== undefined &&
    A.valid(A.families[id].k, t.craft) &&
    Number.isInteger(t.c) &&
    t.c >= 0 &&
    t.c < B.colors.length &&
    Number.isInteger(t.r) &&
    t.r >= 0 &&
    t.r <= (["court", "house"].includes(id) ? 3 : 0);
  function read(raw) {
    let v;
    if (typeof raw === "string" && raw.length <= 4096) {
      try {
        v = JSON.parse(raw);
      } catch {}
    }
    return Object.fromEntries(
      families.map((id) => [
        id,
        Array.from({ length: slots }, (_, i) => {
          const t = v?.[id]?.[i];
          return good(id, t) ? { craft: t.craft, c: t.c, r: t.r } : null;
        }),
      ])
    );
  }
  function begin(d) {
    const tile = d.net.cells[d.selected],
      brush = d.mode === "stamp";
    const id = brush ? d.brush : editable(tile?.k) || (d.mode === "place" && A.family(d.k)) || "house";
    const pages = (d.patterns ??= Object.fromEntries(families.map((g) => [g, prime(g)])));
    if (brush) pages[id] = { craft: d.craft, c: d.color, r: d.r };
    else if (tile && editable(tile.k))
      pages[id] = {
        craft: tile.craft || (id === "house" || tile.k === 10 ? prime(id).craft : A.empty),
        c: tile.c,
        r: ["house", "court"].includes(id) ? tile.r : 0,
      };
    return { id, pages, undo: [], redo: [], target: tile?.at ?? -1, message: "", slot: -1, replace: false };
  }
  const same = (a, b) => a.craft === b.craft && a.r === b.r && a.c === b.c;
  function edit(s, id, next) {
    if (!families.includes(id) || !good(id, next)) return;
    const page = s.pages[id];
    if (!same(page, next)) {
      s.undo.push({ id, page });
      if (s.undo.length > 80) s.undo.shift();
      s.redo.length = 0;
      s.pages[id] = { ...next };
    }
    s.id = id;
    s.replace = false;
  }
  function recall(s, backwards) {
    const page = (backwards ? s.undo : s.redo).pop();
    if (!page) return;
    (backwards ? s.redo : s.undo).push({ id: page.id, page: s.pages[page.id] });
    s.id = page.id;
    s.pages[page.id] = page.page;
    s.replace = false;
  }
  function target(d) {
    const s = d.studio,
      t = d.net.cells[s.target];
    return t && editable(t.k) === s.id ? t : null;
  }
  function finish(t, page, reset = false) {
    return {
      op: "finish",
      at: t.at,
      k: t.k,
      c: reset ? B.types[t.k].dye : page.c,
      craft: reset ? null : page.craft,
      r: !reset && [1, 10, 21].includes(t.k) ? page.r : t.r,
    };
  }
  function lot(d) {
    const s = d.studio,
      t = target(d);
    // A gate carries a street pattern beneath its arches. It is the road
    // being edited here, so show its surface with the gate removed.
    return {
      at: B.gate + B.width,
      h: 5,
      l: 1,
      k: A.families[s.id].k,
      priority: 1,
      risk: 0,
      ...t,
      ...s.pages[s.id],
      ...(t?.k === B.curtain.gate && { k: 0 }),
      ...(t?.k === 10 && { k: 21, l: 2 }),
    };
  }
  function stamp(d, at) {
    const id = d.brush,
      from = d.drag?.road ? d.drag.start : at;
    const page = { craft: d.craft, r: d.r, c: d.color };
    const cells = d.net.cells;
    const ops = [],
      marks = [],
      seen = new Set();
    let subject = null,
      error = "",
      label = "",
      created = 0,
      kept = 0;
    const cover = () => {
      if (!B.land(from) || !B.land(at)) return [];
      if (id === "street") return B.stroke(d.q.tiles, from, at);
      const [a, b] = B.xy(from),
        [x, y] = B.xy(at);
      const cover = [];
      for (let j = Math.min(b, y); j <= Math.max(b, y); j++)
        for (let i = Math.min(a, x); i <= Math.max(a, x); i++) {
          const where = B.index(i, j);
          if (B.land(where)) cover.push(where);
        }
      return cover;
    };
    for (const pos of cover()) {
      const tile = cells[pos];
      if (!tile && id !== "yard") {
        const action = { ...B.place(pos, A.families[id].k, page.r, page.c), craft: page.craft };
        ops.push(action);
        marks.push(pos);
        created++;
        if (pos === at) subject = { ...action, l: 1, h: 0, risk: 0, priority: 1 };
      } else if (tile && (A.family(tile.k) === id || (id === "court" && tile.k === 10 && from === at))) {
        if (seen.has(tile.at)) continue;
        seen.add(tile.at);
        const action = finish(tile, page);
        marks.push(...B.footprint(tile.at, tile.k, tile.r));
        if (!same(action, tile)) ops.push(action);
      } else kept++;
    }
    if (!marks.length) {
      marks.push(at);
      error =
        id === "street" ? "无法在这里铺路" : id === "yard" ? "请选已有的工坊或公共建筑" : "保留原有建筑";
    } else {
      label = ops.length
        ? [
            created ? "新建 " + created : "",
            ops.length > created ? "改造 " + (ops.length - created) : "",
            kept ? "跳过 " + kept + " 格" : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "已经是这套样式";
      if (created) {
        const [timber, iron, , , gold] = B.types[A.families[id].k].cost;
        label +=
          "　木 " + timber * created + (iron ? " 铁 " + iron * created : "") + " 金 " + gold * created;
      }
    }
    return { ops, marks, error, subject, label };
  }
  return { families, slots, shelf, read, good, prime, begin, edit, recall, target, finish, lot, stamp };
})();
if (typeof module !== "undefined") module.exports = FrostQuayPatterns;
