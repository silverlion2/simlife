"use strict";
// Run against the normal PC keyboard and pointer handlers. --flat uses a
// renderer stub for CI so every viewport is tested without a GPU context.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const desktop = require("./pc-fixture");
const flat = process.argv.includes("--flat");
const prefs = "simlife.frost.pier.view.v1";
async function setup() {
  await Art.ready();
  const g = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.51,
  );
  const archive = JSON.stringify(g.s);
  const gl = {
    shadowMap: {},
    setClearColor() {},
    setSize() {},
    renderLists: { dispose() {} },
    getClearColor() {
      return new THREE.Color();
    },
    getClearAlpha() {
      return 0.21;
    },
    getSize() {
      return { x: 211, y: 54 };
    },
    domElement: document.createElement("canvas"),
    render() {},
  };
  const view = { game: g, software: true, quality: "auto", studio: gl, feedback: 0 };
  const before = document.getElementById("loading");
  before.hidden = true;
  const start = FrostArrival.open(view, true, {
    awake() {},
    change() {},
    sweep() {},
    done() {
      throw Error("unexpected confirmation");
    },
  });
  const sample = { pose: 1, phase: 32, yaw: 2, side: 2, lens: 2 };
  const parse = (data) => FrostArrival.viewfinder(JSON.stringify(data));
  const zero = JSON.stringify(parse(null));
  if (JSON.stringify(parse(sample)) !== JSON.stringify(sample)) throw Error("valid preferences");
  for (const value of [
    null,
    {},
    [],
    { ...sample, key: 5 },
    { ...sample, pose: 4 },
    { ...sample, yaw: -2 },
    { ...sample, phase: 181 },
    { ...sample, side: true },
    { ...sample, lens: "2" },
    { ...sample, yaw: 7.1 },
  ])
    if (JSON.stringify(parse(value)) !== zero) throw Error("accepted invalid preferences");
  window.rig = () => JSON.stringify(g.s) === archive;
  window.refresh = () => start.draw(0.17);
}
async function photo({ open, context, shot, check, file, key }) {
  if (flat)
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
  const p = await open();
  if (flat) await p.evaluate(setup);
  await p.waitForSelector("#entryDepart");
  const hit = (key) => p.keyboard.press(key);
  const btn = (inlet) => p.locator('[data-inlet="' + inlet + '"]');
  const tap = (command) => btn(command).click();
  const pref = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), prefs);
  const unfunded = () => p.evaluate((k) => !localStorage.getItem(k), key);
  const render = async (label) => {
    if (flat) await p.evaluate(() => window.refresh());
    const clips = await p.locator("#pierPlate").evaluate((el) => {
      const bad = [];
      for (const actor of el.querySelectorAll(
        "button,output,input,#pierStatus,nav,label,header,footer,div",
      )) {
        if (!actor.clientWidth) continue;
        const r = actor.getBoundingClientRect();
        if (
          r.left < 0 ||
          r.top < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight + 0.5 ||
          actor.clientWidth + 2 < actor.scrollWidth ||
          actor.clientHeight + 2 < actor.scrollHeight
        )
          bad.push([
            actor.id || actor.dataset.inlet || actor.tagName,
            actor.clientWidth,
            actor.scrollWidth,
            r.left,
            r.right,
          ]);
      }
      return bad;
    });
    assert.deepEqual(clips, []);
    if (label) await shot(p, (flat ? "flat-" : "") + label);
  };
  await hit("Shift+Tab");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.inlet), "trial");
  await hit("Tab");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.inlet), "rack");
  await tap("portrait");
  await tap("look:1");
  await p.fill("#entryName", "霜角");
  await hit("Enter");
  await hit("p");
  assert(await p.isVisible("#pierPlate"));
  assert(!(await p.isVisible("#entryDepart")));
  assert(await unfunded());
  await render("rest");
  await hit("2");
  await hit("q");
  await render("back");
  await hit("3");
  await hit("v");
  await render("salute");
  await hit("4");
  await hit("ArrowRight");
  assert.equal(await p.inputValue("#pierMoment"), "15");
  await hit("h");
  assert(!(await p.isVisible("#pierPlate")));
  assert.equal(await p.locator("#entryHaven button:visible").count(), 0);
  await hit("d");
  if (!flat) {
    await shot(p, "clean");
    const png = fs.readFileSync(await file(p, () => hit("F3"), "clean-still.png"));
    assert(png.length > 160000);
    assert.equal(png.readUInt32BE(16), 1920);
    assert.equal(png.readUInt32BE(20), 1200);
  }
  await hit("Tab");
  assert(await p.isVisible("#pierPlate"));
  for (const [width, height] of flat
    ? [
        [960, 600],
        [1280, 720],
        [1366, 768],
        [1920, 1080],
        [1024, 768],
      ]
    : [[960, 600]]) {
    await p.setViewportSize({ width, height });
    await render(width === 960 ? "seek" : null);
  }
  await tap("returnView");
  assert(await p.isVisible("#entryLook"));
  assert.equal(await p.inputValue("#entryName"), "霜角");
  const settings = await pref();
  assert.deepEqual(settings, { pose: 3, yaw: 3, phase: 15, side: 2, lens: 2 });
  await tap("compose");
  assert.equal(await p.inputValue("#pierMoment"), "15");
  assert.equal(await btn("stance:3").getAttribute("aria-pressed"), "true");
  await hit("r");
  await tap("stance:3");
  await p.locator("#pierMoment").focus();
  await hit("End");
  assert.equal(await p.inputValue("#pierMoment"), "180");
  await hit("Escape");
  assert(await p.isVisible("#entryLook"));
  await hit("6");
  await hit("p");
  await hit("2");
  await render("halberd");
  await hit("p");
  assert(await p.isVisible("#entryRack"));
  assert(await unfunded());
  if (flat) assert(await p.evaluate(() => window.rig()));
  check();
}
desktop("composition", photo, { width: 960, height: 600, rig: flat }).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
