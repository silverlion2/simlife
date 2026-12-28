"use strict";
const desktop = require("./pc-fixture");
const R = require("./winter-run");
const { harbor } = require("./abbey-run");
async function layout(states) {
  const $ = (s) => document.querySelector(s),
    t = $("#window"),
    area = $("#content");
  $("#loading").hidden = true;
  $("#hud").hidden = true;
  $("#veil").hidden = false;
  await document.fonts.ready;
  const U = FrostWinterUI;
  const pages = [];
  const h = {
    btn: (a, label, cls = "", off = false) =>
      '<button data-act="' +
      a +
      '" class="' +
      cls +
      '" ' +
      (off ? "disabled" : "") +
      ">" +
      label +
      "</button>",
    title: (title, html, wide = false) => {
      t.classList.toggle("wide", wide);
      $("#title").textContent = title;
      area.innerHTML = html;
    },
    hot: () => "Numpad9",
    art: FrostGuild.art,
    detailTools: "",
  };
  const add = (key, g, f) => pages.push({ key, g, f });
  for (const s of [Frost.initial(1), ...states]) {
    const g = new Frost.World(
      Frost.load(JSON.stringify(s), s.time),
      () => {},
      () => 0.6
    );
    for (const chapter of [0, 1, 2]) {
      for (const rank of chapter === 2 ? [1, 2, 3, 4, 5, 6] : [1, 2]) {
        add("winter", g, () => {
          const u = U.state();
          U.open(g.s, u, rank);
          U.select(g, u, "winterPage", chapter);
          if (chapter === 0 && rank === 2) U.select(g, u, "winterMeal", 6);
          if ((chapter === 1 && rank === 2) || (chapter === 0 && rank === 2))
            U.select(g, u, "winterQuote", chapter);
          U.page(g, {}, u, h);
        });
      }
    }
    for (const [i, record] of g.s.fights.entries()) {
      if (!record.wall?.winter) continue;
      for (const cart of [0, 1, 2]) {
        const u = FrostBattles.state();
        FrostBattles.pick(u, g.s.fights, i);
        u.convoy = true;
        u.cart = cart;
        u.compare = i === 1 ? 0 : 1;
        add("battles", g, () => FrostBattles.panel(g, u, h));
      }
    }
  }
  window.sheet = (i) => {
    const { key, g, f } = pages[i],
      before = JSON.stringify(g.s);
    t.dataset.page = key;
    $("#wallet").innerHTML =
      key === "winter"
        ? g.s.stock
            .map(
              (v, j) =>
                '<span><svg class="resource" aria-hidden="true" viewBox="0 0 32 32"><use href="#stock' +
                j +
                '"/></svg><span>' +
                Frost.resources[j] +
                "</span> <b>" +
                v +
                "</b></span>"
            )
            .join("")
        : "";
    area.scrollTop = 0;
    f();
    if (JSON.stringify(g.s) !== before) throw Error("preview spent or moved goods");
    if (/undefined|NaN|\bnull\b/.test(area.innerHTML)) throw Error("broken text " + i);
    const controls = area.querySelectorAll(
      "button,.winter-body,.winter-row,.winter-cover,.winter-story,.winter-foot,.jr-relief,.jr-routes,.jr-pass,.jr-repairs,.jr-tools,.jr-hero"
    );
    const bounds = t.getBoundingClientRect();
    if (bounds.x < 0 || bounds.y < 0 || bounds.right > innerWidth + 1 || bounds.bottom > innerHeight + 1)
      throw Error("offscreen frame");
    // The wooden frame itself has four projecting corner ornaments.
    for (const el of [area, $("#title"), ...controls]) {
      if (el.closest(".jr-nav") && el !== area) continue;
      const m = el.getBoundingClientRect(),
        outer = t.getBoundingClientRect();
      if (
        m.left < outer.left - 1 ||
        m.top < outer.top - 1 ||
        m.bottom > outer.bottom + 1 ||
        m.right > outer.right + 1 ||
        el.scrollWidth > el.clientWidth + 2 ||
        el.scrollHeight > el.clientHeight + 2
      ) {
        throw Error(
          "clipped " +
            [
              key,
              i,
              innerWidth,
              innerHeight,
              el.id || el.className,
              el.dataset.act,
              el.scrollWidth - el.clientWidth,
              el.scrollHeight - el.clientHeight,
              m.bottom - outer.bottom,
            ].join("/")
        );
      }
    }
    if (key === "winter") {
      if ($("#wallet").getBoundingClientRect().left < $("#title").getBoundingClientRect().right)
        throw Error("wallet");
      for (const section of [
        "winter-foot",
        "winter-food",
        "winter-prices",
        "winter-row",
        "winter-tabs",
        "winter-picks",
        "winter-flags",
      ]) {
        for (const node of area.querySelectorAll("." + section)) {
          let end = 0;
          for (const element of node.children) {
            const r = element.getBoundingClientRect();
            if (r.x < end - 0.5) throw Error("overlap " + i + " / " + section);
            end = r.right;
          }
        }
      }
    }
  };
  return pages.length;
}
async function sounds() {
  const hero = { x: 0, z: 0 },
    camera = new THREE.PerspectiveCamera(55, 1.7, 0.1, 96);
  let count = 0,
    peak = 0;
  for (const rate of [44100, 48000]) {
    for (const dir of [-1, 1]) {
      camera.position.set(0, 5, 9 * dir);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      const energy = new Set();
      for (const [kind, n] of [
        ["depart", 3],
        ["hit", 3],
        ["shove", 1],
        ["mend", 1],
        ["rush", 1],
        ["lost", 3],
        ["arrived", 3],
      ]) {
        for (let i = 0; i < n; i++) {
          const a = new OfflineAudioContext(2, Math.ceil(rate * 0.93), rate);
          const cart = { x: 5.9, z: -2, load: i };
          FrostReliefAudio.play(a, a.destination, { kind, cart, source: i, n: 14 }, hero, camera);
          const wave = await a.startRendering();
          const levels = [0, 1].map((ch) => {
            const buf = wave.getChannelData(ch);
            let e = 0,
              top = 0;
            for (const f of buf) {
              top = Math.max(top, Math.abs(f));
              e += f * f;
            }
            if (!(top > 0.001 && top < 0.5) || !buf.slice(-2048).every((x) => !x))
              throw Error(kind + " tail / level " + top);
            peak = Math.max(top, peak);
            return e;
          });
          const loud = dir === 1 ? 1 : 0;
          if (levels[loud] < 3 * levels[1 - loud]) throw Error("side " + kind);
          energy.add(levels[0].toFixed(6));
          count++;
        }
      }
      if (energy.size !== 15) throw Error("identical cargo sounds");
    }
  }
  return { count, peak };
}
desktop(
  "winter-layout",
  async ({ context, open, check, shot }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    const n = await p.evaluate(layout, [harbor(3), ...R.records(), R.beginner().s, R.returned().s]);
    let total = 0;
    for (const [width, height] of [
      [960, 540],
      [960, 600],
      [970, 915],
      [1024, 576],
      [1024, 768],
      [1152, 720],
      [1280, 680],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1536, 864],
      [1920, 1080],
      [1920, 600],
      [2560, 1440],
      [3440, 1440],
      [3840, 2160],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate((n) => {
        for (let i = 0; i < n; i++) window.sheet(i);
      }, n);
      total += n;
      if (width === 960 && height === 540) await shot(p, "report");
    }
    console.log("PASS", total, "winter campaign and route states", await p.evaluate(sounds));
    check();
  },
  { rig: true, timeout: 96000 }
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
