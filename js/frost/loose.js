"use strict";
// A flying plate or a dropped weapon retains its actual relief, weight
// distribution and world transform. No copies of a skeleton are needed.
FrostFX.loose = (() => {
  const { T } = Art;
  const { sin, cos, min, max, abs, hypot, sqrt } = Math;
  const D = FrostDebris;
  const V = () => new T.Vector3();
  const floor = 0.025;
  const corner = V(),
    edge = V(),
    face = V(),
    cross = V();
  // Scan the triangles once. Area, rather than vertex density, weights
  // the centre. Adding filigree or subdividing a cap cannot move it.
  function scan(piece) {
    piece.updateWorldMatrix(true, true);
    const frame = new T.Matrix4().compose(piece.position, piece.quaternion, V().setScalar(1)).invert();
    const transform = new T.Matrix4();
    const centre = V(),
      points = [],
      seen = new Set();
    let total = 0;
    piece.traverse((m) => {
      if (!m.isMesh) return;
      transform.multiplyMatrices(frame, m.matrixWorld);
      const p = m.geometry.attributes.position;
      const index = m.geometry.index?.array;
      const raw = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        corner
          .fromBufferAttribute(p, i)
          .applyMatrix4(transform)
          .toArray(raw, i * 3);
        const { x, y, z } = corner;
        // Collapse coincident face and seam vertices to within 0.1 mm.
        const k = Math.round(x * 1e4) * 17179869184 + Math.round(y * 1e4) * 131072 + Math.round(z * 1e4);
        if (seen.has(k)) continue;
        seen.add(k);
        points.push(x, y, z);
      }
      const n = index ? index.length : p.count;
      for (let k = 0; k + 2 < n; k += 3) {
        const a = index ? index[k] : k,
          b = index ? index[k + 1] : k + 1,
          c = index ? index[k + 2] : k + 2;
        corner.fromArray(raw, 3 * a);
        edge.fromArray(raw, 3 * b).sub(corner);
        face.fromArray(raw, 3 * c).sub(corner);
        const area = cross.crossVectors(edge, face).length();
        total += area;
        centre
          .addScaledVector(corner, area)
          .addScaledVector(edge, area / 3)
          .addScaledVector(face, area / 3);
      }
    });
    if (total <= 0 || points.length < 9) return null;
    centre.multiplyScalar(1 / total);
    const xyz = new Float32Array(points);
    let xx = 0,
      yy = 0,
      zz = 0;
    for (let i = 0; i < xyz.length; i += 3) {
      xx += (xyz[i] -= centre.x) ** 2;
      yy += (xyz[i + 1] -= centre.y) ** 2;
      zz += (xyz[i + 2] -= centre.z) ** 2;
    }
    const p = D.body(xyz);
    const mean = ((xx + yy + zz) * 3) / xyz.length;
    // The enclosing-sphere estimate alone gives a long, thin shaft too
    // much inertia, and a bowl with mass on its rim too little.
    p.invI = 1 / max(0.0001, min(0.57 * p.radius * p.radius, 0.61 * mean + 0.098 * p.radius * p.radius));
    const origin = centre.clone().applyQuaternion(piece.quaternion).add(piece.position);
    const q = piece.quaternion;
    Object.assign(p, {
      x: origin.x,
      y: origin.y,
      z: origin.z,
      qx: q.x,
      qy: q.y,
      qz: q.z,
      qw: q.w,
    });
    D.support(p);
    const tips = samples(xyz);
    const long = V();
    for (const v of tips) if (v.lengthSq() > long.lengthSq()) long.copy(v);
    return { p, centre, long, tips };
  }
  // Directional extrema speed up wall tests. Contact with the floor
  // still uses every unique vertex, including delicate bent horns.
  function samples(xyz) {
    const keys = new Set();
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          if (!i && !j && !k) continue;
          let top = -Infinity,
            id = 0;
          for (let t = 0; t < xyz.length; t += 3) {
            const s = i * xyz[t] + j * xyz[t + 1] + k * xyz[t + 2];
            if (s > top) {
              top = s;
              id = t;
            }
          }
          keys.add(id);
        }
    return Array.from(keys, (k) => V().fromArray(xyz, k));
  }
  const rot = new T.Quaternion(),
    tip = V(),
    touch = V();
  function walls(g) {
    if (FrostPhysics.training(g)) return (x, z) => x * x + z * z <= 114.49;
    if (g.delve) return (x, z) => FrostCatacomb.inside(g.delve.map, x, z, 0.012);
    return typeof g.combatFloor === "function" ? (x, z) => g.combatFloor(x, z) : null;
  }
  const rim = [V(), V(), V(), V()];
  // The extreme point along a world axis changes continuously during
  // flight. Include exact tangency to each face even for a narrow blade.
  function edges(p) {
    const a = p.qx,
      b = p.qy,
      c = p.qz,
      d = p.qw;
    const u = 1 - 2 * (b * b + c * c),
      v = 2 * (a * b - c * d),
      w = 2 * (a * c + b * d);
    const q = 2 * (a * c - b * d),
      r = 2 * (b * c + a * d),
      s = 1 - 2 * (a * a + b * b);
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    let left = 0,
      right = 0,
      front = 0,
      back = 0;
    const points = p.data;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i],
        y = points[i + 1],
        z = points[i + 2];
      const dx = u * x + v * y + w * z,
        dz = q * x + r * y + s * z;
      if (dx < minX) {
        minX = dx;
        left = i;
      }
      if (dx > maxX) {
        maxX = dx;
        right = i;
      }
      if (dz < minZ) {
        minZ = dz;
        back = i;
      }
      if (dz > maxZ) {
        maxZ = dz;
        front = i;
      }
    }
    rim[0].fromArray(points, left);
    rim[1].fromArray(points, right);
    rim[2].fromArray(points, back);
    rim[3].fromArray(points, front);
  }
  function block(p, tips, inside, lastX, lastZ) {
    if (!inside) return 0;
    rot.set(p.qx, p.qy, p.qz, p.qw);
    edges(p);
    let speed = separate(p, tips, inside, lastX, lastZ);
    if (collided) speed = max(speed, separate(p, tips, inside, lastX, lastZ));
    if (collided) speed = max(speed, separate(p, tips, inside, lastX, lastZ));
    return speed;
  }
  let collided = false;
  function separate(p, tips, inside, lastX, lastZ) {
    collided = false;
    // Keep the centre on the playable side even if it crosses in one tick.
    if (!inside(p.x, p.z, p.y)) {
      p.x = lastX;
      p.z = lastZ;
    }
    let best = 0,
      nx = 0,
      nz = 0;
    for (let i = -4; i < tips.length; i++) {
      const v = i < 0 ? rim[i + 4] : tips[i];
      tip.copy(v).applyQuaternion(rot);
      const x = p.x + tip.x,
        z = p.z + tip.z,
        h = p.y + tip.y;
      if (inside(x, z, h)) continue;
      let a = 0,
        b = 1;
      for (let k = 0; k < 8; k++) {
        const u = (a + b) / 2;
        if (inside(p.x + tip.x * u, p.z + tip.z * u, h)) a = u;
        else b = u;
      }
      // Near a corner resolve the face actually crossed by this tip.
      const alongX = !inside(p.x + tip.x * b, p.z + tip.z * a, h);
      const alongZ = !inside(p.x + tip.x * a, p.z + tip.z * b, h);
      const side = alongX === alongZ ? abs(tip.x) > abs(tip.z) : alongX;
      const amount = abs(side ? tip.x : tip.z) * (1 - a);
      if (amount <= best) continue;
      best = amount;
      nx = side ? -Math.sign(tip.x) : 0;
      nz = side ? 0 : -Math.sign(tip.z);
      touch.copy(tip);
    }
    if (best === 0) return 0;
    collided = true;
    p.x += nx * (best + 0.0005);
    p.z += nz * (best + 0.0005);
    return D.rebound(p, touch.x, touch.y, touch.z, nx, 0, nz, 0.238, 0.394);
  }
  // Normal restitution and tangential grip relative to stone.
  const paving = {
    stone: [1, 0.456],
    wood: [0.691, 0.516],
    bronze: [1.121, 0.369],
    deck: [0.736, 0.364],
    water: [0.318, 0.628],
    ash: [0.312, 0.764],
    snow: [0.137, 0.91],
    ice: [0.969, 0.144],
    earth: [0.426, 0.713],
  };
  // A short rail can catch the end of a haft or support the whole
  // object. Use the vertical face only during a side strike. A contact
  // on the top lip makes the blade pitch over the edge.
  const local = V(),
    contact = V();
  function fixture(p, b, bounce, friction) {
    if (p.y - p.radius > b.y || abs(p.x - b.x) > b.w + p.radius || abs(p.z - b.z) > b.d + p.radius) return 0;
    let depth = 0,
      nx = 0,
      ny = 0,
      nz = 0;
    rot.set(p.qx, p.qy, p.qz, p.qw);
    for (let i = 0; i < p.data.length; i += 3) {
      local.fromArray(p.data, i).applyQuaternion(rot);
      const x = p.x + local.x - b.x,
        z = p.z + local.z - b.z;
      const dx = b.w - abs(x),
        dz = b.d - abs(z),
        dy = b.y - p.y - local.y;
      const h = min(dx, dz, dy);
      if (h <= depth) continue;
      depth = h;
      ny = h === dy ? 1 : 0;
      nx = !ny && h === dx ? (x < 0 ? -1 : 1) : 0;
      nz = !ny && !nx ? (z < 0 ? -1 : 1) : 0;
      contact.copy(local);
    }
    if (depth < 0.000003) return 0;
    p.x += (depth + 0.00009) * nx;
    p.y += depth * ny;
    p.z += (depth + 0.00009) * nz;
    if (ny) {
      p.ox = contact.x;
      p.oy = contact.y;
      p.oz = contact.z;
      return D.collide(p, bounce, friction);
    }
    return D.rebound(p, contact.x, contact.y, contact.z, nx, 0, nz, bounce, friction);
  }
  const last = V(),
    shift = V(),
    broad = V();
  // A broad panel can land on two rim points. A single lever alone
  // repeatedly tips it onto the other lip, gaining a small artificial
  // roll from gravity on every step. Resolve the other descending edge
  // of a resting contact patch without a second bounce or sound.
  function secondRim(p, friction) {
    const { qx: a, qy: b, qz: c, qw: d, data: v } = p;
    const m = 2 * (a * b + c * d),
      n = 1 - 2 * (a * a + c * c),
      k = 2 * (b * c - a * d);
    let best = -0.013,
      rx = 0,
      ry = 0,
      rz = 0;
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2];
      const h = m * x + n * y + k * z;
      const gap = h - p.oy;
      if (gap > 0.004) continue;
      const nx = (1 - 2 * (b * b + c * c)) * x + 2 * (a * b - c * d) * y + 2 * (a * c + b * d) * z;
      const nz = 2 * (a * c - b * d) * x + 2 * (b * c + a * d) * y + (1 - 2 * (a * a + b * b)) * z;
      const approach = p.vy + p.wz * nx - p.wx * nz + gap / D.dt;
      if (approach >= best) continue;
      best = approach;
      rx = nx;
      ry = h;
      rz = nz;
    }
    if (best >= -0.013) return;
    D.rebound(p, rx, ry, rz, 0, 1, 0, 0, friction);
    D.rebound(p, p.ox, p.oy, p.oz, 0, 1, 0, 0, friction);
  }
  function throwPiece(view, piece, unit, opt) {
    const record = scan(piece);
    if (!record) {
      Art.release(piece);
      return;
    }
    const { p, centre, long, tips } = record;
    const game = view.game;
    // A glancing arrow starts on the visible facet. Player clearance
    // around the collision cylinder would push both halves off the shaft.
    const inside = opt.inside ?? walls(game);
    if (inside && !inside(p.x, p.z, p.y)) {
      p.x = unit.x;
      p.z = unit.z;
    }
    const { material } = opt;
    if (opt.release) Object.assign(p, opt.release(p));
    else {
      const { angle, speed, lift, spin, side } = opt;
      const dx = sin(angle),
        dz = cos(angle);
      const rate = spin / sqrt(1 + 0.17 * side * side);
      Object.assign(p, {
        vx: dx * speed,
        vy: lift,
        vz: dz * speed,
        wx: dz * rate,
        wy: 0.412 * side * rate,
        wz: -dx * rate,
      });
    }
    const { thrown, splinter, shaft, freight } = piece.userData;
    const base = piece.scale.clone(),
      size = max(0.291, base.x);
    const length = long.length();
    const width = (shaft ? 0.091 : thrown ? 0.289 : 0.581) * size;
    const shell = new T.Group();
    const shade = Art.shadow(1, 1, 0.642);
    // After separation only the transforms and the shadow keep moving.
    // Rewind can retain the finished mesh once for the entire trajectory.
    shell.userData = { thrown, splinter, shaft, freight, ballistic: true };
    shell.add(piece, shade);
    let tick = 0,
      nextRing = 0,
      count = 0,
      currentFloor = opt.heightAt ? opt.heightAt(p.x, p.z) + 0.002 : floor;
    const v = FrostPhysics.surfaces[material] || FrostPhysics.surfaces.plate;
    const life =
      (shaft ? 1.962 : thrown ? 4.881 : view.quality === "fast" ? 2.673 : 3.821) + min(0.653, p.y * 0.081);
    const onBench = FrostPhysics.training(game);
    const barriers = onBench ? [...FrostPhysics.posts(game), ...FrostCrates.stacks(game)] : [];
    function roll(u) {
      const stop = Math.floor((u * life) / D.dt + 1e-7);
      while (!p.rest && tick < stop) {
        last.set(p.x, p.y, p.z);
        const stone = FrostFootwork.paving(game, p.x, p.z);
        const [bounce, grip] = paving[stone] || paving.stone;
        const friction = grip + v[2] * 0.159;
        currentFloor = opt.heightAt ? opt.heightAt(p.x + p.vx * D.dt, p.z + p.vz * D.dt) + 0.002 : floor;
        const ground = D.step(p, currentFloor, v[0] * bounce, friction);
        if (splinter && ground > 0 && ground < 0.781 && p.bounces && !p.rest) secondRim(p, friction);
        const wall = block(p, tips, inside, last.x, last.z);
        let impulse = max(ground, wall);
        let area = wall > ground ? "stone" : stone;
        let pt = wall > ground ? touch : null;
        let rolling = ground,
          resistance = grip;
        if (onBench) {
          for (const b of barriers) {
            if (b.hp === 0) continue;
            const [flex, slip] = paving[b.material];
            for (let j = 0; j < 4; j++) {
              const x0 = p.x,
                y0 = p.y,
                z0 = p.z;
              const speed = fixture(p, b, v[0] * flex, slip + v[2] * 0.159);
              // A haft lying on a horizontal lip rolls against the wood
              // until its weight crosses the rim. A strike on the vertical
              // face has no support and leaves the fall unimpeded.
              if (p.y > y0 && speed > rolling) {
                rolling = speed;
                resistance = slip;
              }
              if (speed > impulse) {
                impulse = speed;
                area = b.material;
                pt = last.copy(contact);
              }
              if (p.x === x0 && p.y === y0 && p.z === z0) break;
            }
            if (abs(p.x - b.x) < b.w && abs(p.z - b.z) < b.d && p.y > b.y) currentFloor = b.y;
          }
        }
        if (p.bounces && rolling > 0 && rolling < 1.164) {
          // Rolling resistance remains when there is no tangential slip.
          // It is much weaker on the ice than on planks or packed snow.
          const drag = 1 / (1 + resistance * D.dt * 5.24);
          p.vx *= drag;
          p.vz *= drag;
          p.wx *= drag;
          p.wy *= drag;
          p.wz *= drag;
        }
        if (impulse > 1.042 && tick >= nextRing && count < 4) {
          view.looseSound?.(
            material,
            p.x + (pt ? pt.x : p.ox),
            p.z + (pt ? pt.z : p.oz),
            min(1.381, impulse * 0.156) / sqrt(count + 1),
            size,
            area,
          );
          nextRing = tick + 10;
          count++;
        }
        tick++;
      }
      const shrink = min(1, max(0.001, (1 - u) * 6.5));
      rot.set(p.qx, p.qy, p.qz, p.qw);
      shift.copy(centre).multiplyScalar(shrink).applyQuaternion(rot);
      piece.position.set(p.x, currentFloor + (p.y - currentFloor) * shrink, p.z).sub(shift);
      piece.quaternion.copy(rot);
      piece.scale.copy(base).multiplyScalar(shrink);
      broad.copy(long).applyQuaternion(rot);
      const span = hypot(broad.x, broad.z);
      const gap = max(0, p.y + p.oy - currentFloor);
      const opacity = (thrown ? 0.694 : 0.816) / (1 + gap * 3.795);
      shade.visible = opacity > 0.088;
      shade.position.set(p.x, currentFloor + 0.004, p.z);
      shade.scale.set(
        shrink * (width + 0.089 * gap + 0.15 * (length - span)),
        shrink * max(width, span * 2.617 + gap * 0.098),
        1,
      );
      shade.rotation.set(-Math.PI / 2, Math.atan2(broad.x, broad.z), 0, "YXZ");
      shade.material.opacity = opacity * shrink;
    }
    view.timed(shell, life, roll);
    roll(0);
    return record;
  }
  return { throwPiece, scan, block, fixture };
})();
