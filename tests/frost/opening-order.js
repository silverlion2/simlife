"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");

// Hold a real sheet until the harbor has been constructed. A failure at
// that point may leave the tab open. It must never pin or update a save.
desktop(
  "opening-order",
  async ({ open, origin, context, key, check, ready, saved }) => {
    const p = await open(context, "empty");
    const start = F.initial(Date.now() - 240000);
    start.sound = false;
    start.mini = true;
    const raw = JSON.stringify(start);
    await p.evaluate(
      ({ raw, key }) => {
        localStorage.setItem(key, raw);
        localStorage.setItem("frost.quality", "fast");
      },
      { raw, key },
    );
    const exact = () => p.evaluate((k) => localStorage.getItem(k), key);
    await p.addInitScript(() => {
      const report = console.error;
      console.error = (...args) => {
        if (args[0]?.name === "EncodingError") window.badArt = true;
        else report.apply(console, args);
      };
      const decode = Image.prototype.decode;
      Image.prototype.decode = async function () {
        if (this.src.endsWith("/troupe2.webp")) {
          window.actorsReady = !!window.harborReady;
          await new Promise((resolve) => {
            window.passSheet = resolve;
          });
        }
        return decode.call(this);
      };
    });
    // Warm a real harbor with its normal controls still disabled.
    const source = require("node:fs").readFileSync(require.resolve("../../js/frost/play"), "utf8");
    await p.route("**/play.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body:
          '"use strict";' +
          "const maps = Art.ready; Art.ready = async (...a) => {await maps(...a);window.harborReady = true};" +
          "const prime=FrostView.prototype.primeHarbor; FrostView.prototype.primeHarbor=async function(...args){await prime.apply(this,args); window.quay=true};" +
          source,
      }),
    );
    // Corrupt file content keeps the request itself successful. Only the
    // actual image decoder knows that the local file cannot be used.
    await p.route("**/troupe2.webp", (r) => r.fulfill({ contentType: "image/webp", body: "bad WebP" }));
    await p.goto(origin);
    await p.waitForFunction(() => window.passSheet && window.quay);
    assert(await p.evaluate(() => window.actorsReady));
    assert(await p.locator("#loading").isVisible());
    await p.keyboard.press("u");
    assert.equal(await exact(), raw);
    const owns = () =>
      p.evaluate(
        async (k) => (await navigator.locks.query()).held.some((x) => x.name === "frost.harbor.writer:" + k),
        key,
      );
    assert(await owns());
    await p.evaluate(() => passSheet());
    await p.waitForSelector("#loading button");
    assert.match(await p.locator("#loading small").textContent(), /场景资源/);
    assert(await p.evaluate(() => window.badArt));
    assert.equal(await exact(), raw);
    await p.waitForFunction(
      async (k) => !(await navigator.locks.query()).held.some((x) => x.name === "frost.harbor.writer:" + k),
      key,
    );
    check();
    const restored = await open();
    await ready(restored);
    await restored.waitForSelector("#mini");
    const s = await saved(restored);
    assert(s.laps > start.laps && s.mini);
    assert(await owns());
    // Keep the first, failed tab open and verify a third tab is guarded.
    const extra = await open();
    await extra.waitForSelector("#saveGuard[open]");
    assert.equal(await extra.locator("#saveGuard[open] #guardExport").isVisible(), false);
    await extra.close();
    await p.close();
    assert((await saved(restored)).laps >= s.laps);
    check();
    console.log(
      "PASS town before actors, late failure without writes, reacquired PC save, live miniature and concurrent guard",
    );
  },
  { width: 960, height: 540, timeout: 220000 },
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
