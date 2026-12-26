"use strict";
// Exercise the shipping single file, starting with a real pre-lighthouse
// campaign save. Input, simulation and rendering stay on their normal paths.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const campaign = require("./campaign");
const root = path.resolve(__dirname, "../.."),
  file = path.join(root, "dist/FrostHarbor.html");
const out = path.join(root, "artifacts/frost/tide");
const key = "simlife.frost.v1";

async function main() {
  fs.mkdirSync(out, { recursive: true });
  assert(fs.existsSync(file), "run npm run build:web first");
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
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const origin = "http://127.0.0.1:" + server.address().port;
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 900));
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== origin + "/") errors.push(r.url());
    });
    page.setDefaultTimeout(95000);
    const old = campaign();
    delete old.tide;
    delete old.sigil;
    delete old.music;
    delete old.offline;
    old.paused = true;
    await page.addInitScript(
      ({ old, key }) => {
        if (localStorage.getItem(key)) return;
        old.time = Date.now();
        localStorage.setItem(key, JSON.stringify(old));
      },
      { old, key },
    );
    const save = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    const click = (cmd) => page.click('[data-act="' + cmd + '"]');
    const press = (k) => page.keyboard.press(k);
    const ready = async () => {
      await page.waitForSelector("#loading", { state: "hidden" });
      await require("./arrive")(page);
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      await page.waitForSelector("#transition", { state: "hidden" });
      assert.deepEqual(errors, []);
    };
    const shot = async (name) => {
      await page.screenshot({ path: path.join(out, name + ".png") });
      console.log("Captured", name);
      assert.deepEqual(errors, []);
    };
    const checkPanel = async () => {
      const bounds = await page.locator("#content").evaluate((el) => ({
        width: el.clientWidth,
        scroll: el.scrollWidth,
        top: el.scrollTop,
      }));
      assert(bounds.scroll <= bounds.width + 1, "no horizontal clipping");
      assert.equal(bounds.top, 0, "page opens at the start");
    };
    const fingerprint = () =>
      page.locator("#blueprint").evaluate((c) => {
        const p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let hash = 71;
        for (let i = 0; i < p.length; i += 364) hash = Math.imul(hash, 31) + p[i];
        return hash;
      });
    await page.goto(origin + "/");
    await ready();
    await press("p");
    await click("report");
    await checkPanel();
    await click("logTab:1");
    assert.match(await page.textContent("#content"), /暂无离线收获/);
    await click("logTab:3");
    await checkPanel();
    assert.equal(await page.locator(".supply-forecast").count(), 4);
    assert.equal((await save()).tide.sailing, false, "examining forecasts never switches routes");
    await press("Escape");
    assert.equal(await page.textContent("#title"), "横版远征");
    await press("Escape");
    await page.click("#objective");
    assert.equal(await page.textContent("#title"), "潮汐灯塔");
    assert(await page.getByRole("group", { name: "灯火与盔甲配色" }).isVisible());
    await checkPanel();
    assert(await page.isDisabled('[data-act="improve:tower"]'));
    await shot("old-save");
    await click("sail");
    assert.equal((await save()).tide.sailing, true);
    assert.equal((await save()).paused, false);
    await click("tidePage:1");
    await checkPanel();
    assert.equal(await page.locator('[data-act="enter:3"]').count(), 0);
    await shot("locked");
    await click("tidePage:0");
    const image = await fingerprint();
    await click("spin:1");
    const turn = await fingerprint();
    assert.notEqual(turn, image);
    await page.waitForSelector('[data-act="improve:tower"]:enabled');
    assert.equal(await fingerprint(), turn, "receiving supplies preserves model orientation");
    assert(Number(await page.textContent("#glass")) >= 4);
    await click("improve:tower");
    let built = await save();
    assert.equal(built.tide.tower, 1);
    assert.deepEqual(built.buildings, old.buildings);
    assert.equal(built.stock[3], old.stock[3] - 1);
    await click("tidePage:1");
    await checkPanel();
    await shot("dragon-wide");
    await click("examine");
    await click("detail:1");
    await page.locator("#blueprint").press("ArrowLeft");
    await shot("inspect");
    await press("Escape");
    await press("Escape");
    await page.setViewportSize({ width: 1200, height: 750 });
    await ready();
    await press("g");
    assert.equal(await page.textContent("#title"), "首领战印");
    await click("sigilPage:3");
    assert.equal(await page.locator('[data-act="equipMark:3"]').count(), 0);
    await click("sigilPage:1");
    await click("equipMark:1");
    await press("Escape");
    assert.equal((await save()).sigil, 1);
    await press("h");
    await click("tidePage:1");
    await click("enter:3");
    await ready();
    await press("e");
    await page.waitForFunction(() => document.getElementById("wornSigil").title.includes("触发 1 次"));
    await press("g");
    assert.equal(await page.locator('[data-act^="equipMark:"]').count(), 0, "cannot change marks mid-battle");
    await press("Escape");
    await ready();
    await press("p");
    await click("report");
    assert.match(await page.textContent(".report-tabs .active"), /本场支援/);
    await page.waitForSelector("#supplyReport tbody");
    assert.equal(await page.getAttribute("#ward", "role"), "img");
    await shot("support");
    await press("Escape");
    await press("Escape");
    await press("t");
    await click("home");
    await ready();
    await press("g");
    await click("equipMark:-1");
    await press("Escape");
    await ready();
    await press("p");
    await page.waitForSelector('#partyStage[data-route="3"]');
    await click("expand");
    await shot("strait");
    await press("Escape");
    await press("Escape");
    await press("t");
    await click("tide");
    await checkPanel();
    await shot("chamber");
    const before = await save();
    await click("enter:3");
    await ready();
    assert.equal(await page.textContent("#place b"), "覆潮海龙");
    await page.waitForSelector('#mini[data-route="3"]');
    await shot("harbor-battle");
    await page.waitForFunction(() =>
      [...document.querySelectorAll("audio")].some(
        (a) => a.dataset.score === "3" && !a.paused && a.currentTime > 0.01,
      ),
    );
    assert.equal((await save()).music, 1);

    const hints = new Set();
    await page.keyboard.down("j");
    for (let j = 0; j < 145; j++) {
      if (await page.isVisible('[data-act="retry"]')) break;
      const hint = await page.textContent("#place small");
      if (/吐息|俯冲|浪墙/.test(hint)) hints.add(hint.split(" ")[0]);
      for (const k of ["q", "r", "e"]) await press(k);
      const health = await page.textContent("#health span");
      if (Number(health.split("/")[0]) < 220) await press("f");
      await page.waitForTimeout(315);
    }
    await page.keyboard.up("j");
    await shot("settlement");
    assert.equal(await page.textContent("#title"), "秘境净化");
    assert.match(await page.textContent("#content"), /龙鳞 \+1/);
    assert.match(await page.textContent(".run-supply"), /潮晶 \+[1-9]/);
    assert.match(await page.textContent(".run-supply"), /护盾刷新/);
    assert(hints.size > 0, "at least one readable telegraph");
    const won = await save();
    assert.equal(won.tide.scales, 1);
    assert.equal(won.tide.kills, 1);
    assert.equal(won.stock[3], before.stock[3] + 4);
    assert(won.tide.glass > before.tide.glass && won.laps > before.laps);
    assert.deepEqual(won.wins, old.wins);
    await click("home");
    await ready();
    await press("h");
    assert(await page.isVisible('[data-act="improve:crest"]'));
    await click("dye:2");
    await click("improve:crest");
    await shot("engraving");
    const engraved = await save();
    assert.equal(engraved.tide.crest, 1);
    assert.equal(engraved.tide.scales, 0);
    assert.equal(engraved.tide.style, 2);
    await click("tidePage:1");
    await click("rank:1");
    assert(await page.isEnabled('[data-act="enter:3"]'));
    assert(await page.isDisabled('[data-act="rank:1"]'));
    await click("tidePage:0");
    await click("lookout");
    await ready();
    assert.equal(await page.textContent("#lookout"), "北港灯塔");
    await shot("lighthouse");
    await press("ArrowRight");
    await ready();
    assert.equal(await page.textContent("#lookout"), "港城全景");
    await press("h");
    await click("tidePage:0");
    await press("Escape");
    assert(!(await page.isVisible("#buildHud")));
    await page.reload();
    await ready();
    const again = await save();
    assert.equal(again.tide.tower, 1);
    assert.equal(again.tide.crest, 1);
    assert.equal(again.tide.kills, 1);
    assert.equal(again.tide.style, 2);
    assert.deepEqual(again.buildings, old.buildings);
    assert.deepEqual(errors, []);
    // The map previews a transaction without touching the active town.
    await press("c");
    await checkPanel();
    await click("parcel:1");
    await click("parcel:7");
    assert.equal(await page.textContent(".trade-revenue span"), "4 条商路");
    assert.equal(await page.textContent(".district-map .gateway"), "秘境之门");
    assert.deepEqual((await save()).buildings, old.buildings);
    await press("Escape");
    await ready();
    assert.deepEqual((await save()).buildings, old.buildings);
    await press("b");
    await ready();
    await page.click("#streetPlan");
    assert.equal(await page.textContent("#title"), "街区规划");
    await page.setViewportSize({ width: 1024, height: 640 });
    await checkPanel();
    await page.click('[data-act="parcel:1"]');
    await page.click('[data-act="parcel:7"]');
    await shot("district-small");
    assert.equal(await page.locator(".trade-line").count(), 4);
    assert.deepEqual(await page.locator(".trade-ledger .gain").allTextContents(), ["+2", "+6"]);
    await page.click('[data-act="moveParcel"]');
    const moved = await save();
    const swapped = old.buildings.map((b) => ({ ...b, site: b.site === 1 ? 7 : b.site === 7 ? 1 : b.site }));
    assert.deepEqual(moved.buildings, swapped);
    await press("Escape");
    await ready();
    await page.click("#cityStatus");
    await click("lot:7");
    await click("startMove");
    await click("parcel:17");
    assert.equal(await page.textContent('[data-act="moveParcel"]'), "确认搬迁");
    await click("clearParcel");
    assert.equal(await page.locator('[data-act="moveParcel"]').count(), 0);
    await press("Escape");
    await ready();
    await page.reload();
    await ready();
    assert.deepEqual((await save()).buildings, swapped);
    assert.deepEqual(errors, []);
    await press("k");
    await click("sigils");
    await checkPanel();
    await click("sigilPage:3");
    await shot("sea-sigil-small");
    await click("equipMark:3");
    await press("Escape");
    assert.equal((await save()).sigil, 3);
    const pending = await save();
    const cheap = pending.bag.findIndex((item) => !item.plus && item.tier < 2);
    assert(cheap >= 0);
    await press("i");
    await checkPanel();
    await click("category:" + pending.bag[cheap].slot);
    await click("select:" + cheap);
    assert.deepEqual((await save()).equip, pending.equip);
    await click("lockItem:" + cheap);
    assert(await page.isDisabled('[data-act="scrap:' + cheap + '"]'));
    const savedBag = (await save()).bag;
    assert(savedBag[cheap].locked);
    const preserved = savedBag.filter((item) => item.locked || item.plus || item.tier >= 2);
    await click("scrap:-1");
    await checkPanel();
    assert.equal(await page.locator(".scrap-list .row").count(), savedBag.length - preserved.length);
    await page.locator(".scrap-list").focus();
    await press("End");
    await page.waitForFunction(() => {
      const list = document.querySelector(".scrap-list");
      return list.scrollHeight <= list.clientHeight || list.scrollTop > 0;
    });
    await click("backLoot");
    assert.deepEqual((await save()).bag, savedBag);
    await click("scrap:-1");
    await click("confirmScrap");
    await shot("locked-loot");
    assert.deepEqual((await save()).bag, preserved);
    await press("Escape");
    await page.reload();
    await ready();
    assert.deepEqual((await save()).bag, preserved);
    assert.equal((await save()).sigil, 3);
    assert.deepEqual(errors, []);
    await page.addInitScript((key) => {
      if (sessionStorage.getItem("aged")) return;
      const s = JSON.parse(localStorage.getItem(key));
      s.time = Date.now() - 9 * 3600000;
      localStorage.setItem(key, JSON.stringify(s));
      sessionStorage.setItem("aged", "1");
    }, key);
    await page.reload();
    await ready();
    const offline = (await save()).offline;
    assert.equal(offline.seconds, 28800);
    assert(offline.glass > 0 && offline.runs[3] > 0);
    await press("p");
    await click("report");
    await checkPanel();
    assert.match(await page.textContent(".report-tabs .active"), /最近离线/);
    assert.match(await page.textContent(".supply-note"), /8 小时/);
    await shot("offline");
    await click("logTab:3");
    await checkPanel();
    await shot("hour-ahead");
    await click("logTab:1");
    assert.deepEqual((await save()).offline, offline);
    assert.deepEqual(errors, []);
    console.log("PASS idle receipt, forecast, support and keyboard salvage scroll");
    console.log("PASS meteor aftershock, mark restrictions, inventory filter, item lock and bulk salvage");
    console.log("PASS district map, cancellation, compact window swap, clear and reload");
    console.log(
      "PASS migration, widescreen, 2D route, 3D dragon, ward, upgrade, lookout and reload",
      Array.from(hints),
    );
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
