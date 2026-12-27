"use strict";
const assert = require("node:assert/strict"),
  desktop = require("./pc-fixture");
const { sailed, play } = require("./knell-run");
desktop(
  "knell-layout",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    const g = sailed();
    const completed = sailed();
    for (let z = 0; z < 3; z++) {
      assert(completed.explore(z, 1, z));
      assert.equal(play(completed, true), "victory");
      completed.home();
    }
    assert(completed.s.saga.bells.answered.every(Boolean));
    await p.evaluate(
      async ([records, returns]) => {
        await document.fonts.ready;
        const $ = (sel) => document.querySelector(sel);
        $("#loading").hidden = true;
        $("#hud").hidden = true;
        $("#veil").hidden = false;
        const t = $("#window"),
          content = $("#content");
        const R = FrostChronicle;
        const btn = (a, label, cls = "", off = false) =>
          `<button data-act="${a}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
        const scenes = [];
        const add = (key, g, render) => scenes.push({ key, g, render });
        const services = {
          btn,
          portrait: (z) => '<canvas data-boss="' + z + '" width="600" height="544"></canvas>',
          title(title, html, wide = true, closable = true) {
            t.classList.toggle("wide", wide);
            $("#title").textContent = title;
            $("#close").hidden = !closable;
            content.innerHTML = html;
          },
        };
        const g = new Frost.World(records);
        const full = new Frost.World(returns);
        while (full.s.bag.length < FrostKits.carry) full.s.bag.push(FrostArsenal.blank(0));
        while (full.s.kits.chest.length < FrostKits.capacity) full.s.kits.chest.push(FrostArsenal.blank(0));
        for (let z = 0; z < 3; z++) {
          const u = { ...R.state(), index: z + 1 };
          add("atlas", g, () => R.panel(g, {}, u, "atlas", services));
          for (let pick = 0; pick < 3; pick++) {
            const state = { ...u, pick, watch: true };
            for (const game of [g, full])
              add("atlas", game, () => R.panel(game, {}, state, "atlas", services));
          }
          const a = new Frost.World(
            structuredClone(records),
            () => {},
            () => 0.3249,
          );
          if (!a.explore(z, 1, 0)) throw Error("gate");
          const t = a.trail;
          a.click(t.rooms.find((r) => r.kind === "light"));
          for (let i = 0; i < 102; i++) a.step(0.025);
          add("rooms", a, () => R.panel(a, {}, u, "rooms", services));
        }
        // Exercise a chart with no pursuit, all marks lit, each of the
        // nine possible shared rooms, and the open vault. These are
        // layout fixtures only. Real rewards are tested in knell-pc.
        for (let z = 0; z < 3; z++) {
          for (const state of ["ordinary", "open", "earned", "duel0", "duel1", "duel2"]) {
            const a = new Frost.World(
              structuredClone(records),
              () => {},
              () => 0.3249,
            );
            const u = { ...R.state(), index: z + 1 };
            const duel = state.startsWith("duel");
            if (!a.explore(z, 1, state === "ordinary" || state === "open" ? -1 : 0))
              throw Error("chart fixture");
            const t = a.trail;
            if (state !== "ordinary") {
              for (const r of t.rooms) {
                r.known = r.visited = true;
                r.cleared = r.kind !== "vault";
              }
              t.visited = 9;
              t.lamps = 2;
              t.chest = t.rescued = t.spring = true;
              if (t.night) {
                const n = t.night;
                n.unbound = true;
                n.state = duel ? "duel" : "quiet";
                n.path = [];
                if (duel) {
                  const id = 3 * z + Number(state.at(-1));
                  const r = t.rooms[id];
                  t.active = r.id;
                  a.h.x = r.x;
                  a.h.z = r.z;
                  n.owner = { x: r.x + 1.54, z: r.z - 0.82, hp: 120, stun: 0.247 };
                }
              }
            }
            add("rooms", a, () => R.panel(a, {}, u, "rooms", services));
          }
        }
        window.ferrySheet = (i) => {
          const { key, g, render } = scenes[i];
          const before = JSON.stringify(g.s);
          t.dataset.page = key;
          render();
          if (JSON.stringify(g.s) !== before) throw Error("layout mutated account");
          if (/undefined|NaN|\bnull\b/.test(content.innerHTML))
            throw Error("bad copy " + key + i + content.textContent.slice(-160));
          const pending = content.querySelector(".kb-page");
          if (pending) {
            const active = content.querySelectorAll(
              '.kb-arch[aria-pressed="true"],.kb-slots button[aria-pressed="true"]',
            );
            if (
              active.length !== 2 ||
              !content.textContent.includes(
                FrostHeritage.bySlot[
                  FrostKnell.regions[Math.floor(i / 8)].slots[Math.floor(((i % 8) - 1) / 2)]
                ].name,
              )
            )
              throw Error("wrong target slot " + i);
          }
          const outer = content.getBoundingClientRect();
          const defects = [];
          if (key === "rooms") {
            const hot = content.querySelector(".ws-stop.active");
            if (!hot || content.querySelectorAll(".ws-stop").length !== 9) throw Error("room count");
            const pin = content.querySelector(".kb-pin");
            if (pin) {
              const a = pin.getBoundingClientRect();
              for (const label of content.querySelectorAll(".ws-stop b,.ws-stop .ws-state")) {
                const b = label.getBoundingClientRect();
                if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
                  defects.push([i, "pin occludes", label.textContent, a.left - b.right, a.top - b.bottom]);
              }
            }
            const first = content.querySelector(".waypoint.beacon:enabled");
            if (first) {
              first.dispatchEvent(new Event("pointerenter"));
              if (!content.querySelector(".ws-reading").textContent.includes("引航灯"))
                throw Error("no hovered lamp");
            }
          }
          for (const el of [
            content,
            ...content.querySelectorAll(
              ".kb-page,button,.kb-plaque,.kb-reward,.kb-legend,.kb-arch,.ruin-map,.ws-aside,.ws-orders,.ws-reading,.ws-notice,.ws-state,.ws-head",
            ),
          ]) {
            const box = el.getBoundingClientRect();
            if (
              el.scrollWidth > el.clientWidth + 2 ||
              el.scrollHeight > el.clientHeight + 2 ||
              box.bottom > outer.bottom + 2 ||
              box.right > outer.right + 2 ||
              box.left < outer.left - 2
            )
              defects.push([
                i,
                el.dataset.act || el.className || el.id,
                el.scrollWidth - el.clientWidth,
                el.scrollHeight - el.clientHeight,
                Math.round(box.bottom - outer.bottom),
              ]);
          }
          return defects;
        };
        window.sheetCount = scenes.length;
      },
      [g.s, completed.s],
    );
    const count = await p.evaluate(() => window.sheetCount);
    let total = 0;
    for (const [width, height] of [
      [960, 600],
      [1024, 768],
      [1120, 612],
      [1920, 600],
      [1920, 675],
      [1334, 681],
      [1680, 736],
      [1161, 809],
      [2560, 812],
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
      const defects = await p.evaluate(() =>
        Array.from({ length: window.sheetCount }, (_, i) => window.ferrySheet(i)).flat(),
      );
      if (defects.length) {
        console.log(width, height, defects.length, JSON.stringify(defects.slice(0, 9)));
        assert.deepEqual(defects, []);
      }
      total += count;
      if (
        [960, 1280, 1920].includes(width) &&
        [600, 720, 1080].includes(height) &&
        (width !== 1920 || height === 1080)
      ) {
        for (const i of [0, 1, 7, 12, 21]) {
          await p.evaluate((i) => window.ferrySheet(i), i);
          await shot(p, width + "-" + i);
        }
      }
    }
    check();
    console.log("PASS", total, "night crossing menu and bridge chart states");
  },
  { rig: true, timeout: 85000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
