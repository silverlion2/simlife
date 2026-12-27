"use strict";
// The streets are part of the rendered town. Only the hero's stance,
// footprint decals and ground marker need to follow their relief. The
// navigation grid, save and weapon calculations remain in world XZ.
Art.stairs = (() => {
  const { T } = Art;
  const { sin, cos, max, min, sqrt, round } = Math;
  const local = new T.Matrix4(),
    inverse = new T.Matrix4(),
    point = new T.Vector3();
  // Keep a compact underside of the worn boot, including the projecting
  // lip on the heel and the metal point on a turned sabaton. Grain is
  // finer than the sole's clearance. Build it only on the first street.
  function insole(actor, sole) {
    const ankle = sole.leg.ankle;
    ankle.updateWorldMatrix(true, true);
    inverse.copy(ankle.matrixWorld).invert();
    const bins = new Map();
    for (const part of actor.userData.hitSurface.parts) {
      let joint = part.joint;
      while (joint && joint !== ankle) joint = joint.parent;
      if (!joint) continue;
      local.multiplyMatrices(inverse, part.joint.matrixWorld);
      for (let i = 0; i < part.p.length; i += 3) {
        const { x, y, z } = point.fromArray(part.p, i).applyMatrix4(local);
        const id = round(x * 96) + 256 * round(z * 96);
        const prev = bins.get(id);
        if (!prev || y < prev[1]) bins.set(id, [x, y, z]);
      }
    }
    return new Float32Array(
      Array.from(bins.values())
        .sort((a, b) => a[1] - b[1])
        .flat(),
    );
  }

  function measure(actor, body, p, s, c, ground) {
    const size = actor.scale.y;
    // A long stride can reach the mechanical limit of a straight knee.
    // Use the same horizontal ankle position as the two-bone leg solver.
    const hip = p.leg.thigh.position,
      foot = p.target;
    const hx = hip.x + body.position.x,
      hy = hip.y + body.position.y,
      hz = hip.z + body.position.z;
    const dx = foot.x - hx,
      dz = foot.z - hz;
    const span = p.l1 + p.l2 - 0.0009,
      delta = dx * dx + dz * dz;
    const flat = max(0, span * span - (hy - foot.y) ** 2);
    const k = delta > flat ? sqrt(flat / delta) : 1;
    const tx = hx + k * dx,
      tz = hz + k * dz;
    const ox = actor.position.x + size * (tx * c + tz * s);
    const oz = actor.position.z + size * (tz * c - tx * s);
    const yaw = actor.rotation.y + p.turn;
    const rs = sin(yaw),
      rc = cos(yaw),
      sn = sin(p.tilt),
      cs = cos(p.tilt);
    p.ax = ox;
    p.az = oz;
    const highest = ground.high?.(ox, oz, size * 0.433) ?? Infinity;
    let extra = 0;
    const sample = highest > 0 ? (p.insole ??= insole(actor, p)) : null;
    for (let i = 0; sample && i < sample.length; i += 3) {
      const x = sample[i],
        y = sample[i + 1],
        z = sample[i + 2];
      const relief = p.contact + y * cs - z * sn;
      if ((extra + relief) * size >= highest) continue;
      const forward = y * sn + z * cs;
      const floor = ground(ox + size * (x * rc + forward * rs), oz + size * (forward * rc - x * rs));
      extra = max(extra, floor / size - relief);
      if (extra * size >= highest - 1e-7) break;
    }
    p.rise = extra < 1e-6 ? 0 : extra;
    p.room = max(0, sqrt(max(0.0176, span * span - k * k * delta)) - (hy - foot.y));
  }

  // Sample the flight of the unweighted foot in front of the leading
  // edge. A planted heel cannot lift simply because a stair is nearby.
  function swing(p, f, path, size, delta, ground) {
    let target = p.rise;
    const gap = p.target.y;
    if (delta > 0) {
      const push = !f.down || (!f.strike && p.contact > 0.151 && f.pitch > 0);
      const s = path.dx,
        c = path.dz;
      const d = path.travel;
      const distance = min(1.48, 0.19 + d * 0.211);
      if (
        push &&
        d > 0.65 &&
        (!ground.high || ground.high(p.ax, p.az, distance + 0.2) > target * size + 0.021)
      ) {
        const width = size * 0.078;
        for (let a = 0.08; a < distance; a += 0.107) {
          const x = p.ax + a * s,
            z = p.az + a * c;
          const top = max(
            ground(x + c * width, z - s * width),
            ground(x - c * width, z + s * width),
            ground(x, z),
          );
          const reach = max(0, a - 0.185) / distance;
          target = max(target, (top / size) * (1 - reach) - 0.018 - 0.091 * reach);
        }
      }
      // A swinging heel can already be well above the step. Reserve
      // enough room for the leading lip without adding two full lifts.
      const clear = max(0, f.clearance - 0.016);
      if (target > 0 || p.extra > 0) {
        const required = max(0, p.rise - clear);
        target = min(target - min(0.91 * clear, 0.271 * target), max(0, p.lastStep - gap + delta * 6.83));
        target = max(target, required, p.lastStep - gap - delta * 5.76);
        if (!push && p.extra > p.rise + 0.008 && !f.strike) target = max(target, p.extra - delta * 3.68);
      }
    }
    if (path.hold) target = p.extra;
    p.clearance = target - p.rise + f.clearance;
    p.extra = target;
    p.lastStep = gap + target;
  }
  // A steep descent can leave the ankle in the air for a few extra
  // frames. Hold the cosmetic step counter, foley and dust until the
  // real sole touches down. Nothing here touches the World simulation.
  function land(p, f, state, dt) {
    if (state.path.hold) return;
    if (!dt || f.strike || state.t > p.until) p.pending = 0;
    if (p.clearance > 0.017) {
      if (f.strike) {
        p.pending = f.strike;
        p.sound = f.kind;
        p.until = state.t + 0.146;
        f.strike = 0;
        f.kind = "";
        state.steps--;
      }
      f.scuff = null;
    } else if (p.pending && f.down) {
      f.strike = p.pending;
      f.kind = p.sound;
      p.pending = 0;
      state.steps++;
    }
  }
  function stand(actor, body, soles, state) {
    const ground = actor.userData.paving;
    if (!ground) return;
    const s = sin(actor.rotation.y),
      c = cos(actor.rotation.y);
    const { x, z } = actor.position,
      size = actor.scale.y;
    const path = (state.path ??= { t: -Infinity, x, z, travel: 0, dx: s, dz: c, lift: 0 });
    const elapsed = state.t - path.t,
      dx = x - path.x,
      dz = z - path.z;
    const travel = Math.hypot(dx, dz);
    const dt = path.ground === ground && elapsed > 0 && elapsed < 0.265 && travel < 3.1 ? elapsed : 0;
    path.hold = path.ground === ground && elapsed === 0 && travel === 0;
    if (dt && travel > 1e-5) {
      path.dx = dx / travel;
      path.dz = dz / travel;
      path.travel = travel / dt;
    } else if (!path.hold) path.travel = 0;
    path.t = state.t;
    path.x = x;
    path.z = z;
    path.ground = ground;
    const [a, b] = soles;
    for (let i = 0; i < 2; i++) {
      const p = soles[i];
      measure(actor, body, p, s, c, ground);
      swing(p, state.feet[i], path, size, dt, ground);
      land(p, state.feet[i], state, dt);
    }
    // Neither leg may need to stretch to support the lift. Knees absorb
    // each stair separately, while the trunk sees a broad footprint.
    let lift = 0;
    if (path.hold) lift = path.lift;
    else if (a.extra || b.extra) {
      let sum = ground(x, z) * 3,
        denom = 3;
      for (let j = 1; j < 6; j++) {
        const w = 1.3 - j * 0.18;
        const dx = path.dx * j * 0.207,
          dz = path.dz * j * 0.207;
        sum += w * (ground(x + dx, z + dz) + ground(x - dx, z - dz));
        denom += 2 * w;
      }
      const goal = (0.65 * sum) / (denom * size) + 0.35 * min(a.extra, b.extra);
      lift = dt ? min(path.lift + dt * 2.29, max(path.lift - dt * 2.61, goal)) : goal;
      const limit = min(a.extra + a.room, b.extra + b.room);
      // A steep step can be taller than the spare length in an
      // extended leg. Protect the plant at that point of the stride.
      lift = min(lift, limit);
    }
    path.lift = lift;
    actor.position.y = lift * size;
    for (const p of soles) p.target.y += p.extra - lift;
  }
  // Each mark lies in the local XY plane with its normal rotated up.
  // Lifting the whole circle by the centre sample would still cut half
  // of it off at a stair. Project both rims and the contact shadow.
  function project(mesh, actor, ground) {
    let previous = mesh.userData.relief;
    if (!ground && !previous) return;
    if (ground && actor && !previous) {
      const plane = mesh.geometry;
      if (plane.parameters.widthSegments === 1) {
        mesh.geometry = new T.PlaneGeometry(plane.parameters.width, plane.parameters.height, 10, 8);
        plane.dispose();
      }
    }
    const x = actor ? actor.position.x : mesh.position.x;
    const z = actor ? actor.position.z : mesh.position.z;
    const y = actor ? actor.position.y : 0;
    const yaw = actor ? actor.rotation.y : 0;
    const scale = actor ? actor.scale.y : mesh.scale.x;
    if (
      previous &&
      previous.ground === ground &&
      previous.x === x &&
      previous.z === z &&
      previous.y === y &&
      previous.yaw === yaw &&
      previous.scale === scale
    )
      return;
    const position = mesh.geometry.attributes.position;
    const s = sin(yaw) * scale,
      c = cos(yaw) * scale;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i);
      const h = ground ? ground(x + u * c - v * s, z - u * s - v * c) : 0;
      position.setZ(i, (h - y) / scale);
    }
    position.needsUpdate = true;
    mesh.userData.relief = ground ? Object.assign(previous || {}, { ground, x, z, y, yaw, scale }) : null;
  }
  function marks(view) {
    const { hero, ring } = view,
      ground = hero.userData.paving;
    if (!ground && !ring.userData.relief && !hero.userData.contactShade?.userData.relief) return;
    project(ring, null, ground);
    const shade = (hero.userData.contactShade ??= hero.children.find((o) => o.userData.floorContact));
    if (shade) project(shade, hero, ground);
  }
  return { stand, marks };
})();
