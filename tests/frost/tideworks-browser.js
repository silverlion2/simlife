"use strict";
// The fixture is a real character with four ordinary victories. Run this
// against the single-file release, including the old-save migration and
// native desktop mouse/keyboard paths, without private renderer hooks.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");
const { run, duel, improve } = require("./homecoming");
const F = require("../../js/frost/model");
const root = path.resolve(__dirname, "../..");
const key = "simlife.frost.v1";
const file = path.join(root, "dist/FrostHarbor.html");
const out = path.join(root, "artifacts/frost/tideworks");

function profile() {
  const g = run(3),
    s = g.s;
  assert(g.forge(0));
  improve(g);
  for (const route of [0, 1, 2, 3]) {
    g.setRoute(route);
    g.advance(s.time + 115000);

    assert(g.enter(0));
    assert.equal(duel(g, true), "victory");
    g.home();
    improve(g);
  }
  assert(g.setRoute(0));
  assert(g.build(7, { type: 4, style: 0, skin: 1, turn: 0 }));
  s.paused = true;
  s.sound = false;
  s.mini = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  delete s.tideworks;
  return s;
}
async function verify() {
  fs.mkdirSync(out, { recursive: true });
  assert(fs.existsSync(file), "Run npm run build:web first");
  const fixture = profile(),
    errors = [];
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
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    const desktop = { width: 1440, height: 900 };
    const page = await browser.newPage({ viewport: desktop });
    page.setDefaultTimeout(45000);
    const start = Date.now();
    await page.clock.setFixedTime(start);
    page.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.stack?.slice(0, 640));
    });
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text().slice(0, 1400));
        console.error(errors.at(-1));
      }
    });
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && req.url() !== origin) errors.push(req.url());
    });
    await page.addInitScript(
      ({ key, fixture }) => {
        if (localStorage.getItem(key)) return;
        fixture.time = Date.now();
        localStorage.setItem(key, JSON.stringify(fixture));
      },
      { key, fixture },
    );
    const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    const press = (k) => page.keyboard.press(k);
    const action = (cmd) => page.locator('#content [data-act="' + cmd + '"]');
    const click = async (cmd) => {
      assert.deepEqual(errors, []);
      await action(cmd).click();
      assert.deepEqual(errors, []);
    };
    const frame = () =>
      page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
    const shot = async (n) => {
      await frame();
      const dimensions = await page.evaluate(() =>
        Array.from(document.querySelectorAll("#window:not([hidden]),#content,#lockDesk,.party-actions"))
          .filter((el) => el.clientWidth)
          .map((el) => [
            el.id || el.className,
            el.clientWidth,
            el.scrollWidth,
            el.clientHeight,
            el.scrollHeight,
          ]),
      );
      await page.screenshot({ path: path.join(out, n + ".png") });
      console.log("Captured", n, JSON.stringify(dimensions));
      for (const [label, width, full] of dimensions)
        assert(full - width <= (label === "window" ? 4 : 2), label + " horizontal overflow");
      assert.deepEqual(errors, []);
    };
    const ready = async () => {
      await page.waitForSelector("#loading", { state: "hidden", timeout: 120000 });
      await require("./arrive")(page);
      await frame();
      await page.waitForSelector("#transition", { state: "hidden" });
      assert.deepEqual(errors, []);
    };
    const print = () =>
      page.locator("#lockModel").evaluate((c) => {
        const img = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let count = 0,
          hash = 0;
        for (let i = 0; i < img.length; i += 68) {
          if (img[i + 3] > 128) count++;
          hash = Math.imul(31, hash) + img[i];
        }
        if (count < (img.length / 68) * 0.04) throw Error("empty 3D model");
        return hash;
      });
    try {
      await page.goto(origin);
      await ready();
      await press("p");
      await shot("01-party");
      await click("lockyard");
      assert.equal(await page.textContent("#title"), "潮轮引桥");
      await click("lockCamera:1");
      await shot("02-plan");
      const fingerprint = await print();
      const canvas = page.locator("#lockModel");
      await canvas.focus();
      await press("ArrowLeft");
      await frame();
      assert.notEqual(await print(), fingerprint, "keyboard orbit");
      const box = await canvas.boundingBox();
      const cx = box.x + box.width * 0.5,
        cy = box.y + box.height * 0.5;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 87, cy + 11, { steps: 4 });
      await page.mouse.up();
      await page.mouse.wheel(0, -86);
      await frame();
      assert.notEqual(await print(), fingerprint, "mouse orbit");
      await click("lockCamera:0");
      await click("lockFrame:2");
      await shot("03-crystal");
      assert.equal((await state()).tideworks.frame, 2);
      await click("lockFrame:0");
      await click("lockBuild:0,0");
      assert.equal((await state()).stock[0], fixture.stock[0] - 18);
      await shot("04-foundations");
      await click("lockFound");
      await click("lockBuild:1,0");
      await page.setViewportSize({ width: 960, height: 600 });
      await shot("05-balance");
      assert(await action("lockCommission:0,1,1").isDisabled());
      await click("lockWeight:3");
      await action("lockHook:1").focus();
      await press("Enter");
      await frame();
      assert.equal((await state()).tideworks.hook, 2);
      await shot("06-balanced");
      await click("lockCommission:0,4,2");
      assert.equal((await state()).tideworks.stage, 3);
      await click("lockRoute:0");
      await page.clock.setFixedTime(start + 210000);
      await page.waitForFunction(() => document.querySelector(".ly-ready"));
      await shot("07-freight");
      await click("lockDeliver:0,2,0,0");
      assert.equal((await state()).tideworks.delivered[0], 1);
      await click("lockAssign:2");
      await click("lockTab:1");
      await shot("08-infrastructure");
      await click("lockAssign:1");
      assert.equal(await page.locator(".ly-hub").count(), 2);
      await shot("08-linked");
      await click("lockChart");
      assert(await page.locator("#lockModel").isVisible());
      await click("lockChart");
      await click("lockAssign:2");
      await click("lockTab:2");
      await click("lockFrame:1");
      await click("lockWeight:4");
      await click("lockHook:2");
      await shot("09-refit");
      await click("lockCommission:1,5,3");
      await click("lockAssign:1");
      await click("lockRoute:1");
      await page.clock.setFixedTime(start + 430000);
      await page.waitForFunction(() => document.querySelector(".ly-ready"));
      await click("lockDeliver:1,0,0,0");
      assert.equal((await state()).civic.packed, 0);
      await page.setViewportSize(desktop);
      await click("lockCamera:1");
      await page.waitForFunction(() => +document.querySelector("#lockModel").dataset.pose > 0.935);
      await click("lockCamera:1");
      await shot("10-open");
      for (let serial = 1; serial <= 2; serial++) {
        await click("civic");
        await click("portTab:3");
        await click("portUnpack");
        await click("lockyard");
        await click("lockDeliver:1,0,1," + serial);
      }
      await click("lockTab:1");
      await click("lockImprove:1");
      assert.equal((await state()).tideworks.built[1], 1);
      await shot("10-link");
      await click("lockChart");
      await shot("10-upgrade");
      await click("lockView");
      await page.waitForSelector("#lookout");
      assert.equal(await page.textContent("#lookout"), "潮轮引桥");
      await shot("11-town");
      await press("l");
      await shot("12-day");
      await press("l");
      await shot("13-night");
      await press("ArrowLeft");
      assert.equal(await page.textContent("#lookout"), "环岛远眺");
      await press("ArrowRight");
      assert.equal(await page.textContent("#lookout"), "潮轮引桥");
      await press("Escape");
      await page.click("#cityStatus");
      await click("lockyard");
      assert.match(await page.textContent("#lockCaption"), /铸肋桥/);
      await click("party");
      await page.setViewportSize({ width: 960, height: 600 });
      await shot("14-expedition");
      await page.reload();
      await ready();
      await press("o");
      await click("portTab:3");
      await click("lockyard");
      assert.match(await page.textContent("#lockDesk"), /渔夫浓汤/);
      assert.equal((await state()).tideworks.delivered[1], 3);
      assert.deepEqual(errors, []);
      console.log("Tideworks construction, dispatch, close-up, save and reload passed.");
    } catch (e) {
      await page.screenshot({ path: path.join(out, "failure.png") }).catch(() => {});
      console.error(
        (
          await page
            .locator("#content")
            .textContent()
            .catch(() => "")
        ).slice(0, 1200),
      );
      throw e;
    }
  } finally {
    await browser.close();
    server.close();
  }
}
if (require.main === module)
  verify().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { profile };
