"use strict";
// Run against the offline release. The fixture completes the three T1 postal
// routes through ordinary play. Browser checks then use only player controls.
const assert = require("node:assert/strict"),
  path = require("node:path");
const fs = require("node:fs"),
  http = require("node:http");
const { chromium } = require("playwright");
const T = require("./postman"),
  P = require("./homecoming");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/caravan"),
  R = require("../../js/frost/postroad");

const root = path.resolve(__dirname, "../.."),
  key = "simlife.frost.v1";
const file = path.join(root, "dist/FrostHarbor.html"),
  out = path.join(root, "artifacts/frost/posthouse");

function profile() {
  const g = T.first(5),
    s = g.s;
  for (let z = 0; z < 3; z++) {
    if (z) {
      if (z === 1) {
        assert(g.build(7, { type: 3, style: 1, skin: 1, turn: 2 }));
        P.improve(g);
        assert(g.recruit());
        P.improve(g);
        assert(g.upgrade(s.buildings[0]));
        g.setRoute(1);
      }
      g.equipSigil(z - 1);
      assert(g.enter(z));
      assert.equal(P.duel(g, true), "victory");
      g.home();
      P.improve(g);
    }
    assert(C.enter(g, z));
    T.play(g, [0, 0], { early: true, guard: true, repair: true });
    assert.equal(g.result, "victory");
    g.home();
    P.improve(g);
    for (const id of [0, 1, 2]) R.improve(g, id);
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  }
  assert.deepEqual(s.road.wins, [1, 1, 1]);
  s.paused = true;
  s.sound = false;
  s.mini = false;
  return s;
}

// Default overhead camera and the town spawn at (0, 0). Picking the real
// kiosk should succeed while the proximity button is still hidden.
const desktop = { width: 1440, height: 900 };
function project(zoom, x, y, z) {
  const scale = (desktop.height * zoom) / 14.1;
  return [
    desktop.width / 2 + x * scale,
    desktop.height / 2 + ((z * 18.23 - (y - 0.77) * 23) * scale) / Math.hypot(18.23, 23),
  ];
}

async function verify() {
  fs.mkdirSync(out, { recursive: true });
  assert(fs.existsSync(file), "Run npm run build:web first");
  const fixture = profile(),
    errors = [];
  const server = http.createServer((req, res) => {
    if (req.url !== "/") return res.writeHead(404).end();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(file).pipe(res);
  });
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    const page = await browser.newPage({ viewport: desktop });
    page.setDefaultTimeout(30000);
    await page.clock.setFixedTime(Date.now());
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.stack?.slice(0, 720));
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 1300));
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== origin) errors.push(r.url());
    });
    await page.addInitScript(
      ({ key, fixture }) => {
        if (localStorage.getItem(key)) return;
        fixture.time = Date.now();
        localStorage.setItem(key, JSON.stringify(fixture));
      },
      { key, fixture },
    );

    const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    const press = (k) => page.keyboard.press(k);
    const act = (cmd) => page.locator('#content [data-act="' + cmd + '"]').click();
    const frame = () =>
      page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
    const ready = async () => {
      await page.waitForSelector("#loading", { state: "hidden", timeout: 120000 });
      await require("./arrive")(page);
      await frame();
      await page.waitForSelector("#transition", { state: "hidden" });
      assert.deepEqual(errors, []);
    };
    const depot = async () => {
      await page.waitForSelector('#window[data-page="depot"]');
      assert.equal(await page.textContent("#title"), "北境驿路");
    };
    const close = async () => {
      await press("Escape");
      await page.waitForSelector("#window", { state: "hidden" });
    };
    const shot = async (n) => {
      await frame();
      const items = await page.evaluate(() => {
        // The street prompt has two rotated border jewels outside its box.
        // Check all actual text, including the key legend, instead of the decorative overhang.
        const prompt = document.querySelector("#strollAct");
        if (prompt?.clientWidth) {
          const box = prompt.getBoundingClientRect();
          if (box.left < 0 || box.right > innerWidth) throw Error("street prompt off screen");
          for (const child of prompt.querySelectorAll("strong,small,em,kbd")) {
            const range = document.createRange();
            range.selectNodeContents(child);
            const text = range.getBoundingClientRect();
            if (text.left < box.left || text.right > box.right)
              throw Error("street prompt overflow " + child.textContent);
          }
        }
        return Array.from(document.querySelectorAll("#window,#content,.post-workbench,.post-letter"))
          .filter((e) => e.clientWidth)
          .map((e) => [e.id || e.className, e.clientWidth, e.scrollWidth]);
      });
      await page.screenshot({ path: path.join(out, n + ".png") });
      console.log("Captured", n, JSON.stringify(items));
      for (const [label, width, full] of items) assert(full - width <= 4, label + " horizontal overflow");
      assert.deepEqual(errors, []);
    };
    const canvas = page.locator("#coach");
    const pixels = () =>
      canvas.evaluate((c) => {
        const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0,
          hash = 0;
        for (let i = 0; i < data.length; i += 68) {
          if (data[i + 3] > 128) n++;
          hash = Math.imul(31, hash) + data[i];
        }
        if (n < (data.length / 68) * 0.04) throw Error("empty coach");
        return hash;
      });
    const unchanged = async () => {
      const saved = await state();
      for (const k of ["road", "stock", "equip", "bag"]) {
        assert(k in fixture, k + " must be present");
        assert.deepEqual(saved[k], fixture[k], k + " changed from inspecting the depot");
      }
    };
    try {
      await page.goto(origin);
      await ready();
      assert(!(await page.isVisible("#postSign")));
      await shot("01-town");
      const { counter } = R.office;
      await page.mouse.click(...project(fixture.zoom, counter.x, 0.64, counter.z));
      await depot();
      await act("postTab:2");
      for (const [i, d] of R.districts.entries()) {
        await act("postRegion:" + i);
        const letter = await page.textContent(".post-letter");
        for (const sample of [d.town, d.letter, d.sender]) assert(letter.includes(sample), sample);
      }
      await shot("02-letter");

      await act("postTab:1");
      const seen = new Set();
      for (const [i, name] of ["03-vault", "04-aid", "05-mortar"].entries()) {
        await act("postBay:" + i);
        await shot(name);
        seen.add(await pixels());
      }
      assert.equal(seen.size, 3, "each postal carriage has a different body");
      await canvas.focus();
      await press("ArrowLeft");
      const turned = await pixels();
      assert(!seen.has(turned), "keyboard orbit");
      await act("postDemo");
      await shot("06-trial");
      assert.notEqual(await pixels(), turned, "test drive animates");
      await close();
      await unchanged();

      await page.mouse.click(...project(fixture.zoom, -2.46, 0, -1.764));
      await page.waitForSelector("#postSign");
      assert.match(await page.textContent("#postSign"), /北境驿亭.*Z/);
      await shot("07-counter");
      await press("z");
      await depot();
      await close();
      await press("b");
      await press("w");
      await page.waitForSelector("#strollHud");
      for (let step = 0; step < 7; step++) await press("r");
      await page.waitForFunction(() =>
        document.querySelector("#strollAct")?.textContent.includes("北境驿亭"),
      );
      const label = await page.textContent("#strollAct");
      for (const sample of ["3/3", ...R.districts.map((d) => d.town)]) assert(label.includes(sample), sample);
      await shot("08-street");
      await press("l");
      await press("l");
      await shot("09-night");
      await press("e");
      await depot();
      assert(!(await page.isVisible("#strollHud")));
      await close();
      await page.reload();
      await ready();
      await unchanged();
      assert.deepEqual(errors, []);
      console.log(
        "Posthouse verified through city ray pick, Z, street E, three letters, 3D preview, rehearsal and reload.",
      );
    } catch (error) {
      console.error(errors);
      await page.screenshot({ path: path.join(out, "failure.png") }).catch(() => {});
      throw error;
    }
  } finally {
    await browser.close();
    server.close();
  }
}
module.exports = { profile };
if (require.main === module)
  verify().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
