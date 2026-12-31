"use strict";
// Inspect all original painted designs under real alpha cutout, lighting,
// sampling and fog, independent of the player's current collection.
const desktop = require("./pc-fixture");
const fine = process.argv.includes("--fine");
const options = { width: fine ? 1650 : 1240, height: fine ? 1100 : 828 };
function setup(low) {
  const T = THREE,
    K = Art.kite;
  const check = (v, msg) => {
    if (!v) throw Error(msg);
  };
  document.body.replaceChildren();
  document.querySelectorAll("link[rel=stylesheet]").forEach((c) => c.remove());
  document.body.style = "padding:0;margin:0;overflow:hidden";
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setSize(innerWidth, innerHeight);
  document.body.appendChild(gl.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x3b5264);
  scene.fog = new T.Fog(0x8196a4, 29, 73);
  const sun = new T.DirectionalLight(0xffe9b9, 2.59);
  sun.position.set(-6.21, 13, 8.23);
  const rim = new T.DirectionalLight(0xafd2ff, 1.28);
  rim.position.set(4, 6, -8);
  const sky = new T.HemisphereLight(0xc2d9ff, 0xd3906c, 1.19);
  scene.add(sun, sky, rim);
  const v = { scene, feedback: 2, software: low, game: { s: { kites: { mask: 0 } }, range: {} } };
  const gallery = new T.Group();
  scene.add(gallery);
  let kites = [];
  const start = performance.now();
  const marks = K.names.map((name, id) => {
    const item = K.fair(v, id);
    kites.push(item);
    gallery.add(item);
    const sheet = item.userData.kite.pivot.children[0].material.map.image;
    const pixels = sheet.getContext("2d").getImageData(0, 0, sheet.width, sheet.height).data;
    check(item.name === name, "name mismatch");
    let live = 0,
      hash = 0;
    for (let j = 3; j < pixels.length; j += 4) {
      if (pixels[j] < 128) continue;
      live++;
      hash = (hash * 397 + pixels[j - 3] + pixels[j - 2] * 13 + pixels[j - 1] * 1741) >>> 0;
    }
    const coverage = live / (sheet.width * sheet.height);
    check(coverage > 0.205 && coverage < 0.821, "missing painted areas " + name + " " + coverage);
    // A floating stencil or an unsewn patch should fail even if the
    // silhouette as a whole still has a realistic amount of pigment.
    const total = pixels.length / 4,
      w = sheet.width;
    const queue = new Uint32Array(live);
    let major = 0;
    for (let i = 0; i < total; i++) {
      if (pixels[i * 4 + 3] < 128) continue;
      let stop = 1;
      queue[0] = i;
      pixels[4 * i + 3] = 0;
      for (let j = 0; j < stop; j++) {
        const pos = queue[j];
        for (let k = 0; k < 4; k++) {
          const next = pos + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? w : -w);
          const index = next * 4 + 3;
          if (!(pixels[index] >= 128)) continue;
          pixels[index] = 0;
          queue[stop++] = next;
        }
      }
      major = Math.max(major, stop);
    }
    check(major > 0.996 * live, "unsewn ornament " + name + " " + major + "/" + live);
    return hash;
  });
  check(new Set(marks).size === 12, "repeated painting");
  const ms = performance.now() - start;
  const root = K.build(v);
  scene.add(root);
  const aspect = innerWidth / innerHeight;
  const ortho = new T.OrthographicCamera(-6.19 * aspect, 6.19 * aspect, 6.19, -6.19, 0.1, 90);
  const eye = new T.PerspectiveCamera(47, aspect, 0.1, 106);
  function render(camera) {
    v.camera = camera;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    gl.render(scene, camera);
    gl.getContext().finish();
    check(!gl.getContext().isContextLost(), "context loss");
    return { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
  }
  window.paintKites = (part) => {
    const plate = part === "birds" ? 0 : part === "tales" ? 6 : null;
    gallery.visible = !["lift", "catch", "pier"].includes(part);
    root.visible = part === "lift" || part === "catch";
    if (v.harborKite || part === "pier") {
      v.game.s.kites.display = part === "pier" ? 9 : -1;
      v.t = 4.76;
      Art.skyPier(v);
      if (part === "pier") {
        const u = v.harborKite.userData;
        const rope = u.line.geometry.attributes.position;
        const point = new T.Vector3().fromBufferAttribute(rope, rope.count - 1);
        check(point.distanceTo(u.kite.position) < 0.0001, "loose bridle");
        eye.position.set(17.52, 2.823, 5.519);
        eye.lookAt(22.18, 3.034, 3.37);
        return render(eye);
      }
    }
    if (!gallery.visible) {
      eye.position.set(1.3, 16, 39.3);
      eye.lookAt(0, 14.21, 31);
      eye.updateMatrixWorld();
      v.camera = eye;
      let a = v.game.range.scout;
      if (!a) {
        a = v.game.range.scout = FrostSoar.create({ x: 0, z: 55, angle: Math.PI });
        K.step(v, root, 0.025);
      }
      a.z = part === "lift" ? 37 : 33;
      a.age = 2.61;
      v.game.s.kites.mask = part === "lift" ? 0 : 1 << 8;
      for (let j = 0; j < 6; j++) K.step(v, root, 0.025);
      return render(eye);
    }
    for (const [id, item] of kites.entries()) {
      item.visible = plate == null ? id === Number(part) : id >= plate && id < plate + 6;
      if (!item.visible) continue;
      if (plate == null) {
        item.position.set(0, 0, 0);
        item.rotation.set(0, 0, 0);
      } else {
        const j = id - plate;
        item.position.set(((j % 3) - 1) * 5.99, 3.69 - Math.floor(j / 3) * 5.931, 0);
        item.rotation.set(0.227, 0, 0);
      }
      K.wave(v, item, 0.17 + id * 0.243);
    }
    if (plate != null) {
      ortho.position.set(0, 0, 13);
      ortho.lookAt(0, 0, 0);
      const stats = render(ortho);
      check(stats.calls === 18, "unexpected gallery draw cost");
      return stats;
    }
    eye.position.set(1.72, 1.469, 6.429);
    eye.lookAt(0, -0.775, -0.382);
    return render(eye);
  };
  window.closeKites = () => {
    Art.release(scene);
    const { geometries, textures } = gl.info.memory;
    check(!geometries && !textures, "unreleased art");
    gl.dispose();
    return { geometries, textures };
  };
  return { ms };
}
async function verify({ context, open, check, shot }) {
  await context.route("**/play.js", (r) =>
    r.fulfill({ status: 200, contentType: "text/javascript", body: "" })
  );
  const p = await open();
  console.log(await p.evaluate(setup, !fine));
  const parts = [
    "birds",
    "tales",
    "lift",
    "catch",
    "pier",
    ...Array.from({ length: 12 }, (_, i) => String(i)),
  ];
  const requested = process.argv.filter((q) => parts.includes(q));
  for (const part of requested.length ? requested : parts.slice(0, 5)) {
    console.log(part, await p.evaluate((q) => window.paintKites(q), part));
    check();
    const label = (fine ? "fine-" : "fast-") + part;
    if (process.argv.includes("--render")) await shot(p, label);
  }
  console.log(await p.evaluate(() => window.closeKites()));
  check();
}
if (require.main === module)
  desktop("kite", verify, options).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { verify, options };
