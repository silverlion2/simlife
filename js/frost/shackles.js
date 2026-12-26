"use strict";
Art.shackles = (() => {
  const { T, pi, tau, Form, alloy, lit } = Art;
  const { sin, cos, max, min, sqrt } = Math;
  const C = FrostCanto;
  const clamp = (x) => min(1, max(0, x));
  const dark = alloy(0x242831),
    jade = alloy(0x336567),
    bronze = alloy(0x995531),
    gold = alloy(0xd99542),
    brass = alloy(0xffdca3),
    steel = alloy(0x8e9fac),
    hot = lit(0xff9e52),
    eye = lit(0x8bfdf6);

  // An actual pair of fairleads at the foot of the next binding. A hook
  // gives the waiting chain a floor contact before the windlass rises.
  function stay(parent, i) {
    const f = new Form(),
      [x, z] = C.points[i];
    f.rod(dark, 0, 0.026, 0, 0.917, 0.092, 0.921);
    f.hoop(gold, 0, 0.081, 0, 0.465, 0.046, pi / 2);
    f.hoop(steel, 0, 0.114, 0, 0.295, 0.055, pi / 2);
    f.hoop(bronze, 0, 0.179, 0, 0.197, 0.061);
    f.rock(eye, 0, 0.095, 0, 0.163, 0.144, 0.157);
    const obj = f.bake();
    obj.position.set(x, 0, z);
    parent.add(obj);
    return obj;
  }

  // Each strand is a single draw of alternating forged links. The taut
  // chain follows the actual two moving transforms. When cut, links on
  // opposite sides of the shear keep their neighbours and exchange forces.
  function chain(parent, whale, i) {
    const foot = stay(parent, i),
      [x, z] = C.points[i];
    const N = [31, 37, 35][i],
      cut = Math.ceil(N * 0.43);
    const geometry = new T.TorusGeometry(1, 0.314, 6, 14);
    const paint = new T.MeshPhongMaterial({ color: 0xffffff, specular: 0xf7ce87, shininess: 36 });
    const inst = new T.InstancedMesh(geometry, paint, N);
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    inst.frustumCulled = false;
    parent.add(inst);
    const brass = new T.Color(0xffbf6c),
      old = new T.Color(0xa76a35),
      iron = new T.Color(0x676f7a);
    const A = new T.Vector3(x, 0.18, z),
      B = new T.Vector3(),
      mid = new T.Vector3(),
      up = new T.Vector3(0, 1, 0),
      axis = new T.Vector3();
    const knots = Array.from({ length: N + 1 }, () => new T.Vector3()),
      oldKnots = knots.map((k) => k.clone());
    const M = new T.Object3D(),
      drift = new T.Vector3(),
      tmp = new T.Vector3(),
      l = new T.Vector3();
    let dropped = null,
      previous = null,
      segment = 0.29;
    function drape(t, active, rig, pull) {
      if (active && rig) rig.userData.hook.getWorldPosition(A);
      else A.set(x, 0.216, z);
      whale.userData.ties[i].getWorldPosition(B);
      segment = A.distanceTo(B) / N;
      const line = 0.67 + min(0.38, segment) * 1.37 - min(0.4, pull * 0.41);
      for (let j = 0; j <= N; j++) {
        const u = j / N,
          q = knots[j].lerpVectors(A, B, u);
        const bend = 4 * u * (1 - u);
        q.y -= bend * (line + 0.066 * sin(t * 3.26 - u * 7.3 + i));
        if (q.x * q.x + q.z * q.z < 86.49) q.y = max(q.y, 0.103 + 0.017 * (j % 2));
        q.x += bend * (0.089 * sin(t * 1.835 + i + u * 3.58) + 0.03 * pull * sin(t * 23.7 - 9.6 * u));
      }
    }
    function start(t) {
      dropped = t;
      for (let j = 0; j <= N; j++) {
        const s = j < cut ? -1 : 1,
          stretch = 1 - Math.abs(cut - j) / N;
        const p = oldKnots[j].copy(knots[j]);
        p.x -= (0.018 * s + 0.006 * cos(j * 1.913)) * stretch;
        p.y -= (0.027 + 0.011 * sin(j * 1.137)) * stretch;
        p.z += 0.033 * s * stretch;
      }
    }
    function fall() {
      for (let j = 0; j <= N; j++) {
        const prev = oldKnots[j],
          p = knots[j];
        drift.subVectors(p, prev).multiplyScalar(0.991);
        prev.copy(p);
        p.add(drift);
        p.y -= 0.00282;
        const floor = p.x * p.x + p.z * p.z < 86.94 ? 0.085 : -1.463;
        if (p.y < floor) {
          p.y = floor;
          prev.y = p.y + drift.y * 0.356;
          prev.x += drift.x * 0.28;
          prev.z += drift.z * 0.28;
        }
      }
      for (let k = 0; k < 5; k++) {
        for (let j = 0; j < N; j++) {
          if (j === cut - 1) continue;
          const a = knots[j],
            b = knots[j + 1];
          tmp.subVectors(b, a);
          const d = max(0.001, tmp.length());
          tmp.multiplyScalar((0.472 * (d - segment)) / d);
          a.add(tmp);
          b.sub(tmp);
        }
      }
    }
    function pose(t, c, rig, pull) {
      const broken = c.broken > i,
        active = !broken && c.phase === i;
      foot.visible = !active;
      if (!broken) drape(t, active, rig, pull);
      else {
        if (dropped === null) start(t);
        if (t - dropped > 1.761 || previous === null) {
          inst.visible = false;
          return;
        }
        for (let a = 0; a < min(12, Math.floor((t - dropped) * 72) - baked); a++) fall();
        baked = Math.floor((t - dropped) * 72);
      }
      previous = t;
      const weight = broken ? clamp((dropped + 1.761 - t) / 0.563) : 1;
      const burn = active ? 0.306 + 0.28 * pull : 0;
      paint.emissive.setRGB(burn, burn * 0.29, burn * 0.038);
      for (let j = 0; j < N; j++) {
        const q = knots[j],
          r = knots[j + 1];
        mid.lerpVectors(q, r, 0.5);
        l.subVectors(r, q);
        const d = max(0.01, l.length());
        axis.copy(l).divideScalar(d);
        M.quaternion.setFromUnitVectors(up, axis);
        M.rotateY(
          (j % 2 ? pi * 0.5 : 0) +
            0.417 +
            (0.419 * j) / N +
            0.081 * sin(3 * t + i + j * 0.427) +
            (broken ? (t - dropped) * sin(13 * j) * 4 : 0),
        );
        M.position.copy(mid);
        M.scale
          .set(0.107, d * 0.627, 0.123)
          .multiplyScalar((broken && j === cut - 1 ? 0.0001 : weight) * (active || broken ? 1 : 0.824));
        M.updateMatrix();
        inst.setMatrixAt(j, M.matrix);
        inst.setColorAt(j, active || broken ? (j % 2 ? old : brass) : j % 2 ? iron : old);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
    }
    let baked = 0;
    return { pose, inst, knots };
  }

  function sling(parent, s) {
    const foot = new Form(),
      f = new Form(),
      arc = new Form(),
      dart = new Form();
    const base = new T.Group();
    base.position.set(s * 10.7, 0, -1.82);
    parent.add(base);
    foot.turn(
      dark,
      0,
      0,
      0,
      [
        [0.806, 1.052],
        [0.933, 0.918],
        [1.072, 0.972],
        [1.17, 0.725],
        [1.24, 0.79],
        [1.394, 0.604],
        [1.413, 0],
      ],
      1,
      16,
    );
    foot.hoop(gold, 0, 1.154, 0, 0.824, 0.063, pi / 2);
    foot.hoop(bronze, 0, 1.297, 0, 0.706, 0.083, pi / 2);
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16;
      foot.box(j % 2 ? jade : gold, 0.92 * sin(a), 1.006, 0.92 * cos(a), 0.192, 0.233, 0.224, 0, a);
      foot.rock(brass, 0.959 * sin(a), 1.128, 0.959 * cos(a), 0.091, 0.09, 0.109);
    }
    base.add(foot.bake());
    f.box(bronze, 0, 0, 0.047, 0.571, 0.277, 2.78);
    f.box(dark, 0, 0.122, -0.021, 0.339, 0.134, 2.75);
    for (const d of [-1, 1]) {
      f.box(brass, 0.146 * d, 0.176, -0.059, 0.06, 0.076, 2.603);
      f.box(jade, 0.259 * d, 0.12, -0.051, 0.142, 0.243, 2.762);
      f.rock(steel, 0.289 * d, 0.082, 1.346, 0.239, 0.24, 0.251);
      f.beam(bronze, [0.33 * d, -0.355, 0], [0.524 * d, 0.01, -0.075], 0.192, 0.293);
      f.hoop(gold, 0.484 * d, 0.074, -0.134, 0.395, 0.093, 0, pi / 2);
      f.rod(dark, 0.499 * d, 0.074, -0.134, 0.704, 0.221, 0.703, 0, 0, pi / 2);
      f.rock(brass, 0.603 * d, 0.074, -0.134, 0.185, 0.242, 0.264);
      for (let j = 0; j < 4; j++) {
        const z = 0.695 - j * 0.542;
        f.box(gold, 0.263 * d, 0.058, z, 0.177, 0.367, 0.123);
        f.rock(hot, 0.234 * d, 0.229, z, 0.085, 0.064, 0.077);
      }
      for (let j = 0; j < 2; j++)
        arc.sweep(
          j ? gold : jade,
          [
            [0.189 * d, 0.06 + j * 0.126, 1.128, 0.14],
            [0.626 * d, 0.071 + j * 0.114, 1.278, 0.166],
            [1.16 * d, 0.16 + j * 0.108, 0.918, 0.129],
            [1.518 * d, 0.179 + j * 0.086, 0.508, 0.09],
            [1.701 * d, 0.221 + j * 0.051, 0.405, 0.034],
          ],
          6,
        );
      arc.rock(brass, d * 1.515, 0.263, 0.519, 0.181, 0.366, 0.237);
    }
    f.hoop(gold, 0, 0.411, -1.056, 0.239, 0.036);
    dart.beam(steel, [0, 0.315, -1.275], [0, 0.315, 1.531], 0.107, 0.101, true);
    dart.tip(brass, 0, 0.315, 1.593, 0.346, 0.703, 0.338, pi / 2);
    dart.tip(hot, 0, 0.315, 1.83, 0.153, 0.362, 0.151, pi / 2);
    const spark = dart.glow(0, 0.325, 1.905, 0xff7325, 1.327, 0.55);
    const swivel = f.bake(),
      bow = arc.bake(),
      shaft = dart.bake();
    swivel.add(bow, shaft);
    base.add(swivel);
    const cords = [-1, 1].map(() => {
      const cord = new T.Mesh(
        new T.CylinderGeometry(0.019, 0.018, 1, 5),
        new T.MeshPhongMaterial({ color: 0xe1b36c }),
      );
      swivel.add(cord);
      return cord;
    });
    const up = new T.Vector3(0, 1, 0),
      v = new T.Vector3(),
      a = new T.Vector3(),
      b = new T.Vector3();
    function pose(t, c) {
      const p = c.attacks.find((p) => p.kind === 1 && p.sign === s && p.age >= 0);
      const pull = p ? clamp(p.age / p.wind) : 0,
        fire = p && p.age >= p.wind;
      const u = fire ? clamp((p.age - p.wind) * 4.268) : 0,
        kick = sin(pi * sqrt(u)) * 0.294;
      const aim = p ? Math.atan2(p.dx, p.dz) : -s * 1.43 + 0.195 * sin(0.72 * t);
      swivel.rotation.set(0.035 + 0.053 * pull - kick * 0.376, aim, 0, "YXZ");
      swivel.position.set(-sin(aim) * kick, 1.598, -cos(aim) * kick);
      bow.scale.z = 1 - 0.42 * (fire ? 0 : pull);
      shaft.visible = !fire;
      shaft.position.z = 0.533 - 0.748 * pull;
      spark.material.opacity = 0.217 + pull * 0.754;
      for (let j = 0; j < 2; j++) {
        a.set((j ? 1 : -1) * 1.7, 0.221, 0.405 * bow.scale.z);
        b.set(0, 0.31, fire ? 0.313 : -0.742 - 0.748 * pull);
        const cord = cords[j];
        cord.position.lerpVectors(a, b, 0.5);
        cord.scale.y = v.subVectors(b, a).length();
        cord.quaternion.setFromUnitVectors(up, v.normalize());
      }
    }
    return pose;
  }
  return { chain, sling };
})();
