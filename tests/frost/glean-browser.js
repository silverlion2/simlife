"use strict";
// Start on an empty pier. Only the same input and visible feedback as
// the player are used to fight, inspect the drop and walk to its position.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const G = require("../../js/frost/glean");
const wide = process.argv.includes("--wide");
desktop(
  wide ? "glean-wide" : "glean",
  async ({ open, shot, check, ready, act, saved }) => {
    const p = await open();
    const press = (k) => p.keyboard.press(k);
    const ui = (selector) => p.locator(selector);
    const click = (cmd) => act(p, cmd);
    const gl = ui(".gl-book");
    const label = ui('[data-act="glLabel"]');
    const body = ui("#mannequin");
    const main = ui("#nav [data-go=glean]");
    const snap = (name) => shot(p, name);
    const repaint = async () => {
      await body.waitFor();
      const stats = await body.evaluate((c) => {
        const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let area = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 44) area++;
        const box = c.getBoundingClientRect();
        return [c.width, c.height, area, box.width, box.height];
      });
      assert(stats[0] > 72 && stats[1] > 72 && stats[2] > 1180, "empty preview " + stats);
      const [w, h, , cssW, cssH] = stats;
      assert(Math.abs((w * cssH) / (h * cssW) - 1) < 0.004, "distorted equipment preview " + stats);
      assert(w >= cssW && h >= cssH && w * h <= 2_626_000, "preview resolution " + stats);
      return stats;
    };
    const gear = () => ui('.gl-pick[aria-pressed="true"]');
    const name = async () => await gear().getAttribute("title");
    await p.waitForSelector("#loading", { state: "hidden" });
    await p.waitForSelector("#entryDepart");
    await snap("01-pier");
    await press("4");
    assert.equal(await p.textContent("#entryWeapon"), "长弓");
    await press("Enter");
    await ready(p);
    const fresh = await saved(p);
    assert.equal(fresh.level, 1);
    assert.equal(fresh.bag.length, 0);
    assert(fresh.equip.every((i) => i.tier === 0 && i.plus === 0));
    await snap("02-home");
    assert(!(await main.isVisible()));
    await press("m");
    await click("kindling:1");
    await click("enter:0");
    await ready(p);
    await main.waitFor();
    await press("b");
    await gl.waitFor();
    assert(await ui(".gl-empty").isVisible());
    await snap("03-before");
    await press("b");
    await gl.waitFor({ state: "hidden" });
    const drops = main.locator("em");
    // The opening volley is fired from outside the pickup radius.
    await p.keyboard.down("j");
    try {
      for (let k = 0; k < 66 && !(await drops.isVisible()); k++) {
        if (k === 1 || k % 9 === 8) await press("q");
        if (k === 4 || k % 17 === 16) await press("r");
        await p.waitForTimeout(244);
      }
      assert(await drops.isVisible(), "first drop must still be on the ground");
    } finally {
      await p.keyboard.up("j");
    }
    await press("b");
    await gl.waitFor();
    const count = Number(await drops.textContent());
    assert(count >= 1);
    const old = await saved(p);
    await click("glFrom:1");
    assert.equal(await ui(".gl-pick").count(), count);
    const first = await name();
    console.log("Rank", old.level, "ground drops", count, first, "preview", await repaint());
    const forecast = await ui(".gl-quote").innerText();
    assert(forecast.includes("秒伤") && forecast.includes("生存") && !/NaN|undefined/.test(forecast));
    const expectFits = async () => {
      const issues = await gl.evaluate((b) => {
        const errors = [];
        for (const a of b.querySelectorAll(
          ".gl-options button,.gl-modes button,.gl-foot button,.gl-list,.gl-preview,.gl-quote",
        )) {
          const q = a.getBoundingClientRect();
          if (q.width < 16 || q.x < 0 || q.y < 0 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1)
            errors.push(a.outerHTML.slice(0, 88));
        }
        return errors;
      });
      assert.deepEqual(issues, []);
    };
    await expectFits();
    await snap("04-part");
    await press("ArrowDown");
    if (count > 1) assert.equal(await gear().getAttribute("data-act"), "glPick:1");
    await press("ArrowUp");
    assert.equal(await name(), first);
    await click("glWear:1");
    assert((await p.textContent(".gl-part")).startsWith("身上"));
    await repaint();
    await click("glWear:0");
    await click("glBody");
    const full = await repaint();
    assert((await p.textContent(".gl-part")).includes(first));
    await click("glMark");
    assert((await gear().innerText()).includes("✦"));
    for (const kind of G.labels.slice(1)) {
      await click("glSort");
      await click("glLabel");
      assert((await label.innerText()).includes(kind));
      assert((await gear().innerText()).includes("✦"));
    }
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), G.storage), "3");
    assert.deepEqual((await saved(p)).equip, old.equip, "inspection equips nothing");
    assert.deepEqual((await saved(p)).bag, old.bag, "inspection cannot pick up a staged drop");
    assert.equal(await name(), first);
    console.log("Full outfit", full);
    await expectFits();
    await snap("05-trial");
    await click("examine");
    assert(await p.locator("#window.inspecting").isVisible());
    await repaint();
    await press("ArrowLeft");
    const light = p.locator(".case-light");
    const sign = async () => {
      const ticket = await body.evaluate((c) => {
        const rgb = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let points = 0,
          sum = 0,
          hot = 0,
          cool = 0;
        for (let i = 0; i < rgb.length; i += 44) {
          if (rgb[i + 3] <= 90) continue;
          points++;
          sum += i;
          hot += rgb[i];
          cool += rgb[i + 2];
        }
        return { points, sum, temperature: (hot - cool) / points };
      });
      assert(ticket.points > 1200);
      return ticket;
    };
    const standard = await sign();
    await press("l");
    assert.equal(await light.locator("span").textContent(), "炉火");
    const fire = await sign();
    await snap("05b-firelight");
    await click("caseLight");
    assert.equal(await light.locator("span").textContent(), "月光");
    const moon = await sign();
    assert.equal(fire.sum, standard.sum);
    assert.equal(moon.sum, standard.sum);
    assert(fire.temperature - moon.temperature > 9, "lighting did not reach the armour");
    await snap("05c-moonlight");
    await click("detail:1");
    await body.focus();
    await press("ArrowLeft");
    await press("ArrowUp");
    const angled = await sign();
    const switcher = ui(".gl-compare");
    await press("c");
    assert((await p.textContent(".gl-part")).startsWith("身上"));
    assert.equal(await switcher.locator("span").textContent(), "看试穿");
    assert.equal(await p.textContent(".gl-preview output"), "125%");
    assert.equal(await light.locator("span").textContent(), "月光");
    assert(await body.evaluate((c) => document.activeElement === c), "comparison lost keyboard focus");
    await snap("05d-worn");
    await click("glCompare");
    assert.deepEqual(await sign(), angled, "restoring trial should restore the exact rotated, lit crop");
    await press("ArrowRight");
    assert.notDeepEqual(await sign(), angled, "arrow key ignored after using a button");
    await press("ArrowLeft");
    assert.deepEqual(await sign(), angled, "steered twice");
    await press("+");
    assert.equal(await p.textContent(".gl-preview output"), "150%");
    await press("-");
    assert.deepEqual(await sign(), angled);
    assert((await p.textContent(".gl-part")).includes(first));
    await snap("05e-back");
    await press("c");
    await press("c");
    assert.deepEqual(await sign(), angled);
    assert.deepEqual((await saved(p)).equip, old.equip);
    assert.deepEqual((await saved(p)).bag, old.bag);
    await click("detail:0");
    await body.focus();
    await press("ArrowRight");
    await press("l");
    assert.deepEqual(await sign(), standard);
    await click("detail:1");
    assert.equal(await p.textContent(".gl-preview output"), "125%");
    await click("detail:0");
    assert.equal(await p.textContent(".gl-preview output"), "100%");
    await snap("05a-enlarged");
    await press("Escape");
    assert(!(await p.locator("#window.inspecting").isVisible()));
    await repaint();
    assert.equal(await name(), first);
    await click("glWalk");
    await gl.waitFor({ state: "hidden" });
    // The same item, not the original line index, must become a held
    // trophy. Other loose items may also be collected en route.
    await snap("06-waypoint");
    let held = false;
    for (let j = 0; j < 10 && !held; j++) {
      await p.waitForTimeout(860);
      await press("b");
      await gl.waitFor();
      held =
        (await gear().count()) === 1 &&
        (await name()) === first &&
        /背包|私库|穿戴中/.test(await gear().innerText());
      if (!held) {
        await press("b");
        await gl.waitFor({ state: "hidden" });
      }
    }
    assert(held, "the marked item must have reached inventory");
    await click("glFrom:2");
    assert.equal(await name(), first);
    assert.equal(await ui('[data-act="glWalk"]').count(), 0);
    await snap("07-held");
    await press("b");
    await gl.waitFor({ state: "hidden" });
    assert((await main.getAttribute("title")).includes("仅标记"));
    check();
    console.log("PASS new game, earned drop label, comparison, mark, click path and held item");
  },
  { width: wide ? 1920 : 1280, height: wide ? 900 : 720, timeout: 220000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
