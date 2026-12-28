"use strict";
// One legitimate first clear, then the real workbench, loupe, storage and
// practice inputs. No starting stock, tuning or combat clocks are patched.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const desktop = require("./pc-fixture");
const P = require("./homecoming"), F = require("../../js/frost/model"), S = require("../../js/frost/mainspring");
const small = process.argv.includes("--small");
const photos = process.argv.includes("--photos");
function firstClear() {
  const g = P.run(3);
  assert(g.enter(0));
  assert.equal(P.duel(g), "victory");
  g.home();
  g.s.paused = true;
  g.s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g.s;
}

async function play({ context, origin, key, check, act, ready, saved, dir }) {
  const s = firstClear(), p = await context.newPage();
  const folder = process.env.FROST_CAPTURE_DIR || dir;
  fs.mkdirSync(folder, { recursive: true });
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await p.goto(origin);
  await ready(p);
  const press = (key) => p.keyboard.press(key);
  const click = async (...commands) => {
    for (const command of commands) {
      await act(p, command);
      check();
    }
  };
  const snap = async (label) => {
    await p.screenshot({ path: path.join(folder, label + ".png") });
    check();
    console.log("Checked", label);
  };
  const image = async (label) => {
    if (!photos) return;
    await click("examine");
    for (let i = 0; i < 3 && await p.locator(".case-light span").innerText() !== "月光"; i++) await press("l");
    assert.equal(await p.locator(".case-light span").innerText(), "月光");
    await click("detail:1");
    const output = p.waitForEvent("download");
    await press("f");
    const dest = path.join(folder, label + ".png");
    await (await output).saveAs(dest);
    assert(fs.statSync(dest).size > 100000);
    await click("detail:-1");
    await press("Escape");
    check();
    console.log("Photographed", label);
  };
  const stamp = () => p.locator("#mannequin").evaluate((canvas) => {
    const a = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let red = 0, blue = 0;
    for (let i = 0; i < a.length; i += 68) {
      red += a[i];
      blue += a[i + 2];
    }
    return [red, blue];
  });
  const fit = async () => {
    const bad = await p.locator("#content").evaluate((content) => {
      const rows = [...content.querySelectorAll(".bench-bar,.bench-tabs,.bench-tabs button,.weight-bench," +
        ".weight-table,.weight-choice,.weight-actions,.weight-bench button,.spring-bench .sole-floor")];
      return [content, ...rows].filter((row) => row.clientWidth && row.scrollWidth > row.clientWidth + 2)
        .map((row) => [row.className, row.dataset.act, row.clientWidth, row.scrollWidth]);
    });
    assert.deepEqual(bad, []);
  };
  const slot = () => saved(p).then((data) => data.equip[6].imprint?.spring || 0);
  const staged = () => p.locator(".spring-bench").getAttribute("data-preview").then(Number);
  await press("i");
  await click("tab:3");
  if (small) {
    for (let i = 0; i < 8; i++) {
      await click("recipe:" + i);
      await fit();
    }
  }
  await click("recipe:8");
  await snap("spring-original");
  await fit();
  assert.equal(await staged(), 0);
  const samples = [await stamp()];
  for (let i = 1; i < 4; i++) {
    const label = ["", "swallow", "moon", "ram"][i];
    await click("spring:" + i);
    assert.equal(await staged(), i);
    assert.equal(await slot(), 0);
    const unloaded = await stamp();
    await click("springHold");
    assert.equal(await p.locator('[data-act="springHold"]').getAttribute("aria-pressed"), "true");
    assert.match(await p.locator(".spring-bench .balance-readout").innerText(), /咬合/);
    await snap("spring-" + label);
    await fit();
    const picture = await stamp();
    assert.notDeepEqual(picture, unloaded, "held and relaxed poses must differ");
    assert(samples.every((before) => before[0] !== picture[0] && before[1] !== picture[1]));
    samples.push(picture);
    await image("cuff-" + label);
    await click("springHold");
    assert.equal(await p.locator('[data-act="springHold"]').getAttribute("aria-pressed"), "false");
  }
  await click("decline");
  assert.equal(await staged(), 0);
  assert.deepEqual((await saved(p)).equip, s.equip);
  assert.deepEqual((await saved(p)).stock, s.stock);
  await click("spring:2", "springTest:1");
  assert.match(await p.locator(".spring-bench .balance-readout").innerText(), /咬合/);
  assert.equal(await slot(), 0);
  await click("fitFocus", "springTest:2");
  assert.match(await p.locator(".spring-bench .balance-readout").innerText(), /错过/);
  await click("spring:3", "temper");
  assert.equal(await slot(), 3);
  const paid = s.stock.map((n, i) => n - S.cost[i]);
  assert.deepEqual((await saved(p)).stock, paid);
  await snap("spring-worn");
  await click("spring:1", "temper", "spring:3", "temper");
  assert.equal(await slot(), 3);
  assert.deepEqual((await saved(p)).stock, paid);
  await click("outfit:0");
  assert.equal(await p.locator(".spring-bench").count(), 0);
  await press("Escape");
  await p.reload();
  await ready(p);
  assert.equal(await slot(), 3);
  await press("k");
  assert.match(await p.locator(".maneuvers").innerText(), /破礁簧/);
  await snap("spring-book");
  await click("yard", "practiceStart");
  await ready(p);
  await p.waitForSelector("#drillScore");
  await p.keyboard.down("l");
  await p.waitForSelector("#fervor.spring-drawing");
  await Promise.all([
    p.waitForFunction(() => document.querySelector("#fervor b").textContent.includes("咬合")),
    photos && snap("spring-timing"),
  ]);
  await p.keyboard.up("l");
  await p.waitForFunction(() => Number(document.querySelector("#drillScore dd").textContent) > 0);
  await snap("spring-strike");
  await press("i");
  await click("tab:3", "recipe:8", "spring:2");
  assert(await p.locator('.spring-bench [data-act="temper"]').isDisabled());
  assert.equal(await staged(), 2);
  assert.equal(await slot(), 3);
  assert.deepEqual((await saved(p)).stock, paid);
  await snap("spring-field");
  console.log("PASS earned gauntlets, fitting, preview, free retune, reload, full draw and practice lock");
}
desktop("mainspring", play, { width: small ? 960 : 1440, height: small ? 600 : 900 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
