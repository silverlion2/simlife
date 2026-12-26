"use strict";
// Real desktop progression from an empty profile through the first wound.
// Capture ordinary frames, including the first party, with no save overrides.
const desktop = require("./pc-fixture");
const A = require("../../js/frost/arsenal");
const assert = require("node:assert/strict");
const width = process.argv.includes("--small") ? 960 : process.argv.includes("--wide") ? 1920 : 1440;
const height = width === 960 ? 600 : width === 1920 ? 1080 : 900;
const full = !process.argv.includes("--short");
const detailed = process.argv.includes("--fine");
async function inspect({ open, shot, ready, context, saved, check, act, origin, file }) {
  if (detailed) {
    await context.addInitScript((game) => {
      if (location.href === game) localStorage.setItem("frost.quality", "fine");
    }, origin);
  }
  const page = await open();
  const key = (k) => page.keyboard.press(k);
  const look = (k) => page.locator('[data-inlet="' + k + '"]');
  const frame = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  const scene = async (name) => {
    await frame();
    await shot(page, name);
  };
  const visible = (q) => page.locator(q).first().waitFor({ state: "visible" });
  const hidden = (q) => page.locator(q).first().waitFor({ state: "hidden" });
  const press = (key) => act(page, key);
  await hidden("#loading");
  await visible("#entryDepart");
  if (detailed) assert.equal(await page.evaluate(() => localStorage.getItem("frost.quality")), "fine");
  await visible("#eastPier canvas");
  assert.equal(await saved(page), null);
  const layout = async () => {
    const problems = await page.locator("#entryHaven").evaluate((entry) => {
      const failures = [];
      for (const el of entry.querySelectorAll("button,input,h1,h2,.entry-cut p,#entryAlert")) {
        if (el.closest("[hidden],[inert]") || !el.offsetWidth) continue;
        const b = el.getBoundingClientRect();
        if (b.left < -0.51 || b.right > innerWidth + 0.51 || b.top < -0.51 || b.bottom > innerHeight + 0.51)
          failures.push("Outside " + el.outerHTML.slice(0, 83));
        if (!el.matches("button,input") || el.disabled) continue;
        const under = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        if (!el.contains(under)) failures.push("Blocked " + el.outerHTML.slice(0, 72));
      }
      const a = entry.querySelector("#entryDepart span").getBoundingClientRect();
      const k = entry.querySelector("#entryDepart kbd").getBoundingClientRect();
      if (k.width && a.right > k.left) failures.push("Enter key collides with button label");
      return failures;
    });
    assert.deepEqual(problems, []);
  };
  await layout();
  await scene("01-east-pier");
  const initial = await look("apply").boundingBox();
  if (full) {
    for (const [digit, id] of [
      ["6", "02-halberd"],
      ["4", "03-bow"],
      ["5", "04-staff"],
    ]) {
      await key(digit);
      await layout();
      assert.equal(await look("blade:" + (Number(digit) - 1)).getAttribute("aria-pressed"), "true");
      await scene(id);
    }
    await key("1");
    await look("portrait").click();
    await look("look:1").click();
    await layout();
    assert.deepEqual(await look("apply").boundingBox(), initial);
    await scene("05-portrait");
    await look("reset").click();
    await look("rack").click();
  }
  await key("1");
  await key("Enter");
  await ready(page);
  await visible("#enter");
  assert(
    await page.locator("#enter").evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    }),
    "the arch label needs a clear click target",
  );
  await scene("06-quay");
  const born = await saved(page);
  assert.equal(born.level, 1);
  assert.equal(born.bag.length, 0);
  assert.equal(born.equip.length, 12);
  assert.equal(A.profile(born.equip[0]).skin, 0);
  assert(born.equip.every((piece) => piece.tier === 0 && piece.plus === 0));
  assert.equal(born.kindling.follow, true);
  if (full) {
    await key("i");
    await press("tab:0");
    await visible("#mannequin");
    await scene("07-dress");
    await press("examine");
    await scene("08-outfit");
    if (width === 960) {
      await key("l");
      assert.equal(await page.textContent(".case-light span"), "炉火");
      await scene("08a-forge");
      await press("caseLight");
      assert.equal(await page.textContent(".case-light span"), "月光");
      await scene("08b-frost");
      const pre = await saved(page);
      const studio = page.locator("#mannequin");
      const sizing = () => studio.evaluate((c) => [c.width, c.height, c.clientWidth, c.clientHeight]);
      const dims = await sizing();
      const clean = await file(page, () => press("casePhoto"), "08c-silver.png");
      const isolated = await file(page, () => key("Shift+f"), "08d-actor.png");
      const sharp = require("sharp");
      const original = sharp(clean);
      const cut = sharp(isolated);
      const metadata = await original.metadata();
      const shape = await cut.metadata();
      assert(metadata.width > dims[0] && metadata.height > dims[1]);
      assert(metadata.width * metadata.height <= 5_242_880 && metadata.width <= 3072);
      assert.equal(shape.width, metadata.width);
      assert.equal(shape.height, metadata.height);
      assert(Math.abs(shape.width / shape.height - dims[2] / dims[3]) < 0.003);
      const colors = await original.ensureAlpha().stats();
      const alpha = (await cut.ensureAlpha().stats()).channels[3];
      assert.equal(colors.channels[3].min, 255, "backdrop cannot have holes");
      assert(colors.channels[0].stdev > 10);
      assert.equal(alpha.min, 0);
      assert.equal(alpha.max, 255);
      assert(alpha.mean > 6 && alpha.mean < 125);
      assert.deepEqual(await sizing(), dims);
      assert.equal(await page.textContent(".case-light span"), "月光");
      assert.deepEqual((await saved(page)).equip, pre.equip);
      await key("l");
    }
    await press("detail:1");
    await press("detail:1");
    await press("detail:1");
    assert.equal(await page.textContent(".studio-tools output"), "175%");
    await page.locator("#mannequin").focus();
    await key("ArrowUp");
    await key("ArrowUp");
    await key("ArrowUp");
    await scene("09-helmet");
    await key("Escape");
    await key("Escape");
    await hidden("#window");
    await key("p");
    await visible("#partyStage");
    await press("expand");
    await visible("#window.expanded");
    await scene("10-company");
    await key("Backquote");
    assert.equal((await saved(page)).mini, false, "shortcut must not reach the covered HUD");
    await key("Escape");
    await key("Escape");
    await hidden("#window");
  }
  const preview = async (expected) => {
    if (!expected) return hidden("#mini");
    await visible('#expedition.preview #mini[data-route="0"]');
    assert.equal(await page.textContent("#expedition strong"), "松影哨道");
    assert.match(await page.textContent("#expedition span"), /^松珀 \+\d+$/);
    assert(
      await page.locator("#expedition").evaluate((o) => {
        const a = o.getBoundingClientRect();
        const v = o.querySelector(".picture-key").getBoundingClientRect();
        const row = o.querySelector("div");
        return (
          row.scrollWidth <= row.clientWidth + 1 &&
          v.right <= a.right + 0.1 &&
          o.contains(document.elementFromPoint(a.x + a.width * 0.5, a.y + a.height * 0.5))
        );
      }),
    );
  };
  await preview(false);
  await page.locator("#expedition").click({ button: "right" });
  await preview(true);
  assert.equal((await saved(page)).mini, true);
  assert(!(await page.locator("#window").isVisible()));
  await scene("10a-watch");
  await page.locator("#expedition .picture-key").click();
  await preview(false);
  await page.locator("#expedition .picture-key").click();
  await preview(true);
  await key("Backquote");
  await preview(false);
  await key("t");
  await visible('[data-act="enter:0"]');
  assert.equal(await page.locator('[data-act="kindling:0"]').getAttribute("aria-pressed"), "true");
  if (full) await scene("11-quest");
  await press("enter:0");
  await ready(page);
  await visible("#battleCam");
  await key("Backquote");
  await preview(true);
  assert(!(await page.locator("#window").isVisible()), "the field card cannot pause the fight");
  await scene("12-vault");
  assert.equal(await page.locator("#battleCam").getAttribute("aria-pressed"), "false");
  await key("F2");
  await visible('#battleCam[aria-pressed="true"]');
  await scene("13-chase");
  await preview(true);
  await page.waitForFunction(() => !!document.getElementById("injury").style.transform);
  const hit = await page.locator("#injury").evaluate((o) => {
    return [parseFloat(o.style.left), parseFloat(o.style.top), o.classList.contains("diffuse")];
  });
  assert(hit.slice(0, 2).every((n) => Number.isFinite(n) && n >= -1e-4 && n <= 100.0001));
  assert(hit.slice(0, 2).some((n) => Math.min(n, 100 - n) < 1e-4));
  assert.equal(hit[2], false);
  await key("F3");
  await visible("#stillHud");
  await scene("14-after");
  await key("Tab");
  await scene("15-subject");
  check();
  console.log("PASS natural start, sword knight, dock, party, two cameras, first hit", hit);
}
desktop("quay-" + width + (detailed ? "-fine" : ""), inspect, { width, height, timeout: 180000 }).catch(
  (e) => {
    console.error(e.stack);
    process.exitCode = 1;
  },
);
