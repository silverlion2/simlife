"use strict";
// One fresh campaign and only the public desktop inputs. Run through the
// actual renderer and encounter clock, then prove a retry cannot autoplay.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const viewport = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
desktop(
  "auto-battle" + (wide ? "-wide" : ""),
  async ({ open, ready, origin, act, shot, saved, check }) => {
    const p = await open(undefined, "empty");
    p.setDefaultTimeout(65000);
    await p.evaluate(() => {
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    });
    await p.goto(origin);
    await ready(p);
    const press = (k) => p.keyboard.press(k);
    const hit = (cmd) => act(p, cmd);
    const visible = (selector) => p.waitForSelector(selector);
    const active = () => p.getAttribute("#autoBattle", "aria-pressed");
    const preferences = () => p.evaluate(() => JSON.parse(localStorage.getItem("frost.pc.v1.tactics")));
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
    assert.equal(await p.isVisible("#autoBattle"), false);
    await press("Escape");
    await hit("controls");
    await hit("rebind:0");
    await press("6");
    await press("Escape");
    await press("Escape");
    await press("m");
    await hit("enter:0");
    await ready(p);
    await visible("#battlePlan");
    const hud = "#combatCameras button,#settings,#compass,#return,#battleOrder";
    await fit(hud);
    await press("F8");
    await visible(".ab-orders");
    await fit(".ab-orders button,.ab-help,.ab-line,.ab-actions");
    await press("2");
    await hit("abPot:0");
    await press("Escape");
    assert.equal(await active(), "false");
    assert.equal(await preferences(), null);
    await hit("abPanel");
    await visible(".ab-orders");
    assert.equal(await p.getAttribute('[data-act="abMode:0"]', "aria-pressed"), "true");
    assert(await p.isDisabled('[data-act="abFlag:aid"]'));
    await hit("abFlag:light");
    await hit("abReset");
    await press("3");
    await hit("abPot:3");
    await shot(p, "orders");
    await press("F7");
    await visible("#battleOrder");
    assert.equal(await active(), "true");
    const selected = await preferences();
    assert.equal(selected.mode, 2);
    assert.equal(selected.medicine, 3);
    assert(selected.light);
    await press("j");
    assert.equal(await active(), "true", "an unbound key cannot cancel");
    await press("6");
    assert.equal(await active(), "false", "the rebound strike takes over");
    await p.keyboard.down("w");
    await press("F7");
    assert.equal(await active(), "false", "a held direction has priority");
    await p.keyboard.up("w");
    await hit("abToggle");
    assert.equal(await active(), "true");
    await press("ArrowDown");
    assert.equal(await active(), "false");
    await press("F7");
    await p.mouse.click(viewport.width * 0.41, viewport.height * 0.61, { button: "right" });
    assert.equal(await active(), "false");
    await press("F7");
    assert.equal(await active(), "true");
    await hit("abToggle");
    assert.equal(await active(), "false");
    await press("F7");
    await p.locator("#skill0").click();
    assert.equal(await active(), "false");
    await press("F7");
    await press("F2");
    await ready(p);
    assert.equal(await active(), "true");
    await press("F3");
    await visible("#stillHud");
    await press("Escape");
    await ready(p);
    assert.equal(await active(), "true");
    await press("Escape");
    await visible('#window[data-page="menu"]');
    await press("Escape");
    assert.equal(await active(), "true");
    await press("F8");
    await visible(".ab-orders");
    assert.match(await p.textContent(".ab-line span"), /已托管/);
    await press("1");
    await hit("abApply");
    const prefs = await preferences();
    assert.equal(prefs.mode, 0);
    await visible("#battleOrder");
    await fit(hud);
    await shot(p, "near");
    await press("F2");
    await p.waitForFunction(
      () => !document.querySelector("#bossMeter").hidden || document.querySelector('[data-act="retry"]'),
      null,
      { timeout: 360000 }
    );
    await fit(hud);
    await shot(p, "duel");
    await p.waitForSelector('[data-act="retry"]', { timeout: 360000 });
    await visible(".ab-receipt");
    await shot(p, "result");
    // At narrow widths damage details become one long column. The
    // selected drop must be visible on arrival without scrolling or focus.
    for (const [width, height] of [
      [840, 520],
      [900, 540],
      [928, 540],
      [940, 540],
      [941, 540],
      [960, 540],
      [1024, 576],
      [1024, 600],
      [1280, 720],
      [viewport.width, viewport.height],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await visible(".best-drop .drop-build");
      await fit(".best-drop .drop-build, .best-drop .drop-visit, .best-drop .drop-turn button");
      const box = await p.evaluate(() => {
        const spread = document.querySelector(".combat-spread");
        const bottom = spread.getBoundingClientRect().bottom;
        const y = spread.querySelector(".drop-build").getBoundingClientRect().bottom;
        return { scroll: spread.scrollTop, remaining: bottom - y };
      });
      assert.equal(box.scroll, 0);
      assert(box.remaining >= -0.5, JSON.stringify({ width, height, box }));
      if (width === 840) await shot(p, "short-reward");
    }
    check();
    const after = await saved(p);
    assert(after.wins[0] > before.wins[0]);
    assert.equal(after.kindling.best[0], 1);
    assert(!("tactics" in after));
    assert(after.fights[0].orders);
    assert(after.fights[0].orders.taken >= 4);
    assert(after.fights[0].orders.ms[0] > 0);
    await hit("retry");
    await ready(p);
    await visible("#autoBattle");
    assert.equal(await active(), "false");
    await press("F7");
    assert.equal(await active(), "true");
    await press("t");
    await hit("home");
    await ready(p);
    assert.equal(await p.isVisible("#autoBattle"), false);
    await p.reload();
    await ready(p);
    await press("F9");
    await visible(".ab-run");
    assert.match(await p.textContent(".ab-log"), /末次在/);
    await p.locator(".ab-log").scrollIntoViewIfNeeded();
    await fit(".ab-log,.ab-split,.ab-counts");
    await shot(p, "history");
    await press("F9");
    await press("m");
    await hit("enter:0");
    await ready(p);
    await visible("#autoBattle");
    assert.equal(await active(), "false");
    await press("F8");
    await visible(".ab-orders");
    assert.equal(await p.getAttribute('[data-act="abPot:3"]', "aria-pressed"), "true");
    assert.deepEqual(await preferences(), prefs);
    await press("Escape");
    await press("t");
    await hit("home");
    await ready(p);
    assert.deepEqual((await saved(p)).wins, after.wins);
    console.log("Verified one assisted win, manual takeover, retry, retreat and profile reload", viewport);
  },
  viewport
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
