"use strict";
// Only the career before entering the market is pre-played in Node.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { world, hunt, roundTrip, P, M } = require("./hunt-fixture");
const Staff = require("../../js/frost/flagstaff");
const wide = process.argv.includes("--wide");

function campaign() {
  const { s, g } = world(91255);
  assert(P.choose(s, 1));
  g.advance(s.time + Math.ceil(g.period * 67000));
  hunt(g, { flags: 3 });
  assert(M.reserve(g, s.moot.market));
  for (let n = 1; n <= 2; n++) {
    const plan = { ...Staff.design(s), level: n };
    assert(Staff.apply(g, plan, Staff.quote(s, plan)));
  }
  hunt(g, { zone: 1, standard: 2, flags: 3 });
  s.sound = false;
  roundTrip(s);
  return s;
}
async function play({ open, origin, key, context, check, ready, shot, act, saved }) {
  const p = await open(context, "empty");
  const s = campaign(),
    lot = s.moot.market,
    held = s.moot.reserve;
  const i = M.wares(s).findIndex((x) => x.gear.tier === 3);
  const before = M.wares(s)[i].gear;
  const target = before.slot === 1 ? 8 : 1;
  const row = M.quote(s, i, lot, target);
  const capture = async (name) => {
    await p.evaluate(() => {
      const box = document.querySelector(".mh-market").getBoundingClientRect();
      for (const b of document.querySelectorAll(".mh button,.mh-ledger,.as-cuts,.as-plan,.mh-checkout")) {
        const r = b.getBoundingClientRect();
        if (!b.clientWidth || !r.height) continue;
        if (
          r.left < -0.5 ||
          r.right > innerWidth + 0.5 ||
          r.top < 0 ||
          r.bottom > innerHeight + 0.5 ||
          r.bottom > box.bottom + 2 ||
          b.scrollWidth > b.clientWidth + 2 ||
          b.scrollHeight > b.clientHeight + 2
        )
          throw Error(
            "Clipped market " +
              (b.dataset.act || b.className) +
              " " +
              JSON.stringify(r) +
              " " +
              [b.scrollWidth, b.clientWidth, b.scrollHeight, b.clientHeight]
          );
      }
    });
    await shot(p, name);
  };
  const sell = async () => {
    await p.keyboard.press("Shift+t");
    await click("mhTab:2");
  };
  const click = (id) => act(p, id);
  s.time = Date.now();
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
  await sell();
  await capture("fresh");
  await click("mhLot:1");
  await capture("earlier");
  await click("mhLot:0");
  await click("mhStore");
  await capture("replace");
  await p.keyboard.press("Escape");
  assert.deepEqual((await saved(p)).moot.reserve, held);
  await click("mhFit");
  await p.locator(".as-stage canvas").waitFor();
  await capture("before");
  await click("mhSlot:" + target);
  await p.mouse.move(26, 44);
  await capture("trial");
  await click("examine");
  await p.locator("#window.inspecting").waitFor();
  assert(!(await p.locator(".as-plan").isVisible()));
  assert(!(await p.locator(".mh-nav").isVisible()));
  assert(!(await p.locator(".mh-checkout").isVisible()));
  const caseSize = await p.locator(".as-stage canvas").boundingBox();
  assert(caseSize.width > caseSize.height * 0.9 && caseSize.height > 390);
  await click("detail:1");
  await p.keyboard.press("l");
  await shot(p, "studio");
  await p.keyboard.press("Escape");
  await p.locator("#window.inspecting").waitFor({ state: "hidden" });
  await p.locator(".as-stage canvas").waitFor();
  assert.deepEqual((await saved(p)).equip, s.equip);
  await click("mhSend:1");
  await click("mhTrade");
  await capture("chest");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator('[data-act="mhPay"]').count(), 0);
  await p.keyboard.press("Escape");
  await p.locator(".mh-goods").waitFor();
  await click("mhStore");
  await click("mhKeepLot");
  const next = await saved(p);
  assert.deepEqual(next.moot.reserve, lot);
  assert.equal(next.moot.market, null);
  await p.reload();
  await ready(p);
  await sell();
  await capture("retained");
  await click("mhFit");
  await click("mhSlot:" + target);
  await click("mhSend:1");
  await click("mhTrade");
  const order = await saved(p);
  await click("mhPay");
  await p.locator('#window[data-page="bag"]:visible').waitFor();
  const after = await saved(p);
  assert.equal(after.moot.reserve, null);
  assert.equal(after.moot.market, null);
  assert.equal(order.moot.marks - after.moot.marks, row.marks);
  assert(after.pennants.cloth >= order.pennants.cloth - row.cloth);
  assert.deepEqual(after.bag, order.bag);
  assert.deepEqual(after.kits.chest.at(-1), row.gear);
  roundTrip(after);
  await shot(p, "receipt");
  await p.reload();
  await ready(p);
  const done = await saved(p);
  assert.deepEqual(done.kits.chest.at(-1), row.gear);
  assert.equal(done.moot.reserve, null);
  check();
  console.log(
    "PASS live shelves, try-on, cancel, replace, reforge, direct storage and reload",
    before.name,
    row.gear.name
  );
}
desktop(wide ? "assay-wide" : "assay", play, wide ? { width: 1600, height: 900 } : {}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
