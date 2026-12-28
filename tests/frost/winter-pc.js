"use strict";
// Exercise the same stock, route and controls as a player. Saves are
// acquired by playing forward, no extra materials or level overrides.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const R = require("./winter-run");
const { harbor } = require("./abbey-run");
const flag = (name) => process.argv.includes("--" + name);
const photos = flag("photos"),
  width = photos ? 1536 : 960,
  height = photos ? 960 : 540;
async function visit(env, state) {
  const { context, open, key, origin, ready, shot, act, saved } = env;
  const p = await open(context, "empty");
  await p.evaluate(
    ([k, s, quality]) => {
      s.time = Date.now();
      localStorage.setItem(k, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    [key, state, photos ? "fine" : "fast"]
  );
  await p.goto(origin);
  await ready(p);
  const wait = (what) => p.waitForSelector('#window[data-page="' + what + '"]:visible');
  const tap = (k) => p.keyboard.press(k);
  const hit = (action) => act(p, action);
  const photo = (name) => shot(p, name);
  const button = (action) => p.locator('[data-act="' + action + '"]:visible').first();
  const get = () => saved(p);
  const closed = async () => {
    await p.close();
    env.check();
  };
  const chapter = async (i) => {
    await wait("winter");
    await p.waitForSelector('[data-act="winterPage:' + i + '"][aria-pressed="true"]');
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          const sheet = document.querySelector(".winter-cover");
          if (!sheet) return resolve();
          const m = getComputedStyle(sheet, "::before").backgroundImage.match(/url\("(.*?)"\)/);
          if (!m) return resolve();
          const image = new Image();
          image.src = m[1];
          image.decode().then(resolve);
        })
    );
    env.check();
  };
  const model = async (name) => {
    await hit("winterStudy");
    await p.waitForFunction(() => {
      const c = document.querySelector("#winterModel");
      if (!c) return false;
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let count = 0;
      for (let j = 3; j < d.length; j += 116) if (d[j] > 147 && ++count > 420) return true;
      return false;
    });
    await photo(name);
    await hit("examine");
    await p.waitForSelector("#window.inspecting");
    await p.mouse.move(width * 0.48, height * 0.53);
    await p.mouse.down();
    await p.mouse.move(width * 0.53, height * 0.57, { steps: 3 });
    await p.mouse.up();
    await p.mouse.wheel(0, -112);
    await photo(name + "-study");
    await tap("Escape");
    await p.waitForSelector("#window:not(.inspecting)");
    await hit("winterStudy");
    env.check();
  };
  return { p, wait, tap, hit, photo, button, get, closed, chapter, model };
}
async function ledger(env) {
  const { p, wait, tap, hit, photo, button, get, closed, chapter, model } = await visit(
    env,
    R.records()[1]
  );
  await tap("o");
  await wait("civic");
  await hit("winter");
  await chapter(0);
  await photo("grain");
  assert(await button("winterMeal:1").isVisible());
  await hit("winterMeal:6");
  await hit("winterQuote:0");
  await photo("price");
  await hit("winterCancel");
  assert(!(await get()).civic.winter);
  await hit("winterMeal:1");
  await hit("winterQuote:0");
  await hit("winterDeliver:0");
  await chapter(1);
  const state = await get();
  assert.equal(state.civic.winter.meal, 1);
  await photo("walls");
  await hit("winterPage:0");
  await chapter(0);
  assert(!(await button("winterQuote:0").count()));
  await photo("manifest");
  await hit("winterPage:2");
  await chapter(2);
  assert(!(await button("winterGo:1").count()));
  await photo("future");
  if (!flag("fast")) {
    await hit("winterPage:0");
    await model("bread");
    await hit("winterPage:1");
    await model("timber");
  }
  const counts = await p.locator(".winter-body").count();
  assert.equal(counts, 1);
  await closed();
}
async function field(env) {
  const { p, wait, tap, hit, photo, closed, chapter, model, button } = await visit(env, R.beginner().s);
  await tap("F4");
  await wait("bastion");
  await photo("f4");
  await hit("winter:1");
  await chapter(2);
  await photo("dispatch");
  await hit("winterLead:2");
  await hit("winterRank:6");
  assert.equal(await button("winterGo:6").count(), 0);
  await photo("lock");
  await hit("winterRank:1");
  if (!flag("fast")) await model("torch");
  await hit("winterGo:1");
  await p.waitForSelector("#transition", { state: "hidden" });
  await p.waitForSelector("#lightOrder[data-relief]");
  await photo("escort");
  await closed();
}
async function first(env) {
  const { wait, tap, hit, photo, closed, chapter, button, get } = await visit(env, harbor(3));
  await tap("o");
  await wait("civic");
  await photo("welcome");
  await hit("winter");
  await chapter(0);
  assert(await button("winterQuote:0").isDisabled());
  await photo("start");
  await hit("winterOffice:7");
  await wait("civic");
  await hit("portFound");
  await hit("winter");
  await chapter(0);
  await hit("winterSwap");
  await wait("district");
  await photo("swap");
  assert((await get()).buildings.some((b) => b.site === 3 && b.type === 1));
  await closed();
}
async function history(env) {
  const saved = R.returned().s;
  const { p, wait, tap, hit, photo, closed, chapter, button, get } = await visit(env, saved);
  await tap("F9");
  await wait("battles");
  await hit("battleMode:4");
  await hit("battleCart:0");
  assert.match(await p.innerText(".jr-routes"), /车毁/);
  await photo("breakage");
  await hit("battleCart:2");
  assert.match(await p.innerText(".jr-relief section"), /闸/);
  await photo("collapse");
  await hit("battlePick:1");
  await hit("battleCart:2");
  assert.match(await p.innerText(".jr-relief"), /三车全护/);
  await photo("history");
  await hit("battleWinter");
  await chapter(2);
  assert.equal(await button("winterLead:2").getAttribute("aria-pressed"), "true");
  await photo("repeat");
  await hit("winterFlag:1");
  await hit("winterFlag:2");
  const data = await get();
  assert.equal(data.civic.winter.flag, 2);
  assert.deepEqual(data.fights, saved.fights);
  await photo("trophies");
  await closed();
}
desktop(
  "winter-pc-" + width,
  async (env) => {
    if (flag("history")) return history(env);
    if (!flag("field") && !flag("first")) await ledger(env);
    if (!flag("ledger") && !flag("first")) await field(env);
    if (!flag("ledger") && !flag("field")) await first(env);
    if (flag("full")) await history(env);
  },
  { width, height, timeout: 47000 }
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
