"use strict";
// Two independent, editable streets. Both paths meet at I2 and reuse the same well and market.
// Build them with the ordinary placement and furnishing rules. Importing
// a design never awards supplies or transfers household progress.
const FrostHarborDrawings = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const X = typeof module !== "undefined" ? require("./folio") : FrostFolio;
  const P = typeof module !== "undefined" ? require("./quaypatterns") : FrostQuayPatterns;
  const A = B.architect;
  const names = ["渔灯巷", "金穗庭"];
  const notes = [
    "西堤两座渔栈能过冬。试铺后可在 F1 看海图，在 E3 找琴架。",
    "东堤的谷田紧邻面包窑。K1 有一张长桌，M1 是守夜人的家。",
  ];
  // Pearl, honey, copper, cinnabar, jade, ice, amethyst. The 25 × 25
  // enamel marks can also be opened stitch by stitch in the town editor.
  const seals = [
    [
      "          2   ",
      "     1   212      6 ",
      "         121",
      "   2      2      1",
      "         22",
      "          24",
      "        1 244",
      "       11 2443",
      "      116 24443",
      "     1166 244443",
      "    11666 2444443",
      "   111111 23333333",
      "          2",
      "  22222222222222222",
      "   333233323332333",
      "    3333333333333",
      "  5     55      55",
      " 565  556655  55665",
      "6  5566    5566    5",
      "   11   11    11",
      "     556665555",
    ],
    [
      "          1",
      "     2   121   2",
      "      2  242  2",
      "         242",
      "   2 11   2   11 2",
      "     123  2  321",
      "      223 2 322",
      "  2    2332332    2",
      "    11    2    11",
      "     1223 2 3221",
      "      222323222",
      "   5    33233    5",
      "   15     2     51",
      "    155   2   551",
      "     5565 2 5655",
      "       5562655",
      "          2",
      "       44 2 44",
      "      433424334",
      "       44 2 44",
      "      43  3  34",
    ],
  ].map((rows) => {
    const pad = "0".repeat(50);
    return pad + rows.map((row) => "00" + row.padEnd(23).replace(/ /g, "0")).join("") + pad;
  });
  // [type, first cell, quarter turns, upholstery]. The aisle in the
  // middle remains free all the way from the door to the hearth.
  const rooms = [
    [
      [1, 1, 2, 2, 0],
      [
        [12, 0, 0, 2],
        [5, 2, 0, 1],
        [7, 6, 0, 4],
        [13, 7, 0, 1],
        [6, 9],
        [6, 18],
        [3, 17, 3, 1],
        [16, 20, 1, 1],
        [1, 19, 0, 2],
        [7, 27, 0, 4],
        [4, 36, 1],
        [9, 24, 1, 1],
        [14, 38, 2, 2],
        [8, 44, 3],
        [5, 54],
        [7, 56],
        [4, 60],
        [5, 62, 0, 5],
      ],
    ],
    [
      [0, 1, 3, 0, 0],
      [
        [13, 0, 0, 1],
        [7, 2],
        [5, 6],
        [12, 7, 0, 5],
        [9, 9, 1, 2],
        [3, 17, 3],
        [4, 27],
        [1, 23, 0, 1],
        [2, 24, 0, 5],
        [10, 32, 0, 2],
        [14, 41, 2, 1],
        [8, 45, 1, 4],
        [7, 46],
        [5, 53],
        [6, 54],
        [4, 56],
        [7, 60],
      ],
    ],
    [
      [2, 0, 1, 1, 0],
      [
        [5, 0],
        [12, 1, 0, 4],
        [7, 6],
        [13, 7, 0, 0],
        [6, 9],
        [6, 17],
        [4, 26],
        [10, 19, 1, 4],
        [2, 18, 1, 0],
        [1, 27, 1, 0],
        [14, 21, 1, 5],
        [9, 24, 0, 0],
        [3, 35, 3],
        [5, 44],
        [7, 45],
        [13, 54, 2],
        [7, 60],
        [5, 62],
      ],
    ],
    [
      [0, 3, 1, 3, 0],
      [
        [12, 0, 0, 4],
        [7, 2],
        [5, 6],
        [15, 7],
        [6, 8],
        [9, 9, 1, 0],
        [7, 17],
        [3, 27, 1, 4],
        [11, 25, 1, 0],
        [2, 24],
        [14, 38, 0, 0],
        [4, 44],
        [6, 45],
        [5, 54],
        [7, 56],
        [13, 60, 2, 4],
        [5, 62],
      ],
    ],
  ];
  function house(n, craft, c, r = 0) {
    const [look, list] = rooms[n];
    const items = list.map(([k, at, r = 0, c = 0]) => ({ at, k, c, r }));
    const coat = A.decorate(craft, seals[n >> 1]);
    return { craft: A.furnish(coat, { look, items }), c, r };
  }
  function make(n) {
    const east = n === 1;
    const seal = seals[n];
    const patterns = P.read(null);
    const offset = n * 2;
    const style = (family, i, craft, c, mark = false, r = 0) => {
      const pick = { craft: mark ? A.decorate(craft, seal) : craft, c, r };
      patterns[family][offset + i] = pick;
      return pick;
    };
    const [h1, h2] = east
      ? [house(2, "101232113", 4), house(3, "402214431", 0)]
      : [house(0, "323234314", 1), house(1, "203122211", 2, 2)];
    patterns.house[offset] = h1;
    patterns.house[offset + 1] = h2;
    const street = style("street", 0, east ? "226410000" : "313220000", east ? 0 : 1);
    const mark = style("street", 1, east ? "546030000" : "346030000", east ? 4 : 2, true);
    const plaza = style("court", 0, east ? "113717131" : "343404171", east ? 4 : 1, true);
    const green = style("court", 1, east ? "024717101" : "433515707", east ? 0 : 2);
    const porch = style("yard", 0, east ? "213211440" : "123321140", east ? 0 : 2, true);
    const awning = style("yard", 1, east ? "431213120" : "311121440", east ? 4 : 1);
    const tiles = B.initial().tiles;
    const put = (x, y, k, style = {}, l = 1) => {
      tiles.push({
        at: B.index(x, y),
        k,
        c: B.types[k].dye,
        r: 0,
        l,
        priority: 1,
        h: 0,
        risk: 0,
        ...style,
      });
    };
    put(8, 1, 0, { craft: "146110000", c: 4 });
    put(8, 2, 0, { craft: "514220000", c: 4 });
    put(8, 3, 2, { craft: "313123220", r: 2, c: 4 });
    put(7, 2, 3, { craft: "123322410", r: 2, c: 4 });
    if (east) {
      for (let x = 9; x <= 13; x++) put(x, 1, 0, x === 11 ? mark : street);
      put(9, 0, 7, porch);
      put(10, 0, 1, h1);
      put(11, 0, 21, plaza, 2);
      put(12, 0, 1, h2);
      put(13, 0, 21, green, 2);
      put(9, 2, 21, { ...green, r: 2 });
      put(10, 2, 21, { ...plaza, r: 2 });
      put(11, 2, 4, { c: 4 });
      put(13, 2, 5, { ...awning, r: 1 });
    } else {
      for (let x = 4; x <= 7; x++) put(x, 1, 0, x === 5 ? mark : street);
      put(4, 0, 21, green, 2);
      put(5, 0, 1, h1);
      put(6, 0, 6, porch);
      put(2, 1, 6, { ...awning, r: 0 });
      put(4, 2, 1, h2);
      put(5, 2, 21, { ...plaza, r: 2 }, 2);
      put(6, 2, 7, { ...awning, r: 2 });
    }
    return X.bind(
      tiles.sort((a, b) => a.at - b.at),
      null,
      patterns
    );
  }
  return { names, notes, make };
})();
if (typeof module !== "undefined") module.exports = FrostHarborDrawings;
