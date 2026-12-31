"use strict";
// A physical mouse click must send a single walk order outside the old
// circular battlefields, with either lens. Keep the full in-game router,
// HUD and authored camera; the test only reads their current state.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F } = require("./hunt-fixture");
function sample() {
  const view = window.survey,
    g = view.game,
    h = g.h,
    E = FrostElevation;
  const check = (ok, info) => {
    if (!ok) throw Error(info);
  };
  const lens = view.camera;
  const heroAt = view.hero.matrixWorld.clone();
  const eye = lens.matrixWorld.clone();
  const marks = [];
  const altitude = E.y(h.x, h.z);
  const fitting = () => {
    view.scene.updateMatrixWorld(true);
    lens.updateMatrixWorld(true);
  };
  fitting();
  // A broken photo or reflection must put all transforms back for the
  // next gameplay query, including the separate shadow target.
  const before = view.sun.target.position.clone(),
    signal = new Error("shutter");
  let caught;
  try {
    Art.hills.render(view, lens, () => {
      fitting();
      check(Math.abs(lens.position.y - eye.elements[13] - altitude) < 1e-6, "camera datum");
      check(Math.abs(view.hero.position.y - heroAt.elements[13] - altitude) < 1e-6, "actor datum");
      check(
        Math.abs(view.sun.target.position.y - before.y - view.rangeGround.userData.highlands.shadowY) <
          1e-6,
        "shadow datum"
      );
      throw signal;
    });
  } catch (err) {
    caught = err;
  }
  check(caught === signal, caught || "missed signal");
  check(
    view.sun.target.position.equals(before) &&
      view.hero.matrixWorld.equals(heroAt) &&
      lens.matrixWorld.equals(eye),
    "world height leaked through a failed draw"
  );

  const k = view.uiScale || 1;
  for (let j = -7; j <= 7; j++)
    for (let i = -12; i <= 12; i++) {
      const target = { x: h.x + i * 0.48, z: h.z + j * 0.54 };
      const [x, y] = view.project(target, 0);
      if (x < 0.16 * view.w || x > 0.84 * view.w || y < 0.16 * view.h || y > 0.77 * view.h) continue;
      const raw = view.point(x, y);
      const dist = FrostReach.gap(raw, target);
      check(dist < 0.001, "the projected cursor and clicked terrain differ by " + dist);
      marks.push({ target, x, y });
    }
  check(marks.length > 48, "missing cursor samples");
  for (const { target, x, y } of marks) {
    const d = FrostReach.gap(h, target);
    if (d < 2.7 || d > 4.6 || Math.abs(E.y(target.x, target.z) - altitude) < 0.16) continue;
    if (document.elementFromPoint(k * x, k * y) !== view.gl.domElement) continue;
    if (!FrostReach.free(target.x, target.z, 0.46)) continue;
    if (FrostReach.sites.some((p) => FrostReach.gap(p, target) < p.r + 1)) continue;
    if (g.range.marks?.some((p) => Math.abs(p.x - x) < p.half + 7 && Math.abs(p.y - y + 5) < 16)) continue;
    const hit = FrostSightline.pick(view, x, y);
    if (hit.kind !== "ground") continue;
    check(FrostReach.gap(hit.point, target) < 0.001, "field cursor limited to a closed battle ring");
    return { samples: marks.length, follow: !!view.chase, altitude, point: target, x: k * x, y: k * y };
  }
  throw Error("no uphill spot " + JSON.stringify([h.x, h.z, altitude, marks.length, lens.type]));
}
async function visit({ context, origin, open, key, ready, shot, check }) {
  const page = await open(context, "empty");
  const s = F.initial(0);
  s.sound = false;
  s.time = Date.now();
  await page.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { key, s }
  );
  await page.goto(origin);
  await ready(page);
  await page.evaluate(() => {
    const label = FrostRoamUI.labels;
    FrostRoamUI.labels = function (view, ...args) {
      window.survey = view;
      window.terrainFrames = (window.terrainFrames || 0) + 1;
      return label(view, ...args);
    };
  });
  await page.keyboard.press("Shift+g");
  await page.locator("#roamGuide:visible").waitFor();
  await page.locator("#transition").waitFor({ state: "hidden" });
  await page.waitForFunction(() => window.survey?.game.range?.time > 0);
  const lenses = [];
  for (let i = 0; i < 2; i++) {
    const data = await page.evaluate(sample);
    lenses.push(data.follow);
    console.log("click", data);
    await page.mouse.click(data.x, data.y);
    await page.waitForFunction(
      ({ x, z }) => {
        const { range, h } = window.survey.game;
        return !range.active && Math.hypot(h.x - x, h.z - z) < 0.64;
      },
      data.point,
      { timeout: 24000 }
    );
    check();
    if (process.argv.includes("--render")) await shot(page, i ? "trail" : "ascent");
    if (i) break;
    const now = await page.evaluate(() => window.terrainFrames);
    await page.keyboard.press("F2");
    await page.waitForFunction((n) => window.terrainFrames > n + 2, now);
  }
  assert.notEqual(lenses[0], lenses[1]);
  await page.keyboard.press("F3");
  await page.waitForFunction(() => !!window.survey.frozen && !window.survey.frozen.dirty);
  const saved = await page.evaluate(() => {
    const v = window.survey;
    return { y: FrostElevation.y(v.game.h.x, v.game.h.z), camera: v.camera.type, hero: v.hero.position.y };
  });
  assert(saved.y > 0.25);
  assert.equal(saved.camera, "PerspectiveCamera");
  console.log("portrait", saved);
  if (process.argv.includes("--render")) await shot(page, "portrait");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.survey.frozen);
  await page.keyboard.press("t");
  await page.locator('#window[data-page="leave"]:visible').waitFor();
  await page.locator('#content [data-act="home"]:visible').first().click();
  await page.locator("#roamGate:visible").waitFor();
  await page.waitForFunction(() => !window.survey.rangeGround && !window.survey.hero.userData.altitude);
  check();
}
desktop("elevation", visit, { source: true, width: 1104, height: 690, timeout: 64000 }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
