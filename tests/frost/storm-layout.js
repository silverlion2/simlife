"use strict";
const desktop = require("./pc-fixture");
const assert = require("node:assert/strict");
async function inspect({ open, context, check, shot }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  await page.evaluate(() => {
    const $ = (i) => document.getElementById(i);
    $("loading").hidden = $("entryHaven").hidden = true;
    $("veil").hidden = false;
    const g = new Frost.World(Frost.initial(0)),
      s = g.s;
    g.roam();
    const title = (a, b) => {
      $("title").textContent = a;
      $("window").dataset.page = "roamTalk";
      $("window").classList.add("wide");
      $("content").innerHTML = b;
    };
    const btn = (a, t, c = "", d = false) =>
      `<button data-act="${a}" class="${c}" ${d ? "disabled" : ""}>${t}</button>`;
    window.test = ([id, scene, slot = 0, seed = 11423]) => {
      const p = FrostSpoor.lairs[id],
        v = s.storm;
      s.range.stars[id] = +(scene > 0);
      g.range.lastStorm = { id, record: true, time: 35100 };
      v.wins[id] = 1158;
      v.ranks[id] = scene === 1 ? 0 : 3;
      v.best[id * 3 + 2] = 145321;
      v.offers[id] =
        scene >= 3
          ? { rank: 3, tier: 3, charged: true, seed, ...(scene >= 4 ? { echo: true } : {}) }
          : null;
      FrostStormUI.panel(
        g,
        {
          reply: {
            p,
            trial: { ...FrostStormUI.selection(s, p), index: slot, variant: Number(scene === 5) },
          },
        },
        { title, btn }
      );
      const list = [];
      for (const b of document.querySelectorAll(
        "#content,.ts-room,.ts-case,.ts-task, .ts-room button,.ts-task nav,.ts-task p,.ts-plate"
      )) {
        const r = b.getBoundingClientRect();
        const dx = b.scrollWidth - b.clientWidth,
          dy = b.scrollHeight - b.clientHeight;
        if (dx > 1 || dy > 1 || r.bottom > innerHeight || r.right > innerWidth || r.left < 0 || r.top < 0)
          list.push([b.dataset.act || b.id || b.className, dx, dy]);
      }
      return list;
    };
  });
  for (const [width, height] of [
    [960, 540],
    [960, 600],
    [1024, 768],
    [1080, 640],
    [1152, 648],
    [1280, 720],
    [1280, 1024],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [1600, 900],
    [1920, 1080],
    [2560, 1080],
    [2560, 1440],
    [3440, 1440],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height });
    let err = [];
    for (let id = 0; id < 3; id++)
      for (let z = 0; z < 18; z++) {
        const problems = await page.evaluate(
          (v) => window.test(v),
          [id, z < 3 ? z : 3 + Math.floor((z - 3) / 5), z < 3 ? -1 : ((z - 3) % 5) - 1, 11423 + z * 253]
        );
        if (problems.length) err.push([id, z, ...problems]);
        if (
          (height === 540 || height === 900) &&
          [0, 1, 7, 15].includes(z) &&
          process.argv.includes("--render")
        )
          await shot(page, [height, id, z].join("-"));
      }
    check();
    assert.equal(err.length, 0, width + "×" + height + " " + JSON.stringify(err.slice(0, 3)));
    console.log("Checked", width, height, 54, "trial layouts");
  }
}
desktop("trial-layout", inspect, { rig: true }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
