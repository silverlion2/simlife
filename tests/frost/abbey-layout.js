"use strict";
const assert = require("node:assert/strict"),
  desktop = require("./pc-fixture");
const { journey } = require("./abbey-run");
desktop(
  "abbey-layout",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    await p.evaluate(
      async (records) => {
        await document.fonts.ready;
        const $ = (sel) => document.querySelector(sel);
        $("#loading").hidden = true;
        $("#hud").hidden = true;
        $("#veil").hidden = false;
        const t = $("#window"),
          content = $("#content");
        const R = FrostAbbeyUI,
          u = R.state();
        const btn = (a, label, cls = "", off = false) =>
          `<button data-act="${a}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
        const scenes = [];
        const add = (key, g, render) => scenes.push({ key, g, render });
        const services = {
          btn,
          hot: (i) => ["鼠标左键", "1", "2", "3", "空格", "R", "鼠标右键"][i],
          detailTools: btn("examine", "↗", "expand loupe"),
          icon: FrostArmory.icon,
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
          for (let rank = 1; rank <= 3; rank++) {
            for (let board = 0; board < 4; board++) {
              add("abbey", g, () => {
                R.open(g.s,u,rank);
                R.select(g,u,"chainBoard",board);
                R.select(g,u,"chainMark",rank-1);
                R.select(g,u,"chainQuote",board);
                R.page(g, {preview() {}}, u, services);
              });
            }
            if (!FrostAbbey.can(g.s, rank)) continue;
            const field = new Frost.World(Frost.load(JSON.stringify(s),s.time), () => {}, () => 0.53);
            if (!field.enterAbbey(rank)) throw Error("could not enter");
            for(let i=0;i<180 && !field.abbey.action;i++) field.step(0.025);
            if (!field.abbey.action) throw Error("wind-up missing");
            add("abbeyField", field, () => R.instructions(field, {}, u, services));
          }
        }
        window.chainSheet = (i) => {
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
          const enter = content.querySelector('button[data-act^="chainEnter:"]');
          if (enter && !enter.textContent.includes(FrostAbbey.tiers[u.rank - 1].name))
            throw Error("wrong destination");
          for (const el of [
            content,
            $("#title"),
            ...content.querySelectorAll(
              "button,.chain-desk,.chain-codex,.chain-caption,.chain-rule,.chain-bill,.chain-tactics,.chain-chart,#chainModel,.cross-head",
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
                  cls: el.className, act: el.dataset.act, text: el.textContent.slice(0,32),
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
          if (!g.town && $(".chain-field").offsetWidth < content.clientWidth - 4)
            throw Error("reduced by an external skin");
          if (!g.town && $(".chain-chart").getBoundingClientRect().width < 293) throw Error("small map");
          if (g.town && $("#wallet").getBoundingClientRect().left < $("#title").getBoundingClientRect().right)
            throw Error("wallet overlaps name");
        };
        window.sheetCount = scenes.length;
      },
      journey(),
    );
    const count = await p.evaluate(() => window.sheetCount);
    let total = 0;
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
      await p.evaluate(() => {
        for (let i = 0; i < window.sheetCount; i++) window.chainSheet(i);
      });
      total += count;
      if (process.argv.includes("--photos") && [960, 1280, 1920].includes(width) && height <= 1080 && height !== 920) {
        for (const i of [0, 1, 8, count - 4, count - 1]) {
          await p.evaluate((i) => window.chainSheet(i), i);
          await shot(p, width + "-" + height + "-" + i);
        }
      }
    }
    check();
    console.log("PASS", total, "abbey menu and tactical chart states");
  },
  { rig: true, timeout: 85000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
