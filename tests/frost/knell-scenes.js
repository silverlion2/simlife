"use strict";
// Render the standard playfield, including the exact wave data and the
// player's F3/Tab/V camera. All progress comes from a commissioned ship.
const desktop = require("./pc-fixture");
const { sailed } = require("./knell-run");
const flag = (s) => process.argv.includes("--" + s);
const w = flag("large") ? 1920 : flag("small") ? 960 : 1440;
const h = flag("large") ? 1080 : flag("small") ? 600 : 900;
const fine = flag("fine");
async function prepare({ save, z, fine }) {
  await Art.ready();
  const $ = (id) => document.getElementById(id);
  $("loading").hidden = true;
  $("hud").hidden = true;
  $("entryHaven").hidden = true;
  localStorage.setItem("frost.quality", fine ? "fine" : "fast");
  let seed = [186, 190, 180][z];
  const g = new Frost.World(
    Frost.load(JSON.stringify(save), save.time),
    () => {},
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  if (!g.explore(z, 1, z)) throw Error("night passage locked");
  const K = FrostKnell,
    t = g.trail,
    n = t.night,
    h = g.h;
  const seek = (until, combat = true) => {
    for (let i = 0; i < 4900; i++) {
      if (until()) return;
      if (g.result) break;
      if (combat) {
        if (t.active < 0 && !g.target) {
          const lamps = t.rooms
            .filter((r) => r.kind === "light")
            .sort(
              (a, b) => Number(a.cleared) - Number(b.cleared) || Frost.distance(h, a) - Frost.distance(h, b),
            );
          const target = K.vaultOpen(t) ? t.rooms[1] : lamps[0];
          if (!target.cleared || Frost.distance(h, target) > 0.5) g.click(target);
        }
        if (h.hp < g.attributes.hp * 0.52 && h.pots) g.use(5);
        if (g.enemies.length) {
          if (g.nearest(h, 4.6)) g.use(1);
          g.use(3);
          g.use(2);
          g.use(0);
        }
      }
      g.step(0.025);
      g.advance(g.s.time + 25);
    }
    throw Error("stalled " + [z, n.state, n.room, g.time, h.hp, g.result]);
  };
  seek(() => n.state === "enter" && n.arrival.age > 0.57);
  const v = new FrostView(g, $("world"), $("effects"));
  const draw = (name) => {
    v.t = g.time - 0.025;
    v.draw(0.025);
    const gl = v.gl.getContext();
    if (gl.getError() !== gl.NO_ERROR) throw Error("invalid GL state " + name);
    return [
      n.state,
      g.time,
      n.room,
      n.waves[0]?.age,
      n.owner?.hp,
      Math.round(Frost.distance(h, n.owner || n) * 100),
      v.gl.info.render.calls,
    ];
  };
  window.take = (label) => {
    if (label === "enter") return draw(label);
    if (label === "wind") {
      seek(() => n.waves.some((w) => w.age > w.wind - 0.228), false);
      return draw(label);
    }
    if (label === "pulse") {
      const a = n.waves[0];
      seek(() => a.age > a.wind + 0.188, false);
      return draw(label);
    }
    if (label === "echo") {
      const b = n.waves[1];
      seek(() => b.age > b.wind - 0.412, false);
      return draw(label);
    }
    if (label === "solo") {
      FrostStill.start(v);
      const p = v.frozen;
      if (!p.all.includes(n.owner)) throw Error("isolated warden missing");
      while (p.all[p.index] !== n.owner) FrostStill.act(v, "subject");
      FrostStill.act(v, "solo");
      FrostStill.act(v, "hide");
      FrostStill.act(v, "lighting");
      FrostStill.draw(v);
      return [p.radius, p.pitch, p.yaw, p.x, p.y, p.z];
    }
    if (label === "stop") {
      FrostStill.stop(v);
      $("hud").hidden = true;
      return draw(label);
    }
    if (label === "chase") {
      FrostPursuit.start(v);
      return draw(label);
    }
    FrostStill.act(v, label);
    FrostStill.draw(v);
    return label;
  };
}
async function inspect({ context, open, shot, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const save = sailed().s;
  for (let z = 0; z < 3; z++) {
    if ([0, 1, 2].some((i) => i !== z && flag("z" + i))) continue;
    const p = await open();
    await p.evaluate(prepare, { save, z, fine });
    const labels = flag("solo")
      ? ["wind", "solo", "lighting"]
      : ["enter", "wind", "solo", "stop", "pulse", ...(z === 1 ? ["echo"] : []), "chase"];
    for (const name of labels) {
      const state = await p.evaluate((label) => window.take(label), name);
      console.log(z, name, state);
      check();
      if (name !== "stop") await shot(p, z + "-" + name);
    }
    await p.close();
  }
}
desktop("knell-" + w + (fine ? "-fine" : ""), inspect, { width: w, height: h, timeout: 240000 }).catch(
  (e) => {
    console.error(e.stack);
    process.exitCode = 1;
  },
);
