"use strict";
// A knight has one appearance, independent of the items and their saved
// arrangements. The default closed helm has no extra field on disk.
const FrostLikeness = (() => {
  const L = typeof module !== "undefined" ? require("./livery") : FrostLivery;
  const labels = {
    helm: ["全盔", "露面盔", "隐藏头盔"],
    face: ["方正", "修长", "圆颌", "高颧", "宽颊", "窄颌"],
    age: ["青壮", "壮年", "年长"],
    skin: ["浅瓷", "暖杏", "蜜桃", "小麦", "紫铜", "栗棕", "胡桃", "深褐"],
    nose: ["直鼻", "鹰钩", "宽鼻", "圆头"],
    eyes: ["横长", "上挑", "深眶", "圆眼", "微垂"],
    iris: ["棕褐", "琥珀", "榛绿", "青碧", "海蓝", "灰蓝", "浅灰", "浓茶"],
    brow: ["平眉", "剑眉", "浓眉", "弓眉", "断眉"],
    hair: ["短发", "侧分", "后梳", "卷发", "束髻", "编发", "剃净"],
    tint: ["墨黑", "栗棕", "暖褐", "赤铜", "麦金", "浅金", "霜灰", "银白"],
    beard: ["净面", "短茬", "双髭", "山羊须", "络腮", "长须"],
    scar: ["无", "眉尾", "颧骨", "鼻梁", "下颌", "双痕", "雀斑", "小痣"],
  };
  const tones = {
    skin: [0xf3c9af, 0xeebb96, 0xe0a283, 0xc58b64, 0xaf6f50, 0x905c40, 0x76452e, 0x513024],
    iris: [0x684633, 0xbc803c, 0x7e8d55, 0x399b8c, 0x467cb4, 0x6b8e9f, 0xb7b8b9, 0x44312a],
    tint: [0x251b1c, 0x513326, 0x855131, 0xac4d28, 0xbe8844, 0xdcb77d, 0x777a82, 0xd3d1c9],
  };
  labels.beardTone = ["随发", ...labels.tint];
  tones.beardTone = [0, ...tones.tint];
  // Indices follow the regional livery plates so that finishing a region
  // unlocks its mark without another claim, currency, or progression flag.
  labels.paint = ["素面", "船锚", "鹿角", "炉焰", "冰晶", "潮鳍", "日蚀"];
  labels.ink = ["墨金", "朱砂", "孔雀", "靛蓝", "霜银", "烟紫"];
  labels.side = ["两颊", "左颊", "右颊"];
  tones.ink = [0x1e2535, 0xa22d20, 0x08605d, 0x31487e, 0xdbcdb6, 0x56324f];
  const trim = [0xffdd90, 0xffdfac, 0xc2ffdc, 0xd0edff, 0x422e30, 0xffac87];
  // One set of stroke centres for both the 2D picker and the 3D face.
  // Coordinates are measured from the nose towards the temples.
  const marks = [
    [],
    [
      [
        [22, 10],
        [19, 7],
        [22, 4],
        [25, 7],
        [22, 10],
        [22, 27],
      ],
      [
        [14, 14],
        [30, 14],
      ],
      [
        [10, 19],
        [13, 24],
        [22, 27],
        [31, 24],
        [34, 19],
      ],
    ],
    [
      [
        [10, 6],
        [11, 14],
        [15, 19],
        [22, 27],
        [29, 19],
        [33, 14],
        [34, 6],
      ],
      [
        [10, 14],
        [5, 10],
      ],
      [
        [34, 14],
        [39, 10],
      ],
      [
        [16, 20],
        [17, 11],
      ],
      [
        [28, 20],
        [27, 11],
      ],
      [
        [22, 21],
        [22, 14],
      ],
    ],
    [
      [
        [16, 26],
        [10, 18],
        [12, 10],
        [17, 14],
        [22, 4],
        [27, 14],
        [32, 8],
        [34, 18],
        [28, 26],
      ],
      [
        [22, 26],
        [18, 22],
        [22, 17],
        [26, 22],
        [22, 26],
      ],
    ],
    [
      [
        [22, 3],
        [22, 29],
      ],
      [
        [9, 10],
        [35, 22],
      ],
      [
        [9, 22],
        [35, 10],
      ],
      [
        [17, 5],
        [22, 10],
        [27, 5],
      ],
      [
        [17, 27],
        [22, 22],
        [27, 27],
      ],
    ],
    [
      [
        [22, 28],
        [17, 21],
        [13, 7],
        [20, 12],
      ],
      [
        [22, 28],
        [27, 21],
        [31, 7],
        [24, 12],
      ],
      [
        [16, 21],
        [9, 17],
        [6, 11],
      ],
      [
        [28, 21],
        [35, 17],
        [38, 11],
      ],
      [
        [22, 17],
        [22, 5],
      ],
    ],
    [
      [
        [22, 8],
        [28, 11],
        [30, 16],
        [28, 21],
        [22, 24],
        [16, 21],
        [14, 16],
        [16, 11],
        [22, 8],
      ],
      [
        [22, 3],
        [22, 9],
      ],
      [
        [22, 23],
        [22, 29],
      ],
      [
        [7, 16],
        [14, 16],
      ],
      [
        [30, 16],
        [37, 16],
      ],
      [
        [20, 16],
        [24, 16],
      ],
    ],
  ];
  const fields = Object.keys(labels);
  const base = Object.freeze({
    version: 1,
    helm: 0,
    face: 0,
    age: 1,
    skin: 2,
    nose: 0,
    eyes: 0,
    iris: 5,
    brow: 1,
    hair: 1,
    tint: 1,
    beard: 1,
    scar: 0,
    beardTone: 0,
    paint: 0,
    ink: 0,
    side: 0,
  });
  const value = (key, v) => fields.includes(key) && Number.isInteger(v) && v >= 0 && v < labels[key].length;
  const validLook = (v) =>
    !!v &&
    !Array.isArray(v) &&
    v.version === 1 &&
    Object.keys(v).length === fields.length + 1 &&
    fields.every((k) => Object.hasOwn(v, k) && value(k, v[k]));
  const unlocked = (s, paint) => L.unlocked(s, paint);
  const wearable = (s, v) => validLook(v) && unlocked(s, v.paint) && (v.paint !== 0 || (!v.ink && !v.side));
  // Older portraits have no paint fields and may inherit their hair
  // colour. Validate an expanded copy without rewriting them on load.
  function valid(s) {
    if (!s?.kits) return false;
    const v = s.kits.likeness;
    if (v === undefined) return true;
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    const bare = !["paint", "ink", "side"].some((k) => Object.hasOwn(v, k));
    return wearable(s, { beardTone: 0, ...(bare ? { paint: 0, ink: 0, side: 0 } : {}), ...v });
  }
  const read = (s) => s.kits?.likeness ?? base;
  const same = (a, b) => !!a && !!b && fields.every((k) => (a[k] ?? base[k]) === (b[k] ?? base[k]));
  const key = (v) => fields.map((k) => v[k] ?? base[k]).join(".");
  const home = (g) => !!g?.town && !g.result && !g.practice;
  const sessions = new WeakMap();
  function open(g) {
    if (!home(g) || !valid(g.s)) return null;
    const look = read(g.s);
    const u = {
      draft: { ...base, ...look },
      undo: /** @type {object[]} */ ([]),
      redo: /** @type {object[]} */ ([]),
      page: 0,
      close: true,
      peek: false,
      compare: false,
    };
    sessions.set(u, { owner: g.s, avatar: g.h, prior: look, stamp: key(look) });
    return u;
  }
  function change(u, edit) {
    if (
      !u ||
      !sessions.has(u) ||
      !edit ||
      typeof edit !== "object" ||
      Array.isArray(edit) ||
      !Object.keys(edit).every((k) => value(k, edit[k]))
    )
      return false;
    const next = { ...u.draft, ...edit };
    if (!next.paint) next.ink = next.side = 0;
    if (same(next, u.draft) || !validLook(next)) return false;
    u.undo.push(u.draft);
    if (u.undo.length > 32) u.undo.shift();
    u.redo = [];
    u.draft = next;
    u.compare = false;
    return true;
  }
  function back(u, redo = false) {
    if (!u || !sessions.has(u)) return false;
    const from = redo ? u.redo : u.undo,
      to = redo ? u.undo : u.redo;
    const next = from.at(-1);
    if (!validLook(next)) return false;
    to.push(u.draft);
    u.draft = from.pop();
    u.compare = false;
    return true;
  }
  function commit(g, u) {
    const token = sessions.get(u);
    if (
      !token ||
      !home(g) ||
      g.s !== token.owner ||
      g.h !== token.avatar ||
      !valid(g.s) ||
      read(g.s) !== token.prior ||
      key(token.prior) !== token.stamp ||
      !wearable(g.s, u.draft) ||
      same(u.draft, token.prior)
    )
      return false;
    sessions.delete(u);
    if (same(u.draft, base)) delete g.s.kits.likeness;
    else g.s.kits.likeness = { ...u.draft };
    return true;
  }
  function cancel(u) {
    return sessions.delete(u);
  }
  return {
    labels,
    tones,
    marks,
    trim,
    unlocked,
    base,
    fields,
    value,
    validLook,
    valid,
    read,
    same,
    key,
    open,
    change,
    back,
    commit,
    cancel,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLikeness;
