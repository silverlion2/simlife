"use strict";
// Earn the boarding and night-watch entries via the campaign fixtures, then
// use only normal mouse/keyboard input and observable HUD/canvas output.
// --source serves the manifest, --wide selects 1440×900. --studio and
// --field split the run for debugging on slow software renderers.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const Guide = require("../../js/frost/tactics");
const Chart = require("../../js/frost/tactics-chart");
const Probe = require("../../js/frost/tactics-probe");
const D = require("../../js/frost/roadborn");
const B = require("../../js/frost/boarding");
const W = require("../../js/frost/curfew");
const N = require("../../js/frost/nightfall");
const { play } = require("./watch-play");
const wide = process.argv.includes("--wide");
const size = wide ? { width: 1440, height: 900 } : { width: 960, height: 600 };
const label = "tactics-" + (wide ? "wide" : "compact");
function watch() {
  const g = require("./nightwatch").advanced();
  for (const chapter of [0, 1]) {
    assert(W.start(g, chapter));
    play(g, { plan: "lamps", validate: true });
    assert.equal(g.result, "victory");
    g.home();
    require("./homecoming").improve(g);
  }
  assert.equal(g.s.vigil.wins[2][0], 0);
  return g.s;
}
desktop(
  label,
  async ({ open, origin, context, profile, key, ready, shot, saved, act, check }) => {
    const { g } = require("./seafarer").career({ keys: true, step: 16 });
    const entry = g.s;
    assert(entry.saga.ending && entry.pilot.moored);
    const codex = '#window[data-page="codex"]';
    const heading = ".codex .entry h2",
      cue = "#lessonTip",
      clock = "#lessonClock",
      seek = "#lessonSeek",
      canvas = "#blueprint";
    let p,
      ctx = context;
    const press = (k) => p.keyboard.press(k);
    const click = (k) => act(p, k);
    const text = (q) => p.locator(q).first().textContent();
    const visible = (q, state = "visible") => p.locator(q).first().waitFor({ state });
    const hidden = (q) => visible(q, "hidden");
    const command = (k) => '[data-act="' + k + '"]';
    const pressed = (k) => command(k) + '[aria-pressed="true"]';
    const picture = (q) => shot(p, q);
    const value = () => p.locator(seek).inputValue();
    const frame = () =>
      p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    async function load(s = entry) {
      if (p) {
        await ctx.close();
        check();
        ctx = await profile();
      }
      p = await open(ctx, "empty");
      p.on("pageerror", (e) => console.warn(e.stack));
      await p.evaluate(
        ({ s, key, wide }) => {
          s.time = Date.now();
          localStorage.setItem(key, JSON.stringify(s));
          localStorage.setItem("frost.quality", wide ? "auto" : "fast");
        },
        { s, key, wide },
      );
      await p.goto(origin);
      await ready(p);
    }
    const measure = async (selector = canvas) =>
      p.locator(selector).evaluate((c) => {
        const { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
        let sum = 0,
          opaque = 0,
          n = 0;
        for (let i = 0; i < data.length; i += 4 * 13) {
          if (data[i + 3] > 30) opaque++;
          sum = (sum * 31 + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7) >>> 0;
          n++;
        }
        return { sum, body: opaque / n };
      });
    async function verify(name, custom = true) {
      await visible(heading);
      const title = await text(heading);
      if (name instanceof RegExp) assert.match(title, name);
      else if (name) assert.equal(title, name);
      assert.equal(await p.locator(".codex-zones button").count(), 11);
      const overflow = await p.evaluate(() => {
        const nodes = [
          ...document.querySelectorAll("#content,.codex-zones button,.codex .entry button,#lessonExplain"),
        ];
        return nodes
          .map((n) => [n.id || n.className, n.scrollWidth - n.clientWidth, n.scrollHeight - n.clientHeight])
          .filter(([id, x, y]) => x > 1 || (id === "content" && y > 1));
      });
      assert.deepEqual(overflow, [], title + " text must fit");
      const mark = await measure();
      assert(mark.body > 0.01 && mark.sum !== 0, title + " 3-D model is blank");
      if (custom) {
        assert((await measure("#lessonTrack")).body > 0.01, title + " position chart is blank");
        assert(await text("#lessonExplain"));
        assert.match(await text(clock), /\d+\.\d\d \/ \d+\.\d\d 秒/);
        assert.equal(await p.locator(".lesson-cues [aria-pressed=true]").count(), 1);
      }
      check();
      return mark.sum;
    }
    async function normal(mode = "y") {
      await press(mode);
      await hidden("#veil");
      assert.equal(await p.locator(".showpiece canvas[aria-hidden=true]").count(), 0);
      check();
    }
    async function hold(i, useKey = true) {
      if (useKey) await press("Digit" + (i + 1));
      else await click("tactic:step," + i);
      await visible(pressed("tactic:step," + i));
      assert.match(await text(cue), /·/);
      assert.equal(await p.locator(".showpiece canvas").count(), 1);
    }
    async function rotate() {
      const c = p.locator(canvas),
        box = await c.boundingBox();
      const before = await measure();
      await p.mouse.move(box.x + 0.38 * box.width, box.y + 0.4 * box.height);
      await p.mouse.down();
      await p.mouse.move(box.x + 0.64 * box.width, box.y + 0.42 * box.height, { steps: 5 });
      const beforeStep = await value();
      await press("Digit3");
      assert.equal(await value(), beforeStep, "stage and pose stay together while orbiting");
      await p.mouse.up();
      await visible(pressed("tactic:step,2"));
      assert(Number(await value()) > Number(beforeStep));
      await frame();
      const after = await measure();
      assert.notEqual(before.sum, after.sum, "mouse orbit");
      await hold(1);
      assert.notEqual(before.sum, (await measure()).sum, "returning to the first pose preserves yaw");
      await c.focus();
      const turned = await measure();
      await press("ArrowRight");
      assert.notEqual(turned.sum, (await measure()).sum, "keyboard orbit");
    }
    async function position(page, index) {
      const s = Guide.state();
      Guide.open(s, page, index);
      const c = Guide.lesson(s).moves[0],
        guide = Chart.frame(c, 252, 164),
        target = Chart.plan(c).target;
      const track = p.locator("#lessonTrack");
      const rect = await track.boundingBox();
      const locate = (point) => [
        rect.x + ((point.x * guide.unit + guide.x) * rect.width) / 252,
        rect.y + ((point.z * guide.unit + guide.y) * rect.height) / 164,
      ];
      const state = () => track.getAttribute("data-state");
      const expected = Probe.test(c, c.g.h);
      await p.mouse.click(...locate(target));
      assert.equal(await state(), Probe.test(c, target).kind, "recommended position");
      if (page === "crown") {
        assert.match(await text(cue), /破镜缺口/);
        await picture("mirror-refuge");
        await p.mouse.click(...locate(target), { button: "right" });
        assert.equal(await state(), "");
        return;
      }
      await click("replay:0");
      await visible(pressed("replay:0"));
      await p.mouse.move(...locate(target));
      await p.mouse.down();
      await p.mouse.move(...locate(c.g.h), { steps: 8 });
      assert.equal(await state(), "impact", "hover the actual edge");
      await p.mouse.up();
      await visible("#lessonTrack:focus");
      assert.match(await text(cue), /秒触身/);
      assert(Math.abs(Number(await value()) * 0.001 * c.duration - expected.time) < 0.04, "timed contact");
      const initial = await text(clock);
      await press("ArrowRight");
      const moved = await text(clock);
      assert.notEqual(initial, moved, "nudge the standing position");
      await picture("point-contact");
      await press("ArrowLeft");
      assert.equal(await text(clock), initial);
      await click("tactic:move,1");
      assert.equal(await state(), "");
      await click("tactic:move,0");
      assert.equal(await state(), "impact");
      assert.equal(await text(clock), initial);
      await normal();
      await press("y");
      await visible(codex);
      assert.equal(await state(), "impact", "position persisted in the field book");
      assert.equal(await text(clock), initial);
      await press("r");
      assert.equal(await state(), "");
      await hold(0);
    }
    async function turntable() {
      await press("y");
      await visible(codex);
      await verify(null, false);
      for (const i of [5, 6, 7]) {
        await click("species:" + i);
        await verify(i === 7 ? "负灯巨鲸" : null, false);
      }
      await click("replay:1");
      await click("species:8");
      const raised = await verify("牵灯傀师");
      await picture("moon-strings");
      await position("night", 2);
      await hold(1);
      const cast = await verify("牵灯傀师");
      assert.notEqual(raised, cast);
      const strike = Number(await value());
      await hold(2, false);
      assert(Number(await value()) > strike);
      await hold(0);
      assert(Number(await value()) < strike);
      assert.equal((await measure()).sum, raised, "same phase has reproducible pose");
      const thumb = p.locator(seek);
      await thumb.focus();
      await press("End");
      await p.waitForFunction(() =>
        document.querySelector("#lessonSeek").getAttribute("aria-valuetext").startsWith("收势"),
      );
      assert.equal(await value(), "1000");
      const line = await thumb.boundingBox();
      await p.mouse.click(line.x + line.width * 0.42, line.y + line.height * 0.5);
      await frame();
      assert(Math.abs(Number(await value()) - 420) < 40, "seek by pointer");
      await thumb.focus();
      await press("Home");
      await frame();
      assert.equal(await value(), "0");
      await press("Space");
      await visible(pressed("replay:0"));
      await frame();
      await click("replay:0");
      assert.match(await text(command("replay:0")), /继续播放/);
      const stopped = await text(clock);
      await frame();
      assert.equal(stopped, await text(clock), "pause preserves time");
      await click("replay:0");
      await p.waitForFunction(() => document.querySelector("#lessonSeek").value === "1000");
      assert.match(await text(command("replay:0")), /重播招式/);
      await click("tactic:move,1");
      await visible(pressed("tactic:move,1"));
      const resistance = await text(".resist-strip");
      for (let n = 1; n < 4; n++) {
        await click("replay:2");
        assert.match(await text(command("replay:2")), new RegExp(n + "/3"));
      }
      assert.notEqual(await text(".resist-strip"), resistance, "armor dents affect displayed mitigation");
      await click("replay:2");
      assert.equal(await text(".resist-strip"), resistance);
      await click("replay:1");
      await visible(pressed("replay:1"));
      await hold(1);
      await rotate();
      await press("F3");
      await visible(codex);
      await hidden("#stillHud");
      await click("replay:0");
      await visible(pressed("replay:0"));
      await click("examine");
      await visible("#window.inspecting");
      assert.equal(await p.locator(".showpiece canvas").count(), 1);
      await click("detail:1");
      await press("ArrowLeft");
      await picture("porcelain");
      await click("detail:0");
      await press("Escape");
      await hidden("#window.inspecting");
      await visible(codex);
      for (const i of [0, 1]) {
        await click("tactic:slot," + i);
        await verify(N.nights[i].boss);
      }
      await click("tactic:road");
      for (const i of [0, 1, 2]) {
        await click("tactic:slot," + i);
        await verify(D.names[i]);
        await hold(1, false);
        await picture(["antlers", "forge", "wings"][i]);
      }
      await click("tactic:sea");
      for (const i of [0, 1]) {
        await click("tactic:slot," + i);
        await verify(B.names[i]);
        await click("tactic:move,1");
        await hold(1);
        await picture(i ? "gunnery" : "anchor");
      }
      for (const i of [0, 1, 2]) {
        await click("species:" + i);
        await click("role:2");
        await click("tactic:crown");
        await verify(F.zones[i].boss);
        assert.match(await text(".lesson-tag"), /循灯各阶.*速战二阶起/);
        await hold(1);
        assert.match(await p.locator(command("replay:2")).getAttribute("title"), /同侧/);
        const name = ["briar", "furnace", "mirror"][i];
        await picture(name);
        const time = await text(clock),
          intact = (await measure()).sum;
        let previous = intact;
        // Hold the attack on one frame: each shell catch must change
        // the silhouette, then the turntable must restore the same pose.
        for (let n = 1; n <= 4; n++) {
          await click("replay:2");
          const current = (await measure()).sum;
          assert.notEqual(current, previous, name + " catch " + n);
          assert.equal(await text(clock), time);
          if (wide && n === 3) await picture(name + "-broken");
          previous = current;
        }
        assert.equal(previous, intact, "mended plate did not return to its seat");
        if (i === 2) await position("crown", 2);
      }
      await click("species:0");
      for (const role of [3, 5]) {
        await click("role:" + role);
        await click("replay:1");
      }
      await normal("Escape");
      await press("y");
      await click("species:8");
      await verify("牵灯傀师");
      await click("replay:0");
      await normal();
      await frame();
      assert.deepEqual((await saved(p)).equip, entry.equip);
      assert.deepEqual((await saved(p)).pilot.moored, entry.pilot.moored);
    }
    const state = () =>
      p.evaluate(() =>
        ["#health", "#health i", "#bossMeter span", "#place b", "#place small", "#evePhase"].map((q) => {
          const n = document.querySelector(q);
          return n && [n.textContent, n.style.width];
        }),
      );
    async function field(name, expected, photo = true) {
      if (photo) {
        await press("F3");
        await visible("#stillHud");
        await press("y");
        await hidden("#veil");
        await visible("#stillHud");
        await press("Escape");
        await hidden("#stillHud");
      }
      await press("y");
      await visible(codex);
      const start = await state();
      await verify(expected, name !== "canto");
      if (name !== "canto") {
        await hold(1);
        await click("replay:2");
        await click("replay:1");
      } else await click("replay:0");
      await frame();
      assert.deepEqual(await state(), start, "examining attacks must leave combat paused");
      await press("F3");
      await hidden("#stillHud");
      await visible(codex);
      await normal("Escape");
      await press("y");
      await verify(expected, name !== "canto");
      if (name !== "canto") assert.equal(await text(command("replay:2")), "碎甲 0/3");
      await picture("field-" + name);
      await normal();
      if (photo) {
        await press("F3");
        await visible("#stillHud");
        await press("Escape");
        await hidden("#stillHud");
      }
    }
    await load();
    if (!process.argv.includes("--field")) await turntable();
    if (!process.argv.includes("--studio")) {
      await press("x");
      await visible('#pilotDesk [data-sail="board"]');
      await press("Enter");
      await hidden("#pilotDesk");
      await ready(p);
      await visible("#bossMeter");
      await press("Tab");
      await field("deck", /霍岑|瑟尔/);
      assert.deepEqual((await saved(p)).pilot.moored, entry.pilot.moored);
      await load(watch());
      await press("m");
      await click("eveOpen");
      await click("eveChapter:2");
      await click("eveStart");
      await ready(p);
      await visible("#eveChart");
      await field("vigil", "牵灯傀师");
      assert.equal((await saved(p)).vigil.wins[2][0], 0);
      await load();
      await press("F1");
      await press("Digit5");
      await click("leafGo:side");
      await click("leafWhale");
      await verify("负灯巨鲸", false);
      await press("Escape");
      if (!(await p.isVisible("#veil"))) await press("F1");
      if (!(await p.isVisible(command("leafGo:primary")))) await click("leafBack");
      await press("Digit5");
      await click("leafGo:primary");
      await ready(p);
      await visible("#place.starfall #bossMeter");
      await field("canto", "负灯巨鲸");
      await load();
      await press("F10");
      await click("postRegion:0");
      await click("postEnter");
      await ready(p);
      await visible("#postRail");
      await field("caravan", D.names[0], false);
      await load();
      await press("F8");
      await click("lnStart");
      await ready(p);
      await press("y");
      await visible('#window[data-page="lantern"]');
      await normal();
      await press("y");
      await visible('#window[data-page="lantern"]');
      await normal("Escape");
    }
    check();
    console.log("Checked codex input, interruption, pause and return", label);
  },
  size,
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
