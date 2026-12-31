"use strict";
// Construction, first-person entry and snapshots through the production
// controls. The observers read projections and drafts only.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const { opening, nights } = require("./first-snow");
const F = require("../../js/frost/model"),
  B = require("../../js/frost/borough");
const L = require("../../js/frost/lodge"),
  P = require("../../js/frost/quaypatterns");
const W = require("../../js/frost/stitch");
const wide = process.argv.includes("--wide"),
  width = wide ? 1536 : 960,
  height = wide ? 960 : 540;
async function inspect({ open, origin, context, ready, shot, check, key, saved, file }) {
  const g = opening({ farm: true });
  nights(g, 4);
  const s = g.s,
    at = 24;
  const house = (s) => s.civic.south.tiles.find((t) => t.at === at);
  s.stitch = { v: 1, on: true, edge: 0, dots: W.samples[0] };
  s.sound = false;
  s.time = Date.now();
  F.load(JSON.stringify(s), s.time);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s, quality]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    [key, s, wide ? "fine" : "fast"]
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate((at) => {
    const old = Art.hammers.step;
    Art.hammers.step = (d, dt, v) => {
      old(d, dt, v);
      const view = d.view;
      // Street hammer animations share this callback but receive a quay, not the planning desk.
      if (!view || view.south !== d) return;
      window.roomSurvey = (seat = -1) => {
        const u = view.lodge,
          r = u?.render,
          q = FrostBorough.point(at);
        const inPlan = view.south === d;
        const lot = d.net.cells[at],
          pos = inPlan && Art.survey.project(d, q.x, q.z, Art.parcels.worldY + Art.survey.crown(lot) * 0.41);
        let xy;
        if (seat >= 0 && r) {
          const loc = FrostLodge.center({ at: seat });
          const ndc = new THREE.Vector3(loc.x, 0, loc.z).project(r.camera);
          const box = r.canvas.getBoundingClientRect();
          xy = [box.x + (1 + ndc.x) * 0.5 * box.width, box.y + (1 - ndc.y) * 0.5 * box.height];
        }
        return {
          mode: r?.mode,
          plan: r?.plan,
          feet: r?.feet,
          edit: u?.edit,
          item: u?.index,
          brush: u?.brush,
          info: u?.info,
          view: r?.angle,
          grid: r?.showGrid,
          mood: r?.mood,
          xy,
          pos,
          chosen: inPlan ? d.selected : -1,
          dialog: d.dialog,
          t: lot,
          studio: d.studio?.pages?.house,
          changed: d.q.changed,
          stock: view.game.s.stock,
        };
      };
    };
  }, at);
  const press = (k) => p.keyboard.press(k);
  const read = (seat) => p.evaluate((seat) => window.roomSurvey(seat), seat);
  const click = (v, attr = "data-lodge") => p.locator(`[${attr}="${v}"]:visible`).first().click();
  const action = (v) => click("draft:" + v, "data-sq");
  const idle = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const xy = async (i) => (await read(i)).xy;
  const tile = async (i) => p.mouse.click(...(await xy(i)));
  const image = async (name, inside = false) => {
    await p.mouse.move(8, 7);
    await idle();
    const overflow = await p.evaluate(() => {
      const issues = [];
      for (const b of document.querySelectorAll(
        "#lodgeHud,#lodgeHud :is(header,main,aside,nav,button,section,footer,.ld-options,.ld-colors,.ld-styles,.ld-materials,.ld-stock,.ld-actions,.ld-note)"
      )) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const dx = b.scrollWidth - b.clientWidth,
          dy = b.scrollHeight - b.clientHeight;
        if (
          dx > 2 ||
          dy > 2 ||
          r.left < -0.5 ||
          r.right > innerWidth + 0.5 ||
          r.bottom > innerHeight + 0.5 ||
          r.top < -0.5
        )
          issues.push([b.dataset.lodge || b.className || b.tagName, dx, dy]);
      }
      return issues;
    });
    await shot(p, name);
    check();
    assert.deepEqual(overflow, [], name);
    assert.equal((await read()).mode, inside ? "inside" : "table");
  };
  await press("F6");
  await p.waitForFunction(() => window.roomSurvey?.().pos);
  const home = (await read()).pos;
  await p.mouse.click(home.x, home.y);
  assert.equal((await read()).chosen, at);
  await press("n");
  await press("g");
  await action("copytile-0");
  await press("g");
  await press("v");
  await p.waitForFunction(() => window.roomSurvey().edit);
  await image("edit");
  await press("3");
  await image("styles");
  await click("plan-4");
  await press("1");
  await press("q");
  await idle();
  await click("new-16");
  await tile(L.entrance);
  assert.equal((await read()).plan.items.length, 0);
  await tile(28);
  assert.equal((await read()).plan.items[0].k, 16);
  await click("new-1");
  await click("dye-2");
  await tile(37);
  await press("Escape");
  assert.equal((await read()).plan.items[1].c, 2);
  await p.mouse.move(...(await xy(37)));
  await p.mouse.down();
  await p.mouse.move(...(await xy(41)), { steps: 4 });
  await p.mouse.up();
  assert.equal(L.item((await read()).plan, 41) >= 0, true);
  await press("r");
  assert.equal((await read()).plan.items.find((x) => x.k === 1).r, 1);
  await press("Delete");
  assert.equal((await read()).plan.items.length, 1);
  await press("Control+z");
  const testPlan = (await read()).plan;
  assert.equal(testPlan.items.length, 2);
  await press("Control+y");
  assert.equal((await read()).plan.items.length, 1);
  await press("Control+z");
  await press("q");
  await press("3");
  await click("plan-3");
  await press("2");
  await click("next-2");
  assert.equal((await read()).plan.look[2], 3);
  await image("finishes");
  await press("g");
  await press("1");
  assert(!(await read()).grid);
  await press("v");
  await p.locator(".ld-walk-tools:visible").waitFor();
  await image("welcome", true);
  const eye = (await read()).feet;
  await p.keyboard.down("w");
  await idle();
  await p.keyboard.up("w");
  assert((await read()).feet.z < eye.z);
  await press("Home");
  await press("l");
  await press("h");
  assert(!(await p.locator("#lodgeHud button:visible").count()));
  await image("walk", true);
  await press("h");
  assert(await p.locator(".ld-tour").isVisible());
  await press("Escape");
  assert.equal((await read()).mode, "table");
  await press("Escape");
  await p.locator(".ld-pending:visible").waitFor();
  await press("Escape");
  assert.equal((await read()).mode, "table");
  const plan = (await read()).plan;
  await press("Enter");
  console.log("Returned floor plan to architect");
  const page = (await read()).studio;
  const code = page.craft;
  assert.equal(B.architect.pattern(code), s.stitch.dots);
  assert.equal(L.pack(B.architect.room(code)), L.pack(plan));
  await press("Control+z");
  assert.equal(B.architect.room((await read()).studio.craft), null);
  await press("Control+y");
  assert.equal((await read()).studio.craft, code);
  await press("v");
  await press("3");
  await click("plan-2");
  await click("back");
  await click("discard");
  assert.equal((await read()).studio.craft, code);
  console.log("Checked draft cancellation");
  await action("save");
  await press("Enter");
  assert((await read()).changed);
  assert.equal(house(await saved(p)).craft, undefined);
  await press("Enter");
  assert.equal((await read()).dialog, "confirm");
  await press("Enter");
  const city = await saved(p);
  assert.equal(house(city).craft, code);
  assert.deepEqual(city.stock, s.stock);
  assert.deepEqual(city.equip, s.equip);
  assert.equal((await read()).chosen, at, "commission keeps the renovated address selected for J");
  console.log("Commissioned", at);
  await press("j");
  await p.locator('[data-act="street:house"]:visible').waitFor();
  console.log("H2 front door in focus");
  await press("u");
  const photo = await read();
  assert(!photo.edit);
  assert.equal(L.pack(photo.plan), L.pack(plan));
  assert(await p.locator(".ld-tour").isVisible());
  await image("visitor", true);
  if (wide) {
    const path = await file(p, () => press("f"), "fire.png");
    const png = fs.readFileSync(path);
    assert.equal(png.readUInt32BE(16), 3456);
    assert.equal(png.readUInt32BE(20), 2160);
    assert(png.length > 500000);
  }
  await press("Escape");
  await p.locator('[data-act="street:house"]:visible').waitFor();
  console.log("Returned to street");
  await press("e");
  await p.waitForFunction(() => window.roomSurvey().chosen === 24);
  await p.reload();
  await ready(p);
  assert.deepEqual((await saved(p)).civic.south, city.civic.south);
  assert.equal(P.read(await p.evaluate((k) => localStorage.getItem(k), P.shelf)).house[0].craft, code);
  check();
  console.log(
    "PASS interiors",
    width,
    height,
    "stamp, move, turn, undo, rejection, free quote, actual walk, visit and reload"
  );
}
desktop(wide ? "lodge-wide" : "lodge", inspect, { width, height, timeout: 200000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
