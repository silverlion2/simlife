"use strict";
// Exercise the live editor and the shipped clock, including a full document
// unload between clock readings. Only the private PC fixture is prefilled.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { profile } = require("./atelier-browser");
const F = require("../../js/frost/model");
const I = require("../../js/frost/itinerary");
const D = require("../../js/frost/dispatches");
const Q = require("../../js/frost/company");
async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const g = new F.World(profile()),
    s = g.s;
  s.mini = true;
  s.paused = false;
  // First appearance at the end of an unfinished fifth fight. The next
  // hero bonus must come from this real route, not from the next stop.
  const rounds = (4 - (s.laps % 5) + 5) % 5;
  g.advance(
    s.time + Math.ceil((rounds + 0.38 - s.tick + (s.tick > 0.38 && rounds === 0 ? 5 : 0)) * g.period * 1000),
  );
  s.paused = true;
  assert.equal(s.laps % 5, 4);
  const now = Date.now();
  s.time = now;
  assert.deepEqual(F.load(JSON.stringify(s), now), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(now);
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s },
  );
  await p.goto(origin);
  await ready(p);
  const click = (k) => act(p, k);
  const book = (k) => click("campRoad:" + k);
  const press = (k) => p.keyboard.press(k);
  const q = (selector) => p.locator(selector).first();
  const visible = (selector) => q(selector).waitFor({ state: "visible" });
  const party = (i) => visible(`#partyStage[data-route="${i}"]`);
  const count = (i) => q(`input[data-count="${i}"]`);
  const tick = async (ms) => {
    const t = s.time + ms;
    await p.clock.setFixedTime(t);
    const n = g.advance(t);
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    check();
    return n;
  };
  async function measure() {
    const size = await q("#content").evaluate((e) => [
      e.scrollWidth - e.clientWidth,
      e.scrollHeight - e.clientHeight,
    ]);
    assert(
      size.every((n) => n <= 1),
      "no clipping at 960 × 600: " + size.join(","),
    );
  }
  async function compare() {
    const real = await saved(p);
    for (const field of [
      "laps",
      "route",
      "time",
      "tide",
      "relics",
      "quarry",
      "company",
      "civic",
      "stock",
      "buildings",
      "party",
      "tideworks",
      "paused",
      "offline",
    ]) {
      assert.deepEqual(real[field], s[field], `settled ${field}`);
    }
    assert(Math.abs(real.tick - s.tick) < 1e-8, `carried fraction ${real.tick} vs ${s.tick}`);
    check();
  }
  const edit = async (i, value) => {
    const field = count(i);
    await field.focus();
    await press("Control+a");
    await p.keyboard.type(String(value));
    await press("Enter");
    assert.equal(await field.inputValue(), String(value));
  };
  const desk = async () => {
    await click("camp");
    await click("campTab:2");
    await visible(".rb-door");
    await measure();
    await book("open");
    await visible("#roadbook.rb-draft");
  };
  await press("p");
  await party(0);
  await desk();
  await book("home,3");
  await book("add,0");
  await book("add,2");
  await book("add,1");
  await book("earlier,1");
  await count(0).fill("5001");
  assert.equal(await q('[data-act="campRoad:sign"]').isDisabled(), true);
  await press("Escape");
  await visible("#roadbook.rb-draft");
  await edit(0, 2);
  await edit(1, 4);
  await edit(2, 1);
  await measure();
  await shot(p, "write");
  await book("sign");
  assert(
    I.sign(g, 3, [
      [0, 2],
      [1, 4],
      [2, 1],
    ]),
  );
  await visible("#roadbook.rb-live");
  await compare();
  assert.equal(await tick(91000), 0);
  await book("wake");
  s.paused = false;
  await compare();
  await press("Escape");
  await party(0);
  await measure();
  assert.equal(await tick(Math.ceil(g.period * 1000)), 1);
  assert.match(await q("#bookDoor").innerText(), /余 1 战/);
  await press("F2");
  await visible('#window.expanded #partyStage[data-lens="follow"]');
  await visible('.party-lens[aria-pressed="true"]');
  await click("partyLens");
  await visible('#partyStage[data-lens="wide"]');
  await press("F2");
  await visible('#partyStage[data-lens="follow"]');
  await measure();
  assert.equal(await tick(Math.ceil(g.period * 1000)), 1);
  await party(1);
  await visible('#window.expanded button.expand[aria-pressed="true"]');
  await visible('#partyStage[data-lens="follow"]');
  await visible('.party-lens[aria-pressed="true"]');
  await visible('#partyStage[data-trail="23"][data-transfer="0:1"]');
  await press("Escape");
  await visible('#partyStage[data-lens="wide"]');
  assert(!(await q(".party-lens").isVisible()));
  await visible('[data-act="route:1"].active');
  assert.match(await q(".party-income").innerText(), /焰钢/);
  await shot(p, "handover");
  await visible('#partyStage[data-trail="23"][data-transfer="0:1"]');
  await click("camp:roadbook");
  await visible("#roadbook.rb-live");
  await measure();
  await book("stop");
  assert(I.stop(s));
  await compare();
  assert.equal(F.route(s), 1);
  assert(s.tick > 0.1);
  // An ordinary deposit during keyboard input must not steal focus or
  // roll the draft into the saved profile before it is deliberately signed.
  for (const i of [3, 2, 0]) await book("add," + i);
  await count(3).fill("456");
  assert.equal(await tick(Math.ceil(g.period * 1000)), 1);
  assert(await count(3).evaluate((el) => el === document.activeElement));
  assert.equal(await count(3).inputValue(), "456");
  await press("Escape");
  await edit(3, 4);
  await edit(2, 8);
  await edit(0, 6);
  await book("sign");
  assert(
    I.sign(g, 1, [
      [3, 4],
      [2, 8],
      [0, 6],
    ]),
  );
  assert.equal(s.tick, 0);
  await compare();
  await press("Escape");
  await party(3);
  await press("Escape");
  await visible('#mini[data-route="3"]');
  await compare();
  // Leave, then return after a genuine detached interval. Reopening
  // at the identical date must not credit the old crossing twice.
  const offline = async (ms) => {
    await p.goto(origin + "empty");
    const time = s.time + ms;
    await p.clock.setFixedTime(time);
    const n = g.advance(time, true);
    await p.goto(origin);
    await ready(p);
    await press("p");
    await party(F.route(s));
    return n;
  };
  assert((await offline(240000)) > 18);
  assert.equal(F.route(s), 1);
  assert(!I.current(s));
  assert.equal(s.offline.legs.length, 4);
  await click("report");
  await visible("#supplyReport .supply-art");
  assert.match(
    await q("#supplyReport .supply-art").innerText(),
    /月沉海峡 4 战 → 星语遗址 8 战 → 松影哨道 6 战 → 沉铁矿道/,
  );
  await shot(p, "arrival");
  await measure();
  await click("logTab:3");
  await visible(".supply-grid");
  const cards = await p.locator(".supply-forecast").evaluateAll((rows) =>
    rows.map((el) => ({
      x: el.getBoundingClientRect().x,
      y: el.getBoundingClientRect().y,
      current: el.classList.contains("current"),
      amounts: [...el.querySelectorAll(".supply-amounts b")].map((b) =>
        Number(b.textContent.replace(/\D/g, "")),
      ),
      best: [...el.querySelectorAll(".supply-amounts > div")].map((b) => b.classList.contains("supply-best")),
    })),
  );
  assert.equal(cards.length, 4);
  const rows = F.jobs.map((_, i) => g.forecast(i));
  for (const [i, row] of rows.entries()) {
    assert.equal(cards[i].current, F.route(s) === i);
    assert.equal(cards[i].y, cards[0].y);
    if (i) assert(cards[i].x > cards[i - 1].x);
    assert.deepEqual(cards[i].amounts, [row.cargo[0], row.cargo[1], row.cargo[2], row.cargo[4], row.glass]);
    for (const [n, q] of cards[i].amounts.entries()) {
      const amounts = cards.map((c) => c.amounts[n]);
      assert.equal(cards[i].best[n], q === Math.max(...amounts) && q > Math.min(...amounts));
    }
  }
  await measure();
  await shot(p, "comparisons");
  await click("logTab:1");
  await visible(".rb-history");
  const clips = D.crossing(g);
  const routeTab = (i) => q(`.rb-history [data-part="${i}"]`);
  assert.deepEqual(
    clips.map((row) => row.route),
    [3, 2, 0, 1],
  );
  await routeTab(-1).focus();
  await press("End");
  assert.equal(await routeTab(3).getAttribute("aria-pressed"), "true");
  await press("ArrowUp");
  assert.equal(await routeTab(2).getAttribute("aria-pressed"), "true");
  await q(".rb-history [data-reel]").click();
  for (const [i, clip] of clips.entries()) {
    await q(`[data-recap="${i}"]`).click();
    await visible(`.rb-reel[data-route="${clip.route}"][data-round="${clip.number}"]`);
    await measure();
    if (i === 1) {
      assert.equal(await tick(Math.ceil(g.period * 1000)), 1);
      await q(".rb-reel [data-seek='1']").click();
      await visible(`.rb-reel[data-route="${clip.route}"][data-round="${clip.number}"]`);
      await shot(p, "segment-film");
    }
  }
  await q(".rb-reel .re-new").click();
  assert.equal(await routeTab(3).getAttribute("aria-pressed"), "true");
  await shot(p, "one-leg");
  await press("Escape");
  await party(1);
  await press("Escape");
  await compare();
  assert.equal(await offline(0), 0);
  await click("report");
  await click("logTab:1");
  await visible(".rb-history");
  assert.equal(await p.locator(".rb-history [data-reel]").count(), 0);
  await routeTab(2).click();
  await visible(".rb-history .supply-art");
  assert.match(await q(".rb-history .supply-art").innerText(), /松影哨道.*第 3 段/);
  await press("Escape");
  await party(1);
  await desk();
  await book("add,2");
  await book("aim,2");
  const next = Q.goals.find((n) => n > s.company.wins[2]);
  const target = next ? next - s.company.wins[2] : 105;
  assert.equal(await count(2).inputValue(), String(target));
  await book("sign");
  assert(I.sign(g, 1, [[2, target]]));
  await press("Escape");
  await party(2);
  await visible('[data-act="route:3"] .rb-cut');
  assert.equal(await p.locator(".routes .rb-cut").count(), 3);
  assert.equal(await q('[data-act="route:2"] .rb-cut').count(), 0);
  await click("route:3");
  assert(g.setRoute(3));
  await party(3);
  assert.equal(await q("#bookDoor").count(), 0);
  assert.equal(await p.locator(".rb-cut").count(), 0);
  await compare();
}
if (require.main === module)
  desktop("roadbook", verify, { width: 960, height: 600, timeout: 42000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
