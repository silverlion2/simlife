"use strict";
// Every design choice goes through the same controls as on a fresh PC.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const W = require("../../js/frost/wardplan");
const S = require("../../js/frost/council");
const { run } = require("./homecoming");
const small = process.argv.includes("--small");
const width = small ? 960 : 1440, height = small ? 540 : 900;
async function inspect({ context, open, key, ready, act, shot, saved, check, origin }) {
  const g = run(), s = g.s;
  s.time = Date.now();
  const page = await open(context, "empty");
  await page.clock.setFixedTime(s.time);
  await page.evaluate(([name, save]) => {
    localStorage.setItem(name, JSON.stringify(save));
    localStorage.setItem("frost.quality", "fast");
  }, [key, s]);
  await page.goto(origin);
  await ready(page);
  const press = (k) => page.keyboard.press(k);
  const click = async (cmd) => {
    await act(page, cmd);
    check();
  };
  const verify = async () => {
    const actual = await saved(page);
    for (const k of ["buildings", "stock", "civic", "route", "company", "level", "equip"])
      assert.deepEqual(actual[k], s[k], k);
    assert.deepEqual(F.load(JSON.stringify(actual), s.time), actual);
    check();
  };
  const panel = async (name) => {
    const clip = await page.locator("#content").evaluate((area) =>
      [area, ...area.querySelectorAll(".ward-foot,.council-sheet,.council-chart,.ward-review-main li,button:not(.quarter)")]
        .filter((node) => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)
        .map((node) => [node.id || node.className, node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight]));
    assert.deepEqual(clip, [], name);
    await shot(page, name);
  };
  await shot(page, "before");
  await press("o");
  await click("wardOpen");
  await click("wardCouncil");
  await page.waitForSelector(".council-sheet");
  assert.equal(await page.locator(".council-sheet").count(), 3);
  await press("Escape");
  await page.waitForSelector(".ward-map");
  await verify();
  await click("wardCouncil");
  await click("wardInk:3");
  await click("wardRotate");
  await panel("sheets");
  await click("wardTake:1");
  await panel("draft");
  await press("Control+z");
  await click("wardReview");
  assert((await page.textContent(".ward-review")).includes("新建 1 栋"));
  await press("Escape");
  await press("Control+y");
  await click("wardReview");
  assert((await page.textContent(".ward-review")).includes("新建 2 栋"));
  assert((await page.textContent(".ward-review")).includes("铜顶机巧 · 90°"));
  await panel("review");
  await verify();
  await click("wardSign");
  const old = W.start(g), sheet = S.offer(g, old, 4), plan = S.accept(g, old, sheet, 1, 3, 1);
  assert(W.commit(g, plan, W.quote(g, plan), true));
  await page.waitForSelector(".ward-review", { state: "hidden" });
  await verify();
  await press("Escape");
  await page.waitForSelector("#veil", { state: "hidden" });
  await shot(page, "built");
  await page.reload();
  await ready(page);
  await verify();
  await shot(page, "settled");
  console.log("PASS council, draft edits, live purchasing and file integrity after reload");
}
desktop("council-" + width, inspect, { width, height, timeout: 175000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
