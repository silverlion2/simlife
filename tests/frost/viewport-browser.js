"use strict";
// Exercise the shipping desktop layout, projection and pointer adapter at
// virtual monitor sizes. No WebGL context or edited game save is needed.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
function resize() {
  const $ = (q) => document.querySelector(q);
  for (const e of document.querySelectorAll(
    "#loading,#entryHaven,#transition,#veil,#hud,#buildHud,#strollHud",
  ))
    e.hidden = true;
  const el = $("#world"),
    overlay = $("#effects");
  const v = Object.assign(Object.create(FrostView.prototype), {
    gl: {
      setPixelRatio(k) {
        this.ratio = k;
      },
      setSize(w, h) {
        this.area = Math.round(w * h * this.ratio * this.ratio);
      },
    },
    overlay,
    ctx: overlay.getContext("2d"),
    surfaces: new Map(),
    quality: "fine",
    software: false,
    camera: new THREE.OrthographicCamera(-14, 14, 7.875, -7.875, 0.1, 100),
    cast: new THREE.Raycaster(),
    floor: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    game: new Frost.World(Frost.initial(0)),
    preview() {},
  });
  v.camera.position.set(0, 20, 14);
  v.camera.lookAt(0, 0, 0);
  v.camera.updateMatrixWorld();
  v.resize();
  const screen = el.getBoundingClientRect();
  if (Math.abs(screen.width - innerWidth) > 1 || Math.abs(screen.height - innerHeight) > 1)
    throw Error("cropped canvas");
  const k = v.uiScale,
    stats = { k, area: v.gl.area, overlay: overlay.width * overlay.height };
  if (stats.area > 8294401 || stats.overlay > 8294401) throw Error("display budget");
  if (Math.abs(v.w / v.h - innerWidth / innerHeight) > 1e-8) throw Error("camera aspect");
  const plot = Frost.plots.find((p) => Math.abs(p.x) < 10 && Math.abs(p.z) < 7);
  const pos = v.project(plot);
  el.onpointerdown = (e) => {
    const p = FrostViewport.pointer(v, e);
    const at = v.point(p.clientX, p.clientY);
    v.build = true;
    el.dataset.sample = JSON.stringify({
      distance: Math.hypot(at.x - plot.x, at.z - plot.z),
      site: v.siteAt(p.clientX, p.clientY),
      button: p.button,
    });
    v.build = false;
    p.preventDefault();
  };
  el.oncontextmenu = (e) => e.preventDefault();
  delete el.dataset.sample;
  return { ...stats, x: k * pos[0], y: k * pos[1], site: Frost.plots.indexOf(plot) };
}
function panels() {
  const $ = (q) => document.querySelector(q);
  const g = new Frost.World(Frost.initial(0));
  const measure = (selector) => {
    const e = $(selector);
    if (!e) throw Error("missing " + selector);
    const r = FrostViewport.box(e);
    const { w, h } = FrostViewport.fit(innerWidth, innerHeight);
    if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1)
      throw Error("desktop bounds " + selector + " " + JSON.stringify([r, w, h]));
    return [r.width, r.height];
  };
  const output = {};
  const pier = $("#entryHaven");
  pier.hidden = false;
  pier.innerHTML = FrostArrival.template(g, true, FrostWrit.open(g));
  output.pier = measure(".entry-desk");
  output.name = measure("#entryName");
  pier.hidden = true;
  pier.replaceChildren();
  $("#hud").hidden = false;
  output.status = measure("#status");
  output.map = measure("#map");
  $("#hud").hidden = true;
  $("#veil").hidden = false;
  const host = $("#window");
  const kit = {
    btn: (act, label, cls = "", disabled = false) =>
      '<button data-act="' +
      act +
      '" class="' +
      cls +
      '" ' +
      (disabled ? "disabled" : "") +
      ">" +
      label +
      "</button>",
    title: (text, html, wide) => {
      $("#title").textContent = text;
      $("#content").innerHTML = html;
      host.classList.toggle("wide", wide);
    },
    hot: (n) => FrostPC.hot(FrostPC.fresh(), n),
    portrait: (i) =>
      '<canvas data-portrait="' + i + '" width="600" height="544" aria-hidden="true"></canvas>',
    resource: (i) =>
      '<svg class="resource" aria-hidden="true" viewBox="0 0 32 32"><use href="#stock' + i + '"></use></svg>',
    pay: () => "",
    detailTools: () => "",
    dispatch: () => {},
  };
  host.dataset.page = "controls";
  const bindings = FrostPC.fresh();
  const content = $("#content");
  for (const request of [9, 17, -1]) {
    FrostPC.panel(bindings, request, kit);
    const box = content.getBoundingClientRect();
    const actions = $(".pc-actions").getBoundingClientRect();
    if (content.scrollHeight > content.clientHeight + 1 || actions.bottom > box.bottom + 1)
      throw Error("cropped controls " + [innerWidth, innerHeight, request, actions.bottom, box.bottom]);
    if (request === 17) FrostPC.assign(bindings, request, "Digit7");
  }
  output.controls = measure("#window");
  output.actions = measure(".pc-actions");
  for (const button of host.querySelectorAll(".pc-keys button, .pc-options button, .pc-actions button")) {
    const r = button.getBoundingClientRect();
    if (
      !(r.width > 1 && r.height > 1) ||
      button.scrollWidth > button.clientWidth + 2 ||
      !button.contains(document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5))
    )
      throw Error("unreachable control " + button.textContent);
  }
  if (innerWidth < 1920) return output;
  host.dataset.page = "gates";
  kit.title("秘境之门", FrostCrossroads.page(g, 1, kit), true);
  output.route = measure("#window");
  output.heading = measure(".cross-head");
  host.dataset.page = "bag";
  FrostArmory.panel(g, { preview() {} }, FrostArmory.state(), 0, 0, 0, 0, kit);
  output.bag = measure("#window");
  output.mannequin = measure("#mannequin");
  $("#veil").hidden = true;
  return output;
}
async function townOverlaps() {
  const by = (s) => document.querySelector(s);
  const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const { w, h } = FrostViewport.apply();
  const fixed = [
    "status",
    "objective",
    "ribbon",
    "place",
    "chartLinks",
    "navigation",
    "expedition",
    "actions",
    "nav",
  ];
  const names = ["enter", "smith", "postSign", "hail"];
  by("#veil").hidden = true;
  by("#game").inert = by("#hud").hidden = by("#hud").inert = false;
  for (const id of [...fixed, ...names]) by("#" + id).hidden = false;
  for (const id of ["bossMeter", "beat", "combatCameras", "sailing"]) by("#" + id).hidden = true;
  by("#objective strong").textContent = "点燃炉火";
  by("#objective span").textContent = "在铁匠铺强化一件装备";
  by("#ribbon span").textContent = "守灯人手记";
  by("#postSign").textContent = "北境驿亭　Z";
  by("#hail").innerHTML = "<i></i><span>阿芙</span><small>可交付</small><kbd>Z</kbd>";
  by("#expedition").classList.add("preview");
  window.fitHarbor ||= FrostViewport.townSigns(by("#hud"));
  const seen = [];
  const overlaps = (a, b) => a.left < b.right && a.top < b.bottom && a.right > b.left && a.bottom > b.top;
  const stamp = () =>
    [...names.map((id) => by("#" + id))].map((el) => [el.style.marginLeft, el.style.marginTop]);
  for (const [i, coords] of [
    [
      [w * 0.7, 72],
      [198, 211],
      [w * 0.82, 194],
      [w / 2, h * 0.64],
    ],
    [
      [w * 0.5, 78],
      [89, 119],
      [148, 156],
      [171, 198],
    ],
    [
      [w - 81, 96],
      [w * 0.4, h * 0.57],
      [w * 0.4, h * 0.57],
      [w * 0.4, h * 0.57],
    ],
  ].entries()) {
    by("#objective span").textContent = i === 0 ? "在铁匠铺强化一件装备" : "已完成 · 点击领取奖励";
    by("#ribbon span").textContent = i === 1 ? "出海之前的准备 · 守灯人手记" : "守灯人手记";
    by("#expedition").classList.toggle("preview", i !== 1);
    for (const [j, id] of names.entries()) {
      const el = by("#" + id);
      el.style.left = coords[j][0] + "px";
      el.style.top = coords[j][1] + "px";
    }
    window.fitHarbor();
    await wait();
    const positions = stamp();
    window.fitHarbor();
    if (JSON.stringify(stamp()) !== JSON.stringify(positions)) throw Error("town labels drifted");
    const blocks = fixed
      .map((id) => [id, FrostViewport.box(by("#" + id))])
      .filter(([, r]) => r.width && r.height);
    for (const id of names) {
      const el = by("#" + id),
        b = FrostViewport.box(el);
      if (!b.width || !b.height || b.left < 0 || b.top < 0 || b.right > w || b.bottom > h)
        throw Error("outside " + id + " " + JSON.stringify(b));
      const hit = blocks.find(([, p]) => overlaps(p, b));
      if (hit) throw Error("covered " + [i, id, hit[0]] + " " + JSON.stringify([b, hit[1]]));
      const r = el.getBoundingClientRect();
      const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!el.contains(target)) throw Error("unreachable " + id + " " + target?.id);
      blocks.push([id, b]);
      seen.push(id);
    }
  }
  return seen.length;
}

if (require.main === module)
  desktop(
    "desktop-scale",
    async ({ open, context, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const p = await open();
      let reference;
      const samples = [];
      for (const [width, height] of [
        [1920, 1080],
        [2560, 1440],
        [3840, 2160],
        [2411, 1365],
        [3440, 1440],
        [960, 600],
        [960, 540],
        [1280, 720],
        [1366, 768],
        [1920, 1080],
      ]) {
        await p.setViewportSize({ width, height });
        const { x, y, site, k, area, overlay } = await p.evaluate(resize);
        assert(Math.abs(k - Math.max(1, Math.min(width / 1920, height / 1080))) < 1e-6);
        for (const button of ["left", "right"]) {
          await p.mouse.click(x, y, { button });
          const point = await p.evaluate(() => JSON.parse(document.querySelector("#world").dataset.sample));
          assert.equal(point.button, button === "left" ? 0 : 2);
          assert.equal(point.site, site);
          assert(point.distance < 0.04, "ground mismatch " + JSON.stringify(point));
        }
        const sizes = await p.evaluate(panels);
        if (width >= 1920) {
          reference ??= sizes;
          if (width * 9 === height * 16) {
            for (const [key, axes] of Object.entries(sizes))
              for (let i = 0; i < 2; i++) {
                assert(
                  Math.abs(axes[i] - reference[key][i]) < 5,
                  "scale drift " + [width, key, i, axes[i], reference[key][i]],
                );
              }
          }
        }
        check();
        samples.push({ width, height, k, area, overlay });
      }
      for (const sample of samples) {
        await p.setViewportSize({ width: sample.width, height: sample.height });
        assert.equal(await p.evaluate(townOverlaps), 12);
        check();
      }
      console.table(samples);
    },
    { rig: true, timeout: 180000 },
  ).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
