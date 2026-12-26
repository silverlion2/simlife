"use strict";
// Real meshes, chart, dialog and orthographic portrait. Only the final
// GPU draw is omitted so each vertex can be tested at several headings.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fast";
  const T = THREE,
    G = FrostTactics,
    C = FrostCodex;
  const s = C.state(),
    g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.5,
    );
  const archive = JSON.stringify(g.s);
  const $ = (q) => document.querySelector(q),
    all = (q) => [...document.querySelectorAll(q)];
  const view = Object.create(FrostView.prototype);
  const result = {
    subjects: 0,
    moves: 0,
    frames: 0,
    vertices: 0,
    peak: 0,
    rim: 0,
    whale: 0,
    released: 0,
    attacks: 0,
  };
  const check = (ok, why) => {
    if (!ok) throw Error("Guide " + (s.page || s.zone) + " / " + s.slot + " / " + why);
  };
  const renderer = {
    domElement: document.createElement("canvas"),
    setSize(w, h) {
      this.domElement.width = w;
      this.domElement.height = h;
    },
    render(scene, cam) {
      this.scene = scene;
      this.cam = cam;
      cam.updateMatrixWorld();
      scene.updateMatrixWorld(true);
    },
  };
  Object.assign(view, { game: g, studio: renderer, motion: renderer, quality: "fine", software: true });
  $("#loading").hidden = true;
  $("#veil").hidden = false;
  $("#window").classList.add("wide");
  $("#window").dataset.page = "codex";
  const deps = {
    title(text, html) {
      view.clearStudio();
      $("#title").textContent = text;
      $("#content").innerHTML = html;
    },
    btn(a, t, k = "", d = false) {
      return (
        '<button data-act="' + a + '" class="' + k + '" ' + (d ? "disabled" : "") + ">" + t + "</button>"
      );
    },
    detailTools:
      '<button class="expand loupe" data-act="examine">放大</button><div class="studio-tools"><button data-act="detail:-1">−</button><button data-act="detail:0"><output>100%</output></button><button data-act="detail:1">＋</button></div>',
  };
  function fit() {
    const c = $("#content");
    check(
      c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1,
      "portrait dialog overflows",
    );
    check(all(".codex-zones button").length === Frost.zones.length + 2, "route buttons");
    check(
      !all(".codex-zones button,.entry button").some((b) => b.scrollWidth > b.clientWidth + 1),
      "clipped text",
    );
  }
  const mvp = new T.Matrix4(),
    local = new T.Matrix4(),
    instance = new T.Matrix4();
  function vertices(whale = false) {
    const cam = renderer.cam,
      subject = renderer.scene.children[0];
    const eye = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    let peak = 0,
      seen = 0;
    subject.traverseVisible((o) => {
      if (!o.isMesh || !(o.castShadow || o.isInstancedMesh) || o.isSprite) return;
      const v = o.geometry.attributes.position;
      if (!v || v.itemSize !== 3) return;
      for (let j = 0; j < (o.isInstancedMesh ? o.count : 1); j++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(j, instance);
          local.multiplyMatrices(o.matrixWorld, instance);
        } else local.copy(o.matrixWorld);
        const a = mvp.multiplyMatrices(eye, local).elements,
          p = v.array;
        for (let k = 0; k < p.length; k += 3) {
          const x = p[k],
            y = p[k + 1],
            z = p[k + 2];
          peak = Math.max(
            peak,
            Math.abs(x * a[0] + y * a[4] + z * a[8] + a[12]),
            Math.abs(x * a[1] + y * a[5] + z * a[9] + a[13]),
          );
        }
        seen += v.count;
      }
    });
    if (whale) result.whale = Math.max(result.whale, peak);
    else result.peak = Math.max(result.peak, peak);
    check(Number.isFinite(peak) && seen > 4000, "empty or nonfinite geometry");
    check(peak < 0.985, "weapon outside frame at " + peak);
    if (!whale) {
      let points = 0;
      const stand = renderer.scene.children.find((node) => node !== subject && !node.isLight);
      stand.traverseVisible((o) => {
        if (!o.isMesh) return;
        const a = mvp.multiplyMatrices(eye, o.matrixWorld).elements,
          p = o.geometry.attributes.position.array;
        for (let k = 0; k < p.length; k += 3) {
          const x = p[k],
            y = p[k + 1],
            z = p[k + 2];
          result.rim = Math.max(
            result.rim,
            Math.abs(x * a[0] + y * a[4] + z * a[8] + a[12]),
            Math.abs(x * a[1] + y * a[5] + z * a[9] + a[13]),
          );
          points++;
        }
      });
      check(points && result.rim < 0.961, "clipped pedestal " + result.rim);
    }
    result.frames++;
    result.vertices += seen;
  }
  function release() {
    const scene = renderer.scene;
    const parts = new Set();
    scene.traverse((o) => {
      if (o.isMesh && o.geometry && !o.userData.surfaceCopy) parts.add(o.geometry);
    });
    for (const p of parts)
      p.addEventListener("dispose", () => {
        if (parts.delete(p)) result.released++;
      });
    view.clearStudio();
    check(
      !view.inspection && !renderer.domElement.isConnected && parts.size === 0,
      "preview references after exit",
    );
  }
  // The whale has an older non-humanoid turntable and its own release.
  G.open(s, "road", 2);
  C.region(s, FrostCanto.zone);
  C.panel(g, view, s, deps);
  fit();
  check(!view.inspection.lesson && $(".entry h2").textContent.includes("负灯巨鲸"), "whale hidden");
  const seek = view.inspection.study;
  view.inspection.replay = (sample) => {
    for (const n of [0, 0.18, 0.37, 0.59, 0.82, 1]) {
      seek(sample(n));
      view.inspection.turn(0.821);
      vertices(true);
    }
  };
  C.replay(view, s, 0);
  C.replay(view, s, 1);
  release();
  for (const page of G.branches)
    for (let i in G.pages[page]) {
      G.open(s, page, +i);
      C.panel(g, view, s, deps);
      const studio = view.inspection,
        subject = renderer.scene.children[0];
      const f = subject.userData.lesson,
        unit = subject.userData.actor;
      check(!!f && f.name === $(".entry h2").textContent, "wrong opponent");
      check(!!unit.userData.hitSurface && unit.userData.plates.size === 3, "armour absent");
      result.subjects++;
      for (let k = 0; k < f.moves.length; k++) {
        C.command(view, s, "move," + k);
        const move = f.moves[k];
        result.moves++;
        for (let n = 0; n < 3; n++) {
          C.command(view, s, "step," + n);
          fit();
          const chart = $("#lessonTrack");
          const pixels = chart.getContext("2d").getImageData(0, 0, chart.width, chart.height).data;
          check(
            pixels.some((v) => v > 128),
            "blank chart",
          );
          for (const angle of [0, 0.413, Math.PI / 2, 2.749, 4.728]) {
            studio.turn(angle - studio.angle());
            vertices();
          }
          if (move.id === "regalia" && +i === 0)
            check(!!subject.getObjectByName("Free wheel").visible === (n === 1), "wheel release");
          if (move.id === "echo") check(!!move.other.veiled, "mirror missing");
          if (move.id === "load") check(!!subject.getObjectByName("霜膛炮"), "empty fire stand");
        }
        for (const n of [0, 0.212, 0.459, 0.742, 0.965, 1]) {
          studio.study({ moment: n * move.duration });
          vertices();
        }
        studio.replay = (sample) => {
          const playing = $('[data-act="replay:0"]').getAttribute("aria-pressed") === "true";
          for (const t of [0, 0.165, 0.548, 0.84, 0.9999, 1]) {
            studio.study(sample(t));
            if (playing && t === 0.9999) check($("#lessonSeek").value === "999", "premature end");
            if (playing && t === 1) {
              check($("#lessonSeek").value === "1000", "incomplete replay");
              check($('[data-act="replay:0"]').textContent === "重播招式", "missing replay state");
            }
            vertices();
          }
          result.attacks++;
        };
        C.replay(view, s, 1);
        C.replay(view, s, 0);
      }
      const old = $(".resist-strip").textContent;
      for (let n = 1; n <= 4; n++) {
        C.replay(view, s, 2);
        check(f.dents === n % 4, "missing plate");
        check(
          [...unit.userData.plates.values()].filter((p) => !p.node.visible).length === n % 4,
          "clasp still drawn",
        );
        check(($(".resist-strip").textContent === old) === (n === 4), "unchanged resistance");
      }
      $("#window").classList.add("inspecting");
      studio.enlarge(true);
      studio.turn(0.718);
      vertices();
      studio.magnify(1);
      check(studio.crop().zoom > 1, "zoom disabled");
      $("#window").classList.remove("inspecting");
      studio.enlarge(false);
      check(studio.crop().zoom === 1, "lost camera on return");
      release();
    }
  check(JSON.stringify(g.s) === archive, "field guide mutated the player");
  return result;
}
if (require.main === module)
  desktop(
    "tactics-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const p = await open();
      console.log("Turntables and reversible attacks", await p.evaluate(inspect));
      check();
    },
    { width: 960, height: 600, rig: true },
  ).catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
  });
module.exports = inspect;
