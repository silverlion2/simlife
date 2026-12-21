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
    ["/tour", "FrostHarbor-Showcase.html"],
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
      await ready();
    };
    const demo = "simlife.frost.showcase.v1",
      normal = "simlife.frost.v1";
    const get = (key) => page.evaluate((k) => localStorage.getItem(k), key);
    const profile = async (key) => JSON.parse(await get(key));
    const act = (act) => page.click('[data-act="' + act + '"]');
    const escape = () => page.keyboard.press("Escape");
    await open("/");
    assert.equal((await profile(normal)).buildings.length, 3);
    assert.equal(await get(demo), null);
    assert.equal(await page.locator("#showcaseProfile").count(), 0);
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
    assert(initial.laps >= 297 && initial.laps < 315, "the preset does not collect an eight-hour windfall");
    assert.equal(await page.textContent("#lookout"), "环岛远眺");
    assert(await page.isVisible("#cameraTools"));
    assert.equal(await page.textContent('[data-act="cancelBuild"]'), "回到广场");
    await page.screenshot({ path: path.join(out, "showcase.png") });
    await act("cancelBuild");
    await ready();
    await escape();
    assert(await page.isVisible('[data-act="quality:2"].active'), "showcase opens on fine quality");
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
    await open("/");
    const restored = await profile(normal);
    assert.equal(restored.buildings.length, 3);
    assert.equal(restored.level, 1);
    assert.equal(await page.isVisible("#cameraTools"), false);
    assert.deepEqual(problems, []);
    console.log("PASS showcase opening, quality, reload, reset and same-origin save isolation");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
