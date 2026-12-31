"use strict";
const desktop = require("./pc-fixture"),
  fs = require("node:fs"),
  path = require("node:path");
const assert = require("node:assert/strict");

async function prepare() {
  await Expedition.ready();
  const size = (width, height) => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    return c;
  };
  const board = size(1800, 720);
  const mini = size(480, 165);
  const s = Frost.initial(0);
  s.party = 4;
  // These cards and combatants belong only to this isolated renderer.
  // They never touch the game, saved progress, equipment RNG or receipts.
  const calls = [];
  for (const surface of [board, mini]) {
    const ctx = surface.getContext("2d"),
      copy = ctx.drawImage.bind(ctx);
    ctx.drawImage = (source, ...args) => {
      const key = source.src?.match(/troupe(\d)\.webp$/);
      if (key) {
        const [x, y, w, h, dx, dy, dw, dh] = args,
          transform = ctx.getTransform();
        const stretch =
          Math.abs((Math.hypot(transform.a, transform.b) * dw) / w) /
          Math.abs((Math.hypot(transform.c, transform.d) * dh) / h);
        if (
          Math.abs(stretch - 1) > 0.003 ||
          x < 0 ||
          y < 0 ||
          x + w > source.naturalWidth ||
          y + h > source.naturalHeight
        )
          throw new Error("body scale " + stretch + " or atlas bounds " + args);
        calls.push([+key[1], x, y, w, h]);
      }
      copy(source, ...args);
    };
  }
  window.cut = (frame) => {
    const [route, boss, group, phase, small = false] = frame;
    s.route = route;
    s.company.active = group ? [3, 4, 5] : [0, 1, 2];
    s.company.formation = group ? 2 : 0;
    s.company.trait.fill(group);
    s.company.rank.fill(group ? 6 : 1);
    s.laps = boss ? 9 : 1;
    s.tick = FrostScenic.tick(phase);
    const canvas = small ? mini : board;
    const saved = JSON.stringify(s);
    calls.length = 0;
    Expedition(canvas, s, small);
    if (JSON.stringify(s) !== saved) throw new Error("a pose changed the economy");
    if (calls.length !== 4) throw new Error("party " + calls.length + " / " + frame);
    const id = FrostTroupe.foe(route, !!boss);
    const [a, x, y, w, h] = calls[2];
    const actor = FrostTroupe.actors[id];
    const seen = Object.entries(actor.clips).find(([k, box]) =>
      box.some((f) => FrostTroupe.sheet(f) === a && f[0] === x && f[1] === y && f[2] === w && f[3] === h),
    );
    if (!seen) throw new Error("wrong foe " + id);
    return [canvas.toDataURL("image/png").split(",")[1], seen[0]];
  };
  const list = size(306 * 6, 324 * 2);
  const ctx = list.getContext("2d");
  ctx.fillStyle = "#151517";
  ctx.fillRect(0, 0, list.width, list.height);
  for (let j = 0; j < 12; j++) {
    const badge = size(306, 324);
    s.company.rank.fill(j < 6 ? 1 : 8);
    Expedition.member(badge, j % 6, j < 6 ? 2 : 3, s);
    const rgba = badge.getContext("2d").getImageData(0, 0, 306, 324).data;
    let area = 0;
    for (let y = 0; y < 324; y++)
      for (let x = 0; x < 306; x++) {
        const a = rgba[(y * 306 + x) * 4 + 3];
        if (a > 127) area++;
        if (a > 180 && (x < 2 || y < 2 || x > 303 || y > 321)) throw new Error("clipped " + j);
      }
    if (area < 5200) throw new Error("empty portrait " + j);
    ctx.drawImage(badge, (j % 6) * 306, j < 6 ? 0 : 324);
  }
  return list.toDataURL("image/png").split(",")[1];
}
desktop(
  "troupe",
  async ({ open, dir, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    const write = (name, png) => fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from(png, "base64"));
    write("variants", await p.evaluate(prepare));
    const phases = new Set();
    for (let route = 0; route < 3; route++)
      for (const boss of [0, 1]) {
        const tag = route + "-" + boss;
        const group = (route + boss) % 2;
        for (const [mode, age] of [
          ["run", -0.26],
          ["arrive", -0.049],
          ["idle", 0.078],
          ["contact", 0.342],
          ["counter", boss ? 0.95 : 1.04],
          ["hurt", 1.433],
          ["fall", 3.972],
        ]) {
          const frame = [route, boss, group, age];
          const [bytes, clip] = await p.evaluate((row) => window.cut(row), frame);
          phases.add(clip);
          write(tag + "-" + mode, bytes);
          if (mode === "contact") {
            const [tiny] = await p.evaluate((row) => window.cut(row), [...frame, true]);
            write(tag + "-mini", tiny);
          }
          if (mode === "hurt") {
            const [prior] = await p.evaluate((row) => window.cut(row), [route, boss, group, 0.342]);
            assert(
              Buffer.from(prior, "base64").equals(fs.readFileSync(path.join(dir, tag + "-contact.png"))),
              "seek changed contact pixels",
            );
          }
        }
        console.log("Inspected", tag);
      }
    console.log("Verified stage contacts", await p.evaluate(require("./troupe-contact")));
    check();
    assert.deepEqual([...phases].sort(), ["arrive", "attack", "fall", "idle", "recoil", "run"]);
    console.log("PASS six land encounters, portraits, picture in picture and reverse seeks");
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
