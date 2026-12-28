"use strict";
// The player's measurements are in the same world units as the grip,
// edge and sabaton. Re-cut each shell in its own bind frame before the
// armour and locomotion solvers collect triangles. Never scale the actor.
Art.physique = (() => {
  const { T } = Art;
  const body = Object.freeze({
    hip: 1.258,
    femur: 0.556,
    tibia: 0.554,
    stance: 0.126,
    acromion: 1.914,
    shoulder: 0.243,
    humerus: 0.467,
    forearm: 0.428,
    head: 2.274,
    skull: 0.869,
    belt: 1.359,
  });
  // Source height, new landmark, half-breadth, depth. These sections
  // follow the worn leather skirt, pelvis, waist, floating ribs, sternum,
  // collarbones and neck. A linear transform over the full chest would
  // pull the throat out of alignment and spread the abdomen.
  const trunk = [
    [0.15, 0.34, 0.78, 0.8],
    [0.59, 0.797, 0.736, 0.785],
    [0.84, 1.071, 0.725, 0.75],
    [1.025, 1.266, 0.698, 0.746],
    [1.114, 1.363, 0.663, 0.741],
    [1.194, 1.451, 0.652, 0.757],
    [1.339, 1.595, 0.706, 0.783],
    [1.493, 1.757, 0.747, 0.81],
    [1.646, body.acromion, 0.761, 0.827],
    [1.737, 1.991, 0.724, 0.797],
    [1.809, 2.046, 0.717, 0.77],
    [1.858, 2.075, 0.665, 0.732],
    [1.93, 2.123, 0.702, 0.786],
    [2.2, 2.358, 0.762, 0.81],
  ];
  const thigh = [
    [-0.64, -0.731, 0.699, 0.711],
    [-0.475, -body.femur, 0.742, 0.783],
    [-0.364, -0.42, 0.71, 0.755],
    [-0.242, -0.276, 0.759, 0.801],
    [-0.094, -0.106, 0.787, 0.794],
    [0, 0, 0.772, 0.797],
    [0.24, 0.267, 0.746, 0.77],
  ];
  const greave = [
    [-0.63, -0.71, 0.747, 0.765],
    [-0.475, -body.tibia, 0.744, 0.789],
    [-0.39, -0.452, 0.703, 0.756],
    [-0.301, -0.348, 0.734, 0.781],
    [-0.186, -0.223, 0.791, 0.812],
    [-0.112, -0.13, 0.76, 0.782],
    [0, 0, 0.746, 0.786],
    [0.18, 0.207, 0.746, 0.786],
  ];
  const sabaton = [
    [-0.727, -0.711, 0.747, 0.782],
    [-0.475, -0.475, 0.753, 0.778],
    [-0.09, -0.082, 0.75, 0.842],
  ];
  const sleeve = [
    [-0.626, -0.692, 0.696, 0.74],
    [-0.416, -body.humerus, 0.709, 0.779],
    [-0.313, -0.351, 0.746, 0.778],
    [-0.247, -0.286, 0.703, 0.752],
    [-0.164, -0.176, 0.609, 0.685],
    [-0.074, -0.087, 0.581, 0.658],
    [0, 0, 0.573, 0.652],
    [0.197, 0.146, 0.59, 0.682],
    [0.641, 0.522, 0.654, 0.792],
  ];
  const forearm = [
    [-0.61, -0.61, 0.733, 0.756],
    [-0.428, -body.forearm, 0.733, 0.756],
    [-0.317, -0.317, 0.709, 0.752],
    [-0.19, -0.19, 0.796, 0.802],
    [-0.11, -0.11, 0.762, 0.794],
    [0, 0, 0.729, 0.771],
    [0.214, 0.214, 0.729, 0.771],
  ];
  // Normals are covectors. A change of cross section also tilts the
  // normal along the limb. Preserve the sculpted smooth normals instead
  // of flattening a cheek or making a round chamfer faceted.
  function alter(root, guide, omit = []) {
    const inv = new T.Matrix4(),
      local = new T.Matrix4(),
      back = new T.Matrix4();
    const normal = new T.Matrix3(),
      reverse = new T.Matrix3();
    const p = new T.Vector3(),
      n = p.clone();
    root.updateWorldMatrix(true, true);
    inv.copy(root.matrixWorld).invert();
    function visit(mesh) {
      // Pendants and the spring carriage are already sized to the finished
      // joint. A second taper would turn their rotating wheels into ovals.
      if (omit.includes(mesh) || mesh.userData.chainRig || mesh.userData.springRig) return;
      if (mesh.isSprite) {
        // Glows are children of the metal setting. Move the light and
        // reduce its falloff together with the gem that casts it.
        local.multiplyMatrices(inv, mesh.parent.matrixWorld);
        p.copy(mesh.position).applyMatrix4(local);
        let i = 1;
        while (i < guide.length - 1 && guide[i][0] < p.y) i++;
        const a = guide[i - 1],
          b = guide[i],
          t = (p.y - a[0]) / (b[0] - a[0]);
        const wx = a[2] + (b[2] - a[2]) * t,
          wz = a[3] + (b[3] - a[3]) * t;
        mesh.position.set(p.x * wx, a[1] + (b[1] - a[1]) * t, p.z * wz).applyMatrix4(local.invert());
        mesh.scale.multiplyScalar(Math.sqrt(wx * wz));
      }
      if (mesh.isMesh) {
        const geo = mesh.geometry;
        const x = geo.attributes.position,
          vec = geo.attributes.normal;
        local.multiplyMatrices(inv, mesh.matrixWorld);
        back.copy(local).invert();
        normal.getNormalMatrix(local);
        reverse.getNormalMatrix(back);
        let band = 1;
        for (let i = 0; i < x.count; i++) {
          p.fromBufferAttribute(x, i).applyMatrix4(local);
          while (band > 1 && guide[band - 1][0] > p.y) band--;
          while (band < guide.length - 1 && guide[band][0] < p.y) band++;
          const a = guide[band - 1],
            b = guide[band],
            dy = 1 / (b[0] - a[0]);
          const s = (p.y - a[0]) * dy;
          const wx = a[2] + s * (b[2] - a[2]),
            wz = a[3] + s * (b[3] - a[3]);
          if (vec) {
            n.fromBufferAttribute(vec, i).applyMatrix3(normal);
            n.x /= wx;
            n.z /= wz;
            n.y = (n.y / dy - p.x * n.x * (b[2] - a[2]) - p.z * n.z * (b[3] - a[3])) / (b[1] - a[1]);
            n.applyMatrix3(reverse).normalize();
            vec.setXYZ(i, n.x, n.y, n.z);
          }
          p.set(p.x * wx, a[1] + s * (b[1] - a[1]), p.z * wz).applyMatrix4(back);
          x.setXYZ(i, p.x, p.y, p.z);
        }
        x.needsUpdate = true;
        if (vec) vec.needsUpdate = true;
        geo.boundingSphere = geo.boundingBox = null;
      }
      for (const o of mesh.children) visit(o);
    }
    visit(root);
  }
  function reforge(weapon, skin) {
    const pattern = skin === 5 ? Art.armaments.pole : Art.armaments.faces[skin];
    if (pattern) alter(weapon, pattern.guide);
  }
  function chest(upper) {
    alter(upper, trunk);
    // The tassets hang from the lower edge of the new belt. Their
    // pivots move too, so a high knee still moves the actual plate.
    for (const p of upper.userData.flaps || []) {
      const socket = p.position;
      socket.set(socket.x * 0.693, 1.282, socket.z * 0.745);
      p.children[0]?.position.copy(socket).multiplyScalar(-1);
    }
  }
  function helm(head, look) {
    head.position.set(0, body.head, 0.005);
    // An open sallet includes the moving skin and throat. Fit the closed
    // steel to that same brow and jaw, leaving room for lining at the ears.
    if (look?.helm) head.scale.set(0.821, body.skull, 0.83);
    else head.scale.set(0.741, 0.791, 0.762);
  }
  function shoulder(upper, d, skip) {
    alter(upper, sleeve, skip ? [skip] : []);
    upper.position.set(d * body.shoulder, body.acromion, 0);
  }
  // The display stand uses the very same joint-local cuts. In particular
  // neither the fingers nor the toe cap are part of the adjacent shell.
  function gauntlet(lower, fist, weapon) {
    alter(lower, forearm, [fist, weapon]);
    fist.position.y = -body.forearm;
    fist.scale.setScalar(0.812);
    if (weapon) weapon.position.y = -body.forearm;
  }
  function boot(shin, shoe, ankle) {
    alter(shin, greave, ankle ? [ankle] : []);
    if (!shoe) return;
    alter(shoe, sabaton);
    if (ankle) ankle.position.y = -body.tibia;
    else shoe.position.y = 0.475 - body.tibia;
  }
  function fit(upper, arms, legs, head, look) {
    chest(upper);
    helm(head, look);
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1,
        a = arms[i],
        l = legs[i];
      alter(l.thigh, thigh, [l.shin]);
      boot(l.shin, l.shoe, l.ankle);
      l.thigh.position.set(body.stance * d, body.hip, 0);
      l.shin.position.y = -body.femur;
      shoulder(a.upper, d, a.lower);
      gauntlet(a.lower, a.fist, a.weapon);
      a.lower.position.y = -body.humerus;
    }
  }
  return { body, fit, reforge, chest, shoulder, helm, gauntlet, boot };
})();
