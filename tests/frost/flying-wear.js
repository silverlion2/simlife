"use strict";
const assert = require("node:assert/strict");
// Pause on the game tick that actually releases an arrow. A timed
// Playwright key press alone can miss that tick on a software renderer.
// No equipment, contacts or damage are edited after loading the profile.
const A = require("../../js/frost/arsenal");
const F = require("../../js/frost/model");
const desktop = require("./pc-fixture");
desktop(
  "flying-wear",
  async ({ context, check, origin, key, open, act, ready, shot, saved }) => {
    const s = F.initial(0);
    const g = new F.World(s);
    s.bag.push(A.styled(s.equip[0], 2, 0));
    assert(A.refit(g, 0, 3, 1));
    s.time = Date.now();
    s.sound = false;
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
    const p = await open(context, "empty");
    await p.evaluate(
      ({ key, s }) => {
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", "fast");
      },
      { key, s },
    );
    await p.goto(origin);
    await ready(p);
    const input = (k) => p.keyboard.press(k);
    const wear = p.locator('[data-act="wear:0"]');
    const item = p.locator('[data-act="lockItem:0"]');
    const enter = async () => {
      await input("i");
      await p.waitForSelector('#window[data-page="bag"]');
      if (!(await wear.isVisible())) await act(p, "tab:1");
      await wear.waitFor();
    };
    await p.waitForSelector("#smith");
    for (const width of [960, 1366, 1920, 2560]) {
      await p.setViewportSize({ width, height: Math.floor((width * 9) / 16) });
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const boxes = await p.evaluate(() => {
        const ids = ["#ribbon", "#objective", "#smith", "#enter", "#hail", "#postSign"];
        const seen = [];
        for (const id of ids) {
          const el = document.querySelector(id);
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height) continue;
          for (const [key, x, y, w, h] of seen) {
            if (b.top < y + h && b.bottom > y && b.left < x + w && b.right > x)
              throw Error("overlap " + id + " " + key);
          }
          if (!el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
            throw Error("covered " + id);
          seen.push([id, ...[b.x, b.y, b.width, b.height].map((a) => Math.round(a))]);
        }
        for (const key of ["#ribbon", "#objective", "#smith", "#enter"]) {
          if (!seen.some((row) => row[0] === key)) throw Error("missing " + key);
        }
        return seen;
      });
      console.log("Dock", width, boxes.map((x) => x.slice(0, 3).join(":")).join(", "));
      if (width <= 1366) await shot(p, "quay-" + width);
    }
    await p.setViewportSize({ width: 960, height: 540 });
    await p.locator("#ribbon").click();
    await p.waitForSelector('#window[data-page="fieldbook"]');
    await input("Escape");
    await p.waitForSelector("#window", { state: "hidden" });
    await p.locator("#smith").click();
    await p.waitForSelector('#window[data-page="forge"]');
    await input("Escape");
    await p.waitForSelector("#window", { state: "hidden" });
    await p.locator("#enter").click();
    await act(p, "enter:0");
    await ready(p);
    await p.waitForSelector("#hud:not([inert]) #return");
    // Observe a real shot. Press the existing bag key when an arrow leaves
    // the string. Rendering and the simulation continue at their own rate.
    await p.evaluate(() => {
      const advance = Frost.World.prototype.step;
      Frost.World.prototype.step = function (...args) {
        const result = advance.apply(this, args);
        if (!this.town && this.art.volley.flying.length && !window.taken) {
          window.taken = { fly: this.art.volley.flying.length, n: this.s.bag.length };
          window.busy = () => FrostKits.wearBlock(this, 0);
          queueMicrotask(() => {
            for (const type of ["keydown", "keyup"])
              document.body.dispatchEvent(
                new KeyboardEvent(type, { key: "i", code: "KeyI", bubbles: true, cancelable: true }),
              );
          });
        }
        return result;
      };
    });
    await p.keyboard.down("j");
    try {
      await p.waitForFunction(() => window.taken?.fly, null, { timeout: 120000 });
    } finally {
      await p.keyboard.up("j");
    }
    await p.waitForSelector('#window[data-page="bag"]');
    if (!(await wear.isVisible())) await act(p, "tab:1");
    await wear.waitFor();
    console.log("Busy", await p.evaluate(() => [taken, busy()]));
    assert(await wear.isDisabled());
    const note = p.locator(".kit-safe").filter({ hasText: /攻击结算/ });
    await note.waitFor();
    await note.scrollIntoViewIfNeeded();
    await shot(p, "locked");
    await item.click();
    await p.waitForFunction(() =>
      document.querySelector('[data-act="lockItem:0"]')?.textContent.includes("解锁"),
    );
    assert(await wear.isDisabled());
    assert.deepEqual((await saved(p)).equip[0], s.equip[0]);
    await input("Escape");
    await p.waitForSelector("#window", { state: "hidden" });
    await p.waitForFunction(() => !window.busy());
    await enter();
    assert(await wear.isEnabled());
    await shot(p, "released");
    await wear.click();
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).equip[0].imprint.skin === 2, key);
    await input("Escape");
    const fresh = await saved(p);
    assert.equal(fresh.equip[0].imprint.skin, 2);
    assert.equal(fresh.bag[0].imprint.skin, 3);
    assert.equal(fresh.bag.length, 1);
    check();
    console.log("Verified direct access, attack lock and post-impact swap");
  },
  { width: 960, height: 540, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
