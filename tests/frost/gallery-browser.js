"use strict";
// Use the same campaign from the first open road to a saved, furnished address.
// Observers read the real scene graph. No test code installs a work or changes a plan.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const { opening, nights } = require("./first-snow");
const F = require("../../js/frost/model");
const G = require("../../js/frost/gallery");
const B = require("../../js/frost/borough");
const wide = process.argv.includes("--wide");
const width = wide ? 1536 : 960,
  height = wide ? 960 : 540;
async function inspect({ open, context, origin, ready, key, check, act, shot, file, saved }) {
  const g = opening({ farm: true });
  nights(g, 4);
  const s = g.s;
  s.sound = false;
  s.time = Date.now();
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s, quality]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    [key, s, wide ? "fine" : "fast"]
  );
  const press = (k) => p.keyboard.press(k);
  const see = (sel) =>
    p
      .locator(sel + ":visible")
      .first()
      .waitFor();
  const gone = (sel) => p.locator(sel).first().waitFor({ state: "hidden" });
  const modal = "#galleryHud";
  const paint = (op) => p.locator(`#galleryHud [data-paint="${op}"]:visible`).click();
  const read = async (slot) => G.get(await saved(p), slot);
  const escape = async () => {
    await press("Escape");
    await gone(modal);
    check();
  };
  const snap = async (name) => {
    await p.mouse.move(6, 5);
    await shot(p, name);
  };
  const observe = async () => {
    await ready(p);
    await p.evaluate(() => {
      const start = FrostStill.start;
      FrostStill.start = function (view) {
        start(view);
        window.portrait = () => {
          const q = view.frozen;
          return (
            q && {
              party: q.outlook?.company,
              dirty: q.dirty,
              title: FrostStill.caption(view.game, q),
              lens: [
                q.x,
                q.y,
                q.z,
                q.yaw,
                q.pitch,
                q.panX,
                q.panY,
                q.radius,
                q.r,
                q.light,
                view.camera.fov,
              ],
              hero: view.hero.visible,
              mount: view.rangeHart?.visible,
              clock: view.game.range?.time,
            }
          );
        };
      };
      const draw = FrostLodgeUI.draw;
      FrostLodgeUI.draw = function (view, dt) {
        draw(view, dt);
        window.hearth = () => {
          const u = view.lodge,
            r = u?.render;
          const canvas = r?.hanging.getObjectByName("Harbor miniature")?.material?.map?.image;
          return {
            plan: r?.plan,
            mode: r?.mode,
            at: u?.tile.at,
            frame: r?.picture?.frame,
            ink: r?.picture?.ink?.length,
            canvas: canvas && [canvas.width, canvas.height],
          };
        };
      };
    });
  };
  const album = async () => {
    await press("F1");
    await see('#window[data-page="fieldbook"]');
    await press("8");
    await see('[data-act="leafPage:7"][aria-pressed="true"]');
  };
  const enter = async () => {
    await act(p, "leafGo:primary");
    await see("#lodgeHud .ld-tools");
    await p.waitForFunction(() => window.hearth?.()?.mode === "table");
  };
  const hearth = () => p.evaluate(() => window.hearth());
  const imprint = async () => {
    const result = await hearth();
    assert.equal(result.plan.look[4], 4);
    assert.equal(result.ink, G.length);
    assert.equal(result.frame, 2);
    assert.deepEqual(result.canvas, [1024, 576]);
  };
  await p.goto(origin);
  await observe();
  await album();
  await act(p, "paint");
  await see(modal + " .gc-empty");
  assert.equal(await p.locator(".gc-main:visible").count(), 0);
  await snap("empty");
  await escape();
  await press("Escape");
  await gone("#veil");
  await press("Shift+g");
  await see("#roamGuide");
  await gone("#transition");
  await press("z");
  await p.evaluate(
    () =>
      new Promise((done) => {
        let n = 0;
        const wait = () => (++n > 12 ? done() : requestAnimationFrame(wait));
        requestAnimationFrame(wait);
      })
  );
  await press("F3");
  await see("#stillPaint");
  await snap("source");
  const frame = async () => {
    await p.waitForFunction(() => window.portrait?.()?.dirty === false);
    return p.evaluate(() => window.portrait());
  };
  const initial = await frame();
  await see("#stillPlace");
  if (wide) {
    await press("b");
    const gate = await frame();
    assert.equal(gate.title.subject, "霜港北门");
    assert.equal(gate.party, false);
    assert.notDeepEqual(gate.lens, initial.lens);
    await snap("landscape");
    await press("v");
    const rider = await frame();
    assert.equal(rider.party, true);
    assert(rider.lens[7] > gate.lens[7]);
    await snap("traveller");
    await p.locator("#stillSolo").click();
    assert.deepEqual(await frame(), gate);
    await press("=");
    const manual = (await frame()).lens;
    assert(manual[7] < gate.lens[7]);
    await press("v");
    assert.deepEqual((await frame()).lens, manual);
    await press("v");
    await press("r");
    assert.deepEqual(await frame(), gate);
    const card = fs.readFileSync(await file(p, () => press("f"), "postcard.png"));
    assert.equal(card.toString("ascii", 1, 4), "PNG");
    assert(card.readUInt32BE(16) >= width);
  } else {
    await p.locator("#stillPlace").click();
    assert.equal((await frame()).title.subject, "霜港北门");
    await snap("landscape");
    await press("b");
    assert.deepEqual(await frame(), initial);
  }
  await press("p");
  await see(modal);
  const preview = () => p.locator(".gc-frame canvas").evaluate((c) => c.toDataURL().slice(256, 384));
  const first = await preview();
  await paint("plus");
  await press("ArrowUp");
  const canvas = p.locator(".gc-frame canvas");
  const { x, y, width: w, height: h } = await canvas.boundingBox();
  await p.mouse.move(x + w * 0.51, y + h * 0.53);
  await p.mouse.down();
  await p.mouse.move(x + w * 0.57, y + h * 0.51, { steps: 2 });
  await p.mouse.up();
  await paint("medium-1");
  await paint("frame-0");
  assert.notEqual(first, await preview());
  await snap("amber");
  await paint("medium-0");
  await paint("frame-1");
  await press("Enter");
  const original = await read(0);
  assert.equal(original?.medium, 0);
  assert(original.place.includes("旷野"));
  if (wide) assert.equal(original.subject, "霜港北门");
  assert(G.picture(original));
  assert(new Set(G.unpack(original.ink).subarray(2500)).size > 30);
  await snap("stored");
  await escape();
  await see("#stillHud");
  await p.locator("#stillPaint").click();
  await see(modal);
  await press("1");
  await paint("medium-2");
  await press("Enter");
  await see(".gc-ask");
  await snap("confirm");
  await press("Enter");
  await gone(".gc-ask");
  assert.deepEqual(await read(0), original);
  await escape();
  if (wide) {
    await p.locator("#stillPlace").click();
    assert.deepEqual(await frame(), initial);
  }
  await press("Escape");
  await gone("#stillHud");
  await press("t");
  await see('#window[data-page="leave"]');
  await act(p, "home");
  await gone("#transition");
  await see("#roamGate");
  console.log("Returned with the original outdoor painting");
  await press("p");
  await see("#partyStage[data-round]");
  await act(p, "expand");
  await see(".party-paint");
  await snap("company");
  await press("Shift+f");
  await see(modal);
  await paint("medium-1");
  await paint("keep");
  const squad = await read(1);
  assert.equal(squad?.subject, "横版远征");
  assert.equal(squad.medium, 1);
  assert.notEqual(squad.ink, original.ink);
  await snap("road");
  await escape();
  await act(p, "expand");
  await press("Escape");
  await gone("#veil");
  await album();
  await press("p");
  await see(modal);
  await paint("frame-2");
  await press("Enter");
  assert.deepEqual(await read(0), { ...original, frame: 2 });
  const image = fs.readFileSync(await file(p, () => press("f"), "print.png"));
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1024, 576]);
  assert(image.length > 100000);
  await paint("clear");
  await press("Escape");
  await gone(".gc-ask");
  assert.deepEqual(await read(0), { ...original, frame: 2 });
  await escape();
  await enter();
  await press("2");
  await p.locator('.ld-actions [data-act="paint"]').click();
  await see(modal);
  await snap("select");
  await press("1");
  await press("Enter");
  await gone(modal);
  await imprint();
  await press("Control+z");
  assert.equal((await hearth()).canvas, undefined);
  await press("Control+y");
  await imprint();
  await snap("table");
  await press("v");
  await see(".ld-walk-tools");
  await p.waitForFunction(() => window.hearth()?.mode === "inside");
  await imprint();
  await snap("home");
  await p.locator('.ld-walk-tools [data-act="paint"]').click();
  await see(modal);
  await paint("keep");
  const interior = await read(2);
  assert.equal(interior?.subject, "炉边");
  await escape();
  await press("Escape");
  await see("#lodgeHud .ld-tools");
  await press("Enter");
  await see('[data-sq="draft:save"]');
  await p.locator('[data-sq="draft:save"]:visible').click();
  await press("Enter");
  await press("Enter");
  await press("Enter");
  const city = await saved(p);
  const frames = city.civic.south.tiles.filter((t) => B.architect.room(t.craft)?.look[4] === 4);
  assert.equal(frames.length, 1);
  assert.equal(G.total(city), 3);
  assert.deepEqual(city.equip, s.equip);
  await press("j");
  await see('[data-act="street:house"]');
  await press("p");
  await see(modal);
  await paint("keep");
  const street = await read(3);
  assert(G.picture(street));
  assert.notEqual(street.ink, interior.ink);
  await snap("street");
  await escape();
  await press("u");
  await p.waitForFunction(() => window.hearth()?.mode === "inside");
  await imprint();
  await snap("visit");
  await press("Escape");
  await see('[data-act="street:house"]');
  await p.reload();
  await observe();
  const city2 = await saved(p);
  assert.deepEqual(city2.civic.south, city.civic.south);
  assert(G.valid(city2));
  assert.equal(G.total(city2), 4);
  await album();
  await enter();
  await imprint();
  await press("p");
  await see(modal);
  await snap("album");
  await escape();
  await press("v");
  await see(".ld-walk-tools");
  await press("p");
  await see(modal);
  await press("1");
  await paint("medium-2");
  await paint("keep");
  await see(".gc-ask");
  await paint("accept");
  await gone(".gc-ask");
  assert.equal((await read(0)).medium, 2);
  assert.equal((await hearth()).frame, 1);
  await paint("clear");
  await paint("accept");
  assert.equal(await read(0), null);
  assert.equal((await hearth()).canvas, undefined);
  assert.equal((await hearth()).plan.look[4], 4);
  assert.deepEqual(await read(1), squad);
  assert.deepEqual(await read(2), interior);
  assert.deepEqual(await read(3), street);
  await escape();
  check();
  console.log(
    "PASS four sources, PNG, reframe, undo, commission, visit, reload and replacement",
    width,
    height
  );
}
desktop(wide ? "gallery-wide" : "gallery", inspect, { width, height, timeout: 168000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
