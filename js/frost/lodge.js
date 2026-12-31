"use strict";
// A room belongs to the exterior plan. Only arrangements, surface choices
// and dyes travel with drawings. No live item, character or inventory id.
const FrostLodge = (() => {
  const width = 9,
    depth = 7,
    cell = 0.9,
    limit = 18,
    entrance = 58,
    hearth = 13,
    size = width * depth;
  const floor = ["橡木拼花", "青石", "红陶", "黑白棋盘"];
  const wall = ["暖灰泥", "海青木", "酒红锦", "旧石墙"];
  const rug = ["不铺毯", "金穗", "星芒", "菱格"];
  const flue = ["灰石", "赤砖", "白石", "玄铁"];
  const clocks = ["守林狼","灰羽隼","双锤钟","雾灯塔","越浪帆","衔书鸦"];
  const hang = [
    "门牌纹",
    "港星",
    "猎鹿",
    "战旗",
    "画作一",
    "画作二",
    "画作三",
    "画作四",
    "画作五",
    "画作六",
    ...clocks,
  ];
  const fields = [
    ["地板", floor],
    ["墙面", wall],
    ["地毯", rug],
    ["炉台", flue],
    ["炉上", hang],
  ];
  const names = [
    "移动",
    "高背椅",
    "圆凳",
    "矮柜",
    "旅行箱",
    "花树",
    "酒桶",
    "烛台",
    "琴架",
    "大床",
    "宴桌",
    "匠台",
    "书柜",
    "餐橱",
    "长凳",
    "陈列甲胄",
    "海图桌",
  ];
  const long = (k) => (k >= 9 && k <= 14) || k === 16;
  const wide = (k, r) => (long(k) && !(r % 2) ? 2 : 1);
  const length = (k, r) => (long(k) && r % 2 ? 2 : 1);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const integer = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  const area = ({ at, k, r }) => [at, ...(long(k) ? [at + (r % 2 ? width : 1)] : [])];
  const grid = (col, row) => (integer(col, width) && integer(row, depth) ? row * width + col : -1);
  const center = ({ at, k = 0, r = 0 }) => ({
    x: ((at % width) - (width - wide(k, r)) * 0.5) * cell,
    z: (Math.floor(at / width) - (depth - length(k, r)) * 0.5) * cell,
  });
  const spot = (x, z) => grid(Math.floor(x / cell + width / 2), Math.floor(z / cell + depth / 2));
  const reserved = (at) => (at >= 3 && at <= 5) || (at >= 57 && at <= 59) || at === hearth;
  const occupants = (p) => {
    const cells = new Int8Array(size);
    cells.fill(-1);
    for (let i = 0; i < p.items.length; i++) for (const at of area(p.items[i])) cells[at] = i;
    return cells;
  };
  const item = (p, at) => p.items.findIndex((a) => area(a).includes(at));
  function check(p) {
    if (
      !p ||
      !Array.isArray(p.look) ||
      p.look.length !== fields.length ||
      !Array.isArray(p.items) ||
      p.items.length > limit
    )
      return "最多摆放 " + limit + " 件";
    for (let i = 0; i < fields.length; i++)
      if (!integer(p.look[i], fields[i][1].length)) return "请重新选择内饰";
    const open = new Uint8Array(size);
    open.fill(1);
    for (let i = 3; i <= 5; i++) open[i] = 0;
    let suit = false;
    for (const a of p.items) {
      if (
        !a ||
        !integer(a.k, names.length) ||
        !a.k ||
        !integer(a.at, size) ||
        !integer(a.c, 6) ||
        !integer(a.r, 4)
      )
        return "请在屋内落位";
      if (a.k === 15) {
        if (suit) return "每户可设一座甲胄台";
        suit = true;
      }
      if ((a.at % width) + wide(a.k, a.r) > width || Math.floor(a.at / width) + length(a.k, a.r) > depth)
        return "越过墙面 · 可按 R 转向";
      for (const pos of area(a)) {
        if (reserved(pos)) return pos >= 57 ? "请留出门厅" : "请留出炉前空地";
        if (!open[pos]) return "这里已有家具";
        open[pos] = 0;
      }
    }
    // A person can always walk from the front door to the fire. Require
    // cardinal continuity so two diagonal cabinet corners are never a gap.
    const route = [entrance];
    open[entrance] = 0;
    for (let i = 0; i < route.length; i++) {
      const at = route[i];
      if (at === hearth) return "";
      for (const j of [
        at - width,
        at + width,
        at % width ? at - 1 : -1,
        at % width < width - 1 ? at + 1 : -1,
      ]) {
        if (open[j]) {
          open[j] = 0;
          route.push(j);
        }
      }
    }
    return "给大门和壁炉之间留一条通道";
  }
  const blank = () => ({ look: [0, 0, 0, 0, 0], items: [] });
  // Canonical order makes an undo, a cell swap and a plan replay comparable.
  function seal(body) {
    let a = 37,
      b = 7;
    for (let i = 0; i < body.length; i++) {
      a = (a + body.charCodeAt(i)) % 61;
      b = (b + a) % 61;
    }
    return letters[a] + letters[b];
  }
  const prefix = "~H1",
    head = prefix.length + fields.length;
  const max = head + limit * 3 + 2;
  function pack(p) {
    if (check(p)) return "";
    // The last digit was decimal through picture slot six. One hexadecimal
    // digit also fits all six clock designs without lengthening old rooms.
    let raw = prefix + p.look.map(n => n.toString(16).toUpperCase()).join("");
    for (const { at, k, r, c } of p.items.slice().sort((a, b) => a.at - b.at))
      raw += letters[at] + letters[k] + letters[r + c * 4];
    return raw + seal(raw);
  }
  const saved = new Map();
  function read(raw) {
    if (
      typeof raw !== "string" ||
      raw.length > max ||
      raw.length < head + 2 ||
      !raw.startsWith(prefix) ||
      (raw.length - head - 2) % 3
    )
      return null;
    if (saved.has(raw)) return saved.get(raw);
    if (!/^[0-3]{4}[0-9A-F]$/.test(raw.slice(prefix.length, head)) || !raw.endsWith(seal(raw.slice(0, -2))))
      return null;
    /** @type {{look:number[],items:{k:number,at:number,r:number,c:number}[]}} */
    const p = { look: Array.from(raw.slice(prefix.length, head), c => parseInt(c, 16)), items: [] };
    for (let i = head; i < raw.length - 2; i += 3) {
      const code = letters.indexOf(raw[i + 2]);
      p.items.push({
        k: letters.indexOf(raw[i + 1]),
        at: letters.indexOf(raw[i]),
        r: code % 4,
        c: Math.floor(code / 4),
      });
    }
    if (pack(p) !== raw) return null;
    Object.freeze(p.look);
    p.items.forEach(Object.freeze);
    Object.freeze(p.items);
    Object.freeze(p);
    if (saved.size >= 256) saved.delete(saved.keys().next().value);
    saved.set(raw, p);
    return p;
  }

  const styles = ["炉边居", "木匠铺", "行商厅", "猎人堂", "空房"];
  /** @type {[number[],[number,number,number?,number?][]][]} */
  const plans = [
    [
      [0, 0, 1, 0, 0],
      [
        [12, 0, 0, 1],
        [5, 2],
        [6, 8],
        [9, 9, 1, 1],
        [4, 27, 1],
        [3, 6],
        [7, 7, 0, 2],
        [10, 32],
        [1, 23, 0, 1],
        [2, 24],
        [14, 41, 2, 1],
        [8, 44, 3, 2],
        [13, 54, 2],
        [7, 56],
        [5, 62],
      ],
    ],
    [
      [2, 3, 0, 1, 1],
      [
        [12, 0],
        [6, 2],
        [4, 6],
        [15, 7, 0, 3],
        [6, 8],
        [7, 9],
        [11, 18, 1, 2],
        [2, 19],
        [3, 36, 1],
        [4, 35, 0, 3],
        [10, 24, 0, 2],
        [14, 33, 2, 2],
        [7, 45],
        [5, 53],
        [8, 60, 2, 4],
        [6, 62, 3],
      ],
    ],
    [
      [3, 1, 3, 2, 3],
      [
        [13, 0],
        [5, 2],
        [7, 6],
        [12, 7, 0, 2],
        [8, 9],
        [16, 20],
        [2, 12],
        [1, 29, 2, 2],
        [6, 27],
        [10, 33],
        [1, 24, 0, 5],
        [1, 25],
        [14, 42, 2, 5],
        [7, 35],
        [4, 56, 2],
        [5, 62],
        [3, 54, 2],
      ],
    ],
    [
      [1, 2, 2, 3, 0],
      [
        [7, 0],
        [15, 1, 0, 4],
        [5, 2],
        [12, 6, 0, 4],
        [6, 8],
        [6, 26, 3],
        [13, 18, 1],
        [4, 35, 3, 5],
        [10, 29],
        [1, 20],
        [1, 21, 0, 2],
        [14, 38, 2, 2],
        [8, 54, 1, 1],
        [7, 56],
        [16, 42],
        [5, 62],
      ],
    ],
  ];
  const template = (i) => {
    const t = plans[i];
    if (!t) return blank();
    return { look: [...t[0]], items: t[1].map(([k, at, r = 0, c = 0]) => ({ k, at, r, c })) };
  };
  function change(p, remove, add) {
    const next = { look: p.look, items: p.items.filter((_, i) => i !== remove) };
    if (add) next.items.push(add);
    return next;
  }
  // Axis-separated travel in small increments slides along furniture. Use
  // the same envelope as the arrangement grid, independent of rendering.
  function walkable(p, x, z) {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      Math.abs(x) > (width * cell) / 2 - 0.26 ||
      Math.abs(z) > (depth * cell) / 2 - 0.26
    )
      return false;
    if (z < -2.13 && Math.abs(x) < 1.41) return false;
    for (const a of p.items) {
      const q = center(a);
      if (
        Math.abs(x - q.x) < wide(a.k, a.r) * cell * 0.5 + 0.15 &&
        Math.abs(z - q.z) < length(a.k, a.r) * cell * 0.5 + 0.15
      )
        return false;
    }
    return true;
  }
  function walk(p, feet, dx, dz) {
    const n = Math.ceil(Math.hypot(dx, dz) / 0.076);
    if (!Number.isFinite(n) || n > 128) return;
    for (let i = 0; i < n; i++) {
      if (walkable(p, feet.x + dx / n, feet.z)) feet.x += dx / n;
      if (walkable(p, feet.x, feet.z + dz / n)) feet.z += dz / n;
    }
  }
  return {
    width,
    depth,
    cell,
    size,
    limit,
    entrance,
    hearth,
    fields,
    clocks,
    names,
    wide,
    length,
    long,
    area,
    grid,
    center,
    spot,
    reserved,
    occupants,
    item,
    check,
    pack,
    read,
    blank,
    template,
    styles,
    change,
    walkable,
    walk,
    max,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLodge;
