"use strict";
// Desktop CSS stress: the busiest valid combination is a knight carrying a
// mechanism with a full rack and three ground controls. Test without WebGL
// so that a device can exercise every breakpoint on the same document.
const desktop = require("./pc-fixture");
const earned = require("./gadgets-browser");
const assert = require("node:assert/strict");
async function trial(save) {
  const $ = (q) => document.querySelector(q);
  $("#loading").hidden = true;
  $("#game").hidden = false;
  const s = Frost.load(JSON.stringify(save), save.time);
  const g = new Frost.World(
    s,
    () => {},
    () => 0.137,
  );
  if (!FrostGadgets.carry(g, 0) || !g.enter(0, 1, -1, true)) throw Error("missing workshop");
  const hot = (n) => ["J", "Q", "E", "R", "空格", "F"][n] || (n === 18 ? "鼠标右键" : n - 14);
  const icon = (i) =>
    `<i class="art" style="--x:${((i % 4) * 100) / 3}%;--y:${(Math.floor(i / 4) * 100) / 3}%"></i>`;
  const skills = $("#skills");
  skills.innerHTML = Array.from(
    { length: 6 },
    (_, i) =>
      `<button class="skill" id="skill${i}">${icon(i + 1)}<kbd>${hot(i)}</kbd><b></b><span></span></button>`,
  ).join("");
  $("#nav").innerHTML = ["背包", "技能", "拾遗"]
    .map((n, i) => `<button class="orb">${icon([14, 15, 13][i])}<span>${n}</span></button>`)
    .join("");
  $("#martial").hidden = false;
  $("#wind b").textContent = "贯日";
  $("#lv").textContent = s.level;
  $("#xp i").style.width = "79%";
  $("#fervor i").style.width = "48%";
  $("#fervor b").textContent = "战意 49";
  $("#lifeGlass").style.setProperty("--depth", "43%");
  $("#lifeGlass b").textContent = "1783";
  $("#spiritGlass").style.setProperty("--depth", "23%");
  $("#spiritGlass b").textContent = "77";
  $("#health span").textContent = "1783 / 3158";
  $("#health i").style.width = "56.5%";
  $("#mana span").textContent = "77 / 100";
  $("#mana i").style.width = "77%";
  $("#expedition small").textContent = "暮林遗迹 · 第 12 战";
  FrostLocker.rack(g, $("#fieldArms"), hot);
  FrostGadgetsUI.hud(g, $("#gearDevice"), hot);
  if ($("#gearDevice").hidden || $("#fieldArms").children.length !== 3)
    throw Error("insufficient equipment coverage");
  for (const el of $("#hud").children)
    if (!["actions", "nav", "expedition", "status"].includes(el.id)) el.hidden = true;
  await document.fonts.ready;
  await Promise.all(
    ["palladium", "charhide"].map((n) => {
      const im = new Image();
      im.src = "assets/frost/" + n + ".webp";
      return im.decode();
    }),
  );
  window.glassBox = ([full, watch]) => {
    $("#expedition").classList.toggle("preview", watch);
    $("#mini").hidden = !watch;
    $("#expedition strong").textContent = watch ? "月沉海峡" : "横版远征";
    $("#expedition span").textContent = watch ? "潮珠已满" : "进行中";
    for (const id of ["gearDevice", "fieldArms"]) $("#" + id).hidden = !full;
    const pairs = [
      "gearDevice",
      "fieldArms",
      "skills",
      "martial",
      "lifeGlass",
      "spiritGlass",
      "expedition",
      "nav",
    ];
    const result = [];
    const rect = (n) => $("#" + n).getBoundingClientRect();
    const trail = $("#expedition > div");
    if (trail.scrollWidth > trail.clientWidth + 1)
      result.push(["expedition overflow", trail.scrollWidth, trail.clientWidth]);
    for (const [i, name] of pairs.entries()) {
      const a = rect(name);
      if (a.width < 1) continue;
      if (a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight)
        result.push([name, "bounds", a.toJSON()]);
      for (const item of pairs.slice(i + 1)) {
        const b = rect(item);
        if (b.width < 1) continue;
        // The very edge of the relief can sit on the steel frame.
        const edge = item.includes("Glass") && ["skills", "martial"].includes(name) ? 5 : 0;
        const ww = Math.min(a.right, b.right) - Math.max(a.left, b.left),
          hh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ww > edge + 0.01 && hh > 0.01) result.push([name, item, Math.round(ww), Math.round(hh)]);
      }
    }
    return { error: result, visible: rect("lifeGlass").width > 0 };
  };
}
desktop(
  "wrought",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    await p.evaluate(trial, earned());
    const issues = [];
    let count = 0;
    const widths = [
      920, 960, 1024, 1070, 1071, 1080, 1152, 1200, 1250, 1251, 1260, 1280, 1336, 1366, 1440, 1519, 1520,
      1521, 1536, 1600, 1920, 2560, 3440,
    ];
    for (const width of widths) {
      const height = width <= 1024 ? 600 : Math.round(width * 0.5625);
      await p.setViewportSize({ width, height });
      for (const full of [false, true]) {
        for (const watch of [false, true]) {
          const { error, visible } = await p.evaluate((x) => window.glassBox(x), [full, watch]);
          if (error.length) issues.push({ width, full, watch, error });
          if (width >= 1251) assert(visible);
          if ([960, 1251, 1440, 1920].includes(width) && full)
            await shot(p, (watch ? "watch-" : "rack-") + width);
          count++;
        }
      }
    }
    check();
    console.log(JSON.stringify(issues));
    assert.equal(issues.length, 0);
    console.log("PASS desktop fittings", count);
  },
  { rig: true },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
