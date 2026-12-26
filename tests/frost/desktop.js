"use strict";
// Exercise real keyboard, mouse, supply and save paths against the generated
// file. Prepare the advanced save using public simulation commands only.
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const { chromium } = require("playwright");
const { metropolis } = require("./metropolis");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal");
const key = "simlife.frost.v1";
const root = path.resolve(__dirname, "../..");
const dir = path.join(root, "artifacts/frost/desktop");
const file = path.join(root, "dist/FrostHarbor.html");
async function play() {
  const arms = process.argv.includes("--arms");
  const duel = process.argv.includes("--duel");
  const shield = process.argv.includes("--shield");
  const relay = process.argv.includes("--relay");
  const hold = process.argv.includes("--brace");
  const misfire = process.argv.includes("--misfire");
  const crates = process.argv.includes("--freight");
  const armor = process.argv.includes("--armor");
  const pressure = process.argv.includes("--pressure");
  const casting =
    pressure ||
    armor ||
    crates ||
    arms ||
    misfire ||
    shield ||
    hold ||
    relay ||
    process.argv.includes("--ram") ||
    process.argv.includes("--ordnance") ||
    process.argv.includes("--breakwater") ||
    process.argv.includes("--pincers") ||
    process.argv.includes("--fang") ||
    process.argv.includes("--mortar") ||
    process.argv.includes("--pinions") ||
    process.argv.includes("--shooting") ||
    process.argv.includes("--fletching") ||
    process.argv.includes("--edging") ||
    process.argv.includes("--plume") ||
    process.argv.includes("--quake") ||
    process.argv.includes("--pounce") ||
    process.argv.includes("--lining") ||
    duel ||
    process.argv.includes("--casting");
  const g = casting
      ? new F.World(F.initial(Date.now()))
      : process.argv.includes("--delve")
        ? require("./underport").departed()
        : metropolis(),
    s = g.s;
  if (!casting && !process.argv.includes("--delve")) while (s.party < 6) assert(g.recruit());
  const vigil = process.argv.includes("--vigil");
  if (vigil) require("./vigil").prepare(g);
  const journal = process.argv.includes("--journal");
  if (journal) require("./battles").prepare(g);
  if (process.argv.includes("--windlass")) require("./shotbench").prepare(g);
  if (process.argv.includes("--souls")) require("./souls").prepare(g);
  const relics = process.argv.includes("--relics");
  if (relics) require("./relics").prepare(g);
  if (arms) require("./handset").prepare(g);
  if (process.argv.includes("--fletching")) require("./fletching").history(g);
  if (pressure) assert(A.refit(g, 0, 5, 1));
  if (process.argv.includes("--shooting")) assert(A.refit(g, 0, 3, 2));
  if (process.argv.includes("--pincers")) require("./pinions").prepare(g, 3);
  if (process.argv.includes("--fang")) require("./pinions").prepare(g, 0);
  if (process.argv.includes("--mortar")) require("./pinions").prepare(g, 1);
  if (process.argv.includes("--pinions")) require("./pinions").prepare(g);
  if (process.argv.includes("--edging")) {
    s.wins = [1, 1, 0];
    s.stock[3] = 1;
  }
  if (
    process.argv.includes("--plume") ||
    process.argv.includes("--breakwater") ||
    process.argv.includes("--ram") ||
    process.argv.includes("--ordnance")
  )
    s.wins = [1, 1, 0];
  if (process.argv.includes("--quake")) s.wins = [1, 0, 0];
  const original = JSON.parse(JSON.stringify(s));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const server = http.createServer((req, res) => {
    if (req.url !== "/") return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  });
  fs.mkdirSync(dir, { recursive: true });
  assert(fs.existsSync(file), "Run npm run build:web first");
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  let page,
    last = "";
  const errors = [];
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    page.setDefaultTimeout(90000);
    page.on("pageerror", (e) => errors.push(e.stack || e.message));
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && req.url() !== origin) errors.push(req.url().slice(0, 120));
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 500));
    });
    await page.addInitScript(
      ({ key, s }) => {
        if (!localStorage.getItem(key)) {
          s.time = Date.now();
          localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.quality", "fast");
        }
      },
      { key, s },
    );
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
    const loc = (cmd) => page.locator('[data-act="' + cmd + '"]');
    const click = async (cmd) => {
      last = cmd;
      const el = loc(cmd).first();
      await el.waitFor();
      assert(!(await el.isDisabled()), cmd + " should be available");
      await el.click();
    };
    const press = (k) => page.keyboard.press(k);
    const enter = async (...steps) => {
      for (const cmd of steps) {
        if (cmd[0] === "$") await press(cmd.slice(1));
        else await click(cmd);
      }
    };
    const ready = async () => {
      // GPU emulation can spend several minutes compiling all of the town materials on a cold start.
      await page.waitForSelector("#loading", { state: "hidden", timeout: 300000 });
      await require("./arrive")(page);
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      await page.waitForSelector("#transition", { state: "hidden" });
      assert.deepEqual(errors, []);
    };
    const capture = (name) => page.screenshot({ path: path.join(dir, name + ".png") });
    const check = async (name) => {
      // Exercise the portable file. Long data URLs combined with CSS variables
      // can silently invalidate a complete background declaration in Chromium.
      // An expedition delivery reconstructs the whole ledger. Resolve
      // visibility and the computed image in the same browser task so
      // a retired icon cannot report an empty style between the two.
      const proof = await page.evaluate(
        (selectors) => {
          const visible = [];
          for (const selector of selectors) {
            const el = document.querySelector("#content " + selector);
            if (!el || !el.getClientRects().length) continue;
            const style = getComputedStyle(el);
            if (style.visibility === "hidden") continue;
            const rect = el.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            const value = style.backgroundImage;
            visible.push({
              selector,
              embedded: /data:image\/(?:png|webp);base64,/.test(value),
              prefix: value.slice(0, 48),
            });
          }
          return visible;
        },
        [
          ".ware-art",
          ".watch-print",
          ".crew-face",
          ".star-dial",
          ".soul-icon",
          ".wall-paint",
          ".neighbor-art",
          ".party-art",
          ".chart-art",
          ".ruin-map",
          ".passage",
          ".sunbreak",
          ".co-canvas",
          ".co-loss",
          ".co-medal",
          ".ln-paint",
          ".ln-ledger article",
          ".ln-show .showpiece",
          ".dp-ending",
          ".rw-bill",
          ".rw-confirm",
          ".rw-empty",
          ".relic-icon",
        ],
      );
      if (name === "provisioned")
        assert(
          proof.some((v) => v.selector === ".ware-art"),
          "missing cargo icons",
        );
      for (const { selector, embedded, prefix } of proof)
        assert(embedded, name + " must show " + selector + ", got " + prefix);
      const metrics = await page.evaluate(() => {
        const c = document.querySelector("#content"),
          h = document.querySelector("#hud"),
          v = document.querySelector("#veil"),
          b = document.querySelector("#window").getBoundingClientRect();
        return [c.scrollWidth - c.clientWidth, Math.round(b.bottom) - innerHeight, h.inert === !v.hidden];
      });
      assert(
        metrics[0] <= 1 && metrics[1] <= 1 && metrics[2],
        name + " panel fits desktop and captures input " + metrics.join("/"),
      );
      await page.mouse.move(5, 5);
      await capture(name);
      assert.deepEqual(errors, []);
      console.log("Captured", name);
    };
    await page.goto(origin);
    await ready();
    const marksman = (closeRange = false) =>
      require("./marksman").marksman({ page, ready, enter, press, save, check }, closeRange);
    const camera = () => require("./camera").camera({ page, dir, ready, press, enter, save, errors, check });
    const patrol = () => require("./patrol").patrol({ page, dir, ready, press, enter, save, errors, check });
    const stars = () => require("./stars").stars({ page, ready, enter, save, errors, check, loc });
    const gates = () => require("./sea-gates").gates({ page, ready, enter, save, errors, check, loc, press });
    const hunters = () =>
      require("./bounties").hunters({ page, ready, enter, save, errors, check, loc, press });
    if (process.argv.includes("--delve"))
      return await require("./underport").underport({
        page,
        ready,
        enter,
        press,
        save,
        errors,
        check,
        loc,
        original,
      });
    if (relics) return await require("./relics").journey({ page, ready, enter, save, check, loc, original });
    if (vigil) return await require("./vigil").review({ page, ready, enter, press, check, save, errors });
    if (journal) return await require("./battles").review({ page, ready, enter, press, check, save, errors });
    if (process.argv.includes("--plume"))
      return await require("./plume").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--quake"))
      return await require("./quake").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--pounce"))
      return await require("./pounce").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--ram"))
      return await require("./ram").exercise({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--ordnance"))
      return await require("./ordnance").exercise({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--breakwater"))
      return await require("./breakwater").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--pincers"))
      return await require("./pincers").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--fang"))
      return await require("./fang").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--mortar"))
      return await require("./mortar").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--pinions"))
      return await require("./pinions").lesson({ page, ready, enter, save, capture, errors });
    if (process.argv.includes("--shooting"))
      return await require("./range").lesson({
        page,
        ready,
        enter,
        save,
        check,
        capture,
        errors,
        loc,
        press,
      });
    if (process.argv.includes("--fletching"))
      return await require("./fletching").lesson({ page, ready, enter, save, check, capture, errors, loc });
    if (process.argv.includes("--edging"))
      return await require("./edging").lesson({ page, ready, enter, save, check, capture, errors, loc });
    if (process.argv.includes("--lining"))
      return await require("./lining").lesson({ page, ready, enter, save, check, capture, errors, loc });
    if (process.argv.includes("--sole"))
      return await require("./outsole").lesson({ page, ready, enter, save, check, loc, errors });
    if (relay)
      return await require("./rotation").lesson({ page, ready, enter, save, check, capture, errors });
    if (hold) return await require("./hold").lesson({ page, ready, enter, save, check, capture, errors });
    if (pressure) return await require("./pressure").lesson({ page, ready, enter, save, check, errors });
    if (armor) return await require("./armor").lesson({ page, ready, enter, save, check, errors });
    if (crates) return await require("./freight").lesson({ page, ready, enter, check, save, errors });
    if (process.argv.includes("--balance"))
      return await require("./balance").lesson({ page, ready, enter, check, save, loc, errors });
    if (process.argv.includes("--giants"))
      return await require("./giants").lesson({ page, ready, enter, check, save, loc, errors });
    if (misfire) return await require("./misfire").lesson({ page, ready, enter, check, save, loc });
    if (arms) return await require("./handset").lesson({ page, ready, enter, check, save, errors });
    if (shield) return await require("./shield").lesson({ page, ready, enter, check, save, errors });
    if (duel) return await require("./duel").lesson({ page, ready, enter, check, save, loc });
    if (casting) return await require("./casting").casting({ page, ready, enter, press, save, errors, dir });
    if (process.argv.includes("--loom"))
      return await require("./loom").loom({ page, ready, enter, press, save, errors, check, loc });
    if (process.argv.includes("--rescue"))
      return await require("./rescue").rescue({ page, ready, enter, press, save, errors, check, loc });
    if (process.argv.includes("--south"))
      return await require("./south").south({ page, ready, enter, press, save, errors, check, dir });
    if (process.argv.includes("--souls"))
      return await require("./souls").souls({ page, ready, enter, save, errors, check, loc });
    if (process.argv.includes("--hunt")) return await hunters();
    if (process.argv.includes("--windlass"))
      return await require("./shotbench").verify({ page, ready, enter, press, save, check, loc });
    if (process.argv.includes("--siege")) return await gates();
    if (process.argv.includes("--stars")) return await stars();
    if (process.argv.includes("--watch")) return await patrol();
    if (process.argv.includes("--camera")) return await camera();
    if (process.argv.includes("--techniques")) return await marksman(true);
    if (process.argv.includes("--marksman")) return await marksman();
    if (process.argv.includes("--street"))
      return await require("./street").street({ page, dir, ready, press, save, errors });
    await enter("$i", "tab:0", "outfit:0", "form:2", "finish:6");
    const drawing = () => page.getAttribute('[data-act="outfit:0"] [data-fitting]', "data-fitting");
    assert.equal(Number(await drawing()), A.portrait({ slot: 0, imprint: { skin: 2, dye: 6 } }));
    await page.waitForFunction(() => {
      const url = getComputedStyle(document.querySelector(".miniature")).backgroundImage;
      return /^url\("data:image\/(?:png|webp);base64,/.test(url);
    });
    await check("try-on");
    assert.deepEqual((await save()).equip, original.equip);
    await enter("resetFit", "form:2", "finish:6", "applyFit", "tab:3", "setStone:3", "decline");
    assert.deepEqual(A.profile((await save()).equip[0]).stones, []);
    await enter("setStone:3", "temper", "setStone:0", "temper");
    const blade = A.profile((await save()).equip[0]);
    assert.equal(blade.skin, 2);
    assert.equal(blade.dye, 6);
    assert.equal(A.word(blade), 0);
    await check("inscribed");
    await enter("tab:2", "train:1");
    assert.equal((await save()).arsenal.points[1], original.arsenal.points[1] + 1);
    await enter("tab:5");
    await page.fill("#kitName", "晨星");
    // Typing a key bound to an interface must not close the panel.
    await press("i");
    await press("Enter");
    assert.equal((await save()).kits.plans[0].name, "晨星i");
    await enter("kitEdit:rename");
    await page.fill("#kitName", "熔潮 · 破阵");
    await press("Enter");
    const plan = (await save()).kits.plans[0];
    assert.equal(plan.name, "熔潮 · 破阵");
    await enter("tab:1", "category:0", "select:0", "wear:0", "tab:1", "category:0");
    assert(await loc("scrap:0").isDisabled());
    await enter("relocate:0", "store:1");
    assert.deepEqual((await save()).kits.chest[0].imprint, blade);
    await page.fill("#lootQuery", "配装 不匹配");
    await press("Enter");
    assert.equal(await page.locator(".loot-grid .unit-slot").count(), 0);
    await page.fill("#lootQuery", "配装 吸血");
    await press("Enter");
    assert.equal(await page.locator(".loot-grid .unit-slot").count(), 1);
    await check("chest");
    await enter("tab:5", "kitPick:0", "kitWhole:0", "kitEdit:confirm", "kitCancel", "kitWhole:1");
    assert.equal((await save()).equip[0].name, original.bag[0].name);
    await check("loadout");
    const trialImage = await drawing();
    await enter("kitEdit:confirm", "kitApply");
    assert.equal(await drawing(), trialImage);
    assert.deepEqual((await save()).equip[0].imprint, blade);
    assert.equal((await save()).kits.chest[0].name, original.bag[0].name);
    await enter("tab:1", "store:1", "relocate:-1");
    assert.equal((await save()).kits.chest.length, 0);
    assert.equal((await save()).bag.length, original.bag.length);
    console.log("PASS custom name, protected gear, affix search, chest and reversible build preview");
    await enter("$Escape", "$y", "species:2", "role:3", "replay:1");
    await check("vault-reaction");
    await enter("role:5", "replay:1");
    assert.equal(await page.textContent(".codex .entry h2"), "霜冠夜枭");
    await check("owl-reaction");
    await enter("species:0", "replay:0");
    assert.equal(await page.textContent(".codex .entry h2"), "荆角猎狼");
    await enter("species:1", "replay:1");
    assert.equal(await page.textContent(".codex .entry h2"), "铜腹熔蛛");
    for (const n of [1, 2, 3, 0]) {
      await enter("replay:2");
      const resist = await page.locator(".codex .resist-strip b").allTextContents();
      assert.deepEqual(
        resist,
        [8 - 3 * n, 29 - n, -18 - n, -n].map((v) => v + "%"),
      );
      if (n === 3) await check("boiler-core");
    }
    await enter("species:4", "replay:0", "$Escape", "$o", "portTab:2", "portDeliver:0,0");
    assert.equal((await save()).civic.orders[0], original.civic.orders[0] + 1);
    await enter("portTab:3", "portPack:0");
    await check("provisioned");
    assert.equal((await save()).civic.packed, 0);
    await enter("portTab:4", "portMeet:1", "portAsk:1,0", "portHand:1,0", "portCaptain:1", "portAsk:1,1");
    await check("neighbor");
    assert.equal((await save()).neighbors.post, 1);
    await enter(
      "$Escape",
      "$p",
      "camp",
      "campMember:3",
      "campTrain:member,3,0",
      "campDeploy:3",
      "campTab:1",
      "campOrder:3",
      "campTab:3",
      "campFlag:2",
      "campTrain:banner,2,0",
      "campRaise:2",
    );
    const trained = (await save()).company;
    assert.equal(trained.banner, 2);
    assert.equal(trained.active[0], 3);
    assert.equal(trained.formation, 3);
    await check("pennant");
    console.log(
      "PASS forged weapon, canceled previews, codex, city deliveries, food, party recruits and standards",
    );
    await enter("$Escape", "$Escape", "$k", "skillPath:2", "skillTab:2", "skillPath:3");
    assert.deepEqual((await save()).discipline.path, [2, 0, 3, 0]);
    await check("mastery");
    await enter("yard", "practiceZone:2", "practiceMode:1", "practiceStart");
    await ready();
    await page.waitForSelector("#drillScore");
    assert.match(await page.textContent("#wind"), /断城/);
    assert.equal(await page.textContent("#fervor b"), "战意 100");
    await page.keyboard.down("l");
    await press("Escape");
    await page.keyboard.up("l");
    await enter(
      "controls",
      "rebind:7",
      "$Escape",
      "rebind:7",
      "$1",
      "rebind:0",
      "$4",
      "adjust:right,4",
      "adjust:numbers,1",
      "adjust:focus,2",
    );
    await check("keys");
    if (await page.evaluate(() => document.fullscreenEnabled)) {
      await click("fullscreen");
      await page.waitForFunction(() => !!document.fullscreenElement);
      await press("F11");
      await page.waitForFunction(() => !document.fullscreenElement);
    }
    await click("close");
    await page.waitForSelector("#focusFoe");
    assert.equal(await page.textContent("#wind kbd"), "1");
    assert.equal(await page.textContent("#fervor b"), "战意 100", "a menu canceled the wind-up");
    await page.keyboard.down("1");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.keyboard.up("1");
    await click("close");
    await ready();
    await press("l");
    assert.equal(
      await page.textContent("#fervor b"),
      "战意 100",
      "blur cancels a wind-up and old keys are inactive",
    );
    await page.keyboard.down("1");
    await page.waitForFunction(() => document.querySelector("#fervor b").textContent === "战意 65");
    await page.keyboard.up("1");
    assert.equal(await page.textContent("#fervor b"), "战意 65");
    const total = async () => Number(await page.textContent("#drillScore dd:first-of-type"));
    assert((await total()) > 0);
    await check("hammer");
    await press("z");
    await ready();
    await page.waitForFunction(() => document.querySelector("#drillScore dd").textContent === "0");
    await page.click("#world", { button: "right", position: { x: 624, y: 362 } });
    await page.waitForFunction(() => document.querySelector("#brace span").textContent !== "");
    await page.waitForFunction(() => !document.querySelector("#brace").classList.contains("active"));
    await press("4");
    await page.waitForFunction(() => Number(document.querySelector("#drillScore dd").textContent) > 0);
    await page.click("#wind");
    await page.waitForFunction(() => Number(document.querySelector("#drillScore dd").textContent) > 0);
    await page.keyboard.down("4");
    await page.waitForFunction(() => {
      const chips = document.querySelector("#drillScore dd:nth-of-type(5)");
      return parseInt(chips.textContent, 10) >= 3;
    });
    await page.keyboard.up("4");
    await check("shattered-guards");
    await enter("$t", "home");
    await ready();
    assert.equal((await save()).civic.packed, 0);
    assert.deepEqual((await save()).wins, original.wins);
    assert.equal((await save()).kills, original.kills);
    console.log(
      "PASS two skill branches, keyboard wind and release, guard, practice reset, ration and reward isolation",
    );
    await enter("$k", "yard", "practiceZone:2", "practiceMode:4");
    assert.equal(await page.locator(".drill-boss canvas[data-creature=yes]").count(), 1);
    await enter("practiceStart");
    await ready();
    await page.waitForFunction(() =>
      document.querySelector("#focusFoe small").textContent.includes("折光飞羽"),
    );
    assert.equal(await page.textContent("#focusFoe b"), "霜冠夜枭");
    await check("owl-warning");
    await enter("$t", "home");
    await ready();
    assert.equal((await save()).kills, original.kills);
    assert.equal((await save()).civic.packed, 0);
    console.log("PASS three beast cards, creature practice and locked feather warning");
    await enter("$n", "isle:2");
    await check("charted");
    await enter("explore:1");
    await ready();
    await enter("$m");
    await check("rooms");
    assert.equal(await page.locator(".waypoint").count(), 9);
    assert.equal((await save()).civic.packed, -1);
    await enter("$Escape", "$t", "home");
    await ready();
    await page.reload();
    await ready();
    assert.equal(await page.textContent("#wind kbd"), "1");
    assert.equal(await page.textContent("#skill0 kbd"), "4");
    await enter("$Escape", "controls", "defaultKeys", "close");
    assert.equal(await page.textContent("#wind kbd"), "L");
    const resumed = await save();
    assert.deepEqual(resumed.equip[0].imprint, blade);
    assert.deepEqual(resumed.kits.plans[0], plan);
    assert(resumed.equip.every((piece) => piece.kit === 1));
    assert.deepEqual(resumed.discipline.path, [2, 0, 3, 0]);
    assert.equal(resumed.company.banner, 2);
    assert.equal(resumed.civic.packed, -1);
    assert.equal(resumed.neighbors.post, 1);
    assert.equal(resumed.neighbors.rank[1], 1);
    assert.equal(resumed.neighbors.active[1], true);
    assert(resumed.laps > original.laps, "side expedition kept running");
    assert.deepEqual(errors, []);
    console.log("PASS voyage atlas, nine rooms, supply usage, independent idle income and reload");
    await require("./street").street({ page, dir, ready, press, save, errors });
    await marksman();
    await marksman(true);
    await camera();
    await patrol();
    await stars();
    await gates();
    await hunters();
  } catch (e) {
    console.error("Last command", last, errors);
    await page?.screenshot({ path: path.join(dir, "error.png"), timeout: 10000 }).catch(() => {});
    throw e;
  } finally {
    await browser.close();
    server.close();
  }
}
if (require.main === module)
  play().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
