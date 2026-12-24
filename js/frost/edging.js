"use strict";
// Replaceable rims. One set of folded strips, in metres at the grip,
// supplies both the rendered plates and the swept collision triangles.
const FrostEdging = (() => {
  const { abs, min, max, hypot } = Math;
  const cost = [0, 7, 2, 1, 20];
  const patterns = [
    {
      name: "原装盾边",
      short: "原边",
      use: "保留盾身原有轮廓",
      drain: 0,
      turn: 0,
      effort: 1,
      push: 1,
      material: "plate",
    },
    {
      name: "鹰眉钢檐",
      short: "钢檐",
      use: "上沿抬高 17 厘米，接高羽与下劈",
      drain: 2,
      turn: 10,
      effort: 1.09,
      push: 1.05,
      material: "plate",
    },
    {
      name: "垂羽裙甲",
      short: "裙甲",
      use: "下沿延长 16 厘米，截低羽与狼牙",
      drain: 2,
      turn: 14,
      effort: 1.06,
      push: 0.92,
      material: "bronze",
    },
    {
      name: "舷侧翼板",
      short: "翼板",
      use: "两侧各展 14 厘米，拦横扫与斜刺",
      drain: 3,
      turn: 19,
      effort: 1.18,
      push: 1.12,
      material: "plate",
    },
    {
      name: "绞革护圈",
      short: "护圈",
      use: "整圈加厚 4 厘米，缓冲擦边冲击",
      drain: 1,
      turn: 6,
      effort: 0.72,
      push: 0.64,
      material: "leather",
    },
  ];
  const valid = (n) => Number.isInteger(n) && n >= 0 && n < patterns.length;
  const worn = (g) => {
    const id = g?.s?.equip?.[9]?.imprint?.edging;
    return valid(id) ? id : 0;
  };
  const describe = (n) => patterns[n] || patterns[0];
  const struck = (b) => describe(b?.stop?.edging);
  const spread = (skin, id) => (id === 3 ? [0.115, 0.081, 0.121][skin] : id === 4 && skin !== 1 ? 0.023 : 0);
  const ease = (v) => {
    v = min(1, max(0, v));
    return v * v * (3 - 2 * v);
  };
  function extension(id, x, y) {
    switch (id) {
      case 1:
        return [ease((y - 0.115) / 0.185), x * 0.18, 0.17];
      case 2:
        return [ease((-y - 0.107) / 0.201), 0.143 * min(1, max(-1, x / 0.115)), -0.16];
      case 3:
        return [
          ease((abs(x) - 0.151) / 0.151) * ease((0.444 - abs(y)) / 0.233),
          Math.sign(x) * 0.14,
          y * 0.118,
        ];
      default: {
        const r = 0.04 / hypot(x, y);
        return [1, x * r, y * r];
      }
    }
  }
  function seam(skin, id, x, y) {
    const [k, dx, dy] = extension(id, x, y);
    // Fold the inner flange over the rim. At the ends of a plate
    // all folds converge to a single seam on the original shield.
    const z = skin ? 0.098 : 0.06;
    const at = (d, depth) => [x + k * dx * d, y + k * dy * d, z + depth * k];
    const inset = (a, depth) => [x * (1 - a * k), y * (1 - a * k), z + depth * k];
    const points = [
      inset(0.092, skin ? 0.044 : 0.022),
      inset(0.047, 0.054),
      at(0, 0.047),
      at(0.72, id === 4 ? 0.054 : 0.019),
      at(0.87, 0.029),
      at(1, -0.001),
      at(1, -0.057),
      inset(0.079, -0.063),
    ];
    return { k, points };
  }
  const cache = new Map();
  function shape(skin, id, base) {
    if (!valid(id) || !id) return null;
    const key = skin * 8 + id;
    if (cache.has(key)) return cache.get(key);
    const rows = [];
    for (let i = 0; i < base.length; i++) {
      const [x, y] = base[i],
        [a, b] = base[(i + 1) % base.length];
      const n = Math.ceil(hypot(a - x, b - y) / (id === 4 ? 0.071 : 0.101));
      for (let j = 0; j < n; j++) rows.push(seam(skin, id, x + ((a - x) * j) / n, y + ((b - y) * j) / n));
    }
    const triangles = [],
      panels = [],
      studs = [],
      cords = [];
    const add = (a, b, c, band) => triangles.push({ a, b, c, band });
    for (let i = 0; i < rows.length; i++) {
      const here = rows[i],
        next = rows[(i + 1) % rows.length];
      if (!here.k && !next.k) continue;
      const a = here.points,
        b = next.points;
      for (let j = 0; j < a.length; j++) {
        const m = (j + 1) % a.length;
        if (here.k) add(a[j], b[j], a[m], j);
        if (next.k) add(a[m], b[j], b[m], j);
      }
      if (id !== 4 && min(here.k, next.k) > 0.34) panels.push([a[2], b[2], a[3], b[3]]);
      if (id === 4) cords.push([a[1], b[3]]);
      else if (
        here.k > 0.64 &&
        (!studs.length || hypot(a[1][0] - studs.at(-1)[0], a[1][1] - studs.at(-1)[1]) > 0.113)
      )
        studs.push(a[1]);
    }
    // Include the original points of the sun shield in overall size.
    const bounds = rows.map((row) => row.points[5]).concat(base);
    if (skin === 1) bounds.push([0.533, 0], [0, 0.533], [0, -0.533]);
    const width = 2 * max(...bounds.map((p) => p[0]));
    const top = max(...bounds.map((p) => p[1])),
      bottom = min(...bounds.map((p) => p[1]));
    const result = { triangles, panels, studs, cords, width, top, bottom };
    cache.set(key, result);
    return result;
  }
  return { patterns, valid, worn, struck, describe, spread, shape, cost };
})();
if (typeof module !== "undefined") module.exports = FrostEdging;
