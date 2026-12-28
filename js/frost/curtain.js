"use strict";
// South Quay's ramparts occupy the ordinary city grid. A gatehouse keeps
// its road and paving. Supply can turn corners but cannot jump open water,
// a street without a gatehouse, or even one unbuilt length of parapet.
const FrostCurtain = (() => {
  const wall = 16, gate = 17, tower = 18;
  const lane = (x) => x < 6 ? 0 : x < 11 ? 1 : 2;
  const names = ["西闸", "中闸", "东闸"];
  const hpLimit = 24, powerLimit = 10;
  const road = (t) => t?.k === 0 || t?.k === gate;
  const fort = (t) => t?.k === wall || t?.k === tower || t?.k === gate;
  const rules = [
    // Same format as the other borough tiles. The gate price is for the
    // stonework above an existing street. Grade two is its paved road.
    ["城墙", "拖动筑墙，紧接通桥头的城门。每段给所在外闸加 4 耐久，上限 24。", 1, 1, 1, 0, 1, 0, 3, 1, 0, 3, 0, 4],
    ["城门", "在已铺街道上架门，四面通行。铺装保留，拆门留路。桥头本身不可改建。", 1, 1, 1, 0, 2, 1, 8, 4, 0, 6, 0, 4],
    ["烽塔", "接亮起的墙段。器械威力或修补 +5%，上限 10%。两格内火险增速减 3，不叠加。", 1, 1, 1, 0, 1, 2, 12, 8, 0, 10, 0, 4],
  ];
  function chart(cells, tiles, around, xy, bridge) {
    const parts = tiles.filter(fort);
    if (!parts.length) return null;
    const source = new Int16Array(cells.length).fill(-1);
    const joins = new Uint8Array(cells.length);
    const cover = new Set();
    const lanes = names.map(() => ({ hp: 0, power: 0 }));
    const queue = /** @type {number[]} */ ([]);
    for (const t of parts) {
      const i = t.at;
      around[i].forEach((j, d) => {
        if (fort(cells[j]) && !(t.k === gate && cells[j].k === gate)) joins[i] |= 1 << d;
      });
      if (t.k === gate && bridge.cost[i] < 32767) {
        source[i] = i;
        queue.push(i);
      }
    }
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n];
      for (const j of around[i]) {
        const t = cells[j];
        if (source[j] >= 0 || !fort(t) || t.k === gate) continue;
        // A tower must get its provisions from a built wall, even at
        // a corner. Once lit, it can pass them on to another wall.
        if (t.k === tower && cells[i].k !== wall) continue;
        source[j] = source[i];
        queue.push(j);
      }
    }
    for (const i of queue) {
      const t = cells[i], row = lanes[lane(xy(i)[0])];
      if (t.k === wall) row.hp = Math.min(hpLimit, row.hp + 4);
      if (t.k !== tower) continue;
      row.power = Math.min(powerLimit, row.power + 5);
      const light = (at) => {
        const building = cells[at];
        if (building?.k && !fort(building) && building.k !== 10) cover.add(building.at);
      };
      for (const step of around[i]) {
        if (step < 0) continue;
        light(step);
        for (const next of around[step]) light(next);
      }
    }
    return { source, joins, cover, lanes, parts, live: queue.length };
  }
  // A dragged wall follows the longer axis first, then turns once. Never
  // reroute a player's wall around a house, demolish a road or buy a gate.
  function trace(net, from, to, color, board) {
    const { cells } = net;
    const marks = /** @type {number[]} */ ([]), ops = /** @type {any[]} */ ([]);
    let error = "";
    if (!board.land(from) || !board.land(to)) return { marks, ops, error: "需要完整陆地" };
    let [x, y] = board.xy(from);
    const [tx, ty] = board.xy(to);
    const horizontal = Math.abs(tx - x) >= Math.abs(ty - y);
    for (;;) {
      const i = board.index(x, y), t = cells[i];
      marks.push(i);
      if (!board.land(i)) error ||= "墙线经过海面";
      else if (!t) ops.push(board.place(i, wall, 0, color));
      else if (i === board.gate) error ||= "给桥头留出空位";
      else if (!t.k) error ||= board.address(i) + " 有街道，先在路上建城门";
      else if (!fort(t)) error ||= board.address(i) + " 已有建筑";
      if (x === tx && y === ty) break;
      if (x !== tx && (horizontal || y === ty)) x += Math.sign(tx - x);
      else y += Math.sign(ty - y);
    }
    return { marks, ops, error };
  }
  return { wall, gate, tower, rules, road, fort, lane, names, hpLimit, powerLimit, chart, trace };
})();
if (typeof module !== "undefined") module.exports = FrostCurtain;
