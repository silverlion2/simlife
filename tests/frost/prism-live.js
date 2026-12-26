"use strict";
// Sample earned runs, with the real camera, motion, blade windows and
// lantern clicks, independent of the speed of the recording workstation.
const desktop = require("./pc-fixture"),
  P = require("./looking-glass");
const arg = (key) => process.argv.includes("--" + key);
const render = arg("render"),
  ideal = arg("gpu");
async function setup({ record, render, ideal, all }) {
  const { T } = Art,
    C = FrostChase,
    F = FrostFacets,
    R = FrostPrism,
    V = (...p) => new T.Vector3(...p);
  const { sin, cos, min, max, hypot, abs } = Math;
  const check = (v, m) => {
    if (!v) throw Error(m);
  };
  document.querySelector("#game").hidden = true;
  document.querySelector("#loading").hidden = true;
  await Art.ready();
  Art.configure(!ideal);
  Art.detail = render ? "fine" : "fast";
  let gl;
  if (render) {
    gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    gl.setSize(innerWidth, innerHeight);
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = ideal ? T.PCFShadowMap : T.BasicShadowMap;
    document.body.appendChild(gl.domElement);
  }
  let end = null;
  const point = V();
  window.bin = (rank, plan) => {
    end?.();
    const events = [],
      seen = new Set();
    let view;
    const g = new Frost.World(
      Frost.load(JSON.stringify(record), record.time),
      (type, data) => {
        if (type !== "mirror" || !view) return;
        events.push(data.event);
        Art.prism.event(view, data);
      },
      Art.random(161),
    );
    check(g.enterPrism(rank), "lost unlock");
    const p = g.prism,
      h = g.h,
      e = p.owner;
    const scene = new T.Scene();
    scene.fog = new T.Fog(0x252831, 34, 55);
    scene.background = new T.Color(0x16343a);
    const sky = new T.HemisphereLight(0xafd6fa, 0x5d799b, 1.25);
    const sun = new T.DirectionalLight(0xffecbb, 1.7);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 58 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.castShadow = true;
    sun.shadow.normalBias = 0.027;
    sun.shadow.bias = -0.00028;
    sun.shadow.mapSize.set(2048, 2048);
    const rim = new T.DirectionalLight(0xffebb8, 1.85);
    const terrain = render ? Art.mirrorCourt.scene(g) : new T.Group();
    const skybox = render ? Art.mirrorCourt.backdrop(g) : new T.Group();
    const cam = new T.OrthographicCamera(-13, 13, 8, -8, 0.05, 105);
    view = Object.assign(Object.create(FrostView.prototype), {
      scene,
      game: g,
      sky,
      sun,
      rim,
      landscape: terrain,
      camera: cam,
      w: innerWidth,
      h: innerHeight,
      t: 0,
      focus: { x: h.x, z: h.z },
      gl,
      software: !ideal,
      quality: Art.detail,
      feedback: 1,
      fx: [],
      elapsed: 0,
      court: terrain,
      paving: terrain.userData.paving,
      cast: new T.Raycaster(),
      units: new Map(),
      lootLabels: [],
      surface: terrain,
    });
    scene.add(terrain, skybox, sky, rim, sun, sun.target);
    Art.mirrorCourt.light(view, (x, y, z, c, n, d) => {
      const l = new T.PointLight(c, n, d, 1.65);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    });
    const actor = Art.contours.actor(() => Art.backlight.create(p.level));
    const hero = view.forgeKnight(g.s.equip);
    view.units.set(e, actor);
    view.hero = hero;
    scene.add(hero, actor);
    const desk = (view.duelLights = Art.prism.create(view));
    const stats = {
      rank,
      plan,
      frames: 0,
      samples: 0,
      casts: 0,
      active: 0,
      host: 0,
      clicks: 0,
      free: 0,
      mixing: 0,
      green: 0,
      controls: 0,
      snap: 0,
      near: 0,
      top: 1,
      feet: 0,
      chase: 0,
      crown: 1,
      shoe: 0,
      hero: 0,
      off: 0,
      lost: 0,
      overlap: 0,
    };
    const fixed = Object.create(FrostView.prototype);
    const angle = C.state();
    Object.assign(fixed, {
      w: 1280,
      h: 720,
      game: g,
      scene,
      camera: new T.OrthographicCamera(-10, 10, 8, -8, 0.05, 120),
      focus: { x: h.x, z: h.z },
      lens3: { zoom: 1 },
    });
    const close = new T.PerspectiveCamera(49.5, 1280 / 720, 0.063, 211);
    const projection = { w: 1280, h: 720 };
    const dims = projection;
    function measured() {
      fixed.cameraStep(0.025);
      C.track(g, angle, 0.025, 1);
      const spot = C.pose(angle, h);
      Art.prism.follow?.(g, angle, spot, dims.w, dims.h, 49.5, 0.025);
      close.position.set(spot.x, spot.y, spot.z);
      close.lookAt(spot.tx, spot.ty, spot.tz);
      close.updateMatrixWorld();
      function ndc(cam, p, y) {
        const { x, y: v, z } = point.set(p.x, y, p.z).project(cam);
        return { x: x * 0.5 + 0.5, y: 0.5 - v * 0.5, z };
      }
      const f = fixed.camera;
      const top = ndc(f, e, 2.91),
        heel = ndc(f, h, 0);
      stats.feet = max(stats.feet, heel.y);
      stats.top = min(stats.top, top.y);
      if (top.y < 0.153 || heel.y > 0.861) stats.off++;
      const crown = ndc(close, e, 2.91),
        shoe = ndc(close, h, 0);
      stats.shoe = max(stats.shoe, shoe.y);
      stats.crown = min(stats.crown, crown.y);
      if (shoe.y > 0.856 || crown.y < 0.139) stats.chase++;
      const u = ndc(close, h, 1.116),
        t = ndc(close, e, 1.38);
      stats.hero = max(stats.hero, abs(u.x - 0.5) * 2);
      if (t.x < 0 || t.x > 1 || t.z > 1 || t.z < -1) stats.lost++;
      const enemy = F.distance(h, e);
      if (enemy < 3.37) {
        stats.near++;
        if (abs(t.x - u.x) < 0.049 && abs(t.y - u.y) < 0.152) stats.overlap++;
      }
    }
    function camera(initial = false) {
      view.camera = cam;
      view.cameraStep(initial ? 1 : 0.05);
      skybox.visible = false;
    }
    function draw(dt) {
      const before = JSON.stringify(g.s.prism);
      const info = FrostPrismUI.read(g);
      check(!String(info.title + info.subtitle).includes("undefined"), "broken order");
      view.t += dt;
      if (render) Art.mirrorCourt.advance(view, view.t);
      camera(!stats.samples);
      actor.userData.pose(e, view.t, g);
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      desk.step(view.t, dt);
      view.fx = view.fx.filter((f) => {
        f.age += dt;
        if (f.age >= f.life) {
          Art.release(f.o);
          return false;
        }
        f.tick(f.age / f.life);
        return true;
      });
      const checkCircle = (item, a) => {
        if (!item.mesh.visible) return;
        check(a?.shape, "trace after completion");
        check(
          abs(a.shape.reach - item.u.path.value.x) < 1e-8 && abs(item.u.path.value.w - R.progress(a)) < 1e-8,
          "sweep drift",
        );
        check(item.u.boot.value === F.foot, "missing boot margin");
        check(item.u.origin.value.x === a.shape.x && item.u.origin.value.y === a.shape.z, "ground offset");
        if (R.progress(a) > 0) stats.active++;
      };
      checkCircle(desk.host, p.host);
      checkCircle(desk.copy, p.copy);
      if (desk.host.mesh.visible) stats.host++;
      if (desk.copy.mesh.visible) {
        stats.casts++;
        if (desk.copy.mesh.visible && desk.host.mesh.visible) stats.mixing++;
        if (p.copy.lit >= 0) stats.green++;
      }
      if (stats.samples % 25 === 0) {
        scene.updateMatrixWorld(true);
        const broad = [];
        desk.root.traverseVisible((o) => {
          check(o.matrixWorld.elements.every(Number.isFinite), o.name + " transform");
          if (o.geometry && !o.isSprite)
            for (const a of Object.values(o.geometry.attributes))
              check(a.array.every(Number.isFinite), o.name + " vertex");
          if (o.isMesh && o.geometry.attributes.position) broad.push(o);
        });
        if (!g.result) check(broad.length > 4, "no light");
        const shapes = broad.map((o) => o.matrixWorld.clone());
        desk.step(view.t, 0);
        scene.updateMatrixWorld(true);
        // No simulated time passes on pause, including repeated reads.
        const still = broad.map((o) => o.matrixWorld.clone());
        check(
          still.every((m, i) => m.equals(shapes[i])),
          "entering photo mode shifted a joint",
        );
        desk.step(view.t, 0);
        scene.updateMatrixWorld(true);
        check(
          still.every((m, i) => m.equals(broad[i].matrixWorld)),
          "photo advanced a joint",
        );
        stats.snap++;
      }
      if (stats.samples % 14 === 0 && !g.result)
        for (const item of desk.brackets) {
          const a = item.node;
          check(item.ring.scale.x === p.r, "wrong projected radius");
          const [x, y] = view.project(a, item.glass.userData.at);
          const u = Art.prism.pick(view, x, y);
          if (a.used || view.combatAt(x, y)) {
            check(!u, "picked soft target");
            stats.controls++;
          } else {
            check(u === a, "cannot select light");
            stats.free++;
          }
        }
      check(before === JSON.stringify(g.s.prism), "render awarded a prize");
      stats.samples++;
    }
    const master = plan === "guide";
    function tick() {
      const c = p.copy;
      const light = c && !c.locked && master ? R.nearest(p, h) : null;
      const wait = master && !R.spent(p);
      if (stats.frames % 4 === 0) {
        if (light) {
          if (g.target !== light && F.distance(h, light) > 0.559) {
            g.click(light);
            check(g.target === light, "lost movement");
            stats.clicks++;
          }
        } else {
          if (h.hp < 0.493 * g.attributes.hp && h.pots) g.use(5);
          if (!wait) {
            if (g.nearest(h, 5)) g.use(1);
            g.use(2);
            g.use(3);
          }
        }
      }
      if (!light && (!wait || (!c && p.age >= p.ready))) g.use(0);
      g.step(0.025);
      g.advance(g.s.time + 25);
      stats.frames++;
      measured();
    }
    const orbit = new T.PerspectiveCamera(44, innerWidth / innerHeight, 0.063, 192);
    window.photo = (id) => {
      const d = F.bearing(e, h),
        side = id === 2 ? -1 : 1;
      if (id) {
        const distance = id === 1 ? 4.313 : id === 3 ? 7.161 : 2.894;
        const angle = d + (id === 2 ? -1.316 : id === 3 ? 1.55 : 0.633);
        const origin = F.polar(e, angle, distance);
        orbit.position.set(origin.x, id === 1 ? 2.089 : id === 2 ? 1.992 : 3.441, origin.z);
        orbit.fov = id === 2 ? 34 : 44;
        orbit.updateProjectionMatrix();
        orbit.lookAt(e.x, id === 2 ? 1.836 : 1.378, e.z);
        if (id === 3) orbit.lookAt((e.x + h.x) * 0.5, 1.194, (e.z + h.z) * 0.5);
        if (id === 4) orbit.copy(close);
        orbit.updateMatrixWorld();
        skybox.visible = true;
        scene.fog.near = 13;
        scene.fog.far = 62;
        view.camera = orbit;
      } else camera();
      Art.lighting.render(view, scene, view.camera);
      gl.getContext().finish();
      check(!gl.getContext().isContextLost(), "lost context");
    };
    window.next = () => {
      let dt = 0;
      while (!g.result && stats.frames < 3450) {
        tick();
        dt += 0.025;
        const v = p.host,
          a = p.copy,
          u = v ? R.progress(v) : 0;
        const labels = [];
        if (stats.frames === 1) labels.push("guard");
        if (v && v.t / v.wind > 0.789 && v.t < v.wind) labels.push("lean");
        if (u > 0.373 && u < 0.696) labels.push("strike");
        if (a && !a.locked) labels.push("follow");
        if (a?.locked && a.lit >= 0) labels.push("target");
        if (a?.locked && a.lit < 0 && v) labels.push("duet");
        if (a?.locked && R.progress(a) > 0.26 && R.progress(a) < 0.78) labels.push("echo");
        if (a?.returning) labels.push("return");
        if (p.returned > 0 && p.age - p.stations.find((n) => n.used).time < 0.351) labels.push("hit");
        const label = labels.find((v) => !seen.has(v));
        if (label) seen.add(label);
        if (dt > 0.076 || label || g.result) {
          draw(dt);
          dt = 0;
          if (render && label) return { label };
        }
      }
      if (!g.result) throw Error("stalled: " + JSON.stringify(stats));
      check(!desk.root.visible, "attack after clear");
      const probe = new Set();
      let done = 0;
      desk.root.traverse((o) => {
        if (o.geometry && !o.isSprite) probe.add(o.geometry);
      });
      for (const m of probe) m.addEventListener("dispose", () => done++);
      end = () => {
        if (render) Art.lighting.release(view);
        Art.release(scene);
        sun.shadow.dispose();
        check(done === probe.size, "geometry leak " + done + "/" + probe.size);
      };
      stats.signals = [...new Set(events)];
      stats.labels = [...seen];
      stats.returned = p.returned;
      stats.result = g.result;
      stats.time = g.time;
      stats.level = g.s.level;
      return { stats };
    };
  };
  window.releaseCourt = () => {
    end?.();
    if (gl) gl.dispose();
  };
}
desktop(
  "prism-motion",
  async ({ context, open, check, shot }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open(),
      all = arg("full");
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 850));
    });
    await p.setViewportSize({ width: render ? 1440 : 1280, height: render ? 900 : 720 });
    await p.evaluate(setup, { record: P.stage(3, 3), render, ideal, all });
    for (const [rank, plan] of all
      ? [
          [1, "guide"],
          [2, "open"],
          [3, "guide"],
          [3, "open"],
        ]
      : [[+process.argv[process.argv.indexOf("--tier") + 1] || 3, arg("open") ? "open" : "guide"]]) {
      await p.evaluate((a) => window.bin(...a), [rank, plan]);
      while (true) {
        const { label, stats } = await p.evaluate(() => window.next());
        if (stats) {
          console.log(JSON.stringify(stats));
          break;
        }
        if (!render) continue;
        const lenses = {
          guard: [0, 1, 2, 4],
          lean: [1, 4],
          strike: [3, 4],
          follow: [0],
          duet: [0, 4],
          target: [0, 4],
          echo: [3, 0, 4],
          hit: [4],
          return: [0],
        }[label] || [0];
        for (const n of lenses) {
          await p.evaluate((n) => window.photo(n), n);
          await shot(p, rank + "-" + plan + "-" + label + "-" + n);
        }
      }
    }
    await p.evaluate(() => window.releaseCourt());
    check();
    console.log("PASS combat geometry, selection, mirrored actions, pausing, disposal");
  },
  { rig: !render, timeout: 360000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
