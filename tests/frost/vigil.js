"use strict";
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  Q = require("../../js/frost/quarry"),
  B = require("../../js/frost/brace"),
  J = require("../../js/frost/journal");
function train(g) {
  const s = g.s;
  while (s.party < 6) if (!g.recruit()) throw Error("party");
  g.setRoute(3);
  Q.sign(g, 3, 1);
  g.advance(s.time + 112000);
  if (!Q.train(g, 3, 0)) throw Error("train " + JSON.stringify(s.quarry));
  g.recall();
}
function battle(g, zone = 0, skin = 2, edge = 1, wait = 4.1, high = 0, hot = 0) {
  const s = g.s;
  A.refit(g, 9, skin, 1);
  A.temper(g, 9, "edging", edge);
  if (!g.enter(zone)) throw Error("enter");
  const dt = 1 / 40;
  let count = 0;
  for (let i = 0; i < 12000 && !g.result; i++) {
    if (!g.art.brace.trigger && !g.art.defense && g.time > 1.5 && B.read(g).left > 25) {
      const a = g.nearest(g.h, 12);
      if (a && D.guard(g, a, "Shift")) {
        count++;
        if (high && count % high === 0) B.adjust(g, true);
      }
    }
    if (g.art.brace.trigger && g.art.brace.age > wait) B.release(g);
    if (i % 10 === 0) g.command();
    if (hot && g.time > hot) {
      g.use(0);
      g.use(3);
      if (g.nearest(g.h, 4)) g.use(1);
    }
    g.step(dt);
    g.advance(s.time + 25);
  }
  const r = g.s.fights[0];
  if (!g.result) throw Error("no result " + g.time);
  g.home();
  return r;
}

function prepare(g) {
  train(g);
  const gate = battle(g, 5, 2, 1, 3, 2);
  const round = battle(g, 0, 1, 3, 2, 0, 63);
  const long = battle(g, 1, 2, 1, 4, 2, 62);
  assert.equal(gate.zone, 5);
  assert(gate.wall && gate.wall.gates.some((row) => !row[2]));
  assert(round.guard.hits >= 3 && long.guard.hits >= 3);
  assert([round, long, gate].every((r) => r.pact[5] > 0));
  assert(J.valid(g.s.fights));
}
async function review({ page, ready, enter, press, check, save, errors }) {
  const before = await save(),
    [first, second, gate] = before.fights;
  const track = page.locator("#vgTrack"),
    out = page.locator("#vgResult");
  const checkRow = async (r, k) => {
    const p = J.readPoint(r.guard.strikes[k]);
    assert.equal(+(await track.inputValue()), k);
    assert.equal(await page.textContent("#vgBoard"), A.names[9][p.skin]);
    assert.equal(await page.textContent("#vgRim"), A.edging.patterns[p.edge].name);
    assert((await out.textContent()).includes((p.ms / 1000).toFixed(2) + " 秒"));
    assert((await out.textContent()).includes("失血 " + p.harm));
    assert((await page.textContent(".vg-bond")).includes("潮甲吸收 " + r.pact[5]));
    const svg = page.locator("#vgImage svg");
    assert.equal(
      await svg.locator("g").last().getAttribute("transform"),
      "translate(" + p.x + " " + -p.y + ")",
    );
  };
  await enter("$F9", "battleMode:2");
  await track.waitFor();
  const n = first.guard.strikes.length;
  await checkRow(first, n - 1);
  await check("vigil-tall");
  await track.focus();
  await press("Home");
  await checkRow(first, 0);
  await press("ArrowRight");
  await checkRow(first, 1);
  await page.locator("#vgNext").click();
  await checkRow(first, 2);
  await page.locator("#vgPrev").click();
  await checkRow(first, 1);
  const clickAt = async (i) => {
    const p = J.readPoint(first.guard.strikes[i]);
    const [x, y] = await page.locator("#vgImage svg").evaluate((svg, p) => {
      const pt = new DOMPoint(p.x, -p.y).matrixTransform(svg.getScreenCTM());
      return [pt.x, pt.y];
    }, p);
    await page.mouse.click(x, y);
    const shown = J.readPoint(first.guard.strikes[Number(await track.inputValue())]);
    assert(Math.hypot(shown.x - p.x, shown.y - p.y) < 9);
  };
  await clickAt(n - 2);
  await page.locator("#battleCompare").selectOption("1");
  await check("vigil-compare");
  await enter("battlePick:1");
  await checkRow(second, second.guard.strikes.length - 1);
  await check("vigil-round");
  await page.setViewportSize({ width: 960, height: 600 });
  await check("vigil-small");
  await enter("battlePick:2");
  await page.locator(".vg-gate").last().waitFor();
  assert.equal(
    await page.locator(".vg-gate.fallen").count(),
    gate.wall.gates.filter((row) => !row[2]).length,
  );
  const west = page.locator(".vg-gate[data-bolts]").first();
  assert.match(await west.innerText(), /引潮矢/);
  await west.focus();
  assert.match(await page.innerText("#vgGateNote"), /命中/);
  await check("vigil-damage-small");
  const remaining = await page.locator("#content").evaluate((c) => c.scrollHeight - c.clientHeight);
  assert(remaining <= 1, "defence details scrolled by " + remaining);
  await page.setViewportSize({ width: 1366, height: 768 });
  await check("vigil-damage");
  await enter("battleMode:1", "battleMode:0");
  await page.locator("#battleTime").waitFor();
  await press("F9");
  await page.reload();
  await ready();
  await enter("$F9", "battleMode:2");
  await checkRow(first, n - 1);
  await press("F9");
  assert.deepEqual((await save()).fights, before.fights);
  assert.deepEqual(errors, []);
  console.log("PASS PC defence journal, gear, contact picking, arrows, ally, city loss, restore");
}
module.exports = { prepare, review };
