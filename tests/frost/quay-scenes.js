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
async function inspect({ open, shot, ready, context, saved, check, act }) {
  if (detailed) await context.addInitScript(() => localStorage.setItem("frost.quality", "fine"));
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
    await press("detail:1");
    await press("detail:1");
    await press("detail:1");
    await scene("09-helmet");
    await key("Escape");
    await key("Escape");
    await hidden("#window");
    await key("p");
    await visible("#partyStage");
    await press("expand");
    await visible("#window.expanded");
    await scene("10-company");
    await key("Escape");
    await key("Escape");
    await hidden("#window");
  }
  await key("t");
  await visible('[data-act="enter:0"]');
  assert.equal(await page.locator('[data-act="kindling:0"]').getAttribute("aria-pressed"), "true");
  if (full) await scene("11-quest");
  await press("enter:0");
  await ready(page);
  await visible("#battleCam");
  await scene("12-vault");
  assert.equal(await page.locator("#battleCam").getAttribute("aria-pressed"), "false");
  await key("F2");
  await visible('#battleCam[aria-pressed="true"]');
  await scene("13-chase");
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
