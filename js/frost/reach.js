"use strict";
// All positions in the Reach are world metres, with +z pointing south.
// Keep the roads, cart tracks and collision cover authored in one place:
// the map, physical world, caravans and both cameras use these exact points.
const FrostReach = (() => {
  const { hypot, abs, min, max, sin, cos, PI, floor, ceil } = Math;
  const gap = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const point = (x, z) => ({ x, z });
  const spawn = point(0, 55);
  const regions = ["松影林地", "灰烬炉谷", "寒杉雪岭", "沉帆海岬", "北港外道", "麦浪原"];
  const bounds = { x: 124, z: 107 };
  const names = ["暮林遗迹", "燎骨熔炉", "永夜王庭"];
  function biome(x, z) {
    if ((z < -34 + 6 * sin(x * 0.08) && x < 16) || (x < -52 && z < -6 + 6 * sin(x * 0.17))) return 2;
    if (x > 33 + cos(z * 0.1) * 6 && z < 12 + 8 * sin(x * 0.09)) return 1;
    if (x > 34 + sin(z * 0.11) * 5) return 3;
    if ((z > 28 && x >= -27) || (z > 63 && x >= -34)) return 4;
    if (z > 24 + 4 * sin(x * 0.1) && x < -23) return 5;
    return 0;
  }
  function shore(x, z) {
    const bank = (1 - hypot(x / 117, z / 98)) * 103;
    const bay = 16 * Math.exp(-((x * x) / 410 + ((z - 87) * (z - 87)) / 470));
    const lee = x > 92 ? 2.86 * Math.exp(-((x - 121) ** 2 / 260 + (z * z) / 390)) : 0;
    return (
      bank +
      2.22 * sin(z * 0.23 + x * 0.12) +
      1.58 * cos(x * 0.21 - z * 0.12) +
      0.78 * sin(z * 0.53 + x * 0.28) -
      bay -
      lee
    );
  }
  const channel = (side, z) => side * 38 + 4 * sin(z * 0.079 + side * 0.4) + 1.45 * sin(0.19 * z);
  const width = (side, z) => 3.55 + sin(z * 0.14 + side) * 0.65 + 0.45 * cos(z * 0.29);
  function water(x, z) {
    return min(shore(x, z), abs(x - channel(-1, z)) - width(-1, z), abs(x - channel(1, z)) - width(1, z));
  }
  const bridges = [];
  for (const i of [-1, 1])
    for (const z of [-44, 4, 42])
      bridges.push({ x: channel(i, z), z, angle: PI / 2, len: 17.5, width: 5.8 });
  function bridge(x, z, r = 0.0) {
    return bridges.some((b) => abs(x - b.x) <= b.len / 2 && abs(z - b.z) <= b.width / 2 - 0.29 - r);
  }
  const land = (x, z, r = 0.32) => water(x, z) > r + 0.32 || bridge(x, z, r);
  const sites = [];
  function site(kind, name, x, z, r, zone = 0, angle = 0) {
    sites.push({ id: sites.length, name, kind, x, z, r, zone, angle });
  }
  site("harbor", "霜港北门", 0, 62, 5.2, 0, PI);
  site("inn", "鹿角驿", -61, 11, 3.45, 0, 2.36);
  site("inn", "锻锤驿", 64, -7, 3.45, 1, -1.88);
  site("inn", "松雪驿", -9, -45, 3.45, 2, 1.13);
  site("ruin", names[0], -90, -14, 3.6, 0, 1.25);
  site("ruin", names[1], 79, -49, 3.6, 1, -0.94);
  site("ruin", names[2], -47, -68, 3.6, 2, 1.17);
  site("cape", regions[3], 87, 37, 4.2, 0, -1.96);
  site("roost", "松影河谷", -21, 16, 2.25, 0, 1.75);
  site("roost", "焰铜矿桥", 21, -32, 2.25, 1, -1.1);
  site("roost", "月沉海门", -68, -32, 2.25, 2, 1.61);
  site("watch", "西风塔", -69, 49, 1.15, 0, 2.5);
  site("watch", "观潮火台", 48, 55, 1.15, 1, 2);
  site("watch", "天光哨", 9, -80, 1.15, 2);
  for (const [x, z, zone] of [
    [-103, 4, 0],
    [-85, 43, 0],
    [94, -35, 1],
    [70, 62, 1],
    [-69, -64, 2],
    [-17, -84, 2],
  ])
    site("cache", ["林下遗箱", "铜锁遗箱", "霜纹遗箱"][zone], x, z, 0.86, zone, x < 0 ? 1 : -1);
  const runes = ["狼群的誓言", "灰羽的誓言", "造钟人的誓言", "守灯人的誓言", "引航人的誓言", "渡鸦的誓言"];
  [
    [-52, 24, 0],
    [-18, -19, 0],
    [52, -53, 1],
    [80, 13, 1],
    [-89, -46, 2],
    [19, -64, 2],
  ].forEach(([x, z, q], i) => site("cairn", runes[i], x, z, 1.05, q, x < 0 ? 1 : -1));
  for (const [x, z, q] of [
    [10, 33, 0],
    [-72, 25, 0],
    [-28, -3, 0],
    [51, -15, 1],
    [93, -8, 1],
    [11, -48, 1],
    [-51, 62, 2],
    [25, 74, 2],
    [73, 46, 2],
  ])
    site("herb", ["野薄荷", "焰晶矿", "潮汐珠"][q], x, z, 0.56, q);
  const camps = [
    [-19, 29, 0],
    [14, -4, 0],
    [-90, 10, 0],
    [-54, 36, 0],
    [78, 22, 1],
    [57, -27, 1],
    [19, -19, 1],
    [89, -25, 1],
    [-20, -63, 2],
    [-56, -51, 2],
    [-84, -29, 2],
    [5, -59, 2],
  ].map(([x, z, zone], id) => ({ x, z, zone, id }));
  // The long straight spans are bridges. Intermediate points deliberately
  // vary the bends of the road; every wagon track closes without a teleport.
  const left = [
    [0, 18],
    [-12, 10],
    [-26, 4],
    [-51, 4],
    [-63, 3],
    [-74, -6],
    [-80, -4],
    [-80, 13],
    [-73, 32],
    [-63, 41],
    [-51, 42],
    [-26, 42],
    [-11, 40],
    [0, 31],
  ];
  const right = [
    [0, 18],
    [11, 13],
    [25, 4],
    [52, 4],
    [58, -10],
    [63, -24],
    [72, -41],
    [64, -45],
    [54, -44],
    [24, -44],
    [9, -39],
    [0, -35],
    [-3, -25],
    [1, -12],
    [0, 0],
  ];
  const south = [
    [6, 45],
    [3, 51],
    [0, 55],
    [-6, 49],
    [-11, 40],
    [0, 31],
    [13, 40],
  ];
  const tracks = [left, right, south].map((p) => p.map(([x, z]) => point(x, z)));
  const roads = tracks.map((path) => [...path, path[0]]);
  for (const p of [
    [
      [0, 0],
      [0, 18],
      [0, 31],
      [0, 55],
    ],
    [
      [0, 31],
      [13, 40],
      [24, 42],
      [53, 42],
      [64, 37],
      [78, 33],
      [75, 24],
      [63, 11],
      [52, 4],
    ],
    [
      [53, 42],
      [53, 53],
      [62, 58],
    ],
    [
      [-63, 41],
      [-67, 45],
      [-79, 40],
    ],
    [
      [-80, -4],
      [-84, -12],
    ],
    [
      [-51, 4],
      [-57, -9],
      [-63, -26],
      [-61, -37],
      [-52, -44],
      [-26, -44],
      [-12, -40],
      [0, -35],
    ],
    [
      [-61, -37],
      [-74, -43],
      [-81, -42],
    ],
    [
      [-52, -44],
      [-67, -53],
      [-65, -60],
    ],
    [
      [-52, -44],
      [-54, -58],
      [-52, -64],
    ],
    [
      [-26, -44],
      [-20, -61],
      [-18, -70],
      [-7, -74],
      [7, -76],
      [15, -66],
    ],
    [
      [0, -35],
      [7, -46],
      [5, -57],
      [-2, -70],
      [-7, -74],
    ],
    [
      [-26, 4],
      [-19, -5],
      [-16, -14],
      [-3, -25],
    ],
    [
      [64, -45],
      [59, -55],
    ],
    [
      [58, -10],
      [73, -17],
      [82, -12],
      [88, -6],
    ],
    [
      [13, 40],
      [20, 56],
      [26, 69],
    ],
    [
      [-51, 42],
      [-52, 52],
      [-48, 58],
    ],
    [
      [13, 40],
      [25, 26],
      [25, 4],
    ],
    [
      [11, 13],
      [6, 24],
      [0, 31],
    ],
    [
      [-26, 42],
      [-27, 29],
      [-22, 23],
      [-14, 18],
      [-12, 10],
    ],
  ])
    roads.push(p.map(([x, z]) => point(x, z)));
  const segments = roads.flatMap((path) =>
    path.slice(1).map((b, i) => {
      const a = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      return { x: a.x, z: a.z, dx, dz, inv: 1 / (dx * dx + dz * dz) };
    })
  );
  function road(x, z) {
    let d = 1e6;
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i],
        a = x - s.x,
        b = z - s.z,
        t = max(0, min(1, (a * s.dx + b * s.dz) * s.inv));
      const u = a - s.dx * t,
        v = b - s.dz * t;
      d = min(d, u * u + v * v);
    }
    return Math.sqrt(d);
  }

  // Scenery is deterministic and independent of player rolls. A compact
  // spatial hash avoids walking through every tree on each dash sub-step.
  const clearings = [point(-29, 55), point(101, 7), point(-1, -75)];
  const trees = [],
    rocks = [],
    buckets = new Map();
  function register(b) {
    const r = b.r + 2;
    for (let j = floor((b.z - r) / 8); j <= floor((b.z + r) / 8); j++)
      for (let i = floor((b.x - r) / 8); i <= floor((b.x + r) / 8); i++) {
        const key = i + 64 * j;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(b);
      }
  }
  for (const site of sites) register(site);
  function contact(x, z, r = 0.42) {
    const nearby = buckets.get(floor(x / 8) + 64 * floor(z / 8));
    if (nearby)
      for (let i = 0; i < nearby.length; i++) {
        const b = nearby[i];
        if ((x - b.x) ** 2 + (z - b.z) ** 2 < (r + b.r) ** 2) return b;
      }
    return null;
  }
  const free = (x, z, r = 0.42) =>
    Number.isFinite(x) && Number.isFinite(z) && land(x, z, r) && !contact(x, z, r);
  // Preserve the approach and the view of the lintel from a walking camera.
  function forecourt(p) {
    return sites.slice(0, 4).some((v) => {
      const x = p.x - v.x,
        z = p.z - v.z,
        a = sin(v.angle),
        b = cos(v.angle);
      const f = x * a + z * b;
      return f > 0 && f < v.r + 7 + p.r && abs(x * b - z * a) < 2.25 + p.r;
    });
  }
  function sow() {
    let seed = 246897631;
    const roll = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    function plant(a, n, big) {
      for (let i = 0; i < n * 45 && a.length < n; i++) {
        const x = roll() * 230 - 115,
          z = roll() * 190 - 95;
        const q = biome(x, z);
        if (!big && (q === 1 || q === 4 || q === 5) && roll() < 0.45) continue;
        const r = big ? 0.81 + roll() * 1.02 : 0.26 + roll() * 0.22;
        if (!land(x, z, r) || contact(x, z, r + 1.47) || road(x, z) < r + 2.27) continue;
        const b = { x, z, r, style: floor(roll() * 32) };
        if (
          clearings.some((p) => gap(p, b) < 8.9 + b.r) ||
          forecourt(b) ||
          sites.some((v) => gap(v, b) < v.r + r + 2.1) ||
          camps.some((v) => gap(v, b) < 6 + r) ||
          gap(tracks[2][0], b) < r + 3
        )
          continue;
        if (a.some((v) => gap(v, b) < v.r + r + (big ? 3.5 : 1.78))) continue;
        register(b);
        a.push(b);
      }
    }
    plant(rocks, 110, true);
    plant(trees, 520, false);
  }
  sow();
  // Keep the relief sample in the survey. The blade and the rendered
  // rock need the same height; advancing the shape seed once here preserves
  // the remaining draws used for the buttresses and cracks.
  const cover = new Map();
  for (const b of rocks) {
    const start = floor(b.z * 1059 - b.x * 761) + b.style * 1979;
    const seed = (Math.imul(1664525, start) + 1013904223) >>> 0;
    cover.set(b, { height: b.r * (0.623 + 1.017 * (seed / 4294967296)), material: "stone", seed });
  }
  for (const b of trees) cover.set(b, { height: 5, material: "wood" });
  for (const b of sites) {
    if (b.kind === "herb") continue;
    const wood = ["inn", "watch", "roost", "cache"].includes(b.kind);
    const height = b.kind === "cache" ? 0.82 : b.kind === "cairn" ? 1.86 : 4.7;
    cover.set(b, { height, material: wood ? "wood" : "stone" });
  }
  // Find the first time of contact against a cylinder expanded by the
  // weapon radius. The hash already carries a two metre halo per body.
  // Query each crossed stretch at its midpoint, never stepping the hit
  // itself. Even a shallow arrow at the boundary of a cell must register.
  function obstacle(a, b, pad = 0.029) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      length = hypot(dx, dz);
    if (!Number.isFinite(length) || length > 376 || !Number.isFinite(pad) || pad < 0 || pad > 1.5)
      return null;
    const vx = length ? dx / length : 0,
      vz = length ? dz / length : 0;
    const steps = max(1, ceil(length / (4 - pad * 2)));
    let nearest = Infinity,
      hit,
      last;
    for (let i = 0; i < steps; i++) {
      if (nearest < (length * i) / steps) break;
      const fraction = (i + 0.5) / steps;
      const key = floor((a.x + fraction * dx) / 8) + 64 * floor((a.z + fraction * dz) / 8);
      if (key === last) continue;
      last = key;
      const nearby = buckets.get(key);
      if (!nearby) continue;
      for (const body of nearby) {
        if (!cover.has(body)) continue;
        const x = body.x - a.x,
          z = body.z - a.z;
        const along = x * vx + z * vz,
          radius = body.r + pad;
        const outside = x * x + z * z - radius * radius;
        const disc = along * along - outside;
        if (disc < 0 || (outside > 0 && along < 0)) continue;
        const at = max(0, along - Math.sqrt(disc));
        if (at > length || at >= nearest) continue;
        nearest = at;
        hit = body;
      }
    }
    if (!hit) return null;
    const dx0 = hit.x - a.x - vx * nearest,
      dz0 = hit.z - a.z - vz * nearest;
    const dist = hypot(dx0, dz0);
    const nx = dist > 1e-8 ? dx0 / dist : vx,
      nz = dist > 1e-8 ? dz0 / dist : length ? vz : 1;
    const { height, material } = cover.get(hit);
    return {
      x: hit.x - hit.r * nx,
      z: hit.z - hit.r * nz,
      nx,
      nz,
      at: nearest,
      height,
      material,
      crate: null,
    };
  }
  const warp = (v) => !!v && ["inn", "watch", "harbor"].includes(v.kind);
  const seen = (s, i) => !!s?.range?.seen?.[i];
  const done = (s, i) => !!s?.range?.done?.[i];
  const taken = (g, i) => !!g.range?.taken?.[i];
  function door(v) {
    if (!v?.kind) return v;
    if (v.id === 0) return { ...spawn };
    const d = v.r + 1.7;
    for (let i = 0; i < 24; i++) {
      const a = v.angle + ((i % 2 ? -1 : 1) * ceil(i / 2) * PI) / 12;
      const p = point(v.x + sin(a) * d, v.z + cos(a) * d);
      if (free(p.x, p.z, 0.62)) return p;
    }
    return null;
  }
  function clear(a, b, r = 0.12, step = 0.28) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      n = ceil(hypot(dx, dz) / step);
    if (!Number.isFinite(n) || n > 1300) return false;
    for (let i = 1; i <= n; i++) if (!free(a.x + (dx * i) / n, a.z + (dz * i) / n, r)) return false;
    return true;
  }
  const bodyRadius = 0.39;
  // A shove and an ordinary step have the same footprint. Check the dry
  // approach too. Another bank across a narrow channel is not a wall.
  function sweepBody(unit, dx, dz) {
    const p = obstacle(unit, point(unit.x + dx, unit.z + dz), bodyRadius);
    if (!p) return null;
    const distance = max(0, p.at - 1e-6);
    const t = distance / (hypot(dx, dz) || 1);
    if (!clear(unit, point(unit.x + t * dx, unit.z + t * dz), bodyRadius, 0.18)) return null;
    return { ...p, distance };
  }
  function move(unit, dx, dz, r = bodyRadius) {
    const n = min(300, max(1, ceil(hypot(dx, dz) / 0.18)));
    const x = dx / n,
      z = dz / n;
    for (let i = 0; i < n; i++) {
      if (free(unit.x + x, unit.z + z, r)) {
        unit.x += x;
        unit.z += z;
        continue;
      }
      const o = contact(unit.x + x, unit.z + z, r);
      if (o) {
        const d = max(0.01, gap(unit, o)),
          nx = (unit.x - o.x) / d,
          nz = (unit.z - o.z) / d;
        const k = min(0, nx * x + nz * z);
        if (free(unit.x + x - k * nx, unit.z + z - k * nz, r)) {
          unit.x += x - k * nx;
          unit.z += z - k * nz;
          continue;
        }
      }
      if (x && free(unit.x + x, unit.z, r)) unit.x += x;
      if (z && free(unit.x, unit.z + z, r)) unit.z += z;
    }
  }
  return {
    bounds,
    spawn,
    clearings,
    biome,
    regions,
    names,
    sites,
    camps,
    rocks,
    trees,
    shore,
    water,
    land,
    bridge,
    channel,
    width,
    bridges,
    road,
    roads,
    tracks,
    free,
    contact,
    bodyRadius,
    sweepBody,
    obstacle,
    rockProfile: (b) => cover.get(b),
    warp,
    seen,
    done,
    taken,
    clear,
    door,
    move,
    gap,
    point,
  };
})();
if (typeof module !== "undefined") module.exports = FrostReach;
