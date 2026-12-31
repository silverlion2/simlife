"use strict";
// Only the shipped controls are used. One outing is watched end to end,
// another is interrupted by the player and entered again from F7.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const size = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
desktop(
  "spectator" + (wide ? "-wide" : ""),
  async ({ origin, open, ready, saved, shot, act, check }) => {
    const p = await open(undefined, "empty");
    await p.evaluate(() => {
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    });
    const press = (k) => p.keyboard.press(k);
    const hit = (k) => act(p, k);
    const seen = (q) => p.waitForSelector(q, { timeout: 240000 });
    const hidden = (q) => p.waitForSelector(q, { state: "hidden", timeout: 240000 });
    const cam = () => p.evaluate(() => localStorage.getItem("frost.quality.camera"));
    const pref = () => p.evaluate(() => localStorage.getItem("frost.pc.v1.tactics.watch"));
    const control = ".ab-watch";
    const watch = "#game.observing #watchDesk";
    const showing = async () => assert.equal(await p.getAttribute("#autoBattle", "aria-pressed"), "true");
    const fit = async (label) => {
      const errors = await p.evaluate(() => {
        const rect = [],
          bad = [];
        for (const e of document.querySelectorAll(
          "#status,#place,#watchStrip,#watchKeys button,#expedition,.sr-door button,.sr-door small"
        )) {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height || e.closest("[inert]")) continue;
          const id = e.id || e.dataset.act || e.nodeName;
          if (
            r.x < -0.2 ||
            r.y < -0.2 ||
            r.right > innerWidth + 0.2 ||
            r.bottom > innerHeight + 0.2 ||
            (e.matches("button") &&
              (!e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ||
                e.scrollWidth > e.clientWidth + 2 ||
                e.scrollHeight > e.clientHeight + 2))
          )
            bad.push([id, r.toJSON(), e.scrollWidth, e.clientWidth]);
          for (const [name, other] of rect)
            if (
              Math.min(r.right, other.right) - Math.max(r.left, other.left) > 1 &&
              Math.min(r.bottom, other.bottom) - Math.max(r.top, other.top) > 1
            )
              bad.push([name, id]);
          rect.push([id, r]);
        }
        return bad;
      });
      await shot(p, label);
      assert.deepEqual(errors, [], JSON.stringify(errors));
      check();
    };
    await p.goto(origin);
    await ready(p);
    const before = await saved(p),
      camera = await cam();
    await press("m");
    await press("y");
    await seen(control);
    assert.equal(await p.getAttribute(control, "aria-pressed"), "false");
    await press("F10");
    await seen(control + '[aria-pressed="true"]');
    await press("Escape");
    assert.equal(await pref(), null);
    await press("y");
    await seen(control + '[aria-pressed="false"]');
    await hit("abWatch");
    await seen(control + '[aria-pressed="true"]');
    await fit("selected");
    await press("F7");
    await ready(p);
    await seen(watch);
    await showing();
    assert.equal(await pref(), "1");
    for (const sel of ["#actions", "#nav", "#combatCameras", "#effects", "#focusFoe"])
      assert(!(await p.isVisible(sel)), sel);
    if (!(await p.isVisible("#mini"))) await press("Backquote");
    await seen("#mini");
    await fit("first");
    await press("F10");
    await seen("#autoBattle");
    await hidden(watch);
    await showing();
    assert.equal(await pref(), "0");
    await press("F8");
    await seen(control + '[aria-pressed="false"]');
    await press("F10");
    await press("F7");
    await seen(watch);
    await showing();
    await hit("abPanel");
    await seen(control + '[aria-pressed="true"]');
    await press("Escape");
    await seen(watch);
    await press("F3");
    await seen("#stillHud");
    assert(!(await p.isVisible("#watchDesk")));
    await press("Escape");
    await ready(p);
    await seen(watch);
    await showing();
    assert.equal(await cam(), camera);
    await p.waitForFunction(() => document.querySelector("#watchLens").textContent === "近身", undefined, {
      timeout: 240000,
    });
    await seen("#bossMeter");
    assert.equal(await cam(), camera);
    await showing();
    await fit("lord");
    await press("F10");
    await seen("#battleCam");
    assert.equal(await p.getAttribute("#battleCam", "aria-pressed"), "false");
    await press("F10");
    await seen(watch);
    await p.waitForFunction(() => document.querySelector("#watchLens").textContent === "近身");
    await press("F2");
    await p.waitForFunction(() => document.querySelector("#watchLens").textContent === "俯视");
    await fit("choice");
    await showing();
    await seen('[data-act="home"]');
    assert(!(await p.isVisible("#watchDesk")));
    const battle = await saved(p);
    assert.equal(battle.wins[0], before.wins[0] + 1);
    assert(battle.laps > before.laps);
    assert.equal(battle.fights[0].orders.taken, 0);
    assert.equal(battle.fights[0].orders.ms[0], battle.fights[0].ms);
    assert(!("watch" in battle));
    await hit("home");
    await ready(p);
    await hidden("#watchDesk");
    assert(!(await p.locator("#game.observing").count()));
    await p.reload();
    await ready(p);
    await press("m");
    await hit("enter:0");
    await ready(p);
    await seen("#autoBattle");
    await hidden(watch);
    await press("F7");
    await seen(watch);
    await press("w");
    await hidden(watch);
    await seen("#actions");
    assert.equal(await p.getAttribute("#autoBattle", "aria-pressed"), "false");
    await press("F7");
    await seen(watch);
    await hit("abToggle");
    await hidden(watch);
    await seen("#actions");
    await press("F7");
    await seen(watch);
    await p.mouse.click(size.width * 0.52, size.height * 0.59);
    await hidden(watch);
    await seen("#actions");
    assert.equal(await p.getAttribute("#autoBattle", "aria-pressed"), "false");
    check();
    console.log("PASS spectator, camera, handoff, tactics and side party", size, battle.fights[0].ms);
  },
  size
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
