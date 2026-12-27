"use strict";
const desktop = require("./pc-fixture");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

async function prepare() {
  await Promise.all([
    Expedition.ready(),
    FrostSentries.request().decode(),
    ...[0, 1, 2, 3].map((i) => FrostBalladArt.sheet(i).decode()),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1800;
  canvas.height = 720;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const copy = c.drawImage.bind(c);
  const label = c.fillText.bind(c);
  const actors = [];
  const marks = [];
  c.drawImage = (sprite, ...args) => {
    if (sprite.src?.match(/troupe\d\.webp$/)) {
      const [sx, sy, w, h, , , dw, dh] = args;
      const m = c.getTransform();
      const scale = (Math.hypot(m.a, m.b) * dw) / w;
      const height = (Math.hypot(m.c, m.d) * dh) / h;
      if (Math.abs(Math.abs(scale / height) - 1) > 0.003) throw Error("stretched figure");
      actors.push([sx, sy, w, h, Math.abs(scale)]);
    }
    copy(sprite, ...args);
  };
  c.fillText = (text, x, y, ...args) => {
    const width = c.measureText(text).width;
    const x0 = c.textAlign === "left" ? x : c.textAlign === "right" ? x - width : x - width / 2;
    const m = c.getTransform();
    if (String(text).match(/−|暴击| 甲 |^\S+  \d+$/)) {
      const left = m.transformPoint({ x: x0, y });
      const right = m.transformPoint({ x: x0 + width, y });
      marks.push([String(text), left.x, left.y, right.x, m.a, m.d]);
    }
    label(text, x, y, ...args);
  };
  window.sample = ({ route, kind, phase, crew, feedback, photo }) => {
    const s = Frost.initial(0);
    s.route = route;
    s.company.active = crew === 3 ? [3, 4, 5] : [0, 1, 2];
    s.company.formation = crew === 3 ? 3 : 0;
    s.company.rank.fill(crew === 3 ? 5 : 1);
    s.party = crew === 3 ? 4 : crew;
    s.paused = true;
    s.laps = kind === "boss" ? 9 : kind === "captain" || kind === "hunt" ? 14 : 7;
    if (kind === "captain") s.company.wins[route] = 30;
    if (kind === "hunt") s.quarry.tier[route] = 2;
    if (kind.startsWith("search"))
      Object.assign(s.relics.sites[route], {
        running: true,
        level: 1,
        at: kind === "search-guard" ? 7 : 1,
        light: 23,
      });
    s.tick = FrostScenic.tick(phase);
    const before = JSON.stringify(s);
    const render = (lens) => {
      canvas.dataset.lens = lens;
      actors.length = 0;
      marks.length = 0;
      Expedition(
        canvas,
        s,
        false,
        () => {
          throw Error("replayed a hit");
        },
        feedback,
      );
      if (JSON.stringify(s) !== before) throw Error("lens changed the player");
      return { actors: actors.slice(), marks: marks.slice() };
    };
    const wide = render("wide"),
      near = render("follow");
    const img = photo ? canvas.toDataURL("image/webp", 0.96).split(",")[1] : null;
    const skip = render("follow");
    if (skip.actors.length || skip.marks.length) throw Error("resting stage painted twice");
    const back = render("wide");
    const meta = { ...canvas.dataset };
    return { wide, near, back, img, meta };
  };
}

desktop(
  "stage-lens",
  async ({ open, context, check, dir }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    await page.evaluate(prepare);
    let frames = 0,
      shapes = 0,
      labels = 0;
    for (const route of [0, 1, 2, 3]) {
      for (const [kind, crew] of [
        ["road", 1],
        ["escort", 3],
        ["boss", 2],
        ["captain", 3],
        ["hunt", 3],
        ["search", 3],
        ["search-guard", 2],
      ]) {
        for (const [phase, feedback] of [
          [0.342, 1],
          [0.95, 0],
          [1.433, 2],
          [3.51, 1],
        ]) {
          const key = [route, kind, phase].join("-");
          const photo = feedback === 1 || feedback === 2;
          const { wide, near, back, img, meta } = await page.evaluate((row) => window.sample(row), {
            route,
            kind,
            phase,
            crew,
            feedback,
            photo,
          });
          check();
          if (img) fs.writeFileSync(path.join(dir, key + ".webp"), Buffer.from(img, "base64"));
          assert.deepEqual(wide, back, key);
          assert.equal(+meta.route, route, key);
          if (kind === "captain") assert(meta.captain, key);
          if (kind === "hunt") assert(+meta.hunt, key);
          if (kind.startsWith("search")) assert(+meta.search, key);
          if (kind === "road" || kind === "escort") assert(+meta.rescue, key);
          assert(wide.actors.length >= crew, key + " missing formation");
          assert.equal(near.actors.length, wide.actors.length, key);
          for (const [j, actor] of near.actors.entries()) {
            assert.deepEqual(actor.slice(0, 4), wide.actors[j].slice(0, 4), key);
            assert(actor[4] > 1.05 * wide.actors[j][4], key + " did not approach");
            shapes++;
          }
          for (const m of near.marks) {
            const [title, x, y, end, sx, sy] = m;
            assert(x >= 0 && end < 1800 && y >= 80 && y < 720, key + " " + m);
            assert(Math.abs(sx - sy) < 0.01 && sx < 1.55, key + " " + m);
            labels++;
          }
          frames++;
        }
      }
    }
    assert(labels > 100);
    console.log("Expedition camera", { frames, shapes, labels });
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
