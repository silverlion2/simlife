"use strict";
const desktop = require("./pc-fixture");
async function inspect() {
  const $ = (s) => document.querySelector(s),
    r = (s) => $(s).getBoundingClientRect();
  const scale = FrostViewport.apply().scale;
  for (const i of [
    "#loading",
    "#transition",
    "#veil",
    "#objective",
    "#ribbon",
    "#chartLinks",
    "#enter",
    "#sailing",
    "#hail",
    "#smith",
    "#postSign",
  ])
    if ($(i)) $(i).hidden = true;
  $("#hud").hidden = $("#hud").inert = false;
  $("#place").className = "encounter duel";
  $("#bossMeter").hidden = false;
  $("#beat").hidden = false;
  $("#notice").textContent = "熔炉合钳　·　从亮侧攻击阀门，或沿钳口脱身";
  $("#lightOrder strong").textContent = "破防引燃追击";
  $("#lightOrder b").textContent = "×2";
  $("#lightOrder span").textContent = "击败首领取回船灯";
  $("#soulTrack").innerHTML = '<div><i class="soul-icon"></i>防护</div>';
  await document.fonts.ready;
  const states = [];
  for (const armed of [false, true])
    for (const soul of [false, true]) {
      $("#lightOrder").hidden = !armed;
      $("#soulTrack").hidden = !soul;
      const a = r("#notice"),
        b = r("#lightOrder");
      const label = armed ? r("#lightOrder") : soul ? r("#soulTrack") : r("#vitals");
      const gap = (a.top - label.bottom) / scale;
      if (
        !(
          a.width > 0 &&
          a.height > 0 &&
          a.bottom < innerHeight * 0.61 &&
          a.left >= 0 &&
          a.right < innerWidth &&
          gap >= 3
        )
      )
        throw Error(
          JSON.stringify({ armed, soul, a, b, label, gap, width: innerWidth, height: innerHeight, scale }),
        );
      if (armed) {
        const middle = document.elementFromPoint(b.left + b.width * 0.5, b.top + b.height * 0.5);
        if (!$("#lightOrder").contains(middle))
          throw Error("click blocked " + middle?.outerHTML.slice(0, 207));
      }
      states.push({ armed, soul, gap: Math.round(gap) });
    }
  return states;
}
desktop(
  "order-spacing",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    const cases = [];
    for (const [width, height] of [
      [960, 600],
      [1024, 640],
      [1114, 680],
      [1280, 720],
      [1280, 800],
      [1366, 768],
      [1440, 900],
      [1600, 900],
      [1920, 1080],
      [2160, 1080],
      [2560, 1440],
      [3440, 1440],
      [3840, 2160],
      [960, 600],
    ]) {
      await p.setViewportSize({ width, height });
      cases.push(...(await p.evaluate(inspect)));
    }
    check();
    const values = cases.filter((c) => c.armed).map((c) => c.gap);
    console.log(
      "Checked lamp, soul tracker and press warning",
      cases.length,
      "states. Lamp separation",
      Math.min(...values),
      Math.max(...values),
    );
  },
  { rig: true, width: 960, height: 600, timeout: 135000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
