"use strict";
// Private profiles and the real PC controls. The wall clock is fixed so a
// single charge, the unchanged route book and every original house can be
// compared field for field with the node model after a reload.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  W = require("../../js/frost/wardplan"),
  C = require("../../js/frost/civic");
const A = require("../../js/frost/atelier"),
  B = require("../../js/frost/borough"),
  I = require("../../js/frost/itinerary");
const { metropolis } = require("./metropolis");
const desktop = require("./pc-fixture");
const closeTo = (s, actual) => {
  for (const k of [
    "buildings",
    "civic",
    "tideworks",
    "neighbors",
    "company",
    "paused",
    "laps",
    "tick",
    "route",
    "stock",
    "tide",
    "folios",
  ]) {
    assert.deepEqual(actual[k], s[k], k);
  }
};
const openDesk = async ({ open, context, key, origin, ready, act, check, saved, shot }, g, late = false) => {
  const p = await open(context, "empty"),
    s = g.s;
  s.time = Date.now();
  s.sound = false;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  if (late) await p.setViewportSize({ width: 1280, height: 720 });
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s },
  );
  await p.goto(origin);
  await ready(p);
  const click = async (cmd) => {
    await act(p, cmd);
    check();
  };
  const press = async (cmd) => {
    await p.keyboard.press(cmd);
    check();
  };
  const visible = (selector) => p.waitForSelector(selector, { state: "visible" });
  const hidden = (selector) => p.waitForSelector(selector, { state: "hidden" });
  const text = async (q, s) => assert((await p.textContent(q)).includes(s), q + " should show " + s);
  const selected = (action) => visible(`[data-act="${action}"][aria-pressed=true]`);
  const same = async () => {
    closeTo(s, await saved(p));
    check();
  };
  const panel = async (label, save = true) => {
    const metrics = await p.locator("#content").evaluate((c) => {
      const nodes = [
        c,
        ...Array.from(
          c.querySelectorAll(
            ".ward-bar,.ward-when,.ward-shelves>div,.ward-ticks,.ward-actions,.ward-foot,.ward-totals,.ward-standing,.ward-lines>div,.ward-review-main li,button:not(.quarter)",
          ),
        ),
      ];
      return nodes
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
        .map((e) => [
          e.className,
          e.innerText.slice(0, 24),
          e.scrollWidth - e.clientWidth,
          e.scrollHeight - e.clientHeight,
        ]);
    });
    assert.deepEqual(metrics, [], label);
    if (save) await shot(p, label);
  };
  const preview = (d, ops) => {
    for (const [name, ...args] of ops) assert.equal(W.edit(g, d, name, ...args), "");
    assert(W.commit(g, d, W.quote(g, d), !s.civic.open));
  };
  return { p, click, press, visible, hidden, text, selected, same, panel, preview };
};
async function verify(ui) {
  const g = new F.World(F.initial(0));
  const a = A.open(g, 4);
  assert(A.apply(a, { skin: 2, style: 1, ornament: 3, joinery: [3, 2, 1, 3, 1] }));
  assert(A.commit(g, a));
  assert(
    I.sign(g, 0, [
      [3, 3],
      [2, 2],
      [1, 8],
    ]),
  );
  const { p, click, press, visible, hidden, text, selected, same, panel, preview } = await openDesk(ui, g);
  await press("o");
  await text(".charter-intro", "不会开市");
  await panel("unsigned");
  await click("wardOpen");
  await selected("wardPlot:4");
  await selected("wardTrial:-1");
  await text(".ward-foot", "未开市");
  await text(".ward-delivery", "12/4");
  await visible(".ward-ribbon.missing.water");
  await click("wardService:1");
  await visible(".ward-ribbon.missing.market");
  await panel("first-gap");
  await press("ArrowRight");
  await selected("wardDay:1");
  await click("wardMove");
  await visible(".ward-map.moving");
  await press("Escape");
  await hidden(".ward-map.moving");
  await click("wardPlot:7");
  await click("wardAdd:11");
  await click("wardReview");
  await visible('[data-act="wardSign"]');
  await text(".ward-review", "默认外观");
  await press("Escape");
  await press("Escape");
  await visible("#window[data-page=civic] .charter-intro");
  await same();
  await press("Escape");
  await hidden("#window");
  await press("c");
  await panel("quick-map", false);
  await click("parcel:4");
  await click("parcel:3");
  await click("wardOpen");
  await selected("wardPlot:3");
  await visible('[data-act="wardPlot:3"] [data-plan="2"][data-site="4"]');
  await press("Control+z");
  await visible('[data-act="wardPlot:4"] [data-plan="2"]');
  await press("Control+y");
  await visible('[data-act="wardPlot:3"] [data-plan="2"]');
  await click("wardHorizon:20");
  await click("wardTrial:3");
  await text(".ward-foot", "不改 P");
  await click("wardPlot:7");
  await panel("empty");
  await click("wardAdd:10");
  await click("wardStaff:2");
  await click("wardPave");
  await click("wardPlot:8");
  await click("wardAdd:11");
  await click("wardTax:0");
  await click("wardPlot:3");
  await visible(".ward-ribbon.live");
  await panel("test-fish");
  await click("wardReview");
  await text(".ward-review", "已恢复实际路线");
  await text(".ward-review", "2 栋");
  await text(".ward-review", "默认外观");
  await text(".ward-review", "仅草案可撤销");
  await text(".ward-lines", "−50");
  await panel("charter");
  await same();
  await click("wardSign");
  await visible(".trade-ledger");
  preview(W.start(g), [
    ["swap", 4, 3],
    ["build", 7, 10],
    ["staff", 7, 2],
    ["pave", 7],
    ["build", 8, 11],
    ["tax", 0],
  ]);
  await same();
  await press("Escape");
  await p.reload();
  await ui.ready(p);
  await same();
  await press("b");
  await visible("#buildHud");
  await press("w");
  await visible("#strollHud");
  await press("o");
  await visible("#window[data-page=civic]");
  await click("wardOpen");
  await visible(".ward-desk");
  await click("wardPlot:8");
  await click("wardStaff:0");
  await press("Control+z");
  assert(await p.isDisabled('[data-act="wardReview"]'));
  await click("wardBack");
  await visible("#window[data-page=civic]");
  await press("Escape");
  await hidden("#window");
  await visible("#strollHud");
  await press("Escape");
  await visible("#buildHud");
  await same();
  await p.close();
  const city = metropolis();
  assert(C.develop(city, B.quote(city.s, B.quarter())));
  const profile = await ui.profile();
  try {
    const late = await openDesk({ ...ui, context: profile }, city, true);
    await late.press("c");
    await late.click("wardOpen");
    await late.selected("wardHorizon:20");
    await late.selected("wardDay:6");
    await late.selected("wardPlot:11");
    await late.text(".ward-focus", "宜居度 3");
    await late.selected("wardService:2");
    await late.visible(".ward-map .quarter.noise");
    await late.text(".ward-when", "节后首日");
    await late.panel("after-feast");
    await late.p.setViewportSize({ width: 960, height: 600 });
    await late.panel("full-town", false);
    await late.click("wardPlot:0");
    await late.click("wardMove");
    await late.click("wardPlot:12");
    await late.click("wardPlot:11");
    await late.text(".ward-report", "供给满足");
    await late.panel("after-swap");
    await late.click("wardReview");
    await late.text(".ward-review", "每胜商路");
    await late.panel("tradeoff");
    await late.same();
    await late.click("wardApprove");
    await late.visible(".trade-ledger");
    late.preview(W.start(city), [["swap", 0, 12]]);
    await late.same();
    await late.press("Escape");
    await late.hidden("#window");
    await late.p.reload();
    await ui.ready(late.p);
    await late.same();
  } finally {
    await profile.close();
  }
}
if (require.main === module)
  desktop("wardplan", verify).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
