"use strict";
// Return to the same paid, connected gate as the award portrait. The
// selection and zoom are ordinary mouse events on the parcel itself.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { earn } = require("./laurels-pc");
const F = require("../../js/frost/model");
const W = require("../../js/frost/winter");
const small = process.argv.includes("--small");
const width = small ? 960 : 1536, height = small ? 540 : 960;
async function run({ context, origin, key, open, ready, shot, check, saved }) {
  const s = earn();
  assert(W.hoist(new F.World(s), 2));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([k, state, quality]) => {
    localStorage.setItem(k, JSON.stringify(state));
    localStorage.setItem("frost.quality", quality);
  }, [key, s, small ? "fast" : "fine"]);
  await p.goto(origin);
  check();
  await ready(p);
  await p.evaluate(() => {
    const base = Art.watchfire.step;
    Art.watchfire.step = (v, q, street) => {
      base(v, q, street);
      window.signals = () => {
        const group = q.life.getObjectByName("南堤烽火");
        const at = (col, row) => {
          if (street) return null;
          const spot = FrostBorough.point(FrostBorough.index(col, row));
          return Art.survey.project(q, spot.x, spot.z, 5.216);
        };
        return {
          flames: group?.children[0]?.count, clock: group?.children[0]?.userData.time.value,
          bodies: group?.children.length, smoke: group?.children[1]?.geometry.instanceCount,
          camera: !!street, steps: group?.children[0]?.material.defines.STEPS,
          frame: q.pose?.frame?.at, middle: at(8, 1), west: at(6, 1),
        };
      };
    };
  });
  const keypress = (cmd) => p.keyboard.press(cmd);
  const settle = () => p.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  async function scene(name) {
    await p.mouse.move(6, 10);
    await settle();
    await shot(p, name);
    const report = await p.evaluate(() => window.signals());
    console.log(name, report);
    assert.equal(report.flames, 3);
    assert.equal(report.bodies, 2);
    return report;
  }
  await keypress("F6");
  await p.waitForFunction(() => window.signals?.().flames === 3);
  const first = await scene("wall");
  await p.mouse.dblclick(first.middle.x, first.middle.y);
  const middle = await scene("gate");
  assert.equal(middle.frame, 25);
  assert(middle.clock > first.clock);
  await p.mouse.dblclick(middle.west.x, middle.west.y);
  const west = await scene("tower");
  assert.equal(west.frame, 23);
  assert.equal(west.steps, small ? 11 : 21);
  await keypress("l");
  await scene("tower-night");
  await keypress("j");
  await p.waitForFunction(() => window.signals?.().camera);
  const street = await scene("street");
  assert.equal(street.steps, small ? 11 : 21);
  assert.deepEqual((await saved(p)).civic.winter, s.civic.winter);
  check();
}
desktop("watchfire-pc-" + width, run, { width, height, timeout: 115000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
