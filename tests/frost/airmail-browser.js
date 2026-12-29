"use strict";
// Fly a complete trip with the real desktop clock, canvas and key bindings.
// The observer only dispatches events. No edits to timing or flight data.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { F, roundTrip } = require("./hunt-fixture");
const wide = process.argv.includes("--wide");
function watch() {
  const pulse = FrostCourierUI.refresh;
  const seen = new Set();
  FrostCourierUI.refresh = function (u, dt) {
    window.postWatch = u;
    const a = u.run;
    if (a && u.mode === "fly" && window.postAssist) {
      const ring = a.objects.find((o) => o.kind === "ring" && o.visible && !o.done);
      if (ring && ring.eta <= 1.55) {
        const r = u.board.getBoundingClientRect();
        u.board.dispatchEvent(
          new PointerEvent("pointermove", {
            pointerType: "mouse",
            clientX: r.left + r.width * 0.42,
            clientY: r.top + (r.height * ring.y) / 720,
            bubbles: true,
          })
        );
      }
      const raven = a.objects.find(
        (o) => o.open && o.visible && !o.done && !seen.has(o.id) && o.eta < 0.434
      );
      if (raven) {
        seen.add(raven.id);
        for (const type of ["keydown", "keyup"])
          window.dispatchEvent(new KeyboardEvent(type, { code: "KeyJ", key: "j", bubbles: true }));
      }
    }
    pulse(u, dt);
  };
}
const fit = () => {
  for (const node of document.querySelectorAll(
    "#content,.cr-post,.cr-portrait,.cr-bar,.cr-desk,.cr-goals,.cr-route,.cr-sky,.cr-board,.cr-row,#window button"
  )) {
    const r = node.getBoundingClientRect();
    if (!node.clientWidth || r.height < 1) continue;
    if (
      r.left < -0.5 ||
      r.top < -0.5 ||
      r.bottom > innerHeight + 0.5 ||
      r.right > innerWidth + 0.5 ||
      node.scrollWidth > node.clientWidth + 2 ||
      node.scrollHeight > node.clientHeight + 2
    )
      throw Error(
        "clipped " +
          (node.dataset.act || node.id || node.className) +
          " " +
          (node.scrollWidth - node.clientWidth) +
          " " +
          (node.scrollHeight - node.clientHeight)
      );
  }
};
async function run({ open, key, act, origin, context, shot, check, ready, saved }) {
  const s = F.initial(Date.now());
  s.sound = false;
  const p = await open(context, "empty");
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { key, s }
  );
  const keypress = (k) => p.keyboard.press(k);
  const click = (id) => act(p, id);
  const screen = (name) => p.locator('#window[data-page="' + name + '"]:visible').waitFor();
  const phase = (m) => p.waitForFunction((m) => window.postWatch?.mode === m, m);
  const capture = async (tag) => {
    await p.evaluate(fit);
    await shot(p, tag);
    check();
  };
  await p.goto(origin);
  await ready(p);
  await p.evaluate(watch);
  await keypress("Shift+P");
  await screen("courier");
  await phase("desk");
  await p.waitForFunction(() =>
    [...document.querySelectorAll("img[data-plate]")].every((i) => i.naturalWidth)
  );
  await capture("new");
  await click("flyCoat:2");
  assert(await p.locator('[data-act="flyWear"]').isDisabled());
  await click("flyPose");
  await keypress("3");
  assert(await p.locator('[data-act="flyStart"]').isDisabled());
  await keypress("1");
  await click("flyWind:1");
  assert(await p.locator('[data-act="flyStart"]').isDisabled());
  await click("flyWind:0");
  await click("flyStart");
  await phase("fly");
  await p.waitForFunction(() => postWatch.run.time > 0.21);
  await p.keyboard.down("w");
  await p.waitForFunction(() => postWatch.run.bird.y < 337);
  await p.keyboard.up("w");
  await keypress("Escape");
  await phase("pause");
  const before = await p.evaluate(() => postWatch.run.time);
  await capture("rest");
  assert.equal(before, await p.evaluate(() => postWatch.run.time));
  await p.evaluate(() => (window.postAssist = true));
  await keypress("Escape");
  await phase("fly");
  await p.waitForFunction(() => postWatch.run.rings >= 4);
  await capture("forest");
  await phase("end");
  const trip = await p.evaluate(() => {
    const {
      run: a,
      api: { g, view },
      paid,
    } = postWatch;
    return {
      end: a.end,
      rings: a.rings,
      stars: a.stars,
      posts: g.s.laps,
      stored: g.s.roost,
      receipt: paid,
      cloth: g.s.pennants.cloth,
      score: a.score,
      hp: a.hp,
      guard: a.crows + a.blocks,
      gl: view.studio.getContext().getError(),
    };
  });
  assert.equal(trip.end, "win");
  assert.equal(trip.receipt.style, 1);
  assert.equal(trip.receipt.cloth, trip.cloth);
  assert.equal(trip.cloth, 1 + Number(trip.stars === 3));
  assert.equal(trip.stored.score[0], trip.score);
  assert.equal(trip.gl, 0);
  assert(trip.posts > s.laps);
  assert(trip.guard > 0);
  await capture("delivered");
  await click("flyReview");
  await phase("review");
  await keypress("Space");
  await p.waitForFunction(() => postWatch.play && postWatch.cursor > 0.45);
  await keypress("Space");
  await click("flyRate");
  await click("flyMiss");
  await capture("review");
  const slider = p.locator(".cr-shuttle input");
  const box = await slider.boundingBox();
  await p.mouse.click(box.x + box.width * 0.48, box.y + box.height * 0.5);
  const at = await p.evaluate(() => postWatch.cursor);
  assert(at > 16 && at < 21);
  await click("flyDrill");
  await phase("practice");
  await p.waitForFunction(() => postWatch.drill.time > postWatch.cursor + 0.15);
  const old = await p.evaluate(() => postWatch.run.time);
  assert.equal(old, 38);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await phase("rest");
  await click("flyReview");
  await phase("review");
  assert(Math.abs((await p.evaluate(() => postWatch.cursor)) - at) < 0.01);
  await keypress("Escape");
  await phase("end");
  await keypress("Escape");
  await phase("desk");
  await click("flyCoat:1");
  await click("flyWear");
  await click("flyNest");
  await click("flyNest");
  const atRest = await saved(p);
  assert.equal(atRest.roost.perch, true);
  assert.equal(atRest.roost.style, 1);
  assert.deepEqual(atRest.roost.score, trip.stored.score);
  assert.deepEqual(atRest.roost.wins, trip.stored.wins);
  assert.equal(atRest.pennants.cloth, trip.cloth);
  roundTrip(atRest);
  await click("flyPost");
  await screen("flagstaff");
  await click("staffApply");
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("simlife.frost.v1")).flagstaff.level === 1);
  await capture("perch");
  await keypress("Escape");
  await p.reload();
  await ready(p);
  check();
  await p.evaluate(watch);
  await keypress("Shift+T");
  await screen("moot");
  await click("courier");
  await phase("desk");
  assert.equal(await p.evaluate(() => postWatch.style), 1);
  await keypress("2");
  assert(await p.locator('[data-act="flyStart"]').isEnabled());
  await keypress("Escape");
  await screen("moot");
  await click("pennants");
  await screen("pennants");
  await capture("captain");
  await click("courier");
  await phase("desk");
  await keypress("Escape");
  await screen("pennants");
  await keypress("Escape");
  await screen("moot");
  assert.deepEqual((await saved(p)).roost, atRest.roost);
  console.log(
    "PASS air lane, ongoing caravan, replay, rehearsal, perch, reload, both return paths",
    JSON.stringify(trip)
  );
}
if (require.main === module)
  desktop(wide ? "airmail-wide" : "airmail", run, {
    width: wide ? 1536 : 960,
    height: wide ? 864 : 600,
    timeout: 137000,
  }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = run;
