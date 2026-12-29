"use strict";
// Check the real articulated models in a single isolated WebGL context.
// The same captures provide a comparison sheet for each combat silhouette.
const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs");
const files = require("../../scripts/build-frost");
const root = path.resolve(__dirname, "../..");
const out = path.join(root, "artifacts/frost/desktop");
async function render() {
  await Art.ready();
  const T = THREE,
    W = 408,
    H = 328;
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(W, H);
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xc9e1ff, 0xaa876f, 1.58));
  for (const [color, power, x, y, z] of [
    [0xffdaa6, 2.49, 6, 10, 6],
    [0x88cfff, 2.59, -4, 3, -6],
    [0xbcccff, 0.79, -4, 1, 6],
  ]) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const ensure = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const unit = {
    hp: 1,
    max: 1,
    x: 0,
    z: 0,
    walk: 0,
    angle: 0,
    cast: 0,
    combo: 0,
    swing: 0,
    dash: 0,
    flash: 0,
  };
  const strike = (sign, force = 1) => ({
    life: 0.76,
    span: 1,
    hit: { force, side: sign * 0.82, forward: -0.63, yaw: sign * 0.75, school: 0 },
  });
  const poses = [
    {},
    { reaction: strike(-1) },
    { reaction: strike(1) },
    { reaction: strike(1, 1.32), stun: 0.34, staggered: 0.34, breach: 1.08, dents: 2, firstBreak: 1 },
    { fall: 0.58, dents: 3, firstBreak: 1 },
  ];
  const at = (k) => Art.motion.stagger({ breach: 1, staggered: k });
  ensure(
    at(0.51) < 0.25 && at(0.32) > 0.94 && at(0.02) < 0.2 && at(0) < 0.2,
    "guard break must release before the next windup",
  );
  ensure(!Art.motion.stagger({ breach: 1, staggered: 0.34, fall: 0.38 }), "dead actor cannot brace");
  const skins = new Set();
  const totals = { actors: 0, poses: 0, peak: 0, frames: 0 };
  // Project every vertex in the same camera space. Reuse these extents
  // across a whole row so an impact never appears bigger due to zoom.
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  eye.position.set(19, 10, 32);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  const point = new T.Vector3(),
    transform = new T.Matrix4();
  function inspect(name, model) {
    const targets = [];
    model.traverse((o) => {
      const a = o.geometry?.attributes;
      // The studio dragon has independent material meshes for its
      // membranes and scales. Other actors merge their moving parts.
      if (o.isMesh && (a?.finish || (name === "sea" && a?.normal && a?.position))) targets.push(o);
    });
    ensure(targets.length > 0, name + " has no skin");
    const count = targets.reduce(
      (n, o) => n + (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3,
      0,
    );
    totals.actors++;
    totals.peak = Math.max(count, totals.peak);
    ensure(count < 125000, name + " excessive triangles " + count);
    const bounds = new T.Box3(),
      signals = [];
    for (const pose of poses) {
      model.userData.pose({ ...unit, ...pose }, 0.63);
      model.updateMatrixWorld(true);
      const actor = model.position;
      ensure(Math.abs(actor.x) < 0.2 && Math.abs(actor.z) < 0.2, name + " moved the actor origin");
      let signal = 0;
      for (const mesh of targets) {
        transform.multiplyMatrices(eye.matrixWorldInverse, mesh.matrixWorld);
        const a = mesh.geometry.attributes;
        const { position: p, finish } = a;
        for (const group of Object.values(a)) {
          ensure(group.count === p.count && group.array.every(Number.isFinite), name + " invalid attribute");
        }
        for (let i = 0; i < p.count; i++) {
          point.fromBufferAttribute(p, i);
          if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, point);
          point.applyMatrix4(transform);
          bounds.expandByPoint(point);
          if (finish && signals.length === 0) skins.add(finish.getX(i));
          if (i % 19 === 0) signal += point.x * (i % 11) + point.y * (i % 17);
        }
      }
      ensure(Number.isFinite(signal) && !bounds.isEmpty(), name + " pose missing");
      signals.push(signal);
      totals.poses++;
    }
    ensure(
      Math.abs(signals[0] - signals[3]) > 0.1 &&
        Math.abs(signals[1] - signals[2]) > 0.1 &&
        Math.abs(signals[3] - signals[4]) > 0.1,
      name + " lost hit direction, brace or fall",
    );
    return bounds;
  }
  function draw() {
    gl.render(scene, eye);
    totals.frames++;
    ensure(gl.info.render.calls > 0 && gl.info.render.triangles > 30, "no geometry submitted");
    const ctx = gl.getContext();
    ensure(!ctx.isContextLost() && ctx.getError() === ctx.NO_ERROR, "WebGL error");
  }
  function take(name, model) {
    const box = inspect(name, model);
    const mid = box.getCenter(new T.Vector3()),
      span = box.getSize(new T.Vector3());
    const scale = 0.556 * Math.max(span.y, (span.x * H) / W);
    eye.left = mid.x - (scale * W) / H;
    eye.right = mid.x + (scale * W) / H;
    eye.top = mid.y + scale;
    eye.bottom = mid.y - scale;
    eye.updateProjectionMatrix();
    scene.add(model);
  }

  const frames = [];
  Art.configure(false);
  for (const coast of [false, true, "wreck", "delve"]) {
    const deep = coast === "wreck";
    const descent = coast === "delve";
    const labels = descent
      ? FrostHollows.names
      : deep
        ? FrostWreck.names
        : coast
          ? ["锯足潮蟹", "负雷炮螺", "铸潮巨螯"]
          : FrostWild.beasts.map((e) => e.name);
    const sheet = document.createElement("canvas");
    sheet.width = W * poses.length;
    sheet.height = H * labels.length + 86;
    const ctx = sheet.getContext("2d");
    ctx.fillStyle = "#07141f";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.textAlign = "center";
    ctx.font = "bold 24px serif";
    ctx.fillStyle = "#f8d697";
    ["戒 备", "左 侧 命 中", "右 侧 命 中", "护 甲 破 碎", "倒 地"].forEach((s, i) =>
      ctx.fillText(s, (i + 0.5) * W, 47),
    );
    for (let i = 0; i < labels.length; i++) {
      const model = descent
        ? Art.hollow(i, true)
        : deep
          ? i < 2
            ? Art.reefHunter(i, true)
            : Art.leviathan(i, true)
          : coast
            ? Art.carapace(i, true)
            : Art.creature(i + 1, true);
      take(labels[i], model);
      for (let j = 0; j < poses.length; j++) {
        const pose = poses[j],
          x = j * W,
          y = i * H + 71;
        model.userData.pose({ ...unit, ...pose }, 0.63);
        draw();
        const bg = ctx.createRadialGradient(
          x + W * 0.5,
          y + H * 0.48,
          10,
          x + W * 0.5,
          y + H * 0.51,
          H * 0.79,
        );
        bg.addColorStop(0, "#28415a");
        bg.addColorStop(1, "#091624");
        ctx.fillStyle = bg;
        ctx.fillRect(x + 1, y + 1, W - 2, H - 2);
        ctx.drawImage(gl.domElement, x, y);
        if (!j) {
          ctx.textAlign = "left";
          ctx.font = "20px serif";
          ctx.fillStyle = "#ffdf9a";
          ctx.fillText(labels[i], x + 19, y + 35);
        }
      }
      Art.release(model);
    }
    frames.push({
      name: descent ? "rigs-delve" : deep ? "rigs-wreck" : coast ? "rigs-tide" : "rigs-forest",
      data: sheet.toDataURL().split(",")[1],
    });
  }
  // Exercise all thirteen moves at the actual map scale, including
  // the clipped chain, moving edge and a full fan of moving shots.
  function checkDischarge(g, foe, actor, o) {
    const pool = new T.Scene();
    const camera = new T.OrthographicCamera(-8, 8, 6, -6, 0.01, 96);
    camera.position.set(foe.x, 14, foe.z + 8);
    camera.lookAt(foe.x, 0, foe.z);
    const timed = [];
    const v = {
      game: g,
      t: 1,
      scene: pool,
      units: new Map([[foe, actor]]),
      barrage: new Map(),
      timed(m, t, fn) {
        pool.add(m);
        timed.push(fn);
      },
    };
    g.enemies = [foe];
    FrostFX.phosphor.step(v);
    ensure(v.barrage.size === 1, "missing underport warning " + o.id);
    gl.render(pool, camera);
    const cast = foe.order;
    foe.order = null;
    FrostFX.phosphor.step(v);
    ensure(!v.barrage.size, "stale warning " + o.id);
    o.progress = 0.428;
    FrostFX.discharge.event(v, "hollowCast", o);
    for (const fn of timed) fn(0.281);
    if (o.id !== 0) ensure(timed.length > 0, "missing release " + o.id);
    pool.traverse((node) => {
      if (!node.geometry) return;
      for (const a of Object.values(node.geometry.attributes)) {
        ensure(a.count === node.geometry.attributes.position.count, "incomplete effect " + o.id);
        ensure(a.array.every(Number.isFinite), "invalid shader input " + o.id);
      }
    });
    gl.render(pool, camera);
    ensure(!gl.getContext().getError(), "WebGL on move " + o.id);
    for (const node of [...pool.children]) Art.release(node);
    foe.order = cast;
  }
  function checkHollows() {
    const C = FrostCatacomb,
      H = FrostHollows;
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.338,
    );
    FrostDelve.camp(g);
    const map = g.delve.map;
    const root = map.rooms[C.dock];
    g.h.x = root.x;
    g.h.z = root.z + 2.81;
    const motion = new T.Vector3(),
      where = new T.Vector3();
    const families = [[0], [1], [2], [3, 4, 0, 5], [6, 7, 8], [9, 10, 11, 12]];
    let t = 0;
    for (const [i, ids] of families.entries()) {
      const name = H.names[i];
      const actor = Art.hollow(i, true);
      const a = actor.userData;
      ensure(a.plates?.size === 3, name + " missing breakable mounts");
      const foe = H.unit(g.delve, root, i, root.x, root.z, 0);
      const drawPose = () => {
        a.pose(foe, (t += 1 / 30), g);
        actor.updateMatrixWorld(true);
        const coords = a.hitSurface.geom.attributes.position.array;
        let bottom = 100;
        for (let i = 1; i < coords.length; i += 3) bottom = Math.min(bottom, coords[i] * actor.scale.x);
        ensure(Number.isFinite(bottom), name + " invalid pose");
        return bottom;
      };
      drawPose();
      for (const id of ids) {
        H.begin(g, foe, id);
        const o = foe.order;
        const aim = o.marks[0];
        for (const u of [0.123, 0.514, 0.772, 0.918, 0.998]) {
          o.t = o.max * (1 - u);
          const floor = drawPose();
          ensure(floor > -0.121, name + " " + H.titles[id] + " floor " + floor);
        }
        checkDischarge(g, foe, actor, o);
        if (id === 0) {
          a.grapple.getWorldPosition(where);
          ensure(Math.hypot(where.x - g.h.x, where.z - g.h.z) < 0.033, name + " grapple misses chest");
        }
        if (id === 3) {
          foe.last = o;
          foe.order = null;
          for (let k = 0; k <= 20; k++) {
            const n = k / 20;
            o.progress = n;
            foe.recover = 0.63 - n * 0.292;
            drawPose();
            const yaw = H.blade(aim, n);
            a.emitter.getWorldPosition(where);
            const p = motion.set(aim.x + Math.sin(yaw) * aim.r, where.y, aim.z + Math.cos(yaw) * aim.r);
            ensure(
              p.distanceTo(where) < 0.141 && where.y > 0.905 && where.y < 1.53,
              "sickle at " + n + " missed damage by " + p.distanceTo(where),
            );
          }
        }
        if (id === 1 || id === 9) {
          const { angle, r, limit } = o.flights[0];
          const p = {
            owner: foe,
            x: aim.x,
            z: aim.z,
            vx: 6 * Math.sin(angle),
            vz: 6 * Math.cos(angle),
            flight: { r, left: limit.r, limit },
          };
          const projectile = FrostFX.phosphor.bolt({ units: new Map([[foe, actor]]) }, p);
          projectile.userData.animate(t);
          const actual = a.emitter.getWorldPosition(where);
          projectile.children[0].getWorldPosition(motion);
          ensure(actual.distanceTo(motion) < 0.001, name + " launch detached");
          p.flight.left -= 1.22;
          p.x += 1.22 * Math.sin(angle);
          p.z += 1.22 * Math.cos(angle);
          projectile.userData.animate(t + 0.21);
          projectile.children[0].getWorldPosition(motion);
          ensure(Math.hypot(motion.x - p.x, motion.z - p.z) < 0.001, name + " shot diverged");
          Art.release(projectile);
        }
        if (id === 7) {
          const count = () => a.vents.filter((p) => p.scale.x > 0.05).length;
          ensure(count() === 6, "first phase missing a burner");
          foe.phase = 1;
          drawPose();
          ensure(count() === 8, "second phase missing a burner");
          for (const [j, ray] of H.telegraph(g, foe, 7).marks.entries()) {
            const p = a.vents[j].getWorldPosition(where);
            const along = (p.x - foe.x) * Math.cos(ray.angle) - (p.z - foe.z) * Math.sin(ray.angle);
            ensure(Math.abs(along) < 0.02, "jet left its warning");
          }
        }
        foe.order = foe.last = null;
        foe.recover = 0;
      }
      for (const side of [-1, 1]) {
        Object.assign(foe, { reaction: strike(side), dents: 1, firstBreak: side });
        drawPose();
        ensure(
          !a.plates.get(side).node.visible && a.plates.get(-side).node.visible,
          "wrong shoulder dropped " + i,
        );
      }
      if (a.hilt) a.hilt.scale.setScalar(0.0001);
      foe.hp = 0;
      for (const u of [0.127, 0.286, 0.49, 0.627, 0.711]) {
        foe.fall = u;
        const low = drawPose();
        if (u > 0.513) ensure(low > -0.27 && low < 0.411, name + " fall " + low);
      }
      Art.release(actor);
    }
  }
  checkHollows();
  async function checkUnderportSound() {
    // No media elements or speakers. Compare energy, not a brittle
    // waveform hash: the friction layer is filtered random noise.
    const sampleRate = 32000;
    const run = async (x, sign, cut = false, attack = false) => {
      const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * 1.193), sampleRate);
      const score = FrostMusic.create(ctx),
        source = { x, z: 0 };
      const g = { h: { x: 0, z: 0 }, delve: { floor: 1 } };
      const play = (type, p) => score.underground(g, type, p, [sign, 0, 0]);
      const order = { id: 7, source, max: 1.415, x, z: 0, marks: [source] };
      if (attack) {
        for (let id = 0; id < 13; id++) play("hollowCast", { ...order, id });
        for (const type of ["hollowCrash", "hollowFury", "delveKeep", "trapBurst", "hollowCheck"])
          play(type, source);
        play("tone", 2);
      } else {
        play("hollowWind", order);
        if (cut) play("hollowStop", source);
      }
      const out = await ctx.startRendering();
      return [0, 1].map((i) => {
        const a = out.getChannelData(i);
        let sum = 0;
        for (let k = Math.floor(sampleRate * 0.51); k < a.length; k++) sum += a[k] * a[k];
        ensure(Number.isFinite(sum), "invalid underground sound");
        return Math.sqrt(sum / a.length);
      });
    };
    const [l, r] = await run(6, 1),
      [a, b] = await run(6, -1),
      [muted] = await run(6, -1, true);
    const [far] = await run(30, -1);
    const [level] = await run(0, 1, false, true);
    ensure(l < r * 0.37 && b < a * 0.37 && a > 0.0004, "where is the burner relative to the listener?");
    ensure(muted < a * 0.023, "interrupted burner still winding up");
    ensure(far < a * 0.65 && far > a * 0.017, "incorrect distance attenuation");
    ensure(level > 0.0001 && level < 0.7, "no audible release");
  }
  await checkUnderportSound();
  async function footsteps() {
    const sampleRate = 32000,
      ctx = new OfflineAudioContext(2, sampleRate, sampleRate),
      sound = FrostMusic.create(ctx);
    const camera = new T.PerspectiveCamera(52, 1, 0.02, 70);
    camera.position.set(0, 1.5, -2);
    camera.lookAt(0, 0.4, 0);
    camera.updateMatrixWorld(true);
    const v = { t: 0, camera, scene: new T.Scene(), game: { h: { x: 0, z: 0 }, zone: 2 } };
    const steps = FrostFX.treads.create(v);
    const mesh = steps.mesh;
    let samples = 0;
    v.footSound = (o) => {
      samples++;
      if (samples === 1) sound.foot({ ...o, pan: -0.9 });
    };
    const hero = Art.warrior(-1, -1, Frost.initial(121).equip);
    const pose = (n, zone) => {
      const u = { ...unit, z: -0.08 * n, walk: n / 6, angle: Math.PI };
      v.t = n / 72;
      v.game.h = u;
      v.game.zone = zone;
      hero.userData.pose(u, v.t);
      steps.contact(hero, true);
      steps.contact(hero, true);
      steps.update();
    };
    for (let n = 0; n < 99; n++) pose(n, n < 58 ? 2 : 3);
    ensure(
      samples === hero.userData.footsteps.state.steps && samples > 4,
      "duplicate or missed steps " + samples,
    );
    ensure(mesh.visible && mesh.geometry.drawRange.count > 0, "no foot effects");
    for (const a of Object.values(mesh.geometry.attributes))
      ensure(a.array.every(Number.isFinite), "invalid footprint");
    gl.render(v.scene, camera);
    const out = await ctx.startRendering();
    const energy = [0, 1].map((i) => out.getChannelData(i).reduce((n, p) => n + p * p, 0));
    ensure(energy[0] > 0.001 && energy[0] > energy[1] * 12, "shoe impact missing or not positioned");
    v.t += 7;
    steps.update();
    ensure(!mesh.visible, "footprints never fade");
    Art.release(v.scene);
    Art.release(hero);
  }
  await footsteps();
  // Articulated map objects have the same lifetime as their district.
  // Verify visual interaction and surface attachment with real geometry.
  function checkStreets() {
    const C = FrostCatacomb;
    const g = new Frost.World(
      Frost.initial(1),
      () => {},
      () => 0.6,
    );
    FrostDelve.camp(g);
    const d = g.delve,
      map = d.map;
    const deck = Art.tribute(g);
    const v = {
      game: g,
      monuments: deck,
      impactId: 0,
      fx: [],
      quality: "fine",
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
        scene.add(o);
      },
    };
    const { locations, advance, bump, fixture } = deck.userData;
    let time = 1;
    const tick = (at, dt = 0.077) => {
      advance((time += dt), at, null);
      deck.updateMatrixWorld(true);
      deck.traverseVisible((o) =>
        ensure(o.matrixWorld.elements.every(Number.isFinite), "invalid street actor"),
      );
    };
    const site = (kind) => locations.get(d.stations.find((u) => u.kind === kind).id);
    scene.add(deck);
    const wheel = site("sluice").root.getObjectByName("wheel");
    const cases = [
      ["trade", 0.704],
      ["memoir", 1.034],
      ["prison", 1.354],
      ["font", 0.113],
      ["vault", 0.773],
      ["sluice", 1.394],
    ];
    for (const [kind, height] of cases) {
      const q = site(kind);
      tick(q.site);
      const block = FrostPhysics.obstacle(g, q.site, q.p);
      ensure(block && Math.abs(block.z - q.p.z - 0.758) < 0.004, "collision plane " + kind);
      const p = {
        ...block,
        y: height,
        angle: 0,
        force: 0.906,
        block: true,
        point: { arm: 3, normal: Math.PI },
      };
      ensure(fixture(p) === q.root, "stale furniture lookup " + kind);
      const hit = FrostFX.surface.fixture(v, p);
      ensure(hit.facet && Math.abs(hit.z - q.p.z) < 1.035, "detached fixture " + kind);
      bump(p, time);
      tick(q.site, 0.054);
      ensure(q.power > 0.8, "no impulse " + kind);
      if (kind === "sluice") ensure(wheel.rotation.z > 0.06, "wheel impulse lost");
    }
    ensure(v.fx.length >= 2, "arrows missing on both oak furnishings");
    for (const fx of v.fx) {
      fx.tick(0.14);
      Art.release(fx.o);
    }
    const prisoner = site("prison"),
      human = prisoner.root.getObjectByName("prisoner"),
      gate = prisoner.root.getObjectByName("cage");
    prisoner.site.done = true;
    tick(prisoner.site);
    tick(prisoner.site, 1.174);
    ensure(
      gate.rotation.y < -1.8 && human.visible && human.position.z > 0.813,
      "prisoner exited through a closed door",
    );
    tick(prisoner.site, 1.1);
    ensure(!human.visible && prisoner.root.visible, "lost jail cover");
    const vault = site("vault"),
      lid = vault.root.getObjectByName("lid");
    ensure(Math.abs(lid.rotation.x) < 0.4, "vault opened early");
    vault.site.ambush = true;
    tick(vault.site);
    tick(vault.site, 0.673);
    ensure(lid.rotation.x < -1.6, "ambush did not open vault");
    const book = site("memoir"),
      glyph = site("sanctum");
    book.site.done = true;
    d.codeAt = 3;
    glyph.site.done = true;
    const sluice = site("sluice");
    sluice.site.done = true;
    const port = locations.get(-1),
      hatch = port.root.getObjectByName("portcullis");
    tick(port.site);
    ensure(hatch.visible && fixture(port.p) === port.root, "unopened gate");
    d.sluices = 2;
    C.unlock(map);
    const dock = map.rooms[C.dock];
    tick(dock);
    ensure(!port.root.visible, "distant gate not culled");
    tick(port.site, 2.232);
    ensure(!hatch.visible && fixture(port.p) == null, "gate opened only on screen");
    tick(sluice.site);
    ensure(wheel.rotation.z > 6.17, "sluice stayed closed");
    tick(book.site);
    ensure(book.root.getObjectByName("diary").scale.x <= 0.002, "collected book still glowing");
    tick(glyph.site);
    for (let i = 0; i < 3; i++)
      ensure(glyph.root.getObjectByName("glyph-" + i).scale.x < 0.01, "puzzle seal survived");
    Art.release(deck);
    const copy = Art.tribute(g);
    copy.userData.advance(0, port.p, null);
    ensure(!copy.getObjectByName("portcullis").visible, "returning from photo mode reset gate");
    Art.release(copy);
  }
  checkStreets();
  // Strike the same guard with every weapon. Query the posed triangles
  // and bone transforms rather than judging a spark against a 2D bounding box.
  function checkWear() {
    const W = FrostFX.wear;
    // Two parallel plates share their rest buffers. The outer plate is
    // a separate joint. Pressing one of them may never distort the other.
    const outer = new T.Group(),
      back = new T.Group(),
      suit = new T.Group();
    suit.add(outer, back);
    outer.position.z = 0.181;
    suit.updateMatrixWorld(true);
    const plane = new T.PlaneGeometry(0.96, 0.96, 32, 32);
    const n = plane.attributes.position.count,
      len = 3 * n;
    const p = plane.attributes.position.array,
      norm = plane.attributes.normal.array;
    const vertices = new Float32Array(len * 2);
    vertices.set(p);
    for (let i = 0; i < len; i += 3) {
      vertices[len + i] = p[i];
      vertices[len + i + 1] = p[i + 1];
      vertices[len + i + 2] = 0.181;
    }
    const geom = new T.BufferGeometry(),
      id = [...plane.index.array];
    geom.setAttribute("position", new T.BufferAttribute(vertices, 3));
    geom.setAttribute("finish", new T.BufferAttribute(new Float32Array(n * 2).fill(1), 1));
    geom.setIndex(id.concat(id.map((k) => k + n)));
    const parts = [back, outer].map((joint, i) => ({
      joint,
      p,
      n: norm,
      offset: i * len,
      indexStart: i * id.length,
      indexCount: id.length,
    }));
    const data = (suit.userData.hitSurface = { geom, parts, base: new Float32Array(len * 2).fill(0.7) });
    const strike = {
      x: 0,
      y: 0,
      z: 0,
      edge: Math.PI / 2,
      normal: Math.PI,
      vertical: 0,
      speed: 1.43,
      material: "plate",
      arm: 2,
      drop: true,
    };
    const probe = () => FrostFX.surface.find(suit, strike, null, true, true);
    const spot = probe();
    ensure(spot?.joint === outer && Math.abs(spot.world.z - 0.181) < 0.0001, "struck backing before shell");
    const saved = data.base.slice();
    const done = (actor = suit, p = spot, q = strike, fast = false) =>
      W.apply(actor, p, { source: "blade", heavy: true }, q, fast);
    ensure(!done(suit, spot, { ...strike, arm: 4 }), "magic dented shell");
    ensure(done(), "physical mark missing");
    const sheet = parts[1],
      centre = 3 * (16 * 33 + 16);
    const deep = sheet.p[centre + 2];
    ensure(
      deep < -0.046 && deep > -0.0641 && sheet.p[centre + 5 * 3 + 2] > 0,
      "missing basin or rolled lip " + deep,
    );
    ensure(sheet.p[2] === p[2] && p[centre + 2] === 0 && parts[0].p === p, "dent crossed a boundary");
    ensure(parts[0].n === norm && sheet.n[centre + 3] < -0.106, "normal stayed flat");
    for (let i = 0; i < len; i += 3)
      ensure(Math.abs(Math.hypot(sheet.n[i], sheet.n[i + 1], sheet.n[i + 2]) - 1) < 0.0001, "broken normal");
    const copper = data.wear;
    ensure(!data.base.every((v, i) => saved[i] === v), "impact has no trace");
    W.clear(suit);
    ensure(
      sheet.p === p && sheet.n === norm && !copper.mesh.parent && data.base.every((v, i) => saved[i] === v),
      "armour didn't reset",
    );
    done(suit, spot, { ...strike, arm: 0, drop: false });
    ensure(
      sheet.p[centre + 2] > deep && sheet.p[centre + 3 * 33 * 4 + 2] === 0 && sheet.p[centre + 3 * 4 + 2] < 0,
      "cut isn't directional",
    );
    W.clear(suit);
    done(suit, spot, { ...strike, material: "wood" });
    ensure(sheet.p[centre + 2] > deep && sheet.p[centre + 2] < 0, "material response");
    W.clear(suit);
    for (let i = 0; i < 72; i++) {
      const q = {
        ...strike,
        x: 0.217 * Math.cos(i * 2.7),
        y: 0.19 * Math.sin(i * 0.57),
        edge: i * 0.143,
        arm: i % 3,
      };
      const point = FrostFX.surface.find(suit, q, null, true, true);
      ensure(done(suit, point, q, i >= 48), "stacked mark missing");
      const marks = data.wear;
      ensure(
        marks.count <= (i < 48 ? 7164 : 2322) && marks.patches.length <= (i < 48 ? 9 : 4),
        "unbounded overlay",
      );
    }
    ensure(suit.children.length === 3, "per-hit draw calls");
    for (let i = 0; i < len; i += 3) {
      ensure(
        Math.hypot(sheet.p[i] - p[i], sheet.p[i + 1] - p[i + 1], sheet.p[i + 2] - p[i + 2]) <= 0.06401,
        "battered through",
      );
      ensure(
        Math.abs(Math.hypot(sheet.n[i], sheet.n[i + 1], sheet.n[i + 2]) - 1) < 0.0001,
        "long term normal",
      );
    }
    W.clear(suit);
    ensure(suit.children.length === 2, "overlay leaked on refit");
    Art.release(suit);
    plane.dispose();
    geom.dispose();
    totals.wearStrikes = 75;
  }
  checkWear();
  function contactPass(id, fracture) {
    let view, landed, point;
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "contact" && !landed) {
          landed = p;
          point = FrostFX.surface.resolve(view, p);
        }
      },
      () => 0.594,
    );
    g.s.wins[0] = 1;
    FrostArsenal.refit(g, 0, id, 4);
    if (id === 3) {
      // Steel catches a square bodkin. Field shafts split on this suit.
      ensure(FrostArsenal.temper(g, 0, "head", 1), "fit bodkin");
    }
    ensure(FrostFencing.practice(g, 1, 0), "training setup");
    const e = g.enemies[0],
      h = g.h;
    g.intro = 0;
    Object.assign(e, { x: 0, z: 0, angle: 0, strain: fracture ? 93.91 : 0 });
    Object.assign(h, { x: 0, z: 2.24, angle: Math.PI, combo: fracture ? 1 : 2 });
    g.combo = fracture ? 0.93 : 0;
    g.sight = e;
    const hero = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
    const guard = Art.warrior(0, 1);
    scene.add(hero, guard);
    for (const [m, u] of [
      [hero, h],
      [guard, e],
    ])
      m.userData.pose(u, 0.032);
    view = {
      game: g,
      hero,
      impactId: 0,
      quality: "fine",
      units: new Map([[e, guard]]),
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
        scene.add(o);
      },
    };
    g.use(0, e);
    for (let i = 0; i < 72 && !landed; i++) g.step(1 / 120);
    ensure(landed && point?.facet, "no articulated surface " + id);
    ensure([point.x, point.y, point.z].every(Number.isFinite), "invalid contact position");
    const spot = guard.userData.hitSurface.spot;
    ensure(
      spot.world.distanceTo(spot.local.clone().applyMatrix4(spot.joint.matrixWorld)) < 1e-5,
      "mount mismatch",
    );
    hero.userData.pose(FrostFencing.pose(g), 0.27);
    if (fracture && (id === 2 || id === 1)) {
      const { x, y } = Art.armaments.faces[id];
      const p = hero.userData.hilt.localToWorld(new T.Vector3(x, y, 0));
      const difference = p.distanceTo(spot.world);
      ensure(difference < 0.028, "misaligned striking edge " + id + " by " + difference);
    }
    if (!fracture && id !== 4) {
      const src = guard.userData.hitSurface;
      const scar = src.wear;
      ensure(scar?.mesh && scar.count > 0, "missing impact mark " + id);
      ensure(scar.patches[0].joint === spot.joint, "mark on wrong joint");
      guard.userData.pose({ ...e, x: 0.42, z: 1.74, angle: 1.64 }, 0.41);
      const after = scar.mesh.geometry.attributes.position.array;
      for (let i = 0; i < scar.count; i++)
        for (let k = 0; k < 3; k++) {
          ensure(
            after[i * 3 + k] === src.geom.attributes.position.array[scar.offsets[i] + k],
            "detached mark " + id,
          );
        }
      draw();
      if (id === 3) {
        ensure(view.fx.length === 1, "missing arrow");
        const { o, tick } = view.fx[0];
        tick(0.2);
        o.updateMatrixWorld(true);
        ensure(o.matrixWorld.equals(spot.joint.matrixWorld), "floating arrow");
        ensure(o.children[0].position.distanceTo(spot.local) < 0.0001, "detached projectile");
      }
      FrostFX.wear.clear(guard);
      ensure(!scar.mesh.parent && !src.wear, "old dent after refit");
      for (const f of view.fx) Art.release(f.o);
    }
    Art.release(hero);
    Art.release(guard);
  }
  for (let i = 0; i < 7; i++) contactPass(i, false);
  contactPass(1, true);
  contactPass(2, true);
  function arrowHeads() {
    const counts = { impacts: 0, moving: 0, splits: 0, loose: 0, through: 0, maxGap: 0, floor: 99 };
    const C = FrostFletching;
    const suits = [
      [0, 1, 0, "split"],
      [1, 1, 0, "pin"],
      [2, 1, 0, "split"],
      [2, 0, 0, "pin"],
      [3, 0, 0, "rebound"],
      [4, 1, 0, "exit"],
      [0, 1, 0.537, "glance"],
    ];
    const box = new T.Box3(),
      pt = new T.Vector3();
    for (const [head, clad, x, want] of suits) {
      let view, point, contact;
      const g = new Frost.World(
        Frost.initial(0),
        (k, p) => {
          if (k !== "contact" || contact) return;
          contact = p;
          point = FrostFX.surface.resolve(view, p);
          FrostRewind.mark(view, p, point);
        },
        () => 0.87,
      );
      g.s.wins[0] = 1;
      ensure(FrostArsenal.refit(g, 0, 3, 2), "bow");
      if (head) ensure(FrostArsenal.temper(g, 0, "head", head), "fit " + head);
      ensure(FrostFencing.practice(g, clad, 0), "arrow stage");
      g.intro = 0;
      const e = g.enemies[0],
        h = g.h;
      Object.assign(e, { x, z: 0, tutor: clad, angle: 0, hp: 800, max: 800, stun: 2 });
      Object.assign(h, { x: 0, z: 3.25, angle: Math.PI });
      const guard = Art.warrior(0, clad),
        hero = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
      scene.add(hero, guard);
      hero.userData.pose(h, 0.032);
      guard.userData.pose(e, 0.032);
      scene.updateMatrixWorld(true);
      view = {
        game: g,
        hero,
        impactId: 0,
        quality: "fine",
        units: new Map([[e, guard]]),
        fx: [],
        timed(o, life, tick) {
          this.fx.push({ o, life, tick });
          scene.add(o);
        },
      };
      g.use(0, { x: 0, z: -8 });
      for (let j = 0; j < 100 && !contact; j++) g.step(1 / 120);
      const t = contact?.tip,
        spot = guard.userData.hitSurface.spot;
      ensure(
        t?.id === head && t.result === want && point?.facet,
        "head response " + [head, clad, x, want, t?.result, t?.angle, point?.facet],
      );
      ensure(
        view.rewindBeasts?.some((e) => e.tip.includes(C.styles[head].name) && e.tip.includes(C.labels[want])),
        "lost shot marker",
      );
      const fx = view.fx;
      counts.impacts++;
      if (want === "pin") {
        ensure(fx.length === 1 && fx[0].o.userData.fixedTo === guard, "wrong body");
        const pin = fx[0],
          rod = pin.o.children[0].children[0];
        ensure(rod.userData.headType === head, "changed tip");
        for (let j = 0; j <= 32; j++) {
          const t0 = j / 32;
          guard.userData.pose(
            { ...e, x: t0 * 0.581, z: t0 * 1.36, angle: 4.25 * t0, walk: 0.59 },
            t0 + 0.013,
          );
          guard.updateMatrixWorld(true);
          pin.tick(t0);
          pin.o.updateMatrixWorld(true);
          const peg = pt.set(0, t.depth - 0.198, 0).applyMatrix4(rod.matrixWorld);
          counts.maxGap = Math.max(
            counts.maxGap,
            peg.distanceTo(spot.local.clone().applyMatrix4(spot.joint.matrixWorld)),
          );
          counts.moving++;
        }
      } else if (want === "exit") {
        ensure(!fx.length, "passing arrow manufactured a second shaft");
        counts.through++;
      } else {
        ensure(fx.length === (want === "split" ? 2 : 1), "component count " + [head, want, fx.length]);
        if (fx.length === 2) counts.splits++;
        for (const [n, f] of fx.entries()) {
          const rod = f.o.children[0];
          ensure(
            f.o.userData.shaft &&
              rod.userData.headType === head &&
              rod.userData.segment === (fx.length === 2 ? n + 1 : 0),
            "shaft segment",
          );
          for (let j = 0; j <= 48; j++) {
            f.tick(j / 48);
            rod.updateWorldMatrix(true, true);
            box.setFromObject(rod, true);
            counts.floor = Math.min(counts.floor, box.min.y);
            counts.loose++;
          }
        }
      }
      for (const o of [hero, guard, ...fx.map((f) => f.o)]) {
        scene.remove(o);
        Art.release(o);
      }
    }
    ensure(counts.floor > -0.02 && counts.maxGap < 0.00001, "shaft placement " + JSON.stringify(counts));
    totals.heads = counts;
  }
  arrowHeads();
  function arrowPlates() {
    const result = { loose: 0, held: 0, marks: 0, samples: 0, floor: 9, worst: 0 };
    const head = 1,
      clad = 1;
    const box = new T.Box3();
    for (const x of [-0.37, -0.201, 0, 0.201, 0.37]) {
      let view, point, contact;
      const g = new Frost.World(
        Frost.initial(0),
        (k, p) => {
          if (k !== "contact" || contact) return;
          contact = p;
          point = FrostFX.surface.resolve(view, p);
          FrostRewind.mark(view, p, point);
        },
        () => 0.87,
      );
      g.s.wins[0] = 1;
      ensure(FrostArsenal.refit(g, 0, 3, 2), "bow");
      if (head) ensure(FrostArsenal.temper(g, 0, "head", head), "fit " + head);
      ensure(FrostFencing.practice(g, clad, 0), "arrow stage");
      g.intro = 0;
      const e = g.enemies[0],
        h = g.h;
      Object.assign(e, {
        x,
        z: 0,
        tutor: clad,
        angle: 0,
        hp: 800,
        max: 800,
        stun: 2,
        fasteners: [99, 99, 99],
      });
      Object.assign(h, { x: 0, z: 3.25, angle: Math.PI });
      const guard = Art.warrior(0, clad),
        hero = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
      scene.add(hero, guard);
      hero.userData.pose(h, 0.032);
      guard.userData.pose(e, 0.032);
      scene.updateMatrixWorld(true);
      view = {
        game: g,
        hero,
        impactId: 0,
        quality: "fine",
        units: new Map([[e, guard]]),
        fx: [],
        timed(o, life, tick) {
          this.fx.push({ o, life, tick });
          scene.add(o);
        },
      };
      g.use(0, { x: 0, z: -8 });
      for (let j = 0; j < 100 && !contact; j++) g.step(1 / 120);

      const f = view.fx[0],
        spot = guard.userData.hitSurface.spot;
      const node = guard.userData.plates.get(contact.part)?.node;
      const onPlate = Boolean(x);
      ensure(
        contact.tip.result === "pin" && contact.part != null && f?.o.userData.fixedTo === guard,
        "no arrow at " + x,
      );
      ensure(
        (f.o.userData.plateJoint === node) === onPlate,
        "wrong panel " + [x, contact.part, contact.local, spot?.joint === node],
      );
      const rod = f.o.children[0].children[0];
      rod.updateWorldMatrix(true, true);
      const rest = new T.Vector3(0, 0.9, 0).applyMatrix4(rod.matrixWorld);
      const record = Art.plates.burst(view, e, contact);
      ensure(record && view.fx.length === (onPlate ? 1 : 2), "duplicated the shaft on " + x);
      const bit = view.fx.find((o) => o.o.userData.splinter);
      const flake = bit.o.children[0];
      ensure(
        onPlate ? f.o.parent === flake && !f.o.userData.fixedTo : f.o.userData.fixedTo === guard,
        "lost carrier",
      );
      rod.updateWorldMatrix(true, true);
      const jump = new T.Vector3(0, 0.9, 0).applyMatrix4(rod.matrixWorld).distanceTo(rest);
      result.worst = Math.max(result.worst, jump);
      if (onPlate) result.loose++;
      else result.held++;
      guard.userData.pose(e, 0.53);
      for (let j = 0; j <= 60; j++) {
        bit.tick(j / 60);
        flake.updateWorldMatrix(true, true);
        box.setFromObject(flake, true);
        result.floor = Math.min(result.floor, box.min.y);
        result.samples++;
      }
      for (const o of [hero, guard, ...view.fx.map((f) => f.o)]) {
        scene.remove(o);
        Art.release(o);
      }
      result.marks++;
    }
    ensure(result.worst < 0.0001 && result.floor > -0.02, "detached arrow " + JSON.stringify(result));
    totals.plateShots = result;
  }
  arrowPlates();
  function drawLine() {
    const W = FrostArsenal,
      C = FrostFletching,
      D = FrostFencing,
      B = FrostBallistics;
    const amounts = { stances: 0, moving: 0, tip: 0, shaft: 0, yaw: 0, height: 0, flying: 0, air: 0 };
    const temp = new T.Vector3(),
      dir = new T.Vector3(),
      base = new T.Vector3(),
      path = new T.Vector3(),
      start = new T.Vector3();
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.87,
    );
    ensure(W.refit(g, 0, 3, 2), "bow");
    ensure(D.practice(g, 0, 1), "archery stage");
    g.intro = 0;
    const h = g.h;
    Object.assign(h, { x: 1.52, z: 2.13, angle: 0 });
    const hero = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
    scene.add(hero);
    g.use(0, { x: 1.52, z: 10 });
    const draw = g.art.volley.draw;
    const shaft = hero.userData.hilt.children.find((m) => m.userData.nocked);
    ensure(shaft, "held arrow");
    draw.life = 0.002;
    for (const drift of [0, 0.94])
      for (const span of [1.29, 6.41, 8.78, 12.57])
        for (const head of [0, 1, 2, 3, 4])
          for (const charged of [false, true]) {
            for (let i = 0; i < 4; i++) {
              const t = 0.038 * amounts.stances + 0.01;
              h.walk = drift * (amounts.stances + 1) * 0.386;
              h.x += drift * 0.0942;
              h.z += drift * 0.0531;
              h.angle = 1.52 * i + 0.014 * head;
              h.swing = 0.219;
              const sn = Math.sin(h.angle),
                cs = Math.cos(h.angle);
              const rise = B.riseFor(g, C.launch(head, 1, charged).speed, span, charged ? 13.7 : 13.21);
              const speed = C.launch(head, 1, charged).speed;
              const age = C.lead / speed;
              const at = { rise };
              const track = {
                pitch: Math.atan(B.slope(age, speed, at)),
                y: C.altitude(age, at),
                z: C.lead + C.nose,
              };
              const u = D.pose(g);
              Object.assign(u.action, { held: charged, weight: charged ? i / 3 : 0, nocked: track });
              hero.userData.pose(u, t, g);
              hero.updateWorldMatrix(true, true);
              base.set(h.x, 0, h.z);
              start.set(0, 0, 0).applyMatrix4(shaft.matrixWorld);
              temp.set(0, 0, C.shaft).applyMatrix4(shaft.matrixWorld);
              const aim = path.set(sn * track.z, track.y, cs * track.z).add(base);
              const error = temp.distanceTo(aim);
              amounts.tip = Math.max(amounts.tip, error);
              amounts.height = Math.max(amounts.height, Math.abs(temp.y - aim.y));
              amounts.shaft = Math.max(amounts.shaft, Math.abs(temp.distanceTo(start) - C.shaft));
              if (i === 3) {
                // The visible nose cannot jump back to the actor's root when
                // the string releases. Test the actual flight mesh and rotation.
                const arrow = {
                  ...at,
                  head,
                  combo: 1,
                  charge: charged ? 1 : -1,
                  id: 3,
                  speed,
                  yaw: h.angle,
                  t: age,
                  taken: new Set(),
                  x: h.x + sn * C.lead,
                  z: h.z + cs * C.lead,
                };
                const obj = FrostFX.volley.build(arrow);
                scene.add(obj);
                obj.userData.animate();
                obj.updateMatrixWorld(true);
                const actual = new T.Vector3(0, 0, C.nose).applyMatrix4(obj.matrixWorld);
                amounts.air = Math.max(amounts.air, actual.distanceTo(temp));
                amounts.flying++;
                scene.remove(obj);
                Art.release(obj);
              }
              amounts.stances++;
              if (drift) amounts.moving++;
              dir.subVectors(temp, start).normalize();
              const cp = Math.cos(track.pitch);
              amounts.yaw = Math.max(
                amounts.yaw,
                dir.distanceTo(path.set(sn * cp, -Math.sin(track.pitch), cs * cp)),
              );
            }
          }
    ensure(
      amounts.tip < 0.001 && amounts.air < 0.001 && amounts.yaw < 0.001 && amounts.shaft < 0.001,
      "arrow snapped on release " + JSON.stringify(amounts),
    );
    totals.bowline = amounts;
    scene.remove(hero);
    Art.release(hero);
  }
  drawLine();
  function testTiller() {
    const A = FrostArsenal,
      C = FrostFletching,
      D = FrostFencing,
      B = FrostBallistics;
    const stats = {
      poses: 0,
      tail: 0,
      shaft: 0,
      cord: 0,
      lowest: 1.1,
      rebound: 0,
      moving: 0,
      largest: 0,
      rest: 0,
      fall: 0,
    };
    const nock = new T.Vector3(),
      a = new T.Vector3(),
      b = new T.Vector3(),
      point = new T.Vector3();
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.87,
    );
    ensure(A.refit(g, 0, 3, 2), "bow");
    ensure(D.practice(g, 0, 1), "archery stage");
    const hero = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
    scene.add(hero);
    const weapon = hero.userData.hilt,
      lines = weapon.userData.lines;
    const shaft = weapon.children.find((q) => q.userData.nocked);
    const parts = hero.userData.hitSurface.parts.filter((p) => p.joint === weapon);
    const base = parts.map((p) => [p.p.slice(), p.n.slice()]);
    const h = g.h;
    let clock = 0;
    function pose(dt = 0.004) {
      clock += dt;
      hero.userData.pose(D.pose(g), clock, g);
      hero.updateWorldMatrix(true, true);
      a.set(0, 1, 0).applyMatrix4(lines[0].matrixWorld);
      b.set(0, 1, 0).applyMatrix4(lines[1].matrixWorld);
      const length = lines[0].scale.y + lines[1].scale.y;
      const tip = lines[1].position;
      stats.shaft = Math.max(stats.shaft, a.distanceTo(b));
      stats.cord = Math.max(stats.cord, Math.abs(length - 2.086));
      stats.lowest = Math.min(stats.lowest, tip.y);
      stats.poses++;
      if (shaft.scale.x > 0.01) {
        point.setFromMatrixPosition(shaft.matrixWorld);
        stats.shaft = Math.max(stats.shaft, a.distanceTo(point));
      }
      let closest = 999,
        normal = 0;
      for (const p of parts) {
        const raw = p.p;
        for (let i = 1; i < raw.length; i += 3) {
          if (raw[i] < tip.y - 0.053) continue;
          const x = raw[i - 1],
            y = raw[i] - tip.y,
            z = raw[i + 1] - tip.z;
          closest = Math.min(closest, x * x + y * y + z * z);
          normal = Math.max(normal, Math.abs(1 - (p.n[i - 1] ** 2 + p.n[i] ** 2 + p.n[i + 1] ** 2)));
        }
      }
      ensure(normal < 0.002 && closest < 0.017 ** 2, "open tip " + [normal, Math.sqrt(closest)]);
    }
    function relaxed() {
      for (const [i, part] of parts.entries()) {
        const [p, n] = base[i];
        for (let j = 0; j < p.length; j++)
          stats.rest = Math.max(stats.rest, Math.abs(part.p[j] - p[j]), Math.abs(part.n[j] - n[j]));
      }
    }
    for (const head of [0, 1, 2, 3, 4])
      for (const weight of [-1, 0, 0.27, 1])
        for (const run of [0, 1]) {
          g.art = D.state();
          g.art.valor = 100;
          g.attributes.head = head;
          Object.assign(h, { x: 0, z: 2.45, angle: 0, swing: 0, cast: 0, combo: 0, walk: 0 });
          const target = { x: 0, z: 9 };
          pose();
          relaxed();
          if (weight < 0) {
            B.draw(g, 3, target, 30);
            B.step(g, g.art.volley.draw.span - 0.0001);
            pose();
            B.step(g, 0.0001);
          } else {
            ensure(D.wind(g, target), "tiller charge");
            g.art.elapsed = weight * D.forms[3].wind;
            pose();
            ensure(D.release(g), "tiller volley");
          }
          const v = g.art.volley;
          const released = v.flying[0];
          const airborne = FrostFX.volley.build(released);
          scene.add(airborne);
          const s = v.snap;
          const cycle = Math.max(0.001, 0.469 / s.speed);
          for (let i = 0; i < 13; i++) {
            const dt = cycle / 13;
            if (i) {
              B.step(g, dt);
              h.x += dt * run * 4.55;
              h.z -= dt * run * 1.8;
              h.walk += dt * run * 16;
              h.angle += dt * run * 1.9;
              h.swing -= dt;
            }
            pose(dt);
            airborne.userData.animate();
            airborne.updateMatrixWorld(true);
            nock.set(0, 0, C.nose - C.shaft).applyMatrix4(airborne.matrixWorld);
            const distance = a.distanceTo(nock);
            if (i === 0) stats.tail = Math.max(stats.tail, distance);

            if (
              s.age * s.speed <
              0.008 +
                0.465 *
                  (weight < 0
                    ? 1
                    : 0.39 + 0.61 * Math.min(1, weight * 1.6) ** 2 * (3 - 2 * Math.min(1, weight * 1.6)))
            ) {
              stats.largest = Math.max(stats.largest, distance);
              if (run) stats.moving++;
            }
          }
          for (const age of [0.028, 0.061, 0.109, 0.171, 0.315]) {
            B.step(g, age - s.age);
            pose();
            point.copy(a).applyMatrix4(new T.Matrix4().copy(weapon.matrixWorld).invert());
            stats.rebound = Math.max(stats.rebound, point.z + 0.361);
            stats.fall = Math.min(stats.fall, point.z + 0.361);
          }
          relaxed();
          scene.remove(airborne);
          Art.release(airborne);
        }
    ensure(
      stats.tail < 0.0001 && stats.shaft < 0.0001 && stats.largest < 0.0001 && stats.moving > 180,
      "bow drift on the step " + JSON.stringify(stats),
    );
    ensure(
      stats.rebound > 0.04 &&
        stats.fall < -0.02 &&
        stats.lowest < 0.98 &&
        stats.lowest > 0.944 &&
        stats.cord < 0.00001,
      "bow string lost tension " + JSON.stringify(stats),
    );
    const view = {
      scene,
      gl,
      hero,
      game: g,
      units: new Map(),
      items: new Map(),
      t: 0,
      light: new T.PointLight(),
      fx: [],
    };
    const refs = [];
    function retain() {
      view.t += 1 / 36;
      pose();
      FrostRewind.record(view);
      refs.push(parts.map((p) => [p.p.slice(), p.n.slice()]));
    }
    g.art = D.state();
    g.art.valor = 100;
    Object.assign(h, { walk: 0, x: 0, z: 0.2, angle: 0.2, swing: 0, cast: 0, combo: 0 });
    retain();
    ensure(D.wind(g, { x: 1, z: 9 }), "rewind bow draw");
    for (const weight of [0.03, 0.183, 0.525, 1]) {
      g.art.elapsed = D.forms[3].wind * weight;
      retain();
    }
    ensure(D.release(g), "rewind bow release");
    for (const dt of [0.007, 0.022, 0.036, 0.143, 0.17]) {
      B.step(g, dt);
      retain();
    }
    const replay = FrostRewind.open(view);
    view.frozen = { dirty: false };
    ensure(replay?.tape.clips.length === refs.length, "bow frame count");
    const swing = { samples: 0, point: 0, normal: 0 };
    for (const k of [2, 4, 0, 7, 3, 8, 6, 5, 0, 4, 9]) {
      FrostRewind.seek(view, replay, k);
      for (const [i, p] of parts.entries()) {
        const [position, normal] = refs[k][i];
        for (let j = 0; j < p.p.length; j++) {
          swing.point = Math.max(swing.point, Math.abs(p.p[j] - position[j]));
          swing.normal = Math.max(swing.normal, Math.abs(p.n[j] - normal[j]));
        }
      }
      swing.samples++;
    }
    FrostRewind.close(view, replay);
    view.frozen = null;
    relaxed();
    ensure(
      swing.point < 0.00001 && swing.normal < 0.00001,
      "bow did not follow the restored string " + JSON.stringify(swing),
    );
    totals.rewindBow = swing;
    ensure(stats.rest === 0, "limb laminate did not return to rest");
    totals.tiller = stats;
    scene.remove(hero);
    Art.release(hero);
  }
  testTiller();
  // Airborne crests are allowed to overhang. The actual toe or rim
  // should support each relaxed limb independently of world orientation.
  function landing(zone, kind) {
    const guard = Art.warrior(kind, zone);
    scene.add(guard);
    guard.userData.pose(unit, 0);
    const weapon = FrostFX.surface.weapon(guard);
    ensure(weapon && weapon.geometry.index.count > 75, "missing detached weapon " + zone);
    ensure(!FrostFX.surface.weapon(guard), "double detachment");
    for (const side of [-0.93, -0.17, 0.17, 0.93])
      for (const sign of [1, -1]) {
        const reaction = strike(1);
        Object.assign(reaction.hit, { side, forward: sign * Math.sqrt(1 - side * side) });
        guard.userData.pose(
          { ...unit, x: 11.8, z: -6.3, hp: 0, reaction, dents: 1, firstBreak: 1, angle: 2.17, fall: 0.63 },
          0.62,
        );
        const { support, hitSurface } = guard.userData;
        const data = hitSurface.geom.attributes.position;
        const minY = (parts) => {
          let min = Infinity;
          for (const part of parts) {
            for (let j = part.offset / 3; j < (part.offset + part.p.length) / 3; j++)
              min = Math.min(min, data.getY(j));
          }
          return min * guard.scale.y;
        };
        const boots = support.feet.map(minY),
          hands = support.arms.map(minY);
        const context = `${zone} ${kind} ${sign} ${side}`;
        ensure(
          boots.every((y) => y > -0.012 && y < 0.031),
          `floating boot ${context} ${boots}`,
        );
        // On the side, the far hand can lie on the hip or the other arm.
        // The near arm must carry weight. In a forward or backward fall
        // both forearms should settle, with no rim buried in the floor.
        ensure(
          hands.every((y) => y > -0.014 && y < (Math.abs(side) > 0.8 ? 0.58 : 0.031)),
          `hand ${context} ${hands}`,
        );
        ensure(Math.min(...hands) < 0.027, `both hands elevated ${context}`);
        ensure(minY(support.core) > -0.144, `submerged trunk ${context}`);
      }
    guard.userData.pose(unit, 0.75);
    ensure(!guard.userData.resting, "remnant still braced after reset");
    Art.release(weapon);
    Art.release(guard);
  }
  for (let i = 0; i < 3; i++) {
    landing(i, 0);
    landing(i, 1);
  }
  function fixturePass() {
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.573,
    );
    FrostFencing.practice(g, 0, 5);
    const court = Art.buttress(g);
    scene.add(court);
    const view = {
      game: g,
      monuments: court,
      impactId: 0,
      quality: "fine",
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
        scene.add(o);
      },
    };
    for (const { x, z, d, material } of FrostPhysics.yard) {
      const p = {
        x,
        z: z + d + 0.029,
        y: 1.18,
        angle: 0,
        material,
        force: 1.13,
        block: true,
        point: { arm: 3, normal: Math.PI },
      };
      const hit = FrostFX.surface.fixture(view, p);
      ensure(hit.facet && Math.abs(hit.z - z) < d + 0.031, "fixture " + material);
      if (material === "bronze") {
        court.userData.bump(p, 1);
        court.userData.advance(1.127);
        const moved = FrostFX.surface.fixture(view, p);
        ensure(moved.facet && Math.abs(moved.z - hit.z) > 0.065, "gong face failed to swing");
      }
    }
    ensure(view.fx.length === 1, "only timber receives an arrow");
    for (const f of view.fx) Art.release(f.o);
    Art.release(court);
  }
  fixturePass();
  const items = Frost.initial(0).equip;
  for (let i = 0; i < FrostArsenal.names[0].length; i++) {
    const gear = items.map((item, j) => FrostArsenal.styled(item, j === 0 ? i : (i + j) % 3, (j + i) % 8));
    const knight = Art.warrior(-1, -1, gear, true);
    const finish = knight.userData.hitSurface.geom.attributes.finish.array;
    ensure(
      finish.every((value) => value <= 2 && value >= -5) && finish.includes(-5),
      "lost material mapping for weapon " + i,
    );
    take("knight " + i, knight);
    draw();
    if (FrostTechniques.uses(i)) {
      for (let combo = 0; combo <= 2; combo++) {
        const cut = FrostTechniques.timeline(i, combo, 0.41);
        for (const part of cut.parts)
          for (const k of [-1, 0, 1]) {
            cut.age = part.wind + k * part.half;
            knight.userData.pose({ ...unit, cut, combo }, 0.45);
            knight.updateMatrixWorld(true);
            knight.traverse((o) => {
              const a = o.geometry?.attributes;
              if (a?.finish)
                ensure(a.position.array.every(Number.isFinite), "Invalid wrist during " + i + "/" + combo);
            });
            draw();
          }
      }
    }
    Art.release(knight);
  }
  for (let zone = 0; zone < 3; zone++) {
    for (const [kind, extra] of [
      [0, {}],
      [1, {}],
      [2, {}],
      [2, { vault: true }],
      [0, { elite: zone + 1 }],
    ]) {
      const guard = Art.warrior(kind, zone, [], true, null, extra);
      take("guard " + [kind, zone, JSON.stringify(extra)].join("/"), guard);
      draw();
      Art.release(guard);
    }
  }
  for (const [name, boss] of [
    ["sea", Art.drake(true)],
    ["clock", Art.keeper(true)],
  ]) {
    take(name, boss);
    draw();
    Art.release(boss);
  }
  for (const finish of [-2, -3, -4, -5]) ensure(skins.has(finish), "missing surface " + finish);
  Art.configure(true);
  const dragon = Art.drake(false);
  take("sea in combat", dragon);
  draw();
  Art.release(dragon);
  for (const quality of ["fast", "fine"]) {
    Art.detail = quality;
    for (let i = 0; i <= 4; i++) {
      const sea = i < 2 ? Art.reefHunter(i, false, 3) : Art.leviathan(i, false, 3);
      take(FrostWreck.names[i] + " " + quality, sea);
      for (const u of [
        { cast: { id: i, t: 0.061, max: 1, length: 13 } },
        { angle: -1.161, swing: 0.419, fired: { id: i, length: 11 }, reaction: strike(-1) },
      ]) {
        sea.userData.pose({ ...unit, ...u }, 0.798);
        draw();
        ensure(gl.info.render.calls <= 18, "too many submitted batches " + i);
      }
      const bones = [];
      sea.traverse((o) => {
        if (o.isSkinnedMesh) bones.push(o.skeleton);
      });
      ensure(bones.length === [1, 0, 1, 1, 6][i], "unexpected tentacle count " + i);
      Art.release(sea);
      ensure(
        bones.every((s) => !s.boneTexture),
        "retained bone texture " + i,
      );
    }
    const model = Art.creature(1, false);
    take(quality, model);
    const merged = model.children.find((o) => o.geometry?.attributes.finish);
    const old = merged.material;
    draw();
    const restore = Art.studioSurface(scene);
    ensure(merged.material !== old, quality + " studio swap");
    draw();
    restore();
    ensure(merged.material === old, quality + " studio restore");
    Art.release(model);
  }
  // The live fallback can submit fewer triangles, but its raycasts
  // must produce the exact full-mesh face the studio would pick.
  function verifyTopology(model, id) {
    model.userData.pose({ ...unit }, 0.13);
    model.updateMatrixWorld(true);
    const full = model.userData.hitSurface.geom;
    const merged = model.children.find((o) => o.isMesh && o.geometry.attributes.finish);
    const trim = merged.geometry;
    ensure(trim !== full && trim.index.count < full.index.count, "No reduction " + id);
    ensure(trim.attributes.position === full.attributes.position, "pose copy " + id);
    ensure(
      trim.index.count % 3 === 0 && trim.index.array.every((i) => i < trim.attributes.position.count),
      "invalid coarse triangle " + id,
    );
    const box = new T.Box3()
      .setFromBufferAttribute(full.attributes.position)
      .applyMatrix4(merged.matrixWorld);
    const mid = box.getCenter(new T.Vector3());
    const ray = new T.Raycaster();
    function faces() {
      const result = [];
      for (let i = 1; i < 8; i++) {
        ray.set(
          new T.Vector3(0, box.min.y + ((box.max.y - box.min.y) * i) / 8, mid.z + 16),
          new T.Vector3(0, 0, -1),
        );
        const p = ray.intersectObject(merged, false)[0];
        if (p) result.push([p.faceIndex, p.distance]);
      }
      ensure(result.length > 0, "Missed entire rig " + id);
      return JSON.stringify(result);
    }
    const hits = faces();
    ensure(merged.geometry === trim, "live mesh not restored " + id);
    scene.add(model);
    draw();
    const finish = Art.studioSurface(scene);
    ensure(merged.geometry === full && hits === faces(), "camera changed pick " + id);
    draw();
    finish();
    ensure(merged.geometry === trim, "studio did not restore " + id);
    Art.contours.choose(merged, "auto");
    const normal = merged.geometry;
    ensure(
      normal.index.count >= trim.index.count && normal.index.count <= full.index.count,
      "wrong detail order " + id,
    );
    ensure(
      hits === faces() && normal.attributes.position === full.attributes.position,
      "auto changed hit " + id,
    );
    const autoPhoto = Art.studioSurface(scene);
    ensure(merged.geometry === full, "failed auto photo " + id);
    autoPhoto();
    ensure(merged.geometry === normal, "auto not restored " + id);
    Art.detail = "fine";
    model.userData.pose({ ...unit }, 0.19);
    ensure(merged.geometry === full, "quality did not restore " + id);
    Art.detail = "fast";
    model.userData.pose({ ...unit }, 0.26);
    ensure(merged.geometry === trim, "quality did not reduce " + id);
    Art.release(model);
  }
  Art.detail = "fast";
  for (let i = 0; i < 7; i++) {
    const gear = items.map((item, j) => FrostArsenal.styled(item, j === 0 ? i : (j + i) % 3, (j + i) % 8));
    verifyTopology(
      Art.contours.actor(() => Art.warrior(-1, -1, gear, false)),
      "gear " + i,
    );
  }
  for (let i = 0; i < 6; i++)
    verifyTopology(
      Art.contours.actor(() => Art.hollow(i)),
      "guard " + i,
    );
  function checkGaits() {
    for (let i = 0; i < 9; i++) {
      const make = () => (i < 3 ? Art.creature(i + 1) : Art.hollow(i - 3));
      const walking = make(),
        idle = make(),
        u = { ...unit, kind: i >= 6 ? 2 : 0 };
      for (let j = 0; j < 9; j++) {
        walking.userData.pose({ ...u, walk: j * 0.56, stun: -0.03 }, 0.043 * j);
        idle.userData.pose({ ...u, walk: 0, stun: 0 }, 0.043 * j);
      }
      const x = walking.userData.hitSurface.geom.attributes.position.array;
      const y = idle.userData.hitSurface.geom.attributes.position.array;
      let changed = 0;
      for (let j = 0; j < x.length; j++) if (Math.abs(x[j] - y[j]) > 0.02) changed++;
      ensure(changed > x.length * 0.09, "gait disabled after control expired " + i);
      Art.release(walking);
      Art.release(idle);
    }
    totals.gaits = 9;
  }
  checkGaits();
  function checkHelmets() {
    let cases = 0;
    for (let j = 0; j < 12; j++) {
      const zone = j % 3,
        kind = Math.floor(j / 3) % 3,
        elite = j >= 9 ? 1 : 0;
      const m = Art.contours.actor(() => Art.warrior(kind, zone, [], false, null, { elite }));
      const d = m.userData;
      let face;
      m.traverse((o) => {
        if (o.userData.expression) face = o.userData.expression;
      });
      ensure(face, "missing expression " + j);
      const { iris, lids, gate } = face;
      scene.add(m);
      const pose = (u, t) => {
        d.pose({ ...unit, kind, elite, ...u }, t);
        const a = d.hitSurface.geom.attributes.position.array;
        ensure(a.every(Number.isFinite), "invalid armour pose " + j);
        for (const o of [gate, ...iris, ...lids])
          ensure(o.matrixWorld.elements.every(Number.isFinite), "invalid eye pose " + j);
      };
      pose({}, 0);
      const h = iris[0].scale.y,
        open = gate.rotation.x;
      pose({ wind: { t: 0.08, max: 0.42 } }, 0.161);
      ensure(iris[1].scale.y > h && gate.rotation.x > open + 0.1, "windup missed " + j);
      for (const sign of [-1, 1]) {
        pose({ reaction: { ...strike(sign, 1.29), life: 0.88 } }, 0.286);
        const side = sign === 1 ? 1 : 0;
        ensure(iris[side].scale.y < iris[1 - side].scale.y, "eyes ignore direction " + j);
        ensure(lids[side].position.y < lids[1 - side].position.y, "lids ignore direction " + j);
        ensure(sign * gate.rotation.z > 0.016, "jaw ignores torque " + j);
      }
      pose({ stun: 0.85, iceTime: 0.85, wind: { t: 0.039, max: 0.339 } }, 0.56);
      const fixed = gate.rotation.clone();
      pose({ stun: 0.35, iceTime: 0.35, wind: { t: 0.002, max: 0.339 } }, 1.017);
      ensure(gate.rotation.equals(fixed), "jaw continued opening in ice");
      pose({ fall: 0.5 }, 1.6);
      ensure(
        iris.every((e) => e.scale.y < 0.104),
        "eyes still open after death",
      );
      pose({}, 1.771);
      ensure(
        iris.every((e) => e.scale.y === h),
        "expression survives respawn " + j,
      );
      draw();
      Art.release(m);
      cases++;
    }
    totals.helmets = cases;
  }
  checkHelmets();
  async function checkRime() {
    let runs = 0;
    for (const [factory, zone, type] of [
      [() => Art.warrior(0, 1), 1, { kind: 0 }],
      [() => Art.warrior(1, 2), 2, { kind: 1 }],
      [() => Art.drake(), 3, { kind: 2 }],
      [() => Art.keeper(), 4, { kind: 2 }],
      [() => Art.hollow(2), 7, { kind: 0, hollow: 2 }],
      [() => Art.hollow(5), 7, { kind: 2, hollow: 5 }],
      [() => Art.creature(1), 0, { kind: 0, creature: 1 }],
      [() => Art.carapace(0), 3, { kind: 0, carapace: true }],
      [() => Art.leviathan(2, false, 3), 6, { kind: 2, deep: 2 }],
    ]) {
      const m = Art.contours.actor(factory);
      const e = { ...unit, ...type, stun: 1, iceTime: 1 };
      const d = m.userData;
      scene.add(m);
      d.pose(e, 0.403);
      const sound = [];
      const v = {
        game: { zone },
        t: 0,
        quality: runs % 2 ? "fast" : "fine",
        fx: [],
        looseSound(...p) {
          sound.push(p);
        },
        timed(o, life, tick) {
          scene.add(o);
          this.fx.push({ o, life, tick });
        },
      };
      const original = d.hitSurface.draw;
      let drops = 0;
      d.hitSurface.geom.addEventListener("dispose", () => drops++);
      FrostFX.rime.grow(v, m, e, 1);
      const { shell, bloom, points } = d.rime;
      const check = () => {
        ensure(original.geometry === shell.geometry, "mismatched crystal pass " + runs);
        ensure(shell.parent === m && bloom.parent === m, "unattached frost " + runs);
        ensure(points.length > 3 && points.length < 55, "unused frost anchors " + runs);
        ensure(bloom.instanceMatrix.array.every(Number.isFinite), "invalid crystal transforms " + runs);
      };
      check();
      const first = bloom.instanceMatrix.array.slice();
      v.t = 0.291;
      d.pose({ ...e, reaction: strike(1) }, 0.694);
      FrostFX.rime.grow(v, m, e, 0.71);
      check();
      ensure(
        first.some((x, i) => Math.abs(x - bloom.instanceMatrix.array[i]) > 0.005),
        "ice never grew",
      );
      const combined = !shell.visible;
      if (runs === 1) ensure(combined, "repeated the frozen harness in software");
      draw();
      const restore = Art.studioSurface(scene);
      check();
      ensure(shell.visible, "lost crystal layer in a still");
      draw();
      restore();
      check();
      ensure(combined === !shell.visible, "lost software pass");
      const split = !!(runs % 2);
      FrostFX.rime.thaw(v, m, split);
      ensure(!d.rime && !shell.parent && v.fx[0]?.o === bloom, "orphaned frost " + runs);
      ensure(sound[0][0] === (split ? "split" : "thaw"), "no fracture " + runs);
      const f = v.fx[0],
        initial = bloom.instanceMatrix.array.slice();
      f.tick(0.401);
      ensure(
        initial.some((x, i) => Math.abs(x - bloom.instanceMatrix.array[i]) > 0.11),
        "stationary debris",
      );
      f.tick(0.987);
      ensure(bloom.instanceMatrix.array.every(Number.isFinite), "invalid ice physics");
      ensure(
        sound.some(([id]) => id === "crystal") && sound.length <= 5,
        "missing or excessive ice contacts " + runs,
      );
      Art.release(bloom);
      v.feedback = 0;
      FrostFX.rime.grow(v, m, e, 0.43);
      FrostFX.rime.thaw(v, m);
      ensure(v.fx.length === 1 && drops === 0, "thaw released live skin or ignored motion preference");
      d.pose(unit, 1.21);
      draw();
      FrostFX.rime.grow(v, m, e, 0.43);
      Art.release(m);
      ensure(drops === 1, "crystal pass double disposal " + runs);
      runs++;
    }
    for (const [kind, sign] of [
      ["thaw", 1],
      ["split", -1],
      ["crystal", 1],
      ["plate", -1],
    ]) {
      const ctx = new OfflineAudioContext(2, 19000, 32000),
        music = FrostMusic.create(ctx);
      music.loose(kind, "stone", 1, 1, sign * 0.761, 2.21, false);
      music.loose(kind, "stone", 1, 1, -sign * 0.761, 2.21, false);
      const clip = await ctx.startRendering();
      const [l, r] = [0, 1].map((i) => clip.getChannelData(i).reduce((s, x) => s + x * x, 0));
      ensure(
        Math.min(l, r) > 0.0001 && (sign > 0 ? r > l * 3 : l > r * 3),
        "loose shard panning or voice limit " + kind,
      );
    }
    totals.rime = runs;
  }
  await checkRime();
  function checkDetached() {
    let tests = 0,
      last = 0,
      railSounds = 0;
    const b = FrostPhysics.yard[0],
      limit = 2.561;
    let shelf = 0,
      clear = 0,
      lean = 0;
    const wall = (x, z) => x <= limit && z <= limit;
    function test(k, mode) {
      const base = mode === 0,
        corner = mode === 1,
        rail = mode === 2;
      const kind = base ? (k < 9 ? Math.floor(k / 3) : k > 10 ? 2 : k - 9) : k % 2;
      const zone = base && k >= 9 ? 2 : k % 3;
      const actor = Art.contours.actor(() =>
        !base || k < 9 ? Art.warrior(kind, zone) : Art.hollow([0, 1, 3, 5][k - 9]),
      );
      const id = { ...unit, kind, angle: k * (base ? 0.173 : 0.53) };
      actor.userData.pose(id, 0.81);
      scene.add(actor);
      for (const part of base ? [-1, 1, 0, null] : [null]) {
        if (part === null && (kind === 2 || !actor.userData.hilt)) continue;
        const view = {
          game: corner ? { zone, combatFloor: wall } : rail ? { zone, practice: { mode: 5 } } : { zone },
          quality: "fine",
          units: new Map([[id, actor]]),
          fx: [],
          sounds: [],
          looseSound(...p) {
            this.sounds.push(p);
          },
          timed(o, life, tick) {
            scene.add(o);
            this.fx.push({ o, life, tick });
          },
        };
        const theta = (k / 31) * Math.PI * 0.71;
        id.reaction = {
          hit: {
            angle: base ? Math.sin(k) * 3 : theta,
            force: 1.272,
            yaw: base && k % 2 ? -1 : 1,
            part,
            material: k % 2 ? "plate" : "bronze",
            source: "blade",
            point: { speed: base ? 1.344 : 2.344, push: base ? 0.72 * k : theta - 1.315 },
          },
          life: 0.22,
          span: 0.32,
        };
        const release = () => {
          if (part != null) return Art.plates.burst(view, id, id.reaction.hit);
          if (!rail) return FrostFX.surface.disarm(view, id, actor);
          const loose = FrostFX.surface.weapon(actor);
          ensure(
            loose.material === FrostDaylight.original(actor.userData.hitSurface.draw.material),
            "loose weapon retained body shadows or lost finish",
          );
          loose.position.set(((k % 6) - 3) * 0.641, 1.26 + (k % 4) * 0.318, -0.25);
          return FrostFX.loose.throwPiece(view, loose, id, {
            angle: Math.PI - 0.2 + 0.016 * k,
            speed: 1.46 + 0.124 * k,
            lift: 1.47 + k * 0.111,
            spin: -6.2 + k / 3,
            side: 1,
            material: "plate",
          });
        };
        const { p } = release();
        const { o, life, tick } = view.fx[0];
        const m = o.children[0];
        ensure(o.userData.thrown || o.userData.splinter, "no loose object tag");
        const label = mode + " / " + k + " / " + part;
        const interval = 1 / (base ? [24, 60, 144][tests % 3] : 120);
        let low = Infinity,
          above = -Infinity,
          clipped = 0;
        for (let age = interval; age < life * 0.845; age += interval) {
          tick(age / life);
          m.updateWorldMatrix(true, true);
          if (!p.bounces && base) continue;
          low = Infinity;
          m.traverse((n) => {
            if (!n.isMesh) return;
            const a = n.matrixWorld.elements,
              q = n.geometry.attributes.position;
            for (let i = 0; i < q.count; i++) {
              const u = q.getX(i),
                v = q.getY(i),
                w = q.getZ(i);
              const y = u * a[1] + v * a[5] + w * a[9] + a[13];
              low = Math.min(low, y);
              if (base) continue;
              const x = u * a[0] + v * a[4] + w * a[8] + a[12],
                z = u * a[2] + v * a[6] + w * a[10] + a[14];
              if (corner) above = Math.max(above, x - limit, z - limit);
              if (rail)
                clipped = Math.max(
                  clipped,
                  Math.min(b.w - Math.abs(x - b.x), b.d - Math.abs(z - b.z), b.y - y),
                );
            }
          });
          ensure(low > 0.0247, "sank into ground " + label);
          if (p.rest) {
            last = Math.max(last, age);
            break;
          }
        }
        ensure(p.rest && p.bounces, "never settled " + label);
        ensure(
          clipped < 0.00021 && above < 0.00021,
          "crossed a wall " + label + " by " + Math.max(clipped, above),
        );
        ensure(view.sounds.length && view.sounds.length <= 4, "missing or unlimited clatter " + label);
        if (base) ensure(Math.abs(low - 0.025) < 0.0001, "floating item " + label);
        if (corner && above > -0.1) lean++;
        if (rail) {
          if (p.y > b.y) shelf++;
          if (p.z < b.z - b.d) clear++;
          if (view.sounds.some((q) => q[5] === "wood")) railSounds++;
        }
        tests++;
        if (k === 0) draw();
        Art.release(o);
      }
      Art.release(actor);
    }
    for (let i = 0; i < 13; i++) test(i, 0);
    for (let i = 0; i < 32; i++) test(i, 1);
    for (let i = 0; i < 18; i++) test(i, 2);
    ensure(
      shelf && clear && lean >= 28 && railSounds,
      "missing shelf, overflight, wall contact or wood sound",
    );
    totals.drops = tests;
    totals.lastDrop = Number(last.toFixed(3));
  }
  checkDetached();
  function testDrape() {
    const hit = strike(1, 1.46).hit;
    for (const id of [0, 1, 2, 3, 4, 5]) {
      const kit = Frost.initial(100).equip;
      kit[0] = FrostArsenal.styled(kit[0], id, 1);
      kit[8] = FrostArsenal.styled(kit[8], id % 3, id);
      kit[3] = FrostArsenal.styled(kit[3], id === 3 ? 2 : id % 3, 3);
      const m =
        id === 5
          ? Art.hollow(5)
          : id === 4
            ? Art.hollow(3)
            : id === 2
              ? Art.warrior(0, 0)
              : Art.warrior(-1, -1, kit);
      let cape;
      m.traverse((o) => {
        if (o.userData.inertia) cape = o;
      });
      ensure(cape, "missing simulated cloth " + id);
      const gait = m.userData.footsteps;
      const boots = gait?.soles.map(({ leg }) =>
        m.userData.hitSurface.parts.filter(({ joint }) => {
          for (let a = joint; a; a = a.parent) if (a === leg.ankle) return true;
          return false;
        }),
      );
      ensure(!!gait === id < 5, "missing articulated feet " + id);
      const f = cape.userData.inertia;
      ensure(!!f.yoke === (id === 3), "arrow harness not matched to loadout");
      let z = 0;
      const p = cape.geometry.attributes.position.array;
      for (let n = 0; n < 122; n++) {
        const dash = n >= 42 && n < 53,
          run = n > 4 && n < 42;
        z += dash ? 0.344 : run ? 0.094 : 0;
        const u = {
          ...unit,
          z,
          walk: run ? n * 0.1875 : 0,
          dash: dash ? 0.14 : 0,
          angle: n < 24 ? 0 : n < 59 ? 0.087 * (n - 24) : 1.6,
          swing: n >= 53 && n < 72 ? (72 - n) / 62 : 0,
          combo: 2,
          reaction: n > 82 ? { span: 0.625, life: (122 - n) / 64, hit } : null,
        };
        const t = n / 64;
        m.userData.pose(u, t);
        if (gait)
          for (const [j, boot] of boots.entries()) {
            const foot = gait.state.feet[j];
            const h = Art.motion.support(boot) / m.scale.y;
            const floor = id === 4 ? 0.006 / m.scale.y : 0.011;
            ensure(
              Math.abs(h - foot.clearance - floor) < 0.001,
              "sole height " + id + "/" + n + "/" + j + " " + h,
            );
            ensure(!foot.strike || foot.down, "contact without support");
          }
        for (let i = f.first; i < p.length; i += 3) {
          const j = i - f.first;
          const d = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]);
          ensure(d < f.stop[i / 3] * 1.045, "cloth overstretched on turn or recoil " + id);
          point.fromArray(p, i).applyMatrix4(cape.matrixWorld);
          ensure(point.y > 0.019, "cloth under floor " + id);
        }
        if (n === 86) {
          const held = p.slice();
          m.userData.pose(u, t);
          ensure(
            p.every((v, k) => v === held[k]),
            "hit stop advanced the cloth " + id,
          );
        }
      }
      const before = p.slice();
      for (const fall of [0.0001, 0.12, 0.293, 0.42, 0.531, 0.624]) {
        m.userData.pose({ ...unit, hp: 0, z, fall, angle: 1.6 }, 122 / 64 + fall);
        ensure(p.every(Number.isFinite), "non-finite fallen cloth");
        if (fall < 0.001)
          ensure(
            p.every((v, k) => k < f.first || Math.abs(v - before[k]) < 0.02),
            "cloth snapped on death " + id,
          );
      }
      Art.release(m);
    }
    totals.cloth = 6;
    totals.boots = 5;
  }
  testDrape();
  function testHeraldry() {
    const H = FrostHeraldry;
    for (const [symbol, fig] of Art.emblems.charges.entries()) {
      for (const { xy } of fig) {
        const around = xy.map(([x, y]) => new T.Vector2(x, y));
        const area = Math.abs(T.ShapeUtils.area(around));
        const tris = T.ShapeUtils.triangulateShape(around, []);
        const cut = tris.reduce(
          (sum, tri) => sum + Math.abs(T.ShapeUtils.area(tri.map((i) => around[i]))),
          0,
        );
        ensure(
          area > 0 && Math.abs(area - cut) < 1e-5,
          "crossed edges on shield charge " + H.symbols[symbol],
        );
      }
      const device = H.encode({
        ...H.initial(),
        symbol,
        division: symbol % 6,
        trim: symbol % 4,
        metal: symbol % 6,
      });
      const armor = Frost.initial(102).equip;
      armor[9] = FrostArsenal.styled(armor[9], symbol % 3, symbol % 8);
      const crest = Art.warrior(-1, -1, armor, true, null, {
        regalia: { device, badges: symbol % 2 ? 63 : 0, patina: symbol % 4 },
        part: 9,
      });
      const pole = Art.emblems.banner(device, true, symbol % 2 ? -1 : 1);
      const sail = pole.children.find((o) => o.userData.device === device);
      const { position, normal } = sail.geometry.attributes;
      const still = position.array.slice();
      pole.userData.gust(0.92);
      ensure(
        still[0] === position.getX(0) &&
          still[2] === position.getZ(0) &&
          Math.abs(still.at(-1) - position.array.at(-1)) > 0.001,
        "loose flagpole or frozen cloth",
      );
      ensure(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), "invalid fabric");
      scene.add(crest, pole);
      draw();
      Art.release(crest);
      Art.release(pole);
    }
    totals.charges = Art.emblems.charges.length;
  }
  testHeraldry();
  function testGuardRays() {
    const G = FrostGuardFace;
    let count = 0,
      maximum = 0,
      stops = 0,
      peak = 0;
    for (const id of [0, 1, 2, 4])
      for (const skin of [0, 1, 2]) {
        const s = Frost.initial(0);
        s.equip = s.equip.map((item, i) => FrostArsenal.styled(item, i === 0 ? id : i === 9 ? skin : 0, 2));
        const g = new Frost.World(
          s,
          () => {},
          () => 0.765,
        );
        FrostFencing.practice(g, 0, 2);
        g.intro = 0;
        for (const e of g.enemies) e.stun = 20;
        Object.assign(g.h, { x: 0, z: 0, angle: 0 });
        const hero = Art.warrior(-1, -1, s.equip, false);
        scene.add(hero);
        FrostFencing.guard(g, { x: 0, z: 2 }, "key");
        for (let j = 0; j < 79; j++) g.step(0.008);
        FrostBrace.adjust(g, true);
        for (let j = 0; j <= 12; j++) {
          if (j) g.step(0.183 / 12);
          hero.userData.pose(FrostFencing.pose(g), g.time, g);
          hero.updateMatrixWorld(true);
          for (const x of [
            -0.51, -0.395, -0.331, -0.258, -0.142, 0, 0.071, 0.231, 0.328, 0.411, 0.484, 0.511, 0.626,
          ])
            for (const y of [0.95, 1.095, 1.299, 1.479, 1.68, 1.9, 2.08, 2.245]) {
              count++;
              const ray = { x, z: 2, vx: 0, vz: -6 };
              const hit = G.flight(g, ray, g.h, 0.25, 0.167, () => y, 0);
              if (!hit) continue;
              const block = { id, stop: hit.stop, rise: hit.stop.y, angle: 0 };
              const p = FrostFX.surface.intercept(hero, { block, angle: 0 });
              ensure(p && hero.userData.catchers.includes(p.part), "left the shield surface");
              const centre = new T.Vector3(x, y, 2 - 1.5 * hit.fraction);
              const sep = Math.abs(centre.distanceTo(p.world) - 0.167);
              const expected = hero.userData.buckler.localToWorld(new T.Vector3().copy(hit.stop));
              const slide = expected.distanceTo(p.world);
              ensure(
                sep < 0.019 && slide < 0.022,
                "projectile spark detached " + [id, skin, j, x, y, sep, slide],
              );
              maximum = Math.max(maximum, sep);
              peak = Math.max(peak, slide);
              stops++;
            }
        }
        Art.release(hero);
      }
    ensure(count === 16224 && stops > 9500 && stops < 10100, "incomplete bolt sweeps " + [count, stops]);
    Object.assign(totals, { guardRays: count, rimContacts: stops, boltGap: maximum, boltSlide: peak });
  }
  testGuardRays();

  // Leave the previous dents in the mesh. Follow a real AI wind-up through the
  // last approach, the simulation stop and the grip applied on the next draw.
  // Keep an independent radial profile here so a solver returning its
  // intended stop for every frame cannot satisfy the geometry check.
  // Test in the receiver's grip coordinates. Test the actual moving
  // vertices of the hostile head and handle, including the back edge.
  function shieldSection(skin) {
    const G = FrostGuardFace;
    const vs = G.outline(skin);
    const edges = vs.map(([x, y], i) => {
      const [z, w] = vs[(i + 1) % vs.length],
        d = Math.hypot(z - x, w - y);
      const a = (y - w) / d,
        b = (z - x) / d;
      return [a, b, a * x + b * y];
    });
    const cap = FrostShieldRush.face(skin).cap;
    const boss = skin === 2 ? [...G.collar, [0, cap]] : [skin ? [0.164, 0.205] : [0.126, 0.219], [0, cap]];
    const radius = Math.max(...vs.map(([x, y]) => Math.hypot(x, y)));
    const axial = Math.PI / 6,
      half = axial / 2,
      corner = Math.cos(half);
    function depth(x, y, z) {
      if (z > cap || Math.abs(x) > radius || Math.abs(y) > radius) return 0;
      let ratio = 0,
        margin = Infinity;
      for (const [a, b, c] of edges) {
        const s = a * x + b * y;
        if (s >= c) return 0;
        margin = Math.min(margin, c - s);
        ratio = Math.max(ratio, s / c);
      }
      let plate = G.crown(ratio);
      if (skin) {
        const rings = G.rings;
        for (let i = 1; i < rings.length; i++) {
          const [r0, h0] = rings[i - 1],
            [r1, h1] = rings[i];
          if (ratio < r1) continue;
          plate = h1 + ((h0 - h1) * (ratio - r1)) / (r0 - r1);
          break;
        }
      }
      let distance = plate - z;
      if (x * x + y * y < boss[0][0] ** 2) {
        const reach = (Math.hypot(x, y) * Math.cos((Math.abs(Math.atan2(x, y)) % axial) - half)) / corner;
        // A point next to the vertical side of a raised rivet can
        // leave it radially as well as by moving back down the blade.
        let nearest = Infinity,
          inside = false;
        for (let i = 1; i < boss.length; i++) {
          const [a, h] = boss[i - 1],
            [b, k] = boss[i],
            u = b - a,
            v = k - h;
          const t = Math.max(0, Math.min(1, ((reach - a) * u + (z - h) * v) / (u * u + v * v)));
          nearest = Math.min(nearest, Math.hypot(reach - a - t * u, z - h - t * v));
          if (a >= reach && reach >= b && z < h + ((reach - a) * v) / u) inside = true;
        }
        if (inside) distance = Math.max(distance, nearest);
      }
      return Math.max(0, Math.min(distance, margin));
    }
    return depth;
  }
  const readSteel = [0, 1, 2].map(shieldSection);

  function checkSteelDeflection() {
    const inverse = new T.Matrix4(),
      vertex = new T.Vector3();
    const priorRotation = new T.Quaternion(),
      currentRotation = new T.Quaternion();
    const inBody = new T.Matrix4(),
      probe = new T.Vector3();
    let tests = 0,
      worstDepth = 0,
      worstTurn = 0,
      floor = Infinity,
      clearance = Infinity;
    function sample(parts, receiver, hilt, skin, label, frame, first = false) {
      inverse.copy(receiver.matrixWorld).invert().multiply(hilt.matrixWorld);
      inBody.copy(hilt.parent.parent.parent.matrixWorld).invert().multiply(hilt.matrixWorld);
      const world = hilt.matrixWorld.elements;
      let depth = 0,
        gap = Infinity,
        lowest = Infinity;
      const read = readSteel[skin];
      for (const { p } of parts) {
        for (let i = 0; i < p.length; i += 3) {
          vertex.fromArray(p, i);
          lowest = Math.min(
            lowest,
            vertex.x * world[1] + vertex.y * world[5] + vertex.z * world[9] + world[13],
          );
          probe.copy(vertex).applyMatrix4(inBody);
          const h = Math.max(0.781 - probe.y, probe.y - 2.08, 0);
          gap = Math.min(gap, probe.x ** 2 + probe.z ** 2 + h * h);
          vertex.applyMatrix4(inverse);
          depth = Math.max(depth, read(vertex.x, vertex.y, vertex.z));
        }
      }
      hilt.getWorldQuaternion(currentRotation);
      const turn = first ? 0 : priorRotation.angleTo(currentRotation);
      priorRotation.copy(currentRotation);
      ensure(depth < 0.014, "blade entered the board " + [label, frame, depth]);
      ensure(
        lowest > 0.016 && gap > 0.319 ** 2,
        "return through body or ground " + [label, frame, lowest, Math.sqrt(gap)],
      );
      floor = Math.min(floor, lowest);
      clearance = Math.min(clearance, Math.sqrt(gap));
      ensure(turn < 0.275, "grip reversed " + [label, frame, turn]);
      worstTurn = Math.max(worstTurn, turn);
      worstDepth = Math.max(worstDepth, depth);
      tests++;
    }
    const D = FrostFencing,
      Tk = FrostThreat;
    let largest = 0,
      closing = 0,
      snap = 0,
      count = 0,
      past = 0,
      peak = 0;
    const tip = new T.Vector3(),
      point = tip.clone(),
      forecastGrip = tip.clone();
    for (const lord of [false, true])
      for (let zone = 0; zone < 3; zone++) {
        const actor = Art.warrior(lord ? 2 : 0, zone, [], false, null, { elite: 0 });
        const data = actor.userData;
        const parts = data.hitSurface.parts.filter((o) => o.joint === data.hilt);
        ensure(parts.length, "missing hostile blade");
        scene.add(actor);
        for (let skin = 0; skin < 3; skin++) {
          const s = Frost.initial(4);
          s.wins = [1, 1, 1];
          s.sigil = -1;
          s.equip[9] = FrostArsenal.styled(s.equip[9], skin, 2);
          const hero = Art.warrior(-1, -1, s.equip, false);
          scene.add(hero);
          for (const yaw of [-0.23, 0, 0.28])
            for (const d of lord ? [1.735, 2.374, 3.194] : [1.19, 1.421, 1.849]) {
              const label = [lord, zone, skin, yaw, d];
              let at = null;
              const g = new Frost.World(
                s,
                (type, p) => {
                  if (type === "counter") Art.bindSteel.finish(view, p);
                  if (type === "deflect") at = FrostFX.surface.parry(view, p);
                },
                () => 0.81,
              );
              D.practice(g, zone, lord ? 3 : 2);
              const e = g.enemies[0],
                h = g.h;
              g.enemies = [e];
              g.intro = 0;
              const view = { game: g, units: new Map([[e, actor]]), t: 1, hero };
              Object.assign(e, { x: 0, z: d, angle: Math.PI, cool: 9, stun: 2, elite: 0 });
              Object.assign(h, { x: 0, z: 0, angle: yaw });
              D.guard(g, { x: Math.sin(yaw), z: Math.cos(yaw) }, "key");
              if (zone === 1) FrostBrace.adjust(g, true);
              for (let i = 0; i < 67; i++) D.step(g, 1 / 120);
              e.stun = 0;
              const w = (e.wind = lord ? Tk.challenge(g, e, false) : Tk.start(g, e));
              const hit = Tk.forecast(g, e, w);
              if (!hit?.board) {
                past++;
                continue;
              }
              data.bind = null;
              data.carry = data.stand = null;
              // Sample the forecast up to, but not across, impact.
              // Keep the dent from earlier hits on this same shield.
              const sampleFrame = (frame, first = false) =>
                sample(parts, hero.userData.buckler, data.hilt, skin, label, frame, first);
              const frames = lord ? 54 : 34;
              for (let i = frames; i > 0; i--) {
                view.t = 1 - i / 120;
                w.t = w.max - hit.eta + i / 120;
                hero.userData.pose(D.pose(g), view.t, g);
                Art.bindSteel.approach(view, e, actor);
                data.pose(e, view.t, g);
                sampleFrame(-i, i === frames);
              }
              view.t = 1;
              w.t = w.max - hit.eta + 0.0004;
              hero.userData.pose(D.pose(g), 1, g);
              const before = hero.userData.buckler.localToWorld(point.copy(hit.board)).clone();
              actor.position.set(e.x, 0, e.z);
              actor.rotation.y = e.angle;
              Art.bindSteel.approach(view, e, actor);
              data.pose(e, 1, g);
              const prior = data.bind?.solution;
              ensure(prior, "no forecast grip " + label);
              data.hilt.localToWorld(forecastGrip.copy(prior.edge));
              view.t = 1.0006;
              Tk.advance(g, e, w, 0.0006);
              ensure(at, "no steel impact " + label);
              data.pose(e, view.t, g);
              hero.userData.pose(D.pose(g), view.t, g);
              const lock = data.bind;
              ensure(lock?.solution, "no landed grip " + label);
              const gap = data.hilt.localToWorld(tip.copy(lock.solution.edge)).distanceTo(lock.hit);
              const err = before.distanceTo(lock.hit);
              const c = forecastGrip.distanceTo(lock.hit);
              const board = hero.userData.buckler.localToWorld(point.copy(hit.board));
              const drift = before.distanceTo(board);
              ensure(
                gap < 0.001 && err < 0.018 && c < 0.02 && drift < 0.003,
                "steel detached " + [...label, gap, err, c, drift],
              );
              largest = Math.max(largest, gap);
              peak = Math.max(peak, err);
              closing = Math.max(closing, c);
              snap = Math.max(snap, drift);
              sampleFrame(0);
              // Use the game loop to release the push, lower the arms
              // and recover under the attacker's actual follow-through.
              for (let i = 1; i <= 36; i++) {
                g.step(1 / 120);
                view.t += 1 / 120;
                hero.userData.pose(D.pose(g), view.t, g);
                data.pose(e, view.t, g);
                sampleFrame(i);
              }
              count++;
            }
          Art.release(hero);
        }
        Art.release(actor);
      }
    ensure(count === 155 && past === 7, "unexplained shield passes " + [count, past]);
    Object.assign(totals, {
      heldSteel: count,
      heldFrames: tests,
      heldDepth: worstDepth,
      heldRotation: worstTurn,
      heldFloor: floor,
      heldClearance: clearance,
      heldBypass: past,
      heldGap: largest,
      heldDent: peak,
      heldTravel: closing,
      heldSnap: snap,
    });
  }
  checkSteelDeflection();

  // A wound and a shield stop belong to disjoint sets of triangles.
  // Track the release as well as the marked frame: choosing opposite
  // wrist rotations on consecutive poses can hide a perfect contact.
  function checkWornSurfaces() {
    const D = FrostFencing,
      Tk = FrostThreat;
    const at = new T.Vector3(),
      grip = new T.Vector3();
    const current = new T.Quaternion(),
      previous = new T.Quaternion();
    const types = new Set(),
      parts = new Set();
    let poses = 0,
      hits = 0,
      passes = 0,
      turn = 0,
      gap = 0,
      closing = 0;
    for (const lord of [false, true])
      for (let zone = 0; zone < 3; zone++) {
        const actor = Art.warrior(lord ? 2 : 0, zone, [], false, null, { elite: 0 });
        const data = actor.userData;
        scene.add(actor);
        for (let id = 0; id < 7; id++) {
          const s = Frost.initial(4);
          s.wins = [1, 1, 1];
          s.sigil = -1;
          s.equip[0] = FrostArsenal.styled(s.equip[0], id, 2);
          if (id === 4 || id === 6)
            for (const slot of [1, 2, 4, 5, 6, 7, 10])
              s.equip[slot] = FrostArsenal.styled(s.equip[slot], id === 4 ? 1 : 2, 2);
          const hero = Art.warrior(-1, -1, s.equip, false);
          const rig = hero.userData;
          scene.add(hero);
          for (const yaw of [-0.83, 0, 0.36, 2.224])
            for (const guard of id === 0 ? [false, true] : [false])
              for (const d of lord ? [1.747, 2.447, 3.234] : [1.24, 1.45, 1.803]) {
                let mark;
                const note = [lord, zone, id, yaw, guard, d].join("/");
                const g = new Frost.World(
                  s,
                  (event, p) => {
                    if (event === "counter") Art.bindSteel.finish(view, p);
                    if (event === "contact" && p.defender) {
                      mark = FrostFX.surface.resolve(view, p);
                      FrostRewind.mark(view, p, mark);
                    }
                  },
                  () => 0.81,
                );
                D.practice(g, zone, lord ? 3 : 2);
                g.intro = 0;
                const e = g.enemies[0],
                  h = g.h;
                const view = { game: g, units: new Map([[e, actor]]), hero, t: 1, fx: [], quality: "fast" };
                g.enemies = [e];
                Object.assign(e, { x: 0, z: d, angle: Math.PI, cool: 9, stun: 0, elite: 0 });
                Object.assign(h, { x: 0, z: 0, angle: yaw });
                if (guard) {
                  D.guard(g, { x: Math.sin(yaw), z: Math.cos(yaw) }, "key");
                  for (let i = 0; i < 67; i++) D.step(g, 1 / 120);
                }
                const w = (e.wind = lord ? Tk.challenge(g, e, false) : Tk.start(g, e));
                const hit = Tk.forecast(g, e, w);
                if (hit?.board) continue;
                ensure(hit, "lost forecast " + note);
                data.bind = data.carry = data.stand = null;
                const visit = (first) => {
                  data.pose(e, view.t, g);
                  data.hilt.getWorldQuaternion(current);
                  if (!first) {
                    const a = current.angleTo(previous);
                    ensure(a < 0.357, "abrupt wrist " + [note, poses, a]);
                    turn = Math.max(turn, a);
                  }
                  previous.copy(current);
                  poses++;
                };
                actor.position.set(e.x, 0, e.z);
                actor.rotation.y = e.angle;
                const frames = id === 0 && d !== (lord ? 2.447 : 1.45) ? (lord ? 56 : 34) : 0;
                for (let i = frames; i >= 0; i--) {
                  view.t = 1 - i / 120;
                  w.t = w.max - hit.eta + (i ? i / 120 : 0.0006);
                  rig.pose(D.pose(g), view.t, g);
                  Art.bindSteel.approach(view, e, actor);
                  visit(i === frames);
                }
                ensure(data.bind?.solution, "missing grip " + note);
                data.hilt.localToWorld(grip.copy(data.bind.solution.edge));
                view.t += 0.001;
                Tk.advance(g, e, w, 0.001);
                const spot = rig.hitSurface.spot;
                ensure(
                  mark?.garment && spot && rig.worn.includes(spot.part) && !rig.catchers.includes(spot.part),
                  "wound landed on held weapon " + note,
                );
                const label = view.rewindImpact;
                ensure(
                  label?.defender && label.garment === mark.garment && label.material === mark.material,
                  "stale garment " + note,
                );
                ensure(
                  s.equip.some((item, j) => FrostArsenal.names[j][item.imprint?.skin || 0] === label.garment),
                  "caption used an unequipped item " + note,
                );
                types.add(label.coating || label.material);
                parts.add(label.garment);
                visit(false);
                const lock = data.bind;
                ensure(lock?.wound && lock.solution, "missed armour " + note);
                gap = Math.max(
                  gap,
                  data.hilt.localToWorld(at.copy(lock.solution.edge)).distanceTo(spot.world),
                );
                closing = Math.max(closing, grip.distanceTo(spot.world));
                ensure(gap < 0.001 && closing < 0.025, "separated weapon edge " + [note, gap, closing]);
                if (guard) passes++;
                hits++;
                if (frames)
                  for (let i = 1; i <= 41; i++) {
                    g.step(1 / 120);
                    view.t += 1 / 120;
                    rig.pose(D.pose(g), view.t, g);
                    visit(false);
                  }
              }
          Art.release(hero);
        }
        Art.release(actor);
      }
    ensure(
      hits === 554 && passes === 50 && poses === 8085 && parts.size >= 10 && types.size >= 6,
      "missing worn layers " + [hits, passes, Array.from(parts), Array.from(types)],
    );
    totals.worn = { hits, passes, poses, types: [...types], parts: [...parts], turn, closing, gap };
  }
  checkWornSurfaces();

  function checkHeldGuards() {
    const D = FrostFencing,
      vec = () => new T.Vector3();
    let samples = 0,
      hits = 0,
      overlaps = 0;
    for (let skin = 0; skin < 3; skin++)
      for (const id of [0, 1, 2, 4]) {
        const initial = Frost.initial(0);
        initial.equip[0] = FrostArsenal.styled(initial.equip[0], id, 0);
        initial.equip[9] = FrostArsenal.styled(initial.equip[9], skin, 3);
        const hero = Art.warrior(-1, -1, initial.equip, false);
        scene.add(hero);
        const off = hero.userData.buckler;
        // Include a strike while two shields already touch, with and
        // without a ward absorbing the life cost.
        for (const [phi, mounted, ward] of [
          [-1.05],
          [-0.46],
          [0],
          [0.47],
          [1.038],
          [0, true],
          [0, true, true],
        ]) {
          const g = new Frost.World(
            initial,
            () => {},
            () => 0.639,
          );
          ensure(D.practice(g, 0, mounted ? 7 : 2), "guard practice");
          const enemy = g.enemies[0],
            h = g.h;
          g.intro = 0;
          for (const u of g.enemies) {
            // A stunned sentinel drops its board. Keep the shield tutor
            // awake while freezing the other practice actors in place.
            u.cool = 80;
            u.stun = mounted && u === enemy ? 0 : 50;
          }
          Object.assign(h, { x: 0, z: 0, angle: 0 });
          if (mounted) Object.assign(enemy, { x: 0, z: 1.756, angle: Math.PI });
          ensure(D.guard(g, { x: 0, z: 4 }, "Shift"), "raise");
          const pose = () => {
            hero.userData.pose(D.pose(g), g.time);
            return off.localToWorld(vec().set(0, 0, 0.36));
          };
          for (let j = 0; j < 50; j++) g.step(1 / 120);
          for (let k = 0; k < 3; k++) {
            const ids = [id, skin, phi, k].join("/");
            const foe = mounted
              ? { kind: 0, x: 0, z: h.z + 1.891 }
              : Object.assign(enemy, {
                  x: h.x + 1.773 * Math.sin(phi),
                  z: h.z + 1.773 * Math.cos(phi),
                  angle: phi + Math.PI,
                });
            h.hp = 500;
            const p = pose(),
              prior = D.incomingGuard(g, foe);
            ensure(prior, "lost guard " + ids);
            const aim = FrostFX.surface.intercept(hero, { block: prior, angle: h.angle }).world.clone();
            if (ward) h.ward = 99;
            g.hurt(20, foe, "claw", foe);
            ensure(g.art.block?.endure, "missed block " + ids);
            if (mounted && k === 0) ensure(g.art.block.support, "absent shield pressure " + ids);
            if (g.art.block.support) overlaps++;
            const prev = pose();
            const spot = FrostFX.surface.intercept(hero, { block: g.art.block, angle: h.angle });
            ensure(spot && hero.userData.catchers.includes(spot.part), "missed shield " + ids);
            ensure(
              prev.distanceTo(p) < 0.002 && spot.world.distanceTo(aim) < 0.002,
              "snapped on contact " + ids,
            );
            hits++;
            const at = (v) => v.sub(vec().set(h.x, 0, h.z));
            let old = at(prev);
            for (let j = 0; j < 45; j++) {
              g.step(1 / 120);
              const q = at(pose());
              ensure(q.length() < 3 && q.distanceTo(old) < 0.116, "unstable wrist " + ids + "/" + j);
              old = q;
              samples++;
            }
            if (!g.art.guard) break;
          }
        }
        Art.release(hero);
      }
    ensure(
      hits === 252 && overlaps === 72 && samples === 11340,
      "guard coverage " + [hits, overlaps, samples],
    );
    Object.assign(totals, { heldBlows: hits, heldFrames: samples, heldPress: overlaps });
  }
  checkHeldGuards();
  async function checkInterception() {
    const defaults = { ...unit, stun: 0 };
    const H = FrostHeraldry;
    let runs = 0,
      maximum = 0;
    for (const elite of [0, 2]) {
      const guards = [0, 1, 2].map((zone) => Art.warrior(0, zone, [], false, null, { elite }));
      for (let id = 0; id < 7; id++) {
        const kit = Frost.initial(100).equip;
        kit[0] = FrostArsenal.styled(kit[0], id, 3);
        kit[9] = FrostArsenal.styled(kit[9], id % 3, 3);
        const regalia = elite ? { device: H.max - 2, badges: 63, patina: 1 } : null;
        const hero = Art.warrior(-1, -1, kit, false, null, { regalia });
        scene.add(hero);
        for (const angle of [-1.491, -0.58, 0, 0.63, 1.462]) {
          for (const range of elite ? [0.99, 1.384, 2.318] : [0.891, 1.305, 1.91]) {
            const h = { ...defaults, angle, x: 1.257, z: -1.44 };
            const foe = {
              ...defaults,
              x: h.x,
              z: h.z + range,
              angle: Math.PI + (elite ? 0.788 : 0),
              swing: 0.32,
              elite,
              kind: 0,
            };
            const g = { art: { guard: 0.335 }, h, s: { equip: kit } };
            const block = FrostFencing.incomingGuard(g, foe);
            const action = { id, guard: 0, recoil: 1, block, weight: 0, strike: 0, drawing: 0, held: false };
            hero.userData.pose({ ...h, action }, 1);
            const hit = FrostFX.surface.intercept(hero, { block, angle });
            ensure(
              hit && hero.userData.catchers.includes(hit.part),
              "blow missed the receiving equipment " + id,
            );
            const stop = hit.world;
            for (const [zone, actor] of guards.entries()) {
              const d = actor.userData;
              const view = { units: new Map([[foe, actor]]), t: 1, game: g, hero };
              const context = [zone, id, elite, angle, range].join("/");
              if (angle === 0) {
                g.zone = zone;
                const incoming = { ...foe, swing: 0, angle: Math.PI };
                const attack = FrostThreat.start(g, incoming);
                const preview = { ...incoming, wind: attack };
                const prediction = FrostThreat.forecast(g, incoming, attack);
                ensure(prediction, "missed a standing guard " + context);
                attack.t = attack.max - prediction.eta + 0.0005;
                Art.bindSteel.approach(view, preview, actor);
                actor.userData.pose(preview, 0.9995);
                ensure(d.bind?.solution, "missing last frames of windup " + context);
                const near = d.hilt.localToWorld(d.bind.solution.edge.clone());
                const closingGap = near.distanceTo(stop);
                ensure(closingGap < 0.039, "jumped at interception " + context + " by " + closingGap);
              }
              Art.bindSteel.intercept(view, foe.x, foe.z, stop, Math.PI, true);
              actor.userData.pose(foe, 1);
              const point = d.hilt.localToWorld(d.bind.solution.edge.clone());
              const gap = point.distanceTo(stop);
              ensure(gap < 0.018, "steel missed the guard " + context + " by " + gap);
              maximum = Math.max(maximum, gap);
              if (angle === 0 && zone === 0) {
                scene.add(actor);
                draw();
                actor.removeFromParent();
                actor.userData.pose({ ...foe, swing: 0.25 }, 1.07);
                const recoil = d.hilt.localToWorld(d.bind.solution.edge.clone());
                ensure(recoil.distanceTo(stop) > 0.023, "no blade recoil " + context);
                actor.userData.pose({ ...foe, swing: 0 }, 1.39);
                ensure(!d.bind, "stale attacker pose " + context);
              }
              runs++;
            }
            hero.userData.pose({ ...h, action: { ...action, recoil: 0.73 } }, 1.064);
            const peak = hero.userData.buckler.getWorldPosition(new T.Vector3());
            hero.userData.pose({ ...h, action: { ...action, recoil: 0.73 } }, 1.064);
            ensure(
              peak.distanceTo(hero.userData.buckler.getWorldPosition(new T.Vector3())) < 0.00001,
              "shoulder drift " + id,
            );
          }
        }
        Art.release(hero);
      }
      for (const actor of guards) Art.release(actor);
    }
    const sounds = async (id, sign) => {
      const ctx = new OfflineAudioContext(2, 21200, 32000);
      const music = FrostMusic.create(ctx);
      music.deflect(
        { id, shield: id % 3, strong: id !== 6, missile: id === 3, load: 0.94, boss: false },
        sign * 0.71,
      );
      const clip = await ctx.startRendering();
      return [0, 1].map((i) => {
        const wave = clip.getChannelData(i);
        let power = 0;
        for (const sample of wave) power += sample * sample;
        return Math.sqrt(power / wave.length);
      });
    };
    for (const [id, side] of [
      [0, 1],
      [2, -1],
      [3, 1],
      [5, -1],
      [6, 1],
    ]) {
      const [l, r] = await sounds(id, side);
      ensure(
        Math.min(l, r) > 0.001 && (side > 0 ? r > 2 * l : l > 2 * r),
        "guard panned away from contact " + id,
      );
    }
    totals.binds = runs;
    totals.maxErrorMM = Number((maximum * 1000).toFixed(3));
  }
  await checkInterception();
  function checkEngage() {
    const keys = [
        [161, 174, 201, 202, 173],
        [202, 217, 234, 251, 209],
        [134, 145, 165, 168, 138],
      ],
      hooks = [0, 1, 2, 5, 6];
    let count = 0,
      frames = 0,
      grips = 0,
      largest = 0,
      peak = 0,
      heel = 100,
      eddy = 100,
      flat = 100;

    const main = new T.Vector3(),
      rear = main.clone(),
      aim = main.clone(),
      m = new T.Matrix4();
    for (let i = 0; i < hooks.length; i++) {
      const id = hooks[i];
      for (let zone = 0; zone < 3; zone++) {
        const s = Frost.initial(10);
        s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 4);
        s.equip[9] = FrostArsenal.styled(s.equip[9], zone, 1, 4);
        s.wins = [1, 1, 1];
        const hero = Art.warrior(-1, -1, s.equip),
          foe = Art.warrior(0, zone, [], false, null, { elite: 0 });
        scene.add(hero, foe);
        const front = hero.userData.hilt;
        const edge = hero.userData.hitSurface.parts.filter((p) => p.joint === front);
        const upper = front.parent.parent.parent;
        for (const offset of [-5, 0, 6]) {
          let clash = null;
          const g = new Frost.World(
            s,
            (evt, p) => {
              if (evt === "bind") clash = p;
            },
            () => 0.5,
          );
          ensure(FrostFencing.practice(g, zone, 2), "practice");
          g.intro = 0;
          const e = g.enemies[0],
            h = g.h;
          g.enemies = [e];
          const yaw = offset * 0.42;
          const d = 1.293;
          Object.assign(h, { x: -1, z: 0.237, angle: yaw });
          Object.assign(e, {
            x: h.x + d * Math.sin(yaw),
            z: h.z + d * Math.cos(yaw),
            angle: yaw + Math.PI,
            elite: 0,
            kind: 0,
            cool: 0,
            stun: 0,
          });
          FrostImpact.prepare(g, e);
          e.wind.t = (keys[zone][i] + offset) * 0.001;
          const view = { game: g, hero, units: new Map([[e, foe]]), fx: [], quality: "fast", t: 2 };
          g.use(0);
          const c = g.art.cut;
          ensure(c.crossing, "no window " + [id, zone, offset]);
          for (let n = 0; n < 78; n++) {
            view.t = 2 + n / 180;
            if (!clash) g.step(1 / 180);
            else c.age += 1 / 180;
            if (c.age >= c.life) break;
            if (clash && !foe.userData.bind?.crossed) {
              const q = FrostFX.surface.crossing(view, clash);
              ensure(q, "no fitted surface " + [id, zone, offset]);
              foe.userData.pose(e, view.t);
              const data = foe.userData,
                lock = data.bind;
              ensure(lock?.solution, "no fitted foe " + [id, zone, offset]);
              const tip = data.hilt.localToWorld(lock.solution.edge.clone());
              const gap = tip.distanceTo(lock.hit);
              const drift = lock.hit.distanceTo(aim.copy(clash.point));
              largest = Math.max(largest, gap);
              peak = Math.max(peak, drift);
              ensure(
                gap < 0.001 && drift < 0.151,
                "physical edge lost the stop " + [id, zone, offset, gap, drift],
              );
              count++;
            }
            hero.userData.pose(FrostFencing.pose(g), view.t);
            main.set(0, 0, 0).applyMatrix4(front.matrixWorld);
            m.copy(upper.matrixWorld).invert().multiply(front.matrixWorld);
            for (const part of edge)
              for (let j = 0; j < part.p.length; j += 15) {
                aim.fromArray(part.p, j).applyMatrix4(m);
                if (aim.y > 1.71) eddy = Math.min(eddy, Math.hypot(aim.x, aim.y - 2.013, aim.z));
                if (aim.y > 1.13 && aim.y <= 1.71) flat = Math.min(flat, Math.hypot(aim.x, aim.z));
              }
            if (id === 5) {
              rear.set(0, -0.428, 0).applyMatrix4(hero.userData.buckler.parent.matrixWorld);
              front.worldToLocal(rear);
              const error = Math.hypot(rear.x, rear.z);
              ensure(error < 0.0001, "axe shaft left hand " + [id, zone, offset, n, rear.y, error]);
              grips++;
            }
            heel = Math.min(heel, Art.motion.support(edge));
            frames++;
          }
          foe.userData.bind = null;
          FrostFX.wear.clear(hero);
        }
        draw();
        Art.release(hero);
        Art.release(foe);
      }
    }
    ensure(count === 45 && grips > 530, "missing live contacts or second hand");
    ensure(
      heel > 0.048 && eddy > 0.29 && flat > 0.27,
      "crossguard inside floor, helm or coat " + [heel, eddy, flat],
    );
    const mm = (n) => Number((n * 1000).toFixed(2));
    totals.engage = {
      count,
      frames,
      grips,
      gap: mm(largest),
      adjustment: mm(peak),
      clearance: [heel, eddy, flat].map(mm),
    };
  }
  checkEngage();
  async function checkCrossSound() {
    for (const arm of [0, 1, 2, 5, 6]) {
      const ctx = new OfflineAudioContext(2, 21024, 32000);
      const sign = arm % 2 ? 1 : -1;
      const music = FrostMusic.create(ctx);
      music.cross(
        {
          arm,
          style: arm % 3,
          angle: 0.21,
          force: 1.51,
          point: { arm, material: arm === 5 ? "wood" : "plate" },
        },
        sign * 0.627,
      );
      const clip = await ctx.startRendering();
      const [left, right] = [0, 1].map((i) => {
        const row = clip.getChannelData(i);
        let peak = 0,
          power = 0;
        for (const n of row) {
          power += n * n;
          peak = Math.max(peak, Math.abs(n));
        }
        ensure(peak < 0.939 && peak > 0.006, "clipped or silent blade " + [arm, i, peak]);
        return Math.sqrt(power / row.length);
      });
      ensure(
        sign > 0 ? right > left * 1.5 : left > right * 1.5,
        "clash sound on wrong side " + [arm, left, right],
      );
    }
  }
  await checkCrossSound();
  // Exercise rendered triangles, independent of the solver's simplified
  // blade and its grid. Omit glow and the sword itself, including its
  // guard. Include the wearer's plate, shoulders, hood and gauntlets.
  function bladeBodies(hero, enemy, arms) {
    const vec = () => new T.Vector3();
    const shape = (m) => {
      const { geom, parts } = m.userData.hitSurface;
      const groups = parts
        .filter((p) => !arms.includes(p.joint) && geom.attributes.finish.getX(p.offset / 3) !== 2)
        .map((p) => ({
          joint: p.joint,
          box: new T.Box3().setFromArray(p.p),
          start: p.indexStart,
          end: p.indexStart + p.indexCount,
        }));
      return { actor: m, pos: geom.attributes.position, indices: geom.index.array, groups };
    };
    const bodies = [shape(hero), shape(enemy)],
      ray = new T.Ray(),
      a = vec(),
      b = vec(),
      c = vec(),
      point = vec(),
      inv = new T.Matrix4();
    const worldBox = new T.Box3(),
      rayBox = new T.Box3();
    function check(from, to, body, first = 0.25, last = 1.92) {
      const { actor, pos, indices, groups } = body;
      inv.copy(actor.matrixWorld).invert();
      ray.origin.copy(from).applyMatrix4(inv);
      ray.direction.subVectors(to, from).transformDirection(inv);
      const scale = actor.scale.x;
      rayBox.setFromPoints([from, to]);
      for (const { joint, box, start, end } of groups) {
        worldBox.copy(box).applyMatrix4(joint.matrixWorld);
        if (!rayBox.intersectsBox(worldBox)) continue;
        for (let i = start; i < end; i += 3) {
          a.fromBufferAttribute(pos, indices[i]);
          b.fromBufferAttribute(pos, indices[i + 1]);
          c.fromBufferAttribute(pos, indices[i + 2]);
          if (!ray.intersectTriangle(a, b, c, false, point)) continue;
          const t = ray.origin.distanceTo(point) * scale;
          if (t >= first && t <= last) return t;
        }
      }
      return 0;
    }
    return { bodies, check };
  }
  function exerciseEdge(id) {
    const vec = () => new T.Vector3();
    let view, landed;
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "backswing") FrostFX.blades.event(view, type, p);
        if (type === "contact" && !landed) {
          landed = p;
          FrostFX.surface.resolve(view, p);
        }
      },
      () => 0.594,
    );
    g.s.wins[0] = g.s.wins[1] = 1;
    FrostArsenal.refit(g, 0, id, 3);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    const enemy = Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 0 }));
    const { hilt } = hero.userData;
    const { bodies, check } = bladeBodies(hero, enemy, [hilt]);
    let poses = 0,
      contacts = 0,
      approaches = 0,
      traces = 0;
    const end = vec(),
      back = vec(),
      expected = vec();
    const base = vec(),
      tip = vec(),
      diff = vec(),
      tmp = vec(),
      rot = new T.Quaternion(),
      prev = new T.Quaternion();
    // Angled pauldron, head on, under the other arm, behind the shield.
    // Oblique guards also expose the back of the striking head.
    const directions = id ? [0.224, 0, -0.648, 1.761] : [0.224];
    const gaps = id
      ? [1.183, 1.425, 1.792, 2.351, 2.84, 2.949]
      : [1.183, 1.425, 1.792, 2.091, 2.351, 2.677, 2.949];
    // The first frame of a turn inherits the hand and shield that
    // were visible before targeting. Check both winding directions,
    // a close reach and a full extension against the same armour.
    const starts = directions.map((yaw) => [yaw, 0, [0, 1, 2], gaps]);
    for (const sign of [-1, 1]) {
      starts.push([0.224, sign * 3.12, [0, 2], [1.183, 2.241]]);
      starts.push([0.224, sign * 1.5, [1], [1.183]]);
    }
    // Clear the opposing blade as the wrist swings past it.
    if (id) starts.push([0.224, 1.5, [0, 1, 2], [1.846]]);
    let turning = 0;
    const { buckler } = hero.userData;
    for (const [yaw, facing, combos, distances] of starts)
      for (const combo of combos)
        for (const dist of distances) {
          ensure(FrostFencing.practice(g, 1, 0, !!g.practice), "training");
          const e = g.enemies[0],
            h = g.h;
          g.intro = 0;
          Object.assign(e, { x: 0, z: dist, angle: Math.PI + yaw, elite: 0, ward: 0 });
          Object.assign(h, { x: 0, z: 0, angle: facing, combo: combo ? combo - 1 : 2 });
          g.combo = combo ? 0.93 : 0;
          g.sight = e;
          hero.userData.pose(h, 0, g);
          enemy.userData.pose(e, 0, g);
          hero.updateMatrixWorld(true);
          enemy.updateMatrixWorld(true);
          view = {
            game: g,
            hero,
            impactId: 0,
            quality: "fine",
            units: new Map([[e, enemy]]),
            fx: [],
            timed(o, life, tick) {
              this.fx.push({ o, life, tick });
              scene.add(o);
            },
          };
          landed = null;
          g.use(0, e);
          const trail = view.fx[0];
          if (dist > 2.9) {
            ensure(!trail && !g.art.cut && g.target === e, "attacked beyond approach distance");
            approaches++;
            continue;
          }
          ensure(trail, "missing edge trail " + [id, combo, dist]);
          if (!id) expected.set(0, 1.92, 0);
          else {
            const { x, y } = Art.armaments.faces[id];
            expected.set((combo === 1 ? -1 : 1) * x, y, 0);
          }
          const guard = facing && {
            grip: hilt.getWorldPosition(vec()),
            edge: hilt.localToWorld(expected.clone()),
            board: buckler.getWorldPosition(vec()),
            rotation: buckler.getWorldQuaternion(new T.Quaternion()),
          };
          hilt.getWorldQuaternion(prev);
          for (let i = 0; i < 80; i++) {
            g.step(id && !facing ? 1 / 90 : 1 / 120);
            const cut = g.art.cut;
            if (!cut) break;
            enemy.userData.pose(e, cut.age, g);
            hero.userData.pose(FrostFencing.pose(g), cut.age, g);
            hero.updateMatrixWorld(true);
            enemy.updateMatrixWorld(true);
            base.setFromMatrixPosition(hilt.matrixWorld);
            hilt.localToWorld(tip.copy(expected));
            hilt.getWorldQuaternion(rot);
            const u = cut.age - (cut.bite?.at ?? cut.wind);
            const label = [id, combo, dist, yaw, facing, u];
            if (guard && !i) {
              const hand = base.distanceTo(guard.grip);
              const edge = tip.distanceTo(guard.edge);
              const board = buckler.getWorldPosition(tmp).distanceTo(guard.board);
              const twist = buckler.getWorldQuaternion(new T.Quaternion()).angleTo(guard.rotation);
              const sweep = rot.angleTo(prev);
              const remaining = hero.rotation.y / facing;
              ensure(
                remaining > 0.7 && remaining < 1 && hand < 0.3 && edge < 1.04 &&
                  board < 0.37 && twist < 0.46 && sweep < 0.5,
                "opening guard jumped " + [...label, hand, edge, board, twist, sweep, remaining],
              );
              const held = [hilt, buckler].map((m) => m.matrixWorld.clone());
              hero.userData.pose(FrostFencing.pose(g), cut.age, g);
              hero.updateMatrixWorld(true);
              for (const [j, m] of [hilt, buckler].entries())
                ensure(m.matrixWorld.elements.every((x, k) => Math.abs(x - held[j].elements[k]) < 1e-5),
                  "redrawn grip drifted " + [j, ...label]);
            }
            ensure(rot.angleTo(prev) < 0.85, "blade twist " + label);
            prev.copy(rot);
            for (const body of bodies) {
              let depth;
              if (id) {
                const length = id === 1 ? 1.87 : 1.53;
                hilt.localToWorld(end.set(0, length, 0));
                hilt.localToWorld(back.set(-expected.x, expected.y, 0));
                depth =
                  check(base, end, body, 0.25, length) ||
                  check(
                    back,
                    tip,
                    body,
                    0.012,
                    2 * Math.abs(expected.x) - (body.actor === hero ? 0.003 : 0.04),
                  );
              } else depth = check(base, tip, body);
              ensure(
                !depth,
                "blade crossed " +
                  (body.actor === hero ? "self" : "target") +
                  " at " +
                  depth +
                  " for " +
                  label,
              );
            }
            poses++;
            trail.tick(cut.age / trail.life);
            if (trail.o.visible && cut.age <= cut.wind + cut.half) {
              const pos = trail.o.geometry.attributes.position;
              tmp.fromBufferAttribute(pos, pos.count - 1);
              ensure(tip.distanceTo(tmp) < 0.004, "detached sword trail " + label);
              if (!facing) traces++;
            }
            if (!u && cut.bite) {
              const spot = enemy.userData.hitSurface.spot;
              ensure(spot, "missing blade contact " + label);
              hilt.worldToLocal(diff.copy(spot.world));
              ensure(
                id
                  ? diff.distanceTo(expected) < 0.008
                  : Math.abs(diff.z) < 0.008 && Math.abs(diff.x) < 0.293 && diff.y > 0.42 && diff.y < 1.953,
                "edge missed " + label + " " + diff.toArray(),
              );
              if (facing) {
                ensure(Math.abs(hero.rotation.y - cut.angle) < 1e-6, "unaligned edge " + label);
                turning++;
              } else contacts++;
            }
          }
          ensure(landed, "sword passed through target");
          trail.tick(1);
          ensure(!trail.o.visible, "trail outlived cut");
          FrostFX.wear.clear(enemy);
          for (const f of view.fx) Art.release(f.o);
        }
    ensure(
      contacts === (gaps.length - 1) * 3 * directions.length &&
        turning === (id ? 13 : 10) && approaches === 3 * directions.length &&
        traces > 150 * directions.length,
      "incomplete arc coverage " + [contacts, turning, approaches, traces],
    );
    totals[["swords", "axes", "hammers"][id]] = { contacts, turning, approaches, traces, poses };
    Art.release(hero);
    Art.release(enemy);
  }
  for (const id of [0, 1, 2]) exerciseEdge(id);
  function exerciseSabers(zone, guard) {
    const vec = () => new T.Vector3();
    let view, hero, enemy;
    const impacts = [];
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "backswing") FrostFX.blades.event(view, type, p);
        if (type === "contact" || type === "shieldHit") {
          if (p.point?.arm !== 6) return;
          if (p.block) {
            blocks++;
            FrostFX.surface.shield(view, p);
          } else FrostFX.surface.resolve(view, p);
          const at = enemy.userData.hitSurface.spot;
          impacts.push({ age: g.art.cut.age, point: at?.world.clone(), side: p.yaw < 0 ? 1 : 0 });
        }
      },
      () => 0.594,
    );
    g.s.wins.fill(1);
    FrostArsenal.refit(g, 0, 6, 3);
    hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    enemy = Art.contours.actor(() => Art.warrior(0, zone, [], false, null, { elite: 0 }));
    const arms = [hero.userData.hilt, hero.userData.secondBlade];
    const local = vec(),
      a = vec(),
      b = vec(),
      tmp = vec(),
      near = vec(),
      tip = vec();
    const { bodies, check } = bladeBodies(hero, enemy, arms);
    // Sample three chords through the actual curved metal in the grip
    // frame. Leave 29 mm of the tapered point free to embed on a hit.
    const chords = [
      [0, 0.296, 0],
      [0.017, 0.735, 0],
      [-0.064, 1.027, 0],
      [-0.171, 1.186, 0],
    ].map((v) => new T.Vector3(...v));
    const line = new T.Line3(a, b);
    const prev = arms.map(() => new T.Quaternion()),
      rot = prev[0].clone();
    const last = arms.map(() => vec());
    let hit = 0,
      samples = 0,
      poses = 0,
      blocks = 0;
    const angles = guard ? [0, 0.29, -0.31] : [0.224, 0, -0.648, 1.761];
    const distances = guard ? [1.502, 1.821, 2.113, 2.329] : [1.183, 1.425, 1.792, 2.119, 2.241, 2.339];
    const gap = (a) => Math.round(a * 1e4) / 1e4;
    // The rear wrist can circle a shield while the other hand is
    // already in reach. Include the paired finisher in both directions.
    const starts = angles.map((yaw) => [yaw, 0]);
    if (zone === (guard ? 0 : 1))
      for (const bearing of [Math.PI, -1.65, 1.65, 0.41, -0.41]) starts.push([0, bearing]);
    for (const [yaw, bearing] of starts)
      for (const combo of [0, 1, 2])
        for (const dist of distances) {
          ensure(FrostFencing.practice(g, zone, guard ? 7 : 0, !!g.practice), "dual practice");
          const e = g.enemies[0],
            h = g.h;
          g.intro = 0;
          Object.assign(e, { x: 0, z: dist, angle: Math.PI + yaw, elite: 0, ward: 0 });
          Object.assign(h, { x: 0, z: 0, angle: bearing, combo: combo ? combo - 1 : 2 });
          g.combo = combo ? 0.93 : 0;
          g.sight = e;
          if (guard) {
            e.buckler.hp = 600;
            g.ai = () => {};
          }
          hero.userData.pose(h, 0, g);
          enemy.userData.pose(e, 0, g);
          hero.updateMatrixWorld(true);
          enemy.updateMatrixWorld(true);
          view = {
            game: g,
            hero,
            impactId: 0,
            quality: "fine",
            units: new Map([[e, enemy]]),
            fx: [],
            timed(o, life, tick) {
              this.fx.push({ o, life, tick });
              scene.add(o);
            },
          };
          const key = [zone, guard, yaw, bearing, combo, dist];
          impacts.length = 0;
          g.use(0, e);
          const c = g.art.cut;
          ensure(c?.id === 6, "no pair " + key);
          for (const [i, arm] of arms.entries()) {
            arm.getWorldQuaternion(prev[i]);
            arm.getWorldPosition(last[i]);
          }
          for (let j = 0; j < 80; j++) {
            g.step(1 / 120);
            if (!g.art.cut) break;
            enemy.userData.pose(e, c.age, g);
            hero.userData.pose(FrostFencing.pose(g), c.age, g);
            hero.updateMatrixWorld(true);
            enemy.updateMatrixWorld(true);
            // A camera change can draw an identical attack age again.
            // The two blades must stay on the same side of the rim.
            if (bearing && j < 11) {
              const held = arms.map((arm) => arm.matrixWorld.clone());
              hero.userData.pose(FrostFencing.pose(g), c.age, g);
              hero.updateMatrixWorld(true);
              for (const [i, arm] of arms.entries())
                ensure(
                  arm.matrixWorld.elements.every((x, n) => Math.abs(x - held[i].elements[n]) < 1e-5),
                  "paired turn advanced while frozen " + [...key, i, gap(c.age)],
                );
            }
            for (const [i, arm] of arms.entries()) {
              arm.getWorldQuaternion(rot);
              arm.getWorldPosition(tmp);
              const label = [...key, i, gap(c.age)];
              const delta = rot.angleTo(prev[i]),
                step = tmp.distanceTo(last[i]);
              ensure(delta < 0.71 && step < 0.41, "discontinuous saber " + [...label, delta, step]);
              prev[i].copy(rot);
              last[i].copy(tmp);
              const marker = impacts.find((m) => m.side === i && m.age === c.age);
              for (let k = 1; k < chords.length; k++) {
                arm.localToWorld(a.copy(chords[k - 1]));
                arm.localToWorld(b.copy(chords[k]));
                const range = a.distanceTo(b) - (k === chords.length - 1 ? 0.029 : 0);
                for (const body of bodies) {
                  const depth = check(a, b, body, 0, range);
                  ensure(
                    !depth,
                    "saber crossed " +
                      (body.actor === hero ? "self" : "opponent") +
                      " " +
                      [...label, k, depth],
                  );
                }
              }
              poses++;
              if (marker) {
                ensure(marker.point, "contact absent " + label);
                local.copy(marker.point);
                arm.worldToLocal(local);
                let offset = Infinity;
                for (let k = 1; k < Art.sabers.sections.length; k++) {
                  const q = Art.sabers.sections[k - 1],
                    r = Art.sabers.sections[k];
                  a.set(q[2], q[3], 0);
                  b.set(r[2], r[3], 0);
                  line.closestPointToPoint(local, true, near);
                  offset = Math.min(offset, local.distanceTo(near));
                }
                ensure(offset < 0.004, "saber missed triangle " + [...label, offset]);
                hit++;
              }
            }
            for (const [n, p] of c.parts.entries()) {
              const f = view.fx[n];
              f.tick(c.age / f.life);
              if (!f.o.visible || c.age > p.wind + p.half) continue;
              const pos = f.o.geometry.attributes.position;
              const blade = arms[p.hand > 0 ? 1 : 0];
              blade.localToWorld(tip.set(-0.17, 1.189, 0));
              tmp.fromBufferAttribute(pos, pos.count - 1);
              ensure(tmp.distanceTo(tip) < 0.004, "saber trail " + [...key, n, j, tmp.distanceTo(tip)]);
              samples++;
            }
          }
          ensure(impacts.length === c.parts.length, "missing edge " + [...key, impacts.length]);
          FrostFX.wear.clear(enemy);
          for (const f of view.fx) Art.release(f.o);
        }
    ensure(
      hit === 4 * starts.length * distances.length &&
        samples > hit * 4 &&
        (guard ? blocks > hit / 2 : blocks === 0),
      "saber coverage " + [zone, guard, hit, blocks, samples],
    );
    totals.turningSabers = (totals.turningSabers || 0) + hit - 4 * angles.length * distances.length;
    totals[guard ? "shieldSabers" + zone : "sabers"] = { hit, poses, blocks, samples };
    Art.release(hero);
    Art.release(enemy);
  }
  for (const zone of [0, 1, 2]) exerciseSabers(zone, false);
  for (const zone of [0, 1, 2]) exerciseSabers(zone, true);
  ensure(totals.turningSabers === 200, "paired turn coverage");

  // Observe the actual end that struck. Dimensions are the outer
  // points of the forged crescent and the two end caps of the stave.
  const workingEdges = [
    [0, 3.246],
    [0, -1.072],
    ...Art.armaments.pole.edges.map(([x, y]) => [-x, y]),
  ];
  function exercisePole(zone, guard, angles, distances, animal = false) {
    const combos = [0, 1, 2];
    const vec = () => new T.Vector3();
    let view, hero, enemy;
    const impacts = [];
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (type === "backswing") FrostFX.blades.event(view, type, p);
        if (type === "halberdTip") {
          const at = enemy.userData.hitSurface.spot;
          const count = view.fx.length;
          FrostFX.blades.event(view, type, p);
          ensure(at && view.fx.length === count + 1, "missing edge glint");
          const flash = view.fx.at(-1).o;
          ensure(
            flash.position.distanceTo(at.world) < 0.001 &&
              flash.getWorldDirection(vec()).dot(at.surface) > 0.999,
            "edge glint inside armour",
          );
          flashes++;
        }
        if (type === "contact" || type === "shieldHit") {
          if (p.point?.arm !== 5) return;
          if (p.block) FrostFX.surface.shield(view, p);
          else FrostFX.surface.resolve(view, p);
          const at = enemy.userData.hitSurface.spot;
          impacts.push({ age: g.art.cut.age, point: at?.world.clone(), shield: !!p.block });
        }
      },
      () => 0.594,
    );
    g.s.wins.fill(1);
    FrostArsenal.refit(g, 0, 5, 3);
    hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    enemy = Art.contours.actor(() =>
      animal ? Art.creature(zone + 1) : Art.warrior(0, zone, [], false, null, { elite: 0 }),
    );
    const { hilt, buckler } = hero.userData;
    const { bodies, check } = bladeBodies(hero, enemy, [hilt]);
    const local = vec(),
      a = vec(),
      b = vec(),
      tmp = vec(),
      tip = vec(),
      front = vec(),
      back = vec(),
      grip = vec(),
      other = vec();
    const last = vec(),
      prior = vec(),
      rot = new T.Quaternion(),
      prev = rot.clone();
    const gap = (x) => Math.round(x * 1000) / 1000;
    let poses = 0,
      hit = 0,
      heel = 0,
      point = 0,
      axe = 0,
      flashes = 0,
      traces = 0,
      block = 0;
    // Keep the wolf's real approach. The initial angle after its
    // warm-up is already a small correction away from the strike.
    const starts = angles.map((yaw) => [yaw, 0, combos, distances]);
    if (animal && !zone)
      for (const turn of [0.15, -0.15, 1.5, -1.5, 3.12, -3.12])
        starts.push([0, turn, [0], [1.846, 2.493, 3.693]]);
    const expected = starts.reduce((n, [, , cuts, gaps]) => n + cuts.length * gaps.length, 0);
    for (const [yaw, turn, cuts, gaps] of starts)
      for (const combo of cuts)
        for (const dist of gaps) {
          ensure(FrostFencing.practice(g, zone, animal ? 4 : guard ? 7 : 0, !!g.practice), "pole practice");
          const e = g.enemies[0],
            h = g.h;
          g.intro = 0;
          Object.assign(e, { x: 0, z: dist, angle: Math.PI + yaw, elite: 0, ward: 0 });
          Object.assign(h, { x: 0, z: 0, angle: 0, combo: combo ? combo - 1 : 2 });
          g.combo = combo ? 0.93 : 0;
          g.sight = e;
          if (animal) {
            // Leave the actual AI, locomotion, armour and secondary motion running.
            e.cool = 21;
            for (let warm = 0; warm < 3; warm++) g.step(0.018);
            h.angle += turn;
          }
          if (guard) {
            e.buckler.hp = 600;
            g.ai = () => {};
          }
          hero.userData.pose(h, 0, g);
          enemy.userData.pose(e, 0, g);
          hero.updateMatrixWorld(true);
          enemy.updateMatrixWorld(true);
          view = {
            game: g,
            hero,
            impactId: 0,
            quality: "fine",
            units: new Map([[e, enemy]]),
            fx: [],
            timed(o, life, tick) {
              this.fx.push({ o, life, tick });
              scene.add(o);
            },
          };
          const key = [yaw, turn, combo, dist];
          impacts.length = 0;
          g.use(0, e);
          const c = g.art.cut;
          ensure(c?.id === 5, "no pole " + key);
          hilt.getWorldQuaternion(prev);
          hilt.getWorldPosition(last);
          prior.set(0, -0.428, 0).applyMatrix4(hilt.parent.matrixWorld);
          for (let j = 0; j < 86; j++) {
            g.step(1 / 120);
            if (!g.art.cut) break;
            enemy.userData.pose(e, c.age, g);
            hero.userData.pose(FrostFencing.pose(g), c.age, g);
            hero.updateMatrixWorld(true);
            enemy.updateMatrixWorld(true);
            hilt.getWorldQuaternion(rot);
            hilt.getWorldPosition(tmp);
            front.set(0, -0.428, 0).applyMatrix4(hilt.parent.matrixWorld);
            back.set(0, -0.428, 0).applyMatrix4(buckler.parent.matrixWorld);
            hilt.worldToLocal(grip.copy(front));
            hilt.worldToLocal(other.copy(back));
            const label = [zone, guard, animal, ...key, gap(c.age)];
            const delta = rot.angleTo(prev),
              step = tmp.distanceTo(last),
              hands = front.distanceTo(prior);
            ensure(
              delta < 0.87 && step < 0.45 && hands < 0.4,
              "abrupt halberd movement " + [...label, delta, step, hands],
            );
            prev.copy(rot);
            last.copy(tmp);
            prior.copy(front);
            ensure(
              Math.max(Math.hypot(grip.x, grip.z), Math.hypot(other.x, other.z)) < 0.001 &&
                grip.y - other.y > 0.288 &&
                grip.y - other.y < 0.98 &&
                other.y > -0.965 &&
                grip.y < 1.69,
              "lost grip " + [...label, grip.toArray(), other.toArray()],
            );
            const marker = impacts.find((m) => m.age === c.age);
            if (marker) {
              ensure(marker.point, "missing halberd contact " + label);
              hilt.worldToLocal(local.copy(marker.point));
              const offset = Math.min(
                ...workingEdges.map(([x, y]) => Math.hypot(local.x - x, local.y - y, local.z)),
              );
              ensure(offset < 0.004, "halberd missed surface " + [...label, offset]);
              if (local.y < 0) heel++;
              else if (local.y > 3) point++;
              else axe++;
              hit++;
              if (marker.shield) block++;
            }
            for (const [x, y] of [...workingEdges, Art.armaments.pole.hook]) {
              hilt.localToWorld(a.set(x, y, 0));
              ensure(a.y > 0.011, "halberd through paving " + [...label, a.y]);
            }
            for (const body of bodies) {
              // Leave room for each closed glove. Test the segments beyond
              // the grips and the portion between them, including the butt.
              const ranges =
                body.actor === hero
                  ? [
                      [-1.047, other.y - 0.165],
                      [other.y + 0.165, grip.y - 0.165],
                      [grip.y + 0.165, 3.201],
                    ]
                  : [[-1.047, 3.201]];
              for (const [low, high] of ranges) {
                if (high <= low) continue;
                hilt.localToWorld(a.set(0, low, 0));
                hilt.localToWorld(b.set(0, high, 0));
                const depth = check(a, b, body, 0, high - low);
                ensure(
                  !depth,
                  "shaft crossed " +
                    (body.actor === hero ? "wielder" : "target") +
                    " " +
                    [...label, depth + low],
                );
              }
            }
            const f = view.fx[0];
            f.tick(c.age / f.life);
            if (f.o.visible && c.age <= c.wind + c.half) {
              const pos = f.o.geometry.attributes.position;
              tmp.fromBufferAttribute(pos, pos.count - 1);
              hilt.localToWorld(tip.copy(Art.staffwork.active(c)));
              ensure(tip.distanceTo(tmp) < 0.004, "halberd trail detached " + label);
              traces++;
            }
            poses++;
          }
          ensure(impacts.length === 1, "missed " + [...key, impacts.length]);
          // A short counterweight strike may lean the trunk sideways
          // just for one pose. Retain both rigs to expose a stale lean.
          hero.userData.pose(h, c.life + 0.16, g);
          ensure(Math.abs(hilt.parent.parent.parent.position.x) < 1e-7, "pole stance drift " + key);
          FrostFX.wear.clear(enemy);
          for (const f of view.fx) Art.release(f.o);
        }
    ensure(
      hit === expected &&
        heel > 0 &&
        point > 0 &&
        axe > 0 &&
        (guard ? block === hit : !block) &&
        flashes > 0 &&
        traces > hit * 5,
      "pole coverage " + [hit, heel, point, axe, traces, block],
    );
    totals[animal ? "runningAnimal" + zone : guard ? "raisedGuard" + zone : "pole"] = {
      hit,
      block,
      heel,
      point,
      axe,
      flashes,
      poses,
      traces,
    };
    Art.release(hero);
    Art.release(enemy);
  }
  const poleDistances = [1.193, 1.51, 1.797, 2.17, 2.493, 2.812, 3.241, 3.551, 3.977, 4.122];
  exercisePole(1, false, [0, 0.224, -0.648, 1.761], poleDistances);
  for (const z of [0, 1, 2]) exercisePole(z, true, [0], poleDistances);
  const beastRanges = [
    [1.846, 1.919, 2.17, 2.493, 2.812, 3.08, 3.241, 3.431, 3.693, 4.122],
    [1.604, 1.797, 1.964, 2.17, 2.493, 2.812, 3.174, 3.491, 3.851, 4.122],
    [1.205, 1.51, 1.797, 2.17, 2.493, 2.812, 3.241, 3.551, 3.977, 4.122],
  ];
  for (const [zone, distances] of beastRanges.entries()) exercisePole(zone, false, [0], distances, true);

  // Every crown stays fixed in world space when the photo camera moves.
  // The trail needs a wider ring and shares the same spray atlas.
  function checkWoodline() {
    let atlas,
      disposed = 0;
    for (const radius of [21, 34]) {
      const f = new Art.Form();
      Art.woodline.plant(f, radius);
      const wall = f.bake();
      let triangles = 0,
        crowns = 0;
      for (const o of wall.children) {
        const { geometry: g, material: m } = o;
        for (const a of Object.values(g.attributes))
          ensure(a.array.every(Number.isFinite), "invalid woodline");
        const { position: p } = g.attributes;
        triangles += g.index.count / 3;
        if (m.name !== "Spruce fringe") continue;
        const map = m.map;
        crowns++;
        if (!atlas) {
          atlas = map;
          const pixels = map.image.getContext("2d").getImageData(0, 0, 1024, 1024).data;
          for (let row = 0; row < 2; row++)
            for (let col = 0; col < 4; col++) {
              let ink = 0;
              for (let i = 0; i < 512; i += 8)
                for (let j = 0; j < 256; j += 8)
                  if (pixels[4 * ((512 * row + i) * 1024 + 256 * col + j) + 3] > 111) ink++;
              ensure(ink > 96 && ink < 1490, "empty or opaque pine " + row + "/" + col);
            }
          map.addEventListener("dispose", () => disposed++);
        }
        ensure(map === atlas && m.alphaTest > 0.24, "unshared canopy atlas or opaque quads");
        for (let i = 0; i < p.count; i++)
          ensure(Math.hypot(p.getX(i), p.getZ(i)) > radius - 5, "tree inside playing area");
      }
      ensure(
        crowns === 1 && triangles > 8100 && triangles < 18000,
        "woodline batches " + crowns + " / " + triangles,
      );
      totals.woodline = triangles;
      Art.release(wall);
      ensure(!disposed, "unloaded the shared atlas on leaving a drill");
    }
  }
  checkWoodline();
  function checkMosaic() {
    const original = Art.software;
    const lens = new T.OrthographicCamera(-3.22, 3.22, 3.22, -3.22, 0.1, 14);
    lens.position.set(0, 5, 0);
    lens.up.set(0, 0, -1);
    lens.lookAt(0, 0, 0);
    let count = 0;
    const room = new T.Scene();
    room.add(new T.HemisphereLight(0xfff2da, 0x92a6ad, 2.2));
    try {
      for (const cpu of [true, false]) {
        Art.configure(cpu);
        const ink = new Set();
        for (const zone of [0, 1, 2]) {
          const set = Art.terrain(zone);
          const p = set.children.find((o) => o.renderOrder === 2);
          const mat = p.material;
          ensure(mat.defines.BIOME === zone + 1, "floor biome");
          const compile = mat.onBeforeCompile;
          let mask;
          mat.onBeforeCompile = (s, renderer) => {
            compile(s, renderer);
            mask = s.uniforms.sealMap.value;
            if (!cpu) ensure(s.fragmentShader.includes("roughnessFactor=mix("), "no brass on stone");
          };
          room.add(p);
          gl.render(room, lens);
          ensure(mask?.image?.width === 1024 && gl.info.render.calls === 1, "raised or missing seal");
          const data = mask.image.getContext("2d").getImageData(0, 0, 1024, 1024).data;
          let metal = 0,
            grooves = 0,
            jewels = 0;
          for (let i = 0; i < data.length; i += 44) {
            if (data[i] > 128) grooves++;
            if (data[i + 1] > 90) metal++;
            if (data[i + 2] > 90) jewels++;
          }
          ensure(
            grooves > 1000 && metal > 800 && metal < 17000 && jewels > 48,
            "seal channel coverage " + [zone, grooves, metal, jewels],
          );
          ink.add(metal);
          let released = 0;
          mask.addEventListener("dispose", () => released++);
          room.remove(p);
          set.add(p);
          Art.release(set);
          ensure(released === 1, "undisposed mosaic");
          count++;
        }
        ensure(ink.size === 3, "missing arena design");
      }
    } finally {
      Art.configure(original);
    }
    totals.mosaics = count;
  }
  checkMosaic();
  function testRewind(id) {
    let view;
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (!view) return;
        if (type === "backswing") FrostFX.blades.event(view, type, p);
        if (type === "contact") FrostFX.contact.event(view, type, p);
      },
      () => 0.594,
    );
    g.s.wins[0] = g.s.wins[1] = 1;
    FrostArsenal.refit(g, 0, id, 3);
    FrostFencing.practice(g, 1, 0);
    const e = g.enemies[0],
      h = g.h;
    Object.assign(e, { x: 0, z: 1.792, angle: Math.PI + 0.224, elite: 0, ward: 0 });
    Object.assign(h, { x: 0, z: 0, angle: 0, combo: id ? 1 : 2 });
    g.combo = id ? 1 : 0;
    g.intro = 0;
    g.sight = e;
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    const enemy = Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 0 }));
    scene.add(hero, enemy);
    const camera = new T.PerspectiveCamera();
    camera.position.set(-2, 3, 6);
    camera.lookAt(0, 1, 0);
    camera.updateMatrixWorld(true);
    view = {
      scene,
      gl,
      game: g,
      hero,
      units: new Map([[e, enemy]]),
      items: new Map(),
      camera,
      t: 0,
      impactId: 0,
      quality: "fine",
      feedback: 0,
      light: new T.PointLight(),
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick, start: this.t });
        scene.add(o);
      },
    };
    view.treads = FrostFX.treads.create(view);
    const hammer = Art.armaments.faces[2];
    const edge = () => hero.userData.hilt.localToWorld(new T.Vector3(hammer.x, hammer.y, 0));
    function frame(dt) {
      view.t += dt;
      enemy.userData.pose(e, view.t, g);
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      view.fx = view.fx.filter((f) => {
        const s = (view.t - f.start) / f.life;
        if (s >= 1) {
          Art.release(f.o);
          return false;
        }
        f.tick(s);
        return true;
      });
      view.treads.update();
      FrostRewind.record(view);
    }
    frame(0);
    const positions = (actor) => actor.userData.hitSurface.geom.attributes.position.array;
    const diff = (current, expected) =>
      current.reduce((d, x, i) => Math.max(d, Math.abs(x - expected[i])), 0);
    const start = positions(enemy).slice();
    const initial = edge();
    g.use(0, e);
    let hitAt = 0,
      hit,
      metal;
    for (let k = 0; k < 54; k++) {
      g.step(1 / 60);
      frame(1 / 60);
      if (view.rewind.clips.at(-1).hit && !hit) {
        hitAt = view.rewind.clips.length - 1;
        hit = edge();
        metal = positions(enemy).slice();
      }
    }
    ensure(hitAt && hit && view.rewind.clips[hitAt].hit.total > 0, "no review marker");
    const surface = enemy.userData.hitSurface;
    const wear = surface.wear;
    const dent = wear?.deformed.keys().next().value;
    const liveNormals = dent?.n;
    const tint = surface.geom.attributes.color.array.slice();
    if (!id) ensure(wear?.shade.size && wear.patches.length && dent, "no training dent");
    const end = edge(),
      before = JSON.stringify([g.s, g.tally, e.hp, h.hp, g.time]);
    const heroEnd = positions(hero).slice(),
      enemyEnd = positions(enemy).slice();
    const visible = view.fx.map((f) => f.o.visible);
    view.frozen = {};
    const r = FrostRewind.open(view);
    ensure(r && r.index === view.rewind.clips.length - 1, "did not open at the latest pose");
    FrostRewind.seek(view, r, hitAt);
    ensure(
      hit.distanceTo(edge()) < 0.0001 && diff(positions(enemy), metal) < 0.0001,
      "interpolated past contact",
    );
    ensure(r.batch.size > 0, "lost impact sparks");
    FrostRewind.seek(view, r, 0);
    ensure(
      initial.distanceTo(edge()) < 0.0001 && diff(positions(enemy), start) < 0.0001,
      "earlier pose did not match",
    );
    if (!id) ensure(!wear.mesh.visible && dent.n !== liveNormals, "a later hit scarred earlier frames");
    FrostRewind.seek(view, r, hitAt);
    if (!id) ensure(wear.mesh.visible && diff(dent.n, liveNormals) < 1e-6, "dent lost on replay");
    ensure(hit.distanceTo(edge()) < 0.0001, "roundtrip grip");
    FrostRewind.close(view, r);
    view.frozen = null;
    ensure(
      !r.batch.size && !r.group.parent && view.fx.every((f, i) => f.o.visible === visible[i]),
      "review effects leaked",
    );
    ensure(
      end.distanceTo(edge()) < 0.00001 &&
        diff(heroEnd, positions(hero)) < 0.00001 &&
        diff(enemyEnd, positions(enemy)) < 0.00001,
      "review changed live state",
    );
    if (!id)
      ensure(
        wear.mesh.visible && dent.n === liveNormals && !diff(tint, surface.geom.attributes.color.array),
        "changed live metal on exit",
      );
    ensure(JSON.stringify([g.s, g.tally, e.hp, h.hp, g.time]) === before, "scrub advanced world");
    const used = view.rewind.bytes;
    for (let j = 0; j < 270; j++) {
      view.t += 1 / 60;
      FrostRewind.record(view);
    }
    const old = view.rewind;
    ensure(
      old.bytes <= FrostRewind.byteLimit && old.lead.length + old.clips.length <= FrostRewind.frames,
      "review overflow",
    );
    ensure(old.clips.some((q) => q.hit) && old.lead.length > 0, "recovery expired during idle");
    hero.position.x += 0.73;
    view.frozen = {};
    const replay = FrostRewind.open(view);
    ensure(replay?.pinned, "no pinned exchange");
    const last = old.clips.length - 1;
    FrostRewind.seek(view, replay, last);
    ensure(
      replay.active && Math.abs(hero.position.x - old.clips[last].rigs[0].pose[0]) < 1e-5,
      "recovery replaced by live",
    );
    FrostRewind.seek(view, replay, last, true);
    ensure(!replay.active && Math.abs(hero.position.x - replay.live[0].pose[0]) < 1e-5, "could not see live");
    FrostRewind.close(view, replay);
    view.frozen = null;
    view.t += 1 / 60;
    FrostRewind.mark(view, { n: 4, local: 1 });
    FrostRewind.mark(view, { n: 8, local: -1 });
    FrostRewind.record(view);
    ensure(
      old.clips[0].time >= view.t - 1.76 &&
        old.clips.length > 5 &&
        !old.lead.length &&
        old.clips.at(-1).hit.total === 12 &&
        old.clips.at(-1).hit.part === -1,
      "next attack lead-in or marker aggregation lost",
    );
    view.t += 1 / 60;
    FrostRewind.mark(view, { source: "deflect", caught: { endure: true, paid: 16 }, x: 2, z: 4, n: 32 });
    FrostRewind.mark(view, { source: "reflect", n: 9, x: 1, z: 1 });
    FrostRewind.record(view);
    const shield = old.clips.at(-1).hit;
    ensure(
      shield.guard === "held" &&
        shield.kind.includes("16") &&
        shield.returned === "反伤" &&
        shield.total === 9 &&
        shield.x === 2,
      "thorns erased a held guard",
    );
    g.practice = { ...g.practice };
    FrostRewind.record(view);
    ensure(old !== view.rewind && view.rewind.clips.length === 1, "review shared between drills");
    if (!id) {
      FrostFX.wear.clear(enemy);
      view.t += 0.05;
      FrostRewind.record(view);
      view.frozen = {};
      const back = FrostRewind.open(view);
      FrostRewind.seek(view, back, 0);
      ensure(surface.wear?.mesh.visible, "rearm erased recorded wear");
      FrostRewind.close(view, back);
      view.frozen = null;
      ensure(!surface.wear && !enemy.getObjectByName("Battle wear"), "rearmed target inherited damage");
      checkReviewCoatings(view, enemy, e);
    }
    (totals.review ??= []).push({ id, frames: old.clips.length, hitAt, used });
    for (const f of view.fx) Art.release(f.o);
    Art.release(view.treads.mesh);
    Art.release(hero);
    Art.release(enemy);
  }
  function checkReviewCoatings(view, enemy, e) {
    const { game: g, camera } = view;
    const { cinders, rime } = FrostFX;
    const rig = enemy.userData;
    const geom = rig.hitSurface.geom;
    const colors = () => geom.attributes.color.array;
    const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.00001);
    const temperature = (dt) => {
      view.t += dt;
      cinders.prepare(view, enemy, e);
      rig.pose(e, view.t, g);
      cinders.attach(view, enemy, e);
    };
    e.hotUntil = g.time + 3;
    temperature(0.045);
    const jets = rig.cinders.jets;
    const fire = jets.instanceMatrix.array.slice();
    const tint = colors().slice();
    const clock = jets.material.uniforms.clock.value;
    FrostRewind.record(view);
    const flame = view.rewind.clips.length - 1;
    temperature(0.154);
    delete e.hotUntil;
    temperature(0.031);
    rime.grow(view, enemy, e, 0.78);
    temperature(0.14);
    rime.grow(view, enemy, e, 0.64);
    const { shell, bloom } = rig.rime;
    const cold = bloom.instanceMatrix.array.slice(),
      line = shell.material.uniforms.line.value;
    FrostRewind.record(view);
    const frozen = view.rewind.clips.length - 1;
    temperature(0.3);
    rime.grow(view, enemy, e, 0.14);
    FrostRewind.record(view);
    const current = bloom.instanceMatrix.array.slice();
    let disposed = false;
    geom.addEventListener("dispose", () => (disposed = true));
    const restore = Art.studioSurface(view.scene);
    view.frozen = {};
    const replay = FrostRewind.open(view);
    const visible = () => [...replay.batch.values()].filter((o) => o.visible);
    const play = (k) => {
      FrostRewind.seek(view, replay, k);
      gl.render(view.scene, camera);
    };
    play(flame);
    const burn = visible().find((o) => o.material.uniforms?.heat);
    ensure(
      burn && same(fire, burn.instanceMatrix.array) && burn.material.uniforms.clock.value === clock,
      "lost fire instances or time",
    );
    ensure(!shell.visible && !bloom.visible, "frost on burning target");
    ensure(
      same(tint, colors()),
      "flame tint mismatch " + colors().reduce((d, v, i) => Math.max(d, Math.abs(tint[i] - v)), 0),
    );
    play(frozen);
    const ice = visible().find((o) => o.material.uniforms?.line);
    ensure(
      ice && ice.geometry === rig.hitSurface.draw.geometry && ice.material.uniforms.line.value === line,
      "ice shell drifted from review",
    );
    ensure(
      !burn.visible && visible().some((o) => o.isInstancedMesh && same(cold, o.instanceMatrix.array)),
      "incorrect shard growth",
    );
    play(flame);
    FrostRewind.close(view, replay);
    view.frozen = null;
    restore();
    ensure(
      !disposed && shell.visible && bloom.visible && same(current, bloom.instanceMatrix.array),
      "damaged live frost",
    );
    rime.thaw(view, enemy);
  }
  testRewind(0);
  testRewind(2);
  async function checkSteelSound() {
    const render = async (kind, pan, n = 1) => {
      const ctx = new OfflineAudioContext(2, 22050, 44100);
      const music = FrostMusic.create(ctx);
      const note = { energy: 1.07, material: "bronze", chip: true };
      if (kind === "mute") music.effects.gain.value = 0;
      if (kind === "strike" || kind === "mute") {
        music.impact(
          {
            angle: 0,
            source: "blade",
            force: 1.43,
            heavy: true,
            material: "plate",
            point: { arm: 1, edge: 1.227, speed: 1.407, normal: 0.37, vertical: -0.311 },
          },
          pan,
          1.78,
          { nx: 0.1, ny: 0.34, nz: -0.934 },
          [1, 0, 0],
          true,
        );
      } else if (kind === "far") music.filing(note, pan, 18, false);
      if (kind === "filing" || kind === "mute")
        for (let i = 0; i < n; i++) music.filing(note, pan, 1.78, true);
      const clip = await ctx.startRendering();
      const energy = [];
      for (let i = 0; i < 2; i++) {
        const data = clip.getChannelData(i);
        ensure(
          data.every((x) => Number.isFinite(x) && Math.abs(x) < 0.998),
          "invalid steel level " + kind,
        );
        energy.push(data.reduce((s, x) => s + x * x, 0));
      }
      return energy;
    };
    for (const kind of ["mute", "far"])
      ensure(
        (await render(kind, 0.4)).every((x) => x === 0),
        "unexpected sound " + kind,
      );
    for (const kind of ["strike", "filing"]) {
      const [l, r] = await render(kind, -0.691);
      const [a, b] = await render(kind, 0.691);
      ensure(
        l > 0.0001 && l > r * 2 && b > 0.0001 && b > a * 2,
        "wrong contact stereo " + [kind, l, r, a, b],
      );
      if (kind === "filing") {
        const [l2, r2] = await render(kind, -0.691, 18);
        ensure(Math.abs(l - l2) + Math.abs(r - r2) < 0.00001, "unbounded simultaneous pings");
      }
    }
    totals.contactAudio = true;
  }
  await checkSteelSound();

  function testSparkTracks() {
    const cam = new T.PerspectiveCamera();
    cam.position.set(-2, 3, 6);
    cam.lookAt(0, 1, 0);
    cam.updateMatrixWorld(true);
    let flashes = 0,
      frames = 0,
      heads = 0,
      marks = 0;
    for (const zone of [1, 2, 3])
      for (const quality of ["fine", "fast"]) {
        const fx = [];
        const view = {
          game: { zone },
          scene,
          t: 0,
          camera: cam,
          quality,
          feedback: 0,
          impactId: 0,
          timed(o, life, tick) {
            fx.push({ o, life, tick });
            scene.add(o);
          },
        };
        view.treads = FrostFX.treads.create(view);
        const heard = [];
        view.filingSound = (note) => {
          ensure(view.t >= note.at && view.t - note.at < 0.012, "sound not aligned with landing");
          ensure(!heard.length || note.at - heard.at(-1).at > 0.049, "stacked filing sound");
          ensure(note.energy > 0 && note.y === FrostSparks.floor, "invalid audible landing");
          heard.push(note);
        };
        const filing = view.treads.filing;
        const surfaces = new Set();
        view.treads.filing = (p, m, ...rest) => {
          ensure(p.y === FrostSparks.floor, "floating filing contact");
          surfaces.add(m);
          marks++;
          filing(p, m, ...rest);
        };
        FrostFX.contact.event(view, "contact", {
          x: 0,
          z: 0,
          force: 1,
          star: -1,
          n: 11,
          angle: 0.33,
          yaw: 1,
          source: "blade",
          material: "plate",
          caught: { strong: true },
          point: { x: 0, y: 0.161, z: 0, nx: -1, ny: 0, nz: 0, edge: 0.51, vertical: -0.311, across: true },
        });
        ensure(fx.length === 2, "spark and gleam");
        const { o, tick } = fx[0];
        const { position, color } = o.geometry.attributes;
        const original = color.array.slice();
        const last = new Float32Array(position.count);
        last.fill(-1);
        let cool = false;
        for (let j = 0; j <= 60; j++) {
          view.t = (j / 60) * fx[0].life;
          tick(j / 60);
          view.treads.update();
          for (let k = 0; k < position.count; k++) {
            const y = position.getY(k) + o.position.y;
            ensure(Number.isFinite(y + position.getX(k) + position.getZ(k)), "invalid spark coordinate");
            ensure(y >= FrostSparks.floor - 0.00001, "spark or tail tunneled");
            if (k % 4) continue;
            ensure(position.getX(k) <= 0.00001, "spray through facet");
            const b = color.getZ(k);
            if (b < original[k * 4 + 2] * 0.57) cool = true;
            if (last[k] >= 0 && b > last[k] + 0.001) flashes++;
            last[k] = b;
            heads++;
          }
          frames++;
        }
        ensure(cool, "metal never cooled");
        ensure(
          surfaces.has(["", "stone", "ice", "water"][zone]),
          "wrong material for hot filings " + [zone, ...surfaces],
        );
        const before = marks,
          sounds = heard.length;
        ensure(sounds > 0 && sounds <= 3, "filing sound budget " + [quality, zone, sounds]);
        tick(0.68);
        const slow = position.array.slice(),
          light = color.array.slice();
        tick(0.716);
        tick(0.68);
        ensure(
          slow.every((x, i) => x === position.array[i]),
          "frame-dependent trail",
        );
        ensure(
          light.every((x, i) => x === color.array[i]),
          "frame-dependent glow",
        );
        ensure(marks === before && sounds === heard.length, "duplicate landing when rewinding");
        view.t += 1;
        view.treads.update();
        ensure(!view.treads.mesh.visible, "lingering steam");
        Art.release(view.treads.mesh);
        for (const item of fx) Art.release(item.o);
      }
    ensure(flashes > 0, "no hot fragments bounced");
    totals.sparks = { frames, heads, flashes, marks };
  }
  testSparkTracks();
  function checkReadyPositions() {
    const point = new T.Vector3();
    let clearance = 10,
      inner = 10,
      positions = 0;
    const body = (art) => art.userData.hitSurface.parts.filter((p) => p.joint === art.userData.hilt);
    const minDist = (parts, x, z) => {
      let gap = 9,
        torso = 9;
      for (const part of parts) {
        const o = part.joint.matrixWorld;
        for (let k = 0; k < part.p.length; k += 3) {
          point.fromArray(part.p, k).applyMatrix4(o);
          if (point.y < 0.54 || point.y > 2.122) continue;
          gap = Math.min(gap, (point.x - x) ** 2 + (point.z - z) ** 2);
          if (point.y < 1.81 && point.y > 1.1) torso = Math.min(torso, point.x ** 2 + point.z ** 2);
        }
      }
      return [Math.sqrt(gap), Math.sqrt(torso)];
    };
    for (const id of [0, 1, 2, 3, 4, 5, 6]) {
      const s = Frost.initial(1);
      s.equip[0] = FrostArsenal.styled(s.equip[0], id, id % 4);
      const hero = Art.warrior(-1, -1, s.equip);
      const steel = body(hero);
      if (id === 6)
        steel.push(
          ...hero.userData.hitSurface.parts.filter(
            (p) =>
              p.joint.parent === hero.userData.buckler.parent &&
              p.joint !== hero.userData.buckler &&
              p.joint.position.y < -0.416,
          ),
        );

      for (const space of [1.12, 1.32, 1.58, 1.81, 2.11, 2.51]) {
        const u = { ...unit, x: 0, z: 0, angle: 0 },
          e = { ...unit, kind: 0 };
        const g = { h: u, enemies: [e] };

        for (let j = 0; j <= 90; j++) {
          const yaw = ((j - 45) * Math.PI) / 45;
          e.x = space * Math.sin(yaw);
          e.z = space * Math.cos(yaw);
          hero.userData.pose(u, j * 0.0181, g);
          const [d, q] = minDist(steel, e.x, e.z);
          ensure(d > 0.4 && q > 0.269, "crowded ready stance " + [id, space, yaw, d, q]);
          clearance = Math.min(clearance, d);
          inner = Math.min(inner, q);
          if (id === 5) {
            const rear = point.set(0, -0.428, 0).applyMatrix4(hero.userData.buckler.parent.matrixWorld);
            hero.userData.hilt.worldToLocal(rear);
            ensure(
              Math.hypot(rear.x, rear.z) < 0.0001 && rear.y < -0.271 && rear.y > -0.965,
              "pole grip lost " + [space, yaw, rear.toArray()],
            );
          }
          positions++;
        }
      }
      Art.release(hero);
    }
    totals.ready = { positions, clearance: Math.round(clearance * 1000), inner: Math.round(inner * 1000) };
  }
  checkReadyPositions();
  function checkEquipment() {
    let exercised = 0;
    // Run the true bound shell of every hero rig and each 3x3 guard
    // variant through a stride, three attacks, a dash and a hard recoil.
    for (let id = 0; id < 16; id++) {
      const equip = Frost.initial(137).equip;
      equip[0] = FrostArsenal.styled(equip[0], id % 7, 3);
      const m = id < 7 ? Art.warrior(-1, -1, equip) : Art.warrior((id - 7) % 3, Math.floor((id - 7) / 3));
      const { hitSurface, footsteps } = m.userData;
      const shell = hitSurface.parts.filter(({ joint }) => {
        for (let n = joint; n; n = n.parent) if (footsteps.soles.some((s) => s.leg.thigh === n)) return false;
        return true;
      });
      let z = 0;
      for (let j = 0; j < 6; j++) {
        const cut =
          (id < 3 || id === 5 || id === 6) && j >= 1 && j <= 3 ? FrostMelee.timeline(id, j % 3) : null;
        for (let i = 0; i <= 24; i++) {
          const q = i / 24,
            t = (j * 25 + i) / 36;
          if (cut) cut.age = q * cut.life;
          z += j === 0 ? 0.168 : j === 4 && i < 7 ? 0.612 : 0;
          m.userData.pose(
            {
              ...unit,
              z,
              angle: 0,
              walk: j === 0 ? t * 12 : 0,
              swing: j > 0 && j < 4 ? 0.32 * (1 - q) : 0,
              cut,
              dash: j === 4 && i < 7 ? 0.18 - i / 36 : 0,
              reaction: j === 5 ? { ...strike(1, 1.67), life: 0.61 * (1 - q), span: 0.61 } : null,
              combo: j % 3,
            },
            t,
          );
          const y = Art.motion.support(shell);
          ensure(Number.isFinite(y) && y > -0.004, "Gear underground " + [id, j, i, y]);
          exercised++;
        }
      }
      Art.release(m);
    }
    totals.gearPoses = exercised;
  }
  checkEquipment();
  async function checkLanding() {
    const ctx = new OfflineAudioContext(2, 32000, 32000),
      sounds = FrostMusic.create(ctx);
    const camera = new T.PerspectiveCamera(45, 1, 0.012, 19);
    camera.position.set(-2, 1.63, 4);
    camera.lookAt(0, 0.8, 1);
    camera.updateMatrixWorld(true);
    let runs = 0;
    for (const id of [0, 1, 2, 5]) {
      for (const speed of [0, 1, -1, 2, -2]) {
        const kit = Frost.initial(21).equip;
        kit[0] = FrostArsenal.styled(kit[0], id, 3);
        const m = Art.warrior(-1, -1, kit);
        let strike;
        const game = new Frost.World(
          Frost.initial(31),
          (name, p) => {
            if (name === "groundStrike") {
              ensure(!strike, "duplicated ground strike");
              strike = p;
            }
          },
          () => 0.317,
        );
        game.zone = id === 2 ? 3 : id === 5 ? 2 : 1;
        game.enemies = [];
        const h = game.h;
        h.cd[0] = 0.59;
        const angle = speed * 0.867;
        Object.assign(h, { x: 0, z: 0, angle, combo: 2, walk: 0 });
        const c = FrostMelee.start(game, id, 119);
        const at = c.wind + c.half;
        for (let n = -32; n < 20; n++) {
          const dt = 1 / 120,
            t = (n + 43) * dt;
          const x = Math.abs(speed) > 1 ? speed * t * 3.1 : 0,
            z = Math.abs(speed) === 1 ? speed * t * 6.2 : 0;
          Object.assign(h, { x, z, walk: speed ? t * 13 : 0 });
          FrostPhysics.decay(h, dt);
          FrostMelee.step(game, Math.max(0, at + n * dt - c.age + (n === 0 ? 0.0000001 : 0)));
          m.userData.pose({ ...unit, x, z, angle, walk: h.walk, combo: 2, cut: c, grip: h.grip }, t);
          const tip = Art.motion.edge(m);
          ensure(!tip || tip.y >= 0.012, "running cut through floor " + [id, speed, n, tip?.y]);
          if (n !== 0) continue;
          ensure(
            tip && tip.y < 0.049 && strike && Math.hypot(tip.x - strike.x, tip.z - strike.z) < 0.08,
            "landing drift " + [id, speed, tip?.x, tip?.y, tip?.z, strike?.x, strike?.z],
          );
          if (speed !== 0) continue;
          const v = {
            scene: new T.Scene(),
            hero: m,
            quality: "fine",
            impactId: 0,
            t,
            camera,
            game,
            feedback: 0,
            fx: [],
            timed(o, life, tick) {
              this.fx.push({ o, life, tick });
              this.scene.add(o);
            },
          };
          const marks = FrostFX.treads.create(v);
          marks.strike(strike);
          const scar = v.fx.find((f) => f.o.userData.gouge);
          ensure(
            scar && Math.hypot(scar.o.position.x - tip.x, scar.o.position.z - tip.z) < 0.008,
            "blade and mark separated " + id,
          );
          ensure(!v.impulse && !v.freeze, "ground shake bypassed preference");
          for (const f of v.fx) f.tick(0.114 / f.life);
          v.t += 0.114;
          marks.update();
          gl.render(v.scene, camera);
          ensure(marks.mesh.visible, "missing ground debris");
          const batch = v.fx.find((f) => f.o.userData.chip);
          ensure(batch && batch.o.children[0]?.isInstancedMesh, "no instanced fragment shadows");
          batch.tick(0.798);
          const rot = new T.Matrix4(),
            point = new T.Vector3();
          const hull = batch.o.geometry.getAttribute("position");
          for (let i = 0; i < batch.o.count; i++) {
            batch.o.getMatrixAt(i, rot);
            let lowest = Infinity;
            for (let j = 0; j < hull.count; j++) {
              point.fromBufferAttribute(hull, j).applyMatrix4(rot);
              lowest = Math.min(lowest, point.y + batch.o.position.y);
            }
            ensure(
              Number.isFinite(lowest) && lowest > 0.0287,
              "rotating debris passed through floor " + lowest,
            );
          }
          if (id === 5) sounds.ground(strike, 0.932, 3.1, true);
          Art.release(v.scene);
        }
        runs++;
        Art.release(m);
      }
    }
    const pcm = await ctx.startRendering();
    const energy = [0, 1].map((i) => pcm.getChannelData(i).reduce((sum, q) => sum + q * q, 0));
    ensure(energy[1] > 0.001 && energy[1] > energy[0] * 3, "ground sound pan " + energy);
    totals.landings = runs;
  }
  await checkLanding();
  function checkWeaponPath() {
    let positions = 0,
      biggest = 0,
      displacement = 0;
    const M = FrostThreat;
    for (let zone = 0; zone < 3; zone++)
      for (const elite of [0, 2]) {
        const g = new Frost.World(
          Frost.initial(224),
          () => {},
          () => 0.4,
        );
        g.zone = zone;
        Object.assign(g.h, { x: -0.32, z: -1.36 });
        const e = { ...unit, elite, x: 0.149, z: 0.26, kind: 0, angle: 2.719, wind: null };
        const actor = Art.warrior(0, zone, [], false, null, { elite });
        scene.add(actor);
        const data = actor.userData;
        const v = {
          game: g,
          units: new Map([[e, actor]]),
          fx: [],
          feedback: 1,
          timed(o, life, tick) {
            scene.add(o);
            this.fx.push({ o, life, tick });
          },
        };
        const w = (e.wind = M.start(g, e));
        FrostFX.hostile.tell(v, e);
        const warning = v.fx.find((f) => f.o.name === "Blade warning").o;
        const trail = v.fx.find((f) => f.o.name === "Travelling edge").o;
        ensure(warning.visible && !trail.visible, "edge visible too early");
        let last;
        for (let i = -14; i <= 100; i++) {
          const u = i / 100;
          const b = M.blade(w, u);
          w.t = (1 - u) * w.span;
          const age = w.max - w.t;
          Art.bindSteel.approach(v, e, actor);
          data.pose(e, age);
          for (const f of v.fx) f.tick(age / f.life);
          const lock = data.bind;
          ensure(lock?.solution, "missing binding");
          const edge = data.hilt.localToWorld(lock.solution.edge.clone());
          const expected = new T.Vector3(e.x + b.x * b.l, b.y, e.z + b.z * b.l);
          const dist = edge.distanceTo(expected);
          if (i >= 0) {
            if (last) displacement = Math.max(displacement, last.distanceTo(edge));
            biggest = Math.max(biggest, dist);
            ensure(dist < 0.001, "misaligned incoming blade " + zone + " / " + elite + " @ " + i);
            positions++;
            const r = trail.geometry.attributes.position;
            if (i > 0) {
              const j = r.count - 3;
              const q = new T.Vector3().fromBufferAttribute(r, j).add(trail.position);
              ensure(q.distanceTo(expected) < 0.045, "ribbon drifted from path");
            }
          }
          last = edge;
          if ([12, 51, 97].includes(i)) {
            draw();
            ensure(trail.visible && warning.visible, "missing active warning");
          }
        }
        ensure(displacement < 0.041, "edge jumped between samples");
        const b = M.blade(w, 1);
        e.wind = null;
        e.swing = 0.32;
        FrostFX.hostile.finish(v, {
          wind: w,
          mark: { x: b.x * b.l, y: b.y, z: b.z * b.l, a: b.a, q: 1 },
          x: e.x,
          z: e.z,
        });
        data.pose(e, w.max + 0.01);
        for (const f of v.fx) f.tick(w.max / f.life);
        ensure(trail.visible && !warning.visible, "miss leaves stale warning");
        data.pose(e, w.max + 0.19);
        for (const f of v.fx) f.tick((w.max + 0.19) / f.life);
        ensure(!trail.visible, "trail did not fade");
        for (const { o } of v.fx) Art.release(o);
        Art.release(actor);
      }
    totals.enemyEdges = positions;
    totals.traceError = [biggest, displacement].map((n) => Math.round(n * 1000));
  }
  checkWeaponPath();
  function checkConduction() {
    let total = 0;
    for (const skin of [0, 1, 2, 3, 4, 5, 6]) {
      const quality = skin % 2 ? "fine" : "fast";
      Art.detail = quality;
      const g = new Frost.World(
        Frost.initial(99),
        () => {},
        () => 0.556,
      );
      const e = { ...unit, kind: 0, z: 2.66, angle: Math.PI, hotUntil: 3.5, stun: 0 };
      g.zone = 1;
      Object.assign(g.h, { x: 0, z: 0, angle: 0 });
      g.s.equip[0] = FrostArsenal.styled(g.s.equip[0], skin, 3);
      g.enemies = [e];
      const foe = Art.contours.actor(() => Art.warrior(0, 1, [], false));
      const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false));
      const d = foe.userData,
        s = d.hitSurface;
      const sounds = [];
      const v = {
        game: g,
        hero,
        units: new Map([[e, foe]]),
        quality,
        t: 0,
        feedback: 1,
        fx: [],
        timed(o, life, tick) {
          scene.add(o);
          this.fx.push({ o, life, tick });
        },
        looseSound(type) {
          sounds.push(type);
        },
      };
      scene.add(foe, hero);
      const hpose = { ...unit, angle: 0 };
      hero.userData.pose(hpose, 0);
      const c = FrostFX.cinders;
      const pose = (t, extra = {}) => {
        v.t = g.time = t;
        c.prepare(v, foe, e);
        d.pose({ ...e, ...extra }, t);
        c.attach(v, foe, e);
      };
      pose(0);
      pose(0.17);
      const { jets, pins } = d.cinders;
      ensure(!!jets && pins.length >= 5, "no anchored flames " + skin);
      const tint = s.geom.attributes.color.array;
      ensure(
        tint.some((x, i) => Math.abs(x - s.base[i]) > 0.318),
        "missing hot tint",
      );
      function testPins() {
        const { normal, position } = s.geom.attributes;
        const a = jets.instanceMatrix.array;
        for (let k = 0; k < pins.length; k++) {
          const j = pins[k].i * 3;
          for (let i = 0; i < 3; i++)
            ensure(
              Math.abs(position.array[j + i] + 0.014 * normal.array[j + i] - a[k * 48 + 12 + i]) < 1e-5,
              "flame detached",
            );
        }
      }
      testPins();
      pose(0.233, { reaction: strike(1) });
      testPins();
      draw();
      delete e.hotUntil;
      e.dewUntil = 4.4;
      c.quench(v, { unit: e, n: 120 });
      pose(0.45);
      ensure(!jets.parent && !d.cinders.jets && d.cinders.strength < 0, "heat survived quenching");
      const anchor = s.spot;
      const thunder = FrostFX.thunder;
      const source = thunder.socket(v, g.h, e);
      const sink = thunder.socket(v, e, g.h);
      ensure(source.joint && sink.joint && s.spot === anchor, "arc moved the strike marker");
      FrostFX.lightning(v, { a: g.h, b: e, power: 20 });
      const arc = v.fx.find((f) => f.o.name === "Conduction");
      const a = arc.o.geometry.attributes.position;
      const p = new T.Vector3(),
        q = new T.Vector3();
      const start = thunder.sample(source, p).clone();
      const end = thunder.sample(sink, q).clone();
      ensure(p.fromBufferAttribute(a, 0).distanceTo(start) < 0.001, "wrong arc source");
      ensure(
        a.array.some((_, i) => i % 3 === 0 && p.fromArray(a.array, i).distanceTo(end) < 0.001),
        "wrong arc sink",
      );
      hero.userData.pose({ ...hpose, swing: 0.26, combo: 2 }, 0.522);
      pose(0.537, { reaction: strike(-1) });
      for (const f of v.fx) f.tick(0.32);
      ensure(thunder.sample(source, p).distanceTo(start) > 0.01, "static weapon source");
      ensure(q.fromBufferAttribute(a, 0).distanceTo(p) < 0.001, "weapon lag in moving arc");
      ensure(a.array.every(Number.isFinite), "nonfinite chain branch");
      ensure(sounds.join("/") === "steam/arc", "incorrect thermal cues");
      draw();
      pose(5.112);
      ensure(!d.cinders && tint.every((x, i) => x === s.base[i]), "thermal colour did not recover");
      for (const f of v.fx) Art.release(f.o);
      Art.release(foe);
      Art.release(hero);
      total++;
    }
    const g = new Frost.World(
      Frost.initial(2),
      () => {},
      () => 0.5,
    );
    FrostFencing.practice(g, 0, 5);
    const p = { x: 0, z: 0, i: 2 };
    const lengths = FrostFX.caldera.footprint(g, p);
    ensure(lengths[0] === 4 && lengths[lengths.length / 2] < 1.45, "unclipped heat");
    const v = {
      game: g,
      quality: "auto",
      feedback: 1,
      fx: [],
      timed(o, life, tick) {
        scene.add(o);
        this.fx.push({ o, life, tick });
      },
    };
    FrostFX.cast(v, p);
    FrostFX.rime.nova(v, { ...p, i: 1, charge: 1 });
    const sheet = v.fx.find((f) => f.o.name === "Frost wave").o;
    const ice = sheet.geometry.attributes.position;
    let maxSouth = 0,
      maxNorth = 0;
    for (let j = 0; j < ice.count; j++) {
      const x = ice.getX(j),
        z = ice.getZ(j);
      ensure(Number.isFinite(x + z) && Math.hypot(x, z) <= 5.401, "invalid wave");
      if (Math.abs(x) < 0.5) {
        maxSouth = Math.max(maxSouth, z);
        maxNorth = Math.max(maxNorth, -z);
      }
    }
    ensure(
      maxNorth > 1.088 && maxNorth < 1.103 && maxSouth > 5.399,
      "ice ignored wooden barricade " + maxNorth,
    );
    ensure(
      v.fx.some(({ o }) => o.name === "Frost ridge" && o.count > 55),
      "missing ridges",
    );
    for (const t of [0, 0.22, 0.54, 0.61, 0.971]) {
      for (const { o, tick } of v.fx) {
        tick(t);
        if (o.instanceMatrix) ensure(o.instanceMatrix.array.every(Number.isFinite), "bad ember path");
      }
      draw();
    }
    for (const { o } of v.fx) Art.release(o);
    totals.conductors = total;
    Art.detail = "fast";
  }
  checkConduction();

  // A second strike on a moved or dented plate cannot reuse its former bounds.
  function checkClearanceCache() {
    const actor = new T.Group();
    actor.scale.setScalar(1.46);
    const geom = new T.BufferGeometry();
    const pos = new T.Float32BufferAttribute(
      [-1, -1, 0.21, 1, -1, 0.21, 0, 1, 0.21, -1, -1, 0.53, 1, -1, 0.53, 0, 1, 0.53],
      3,
    );
    geom.setIndex([0, 1, 2, 3, 4, 5]);
    geom.setAttribute("position", pos);
    geom.setAttribute("finish", new T.Float32BufferAttribute([2, 2, 2, 1, 1, 1], 1));
    const parts = [0, 1].map((i) => ({
      offset: i * 9,
      p: pos.array.subarray(i * 9, i * 9 + 9),
      indexStart: i * 3,
      indexCount: 3,
    }));
    actor.userData.hitSurface = { geom, parts };
    const skin = { actor, pick: new T.Matrix4().makeScale(1 / 1.46, 1 / 1.46, 1 / 1.46) };
    const probe = (x, d) => Art.glance.clearLine(skin, new T.Vector3(x, 0, 0), new T.Vector3(0, 0, 1), d);
    ensure(probe(0, 0.68), "glow stopped an edge or segment overran its end");
    ensure(!probe(0, 0.79) && probe(2, 0.79), "wrong plate bounds");
    for (let i = 3; i < 6; i++) pos.setX(i, pos.getX(i) + 2);
    pos.needsUpdate = true;
    ensure(probe(0, 0.79) && !probe(2.92, 0.79), "baked pose kept old contact envelope");
    geom.dispose();
    totals.clearance = true;
  }
  checkClearanceCache();

  function checkStrikingFaces() {
    let checked = 0,
      depth = 0;
    for (const id of [0, 1, 2])
      for (const tier of [0, 3]) {
        const kit = Frost.initial(0).equip;
        const main = FrostArsenal.styled(kit[0], id, 1, tier + 1);
        kit[0] = { ...main, tier };
        const actor = Art.warrior(-1, -1, kit, true);
        actor.userData.pose(unit, 0.11);
        const { hilt, hitSurface } = actor.userData;
        const parts = hitSurface.parts.filter((p) => p.joint === hilt);
        ensure(parts.length, "no striking faces for " + id);
        for (const sign of id ? [-1, 1] : [1]) {
          const touch = Art.longarms.edgePoint(new T.Vector3(), { id, sign, overhead: false });
          let overshoot = -Infinity,
            distance = Infinity,
            n = 0;
          const q = new T.Vector3();
          for (const { p } of parts) {
            for (let j = 0; j < p.length; j += 3) {
              q.fromArray(p, j);
              distance = Math.min(distance, q.distanceTo(touch));
              const extra = id ? (q.x - touch.x) * sign : q.y - touch.y;
              overshoot = Math.max(overshoot, extra);
              if (extra > -0.00001) {
                n++;
                if (!id) ensure(Math.hypot(q.x, q.z) < 0.001, "blunt sword point " + tier);
              }
            }
          }
          ensure(
            Math.abs(overshoot) < 0.0001 && distance < 0.0001,
            "strike face does not meet stop " + [id, tier, sign, n, overshoot, distance],
          );
          if (id === 2) ensure(n >= 8, "hammer poll is not solid");
          depth = Math.max(Math.abs(overshoot), depth);
          checked++;
        }
        Art.release(actor);
      }
    totals.faces = { checked, depth };
  }
  checkStrikingFaces();
  function checkFinishes() {
    const A = FrostArsenal;
    let parts = 0,
      combinations = 0;
    const address = (i, polish) => (i + 1) * 8 + polish;
    const check = (model, i, n) => {
      if (i === 8) {
        let count = 0;
        model.traverse((o) => {
          if (o.material?.userData.weave === n) count++;
        });
        ensure(count === 1, "missing or duplicated cloak weave " + n);
      } else {
        const { polish, position } = model.userData.hitSurface.geom.attributes;
        ensure(
          polish.count === position.count && polish.array.includes(address(i, n)),
          "missing finish " + i + "/" + n,
        );
      }
    };
    // Each alternate shape is forged in isolation, then fitted with all
    // the other parts. The same shader must serve every part of the rig.
    const kit = Frost.initial(909).equip;
    for (let i = 0; i < kit.length; i++) {
      for (let j = 0; j < A.names[i].length; j++) {
        const n = ((j + i) % 4) + 1,
          worn = kit.slice();
        worn[i] = A.styled(kit[i], j, (i + j) % A.dyes.length, n);
        const item = Art.warrior(-1, -1, worn, true, null, { part: i });
        check(item, i, n);
        Art.release(item);
        const model = Art.warrior(-1, -1, worn, true);
        model.userData.pose(unit, 0.571);
        check(model, i, n);
        Art.release(model);
        parts++;
      }
    }
    // A stationary fitting includes the portrait mesh. The field has a
    // cheaper head. Polish may regroup triangles by material, but it must
    // preserve the shape and triangle count inside each detail tier.
    const counts = [];
    for (const quality of ["studio", "fine", "fast"]) {
      Art.detail = quality === "studio" ? "auto" : quality;
      let reference;
      for (let n = 0; n < 5; n++) {
        const equipped = kit.map((e, i) => A.styled(e, 0, 0, (i + n) % 5));
        const model = Art.warrior(-1, -1, equipped, quality === "studio");
        model.userData.pose(unit, 0.861);
        for (let i = 0; i < equipped.length; i++) check(model, i, (i + n) % 5);
        const data = model.userData.hitSurface.geom.attributes;
        for (const id of data.polish.array) {
          if (!id) continue;
          const k = Math.floor(id / 8) - 1;
          ensure(k >= 0 && k < kit.length && k !== 8 && id === address(k, (k + n) % 5), "crossed part codes");
        }
        const vertices = data.position.count;
        const indices = model.userData.hitSurface.geom.index.count;
        // Unpainted emitters (notably the two slits in a field visor)
        // are recessed for raw iron. Compare the stamped surfaces by
        // slot and position, independently of material batching order.
        const posed = data.position;
        const points = [];
        for (let j = 0; j < vertices; j++) {
          const region = Math.floor(data.polish.array[j] / 8);
          if (!region) continue;
          const xyz = [posed.getX(j), posed.getY(j), posed.getZ(j)].map((v) => Math.round(v * 1e5));
          points.push(region + "/" + xyz.join("/"));
        }
        points.sort();
        if (!reference) {
          counts.push([vertices, indices]);
          reference = { vertices, indices, points };
        }
        ensure(
          vertices === reference.vertices && indices === reference.indices,
          "cosmetic finish altered topology " + [quality, n, vertices, indices],
        );
        ensure(
          points.length === reference.points.length && points.every((s, j) => reference.points[j] === s),
          "cosmetic finish moved the surface " + [quality, n],
        );
        scene.add(model);
        draw();
        Art.release(model);
        combinations++;
      }
    }
    const [studio, fine, fast] = counts;
    ensure(fast.every((v, i) => v <= fine[i] && fine[i] <= studio[i]), "inverted detail cost");
    totals.finishGeometry = counts;
    Art.detail = "fast";
    totals.finishForms = parts;
    totals.finishMixes = combinations;
  }
  checkFinishes();

  // Compare the actual surface on a rigid, identically lit hammer.
  // Vertex finish IDs alone cannot catch a disconnected shader uniform.
  function checkMetalReflection() {
    const sample = new T.Scene();
    for (const light of scene.children) if (light.isLight) sample.add(light.clone());
    const w = (1.29 * W) / H;
    const eye = new T.OrthographicCamera(-w, w, 1.29, -1.29, 0.1, 90);
    eye.position.set(0, 2, 24);
    eye.lookAt(0, 0, 0);
    const ctx = gl.getContext();
    const captures = [];
    let closest = 255;
    for (let mode = 0; mode < 5; mode++) {
      const gear = Frost.initial(1).equip;
      gear[0] = FrostArsenal.styled(gear[0], 2, 1, mode);
      const hero = Art.warrior(-1, -1, gear, true);
      hero.userData.pose(unit, 0.12);
      const m = FrostFX.surface.weapon(hero);
      m.position.set(0, 0, 0);
      m.scale.setScalar(1);
      m.rotation.set(-0.117, -0.481, -0.082);
      sample.add(m);
      if (!mode) {
        // Fit the whole haft once. The same camera, pose and light must
        // serve every finish, including the narrowest fitted head.
        m.updateMatrixWorld(true);
        eye.updateMatrixWorld();
        const p = m.geometry.attributes.position,
          v = new T.Vector3();
        const bounds = new T.Box3();
        const matrix = new T.Matrix4().multiplyMatrices(eye.matrixWorldInverse, m.matrixWorld);
        for (let i = 0; i < p.count; i++)
          bounds.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(matrix));
        const { x, y } = bounds.getCenter(v);
        const size = bounds.getSize(v);
        const radius = 0.52 * Math.max(size.y, (size.x * H) / W);
        eye.left = x - (radius * W) / H;
        eye.right = x + (radius * W) / H;
        eye.top = y + radius;
        eye.bottom = y - radius;
        eye.updateProjectionMatrix();
      }
      const restore = Art.studioSurface(sample);
      gl.render(sample, eye);
      const rgba = new Uint8Array(W * H * 4);
      ctx.readPixels(0, 0, W, H, ctx.RGBA, ctx.UNSIGNED_BYTE, rgba);
      ensure(ctx.getError() === ctx.NO_ERROR && gl.info.render.calls === 1, "finish readback or batch");
      for (const other of captures) {
        let diff = 0,
          covered = 0;
        for (let i = 0; i < rgba.length; i += 4) {
          if (rgba[i + 3] < 250 || other[i + 3] < 250) continue;
          for (let k = i; k < i + 3; k++) diff += Math.abs(rgba[k] - other[k]);
          covered++;
        }
        ensure(covered > 4900, "no solid metal sample");
        closest = Math.min(closest, diff / (3 * covered));
      }
      captures.push(rgba);
      restore();
      Art.release(m);
      Art.release(hero);
    }
    ensure(closest > 1.6, "indistinguishable finishes in studio " + closest);
    totals.finishSeparation = +closest.toFixed(2);
  }
  checkMetalReflection();

  function checkGestures() {
    const C = FrostChannel;
    const f = new T.Vector3(),
      m = new T.Matrix4(),
      inv = new T.Matrix4();
    const rear = f.clone(),
      tip = f.clone();
    let steps = 0,
      contacts = 0,
      maxGap = 0;
    let head = 2,
      torso = 2,
      ground = 2;
    for (let skin = 0; skin < 7; skin++) {
      const s = Frost.initial(18),
        items = s.equip;
      items[0] = FrostArsenal.styled(items[0], skin, 1, 4);
      items[9] = FrostArsenal.styled(items[9], skin % 3, 1, 1);
      const actor = Art.warrior(-1, -1, items);
      const { hilt, buckler, footsteps, hitSurface } = actor.userData;
      const chest = hilt.parent.parent.parent;
      const parts = hitSurface.parts.filter((p) => p.joint === hilt);
      const shell = hitSurface.parts.filter((p) => {
        for (let joint = p.joint; joint; joint = joint.parent)
          if (footsteps.soles.some((k) => k.leg.thigh === joint)) return false;
        return true;
      });
      // Stride, lateral step and planted cast. Check all three phases
      // continuously instead of checking a single pleasing key pose.
      for (let move = 0; move < 3; move++) {
        const signals = [];
        for (let id = 1; id <= 3; id++) {
          for (let k = 0; k <= 36; k++) {
            const n = 37 * (id - 1) + k;
            const spell = { id, age: (k - 16) / 60, level: Math.min(1, k / 16), opening: Math.min(1, k / 8) };
            actor.userData.pose(
              {
                ...unit,
                angle: 0,
                walk: move ? n * 0.202 : 0,
                x: move === 2 ? 0.051 * n : 0,
                z: move === 1 ? 0.053 * n : 0,
                dash: 0,
                swing: 0.32 - spell.age,
                cast: id,
                spell,
              },
              move * 3 + n / 60,
            );
            const floor = Art.motion.support(shell);
            ensure(
              Number.isFinite(floor) && floor >= -0.004,
              "gesture through floor " + [skin, move, id, k, floor],
            );
            ground = Math.min(ground, floor);
            inv.copy(chest.matrixWorld).invert();
            m.multiplyMatrices(inv, hilt.matrixWorld);
            for (const part of parts) {
              for (let i = 0; i < part.p.length; i += 6) {
                f.fromArray(part.p, i).applyMatrix4(m);
                if (f.y >= 0.94 && f.y <= 1.686) torso = Math.min(torso, Math.hypot(f.x, f.z * 1.13));
                if (f.y > 1.683) head = Math.min(head, Math.hypot(f.x, f.y - 2.02, f.z));
              }
            }
            if (skin === 5) {
              rear.set(0, -0.428, 0).applyMatrix4(buckler.parent.matrixWorld);
              hilt.worldToLocal(rear);
              const d = Math.hypot(rear.x, rear.z);
              ensure(
                d < 0.00001 && rear.y < -0.301 && rear.y > -0.886,
                "rear grip missed pole " + [move, id, k, rear.y, d],
              );
              maxGap = Math.max(maxGap, d);
            }
            if (k === 20) signals.push(tip.set(0, 1.341, 0).applyMatrix4(m).clone());
            steps++;
          }
        }
        if (skin !== 3)
          for (let i = 0; i < 3; i++)
            ensure(
              signals[i].distanceTo(signals[(i + 1) % 3]) > 0.08,
              "indistinct weapon follow-through " + skin,
            );
      }
      scene.add(actor);
      for (let id = 1; id <= 3; id++) {
        const v = {
          game: null,
          hero: actor,
          feedback: skin % 2,
          group: null,
          update: null,
          timed(o, life, fn) {
            this.group = o;
            this.update = fn;
            scene.add(o);
          },
        };
        const g = (v.game = new Frost.World(
          s,
          (event, p) => {
            if (event === "gather") FrostFX.conduit.gather(v, p);
          },
          () => 0.5,
        ));
        ensure(FrostFencing.practice(g, 0, 1), "channel drill");
        ensure(C.begin(g, id, "held"), "channel start");
        const target = C.active(g);
        g.step(0.024);
        for (let j = 0; j < 14; j++) g.step(0.023);
        actor.userData.pose(FrostFencing.pose(g), 4.62 + id);
        v.update(0.37);
        ensure(v.group.visible && v.group.children.every((child) => child.visible), "channel invisible");
        for (const child of v.group.children) {
          if (child.isMesh)
            ensure(child.geometry.attributes.position.array.every(Number.isFinite), "spell NaN");
        }
        draw();
        if (skin % 2) {
          C.lift(g, "held");
          g.step(0.017);
          actor.userData.pose(FrostFencing.pose(g), 4.67 + id);
          v.update(0.4);
          ensure(target.committed && g.tally.hits === 3 && v.group.visible, "release afterimage");
          for (let j = 0; j < 10; j++) g.step(0.024);
        } else C.interrupt(g);
        v.update(0.62);
        ensure(!v.group.visible, "left a charge mesh after cancel");
        Art.release(v.group);
        contacts++;
      }
      Art.release(actor);
    }
    ensure(head > 0.31 && torso > 0.288, "weapon passed through helmet or harness " + [head, torso]);
    totals.spellPoses = steps;
    totals.channels = contacts;
    totals.channelClearance = [ground, head, torso, maxGap].map((n) => Math.round(n * 1000));
    Art.detail = "fast";
  }
  checkGestures();
  function checkTalismans() {
    const ground = new T.Vector3(),
      p = ground.clone(),
      world = new T.Matrix4(),
      lip = new T.Matrix4();
    let spacing = 2,
      foot = 2,
      steps = 0,
      closest = null,
      peak = 0;
    const seen = new Set();
    for (let k = 0; k < 20; k++) {
      const id = k % 4,
        tier = 1 + Math.floor((k + 4) / 8),
        form = Math.floor(k / 4) % 2 === 0 && k >= 8 ? 1 : 0;
      const look = { id, tier, form };
      const pieces = Frost.initial(1).equip;
      for (const slot of [0, 7, 9])
        pieces[slot] = FrostArsenal.styled(pieces[slot], k % (slot ? 3 : 7), 1, 4);
      const actor = Art.warrior(-1, -1, pieces, false, null, { talisman: look });
      const { pivot, jewel, pulse } = actor.userData.talisman;
      const upper = pivot.parent;
      const parts = actor.userData.hitSurface.parts.filter(
        ({ joint }) => joint === jewel || joint.parent === jewel,
      );
      ensure(parts.length >= 3, "missing animated ornament");
      const size = parts.reduce((n, part) => n + part.p.length, 0);
      peak = Math.max(peak, size / 3);
      seen.add([look.id, look.tier, look.form].join("/"));
      const zero = pivot.position.clone();
      const turn = jewel.children[0].quaternion.clone();
      let min = 2,
        max = -2,
        air = 0;
      for (let n = 0; n < 48; n++) {
        const dash = n >= 13 && n < 19;
        if (n === 17) pulse();
        const t = n / 48 + 0.2;
        actor.userData.pose(
          {
            ...unit,
            x: n * 0.046,
            z: 0,
            cast: 0,
            combo: k % 3,
            angle: Math.sin(t * 4),
            walk: n * 0.194,
            swing: n < 20 ? 0 : 0.32 - (n - 20) / 48,
            dash: dash ? 0.09 : 0,
          },
          t,
        );
        const a = pivot.rotation.z;
        min = Math.min(min, a);
        max = Math.max(max, a);
        air = Math.max(air, 1 - Math.abs(jewel.children[0].quaternion.dot(turn)));
        ensure(pivot.position.distanceTo(zero) < 1e-6, "detached belt");
        for (const part of parts) {
          world.copy(part.joint.matrixWorld);
          for (let j = 0; j < part.p.length; j += 33) {
            ground.fromArray(part.p, j).applyMatrix4(world);
            foot = Math.min(foot, ground.y);
          }
          for (const flap of upper.userData.flaps) {
            lip.copy(flap.matrixWorld).invert().multiply(world);
            for (let j = 0; j < part.p.length; j += 9) {
              p.fromArray(part.p, j).applyMatrix4(lip);
              if (p.y > 0.004 || Math.abs(p.x) > 0.122) continue;
              const clearance = p.z + p.y * 0.214;
              if (clearance < spacing) {
                spacing = clearance;
                closest = [k, n, p.x, p.y, p.z, flap.rotation.x, pivot.rotation.x];
              }
            }
          }
        }
        steps++;
      }
      ensure(max - min > 0.051 && air > 1e-5, "frozen hinge " + [k, air, min, max]);
      Art.release(actor);
    }
    ensure(foot > 0.02 && spacing > 0.004, "relic intersects ground or tasset " + [foot, spacing, closest]);
    ensure(seen.size === 20 && peak < 5200, "unexpected ornament inventory or size");
    totals.charms = { steps, looks: seen.size, largest: peak, clearance: Math.round(1000 * spacing) };
  }
  checkTalismans();
  function checkRelicCover() {
    const g = new Frost.World(
      Frost.initial(2),
      () => {},
      () => 0.5,
    );
    ensure(FrostFencing.practice(g, 0, 5), "relic drill");
    let samples = 0,
      fields = 0;
    const v = {
      game: g,
      feedback: true,
      timed(o, life, update) {
        ensure(life > 0 && life < 1, "field lifetime");
        update(0.85);
        const a = o.geometry.attributes.position;
        const q = { x: 0, z: 0 };
        for (let i = 0; i < a.count; i++) {
          q.x = o.position.x + a.getX(i) * o.scale.x;
          q.z = o.position.z + a.getZ(i) * o.scale.z;
          ensure(
            Number.isFinite(a.getY(i)) && g.clearSight(o.position, q),
            "field leaks through obstacle " + [fields, i, q.x, q.z],
          );
          samples++;
        }
        fields++;
        Art.release(o);
      },
    };
    for (const [x, z, ray, d] of [
      [0.25, -0.783, Math.PI, 0.316],
      [-3.78, 0.14, -Math.PI / 2, 0.327],
      [3.693, -0.103, Math.PI / 2, 0.374],
    ]) {
      for (const [id, r] of [
        [1, 3.4],
        [2, 3.6],
        [3, 5],
      ]) {
        const p = { id, x, z, r, form: 0, phase: "release" };
        const cap = FrostFX.amulets.radius(g, p, ray);
        ensure(cap <= d + 0.002 && d - cap < r / 124, "unclipped field " + [x, cap, d]);
        const open = x > 3 ? -0.692 : 0;
        ensure(FrostFX.amulets.radius(g, p, open) === r, "open ground dark");
        if (x > 3) {
          const crate = FrostCrates.stacks(g)[0];
          const limit = crate.z - crate.d - 0.119 - z;
          const clipped = FrostFX.amulets.radius(g, p, 0);
          ensure(clipped <= limit + 0.001 && limit - clipped < r / 124, "light leaked through cargo");
        }
        FrostFX.amulets.event(v, p);
        if (id === 2) FrostFX.amulets.event(v, { ...p, delay: 0.56 });
      }
    }
    ensure(fields === 12 && samples > 5000, "missing field");
    const stack = FrostCrates.stacks(g)[0];
    FrostCrates.strike(g, stack, { x: stack.x, y: 1.17, z: stack.z - stack.d, heavy: true }, 0, 2, 1);
    ensure(
      !stack.hp && FrostFX.amulets.radius(g, { x: 3.693, z: -0.103, r: 5 }, 0) === 5,
      "ghost light obstruction",
    );
    totals.relicCover = { fields, samples };
  }
  checkRelicCover();

  function checkDepth() {
    const g = new Frost.World(
      Frost.initial(7),
      () => {},
      () => 0.37,
    );
    FrostDelve.camp(g);
    const world = Art.canals.scene(g);
    const pool = new T.Scene();
    pool.fog = new T.Fog(0x405050, 9.82, 39.85);
    const sun = new T.DirectionalLight(),
      sky = new T.HemisphereLight(),
      rim = new T.DirectionalLight();
    sun.position.set(-6, 13, 8);
    rim.position.set(5, 4, -7);
    sun.castShadow = true;
    pool.add(world, sun, sky, rim);
    const v = { game: g, seaTime: world.userData.seaTime, quality: "fast", scene: pool, sun, rim, sky };
    const rows = [];
    world.traverse((o) => {
      const geom = o.geometry;
      if (o.isMesh && geom.index) rows.push({ o, geom, index: geom.index.array.slice(), mat: o.material });
    });
    const check = () => {
      for (const { o, geom, index, mat } of rows) {
        ensure(
          o.material === mat &&
            geom.drawRange.count === Infinity &&
            geom.index.array.every((value, i) => value === index[i]),
          "camera damaged the panorama",
        );
      }
    };
    const camera = new T.PerspectiveCamera(51, W / H, 0.093, 184);
    camera.position.set(g.h.x, 5, g.h.z + 6);
    camera.lookAt(g.h.x, 1, g.h.z);
    camera.updateMatrixWorld();
    const prev = gl.shadowMap.enabled;
    gl.shadowMap.enabled = true;
    gl.render(pool, camera);
    const base = gl.info.render.triangles;
    const clip = Art.depthPass.create(world, v);
    for (let i = 0; i < 3; i++) {
      camera.rotateY(1.311);
      camera.updateMatrixWorld();
      clip.update(camera);
      gl.render(pool, camera);
      ensure(gl.info.render.triangles > 0 && gl.info.render.triangles < base, "camera did not clip terrain");
      ensure(
        rows.some((q) => q.o.material !== q.mat),
        "camera did not select follow shader",
      );
      clip.restore();
      check();
    }
    clip.update(camera);
    clip.dispose();
    check();
    gl.shadowMap.enabled = prev;
    sun.shadow.dispose();
    Art.release(world);
    // Repeat with local lamps and a repeated scaffold whose geometry
    // cannot be culled using the first instance's world transform.
    const court = Art.terrain(1);
    const far = Art.fjord();
    const scaffold = new T.Mesh(new T.BoxGeometry(16, 4, 16, 12, 12, 12), new T.MeshPhongMaterial());
    const twin = scaffold.clone();
    twin.position.set(12, 5, 13);
    court.add(scaffold, twin);
    const lamp = new T.PointLight(0xffa164, 48, 9, 1.65);
    lamp.position.set(4, 2.5, 4);
    const yard = new T.Scene();
    yard.fog = pool.fog;
    yard.add(court, far, sun, sky, rim, lamp);
    const before = court.children.map((o) => o.material);
    camera.position.set(0, 4, 9);
    camera.lookAt(0, 1, 0);
    camera.updateMatrixWorld();
    gl.shadowMap.enabled = true;
    gl.render(yard, camera);
    const pass = Art.depthPass.create(
      court,
      { ...v, gl, scene: yard, chase: { sky: far }, game: { zone: 1, h: { x: 0, z: 0 } }, t: 1 },
      false,
      far,
    );
    pass.update(camera);
    ensure(
      court.children.some((o, i) => o.material !== before[i]),
      "no arena coating",
    );
    ensure(scaffold.geometry.drawRange.count === Infinity, "shared scaffold clipped");
    pass.render(camera);
    ensure(court.visible && far.visible && gl.getRenderTarget() === null, "stale scenery state");
    pass.dispose();
    ensure(
      court.children.every((o, i) => o.material === before[i]),
      "stale arena coating",
    );
    gl.shadowMap.enabled = prev;
    sun.shadow.dispose();
    Art.release(far);
    Art.release(court);
  }
  checkDepth();
  function testDaylight() {
    const quality = Art.detail,
      software = Art.software;
    const room = new T.Scene(),
      focus = new T.OrthographicCamera(-1.6, 1.6, 1.3, -1.3, 0.04, 20);
    focus.position.set(0, 1.264, 6);
    focus.lookAt(0, 1.264, 0);
    const sun = new T.DirectionalLight(0xffddb0, 1.42),
      sky = new T.HemisphereLight(0xfaceaa, 0x936879, 1.15);
    sun.position.set(-5, 9, 4);
    const flame = new T.PointLight(0xff6343, 12, 4.2, 1.65);
    const L = FrostDaylight;
    room.add(sun, sky, flame);
    const units = [0, 1].map((id) => {
      const a = Art.warrior(0, 1, [], false);
      a.userData.pose({ ...unit, x: (id - 0.5) * 1.55 }, 0.61);
      room.add(a);
      return a;
    });
    const ctx = gl.getContext(),
      pixels = () => {
        const w = ctx.drawingBufferWidth,
          h = ctx.drawingBufferHeight;
        gl.render(room, focus);
        const image = new Uint8Array(w * h * 4);
        ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, image);
        ensure(ctx.getError() === ctx.NO_ERROR, "room lighting draw failed");
        return image;
      };
    const delta = (a, b, l = 0, r = 1) => {
      const w = ctx.drawingBufferWidth;
      let diff = 0;
      for (let i = 0; i < a.length; i += 4) {
        const u = ((i / 4) % w) / w;
        if (u < l || u > r) continue;
        diff += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      }
      return diff;
    };
    const cloth = (a) => a.userData.hitSurface.draw;
    const counts = [];
    for (const fast of [false, true]) {
      Art.configure(fast);
      Art.detail = "fine";
      units.forEach((a, i) => a.userData.pose({ ...unit, x: (i - 0.5) * 1.55 }, 0.72));
      flame.position.set(-1.3, 1.729, 1.48);
      const restore = fast ? null : Art.studioSurface(room);
      const left = pixels();
      const mats = units.map((a) => cloth(a).material);
      ensure(
        mats[0] !== mats[1] && L.original(mats[1]) === L.original(mats[0]),
        "collision shadows were shared across rigs",
      );
      flame.position.x = 1.3;
      const right = pixels();
      ensure(delta(left, right) > 900, "stationary gauntlet ignored moving lantern");
      flame.visible = false;
      const still = pixels();
      ensure(delta(still, right) > 730 && !L.uniforms.roomGlow.value[0].w, "torch did not go out");
      ensure(delta(still, pixels()) === 0, "lighting flicker at rest");
      const wetCalls = gl.info.render.calls,
        faces = gl.info.render.triangles;
      room.userData.rain = new T.Vector2(1, 0.615);
      const wet = pixels();
      ensure(delta(wet, still, 0, 0.45) > 1500 && delta(wet, still, 0.55, 1) > 1500, "wet finish missing");
      ensure(delta(wet, pixels()) === 0, "water moving while the view is frozen");
      ensure(gl.info.render.calls === wetCalls && gl.info.render.triangles === faces, "extra rain mesh");
      delete room.userData.rain;
      ensure(
        delta(still, pixels()) === 0 && L.uniforms.roomRain.value.x === 0,
        "rain followed a dry fitting",
      );
      // Roll only the camera. A highlight glued to the screen would move.
      focus.rotation.z = Math.PI;
      const roll = pixels();
      focus.rotation.z = 0;
      let error = 0,
        level = 0;
      for (let i = 0; i < still.length; i += 4) {
        const j = still.length - i - 4;
        if (still[i + 3] < 254 || roll[j + 3] < 254) continue;
        for (let c = 0; c < 3; c++) {
          error += Math.abs(still[i + c] - roll[j + c]);
          level += still[i + c];
        }
      }
      ensure(level > 1e6 && error / level < 0.029, "camera-relative highlight " + error / level);
      const look = units[1];
      look.userData.pose({ ...unit, x: 0.775, angle: 0.678, swing: 0.221 }, 1.352);
      const turn = pixels();
      const held = delta(still, turn, 0, 0.272);
      ensure(held === 0, "second knight shadow moved on first knight");
      ensure(delta(still, turn, 0.654, 1) > 11000, "second model did not move");
      const draw = cloth(look);
      draw.material = L.original(draw.material);
      const separated = pixels();
      draw.material = mats[1];
      const loss = delta(turn, separated, 0.638, 1);
      ensure(loss > 5800, "no contact shading");
      counts.push({ change: delta(left, right), loss, held, roll: error / level });
      restore?.();
      flame.visible = true;
    }
    const a = units[0],
      mesh = cloth(a),
      fine = mesh.material;
    Art.detail = "fast";
    a.userData.pose({ ...unit, x: -0.775 }, 1.92);
    const quick = mesh.material;
    ensure(quick !== fine && L.original(quick) === quick, "fast path retained full shading");
    const restore = Art.studioSurface(room),
      full = mesh.material;
    ensure(full !== fine && full !== quick && L.original(full) !== full, "studio missed anchors");
    pixels();
    restore();
    ensure(mesh.material === quick, "studio did not return the original material");
    let freed = 0;
    for (const q of [fine, full]) q.addEventListener("dispose", () => freed++);
    for (const a of units) Art.release(a);
    ensure(freed === 2, "leaked per-knight material");
    Art.detail = quality;
    Art.configure(software);
    totals.daylight = counts;
  }
  testDaylight();
  function shieldGrip() {
    const B = FrostBulwark,
      P = FrostFX.surface,
      S = FrostFencing;
    let glances = 0,
      reflected = 0,
      raised = 0,
      caught = 0,
      pins = 0,
      roll = 0;
    let azimuth = 0,
      rim = 0,
      rimSamples = 0;
    let placement = 0,
      worst = 0,
      plane = 0,
      minFloor = Infinity;
    const point = new T.Vector3(),
      test = new T.Vector3(),
      ref = new T.Vector3();
    const matrix = new T.Matrix4();
    const material = new Set();
    for (let zone = 0; zone < 3; zone++)
      for (const elite of [0, 1]) {
        const actor = Art.contours.actor(() => Art.warrior(0, zone, [], false, null, { elite }));
        const { guardPlate: plate, guardPieces: parts, hitSurface: data, hilt } = actor.userData;
        ensure(plate && parts.length > 1, "missing rigid shield");
        const s = Frost.initial(1);
        s.equip[0] = FrostArsenal.styled(s.equip[0], 3, 1, 4);
        s.wins = [2, 2, 2];
        const g = new Frost.World(
          s,
          (type, p) => {
            if (type !== "shieldHit") return;
            const q = p.point;
            const mark = P.shield(view, p);
            ensure(mark?.facet, "hit outside moving shield");
            ensure(data.spot && parts.some((v) => v.joint === data.spot.joint), "arrow hit flesh");
            worst = Math.max(worst, Math.hypot(mark.x - q.x, mark.y - q.y, mark.z - q.z));
            material.add(p.material);
            caught++;
          },
          () => 0.475,
        );
        S.practice(g, zone, 7);
        g.intro = 0;
        const e = g.enemies[0],
          a = e.buckler;
        Object.assign(e, { elite, x: 0.172, z: -0.098, angle: 0.52 });
        scene.add(actor);
        const view = {
          game: g,
          units: new Map([[e, actor]]),
          quality: elite ? "fine" : "fast",
          fx: [],
          looseSound() {},
          timed(o, life, tick) {
            scene.add(o);
            this.fx.push({ o, life, tick });
          },
        };
        let timer = 0;
        const pose = () => {
          actor.userData.pose(e, (timer += 0.015625));
          actor.updateMatrixWorld(true);
        };
        const style = B.styles[zone];
        for (let j = 0; j <= 64; j++) {
          const t = j / 64;
          e.angle = -1.788 + 3.563 * t;
          e.walk = t * 3.45;
          a.lift = Math.min(1, t * 3);
          a.back = 1.245;
          a.age = t - 0.39;
          a.twist = 1.21;
          if (a.age < 0) a.back = 0;
          pose();
          const scale = T.MathUtils.clamp(a.lift, 0, 1);
          if (scale < 1) continue;
          // Sample the actual grip of the raised shield and the visible face.
          const centre = B.centre(e);
          ref.set(0, 0, style.depth);
          actor.worldToLocal(plate.localToWorld(ref));
          ref.multiplyScalar(actor.scale.x);
          const error = ref.distanceTo(test.set(centre.x, centre.y, centre.z));
          placement = Math.max(placement, error);
          // The facing of the mesh must agree with the horizontal slice,
          // including the wrist's first return and the smaller overshoot.
          point.set(0, 0, style.depth + 1);
          actor.worldToLocal(plate.localToWorld(point));
          point.multiplyScalar(actor.scale.x).sub(ref);
          azimuth = Math.max(azimuth, Math.abs(Math.atan2(point.x, point.z) - centre.yaw));
          const planeFrame = FrostPhysics.shieldFrame(e);
          for (const side of [-0.867, 0.867]) {
            const x = planeFrame.x + planeFrame.w * side;
            const z = planeFrame.z - planeFrame.curve * side * side;
            const sn = Math.sin(planeFrame.angle),
              cs = Math.cos(planeFrame.angle);
            const sample = {
              x: e.x + x * cs + z * sn,
              y: planeFrame.y,
              z: e.z + z * cs - x * sn,
              vertical: 0,
              normal: planeFrame.angle + Math.PI,
            };
            const surface = P.find(actor, sample, parts, false);
            ensure(surface, "no triangle at displaced rim");
            rim = Math.max(rim, surface.world.distanceTo(test.set(sample.x, sample.y, sample.z)));
            rimSamples++;
          }
          if (!a.back || a.age > 0.363) plane = Math.max(plane, error);
          const mark = B.meet(e, { x: e.x + Math.sin(e.angle) * 2, z: e.z + Math.cos(e.angle) * 2 }, 0);
          const impact = P.find(
            actor,
            { ...mark, vertical: 0, normal: e.angle + Math.PI },
            parts,
            false,
            true,
          );
          ensure(
            impact && parts.includes(impact.part) && impact.world.distanceTo(test.set(e.x, 0, e.z)) > 1,
            "shield face lost on raised arm",
          );
          raised++;
        }
        e.angle = 0.52;
        e.walk = 0;
        a.back = 0;
        a.age = 1;
        Object.assign(g.h, {
          x: e.x + 3.4 * Math.sin(e.angle),
          z: e.z + 3.4 * Math.cos(e.angle),
          angle: e.angle + Math.PI,
        });
        pose();
        a.hp = 58;
        for (let n = 0; n < 2; n++) {
          g.h.combo = 0;
          g.h.cd[0] = 0;
          g.use(0);
          for (let j = 0; j < 30; j++) g.step(0.0125);
          pose();
          if (!n)
            ensure(
              view.fx.filter((f) => f.o.userData.shieldJoint).length === (zone === 0 ? 1 : 0),
              "shaft bound to wrong material",
            );
        }
        ensure(!a.hp && plate.scale.x < 0.001 && hilt.scale.x > 0.4, "shield dropped the other hand");
        const shell = view.fx.find((f) => f.o.userData.thrown);
        ensure(shell, "no thrown plate");
        const prop = shell.o.children[0];
        ensure(
          prop.userData.buckler && prop.children.length === (zone === 0 ? 2 : 0),
          "the shafts did not stay in the detached shield",
        );
        pins += prop.children.length;
        ensure(!view.fx.some((f) => f.o.userData.shieldJoint), "transferred shaft still tracks the hand");
        const ricochets = view.fx.filter((f) => f.o.userData.shaft);
        ensure(ricochets.length === (zone === 0 ? 0 : 2), "arrow not deflected");
        for (const shaft of ricochets) {
          const shaftModel = shaft.o.children[0];
          const start = shaftModel.position.clone();
          shaft.tick(0.074 / shaft.life);
          const delta = shaftModel.position.clone().sub(start);
          const outward = delta.x * Math.sin(e.angle) + delta.z * Math.cos(e.angle);
          if (outward > 0.025) reflected++;
          for (let frame = 3; frame <= 40; frame++) {
            shaft.tick(frame / 41);
            shaft.o.updateMatrixWorld(true);
            minFloor = Math.min(minFloor, new T.Box3().setFromObject(shaftModel, true).min.y);
            glances++;
          }
        }
        // Measure the real blade, handle, studs and both shafts after every bounce.
        for (let j = 0; j <= 55; j++) {
          shell.tick(j / 56);
          shell.o.updateMatrixWorld(true);
          prop.traverse((m) => {
            if (!m.isMesh) return;
            const pos = m.geometry.attributes.position;
            matrix.copy(m.matrixWorld);
            for (let i = 0; i < pos.count; i++) {
              point.fromBufferAttribute(pos, i).applyMatrix4(matrix);
              minFloor = Math.min(minFloor, point.y);
            }
          });
          roll++;
        }
        for (const f of view.fx) Art.release(f.o);
        Art.release(actor);
      }
    ensure(
      plane < 1e-5 && placement < 1e-5 && azimuth < 1e-5 && worst < 0.125,
      "shield mesh drifted from guard plane " + [plane, placement, azimuth, worst],
    );
    ensure(rimSamples === 516 && rim < 0.035, "gap at turning rim " + [rimSamples, rim]);
    ensure(
      caught === 12 && pins === 4 && reflected === 8 && material.size === 3,
      "shield deflection or pin lost",
    );
    ensure(minFloor >= 0.021 && roll === 336 && glances === 304, "lost post-impact support");
    totals.shields = {
      azimuth,
      rim,
      rimSamples,
      reflected,
      glances,
      raised,
      placement,
      plane,
      worst,
      caught,
      pins,
      roll,
      minFloor,
      materials: material.size,
    };
  }
  shieldGrip();
  function turns() {
    const sample = new T.Vector3();
    let slip = 0,
      base = 0,
      pose = 0,
      steps = 0,
      glance = 0,
      together = 0,
      most = 0;
    for (let zone = 0; zone < 3; zone++)
      for (const kind of [0, 1])
        for (const side of [1, -1]) {
          const elite = kind === 0 && side === -1 ? 1 : 0;
          const actor = Art.contours.actor(() => Art.warrior(kind, zone, [], false, null, { elite }));
          const { footsteps: gait, hitSurface, pose: resolve } = actor.userData;
          let face;
          actor.traverse((o) => {
            if (o.userData.expression) face = o.userData.expression;
          });
          const { iris } = face;
          const boots = gait.soles.map(({ leg }) =>
            hitSurface.parts.filter(({ joint }) => {
              for (let j = joint; j; j = j.parent) if (j === leg.ankle) return true;
              return false;
            }),
          );
          const s = Frost.initial(1);
          s.wins = [3, 3, 3];
          const g = new Frost.World(
            s,
            () => {},
            () => 0.5,
          );
          g.enter(zone, 1);
          g.intro = 0;
          Object.assign(g.h, { x: 0, z: 0 });
          const e = g.enemies[kind];
          g.enemies = [e];
          Object.assign(e, { elite, x: 0, z: 1.347, angle: side * 0.002, cool: 7 });
          scene.add(actor);
          const start = iris[0].position.x;
          for (let n = 0; n <= 60; n++) {
            if (n) FrostFormation.arrange(g, 1 / 48);
            resolve(e, n / 48);
            actor.updateMatrixWorld(true);
            let planted = 0;
            for (let i = 0; i < 2; i++) {
              const f = gait.state.feet[i];
              const y = Art.motion.support(boots[i]) / actor.scale.y;
              base = Math.max(base, Math.abs(y - f.clearance - 0.011));
              if (!f.locked) continue;
              planted++;
              gait.soles[i].leg.ankle.getWorldPosition(sample);
              slip = Math.max(slip, Math.hypot(sample.x - f.stampX, sample.z - f.stampZ));
            }
            if (!planted) together++;
            if (n === 10 && (iris[0].position.x - start) * side > 0.006) glance++;
            most = Math.max(most, Math.abs(iris[0].position.x - start));
            pose++;
          }
          steps += gait.state.steps;
          Art.release(actor);
        }
    ensure(slip < 0.002 && base < 0.001 && !together, "pivot foot slid or lifted " + [slip, base, together]);
    ensure(
      steps >= 52 && steps < 100 && glance === 12 && most < 0.012,
      "eyes or footwork lost " + [steps, glance, most],
    );
    totals.pivot = { pose, steps, base, slip, glance, together, most };
  }
  turns();
  function checkBraking() {
    let poses = 0,
      landings = 0,
      slides = 0,
      marks = 0,
      peak = 0,
      miss = 0,
      unsupported = 0,
      drift = 0,
      travel = 0;
    const point = new T.Vector3();
    for (const zone of [0, 1, 2])
      for (const kind of [-1, 0, 1]) {
        const equip = Frost.initial(5).equip;
        const actor = Art.contours.actor(() =>
          Art.warrior(kind, kind === -1 ? -1 : zone, kind === -1 ? equip : [], false, null, { elite: 0 }),
        );
        const { footsteps: gait, hitSurface, pose } = actor.userData;
        const boots = gait.soles.map(({ leg }) =>
          hitSurface.parts.filter(({ joint }) => {
            for (let j = joint; j; j = j.parent) if (j === leg.ankle) return true;
            return false;
          }),
        );
        const scene = new T.Scene();
        scene.add(actor);
        const camera = new T.PerspectiveCamera(48, 1, 0.02, 40);
        camera.position.set(3, 1.78, -2.1);
        camera.lookAt(0, 0.9, 0);
        camera.updateMatrixWorld(true);
        const view = { scene, camera, t: 0, game: { zone, h: { x: 0, z: 0 } }, feedback: true };
        const treads = FrostFX.treads.create(view);
        const seen = new Set();
        view.footSound = (p) => {
          if (p.scrape) {
            slides++;
            ensure(!seen.has(gait.state.nextCatch), "duplicate scuff");
            seen.add(gait.state.nextCatch);
          } else landings++;
        };
        for (const yaw of [0, Math.PI, Math.PI / 2, -2.013]) {
          const u = {
            ...unit,
            x: 0,
            z: 0,
            angle: 2.01,
            kind,
            elite: 0,
            walk: 0,
            swing: 0,
            dash: 0,
            combo: 0,
          };
          const a = yaw + u.angle,
            s = Math.sin(a),
            c = Math.cos(a);
          const scale = actor.scale.y;
          let last = null;
          const offset = view.t + 0.4;
          for (let i = 0; i < 45; i++) {
            const t = i / 72,
              speed = 13.7 * Math.exp(-t * FrostPhysics.drag),
              d = (13.7 - speed) / FrostPhysics.drag;
            view.t = offset + t;
            Object.assign(u, {
              x: d * s * scale,
              z: d * c * scale,
              knockX: speed * s * scale,
              knockZ: speed * c * scale,
            });
            pose(u, view.t);
            actor.updateMatrixWorld(true);
            treads.contact(actor, kind === -1);
            treads.contact(actor, kind === -1);
            treads.update();
            const state = gait.state;
            if (i && state.catch && !state.feet.some((f) => f.locked)) unsupported++;
            for (let j = 0; j < 2; j++) {
              const f = state.feet[j];
              const y = Art.motion.support(boots[j]) / scale;
              miss = Math.max(miss, Math.abs(y - f.clearance - 0.011));
              const shoe = gait.soles[j];
              shoe.leg.ankle.getWorldPosition(point);
              if (f.locked) {
                const x =
                  u.x + scale * (Math.sin(u.angle) * shoe.target.z + Math.cos(u.angle) * shoe.target.x);
                const z =
                  u.z + scale * (Math.cos(u.angle) * shoe.target.z - Math.sin(u.angle) * shoe.target.x);
                drift = Math.max(drift, Math.hypot(point.x - x, point.z - z) / scale);
              }
              if (f.scuff) travel += Math.hypot(f.scuff.dx, f.scuff.dz) / scale;
              if (last?.[j]) peak = Math.max(peak, point.distanceTo(last[j]) / scale);
              (last ??= [])[j] = point.clone();
            }
            if (treads.mesh.visible && i === 9) {
              marks++;
              const geo = treads.mesh.geometry;
              ensure(
                geo.drawRange.count <= 6 * 256 &&
                  Object.values(geo.attributes).every((a) => a.array.every(Number.isFinite)),
                "scuff overflow",
              );
            }
            poses++;
          }
        }
        view.t += 10;
        treads.update();
        ensure(!treads.mesh.visible, "scrape failed to expire");
        Art.release(actor);
        Art.release(treads.mesh);
      }
    ensure(
      !unsupported && miss < 0.001 && drift < 0.002 && peak < 0.231,
      "support lifted, slipped or jumped " + [miss, drift, peak, unsupported],
    );
    ensure(
      slides === 36 && landings === 72 && marks === 36 && travel > 19 && travel < 32,
      "wrong scuff/landing count " + [slides, landings, marks, travel],
    );
    totals.braking = { poses, landings, slides, marks, peak, miss, unsupported, drift, travel };
  }
  checkBraking();
  function channelStaff() {
    const A = FrostMissiles;
    let release = 0,
      floor = 100,
      moving = 0,
      which = 0,
      steps = 0,
      drift = 0;
    for (let zone = 0; zone < 3; zone++)
      for (const elite of [0, 1]) {
        const actor = Art.contours.actor(() => Art.warrior(1, zone, [], false, null, { elite }));
        const { hilt, pose, hitSurface } = actor.userData;
        const parts = hitSurface.parts.filter((p) => p.joint === hilt);
        const g = new Frost.World(
          Frost.initial(1),
          () => {},
          () => 0.5,
        );
        g.s.wins = [3, 3, 3];
        g.enter(zone, 1);
        g.intro = 0;
        const e = g.enemies[1];
        g.enemies = [e];
        e.elite = elite;
        e.x = 0.196;
        e.z = 0.098;
        const end = new T.Vector3(),
          world = new T.Vector3();
        scene.add(actor);
        let stamp = 0;
        for (const high of [false, true])
          for (const distance of [0.91, 1.341, 4.66, 7.18]) {
            e.angle = distance * 0.62 - 1.775;
            Object.assign(g.h, {
              x: e.x + distance * Math.sin(e.angle),
              z: e.z + distance * Math.cos(e.angle),
            });
            e.squad = FrostFormation.create(0);
            e.squad.loft = high;
            e.wind = A.channel(g, e);
            e.swing = 0;
            e.arcCast = null;
            const { orb } = e.wind,
              start = A.socket(e, orb);
            world.set(start.x, start.y, start.z);
            for (let i = 0; i <= 36; i++) {
              if (i <= 24) e.wind.t = e.wind.max * (1 - i / 24);
              else {
                e.swing = 0.32 * (1 - (i - 24) / 12);
                e.wind = null;
                e.arcCast = orb;
              }
              pose(e, (stamp += 0.02));
              actor.updateMatrixWorld(true);
              const low = Art.motion.support(parts);
              floor = Math.min(floor, low);
              end.set(0, A.gem, 0);
              hilt.localToWorld(end);
              if (i === 24) {
                const err = end.distanceTo(world);
                if (err > release) {
                  release = err;
                  which = [zone, elite, high, distance, end.toArray(), world.toArray()];
                }
              }
              if (i === 25) drift = Math.max(drift, end.distanceTo(world));
              if (i <= 24) moving = Math.max(moving, end.distanceTo(world));
              steps++;
            }
          }
        Art.release(actor);
      }
    ensure(
      steps === 1776 && release < 0.002 && floor >= 0.02 && drift < 0.111,
      "casting socket or floor drifted " + [steps, release, floor, drift],
    );
    totals.focus = { release, floor, steps, moving, drift, which };
  }
  channelStaff();
  function testCarriage() {
    const held = new T.Vector3();
    function surface(actor, joint) {
      const parts = actor.userData.hitSurface.parts.filter((part) => {
        for (let node = part.joint; node; node = node.parent) if (node === joint) return true;
        return false;
      });
      ensure(parts.length, "missing grip");
      return parts;
    }
    function plane(parts) {
      let zmin = Infinity,
        zmax = -Infinity,
        ymin = Infinity;
      for (const part of parts) {
        for (let i = 0; i < part.p.length; i += 3) {
          held.fromArray(part.p, i).applyMatrix4(part.joint.matrixWorld);
          if (held.y > 0.733 && held.y < 1.867) {
            zmin = Math.min(zmin, held.z);
            zmax = Math.max(zmax, held.z);
          }
          ymin = Math.min(ymin, held.y);
        }
      }
      return { zmax, zmin, ymin };
    }
    let slip = 0;
    let poses = 0,
      blade = 10,
      offhand = 10,
      sole = 10;
    const knights = [];
    for (let skin = 0; skin < 7; skin++) {
      const s = Frost.initial(1);
      s.equip = s.equip.map((q, i) => FrostArsenal.styled(q, i === 0 ? skin : i === 9 ? skin % 3 : 0, 2));
      const actor = Art.contours.actor(() =>
        Art.warrior(-1, -1, s.equip, false, s.tide, { regalia: s.bastion }),
      );
      const { hilt, buckler } = actor.userData;
      knights.push({
        actor,
        main: surface(actor, hilt),
        off: skin < 3 || skin === 4 ? surface(actor, buckler) : null,
      });
    }
    for (let zone = 0; zone < 3; zone++)
      for (const elite of [0, 1]) {
        const s = Frost.initial(1);
        s.wins = [3, 3, 3];
        const g = new Frost.World(
          s,
          () => {},
          () => 0.53,
        );
        FrostFencing.practice(g, zone, 7);
        const e = g.enemies[0],
          h = g.h;
        h.x = h.z = h.angle = 0;
        e.angle = Math.PI;
        e.elite = elite;
        const foe = Art.contours.actor(() => Art.warrior(0, zone, [], false, null, { elite }));
        const plate = surface(foe, foe.userData.guardPlate),
          axe = surface(foe, foe.userData.hilt);
        for (const lifted of [0, 1]) {
          e.buckler.lift = lifted;
          e.z = 0.424 + (lifted ? FrostBulwark.centre(e).z : FrostPhysics.profile(g, e)[0]);
          for (const x of [0, 0.131, -0.131]) {
            e.x = x;
            foe.userData.pose(e, 0.613, g);
            foe.updateMatrixWorld(true);
            const shield = plane(plate),
              edge = plane(axe);
            for (let skin = 0; skin < 7; skin++) {
              const { actor, main, off } = knights[skin];
              actor.userData.pose(h, 0.613, g);
              actor.updateMatrixWorld(true);
              if (skin === 5) {
                for (const shoe of actor.userData.footsteps.soles) {
                  shoe.leg.ankle.getWorldPosition(held);
                  actor.worldToLocal(held);
                  slip = Math.max(slip, Math.hypot(held.x - shoe.target.x, held.z - shoe.target.z));
                }
              }
              const tool = plane(main),
                guard = off ? plane(off) : null;
              blade = Math.min(blade, shield.zmin - tool.zmax);
              if (guard) offhand = Math.min(offhand, edge.zmin - guard.zmax);
              sole = Math.min(sole, tool.ymin);
              ensure(
                blade > 0.028 && offhand > 0.175 && sole > 0.19,
                "tangled grips " + [zone, elite, skin, x, lifted, blade, offhand, sole],
              );
              poses++;
            }
          }
        }
        Art.release(foe);
      }
    for (const { actor } of knights) Art.release(actor);
    ensure(poses === 252, "missing paired formations");
    ensure(slip < 0.001, "sliding ankle in a compressed pole stance " + slip);
    totals.carriage = { poses, blade, offhand, sole, slip };
  }
  testCarriage();
  function testShieldRush() {
    const held = new T.Vector3();
    const pieces = (actor, joint) =>
      actor.userData.hitSurface.parts.filter((part) => {
        for (let node = part.joint; node; node = node.parent) if (node === joint) return true;
        return false;
      });
    function scan(parts, sign, point) {
      let far = -Infinity,
        dist = Infinity;
      for (const part of parts) {
        for (let i = 0; i < part.p.length; i += 3) {
          held.fromArray(part.p, i).applyMatrix4(part.joint.matrixWorld);
          const { x, y, z } = held;
          if (y < 0.7 || y > 1.85 || Math.abs(x) > 0.322) continue;
          far = Math.max(far, sign * z);
          if (point) dist = Math.min(dist, (x - point.x) ** 2 + (y - point.y) ** 2 + (z - point.z) ** 2);
        }
      }
      return [far, Math.sqrt(dist)];
    }
    let poses = 0,
      blows = 0,
      overlap = 0,
      rest = 0,
      impact = 0,
      release = 0,
      boss = 0,
      rim = 0,
      weak = "",
      glitch = "";
    let free = 5,
      where = "",
      minY = 10;
    for (const id of [0, 1, 2, 4])
      for (const skin of [0, 1, 2]) {
        const s = Frost.initial(1);
        s.equip = s.equip.map((q, i) => FrostArsenal.styled(q, i === 0 ? id : i === 9 ? skin : 0, 2));
        s.wins = [1, 1, 1];
        const actor = Art.contours.actor(() =>
          Art.warrior(-1, -1, s.equip, false, s.tide, { regalia: s.bastion }),
        );
        const parts = pieces(actor, actor.userData.buckler),
          weapon = pieces(actor, actor.userData.hilt);
        for (const zone of [0, 1, 2]) {
          const foe = Art.contours.actor(() => Art.warrior(0, zone, [], false, null, { elite: 0 }));
          const plate = pieces(foe, foe.userData.guardPlate);
          for (const d of [0.424, 0.83, 1.088]) {
            let mark = null;
            const g = new Frost.World(
              s,
              (k, p) => {
                if (k === "shieldHit") mark = p.point;
              },
              () => 0.53,
            );
            FrostFencing.practice(g, zone, 7);
            g.intro = 0;
            Object.assign(g.h, { x: 0, z: 0, angle: 0 });
            const e = g.enemies[0];
            Object.assign(e, { x: 0, z: d + FrostBulwark.centre(e).z, angle: Math.PI });
            FrostFencing.guard(g, e);

            for (let j = 0; j <= 27; j++) {
              if (j === 10) ensure(FrostFencing.drive(g), "missing drive");
              g.step(1 / 72);
              actor.userData.pose(FrostFencing.pose(g), g.time, g);
              actor.updateMatrixWorld(true);
              foe.userData.pose(e, g.time, g);
              foe.updateMatrixWorld(true);
              const [f, here] = scan(parts, 1, mark),
                [t, there] = scan(plate, -1, mark);
              const depth = f + t;
              if (g.art.press || g.art.block?.press) {
                let front = -99;
                for (const part of weapon)
                  for (let i = 0; i < part.p.length; i += 3) {
                    held.fromArray(part.p, i).applyMatrix4(part.joint.matrixWorld);
                    if (held.y > 0.88 && held.y < 2.11) front = Math.max(front, held.z);
                    minY = Math.min(minY, held.y);
                  }
                if (-t - front < free) {
                  free = -t - front;
                  where = [id, skin, zone, d, j].join("/");
                }
              }
              poses++;
              if (depth > overlap) {
                overlap = depth;
                weak = [id, skin, zone, d, j].join("/");
              }
              if (j >= 7 && j < 10) rest = Math.max(rest, depth);
              if (g.tally.bashes && g.art.recoil > 0.237) {
                blows++;
                if (Math.abs(depth) > impact) {
                  impact = Math.abs(depth);
                  glitch = [id, skin, zone, d, j, depth].join("/");
                }
                boss = Math.max(boss, here);
                rim = Math.max(rim, there);
              }
              if (g.tally.bashes && g.art.recoil <= 0.237) release = Math.max(release, depth);
            }
          }
          Art.release(foe);
        }
        Art.release(actor);
      }
    ensure(poses === 3024 && blows === 108, "missing shield drives");
    ensure(free > 0.062 && minY > 0.157, "crowded main hand " + [free, where, minY]);
    ensure(
      overlap < 0.018 && rest < 0.017 && impact < 0.021 && release === 0,
      "shield overlap " + [overlap, rest, impact, release, weak, glitch],
    );
    ensure(boss < 0.057 && rim < 0.148, "boss outside the contact area " + [boss, rim]);
    totals.rush = { poses, blows, free, minY, overlap, impact, boss, rim };
  }
  testShieldRush();
  function testDraw() {
    const point = new T.Vector3();
    let shots = 0,
      parked = 0,
      minimum = 9,
      max = 0,
      low = "",
      disposed = 0;
    for (const [ids, zone] of [
      [[0, 1, 2], 0],
      [[3, 4, 5], 0],
      [[2, 6, 3], 3],
    ]) {
      const s = Frost.initial(1),
        g = new Frost.World(
          s,
          () => {},
          () => 0.74,
        );
      for (let i = 0; i < 3; i++) {
        const skin = ids[i];
        FrostArsenal.refit(g, 0, skin, i, 2);
        FrostArsenal.refit(g, 9, i, i, 1);
        ensure(FrostKits.save(g, i, "持用" + i), "plan");
      }
      FrostFencing.practice(g, 0, 1);
      g.intro = 0;
      g.zone = zone;
      const stage = Object.create(FrostView.prototype);
      Object.assign(stage, { game: g, t: 0, scene: new T.Scene(), hero: null });
      stage.dress();
      const roster = [...stage.actorsByArms.values()].map((k) => k.actor);
      ensure(roster.length === 3, "missing preload " + roster.length);
      const seen = new Map();
      for (const actor of roster) {
        actor.userData.hitSurface.geom.addEventListener("dispose", () => disposed++);
        seen.set(
          actor,
          actor.userData.hitSurface.parts.filter((p) => {
            for (let group = p.joint; group; group = group.parent)
              if (group === actor.userData.hilt || group === actor.userData.buckler) return true;
            return false;
          }),
        );
      }
      g.emit = (name) => {
        if (name === "drawArms") stage.drawArms();
      };
      for (const i of [0, 1, 2, 0]) {
        ensure(FrostKits.draw(g, i), "missing swap input " + i);
        for (let j = 0; j < 26; j++) {
          const dt = 1 / 60;
          FrostKits.drawStep(g, dt);
          const actor = stage.hero;
          const p = FrostFencing.pose(g);
          stage.t += dt;
          actor.userData.pose(p, stage.t, g);
          actor.updateMatrixWorld(true);
          ensure(
            roster.includes(actor) && roster.filter((o) => o.parent === stage.scene).length === 1,
            "duplicate actor",
          );
          ensure(
            !!stage.silhouette === (zone === 3) &&
              (!stage.silhouette ||
                (stage.silhouette.parent === actor &&
                  stage.silhouette.userData.surfaceCopy === actor.userData.hitSurface.draw)),
            "occlusion stayed with old actor",
          );
          const parts = seen.get(actor);
          ensure(parts.length > 0, "no equipped weapon");
          for (const part of parts) {
            for (let n = 0; n < part.p.length; n += 3) {
              point.fromArray(part.p, n).applyMatrix4(part.joint.matrixWorld);
              if (point.y < minimum) {
                minimum = point.y;
                low = [ids, i, j, FrostFencing.weapon(g.s)].join("/");
              }
              max = Math.max(max, point.y);
            }
          }
          shots++;
        }
        ensure(FrostFencing.weapon(g.s) === ids[i], "wrong grip");
        FrostKits.drawStep(g, 1.28);
      }
      ensure(disposed === parked, "cached surface destroyed");
      stage.clearRacks();
      Art.release(stage.hero);
      parked += roster.length;
    }
    ensure(
      shots === 312 && minimum > 0.084 && max < 5.12,
      "bad clearance in handover " + [shots, minimum, low, max],
    );
    ensure(disposed === 9, "staged rigs were disposed more than once " + disposed);
    totals.draw = { shots, minimum, max, disposed };
  }
  testDraw();
  // Sample the real surface callback on every pose from the planted
  // shoulder to the guard, including an empty swing and the return.
  function testLords() {
    const at = new T.Vector3(),
      last = at.clone(),
      centre = at.clone(),
      local = new T.Matrix4();
    const qa = new T.Quaternion(),
      qb = qa.clone();
    let contact = 0,
      travel = 0,
      angle = 0,
      clearance = Infinity,
      ground = Infinity,
      stops = 0,
      poses = 0,
      series = 0;
    for (const vault of [false, true])
      for (let zone = 0; zone < 3; zone++) {
        const s = Frost.initial(11);
        s.wins = [1, 1, 1];
        s.sigil = -1;
        const actor = Art.warrior(2, zone, [], false, null, { vault });
        const data = actor.userData;
        const hero = Art.warrior(-1, -1, s.equip);
        const parts = data.hitSurface.parts.filter((p) => p.joint === data.hilt);
        const chest = data.hilt.parent.parent.parent;
        let t = 1;
        scene.add(actor, hero);
        ensure(data.canBind, "giant cannot make physical contact");
        for (const [d, mode] of [
          [1.343, 0],
          [2.28, 0],
          [3.201, 0],
          [1.394, 1],
          [2.53, 1],
          [2.217, 2],
        ]) {
          const note = [vault, zone, d, mode].join("/");
          let done = false,
            blocked = 0,
            cycle = 0;
          const g = new Frost.World(
            s,
            (evt, p) => {
              if (evt === "counter") {
                done = true;
                Art.bindSteel.finish(view, p);
              }
              if (evt === "contact" && p.defender) FrostFX.surface.resolve(view, p);
              if (evt === "deflect") {
                blocked++;
                FrostFX.surface.parry(view, p);
              }
            },
            () => 0.5,
          );
          FrostFencing.practice(g, zone, 3);
          g.intro = 0;
          const e = g.enemies[0],
            h = g.h;
          const view = { game: g, units: new Map([[e, actor]]), t, hero };
          Object.assign(e, { x: 0, z: 0, hp: e.max, angle: 0, cool: 0 });
          Object.assign(h, { x: 0, z: d, angle: Math.PI });
          g.ai(e, 0.001);
          const w = e.wind;
          ensure(w?.lord, "giant did not set the weapon " + note);
          if (mode === 2) {
            h.z = -d;
            h.angle = 0;
          }
          const hit = FrostThreat.forecast(g, e, w);
          const hz = 90;
          for (let i = 0; i < (w.max + 0.384) * hz; i++) {
            if (mode === 1 && hit && !blocked && i / hz >= hit.eta - 0.117 && !g.art.guard)
              FrostFencing.guard(g, e);
            t += 1 / hz;
            view.t = t;
            if (i) g.step(1 / hz);
            hero.userData.pose(FrostFencing.pose(g), t, g);
            if (e.wind) Art.bindSteel.approach(view, e, actor);
            data.pose(e, t, g);
            const lock = data.bind;
            if (done && cycle++ === 0) {
              ensure(lock?.solution, "missing contact " + note);
              const gap = data.hilt.localToWorld(at.copy(lock.solution.edge)).distanceTo(lock.hit);
              ensure(gap < 0.001, "edge did not stop at the receiver " + [note, gap]);
              contact = Math.max(contact, gap);
              series++;
            }
            ground = Math.min(ground, Art.motion.support(parts));
            at.set(0, zone === 2 ? 1.901 : 1.21, 0).applyMatrix4(data.hilt.matrixWorld);
            data.hilt.getWorldQuaternion(qb);
            if (i) {
              const ds = last.distanceTo(at),
                da = qa.angleTo(qb);
              ensure(ds < 0.819 && da < 0.51, "discontinuous weapon " + [note, i, ds, da]);
              travel = Math.max(travel, ds);
              angle = Math.max(angle, da);
            }
            qa.copy(qb);
            last.copy(at);
            poses++;
            if (done && cycle > 31) break;
          }
          ensure(done && blocked === Number(mode === 1), "wrong outcome " + note);
          FrostFX.wear.clear(hero);
          data.bind = data.carry = null;
          t += 0.107;
        }

        // Probe a range of stops on either side of the middle line,
        // including positions closer than a standing knight can reach.
        for (const x of [-0.43, 0, 0.34])
          for (const z of [0.364, 0.57, 0.81, 1.08, 1.26, 1.63, 1.96, 2.23, 2.63, 2.86, 3.113, 3.719])
            for (const y of [1.073, 1.348, 1.6, 2.24]) {
              const e = { ...unit, angle: 0.582, kind: 2, stun: 0, x: -0.264, z: 1.37, swing: 0.32 };
              const sn = Math.sin(e.angle),
                cs = Math.cos(e.angle);
              const hit = new T.Vector3(e.x + cs * x + sn * z, y, e.z - sn * x + cs * z);
              const lock = (data.bind = { hit, angle: e.angle, caught: true, crossed: true, style: zone });
              data.carry = null;
              t += 0.12;
              data.pose(e, t);
              ensure(lock.solution, "unfitted lord");
              const gap = data.hilt.localToWorld(at.copy(lock.solution.edge)).distanceTo(hit);
              ensure(gap < 0.001, "unreachable stop " + [zone, vault, x, y, z, gap]);
              contact = Math.max(contact, gap);
              ground = Math.min(ground, Art.motion.support(parts));
              local.copy(chest.matrixWorld).invert().multiply(data.hilt.matrixWorld);
              for (const p of parts)
                for (let k = 0; k < p.p.length; k += 15) {
                  centre.fromArray(p.p, k).applyMatrix4(local);
                  if (centre.y > 0.825 && centre.y <= 1.781)
                    clearance = Math.min(clearance, Math.hypot(centre.x, centre.z));
                  if (centre.y > 1.781)
                    clearance = Math.min(clearance, Math.hypot(centre.x, centre.z, centre.y - 2.031));
                }
              stops++;
            }
        Art.release(hero);
        Art.release(actor);
      }
    ensure(ground > 0.016 && clearance > 0.319, "giant chafing " + [ground, clearance]);
    ensure(series === 36 && stops === 864, "missing poses");
    totals.lords = { series, poses, stops, travel, angle, clearance, ground, contact };
  }
  testLords();

  function testFangs() {
    const D = FrostFencing,
      W = FrostWild,
      P = FrostPounce;
    const actor = Art.creature(1);
    scene.add(actor);
    const data = actor.userData;
    let maxError = 0,
      checked = 0;
    const parts = new Set();
    let block = 0,
      body = 0,
      rims = 0,
      compression = 0,
      release = Infinity,
      maxGap = 0,
      largest = 0;
    const cases = [
      [0, 0, 1, 4],
      [1, 0, 2, 4],
      [0, 0.55, 1, 4],
      [0, 0, 2, 1.9],
      [0, 0, 0, 3.55],
      [2, -0.45, 0, 4.1],
      [2, 0.2, 1, 2.4],
      [0, -0.44, 1, 4],
      [0, -0.55, 1, 4],
      [1, 0.68, 1, 4],
      [2, 0, 2, 1.47],
      [2, -0.3, 2, 2.9],
      [2, 0.57, 1, 3.29],
      [2, 0, 0, 2.77],
      [2, 0.41, 2, 4.87],
      [1, -0.36, 1, 5.22],
      [0, 0.31, 1, 3.8],
      [2, 0, 2, 3.9],
      [1, 0.5, 1, 3.01],
      [0, 0.31, 0, 1.52],
      [2, 0, 0, 4.4],
      [2, 0, 1, 2.1],
      [0, 0.19, 0, 4, 2.22],
      [0, -0.18, 0, 4, 2.26],
      [0, 0, 0, 4, 2.275],
    ];
    for (const [skin, side, level, dist, retreat = 0] of cases) {
      const s = Frost.initial(4);
      s.wins = [1, 1, 1];
      s.sigil = -1;
      s.equip[9] = FrostArsenal.styled(s.equip[9], skin, 1);
      const hero = Art.warrior(-1, -1, s.equip, false);
      scene.add(hero);
      let point = null;
      const g = new Frost.World(
        s,
        (event, p) => {
          if (event === "deflect") point = FrostFX.surface.parry(view, p);
          if (event === "contact" && p.defender) point = FrostFX.surface.resolve(view, p);
        },
        () => 0.81,
      );
      D.practice(g, 0, 4);
      const e = g.enemies[0],
        h = g.h;
      g.enemies = [e];
      g.intro = 0;
      const view = { game: g, units: new Map([[e, actor]]), hero, t: 1, fx: [], quality: "fast" };
      Object.assign(e, { x: 0, z: dist, angle: Math.PI, cool: 9, stun: 0 });
      Object.assign(h, { x: 0, z: 0, angle: 0 });
      W.begin(g, e);
      h.x = -side;
      h.z = -retreat;
      if (level) {
        D.guard(g, { x: h.x, z: 3 }, "key");
        if (level === 2) FrostBrace.adjust(g, true);
      }
      const hp = h.hp;
      for (let i = 0; i < 140 && e.hunt; i++) {
        view.t = 1 + i / 120;
        if (i >= 74) {
          data.pose(e, view.t, g);
          hero.userData.pose(D.pose(g), view.t, g);
          if (e.hunt.fired) {
            const q = P.jaw(W.progress(e.hunt), e.hunt.low);
            q.forEach((v, j) => {
              const joint = j < 2 ? data.fangs.head : data.fangs.mouth;
              const actual = joint.localToWorld(new T.Vector3(...P.teeth[j]));
              const ideal = actor.localToWorld(new T.Vector3(v.x, v.y, v.z));
              maxError = Math.max(maxError, actual.distanceTo(ideal));
              checked++;
            });
          }
        }
        g.step(1 / 120);
      }
      const bite = e.landingBite;
      if (bite) {
        data.pose(e, view.t, g);
        hero.userData.pose(D.pose(g), view.t, g);
        const tip = data.fangs.tip(bite.part);
        const pin = Art.creature.pin(bite);
        const pos = point ? new T.Vector3(point.x, point.y, point.z) : null;
        const gap = pos ? pos.distanceTo(tip) : 99;
        parts.add(bite.part);
        maxGap = Math.max(maxGap, gap);
        largest = Math.max(largest, pin?.local?.length() ?? Infinity);
        if (bite.held) {
          block++;
          if (g.art.block.stop?.rim) rims++;
          ensure(hp - h.hp === 4 && g.art.block.bite === bite, "guard lost tooth");
        } else {
          body++;
          ensure(
            hp - h.hp === 14 && point.garment && FrostFX.surface.fangMarks.get(bite) === point.garment,
            "wrong garment " + [skin, side, level, dist],
          );
        }
        if (bite.held) {
          // Follow the same moving facet during compression. Check a
          // duplicate pose too, as rewind takes several reads per tick.
          const at = () => pin.joint.localToWorld(pin.at.clone());
          const pose = (dt) => {
            g.step(dt);
            view.t += dt;
            hero.userData.pose(D.pose(g), view.t, g);
            data.pose(e, view.t, g);
            const first = data.fangs.tip(bite.part);
            data.pose(e, view.t, g);
            ensure(first.distanceTo(data.fangs.tip(bite.part)) < 1e-6, "double neck correction");
            return first.distanceTo(at());
          };
          compression = Math.max(compression, pose(0.009));
          for (let i = 0; i < 5; i++) pose(0.015);
          release = Math.min(release, pose(0.013));
        }
      } else throw Error("no pounce " + [skin, side, level, dist]);
      scene.remove(hero);
      Art.release(hero);
    }
    ensure(
      parts.size === 4 && block >= 13 && body >= 6 && rims >= 3,
      "pounce coverage " + [block, body, rims],
    );
    ensure(checked > 1200 && maxError < 1e-6, "tooth path disagrees with pose " + [checked, maxError]);
    ensure(maxGap < 0.001 && largest < 0.21, "pin separated from surface " + [maxGap, largest]);
    ensure(
      compression < 0.003 && release > 0.25,
      "guard should take the load before releasing the jaw " + [compression, release],
    );
    totals.fangs = { checked, maxError, maxGap, largest, block, body, rims, compression, release };
  }
  testFangs();

  function testPawPlants() {
    let plants = 0,
      lowest = Infinity,
      peak = 0,
      drift = 0,
      checks = 0,
      prints = 0;
    const timing = [];
    for (const [hz, guard, dist, side] of [
      [120, 1, 4, 0],
      [60, 1, 2.45, 0.41],
      [40, 1, 4.86, -0.31],
      [30, 0, 4, 0],
      [24, 0, 5.1, 0.86],
      [20, 0, 3.97, 0.98],
    ]) {
      const s = Frost.initial(9);
      s.wins = [1, 1, 1];
      const g = new Frost.World(
        s,
        () => {},
        () => 0.832,
      );
      FrostFencing.practice(g, 0, 4);
      const e = g.enemies[0],
        h = g.h,
        actor = Art.creature(1);
      scene.add(actor);
      const view = { scene, camera: new T.PerspectiveCamera(51, 1, 0.02, 98), t: 0, game: g, feedback: true };
      const tracks = FrostFX.treads.create(view);
      const geometry = tracks.mesh.geometry;
      g.intro = 0;
      Object.assign(e, { x: 0, z: -dist, angle: 0, cool: 9, stun: 0 });
      Object.assign(h, { x: 0, z: 0, angle: Math.PI });
      FrostWild.begin(g, e);
      h.x = side;
      if (guard) FrostFencing.guard(g, { x: h.x, z: -5 }, "key");
      const data = actor.userData;
      const feet = data.footsteps.state;
      const pads = data.paws.map((l) => data.hitSurface.parts.filter((p) => p.joint === l.foot));
      const stamps = [],
        tracksAt = [];
      let airborne = false,
        onGround = 0,
        tiles = 0;
      for (let i = 0; i < Math.ceil(hz * 1.317); i++) {
        view.t = 1 + i / hz;
        data.pose(e, view.t, g);
        actor.updateMatrixWorld(true);
        if (e.hunt?.fired) airborne = true;
        for (const [j, l] of data.paws.entries()) {
          const f = feet.feet[j],
            p = l.foot.getWorldPosition(new T.Vector3());
          const gap = Art.motion.support(pads[j]);
          lowest = Math.min(lowest, gap);
          peak = Math.max(peak, gap);
          checks++;
          if (airborne && f.strike && f.kind === "land") {
            plants++;
            stamps.push([j, i]);
            tracksAt[j] = p;
          }
          if (!tracksAt[j]) continue;
          if (gap > 0.013 || f.swing || !f.locked) {
            tracksAt[j] = null;
            continue;
          }
          onGround++;
          drift = Math.max(drift, p.distanceTo(tracksAt[j]));
        }
        tracks.contact(actor);
        tracks.update();
        if (airborne && tracks.mesh.visible) {
          const q = geometry.attributes.uv;
          let count = 0;
          for (let j = 0; j < (geometry.drawRange.count / 6) * 4; j += 4) {
            if (Math.abs(q.getX(j) - 1 / 3 - 0.002) < 0.0001 && Math.abs(q.getY(j) - 0.502) < 0.0001) count++;
          }
          tiles = Math.max(tiles, count);
        }
        const populated = tracks.mesh.visible ? geometry.drawRange.count : 0;
        const steps = feet.steps;
        data.pose(e, view.t, g);
        tracks.contact(actor);
        tracks.update();
        ensure(
          populated === (tracks.mesh.visible ? geometry.drawRange.count : 0) && steps === feet.steps,
          "paw double stamped " + [hz, i],
        );
        g.step(1 / hz);
      }
      prints += tiles;
      ensure(
        tiles >= 4 && new Set(stamps.map(([j]) => j)).size === 4,
        "missing paw stamp " + [hz, tiles, stamps],
      );
      if (guard)
        ensure(stamps[1][1] < stamps[2][1] && onGround > 9, "forepaws must land first " + [hz, onGround]);
      timing.push(stamps.map(([, tick]) => tick));
      scene.remove(actor, tracks.mesh);
      Art.release(actor);
      Art.release(tracks.mesh);
    }
    ensure(
      plants === 24 && lowest >= 0.0039 && peak > 0.47 && drift < 0.007,
      "pad crossed floor or slid " + [plants, lowest, peak, drift],
    );
    totals.paws = { plants, lowest, peak, drift, checks, prints, timing };
  }
  testPawPlants();

  function testWing(level) {
    const s = Frost.initial(41);
    s.wins = [1, 1, 1];
    const actor = Art.creature(3);
    const hero = Art.warrior(-1, -1, s.equip, false);
    scene.add(actor, hero);
    const v = {
      scene,
      game: null,
      hero,
      camera: new T.PerspectiveCamera(41, 1.74, 0.05, 99),
      units: new Map(),
      fx: [],
      t: 1,
      quality: "fine",
      feedback: 1,
      sparks: () => {},
    };
    v.timed = (o, life, tick) => {
      v.fx.push({ o, tick, start: v.t, life });
      scene.add(o);
    };
    const contacts = [],
      projectiles = new Map();
    const g = new Frost.World(
      s,
      (key, o) => {
        if (key === "contact" || key === "deflect") {
          const point = key === "deflect" ? FrostFX.surface.parry(v, o) : FrostFX.surface.resolve(v, o);
          contacts.push({ key, point, t: v.t, k: o.plume || o.block?.plume });
        }
        if (key === "prowl" || key === "pounce" || key === "iceBreak") FrostFX.hunt.event(v, key, o);
      },
      () => 0.831,
    );
    FrostFencing.practice(g, 2, 4);
    v.game = g;
    const e = g.enemies[0],
      h = g.h;
    v.units.set(e, actor);
    Object.assign(h, { x: 0, z: 0, angle: Math.PI });
    Object.assign(e, { x: 0, z: -5, cool: 9, stun: 0, angle: 0 });
    g.intro = 0;
    const guard = () => FrostFencing.guard(g, { x: 0, z: -5 }, "Shift");
    if (level === 1 || level === 2) guard();
    if (level === 2) FrostBrace.adjust(g, true);
    hero.userData.pose(FrostFencing.pose(g), 1, g);
    actor.userData.pose(e, 1, g);
    FrostWild.begin(g, e);
    const p = e.hunt;
    let pins = 0,
      flights = 0,
      last,
      spawn = 0,
      traces = 0,
      lowest = Infinity,
      peak = 0,
      anchored = 0,
      out = 0,
      turn = 0;
    let edgeDiff = 0,
      gap = 0;
    const tip = new T.Vector3(),
      debris = new T.Matrix4();
    for (let i = 0; i <= 326; i++) {
      v.t = 1 + i / 120;
      if (i === 152 && level === 3) guard();
      if (i) g.step(1 / 120);
      hero.userData.pose(FrostFencing.pose(g), v.t, g);
      actor.userData.pose(e, v.t, g);
      scene.updateMatrixWorld(true);
      for (const [shot, m] of projectiles) {
        if (!g.shots.includes(shot)) {
          scene.remove(m);
          Art.release(m);
          projectiles.delete(shot);
        }
      }
      for (const shot of g.shots) {
        if (!projectiles.has(shot)) {
          const m = FrostFX.hunt.feather(shot);
          scene.add(m);
          projectiles.set(shot, m);
          const q = shot.plume;
          const x = shot.x - shot.vx * q.age,
            z = shot.z - shot.vz * q.age;
          gap = Math.max(gap, last?.[q.i]?.distanceTo(new T.Vector3(x, q.launch, z)) ?? Infinity);
          spawn++;
        }
        const m = projectiles.get(shot);
        m.position.set(shot.x, shot.y, shot.z);
        m.userData.animate(v.t);
        if (shot.plume.outbound) out++;
        const k = shot.plume;
        tip.set(0, 0, 1).applyQuaternion(m.userData.pin.quaternion);
        if (k.outbound && k.age < 0.221) {
          const pin = m.userData.pin;
          const depth = pin
            .localToWorld(new T.Vector3(0, 0, -0.928))
            .sub(contacts[0].point)
            .dot(tip);
          ensure(depth >= -0.0001, "return quill passed through the shield");
        }
        edgeDiff = Math.max(
          edgeDiff,
          tip.distanceTo(new T.Vector3(shot.vx, FrostPlume.slope(k), shot.vz).normalize()),
        );
        flights++;
      }
      for (const piece of v.fx) {
        const { o, life, start } = piece;
        if (v.t - start >= life) {
          o.visible = false;
          continue;
        }
        piece.tick(Math.min(1, (v.t - start) / life));
        if (!o.visible) continue;
        if (o.userData.drawFeathers === p) {
          last = o.children.map((m) => m.position.clone());
          pins++;
        }
        if (o.userData.iceShards) {
          for (let j = 0; j < o.count; j++) {
            o.getMatrixAt(j, debris);
            const y = debris.elements[13];
            lowest = Math.min(lowest, y);
            peak = Math.max(peak, y);
            traces++;
          }
        }
        if (o.userData.plumeMark) {
          const k = o.userData.plumeMark;
          const blade = o.children[0];
          tip.set(0, 0, FrostPlume.radius);
          blade.localToWorld(tip);
          const point = contacts.find((c) => c.k === k)?.point;
          if (point && v.t === contacts.at(-1).t)
            anchored = Math.max(anchored, Math.hypot(tip.x - point.x, tip.y - point.y, tip.z - point.z));
          turn++;
        }
      }
    }
    const samples = contacts.map((c) => [
      c.key,
      c.point?.material,
      c.point?.garment,
      c.point?.y,
      c.k?.y,
      c.point?.facet,
    ]);
    ensure(spawn === 3 && gap < 0.000025 && pins === 92, "quill did not leave its launch socket");
    ensure(flights > 460 && edgeDiff < 1e-5, "feather axis diverged from the 3D flight");
    ensure(
      contacts.length === (level === 3 ? 2 : 1) && contacts.every((s) => s.point?.facet),
      "quill did not hit a facet",
    );
    ensure(
      (level === 3 ? out > 34 : !out) && turn >= 15 && anchored < 0.0001,
      "feather slipped off the moving joint",
    );
    ensure(traces >= 1000 && lowest >= 0.021 && peak < 2, "ice fragment lost its footing");
    ensure(
      level !== 2 || contacts[0].point?.garment === "骑士胸甲",
      "expected a strike below the lifted shield",
    );
    (totals.plume ??= []).push({
      level,
      samples: JSON.stringify(samples),
      pins,
      flights,
      gap,
      spawn,
      out,
      traces,
      lowest,
      peak,
      turn,
      anchored,
      edgeDiff,
    });
    for (const f of v.fx) {
      scene.remove(f.o);
      Art.release(f.o);
    }
    for (const m of projectiles.values()) Art.release(m);
    scene.remove(actor, hero);
    Art.release(actor);
    Art.release(hero);
  }
  for (const l of [1, 2, 3]) testWing(l);

  function gateDuel({
    boss = false,
    d = boss ? 3.58 : 1.78,
    x = 0,
    dist = 1.36,
    level = 0,
    turn = 0,
    hold = boss ? 0.598 : 0.414,
    player = true,
    detail = false,
  } = {}) {
    const s = Frost.initial(30);
    s.wins[0] = 1;
    s.buildings[0].level = 2;
    const events = [];
    const W = FrostBastion,
      D = FrostFencing;
    const v = {
      scene,
      units: new Map(),
      fx: [],
      barrage: new Map(),
      camera: new T.PerspectiveCamera(39, 16 / 9, 0.041, 50),
      quality: "fine",
      impactId: 0,
      text: [],
      feedback: 1,
      t: 0,
      freeAt: 0,
      hold: 0,
      timed(o, life, tick) {
        this.fx.push({ o, start: this.t, life, tick });
        scene.add(o);
      },
      sparks() {},
      pulse() {},
    };
    const g = (v.game = new Frost.World(
      s,
      (k, p) => {
        if (!v.hero) return;
        if (["clawGate", "deflect", "hitGate", "checkGate", "contact"].includes(k))
          events.push({ k, p, t: g.time });
        FrostFX.barrage.event(v, k, p);
        FrostFX.contact.event(v, k, p);
      },
      () => 0.887,
    ));
    ensure(g.enter(5), "gate entry");
    g.intro = 0;
    const e = g.enemies[0],
      gate = g.siege.gates[1],
      h = g.h;
    g.enemies = [e];
    g.siege.gates.forEach((t) => (t.clock = 300));
    Object.assign(e, {
      kind: boss ? 2 : 0,
      turn,
      angle: 0,
      x: 0,
      z: gate.z - d,
      lane: 1,
      hp: 5000,
      max: 5000,
    });
    Object.assign(h, { x: player ? x : 5, z: e.z + dist, angle: Math.PI });
    const rig = Art.carapace(e.kind, detail);
    v.units.set(e, rig);
    const hero = (v.hero = Art.warrior(-1, -1, s.equip, false));
    hero.visible = player;
    const wall = (v.monuments = Art.defenses(g));
    scene.add(hero, rig, wall);
    W.wind(g, e, 0, gate);
    const q = e.aim.clutch;
    const guard = () => {
      D.guard(g, { x: h.x, z: -5 }, "Shift");
      if (level === 2) FrostBrace.adjust(g, true);
      h.angle = Math.PI;
    };
    if (level === 1 || level === 2) guard();
    let used = false;
    function pose(dt) {
      v.t += dt;
      if (level === 3 && !used && g.time >= hold) {
        guard();
        used = true;
      }
      if (dt > 0) g.step(dt);
      hero.userData.pose(D.pose(g), v.t, g);
      wall.userData.advance(v.t, h, v.camera.position);
      rig.userData.pose(e, v.t, g);
      FrostFX.barrage.step(v);
      scene.updateMatrixWorld(true);
      for (const { start, o, life, tick } of v.fx) {
        o.visible = v.t - start < life;
        if (o.visible) tick((v.t - start) / life);
      }
    }
    function close() {
      for (const m of [hero, rig, wall, ...v.fx.map((f) => f.o), ...v.barrage.values()]) {
        scene.remove(m);
        Art.release(m);
      }
    }
    pose(0);
    return { v, g, q, h, e, gate, rig, wall, events, pose, close };
  }
  function salvoDuel({
    boss = false,
    d = 9,
    x = 0,
    dist = 0.6,
    level = 0,
    turn = 0,
    hold = 0.09,
    player = true,
    detail = false,
  } = {}) {
    const s = Frost.initial(30);
    s.wins[0] = 1;
    s.buildings[0].level = 2;
    const events = [];
    const W = FrostBastion,
      D = FrostFencing;
    const v = {
      scene,
      units: new Map(),
      fx: [],
      barrage: new Map(),
      camera: new T.PerspectiveCamera(39, 16 / 9, 0.041, 50),
      quality: "fine",
      impactId: 0,
      text: [],
      feedback: 1,
      t: 0,
      freeAt: 0,
      hold: 0,
      timed(o, life, tick) {
        this.fx.push({ o, start: this.t, life, tick });
        scene.add(o);
      },
      sparks() {},
      pulse() {},
    };
    const g = (v.game = new Frost.World(
      s,
      (k, p) => {
        if (!v.hero) return;
        if (
          [
            "roundGate",
            "deflect",
            "hitGate",
            "checkGate",
            "contact",
            "launchGate",
            "landGate",
            "roundReturned",
          ].includes(k)
        )
          events.push({ k, p, t: g.time });
        FrostFX.barrage.event(v, k, p);
        FrostFX.contact.event(v, k, p);
      },
      () => 0.887,
    ));
    ensure(g.enter(5), "gate entry");
    g.intro = 0;
    const e = g.enemies[0],
      gate = g.siege.gates[1],
      h = g.h;
    g.enemies = [e];
    g.siege.gates.forEach((t) => (t.clock = 300));
    Object.assign(e, {
      kind: boss ? 2 : 1,
      turn,
      angle: 0,
      x: 0,
      z: gate.z - d,
      lane: 1,
      hp: 5000,
      max: 5000,
    });
    Object.assign(h, { x: player ? x : 5, z: gate.z - dist, angle: Math.PI });
    const rig = Art.carapace(e.kind, detail);
    v.units.set(e, rig);
    const hero = (v.hero = Art.warrior(-1, -1, s.equip, false));
    hero.visible = player;
    const wall = (v.monuments = Art.defenses(g));
    scene.add(hero, rig, wall);
    W.wind(g, e, boss ? 3 : 1, gate);
    const q = e.aim.guns;
    const guard = () => {
      D.guard(g, { x: h.x, z: -5 }, level === 3 ? null : "Shift");
      if (level === 2) FrostBrace.adjust(g, true);
      h.angle = Math.PI;
    };

    let used = false;
    function pose(dt) {
      v.t += dt;
      if (level && !used && g.siege.flights.some((p) => p.left <= hold)) {
        guard();
        used = true;
      }
      if (dt > 0) g.step(dt);
      hero.userData.pose(D.pose(g), v.t, g);
      wall.userData.advance(v.t, h, v.camera.position);
      rig.userData.pose(e, v.t, g);
      FrostFX.barrage.step(v);
      scene.updateMatrixWorld(true);
      for (const { start, o, life, tick } of v.fx) {
        o.visible = v.t - start < life;
        if (o.visible) tick((v.t - start) / life);
      }
    }
    function close() {
      for (const m of [hero, rig, wall, ...v.fx.map((f) => f.o), ...v.barrage.values()]) {
        scene.remove(m);
        Art.release(m);
      }
    }
    pose(0);
    return { v, g, q, h, e, gate, rig, wall, events, pose, close };
  }

  function mouthClearance(rig, port) {
    const { geom, parts } = rig.userData.hitSurface;
    const shape = new T.Triangle(),
      near = new T.Vector3(),
      axis = new T.Vector3();
    let distance = Infinity;
    for (const { joint, p, offset, indexStart, indexCount } of parts) {
      if (joint !== port.gun) continue;
      for (let i = indexStart; i < indexStart + indexCount; i += 3) {
        shape.a.fromArray(p, geom.index.array[i] * 3 - offset);
        shape.b.fromArray(p, geom.index.array[i + 1] * 3 - offset);
        shape.c.fromArray(p, geom.index.array[i + 2] * 3 - offset);
        if (Math.max(shape.a.z, shape.b.z, shape.c.z) < port.bore - 1.87 * port.r) continue;
        for (let j = -6; j <= 4; j++) {
          axis.z = port.bore + port.r * 0.1 * j;
          shape.closestPointToPoint(axis, near);
          distance = Math.min(distance, near.distanceTo(axis));
        }
      }
    }
    const mm = (distance - port.r) * 1000 * port.gun.getWorldScale(new T.Vector3()).x;
    ensure(mm > 0 && mm < 25, "bore clearance " + mm + " mm");
    return mm;
  }
  function checkOrdnance() {
    const checked = {
      ports: 0,
      frames: 0,
      returns: 0,
      metal: 0,
      wood: 0,
      recoil: 0,
      minBoreMm: 99,
      plumes: 0,
    };
    for (const [boss, level, dist, turn] of [
      [false, 2, 1.84, 0],
      [true, 0, 0.67, 0],
      [false, 3, 0.6, 0],
      [false, 0, 0.6, 1],
      [false, 0, 0.6, 0],
      [true, 2, 0.6, 0],
    ]) {
      const { v, g, e, h, q, wall, gate, events, rig, pose, close } = salvoDuel({
        boss,
        dist,
        turn,
        player: !!level,
        level,
        hold: level === 3 ? 0.11 : 0.818,
        detail: true,
      });
      const c = v.camera;
      c.position.set(3, 2.4, 3);
      c.lookAt(0, 1, 0);
      c.updateMatrixWorld();
      let fired = false,
        ports = [],
        done = 0;
      for (let i = 0; i < 264; i++) {
        pose(1 / 60);
        if (!fired && g.siege.flights.length) {
          fired = true;
          ensure(g.siege.flights.length === (boss ? 4 : 1), "salvo count");
          for (const p of g.siege.flights) {
            const port = rig.userData.ports.find((r) => r.d === p.d && r.j === p.j);
            const spot = port.tip.getWorldPosition(new T.Vector3());
            const dir = port.tip.getWorldDirection(new T.Vector3());
            const air = new T.Vector3(p.vx, p.vy, p.vz).normalize();
            const delta = spot.distanceTo(new T.Vector3(p.sx, p.sy, p.sz));
            ensure(
              delta < 0.00005 && dir.distanceTo(air) < 0.00005,
              "port " + p.j + " misaligned " + delta + " " + dir.distanceTo(air),
            );
            checked.minBoreMm = Math.min(checked.minBoreMm, mouthClearance(rig, port));
            ensure(Math.abs(port.r * port.gun.getWorldScale(new T.Vector3()).x - p.r) < 1e-6, "seat scale");
            checked.ports++;
            ports.push({ port, spot, dir });
          }
        }
        if (!fired) continue;
        done++;
        if (done === 12) {
          const active = v.fx.filter(({ o }) => o.userData.powder && o.visible);
          ensure(
            active.length === ports.length &&
              active.every(({ o }) => o.children.some((c) => c.material.opacity > 0.31)),
            "dry barrels",
          );
          checked.plumes += active.length;
        }
        if (done === 4)
          for (const { port, spot, dir } of ports) {
            const back = spot.clone().sub(port.tip.getWorldPosition(new T.Vector3()));
            ensure(back.dot(dir) > 0.113 && back.cross(dir).length() < 0.0005, "off-axis recoil");
            checked.recoil++;
          }
        for (const p of g.siege.flights) {
          if (p.kind !== 4) continue;
          const orb = v.barrage.get(p.returning ? p.contact : p)?.userData.orb;
          ensure(orb && orb.position.distanceTo(new T.Vector3(p.x, p.y, p.z)) < 0.00001, "detached shell");
          checked.frames++;
          if (p.returning) checked.returns++;
        }
        if (!g.siege.flights.length) break;
      }
      ensure(ports.length && done > 5, "cannon inactive");
      for (const { p, k } of events) {
        if (k === "roundGate") {
          const m = p.mark;
          if (m.gate.material === "wood") checked.wood++;
          else checked.metal++;
          ensure(m.landing.y >= 0.01, "wrong panel height");
        }
      }
      close();
    }
    ensure(
      checked.ports === 12 &&
        checked.recoil === 12 &&
        checked.plumes === 12 &&
        checked.returns &&
        checked.metal &&
        checked.wood,
      "lost shell contact " + JSON.stringify(checked),
    );
    totals.salvo = checked;
  }
  checkOrdnance();
  function ramDuel({
    boss = true,
    d = 8,
    x = 0,
    dist = 2.9,
    level = 0,
    turn = 0,
    hold = 0.84,
    player = true,
    detail = false,
  } = {}) {
    const s = Frost.initial(30);
    s.wins[0] = 1;
    s.buildings[0].level = 2;
    const events = [];
    const W = FrostBastion,
      D = FrostFencing;
    const v = {
      scene,
      units: new Map(),
      fx: [],
      barrage: new Map(),
      camera: new T.PerspectiveCamera(39, 16 / 9, 0.041, 50),
      quality: "fine",
      impactId: 0,
      text: [],
      feedback: 1,
      t: 0,
      freeAt: 0,
      hold: 0,
      timed(o, life, tick) {
        this.fx.push({ o, start: this.t, life, tick });
        scene.add(o);
      },
      sparks() {},
      pulse() {},
    };
    const g = (v.game = new Frost.World(
      s,
      (k, p) => {
        if (!v.hero) return;
        if (
          [
            "ramGate",
            "endRam",
            "deflect",
            "hitGate",
            "checkGate",
            "contact",
            "launchGate",
            "landGate",
            "roundReturned",
          ].includes(k)
        )
          events.push({ k, p, t: g.time });
        FrostFX.barrage.event(v, k, p);
        FrostFX.contact.event(v, k, p);
      },
      () => 0.887,
    ));
    ensure(g.enter(5), "gate entry");
    g.intro = 0;
    const e = g.enemies[0],
      gate = g.siege.gates[1],
      h = g.h;
    g.enemies = [e];
    g.siege.gates.forEach((t) => (t.clock = 300));
    Object.assign(e, {
      kind: boss ? 2 : 1,
      turn,
      angle: 0,
      x: 0,
      z: gate.z - d,
      lane: 1,
      hp: 5000,
      max: 5000,
    });
    Object.assign(h, { x: player ? x : 5, z: gate.z - dist, angle: Math.PI });
    const rig = Art.carapace(e.kind, detail);
    v.units.set(e, rig);
    const hero = (v.hero = Art.warrior(-1, -1, s.equip, false));
    hero.visible = player;
    const wall = (v.monuments = Art.defenses(g));
    scene.add(hero, rig, wall);
    W.wind(g, e, 2, gate);
    const q = e.aim.ram;
    const guard = () => {
      D.guard(g, { x: h.x, z: -5 }, level === 3 ? null : "Shift");
      if (level === 2) FrostBrace.adjust(g, true);
      h.angle = Math.PI;
    };

    let used = false;
    function pose(dt) {
      v.t += dt;
      if (level && !used && g.time + 1e-7 >= hold) {
        guard();
        used = true;
      }
      if (dt > 0) g.step(dt);
      hero.userData.pose(D.pose(g), v.t, g);
      wall.userData.advance(v.t, h, v.camera.position);
      rig.userData.pose(e, v.t, g);
      FrostFX.barrage.step(v);
      scene.updateMatrixWorld(true);
      for (const { start, o, life, tick } of v.fx) {
        o.visible = v.t - start < life;
        if (o.visible) tick((v.t - start) / life);
      }
    }
    function close() {
      for (const m of [hero, rig, wall, ...v.fx.map((f) => f.o), ...v.barrage.values()]) {
        scene.remove(m);
        Art.release(m);
      }
    }
    pose(0);
    return { v, g, q, h, e, gate, rig, wall, events, pose, close };
  }
  function checkRam() {
    const results = {
      heads: 0,
      armed: 0,
      gates: 0,
      saves: 0,
      presses: 0,
      grazes: 0,
      spare: 99,
      tipMargin: 99,
      braking: 0,
    };
    const R = FrostRam;
    for (const [level, x, dist, hold] of [
      [0, 0, 2.9, 0.84],
      [1, 0, 2.9, 0.84],
      [2, 0, 0.75, 0.84],
      [1, 1.33, 2.9, 0.85],
      [3, 0, 2.9, 1.19],
      [0, 2.249, 2.9, 0.84],
    ]) {
      const { v, e, q, gate, events, rig, pose, close } = ramDuel({
        level,
        x,
        dist,
        hold,
        player: level !== 0 || x !== 0,
        detail: true,
      });
      const c = v.camera;
      c.position.set(3.74, 2.21, 4.661);
      c.lookAt(0, 1, 0);
      c.updateMatrixWorld();
      const ports = rig.userData.fender;
      ensure(ports.length === 7, "all seven ram cups");
      let u = 0;
      for (let i = 0; i < 200; i++) {
        pose(1 / 60);
        if (q.elapsed >= q.delay && !q.halt) {
          results.armed++;
          const lane = v.barrage.get(e.aim)?.children[0];
          ensure(lane?.children.length === 5, "complete moving charge warning");
          const [end, back, rails, marks, lip] = lane.children;
          const gap = FrostRam.envelope(R.radius + R.width, R.width);
          const reach =
            q.resistance > 0 ? Math.min(q.move, q.travelled + (q.v * q.v) / (2 * q.resistance)) : q.move;
          ensure(
            Math.abs(back.position.z - q.travelled) < 0.00001 && back.position.z === lip.position.z,
            "spent lane cleared",
          );
          ensure(
            Math.abs(end.position.z - reach) < 0.00001 &&
              Math.abs(rails.position.z + rails.scale.z - reach - gap.front) < 0.0002,
            "braking distance clipped",
          );
          ensure(marks.visible === reach - q.travelled > 0.747, "no arrows beyond stop");
          if (reach < q.move - 0.01) results.braking++;
          for (const { tip, b } of ports) {
            const world = tip.getWorldPosition(new T.Vector3());
            const expected = R.world(e, b, q, b.r);
            ensure(
              world.distanceTo(new T.Vector3(expected.x, expected.y, expected.z)) < 0.00008,
              "misplaced bronze boss " + b.i,
            );
            results.heads++;
          }
          for (const arm of rig.userData.pincers)
            for (let j = 0; j < 2; j++) {
              const tooth = arm.tip(j).sub(rig.position);
              const gap = R.prow - tooth.z;
              results.tipMargin = Math.min(results.tipMargin, gap);
            }
        }
        if (q.halt) {
          if (u === 0) {
            if (q.mark?.saved) results.saves++;
            if (q.wall) {
              ensure(
                events.filter((t) => t.k === "ramGate").length === 1 && gate.hp < gate.max,
                "missing shutter impact",
              );
              results.gates++;
              if (q.wall.crush) results.presses++;
            }
            if (q.mark && Math.abs(q.mark.part) === 3) results.grazes++;
          }
          if (u === 3) {
            const head = ports[0].tip.getWorldPosition(new T.Vector3());
            const back = R.prow + e.z - head.z;
            results.spare = Math.min(results.spare, back);
            ensure(back > 0.032, "undamped carrier " + back);
          }
          if (u++ > 6) break;
        }
      }
      close();
    }
    ensure(
      results.tipMargin > 0.41 &&
        results.heads > 200 &&
        results.gates >= 3 &&
        results.saves === 3 &&
        results.presses > 0 &&
        results.grazes > 0,
      "missing paths " + JSON.stringify(results),
    );
    ensure(results.braking > 0, "no braked charge frames");
    totals.beam = results;
  }
  checkRam();
  function checkSeaWall() {
    const rows = [];
    const axis = new T.Vector3(0, 1, 0);
    for (const [boss, player, turn, dist, level, x] of [
      [false, false, 0, 1.29, 0, 0],
      [true, false, 1, 3, 0, 0],
      [false, true, 0, 1.29, 1, 0],
      [false, true, 0, 1.29, 2, 0],
      [true, true, 1, 3, 2, 0.149],
      [true, true, 0, 2.69, 3, 0],
    ]) {
      const { g, e, q, gate, rig, pose, close } = gateDuel({ boss, player, turn, dist, level, x });
      let measured = 0,
        anchored = 0,
        error = 0,
        gap = 0,
        material = [],
        swing = 0;
      for (let i = 0; i < 115; i++) {
        pose(1 / 90);
        if (!e.claws || e.claws.release > 0) continue;
        const arms = rig.userData.pincers;
        for (const [j, arm] of arms.entries()) {
          const mark = q.contacts[j];
          if (!mark) {
            const pts = FrostBreakwater.tips(q.k, arm.d, q);
            pts.forEach((p, n) => {
              const point = new T.Vector3(p.x, p.y, p.z)
                .applyAxisAngle(axis, e.angle)
                .add(new T.Vector3(e.x, 0, e.z));
              const r = arm.tip(n);
              error = Math.max(error, r.distanceTo(point));
              measured++;
            });
          } else if (mark.age <= 0.0334) {
            const pin = Art.carapace.pin(mark);
            const key = mark.gate?.material || (mark.held ? "shield" : "body");
            ensure(pin, "missing contact on " + key);
            const pad = pin.joint.localToWorld(pin.at.clone());
            const distance = arm.tip(mark.part).distanceTo(pad);
            gap = Math.max(gap, distance);
            anchored++;
            if (!mark.age) {
              material.push(key);
            }
          }
        }
        for (let i = 0; i < 9; i++)
          swing = Math.max(swing, Math.abs(FrostBreakwater.plankPose(gate, i, g.time).depth));
      }
      ensure(measured > 200 && error < 1e-5, "active hand and serrations diverged");
      ensure(anchored > 0 && gap < 1e-5, "grip didn't follow the impacted panel");
      ensure(
        !player || material.includes(level === 2 && !boss ? "body" : "shield"),
        "recoil did not follow the appropriate surface",
      );
      const lost = gate.max - gate.hp;
      if (lost) ensure(swing > 0.04 && swing < 0.165, "frozen or displaced gate");
      else ensure(!swing, "unstruck gate moved");
      rows.push({
        boss,
        player,
        level,
        measured,
        anchored,
        error,
        gap,
        swing,
        material,
        loss: g.tally.taken,
        gate: lost,
      });
      close();
    }
    totals.shutters = rows;
  }
  checkSeaWall();
  function petExercise(id) {
    const s = Frost.initial(81);
    s.quarry.active = id;
    s.quarry.rank[id] = 1;
    const hero = Art.warrior(-1, -1, s.equip, false);
    scene.add(hero);
    const v = {
      scene,
      hero,
      t: 1,
      units: new Map(),
      fx: [],
      gl: { shadowMap: {} },
      camera: new T.PerspectiveCamera(42, 1.777, 0.04, 85),
      quality: "fine",
      feedback: 1,
      impactId: 0,
      freeAt: 0,
      hold: 0,
      sparks() {},
      timed(o, life, tick) {
        this.fx.push({ o, life, tick, start: this.t });
        scene.add(o);
      },
    };
    const contacts = [];
    const g = new Frost.World(
      s,
      (key, o) => {
        if (key === "contact") {
          // Drive live follow effects as well as surface tests. A star
          // pinned to the wrong coordinate space will drift off the limb.
          FrostFX.contact.event(v, key, o);
          const point = FrostFX.contact.measured(o.point);
          const star = v.fx.at(-1);
          contacts.push({ impact: o, point, t: v.t, star: star?.life === 0.061 ? star.o : null });
        }
        if (key === "iceBreak") FrostFX.hunt.event(v, key, o);
        if (key.startsWith("pact")) FrostFX.companions.event(v, key, o);
      },
      () => 0.7799,
    );
    FrostFencing.practice(g, 0, 1);
    v.game = g;
    for (const e of g.enemies) {
      const actor = Art.warrior(e.kind, 0, [], false);
      v.units.set(e, actor);
      scene.add(actor);
    }
    function pose(dt) {
      v.t += dt;
      if (dt > 0) g.step(dt);
      hero.userData.pose(FrostFencing.pose(g), v.t, g);
      for (const [e, actor] of v.units) actor.userData.pose(e, v.t, g);
      FrostFX.companions.draw(v, v.t);
      scene.updateMatrixWorld(true);
      for (const piece of v.fx) {
        const { o, tick, start, life } = piece;
        if (v.t - start >= life) o.visible = false;
        else tick(Math.min(1, (v.t - start) / life));
      }
    }
    function close() {
      for (const m of [
        hero,
        v.companion.body,
        v.companion.guard,
        ...v.units.values(),
        ...v.fx.map((f) => f.o),
      ].filter(Boolean)) {
        scene.remove(m);
        Art.release(m);
      }
    }
    pose(0);
    return { g, v, p: g.pet, contacts, pose, close };
  }
  function testReef() {
    const { g, v, p, contacts, pose, close } = petExercise(3);
    ensure(g.command(), "no crab");
    for (let i = 0; i < 38; i++) pose(0.02);
    const ward = v.companion.guard;
    ensure(p.shield > 0 && ward.children.length === 9, "missing vanes");
    const plate = p.shield,
      prev = g.h.hp;
    g.h.inv = 0;
    const origin = { x: g.h.x + 2.67, z: g.h.z - 0.47 };
    g.hurt(plate + 3, origin);
    pose(0);
    const hit = v.rewindBeasts.at(-1);
    const panel = p.ward.hit;
    const home = ward.children[panel.index];
    const other = ward.children[(panel.index + 1) % 9];
    const r = (o) => Math.hypot(o.position.x, o.position.z);
    const full = r(other),
      impact = r(home);
    ensure(
      hit.kind.includes("抵消") && hit.kind.includes("第 " + (panel.index + 1) + " 片") && hit.value === 0,
      "guard credit",
    );
    ensure(g.tally.beastGuard === plate && g.h.hp === prev - 3, "shield receipt");
    const m = new T.Vector3(hit.x, hit.y, hit.z);
    const local = home.worldToLocal(m.clone());
    const expected = FrostPincer.shieldPoint(Math.atan2(local.x, local.z + 0.792), local.y);
    const gap = local.distanceTo(new T.Vector3(...expected));
    ensure(
      gap < 0.0001 && full - impact > 0.144,
      "pressure outside panel " + JSON.stringify({ gap, full, impact, hit }),
    );
    pose(0.035);
    ensure(r(other) < full - 0.075, "pressure did not spread");
    pose(0.42);
    ensure(!ward.visible && !p.ward, "ward stuck");
    totals.vanes = { gap, full, impact, kind: hit.kind };
    close();
  }
  testReef();
  function testCrush() {
    const result = [];
    const P = FrostPincer;
    for (const x of [null, -1, 0, 1]) {
      const { g, v, p, contacts, pose, close } = petExercise(3);
      if (x != null) {
        g.enemies = [g.enemies[0]];
        Object.assign(p, { x, z: x ? 3.055 : 6 });
      }
      g.sight = g.enemies[0];
      ensure(g.command(), "no order");
      const rig = v.companion.rig,
        arms = rig.userData.pincers;
      const q = new T.Vector3(),
        axis = new T.Vector3(0, 1, 0);
      let count = 0,
        error = 0,
        pressed = 0,
        gap = 0,
        min = 9;
      const hits = [];
      for (let i = 0; i < 104; i++) {
        pose(1 / 90);
        const a = p.claws;
        if (!a || a.release) continue;
        for (const [index, arm] of arms.entries()) {
          const mark = a.contacts[index];
          if (mark) {
            const pin = Art.carapace.pin(mark);
            if (!pin || mark.age > 0.022) continue;
            const pad = pin.joint.localToWorld(pin.at.clone());
            const star = contacts.find((c) => c.impact.pincer === mark)?.star;
            if (star) ensure(star.position.distanceTo(pad) < 1e-6, "spark drifted off the clamped armor");
            const d = pad.distanceTo(arm.tip(mark.part));
            pressed++;
            gap = Math.max(gap, d);
            if (!mark.age) hits.push([mark.part, +d.toFixed(4), mark.d, +mark.phase.toFixed(3)]);
            continue;
          }
          const pts = P.local(a.k, arm.d);
          pts.forEach((pt, k) => {
            q.copy(pt)
              .applyAxisAngle(axis, p.angle)
              .add(new T.Vector3(p.x, 0, p.z));
            const tip = arm.tip(k);
            min = Math.min(min, tip.y);
            error = Math.max(error, q.distanceTo(tip));
            count++;
          });
        }
      }
      ensure(
        pressed >= 2 && gap < 0.00001 && error < 1e-5 && min > 0.29 && count > 200,
        "separated articulated pincers",
      );
      ensure(
        contacts.length === (x == null ? 2 : 1) && contacts.every((c) => c.point.facet && c.point.garment),
        "missing pincer region",
      );
      ensure(
        v.rewindBeasts.length === contacts.length && v.rewindBeasts.every((c) => c.kind.includes("螯")),
        "pincer markers",
      );
      ensure(
        contacts.some((c) => c.star),
        "pincer missed the metal flash",
      );
      result.push({
        count,
        error,
        min,
        pressed,
        gap,
        hits,
        metal: contacts.map((hit) => [hit.point.garment, hit.point.material]),
      });
      close();
    }
    totals.crush = result;
  }
  testCrush();
  function testBondedFangs() {
    const samples = [];
    const P = FrostPounce;
    const axis = new T.Vector3(0, 1, 0),
      q = new T.Vector3();
    const vtx = new T.Vector3();
    for (const [x, z] of [
      [null, null],
      [-1.76, 3.16],
      [1.5, 0.82],
      [0, 6],
      [-2, 4],
      [5, -2.4],
    ]) {
      const { g, v, p, contacts, pose, close } = petExercise(0);
      const e = g.enemies[0],
        enemy = v.units.get(e);
      if (x != null) Object.assign(p, { x, z });
      const rig = v.companion.rig;
      const fangs = rig.userData.fangs;
      let count = 0,
        error = 0,
        contact = Infinity,
        feet = 0,
        swing = 0;
      const pads = new Set(),
        steps = new Set();
      let drift = 0;
      g.sight = e;
      ensure(g.command(), "bonded hunter failed");
      for (let i = 0; i < 58; i++) {
        pose(1 / 60);
        const c = p.craft,
          b = p.landingBite;
        if (c?.fired) {
          const joints = P.jaw(c.active / c.span, c.low, P.tips);
          for (let k = 0; k < 4; k++) {
            const f = joints[k];
            q.set(f.x, f.y, f.z).multiplyScalar(FrostPartners.sizes[0]).applyAxisAngle(axis, p.angle);
            q.add(vtx.set(p.x, 0, p.z));
            error = Math.max(error, q.distanceTo(fangs.tip(k)));
            count++;
          }
        }
        if (b?.age === 0) {
          const pin = Art.creature.pin(b);
          ensure(pin, "real triangle missing for bonded bite");
          contact = fangs.tip(b.part).distanceTo(pin.joint.localToWorld(pin.at.clone()));
          if (x === null) {
            const actors = [v.hero, ...v.units.values(), rig];
            const tracks = actors.map((actor) => {
              const nodes = [];
              actor.traverse((node) => nodes.push(node));
              return { actor, nodes };
            });
            const front = FrostReview.occluders(tracks);
            const hit = v.rewindBeasts[0];
            ensure(front.length >= actors.length + 3, "no cloth for sightlines");
            const first = FrostReview.sightline(front, hit, 2.85);
            const second = FrostReview.sightline(front, hit, 2.85, first.yaw);
            totals.fangCamera = [first, second].map((m) => [m.yaw, m.pitch, m.cover]);
            ensure(
              first.cover < 0.041 && second.cover < 0.159,
              "blocked bite " + JSON.stringify(totals.fangCamera),
            );
          }
        }
        const walk = rig.userData.footsteps.state;
        for (const [index, f] of walk.feet.entries()) {
          if (f.strike > 0 && f.kind === "land") pads.add(f);
          if (f.locked && !f.swing && f.clearance < 0.006) {
            const ankle = rig.userData.paws[index].foot.getWorldPosition(vtx);
            drift = Math.max(drift, Math.hypot(f.stampX - ankle.x, f.stampZ - ankle.z));
            const dist = Math.hypot(f.stampX - p.x, f.stampZ - p.z);
            feet = Math.max(feet, dist);
          }
        }
        const state = enemy.userData.footsteps.state;
        if (Math.abs(state.flinch) > 0.91) {
          swing = Math.max(swing, state.feet[state.flinch > 0 ? 1 : 0].clearance);
          steps.add(state.flinch > 0 ? 1 : -1);
        }
      }
      const face = contacts[0]?.point;
      const sample = {
        count,
        error,
        contact,
        feet,
        drift,
        landed: pads.size,
        swing,
        leg: contacts[0]?.impact.fang.leg,
        region: face?.garment,
        material: face?.material,
      };
      ensure(
        contacts.length === 1 &&
          face.facet &&
          face.garment &&
          count > 0 &&
          count >= 4 * Math.floor(60 * contacts[0].impact.fang.phase * p.stats.span - 1e-7) &&
          error < 1e-5 &&
          contact < 0.008 &&
          pads.size === 4 &&
          feet < 0.88 &&
          drift < 0.045,
        "bonded bite " + JSON.stringify(sample),
      );
      ensure(swing > 0.102 && steps.has(sample.leg) && !e.dents, "wrong leg " + JSON.stringify(sample));
      ensure(v.rewindBeasts?.length === 1 && v.rewindBeasts[0].kind.includes("齿"), "missing fang mark");
      samples.push(sample);
      close();
    }
    totals.canines = samples;
  }
  testBondedFangs();

  function testBondedFlight() {
    const { g, v, p, contacts, pose, close } = petExercise(2);
    ensure(g.command(), "could not start bonded quills");
    const cock = v.fx.find((f) => f.o.userData.fan === p.craft);
    const cast = p.craft;
    const pin = v.companion.rig.userData.pinion;
    ensure(pin?.length === 3 && cock.o.children.length === 5, "missing fan pins");
    const flights = new Map(),
      tip = new T.Vector3();
    let dock = 0,
      release = 0,
      axis = 0,
      turn = 0,
      shots = 0,
      tips = 0,
      clamp = 0;
    const sockets = [];
    for (let i = 0; i <= 128; i++) {
      pose(i ? 1 / 120 : 0);
      if (!i) {
        for (const [j, blade] of cock.o.children.entries()) {
          const outer = j === 0 || j === 4,
            side = j < 2 ? -1 : 1;
          const grip = pin[j < 2 ? 0 : j === 2 ? 1 : 2];
          if (j === 2) tip.set(0, -0.126, 0.538);
          else tip.set(side * (outer ? 0.246 : 0.028), outer ? 0.082 : 0.021, outer ? -0.056 : 0.084);
          grip.localToWorld(tip);
          dock = Math.max(dock, tip.distanceTo(blade.position));
        }
      }
      if (!cast.released && cast.time <= 1 / 120) {
        const save = cast.time;
        cast.time = 0;
        cock.tick(1);
        for (const m of cock.o.children) sockets.push(m.position.clone());
        cast.time = save;
      }
      if (cast.released) ensure(!cock.o.visible, "ghost quill after release");
      for (const ray of p.plumes?.rays || []) {
        if (ray.ended) continue;
        const k = ray.plume;
        if (!flights.has(ray)) {
          const m = FrostFX.hunt.feather(ray);
          flights.set(ray, m);
          scene.add(m);
          tip.set(ray.x - ray.vx * k.age, k.launch, ray.z - ray.vz * k.age);
          release = Math.max(release, tip.distanceTo(sockets[k.i]));
        }
        const m = flights.get(ray);
        m.position.copy(ray);
        m.userData.animate(v.t);
        tip.set(0, 0, 1).applyQuaternion(m.userData.pin.quaternion);
        axis = Math.max(axis, tip.distanceTo(new T.Vector3(ray.vx, FrostPlume.slope(k), ray.vz).normalize()));
        shots++;
      }
      for (const f of v.fx) {
        const k = f.o.userData.plumeMark;
        if (!k || !f.o.visible) continue;
        const c = contacts.find((c) => c.impact.plume === k);
        ensure(c?.point?.facet && FrostFX.quills.seated(k), "splinter missed the armor facet");
        const blade = f.o.children[0];
        ensure(blade.scale.z < 0.4, "double shaft");
        if (f.start === v.t) {
          tip.set(0, 0, FrostPlume.radius);
          blade.localToWorld(tip);
          const q = c.point;
          clamp = Math.max(clamp, Math.hypot(tip.x - q.x, tip.y - q.y, tip.z - q.z));
          tips++;
        }
        turn++;
      }
    }
    const seats = contacts.map((c) => [c.impact.plume.i, c.point?.material, c.point?.garment, c.point?.y]);
    ensure(
      seats.every((s) => !!s[2]),
      "missing joint regions " + JSON.stringify(seats),
    );
    const result = { dock, release, axis, shots, tips, turn, clamp, seats };
    ensure(
      flights.size === 5 && shots > 215 && axis < 1e-6 && dock < 1e-6 && release < 1e-6,
      "allied launch " + JSON.stringify(result),
    );
    ensure(
      seats.length === 3 && tips === 3 && turn >= 39 && clamp < 0.001,
      "allied seating " + JSON.stringify(result),
    );
    ensure(
      v.rewindBeasts?.length === 3 && v.rewindBeasts.every((h) => h.kind.includes("协攻羽刃")),
      "missing fan marks",
    );
    totals.pinion = result;
    for (const m of flights.values()) {
      scene.remove(m);
      Art.release(m);
    }
    close();
  }
  testBondedFlight();

  function testSightlines() {
    const { g, v, p, contacts, pose, close } = petExercise(2);
    const skins = [v.hero, ...v.units.values(), v.companion.rig].map((o) => o.userData.hitSurface.draw);
    const result = [];
    let n = 0;
    g.command();
    for (let i = 0; i < 27; i++) {
      pose(0.025);
      for (; n < contacts.length; n++) {
        const q = v.rewindBeasts[n];
        const hit = FrostReview.sightline(skins, q, 2.85);
        const reverse = FrostReview.sightline(skins, q, 2.85, hit.yaw);
        result.push({
          name: q.garment,
          cover: hit.cover,
          clutter: hit.obscured,
          angle: hit.yaw,
          elev: hit.pitch,
          reverse: reverse.cover,
          delta: Math.cos(hit.yaw - reverse.yaw),
        });
      }
    }
    ensure(
      result.length === 3 && result.every((s) => s.cover < 0.025 && s.reverse < 0.211 && s.delta < 0.84),
      "replay camera obstruction " + JSON.stringify(result),
    );
    totals.sight = result;
    close();
  }
  testSightlines();

  function testBondedMortar() {
    const { g, v, p, contacts, pose, close } = petExercise(1);
    const rig = v.companion.rig.userData;
    const { muzzle, bore } = rig.launcher;
    const tip = new T.Vector3(),
      axis = new T.Vector3(),
      matrix = new T.Matrix4();
    let launch = 0,
      turn = 0,
      kick = 0,
      gap = Infinity,
      apex = 0,
      shot = 0,
      samples = 0,
      miss = 0,
      arcs = 0,
      low = Infinity;
    ensure(g.command(), "mortar did not cock");
    let round;
    const fires = new Set();
    for (let i = 0; i < 228; i++) {
      pose(i === 32 ? 0.007 : 0.01);
      gap = Math.min(gap, rig.press.punch.getWorldPosition(tip).y);
      kick = Math.max(kick, -bore.position.z);
      if (i === 32) {
        round = p.field;
        ensure(round && round.age < 1e-7, "mortar release " + round?.age);
        const origin = round.start;
        muzzle.getWorldPosition(tip);
        launch = tip.distanceTo(new T.Vector3(origin.x, origin.y, origin.z));
        muzzle.getWorldDirection(tip);
        turn = tip.distanceTo(axis.set(round.vx, round.vy, round.vz).normalize());
      }
      for (const { o } of v.fx) {
        if (!o.visible) continue;
        const info = o.userData;
        if (info.round) {
          const { s, head, trail } = info.round;
          const q = FrostBrazier.point(s, s.age);
          const pos = trail.geometry.attributes.position;
          tip.fromBufferAttribute(pos, 2);
          miss = Math.max(
            miss,
            tip.distanceTo(head.position),
            head.position.distanceTo(new T.Vector3(q.x, q.y, q.z)),
          );
          axis.set(0, 0, 1).applyQuaternion(head.quaternion);
          miss = Math.max(miss, axis.distanceTo(tip.set(q.vx, q.vy, q.vz).normalize()));
          apex = Math.max(apex, q.y);
          shot++;
        }
        if (info.pulse) {
          const b = info.pulse,
            s = b.field;
          fires.add(b.count);
          const at = s.age - b.fire;
          if (at > 0 && at < s.duration) {
            const expected = FrostBrazier.rim(s);
            const pos = o.geometry.attributes.position;
            for (let j = 4; j < pos.count; j += 7) {
              tip.fromBufferAttribute(pos, j);
              miss = Math.max(miss, Math.abs(expected - Math.hypot(tip.x, tip.z)));
              samples++;
            }
          }
        }
        if (info.cindersAt) {
          for (let j = 0; j < o.count; j++) {
            o.getMatrixAt(j, matrix);
            low = Math.min(low, matrix.elements[13]);
            arcs++;
          }
        }
      }
    }
    const names = contacts.slice(0, 3).map((c) => c.point?.garment);
    const result = { launch, turn, gap, kick, apex, shot, samples, miss, arcs, low, names };
    totals.barrage = result;
    ensure(
      launch < 1e-5 && turn < 1e-6 && gap < 0.003 && kick > 0.077,
      "misaligned bore or ram " + JSON.stringify(result),
    );
    ensure(
      apex > 1.28 && shot > 40 && samples > 4900 && miss < 0.0001,
      "mortar arc or travelling front " + JSON.stringify(result),
    );
    ensure(
      fires.size === 3 && arcs > 2200 && low >= 0.021,
      "fragment through ground " + JSON.stringify(result),
    );
    ensure(
      contacts.length === 9 &&
        contacts.every((c) => c.point?.facet && c.point.y < 0.365) &&
        v.rewindBeasts.length === 9 &&
        names.includes("足部") &&
        names.includes("袍摆"),
      "missing boot or hem " + JSON.stringify(result),
    );
    close();
  }
  testBondedMortar();

  function testMortarFloors() {
    const results = [];
    for (const [zone, z, material] of [
      [3, 0, "water"],
      [1, -8.1, "ash"],
      [2, -8.45, "snow"],
      [0, 0, "earth"],
      [2, 0, "ice"],
      [4, 0, "bronze"],
    ]) {
      const s = Frost.initial(2);
      const g = new Frost.World(s);
      FrostFencing.practice(g, 0, 1);
      g.zone = zone;
      const pieces = [];
      const v = {
        game: g,
        t: 1,
        feedback: 1,
        scene,
        quality: "fast",
        timed(o, life, fn) {
          scene.add(o);
          pieces.push([o, life, fn]);
        },
      };
      const p = { id: 1, x: 0, z: z + 1, angle: Math.PI, stats: FrostPartners.power(1, 1) };
      g.pet = p;
      const b = FrostBrazier.launch(g, p, { end: { x: 0, z } }, 0);
      p.field = b;
      ensure(b.material === material, "unexpected paving " + b.material);
      const live = { x: b.x, z: b.z, r: b.r, field: b, count: 1, fire: b.span, material };
      b.age = b.span;
      FrostFX.mortar.wave(v, live);
      const crest = pieces[0][0],
        chips = pieces[1][0];
      const splashes = chips.children[0];
      const wet = material === "water" || material === "snow";
      ensure(crest.material.uniforms.steam.value === (wet ? 1 : 0), "steam not selected");
      ensure(
        wet ? !crest.children.length : !!crest.children[0]?.isInstancedMesh,
        "unexpected travelling jets",
      );
      const matrix = new T.Matrix4();
      let liveRings = 0,
        count = 0,
        remaining = 0,
        shown = 0;
      for (let j = 0; j < 73; j++) {
        b.age = b.span + 0.01 * j;
        for (const [o, life, fn] of pieces) fn((0.01 * j) / life);
        if (crest.visible) shown++;
        for (let k = 0; k < chips.count; k++) {
          chips.getMatrixAt(k, matrix);
          if (Math.abs(matrix.determinant()) > 1e-13) {
            count++;
            if (j > 61) remaining++;
          }
        }
        if (splashes) {
          for (let k = 0; k < splashes.count; k++) {
            splashes.getMatrixAt(k, matrix);
            if (matrix.elements[0] > 0.03) liveRings++;
          }
        }
      }
      ensure(shown > 24 && count > 70, "missing pulse");
      if (material === "water")
        ensure(liveRings > 100 && remaining === 0, "water failed to quench " + [liveRings, remaining]);
      else if (!wet) ensure(remaining > 10, "premature cooling");
      results.push({ material, liveRings, remaining, count, shown });
      for (const [o] of pieces) {
        scene.remove(o);
        Art.release(o);
      }
    }
    totals.quench = results;
  }
  testMortarFloors();

  function testForgingPress() {
    const s = Frost.initial(41);
    s.wins = [1, 1, 1];
    const actor = Art.creature(2);
    const hero = Art.warrior(-1, -1, s.equip, false);
    scene.add(actor, hero);
    const v = {
      scene,
      game: null,
      hero,
      camera: new T.PerspectiveCamera(43, 1.74, 0.05, 99),
      units: new Map(),
      fx: [],
      t: 1,
      quality: "fine",
      feedback: 1,
      sparks: () => {},
    };
    v.timed = (o, life, tick) => {
      v.fx.push({ o, tick, start: v.t, life });
      scene.add(o);
    };
    let point, received;
    const g = new Frost.World(
      s,
      (key, o) => {
        if (key === "contact" && o.defender) {
          received = o;
          point = FrostFX.surface.resolve(v, o);
        }
        if (key === "prowl" || key === "pounce") FrostFX.hunt.event(v, key, o);
      },
      () => 0.831,
    );
    FrostFencing.practice(g, 1, 4);
    v.game = g;
    v.treads = FrostFX.treads.create(v);
    const e = g.enemies[0],
      h = g.h;
    v.units.set(e, actor);
    Object.assign(h, { x: 0, z: 0, angle: Math.PI });
    Object.assign(e, { x: 0, z: -3.2, cool: 9, stun: 0, angle: 0 });
    g.intro = 0;
    const data = actor.userData,
      press = data.press,
      pads = press.legs.map((l) => data.hitSurface.parts.filter((p) => p.joint === l.foot));
    const shoe = data.hitSurface.parts.filter((p) => p.joint === press.punch);
    const stance = [];
    let anchor = 0,
      shoeTop = 0,
      lowest = Infinity,
      clearance = Infinity,
      raised = 0,
      maximum = 0,
      returns = [0, 0],
      worst = 0,
      piston = 0,
      count = 0,
      crestCount = 0;
    let last = 0,
      onset = 0,
      shock = null;
    FrostWild.begin(g, e);
    const p = e.hunt;
    for (let i = 0; i <= 244; i++) {
      v.t = 1 + i / 120;
      if (i) g.step(1 / 120);
      hero.userData.pose(FrostFencing.pose(g), v.t, g);
      data.pose(e, v.t, g);
      actor.updateMatrixWorld(true);
      const bottom = Art.motion.support(shoe);
      const frame = press.frame.position.y;
      if (i) maximum = Math.max(maximum, Math.abs(frame - last));
      last = frame;
      shoeTop = Math.max(shoeTop, bottom);
      clearance = Math.min(clearance, bottom);
      if (p.fired && !onset) {
        onset = i;
        shock = bottom;
      }
      const fixed = e.hunt && FrostWild.charge(p) > 0.45 && FrostWild.progress(p) < 0.751;
      for (const [j, l] of press.legs.entries()) {
        const z = (l.n < 0 ? -1 : 1) * 0.203;
        const tip = l.rod.localToWorld(new T.Vector3(0, 1, 0));
        const joint = l.b.localToWorld(new T.Vector3(l.d * 0.492, 0.016, z));
        piston = Math.max(piston, tip.distanceTo(joint));
        const foot = l.foot.getWorldPosition(new T.Vector3());
        const min = Art.motion.support(pads[j]);
        lowest = Math.min(lowest, min);
        raised = Math.max(raised, min);
        if (e.hunt && p.fired && FrostWild.progress(p) > 0.752 && min > 0.014) {
          const group = (l.n === 0) === l.d < 0 ? 0 : 1;
          returns[group]++;
          ensure(group === (FrostWild.progress(p) < 0.876 ? 0 : 1), "both tripods lift during release");
        }
        if (fixed) {
          stance[j] ??= foot;
          anchor = Math.max(anchor, foot.distanceTo(stance[j]));
          count++;
        }
      }
      for (const piece of v.fx) piece.tick(Math.min(1, (v.t - piece.start) / piece.life));
      v.treads.update();
      const crest = v.fx.find((f) => f.o.userData.crest === p)?.o;
      if (crest?.visible) {
        const a = crest.geometry.attributes.position;
        let min = Infinity,
          max = -Infinity;
        for (let j = 0; j < a.count; j++) {
          const d = Math.hypot(a.getX(j), a.getZ(j));
          min = Math.min(min, d);
          max = Math.max(max, d);
        }
        const edge = FrostWild.ring(p);
        worst = Math.max(
          worst,
          Math.abs(Math.max(p.inner, edge - FrostQuake.half) - min),
          Math.abs(Math.min(p.r, edge + FrostQuake.half) - max),
        );
        crestCount++;
      }
    }
    ensure(
      shock !== null && shock >= 0 && shock < 0.006 && clearance > 0 && shoeTop > 0.51,
      "press did not land with the wave",
    );
    ensure(
      raised > 0.119 && lowest >= 0 && maximum < 0.031 && returns.every((n) => n > 10),
      "press failed to brace and step out",
    );
    ensure(count >= 768 && anchor < 1e-5 && piston < 1e-5, "toe slid or the piston lost its socket");
    ensure(point?.material === "leather" && point.coating === "通用底 · 皮革", "mislabeled sole");
    ensure(crestCount === 68 && worst < 1e-5, "shock crest outside collision band");
    ensure(
      point?.garment === "尖头靴" && point.y < 0.08 && received.n === 21 && Math.abs(h.z - 0.256) < 0.002,
      "expected contact and kick at the sole",
    );
    totals.press = {
      returns,
      onset,
      shock,
      anchor,
      piston,
      count,
      shoeTop,
      lowest,
      clearance,
      raised,
      maximum,
      worst,
      crestCount,
      contact: point?.garment,
      height: point?.y,
      loss: received?.n,
      dist: h.z,
    };
    for (const f of v.fx) {
      scene.remove(f.o);
      Art.release(f.o);
    }
    scene.remove(actor, hero, v.treads.mesh);
    Art.release(actor);
    Art.release(hero);
    Art.release(v.treads.mesh);
  }
  testForgingPress();

  function testBodyPressure() {
    const Q = FrostQuake;
    let models = 0,
      cases = 0,
      clearance = 0,
      slip = 0,
      sink = 0,
      seat = 0;
    const frame = Art.creature(2);
    const shoes = frame.userData.hitSurface.parts.filter((p) => p.joint === frame.userData.press.punch);
    let metal = 0;
    for (const p of shoes)
      for (let i = 0; i < p.p.length; i += 3) metal = Math.max(metal, Math.hypot(p.p[i], p.p[i + 2]));
    ensure(Math.abs(metal - Q.hub) < 0.00001, "ram collar outside cast " + metal);
    Art.release(frame);
    for (const skin of [0, 1, 2])
      for (const weapon of [0, 4, 5, 6]) {
        const s = Frost.initial(942);
        s.wins = [1, 1, 1];
        s.equip[0] = FrostArsenal.styled(s.equip[0], weapon, 3);
        s.equip[9] = FrostArsenal.styled(s.equip[9], skin, 1, 2);
        s.equip[9].imprint.edging = 2;
        const g = new Frost.World(
          s,
          () => {},
          () => 0.731,
        );
        FrostFencing.practice(g, 1, 4);
        const e = g.enemies[0],
          h = g.h;
        Object.assign(e, { x: 0, z: 0, cool: 8, angle: Math.PI, stun: 0 });
        Object.assign(h, { x: 0, z: -(Q.hub + FrostPhysics.knightRadius), angle: 0 });
        g.intro = 0;
        FrostWild.begin(g, e);
        const actor = Art.warrior(-1, -1, s.equip, false, s.tide);
        scene.add(actor);
        const data = actor.userData;
        const { footsteps: gait, hitSurface, pose } = data;
        const pads = gait.soles.map(({ leg }) =>
          hitSurface.parts.filter(({ joint }) => {
            for (let j = joint; j; j = j.parent) if (j === leg.ankle) return true;
            return false;
          }),
        );
        const soles = gait.soles.map((p) => p.leg.ankle);
        const temple = data.worn.find((p) => p.garment === 4).joint;
        const rest = [];
        const v = () => new T.Vector3();
        let high = 0;
        for (let i = 0; i <= 52; i++) {
          if (i) {
            g.move = { x: 0, z: i < 26 ? 1 : 0 };
            g.step(1 / 60);
          }
          pose(FrostFencing.pose(g), g.time, g);
          actor.updateMatrixWorld(true);
          const point = temple.getWorldPosition(v());
          if (!i) {
            high = point.y;
            for (const a of soles) rest.push(a.getWorldPosition(v()));
          }
          if (i === 24) {
            const dip = high - point.y;
            ensure(dip > 0.038 && dip < 0.146, "idle stance never took the load " + [weapon, skin, dip]);
            sink = Math.max(sink, dip);
          }
          if (i === 52) ensure(!h.resistance, "still leaning after release");
          for (let j = 0; j < 2; j++) {
            const y = Art.motion.support(pads[j]) / actor.scale.y;
            clearance = Math.max(clearance, Math.abs(y - 0.011 - gait.state.feet[j].clearance));
            slip = Math.max(slip, soles[j].getWorldPosition(v()).distanceTo(rest[j]));
          }
          cases++;
        }
        if (weapon === 0 || weapon === 4) {
          FrostFencing.guard(g, { x: 0, z: 2 }, "Shift");
          for (let i = 0; i < 21; i++) g.step(1 / 60);
          pose(FrostFencing.pose(g), g.time, g);
          actor.updateMatrixWorld(true);
          const b = FrostGuardFace.frame(g);
          const origin = data.buckler.getWorldPosition(v());
          const gap = origin.distanceTo(v().set(h.x + b.x, b.y, h.z + b.z));
          seat = Math.max(seat, gap);
        }
        Art.release(actor);
        models++;
      }
    ensure(models === 12 && cases === 636, "incomplete pressure poses");
    ensure(
      clearance < 0.001 && slip < 0.001 && seat < 0.002,
      "sliding stance or displaced shield " + [clearance, slip, seat],
    );
    totals.bodyPressure = { models, cases, metal, clearance, slip, sink, seat };
  }
  testBodyPressure();
  function testRimFittings() {
    const G = FrostGuardFace;
    let surfaces = 0,
      models = 0,
      points = 0,
      meshGap = 0,
      maxGap = 0,
      floor = Infinity;
    for (let skin = 0; skin < 3; skin++)
      for (let id = 1; id < 5; id++) {
        const s = Frost.initial(947);
        s.equip[9] = FrostArsenal.styled(s.equip[9], skin, id, 2);
        Object.assign(s.equip[9].imprint, { edging: id, forged: true });
        const rim = G.fitting(skin, id);
        const bound = G.proof(skin, id, G.gauges[skin][id - 1]);
        ensure(bound?.edging === id, "missing installed rim");
        for (const bench of [true, false]) {
          const actor = Art.warrior(-1, -1, s.equip, bench, s.tide, bench ? { part: 9 } : {});
          scene.add(actor);
          const data = actor.userData;
          const mount = bench ? data.grip : data.buckler;
          const parts = bench ? data.hitSurface.parts : data.catchers;
          ensure(mount && parts.length, "no shield support");
          const g = new Frost.World(
            s,
            () => {},
            () => 0.674,
          );
          FrostFencing.practice(g, 0, 2);
          g.intro = 0;
          for (const e of g.enemies) e.stun = 20;
          Object.assign(g.h, { x: 0, z: 0, angle: 0 });
          if (!bench) data.pose(FrostFencing.pose(g), g.time, g);
          actor.updateMatrixWorld(true);
          const vertices = [],
            v = new T.Vector3();

          for (const part of parts) {
            const a = part.p;
            for (let i = 0; i < a.length; i += 3) {
              part.joint.localToWorld(v.fromArray(a, i));
              if (!bench) floor = Math.min(floor, v.y);
              mount.worldToLocal(v);
              vertices.push(v.clone());
            }
          }
          const unique = new Set(rim.triangles.flatMap(({ a, b, c }) => [a, b, c]));
          for (const point of unique) {
            let closest = Infinity;
            v.fromArray(point);
            for (const vertex of vertices) closest = Math.min(closest, vertex.distanceToSquared(v));
            const gap = Math.sqrt(closest);
            ensure(gap < 0.000002, "rim collision vertex not on model " + [skin, id, bench, point, gap]);
            meshGap = Math.max(meshGap, gap);
          }
          surfaces += rim.triangles.length;
          if (bench) {
            const vv = mount.localToWorld(v.set(bound.x, bound.y, bound.z));
            ensure(vv.y > 0 && vv.y < 2.85, "tray centred on another item");
          } else {
            FrostFencing.guard(g, { x: 0, z: 2 }, "key");
            for (let j = 0; j < 54; j++) g.step(0.008);
            FrostBrace.adjust(g, true);
            for (let j = 0; j <= 4; j++) {
              if (j) g.step(0.183 / 4);
              data.pose(FrostFencing.pose(g), g.time, g);
              actor.updateMatrixWorld(true);
              const target = mount.localToWorld(v.set(bound.x, bound.y, bound.z));
              const block = { id: 0, stop: bound, rise: bound.y, angle: 0 };
              const hit = FrostFX.surface.intercept(actor, { block, angle: 0 });
              const gap = target.distanceTo(hit.world);
              ensure(gap < 0.012, "rim wandered from shield " + [skin, id, j, gap]);
              maxGap = Math.max(maxGap, gap);
              points++;
            }
          }
          models++;
          Art.release(actor);
        }
      }
    ensure(models === 24 && points === 60 && floor > 0.02, "rim count or floor penetration");
    totals.rim = { models, points, surfaces, meshGap, maxGap, floor };
  }
  testRimFittings();
  function testPadding() {
    let fits = 0,
      checks = 0,
      animated = 0,
      largest = 0;
    for (let skin = 0; skin < 3; skin++) {
      const shapes = new Set();
      for (let id = 1; id < 5; id++) {
        const s = Frost.initial(452);
        s.equip[1] = FrostArsenal.styled(s.equip[1], skin, 1 + id, 2);
        Object.assign(s.equip[1].imprint, { lining: id, forged: true });
        for (const focus of [true, false]) {
          const model = Art.warrior(-1, -1, s.equip, focus, s.tide, focus ? { part: 1 } : {});
          const { hitSurface, pose } = model.userData;
          const joints = [];
          model.traverse((o) => {
            if (Number.isInteger(o.userData.pad)) joints[o.userData.pad] = o;
          });
          ensure(
            joints.filter(Boolean).length === 5,
            "missing independent cuirass joint " + [skin, id, focus],
          );
          const point = hitSurface.geom.attributes.position;
          if (focus) shapes.add(point.count);
          const seen = new Set(hitSurface.parts.map((p) => p.joint.userData.pad));
          for (let k = 0; k < 5; k++) ensure(seen.has(k), "missing harness surface " + [skin, id, focus, k]);
          const sample = (padding, zone) => {
            pose({ ...unit, padding }, 0.43);
            for (const j of joints) {
              const gap = j.position.length();
              largest = Math.max(gap, largest);
              ensure(gap < 0.052, "lining detached from breastplate");
              if (j.userData.pad === zone) ensure(gap > 0.009, "stuck lamella " + [skin, id, zone]);
              if (zone < 0) ensure(!gap, "lining failed to return to rest");
            }
            checks++;
          };
          sample(null, -1);
          const rest = point.array.slice();
          for (let k = 0; k < 5; k++) {
            const attack = k === 3 ? 1 : k < 2 ? 0 : 2;
            const hit = FrostLining.load(id, attack, k, 1, 1, 0, 30);
            const pad = FrostLining.state();
            pad.last = hit;
            pad.stroke[k] = hit.press;
            sample(pad, k);
            const touched = hitSurface.parts
              .filter((p) => p.joint.userData.pad === k)
              .some((part) => {
                for (let j = part.offset; j < part.offset + part.p.length; j++)
                  if (Math.abs(point.array[j] - rest[j]) > 0.002) return true;
                return false;
              });
            ensure(touched, "compressed joint didn't move contact geometry");
            animated++;
            FrostLining.tick({ padding: pad }, 0.038);
            sample(pad, k);
            sample(null, -1);
          }
          for (const a of [point.array, hitSurface.geom.attributes.normal.array])
            ensure(a.every(Number.isFinite), "invalid padding mesh");
          if (focus)
            ensure(
              point.array.every((v, j) => Math.abs(v - rest[j]) < 1e-6),
              "bench pose leaked",
            );
          Art.release(model);
          fits++;
        }
      }
      ensure(shapes.size === 4, "different harnesses used the same relief " + [skin, ...shapes]);
    }
    totals.padding = { fits, checks, animated, largest };
  }
  testPadding();
  function testBoots() {
    let models = 0,
      frames = 0,
      worst = 0,
      height = 0;
    const all = new Set();
    for (const skin of [0, 1, 2]) {
      const heights = new Set();
      for (let id = 0; id < 5; id++) {
        const s = Frost.initial(257);
        s.equip[3] = FrostArsenal.styled(s.equip[3], skin, 3, 2);
        s.equip[3].imprint.sole = id;
        for (const underside of [true, false]) {
          const v = Art.warrior(-1, -1, s.equip, true, s.tide, { part: 3, underside });
          const box = new T.Box3().setFromObject(v, true);
          const size = box.getSize(new T.Vector3());
          ensure(
            size.x > 1 && size.y > 0.6 && size.z > 0.7,
            "empty boot model " + [id, skin, underside, size.x, size.y, size.z],
          );
          models++;
          Art.release(v);
        }
        const actor = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
        models++;
        const { footsteps: gait, hitSurface, pose } = actor.userData;
        const boots = gait.soles.map(({ leg }) =>
          hitSurface.parts.filter(({ joint }) => {
            for (let j = joint; j; j = j.parent) if (j === leg.ankle) return true;
            return false;
          }),
        );
        const stamp = gait.soles[0].rim;
        all.add([...stamp].map((x) => Math.round(x * 1e4)).join(","));
        const base = stamp.reduce((v, n, i) => (i % 2 ? Math.min(v, n) : v), 0);
        heights.add(Math.round(-base * 1e4));
        const u = { ...unit };
        for (let i = 0; i <= 66; i++) {
          if (i < 24) {
            u.walk += 0.2;
            u.x += 0.023;
            u.z += 0.077;
          } else if (i === 24) {
            u.dash = 0.173;
          } else if (i < 36) {
            u.dash = Math.max(0, u.dash - 1 / 60);
            u.z += 0.287;
          } else if (i >= 40) {
            u.knockZ = -7.97 * Math.exp((-(i - 40) * FrostPhysics.drag) / 60);
            u.z += u.knockZ / 60;
          }
          pose(u, i / 60);
          actor.updateMatrixWorld(true);
          for (let j = 0; j < 2; j++) {
            const boot = boots[j],
              f = gait.state.feet[j];
            const y = Art.motion.support(boot) / actor.scale.y;
            height = Math.max(height, y);
            worst = Math.max(worst, Math.abs(y - f.clearance - 0.011));
            ensure(
              y > -0.001 && Math.abs(y - f.clearance - 0.011) < 0.003,
              "fitted sole detached " + [skin, id, i, j, y, f.clearance],
            );
          }
          frames++;
        }
        Art.release(actor);
      }
      ensure(heights.size >= 4, "identical reliefs " + [skin, ...heights]);
    }
    ensure(all.size === 15, "same contact profiles " + all.size);
    totals.soles = { models, frames, profiles: all.size, worst, height };
  }
  testBoots();
  async function testTreads() {
    const rate = 44100;
    const ctx = new OfflineAudioContext(2, rate, rate);
    const music = FrostMusic.create(ctx);
    music.fitting(2, "deck");
    const audio = await ctx.startRendering();
    const power = (a, b) =>
      [0, 1].map((i) =>
        audio
          .getChannelData(i)
          .subarray(a * rate, b * rate)
          .reduce((s, p) => s + p * p, 0),
      );
    const pan = [
      [0, 0.23],
      [0.297, 0.53],
      [0.579, 0.99],
    ].map(([a, b]) => {
      const [left, right] = power(a, b);
      ensure(left + right > 0.001, "silent step " + a);
      return left / right;
    });
    ensure(pan[0] > 1.9 && pan[1] < 0.53 && pan[2] > 1.6, "sole audition out of order " + pan);
    const v = {
      scene: new T.Scene(),
      camera: new T.PerspectiveCamera(52, 1, 0.02, 100),
      t: 0,
      feedback: true,
      game: { h: { x: 0, z: 0 }, s: Frost.initial(21), zone: 2 },
    };
    const batch = FrostFX.treads.create(v),
      geometry = batch.mesh.geometry;
    const state = { steps: 1, feet: [{ d: 1, kind: "plant", strike: 1, stampX: 8, stampZ: 0, heading: 0 }] };
    const actor = { userData: { footsteps: { state } }, scale: { y: 1 } };
    const log = [];
    v.footSound = (o) => log.push([o.material, o.sole]);
    const patterns = new Set();
    for (let sole = 0; sole < 5; sole++) {
      v.game.s.equip[3].imprint = { sole };
      state.steps++;
      state.feet[0].stampZ = sole;
      batch.contact(actor, true);
      batch.contact(actor, true);
      const proof = document.createElement("canvas");
      proof.width = proof.height = 128;
      FrostFX.treads.sample(proof, sole);
      patterns.add(proof.toDataURL());
      v.t += 0.115;
    }
    ensure(
      patterns.size === 5 && log.length === 5 && log.every(([m, j], i) => m === "snow" && i === j),
      "mismatched sole " + [patterns.size, ...log],
    );
    batch.update();
    const uv = geometry.attributes.uv;
    const stamps = [];
    for (let i = 0; i < geometry.drawRange.count / 6; i++) {
      const u = uv.getX(i * 4),
        t = uv.getY(i * 4);
      if (u < 0.5 && t > 0.5) stamps.push(Math.floor(u * 6) + Math.floor((1 - t) * 4) * 3);
    }
    ensure(stamps.join() === "0,0,1,1,2,2,3,3,4,4", "redressed previous prints " + stamps);
    v.t += 7;
    batch.update();
    ensure(!batch.mesh.visible, "stale sole marks");
    Art.release(v.scene);
    totals.fitting = { pan, patterns: patterns.size, stamps };
  }
  await testTreads();

  function testWetSteps() {
    const floor = new T.Mesh(new T.PlaneGeometry(96, 96), new T.MeshStandardMaterial());
    const paving = Art.paving.attach(floor);
    const input = { uniforms: {}, fragmentShader: "#include <opaque_fragment>" };
    floor.material.onBeforeCompile(input);
    const rain = paving.rain();
    const marks = input.uniforms.soleWaves.value;
    const heard = [],
      scars = [];
    const v = {
      scene: new T.Scene(),
      camera: new T.PerspectiveCamera(52, 1, 0.02, 100),
      t: 4,
      feedback: 1,
      paving,
      fx: [],
      footSound: (o) => heard.push(o),
      timed: (o) => {
        scars.push(o);
        v.scene.add(o);
      },
      game: { h: { x: 0, z: 0 }, s: Frost.initial(79), zone: 0 },
    };
    const batch = FrostFX.treads.create(v);
    const f = { d: 1, kind: "plant", strike: 0.9, stampX: 0, stampZ: 0.1, heading: 0.7 };
    const state = { feet: [f], steps: 1 };
    const actor = (v.hero = { userData: { footsteps: { state } }, scale: { y: 1 } });
    const press = (expected) => {
      batch.contact(actor, true);
      batch.contact(actor, true);
      ensure(heard.length === expected && heard.at(-1).film > 0.69, "wet foley " + expected);
      ensure(heard.at(-1).material !== "water", "puddle changed foot traction");
      v.t += 0.032;
      batch.update();
      const geo = batch.mesh.geometry;
      const quads = geo.drawRange.count / 6;
      ensure(batch.mesh.visible && quads > 0 && quads <= 256, "missing or unbounded splash");
      ensure(geo.attributes.position.array.subarray(0, quads * 12).every(Number.isFinite), "invalid droplet");
      return quads;
    };
    const plant = press(1);
    ensure(marks[0].y === -0.1 && marks[0].z === 4 && marks[1].w === 0, "stamp detached from rain grid");
    const fall = marks[0].w;
    f.scuff = { id: 55, x: 0, z: 0.1, dx: 0.147, dz: 0, speed: 5 };
    press(2);
    const skid = marks[1].w;
    ensure(skid > 0 && skid < fall && heard[1].scrape, "slip as hard as heel strike");
    f.scuff = { ...f.scuff, dx: 0.21 };
    press(2);
    ensure(marks[0].z === 4, "one slide restarted the wave");
    batch.strike({
      ground: heard[0].material,
      x: 0,
      z: 0.1,
      angle: 0,
      point: { arm: 2 },
      soft: true,
      force: 1.19,
    });
    const strike = marks[0].w;
    ensure(scars[0].position.z === 0.1 && strike > fall, "heavy gouge lost splash");
    v.t += 9;
    batch.update();
    ensure(!batch.mesh.visible, "splash still active after draining");
    const before = JSON.stringify(marks);
    v.feedback = 0;
    state.steps++;
    f.scuff = null;
    const muted = press(3);
    ensure(plant > muted + 10 && before === JSON.stringify(marks), "spray in reduced mode");
    Art.release(v.scene);
    rain.material.dispose();
    rain.geometry.dispose();
    floor.material.dispose();
    floor.geometry.dispose();
    totals.wet = { plant, muted, skid, fall, strike };
  }
  testWetSteps();

  function testWeights() {
    // Inspect both the forge turntable and the moving field mesh. Each
    // detent must have actual metal there, on both limbs / both knives.
    const point = new T.Vector3(),
      offset = new T.Vector3();
    let pins = 0,
      poses = 0,
      models = 0,
      worst = 0,
      ground = Infinity;
    for (let id = 0; id < 7; id++)
      for (let n = 0; n < 5; n++) {
        const s = Frost.initial(81);
        s.equip[0] = FrostArsenal.styled(s.equip[0], id, 4, 2);
        Object.assign(s.equip[0].imprint, { weight: n, holes: 3, stones: [0, 1, 2] });
        const b = FrostArsenal.balance(id, n);
        for (const studio of [true, false]) {
          const actor = Art.warrior(-1, -1, s.equip, studio, s.tide, studio ? { part: 0 } : {});
          models++;
          const parts = [];
          actor.traverse((o) => {
            for (const origin of o.userData.ballast || []) {
              ensure(Math.abs(Math.abs(origin[1]) - Math.abs(b.y)) < 1e-6, "wrong detent");
              let near = Infinity;
              offset.fromArray(origin);
              for (const item of actor.userData.hitSurface.parts) {
                if (item.joint !== o) continue;
                for (let i = 0; i < item.p.length; i += 3)
                  near = Math.min(near, point.fromArray(item.p, i).distanceTo(offset));
              }
              worst = Math.max(worst, near);
              ensure(near < 0.139, "pin missing metal " + [id, n, studio, near]);
              parts.push({ o, origin });
              pins++;
            }
          });
          ensure(
            parts.length === (id === 3 || id === 6 ? 2 : 1),
            "missing paired sliders " + [id, n, studio, parts.length],
          );
          if (!studio) {
            const g = new Frost.World(
              s,
              () => {},
              () => 0.5,
            );
            s.wins.fill(1);
            FrostFencing.practice(g, 0, 0);
            g.intro = 0;
            scene.add(actor);
            g.use(0);
            for (let i = 0; i < 29; i++) {
              const sample = FrostFencing.pose(g);
              actor.userData.pose(sample, 1 + g.time, g);
              actor.updateMatrixWorld(true);
              for (const { o, origin } of parts) {
                point.fromArray(origin).applyMatrix4(o.matrixWorld);
                ground = Math.min(ground, point.y);
                ensure(
                  Number.isFinite(point.length()) && point.y > 0.001 && point.y < 6.3,
                  "unseated mass " + [id, n, i, point.y],
                );
              }
              poses++;
              g.step(g.cooldown(0) / 28);
            }
          }
          Art.release(actor);
        }
      }
    ensure(models === 70 && pins === 90 && poses === 1015, "missing weight coverage");
    totals.weights = { models, pins, poses, worst, ground };
  }
  testWeights();

  function testCoverage() {
    const prior = Art.software,
      quality = Art.detail;
    Art.configure(true);
    Art.detail = "fast";
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(0.75);
    renderer.setSize(562, 371, false);
    const camera = new T.OrthographicCamera(-6.1, 6.1, 4, -4, 0.01, 80);
    const stage = new T.Scene();
    stage.add(new T.HemisphereLight(0xf7f3da, 0x8892d4, 1.18));
    const key = new T.DirectionalLight(0xfce6ca, 1.21);
    key.position.set(-1.736, 4.69, 1.349);
    stage.add(key);
    const s = Frost.initial(1);
    const make = (id, zone) => Art.contours.actor(() => Art.warrior(id, zone, id < 0 ? s.equip : [], false));
    const actors = [make(-1, -1), make(0, 1), make(1, 0), make(0, 2)];
    stage.add(...actors);
    const view = {
      scene: stage,
      gl: renderer,
      hero: actors[0],
      units: new Map(actors.slice(1).map((a, i) => [i, a])),
    };
    const ctx = renderer.getContext();
    const measure = () => {
      const { drawingBufferWidth: w, drawingBufferHeight: h } = ctx;
      const out = new Uint8Array(w * h * 4);
      ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, out);
      return out;
    };
    let before = 0,
      after = 0,
      differences = 0,
      worst = 0,
      lit = 0,
      rounds = 0;
    const temporary = new Set();
    let checking = false;
    const drawScene = renderer.render;
    renderer.render = function (scene, viewCamera) {
      if (checking)
        for (const actor of actors) {
          const { draw, geom } = actor.userData.hitSurface;
          if (draw.geometry !== geom && !temporary.has(draw.geometry)) {
            const current = draw.geometry;
            temporary.add(current);
            current.addEventListener("dispose", () => temporary.delete(current));
          }
        }
      drawScene.call(this, scene, viewCamera);
    };
    const compare = () => {
      renderer.render(stage, camera);
      const reference = measure(),
        original = renderer.info.render.triangles;
      const shapes = actors.map((a) => a.userData.hitSurface.draw.geometry);
      checking = true;
      Art.coverage.render(view, camera);
      checking = false;
      const actual = measure(),
        covered = renderer.info.render.triangles;
      for (let i = 0; i < actual.length; i++) {
        const diff = Math.abs(actual[i] - reference[i]);
        if (diff) {
          differences++;
          worst = Math.max(worst, diff);
        }
        if (i % 4 === 3 && actual[i]) lit++;
      }
      ensure(
        actors.every((a, i) => a.userData.hitSurface.draw.geometry === shapes[i]),
        "raster changed the hit topology",
      );
      before += original;
      after += covered;
      rounds++;
    };
    for (let i = 0; i < 20; i++) {
      const age = i * 0.087;
      Art.detail = i < 12 ? "fast" : "auto";
      for (let j = 0; j < actors.length; j++) {
        const u = {
          ...unit,
          x: (j - 1.5) * 1.59 + 0.172 * Math.sin(age * 3),
          z: 0.421 * Math.sin(age * 3.17 + j),
          angle: (i + j) * 0.46,
          walk: 7 * age,
          swing: i % 6 < 4 ? 0.32 - 0.083 * (i % 6) : 0,
          combo: i % 3,
          flash: i % 5 === 0 ? 0.11 : 0,
        };
        if (j === 3) u.buckler = FrostBulwark.create(2, true);
        actors[j].userData.pose(u, age);
      }
      camera.position.set(Math.sin(age) * 9.2, 6.813, Math.cos(age) * 10.3);
      camera.lookAt(0, 1.278, 0);
      camera.zoom = [0.73, 1, 1.37, 2.007][i % 4];
      camera.updateProjectionMatrix();
      compare();
    }
    // The same render can be interrupted by a lost context. Always restore
    // draw geometry so the next full-resolution portrait remains valid.
    const original = view.hero.userData.hitSurface.draw.geometry;
    const draw = renderer.render;
    renderer.render = () => {
      throw Error("test reset");
    };
    let caught = false;
    try {
      Art.coverage.render(view, camera);
    } catch (e) {
      caught = e.message === "test reset";
    } finally {
      renderer.render = draw;
    }
    ensure(caught && view.hero.userData.hitSurface.draw.geometry === original, "reset left a partial mesh");
    const allocated = temporary.size;
    for (const actor of actors) Art.release(actor);
    ensure(
      allocated === 4 && temporary.size === 0,
      "coverage buffers were not released: " + [allocated, temporary.size],
    );
    const alive = renderer.info.memory.geometries;
    renderer.dispose();
    Art.configure(prior);
    Art.detail = quality;
    // A shared THREE.Sprite quad may stay alive for the renderer lifetime.
    ensure(
      rounds === 20 && lit > 15000 && after < before * 0.77 && differences === 0 && alive <= 1,
      "incorrect visibility pass " + [rounds, lit, after, before, differences, worst, alive],
    );
    totals.coverage = { rounds, before, after, differences, worst, lit, allocated, alive };
  }
  testCoverage();
  function testFreight() {
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.55,
    );
    FrostFencing.practice(g, 0, 5);
    const q = FrostCrates.stacks(g)[0];
    const tray = new T.Group();
    const ticks = [];
    const view = {
      game: g,
      t: 0,
      gl,
      pc: { numbers: 2 },
      quality: "fine",
      timed(o, life, tick) {
        ticks.push({ o, life, tick });
        tray.add(o);
      },
    };
    const panel = (view.freight = Art.freight(view));
    tray.add(panel);
    const art = panel.userData;
    const subject = panel.children[0];
    const aim = new T.Raycaster();
    let shots = 0,
      touches = 0,
      worst = 0;
    const up = new T.Vector3(0, 1, 0);
    const v = new T.Vector3(),
      reference = new T.Vector3();
    const grip = new T.Quaternion();
    for (let i = 0; i < 48; i++) {
      const angle = (i * Math.PI) / 24;
      const to = new T.Vector3(q.x, 0.967 + 0.237 * (i % 4), q.z);
      const from = to.clone().add(new T.Vector3(2.673 * Math.sin(angle), 0, 2.673 * Math.cos(angle)));
      const p = FrostPhysics.obstacle(g, from, to);
      ensure(p?.crate === q, "cargo obstacle " + i);
      Object.assign(p, { y: to.y, angle, block: true });
      const h = FrostFX.surface.fixture(view, p);
      ensure(h.facet, "timber face " + i);
      const d = from.distanceTo(new T.Vector3(h.x, h.y, h.z));
      aim.set(from, to.clone().sub(from).normalize());
      ensure(art.pick(aim, d + 0.002, 0, 0) === q && !art.pick(aim, d - 0.002, 0, 0), "nearest strike " + i);
      touches++;
      if (i % 12 === 0) {
        const mark = {
          x: p.x - q.x,
          y: p.y,
          z: p.z - q.z,
          n: 19,
          arm: 3,
          yaw: angle + Math.PI,
          face: angle,
          rank: i / 12,
        };
        art.impact({ q, mark, hp: 81, drive: 1 });
        const pin = subject.children.at(-1);
        ensure(pin.userData.shaft, "arrow " + i);
        subject.updateWorldMatrix(true, true);
        const off = subject.worldToLocal(new T.Vector3(h.x, h.y, h.z));
        for (const time of [0, 0.017, 0.131, 0.351, 0.77]) {
          art.advance(time, g.h);
          const expected = subject.localToWorld(reference.copy(off));
          worst = Math.max(worst, pin.getWorldPosition(v).distanceTo(expected));
          ensure(
            v.copy(up).applyQuaternion(pin.getWorldQuaternion(grip)).dot(from.clone().sub(to).normalize()) >
              0.934,
            "pin direction " + i,
          );
        }
        shots++;
      }
    }
    ensure(worst < 0.00001, "pin drift " + worst);
    q.hp = 0;
    art.impact({
      q,
      mark: { x: 0, y: 1.27, z: q.d, n: 54, arm: 2, yaw: Math.PI, face: 0, rank: 4, heavy: true },
      drive: 1.012,
      hp: 0,
    });
    ensure(panel.children.length === 0 && !art.pick(aim, Infinity, 0, 0), "invisible unbroken wood");
    ensure(ticks.length === 22, "18 pieces plus 4 pins, got " + ticks.length);
    const floor = new T.Box3();
    let lowest = 1,
      extent = 0;
    for (const f of ticks) {
      const body = f.o.children[0];
      for (let i = 1; i <= 42; i++) {
        f.tick(i / 42);
        body.updateWorldMatrix(true, true);
        floor.setFromObject(body, true);
        lowest = Math.min(lowest, floor.min.y);
        floor.getCenter(v);
        extent = Math.max(extent, Math.hypot(v.x - q.x, v.z - q.z));
        ensure(Number.isFinite(v.x + v.y + v.z), "nonfinite cargo");
      }
    }
    Art.release(tray);
    ensure(lowest > -0.065 && extent > 1.2 && extent < 8.1, "floor / extent " + [lowest, extent]);
    totals.freight = { touches, shots, worst, pieces: ticks.length, lowest, extent };
  }
  testFreight();
  function testRicochet() {
    const effects = [],
      root = new T.Group();
    const g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.8,
    );
    FrostArsenal.refit(g, 0, 3, 1);
    ensure(FrostFencing.practice(g, 0, 5, false, true), "range access");
    const view = {
      game: g,
      gl,
      quality: "fine",
      fx: effects,
      monuments: Art.buttress(g),
      timed(o, life, tick) {
        effects.push({ o, life, tick });
        root.add(o);
      },
    };
    root.add(view.monuments);
    let shots = 0,
      maxOffset = 0,
      pointCount = 0;
    const { x, z, d } = FrostRicochet.board;
    const box = new T.Box3();
    let lowest = 1;
    for (const i of [-1, 0, 1]) {
      const h = { x: x + i * 0.876, z: z + 1.27 };
      const start = FrostPhysics.obstacle(g, h, { x: h.x, z }, 0.067);
      const p = { ...start, y: 1.041, block: true, angle: 0, speed: 27.4, dot: 1, split: i !== 1 };
      const q = FrostFX.surface.fixture(view, p);
      ensure(q.facet && q.z > z, "panel side " + [i, p.material, q.facet, q.z]);
      maxOffset = Math.max(maxOffset, Math.abs(q.z - z - d));
      const n = effects.length;
      FrostFX.bank.event(view, "arrowFall", p);
      ensure(effects.length === n + (p.split ? 2 : 1), "missing broken shaft");
      shots++;
    }
    for (const f of effects) {
      ensure(f.o.userData.shaft, "shaft not collectible");
      const body = f.o.children[0];
      for (let i = 1; i <= 56; i++) {
        f.tick(i / 56);
        body.updateWorldMatrix(true, true);
        box.setFromObject(body, true);
        lowest = Math.min(lowest, box.min.y);
        ensure(box.min.z > z + d - 0.044, "split arrow went through plate " + [i, box.min.z, z + d]);
        pointCount++;
      }
    }
    ensure(lowest > -0.02 && maxOffset < 0.052, "panel detachment " + [lowest, maxOffset]);
    totals.bank = { shots, maxOffset, pointCount, lowest };
    Art.release(root);
  }
  testRicochet();
  function testFasteners() {
    let count = 0,
      samples = 0,
      sag = 0,
      remaining = 0;
    for (let zone = 0; zone < 3; zone++)
      for (const [kind, extra] of [
        [0, {}],
        [1, {}],
        [2, {}],
        [0, { elite: 1 }],
      ]) {
        const guard = Art.contours.actor(() => Art.warrior(kind, zone, [], false, null, extra));
        const data = guard.userData;
        count++;
        const pose = (state = {}) => {
          data.pose({ ...unit, kind, ...extra, ...state }, 0.618);
          guard.updateMatrixWorld(true);
        };
        const plate = (i) => data.plates.get(i).node;
        pose();
        const rest = [-1, 0, 1].map((i) => plate(i).matrixWorld.clone());
        for (const side of [-1, 1, 0]) {
          let drop = 0;
          for (const wear of [1, 20, 42, 76, 99]) {
            const cells = [0, 0, 0];
            cells[side + 1] = wear;
            pose({ fasteners: cells, dents: side ? 0 : 2, firstBreak: -1 });
            const joint = plate(side);
            ensure(
              joint.visible && joint.position.y < -drop,
              "loose guard should slip " + [zone, kind, side, wear],
            );
            drop = -joint.position.y;
            ensure(joint.position.z > 0.045 && joint.position.z < 0.09, "loose plate floated off");
            if (side) ensure(plate(-side).matrixWorld.equals(rest[1 - side]), "other fastening slipped");
            const hit = strike(side || 1);
            hit.hit.wear = { part: side };
            pose({ fasteners: cells, dents: side ? 0 : 2, firstBreak: -1, reaction: hit });
            ensure(joint.matrixWorld.elements.every(Number.isFinite), "unusable plate matrix");
            ensure(joint.position.z > 0.045, "no local rocking");
            samples++;
          }
          sag = Math.max(sag, drop);
          pose({ dents: side ? 1 : 3, firstBreak: side || 1 });
          ensure(!plate(side).visible && plate(side).scale.x < 0.001, "detached plate reappeared");
          pose();
          for (const i of [-1, 0, 1]) {
            ensure(
              plate(i).visible && plate(i).matrixWorld.equals(rest[i + 1]),
              "practice plate transform not reset",
            );
            remaining++;
          }
        }
        Art.release(guard);
      }
    totals.fasteners = { actors: count, samples, sag, restored: remaining };
  }
  testFasteners();
  function testLimbShock() {
    let tests = 0,
      grips = 0,
      handMax = 0,
      turnMax = 0,
      plateMax = 0,
      staffCorrections = 0,
      minHeight = Infinity;
    const make = (part) => {
      const u = { ...unit };
      FrostLimbs.strike(u, {
        local: part,
        yaw: -part,
        point: { angle: 0, push: Math.PI, vertical: 0, speed: 1.22, elastic: 0.327, mass: 1 },
      });
      return u;
    };
    const pose = (actor, u) => {
      actor.userData.pose(u, 0.488);
      actor.updateMatrixWorld(true);
    };
    const point = (o) => o.getWorldPosition(new T.Vector3());
    const grab = (o) => [o.parent.parent, o.parent, o].map((j) => j.quaternion.clone());
    const delta = (a, b) => a.map((q, i) => q.angleTo(b[i]));
    function check(weapon, shield) {
      const lower = weapon.parent;
      const fist = lower.children.find((c) => c !== weapon && Math.abs(c.position.y + 0.428) < 1e-4);
      ensure(fist && fist.quaternion.angleTo(weapon.quaternion) < 1e-5, "shock moved grip away from hand");
      const hold = new T.Vector3(0, 0, shield ? Art.craft.gripDepth : 0)
        .applyQuaternion(weapon.quaternion)
        .add(fist.position);
      ensure(hold.distanceTo(weapon.position) < 1e-5, "shock separated fist from hilt");
      ensure(point(weapon).y > 0.14, "weapon grip below ground");
      grips++;
    }
    for (const kind of [0, 1, 2]) {
      const enemy = Art.contours.actor(() => Art.warrior(kind, 1, [], false, null, { elite: 0 }));
      const { hilt, guardPlate } = enemy.userData;
      const base = { ...unit, kind };
      pose(enemy, base);
      const q = grab(hilt);
      const o = guardPlate && grab(guardPlate);
      const wrist = point(hilt);
      for (const sign of [-1, 0, 1]) {
        const u = { ...make(sign), kind };
        let last = 0;
        for (const t of [0, 0.014, 0.032, 0.052, 0.076, 0.092, 0.183, 0.278, 0.56, 0.73]) {
          FrostLimbs.step(u, t - last);
          last = t;
          pose(enemy, u);
          const a = delta(q, grab(hilt));
          const height = Art.motion.support(hilt.parent.userData.sole);
          minHeight = Math.min(minHeight, height);
          ensure(height >= 0.002, "rim below ground " + [kind, sign, t, height]);
          const foot = kind === 1 && height < 0.055;
          if (foot) staffCorrections++;
          const b = guardPlate && delta(o, grab(guardPlate));
          const reach = wrist.distanceTo(point(hilt));
          ensure(
            a.every((v) => Number.isFinite(v) && v < 0.81),
            "unsafe joint angle " + [kind, sign, t, a],
          );
          if (t === 0 || t === 0.73) ensure(reach < 1e-6, "shock never settled " + [kind, reach]);
          if (t === 0.014 && sign === -1) {
            ensure(
              a[0] > 0.085 && (a[1] < 1e-6 || foot) && a[2] < 1e-6,
              "wrist moved before shoulder " + [kind, a],
            );
            if (b) ensure(Math.max(...b) < 1e-6, "opposite side synced");
          }
          if (t === 0.032 && sign === -1)
            ensure((a[1] > 0.07 || foot) && a[2] < 1e-6, "elbow did not lead wrist " + a);
          if (t === 0.076 && sign === -1) ensure(a[2] > 0.09, "no hand response " + a);
          if (t === 0.032 && sign === 1 && b)
            ensure(b[0] > 0.06 && b[0] > a[0] * 3, "shield shoulder did not react");
          handMax = Math.max(handMax, reach);
          turnMax = Math.max(turnMax, ...a);
          if (b) plateMax = Math.max(plateMax, ...b);
          check(hilt, false);
          if (guardPlate) check(guardPlate, true);
          const repeat = grab(hilt);
          pose(enemy, u);
          ensure(
            delta(repeat, grab(hilt)).every((v) => v < 1e-6),
            "stale joint",
          );
          tests++;
        }
      }
      Art.release(enemy);
    }
    ensure(handMax > 0.11 && turnMax > 0.19 && plateMax > 0.09, "missing shock");
    totals.limbs = { tests, grips, handMax, turnMax, plateMax, staffCorrections, minHeight };
  }
  testLimbShock();
  function testHeldLimbs() {
    let count = 0,
      free = 0,
      locked = 0;
    for (let id = 0; id < 7; id++) {
      const s = Frost.initial(213);
      s.equip[0] = FrostArsenal.styled(s.equip[0], id, 2, 1);
      const actor = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
      const data = actor.userData;
      const pose = (u) => {
        data.pose(u, 0.42);
        actor.updateMatrixWorld(true);
        const parts = [data.hilt, data.buckler];
        return parts.map((weapon) => {
          const upper = weapon.parent.parent;
          return [upper, weapon.parent, weapon].map((j) => j.quaternion.clone());
        });
      };
      const same = (a, b) => a.every((q, i) => q.angleTo(b[i]) < 1e-5);
      for (const active of [false, true]) {
        const g = new Frost.World(
          s,
          () => {},
          () => 0.45,
        );
        ensure(FrostFencing.practice(g, 0, 0), "shield range");
        g.intro = 0;
        if (active) {
          if (id < 3) ensure(FrostFencing.guard(g), "blocking");
          else if (id !== 3 && id !== 5) g.use(0, g.enemies[0]);
        }
        const u = { ...FrostFencing.pose(g) };
        const ref = pose(u);
        for (const part of [1, -1]) {
          u.shocks = null;
          FrostLimbs.strike(u, {
            local: part,
            yaw: -part,
            point: {
              angle: 0,
              push: Math.PI - 0.12,
              vertical: -0.267,
              speed: 1.61,
              elastic: 0.242,
              mass: 1.32,
            },
          });
          FrostLimbs.step(u, 0.087);
          const hit = pose(u);
          const guards = hit.map((a, i) => same(a, ref[i]));
          if (id === 3 || id === 5) {
            ensure(guards.every(Boolean), "two-hand support drift " + [id, active, part]);
            locked += 2;
          } else if (active && id < 3) {
            ensure(guards[1], "guard rotated off grip " + [id, active, part]);
            locked++;
          } else if (!active) {
            ensure(!guards[part === 1 ? 1 : 0], "no recoil in free hand " + [id, active, part]);
            free++;
          }
          FrostLimbs.step(u, 1);
          ensure(
            pose(u).every((a, i) => same(a, ref[i])),
            "grip stayed bent " + [id, active, part],
          );
          count++;
        }
      }
      Art.release(actor);
    }
    totals.heldShocks = { count, locked, free };
  }
  testHeldLimbs();
  function testWildShock() {
    const changes = [];
    const models = [
      ...[1, 2, 3].map((id) => () => Art.creature(id)),
      ...[0, 1, 2].map((id) => () => Art.carapace(id)),
      ...[0, 1, 2, 3, 4, 5].map((id) => () => Art.hollow(id)),
      () => Art.drake(),
      () => Art.keeper(),
      ...[0, 1].map((id) => () => Art.reefHunter(id, false, 3)),
      ...[2, 3, 4].map((id) => () => Art.leviathan(id, false, 3)),
    ];
    for (const [i, build] of models.entries()) {
      const actor = Art.contours.actor(build);
      const data = actor.userData;
      const u = { ...unit };
      const pose = () => {
        data.pose(u, 0.83);
        return data.hitSurface.geom.attributes.position.array;
      };
      const rest = pose().slice();
      const changed = (buf) => {
        let count = 0;
        for (let j = 0; j < buf.length; j++) {
          ensure(Number.isFinite(buf[j]), "non-finite shock displacement " + i);
          if (Math.abs(rest[j] - buf[j]) > 0.004) count++;
        }
        return count / rest.length;
      };
      FrostLimbs.strike(u, {
        local: -1,
        yaw: 1,
        point: { angle: 0, push: Math.PI - 0.23, vertical: -0.3, speed: 1.481, elastic: 0.257, mass: 1.397 },
      });
      ensure(!changed(pose()), "pre-emptive flinch " + i);
      FrostLimbs.step(u, 0.083);
      const bent = pose().slice();
      const amount = changed(bent);
      ensure(amount > 0.001, "no distinct flinch " + [i, amount]);
      changes.push(+amount.toFixed(4));
      const repeat = pose();
      for (let j = 0; j < repeat.length; j++)
        ensure(Math.abs(repeat[j] - bent[j]) < 1e-5, "render accumulates shock " + i);
      FrostLimbs.step(u, 1);
      ensure(!changed(pose()), "stale flinch " + i);
      Art.release(actor);
    }
    totals.wildShocks = changes;
  }
  testWildShock();
  function testWindlass() {
    const B = FrostBastion,
      Y = B.winch,
      Q = B.quarrel;
    const v = () => new T.Vector3();
    const check = (d, t, tip) => {
      ensure(Number.isFinite(d) && d < t, tip + " " + d);
      return d;
    };
    const stats = { releases: 0, strokes: 0, cycles: 0, posts: 0, peakCord: 0, peakEye: 0 };
    for (const load of [0, 1, 2]) {
      const body = Art.battery(0, 4, load);
      const arm = body.userData.carriage.userData.windlass;
      const duration = B.engines[0].period;
      const sx = -6.25,
        sz = B.line + B.setback;
      body.position.set(sx, 0, sz);
      for (const [yaw, range, y] of [
        [-2.56, 3.031, 0.78],
        [1.225, 8.621, 1.651],
        [2.671, 13.569, 0.527],
      ]) {
        const goal = { x: sx + Math.sin(yaw) * range, y, z: sz + Math.cos(yaw) * range, hp: 10000 };
        const aim = Y.aim(sx, sz, goal, load);
        const { angle, pitch } = aim;
        const owner = {
          x: sx,
          z: B.line,
          ammo: load,
          clock: 0,
          angle,
          pitch,
          tier: 4,
          flash: 0.163,
          kick: 0,
        };
        const g = { siege: { salvo: Y.data() }, enemies: [] };
        const p = Q.loose(g.siege, owner, goal, 130, aim, 13.6);
        const flying = FrostFX.barrage.shot(p),
          orb = flying.userData.orb;
        const read = (t, cocked = false) => {
          owner.kick = cocked ? 0 : Math.max(0, 0.28 - t);
          owner.clock = cocked ? 0 : Math.max(0, duration - t);
          body.userData.advance(t, owner);
          body.updateMatrixWorld(true);
          flying.userData.advance({ camera: eye });
          flying.updateMatrixWorld(true);
        };
        read(0, true);
        check(arm.shaft.getWorldPosition(v()).distanceTo(orb.position), 0.000001, "muzzle transfer");
        check(
          arm.shaft.getWorldQuaternion(new T.Quaternion()).angleTo(orb.quaternion),
          0.000001,
          "initial roll",
        );
        stats.releases++;
        const nock = v();
        for (let j = 0; j <= 80; j++) {
          const t = (aim.release * j) / 80;
          if (j) Q.advance(g, p, aim.release / 80);
          read(t);
          nock.set(0, 0, -Y.length).applyMatrix4(orb.matrixWorld);
          for (const a of arm.arms) {
            const armEnd = a.eye.getWorldPosition(v());
            const start = a.string.getWorldPosition(v());
            stats.peakEye = Math.max(
              stats.peakEye,
              check(start.distanceTo(armEnd), 1e-6, "eye leaves laminated arm"),
            );
            const end = v().set(0, 1, 0).applyMatrix4(a.string.matrixWorld);
            stats.peakCord = Math.max(
              stats.peakCord,
              check(end.distanceTo(nock), 0.00023, "serving leaves heavy bolt"),
            );
          }
          ensure(!arm.shaft.visible, "loaded bolt duplicated in flight");
          stats.strokes++;
        }
        let flight = aim.release;
        for (let j = 0; j < 181; j++) {
          const t = aim.release + ((duration - aim.release) * j) / 180;
          if (t > flight && t < p.life) {
            Q.advance(g, p, t - flight);
            flight = t;
          }
          read(t);
          if (t < p.life) {
            check(orb.position.distanceTo(v().set(p.x, p.y, p.z)), 1e-6, "flight trail leads tip");
            check(
              v()
                .set(0, 0, 1)
                .applyQuaternion(orb.quaternion)
                .distanceTo(v().set(p.vx, p.vy, p.vz).normalize()),
              1e-6,
              "shaft tangent",
            );
          }
          for (const a of arm.arms) {
            const start = a.string.getWorldPosition(v()),
              end = v().set(0, 1, 0).applyMatrix4(a.string.matrixWorld);
            check(start.distanceTo(a.eye.getWorldPosition(v())), 1e-6, "detached hook in reload");
            check(Math.abs(end.distanceTo(start) - Y.sideLength), 1e-6, "working cable stretched");
            if (t > duration * 0.88)
              check(
                end.distanceTo(nock.set(0, 0, -Y.length).applyMatrix4(arm.shaft.matrixWorld)),
                1e-6,
                "reloaded latch",
              );
          }
          stats.cycles++;
        }
        ensure(arm.shaft.visible, "failed to deposit a new bolt");
        Art.release(flying);
      }
      Art.release(body);
    }
    for (const kind of [0, 1, 2]) {
      const actor = Art.carapace(kind);
      const e = { x: 0, z: 0, angle: 0, kind, hp: 1000, carapace: true, walk: 0 };
      actor.userData.pose(e, 0);
      const point = { x: 0, y: [0.62, 0.83, 1.53][kind], z: 0.451 };
      const face = FrostFX.surface.find(
        actor,
        { ...point, normal: Math.PI, exact: true, pad: 1.5, vertical: 0 },
        null,
        true,
        true,
      );
      ensure(face, "missing carapace material");
      Art.carapace.seat(point, face);
      const hit = { ...point, spot: point, dir: { x: 0, y: -0.187, z: -1 }, angle: Math.PI, load: 2 };
      const line = {
        age: 0,
        impact: hit,
        bx: 0,
        bz: 0,
        dx: 0,
        dz: -1,
        tension: 0,
        posts: [
          { x: 1, z: -0.47 },
          { x: -1, z: -0.47 },
        ],
      };
      const rig = Art.mooring(actor, line);
      for (let j = 0; j <= 64; j++) {
        const t = j / 64;
        line.age = t;
        line.tension = Math.min(1, t * 1.91);
        e.angle = 0.437 * Math.sin(3.17 * t);
        e.walk = 3.11 * t;
        e.z = t * 0.739;
        actor.userData.pose(e, t);
        rig.userData.advance(null);
        rig.updateMatrixWorld(true);
        const head = rig.userData.head;
        check(
          head.position.distanceTo(face.joint.localToWorld(face.local.clone())),
          0.00001,
          "anchor on moving shell",
        );
        for (const { point, finish, stake, links, sign } of rig.userData.anchors) {
          if (t > 0.087)
            check(stake.position.distanceTo(v().set(point.x, 0, point.z)), 1e-6, "post moved under load");
          let a = head.userData.stem.localToWorld(v().set(0.122 * sign, 0, -0.43));
          for (const link of links) {
            check(link.position.distanceTo(a), 1e-6, "broken link");
            a = v().set(0, 1, 0).applyMatrix4(link.matrixWorld);
          }
          check(finish.distanceTo(a), 1e-6, "rope leaves stake");
          stats.posts++;
        }
      }
      Art.release(actor);
      Art.release(rig);
    }
    totals.windlass = stats;
  }
  testWindlass();
  function testPier() {
    const counts = { steps: 0, wrapped: 0, actors: 0, peak: 0 };
    for (const [load, mode] of [
      [2, 0],
      [2, 2],
      [1, 0],
      [0, 1],
    ]) {
      const trial = FrostProof.throwBolt(load, 4, 100, mode),
        stage = Art.proving(trial);
      function sample(u, angle, focusId) {
        stage.userData.pose({ u, angle, focusId });
        stage.updateMatrixWorld(true);
        const out = [];
        for (const actor of stage.children) {
          const body = actor.userData.hitSurface;
          if (!body) continue;
          const arr = body.geom.attributes.position.array;
          for (let j = 0; j < arr.length; j += 151) out.push(arr[j]);
        }
        const s = trial.read(u);
        const { marks, missile, rig } = stage.userData;
        ensure(missile.visible === s.round.live, "displayed wrong flight frame");
        const mechanical = rig.userData.carriage.userData.windlass;
        out.push(mechanical.drum.rotation.x, mechanical.latch.rotation.x, mechanical.arms[0].limb.rotation.y);
        for (const m of marks) {
          ensure(m.spot && m.spot.joint, "trial failed to seat on a joint");
          if (!m.fixture) continue;
          if (!m.line) continue;
          ensure(m.fixture.visible === s.tied, "ghost mooring");
          if (!s.tied) continue;
          for (const a of m.fixture.userData.anchors) {
            for (const rope of a.links) out.push(...rope.position.toArray());
            const eye = a.links[4].position;
            const d = eye.distanceTo(a.loop);
            ensure(d < 0.0001, "cord jumps off sliding collar " + d);
            const top = Math.max(...a.links.slice(4).map((o) => o.position.y));
            if (top > Math.max(eye.y, a.finish.y) + 0.024) counts.wrapped++;
          }
        }
        ensure(out.length > 50 && out.every(Number.isFinite), "invalid trial shape");
        counts.steps++;
        return out;
      }
      const frames = [
        0, 0.122, 0.245, 0.367, 0.474, 0.541, 0.573, 0.594, 0.642, 0.714, 0.786, 0.85, 0.907, 0.939, 1,
      ];
      const take = frames.map((u) => sample(u, 2.16, 0));
      for (let i = frames.length - 1; i >= 0; i--) {
        const after = sample(frames[i], 1.246, 2);
        ensure(after.length === take[i].length, "stale pins after seeking");
        const miss = after.reduce((n, v, j) => Math.max(n, Math.abs(take[i][j] - v)), 0);
        counts.peak = Math.max(counts.peak, miss);
        ensure(miss < 0.0001, "stepping changes world pose " + [load, mode, frames[i], miss]);
      }
      Art.release(stage);
      counts.actors += trial.read(0).units.length;
    }
    ensure(counts.wrapped > 0, "no contact under a tether");
    totals.proof = counts;
  }
  testPier();
  gl.dispose();
  return { frames, totals };
}
async function main() {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 2000));
    });
    const bundle = fs
      .readFileSync(path.join(root, "index.html"), "utf8")
      .match(/<script src="[^"]+"><\/script>/g)
      .filter((s) => !s.includes("/play.js"))
      .join("");
    await p.route("**/*", (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file)
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset=utf-8><link rel="icon" href="data:,">' + bundle,
        });
      if (!files.includes(file)) return route.abort();
      return route.fulfill({ path: path.join(root, file) });
    });
    await p.goto("http://armour.invalid/");
    if (errors.length) throw Error(errors[0]);
    const { totals, frames } = await p.evaluate(render);
    if (errors.length) throw Error(errors[0]);
    for (const { name, data } of frames)
      fs.writeFileSync(path.join(out, name + ".png"), Buffer.from(data, "base64"));
    console.log("PASS character models and directional hit reactions", totals);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
