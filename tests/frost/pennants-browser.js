"use strict";
// Play three consecutive captains via P. Only the clock is controlled.
// Orders, deposits and the trip to sea all use the shipped PC controls.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = require("../../js/frost/pennants");
const H = require("../../js/frost/quarry");
const A = require("../../js/frost/scenic");
const { profile } = require("./atelier-browser");
const desktop = require("./pc-fixture");

async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const g = new F.World(profile()),
    s = g.s;
  s.paused = false;
  const before = 19 - (s.laps % 15);
  g.advance(s.time + Math.ceil((before + 0.04 - s.tick) * g.period * 1000));
  assert.equal(P.next(s).need, 0);
  let now = Date.now();
  s.time = now;
  assert.deepEqual(F.load(JSON.stringify(s), now), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(now);
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  const click = (id) => act(p, id);
  const press = (k) => p.keyboard.press(k);
  const visible = (selector) => p.locator(selector).waitFor();
  const fit = async (selector) => {
    const cut = await p.locator(selector).evaluateAll((items) =>
      items
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width < 26 ||
            r.height < 24 ||
            r.x < 0 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
          );
        })
        .map((el) => el.id || el.dataset.act || el.className)
    );
    assert.deepEqual(cut, [], "all actions must fit on desktop");
  };
  const compare = async () => {
    const actual = await saved(p);
    for (const name of ["stock", "company", "quarry", "laps", "paused", "pennants"])
      assert.deepEqual(actual[name], s[name], "campaign " + name);
    assert(Math.abs(actual.tick - s.tick) < 1e-5);
    check();
  };
  const confirm = async () => {
    await visible('#pennantStage[data-pennant="' + P.active(s) + '"]');
    const plan = P.next(s);
    await visible('.pn-preferred[data-order="' + plan.need + '"]');
    if (plan.id >= 0) {
      const expected = P.preview(s, plan);
      assert((await p.textContent(".pn-take b")).includes("帆布 +" + expected.cloth));
    }
    assert.equal(await p.textContent(".pn-stock b"), String(s.pennants.cloth));
    assert.equal(await p.locator(".pn-full").count(), s.pennants.scraps);
    for (const [i, id] of [P.order(s), plan.once].entries()) {
      const pressed = await p
        .locator(".pn-actions button:nth-child(" + (i + 1) + ")[aria-pressed=true]")
        .evaluateAll((items) => items.map((el) => Number(el.closest("article").dataset.order)));
      assert.deepEqual(pressed, id >= 0 ? [id] : []);
    }
    check();
  };
  const choose = async (id, once = false) => {
    await click("pennant:" + (!once ? id : id === -1 ? 6 : id + 3));
    assert(P.choose(s, id, once));
    await confirm();
    await compare();
  };
  const advance = async (offset) => {
    assert(offset > s.tick);
    now += Math.ceil((offset - s.tick) * g.period * 1000);
    g.advance(now);
    await p.clock.setFixedTime(now);
    await p.waitForFunction(
      ({ tick, round }) => {
        const d = document.querySelector("#pennantStage").dataset;
        return Number(d.round) === round && Math.abs(Number(d.progress) - tick) < 0.002;
      },
      { tick: s.tick, round: s.laps + 1 }
    );
    await confirm();
  };
  const visit = async () => {
    await click("moot");
    const link = '#window[data-page="moot"] [data-act="pennants"]';
    await visible(link);
    assert((await p.textContent(link)).includes(P.names[P.order(s)]), "3D takes only the standing command");
    assert.equal(await p.textContent(".mh-stock .mh-cloth"), String(s.pennants.cloth));
    await click("pennants");
    await confirm();
  };
  const actions = "#content, #pennantDesk button, .pn-card, .pn-copy, .pn-docket, .pn-foot";
  await press("p");
  await visible("#pennantDoor");
  const actionsFit = () => fit(".party-actions, .party-actions button");
  await actionsFit();
  await shot(p, "01-party");
  await click("pennants");
  await confirm();
  await fit(actions);
  await visible('#pennantDesk [data-act="moot"]');
  await choose(2);
  await choose(-1);
  await choose(2);
  await choose(0, true);
  await shot(p, "02-orders");
  for (const [i, label] of ["03-lock", "04-ward", "05-grapple"].entries()) {
    const route = F.route(s);
    const event = P.encounter(s, route, H.fight(s, route));
    assert.equal(event.id, i);
    assert.equal(event.need, i);
    await advance(A.tick(event.at + (i === 1 ? -0.055 : 0.036)));
    assert(P.locked(s));
    assert.match(await p.textContent(".pn-line"), /已接敌/);
    if (!i) {
      await choose(1, true);
      await choose(-1, true);
      await choose(1, true);
      assert.equal(P.active(s), 0);
      // The front uses 破锋, the next override is 列盾, the expedition
      // prepared in the port must therefore still show 截索.
      await visit();
      await click("party");
      await visible('#partyStage[data-pennant="0"]');
      await click("pennants");
      await confirm();
    }
    await fit(actions);
    await shot(p, label);
    if (i === 0) await p.setViewportSize({ width: 1366, height: 768 });
    if (i === 1) await p.setViewportSize({ width: 1120, height: 731 });
    await advance(i === 2 ? 1.07 : 5.05);
  }
  assert.equal(s.pennants.cloth, 4);
  await p.setViewportSize({ width: 960, height: 600 });
  await choose(-1);
  await fit(actions);
  await shot(p, "06-delivery");
  await press("Escape");
  await visible("#partyStage");
  await click("report");
  await visible("#supplyReport");
  const report = await p.textContent("#supplyReport");
  assert.match(report, /随队令 3\/3/);
  assert.match(report, /帆布 \+4/);
  await press("Escape");
  await visible("#partyStage");
  // Pause before a captain, issue a substitution and let several
  // periods pass. Rest must leave both crew and cargo in place.
  await click("pauseParty");
  s.paused = true;
  await click("pennants");
  await choose(1);
  await choose(0, true);
  assert.match(await p.textContent(".pn-line"), /休整中/);
  now += Math.ceil(g.period * 12300);
  assert.equal(g.advance(now), 0);
  await p.clock.setFixedTime(now);
  await click("party");
  await click("pauseParty");
  s.paused = false;
  await click("pennants");
  await confirm();
  await advance(4.45);
  assert.equal(P.active(s), 0);
  await click("party");
  await click("pauseParty");
  s.paused = true;
  await click("pennants");
  await choose(2, true);
  assert.match(await p.textContent(".pn-line"), /休整中.*已接敌/);
  assert.equal(P.active(s), 0);
  await choose(1, true);
  await click("party");
  await click("pauseParty");
  s.paused = false;
  // Leave the actual document and come back after two captains. The
  // previous and pending signals each pay once, without another click.
  await p.goto(origin + "empty");
  await compare();
  now += Math.ceil((6.03 - s.tick) * g.period * 1000);
  assert.equal(g.advance(now, true), 6);
  await p.clock.setFixedTime(now);
  await p.goto(origin);
  await ready(p);
  await press("p");
  await visible("#partyStage");
  await actionsFit();
  await click("pennants");
  await confirm();
  assert.equal(s.pennants.cloth, 6);
  assert.equal(s.pennants.scraps, 2);
  assert.equal(s.pennants.once, -1);
  assert.match(await p.textContent(".pn-line"), /离线送达.*帆布 \+2/);
  await compare();
  await shot(p, "07-offline");
  await visit();
  await click("party");
  await click("report");
  await visible("#supplyReport");
  assert.match(await p.textContent("#supplyReport"), /随队令 2\/2.*帆布 \+2/);
  await click("logTab:3");
  await visible(".supply-grid");
  await fit("#content, .supply-laps");
  const offers = await p.locator(".supply-laps").allTextContents();
  assert.equal(offers.length, 4);
  for (const [i, text] of offers.entries()) {
    const batch = g.forecast(i);
    const estimate = P.tally(s, i, F.runCount(batch), batch);
    assert(text.includes("帆布 +" + estimate.cloth));
  }
  await compare();
  await shot(p, "08-forecast");
  await press("Escape");
  await visible("#partyStage");
  await press("Escape");
  await press("m");
  await click("enter:0");
  await ready(p);
  await press("p");
  await visible("#partyStage");
  await actionsFit();
  await click("pennants");
  await confirm();
  await fit(actions);
  assert.equal(await p.locator('#pennantDesk [data-act="moot"]').count(), 0);
  await click("pennant:2");
  assert(P.choose(s, 2));
  await confirm();
  assert.deepEqual((await saved(p)).pennants, s.pennants);
  await shot(p, "09-at-sea");
}

if (require.main === module)
  desktop("pennants", verify, { width: 960, height: 600, timeout: 30000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
