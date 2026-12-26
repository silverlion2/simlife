"use strict";
// Capture only the shipping document in an isolated browser profile. Nothing
// about the renderer, the simulation, or the timing of the fights is patched.
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const campaign = require("../tests/frost/campaign");
const originals = path.resolve(
  __dirname,
  process.env.FROST_CAPTURE_UPGRADE ? "../artifacts/upgrade/shots" : "../artifacts/fidelity",
);
const file = path.resolve(__dirname, "../dist/FrostHarbor.html");
const groups = process.argv.slice(2);
const enabled = (name) => !groups.length || groups.includes(name);

async function main() {
  fs.mkdirSync(originals, { recursive: true });
  assert.ok(fs.existsSync(file), "Run npm run build:web before capturing");
  const server = http.createServer((req, res) => {
    if (req.url !== "/") {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.SIMLIFE_CHROME_PATH ||
        ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
      args: ["--enable-unsafe-swiftshader"],
    });
    const run = async (section, profile, viewport, scale, task) => {
      if (!enabled(section)) return;
      const out = /^(tide|strait|beacon[23]|breakwater|district|sigils)$/.test(section)
        ? path.resolve(__dirname, "../artifacts/upgrade/shots")
        : originals;
      fs.mkdirSync(out, { recursive: true });
      const page = await browser.newPage({ viewport, deviceScaleFactor: scale, acceptDownloads: true });
      page.setDefaultTimeout(100000);
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("request", (r) => {
        if (r.url().startsWith("http") && r.resourceType() !== "document") errors.push(r.url());
      });
      await page.addInitScript((data) => {
        if (data) {
          data.time = Date.now();
          localStorage.setItem("simlife.frost.v1", JSON.stringify(data));
        }
        localStorage.setItem("frost.quality", "fine");
      }, profile);
      const wait = (ms) => page.waitForTimeout(ms);
      const ready = async () => {
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        );
        await page.waitForSelector("#transition", { state: "hidden" });
      };
      const k = page.keyboard;
      const key = (name) => k.press(name);
      const act = (a) => page.click('[data-act="' + a + '"]');
      const shot = async (name, pause = 0) => {
        if (pause) await wait(pause);
        await page.screenshot({ path: path.join(out, name + ".png") });
        console.log("Captured", name);
      };
      const photo = async (name) => {
        const pending = page.waitForEvent("download");
        await page.click("#photograph");
        const download = await pending;
        await download.saveAs(path.join(out, name + ".png"));
        console.log("Downloaded", name, download.suggestedFilename());
      };
      const save = () => page.evaluate(() => JSON.parse(localStorage.getItem("simlife.frost.v1")));
      const open = async () => {
        await page.goto("http://127.0.0.1:" + server.address().port + "/");
        await page.waitForSelector("#loading", { state: "hidden" });
        await require("../tests/frost/arrive")(page);
        await ready();
        assert(await page.evaluate(() => !!document.querySelector("#world").getContext("webgl2")));
      };
      await open();
      await task({ page, k, ready, key, act, shot, photo, save, wait, open });
      await page.close();
      assert.deepEqual(errors, []);
    };
    await run("new", null, { width: 1360, height: 840 }, 1, async ({ key, act, shot, ready }) => {
      await shot("square", 680);
      await key("t");
      await act("enter:0");
      await ready();
      await shot("forest", 870);
    });
    const viewport = { width: 1536, height: 960 },
      scale = 1.25;
    const profile = campaign();
    await run("city", profile, viewport, scale, async ({ key, act, shot, ready, photo }) => {
      await shot("plaza", 610);
      await key("b");
      await ready();
      await shot("plan", 400);
      await key("v");
      await ready();
      await shot("harbor", 440);
      await photo("panorama");
      await key("l");
      await ready();
      await shot("sunlight", 500);
      await key("l");
      await ready();
      await shot("moonlight", 500);
      await key("ArrowRight");
      await ready();
      await shot("nightstreet", 530);
      await photo("moon-street");
      await key("l");
      await ready();
      await shot("street", 540);
      await key("ArrowRight");
      await ready();
      await shot("dock", 400);
      await photo("shipyard");
      await key("ArrowRight");
      await ready();
      await shot("island", 330);
      await photo("archipelago");
      await key("Escape");
      await ready();
      await act("city");
      await act("lot:0");
      await act("remodel");
      await act("ornament:1");
      await shot("hall", 430);
      await act("examine");
      await shot("citadel", 240);
      await key("Escape");
      await act("spin:-1");
      await shot("facade", 250);
      await key("Escape");
      await act("city");
      await act("lot:8");
      await act("remodel");
      for (const [choice, name] of ["plain", "flowers", "canopy", "guild"].entries()) {
        await act("ornament:" + choice);
        await shot("design-" + name, 220);
      }
    });
    await run("menus", profile, viewport, scale, async ({ page, key, act, shot, ready }) => {
      await key("i");
      await act("tab:0");
      await shot("gear", 350);
      await act("examine");
      await shot("knight", 350);
      await act("detail:1");
      await act("detail:1");
      await shot("chest", 220);
      await act("detail:1");
      await page.locator("#mannequin").press("ArrowUp");
      await shot("visor", 230);
      await key("Escape");
      await act("spin:-1");
      await shot("armor", 250);
      await key("Escape");
      await key("u");
      await shot("forge", 380);
      await key("Escape");
      await key("p");
      for (const [i, n] of ["woodland", "mine", "observatory"].entries()) {
        await act("route:" + i);
        await act("expand");
        await page.waitForFunction(() => {
          const t = Number(document.querySelector("#partyStage").dataset.progress);
          return t > 0.49 && t < 0.51;
        });
        await shot(n);
        await key("Escape");
      }
      await shot("expedition", 490);
      await key("Escape");
      await ready();
      await key("t");
      await shot("gate", 400);
    });
    if (enabled("sigils"))
      await run("sigils", campaign.seasoned(3), viewport, scale, async ({ key, act, shot, save }) => {
        await key("g");
        for (const [i, name] of ["thorns", "ember", "rime", "surge"].entries()) {
          await act("sigilPage:" + i);
          await shot("mark-" + name);
          await act("examine");
          await act("detail:1");
          await shot("mark-" + name + "-close");
          if (i === 3) {
            for (let j = 0; j < 4; j++) await act("spin:1");
            await shot("mark-reverse");
          }
          await key("Escape");
        }
        await act("equipMark:3");
        await key("Escape");
        await key("i");
        const bag = (await save()).bag;
        const i = bag.findIndex((x) => !x.plus && x.tier < 2);
        await act("category:" + bag[i].slot);
        await act("select:" + i);
        await act("lockItem:" + i);
        await shot("loot-locked", 2650);
        await act("scrap:-1");
        await shot("loot-batch");
        await act("backLoot");
        await act("category:0");
        await shot("loot-weapons");
      });
    await run("district", profile, viewport, scale, async ({ key, act, shot, ready }) => {
      await key("c");
      await shot("district");
      await act("parcel:1");
      await act("parcel:7");
      await shot("district-preview");
      await act("moveParcel");
      await shot("district-trade", 2900);
      await key("Escape");
      await ready();
      await key("b");
      await ready();
      await shot("district-city");
    });
    await run("tide", profile, viewport, scale, async ({ page, key, act, shot, ready, photo }) => {
      await key("t");
      await shot("tide-gates");
      await act("tide");
      await shot("dragon-chamber");
      await act("examine");
      await shot("dragon-model");
      await act("detail:1");
      await act("detail:1");
      await act("detail:1");
      await page.locator("#blueprint").press("ArrowRight");
      await shot("dragon-close");
      await key("Escape");
      await act("tidePage:0");
      await shot("tower-plan");
      await act("tidePage:2");
      await shot("blade-plan");
      await key("Escape");
      await key("b");
      await ready();
      await key("v");
      await ready();
      await key("ArrowLeft");
      await ready();
      assert.equal(await page.textContent("#lookout"), "北港灯塔");
      await shot("beacon-level1", 280);
      await photo("harbor-dusk");
      await key("l");
      await ready();
      await shot("beacon-day");
      await key("l");
      await ready();
      await shot("beacon-night");
      await photo("harbor-night");
    });
    await run("strait", profile, viewport, scale, async ({ page, key, act, shot }) => {
      await key("p");
      await page.waitForSelector('#partyStage[data-route="3"]');
      await act("expand");
      const progress = async (t) =>
        page.waitForFunction((t) => {
          const q = Number(document.querySelector("#partyStage").dataset.progress);
          return q > t && q < t + 0.038;
        }, t);
      await progress(0.244);
      await shot("strait-encounter");
      await progress(0.441);
      await shot("strait-arrow");
      await progress(0.653);
      await shot("strait-sword");
      await progress(0.798);
      await shot("strait-magic");
      await key("Escape");
      await progress(0.417);
      await shot("strait-ui");
    });
    for (const level of [2, 3]) {
      const section = "beacon" + level;
      if (!enabled(section)) continue;
      await run(
        section,
        campaign.seasoned(level),
        viewport,
        scale,
        async ({ page, key, act, shot, ready, photo }) => {
          await key("h");
          await act("tidePage:0");
          await act("dye:" + (level === 2 ? 1 : 2));
          await shot(section + "-tower");
          if (level === 3) {
            await act("examine");
            await shot("tower-close");
            await key("Escape");
            await act("tidePage:2");
            await shot("crest-menu");
            for (const [i, name] of ["ocean", "sunrise", "star"].entries()) {
              await act("dye:" + i);
              await act("examine");
              await shot("armor-" + name);
              await act("detail:1");
              await act("detail:1");
              await act("detail:1");
              for (let j = 0; j < 3; j++) await page.locator("#blueprint").press("ArrowUp");
              await shot("armor-" + name + "-helm");
              await key("Escape");
            }
            await act("tidePage:0");
          }
          await act("lookout");
          await ready();
          await shot(section + "-dusk");
          await photo(section + "-dusk-view");
          await key("l");
          await ready();
          await shot(section + "-day");
          await key("l");
          await ready();
          await photo(section + "-night-view");
          await shot(section + "-night");
          if (level === 3) {
            await key("ArrowLeft");
            await ready();
            await key("l");
            await ready();
            await photo("harbor-island");
            await act("cancelBuild");
            await ready();
            await shot("market", 720);
          }
        },
      );
    }
    await run(
      "breakwater",
      profile,
      { width: 1440, height: 900 },
      1.25,
      async ({ page, k, key, act, shot, ready, save, wait }) => {
        await key("h");
        await act("enter:3");
        await ready();
        const start = await save();
        await shot("dragon-awakens");
        const hint = (txt) =>
          page.waitForFunction((txt) => document.querySelector("#place small")?.textContent.includes(txt), txt);
        await hint("吐息");
        await shot("dragon-breath");
        await hint("俯冲");
        await shot("dragon-dive");
        await key("f");
        await k.down("s");
        await wait(400);
        await k.up("s");
        await hint("浪墙");
        await shot("dragon-wave", 550);
        await key("Space");
        await k.down("j");
        for (let j = 0; j < 108; j++) {
          if (await page.isVisible('[data-act="retry"]')) break;
          const health = parseInt(await page.textContent("#health span"), 10);
          if (health < 245) await key("f");
          for (const name of ["q", "e", "r"]) await key(name);
          if ([1, 8].includes(j)) await shot("dragon-combat" + j);
          await wait(320);
        }
        await k.up("j");
        await shot("dragon-outcome", 260);
        const end = await save();
        console.log("Breakwater", {
          scales: end.tide.scales - start.tide.scales,
          laps: end.laps - start.laps,
          glass: end.tide.glass - start.tide.glass,
        });
        assert.equal(end.tide.kills, start.tide.kills + 1);
        assert.equal(end.tide.scales, start.tide.scales + 1);
        assert(end.tide.glass > start.tide.glass);
      },
    );
    for (const [zone, location] of ["grove", "foundry", "court"].entries()) {
      await run(location, profile, viewport, scale, async ({ page, k, key, act, shot, ready, save, wait }) => {
        await key("t");
        await act("rank:1");
        await act("enter:" + zone);
        await page.waitForSelector("#return");
        await ready();
        const start = await save();
        await shot(location, 1450);
        await key("r");
        await shot(location + "-chain");
        await wait(710);
        await key("q");
        await shot(location + "-ice", 95);
        let king = false;
        await k.down("j");
        for (let i = 0; i < 230; i++) {
          const status = await page.evaluate(() => {
            const states = Array.from(document.querySelectorAll("#skills .skill span"), (s) => s.textContent);
            const [hp, max] = document.querySelector("#health span").textContent.split("/").map(Number);
            const mp = parseInt(document.querySelector("#mana span").textContent, 10);
            return {
              done: !!document.querySelector('[data-act="retry"]'),
              boss: !document.querySelector("#bossMeter").hidden,
              states,
              hp: hp / max,
              mp,
            };
          });
          if (status.done) break;
          if (status.boss && !king) {
            king = true;
            await k.up("j");
            // Break the melee lock so a fast knight does not defeat the boss before it attacks.
            await k.down("s");
            await wait(110);
            await k.up("s");
            await page.mouse.move(viewport.width * 0.5, viewport.height * 0.5);
            for (let z = 0; z < 3; z++) await page.mouse.wheel(0, -110);
            await shot(location + "-king", 790);
            await shot(location + "-duel", 800);
            await shot(location + "-windup", 720);
            await k.down("j");
          }
          if (status.hp < 0.64 && !status.states[5]) await key("f");
          if (!status.states[2] && status.mp >= 23) await key("e");
          else if (!status.states[1] && status.mp >= 17) await key("q");
          else if (!status.states[3] && status.mp >= 28) await key("r");
          await wait(350);
        }
        await k.up("j");
        await shot(location + "-outcome", 650);
        const end = await save();
        console.log("Combat", {
          location,
          kills: end.kills - start.kills,
          cores: end.stock[3] - start.stock[3],
          laps: end.laps - start.laps,
          wins: end.wins,
        });
        assert(king && end.wins[zone] > start.wins[zone]);
        assert.equal(end.stock[3] - start.stock[3], (zone + 1) * 2);
        assert(end.laps > start.laps);
      });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
