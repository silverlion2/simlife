"use strict";
// Inspect live vertex positions after seeking three actual attacks. The
// host is a renderer stub, not a substitute for the game rig or camera.
const desktop = require("./pc-fixture");
async function inspect(save) {
  await Art.ready();
  const T = THREE,
    point = new T.Vector3();
  const g = new Frost.World(
    save || Frost.initial(0),
    () => {},
    () => 0.513,
  );
  const archived = JSON.stringify(g.s);
  const d = FrostWrit.open(g);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0";
  document.body.append(host);
  let blade = 0,
    params = null;
  const ensure = (ok, reason) => {
    if (!ok) throw Error([blade, JSON.stringify(params), reason].join(" / "));
  };
  const stats = { shots: 0, points: 0, left: 1, right: 0, top: 1, bottom: 0, shortest: 1, minFoot: 9 };
  let last = null;
  const gl = {
    shadowMap: {},
    setClearColor() {},
    setSize() {},
    renderLists: { dispose() {} },
    getClearColor() {
      return new T.Color();
    },
    getClearAlpha() {
      return 0.21;
    },
    getSize() {
      return { x: 211, y: 54 };
    },
    domElement: document.createElement("canvas"),
    render(scene, camera) {
      if (!params) return;
      stats.shots++;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      let left = 1,
        right = 0,
        top = 1,
        bottom = 0,
        foot = 9;
      const actor = stage.actor();
      actor.traverseVisible((o) => {
        if (!o.isMesh || o.material?.visible === false) return;
        const attr = o.geometry.attributes.position;
        if (!attr) return;
        const n = Math.min(attr.count, o.geometry.drawRange.count);
        const step = n > 80000 ? 7 : 1;
        for (let j = 0; j < n; j += step) {
          point.fromBufferAttribute(attr, j).applyMatrix4(o.matrixWorld);
          foot = Math.min(foot, point.y);
          point.project(camera);
          const x = (1 + point.x) / 2,
            y = (1 - point.y) / 2;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
          stats.points++;
        }
      });
      const edges = { left, right, top, bottom, foot };
      ensure(
        left > 0.039 && right < 0.961 && top > 0.1 && bottom < 0.888,
        "clipped " + JSON.stringify(edges),
      );
      ensure(bottom - top > 0.22, "subject too small " + JSON.stringify(edges));
      ensure(foot > -0.025, "through deck " + JSON.stringify(edges));
      stats.left = Math.min(stats.left, left);
      stats.right = Math.max(stats.right, right);
      stats.top = Math.min(stats.top, top);
      stats.bottom = Math.max(stats.bottom, bottom);
      stats.minFoot = Math.min(stats.minFoot, foot);
      stats.shortest = Math.min(stats.shortest, bottom - top);
      ensure(!host.dataset.phase && !stage.traces.children.length, "free-standing arrow or attack appeared");
      last = edges;
    },
  };
  const view = { game: g, software: false, quality: "auto", studio: gl, feedback: 1 };
  const stage = Art.muster.create(view, host, () => {
    throw Error("a still should be silent");
  });
  for (; blade < 7; blade++) {
    d.blade = blade;
    FrostWrit.select(d, blade % 6);
    d.look.helm = blade % 3;
    const proposal = FrostWrit.preview(g, d);
    view.software = blade % 2 === 0;
    view.feedback = blade % 3 === 0 ? 0 : 1;
    stage.set(proposal, blade % 2 === 0);
    if (save) ensure(stage.actor().userData.ornament?.id === 4, "crown not attached");
    stage.draw(0.55, true);
    stage.pose(true);
    for (let pose = 0; pose < 4; pose++) {
      let first;
      for (let i = 0; i <= 12; i++) {
        params = {
          pose,
          phase: pose === 3 ? i * 15 : 13,
          side: i % 3,
          lens: (i + 1) % 3,
          yaw: (i * 30) % 360,
        };
        stage.frame(params);
        if (!i) first = last;
        const count = stats.shots;
        stage.draw(0.845);
        ensure(stats.shots === count, "advancing a frozen pose");
        if (i === 12 && pose !== 3)
          for (const key of Object.keys(first))
            ensure(Math.abs(first[key] - last[key]) < 0.0001, "drag moved " + key);
      }
      params = { pose, phase: pose === 3 ? 0 : 13, side: 0, lens: 1, yaw: 0 };
      stage.frame(params);
      for (const key of Object.keys(first))
        ensure(
          Math.abs(first[key] - last[key]) < 0.006,
          "reverse seek changed " + key + " " + first[key] + " to " + last[key],
        );
    }
    params = null;
    stage.frame(null);
    stage.draw(0.16, true);
    ensure(JSON.stringify(g.s) === archived, "postcard changed the character");
  }
  FrostWrit.cancel(d);
  stage.close();
  ensure(!gl.domElement.isConnected, "studio still attached");
  return stats;
}
function campaign() {
  const P = require("./looking-glass"),
    R = require("../../js/frost/prism");
  const L = require("../../js/frost/livery");
  const g = P.run(P.stage(3, 3, 0));
  if (!g.enterPrism(3) || P.duel(g, "master").lit !== 3) throw Error("unearned crown");
  g.home();
  if (!R.wear(g, 4) || !L.save(g, 0, L.sample(4))) throw Error("unavailable attire");
  return g.s;
}
if (require.main === module)
  desktop(
    "composition-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const p = await open();
      const profile = process.argv.includes("--earned") ? campaign() : null;
      console.log("East pier stills", await p.evaluate(inspect, profile));
      check();
    },
    { width: 960, height: 600, rig: true },
  ).catch((error) => {
    console.error(error.stack);
    process.exitCode = 1;
  });
module.exports = inspect;
