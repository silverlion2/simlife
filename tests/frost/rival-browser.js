"use strict";
// Start from two legitimate earlier campaigns at the same site. All
// inputs after load, including retry and the return trip, use the PC UI.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F, P, B, M, J, roundTrip } = require("./hunt-fixture");
const { route } = require("./lightkeeper");
const T = require("../../js/frost/pacesetter");
function baseline() {
  const base = route().g.s;
  let seed = 47296;
  const s = F.load(JSON.stringify(base), base.time);
  const g = new F.World(
    s,
    () => {},
    () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  );
  assert(P.choose(s, 1));
  for (const q of [2, 1]) {
    assert(g.enterMoot(0, 1, q));
    for (let i = 0; i < 3900 && !g.result; i++) {
      const { moot: m, h } = g;
      if (m.draft) assert(M.choose(g, m.draft[q], m.revision));
      // Take a long line around the archers, then return through the gate.
      const t = g.time;
      if (t < 6) g.direction(Math.cos(t * 1.41), -Math.sin(t * 1.41));
      else g.direction(0, 0);
      if (i === 47 || i === 173) g.use(4);
      if (i === 85 || i === 171) B.cast(g);
      if (t > 6) {
        const b = m.field.flag;
        if (!b || b.age > 1.25) B.cast(g);
        if (i % 5 === 0) g.use(1 + (i % 3));
        g.use(0);
      }
      if (h.hp < g.attributes.hp * 0.5) g.use(5);
      g.step(0.025);
    }
    assert.equal(g.result, "victory");
    assert(T.read(s.fights[0]).flags.length > 0);
    g.home();
  }
  s.sound = false;
  s.time = Date.now();
  roundTrip(s);
  return s;
}
function observe() {
  const hud = FrostMootUI.hud;
  FrostMootUI.hud = (g, v, ...args) => {
    window.raceProbe = { g, v };
    FrostMootUI.hud = hud;
    return hud(g, v, ...args);
  };
}
async function run({ open, context, key, origin, ready, act, shot, saved, check }) {
  const s = baseline(),
    target = s.fights[1],
    prior = s.fights.slice(0, 2);
  const p = await open(context, "empty");
  await p.evaluate(
    ({ s, key }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { s, key }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(observe);
  const go = (k) => act(p, k),
    press = (k) => p.keyboard.press(k);
  const see = (k) => p.locator('#window[data-page="' + k + '"]:visible').waitFor();
  const snap = () =>
    p.evaluate(() => {
      const { g, v } = window.raceProbe,
        m = g.moot;
      return {
        stage: g.wave,
        time: g.time,
        result: g.result,
        hp: g.h.hp,
        mp: g.h.mp,
        cards: !!m?.draft,
        visible: v.pacer?.root.visible,
        hidden: m?.rival?.hide,
        flag: m?.field?.flag?.age,
        armor: m?.standard,
        ready: m?.field?.lock,
        millis: m?.rival?.record.ms,
        landing: !!v.pacer?.root.parent,
        error: v.gl.getContext().getError(),
      };
    });
  async function live() {
    await p.locator("#transition").waitFor({ state: "hidden" });
    await p.locator("#mootOrders .mh-rival:visible").waitFor();
  }
  await press("F9");
  await see("battles");
  await go("battlePick:1");
  await go("raceBook");
  await see("footrace");
  await press("3");
  await press("BracketLeft");
  await press("ArrowRight");
  await shot(p, "study");
  await press("Escape");
  await see("battles");
  assert.equal(await p.locator(".jr-card.active").getAttribute("data-act"), "battlePick:1");
  await go("raceBook");
  await press("F9");
  await see("battles");
  await go("raceBook");
  await go("frStart");
  await live();
  await p.waitForFunction(() => window.raceProbe.v.pacer?.root.visible && window.raceProbe.g.time > 0.75);
  const first = await snap();
  assert.equal(first.millis, target.ms);
  assert.equal(first.armor, 2);
  assert(!first.hidden && first.landing && first.visible);
  await shot(p, "run");
  await press("F3");
  await p.locator("#stillHud:visible").waitFor();
  assert.equal((await snap()).visible, false);
  await press("F3");
  await live();
  await p.waitForFunction(() => window.raceProbe.v.pacer?.root.visible);
  await p.locator(".mh-rival:visible").click();
  assert((await snap()).hidden);
  await press("m");
  await see("mootField");
  const paused = await snap();
  await p.locator('#window button[data-act="raceToggle"]').click();
  await shot(p, "pause");
  assert(!(await snap()).hidden);
  assert.equal((await snap()).time, paused.time);
  await press("m");
  await live();
  await press("z");
  for (let stage = 1; stage <= 3; stage++) {
    await p.keyboard.down("j");
    try {
      for (let i = 0; i < 100; i++) {
        const b = await snap();
        if (b.result || b.cards) break;
        if (b.hp < 150) await press("f");
        if (b.flag > 1.25 || (b.flag === undefined && !b.ready)) await press("z");
        if (b.mp > 15) await press(["e", "q", "r"][i % 3]);
        await p.waitForFunction((t) => {
          const { g } = window.raceProbe;
          return g.result || g.moot.draft || g.time > t + 0.25;
        }, b.time);
        check();
      }
    } finally {
      await p.keyboard.up("j");
    }
    if (stage === 3) break;
    await see("mootDraft");
    assert.match(await p.locator(".mh-brief").textContent(), /追影/);
    if (stage === 1) await shot(p, "split");
    await press("2");
    await press("Enter");
    await live();
  }
  await see("result");
  const end = await snap();
  assert.equal(end.result, "victory");
  assert.equal(end.error, 0);
  await p.locator(".rv-summary").waitFor();
  const clock = await p.locator(".rv-card").textContent();
  await shot(p, "finish");
  const a = await saved(p);
  assert.deepEqual(a.fights.slice(1, 3), prior);
  assert.equal(J.readHunt(a.fights[0].hunt).standard, 2);
  assert(T.read(a.fights[0]));
  roundTrip(a);
  await go("retry");
  await live();
  assert.equal((await snap()).millis, target.ms);
  await press("m");
  await see("mootField");
  await go("leave");
  await see("leave");
  await go("home");
  await p.waitForFunction(() => window.raceProbe.g.town);
  assert(!(await snap()).landing);
  await press("F9");
  await see("battles");
  await go("raceBook");
  await see("footrace");
  await go("frOverlay");
  await press("2");
  await shot(p, "compare");
  assert.deepEqual((await saved(p)).fights[0], a.fights[0]);
  console.log(
    "PASS select prior, hide, freeze, splits, finish, retry and compare",
    clock,
    target.ms,
    a.fights[0].ms
  );
  check();
}
if (require.main === module)
  desktop("rival", run, { width: 960, height: 600, timeout: 65000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { run, baseline };
