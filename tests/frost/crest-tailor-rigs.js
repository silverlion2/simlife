"use strict";
// Inspect the actual skinned draw and contact labels. The material can
// look fine in a head-on portrait even when a fold is turned inside out.
const inspect = require("./hallmark-rigs");

async function checkTailoring() {
  await Art.ready();
  const T = THREE, A = FrostArsenal, s = Frost.initial(0);
  const before = JSON.stringify(s);
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const v = new T.Vector3(), u = v.clone(), w = v.clone(), normal = v.clone(), scratch = v.clone();
  let frames = 0, triangles = 0, seams = 0, minDot = 1;

  function audit(part, geom, slot) {
    const { finish, polish, color, rest } = geom.attributes;
    const base = part.offset / 3, size = part.p.length / 3;
    const indices = geom.index.array;
    for (let i = 0; i < size; i++) {
      check((polish.getX(base + i) >> 3) === slot + 1, "lost contact slot " + slot);
      check(finish.getX(base + i) === finish.getX(base), "unexpected material");
      check(Math.abs(normal.fromArray(part.n, 3 * i).length() - 1) < 0.0001, "invalid normal");
      check(Number.isFinite(rest.getX(base + i) + rest.getY(base + i)), "missing weave");
    }
    for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
      const a = 3 * (indices[i] - base), b = 3 * (indices[i + 1] - base), c = 3 * (indices[i + 2] - base);
      v.fromArray(part.p, a);
      u.fromArray(part.p, b).sub(v);
      w.fromArray(part.p, c).sub(v);
      normal.fromArray(part.n, a).add(scratch.fromArray(part.n, b)).add(scratch.fromArray(part.n, c));
      const dot = u.cross(w).normalize().dot(normal.normalize());
      check(dot > 0.1, "collapsed or inverted face on slot " + slot);
      minDot = Math.min(minDot, dot);
      triangles++;
    }
    const bounds = new T.Box3().setFromArray(part.p);
    if (slot === 1) {
      // Match both cut edges by their actual coordinates, including under
      // a bare head where the entire wrap must fit beneath the coif.
      let edges = 0;
      for (let i = 0; i < size;) {
        let end = i;
        while (end + 1 < size && rest.getY(base + end + 1) > rest.getY(base + end)) end++;
        const wind = rest.getY(base + end) - rest.getY(base + i);
        const weave = rest.getX(base + end) - rest.getX(base + i);
        check(wind >= 3 && Number.isInteger(wind) && Math.abs(weave - 1) < 0.00001, "truncated thread");
        for (const data of [part.p, part.n])
          check(v.fromArray(data, 3 * i).distanceTo(u.fromArray(data, 3 * end)) < 0.00001, "nape seam");
        i = end + 1;
        edges++;
      }
      check(edges >= 12 && part.indexCount / 3 < 2600, "throat wrap budget");
      seams += edges;
    } else if (slot === 4) {
      const extent = bounds.getSize(v);
      check(extent.x > 0.115 && extent.y > 0.31 && extent.z > 0.42, "folded plume");
      check(bounds.max.y < 0.437 && bounds.min.z > -0.52, "plume beyond helmet limits");
      check(part.indexCount / 3 < 2400, "plume budget");
    }
    return { xyz: part.p.slice(), tint: color.array.slice(part.offset, part.offset + part.p.length), bounds };
  }
  function dress(helm = 0, dye = 0, skin = 0, regalia = null, tide = null) {
    const pieces = s.equip.slice();
    for (const slot of [1, 4, 5]) pieces[slot] = A.styled(pieces[slot], slot === 4 ? skin : 0, dye);
    const likeness = { ...FrostLikeness.base, helm, face: (dye + 1) % 6, beard: dye % 6, hair: dye % 7 };
    const actor = Art.warrior(-1, -1, pieces, false, tide, { likeness, regalia });
    const { hitSurface: surface, worn } = actor.userData;
    const { geom } = surface;
    const layers = (slot, finish) => worn.filter((p) =>
      p.garment === slot && geom.attributes.finish.getX(p.offset / 3) === finish,
    );
    const wraps = layers(1, -2), quills = layers(4, -3), lining = layers(5, -5);
    const plume = helm !== 2 && !skin && !regalia;
    check(wraps.length === 1 && lining.length === 2, "missing wrap or leather return");
    check(quills.length === Number(plume), "plume leaked into another head style");
    const wrap = audit(wraps[0], geom, 1), feather = plume ? audit(quills[0], geom, 4) : null;
    const sides = lining.map((part) => audit(part, geom, 5).bounds.getSize(new T.Vector3()));
    check(sides[0].distanceTo(sides[1]) < 0.0001 && sides[0].z > 0.28, "unmatched shoulder openings");
    const tracked = [...wraps, ...quills, ...lining];
    for (let frame = 0; frame < 7; frame++) {
      const unit = {
        x: 0, z: 0.08 * frame, angle: 0.23 * frame, walk: 0.75 * frame,
        hp: 100, max: 100, swing: frame === 3 ? 0.18 : 0, dash: frame === 1 ? 0.1 : 0,
        flash: 0, cast: 0, stun: 0, combo: 1,
      };
      if (frame > 3) unit.reaction = {
        span: 0.56, life: (7 - frame) / 9,
        hit: { force: 1.42, side: -0.79, forward: 0.62, yaw: 0.51, school: 1 },
      };
      actor.userData.pose(unit, frame / 12);
      if (frame === 6) surface.repose();
      for (const piece of tracked) {
        const matrix = new T.Matrix4().copy(actor.matrixWorld).invert().multiply(piece.joint.matrixWorld);
        for (let i = 0; i < piece.p.length; i += 51) {
          v.fromArray(piece.p, i).applyMatrix4(matrix);
          u.fromBufferAttribute(geom.attributes.position, (piece.offset + i) / 3);
          check(v.distanceTo(u) < 0.00001, "detached trim during recoil");
        }
      }
      frames++;
    }
    Art.release(actor);
    return { wrap, feather };
  }
  const first = dress(), dyed = dress(0, 5);
  for (const key of ["wrap", "feather"]) {
    check(same(first[key].xyz, dyed[key].xyz), "pigment displaced " + key);
    check(!same(first[key].tint, dyed[key].tint), "pigment missing on " + key);
  }
  const open = dress(1, 3), hidden = dress(2, 4);
  check(same(open.wrap.xyz, hidden.wrap.xyz), "changing the sallet moved an exposed neck");
  check(first.wrap.bounds.max.y - open.wrap.bounds.max.y > 0.041, "coif buried by wrap");
  dress(1, 6, 1);
  dress(0, 7, 2);
  const honor = FrostBastion.prizes.findIndex(([, slot]) => slot === 4);
  dress(0, 0, 0, { badges: 1 << honor, patina: 1 });
  dress(0, 0, 0, null, { crest: 1, style: 0 });
  check(JSON.stringify(s) === before, "fitting mutated the saved kit");
  return { frames, triangles, seams, minDot: Math.round(1000 * minDot) / 1000 };
}
inspect(checkTailoring, "Verified collar, plumes and shoulder returns").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
