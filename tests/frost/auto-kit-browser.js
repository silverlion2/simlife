"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const earned = require("./fittings-browser");
const F = require("../../js/frost/model");
const O = require("../../js/frost/outfitter");
const T = require("../../js/frost/fittings");
const S = require("../../js/frost/sparring");
const wide = process.argv.includes("--wide");
const assets = (s) => [
  s.equip,
  s.bag,
  s.kits,
  s.arsenal,
  s.heritage,
  s.points,
  s.talents,
  s.discipline,
  s.stock,
];
const allItems = (s) => [...s.equip, ...s.bag, ...s.kits.chest].map((item) => JSON.stringify(item)).sort();
async function play({ open, origin, context, key, ready, saved, shot, act, check }) {
  const p = await open(context, "empty"),
    s = earned();
  s.time = Date.now();
  s.paused = true;
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.tutorial", "true");
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.quality.feedback", "0");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  const press = (code) => p.keyboard.press(code);
  const control = (cmd) => p.locator('#sparring [data-sp="' + cmd + '"]').first();
  const settle = () =>
    p.waitForFunction(() => document.querySelector(".sp-count span")?.textContent.startsWith("已完成"));
  const checkPanel = async (label) => {
    const fail = await p.evaluate(() => {
      const issues = [];
      for (const e of document.querySelectorAll(
        "#sparring header button,.sp-lineup,.sp-pins,.sp-pins button,.sp-count,.sp-source,.sp-explain,.sp-grid,.tf-title,.tf-actions,.tf-actions button"
      )) {
        const b = e.getBoundingClientRect();
        if (!b.width) continue;
        const tag = e.dataset.sp || e.dataset.act || e.className;
        if (
          b.left < 0 ||
          b.top < 0 ||
          b.right > innerWidth + 0.1 ||
          b.bottom > innerHeight + 0.1 ||
          e.clientWidth < e.scrollWidth - 1 ||
          (!e.matches(".sp-grid") && e.clientHeight < e.scrollHeight - 1)
        )
          issues.push(["clip", tag, e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]);
        if (
          e.matches("button,select") &&
          !e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
        )
          issues.push(["cover", tag]);
      }
      return issues;
    });
    assert.deepEqual(fail, []);
    await shot(p, label);
  };
  await press("i");
  await p.locator('#content [data-act="spar"]:visible').first().waitFor();
  await press("y");
  await control("auto").waitFor();
  await press("a");
  await p.waitForSelector(".sp-pins:visible");
  const start = Date.now();
  await settle();
  console.log("first shortlist + battles", Date.now() - start, "ms");
  await checkPanel("ranking");
  assert.equal(await control("protect").getAttribute("aria-pressed"), "true");
  assert.equal(await control("chest").getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator("#sparring tbody tr").count(), 12);
  await control("sort:3").click();
  const values = await p.locator("#sparring tbody td:nth-child(5)").allTextContents();
  const wounds = values.map((v) => Number(v.replaceAll(",", "")));
  assert.deepEqual(
    wounds,
    wounds.slice().sort((a, b) => a - b)
  );
  // Interrupt the first recalculation with two other changes.
  await control("pin:0").click();
  await control("protect").click();
  if (!wide) await control("chest").click();
  await settle();
  await control("sort:0").click();
  const ranking = p.locator("#sparring tbody tr:has(details)");
  const first = ranking.first();
  const i = Number((await first.locator("summary").innerText()).split("　")[0]) - 1;
  const g = new F.World(structuredClone(s));
  const task = O.search(O.open(g), 1, wide, false);
  let step;
  do {
    step = task.next();
  } while (!step.done);
  const rows = step.value.plans;
  const choice = rows[i];
  assert(choice);
  assert.equal(rows.length, await ranking.count());
  const plan = O.prepare(g, choice);
  assert(plan.changes.length);
  assert(!plan.changes.some((m) => !m.slot || (!wide && m.from === 2)));
  await first.locator("summary").click();
  assert.equal(await first.locator("details p").count(), plan.changes.length);
  await checkPanel("pinned");
  await first.locator('[data-sp^="seat:1:"]').click();
  assert.equal(await control("carry").innerText(), "核对换装");
  await press("b");
  await p.waitForSelector('#sparring[data-state="ready"]');
  await p.waitForFunction(() => document.querySelector(".sp-clock")?.textContent.includes("/ 4 s"));
  const avg = await p.locator(".sp-sum.sp-1 .sp-avg strong").innerText();
  const mean =
    Array.from({ length: S.bouts }, (_, i) => S.run(s, choice.gear, 0, 0, i).result.total).reduce(
      (a, b) => a + b
    ) / S.bouts;
  assert.equal(Number(avg.replaceAll(",", "")), Number(mean.toFixed(1)));
  await checkPanel("trial");
  await control("carry").click();
  await p.waitForSelector("#sparring", { state: "detached" });
  await p.waitForSelector('[data-act="tailorApply"]');
  assert.match(await p.locator(".tf-title").first().innerText(), /自动配装核对/);
  assert.deepEqual(assets(await saved(p)), assets(s));
  await checkPanel("confirm");
  assert(T.apply(g, plan));
  await act(p, "tailorApply");
  await p.waitForSelector('[data-act="tailorUndo"]');
  const beforeUndo = await saved(p);
  assert.deepEqual(allItems(s), allItems(beforeUndo));
  assert.deepEqual(assets(beforeUndo), assets(g.s));
  assert(F.load(JSON.stringify(beforeUndo), beforeUndo.time));
  await checkPanel("applied");
  await act(p, "tailorUndo");
  await p.locator(".tailor").waitFor({ state: "hidden" });
  const restored = await saved(p);
  assert.deepEqual(assets(restored), assets(s));
  assert(F.load(JSON.stringify(restored), restored.time));
  await p.reload();
  await ready(p);
  await press("i");
  await p.locator("#content .armory").waitFor();
  assert.deepEqual(assets(await saved(p)), assets(s));
  check();
  console.log("PASS worn, chest, bag, locked, pins, real damage, confirm/undo/reload", plan.changes.length);
}
desktop(wide ? "auto-kit-wide" : "auto-kit", play, {
  width: wide ? 1536 : 960,
  height: wide ? 900 : 600,
  timeout: 75000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
