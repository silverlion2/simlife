"use strict";
// The actual quay actor on the studio light rig. An identical orthographic
// plate per knight shows how much of the silhouette is the armour itself.
// Do not re-fit, crop to model bounds or substitute a low detail mannequin.
const desktop = require("./pc-fixture");
const assert = require("node:assert/strict");
const large = process.argv.includes("--large");
const spread = process.argv.includes("--spread");
const legs = process.argv.includes("--greaves");
const width = legs ? (large ? 3360 : 2244) : spread ? (large ? 4050 : 2700) : large ? 2160 : 1440,
  height = large ? 1200 : 800;
async function ready() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const { T } = Art;
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const w = innerWidth / 3,
    h = innerHeight;
  gl.setSize(innerWidth, h);
  gl.setClearColor(0x191b1e);
  gl.autoClear = false;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.03, 40);
  const studio = { studio: gl };
  const { domElement: plate } = gl;
  document.body.replaceChildren(plate);
  document.documentElement.style.zoom = 1;
  Object.assign(plate.style, { position: "fixed", top: 0, left: 0 });
  const pose = {
    x: 0,
    z: 0,
    angle: 0,
    hp: 100,
    max: 100,
    walk: 0,
    cast: 0,
    combo: 0,
    swing: 0,
    dash: 0,
    flash: 0,
    stun: 0,
    pierRelax: 1,
    atEase: 0.91,
  };
  const fittings = [
    [
      [0, 0, 0, 0],
      [3, 1, 0, 0],
      [3, 2, 0, 0],
    ],
    [
      [3, 0, 0, 0],
      [3, 0, 3, 0],
      [3, 0, 3, 63],
    ],
    [
      [3, 1, 0, 0],
      [3, 2, 0, 0],
      [3, 0, 3, 63],
    ],
  ];
  window.printSallet = (view) => {
    const [set, helm, close, yaw, foot] = view;
    const row = set === 3 ? Array.from({ length: 3 }, () => [3, 0, 3, 63]) : fittings[set];
    const half = foot ? 0.56 : close ? 0.686 : 1.522;
    const centre = foot ? 0.444 : close ? 2.167 : 1.365;
    camera.top = half;
    camera.bottom = -half;
    camera.left = (-half * w) / h;
    camera.right = -camera.left;
    camera.position.set(12 * Math.sin(yaw), centre + 0.866, 12 * Math.cos(yaw));
    camera.lookAt(0, centre, 0);
    const broad = w / h > 1;
    // An optional wide exposure includes all three sword points. Hold
    // the same lens and offset for all fittings at each bearing.
    if (!close && set < 2 && !foot) {
      const centre = broad ? -0.314 : 0.106;
      camera.left += centre;
      camera.right += centre;
    }
    camera.updateProjectionMatrix();
    const results = [];
    gl.setScissorTest(true);
    for (const [k, [tier, style, crest, badges]] of row.entries()) {
      const s = Frost.initial(0);
      Object.assign(s.tide, { crest, style: 0 });
      Object.assign(s.bastion, { badges, patina: 0 });
      const worn = s.equip.map((g, j) => FrostArsenal.styled({ ...g, tier }, j ? style : 0, 0));
      const portrait = { ...FrostLikeness.base, helm, face: k };
      const subject = Art.muster.dress({ s }, { worn, portrait });
      const scene = FrostView.prototype.studioScene.call(studio, plate, subject);
      let world;
      if (set === 3) {
        world = new Frost.World(s);
        world.art.parriedAt = 0;
        world.time = [0, 0.208, 0.596][k];
      }
      subject.userData.pose(pose, 0.538, world);
      subject.updateMatrixWorld(true);
      const restore = Art.studioSurface(scene);
      try {
        gl.setViewport(k * w, 0, w, h);
        gl.setScissor(k * w, 0, w, h);
        gl.clear(true, true, true);
        gl.render(scene, camera);
        const { pierHead, hitSurface } = subject.userData;
        const head = pierHead.getWorldPosition(new T.Vector3()).project(camera);
        let edge = 0;
        if (foot) {
          // Project the moving shoe and both stationary plates. Keep the
          // toe cap, ankle pinions and even an award fan in the frame.
          const point = new T.Vector3();
          for (const { leg } of subject.userData.footsteps.soles) {
            for (const { joint, p } of hitSurface.parts) {
              if (joint !== leg.shoe && joint.parent !== leg.shin) continue;
              for (let i = 0; i < p.length; i += 3) {
                point.fromArray(p, i).applyMatrix4(joint.matrixWorld).project(camera);
                edge = Math.max(edge, Math.abs(point.x), Math.abs(point.y));
              }
            }
          }
          if (edge < 0.69) throw Error("empty fittings");
        }
        if (broad && !close && !foot && set < 2) {
          const pos = hitSurface.geom.attributes.position;
          const v = new T.Vector3();
          const transform = camera.projectionMatrix
            .clone()
            .multiply(camera.matrixWorldInverse)
            .multiply(subject.matrixWorld);
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(transform);
            edge = Math.max(edge, Math.abs(v.x), Math.abs(v.y));
          }
        }
        results.push([
          head.x,
          head.y,
          hitSurface.geom.attributes.position.count,
          gl.info.render.triangles,
          edge,
        ]);
      } finally {
        restore();
        Art.release(subject);
      }
    }
    gl.setScissorTest(false);
    return results;
  };
}
async function inspect({ context, open, shot, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  await p.evaluate(ready);
  const views = legs
    ? {
        guard: [0, 0, false, 0.04, true],
        profile: [0, 0, false, -0.73, true],
        honor: [1, 0, false, 0.65, true],
      }
    : {
        field: [0, 0, false, 0.136],
        late: [1, 0, false, 0.136],
        beak: [0, 0, true, 0.371],
        profile: [0, 0, true, 1.279],
        crest: [1, 0, true, -0.662],
        open: [2, 1, true, 0.295],
        skin: [2, 2, true, 0.295],
        rear: [2, 0, false, -2.651],
        brace: [3, 0, false, Math.PI],
      };
  for (const [name, args] of Object.entries(views)) {
    if (spread && name !== "field" && name !== "late") continue;
    const vertices = await p.evaluate((x) => window.printSallet(x), args);
    if (spread)
      console.log(
        name,
        vertices.map((v) => v[4]),
      );
    for (const [x, y, n, t, edge] of vertices)
      assert((legs || (Math.abs(x) < 0.32 && Math.abs(y) < 0.911)) && n > 5000 && t > 20000 && edge < 0.995, [
        name,
        x,
        y,
        n,
        t,
        edge,
      ]);
    check();
    await shot(p, name);
  }
}
desktop("sallet-" + width, inspect, { width, height, timeout: 240000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
