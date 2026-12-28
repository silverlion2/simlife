"use strict";
// Exercise the signed work order independently of software GL, at the
// desktop resolutions used by the native client and by the browser.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { settlement } = require("./ordinance-layout");
const C = require("../../js/frost/civic");
const S = require("../../js/frost/saddlery");

function workshop() {
  const g = settlement();
  assert(g.build(7, { type: 12, skin: 0, style: 0, turn: 0 }));
  assert.equal(g.advance(g.s.time + Math.ceil(g.period * 1000)), 1);
  assert(C.edictApply(g, C.edictQuote(g, { tax: 1, ration: 1, menu: 0, tap: 0, watch: 2 }).ticket));
  assert(S.quote(g).order && S.quote(g).days === 1);
  return g;
}
async function layouts({ context, open, check, shot }) {
  const saves = [];
  const g = workshop(), s = g.s;
  const copy = () => saves.push(structuredClone(s));
  saves.push(settlement().s);
  copy();
  const move = (key) => assert(S.perform(g, key, S.quote(g).ticket), key);
  move("order");
  copy();
  assert.equal(g.advance(s.time + Math.ceil(g.period * 4000)), 4);
  copy();
  move("fit");
  copy();
  move("pick");
  copy();
  move("issue");
  copy();
  // Layout-only stress case for full inventory labels.
  s.company.loot[0] = s.stock[1] = 999999999;
  s.civic.day = 999999996;
  s.civic.goods[3] = 1000;
  s.civic.goods[5] = 1000;
  move("order");
  copy();
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  await p.evaluate(async (saves) => {
    await document.fonts.ready;
    const $ = (s) => document.querySelector(s);
    $("#loading").hidden = $("#hud").hidden = true;
    $("#veil").hidden = false;
    const win = $("#window"), area = $("#content"), G = FrostGuild;
    win.dataset.page = "civic";
    win.classList.add("wide");
    const resource = (i) => '<svg class="resource" viewBox="0 0 32 32"><use href="#stock' + i + '"/></svg>';
    const api = {
      btn: (act, title, cls = "", off = false) =>
        '<button data-act="' + act + '" class="' + cls + '" ' + (off ? "disabled" : "") + ">" + title + "</button>",
      title(name, html) {
        $("#title").textContent = name;
        area.innerHTML = html;
      },
      resource, say() {}, chime() {},
    };
    const games = saves.map((s) => new Frost.World(s));
    const verify = (ok, text) => { if (!ok) throw Error(text); };
    window.fitLames = (i) => {
      FrostViewport.apply();
      const g = games[i], ui = { ...G.state(), tab: 1 }, snap = JSON.stringify(g.s);
      $("#wallet").innerHTML = g.s.stock.map((n, i) =>
        "<span>" + resource(i) + "<span>" + Frost.resources[i] + "</span> <b>" + n + "</b></span>").join("");
      G.panel(g, ui, api);
      const entry = $('[data-act="portRivet"]');
      const defects = [];
      if (!entry || entry.scrollWidth > entry.clientWidth + 2) defects.push(["link"]);
      G.act(g, ui, "portRivet", "", api);
      G.panel(g, ui, api);
      verify($(".rivet-desk") && JSON.stringify(g.s) === snap, "preview mutated the town");
      const bounds = area.getBoundingClientRect();
      const nodes = area.querySelectorAll("button,.rivet-desk section,.rivet-desk article,.rivet-head,.rivet-bill > div");
      for (const el of [area, ...nodes]) {
        const r = el.getBoundingClientRect();
        const extra = el.matches(".port-nav button.active") ? 7 : 2;
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + extra ||
            r.bottom > bounds.bottom + 2 || r.right > bounds.right + 2 || r.left < bounds.left - 2)
          defects.push([i, el.id || el.dataset.act || el.className, el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight, Math.ceil(r.bottom - bounds.bottom)]);
      }
      return defects;
    };
  }, saves);
  const issues = [];
  let count = 0;
  for (const [width, height] of [[960, 540], [960, 600], [1024, 600], [1152, 648], [1280, 720],
    [1366, 768], [1440, 900], [1920, 1080], [3440, 1440], [3840, 2160]]) {
    await p.setViewportSize({ width, height });
    for (let i = 0; i < saves.length; i++) {
      const defects = await p.evaluate((i) => window.fitLames(i), i);
      if (defects.length) issues.push({ width, height, i, defects: defects.slice(0, 3) });
      if (process.argv.includes("--capture") && [960, 1440].includes(width) && [1, 3, 6].includes(i))
        await shot(p, "desk-" + width + "-" + height + "-" + i);
      count++;
    }
  }
  check();
  assert.deepEqual(issues.slice(0, 4), []);
  console.log("PASS", count, "desktop layouts of the saddlery and gatehouse crate");
}
if (require.main === module)
  desktop("saddlery-layout", layouts, { rig: true, timeout: 90000 }).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
module.exports = { workshop };
