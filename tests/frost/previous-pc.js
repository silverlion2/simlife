"use strict";
// Optional release check with a real copy of the previous desktop ZIP.
// Each stage opens a blank, offline profile. The game is the only writer
// of progress. Only the file selected at the dock crosses between stages.
const { chromium, _electron } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path");
const assert = require("node:assert/strict");
const origin = "http://migration.invalid";
const A = require("../../js/frost/arsenal");

const [step, source, oldTown] = process.argv.slice(2);
const city = step === "town";
const fromOld = step === "export",
  player = step === "native";
const out = path.resolve(__dirname, "../../artifacts/frost/previous-pc");
const save = city && oldTown ? path.resolve(oldTown) : path.join(out, "campaign.json");
const evidence = path.join(out, "equipment.json");
const locationOf = (name) => path.join(out, step + "-" + name + ".png");
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
const button = (p, cmd) =>
  p
    .locator('[data-act="' + cmd + '"]:visible')
    .first()
    .click();
const inspect = async (p) => {
  await p.keyboard.press("i");
  for (const cmd of ["tab:0", "outfit:0", "examine"]) await button(p, cmd);
  const model = p.locator("#window.inspecting #mannequin");
  await model.waitFor();
  await p.mouse.move(1, 1);
  await p.screenshot({ path: locationOf("knight") });
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#window", { state: "hidden" });
};

async function older(p) {
  // Final releases have a weapon dock before first arrival. Older
  // archives start in the harbour and can skip this screen.
  await require("./arrive")(p);
  await p.click("#expedition");
  await button(p, "recruit");
  await button(p, "toggleMini");
  await p.waitForSelector("#mini");
  if (await p.locator("#window").isVisible()) await p.keyboard.press("Escape");
  await p.keyboard.press("i");
  for (const cmd of ["tab:0", "outfit:9", "form:1", "finish:3", "polish:2", "applyFit"]) await button(p, cmd);
  await p.keyboard.press("Escape");
  const original = await state(p);
  assert.equal(original.level, 1);
  assert.equal(original.party, 2);
  assert(original.mini);
  assert(original.equip.every((o) => !o.plus && !o.tier));
  const { skin, dye, polish } = A.profile(original.equip[9]);
  assert.deepEqual({ skin, dye, polish }, { skin: 1, dye: 3, polish: 2 });
  console.log("Previous copy, starting gear, hand-finished shield, party of two");
  await inspect(p);
  await p.keyboard.press("Escape");
  await button(p, "backups");
  const pending = p.waitForEvent("download");
  await button(p, "exportSave");
  const file = await pending;
  await file.saveAs(save);
  assert.equal(JSON.parse(fs.readFileSync(save, "utf8")).slot, "campaign");
  const { buildings, equip, party, mini, level } = original;
  fs.writeFileSync(evidence, JSON.stringify({ buildings, equip, party, mini, level }));
  console.log("PASS exported normal campaign from previous archive", file.suggestedFilename());
}

// Historical test data comes from the earlier campaign's own metropolis
// run. Nothing from that build is executed by this browser or by the game.
// A preview gets ten hours of elapsed time but can credit at most eight.
function importedTown(filename) {
  const F = require("../../js/frost/model");
  const vault = require("../../js/frost/vault")(F, "transfer", false);
  const text = fs.readFileSync(filename, "utf8");
  const original = JSON.parse(text).progress;
  const start = original.time;
  assert(original.saga.ending && original.civic.open && original.fights.length === 6);
  assert.equal(original.buildings.length, 19);
  const upgraded = vault.read(text, start);
  // New systems add default keys, including inside saga and neighbors.
  // Compare every old value, including the order of equipment and reports.
  function compare(a, b) {
    if (a === null || typeof a !== "object" || Array.isArray(a)) return assert.deepEqual(a, b);
    for (const key of Object.keys(a)) compare(a[key], b[key]);
  }
  compare(original, upgraded);
  const clock = start + 10 * 3600000;
  const expected = new F.World(upgraded);
  const counts = expected.advance(start + 8 * 3600000, true);
  assert(counts > 0 && expected.s.laps === original.laps + counts);
  // The clock and receipt use the actual return time. Income is settled
  // exactly once, for eight hours, even though the file is picked twice.
  console.log("Verified historic data, expected idle sorties", counts);
  assert.equal(expected.s.offline.end, start + 8 * 3600000);
  assert.equal(expected.s.offline.seconds, 28800);
  return { clock, expected: { ...expected.s, time: clock, offline: { ...expected.s.offline, end: clock } } };
}

async function restore(p, settlement) {
  const expected = settlement?.expected || JSON.parse(fs.readFileSync(evidence, "utf8"));
  await p.waitForSelector("#entryDepart");
  assert.equal(await state(p), null);
  const pick = async () => {
    const picker = p.waitForEvent("filechooser");
    await p.click('[data-inlet="restore"]');
    await (await picker).setFiles(save);
    await p.locator("#entryDepart span", { hasText: "确认恢复" }).waitFor();
    assert.equal(await state(p), null, "preview created an active slot");
    console.log("Previewed character at the pier, slot still empty");
  };
  await pick();
  await p.keyboard.press("Escape");
  await p.locator("#entryDepart span", { hasText: "踏入霜港" }).waitFor();
  assert.equal(await state(p), null, "cancel wrote progress");
  await pick();
  await p.mouse.move(1, 1);
  await p.screenshot({ path: locationOf("inspect") });
  await p.click("#entryDepart");
  await p.waitForSelector("#entryHaven", { state: "hidden" });
  async function verify(label) {
    await p.waitForSelector("#transition", { state: "hidden" });
    await p.waitForSelector("#mini", { state: expected.mini ? "visible" : "hidden" });
    const now = await state(p);
    assert.equal(now.party, expected.party);
    assert.equal(now.mini, expected.mini);
    assert.equal(now.level, expected.level);
    assert.deepEqual(now.equip, expected.equip);
    assert.deepEqual(now.buildings, expected.buildings);
    if (settlement) {
      for (const key of Object.keys(expected))
        assert.deepEqual(now[key], expected[key], "Transferred " + key + " changed on " + label);
      console.log(
        "Checked ending, historical reports, level, supplies, city, idle earnings and time",
        now.laps,
        now.kills,
        now.civic.day,
      );
    }
    console.log(
      label,
      "level",
      now.level,
      "items",
      now.equip.length,
      "buildings",
      now.buildings.length,
      "party",
      now.party,
    );
  }
  await verify("Restored");
  await inspect(p);
  await p.reload();
  await p.waitForSelector("#loading", { state: "hidden" });
  await verify("Reopened");
  await p.screenshot({ path: locationOf("harbor") });
  // A later transfer may also contain physical medals and crew receipts.
  // Confirm the game offers the same badge and previous shift after reload.
  if (settlement && expected.civic.raid) {
    const record = expected.fights.find((r) => r.raid?.length === 18);
    const press = (key) => p.keyboard.press(key);
    const wait = (name) => p.waitForSelector('#window[data-page="' + name + '"]');
    await press("F6");
    await p.waitForSelector("#southHud");
    await press("b");
    await wait("raid");
    const badge = expected.civic.raid.insignia;
    if (badge) assert.equal(await p.getAttribute('[data-act="raidBadge:' + badge + '"]', "aria-pressed"), "true");
    const stores = expected.civic.south.tiles.filter((t) => t.k === 20).map((t) => t.at);
    if (record && stores.length === 1 && stores.includes(record.raid[0])) {
      await button(p, "raidTier:" + record.zone);
      await button(p, "raidRoll");
      await p.waitForSelector(".ra-last");
      const last = await p.innerText(".ra-last");
      assert(last.includes("伤害 " + record.raid[15]));
      assert(last.includes("卸力 " + record.raid[17]));
      await p.screenshot({ path: locationOf("garrison") });
    }
    console.log("Checked restored badge", badge, "and warehouse receipts");
  }
  console.log("PASS previous campaign, canceled preview, confirmed transfer, saved fittings and reopen");
}

async function run() {
  assert(
    source && (fromOld || step === "restore" || player || (city && oldTown)),
    "previous-pc.js export <previous folder> | restore <new folder> | native <packaged executable> | town <new folder> <historic metropolis file>",
  );
  const entry = path.resolve(source, player ? "" : "FrostHarbor.html");
  assert(fs.statSync(entry).isFile());
  if (!player) {
    const pack = path.resolve(source, "game");
    assert(
      fs.existsSync(pack) && fs.readdirSync(pack).some((name) => /^pack-\d+\.(css|js)$/.test(name)),
      "Provide an extracted PC folder with the game packs, not the single-file build",
    );
  }
  fs.mkdirSync(out, { recursive: true });
  const settlement = city ? importedTown(save) : null;
  const issues = [];
  const observe = (p) => {
    p.setDefaultTimeout(300000);
    p.on("pageerror", (e) => issues.push(String(e)));
    p.on("console", (msg) => {
      if (msg.type() === "error") issues.push(msg.text().slice(0, 275));
    });
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && (player || new URL(r.url()).origin !== origin))
        issues.push("unexpected network " + r.url().slice(0, 80));
    });
  };
  let app, page, profile;
  try {
    if (player) {
      const args = ["--host-rules=MAP * ~NOTFOUND", "--disable-background-networking"];
      if (process.platform === "linux" && process.env.CI)
        args.push("--no-sandbox", "--enable-unsafe-swiftshader");
      profile = fs.mkdtempSync(path.join(out, "isolated-"));
      app = await _electron.launch({
        executablePath: entry,
        args,
        env: { ...process.env, SIMLIFE_TEST_USER_DATA: profile },
      });
      await app.evaluate(({ session }) => session.defaultSession.enableNetworkEmulation({ offline: true }));
      page = await app.firstWindow({ timeout: 120000 });
      observe(page);
    } else {
      app = await chromium.launch({
        executablePath:
          process.env.SIMLIFE_CHROME_PATH ||
          ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
        args: ["--enable-unsafe-swiftshader"],
      });
      const context = await app.newContext({
        viewport: { width: 1600, height: 900 },
        offline: true,
        acceptDownloads: true,
      });
      // Hand only the archive entry and its local packs to the isolated
      // origin. No server, domain resolution or access to unrelated files.
      await context.route("**/*", (route) => {
        const { origin: host, pathname } = new URL(route.request().url());
        if (host !== origin || !/^\/(?:FrostHarbor\.html|game\/pack-\d+\.(?:js|css))$/.test(pathname)) {
          issues.push("unexpected asset " + pathname.slice(0, 80));
          return route.abort();
        }
        return route.fulfill({ path: path.join(path.dirname(entry), pathname.slice(1)) });
      });
      page = await context.newPage();
      observe(page);
      if (settlement) await page.clock.setFixedTime(settlement.clock);
      await page.goto(origin + "/FrostHarbor.html");
    }
    await page.waitForSelector("#loading", { state: "hidden" });
    assert(!(await page.locator("#showcaseProfile").count()));
    console.log("Loaded", step, await page.title());
    if (fromOld) await older(page);
    else await restore(page, settlement);
    assert.deepEqual(issues, []);
  } catch (err) {
    console.error(issues.slice(0, 3));
    await page?.screenshot({ path: locationOf("failure"), timeout: 20000 }).catch(() => {});
    throw err;
  } finally {
    await app?.close();
    if (profile) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
