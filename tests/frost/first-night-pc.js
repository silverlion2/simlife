"use strict";
// External review of a shipped directory with a new desktop profile.
// Observe the save and visible controls only. No preloaded game, clock
// manipulation, calls to game logic, or changes to local storage.
const { chromium, _electron } = require("playwright"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { pathToFileURL, fileURLToPath } = require("node:url");
if (!process.argv[2])
  throw Error("Usage: node tests/frost/first-night-pc.js <extracted PC folder> [--electron]");
const dir = path.resolve(process.argv[2]),
  out = path.resolve(__dirname, "../../artifacts/frost/first-night");
const entry = path.join(dir, "FrostHarbor.html");
const game = path.join(dir, "game");
const files = fs
  .readdirSync(game)
  .filter((name) => /^pack-\d+\.(?:js|css)$/.test(name))
  .sort();
assert(
  files.length && fs.existsSync(entry),
  "Expected FrostHarbor.html and game/ from the same distribution"
);
fs.mkdirSync(out, { recursive: true });
(async () => {
  // On managed Chrome installations file:// navigation may be disabled.
  // The existing offline Electron test host uses the same app sandbox and
  // a temporary profile, and needs no browser policy changes.
  const local = process.argv.includes("--electron");
  const temp = local ? fs.mkdtempSync(path.join(require("node:os").tmpdir(), "frost-night-")) : null;
  let b;
  try {
    b = local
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
          args: [
            "--enable-unsafe-swiftshader",
            "--disable-background-networking",
            "--host-rules=MAP * ~NOTFOUND",
          ],
        });
    const errs = [],
      packs = new Set();
    if (local)
      await b.evaluate(({ session }) => session.defaultSession.enableNetworkEmulation({ offline: true }));
    const user = local
      ? b.context()
      : await b.newContext({ offline: true, viewport: { width: 1024, height: 600 } });
    user.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol === "data:" || u.protocol === "blob:") return;
      if (u.protocol === "file:") {
        const file = fileURLToPath(u);
        if (file === entry) return;
        if (path.dirname(file) === game && files.includes(path.basename(file))) {
          packs.add(path.basename(file));
          return;
        }
      }
      errs.push("Unexpected request " + r.url().slice(0, 120));
    });
    const p = local ? await b.firstWindow({ timeout: 60000 }) : await user.newPage();
    if (local)
      await b.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1024, 600));
    p.setDefaultTimeout(150000);
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errs.push(m.text().slice(0, 120));
    });
    const pic = async (name) => {
      await p.screenshot({ path: path.join(out, name + ".png") });
      console.log("Photo", name);
      assert.deepEqual(errs, []);
    };
    const visible = (q) => p.waitForSelector(q),
      hidden = (q) => p.waitForSelector(q, { state: "hidden" }),
      tap = (key) => p.keyboard.press(key),
      act = (a) =>
        p
          .locator('[data-act="' + a + '"]:visible')
          .first()
          .click(),
      sq = (a) =>
        p
          .locator('.sq-modal [data-sq="' + a + '"]:visible')
          .first()
          .click(),
      read = () => p.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1"))),
      wait = (name) => visible('#window[data-page="' + name + '"]');
    try {
      await p.goto(pathToFileURL(entry).href, { timeout: 300000 });
      await hidden("#loading");
      await visible("#entryDepart");
      assert.equal(await read(), null);
      assert.deepEqual([...packs].sort(), files);
      assert.deepEqual(errs, []);
      await p.locator("#entryDepart").click();
      await hidden("#entryHaven");
      await hidden("#transition");
      await tap("Escape");
      await wait("menu");
      await act("quality:0");
      await act("close");
      await hidden("#veil");
      const first = await read();
      assert.equal(first.level, 1);
      assert.equal(first.party, 1);
      assert(first.equip.every((x) => !x.plus && !x.tier));
      assert(!first.civic.open);
      assert.equal(first.civic.comfort, true);
      console.log("Clean start", first.stock, first.laps);
      await p.locator("#expedition").click();
      await act("recruit");
      await act("toggleMini");
      await visible("#mini");
      if (await p.locator("#window").isVisible()) await tap("Escape");
      await tap("F6");
      await visible("#southHud");
      await tap("y");
      await sq("grainPlan");
      await tap("Control+z");
      await tap("Control+y");
      await tap("Enter");
      await sq("build");
      await visible(".gd-store");
      const town = await read();
      assert(town.civic.open);
      assert.equal(town.party, 2);
      const store = town.civic.south.tiles.find((t) => t.k === 20);
      assert(store);
      console.log("First warehouse", store.at, town.stock, "party", town.party, "laps", town.laps);
      await sq("grainWard");
      await sq("submitWard");
      await visible(".gd-market");
      await pic("01-street");
      await sq("grainMarket");
      await tap("Enter");
      await sq("build");
      await visible(".gd-store");
      await pic("02-market");
      const built = await read();
      assert(built.civic.south.tiles.some((t) => t.k === 3));
      assert.equal(built.buildings.find((t) => t.type === 2).site, 3);
      await tap("Escape");
      await tap("F6");
      await hidden("#southHud");
      await tap("o");
      await act("portTab:7");
      await act("portEdictSet:6,1");
      await act("portEdictSet:1,0");
      await act("portEdictYear");
      await act("portEdictRoll");
      await tap("End");
      await tap("ArrowDown");
      await tap("ArrowLeft");
      await pic("03-roll");
      await tap("Home");
      await act("portEdictBack");
      await act("portEdictSign");
      await tap("Escape");
      await hidden("#veil");
      const signed = await read();
      assert.equal(signed.civic.edict.quay, 1);
      assert.equal(signed.civic.edict.ration, 0);
      await tap("F6");
      await visible("#southHud");
      await tap("b");
      await wait("raid");
      await pic("04-ready");
      await act("raidSlot:2");
      await act("raidEnter");
      await hidden("#transition");
      await visible("#raidOrders");
      await hidden("#veil");
      await tap("z");
      await p.waitForFunction(() => document.querySelector("#raidOrders").textContent.includes("收索"));
      await tap("m");
      await wait("raidField");
      await pic("05-deploy");
      await tap("m");
      await hidden("#veil");
      const until = Date.now() + 600000;
      let n = 0,
        side = 0,
        ram = false;
      await p.keyboard.down("j");
      while (Date.now() < until) {
        const info = await p.evaluate(() => ({
          done: !!document.querySelector(".ra-end"),
          flank: !document.querySelector('[data-act="raidIntercept"]').hidden,
          boss: !document.querySelector("#bossMeter").hidden,
          left: parseFloat(document.querySelector("#health i").style.width),
        }));
        if (info.done) break;
        if (!side && info.flank) {
          await tap("Home");
          side++;
        }
        if (info.left < 61) await tap("f");
        if (!ram && info.boss) {
          await pic("06-ram");
          ram = true;
        }
        n++;
        if (!(n % 5)) await tap("q");
        if (!(n % 7)) await tap("r");
        if (!(n % 12)) await tap("e");
        if (!(n % 22)) console.log("Defending", n, info);
        assert.deepEqual(errs, []);
        await p.evaluate(
          () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(1))))
        );
      }
      await p.keyboard.up("j");
      await wait("result");
      await hidden("#raidOrders");
      assert.equal(await p.textContent("#place b"), "黑帆劫粮");
      assert.match(await p.textContent("#place small"), /^北桥试锋 · (成功守仓|仓门无损)$/);
      await pic("07-result");
      const won = await read();
      console.log("Record", won.civic.raid, won.fights[0]?.raid, won.laps, won.civic.day);
      assert.equal(won.civic.raid.wins[0], 1);
      assert.equal(won.fights[0].raid.length, 18);
      assert.equal(won.fights[0].raid[0], store.at);
      assert.equal(won.fights[0].mode, 12);
      assert(won.laps > first.laps);
      await act("raidLog");
      await wait("raid");
      await act("raidBadge:1");
      await pic("08-badge");
      assert.equal((await read()).civic.raid.insignia, 1);
      await p.reload({ timeout: 300000 });
      await hidden("#loading");
      await hidden("#transition");
      const again = await read();
      assert.equal(again.civic.raid.insignia, 1);
      assert.equal(again.civic.edict.quay, 1);
      assert.equal(again.party, 2);
      assert(again.civic.south.tiles.some((t) => t.k === 3));
      assert.deepEqual(again.fights[0], won.fights[0]);
      await tap("F9");
      await wait("battles");
      await pic("09-reopened");
      assert.match(await p.innerText("#content"), /劫粮/);
      console.log(
        "PASS no fixture, new character, watched party, constructed district and market, signed ration book, won three waves, attached badge, restarted, viewed F9 offline",
        packs.size
      );
    } catch (e) {
      console.error("Errors", errs);
      await p.screenshot({ path: path.join(out, "failed.png"), timeout: 20000 }).catch(() => {});
      throw e;
    }
  } finally {
    await b?.close();
    if (temp) fs.rmSync(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
