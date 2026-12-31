"use strict";
// Proofs take their contacts from the last displayed stage, including
// the last step of a paused replay. Never advance or restore game state.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
async function field({ open, context, check, dir }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(async () => {
    await Promise.all([
      Expedition.ready(),
      FrostSentries.request().decode(),
      ...[0, 1, 2, 3].map((i) => FrostBalladArt.sheet(i).decode()),
    ]);
    const ctx = CanvasRenderingContext2D.prototype;
    const keys = ["drawImage", "strokeText", "fillText"];
    const real = keys.map((k) => ctx[k]);
    const draws = [],
      labels = [];
    let focus = false;
    ctx.drawImage = function (image, ...args) {
      if (
        focus &&
        this.canvas.width === 1800 &&
        image.src?.match(/(troupe\d+|captain\d+|sentinel\d*)\.webp$/)
      ) {
        const m = this.getTransform();
        const h = Math.round((m.f - (this.canvas.height === 918 ? 172.5 : 0)) * 100);
        draws.push([
          image.src.split("/").pop(),
          ...args.slice(0, 4),
          Math.round(m.e * 100),
          h,
          Math.round(m.a * 100),
        ]);
      }
      return real[0].call(this, image, ...args);
    };
    for (const [i, k] of keys.entries()) {
      if (!i) continue;
      ctx[k] = function (...args) {
        if (focus) labels.push(args[0]);
        return real[i].apply(this, args);
      };
    }
    const c = document.createElement("canvas");
    c.width = 1800;
    c.height = 720;
    if (Expedition.miniature(c)) throw Error("empty canvas provided prints");
    window.take = ({ route, kind, lens, t, render }) => {
      const s = Frost.initial(0);
      s.route = route;
      s.paused = false;
      s.laps = kind === "captain" || kind === "hunt" ? 14 : kind === "boss" ? 9 : 7;
      s.party = t === 0 ? 1 : 4;
      s.company.active = t === 0 ? [0, 1, 2] : [3, 4, 5];
      if (kind === "captain") s.company.wins[route] = 30;
      if (kind === "hunt") s.quarry.tier[route] = 2;
      if (kind === "search")
        Object.assign(s.relics.sites[route], { running: true, level: 1, at: 7, light: 23 });
      s.tick = t;
      const original = JSON.stringify(s);
      c.dataset.lens = lens;
      draws.length = labels.length = 0;
      focus = true;
      Expedition(c, s, false, null, 1);
      const frame = JSON.stringify(draws);
      const titles = labels.length;
      const started = c.dataset.progress;
      const a = c.getContext("2d").getImageData(15, 22, 10, 10).data;
      draws.length = labels.length = 0;
      // Let the next production cycle start before taking the picture.
      s.tick = 0;
      s.laps++;
      const copy = Expedition.miniature(c);
      focus = false;
      s.laps--;
      s.tick = t;
      if (original !== JSON.stringify(s) || started !== c.dataset.progress) throw Error("changed round");
      const b = c.getContext("2d").getImageData(15, 22, 10, 10).data;
      if (!a.every((v, i) => v === b[i])) throw Error("changed live pixels");
      if (JSON.stringify(draws) !== frame)
        throw Error("changed actor tile or anchor " + [frame, JSON.stringify(draws)]);
      if (!titles || labels.length) throw Error("overlays in miniature " + labels.join(" "));
      const proof = copy.getContext("2d");
      for (const x of [0, 899, 1799])
        for (const y of [0, 461, 917]) {
          if (proof.getImageData(x, y, 1, 1).data[3] !== 255) throw Error("unpainted margin " + [x, y]);
        }
      return { actors: draws.length, titles, source: render ? copy.toDataURL("image/png") : null };
    };
  });
  let frames = 0,
    actors = 0,
    titles = 0;
  const fast = process.argv.includes("--quick");
  for (let route = 0; route < 4; route++)
    for (const [i, kind] of ["march", "hunt", "captain", "boss", "search"].entries()) {
      for (const lens of ["wide", "follow"]) {
        for (const t of fast ? [i ? 0.54 : 0] : [0, 0.23, 0.545, 0.87]) {
          const render =
            process.argv.includes("--render") && (fast || (!i && t === 0) || (i && t === 0.545));
          const shot = await p.evaluate((opt) => window.take(opt), { route, kind, lens, t, render });
          frames++;
          actors += shot.actors;
          titles += shot.titles;
          if (render)
            fs.writeFileSync(
              dir + "/" + route + "-" + kind + "-" + lens + ".png",
              Buffer.from(shot.source.split(",")[1], "base64")
            );
        }
      }
    }
  check();
  assert(actors > frames && titles > frames);
  console.log("PASS clean 2D impressions", { frames, actors, titles });
}
desktop("miniatures", field, { rig: true, timeout: 180000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
