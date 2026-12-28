"use strict";
// Run the live civic office without WebGL. All receipts, including the
// starving household and its recovery, use real orders and town layouts.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { run } = require("./homecoming");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/wardplan");

function settlement() {
  const g = run();
  assert(C.found(g));
  // Exchange the first house and the forge to reach water and food.
  const d = W.branch(g, W.start(g), [["swap", 4, 3]]);
  assert(d && W.commit(g, d, W.quote(g, d), false));
  return g;
}
async function inspect({ context, open, check, shot }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const town = settlement();
  const p = await open();
  await p.evaluate(async (save) => {
    await document.fonts.ready;
    const $ = (q) => document.querySelector(q);
    $("#loading").hidden = $("#hud").hidden = true;
    $("#veil").hidden = false;
    const win = $("#window"), area = $("#content"), C = FrostCivic, G = FrostGuild;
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
    const verify = (ok, label) => { if (!ok) throw Error(label); };
    const make = (s) => new Frost.World(structuredClone(s));
    const g = make(save), ui = G.state();
    const panel = (game, desk) => {
      const start = JSON.stringify(game.s);
      $("#wallet").innerHTML = game.s.stock.map((n, i) =>
        "<span>" + resource(i) + "<span>" + Frost.resources[i] + "</span> <b>" + n + "</b></span>",
      ).join("");
      G.panel(game, desk, api);
      verify(start === JSON.stringify(game.s), "render spent goods or rewrote an order");
      verify(!/undefined|NaN|\bnull\b/.test(area.innerHTML), "bad account");
    };
    const act = (cmd, args = "") => G.act(g, ui, cmd, args, api);
    act("portTab", "7");
    panel(g, ui);
    verify(!g.s.civic.edict && $('[data-act="portEdictDate:1"]').disabled, "missing unsigned state");
    const unsigned = JSON.stringify(g.s);
    for (const field of ["0,0", "1,2", "2,2", "3,2", "4,4"]) {
      act("portEdictSet", field);
      panel(g, ui);
    }
    verify(JSON.stringify(g.s) === unsigned, "draft spent goods");
    const draft = { ...ui.edict.draft };
    act("portEdictSet", "4,5");
    verify(ui.edict.draft.watch === 4, "invalid watch");
    act("portEdictReset");
    panel(g, ui);
    verify(JSON.stringify(ui.edict.draft) === JSON.stringify(FrostOrdinance.policy(g.s)), "reset failed");
    // The next runner reaches port between render and signature. Signing
    // that ticket must fail without silently committing a fresh quote.
    C.advance(g.s, 0, 1);
    verify(!act("portEdictSign") && !g.s.civic.edict, "accepted stale ticket");
    panel(g, ui);
    verify($(".edict-caption").textContent.includes("重签"), "no stale warning");
    for (const field of ["0,0", "1,2", "2,2", "3,2", "4,4"]) act("portEdictSet", field);
    verify(!act("portEdictSign"), "signed an unrendered draft");
    panel(g, ui);
    const predicted = C.edictQuote(g, draft).next;
    verify(act("portEdictSign") && !act("portEdictSign"), "failed or duplicate signature");
    panel(g, ui);
    verify($('[data-act="portEdictSign"]').disabled, "duplicate signing prompt");
    C.advance(g.s, 0, 4);
    verify(JSON.stringify(predicted) === JSON.stringify(g.s.civic.edict.last), "forecast diverged");
    act("portEdictDate", "1");
    panel(g, ui);
    verify($(".edict-day h3").textContent.includes("1"), "wrong receipt");
    verify($(".edict-watch .on") && FrostOrdinance.muster(g.s) === 1, "guard payout missing");
    verify($(".edict-meter").getAttribute("aria-valuenow") === String(predicted.favor), "false morale");
    act("portEdictSet", "0,2");
    panel(g, ui);
    verify(!ui.edict.actual && g.s.civic.tax === 0, "historic edit changed tax");
    act("portTab", "3");
    act("portTax", "1");
    act("portTab", "7");
    panel(g, ui);
    verify(ui.edict.draft.tax === 1, "older unsigned order shadowed a live vote");
    act("portEdictSet", "1,0");
    panel(g, ui);
    const cold = JSON.stringify(g.s);
    const year = FrostWardplan.edictYear(g, ui.edict.draft);
    act("portEdictYear");
    panel(g, ui);
    verify(!act("portEdictSign") && !ui.edict.ticket, "signed inside the forecast");
    verify(document.querySelectorAll(".edict-days button").length === 20, "missing days");
    verify(document.querySelectorAll(".edict-plot .prior").length === 3, "lost one existing series");
    for (const i of year.trial.keys()) {
      act("portEdictDay", String(i));
      panel(g, ui);
      const choice = year.trial[i];
      const read = Array.from(document.querySelectorAll(".edict-comparison td:last-child"),
        (el) => Number(el.textContent));
      const bread = choice.end[0] + Number(choice.half === 1) / 2;
      const fish = choice.end[1] + Number(choice.half === 2) / 2;
      const expected = [choice.favor, bread, fish, choice.hungry, choice.thirsty, choice.duty, choice.net, choice.profit];
      verify(JSON.stringify(read) === JSON.stringify(expected), "incorrect day " + i);
      verify($(".edict-days [aria-pressed=true]").dataset.act === "portEdictDay:" + i, "inactive cursor");
    }
    act("portEdictDay", "20");
    verify(ui.edict.day === 19, "off-year selection");
    act("portEdictBack");
    panel(g, ui);
    verify(ui.edict.draft.ration === 0 && ui.edict.ticket && cold === JSON.stringify(g.s), "lost draft");
    const migration = make(save), log = {...G.state(), tab:7};
    const food = C.edictQuote(migration, {...FrostOrdinance.policy(migration.s), ration:2, menu:2});
    verify(C.edictApply(migration,food.ticket), "service test could not sign");
    for(let d=1;d<=10;d++){
      C.advance(migration.s,Frost.route(migration.s),C.pace);
      if (d !== 3 && d !== 10) continue;
      panel(migration,log);
      G.act(migration,log,"portEdictDate","1",api);
      panel(migration,log);
      verify($(".edict-favor h3").textContent.includes(d===3?"迁入":"迁出"),"wrong migration on day "+d);
      verify($(".edict-homes small").textContent.includes(d===3?"65":"50"),"wrong threshold on day "+d);
    }
    const first = make(Frost.initial(0));
    C.found(first);
    const joint = make(Frost.initial(0)), town = FrostBorough;
    verify(C.develop(joint, town.quote(joint.s,[...town.settlement(), town.place(town.index(8,1),17)])), "bridgehead");
    const ration = make(save);
    verify(C.develop(ration, town.quote(ration.s, FrostGrainbook.site(ration.s))), "no market street");
    const copies = [first, make(save), make(g.s), make(g.s), make(g.s), joint, ration];
    C.advance(copies[4].s, 0, 545);
    copies[4].s.paused = true;
    const desks = copies.map(() => ({ ...G.state(), tab: 7 }));
    copies.forEach((town, i) => panel(town, desks[i]));
    desks[1].edict.draft = draft;
    desks[2].edict.actual = true;
    desks[3].edict.draft = { ...draft, tax: 2, watch: 6, ration: 0, joint: 1 };
    desks[5].edict.draft = { ...draft, watch: 2, joint: 1, quay: 1 };
    desks[6].edict.draft = { ...draft, ration: 0, watch: 2, joint: 1, quay: 1 };
    window.ordinanceLayout = (i, k, winter = false,roll=false) => {
      FrostViewport.apply();
      const editor = desks[i].edict;
      editor.focus = k;
      editor.year = winter;
      editor.households=roll;
      editor.actual = !winter && i === 2;
      editor.day = [0, 2, 5, 9, 13, 15, 18, 19][k + 1];
      panel(copies[i], desks[i]);
      if (winter && !roll && !copies[i].s.civic.edict)
        verify(document.querySelectorAll(".edict-plot .prior").length === 1, "invented an unsigned morale forecast");
      if(winter&&!roll&&i===6)verify($(".edict-comparison").textContent.includes("南堤") && $(".edict-warnings").textContent.includes("缺粮"),"missing southern alert");
      if(roll)verify($(".rr-book")&&$(".rr-cell[aria-pressed=true]"),"missing address book");
      if (winter && !roll && i === 4)
        verify($(".edict-days button span").textContent === "+1", "late-year label clipped");
      const bounds = area.getBoundingClientRect();
      const errors = [];
      const nodes = area.querySelectorAll("button,.edict-sheet>section,.edict-need,.edict-sign,.edict-day,.edict-favor,.edict-coins,.edict-brew,.edict-lever,.edict-causes>span,.edict-plot,.edict-days,.edict-year-totals,.edict-annual,.edict-warnings,.edict-comparison,.rr-book,.rr-row,.rr-key,.rr-account td");
      for (const el of [area, ...nodes]) {
        const r = el.getBoundingClientRect();
        const extra = el.matches(".port-nav button.active") ? 7 : 2;
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + extra ||
            r.bottom > bounds.bottom + 2 || r.right > bounds.right + 2 || r.left < bounds.left - 2)
          errors.push([i, k, el.id || el.dataset.act || el.className, el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight, Math.ceil(r.bottom - bounds.bottom)]);
      }
      return errors;
    };
  }, town.s);
  let count = 0;
  const errors = [];
  for (const [width, height] of [[960, 540], [960, 600], [1024, 600], [1152, 648], [1280, 720],
    [1366, 768], [1440, 900], [1920, 1080], [3440, 1440], [3840, 2160]]) {
    await p.setViewportSize({ width, height });
    const issues = await p.evaluate(() => {
      const errors = [];
      for (let i = 0; i < 7; i++) for (let j = -1; j < 7; j++) {
        errors.push(...window.ordinanceLayout(i, j));
        errors.push(...window.ordinanceLayout(i, j, true));
        errors.push(...window.ordinanceLayout(i, j, true,true));
      }
      return errors;
    });
    if (issues.length) errors.push({ width, height, defects: issues.slice(0, 4) });
    if (process.argv.includes("--capture") && [960, 1280, 1440].includes(width)) {
      for (const index of [0, 1, 2, 4, 5, 6]) {
        await p.evaluate((id) => window.ordinanceLayout(id, -1), index);
        await shot(p, "ledger-" + width + "-" + height + "-" + index);
      }
      for (const id of [1, 3, 5, 6]) {
        await p.evaluate((index) => window.ordinanceLayout(index, 1, true), id);
        await shot(p, "winter-" + width + "-" + height + "-" + id);
        await p.evaluate((index) => window.ordinanceLayout(index, 1, true,true), id);
        await shot(p, "roll-" + width + "-" + height + "-" + id);
      }
    }
    count += 168;
  }
  check();
  assert.deepEqual(errors, []);
  console.log("PASS", count, "ordinance layouts, stale signatures, taxes, duty and next-day receipts");
}
if (require.main === module)
  desktop("ordinance-layout", inspect, { rig: true, timeout: 90000 }).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
module.exports = { settlement };
