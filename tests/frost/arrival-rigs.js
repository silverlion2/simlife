"use strict";
// Use real characters, geometry, camera and timers. Only the last WebGL
// draw is replaced so we can inspect every sampled vertex in clip space.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    point = new T.Vector3();
  const g = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.513,
  );
  const archived = JSON.stringify(g.s);
  const d = FrostWrit.open(g);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0";
  document.body.append(host);
  let mode = "standing",
    id = -1,
    hz = 0;
  const ensure = (value, why) => {
    if (!value) throw Error([id, hz, mode, why].join(" / "));
  };
  const tally = {
    crown: 1,
    headPoints: 0,
    frames: 0,
    swings: 0,
    projectiles: 0,
    visible: 0,
    poses: 0,
    switches: 0,
    low: 10,
    left: 1,
    top: 1,
    right: 0,
  };
  let cues = [],
    exposures = new Set(),
    highest = 0,
    clock = 0;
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
      tally.frames++;
      camera.updateMatrixWorld();
      scene.updateMatrixWorld(true);
      const actor = stage.actor();
      const rig = actor.userData;
      const surf = rig.hitSurface;
      const mesh = actor.children.find((m) => m.geometry === surf.geom);
      const positions = surf.geom.attributes.position;
      ensure(mesh && positions.count > 20000, "studio mesh missing");
      const portrait = mode === "portrait";
      let low = 9,
        top = 1,
        left = 1,
        right = 0,
        bottom = 0;
      if (portrait) {
        let points = 0;
        for (const part of surf.parts) {
          if (part.joint !== rig.pierHead) continue;
          for (let j = part.offset; j < part.offset + part.p.length; j += 3) {
            point.fromArray(positions.array, j).applyMatrix4(mesh.matrixWorld).project(camera);
            top = Math.min(top, (1 - point.y) / 2);
            left = Math.min(left, (1 + point.x) / 2);
            right = Math.max(right, (1 + point.x) / 2);
            points++;
          }
        }
        ensure(
          points > 500 && top > 0.084 && left > 0.4 && right < 0.982,
          "cropped headdress " + [points, top, left, right],
        );
        tally.crown = Math.min(tally.crown, top);
        tally.headPoints += points;
        for (const part of surf.parts) {
          let hold = false;
          for (let q = part.joint; q; q = q.parent) if (q === rig.hilt || q === rig.secondBlade) hold = true;
          if (!hold) continue;
          for (let i = part.offset; i < part.offset + part.p.length; i += 3) {
            point.fromArray(positions.array, i).applyMatrix4(mesh.matrixWorld);
            point.project(camera);
            const x = (1 + point.x) / 2,
              y = (1 - point.y) / 2;
            if (x > 0.53 && x < 0.88) ensure(y > 0.61, "portrait obstructed by raised grip");
          }
        }
        tally.poses++;
        return;
      }
      const step = mode === "swing" ? 7 : 1;
      for (let j = 0; j < positions.count; j += step) {
        point.fromBufferAttribute(positions, j).applyMatrix4(mesh.matrixWorld);
        low = Math.min(low, point.y);
        point.project(camera);
        left = Math.min(left, (1 + point.x) / 2);
        right = Math.max(right, (1 + point.x) / 2);
        top = Math.min(top, (1 - point.y) / 2);
        bottom = Math.max(bottom, (1 - point.y) / 2);
      }
      ensure(Number.isFinite(left + right + low + top + bottom), "invalid geometry");
      ensure(low >= -0.016, "through deck " + low);
      ensure(
        left >= 0.383 && right < 0.991 && top > 0.047 && bottom < 0.972,
        "clipped " + JSON.stringify({ left, right, top, bottom }),
      );
      tally.left = Math.min(left, tally.left);
      tally.top = Math.min(top, tally.top);
      tally.right = Math.max(right, tally.right);
      tally.low = Math.min(low, tally.low);
      if (mode === "standing") {
        ensure(bottom - top > 0.58 && bottom > 0.79, "idle framing " + (bottom - top));
        return;
      }
      for (const item of stage.traces.children) {
        if (!item.visible) continue;
        if (item.userData.animate) {
          ensure(Number.isFinite(item.position.lengthSq()) && item.position.y > 0.23, "invalid flight");
          exposures.add("flight");
          tally.projectiles++;
        } else {
          const xy = item.geometry.attributes.position,
            col = item.geometry.attributes.color;
          let alpha = 0;
          for (let i = 0; i < col.count; i += 3) {
            point.fromBufferAttribute(xy, i);
            ensure(Number.isFinite(point.lengthSq()), "broken trail");
            alpha = Math.max(alpha, col.getW(i));
          }
          if (alpha > 0.02) {
            exposures.add("edge");
            tally.visible++;
          }
        }
      }
    },
  };
  const view = { game: g, software: false, quality: "auto", studio: gl, feedback: 1 };
  const stage = Art.muster.create(view, host, (weapon, hit, half = 0) =>
    cues.push([weapon, hit, half, clock]),
  );
  for (id = 0; id < 7; id++) {
    d.blade = id;
    FrostWrit.select(d, id % 6);
    d.look.helm = id % 3;
    const proposal = FrostWrit.preview(g, d);
    for (hz of [8, 30, 120]) {
      mode = "standing";
      cues = [];
      exposures = new Set();
      view.software = hz === 8;
      view.feedback = hz === 30 ? 0 : 1;
      stage.set(proposal);
      stage.pose(false);
      stage.draw(0.55, true);
      stage.pose(true);
      mode = "swing";
      for (let j = 0; j < 5 * hz; j++) {
        clock = j / hz;
        stage.draw(1 / hz);
        if (!host.dataset.phase) break;
      }
      ensure(!host.dataset.phase, "trial did not end");
      ensure(stage.traces.children.length === 0, "objects retained");
      ensure(
        cues.every((c) => c[0] === id),
        "wrong grip",
      );
      const expected = id === 6 ? "0.0,1.0,2.0,2.1" : "0.0,1.0,2.0";
      ensure(cues.map((c) => c[1] + "." + c[2]).join() === expected, "missing cues " + JSON.stringify(cues));
      tally.swings += cues.length;
      ensure(exposures.has(FrostBallistics.ranged(id) ? "flight" : "edge"), "empty swing");
      ensure(JSON.stringify(g.s) === archived, "trial wrote the player");
      stage.pose(true);
      stage.draw(0.073, true);
      stage.set(proposal, true);
      tally.switches++;
      mode = "portrait";
      for (let n = 0; n < 12; n++) {
        if (n) stage.turn(Math.PI / 6);
        stage.draw(0.31, true);
      }
      ensure(!host.dataset.phase && stage.traces.children.length === 0, "wardrobe did not interrupt");
      mode = "return";
      stage.set(proposal, false);
      view.software = true;
      stage.set(proposal, true);
      stage.set(proposal, false);
      stage.draw(0.2, true);
    }
  }
  // The same knight can return from a campaign with taller equipment.
  // Frame the complete front and back of each shell and all seven cuts.
  view.software = true;
  mode = "portrait";
  for (const helm of [0, 1, 2]) {
    for (let style = 0; style < (helm === 2 ? 7 : 3); style++) {
      id = (style + helm) % 7;
      FrostWrit.select(d, style % 6);
      d.look.helm = helm;
      d.look.hair = style;
      d.blade = id;
      const outfit = FrostWrit.preview(g, d);
      if (helm !== 2) outfit.worn[4] = FrostArsenal.styled({ ...outfit.worn[4], tier: 3 }, style, 0);
      stage.set(outfit, true);
      for (const [width, height] of [
        [960, 720],
        [1440, 810],
        [2150, 900],
      ]) {
        Object.assign(host.style, { width: width + "px", height: height + "px" });
        let fov;
        for (let i = 0; i < 8; i++) {
          stage.turn(Math.PI / 4);
          stage.draw(0.052, true);
          if (i > 0) ensure(stage.camera.fov === fov, "pulsing focal length");
          fov = stage.camera.fov;
        }
      }
    }
  }
  ensure(JSON.stringify(g.s) === archived, "portrait wrote the player");
  FrostWrit.cancel(d);
  stage.close();
  ensure(!gl.domElement.isConnected, "studio attached after exit");
  return tally;
}
if (require.main === module)
  desktop(
    "arrival-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const p = await open();
      console.log("East pier geometry and cues", await p.evaluate(inspect));
      check();
    },
    { width: 1280, height: 800, rig: true },
  ).catch((error) => {
    console.error(error.stack);
    process.exitCode = 1;
  });
module.exports = inspect;
