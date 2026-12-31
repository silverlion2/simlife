"use strict";
// Drive the commissioned route through both its atlas and town entrances.
// Use the real settlement clock for the long rides and eight-hour absence.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { world, F } = require("./hunt-fixture");
const wide = process.argv.includes("--wide");
function stockroom() {
  const O = require("../../js/frost/outlands"),
    T = require("../../js/frost/packtrain"),
    P = require("../../js/frost/pennants");
  const { D, R } = O;
  const s = require("./atelier-browser").profile();
  const g = new F.World(s);
  assert(g.roam());
  // Obtain every seal while the same city has its full navigation bar.
  for (let i = 0; i < 6; i++) {
    const nodes = [i === 4 ? 8 : 0, [1, 2, 3, 7, 0, 11][i]].map((id) => D.L.fit(R.sites[id]));
    assert(D.change(g, i, { nodes, dye: i % 4, tier: i % 3 }, null));
    assert(D.open(g, i, false));
    for (let n = 0; g.range.relay && n < 8000; n++) g.step(0.022);
    assert(D.has(s, i), "missing seal " + i);
  }
  assert(O.leave(g));
  s.paused = false;
  if (s.pennants.order !== 0) assert(P.choose(s, 0));
  for (let j = 0; j < 3; j++) g.advance(s.time + 8 * 3600 * 1000);
  assert.equal(s.pennants.cloth, P.capacity);
  for (const i of [0, 1, 2, 4, 5, 3]) {
    assert(T.order(g, i, false, s.lanes.lines[i]));
    const steps = T.remaining(s.packtrain, T.direction(s));
    assert.equal(g.advance(s.time + g.period * 1000 * steps + 0.02), steps);
  }
  assert.deepEqual(s.packtrain.boxes, [1, 1, 1, 1, 1, 1]);
  assert.equal(T.manifest(s).total, 5);
  s.time = Date.now();
  s.paused = true;
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
function observe() {
  const hud = FrostRoamUI.hud;
  FrostRoamUI.hud = function (g, ...args) {
    window.field = g;
    FrostRoamUI.hud = hud;
    return hud(g, ...args);
  };
  const step = Art.packMule.step;
  Art.packMule.step = function (view, group, dt) {
    step(view, group, dt);
    window.seenMule = group.visible && !!group.children.length;
    if (window.seenMule) window.lastMule = FrostPacktrain.pose(view.game);
  };
}
async function play({ context, origin, open, ready, shot, saved, key, check }) {
  const p = await open(context, "empty"),
    press = (k) => p.keyboard.press(k);
  p.on("pageerror", (e) => console.error(e.stack));
  const { s } = world();
  s.paused = true;
  s.time = Date.now();
  s.sound = false;
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.tutorial", "true");
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(observe);
  const panel = (id) => p.locator('#window[data-page="' + id + '"]:visible').waitFor();
  const control = (a) => p.locator('#content [data-act="' + a + '"]:visible').first();
  const click = (a) => control(a).click();
  const none = async () => {
    for (const k of ["#veil", "#transition"]) await p.locator(k).waitFor({ state: "hidden" });
    check();
  };
  const outside = async () => {
    await none();
    await p.locator("#roamGuide:visible").waitFor();
    await p.waitForFunction(() => window.field?.range?.time > 0);
  };
  const capture = async (name) => {
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    );
    await p.evaluate(() => {
      if (document.querySelector("#veil").hidden) return;
      const parent = document.getElementById("content");
      if (parent.scrollWidth > parent.clientWidth + 1 || parent.scrollHeight > parent.clientHeight + 1)
        throw Error(
          "Scrolling page " +
            parent.scrollWidth +
            " × " +
            parent.scrollHeight +
            " for " +
            parent.clientWidth +
            " × " +
            parent.clientHeight
        );
      for (const b of parent.querySelectorAll("button")) {
        const box = b.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (
          box.top < 0 ||
          box.left < 0 ||
          box.right > innerWidth + 0.5 ||
          box.bottom > innerHeight + 0.5 ||
          b.scrollWidth > b.clientWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1
        )
          throw Error("Clipped " + b.dataset.act + " " + b.textContent);
      }
    });
    await shot(p, name);
  };
  const pack = async () => (await saved(p)).packtrain;
  const road = async () => {
    await press("m");
    await panel("roam");
    await press("l");
    await control("ptOpen").waitFor();
  };
  const relay = async () => {
    await click("rwLaneGo");
    await outside();
    return p.evaluate(() => {
      const g = window.field;
      for (let i = 0; i < 6000 && g.range.relay; i++) g.step(0.025);
      return g.s.lanes.stamps;
    });
  };
  await press("Slash");
  await panel("packtrain");
  await capture("first");
  assert(await control("ptHire").isDisabled());
  await click("ptGate");
  await panel("roam");
  await press("y");
  await click("rwLaneTier:2");
  await click("rwLaneDye:2");
  await capture("draft");
  await press("g");
  await panel("packtrain");
  assert(await control("ptHire").isDisabled());
  await press("ArrowLeft");
  assert.equal(await control("ptPage:5").getAttribute("aria-pressed"), "true");
  await press("Escape");
  await panel("roam");
  await click("rwLaneApply");
  await control("rwLaneGo").waitFor();
  assert.equal((await saved(p)).lanes.lines[0].tier, 2);
  await click("ptOpen");
  assert(await control("ptHire").isDisabled());
  await capture("delivery-locked");
  await press("g");
  assert.equal(await relay(), 1);
  await road();
  await press("g");
  await press("r");
  assert(await control("ptHire").isDisabled());
  await click("ptSwap");
  await click("ptHire");
  assert.equal((await pack()).slot, 0);
  assert.equal((await pack()).back, false);
  await capture("rest");
  await press("g");
  await press("r");
  assert.equal(await relay(), 17);
  await press("p");
  await panel("party");
  await click("pauseParty");
  await press("Escape");
  await outside();
  assert.equal(await p.evaluate(() => window.field.s.paused), false);
  await p.mouse.move(5,5);
  await press("F2");
  await p.waitForFunction(() => window.seenMule && window.lastMule.speed > 0);
  const at = await p.evaluate(() => window.lastMule.distance);
  await p.waitForFunction((d) => window.seenMule && window.lastMule.distance > d + 0.65, at);
  await capture("mule");
  await press("m");
  await panel("roam");
  await capture("freight-road");
  await press("m");
  await outside();
  await press("z");
  await p.waitForFunction(() => window.field.range.ride.on);
  await press("Slash");
  await panel("packtrain");
  await press("Slash");
  await outside();
  assert.equal(await p.evaluate(() => window.field.range.ride.on), true);
  await press("Slash");
  await panel("packtrain");
  await press("r");
  await click("ptHire");
  assert.equal((await pack()).back, true);
  await p.evaluate(() => {
    const g = window.field;
    g.s.time -= 8 * 3600 * 1000;
    g.advance(Date.now(), true);
  });
  await p.locator(".pt-docket").filter({ hasText: "满载停运" }).waitFor();
  await capture("manifest");
  assert.equal(await p.locator(".pt-box").count(), 6);
  await press("Escape");
  await outside();
  await press("t");
  await panel("leave");
  await click("home");
  await none();
  await p.locator("#cargoLink:visible").waitFor();
  await capture("town");
  const goods = await pack();
  assert.equal(
    goods.boxes.reduce((a, b) => a + b),
    6
  );
  await p.reload();
  await ready(p);
  await p.evaluate(observe);
  await p.locator("#cargoLink:visible").click();
  await panel("packtrain");
  assert.equal((await pack()).slot, 0);
  await click("ptRecall");
  assert.equal((await pack()).slot, -1);
  const paid = await p.evaluate(() => {
    const s = window.field.s,
      m = FrostPacktrain.manifest(s);
    return s.stock.map((n, i) => n + m.amounts[i]);
  });
  await press("c");
  assert(await control("ptCollect").isDisabled());
  await capture("receipt");
  const after = await saved(p);
  assert.deepEqual(after.stock, paid);
  assert.deepEqual(after.packtrain.boxes, [0, 0, 0, 0, 0, 0]);
  assert.equal(after.packtrain.trips, 6);
  assert(F.load(JSON.stringify(after), after.time));
  await press("Escape");
  await none();
  // Change careers only after the first one has finished saving.
  await p.goto(origin + "empty");
  await p.evaluate(
    ({ key, s }) => {
      localStorage.clear();
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.tutorial", "true");
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s: stockroom() }
  );
  await p.goto(origin);
  await ready(p);
  await p.locator("#cargoLink:visible").waitFor();
  await capture("wholesale");
  const blocked = await p.evaluate(() =>
    Array.from(document.querySelectorAll("#chartLinks button"))
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.width &&
          r.height &&
          !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      })
      .map((b) => b.id)
  );
  assert.deepEqual(blocked, []);
  await p.locator("#cargoLink").click();
  await panel("packtrain");
  await press("3");
  await capture("trade");
  await press("c");
  assert.deepEqual((await pack()).boxes, [0, 0, 0, 1, 0, 0]);
  await click("ptOffer");
  await capture("gift");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.act), "ptCancel");
  await press("Escape");
  await panel("packtrain");
  assert.deepEqual((await pack()).boxes, [0, 0, 0, 1, 0, 0]);
  await click("ptOffer");
  await click("ptDonate");
  assert.equal((await saved(p)).pennants.cloth, 999);
  assert.deepEqual((await pack()).boxes, [0, 0, 0, 0, 0, 0]);
  await capture("donation");
  check();
}
desktop(wide ? "train-wide" : "train", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 55000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
