"use strict";
// Live local geometry for tests on the moving wielder, before uploading
// the new vertices. Never substitute the previous pose's skin buffer.
Art.clearance = (() => {
  const { T } = Art;
  const V = () => new T.Vector3();
  const groups = new WeakMap(),
    beam = new T.Ray(),
    box = new T.Box3(),
    segment = new T.Box3();
  const rayFrom = V(),
    rayTo = V(),
    cornerA = V(),
    cornerB = V(),
    cornerC = V(),
    hitPoint = V();
  const fromBlade = [];
  function shell(actor) {
    const data = actor.userData.hitSurface;
    let list = groups.get(data);
    if (!list) {
      const { finish } = data.geom.attributes;
      const { hilt, secondBlade } = actor.userData;
      list = data.parts
        .filter((p) => p.joint !== hilt && p.joint !== secondBlade && finish.getX(p.offset / 3) !== 2)
        .map((p) => ({
          p,
          local: new T.Box3().setFromArray(p.p).expandByScalar(0.024),
          world: new T.Box3(),
          inverse: new T.Matrix4(),
        }));
      groups.set(data, list);
    }
    actor.updateWorldMatrix(true, true);
    for (const link of list) {
      link.world.copy(link.local).applyMatrix4(link.p.joint.matrixWorld);
      link.inverse.copy(link.p.joint.matrixWorld).invert();
    }
    return { list, index: data.geom.index.array };
  }
  function clear(body, start, q, curve) {
    box.makeEmpty();
    for (let k = 0; k < curve.length; k++)
      box.expandByPoint((fromBlade[k] ??= V()).copy(curve[k]).applyQuaternion(q).add(start));
    const idx = body.index;
    body.obstacle = null;
    for (const link of body.list) {
      if (!link.world.intersectsBox(box)) continue;
      const { p, offset, indexStart, indexCount } = link.p;
      rayFrom.copy(fromBlade[0]).applyMatrix4(link.inverse);
      for (let k = 1; k < curve.length; k++) {
        rayTo.copy(fromBlade[k]).applyMatrix4(link.inverse);
        segment.min.copy(rayFrom).min(rayTo);
        segment.max.copy(rayFrom).max(rayTo);
        if (segment.intersectsBox(link.local)) {
          beam.origin.copy(rayFrom);
          beam.direction.subVectors(rayTo, rayFrom);
          const r = beam.direction.length();
          beam.direction.normalize();
          if (beam.intersectsBox(link.local))
            for (let i = indexStart; i < indexStart + indexCount; i += 3) {
              cornerA.fromArray(p, 3 * idx[i] - offset);
              cornerB.fromArray(p, 3 * idx[i + 1] - offset);
              cornerC.fromArray(p, 3 * idx[i + 2] - offset);
              if (
                beam.intersectTriangle(cornerA, cornerB, cornerC, false, hitPoint) &&
                hitPoint.distanceToSquared(rayFrom) < r * r
              ) {
                body.obstacle = link.p.joint;
                return false;
              }
            }
        }
        rayFrom.copy(rayTo);
      }
    }
    return true;
  }

  return { shell, clear };
})();
