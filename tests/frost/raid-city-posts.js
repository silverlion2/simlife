"use strict";
// Paid duty in the same encounter at two sites. Simulate through the
// world clock, then frame the result with F3 orbit, pan and zoom. Run
// with --gate for the gate crew, --fine for a 1536 x 864 portrait.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { harbor, beginner, city } = require("./raid-run");
const Raid = require("../../js/frost/raid"),
  Gate = require("../../js/frost/gatewatch");
const fine = process.argv.includes("--fine"),
  gate = process.argv.includes("--gate");
const width = fine ? 1536 : 960;

async function prepare({ s, at, fine, gate }) {
  await Art.ready();
  const $ = (name) => document.getElementById(name);
  $("loading").hidden = $("hud").hidden = $("entryHaven").hidden = true;
  localStorage.setItem("frost.quality", fine ? "fine" : "fast");
  const g = new Frost.World(
    Frost.load(JSON.stringify(s), s.time),
    () => {},
    () => 0.41,
  );
  if (!g.enterRaid(at)) throw Error("No matching store");
  const v = new FrostView(g, $("world"), $("effects")),
    S = FrostStill;
  const r = g.raid,
    q = r.watch;
  const find = (name) => v.scene.getObjectByName(name);
  function wait(until) {
    if (v.frozen) S.stop(v);
    $("hud").hidden = true;
    for (let i = 0; !until(); i++) {
      if (g.result || i > 1220) throw Error("No duty event");
      g.step(0.02);
      g.advance(g.s.time + 20);
    }
    v.t = g.time - 0.02;
    v.draw(0.02);
  }
  function portrait(subject, target, bias, pitch, zoom, level, shift) {
    S.start(v);
    S.act(v, "hide");
    S.act(v, "reset");
    const p = v.frozen;
    for (let i = 0; i < p.all.length && p.all[p.index] !== subject; i++) S.act(v, "subject");
    if (subject !== p.all[p.index]) throw Error("No observer");
    function sweep(x, y, pan) {
      p.drag = { id: 0, x: 0, y: 0, pan };
      S.drag(v, { pointerId: 0, clientX: x, clientY: y });
      S.release(v);
    }
    const dx = target.x - p.x,
      dz = target.z - p.z;
    const yaw = gate ? target.angle + bias : Math.atan2(-dz, dx) + Math.PI + bias;
    const pan = dx * Math.cos(yaw) - dz * Math.sin(yaw) + shift;
    S.zoom(v, zoom);
    sweep((p.yaw - yaw) / 0.005, (pitch - p.pitch) / 0.0041, false);
    sweep((-pan * v.h) / p.radius, ((level - p.y) * v.h) / p.radius, true);
    if (p.light !== 1) S.act(v, "lighting");
    S.draw(v);
  }
  function bow() {
    const u = r.stations[0];
    g.direction(-1, 0);
    wait(() => g.h.x <= -4.76);
    g.direction(0, 0);
    wait(() => u.draw >= 0.324);
    const origin = g.time;
    const body = find("Tower arbalest · " + FrostBorough.address(u.i));
    return (name) => {
      const [time, ...lens] = {
        sight: [0],
        back: [0, Math.PI - 0.517, 0.328, -4, 7.18, -0.291],
        loose: [0.04, 0.083, 0.242, -4, 7.185, 0.342],
        recoil: [0.098, -0.176, 0.293, -1, 7.199, 0.572],
        span: [1.017, 0.343, 0.196, -4, 7.14, 0.261],
        load: [2.226, -0.028, 0.287, -3, 7.149, 0.12],
      }[name];
      if (time) wait(() => g.time >= origin + time - 0.0001);
      if (name !== "sight") portrait(g.h, body.position, ...lens);
      return {
        visible: body.visible,
        posted: body.userData.officer === u.id && r.crew[0].includes(u.id),
        software: !!Art.software,
        triangles: body.userData.hitSurface.draw.geometry.index.count / 3,
        shots: q.shots,
        hits: q.hits,
        carrying: body.getObjectByName("Windlass · carried quarrel").scale.x > 0.9,
        flight: q.flights.some((f) => f.u === u),
      };
    };
  }
  function stockade() {
    g.click(FrostRaid.Road.point(FrostBorough.index(11, 9)));
    wait(() => q.blocks === 1);
    return (name) => {
      if (v.frozen) S.stop(v);
      const now = g.time;
      if (name === "catch") wait(() => g.time - now > 0.071);
      if (name === "recovery") wait(() => g.time - now > 0.521);
      if (name === "repair" || name === "clamp") {
        if (name === "clamp") wait(() => !r.joinery && r.lost > 32);
        if (!FrostRaid.repair(g)) throw Error("No paid repair");
        wait(() => r.joinery < 2.833);
      }
      if (name === "secured") wait(() => !r.joinery);
      const lens = {
        catch: [-0.47, 0.13, -1, 1.367, -0.333],
        recovery: [-0.11, 0.087, -1, 1.369, -0.22],
        repair: [-0.34, 0.201, -2, 1.228, -0.114],
        clamp: [-0.12, 0.131, -2, 1.217, -0.156],
        secured: [-0.269, 0.281, 0, 1.343, -0.302],
      }[name];
      portrait(g.enemies[0], r.door, ...lens);
      return {
        lights: r.crew[2].map((id) => find("Shield boss · " + id).visible),
        crew: r.crew[1].map((id) => find("Joiner screw · 0 · " + id).parent.visible),
        repairs: r.repairs,
        joinery: r.joinery,
        blocks: q.blocks,
        splint: find("Carpenter · splint").visible,
      };
    };
  }
  const scene = gate ? stockade() : bow();
  window.survey = (name) => {
    const info = scene(name),
      gl = v.gl.getContext();
    if (gl.getError() !== gl.NO_ERROR) throw Error("GL error " + name);
    return info;
  };
}
async function survey({ context, open, check, shot }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open(),
    g = harbor(gate ? city : beginner),
    at = Raid.stores(g.s)[0];
  if (gate) {
    const L = Raid.B.larder;
    for (const [i, id] of g.s.bastion.muster.order.entries()) Gate.equip(g, id, i % 2 ? 2 : 1);
    for (let i = 0; i < 2; i++) assert(L.sign(g, L.quote(g, at, "transfer", 1, 1)));
  }
  await p.evaluate(prepare, { s: g.s, at, fine, gate });
  const frames = gate
    ? ["catch", "recovery", "repair", "clamp", "secured"]
    : ["sight", "back", "loose", "recoil", "span", "load"];
  for (const [i, frame] of frames.entries()) {
    const info = await p.evaluate((name) => window.survey(name), frame);
    check();
    if (gate) {
      assert(info.blocks >= 1);
      if (i < 2) assert.deepEqual(info.lights, [!i, true]);
      assert.equal(info.repairs, Math.min(2, Math.max(0, i - 1)));
      assert.equal(info.splint, i >= 3);
      assert.deepEqual(info.crew, [i >= 2, i >= 2]);
      assert.equal(info.joinery > 0, i === 2 || i === 3);
    } else {
      assert(info.visible && info.posted);
      assert(info.triangles < (i === 0 && info.software ? 10000 : 30000));
      assert.equal(info.shots, Number(i >= 2));
      assert.equal(info.flight, i === 2 || i === 3);
      assert.equal(info.hits, Number(i >= 4));
      assert.equal(info.carrying, frame === "load");
    }
    await shot(p, frame);
  }
}
desktop((gate ? "raid-shields-" : "raid-watchshot-") + width, survey, {
  width,
  height: (width * 9) / 16,
  source: true,
  timeout: 180000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
