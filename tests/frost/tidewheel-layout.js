"use strict";
// Exercise the live styles and projections with no WebGL context. The
// walking, photo, and production control paths have a separate PC run.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { run } = require("./homecoming");
const C = require("../../js/frost/civic");
const { workshop, wins } = require("./tidewheel-run");

async function layout({ context, open, shot, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  const start = run();
  C.found(start);
  const states = [structuredClone(start.s)];
  wins(start, 0, 3);
  C.commissionWheel(start, 0, 0);
  states.push(structuredClone(start.s));
  const mature = workshop();
  states.push(structuredClone(mature.s));
  wins(mature, 0, 100);
  mature.s.paused = true;
  C.staff(mature, 9, 0);
  states.push(structuredClone(mature.s));
  await p.evaluate(async (states) => {
    await document.fonts.ready;
    const $ = (q) => document.querySelector(q);
    $("#loading").hidden = $("#hud").hidden = true;
    $("#veil").hidden = false;
    const win = $("#window"), area = $("#content");
    win.dataset.page = "civic";
    win.classList.add("wide");
    const games = states.map((s) => new Frost.World(s));
    window.millSheet = (i, id) => {
      FrostViewport.apply();
      const g = games[i];
      const before = JSON.stringify(g.s);
      const resource = (i) => '<svg class="resource" viewBox="0 0 32 32"><use href="#stock' + i + '"/></svg>';
      $("#wallet").innerHTML = g.s.stock.map((n, i) => '<span>' + resource(i) + '<span>' + Frost.resources[i] + '</span> <b>' + n + '</b></span>').join("");
      FrostGuild.panel(g, { ...FrostGuild.state(), tab: 6, wheel: id }, {
        btn: (a, label, cls = "", off = false) => '<button data-act="' + a + '" class="' + cls + '" ' + (off ? "disabled" : "") + ">" + label + "</button>",
        resource,
        title(name, body) {
          $("#title").textContent = name;
          area.innerHTML = body;
        },
      });
      if (JSON.stringify(g.s) !== before) throw Error("an inspection spent cargo");
      if (/undefined|NaN|\bnull\b/.test(area.innerHTML)) throw Error("invalid text");
      const outer = area.getBoundingClientRect();
      const defects = [];
      for (const el of [area, ...area.querySelectorAll("button, .tw-guild>*, .tw-charge,.tw-contact,.tw-couple,.tw-choice")]) {
        const r = el.getBoundingClientRect();
        // The active city tab carries the shared six-pixel gold diamond below the label.
        const trim = el.matches(".port-nav button.active") ? 7 : 2;
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + trim ||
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
      for (let i = 0; i < 4; i++) for (let id = 0; id < 4; id++) list.push(...window.millSheet(i, id));
      return list;
    });
    if (process.argv.includes("--capture") && [960,1280,1440].includes(width)) {
      for (const [state, id] of [[0, 0], [2, 2], [3, 1]]) {
        await p.evaluate(([s, i]) => window.millSheet(s, i), [state, id]);
        await shot(p, "office-" + width + "-" + height + "-" + state);
      }
    }
    assert.deepEqual(defects.slice(0, 8), [], "wheel desk at " + width + "×" + height);
    count += 16;
  }
  check();
  console.log("PASS", count, "watermill desk states without clipping or side effects");
}
desktop("tidewheel-layout", layout, { rig: true, timeout: 85000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
