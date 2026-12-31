"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const N = require("./nightwatch"),
  C = require("../../js/frost/caravan");
const F = require("../../js/frost/model");
const PC = require("../../js/frost/desktop");
const P = require("./homecoming");
const A = require("../../js/frost/arena");
const R = require("../../js/frost/regalia");
function beyond() {
  const h = N.advanced();
  for (let rank = 2; rank < 4; rank++)
    for (let i = 0; i < 3; i++) {
      if (h.s.wins[i] >= rank) continue;
      assert(h.enter(i, rank));
      assert.equal(P.duel(h, true), "victory");
      h.home();
      P.improve(h);
    }
  return h;
}
desktop(
  "crossroads",
  async ({ open, context, profile, origin, key, shot, ready, act, check, saved }) => {
    const press = (p, key) => p.keyboard.press(key);
    const seen = (p, page) => p.waitForSelector('#window[data-page="' + page + '"]', { state: "visible" });
    async function load(ctx, s, width = 960, height = 600, pc = PC.fresh()) {
      const p = await open(ctx, "empty");
      await p.setViewportSize({ width, height });
      p.on("pageerror", (e) => console.error(e.stack));
      await p.evaluate(
        ([key, s, pc]) => {
          s.time = Date.now();
          localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.pc.v1", JSON.stringify(pc));
        },
        [key, s, pc],
      );
      await p.goto(origin);
      await ready(p);
      await press(p, "m");
      await seen(p, "gates");
      return p;
    }
    async function layout(p, label) {
      await shot(p, label);
      const { x, y, n, missing } = await p.locator("#content").evaluate((m) => {
        const b = m.getBoundingClientRect();
        return {
          x: m.scrollWidth - m.clientWidth,
          y: m.scrollHeight - m.clientHeight,
          n: m.querySelectorAll("canvas[data-boss]").length,
          missing: [...m.querySelectorAll("button, .cross-head, .cross-head h2, .cross-head kbd")]
            .filter((a) => {
              const r = a.getBoundingClientRect();
              return (
                !a.offsetWidth ||
                (a.tagName === "H2" && r.height > a.parentElement.clientHeight + 2) ||
                a.scrollWidth > a.clientWidth + 2 ||
                r.bottom > b.bottom + 1 ||
                r.top < b.top - 1
              );
            })
            .map((a) => a.dataset.act || a.textContent),
        };
      });
      assert.equal(n, 3);
      assert.deepEqual(missing, []);
      assert(x <= 1 && y <= 1);
      // Walk the actual directional focus graph, including every enabled rank,
      // destination and action. Each visit starts where the keyboard opens.
      const unseen = await p.locator(".cross-board").evaluate((m) => {
        const buttons = new Set(m.querySelectorAll("button:enabled"));
        const seen = new Set(),
          queue = [m.querySelector(".cross-enter:enabled")];
        while (queue.length) {
          const item = queue.shift();
          if (!buttons.has(item) || seen.has(item)) continue;
          seen.add(item);
          for (const code of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
            item.focus();
            item.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
            queue.push(document.activeElement);
          }
        }
        document.activeElement.blur();
        return [...buttons].filter((b) => !seen.has(b)).map((b) => b.dataset.act);
      });
      assert.deepEqual(unseen, []);
    }
    let p = await load(context, F.initial());
    await layout(p, "first");
    assert.match(await p.locator(".cross-wild").textContent(), /北门旷野/);
    await press(p, "ArrowRight");
    await press(p, "ArrowRight");
    await press(p, "Enter");
    await seen(p, "lantern");
    const routes = [
      ["F10", "depot"],
      ["F4", "bastion"],
      ["h", "tide"],
      ["F7", "trade"],
      ["n", "atlas"],
      ["F1", "fieldbook"],
      ["o", "civic"],
      ["p", "party"],
    ];
    for (const [k, page] of routes) {
      await press(p, "Escape");
      await p.waitForSelector("#veil", { state: "hidden" });
      await press(p, "m");
      await seen(p, "gates");
      await press(p, k);
      await seen(p, page);
      console.log("Route", k, page);
    }
    assert.deepEqual((await saved(p)).wins, [0, 0, 0]);
    await context.close();
    check();
    const mid = await profile();
    const g = N.opening();
    assert(C.enter(g, 0));
    g.home();
    const shifted = PC.fresh();
    PC.assign(shifted, 8, "ShiftRight");
    PC.assign(shifted, 0, "Space");
    p = await load(mid, g.s, 960, 600, shifted);
    await layout(p, "stop");
    await press(p, "=");
    await p.waitForSelector('.cross-step[data-act="rank:1"]:disabled');
    assert(await p.isDisabled('[data-act="enter:1"]'));
    assert(await p.isEnabled('[data-act="enter:0"]'));
    await shot(p, "second-rank");
    await press(p, "-");
    assert(await p.isEnabled('[data-act="enter:1"]'));
    await act(p, "postOpen");
    await seen(p, "depot");
    await p.waitForSelector('[data-act="postResume"]');
    await press(p, "Escape");
    await p.waitForSelector("#veil", { state: "hidden" });
    await press(p, "m");
    await seen(p, "gates");
    await press(p, "ShiftRight+g");
    await p.waitForSelector("#roamGuide:visible");
    assert(!await p.locator("#pilotDesk").isVisible());
    await mid.close();
    check();
    const nearing = await profile();
    const full = require("./fittings-fixture").locker();
    const swapped = PC.fresh();
    PC.assign(swapped, 8, "KeyJ");
    p = await load(nearing, full, 960, 600, swapped);
    const danger = p.locator(".cross-load");
    await danger.waitFor();
    assert.match(await danger.textContent(), /均满/);
    await p.locator('[data-act="enter:0"]').hover();
    await layout(p, "full-pack");
    await p.mouse.move(4,4);
    await act(p,"kindling:1");
    await p.locator('[data-act="enter:0"]').focus();
    assert.match(await danger.textContent(), /自动分解/);
    assert.equal(await p.locator(".cross-abbey kbd").textContent(), "X");
    assert.equal(await p.locator(".cross-pilot kbd").textContent(), "J");
    await press(p, "x");
    await seen(p, "abbey");
    await press(p, "Escape");
    await p.waitForSelector("#veil", { state: "hidden" });
    await press(p, "m");
    await seen(p, "gates");
    await press(p, "j");
    await p.waitForSelector("#pilotDesk:visible");
    await nearing.close();
    check();
    const finish = await profile(),
      h = beyond();
    p = await load(finish, h.s, 1440, 900);
    await layout(p, "last");
    await p.setViewportSize({ width: 1920, height: 1080 });
    await layout(p, "desktop");
    await p.setViewportSize({ width: 1170, height: 1080 });
    await layout(p, "tall");
    await p.setViewportSize({ width: 1280, height: 720 });
    await layout(p, "hdtv");
    for (let i = 0; i < 3; i++) await press(p, "=");
    await p.waitForSelector('.cross-step[data-act="rank:1"]:disabled');
    await p.setViewportSize({ width: 960, height: 600 });
    for (const seek of [true, false]) {
      if (!seek) await act(p, "kindling:1");
      for (let i = 0; i < 3; i++) {
        const card = p.locator('[data-act="enter:' + i + '"]');
        if (i === 0) {
          await card.hover();
          assert((await p.locator(".cross-note [role=status]").textContent()).includes(R.reprises[0].name));
          await p.mouse.move(4, 4);
        }
        await card.focus();
        const hint = await p.locator(".cross-note [role=status]").textContent();
        const life = A.profile(i, 4, seek).hp[2];
        assert(hint.includes(R.reprises[i].name) && hint.includes(life), hint);
        assert((await card.textContent()).includes("生命 " + life));
      }
      await layout(p, seek ? "reprise" : "reprise-quick");
    }
    await p.setViewportSize({ width: 1760, height: 990 });
    await p.locator('[data-act="enter:1"]').focus();
    await layout(p, "reprise-forge");
    await act(p, "leafOpen");
    await seen(p, "fieldbook");
    await p.waitForSelector('[data-act="leafPage:4"][aria-pressed="true"]');
    await shot(p, "beacon");
    await finish.close();
    check();
    console.log("PASS PC departure board, normal campaign, alternate destinations, keyboard and resume");
  },
  { timeout: 90000 },
).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
