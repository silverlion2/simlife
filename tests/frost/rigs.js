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
  const items = Frost.initial(0).equip;
  for (let i = 0; i < FrostArsenal.names[0].length; i++) {
    const gear = items.map((item, j) => FrostArsenal.styled(item, j === 0 ? i : (i + j) % 3, (j + i) % 8));
    const knight = Art.warrior(-1, -1, gear, true);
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
