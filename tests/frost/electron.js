"use strict";
const { _electron } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

async function test() {
  const root = path.resolve(__dirname, "../..");
  const out = path.join(root, "artifacts/frost");
  fs.mkdirSync(out, { recursive: true });
  const profile = fs.mkdtempSync(path.join(out, "electron-profile-"));
  const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : require("electron");
  const args = ["--host-rules=MAP * ~NOTFOUND", "--disable-background-networking"];
  if (process.platform === "linux" && process.env.CI) args.push("--no-sandbox", "--enable-unsafe-swiftshader");
  if (!process.argv[2]) args.push(root);
  let app;
  try {
    app = await _electron.launch({
      executablePath,
      args,
      env: { ...process.env, SIMLIFE_TEST_USER_DATA: profile },
    });
    const page = await app.firstWindow({ timeout: 60000 });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.waitForSelector("#loading", { state: "hidden", timeout: 60000 });
    assert.match(await page.title(), /霜港/);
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
    await page.waitForSelector("#return");
    await page.keyboard.press("r");
    await playing(2);
    await page.waitForFunction(() => document.querySelector("#mana span").textContent !== "100 / 100");
    await page.screenshot({ path: path.join(out, "electron.png") });
    await page.reload();
    await page.waitForSelector("#mini");
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
    assert.equal(state.party, 2);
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
