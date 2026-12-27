"use strict";
// Two unboosted playthroughs exercise first-clear dyes and late-game
// equipment. Browser actions run against the shipped standalone HTML.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const L = require("../../js/frost/livery");
const H = require("../../js/frost/hallmark");
const P = require("./homecoming");
const play = require("./hallmark-browser");

function earned() {
  const g = P.voyage(3, undefined, undefined, false, true),
    s = g.s;
  const wanted = [];
  for (const zone of [4, 3, 2, 1, 0]) {
    const slot = [1, 0, 4, 8, 9][zone];
    assert(H.sign(g, { slot, zone, mod: H.options(slot)[0].id }));
    for (let i = 0; i < 2; i++) {
      assert(g.enter(zone));
      assert.equal(P.duel(g, true), "victory");
      if (i) wanted.push(g.hunt.gear);
      g.home();
    }
  }
  for (const piece of wanted) {
    const privateBox = s.kits.chest.includes(piece);
    const i = (privateBox ? s.kits.chest : s.bag).indexOf(piece);
    assert(i >= 0);
    assert(g.equip(i, privateBox));
  }
  for (const slot of [0, 9]) A.refit(g, slot, 1, 3, 2);
  assert(K.save(g, 0, "实战器型"));
  assert.equal(s.equip.filter((x) => x.imprint?.hallmark).length, 5);
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
const name = (page) => page.locator("#lv-name");
// Compare the rendered mesh itself. A keyboard focus outline can sit over
// the canvas and the neighboring equipment controls can overlap its corners.
const image = async (page) =>
  Buffer.from(await page.locator("#mannequin").evaluate((el) => el.toDataURL().split(",")[1]), "base64");
const pressed = async (loc) => (await loc.getAttribute("aria-pressed")) === "true";
const fits = async (page) => {
  const clips = await page.locator("#content").evaluate((el) => ({
    y: el.scrollHeight - el.clientHeight,
    x: el.scrollWidth - el.clientWidth,
    bad: [...el.querySelectorAll(".lv-studio button,.lv-section,.lv-shelf button")]
      .filter(
        (b) => b.clientWidth && (b.scrollWidth > b.clientWidth + 2 || b.scrollHeight > b.clientHeight + 2),
      )
      .map((b) => b.dataset.act || b.className),
  }));
  assert.deepEqual(clips, { x: 0, y: 0, bad: [] });
};
async function fight(page, loc) {
  // The first knight tries on a dye before obtaining any new equipment.
  // Collect the actual lamp refills and react to visible cues. Repeatedly
  // pressing F with the damage keys could waste a flask on a scratch.
  let holding = false;
  const order = page.locator("#lightOrder");
  try {
    for (let i = 0; i < 550; i++) {
      if (await loc("retry").isVisible()) return;
      const { hp, ready, move, heading, cue } = await order.evaluate((b) => {
        const text = (s) => document.querySelector(s)?.textContent || "";
        const [now, max] = text("#health span").split("/").map(Number);
        return {
          hp: now / max,
          ready: Array.from({ length: 6 }, (_, i) => !text("#skill" + i + " span")),
          move: !b.hidden && b.querySelector("path#lightBearing").style.visibility === "visible",
          heading: /正前往/.test(text("#lightOrder span")),
          cue: text("#beat:not([hidden]) span"),
        };
      });
      if (hp <= 0.52 && ready[5]) await page.keyboard.press("f");
      if (move) {
        if (holding) await page.keyboard.up("j");
        holding = false;
        if (!heading) await order.click();
      } else {
        if (!holding) await page.keyboard.down("j");
        holding = true;
        const eta = Number(cue.match(/[\d.]+(?= 秒)/)?.[0]);
        if (ready[4] && /蓄势|发动|余时|落灯/.test(cue) && eta <= 0.33)
          await page.keyboard.press("Space");
        else if (/架反/.test(cue) || (/^(刃口|铁弹)　/.test(cue) && eta <= 0.23))
          await page.keyboard.press("Shift");
        else for (const k of [1, 3, 2]) if (ready[k]) await page.keyboard.press("jqer"[k]);
      }
      await page.waitForTimeout(157);
    }
  } finally {
    if (holding) await page.keyboard.up("j");
  }
  assert.fail("ordinary encounter did not end");
}
async function results(page, shot, nextFrame) {
  const report = page.locator(".outcome > .combat-spread");
  assert.equal(await report.getAttribute("role"), "region");
  assert(await report.evaluate((el) => el === document.activeElement));
  await page.waitForFunction(() => !document.querySelector("#notice").textContent);
  for (const [width, height] of [
    [960, 600],
    [1280, 720],
    [1366, 768],
    [1920, 1080],
    [960, 480],
  ]) {
    await page.setViewportSize({ width, height });
    await nextFrame();
    const check = async () =>
      report.evaluate((body) => {
        const rect = (el) => el.getBoundingClientRect(),
          footer = body.nextElementSibling,
          content = document.querySelector("#content");
        return {
          outside: rect(footer).bottom > innerHeight - 5 || rect(footer).top < rect(body).bottom,
          blocked: [...footer.children].some((button) => {
            const r = rect(button);
            return !button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
          overlap: content.scrollHeight > content.clientHeight + 2 || body.scrollWidth > body.clientWidth + 2,
          scroll: body.scrollHeight - body.clientHeight,
          top: rect(footer).top,
        };
      });
    const m = await check();
    assert(!m.outside && !m.blocked && !m.overlap, JSON.stringify({ width, height, m }));
    if (height >= 600) await shot(width === 1366 ? "first-dye" : "first-dye-" + width);
    const hint = () =>
      report.evaluate(() => getComputedStyle(document.querySelector("#window > header"), "::after").content);
    assert.equal(await report.locator(".battle-purse span").count(), 5);
    assert.equal((await hint()).includes("PgDn"), m.scroll > 0);
    if (m.scroll > 2) {
      const footer = page.locator(".outcome > .pair [data-act='home']");
      await footer.focus();
      await page.keyboard.press("PageDown");
      assert(await report.evaluate((el) => el.scrollTop > 0), "footer did not turn the page");
      assert(await footer.evaluate((el) => document.activeElement === el));
      await page.keyboard.press("PageUp");
      assert.equal(await report.evaluate((el) => el.scrollTop), 0);
      await report.focus();
      await page.keyboard.press("End");
      await page.waitForFunction(() => {
        const el = document.activeElement;
        return el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      });
      assert.deepEqual(await check(), m);
      await nextFrame();
      assert.match(await hint(), /PgUp/);
      await page.keyboard.press("Home");
      await page.waitForFunction(() => !document.activeElement.scrollTop);
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await nextFrame();
}
async function fresh({ s, page, act, save, ready, loc, shot, nextFrame }) {
  await act("$i", "tab:0", "dressOpen");
  await fits(page);
  assert.equal(await page.locator(".lv-samples .lv-shut").count(), 5);
  assert.equal(await page.locator(".lv-swatches button").count(), 4 * 13);
  assert(await loc("dressTone:8").isDisabled());
  const original = await image(page);
  await act("dressRecipe:6");
  await shot("locked-study");
  assert.equal(await loc("dressSave").count(), 0);
  assert(!(await save()).kits.livery);
  assert(!original.equals(await image(page)));
  await act("$Escape");
  await nextFrame();
  assert(original.equals(await image(page)));
  await page.setViewportSize({ width: 960, height: 600 });
  await fits(page);
  await act("dressRecipe:1");
  await fits(page);
  await shot("new-knight");
  await act("dressScope:1", "dressTone:3");
  assert(await pressed(loc("dressTone:3")));
  await act("$Control+z");
  assert(!(await pressed(loc("dressTone:3"))));
  await act("$Control+y");
  assert(await pressed(loc("dressTone:3")));
  await loc("dressTone:3").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "dressTone:4");
  await act("$ArrowUp");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "dressTone:100");
  await act("$ArrowDown", "$ArrowDown", "$End");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "dressTone:39");
  assert(await pressed(loc("dressTone:3")));
  await page.setViewportSize({ width: 1366, height: 768 });
  await name(page).fill("<button>");
  await act("$Enter");
  assert(!(await name(page).evaluate((x) => x.validity.valid)));
  assert(!(await save()).kits.livery);
  await name(page).fill("赤帆");
  await act("$i", "$Enter");
  const cur = await save();
  assert.equal(L.active(cur).name, "赤帆i");
  assert.equal(cur.level, 1);
  assert.deepEqual(cur.equip, s.equip);
  assert.deepEqual(cur.bag, s.bag);
  assert.deepEqual(cur.kits.plans, s.kits.plans);
  await act("dressBack");
  await shot("first-palette");
  const styled = await image(page);
  await act("dressOriginal");
  assert(!styled.equals(await image(page)));
  await act("dressOriginal");
  assert(styled.equals(await image(page)));
  await act("$Escape");
  await ready();
  await page.locator("#enter").click();
  await act("enter:0");
  await page.waitForSelector("#return");
  await ready();
  await act("$i", "tab:0", "dressOpen");
  for (const key of ["dressSave", "dressDelete", "dressOff"]) assert(await loc(key).isDisabled());
  await act("$Escape", "$Escape");
  await fight(page, loc);
  await results(page, shot, nextFrame);
  const clear = await save();
  assert.equal(clear.wins[0], 1);
  assert.equal(await page.locator(".lv-gift").count(), 1);
  assert.deepEqual(L.active(clear), L.active(cur));
  const weapon = clear.bag.findIndex((item) => item.slot === 0);
  assert(weapon >= 0);
  assert.equal(await loc("nextRank").textContent(), "挑战第 2 阶");
  const turn = page.locator(".best-drop .drop-turn > span");
  assert.equal(await turn.textContent(), "1 / " + clear.bag.length);
  await act("$ArrowLeft");
  assert.equal(await turn.textContent(), clear.bag.length + " / " + clear.bag.length);
  await act("prizeCycle:1");
  assert.equal(await turn.textContent(), "1 / " + clear.bag.length);
  await act("$Shift+ArrowRight");
  assert.equal(await turn.textContent(), (clear.bag.length > 5 ? 6 : 2) + " / " + clear.bag.length);
  assert.deepEqual((await save()).bag, clear.bag);
  const label = await page.locator(".best-drop .row b").first().textContent();
  await act("inspectPrize");
  await ready();
  const chosen = page.locator(".loot-grid .chosen");
  const picked = Number((await chosen.getAttribute("data-act")).split(":")[1]);
  assert.equal(label, F.gearName(clear.bag[picked]));
  assert.deepEqual((await save()).equip, clear.equip);
  await act("select:" + weapon, "wear:" + weapon);
  const switched = await save();
  assert.deepEqual(switched.equip[0], clear.bag[weapon]);
  assert.deepEqual(L.active(switched), L.active(cur));
  await act("dressOpen", "dressPage:1");
  assert(!(await loc("dressTone:8").isDisabled()));
  await act("dressRecipe:2", "dressKeep");
  assert.equal(L.index(await save()), 0);
  assert.equal(L.page(await save(), 1).name, L.recipes[2].name);
  await act("dressSave");
  assert.equal(L.index(await save()), 1);
  await shot("first-clear-look");
  await act("dressBack", "$Escape");
  await page.reload();
  await ready();
  assert.equal(L.index(await save()), 1);
  assert.equal(L.active(await save()).name, L.recipes[2].name);
  if (process.argv.includes("--advance")) {
    await page.locator("#enter").click();
    await act("enter:0");
    await page.waitForSelector("#return");
    await ready();
    await fight(page, loc);
    await page.waitForFunction(() => !document.querySelector("#notice").textContent);
    await shot("second-win");
    assert.equal(await page.locator(".lv-gift").count(), 0);
    assert.equal((await save()).wins[0], 2);
    await act("nextRank");
    await ready();
    await page.waitForFunction(() => document.querySelector("#place").textContent.includes("第 2 阶"));
    assert.equal((await save()).wins[0], 2);
    assert.equal(L.index(await save()), 1);
  }
  console.log("Verified starter looks, gated swatches, read-only combat, first clear, swap and reload");
}
async function late({ s, page, act, save, loc, shot, ready }) {
  await page.setViewportSize({ width: 1600, height: 900 });
  await act("$i", "tab:0", "dressOpen");
  assert.equal(await page.locator(".lv-samples .lv-shut").count(), 0);
  await act("dressRecipe:3", "outfit:4");
  await shot("ember-regalia");
  await act("dressFocus");
  await shot("battle-helm");
  const mannequin = page.locator("#mannequin");
  await mannequin.focus();
  await act("$=", "$=", "$ArrowRight", "$ArrowUp");
  const crop = await image(page);
  await act("dressTone:5");
  assert.equal(await page.locator(".outfit-preview output").textContent(), "150%");
  assert(!crop.equals(await image(page)));
  await act("dressUndo");
  assert(crop.equals(await image(page)), "cycling dye reset pan, yaw or zoom");
  await act("dressReal", "dressReal");
  assert(crop.equals(await image(page)), "physical comparison changed framing");
  await mannequin.focus();
  await act("$0");
  await act("outfit:3", "dressCut:2");
  await shot("wing-boots");
  await act("outfit:0");
  assert.equal(await loc("dressCut:1").count(), 0);
  await shot("ember-axe");
  await act("outfit:9", "dressRecipe:6");
  await shot("eclipse");
  await act("dressFocus", "dressRecipe:5", "dressHem:6");
  await shot("sea-silk");
  await act("dressFocus");
  await shot("ocean-clasp");
  await page.setViewportSize({ width: 1024, height: 768 });
  await act(
    "dressFocus",
    "outfit:1",
    "dressRecipe:4",
    "dressFollow",
    "dressScope:1",
    "dressTone:43",
    "dressTone:70",
  );
  await fits(page);
  await shot("mixed-look");
  assert.deepEqual((await save()).equip, s.equip);
  assert(!(await save()).kits.livery);
  await name(page).fill("霜港仪仗·甲");
  await act("$Enter");
  const fitted = await save();
  assert.equal(L.active(fitted).parts[1], null);
  assert(L.active(fitted).parts.every((p) => p === null || (p.edge === 11 && p.cloth === 6)));
  assert.deepEqual(fitted.kits.plans, s.kits.plans);
  assert.deepEqual(fitted.equip, s.equip);
  assert.deepEqual(fitted.arsenal, s.arsenal);
  assert.deepEqual(fitted.bastion, s.bastion);
  await act("dressRecipe:0", "dressSave", "dressCancel");
  assert.deepEqual((await save()).kits.livery, fitted.kits.livery);
  await act("dressPage:1");
  assert(await loc("dressYes").isVisible());
  await act("dressYes", "dressRecipe:6", "dressKeep");
  assert.equal(L.index(await save()), 0);
  await act("dressSave", "dressPage:2", "dressRecipe:5", "dressSave");
  assert.equal(L.index(await save()), 2);
  await act("dressDelete", "dressCancel", "dressDelete", "dressYes");
  assert.equal(L.index(await save()), -1);
  assert.equal(L.page(await save(), 2), null);
  await act("dressPage:0", "dressSave", "dressBack");
  assert.equal(L.index(await save()), 0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await act("outfit:0", "form:6", "applyFit");
  const pair = await save();
  assert.equal(pair.equip[0].imprint.skin, 6);
  assert.equal(pair.equip[0].imprint.hallmark, 2);
  assert.deepEqual(L.active(pair), L.active(fitted));
  await shot("persistent-arms");
  await act("tab:5", "kitPick:0", "kitEdit:confirm", "kitApply");
  const set = await save();
  assert.equal(set.equip[0].imprint.skin, 1);
  assert.deepEqual(L.active(set), L.active(fitted));
  assert.deepEqual(set.equip, s.equip);
  await act("tab:0", "dressOpen", "dressOff");
  assert.equal(L.index(await save()), -1);
  await act("dressPage:1", "dressSave");
  assert.equal(L.index(await save()), 1);
  await act("dressBack", "$Escape");
  await ready();
  await page.reload();
  await ready();
  const recovered = await save();
  assert.equal(L.index(recovered), 1);
  assert.equal(L.active(recovered).name, L.recipes[6].name);
  assert.deepEqual(recovered.equip, s.equip);
  assert.equal(recovered.equip.filter((x) => x.imprint?.hallmark).length, 5);
  await act("$i", "tab:0", "outfit:9");
  await shot("recalled-outfit");
  console.log(
    "Verified earned regional dyes, all three pages, five real trophies, refitting and real kit restoration",
  );
}
(async () => {
  if (!process.argv.includes("--late-only")) {
    const first = F.initial(0);
    first.sound = false;
    await play(first, fresh);
  }
  if (!process.argv.includes("--fresh-only")) await play(earned(), late);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
