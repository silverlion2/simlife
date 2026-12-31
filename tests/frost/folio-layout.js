"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
// Skip terrain creation in this test. The scene is covered by a complete
// modal window and the paired profile test pays for both live WebGL views.
function desk() {
  const by = (id) => document.getElementById(id);
  by("loading").hidden = by("entryHaven").hidden = by("hud").hidden = true;
  const B = FrostBorough,
    P = FrostQuayPatterns,
    X = FrostFolio;
  const source = Frost.initial(100);
  source.buildings[0].level = 3;
  const g = new Frost.World(Frost.initial(50));
  const v = { game: g, gl: { domElement: by("world") } };
  Art.survey.enter = (d) => {
    v.south = d;
    d.pose = { a: 0, pitch: 0.935, h: 32 };
    v.mood = 0;
  };
  Art.survey.update = Art.survey.fit = () => {};
  const colour = (i) => "<i>" + ["木", "铁", "符", "魂", "金"][i] + "</i>";
  FrostSouth.start(v, { resource: colour, note() {}, say() {} });
  const d = v.south;
  const slot = P.read(null);
  for (const k of P.families) for (let j = 0; j < 4; j++) slot[k][j] = P.prime(k);
  const sample = B.quote(source, B.quarter()).tiles;
  const all = B.ground.map((at, i) => {
    const t = { ...B.initial().tiles[0], at, c: i % 6 };
    if (at !== B.gate) {
      t.k = 1;
      t.r = i % 4;
      t.craft = B.architect.decorate(
        B.architect.furnish(P.prime("house").craft, FrostLodge.template(i % 5)),
        FrostStitch.samples[0]
      );
    }
    return t;
  });
  FrostSouth.act(d, "folio");
  const f = d.folio;
  f.incoming = X.bind(sample, all, slot);
  window.change = (mode) => {
    f.remote = mode > 0;
    f.gift = mode >= 8 ? { id: mode - 8, book: FrostHarborDrawings.make(mode - 8) } : null;
    f.page = mode > 1 && !f.gift ? "saved" : "draft";
    f.part = null;
    f.note = "";
    f.confirm = "";
    if (mode === 3) f.confirm = "keep";
    if (mode === 4) f.confirm = "merge";
    if (mode === 5) f.confirm = "replace";
    if (mode === 6) {
      const cut = X.cut(all, B.index(4, 4), B.index(12, 8));
      f.part = { cut, area: X.place(cut, 0, 0, 1) };
    }
    if (mode === 7) f.note = "读入失败。请选择营造图册文件，角色存档请在暂停菜单恢复。";
    f.version++;
    FrostQuayside.render(d);
    const issues = [];
    for (const b of document.querySelectorAll(
      ".fp-book,.fp-book :is(header,footer,main,.fp-pages,.fp-labels,button,figure,.fp-case,.fp-drawers,.fp-titles,.fp-note)"
    )) {
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const dx = b.scrollWidth - b.clientWidth,
        dy = b.scrollHeight - b.clientHeight;
      if (
        dx > 2 ||
        dy > 2 ||
        r.left < -0.5 ||
        r.top < -0.5 ||
        r.right > innerWidth + 0.5 ||
        r.bottom > innerHeight + 0.5
      )
        issues.push([mode, b.className || b.dataset.sq || b.tagName, dx, dy]);
    }
    return issues;
  };
}
async function verify({ context, open, check, shot }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(desk);
  const errors = [];
  let count = 0;
  for (const [width, height] of [
    [960, 540],
    [960, 600],
    [1112, 560],
    [1152, 648],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1536, 960],
    [1920, 1080],
    [2560, 1080],
    [2560, 1440],
    [3840, 2160],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    for (let n = 0; n < 10; n++) {
      const issues = await p.evaluate((n) => window.change(n), n);
      if (issues.length) errors.push([width, height, issues]);
      if (
        process.argv.includes("--render") &&
        (width === 960 || width === 1440) &&
        [1, 4, 6, 8, 9].includes(n)
      )
        await shot(p, height + "-" + n);
      count++;
      check();
    }
  }
  console.log("Checked", count, "views", JSON.stringify(errors.slice(0, 8)));
  assert.deepEqual(errors, []);
}
desktop("folio-layout", verify, { rig: true, timeout: 55000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
