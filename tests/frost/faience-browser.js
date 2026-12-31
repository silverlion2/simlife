"use strict";
// A town with one unlocked regional plate. Only a read-only camera and
// real keyboard, pointer and studio actions after opening the save.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { opening, nights } = require("./first-snow");
const B = require("../../js/frost/borough"),
  F = require("../../js/frost/model");
const H = require("../../js/frost/heraldry"),
  W = require("../../js/frost/stitch");
const O = require("../../js/frost/outlands"),
  L = require("../../js/frost/road-silk");
const P = require("../../js/frost/quaypatterns");
const wide = process.argv.includes("--wide");
const width = wide ? 1536 : 960,
  height = wide ? 960 : 540;
async function inspect({ open, context, origin, ready, shot, check, saved, key }) {
  const g = opening({ farm: true });
  nights(g, 4);
  assert(g.roam());
  for (const p of L.places[2]) L.discover(g, p);
  assert(O.leave(g));
  const s = g.s;
  s.stitch = { v: 1, on: true, edge: 0, dots: W.samples[0] };
  s.bastion.device = H.encode({ ...H.initial(), dots: W.samples[1] });
  s.time = Date.now();
  F.load(JSON.stringify(s), s.time);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([k, s, wide]) => {
      localStorage.setItem(k, JSON.stringify(s));
      localStorage.setItem("frost.quality", wide ? "fine" : "fast");
    },
    [key, s, wide]
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const step = Art.hammers.step;
    Art.hammers.step = (d, dt, v) => {
      step(d, dt, v);
      window.inspector = () => {
        const s = d.studio;
        const tile = d.net.cells[24];
        const q = FrostBorough.point(tile.at);
        const p = Art.survey.project(d, q.x, q.z, Art.parcels.worldY + 0.4 * Art.survey.crown(tile));
        return {
          x: p.x,
          y: p.y,
          chosen: d.selected,
          kind: s?.id,
          desk: d.dialog,
          craft: s?.pages?.[s.id].craft,
          turn: s?.pose.a,
          detail: s?.pose.detail,
          undo: s?.undo.length,
          house: tile,
          price: d.q.payment,
          changed: d.q.changed,
        };
      };
    };
  });
  const press = (k) => p.keyboard.press(k);
  const read = () => p.evaluate(() => window.inspector());
  const piece = async () => B.architect.pattern((await read()).craft) || W.blank;
  const button = (name) => p.locator(`[data-sq="draft:${name}"]:visible`).first();
  const act = async (name) => {
    await button(name).click();
    check();
  };
  const image = async (name) => {
    await p.mouse.move(11, 7);
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    );
    check();
    const errors = await p.evaluate(() => {
      const bad = [];
      for (const node of document.querySelectorAll(
        ".st-window, .st-window button, .fx-moulds, .st-heading, .st-faience, .fx-pane, .st-window footer"
      )) {
        if (
          node.clientHeight &&
          (node.scrollWidth > node.clientWidth + 2 || node.scrollHeight > node.clientHeight + 2)
        )
          bad.push(node.dataset.sq || node.className);
      }
      const view = document.querySelector("[data-sq-maquette]");
      if (!view) return ["no scale model"];
      const c = view.getContext("2d");
      const pixel = c.getImageData(view.width >> 1, view.height >> 1, 1, 1).data;
      if (!pixel[3]) bad.push("empty model");
      return bad;
    });
    await shot(p, name);
    assert.deepEqual(errors, [], name);
  };
  const board = p.locator("[data-fx-board]");
  const coords = async (x, y) => {
    const box = await board.boundingBox();
    assert(box && Math.abs(box.height - box.width) < 1 && box.width > 250);
    return [box.x + ((x + 0.5) * box.width) / W.size, box.y + ((y + 0.5) * box.height) / W.size];
  };
  await press("F6");
  await p.waitForFunction(() => window.inspector?.().x);
  const start = await read();
  await p.mouse.click(start.x, start.y);
  assert.equal((await read()).chosen, 24);
  await press("n");
  await press("g");
  await board.waitFor({ state: "visible" });
  assert(await button("copytile-6").isDisabled());
  await press("3");
  await press("x");
  await p.mouse.move(...(await coords(2, 3)));
  await p.mouse.down();
  await p.mouse.move(...(await coords(8, 3)), { steps: 4 });
  await p.mouse.up();
  let dots = W.stroke(W.blank, 77, 83, 3, false, true);
  assert.equal(await piece(), dots);
  assert.equal((await read()).undo, 1);
  await press("Control+z");
  assert.equal(await piece(), W.blank);
  await press("Control+y");
  assert.equal(await piece(), dots);
  await p.mouse.click(...(await coords(8, 3)), { button: "right" });
  dots = W.stroke(dots, 83, 83, 0, false, true);
  assert.equal(await piece(), dots);
  await press("d");
  await press("7");
  await press("ArrowDown");
  await press("Space");
  dots = W.stroke(dots, 108, 108, 7, true, true);
  assert.equal(await piece(), dots);
  await press("x");
  await press("f");
  await press("5");
  await p.mouse.click(...(await coords(12, 12)));
  assert.equal(await piece(), W.fill(dots, 312, 5));
  await act("unpaint");
  assert.equal(await piece(), W.blank);
  await act("copytile-0");
  assert.equal(await piece(), s.stitch.dots);
  await act("copytile-1");
  assert.equal(await piece(), W.samples[1]);
  await act("copytile-8");
  const motif = L.patterns[2];
  assert.equal(await piece(), motif);
  await image("sign");
  const turn = (await read()).turn;
  await press("z");
  assert((await read()).detail);
  await image("macro");
  await press("z");
  assert.equal((await read()).turn, turn);
  await act("rub");
  await act("tab-1");
  await act("theme-7");
  await act("print");
  assert.equal(await piece(), motif);
  await image("floor");
  await press("z");
  await image("floor-close");
  await press("z");
  await act("theme-5");
  assert.equal(await piece(), motif);
  await image("bank");
  await act("tab-2");
  await act("copytile-0");
  await image("street");
  await press("z");
  await image("pavers");
  await act("tab-3");
  await act("copytile-1");
  await image("shop");
  await press("z");
  await image("threshold");
  await act("tab-0");
  assert.equal(await piece(), motif);
  await press("Escape");
  assert.equal((await read()).desk, "studio");
  assert(!(await board.count()));
  await press("r");
  const selected = (await read()).craft;
  await act("save");
  await press("g");
  await act("copytile-3");
  await press("Enter");
  assert.equal((await read()).desk, "studio");
  await press("Control+z");
  assert.equal(await piece(), motif);
  await press("Enter");
  const plan = await read();
  assert.deepEqual(plan.price, [0, 0, 0, 0, 0]);
  assert.equal(plan.house.craft, selected);
  assert(plan.changed);
  const house = (s) => s.civic.south.tiles.find((t) => t.at === 24);
  assert.equal(house(await saved(p)).craft, undefined);
  await press("Enter");
  assert.equal((await read()).desk, "confirm");
  await press("Enter");
  const city = await saved(p);
  assert.equal(house(city).craft, selected);
  assert.equal(house(city).r, 1);
  assert.deepEqual(city.stitch, s.stitch);
  assert.equal(city.bastion.device, s.bastion.device);
  assert.deepEqual(city.stock, s.stock);
  await p.reload();
  await ready(p);
  assert.equal(house(await saved(p)).craft, selected);
  const shelf = await p.evaluate((k) => localStorage.getItem(k), P.shelf);
  assert.equal(P.read(shelf).house[0].craft, selected);
  check();
  console.log(
    "PASS",
    width,
    height,
    "one edit per stroke, eraser, fill, keys, unlocks, four architectural sheets, fixed stamp, loupe, archive and saved sign"
  );
}
desktop(wide ? "faience-wide" : "faience", inspect, { width, height, timeout: 195000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
