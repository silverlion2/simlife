"use strict";
// Transfer through a real file chooser between independent browser profiles.
// All previews, placement, stock charges, undo and local storage use the
// shipped controls. No calls to the drawing desk from the test driver.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const F = require("../../js/frost/model"),
  B = require("../../js/frost/borough");
const { build } = require("./sally-run");
const L = require("../../js/frost/lodge"),
  P = require("../../js/frost/quaypatterns");
const W = require("../../js/frost/stitch"),
  X = require("../../js/frost/folio");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const width = wide ? 1536 : 960,
  height = wide ? 960 : 540;
function library() {
  const g = new F.World(F.initial(Date.now()), () => {});
  const shelf = P.read(null);
  let i = 0;
  for (const k of P.families)
    for (let j = 0; j < 4; j++) {
      const q = P.prime(k);
      q.c = i++ % B.colors.length;
      q.craft = B.architect.decorate(q.craft, W.samples[i % W.samples.length]);
      if (k === "house") q.craft = B.architect.furnish(q.craft, L.template(j));
      assert(P.good(k, q));
      shelf[k][j] = q;
    }
  const ops = B.settlement();
  const a = ops.find((t) => t.k === 1);
  a.craft = shelf.house[2].craft;
  build(g, ops);
  F.load(JSON.stringify(g.s), g.s.time);
  return { g, shelf };
}
async function run({ open, origin, context, profile, shot, saved, file, check, ready, key }) {
  const { g, shelf } = library();
  const issues = [];
  async function desk(session, s, styles, stored = null) {
    const p = await open(session, "empty");
    // Arm Chromium's file chooser interception before any hotkey can fire.
    // Repeated waitForEvent listeners alone race its enable/disable round trip.
    p.on("filechooser", () => {});
    s.sound = false;
    s.time = Date.now();
    await p.clock.setFixedTime(s.time);
    await p.evaluate(
      ({ key, s, patterns, styles, store, stored, quality }) => {
        localStorage.setItem(key, JSON.stringify(s));
        if (styles) localStorage.setItem(patterns, JSON.stringify(styles));
        if (stored) localStorage.setItem(store, JSON.stringify(stored));
        localStorage.setItem("frost.quality", quality);
      },
      { key, s, patterns: P.shelf, styles, store: X.library, stored, quality: wide ? "fine" : "fast" }
    );
    await p.goto(origin);
    await ready(p);
    const sq = (v) => p.locator(`#southHud [data-sq="${v}"]:visible`).first();
    const press = (k) => p.keyboard.press(k);
    const click = (v) => sq(v).click();
    async function inspect(name) {
      await p.mouse.move(5, 6);
      await shot(p, name);
      const faults = await p.evaluate(() => {
        const problems = [];
        const all =
          ".fp-book,.fp-book :is(main,section,button,header,footer,.fp-spread,.fp-pages,figure,figcaption,.fp-list,.fp-case,.fp-note)";
        for (const o of document.querySelectorAll(all)) {
          const r = o.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const dx = o.scrollWidth - o.clientWidth,
            dy = o.scrollHeight - o.clientHeight;
          if (
            dx > 2 ||
            dy > 2 ||
            r.left < -0.51 ||
            r.top < -0.51 ||
            r.right > innerWidth + 0.51 ||
            r.bottom > innerHeight + 0.51
          )
            problems.push([o.dataset.sq || o.className || o.tagName, dx, dy, r.top, r.bottom]);
        }
        return problems;
      });
      if (faults.length) {
        issues.push([name, faults]);
        console.log(name, faults);
      }
      check();
    }
    async function readFile(data) {
      const dialog = p.waitForEvent("filechooser", { timeout: 15000 });
      if (typeof data === "string") await click("folio:open");
      else await press("o");
      await (await dialog).setFiles(data);
    }
    const observe = () =>
      p.evaluate(
        ([s, k]) => [s, k].map((key) => JSON.parse(localStorage.getItem(key))),
        [P.shelf, X.library]
      );
    const coords = async (x, z) => {
      const a = await p.locator(".fp-sheet canvas").boundingBox();
      return [
        a.x + (a.width * (42 + (x + 0.5) * 26)) / 526,
        a.y + (a.height * (27 + (z + 0.5) * 22)) / 340,
      ];
    };
    const pick = async (x, z) => p.mouse.click(...(await coords(x, z)));
    await press("F6");
    await p.waitForSelector("#southHud:not([hidden])");
    return { p, press, click, sq, inspect, readFile, observe, coords, pick };
  }
  const city = g.s.civic.south.tiles;
  const a = await desk(context, g.s, shelf, B.design(city));
  await a.click("plans");
  await a.click("folio");
  await a.inspect("outgoing");
  const whole = await file(a.p, () => a.click("folio:all"), "blueprints.json");
  const portable = X.read(fs.readFileSync(whole, "utf8"));
  assert.deepEqual(portable, X.bind(city, city, shelf));
  await a.p.mouse.move(...(await a.coords(7, 1)));
  await a.p.mouse.down();
  await a.p.mouse.move(...(await a.coords(9, 2)), { steps: 8 });
  await a.p.mouse.up();
  await a.press("r");
  await a.pick(4, 7);
  await a.press("ArrowRight");
  await a.inspect("block");
  const one = await file(a.p, () => a.click("folio:page"), "corner.json");
  const piece = X.read(fs.readFileSync(one, "utf8"));
  assert.equal(X.details(piece.draft).buildings, 6);
  assert.equal(piece.saved, null);
  assert.equal(piece.patterns, null);
  assert.equal(piece.draft.find((t) => t.craft).craft, shelf.house[2].craft);
  await a.press("Enter");
  await a.p.waitForSelector(".fp-book", { state: "hidden" });
  assert.match(await a.p.innerText(".sq-total"), /6 项/);
  await a.press("Control+z");
  assert.deepEqual((await saved(a.p)).civic.south.tiles, city);
  await a.p.close();
  const second = await profile();
  const start = F.initial(Date.now()),
    keep = P.read(null);
  keep.house[0] = P.prime("house", 1);
  const b = await desk(second, start, keep);
  const { p, press, sq, click, inspect, readFile, observe } = b;
  await press("k");
  await inspect("empty");
  // The two furnished streets share their junction and services. Compare
  // actual exported bytes and selection with the files in the PC guide.
  const gift = (name) => path.join(__dirname, "../../docs/blueprints/" + name + ".json");
  await click("folio:gift0");
  await inspect("fisher");
  const west = await file(p, () => press("f"), "west.json");
  assert.deepEqual(fs.readFileSync(west), fs.readFileSync(gift("fisher")));
  await click("folio:trial");
  await p.waitForSelector(".fp-book", { state: "hidden" });
  assert.match(await p.innerText(".sq-total"), /15 项/);
  await shot(p, "west");
  await press("k");
  await click("folio:gift1");
  await inspect("sheaf");
  const east = await file(p, () => press("f"), "east.json");
  assert.deepEqual(fs.readFileSync(east), fs.readFileSync(gift("sheaf")));
  assert.match(await p.innerText(".fp-result"), /14 处.*跳过 4 处/);
  await click("folio:trial");
  await p.waitForSelector(".fp-book", { state: "hidden" });
  assert.match(await p.innerText(".sq-total"), /29 项/);
  await shot(p, "both");
  await press("Control+z");
  await press("Control+z");
  assert.equal((await saved(p)).civic.south, null);
  await press("k");
  await readFile(gift("sheaf"));
  await p.waitForFunction(() => document.querySelector(".fp-result")?.textContent.includes("18 处"));
  await click("folio:gift0");
  await click("folio:remote");
  assert.match(await p.innerText(".fp-result"), /18 处/);
  await click("folio:local");
  assert.deepEqual(await observe(), [keep, null]);
  await readFile({
    name: "wrong.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(start)),
  });
  await p.waitForFunction(() => document.querySelector(".fp-note")?.textContent.includes("读入失败"));
  assert.deepEqual(await observe(), [keep, null]);
  await readFile(whole);
  await sq("folio:styles").waitFor();
  await inspect("incoming");
  await click("folio:styles");
  await inspect("merge");
  await click("folio:merge");
  const [partial, original] = await observe();
  assert.equal(original, null);
  assert.deepEqual(partial.house[0], keep.house[0]);
  assert.deepEqual(partial.street, shelf.street);
  await click("folio:styles");
  await click("folio:replace");
  await click("folio:back");
  assert.deepEqual((await observe())[0], partial);
  await click("folio:styles");
  await click("folio:replace");
  await click("folio:merge");
  assert.deepEqual((await observe())[0], shelf);
  await click("folio:keep");
  await click("folio:write");
  assert.deepEqual((await observe())[1], portable.draft);
  assert.equal((await saved(p)).civic.south, null);
  await click("folio:trial");
  await shot(p, "staged");
  assert.match(await p.innerText(".sq-total"), /17 项/);
  await press("Control+z");
  assert.equal((await saved(p)).civic.south, null);
  await press("Control+y");
  await press("Enter");
  await shot(p, "quote");
  assert.equal((await saved(p)).civic.south, null);
  await click("build");
  await press("F6");
  await p.waitForSelector("#southHud", { state: "hidden" });
  const built = await saved(p);
  assert.deepEqual(B.design(built.civic.south.tiles), portable.draft);
  assert.deepEqual(
    built.stock,
    start.stock.map((n, i) => n - [67, 24, 0, 0, 51][i])
  );
  await p.reload();
  await ready(p);
  await press("F6");
  await p.waitForSelector("#southHud:not([hidden])");
  await press("k");
  await click("folio:saved");
  await inspect("occupied");
  assert(await sq("folio:trial").isDisabled());
  assert.deepEqual(await observe(), [shelf, portable.draft]);
  await press("Escape");
  check();
  assert.deepEqual(issues, []);
  console.log(
    "PASS two profiles, plan, shelf collision, custom interiors, region, turn, move, undo, price, save and replay"
  );
}
desktop(wide ? "folio-wide" : "folio", run, { width, height, timeout: 85000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
