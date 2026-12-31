"use strict";
const assert = require("node:assert/strict");
const sharp = require("sharp");
const pc = require("./pc-fixture");
const F = require("../../js/frost/model");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
pc(
  "expedition-photo",
  async ({ open, key, context, origin, file, ready, check, shot, act, saved }) => {
    const now = Date.now(),
      g = new F.World(F.initial(0)),
      s = g.s;
    assert(g.recruit() && H.sign(g, 3, 1) && R.configure(g, 3, 1, [0, 1, 0]));
    s.sound = false;
    s.mini = true;
    s.time = now - Math.ceil(g.period * 10000);
    const p = await open(context, "empty");
    await p.clock.setFixedTime(now);
    await p.evaluate(
      ({ key, s }) => {
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", "fast");
      },
      { key, s },
    );
    await p.goto(origin);
    await ready(p);
    const at = (name) => p.locator(name);
    const keypress = (name) => p.keyboard.press(name);
    const click = (name) => act(p, name);
    const size = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    async function reachable(selectors) {
      await p.evaluate((items) => {
        const used = [];
        for (const sel of items) {
          const node = document.querySelector(sel),
            b = node.getBoundingClientRect();
          if (!b.width || !b.height || b.x < 0 || b.y < 0 || b.right > innerWidth || b.bottom > innerHeight)
            throw Error("invisible " + sel);
          if (!node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
            throw Error("covered " + sel);
          if (used.some((p) => b.x < p.right && b.right > p.x && b.y < p.bottom && b.bottom > p.y))
            throw Error("overlap " + sel);
          used.push(b);
        }
      }, selectors);
    }
    async function pixels(selector) {
      return at(selector).evaluate((c) => c.toDataURL("image/png").split(",")[1]);
    }
    async function record(canvas, name, fire, needle) {
      const current = await pixels(canvas);
      const capture = p.waitForEvent("download");
      const path = await file(p, fire, name + ".png");
      const result = await capture;
      const title = result.suggestedFilename();
      console.log(title);
      assert.match(title, needle);
      assert(!/NaN|undefined/.test(title));
      const a = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(a.info.width, 1800);
      assert.equal(a.info.height, 720);
      const b = await sharp(Buffer.from(current, "base64")).ensureAlpha().raw().toBuffer();
      assert(a.data.equals(b), "The PNG must match the moment selected on the stage");
      return current;
    }
    await keypress("p");
    await at('#partyStage[data-route="3"]').waitFor();
    await keypress("F2");
    await at('#partyStage[data-lens="follow"]').waitFor();
    await reachable([".party-photo", ".party-lens", ".party-paint", ".theater .expand"]);
    await shot(p, "full-stage");
    await record("#partyStage", "live", () => click("partyPhoto"), /远征.*第11战-跟拍/);
    await keypress("Escape");
    await click("report");
    await click("logTab:4");
    await at('.reprise[data-round="10"][data-result="lost"]').waitFor();
    const slider = at(".re-track input");
    const canvas = ".re-paint";
    const original = await pixels(canvas),
      cursor = await slider.inputValue();
    const before = await saved(p);
    await keypress("F2");
    await at('.re-lens[aria-pressed="true"]').waitFor();
    const selected = await record(canvas, "replay", () => keypress("f"), /回放.*第10战-跟拍/);
    assert(original !== selected, "lens must reframe the combat");
    await at(".re-imprint").click();
    await at("#galleryHud .gc-frame").waitFor();
    assert.match(await at("#galleryHud .gc-local").textContent(), /远征回放/);
    await keypress("Escape");
    assert.equal(await pixels(canvas), selected, "closing a painting must restore the replay position");
    assert.equal(await slider.inputValue(), cursor);
    for (const [w, h] of [
      [960, 540],
      [1280, 720],
      [1920, 1080],
      [2560, 1440],
    ]) {
      await size(w, h);
      await reachable([
        ".re-lens",
        ".re-photo",
        ".re-imprint",
        ".re-play",
        ".re-speed",
        '.re-controls [data-seek="1"]',
        ".re-track input",
      ]);
      assert((await slider.boundingBox()).width > 135);
      if (w <= 1280) await shot(p, "replay-" + w);
    }
    await at(".re-plan").click();
    await at('.reprise[data-trial="true"]').waitFor();
    await keypress("Shift+f");
    await at("#galleryHud .gc-frame").waitFor();
    assert.match(await at("#galleryHud .gc-local").textContent(), /远征试演/);
    await keypress("Escape");
    assert.equal(await slider.inputValue(), cursor);
    assert(
      selected !== (await record(canvas, "alternative", () => at(".re-photo").click(), /试演.*第10战-跟拍/)),
    );
    await at(".re-plan").click();
    await slider.press("ArrowLeft");
    assert(selected !== (await pixels(canvas)));
    await slider.press("ArrowRight");
    assert(selected === (await pixels(canvas)));
    await at(".re-lens").click();
    assert(original === (await pixels(canvas)));
    assert.deepEqual(await saved(p), before);
    await keypress("F2");
    await p.clock.setFixedTime(now + Math.ceil(1000 * g.period));
    await at(".re-new").waitFor();
    assert.equal(await at(".reprise").getAttribute("data-round"), "10");
    assert(selected === (await pixels(canvas)));
    await at(".re-new").click();
    await at('.reprise[data-round="11"]').waitFor();
    check();
    console.log(
      "PASS full stage, replay, reversible tactic, pinned frame with new live income and 3 exact photos",
    );
  },
  { width: 960, height: 540, timeout: 140000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
