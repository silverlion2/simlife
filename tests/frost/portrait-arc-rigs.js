"use strict";
// Check the new field camera on real poses. Keep the geometry test
// independent of WebGL and the specific implementation of lens scoring.
const inspect = require("./hallmark-rigs");
async function verify() {
  await Art.ready();
  const T = THREE,
    S = FrostStill,
    F = Frost;
  const ensure = (ok, why) => {
    if (!ok) throw Error(why);
  };
  for (const key of ["stillTitle", "stillSite", "stillSolo"]) {
    const o = document.createElement(key === "stillSolo" ? "button" : "span");
    o.id = key;
    document.body.append(o);
  }
  const sum = { views: 0, solo: 0, poses: 0, vertices: 0, returned: 0, maximumYaw: 0 };
  const matrix = new T.Matrix4(),
    v = new T.Vector3();
  function gate(view, actor, id) {
    const p = view.frozen;
    const d = actor.userData.hitSurface;
    const head = d.parts.find((part) =>
      actor === view.hero ? part.garment === 4 : part.region === "头部",
    ).joint;
    const facing = head.getWorldDirection(v);
    const yaw = Math.abs(FrostChase.wrap(p.yaw - Math.atan2(facing.x, facing.z)));
    sum.maximumYaw = Math.max(sum.maximumYaw, yaw);
    ensure(yaw <= (p.solo ? 1.168 : 1.722), "back to camera " + [id, yaw]);
    const eye = view.camera;
    const range = p.radius * Math.cos(p.pitch);
    eye.position.set(
      p.x + range * Math.sin(p.yaw),
      Math.max(0.156, p.y + p.radius * Math.sin(p.pitch)),
      p.z + range * Math.cos(p.yaw),
    );
    eye.lookAt(p.x, p.y, p.z);
    eye.updateMatrixWorld();
    matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).multiply(d.draw.matrixWorld);
    const pos = d.geom.attributes.position;
    let low = 1,
      high = -1,
      width = 0;
    for (let j = 0; j < pos.count; j++) {
      v.fromBufferAttribute(pos, j).applyMatrix4(matrix);
      low = Math.min(low, v.y);
      high = Math.max(high, v.y);
      width = Math.max(width, Math.abs(v.x));
    }
    ensure(
      width < 0.867 && high <= 0.855 && low >= -0.922 && high - low > 1.01,
      "subject cropped " + [id, view.w, view.h, low, high, width],
    );
    sum.vertices += pos.count;
    sum.views++;
    if (p.solo) sum.solo++;
  }
  const pose = (p) =>
    JSON.stringify([p.index, p.yaw, p.pitch, p.x, p.y, p.z, p.radius, p.roll, p.panX, p.panY, p.r, p.light]);
  const caption = () => document.getElementById("stillSolo").getAttribute("aria-pressed");
  const original = Art.lighting.render;
  const fault = Error("interrupted export");
  function checkIsolation(view, actor) {
    const all = [
      view.hero,
      ...view.units.values(),
      ...view.items.values(),
      ...view.fx.map((q) => q.o),
      ...view.barrage.values(),
      view.companion.body,
      view.companion.guard,
    ];
    const initial = all.map((o) => o.visible);
    const gl = view.gl;
    let drew = 0;
    try {
      Art.lighting.render = (v, s, c) => {
        ensure(view === v && s === view.scene && c === v.camera, "substituted scene");
        for (const o of all) ensure(o.visible === (o === actor), "other combatant or scenery leak");
        if (!drew++) {
          ensure(gl.shadowMap.needsUpdate, "stale shadow");
          throw fault;
        }
      };
      gl.shadowMap.needsUpdate = false;
      try {
        S.render(view);
      } catch (err) {
        if (err !== fault) throw err;
      }
      ensure(
        all.every((o, i) => o.visible === initial[i]),
        "interrupted render did not restore the field",
      );
      S.render(view);
      ensure(drew === 2 && all.every((o, i) => o.visible === initial[i]), "export did not restore field");
      sum.returned++;
    } finally {
      Art.lighting.render = original;
    }
  }
  let seed = 7941;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const zone of [0, 1, 2]) {
    Art.configure(zone === 1);
    const g = new F.World(F.initial(0), () => {}, rng);
    g.s.wins.fill(4);
    g.s.best = 6;
    ensure(g.enter(zone, 1, -1, true), "locked arena");
    const scene = new T.Scene(),
      gl = { shadowMap: { needsUpdate: false } };
    const view = Object.assign(Object.create(FrostView.prototype), {
      game: g,
      scene,
      gl,
      units: new Map(),
      quality: "fine",
      treads: { contact() {} },
      t: 0,
      camera: new T.PerspectiveCamera(49.5, 1, 0.093, 184),
    });
    const hero = (view.hero = view.forgeKnight(g.s.equip));
    scene.add(hero);
    let prior = 0;
    for (const [tick, w, h] of [
      [10, 960, 600],
      [210, 1920, 1080],
      [263, 1170, 1080],
      [292, 2560, 1080],
      [309, 1366, 768],
    ]) {
      for (; prior < tick; prior++) g.step(0.02);
      view.t = tick * 0.02;
      Object.assign(view, { w, h });
      view.camera.aspect = w / h;
      view.camera.fov = Math.max(49.5, Math.min(71, (65 * h) / w));
      view.camera.updateProjectionMatrix();
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      view.poseUnits();
      scene.updateMatrixWorld(true);
      const before = JSON.stringify([g.h, g.enemies, g.s, seed]);
      const p = (view.frozen = { index: 0, all: [g.h, ...g.enemies], light: 1 });
      const props = Array.from({ length: 6 }, () => new T.Group());
      props[1].visible = false;
      view.items = new Map([
        [1, props[0]],
        [2, props[1]],
      ]);
      view.barrage = new Map([[1, props[2]]]);
      view.fx = [{ o: props[3] }];
      view.companion = { body: props[4], guard: props[5] };
      for (let i = 0; i < p.all.length; i++) {
        const actor = i ? view.units.get(p.all[i]) : hero;
        const id = [zone, tick, i];
        S.act(view, i ? "subject" : "reset");
        gate(view, actor, id);
        Object.assign(p, { panX: 0.47, panY: 0.381, roll: 0.13, radius: 3.85 });
        const previous = pose(p);
        S.act(view, "solo");
        ensure(p.solo && caption() === "true", "solo control");
        gate(view, actor, id);
        checkIsolation(view, actor);
        S.act(view, "solo");
        ensure(!p.solo && caption() === "false" && pose(p) === previous, "manual camera lost");
      }
      S.act(view, "solo");
      S.act(view, "subject");
      S.act(view, "solo");
      ensure(!p.solo && p.index === 0, "subject selection reverted");
      gate(view, hero, [zone, tick, 0]);
      ensure(before === JSON.stringify([g.h, g.enemies, g.s, seed]), "photography modified the simulation");
      sum.poses++;
      view.companion = null;
    }
    if (zone === 0) {
      // Keep the real stowed bow, raised shield and long butt of the
      // halberd inside both the narrow desk and an ultra-wide frame.
      hero.removeFromParent();
      for (let skin = 0; skin < 7; skin++) {
        const fitted = g.s.equip.slice();
        fitted[0] = FrostArsenal.styled(fitted[0], skin, 2);
        const actor = (view.hero = view.forgeKnight(fitted));
        scene.add(actor);
        const p = (view.frozen = { index: 0, all: [g.h], solo: true, light: 0 });
        for (const [w, h] of [
          [960, 600],
          [1170, 1080],
          [3440, 1440],
        ]) {
          view.w = w;
          view.h = h;
          view.camera.aspect = w / h;
          view.camera.fov = Math.max(49.5, Math.min(71, (65 * h) / w));
          view.camera.updateProjectionMatrix();
          for (const swing of [0, 0.24, 0.12]) {
            actor.userData.pose({ ...g.h, angle: 1.295, walk: 0, cast: 0, swing, combo: 2 }, 1.222 + swing);
            scene.updateMatrixWorld(true);
            S.act(view, "reset");
            gate(view, actor, ["weapon", skin, swing]);
          }
        }
        Art.release(actor);
      }
      Art.release(hero);
    }
    Art.release(scene);
  }
  // Use the actual projection and triangles here. A mathematically large
  // hammer may still be presented end-on; a longbow can hide its owner.
  let readouts = 0,
    minMain = 1,
    minOff = 1;
  function measureHands(view, actor, skin, helm) {
    const camera = view.camera;
    const rig = actor.userData;
    const at = actor.userData.hitSurface;
    const head = at.parts.find((q) => q.garment === 4).joint;
    const label = [skin, helm, view.w, view.h];
    const ray = new T.Raycaster();
    let visible = 0;
    for (const x of [-0.04, 0.04]) {
      v.set(x, 0.004, 0.127).applyMatrix4(head.matrixWorld).sub(camera.position);
      ray.far = v.length();
      ray.set(camera.position, v.normalize());
      const nearest = ray.intersectObject(at.draw, false)[0];
      if (!nearest) {
        visible++;
        continue;
      }
      const index = nearest.face.a * 3;
      const hit = at.parts.find((q) => index >= q.offset && index < q.offset + q.p.length);
      if (hit?.garment === 4) visible++;
    }
    const projected = (joint) => {
      const origin = joint.getWorldPosition(new T.Vector3());
      // Project two perpendicular, 25 cm lines in the plane of the
      // blade. Compare their area against a frontal view at this depth.
      const depth = -origin.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const scale = (depth * Math.tan((camera.fov * Math.PI) / 360)) / 0.25;
      const span = (i) => {
        const dir = new T.Vector3().setFromMatrixColumn(joint.matrixWorld, i).setLength(0.125);
        const a = origin.clone().add(dir).project(camera);
        const b = origin.clone().sub(dir).project(camera);
        return new T.Vector2((a.x - b.x) * camera.aspect, a.y - b.y).multiplyScalar(scale);
      };
      const across = span(0),
        along = span(1);
      return [across.length(), along.length(), Math.abs(across.cross(along))];
    };
    const main = projected(rig.hilt),
      other = projected(rig.secondBlade || rig.buckler);
    ensure(visible === 2, "grip conceals eyes " + [label, visible]);
    ensure(
      main[0] > (skin < 3 ? 0.73 : 0.51) && main[1] > 0.31 && main[2] > 0.123,
      "weapon turned edge-on " + [label, main],
    );
    ensure(
      other[2] > (skin === 6 ? 0.29 : 0.44) && other[1] > 0.48,
      "shield or second grip disappeared " + [label, other],
    );
    minMain = Math.min(minMain, main[2]);
    minOff = Math.min(minOff, other[2]);
    readouts++;
  }
  for (const helm of [0, 1, 2]) {
    Art.configure(helm !== 0);
    for (let skin = 0; skin < 7; skin++) {
      const g = new F.World(
        F.initial(0),
        () => {},
        () => 0.349,
      );
      const page = FrostWrit.open(g);
      page.blade = skin;
      page.look = { ...FrostWrit.presets[(skin + helm) % 6].look, helm };
      ensure(FrostWrit.confirm(g, page) && g.enter(0), "could not deploy preview");
      const view = Object.assign(Object.create(FrostView.prototype), {
        game: g,
        scene: new T.Scene(),
        units: new Map(),
        quality: helm ? "fine" : "auto",
        treads: { contact() {} },
        camera: new T.PerspectiveCamera(49.5, 1.6, 0.093, 184),
        frozen: { index: 0, all: [g.h], solo: true, light: 0 },
      });
      const actor = (view.hero = view.forgeKnight(g.s.equip));
      view.scene.add(actor);
      g.h.angle = (skin - 2.3) * 1.07 + helm * 0.619;
      for (let j = 0; j < 4; j++) actor.userData.pose(FrostFencing.pose(g), 1.56 + 0.025 * j, g);
      view.scene.updateMatrixWorld(true);
      const finish = Art.studioSurface(view.scene);
      const portrait = Art.likeness.still(actor);
      view.scene.updateMatrixWorld(true);
      const before = JSON.stringify([g.s, g.h]);
      for (const [w, h] of [
        [960, 600],
        [3840, 2160],
      ]) {
        Object.assign(view, { w, h });
        view.camera.aspect = w / h;
        view.camera.updateProjectionMatrix();
        S.act(view, "reset");
        gate(view, actor, ["grip", skin, helm, w]);
        measureHands(view, actor, skin, helm);
      }
      ensure(before === JSON.stringify([g.s, g.h]), "grip photography changed the player");
      portrait?.geometry.dispose();
      finish();
      Art.release(view.scene);
    }
  }
  sum.grips = { readouts, minMain: +minMain.toFixed(3), minOff: +minOff.toFixed(3) };
  // Lunge into a triangle of approaching enemies. The point is over
  // four metres from the hips. A generic three-metre lens looks clear,
  // but pulling it back to include the tip can put it behind a guard.
  Art.configure(false);
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.571,
  );
  const writ = FrostWrit.open(g);
  writ.blade = 5;
  ensure(FrostWrit.confirm(g, writ) && g.enter(0, 1, -1, true), "polearm deployment");
  for (let t = 0.02; t < 6.75; t += 0.02) {
    const stride = t < 1.9 || (t > 3.59 && t < 4);
    g.direction(stride ? Math.sin(t * 1.77) : 0, stride ? Math.cos(t * 1.77) : 0);
    if (t > 3.61) g.use(0);
    g.step(0.02);
  }
  const view = Object.assign(Object.create(FrostView.prototype), {
    game: g,
    scene: new T.Scene(),
    camera: new T.PerspectiveCamera(49.5, 1680 / 944, 0.093, 184),
    units: new Map(),
    quality: "fine",
    treads: { contact() {} },
    w: 1680,
    h: 944,
    t: 6.74,
    frozen: { index: 0, all: [g.h] },
  });
  const actor = (view.hero = view.forgeKnight(g.s.equip));
  view.scene.add(actor);
  actor.userData.pose(FrostFencing.pose(g), view.t, g);
  view.poseUnits();
  view.scene.updateMatrixWorld(true);
  S.act(view, "reset");
  gate(view, actor, "thrust");
  // Cast at the full render geometry, including loose cloaks. Test
  // actual sight lines independently of the candidate samples.
  const obstacles = [];
  for (const rig of view.units.values()) {
    if (!rig.visible) continue;
    obstacles.push(rig.userData.hitSurface.draw);
    rig.traverseVisible((o) => {
      if (o.isMesh && o.userData.fly) obstacles.push(o);
    });
  }
  const ray = new T.Raycaster(),
    eye = view.camera.position;
  const surface = actor.userData.hitSurface,
    position = surface.geom.attributes.position;
  const anchors = { head: [], blade: [], chest: [] };
  let reach = 0;
  for (const part of surface.parts) {
    let key = part.garment === 4 ? "head" : part.garment === 1 ? "chest" : null;
    for (let o = part.joint; o; o = o.parent) if (o === actor.userData.hilt) key = "blade";
    if (!key) continue;
    for (let j = part.offset; j < part.offset + part.p.length; j += 3) {
      const index = j / 3;
      anchors[key].push(index);
      if (key === "blade")
        reach = Math.max(
          reach,
          v
            .fromBufferAttribute(position, index)
            .applyMatrix4(surface.draw.matrixWorld)
            .distanceTo(actor.position),
        );
    }
  }
  ensure(reach > 3.75 && obstacles.length >= 3, "missing outstretched point or hostile line " + reach);
  for (const [key, vertices] of Object.entries(anchors)) {
    const n = 18;
    let clear = 0;
    ensure(vertices.length >= n, key);
    for (let j = 0; j < n; j++) {
      const k = vertices[Math.floor(((j + 0.5) * vertices.length) / n)];
      v.fromBufferAttribute(position, k).applyMatrix4(surface.draw.matrixWorld).sub(eye);
      ray.far = v.length() - 0.012;
      ray.set(eye, v.normalize());
      if (!ray.intersectObjects(obstacles, false).length) clear++;
    }
    sum[key] = clear;
    ensure(clear >= (key === "blade" ? 10 : 15), "blocked thrust " + key + " " + clear);
  }
  Art.release(view.scene);
  sum.maximumYaw = Math.round((sum.maximumYaw * 180) / Math.PI);
  return sum;
}
inspect(verify, "Verified the frozen field lens and solo camera").catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
