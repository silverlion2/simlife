"use strict";
// Orders can be prepared without opening a dungeon, rolling a spawn or
// using the city's packed ration. A click or key beyond this screen does
// commit a real departure. No test hook drives the 3D hero.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const P = require("./homecoming");
const wide = process.argv.includes("--wide");
const viewport = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
desktop(
  "departures" + (wide ? "-wide" : ""),
  async ({ open, key, origin, shot, saved, check, ready, act }) => {
    let p;
    const press = (k) => p.keyboard.press(k);
    const hit = (k) => act(p, k);
    const control = (k) => p.locator('[data-act="' + k + '"]:visible').first();
    const shown = (k) => p.waitForSelector(k, { timeout: 90000 });
    const chosen = (k) => control(k).getAttribute("aria-pressed");
    const underlying = async (s) => {
      const now = await saved(p);
      for (const k of ["bag", "equip", "wins", "kits"]) assert.deepEqual(now[k], s[k]);
      assert.equal(now.civic.packed, s.civic.packed);
    };
    async function fresh(s) {
      if (p) await p.close();
      p = await open(undefined, "empty");
      if (s) s.time = Date.now();
      await p.evaluate(
        ({ key, s }) => {
          localStorage.setItem("frost.quality", "fast");
          localStorage.setItem("frost.tutorial", "true");
          if (s) localStorage.setItem(key, JSON.stringify(s));
          else localStorage.removeItem(key);
        },
        { s, key }
      );
      await p.goto(origin);
      await ready(p);
      await press("m");
      await shown(".cross-board");
      check();
      return saved(p);
    }
    async function fit(name) {
      const missed = await p.evaluate(() => {
        const f = document.querySelector("#content"),
          frame = f.getBoundingClientRect();
        const errors = [];
        if (f.scrollWidth > f.clientWidth + 1 || f.scrollHeight > f.clientHeight + 1)
          errors.push(["scroll", f.scrollWidth - f.clientWidth, f.scrollHeight - f.clientHeight]);
        for (const a of f.querySelectorAll(
          "button,.ab-line,.ab-risk p,.ab-ship li,.sr-door,.ab-help,.sr-require,.cross-note span"
        )) {
          const r = a.getBoundingClientRect();
          if (!r.height || !r.width) continue;
          if (
            r.top < frame.top - 1 ||
            r.bottom > frame.bottom + 1 ||
            r.left < frame.left - 1 ||
            r.right > frame.right + 1 ||
            a.scrollWidth > a.clientWidth + 2 ||
            a.scrollHeight > a.clientHeight + 2 ||
            (a.matches("button:enabled") &&
              !a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          )
            errors.push([a.dataset.act || a.className, r.toJSON(), a.scrollWidth, a.clientWidth]);
        }
        return errors;
      });
      await shot(p, name);
      assert.deepEqual(missed, [], name + " " + JSON.stringify(missed));
    }
    const first = await fresh();
    await fit("first");
    await press("y");
    await shown(".ab-gates");
    assert.equal(await chosen("abZone:0"), "true");
    for (const i of [1, 2]) assert(await control("abZone:" + i).isDisabled());
    await fit("single");
    await press("r");
    await press("5");
    await hit("abQuality:3");
    await press("Escape");
    await shown(".cross-board");
    await underlying(first);
    await hit("abDepart");
    await shown(".ab-gates");
    assert.match(await p.innerText(".sr-door"), /仅本场/);
    await press("F8");
    await shown(".cross-board");
    await underlying(first);
    const packed = await fresh(require("./fittings-fixture").locker());
    await hit("abDepart");
    await press("F7");
    await shown(".ab-risk");
    assert.equal(await control("abStow").count(), 0);
    await fit("risk");
    await underlying(packed);
    await press("Escape");
    await shown(".ab-gates");
    await press("r");
    await press("3");
    await hit("abApply");
    await shown(".ab-risk");
    await hit("abBag");
    await shown('#window[data-page="bag"]');
    await underlying(packed);
    // A max-size order at the palace has fourteen distinct rows. It
    // must stay on screen without scrolling or accidentally starting.
    const full = require("./fittings-fixture").locker(1);
    full.kits.chest.length = 23;
    const campaign = P.voyage(3);
    campaign.home();
    campaign.s.bag = full.bag;
    campaign.s.kits.chest = full.kits.chest;
    const loaded = await fresh(campaign.s);
    await hit("abDepart");
    await hit("abZone:2");
    await hit("abApply");
    await shown(".ab-ship");
    const view = () =>
      p.locator(".ab-ship li").evaluateAll((els) => els.map((el) => Number(el.dataset.slot)));
    assert.equal((await view()).length, 14);
    await fit("fourteen");
    await press("Escape");
    await shown(".ab-gates");
    await underlying(loaded);
    // Now play a save in which all 32 items were earned. Leave the
    // first 26 free in the bag and put exactly six extras in the locker.
    const earned = await fresh(require("./sorties-fixture")(6).s);
    assert.equal(earned.bag.length, 32);
    const S = require("../../js/frost/sorties");
    const expected = P.run(3, structuredClone(earned));
    const rows = S.packing(S.offer(expected, 0, 1)).indices;
    assert.equal(rows.length, 6);
    assert(require("../../js/frost/kits").transfer(expected, false, rows));
    await press("y");
    await press("r");
    await press("3");
    await press("F7");
    await shown(".ab-ship");
    await fit("porter");
    await underlying(earned);
    assert.deepEqual(await view(), rows);
    await press("Escape");
    await shown(".sr-orders");
    await press("F7");
    await shown(".ab-ship");
    await underlying(earned);
    if (wide) await hit("abStow");
    else await press("v");
    await ready(p);
    await shown("#autoBattle");
    await p.waitForSelector('#srReceipt[data-reason="room"]', { timeout: 240000 });
    const sent = await saved(p);
    assert.equal(sent.wins[0], earned.wins[0] + 1);
    assert.deepEqual(sent.kits, expected.s.kits);
    assert.deepEqual(sent.bag.slice(0, 26), expected.s.bag);
    assert.deepEqual(sent.equip, earned.equip);
    assert(sent.bag.length > 26);
    assert.equal(sent.fights[0].orders.taken, 0);
    await shot(p, "stowed");
    await p.reload();
    await ready(p);
    await underlying(sent);
    assert(!(await p.locator("#srReceipt:visible").count()));
    console.log("PASS early packing", rows, sent.bag.length, sent.kits.chest.length);
    const g = P.voyage(3);
    g.home();
    const latest = await fresh(g.s);
    await hit("kindling:1");
    await hit("rank:1");
    await control("enter:1").focus();
    await press("y");
    await shown(".ab-gates");
    assert.equal(await chosen("abZone:1"), "true");
    assert(await control("abFlag:light").isDisabled());
    await press("ArrowLeft");
    assert.equal(await chosen("abZone:0"), "true");
    await press("ArrowLeft");
    assert.equal(await chosen("abZone:2"), "true");
    await press("Escape");
    await shown(".cross-board");
    assert.match(await p.innerText(".cross-shift"), /第 2 阶/);
    await press("y");
    assert.equal(await chosen("abZone:2"), "true");
    await press("Escape");
    await hit("kindling:0");
    await hit("abDepart");
    await hit("abZone:0");
    await press("2");
    await fit("prepare");
    await press("r");
    await press("3");
    await hit("abStore");
    await fit("plan");
    await underlying(latest);
    await press("F7");
    await ready(p);
    await shown("#autoBattle");
    assert.equal(await p.getAttribute("#autoBattle", "aria-pressed"), "true");
    await p.waitForFunction(() => document.querySelector("#battlePlan b")?.textContent.endsWith("1/3"));
    await shot(p, "started");
    await p.waitForSelector('#srReceipt[data-reason="wait"]', { timeout: 240000 });
    await press("F7");
    await shown('#srReceipt[data-reason="manual"]');
    const after = await saved(p);
    const r = after.fights[0];
    assert.equal(r.zone, 0);
    assert.equal(r.tier, 2);
    assert.equal(r.result, 1);
    assert.equal(r.orders.taken, 0);
    assert(r.ms > 0);
    assert.equal(r.orders.ms[1], r.ms);
    assert.equal(after.wins[0], latest.wins[0] + 1);
    assert.deepEqual(after.kits.chest, latest.kits.chest);
    await shot(p, "receipt");
    await hit("home");
    await ready(p);
    console.log("PASS preflight", viewport, r.ms, r.orders.ms);
  },
  viewport
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
