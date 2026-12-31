"use strict";
// Exercise the file delivered to a second PC. No game server, remote
// fonts or network access. With no argument, create an isolated copy.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium, _electron } = require("playwright");
const handbook = require("../../scripts/handbook");
async function test() {
  const root = path.resolve(__dirname, "../..");
  const photos = path.join(root, "artifacts/frost/portable-guide");
  fs.mkdirSync(photos, { recursive: true });
  const useLocal = process.argv.includes("--electron");
  const local = process.argv.slice(2).find((s) => s !== "--electron");
  const profile = useLocal ? fs.mkdtempSync(path.join(os.tmpdir(), "pc-help-user-")) : null;
  const dir = local ? path.resolve(local) : fs.mkdtempSync(path.join(os.tmpdir(), "霜港 指南-"));
  let browser;
  try {
    if (!local) handbook.build(root, dir);
    // Some managed browsers prevent file navigation. Serve only the
    // local files in memory there. The Electron case exercises file URLs.
    const guideUrl = useLocal
      ? pathToFileURL(path.join(dir, handbook.book)).href
      : "http://guide.invalid/" + handbook.book;
    let page;
    if (useLocal) {
      browser = await _electron.launch({
        executablePath: require("electron"),
        args: [
          ...(process.env.CI && process.platform === "linux" ? ["--no-sandbox"] : []),
          "--host-rules=MAP * ~NOTFOUND",
          "--disable-background-networking",
          "--disable-gpu",
          path.join(__dirname, "offline-host.js"),
        ],
        env: { ...process.env, FROST_OFFLINE_DIR: profile },
      });
      await browser.evaluate(({ session }) =>
        session.defaultSession.enableNetworkEmulation({ offline: true }),
      );
      page = await browser.firstWindow({ timeout: 60000 });
    } else {
      browser = await chromium.launch({
        executablePath:
          process.env.SIMLIFE_CHROME_PATH ||
          ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
        args: ["--disable-gpu", "--disable-software-rasterizer"],
      });
      page = await browser.newPage({ offline: true, locale: "zh-CN" });
      await page.route("**/*", (route) => {
        const req = new URL(route.request().url());
        const file = req.pathname.slice(1);
        if (
          req.origin !== "http://guide.invalid" ||
          (file !== handbook.book && !/^screenshots\/[\w-]+\.(webp|png|jpg)$/.test(file))
        )
          return route.abort();
        return route.fulfill({ path: path.join(dir, file) });
      });
    }
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    page.on("request", (req) => {
      if (!req.url().startsWith(useLocal ? "file:" : "http://guide.invalid/")) errors.push(req.url());
    });
    await page.goto(guideUrl);
    const shot = (name) => page.screenshot({ path: path.join(photos, name + ".png") });
    const input = page.locator("#search");
    const total = await page.locator("#toc a").count();
    assert(total >= 65);
    const n = await page.evaluate(async () => {
      for (const image of document.images) {
        if (!image.hasAttribute("src")) continue;
        image.loading = "eager";
        await image.decode();
        if (image.naturalWidth < 360) throw Error(image.src);
      }
      return document.querySelectorAll(".plate img").length;
    });
    assert(n >= 38);
    for (const [width, height] of [
      [2560, 1440],
      [960, 600],
      [1366, 768],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        return [
          document.documentElement.scrollWidth <= innerWidth,
          rect("main").left >= rect("aside").right,
          rect("aside").height === innerHeight,
          rect("#toc").height > innerHeight * 0.5,
          [...document.querySelectorAll("section,main p,.grid")].every(
            (item) => item.getBoundingClientRect().right <= innerWidth + 1,
          ),
        ];
      });
      assert(layout.every(Boolean), width + " " + layout);
      if (width <= 1366) await shot("opening-" + width);
    }
    await page.locator(".quick a").filter({hasText:"集针稿"}).click();
    await page.locator("section:target .chapter-link").filter({hasText:"把针稿绣上装备"}).click();
    const heraldry=page.locator("section:target");
    assert((await heraldry.innerText()).includes("亲手绣一枚纹章"));
    assert(!(await heraldry.innerText()).includes("](screenshots/"));
    await heraldry.locator('a.picture[href="screenshots/mosaic-needle.webp"]').click();
    await page.locator("dialog img").evaluate(i=>i.decode());
    await page.keyboard.press("Escape");
    for (const [action,file] of [["试兵器","sparring-hit"],["配全身","sparring-auto"],["排六站","reach-itinerary"],["接街道","streets-link"],["托管一场","orders-start"],["选战术","orders-care"],["连战刷装","orders-chain"],["看建议","works-real"],["去备料","works-route"],["翻手记","leaf-field"],["进屋看","lodge-door"],["收赠图","folio-fisher"],["访住户","hearth-status"],["修挂钟","dial-setting"],["挂幅画","album-night"],["画彩釉","kiln-close"],["走北门","reach-map"],["修驿道","reach-plan"],["追纸鸢","reach-wharf"],["去钓鱼","reach-sturgeon"],["逛渔市","market-counter"],["看走位","witness-wolf"],["读来信","windpost"],["去会猎","hunt-draft"],["放信隼","courier-sky"],["战巨鳐","cape-ray"]]) {
      await page.locator(".quick a").filter({hasText:action}).click();
      const section=page.locator("section:target");
      await section.locator('a.picture[href="screenshots/'+file+'.webp"]').click();
      const img=page.locator("dialog img");
      await img.evaluate(i=>i.decode());
      assert((await img.evaluate(i=>i.naturalWidth))>=960);
      await page.keyboard.press("Escape");
    }
    for(const [action,file,label] of [["造街区","quay-architect","南堤营造所"],["升建筑","quay-deeds","建筑升级与定业"]]){
      await page.locator(".quick a").filter({hasText:action}).click();
      const section=page.locator("section:target");
      assert((await section.innerText()).includes(label));
      await section.locator('a.picture[href="screenshots/'+file+'.webp"]').click();
      const img=page.locator("dialog img");
      await img.evaluate(i=>i.decode());
      assert.equal(await img.evaluate(i=>i.naturalWidth),1536);
      await page.keyboard.press("Escape");
      await page.goBack();
    }
    await page.locator(".quick a").filter({hasText:"查粮历"}).click();
    const food = page.locator("section:target");
    assert.match(await food.innerText(),/今晚谁能吃饱/);
    await food.locator('a.picture[href="screenshots/supper-roll.webp"]').click();
    const rollImage=page.locator("dialog img");
    await rollImage.evaluate(img=>img.decode());
    assert.equal(await rollImage.evaluate(img=>img.naturalWidth),1536);
    await page.keyboard.press("Escape");
    await page.goBack();
    await page.locator(".quick a").last().click();
    assert((await page.locator("section:target h2").innerText()).includes("保存进度"));
    await page.goBack();
    await page.keyboard.press("/");
    assert(await input.evaluate((el) => el === document.activeElement));
    await input.fill("换电脑");
    const first = page.locator("#toc a:visible").first();
    assert((await first.textContent()).includes("保存进度"));
    await page.keyboard.press("Enter");
    assert((await page.locator("section:target h2").innerText()).includes("保存进度"));
    await page.locator('section:target .picture[href$="/export-knight.webp"]').click();
    const shieldPhoto = async (name) => {
      const img = page.locator("dialog #full");
      await img.waitFor();
      await img.evaluate((el) => el.decode());
      assert.equal(new URL(await img.evaluate((el) => el.src)).pathname.split("/").at(-1), name + ".webp");
      assert.deepEqual(await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]), [1600, 900]);
    };
    await shieldPhoto("export-knight");
    await page.keyboard.press("ArrowRight");
    await shieldPhoto("restore-knight");
    await shot("shield");
    await page.keyboard.press("ArrowLeft");
    await shieldPhoto("export-knight");
    await page.keyboard.press("ArrowLeft");
    await shieldPhoto("restore-inspect");
    await page.keyboard.press("Escape");
    assert(!(await page.isVisible("dialog")));
    await page.keyboard.press("/");
    await input.fill("长弓 靶");
    assert((await page.locator("#toc a:visible").count()) > 0);
    await page.keyboard.press("ArrowDown");
    assert(await first.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("Enter");
    await shot("search");
    await page.keyboard.press("/");
    await input.fill("无此章节000");
    assert(await page.isVisible("#empty"));
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#toc a:visible").count(), total);
    await input.fill("执铃人");
    const bell = page.locator("#toc a:visible").filter({ hasText: "夜渡与东港的三只铜铃" });
    await bell.click();
    await page.locator("section:target .plate").first().click();
    const photo = page.locator("#full");
    const ready = () => photo.evaluate((img) => img.decode());
    await ready();
    assert(await page.isVisible("dialog"));
    const url = await photo.getAttribute("src");
    await page.keyboard.press("ArrowRight");
    await ready();
    assert.notEqual(await photo.getAttribute("src"), url);
    await page.click("#size");
    assert.equal(await page.getAttribute("#size", "aria-pressed"), "true");
    await page.keyboard.press("ArrowLeft");
    await ready();
    assert.equal(await photo.getAttribute("src"), url);
    assert.equal(await page.getAttribute("#size", "aria-pressed"), "false");
    await shot("bell");
    await page.keyboard.press("Escape");
    assert(!(await page.isVisible("dialog")));
    await shot("folio");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#toc a:visible").count(), total);
    assert.equal(await input.inputValue(), "");
    assert.deepEqual(errors, []);
    console.log(
      "PASS offline guide",
      total,
      "chapters,",
      n,
      "figures, keyboard search, transfer, plates and history",
    );
  } finally {
    await browser?.close();
    if (profile) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    if (!local) fs.rmSync(dir, { recursive: true, force: true });
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
