"use strict";
// Local panels with real equipment data. This test only probes DOM layout;
// glean-browser.js handles the rotating studio and combat input.
const desktop = require("./pc-fixture");
async function fields() {
  const $ = (s) => document.querySelector(s),
    G = FrostGlean;
  await document.fonts.ready;
  $("#loading").hidden = true;
  $("#hud").hidden = true;
  $("#veil").hidden = false;
  const w = $("#window"),
    content = $("#content");
  w.dataset.page = "glean";
  const btn = (cmd, label, cls = "", off = false) =>
    `<button data-act="${cmd}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
  const svc = {
    btn,
    detailTools:
      btn("examine", "↗", "expand loupe") +
      btn("caseLight", "原光 L", "case-light") +
      btn("casePhoto", "留影 F", "case-photo") +
      '<div class="studio-tools">' +
      btn("detail:-1", "−") +
      btn("detail:0", "100%") +
      btn("detail:1", "＋") +
      "</div>",
    armory: FrostArmory,
    title(title, html, wide = true) {
      w.classList.toggle("wide", wide);
      $("#title").textContent = title;
      content.innerHTML = html;
    },
  };
  const s = Frost.initial(1),
    g = new Frost.World(
      s,
      () => {},
      () => 0.3074,
    );
  g.enter(0, 1, -1, true);
  const u = G.state();
  const view = {
    gleanMode: 1,
    preview(canvas, mode, gear, tide, angle, crop) {
      const frame = crop || { angle: -2.41, zoom: 1.75, offset: 0.33 };
      this.inspection = { crop: () => frame };
      if (crop && (angle !== crop.angle || crop.zoom !== 1.75 || crop.offset !== 0.33))
        throw Error("crop reset");
      if (gear === g.s.equip || !gear.includes(u.before ? g.s.equip[u.pick.slot] : u.pick))
        throw Error("wrong equipment");
      if (!canvas || u.body === !!mode) throw Error("wrong framing");
    },
  };
  const pieces = [];
  for (let i = 0; i < 22; i++) {
    const slot = i % g.s.equip.length;
    const piece = {
      name: "守誓·神谕" + Frost.slots[slot],
      slot,
      base: 23 + i,
      tier: i % 4,
      plus: 0,
      attr: 1,
      bonus: 3,
    };
    g.roll(piece, true, 441 + i);
    pieces.push({ x: i * 0.3, z: i * 0.2, gear: piece });
  }
  const original = JSON.stringify(g.s);
  window.showGlean = (mode) => {
    g.drops = mode === 0 ? [] : pieces;
    u.pick =
      mode === 2
        ? pieces[0].gear
        : mode === 3
          ? pieces[6].gear
          : mode === 4
            ? pieces[3].gear
            : pieces[21].gear;
    u.source = mode === 4 ? 2 : 0;
    u.before = mode === 3;
    u.body = mode === 2;
    if (mode === 1) G.mark(g, u.pick);
    FrostGleanUI.page(g, view, u, svc);
    if (JSON.stringify(g.s) !== original) throw Error("preview wrote to save");
    const o = w.getBoundingClientRect();
    if (o.bottom > innerHeight + 1 || o.top < 0 || o.left < 0 || o.right > innerWidth + 1)
      throw Error("panel off screen");
    const issues = [];
    for (const el of w.querySelectorAll(
      "#content,.gl-book,.gl-foot,.gl-options,.gl-options button,.gl-stage,.gl-preview,.gl-sheet,.gl-list,.gl-data,.gl-modes,.gl-turn,.gl-foot button,.gl-empty,.gl-pick[aria-pressed=true]",
    )) {
      const b = el.getBoundingClientRect();
      const vertical = el.matches(".gl-list,.gl-sheet");
      const selected = el.matches(".gl-pick");
      const outer = selected ? $(".gl-list").getBoundingClientRect() : o;
      if (
        b.top < outer.top - 1 ||
        b.bottom > outer.bottom + 1 ||
        b.left < outer.left - 1 ||
        b.right > outer.right + 1 ||
        (!vertical && el.scrollHeight - el.clientHeight > 1 && !el.matches(".gl-preview")) ||
        (el.scrollWidth - el.clientWidth > 1 && !el.matches(".gl-preview"))
      ) {
        issues.push([
          mode,
          innerWidth,
          innerHeight,
          el.id || el.className,
          Math.floor(b.bottom - outer.bottom),
          el.scrollHeight - el.clientHeight,
          el.scrollWidth - el.clientWidth,
        ]);
      }
    }
    if (mode === 2) {
      w.classList.add("inspecting");
      const anchor = $(".gl-compare"),
        sheet = $(".gl-sheet"),
        entries = $(".gl-list");
      const savedPose = view.inspection.crop();
      const trial = sheet.innerHTML;
      if (!anchor || !view.inspection.gleanPiece) throw Error("missing comparison target");
      anchor.focus();
      for (let i = 1; i >= 0; i--) {
        FrostGleanUI.compare(g, view, u, svc.armory, i);
        if (
          view.inspection.crop() !== savedPose ||
          document.activeElement !== anchor ||
          $(".gl-list") !== entries
        )
          throw Error("comparison moved the camera, keyboard focus or ledger");
        if (Number(u.before) !== i || !$(".gl-part").textContent.startsWith(i ? "身上" : "试穿"))
          throw Error("stale item label");
        if ((sheet.innerHTML === trial) !== !i) throw Error("incorrect comparison details");
      }
      if (JSON.stringify(g.s) !== original) throw Error("comparison modified save");
      for (const el of w.querySelectorAll("#mannequin, .gl-preview button")) {
        const b = el.getBoundingClientRect();
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        if (!el.contains(hit) || b.bottom > innerHeight || b.top < 0 || b.width < 20 || b.height < 20)
          issues.push([
            mode,
            innerWidth,
            innerHeight,
            el.dataset.act || el.id,
            "clipped inspection",
            b.toJSON(),
            hit?.outerHTML.slice(0, 79),
          ]);
      }
      w.classList.remove("inspecting");
    }
    return issues;
  };
}
desktop(
  "glean-layout",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    await p.evaluate(fields);
    let count = 0;
    const errors = [];
    for (const [width, height] of [
      [920, 600],
      [960, 600],
      [1024, 768],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1680, 1050],
      [1920, 1080],
      [2560, 1440],
      [2560, 1080],
      [3440, 1440],
    ]) {
      await p.setViewportSize({ width, height });
      for (const mode of [0, 1, 2, 3, 4]) {
        const issues = await p.evaluate((i) => window.showGlean(i), mode);
        errors.push(...issues);
        if ((width === 960 && mode <= 1) || (width === 1440 && mode === 2)) await shot(p, width + "-" + mode);
        count++;
      }
    }
    console.log("cases", count, "issues", errors.length, JSON.stringify(errors.slice(0, 14)));
    if (errors.length) throw Error("misplaced receipt");
    check();
  },
  { rig: true },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
