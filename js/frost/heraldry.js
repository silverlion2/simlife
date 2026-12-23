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
  const valid = (n) => Number.isInteger(n) && n >= 0 && n <= max;
  const initial = () => ({ symbol: 0, division: 1, field: 1, counter: 0, metal: 0, trim: 0, apply: 7 });
  function read(n) {
    if (!n || !valid(n)) return null;
    n--;
    const d = initial();
    for (let i = 0; i < keys.length; i++) {
      d[keys[i]] = n % sizes[i];
      n = Math.floor(n / sizes[i]);
    }
    d.apply++;
    return d;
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
    return code + 1;
  }
  function paint(g, code) {
    if (!g.town || !valid(code) || g.s.bastion.device === code) return false;
    g.s.bastion.device = code;
    return true;
  }
  function worn(n, where) {
    const d = read(n);
    return d && d.apply & where ? n : 0;
  }
  function ticket(n) {
    if (!valid(n) || !n) return "";
    const digits = n.toString(36).toUpperCase().padStart(4, "0");
    const check = ((n * 11 + Math.floor(n / 31) + 3) % 31).toString(36).toUpperCase();
    return "FH-" + digits + "-" + check;
  }
  function unpack(v) {
    if (typeof v !== "string") return 0;
    const s = v.trim().toUpperCase();
    if (!/^FH-[0-9A-Z]{4}-[0-9A-Z]$/.test(s)) return 0;
    const n = parseInt(s.slice(3, 7), 36);
    return ticket(n) === s ? n : 0;
  }
  return {
    symbols,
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
