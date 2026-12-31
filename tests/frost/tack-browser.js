"use strict";
// Start from a pre-trial save and one partly decorated career. From the
// moment the PC opens each save, only the actual player controls edit it.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/storm");
const wide = process.argv.includes("--wide");

function campaign(veteran) {
  const s = F.initial(Date.now());
  s.paused = true;
  s.sound = false;
  if (!veteran) delete s.storm;
  else {
    const g = new F.World(s);
    assert(g.roam() && O.leave(g));
    s.range.sun = 0.75;
    for (const p of O.R.sites)
      if (p.kind === "cairn") s.range.seen[p.id] = s.range.done[p.id] = 1;
    for (const [i, level] of [3, 2, 1].entries()) {
      s.range.stars[i] = 1;
      s.storm.ranks[i] = s.storm.wins[i] = level;
      for (let j = 0; j < level; ++j) s.storm.best[3 * i + j] = 32000;
    }
    assert(S.equip(s, [0, 1, 0]));
  }
  const restored = F.load(JSON.stringify(s), s.time);
  assert(restored && S.valid(restored));
  assert.deepEqual(restored.storm, veteran ? s.storm : S.initial());
  return s;
}

// Read what was rendered, not just button states. The fitted and ridden
// animals are different rigs, and both must actually carry the new meshes.
function observe() {
  const pose = Art.hart.step;
  window.harts = { restored: 0 };
  Art.hart.step = (v, model, dt) => {
    const result = pose(v, model, dt);
    if (model.visible && result.mix > 0.98) {
      const parts = FrostStorm.names.map((name) => model.getObjectByName(name));
      window.harts[v.scene ? "live" : "stand"] = {
        angle: result.angle,
        coat: v.game.s.range.coat,
        levels: v.game.s.storm.tack.slice(),
        meshes: parts.map((o) => o?.geometry?.attributes.position.count || 0),
      };
    }
    return result;
  };
  const draw = FrostCampingUI.draw;
  FrostCampingUI.draw = (g, u, dt) => {
    if (!u.bed?.fit) return draw(g, u, dt);
    const v = u.bed.view, lamp = v.light;
    const frame = () => JSON.stringify([
      lamp.position.toArray(), lamp.color.toArray(), lamp.intensity, v.scene.matrixWorldAutoUpdate,
      v.hero.visible, v.rangeTent.visible, v.rangeRoads.visible, v.rangeCart.visible, v.rangeSites.visible,
    ]);
    const before = frame();
    draw(g, u, dt);
    if (frame() !== before || v.rangeDisplay.visible || v.rangeDisplay.position.y !== 0)
      throw new Error("Camp preview altered the live scene");
    window.harts.restored++;
  };
}
async function run({ open, context, check, ready, key, origin, shot, saved }) {
  const p = await open(context, "empty");
  const press = (k) => p.keyboard.press(k);
  const item = (cmd) => p.locator('#content [data-act="' + cmd + '"]:visible');
  const click = (cmd) => item(cmd).click();
  const focus = () => p.evaluate(() => document.activeElement?.dataset.act);
  const outside = async () => {
    for (const q of ["#veil", "#transition"]) await p.locator(q).waitFor({ state: "hidden" });
    await p.locator("#roamGuide:visible").waitFor();
    check();
  };
  const enter = async (s) => {
    await p.evaluate(
      ({ s, key }) => {
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", "fast");
      },
      { s, key }
    );
    await p.goto(origin);
    await ready(p);
    await p.evaluate(observe);
    await press("Shift+g");
    await outside();
  };
  const camp = async () => {
    await p.locator("#roamTent").click();
    await item("rwTack").waitFor();
  };
  const capture = async (name) => {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const clipped = await p.evaluate(() => {
      const panel = document.querySelector("#content");
      const errors = panel.scrollHeight > panel.clientHeight + 1 ? ["scroll"] : [];
      const title = document.querySelector("#title");
      if (title.clientHeight > parseFloat(getComputedStyle(title).fontSize) * 2 || title.scrollWidth > title.clientWidth + 1)
        errors.push("title");
      for (const b of panel.querySelectorAll("button, small")) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight ||
            b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)
          errors.push([b.textContent, r.x, r.y, r.width, r.height]);
      }
      return errors;
    });
    assert.deepEqual(clipped, []);
    await shot(p, name);
  };
  const rig = async (levels, kind = "stand") => {
    await p.waitForFunction(([key, values]) => window.harts[key]?.levels.join() === values, [kind, levels.join()]);
    const result = await p.evaluate((name) => window.harts[name], kind);
    assert.deepEqual(result.meshes.map(Boolean), levels.map(Boolean));
    return result;
  };
  await enter(campaign(false));
  console.log("Entered pre-trial save");
  await camp();
  await click("rwStyle:2");
  await click("rwDye:3");
  await click("rwCoat:3");
  await capture("camp");
  await click("rwTack");
  await click("rwTier:3");
  assert(await item("rwTackUse").isDisabled());
  const first = await rig([3, 3, 3]);
  assert.equal(first.coat, 3);
  await capture("trial");
  assert((await p.evaluate(() => window.harts.restored)) > 0);
  await press("d");
  await p.waitForFunction((a) => window.harts.stand.angle !== a, first.angle);
  const turn = await p.evaluate(() => window.harts.stand.angle);
  const rect = await p.locator(".rw-drag").boundingBox();
  await p.mouse.move(rect.width * 0.3, rect.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(rect.width * 0.56, rect.height * 0.5, { steps: 3 });
  await p.mouse.up();
  await p.waitForFunction((a) => Math.abs(window.harts.stand.angle - a) > 1, turn);
  for (let i = 0; i < 3; ++i) {
    await click("rwDetail:" + i);
    const hint = await p.locator(".rw-unlock").innerText();
    assert(hint.includes(["麦浪原", "灰烬炉谷", "寒杉雪岭"][i]) && hint.includes("风暴试炼 · 三阶"));
    await capture("detail-" + i);
  }
  await click("rwTackWhole");
  await click("rwTier:8");
  await press("ArrowDown");
  assert.equal(await focus(), "rwTier:12");
  await press("2");
  await press("ArrowUp");
  assert.equal(await focus(), "rwTier:10");
  await press("0");
  await press("ArrowRight");
  await rig([3, 1, 2]);
  await press("Escape");
  assert.equal(await focus(), "rwTack");
  for (const cmd of ["rwDye:3", "rwStyle:2", "rwCoat:3"])
    assert.equal(await item(cmd).getAttribute("aria-pressed"), "true");
  await rig([0, 0, 0]);
  await press("Escape");
  await outside();
  let s = await saved(p);
  assert.equal(s.range.tent, null);
  assert.equal(s.range.coat, 0);
  assert.deepEqual(s.storm, S.initial());

  // Leave the active origin before replacing the test career, as the
  // desktop client has one writer and checks its base on every commit.
  await p.goto(origin + "empty");
  const veteran = campaign(true);
  await enter(veteran);
  console.log("Entered partly decorated save");
  await camp();
  await click("rwTack");
  await rig([0, 1, 0]);
  await click("rwTackBest");
  await rig([3, 2, 1]);
  await press("Tab");
  await press("Tab");
  assert.equal(await focus(), "rwTackUse");
  await p.keyboard.down("Enter");
  await p.keyboard.down("Enter"); // Key repeat must not save the tent.
  await p.keyboard.up("Enter");
  assert.equal(await focus(), "rwConfirm");
  await capture("draft");
  await press("Escape");
  await outside();
  assert.deepEqual((await saved(p)).storm, veteran.storm);
  await camp();
  await click("rwCoat:2");
  await click("rwTack");
  await click("rwTackBest");
  await click("rwTier:6");
  await click("rwTier:8");
  await rig([2, 0, 1]);
  await capture("pair");
  await click("rwTackUse");
  await click("rwTack");
  await click("rwTier:3");
  await click("rwTackBack");
  await rig([2, 0, 1]);
  await click("rwConfirm");
  await outside();
  s = await saved(p);
  assert.deepEqual(s.storm, { ...veteran.storm, tack: [2, 0, 1] });
  assert.equal(s.range.coat, 2);
  assert(s.range.tent);
  await p.reload();
  await ready(p);
  await p.evaluate(observe);
  await press("Shift+g");
  await outside();
  await press("z");
  assert.equal((await rig([2, 0, 1], "live")).coat, 2);
  console.log("Restored mounted set");
  check();
}
desktop(wide ? "tack-wide" : "tack", run, {
  width: wide ? 1440 : 960,
  height: wide ? 900 : 600,
  timeout: 180000,
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
