"use strict";
// Reach an actual paid watch, fit each duty through the PC interface,
// reload its order, then spend two calls by different input methods.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const M = require("../../js/frost/gatewatch"), O = require("../../js/frost/ordinance");
const { metropolis } = require("./metropolis");
const small = process.argv.includes("--small"), photos = process.argv.includes("--photos");
const width = small ? 960 : 1440, height = small ? 540 : 900;
function train() {
  const g = metropolis(), s = g.s;
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(s), watch: 6 }).ticket));
  const days = [structuredClone(s)];
  for (let n = 1; n <= 6; n++) {
    g.advance(s.time + Math.ceil(5000 * g.period));
    assert.equal(O.muster(s), n);
    days.push(structuredClone(s));
  }
  return days;
}
async function play({ context, origin, key, check, act, ready, saved, shot }) {
  const S = require("../../js/frost/saddlery");
  const campaign = require("./homecoming").run(201, train().at(-1)), s = campaign.s;
  const order = S.quote(campaign);
  assert(S.perform(campaign, "order", order.ticket));
  campaign.advance(s.time + Math.ceil(5000 * order.days * campaign.period));
  assert(S.perform(campaign, "issue", S.quote(campaign).ticket));
  assert(M.armed(s));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const p = await context.newPage();
  const click = async (...buttons) => {
    for (const cmd of buttons) {
      await act(p, cmd);
      check();
    }
  };
  const press = (key) => p.keyboard.press(key);
  const measure = async (label, root = "#content") => {
    const bad = await p.locator(root).evaluate((el) => {
      const children = [...el.querySelectorAll(".wall-guard, .wall-guard article, button, .guard-kinds, .guard-orders, .guard-queue, .guard-flags")];
      return [el, ...children].filter((node) => {
        if (!node.clientWidth) return false;
        const rect = node.getBoundingClientRect();
        return node.scrollWidth > node.clientWidth + 2 || node.scrollHeight > node.clientHeight + 3 ||
          rect.left < 0 || rect.right > window.innerWidth || rect.bottom > window.innerHeight || rect.top < 0;
      }).map((node) => [node.id || node.dataset.act || node.className,
        node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight]);
    });
    await p.mouse.move(7, 20);
    await shot(p, label);
    assert.deepEqual(bad, [], label);
  };
  const fit = async (id, title) => {
    await click("wallPost:" + id);
    await p.waitForSelector('[data-act="wallPost:' + id + '"][aria-pressed="true"]');
    await measure("watch-" + title);
    if (!photos) return;
    await click("examine");
    await p.waitForSelector("#window.inspecting #blueprint");
    await shot(p, "portrait-" + title);
    await press("Escape");
  };
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, { key, s });
  await p.goto(origin);
  await ready(p);
  await press("F4");
  await measure("watch-table");
  await click("wallMuster");
  assert.equal(await p.locator(".guard-queue .sworn").count(), 6);
  assert.match(await p.locator(".guard-pay").innerText(), /侧鳞披膊/);
  await fit(2, "archer");
  await fit(0, "shield");
  await fit(4, "timber");
  await click("wallFirst", "wallRole:2", "wallPlace:1");
  const now = await saved(p);
  const g = { s, town: true };
  assert(M.place(g, 4, 0) && M.equip(g, 4, 2) && M.place(g, 4, 1));
  assert.deepEqual(now.bastion, s.bastion);
  for (const k of ["civic", "stock", "level", "equip"]) assert.deepEqual(now[k], s[k]);
  await p.reload();
  await ready(p);
  await press("F4");
  await click("wallMuster", "wallPost:4");
  assert.equal(await p.locator('[data-act="wallRole:2"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-act="wallPost:4"] i').innerText(), "2");
  await click("wallRole:1", "wallBack", "wallRank:1", "wallGo");
  const active = "#wallWatch .guard-flags button";
  await p.waitForSelector(active + ":enabled");
  assert(!M.armed(await saved(p)));
  assert.match(await p.locator(".guard-flags").innerText(), /甲/);
  await press("F7");
  await p.waitForSelector('[data-act="urgeGate:1"].raised');
  await click("urgeGate:2");
  assert.equal(await p.locator(active + ".raised").count(), 2);
  assert.equal(await p.locator('[data-act="rally"]:disabled').count(), 1);
  await measure("watch-orders", "#wallWatch");
  await p.waitForSelector(active + ".raised", { state: "hidden" });
  await p.waitForSelector(active + ":enabled");
  await press("F6");
  await p.waitForSelector('[data-act="urgeGate:0"].raised');
  await measure("watch-relief", "#wallWatch");
  check();
  console.log("PC gatewatch", width, height, "save, obligations, keys, click and relief");
}
if (require.main === module)
  require("./pc-fixture")("gatewatch-pc-" + width, play, { width, height }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { play, train };
