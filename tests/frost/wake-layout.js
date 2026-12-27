"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { sailed, play } = require("./knell-run");
desktop(
  "wake-layout",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    const g = sailed(211);
    for (const pick of [-1, 1, 2, 1, 2, 0]) {
      const zone = pick === 1 ? 0 : 1;
      assert(g.explore(zone, 1, pick));
      if (pick < 0) {
        g.click(g.trail.rooms.find((r) => r.kind === "light"));
        for (let i = 0; i < 136; i++) g.step(0.025);
        g.finish(false);
      } else assert.equal(play(g, pick !== 0), "victory");
      g.home();
    }
    assert.equal(g.s.fights.length, 6);
    await p.evaluate(async (s) => {
      await document.fonts.ready;
      const $ = (q) => document.querySelector(q);
      $("#loading").hidden = true;
      $("#hud").hidden = true;
      $("#veil").hidden = false;
      const box = $("#window"),
        content = $("#content");
      box.classList.add("wide");
      box.dataset.page = "battles";
      const game = new Frost.World(s);
      const before = JSON.stringify(game.s);
      const ui = FrostBattles.state();
      const services = {
        title(name, html) {
          $("#title").textContent = name;
          content.innerHTML = html;
        },
        btn: (a, label, cls = "", off = false) =>
          `<button data-act="${a}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`,
        dispatch(cmd) {
          ui.compare = Number(cmd.split(":")[1]);
          FrostBattles.panel(game, ui, services);
        },
      };
      window.wakeLeaf = (i) => {
        FrostBattles.open(ui, game, false);
        FrostBattles.pick(ui, game.s.fights, i);
        ui.chart = true;
        FrostBattles.panel(game, ui, services);
        if (/undefined|NaN|\bnull\b/.test(content.innerHTML)) throw Error("broken copy " + i);
        if (JSON.stringify(game.s) !== before) throw Error("changed save");
        return [ui.compare, ui.tick];
      };
      window.wakeProbe = () => {
        const { width, height } = box.getBoundingClientRect();
        const bad = [];
        for (const f of [
          content,
          ...content.querySelectorAll(
            ".wc-chart, .wc-book,.wc-marks,.wc-deck,.wc-moment,.wc-summary,.wc-map,.wc-items,.wc-pieces,.wc-pieces article,.wc-pieces li,.wc-loot,.jr-tools,.jr-hero,.jr-body,.jr-location,.jr-card,.wc-room span,.wc-bands",
          ),
        ]) {
          if (!f.getClientRects().length) continue;
          if (f.scrollWidth > f.clientWidth + 2) bad.push([f.className, f.clientWidth, f.scrollWidth]);
        }
        return {
          width,
          height,
          bad,
          scroll: content.scrollHeight - content.clientHeight,
          loot: ($(".wc-pieces")?.scrollHeight || 0) - ($(".wc-pieces")?.clientHeight || 0),
          tabs: $(".jr-tools").offsetHeight,
          lines: $(".wc-marks").offsetHeight,
        };
      };
      window.proofCharts = () => {
        const issues = [];
        for (let i = 0; i < game.s.fights.length; i++) {
          const [, tick] = window.wakeLeaf(i);
          const row = game.s.fights[i];
          const q = row.survey;
          if (tick !== FrostWakeLog.ticks(q).length - 1) throw Error("last tick");
          const verify = (state) => {
            const metrics = window.wakeProbe();
            if (
              metrics.bad.length ||
              metrics.scroll > 2 ||
              metrics.loot > 2 ||
              metrics.tabs > 45 ||
              metrics.lines < 110
            )
              issues.push({ i, state, ...metrics });
          };
          verify("chart");
          if (q.prize) {
            $("button.wc-loot").click();
            verify("pieces");
            if (!$(".wc-pieces").textContent.includes(FrostWakeLog.trophy(row, FrostArsenal).name))
              throw Error("wrong drop");
            $(".wc-head button").click();
          }
          if (JSON.stringify(game.s) !== before) throw Error("view changed the campaign");
        }
        return issues;
      };
    }, g.s);
    check();
    const sizes = [
      [960, 600],
      [1024, 768],
      [1120, 612],
      [1920, 600],
      [1920, 675],
      [1334, 681],
      [1680, 736],
      [1161, 809],
      [2560, 812],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1536, 864],
      [1920, 1080],
      [2560, 1080],
      [1600, 1200],
      [2560, 1440],
      [3840, 2160],
      [3440, 1440],
      [1280, 1024],
      [960, 920],
      [960, 690],
      [1081, 691],
      [960, 751],
    ];
    const problems = [];
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const errors = await p.evaluate(() => window.proofCharts());
      if (errors.length) problems.push([width, height, errors.length, errors[0]]);
      if (
        (width === 960 && height === 600) ||
        (width === 1280 && height === 720) ||
        (width === 1920 && height === 1080)
      ) {
        await p.evaluate(() => window.wakeLeaf(0));
        await shot(p, width + "-0-end");
        await p.locator(".wc-moment.peal").first().click();
        await shot(p, width + "-0-mark");
        await p.locator("button.wc-loot").click();
        await shot(p, width + "-0-gear");
        await p.keyboard.press("Escape");
        assert(!(await p.locator("#wakeItems").isVisible()));
      }
    }
    if (problems.length) console.error(JSON.stringify(problems));
    assert.equal(problems.length, 0);
    await p.evaluate(() => window.wakeLeaf(0));
    const bar = p.locator("#wakeTime");
    await bar.press("Home");
    assert.equal(await bar.inputValue(), "0");
    const cells = () => p.locator(".wc-room.lit").count();
    assert.equal(await cells(), 1);
    await bar.press("ArrowRight");
    assert(+(await bar.inputValue()) > 0);
    await bar.press("ArrowLeft");
    assert.equal(await bar.inputValue(), "0");
    await bar.press("PageUp");
    const milestone = +(await bar.inputValue());
    assert(milestone > 0);
    await p.locator(".wc-prev").click();
    assert.equal(await bar.inputValue(), "0");
    await p.locator(".wc-next").click();
    assert.equal(+(await bar.inputValue()), milestone);
    await bar.press("End");
    assert.equal(+(await bar.inputValue()), g.s.fights[0].ms);
    assert((await cells()) >= 4);
    assert.match(await p.locator(".wc-pursuer").getAttribute("transform"), /-20/);
    const speed = p.locator(".wc-rate");
    for (const n of [8, 1, 2, 4]) {
      await speed.click();
      assert.equal(await speed.textContent(), n + "×");
    }
    await bar.press("Space");
    await p.waitForFunction((ms) => {
      const x = Number(document.querySelector("#wakeTime").value);
      return x > 125 && x < ms;
    }, g.s.fights[0].ms);
    await bar.press("Space");
    assert.equal(await p.locator(".wc-run").getAttribute("aria-pressed"), "false");
    const mark = p.locator(".wc-moment.peal").first();
    await mark.click();
    assert.equal(await mark.getAttribute("aria-current"), "true");
    assert.equal(await bar.inputValue(), await mark.getAttribute("data-moment"));
    await p.locator("#battleCompare").selectOption("-1");
    await p.locator("button.wc-loot").click();
    assert.equal(await p.locator(".wc-pieces article").count(), 1);
    await p.keyboard.press("Escape");
    await p.locator("#battleCompare").selectOption("1");
    assert.equal(await p.locator(".wc-pieces article").count(), 2);
    await p.locator(".wc-run").click();
    await p.evaluate(() => window.wakeLeaf(5));
    assert.equal(await p.locator(".wc-run").getAttribute("aria-pressed"), "false");
    assert(!(await p.locator(".wc-loot").count()));
    assert.match(await p.locator(".wc-moment").last().textContent(), /战败/);
    check();
    console.log(
      "PASS",
      sizes.length * 11,
      "wake chart layouts, seeking, pausing, jumping, pair review and retreat",
    );
  },
  { rig: true, timeout: 45000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
