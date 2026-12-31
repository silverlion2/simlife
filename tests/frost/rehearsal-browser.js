"use strict";
// Drive the real gate. The reference run never reads an internal object
// from the browser; it starts from the player's regular save on disk.
const assert = require("node:assert/strict");
const R = require("../../js/frost/rehearsal");
const S = require("../../js/frost/sorties");
const P = require("./homecoming");
const desktop = require("./pc-fixture");
const wide = process.argv.includes("--wide");
const size = wide ? { width: 1536, height: 864 } : { width: 960, height: 540 };
desktop(
  "rehearsal" + (wide ? "-wide" : ""),
  async ({ origin, open, ready, key, act, saved, shot, check }) => {
    let p;
    const press = (k) => p.keyboard.press(k);
    const hit = (k) => act(p, k);
    const wait = (q) => p.waitForSelector(q, { timeout: 120000 });
    const cfg = () => p.evaluate(() => JSON.parse(localStorage.getItem("frost.pc.v1.tactics")));
    const which = async () =>
      Number((await p.getAttribute(".rh-line[aria-pressed=true]", "data-act")).split(":")[1]);
    const stock = (s) => [
      s.equip,
      s.bag,
      s.kits,
      s.wins,
      s.fights,
      s.level,
      s.sigil,
      s.talents,
      s.civic.packed,
    ];
    async function boot(s) {
      if (p) await p.close();
      if (s) s.time = Date.now();
      p = await open(undefined, "empty");
      await p.evaluate(
        ({ key, s }) => {
          localStorage.setItem("frost.quality", "fast");
          localStorage.setItem("frost.tutorial", "true");
          localStorage.removeItem("frost.pc.v1.tactics");
          if (s) localStorage.setItem(key, JSON.stringify(s));
          else localStorage.removeItem(key);
        },
        { key, s }
      );
      await p.goto(origin);
      await ready(p);
      await press("m");
      await wait(".cross-board");
      return saved(p);
    }
    async function fit(label) {
      const bad = await p.evaluate(() => {
        const root = document.querySelector("#content");
        const err = [];
        if (root.scrollWidth > root.clientWidth + 1 || root.scrollHeight > root.clientHeight + 1)
          err.push(["panel", root.clientHeight, root.scrollHeight]);
        for (const e of root.querySelectorAll(
          "button,.ab-orders p,.ab-help,.rh-line span,.rh-range,.rh-aim,.sr-door"
        )) {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (
            r.left < -0.2 ||
            r.top < -0.2 ||
            r.right > innerWidth + 0.2 ||
            r.bottom > innerHeight + 0.2 ||
            e.scrollWidth > e.clientWidth + 2 ||
            e.scrollHeight > e.clientHeight + 2 ||
            (e.matches("button:enabled") &&
              !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          )
            err.push([
              e.dataset.act || e.className,
              r.toJSON(),
              e.scrollHeight - e.clientHeight,
              e.scrollWidth - e.clientWidth,
            ]);
        }
        return err;
      });
      await shot(p, label);
      assert.deepEqual(bad, [], JSON.stringify(bad));
    }
    const done = '.rh-test[data-state="ready"]';
    const panel = ".ab-gates";
    async function verify(s, zone, rank, seek, options) {
      const g = P.run(2, structuredClone(s));
      g.s.kindling.follow = seek;
      const state = R.start(g, S.offer(g, zone, rank), options);
      assert(R.step(state, Infinity));
      assert.equal(state.failed, false);
      await wait(done);
      assert.equal(await which(), state.choice);
      const rows = await p.locator("button.rh-line").evaluateAll((els) =>
        els.map((e) => ({
          text: Array.from(e.children).map((x) => x.textContent.trim()),
          titles: e.title.split("\n"),
        }))
      );
      assert.equal(rows.length, 4);
      for (const [i, a] of state.rows.entries()) {
        const info = rows[i];
        assert.equal(info.text[1], a.wins + " / " + (state.light ? a.lit : 5));
        assert.equal(info.text[2], a.ms ? (a.ms / 1000).toFixed(2) + " 秒" : "—");
        assert.equal(info.text[3], (a.life / 10).toFixed(1) + "%");
        assert.equal(info.text[4], a.bottles + " 瓶");
        assert.equal(info.titles.length, 5);
        for (const [n, rec] of a.samples.entries())
          if (rec.win) assert(info.titles[n].includes((rec.ms / 1000).toFixed(2) + " 秒"));
      }
      assert.deepEqual(stock(await saved(p)), stock(s));
      assert.equal(await cfg(), null);
      return state;
    }
    const fresh = await boot();
    await press("y");
    await wait(panel);
    await fit("door");
    await press("c");
    await press("Escape");
    await wait(panel);
    assert(!(await p.locator(".rh-test").count()));
    assert.deepEqual(stock(await saved(p)), stock(fresh));
    assert.equal(await cfg(), null);
    await hit("abTry");
    const a = await verify(fresh, 0, 1, true, {});
    await fit("fast");
    await press("ArrowRight");
    assert(R.select(a, 1));
    assert.equal(await which(), a.choice);
    await fit("care");
    await hit("abAim:2");
    assert(R.select(a, 2));
    assert.equal(await which(), a.choice);
    assert.match(await p.innerText(".rh-head"), /最长用时/);
    assert.deepEqual(
      await p.locator("button.rh-line span:nth-child(3)").allTextContents(),
      a.rows.map((q) => (q.slow / 1000).toFixed(2) + " 秒")
    );
    await fit("tail");
    await press("4");
    assert.equal(await which(), 3);
    await press("Escape");
    await wait('[data-act="abMode:0"][aria-pressed="true"]');
    assert.equal(await cfg(), null);
    await press("c");
    await wait(done);
    await press("ArrowRight");
    await press("y");
    await wait(panel);
    assert(R.select(a, 1));
    await wait('[data-act="abMode:' + a.choice + '"][aria-pressed="true"]');
    assert.deepEqual(stock(await saved(p)), stock(fresh));
    assert.equal(await cfg(), null);
    const v = P.voyage(3);
    v.home();
    const old = await boot(v.s);
    await hit("rank:1");
    await hit("kindling:1");
    await press("y");
    await hit("abZone:2");
    await hit("abPot:0");
    await press("r");
    await press("3");
    await hit("abQuality:3");
    await hit("abSlot:8");
    await press("r");
    await fit("plan");
    await press("c");
    const b = await verify(old, 2, 2, false, { medicine: 0 });
    await fit("veteran");
    await press("F7");
    await ready(p);
    await wait('#autoBattle[aria-pressed="true"]');
    assert.equal((await cfg()).mode, b.choice);
    assert.equal((await cfg()).medicine, 0);
    assert((await p.innerText("#battlePlan b")).includes("1/3"));
    await wait("#srReceipt");
    if ((await p.getAttribute("#srReceipt", "data-reason")) === "wait") await press("F7");
    const latest = await saved(p);
    const rec = latest.fights[0];
    assert.equal(rec.zone, 2);
    assert.equal(rec.tier, 2);
    assert.equal(rec.result, 1);
    assert.equal(rec.orders.ms[b.choice], rec.ms);
    assert.equal(rec.orders.potions, 0);
    assert.equal(latest.wins[2], old.wins[2] + 1);
    await shot(p, "first");
    check();
    console.log("PASS four orders x five shared seeds, cancel, commit, party and live gate", size, rec.ms);
  },
  size
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
