"use strict";
// Compare live desk layouts with every house plan filed, at the compact
// desktop size and on larger screens. This test does not boot WebGL.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { run } = require("./homecoming");
const { workshop } = require("./tidewheel-run");
const { metropolis } = require("./metropolis");
const C = require("../../js/frost/council");

async function layout({ context, open, shot, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  const states = [run(), workshop(), metropolis(), run()].map((g) => g.s);
  states[3].folios = [1, 2, 3].map((i) => C.drawing(states[3], i));
  states[3].stock[0] = states[3].stock[1] = 0;
  await p.evaluate(async (states) => {
    await document.fonts.ready;
    const $ = (q) => document.querySelector(q);
    $("#loading").hidden = $("#hud").hidden = true;
    $("#veil").hidden = false;
    const win = $("#window"), area = $("#content");
    win.dataset.page = "district";
    win.classList.add("wide");
    const games = states.map((s) => new Frost.World(s));
    window.wardSheet = (i, id) => {
      FrostViewport.apply();
      const g = games[i];
      const before = JSON.stringify(g.s);
      const resource = (i) => '<svg class="resource" viewBox="0 0 32 32"><use href="#stock' + i + '"/></svg>';
      $("#wallet").innerHTML = g.s.stock.map((n, i) => '<span>' + resource(i) + '<span>' + Frost.resources[i] + '</span> <b>' + n + '</b></span>').join("");
      const render = () => FrostDistrict.panel(g, -1, -1, {
        btn: (a, label, cls = "", off = false) => '<button data-act="' + a + '" class="' + cls + '" ' + (off ? "disabled" : "") + ">" + label + "</button>",
        resource, maquette: () => '<canvas width="192" height="192"></canvas>',
        title(name, body) {
          $("#title").textContent = name;
          area.innerHTML = body;
        },
      });
      const choose = (cmd, n = 0) => FrostDistrict.act(g, cmd, n, { redraw: render });
      FrostDistrict.start(g, "civic", 4);
      render();
      if (id) choose("wardCouncil");
      if (id > 1) {
        choose("wardInk", i === 3 ? 6 : 3);
        choose("wardRotate");
      }
      if (id > 2) {
        choose("wardTake", 1);
        if (id === 4) choose("wardReview");
      }
      if (JSON.stringify(g.s) !== before) throw Error("a proposal spent cargo");
      if (/undefined|NaN|\bnull\b/.test(area.innerHTML)) throw Error("invalid text");
      if ((id === 1 || id === 2) && !$(".council-list")) throw Error("proposal missing");
      const outer = area.getBoundingClientRect();
      const defects = [];
      for (const el of [area, ...area.querySelectorAll("button:not(.quarter), .council-sheet, .council-ink, .ward-foot, .ward-review-main li")]) {
        const r = el.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ||
            r.bottom > outer.bottom + 2 || r.right > outer.right + 2 || r.left < outer.left - 2) {
          defects.push([i, id, el.id || el.dataset.act || el.className, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight, Math.ceil(r.bottom - outer.bottom)]);
        }
      }
      return defects;
    };
  }, states);
  let count = 0;
  for (const [width, height] of [[960,540],[960,600],[1024,600],[1152,648],[1280,720],[1440,900],[1920,1080],[3440,1440],[3840,2160]]) {
    await p.setViewportSize({ width, height });
    const defects = await p.evaluate(() => {
      const list = [];
      for (let i = 0; i < 4; i++) for (let id = 0; id < 5; id++) list.push(...window.wardSheet(i, id));
      return list;
    });
    if (process.argv.includes("--capture") && [960,1280,1440].includes(width)) {
      for (const [state, id] of [[0, 2], [1, 1], [3, 2], [3, 4]]) {
        await p.evaluate(([s, i]) => window.wardSheet(s, i), [state, id]);
        await shot(p, "sheet-" + width + "-" + height + "-" + state + "-" + id);
      }
    }
    assert.deepEqual(defects.slice(0, 8), [], "council at " + width + "×" + height);
    count += 20;
  }
  check();
  console.log("PASS", count, "council states without clipping or side effects");
}
desktop("council-layout", layout, { rig: true, timeout: 85000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
