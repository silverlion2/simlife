"use strict";
// Exercise both entry points with mouse and keyboard. Only the PC clock
// is advanced. Stock, signatures and buildings come from the running game.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const G = require("../../js/frost/grainbook");
const C = require("../../js/frost/civic");
const I = require("../../js/frost/itinerary");
const R = require("../../js/frost/requisition");
const { market } = require("./breadline-run");
const wide = process.argv.includes("--wide"),
  width = wide ? 1536 : 960,
  height = wide ? 864 : 540;
desktop(
  "requisition" + (wide ? "-wide" : ""),
  async ({ open, origin, context, key, ready, shot, saved, check }) => {
    let p, start;
    const press = (k) => p.keyboard.press(k);
    const button = (id) => p.locator('#southHud [data-sq="' + id + '"]:visible').first();
    const use = (id) => button(id).click();
    async function load(g) {
      if (p) await p.close();
      const s = g.s;
      start = s.time = Date.now();
      s.sound = false;
      assert.deepEqual(F.load(JSON.stringify(s), start), s);
      p = await open(context, "empty");
      await p.clock.setFixedTime(start);
      await p.evaluate(
        ({ key, s, mode }) => {
          localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.quality", mode);
        },
        { key, s, mode: wide ? "fine" : "fast" }
      );
      await p.goto(origin);
      await ready(p);
      await p.evaluate(() => {
        const draw = FrostSouth.draw;
        FrostSouth.draw = (v, dt) => {
          draw(v, dt);
          window.requisitionView = v.south;
        };
      });
      await press("F6");
      await p.waitForFunction(() => !!window.requisitionView?.net);
      check();
    }
    const read = () =>
      p.evaluate(() => {
        const d = window.requisitionView,
          g = d.view.game,
          s = g.s;
        const box = document.querySelector("#southHud .sq-cardbox");
        const bad = [];
        if (box) {
          const rect = box.getBoundingClientRect();
          if (rect.top < 0 || rect.bottom > innerHeight + 1) bad.push(["panel", rect.top, rect.bottom]);
          for (const el of box.querySelectorAll(
            "main,header,footer,button,.rq-store,.rq-brief,.rq-eta,.rq-legs li,.rq-hint"
          ))
            if (
              el.scrollWidth > el.clientWidth + 1 ||
              (d.requisition && el.tagName === "MAIN" && el.scrollHeight > el.clientHeight + 1)
            )
              bad.push([
                el.tagName,
                el.className,
                el.clientWidth,
                el.scrollWidth,
                el.clientHeight,
                el.scrollHeight,
              ]);
        }
        return {
          sheet: box?.dataset.name,
          text: box?.innerText,
          status: box?.dataset.status,
          bad,
          due: box?.querySelector("[data-rq-time]")?.textContent,
          route: Frost.route(s),
          stock: s.stock,
          paused: s.paused,
          legs: s.company.itinerary?.legs,
          days: s.civic.day,
          laps: s.laps,
          revision: s.civic.south?.revision,
          batches: d.history.length,
          afford: d.q.afford,
          stamp: d.q.stamp,
          offer: d.works?.pick?.ops,
          pose: d.pose,
        };
      });
    async function record(label, sheet = "supply") {
      check();
      if (sheet === "supply")
        await p.waitForFunction(() => {
          const canvas = document.querySelector(".rq-live canvas");
          return canvas?.dataset.route === String(Frost.route(window.requisitionView.view.game.s));
        });
      const a = await read();
      assert.equal(a.sheet, sheet);
      assert.deepEqual(a.bad, []);
      await shot(p, label);
      return a;
    }
    async function step(ms) {
      await p.clock.setFixedTime(start + ms);
      await p.waitForFunction((t) => window.requisitionView.view.game.s.time >= t, start + ms);
      check();
    }
    const g = market();
    assert(g.setRoute(1));
    g.s.paused = true;
    const bill = B.quote(g.s, B.settlement());
    const plan = R.plan(g, bill.payment);
    assert.equal(plan.status, "send");
    assert.equal(plan.forecast.count, 5);
    await load(g);
    await use("village");
    await press("Enter");
    const quote = await record("short", "confirm");
    assert(!quote.afford);
    assert(await button("build").isDisabled());
    await press("r");
    let a = await record("offer");
    assert.equal(a.status, "send");
    assert.match(a.text, /唤醒并派出/);
    assert.equal(a.due, "00:50");
    assert.equal(a.batches, 1);
    await press("Escape");
    assert.equal((await read()).stamp, quote.stamp);
    assert.equal((await read()).sheet, "confirm");
    assert((await read()).paused);
    await use("supply");
    await press("Enter");
    a = await read();
    assert.equal(a.status, "book");
    assert.deepEqual(a.stock, g.s.stock);
    const sent = await saved(p);
    assert(!sent.paused);
    assert.deepEqual(sent.company.itinerary, I.chart(1, plan.order));
    assert(!sent.civic.south);
    await step(15750);
    a = await record("underway");
    assert.equal(a.laps, 1);
    assert.equal(a.due, "00:35");
    assert.equal(a.legs[0][2], 4);
    await press("Enter");
    assert.equal((await read()).sheet, "supply");
    await step(49999);
    a = await read();
    assert.equal(a.status, "book");
    assert.equal(a.laps, 4);
    assert(!a.afford);
    assert.equal(a.due, "00:01");
    await step(50000);
    a = await record("delivered");
    assert.equal(a.route, 1);
    assert(!a.legs);
    assert.equal(a.status, "ready");
    assert.equal(a.stamp, quote.stamp);
    assert(a.afford);
    assert(!a.revision);
    assert.deepEqual(a.stock, plan.forecast.stock);
    await press("Enter");
    assert.equal((await read()).sheet, "confirm");
    assert(await button("build").isEnabled());
    assert.deepEqual((await read()).stock, a.stock);
    await use("build");
    const built = await saved(p);
    assert.deepEqual(
      built.stock,
      plan.forecast.stock.map((v, i) => v - bill.payment[i])
    );
    assert.equal(built.civic.south.revision, 1);
    assert.deepEqual(built.civic.south.tiles, bill.tiles);
    await p.reload();
    await ready(p);
    assert.deepEqual((await saved(p)).civic.south, built.civic.south);
    assert.deepEqual((await saved(p)).stock, built.stock);
    console.log(
      "Real-time delivery, stored itinerary, exact last battle, separate construction and reload checked"
    );
    const poor = market();
    assert(C.develop(poor, B.quote(poor.s, G.site(poor.s))));
    assert(poor.setRoute(1));
    await load(poor);
    await press("i");
    const offer = await record("improve", "works");
    assert(await button("worksUse").isDisabled());
    await use("supply");
    a = await record("improve-path");
    assert.equal(a.due, "00:10");
    await use("supplySend");
    await step(10000);
    a = await read();
    assert.equal(a.status, "ready");
    assert.equal(a.revision, poor.s.civic.south.revision);
    assert.equal(a.batches, 0);
    await press("r");
    a = await read();
    assert.equal(a.sheet, "works");
    assert.deepEqual(a.offer, offer.offer);
    assert.deepEqual(a.pose, offer.pose);
    assert(await button("worksUse").isEnabled());
    await press("Enter");
    a = await read();
    assert.equal(a.batches, 1);
    await press("Control+z");
    assert.equal((await read()).batches, 0);
    assert.deepEqual((await saved(p)).civic.south, poor.s.civic.south);
    console.log("Preserved the proposal across an expedition, reviewed and undid it without spending");
    const book = market();
    assert(
      I.sign(book, 1, [
        [3, 2],
        [2, 3],
        [0, 1],
      ])
    );
    book.s.paused = true;
    await load(book);
    await use("village");
    await press("Enter");
    await press("r");
    a = await record("existing");
    assert.equal(a.status, "book");
    assert.equal(a.due, "02:10");
    assert.match(a.text, /唤醒小队/);
    await press("Enter");
    let current = await saved(p);
    assert(!current.paused);
    assert.deepEqual(current.company.itinerary, book.s.company.itinerary);
    await step(24600);
    a = await read();
    assert.equal(a.route, 2);
    assert.equal(a.laps, 2);
    assert.equal(a.due, "01:46");
    await press("F6");
    assert.equal((await read()).sheet, "confirm");
    await press("Escape");
    assert.equal((await read()).batches, 1);
    check();
    console.log(
      "PASS PC supply",
      width,
      height,
      "active route, rest, automatic return, four-leg itinerary"
    );
  },
  { width, height }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
