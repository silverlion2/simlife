"use strict";
// Place the strike on a triangle of the current articulated mesh. The
// game has already adjudicated range, timing, obstruction, damage and
// armour. Poses and graphics settings therefore cannot change a roll.
FrostFX.surface = (() => {
  const { T, Form, pi } = Art,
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
  const pierce = new T.Ray();
  function find(actor, point, only = null, remember = true, outside = false) {
    const data = actor.userData.hitSurface;
    if (!data) return null;
    const { geom, parts } = data;
    const positions = geom.attributes.position.array,
      indices = geom.index.array;
    actor.updateWorldMatrix(true, false);
    inv.copy(actor.matrixWorld).invert();
    target.set(point.x, point.y, point.z).applyMatrix4(inv);
    const ray = point.normal;
    if (point.down) {
      const flat = Math.sqrt(max(0, 1 - point.down ** 2));
      incoming.set(sin(ray) * flat, -point.down, cos(ray) * flat).transformDirection(inv);
    } else incoming.set(sin(ray), min(0.621, point.vertical * 0.204), cos(ray)).transformDirection(inv);
    const x = target.x,
      y = target.y,
      z = target.z;
    const pad = point.pad ?? (only ? 1.02 : point.mass >= 4 || point.arm === 6 ? 0.837 : 0.543);
    let score = pad * pad;
    let match = -1,
      limit = pad;
    const { a, b, c } = tri;
    // The intended point can be under a second lamella or the clasp on
    // a breastplate. Sweep from outside first, falling back to a nearest
    // facet only on a miss (for example a narrow arm between samples).
    let front = Infinity;
    if (outside) {
      pierce.origin.copy(target).addScaledVector(incoming, -pad);
      pierce.direction.copy(incoming);
    }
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
      if (outside) {
        const finish = geom.attributes.finish.array[indices[i]];
        // The soft plume bends away from a descending blade.
        if (finish === 2 || (finish === 0 && point.down && only?.[band].garment === 4)) continue;
      }
      a.fromArray(positions, u);
      b.fromArray(positions, v);
      c.fromArray(positions, w);
      tri.getNormal(attempt);
      if (!attempt.lengthSq()) continue;
      if (outside) {
        if (pierce.intersectTriangle(a, b, c, false, at)) {
          const t = pierce.origin.distanceTo(at);
          if (t < front && t <= pad * 1.548) {
            front = t;
            normal.copy(attempt).multiplyScalar(attempt.dot(incoming) > 0 ? -1 : 1);
            direction.copy(at);
            match = u;
          }
        }
        if (front < Infinity) continue;
      }
      tri.closestPointToPoint(target, at);
      const d = at.distanceToSquared(target);
      const alignment = attempt.dot(incoming);
      // A swept projectile already specifies the point reached by its
      // surface. Picking a more frontal decorative facet can detach the spark.
      const cost = point.exact ? d : d + 0.0076 * (1 - abs(alignment));
      if (cost < score) {
        score = cost;
        if (!outside) limit = Math.sqrt(cost);
        normal.copy(attempt).multiplyScalar(alignment > 0 ? -1 : 1);
        direction.copy(at);
        match = u;
      }
    }
    if (match < 0) return null;
    const part = parts.findLast((p) => p.offset <= match);
    if (!part) return null;
    const joint = part.joint;
    // Released plates stay in the rigid palette at tiny scale. If a
    // follow-up happened to pick that remnant, try only visible parts
    // along the same ray without expanding its original reach.
    if (!joint.visible && !only && data.skipDetached)
      return find(actor, { ...point, pad }, parts.filter((p) => p.joint.visible), remember, outside);
    const world = direction.clone().applyMatrix4(actor.matrixWorld);
    const surface = normal.clone().transformDirection(actor.matrixWorld);
    joint.updateWorldMatrix(true, false);
    inv.copy(joint.matrixWorld).invert();
    const local = world.clone().applyMatrix4(inv);
    let spot = { world, surface, part, match, joint, at: V(), local, focus: point.mass > 3 ? 6.4 : 11.43 };
    // A lowered shield can project past the ordinary pick radius. Once
    // the short strike has found that shield, cast back from the wrap
    // along the same line to catch its outer rim before the back plate.
    if (point.ferruleReach && !only && front < Infinity && actor.userData.guardPieces?.includes(part)) {
      const reach = point.ferruleReach / actor.scale.x;
      if (reach > pad)
        spot = find(actor, { ...point, pad: reach }, actor.userData.guardPieces, false, true) ?? spot;
    }
    if (remember) data.spot = spot;
    return spot;
  }
  function worn(actor, point, remember = false) {
    return find(actor, { ...point, pad: 0.543 }, actor.userData.worn, remember, true);
  }
  // A body check captures the whole cluster of teeth. A projecting
  // glove outside that cluster must not pull a passing canine backwards.
  // Fit the actual tip in the pose already locked by the sweep.
  function canine(actor, p, aim) {
    const bite = p.incoming.bite;
    if (!Number.isFinite(bite.phase) || !FrostPounce.tips[bite.part]) return null;
    const tip = FrostPounce.jaw(bite.phase, bite.low, FrostPounce.tips)[bite.part];
    const c = cos(bite.angle),
      s = sin(bite.angle);
    return find(
      actor,
      {
        ...aim,
        exact: true,
        pad: 0.543,
        x: p.fromX + tip.x * c + tip.z * s,
        y: tip.y,
        z: p.fromZ - tip.x * s + tip.z * c,
      },
      actor.userData.worn,
    );
  }
  // Read the same slot and treatment as the armour shader. Plain
  // straps and the underside of a glove inherit the nearest worn joint.
  // Do not let an off-hand colour reference name the shield as a wound.
  const visitors = new WeakMap();
  const fangMarks = new WeakMap();
  const edges = new WeakMap();
  function seatEdge(face, spot) {
    face.edgeHit = true;
    edges.set(face, spot);
    return face;
  }
  function dressing(actor, spot, q) {
    const { geom } = actor.userData.hitSurface;
    const index = spot.match / 3;
    const layer = Math.round(geom.attributes.finish.getX(index) * 1000);
    const stamp = Math.floor(geom.attributes.polish.getX(index) / 8) - 1;
    const slot = stamp > 0 && stamp !== 9 ? stamp : spot.part.garment;
    if (slot === 4 && actor.userData.appearance?.helm && (layer === -1000 || layer === -2000)) {
      const garment = layer === -1000 ? "面部" : "须发";
      return { ...q, garment, coating: null, material: "hide", elastic: FrostPhysics.surfaces.hide[0] };
    }
    const skin = actor.userData.outfit[slot];
    const garment = slot === 4 && actor.userData.appearance?.helm === 2
      ? "束发与须饰"
      : FrostArsenal.names[slot]?.[skin] ?? FrostArsenal.slots[slot];
    const material = layer === 911 ? "bronze" : layer === -5000 ? "leather" : layer <= 0 ? "cloth" : "plate";
    const coating = layer === 1240 ? "锁环" : layer === 1380 ? "珐琅" : layer === 1120 ? "錾纹钢" : null;
    return { ...q, garment, coating, material, elastic: FrostPhysics.surfaces[material][0] };
  }
  // The model may expose a glove, strap, boot or haft below a plate.
  // This affects only the visual contact, never the actor's defence.
  function region(actor, spot, q) {
    const garment = spot.part.region;
    const tag = Math.round(actor.userData.hitSurface.geom.attributes.finish.getX(spot.match / 3) * 1000);
    const material =
      tag === 911
        ? "bronze"
        : tag === 816
          ? "crystal"
          : tag > 0 && tag < 1500
            ? "plate"
            : tag === -5000
              ? "leather"
              : tag === -1000 || tag === -2000
                ? "hide"
                : tag === -4000
                  ? "bone"
                  : !tag && garment !== "兵刃" && garment !== "法杖" && garment !== "盾牌"
                    ? "cloth"
                    : q.material;
    const coating = tag === 1240 ? "锁环" : tag === 1380 ? "珐琅" : tag === 1120 ? "錾纹钢" : null;
    return { ...q, garment, coating, material, elastic: FrostPhysics.surfaces[material][0] };
  }
  // The collider names the underlying defence. Only the rendered edge
  // knows whether it actually touched a rivet, vambrace or exposed glove.
  // Freeze the lever and its moment in the joint's parent frame. Neither
  // a turn nor another hit on the same arm should change that first kick.
  function edge(actor, spot, q, face) {
    const { joint, side, pivot } = spot.part.site;
    seatEdge(face, spot);
    if (side && face.garment === spot.part.region) {
      const name = face.garment;
      const grip = name === "前臂" ? "手" : name === "盾牌" ? "臂盾" : "手" + name;
      face.garment = (side > 0 ? "左" : "右") + (joint === "wrist" ? grip : name);
    }
    const marks = (actor.userData.contactMarks ??= new WeakMap());
    if (marks.has(q)) return;
    const lever = V().subVectors(spot.world, pivot.getWorldPosition(at));
    const drive = V().set(sin(q.push), q.vertical, cos(q.push));
    if (q.across) drive.lerp(incoming.set(sin(q.edge), q.vertical, cos(q.edge)), 0.32);
    const basis = pivot.parent.getWorldQuaternion(rotation).invert();
    const m = lever.cross(drive).applyQuaternion(basis).divideScalar(actor.scale.x);
    const twist = { pitch: m.x, turn: m.y, roll: m.z };
    marks.set(q, FrostLimbs.measure(face, joint, side, twist));
  }
  // In recovery local +Y points toward the feathers. A snapped shaft
  // shares the full shaft's pivot, so both sections begin in contact.
  function arrow(section = 0, id = 0) {
    const f = new Form();
    Art.shaft(f, id, 0.198, { fallen: true, section });
    const result = f.bake();
    result.userData.headType = id;
    result.userData.segment = section;
    return result;
  }
  // Resolve an oblique arrow in the struck facet's frame. Energy in
  // the normal component follows the material restitution. Keep the
  // reflected shaft cosmetic so it can never deliver a second hit.
  function ricochet(view, p, q, spot) {
    const cap = view.quality === "fast" ? 3 : 7;
    let count = view.fx.filter((f) => f.o.userData.shaft).length;
    if (count >= cap) return;
    const [bounce, , friction] = FrostPhysics.surfaces[q.material];
    const angle = p.shieldFace ? p.angle : q.normal;
    const travel = V()
      .set(sin(angle), -(p.entry?.slope ?? p.shaftSlope ?? 0.124), cos(angle))
      .normalize();
    const n = spot.surface.clone();
    const front = V().set(-sin(q.normal), 0, -cos(q.normal));
    if (n.dot(front) < 0) n.negate();
    // A narrow stud may face sideways. Its backing still prevents
    // a reflected arrow from travelling through the bearer.
    const along = travel.dot(n);
    const mass = n.clone().multiplyScalar(Math.min(-0.132, along));
    const velocity = travel
      .clone()
      .sub(mass)
      .multiplyScalar(1 - friction)
      .addScaledVector(mass, -bounce);
    const gap = velocity.dot(front);
    if (gap < 0.18) velocity.addScaledVector(front, 0.18 - gap);
    const scale = 9.681 + 0.867 * q.speed;
    velocity.multiplyScalar(scale);
    const split = p.tip?.result === "split";
    const stunned = p.tip?.result === "rebound";
    const sign = velocity.x * front.z - velocity.z * front.x < 0 ? -1 : 1;
    const near = Math.atan2(velocity.x, velocity.z);
    travel.negate();
    for (const section of split ? [1, 2] : [0]) {
      if (++count > cap) break;
      const body = arrow(section, p.tip?.id ?? 0);
      body.quaternion.setFromUnitVectors(at.set(0, 1, 0), travel);
      body.position.copy(spot.world).addScaledVector(travel, 0.204);
      body.userData.shaft = true;
      const stub = section === 1;
      const turn = section === 2 ? -sign : sign;
      FrostFX.loose.throwPiece(view, body, p.e ?? p, {
        angle: near + (split ? turn * 0.421 : 0),
        speed: min(7.95, Math.hypot(velocity.x, velocity.z)) * (stub ? 0.428 : stunned ? 0.596 : 1),
        spin: turn * (stub ? 16.93 : stunned ? 6.78 : 7.89 + min(5.627, abs(velocity.y))),
        lift: stub ? 0.286 : stunned ? 0.824 : split ? 1.267 : min(2.893, max(-2.934, velocity.y)),
        side: turn,
        material: stub || stunned ? "plate" : "wood",
      });
    }
  }
  // Metal and wood retain the impression for the life of the suit.
  // The shaft itself is temporary, pinned to the joint of the hit.
  function attach(view, p, q, actor, spot) {
    const fast = view.quality === "fast";
    FrostFX.wear.apply(actor, spot, p, q, fast);
    if (q.arm !== 3 || p.tip?.result === "exit") return;
    if (p.tip ? p.tip.result !== "pin" : p.shieldFace && q.material !== "wood")
      return ricochet(view, p, q, spot);
    if (p.head === 3) return;
    let count = 0,
      total = 0;
    for (const f of view.fx) {
      if (!f.o.userData.fixedTo) continue;
      if (f.o.userData.fixedTo === actor) count++;
      total++;
    }
    if (total >= (fast ? 6 : 17) || count >= (fast ? 2 : 4)) return;
    const body = new T.Group();
    const shaft = arrow(0, p.tip?.id ?? p.head ?? 0);
    body.add(shaft);
    const { joint, local } = spot;
    const pinned = new T.Group();
    pinned.userData.fixedTo = actor;
    if (spot.bark) pinned.userData.terrainPin = { x: spot.world.x, z: spot.world.z };
    if (p.shieldFace) pinned.userData.shieldJoint = joint;
    else if (actor.userData.plates)
      for (const plate of actor.userData.plates.values()) {
        if (plate.node === joint) {
          pinned.userData.plateJoint = joint;
          break;
        }
      }
    pinned.matrixAutoUpdate = false;
    pinned.add(body);
    const life = 2.713;
    const resting = new T.Quaternion();
    body.position.copy(local);
    joint.getWorldQuaternion(rotation);
    const angle = p.shieldFace ? p.angle + (p.shaftSlope == null ? count * 0.124 : 0) : q.normal;
    side
      .set(-sin(angle), p.entry?.slope ?? p.shaftSlope ?? -0.021 + count * 0.038, -cos(angle))
      .applyQuaternion(rotation.invert())
      .normalize();
    let depth = p.tip?.depth ?? 0.149;
    if (spot.bark) {
      // A grazing shaft catches more shallowly. Keep its tail on the
      // outside of a folded or tilted trunk even at peak flex.
      const n = spot.surface.clone().applyQuaternion(rotation);
      const incidence = side.dot(n);
      if (incidence < 0.38) side.addScaledVector(n, 0.45 - incidence).normalize();
      depth = 0.056 + 0.083 * Math.max(0, incidence);
    }
    // Anchor at the surface. A vibrating tail cannot pull its
    // insertion point out of the joint, even as it fades.
    shaft.position.y = 0.198 - depth;
    resting.setFromUnitVectors(at.set(0, 1, 0), side);
    function update(t) {
      pinned.visible = !!actor.parent && actor.visible && !(spot.bark && veiled(view, spot.world));
      if (!pinned.visible) return;
      pinned.matrix.copy(joint.matrixWorld);
      pinned.matrixWorldNeedsUpdate = true;
      const time = life * t;
      const size = min(1, (1 - t) * 5.16);
      body.scale.setScalar(size);
      body.quaternion.copy(resting);
      if (!spot.bark || view.feedback !== 0)
        body.rotateX(
          sin((50 + 79 * depth) * time) * exp(-(8 + 27 * depth) * time) * (0.308 - 0.88 * depth),
        );
    }
    view.timed(pinned, life, update);
    update(0);
  }
  const cast = new T.Raycaster(V(), V(), 0, 1.934);
  const faceNormal = V(),
    normalMatrix = new T.Matrix3();
  function facet(point, n) {
    return { ...point, facet: true, nx: n.x, ny: n.y, nz: n.z };
  }
  // A shaft fixed to an opened trunk must disappear with it. Sample
  // the centre of the attachment in the same aperture as the terrain.
  function veiled(view, p) {
    const u = view.rangeGround?.userData.highlands;
    if (!u?.line || p.y < 0.43) return false;
    const h = u.eye.value,
      ray = u.line.value;
    const x = p.x - h.x,
      y = p.y - h.y,
      z = p.z - h.z;
    const depth = x * ray.x + y * ray.y + z * ray.z;
    if (depth < -0.42 || max(depth, x * ray.x + z * ray.z) < -0.14) return false;
    const s = min(1, max(0, depth / ray.w));
    const lens = u.perspective.value;
    const radius = lens > 1.5 ? 3.75 - 1.88 * s : lens > 0.5 ? 1.57 - 0.68 * s : 2.41;
    return (
      (lens > 0.5 && s > 0.66) ||
      Math.hypot(x - depth * ray.x, 0.84 * (y - depth * ray.y), z - depth * ray.z) < radius
    );
  }
  // Reach simulation uses circles, but the visible trunk leans and a
  // crag can be a stack of several slabs. Intersect only the triangles
  // indexed for the struck body. The rest of the chunk stays batched.
  function reachFixture(view, p, fixtures) {
    const body = FrostReach.contact(p.x, p.z, p.source === "collision" ? 0.52 : 0.04);
    const section = body && fixtures.get(body);
    if (!section?.mesh) return null;
    const { mesh, begin, end } = section;
    const { index, attributes } = mesh.geometry;
    const position = attributes.position;
    const q = p.point;
    mesh.updateWorldMatrix(true, false);
    inv.copy(mesh.matrixWorld).invert();
    target.set(p.x, p.y, p.z).applyMatrix4(inv);
    const h = !p.defender && q && q.arm < 3 && view.game.h;
    incoming.set(-sin(p.angle), 0, -cos(p.angle));
    if (h && Math.hypot(p.x - h.x, p.z - h.z) > 0.01) incoming.set(p.x - h.x, 0, p.z - h.z);
    incoming.transformDirection(inv);
    pierce.direction.copy(incoming);
    const depth = body.r * 1.43 + 0.47;
    pierce.origin.copy(target).addScaledVector(incoming, -depth);
    const read = (i) => {
      tri.a.fromBufferAttribute(position, index.getX(i));
      tri.b.fromBufferAttribute(position, index.getX(i + 1));
      tri.c.fromBufferAttribute(position, index.getX(i + 2));
    };
    let near = Infinity,
      match = -1;
    for (let i = begin; i < end; i += 3) {
      read(i);
      if (!pierce.intersectTriangle(tri.a, tri.b, tri.c, false, at)) continue;
      const along = at.distanceTo(pierce.origin) - depth;
      if (along < near) {
        near = along;
        attempt.copy(at);
        match = i;
      }
    }
    // An oblique ray through a gap may find the far back of a shelf,
    // beyond the blade's reach. Prefer its near lip (slightly lower)
    // to floating the edge or stretching the wielder's arms.
    if (near > Math.min(0.49, body.r * 0.8 + 0.071)) {
      let missed = near * near;
      for (let i = begin; i < end; i += 3) {
        read(i);
        tri.closestPointToPoint(target, at);
        if (at.y < 0.036) continue;
        const gap = at.distanceToSquared(target);
        if (gap < missed && tri.getNormal(normal).lengthSq() > 0.9) {
          missed = gap;
          attempt.copy(at);
          match = i;
        }
      }
    }
    if (match < 0) return null;
    read(match);
    tri.getNormal(faceNormal);
    if (faceNormal.dot(incoming) > 0) faceNormal.negate();
    const world = attempt.clone().applyMatrix4(mesh.matrixWorld);
    const surface = faceNormal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(mesh.matrixWorld));
    if (q) {
      if (q.arm < 3 && !p.defender && view.game.art?.cut?.bite?.point === q)
        Art.longarms.constrain(view.game, q, world);
      // A blunt head, or a point on stone, has an arrowFall event.
      // Seat only an embedded head, and only once.
      if (q.arm === 3 && p.material === "wood" && p.head !== 3) {
        const holder = mesh.parent.parent;
        attach(view, p, q, holder, { joint: mesh, local: attempt.clone(), surface, bark: true, world });
      }
    }
    return facet({ x: world.x, y: world.y, z: world.z, terrain: section }, surface);
  }
  // Simulation sweeps the solid footprints. Locate the visible plank,
  // bevel or swinging gong inside that footprint before making a spark.
  function fixture(view, p) {
    if (view.game.range && p.block && (p.material === "wood" || p.material === "stone")) {
      const fixtures = view.rangeGround?.userData.highlands?.fixtures;
      if (fixtures) {
        const point = reachFixture(view, p, fixtures);
        if (point) return point;
      }
    }
    const cargo = p.block && view.freight?.userData.contact(p);
    if (cargo) return cargo;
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
        attach(view, p, q, court, { joint: object, local });
      }
    }
    faceNormal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(object.matrixWorld));
    if (faceNormal.dot(cast.ray.direction) > 0) faceNormal.negate();
    return facet({ x: point.x, y: point.y, z: point.z }, faceNormal);
  }
  const leadOffset = 0.56;
  // Aim into the target from the attacking shoulder. Casting from
  // the opposite side of the arc can put the first hit behind the ribs.
  function approach(g, p, q, actor, exposed) {
    const c = g.art?.cut;
    // Once the centre catch has gone, a descending third stroke can
    // reach the crown instead of the old shoulder-height capsule. Trace
    // from outside through the entire rig: a lifted shield, horn or
    // haft still intercepts. The wind-up and the live cut share this ray.
    const head = actor.userData.exposedCrown;
    if (
      exposed && head && p.local === 0 && q.drop && q.arm >= 0 && q.arm <= 2 &&
      p.source === "blade" && c?.id === q.arm && !c.crossing && !c.special && !c.wide
    ) {
      head.getWorldPosition(at);
      return { ...q, x: at.x, y: at.y, z: at.z, down: 0.814, pad: 0.731 };
    }
    // At grappling range the pommel comes forward from the braced
    // palm. Cast from that side, not from the far side of a wide axe arc.
    if (q.arm === 5 && c?.id === 5 && !c.crossing && !c.special && !c.wide && p.source === "blade") {
      if (p.creature) {
        // Cast from outside the whole animal. At close quarters bring
        // the ferrule onto the cheek or high shroud, above the muzzle
        // and pincers. The owl's breast sits higher than either.
        const a = c.angle,
          close = p.pommel;
        const wolf = close && p.creature === 1,
          spider = p.creature === 2;
        const reach = wolf ? max(0, min(1, (Math.hypot(g.h.x - p.x, g.h.z - p.z) - 2.06) / 0.48)) : 0;
        const across = (p.x - g.h.x) * cos(a) - (p.z - g.h.z) * sin(a);
        const lead = wolf ? max(-0.518, min(0.518, across)) : 0.0;
        const side = wolf
          ? 0.524 - 0.053 * reach - lead
          : spider
            ? close
              ? 0.354
              : -0.128
            : close
              ? 0.232
              : 0.083;
        const height = (close ? [1.418, 1.155, 1.525] : [1.344, 1.287, 1.581])[p.creature - 1];
        const axial = close ? 0.112 : 0.049;
        const normal = wolf ? a + 0.622 - 0.122 * reach : spider ? a + (close ? 0.418 : -0.162) : a;
        return {
          ...q,
          x: p.x + side * cos(a) - axial * sin(normal),
          z: p.z - side * sin(a) - axial * cos(normal),
          y: height,
          normal,
          vertical: 0,
          pad: 1.854,
        };
      }
      if (p.pommel && !p.boss) {
        const a = c.angle,
          shift = 0.249;
        const normal = a + 0.344;
        const x = p.x + shift * cos(a) - 0.229 * sin(normal),
          z = p.z - shift * sin(a) - 0.229 * cos(normal);
        const reach =
          (x - g.h.x + leadOffset * cos(a)) * sin(normal) + (z - g.h.z - leadOffset * sin(a)) * cos(normal);
        return {
          ...q,
          x,
          z,
          ferruleReach: max(0, min(reach, -Art.armaments.pole.guide[0][0])),
          y: min(1.337, q.y),
          normal,
          vertical: 0,
        };
      }
    }
    if (q.arm !== 6 || c?.id !== 6 || c.crossing || c.special || c.wide) return q;
    const sign = p.yaw < 0 ? 1 : -1,
      a = c.angle;
    const x = p.x + sign * 0.16 * cos(a),
      z = p.z - sign * 0.16 * sin(a);
    const normal = Math.atan2(x - g.h.x - sign * 0.42 * cos(a), z - g.h.z + sign * 0.42 * sin(a));
    return {
      ...q,
      x: x - 0.22 * sin(normal),
      z: z - 0.22 * cos(normal),
      normal,
      vertical: (q.y - 1.584) * 2.42,
    };
  }
  function windup(view, cut) {
    if (cut.special || cut.wide || cut.crossing) return;
    if (FrostTechniques.uses(cut.id)) {
      for (const part of cut.parts || []) forecast(view, cut, part);
    } else forecast(view, cut, null);
  }
  // The short end comes from the leading hand, offset from the sternum.
  function shortBearing(view, q) {
    const h = view.game.h;
    const dx = q.x - h.x,
      dz = q.z - h.z,
      r = Math.hypot(dx, dz);
    if (r > 1.96 || r < 0.689) return q;
    return { ...q, normal: Math.atan2(dx + leadOffset * cos(h.angle), dz - leadOffset * sin(h.angle)) };
  }
  function forecast(view, cut, part) {
    const g = view.game;
    const contact = FrostMelee.anticipate(g, cut, part);
    if (!contact) return;
    const { e, at, origin } = contact;
    if (!part || part === cut.parts[0]) Art.momentum.forecast(cut, at);
    const closing = FrostWild.closing(g, e, at);
    const working = FrostTechniques.bearing(e, origin, contact.edge) - closing;
    const guarded = e.buckler?.hp && e.buckler.lift > 0.1;
    if (guarded && !part) return;
    const actor = view.units?.get(e);
    if (!actor?.userData.hitSurface) return;
    const pass = part && cut.parts.length > 1 ? { hand: part.hand, last: part.hand > 0 } : null;
    const follow = !!pass?.last;
    const aim = FrostArmor.frame(g, e, origin, follow ? "cross" : "blade", follow ? 1 : -1, pass, -1);
    const p = {
      x: e.x,
      z: e.z,
      angle: aim.direction,
      combo: aim.combo,
      side: aim.side,
      yaw: aim.sign,
      heavy: aim.special,
      pommel: cut.id === FrostTechniques.pole && working < FrostTechniques.pommelRange,
      boss: e.kind === 2,
      creature: e.creature || 0,
      closing,
      local: aim.part,
      material: FrostImpact.armour(g, e),
      source: "blade",
      force: 1,
      point: null,
    };
    if (cut.id === FrostTechniques.pole && cut.overhead && !guarded) {
      const stats = g.attributes;
      const load =
        (working >= FrostTechniques.tip ? 1.5 : 1) *
        (stats.balance?.load ?? 1) *
        (1 + stats.m.force * 0.01) *
        stats.weapon.force;
      p.part = FrostImpact.projectedPlate(e, p.side, load);
    }
    const q = (p.point = FrostPhysics.contact(g, e, p));
    const joint = FrostArmor.gone(e, p.local) ? null : Art.plates.position(view, p);
    const target = joint ? { ...q, x: joint.x, y: joint.y, z: joint.z } : q;
    const shield = guarded && FrostBulwark.meet(e, origin, cut.id, cut.overhead);
    const point = shield
      ? { ...q, x: shield.x, y: shield.y, z: shield.z, normal: e.angle + pi }
      : approach(g, p, target, actor, FrostArmor.gone(e, p.local));
    const mark = shield && cut.id === FrostTechniques.pole ? shortBearing(view, point) : point;
    const spot = find(actor, mark, shield ? actor.userData.guardPieces : null, false, true);
    if (!spot) return;
    if (cut.id === FrostTechniques.pole) Art.staffwork.remember(cut, at, actor, spot, true, p);
    else if (part) Art.sabers.remember(cut, part.hand, at, actor, spot, true);
    else if (cut.id === 0) Art.glance.plan(g, cut, at, actor, p, spot);
    else Art.longarms.lead(g, cut, at, actor, spot);
  }
  // When a plate breaks, a turning forearm can expose the far side
  // of its cuff. Pose the already constrained cut once at impact and
  // find the blade on the real mesh before placing sparks and wear.
  function graze(view, actor, q, spot) {
    const rig = view.hero?.userData;
    if (!rig?.hilt || !rig.pose || !rig.hitSurface) return spot;
    rig.pose(FrostFencing.pose(view.game), view.game.time, view.game);
    const blade = (rig.bladeParts ??= rig.hitSurface.parts.filter((part) => part.joint === rig.hilt));
    const steel = find(view.hero, { ...q, ...spot.world, exact: true, pad: 0.24 }, blade, false);
    if (!steel || steel.local.y < 1.45) return spot;
    const gap = steel.world.distanceTo(spot.world);
    if (gap < 0.08) return spot;
    // Only move to a closer point on this same piece of metal. Use
    // the tip for the taper and the cutting edge for a broader sweep.
    const edge = steel.local.y > 1.716 ? rig.hilt.localToWorld(V().set(0, 1.92, 0)) : steel.world;
    const aim = { ...q, ...edge, exact: true, pad: min(0.13, gap - 0.03) };
    const next = find(actor, aim, [spot.part], false);
    if (
      !next ||
      next.part !== spot.part ||
      next.world.distanceToSquared(spot.world) > 0.165 ** 2 ||
      next.world.distanceToSquared(edge) > (gap - 0.03) ** 2
    )
      return spot;
    const { finish } = actor.userData.hitSurface.geom.attributes;
    return finish.getX(next.match / 3) === finish.getX(spot.match / 3) ? next : spot;
  }
  function resolve(view, p) {
    const q = p.point;
    if (!q) return null;
    const actor = actorFor(view, p);
    if (!actor) return q;
    // A follow-up can replace a recoil on the same simulation tick.
    // Refresh that pose before taking the second impression so the
    // second blade cannot land inside the first blow's old silhouette.
    const pole = q.arm === FrostTechniques.pole && p.source === "blade";
    const paired = q.arm === FrostTechniques.pair && (p.source === "blade" || p.source === "cross");
    if ((p.plume || p.round || p.incoming?.bite) && p.defender && actor.userData.pose)
      actor.userData.pose(FrostFencing.pose(view.game), view.t ?? view.game.time, view.game);
    if (
      (((p.plume || p.heat || p.fang || p.pincer || p.round || p.entry?.quarrel) && !p.defender) ||
        (paired && p.source === "cross" && p.part == null)) &&
      actor.userData.pose
    ) {
      const target = view.game.enemies.find((e) => view.units.get(e) === actor);
      if (target && target.hp > 0) actor.userData.pose(target, view.t ?? view.game.time, view.game);
    }
    const data = actor.userData.hitSurface;
    if (data) data.spot = null;
    if (
      p.source === "direct" ||
      (p.force < 0.438 &&
        !p.lethal &&
        !paired &&
        !pole &&
        !p.plume &&
        !p.heat &&
        !p.round &&
        !p.entry?.quarrel)
    )
      return q;
    // A centre strike can release a shoulder clasp without ever
    // touching that shoulder. Only transfer arrows on the struck face.
    const part =
      p.entry && p.part != null && p.part === p.local ? actor.userData.plates?.get(p.part)?.node : null;
    const struck = part?.visible ? data?.parts.filter((a) => a.joint === part) : null;
    const joint =
      p.gap || p.fang || p.pincer || p.round || (p.entry && !struck?.length)
        ? null
        : Art.plates.position(view, p);
    const aim = joint ? { ...q, x: joint.x, y: joint.y, z: joint.z } : q;
    const dressed =
      p.defender && actor.userData.worn && (p.incoming || p.throughGuard || p.wave || p.plume || p.round);
    // Searching upwards from the floor excludes the overlapping cloak,
    // greaves and shield. Use the closest physical sole, even mid-step.
    const boot =
      p.wave &&
      dressed &&
      find(
        actor,
        { ...aim, exact: true, y: -0.029, pad: 1.24 },
        actor.userData.worn.filter((part) => part.garment === 3),
        true,
      );
    let spot =
      boot ||
      (dressed && p.incoming?.bite && canine(actor, p, aim)) ||
      (dressed
        ? worn(actor, aim, true)
        : find(
            actor,
            p.round
              ? { ...aim, exact: true, pad: 1.22, normal: p.round.angle }
              : p.entry
                ? {
                    ...aim,
                    exact: true,
                    down: (p.entry.slope ?? 0) / Math.hypot(1, p.entry.slope ?? 0),
                    pad: p.entry.quarrel ? 1.033 : 0.71,
                  }
                : p.fang || p.pincer
                  ? { ...aim, exact: true, pad: 0.68, normal: (p.fang || p.pincer).angle }
                  : p.plume?.ally
                    ? {
                        ...aim,
                        exact: true,
                        pad: 0.97,
                        normal: p.plume.angle,
                        down: -p.plume.vy / Math.hypot(p.plume.vx, p.plume.vy, p.plume.vz),
                      }
                    : p.plume
                      ? { ...aim, exact: true, pad: 0.97 }
                      : approach(view.game, p, aim, actor, p.gap),
            struck?.length ? struck : null,
            true,
            // The pin can already have failed in simulation. The armour is
            // still attached on this frame, so hit its visible face first.
            !!p.entry ||
              p.plume?.ally ||
              (p.source === "blade" && q.arm >= 0 && q.arm <= 2) ||
              pole ||
              paired ||
              (p.part == null && ((q.arm >= 0 && q.arm !== 4) || p.source === "claw")),
          ));
    if (!spot) return aim;
    // A direct cut can reach an exposed seam after a plate falls.
    // Keep attached armour, counters and secondary targets authoritative.
    const cut = view.game.art?.cut;
    if (q.arm === 0 && cut?.id === 0 && !joint && actor.userData.champion === false) {
      const visible = Art.glance.approachFace(view.game, p, q, cut, spot.world);
      if (visible !== q) spot = find(actor, visible, null, true, true) || spot;
    }
    // Physics only assigns a hand weapon to an actual cut or counter.
    const melee = spot.part.site && !p.defender && FrostLimbs.handWeapon(q);
    const face =
      actor.userData.covering?.(spot, q) ??
      (dressed
        ? dressing(actor, spot, q)
        : melee || (spot.part.region && FrostPartners.contact(p.source))
          ? region(actor, spot, q)
          : q);
    // A boot's upper and tread share a joint. On a pressure wave the
    // tread, rather than a decorative seam or spur, transmits the blow.
    if (boot) {
      const sole = FrostTraction.plates[p.wave.sole];
      face.material = sole.material;
      face.elastic = FrostPhysics.surfaces[sole.material][0];
      face.coating = sole.name + " · " + sole.finish;
    }
    const relay = view.game.practice?.relay;
    if (!melee && face.garment && relay?.pending) {
      let labels = visitors.get(relay);
      if (!labels) visitors.set(relay, (labels = []));
      labels[relay.answers.length] =
        face.garment + " · " + (face.coating || FrostPhysics.labels[face.material]);
    }
    const sleeve =
      melee && q.arm === 0 && actor.userData.champion === false &&
      p.broken && p.gap && !p.lethal && spot.part.site.joint === "elbow";
    if (!sleeve) attach(view, p, face, actor, spot);
    if (p.plume)
      FrostFX.quills.stop(
        view,
        p.plume,
        facet({ ...face, x: spot.world.x, y: spot.world.y, z: spot.world.z }, spot.surface),
        actor,
        spot,
      );
    if (pole) Art.staffwork.contact(view.game.art?.cut, p, actor, spot);
    if (paired) Art.sabers.contact(view.game.art?.cut, p, actor, spot);
    if (p.entry?.quarrel) Art.carapace.seat(p.entry.quarrel, spot);
    if (p.fang) Art.creature.seat(p.fang, spot);
    if (p.pincer) Art.carapace.seat(p.pincer, spot);
    if (p.incoming?.pincer) {
      const m = p.incoming.pincer;
      if (!Art.carapace.pin(m)) Art.carapace.seat(m, spot);
      if (face.garment) fangMarks.set(m, face.garment);
    } else if (p.incoming?.bite) {
      if (face.garment) fangMarks.set(p.incoming.bite, face.garment);
      Art.creature.seat(p.incoming.bite, spot);
    } else if (p.defender && p.source === "claw")
      Art.bindSteel.intercept(view, p.fromX, p.fromZ, spot.world, p.angle, false, null, p.incoming);
    const grip = Art.glance.capture(view.game, actor, p, spot);
    Art.longarms.constrain(view.game, q, spot.world, grip, actor, spot);
    if (sleeve) {
      if (grip?.lead) spot = data.spot = graze(view, actor, q, spot);
      attach(view, p, face, actor, spot);
    }
    const { x, y, z } = spot.world;
    const mark = facet({ ...face, x, y, z }, spot.surface);
    if (melee) {
      // Breaking an adjacent pin does not release the surface actually hit.
      if (p.part != null && actor.userData.plates?.get(p.part)?.node === spot.joint)
        spot.released = true;
      edge(actor, spot, q, mark);
    }
    return mark;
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
      if (b.stop) target.set(b.stop.x, b.stop.y, b.stop.z);
      else target.set(b.side * 0.232, b.rise, 0.384);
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
        exact: !!b.stop,
        mass: 1,
      },
      catchers,
    );
  }
  const clashes = new WeakMap();
  function crossing(view, p) {
    const hero = view.hero,
      cut = p.cut;
    if (!hero || !p.e) return null;
    const { hilt, hitSurface } = hero.userData;
    if (!hitSurface) return null;
    const frame = { ...cut, age: p.record.age };
    hero.userData.pose({ ...FrostFencing.pose(view.game), cut: frame }, view.t);
    const blade = (hero.userData.bladeParts ??= hitSurface.parts.filter((o) => o.joint === hilt));
    const spot = find(hero, { ...p.point, mass: 1 }, blade);
    if (!spot) return null;
    const { x, y, z } = spot.world;
    const point = facet({ ...p.point, x, y, z }, spot.surface);
    if (FrostLimbs.handWeapon(point)) seatEdge(point, spot);
    clashes.set(p.record, point);
    const actor = view.units.get(p.e);
    if (actor?.userData.canBind) {
      const angle = Math.atan2(x - p.e.x, z - p.e.z);
      actor.userData.bind = { hit: spot.world, angle, caught: true, crossed: true, style: p.style };
    }
    attach(view, { source: "bind", heavy: false, force: p.force }, point, hero, spot);
    return point;
  }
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
    const stroke = b.stop?.stroke;
    const metal = FrostEdging.struck(b).material;
    const edge =
      stroke != null
        ? b.stop.direction + (stroke === 0 ? Math.PI / 2 : 0)
        : theta + 1.174 * (b.side > 0 ? -1 : 1);
    const point = facet(
      {
        x: world.x,
        y: world.y,
        z: world.z,
        material: metal,
        arm: b.missile ? 4 : -1,
        elastic: b.stop?.edging ? FrostPhysics.surfaces[metal][0] : 0.325,
        normal,
        edge,
        vertical: stroke === 1 ? -1.588 : stroke === 2 ? 0.143 : -0.551,
        across: stroke == null ? !b.missile : stroke === 0,
        drop: stroke === 1,
        thrust: b.missile || stroke === 2,
        speed: b.load,
      },
      impact.surface,
    );
    clashes.set(b, point);
    if (b.plume) FrostFX.quills.stop(view, b.plume, point, actor, impact, b.strong);
    if (b.pincer) Art.carapace.seat(b.pincer, impact);
    else if (b.bite) Art.creature.seat(b.bite, impact);
    else if (!b.missile) Art.bindSteel.intercept(view, b.x, b.z, world, theta + pi, b.strong, b.stop);
    if (!b.missile) attach(view, { source: "claw", heavy: b.strong }, point, actor, impact);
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
  const fieldChips = [
    [0x474149, 0xb6a78c, 0.115, 0.096, 0.072],
    [0x42333a, 0xbf8364, 0.113, 0.101, 0.076],
    [0x394052, 0xadbdcd, 0.121, 0.092, 0.083],
    [0x4e525d, 0xb4c4cd, 0.112, 0.096, 0.078],
    [0x544944, 0xbdb4a1, 0.124, 0.093, 0.077],
    [0x574533, 0xc1a882, 0.107, 0.095, 0.083],
  ];
  function splinters(view, p, x, y, z, yaw, strength, rng, joint) {
    const terrain = joint?.terrain;
    const fast = view.quality === "fast" || (terrain && view.software);
    if (view.fx.reduce((n, f) => n + (f.o.userData.chip ? 1 : 0), 0) >= (fast ? 3 : 9)) return;
    const bark = p.material === "wood";
    const fibre = joint?.fibre != null;
    const quiet = joint?.garment && !view.feedback;
    const [hue, pale, sx, sy, sz] = fibre
      ? p.creature === 3
        ? [joint.fibre, 0xc2dced, 0.029, 0.117, 0.006]
        : [joint.fibre, 0xc7ae8c, 0.014, 0.069, 0.005]
      : terrain && !bark ? fieldChips[terrain.zone] : chips[p.material];
    const [bounce, , friction] = FrostPhysics.surfaces[p.material];
    const count = terrain
      ? Math.ceil(
          (fast ? 0.614 : 1) * (p.point?.arm === 3 ? 3 : p.source === "collision" ? 5 : p.heavy ? 8 : 6),
        )
      : quiet ? 2 : Math.ceil((fast ? 0.714 : 1) * (p.bump ? 11 : p.broken ? 12 : p.heavy ? 9 : 5));
    const D = FrostDebris;
    const shape = D.flake(p.material, rng);
    if (fibre) {
      // Taper both the visible outline and the collision hull.
      const v = shape.vertices;
      for (let i = 0; i < v.length; i += 3) v[i] *= max(0.16, 1 - 0.78 * abs(v[i + 1]));
    }
    const geo = fragmentMesh(shape);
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
    if (!fast && !fibre && !quiet) {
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
    const heights = (terrain || joint?.garment) && view.rangeGround?.userData.highlands;
    // Snapshot the breeze at contact. A live weather change or photo
    // pause must not move a suspended feather a second time.
    const breeze = fibre && !quiet && heights?.air;
    const windX = breeze?.cross || 0, windZ = breeze?.down || 0;
    const heightAt = heights?.heightAt,
      altitude = heights?.altitude;
    const base = altitude ? altitude(x, z) : 0;
    // The draw is lifted at the impact origin. Falling chips still
    // travel vertically in metres until they meet the hillside.
    const floorAt = (dx, dz) => {
      if (!heightAt) return 0.029 - y;
      const rise = altitude ? altitude(x + dx, z + dz) - base : 0;
      return heightAt(x + dx, z + dz) + rise + 0.002 - y;
    };
    const floor = floorAt(0, 0);
    const g = view.game;
    const mask = g.delve || g.wreck ? (dx, dz) => g.combatFloor(x + dx, z + dz) : null;
    for (let i = 0; i < count; i++) {
      const a = yaw + (terrain ? (rng() - 0.5) * 1.563 : i % 3 ? (rng() - 0.5) * 1.837 : rng() * pi * 2);
      const speed = (terrain ? 1.27 + (bark ? 3.17 : 1.97) * rng() : 1.14 + 4.271 * rng()) * strength;
      const size = (0.33 + 0.831 * rng()) * min(1.3, 0.41 + strength * 0.54);
      const air = p.ground ? 1.77 : p.point?.drop ? -3.37 : 1.438;
      const q = D.part(shape, sx * size, sy * size, sz * size, rng);
      if (terrain) {
        // On a tilted crag a horizontal ejection can drive debris
        // straight back through the face. Launch in its own frame,
        // giving the shale less lift and a slower tumble.
        const { nx, ny, nz } = joint;
        const lateral = sin(a - yaw) * speed;
        const normal = cos(a - yaw) * speed;
        q.x = nx * q.radius;
        q.y = max(ny * q.radius, floor - q.oy);
        q.z = nz * q.radius;
        q.vx = nx * normal + cos(yaw) * lateral;
        q.vz = nz * normal - sin(yaw) * lateral;
        q.vy = ny * normal + (0.44 + rng() * (bark ? 2.75 : 1.53)) * strength;
        if (!bark) {
          q.wx *= 0.643;
          q.wy *= 0.643;
          q.wz *= 0.643;
        }
      } else {
        q.vx = sin(a) * speed;
        q.vz = cos(a) * speed;
        q.vy = (rng() * 5.4 + air - 1.54) * strength;
        if (fibre) {
          q.vx *= 0.66;
          q.vz *= 0.66;
          q.vy *= 0.48;
        }
        q.y = max(floor - q.oy, 0);
      }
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
        for (const q of batch) {
          if (q.rest) continue;
          const ground = heightAt ? floorAt(q.x + q.vx * D.dt, q.z + q.vz * D.dt) : floor;
          if (fibre && q.y > ground + q.radius) {
            q.vx += (windX - q.vx) * 0.026;
            q.vz += (windZ - q.vz) * 0.026;
            q.vy = max(-1.83, q.vy);
          }
          D.step(q, ground, bounce, 0.189 + friction * 0.937, mask);
        }
      }
      const weight = min(1, (1 - u) * 5.7);
      for (let i = 0; i < count; i++) {
        const q = batch[i];
        const floor = floorAt(q.x, q.z);
        const lift = q.y - floor;
        o.position.set(q.x, q.rest ? floor + lift * weight : q.y, q.z);
        o.scale.set(q.sx * weight, q.sy * weight, q.sz * weight);
        o.quaternion.set(q.qx, q.qy, q.qz, q.qw);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        if (shadow) {
          const k = lift < 0 ? 0 : weight * max(0, 1 - 2.313 * max(0, lift - q.radius));
          o.position.set(q.x, floor + 0.005, q.z);
          o.rotation.set(
            0,
            Math.atan2(2 * (q.qx * q.qy - q.qw * q.qz), 2 * (q.qy * q.qz + q.qw * q.qx)),
            0,
          );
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
  function weapon(actor, hilt = actor.userData.hilt) {
    const rack = actor.userData.hitSurface;
    if (!rack || !hilt || hilt.scale.x < 0.045) return null;
    const { geom, parts } = rack;
    const index = geom.index.array,
      colors = rack.base,
      finish = geom.attributes.finish.array;
    const grain = geom.attributes.rest.array;
    const polish = [],
      finishes = [],
      rest = [];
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
        rest.push(grain[k], grain[k + 1], grain[k + 2]);
        finishes.push(finish[k / 3]);
        polish.push(geom.attributes.polish.getX(k / 3));
      }
      for (let j = part.indexStart; j < part.indexStart + part.indexCount; j++)
        indices.push(index[j] + origin);
    }
    if (!indices.length) return null;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geo.setAttribute("rest", new T.Float32BufferAttribute(rest, 3));
    geo.setAttribute("finish", new T.Float32BufferAttribute(finishes, 1));
    geo.setAttribute("polish", new T.Uint8BufferAttribute(polish, 1));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    const centre = geo.boundingBox.getCenter(V());
    geo.translate(-centre.x, -centre.y, -centre.z);
    const piece = new T.Mesh(geo, FrostDaylight.original(rack.draw.material));
    piece.castShadow = piece.receiveShadow = true;
    hilt.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
    piece.position.copy(centre).applyMatrix4(hilt.matrixWorld);
    piece.userData.thrown = true;
    hilt.scale.setScalar(0.0001);
    return piece;
  }
  // Reparent shafts before the combined mesh is scanned. Their tips
  // and nocks then participate in tumble, rebound and settling. A
  // neighbouring clasp or dangling cape must never drag one along.
  function transfer(view, actor, prop, plate = null, frame = null) {
    prop.updateMatrixWorld(true);
    inv.copy(prop.matrixWorld).invert();
    for (let i = view.fx.length - 1; i >= 0; i--) {
      const pin = view.fx[i].o;
      const data = pin.userData;
      if (data.fixedTo !== actor) continue;
      const joint = plate ? data.plateJoint : data.shieldJoint;
      if (!joint || (plate && joint !== plate)) continue;
      joint.updateWorldMatrix(true, false);
      pin.matrix.multiplyMatrices(inv, frame ?? joint.matrixWorld);
      pin.matrixWorldNeedsUpdate = true;
      delete data.fixedTo;
      delete data.shieldJoint;
      delete data.plateJoint;
      prop.add(pin);
      view.fx.splice(i, 1);
    }
  }
  function shield(view, p) {
    const actor = view.units.get(p.e);
    const q = p.point;
    if (!actor?.userData.guardPieces?.length) return q;
    const { guardPlate, guardPieces } = actor.userData;
    if (q.arm === 6 && p.source === "cross" && !p.broken && actor.userData.pose)
      actor.userData.pose(p.e, view.t ?? view.game.time, view.game);
    const mark = q.arm === FrostTechniques.pole ? shortBearing(view, q) : q;
    const spot = find(actor, mark, guardPieces, true, true);
    // A raised board has its own spring and health. Sample the visible
    // rim or centre for light and sound without exciting the arm again.
    const blocked = spot?.part.site && FrostLimbs.handWeapon(q);
    const face = blocked ? region(actor, spot, q) : q;
    if (spot) {
      attach(view, p, face, actor, spot);
      if (q.arm === FrostTechniques.pole) Art.staffwork.contact(view.game.art?.cut, p, actor, spot);
      if (q.arm === 6) Art.sabers.contact(view.game.art?.cut, p, actor, spot);
      Art.longarms.constrain(view.game, q, spot.world, null, actor, spot);
    }
    if (p.broken) {
      const prop = weapon(actor, guardPlate);
      if (prop) {
        transfer(view, actor, prop);
        const side = p.side > 0.09 ? -1 : p.side < -0.09 ? 1 : p.yaw;
        prop.userData.buckler = true;
        FrostFX.loose.throwPiece(view, prop, p.e, {
          angle: p.angle + side * 1.26,
          speed: min(4.32, 2.061 + q.speed * 0.924),
          lift: min(3.576, 1.419 + q.speed * 0.763),
          spin: -8.368 * side,
          side,
          material: q.material,
        });
      }
    }
    if (!spot) return q;
    const result = facet({ ...face, x: spot.world.x, y: spot.world.y, z: spot.world.z }, spot.surface);
    if (!blocked) return result;
    result.garment = FrostBulwark.styles[p.e.buckler?.zone]?.name ?? face.garment;
    return seatEdge(result, spot);
  }
  function disarm(view, e, actor) {
    const h = e.reaction?.hit,
      p = h?.point;
    if (!p || e.kind === 2 || e.anchor || h.source === "direct" || p.speed < 0.416) return;
    if (view.fx.filter((f) => f.o.userData.thrown).length >= (view.quality === "fast" ? 3 : 8)) return;
    const m = weapon(actor);
    if (!m) return;
    const side = h.yaw || 1;
    return FrostFX.loose.throwPiece(view, m, e, {
      angle: p.push + side * 1.315,
      speed: min(5.019, 1.866 + p.speed * 1.219),
      lift: min(4, 1.841 + p.speed * 0.91),
      spin: -9.741 * side,
      side,
      material: e.kind === 1 ? "wood" : e.hollow === 0 ? "bronze" : "plate",
    });
  }
  return {
    actorFor,
    find,
    worn,
    visitors,
    fangMarks,
    edges,
    arrow,
    transfer,
    fixture,
    veiled,
    windup,
    resolve,
    splinters,
    fragmentMesh,
    shield,
    weapon,
    disarm,
    intercept,
    parry,
    crossing,
    clashes,
  };
})();
