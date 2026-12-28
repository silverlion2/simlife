"use strict";
// Replay the player's five-house worksheet on a completed campaign.
// No material grants, inserted plots or direct changes to city fields.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const B = require("../../js/frost/borough");
const { metropolis } = require("./metropolis");
const { nights } = require("./first-snow");

const homes = ["F4", "G4", "H4", "J4", "K4"];
const at = (id) => B.index(id.charCodeAt(0) - 65, Number(id.slice(1)) - 1);
const place = (id, k) => B.place(at(id), k, 0, k === 1 ? 0 : B.types[k].dye);
const raise = (id, permit) => ({ op: "rise", at: at(id), ...(permit ? { permit } : {}) });
const restore = (s) => new F.World(F.load(JSON.stringify(s), s.time));
const houses = (s) => s.civic.south.tiles.filter((t) => t.k === 1);

function commission(g, ops, cost) {
  const quote = B.quote(g.s, ops);
  assert(!quote.error && quote.changed && !quote.displaced && quote.afford, quote.error || "invalid quote");
  assert.deepEqual(quote.payment, cost);
  const due = g.s.stock.map((n, j) => n - cost[j]);
  assert(C.develop(g, quote));
  assert.deepEqual(g.s.stock, due);
  assert.deepEqual(restore(g.s).s, g.s);
}

function street(film = false) {
  const g = metropolis();
  assert.equal(g.s.civic.day, 30);
  commission(
    g,
    [
      ...B.avenue(8, 0, 8, 7),
      ...[4, 7, 2].flatMap((y) => B.avenue(4, y, 12, y)),
      place("G2", 2),
      place("J2", 3),
      place("H2", 7),
      place("K1", 8),
      place("E2", 9),
      ...homes.map((id) => place(id, 1)),
    ],
    [117, 41, 2, 0, 94]
  );
  // Keep production inputs fixed for the film. The expedition does not
  // deliver any bonus cargo during the first ten city settlements.
  if (film) {
    for (let j = 0; j < 10; j++) C.advance(g.s, F.route(g.s), C.pace - g.s.civic.tick, true);
  } else nights(g, 10);
  assert.deepEqual(
    houses(g.s).map((t) => t.h),
    [9, 9, 9, 9, 9]
  );
  const before = structuredClone(g.s);
  commission(
    g,
    homes.flatMap((id, j) => {
      const [, craft, c] = B.architect.families.house.designs[j];
      return [raise(id, 1 + (j % 2)), raise(id), { op: "finish", at: at(id), k: 1, r: 0, craft, c }];
    }),
    [150, 50, 0, 0, 100]
  );
  const lanes = g.s.civic.south.tiles
    .filter((t) => t.k === 0)
    .flatMap((t) => {
      const [x, y] = B.xy(t.at);
      if (y !== 4 && y !== 7 && !(x === 8 && y >= 3)) return [];
      const craft =
        y === 7
          ? x % 2
            ? "315300000"
            : "311300000"
          : x === 8
            ? "441100000"
            : x === 4 || x === 12
              ? "146110000"
              : x % 2
                ? "341110000"
                : "341210000";
      return [raise(B.address(t.at)), { op: "finish", k: 0, at: t.at, c: 4, r: t.r, craft }];
    });
  commission(g, lanes, [0, 21, 0, 0, 21]);
  const court = (id, design, hue = 0) => {
    const [, craft, c] = Number.isInteger(design)
      ? B.architect.families.court.designs[design]
      : ["", design, hue];
    return { ...place(id, 21), craft, c };
  };
  commission(
    g,
    [
      court("E6", 0),
      court("F6", "102616101", 1),
      court("G6", "003101303"),
      court("H6", "002414101", 1),
      court("E7", 0),
      court("F7", 1),
      raise("F7"),
      court("G7", 2),
      raise("G7"),
      court("H7", "110121717", 0),
      raise("H7"),
      court("J6", "400510000", 1),
      court("K6", "453646000", 2),
      court("L6", 4),
      court("M6", 0),
      court("J7", 5),
      court("K7", 5),
      court("L7", "400000055", 2),
      court("M7", "112606101", 1),
    ],
    [25, 3, 0, 0, 22]
  );
  assert.equal(g.s.civic.south.tiles.length, 58);
  assert.equal(houses(g.s).filter((t) => t.permit === 1).length, 3);
  return { before, after: g.s };
}

const publicGardens = ["F6", "G6", "H6", "J6", "K6"];
function finish(s, mild) {
  const g = restore(s);
  if (!!g.s.civic.comfort !== mild) assert(C.comfort(g, mild));
  commission(
    g,
    [place("E9", 5), raise("E9", 1), raise("H2", 2), ...publicGardens.map((a) => raise(a))],
    [66, 32, 0, 0, 48]
  );
  nights(g, 7);
  assert.deepEqual(
    houses(g.s).map((t) => t.h),
    [14, 14, 14, 14, 16]
  );
  commission(
    g,
    homes.map((a) => raise(a)),
    [120, 40, 0, 0, 80]
  );
  assert(houses(g.s).every((t) => t.l === 4));
  assert.equal(g.s.civic.day, 47);
  return g;
}
function verify() {
  const { after } = street(),
    control = restore(after);
  assert.deepEqual(street(true).after.civic.south, after.civic.south);
  for (let d = 1; d <= 5; d++) {
    nights(control);
    assert.equal(control.s.civic.south.last.served, d === 5 ? 4 : 5);
  }
  for (const mild of [false, true]) {
    const g = finish(after, mild),
      away = restore(g.s);
    let served = 0,
      watched = 0,
      tax = 0;
    for (let d = 1; d <= 400; d++) {
      nights(g);
      const { last } = g.s.civic.south;
      assert.equal(last.served, 5);
      assert.equal(last.watched, 5);
      assert.equal(last.supper.aid, 0);
      assert.equal(last.lit, 0);
      assert.equal(last.unfilled, 0);
      served += last.served;
      watched += last.watched;
      tax += last.coin;
    }
    nights(away, 400, true);
    assert.equal(away.s.civic.day, 447);
    assert.deepEqual(away.s.civic.south, g.s.civic.south);
    assert.deepEqual(away.s.civic.goods, g.s.civic.goods);
    assert.deepEqual(restore(away.s).s, away.s);
    assert.equal(away.s.civic.south.last.pop, 54);
    assert.equal(tax, 19460);
    console.log("PASS five guild houses, paid expansion and 400 nights", { mild, served, watched, tax });
  }
}
if (require.main === module) verify();
module.exports = { street, finish, verify };
