"use strict";
// Signed day-one plots observed via F6, J and street prompts. No material
// grants: the cold start spends its opening wheat on three lawful shifts.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  B = require("../../js/frost/borough");
const C = require("../../js/frost/civic"),
  O = require("../../js/frost/ordinance");
const desktop = require("./pc-fixture");
const mill = B.index(6, 4),
  oven = B.index(9, 4);
const small = process.argv.includes("--small"),
  width = small ? 960 : 1536,
  height = small ? 540 : 960;
function fresh(cold) {
  const g = new F.World(F.initial(0)),
    s = g.s;
  assert(C.develop(g, B.quote(s, B.settlement())));
  assert(C.edictApply(g, C.edictQuote(g, O.policy(s)).ticket));
  assert(B.regulate(g, 1));
  if (cold) {
    assert(C.develop(g, B.quote(s, [{ op: "priority", at: mill, priority: 0 }])));
    for (let i = 0; i < 3; i++) C.advance(s, F.route(s), C.pace, true);
    assert.equal(s.civic.goods[0], 0);
  }
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
async function run({ context, origin, key, open, ready, shot, check, saved }) {
  for (const [at, name] of [
    [oven, "bakery"],
    [mill, "field"],
    [oven, "cold"],
  ]) {
    if (process.argv.includes("--bakery") && name !== "bakery") continue;
    if (process.argv.includes("--field") && name !== "field") continue;
    const cold = name === "cold",
      s = fresh(cold);
    const p = await open(context, "empty");
    s.time = Date.now();
    await p.clock.setFixedTime(s.time);
    await p.evaluate(
      ([k, state, quality]) => {
        localStorage.setItem(k, JSON.stringify(state));
        localStorage.setItem("frost.quality", quality);
      },
      [key, s, small ? "fast" : "fine"],
    );
    await p.goto(origin);
    await ready(p);
    await p.evaluate((at) => {
      const step = Art.hammers.step;
      Art.hammers.step = (d, dt, v = d.view) => {
        step(d, dt, v);
        window.shift = () => {
          const stall = d.life.getObjectByName("南堤今夜出货");
          const batch = stall?.userData.sites.find((t) => t.at === at);
          if (!batch) return null;
          const focus = d.pose && Art.survey.project(d, batch.x, batch.z, 1.517);
          const rig = d.life.getObjectByName(batch.kind ? "揉面台" : "收割台");
          return {
            focus,
            selected: d.selected,
            street: !d.pose,
            amount: batch.amount,
            kind: batch.kind,
            active: !!rig?.visible && rig.userData.site === at,
            smoke: [...d.life.userData.actors.keys()].some((k) => k.startsWith("s/" + at + "/")),
            detail: document.querySelector("#strollNear").innerText,
          };
        };
      };
    }, at);
    const press = (k) => p.keyboard.press(k),
      read = () => p.evaluate(() => window.shift?.());
    await press("F6");
    await p.waitForFunction(() => window.shift?.()?.focus);
    const { focus } = await read();
    await p.mouse.dblclick(focus.x, focus.y);
    await p.waitForFunction((at) => window.shift().selected === at, at);
    await p.mouse.move(3, 4);
    await shot(p, name + "-desk");
    await press("j");
    await p.waitForFunction(() => window.shift?.()?.street && window.shift().detail.includes("今夜"));
    const state = await read();
    console.log(name, state);
    await shot(p, name);
    assert.equal(state.amount, cold ? 0 : 3);
    assert.equal(state.active, !cold);
    assert.equal(state.smoke, !cold && at === oven);
    assert.match(state.detail, cold ? /今夜缺小麦/ : at === oven ? /今夜面包 \+3/ : /今夜小麦 \+3/);
    if (cold) assert.match(state.detail, /上夜全堤烤 3/);
    if (!small && !cold && process.argv.includes("--study")) {
      await press("h");
      for (let i = 0; i < 3; i++) await press("=");
      await press("l");
      await shot(p, name + "-sun");
      if (process.argv.includes("--dusk")) {
        await press("l");
        await shot(p, name + "-dusk");
      }
    }
    assert.deepEqual((await saved(p)).civic.south.tiles, s.civic.south.tiles);
    await p.close();
    check();
  }
}
if (require.main === module)
  desktop("harvest-" + width, run, { width, height, timeout: 175000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
