"use strict";
const assert = require("node:assert/strict");
async function exercise({ page, enter, ready, capture, save, errors }) {
  const before = await save(),
    drill = page.locator("#drillScore");
  const marks = page.locator("#reviewMarks button");
  const wait = async (selector) =>
    page.locator(selector).first().waitFor({ state: "visible", timeout: 240000 });
  const review = async (key, name, help = false) => {
    await wait("#reviewBar");
    const titles = await marks.evaluateAll((btns) => btns.map((b) => b.title));
    console.log("Fire trace", titles);
    const i = titles.findIndex((t) => key.test(t));
    assert(i >= 0, "missing shot " + key);
    await marks.nth(i).click();
    await ready();
    await capture(name + "-wide");
    if (help) await enter("$c", "$l");
    await ready();
    await capture(name);
  };
  const yard = async (z) => {
    await enter("$k", "yard", "practiceMode:9");
    if ((await page.locator('[data-act="practiceGuns"]').innerText()).includes("切至雷"))
      await enter("practiceGuns");
    await enter("practiceZone:" + z);
    await ready();
    await capture("salvo-class-" + z);
    await enter("practiceStart");
    await ready();
  };
  const log = async () => console.log((await drill.locator("dd").allTextContents()).join(" · "));
  const home = async () => {
    await enter("still:exit");
    await ready();
    await enter("$t", "home");
    await ready();
  };
  await yard(1);
  await wait('#drillScore[data-flight="incoming"]');
  await page.keyboard.down("Shift");
  try {
    await page.keyboard.press("PageUp");
    await wait("#fervor.holding");
    await capture("salvo-incoming");
    await wait('#drillScore[data-held="1"]');
    await log();
    assert.equal(await drill.getAttribute("data-gate"), "51");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await review(/截弹/, "salvo-brow", true);
  await enter("$ArrowLeft", "$ArrowLeft", "$ArrowLeft", "$ArrowLeft");
  await ready();
  await capture("salvo-before");
  await home();
  await yard(2);
  await wait('#clashTutor[data-beat="bind"]');
  await page.keyboard.press("Shift");
  await wait('#drillScore[data-returns="1"]');
  await log();
  assert.equal(await drill.getAttribute("data-gate"), "42");
  await enter("$F3");
  await review(/炮弹架反/, "salvo-gold", true);
  await review(/还击命中/, "salvo-reply");
  assert.match(await page.textContent("#stillTitle"), /铸潮巨螯/);
  await enter("$ArrowUp");
  await ready();
  assert.match(await page.textContent("#stillTitle"), /烬誓骑士/);
  await enter("$ArrowDown");
  await ready();
  assert.match(await page.textContent("#stillTitle"), /铸潮巨螯/);
  await enter("$r");
  assert.equal(await page.getAttribute("#reviewFocus", "aria-pressed"), "false");
  await enter("still:exit");
  await ready();
  await enter("duelTempo", "$z");
  await ready();
  await wait('#drillScore[data-flight="incoming"]');
  await log();
  await capture("salvo-reset");
  assert.equal(await drill.getAttribute("data-returns"), "0");
  await enter("$t", "home");
  await ready();
  const after = await save();
  assert.deepEqual(before.bastion, after.bastion);
  assert.deepEqual(before.fights, after.fights);
  assert.deepEqual(errors, []);
  console.log(
    "PASS playable artillery, overhead block, return, contact replay, speed, reset, no persistence",
  );
}
module.exports = { exercise };
