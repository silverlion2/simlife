"use strict";
const desktop = require("./pc-fixture"),
  P = require("./looking-glass");
const F = require("../../js/frost/model"),
  R = require("../../js/frost/prism");
const assert = require("node:assert/strict");
const flag = (s) => process.argv.includes("--" + s),
  spot = flag("spotlight"),
  cabinet = flag("cabinet"),
  full = flag("full");
const tier = Math.min(3, Math.max(1, Number(process.argv[process.argv.indexOf("--tier") + 1]) || 1));
function earned() {
  const g = P.run(P.stage(3, 3, 0));
  assert(g.enterPrism(3));
  assert.equal(P.duel(g, "master").lit, 3);
  assert(g.prism.crown && g.prism.first);
  g.home();
  assert(!g.s.prism.mantle);
  return g.s;
}
async function start(env, s) {
  const { context, open, key, origin, ready } = env;
  const page = await open(context, "empty");
  if (spot) await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(
    ([key, s, detail]) => {
      s.time = Date.now();
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", detail);
    },
    [key, s, spot ? "fine" : "fast"],
  );
  await page.goto(origin);
  await ready(page);
  return page;
}
async function inspect(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#glassPiece");
    const a = canvas?.getContext("2d");
    if (!a) return false;
    const data = a.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 184) if (data[i] > 80) return true;
    return false;
  });
  return page.locator("#glassPiece").evaluate((canvas) => {
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 0,
      lit = 0;
    for (let i = 0; i < pixels.length; i += 52) {
      if (pixels[i + 3] > 72) lit++;
      value = (Math.imul(value, 31) + pixels[i] + pixels[i + 1] * 3 + pixels[i + 2] * 17) >>> 0;
    }
    if (lit < 250) throw Error("no ornament pixels");
    return value;
  });
}
function commands(env, p, prefix) {
  const { act, shot } = env;
  return {
    tap: (key) => p.keyboard.press(key),
    wait: (page) => p.waitForSelector('#window[data-page="' + page + '"]:visible'),
    hit: (a) => act(p, a),
    capture: (label) => shot(p, prefix + "-" + label),
    save: () => env.saved(p),
    locator: (a) => p.locator('[data-act="' + a + '"]:visible').first(),
  };
}
async function cabinetTest(env) {
  const source = earned();
  const p = await start(env, source);
  const { hit, tap, wait, capture, save, locator } = commands(env, p, spot ? "fine" : "desk");
  const trial = async (quiet) => {
    const canvas = p.locator("#glassPiece");
    const cue = async (text) =>
      p.waitForSelector('#glassPiece[title*="' + text + '"]', { state: "attached", timeout: 35000 });
    const ready = quiet ? "切换定格" : "试摇";
    await cue(ready);
    const marker = p.locator(".prism-case-top [role=status]");
    const hint = await marker.boundingBox();
    const zoom = await p.locator(".prism-cabinet .loupe").boundingBox();
    assert(hint && zoom && hint.x + hint.width < zoom.x, "interaction cue under the inspect button");
    const base = await inspect(p);
    await canvas.press("Space");
    await cue("复位");
    if (quiet) {
      const held = await inspect(p);
      assert.notEqual(held, base, "no static pose");
      await canvas.dblclick();
      await cue(ready);
      assert.notEqual(await inspect(p), held, "double-click did not reset the display");
    } else {
      await cue(ready);
      await inspect(p);
    }
    assert.equal(await canvas.getAttribute("aria-keyshortcuts"), "Space");
    assert.equal(await p.locator(".prism-case-top [role=status]").count(), 1);
  };
  const compare = async (mantle) => {
    const s = await save();
    assert.equal(s.prism.mantle, mantle);
    for (const k of ["equip", "wins", "level", "kindling"]) assert.deepEqual(s[k], source[k], k);
    for (const k of ["best", "wins", "perfect"]) assert.deepEqual(s.prism[k], source.prism[k]);
    assert(R.valid(s));
  };
  await tap("m");
  await wait("gates");
  await hit("prism");
  await wait("prism");
  const picked = new Set();
  for (let i = 1; i <= 4; i++) {
    await hit("glassLook:" + i);
    assert.equal(await locator("glassLook:" + i).getAttribute("aria-pressed"), "true");
    assert((await p.innerText(".prism-case-top")).includes(R.ornaments[i]));
    picked.add(await inspect(p));
    await compare(0);
    await capture("pendant-" + i);
  }
  assert.equal(picked.size, 4, "ornaments need independent meshes");
  await trial(false);
  await compare(0);
  await hit("examine");
  await p.waitForSelector("#window.inspecting");
  await capture("crown");
  await tap("Escape");
  await p.waitForSelector("#window:not(.inspecting)");
  await hit("glassBack");
  const worn = await inspect(p);
  assert(!picked.has(worn), "worn preview shows the single pendant");
  await compare(0);
  await capture("waist");
  await hit("glassWear:4");
  await inspect(p);
  await compare(4);
  await capture("equipped");
  await hit("examine");
  await capture("etched");
  await tap("Escape");
  await tap("Escape");
  await p.waitForSelector("#veil[hidden]", { state: "attached" });
  await capture("return");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await env.ready(p);
  await compare(4);
  await tap("m");
  await wait("gates");
  await hit("prism");
  await wait("prism");
  await inspect(p);
  await compare(4);
  assert.equal(await locator("glassLook:4").getAttribute("aria-pressed"), "true");
  await trial(true);
  await compare(4);
  await hit("glassBack");
  await trial(true);
  await compare(4);
  await hit("glassWear:0");
  await inspect(p);
  await compare(0);
  await hit("glassLook:1");
  await hit("glassWear:1");
  await compare(1);
  await hit("gates");
  await wait("gates");
  await p.close();
  env.check();
  console.log("PASS mirror cabinet, four earned ornaments, preview, wear, reload, remove, change");
}
async function firstVisit(env) {
  const p = await start(env, F.initial(1));
  const { hit, tap, wait, save, capture, locator } = commands(env, p, "desk");
  await tap("m");
  await wait("gates");
  await hit("kindling:1");
  await hit("prism");
  await wait("prism");
  for (let i = 1; i <= 3; i++) {
    await hit("glassRank:" + i);
    await inspect(p);
    assert.equal(await p.locator('[data-act^="glassEnter:"]').count(), 0);
  }
  await hit("glassLook:4");
  await inspect(p);
  assert(await locator("glassWear:4").isDisabled());
  assert.deepEqual((await save()).prism, R.initial());
  assert(!(await save()).kindling.follow);
  await capture("unearned");
  await hit("glassRoute");
  await wait("gates");
  assert((await save()).kindling.follow);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.act), "enter:0");
  await p.close();
  env.check();
  console.log("PASS closed mirror hall preserves progression, real training route selected");
}
desktop(
  "prism-ui",
  async (env) => {
    if (full) await firstVisit(env);
    if (full || cabinet) await cabinetTest(env);
    if (!cabinet || full) await battle(env, tier);
  },
  { timeout: 175000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});

// Read the same Chinese combat orders as the player. No world reference,
// clock advancement or injected hit commands are available inside the page.
async function battle(env, rank) {
  const source = P.stage(3, rank, 0),
    chase = flag("chase");
  const p = await start(env, source);
  const { hit, tap, wait, capture, save, locator } = commands(env, p, (chase ? "chase" : "tier") + rank);
  const text = async (label, selector) => {
    const out = await p.innerText(selector);
    console.log(label, out.replace(/\s+/g, " "));
    return out;
  };
  const enter = async () => {
    await p.waitForSelector("#transition", { state: "hidden" });
    await p.waitForSelector("#lightOrder[data-mirror]:visible");
  };
  await tap("m");
  await wait("gates");
  await hit("prism");
  await wait("prism");
  await hit("glassRank:" + rank);
  assert(await locator("glassEnter:" + rank).isEnabled());
  await hit("glassEnter:" + rank);
  await enter();
  if (chase) await tap("F2");
  await capture("onset");
  await tap("m");
  await wait("prismField");
  assert.equal(await p.locator(".prism-target button:enabled").count(), 3);
  await capture("field");
  await hit("glassAim:1");
  await p.waitForSelector("#veil[hidden]", { state: "attached" });
  const order = p.locator("#lightOrder");
  const { keyboard } = p;
  let holding = false,
    lit = 0,
    walking = 0,
    last = null;
  const swing = async (on) => {
    if (on === holding) return;
    holding = on;
    if (on) await keyboard.down("j");
    else await keyboard.up("j");
  };
  const preview = new Set();
  const startTime = Date.now();
  for (let i = 0; i < 1280 && Date.now() - startTime < 480000; i++) {
    const data = await order.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5);
      return {
        over: !!document.querySelector(".prism-record"),
        x: r.left + r.width * 0.5,
        y: r.top + r.height * 0.5,
        hp: parseFloat(document.querySelector("#health i").style.width),
        drink:
          !!document.querySelector("#skill5 span:empty") &&
          +document.querySelector("#skill5 b").textContent > 0,
        target: b.contains(hit) && b.scrollWidth <= b.clientWidth + 1,
        active: b.querySelector("#lightBearing").style.visibility === "visible",
        state: b.dataset.mirror,
        badge: b.querySelector("b").textContent,
        title: b.querySelector("strong").textContent,
        hint: b.querySelector("span").textContent,
      };
    });
    if (data.over) break;
    if (/^\d\/3$/.test(data.badge)) lit = Math.max(lit, +data.badge[0]);
    const tag = lit + " " + data.title;
    if (tag !== last) {
      console.log(i, tag, data.hint, data.badge);
      last = tag;
    }
    const full = lit === 3;
    const follow = data.title.includes("随身") || data.title.startsWith("站稳");
    // Advance while the glass is reforming and drink when enough health
    // is missing, including during back-to-back return sweeps.
    const regroup = data.title === "镜面重聚";
    const attack = full || data.title === "命中留下倒影";
    await swing(attack);
    if (
      !full &&
      (follow || regroup) &&
      data.active &&
      data.state === "go" &&
      !data.hint.startsWith("正前往") &&
      !data.hint.startsWith("已进圈")
    ) {
      assert(data.target, JSON.stringify(data));
      // Real mouse input on the order icon. The HUD may update between
      // reading it and the click. If the map opened, resume normally.
      await p.mouse.click(data.x, data.y);
      walking++;
      if (await p.locator('[data-page="prismField"]:visible').count()) await tap("F1");
    }
    if (full && i % 2 === 0) for (const k of ["q", "r", "e"]) await tap(k);
    if (data.hp < 54 && data.drink) await tap("f");
    const take =
      data.title === "已锁定船灯"
        ? "lock"
        : data.title === "灯火反击"
          ? "counter"
          : follow && data.hint.startsWith("正前往")
            ? "guide"
            : full && data.state === "alert"
              ? "sweep"
              : null;
    if (take && !preview.has(take)) {
      preview.add(take);
      await capture(take);
    }
    await p.waitForTimeout(139);
  }
  await swing(false);
  await wait("result");
  await capture("reward");
  const report = await text("Mirror verdict", ".prism-record");
  assert(report.includes("三灯齐明"), report);
  assert.equal(await p.locator('.prism-record [data-lit="true"]').count(), 3);
  assert(walking >= 1);
  const data = await save();
  assert.deepEqual(data.wins, source.wins);
  assert.deepEqual(data.kindling.best, source.kindling.best);
  assert.equal(data.prism.wins[rank - 1], source.prism.wins[rank - 1] + 1);
  assert(data.prism.perfect[rank - 1]);
  assert(data.prism.best[rank - 1] > 0);
  assert(data.laps > source.laps);
  assert.equal(data.fights[0].mode, 10);
  assert.equal(data.fights[0].prism[1], 3);
  assert.equal(data.fights[0].prism[5], 7);
  assert.equal(data.prism.mantle, 0);
  await hit("glassLog");
  await wait("prism");
  await p.waitForSelector("#transition", { state: "hidden" });
  await inspect(p);
  const ornament = rank === 3 ? 4 : rank;
  assert.equal(await locator("glassLook:" + ornament).getAttribute("aria-pressed"), "true");
  await hit("glassWear:" + ornament);
  await inspect(p);
  await capture("wear");
  await tap("Escape");
  await p.waitForSelector("#veil[hidden]", { state: "attached" });
  await capture("harbor");
  await p.reload();
  await env.ready(p);
  const next = await save();
  assert.deepEqual(next.prism, { ...data.prism, mantle: ornament });
  assert.deepEqual(next.wins, data.wins);
  assert(R.valid(next));
  await tap("F9");
  await wait("battles");
  assert.equal(next.fights[0].mode, 10);
  assert((await p.innerText(".jr-main")).includes("镜厅"));
  await capture("log");
  await p.close();
  env.check();
  console.log("PASS earned three lights, separate first victory, idle route, wardrobe and reload", rank);
}
