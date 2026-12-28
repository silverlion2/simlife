"use strict";
// Watch the real desk with a paid, four-night campaign. Observe the
// camera for clicks; no selections, purchases or drafts are injected.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { opening, nights } = require("./first-snow");
const B = require("../../js/frost/borough");
const small = process.argv.includes("--small");
const width = small ? 960 : 1536,
  height = small ? 540 : 960;
async function inspect({ context, origin, open, ready, shot, check, saved, key }) {
  const p = await open(context, "empty");
  const g = opening({ farm: true });
  nights(g, 4);
  const s = g.s;
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s, quality]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    [key, s, small ? "fast" : "fine"]
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const step = Art.hammers.step;
    Art.hammers.step = (d, dt, v = d.view) => {
      step(d, dt, v);
      window.surveyLot = (name) => {
        const B = FrostBorough,
          at = B.index(name.charCodeAt(0) - 65, +name.slice(1) - 1);
        const t = d.net.cells[at],
          q = B.point(at);
        const pt = Art.survey.project(d, q.x, q.z, Art.parcels.worldY + 0.07);
        const face = Art.survey.project(
          d,
          q.x,
          q.z,
          Art.parcels.worldY + Math.max(0.6, t ? Art.survey.crown(t) * 0.41 : 0)
        );
        return {
          pt,
          face,
          id: at,
          t,
          chosen: d.selected,
          qual: d.q.error,
          rate: d.q.payment,
          day: d.day,
          mode: d.mode,
          modified: d.q.changed,
          dialog: d.dialog,
          holding: FrostSouth.designing(d),
          canvas: !!d.stand,
          stock: d.view.game.s.stock,
          turn: d.studio?.pose.a,
        };
      };
    };
  });
  const press = (k) => p.keyboard.press(k);
  const action = async (code) => {
    await p
      .locator('[data-sq="' + code + '"]:visible')
      .first()
      .click({ timeout: 16500 });
    check();
  };
  const read = (key = "H2") => p.evaluate((name) => window.surveyLot(name), key);
  const settle = async () => {
    await p.mouse.move(11, 7);
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    );
    check();
  };
  const image = async (name) => {
    await settle();
    const problems = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".st-window,.st-fields,.st-promotion,.st-window footer,.sq-toolbar,.sq-top"
        ),
      ]
        .filter(
          (e) => e.offsetWidth && (e.scrollWidth - e.clientWidth > 2 || e.scrollHeight - e.clientHeight > 3)
        )
        .map((e) => [e.className, e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight])
    );
    await shot(p, name);
    assert.deepEqual(problems, [], name);
  };
  const drag = async (a, b) => {
    const { pt } = await read(a),
      { pt: end } = await read(b);
    console.log(a, pt, b, end);
    await p.mouse.move(pt.x, pt.y);
    await p.mouse.down();
    await p.mouse.move(end.x, end.y, { steps: 3 });
    await p.mouse.up();
  };
  const choose = async (name) => {
    const { face, id } = await read(name);
    await p.mouse.click(face.x, face.y);
    assert.equal((await read()).chosen, id, name + " selection");
  };
  const enter = async () => {
    await press("Enter");
    assert.equal((await read()).dialog, "confirm");
    await press("Enter");
    await settle();
    assert.equal((await read()).dialog, "");
    assert(!(await read()).modified);
  };
  const building = (s, k = "H2") => s.civic.south.tiles.find((t) => B.address(t.at) === k);
  await press("F6");
  await p.waitForFunction(() => window.surveyLot?.("H2")?.face);
  assert.equal(await p.innerText('[data-sq="comfort"]'), "标准模式");
  await action("comfort");
  await image("comfort");
  await action("restMode:1");
  assert.equal((await saved(p)).civic.comfort, true);
  await choose("H2");
  await press("n");
  assert((await read()).canvas);
  await action("draft:theme-1");
  await image("desk");
  await action("draft:set-2-3");
  await action("draft:hue-3");
  await press("r");
  await press("Control+z");
  await press("Control+y");
  await action("draft:save");
  await action("draft:theme-4");
  await action("draft:load-0");
  if (!(await p.locator('[data-sq="draft:load-0"].on').count())) await action("draft:load-0");
  const canvas = p.locator("[data-sq-maquette]");
  const box = await canvas.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const before = (await read()).turn;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 50, y + 20, { steps: 3 });
  await p.mouse.up();
  assert.notEqual((await read()).turn, before);
  await p.mouse.dblclick(x, y);
  assert.equal((await read()).turn, before);
  await press("Enter");
  const lot = await read();
  console.log("redressed", lot);
  assert.deepEqual([lot.t.craft, lot.t.r, lot.t.c], ["123343241", 1, 3]);
  assert.deepEqual(lot.rate, [0, 0, 0, 0, 0]);
  assert.equal(lot.t.h, 4);
  assert(lot.holding && !lot.canvas);
  await press("u");
  await action("draft:level-4");
  await image("future");
  assert(await p.locator('[data-sq="draft:rise"]').isDisabled());
  await action("draft:level-2");
  await action("draft:permit-2");
  await image("merchant");
  await action("draft:permit-1");
  await image("workers");
  await action("draft:rise");
  const price = [12, 4, 0, 0, 8];
  assert.deepEqual((await read()).rate, price);
  assert.equal(building(await saved(p)).l, 1);
  await press("Control+z");
  assert.equal((await read()).t.l, 1);
  await press("Control+y");
  await enter();
  const after = await saved(p);
  assert.equal(building(after).permit, 1);
  assert.equal(building(after).craft, "123343241");
  assert.deepEqual(
    after.stock,
    s.stock.map((n, i) => n - price[i])
  );
  await press("n");
  await press("2");
  await action("draft:theme-5");
  await action("draft:take");
  await drag("F3", "G4");
  const plots = ["F3", "G3", "F4", "G4"];
  for (const name of plots) assert.equal((await read(name)).t?.craft, "400000000", name);
  await press("Control+z");
  for (const name of plots) assert.equal((await read(name)).t, null);
  await press("Control+y");
  await press("n");
  await action("draft:theme-2");
  await image("fountain");
  await press("Enter");
  await drag("F3", "F3");
  await press("n");
  await press("3");
  await action("draft:theme-0");
  await image("avenue");
  await press("Enter");
  await drag("I1", "I6");
  assert.equal((await read("I5")).t.craft, "146110000");
  await press("n");
  await press("4");
  await action("draft:theme-2");
  await image("frontage");
  await press("Enter");
  await drag("J1", "J5");
  for (const name of ["J1", "J2", "J5"]) assert.equal((await read(name)).t.craft, "543133110");
  assert.equal((await read("J3")).t.craft, undefined);
  assert.deepEqual((await read()).rate, [4, 0, 0, 0, 4]);
  await press("Escape");
  await image("review");
  await enter();
  await choose("J1");
  await press("u");
  await image("market");
  await press("Escape");
  await press("Escape");
  await press("h");
  await image("quarter");
  const city = await saved(p);
  assert.equal(building(city, "H2").h, 4);
  assert.equal(building(city, "F3").craft, "343404707");
  assert.equal(building(city, "G3").craft, "400000000");
  assert.equal(city.civic.day, 4);
  await p.reload();
  await ready(p);
  assert.deepEqual((await saved(p)).civic.south, city.civic.south);
  await press("F6");
  await action("studio");
  await action("draft:load-0");
  assert.equal(await p.locator('[data-field="2"] strong').innerText(), "海青灰泥");
  await press("Escape");
  await action("comfort");
  await action("restMode:0");
  assert.equal((await saved(p)).civic.comfort, false);
  check();
  console.log(
    "PASS paid street, saved designs and permits, budget, no extra nights, exact restart",
    width,
    height
  );
}
desktop(small ? "studio-960" : "studio", inspect, { width, height, timeout: 125000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
