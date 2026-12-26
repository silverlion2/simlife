"use strict";
// Load both files on the same origin, including a return visit and a reset.
const assert = require("node:assert/strict");
const path = require("node:path");
const http = require("node:http");
const fs = require("node:fs");
const { chromium } = require("playwright");

async function main() {
  const out = path.resolve(__dirname, "../../artifacts/frost");
  fs.mkdirSync(out, { recursive: true });
  const files = new Map([
    ["/", "FrostHarbor.html"],
    ["/tour", path.join(out, "FrostHarbor-Showcase.html")],
  ]);
  const server = http.createServer((req, res) => {
    if (!files.has(req.url)) return res.writeHead(404).end();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(path.resolve(__dirname, "../../dist", files.get(req.url))).pipe(res);
  });
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH ||
      ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const origin = "http://127.0.0.1:" + server.address().port;
    const page = await browser.newPage({ viewport: { width: 1152, height: 720 } });
    page.setDefaultTimeout(100000);
    const problems = [];
    page.on("pageerror", (err) => problems.push(err.message));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && (r.resourceType() !== "document" || new URL(r.url()).origin !== origin))
        problems.push(r.url());
    });
    const ready = async () => {
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      await page.waitForSelector("#transition", { state: "hidden" });
    };
    const open = async (path) => {
      await page.goto(origin + path);
      await page.waitForSelector("#loading", { state: "hidden" });
      await require("./arrive")(page);
      await ready();
    };
    const demo = "simlife.frost.showcase.v1",
      normal = "simlife.frost.v1";
    const get = (key) => page.evaluate((k) => localStorage.getItem(k), key);
    const profile = async (key) => JSON.parse(await get(key));
    const act = (act) => page.click('[data-act="' + act + '"]');
    const escape = () => page.keyboard.press("Escape");
    const exportFile = async (slot) => {
      const file = path.join(out, "save-" + slot + ".json");
      const pending = page.waitForEvent("download");
      await act("exportSave");
      await (await pending).saveAs(file);
      assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).slot, slot);
      return file;
    };
    const pick = async (path) => {
      const pending = page.waitForEvent("filechooser");
      await act("pickSave");
      await (await pending).setFiles(path);
    };
    await open("/");
    assert.equal((await profile(normal)).buildings.length, 3);
    assert.equal(await get(demo), null);
    assert.equal(await page.locator("#showcaseProfile").count(), 0);
    assert.equal(await page.locator("#harborProfile").count(), 0);
    assert.equal(
      await page.locator("#eliteProfile").count(),
      0,
      "advanced progress is not shipped in the regular game",
    );
    await escape();
    await act("quality:0");
    await escape();
    await open("/tour");
    const protectedSave = await get(normal);
    const initial = await profile(demo);
    assert.equal(initial.level, 9);
    assert.equal(initial.party, 5);
    assert.equal(initial.buildings.length, 18);
    assert.equal(initial.mini, true);
    const fixture = require("./campaign")();
    assert(
      initial.laps >= fixture.laps && initial.laps < fixture.laps + 24,
      "the preset does not collect an eight-hour windfall",
    );
    assert.equal(initial.tide.tower, 1);
    assert.equal(initial.tide.sailing, true);
    assert.equal(await page.textContent("#lookout"), "环岛远眺");
    assert(await page.isVisible("#cameraTools"));
    assert.equal(await page.textContent('[data-act="cancelBuild"]'), "回到广场");
    await page.screenshot({ path: path.join(out, "showcase.png") });
    assert(await page.isVisible('[data-act="journey"]'));
    await act("journey");
    await page.screenshot({ path: path.join(out, "guide.png") });
    assert(await page.isVisible(".guide-dragon"));
    await act("elite");
    await page.screenshot({ path: path.join(out, "elite.png") });
    assert.equal((await profile(demo)).tide.crest, 0, "opening the preview is read-only");
    await act("examine");
    await act("detail:1");
    await escape();
    await escape();
    assert.match(await page.textContent("#title"), /冒险向导/);
    await escape();
    assert(await page.isVisible("#cameraTools"));

    await act("cancelBuild");
    await ready();
    await escape();
    assert(await page.isVisible('[data-act="quality:2"].active'), "showcase opens on fine quality");
    await act("backups");
    const tourFile = await exportFile("showcase");
    await act("menu");
    await act("sound");
    await act("quality:1");
    await escape();
    assert.equal((await profile(demo)).sound, false);
    await open("/tour");
    assert.equal((await profile(demo)).sound, false);
    await act("cancelBuild");
    await ready();
    await escape();
    assert(await page.isVisible('[data-act="quality:1"].active'));
    await act("reset");
    assert.match(await page.textContent("#title"), /还原繁荣体验/);
    await act("erase");
    await ready();
    assert.equal((await profile(demo)).sound, true);
    assert.equal(await page.textContent("#lookout"), "环岛远眺");
    assert.deepEqual((await profile(demo)).buildings, initial.buildings);
    assert.equal(await get(normal), protectedSave);
    assert.equal(await get("frost.quality"), "fast");
    assert.equal(await get("frost.showcase.quality"), "auto");
    await page.setViewportSize({ width: 960, height: 600 });
    await ready();
    await act("journey");
    await page.screenshot({ path: path.join(out, "guide-small.png") });
    await act("elite");
    await page.screenshot({ path: path.join(out, "elite-small.png") });
    assert.equal(await page.locator("#content").evaluate((c) => c.scrollWidth <= c.clientWidth + 1), true);
    await act("applySave");
    await ready();
    const late = await profile(demo);
    assert.equal(late.tide.tower, 3);
    assert.equal(late.tide.crest, 3);
    assert.equal(late.sigil, 1);
    assert.equal(late.tide.style, 2);
    assert.equal(late.level, 10);
    assert(late.bag.length < 36);
    assert.equal(await get(normal), protectedSave);
    assert(!(await page.isVisible("#cameraTools")));
    assert(await page.isVisible("#expedition"));
    await page.keyboard.press("h");
    assert(await page.isEnabled('[data-act="enter:3"]'));
    await escape();
    await escape();
    await act("backups");
    await act("undoSave");
    await act("applySave");
    await ready();
    assert.equal((await profile(demo)).level, 9);
    assert.equal((await profile(demo)).tide.crest, 0);
    assert.equal(await get(normal), protectedSave);
    console.log(
      "PASS compact PC guide, expanded armor, preview cancellation, campaign separation and one-step rollback",
    );
    await escape();
    await act("journey");
    await act("harborProfile");
    await page.screenshot({ path: path.join(out, "harbor-small.png") });
    assert.equal(await page.getAttribute('[data-act="harborKit:0"]', "aria-pressed"), "true");
    await act("harborKit:2");
    assert.match(await page.textContent(".tour-beast"), /霜冠夜枭/);
    assert.equal((await profile(demo)).quarry.active, -1);
    await escape();
    assert.equal((await profile(demo)).level, 9);
    await page.setViewportSize({ width: 1366, height: 768 });
    await act("harborProfile");
    await act("harborKit:1");
    await page.screenshot({ path: path.join(out, "harbor-hunter.png") });
    assert.equal(await get(normal), protectedSave);
    await act("applySave");
    await ready();
    const lord = await profile(demo);
    assert.equal(lord.quarry.active, 0);
    assert.deepEqual(lord.quarry.rank, [3, 3, 3, 3]);
    assert.equal(lord.equip[0].imprint.skin, 3);
    assert(lord.equip.every((piece) => piece.soul >= 1));
    assert.deepEqual(lord.heritage.active, [0, 7, 11]);
    assert.equal(lord.buildings.length, 19);
    assert.equal(lord.bastion.badges, 13);
    assert(lord.bastion.wins.every(Boolean));
    assert.equal(lord.kits.plans.length, 3);
    await open("/tour");
    assert.equal((await profile(demo)).quarry.active, 0);
    await act("cancelBuild");
    await ready();
    await page.screenshot({ path: path.join(out, "harbor-loaded.png") });
    await page.keyboard.press("i");
    await act("tab:5");
    await act("kitPick:2");
    assert.match(await page.textContent(".kit-facts"), /霜冠夜枭/);
    assert.match(await page.textContent(".kit-souls"), /三相.*不熄.*雪葬/);
    await page.screenshot({ path: path.join(out, "harbor-locker.png") });
    await act("kitEdit:confirm");
    await act("kitApply");
    assert.equal((await profile(demo)).quarry.active, 2);
    assert.deepEqual((await profile(demo)).heritage.active, [3, 5, 10]);
    await escape();
    await escape();
    await act("backups");
    await act("undoSave");
    await act("applySave");
    await ready();
    assert.equal((await profile(demo)).level, 9);
    assert.equal((await profile(demo)).quarry.active, -1);
    assert.equal(await get(normal), protectedSave);
    console.log("PASS harbormaster, three loadouts, four beast bonds, camera, cold boot and undo");
    await page.setViewportSize({ width: 1152, height: 720 });
    await open("/");
    const restored = await profile(normal);
    assert.equal(restored.buildings.length, 3);
    assert.equal(restored.level, 1);
    assert.equal(await page.isVisible("#cameraTools"), false);
    await escape();
    await act("backups");
    const normalFile = await exportFile("campaign");
    await pick(tourFile);
    await page.waitForSelector("#fileHint:not(:empty)");
    assert.match(await page.textContent("#fileHint"), /当前进度已保留/);
    assert.equal((await profile(normal)).level, 1);
    await escape();
    await page.keyboard.press("p");
    await act("recruit");
    await escape();
    assert.equal((await profile(normal)).party, 2);
    await escape();
    await act("backups");
    await pick(normalFile);
    await page.waitForSelector('[data-act="applySave"]');
    assert.equal((await profile(normal)).party, 2, "preview is not a write");
    await page.screenshot({ path: path.join(out, "restore.png") });
    await act("backups");
    assert.equal((await profile(normal)).party, 2, "cancel leaves the current profile alone");
    await pick(normalFile);
    await act("applySave");
    await ready();
    assert.equal((await profile(normal)).party, 1);
    await escape();
    await act("backups");
    await act("undoSave");
    await act("applySave");
    await ready();
    assert.equal((await profile(normal)).party, 2);
    assert.equal((await profile(demo)).level, 9);
    assert.deepEqual(problems, []);
    console.log("PASS showcase, quality, reload, reset, isolation, export, preview, restore and undo");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
