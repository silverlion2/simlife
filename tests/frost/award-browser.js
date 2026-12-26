"use strict";
// Desktop path from the actual first combat to the turntable. --earned
// replays an organically completed campaign with three occupied pages.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const P = require("./homecoming");
const L = require("../../js/frost/livery");
const F = require("../../js/frost/model");
const earned = process.argv.includes("--earned");
const active = (button) => button.evaluate((el) => document.activeElement === el);
const image = (p) => p.locator("#mannequin").evaluate((el) => el.toDataURL());
async function verify(p) {
  const clip = await p.locator("#content").evaluate((el) => ({
    y: el.scrollHeight - el.clientHeight,
    x: el.scrollWidth - el.clientWidth,
    bad: [...el.querySelectorAll(".lv-reward button,.lv-lenses button,.lv-tools button")]
      .filter(
        (b) => b.clientWidth && (b.scrollWidth > b.clientWidth + 2 || b.scrollHeight > b.clientHeight + 2),
      )
      .map((b) => b.dataset.act),
  }));
  assert.deepEqual(clip, { x: 0, y: 0, bad: [] });
}
function immutable(s) {
  return [s.equip, s.bag, s.kits.chest, s.kits.plans, s.wins, s.tide, s.bastion, s.prism];
}
async function firstRun(p, ready) {
  await p.locator("#enter").click();
  await p.locator('[data-act="enter:0"]').click();
  await p.waitForSelector("#return");
  await ready(p);
  await p.keyboard.down("j");
  try {
    for (let i = 0; i < 250; i++) {
      if (await p.locator('[data-act="retry"]').isVisible()) return;
      for (const key of ["e", "q", "r", "f"]) await p.keyboard.press(key);
      await p.waitForTimeout(510);
    }
    assert.fail("first encounter still running");
  } finally {
    await p.keyboard.up("j");
  }
}
async function check({ open, ready, saved, act, shot, key }) {
  const tag = earned ? "album-" : "first-";
  const p = await open(undefined, earned ? "empty" : "");
  if (earned) {
    const g = P.voyage(3, undefined, undefined, false, true);
    for (const id of [0, 1, 2]) assert(L.save(g, id, L.sample(id)));
    g.s.time = Date.now();
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
    await p.evaluate(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [key, g.s]);
    await p.goto(new URL("/", p.url()).href);
  }
  await ready(p);
  const click = (...commands) =>
    commands.reduce((task, cmd) => task.then(() => act(p, cmd)), Promise.resolve());
  const button = (cmd) => p.locator('[data-act="' + cmd + '"]:visible').first();
  const capture = (name) => shot(p, tag + name);
  const id = earned ? 6 : 2;
  if (earned) {
    await p.keyboard.press("i");
    await click("tab:0", "dressOpen", "dressAlbum");
  } else {
    await firstRun(p, ready);
    await button("rewardStyle:2").scrollIntoViewIfNeeded();
    await capture("victory");
    await click("rewardStyle:2");
    await ready(p);
  }
  await button("dressLens:0").waitFor();
  assert(await active(button("dressLens:0")));
  const before = await saved(p);
  assert.equal(await p.locator(".lv-earned button").count(), earned ? 5 : 1);
  await verify(p);
  await capture("garb");
  const front = await image(p);
  await p.keyboard.press("ArrowRight");
  assert(await active(button("dressLens:1")));
  await p.keyboard.press("Enter");
  await capture("back");
  const cape = await image(p);
  assert(cape !== front);
  await click("examine");
  assert.equal(await p.locator("#window.inspecting .lv-lenses:visible").count(), 0);
  await p.keyboard.press("Escape");
  await click("dressNow");
  assert(await button("dressEdit").isDisabled());
  assert(cape !== (await image(p)));
  await click("dressLens:2");
  if (earned) {
    await click("dressExhibit:5");
    await p.keyboard.press("ArrowRight");
    assert(await active(button("dressExhibit:6")));
    await p.keyboard.press("Enter");
  }
  await capture("cheek");
  const cheek = await image(p);
  await click("dressNow");
  assert(await button("dressPaint").isDisabled());
  assert(cheek !== (await image(p)));
  await click("dressNow", "dressPaint");
  assert(await active(button("portraitPage:3")));
  await capture("paint");
  await p.keyboard.press("Escape");
  await click("dressOpen", "dressAlbum", "dressLens:1", "dressEdit");
  await verify(p);
  await capture("threads");
  const now = await saved(p);
  assert.deepEqual(now.kits, before.kits);
  assert.deepEqual(immutable(now), immutable(before));
  await click("dressSave");
  if (earned) {
    assert(await button("dressCancel").isVisible());
    await capture("confirm");
    await click("dressCancel");
    assert.deepEqual((await saved(p)).kits, before.kits);
    await click("dressSave", "dressYes");
  }
  const after = await saved(p);
  assert.deepEqual(immutable(after), immutable(before));
  assert(L.same(L.active(after), L.sample(id)));
  assert.deepEqual(after.kits.likeness, before.kits.likeness);
  await p.reload();
  await ready(p);
  await p.keyboard.press("i");
  await click("tab:0", "dressOpen", "dressAlbum", "dressBack");
  assert(await active(button("dressAlbum")));
  await capture("preserved");
  assert(L.same(L.active(await saved(p)), L.sample(id)));
}
desktop("award", check, { width: earned ? 1366 : 960, height: earned ? 768 : 600 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
