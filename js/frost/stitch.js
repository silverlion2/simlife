"use strict";
// A cell is a thread index. Zero reveals the dyed cloth behind the thread.
// The game never loads a document, image or path from a pattern or save.
const FrostStitch = (() => {
  const size = 25,
    cells = size * size,
    blank = "0".repeat(cells);
  const colors = ["", "#fff5d7", "#fbca62", "#d97732", "#e24352", "#52ddae", "#56baf5", "#c894ff"];
  const threads = ["拆线", "珍珠白", "蜜金", "赤铜", "朱砂", "翡翠", "冰蓝", "紫晶"];
  const edges = ["素金", "荆枝", "焰羽", "凌霜", "九曜"];
  const rewards = ["常备", "寻灯首胜", "逐浪首胜", "破晓首胜", "任一阶灯火 ≥ 9"];
  const titles = ["守夜鸮", "棘冠鹿", "逐浪剑", "月海蛾"];
  // Heraldic figures, carved as half-patterns along a common centre line.
  function reflect(rows) {
    return rows
      .map((row) => row + row.slice(0, -1).split("").reverse().join(""))
      .join("")
      .replaceAll(".", "0");
  }
  const samples = [
    reflect([
      "............2",
      "..2........2.",
      "..12....2...2",
      "...123...222.",
      "...1123221112",
      "....211111211",
      "..2.321111113",
      ".2.2..3211112",
      "..2.211.32112",
      "....12122.312",
      "...61.2.12.32",
      "...6112..2.12",
      "..6611.22.112",
      "..6161111113.",
      ".66.66.111.16",
      ".61.661.16161",
      ".6.16161.1616",
      "...66.61.6111",
      "...6.1661.616",
      "....16661.161",
      "....66.2.6616",
      "....6.232.616",
      ".......2..161",
      "...........6.",
      "............6",
    ]),
    reflect([
      "......2.....1",
      "..2...12...11",
      "..12..112...1",
      "..121.21.2...",
      "...112.1....2",
      ".2..2111..2..",
      "..12..11.12.2",
      "...2111122...",
      ".......112...",
      ".....2..11211",
      "...5115..2111",
      "....511151161",
      "......5511116",
      ".......16.611",
      "...2....124.1",
      "..232...61.61",
      "...2.....1611",
      ".......5.1611",
      "......51.6116",
      ".....55.5.1..",
      "...55.51..611",
      "....555..2.6.",
      "......55552.2",
      "..........52.",
      "............2",
    ]),
    reflect([
      "............1",
      "...........11",
      "..........111",
      ".....2....161",
      "....212...161",
      ".....2....161",
      "..........161",
      "..6.......161",
      "..16......161",
      "...116....161",
      "...61116..161",
      "..2..61161161",
      "..22...616161",
      "...1222...161",
      "....211222.12",
      ".......211212",
      "..5......2144",
      ".56.55....212",
      "...5615....23",
      "..5611655..22",
      ".56.66.165.23",
      ".......665522",
      "..........525",
      "...........24",
      "............2",
    ]),
    reflect([
      ".............",
      ".....7......1",
      "....17....7..",
      ".....71..17.6",
      ".7....71.1.61",
      ".177...71..16",
      ".11177..7..61",
      "..177117.7166",
      "..17.7717.516",
      "..17.6717.655",
      "..61771771651",
      "...671776.655",
      "....66761.651",
      "......6161655",
      "....611776765",
      "...617.117.16",
      "...17.7176.61",
      "...1771776.16",
      "...617766.7.6",
      "....616.6..7.",
      "....16.6....1",
      "...16.6.....6",
      "...67........",
      "....716......",
      ".............",
    ]),
  ];
  const initial = () => ({ v: 1, on: false, edge: 0, dots: "" });
  const integer = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
  function unlocked(s, i) {
    if (!integer(i, edges.length)) return false;
    if (!i) return true;
    const a = i === 4 ? s?.tour?.best : s?.tour?.wins;
    if (!Array.isArray(a) || a.length !== 3) return false;
    const reached = (n) => Number.isInteger(n) && n >= (i === 4 ? 9 : 1);
    return i === 4 ? a.some(reached) : reached(a[i - 1]);
  }
  const pattern = (d) => typeof d === "string" && d.length === cells && !/[^0-7]/.test(d);
  function valid(s) {
    const f = s?.stitch;
    return (
      !!f &&
      typeof f === "object" &&
      !Array.isArray(f) &&
      Object.keys(f).length === 4 &&
      f.v === 1 &&
      typeof f.on === "boolean" &&
      unlocked(s, f.edge) &&
      (pattern(f.dots) || (!f.on && !f.edge && f.dots === ""))
    );
  }
  function same(a, b) {
    return a.on === b.on && a.dots === b.dots && a.edge === b.edge;
  }

  // Each drag, including reflections, is one edit. Connect event samples
  // on the integer grid, so even a rapid diagonal leaves no missing stitches.
  function stroke(dots, from, to, ink, wide = false, mirror = false) {
    if (!pattern(dots) || !integer(from, cells) || !integer(to, cells) || !integer(ink, colors.length))
      return dots;
    const a = dots.split(""),
      color = String(ink);
    function set(x, y) {
      if (x < 0 || x >= size || y < 0 || y >= size) return;
      a[y * size + x] = color;
      if (mirror) a[y * size + size - x - 1] = color;
    }
    const x = from % size,
      y = Math.floor(from / size),
      dx = (to % size) - x,
      dy = Math.floor(to / size) - y;
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      const p = x + Math.round((i * dx) / steps),
        q = y + Math.round((i * dy) / steps);
      set(p, q);
      if (wide) {
        set(p + 1, q);
        set(p - 1, q);
        set(p, q + 1);
        set(p, q - 1);
      }
    }
    return a.join("");
  }
  // Four-connected fill, bounded by a full diagonal stroke. Mirroring
  // reflects the filled shape itself, even on an asymmetric old pattern.
  function fill(dots, at, ink, mirror = false) {
    if (!pattern(dots) || !integer(at, cells) || !integer(ink, colors.length)) return dots;
    const color = String(ink),
      source = dots[at],
      a = dots.split(""),
      queue = [at],
      seen = new Uint8Array(cells);
    seen[at] = 1;
    function add(n) {
      if (!seen[n] && dots[n] === source) {
        seen[n] = 1;
        queue.push(n);
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const n = queue[i],
        x = n % size;
      a[n] = color;
      if (mirror) a[n + size - 1 - x * 2] = color;
      if (x) add(n - 1);
      if (x < size - 1) add(n + 1);
      if (n >= size) add(n - size);
      if (n < cells - size) add(n + size);
    }
    return a.join("");
  }
  // Portable local weave code. Two 3-bit threads per character plus a
  // short typo check. A code describes the motif, never an entitlement.
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const length = 5 + Math.ceil(cells / 2) + 3;
  function check(text) {
    let a = 1,
      b = 0;
    for (let i = 0; i < text.length; i++) {
      a = (a + text.charCodeAt(i)) % 509;
      b = (b + a) % 509;
    }
    const n = a + 512 * b;
    return letters[n >> 12] + letters[(n >> 6) & 63] + letters[n & 63];
  }
  function encode(f) {
    if (!pattern(f?.dots) || !integer(f.edge, edges.length)) return "";
    let text = "WX1." + f.edge;
    for (let i = 0; i < cells; i += 2) text += letters[Number(f.dots[i]) * 8 + Number(f.dots[i + 1] || 0)];
    return text + check(text);
  }
  function decode(input) {
    if (typeof input !== "string" || input.length > length + 32) return null;
    const text = input.trim();
    if (
      text.length !== length ||
      !/^WX1\.[0-4][A-Za-z0-9_-]+$/.test(text) ||
      check(text.slice(0, -3)) !== text.slice(-3)
    )
      return null;
    let dots = "";
    for (let i = 5; i < length - 3; i++) {
      const v = letters.indexOf(text[i]);
      dots += String(v >> 3) + String(v & 7);
    }
    if (dots[cells] !== "0") return null;
    return { v: 1, on: true, edge: Number(text[4]), dots: dots.slice(0, cells) };
  }
  return {
    size,
    blank,
    colors,
    threads,
    edges,
    rewards,
    titles,
    samples,
    initial,
    valid,
    same,
    unlocked,
    stroke,
    fill,
    length,
    encode,
    decode,
  };
})();
if (typeof module !== "undefined") module.exports = FrostStitch;
