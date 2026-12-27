"use strict";
const { binding } = require("./foes");
// Sample the actual struck surface in the same orthographic projection
// as the sprite bake. Only the resulting labels and normals ship.
module.exports = function contacts(Art, rig, id) {
  const T = Art.T;
  const camera = new T.Matrix4().makeRotationX(0.064);
  const back = camera.clone().invert();
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, 0, -1).transformDirection(back);
  const metal = Art.alloy(0).material;
  const crystal = Art.lit(0).material;
  function surface(hit) {
    const mesh = hit.object;
    if (mesh.material === crystal) return "crystal";
    if (mesh.material === metal) return id === 11 ? "bronze" : "plate";
    const piece = mesh.parent.name;
    if (piece === "longarm") {
      // The dark leather bands alternate with brass ferrules over
      // a timber shaft. Check the coordinate along the moving shaft.
      const x = mesh.worldToLocal(hit.point.clone()).x;
      const wrap = Math.round(x / binding.spacing);
      if (
        Math.abs(wrap) <= binding.count &&
        wrap % 2 &&
        Math.abs(x - wrap * binding.spacing) <= binding.width / 2
      )
        return "leather";
      return "wood";
    }
    if (id === 8) return "wood";
    if (/^fist|^fore|^upper/.test(piece)) return "leather";
    return "cloth";
  }
  const basis = new T.Matrix3();
  return (samples) => {
    rig.root.updateMatrixWorld(true);
    const outline = [];
    const marks = samples.map((depth, j) => {
      // Match the one-unit inset in Expedition.target. Very fine alpha
      // cutouts can fall between two projected faces, so probe inwards.
      for (let inset = 1; inset <= 7; inset += 0.5) {
        ray.ray.origin.set(depth - inset, 68 + j * 2, 300).applyMatrix4(back);
        const hit = ray.intersectObject(rig.root, true)[0];
        if (!hit) continue;
        outline.push(depth - inset + 1);
        const n = hit.face.normal
          .clone()
          .applyNormalMatrix(basis.getNormalMatrix(hit.object.matrixWorld))
          .transformDirection(camera);
        // The original character faces right. Hostiles face the party.
        return [surface(hit), ...[-n.x, n.y, n.z].map((v) => Math.round(v * 100))];
      }
      throw Error("Missed contact on actor " + id + " at height " + (68 + j * 2));
    });
    return { outline, marks };
  };
};
