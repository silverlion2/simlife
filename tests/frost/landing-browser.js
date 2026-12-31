"use strict";
// Check actual physical inputs, including right click release before landing.
// Only the browser clock is controlled. No game state is staged or mutated.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
desktop(
  "landing",
  async ({ open, ready, origin, act, shot, saved }) => {
    const p = await open(undefined, "empty");
    const clock = p.clock;
    await clock.install({ time: new Date() });
    await p.goto(origin);
    await ready(p);
    const before = await saved(p);
    const send = (key) => p.keyboard.press(key);
    const hit = (cmd) => act(p, cmd);
    await send("Escape");
    await hit("controls");
    await hit("rebind:0");
    await send("6");
    await hit("rebind:4");
    await send("7");
    await hit("adjust:right,0");
    await send("Escape");
    await send("Escape");
    await send("k");
    await hit("yard");
    await hit("practiceStart");
    await ready(p);
    await p.waitForSelector("#drillScore");
    for (const [id, key] of [
      [0, "6"],
      [4, "7"],
    ]) {
      assert.equal(await p.locator("#skill" + id + " kbd").innerText(), key);
    }
    const beat = () =>
      p.evaluate(() => {
        const b = document.getElementById("strokes");
        return b.hidden ? "" : b.dataset.stroke + (b.classList.contains("held") ? "+" : "");
      });
    // Animate one displayed frame at a time and give the real input handler
    // the usual gap between keydown and release. Hit stop still runs normally.
    await clock.pauseAt(new Date(await p.evaluate(() => Date.now() + 3200)));
    const advance = async (ms) => {
      await clock.fastForward(ms);
      return beat();
    };
    const bar = await p.locator("#skill0").boundingBox();
    assert(bar);
    for (const method of ["remap", "right", "bar"]) {
      assert.equal(await beat(), "");
      await send("7");
      assert.equal(await advance(96), "");
      if (method === "remap") await send("6");
      if (method === "right") await p.mouse.click(420, 264, { button: "right" });
      if (method === "bar") await p.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
      const held = await advance(32);
      console.log("Queued", method, held);
      assert.equal(held, "0+");
      if (method === "remap") await shot(p, "queued");
      assert.equal(await advance(112), "1");
      // The first contact may spend an entire frame in hit stop. Read
      // the actual dodge cooldown before trying the next input path.
      for (let i = 0; i < 26; i++) {
        const step = await advance(156);
        assert(["", "1"].includes(step), "one stroke only, found " + step);
        if (!step && !(await p.locator("#skill4 span").textContent())) break;
      }
      assert.equal(await beat(), "");
      assert.equal(await p.locator("#skill4 span").textContent(), "");
      console.log("One attack after landing", method);
    }
    await clock.resume();
    await send("t");
    await hit("home");
    await ready(p);
    const after = await saved(p);
    assert.deepEqual(after.equip, before.equip);
    assert.deepEqual(after.wins, before.wins);
  },
  { width: 960, height: 600, timeout: 210000 }
).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
