"use strict";
const assert = require("node:assert/strict"),
  desktop = require("./pc-fixture");
const P = require("./looking-glass");
desktop(
  "prism-layout",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    const s = P.stage(3, 3, 1),
      g = P.run(s);
    assert(g.enterPrism(3));
    assert.equal(P.duel(g, "master").lit, 3);
    assert(g.prism.crown);
    g.home();
    await p.evaluate(
      async (records) => {
        await document.fonts.ready;
        const $ = (sel) => document.querySelector(sel);
        $("#loading").hidden = true;
        $("#hud").hidden = true;
        $("#veil").hidden = false;
        const t = $("#window"),
          content = $("#content");
        const R = FrostPrismUI,
          u = R.state();
        const btn = (a, label, cls = "", off = false) =>
          `<button data-act="${a}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
        const scenes = [];
        const add = (key, g, render) => scenes.push({ key, g, render });
        const services = {
          btn,
          hot: (i) => ["鼠标左键", "1", "2", "3", "空格", "R", "鼠标右键"][i],
          detailTools: btn("examine", "↗", "expand loupe"),
          preview() {},
          title(title, html, wide = true, closable = true) {
            t.classList.toggle("wide", wide);
            $("#title").textContent = title;
            $("#close").hidden = !closable;
            content.innerHTML = html;
          },
        };
        for (const s of [Frost.initial(1), ...records]) {
          const g = new Frost.World(
            Frost.load(JSON.stringify(s), s.time),
            () => {},
            () => 0.37,
          );
          add("gates", g, () =>
            services.title(
              "秘境之门",
              FrostCrossroads.page(g, 1, { portrait: () => "", resource: () => "" }),
            ),
          );
          for (let j = 1; j <= 4; j++)
            add("prism", g, () => {
              R.open(g.s, u, j);
              R.page(g, {}, u, services);
            });
          for (let rank = 1; rank <= 3; rank++) {
            if (!FrostPrism.can(g.s, rank)) continue;
            const a = new Frost.World(
              Frost.load(JSON.stringify(s), s.time),
              () => {},
              () => 0.017,
            );
            if (!a.enterPrism(rank)) throw Error("could not enter");
            const state = a.prism;
            state.age = 2;
            FrostPrism.capture(
              a,
              state.owner,
              { source: "arrow", n: 1, range: 5, angle: 2.673, force: 0.9 },
              3,
            );
            a.h.x = 0;
            a.h.z = -1.2;
            FrostPrism.tick(a, state.q.wait + 0.11, a.h);
            if (!state.copy?.locked) throw Error("not locked");
            add("prismField", a, () => R.instructions(a, {}, services));
          }
        }
        window.glassSheet = (i) => {
          const { key, g, render } = scenes[i];
          const before = JSON.stringify(g.s);
          t.dataset.page = key;
          $("#wallet").innerHTML = g.town
            ? g.s.stock
                .map(
                  (v, j) =>
                    `<span><svg class="resource" aria-hidden="true" viewBox="0 0 32 32"><use href="#stock${j}"/></svg><span>${Frost.resources[j]}</span> <b>${v}</b></span>`,
                )
                .join("")
            : "";
          render();
          if (JSON.stringify(g.s) !== before) throw Error("layout mutated account");
          if (/undefined|NaN|\bnull\b/.test(content.innerHTML))
            throw Error("bad copy " + key + i + content.textContent.slice(-160));
          const enter = content.querySelector('button[data-act^="glassEnter:"]');
          if (enter && !enter.textContent.includes(FrostPrism.tiers[u.rank - 1]))
            throw Error("wrong destination");
          for (const el of [
            content,
            $("#title"),
            ...content.querySelectorAll(
              "button,.prism-plan,.prism-case-top,.prism-key,.prism-lights,.prism-loops,dl,dd,.prism-section,.prism-chart,#glassPiece",
            ),
          ]) {
            const m = el.getBoundingClientRect(),
              outer = t.getBoundingClientRect();
            if (el.closest(".studio-tools")) continue;
            if (
              m.x < outer.x ||
              m.right > outer.right + 1 ||
              m.y < outer.y ||
              m.bottom > outer.bottom + 1 ||
              m.width < 2 ||
              m.height < 2 ||
              el.scrollHeight > el.clientHeight + 3 ||
              el.scrollWidth > el.clientWidth + 3
            )
              throw Error(
                JSON.stringify({
                  i,
                  key,
                  cls: el.className,
                  h: el.scrollHeight - el.clientHeight,
                  w: el.scrollWidth - el.clientWidth,
                  x: m.x,
                  y: m.y,
                  d: m.bottom - outer.bottom,
                  width: innerWidth,
                  height: innerHeight,
                }),
              );
          }
          if (!g.town && $(".prism-guide").offsetWidth < content.clientWidth - 4)
            throw Error("reduced by an external skin");
          if (!g.town && $(".prism-chart").getBoundingClientRect().width < 293) throw Error("small map");
          if (g.town && $("#wallet").getBoundingClientRect().left < $("#title").getBoundingClientRect().right)
            throw Error("wallet overlaps name");
        };
        window.sheetCount = scenes.length;
      },
      [s, g.s],
    );
    const count = await p.evaluate(() => window.sheetCount);
    let total = 0;
    for (const [width, height] of [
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
      await p.evaluate(() => {
        for (let i = 0; i < window.sheetCount; i++) window.glassSheet(i);
      });
      total += count;
      if ([960, 1280, 1920].includes(width) && height <= 1080 && height !== 920) {
        for (const i of [0, 1, 8, count - 4, count - 1]) {
          await p.evaluate((i) => window.glassSheet(i), i);
          await shot(p, width + "-" + i);
        }
      }
    }
    check();
    console.log("PASS", total, "mirror menu and tactical chart states");
  },
  { rig: true, timeout: 85000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
