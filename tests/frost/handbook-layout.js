"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
// DOM isolation lets the layout probe cover dozens of window sizes
// without rebuilding a WebGL context at each size. See handbook-browser
// for production keyboard dispatch, settings and actual combat.
desktop(
  "interlude",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    await p.evaluate(async () => {
      const $ = (id) => document.getElementById(id);
      $("loading").hidden = true;
      $("veil").hidden = false;
      $("hud").hidden = true;
      const g = new Frost.World(
        Frost.initial(Date.now()),
        () => {},
        () => 0.4,
      );
      g.s.callSign = "WWWWWWWWWWWW";
      const pc = FrostPC.fresh();
      FrostPC.assign(pc, 6, "Numpad3");
      FrostPC.assign(pc, 0, "Digit6");
      pc.right = 0;
      const btn = (cmd, body, cls = "", off = false) =>
        `<button data-act="${cmd}" class="${cls}" ${off ? "disabled" : ""}>${body}</button>`;
      const title = (label, body) => {
        $("window").className = "wide";
        $("title").textContent = label;
        $("content").innerHTML = body;
      };
      const config = { btn, title, pc, hot: (i) => FrostPC.hot(pc, i) };
      window.rest = (id, fault) => {
        $("window").dataset.page = "menu";
        g.zone = id;
        g.s.music = 2;
        g.s.laps = fault ? 1234567 : 152;
        g.s.saga.aid = false;
        g.s.tick = 0.64;
        g.s.paused = !!fault;
        FrostInterlude.open(
          g,
          { feedback: 1, quality: "fine" },
          {
            ...config,
            showcase: false,
            refit: !fault && g.town,
            warning: fault ? FrostArchives.warning(true, false, false) : "",
            corrupt: !!fault,
          },
        );
      };
      window.help = () => {
        $("window").dataset.page = "manual";
        window.onkeydown = FrostHandbook.open(g, config);
        $("folio").focus();
      };
      await document.fonts.ready;
    });
    const sizes = [
      [960, 540],
      [960, 600],
      [1024, 576],
      [1024, 768],
      [1180, 640],
      [1280, 720],
      [1280, 800],
      [1366, 768],
      [1440, 900],
      [1600, 900],
      [1680, 1050],
      [1920, 1080],
      [1920, 1200],
      [2560, 1080],
      [2560, 1440],
      [3840, 2160],
    ];
    const faults = [];
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const problems = await p.evaluate(async () => {
        const result = [];
        const measure = (id) => {
          for (const node of document.querySelectorAll(
            "#window,#content,#interlude,#handbook,.rest-road,#restName,button,.rest-mods,.rest-range,.rest-desk,.folio-heading,#handbook aside,.rest-row,.rest-selection,.rest-save,.rest-tools,.rest-manual",
          )) {
            if (!node.getClientRects().length) continue;
            // The ornamental metal corners extend 4px around the dialog.
            const edge = node.id === "window" ? 4 : 1;
            if (node.scrollWidth - node.clientWidth > edge || node.scrollHeight - node.clientHeight > edge)
              result.push([
                id,
                node.id || node.dataset.act || node.className,
                node.scrollWidth - node.clientWidth,
                node.scrollHeight - node.clientHeight,
              ]);
          }
        };
        window.rest(-1, false);
        await document.fonts.ready;
        measure("menu");
        window.rest(-1, true);
        measure("warning");
        window.rest(1, false);
        measure("battle");
        window.help();
        measure("handbook");
        return result;
      });
      if (problems.length) faults.push([width, height, problems]);
      if ([960, 1366, 1920].includes(width) && height !== 1200) {
        await shot(p, "book-" + height);
        for (const id of [-1, 1]) {
          await p.evaluate((n) => window.rest(n, false), id);
          await shot(p, (id < 0 ? "pause-" : "hot-") + height);
        }
      }
    }
    await p.setViewportSize({ width: 1024, height: 576 });
    await p.evaluate(() => window.help());
    const q = p.locator("#manualQuery");
    const page = p.locator("#folio");
    await p.keyboard.press("/");
    assert(await q.evaluate((el) => document.activeElement === el));
    await q.fill("格挡");
    assert.match(await page.textContent(), /N3/);
    await q.fill("６");
    assert.match(await page.textContent(), /连续普攻/);
    await shot(p, "manual-keys");
    await q.fill("  存档    电脑");
    assert.match(await page.textContent(), /JSON/);
    await q.fill("<b>not in handbook</b>");
    assert.equal(await page.locator("b").count(), 0);
    assert.match(await page.textContent(), /没有找到/);
    await p.keyboard.press("Escape");
    assert.equal(await q.inputValue(), "");
    await p.keyboard.press("ArrowLeft");
    assert.match(await page.textContent(), /点燃炉火/);
    await p.keyboard.press("ArrowLeft");
    assert.match(await page.textContent(), /换电脑/);
    await p.keyboard.press("Control+f");
    await q.fill("路书");
    await p.locator('[data-section="2"]').click();
    assert.equal(await q.inputValue(), "");
    assert.match(await page.textContent(), /战印/);
    check();
    if (faults.length) console.log(JSON.stringify(faults));
    assert.equal(faults.length, 0, "sections or controls overflow");
    console.log(
      sizes.length,
      "desktop sizes, 4 states each, rebinding, IME text, keyboard and search passed",
    );
  },
  { rig: true },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
