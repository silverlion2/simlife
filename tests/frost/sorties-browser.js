"use strict";
// Exercise series with real input and unmodified combat timings, loot and storage.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const chest = process.argv.includes("--chest");
function packed() {
  const F = require("../../js/frost/model");
  const K = require("../../js/frost/kits");
  const g = require("./sorties-fixture")(5);
  assert(K.transfer(g, false, [1]));
  const s = g.s;
  assert.equal(s.bag.length, 26);
  assert.equal(s.kits.chest.length, 1);
  s.time = Date.now();
  const load = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(load.bag, s.bag);
  assert.deepEqual(load.kits.chest, s.kits.chest);
  return s;
}
const viewport = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
desktop(
  "sorties" + (chest ? "-chest" : "") + (wide ? "-wide" : ""),
  async ({ open, ready, origin, act, shot, saved, check, key }) => {
    const p = await open(undefined, "empty");
    p.setDefaultTimeout(120000);
    await p.evaluate(() => {
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    });
    if (chest)
      await p.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s: packed() });
    await p.goto(origin);
    await ready(p);
    const press = (k) => p.keyboard.press(k);
    const hit = (cmd) => act(p, cmd);
    const visible = (selector) => p.waitForSelector(selector);
    const active = () => p.getAttribute("#autoBattle", "aria-pressed");
    // Headless browser windows otherwise remain focused. Send the same
    // notifications as switching monitors, without changing visibility,
    // animation frames, storage or the battle clock.
    const switchWindow = (name) =>
      p.evaluate((type) => {
        if (document.hidden) throw Error("tab was hidden");
        window.dispatchEvent(new Event(type));
      }, name);

    async function fit(selector) {
      const missed = await p.evaluate((sel) => {
        const issues = [];
        for (const e of document.querySelectorAll(sel)) {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const hit = document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5);
          if (
            r.x < -0.1 ||
            r.right > innerWidth + 0.1 ||
            r.y < -0.1 ||
            r.bottom > innerHeight + 0.1 ||
            (e.id !== "compass" && e.scrollWidth > e.clientWidth + 2) ||
            (e.matches("button:enabled") && !e.contains(hit))
          )
            issues.push([e.id || e.dataset.act || e.className, hit?.outerHTML.slice(0, 100), r.toJSON()]);
        }
        const danger = ["#focusFoe", "#return", "#beat", "#bossMeter"];
        for (const el of document.querySelectorAll("#battleAssist button")) {
          if (el.closest("[hidden],[inert]")) continue;
          const r = el.getBoundingClientRect();
          for (const target of danger) {
            const other = document.querySelector(target);
            if (!other) continue;
            const b = other.getBoundingClientRect();
            if (
              b.width &&
              b.height &&
              r.left < b.right &&
              b.left < r.right &&
              r.top < b.bottom &&
              b.top < r.bottom
            )
              issues.push([el.id, target, r.toJSON(), b.toJSON()]);
          }
        }
        return issues;
      }, selector);
      assert.deepEqual(missed, []);
    }

    const before = await saved(p);
    const tactics = () => p.evaluate(() => JSON.parse(localStorage.getItem("frost.pc.v1.tactics")));
    const on = (cmd) => p.getAttribute('[data-act="' + cmd + '"]', "aria-pressed");
    const waiting = async (reason) => {
      await p.waitForSelector('#srReceipt[data-reason="' + reason + '"]', { timeout: 360000 });
      await fit("#srReceipt,#srReceipt button,.sr-end,.sr-summary,.sr-reason,.outcome [data-act=retry]");
      check();
    };
    const room = async (n) => {
      await p.waitForFunction(
        (n) => document.querySelector("#battlePlan b")?.textContent.endsWith(n + "/3"),
        n,
        { timeout: 180000 }
      );
      await p.waitForSelector("#transition", { state: "hidden" });
      assert.equal(await active(), "true");
      await fit("#autoBattle,#battlePlan,#battleOrder");
    };
    const layout = ".sr-orders button,.sr-orders .ab-line,.sr-orders p,.sr-require";
    await press("m");
    await hit("enter:0");
    await ready(p);
    await visible("#battlePlan");
    await press("F8");
    await visible(".sr-door");
    assert.equal(await on("abWindow"), "false");
    await press("p");
    assert.equal(await on("abWindow"), "true");
    await hit("abReset");
    assert.equal(await on("abWindow"), "false");
    await fit(".sr-door,.sr-door button,.sr-door small");
    await press("r");
    await visible(".sr-orders");
    await fit(layout);
    assert.equal(await on("abCount:1"), "true");
    assert(await p.isDisabled('[data-act="abSlot:4"]'));
    if (chest) {
      const start = before.bag,
        kept = before.kits.chest;
      assert.equal(start.length, 26);
      assert.equal(kept.length, 1);
      const gear = (snapshot) => {
        assert.deepEqual(snapshot.bag.slice(0, start.length), start);
        assert.deepEqual(snapshot.equip, before.equip);
        assert.deepEqual(snapshot.kits.chest.slice(0, kept.length), kept);
        return snapshot.bag.slice(start.length);
      };
      await press("3");
      await hit("abStore");
      await fit(layout);
      await shot(p, "plan");
      await press("F7");
      await room(1);
      await waiting("wait");
      const first = await saved(p),
        drops = gear(first);
      assert(drops.length);
      assert.equal(drops.length, first.fights[0].gear);
      assert.deepEqual(first.kits.chest, kept);
      const summary = () => p.innerText("#srReceipt .sr-summary small");
      assert.equal(await summary(), "已入库 0 件　下场前再存 " + drops.length + " 件");
      await shot(p, "pending");
      await hit("srNext");
      await room(2);
      const next = await saved(p);
      assert.deepEqual(gear(next), []);
      assert.deepEqual(next.kits.chest, kept.concat(drops));
      await waiting("wait");
      const second = await saved(p),
        more = gear(second);
      assert.equal(second.wins[0], before.wins[0] + 2);
      assert(more.length);
      assert.equal(more.length, second.fights[0].gear);
      assert.deepEqual(second.kits.chest, kept.concat(drops));
      assert.equal(await summary(), "已入库 " + drops.length + " 件　下场前再存 " + more.length + " 件");
      await shot(p, "stored");
      await p.hover('[data-act="srStop"]');
      await p.mouse.down();
      try {
        assert.equal(await p.getAttribute("#srReceipt", "data-reason"), "manual");
      } finally {
        await p.mouse.up();
      }
      await waiting("manual");
      assert.equal(await summary(), "已入库 " + drops.length + " 件");
      await shot(p, "halt");
      await hit("home");
      await ready(p);
      await p.reload();
      await ready(p);
      const last = await saved(p);
      assert.deepEqual(last.wins, second.wins);
      assert.deepEqual(gear(last), more);
      assert.deepEqual(last.kits.chest, kept.concat(drops));
      assert(!(await p.isVisible("#srReceipt")));
      console.log("PASS locker", viewport, {
        unmoved: start.length + kept.length,
        stored: drops.length,
        cancelled: more.length,
      });
      return;
    }
    await press("5");
    await hit("abQuality:3");
    await hit("abSlot:4");
    assert.equal(await on("abStore"), "false");
    await hit("abStore");
    assert.equal(await on("abStore"), "true");
    assert.equal(await on("abSlot:4"), "true");
    await fit(layout);
    await shot(p, "goal");
    await press("r");
    await visible(".sr-door");
    assert.match(await p.textContent(".sr-door"), /传说 · 头盔/);
    await fit(".sr-door,.sr-door button,.sr-door small");
    await hit("abWindow");
    assert.equal(await on("abWindow"), "true");
    await press("Escape");
    assert.equal(await active(), "false");
    await press("F8");
    assert.equal(await on("abWindow"), "false");
    await hit("abSeries");
    assert.equal(await on("abStore"), "false");
    assert.equal(await on("abCount:1"), "true");
    await press("3");
    await hit("abQuality:2");
    await hit("abSlot:0");
    await fit(layout);
    await press("F7");
    await room(1);
    assert(!("plan" in (await tactics())));
    assert(!("count" in (await tactics())));
    await waiting("goal");
    const first = await saved(p);
    assert.equal(first.wins[0], before.wins[0] + 1);
    assert(first.bag.some((o) => o.tier >= 2 && o.slot === 0));
    assert.match(await p.innerText(".sr-reason"), /(稀有|传说)武器/);
    assert(!(await p.isVisible('[data-act="srNext"]')));
    await fit(".best-drop .drop-visit,.best-drop .drop-turn button");
    await shot(p, "weapon");
    await hit("retry");
    await ready(p);
    await visible("#battlePlan");
    assert.equal(await active(), "false");
    await press("F8");
    assert.equal(await on("abWindow"), "false");
    if (wide) {
      await press("p");
      assert.equal(await on("abWindow"), "true");
      await shot(p, "window");
    }
    await press("r");
    await press("3");
    assert.equal(await on("abQuality:0"), "true");
    assert.equal(await on("abStore"), "false");
    await hit("abStore");
    await fit(layout);
    await hit("abApply");
    await room(1);
    if (wide) await switchWindow("blur");
    await waiting("wait");
    await shot(p, "pause");
    const w = await saved(p);
    assert.equal(w.wins[0], first.wins[0] + 1);
    // An unapproved visible window must hold at the same time until
    // focus returns. An opted-in one should reach the next room on its own.
    if (!wide) {
      await switchWindow("blur");
      const left = await p.innerText("[data-sr-time]");
      assert.equal(await p.innerText("[data-sr-label]"), "已暂停");
      await shot(p, "held");
      await p.waitForTimeout(1300);
      assert.equal(await p.innerText("[data-sr-time]"), left);
      await switchWindow("focus");
      assert.equal(await p.innerText("[data-sr-label]"), "下一场");
    }
    await room(2);
    if (wide) await switchWindow("focus");
    assert(!("across" in (await tactics())));
    await shot(p, "second");
    await waiting("wait");
    const stop = wide ? "quota" : "manual";
    if (wide) {
      await hit("srNext");
      await room(3);
    } else await press("F7");
    await waiting(stop);
    await shot(p, "finish");
    const after = await saved(p),
      games = wide ? 3 : 2;
    assert.equal(after.wins[0], first.wins[0] + games);
    assert.equal(after.fights.length, 1 + games);
    assert(after.laps > before.laps);
    const rec = after.fights.slice(0, games);
    for (const row of rec) {
      assert.equal(row.zone, 0);
      assert.equal(row.mode, 0);
      assert.equal(row.tier, 1);
      assert.equal(row.result, 1);
      // The first battle starts before the player opens F8. Automatic
      // departures take control before the next arena's first tick.
      if (row === rec.at(-1)) assert(row.orders.ms[0] > 0 && row.orders.ms[0] <= row.ms);
      else assert.equal(row.orders.ms[0], row.ms);
      assert.equal(row.orders.taken, 0);
    }
    const text = await p.innerText(".sr-summary");
    for (const [id, label] of [
      ["gold", "金币"],
      ["core", "魂核"],
      ["gear", "留存"],
    ]) {
      const total = rec.reduce((sum, x) => sum + x[id], 0);
      assert(text.includes(label + " " + total), text);
    }
    assert(!("series" in after));
    assert(!("sorties" in after));
    await hit("home");
    await ready(p);
    await p.reload();
    await ready(p);
    assert.deepEqual((await saved(p)).wins, after.wins);
    assert(!(await p.isVisible("#srReceipt")));
    assert(!(await p.isVisible("#autoBattle")));
    console.log("PASS series", stop, viewport, after.wins[0], text);
  },
  viewport
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
