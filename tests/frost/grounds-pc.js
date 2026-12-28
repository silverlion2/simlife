"use strict";
// A normal first-day budget buys a row of gardens. Check both the plan
// and J's street walk in the live game, using the same persisted plots.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic");
const B = require("../../js/frost/borough"),
  D = require("../../js/frost/architect");
const desktop = require("./pc-fixture");
// COURT=0..6 selects a different street view, preserving other captures.
const index = Number(process.env.COURT || 3);
assert(Number.isInteger(index) && index >= 0 && index < 7);
const promote = process.argv.includes("--public");
const small = process.argv.includes("--small"),
  width = small ? 960 : 1536,
  height = small ? 540 : 960;
const row = 6,
  plots = D.families.court.designs.slice(0, 7).map(([, craft, c], i) => ({
    op: "place",
    at: B.index(i + 5 + (i >= 3 ? 1 : 0), row),
    k: 21,
    r: i === 5 ? 1 : 0,
    craft,
    c,
  }));
function block() {
  const g = new F.World(F.initial(0));
  const streets = [
    B.place(B.index(8, row)),
    ...Array.from({ length: 8 }, (_, i) => B.place(B.index(i + 5, row + 1))),
  ];
  const quote = B.quote(
    g.s,
    B.settlement()
      .filter((t) => ![7, 10].includes(t.k))
      .concat(plots, streets),
  );
  assert(!quote.error, quote.error);
  assert(quote.afford);
  assert(C.develop(g, quote));
  if (promote) {
    const { at, craft } = plots[index];
    const q = B.quote(g.s, [{ op: "rise", k: 21, at }]);
    assert.deepEqual(q.cost, [3, 1, 0, 0, 2]);
    assert(q.afford && C.develop(g, q));
    const tile = g.s.civic.south.tiles.find((t) => t.at === at);
    assert.equal(tile.l, 2);
    assert.equal(tile.craft, craft);
  }
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g.s;
}
async function run({ context, origin, key, open, ready, shot, check, saved }) {
  const s = block(),
    p = await open(context, "empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([k, state, quality]) => {
      localStorage.setItem(k, JSON.stringify(state));
      localStorage.setItem("frost.quality", quality);
    },
    [key, s, small ? "fast" : "fine"],
  );
  await p.goto(origin);
  await ready(p);
  if (promote) {
    // Start a new document without seeding the profile a second time.
    await p.reload();
    await ready(p);
    assert.deepEqual((await saved(p)).civic.south.tiles, s.civic.south.tiles);
  }
  await p.evaluate((plots) => {
    const step = Art.hammers.step;
    Art.hammers.step = (d, dt, v = d.view) => {
      step(d, dt, v);
      const mood = v.mood;
      window.inspectCourts = () => {
        const blocks = [...d.docks.userData.blocks.values()];
        const meshes = blocks.flatMap((b) => b.group.children).filter((m) => m.geometry.attributes.court);
        const projections = plots.map((t) => {
          const { x, z } = FrostBorough.point(t.at);
          return d.pose && Art.survey.project(d, x, z, Art.parcels.worldY + 0.051);
        });
        return {
          by: meshes.map((m) => Array.from(new Set(m.userData.owners))),
          types: [...new Set(meshes.flatMap((m) => Array.from(m.geometry.attributes.court.array)))],
          street: !!v.stroll,
          mood,
          selected: d.selected,
          projections,
          frontage: v.stroll?.frontage,
          detail: document.querySelector("#strollNear")?.innerText,
        };
      };
    };
  }, plots);
  const keypress = (k) => p.keyboard.press(k);
  const read = () => p.evaluate(() => window.inspectCourts?.());
  await keypress("F6");
  await p.waitForFunction(() => window.inspectCourts?.()?.projections[0]);
  let state = await read();
  const plan = state.by.flat().sort();
  console.log("F6", state);
  assert(
    state.types.includes(1) && state.types.includes(3) && state.types.includes(4) && state.types.includes(6),
  );
  for (const t of plots.slice(1)) assert(state.by.flat().includes(t.at));
  const { x, y } = state.projections[index];
  await p.mouse.dblclick(x, y);
  await p.waitForFunction((at) => window.inspectCourts().selected === at, plots[index].at);
  await p.mouse.move(3, 4);
  await shot(p, "gardens");
  await keypress("j");
  await p.waitForFunction(
    (name) => window.inspectCourts?.()?.street && window.inspectCourts().detail.includes(name),
    D.families.court.designs[index][0],
    { timeout: 32000 },
  );
  state = await read();
  console.log("J", state);
  assert(state.detail.includes(D.families.court.designs[index][0]), state.detail);
  assert.equal(state.frontage, plots[index].at);
  if (promote) {
    assert.match(state.detail, /公共庭园/);
    assert.match(state.detail, /通桥头 · 景观范围 2 格/);
  }
  assert.deepEqual(state.by.flat().sort(), plan);
  await shot(p, "walk");
  await keypress("h");
  // Let the software renderer finish the new light pass before readback.
  // The key updates the sky immediately, but the canvas is a frame behind.
  for (let i = 0; i < 3; i++) {
    const mood = (state.mood + i) % 3;
    if (i) await keypress("l");
    await p.waitForFunction(
      (m) => window.inspectCourts().mood === m && document.querySelector("#strollHud").hidden,
      mood,
    );
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await shot(p, ["twilight", "day", "night"][mood]);
  }
  assert.deepEqual((await saved(p)).civic.south.tiles, s.civic.south.tiles);
  await p.close();
  check();
}
if (require.main === module)
  desktop("grounds-" + width + (index === 3 ? "" : "-" + index) + (promote ? "-public" : ""), run, {
    width,
    height,
    timeout: 150000,
  }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { block, plots };
