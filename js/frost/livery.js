"use strict";
// A look belongs to the knight, never to a physical item. Only the drawing
// code consumes the projection. An outfit has no equipment IDs, affixes,
// stones, plans, unlock flags or inventory references to restore.
const FrostLivery = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const count = 3;
  const pair = (slot) => slot === 0 || slot === 9;
  const ok = (n, high) => Number.isInteger(n) && n >= 0 && n <= high;
  const nameOK = (name) =>
    typeof name === "string" && name === name.trim() && /^[\u3400-\u9fffA-Za-z0-9 ·_-]{1,10}$/u.test(name);
  // The first eight pigments are shared with individual smith finishes.
  // Every other vat is earned by clearing its region for the first time.
  const palette = [
    ...A.dyes,
    ["翠苔", 0x31503a, 0xe3bd69, 0x76ffac, 0x14402c],
    ["熔釉", 0x492534, 0xff8840, 0xff5231, 0x9f2213],
    ["月魄", 0x9cbcdc, 0xbaf3ff, 0x66faff, 0x283c8b],
    ["潮珠", 0x12566a, 0xecabd8, 0x44ffdd, 0x352158],
    ["玄曜", 0x1d192a, 0xffd454, 0xffa931, 0x211838],
  ];
  // The small inventory atlas has one row per standard smith finish.
  const atlas = [5, 2, 4, 1, 3];
  const dyes = A.dyes.length;
  // Regional motifs double as the actual stitch patterns on the cape.
  // Each path occupies a 32 by 32 square with its fold facing downwards.
  const borders = [
    ["原绣", ""],
    [
      "船锚",
      "M16 2a4 4 0 1 0 .1 0M16 10V28M8 13H24 M3 17Q4 26 16 29Q28 26 29 17 M2 22L3 17L8 20 M24 20L29 17L30 22",
    ],
    [
      "鸢羽",
      "M16 30V15 M11 12L16 6L21 12L16 19Z M16 26Q4 21 2 5L9 12L10 18L5 14 M16 26Q28 21 30 5L23 12L22 18L27 14",
    ],
    ["鹿角", "M16 30L11 21L16 12L21 21Z M13 21L5 14L2 5 M5 14L9 12L10 3 M19 21L27 14L30 5 M27 14L23 12L22 3"],
    [
      "烬火",
      "M16 30C-3 25 6 15 7 11Q9 19 13 15Q11 8 17 2Q15 12 24 16Q26 14 26 10Q34 24 16 30Z M16 30Q9 25 17 18Q23 25 16 30",
    ],
    [
      "霜棱",
      "M16 1V31M3 8L29 24M29 8L3 24M11 5L16 10L21 5M11 27L16 22L21 27 M4 15L11 13L9 6M28 17L21 19L23 26M28 15L21 13L23 6M4 17L11 19L9 26",
    ],
    [
      "潮翼",
      "M16 30L12 16L16 9L20 16Z M16 25L3 17L2 3L9 7L10 16L3 12 M16 25L29 17L30 3L23 7L22 16L29 12 M10 16L13 18 M22 16L19 18",
    ],
    [
      "日轮",
      "M16 1L19 7L26 6L25 13L31 16L25 19L26 26L19 25L16 31L13 25L6 26L7 19L1 16L7 13L6 6L13 7Z M16 9a7 7 0 1 1-.1 0 M16 11V16L20 18",
    ],
  ];
  // A cut is selected separately from its palette. Visible hands retain the
  // real weapon and guard profile, even when a carried plan swaps both.
  const recipes = [
    {
      name: "霜港仪卫",
      zone: -1,
      tones: [1, 4, 1, 1],
      accents: [4, 6, 10],
      secondary: 4,
      skins: [-1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0],
      finish: 1,
      weave: 1,
    },
    {
      name: "赤帆游侠",
      zone: -1,
      tones: [3, 2, 2, 3],
      accents: [1, 2, 7, 11],
      secondary: 2,
      skins: [-1, 2, 1, 0, 1, 2, 1, 1, 1, -1, 1, 2],
      finish: 3,
      weave: 2,
    },
    {
      name: "苔林巡守",
      zone: 0,
      tones: [8, 8, 8, 8],
      accents: [0, 5, 7, 9],
      secondary: 5,
      skins: [-1, 2, 2, 0, 2, 1, 2, 2, 1, -1, 1, 1],
      finish: 2,
      weave: 2,
    },
    {
      name: "烬炉执火",
      zone: 1,
      tones: [9, 9, 9, 9],
      accents: [0, 3, 4, 6],
      secondary: 3,
      skins: [-1, 1, 0, 1, 2, 1, 1, 0, 2, -1, 2, 1],
      finish: 3,
      weave: 3,
    },
    {
      name: "冰庭雪翎",
      zone: 2,
      tones: [10, 10, 10, 10],
      accents: [1, 6, 7, 11],
      secondary: 1,
      skins: [-1, 0, 1, 2, 1, 2, 2, 2, 2, -1, 0, 2],
      finish: 1,
      weave: 4,
    },
    {
      name: "深海珠鳞",
      zone: 3,
      tones: [11, 11, 11, 11],
      accents: [1, 7, 9, 10],
      secondary: 6,
      skins: [-1, 2, 2, 2, 1, 2, 1, 1, 1, -1, 1, 2],
      finish: 4,
      weave: 1,
    },
    {
      name: "蚀日卫冕",
      zone: 4,
      tones: [12, 12, 12, 12],
      accents: [2, 5, 7, 10],
      secondary: 3,
      skins: [-1, 1, 1, 1, 2, 0, 0, 0, 0, -1, 2, 0],
      finish: 4,
      weave: 3,
    },
  ];
  const cleared = (s, zone) =>
    zone === -1 ||
    (ok(zone, 4) && (zone === 4 ? s.saga?.wins : zone === 3 ? s.tide?.kills : s.wins?.[zone]) > 0);
  const unlocked = (s, id) => ok(id, recipes.length - 1) && cleared(s, recipes[id].zone);
  const pigment = (s, id) => ok(id, palette.length - 1) && (id < dyes || cleared(s, id - dyes));
  const stitches = (s, id) => id === 0 || (Number.isInteger(id) && unlocked(s, id - 1));
  const list = (a, n, f) => Array.isArray(a) && a.length === n && Array.from(a).every(f);
  const keys = (v, n) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === n;
  function validPart(s, p, j) {
    return (
      p === null ||
      !!(
        keys(p, 7) &&
        (p.skin === -1 || (!pair(j) && ok(p.skin, A.names[j].length - 1))) &&
        ok(p.polish, A.surface(j).length - 1) &&
        pigment(s, p.dye) &&
        pigment(s, p.edge) &&
        pigment(s, p.cloth) &&
        pigment(s, p.gem) &&
        (p.hem === 0 || (j === 8 && stitches(s, p.hem)))
      )
    );
  }
  // A page may recall these five choices once, when explicitly worn.
  // It can never replace a face, a reward flag or a campaign value. There
  // is no ongoing override: a later direct edit always wins.
  const portrait = () => typeof module !== "undefined" ? require("./likeness") : FrostLikeness;
  const glass = () => typeof module !== "undefined" ? require("./prism") : FrostPrism;
  const paintFields = ["helm", "paint", "ink", "side"];
  function memory(s) {
    const look = portrait().read(s);
    return {
      helm: look.helm,
      paint: look.paint ?? 0,
      ink: look.ink ?? 0,
      side: look.side ?? 0,
      mantle: s.prism?.mantle ?? 0,
    };
  }
  // These are the same three victories/perfect runs used by the actual
  // mirror pedestal. Reject sparse arrays, truthy strings or an injected
  // perfect flag even if a caller supplies an untrusted draft directly.
  function validMemory(s, v) {
    const p = s.prism;
    return !!(
      keys(v, 5) && Object.hasOwn(v, "mantle") &&
      paintFields.every((k) => Object.hasOwn(v, k) && portrait().value(k, v[k])) &&
      unlocked(s, v.paint) && (v.paint || (!v.ink && !v.side)) &&
      list(p?.wins, 3, n => ok(n,1e9)) &&
      list(p.perfect, 3, (v,i) => typeof v === "boolean" && (!v || p.wins[i] > 0)) &&
      glass().wears(p, v.mantle)
    );
  }
  const alike = (a, b) => a === b || !!(
    a && b && a.mantle === b.mantle && paintFields.every((k) => a[k] === b[k])
  );
  const differs = (s, v) => !!(v?.memory && !alike(memory(s), v.memory));
  function applyFace(look, m) {
    if (m) for (const k of paintFields) look[k] = m[k];
    return look;
  }
  function preview(s, v) {
    if (!v?.memory || !validMemory(s,v.memory)) return s.tide;
    const N = portrait();
    const face = applyFace({ ...N.base, ...N.read(s) }, v.memory);
    return { ...s.tide, previewFace:face, previewMantle:v.memory.mantle };
  }
  const inPort = (g) => !!g?.town && !g.result && !g.practice;
  function applyMemory(g, m) {
    const s = g.s;
    if (!inPort(g) || !validMemory(s,m)) return false;
    const N = portrait();
    const face = applyFace({ ...N.base, ...N.read(s) }, m);
    if (!N.same(face, N.read(s))) {
      const draft = N.open(g);
      if (!draft || !N.change(draft, applyFace({}, m)) || !N.commit(g, draft)) return false;
    }
    // Both public predicates of wear() were checked above. No yield,
    // inventory action or save event may split the two writes.
    return glass().wear(g, m.mantle);
  }
  // A one-step correction belongs to the open studio, not the save. An
  // external change or even a round trip through the field makes it stale.
  const receipts = new WeakMap();
  function recall(g, studio, mutation) {
    const before = memory(g.s);
    if (!mutation()) return false;
    receipts.delete(studio);
    const after = memory(g.s);
    if (!alike(before, after)) receipts.set(studio, {
      owner:g.s, hero:g.h, book:g.s.kits.livery, face:portrait().read(g.s), before, after
    });
    return true;
  }
  function reversible(g, studio) {
    const r = receipts.get(studio);
    return !!(r && inPort(g) && g.s === r.owner && g.h === r.hero &&
      g.s.kits.livery === r.book && portrait().read(g.s) === r.face &&
      alike(memory(g.s), r.after) && validMemory(g.s, r.before));
  }
  function revert(g, studio) {
    if (!reversible(g,studio)) return false;
    const r = receipts.get(studio);
    receipts.delete(studio);
    return applyMemory(g, r.before);
  }
  const validLook = (s, v) =>
    !!(
      (v && Object.hasOwn(v, "memory") ? keys(v, 3) && validMemory(s,v.memory) : keys(v, 2) && !("memory" in v)) &&
      Object.hasOwn(v,"name") && Object.hasOwn(v,"parts") &&
      nameOK(v.name) &&
      list(v.parts, A.slots.length, (p, j) => validPart(s, p, j)) &&
      v.parts.some(Boolean)
    );
  function valid(s) {
    const book = s.kits?.livery;
    return (
      book === undefined ||
      !!(
        keys(book, 3) &&
        book.version === 1 &&
        list(book.pages, count, (v) => v === null || validLook(s, v)) &&
        (book.active === -1 || (ok(book.active, count - 1) && book.pages[book.active]))
      )
    );
  }
  const index = (s) => s.kits?.livery?.active ?? -1;
  const page = (s, i) => s.kits?.livery?.pages[i] ?? null;
  const active = (s) => page(s, index(s));
  function sample(id) {
    const r = recipes[id];
    if (!ok(id, recipes.length - 1)) return null;
    const [dye, edge, cloth, gem] = r.tones;
    return {
      name: r.name,
      parts: r.skins.map((skin, j) => ({
        skin,
        polish: j === 8 ? r.weave : r.finish,
        dye: r.accents.includes(j) ? r.secondary : dye,
        edge,
        cloth,
        gem,
        hem: j === 8 ? id + 1 : 0,
      })),
    };
  }
  function capture(item) {
    const m = A.profile(item);
    return {
      skin: pair(item.slot) ? -1 : m.skin,
      polish: m.polish,
      dye: m.dye,
      edge: 0,
      cloth: 0,
      gem: 0,
      hem: 0,
    };
  }
  const actual = (s, name) => ({ name, parts: s.equip.map(capture) });
  const clone = (v) => ({ name: v.name, parts: v.parts.map((p) => p && { ...p }),
    ...(v.memory ? { memory:{ ...v.memory } } : {}) });
  const same = (a, b) =>
    a === b ||
    !!(
      a &&
      b &&
      a.name === b.name &&
      alike(a.memory, b.memory) &&
      a.parts.every((p, i) => {
        const q = b.parts[i];
        return p === q || !!(p && q && Object.keys(p).every((k) => p[k] === q[k]));
      })
    );
  // Cosmetic-only records have no in-game value. Saving is still atomic:
  // a stale confirmation cannot overwrite a newer page at the same index.
  function save(g, i, look, wear = true, prior = null) {
    const s = g.s;
    if (
      !inPort(g) ||
      !ok(i, count - 1) ||
      typeof wear !== "boolean" ||
      !validLook(s, look) ||
      page(s, i) !== prior
    )
      return false;
    if (!wear && index(s) === i) return false;
    if (same(look, prior) && (!wear || (index(s) === i && !differs(s,look)))) return false;
    const pages = Array.from({ length: count }, (_, j) => (j === i ? clone(look) : page(s, j)));
    if (wear && differs(s,look) && !applyMemory(g,look.memory)) return false;
    s.kits.livery = { version: 1, active: wear ? i : index(s), pages };
    return true;
  }
  function select(g, i, recallFace = true) {
    const s = g.s;
    if (!inPort(g) || typeof recallFace !== "boolean") return false;
    const chosen = i === -1 ? null : page(s,i);
    if (i !== -1 && !(ok(i,count-1) && validLook(s,chosen))) return false;
    const change = recallFace && differs(s,chosen);
    if (i === index(s) && !change) return false;
    if (change && !applyMemory(g,chosen.memory)) return false;
    s.kits.livery = { ...s.kits.livery, active: i };
    return true;
  }
  function remove(g, i, prior) {
    const s = g.s;
    if (!inPort(g) || !ok(i, count - 1) || !prior || page(s, i) !== prior) return false;
    const pages = s.kits.livery.pages.slice();
    pages[i] = null;
    if (!pages.some(Boolean)) delete s.kits.livery;
    else s.kits.livery = { version: 1, active: index(s) === i ? -1 : index(s), pages };
    return true;
  }
  function paint(s, look, slot, patch) {
    if (slot !== -1 && !ok(slot, A.slots.length - 1)) return null;
    const copy = clone(look);
    for (const [i, p] of copy.parts.entries()) {
      if (slot === -1 ? !p : slot !== i) continue;
      const next = patch === null ? null : { ...(p || capture(s.equip[i])), ...patch };
      if (!validPart(s, next, i)) return null;
      copy.parts[i] = next;
    }
    return copy;
  }
  const dye = (p, key) => p[key] || p.dye;
  // Only an ephemeral projected mesh can carry thread and gemstone colours.
  // The weak key cannot be serialized, loaded or mistaken for a roll on an
  // item. Reusing an outfit never marks a new drop as crafted.
  const layers = new WeakMap();
  const detail = (item) => layers.get(item);
  function project(item, part) {
    if (!part) return item;
    const m = A.profile(item);
    const skin = pair(item.slot) || part.skin < 0 ? m.skin : part.skin;
    const dye = atlas[part.dye - dyes] ?? part.dye;
    const imprint = {
      ...m,
      skin,
      dye,
      polish: part.polish,
      stones: m.stones.slice(),
      mods: m.mods.map((v) => ({ ...v })),
    };
    const visual = { ...item, imprint };
    layers.set(visual, { ...part });
    return visual;
  }
  function wear(s, equip = s.equip, look = active(s), skip = -1) {
    if (!look) return equip;
    return equip.map((piece, i) => (i === skip ? piece : project(piece, look.parts[i])));
  }
  function cloakDye(s) {
    const p = active(s)?.parts[8];
    return p ? dye(p, "cloth") : s.equip[8]?.imprint?.dye || 0;
  }
  function first(g) {
    return g.result === "victory" &&
      (typeof module !== "undefined" ? require("./hallmark") : FrostHallmark).standard(g) &&
      g.clears(g.zone) === 1
      ? g.zone + 2
      : -1;
  }
  // The final return to port must still go through the homecoming.
  // Opening the album never requires the original drop to be retained.
  const reward = (g) => (g.zone === 4 && !g.s?.saga?.ending ? -1 : first(g));
  const earned = (s) => recipes.flatMap((r, i) => (r.zone >= 0 && unlocked(s, i) ? [i] : []));
  function space(s, id) {
    if (!earned(s).includes(id)) return -1;
    const look = sample(id);
    const pages = Array.from({ length: count }, (_, i) => i);
    // Reuse an exact copy, then an empty page. Leave the active page
    // alone when the player has already filled every available page.
    return (
      pages.find((i) => same(look, page(s, i))) ??
      pages.find((i) => !page(s, i)) ??
      pages.find((i) => i !== index(s)) ??
      -1
    );
  }
  return {
    count,
    pair,
    nameOK,
    palette,
    dyes,
    borders,
    recipes,
    unlocked,
    pigment,
    stitches,
    valid,
    validLook,
    memory,
    validMemory,
    differs,
    preview,
    recall,
    reversible,
    revert,
    index,
    page,
    active,
    sample,
    capture,
    actual,
    clone,
    same,
    save,
    select,
    remove,
    paint,
    dye,
    detail,
    project,
    wear,
    cloakDye,
    first,
    reward,
    earned,
    space,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLivery;
