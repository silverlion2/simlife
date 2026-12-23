"use strict";
// Place the strike on a triangle of the current articulated mesh. The
// game has already adjudicated range, timing, obstruction, damage and
// armour. Poses and graphics settings therefore cannot change a roll.
FrostFX.surface = (() => {
  const { T, Form, alloy, pi, random } = Art,
    { sin, cos, abs, min, max, exp } = Math;
  const V = () => new T.Vector3();
  const tri = new T.Triangle(),
    at = V(),
    target = V(),
    normal = V(),
    attempt = V(),
    incoming = V(),
    direction = V(),
    side = V();
  const inv = new T.Matrix4(),
    rotation = new T.Quaternion();
  function actorFor(view, p) {
    if (p.defender) return view.hero;
    for (const [e, m] of view.units) if (e.x === p.x && e.z === p.z) return m;
    return null;
  }
  function find(actor, point, only = null) {
    const data = actor.userData.hitSurface;
    if (!data) return null;
    const { geom, parts } = data;
    const positions = geom.attributes.position.array,
      indices = geom.index.array;
    actor.updateWorldMatrix(true, false);
    inv.copy(actor.matrixWorld).invert();
    target.set(point.x, point.y, point.z).applyMatrix4(inv);
    const ray = point.normal;
    incoming.set(sin(ray), min(0.621, point.vertical * 0.204), cos(ray)).transformDirection(inv);
    const x = target.x,
      y = target.y,
      z = target.z;
    const pad = only ? 1.02 : point.mass >= 4 ? 0.837 : 0.543;
    let score = pad * pad;
    let match = -1,
      limit = pad;
    const { a, b, c } = tri;
    // Optional ranges are in the same order as the full pick buffer.
    // A blow stopped by the shield cannot slip onto the fingers behind it.
    if (only && !only.length) return null;
    let band = 0;
    let end = only ? only[0].indexStart + only[0].indexCount : indices.length;
    for (let i = only ? only[0].indexStart : 0; i < indices.length; i += 3) {
      if (i >= end) {
        const range = only[++band];
        if (!range) break;
        i = range.indexStart;
        end = i + range.indexCount;
      }
      const u = indices[i] * 3,
        v = indices[i + 1] * 3,
        w = indices[i + 2] * 3;
      if (
        (positions[u] < x - limit && positions[v] < x - limit && positions[w] < x - limit) ||
        (positions[u] > x + limit && positions[v] > x + limit && positions[w] > x + limit) ||
        (positions[u + 1] < y - limit && positions[v + 1] < y - limit && positions[w + 1] < y - limit) ||
        (positions[u + 1] > y + limit && positions[v + 1] > y + limit && positions[w + 1] > y + limit) ||
        (positions[u + 2] < z - limit && positions[v + 2] < z - limit && positions[w + 2] < z - limit) ||
        (positions[u + 2] > z + limit && positions[v + 2] > z + limit && positions[w + 2] > z + limit)
      )
        continue;
      a.fromArray(positions, u);
      b.fromArray(positions, v);
      c.fromArray(positions, w);
      tri.getNormal(attempt);
      if (!attempt.lengthSq()) continue;
      tri.closestPointToPoint(target, at);
      const d = at.distanceToSquared(target);
      const alignment = attempt.dot(incoming);
      const cost = d + 0.0076 * (1 - abs(alignment));
      if (cost < score) {
        score = cost;
        limit = Math.sqrt(cost);
        normal.copy(attempt).multiplyScalar(alignment > 0 ? -1 : 1);
        direction.copy(at);
        match = u;
      }
    }
    if (match < 0) return null;
    const part = parts.findLast((p) => p.offset <= match);
    if (!part) return null;
    const joint = part.joint;
    const world = direction.clone().applyMatrix4(actor.matrixWorld);
    const surface = normal.clone().transformDirection(actor.matrixWorld);
    joint.updateWorldMatrix(true, false);
    inv.copy(joint.matrixWorld).invert();
    const local = world.clone().applyMatrix4(inv);
    const spot = { world, surface, part, match, joint, at: V(), local, focus: point.mass > 3 ? 6.4 : 11.43 };
    data.spot = spot;
    return spot;
  }
  // Small cut decals are clipped against the triangles of one rigid
  // joint. They bend with that bone, never bleed onto another limb or
  // hang in the air if the plate is detached. All points live in the
  // original coordinate frame, even after clipping against a bevel.
  function clip(poly, axis, limit, sign) {
    if (!poly.length) return poly;
    const result = [];
    let a = poly[poly.length - 1],
      d = a[axis] * sign - limit;
    for (const b of poly) {
      const t = b[axis] * sign - limit;
      if (t > 0 !== d > 0) result.push(a.clone().lerp(b, d / (d - t)));
      if (t <= 0) result.push(b);
      a = b;
      d = t;
    }
    return result;
  }
  function scrape(actor, spot, q, rng) {
    const { geom } = actor.userData.hitSurface;
    const { joint, surface, world, part } = spot;
    const projected = V().set(sin(q.edge), q.vertical, cos(q.edge)).projectOnPlane(surface);
    if (projected.lengthSq() < 0.001 || q.thrust) projected.set(0.71, 0.32, 0.22).projectOnPlane(surface);
    projected.normalize();
    const across = V().crossVectors(surface, projected).normalize();
    const base = new T.Matrix4().makeBasis(projected, across, surface).setPosition(world);
    const local = new T.Matrix4().copy(joint.matrixWorld).invert().multiply(base);
    const toMark = base.invert().multiply(joint.matrixWorld);
    const w = (q.thrust ? 0.077 : q.arm === 2 ? 0.139 : 0.227) * (0.816 + 0.259 * q.speed);
    const h = q.arm === 2 ? 0.041 : q.thrust ? 0.019 : 0.0123;
    const index = geom.index.array,
      vertices = part.p,
      from = part.offset,
      to = from + part.p.length;
    const pos = [],
      shade = [];
    const hard = q.elastic > 0.19;
    const lip = hard ? [0.859, 0.865, 0.751] : [0.251, 0.12, 0.041];
    const baseShade = hard ? [0.034, 0.019, 0.019] : [0.102, 0.019, 0.016];
    const records = [];
    for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
      const a = index[i] * 3;
      if (a < from || a >= to) continue;
      const facet = [a, index[i + 1] * 3, index[i + 2] * 3].map((k) =>
        V()
          .fromArray(vertices, k - from)
          .applyMatrix4(toMark),
      );
      if (facet.every((v) => v.z < -0.084) || facet.every((v) => v.z > 0.036)) continue;
      if (
        facet.every((v) => v.x < -w) ||
        facet.every((v) => v.x > w) ||
        facet.every((v) => v.y < -0.141) ||
        facet.every((v) => v.y > 0.141)
      )
        continue;
      records.push(facet);
    }
    function stripe(half, lo, hi, tint, bias) {
      for (let v of records) {
        v = clip(v, "x", half, 1);
        v = clip(v, "x", half, -1);
        v = clip(v, "y", hi, 1);
        v = clip(v, "y", -lo, -1);
        v = clip(v, "z", 0.082, -1);
        v = clip(v, "z", 0.034, 1);
        for (let j = 2; j < v.length; j++) {
          for (const p of [v[0], v[j - 1], v[j]]) {
            at.copy(p);
            at.z += bias;
            at.applyMatrix4(local);
            pos.push(at.x, at.y, at.z);
            const edge = 1 - 0.69 * abs(p.x / half);
            for (const c of tint) shade.push(c * edge);
          }
        }
      }
    }
    stripe(w, -h, 0.496 * h, baseShade, 0.0031);
    stripe(w * 0.927, h * 0.496, h, lip, 0.0042);
    if (hard) stripe(w * (0.58 + rng() * 0.33), -h * 2.71, -h * 2.366, lip, 0.0031);
    if (!pos.length) return null;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
    return new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        depthWrite: false,
      }),
    );
  }

  function arrow() {
    const f = new Form(),
      shaft = alloy(0x915023),
      collar = alloy(0xe6c281);
    f.rod(shaft, 0, 0.336, 0, 0.026, 0.93, 0.026);
    for (const d of [-1, 1]) {
      f.box(0x942719, d * 0.029, 0.708, 0, 0.059, 0.183, 0.018, 0, 0.247, d * 0.171);
      f.box(0xe9dac4, 0, 0.692, d * 0.028, 0.011, 0.189, 0.059, -d * 0.21);
    }
    for (const y of [0.063, 0.572, 0.811]) f.rod(collar, 0, y, 0, 0.036, 0.035, 0.036);
    return f.bake();
  }
  // Draw the mark from a scene-level effect. Its lifetime is bounded even
  // on high-health training targets, and a vanished mount hides the mark.
  function attach(view, p, q, actor, spot, rng) {
    const embedded = q.arm === 3;
    if ((!embedded && q.arm < 0 && p.source !== "claw") || q.arm === 4 || p.part != null) return;
    let count = 0,
      total = 0;
    for (const f of view.fx) {
      if (!f.o.userData.fixedTo) continue;
      if (f.o.userData.fixedTo === actor) count++;
      total++;
    }
    const fast = view.quality === "fast";
    if (total >= (fast ? 6 : 17) || count >= (fast ? 2 : 4)) return;
    const body = embedded ? arrow() : scrape(actor, spot, q, rng);
    if (!body) return;
    const { joint, local } = spot;
    const pinned = new T.Group();
    pinned.userData.fixedTo = actor;
    pinned.matrixAutoUpdate = false;
    pinned.add(body);
    const life = embedded ? 2.713 : fast ? 1.827 : 3.731;
    const resting = new T.Quaternion();
    if (embedded) {
      body.position.copy(local);
      joint.getWorldQuaternion(rotation);
      side.set(-sin(q.normal), -0.021, -cos(q.normal)).applyQuaternion(rotation.invert()).normalize();
      resting.setFromUnitVectors(at.set(0, 1, 0), side);
    }
    function update(t) {
      pinned.visible = !!actor.parent && actor.visible;
      if (!pinned.visible) return;
      pinned.matrix.copy(joint.matrixWorld);
      pinned.matrixWorldNeedsUpdate = true;
      if (embedded) {
        const time = life * t;
        const size = min(1, (1 - t) * 5.16);
        body.scale.setScalar(size);
        body.quaternion.copy(resting);
        body.rotateX(sin(61 * time) * exp(-12.1 * time) * 0.29);
      } else body.material.opacity = min(1, (1 - t) * 4.39);
    }
    view.timed(pinned, life, update);
    update(0);
  }
  const cast = new T.Raycaster(V(), V(), 0, 1.934);
  // Simulation sweeps the solid footprints. Locate the visible plank,
  // bevel or swinging gong inside that footprint before making a spark.
  function fixture(view, p) {
    const court = view.game.delve ? view.monuments?.userData.fixture?.(p) : view.monuments;
    if (!p.block || !court || (!view.game.delve && !FrostPhysics.training(view.game))) return p;
    court.updateWorldMatrix(true, true);
    cast.ray.direction.set(-sin(p.angle), 0, -cos(p.angle));
    cast.ray.origin.set(p.x, p.y, p.z).addScaledVector(cast.ray.direction, -0.421);
    // Cast only against solids. Sprite.raycast needs a rendering camera
    // and its billboard can never be the contact surface of a strike.
    const solids = [];
    court.traverseVisible((o) => {
      if (o.isMesh && o.userData.fixture?.material === p.material) solids.push(o);
    });
    const [hit] = cast.intersectObjects(solids, false);
    if (!hit) return p;
    const { point, object } = hit;
    const q = p.point;
    if (q) {
      Art.longarms.constrain(view.game, q, point);
      if (q.arm === 3 && p.material === "wood") {
        const local = object.worldToLocal(point.clone());
        attach(view, p, q, court, { joint: object, local }, random(view.impactId * 331));
      }
    }
    return { x: point.x, y: point.y, z: point.z, facet: true };
  }
  function resolve(view, p) {
    const q = p.point;
    if (!q) return null;
    const actor = actorFor(view, p);
    if (!actor) return q;
    const data = actor.userData.hitSurface;
    if (data) data.spot = null;
    if (p.source === "direct" || (p.force < 0.438 && !p.lethal)) return q;
    const joint = Art.plates.position(view, p);
    const aim = joint ? { ...q, x: joint.x, y: joint.y, z: joint.z } : q;
    const spot = find(actor, aim);
    if (!spot) return aim;
    const rng = random((view.impactId + 1) * 10639 + p.n);
    attach(view, p, q, actor, spot, rng);
    if (p.defender && p.source === "claw")
      Art.bindSteel.intercept(view, p.fromX, p.fromZ, spot.world, p.angle, false);
    Art.longarms.constrain(view.game, q, spot.world);
    const { x, y, z } = spot.world;
    return { ...q, x, y, z, facet: true, nx: spot.surface.x, ny: spot.surface.y, nz: spot.surface.z };
  }

  // Aim at the outer face of the actual raised guard. Two-hand grips
  // instead intercept on the haft or the steel between the two hands.
  function intercept(actor, p) {
    const { buckler, catchers } = actor.userData;
    if (!catchers?.length) return null;
    const b = p.block;
    if (b.id >= 5) {
      target.set(b.side * 0.149, 1.418 + b.rise * 0.59, 0.812);
      target.applyAxisAngle(at.set(0, 1, 0), b.angle * 0.524);
      actor.localToWorld(target);
    } else {
      target.set(b.side * 0.232, b.rise, 0.384);
      buckler.localToWorld(target);
    }
    return find(
      actor,
      {
        x: target.x,
        y: target.y,
        z: target.z,
        normal: b.angle + p.angle + pi,
        vertical: -b.rise * 1.6,
        mass: 1,
      },
      catchers,
    );
  }
  const clashes = new WeakMap();
  function parry(view, p) {
    const actor = view.hero,
      b = p.block;
    if (!actor || !b) return;
    // A press and an interception can share one simulation step.
    // Refit the raised arms even if the preceding frame was idle.
    actor.userData.pose(FrostFencing.pose(view.game), view.t);
    const impact = intercept(actor, p);
    if (!impact) return;
    const world = impact.world;
    const theta = p.angle + b.angle;
    const normal = Math.atan2(impact.surface.x, impact.surface.z);
    const edge = theta + 1.174 * (b.side > 0 ? -1 : 1);
    const point = {
      x: world.x,
      y: world.y,
      z: world.z,
      facet: true,
      material: "plate",
      arm: b.missile ? 4 : -1,
      elastic: 0.325,
      normal,
      edge,
      vertical: -0.551,
      across: !b.missile,
      thrust: b.missile,
      speed: b.load,
    };
    clashes.set(b, point);
    if (!b.missile) Art.bindSteel.intercept(view, b.x, b.z, world, theta + pi, b.strong);
    if (!b.missile)
      attach(view, { source: "claw" }, point, actor, impact, random((view.impactId + 53) * 11903));
    return point;
  }
  const chips = {
    wood: [0x994e28, 0xe8ae62, 0.029, 0.187, 0.036],
    plate: [0x443638, 0xf5cf87, 0.068, 0.149, 0.019],
    bronze: [0xad663e, 0xefa251, 0.081, 0.172, 0.019],
    bell: [0xc18646, 0xffdf94, 0.081, 0.15, 0.026],
    crystal: [0x4385ba, 0xbbeaff, 0.071, 0.231, 0.056],
    cloth: [0x43302e, 0x9b6555, 0.094, 0.164, 0.014],
    leather: [0x632718, 0xbd733c, 0.086, 0.178, 0.018],
    hide: [0x641912, 0x992319, 0.061, 0.087, 0.043],
    scale: [0x2c786f, 0xb3c6bc, 0.103, 0.163, 0.029],
    bone: [0xc29072, 0xfce3af, 0.057, 0.163, 0.053],
    stone: [0x605354, 0xcab49c, 0.133, 0.136, 0.108],
  };
  const tints = new T.Color(),
    bright = new T.Color();
  function fragmentMesh(shell) {
    const { faces, vertices, tones } = shell;
    const p = [],
      c = [];
    for (let i = 0; i < faces.length; i++) {
      const j = 3 * faces[i],
        g = tones[Math.floor(i / 3)];
      p.push(vertices[j], vertices[j + 1], vertices[j + 2]);
      c.push(g, g, g);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function splinters(view, p, x, y, z, yaw, strength, rng) {
    const fast = view.quality === "fast";
    if (view.fx.reduce((n, f) => n + (f.o.userData.chip ? 1 : 0), 0) >= (fast ? 3 : 9)) return;
    const [hue, pale, sx, sy, sz] = chips[p.material];
    const [bounce, , friction] = FrostPhysics.surfaces[p.material];
    const count = Math.ceil((fast ? 0.714 : 1) * (p.bump ? 11 : p.broken ? 12 : p.heavy ? 9 : 5));
    const D = FrostDebris;
    const shape = D.flake(p.material, rng),
      geo = fragmentMesh(shape);
    const metal = p.material === "bronze" || p.material === "bell" || p.material === "plate";
    const mat = new T.MeshPhongMaterial({
      specular: metal ? 0xedbb96 : p.material === "crystal" ? 0xaceaff : 0x302735,
      shininess: metal ? 23 : p.material === "crystal" ? 41 : 9,
      vertexColors: true,
      flatShading: true,
    });
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.position.set(x, y, z);
    mesh.userData.chip = true;
    mesh.frustumCulled = false;
    let shadow;
    if (!fast) {
      const pad = new T.PlaneGeometry(1, 1).rotateX(-pi / 2);
      shadow = new T.InstancedMesh(
        pad,
        new T.MeshBasicMaterial({ map: Art.contact, transparent: true, depthWrite: false, opacity: 0.679 }),
        count,
      );
      shadow.frustumCulled = false;
      shadow.renderOrder = 2;
      mesh.add(shadow);
    }
    const batch = [];
    const life = fast ? 1.17 : p.ground ? 2.593 : 1.983;
    const floor = 0.029 - y;
    const g = view.game;
    const mask = g.delve || g.wreck ? (dx, dz) => g.combatFloor(x + dx, z + dz) : null;
    for (let i = 0; i < count; i++) {
      const a = yaw + (i % 3 ? (rng() - 0.5) * 1.837 : rng() * pi * 2);
      const speed = (1.14 + 4.271 * rng()) * strength;
      const size = (0.33 + 0.831 * rng()) * min(1.3, 0.41 + strength * 0.54);
      const air = p.ground ? 1.77 : p.point?.drop ? -3.37 : 1.438;
      const q = D.part(shape, sx * size, sy * size, sz * size, rng);
      q.vx = sin(a) * speed;
      q.vz = cos(a) * speed;
      q.vy = (rng() * 5.4 + air - 1.54) * strength;
      q.y = max(floor - q.oy, 0);
      mesh.setColorAt(i, tints.set(hue).lerp(bright.set(pale), rng() ** 1.43));
      batch.push(q);
    }
    const o = new T.Object3D();
    let steps = 0;
    function update(u) {
      // Integrate in fixed slices. Never interpolate a contact back into
      // the air when the same scene is rendered again in the photo booth.
      const target = Math.floor((u * life) / D.dt + 0.000001);
      while (steps < target) {
        steps++;
        for (const q of batch) D.step(q, floor, bounce, 0.189 + friction * 0.937, mask);
      }
      const weight = min(1, (1 - u) * 5.7);
      for (let i = 0; i < count; i++) {
        const q = batch[i];
        const lift = q.y - floor;
        o.position.set(q.x, q.rest ? floor + lift * weight : q.y, q.z);
        o.scale.set(q.sx * weight, q.sy * weight, q.sz * weight);
        o.quaternion.set(q.qx, q.qy, q.qz, q.qw);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        if (shadow) {
          const k = lift < 0 ? 0 : weight * max(0, 1 - 2.313 * max(0, lift - q.radius));
          o.position.set(q.x, floor + 0.005, q.z);
          o.rotation.set(0, Math.atan2(2 * (q.qx * q.qy - q.qw * q.qz), 2 * (q.qy * q.qz + q.qw * q.qx)), 0);
          o.scale.set(3.24 * k * max(q.sx, q.sz), 1, 3.33 * k * q.sy);
          o.updateMatrix();
          shadow.setMatrixAt(i, o.matrix);
        }
      }
      if (shadow) shadow.instanceMatrix.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
    view.timed(mesh, life, update);
    update(0);
  }
  // Detach the actual rigid pieces gripped by the defeated actor. Only
  // their geometry is copied. The source skeleton stays bound for the fall.
  function weapon(actor) {
    const rack = actor.userData.hitSurface,
      hilt = actor.userData.hilt;
    if (!rack || !hilt || hilt.scale.x < 0.045) return null;
    const { geom, parts } = rack;
    const index = geom.index.array,
      colors = geom.attributes.color.array;
    const vertices = [],
      normals = [],
      rgb = [],
      indices = [];
    hilt.userData.detach?.();
    hilt.updateWorldMatrix(true, true);
    inv.copy(hilt.matrixWorld).invert();
    const frame = new T.Matrix4(),
      axis = new T.Matrix3();
    for (const part of parts) {
      let node = part.joint;
      while (node && node !== hilt) node = node.parent;
      if (!node) continue;
      const origin = vertices.length / 3 - part.offset / 3;
      frame.multiplyMatrices(inv, part.joint.matrixWorld);
      axis.getNormalMatrix(frame);
      for (let j = 0; j < part.p.length; j += 3) {
        at.fromArray(part.p, j).applyMatrix4(frame);
        normal.fromArray(part.n, j).applyNormalMatrix(axis);
        vertices.push(at.x, at.y, at.z);
        normals.push(normal.x, normal.y, normal.z);
        const k = part.offset + j;
        rgb.push(colors[k], colors[k + 1], colors[k + 2]);
      }
      for (let j = part.indexStart; j < part.indexStart + part.indexCount; j++)
        indices.push(index[j] + origin);
    }
    if (!indices.length) return null;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    const centre = geo.boundingBox.getCenter(V()),
      span = geo.boundingBox.getSize(V());
    geo.translate(-centre.x, -centre.y, -centre.z);
    const piece = new T.Mesh(
      geo,
      new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 37, specular: 0x9e886c }),
    );
    hilt.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
    piece.position.copy(centre).applyMatrix4(hilt.matrixWorld);
    piece.userData.height = max(0.033, min(0.256, span.z * 0.43)) * piece.scale.z;
    piece.userData.thrown = true;
    hilt.scale.setScalar(0.0001);
    return piece;
  }
  function disarm(view, e, actor) {
    const h = e.reaction?.hit,
      p = h?.point;
    if (!p || e.kind === 2 || e.anchor || h.source === "direct" || p.speed < 0.416) return;
    if (view.fx.filter((f) => f.o.userData.thrown).length >= (view.quality === "fast" ? 3 : 8)) return;
    const m = weapon(actor);
    if (!m) return;
    const g = view.game,
      dir = h.yaw || 1;
    const start = m.position.clone();
    const theta = p.push + dir * 1.315;
    const x = sin(theta),
      z = cos(theta);
    const speed = min(6.223, 2.52 + p.speed * 1.637);
    const floor = m.userData.height;
    const spin = new T.Quaternion(),
      initial = m.quaternion.clone();
    const scale = m.scale.x;
    const settle = new T.Quaternion().setFromEuler(new T.Euler(pi * 0.5, theta + 1.298, 0, "YXZ"));
    const rot = V()
      .set(z, dir * 0.335, -x)
      .normalize();
    const lift = min(4, 1.841 + p.speed * 0.91),
      base = max(0.13, start.y - floor),
      gravity = 16.9;
    const strike = Math.sqrt(lift * lift + 2 * gravity * base);
    const flight = (lift + strike) / gravity;
    const time = flight + (2 * strike * 0.261) / gravity;
    if (!g.combatFloor(start.x, start.z)) {
      start.x = e.x;
      start.z = e.z;
    }
    const track = FrostPhysics.slide(g, start.x, start.z, x * speed, z * speed, 0.437, 1.731);
    const life = time + (view.quality === "fast" ? 0.592 : 1.55);
    view.timed(m, life, (u) => {
      const t = life * u,
        air = min(flight, t),
        ground = max(0, t - flight);
      const bounce = max(0, strike * 0.261 * ground - gravity * 0.5 * ground * ground);
      const move = air + 0.088 * (1 - exp(-ground * 8.831));
      FrostPhysics.position(track, move, m.position);
      m.position.y = floor + (ground > 0 ? bounce : max(0, base + lift * t - 0.5 * gravity * t * t));
      m.quaternion.multiplyQuaternions(
        spin.setFromAxisAngle(rot, (-air * 9.741 - ground * 3.41) * dir),
        initial,
      );
      m.quaternion.slerp(settle, Math.min(1, ground / (time - flight + 0.024)));
      m.scale.setScalar(scale * min(1, (1 - u) * 5.931));
    });
  }
  return { find, fixture, resolve, splinters, weapon, disarm, intercept, parry, clashes };
})();
