"use strict";
// CPU inspection of the same articulated meshes and shot paths the player
// sees. Use --source for the worktree, otherwise load the released files.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const files = require("../../scripts/build-frost");
const manifest = require("../../scripts/verify-frost-manifest");
async function inspect() {
  await Art.ready();
  const T = THREE,
    B = FrostBoarding,
    S = FrostBoardSteel,
    D = FrostBoardPath;
  const V = (...p) => new T.Vector3(...p);
  const verify = (ok, why) => {
    if (!ok) throw Error("Boarding: " + why);
  };
  const camera = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 105);
  camera.position.set(0, 19, 23);
  camera.lookAt(0, 0.77, 0);
  camera.updateMatrixWorld();
  const report = {
    actors: [],
    frames: 0,
    tips: 0,
    muzzles: 0,
    pauses: 0,
    rounds: 0,
    mask: 0,
    cameras: 0,
    portraits: 0,
    links: 0,
    moves: [],
    voices: 0,
    peak: 0,
    drift: 0,
    floor: 5,
    bones: 0,
  };
  const advance = (view, dt) => {
    view.t += dt;
    for (const f of view.fx) {
      f.age += dt;
      if (f.age >= f.life) Art.release(f.o);
      else f.draw(f.age / f.life);
    }
    view.fx = view.fx.filter((v) => v.age < v.life);
  };
  const near = (p, q) => {
    report.drift = Math.max(report.drift, p.distanceTo(q));
    verify(report.drift < 0.00001, "socket drift " + report.drift);
  };
  const arms = [0, 1].map((role) => {
    const actor = Art.contours.actor(() => Art.boarding.create(role)),
      u = actor.userData;
    const surfaces = [u.hitSurface, u.officer.gear.root.userData.hitSurface];
    const count = surfaces.reduce((n, s) => n + s.geom.attributes.position.count, 0);
    verify(count > 12000 && count < 56000, "unreasonable vertex count " + count);
    verify(
      u.plates.size === 3 && u.officer.arms.length === 2 && u.officer.legs.length === 2,
      "missing pins or limbs",
    );
    const f = u.hitSurface.geom.attributes.finish;
    const seen = new Set();
    for (const part of u.hitSurface.parts) {
      const resolved = u.covering({ part, match: part.offset }, {});
      seen.add(resolved.material);
      verify(resolved.elastic === FrostPhysics.surfaces[resolved.material][0], "mislabelled contact");
      if (f.getX(part.offset / 3) === -1) verify(resolved.material === "hide", "metal skin");
    }
    for (const m of ["hide", "cloth", "plate", "leather", "bronze"]) verify(seen.has(m), "missing " + m);
    report.actors.push(count);
    return { actor, u, surfaces };
  });
  function stance(rig) {
    const k = rig.u.officer;
    for (const link of [...k.arms, ...k.legs]) {
      const arm = !!link.grip;
      const upper = link.upper.position.distanceTo(link.lower.position);
      const lower = link.lower.position.distanceTo((link.grip || link.foot).position);
      report.bones = Math.max(
        report.bones,
        Math.abs(upper - (arm ? 0.388 : 0.452)),
        Math.abs(lower - (arm ? 0.401 : 0.471)),
      );
      verify(report.bones < 0.000001, "stretched knee or elbow");
    }
    for (const { geom } of rig.surfaces) {
      const p = geom.attributes.position.array;
      for (let j = 0; j < p.length; j += 3) {
        verify(Number.isFinite(p[j] + p[j + 1] + p[j + 2]), "invalid limb");
        report.floor = Math.min(report.floor, p[j + 1]);
      }
    }
    report.frames++;
  }
  const array = (g) => g.attributes.position.array;
  // Test the actual animated vertex positions under the F3 perspective,
  // including the head of a raised anchor and the officer's heels.
  function officerPortrait(g, e, rig) {
    const k = rig.u.officer;
    const endpoint = V().setFromMatrixPosition(k.gear.kit.tool.matrixWorld);
    const units = new Map([[e, rig.actor]]);
    const other = e === g.boarding.gunner ? g.boarding.captain : g.boarding.gunner;
    verify(!Art.boarding.foreground({ units }, e).length, "officer blocked his own portrait");
    const iron = Art.boarding.foreground({ units }, other);
    verify(iron.length === (e.boarder ? 2 : 5), "untracked weapon in officer portrait");
    verify(S.distance(iron[0], endpoint) < 1e-6, "obstruction detached from hook");
    if (!e.boarder) {
      for (const [i, tooth] of k.gear.kit.wings.entries()) {
        const tip = V((i ? 1 : -1) * 0.398, 0, -0.282).applyMatrix4(tooth.matrixWorld);
        verify(S.distance(iron[i + 1], tip) < 1e-6, "folded fluke outside mask");
      }
    }
    const frames = Math.hypot(endpoint.x - e.x, endpoint.z - e.z) <= 3.147 ? rig.surfaces : [rig.surfaces[0]];
    for (const [w, h] of [
      [960, 600],
      [1680, 720],
      [1280, 960],
    ]) {
      const fov = Math.max(49.5, Math.min(71, (65 * h) / w));
      const camera = new T.PerspectiveCamera(fov, w / h, 0.093, 184);
      const view = { camera, w, h, game: g, units };
      const profile = FrostChase.framing(g, e);
      const p = { x: e.x, y: profile.centre, z: e.z, radius: 5.27 * profile.radius };
      Object.assign(p, FrostChase.portrait(g, e, e.angle - 0.62, p.radius, p.y));
      if (!report.portraits) {
        // A tilted pole can reach the officer's face even when the
        // wielder stands off camera. Include the tip and the counterweight.
        const hero = new T.Group(), hilt = new T.Group();
        hero.add(hilt);
        hero.rotation.y = 0.72;
        hilt.position.set(0.28, 1.45, 0.47);
        hilt.rotation.z = -0.55;
        hero.updateMatrixWorld(true);
        hero.userData.hilt = hilt;
        const parts = [{ joint: hilt, p: new Float32Array([-0.17, -0.45, -0.06, 0.17, 2.45, 0.06]) }];
        hero.userData.hitSurface = { parts };
        const shaft = Art.boarding.foreground({ units, hero }, e).slice(1);
        for (let i = 0; i <= 32; i++) {
          const spot = V(0, -0.45 + (2.9 * i) / 32, 0).applyMatrix4(hilt.matrixWorld);
          verify(shaft.some((b) => S.distance(b, spot) <= b.w && spot.y <= b.h), "hero shaft gap");
        }
        hilt.scale.setScalar(0.01);
        verify(Art.boarding.foreground({ units, hero }, e).length === 1, "hidden shaft occludes officer");
        // Put a vertical obstruction between the initial lens and the
        // officer. Manual orbit remains unrestricted after the reset.
        const x = e.x + Math.sin(p.yaw) * 1.83;
        const z = e.z + Math.cos(p.yaw) * 1.83;
        const free = FrostChase.portrait(g, e, e.angle - 0.62, p.radius, p.y, undefined, [
          { x, z, w: 0.54, h: 4.7 },
        ]);
        verify(Math.abs(FrostChase.wrap(free.yaw - p.yaw)) > 0.42, "aimed through the anchor");
      }
      Art.boarding.portrait(view, e, p);
      const r = p.radius * Math.cos(p.pitch);
      camera.position.set(
        p.x + r * Math.sin(p.yaw),
        p.y + p.radius * Math.sin(p.pitch),
        p.z + r * Math.cos(p.yaw),
      );
      camera.lookAt(p.x, p.y, p.z);
      camera.updateMatrixWorld();
      const mat = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const v = V();
      let low = Infinity,
        high = -Infinity,
        edge = 0;
      for (const sf of frames) {
        const m = new T.Matrix4().multiplyMatrices(mat, sf.draw.matrixWorld);
        const a = sf.geom.attributes.position.array;
        for (let j = 0; j < a.length; j += 3) {
          v.fromArray(a, j).applyMatrix4(m);
          low = Math.min(low, v.y);
          high = Math.max(high, v.y);
          edge = Math.max(edge, Math.abs(v.x));
        }
      }
      verify(
        high < 0.915 && low > -1 + 212 / h && edge < 0.91,
        "portrait clipped " + [e.name, high, low, edge, p.radius],
      );
      verify(p.radius < 9.72, "portrait too remote");
      report.portraits++;
    }
  }
  function inspectStill(rig) {
    const coat = rig.actor.getObjectByName(rig.u.officer.mate ? "肩巾" : "双尾披风");
    const list = [...rig.surfaces.map((s) => s.geom), coat.geometry];
    const before = list.map((g) => array(g).slice());
    const restore = Art.studioSurface(rig.actor);
    rig.u.hitSurface.repose();
    for (const [i, g] of list.entries())
      verify(
        array(g).every((v, j) => v === before[i][j]),
        "F3 advanced " + i,
      );
    restore();
    report.pauses++;
  }
  // Run the public camera paths without allocating a renderer. Projection
  // and mouse coordinates use CSS pixels at any device pixel ratio.
  function framing() {
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.5,
    );
    Object.assign(g, { zone: 2, rank: 1, intro: 0, wave: 3 });
    const { captain, gunner, guns } = B.begin(g);
    Object.assign(gunner, guns[0].stand);
    const start = S.snap(g.h),
      cap = S.snap(captain);
    const sky = new T.Group();
    sky.userData.advance = () => {};
    const view = Object.assign(Object.create(FrostView.prototype), {
      game: g,
      focus: { x: 0, z: 0 },
      t: 0,
      cast: new T.Raycaster(),
      floor: new T.Plane(V(0, 1, 0), 0),
      scene: { fog: {} },
    });
    const railX = D.edge.x - D.reach,
      railZ = D.edge.z - D.reach;
    const positions = [
      [0, 0],
      [-railX, 0],
      [railX, 0],
      [0, -railZ],
      [0, railZ],
      [-railX, -railZ],
      [railX, railZ],
      [-railX, railZ],
      [railX, -railZ],
    ];
    g.sight = captain;
    for (const [w, h] of [
      [960, 600],
      [1024, 768],
      [1152, 720],
      [1280, 720],
      [1280, 1024],
      [1440, 900],
      [1920, 1080],
      [2560, 1080],
      [3440, 1440],
      [3840, 2160],
    ]) {
      Object.assign(view, { w, h });
      const top = Math.min(133, Math.max(110, 0.069 * h + 64));
      const bottom = h - Math.min(163, Math.max(137, 0.041 * w + 92));
      const flank = w - (w <= 1040 || h <= 700 ? 283 : 338);
      for (const [x, z] of positions) {
        const entry = x === 0 && z === 0;
        Object.assign(g.h, entry ? start : { x, z });
        Object.assign(captain, entry ? cap : D.fit(x * 0.687, z * 0.687, D.officers[0][0]));
        for (const close of [false, true])
          for (const zoom of close ? [0.62, 1, 1.55] : [0.7, 1, 1.5]) {
            const cam = (view.camera = close
              ? new T.PerspectiveCamera(49.5, w / h, 0.05, 143)
              : new T.OrthographicCamera(-10, 10, 7, -7, 0.05, 143));
            view.chase = close ? Object.assign(FrostChase.state(), { sky, trim: { update() {} } }) : null;
            g.s.zoom = zoom;
            view.lens3 = { zoom };
            view.cameraStep(1);
            const at = [w, h, x, z, close, zoom];
            const [fx, fy] = view.project(g.h, 0);
            const [cx, cy] = view.project(captain, 2.553);
            const [mx, my] = view.project(gunner, 1.858);
            verify(
              fy + 7 < bottom && fx > w * 0.239 && fx < w * 0.757,
              "hero below controls " + [...at, fx, fy, bottom],
            );
            if (close || zoom === 1 || !entry) {
              verify(
                cy > top && cy < bottom && cx > 0 && cx < flank,
                "obscured hat " + [...at, cx, cy, top, flank],
              );
              if (entry) verify(my > top && mx + 12 < flank, "officer under camera " + [...at, mx, my]);
            }
            const foot = view.point(fx, fy);
            verify(S.distance(g.h, foot) < 1e-6, "mouse ray drift " + at);
            if (!close) {
              verify(Math.max(Math.abs(view.focus.x), Math.abs(view.focus.z)) < 12.1, "outside cached deck");
            } else {
              const d = cam.getWorldDirection(V());
              d.y = 0;
              d.normalize();
              const walk = FrostChase.movement(view.chase, 0, -1);
              verify(S.distance(d, walk) < 1e-6, "camera steering drift " + at);
              const before = cam.matrixWorld.clone();
              view.cameraStep(0);
              verify(before.equals(cam.matrixWorld), "stationary camera advanced");
              if (entry && zoom === 1) {
                FrostChase.orbit(view.chase, 347, -43);
                view.cameraStep(2);
                const pose = FrostChase.pose(view.chase, view.focus);
                verify(
                  cam.position.distanceTo(V(pose.x, pose.y, pose.z)) < 1e-7,
                  "perspective pull persisted into free orbit",
                );
                const aim = V(pose.tx, pose.ty, pose.tz).sub(cam.position).normalize();
                verify(
                  cam.getWorldDirection(V()).distanceTo(aim) < 1e-7,
                  "free orbit bearing was overridden",
                );
              }
            }
            report.cameras++;
          }
      }
    }
    // A new encounter in the same region has no deck fittings.
    g.boarding = null;
    g.sight = { kind: 0, x: 1, z: 3, hp: 10 };
    g.enemies = [g.sight];
    view.chase = Object.assign(FrostChase.state(), { sky, trim: { update() {} } });
    view.cameraStep(1);
    const p = FrostChase.pose(view.chase, g.h);
    verify(
      !view.chase.deckLens && view.camera.position.equals(V(p.x, p.y, p.z)),
      "off-deck steering changed",
    );
  }
  framing();
  function obstruction(view, terrain, deck) {
    const cam = new T.PerspectiveCamera(49, 1.6, 0.06, 155);
    const point = (x, z, tx, tz, y = 3) => {
      cam.position.set(x, y, z);
      cam.lookAt(tx, 1, tz);
      cam.updateMatrixWorld();
      deck.mask(cam, { x: tx, z: tz });
      report.mask++;
    };
    point(0.54, 5, 0.54, -2);
    verify(!deck.spar.visible, "uncut mast");
    point(6, 3, 5, 0);
    verify(deck.spar.visible, "mast not restored");
    const boat = terrain.userData.mooredBoat;
    point(-16, 6.66, -2, 6.66);
    verify(!boat.visible, "player ship occludes lens");
    point(4, 0, 4, -2);
    verify(boat.visible, "ship not restored");
    verify(view.gl.shadowMap.needsUpdate, "stale shadow");
    const hero = view.game.h,
      { x, z } = hero;
    Object.assign(hero, { x: 0.54, z: -3 });
    view.gl.shadowMap.needsUpdate = false;
    point(0.54, 6, 6, 5);
    verify(deck.spar.visible && !view.gl.shadowMap.needsUpdate, "offscreen actor removed rigging");
    hero.x = -0.562;
    point(-0.562, 6, -0.562, -3, 7.245);
    verify(!deck.spar.visible && view.gl.shadowMap.needsUpdate, "pulley over subject's face");
    hero.x = -1.786;
    point(-1.786, 6, -1.786, -3, 7.245);
    verify(deck.spar.visible, "yard cut outside its reach");
    hero.x = 0.54;
    const overhead = new T.OrthographicCamera(-5, 5, 5, -5, 0.05, 100);
    overhead.position.set(0.54, 9, 6);
    overhead.lookAt(0.54, 1, -3);
    overhead.updateMatrixWorld();
    deck.mask(overhead, hero);
    verify(!deck.spar.visible, "overhead sight line");
    cam.position.set(0.54, 8, -3);
    verify(!Art.boarding.blocks(cam, hero, 0.54, -3, 0.81, 1.21, 6.847, 7.18), "mast cut above its top");
    report.mask += 2;
    Object.assign(hero, { x, z });
  }
  function launch(id, variation) {
    const role = Number(id === "load" || id === "prick"),
      fx = [],
      keys = [],
      pc = FrostPC.fresh();
    verify(FrostPC.assign(pc, 6, "Digit9"), "guard rebind");
    const view = {
      scene: new T.Scene(),
      camera,
      fx,
      t: 0,
      feedback: variation === "quiet" ? 0 : 2,
      gl: { shadowMap: { needsUpdate: false } },
      timed(o, life, draw) {
        this.scene.add(o);
        this.fx.push({ o, life, draw, age: 0 });
      },
    };
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type !== "boarding") return;
        FrostFX.boarding.event(view, p);
        FrostFX.boarding.message(p, (line) => keys.push(line), FrostPC.hot(pc, 6));
      },
      () => 0.5,
    );
    Object.assign(g, { zone: 2, rank: id === "hook" && variation === "quiet" ? 2 : 1, intro: 0, wave: 3 });
    const b = B.begin(g),
      actor = role ? b.gunner : b.captain,
      s = B.read(actor);
    const rig = arms[role],
      weapon = rig.u.officer.gear.kit;
    view.game = g;
    const set = (p, x, z) => Object.assign(p, { x, z });
    set(b.captain, -1.8, -7.2);
    set(g.h, -1.8, -0.75);
    Object.assign(b.gunner, b.guns[0].stand);
    if (id === "sweep" || id === "butt") {
      set(b.captain, 0, -7.2);
      set(g.h, 0, -4.59);
    }
    if (id === "winch" || variation === "snag") {
      set(b.captain, 0.54, -7.5);
      set(g.h, 0.54, variation === "snag" ? 3.23 : -4.063);
    }
    if (id === "prick") set(g.h, b.gunner.x - 1.869, b.gunner.z);
    if (variation === "pin") {
      const post = D.posts[0];
      set(b.captain, post.x, post.z - 1.344);
      set(g.h, post.x, post.z + 1.4);
    }
    if (id === "load") set(g.h, 0.74, -4.16);
    for (const e of g.enemies) b.prior.set(e, S.snap(e));
    const lens = id === "load" && variation === "quiet";
    const terrain = lens ? Art.prizeDeck.scene(g) : new T.Group();
    if (lens) view.scene.add(terrain);
    const deck = Art.boarding.deck(view, terrain);
    const lane = view.scene.getObjectByName("出刃与炮线");
    if (lens) obstruction(view, terrain, deck);
    verify(FrostStill.site(g).includes("冻洋") && FrostStill.name(g, actor) === actor.name, "wrong F3 label");
    verify(FrostChase.framing(g, actor).height > 2, "wrong silhouette");
    verify(B.launch(g, s, id), "cannot start " + id);
    let warning = false,
      check = false,
      cleared = false;
    for (let i = 0; i < 244; i++) {
      const dt = 1 / 60;
      const old = FrostTrajectory.snap(g);
      if (variation === "quiet" && id === "hook" && s.a.locked && !cleared) {
        g.moveBy(g.h, -1.831, 0);
        cleared = true;
      }
      g.time += dt;
      B.tick(g, dt, old);
      if (!g.result) g.ai(actor, dt, old);
      advance(view, dt);
      rig.u.pose(actor, g.time, g);
      stance(rig);
      if (!(i % 13)) officerPortrait(g, actor, rig);
      deck.update(g.time, dt);
      if (B.running(s) && !s.a.spent && lane.visible) {
        warning = true;
        const g = lane.geometry;
        verify(g.drawRange.count > 0 && g.drawRange.count <= g.index.count, "cue not drawn");
        const p = g.attributes.position;
        for (let j = 0; j < g.drawRange.count; j += 41) {
          const k = g.index.array[j];
          verify(k < p.count && Number.isFinite(p.getX(k) + p.getY(k) + p.getZ(k)), "nonfinite cue");
        }
      }
      if (s.phase === "wind" && !check && s.a.elapsed > s.a.tell * (id === "sweep" ? 0.37 : 0.57)) {
        if (id === "sweep") {
          const g = lane.geometry;
          const at = g.drawRange.count;
          const before = g.attributes.position.array.slice();
          FrostConditions.freeze(actor, 0.132);
          deck.update(view.t, 0);
          verify(
            lane.visible &&
              g.drawRange.count === at &&
              g.attributes.position.array.every((v, j) => v === before[j]),
            "vanishing or jumping blade while frozen",
          );
        }
        inspectStill(rig);
        check = true;
      }
      if (s.phase === "strike" && s.a.t) {
        const action = s.a;
        const line = S.piston(action, action.at);
        if (action.id === "winch") {
          near(weapon.tool.getWorldPosition(V()), V(action.anchor.x, action.anchor.y, action.anchor.z));
        } else {
          const tip = action.id === "butt" ? weapon.press.head : weapon.tool;
          near(tip.getWorldPosition(V()), V(line.xx, line.y, line.zz));
        }
        if (!report.moves.includes(action.id)) report.moves.push(action.id);
        report.tips++;
      }
      for (const { gun, tube } of deck.guns)
        if (gun.heat > 0.04) {
          const p = S.shot(gun.post, gun.angle, s.a.mark);
          near(tube.localToWorld(V(0, 0, S.muzzle)), V(p.x, p.y, p.z));
          report.muzzles++;
        }
      for (const p of b.rounds) {
        const orb = view.scene.getObjectByName("霜膛铁弹");
        verify(orb.visible, "missing ball");
        near(orb.position, V(p.x, p.y, p.z));
        const [iron, band] = orb.children;
        verify(iron.material.vertexColors && iron.geometry.attributes.color.count > 300, "no forged shot");
        verify(iron.quaternion.angleTo(band.quaternion) < 1e-6, "slipping weld");
        for (const part of [iron, band]) {
          const v = part.geometry.attributes.position;
          let rim = 0;
          for (let j = 0; j < v.count; j++) rim = Math.max(rim, Math.hypot(v.getX(j), v.getY(j), v.getZ(j)));
          verify(rim < p.r + 0.0001 && rim > p.r - 0.006, "misfitted shot");
        }
        report.rounds++;
      }
      if (
        g.result ||
        s.phase === "watch" ||
        s.phase === "drag" ||
        s.phase === "open" ||
        (s.phase === "recover" && !b.rounds.length)
      )
        break;
    }
    verify(check && warning, "missing action " + id);
    if (id === "load")
      verify(
        keys.some((k) => k.includes("9")),
        "wrong guard key",
      );
    if (variation === "quiet") verify(view.fx.length === 0, "particles survived feedback off");
    if (variation === "snag") verify(b.snags === 1 && s.reason === "foul", "expected a caught chain");
    if (variation === "pin") {
      verify(s.a.stop?.cable && s.reason === "foul", "chain did not engage the mast");
      verify(
        keys.some((k) => k.includes("铁索缠柱")),
        "missing chain feedback",
      );
      const trap = s.a.stop,
        centre = D.posts[trap.id],
        chain = rig.actor.getObjectByName("绞索");
      const checkContact = () => {
        const g = chain.geometry,
          a = g.attributes.position;
        let distance = Infinity,
          radius = Infinity;
        for (let i = 0; i < g.drawRange.count; i++) {
          const point = V().fromBufferAttribute(a, g.index.getX(i)).applyMatrix4(chain.matrixWorld);
          const d = S.distance(point, trap);
          distance = Math.min(distance, d);
          radius = Math.min(radius, S.distance(point, centre));
        }
        verify(
          distance < 0.084 && radius >= centre.r - 0.012,
          "cable slipped from its stop " + distance + "/" + radius,
        );
        report.links++;
      };
      checkContact();
      // The coat opens and the feet shift without hauling the
      // pinned chain and the anchor through the spar.
      for (let n = 0; n < 30; n++) {
        actor.x += 0.005;
        actor.z -= 0.005;
        B.ai(g, actor, 1 / 60, FrostTrajectory.snap(g));
        g.time += 1 / 60;
        rig.u.pose(actor, g.time, g);
        checkContact();
      }
      inspectStill(rig);
    }
    // The surviving mate raises his rammer. If defeated first he drops it.
    const survive = variation === "quiet" && role;
    const target = survive ? b.captain : actor;
    target.hp = 0;
    B.down(g, target);
    const rest = { ...actor };
    Art.boarding.surrender(view, rig.actor, actor, rest);
    const last = view.fx.at(-1);
    for (let j = 1; j <= 24; j++) {
      last.draw(j / 24);
      stance(rig);
      B.tick(g, 1 / 18);
      deck.update(g.time, 1 / 18);
    }
    verify(rig.actor.getObjectByName("白旗")?.visible === !!survive || !role, "wrong officer surrender");
    if (b.retreat) {
      const flag = deck.spar.getObjectByName("白旗");
      verify(flag.visible && flag.getWorldPosition(V()).y > D.posts[0].height, "flag did not clear mast");
      verify(!lane.visible && b.finished, "orphan attack or surrender");
    }
    rig.actor.removeFromParent();
    Art.release(view.scene);
  }
  for (const id of ["hook", "sweep", "butt", "prick", "winch", "load"]) launch(id, "active");
  launch("hook", "snag");
  launch("sweep", "pin");
  launch("hook", "quiet");
  launch("load", "quiet");
  for (const id of ["hook", "sweep", "butt", "prick", "recall", "winch"])
    verify(report.moves.includes(id), "untested " + id);
  verify(
    report.rounds > 0 && report.muzzles > 0 && report.floor > -0.017,
    "deck clearance " + JSON.stringify(report),
  );
  for (const r of arms) Art.release(r.actor);
  for (const kind of [
    "hook",
    "sweep",
    "butt",
    "prick",
    "recall",
    "load",
    "winch",
    "fuse",
    "fire",
    "return",
    "burst",
    "sever",
    "colors",
  ]) {
    const c = new OfflineAudioContext(2, 53211, 44100),
      bus = c.createGain();
    bus.connect(c.destination);
    FrostBoardingAudio.play(c, bus, { kind, x: 4, z: 0 }, { x: 0, z: 0 }, camera);
    const sound = await c.startRendering();
    const peak = (i) => sound.getChannelData(i).reduce((n, v) => Math.max(n, Math.abs(v)), 0);
    const left = peak(0),
      right = peak(1);
    verify(right > left && right < 0.8 && left > 0.002, "unbalanced cue " + kind);
    verify(
      sound
        .getChannelData(1)
        .slice(-2050)
        .every((v) => !v),
      "runaway cue " + kind,
    );
    report.peak = Math.max(report.peak, right);
    report.voices++;
  }
  return report;
}
async function run() {
  const pathRoot = path.resolve(__dirname, "../..");
  const source = process.argv.includes("--source");
  const root = source ? pathRoot : path.join(pathRoot, "dist/frost");
  const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
  const links = manifest(read("index.html"), files, read);
  const scripts = links
    .filter((f) => f.endsWith(".js") && f !== "js/frost/play.js")
    .map((f) => '<script src="' + f + '"></script>')
    .join("");
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--disable-gpu", "--disable-software-rasterizer"],
  });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.stack || e.message));
    await p.route("**/*", (r) => {
      const url = new URL(r.request().url()),
        name = url.pathname.slice(1);
      if (url.hostname !== "rigging.invalid") return r.abort();
      if (!name)
        return r.fulfill({
          contentType: "text/html",
          body: '<meta charset="utf-8"><link rel="icon" href="data:,">' + scripts,
        });
      if (!files.includes(name)) return r.abort();
      return r.fulfill({ path: path.join(root, name) });
    });
    await p.goto("http://rigging.invalid/");
    if (errors.length) throw Error(errors[0]);
    const result = await p.evaluate(inspect);
    if (errors.length) throw Error(errors[0]);
    console.log("Verified boarding rigging, telegraphs, contacts, F3 and positional audio", result);
  } finally {
    await browser.close();
  }
}
module.exports = inspect;
if (require.main === module)
  run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
