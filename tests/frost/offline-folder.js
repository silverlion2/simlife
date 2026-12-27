"use strict";
// Simulate a second PC. With a fresh profile and networking off, load
// the extracted GitHub archive via file://, then re-open the same entry.
const { chromium, _electron } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createHash } = require("node:crypto");
const verify = require("../../scripts/portable-folder").verify;
const root = path.resolve(__dirname, "../..");
const dir = path.resolve(process.argv[2] || "");
const entry = path.join(dir, "FrostHarbor.html");
const shots = path.join(root, "artifacts/frost/desktop");
// The save file travels through UI events only. The receiving Chromium
// context has separate storage, cookies and a new offline origin.
async function transfer(first, profile, open, temp, issues) {
  const slot = "simlife.frost.v1";
  const state = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), slot);
  const action = (p, name) => p.click('[data-act="' + name + '"]');
  const menu = async (p) => {
    await p.keyboard.press("Escape");
    await action(p, "backups");
  };
  const expected = await state(first);
  assert.equal(expected.party, 2);
  assert(expected.mini);
  await menu(first);
  const file = path.join(temp, "campaign.json");
  const pending = first.waitForEvent("download");
  await action(first, "exportSave");
  await (await pending).saveAs(file);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).slot, "campaign");
  console.log("Exported a normal campaign through the save manager");
  await first.context().close();
  const next = await open(await profile("second.invalid"), "http://second.invalid/FrostHarbor.html");
  const initial = await state(next);
  assert.equal(initial.party, 1);
  assert(!initial.mini);
  await menu(next);
  const pick = next.waitForEvent("filechooser");
  await action(next, "pickSave");
  await (await pick).setFiles(file);
  await next.waitForSelector('[data-act="applySave"]');
  assert.equal((await state(next)).party, 1, "Opening the preview must leave the local file alone");
  await next.screenshot({ path: path.join(shots, "pc-transfer-preview.png") });
  await action(next, "applySave");
  await next.waitForSelector("#mini");
  const imported = await state(next);
  assert.equal(imported.party, expected.party);
  assert.equal(imported.mini, expected.mini);
  assert.deepEqual(imported.buildings, expected.buildings);
  assert.equal(imported.level, expected.level);
  assert.deepEqual(issues, []);
  console.log("PASS two isolated profiles, campaign export, preview, transfer, buildings and party");
}
async function check() {
  const resolved = path.join(root, "dist", "FrostHarbor.html");
  assert(fs.existsSync(entry), "Specify an extracted offline folder");
  const hash = createHash("sha256");
  for await (const bytes of fs.createReadStream(resolved)) hash.update(bytes);
  console.log("Verified", verify(dir, hash.digest("hex")), "linked resource packs");
  fs.mkdirSync(shots, { recursive: true });
  const useLocal = process.argv.includes("--electron");
  const move = process.argv.includes("--transfer");
  assert(!(move && useLocal), "Transfer uses two separate Chromium profiles. Omit --electron.");
  const temp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "frost-proof-"));
  const url = useLocal ? pathToFileURL(entry).href : "http://offline.invalid/FrostHarbor.html";
  let b;
  try {
    b = useLocal
      ? await _electron.launch({
          executablePath: require("electron"),
          args: [
            ...(process.env.CI && process.platform === "linux"
              ? ["--no-sandbox", "--enable-unsafe-swiftshader"]
              : []),
            "--host-rules=MAP * ~NOTFOUND",
            "--disable-background-networking",
            path.join(__dirname, "offline-host.js"),
          ],
          env: { ...process.env, FROST_OFFLINE_DIR: temp },
        })
      : await chromium.launch({
          executablePath:
            process.env.SIMLIFE_CHROME_PATH ||
            ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
          args: ["--enable-unsafe-swiftshader"],
        });
    const issues = [];
    if (useLocal)
      await b.evaluate(({ session }) => {
        session.defaultSession.enableNetworkEmulation({ offline: true });
      });
    console.log("Offline profile ready", useLocal ? "file://" : "intercepted responses");
    const create = async () => {
      if (b.windows().length) return b.firstWindow({ timeout: 60000 });
      const next = b.waitForEvent("window", { timeout: 60000 });
      await b.evaluate(({ app }) => app.emit("activate"));
      return next;
    };
    const profile = async (host) => {
      const c = await b.newContext({ offline: true, viewport: { width: 1366, height: 768 } });
      await c.route("**/*", (route) => {
        const request = new URL(route.request().url());
        const valid =
          request.host === host && /^\/(FrostHarbor\.html|game\/pack-\d+\.(js|css))$/.test(request.pathname);
        if (!valid) {
          issues.push(request.origin);
          return route.abort();
        }
        return route.fulfill({ path: path.join(dir, request.pathname.slice(1)) });
      });
      return c;
    };
    const original = useLocal ? null : await profile("offline.invalid");
    let initial = true;
    const open = async (c = original, location = url) => {
      const p = useLocal
        ? initial
          ? await b.firstWindow({ timeout: 60000 })
          : await create()
        : await c.newPage();
      initial = false;
      p.setDefaultTimeout(180000);
      p.on("pageerror", (err) => issues.push(err.message));
      p.on("console", (msg) => {
        if (msg.type() === "error") issues.push(msg.text().slice(0, 140));
      });
      p.on("request", (req) => {
        if (
          !/^(file|data|blob):/.test(req.url()) &&
          (useLocal || new URL(req.url()).origin !== new URL(location).origin)
        )
          issues.push("external " + req.url().slice(0, 91));
      });
      await p.goto(location, { timeout: 240000 });
      await p.waitForSelector("#loading", { state: "hidden", timeout: 300000 });
      await require("./arrive")(p);
      await p.waitForSelector("#transition", { state: "hidden" });
      assert.match(await p.title(), /霜港/);
      assert(await p.evaluate(() => !!document.querySelector("#world").getContext("webgl2")));
      assert.deepEqual(issues, []);
      return p;
    };
    const p = await open();
    const click = (cmd) => p.click('[data-act="' + cmd + '"]');
    if (!move)
      await p.screenshot({
        path: path.join(shots, useLocal ? "pc-file-harbor.png" : "pc-offline-harbor.png"),
      });
    console.log("Offline town opened from extracted ZIP");
    await p.click("#expedition");
    await click("recruit");
    await click("toggleMini");
    await p.waitForSelector("#mini");
    console.log("Second party member recruited");
    if (move) return await transfer(p, profile, open, temp, issues);
    await p.click("#enter");
    await click("enter:0");
    await p.waitForSelector("#hud:not([inert]) #return", { timeout: 300000 });
    console.log("Entered 3D zone");
    await p.keyboard.press("r");
    await p.waitForFunction(() => document.querySelector("#mana span").textContent !== "100 / 100");
    await p.waitForSelector("#mini");
    await p.screenshot({ path: path.join(shots, useLocal ? "pc-file-field.png" : "pc-offline-field.png") });
    console.log("Expedition and 3D zone active simultaneously");
    await p.close();
    console.log("Re-opening saved game");
    const again = await open();
    await again.waitForSelector("#mini");
    const saved = await again.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
    assert.equal(saved.party, 2);
    assert(saved.mini);
    assert.deepEqual(issues, []);
    console.log("PASS offline directory, new page, retained party, no network requests");
  } finally {
    await b?.close();
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
