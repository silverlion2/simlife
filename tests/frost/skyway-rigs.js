"use strict";
// Exercise the real flight, journal and two canvas layers without
// instantiating a WebGL bird or making changes to a campaign.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
async function verify({ context, open, origin, shot, check }) {
  const p = await open(context, "empty");
  for (const file of ["airmail", "flight-log", "skyway"]) {
    await p.addScriptTag({ url: origin + "js/frost/" + file + ".js" });
  }
  await p.evaluate(() => {
    document.body.style.margin = "0";
    document.body.innerHTML = '<canvas width="960" height="432" style="display:block"></canvas>';
  });
  for (const zone of [0, 1, 2]) {
    const report = await p.evaluate(async (zone) => {
      const Fly = FrostAirmail,
        Log = FrostFlightLog,
        S = FrostSkyway;
      const canvas = document.querySelector("canvas");
      const c = canvas.getContext("2d", { willReadFrequently: true });
      const w = canvas.width,
        h = canvas.height;
      const image = new Image();
      image.src = "/assets/frost/skyway-" + zone + ".webp";
      await image.decode();
      function verify(condition, label) {
        if (!condition) throw Error(Fly.routes[zone].name + " · " + label);
      }
      function capture(hard, fault) {
        const a = Fly.create(zone, hard),
          log = Log.start(a),
          shots = new Map();
        const take = (label, events, obj) => {
          if (!shots.has(label)) shots.set(label, { a: structuredClone(a), events, id: obj?.id });
        };
        while (!a.end) {
          const target = a.objects.find((o) => o.kind === "ring" && o.eta > 0);
          const enemy = a.objects.find((o) => o.kind !== "ring" && !o.done && o.eta > 0 && o.eta < 0.74);
          // Miss the first ring, take a hit, then deliver an express pouch to repair it.
          const goal = fault && !a.hits && enemy ? enemy : target;
          const aim = fault && a.time < 2.13 ? 95 : (goal?.target ?? 360);
          const strike = (!fault || a.hits > 0) && !!enemy && enemy.eta < 0.34;
          Log.record(log, a, 1 / 60, { axis: 0, aim, strike });
          const events = a.events.splice(0);
          for (const e of events) {
            if (["mail", "miss", "ring", "strike", "block", "hurt"].includes(e.type)) take(e.type, events);
          }
          for (const o of a.objects) {
            const age = a.time - o.when;
            if (o.repair && age < 0.02) take("repair", events, o);
            if (o.done === "miss" && age > 0.12 && age < 0.14) take("dropped", events, o);
            if (o.perfect && age > 0.14 && age < 0.16) take("centre", events, o);
            if (o.done === "mail" && age > 0.21 && age < 0.23) take("glow", events, o);
            if (!o.visible || o.done) continue;
            if (o.kind === "ring" && o.mail && o.x > 760 && o.x < 805) take("seal", events, o);
            if (o.kind === "bolt" && !o.fired && o.tell > 0.56) take("lane", events, o);
            if (o.kind === "bolt" && o.fired && o.open) take("arrows", events, o);
          }
        }
        return { shots, log };
      }
      function render(kit, a, events = []) {
        const before = JSON.stringify([a, events]);
        c.setTransform(0.6, 0, 0, 0.6, 0, 0);
        c.lineWidth = 3.4;
        c.lineJoin = "bevel";
        const prior = c.getTransform().toString();
        S.paint(kit, c, a, events);
        S.front(kit, c, a);
        verify(before === JSON.stringify([a, events]), "render mutated a flight");
        verify(
          c.getTransform().toString() === prior &&
            c.lineJoin === "bevel" &&
            c.globalAlpha === 1 &&
            c.globalCompositeOperation === "source-over",
          "canvas state escaped"
        );
        return c.getImageData(0, 0, w, h).data;
      }
      function identical(first, second) {
        // Compare all four bytes of each pixel together on long seek checks.
        const a = new Uint32Array(first.buffer, first.byteOffset, first.byteLength / 4);
        const b = new Uint32Array(second.buffer, second.byteOffset, second.byteLength / 4);
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
        return true;
      }
      function changes(before, after, x, y, width, height) {
        let count = 0;
        for (let dy = Math.max(0, Math.floor(0.6 * y)); dy < Math.min(h, (y + height) * 0.6); dy++) {
          for (let dx = Math.max(0, Math.floor(0.6 * x)); dx < Math.min(w, (x + width) * 0.6); dx++) {
            const i = 4 * (dy * w + dx);
            const total =
              Math.abs(before[i] - after[i]) +
              Math.abs(before[i + 1] - after[i + 1]) +
              Math.abs(before[i + 2] - after[i + 2]);
            if (total > 63) count++;
          }
        }
        return count;
      }
      const out = [];
      for (const low of [true, false]) {
        const kit = S.create(zone, image, low);
        const run = capture(low, false);
        const fault = capture(low, true);
        const seen = new Set();
        for (const { shots, log } of [run, fault]) {
          let cursor;
          for (const [label, shot] of Array.from(shots).reverse()) {
            const { a, events, id } = shot;
            seen.add(label);
            const live = render(kit, a, events);
            const same = render(kit, a);
            verify(identical(live, same), "pause changed " + label);
            render(kit, Fly.create(zone));
            cursor = Log.seek(log, a.time, cursor);
            const replay = render(kit, cursor.a);
            verify(identical(live, replay), "seek changed " + label + " at " + a.time);
            if (id === undefined) continue;
            const clone = structuredClone(a),
              q = clone.objects.find((o) => o.id === id);
            if (label === "repair") q.repair = 0;
            else if (label === "glow" || label === "dropped") q.when = a.time - 1;
            else if (label === "centre") q.perfect = false;
            else if (shots === run.shots) q.visible = false;
            else continue;
            const empty = render(kit, clone);
            if (label === "repair") {
              verify(changes(live, empty, q.fromX - 23, q.fromY + 27, 43, 46) > 50, "missing repair flare");
            } else if (label === "dropped") {
              verify(changes(live, empty, q.x - 13, q.y - 13, 26, 26) > 10, "miss crossed ahead of hoop");
            } else if (label === "centre") {
              const age = a.time - q.when,
                x = q.fromX - a.speed * age;
              const y = q.fromY + (q.fromY < 215 ? 1 : -1) * 95;
              for (const side of [-1, 1])
                verify(
                  changes(live, empty, x + side * 45 - 20, y - 30, 40, 53) > 65,
                  "missing centred wing"
                );
            } else if (label === "glow") {
              verify(
                changes(live, empty, q.fromX - 147, q.fromY - 93, 145, 160) > 191,
                "missing pickup echo"
              );
            } else if (label === "seal") {
              for (const dy of [-q.r, 0, q.r])
                verify(changes(live, empty, q.x - 19, q.y + dy - 15, 38, 30) > 60, "missing mail or lip");
            } else if (label === "lane") {
              verify(changes(live, empty, 138, q.y - 4, 1010, 8) > 460, "missing warning lane");
              verify(changes(live, empty, q.x, q.y - 81, 90, 162) > 540, "missing launcher");
            } else if (label === "arrows") {
              verify(changes(live, empty, q.x, q.y - 11, 37, 22) > 45, "missing arrowhead");
            }
          }
        }
        for (const label of [
          "ring",
          "miss",
          "mail",
          "seal",
          "lane",
          "arrows",
          "strike",
          "block",
          "glow",
          "hurt",
          "repair",
          "centre",
          "dropped",
        ])
          verify(seen.has(label), "unobserved " + label);
        render(kit, run.shots.get(["seal", "lane", "arrows"][zone]).a);
        const tiles = [...kit.tiles.values()];
        const bytes = tiles.reduce((sum, t) => sum + t.el.width * t.el.height * 4, 0);
        out.push({ low, frames: seen.size, bytes });
        S.dispose(kit);
        verify(
          tiles.every((t) => t.el.width <= 1 && t.el.height <= 1) && !kit.image,
          "retained canvas backing"
        );
      }
      return out;
    }, zone);
    console.log(zone, report);
    assert(report[0].bytes < report[1].bytes);
    await shot(p, ["letter", "warning", "approach"][zone]);
  }
  check();
}
if (require.main === module)
  desktop("skyway", verify, { width: 960, height: 432, rig: true }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = verify;
