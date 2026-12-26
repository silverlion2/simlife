"use strict";
// Exercise a street visit with real mouse and keyboard events against the
// packed offline game. The town, camera and hero must still work afterwards.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
async function street({ page, dir, ready, press, save, errors }) {
  const before = await save(),
    get = (id) => page.textContent(id);
  const tick = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(1)))),
    );
  const check = async (name) => {
    await tick();
    await page.screenshot({ path: path.join(dir, "street-" + name + ".png") });
    assert.deepEqual(errors, []);
    console.log("Captured", name);
  };
  const reach = async (word) => {
    console.log("Approaching", word);
    await page.waitForFunction((word) => {
      const el = document.getElementById("strollAct");
      return !el.hidden && el.textContent.includes(word);
    }, word);
  };
  await press("b");
  await ready();
  await press("w");
  await page.waitForSelector("#strollHud");
  await reach("洛岑");
  await page.waitForFunction(() =>
    /^url\("data:image\/(?:png|webp);base64,/.test(
      getComputedStyle(document.querySelector("#strollAct .neighbor-art")).backgroundImage,
    ),
  );
  assert.match(await get("#streetTitle"), /灯市/);
  await check("guard");
  await press("e");
  await page.waitForSelector(".ward-task");
  assert.match(await get(".ward-person"), /洛岑/);
  await press("Escape");
  await press("g");
  await reach("阿芙");
  await check("oven");
  await reach("阿芙");
  await page.click("#strollAct");
  await page.waitForSelector(".ward-person", { timeout: 15000 });
  assert.match(await get(".ward-person"), /阿芙/);
  assert(await page.evaluate(() => document.getElementById("strollHud").inert));
  await press("Escape");
  await page.click('[data-act="street:landmark"]');
  await reach("远征旗舰");
  await check("docks");
  const shot = page.waitForEvent("download");
  await press("f");
  const photo = await shot;
  assert.match(photo.suggestedFilename(), /东港船台.*暮色.*png/);
  const file = path.join(dir, "street-water.png");
  await photo.saveAs(file);
  const data = fs.readFileSync(file);
  assert(data.readUInt32BE(16) >= 3700);
  assert(data.readUInt32BE(20) >= 2020);
  assert(data.length > 1e6);
  await press("l");
  await press("l");
  await press("r");
  await reach("北港灯塔");
  assert.match(await get("#streetLight"), /月夜/);
  await check("north");
  await press("h");
  await page.waitForSelector("#strollHud", { state: "hidden" });
  await press("h");
  await page.waitForSelector("#strollHud");
  // Compare only the pier being visited and the visitor arrow. Citizens are
  // expected to keep walking in the central neighborhood during the test.
  const map = (north = false) =>
    page.evaluate((north) => {
      const ctx = document.querySelector("#harborRose").getContext("2d");
      const crop = north ? ctx.getImageData(113, 30, 84, 68) : ctx.getImageData(209, 110, 83, 106);
      return Array.from(crop.data).join(",");
    }, north);
  const baseline = await map(true);
  await page.mouse.move(649, 356);
  await page.mouse.down();
  await page.mouse.move(757, 301, { steps: 2 });
  await page.mouse.up();
  await tick();
  assert((await map(true)) !== baseline, "a drag turns the bearing");
  await page.mouse.wheel(0, -480);
  await page.waitForFunction(() => document.querySelector("#streetDay").textContent.includes("58°"));
  await press("0");
  await press("r");
  await reach("远征旗舰");
  const original = await map();
  await page.keyboard.down("Shift");
  await page.keyboard.down("s");
  await tick();
  await page.keyboard.up("s");
  await page.keyboard.up("Shift");
  await tick();
  assert((await map()) !== original, "walking changes our position");
  // Blur clears a held direction. The compass must settle on release.
  await page.keyboard.down("ArrowLeft");
  await tick();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.keyboard.up("ArrowLeft");
  await tick();
  const a = await map();
  await tick();
  assert((await map()) === a, "yaw and position stop on blur");
  await press("Escape");
  await ready();
  await page.waitForSelector("#streetWalk");
  await press("v");
  await ready();
  assert.match(await get("#sky"), /暮色/);
  await press("Escape");
  await ready();
  await press("Escape");
  await ready();
  assert(await page.isVisible("#hud"));
  assert(!(await page.isVisible("#buildHud")));
  const after = await save();
  assert.equal(after.kills, before.kills);
  assert.deepEqual(after.equip, before.equip);
  assert.deepEqual(after.civic.packed, before.civic.packed);
  assert.deepEqual(after.neighbors.post, before.neighbors.post);
  assert(after.laps > before.laps);
  assert.deepEqual(errors, []);
  console.log("PASS street, neighbors, ship, lighthouse, full-size PNG, camera and input restoration");
}
module.exports = { street };
