"use strict";
// Shipped controls only. The campaign fixture reaches the signed district
// through the same paid construction as the warehouse and southern watch.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { run } = require("./homecoming"),
  { build, city, beginner } = require("./sally-run");
const G = require("../../js/frost/grainbook");
const Q = require("../../js/frost/raid"),
  F = require("../../js/frost/model");
const photo = process.argv.includes("--fine"),
  full = process.argv.includes("--full");
const fight = process.argv.includes("--fight");
const width = photo ? 1536 : 960,
  height = photo ? 960 : 540;
const crew = process.argv.includes("--crew"),
  town = process.argv.includes("--town");
const g = crew ? beginner() : town ? city() : run();
const district = G.site(g.s);
build(g, district);
const at = district.at(-1).at;
desktop(
  "raid-pc-" + width + (crew ? "-crew" : town ? "-town" : "") + (fight ? "-fight" : ""),
  async ({ open, context, key, origin, ready, shot, act, saved, check }) => {
    const p = await open(context, "empty");
    p.on("pageerror", (e) => console.log(e.stack));
    await p.evaluate(
      ([key, data, quality]) => {
        data.time = Date.now();
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem("frost.quality", quality);
      },
      [key, g.s, photo ? "fine" : "fast"]
    );
    await p.goto(origin);
    await ready(p);
    const tap = (k) => p.keyboard.press(k);
    const click = (id) => act(p, id);
    const has = (selector) => p.waitForSelector(selector, { state: "visible" });
    const wait = (id) => has("#window[data-page='" + id + "']");
    const hide = (selector) => p.waitForSelector(selector, { state: "hidden" });
    const snap = async (name) => {
      await shot(p, name);
      check();
    };
    const street = async () => {
      await tap("F6");
      await has("#southHud");
      await tap("b");
      await wait("raid");
      assert.match(await p.innerText(".ra-address"), new RegExp(Q.B.address(at)));
    };
    const enter = async () => {
      await hide("#transition");
      await has("#raidOrders");
      await hide("#veil");
      check();
    };
    await street();
    if (!fight) {
      await snap("ramp");
      const fit = async () =>
        assert.deepEqual(
          await p.evaluate(() =>
            [...document.querySelectorAll("#content,.ra-right,.ra-left,.ra-field>div")]
              .filter((e) => e.clientHeight + 2 < e.scrollHeight || e.clientWidth + 2 < e.scrollWidth)
              .map((e) => [e.className, e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth])
          ),
          []
        );
      await fit();
      await click("raidRoll");
      await has(".ra-roll");
      await snap("shifts");
      await fit();
      if (town) {
        const plan = Q.plan(g.s, at);
        const last = plan.positions.at(-1).i;
        const chosen = p.locator('[data-act="raidPost:' + last + '"]');
        await p.locator('[data-raid-post="' + last + '"]').click();
        assert.equal(await chosen.getAttribute("aria-pressed"), "true");
        assert((await p.innerText(".ra-table")).includes(Q.B.address(last)));
        await snap("priority");
        await fit();
        await click("raidPost:-1");
        assert.equal(await chosen.getAttribute("aria-pressed"), "false");
        assert((await p.innerText(".ra-table")).includes(Q.B.address(plan.stations[0].i)));
        await chosen.click();
        assert.equal(await chosen.getAttribute("aria-pressed"), "true");
        await chosen.click();
        assert.equal(await chosen.getAttribute("aria-pressed"), "false");
      }
      const duty = await p.locator(".ra-post").count();
      if (duty) {
        const first = g.s.bastion.muster.order[0],
          role = g.s.bastion.muster.roles[first],
          next = (role + 1) % 3;
        await click("raidRole:" + (first * 3 + next));
        assert.equal((await saved(p)).bastion.muster.roles[first], next);
        await click("raidRole:" + (first * 3 + role));
        await snap("reassigned");
        assert.equal((await saved(p)).bastion.muster.roles[first], role);
      }
      await click("raidDesk");
      await has("#raidModel");
      await click("raidStudy:0");
      await has("#raidModel");
      await snap("pike");
      await click("examine");
      await has("#window.inspecting");
      await snap("glass");
      await tap("Escape");
      await hide("#window.inspecting");
      await click("raidStudy:1");
      await snap("bow");
      await click("raidStudy:3");
      await snap("route");
      await click("raidTier:1");
      await snap("second");
      await fit();
      assert(await p.locator("[data-act=raidEnter]").isDisabled());
      await click("raidTier:0");
      await click("raidBuild");
      await has(".sq-modal");
      await snap("larder");
      await tap("b");
      await wait("raid");
    }
    await click("raidSlot:2");
    await click("raidEnter");
    await enter();
    await tap("z");
    await p.waitForFunction(() => document.querySelector("#raidOrders").textContent.includes("收索"));
    await snap("entry");
    if (!fight) {
      await tap("Escape");
      await wait("menu");
      await snap("pause");
      assert.match(await p.innerText("#interlude"), /黑帆劫粮/);
      await tap("F1");
    } else await tap("m");
    await wait("raidField");
    await snap("map");
    assert(
      await p.evaluate(() =>
        [...document.querySelectorAll(".ra-field>div")].every(
          (el) => el.scrollHeight <= el.clientHeight + 1
        )
      )
    );
    if (!fight) {
      await click("raidLeave");
      await wait("leave");
      await snap("leave");
      await click("close");
      await hide("#veil");
      await p.locator("#raidOrders [data-go]").click();
      await wait("raidField");
      await click("raidLeave");
      await wait("leave");
      await click("home");
      await hide("#veil");
      await hide("#transition");
      await p.waitForSelector("#raidOrders", { state: "hidden" });
      console.log("PASS deployed from district, changed target, saw live map and returned");
      if (!full) return;
      await street();
      await click("raidEnter");
      await enter();
    } else await tap("m");
    const until = Date.now() + (photo ? 470000 : 280000);
    let ram = false,
      combat = false,
      flanked = 0,
      busy = 0;
    await p.keyboard.down("j");
    try {
      while (Date.now() < until) {
        const result = await p.evaluate(() => ({
          done: !!document.querySelector(".ra-end"),
          beach: !document.querySelector('[data-act="raidIntercept"]').hidden,
          boss: !document.querySelector("#bossMeter").hidden,
          left: parseFloat(document.querySelector("#health i").style.width),
          info: document.querySelector("#place").textContent.trim().split("\n").slice(0, 2),
          tape: document.querySelector("#raidOrders").textContent,
        }));
        if (result.done) break;
        if (result.beach && !flanked) {
          await snap("flank");
          await tap("Home");
          flanked++;
        }
        if (result.left < 61) await tap("f");
        if (busy++ % 8 === 0) console.log(result);
        if (!combat && busy > 6) {
          await snap("crossing");
          combat = true;
        }
        if (result.boss && !ram) {
          await snap("ram");
          ram = true;
        }
        if (busy % 5 === 0) await tap("q");
        if (busy % 7 === 0) await tap("r");
        if (busy % 12 === 0) await tap("e");
        check();
        await p.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))
        );
      }
    } finally {
      await p.keyboard.up("j");
    }
    await wait("result");
    await p.waitForFunction(() => document.querySelector("#raidOrders").hidden);
    assert.equal(await p.textContent("#place b"), "黑帆劫粮");
    assert.match(await p.textContent("#place small"), /^北桥试锋 · (成功守仓|仓门无损)$/);
    await snap("result");
    const after = F.load(JSON.stringify(await saved(p)), Date.now());
    assert.equal(after.fights[0].mode, 12);
    assert.deepEqual(after.wins, g.s.wins);
    console.log("Receipt", after.fights[0].raid, "laps", after.laps, after.civic.raid);
    assert.equal(after.civic.raid.wins[0], 1);
    await click("raidLog");
    await wait("raid");
    await click("raidBadge:1");
    await snap("badge");
    assert.equal((await saved(p)).civic.raid.insignia, 1);
    assert.match(await p.innerText(".ra-caption"), /折枪 · 已佩戴/);
    assert(
      await p.evaluate(
        () =>
          document.querySelector(".ra-right").scrollHeight <=
          document.querySelector(".ra-right").clientHeight + 1
      )
    );
    const record = after.fights[0].raid;
    assert.equal(record.length, 18);
    await click("raidRoll");
    await has(".ra-last");
    assert.match(await p.innerText(".ra-last"), /上回守住/);
    assert((await p.innerText(".ra-last")).includes("伤害 " + record[15]));
    await snap("comparison");
    await click("raidDesk");
    await has("#raidModel");
    await tap("Escape");
    await hide("#veil");
    await tap("F9");
    await wait("battles");
    await snap("history");
    assert.match(await p.innerText("#content"), /劫粮/);
    console.log("PASS earned a defense without a campaign clear, pinned a badge and inspected F9");
  },
  { width, height, timeout: 53000 }
).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
