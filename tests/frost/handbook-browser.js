"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

// Use the visual timing line and actual key events. No game object or
// campaign file is patched to arrange this sequence.
async function linkStroke(page) {
  return page.evaluate(async () => {
    const strokes = document.querySelector("#strokes");
    const wait = () => new Promise((done) => requestAnimationFrame(done));
    const tap = () => {
      for (const type of ["keydown", "keyup"])
        document.dispatchEvent(
          new KeyboardEvent(type, { bubbles: true, cancelable: true, code: "Digit6", key: "6" }),
        );
    };
    const tries = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      while (!strokes.hidden) await wait();
      tap();
      let stamp = await wait();
      const times = [];
      let queued = false;
      for (let i = 0; i < 160; i++) {
        if (strokes.hidden) break;
        const t = (1 - Number(strokes.style.getPropertyValue("--left"))) * 1.2;
        times.push(+t.toFixed(3));
        if (strokes.dataset.stroke === "2") {
          if (!queued) throw Error("double triggered attack");
          return { queued, tries, times };
        }
        // The displayed cooldown lasts 0.46 s. Tap before it expires.
        // On a slow PC a frame can span the entire pre-input window.
        // Use the real keyboard timestamp in that case.
        if (!queued && t>.195 && t<.444) {
          if(t<.346){
            const waitMs=stamp+(.366-t)*1000-performance.now();
            if(waitMs>0)await new Promise(done=>setTimeout(done,waitMs));
          }
          const actual=(1-Number(strokes.style.getPropertyValue("--left")))*1.2;
          if(actual<.444&&actual>=t&&!strokes.hidden){
            times.push({pressedAt:actual,elapsedMs:Math.round(performance.now()-stamp)});
            tap();
            queued = true;
          }
        }
        stamp = await wait();
      }
      tries.push({ queued, times });
    }
    return { queued: false, tries };
  });
}
desktop(
  "reading",
  async ({ open, ready, act, shot, saved }) => {
    const p = await open();
    await ready(p);
    const send = (k) => p.keyboard.press(k);
    const hit = (cmd) => act(p, cmd);
    const text = (q) => p.locator(q).textContent();
    const active = () => p.evaluate(() => document.activeElement.dataset.act || document.activeElement.id);
    const cold = await saved(p);
    assert.equal(cold.level, 1);
    assert(cold.equip.every((x) => !x.plus && !x.tier));
    assert(!cold.saga.aid);
    await send("Escape");
    assert.equal(await text("#restName"), "烬誓骑士");
    assert.equal(await active(), "close");
    assert.equal(await p.getAttribute('#interlude [role="switch"][data-act="aid"]', "aria-checked"), "false");
    const first = await p.locator("#restProgress").getAttribute("style");
    await p.waitForFunction(
      (before) => document.getElementById("restProgress").getAttribute("style") !== before,
      first,
    );
    await shot(p, "settings");
    await hit("feedback:1");
    await send("ArrowRight");
    assert.equal(await active(), "feedback:2");
    assert.equal(await p.evaluate(() => localStorage.getItem("frost.quality.feedback")), "2");
    await send("ArrowLeft");
    assert.equal(await active(), "feedback:1");
    await hit("music:1");
    await send("ArrowLeft");
    assert.equal((await saved(p)).music, 0);
    await hit("controls");
    await hit("rebind:0");
    await send("6");
    await hit("adjust:right,4");
    await send("Escape");
    await send("/");
    assert.equal(await active(), "manualQuery");
    const input = p.locator("#manualQuery");
    await input.fill("6");
    assert.match(await text("#folio"), /连续普攻/);
    await input.fill("闪避");
    assert.match(await text("#folio"), /鼠标右键当前为 架挡/);
    await input.fill("转移");
    assert.match(await text("#folio"), /导出 JSON/);
    await input.fill("w 1");
    assert.match(await text("#folio"), /没有找到/);
    await send("Escape");
    assert.equal(await input.inputValue(), "");
    await send("ArrowRight");
    assert.match(await text("#folio"), /重击|破防/);
    await shot(p, "combat");
    await send("Escape");
    await send("n");
    await p.waitForSelector('#window[data-page="atlas"]');
    await send("Escape");
    await send("k");
    await hit("yard");
    await hit("practiceStart");
    await ready(p);
    await p.waitForSelector("#drillScore");
    await send("Escape");
    assert.match(await text(".rest-status"), /演武场/);
    await hit("manual");
    assert.match(await text("#folio"), /架挡/);
    await send("Escape");
    await send("Escape");
    const report = await linkStroke(p);
    console.log("Stroke input", JSON.stringify(report));
    assert(report.queued);
    await p.keyboard.down("6");
    await p.waitForSelector('#strokes[data-stroke="3"]:not([hidden])');
    await shot(p, "chain");
    await send("Escape");
    await p.keyboard.up("6");
    await send("t");
    await p.waitForSelector('#window[data-page="leave"]');
    await hit("home");
    await ready(p);
    const after = await saved(p);
    assert.deepEqual(after.equip, cold.equip);
    assert.deepEqual(after.wins, cold.wins);
    assert.equal(after.saga.aid, false);
    console.log(
      "Pause, live idle route, navigation, remaps, lookup, early key tap, rehearsal and return passed",
    );
  },
  { width: 1280, height: 720, timeout: 210000 },
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
