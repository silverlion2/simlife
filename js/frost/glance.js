"use strict";
// A wide sword can strike anywhere along its cutting edge. Solve for a
// reachable grip whose blade skims the surface. Hit tests and proc rolls
// are complete before this visual constraint is built.
Art.glance = (() => {
  const { T } = Art;
  const { min, max, sqrt, sin, cos, abs } = Math;
  const vec = () => new T.Vector3();
  const clamp = (x, a, b) => min(b, max(a, x));
  // A scratch grid coalesces coincident corners, bevels and split normals
  // on the portion of the defence within a blade length of the contact.
  const cells = new Uint16Array(64 ** 3);
  let tag = 0;
  let work = new Float32Array(3 * 8192);
  const matrix = new T.Matrix4();
  const center = vec(),
    local = vec();
  function cloud(actor, spot, angle) {
    const v = actor.userData.hitSurface.geom.attributes;
    const data = v.position.array;
    if (++tag > 65535) {
      cells.fill(0);
      tag = 1;
    }
    let count = 0;
    // Coordinates relative to the contact, in the attacker's heading.
    matrix.makeRotationY(-angle);
    center.copy(spot.world).applyMatrix4(matrix);
    matrix.setPosition(-center.x, -center.y, -center.z).multiply(actor.matrixWorld);
    const m = matrix.elements;
    for (let i = 0; i < data.length; i += 3) {
      if (v.finish.array[i / 3] === 2) continue;
      const a = data[i],
        b = data[i + 1],
        c = data[i + 2];
      const x = a * m[0] + b * m[4] + c * m[8] + m[12],
        y = a * m[1] + b * m[5] + c * m[9] + m[13],
        z = a * m[2] + b * m[6] + c * m[10] + m[14];
      if (x * x + y * y + z * z > 3.96) continue;
      const index = ((x * 16 + 32) | 0) + 64 * ((y * 16 + 32) | 0) + 4096 * ((z * 16 + 32) | 0);
      if (cells[index] === tag) continue;
      cells[index] = tag;
      if (count === work.length) {
        const larger = new Float32Array(work.length * 2);
        larger.set(work);
        work = larger;
      }
      work[count++] = x;
      work[count++] = y;
      work[count++] = z;
    }
    return { actor, cloud: work.slice(0, count), pick: matrix.clone().invert() };
  }
  function capture(g, actor, p, spot, preview = false) {
    const cut = g.art?.cut;
    if (
      p.defender ||
      p.source !== "blade" ||
      p.block ||
      cut?.id !== 0 ||
      (!preview && cut.bite?.point !== p.point)
    )
      return null;
    const angle = cut.angle;
    const { cloud: points, pick } = cloud(actor, spot, angle);
    const dx = spot.world.x - p.x,
      dz = spot.world.z - p.z;
    local
      .set(
        dx * cos(angle) - dz * sin(angle),
        cut.overhead ? 0.61 : clamp((spot.world.y - 1.25) * 0.32, -0.19, 0.147),
        min(-0.137, dx * sin(angle) + dz * cos(angle)),
      )
      .normalize();
    const normal = spot.surface.clone().applyAxisAngle(up, -angle);
    if (normal.dot(local) > 0.05) local.lerp(normal, 0.224).normalize();
    const old = previews.get(cut);
    const lead =
      !preview && old?.actor === actor && spot.world.distanceTo(old.point) < 0.427 ? old.result : null;
    return {
      actor,
      pick,
      lead,
      sign: cut.sign,
      overhead: cut.overhead,
      cloud: points,
      normal: local.clone(),
      rare: g.s.equip[0]?.tier === 3,
    };
  }
  // Longitudinal section in metres, including the raised metal edge.
  function width(q, rare) {
    if (q > 1.716) return max(0.003, (1.92 - q) * (rare ? 0.554 : 0.225));
    if (rare) return q < 1.61 ? 0.109 : 0.113;
    return 0.082 - 0.022 * clamp((q - 0.49) / 1.19, 0, 1);
  }
  const up = vec().set(0, 1, 0);
  const relative = vec(),
    base = vec(),
    across = vec(),
    vertical = vec(),
    axis = vec(),
    out = vec(),
    flat = vec();
  const arm = vec(),
    hand = vec(),
    goal = vec(),
    socket = vec(),
    reach = vec();
  const radius = 0.834;
  // Rank plausible grips before querying individual triangles. Keep
  // enough slots for the cone, its centre and the estimated approach.
  const candidates = Array.from({ length: 384 }, () => ({
    hand: vec(),
    axis: vec(),
    rotation: new T.Quaternion(),
    cost: 0,
  }));
  const lowerCost = (a, b) => a.cost - b.cost;
  const order = [];
  // Corner samples cheaply eliminate most grips. Confirm improving
  // candidates on triangles too. A thin tip can otherwise slip through
  // the middle of a large face without going near any of its corners.
  const line = new T.Ray(),
    cornerA = vec(),
    cornerB = vec(),
    cornerC = vec(),
    crossing = vec();
  const low = vec(),
    high = vec(),
    extreme = vec();
  const rayStart = vec();
  function clearEdge(skin) {
    return clearLine(skin, rayStart.subVectors(hand, socket), axis, 1.928);
  }
  // A single contact pose may test several plausible wrist angles.
  // Build tight boxes in the same coordinates as the actual triangles,
  // including dents, once per baked pose. Skip glows before scanning.
  const envelopes = new WeakMap();
  function bands(data) {
    const { parts, geom } = data;
    const { position, finish } = geom.attributes;
    let cache = envelopes.get(data);
    if (!cache) {
      cache = { version: -1, ready: false, spans: null };
      envelopes.set(data, cache);
    }
    // Most poses need one query. Defer the index until a second ray.
    if (cache.version !== position.version) {
      cache.version = position.version;
      cache.ready = false;
      return null;
    }
    if (cache.ready) return cache.spans;
    if (!cache.spans) {
      const spans = parts
        .filter((part) => finish.array[part.offset / 3] !== 2)
        .map((part) => ({
          offset: part.offset,
          end: part.offset + part.p.length,
          first: part.indexStart,
          last: part.indexStart + part.indexCount,
          box: new T.Box3(),
        }));
      cache.spans = spans;
    }
    const spans = cache.spans;
    cache.ready = true;
    const p = position.array;
    for (let j = 0; j < spans.length; j++) {
      const { offset, end, box } = spans[j];
      let x0 = Infinity,
        y0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity,
        z1 = -Infinity;
      for (let i = offset; i < end; i += 3) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        x0 = min(x0, x);
        y0 = min(y0, y);
        z0 = min(z0, z);
        x1 = max(x1, x);
        y1 = max(y1, y);
        z1 = max(z1, z);
      }
      box.min.set(x0, y0, z0);
      box.max.set(x1, y1, z1);
    }
    return spans;
  }
  const segment = new T.Box3(low, high);
  function clearLine(skin, start, direction, length) {
    const { actor, pick } = skin;
    const geom = actor.userData.hitSurface.geom;
    const points = geom.attributes.position.array,
      indices = geom.index.array,
      finish = geom.attributes.finish.array;
    const reach = length / actor.scale.x;
    line.origin.copy(start).applyMatrix4(pick);
    line.direction.copy(direction).transformDirection(pick);
    extreme.copy(line.origin).addScaledVector(line.direction, reach);
    low.copy(line.origin).min(extreme);
    high.copy(line.origin).max(extreme);
    const segments = bands(actor.userData.hitSurface);
    for (let j = 0, n = segments ? segments.length : 1; j < n; j++) {
      let first = 0,
        last = indices.length;
      if (segments) {
        const span = segments[j];
        if (!segment.intersectsBox(span.box) || !line.intersectsBox(span.box)) continue;
        first = span.first;
        last = span.last;
      }
      for (let i = first; i < last; i += 3) {
        const a = indices[i] * 3,
          b = indices[i + 1] * 3,
          c = indices[i + 2] * 3;
        if (
          (points[a] < low.x && points[b] < low.x && points[c] < low.x) ||
          (points[a] > high.x && points[b] > high.x && points[c] > high.x) ||
          (points[a + 1] < low.y && points[b + 1] < low.y && points[c + 1] < low.y) ||
          (points[a + 1] > high.y && points[b + 1] > high.y && points[c + 1] > high.y) ||
          (points[a + 2] < low.z && points[b + 2] < low.z && points[c + 2] < low.z) ||
          (points[a + 2] > high.z && points[b + 2] > high.z && points[c + 2] > high.z) ||
          finish[indices[i]] === 2
        )
          continue;
        cornerA.fromArray(points, a);
        cornerB.fromArray(points, b);
        cornerC.fromArray(points, c);
        if (
          line.intersectTriangle(cornerA, cornerB, cornerC, false, crossing) &&
          line.origin.distanceToSquared(crossing) < reach * reach
        )
          return false;
      }
    }
    return true;
  }
  function solve(mark, body, upper, main, desired) {
    const skin = mark.skin;
    if (!skin) return null;
    if (skin.solved !== undefined) return skin.solved;
    const { normal, cloud, rare, lead } = skin;
    socket.set(mark.x, mark.y, mark.z).sub(body.position);
    arm.copy(main.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    relative.subVectors(socket, arm);
    goal.subVectors(socket, desired);
    const length = relative.length();
    if (length < 0.03 || length > 2.84) {
      skin.cloud = null;
      return (skin.solved = false);
    }
    base.copy(relative).normalize();
    across.crossVectors(up, base);
    if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
    across.normalize();
    vertical.crossVectors(base, across);
    order.length = 0;
    function offer(cost) {
      const q = candidates[order.length];
      q.cost = cost;
      q.hand.copy(hand);
      q.axis.copy(axis);
      q.rotation.setFromRotationMatrix(matrix.makeBasis(out, axis, flat));
      order.push(q);
    }
    // Test a cone bounded by the sphere the arm can actually reach.
    // On every ray, the two line/sphere intersections bound the part
    // of the blade that can sit on the target.
    function continuity() {
      return lead ? 1.64 * hand.distanceToSquared(lead.hand) + 3.75 * (1 - axis.dot(lead.axis)) : 0;
    }
    function reachPoint() {
      // When only the point can reach, its contact lies ahead of the
      // shaft. Test the whole taper, without extending the edge past it.
      const station = 1.937;
      hand.copy(socket).addScaledVector(axis, -station);
      const d = hand.distanceToSquared(arm);
      if (d > 0.84 ** 2 || d < 0.165 ** 2 || hand.z < -0.127 || (hand.z < 0.38 && abs(hand.x) < 0.49))
        return false;
      const cost =
        continuity() + 0.111 + hand.distanceToSquared(desired) * 0.227 + max(0, 0.41 - hand.z) * 0.283;
      for (let j = 0; j < cloud.length; j += 3) {
        const x = cloud[j],
          y = cloud[j + 1],
          z = cloud[j + 2];
        const axial = x * axis.x + y * axis.y + z * axis.z;
        const t = station + axial;
        if (t < 0.137 || t > 1.925) continue;
        const pad = t < 0.461 ? 0.171 : width(t, rare) + 0.017;
        if (x * x + y * y + z * z - axial * axial < pad * pad) return false;
      }
      offer(cost);
      return true;
    }
    function candidate() {
      const l = relative.dot(axis);
      if (l < -0.238 || axis.y < -0.748) return;
      out.copy(normal).addScaledVector(axis, -normal.dot(axis));
      if (out.lengthSq() < 1e-6) return;
      out.normalize();
      flat.crossVectors(out, axis);
      if (length > 1.09) reachPoint();
      const outer = l + sqrt(max(0, radius * radius - length * length + l * l + 0.11));
      if (outer < 0.497) return;
      const predicted = clamp(outer, 0.623, 1.875);
      const pad = width(predicted, rare) + 0.014;
      reach.copy(relative).addScaledVector(out, pad);
      const bound = radius * radius - reach.lengthSq() + l * l;
      if (bound < 0) return;
      const t0 = max(0.512, l - sqrt(bound)),
        t1 = min(1.91, l + sqrt(bound));
      if (t0 > t1) return;
      const cross = normal.dot(axis);
      // Both grip stations use the same narrow cross-section of the
      // defence. Project each cell once, even when testing the end of
      // the reachable range as well as the wrist's preferred location.
      const first = clamp(max(0.835, goal.dot(axis)), t0, t1);
      const second = t1 >= 1.44 && t1 - first >= 0.072;
      let shift0 = width(first, rare) + 0.011;
      let shift1 = second ? width(t1, rare) + 0.011 : Infinity;
      for (let j = 0; j < cloud.length; j += 3) {
        const x = cloud[j],
          y = cloud[j + 1],
          z = cloud[j + 2];
        const side = abs(x * flat.x + y * flat.y + z * flat.z);
        if (side > 0.087) continue;
        const h = x * out.x + y * out.y + z * out.z;
        if (h < -0.165) continue;
        const projection = x * axis.x + y * axis.y + z * axis.z;
        const at = first + projection;
        if (at >= 0.153 && at <= 1.935)
          shift0 = max(shift0, h + (at < 0.436 ? 0.21 : width(at, rare)) + 0.01 - 0.81 * side);
        if (second) {
          const end = t1 + projection;
          if (end >= 0.153 && end <= 1.935)
            shift1 = max(shift1, h + (end < 0.436 ? 0.21 : width(end, rare)) + 0.01 - 0.81 * side);
        }
        if (shift0 > 0.361 && shift1 > 0.361) return;
      }
      for (let pass = 0; pass < 2; pass++) {
        const t = pass ? t1 : first;
        const r = width(t, rare) + 0.011;
        const shift = pass ? shift1 : shift0;
        if (shift > 0.361) continue;
        hand.copy(socket).addScaledVector(out, shift).addScaledVector(axis, -t);
        const d = hand.distanceToSquared(arm);
        if (d > 0.841 ** 2 || d < 0.16 ** 2 || hand.z < -0.083 || (hand.z < 0.32 && abs(hand.x) < 0.473))
          continue;
        const torso = max(0, 0.432 - hand.z) * max(0, 0.626 - abs(hand.x));
        const mismatch = axis.dot(goal) / max(0.02, goal.length());
        const cost =
          continuity() +
          max(0, shift - r - 0.063) * 25.11 +
          (!skin.overhead ? max(0, -skin.sign * axis.x) * 0.331 : 0) +
          (shift - r) * 6.83 +
          hand.distanceToSquared(desired) * 0.399 +
          torso * 3.176 +
          max(0, hand.y - 1.935) * 2.68 +
          max(0, -cross) * max(0, 1.91 - t) * 0.164 +
          (1 - mismatch) * 0.127 +
          abs(t - 1.39) * 0.024;
        offer(cost);
      }
    }
    if (lead) {
      axis.copy(lead.axis);
      candidate();
    }
    axis.copy(base);
    candidate();
    const cone = Math.asin(min(1, (radius + 0.145) / length));
    for (let j = 1; j <= 7; j++) {
      const theta = (cone * j) / 7;
      const n = 8 + j * 2;
      for (let i = 0; i < n; i++) {
        const angle = i * ((Math.PI * 2) / n);
        axis
          .copy(base)
          .multiplyScalar(cos(theta))
          .addScaledVector(across, cos(angle) * sin(theta))
          .addScaledVector(vertical, sin(angle) * sin(theta));
        candidate();
      }
    }
    skin.cloud = null;
    order.sort(lowerCost);
    const chosen = order.find((q) => {
      axis.copy(q.axis);
      hand.copy(q.hand);
      return clearEdge(skin);
    });
    if (!chosen) return (skin.solved = false);
    const best = { hand: chosen.hand.clone(), axis: chosen.axis.clone(), rotation: chosen.rotation.clone() };
    // Preserve the same face of a double-edged sword throughout a stroke.
    const lateral = vec().set(1, 0, 0).applyQuaternion(best.rotation);
    const reference = lead
      ? vec().set(1, 0, 0).applyQuaternion(lead.rotation)
      : skin.overhead
        ? vec().set(0, -1, 0)
        : vec().set(1, 0, 0);
    if (lateral.dot(reference) < 0) best.rotation.multiply(new T.Quaternion().setFromAxisAngle(up, Math.PI));
    skin.solved = best;
    return skin.solved;
  }

  const previews = new WeakMap();
  const dummy = { position: vec() },
    frame = { position: vec(), quaternion: new T.Quaternion() };
  const handBone = { upper: { position: new T.Vector3(-0.39, 1.646, 0) } };
  const expect = vec(),
    angles = new T.Euler();
  function plan(g, cut, at, actor, p, spot) {
    const skin = capture(g, actor, p, spot, true);
    if (!skin) return;
    const dx = spot.world.x - g.h.x,
      dz = spot.world.z - g.h.z;
    const sn = sin(cut.angle),
      cs = cos(cut.angle);
    const mark = { x: dx * cs - dz * sn, y: spot.world.y, z: dx * sn + dz * cs, at, skin };
    if (mark.z <= 0.33) return;
    // Estimate the upper arm at the centre of the stroke. The actor
    // re-solves with the measured facet and actual pose on contact.
    const f = FrostMelee.sample(cut, at);
    const space = room(mark.z);
    dummy.position.set(0, -0.017 - f.dip, 0);
    frame.position.set(0, 0, f.shift - 0.097 * space);
    frame.quaternion.setFromEuler(
      angles.set(
        0.199 - 0.219 * space,
        0.082 + f.turn * (1 - 0.45 * space),
        cut.sign * 0.055 - 0.129 * f.turn,
      ),
    );
    expect.set(
      -0.187 + 0.411 * sin(f.yaw),
      1.282 + 0.317 * sin(f.tilt),
      0.757 * cos(f.yaw * 0.809) + f.shift,
    );
    const result = solve(mark, dummy, frame, handBone, expect);
    if (result) previews.set(cut, { at, result, actor, point: spot.world.clone(), z: mark.z });
  }
  const raised = vec(),
    swing = vec(),
    toward = vec(),
    guide = vec();
  const guideTurn = new T.Quaternion(),
    guideRotation = new T.Quaternion();
  const blend = (x) => x * x * (3 - 2 * x);
  function approach(c, spot) {
    const forecast = previews.get(c);
    if (!forecast || c.bite) return null;
    const { at, result } = forecast;
    const u = clamp((c.age / at - 0.23) / 0.77, 0, 1);
    const ease = blend(u);
    const weight = 1 - blend(clamp((c.age - at) / 0.062, 0, 1));
    if (!weight) return null;
    const near = 1 - blend(clamp((forecast.z - 0.97) / 0.556, 0, 1));
    const flex = (1 - near) * (1 - blend(clamp((result.hand.z - 0.324) / 0.196, 0, 1)));
    guide
      .set(-0.604 - 0.11 * c.sign, 1.55 + (c.overhead ? 0.32 : 0), 0.685 - 0.227 * near)
      .lerp(result.hand, ease);
    guide.z += (0.281 * flex - 0.031 - 0.041 * near) * sin(Math.PI * u);
    spot.lerp(guide, weight);
    toward.copy(up).applyQuaternion(result.rotation);
    raised.set(-0.742 * c.sign, c.overhead ? 1.67 : 0.62, 0.136).normalize();
    swing.lerpVectors(raised, toward, ease);
    swing.y += (0.217 + 0.446 * max(0, -0.295 - raised.dot(toward))) * sin(Math.PI * u);
    swing.z -=
      (0.173 - 0.058 * flex + 0.067 * near + 0.314 * max(0, result.hand.y - 1.603)) * sin(Math.PI * u);
    swing.normalize();
    guideRotation.copy(result.rotation).premultiply(guideTurn.setFromUnitVectors(toward, swing));
    return { rotation: guideRotation, weight };
  }
  const north = vec().set(1, 0, 0),
    transported = vec(),
    rod = vec(),
    basis = new T.Quaternion();
  function roll(q) {
    rod.copy(up).applyQuaternion(q);
    basis.setFromUnitVectors(rod, up);
    transported.copy(north).applyQuaternion(q).applyQuaternion(basis);
    return Math.atan2(-transported.z, transported.x);
  }
  // Separate the signed twist about the hilt from the direction of the
  // point. Pick the equivalent cutting face closest to the resting palm.
  function orient(c, mark, ready, resting, b) {
    const link = mark?.skin?.solved || previews.get(c)?.result;
    if (!link) return;
    const start = roll(resting);
    const q = start > 1.47 ? start - 2 * Math.PI : start;
    const raw = roll(link.rotation);
    const end = raw + Math.round((-1.66 - raw) / Math.PI) * Math.PI;
    // Wind the palm over the approach, even after the elbow reaches
    // its lead pose. Rolling entirely in the first 30 ms snaps the wrist.
    const at = mark?.at ?? previews.get(c)?.at ?? c.wind;
    const twist = min(b, blend(clamp(c.age / (at * 0.857), 0, 1)));
    rod.copy(up).applyQuaternion(ready);
    ready.setFromUnitVectors(up, rod).multiply(basis.setFromAxisAngle(up, q + (end - q) * twist));
  }
  function room(z) {
    return blend(clamp((2.517 - z) / 1.43, 0, 1));
  }
  function space(c, mark) {
    const forecast = previews.get(c);
    return forecast || mark?.skin ? room(forecast?.z ?? mark.z) : 0;
  }
  // A cleaver has broad quads with few corner vertices. Resample their
  // interiors once, in joint space. They keep the same shape in every
  // pose, including when the guard recoils away from the target.
  const defences = new WeakMap();
  function defence(actor, hilt) {
    const { hitSurface } = actor.userData;
    if (!hilt || !hitSurface) return null;
    if (defences.has(hilt)) return defences.get(hilt);
    const points = [],
      seen = new Set(),
      a = vec(),
      b = vec(),
      c = vec(),
      d = vec();
    const ids = hitSurface.geom.index.array;
    for (const part of hitSurface.parts) {
      if (part.joint !== hilt || hitSurface.geom.attributes.finish.getX(part.offset / 3) === 2) continue;
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        a.fromArray(part.p, 3 * ids[i] - part.offset);
        b.fromArray(part.p, 3 * ids[i + 1] - part.offset);
        c.fromArray(part.p, 3 * ids[i + 2] - part.offset);
        const n = clamp(Math.ceil(max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.049), 1, 23);
        b.sub(a);
        c.sub(a);
        for (let j = 0; j <= n; j++)
          for (let k = 0; k <= n - j; k++) {
            d.copy(a)
              .addScaledVector(b, j / n)
              .addScaledVector(c, k / n);
            const index =
              Math.round(d.x * 25) + Math.round(d.y * 25) * 512 + Math.round(d.z * 25) * 512 * 512;
            if (seen.has(index)) continue;
            seen.add(index);
            points.push(d.x, d.y, d.z);
          }
      }
    }
    const result = points.length ? { hilt, points: new Float32Array(points) } : null;
    defences.set(hilt, result);
    return result;
  }
  const adjust = new T.Quaternion(),
    clash = vec(),
    heading = vec(),
    test = vec();
  const directions = 12;
  const slopes = new Float32Array(directions),
    sides = new Float32Array(directions),
    depths = new Float32Array(directions);
  for (let i = 0; i < directions; i++) {
    sides[i] = cos((i * Math.PI * 2) / directions);
    depths[i] = sin((i * Math.PI * 2) / directions);
  }
  function block(x, y, z, pad) {
    const sq = x * x + z * z;
    if (sq > 0.436 * 0.436) return 0;
    // Only the section swept by this rotation raises its lower bound.
    for (let j = 0; j < directions; j++) {
      const across = z * sides[j] - x * depths[j];
      if (abs(across) >= pad) continue;
      const projection = x * sides[j] + z * depths[j];
      const limit = (projection + sqrt(max(0, pad * pad - across * across))) / y;
      slopes[j] = max(slopes[j], limit);
    }
    return pad - sqrt(sq);
  }
  const inverse = new T.Matrix4();
  function avoid(shape, pad, rare) {
    if (!shape || !shape.hilt.visible || shape.hilt.scale.x < 0.045) return 0;
    shape.hilt.updateWorldMatrix(true, false);
    matrix.multiplyMatrices(inverse, shape.hilt.matrixWorld);
    const { points } = shape;
    let overlap = 0;
    for (let i = 0; i < points.length; i += 3) {
      const { x, y, z } = test.fromArray(points, i).applyMatrix4(matrix);
      if (y < 0.209 || y > 1.936 || abs(x) > 0.436 || abs(z) > 0.436) continue;
      const clearance = pad + width(y, rare) * 0.572;
      overlap = max(overlap, block(x, y, z, clearance));
    }
    return overlap;
  }
  // Project the opposing weapon, dominant shoulder and breastplate
  // into the plane normal to our blade. A rotation of the palm shifts
  // each station in proportion to its distance from the grip.
  function bound(c, hero, upper, arm) {
    const mark = Art.longarms.stops.get(c);
    const actor = mark?.skin?.actor || previews.get(c)?.actor;
    if (!actor || !actor.visible) return;
    const weapon = arm.weapon;
    weapon.updateWorldMatrix(true, false);
    inverse.copy(weapon.matrixWorld).invert();
    heading.set(-sin(c.angle), 0, -cos(c.angle)).transformDirection(inverse);
    const rare = mark?.skin?.rare;
    slopes.fill(0);
    let overlap = avoid(defence(actor, actor.userData.hilt), 0.062, rare);
    const elapsed = mark ? c.age - mark.at : -1;
    if (elapsed > 0 && elapsed < 0.171) {
      overlap = max(
        overlap,
        avoid(defence(hero, arm.upper), 0.043, rare),
        avoid(defence(hero, upper), 0.041, rare),
      );
    }
    if (overlap < 0.0001) return;
    let minCost = Infinity,
      best = 0;
    for (let j = 0; j < directions; j++) {
      const cost = slopes[j] * (1 - 0.31 * (heading.x * sides[j] + heading.z * depths[j]));
      if (cost < minCost) {
        minCost = cost;
        best = j;
      }
    }
    const amount = min(0.487, slopes[best]) * blend(min(1, overlap / 0.032));
    clash.set(amount * sides[best], 1, amount * depths[best]).normalize();
    weapon.quaternion.multiply(adjust.setFromUnitVectors(up, clash));
  }
  return { roll, clearLine, cloud, capture, solve, plan, approach, orient, space, bound };
})();
