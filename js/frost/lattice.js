"use strict";
// A pose stores a pivot (0..24) and a quarter turn (0..3). The save
// contains no precomputed bonuses, occupied cells or damage values.
const FrostLattice = (() => {
  const width = 5,
    heart = 12,
    count = 12,
    life = 5;
  const seats = [10, 2, 14, 22];
  const paths = [
    {
      name: "钢",
      color: "#ffd387",
      seat: "西",
      title: "裂砧",
      primer: "第三击或蓄力",
      effect: "提高本击破防力，猛击撼动重甲。",
      power: 67,
    },
    {
      name: "焰",
      color: "#ff8659",
      seat: "北",
      title: "流火",
      primer: "天陨",
      effect: "引爆 3.8 米内的敌群，溅射六成伤害。",
      power: 78,
    },
    {
      name: "霜",
      color: "#82e6ff",
      seat: "东",
      title: "冰棱",
      primer: "霜旋",
      effect: "单体高伤，冰封普通目标至少 0.8 秒。",
      power: 131,
    },
    {
      name: "雷",
      color: "#dba2ff",
      seat: "南",
      title: "逐电",
      primer: "雷链",
      effect: "依次跃向 6 米内两名敌人，每跳保留七成。",
      power: 89,
    },
  ];
  const pair = [
      [0, 0],
      [1, 0],
    ],
    corner = [...pair, [0, 1]];
  const pieces = [
    { name: "锻铁针", shape: pair, bonus: { steel: 3 } },
    { name: "余烬针", shape: pair, bonus: { fire: 4 } },
    { name: "雪松针", shape: pair, bonus: { ice: 4 } },
    { name: "夜航针", shape: pair, bonus: { storm: 4 } },
    { name: "城垛", shape: corner, bonus: { armor: 12, force: 7 } },
    { name: "赤舌", shape: [...pair, [-1, 0]], bonus: { combo: 9, finish: 6 } },
    { name: "寒翼", shape: corner, bonus: { freeze: 9, resist: 3 } },
    { name: "折光", shape: [...pair, [-1, 0]], bonus: { pierce: 4, drain: 1 } },
    { name: "壁炉", shape: [...corner, [1, 1]], bonus: { block: 3, vital: 24 } },
    { name: "日冕", shape: [...corner, [-1, 0]], bonus: { crit: 2, fury: 12 } },
    { name: "长帆", shape: [...corner, [0, -1], [0, -2]], bonus: { tempo: 4, magic: 5 } },
    { name: "飞弧", shape: [...corner, [1, -1]], bonus: { haste: 5, wind: 3 } },
  ];
  const blank = () => pieces.map(() => -1);
  const cross = () => [61, 82, 13, 42, ...blank().slice(4)];
  const initial = () => ({ version: 1, ranks: pieces.map((_, i) => (i < 4 ? 1 : 0)), poses: blank() });
  const ok = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const full = (a) => Array.isArray(a) && a.length === count;
  const same = (a, b) => full(a) && full(b) && a.every((p, i) => p === b[i]);
  function shape(i, turn) {
    if (!ok(i, count - 1) || !ok(turn, 3)) return [];
    return pieces[i].shape.map(([x, y]) => {
      for (let t = 0; t < turn; t++) [x, y] = [-y, x];
      return [x || 0, y || 0];
    });
  }
  function cells(i, pose) {
    if (!ok(pose, 99) || !ok(i, count - 1)) return [];
    const x = pose % width,
      y = Math.floor(pose / width) % width;
    return shape(i, Math.floor(pose / 25)).map(([dx, dy]) =>
      ok(x + dx, 4) && ok(y + dy, 4) ? x + dx + (y + dy) * width : -1,
    );
  }
  function grid(ranks, poses) {
    if (!full(ranks) || !full(poses)) return null;
    const board = Array(25).fill(-1);
    board[heart] = count;
    for (let i = 0; i < count; i++) {
      if (!ok(ranks[i], 3) || (i < 4 && !ranks[i])) return null;
      if (poses[i] === -1) continue;
      if (!ranks[i] || !ok(poses[i], 99)) return null;
      for (const j of cells(i, poses[i])) {
        if (j < 0 || board[j] !== -1) return null;
        board[j] = i;
      }
    }
    return board;
  }
  const valid = (o) => !!o && o.version === 1 && !!grid(o.ranks, o.poses);
  function move(o, poses, i, cell, turn = 0) {
    if (!ok(i, count - 1) || !ok(turn, 3) || !o.ranks[i] || !full(poses) || (cell !== -1 && !ok(cell, 24)))
      return null;
    const next = poses.slice();
    next[i] = cell < 0 ? -1 : cell + turn * 25;
    return grid(o.ranks, next) ? next : null;
  }
  function bonus(i, rank) {
    const out = {};
    if (!ok(i, count - 1) || !ok(rank, 3) || !rank) return out;
    for (const [key, base] of Object.entries(pieces[i].bonus))
      out[key] = Math.round(base * (0.5 + 0.5 * rank));
    return out;
  }
  // Every cell of a connected polyomino conducts. Off-color pieces can
  // bridge a gap but only matching colors can energize the four sockets.
  function read(o, poses = o.poses) {
    const board = grid(o.ranks, poses);
    if (!board) return null;
    const on = pieces.map(() => false),
      links = pieces.map(() => new Set()),
      stats = {};
    const lit = new Set([heart]);
    for (const j of lit) {
      const x = j % 5;
      for (const n of [j - 5, j + 5, x ? j - 1 : -1, x < 4 ? j + 1 : -1]) {
        const p = board[n],
          q = board[j];
        if (p == null || p < 0 || p === count) continue;
        lit.add(n);
        on[p] = true;
        if (q !== count && p !== q && p % 4 === q % 4) links[p].add(q);
      }
    }
    let powered = 0,
      dormant = 0;
    poses.forEach((pose, i) => {
      if (pose < 0) return;
      if (!on[i]) {
        dormant++;
        return;
      }
      powered++;
      for (const [key, v] of Object.entries(bonus(i, o.ranks[i]))) stats[key] = (stats[key] || 0) + v;
    });
    const channels = seats.map((j, id) => {
      const origin = board[j];
      if (!lit.has(j) || origin % 4 !== id) return null;
      const cluster = new Set([origin]);
      for (const tile of cluster) for (const other of links[tile]) cluster.add(other);
      let boost = 0;
      for (const tile of cluster) boost += (o.ranks[tile] - 1) * 6 + (tile === origin ? 0 : 15);
      return { origin, size: cluster.size, boost, power: Math.round(paths[id].power * (1 + boost / 100)) };
    });
    return { board, stats, on, channels, powered, dormant };
  }
  function apply(g, poses) {
    const o = g.s.lattice;
    if (!g.town || !grid(o.ranks, poses) || same(o.poses, poses)) return false;
    o.poses = poses.slice();
    g.home();
    return true;
  }
  // Refining draws on both campaigns. Only the final rank requires a
  // municipal seal. Never debit a quote that has already been accepted.
  function price(s, i) {
    if (!ok(i, count - 1)) return null;
    const rank = s.lattice.ranks[i];
    if (!ok(rank, 2)) return null;
    const tier = Math.floor(i / 4),
      route = i % 4;
    const need = [0, 1, 2][tier],
      min = Math.max(need, rank);
    const core = 1 + tier + Math.max(0, rank - 1) * 2;
    const loot = 3 + tier * 4 + (rank === 2 ? 9 : rank * 2);
    const seals = rank === 2 ? 1 : 0,
      gold = 15 + 7 * tier + rank * 11;
    const open = !min || !!s.wins[min - 1];
    const afford =
      open &&
      s.stock[3] >= core &&
      s.stock[4] >= gold &&
      s.civic.seals >= seals &&
      s.company.loot[route] >= loot;
    return { rank, route, core, loot, seals, gold, min, open, afford };
  }
  function refine(g, i, expected) {
    const s = g.s,
      q = price(s, i);
    if (!g.town || !q?.afford || q.rank !== expected) return false;
    s.stock[3] -= q.core;
    s.stock[4] -= q.gold;
    s.civic.seals -= q.seals;
    s.company.loot[q.route] -= q.loot;
    s.lattice.ranks[i]++;
    g.home();
    return true;
  }
  // One primer per enemy. J can discharge a spell at any point in
  // the combo, but only a finisher (or a weapon art) sets the steel mark.
  // No echoes, pets, damage over time or reflected projectiles re-enter.
  function strike(g, e, source, combo, channels) {
    if (e.shield || e.anchor || e.hp <= 0 || g.town || !channels) return null;
    const weapon = ["blade", "arrow", "spark"].includes(source);
    const art = ["art", "salvo", "collapse"].includes(source);
    const id =
      weapon || art ? 0 : source === "meteor" ? 1 : source === "frost" ? 2 : source === "chain" ? 3 : -1;
    if (id < 0) return null;
    const old = e.star;
    const change = old && old.until > g.time && old.id !== id && channels[old.id];
    if (change || old?.until <= g.time) delete e.star;
    if (channels[id] && (id || combo || art)) e.star = { id, until: g.time + life };
    if (!change) return null;
    return { id: old.id, power: change.power, amount: (g.attributes.attack * change.power) / 100 };
  }
  function expire(g, e) {
    if (e.star && (e.shield || e.hp <= 0 || e.star.until <= g.time)) delete e.star;
  }
  const distance = (p, q) => Math.hypot(q.x - p.x, q.z - p.z);
  const splash = ["", "starFire", "", "starArc"];
  // Keep the direct part inside one primary contact. Secondary hits are
  // ordinary, separately mitigated contacts. Two overlapping blasts on the
  // same animation frame cannot cascade around a tightly packed wave.
  function burst(g, e, pulse) {
    const { id, amount } = pulse;
    if (id !== 1 && id !== 3) return;
    const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
    const seen = new Set([e]);
    const available = (q) => !seen.has(q) && q.hp > 0 && !q.shield && !q.anchor && !(q.starEcho > g.time);
    function arc(from, q, scale) {
      seen.add(q);
      q.starEcho = g.time + 0.12;
      if (id === 3) g.emit("bolt", { a: from, b: q });
      g.hit(q, amount * scale, splash[id], from, 0.42);
    }
    if (id === 1) {
      for (const q of g.enemies) if (available(q) && distance(e, q) <= 3.8 && B.line(g, e, q)) arc(e, q, 0.6);
    } else {
      let from = e;
      for (const scale of [0.7, 0.49]) {
        const next = g.enemies
          .filter(available)
          .filter((q) => distance(from, q) <= 6 && B.line(g, from, q))
          .sort((a, b) => distance(from, a) - distance(from, b))[0];
        if (!next) break;
        arc(from, next, scale);
        from = next;
      }
    }
  }
  return {
    width,
    heart,
    seats,
    count,
    life,
    paths,
    pieces,
    initial,
    blank,
    cross,
    same,
    shape,
    cells,
    grid,
    valid,
    move,
    bonus,
    read,
    apply,
    price,
    refine,
    strike,
    expire,
    burst,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLattice;
