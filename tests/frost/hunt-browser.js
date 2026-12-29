"use strict";
// Only the private save/profile is set up ahead of time. Observe the
// shipped HUD, never write a hero, monster, timer, selection or reward.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { world, hunt, roundTrip, F, M, J, P } = require("./hunt-fixture");
function observe() {
  const original = FrostMootUI.hud;
  FrostMootUI.hud = (g, view, ...rest) => {
    window.huntWatch = { g, view };
    FrostMootUI.hud = original;
    return original(g, view, ...rest);
  };
}
async function play({ open, key, origin, context, check, ready, saved, shot, act }) {
  const p = await open(context, "empty");
  const press = (k) => p.keyboard.press(k);
  const click = (id) => act(p, id);
  const button = (id) => p.locator('[data-act="' + id + '"]:visible').first();
  const see = (name) => p.locator('#window[data-page="' + name + '"]:visible').waitFor();
  const live = async () => {
    await p.locator("#mootOrders:visible").waitFor();
    await p.locator("#transition").waitFor({ state: "hidden" });
    await p.waitForFunction(() => window.huntWatch.g.time > 0.12);
  };
  const watch = () =>
    p.evaluate(() => {
      const { g, view } = window.huntWatch;
      const { h, moot: m, gale: r } = g;
      return {
        wave: g.wave,
        life: h.hp,
        max: g.attributes.hp,
        mp: h.mp,
        time: g.time,
        result: g.result,
        zone: g.zone,
        marks: m?.marks,
        flags: m?.score,
        cards: m?.draft,
        field: !!m?.field,
        charge: m?.field?.lock,
        pole: !!m?.field?.flag,
        age: m?.field?.flag?.age,
        casts: m?.casts,
        recalls: m?.recalls,
        aim: !!view.flagAim?.show,
        cues: !!view.battleflag?.mark.visible,
        school: m?.standard,
        refills: m?.redraw,
        standard: m?.order,
        motion: r?.action?.motion,
        errors: view.gl.getContext().getError(),
      };
    });
  const wait = (fn) => p.waitForFunction(fn, null, { timeout: 40000 });
  async function seed(s) {
    s.sound = false;
    s.time = Date.now();
    roundTrip(s);
    await p.goto(origin + "empty");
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
    await p.evaluate(observe);
    await wait(() => window.huntWatch);
    check();
  }
  async function capture(label) {
    await p.evaluate(() => {
      for (const b of document.querySelectorAll(
        ".mh button,.gl-right button,.post-buttons button,#mootOrders button,.pn-foot button"
      )) {
        const r = b.getBoundingClientRect();
        if (!b.clientWidth || !r.height) continue;
        if (
          r.left < -0.5 ||
          r.right > innerWidth + 1 ||
          b.scrollWidth > b.clientWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1
        )
          throw Error("Clipped control " + b.dataset.act + " " + b.textContent);
      }
    });
    await shot(p, label);
  }
  async function finishWave() {
    const before = await watch();
    await p.keyboard.down("j");
    try {
      for (let i = 0; i < 123; i++) {
        const q = await watch();
        if (q.result || q.cards || q.wave !== before.wave) break;
        if (q.life < 0.5 * q.max) await press("f");
        if (q.age > 1.42 || (!q.pole && !q.charge)) await press("z");
        if (q.mp > 12) await press(["e", "r", "q"][i % 3]);
        await p.waitForFunction((t) => {
          const g = window.huntWatch.g;
          return g.result || g.moot.draft || g.time > t + 0.27;
        }, q.time);
        check();
      }
    } finally {
      await p.keyboard.up("j");
    }
    const q = await watch();
    assert.equal(q.errors, 0);
    assert.notEqual(q.result, "defeat", JSON.stringify(q));
    assert(q.cards || q.result, JSON.stringify(q));
  }
  if (!process.argv.includes("--headland")) {
    await seed(F.initial(0));
    await press("Shift+t");
    await see("moot");
    assert(await button("mhHard").isDisabled());
    assert(await button("mhZone:1").isDisabled());
    await capture("first-board");
    await click("gale");
    await see("gale");
    assert.equal(await button("glStart").count(), 0);
    await press("5");
    await capture("locked-headland");
    await press("Escape");
    await see("moot");
    await click("flagstaff");
    await click("staffApply");
    await click("staffBack");
    await see("moot");
    await press("p");
    await see("pennants");
    await click("pennant:1");
    await press("Escape");
    await see("moot");
    await press("3");
    await press("Enter");
    await live();
    assert.equal((await watch()).standard, 1);
    assert.equal((await watch()).school, 2);
    await p.mouse.move(435, 230);
    await p.keyboard.down("z");
    await wait(() => window.huntWatch.view.battleflag.mark.visible);
    const aiming = await watch();
    assert(aiming.aim && aiming.cues && !aiming.casts);
    await p.mouse.click(435, 230, { button: "right" });
    await p.keyboard.up("z");
    assert.equal((await watch()).casts, 0);
    await press("z");
    // Flight and planted time have separate clocks. A distant throw
    // can still be airborne at 310 ms, especially at high frame rates.
    await wait(() => {
      const pole = window.huntWatch.g.moot.field?.flag;
      return pole && !pole.flying && pole.age > 0.31;
    });
    await press("m");
    await see("mootField");
    const paused = await watch();
    await capture("field-help");
    assert.equal(paused.time, (await watch()).time);
    await press("m");
    await live();
    await press("z");
    assert.equal((await watch()).recalls, 1);
    for (let wave = 1; wave <= 3; wave++) {
      if (wave === 2) {
        await p.mouse.move(520, 210);
        await p.keyboard.down("z");
        await wait(() => window.huntWatch.view.battleflag.mark.visible);
        await p.keyboard.up("z");
      }
      await finishWave();
      if (wave === 3) break;
      await see("mootDraft");
      const before = await watch();
      assert.equal(before.wave, wave);
      assert.equal(before.field, false);
      if (wave === 1) {
        assert.equal(before.refills, 1);
        await press("r");
        const after = await watch();
        assert(before.cards.every((id, i) => id !== after.cards[i]));
        assert.equal(after.refills, 0);
        await press("r");
        assert.deepEqual((await watch()).cards, after.cards);
        await capture("choose");
      }
      assert(await button("mhDraw").isDisabled());
      await press(wave === 1 ? "1" : "2");
      assert.equal((await watch()).time, before.time);
      await press("Enter");
      await live();
    }
    await see("result");
    await capture("outcome");
    const end = await saved(p);
    roundTrip(end);
    assert.equal(end.moot.wins[0], 1);
    assert.equal(end.wins[0], 1);
    const r = end.fights[0];
    assert.equal(r.mode, 13);
    const rec = J.readHunt(r.hunt);
    assert.equal(rec.picks.length, 2);
    assert.equal(rec.aid, 3);
    assert.equal(await button("mhAfter:6").count(), 1);
    assert(rec.casts >= 3 && rec.damage > 0);
    await click("mhAfter:2");
    await see("moot");
    await press("2");
    await click("pennants");
    await see("pennants");
    assert.equal(await button("moot").textContent(), "返回猎市");
    await press("Escape");
    await see("moot");
    assert.equal(await button("mhItem:1").getAttribute("aria-pressed"), "true");
    await capture("market");
    await press("Escape");
    await press("Escape");
    await press("F9");
    await p.locator("#battleCompare").waitFor();
    assert.match(await p.locator(".jr-main").textContent(), /会猎/);
    assert.match(await p.locator(".jr-detail").textContent(), /惊雷/);
    await capture("journal");
    await press("F9");
    console.log("PASS normal controls", rec.casts, "casts", rec.aid, "supports", end.moot.marks, "marks");
  }

  // A separate career arrived via ordinary campaign upgrades and three
  // simulated clears. All trades, attacks, records and replays below
  // go through normal controls, including the release archive.
  const { g } = require("./lightkeeper").route(),
    s = g.s;
  g.home();
  assert(P.choose(s, 1));
  for (let zone = 0; zone < 3; zone++) hunt(g, { zone, standard: zone, flags: 3 });
  g.advance(s.time + Math.ceil(g.period * 20001));
  assert(s.pennants.cloth >= 2);
  const rows = M.wares(s);
  const index = rows.findIndex((row) => row.gear.tier === 3);
  const { gear, marks, cloth } = rows[index];
  await seed(s);
  await press("Shift+t");
  await see("moot");
  await click("mhTab:1");
  await press("ArrowDown");
  await capture("book");
  await click("mhTab:2");
  assert.equal(await button("mhItem:" + index).getAttribute("aria-pressed"), "true");
  await click("mhTrade");
  await button("mhPay").waitFor();
  await press("Escape");
  assert((await saved(p)).moot.market);
  await click("mhTrade");
  await capture("checkout");
  const before = await saved(p);
  await click("mhPay");
  await see("bag");
  const after = await saved(p);
  assert.equal(after.moot.market, null);
  assert.equal(before.moot.marks - after.moot.marks, marks);
  assert(after.pennants.cloth >= before.pennants.cloth - cloth);
  assert.deepEqual(after.bag.at(-1), gear);
  roundTrip(after);
  await p.reload();
  await ready(p);
  await p.evaluate(observe);
  assert.deepEqual((await saved(p)).bag.at(-1), gear);
  await press("Shift+t");
  await see("moot");
  await click("gale");
  await see("gale");
  await click("glTab:1");
  for (const k of ["1", "2", "3", "4", "5"]) await press(k);
  await press("r");
  await capture("motions");
  await click("glTab:0");
  await press("2");
  await capture("headland");
  await press("Enter");
  await live();
  await wait(() => window.huntWatch.g.gale?.action?.motion === "ram");
  await press("z");
  await wait(() => window.huntWatch.g.moot.score[0]);
  await press("m");
  await see("mootField");
  await capture("tactics");
  await press("m");
  await live();
  await press("z");
  await finishWave();
  await see("result");
  await capture("seals");
  const boss = await saved(p);
  roundTrip(boss);
  assert.deepEqual(boss.wins, before.wins);
  assert.equal(boss.gale.wins[0], 1);
  assert.equal(boss.gale.colors, 2);
  assert.equal(boss.fights[0].mode, 14);
  assert(J.readHunt(boss.fights[0].hunt).breaks >= 1);
  assert.equal(boss.fights[0].ms, boss.gale.fast[0]);
  await click("mhAfter:4");
  await see("gale");
  await click("glLace");
  assert.equal((await saved(p)).gale.active, 2);
  await click("glRank:2");
  await capture("second-rank");
  await press("Escape");
  await see("moot");
  await press("Escape");
  await press("F9");
  await see("battles");
  assert.match(await p.locator(".jr-main").textContent(), /吞帆鳐/);
  assert.match(await p.locator(".jr-detail").textContent(), /破招/);
  await capture("headland-log");
  const last = await saved(p);
  roundTrip(last);
  console.log("PASS purchase, reload, boss, weaves, tier unlock and F9", last.gale);
}
if (require.main === module)
  desktop("hunts", play, { width: 960, height: 600, timeout: 55000 }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = play;
