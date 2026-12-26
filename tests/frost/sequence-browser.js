"use strict";
// Exercise an imported pre-discipline save via the packaged game and its
// public controls. Do not grant gear, spend gold or alter difficulty.
const assert = require("node:assert/strict");
const path = require("node:path");
const F = require("../../js/frost/model");
const play = require("./hallmark-browser");
const build = ({
  level,
  xp,
  points,
  kills,
  equip,
  bag,
  wins,
  kits,
  talents,
  discipline,
  arsenal,
  quest,
  fights,
  sigil,
  road,
  lattice,
  gadgets,
}) => ({
  level,
  xp,
  points,
  kills,
  equip,
  bag,
  wins,
  kits,
  talents,
  discipline,
  arsenal,
  quest,
  fights,
  sigil,
  road,
  lattice,
  gadgets,
});
async function verify({ s, page, save, loc, ready, nextFrame, act, shot, dir }) {
  const old = F.load(JSON.stringify(s), s.time);
  const stage = async (state = "playing") => {
    await ready();
    await page.waitForSelector('#drillScore[data-sequence="' + state + '"]');
  };
  const buttons = (scope) => page.locator(scope + " kbd").allTextContents();
  const hold = async (key) => {
    await page.keyboard.down(key);
    try {
      await stage("done");
    } finally {
      await page.keyboard.up(key);
    }
  };
  const score = async (name) => {
    await page.mouse.move(3, 5);
    await nextFrame();
    const bounds = await page.locator("#drillScore").evaluate((el) => {
      const r = el.getBoundingClientRect();
      const collisions = ["#expedition", "#avatar", "#actions", "#notice"].filter((id) => {
        const node = document.querySelector(id);
        if (!node?.clientWidth || !node.clientHeight || getComputedStyle(node).opacity === "0") return false;
        const b = node.getBoundingClientRect();
        return b.y < r.bottom && b.bottom > r.y && b.x < r.right && b.right > r.x;
      });
      return {
        collisions,
        clipped: el.scrollWidth > el.clientWidth + 2 || r.bottom > innerHeight,
        text: el.innerText,
      };
    });
    await page.screenshot({ path: path.join(dir, name + ".png") });
    console.log(name, bounds);
    assert(!bounds.clipped);
    assert.deepEqual(bounds.collisions, []);
  };
  const report = async (name, expected) => {
    await act("$t");
    await page.waitForSelector("#content .sq-receipt");
    assert.equal(await page.locator(".sq-receipt li.connected").count(), 3);
    assert.match(await page.locator(".sq-receipt").innerText(), expected);
    assert.equal(await page.locator(".aftermath[open]").count(), 0);
    for (const action of ["close", "home"]) {
      const b = await loc(action).boundingBox();
      assert(b && b.y + b.height <= page.viewportSize().height);
    }
    await shot(name);
  };
  // Device preferences are independent of the campaign. A gadget shortcut
  // swapped with an attack must work even without the first caravan.
  await act(
    "$Escape",
    "controls",
    "rebind:0",
    "$4",
    "rebind:1",
    "$0",
    "rebind:9",
    "$9",
    "adjust:ink,1",
    "close",
  );
  await act("$F1", "$4");
  assert.match(await page.locator("#content").innerText(), /演练连招/);
  await act("leafGo:extra", "skillTab:2");
  assert.deepEqual(await buttons(".sq-steps"), ["E", "0", "R"]);
  assert.match(await page.locator(".study-intro").innerText(), /等级增伤 0%/);
  assert.match(await page.locator(".study-path").innerText(), /陨星雨/);
  assert.match(await loc("learn:2").locator("span").getAttribute("title"), /升至 16%.*余火/);
  await shot("first-lesson");
  await act("sequence:2");
  await stage();
  assert.deepEqual(await buttons("#drillScore dl"), ["E", "0", "R"]);
  assert.deepEqual(await buttons("#drillScore [data-act=practiceReset]"), ["9"]);
  assert.equal(await loc("practiceTarget:0").isVisible(), false);
  await score("practice-guide");
  await act("$e", "$0", "$r");
  await stage("done");
  await score("wet-lightning");
  await report("cast-review", /热裂[\s\S]*导电/);
  await act("close", "$9");
  await stage();
  assert.equal(await page.locator("#drillScore>b").textContent(), "0 / 3");
  assert.match(await page.locator("#drillScore .sq-note").innerText(), /上次/);
  await act("$e", "$0", "$r");
  await stage("done");
  await report("second-pass", /上次连成/);
  await act("close");
  await page.setViewportSize({ width: 960, height: 600 });
  await act("$k", "skillTab:0");
  assert.deepEqual(await buttons(".sq-steps"), ["4", "4", "4"]);
  await shot("switched-technique");
  await act("sequence:0");
  await stage();
  assert.doesNotMatch(await page.locator("#drillScore .sq-note").innerText(), /上次/);
  await hold("4");
  await score("third-strike");
  await report("steel-review", /第三击[\s\S]*发力区 \d\/3/);
  await act("home");
  await ready();
  assert.deepEqual(build(await save()), build(old));
  if (process.argv.includes("--quick")) return;
  await page.reload();
  await ready();
  await act("$k", "skillTab:1", "learn:1", "skillPath:1");
  assert.deepEqual(await buttons(".sq-steps"), ["0", "4"]);
  await shot("ice-guard-school");
  await act("sequence:1");
  await stage();
  await act("$0");
  await page.waitForFunction(() => document.querySelector("#drillScore>b").textContent === "2 / 3");
  await hold("4");
  await score("rime-protection");
  await report("protection-review", /冰铠吸收[\s\S]*实际失血[\s\S]*第一击/);
  await act("home");
  await ready();
  old.points--;
  old.talents[1]++;
  old.discipline.path[1] = 1;
  assert.deepEqual(build(await save()), build(old));
  await act("$k", "yard", "practiceMode:0", "practiceStart");
  await ready();
  await loc("practiceTarget:0").waitFor();
  assert.equal(await page.locator("#drillScore[data-sequence]").count(), 0);
  assert.match(await page.locator("#drillScore [data-go=leave]").textContent(), /结束/);
  await act("$t", "home");
  await ready();
  assert.deepEqual(build(await save()), build(old));
  console.log(
    "Verified migrated save, remapped controls, real strikes, replays and return to regular practice.",
  );
}
async function main() {
  const s = F.initial(0);
  s.sound = false;
  for (const k of ["discipline", "lattice", "gadgets"]) delete s[k];
  await play(s, verify, "sequence");
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = main;
