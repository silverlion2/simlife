"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/spoor");
const { R } = O;
const wide = process.argv.includes("--wide");
// Real preceding save at the seal. First guardian goes through the
// one-shot reward, XP, checkpoint and the ordinary trip home.
function afterOath(id = 0, seed = 57145) {
  const { s, g } = world(seed);
  assert(g.roam());
  for (const p of R.sites)
    if (p.kind === "cairn" && p.zone === id) {
      Object.assign(g.h, R.door(p));
      assert(O.interact(g, { id: p.id }));
    }
  const l = S.lairs[id];
  Object.assign(g.h, { x: l.x, z: l.z + (wide ? 3.911 : 2.57), angle: Math.PI });
  g.hit(S.begin(g, id).foe, 99999);
  assert.equal(s.range.stars[id], 1);
  assert(O.leave(g));
  assert(F.load(JSON.stringify(s), s.time));
  return s;
}
// Take the fight in 25ms simulation steps. Hero and enemies retain
// their normal damage, cooldowns, mana, hit reactions and AI.
async function duel(withCounter) {
  const g = window.field,
    C = FrostChannel;
  // React on the first rendered blue circle, even when the software
  // renderer has several slow frames queued after the dialogue closes.
  for (let i = 0; i < 120 && !g.range.spoor?.storm?.pulse; i++)
    await new Promise((resolve) => requestAnimationFrame(resolve));
  const hunt = g.range.spoor,
    h = g.h;
  if (!hunt?.storm?.pulse) throw Error("Missing trial or first storm circle");
  const start = [hunt.age, h.x, h.z, hunt.foe.x, hunt.foe.z];
  let next = g.time + 0.23;
  if (withCounter) {
    // Begin due south of the wolf. Leave the first cut, then dash north
    // over its spent track. The ordinary steering and contact path decides.
    for (let i = 0; i < 96 && !hunt.cast; i++) g.step(0.025);
    const c = hunt.cast;
    if (!c || c.age > 0.38)
      throw Error(
        "No opening after " +
          JSON.stringify([start, hunt.age, hunt.round, c?.age, h.x, h.z, hunt.foe.x, hunt.foe.z])
      );
    const stepTo = (t) => {
      while (c.age < t && hunt.cast === c) g.step(0.025);
    };
    stepTo(0.2);
    g.direction(1, 0);
    stepTo(0.72);
    g.direction(0, 0);
    stepTo(c.first + 0.178);
    g.direction(0, -1);
    g.use(4);
    stepTo(c.first + 0.39);
    g.direction(0, 0);
    g.click(hunt.foe);
    for (let i = 0; i < 71 && !hunt.traced && g.range.spoor === hunt; i++) {
      g.use(0);
      g.step(0.025);
    }
    if (!hunt.traced)
      throw Error(
        "manual crossing failed " +
          JSON.stringify([hunt.age, c.age, c.hit, hunt.foe.x, hunt.foe.z, h.x, h.z, hunt.ribbon])
      );
    next = g.time + 0.12;
  }
  for (let i = 0; i < 1800 && g.range.spoor === hunt; i++) {
    if (h.hp < g.attributes.hp * 0.51 && h.pots > 0 && h.cd[5] <= 0) g.use(5);
    if (g.time >= next && !C.occupied(g)) {
      for (const k of [1, 2, 3]) {
        if (h.cd[k] <= 0 && h.mp >= g.skillCost(k) && C.begin(g, k, null, k === 2 ? hunt.foe : null)) {
          next = g.time + 0.4;
          break;
        }
      }
    }
    g.use(0);
    g.step(0.025);
  }
  for (let n = 0; n < 120 && g.range.anger; n++) g.step(0.025);
  return [g.s.storm.wins[hunt.id], hunt.storm.count, h.hp, hunt.age];
}

function observe() {
  const hud = FrostRoamUI.hud;
  FrostRoamUI.hud = function (g, ...args) {
    window.field = g;
    FrostRoamUI.hud = hud;
    return hud(g, ...args);
  };
}
async function play({ open, context, origin, key, check, ready, shot, saved }) {
  const p = await open(context, "empty");
  const press = (k) => p.keyboard.press(k);
  const action = (a) => p.locator('#content [data-act="' + a + '"]:visible').first();
  const outside = async () => {
    for (const sel of ["#veil", "#transition"]) await p.locator(sel).waitFor({ state: "hidden" });
    await p.waitForFunction(() => window.field?.range?.time > 0);
    check();
  };
  const approach = async () => {
    await p.locator("#roamTalk:visible").waitFor();
    await press("Enter");
    await p.locator("#window[data-page=roamTalk] .ts-room:visible").waitFor();
    check();
  };
  const capture = async (label) => {
    await p.evaluate(() => {
      for (const b of document.querySelectorAll(
        "#content,.ts-room button,.ts-plate,.ts-room,.ts-mod,.ts-case,.ts-cut"
      )) {
        const r = b.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (
          r.left < 0 ||
          r.top < 0 ||
          r.bottom > innerHeight + 1 ||
          r.right > innerWidth + 1 ||
          b.scrollWidth > b.clientWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1
        )
          throw Error("Clipped " + (b.dataset.act || b.id || b.className));
        if (
          b.tagName === "BUTTON" &&
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("button") !== b
        )
          throw Error("Covered action " + b.dataset.act);
      }
    });
    await shot(p, label);
  };
  const enter = async () => {
    await p.goto(origin);
    await ready(p);
    await p.evaluate(observe);
    await press("Shift+g");
    await outside();
  };
  const s = afterOath();
  s.time = Date.now();
  s.sound = false;
  s.paused = true;
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { key, s }
  );
  await enter();
  await approach();
  assert(await action("rwSquall:2").isDisabled());
  await press("ArrowRight");
  await capture("invitation");
  await press("Escape");
  await outside();
  assert(await p.evaluate(() => !window.field.range.spoor));
  await approach();
  await press("Enter");
  const [wins, linked, life, duration] = await p.evaluate(duel, wide);
  await outside();
  console.log("trial", { wins, linked, life, duration });
  assert.equal(wins, 1);
  assert(life > 0);
  const checkpoint = await saved(p);
  assert(checkpoint.storm.offers[0]);
  assert.equal(checkpoint.storm.tack[0], 1);
  assert(checkpoint.storm.best[0] > 0);
  await approach();
  assert(await action("rwTakeStorm").isDisabled());
  await action("rwSpoils:2").click();
  await press("ArrowLeft");
  assert.equal(await action("rwSpoils:1").getAttribute("aria-pressed"), "true");
  assert.equal(!!checkpoint.storm.offers[0].echo, wide);
  const reheat = action("rwTemperStorm");
  const original = await p.locator(".ts-mod").innerText();
  if (wide) {
    assert.equal(await reheat.getAttribute("aria-pressed"), "false");
    await capture("original");
    await press("v");
    assert.equal(await reheat.getAttribute("aria-pressed"), "true");
    const tempered = await p.locator(".ts-mod").innerText();
    assert.notEqual(tempered, original);
    await press("v");
    assert.equal(await p.locator(".ts-mod").innerText(), original);
    await reheat.click();
    assert.equal(await p.locator(".ts-mod").innerText(), tempered);
  } else assert.equal(await reheat.count(), 0);
  const offered = await p.evaluate(
    (v) => FrostStorm.preview(window.field.s, 0, FrostStorm.slots[0][1], v),
    wide ? 1 : 0
  );
  assert(offered?.imprint?.mods.length);
  const preview = await p.locator(".ts-mod").innerText();
  // Try every sealed drop, return a different unclaimed variant, and
  // verify both persistence and combat position before resuming the visit.
  const outpost = () =>
    p.evaluate(() => {
      const { h, s } = window.field;
      return { x: h.x, z: h.z, bag: s.bag, equip: s.equip, storm: s.storm, stock: s.stock };
    });
  const beforeTrial = await outpost();
  await press("y");
  await p.waitForSelector('#sparring[data-state="ready"]');
  await press("b");
  await p.waitForFunction(() => document.querySelector(".sp-count span").textContent.startsWith("已完成"));
  const choices = wide ? 8 : 4;
  assert.equal(await p.locator("#sparring tbody tr").count(), choices);
  assert.match(await p.locator(".sp-count span").innerText(), new RegExp(String(choices * 36)));
  await shot(p, "comparison");
  await p.locator('#sparring [data-sp="seat:1:1"]').click();
  await p.locator('#sparring [data-sp="carry"]').click();
  await p.locator("#sparring").waitFor({ state: "detached" });
  assert.equal(await action("rwSpoils:0").getAttribute("aria-pressed"), "true");
  if (wide) assert.equal(await reheat.getAttribute("aria-pressed"), "false");
  assert.deepEqual(await outpost(), beforeTrial);
  assert.deepEqual((await saved(p)).storm, checkpoint.storm);
  await action("rwSpoils:1").click();
  if (wide) await press("v");
  assert.equal(await p.locator(".ts-mod").innerText(), preview);
  await capture("earned");
  assert((await p.locator(".ts-changes .trial-stats").first().innerText()).trim().length > 0);
  await p.locator(".ts-powers summary").click();
  assert.equal(await p.locator(".ts-powers div:visible").count(), 3);
  await press("c");
  const canvas = p.locator(".ts-case #mannequin");
  await canvas.waitFor();
  assert(
    await canvas.evaluate((c) => {
      const { width, height } = c;
      const image = c.getContext("2d").getImageData(0, 0, width, height).data;
      let a = 0;
      for (let i = 3; i < image.length; i += 4) if (image[i] > 100) a++;
      return a > width * height * 0.015;
    })
  );
  await capture("fitting");
  await action("examine").click();
  await p.locator("#window.inspecting #mannequin").waitFor();
  await action("detail:1").click();
  await press("l");
  await capture("detail");
  await press("Escape");
  assert(await canvas.isVisible());
  assert(!(await p.locator("#window.inspecting").count()));
  await press("ArrowDown");
  assert.equal(await action("rwSpoils:3").getAttribute("aria-pressed"), "true");
  await canvas.waitFor();
  await press("Escape");
  assert(!(await canvas.isVisible()));
  await press("ArrowUp");
  assert.deepEqual(await p.evaluate(() => window.field.s.equip), s.equip);
  assert.deepEqual((await saved(p)).storm, checkpoint.storm);

  // Leave the sealed gear, reload the real checkpoint and take it once.
  await press("Escape");
  await outside();
  await enter();
  await approach();
  await press("ArrowDown");
  await press("ArrowRight");
  if (wide) {
    assert.equal(await reheat.getAttribute("aria-pressed"), "false");
    assert.equal(await p.locator(".ts-mod").innerText(), original);
    await press("v");
  }
  assert.equal(await p.locator(".ts-mod").innerText(), preview);
  assert.equal(await action("rwSpoils:1").getAttribute("aria-pressed"), "true");
  await press("Enter");
  await outside();
  const claimed = await saved(p);
  assert.equal(claimed.storm.offers[0], null);
  assert.equal(claimed.bag.length, checkpoint.bag.length + 1);
  assert.deepEqual(claimed.bag.at(-1), offered);
  assert(F.load(JSON.stringify(claimed), claimed.time));
  await approach();
  assert.equal(await action("rwSquall:2").getAttribute("aria-pressed"), "true");
  assert(await action("rwSquall:3").isDisabled());
  await capture("next");
  await press("ArrowLeft");
  await action("rwStormStart:1").waitFor();
  await press("Escape");
  await outside();
  assert.equal((await saved(p)).storm.wins[0], 1);
}
desktop(wide ? "storm-wide" : "storm", play, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 540,
  timeout: 105000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
