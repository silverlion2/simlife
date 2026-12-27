"use strict";
const desktop = require("./pc-fixture");
const assert = require("node:assert/strict");

desktop(
  "threshold",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    await p.setViewportSize({ width: 1280, height: 720 });
    const progress = await p.evaluate(async () => {
      const $ = (s) => document.querySelector(s),
        progress = FrostThreshold.progress($("#loading"));
      const results = [];
      const watch = (run) => (n) => {
        run(n);
        results.push([
          $("#loading small").textContent,
          Number($("#loading .voyage").style.getPropertyValue("--seen")),
        ]);
      };
      await Promise.all([Art.ready(watch(progress.town)), Expedition.ready(watch(progress.road))]);
      await document.fonts.ready;
      return results;
    });
    assert.equal(progress.length, 25);
    assert.match(progress.at(-1)[0], /25 \/ 25/);
    assert.equal(progress.at(-1)[1], 1);
    assert(progress.every((x, i) => !i || x[1] >= progress[i - 1][1]));
    await shot(p, "decoding");
    const n = await p.evaluate(() => {
      const el = document.querySelector("#transition");
      document.querySelector("#loading").hidden = true;
      const s = Frost.initial(0);
      const cases = [
        ...[0, 1, 2].flatMap((zone) =>
          [true, false].map((k) => [{ zone, kindling: k }, Frost.zones[zone].name]),
        ),
        [
          { zone: 1, kindling: true },
          Frost.zones[1].name,
          { garrison: { pending: true, count: 4, total: 8 } },
        ],
        [{ zone: -1, town: true }, "霜港城"],
        [{ zone: -1, town: true }, "城建规划", { build: true }],
        [{ zone: -1, town: true }, "南岸　·　极光与钟声", { build: true, vantage: 4 }],
        [{ zone: 0, practice: true }, "演武场"],
        [{ zone: 0, boarding: true }, "沉锚号 · 甲板"],
        ...[0, 1, 2].map((chapter) => [{ zone: 8, vigil: { chapter } }, FrostNightfall.nights[chapter].name]),
        ...[0, 1, 2].map((zone) => [{ zone, caravan: true }, FrostPostroad.districts[zone].name]),
        ...[0, 1, 2].map((zone) => [{ zone, trail: true }, FrostTrail.regions[zone].name]),
        ...[0, 1, 2].map((zone) => [{ zone, delve: true }, FrostDelve.regions[zone][0]]),
        ...[3, 4, 5, 6, 7].map((zone) => [
          { zone, siege: zone === 5, wreck: zone === 6, finale: zone === 7 },
          Frost.zones[zone].name,
        ]),
      ];
      for (let level = 0; level < 3; level++)
        cases.push([{ zone: 2, rank: level + 1, prism: { level } }, "逆光镜厅 · " + FrostPrism.tiers[level]]);
      window.place = (i) => {
        const [params, title, view] = cases[i];
        const state = { s, rank: 12, ...params };
        const before = JSON.stringify(state);
        FrostThreshold.show(el, title, state, view);
        if (before !== JSON.stringify(state)) throw Error("mutated route");
        const party = el.querySelector(".voyage");
        if (party.classList.contains("counting") !== !!view?.garrison?.pending) throw Error("stale counter");
        if (party.style.getPropertyValue("--seen") !== (view?.garrison?.pending ? "0.5" : ""))
          throw Error("stale or incorrect formation progress");
        const content = el.innerText;
        if (!content.includes(title) || /undefined|NaN|null/.test(content))
          throw Error("missing title " + content);
        for (const part of el.querySelectorAll("section *,small")) {
          const b = part.getBoundingClientRect();
          if (
            b.x < 0 ||
            b.right > innerWidth ||
            b.y < 0 ||
            b.bottom > innerHeight ||
            (part.scrollWidth > part.clientWidth + 2 && part.clientWidth !== 0)
          )
            throw Error(
              JSON.stringify({ where: title, node: part.className, box: b.toJSON(), width: innerWidth }),
            );
        }
        const body = el.querySelector("section").getBoundingClientRect();
        const footer = el.querySelector(".threshold-rail").getBoundingClientRect();
        if (footer.top - body.bottom < 9) throw Error("cutoff " + title);
        const art = getComputedStyle(el.querySelector(".threshold-vista"));
        if (art.backgroundImage === "none") throw Error("missing mural " + title);
        if (state.vigil && el.style.getPropertyValue("--cut") !== state.vigil.chapter * 50 + "%")
          throw Error("wrong portrait " + title);
      };
      return cases.length;
    });
    let count = 0;
    for (const [width, height] of [
      [960, 540],
      [960, 600],
      [1024, 768],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1536, 864],
      [1920, 1080],
      [2560, 1080],
      [1600, 1200],
      [2560, 1440],
      [3840, 2160],
      [3440, 1440],
      [1280, 1024],
      [960, 920],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate((n) => {
        for (let i = 0; i < n; i++) window.place(i);
      }, n);
      count += n;
      const take =
        width === 960 && height === 600
          ? [2, 7, 9, 11, 23]
          : width === 1280 && height === 720
            ? [0, 2, 4, 6, 10, 11, 12, 13, 14, n - 3, n - 2, n - 1]
            : width === 3440
              ? [4]
              : [];
      for (const i of take) {
        await p.evaluate(async (i) => {
          window.place(i);
          const bg = getComputedStyle(document.querySelector(".threshold-vista")).backgroundImage;
          const preview = new Image();
          preview.src = bg.slice(5, -2);
          await preview.decode();
        }, i);
        await shot(p, width + "-" + i);
      }
    }
    check();
    console.log(
      "PASS",
      count,
      "destination/window combinations and",
      progress.length,
      "waited image decodes",
    );
  },
  { rig: true, timeout: 64000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
