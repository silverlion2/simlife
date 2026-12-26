"use strict";
// Full single-file release. Start by paying for a second crew member and an
// ordinary voyage, then drive earned pursuits and recoveries through real UI.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const D = require("../../js/frost/dispatches");
const Reprise = require("../../js/frost/reprise");
const root = path.resolve(__dirname, "../..");
const out = path.join(root, "artifacts/frost/expedition");
const file = path.join(root, "dist/FrostHarbor.html");
const key = "simlife.frost.v1";
const desktop = { width: 1440, height: 900 };
const compact = { width: 960, height: 600 };
function profile(now) {
  const g = new F.World(F.initial(0));
  const s = g.s;
  assert(g.recruit());
  assert(H.sign(g, 3, 1));
  assert(R.configure(g, 3, 1, [0, 1, 0]));
  s.sound = false;
  s.mini = true;
  s.time = now - Math.ceil(g.period * 10000);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
async function verify() {
  assert(fs.existsSync(file), "Build FrostHarbor.html first");
  fs.mkdirSync(out, { recursive: true });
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
    const page = await browser.newPage({ viewport: desktop });
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    let time = Date.now();
    const fixture = profile(time);
    const game = new F.World(structuredClone(fixture));
    const errors = [];
    await page.clock.setFixedTime(time);
    await page.addInitScript(
      ({ key, fixture }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(fixture));
      },
      { key, fixture },
    );
    page.setDefaultTimeout(60000);
    page.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.stack?.slice(0, 540));
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 260));
    });
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && req.url() !== origin) errors.push(req.url());
    });
    const loc = (selector) => page.locator(selector);
    const click = (cmd) => loc('#content [data-act="' + cmd + '"]').click();
    const press = (k) => page.keyboard.press(k);
    const state = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
    const frame = () =>
      page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
    const wait = async (ticks) => {
      time += Math.ceil(ticks * game.period * 1000);
      game.advance(time);
      await page.clock.setFixedTime(time);
      await frame();
    };
    const equal = async () => {
      const stored = await state();
      for (const part of [
        "laps",
        "stock",
        "company",
        "quarry",
        "relics",
        "tide",
        "tideworks",
        "offline",
        "paused",
      ])
        assert.deepEqual(stored[part], game.s[part], part);
      assert.deepEqual(F.load(JSON.stringify(stored), stored.time), stored);
    };
    const shot = async (name) => {
      await frame();
      assert.deepEqual(errors, []);
      const dimensions = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            "#window,#content,.party-actions,.re-layout,.re-picks,.re-now,.reprise footer",
          ),
        )
          .filter((el) => el.clientWidth)
          .map((el) => [
            el.id || el.className,
            el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight,
          ]),
      );
      await page.screenshot({ path: path.join(out, name + ".png") });
      console.log(name, dimensions);
      for (const [label, dx, dy] of dimensions) {
        assert(dx <= (label === "window" ? 4 : 2), label + " clipped horizontally");
        if (label === "content" && (name.includes("report") || name.includes("camp")))
          assert(dy <= 3, name + " clipped vertically by " + dy + "px");
      }
    };
    const fingerprint = (selector) =>
      loc(selector).evaluate((c) => {
        const image = c.getContext("2d").getImageData(0, 0, c.width, c.height);
        let h = 0,
          count = 0;
        for (let p = 0; p < image.data.length; p += 124) {
          h = Math.imul(h, 31) + image.data[p];
          if (image.data[p + 3] > 215) count++;
        }
        if (count < image.data.length / 240) throw Error("incomplete expedition frame");
        return h;
      });
    try {
      assert.equal(game.advance(time, true), 10);
      const first = D.frame(D.read(game).latest, 9);
      assert.equal(first.plan.hunt.win, false);
      assert(Reprise.alternative(first).win);
      await page.goto(origin);
      await page.waitForSelector("#loading", { state: "hidden", timeout: 120000 });
      await require("./arrive")(page);
      await page.waitForSelector("#transition", { state: "hidden" });
      await press("p");
      await loc('#partyStage[data-route="3"]').waitFor();
      await click("report");
      assert.match(await loc(".report-tabs .active").innerText(), /最近离线/);
      assert.match(await loc("#supplyReport").innerText(), /10 战/);
      await click("logTab:4");
      const reprise = loc(".reprise");
      await loc('.reprise[data-round="10"][data-result="lost"]').waitFor();
      assert.equal(await loc(".re-coach p").innerText(), Reprise.counsel(first).text);
      await shot("01-report-defeat");
      const image = await fingerprint(".re-paint");
      const slider = loc(".re-track input");
      const cursor = await slider.inputValue();
      await loc(".re-plan").click();
      assert.equal(await reprise.getAttribute("data-trial"), "true");
      assert.equal(await reprise.getAttribute("data-result"), "win");
      assert.equal(await slider.inputValue(), cursor);
      assert.match(await loc(".re-earn").innerText(), /不结算/);
      assert.equal(await loc(".re-earn .resource").count(), 0);
      await shot("01-report-plan");
      await loc(".re-plan").click();
      assert.equal(await slider.inputValue(), cursor);
      assert.equal(await fingerprint(".re-paint"), image);
      await slider.press("ArrowLeft");
      assert.notEqual(await fingerprint(".re-paint"), image);
      await slider.press("ArrowRight");
      assert.equal(await fingerprint(".re-paint"), image);
      await slider.press("Space");
      await loc('.re-play[aria-pressed="true"]').waitFor();
      await press("Space");
      await loc('.re-play[aria-pressed="false"]').waitFor();
      await loc(".re-paint").click();
      await loc('.re-play[aria-pressed="true"]').waitFor();
      await press("Enter");
      await loc('.re-play[aria-pressed="false"]').waitFor();
      const bounds = await slider.boundingBox();
      const mid = bounds.y + bounds.height / 2;
      await page.mouse.move(bounds.x + 0.33 * bounds.width, mid);
      await page.mouse.down();
      await page.mouse.move(bounds.x + 0.72 * bounds.width, mid, { steps: 3 });
      await page.mouse.up();
      assert(Math.abs(Number(await slider.inputValue()) - 7200) < 250);
      assert.equal(await loc(".re-play").getAttribute("aria-pressed"), "false");
      await loc(".re-speed").click();
      assert.equal(await loc(".re-speed").innerText(), "1×");
      await loc(".re-score").first().click();
      await loc('[data-recap="1"]').click();
      await loc('.reprise[data-round="9"]').waitFor();
      await page.evaluate(() => FrostSentries.request().decode());
      await page.setViewportSize(compact);
      await shot("02-report-relic");
      const pinned = await fingerprint(".re-paint");
      await wait(1.12);
      await loc(".re-new").waitFor();
      assert.equal(await reprise.getAttribute("data-round"), "9");
      assert.equal(await fingerprint(".re-paint"), pinned);
      await loc(".re-new").click();
      await loc('.reprise[data-round="11"]').waitFor();
      await loc('[data-recap="1"]').click();
      assert.equal(await reprise.getAttribute("data-round"), "10");
      await shot("03-report-tactic");
      await click("camp:formation");
      await loc('.camp-tabs .active[data-act="campTab:1"]').waitFor();
      assert.equal(await loc(".company-order").count(), 4);
      assert.match(await loc(".company-order").first().innerText(), /悬赏 .*12 胜/);
      await shot("03-camp-forecast");
      await click("campOrder:1");
      assert(Q.choose(game, "formation", 1));
      await click("campTab:0");
      await shot("03-camp-roster");
      await click("campTab:2");
      await shot("03-camp-commissions");
      await click("campTab:3");
      await click("campFlag:3");
      await shot("03-camp-banner");
      await click("campTrain:banner,3,0");
      await click("campRaise:3");
      assert(Q.train(game, "banner", 3, 0));
      assert(Q.choose(game, "banner", 3));
      await click("party");
      await equal();
      await page.setViewportSize(desktop);
      for (const [route, phase] of [
        [0, 0.269],
        [1, 0.637],
        [2, 0.554],
        [3, 0.37],
      ]) {
        await click("route:" + route);
        assert(game.setRoute(route));
        await wait(phase);
        await page.waitForFunction(
          ({ i, k }) => {
            const c = document.querySelector("#partyStage");
            return Number(c.dataset.route) === i && Math.abs(Number(c.dataset.progress) - k) < 0.002;
          },
          { i: route, k: game.s.tick },
        );
        assert.equal(await loc("#partyStage").getAttribute("data-banner"), "3");
        await fingerprint("#partyStage");
        await shot("04-route-" + route);
        if (route === 2) {
          await click("expand");
          await shot("05-expanded");
          await click("expand");
        }
      }
      await click("pauseParty");
      game.s.paused = true;
      const still = await fingerprint("#partyStage");
      await wait(13);
      assert.equal(await fingerprint("#partyStage"), still);
      await click("pauseParty");
      game.s.paused = false;
      await equal();
      await wait(14);
      await click("report");
      await click("logTab:4");
      await loc('.reprise[data-round="25"]').waitFor();
      await equal();
      assert.equal(await reprise.getAttribute("data-result"), "win");
      assert.equal(await loc(".re-paint").getAttribute("data-banner"), "3");
      assert.equal(await loc(".re-plan").count(), 0);
      await shot("06-report-hunt");
      const mistake = D.choices(game).find(({ label }) => label === "受挫");
      const hint = Reprise.counsel(D.frame(mistake.item, mistake.offset));
      assert.equal(hint.focus, "member,3");
      await loc('[data-recap="1"]').click();
      await loc('.reprise[data-round="15"]').waitFor();
      assert.equal(await loc(".re-coach p").innerText(), hint.text);
      await click("camp:member,3");
      await loc('.squad-member.selected[data-act="campMember:3"]').waitFor();
      assert(await loc('[data-act="campTrain:member,3,0"]').isDisabled());
      await shot("06-camp-advice");
      await click("party");
      await press("Escape");
      await page.waitForSelector("#mini");
      await wait(0.38);
      await loc('#mini[data-banner="3"]').waitFor();
      await fingerprint("#mini");
      await shot("07-mini");
      await press("p");
      await click("pauseParty");
      game.s.paused = true;
      await equal();
      // A new session has its own replay catalog. The old offline receipt
      // is still visible, and opening it must never repeat its deposit.
      await page.reload();
      await page.waitForSelector("#loading", { state: "hidden", timeout: 120000 });
      await require("./arrive")(page);
      await page.waitForSelector("#transition", { state: "hidden" });
      await press("p");
      await click("report");
      await click("logTab:4");
      await loc("#supplyReport .supply-empty").waitFor();
      assert.match(await loc("#supplyReport").innerText(), /休整/);
      await click("logTab:1");
      assert.match(await loc("#supplyReport").innerText(), /10 战/);
      await equal();
      assert.deepEqual(errors, []);
      console.log(
        "Verified replay, comparative rehearsal, scrub, notice, roster switch, carried standard, all four routes, pause, miniature and settlement.",
      );
    } catch (error) {
      await page.screenshot({ path: path.join(out, "failure.png") }).catch(() => {});
      console.error((await page.textContent("#content").catch(() => "")).slice(-590));
      throw error;
    }
  } finally {
    await browser.close();
    server.close();
  }
}
verify().catch((error) => {
  console.error(error.stack?.slice(0, 1800));
  process.exitCode = 1;
});
