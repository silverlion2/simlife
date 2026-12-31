"use strict";
// Chromium emits pointermove when a second mouse button changes. Exercise the
// real pointer capture path, including the reverse release order, in the Reach.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const PC = require("../../js/frost/desktop");

desktop("pc-chords", async ({ open, context, origin, key, ready, check, act }) => {
  const p = await open(context, "empty");
  const profile = PC.fresh();
  for (const [index, code] of [[0, "Digit2"], [4, "KeyQ"], [6, "Digit1"], [7, "Digit4"], [9, "Numpad5"]])
    assert(PC.assign(profile, index, code));
  assert(PC.setting(profile, "right", 4));
  const s = F.initial(Date.now());
  s.sound = false;
  await p.evaluate(({ key, profile, s }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.pc.v1", JSON.stringify(profile));
    localStorage.setItem("frost.quality", "fast");
  }, { key, profile, s });
  await p.goto(origin);
  await ready(p);
  const press = (name) => p.keyboard.press(name);
  const down = (button) => p.mouse.down({ button });
  const up = (button) => p.mouse.up({ button });
  const menu = (page) => p.locator('#window[data-page="' + page + '"]:visible').waitFor();
  const unpause = async () => {
    await act(p, "close");
    await p.locator("#veil").waitFor({ state: "hidden" });
    check();
  };
  const pick = async (i) => {
    await menu("menu");
    await act(p, "controls");
    await menu("controls");
    await act(p, "adjust:right," + i);
    await unpause();
  };
  await press("F1");
  await menu("fieldbook");
  await press("7");
  assert.match(await p.locator(".leaf-letter p").innerText(), /按 N5 上鹿/);
  await press("Escape");
  await p.evaluate(() => {
    const render = FrostRoamUI.hud;
    FrostRoamUI.hud = function (g, ...args) {
      window.field = g;
      FrostRoamUI.hud = render;
      return render(g, ...args);
    };
    addEventListener("pointerdown", (e) => window.mouseId = e.pointerId, true);
  });
  await press("Shift+g");
  await ready(p);
  await p.waitForFunction(() => window.field?.range && !document.querySelector("#roamRide").disabled);
  for (const [button, label] of [["roamRide", "N5"], ["skill0", "2"], ["skill4", "Q"], ["brace", "1"], ["wind", "4"]])
    assert.equal(await p.locator("#" + button + " kbd").textContent(), label);
  const pos = await p.evaluate(() => {
    for (const [x, y] of [[445, 276], [524, 295], [409, 315]])
      if (document.elementFromPoint(x, y)?.id === "world") return [x, y];
  });
  assert(pos, "The HUD covered the middle of the world");
  const point = () => p.mouse.move(...pos);
  // Settle cooldowns on the real simulation clock without changing inventory,
  // combat resources or pointer state in the test.
  const read = (steps = 0) => p.evaluate((steps) => {
    const g = window.field;
    for (let i = 0; i < steps; i++) g.step(0.02);
    const b = g.art.brace;
    return {
      source: b.trigger,
      raised: b.raised,
      wind: g.art.held,
      valor: g.art.valor,
      capture: !!window.mouseId && document.querySelector("#world").hasPointerCapture(window.mouseId),
      moving: !!(g.move.x || g.move.z),
      cast: g.art.casting.pending.some((r) => r.held && r.id === 2),
      used: g.h.cd[2] > 0,
    };
  }, steps);
  const rested = async () => {
    const r = await read(85);
    assert(!r.source && !r.raised && !r.wind && !r.capture && !r.moving, JSON.stringify(r));
    check();
  };
  await press("Control+1");
  await press("Control+4");
  assert.equal((await read()).source, null);
  assert.equal((await read()).wind, false);
  await p.keyboard.down("1");
  assert.match((await read()).source, /^key/);
  await p.keyboard.down("Control");
  await p.keyboard.up("1");
  await p.keyboard.up("Control");
  await rested();
  await point();
  await down("right");
  assert((await read(37)).raised);
  await down("left");
  await up("right");
  assert.equal((await read()).source, null, "right released while left is still held");
  await up("left");
  await rested();
  const drag = async () => {
    await point();
    await p.keyboard.down("Control");
    await down("left");
    await p.keyboard.up("Control");
    assert((await read()).moving);
    await down("right");
  };
  await drag();
  assert.match((await read()).source, /^right/);
  await up("left");
  assert((await read()).capture);
  await p.mouse.move(50, 30);
  assert.match((await read()).source, /^right/);
  // Some Chromium builds revoke capture on leaving the viewport. Keep
  // holding only if the browser can still deliver the eventual button-up.
  await p.mouse.move(-8, 297);
  await point();
  const returned = await read();
  if (returned.capture) assert.match(returned.source, /^right/);
  else assert.equal(returned.source, null);
  await up("right");
  await rested();
  await drag();
  await press("Escape");
  await menu("menu");
  await up("right");
  await up("left");
  assert.equal((await read()).source, null);
  await pick(5);
  await rested();
  const before = (await read()).valor;
  await point();
  await down("right");
  assert((await read()).wind);
  await p.mouse.move(pos[0] + 1, pos[1]);
  await p.evaluate(() => document.querySelector("#world").releasePointerCapture(window.mouseId));
  await p.mouse.move(pos[0] + 9, pos[1]);
  const lost = await read();
  assert(!lost.wind && !lost.capture && lost.valor === before, JSON.stringify(lost));
  await up("right");
  await rested();
  await point();
  await down("right");
  await down("left");
  assert((await read()).wind);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await menu("menu");
  await up("left");
  await up("right");
  assert.equal((await read()).valor, before);
  await pick(2);
  await rested();
  await drag();
  assert((await read()).cast, "the default right spell must start during a left drag");
  await up("right");
  assert(!(await read()).cast, "the release edge belongs to the right spell");
  await up("left");
  assert((await read(16)).used);
  await rested();
  console.log("PASS real PC chords, held modifiers, charge cancellation and remapped Reach controls");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
