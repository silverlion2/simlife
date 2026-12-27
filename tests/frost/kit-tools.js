"use strict";
// Exercise one physical outfit on all three pages. Earn and pay for the
// mechanisms through the same caravan fixture as the standalone workshop.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const earned = require("./gadgets-browser");
const F = require("../../js/frost/model");
const K = require("../../js/frost/kits");
const G = require("../../js/frost/gadgets");

function officer() {
  const s = earned(),
    g = new F.World(s);
  s.paused = true;
  for (const id of [0, 1, 2]) {
    assert(G.upgrade(g, id, 1));
    assert(G.upgrade(g, id, 2));
  }
  assert(G.carry(g, 0));
  assert(K.save(g, 0, "巡林"));
  assert(G.tune(g, 0, 1));
  assert(K.save(g, 1, "破甲"));
  assert(G.carry(g, -1));
  assert(K.save(g, 2, "轻装"));
  assert(G.carry(g, 1));
  assert(G.tune(g, 1, 1));
  assert(s.equip.every((piece) => piece.kit === 7));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

async function inspect({ context, origin, key, check, act, ready, saved, shot }) {
  const page = await context.newPage(),
    s = officer();
  await page.setViewportSize({ width: 960, height: 600 });
  await page.clock.setFixedTime(s.time);
  await page.goto(new URL("/empty", origin).href);
  await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await page.goto(origin);
  await ready(page);
  const image = () => page.locator("#mannequin").evaluate((c) => c.toDataURL());
  const read = () => page.locator(".kit-belt").innerText();
  const select = async (...commands) => {
    for (const command of commands) {
      if (command === "open") await page.keyboard.press("i");
      else await act(page, command);
      check();
    }
  };
  const fit = async () => {
    const clipped = await page
      .locator("#content")
      .evaluate((el) =>
        [...el.querySelectorAll(".kit-belt,.kit-tabs button,.kit-right,.plans"), el]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className || e.id),
      );
    assert.deepEqual(clipped, []);
  };
  const stable = async (active, style) => {
    const after = await saved(page);
    assert.deepEqual(after.gadgets, { ...s.gadgets, active, style });
    assert.deepEqual(after.equip, s.equip);
    assert.deepEqual(after.kits, s.kits);
    assert.deepEqual(after.stock, s.stock);
    assert.deepEqual(after.road, s.road);
  };
  await select("open", "tab:5");
  await fit();
  assert.match(await read(), /张网/);
  const label = () => page.locator(".outfit-preview .studio-tools output").textContent();
  const man = page.locator("#mannequin");
  const box = await man.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const overview = await image();
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -86);
  await page.waitForFunction(
    () => document.querySelector(".outfit-preview .studio-tools output").textContent === "125%",
  );
  await page.mouse.down();
  await page.mouse.move(x + 39, y - 20);
  await page.mouse.up();
  const front = await image();
  assert(overview !== front);
  await select("kitTurn");
  const net = await image();
  assert(front !== net);
  await shot(page, "net-preview");
  assert(parseInt(await label()) > 125);
  await select("kitTurn");
  assert.equal(await label(), "125%");
  assert((await image()) === front, "return the hand-panned view");
  await select("kitTurn", "kitWhole:0");
  assert.match(await read(), /内堡/);
  const wall = await image();
  assert(wall !== net);
  assert(await page.locator('[data-act="kitEdit:confirm"]').isDisabled());
  await select("kitWhole:1", "kitEdit:confirm", "kitCancel");
  await stable(1, [1, 1, 0]);
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [0, 1, 0]);
  assert((await image()) === net, "the actual outfit must match its preview");
  await select("kitPick:1");
  await fit();
  assert.match(await read(), /张网\s*→\s*锥刺/);
  await shot(page, "spike-preview");
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [1, 1, 0]);
  await select("kitPick:2");
  assert.match(await read(), /卸下棘索匣/);
  assert.equal(await label(), "125%");
  const bare = await image();
  assert(bare !== net && bare !== wall);
  await select("kitWhole:0");
  assert.match(await read(), /锥刺/);
  await select("kitWhole:1", "kitEdit:confirm", "kitApply");
  assert((await image()) === bare);
  await stable(-1, [1, 1, 0]);
  await select("kitPick:0", "kitTurn");
  await page.keyboard.press("Escape");
  await select("open", "tab:5", "kitPick:0");
  assert.equal(await label(), "100%");
  assert.equal(await page.locator('[data-act="kitTurn"]').getAttribute("aria-pressed"), "false");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.reload();
  await ready(page);
  await stable(-1, [1, 1, 0]);
  await select("open", "tab:5", "kitPick:1", "kitTurn");
  await fit();
  await page.locator('[data-act="kitTurn"]').press("Enter");
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [1, 1, 0]);
  await select("kitPick:2", "kitEdit:write", "kitCancel");
  await stable(0, [1, 1, 0]);
  await select("kitEdit:write", "kitWrite");
  assert.deepEqual((await saved(page)).kits.plans[2].gadget, [0, 1]);
  await shot(page, "rebound");
  console.log(
    "Verified earned loadout previews, gear-only scope, empty belt, cancellation, persistence and overwrite",
  );
}
desktop("kit-tools", inspect, { timeout: 90000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
