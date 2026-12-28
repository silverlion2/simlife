"use strict";
// The actual keyboard and cursor own the workshop. Direct scene access
// only projects one map address and reads back the engine's transform.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const { metropolis } = require("./metropolis");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const width = small ? 960 : 1440,
  height = small ? 540 : 900;
const at = B.index(5, 4);
async function run({ context, origin, key, open, ready, saved, check, shot }) {
  const g = metropolis(),
    s = g.s;
  const roads = B.quote(s, [...B.avenue(8, 0, 8, 6), ...B.avenue(4, 6, 11, 6)]);
  assert(!roads.error && roads.afford && C.develop(g, roads));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    [key, s],
  );
  await p.goto(origin);
  await ready(p);
  const install = async () => {
    await p.evaluate((at) => {
      const draw = FrostSouth.draw;
      FrostSouth.draw = (view, dt) => {
        draw(view, dt);
        const d = view.south;
        if (!d) return;
        const p = FrostBorough.point(at);
        window.plot = Art.survey.project(d, p.x, p.z);
        const rig = d.docks?.userData.trebuchets?.get(at);
        window.found = rig ? [rig.userData.grade, Math.round((2 * rig.rotation.y) / Math.PI), rig.visible] : [];
      };
    }, at);
  };
  const press = (code) => p.keyboard.press(code);
  const wait = () =>
    p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const action = (code) =>
    p
      .locator('#southHud [data-sq="' + code + '"]')
      .first()
      .click({ timeout: 13000 });
  async function choose() {
    const q = await p.evaluate(() => window.plot);
    const over = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, q);
    assert.equal(over, "CANVAS", "address " + B.address(at) + " behind " + over);
    await p.mouse.click(q.x, q.y);
  }
  async function screenshot(label) {
    await p.mouse.move(11, 17);
    await wait();
    await shot(p, label);
    check();
  }
  async function engine(level, rotation) {
    await wait();
    const found = await p.evaluate(() => window.found);
    assert.deepEqual(found, level ? [level, rotation, true] : []);
  }
  const build = async () => {
    await press("Enter");
    await action("build");
    const file = await saved(p);
    assert.deepEqual(F.load(JSON.stringify(file), file.time), file);
    return file.civic.south.tiles.find((t) => t.k === 19);
  };
  await install();
  await press("F6");
  await p.waitForFunction(() => !!window.plot);
  await press("5");
  await action("place:19");
  await choose();
  await screenshot("draft");
  await engine(1, 0);
  assert.deepEqual((await saved(p)).civic.south, s.civic.south);
  await press("Control+z");
  await engine(0);
  await press("Control+y");
  await engine(1, 0);
  assert.equal((await build()).at, at);
  await choose();
  await screenshot("shop");
  await action("improve");
  await engine(2, 0);
  await action("improve");
  await action("spin");
  await engine(3, 1);
  await screenshot("rotated");
  const asset = await build();
  assert.equal(asset.r, 1);
  assert.equal(asset.l, 3);
  await choose();
  await press("j");
  await p.waitForSelector("#strollNear", { timeout: 16000 });
  await p.waitForFunction(() => !document.querySelector("#notice").textContent);
  await screenshot("visit");
  assert.match(await p.innerText("#strollNear"), new RegExp(B.address(at)));
  assert.match(await p.innerText("#strollNear"), /暂无工单/);
  await press("e");
  await p.waitForSelector("#southHud", { timeout: 17000 });
  await engine(3, 1);
  assert.match(await p.innerText(".sq-scroll"), /军械坊/);
  await press("e");
  await press("e");
  await screenshot("inspection");
  await press("h");
  for (let i = 0; i < (small ? 4 : 3); i++) await press("=");
  await p.waitForFunction(() => !document.querySelector("#notice").textContent);
  await screenshot("roof");
  await p.reload();
  await ready(p);
  await install();
  await press("F6");
  await p.waitForFunction(() => !!window.plot);
  await engine(3, 1);
  assert.deepEqual(
    (await saved(p)).civic.south.tiles.find((t) => t.k === 19),
    asset,
  );
  console.log("PASS workshop construction, undo, upgrade, rotation, street inspection and return");
}
if (require.main === module)
  desktop("engineyard-" + width, run, { width, height }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
