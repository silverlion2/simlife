"use strict";
// Drive the actual saved campaign through four normal route changes while
// watching the same impact clock that the player and the replay use.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const B = require("../../js/frost/ballads");
const W = require("../../js/frost/wayside");
const A = require("../../js/frost/scenic");
const { profile } = require("./atelier-browser");
const desktop = require("./pc-fixture");
async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const g = new F.World(profile()),
    s = g.s;
  s.paused = false;
  const n = (7 - (s.laps % 5)) % 5;
  if (n) g.advance(s.time + Math.ceil((n - s.tick) * g.period * 1000));
  assert.equal(s.laps % 5, 2);
  assert.equal(s.company.drill, undefined);
  let now = Date.now();
  s.time = now;
  assert.deepEqual(F.load(JSON.stringify(s), now), s);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(now);
  await p.evaluate(
    ({ s, key }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { s, key },
  );
  await p.goto(origin);
  await ready(p);
  const stage = p.locator("#partyStage"),
    click = (id) => act(p, id),
    press = (k) => p.keyboard.press(k);
  const frames = () =>
    p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const compare = async () => {
    const current = await saved(p);
    for (const k of ["stock", "laps", "company", "quarry", "tide", "pilot", "buildings", "folios"])
      assert.deepEqual(current[k], s[k], "campaign " + k);
    check();
  };
  const switchOrder = async (mode) => {
    await click("trailOrder:" + mode);
    assert(W.change(s, mode));
    await p.locator('[data-act="trailOrder:' + mode + '"][aria-pressed="true"]').waitFor();
    const i = F.route(s),
      plan = Q.encounter(s, i),
      e = W.arrange(s, i, plan, B.cast(s, i, plan));
    assert(e);
    await p.waitForFunction((e) => {
      const d = document.querySelector("#partyStage").dataset;
      return d.incident === e.title && Number(d.interceptor) === e.main.id && Number(d.rescue) === e.mode;
    }, e);
    const fits = await p.locator(".trail-orders button").evaluateAll((buttons) =>
      buttons.map((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.height >= 24 &&
          r.width > 31 &&
          r.x >= 0 &&
          r.right <= innerWidth &&
          r.bottom <= innerHeight &&
          b.scrollWidth - b.clientWidth <= 1
        );
      }),
    );
    assert.deepEqual(fits, [true, true, true]);
    await compare();
    return e;
  };
  const capture = async (e, offset, title) => {
    const target = A.tick(e.at + offset);
    assert(target > s.tick && target < 1);
    now += Math.ceil((target - s.tick) * g.period * 1000);
    g.advance(now);
    await p.clock.setFixedTime(now);
    await p.waitForFunction(
      (t) => Math.abs(Number(document.querySelector("#partyStage").dataset.progress) - t) < 0.002,
      target,
    );
    await frames();
    await shot(p, title);
  };
  await press("p");
  await stage.waitFor();
  await p.waitForSelector('[data-act="trailOrder:0"][aria-pressed="true"]');
  for (const [i, name] of ["pine", "iron", "moon", "swell"].entries()) {
    if (F.route(s) !== i) {
      await click("route:" + i);
      assert(g.setRoute(i));
    }
    const event = await switchOrder(1 + (i % 2));
    if (i === 0) await capture(event, -1.23, "pine-arrival");
    if (i === 1 || i === 2) await click("expand");
    if (i === 1) await capture(event, -0.37, "iron-pass");
    await capture(event, event.cover ? -0.02 : 0.149, name + (event.cover ? "-ward" : "-rush"));
    if (i === 1 || i === 2) await press("Escape");
    await stage.waitFor();
  }
  await click("pauseParty");
  await click("expand");
  await switchOrder(1);
  assert.equal(await p.locator('[data-act="expand"]').getAttribute("aria-pressed"), "true");
  await press("Escape");
  await press("Escape");
  await p.waitForSelector('#mini[data-rescue="1"]');
  await press("p");
  await switchOrder(0);
  await click("pauseParty");
  await press("Escape");
  await compare();
}
if (require.main === module)
  desktop("wayside", verify, { width: 960, height: 600, timeout: 30000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
