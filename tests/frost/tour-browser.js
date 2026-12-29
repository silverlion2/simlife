"use strict";
// Only the private save/profile is set up ahead of time. Observe the
// shipped HUD, never write a hero, monster, timer, selection or reward.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { hunt, roundTrip, F, P } = require("./hunt-fixture");
const T = require("../../js/frost/tour");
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
        lamps: m?.tour?.lights,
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
      for (const b of document.querySelectorAll(".mh button,.post-buttons button,#mootOrders button")) {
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

  async function door() {
    await press("Shift+t");
    await see("moot");
    await click("mootTour");
    await see("mootTour");
  }
  // Aim at a projected point with a real sustained key press. Recheck
  // after the camera settles so a moving hero cannot skew the throw.
  async function deliver() {
    await wait(() => window.huntWatch.g.moot?.tour?.wisp);
    const point = () =>
      p.evaluate(() => {
        const { view, g } = window.huntWatch;
        return view.project(g.moot.tour.wisp, 0);
      });
    const before = await watch();
    if (before.pole || before.charge) return;
    await p.mouse.move(...(await point()));
    await p.keyboard.down("z");
    await wait(() => window.huntWatch.view.flagAim?.show);
    await p.mouse.move(...(await point()));
    await p.keyboard.up("z");
    await p.waitForFunction((n) => {
      const g = window.huntWatch.g,
        f = g.moot?.field?.flag;
      return g.moot?.draft || g.result || (f && !f.flying) || window.huntWatch.g.time > n + 3;
    }, before.time);
    const q = await watch();
    assert.equal(q.lamps, before.lamps + 1, JSON.stringify(q));
  }

  if (process.argv.includes("--shelves")) {
    const fixture = require("./tour-fixture");
    const { g, s } = fixture.open(9023);
    s.flagstaff.level = 3;
    for (let rank = 1; rank <= 3; rank++) {
      fixture.journey(g, rank, 5);
      fixture.journey(g, rank, 9 + rank);
    }
    assert.equal(T.tickets(s.tour), 6);
    const fresh = structuredClone(s);
    await seed(fresh);
    await door();
    await click("tyRank:3");
    await click("tyPicker");
    await capture("skill-list");
    await p.locator(".ty-arts button").last().click();
    await press("Enter");
    assert.equal(await p.evaluate(() => document.activeElement.dataset.act), "tyStart");
    await capture("provision");
    await click("tyTab:1");
    await capture("six");
    for (let i = 0; i < 6; i++) {
      await click("tyTicket:" + i);
      await click("tySet:" + (i % 3));
      await click("tySlot:" + i * 2);
      assert.match(
        await p.locator(".as-summary").textContent(),
        new RegExp(T.pattern(s.tour, i, i % 3, i * 2).name)
      );
    }
    await click("examine");
    await capture("studio");
    await press("Escape");
    await click("tyTab:2");
    await capture("full-log");
    assert.equal(await p.locator(".ty-summary li").count(), 4);
    for (let z = 0; z < 3; z++) {
      assert(T.launch(g, s.tour, 3, z, z, T.choices(s).slice(-1)));
      fixture.arrive(g, 3);
    }
    const route = structuredClone(s.tour);
    await seed(s);
    await door();
    await capture("embark");
    const count = await p.locator(".ty-arts [aria-pressed=true]").count();
    assert.equal(count, Math.min(T.choices(s).length, 3));
    await click("tyTab:2");
    await capture("compare");
    assert.equal(await p.locator(".ty-summary li").count(), 3);
    await click("tyEarlier");
    assert.equal(await p.locator(".ty-summary li").count(), 4);
    await press("Escape");
    await click("tyStop");
    await click("tyResume");
    assert.deepEqual((await saved(p)).tour, route);
    await click("tyStop");
    await click("tyAbandon");
    await capture("abandoned");
    const after = await saved(p);
    roundTrip(after);
    assert.deepEqual(after.tour, { ...route, run: null });
    check();
    return console.log(
      "PASS all ranks, comparison, retirement, six voucher classes, three sets, model inspection"
    );
  }

  await seed(F.initial(0));
  await door();
  await capture("locked");
  await click("tyTab:1");
  await capture("voucher");
  await press("Escape");
  await click("tyHunt:0");
  await see("moot");
  const { g } = require("./lightkeeper").route(),
    s = g.s;
  g.home();
  assert(P.choose(s, 1));
  for (let zone = 0; zone < 3; zone++) hunt(g, { zone, standard: zone, flags: 3 });
  g.advance(s.time + Math.ceil(g.period * 20001));
  await seed(s);
  await press("Shift+t");
  await see("moot");
  await capture("lobby");
  await click("mootTour");
  await see("mootTour");
  await click("tyRank:3");
  await capture("rank-lock");
  assert(await button("tyStart").isDisabled());
  await click("tyRank:1");
  await click("tyTab:2");
  await capture("log-empty");
  await press("Escape");
  await press("ArrowRight");
  assert.equal(await button("tyZone:1").getAttribute("aria-pressed"), "true");
  await press("ArrowLeft");
  await press("2");
  await capture("departure");
  const order = [0, 2, 1, 3],
    flags = [1, 0, 2, 1];
  for (let i = 0; i < 4; i++) {
    const z = order[i],
      q = flags[i];
    if (i > 0) {
      if (i < 3) {
        assert(await button("tyZone:0").isDisabled());
        assert(await button("tyFlag:1").isDisabled());
      }
      await click("tyStop");
      await capture("retire-" + i);
      await press("Escape");
      assert.equal(await button("tyAbandon").count(), 0);
    }
    await press(String(q + 1));
    if (i < 3) await click("tyZone:" + z);
    else {
      const chosen = p.locator(".ty-arts [aria-pressed=true]");
      assert.equal(await chosen.count(), 2);
      const first = await chosen.first().getAttribute("data-act");
      await click(first);
      assert(await button("tyStart").isDisabled());
      await click(first);
    }
    await capture("start-" + i);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.act), "tyStart");
    if (i === 3) await press("Enter");
    else await click("tyStart");
    await live();
    const state = await watch();
    assert.equal(state.school, q);
    if (i < 3) assert.equal(state.zone, z);
    await deliver();
    if (!i) {
      // Both live boxes must be sampled together before the 1.58 second
      // message expires, even on a busy software-rendered desktop.
      await p.evaluate(() => {
        const notice = document.getElementById("notice");
        const observer = new MutationObserver(() => {
          if (!notice.textContent.includes("信隼")) return;
          const column = document.getElementById("mootOrders").getBoundingClientRect();
          const popup = notice.getBoundingClientRect();
          window.huntWatch.prompt = {
            bottom: column.bottom,
            column: column.height,
            top: popup.top,
            popup: popup.height,
          };
          observer.disconnect();
        });
        observer.observe(notice, { childList: true, subtree: true });
      });
      await press("c");
      const boxes = await p.evaluate(() => window.huntWatch.prompt);
      assert(boxes?.popup > 0 && boxes.column > 0 && boxes.top >= boxes.bottom, JSON.stringify(boxes));
      console.log("Checked live notice clearance", boxes);
    }
    await capture("arrival-" + i);
    await press("m");
    await see("mootField");
    assert.match(await p.locator(".ty-help").textContent(), /战旗/);
    await capture("rules-" + i);
    await press("m");
    await live();
    for (let wave = 1; wave <= (i === 3 ? 1 : 3); wave++) {
      if (wave !== 1) await deliver();
      await finishWave();
      if (i === 3 || wave === 3) break;
      await see("mootDraft");
      await press(String(1 + ((wave + i) % 3)));
      await press("Enter");
      await live();
    }
    await see("result");
    await capture("won-" + i);
    assert.equal(await button("retry").count(), 0);
    const end = await saved(p);
    roundTrip(end);
    assert.deepEqual(end.fights[0].tour, [i, (await watch()).lamps, 0]);
    if (i === 3) break;
    assert.equal(end.tour.run.legs.length, i + 1);
    await click("mhAfter:7");
    await see("mootTour");
    if (i === 0) {
      await p.reload();
      await ready(p);
      await p.evaluate(observe);
      await wait(() => window.huntWatch);
      await door();
      assert.deepEqual((await saved(p)).tour, end.tour);
      await click("tyTab:2");
      assert.equal(await p.locator(".ty-summary li").count(), 1);
      await press("Escape");
    }
  }
  const won = await saved(p);
  assert.equal(T.tickets(won.tour), 1);
  assert.equal(won.tour.run, null);
  assert.deepEqual(won.tour.gold, [1, 0, 0]);
  assert.deepEqual(
    won.tour.last.legs.map((l) => l.slice(0, 2)),
    order.map((z, i) => [z, flags[i]])
  );
  await click("mhAfter:8");
  await see("mootTour");
  await click("tySet:2");
  await click("tySlot:8");
  await capture("commission");
  const item = T.pattern(won.tour, 1, 2, 8);
  await click("tySend:1");
  await click("tyGet");
  await capture("confirm");
  await press("Escape");
  assert.deepEqual((await saved(p)).tour, won.tour);
  await click("tyGet");
  await click("tyClaim");
  await capture("receipt");
  const final = await saved(p);
  roundTrip(final);
  assert.equal(T.tickets(final.tour), 0);
  assert.deepEqual(final.kits.chest.at(-1), item);
  await click("tyTab:2");
  await capture("log");
  await click("tyTab:0");
  await click("tyRank:2");
  assert(!(await button("tyStart").isDisabled()));
  await click("tyNeedle");
  await see("stitch");
  await capture("embroidery");
  await press("Escape");
  await see("mootTour");
  assert.equal(await button("tyRank:2").getAttribute("aria-pressed"), "true");
  await p.reload();
  await ready(p);
  check();
  const copy = await saved(p);
  assert.deepEqual(copy.tour, final.tour);
  assert.deepEqual(copy.kits.chest.at(-1), item);
  console.log(
    "PASS four consecutive regions, actual throws, rank unlocks, ledger, persistence, voucher, needle",
    final.tour.best
  );
}
const wide = process.argv.includes("--wide");
if (require.main === module)
  desktop((process.argv.includes("--shelves") ? "voyage" : "tour") + (wide ? "-wide" : ""), play, {
    width: wide ? 1600 : 960,
    height: wide ? 900 : 600,
    timeout: 48000,
  }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = play;
