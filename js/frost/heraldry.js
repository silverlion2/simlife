"use strict";
// One design belongs to the knight, not to the value of any item.
// A short reproducible code carries the design only. Keep the dimensions
// stable so old codes and loadout snapshots keep their meaning.
const FrostHeraldry = (() => {
  const symbols = ["银鹿", "鸦翼", "潮鲸", "霜狼", "海狮", "灯塔", "双斧", "海锚", "群星", "游龙"];
  const divisions = ["中分", "斜带", "四分", "山形", "十字", "潮纹"];
  const trims = ["麦穗", "星环", "王冠", "缠枝"];
  const pigments = [
    ["绯红", 0x961d2c],
    ["靛蓝", 0x173a78],
    ["松绿", 0x11503e],
    ["紫罗", 0x461e65],
    ["黑曜", 0x121425],
    ["麦白", 0xc5aa79],
    ["青潮", 0x126376],
    ["赭黄", 0xaf4b14],
  ];
  const threads = [
    ["鎏金", 0xffcf75],
    ["雪银", 0xe1ecff],
    ["赤铜", 0xff9553],
    ["碧玉", 0x7bffd7],
    ["冰蓝", 0x85dfff],
    ["玫瑰", 0xffa6b7],
  ];
  const cloth = 1,
    shield = 2,
    gate = 4;
  const keys = ["symbol", "division", "field", "counter", "metal", "trim", "apply"];
  const sizes = [10, 6, 8, 8, 6, 4, 7];
  const max = sizes.reduce((n, k) => n * k, 1);
  // Keep every original numeric device and FH ticket intact. A painted
  // coat of arms stores an immutable copy of its stitches with its colours.
  // The first symbol is the neutral carrier. Flag trims and unlocks never
  // travel with the copy, and future flag edits cannot change a saved kit.
  const needle = () => (typeof module !== "undefined" ? require("./stitch") : FrostStitch);
  const baseValid = (n) => Number.isInteger(n) && n >= 0 && n <= max;
  const initial = () => ({ symbol: 0, division: 1, field: 1, counter: 0, metal: 0, trim: 0, apply: 7 });
  function standard(n) {
    if (!n || !baseValid(n)) return null;
    n--;
    const d = initial();
    for (let i = 0; i < keys.length; i++) {
      d[keys[i]] = n % sizes[i];
      n = Math.floor(n / sizes[i]);
    }
    d.apply++;
    return d;
  }
  function short(n) {
    if (!n || !baseValid(n)) return "";
    const digits = n.toString(36).toUpperCase().padStart(4, "0");
    const check = ((n * 11 + Math.floor(n / 31) + 3) % 31).toString(36).toUpperCase();
    return "FH-" + digits + "-" + check;
  }
  function parse(text) {
    if (!/^FH-[0-9A-Z]{4}-[0-9A-Z]$/.test(text)) return 0;
    const code = parseInt(text.slice(3, 7), 36);
    return short(code) === text ? code : 0;
  }
  let last = "";
  /** @type {(ReturnType<typeof initial> & {dots:string}) | null} */
  let design = null;
  function woven(text) {
    if (typeof text !== "string" || text.length !== 10 + needle().length || text[9] !== ".") return null;
    if (last === text) return design;
    const d = standard(parse(text.slice(0, 9)));
    if (!d || d.symbol !== 0) return null;
    const mark = needle().decode(text.slice(10));
    if (!mark || mark.edge || mark.dots === needle().blank) return null;
    last = text;
    design = Object.freeze({ ...d, dots: mark.dots });
    return design;
  }
  const valid = (n) => baseValid(n) || !!woven(n);
  function read(n) {
    if (typeof n !== "string") return standard(n);
    const d = woven(n);
    return d ? { ...d } : null;
  }
  function encode(d) {
    if (!d) return 0;
    let code = 0;
    for (let i = keys.length - 1; i >= 0; i--) {
      const v = d[keys[i]];
      if (!Number.isInteger(v)) return -1;
      const n = i === 6 ? v - 1 : v;
      if (n < 0 || n >= sizes[i]) return -1;
      code = code * sizes[i] + n;
    }
    if (d.dots === undefined) return code + 1;
    if (d.symbol !== 0 || d.dots === needle().blank) return -1;
    const cloth = needle().encode({ dots: d.dots, edge: 0 });
    return cloth ? short(code + 1) + "." + cloth : -1;
  }
  function ticket(n) {
    return typeof n === "string" ? (woven(n) ? n : "") : short(n);
  }
  function unpack(v) {
    if (typeof v !== "string" || v.length > 10 + needle().length + 32) return 0;
    const s = v.trim();
    return s.length === 9 ? parse(s.toUpperCase()) : woven(s) ? s : 0;
  }
  const name = (d) => (d?.dots ? "手绣" : symbols[d?.symbol] || "");
  function paint(g, code) {
    if (!g.town || !valid(code) || g.s.bastion.device === code) return false;
    g.s.bastion.device = code;
    return true;
  }
  function worn(n, where) {
    const d = read(n);
    return d && d.apply & where ? n : 0;
  }
  return {
    symbols,
    name,
    divisions,
    pigments,
    threads,
    trims,
    cloth,
    shield,
    gate,
    keys,
    sizes,
    max,
    valid,
    initial,
    read,
    encode,
    paint,
    worn,
    ticket,
    unpack,
  };
})();
if (typeof module !== "undefined") module.exports = FrostHeraldry;
