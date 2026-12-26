"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const B = require("../../js/frost/borough"),
  F = require("../../js/frost/model");
async function south({ page, ready, press, save, errors, check, dir }) {
  const now = Date.now();
  const s = F.initial(now);
  await page.clock.setFixedTime(now);
  const sq = (code) => page.locator('#southHud [data-sq="' + code + '"]').first();
  const use = async (code) => {
    const b = sq(code);
    await b.waitFor();
    assert(await b.isEnabled(), code);
    await b.click();
  };
  const run = async (...actions) => {
    for (const cmd of actions)
      if (cmd[0] === "$") await press(cmd.slice(1));
      else await use(cmd);
  };
  const screen = async (name) => {
    const problems = await page.evaluate(() => {
      const hud = document.querySelector("#southHud");
      const boxes = [
        ...hud.querySelectorAll(
          ".sq-top,.sq-panel,.sq-rail,.sq-dock,.sq-menu,.sq-cardbox,.sq-cards,.sq-toolbar,.sq-scroll",
        ),
      ];
      return boxes
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.width &&
            (b.left < -0.25 ||
              b.right > innerWidth + 0.25 ||
              b.top < -0.25 ||
              b.bottom > innerHeight + 0.25 ||
              el.scrollWidth > el.clientWidth + 1)
          );
        })
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]);
    });
    assert.deepEqual(problems, [], name + " desktop bounds " + JSON.stringify(problems));
    await check("south-" + name);
  };
  async function reset(data) {
    // The previous world flushes on pagehide. Install each fixture once,
    // after that flush and before the replacement document starts.
    if (data)
      await page.addInitScript(
        ({ state, id }) => {
          if (sessionStorage.getItem(id)) return;
          sessionStorage.setItem(id, "1");
          localStorage.setItem("simlife.frost.v1", JSON.stringify(state));
        },
        { state: data, id: data.civic.south ? "advanced-harbor" : "first-quay" },
      );
    await page.reload();
    await ready();
    // Only observe the world projection to turn a named lot into a screen
    // point. All edits, confirmations and travel use real desktop input.
    await page.evaluate(() => {
      const visit = FrostPromenade.draw;
      FrostPromenade.draw = (view, dt) => {
        visit(view, dt);
        window.walkScene = view.stroll;
      };
      const draw = FrostSouth.draw;
      FrostSouth.draw = (view, dt) => {
        window.currentProjection = (at) => {
          const p = FrostBorough.point(at);
          return Art.survey.project(view.south, p.x, p.z);
        };
        draw(view, dt);
      };
    });
  }
  const toScreen = async (x, y) => {
    const p = await page.evaluate((at) => window.currentProjection(at), B.index(x, y));
    assert(p.x > 260 && p.y > 60 && p.x < 1320 && p.y < 578, "visible world pick " + [x, y, p.x, p.y]);
    return p;
  };
  const click = async (x, y) => {
    const p = await toScreen(x, y);
    await page.mouse.click(p.x, p.y);
  };
  const estate = async () => (await save()).civic.south;
  await reset(s);
  await press("F6");
  await sq("village").waitFor();
  await screen("arrival");
  assert(
    await page
      .locator(".sq-icon")
      .first()
      .evaluate((e) => /data:image\/(?:png|webp);base64,/.test(getComputedStyle(e).backgroundImage)),
  );
  await use("place:0");
  const p = await toScreen(8, 0),
    q = await toScreen(8, 4);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(q.x, q.y, { steps: 6 });
  assert.equal(await estate(), null);
  await page.mouse.up();
  assert.match(await page.innerText(".sq-total"), /4 项/);
  await run("place:1", "dye:3", "$r");
  await click(7, 1);
  assert.match(await page.innerText(".sq-total"), /5 项/);
  // A second placement cannot overlap that house.
  await click(7, 1);
  assert.match(await page.innerText(".sq-total"), /5 项/);
  await run("$Control+z");
  assert.match(await page.innerText(".sq-total"), /4 项/);
  await run("$Control+y", "$F6");
  await sq("discard").waitFor();
  await use("dismiss");
  await run("$Control+z", "$Control+z");
  await sq("village").waitFor();
  assert.equal(await estate(), null);
  await run("village", "$Enter");
  await screen("estimate");
  assert.match(await page.innerText(".sq-report"), /17 项/);
  assert.equal(await estate(), null);
  await use("build");
  const before = await save(),
    numbers = before.stock;
  assert.deepEqual(numbers, [8, 28, 6, 0, 29]);
  assert.equal(before.civic.south.tiles.length, 18);
  assert.deepEqual(F.load(JSON.stringify(before), now), before);
  await screen("village");
  const ticks = Math.ceil(new F.World(before).period * 5150);
  await page.clock.setFixedTime(now + ticks);
  await page.waitForFunction(() => document.querySelector(".sq-manpower").innerText.includes("人口 4"));
  await run("goods", "rule:2");
  await screen("warehouse");
  await run("$Escape", "awards", "claim:0");
  const initial = await estate();
  assert.equal(initial.last.served, 2);
  assert.equal(initial.last.pop, 4);
  assert.equal(initial.rules, 2);
  assert.equal(initial.claim, 1);
  await screen("prize");
  await run("$Escape", "plans", "blueprintSave", "$F6");
  await ready();
  await reset();
  assert.equal((await estate()).last.pop, 4);
  await press("F6");
  await sq("goods").waitFor();
  await run("$Tab", "map:2");
  await screen("service");
  await run("$Escape", "$0", "$g");
  await click(7, 1);
  await sq("move").waitFor();
  await use("move");
  await click(6, 1);
  await run("dye:4", "spin", "$Enter", "build");
  const home = (await estate()).tiles.find((t) => t.at === B.index(6, 1));
  assert.equal(home.h, 1);
  assert.equal(home.c, 4);
  assert.equal(home.r, 1);
  await screen("after-move");
  await run("$F6");
  await ready();
  await press("m");
  await page.locator('[data-act="enter:0"]').first().waitFor();
  await page.locator('[data-act="enter:0"]').first().click();
  await ready();
  assert(await page.locator("#southHud").isHidden());
  await press("F6");
  assert(await page.locator("#southHud").isHidden());
  const advanced = require("./harbormaster")();
  advanced.time = now + ticks;
  await page.setViewportSize({ width: 960, height: 600 });
  await reset(advanced);
  await press("b");
  await ready();
  await page.locator("#southPlan").click();
  await screen("full");
  await run("$Tab", "map:7");
  await screen("patrol");
  await run("$Escape", "$c");
  await screen("awards");
  await run("$Escape", "$o");
  await screen("goods");
  await run("$Escape", "$F1");
  await screen("guide");
  await run("$Escape", "$3", "place:5", "$r", "$l");
  await screen("rotated");
  await run("$Escape", "$h");
  assert.equal(await page.locator("#southHud").isVisible(), false);
  await page.mouse.move(5, 5);
  await page.screenshot({ path: path.join(dir, "south-view.png") });
  await run("$h", "$j");
  await page.locator("#strollAct").waitFor();
  await check("south-bridge");
  assert.match(await page.innerText("#strollAct"), /南堤桥门/);
  // Sample the walkability data of the visible, player-built street.
  const traversal = await page.evaluate(() => {
    const w = window.walkScene,
      p = { x: 0, z: 24 };
    FrostFootways.move(w.grid, p, 0, 32);
    return [p.z, w.interest?.quay, w.quay.net.sites.length];
  });
  assert(Math.abs(traversal[0] - 56) < 0.01, "missing bridge or a blocked gate");
  assert.equal(traversal[1], B.gate);
  assert.equal(traversal[2], advanced.civic.south.tiles.filter((t) => t.k).length);
  await press("e");
  await sq("goods").waitFor();
  assert.match(await page.innerText("#southHud"), /桥头街/);
  await screen("at-gate");
  await run("$F6");
  await ready();
  assert(await page.locator("#southPlan").isVisible());
  await page.locator('[data-act="cancelBuild"]').click();
  await ready();
  assert.deepEqual(errors, []);
  console.log("Desktop South Embankment workflow passed");
}
module.exports = { south };
