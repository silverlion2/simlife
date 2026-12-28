"use strict";
// The installed game and the source browser use the same O/W/E/R inputs.
// A fixed company clock isolates actual clicks from software renderer cost.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const { workshop, wins } = require("./tidewheel-run");
const { run } = require("./homecoming");
const C = require("../../js/frost/civic"), F = require("../../js/frost/model");
const fresh = process.argv.includes("--new");
const wide = process.argv.includes("--wide"), fine = process.argv.includes("--fine");
const width = wide ? 1600 : 960, height = wide ? 900 : 540;

async function inspect({ context, open, ready, key, saved, act, check, shot, file, origin }) {
  const g = fresh ? run() : workshop(), s = g.s;
  if (fresh) {
    delete s.civic.wheel;
    assert(C.found(g));
    wins(g, 0, 3);
    wins(g, 1, 3);
    g.setRoute(0);
  }
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const page = await open(context, "empty");
  await page.clock.setFixedTime(s.time);
  await page.evaluate(([key, account, quality]) => {
    localStorage.setItem(key, JSON.stringify(account));
    localStorage.setItem("frost.quality", quality);
  }, [key, s, fine ? "fine" : "fast"]);
  await page.goto(origin);
  await ready(page);
  const press = (key) => page.keyboard.press(key);
  const click = async (name) => {
    await act(page, name);
    check();
  };
  const verify = async () => {
    const actual = await saved(page);
    for (const field of ["buildings", "neighbors", "civic", "stock", "company", "equip", "laps", "route", "tide"])
      assert.deepEqual(actual[field], s[field], field);
    assert.deepEqual(F.load(JSON.stringify(actual), actual.time), actual);
    check();
  };
  const seen = async (caption) => {
    await page.waitForSelector("#strollAct");
    await page.waitForFunction((caption) => document.querySelector("#strollNear")?.textContent.includes(caption),
      caption, { timeout: 24000 });
    check();
  };
  const still = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const seeMill = async () => {
    const w = s.civic.wheel;
    await seen(C.wheel.plans[w.active].name);
    const ok = await page.locator("#strollNear").evaluate((element) =>
      [...element.querySelectorAll("strong,small,em")].every((n) => n.scrollWidth <= n.clientWidth + 1));
    assert(ok, "mill E prompt fits");
    await still();
  };
  const visit = async () => {
    await click("visitWheel");
    await page.waitForSelector("#veil", { state: "hidden" });
    await seeMill();
  };
  const openDesk = async () => {
    await press("e");
    await page.waitForSelector(".tw-guild");
    assert.equal(await page.getAttribute(".tw-orders .active", "data-act"), "portWheelPick:" + s.civic.wheel.active);
  };
  const gear = async (a, b) => {
    await click("portWheelSet:" + a + "," + b);
    assert(C.wheel.couple(g, a, b));
    await verify();
  };
  await press("o");
  await click("portTab:6");
  await page.waitForSelector(".tw-guild");
  if (fresh) {
    await shot(page, "blueprint");
    for (const i of [0, 1]) {
      await click("portWheelPick:" + i);
      await click("portWheelForge:" + i + ",0");
      assert(C.commissionWheel(g, i, 0));
    }
    await gear(0, 1);
    await click("portWheelAid:1");
    assert(C.wheel.arm(g, 1));
    await verify();
    await visit();
    await shot(page, "new-house");
    await openDesk();
    await page.clock.setFixedTime(s.time + 100000);
    wins(g, 0, 10);
    await page.waitForSelector('[data-act="portWheelOpen:0,1"]:enabled');
    await click("portWheelOpen:0,1");
    assert(C.openWheel(g, 0, 1));
    await verify();
    await shot(page, "receipts");
  } else {
    await shot(page, "gearbox");
    await visit();
    await shot(page, "quay");
    await press("h");
    await still();
    await shot(page, "loom");
    if (fine) {
      const filename = await file(page, () => press("f"), "mill.png");
      assert(fs.readFileSync(filename).readUInt32BE(16) >= 3000);
    }
    for (const label of ["day", "night", "dusk"]) {
      await press("l");
      await still();
      await shot(page, "loom-" + label);
    }
    await press("h");
    await openDesk();
    await click("portWheelOpen:2,1");
    assert(C.openWheel(g, 2, 1));
    await gear(0, 2);
    await press("Escape");
    await seeMill();
    await shot(page, "grist");
    for (const id of [1, 3]) {
      await openDesk();
      await click("portWheelPick:" + id);
      await gear(id, -1);
      await press("Escape");
      await seeMill();
      await shot(page, id === 1 ? "kiln" : "capstan");
    }
  }
  if (fresh) await press("Escape");
  await seeMill();
  await press("r");
  await page.waitForFunction(() => document.querySelector("#streetTitle")?.textContent !== "西港水轮坊");
  await press("Escape");
  await page.waitForSelector("#strollHud", { state: "hidden" });
  await verify();
  console.log("PASS keyboard/mouse, production, street adjustments and old campaign integrity");
}
desktop("tidewheel-" + width + (fresh ? "-new" : "") + (fine ? "-fine" : ""), inspect, { width, height, timeout: 150000 })
  .catch((e) => { console.error(e); process.exitCode = 1; });
