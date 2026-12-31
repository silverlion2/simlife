"use strict";
// Each sole changes the approach, the time to recover a dash and the
// distance a given impulse can carry the wearer. The boot, sound engine
// and caliper all read the same surface. No gameplay rolls or save state.
const FrostTraction = (() => {
  const { min, max, sin, cos, hypot, abs } = Math;
  const smooth = (t) => t * t * (3 - 2 * t);
  const grounds = [
    { name: "硬地", label: "石砖、铜板" },
    { name: "冰雪", label: "冰面、积雪" },
    { name: "栈道", label: "木板、湿甲板、浅水" },
    { name: "松土", label: "泥土、炉灰" },
  ];
  const surface = {
    stone: ["石砖", 0],
    bronze: ["铜板", 0],
    ice: ["冰面", 1],
    snow: ["积雪", 1],
    wood: ["木板", 2],
    deck: ["湿甲板", 2],
    water: ["浅水", 2],
    earth: ["泥土", 3],
    ash: ["炉灰", 3],
  };
  const group = (material) => surface[material]?.[1] ?? 0;
  const label = (material) => surface[material]?.[0] ?? "硬地";
  // Percent changes to walk speed, free travel after a shove, dash cooldown.
  const plates = [
    {
      name: "通用底",
      material: "leather",
      finish: "皮革",
      note: "平头铆钉，保持原本的步速和受力。",
      rows: [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
    },
    {
      name: "冰牙钉",
      material: "plate",
      finish: "钢齿",
      note: "钢齿咬住冰雪，离开雪地后步子略慢。",
      rows: [
        [-3, -9, 4],
        [6, -44, 4],
        [-3, -9, 4],
        [-3, -9, 4],
      ],
    },
    {
      name: "绳纹底",
      material: "cloth",
      finish: "麻绳",
      note: "交编底纹在木板和浅水上抓地，硬地容易滑。",
      rows: [
        [1, 8, 0],
        [1, 8, 0],
        [8, -31, -6],
        [4, -16, 0],
      ],
    },
    {
      name: "重铁跟",
      material: "plate",
      finish: "铁掌",
      note: "铁掌抵住冲撞，站得更稳，疾步恢复略慢。",
      rows: [
        [-7, -36, 6],
        [-7, -22, 6],
        [-7, -29, 6],
        [-7, -36, 6],
      ],
    },
    {
      name: "叶簧跟",
      material: "plate",
      finish: "簧钢",
      note: "弧形簧片加快步伐，挨打时会滑得更远。",
      rows: [
        [5, 21, -12],
        [5, 28, -12],
        [5, 21, -12],
        [5, 21, -12],
      ],
    },
  ];
  const cost = [0, 5, 2, 1, 16];
  const valid = (id) => Number.isInteger(id) && id >= 0 && id < plates.length;
  const worn = (g) => g.s?.equip?.[3]?.imprint?.sole ?? 0;
  const row = (id, k) => (plates[id] || plates[0]).rows[k] ?? plates[0].rows[0];
  const factor = (value) => 1 + value * 0.01;
  const sample = (g, id = worn(g)) => row(id, id ? group(paving(g, g.h.x, g.h.z)) : 0);
  const step = (g) => factor(sample(g)[0]);
  const travel = (g) => factor(sample(g)[1]);
  const dash = (g) => factor(sample(g)[2]);
  // Match the world-space rain field in Art.canals. Rock albedo affects
  // the engraved paving, so sample the central pool, away from that edge.
  function rain(x, z) {
    const fract = (v) => v - Math.floor(v);
    function hash(i, j) {
      const a = fract(i * 0.1031),
        b = fract(j * 0.103),
        c = fract(i * 0.0973);
      const q = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      return fract((a + b + q * 2) * (c + q));
    }
    const i = Math.floor(x),
      j = Math.floor(z);
    const u = smooth(x - i),
      v = smooth(z - j);
    const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
    const base = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
    return top + (base - top) * v;
  }
  function paving(g, x, z) {
    if (g.range) {
      const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
      if (R.bridge(x,z)) return "wood";
      if (R.water(x,z) < .18) return "water";
      if (R.road(x,z) < 1.42) return "stone";
      const zone = R.biome(x,z);
      return zone===1?"ash":zone===2?"snow":"earth";
    }
    if (g.delve) {
      const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
      const m = g.delve.map,
        n = C.index(x, z),
        tile = m.tiles[n];
      if (!tile) return null;
      if (tile === 2) return "wood";
      if (tile === 3) return "bronze";
      const depth =
        0.71 * rain(x * 0.357, z * 0.357) +
        0.174 * rain(x * 3.68, z * 3.68) +
        0.116 * rain(x * 1.389, z * 1.389);
      return depth > 0.664 ? "water" : "stone";
    }
    if (g.abbey) return Math.hypot(x, z) > 9.14 ? "bronze" : "stone";
    if (g.prism) return Math.hypot(x,z)>8.34 ? "bronze" : "ice";
    if (g.wreck || g.boarding) return "deck";
    if (g.town) return min(abs(x) - 2.8, abs(z) - 2.45) > 0.341 ? "earth" : "stone";
    if (g.zone === 3) return "water";
    if (g.zone === 4 || g.finale) return "bronze";
    if (g.zone === 5) return "stone";
    const r = hypot(x, z);
    const noise = 0.5 + 0.27 * sin(x * 1.24 - sin(z * 2.9)) + 0.23 * sin(-z * 0.91 + sin(x * 2.23));
    if (g.zone === 0) return noise > 0.446 ? "earth" : "stone";
    if (g.zone === 1) return r + noise > 7.2 ? "ash" : "stone";
    if (g.zone === 2) return r + noise * 1.43 > 6.32 ? "snow" : "ice";
    return "stone";
  }
  return {
    plates,
    cost,
    valid,
    grounds,
    group,
    label,
    worn,
    row,
    sample,
    factor,
    step,
    travel,
    dash,
    paving,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTraction;
