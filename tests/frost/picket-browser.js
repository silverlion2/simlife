"use strict";
// Enter through the existing roster or street controls. Only the private
// profile is seeded. Real E and Escape events must make a useful round trip.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { profile } = require("./atelier-browser");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const C = require("../../js/frost/civic");
const A = require("../../js/frost/atelier");

async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const g = new F.World(profile()),
    s = g.s;
  s.mini = true;
  for (let i = 0; i < 3; i++) assert(Q.train(g, "banner", 0, i));
  assert(Q.choose(g, "banner", 0));
  const home = Q.headquarters(s);
  assert(home);
  assert.equal(Q.badge(s), 9);
  assert(
    Q.itinerary.sign(g, 1, [
      [0, 2],
      [3, 5],
      [2, 4],
    ]),
  );
  const now = Date.now();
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
  const press = (k) => p.keyboard.press(k),
    click = (k) => act(p, k);
  const visible = (q) => p.locator(q).first().waitFor({ state: "visible" });
  const idle = () => p.waitForSelector("#window", { state: "hidden" });
  const frames = async () => {
    await p.waitForSelector("#transition", { state: "hidden" });
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    check();
  };
  const active = (id) => visible('[data-act="campMember:' + id + '"][aria-pressed=true]');
  const text = (sel, label) =>
    p.waitForFunction(
      ([q, t]) => {
        const e = document.querySelector(q);
        return !!(e && e.offsetHeight > 0 && e.textContent.includes(t));
      },
      [sel, label],
    );
  const compare = async () => {
    const current = await saved(p);
    for (const field of [
      "stock",
      "company",
      "party",
      "laps",
      "pilot",
      "buildings",
      "civic",
      "tide",
      "tick",
      "folios",
    ])
      assert.deepEqual(current[field], s[field], "fixed clock and real costs · " + field);
    check();
  };
  const framed = async (id) => {
    await idle();
    await visible("#strollHud");
    await text("#strollAct", Q.party[id].name);
    await text("#strollAct", Q.party[id].role);
    await text("#strollAct", F.jobs[3].name);
    await text("#streetTitle", "哨兵营");
    await frames();
  };
  const roster = async (id) => {
    await press("e");
    await active(id);
    const bounds = await p
      .locator("#content")
      .evaluate((o) => [o.scrollWidth - o.clientWidth, o.scrollHeight - o.clientHeight]);
    assert(
      bounds.every((v) => v <= 1),
      "the rank and both traits should fit: " + bounds.join("/"),
    );
  };
  const inspect = async (id) => {
    await click("campMember:" + id);
    await click("campPicket");
    await framed(id);
  };
  await visible('#mini[data-badge="9"][data-trail="321"]');
  await press("p");
  await visible('#partyStage[data-badge="9"][data-trail="321"]');
  await click("camp");
  await click("campTab:0");
  await inspect(0);
  await shot(p, "old-guard");
  for (let lane = 0; lane < 3; lane++) {
    if (lane) await inspect(lane);
    await roster(lane);
    const id = lane + 3;
    await click("campMember:" + id);
    assert.equal(await p.locator('[data-act="campPicket"]').count(), 0);
    await click("campDeploy:" + id);
    assert(Q.choose(g, "active", id));
    await click("campTrait:" + id + ",1");
    assert(Q.choose(g, "trait", id, 1));
    await active(id);
    await compare();
    if (lane === 1) await shot(p, "gunner");
    await press("Escape");
    await framed(id);
    await text("#strollAct", Q.party[id].traits[1].split(" ")[0]);
    await roster(id);
  }
  await click("campTab:1");
  await click("campOrder:3");
  assert(Q.choose(g, "formation", 3));
  await click("campTab:0");
  await inspect(4);
  await press("l");
  await text("#streetLight", "晴昼");
  await frames();
  await shot(p, "second-watch");
  await press("l");
  await text("#streetLight", "月夜");
  await frames();
  await shot(p, "lanterns");
  // Other landmarks and people still own their usual prompts.
  await press("r");
  await text("#streetTitle", "东港船台");
  await press("r");
  await text("#strollAct", "北港灯塔");
  await press("e");
  await visible('#window[data-page="tide"]');
  await press("Escape");
  await idle();
  // The lighthouse opens the campaign desk, which leaves both inspection
  // and construction. Return to street level through the regular route.
  await visible("#hud");
  await press("b");
  await visible("#buildHud");
  await press("w");
  await visible("#strollHud");
  await press("g");
  await text("#strollAct", "交谈");
  await frames();
  await shot(p, "citizen");
  await press("Escape");
  await idle();
  await visible("#buildHud");
  await compare();
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.locator("#cityStatus").click();
  await click("lot:" + home.site);
  await click("remodel");
  await visible("#blueprint");
  await click("atelierTab:1");
  for (const action of [14, 17]) await click("atelierPart:" + action);
  await frames();
  await shot(p, "device");
  const desk = A.open(g, home.site);
  assert(A.change(desk, 3, 2));
  assert(A.change(desk, 4, 1));
  assert(A.commit(g, desk));
  assert.equal(Q.badge(s), 6);
  await click("construct");
  await visible("#buildHud");
  await frames();
  await compare();
  await press("Escape");
  await ready(p);
  await visible('#mini[data-badge="6"]');
  await press("p");
  await visible('#partyStage[data-badge="6"]');
  await click("camp");
  await click("campTab:3");
  const seal = await p.locator("[data-silk]").first().getAttribute("aria-label");
  assert(seal.includes(C.key(home.site)) && seal.includes("朝阳") && seal.includes("鎏金"));
  await shot(p, "same-house");
  await click("campTab:0");
  await inspect(4);
  await roster(4);
  await press("Escape");
  await framed(4);
  await press("Escape");
  await visible("#buildHud");
  await press("Escape");
  await ready(p);
  await compare();
}
if (require.main === module)
  desktop("picket", verify, { width: 960, height: 600, timeout: 46000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
