"use strict";
// Rank two is unlocked by actually holding the starter gate once. The
// desktop run uses only the normal planning, pursuit and battle commands.
const assert = require("node:assert/strict");
const S = require("../../js/frost/sally");
const F = require("../../js/frost/model");
const { beginner, play } = require("./sally-run");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small");
const width = small ? 960 : 1440, height = small ? 540 : 900;
async function inspect({ context, origin, key, open, ready, saved, shot, check }) {
  const g = beginner();
  const first = play(g, S.create(g, 1));
  assert.equal(first.phase, "won");
  const s = g.s;
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const page = await open(context, "empty");
  await page.clock.setFixedTime(s.time);
  await page.evaluate(([key, s, tier]) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", tier);
  }, [key, s, small ? "fast" : "fine"]);
  await page.goto(origin);
  await ready(page);
  await page.evaluate(() => {
    const draw = FrostSouth.draw;
    let fired = 0, land = 0, struck = 0;
    FrostSouth.draw = (v, dt) => {
      draw(v, dt);
      const d = v.south;
      if (!d) return;
      const m = d.invaders;
      const r = d.sally?.r;
      if (m) {
        if (m.vfx.shells.count) fired++;
        if (m.vfx.rings.count) land++;
        if (m.vfx.chips.count) struck++;
      }
      window.readRaid = () => {
        const foe = r?.foes.find(e => e.kind === 1);
        const q = m?.bodies.get(foe?.id);
        return {
          phase: r?.phase, live: !!d.invaders, t: r?.time, paused: r?.paused, speed: r?.speed,
          foe: foe?.id, shot: r?.shots.some(p => p.kind === "shell" && p.age > 0.017), follow: d.sally?.follow?.id,
          h: d.pose.h, action: foe?.action?.t, armed: foe?.action?.wind, fine: q?.fine, visible: q?.group.visible,
          fired, land, struck, mesh: v.gl.info.memory.geometries, draw: v.gl.info.render.calls,
        };
      };
    };
  });
  const keypress = k => page.keyboard.press(k);
  const read = () => page.evaluate(() => window.readRaid());
  const wait = fn => page.waitForFunction(fn, undefined, { timeout: 145000 });
  async function snap(name) {
    await page.mouse.move(width - 2, 3);
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
    const row = await read();
    console.log(name, row);
    await shot(page, name);
    return row;
  }
  const act = cmd => page.locator('[data-sally="' + cmd + '"]:visible').first().click();
  await keypress("F6");
  await page.locator('#southHud [data-sq="sally"]:visible').first().waitFor();
  await keypress("F5");
  await page.locator('[data-sq="garrison:2"]:visible').first().click();
  await wait(() => window.readRaid?.().phase === "plan");
  await keypress("t");
  await keypress("Space");
  await wait(() => window.readRaid().foe != null);
  await keypress("Space");
  await act("foe:1");
  const group = await snap("intercept");
  assert(group.paused && group.foe === group.follow && group.visible);
  await keypress("Space");
  await wait(() => window.readRaid().t > 11.54);
  await keypress("Space");
  for (let i = 0; i < 8; i++) await keypress("=");
  for (let i = 0; i < 2; i++) await keypress("q");
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(width / 2, height / 2 - 111);
  await page.mouse.up({ button: "middle" });
  await keypress("t");
  await keypress("Space");
  await wait(() => window.readRaid().shot);
  await keypress("Space");
  const salvo = await snap("salvo");
  assert(salvo.fired && salvo.land && salvo.paused && salvo.fine && salvo.visible);
  await keypress("h");
  await wait(() => !document.getElementById("notice").textContent);
  const clean = await snap("broadside");
  assert.equal(salvo.t, clean.t);
  await keypress("h");
  await keypress("Escape");
  await act("return");
  await wait(() => !window.readRaid().live);
  assert.deepEqual((await saved(page)).bastion.muster, s.bastion.muster);
  check();
}
if (require.main === module)
  desktop("invaders-pc-" + width, inspect, { width, height, timeout: 180000 }).catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { inspect };
