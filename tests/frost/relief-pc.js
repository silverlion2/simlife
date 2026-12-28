"use strict";
// Run the shipped PC controls. The manifest and watch are paid for in
// the campaign fixture. Only the local key preference varies by profile.
const assert = require("node:assert/strict");
const { town, beginner } = require("./winter-run");
const PC = require("../../js/frost/desktop");
const F = require("../../js/frost/model");
const small = process.argv.includes("--small"), mouse = process.argv.includes("--mouse");
const rebind = process.argv.includes("--rebind"), early = process.argv.includes("--beginner");
const portrait = process.argv.includes("--portrait");
const width = small ? 960 : 1440, height = small ? 540 : 900;

async function play({ context, origin, key, check, act, ready, saved, shot }) {
  const s = (early ? beginner() : town()).s;
  const pc = PC.fresh();
  if (rebind) assert(PC.assign(pc, 9, "Digit8"));
  const hot = PC.hot(pc, 9);
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await context.newPage();
  const press = (k) => p.keyboard.press(k);
  const click = (cmd) => act(p, cmd);
  const tag = (rebind ? "custom" : mouse ? "mouse" : "keys") + (early ? "-young" : "");
  async function inspectCart() {
    await press("F3");
    const heading = p.locator("#stillTitle"), solo = p.locator("#stillSolo");
    await heading.waitFor();
    assert.match(await heading.innerText(), /烬誓骑士/);
    await press("Tab");
    assert.match(await heading.innerText(), /中闸 · 粮车/);
    assert.match(await p.locator("#stillSite").innerText(), /铁门之冬/);
    await shot(p, tag + "-cart");
    const before = await order.getAttribute("data-wagon");
    await press("v");
    assert.equal(await solo.getAttribute("aria-pressed"), "true");
    await press("l");
    await shot(p, tag + "-solo");
    await press("h");
    assert(await p.locator("#stillHud").isHidden());
    await shot(p, tag + "-photo");
    await press("h");
    await press("v");
    assert.equal(await solo.getAttribute("aria-pressed"), "false");
    await shot(p, tag + "-restored");
    await press("v");
    await press("Tab");
    assert.match(await heading.innerText(), /潮蟹/);
    assert.equal(await solo.getAttribute("aria-pressed"), "true");
    await shot(p, tag + "-shell");
    assert.equal(await order.getAttribute("data-wagon"), before);
    await press("F3");
    await order.waitFor();
    assert(await heading.isHidden());
    assert.equal(await order.getAttribute("data-cargo"), "0");
    await layout();
    await shot(p, tag + "-back");
  }
  async function layout() {
    const result = await p.evaluate(() => {
      const button = document.querySelector("#lightOrder"), box = button.getBoundingClientRect();
      const list = document.querySelectorAll("#return, #wallWatch, #compass, #combatCameras, #skills, #nav, #expedition, #focusFoe");
      const overlap = [...list].filter(el => {
        if (!el.clientWidth) return false;
        const r = el.getBoundingClientRect();
        return box.x < r.right && box.right > r.x && box.y < r.bottom && box.bottom > r.y;
      }).map(el => el.id);
      const map = document.querySelector("#map");
      const pixels = map.getContext("2d").getImageData(0, 0, map.width, map.height).data;
      const colors = new Set(new Uint32Array(pixels.buffer));
      return {
        overlap, map: colors.size > 5, smith: document.querySelector("#smith").getBoundingClientRect().width,
        clipped: box.right > window.innerWidth || box.y < 0 || box.bottom > window.innerHeight ||
          button.scrollWidth > button.clientWidth + 2 || button.scrollHeight > button.clientHeight + 2,
      };
    });
    assert.deepEqual(result, { overlap: [], map: true, smith: 0, clipped: false });
    check();
  }
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s, pc }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.pc.v1", JSON.stringify(pc));
    localStorage.setItem("frost.quality", "fast");
  }, { key, s, pc });
  await p.goto(origin);
  await ready(p);
  await press("F4");
  await shot(p, tag + "-table");
  await click("winter:1");
  await click("winterLead:0");
  await click("winterLead:1");
  await p.waitForSelector('[data-act="winterGo:1"]:enabled');
  assert((await p.locator(".winter-tip").innerText()).includes(hot));
  await shot(p, tag + "-route");
  await click("winterGo:1");
  await p.waitForSelector('#lightOrder[data-cargo="0"][data-relief]');
  await p.waitForSelector("#transition", { state: "hidden" });
  const order = p.locator("#lightOrder");
  assert((await order.getAttribute("title")).includes(hot));
  assert.match(await order.innerText(), /中闸.*粮车/);
  await layout();
  await shot(p, tag + "-incoming");
  if (portrait) await inspectCart();
  // Do not touch the cart while distant. Closing with the keyboard
  // enables the order, including a remapped interaction key.
  await p.keyboard.down("w");
  await p.waitForSelector('#lightOrder[data-cargo="0"][aria-disabled="false"]', { timeout: 20000 });
  await p.keyboard.up("w");
  if (rebind) {
    await press("z");
    assert.equal(await order.getAttribute("aria-disabled"), "false");
  }
  if (mouse) await order.click({ timeout: 10000 });
  else await press(hot.toLowerCase());
  await p.waitForFunction(() => document.querySelector("#lightOrder span").textContent.includes("冲刺中"),
    undefined, { timeout: 9000 });
  await layout();
  await shot(p, tag + "-rush");
  await p.mouse.move(0.5 * width, 0.41 * height);
  await press("F7");
  await p.keyboard.down("j");
  const result = p.locator(".relief-report");
  for (let i = 0; i < 510 && !(await result.count()); i++) {
    await press(["r", "q", "e", "x"][i % 4]);
    await p.waitForTimeout(227);
    check();
  }
  await p.keyboard.up("j");
  await result.waitFor({ timeout: 30000 });
  const end = await saved(p);
  assert.equal(end.bastion.wins[0], s.bastion.wins[0] + 1);
  await result.locator("summary").click();
  const rows = result.locator("tbody tr");
  assert.equal(await rows.count(), 3);
  const receipt = await result.innerText();
  const n = (receipt.match(/送达/g) || []).length;
  assert.match(receipt, /冲刺 1 次/);
  assert(n >= 2);
  assert.equal(end.civic.winter.wins[0], s.civic.winter.wins[0] + 1);
  assert.equal(end.civic.winter.full[0], s.civic.winter.full[0] + Number(n === 3));
  assert.equal(end.civic.seals - s.civic.seals, 2 + Number(n === 3));
  await result.scrollIntoViewIfNeeded();
  assert(await result.evaluate(el => el.scrollWidth <= el.clientWidth + 2));
  await shot(p, tag + "-report");
  // Returning to the ordinary F4 panel must not silently request a
  // fourth load or leave its order bound to the next battle.
  await click("wallReport");
  await p.waitForSelector('[data-act="wallGo"]:enabled');
  await click("wallGo");
  await p.waitForSelector("#wallWatch .wall-hp");
  await p.waitForSelector("#transition", { state: "hidden" });
  assert(await order.isHidden());
  for (const k of ["data-relief", "data-cargo", "data-wagon", "aria-disabled"])
    assert.equal(await order.getAttribute(k), null);
  assert.equal(await order.locator("[data-cart-icon]").count(), 0);
  const ordinary = await saved(p);
  assert.deepEqual(ordinary.civic.winter, end.civic.winter);
  await shot(p, tag + "-ordinary");
  console.log("PC relief", width, height, tag, "saved", n, "before normal siege");
}
if (require.main === module)
  require("./pc-fixture")("relief-pc-" + width, play, { width, height, timeout: 130000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { play };
