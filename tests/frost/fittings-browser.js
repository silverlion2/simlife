"use strict";
// Exercise the actual packaged game. Win three escort routes for the
// endgame profile, then make two ordinary storage transfers. Never grant
// a piece or a clear, including in the full-bag case.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");
const L = require("../../js/frost/livery");
const T = require("../../js/frost/fittings");
const P = require("./homecoming");
const earned = require("./gadgets-browser");
const play = require("./hallmark-browser");
const ownership = (s) =>
  structuredClone({
    equip: s.equip,
    bag: s.bag,
    kits: s.kits,
    arsenal: s.arsenal,
    discipline: s.discipline,
    poses: s.lattice.poses,
    talents: s.talents,
    active: s.heritage.active,
    points: s.points,
    gadget: s.gadgets,
    level: s.level,
  });
const round = (s) => F.load(JSON.stringify(s), s.time);
function profile(crowded = false) {
  const s = earned(),
    g = P.run(9, s);
  const parts = [0, 7].map((slot) => s.bag.findIndex((x) => x.slot === slot && x.imprint?.family === 3));
  assert(parts.every((n) => n >= 0));
  assert(K.transfer(g, false, parts));
  for (const [i, part] of s.kits.chest.entries()) if (!part.locked) assert(g.lockItem(i, true));
  assert(L.save(g, 0, L.sample(0)));
  if (crowded) {
    for (let i = 0; i < 12 && s.bag.length < K.carry; i++) {
      assert(g.enter(0));
      assert.equal(P.duel(g, true), "victory");
      g.home();
    }
    assert.equal(s.bag.length, K.carry);
    assert(H.sign(g, { zone: 0, slot: 8, mod: H.options(8)[0].id }));
  }
  const q = T.design(g, { family: 3, target: 6 });
  assert.equal(q.available.worn, 4);
  assert.equal(q.available.count, 6);
  assert.equal(q.counted, crowded ? 5 : 6);
  assert.equal(q.blocked, crowded ? 1 : 0);
  assert.deepEqual(
    q.changes.map((v) => v.slot),
    crowded ? [7] : [0, 7],
  );
  assert.deepEqual(round(s), s);
  return s;
}

async function fit(page) {
  const shape = await page.locator("#content").evaluate((c) => {
    const tray = c.querySelector(".tf-scroll");
    const buttons = [...c.querySelectorAll(".tf-tools button,.tailor .rack button,.tf-link")];
    function reachable(b) {
      if (!b.clientWidth || b.disabled || b.closest(".tf-scroll")) return true;
      const r = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }
    return {
      x: Math.max(0, c.scrollWidth - c.clientWidth, tray ? tray.scrollWidth - tray.clientWidth : 0),
      y: c.scrollHeight - c.clientHeight,
      hidden: buttons.filter((b) => !reachable(b)).map((b) => b.dataset.act),
      cropped: buttons
        .filter(
          (b) =>
            !b.closest(".rack") &&
            b.clientWidth &&
            (b.scrollWidth > b.clientWidth + 2 || b.scrollHeight > b.clientHeight + 2),
        )
        .map((b) => b.dataset.act),
    };
  });
  assert.deepEqual(shape, { x: 0, y: 0, hidden: [], cropped: [] });
}
const image = async (page) =>
  Buffer.from(await page.locator("#mannequin").evaluate((c) => c.toDataURL().split(",")[1]), "base64");
const snap = async (ctx, name) => {
  await fit(ctx.page);
  await ctx.shot(name);
};
const press = async (ctx, cmd, n) =>
  assert.equal(await ctx.loc(cmd + ":" + n).getAttribute("aria-pressed"), "true");
async function starter(ctx) {
  const { page, act, save, loc, s } = ctx;
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$i", "tab:4");
  await fit(page);
  assert.match(await loc("tailorOpen").textContent(), /还差 2 个部位/);
  await act("tailorOpen");
  await press(ctx, "tailorPage", 2);
  assert(await loc("tailorHunt").isDisabled());
  assert(await loc("tailorCheck").isDisabled());
  await snap(ctx, "first-source");
  await act("tailorFamily:4");
  assert.match(await page.locator(".tf-route").textContent(), /灯塔/);
  await act("tailorFamily:1", "outfit:4");
  assert.equal(await page.locator(".tf-compare .dossier").count(), 1);
  await act("tailorFind", "tailorSource:3", "tailorForge");
  assert.match(await page.locator(".pattern").textContent(), /棘林守誓 · 战靴/);
  assert(await loc("craft").isDisabled());
  await act("$Escape");
  assert.deepEqual(ownership(await save()), ownership(s));
  console.log("Verified fresh character, no substitute items, disabled shortcuts and correct forge slot");
}
async function full(ctx) {
  const { page, act, s, save, loc } = ctx;
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$i", "tab:4", "family:3");
  assert.match(await loc("tailorOpen").textContent(), /预留 1 格/);
  await act("tailorOpen");
  assert.match(await page.locator(".tf-scroll").textContent(), /空出 1 格/);
  await snap(ctx, "shortcut-space");
  await act("outfit:0");
  assert(await loc("tailorPin").isDisabled());
  await snap(ctx, "blocked-weapon");
  await act("$Escape", "tailorPage:2", "tailorSource:6", "tailorHunt");
  await press(ctx, "markZone", s.arsenal.hunt.zone);
  await press(ctx, "markSlot", s.arsenal.hunt.slot);
  await press(ctx, "markMod", s.arsenal.hunt.mod);
  await act("$Escape", "$Escape");
  assert.deepEqual(ownership(await save()), ownership(s));
  console.log("Verified full pack, accessible combat pair and untouched paid commission");
}
async function fitting(ctx) {
  const { s, page, act, ready, save, loc, nextFrame } = ctx;
  const before = ownership(s);
  const g = new F.World(round(s)),
    q = T.design(g, { family: 3, target: 6 });
  assert(T.apply(g, q));
  const after = ownership(g.s);
  assert(!K.hands(g.s, 0).locked);
  await act("$i", "tab:4", "family:3");
  await snap(ctx, "distinct");
  await act("tailorOpen");
  await press(ctx, "tailorGoal", 6);
  await press(ctx, "tailorFocus", 0);
  assert.match(await page.locator(".tf-scroll").textContent(), /霜庭残卷 6 件/);
  const scores = await page.locator(".tf-metrics strong").allTextContents();
  assert.deepEqual(
    scores,
    q.scores.map((v, i) => q.current[i] + " → " + v),
  );
  await snap(ctx, "six-pieces");
  const fashion = await image(page);
  await act("tailorOriginal");
  await nextFrame();
  const actual = await image(page);
  assert(!actual.equals(fashion), "the active look should conceal the new physical armor until comparison");
  // During the replay a direct WebGL layer covers the still image. Compare
  // the composited pixels, then check that control returns to the turntable.
  const clip = await page.locator("#mannequin").boundingBox();
  const idle = await page.screenshot({ clip });
  await act("tailorSwing");
  const motion = page.locator('#mannequin + canvas[aria-hidden="true"]');
  await motion.waitFor({ state: "visible" });
  await nextFrame();
  assert(!idle.equals(await page.screenshot({ clip })), "real form should replay its attack");
  await motion.waitFor({ state: "detached" });
  await act("tailorFocus:2", "$ArrowLeft");
  await press(ctx, "tailorFocus", 1);
  await act("tailorZone:-1", "tailorPage:1");
  await snap(ctx, "combat-tradeoff");
  const opening = page.locator(".tf-opener");
  assert.match(await opening.innerText(), /三击估算/);
  assert.match(await opening.innerText(), /一阶满血，护甲完好/);
  assert.equal(await opening.locator("details[open]").count(), 0);
  await opening.locator("summary").click();
  assert.equal(await opening.locator("tbody tr").count(), 2);
  assert.match(await opening.innerText(), /导电增伤 20%/);
  assert.match(await opening.innerText(), /含暴击，不计援助、破防、灼烧与追击/);
  await snap(ctx, "opener-comparison");
  await opening.locator("summary").click();
  await act("outfit:0");
  assert.equal(await page.locator(".tf-compare .dossier").count(), 2);
  assert.match(await page.locator(".tf-compare").textContent(), /长弓/);
  await snap(ctx, "inspect-weapon");
  await act("tailorZoom");
  assert(await loc("tailorSwing").isDisabled());
  await act("tailorZoom", "$ArrowLeft", "tailorPin");
  assert.equal(await page.locator(".rack .tf-pinned").count(), 1);
  assert.equal(await page.locator(".tf-rows button").count(), 1);
  assert.deepEqual(ownership(await save()), before);
  await act("tailorFree", "tailorHold", "tailorFamily:1", "tailorGoal:4");
  assert.equal(await page.locator(".rack .tf-pinned").count(), 6);
  assert.match(await page.locator(".tf-scroll").textContent(), /已固定成别套/);
  await snap(ctx, "mixed");
  await act("tailorFree", "tailorFamily:3", "tailorFocus:0", "tailorZone:1", "tailorCheck", "$Escape");
  assert.deepEqual(ownership(await save()), before);
  await page.setViewportSize({ width: 960, height: 600 });
  await act("tailorCheck");
  await snap(ctx, "destinations");
  await act("tailorApply");
  await snap(ctx, "receipt");
  const applied = await save();
  assert.deepEqual(ownership(applied), after);
  assert.deepEqual(round(applied), applied);
  await act("tailorUndo");
  assert.deepEqual(ownership(await save()), before);
  await act("tailorOpen", "tailorCheck", "tailorApply", "tailorBack", "$Escape");
  await page.reload();
  await ready();
  assert.deepEqual(ownership(await save()), after);
  await act("$i", "tab:4", "family:3", "tailorOpen", "tailorPage:2", "tailorSource:6");
  await snap(ctx, "source");
  await act("tailorHunt");
  const route = T.route(g, T.design(g, { family: 3, target: 6 }), 6);
  await press(ctx, "markZone", route.zone);
  await press(ctx, "markSlot", route.slot);
  await press(ctx, "markMod", route.mod.id);
  await act("markBack", "tab:4", "tailorOpen", "tailorPage:2", "tailorSource:4", "tailorForge");
  assert.match(await page.locator(".pattern").textContent(), /霜庭残卷 · 头盔/);
  await act("$Escape");
  assert.deepEqual(ownership(await save()), after);
  console.log(
    "Verified all three stores, previews, pins, motion, keyboard, rollback, reload and source selection",
  );
}
async function main() {
  if (process.argv.includes("--profile-only")) {
    for (const crowded of [false, true]) {
      const s = profile(crowded);
      console.log("Verified earned armory", s.level, s.bag.length, s.kits.chest.length);
    }
    return;
  }
  if (process.argv.includes("--fresh") || process.argv.includes("--fresh-only")) {
    const s = F.initial(0);
    s.sound = false;
    await play(s, starter, "fittings");
    if (process.argv.includes("--fresh-only")) return;
  }
  if (process.argv.includes("--packed") || process.argv.includes("--packed-only")) {
    await play(profile(true), full, "fittings");
    if (process.argv.includes("--packed-only")) return;
  }
  await play(profile(false), fitting, "fittings");
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = profile;
