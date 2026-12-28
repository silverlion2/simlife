"use strict";
// Reproduce the five blueprint fittings as a geometry/lighting review.
// Use the same baked parcel, atlas, shader and draw batches as the city.
// Run node tests/frost/manor-pc.js --source for model proofs.
// Append --ward to play an occupied district via F6, mouse orbit and J.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const D = require("../../js/frost/architect");
const proofs = D.families.house.designs;
async function inspect({ context, open, shot }) {
  await context.route("**/play.js", (route) => route.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  await p.evaluate(async () => {
    await Art.ready();
    const { T } = Art;
    const view = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    view.setSize(innerWidth, innerHeight);
    document.body.replaceChildren(view.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color(0x17232c);
    const key = new T.DirectionalLight(0xffdfb4, 3.21);
    key.position.set(4.1, 5.9, 5.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 7, bottom: -5, near: 0.1, far: 23 });
    key.shadow.normalBias = 0.012;
    key.shadow.bias = -0.00028;
    view.shadowMap.enabled = true;
    view.shadowMap.type = T.PCFShadowMap;
    const rim = new T.DirectionalLight(0x9dceff, 2.86);
    rim.position.set(-2.9, 3.1, -4);
    scene.add(new T.HemisphereLight(0xfff9ee, 0xcbb4b9, 1.69), key, rim);
    let tile;
    window.inspection = ({ craft, c, h, l, permit, season, angle, tilt, close }) => {
      if (tile) Art.release(tile);
      const t = { at: 24, k: 1, r: 0, c, l, h, craft, permit };
      tile = Art.parcels.fitting(t, season);
      scene.add(tile);
      const span = craft ? Art.manor.height(t) : 3.58 + FrostBorough.deeds.building(t) * 1.37;
      const field = close === 2 ? 2.09 : close ? 3.54 : Math.max(span + 2.157, 6.26);
      const x = ((field * innerWidth) / innerHeight) * 0.5;
      const camera = new T.OrthographicCamera(-x, x, field / 2, -field / 2, 0.05, 54);
      const y = close === 2 ? 1.239 : close ? 1.374 : span * 0.465;
      const aim = close === 2 ? -1.031 : 0;
      camera.position.set(14 * Math.sin(angle) + aim, y + tilt * 14, 14 * Math.cos(angle));
      camera.lookAt(aim, y, 0);
      view.render(scene, camera);
      return [view.info.render.calls, view.info.render.triangles];
    };
  });
  const render = async (
    label,
    craft,
    c,
    angle,
    tilt = 0.429,
    close = false,
    season = 1,
    h = 2,
    l = 1,
    permit = undefined,
  ) => {
    const [calls, n] = await p.evaluate((data) => window.inspection(data), {
      craft,
      c,
      h,
      l,
      permit,
      season,
      angle,
      tilt,
      close,
    });
    assert(calls <= 8 && n > 1000 && n < 10600);
    await shot(p, label);
  };
  for (let i = 0; i < proofs.length; i++) {
    const [, craft, c] = proofs[i];
    await render("house-" + i, craft, c, [0.497, -0.511, 0.633, 0.582, 0.649][i]);
  }
  await render("street", "122343241", 0, -0.101, 0.076, true);
  await render("hearth", "435234144", 2, 2.613, 0.341, false, 3, 17);
  await render("registered", "000211112", 1, 0.548, 0.454, false, 2, 1, 4, 1);
  await render("scales", undefined, 2, -0.356, 0.1, 2, 1, 1, 4, 2);
  await render("anvil", "314123432", 1, -0.288, 0.072, 2, 2, 6, 3, 1);
  await render("windows", "410312244", 5, 0.516, 0.602, false, 1, 0);
  console.log("PASS five real household fittings, street and reverse");
}

function settled() {
  // Earn the first two extensions at the same grain market used by the
  // player. No paid levels, family count or standing are patched in.
  const F = require("../../js/frost/model"),
    B = require("../../js/frost/borough"),
    C = require("../../js/frost/civic");
  const { build } = require("./sally-run");
  const g = require("./metropolis").metropolis(),
    s = g.s;
  const i = B.index,
    plots = [5, 6, 7, 9, 10];
  const designs = proofs;
  const places = [
    ...B.avenue(8, 0, 8, 6),
    ...B.avenue(4, 4, 12, 4),
    ...B.avenue(4, 2, 12, 2),
    B.place(i(6, 1), 2),
    B.place(i(9, 1), 3),
    B.place(i(7, 1), 7),
    B.place(i(10, 0), 8),
    B.place(i(4, 1), 9),
    ...plots.map((x, j) => ({ ...B.place(i(x, 3), 1, 0, designs[j][2]), craft: designs[j][1] })),
  ];
  build(g, places);
  for (let day = 0; day < 9; day++) C.advance(s, F.route(s), C.pace - s.civic.tick, true);
  build(
    g,
    plots.flatMap((x, j) => [
      { op: "rise", at: i(x, 3), permit: 1 + (j % 2) },
      { op: "rise", at: i(x, 3) },
    ]),
  );

  assert(s.civic.south.tiles.filter((t) => t.k === 1).every((t) => t.l === 3 && t.h >= 9));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
async function district({ context, open, origin, ready, key, shot, saved, check }) {
  const s = settled(),
    p = await open(context, "empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([k, state]) => {
      localStorage.setItem(k, JSON.stringify(state));
      localStorage.setItem("frost.quality", "fine");
    },
    [key, s],
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const arrival = FrostQuayWalk.arrival;
    FrostQuayWalk.arrival = (w, at) => {
      const p = arrival(w, at);
      const center = FrostBorough.point(at);
      window.entrance = p && { x: p.x - center.x, z: p.z - center.z };
      return p;
    };
    const original = FrostSouth.draw;
    FrostSouth.draw = (v, dt) => {
      original(v, dt);
      const d = v.south;
      if (!d) return;
      const at = FrostBorough.index(7, 3);
      const q = FrostBorough.point(at);
      window.house = () => ({
        at,
        selected: d.selected,
        focus: Art.survey.project(d, q.x, q.z, 3.59),
        pitch: d.pose.pitch,
        angle: d.pose.a,
        span: d.pose.h,
        count: d.q.tiles.filter((t) => t.k === 1 && t.craft && t.permit).length,
      });
    };
  });
  const keypress = (k) => p.keyboard.press(k),
    read = () => p.evaluate(() => window.house());
  const settle = async () => {
    await p.mouse.move(7, 9);
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
    await p.waitForFunction(() => !document.querySelector("#notice").textContent, null, { timeout: 19000 });
  };
  const picture = async (label) => {
    await settle();
    assert.deepEqual((await saved(p)).civic.south, s.civic.south);
    await shot(p, label);
    check();
  };
  await keypress("F6");
  await p.waitForFunction(() => window.house?.().focus, null, { timeout: 20000 });
  const { at, focus, count } = await read();
  assert.equal(count, 5);
  await p.mouse.dblclick(focus.x, focus.y);
  await p.waitForFunction((i) => window.house().selected === i, at, { timeout: 13000 });
  await keypress("h");
  await settle();
  const { angle, pitch, span } = await read();
  await p.mouse.move(624, 451);
  await p.mouse.down({ button: "middle" });
  await p.mouse.move(624 + Math.round((angle - 0.276) / 0.006), 451 + Math.round((0.347 - pitch) / 0.004), {
    steps: 2,
  });
  await p.mouse.up({ button: "middle" });
  if (span < 13.8) await keypress("-");
  await picture("district");
  await keypress("=");
  await keypress("=");
  await picture("house");
  await keypress("h");
  await keypress("j");
  await p.waitForSelector("#strollNear", { timeout: 18000 });
  await settle();
  assert.match(await p.innerText("#strollNear"), /石港行馆.*H4.*工匠 3 级/);
  const entry = await p.evaluate(() => window.entrance);
  assert(entry.z > 3 && entry.z < 5.2 && Math.abs(entry.x) < 1.66);
  await picture("charter");
  await keypress("h");
  await picture("porch");
  await keypress("h");
  await keypress("e");
  await p.waitForSelector("#southHud", { timeout: 23000 });
  await p.waitForFunction((i) => window.house().selected === i, at, { timeout: 18000 });
  assert.deepEqual((await saved(p)).civic.south, s.civic.south);
  check();
  console.log("PASS earned worker and merchant charters, measured district and street at H4");
}

const ward = process.argv.includes("--ward");
if (require.main === module)
  desktop(
    ward ? "manor-ward" : "manor",
    ward ? district : inspect,
    ward ? { width: 1440, height: 900, timeout: 108000 } : { width: 780, height: 816, timeout: 90000 },
  ).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { settled };
