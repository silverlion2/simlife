"use strict";
// Both versions of the physical shoulder share the same curved lames.
// Inspect the actual draw after the anatomical fit and throughout impact.
const inspect = require("./hallmark-rigs");

async function measure() {
  await Art.ready();
  const A = FrostArsenal, T = THREE;
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const s = Frost.initial(0), before = JSON.stringify(s);
  let faces = 0, minDot = 1, frames = 0, movement = 0;
  const rows = (actor) => {
    const points = [];
    actor.traverse((o) => { if (o.userData.rivet) points.push(o); });
    return points;
  };
  const v = new T.Vector3(), edge = v.clone(), end = v.clone(), n = v.clone(), aux = v.clone();
  function plate(node, actor, checkSlot) {
    const { parts, geom } = actor.userData.hitSurface;
    const set = new Set();
    node.traverse((o) => set.add(o));
    const live = parts.filter((p) => set.has(p.joint));
    check(live.length > 0, "missing live plate");
    for (const part of live) {
      if (checkSlot) check(part.garment === 5, "wrong contact slot");
      const { p, indexStart, indexCount, offset } = part;
      for (let i = indexStart; i < indexStart + indexCount; i += 3) {
        const [a, b, c] = Array.from(geom.index.array.subarray(i, i + 3), (h) => h * 3 - offset);
        v.fromArray(p, a);
        edge.fromArray(p, b).sub(v);
        end.fromArray(p, c).sub(v);
        n.fromArray(part.n, a).add(aux.fromArray(part.n, b)).add(aux.fromArray(part.n, c));
        const dot = edge.cross(end).normalize().dot(n.normalize());
        check(dot > 0.1, "collapsed or inverted lame " + node.userData.rivet.row + " face " + i + " " + dot);
        minDot = Math.min(dot, minDot);
        faces++;
      }
    }
    return () => {
      const mat = new T.Matrix4();
      for (const part of live) {
        mat.copy(actor.matrixWorld).invert().multiply(part.joint.matrixWorld);
        for (let k = 0; k < part.p.length; k += 63) {
          v.fromArray(part.p, k).applyMatrix4(mat);
          edge.fromBufferAttribute(geom.attributes.position, (part.offset + k) / 3);
          check(v.distanceTo(edge) < 0.00001, "detached moving scale");
        }
      }
    };
  }
  const bare = Art.warrior(-1, -1, s.equip, false);
  check(!rows(bare).length, "unearned plates");
  Art.release(bare);
  for (const skin of [0, 1, 2]) {
    const pieces = s.equip.slice();
    const shoulder = A.styled(pieces[5], skin, skin + 1, skin);
    pieces[5] = { ...shoulder, imprint: { ...A.profile(shoulder), forged: true, rivet: true } };
    for (const focus of [false, true]) {
      const actor = Art.warrior(-1, -1, pieces, focus, null, focus ? { part: 5 } : {});
      const scales = rows(actor);
      check(scales.length === (focus ? 3 : 6), "missing matching lames");
      const probes = scales.map((o) => plate(o, actor, !focus));
      if (!focus) for (const side of [1, -1]) {
        const start = side === 1 ? 0.5 : 1;
        const shot = { side, at: start };
        const travel = new Set();
        for (let frame = 0; frame < 23; frame++) {
          const u = {
            angle: frame * 0.154, walk: frame * 0.85, x: 0, z: 0, hp: 100, max: 100, swing: 0,
            flash: 0, stun: 0, dash: 0, combo: 1, cast: 0, rivet: frame < 20 ? shot : null,
          };
          actor.userData.pose(u, start + frame / 60);
          for (const plate of scales) {
            const step = Math.abs(plate.rotation.z), k = plate.userData.rivet;
            check(step < 0.055, "overtravel");
            if (k.side !== side || frame >= 20) check(step === 0, "incoming impulse crossed the shoulders");
            if (step > 0.01) travel.add(k.row);
            movement = Math.max(step, movement);
          }
          for (const probe of probes) probe();
          frames++;
        }
        check(travel.size === 3, "incomplete reaction");
      }
      Art.release(actor);
    }
  }
  check(JSON.stringify(s) === before, "inspection changed the save");
  return { frames, faces, minDot, peakRadians: movement };
}
inspect(measure, "Measured moving shoulder lames").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
