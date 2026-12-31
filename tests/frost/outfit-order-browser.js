"use strict";
// A real new save produces the weapon. A second, equipped campaign tests
// the row selector under full storage, duplicate rolls and protection.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const O = require("../../js/frost/outfitter");
const T = require("../../js/frost/fittings");
const S = require("../../js/frost/sparring");
const desktop = require("./pc-fixture");
const { locker } = require("./fittings-fixture");
const wide = process.argv.includes("--wide");
const viewport = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
const items = (s) => [
  s.equip,
  s.bag,
  s.kits,
  s.talents,
  s.points,
  s.heritage,
  s.arsenal,
  s.discipline,
  s.fights,
];
const result = (it) => {
  let n;
  do n = it.next();
  while (!n.done);
  return n.value;
};
desktop(
  "outfit-order" + (wide ? "-wide" : ""),
  async ({ open, origin, ready, saved, act, shot, check, key }) => {
    let p;
    const press = (k) => p.keyboard.press(k);
    const go = (k) => act(p, k);
    const button = (k) => p.locator('#sparring [data-sp="' + k + '"]').first();
    const wish = (k) => p.locator('#sparring [data-wish="' + k + '"]');
    const pick = (i) => p.locator('[data-wear="' + i + '"]');
    const seen = (q) => p.waitForSelector(q, { timeout: 180000 });
    const values = () =>
      p.locator(".sp-request select").evaluateAll((els) => els.map((e) => Number(e.value)));
    const settle = () =>
      p.waitForFunction(() => document.querySelector(".sp-count span")?.textContent.startsWith("已完成"));
    const getChosen = () =>
      p
        .locator("#sparring .sp-fixed")
        .evaluateAll((els) => els.map((e) => Number(e.dataset.sp.split(":")[1])));
    const stage = ".sp-request";
    const savedItems = async (s) => assert.deepEqual(items(await saved(p)), items(s));
    async function boot(s) {
      if (p) await p.close();
      p = await open(undefined, "empty");
      if (s) s.time = Date.now();
      await p.evaluate(
        ({ key, s }) => {
          if (s) localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.quality", "fast");
          localStorage.setItem("frost.tutorial", "true");
        },
        { key, s }
      );
      await p.goto(origin);
      await ready(p);
    }
    async function fit(label) {
      const errors = await p.evaluate(() => {
        const errors = [];
        const sel =
          ".drop-visit,.drop-build,.drop-turn button,#sparring .sp-pins button,#sparring .sp-explain,.sp-test-note,.sp-request button,.sp-drawer,.sp-drawer select,.sp-drawer label,.sp-choice-head span,.sp-request,.sp-drawers";
        for (const e of document.querySelectorAll(sel)) {
          if (e.closest("[hidden],[inert]")) continue;
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (
            r.x < -0.2 ||
            r.y < -0.2 ||
            r.bottom > innerHeight + 0.2 ||
            r.right > innerWidth + 0.2 ||
            (!e.matches("select") &&
              (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2)) ||
            (e.matches("button:enabled,select") && !e.contains(el))
          )
            errors.push([
              e.dataset.sp || e.dataset.wear || e.className,
              r.toJSON(),
              e.scrollWidth - e.clientWidth,
              e.scrollHeight - e.clientHeight,
            ]);
        }
        return errors;
      });
      await shot(p, label);
      assert.deepEqual(errors, [], JSON.stringify(errors));
    }
    async function checkOnly(initial, config) {
      const g = new F.World(structuredClone(initial)),
        book = O.open(g);
      const batch = result(
        O.search(book, config.keep || 0, config.chest ?? true, config.protect ?? true, config.chosen)
      );
      const choice = batch.plans[0];
      const plan = O.prepare(g, choice);
      const quantity = config.chosen.filter((n) => n >= 0).length;
      assert.equal(choice.details.length, quantity);
      const row = p
        .locator("#sparring tbody tr:has(details)")
        .filter({ has: p.locator("summary").filter({ hasText: /^1　/ }) });
      await row.locator("summary").click();
      for (const { from, at, name } of choice.details)
        assert((await row.innerText()).includes(name + " · " + T.origins[from] + (at + 1)));
      await row.locator('[data-sp^="seat:1:"]').click();
      await press("b");
      await seen('#sparring[data-state="ready"]');
      const avg = await p.locator(".sp-sum.sp-1 .sp-avg strong").innerText();
      const mean =
        Array.from({ length: S.bouts }, (_, i) => S.run(initial, choice.gear, 0, 0, i).result.total).reduce(
          (a, b) => a + b
        ) / S.bouts;
      assert.equal(Number(avg.replaceAll(",", "")), Number(mean.toFixed(1)));
      await shot(p, "side-" + quantity);
      await button("carry").click();
      await seen('[data-act="tailorApply"]');
      await savedItems(initial);
      assert(T.apply(g, plan));
      await go("tailorApply");
      await seen('[data-act="tailorUndo"]');
      await savedItems(g.s);
      await go("tailorUndo");
      await p.waitForSelector(".tailor", { state: "hidden" });
      await savedItems(initial);
      await p.reload();
      await ready(p);
      await savedItems(initial);
      console.log("Verified physical swaps, exact average, undo and reload", quantity);
    }
    await boot();
    await press("m");
    await press("y");
    await press("r");
    await press("3");
    await go("abQuality:2");
    await go("abSlot:0");
    await press("F7");
    await seen('#srReceipt[data-reason="goal"]');
    await fit("goal");
    const first = await saved(p);
    const prize = first.bag.filter((x) => x.slot === 0 && x.tier >= 2)
      .sort((a,b)=>b.tier-a.tier||F.power(b)-F.power(a))[0];
    assert(prize);
    if (wide) await go("fitPrize");
    else await press("y");
    await seen(".sp-pins");
    await settle();
    await savedItems(first);
    assert.deepEqual(await getChosen(), [0]);
    await fit("shortlist");
    await press("x");
    await seen(stage);
    assert.equal((await values())[0], 12 + first.bag.indexOf(prize));
    await fit("reward");
    await wish("clear").click();
    assert((await values()).every((i) => i === -1));
    await wish("preferred").click();
    assert.equal((await values())[0], 12 + first.bag.indexOf(prize));
    await press("Escape");
    await p.waitForSelector(stage, { state: "detached" });
    assert.deepEqual(await getChosen(), [0]);
    const chosen = O.loose();
    chosen[0] = 12 + first.bag.indexOf(prize);
    await checkOnly(first, { chosen });
    // A packed fixture exercises the two origins, including identical items.
    const s = locker(1);
    s.paused = true;
    s.kits.chest[1] = structuredClone(s.bag[1]);
    await boot(s);
    await press("i");
    await seen(".armory");
    await press("y");
    await seen("#sparring");
    await press("a");
    await seen(".sp-pins");
    await button("fix").click();
    await seen(stage);
    await pick(0).selectOption("12");
    assert(await wish("run").isDisabled());
    assert.match(await p.innerText(".sp-test-note"), /锁定/);
    await fit("locked");
    await wish("protect").click();
    await pick(1).selectOption("49");
    await pick(6).selectOption("6");
    await pick(4).selectOption("64");
    await wish("chest").click();
    assert(await wish("run").isDisabled());
    assert.match(await p.innerText(".sp-test-note"), /私库/);
    await wish("chest").click();
    await fit("pieces");
    await wish("run").click();
    await settle();
    assert.deepEqual(await getChosen(), [0, 1, 4]);
    assert.equal(await button("pin:6").getAttribute("aria-pressed"), "true");
    await fit("several");
    await button("chest").click();
    await seen(stage);
    assert(await wish("run").isDisabled());
    await press("Escape");
    await p.waitForSelector(stage, { state: "detached" });
    assert.equal(await button("chest").getAttribute("aria-pressed"), "true");
    await button("pin:4").click();
    await settle();
    assert.deepEqual(await getChosen(), [0, 1]);
    const two = O.loose();
    two[0] = 12;
    two[1] = 49;
    await checkOnly(s, { chosen: two, protect: false, keep: 1 << 6 });
    check();
    console.log("PASS constrained auto-fit and reward shortcut", viewport);
  },
  viewport
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
