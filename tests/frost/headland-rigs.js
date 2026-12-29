"use strict";
// Exercise both shipping material paths in a private WebGL context. The
// probe occupies the same layer as the boss's ground warnings.
const desktop = require("./pc-fixture");
const render = process.argv.includes("--render");

async function prepare() {
  const T = THREE,
    H = Art.headland;
  const check = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  document.querySelector("#game").hidden = true;
  document.querySelector("#loading").hidden = true;
  await Art.ready();
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setSize(innerWidth, innerHeight);
  gl.shadowMap.enabled = true;
  document.body.appendChild(gl.domElement);
  const aspect = innerWidth / innerHeight,
    span = 8.75;
  const over = new T.OrthographicCamera(-span * aspect, span * aspect, span, -span, 0.1, 105);
  const near = new T.PerspectiveCamera(49.5, aspect, 0.093, 184);
  over.position.set(0, 19, 21.83);
  over.lookAt(0, 0.77, -1.17);
  over.updateMatrixWorld();
  const bytes = new Uint8Array(innerWidth * innerHeight * 4);
  function warnings(view) {
    const { scene, headland } = view;
    const probe = new T.Mesh(
      new T.CircleGeometry(10.7, 160).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false })
    );
    probe.position.y = 0.06;
    scene.add(probe);
    const context = gl.getContext();
    let n = 0;
    for (const level of [0, 1, 2]) {
      view.feedback = level;
      view.game.gale.phase = 2;
      view.t += 1.173;
      H.step(view, 1);
      check(headland.userData.rain.visible === !!level, "rain did not follow feedback");
      gl.render(scene, over);
      context.readPixels(0, 0, innerWidth, innerHeight, context.RGBA, context.UNSIGNED_BYTE, bytes);
      for (let j = 0; j < 64; j++) {
        const a = (j * Math.PI) / 32;
        for (const r of [0.11, 1.39, 3.43, 5.87, 8.84, 10.58]) {
          const q = new T.Vector3(r * Math.sin(a), 0.06, r * Math.cos(a)).project(over);
          const x = Math.floor((q.x + 1) * innerWidth * 0.5),
            y = Math.floor((q.y + 1) * innerHeight * 0.5);
          const i = (y * innerWidth + x) * 4;
          check(
            bytes[i + 1] > 182 && Math.max(bytes[i], bytes[i + 2]) < 124,
            "covered cue " + [level, x, y]
          );
          n++;
        }
      }
    }
    Art.release(probe);
    return n;
  }
  window.cape = (software) => {
    const s = Frost.initial(Date.now());
    Object.assign(s, { wins: [1, 1, 1], best: 1 });
    Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7 });
    const game = new Frost.World(s);
    check(game.enterGale(1, 0, [0, 1]), "headland locked");
    Art.configure(software);
    Art.detail = "fine";
    const scene = new T.Scene(),
      headland = H.scene(game),
      backdrop = H.backdrop(game);
    const sky = new T.HemisphereLight(),
      rim = new T.DirectionalLight(),
      sun = new T.DirectionalLight();
    scene.fog = new T.Fog(0x233548, 34, 55);
    scene.background = new T.Color();
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, bottom: -19, top: 19, far: 57 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.027;
    sun.shadow.bias = -0.00028;
    sun.shadow.mapSize.set(1536, 1536);
    gl.shadowMap.type = software ? T.BasicShadowMap : T.PCFShadowMap;
    scene.add(sky, rim, sun, sun.target, headland, backdrop);
    const view = {
      gl,
      headland,
      scene,
      game,
      sky,
      rim,
      sun,
      software,
      t: 0,
      feedback: 1,
      quality: "fine",
      landscape: headland,
      paving: headland.userData.paving,
    };
    H.light(view, (x, y, z, color, power, reach) => {
      const l = new T.PointLight(color, power, reach, 1.65);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    });
    backdrop.visible = false;
    const samples = warnings(view);
    const dial = headland.getObjectByName("Whale compass").material.map.image;
    const { data } = dial.getContext("2d").getImageData(0, 0, dial.width, dial.height);
    const channels = [0, 0, 0];
    for (let j = 0; j < data.length; j += 172) {
      for (let i = 0; i < 3; i++) if (data[j + i] > 70) channels[i]++;
    }
    check(
      channels.every((n) => n > 150),
      "missing carving or inlay " + channels
    );
    window.squall = (angle, phase) => {
      game.gale.phase = phase;
      view.feedback = 1;
      view.t += 2.76;
      view.camera = angle ? near : over;
      backdrop.visible = !!angle;
      backdrop.userData.advance(view.t);
      scene.fog.near = angle ? 13 : 34;
      scene.fog.far = angle ? 62 : 55;
      if (angle === 1) {
        near.position.set(0, 3.334, 8.483);
        near.lookAt(0, 1.45, -0.483);
      } else if (angle === 2) {
        near.position.set(2.87, 2.17, -1.616);
        near.lookAt(4.14, 0.614, 7.43);
      }
      view.camera.updateMatrixWorld(true);
      H.step(view, 1);
      Art.lighting.render(view, scene, view.camera);
      gl.getContext().finish();
      check(!gl.getContext().isContextLost(), "lost WebGL context");
    };
    window.strike = () => {
      Art.lighting.release(view);
      Art.release(scene);
      sun.shadow.dispose();
      const { geometries, textures } = gl.info.memory;
      check(geometries <= 1 && textures <= 3, "unreleased terrain " + [geometries, textures]);
      return { geometries, textures };
    };
    return { software, samples, channels };
  };
  window.wrapCape = () => gl.dispose();
}

async function verify({ context, open, shot, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  await p.evaluate(prepare);
  for (const software of [true, false]) {
    console.log(await p.evaluate((soft) => window.cape(soft), software));
    for (const [angle, phase] of [
      [0, 0],
      [1, 0],
      [1, 2],
      [2, 1],
    ]) {
      await p.evaluate(([a, n]) => window.squall(a, n), [angle, phase]);
      if (render) await shot(p, (software ? "phong-" : "pbr-") + angle + "-" + phase);
    }
    console.log(await p.evaluate(() => window.strike()));
    check();
  }
  await p.evaluate(() => window.wrapCape());
}
const options = { source: true, width: render ? 1440 : 960, height: render ? 900 : 600, timeout: 180000 };
if (require.main === module)
  desktop("headland", verify, options).catch((err) => {
    console.error(err.stack);
    process.exitCode = 1;
  });
module.exports = { verify, options };
