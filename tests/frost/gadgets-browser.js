"use strict";
// Desktop integration against the packaged, self-contained HTML. Three
// complete deliveries earn the plans. No rank, trophy, win or material
// is granted by the fixture.
const assert = require("node:assert/strict");
const path = require("node:path");
const F = require("../../js/frost/model");
const G = require("../../js/frost/gadgets");
const C = require("../../js/frost/caravan");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const S = require("./postman"),
  P = require("./homecoming");
const play = require("./hallmark-browser");
function earned() {
  const g = P.voyage(3, undefined, undefined, false, true),
    s = g.s;
  for (const id of [0, 1, 2]) {
    assert(C.enter(g, id));
    S.play(g, [0, 0], { early: true, repair: true, guard: true, verify: true });
    assert.equal(g.result, "victory");
    assert.equal(g.caravan.paid.device, G.types[id].name);
    g.home();
    P.improve(g);
  }
  const main = s.equip[0],
    options = [];
  const shapes = new Set([A.profile(main).skin]);
  for (const item of s.bag) {
    if (item.slot !== 0 || shapes.has(A.profile(item).skin)) continue;
    shapes.add(A.profile(item).skin);
    options.push(item);
  }
  assert(options.length >= 2);
  assert(K.save(g, 0, "守驿"));
  assert(g.equip(s.bag.indexOf(options[0])));
  assert(K.save(g, 1, "破阵"));
  assert(g.equip(s.bag.indexOf(options[1])));
  assert(K.save(g, 2, "斥候"));
  assert(g.equip(s.bag.indexOf(main)));
  assert.deepEqual(s.gadgets.level, [1, 1, 1]);
  assert.equal(G.equipped(s), null);
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
const assertFit = async (page) => {
  const issues = await page.locator("#content").evaluate((root) => {
    const off = [...root.querySelectorAll(".gearworks button")].filter((e) => {
      if (e.disabled || !e.clientWidth) return false;
      const r = e.getBoundingClientRect();
      return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    return {
      x: root.scrollWidth - root.clientWidth,
      y: root.scrollHeight - root.clientHeight,
      off: off.map((e) => e.dataset.act),
      clipped: [...root.querySelectorAll(".gw-pair,.gw-style,.gw-line,.gw-label,.gearworks button")]
        .filter(
          (e) => e.clientWidth && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2),
        )
        .map((e) => e.dataset.act || e.className),
    };
  });
  assert.deepEqual(issues, { x: 0, y: 0, off: [], clipped: [] });
};
const image = async (page) =>
  Buffer.from(await page.locator("#gearBench").evaluate((c) => c.toDataURL().split(",")[1]), "base64");
async function locked({ page, act, save, loc, shot }) {
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$F10", "postDevice:0");
  await assertFit(page);
  assert.equal(await loc("gearworksCarry:0").count(), 0);
  assert.equal(await loc("gearworksUpgrade").count(), 0);
  await act("gearworksPick:2", "gearworksBody");
  await shot("locked-fitting");
  await act("gearworksRoad");
  assert(await loc("postDevice:2").isVisible());
  await act("$Escape");
  assert.deepEqual((await save()).gadgets, G.initial());
  assert(await page.locator("#gearDevice").isHidden());
  console.log("Verified unearned drawings, fittings and return route");
}
async function field(ctx, id, key) {
  const { page, act, loc, ready, dir, nextFrame, save } = ctx;
  const packed = (await save()).gadgets;
  await act("$t", "enter:0");
  await page.waitForSelector("#return");
  await ready();
  const button = loc("gearworksUse");
  assert(await button.isVisible());
  assert.equal(await button.locator("kbd").textContent(), key);
  assert.equal(await page.locator("#fieldArms button").count(), 3);
  const hits = await button.evaluate((el) => {
    const q = el.getBoundingClientRect();
    return ["#fieldArms", "#skills", "#martial", "#signal", "#pact", "#nav"].filter((selector) => {
      const b = document.querySelector(selector).getBoundingClientRect();
      return b.width && q.left < b.right && q.right > b.left && q.top < b.bottom && q.bottom > b.top;
    });
  });
  assert.deepEqual(hits, []);
  if (key !== "4") {
    await page.keyboard.press("4");
    assert(await button.isEnabled());
  }
  if (id === 1) await button.click();
  else await page.keyboard.press(key);
  await page.waitForFunction(() =>
    document.querySelector("#gearDevice.gw-live:not(.gw-aim),#gearDevice:disabled:not(.gw-aim)"),
  );
  if (id === 0)
    await page.waitForFunction(() =>
      /待发|伏击|触发|收索/.test(document.getElementById("gearDevice").textContent),
    );
  if (id === 1)
    await page.waitForFunction(() => document.getElementById("gearDevice").textContent.includes("护阵"));
  await page.mouse.move(4, 4);
  await nextFrame();
  await page.screenshot({ path: path.join(dir, "deployment-" + id + ".png") });
  if (id === 0) {
    await page.keyboard.press("2");
    await page.waitForSelector('#fieldArms button[data-arms="1"][aria-pressed="true"]');
    assert.notEqual(await button.locator("small").textContent(), "可用");
    await page.keyboard.press("1");
  }
  await act("$t", "home");
  await ready();
  assert(await button.isHidden());
  assert.deepEqual((await save()).gadgets, packed);
  console.log("Verified field use", G.types[id].name);
}
async function inspect(ctx) {
  const { s, page, save, loc, ready, nextFrame, act, shot } = ctx;
  const picked = (id) => loc("gearworksPick:" + id);
  const names = ["snare", "aegis", "shuttle"];
  for (const id of [0, 1, 2]) {
    await page.setViewportSize(
      [
        { width: 960, height: 600 },
        { width: 1280, height: 720 },
        { width: 1600, height: 900 },
      ][id],
    );
    await act("$F10", "postRegion:" + id, "postDevice:" + id);
    assert.equal(await picked(id).getAttribute("aria-pressed"), "true");
    await assertFit(page);
    const basic = await image(page);
    assert(await loc("gearworksTune:1").isDisabled());
    await shot(names[id] + "-bench");
    if (id === 0) {
      await picked(0).focus();
      await act("$ArrowRight");
      assert.equal(await picked(1).getAttribute("aria-pressed"), "true");
      assert(!basic.equals(await image(page)));
      await act("$ArrowLeft");
      await act("examine");
      await page.keyboard.press("ArrowRight");
      await nextFrame();
      assert(!basic.equals(await image(page)));
      await act("$Escape");
      await act("gearworksDemo");
      await page.waitForFunction(() => document.getElementById("gearBench").style.opacity !== "0");
    }
    await act("gearworksUpgrade");
    await assertFit(page);
    await act("$Escape");
    assert.equal((await save()).gadgets.level[id], 1);
    await act("gearworksUpgrade", "gearworksConfirm:1", "gearworksTune:1");
    const current = await save();
    assert.equal(current.gadgets.level[id], 2);
    assert.equal(current.gadgets.style[id], 1);
    assert.equal(current.gadgets.active, id - 1);
    assert(!basic.equals(await image(page)));
    await act("gearworksUpgrade", "gearworksConfirm:2", "gearworksCarry:" + id);
    const mastered = await save();
    assert.equal(mastered.gadgets.level[id], 3);
    assert.equal(mastered.gadgets.active, id);
    assert.deepEqual(mastered.kits, s.kits);
    await assertFit(page);
    await shot(names[id] + "-tuned");
    await act("gearworksBody");
    await shot(names[id] + "-worn");
    await act("gearworksBack");
    assert(await loc("postDevice:" + id).isVisible());
    await act("$Escape");
    await ready();
    if (id === 2) await act("$Escape", "controls", "rebind:18", "$7", "$Escape", "$Escape");
    if (!process.argv.includes("--menu-only")) await field(ctx, id, id === 2 ? "7" : "4");
  }
  const before = (await save()).gadgets;
  await page.reload();
  await ready();
  assert.deepEqual((await save()).gadgets, before);
  await act("$F10", "postRegion:2", "postDevice:2", "gearworksCarry:-1");
  assert.equal((await save()).gadgets.active, -1);
  assert.deepEqual((await save()).gadgets.level, [3, 3, 3]);
  console.log("Verified all three blueprints, visible kit, upgrades, desktop remapping and persistence");
}
async function controls(ctx) {
  const { page, act, dir, ready, nextFrame, save } = ctx;
  const enter = async () => {
    await act("$t", "enter:0");
    await page.waitForSelector("#return");
    await ready();
    await page.waitForSelector("#gearDevice:enabled");
  };
  const press = async (key = "4", x = 581, y = 319) => {
    await page.mouse.move(x, y);
    await page.keyboard.down(key);
    await page.waitForSelector("#gearDevice.gw-aim");
    await nextFrame();
  };
  const cleared = async (key = "4") => {
    await page.keyboard.up(key);
    await nextFrame();
    await page.waitForSelector("#gearDevice:enabled:not(.gw-live)");
    assert.equal(await page.locator("#gearDevice small").textContent(), "可用");
  };
  const snap = async (name) => page.screenshot({ path: path.join(dir, "aim-" + name + ".png") });
  await page.setViewportSize({ width: 1280, height: 720 });
  await enter();
  await press();
  await snap("snare");
  await page.mouse.click(609, 337, { button: "right" });
  await cleared();
  for (const menu of ["i", "Escape", "F3", "t", "blur"]) {
    await press();
    if (menu === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else await page.keyboard.press(menu);
    await page.waitForSelector(menu === "F3" ? "#stillHud" : "#veil");
    if (menu === "F3" || menu === "t") await page.keyboard.up("4");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#veil", { state: "hidden" });
    await cleared();
    console.log("Cancelled without activating", menu);
  }
  for (const slot of [1, 0]) {
    await page.waitForSelector('#fieldArms button[data-arms="' + slot + '"] b[hidden]', {
      state: "attached",
    });
    await press();
    if (slot === 1) await page.keyboard.press("2");
    else await page.locator('#fieldArms button[data-arms="0"]').click();
    await page.waitForSelector('#fieldArms button[data-arms="' + slot + '"][aria-pressed="true"]');
    await cleared();
  }
  await press();
  await act("$t", "home");
  await page.keyboard.up("4");
  await ready();
  assert(await page.locator("#gearDevice").isHidden());
  await act("$F10", "postRegion:2", "postDevice:2", "gearworksCarry:2", "gearworksBack", "$Escape");
  assert.equal((await save()).gadgets.active, 2);
  await act("$Escape", "controls", "rebind:18", "$Shift", "$Escape", "$Escape");
  await enter();
  await press("ShiftRight", 868, 280);
  await page.keyboard.press("ShiftLeft");
  assert(await page.locator("#gearDevice.gw-aim").isVisible());
  await snap("shuttle");
  await page.keyboard.up("ShiftRight");
  await page.waitForSelector("#gearDevice:not(.gw-aim)");
  assert.notEqual(await page.locator("#gearDevice small").textContent(), "可用");
  await act("$t", "home");
  await ready();
  console.log("Verified mouse cancel, physical release after remapping, menus, photo mode, swap and leave");
}
function checkpoint() {
  const s = earned(),
    g = new F.World(s);
  assert(G.carry(g, 1));
  assert(C.enter(g, 0));
  S.play(g, [0, 0], { guard: true, until: (h) => h.caravan.mode === "fork" });
  assert.equal(g.s.road.journey.stage, 1);
  g.home();
  return F.load(JSON.stringify(s), s.time);
}
async function road({ page, act, ready, nextFrame, dir }) {
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$F10", "postRegion:0", "postResume");
  await page.waitForSelector("#postFork");
  await ready();
  const clear = async (name) => {
    const report = await page.evaluate((name) => {
      const box = (q) => document.querySelector(q).getBoundingClientRect();
      const a = box("#gearDevice"),
        b = box("#actions"),
        r = box(name);
      const collision = [
        "#postRail",
        "#postFork",
        "#postLine",
        "#skills",
        "#fieldArms",
        "#martial",
        "#signal",
        "#nav",
        "#pact",
      ].filter((q) => {
        const b = box(q);
        return b.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      });
      return {
        width: innerWidth,
        collision,
        space: +(b.top - r.bottom).toFixed(2),
        gap: +(a.top - r.bottom).toFixed(2),
      };
    }, name);
    console.log(name, report);
    assert.deepEqual(report.collision, []);
    assert(report.space >= 10);
  };
  for (const [width, height] of [
    [960, 600],
    [1280, 720],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await clear("#postFork");
  }
  await page.setViewportSize({ width: 960, height: 600 });
  await nextFrame();
  await page.screenshot({ path: path.join(dir, "post-fork.png") });
  assert(await page.locator("#gearDevice").isDisabled());
  await act("postBranch:0");
  await page.waitForSelector("#postLine");
  await clear("#postLine");
  await page.screenshot({ path: path.join(dir, "post-line.png") });
  await page.waitForSelector("#gearDevice:enabled");
  await page.keyboard.down("4");
  await page.waitForSelector("#gearDevice.gw-live");
  assert(!(await page.locator("#gearDevice.gw-aim").count()));
  await page.keyboard.up("4");
  await page.screenshot({ path: path.join(dir, "post-defense.png") });
  console.log("Verified branch cards, spoken lines, a worn mechanism and an instant defensive field");
}
async function recap({ page, act, save, loc, ready, shot }) {
  await page.setViewportSize({ width: 960, height: 600 });
  const before = await save();
  await act("$t", "enter:0");
  await page.waitForSelector("#return");
  await ready();
  await page.keyboard.press("4");
  await page.waitForSelector("#gearDevice.gw-live");
  await page.keyboard.down("j");
  try {
    for (let i = 0; i < 125; i++) {
      if (await loc("retry").isVisible()) break;
      for (const key of ["4", "e", "q", "r", "f"]) await page.keyboard.press(key);
      await page.waitForTimeout(310);
    }
  } finally {
    await page.keyboard.up("j");
  }
  await loc("retry").waitFor();
  assert.equal((await save()).wins[0], before.wins[0] + 1);
  const report = await page.locator(".aftermath .gw-report").textContent();
  assert.match(report, /月梭/);
  assert.match(report, /命中 /);
  assert.match(report, /伤害 /);
  for (const [width, height] of [
    [960, 600],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await shot("recap-" + width);
    const clips = await page.evaluate(() => {
      const drawer = document.querySelector(".outcome .combat-spread");
      const off = [...document.querySelectorAll(".outcome > .pair button")].filter((b) => {
        const a = b.getBoundingClientRect();
        return !b.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2));
      });
      return [off.length, drawer.scrollWidth - drawer.clientWidth];
    });
    assert.deepEqual(clips, [0, 0]);
  }
  console.log("Verified earned damage and victory actions", report.trim());
}
async function main() {
  if (process.argv.includes("--profile-only")) {
    const s = earned();
    console.log("Verified earned instrument profile", s.gadgets.level, s.wins, s.road.wins);
    return;
  }
  if (process.argv.includes("--controls-only")) {
    const s = earned();
    assert(G.carry(new F.World(s), 0));
    await play(s, controls, "gadgets");
    return;
  }
  if (process.argv.includes("--road-only")) {
    await play(checkpoint(), road, "gadgets");
    return;
  }
  if (process.argv.includes("--recap-only")) {
    const s = earned();
    assert(G.carry(new F.World(s), 2));
    await play(s, recap, "gadgets");
    return;
  }
  if (process.argv.includes("--fresh")) {
    const s = F.initial(0);
    s.sound = false;
    await play(s, locked, "gadgets");
  }
  if (!process.argv.includes("--fresh-only")) await play(earned(), inspect, "gadgets");
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = earned;
