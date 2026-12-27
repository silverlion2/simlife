"use strict";
const desktop = require("./pc-fixture"),
  P = require("./lightkeeper");
const assert = require("node:assert/strict");
const K = require("../../js/frost/kindling");
const all = process.argv.includes("--full");
desktop(
  "waylight-ui",
  async ({ context, open, check, shot, origin, ready, act, key, saved }) => {
    // Use only equipment and materials earned on these same campaigns. No
    // runtime access to the World, roll table, clock, damage or collision.
    const range = all ? [0, 1, 2] : [Number(process.argv[process.argv.indexOf("--zone") + 1]) || 0];
    for (const z of range) {
      const g = P.route({ last: z - 1 }).g;
      if (z > 0) {
        g.home();
        require("./homecoming").improve(g);
        g.advance(g.s.time + 12000);
        if (z === 1) {
          assert(g.build(7, { type: 3, style: 1, skin: 1, turn: 2 }));
          assert(g.recruit());
          assert(g.upgrade(g.s.buildings[0]));
          assert(g.setRoute(1));
        }
        assert(g.equipSigil(z - 1));
      }
      assert(!g.s.wins[z]);
      const p = await open(context, "empty");
      const press = (k) => p.keyboard.press(k);
      await p.evaluate(
        ([key, s]) => {
          s.time = Date.now();
          localStorage.setItem(key, JSON.stringify(s));
        },
        [key, g.s],
      );
      await p.goto(origin);
      await ready(p);
      const command = (cmd) => p.locator('[data-act="' + cmd + '"]:visible').first();
      const selected = async (i) => {
        await p.waitForSelector('[data-act="kindling:' + i + '"][aria-pressed="true"]');
        assert.equal((await saved(p)).kindling.follow, i === 0);
      };
      await press("m");
      await selected(0);
      await act(p, "kindling:1");
      await selected(1);
      await shot(p, z + "-quick");
      if (!z) {
        await p.reload();
        await ready(p);
        await press("m");
        await selected(1);
      }
      await command("kindling:0").focus();
      await press("Enter");
      await selected(0);
      const before = await saved(p);
      await act(p, "enter:" + z);
      await ready(p);
      const info = p.locator("#lightOrder");
      await info.waitFor();
      const fit = async () => {
        const result = await info.evaluate((b) => {
          const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return (
            b.contains(hit) &&
            r.left > 0 &&
            r.right < innerWidth &&
            r.bottom < innerHeight &&
            b.scrollWidth <= b.clientWidth + 1
          );
        });
        assert(result, "the guidance button is outside the visible HUD");
      };
      await fit();
      await shot(p, z + "-find");
      const start = Date.now(),
        seen = new Set();
      let last = "",
        holding = false,
        lit = 0,
        presses = 0;
      for (let n = 0; n < 400 && Date.now() - start < 240000; n++) {
        const state = await info.evaluate((b) => {
          const text = (selector) => document.querySelector(selector).textContent;
          const [hp, full] = text("#health span").split("/").map(Number);
          const beat = document.querySelector("#beat:not([hidden])");
          const notice = document.querySelector("#notice").getBoundingClientRect();
          const order = b.getBoundingClientRect();
          return {
            life: hp / full,
            pots: +text("#skill5 b"),
            ready: Array.from({ length: 6 }, (_, i) => !text("#skill" + i + " span")),
            cue: beat ? beat.querySelector("span").textContent : "",
            overlap:
              !!beat &&
              order.height > 0 &&
              notice.height > 0 &&
              notice.left < order.right &&
              notice.top < order.bottom &&
              notice.bottom > order.top,
            result: !!document.querySelector('[data-act="retry"]'),
            armed: b.dataset.armed === "true",
            active: !b.hidden && b.querySelector("path#lightBearing").style.visibility === "visible",
            count: b.querySelector("b").textContent,
            caption: b.querySelector("strong").textContent,
            hint: b.querySelector("span").textContent,
            boss: !document.querySelector("#bossMeter").hidden,
          };
        });
        if (state.result) break;
        assert(!state.overlap, "the live warning must leave the lamp objective legible");
        if (state.armed) lit = 2;
        else if (state.count === "1/2") lit = Math.max(1, lit);
        const key = lit + "/" + state.active + "/" + state.boss;
        if (key !== last) {
          console.log("State", z, key, state.caption, state.hint);
          last = key;
          if (!seen.has(key)) {
            seen.add(key);
            if (lit === 2 || state.boss) await shot(p, z + "-" + lit + "-" + (state.boss ? "boss" : "waves"));
          }
        }
        // Use the same public information as the player. Healing on a
        // wall-clock cadence wastes all three flasks early on a slow GPU.
        if (state.life <= 0.53 && state.pots && state.ready[5]) await press("f");
        const eta = Number(state.cue.match(/[\d.]+(?= 秒)/)?.[0]);
        if (state.boss && !state.active) {
          const dodge = state.ready[4] && /蓄势|发动|余时|落灯/.test(state.cue) && eta <= 0.33;
          const guard = /架反/.test(state.cue) || (/^(刃口|铁弹)　/.test(state.cue) && eta <= 0.23);
          if (dodge || guard) {
            console.log("React", z, state.cue, Math.round(state.life * 100), state.pots);
            await press(dodge ? "Space" : "Shift");
            await p.waitForTimeout(147);
            continue;
          }
        }
        if (state.active) {
          if (holding) {
            await p.keyboard.up("j");
            holding = false;
          }
          if (!/正前往/.test(state.hint) && !(/持盾/.test(state.hint) && z === 1)) {
            await info.click();
            presses++;
          }
        } else if (!holding) {
          await p.keyboard.down("j");
          holding = true;
        }
        // Trigger normal abilities. If the exit mirror is waiting, keep
        // running, as aiming a heavy cast would cancel a click-to-move.
        if (!state.active || (z === 1 && /持盾/.test(state.hint))) {
          for (const i of [1, 3, 2]) if (state.ready[i]) await press("jqer"[i]);
        }
        await p.waitForTimeout(state.boss ? 124 : 208);
      }
      if (holding) await p.keyboard.up("j");
      await p.waitForSelector(".cross-receipt", { timeout: 33000 });
      await shot(p, z + "-reward");
      const visible = await p.locator(".combat-spread").evaluate((sheet) => {
        const edge = sheet.getBoundingClientRect().bottom;
        const total = sheet.querySelectorAll(".battle-purse span");
        const rewards = [...sheet.querySelectorAll(".best-drop, .lv-gift, .run-supply, .cross-receipt")];
        return total.length === 5 && rewards.length >= 3 &&
          rewards.every((el) => el.getBoundingClientRect().bottom <= edge + 1);
      });
      assert(visible, "first clear clipped its loot or the concurrent expedition");
      console.log(z, await p.innerText(".cross-receipt"));
      assert.equal(lit, 2, "the lamps were both earned on foot");
      assert(presses >= 2);
      const after = await saved(p);
      assert.equal(after.wins[z], 1);
      assert.equal(after.kindling.best[z], 1);
      assert(after.stock[3] >= before.stock[3] + z + 2);
      assert(after.laps > before.laps);
      assert((await p.innerText(".cross-receipt")).includes(K.names[z]));
      await act(p, "home");
      await ready(p);
      assert(!(await info.isVisible()));
      await press("m");
      await selected(0);
      assert((await command("enter:" + z).getAttribute("data-hint")).includes(K.names[z]));
      await shot(p, z + "-return");
      await p.close();
      check();
    }
    console.log("PASS PC route choices, click travel, earning the beacon, active reserve and return");
  },
  { timeout: 165000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
