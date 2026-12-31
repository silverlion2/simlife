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
      !preview && old?.actor === actor && !old.result.feint && spot.world.distanceTo(old.point) < 0.427
        ? old.result
        : null;
    return {
      actor,
      pick,
      lead,
      // A moving plate may turn or give way between the initial
      // estimate and the real strike. It can guide the arm, but only
      // a nearby facet may also constrain the blade's orientation.
      carry: !preview && !lead && old?.actor === actor ? old.result : null,
      preview,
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
    risk: 0,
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
  const back = new T.Quaternion(),
    palm = vec(),
    shaft = vec(),
    chamber = vec(),
    fork = vec();
  const brace = { position: vec(), quaternion: new T.Quaternion() },
    tilt = new T.Quaternion();
  // Measure the gauntlet and counterweight against the moving
  // breastplate. A hand in front of the feet can still be behind
  // the sternum once the wearer turns or pitches forward.
  function inside(upper, extension) {
    palm.copy(hand).sub(upper.position).applyQuaternion(back);
    shaft.copy(axis).applyQuaternion(back);
    const side = max(0, -palm.x);
    const front = max(0, palm.z);
    const guard = 0.438 - Math.hypot(side, front);
    // A hilt can pass outside the ribs while the forward quillon
    // still cuts through the shoulder. Sample the nearest point of
    // the steel in the horizontal plane, in the moving chest frame.
    const k = clamp(
      -(palm.x * shaft.x + palm.z * shaft.z) / max(0.0001, shaft.x ** 2 + shaft.z ** 2),
      0.163,
      1.18,
    );
    const y = palm.y + k * shaft.y;
    const bar = (y < 1.988 ? 0.463 : 0.351) - Math.hypot(palm.x + k * shaft.x, palm.z + k * shaft.z);
    // Allow for the swept quillons and their metal end caps while
    // the grip passes the front and sides of the cuirass.
    fork.copy(out).applyQuaternion(back);
    let horn = 0;
    for (let s = -1; s <= 1; s += 2) {
      const y = palm.y + 0.35 * shaft.y + s * 0.348 * fork.y;
      const r = y > 2.05 ? 0.272 : y < 1.02 ? 0.292 : 0.428;
      horn = max(
        horn,
        r -
          Math.hypot(
            palm.x + 0.35 * shaft.x + s * 0.348 * fork.x,
            palm.z + 0.35 * shaft.z + s * 0.348 * fork.z,
          ),
      );
    }
    const fold = max(0, palm.x - 0.142) * clamp((0.817 - palm.z) / 0.183, 0, 1);
    palm.addScaledVector(shaft, -0.31);
    const weight = 0.359 + 0.054 * clamp((1.421 - palm.y) / 0.256, 0, 1) - Math.hypot(palm.x, max(0, palm.z));
    return max(0, guard, weight, max(bar, horn, fold) * extension);
  }
  function fit(mark, body, upper, main, desired, reserve, nearGuard = false) {
    const skin = mark.skin;
    const { normal, cloud, rare, lead, carry } = skin;
    socket.set(mark.x, mark.y, mark.z).sub(body.position);
    arm.copy(main.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    relative.subVectors(socket, arm);
    goal.subVectors(socket, desired);
    const length = relative.length();
    if (length < 0.03 || length > 2.84) return null;
    base.copy(relative).normalize();
    across.crossVectors(up, base);
    if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
    across.normalize();
    vertical.crossVectors(base, across);
    order.length = 0;
    back.copy(upper.quaternion).invert();
    // On the far side of a return slash a thrust with the tip can
    // look viable until the other guard turns. Prefer a line to the
    // broader cutting section, leaving room for the elbow to follow.
    // In a clinch the guard is held against the breastplate. Make room
    // for the steel as the elbow starts to extend beyond the shield.
    const extension = clamp((socket.z - 1.016) / 0.36, 0, 1);
    const wing = skin.preview && !skin.overhead ? clamp((mark.x - 0.789) / 0.573, 0, 1) : 0;
    function offer(cost) {
      if (wing) {
        const station = socket.dot(axis) - hand.dot(axis);
        cost +=
          wing *
          wing *
          (12 * (station - 1.575) ** 2 + 4.91 * (hand.z - 0.684) ** 2 + 3.72 * (hand.y - 1.526) ** 2);
      }
      const q = candidates[order.length];
      q.risk = inside(upper, extension);
      q.cost = cost + 24 * q.risk;
      q.hand.copy(hand);
      q.axis.copy(axis);
      q.rotation.setFromRotationMatrix(matrix.makeBasis(out, axis, flat));
      order.push(q);
    }
    // Test a cone bounded by the sphere the arm can actually reach.
    // On every ray, the two line/sphere intersections bound the part
    // of the blade that can sit on the target.
    function continuity() {
      if (lead) return 1.64 * hand.distanceToSquared(lead.hand) + 3.75 * (1 - axis.dot(lead.axis));
      if (carry) return 2.31 * hand.distanceToSquared(carry.hand) + 0.636 * (1 - axis.dot(carry.axis));
      return 0;
    }
    function reachPoint() {
      // When only the point can reach, its contact lies ahead of the
      // shaft. Test the whole taper, without extending the edge past it.
      const station = 1.937;
      hand.copy(socket).addScaledVector(axis, -station);
      const d = hand.distanceToSquared(arm);
      if (
        d > 0.84 ** 2 ||
        d < 0.165 ** 2 ||
        hand.z < -0.127 ||
        (!reserve && hand.z < 0.38 && abs(hand.x) < 0.49)
      )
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
    function candidate(prefer = goal) {
      const l = relative.dot(axis);
      if (l < -0.238 || axis.y < -0.748) return;
      out.copy(normal).addScaledVector(axis, -normal.dot(axis));
      if (out.lengthSq() < 1e-6) return;
      out.normalize();
      flat.crossVectors(out, axis);
      if (!nearGuard && length > 1.09) reachPoint();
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
      const first = clamp(max(nearGuard ? 0.7 : 0.835, prefer.dot(axis)), t0, t1);
      if (nearGuard && (first >= 0.835 || t1 <= 0.7)) return;
      const second = !nearGuard && t1 >= 1.44 && t1 - first >= 0.072;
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
        if (shift > 0.361 || (nearGuard && shift > r + 0.015)) continue;
        hand.copy(socket).addScaledVector(out, shift).addScaledVector(axis, -t);
        const d = hand.distanceToSquared(arm);
        if (d > 0.841 ** 2 || d < 0.16 ** 2 || hand.z < -0.083 || (hand.z < 0.32 && abs(hand.x) < 0.473))
          continue;
        const torso = max(0, 0.432 - hand.z) * max(0, 0.626 - abs(hand.x));
        const mismatch = axis.dot(goal) / max(0.02, goal.length());
        // A glancing angle is legitimate, but a large lateral gap
        // leaves the impact visibly floating away from the cutting edge.
        const cost =
          continuity() +
          max(0, shift - 0.275) * 296 +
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
    // On an oblique cleave the old grip can fall between samples of
    // the shoulder cone. Try the marked facet from that moving hand.
    const prior = lead || carry;
    // At grappling distance the shield-side grip already governs the
    // lever and the old hand position can point into the other guard.
    if (prior && socket.z > 1.09) {
      const forward = chamber.subVectors(socket, prior.hand);
      axis.copy(forward).normalize();
      candidate(forward);
      axis.lerp(prior.axis, 0.5).normalize();
      candidate(forward);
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
    order.sort(lowerCost);
    const chosen = order.find((q) => {
      axis.copy(q.axis);
      hand.copy(q.hand);
      return clearEdge(skin);
    });
    if (!chosen) return null;
    return {
      hand: chosen.hand.clone(),
      axis: chosen.axis.clone(),
      rotation: chosen.rotation.clone(),
      risk: chosen.risk,
      reserve,
    };
  }
  function solve(mark, body, upper, main, desired) {
    const skin = mark.skin;
    if (!skin) return null;
    if (skin.solved !== undefined) return skin.solved;
    const { lead } = skin;
    let best = fit(mark, body, upper, main, desired, 0);
    // At close quarters a moving shield can occupy every line from
    // the usual grip. Raise the chest and try the same marked facet
    // from the actual new shoulder, with unchanged reach and guard.
    if (relative.lengthSq() < 2.651 ** 2 && (!best || best.risk > 0.082 || skin.carry?.reserve)) {
      const pitch = 0.463;
      brace.position.copy(upper.position);
      brace.quaternion.copy(upper.quaternion).premultiply(tilt.setFromAxisAngle(north, -pitch));
      const trial = fit(mark, body, brace, main, desired, pitch);
      if (trial && trial.risk < 0.039) best = trial;
    }
    // A turning plate can leave only a short section above the guard
    // in reach on a backhand. Try just that section if both normal
    // grips failed. Keep the same reach, clearance and marked facet.
    if (!best && lead && !skin.overhead && skin.sign < 0) {
      const trial = fit(mark, body, upper, main, desired, 0, true);
      if (trial && trial.risk < 0.039) best = trial;
    }
    skin.cloud = null;
    if (!best) return (skin.solved = false);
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
  const { shoulder, acromion } = Art.physique.body;
  const handBone = { upper: { position: new T.Vector3(-shoulder, acromion, 0) } };
  const expect = vec(),
    angles = new T.Euler();
  // A moving guard can hide the predicted facet at the start of
  // the stroke. Chamber the sword just outside the nearer rim. This
  // guides the approach only, never the contact or the damage test.
  function covered(mark) {
    const { skin } = mark;
    if (mark.z > 2.614 || Math.abs(mark.x) > 1.03) return null;
    // Stay wide on a descending stroke. On a tight lateral cut
    // leave the quillons in front of the breastplate instead.
    const tight = mark.z < 1.87 || skin.overhead;
    // A low, moving target can briefly hide the near face. Lead
    // above its shoulder rather than opening a full-width backswing.
    if (mark.z < 1.43) hand.set(-0.68, 2.172, 0.253);
    else if (skin.overhead) hand.set(-0.764, 1.911, 0.187);
    else if (tight) hand.set(-0.821, 1.784, 0.716);
    else hand.set(-0.278, 1.612, 0.289);
    socket.set(mark.x, mark.y, mark.z).sub(dummy.position);
    const lead = skin.normal.x < 0 ? -1 : 1;
    for (const side of [1, -1, 2, -2, 3, -3, 4, -4]) {
      axis.subVectors(socket, hand).normalize();
      axis.x += 0.102 * side * lead;
      axis.normalize();
      if (!clearEdge(skin)) continue;
      out.copy(skin.normal).projectOnPlane(axis);
      if (out.lengthSq() < 1e-6) continue;
      out.normalize();
      flat.crossVectors(out, axis);
      return {
        hand: hand.clone(),
        axis: axis.clone(),
        rotation: new T.Quaternion().setFromRotationMatrix(matrix.makeBasis(out, axis, flat)),
        reserve: tight ? 0 : 0.426,
        feint: true,
      };
    }
    return null;
  }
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
    const result = solve(mark, dummy, frame, handBone, expect) || covered(mark);
    if (!result) return;
    // Spread a high lift across the available windup. An early hit on
    // the near rim needs that lift up front. A longer cut can use the
    // full shoulder-to-wrist transfer before extending the elbow.
    const lift = blend(clamp((result.hand.y - 1.93) / 0.48, 0, 1));
    const reach = blend(clamp((at / cut.wind - 0.66) / 0.34, 0, 1));
    const opening = at * (0.61 + 0.31 * lift * reach);
    const close = 1 - blend(clamp((mark.z - 1.81) / 0.45, 0, 1));
    const highLine = close * blend(clamp((result.hand.y - 2.081) / 0.18, 0, 1));
    // On a high, extended backhand the elbow is already forward.
    // Lower the wrist across the visor and pivot the blade about a
    // point one metre along the edge. Wind the palm onto this plane
    // during the swing so the final solve need only correct the drift.
    const follow =
      cut.overhead || cut.sign > 0 || result.feint
        ? 0
        : highLine * blend(clamp((result.hand.z - 0.48) / 0.26, 0, 1));
    const fold = follow * clamp(result.hand.y - 1.97, 0, 0.28);
    let aim = result;
    if (fold) {
      axis.copy(result.axis);
      axis.x -= fold;
      axis.y += fold;
      axis.normalize();
      out.copy(skin.normal).projectOnPlane(axis);
      if (out.lengthSq() > 1e-6) {
        out.normalize();
        flat.crossVectors(out, axis);
        aim = {
          axis: axis.clone(),
          rotation: new T.Quaternion().setFromRotationMatrix(matrix.makeBasis(out, axis, flat)),
        };
      }
    }
    previews.set(cut, {
      at, result, actor, point: spot.world.clone(), z: mark.z,
      aim, close, highLine, fold, follow,
      chamber: { at, opening }, start: 0.14 * (1 - lift), early: 0.36 * lift * (1 - reach),
    });
  }
  const raised = vec(),
    swing = vec(),
    toward = vec(),
    guide = vec();
  const guideTurn = new T.Quaternion(),
    guideRotation = new T.Quaternion();
  const blend = (x) => x * x * (3 - 2 * x);
  const chamberTiming = (cut) => previews.get(cut)?.chamber;
  // Uniform time along a chord is not uniform rotation, particularly
  // against an opposite guard. Measure the guarded arc once per attack
  // and walk its length. Keep the planned lift and clearance intact.
  const arcSteps = 12;
  function raisedPoint(t, lift, tuck) {
    const arc = sin(Math.PI * t);
    swing.lerpVectors(raised, toward, t);
    swing.y += lift * arc;
    swing.z -= tuck * arc;
    return swing.normalize();
  }
  function progress(forecast, phase, lift, tuck) {
    let lengths = forecast.lengths;
    if (!lengths) {
      lengths = forecast.lengths = new Float32Array(arcSteps + 1);
      guide.copy(raised);
      for (let i = 1; i <= arcSteps; ++i) {
        raisedPoint(i / arcSteps, lift, tuck);
        lengths[i] = lengths[i - 1] + guide.distanceTo(swing);
        guide.copy(swing);
      }
    }
    const distance = lengths[arcSteps] * phase;
    let i = 1;
    while (i < arcSteps && distance > lengths[i]) i++;
    const span = lengths[i] - lengths[i - 1];
    return (i - 1 + (span ? (distance - lengths[i - 1]) / span : 0)) / arcSteps;
  }
  function approach(c, spot) {
    const forecast = previews.get(c);
    if (!forecast || c.bite) return null;
    const { at, result, start, early } = forecast;
    const t = clamp((c.age / at - start) / (1 - start), 0, 1);
    const u = t + early * t * (1 - t);
    const ease = blend(u);
    const weight = 1 - blend(clamp((c.age - at) / 0.062, 0, 1));
    if (!weight) return null;
    const near = 1 - blend(clamp((forecast.z - 0.97) / 0.556, 0, 1));
    const extend = blend(clamp((u - 0.49) / 0.51, 0, 1));
    const flex = (1 - near) * (1 - blend(clamp((result.hand.z - 0.324) / 0.196, 0, 1)));
    guide
      .set(-0.604 - 0.11 * c.sign, 1.55 + (c.overhead ? 0.32 : 0), 0.685 - 0.227 * near)
      .lerp(result.hand, ease);
    guide.z += (0.281 * flex - 0.031 - 0.041 * near) * sin(Math.PI * u);
    // On a low forehand the forward quillon sweeps back towards the
    // breastplate. Lead away from the ribs while the elbow is flexed.
    // Both position and velocity match the planned hand at contact.
    if (!c.overhead) {
      const lower = blend(clamp((1.488 - result.hand.y) / 0.332, 0, 1));
      const lift = lower * sin(Math.PI * u) ** 2;
      guide.x -= 0.088 * lift;
      guide.z += 0.073 * lift;
    }
    // A high, close deflection can move below the visor during
    // the windup. Lead with a bent elbow rather than reaching behind
    // the helmet for a position the guard may already have vacated.
    const { close, highLine, follow, fold, aim } = forecast;
    const high = highLine * ease * (1 - follow);
    const wide = c.overhead ? highLine * blend(clamp((result.hand.x + 0.588) / 0.522, 0, 1)) : 0;
    guide.y -= max(0, guide.y - 1.78) * high + fold * ease;
    guide.x += fold * ease - max(0, guide.x + 0.693) * high;
    guide.z += (0.27 - guide.z) * 0.78 * high;
    // If a close guard forces the overhead line behind the
    // shoulder, keep the forearm folded in front until impact.
    if (c.overhead && result.hand.z < 0.19) {
      const block = close * ease * (1 - extend) * blend(clamp((0.19 - result.hand.z) / 0.28, 0, 1));
      guide.x += (-0.31 - guide.x) * block;
      guide.y += (1.572 - guide.y) * block;
      guide.z += (0.613 - guide.z) * block;
    }
    if (!c.overhead) {
      // Keep a little elbow in reserve when reaching around the rim.
      const outer =
        ease *
        blend(clamp((-result.hand.x - 0.64) / 0.274, 0, 1)) *
        blend(clamp((result.hand.z - 0.31) / 0.395, 0, 1));
      guide.y += Math.max(0, 1.838 - guide.y) * outer * 0.71;
      guide.z -= 0.092 * outer;
    }
    toward.copy(aim.axis);
    if (wide) {
      // If the forecast crosses the visor, chamber on the outside
      // shoulder. Redirect the blade about that grip until contact.
      swing.set(-0.82, 1.88, 0.195);
      guide.lerp(swing, wide * ease);
      toward.addScaledVector(swing.negate().add(result.hand), wide / 1.68).normalize();
    }
    spot.lerp(guide, weight);
    raised.set(-0.742 * c.sign, c.overhead ? 1.67 : 0.62, 0.136).normalize();
    const lift = 0.217 + 0.446 * max(0, -0.295 - raised.dot(toward));
    const tuck = 0.173 - 0.058 * flex + 0.067 * near + 0.314 * max(0, result.hand.y - 1.603);
    // A steep descent over a nearby rim must retain the high guard
    // until the wrist has passed it. Only wide turns need re-timing.
    const width = blend(clamp((0.43 - raised.dot(toward)) / 0.78, 0, 1));
    let turn = u;
    if (width) turn += width * (progress(forecast, u * 0.58 + ease * 0.42, lift, tuck) - u);
    raisedPoint(turn, lift, tuck);
    // A turning guard can briefly expose a steep downward line.
    // Keep the point ahead of the wrist until the true face is known.
    if (!c.overhead) {
      const plunge =
        blend(clamp((-result.axis.y - 0.48) / 0.211, 0, 1)) * blend(clamp((forecast.z - 1.12) / 0.226, 0, 1));
      swing.y += plunge * max(0, -0.24 * Math.hypot(swing.x, swing.z) - swing.y);
    }
    swing.normalize();
    guideRotation.copy(aim.rotation).premultiply(guideTurn.setFromUnitVectors(aim.axis, swing));
    return { rotation: guideRotation, weight, extend, reserve: result.reserve * ease * weight };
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
    const preview = previews.get(c)?.aim;
    const link = mark?.skin?.solved || preview;
    if (!link) return;
    const start = roll(resting);
    const q = start > 1.47 ? start - 2 * Math.PI : start;
    const raw = roll(link.rotation);
    // A guard can enter an unplanned cut from either side. Select
    // the cutting face nearest the roll of the free swing at impact.
    let target = preview ? -1.35 : c.overhead ? -Math.PI * 0.5 : FrostMelee.sample(c, mark.at, null).yaw;
    // Both edges cut. Continue the roll already shown in the backswing
    // when the true facet shifts across the seam between the two faces.
    if (preview && preview !== link) {
      const early = roll(preview.rotation);
      target = early + Math.round((target - early) / Math.PI) * Math.PI;
    }
    const end = raw + Math.round((target - raw) / Math.PI) * Math.PI;
    // Wind the palm over the approach, even after the elbow reaches
    // its lead pose. Rolling entirely in the first 30 ms snaps the wrist.
    const at = mark?.at ?? previews.get(c)?.at ?? c.wind;
    const twist = min(b, blend(clamp(c.age / (at * 0.978), 0, 1)));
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
  // An oblique cut can pick the far side of a turned cuirass.
  // Cast again only when the first mark is buried at least a blade
  // width beyond the aim, measured from the actual sword shoulder.
  function approachFace(g, p, q, c, exposed) {
    if (
      q.arm !== 0 ||
      c.id !== 0 ||
      !Number.isFinite(c.angle) ||
      c.crossing ||
      c.special ||
      c.wide ||
      p.source !== "blade" ||
      p.defender ||
      p.block ||
      p.pommel ||
      p.entry ||
      (p.part != null && !p.gap) ||
      !c.bite ||
      c.bite.point !== p.point
    )
      return q;
    const x = q.x - g.h.x,
      z = q.z - g.h.z,
      sn = sin(c.angle),
      cs = cos(c.angle);
    const dx = x + shoulder * cs,
      dz = z - shoulder * sn;
    if (cos(q.normal - Math.atan2(dx, dz)) > 0.718) return q;
    if ((exposed.x - q.x) * dx + (exposed.z - q.z) * dz <= 0.082 * Math.hypot(dx, dz)) return q;
    // Follow the free hand lane on the outside of the shield arm.
    const reach = x + 0.56 * cs,
      depth = z - 0.56 * sn;
    return {
      ...q,
      normal: Math.atan2(reach, depth),
      vertical: ((q.y - 1.57) * 4.9) / max(0.73, Math.hypot(reach, depth)),
      pad: 0.983,
    };
  }
  return {
    approachFace, roll, clearLine, cloud, capture, solve, plan, approach,
    chamber: chamberTiming, orient, space, bound,
  };
})();
