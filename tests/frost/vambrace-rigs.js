"use strict";
// Verify the moving cup against the player's *real* elbow pivot. The
// casing may turn, but the actual arm, blade and fingers remain in place.
const inspect = require("./hallmark-rigs");

async function flex() {
  await Art.ready();
  const { T } = Art, A = FrostArsenal, s = Frost.initial(0);
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const saves = JSON.stringify(s);
  let frames = 0, faces = 0, minDot = 1, peak = 0, rigs = 0;
  const v = new T.Vector3(), u = v.clone(), w = v.clone(), n = v.clone(), aux = v.clone();
  const at = new T.Matrix4();
  const pivots = (actor) => {
    const all = [];
    actor.traverse((o) => { if (o.userData.couter) all.push(o); });
    return all;
  };
  // Check both sides of each new cut with the actual anatomical taper.
  const p = {
    steel: Art.chased(0x514c54), edge: Art.alloy(0xc19764),
    hide: Art.hide(0x485555), welt: Art.hide(0x593a2a),
  };
  for (const key of ["hand", "collar", "wrist"]) for (const side of [-1, 1]) {
    const f = new Art.Form();
    Art.vambrace[key](f, p, side);
    const piece = f.bake();
    if (key === "collar") Art.physique.shoulder(piece, side);
    if (key === "wrist") Art.physique.gauntlet(piece, new T.Group());
    piece.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry, { position, normal } = geo.attributes, ix = geo.index.array;
      for (let j = 0; j < ix.length; j += 3) {
        v.fromBufferAttribute(position, ix[j]);
        u.fromBufferAttribute(position, ix[j + 1]).sub(v);
        w.fromBufferAttribute(position, ix[j + 2]).sub(v);
        n.fromBufferAttribute(normal, ix[j]);
        for (let k = 1; k < 3; k++) n.add(aux.fromBufferAttribute(normal, ix[j + k]));
        const dot = u.cross(w).normalize().dot(n.normalize());
        check(dot > 0.05, "folded " + key + " " + side + " " + j + " dot " + dot);
        minDot = Math.min(minDot, dot);
        faces++;
      }
    });
    Art.release(piece);
  }
  const foe = Art.warrior(0, 0);
  check(!pivots(foe).length, "hero joints found on a monster");
  Art.release(foe);
  for (let id = 0; id < 7; id++) {
    const kit = s.equip.slice();
    for (const slot of [0, 5, 6]) kit[slot] = A.styled(kit[slot], slot ? id % 3 : id, 1 + id % 6);
    kit[6].imprint = { ...A.profile(kit[6]), spring: 1 + id % 3 };
    kit[5].imprint = { ...A.profile(kit[5]), rivet: true };
    const actor = Art.warrior(-1, -1, kit);
    const { parts, geom } = actor.userData.hitSurface;
    const nodes = pivots(actor), groups = [];
    check(nodes.length === 2, "missing elbow counterplate");
    for (const pivot of nodes) {
      const upper = pivot.parent;
      const lower = upper.children.find((o) => o !== pivot &&
        Math.abs(o.position.y + Art.physique.body.humerus) < 1e-6);
      check(lower && lower.position.distanceTo(pivot.position) < 1e-7, "off-centre pin");
      const meshes = new Set();
      pivot.traverse((o) => meshes.add(o));
      const plates = parts.filter((p) => meshes.has(p.joint));
      check(plates.length && plates.every((p) => p.garment === 5), "lost shoulder contact");
      groups.push({ upper, lower, pivot, plates });
      rigs++;
    }
    for (let frame = 0; frame < 26; frame++) {
      const unit = {
        x: 0, z: 0, angle: frame * 0.16, walk: frame * 0.53, swing: frame < 9 ? 0.31 - frame * 0.03 : 0,
        hp: 100, max: 100, stun: 0, flash: 0, dash: frame === 8 ? 0.1 : 0, combo: 1, cast: 0,
      };
      if (frame >= 10 && frame < 22)
        unit.reaction = { span: 0.45, life: 0.45 - (frame - 10) / 35,
          hit: { force: 1.25, side: 0.68, forward: -0.51, school: 1, yaw: 0.5 } };
      actor.userData.pose(unit, frame / 35);
      const bones = groups.flatMap(({ upper, lower }) => [upper, lower, ...lower.children]);
      const rotations = bones.map((b) => b.quaternion.clone());
      const positions = bones.map((b) => b.position.clone());
      for (const { pivot, plates } of groups) {
        peak = Math.max(peak, Math.abs(pivot.rotation.z));
        check(pivot.rotation.x >= -0.191 && pivot.rotation.x < 0.024, "hinge overtravel");
        if (!unit.reaction) check(pivot.rotation.z === 0, "stale recoil");
        // Compare the indexed, CPU-skinned triangles with the live joint.
        for (const part of plates) {
          at.copy(actor.matrixWorld).invert().multiply(part.joint.matrixWorld);
          for (let i = 0; i < part.p.length; i += 63) {
            v.fromArray(part.p, i).applyMatrix4(at);
            n.fromBufferAttribute(geom.attributes.position, (part.offset + i) / 3);
            check(v.distanceTo(n) < 1e-5, "elbow contact diverged from worn surface");
          }
        }
      }
      Art.vambrace.follow(groups, unit);
      check(bones.every((b, j) => b.position.equals(positions[j]) && b.quaternion.equals(rotations[j])),
        "brace changed the grip");
      frames++;
    }
    Art.release(actor);
  }
  check(peak > 0.01 && peak < 0.035, "missing impact response");
  check(saves === JSON.stringify(s), "specimen altered the worn gear");
  return { frames, rigs, faces, minDot, peak };
}
inspect(flex, "Checked jointed arm defence").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
