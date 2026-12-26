"use strict";
// Exercise a fresh and a legitimately equipped knight in the standalone
// package. All edits go through the visible buttons or keyboard.
const assert = require("node:assert/strict");
const path = require("node:path");
const F = require("../../js/frost/model");
const N = require("../../js/frost/likeness");
const H = require("../../js/frost/hallmark");
const layouts = require("./fittings-browser");
const play = require("./hallmark-browser");
const reads = (s) => {
  const { equip, bag, kits, arsenal, discipline, level, points, road, bastion, talents, gadgets } =
    structuredClone(s);
  delete kits.likeness;
  return { equip, bag, kits, arsenal, discipline, level, points, road, bastion, talents, gadgets };
};
const shot = (page, selector = "#mannequin") =>
  page.locator(selector).evaluate((c) => c.toDataURL().split(",")[1]);
const first = "portraitOpen";
const press = async (ctx, command) =>
  assert.equal(await ctx.loc(command).getAttribute("aria-pressed"), "true");
const set = (key, n) => "portraitField:" + (10 * N.fields.indexOf(key) + n);
const avatar = "#avatar canvas.kn-portrait";
async function fit(page) {
  const boxes = await page.locator("#content").evaluate((c) => {
    const buttons = [...c.querySelectorAll(".kn-salon button")].filter((b) => b.clientWidth);
    const bad = buttons.filter((b) => {
      const r = b.getBoundingClientRect();
      return (
        b.scrollWidth > b.clientWidth + 2 ||
        b.scrollHeight > b.clientHeight + 2 ||
        !b.contains(document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5))
      );
    });
    return [c.scrollWidth - c.clientWidth, c.scrollHeight - c.clientHeight, ...bad.map((b) => b.dataset.act)];
  });
  assert.deepEqual(boxes, [0, 0]);
}
async function capture(ctx, title) {
  await fit(ctx.page);
  await ctx.shot(title);
}
async function startup(ctx) {
  const { page, act, loc, save, s } = ctx;
  assert.equal(await page.locator(avatar).count(), 1);
  const helmet = await shot(page, avatar);
  assert(helmet.length > 5000, "missing armour in default medallion");
  await page.screenshot({ path: path.join(ctx.dir, "first-helmet.png") });
  await act("$i", "tab:0", first);
  await press(ctx, "portraitHelm:0");
  await press(ctx, "portraitPeek");
  assert(await loc("portraitSave").isDisabled());
  const initial = await shot(page);
  await capture(ctx, "mirror-first");
  await act("portraitTrial");
  await press(ctx, "portraitTrial");
  await capture(ctx, "watchful");
  await page.waitForSelector('[data-act="portraitTrial"][aria-pressed="false"]');
  assert(initial === (await shot(page)), "portrait did not settle");
  await act("portraitTrial");
  await page.locator("#mannequin").click();
  assert.equal(await loc("portraitTrial").getAttribute("aria-pressed"), "false");
  assert(initial === (await shot(page)), "interrupted preview changed the resting face");
  await act("portraitHelm:1");
  await capture(ctx, "open-helm");
  assert(initial !== (await shot(page)));
  await act("portraitTry", "portraitHelm:2");
  await capture(ctx, "uncovered");
  const custom = await shot(page);
  assert(custom !== initial);
  await act("portraitPage:2", set("hair", 4), set("tint", 3));
  await act(set("beardTone", 2));
  await capture(ctx, "hair");
  assert(custom !== (await shot(page)));
  await act("portraitPage:3");
  assert(await loc(set("ink", 1)).isDisabled());
  await act(set("paint", 6), set("ink", 3));
  assert(await loc("portraitSave").isDisabled());
  assert((await page.locator(".kn-origin").textContent()).includes(F.zones[4].name));
  await capture(ctx, "locked-paint");
  await act(set("paint", 1), set("ink", 2));
  const both = await shot(page);
  await act(set("side", 1));
  const left = await shot(page);
  await act("$ArrowRight");
  const right = await shot(page);
  assert(left !== right && left !== both && right !== both);
  await press(ctx, set("side", 2));
  assert(!(await loc("portraitSave").isDisabled()));
  await capture(ctx, "anchor");
  assert.deepEqual(reads(await save()), reads(s));
  assert(!(await save()).kits.likeness);
  await act("portraitScale");
  assert(await loc("portraitTrial").isDisabled());
  await capture(ctx, "full-body");
  await act("portraitSave");
  const saved = await save();
  assert.deepEqual(reads(saved), reads(s));
  assert.equal(saved.kits.likeness.helm, 2);
  assert.equal(saved.kits.likeness.hair, 4);
  assert.equal(saved.kits.likeness.tint, 3);
  assert.equal(saved.kits.likeness.beardTone, 2);
  assert.equal(saved.kits.likeness.paint, 1);
  assert.equal(saved.kits.likeness.side, 2);
  assert.equal(await page.locator(avatar).count(), 1);
  const icon = await shot(page, avatar);
  assert(icon !== helmet, "saving a face left the closed visor in place");
  await act("$Escape");
  await ctx.nextFrame();
  await page.screenshot({ path: path.join(ctx.dir, "fresh-town.png") });
  if (process.argv.includes("--quick")) return;
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$i", "tab:0", first);
  await capture(ctx, "compact");
  const prior = await shot(page);
  await act("portraitPage:1", set("iris", 5));
  const eyes = await shot(page);
  assert(eyes !== prior);
  await act("$ArrowRight");
  await press(ctx, set("iris", 6));
  assert(eyes !== (await shot(page)));
  await act("$Control+z");
  assert(eyes === (await shot(page)));
  await act("$Control+y");
  await press(ctx, set("iris", 6));
  await act("portraitCompare");
  assert(prior === (await shot(page)));
  assert(await loc("portraitSave").isDisabled());
  await act("portraitCompare", set("scar", 6));
  await capture(ctx, "freckles");
  await act("portraitPage:2");
  await press(ctx, set("hair", 4));
  await act(set("hair", 5));
  await capture(ctx, "braid");
  const before = await shot(page);
  await act("spin:1");
  assert(before !== (await shot(page)));
  await act("examine", "detail:1", "$Escape");
  await fit(page);
  await act("$Escape");
  await loc(first).waitFor();
  await act("$Escape");
  assert.deepEqual((await save()).kits.likeness, saved.kits.likeness);
  assert(icon === (await shot(page, avatar)), "cancel changed the HUD portrait");
  await page.reload();
  await ctx.ready();
  assert(icon === (await shot(page, avatar)), "saved HUD portrait changed on reload");
  await act("$i", "tab:0", first);
  await press(ctx, "portraitHelm:2");
  await act("portraitReset", "portraitUndo", "portraitRedo", "portraitSave", "$Escape");
  assert(helmet === (await shot(page, avatar)), "reset did not restore starter armour");
  const clean = await save();
  assert(!clean.kits.likeness);
  assert.deepEqual(reads(clean), reads(s));
  console.log("Verified no-cost edits, keyboard, comparison, cancel, HUD and reload");
}
async function equipped(ctx) {
  const { page, loc, act, save, s } = ctx;
  assert(!s.kits.likeness);
  const helmet = await shot(page, avatar);
  assert(helmet.length > 5000, "missing armour in veteran medallion");
  await page.setViewportSize({ width: 1280, height: 720 });
  await act("$Escape", "feedback:0", "$Escape");
  await act("$i", "tab:0", "outfit:4", "fitFocus");
  const part = await shot(page);
  await act(first, "portraitHelm:1", "portraitTry");
  await capture(ctx, "veteran-helm");
  const frame = await shot(page);
  await act("portraitTrial");
  await press(ctx, "portraitTrial");
  assert.equal(await loc("portraitTrial").textContent(), "平静神态");
  assert(frame !== (await shot(page)));
  await capture(ctx, "steady");
  await act("portraitTrial");
  assert(frame === (await shot(page)), "resting pose changed after a still preview");
  await act("portraitPage:2", set("hair", 3));
  await press(ctx, "portraitPeek");
  assert(frame !== (await shot(page)));
  await capture(ctx, "curls");
  await act("portraitPeek");
  assert(frame === (await shot(page)));
  await act(set("beard", 5), set("tint", 7));
  await capture(ctx, "beard");
  await act("portraitPage:1", set("iris", 4), set("brow", 1), set("scar", 5));
  await capture(ctx, "detail");
  await act("portraitPage:3", set("paint", 4), set("ink", 3));
  assert(!(await loc("portraitSave").isDisabled()));
  await capture(ctx, "winter");
  await act(set("paint", 2), set("ink", 1));
  await capture(ctx, "hunt");
  await act("portraitUndo", "portraitUndo");
  await press(ctx, set("paint", 4));
  await press(ctx, set("ink", 3));
  await act("portraitScale");
  await capture(ctx, "veteran-kit");
  await act("portraitSave");
  assert(part === (await shot(page)));
  assert.deepEqual(reads(await save()), reads(s));
  const saved = (await save()).kits.likeness;
  assert.equal(saved.helm, 1);
  assert.equal(saved.hair, 3);
  assert.equal(saved.paint, 4);
  assert.equal(saved.ink, 3);
  const pin = await shot(page, avatar);
  assert(pin !== helmet, "open helmet did not reach the HUD");
  await act("fitFocus", "dressOpen");
  await ctx.shot("coordinated");
  await act("$Escape", "$Escape");
  assert(pin === (await shot(page, avatar)));
  await page.reload();
  await ctx.ready();
  assert(pin === (await shot(page, avatar)));
  await act("$i", "tab:0", first);
  await press(ctx, "portraitHelm:1");
  await act("portraitHelm:2", "portraitTry", "$Escape", "$Escape");
  assert.deepEqual((await save()).kits.likeness, saved);
  assert.deepEqual(reads(await save()), reads(s));
  console.log("Verified real livery, physical helmet inspection, pinning and cancellation");
}
async function expedition(ctx) {
  const { s, page, act, save, dir, ready, nextFrame } = ctx;
  const portrait = await shot(page, avatar);
  const training = process.argv.includes("--training");
  if (training) await act("$k", "yard", "practiceMode:0", "practiceStart");
  else await act("$t", "enter:0");
  await page.waitForSelector("#return");
  await ready();
  assert(portrait === (await shot(page, avatar)));
  console.log("Carried the same portrait into 3D combat");
  await act("$F3");
  await page.waitForSelector("#stillHud");
  // F3 begins at the combat camera. Reset to a portrait of the selected
  // subject before panning up to the eyes.
  await act("$r");
  const drag = async (button, x, y, u, v) => {
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    await page.mouse.move(u, v, { steps: 3 });
    await page.mouse.up({ button });
  };
  await drag("left", 514, 365, 616, 331);
  await drag("right", 653, 314, 653, 411);
  await act("$l", "$h");
  assert(!(await page.isVisible("#stillHud")));
  const focused = process.argv.includes("--veteran") ? 8 : 10;
  for (let i = 0; i < focused; i++) await page.keyboard.press("=");
  await page.mouse.move(3, 4);
  await nextFrame();
  const close = await page.screenshot({ path: path.join(dir, "battle-detail.png") });
  console.log("Captured F3 portrait");
  await drag("left", 514, 365, 371, 410);
  for (let i = 0; i < 5; i++) await page.keyboard.press("-");
  await act("$l");
  await page.mouse.move(3, 4);
  await nextFrame();
  const profile = await page.screenshot({ path: path.join(dir, "battle-stance.png") });
  assert(!close.equals(profile));
  console.log("Captured F3 side angle");
  await act("$h", "$F3");
  await page.waitForSelector("#return");
  await page.keyboard.down("j");
  try {
    for (let i = 0; i < 4; i++) await nextFrame();
  } finally {
    await page.keyboard.up("j");
  }
  await act("$F3");
  await page.waitForSelector("#stillHud");
  if (training) {
    await page.waitForSelector("#reviewBar");
    const time = async () => Number(await page.locator("#reviewSeek").inputValue());
    const end = await time();
    assert(end > 0);
    await act("$ArrowLeft");
    assert((await time()) < end);
    await act("$ArrowRight");
    assert.equal(await time(), end);
    await act("$Home");
    assert.equal(await time(), 0);
    await act("$End");
    assert.equal(await time(), end);
    await act("$ArrowLeft");
    await nextFrame();
    await page.screenshot({ path: path.join(dir, "training-timeline.png") });
  } else assert(!(await page.isVisible("#reviewBar")));
  await act("$r", "$l", "$h");
  await nextFrame();
  await page.screenshot({ path: path.join(dir, training ? "training-replay.png" : "battle-strike.png") });
  await act("$Escape", "$t", "home");
  await ready();
  const done = await save();
  assert.deepEqual(done.kits.likeness, s.kits.likeness);
  assert.deepEqual(done.equip, s.equip);
  assert(portrait === (await shot(page, avatar)));
  console.log("Verified combat portrait, F3 close-up" + (training ? ", replay and return" : " and return"));
}

async function shoot() {
  const veteran = process.argv.includes("--veteran");
  const s = veteran ? layouts() : F.initial(0);
  s.sound = false;
  const world = new F.World(s);
  const edit = N.open(world);
  const helm = process.argv.includes("--helm") ? 1 : 2;
  assert(
    N.change(edit, {
      helm,
      skin: 3,
      tint: 2,
      hair: 2,
      beard: 4,
      beardTone: 2,
      iris: 4,
      eyes: 2,
      brow: 1,
      scar: 1,
      face: 3,
      nose: 1,
      paint: 1,
      ink: helm === 1 ? 3 : 1,
      ...(veteran ? { tint: 7, beardTone: 7, beard: 5, paint: 4, ink: 3, scar: 5 } : {}),
    }),
  );
  assert(N.commit(world, edit));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const folder = veteran
    ? "likeness-veteran"
    : process.argv.includes("--training")
      ? "likeness-training"
      : helm === 2
        ? "likeness"
        : "likeness-helm";
  await play(s, expedition, folder);
}

async function main() {
  if (process.argv.includes("--battle-only")) return shoot();
  if (!process.argv.includes("--equipped-only")) {
    const s = F.initial(0);
    s.sound = false;
    await play(s, startup, "likeness");
  }
  if (process.argv.includes("--quick") || process.argv.includes("--fresh-only")) return;
  const s = layouts();
  assert(s.kits.livery);
  assert(H.valid(s));
  await play(s, equipped, "likeness");
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = main;
