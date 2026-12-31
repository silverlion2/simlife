"use strict";
// Run with node tests/frost/waystones-rigs.js [--camp] [--ride] [--fine].
// Render only the
// sites. Terrain's additive snow motes can hit a sample even in clear air.
const desktop = require("./pc-fixture");
const fine = process.argv.includes("--fine");
const camp = process.argv.includes("--camp");
const ride = process.argv.includes("--ride");

async function measure({ software, camp, ride }) {
  const T = Art.T,
    R = FrostReach;
  await Art.ready();
  Art.configure(software);
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setSize(innerWidth, innerHeight);
  document.body.style = "margin:0";
  document.body.appendChild(gl.domElement);
  const ctx = gl.getContext(),
    pixels = new Uint8Array(innerWidth * innerHeight * 4);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0x233548, 18, 36);
  scene.add(new T.HemisphereLight(0xc1d4ff, 0xc19c8f, 1.83));
  const sun = new T.DirectionalLight(0xffd693, 2.36);
  sun.position.set(12, 15, 7);
  scene.add(sun);
  const h = 9.225,
    w = (h * innerWidth) / innerHeight;
  const top = new T.OrthographicCamera(-w, w, h, -h, 0.1, 105);
  const eye = new T.PerspectiveCamera(49.5, innerWidth / innerHeight, 0.093, 184);
  const game = {
    h: { ...R.spawn },
    time: 11.25,
    range: { taken: [], ride: { mix: ride ? 1 : 0 } },
    s: {
      flagstaff: { ...FrostFlagstaff.initial(), level: 1 },
      stitch: { ...FrostStitch.initial(), on: true, dots: FrostStitch.samples[0] },
      range: { done: R.sites.map((p) => p.kind === "watch" || p.kind === "inn" || p.kind === "cairn") },
    },
  };
  const view = { gl, scene, game, camera: top, feedback: 2 };
  const model = camp ? Art.bivouac : Art.waystones;
  const buildings = model.build(view);
  const samples = ride ? [0.39, 1.08, 1.45, 1.949, 2.335, 2.649, 2.727] : [0.29, 0.65, 1.07, 1.413, 1.789];
  // An opaque swatch as wide as the knight's shoulders. Sampling all
  // the way to the boots also catches small pickups close to the lens.
  const swatch = new T.Mesh(
    new T.PlaneGeometry(0.91, ride ? 2.834 : 1.91),
    new T.MeshBasicMaterial({ color: 0x00ff00, fog: false }),
  );
  scene.add(buildings, swatch);
  const point = new T.Vector3();
  let frames = 0,
    visible = 0;
  function shoot(site, side, elevation) {
    const r = camp ? 0 : site.r + 0.58;
    const x = site.x + r * Math.sin(site.angle),
      z = site.z + r * Math.cos(site.angle);
    const yaw = side === null ? 0 : site.angle + side;
    const camera = side === null ? top : eye;
    game.h = { x, z };
    game.time += 1.131;
    view.camera = camera;
    if (camera === top) {
      camera.position.set(x, 19, z + 21.9);
      camera.lookAt(x, ride ? 1.166 : 0.77, z - 1.1);
    } else {
      const pose = FrostChase.pose(
        { arm: 5.28, up: 3.5 + elevation, lead: 1.61, aim: 1.08, offset: 0.571, shoulder: 0, yaw },
        game.h,
      );
      camera.position.set(pose.x, pose.y, pose.z);
      camera.lookAt(pose.tx, pose.ty, pose.tz);
    }
    swatch.position.set(x, ride ? 1.499 : 1.05, z);
    swatch.rotation.y = yaw;
    model.step(view, buildings, 0.025);
    if (!(camp ? buildings : buildings.children[site.id]).visible)
      throw Error("Unexpected culling at " + site.name);
    gl.render(scene, camera);
    if (ctx.isContextLost()) throw Error("Lost landmark WebGL context");
    ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
    frames++;
    for (const dx of [-0.32, -0.16, 0, 0.16, 0.32])
      for (const y of samples) {
        point.set(x + dx * Math.cos(yaw), y, z - dx * Math.sin(yaw)).project(camera);
        const col = Math.floor((innerWidth * (1 + point.x)) / 2);
        const row = Math.floor((innerHeight * (1 + point.y)) / 2);
        const k = 4 * (col + row * innerWidth);
        if (!(pixels[k + 1] >= 201 && pixels[k] <= 120 && pixels[k + 2] <= 120)) {
          throw Error(
            "Obstruction " +
              JSON.stringify({
                site: site.name,
                side,
                elevation,
                dx,
                y,
                col,
                row,
                rgb: [...pixels.slice(k, k + 3)],
              }),
          );
        }
        visible++;
      }
  }
  function sweep(site) {
    shoot(site, null, 0);
    shoot(site, 0, 0);
    shoot(site, Math.PI, 0);
    shoot(site, 2.781, -1.41);
    shoot(site, 3.614, 1.21);
  }
  let sites = R.sites.length;
  if (camp) {
    // Walk straight through the fire, banner, carpet, shelves and poles.
    const through = [
      [0, 0],
      [1.071, 1.55],
      [-1.243, 1.421],
      [-0.519, 0.988],
      [0.378, -1.233],
      [1.372, 0.73],
      [-1.35, -1.133],
      [1.528, -0.135],
      [0, 1.552],
    ];
    for (let style = 0; style < 3; style++) {
      game.s.range.tent = { x: 0, z: 0, angle: 0, style, dye: style };
      for (const [x, z] of through) sweep({ x, z, angle: 0, name: [style, x, z].join("/") });
    }
    sites = 3 * through.length;
  } else for (const site of R.sites) sweep(site);
  Art.release(scene);
  const memory = gl.info.memory;
  if (memory.geometries > 1) throw Error("Landmark geometry left in renderer");
  gl.dispose();
  return { sites, ride, frames, visible };
}
async function verify({ context, open, check, root }) {
  const page = await open(context, "empty");
  const modules = [
    "daylight",
    "art",
    "flagstaff",
    "stitch",
    "contours",
    "patina",
    "town",
    "reach",
    "flagstaff-art",
    "chase",
    "waystones-art",
    "bivouac-art",
  ];
  for (const file of ["vendor/three-180.min.js", ...modules.map((name) => "js/frost/" + name + ".js")])
    await page.addScriptTag({ path: root + "/" + file });
  console.log(
    camp ? "Camp sightlines" : "Landmark sightlines",
    await page.evaluate(measure, { software: !fine, camp, ride }),
  );
  check();
}
const options = { source: true, width: fine ? 768 : 448, height: fine ? 480 : 280, timeout: 130000 };
if (require.main === module)
  desktop("waystones", verify, options).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = { verify, options };
