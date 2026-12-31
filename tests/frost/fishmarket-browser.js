"use strict";
// Only ordinary commands reach the quay. Long rows or held casts run
// the same world ticks a little faster on the software renderer.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const G = require("../../js/frost/gallery");
const M = require("../../js/frost/fishmarket");
const sharp = require("sharp");
const wide = process.argv.includes("--wide");
async function play({ open, origin, key, context, check, ready, shot, saved, file }) {
  const p = await open(context, "empty"),
    press = (k) => p.keyboard.press(k);
  const see = (sel) => p.locator(sel).first().waitFor();
  const hide = (sel) => p.locator(sel).first().waitFor({ state: "hidden" });
  const panel = (id) => see('#window[data-page="' + id + '"]:visible');
  const click = (a) =>
    p
      .locator('#content [data-act="' + a + '"]:visible')
      .first()
      .click();
  const none = async () => {
    await hide("#veil");
    await hide("#transition");
    check();
  };
  const picture = async (label) => {
    await p.mouse.move(2, 3);
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    );
    await shot(p, label);
  };
  const fresh = F.initial(0);
  fresh.sound = false;
  fresh.time = Date.now();
  await p.clock.setFixedTime(fresh.time);
  await p.evaluate(
    ([s, key, mode]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", mode);
      localStorage.setItem("frost.tutorial", "true");
    },
    [fresh, key, wide ? "fine" : "fast"]
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const hud = FrostRoamUI.hud,
      start = FrostStill.start;
    FrostRoamUI.hud = function (g, ...args) {
      window.field = g;
      FrostRoamUI.hud = hud;
      return hud(g, ...args);
    };
    FrostStill.start = function (v) {
      start(v);
      window.cameraCard = () =>
        v.frozen && {
          dirty: v.frozen.dirty,
          album: FrostStill.caption(v.game, v.frozen),
          party: v.frozen.outlook?.company,
          boat: v.rangeSkiff?.visible,
          city: v.rangeFront?.visible,
          frame: [v.frozen.x, v.frozen.z, v.frozen.radius],
        };
    };
  });
  await press("o");
  await panel("civic");
  await click("portFound");
  await see("#content .fm-visit");
  await picture("ledger");
  await press("g");
  await panel("fishmarket");
  assert(await p.locator('#content [data-act="paint"]').isDisabled());
  await press("1");
  await click("fishSeek");
  await panel("roam");
  await see(".ws-book");
  assert.equal(await p.locator(".rw-school").count(), 16);
  assert.equal(await p.locator(".ws-pier").count(), 1);
  await press("Enter");
  await none();
  await p.evaluate(() => {
    const g = window.field;
    for (let i = 0; i < 1500 && g.range.active; i++) g.step(0.025);
  });
  await see("#roamLaunch:visible");
  await press("Enter");
  await none();
  const land = async () => {
    await none();
    await p.evaluate(() => {
      const g = window.field,
        b = g.range.skiff;
      for (let i = 0; i < 4600 && b.goal; i++) g.step(0.025);
      if (b.goal) throw Error("lost course");
    });
    check();
  };
  const hook = async () => {
    await land();
    await see("#boatFish:visible");
    await p.keyboard.down("Space");
    try {
      await p.waitForFunction(() => window.field.range.angling);
      await p.evaluate(() => {
        const g = window.field;
        for (let i = 0; i < 1010 && g.range.angling; i++) g.step(0.024);
      });
    } finally {
      await p.keyboard.up("Space");
    }
  };
  await hook();
  const guest = (await saved(p)).shoals;
  assert.equal(guest.count, 1);
  assert(guest.creel[0] && guest.creel[0] === guest.best[0]);
  await press("m");
  await panel("roam");
  if (wide) {
    await p.locator(".rw-school.star").first().click();
    await press("Enter");
    await hook();
    await press("m");
    await panel("roam");
    assert.equal((await saved(p)).shoals.count, 2);
  }
  await press("g");
  await see('.ws-pier[aria-pressed="true"]');
  await picture("route");
  await press("Enter");
  await land();
  await see("#boatMarket:visible");
  assert(await p.evaluate(() => FrostFishmarket.near(window.field)));
  await press("F2");
  await picture("quay");
  await press("F3");
  await see("#stillPlace");
  await press("b");
  const lens = async () => {
    await p.waitForFunction(() => !window.cameraCard()?.dirty);
    return p.evaluate(() => window.cameraCard());
  };
  const frame = await lens();
  assert.equal(frame.album.subject, "霜港渔市");
  assert(frame.city && !frame.party);
  await picture("front");
  await press("v");
  const seated = await lens();
  assert.equal(seated.album.subject, "轻舟归港");
  assert(seated.party && seated.city && seated.boat);
  assert.notDeepEqual(frame.frame, seated.frame);
  await picture("berth");
  await press("Escape");
  await hide("#stillPlace");
  await none();
  await press("Enter");
  await panel("fishmarket");
  const before = await saved(p);
  const index = M.first(before),
    name = require("../../js/frost/shoals").species[index].name;
  assert.equal(await p.locator(".fm-harvest strong").innerText(), name);
  await picture("counter");
  const png = await file(p, () => press("f"), "print.png");
  const { width, height, format } = await sharp(png).metadata();
  assert.deepEqual([width, height, format], [2048, 1152, "png"]);
  await press("p");
  await see("#galleryHud");
  await picture("rubbing");
  await press("Enter");
  const work = G.get(await saved(p), 0);
  assert.equal(work.place, "南湾 · 鱼拓");
  assert.equal(work.subject, name + " " + before.shoals.best[index] + " 厘米");
  assert(G.picture(work));
  await press("Escape");
  await hide("#galleryHud");
  if (wide) {
    await press("7");
    if (before.shoals.creel[6]) {
      await click("fishDeal:barter");
      assert.equal((await saved(p)).civic.goods[7], before.civic.goods[7] + 2);
    } else await press(String(index + 1));
  }
  await press("1");
  await click("fishDeal:meal");
  const after = await saved(p);
  assert.equal(after.civic.packed, 0);
  assert.equal(after.civic.goods[1], before.civic.goods[1] - 2);
  assert.equal(after.civic.goods[6], before.civic.goods[6] + M.grade(0, guest.creel[0]) - 2);
  assert.equal(after.shoals.creel[0], 0);
  assert.deepEqual(before.shoals.best, after.shoals.best);
  await picture("served");
  await click("fishCity");
  await panel("civic");
  await click("fishOpen");
  await panel("fishmarket");
  await press("1");
  assert(await p.locator('#content [data-act="paint"]').isEnabled());
  await press("Escape");
  await none();
  await p.reload();
  await ready(p);
  const kept = await saved(p);
  assert.deepEqual(G.get(kept, 0), work);
  assert.deepEqual(kept.shoals, after.shoals);
  assert.equal(kept.civic.packed, 0);
  assert.deepEqual(kept.range.where, before.range.where);
  check();
}
desktop(wide ? "fishmarket-wide" : "fishmarket", play, {
  width: wide ? 1536 : 960,
  height: wide ? 960 : 540,
  timeout: 90000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
