"use strict";
// Model-space checks. These run in the browser without submitting WebGL work.
const inspect = require("./hallmark-rigs");
async function assay() {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fast";
  const T = THREE,
    user = Frost.initial(0);
  const ensure = (value, message) => {
    if (!value) throw Error(message);
  };
  const regalia = { badges: 63, patina: 1 };
  const summary = { combinations: 0, frames: 0, pendant: Infinity, strands: Infinity, fixed: Infinity };
  function dress(s, skin, medal, ornate) {
    const A = FrostArsenal;
    return s.equip.map((gear, i) => {
      const cut = { 1: skin, 10: medal }[i] ?? 0;
      const item = A.styled({ ...gear, tier: 3, soul: ornate ? 3 : 0 }, cut, 0);
      if (!ornate) return item;
      const rare = FrostHallmark.sample(item, (i + skin + medal) % 5);
      rare.imprint.stones = [2, 1, 0];
      rare.imprint.holes = 3;
      return FrostLivery.project(rare, {
        skin: FrostLivery.pair(i) ? -1 : cut,
        dye: 1,
        edge: 4,
        cloth: 2,
        gem: 7,
        hem: 0,
        polish: 1,
      });
    });
  }
  // A close-up uses a denser drawing of the same item. Picking the
  // relief must be exact even while a much smaller index is displayed.
  function checkDrop(item) {
    const root = FrostFX.drop(item, { feedback: 0 });
    root.updateMatrixWorld(true);
    const list = [];
    root.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent) list.push(o);
    });
    ensure(list.length === 1, "split breastplate draw");
    const mesh = list[0],
      compact = mesh.geometry;
    const { position, rest, finish, polish } = compact.attributes;
    function locate(x, y, z) {
      const target = new T.Vector3(x, y, z),
        vertex = new T.Vector3();
      let nearest,
        best = Infinity;
      for (let i = 0; i < rest.count; i++) {
        const distance = vertex.fromBufferAttribute(rest, i).distanceToSquared(target);
        if (distance < best) {
          nearest = i;
          best = distance;
        }
      }
      ensure(best < 0.025 ** 2, "missing landmark");
      return new T.Vector3().fromBufferAttribute(position, nearest);
    }
    // Select both glass eyes (just offset from their dark pupils),
    // the centre of the nose and the two bosses on the sides of the mane.
    const targets = [locate(0, 1.77, 0.364)];
    for (const sign of [-1, 1]) {
      const eye = locate(sign * 0.056, 1.819, 0.323);
      eye.x += sign * 0.006;
      targets.push(eye, locate(sign * 0.16, 1.795, 0.286));
    }
    function rays() {
      const ray = new T.Raycaster(),
        index = [];
      for (const [i, target] of targets.entries()) {
        const point = target.clone();
        point.z += 2;
        ray.set(mesh.localToWorld(point), new T.Vector3(0, 0, -1).transformDirection(mesh.matrixWorld));
        const first = ray.intersectObject(mesh, false)[0];
        ensure(first, "missed landmark " + i);
        ensure((finish.getX(first.face.a) === 2) === (i % 2 === 1), "buried inlay " + i);
        ensure(polish.getX(first.face.a) === 16, "wrong slot " + i);
        index.push([first.faceIndex, first.distance]);
      }
      return index;
    }
    const low = rays();
    ensure(mesh.geometry === compact, "ray did not restore fast drawing");
    Art.contours.choose(mesh, "normal");
    const normal = mesh.geometry;
    const medium = rays();
    ensure(
      mesh.geometry === normal && JSON.stringify(medium) === JSON.stringify(low),
      "normal drawing mismatch",
    );
    Art.contours.choose(mesh, "fast");
    const restore = Art.studioSurface(root);
    const full = mesh.geometry,
      high = rays();
    ensure(compact.attributes.position === full.attributes.position, "copied the engraving");
    ensure(JSON.stringify(low) === JSON.stringify(high), "studio surface moved the impact");
    const fine = full.index.count / 3,
      fast = compact.index.count / 3,
      standard = normal.index.count / 3;
    ensure(fast < standard && standard < fine, "no intermediate drawing");
    ensure(fast < 9000 && fine > 11000 && fast < fine * 0.7, "lion contours " + [fast, fine]);
    for (const g of [full, normal, compact]) {
      const n = g.attributes.position.count;
      ensure(
        g.index.array.every((i) => i < n),
        "invalid contour",
      );
      for (const v of Object.values(g.attributes)) ensure(v.array.every(Number.isFinite), "bad vertex");
    }
    restore();
    ensure(mesh.geometry === compact, "studio left full contours on");
    Art.release(root);
    return { fine, standard, fast, rays: low.length };
  }
  // Inspect the goldsmith's stamp before body fitting. A medal across
  // the eye or the nose spoils the profile at either level of detail.
  function crest() {
    const kit = dress(user, 1, 0, false);
    const style = Art.attire.parts({}, kit);
    Art.insignia.bind(style, regalia);
    const p = style[1],
      f = new Art.Form();
    Art.insignia.coat(f, p);
    let stones = 0;
    for (const b of f.parts.values()) {
      for (let i = 0; i < b.p.length; i += 3) {
        const x = Math.abs(b.p[i]),
          y = b.p[i + 1],
          z = b.p[i + 2];
        ensure(x > 0.101 || y > 1.588 || y < 1.397 || z < 0.34, "award over muzzle");
        if (x < 0.03 && y > 1.6 && z > 0.394) stones++;
      }
    }
    ensure(stones > 10, "collar jewel missing");
    const stamp = new Art.Form();
    Art.goldwork.lion(stamp, p);
    let points = 0;
    for (const b of stamp.parts.values()) {
      ensure(b.p.every(Number.isFinite) && b.n.every(Number.isFinite), "non-finite chase");
      for (let i = 0; i < b.p.length; i += 3) {
        ensure(Math.hypot(b.n[i], b.n[i + 1], b.n[i + 2]) > 0.98, "blind normal");
        ensure(b.polish[i / 3] === p.edge.polish, "dye or polish lost");
        points++;
      }
    }
    ensure(points > 3000, "lost detail");
    return checkDrop(kit[1]);
  }

  // Rasterise the front of the actual fitted suit in millimetres once
  // in torso space. A circle around the jewel misses crosses and leaves.
  const width = 500,
    h = 800;
  function profile(rig, collar) {
    const plate = rig.hitSurface,
      pieces = rig.worn.filter((p) => p.garment === 1);
    const buf = new Float32Array(width * h);
    const proj = new T.Vector3();
    const inverse = rig.mantle.matrixWorld.clone().invert();
    pieces.forEach((piece) => {
      for (let o = piece.joint; o; o = o.parent) if (o === collar) return;
      const mat = inverse.clone().multiply(piece.joint.matrixWorld);
      const pts = Array.from({ length: piece.p.length / 3 }, (_, i) => {
        proj.fromArray(piece.p, i * 3).applyMatrix4(mat);
        return [proj.x * 1e3 + 250, proj.y * 1e3 - 1300, proj.z * 1e3];
      });
      const a = plate.geom.index.array.subarray(piece.indexStart, piece.indexStart + piece.indexCount);
      const first = piece.offset / 3;
      for (let i = 0; i < a.length; i += 3) {
        const l = pts[a[i] - first],
          m = pts[a[i + 1] - first],
          r = pts[a[i + 2] - first];
        const X = m[0] - l[0],
          Y = m[1] - l[1],
          U = r[0] - l[0],
          V = r[1] - l[1],
          det = X * V - Y * U;
        if (Math.abs(det) < 1e-6) continue;
        const left = Math.max(0, Math.floor(Math.min(l[0], m[0], r[0]))),
          right = Math.min(width - 1, Math.ceil(Math.max(l[0], m[0], r[0])));
        const upper = Math.max(0, Math.floor(Math.min(l[1], m[1], r[1]))),
          bottom = Math.min(h - 1, Math.ceil(Math.max(l[1], m[1], r[1])));
        for (let y = upper; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const dx = x - l[0],
              dy = y - l[1];
            const u = (dx * V - dy * U) / det,
              v = (dy * X - dx * Y) / det,
              w = 1 - u - v;
            if (Math.min(u, v, w) < 0) continue;
            const k = x + y * width,
              z = l[2] * w + m[2] * u + r[2] * v;
            buf[k] = Math.max(buf[k], z);
          }
      }
    });

    return buf;
  }
  function checkSuit(skin, medal, ornate, fps) {
    const code = [skin, medal, ornate, fps].join("/");
    const kit = dress(user, skin, medal, ornate);
    const actor = Art.warrior(-1, -1, kit, false, null, { regalia: ornate ? regalia : null });
    const rig = actor.userData;
    const collar = rig.mantle.userData.necklace,
      body = collar.children.find((o) => o.name === "Pendant");
    const plate = rig.hitSurface;
    const unit = { x: 0, z: 0, angle: 0, walk: 0, hp: 100, max: 100, swing: 0, stun: 0, flash: 0, dash: 0 };
    rig.pose(unit, 0, 0);
    actor.updateMatrixWorld(true);
    const buf = profile(rig, collar);
    const hanger = plate.parts.filter((p) => p.joint.parent === collar);
    const rows = ["pendant", "strands", "fixed"].map((name) => ({ name, depth: 1000, close: null }));
    const u = new T.Vector3(),
      trans = new T.Matrix4();
    const move = (p, frame) => {
      const row = rows[p.joint === body ? 0 : p.joint.name === "Collar chain" ? 1 : 2];
      if (row === rows[2] && frame > 0) return;
      p.joint.updateMatrix();
      trans.multiplyMatrices(collar.matrix, p.joint.matrix);
      for (let j = 0; j < p.p.length; j += 3) {
        u.fromArray(p.p, j).applyMatrix4(trans);
        const x = Math.round(250 + 1000 * u.x),
          y = Math.round(1000 * u.y - 1300),
          z = 1000 * u.z;
        if (x < 0 || x >= width || y < 0 || y >= h) continue;
        // Ignore the fixing itself: on a lion it is set into the
        // cheek. On other cuts the strand ends in the collar stone.
        if (row === rows[2] && (skin === 1 || y > 678)) continue;
        const d = z - buf[y * width + x];
        if (d < row.depth) {
          row.depth = +d.toFixed(2);
          row.close = [frame, x - 250, y + 1300, Math.round(z)];
        }
      }
    };
    let zs = [10, -10],
      xs = [10, -10];
    for (let frame = 0; frame < fps * 2; frame++) {
      // Same turn, reversal, abrupt stop and cut across frame rates.
      const i = (frame * 48) / fps;
      unit.x = i < 28 ? i * 0.08 : i < 58 ? 2.24 - 0.13 * (i - 28) : -1.66;
      unit.z = i < 20 ? 0.08 * i : i < 41 ? 1.6 - 0.16 * (i - 20) : -1.76;
      unit.angle = i < 25 ? 0.17 : Math.sin(0.159 * i) * 0.814;
      unit.walk = i < 58 ? i * 0.155 : 0;
      unit.swing = i > 58 ? Math.max(0, 0.29 - (i - 58) * 0.01) : 0;
      actor.position.set(unit.x, 0, unit.z);
      rig.pose(unit, (frame + 1) / fps, 0);
      body.updateMatrix();
      trans.multiplyMatrices(collar.matrix, body.matrix);
      const at = u.set(0, 1.394, 0.368).applyMatrix4(trans);
      zs = [Math.min(zs[0], at.z), Math.max(zs[1], at.z)];
      xs = [Math.min(xs[0], at.x), Math.max(xs[1], at.x)];
      for (const p of hanger) move(p, frame);
      summary.frames++;
    }

    ensure(xs[0] < -0.008 && xs[1] > 0.008 && zs[1] - zs[0] > 0.014, "frozen chain " + code);
    for (const row of rows) {
      if (row.name === "fixed" && skin === 1) continue;
      ensure(row.close && row.depth > 1, "collision " + code + " " + JSON.stringify(row));
      summary[row.name] = Math.min(summary[row.name], row.depth);
    }
    summary.combinations++;
    Art.release(actor);
  }
  summary.lion = crest();
  const rates = [15, 30, 60, 144];
  for (const ornate of [false, true]) {
    for (let skin = 0; skin < 3; skin++)
      for (let medal = 0; medal < 3; medal++) {
        checkSuit(skin, medal, ornate, rates[(skin * 3 + medal + (ornate ? 2 : 0)) % rates.length]);
      }
  }
  return summary;
}
inspect(assay, "goldwork").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
