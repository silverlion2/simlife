"use strict";
const assert = require("node:assert/strict"),
  A = require("../../js/frost/arsenal"),
  J = require("../../js/frost/journal");
// The city equips the best drops between fights. Keep the actual
// winning suit before the rematch with daggers and a deliberate loss.
function prepare(g) {
  assert(g.town);
  const winner = structuredClone(g.s.fights[0]);
  assert.equal(winner.result, 1);
  assert.notEqual(winner.grip, 6);
  assert(A.refit(g, 0, 6, 2));
  assert(g.enter(4));
  for (let i = 0; i < 7200 && !g.result; i++) {
    if (i < 720) {
      g.use(0);
      g.use(3);
      if (g.nearest(g.h, 4)) g.use(1);
    }
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  assert.equal(g.result, "defeat");
  assert.equal(g.s.fights.length, 6);
  assert.equal(J.similar(g.s.fights, 0), 1);
  assert.deepEqual(g.s.fights[1], winner);
  g.home();
}
async function review({ page, ready, enter, press, check, save, errors }) {
  const state = await save(),
    records = state.fights;
  await enter("$F9");
  const compare = page.locator("#battleCompare");
  const cells = page.locator(".jr-figures strong");
  const readout = page.locator("#battleReadout");
  await compare.waitFor();
  assert.equal(await compare.inputValue(), "1");
  assert.equal(await page.locator(".jr-nav .jr-card").count(), 6);
  const num = (n) => n.toLocaleString("zh-CN");
  assert.equal(await cells.nth(0).textContent(), num(J.total(records[0])));
  assert.equal(await cells.nth(2).textContent(), num(J.loss(records[0])));
  assert.match(await readout.textContent(), /生命 0%/);
  assert.equal(await page.locator(".jr-figures>div:last-child em").getAttribute("class"), "");
  await check("journal-final");
  const bar = page.locator("#battleTime");
  await bar.focus();
  await press("Home");
  assert.equal(await bar.inputValue(), "0");
  assert.match(await readout.textContent(), /双刃/);
  await press("ArrowRight");
  assert.equal(await bar.inputValue(), "1");
  const box = await bar.boundingBox();
  await page.mouse.move(box.x + box.width * 0.47, box.y + box.height * 0.45);
  const index = Math.floor(records[0].frames.length * 0.47);
  assert.equal(+(await bar.inputValue()), index);
  assert((await readout.textContent()).includes("伤害 " + num(J.slice(records[0], index).dealt)));
  await check("journal-review");
  await enter("battleMode:1");
  const values = page.locator(".jr-pieces .jr-piece");
  assert.match(await values.nth(0).textContent(), /双刃/);
  const checkWeapon = async (i) => {
    const suit = records[i];
    assert.equal(suit.suit[0][1], suit.grip);
    const detail = values.nth(1);
    assert((await detail.locator("small").first().textContent()).includes("对照 #" + (i + 1)));
    assert((await detail.locator("strong").textContent()).startsWith(A.names[0][suit.grip]));
  };
  await checkWeapon(1);
  const other = records.findIndex(
    (r, i) => i > 1 && r.grip !== records[1].grip && r.grip !== records[0].grip,
  );
  assert(other > 1, "need a third historical weapon");
  await compare.selectOption(String(other));
  await checkWeapon(other);
  await compare.selectOption("1");
  await checkWeapon(1);
  assert.equal(await page.locator(".jr-suit .arm-icon.miniature").count(), 12);
  await check("journal-loadout");
  await page.setViewportSize({ width: 1024, height: 720 });
  await enter("battleSlot:8");
  assert.match(await values.first().textContent(), /披风/);
  await compare.selectOption("-1");
  assert.match(await values.nth(1).textContent(), /当前穿戴/);
  await check("journal-slot");
  await enter("battlePick:2", "battleMode:0");
  assert.equal(await compare.inputValue(), "-1");
  await compare.selectOption("1");
  assert.match(await page.locator(".jr-footer").textContent(), /场地或难度不同/);
  assert.equal(await cells.first().textContent(), num(J.total(records[2])));
  await check("journal-other");
  await press("Escape");
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter("$i", "tab:2", "battles");
  await compare.waitFor();
  await enter("battleBack");
  await page.waitForSelector(".traits");
  await press("Escape");
  console.log("PASS history back to attributes");
  await page.reload();
  await ready();
  await enter("$F9");
  await compare.waitFor();
  assert.equal(await compare.inputValue(), "1");
  await press("F9");
  const after = await save();
  assert.deepEqual(after.fights, records);
  assert.deepEqual(after.equip, state.equip);
  assert.deepEqual(errors, []);
  console.log(
    "PASS six PC sorties, clock fight rematch, pointer, keyboard, 12 fittings, current comparison and reload",
  );
}
module.exports = { prepare, review };
