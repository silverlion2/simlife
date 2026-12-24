"use strict";
const assert = require("node:assert/strict");
async function exercise({ page, enter, ready, capture, save, errors }) {
  const before = await save();
  const drill = page.locator("#drillScore");
  const marks = page.locator("#reviewMarks button");
  const wait = async (key) => page.locator(key).first().waitFor({ state: "visible", timeout: 240000 });
  const start = async (z) => {
    await enter("$k", "yard", "practiceMode:9");
    if ((await page.locator('[data-act="practiceRam"]').innerText()).includes("切至撞"))
      await enter("practiceRam");
    await enter("practiceZone:" + z);
    await ready();
    await capture("ram-lesson-" + z);
    await enter("practiceStart");
    await ready();
  };
  const result = async () => console.log("Impact", (await drill.locator("dd").allTextContents()).join(" · "));
  const shot = async (kind, name, focus = false) => {
    await wait("#reviewBar");
    const labels = await marks.evaluateAll((a) => a.map((b) => b.title));
    console.log(labels);
    const i = labels.findIndex((s) => s.includes("撞头") && s.includes(kind));
    assert(i >= 0, kind);
    await marks.nth(i).click();
    if (focus) await enter("$c", "$l");
    await ready();
    await capture(name);
  };
  await start(0);
  await wait('#drillScore[data-charge="wind"]');
  await page.keyboard.down("Shift");
  try {
    await wait("#fervor.holding");
    await capture("ram-incoming");
    await wait('#drillScore[data-arrest="1"]');
    await result();
    assert.equal(await drill.getAttribute("data-gate"), "99");
    await enter("$F3");
  } finally {
    await page.keyboard.up("Shift");
  }
  await shot("持盾", "ram-hold", true);
  await enter("$c");
  await ready();
  await capture("ram-hold-reverse");
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  await start(2);
  await wait('#drillScore[data-crush="yes"]');
  await result();
  assert(Number(await drill.getAttribute("data-gate")) < 99);
  await enter("$F3");
  await shot("受击", "ram-chest", true);
  await shot("挤压", "ram-slat");
  await enter("still:exit");
  await ready();
  await enter("$z");
  await ready();
  await wait('#clashTutor[data-beat="bind"]');
  await page.keyboard.press("Shift");
  await wait('#drillScore[data-returned="1"]');
  await result();
  assert.equal(await drill.getAttribute("data-gate"), "99");
  await enter("$F3");
  await shot("精准架反", "ram-catch", true);
  await enter("still:exit");
  await ready();
  await enter("$t", "home");
  await ready();
  const after = await save();
  assert.deepEqual(after.bastion, before.bastion);
  assert.deepEqual(after.fights, before.fights);
  assert.deepEqual(errors, []);
  console.log("PASS charge, brace, carry, pressure review, fresh gate, parry and no payout");
}
module.exports = { exercise };
