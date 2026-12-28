"use strict";
const desktop = require("./pc-fixture");
const { city, harbor, medals, run } = require("./raid-run");
const assert = require("node:assert/strict");
const K = require("../../js/frost/kits");
const scenarios = [run().s, harbor().s, harbor(() => city(131, 6)).s, medals().s];
const full = structuredClone(scenarios.at(-1));
while (full.bag.length < K.carry) full.bag.push({ ...structuredClone(full.equip[0]), locked: true });
while (full.kits.chest.length < K.capacity)
  full.kits.chest.push({ ...structuredClone(full.equip[0]), locked: true });
scenarios.push(full);
desktop(
  "raid-ui-cpu",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    await p.evaluate(async (states) => {
      await document.fonts.ready;
      const $ = (s) => document.querySelector(s),
        win = $("#window"),
        content = $("#content");
      $("#loading").hidden = $("#hud").hidden = true;
      $("#veil").hidden = false;
      const tools = {
        title(text, html, wide = false, closable = true) {
          win.classList.toggle("wide", wide);
          $("#title").textContent = text;
          $("#close").hidden = !closable;
          content.innerHTML = html;
        },
        btn: (a, t, c = "", off = false) =>
          '<button data-act="' +
          a +
          '" class="' +
          c +
          '" ' +
          (off ? "disabled" : "") +
          ">" +
          t +
          "</button>",
        hot: (n) => FrostPC.hot(FrostPC.fresh(), n),
        detailTools: '<button class="expand loupe" data-act="examine">+</button>',
      };
      const view = { preview() {} };
      const games = states.map((s) => new Frost.World(s));
      const U = FrostRaidUI,
        Q = FrostRaid;
      const fight = new Frost.World(structuredClone(states.at(-1)));
      if (!fight.enterRaid(Q.stores(fight.s)[0], 2, 2)) throw Error("ineligible");
      // Closing the battle controls must not reveal the name of an
      // unrelated dungeon behind the loot report, on a loss or on a win.
      function checkHeading(ui, id, mode, state, result, name, message) {
        const panel = $(id);
        panel.hidden = false;
        const header = ui.hud({ [mode]: state, result }, $, tools.hot);
        if (!panel.hidden || header?.region !== name || !header.info.endsWith(message))
          throw Error(mode + " settlement heading " + JSON.stringify(header));
        if (ui.hud({}, $, tools.hot) !== null || !panel.hidden) throw Error(mode + " on return");
      }
      for (const [hp, clean, message] of [
        [0, null, "仓门被攻破"],
        [12, null, "骑士倒下"],
        [88, false, "成功守仓"],
        [100, true, "仓门无损"],
      ]) {
        const raid = { level: 0, door: { hp }, award: clean === null ? null : { clean } };
        checkHeading(U, "#raidOrders", "raid", raid, raid.award ? "victory" : "defeat", Q.title, message);
      }
      for (const result of ["victory", "defeat"]) {
        const won = result === "victory";
        const delivery = { j: { zone: 1 }, paid: won };
        const vigil = { chapter: 2, granted: won };
        checkHeading(
          FrostWaybill,
          "#postHud",
          "caravan",
          delivery,
          result,
          FrostPostroad.districts[1].name,
          won ? "签收" : "折返"
        );
        checkHeading(
          FrostNightmap,
          "#eveHud",
          "vigil",
          vigil,
          result,
          FrostNightfall.nights[2].name,
          won ? "灯火长明" : "折返"
        );
      }
      window.fit = () => {
        FrostViewport.apply();
        const defects = [],
          buttons = [];
        let stamped = 0,
          checked = 0;
        const measure = (label) => {
          checked++;
          const parent = content.getBoundingClientRect();
          for (const item of content.querySelectorAll(
            "button,.ra-right,.ra-address,.ra-gilt,.ra-table,.ra-post,.ra-writ,.ra-field,.ra-chart span,.ra-caption,.ra-head"
          )) {
            const b = item.getBoundingClientRect();
            if (!b.width || item.closest("[hidden]")) continue;
            const name = item.dataset.act || item.className;
            const dx = item.scrollWidth - item.clientWidth;
            const dy = item.scrollHeight - item.clientHeight;
            if (
              dx > 2 ||
              dy > 2 ||
              b.bottom > parent.bottom + 3 ||
              b.right > parent.right + 3 ||
              b.left < parent.left - 3
            )
              defects.push([label, name, dx, dy, Math.round(b.bottom - parent.bottom)]);
            if (item.disabled || item.tagName !== "BUTTON") continue;
            const top = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
            if (!item.contains(top)) buttons.push([label, name, top?.className]);
          }
        };
        for (let j = 0; j < games.length; j++) {
          const g = games[j],
            u = U.state();
          U.open(g.s, u, Q.stores(g.s)[0]);
          win.dataset.page = "raid";
          for (const [label, study, crew] of [
            ["ram", 2, false],
            ["chart", 3, false],
            ["crew", 2, true],
            ["badge", 6, false],
          ]) {
            if ((crew && !g.s.civic.south) || (!g.s.civic.raid && study > 3)) continue;
            u.study = study;
            u.crew = crew;
            U.page(g, view, u, tools);
            U.refresh(g, view, u, tools);
            if (
              !crew &&
              j === games.length - 1 &&
              (!content.querySelector('[data-act="raidBag"]') ||
                !content.textContent.includes("可能被分解"))
            )
              throw Error("missing overflow warning");
            if (crew && j >= games.length - 2 && content.querySelector(".ra-last")) stamped++;
            measure(label + j);
          }
        }
        win.dataset.page = "raidField";
        U.instructions(fight, tools);
        measure("map");
        win.dataset.page = "leave";
        U.leave(fight, tools);
        measure("leave");
        if (stamped !== 2) throw Error("missing prior sortie");
        return { defects, buttons, checked };
      };
    }, scenarios);
    for (const [width, height] of [
      [960, 540],
      [960, 600],
      [1152, 648],
      [1280, 720],
      [1366, 768],
      [1536, 864],
      [1536, 960],
      [1920, 1080],
      [3440, 1440],
    ]) {
      await p.setViewportSize({ width, height });
      const { defects, buttons, checked } = await p.evaluate(() => window.fit());
      assert.deepEqual(
        defects,
        [],
        width + "×" + height + " overflow: " + JSON.stringify(defects.slice(0, 5))
      );
      assert.deepEqual(
        buttons,
        [],
        width + "×" + height + " obstruction: " + JSON.stringify(buttons.slice(0, 5))
      );
      assert(checked >= 16);
      console.log(width + "×" + height + " " + checked + " panels");
    }
    check();
  },
  { source: true, rig: true }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
