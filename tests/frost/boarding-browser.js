"use strict";
// Normal port and deck input from a real mooring. Every cue after boot
// comes from the visible HUD. No in-process scene controls or clock skips.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const PC = require("../../js/frost/desktop");
const B = require("../../js/frost/boarding");
const F = require("../../js/frost/model");
const Sail = require("./seafarer");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const complete = process.argv.includes("--victory");
const ultra = process.argv.includes("--ultra");
const quick = process.argv.includes("--framing");
const dpi = process.argv.includes("--hidpi") ? 2 : 1;
const size = ultra
  ? { width: 1680, height: 720 }
  : wide
    ? { width: 1440, height: 900 }
    : { width: 960, height: 600 };
const tag = "boarding-" + (ultra ? "ultra" : wide ? "wide" : "compact") + (dpi > 1 ? "-hidpi" : "");
desktop(
  tag,
  async ({ open, origin, key, check, ready, shot, saved, file, act }) => {
    const { g } = Sail.career({ keys: true, step: 16 });
    const s = g.s;
    assert.equal(s.pilot.moored.rank, 1);
    assert.equal(s.pilot.wins[6][0], 0);
    const pc = PC.fresh();
    pc.focus = 2;
    assert(PC.assign(pc, 6, "Digit9"));
    const p = await open(undefined, "empty");
    const start = Date.now();
    const log = (...msg) => console.log(((Date.now() - start) / 1000).toFixed(1), ...msg);
    p.on("pageerror", (e) => console.warn(e.stack));
    const press = (k) => p.keyboard.press(k);
    const snap = (n) => shot(p, n);
    const bounds = async () => {
      const rects = await p.evaluate(() => {
        const controls = [
          "#place",
          "#combatCameras",
          "#focusFoe",
          "#martial",
          "#signal",
          "#notice:not(:empty)",
        ];
        return controls
          .map((q) => {
            const a = document.querySelector(q);
            if (!a?.getClientRects().length) return;
            const { left, top, right, bottom } = a.getBoundingClientRect();
            return { q, left, top, right, bottom };
          })
          .filter(Boolean);
      });
      for (const [i, a] of rects.entries()) {
        assert(
          a.left >= -1 && a.top >= -1 && a.right <= size.width + 1 && a.bottom <= size.height + 1,
          a.q + " out of viewport",
        );
        for (const b of rects.slice(i + 1))
          assert(
            a.left >= b.right - 1 || b.left >= a.right - 1 || a.top >= b.bottom - 1 || b.top >= a.bottom - 1,
            a.q + " covers " + b.q,
          );
      }
    };
    const visible = (q) => p.locator(q).first().waitFor({ state: "visible" });
    const hidden = (q) => p.locator(q).first().waitFor({ state: "hidden" });
    const text = (q) => p.locator(q).first().textContent();
    const until = (q, re) =>
      p.waitForFunction(
        ([q, re]) => {
          const el = document.querySelector(q);
          return !!el?.getClientRects().length && new RegExp(re).test(el.textContent);
        },
        [q, re.source],
      );
    const cue = (re) => until("#place small", re);
    const camera = (close) => visible('#battleCam[aria-pressed="' + close + '"]');
    await p.evaluate(
      ({ s, key, pc, wide }) => {
        s.time = Date.now();
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.pc.v1", JSON.stringify(pc));
        localStorage.setItem("frost.quality", wide ? "auto" : "fast");
      },
      { s, key, pc, wide },
    );
    await p.goto(origin);
    await ready(p);
    assert.equal(await p.evaluate(() => devicePixelRatio), dpi);
    if (dpi > 1) {
      await press("F11");
      await p.waitForFunction(() => !!document.fullscreenElement);
    }
    async function board(button) {
      await press("x");
      const q = '#pilotDesk [data-sail="board"]';
      await visible(q);
      assert.match(await text("#pilotDesk .pl-ledger"), /冻洋上的白旗/);
      if (button) await p.locator(q).click();
      else await press("Enter");
      await hidden("#pilotDesk");
      await ready(p);
      await until("#place b", /霍岑/);
      await visible("#bossMeter");
      assert.deepEqual((await saved(p)).pilot.moored, s.pilot.moored);
      check();
    }
    const snapshot = () =>
      p.evaluate(() => {
        const text = (q) => document.querySelector(q).textContent;
        return {
          hp: text("#health"),
          boss: text("#bossMeter span"),
          target: text("#focusFoe"),
          clock: text("#beat"),
          note: text("#place small"),
        };
      });
    async function portrait(mark, close, exportPrint = false) {
      await press("F3");
      await visible("#stillHud");
      const old = await snapshot();
      log("frozen", mark, old.note, old.clock, old.hp, old.boss);
      assert.match(await text("#stillSite"), /冻洋上的白旗 · 沉锚号/);
      assert.match(await text("#stillTitle"), /骑士/);
      await press("Tab");
      assert.equal(await text("#stillTitle"), B.names[0]);
      await snap(mark + "-captain");
      await press("l");
      await until("#stillTone", /金辉/);
      if (exportPrint) {
        const image = await file(p, () => press("f"), mark + "-print.png");
        const raw = fs.readFileSync(image),
          w = raw.readUInt32BE(16),
          h = raw.readUInt32BE(20);
        assert.equal(raw.toString("ascii", 1, 4), "PNG");
        assert(w >= 3300 && h >= (ultra ? 1550 : 2048) && Math.abs(w / h - size.width / size.height) < 0.003);
        log("export", w, h);
      }
      await press("h");
      await hidden("#stillHud");
      await press("=");
      await press("=");
      await p.mouse.move(size.width * 0.52, size.height * 0.5);
      await p.mouse.down();
      await p.mouse.move(size.width * 0.405, size.height * 0.506, { steps: 3 });
      await p.mouse.up();
      await snap(mark + "-detail");
      await press("h");
      await visible("#stillHud");
      await press("r");
      await press("Tab");
      assert.equal(await text("#stillTitle"), B.names[1]);
      await snap(mark + "-gunner");
      await press("l");
      await until("#stillTone", /月蓝/);
      await press("h");
      await hidden("#stillHud");
      await press("=");
      await press("=");
      await snap(mark + "-moon");
      await press("h");
      await press("Tab");
      if (!(await text("#stillTitle")).includes("骑士")) await press("Tab");
      assert.match(await text("#stillTitle"), /骑士/);
      assert.deepEqual(await snapshot(), old, "shutter advanced the duel");
      await press(close ? "Escape" : "F3");
      await hidden("#stillHud");
      await camera(close);
      await visible("#bossMeter");
      check();
    }
    async function engage(win) {
      let n = 0,
        previous = "";
      const began = Date.now();
      await p.mouse.move(4, 4);
      await p.keyboard.down("j");
      try {
        for (;;) {
          check();
          assert(Date.now() - began < 660000, "boarding stalled");
          const row = await p.evaluate(() => {
            const at = (q) => document.querySelector(q);
            const seen = (q) => !!at(q)?.getClientRects().length;
            return {
              hp: parseFloat(at("#health i").style.width),
              cue: at("#place small").textContent,
              beat: seen("#beat") ? at("#beat").textContent : "",
              boss: +at("#bossMeter").getAttribute("aria-valuenow"),
              max: +at("#bossMeter").getAttribute("aria-valuemax"),
              folded: at("#bossMeter").classList.contains("rage"),
              done: seen(".gang-record"),
              won: seen(".gang-haul"),
            };
          });
          const now = row.cue.replace(/[0-9. ]+/g, "");
          if (previous !== now) {
            log(row.cue, Math.round(row.hp), row.boss, row.beat);
            previous = now;
          }
          if (row.done) {
            assert(row.won, "boarding failed");
            return;
          }
          if (!win && row.boss < row.max && row.boss > 0) return;
          if (row.hp <= 49) await press("f");
          if (row.beat.includes("架反")) await press("9");
          else {
            if (row.hp <= 77 && n % 4 === 0) await press("x");
            await press(["r", "e", "q"][n++ % 3]);
          }
          await p.waitForTimeout(100);
        }
      } finally {
        await p.keyboard.up("j");
      }
    }
    await board(true);
    log("aboard", await snapshot());
    await press("Tab");
    await press("F2");
    await camera(true);
    await until("#focusFoe", /霍岑/);
    await bounds();
    log("closing", await snapshot());
    await cue(/直钩|钩路已定|铁钩拖拽|撞肩|扫舷锚|锚钩卡死|铁索缠柱|借桅冲舷|倒卷钩/);
    if (quick) {
      await snap("windup");
      await press("F3");
      await visible("#stillHud");
      await press("Tab");
      assert.equal(await text("#stillTitle"), B.names[0]);
      await snap("captain");
      await press("Tab");
      assert.equal(await text("#stillTitle"), B.names[1]);
      await snap("gunner");
      await press("Escape");
      await hidden("#stillHud");
      await camera(true);
      await press("F2");
      await camera(false);
      await bounds();
      await snap("overhead");
      if (dpi > 1) {
        await press("F11");
        await p.waitForFunction(() => !document.fullscreenElement);
      }
      log("PASS", size, "dpi", dpi);
      return;
    }
    await portrait("hook", true, true);
    await snap("chase");
    await press("F2");
    await camera(false);
    await cue(/炮线锁定|铁弹来袭|铁弹入线|诱舰长/);
    await snap("swivel");
    await portrait("battery", false);
    await press("F2");
    await camera(true);
    await press("Tab");
    await until("#focusFoe", /瑟尔/);
    await press("Tab");
    await until("#focusFoe", /霍岑/);
    await bounds();
    await snap("tracking");
    await engage(complete);
    if (complete) {
      await snap("return");
      await act(p, "home");
    } else {
      await snap("contact");
      await press("m");
      await visible("#gangSheet");
      await act(p, "deckLeave");
      await act(p, "home");
    }
    await ready(p);
    const q = await saved(p);
    assert.deepEqual(q.wins, s.wins);
    assert.equal(q.pilot.wins[6][0], +complete);
    assert.deepEqual(q.pilot.moored, complete ? null : s.pilot.moored);
    assert(F.load(JSON.stringify(q), q.time));
    if (!complete) {
      await board(false);
      await camera(true);
      await snap("rejoin");
    }
    log("PASS", size, complete ? "victory" : "mooring preserved");
    check();
  },
  { ...size, deviceScaleFactor: dpi, timeout: 145000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
