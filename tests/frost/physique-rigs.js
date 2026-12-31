"use strict";
// Work in the neutral skeleton of the actual equipped actor, not a
// thumbnail. Do not include hair or plume in the cranial measurement.
const inspect = require("./hallmark-rigs");

async function dimensions() {
  await Art.ready();
  const A = FrostArsenal,
    T = THREE,
    L = FrostLikeness;
  const ensure = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const s = Frost.initial(0);
  const source = JSON.stringify(s);
  const sample = [];
  const v = new T.Vector3(),
    point = v.clone(),
    upperFrame = new T.Matrix4(),
    frame = new T.Matrix4();
  const unit = { x: 0, z: 0, angle: 0, walk: 0, swing: 0, stun: 0, flash: 0, dash: 0 };
  const rounded = (n) => Math.round(n * 1000) / 1000;
  let hems = 0,
    strides = 0,
    clearance = Infinity,
    lift = 0;
  // Use the render triangles, the physical links and the solved points.
  // A transparent spot on an otherwise intact panel is not an opening.
  function inspectHem(chest, actor, style, animate) {
    const cape = chest.children.find((p) => p.userData.inertia);
    const { width, height, links, vent, points } = cape.userData.inertia;
    const stride = width + 1;
    ensure(vent && vent.row === (style === 1 ? 7 : 6), "wrong mantle cut");
    const triangles = cape.geometry.index.array;
    const low = (vent.row + 1) * stride;
    const split = (a, b) => a >= low && b >= low && a % stride < vent.center !== b % stride < vent.center;
    const referenced = new Set();
    for (let j = 0; j < triangles.length; j += 3) {
      for (let n = 0; n < 3; n++) {
        const left = triangles[j + n],
          right = triangles[j + ((n + 1) % 3)];
        referenced.add(left);
        ensure(!split(left, right), "triangle spans the slit");
      }
    }
    ensure(referenced.size === points.length / 3, "orphan cloth vertex");
    for (let j = 0; j < links.length; j += 2)
      ensure(!split(links[j] / 3, links[j + 1] / 3), "thread bridges the two free edges");
    hems++;
    if (!animate) return;
    // Race the two solved shins through the tails, stop, roll and turn
    // abruptly. An edge should not remain caught behind the other.
    const r = 3 * (height * stride + vent.center);
    for (const hz of [15, 60]) {
      const u = { ...unit, hp: 100, max: 100, cast: 0, combo: 0 };
      let rest = 0,
        run = 0,
        end = 0,
        high = 0,
        low = 0;
      let stationary = 0,
        running = 0,
        settled = 0;
      for (let n = 0; n < 5 * hz; n++) {
        const t = n / hz,
          step = t >= 1 && t < 3;
        if (step) u.z += 4.1 / hz;
        u.walk = step ? t * 12 : 0;
        u.angle = t >= 3.4 && t < 3.55 ? Math.PI / 2 : 0;
        u.dash = t >= 3.15 && t < 3.35 ? 0.138 : 0;
        actor.userData.pose(u, 2 * hz + t);
        const gap = points[r] - points[r - 3];
        for (let j = vent.row + 1; j <= height; j++) {
          const k = 3 * (j * stride + vent.center);
          clearance = Math.min(clearance, points[k] - points[k - 3]);
        }
        if (t > 0.41 && t < 1) {
          rest += gap;
          stationary++;
        }
        if (t > 1.57 && t < 3) {
          run += gap;
          running++;
          high = Math.max(high, points[r + 1] - points[r - 2]);
          low = Math.min(low, points[r + 1] - points[r - 2]);
        }
        if (t > 4.35) {
          end += gap;
          settled++;
        }
      }
      rest /= stationary;
      run /= running;
      end /= settled;
      const sample = [style, hz, rest, run, end, high, low].map(rounded);
      ensure(run > rest * 1.75 && run < 0.62, "mantle did not open with gait " + sample);
      ensure(end > 0.054 && Math.abs(end - rest) < 0.051, "tails did not settle " + sample);
      ensure(high - low > 0.081, "tails did not lift separately " + sample);
      ensure(clearance >= 0, "crossed hems " + sample);
      lift = Math.max(lift, high - low);
      strides++;
    }
  }
  // Read the forged steel itself, independent of the animation
  // constraints. The rising, narrower bits keep their old radii.
  const old = {
    1: [[0.571, 1.327]],
    2: [[0.576, 1.285]],
    5: [[0.513, 2.418], [0.488, 2.554], [0.437, 2.688], [0.321, 2.818], [0.256, 2.886]],
  };
  let faces = 0, blended = 0, jawSpan = 0, peakGrain = 0;
  // Recompute a conservative upper bound from the assembled bind pose.
  // A neck vertex needs a pigmented neighbour on the skull. Check distance
  // in model space, independently of the sculptor's row traversal.
  function checkSeam(p, mask, offset, local, tag) {
    let nearest = Infinity;
    for (let i = 0; i < offset; i += 3) {
      if (mask[i / 3] <= 0) continue;
      const d = (p[i] - p[local]) ** 2 + (p[i + 1] - p[local + 1]) ** 2 + (p[i + 2] - p[local + 2]) ** 2;
      nearest = Math.min(nearest, d);
    }
    const radius = 0.039;
    ensure(nearest < radius ** 2, "face pigment below jaw seam");
    const t = Math.min(1, (1 - nearest / radius ** 2) / 0.914);
    const cap = Math.round(127 * 0.563 * t * t * (3 - 2 * t));
    ensure(tag <= cap && tag <= 40, "grain does not fade into throat " + [tag, cap]);
    peakGrain = Math.max(peakGrain, tag);
    jawSpan = Math.max(jawSpan, Math.sqrt(nearest));
    blended++;
  }
  function checkTool(actor, id) {
    if (!old[id]) return;
    const { hilt, hitSurface } = actor.userData;
    const parts = hitSurface.parts.filter(p => p.joint === hilt);
    const tip = id === 1 ? 1.874 : id === 2 ? 1.839 : 3.246;
    const tool = Art.armaments.faces[id];
    const points = id === 5 ? Art.armaments.pole.edges : [[tool.x, tool.y]];
    ensure(points.length === old[id].length, "lost edge " + id);
    let left = Infinity, right = -Infinity, top = -Infinity;
    for (const { p } of parts) for (let j = 0; j < p.length; j += 3) {
      left = Math.min(left, p[j]);
      right = Math.max(right, p[j]);
      top = Math.max(top, p[j + 1]);
    }
    ensure(Math.abs(top - tip) < 0.002, "changed shaft length " + [id, top, tip]);
    const width = right - left;
    ensure(width > 0.422 && width < 0.617, "unbalanced steel " + [id, width]);
    for (const [index, [x, y]] of points.entries()) {
      ensure(Math.abs(Math.hypot(x,y) - Math.hypot(...old[id][index])) < 1e-5, "changed reach " + id);
      for (const direction of id === 5 ? [-1] : [-1,1]) {
        let distance = Infinity;
        for (const { p } of parts) for (let j = 0; j < p.length; j += 3)
          distance = Math.min(distance, Math.hypot(p[j]-direction*x, p[j+1]-y, p[j+2]));
        ensure(distance < 1e-5, "unforged contact " + [id, index, direction, distance]);
        faces++;
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const weapon = i % 7,
      tier = i < 6 ? 0 : i < 12 ? 1 : 3;
    const face = i % 6;
    const style = Math.floor(i / 6) % 3;
    const look = { ...L.base, helm: 2, face, hair: i % 7 };
    const gear = s.equip.map((g, j) => A.styled({ ...g, tier }, j ? style : weapon, 0));
    const regalia = i >= 18 ? { badges: 63, patina: i % 3 } : null;
    const actor = Art.warrior(-1, -1, gear, false, null, { likeness: look, regalia });
    checkTool(actor, weapon);
    const skin = actor.userData.hitSurface;
    const chest = actor.userData.mantle;
    const surfaces = actor.userData.worn;
    const head = surfaces.find((p) => p.garment === 4).joint;
    const bone = skin.parts.find(
      (p) => p.joint === head && skin.geom.attributes.finish.getX(p.offset / 3) === -1,
    );
    ensure(bone && head.userData.throat, "missing skull");
    const weight = skin.geom.attributes.grainWeight;
    ensure(weight?.normalized && weight.array.some((n) => n > 119), "no skin grain");
    // Folds, nose joins and individual beard roots sample the cheek.
    // They follow the throat in the buffer, outside the first skull grid.
    // Compare every assembled vertex against the original signed face mask
    // and verify that only the jaw seam picks up grain on the neck.
    const mask = head.userData.skinGrain;
    const { offset, rows, cols } = head.userData.throat;
    const endNeck = offset + (cols + 1) * (rows + 1) * 3;
    ensure(mask?.length * 3 <= bone.p.length, "mask exceeds face mesh");
    const before = blended;
    let detail = 0;
    const film = [0, 0];
    for (let j = 0; j < weight.count; j++) {
      const tag = weight.array[j];
      const local = 3 * j - bone.offset;
      const expected = local >= 0 && local < 3 * mask.length ? mask[local / 3] : 0;
      ensure(tag === expected, "misaligned facial grain " + [face, j]);
      if (tag > 0) {
        if (local >= offset && local < endNeck) checkSeam(bone.p, mask, offset, local, tag);
        ensure(skin.geom.attributes.finish.getX(j) === -1, "skin coating outside face");
        ensure(skin.geom.attributes.polish.getX(j) === 0, "cosmetic changed physical slot");
        if (local >= endNeck) detail++;
      }
      if (tag >= 0) continue;
      ensure(tag === -64 || tag === -127, "unknown thin film");
      film[Number(tag === -64)]++;
      ensure(local >= endNeck && local < bone.p.length,
        "film outside moving face");
      ensure(skin.geom.attributes.polish.getX(j) === 0 && skin.geom.attributes.finish.getX(j) === -1,
        "eye or lip overwrote garment attributes");
    }
    ensure(film[0] === 2 * 33 * 11 && film[1] === 2 * 19 * 6, "missing eyes or lips " + film);
    const count = blended - before;
    ensure(count >= 10 && count <= 24, "jaw blend coverage " + [face, count]);
    ensure(detail > 0, "no grain on the facial details");
    ensure(actor.scale.equals(new T.Vector3(1, 1, 1)), "actor resized");
    actor.updateMatrixWorld(true);
    upperFrame.copy(chest.matrixWorld).invert();
    let chin = Infinity,
      crown = -Infinity;
    for (let j = 0; j < head.userData.throat.offset; j += 3) {
      const y = v.fromArray(bone.p, j).applyMatrix4(head.matrixWorld).y;
      chin = Math.min(chin, y);
      crown = Math.max(crown, y);
    }
    let top = 0,
      left = 2,
      right = -2,
      waist = 0,
      ribs = 0,
      sole = 2;
    for (const p of surfaces) {
      const slot = p.garment;
      if (slot !== 5 && slot !== 3 && slot !== 1) continue;
      frame.multiplyMatrices(upperFrame, p.joint.matrixWorld);
      for (let j = 0; j < p.p.length; j += 3) {
        v.fromArray(p.p, j).applyMatrix4(frame);
        if (slot === 5 && v.y >= 1.79) {
          top = Math.max(top, v.y);
          left = Math.min(left, v.x);
          right = Math.max(right, v.x);
        } else if (slot === 3) sole = Math.min(sole, v.y);
        else if (slot === 1 && p.joint === chest) {
          if (v.y > 1.37 && v.y < 1.52) waist = Math.max(waist, Math.abs(v.x));
          if (v.y > 1.73 && v.y < 1.94) ribs = Math.max(ribs, Math.abs(v.x));
        }
      }
    }
    const standing = crown - sole;
    const proportion = standing / (crown - chin);
    const shoulders = (right - left) / standing;
    const taper = waist / ribs;
    const leg = chest.parent.children.find((p) => p !== chest && Math.abs(p.position.x) > 0.06);
    const hip = leg.position.y;
    const label = [weapon, tier, face, style, regalia?.patina ?? -1];
    ensure(proportion >= 7.25 && proportion <= 7.75, "cranial height " + [...label, proportion]);
    ensure(
      shoulders >= 0.28 && shoulders <= (tier ? 0.39 : 0.33),
      "pauldron breadth " + [...label, shoulders],
    );
    ensure(taper >= 0.62 && taper <= 0.853, "lost waist " + [...label, taper]);
    ensure(hip / standing >= 0.49 && hip / standing <= 0.535, "pelvis height " + [...label, hip / standing]);
    ensure(top < chin + 0.119 && top > 1.94, "shoulder socket too high or low " + [...label, top, chin]);
    sample.push(
      [weapon, tier, face, style, proportion, shoulders, taper, standing, top, hip / standing].map(rounded),
    );
    for (let j = 0; j < 8; j++) {
      const speed = j * 0.025;
      actor.userData.pose({ ...unit, walk: j * 0.28, z: speed, swing: j > 3 ? 0.32 - speed : 0 }, speed);
      if (j === 0 || j === 7) {
        const { position, normal } = skin.geom.attributes;
        for (let k = 0; k < position.count; k += 13) {
          v.fromBufferAttribute(position, k);
          point.fromBufferAttribute(normal, k);
          ensure(Number.isFinite(v.length() + point.length()), "invalid posed vertex");
        }
      }
    }
    inspectHem(chest, actor, style, i === 0 || i === 10 || i === 12);
    Art.release(actor);
  }
  // Count matching triangle-edge triples in both bind poses. A display
  // mount may add a leather interior or show just one glove, so compare
  // the smaller set. Size the stand back to world units before measuring.
  function edges(actor, slot, scale = 1) {
    actor.updateMatrixWorld(true);
    const { parts, geom } = actor.userData.hitSurface;
    const { polish, finish } = geom.attributes;
    const indices = geom.index.array;
    const tally = new Map(), layers = new Set();
    let count = 0;
    for (const part of parts) {
      const m = part.joint.matrixWorld.elements, p = part.p;
      const sx = Math.hypot(m[0], m[1], m[2]) / scale;
      const sy = Math.hypot(m[4], m[5], m[6]) / scale;
      const sz = Math.hypot(m[8], m[9], m[10]) / scale;
      function length(a, b) {
        a = 3 * a - part.offset;
        b = 3 * b - part.offset;
        return Math.round(Math.hypot(
          sx * (p[a] - p[b]), sy * (p[a + 1] - p[b + 1]), sz * (p[a + 2] - p[b + 2])
        ) * 1e5);
      }
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2];
        if ((polish.getX(a) >> 3) !== slot + 1) continue;
        const layer = Math.round(1000 * finish.getX(a));
        layers.add(layer);
        const key = [layer, length(a, b), length(b, c), length(c, a)].join("/");
        tally.set(key, (tally.get(key) || 0) + 1);
        count++;
      }
    }
    return { tally, count, layers };
  }
  function findCloth(root) {
    let cloth;
    root.traverse(o => { if (o.userData.vent && o.userData.fly) cloth = o; });
    ensure(cloth, "cape missing from spindle");
    cloth.userData.fly(0.713, 0.267, 0.041);
    return cloth.geometry.attributes.position.array;
  }
  let cutChecks = 0;
  for (const shape of [0, 1, 2]) {
    const kit = s.equip.map((q, i) => A.styled({ ...q, tier: shape }, i ? shape : 0, 0));
    const suit = Art.warrior(-1, -1, kit);
    for (const slot of [1, 3, 4, 5, 6, 7, 8, 11]) {
      const inspect = gear => Art.warrior(-1, -1, gear, true, null, { part: slot });
      const piece = inspect(kit);
      if (slot === 8) {
        const a = findCloth(piece), b = findCloth(suit);
        ensure(a.length === b.length && a.every((x, i) => x === b[i]), "incorrect cloak " + shape);
      } else {
        const hanging = edges(piece, slot, piece.children[0].scale.x);
        const worn = edges(suit, slot);
        let matched = 0;
        for (const [key, n] of hanging.tally) matched += Math.min(worn.tally.get(key) || 0, n);
        // The paired pauldrons and gloves are mounted singly.
        const pair = slot === 5 || slot === 6;
        const coverage = matched / Math.min(hanging.count, worn.count / (pair ? 2 : 1));
        ensure(coverage >= 0.85, "wrong anatomy on stand " + [slot, shape, coverage, matched, hanging.count, worn.count]);
        if (slot === 1 || slot === 6 || slot === 7) {
          const layer = (n) => hanging.layers.has(n) && worn.layers.has(n);
          if (slot !== 1 || shape === 2) ensure(layer(-5000), "hide not marked on " + slot);
          if (slot === 1 || slot === 6 && shape === 2) ensure(layer(1240), "missing links on " + slot);
          if (slot === 1 && shape !== 2) ensure(layer(1120), "missing plate on " + slot);
        }
        // The toe belongs to the boot. The knee belongs to the greave.
        // Changing one must never repaint or reshape the other.
        if (slot === 3 || slot === 11) {
          const outfit = kit.slice();
          const other = slot === 3 ? 11 : 3;
          outfit[other] = A.styled({ ...kit[other], tier: 3 }, 2, 5, 2);
          const q = inspect(outfit);
          for (const key of ["position", "color", "finish", "polish"]) {
            const read = a => a.userData.hitSurface.geom.attributes[key].array;
            const u = read(q), v = read(piece);
            ensure(u.length === v.length && u.every((x, i) => x === v[i]), "boot colour bled onto " + [slot, key]);
          }
          Art.release(q);
        }
      }
      Art.release(piece);
      cutChecks++;
    }
    Art.release(suit);
  }
  ensure(JSON.stringify(s) === source, "rig changed equipment or progress");
  const range = (index) => [
    Math.min(...sample.map((x) => x[index])),
    Math.max(...sample.map((x) => x[index])),
  ];
  return {
    variants: sample.length,
    blended,
    jawSpan,
    peakGrain,
    faces,
    cutChecks,
    head: range(4),
    spread: range(5),
    waist: range(6),
    hip: range(9),
    hems,
    strides,
    clearance: rounded(clearance),
    lift: rounded(lift),
  };
}
inspect(dimensions, "Hero proportions").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
