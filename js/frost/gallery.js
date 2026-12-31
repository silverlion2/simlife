"use strict";

// Six portable miniatures. The record contains a fixed palette followed by
// one byte per stitch, no path, MIME type, markup or untrusted image decoder.
const FrostGallery = (() => {
  const width = 256,
    height = 144,
    count = 6;
  const samples = width * height,
    begin = 256 * 3;
  const length = ((samples + begin) * 4) / 3;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const names = ["矿彩", "琥珀", "靛青"];
  const frames = ["熏橡木", "古铜金", "霜纹银"];
  const letters = ["一", "二", "三", "四", "五", "六"];
  const initial = () => ({ v: 1, works: Array(count).fill(null) });
  const index = (val, n) => Number.isInteger(val) && val >= 0 && val < n;
  const slots = (s) => s.gallery?.works ?? [];
  const get = (s, i) => (index(i, count) ? slots(s)[i] || null : null);
  const total = (s) => slots(s).filter(Boolean).length;
  const title = (text) =>
    typeof text === "string" &&
    text.length > 0 &&
    text.length <= 28 &&
    !/[^\u3400-\u9fffA-Za-z0-9 ·　.ⅠⅡⅢⅣⅤⅥ]/.test(text) &&
    text.trim().length > 0;
  const picture = (o) =>
    !!o &&
    !Array.isArray(o) &&
    Object.keys(o).length === 6 &&
    index(o.medium, names.length) &&
    index(o.frame, frames.length) &&
    title(o.place) &&
    title(o.subject) &&
    index(o.day, 1000000000) &&
    typeof o.ink === "string" &&
    o.ink.length === length &&
    !/[^A-Za-z0-9+/]/.test(o.ink);
  const valid = (s) =>
    s.gallery?.v === 1 &&
    Object.keys(s.gallery).length === 2 &&
    Array.isArray(s.gallery.works) &&
    s.gallery.works.length === count &&
    s.gallery.works.every((o) => o === null || picture(o));

  // Mutation is committed by the owner of the campaign. Retain the previous
  // painting on quota failures, another window's write or a stale modal.
  function write(s, slot, before, after, save) {
    if (!index(slot, count) || get(s, slot) !== before || (after !== null && !picture(after))) return false;
    let ok = false;
    s.gallery.works[slot] = after;
    try {
      ok = !!save();
      return ok;
    } finally {
      if (!ok) s.gallery.works[slot] = before;
    }
  }

  function encode(buf) {
    const chunks = [];
    for (let i = 0; i < buf.length; ) {
      const n = (buf[i++] << 16) | (buf[i++] << 8) | buf[i++];
      chunks.push(
        alphabet[n >>> 18] + alphabet[(n >>> 12) & 63] + alphabet[(n >>> 6) & 63] + alphabet[n & 63]
      );
    }
    return chunks.join("");
  }
  const digit = new Uint8Array(128);
  for (let i = 0; i < 64; i++) digit[alphabet.charCodeAt(i)] = i;
  function unpack(ink) {
    if (typeof ink !== "string" || ink.length !== length || /[^A-Za-z0-9+/]/.test(ink)) return null;
    const buf = new Uint8Array(samples + begin);
    for (let i = 0, j = 0; i < ink.length; ) {
      const n =
        (digit[ink.charCodeAt(i++)] << 18) |
        (digit[ink.charCodeAt(i++)] << 12) |
        (digit[ink.charCodeAt(i++)] << 6) |
        digit[ink.charCodeAt(i++)];
      buf[j++] = n >>> 16;
      buf[j++] = n >>> 8;
      buf[j++] = n;
    }
    const pix = new Uint8ClampedArray(samples * 4);
    for (let i = 0; i < samples; i++) {
      const off = buf[begin + i] * 3;
      pix.set(buf.subarray(off, off + 3), 4 * i);
      pix[4 * i + 3] = 255;
    }
    return pix;
  }

  // Build a fresh palette per view. Split the colour clouds with the largest
  // remaining error first. Giving small highlights their own bins keeps sparks
  // legible in a night shot without reducing a snow field to the same grey.
  const code = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  const square = (n) => n * n;
  const error = (r, g, b) => 3 * square(r) + 5 * square(g) + 2 * square(b);
  function palette(rgba, buf) {
    const bins = new Map();
    for (let i = 0; i < rgba.length; i += 4) {
      const r = rgba[i],
        g = rgba[i + 1],
        b = rgba[i + 2],
        id = code(r, g, b);
      let bin = bins.get(id);
      if (!bin) bins.set(id, (bin = [0, 0, 0, 0]));
      bin[0] += r;
      bin[1] += g;
      bin[2] += b;
      bin[3]++;
    }
    function cloud(points) {
      let red = 0,
        green = 0,
        blue = 0,
        weight = 0;
      const second = [0, 0, 0];
      for (const q of points) {
        red += q[0];
        green += q[1];
        blue += q[2];
        weight += q[3];
        for (let p = 0; p < 3; p++) second[p] += (q[p] * q[p]) / q[3];
      }
      const mean = [red / weight, green / weight, blue / weight];
      const loss = [red, green, blue].map((v, i) => (second[i] - v * mean[i]) * [3, 5, 2][i]);
      return {
        points,
        mean,
        axis: loss.indexOf(Math.max(...loss)),
        weight,
        score: points.length > 1 ? loss[0] + loss[1] + loss[2] : 0,
      };
    }
    const list = [cloud(Array.from(bins.values()))];
    while (list.length < 256) {
      let hi = 0;
      for (let j = 1; j < list.length; j++) if (list[j].score > list[hi].score) hi = j;
      const { points, axis, weight, score, mean } = list[hi];
      if (score <= 0) break;
      points.sort((a, b) => a[axis] * b[3] - b[axis] * a[3]);
      let r = 0,
        g = 0,
        b = 0,
        n = 0,
        best = -1,
        cut = 1;
      // At each possible cut find the exact reduction in weighted error.
      for (let j = 1; j < points.length; j++) {
        const left = points[j - 1];
        r += left[0];
        g += left[1];
        b += left[2];
        n += left[3];
        const gain = error(r - mean[0] * n, g - mean[1] * n, b - mean[2] * n) / (n * (weight - n));
        if (gain > best) {
          cut = j;
          best = gain;
        }
      }
      list[hi] = cloud(points.slice(0, cut));
      list.push(cloud(points.slice(cut)));
    }
    for (let j = 0; j < list.length; j++) {
      const color = list[j].mean;
      for (let p = 0; p < 3; p++) buf[j * 3 + p] = Math.round(color[p]);
    }
    return list.length;
  }
  function pack(rgba) {
    if (!rgba || rgba.length !== samples * 4) throw Error("画幅大小不符");
    const buf = new Uint8Array(samples + begin);
    const n = palette(rgba, buf) * 3;
    for (let i = 0; i < samples; i++) {
      const r = rgba[4 * i],
        g = rgba[4 * i + 1],
        b = rgba[4 * i + 2];
      let best = Infinity,
        at = 0;
      for (let p = 0; p < n; p += 3) {
        const loss = error(r - buf[p], g - buf[p + 1], b - buf[p + 2]);
        if (loss < best) {
          at = p;
          best = loss;
        }
      }
      buf[begin + i] = at / 3;
    }
    return encode(buf);
  }

  return {
    width,
    height,
    count,
    length,
    names,
    frames,
    letters,
    initial,
    get,
    total,
    valid,
    picture,
    title,
    write,
    pack,
    unpack,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGallery;
