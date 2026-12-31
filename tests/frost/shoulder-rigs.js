"use strict";
// Project the actual articulated meshes at the opening of a fight.
// This test exercises both camera motion and visibility without WebGL.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE,
    C = FrostChase,
    P = FrostPursuit;
  const dt = 1 / 40,
    width = 384,
    height = 216;
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  function camera(game, zoom, desktopWidth = 1536) {
    const scene = new T.Scene();
    scene.fog = new T.Fog(0, 9, 50);
    const view = Object.assign(Object.create(FrostView.prototype), {
      game,
      scene,
      camera: new T.PerspectiveCamera(49.5, width / height, 0.093, 184),
      cast: new T.Raycaster(),
      floor: new T.Plane(new T.Vector3(0, 1, 0), 0),
      w: desktopWidth,
      h: (desktopWidth * height) / width,
      t: 0,
      focus: { x: 0, z: 0 },
      chase: { ...C.state(), trim: { update() {} }, sky: { userData: { advance() {} } } },
      lens3: { zoom },
      quality: "fine",
      feedback: 1,
      units: new Map(),
      fx: [],
      text: [],
      impactId: 0,
      elapsed: 0,
      freeAt: 0,
      hold: 0,
      pc: FrostPC.fresh(),
    });
    P.step(view, 0);
    return view;
  }

  // Render separate depth buffers. Count a weapon pixel only when it
  // would have been visible past the enemy's own armour and shield.
  function silhouette(actor, camera) {
    const depth = new Float32Array(width * height).fill(Infinity);
    const region = new Uint8Array(depth.length);
    const surface = actor.userData.hitSurface;
    const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const tri = new T.Triangle(),
      sample = new T.Vector3(),
      weights = new T.Vector3();
    actor.traverseVisible((mesh) => {
      if (!mesh.isMesh || mesh.material.transparent) return;
      const body = mesh === surface.draw;
      const geometry = body ? surface.geom : mesh.geometry;
      const matrix = new T.Matrix4().multiplyMatrices(vp, mesh.matrixWorld);
      const p = geometry.attributes.position,
        indices = geometry.index.array;
      const projected = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        sample.fromBufferAttribute(p, i).applyMatrix4(matrix);
        projected[i * 3] = (sample.x + 1) * width * 0.5 - 0.5;
        projected[i * 3 + 1] = (1 - sample.y) * height * 0.5 - 0.5;
        projected[i * 3 + 2] = sample.z;
      }
      const groups = body ? surface.parts : [{ indexStart: 0, indexCount: indices.length }];
      for (const part of groups) {
        const label = part.region;
        const id = label === "头部" ? 1 : label === "胸甲" || label === "躯干" ? 2 : label === "兵刃" ? 3 : 0;
        for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
          const a = indices[i] * 3,
            b = indices[i + 1] * 3,
            c = indices[i + 2] * 3;
          tri.a.set(projected[a], projected[a + 1], 0);
          tri.b.set(projected[b], projected[b + 1], 0);
          tri.c.set(projected[c], projected[c + 1], 0);
          const x0 = Math.max(0, Math.ceil(Math.min(tri.a.x, tri.b.x, tri.c.x)));
          const x1 = Math.min(width - 1, Math.floor(Math.max(tri.a.x, tri.b.x, tri.c.x)));
          if (x1 < x0) continue;
          const y0 = Math.max(0, Math.ceil(Math.min(tri.a.y, tri.b.y, tri.c.y)));
          const y1 = Math.min(height - 1, Math.floor(Math.max(tri.a.y, tri.b.y, tri.c.y)));
          for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) {
              if (!tri.getBarycoord(sample.set(x, y, 0), weights)) continue;
              if (Math.min(weights.x, weights.y, weights.z) < 0) continue;
              const z =
                projected[a + 2] * weights.x + projected[b + 2] * weights.y + projected[c + 2] * weights.z;
              const at = y * width + x;
              if (z < depth[at]) {
                depth[at] = z;
                region[at] = id;
              }
            }
        }
      }
    });
    return { depth, region };
  }
  function coverage(view, opponent) {
    const hero = silhouette(view.hero, view.camera);
    const foe = silhouette(opponent, view.camera);
    const seen = [0, 0, 0, 0],
      hidden = [0, 0, 0, 0];
    for (let i = 0; i < foe.depth.length; i++) {
      const id = foe.region[i];
      if (!id) continue;
      seen[id]++;
      if (hero.depth[i] < foe.depth[i]) hidden[id]++;
    }
    const all = (counts) => counts[1] + counts[2] + counts[3];
    check(seen[1] && seen[2] && seen[3], "missing opponent or weapon");
    return { fraction: all(hidden) / all(seen), blade: hidden[3] / seen[3] };
  }

  function approach(zone, zoom) {
    const save = Frost.initial(0);
    save.wins.fill(1);
    let view;
    const game = new Frost.World(
      save,
      (event, data) => {
        if (event === "contact") FrostFX.contact.event(view, event, data);
      },
      Art.random(32669),
    );
    check(game.enter(zone, 1), "cannot enter court " + zone);
    view = camera(game, zoom);
    const m = view.chase,
      enemy = m.follow;
    view.hero = view.forgeKnight(save.equip);
    const opponent = Art.warrior(enemy.kind, zone, [], false, null, { elite: enemy.elite });
    view.scene.add(view.hero, opponent);
    view.units.set(enemy, opponent);
    let peak = 0,
      acceleration = 0,
      speed = 0,
      blade = null;
    for (let tick = 1; tick <= 74; tick++) {
      if (tick === 15) game.click(enemy);
      game.step(dt);
      view.t = game.time;
      const azimuth = m.azimuth;
      const lock = game.lock;
      P.step(view, dt);
      check(lock === game.lock && enemy === m.follow, "camera switched attack target");
      const turn = C.wrap(m.azimuth - azimuth) / dt;
      acceleration = Math.max(acceleration, Math.abs(turn - speed) / dt);
      speed = turn;
      check(Math.abs(speed) < 1.7 && acceleration < 8, "abrupt opening swing " + zone);
      view.hero.userData.pose(FrostFencing.pose(game), game.time, game);
      opponent.userData.pose(enemy, game.time, game);
      view.scene.updateMatrixWorld(true);
      const impact = game.tally.hits && blade == null;
      if (!impact && ![14, 19, 30, 44, 51, 54, 65].includes(tick)) continue;
      const cover = coverage(view, opponent);
      peak = Math.max(peak, cover.fraction);
      if (impact) blade = cover.blade;
      // Screen-space controls must still point at the same physical spot.
      const target = new T.Vector3(enemy.x, 0, enemy.z).project(view.camera);
      view.cast.setFromCamera(target, view.camera);
      check(Frost.distance(P.pick(view), enemy) < 1e-5, "pick drift");
      const front = C.movement(m, 0, -1);
      const direction = view.camera.getWorldDirection(new T.Vector3());
      check(
        Math.abs(front.x * direction.z - front.z * direction.x) < 1e-6 &&
          front.x * direction.x + front.z * direction.z > 0,
        "keyboard drift",
      );
    }
    check(blade != null && blade < 0.46 && peak < 0.26, "hidden first strike " + [zone, zoom, blade, peak]);
    C.orbit(m, 110, 34);
    const { yaw, pitch } = m;
    for (let tick = 0; tick < 32; tick++) P.step(view, dt);
    check(m.free && m.yaw === yaw && m.pitch === pitch && !m.spin, "automatic turn during free orbit");
    Art.release(view.scene);
    return { zone, zoom, peak, blade, acceleration };
  }

  // A short diagonal step before engaging draws the last two guards
  // across the room. The surviving threat enters from the other side.
  function handoff(zoom, diagonal, desktopWidth) {
    let view;
    const game = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "contact" && p.lethal && !p.defender && !p.boss && Frost.distance(p, game.h) < 4.17) {
          view.chase.lastBlow = {
            time: view.t,
            x: p.x,
            z: p.z,
            angle: p.point?.push ?? p.angle,
            distance: Math.min(1.361, (p.point?.speed ?? 1) * 0.77 + 0.16),
          };
        }
      },
      Art.random(diagonal ? 8 : 4),
    );
    check(game.enter(0, 1), "cannot enter woodline");
    view = camera(game, zoom, desktopWidth);
    if (diagonal) game.direction(0.799, -0.604);
    // Keep space for the boss meter and the F7/F8 strip, which can
    // extend to x=559 on the 960px desktop even at the same aspect.
    const compact = desktopWidth === 960;
    const clear = (boss, height) => {
      const point = new T.Vector3(boss.x, height, boss.z).project(view.camera);
      const x = (1 + point.x) / 2,
        y = (1 - point.y) / 2;
      return point.z < 1 && x > 0.16 && x < (compact ? 0.56 : 0.7) && y > (compact ? 0.18 : 0.13) && y < 0.7;
    };
    let frames = 0,
      visible = 0,
      speed = 0;
    for (let tick = 1; tick < 1250 && frames < 20; tick++) {
      if (tick === (diagonal ? 27 : 1)) check(FrostAutoBattle.start(game), "cannot engage");
      FrostAutoBattle.step(game);
      game.step(dt);
      game.advance(game.s.time + 25);
      view.t += dt;
      const saved = view.chase.azimuth;
      P.step(view, dt);
      speed = Math.max(speed, Math.abs(C.wrap(view.chase.azimuth - saved)) / dt);
      const boss = game.enemies.find((e) => e.hp > 0 && e.kind === 2);
      if (!boss) continue;
      if (clear(boss, 3.48) && clear(boss, 2.43)) visible++;
      frames++;
    }
    check(frames === 20 && visible >= 16, "boss lost behind HUD " + [desktopWidth, diagonal, zoom, visible]);
    check(speed < 4.3, "excessive turn during retarget " + speed);
    Art.release(view.scene);
    return { desktopWidth, zoom, diagonal, visible, speed };
  }
  // Moving diagonally before an attack reverses the follow arm. Selecting
  // a caster instead can reverse the look direction without moving the arm.
  // Check the motion the player sees as well as the camera's world orbit.
  function redirect(hz, sidestep) {
    const game = new Frost.World(Frost.initial(0), () => {}, Art.random(32669));
    check(game.enter(0, 1), "cannot redirect");
    const view = camera(game, 1.55),
      m = view.chase;
    const target = sidestep ? m.follow : game.enemies.find((e) => e.kind === 1);
    const start = Math.floor(hz * 0.35) + 1,
      order = sidestep ? Math.floor(hz * 0.8) + 1 : start;
    let spin = 0,
      pan = 0;
    for (let tick = 1; tick <= 2 * hz; tick++) {
      if (sidestep && tick === start) game.direction(-0.67, -0.72);
      if (tick === order) {
        game.direction(0, 0);
        game.click(target);
      }
      game.step(1 / hz);
      view.t = game.time;
      const { azimuth, yaw } = m;
      P.step(view, 1 / hz);
      const orbit = C.wrap(m.yaw - yaw) * hz,
        turn = C.wrap(m.azimuth - azimuth) * hz;
      check(Math.abs(orbit - spin) * hz < 34 && Math.abs(turn - pan) * hz < 53, "abrupt retarget " + hz);
      spin = orbit;
      pan = turn;
    }
    check(game.tally.hits, "attack missed during camera turn");
    Art.release(view.scene);
  }
  for (const hz of [24, 40, 60, 144]) {
    redirect(hz, false);
    redirect(hz, true);
  }

  const approaches = [],
    handoffs = [];
  for (const zoom of [1, 1.55]) {
    for (const zone of [0, 1, 2]) approaches.push(approach(zone, zoom));
    for (const w of [960, 1536])
      for (const diagonal of [false, true]) handoffs.push(handoff(zoom, diagonal, w));
  }
  return { approaches, handoffs };
}

desktop(
  "shoulder",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    const { approaches, handoffs } = await page.evaluate(inspect);
    check();
    console.table(approaches);
    console.table(handoffs);
    console.log("PASS first strike, shoulder clearance, handoff and manual orbit");
  },
  { rig: true },
).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
