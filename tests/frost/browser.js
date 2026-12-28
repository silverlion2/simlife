"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const files = require("../../scripts/build-frost");
const types = {
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".js": "text/javascript",
  ".css": "text/css",
};
const portable = process.argv[2] === "--portable";
const address = portable ? undefined : process.argv[2];
const server = http.createServer((req, res) => {
  if (portable) {
    if (req.url !== "/") {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", types[".html"]);
    fs.createReadStream(path.resolve(__dirname, "../../dist/FrostHarbor.html")).pipe(res);
    return;
  }
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!files.includes(file)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", types[path.extname(file)] || "text/plain");
  fs.createReadStream(path.join(__dirname, "../..", file)).pipe(res);
});
const output = path.resolve(__dirname, "../../artifacts/frost");

async function main() {
  fs.mkdirSync(output, { recursive: true });
  if (portable)
    assert.ok(
      fs.existsSync(path.resolve(__dirname, "../../dist/FrostHarbor.html")),
      "Build the portable HTML before testing it",
    );
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH ||
      ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
    const errors = [];
    if (portable)
      page.on("request", (request) => {
        if (/^https?:/.test(request.url()) && request.resourceType() !== "document")
          errors.push("Standalone requested " + request.url());
      });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.setDefaultTimeout(45000);
    const click = (q) => page.click(q);
    const action = (a) => click('[data-act="' + a + '"]');
    const close = () => click("#close");
    const waitForView = async () => {
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
      await page.waitForSelector("#transition", { state: "hidden" });
    };
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
    const inspect = async (selector) => {
      const digest = () =>
        page.locator(selector).evaluate((canvas) => {
          const ctx = canvas.getContext("2d");
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let opaque = 0,
            hash = 0;
          for (let i = 0; i < pixels.length; i += 172) {
            if (pixels[i + 3] > 230) opaque++;
            hash = Math.imul(hash, 31) + pixels[i];
          }
          return { opaque, hash };
        });
      const front = await digest();
      assert.ok(front.opaque > 800, selector + " has a rendered model");
      await action("spin:1");
      assert.notEqual((await digest()).hash, front.hash, selector + " rotates");
      await page.locator(selector).press("ArrowLeft");
      const turn = await digest();
      const pixels = () => page.locator(selector).evaluate((c) => [c.width, c.height]);
      const initialSize = await pixels();
      const box = await page.locator(selector).boundingBox();
      assert.ok(box);
      await page.mouse.move(box.x + box.width * 0.34, box.y + box.height * 0.45);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.67, box.y + box.height * 0.45, { steps: 3 });
      await page.waitForFunction((selector) => {
        const c = document.querySelector(selector);
        return c.style.opacity === "0" && c.nextElementSibling?.tagName === "CANVAS";
      }, selector);
      await page.mouse.up();
      await page.waitForFunction(
        (selector) => document.querySelector(selector).style.opacity !== "0",
        selector,
      );
      const rested = await digest();
      assert.notEqual(rested.hash, turn.hash, selector + " drag changes the preview");
      assert.ok(rested.opaque > 800, selector + " final preview is visible");
      assert.deepEqual(await pixels(), initialSize, selector + " restores full preview resolution");
      await action("examine");
      const enlarged = await page.locator(selector).boundingBox();
      assert.ok(enlarged.height > box.height);
      const whole = await digest();
      await action("detail:1");
      assert.equal(await page.textContent(".studio-tools output"), "125%");
      assert.notEqual((await digest()).hash, whole.hash, "the magnifier rerenders the mesh");
      const closeup = await digest();
      await page.locator(selector).press("ArrowDown");
      assert.notEqual((await digest()).hash, closeup.hash, "vertical inspection moves the crop");
      await action("detail:0");
      assert.equal(await page.textContent(".studio-tools output"), "100%");
      await page.keyboard.press("Escape");
      assert.equal(await page.getAttribute(".loupe", "aria-pressed"), "false");
      assert.ok(await page.isVisible(selector));
    };
    const fits = () =>
      page.evaluate(
        () =>
          document.querySelector("#content").scrollWidth <=
          document.querySelector("#content").clientWidth + 1,
      );
    const checkArt = async (selector, expected) => {
      const digests = await page.locator(selector).evaluateAll((nodes) =>
        nodes.map((tile) => {
          const w = tile.width,
            h = tile.height;
          const data = tile.getContext("2d").getImageData(0, 0, w, h).data;
          let hash = 0,
            count = 0;
          for (let pixel = 0; pixel < w * h; pixel++) {
            if (data[pixel * 4 + 3] < 220) continue;
            const x = pixel % w,
              y = Math.floor(pixel / w);
            if (tile.hasAttribute("data-boss") && (x < 2 || x >= w - 2 || y < 2 || y >= h - 2))
              throw Error("Clipped boss " + tile.dataset.boss);
            count++;
            hash = Math.imul(hash, 31) + data[pixel * 4];
          }
          if (count < w * h * 0.05) throw Error("Portrait is blank");
          return hash;
        }),
      );
      assert.equal(new Set(digests).size, expected);
      assert.ok(await fits(), "gallery fits the window");
    };
    const shot = async (name) => {
      await page.waitForTimeout(350);
      await page.waitForSelector("#transition", { state: "hidden" });
      await page.screenshot({ path: path.join(output, name + ".png") });
      console.log("Captured", name);
    };
    if (!address) await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    await page.goto(address || "http://127.0.0.1:" + server.address().port + "/");
    await page.waitForSelector("#loading", { state: "hidden" });
    await page.waitForSelector("#entryHaven");
    assert.equal(await page.locator("audio").count(), 0, "no music request before the first user input");
    await require("./arrive")(page);
    assert(await page.evaluate(() => document.querySelector("#world").getContext("webgl2") !== null));
    const hasStarterHarbor = () =>
      page.evaluate(() => {
        const shade = document.getElementById("backdrop");
        return !shade
          ? null
          : shade instanceof HTMLImageElement &&
              shade.complete &&
              shade.naturalWidth === FrostHarborPass.w &&
              shade.naturalHeight === FrostHarborPass.h;
      });
    const warm = await hasStarterHarbor();
    if (warm !== null) assert(warm, "pristine PC harbor can reuse its own static layer");
    await shot("town");
    const hears = (index) =>
      page.waitForFunction((i) => {
        const score = document.querySelector('audio[data-score="' + i + '"]');
        return score && !score.paused && !score.error && score.currentTime > 0.01 && score.readyState >= 2;
      }, index);
    const resolution = () => page.locator("#world").evaluate((el) => el.width);
    assert.ok((await resolution()) >= 1100, "default view preserves desktop resolution");
    await click("#avatar");
    await inspect("#mannequin");
    await shot("wardrobe");
    await hears(0);
    await close();
    await page.keyboard.press("Escape");
    await action("music:0");
    assert.equal((await save()).music, 0);
    assert.equal((await save()).sound, true);
    assert(await page.evaluate(() => [...document.querySelectorAll("audio")].every((a) => a.paused)));
    await action("sound");
    await action("music:2");
    assert.equal((await save()).sound, false);
    assert.equal((await save()).music, 2);
    await hears(0);
    await shot("audio");
    await action("sound");
    await action("quality:0");
    const fast = await resolution();
    await action("quality:2");
    assert.ok((await resolution()) > fast);
    assert.equal(await page.evaluate(() => localStorage.getItem("frost.quality")), "fine");
    await action("quality:1");
    await close();
    assert.equal(
      await hasStarterHarbor(),
      warm,
      "switching quality preserves the full resolution starting harbor",
    );
    await click("#smith");
    await action("upgradeGear:0");
    await close();
    assert.equal((await save()).equip[0].plus, 1);
    await click("#objective");
    await click("#expedition");
    await action("route:2");
    await page.waitForSelector('#partyStage[data-route="2"]');
    await action("route:1");
    await page.waitForSelector('#partyStage[data-route="1"]');
    await action("recruit");
    await page.waitForFunction(
      () => Number.parseFloat(document.getElementById("partyStage").dataset.progress) > 0.32,
    );
    await shot("party");
    await hears(1);
    await action("expand");
    assert.equal(await page.getAttribute(".expand", "aria-pressed"), "true");
    assert.equal(await page.getAttribute("#partyStage", "data-lens"), "wide");
    await page.keyboard.press("F2");
    await page.waitForSelector('#partyStage[data-lens="follow"]');
    await action("partyLens");
    assert.equal(await page.getAttribute("#partyStage", "data-lens"), "wide");
    assert.ok(!(await page.isVisible("#wallet")));
    await page.keyboard.press("Escape");
    assert.equal(await page.getAttribute(".expand", "aria-pressed"), "false");
    assert.ok(await page.isVisible("#wallet"));
    await action("toggleMini");
    await page.waitForSelector('#mini[data-route="1"]');
    const first = await save();
    assert.equal(first.route, 1);
    assert.equal(first.party, 2);
    assert.equal(first.quest, 1);
    await click('[data-go="build"]');
    await page.waitForSelector("#buildHud");
    await waitForView();
    await page.mouse.click(402, 515);
    await checkArt("canvas[data-plan]", 7);
    await shot("plans");
    await action("plan:3");
    await action("skin:2");
    await action("style:1");
    await action("turn:1");
    for (const i of [1, 2, 3]) await action("ornament:" + i);
    await inspect("#blueprint");
    await shot("design");
    await action("construct");
    await shot("town-plan");
    await action("panorama");
    await page.waitForSelector("#landmarks");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.textContent("#lookout"), "灯火长街");
    await shot("lookout");
    await action("lens:1");
    assert.equal(await page.textContent("#magnification"), "125%");
    await page.mouse.move(474, 331);
    await page.mouse.down();
    await page.mouse.move(730, 502, { steps: 3 });
    await page.mouse.up();
    await page.keyboard.press("l");
    assert.ok((await page.textContent("#sky")).includes("晴昼"));
    await shot("lookout-sun");
    await action("light");
    assert.ok((await page.textContent("#sky")).includes("月夜"));
    await shot("lookout-moon");
    if (portable) {
      const pending = page.waitForEvent("download", { timeout: 60000 });
      await action("photograph");
      const file = await pending;
      assert.match(file.suggestedFilename(), /霜港-灯火长街-月夜\.png$/);
      const name = path.join(output, "postcard.png");
      await file.saveAs(name);
      const bytes = fs.readFileSync(name),
        w = bytes.readUInt32BE(16),
        h = bytes.readUInt32BE(20);
      assert.ok(w > 3000 && h > 2000 && w * h <= 8294400 && Math.abs(w / h - 1100 / 720) < 0.001);
      assert.ok(bytes.length > 200000, "postcard contains city imagery");
      console.log("Downloaded", w, h, "postcard");
    }
    await action("lens:0");
    assert.equal(await page.textContent("#magnification"), "100%");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#plotTip");
    await action("cancelBuild");
    if (warm) await page.waitForSelector("canvas#backdrop", { state: "attached" });
    const after = await save();
    assert.deepEqual(after.buildings.at(-1), {
      site: 7,
      type: 3,
      level: 1,
      skin: 2,
      style: 1,
      turn: 1,
      ornament: 3,
    });
    await page.reload();
    await page.waitForSelector("#loading", { state: "hidden" });
    await require("./arrive")(page);
    assert.deepEqual((await save()).buildings, after.buildings);
    await click("#enter");
    await checkArt("canvas[data-boss]", 3);
    await shot("gates");
    await action("enter:0");
    await page.waitForSelector("#return");
    await waitForView();
    const beforeFight = await save();
    await page.waitForSelector("#mini");
    await shot("fight");
    await hears(2);
    assert.equal((await save()).music, 2);
    await page.keyboard.down("j");
    let bossSeen = false;
    // A flask restores 55% and the expedition carries just three. Drinking
    // after every scratch can leave no supplies for the last room.
    const deadline = Date.now() + 360000;
    while (Date.now() < deadline) {
      const hud = await page.evaluate(() => ({
        done: !!document.querySelector('[data-act="retry"]'),
        boss: !document.querySelector("#bossMeter").hidden,
        life: parseFloat(document.querySelector("#health i").style.width),
        flasks: Number(document.querySelector("#skill5 b").textContent),
      }));
      if (hud.done) break;
      if (hud.life > 0 && hud.life <= 50 && hud.flasks > 0) await page.keyboard.press("f");
      if (!bossSeen && hud.boss) {
        const hp = await page
          .locator("#bossMeter")
          .evaluate((el) => [+el.getAttribute("aria-valuenow"), +el.getAttribute("aria-valuemax")]);
        assert.ok(hp[0] > 0 && hp[0] <= hp[1]);
        assert.equal(await page.textContent("#place b"), "棘冠守门人");
        bossSeen = true;
        await shot("boss");
      }
      for (const key of ["e", "q", "r"]) await page.keyboard.press(key);
      await page.waitForTimeout(390);
    }
    await page.keyboard.up("j");
    assert.ok(bossSeen, "the boss has a persistent health bar");
    assert.ok(await page.isVisible('[data-act="retry"]'), "battle reached its result screen");
    await shot("result");
    const result = await save();
    assert.ok(result.laps > beforeFight.laps, "side expedition progressed in 3D");
    assert.ok(result.kills > 0, "killed enemies");
    assert.equal(result.wins[0], 1);
    assert.ok(result.stock[3] > 0 && result.bag.length > 0);
    await action("home");
    await page.waitForSelector("#bossMeter", { state: "hidden" });
    await click("#avatar");
    await page.waitForSelector(".comparison");
    await action("spin:1");
    assert.deepEqual((await save()).equip, result.equip, "trying on an item does not change equipped gear");
    await action("wear:0");
    await page.waitForSelector('[data-act="tab:0"].active');
    await close();
    assert.deepEqual((await save()).equip[result.bag[0].slot], result.bag[0]);
    await page.setViewportSize({ width: 960, height: 600 });
    await shot("compact");
    await page.keyboard.press("b");
    await shot("compact-city");
    await page.keyboard.press("v");
    await shot("compact-panoramic");
    await page.mouse.click(462, 301);
    assert.equal(await page.textContent("#magnification"), "200%");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.textContent("#magnification"), "100%");
    assert.equal(await page.textContent("#lookout"), "环岛远眺");
    await shot("compact-island");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.textContent("#lookout"), "东部船坞");
    await action("cancelBuild");
    await click("#avatar");
    assert.ok(await fits(), "compact equipment layout fits");
    await shot("compact-gear");
    await action("examine");
    await action("detail:1");
    assert.ok(await fits(), "inspect at the minimum desktop size");
    await shot("compact-inspection");
    await action("examine");
    await close();
    await click("#expedition");
    assert.ok(await fits(), "compact party layout fits");
    await shot("compact-party");
    await close();
    await click("#enter");
    await checkArt("canvas[data-boss]", 3);
    await shot("compact-gates");
    await close();
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      result.kills,
      "kills",
      result.bag.length,
      "gear",
      result.laps - beforeFight.laps,
      "concurrent laps",
    );
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
