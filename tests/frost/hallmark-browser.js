"use strict";
// Desktop-only end-to-end proof against the shipped standalone HTML.
// The campaign fixture earns all levels, loot and contracts through gameplay.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const campaign = require("./campaign");
const F = require("../../js/frost/model");
const H = require("../../js/frost/hallmark");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const root = path.resolve(__dirname, "../..");
const file = path.join(root, "dist/FrostHarbor.html");
const key = "simlife.frost.v1";
const affix = (key) => A.table.find((q) => q.key === key).id;

function prepare() {
  let seed = 101;
  const g = new F.World(
    campaign(),
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const s = g.s;
  const fight = () => {
    assert(g.enter(0));
    for (let i = 0; i < 2400 && !g.result; i++) {
      if (g.hero.hp < g.attributes.hp * 0.5) g.use(5);
      if (g.nearest(g.hero, 4)) g.use(1);
      for (const n of [3, 2, 0]) g.use(n);
      g.step(0.025);
      g.advance(g.s.time + 25);
    }
    assert.equal(g.result, "victory");
    const reward = g.hunt?.gear;
    g.home();
    return reward;
  };
  assert(H.sign(g, { slot: 8, zone: 0, mod: affix("wind") }));
  fight();
  const cloak = fight();
  assert(cloak?.imprint?.hallmark);
  const locker = s.kits.chest.includes(cloak);
  assert(g.equip((locker ? s.kits.chest : s.bag).indexOf(cloak), locker));
  assert(H.sign(g, { slot: 0, zone: 0, mod: affix("giant") }));
  fight();
  assert.equal(s.arsenal.hunt.wins, 1);
  assert.equal(s.bag.length, K.carry);
  assert(s.kits.chest.length < K.capacity - 8);
  // The pending target must be sent to storage without replacing any of
  // the 36 physical objects. All locks are real, removable player locks.
  for (let i = 0; i < s.bag.length; i++) if (!s.bag[i].locked) assert(g.lockItem(i));
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
async function play(s = prepare(), probe = null, folder = "livery") {
  const dir = path.join(root, "artifacts/frost", probe ? folder : "hallmark");
  if (process.argv.includes("--profile-only")) {
    if (probe) return;
    const sample = s.bag.map((p) => ({ ...p, locked: false })).filter(H.loose);
    assert(sample.some((x) => x.tier === 2 && sample.some((y) => y.slot === x.slot && y.tier < 2)));
    return;
  }
  fs.mkdirSync(dir, { recursive: true });
  const server = http.createServer((req, res) => {
    if (req.url !== "/") return res.writeHead(404).end();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(file).pipe(res);
  });
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  let page,
    last = "boot";
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    page.setDefaultTimeout(95000);
    page.on("pageerror", (e) => errors.push(e.stack || e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== origin) errors.push(r.url().slice(0, 140));
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 560));
    });
    await page.addInitScript(
      ({ s, key, quality }) => {
        if (localStorage.getItem(key)) return;
        s.time = Date.now();
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", quality);
      },
      { s, key, quality: process.argv.includes("--fine") ? "fine" : "fast" },
    );
    const save = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    const loc = (cmd) => page.locator('[data-act="' + cmd + '"]').first();
    const nextFrame = () =>
      page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const ready = async () => {
      await page.waitForSelector("#loading", { state: "hidden", timeout: 300000 });
      await require("./arrive")(page);
      await page.waitForSelector("#transition", { state: "hidden" });
      await nextFrame();
      assert.deepEqual(errors, []);
    };
    const act = async (...steps) => {
      for (const cmd of steps) {
        last = cmd;
        if (cmd.startsWith("$")) await page.keyboard.press(cmd.slice(1));
        else {
          const el = loc(cmd);
          await el.waitFor();
          assert(!(await el.isDisabled()), cmd + " must be available");
          await el.click();
        }
      }
      assert.deepEqual(errors, []);
    };
    const shot = async (name) => {
      last = name;
      await page.mouse.move(4, 4);
      await nextFrame();
      const geometry = await page.evaluate(() => {
        const win = document.querySelector("#window").getBoundingClientRect();
        const el = document.querySelector("#content");
        const clips = [
          el,
          ...el.querySelectorAll(
            ".hm-hall, .hm-slots button, .hm-mods button, .hm-lands button, .hm-sign button, .hm-metrics button, .hm-receipt, .hm-scrap-options, .hm-scrap .row, .depot, .lv-studio, .lv-studio button, .lv-shelf button, .lv-compare, .lv-gift",
          ),
        ]
          .filter((node) => node.scrollWidth > node.clientWidth + 2)
          .map((node) => node.className + " " + node.textContent.slice(0, 32));
        return {
          clips,
          bottom: Math.round(win.bottom) - innerHeight,
          hidden: document.querySelector("#veil").hidden,
        };
      });
      await page.screenshot({ path: path.join(dir, name + ".png") });
      console.log("Captured", name, geometry);
      assert.deepEqual(geometry.clips, []);
      assert(geometry.bottom <= 1 && !geometry.hidden);
      assert.deepEqual(errors, []);
    };
    await page.goto(origin);
    await ready();
    if (probe) {
      await probe({ s, page, save, loc, ready, nextFrame, act, shot, dir });
      assert.deepEqual(errors, []);
      return;
    }
    await act("$i", "markHunt");
    assert.equal(await page.locator(".hm-lands button").count(), 5);
    assert.equal(await page.locator(".hm-slots button").count(), 12);
    await shot("hunt-contract");
    const sword = await page.locator("#mannequin").screenshot();
    await act("markZone:1");
    await nextFrame();
    assert(
      !sword.equals(await page.locator("#mannequin").screenshot()),
      "regional finishes have distinct geometry and color",
    );
    await act("markZone:4", "outfit:9");
    assert(await loc("markGo").isDisabled());
    await shot("eclipse-shield");
    await act("markZone:3", "markSlot:8");
    await shot("dragon-clasp");
    await act("markFocus");
    await shot("hero-preview");
    await page.setViewportSize({ width: 1024, height: 768 });
    await act("markZone:2", "markSlot:10", "markRank:1", "markMod:" + affix("ice"));
    assert.equal(await page.locator(".hm-mods button").count(), H.options(10).length);
    await shot("ring-compact");
    await act("markSign");
    await shot("replace-confirm");
    await act("markCancel", "markRecall");
    assert.deepEqual((await save()).arsenal.hunt, s.arsenal.hunt);
    assert.deepEqual((await save()).equip, s.equip);
    if (process.argv.includes("--quick")) return;
    await page.setViewportSize({ width: 1366, height: 768 });
    await act("markGo");
    await page.waitForSelector("#return");
    await ready();
    last = "boss encounter";
    await page.keyboard.down("j");
    try {
      for (let i = 0; i < 180; i++) {
        if ((await loc("retry").isVisible()) || (await loc("markInspect").isVisible())) break;
        for (const k of ["e", "q", "r", "f"]) await page.keyboard.press(k);
        await page.waitForTimeout(510);
      }
    } finally {
      await page.keyboard.up("j");
    }
    await shot("hunt-resolved");
    const result = await save();
    assert.equal(result.wins[0], s.wins[0] + 1);
    assert.equal(result.arsenal.hunt, undefined);
    assert.deepEqual(result.bag, s.bag);
    const at = result.kits.chest.findIndex((piece) => piece.imprint?.hallmark === 1 && piece.slot === 0);
    assert(at >= 0);
    assert(result.kits.chest[at].locked);
    assert(result.kits.chest[at].imprint.mods.some((q) => q.id === affix("giant")));
    if (await loc("prizeCycle:1").isVisible()) {
      await act("$ArrowRight");
      assert.equal(await loc("markInspect").count(), 0);
      await act("$ArrowLeft");
      assert(await loc("markInspect").isVisible());
    }
    await act("markInspect");
    await ready();
    assert.equal(await page.locator(".loot-grid .chosen").getAttribute("data-act"), "select:" + at);
    await shot("earned-prize");
    await act("wear:" + at, "fitFocus", "form:6", "finish:3", "applyFit");
    await shot("refitted-sabers");
    const armed = await save();
    assert.equal(armed.equip[0].imprint.hallmark, 1);
    assert.equal(armed.equip[0].imprint.skin, 6);
    await act("tab:1", "sortFit:4");
    const fit = H.ranked(
      new F.World(F.load(JSON.stringify(armed), armed.time)),
      armed.bag,
      armed.bag.map((_, i) => i),
      "dps",
    )[0];
    assert.equal(await page.locator(".loot-grid .chosen").getAttribute("data-act"), "select:" + fit);
    await act("sortFit:5");
    await shot("compare-gear");
    await act("sortFit:5");
    const available = armed.bag
      .map((p, i) => ({ p: { ...p, locked: false }, i }))
      .filter((x) => H.loose(x.p));
    const rare = available.find(
      (x) => x.p.tier === 2 && available.some((y) => y.p.slot === x.p.slot && y.p.tier < 2),
    );
    assert(rare);
    const kept = available.find((x) => x.p.slot === rare.p.slot && x.p.tier < 2);
    const outside = available.find((x) => x.p.slot !== rare.p.slot && x.p.tier < 2);
    for (const { i } of [rare, kept, outside]) await act("select:" + i, "lockItem:" + i);
    await act("category:" + rare.p.slot, "scrap:-1", "scopeScrap:1", "rareScrap", "keepScrap:" + kept.i);
    assert.equal(await loc("confirmScrap").textContent(), "确认分解 1 件");
    await shot("safe-salvage");
    const pending = await save();
    await act("confirmScrap");
    const processed = await save();
    assert.deepEqual(
      processed.bag,
      pending.bag.filter((_, i) => i !== rare.i),
    );
    await page.setViewportSize({ width: 1600, height: 900 });
    await act("markHunt", "markZone:2", "markSlot:10", "markMod:" + affix("ice"), "markSign");
    const planned = (await save()).arsenal.hunt;
    assert.deepEqual(planned, { zone: 2, slot: 10, mod: affix("ice"), wins: 0 });
    await shot("frost-order");
    await act("markBack", "$Escape");
    await page.reload();
    await ready();
    const resume = await save();
    assert.deepEqual(resume.arsenal.hunt, planned);
    assert.deepEqual(resume.bag, processed.bag);
    assert.deepEqual(resume.equip, armed.equip);
    assert.deepEqual(errors, []);
    console.log("Verified real drops, refits, filters, quick comparison, partial salvage and persistence");
  } catch (error) {
    console.error("Stopped at", last, errors);
    await page?.screenshot({ path: path.join(dir, "failure.png") }).catch(() => {});
    throw error;
  } finally {
    await browser.close();
    server.close();
  }
}
if (require.main === module)
  play().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = play;
