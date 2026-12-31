"use strict";
// Run against a bundled desktop build, or pass --source for the live manifest.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const G = require("../../js/frost/grainbook");
const P = require("../../js/frost/quaypatterns");
const { market } = require("./breadline-run");
const a = B.index;
const wide = process.argv.includes("--wide"),
  width = wide ? 1600 : 960,
  height = wide ? 900 : 600;
function town(ops) {
  const s = F.initial(Date.now()),
    g = new F.World(s);
  s.stock.fill(900);
  assert(C.develop(g, B.quote(s, ops)));
  return s;
}
function busy() {
  const ops = [
    ...B.avenue(8, 0, 8, 10),
    ...B.avenue(2, 2, 14, 2),
    ...B.avenue(2, 6, 14, 6),
    ...B.avenue(2, 10, 14, 10),
  ];
  for (const y of [1, 5, 9])
    for (const x of [3, 4, 5, 6, 10, 11, 12, 13]) ops.push(B.place(a(x, y), 1, 0, (x + y) % 6));
  for (const y of [3, 7, 11])
    for (const x of [5, 7, 9, 11]) ops.push(B.place(a(x, y), x === 5 ? 3 : x === 9 ? 2 : 10));
  ops.push(B.place(a(15, 4), 1));
  const s = town(ops);
  C.advance(s, 0, 38, true);
  return s;
}
desktop(
  "quay-works" + (wide ? "-wide" : ""),
  async ({ origin, open, context, key, saved, ready, shot, check }) => {
    let p;
    async function load(s) {
      if (p) await p.close();
      s.time = Date.now();
      s.sound = false;
      assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
      p = await open(context, "empty");
      await p.clock.setFixedTime(s.time);
      await p.evaluate(
        ({ s, key, quality }) => {
          localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.quality", quality);
        },
        { s, key, quality: wide ? "fine" : "fast" }
      );
      await p.goto(origin);
      await ready(p);
      await p.evaluate(() => {
        const draw = FrostSouth.draw;
        FrostSouth.draw = (v, dt) => {
          draw(v, dt);
          window.worksView = v.south;
        };
      });
      await p.keyboard.press("F6");
      await p.waitForFunction(() => !!window.worksView?.net);
      check();
    }
    const press = (k) => p.keyboard.press(k);
    const use = (act) =>
      p
        .locator('#southHud [data-sq="' + act + '"]:visible')
        .first()
        .click();
    const read = () =>
      p.evaluate(() => {
        const d = window.worksView,
          w = d.works,
          o = w?.pick,
          fail = [];
        const box = document.querySelector('#southHud [data-name="works"]');
        const week = document.getElementById("sqWorkWeek");
        if (box) {
          const rect = box.getBoundingClientRect();
          if (!week) throw Error("Missing meal forecast");
          const strip = week.getBoundingClientRect(),
            top = document.querySelector(".sq-top").getBoundingClientRect().bottom;
          if (strip.left < rect.right + 2 || strip.bottom > innerHeight || strip.right > innerWidth)
            fail.push(["week", strip.left, strip.bottom, strip.right]);
          for (const el of [
            week,
            ...week.querySelectorAll("td,th,small,.sq-works-sum,.sq-works-explainer"),
          ])
            if (el.scrollWidth > el.clientWidth + 2)
              fail.push(["week width", el.className, el.scrollWidth, el.clientWidth]);
          for (const el of box.querySelectorAll(
            "main,header,footer,.sq-works-price,.sq-works-name,.sq-pair,button"
          )) {
            if (el.scrollWidth > el.clientWidth + 2)
              fail.push([el.className, el.scrollWidth, el.clientWidth]);
          }
          if (rect.bottom > innerHeight + 1 || rect.top < 0) fail.push(["panel", rect.top, rect.bottom]);
          const plots = new Set([
            ...FrostBorough.ground.filter((i) => d.net.cells[i]),
            ...(o?.marks || []),
          ]);
          for (const i of plots) {
            const f = FrostBorough.point(i),
              half = FrostBorough.cell / 2;
            for (const dx of [-half, half])
              for (const dz of [-half, half]) {
                const q = Art.survey.project(d, f.x + dx, f.z + dz);
                if (q.x < rect.right || q.x >= innerWidth || q.y < top || q.y >= strip.top)
                  fail.push(["hidden lot", i, q.x, q.y, strip.top]);
              }
          }
        }
        return {
          mode: d.dialog,
          batches: d.history.length,
          changed: d.q.changed,
          served: d.future.south.last.served,
          payment: d.q.payment,
          stamp: d.q.stamp,
          pose: d.pose,
          pause: FrostSouth.designing(d),
          kind: o?.kind,
          offers: w?.report.offers.length,
          index: w?.index,
          after: o?.after.served,
          bill: o?.payment,
          gain: o?.homes.map(FrostBorough.address),
          disabled: box?.querySelector('[data-sq="worksUse"]')?.disabled,
          text: box?.innerText,
          week: week?.innerText,
          meals:
            week &&
            [...week.querySelectorAll("tbody tr")].map((row) =>
              [...row.querySelectorAll("td")].map((cell) => Number(cell.textContent))
            ),
          fail,
        };
      });
    async function record(label) {
      await p.mouse.move(5, 5);
      const r = await read();
      assert.deepEqual(r.fail, []);
      console.log(label, r.kind, r.batches, r.payment, r.bill, r.gain);
      await shot(p, label);
      return r;
    }
    if (!wide) {
      const empty = F.initial(Date.now());
      await load(empty);
      const before = await read();
      await use("works");
      const first = await record("bridgehead");
      assert(first.mode === "works" && first.kind === "start" && first.pause);
      assert.equal(first.after, 2);
      assert.deepEqual(first.meals, [Array(7).fill(0), Array(7).fill(2)]);
      assert.equal(first.batches, 0);
      await press("Escape");
      assert.deepEqual((await read()).pose, before.pose);
      assert(!(await read()).pause);
      await press("i");
      await press("Enter");
      assert.equal((await read()).batches, 1);
      assert(!(await saved(p)).civic.south);
      await press("Control+z");
      assert(!(await read()).changed);

      const poor = market();
      assert(C.develop(poor, B.quote(poor.s, G.site(poor.s))));
      await load(poor.s);
      await press("i");
      const preview = await record("treasury");
      assert(preview.disabled);
      assert.match(preview.text, /全图尚缺/);
      assert.match(preview.text, /木 4/);
      await press("Enter");
      assert.equal((await read()).batches, 0);
      await press("Escape");
      assert.equal((await read()).mode, "");
      assert.deepEqual((await saved(p)).stock, poor.s.stock);
    }
    const s = town([
      ...B.settlement(),
      B.place(a(12, 9), 1),
      B.place(a(8, 2), 17),
      { op: "finish", at: a(8, 2), k: 17, ...P.prime("street", 1) },
      { op: "rise", at: a(8, 3) },
    ]);
    C.advance(s, 0, 5, true);
    await load(s);
    await use("works");
    const offer = await record("connection");
    assert.equal(offer.kind, "join");
    assert.equal(offer.after, 3);
    assert.deepEqual(offer.gain, ["M10"]);
    assert.deepEqual(offer.bill, [7, 3, 0, 0, 10]);
    await use("worksStep:1");
    const basic = await read();
    assert.equal(basic.kind, "road");
    await press("ArrowLeft");
    assert.equal((await read()).kind, "join");
    await press("ArrowRight");
    await use("worksUse");
    const road = await read();
    assert.equal(road.mode, "");
    assert.equal(road.batches, 1);
    assert.equal(road.served, 2);
    assert.deepEqual(road.payment, [7, 0, 0, 0, 7]);
    await press("i");
    const stone = await record("paving");
    assert.equal(stone.kind, "pave");
    assert.equal(stone.after, 3);
    assert.match(stone.text, /全图实付/);
    assert.deepEqual(stone.bill, offer.bill);
    await press("Enter");
    const both = await read();
    assert.equal(both.batches, 2);
    assert.equal(both.served, 3);
    await press("Control+z");
    assert.equal((await read()).stamp, road.stamp);
    await press("Control+y");
    assert.equal((await read()).stamp, both.stamp);
    await press("Enter");
    assert.equal((await read()).mode, "confirm");
    await press("Escape");
    assert.equal((await read()).stamp, both.stamp);
    assert.deepEqual((await saved(p)).stock, s.stock);
    await press("Enter");
    await use("build");
    await p.waitForFunction(() => window.worksView.history.length === 0);
    const next = await saved(p);
    assert.deepEqual(
      next.stock,
      s.stock.map((n, i) => n - offer.bill[i])
    );
    assert.equal(next.civic.south.tiles.find((t) => t.at === a(8, 2)).craft, P.prime("street", 1).craft);
    assert.deepEqual(F.load(JSON.stringify(next), next.time), next);
    await press("i");
    assert.equal((await read()).offers, 0);
    assert.equal((await record("settled")).meals.length, 1);

    const big = busy();
    await load(big);
    await press("i");
    const large = await record("neighborhood");
    assert(large.offers >= 3);
    for (let i = 0; i < large.offers; i++) {
      await press("ArrowRight");
      const r = await read();
      assert.deepEqual(r.fail, []);
      if (i === 0) {
        const supply = await record("supply");
        assert.deepEqual(supply.meals, [Array(7).fill(0), [3, 3, 3, 0, 0, 0, 0]]);
        assert.match(supply.week, /第4夜.*面包窑缺小麦/);
        assert.equal(supply.after, 1, "three meals, but only one house has both food and water");
      }
    }
    assert.equal((await read()).index, 0);
    await press("Enter");
    assert.equal((await read()).batches, 1);
    await press("i");
    assert((await read()).offers);
    await press("Escape");
    await press("Control+z");
    assert(!(await read()).changed);
    assert.deepEqual((await saved(p)).stock, big.stock);
    check();
    console.log("PASS F6 improvements", width, height, "draft layers, cost, undo and settlement");
  },
  { width, height }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
