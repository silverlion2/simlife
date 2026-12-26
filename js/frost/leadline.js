"use strict";
// East = +x, north = -z. These are the same soundings used for collision,
// visible land, the brass compass and the paper chart. Metres and seconds.
const FrostLeadline = (() => {
  /** @typedef {[string,number,number,number]} Station */
  /** @type {Array<{start:number[],span:number[],wind:number[],home?:number[],
   * marks:[string,number,number][],land:[number,number,number,string][],finds:[number,number,string][],
   * banks:number[][],mines:number[][],crossings:number[][],ships:Station[],storm?:boolean,escort?:number[],ghosts?:number[][]}>} */
  const surveys = [
    {
      start: [0, 65, 0],
      span: [77, 101],
      wind: [-0.24, 0.17],
      home: [0, 82],
      marks: [
        ["rescue", 0, 30],
        ["rescue", -29, -22],
        ["rescue", 25, -66],
        ["home", 0, 76],
      ],
      land: [
        [-28, 79, 13, "town"],
        [29, 85, 15, "beacon"],
        [-47, 36, 17, "pine"],
        [-26, 15, 5, "reef"],
        [41, 27, 13, "pine"],
        [53, 5, 6, "reef"],
        [-57, -9, 12, "spire"],
        [-4, -7, 6, "reef"],
        [-14, -53, 9, "pine"],
        [60, -61, 18, "spire"],
        [42, -36, 7, "reef"],
        [-45, -76, 14, "pine"],
      ],
      finds: [
        [-38, -1, "bottle"],
        [23, -52, "bottle"],
        [17, 12, "repair"],
      ],
      banks: [[17, -19, 14, -0.48, 0.8]],
      mines: [],
      crossings: [],
      ships: [],
      // The mail cutter and its two rear lanterns appear where the eclipse begins.
      ghosts: [
        [-44, -38],
        [-34, -51],
        [-21, -68],
        [-4, -77],
        [12, -80],
        [29, -85],
        [49, -89],
      ],
    },
    {
      start: [-17, 104, 0.14],
      span: [90, 125],
      wind: [0.91, 0.26],
      marks: [
        ["horn", -14, 58],
        ["horn", 39, 8],
        ["horn", -16, -40],
        ["rescue", 31, -88],
        ["dock", 62, -101],
      ],
      land: [
        [-68, 86, 21, "pine"],
        [36, 99, 12, "spire"],
        [61, 61, 21, "pine"],
        [-31, 54, 9, "beacon"],
        [-62, 17, 18, "pine"],
        [-19, 6, 13, "spire"],
        [22, 53, 7, "reef"],
        [59, 4, 10, "beacon"],
        [33, -30, 7, "reef"],
        [-34, -45, 10, "beacon"],
        [-63, -89, 20, "spire"],
        [-5, -93, 14, "pine"],
        [56, -63, 7, "reef"],
        [76, -109, 8, "town"],
      ],
      finds: [
        [11, 19, "bottle"],
        [25, -57, "bottle"],
        [27, -14, "repair"],
      ],
      banks: [
        [0, 38, 22, 0.69, -0.62],
        [16, -13, 21, 0.62, 0.58],
        [-16, -61, 17, -0.9, 0.29],
      ],
      mines: [
        [-10, 24],
        [14, -12],
        [9, -43],
        [25, 39],
        [4, -68],
      ],
      crossings: [],
      ships: [],
    },
    {
      start: [0, 104, 0],
      span: [76, 125],
      wind: [-0.76, 0.21],
      marks: [
        ["lock", 0, 45],
        ["lock", -11, -24],
        ["fight", 9, -75],
        ["dock", 12, -103],
      ],
      land: [
        [-51, 101, 16, "basalt"],
        [39, 83, 13, "kiln"],
        [-53, 49, 22, "basalt"],
        [51, 39, 18, "basalt"],
        [-30, 45, 8, "kiln"],
        [28, 45, 8, "kiln"],
        [26, 7, 9, "reef"],
        [-39, 2, 12, "basalt"],
        [-49, -22, 14, "kiln"],
        [25, -24, 12, "kiln"],
        [46, -48, 11, "basalt"],
        [-48, -68, 15, "basalt"],
        [-20, -98, 12, "kiln"],
        [40, -110, 14, "basalt"],
      ],
      finds: [
        [9, 26, "bottle"],
        [-1, -56, "bottle"],
        [14, -3, "repair"],
        [31, -88, "repair"],
      ],
      banks: [
        [-13, 23, 21, 0.75, 0.54],
        [7, -59, 23, -0.53, -0.34],
      ],
      mines: [
        [-19, 75],
        [14, 16],
        [-20, -5],
        [11, -43],
        [-28, -60],
      ],
      ships: [["guard", 10, -78, 1]],
      crossings: [],
    },
    {
      start: [7, 115, -0.3],
      span: [107, 142],
      wind: [0.16, 0.43],
      marks: [
        ["ice", -22, 60],
        ["ice", 46, 16],
        ["ice", 22, -40],
        ["ice", -38, -60],
        ["rescue", -7, -108],
      ],
      land: [
        [-51, 101, 19, "glacier"],
        [58, 112, 23, "ice"],
        [-74, 50, 16, "ice"],
        [32, 74, 14, "glacier"],
        [77, 22, 12, "spire"],
        [-2, 8, 11, "reef"],
        [-46, -12, 11, "ice"],
        [-87, -42, 19, "glacier"],
        [-11, -82, 7, "reef"],
        [49, -76, 16, "ice"],
        [82, -28, 15, "ice"],
        [-49, -115, 9, "ice"],
        [31, -119, 15, "glacier"],
      ],
      finds: [
        [16, 52, "bottle"],
        [-5, -58, "bottle"],
        [38, -18, "repair"],
      ],
      banks: [
        [11, 45, 21, 0.81, -0.64],
        [-7, -51, 20, 0.63, -0.27],
      ],
      crossings: [
        [4, 87, 25, 0, 3.3, 11],
        [-2, 34, 21, 1.3, 2.8, 9],
        [35, -6, 21, 2, 3, 13],
        [5, -41, 22, 0.7, 3.5, 15],
        [-28, -88, 24, 1.1, 3.8, 14],
      ],
      mines: [],
      ships: [],
    },
    {
      start: [0, 139, 0],
      span: [94, 159],
      wind: [0.13, 0.62],
      marks: [
        ["gate", -18, 97],
        ["gate", 32, 54],
        ["gate", 7, 6],
        ["gate", -41, -36],
        ["gate", 2, -90],
        ["gate", 47, -129],
      ],
      land: [
        [63, 111, 15, "spire"],
        [-60, 98, 15, "basalt"],
        [17, 104, 6, "reef"],
        [-39, 37, 12, "spire"],
        [70, 30, 19, "spire"],
        [40, -16, 12, "reef"],
        [-72, -3, 13, "ice"],
        [-4, -38, 9, "basalt"],
        [-73, -74, 16, "ice"],
        [57, -81, 10, "reef"],
        [-32, -117, 14, "spire"],
        [73, -141, 11, "beacon"],
      ],
      finds: [
        [18, 76, "bottle"],
        [-31, -69, "bottle"],
        [-20, -21, "repair"],
      ],
      banks: [
        [-8, 114, 26, -1.3, -2.2],
        [6, 76, 32, 2.3, -1.9],
        [21, 27, 26, -1.5, -2.4],
        [-14, -12, 32, -2.2, -1.9],
        [-21, -61, 27, 1.9, -2.3],
        [25, -110, 29, 2.6, -2],
      ],
      mines: [],
      ships: [],
      crossings: [
        [17, 37, 19, 0, 3.6, 8],
        [-18, -16, 26, 0.3, 3, 10],
        [19, -102, 25, 0.6, 3, 9],
      ],
      storm: true,
    },
    {
      start: [-6, 120, 0.13],
      span: [92, 145],
      wind: [-0.43, 0.48],
      marks: [
        ["escort", 9, 64],
        ["escort", -21, 14],
        ["escort", 9, -47],
        ["escort", -15, -111],
      ],
      land: [
        [-56, 94, 20, "pine"],
        [61, 118, 17, "beacon"],
        [-20, 76, 8, "reef"],
        [57, 48, 13, "pine"],
        [29, 8, 6, "reef"],
        [-64, -5, 14, "spire"],
        [-39, -39, 10, "pine"],
        [65, -22, 11, "spire"],
        [51, -80, 12, "reef"],
        [-69, -80, 21, "pine"],
        [-33, -122, 9, "town"],
        [15, -128, 6, "beacon"],
      ],
      escort: [5, 113],
      finds: [
        [22, 71, "bottle"],
        [4, -87, "bottle"],
        [-29, 28, "repair"],
        [-2, -36, "repair"],
      ],
      banks: [
        [14, 68, 26, -0.45, 0.51],
        [6, -20, 22, 0.81, -0.72],
      ],
      ships: [
        ["cutter", -28, 43, 0],
        ["cutter", 20, -17, 1],
        ["guard", -25, -73, 2],
      ],
      mines: [
        [-19, 53],
        [20, 34],
        [-6, -23],
        [13, -73],
      ],
      crossings: [],
    },
    {
      start: [-8, 78, 0.12],
      span: [91, 97],
      wind: [0.2, 0.47],
      marks: [
        ["fight", 1, -14],
        ["board", 1, -14],
      ],
      land: [
        [-62, 66, 17, "ice"],
        [61, 69, 15, "glacier"],
        [-36, 43, 6, "reef"],
        [33, 38, 7, "ice"],
        [-68, -5, 9, "glacier"],
        [59, -12, 10, "ice"],
        [-58, -66, 16, "glacier"],
        [42, -77, 16, "ice"],
        [-7, -81, 5, "reef"],
      ],
      finds: [
        [-27, 13, "bottle"],
        [25, -29, "bottle"],
        [-26, -37, "repair"],
        [30, 10, "repair"],
      ],
      banks: [
        [-37, -6, 18, 1.03, -0.68],
        [39, -37, 18, -0.69, 0.68],
      ],
      mines: [
        [-18, 38],
        [23, -58],
      ],
      crossings: [],
      ships: [["dread", 1, -14, 0]],
    },
  ];
  const highTide = [
    [
      [-6, 18],
      [14, -32],
      [-1, -48],
      [24, 18],
    ],
    [
      [-9, 46],
      [31, -4],
      [5, -21],
      [12, -85],
    ],
    [
      [-9, 86],
      [-2, 9],
      [-14, -46],
      [19, -60],
    ],
    [
      [-8, 81],
      [29, 6],
      [-7, -31],
      [-36, -89],
    ],
    [
      [-6, 81],
      [9, 32],
      [-19, -50],
      [25, -92],
    ],
    [
      [-8, 96],
      [6, 40],
      [-18, -10],
      [25, -45],
    ],
    [
      [0, 49],
      [9, 22],
      [-24, -58],
      [36, -1],
    ],
  ];
  /** @type {Station[]} */
  const hardShips = [
    ["cutter", 31, -34, 2],
    ["cutter", -28, -76, 3],
    ["cutter", 19, 24, 0],
    ["cutter", 29, -90, 3],
    ["cutter", -38, 7, 1],
    ["cutter", 27, -91, 2],
    ["cutter", -39, -12, 0],
  ];
  function chart(id, rank) {
    const p = surveys[id];
    const marks = p.marks.map(([type, x, z], i) => ({ type, x, z, i }));
    const rocks = p.land.map(([x, z, r, type], i) => ({ x, z, r, type, i }));
    const flotsam = p.finds.map(([x, z, type]) => ({ x, z, type, taken: false }));
    const leads = rank === 1 ? p.mines : p.mines.concat(highTide[id].slice(0, (rank - 1) * 2));
    const mines = leads.map(([x, z], i) => ({ x, z, i, r: 1.18, hp: 1 }));
    const crossings = p.crossings.map(([x, z, width, phase, r, period]) => ({
      x: x + Math.sin(phase) * width,
      z,
      r,
      mid: x,
      width,
      phase,
      period,
      dx: 0,
    }));
    const gates = marks.filter((m) => m.type === "lock").map((m) => ({ ...m, open: false }));
    const fleet = rank === 3 ? p.ships.concat([hardShips[id]]) : p.ships;
    const guns = [];
    const add = (type, x, z, at, k = 0) => {
      const large = type === "dread",
        tower = type === "winch";
      const max =
        (large ? 140 : type === "guard" ? 16 : tower ? 6 : 9) + (rank - 1) * (large ? 18 : tower ? 1 : 2);
      guns.push({
        type,
        x,
        z,
        at,
        k,
        id: guns.length,
        homeX: x,
        homeZ: z,
        vx: 0,
        vz: 0,
        angle: Math.PI,
        hp: max,
        max,
        r: large ? 4.1 : tower ? 1.89 : 2.05,
        armed: false,
        clock: 0,
        cool: 1.5 + guns.length * 0.31,
        aim: null,
        bind: 0,
        flare: 0,
        broken: 0,
        port: 1, // Open starboard battery, then reload to port.
        shift: 0,
        wave: false,
        tether: 0,
        volleys: 0,
        drowned: 0,
        hit: 0,
      });
    };
    for (const [type, x, z, at] of fleet) add(type, x, z, at);
    for (const m of gates) for (const side of [-1, 1]) add("winch", m.x + side * 10.5, m.z, m.i, side);
    return {
      id,
      rank,
      marks,
      rocks,
      flotsam,
      guns,
      mines,
      crossings,
      gates,
      wind: p.wind,
      storm: !!p.storm,
      ghosts: p.ghosts || [],
      home: p.home,
      start: p.start,
      escort: p.escort,
      x: p.span[0],
      z: p.span[1],
      banks: p.banks.map(([x, z, r, vx, vz]) => ({ x, z, r, vx, vz })),
    };
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
  const turn = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  // Closest point from a to b. A resting boat is a valid sweep too.
  function foot(a, b, p) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    return clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  }
  function gap2(a, b, p) {
    const t = foot(a, b, p),
      x = a.x + (b.x - a.x) * t - p.x,
      z = a.z + (b.z - a.z) * t - p.z;
    return x * x + z * z;
  }
  function clear(map, a, b, r = 0.1) {
    for (const land of map.rocks) if (gap2(a, b, land) < (land.r + r) ** 2) return false;
    return true;
  }
  function wind(map, t) {
    return map.wind[0] + map.wind[1] * Math.sin(t * 0.19 + map.id) + 0.17 * Math.sin(t * 0.4);
  }
  function drift(map, p) {
    let x = 0,
      z = 0;
    for (const cell of map.banks) {
      const scale = clamp((1 - distance(cell, p) / cell.r) * 3, 0, 1);
      x += cell.vx * scale;
      z += cell.vz * scale;
    }
    return { x, z };
  }
  return { surveys, chart, distance, bearing, turn, clamp, foot, gap2, clear, wind, drift };
})();
if (typeof module !== "undefined") module.exports = FrostLeadline;
