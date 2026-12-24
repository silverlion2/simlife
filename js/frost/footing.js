"use strict";
// Analytic two-link IK. Build the contact profile from the equipped
// sabaton, including raised toe fittings. The sole can roll without
// shearing a rigid metal greave or touching combat hit detection.
Art.footing = (() => {
  const { T } = Art;
  const { sin, cos, sqrt, min, max, abs } = Math;
  const cap = (v, a, b) => min(b, max(a, v));
  const a = new T.Vector3(),
    b = a.clone(),
    v = a.clone(),
    knee = a.clone(),
    y = a.clone(),
    x = a.clone(),
    z = a.clone();
  const frame = new T.Matrix4(),
    inv = new T.Matrix4(),
    spin = new T.Quaternion(),
    angles = new T.Euler();
  // Lower hull in each ankle's sagittal plane. Contact cost is constant
  // with respect to the tessellation of the boot.
  function rim(parts, ankle) {
    const profile = [];
    inv.copy(ankle.matrixWorld).invert();
    for (const part of parts) {
      let n = part.joint;
      while (n && n !== ankle) n = n.parent;
      if (!n) continue;
      frame.multiplyMatrices(inv, part.joint.matrixWorld);
      const p = part.p;
      for (let i = 0; i < p.length; i += 3) {
        v.fromArray(p, i).applyMatrix4(frame);
        if (v.y < 0.019) profile.push([v.z, v.y]);
      }
    }
    const hull = [];
    profile.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const p of profile) {
      let n = hull.length;
      if (n && p[0] === hull[n - 1][0]) continue;
      while (n >= 2) {
        const a = hull[n - 2],
          b = hull[n - 1];
        if ((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0]) > 1e-9) break;
        hull.pop();
        n--;
      }
      hull.push(p);
    }
    return new Float32Array(hull.flat());
  }
  function fit(f, sole, margin = 0.011) {
    const s = sin(f.pitch),
      c = cos(f.pitch),
      ring = sole.rim;
    let height = 0,
      offset = 0;
    // Find the lowest vertex after the pitch. Translate around that
    // point to compensate for the horizontal displacement of the toe.
    for (let i = 0; i < ring.length; i += 2) {
      const z = ring[i],
        y = ring[i + 1],
        h = z * s - y * c;
      if (height < h) {
        height = h;
        offset = z * (1 - c) - y * s;
      }
    }
    const az = sin(f.turn),
      bz = cos(f.turn);
    sole.target.set(f.x + offset * az, height + f.clearance + margin, f.z + offset * bz);
    sole.contact = height;
    sole.tilt = f.pitch;
    sole.turn = f.turn;
  }
  function bend(sole, hip, foot, turn, pole = 1) {
    const { l1, l2, leg } = sole;
    v.subVectors(foot, hip);
    const dist = max(0.001, v.length());
    v.multiplyScalar(1 / dist);
    const reach = cap(dist, abs(l1 - l2) + 0.001, l1 + l2 - 0.0001);
    const along = (reach * reach + l1 * l1 - l2 * l2) / (2 * reach);
    // The pole vector points in the direction of the boot, opening
    // the knee outward a little at a wide guard.
    x.set(sin(turn), 0, cos(turn)).cross(v).normalize();
    z.crossVectors(v, x).normalize();
    knee
      .copy(hip)
      .addScaledVector(v, along)
      .addScaledVector(z, pole * sqrt(max(0, l1 * l1 - along * along)));
    y.subVectors(hip, knee).normalize();
    z.crossVectors(x, y);
    leg.thigh.quaternion.setFromRotationMatrix(frame.makeBasis(x, y, z));
    leg.shin.rotation.set(
      pole * Math.acos(cap((reach * reach - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)),
      0,
      0,
    );
    spin.copy(leg.thigh.quaternion).multiply(leg.shin.quaternion).invert();
    leg.ankle.quaternion.setFromEuler(angles.set(sole.tilt, sole.turn, 0, "YXZ")).premultiply(spin);
  }
  function bind(actor, body, legs) {
    const state = FrostFootwork.create();
    actor.updateMatrixWorld(true);
    const soles = legs.map((leg) => ({
      leg,
      rim: rim(actor.userData.hitSurface.parts, leg.ankle),
      target: new T.Vector3(),
      l1: -leg.shin.position.y,
      l2: -leg.ankle.position.y,
      prev: new T.Quaternion(),
      shin: new T.Quaternion(),
      boot: new T.Quaternion(),
    }));
    let lastY = 0,
      live = false;
    actor.userData.footsteps = { state, soles };
    function begin(u, t) {
      if (u.fall) {
        state.t = -Infinity;
        for (const f of state.feet) f.strike = 0;
        return null;
      }
      return FrostFootwork.advance(state, u, t, actor.scale.y);
    }
    function place(u) {
      if (u.fall) {
        // Ease the last planted pose into the authored knee buckle.
        if (!live) return;
        const w = max(0, 1 - u.fall / 0.156) ** 2;
        for (const o of soles) {
          o.leg.thigh.quaternion.slerp(o.prev, w);
          o.leg.shin.quaternion.slerp(o.shin, w);
          o.leg.ankle.quaternion.slerp(o.boot, w);
        }
        body.position.y += (lastY + 0.017) * w;
        return;
      }
      const limit = body.position.y - 0.164;
      for (let i = 0; i < 2; i++) {
        const f = state.feet[i],
          p = soles[i];
        fit(f, p);
        const hip = p.leg.thigh.position,
          target = p.target;
        const dx = target.x - hip.x,
          dz = target.z - hip.z;
        const maxRise = sqrt(max(0.0176, (p.l1 + p.l2 - 0.002) ** 2 - dx * dx - dz * dz));
        body.position.y = min(body.position.y, max(limit, maxRise + target.y - hip.y));
      }
      for (let i = 0; i < 2; i++) {
        const f = state.feet[i],
          p = soles[i],
          l = p.leg;
        a.copy(l.thigh.position).add(body.position);
        b.copy(p.target);
        const flat = (p.l1 + p.l2 - 0.0009) ** 2 - (a.y - b.y) ** 2;
        const side = b.x - a.x,
          front = b.z - a.z;
        const delta = side * side + front * front;
        if (delta > flat) {
          const w = sqrt(max(0, flat) / delta);
          b.x = a.x + side * w;
          b.z = a.z + front * w;
        }
        // Retain the turn of the combat pose without dragging the
        // planted boot when the torso drives a heavy cut.
        const swivel = cap(l.thigh.rotation.y - f.d * 0.18, -0.35, 0.35);
        bend(p, a, b, f.turn + f.d * 0.071 + swivel * 0.391);
        p.prev.copy(l.thigh.quaternion);
        p.shin.copy(l.shin.quaternion);
        p.boot.copy(l.ankle.quaternion);
      }
      live = true;
      lastY = body.position.y;
    }
    return { begin, place };
  }
  return { bind, rim, fit, bend };
})();
