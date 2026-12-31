"use strict";

// Exercise the actual nine-tab binder at the supported desktop extremes,
// without spending a render frame per page on the city in the background.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
async function inspect({ open, context, check, shot }) {
  await context.route("**/play.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(() => {
    const id = (k) => document.getElementById(k);
    id("loading").hidden = id("entryHaven").hidden = true;
    id("veil").hidden = false;
    id("window").classList.add("wide");
    id("window").dataset.page = "fieldbook";
    const title = (label, body) => {
      id("title").textContent = label;
      id("content").innerHTML = body;
    };
    const btn = (cmd, label, c = "", disabled = false) =>
      `<button data-act="${cmd}" class="${c}" ${disabled ? "disabled" : ""}>${label}</button>`;
    const g = new Frost.World(Frost.initial(0)),
      s = g.s,
      u = FrostFieldbook.state();
    const views = [];
    const leaf = (page) => {
      s.bookmark = page;
      FrostFieldbook.open(g, u, page);
      let markup;
      FrostLeaves.panel(g, u, {
        title: (label, html) => {
          markup = [label, html];
        },
        btn,
      });
      views.push(markup);
    };
    for (let n = 0; n < 9; n++) leaf(n);
    s.range.seen[0] = 1;
    s.range.seen[1] = 1;
    s.range.where = [0, 55];
    leaf(6);
    s.range.seen.fill(1);
    s.packtrain.boxes[3] = 6;
    leaf(6);
    s.paused = true;
    leaf(6);
    s.civic.south = { tiles: [{ at: 24, k: 1 }] };
    leaf(7);
    s.civic.south.tiles[0].craft = FrostBorough.architect.furnish("000211112", FrostLodge.template(1));
    leaf(7);
    for (let i = 1; i <= 3; i++) {
      s.moot.letters = i;
      leaf(8);
    }
    s.moot.letters = 0;
    s.flagstaff.level = 1;
    s.roost.wins[0] = 1;
    leaf(8);
    s.moot.wins[0] = 1;
    leaf(8);
    window.folioCount = views.length;
    window.bindLeaf = (i) => {
      FrostViewport.apply();
      title(...views[i]);
      const issues = [];
      const sel =
        "#window,#window header,#window #title,#window #content,#window .leaf-opening,#window .leaf-tabs,#window button,#window .leaf-quote,#window .leaf-actions,#window .leaf-letter,#window .leaf-tabs button span";
      const parent = id("content").getBoundingClientRect();
      for (const a of document.querySelectorAll(sel)) {
        const b = a.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const dx = a.scrollWidth - a.clientWidth,
          dy = a.scrollHeight - a.clientHeight;
        // The four decorative .corner engravings straddle the outer frame by 4 CSS pixels.
        const limit = a.id === "window" ? 5 : 2;
        if (
          dx > limit ||
          dy > limit ||
          b.y < -0.6 ||
          b.x < -0.6 ||
          b.bottom > innerHeight + 0.6 ||
          b.right > innerWidth + 0.6 ||
          (a.closest(".leaf-tabs") && b.bottom > parent.bottom + 0.6)
        )
          issues.push([a.dataset.act || a.id || a.className || a.tagName, dx, dy, Math.round(b.bottom)]);
      }
      const q = (k) => document.querySelector(k)?.getBoundingClientRect();
      const actions = q(".leaf-actions"),
        text = q(".leaf-quote"),
        mark = q(".leaf-mark");
      const art = q(".leaf-art");
      if (
        document.querySelector(".leaf-art:not(.leaf-art-0,.leaf-art-4)") &&
        (art.width < innerWidth * 0.08 || art.height < 250 || art.width > 2 * art.height + 1)
      )
        issues.push(["uncropped triptych", art.width, art.height]);
      if (text.top <= actions.bottom && text.left <= actions.right) issues.push(["actions cover text"]);
      if (mark && mark.bottom >= text.top) issues.push(["mark covers quote"]);
      return issues;
    };
  });
  const n = await p.evaluate(() => window.folioCount);
  const errors = [];
  for (const [width, height] of [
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
  ]) {
    await p.setViewportSize({ width, height });
    const issues = await p.evaluate(
      (n) => Array.from({ length: n }, (_, i) => [i, ...window.bindLeaf(i)]).filter((v) => v.length > 1),
      n
    );
    if (issues.length) errors.push([width, height, issues]);
    if (
      ((width === 960 && height === 540) || (width === 1280 && height === 600) || width === 1536) &&
      process.argv.includes("--render")
    ) {
      for (const i of [0, 6, 7, 8, 13]) {
        await p.evaluate((i) => window.bindLeaf(i), i);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await shot(p, [width, i].join("-"));
      }
    }
  }
  if (errors.length) console.error(JSON.stringify(errors).slice(0, 2200));
  check();
  assert.equal(errors.length, 0);
  console.log("Checked", n, "leaf states x 18 PC layouts at 960–3840px.");
}
desktop("fieldbook-layout", inspect, { source: true, rig: true }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
