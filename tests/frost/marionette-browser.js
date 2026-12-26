"use strict";
// Play the third watch from a harbour earned in the campaign. Only the
// initial save and device settings are supplied. Once the game opens the
// walker reads the displayed watch instructions, map and health meters.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const N = require("./nightwatch");
const W = require("../../js/frost/curfew");
const PC = require("../../js/frost/desktop");
const F = require("../../js/frost/model");
const P = require("./homecoming");
const { play } = require("./watch-play");
const wide = process.argv.includes("--wide");
const size = wide ? { width: 1440, height: 900 } : { width: 960, height: 600 };
function harbor() {
  const g = N.advanced();
  for (const chapter of [0, 1]) {
    assert(W.start(g, chapter));
    play(g, { plan: "lamps", validate: true });
    assert.equal(g.result, "victory");
    g.home();
    P.improve(g);
  }
  assert.equal(g.s.vigil.wins[2][0], 0);
  return g.s;
}
desktop(
  wide ? "marionette-wide" : "marionette",
  async ({ open, key, origin, ready, shot, act, saved, check, file }) => {
    const p = await open(undefined, "empty");
    const s = harbor(),
      pc = PC.fresh();
    assert(PC.assign(pc, 6, "Digit9"));
    pc.focus = 2;
    await p.evaluate(
      ({ s, key, pc, wide }) => {
        s.time = Date.now();
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.pc.v1", JSON.stringify(pc));
        localStorage.setItem("frost.quality", wide ? "auto" : "fast");
      },
      { s, key, pc, wide },
    );
    const press = (button) => p.keyboard.press(button);
    const see = (selector) => p.locator(selector).first().waitFor({ state: "visible" });
    const read = (selector) => p.locator(selector).textContent();
    const snap = (name) => shot(p, name);
    const since = Date.now();
    const log = (...items) => console.log(((Date.now() - since) / 1000).toFixed(1), ...items);
    p.on("pageerror", (e) => console.warn(e.stack));
    const room = async () => {
      const hits = await p.evaluate(() => {
        const boxes = ["place", "focusFoe", "status", "eveHud", "return", "navigation"]
          .map((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return { id, x: r.x, y: r.y, w: r.width, h: r.height };
          })
          .filter((b) => b.w && b.h);
        const hits = [];
        for (const [j, a] of boxes.entries())
          for (const b of boxes.slice(j + 1)) {
            if (a.x + a.w > b.x + 1 && a.x + 1 < b.x + b.w && a.y + a.h > b.y + 1 && a.y + 1 < b.y + b.h)
              hits.push([a, b]);
          }
        return hits;
      });
      assert.deepEqual(hits, [], "encounter HUD overlap " + JSON.stringify(hits));
    };
    const waitText = (selector, needle) =>
      p.waitForFunction(
        ([selector, needle]) => document.querySelector(selector)?.textContent.includes(needle),
        [selector, needle],
        { polling: "raf" },
      );
    const brief = () =>
      p.evaluate(() => {
        const at = (name) => document.querySelector(name);
        const visible = (name) => !!at(name)?.getClientRects().length;
        const text = (name) => (visible(name) ? at(name).textContent : "");
        return {
          hp: parseFloat(at("#health i").style.width),
          cue: text("#place small"),
          phase: text("#evePhase"),
          boss: text("#bossMeter span"),
          done: visible(".eve-result"),
          win: visible('[data-act="eveClaim"]'),
          tie: visible('#eveUse[data-act="eveUse"]'),
        };
      });
    await p.goto(origin);
    await ready(p);
    await press("m");
    await act(p, "eveOpen");
    await see(".eve-story");
    await act(p, "eveChapter:2");
    assert.match(await read(".eve-story"), /牵灯傀师/);
    await snap("watch");
    await act(p, "eveStart");
    await ready(p);
    await see("#eveChart");
    const map = async () => {
      // A passive hover inherits the mouse location when a sheet opens.
      // Start outside its plan so an arrow override begins at the hero.
      await p.mouse.move(9, size.height - 9);
      await press("m");
      await see("#eveMap");
      await p.locator("#eveMap").focus();
      check();
    };
    const go = async (n) => {
      await map();
      await p
        .locator('#content [data-act="eveGo:' + n + '"]:visible')
        .first()
        .click();
      if (n !== 6) await see("#eveMeters");
      else await waitText("#place b", "牵灯傀师");
    };
    const walk = async (...dirs) => {
      // Each tap on the paused street map moves its marker by 74 cm.
      await map();
      for (const dir of dirs) await press("Arrow" + dir);
      assert.match(await read("#evePlanHint"), /米/);
      await press("Enter");
      await p.locator("#veil").waitFor({ state: "hidden" });
    };
    async function fight(until) {
      let j = 0,
        last = "",
        start = Date.now();
      await p.keyboard.down("j");
      try {
        for (;;) {
          check();
          assert(Date.now() - start < 404000, "watch took too long");
          const b = await brief();
          const next = b.phase + b.cue.replace(/[0-9. ]+/g, "");
          if (next !== last) {
            log(b.phase, b.cue, b.boss, Math.round(b.hp));
            last = next;
          }
          if (b.done) {
            assert(!until && b.win, "watch ended before victory");
            return;
          }
          if (until && b.phase.includes(until)) return;
          if (b.hp <= 48) await press("f");
          if (b.tie) await press("z");
          await press(["r", "q", "e", "x"][j++ % 4]);
          await p.waitForTimeout(112);
        }
      } finally {
        await p.keyboard.up("j");
      }
    }
    await go(4);
    await snap("north");
    await fight("1/2");
    await go(5);
    await fight("前往");
    await snap("gather");
    // Toggle from third person as well as overhead. A freeze must leave
    // both health values intact even if time advances in the expedition.
    async function portrait(tag, close, save = false) {
      const on = '[aria-pressed="' + close + '"]';
      await press("F3");
      await see("#stillHud");
      const values = () =>
        p.evaluate(() =>
          ["#bossMeter", "#health", "#evePhase"].map((n) => document.querySelector(n).textContent),
        );
      const before = await values();
      await press("Tab");
      await waitText("#stillTitle", "牵灯傀师");
      assert.match(await read("#stillSite"), /月轮/);
      await press("l");
      await waitText("#stillTone", "金辉");
      await snap(tag + "-portrait");
      if (save) {
        const path = await file(p, () => press("f"), tag + "-photo.png");
        const png = fs.readFileSync(path),
          w = png.readUInt32BE(16),
          h = png.readUInt32BE(20);
        assert.equal(png.toString("ascii", 1, 4), "PNG");
        assert(w >= 3300 && h >= 2048 && Math.abs(w / h - size.width / size.height) < 0.002);
        log("photo", w, h);
      }
      await press("h");
      await p.locator("#stillHud").waitFor({ state: "hidden" });
      await p.mouse.move(size.width * 0.51, size.height * 0.5);
      await p.mouse.down();
      await p.mouse.move(size.width * 0.64, size.height * 0.536, { steps: 3 });
      await p.mouse.up();
      await snap(tag + "-orbit");
      await press("h");
      await see("#stillHud");
      await press("r");
      await press("Tab");
      if (!(await read("#stillTitle")).includes("骑士")) await press("Tab");
      await waitText("#stillTitle", "烬誓骑士");
      assert.deepEqual(await values(), before);
      await press(close ? "Escape" : "F3");
      await see("#battleCam" + on);
      await see("#evePhase");
    }
    await go(6);
    await press("Tab");
    await press("F2");
    await see('#battleCam[aria-pressed="true"]');
    await room();
    await snap("first-approach");
    await portrait("approach", true, true);
    await press("F2");
    await see('#battleCam[aria-pressed="false"]');
    const untilCue = async (needle) => {
      await waitText("#place small", needle);
      check();
    };
    // If the 180 ms guard window is seen, use the bound key. A software
    // renderer may present two adjacent simulation instants in one frame.
    log("first", await brief());
    const signal = await p.waitForFunction(() => {
      const text = document.querySelector("#place small").textContent;
      if (text.includes("合环架挡")) return "guard";
      if (text.includes("坠灯")) return "lamp";
      return false;
    });
    if ((await signal.jsonValue()) === "guard") await press("9");
    log("guard", await brief());
    await untilCue("坠灯");
    // The first weight's brake is on the east side of the road. Return
    // west once the brass catches it. Flying weights never select the boss.
    await walk("Right", "Right");
    await p.waitForFunction(() =>
      /压轮|落灯锁定|露出破绽/.test(document.querySelector("#place small").textContent),
    );
    log("brake", await brief());
    await walk("Left", "Left", "Left");
    await untilCue("亮侧");
    log("wheel", await brief());
    await portrait("wheel", false);
    await walk("Right", "Right", "Up");
    await p.keyboard.down("j");
    await press("q");
    await press("r");
    await p.keyboard.up("j");
    await p.waitForFunction(() => /断丝 [123]/.test(document.querySelector("#evePhase").textContent));
    log("cut", await brief());
    await room();
    await snap("sever");
    await fight();
    await snap("victory");
    await act(p, "eveClaim");
    await ready(p);
    const q = await saved(p);
    assert.equal(q.vigil.wins[2][0], 1);
    assert.equal(q.vigil.style, 3);
    assert.equal(q.fights[0].mode, 8);
    assert.equal(q.fights[0].night[0], 2);
    assert(q.fights[0].night[4] >= 1);
    assert.deepEqual(q.wins, s.wins);
    const plan = (a) => a.buildings.map(({ standing, ...v }) => v);
    assert.deepEqual(plan(q), plan(s));
    assert(q.laps > s.laps);
    assert(F.load(JSON.stringify(q), q.time));
    await p.reload();
    await ready(p);
    await press("m");
    await act(p, "eveOpen");
    await act(p, "eveStyle");
    await see('.eve-swatch.on[data-act="eveWear:3"]');
    assert.deepEqual((await saved(p)).vigil, q.vigil);
    await snap("receipt");
    check();
    log("PASS", size, q.fights[0].night, s.laps, q.laps);
  },
  { ...size, timeout: 80000 },
).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
