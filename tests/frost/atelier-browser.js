"use strict";
// Seed only the private browser profile, then use the same desktop inputs
// that a player has. The fixture leaves a genuine vacant plot for building.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/atelier");
const Q = require("../../js/frost/company");
const S = require("../../js/frost/seaway");
const campaign = require("./campaign");
const Sail = require("./seafarer");
const desktop = require("./pc-fixture");

function profile() {
  const s = campaign(),
    g = new F.World(s);
  s.paused = false;
  // Recruit each specialist and reach the first talent through real supply.
  for (let i = 0; i < 4; i++) {
    if (F.route(s) !== i) assert(g.setRoute(i));
    g.advance(s.time + Math.ceil(g.period * 136000));
  }
  for (let i = 0; i < 6; i++)
    while (s.company.rank[i] < 3) assert(Q.train(g, "member", i, s.company.rank[i]));
  const run = Sail.run(g, 0, 1, "expert");
  assert(run.won && S.dock(g, run));
  if (F.route(s) !== 0) assert(g.setRoute(0));
  assert(Q.choose(g, "formation", 1));
  for (const site of [7, 10, 13, 14, 15, 18]) assert(g.remove(s.buildings.find((b) => b.site === site)));
  for (const [k, site] of [10, 13, 14, 15, 18, 17].entries()) {
    assert(g.build(site, { type: 8 + k, turn: k % 4, skin: k % 4, style: k % 3, ornament: 1 }));
  }
  for (const b of s.buildings) {
    const desk = A.open(g, b.site),
      type = b.type;
    assert(
      A.apply(desk, {
        skin: (type + 1) % 4,
        style: type % 3,
        ornament: (type + 2) % 4,
        joinery: [
          (type % 3) + 1,
          ((type + 1) % 3) + 1,
          ((type + 2) % 3) + 1,
          (type % 3) + 1,
          ((type + 1) % 3) + 1,
        ],
      }),
    );
    assert(A.commit(g, desk));
  }
  assert.equal(new Set(s.buildings.map((b) => b.type)).size, 14);
  assert(s.buildings.every((b) => b.site !== 7));
  s.paused = true;
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
module.exports = { profile };

async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const s = profile();
  const page = await open(context, "empty");
  const now = Date.now();
  await page.clock.setFixedTime(now);
  s.time = now;
  await page.evaluate(
    ({ s, key }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { s, key },
  );
  await page.goto(origin);
  await ready(page);
  const click = (name) => act(page, name),
    press = (name) => page.keyboard.press(name);
  const display = (selector) => page.locator(selector).first().waitFor({ state: "visible" });
  const settled = async () => {
    await page.waitForSelector("#transition", { state: "hidden" });
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    check();
  };
  const fits = async () => {
    const over = await page
      .locator("#content")
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
    assert(over[0] <= 1 && over[1] <= 1, "Unexpected scrollbar: " + over.join(", "));
  };
  const board = page.locator("#blueprint");
  const pixels = async () => {
    const report = await board.evaluate((canvas) => {
      const bytes = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      let n = 0,
        mark = 0;
      for (let k = 0; k < bytes.length; k += 164) {
        if (bytes[k + 3] > 203) n++;
        mark = Math.imul(31, mark) + bytes[k] + 17 * bytes[k + 1] + 233 * bytes[k + 2];
      }
      return { n, mark, area: canvas.width * canvas.height };
    });
    assert(report.n * 41 > report.area * 0.02, "A solid miniature was rendered");
    return report.mark;
  };
  const plan = async () => {
    await press("b");
    await display("#buildHud");
    await settled();
  };
  const manage = async (site) => {
    await page.locator("#cityStatus").click();
    await click("lot:" + site);
    await click("remodel");
    await display("#blueprint");
    await settled();
  };
  const raw = async () => saved(page);
  const stock = async () => (await raw()).stock;

  await plan();
  await page.mouse.click(402, 515);
  await click("catalog:1");
  await click("plan:14");
  await display("#window[data-page=design] #blueprint");
  await settled();
  await fits();
  const orig = await pixels();
  for (const a of ["skin:2", "style:1", "turn:1", "ornament:3", "atelierTab:1"]) await click(a);
  for (const i of [3, 6, 11, 13]) await click("atelierPart:" + i);
  const trimmed = await pixels();
  await click("atelierPart:19");
  const green = await pixels();
  assert.notEqual(green, trimmed, "edging on the active building");
  await press("Control+z");
  assert.equal(await pixels(), trimmed);
  await press("Control+y");
  assert.equal(await pixels(), green);
  await click("atelierCompare");
  assert.equal(await pixels(), orig);
  assert(await page.locator('[data-act="construct"]').isDisabled());
  await click("atelierCompare");
  assert.equal(await pixels(), green);
  await click("atelierLight");
  assert.notEqual(await pixels(), green);
  await shot(page, "warehouse-night");
  await click("atelierLight");
  await click("atelierRun");
  await display(".draft-stage #blueprint + canvas");
  await click("atelierRun");
  await page.waitForSelector(".draft-stage #blueprint + canvas", { state: "detached" });
  const start = await pixels();
  await click("spin:1");
  assert.notEqual(await pixels(), start);
  await board.press("ArrowLeft");
  const turn = await pixels(),
    box = await board.boundingBox();
  assert(box);
  await page.mouse.move(box.x + 0.31 * box.width, box.y + 0.42 * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + 0.71 * box.width, box.y + 0.54 * box.height, { steps: 3 });
  await display(".draft-stage #blueprint + canvas");
  await page.mouse.up();
  await page.waitForSelector(".draft-stage #blueprint + canvas", { state: "detached" });
  assert.notEqual(await pixels(), turn);
  await click("atelierLook:3");
  assert.equal(await board.getAttribute("data-zoom"), "2");
  await click("atelierLook:0");
  await click("examine");
  const wide = await board.boundingBox();
  assert(wide && wide.height > box.height);
  await click("detail:1");
  assert.equal(await page.textContent(".studio-tools output"), "125%");
  await board.press("ArrowDown");
  await shot(page, "warehouse-lens");
  await click("detail:0");
  await press("Escape");
  await click("atelierTab:2");
  await click("atelierStore:0");
  const drawing = { skin: 2, style: 1, ornament: 3, joinery: [3, 2, 3, 1, 3] };
  assert.deepEqual((await raw()).folios, [drawing, null, null]);
  await click("atelierSample:1");
  await click("atelierStore:1");
  await click("atelierErase:1");
  await press("Escape");
  assert((await raw()).folios[1], "pending removal is cancelled on Escape");
  await click("atelierErase:1");
  await click("atelierConfirm");
  await click("atelierLoad:0");
  assert.deepEqual((await raw()).folios, [drawing, null, null]);
  await fits();
  await shot(page, "folio");
  await click("construct");
  await display("#buildHud");
  await settled();
  const savedTown = await raw();
  const harbor = savedTown.buildings.find((b) => b.site === 7);
  assert.equal(harbor.type, 14);
  assert.equal(harbor.turn, 1);
  assert(A.matches(harbor, drawing));
  assert.equal(new Set(savedTown.buildings.map((b) => b.type)).size, 15);
  const paid = s.stock.map((a, i) => a - (F.plans[14].cost[i] || 0));
  assert.deepEqual(await stock(), paid);
  await shot(page, "fifteen-trades");
  await page.locator("#streetPlan").click();
  await display('[data-act="parcel:7"]');
  await click("parcel:7");
  await display('[data-act="lot:7"]');
  await shot(page, "district");
  await press("Escape");
  await display("#buildHud");
  await manage(0);
  await click("atelierTab:2");
  await click("atelierLoad:0");
  await click("construct");
  await settled();
  const hall = (await raw()).buildings.find((b) => b.site === 0),
    initial = s.buildings.find((b) => b.site === 0);
  assert(A.matches(hall, drawing));
  assert.equal(hall.level, initial.level);
  assert.equal(hall.turn, initial.turn);
  await manage(0);
  await click("atelierPrevious");
  await click("construct");
  await settled();
  assert.deepEqual(
    (await raw()).buildings.find((b) => b.site === 0),
    initial,
  );
  assert.deepEqual(await stock(), paid);
  await press("w");
  await display("#strollHud");
  await settled();
  await shot(page, "walk");
  await press("Escape");
  await display("#buildHud");
  await press("Escape");
  await page.waitForSelector("#buildHud", { state: "hidden" });
  await press("Escape");
  await click("quality:2");
  await page.locator("#close").click();
  await settled();
  await page.setViewportSize({ width: 1450, height: 900 });
  await plan();
  await manage(7);
  await fits();
  await pixels();
  await click("atelierLook:1");
  await click("atelierTab:1");
  await shot(page, "warehouse-fine");
  await click("atelierTab:2");
  await click("atelierSample:0");
  await press("Escape");
  await settled();
  assert.deepEqual(
    (await raw()).buildings,
    savedTown.buildings,
    "closing a draft abandons all appearance changes",
  );
  await page.reload();
  await ready(page);
  await page.setViewportSize({ width: 960, height: 600 });
  await plan();
  await manage(7);
  await fits();
  await click("atelierTab:2");
  await display('[data-act="atelierLoad:0"]');
  assert.deepEqual((await raw()).folios, [drawing, null, null]);
  assert.deepEqual(await stock(), paid);
  await shot(page, "reloaded-compact");
  await press("Escape");
  await press("Escape");
  await settled();
}
if (require.main === module)
  desktop("atelier", verify, { width: 1100, height: 720, timeout: 50000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
