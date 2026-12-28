"use strict";
// Exercise the real result screen, its expandable breakdown and direct
// return to the selected post or workshop. Wait for an actual breach or
// a first hit before attacking so there is a real loss to account for.
const assert = require("node:assert/strict");
const { train } = require("./gatewatch-pc");
const small = process.argv.includes("--small"), lose = process.argv.includes("--defeat");
const paid = process.argv.includes("--crew") || (!small && !process.argv.includes("--empty"));
const width = small ? 960 : 1440, height = small ? 540 : 900;

async function play({ context, origin, key, check, act, ready, saved, shot }) {
  const s = train()[paid ? 1 : 0], p = await context.newPage();
  // Open stronger fronts with three real victories before leaving an
  // undermanned wall unattended. A defeat must keep that original rank.
  const rank = lose ? 4 : 1;
  if (lose) {
    const { run, duel } = require("./homecoming");
    const g = run(201, s);
    for (let r = 1; r < rank; r++) {
      assert(g.enter(5, r));
      assert.equal(duel(g, true), "victory");
      g.home();
    }
  }
  const press = (key) => p.keyboard.press(key);
  const review = p.locator('[data-act^="wallReview:"]');
  const label = (paid ? "watch" : "workshop") + (lose ? "-defeat" : "-victory");
  const fit = async (selector) => {
    const bad = await p.locator(selector).evaluateAll((list) => list.filter((n) => {
      if (!n.clientWidth) return false;
      const rect = n.getBoundingClientRect();
      return n.scrollWidth > n.clientWidth + 2 || rect.left < 0 || rect.right > window.innerWidth;
    }).map((n) => n.className || n.dataset.act || n.tagName));
    assert.deepEqual(bad, []);
  };
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, { key, s });
  await p.goto(origin);
  await ready(p);
  await press("F4");
  await act(p, "wallRank:" + rank);
  await act(p, "wallGo");
  await p.waitForSelector("#wallWatch .wall-hp");
  await p.waitForFunction(() => [...document.querySelectorAll("#wallWatch .wall-hp i")].some(
    (bar) => parseFloat(bar.style.width) < 99.99));
  console.log("Gate under fire", label);
  if (!lose) {
    await p.mouse.move(width * 0.5, height * 0.4);
    await p.keyboard.down("j");
    for (let i = 0; i < 160 && !(await review.count()); i++) {
      await press(["r", "e", "x", "q"][i % 4]);
      await p.waitForTimeout(224);
      check();
    }
    await p.keyboard.up("j");
  }
  await review.waitFor({ timeout: 420000 });
  const before = await saved(p);
  assert.equal(before.bastion.wins[rank - 1] - s.bastion.wins[rank - 1], lose ? 0 : 1);
  assert.match(await review.innerText(), paid ? /调岗/ : /改装/);
  const action = await review.getAttribute("data-act"), id = Number(action.split(":")[1]);
  assert([0, 1, 2].includes(id));
  await p.locator(".wall-review summary").click();
  const table = p.locator(".wall-review table");
  await table.scrollIntoViewIfNeeded();
  assert.equal(await table.locator("tbody tr").count(), 3);
  assert.equal(await table.locator("tbody td").count(), 18);
  assert.equal(await table.locator("tbody tr.pressed").count(), 1);
  assert.equal(await table.locator("tbody tr").nth(id).getAttribute("class"), "pressed");
  const row = table.locator("tbody tr.pressed td");
  const losses = (await row.allInnerTexts()).slice(1, 4).map(Number);
  const amount = Math.max(...losses), cause = losses.indexOf(amount);
  const guidance = p.locator(".wall-review .wall-cause");
  assert(amount > 0);
  assert((await guidance.innerText()).includes(["钳击", "炮击", "冲撞"][cause] + "损失 " + amount));
  await fit(".wall-review, .wall-review button, .wall-review table, .wall-review td");
  await shot(p, label + "-debrief");
  await act(p, action);
  const active = paid ? '[data-act^="wallPost:"][aria-pressed="true"]' : '[data-act^="wallSlot:"].active';
  await p.waitForSelector(active);
  const destination = Number((await p.locator(active).getAttribute("data-act")).split(":")[1]);
  assert.equal(paid ? Math.floor(destination / 2) : destination, id);
  const tip = p.locator(paid ? ".guard-pay" : ".wall-fitting .rotate span");
  assert.match(await tip.innerText(), /损失 \d+/);
  const after = await saved(p);
  for (const k of ["bastion", "civic", "stock", "equip"]) assert.deepEqual(after[k], before[k]);
  await fit(".wall-fitting, .wall-fitting article, .wall-fitting button, .guard-pay, .wall-fitting .rotate span");
  await shot(p, label + "-return");
  // Only explicit orders may change the roster or fit a new engine.
  if (paid) {
    const role = [1, 0, 2][cause];
    if (before.bastion.muster.roles[destination] !== role) await act(p, "wallRole:" + role);
    if (before.bastion.muster.order[0] !== destination) await act(p, "wallFirst");
    const current = (await saved(p)).bastion.muster;
    assert.equal(current.order[0], destination);
    assert.equal(current.roles[destination], role);
    assert((await tip.innerText()).includes("F" + (6 + id)));
  } else {
    const kind = cause === 1 ? 2 : 1;
    if (before.bastion.kinds[id] !== kind) await act(p, "wallEquip");
    assert.equal((await saved(p)).bastion.kinds[id], kind);
  }
  const configured = await saved(p);
  for (const k of ["civic", "stock", "equip"]) assert.deepEqual(configured[k], before[k]);
  assert.equal(configured.bastion.shells, before.bastion.shells);
  await act(p, "wallBack");
  await p.waitForSelector('[data-act="wallRank:' + rank + '"].active');
  check();
  console.log("PC siege return", width, height, label, "gate", id, "to", destination, "no automatic spending");
}
if (require.main === module)
  require("./pc-fixture")("watchbill-pc-" + width, play, { width, height, timeout: 150000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { play };
