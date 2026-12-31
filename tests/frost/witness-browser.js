"use strict";
// Start with both stones read. Only the browser's display clock is
// controlled during the fight. Every command is a keyboard or mouse input.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/spoor");

function clearing() {
  const { s, g } = world(8315);
  assert(g.roam());
  for (const p of O.R.sites)
    if (p.kind === "cairn" && p.zone === 0) {
      Object.assign(g.h, O.R.door(p));
      assert(O.interact(g, { id: p.id }));
    }
  const l = S.lairs[0];
  Object.assign(g.h, { x: l.x, z: l.z + 3.9 });
  O.remember(g);
  assert(O.leave(g));
  assert(S.unlocked(s, 0));
  assert(F.load(JSON.stringify(s), s.time));
  return s;
}

async function play({ open, origin, context, key, shot, ready, check }) {
  const p = await open(context, "empty");
  const s = clearing();
  s.time = Date.now();
  s.sound = false;
  await p.clock.install({ time: new Date(s.time) });
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const hud = FrostRoamUI.hud;
    FrostRoamUI.hud = function (g, ...args) {
      window.field = g;
      FrostRoamUI.hud = hud;
      return hud(g, ...args);
    };
  });
  const press = (k) => p.keyboard.press(k);
  const visible = (sel) => p.locator(sel).isVisible();
  const tap = async (sel) => {
    const b = await p.locator(sel).boundingBox();
    assert(b, sel);
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const info = () =>
    p.evaluate(() => {
      const g = window.field,
        h = g.range.spoor,
        c = h?.cast;
      return {
        x: g.h.x,
        z: g.h.z,
        hp: g.h.hp,
        t: g.time,
        age: c?.age ?? -1,
        gold: FrostSpoor.signing(c),
        traced: h?.traced,
        dash: g.h.dash,
        stars: g.s.range.stars[0],
        pots: g.h.pots,
      };
    });
  const advance = async (ms) => {
    await p.clock.fastForward(ms);
    return info();
  };
  const tickUntil = async (fn) => {
    let q = await info();
    for (let i = 0; i < 24 && !fn(q); i++) q = await advance(107);
    assert(fn(q), JSON.stringify(q));
    return q;
  };
  const enabled = () => p.evaluate(() => JSON.parse(localStorage.getItem("frost.pc.v1") || "{}").review);
  await press("Shift+g");
  await p.locator("#transition").waitFor({ state: "hidden" });
  await p.waitForFunction(() => window.field?.range?.time > 0);
  await p.locator("#roamTalk:visible").waitFor();
  await press("Enter");
  const go = '[data-act="rwTrial"]';
  await p.locator(go).waitFor();
  await p.clock.pauseAt(new Date(await p.evaluate(() => Date.now() + 2900)));
  await tap(go);
  await advance(107);
  await press("F3");
  assert(await visible("#recordOath"));
  assert(!(await visible("#reviewHead")));
  assert(!(await enabled()));
  await shot(p, "offer");
  await tap("#recordOath");
  assert.equal(await enabled(), 1);
  await press("F3");
  await tickUntil((q) => q.age >= 0.175);
  await p.keyboard.down("d");
  for (let i = 0; i < 4; i++) await advance(124);
  await p.keyboard.up("d");
  const gold = await tickUntil((q) => q.gold);
  console.log("Gold", gold);
  await advance(150);
  await p.keyboard.down("w");
  await press("Space");
  const step = await advance(103);
  await p.keyboard.up("w");
  assert(step.dash > 0 && step.dash <= 0.128, "no early window " + JSON.stringify(step));
  await press("j");
  await advance(26);
  assert(await visible('#strokes.held[data-stroke="0"]'));
  const cut = await tickUntil((q) => q.traced === 1);
  assert.equal(cut.hp, gold.hp);
  await advance(127);
  await press("F3");
  assert(await visible("#reviewWitness"));
  assert(!(await visible("#recordOath")));
  const held = await info();
  await press("y");
  const title = () => p.locator("#stillTitle").textContent();
  assert.match(await title(), /走位/);
  const labels = await p.locator("#reviewPhases button").allTextContents();
  console.log("Observed", labels);
  assert(labels.includes("金纹"));
  assert(labels.includes("踏印"));
  assert(labels.includes("追斩"));
  await tap('#reviewPhases button:text-is("踏印")');
  assert.match(await p.locator("#reviewTravel").textContent(), /踏印/);
  await advance(18);
  await shot(p, "read");
  await tap('#reviewPhases button:text-is("追斩")');
  assert.match(await p.locator("#reviewTravel").textContent(), /追斩/);
  await press("ArrowLeft");
  await press("ArrowRight");
  await advance(18);
  await shot(p, "strike");
  await press("b");
  await advance(60);
  assert(!(await visible("#reviewBar")));
  await press("b");
  await advance(60);
  assert(await visible("#reviewBar"));
  await press("Home");
  await press("Space");
  await advance(130);
  await press("End");
  await advance(40);
  assert.deepEqual(await info(), held);
  await press("F3");
  assert(!(await visible("#stillHud")));
  const after = await advance(90);
  assert(after.t > held.t && after.traced === 1 && after.stars === 0);
  await p.clock.resume();
  await press("Escape");
  await p.locator('[data-act="controls"]:visible').first().click();
  await p.locator('[data-act="adjust:review,0"]:visible').first().click();
  assert.equal(await enabled(), 0);
  check();
  console.log("Early tap, in-field opt-in, review controls, resume and disable", cut);
}
desktop("witness-input", play, { width: 1024, height: 600, timeout: 240000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
