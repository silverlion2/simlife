"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
async function inspect({ context, open, check, shot }) {
  await context.route("**/play.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(() => {
    const id = (k) => document.getElementById(k);
    id("loading").hidden = id("entryHaven").hidden = true;
    id("veil").hidden = false;
    id("window").classList.add("wide");
    const api = {
      title(label, body) {
        id("title").textContent = label;
        id("content").innerHTML = body;
      },
      btn: (cmd, label, cls = "", off = false) =>
        `<button data-act="${cmd}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`,
      hot: () => "空格",
    };
    const E = FrostEstuary,
      M = FrostFishmarket,
      U = FrostFishmarketUI;
    const images = new Map(),
      print = FrostFishPrint.print;
    FrostFishPrint.print = (id, cm, w) => {
      const k = id + "-" + cm;
      if (!images.has(k)) images.set(k, print(id, cm, w));
      return images.get(k);
    };
    const games = [false, true].map((full) => {
      const g = new Frost.World(Frost.initial(0)),
        s = g.s;
      if (full) FrostCivic.found(g);
      const u = U.state();
      if (full) {
        const max = E.A.species.map((f) => f.max);
        Object.assign(s.shoals, { count: 1e9, waters: 65535, best: max, creel: max.slice() });
      }
      return { g, u };
    });
    function render(g, u, at, index) {
      const s = g.s,
        c = s.civic;
      c.packed = -1;
      const harbor = E.harbor;
      if (at === 1 || at >= 4) {
        if (g.town) g.roam();
        Object.assign(g.h, harbor);
        g.range.skiff = E.S.create({ water: harbor, angle: 0 });
        if (at === 5) Object.assign(g.h, E.A.sites[0]);
      } else if (g.range) g.home();
      if (c.open) {
        c.goods = FrostCivic.openingGoods();
        if (at === 4) {
          c.goods.fill(FrostCivic.room(s));
          c.packed = 2;
        }
        s.shoals.creel = s.shoals.best.slice();
        if (at === 3) s.shoals.creel.fill(0);
      }
      if (at === 5 || at === 6) {
        id("window").dataset.page = "roam";
        const chart = {};
        FrostWatersUI.open(g, chart);
        chart.sea.dest = harbor;
        if (index) chart.sea.tab = 1;
        FrostWatersUI.panel(g, chart, api);
      } else {
        id("window").dataset.page = "fishmarket";
        if (!U.open(g, u)) throw new Error("counter was closed");
        U.action(g, u, "fishPick", String(index), { refresh: () => U.panel(g, u, api) });
      }
    }
    window.counterTest = (caseId) => {
      FrostViewport.apply();
      const { g, u } = games[caseId < 2 ? 0 : 1];
      const [at, index] = [
        [0, 5],
        [1, 6],
        [1, 6],
        [2, 0],
        [1, 3],
        [3, 6],
        [4, 6],
        [5, 0],
        [6, 0],
        [5, 1],
        [1, 5],
        [1, 2],
        [2, 1],
        [2, 4],
      ][caseId];
      render(g, u, at, index);
      const issues = [];
      const sel =
        "#window,#window #close,#window #title,#window #content,#content .fm-spread,#content nav,#content .fm-proof,#content button,#content .fm-harvest,#content .fm-foot";
      for (const a of document.querySelectorAll(sel)) {
        const b = a.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const dx = a.scrollWidth - a.clientWidth,
          dy = a.scrollHeight - a.clientHeight;
        const limit = a.id === "window" ? 5 : 2;
        if (
          dx > limit ||
          dy > limit ||
          b.left < -0.6 ||
          b.top < -0.6 ||
          b.bottom > innerHeight + 0.6 ||
          b.right > innerWidth + 0.6
        )
          issues.push([a.dataset.act || a.id || a.className || a.tagName, dx, dy, Math.round(b.bottom)]);
      }
      const pin = document.querySelector(".ws-pier");
      if (pin)
        for (const btn of document.querySelectorAll(".rw-school,.ws-pier")) {
          const b = btn.getBoundingClientRect();
          if (!btn.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
            issues.push("hidden " + btn.dataset.act);
        }
      if (!pin) {
        const body = document.querySelector(".fm-proof canvas");
        if (body.width !== 1152 || body.height !== 648 || body.getBoundingClientRect().width < 425)
          issues.push("frame");
        if (!!document.querySelector('#content [data-act="paint"]').disabled === !!g.s.shoals.best[index])
          issues.push("gallery");
      }
      return issues;
    };
  });
  const problems = [];
  const tests = 14;
  const sizes = [
    [960, 540],
    [960, 600],
    [1024, 768],
    [1152, 864],
    [1280, 600],
    [1280, 720],
    [1920, 540],
    [1280, 1024],
    [1366, 768],
    [1440, 900],
    [1536, 960],
    [1680, 1050],
    [1920, 1080],
    [2560, 1080],
    [2560, 1440],
    [3440, 1440],
    [3840, 1080],
    [3840, 2160],
  ];
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    const errors = await p.evaluate(
      (n) => Array.from({ length: n }, (_, i) => [i, ...window.counterTest(i)]).filter((v) => v.length > 1),
      tests
    );
    if (errors.length) problems.push([width, height, errors]);
    if ((width === 1536 || (width === 960 && height === 540)) && process.argv.includes("--render")) {
      for (const i of [0, 2, 4, 6, 7, 8, 9]) {
        await p.evaluate((i) => window.counterTest(i), i);
        await shot(p, width + "-" + i);
      }
    }
  }
  if (problems.length) console.error(JSON.stringify(problems).slice(0, 3400));
  check();
  assert.deepEqual(problems.length, 0);
  console.log(tests * sizes.length, "ledger, catch, press and return course layouts checked");
}
desktop("fishmarket-layout", inspect, { source: true, rig: true }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
