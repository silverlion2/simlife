"use strict";
const { _electron } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

// Exercise the real profile lock with a second OS process. Only the
// disposable renderer started by this test is ever interrupted.
async function recovery(app, executablePath, args, env) {
  const execFile = require("node:util").promisify(require("node:child_process").execFile);
  const before = await app.evaluate(({ app, BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.hide();
    return { locked: app.hasSingleInstanceLock(), id: win.id };
  });
  assert.equal(before.locked, true);
  await execFile(executablePath, args, {
    env,
    timeout: 45000,
    windowsHide: true,
  });
  const front = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((win) => [win.id, win.isVisible()]),
  );
  assert.deepEqual(front, [[before.id, true]]);
  console.log("Second launch returned to the original game window.");
  const saved = await app.evaluate(async ({ BrowserWindow }) => {
    const wc = BrowserWindow.getAllWindows()[0].webContents;
    const loaded = new Promise((resolve, reject) => {
      const alarm = setTimeout(() => reject(Error("Renderer did not reload")), 80000);
      wc.once("did-finish-load", () => {
        clearTimeout(alarm);
        resolve(true);
      });
    });
    wc.forcefullyCrashRenderer();
    await loaded;
    return wc.executeJavaScript(`
      new Promise((resolve, reject) => {
        const deadline = performance.now() + 120000;
        const ready = () => {
          if (!document.querySelector("#loading")?.hidden) {
            if (performance.now() > deadline) return reject(Error("Port did not recover"));
            return setTimeout(ready, 150);
          }
          resolve({
            notice: document.querySelector("#notice").textContent,
            party: JSON.parse(localStorage.getItem("simlife.frost.v1")).party,
            combat: !document.querySelector("#return").hidden
          });
        };
        ready();
      })
    `);
  });
  assert.match(saved.notice, /画面已恢复/);
  assert.equal(saved.party, 2);
  assert.equal(saved.combat, false);
  console.log("Renderer recovered to the harbour with the saved expedition.");
}

// Measure Electron's own work area, including decorations in the outer
// bounds. Fractional OS scaling can round an edge out by one logical pixel.
async function checkDesktop(app, page, capture) {
  const { area, bounds, size, factor } = await app.evaluate(({ BrowserWindow, screen }) => {
    const win = BrowserWindow.getAllWindows()[0];
    const bounds = win.getBounds();
    return {
      bounds,
      area: screen.getDisplayMatching(bounds).workArea,
      size: win.getContentSize(),
      factor: win.webContents.getZoomFactor(),
    };
  });
  const fits =
    bounds.x >= area.x - 1 &&
    bounds.y >= area.y - 1 &&
    bounds.x + bounds.width <= area.x + area.width + 1 &&
    bounds.y + bounds.height <= area.y + area.height + 1;
  assert(fits, "Game beyond desktop " + JSON.stringify({ bounds, area }));
  const [width, height] = await page.evaluate(() => [innerWidth, innerHeight]);
  assert(width >= 959 && height >= 539, "Clipped controls " + [width, height]);
  assert(Math.abs(width * factor - size[0]) < 2 && Math.abs(height * factor - size[1]) < 2);
  if (capture) {
    const png = await app.evaluate(async ({ BrowserWindow }) => {
      // Browser screenshots can include padding outside the real pixels
      // of a zoomed window. Read the composited surface from Electron.
      const image = await BrowserWindow.getAllWindows()[0].capturePage();
      return image.toPNG().toString("base64");
    });
    fs.writeFileSync(capture, Buffer.from(png, "base64"));
  }
}

async function test() {
  const root = path.resolve(__dirname, "../..");
  const out = path.join(root, "artifacts/frost");
  fs.mkdirSync(out, { recursive: true });
  const profile = fs.mkdtempSync(path.join(out, "electron-profile-"));
  const checkRecovery = process.argv.includes("--recovery");
  const dense = process.argv.includes("--hidpi");
  const packaged = process.argv.slice(2).find((a) => a !== "--recovery" && a !== "--hidpi");
  const executablePath = packaged ? path.resolve(packaged) : require("electron");
  const args = ["--host-rules=MAP * ~NOTFOUND", "--disable-background-networking"];
  if (process.platform === "linux" && process.env.CI)
    args.push("--no-sandbox", "--enable-unsafe-swiftshader");
  if (dense) args.push("--force-device-scale-factor=1.5");
  if (!packaged) args.push(root);
  const env = { ...process.env, SIMLIFE_TEST_USER_DATA: profile };
  let app;
  try {
    app = await _electron.launch({
      executablePath,
      args,
      env,
    });
    const page = await app.firstWindow({ timeout: 60000 });
    // CI runs Mesa/SwiftShader. The first transition may wait for the
    // whole landscape pass to complete before a click is acknowledged.
    const software = process.platform === "linux" && process.env.CI;
    if (software) page.setDefaultTimeout(120000);
    const loaded = async () => {
      await page.waitForSelector("#loading", { state: "hidden", timeout: software ? 300000 : 120000 });
      await require("./arrive")(page);
    };
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await loaded();
    assert.match(await page.title(), /霜港/);
    await checkDesktop(app, page, dense ? path.join(out, "electron-desk.png") : null);
    if (dense) {
      for (const fullscreen of [true, false]) {
        await page.keyboard.press("F11");
        await page.waitForFunction((target) => !!document.fullscreenElement === target, fullscreen);
        await page.click("#expedition");
        await page.waitForSelector("#partyStage");
        await page.keyboard.press("F2");
        await page.waitForSelector('#partyStage[data-lens="follow"]');
        await page.click(".party-lens");
        await page.waitForSelector('#partyStage[data-lens="wide"]');
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.waitForSelector("#window", { state: "hidden" });
      }
      await checkDesktop(app, page);
    }
    await page.click("#expedition");
    await page.click('[data-act="recruit"]');
    const playing = (i) =>
      page.waitForFunction(
        (i) =>
          [...document.querySelectorAll("audio")].some(
            (a) => a.dataset.score === String(i) && !a.paused && a.currentTime > 0.01 && !a.error,
          ),
        i,
      );
    await playing(1);
    await page.click('[data-act="toggleMini"]');
    await page.waitForSelector("#mini");
    await page.click("#enter");
    await page.click('[data-act="enter:0"]');
    // The HUD appears before the gate opens. A spell key is deliberately
    // ignored while the arriving wave is still being assembled.
    await page.waitForSelector("#hud:not([inert]) #return", { timeout: 300000 });
    await page.keyboard.press("r");
    await playing(2);
    await page.waitForFunction(() => document.querySelector("#mana span").textContent !== "100 / 100");
    await page.waitForSelector("#mini");
    await page.screenshot({ path: path.join(out, "electron.png") });
    await page.reload({ timeout: 90000 });
    await loaded();
    await page.waitForSelector("#mini");
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
    assert.equal(state.party, 2);
    if (checkRecovery) await recovery(app, executablePath, args, env);
    assert.deepEqual(errors, []);
    console.log("Frost Harbor offline Electron passed, expedition and combat verified.");
  } finally {
    await app?.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
