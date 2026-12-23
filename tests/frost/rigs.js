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
  for (const coast of [false, true, "wreck"]) {
    const deep = coast === "wreck";
    const labels = deep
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
      const model = deep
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
      name: deep ? "rigs-wreck" : coast ? "rigs-tide" : "rigs-forest",
      data: sheet.toDataURL().split(",")[1],
    });
  }
  // Strike the same guard with every weapon. Query the posed triangles
  // and bone transforms rather than judging a spark against a 2D bounding box.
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
      const p = hero.userData.hilt.localToWorld(
        id === 2 ? new T.Vector3(0.576, 1.285, 0) : new T.Vector3(0.571, 1.327, 0),
      );
      const difference = p.distanceTo(spot.world);
      ensure(difference < 0.028, "misaligned striking edge " + id + " by " + difference);
    }
    if (!fracture && id !== 4) {
      ensure(view.fx.length === 1, "missing impact mark " + id);
      const { o, tick } = view.fx[0];
      guard.userData.pose({ ...e, x: 0.42, z: 1.74, angle: 1.64 }, 0.41);
      tick(0.2);
      o.updateMatrixWorld(true);
      ensure(o.matrixWorld.equals(spot.joint.matrixWorld), "floating contact mark " + id);
      if (id === 3) ensure(o.children[0].position.distanceTo(spot.local) < 0.0001, "detached projectile");
      for (const f of view.fx) Art.release(f.o);
    }
    Art.release(hero);
    Art.release(guard);
  }
  for (let i = 0; i < 7; i++) contactPass(i, false);
  contactPass(1, true);
  contactPass(2, true);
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
