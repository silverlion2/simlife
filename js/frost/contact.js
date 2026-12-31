"use strict";
// Tangible contact comes from the point of impact. Sparks and chips follow
// short ballistic arcs. Their tails are oriented to screen-space velocity.
// This pass never consumes a combat roll or changes a hit box.
FrostFX.contact = (() => {
  const { T, pi, tau, random } = Art,
    { Strokes } = FrostFX;
  const metal = [0xffa232, 0xfff9b8],
    gem = [0x52cfff, 0xd7fdff];
  const palettes = {
    plate: metal,
    bronze: [0xff7b24, 0xfff191],
    leather: [0xb85a2c, 0xfdb37a],
    hide: [0x9e2013, 0xd28153],
    stone: [0xbd956f, 0xf2d6bd],
    bone: [0xd8ca9b, 0xfbedd6],
    bell: [0xffc03c, 0xffffdd],
    cloth: [0xf4774c, 0xffd3a1],
    wood: [0xe38834, 0xffdf93],
    scale: [0x35ffc5, 0xb0ffee],
    crystal: gem,
  };
  const school = [null, [0xff4b1a, 0xffc452], gem, [0xae6dff, 0xffe4ff]];
  // Gleams are authored in the original oblique camera plane. Aim the
  // plane at the active lens, including shoulder orbit and a photo freeze.
  const flatten = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(0.621, 0.784));
  const surfaces = new WeakMap();
  const measured = (point) => surfaces.get(point);
  // The long axis follows the slip of the cutting edge on the struck
  // surface, in the same plane as the permanent groove. A head-on point
  // has no useful tangent. Its spall leaves along the local normal.
  function cuttingPlane(q, spot) {
    const n = spot.surface;
    const x = new T.Vector3(Math.sin(q.edge), q.vertical, Math.cos(q.edge)).normalize().projectOnPlane(n);
    const slip = x.length();
    if (slip < 0.032) x.set(0.784, 0.367, 0.214).projectOnPlane(n);
    if (x.lengthSq() < 0.001) x.set(0, 1, 0).projectOnPlane(n);
    x.normalize();
    const y = new T.Vector3().crossVectors(n, x);
    const blunt = q.arm === 2 || q.pommel;
    const shear = slip * (blunt ? 0.24 : q.thrust ? 0.14 : 1);
    return { n, x, y, shear, blunt };
  }
  // A short hot burr and lifted filaments, in one static indexed mesh.
  // The socket carries the root as the shoulder folds. A released plate
  // leaves the free sparks at the separation point. Depth-test both
  // sides of the stroke, including an orbit behind the wielder in F3.
  function glint(view, p, spot, plane, strength, hot, bright, seed) {
    const { n, x, y, shear, blunt } = plane;
    const strokes = new Strokes();
    const profile = [
      [-1, hot, 0], [-0.37, hot, 0.42], [-0.11, bright, 0.93], [0, 0xffffff, 1],
      [0.11, bright, 0.93], [0.37, hot, 0.42], [1, hot, 0],
    ];
    function thread(a, length, lift, width, twist = 0, start = 0) {
      const c = Math.cos(a), s = Math.sin(a);
      const flat = Math.cos(twist), up = Math.sin(twist);
      strokes.band(3, profile, (t, w) => {
        const h = width * (1 - t * t) * w;
        const u = start + (1 - start) * t;
        return [
          c * length * u - h * s * flat,
          s * length * u + h * c * flat,
          0.023 + lift * u + h * up,
        ];
      });
    }
    thread(0, 0.21 + 0.38 * shear, 0.156, 0.107);
    thread(Math.PI, 0.118 + 0.152 * shear, 0.094, 0.074);
    thread(0, 0.175 + 0.26 * shear, 0.167, 0.081, 1.38);
    // A few hot streaks skip along the grain. A blunt face throws a
    // wider, shorter cone. Keep this in the existing contact draw.
    const plume = blunt ? 0.293 : p.point.thrust ? 0.383 : 0.23;
    const filaments = view.quality === "fast" ? 6 : 10;
    for (let i = 0; i < filaments; i++) {
      const spread = (i % 2 ? -1 : 1) * (0.13 + seed() * 2.34) * (1.48 - 0.871 * shear);
      const length = (0.167 + 0.433 * seed()) * (blunt ? 0.762 : 0.954);
      const height = plume * (0.532 + 1.229 * seed());
      const width = 0.019 + 0.021 * seed();
      thread(spread, length, height, width, seed() * pi, i < 4 ? 0 : 0.072 + seed() * 0.27);
    }
    const mesh = strokes.mesh();
    mesh.renderOrder = 6;
    mesh.position.copy(spot.world);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, n));
    const { joint, local } = spot;
    const basis = joint.getWorldQuaternion(new T.Quaternion()).invert().multiply(mesh.quaternion);
    const release = spot.released || p.lethal || (p.shieldFace && p.broken);
    const life = (p.heavy || p.broken ? 0.149 : 0.105) * (blunt ? 1.12 : 1);
    const size = Math.min(1.43, strength * (blunt ? 1.388 : 1.21)) * (p.caught ? 0.83 : 1);
    view.timed(mesh, life, (u) => {
      if (!release && joint.visible && joint.matrixWorld.getMaxScaleOnAxis() > 0.01) {
        joint.localToWorld(mesh.position.copy(local));
        joint.getWorldQuaternion(mesh.quaternion).multiply(basis);
      }
      const stretch = 1 - (1 - u) ** 4;
      mesh.scale.set(0.811 + 0.56 * stretch, 0.819 + 0.356 * stretch, 0.81 + 0.541 * stretch).multiplyScalar(size);
      mesh.material.opacity = (1 - u) ** 1.36;
    });
  }
  // A cut exposes pale sapwood along the grain. Shale separates into
  // angular plates with short, branching cracks. Work in the tangent
  // plane in metres, then trim every stroke to the struck triangles.
  function impression(p, zone, seed) {
    const wood = p.material === "wood";
    const graze = p.source === "collision",
      shot = p.point?.arm === 3;
    const axe = p.point?.arm === 1;
    const strength = Math.min(1.27, 0.561 + 0.584 * p.force);
    const reach = strength * (shot ? 0.086 : graze ? 0.151 : p.heavy || axe ? 0.249 : 0.193);
    const width = reach * (shot ? 0.267 : graze ? 0.316 : 0.158);
    const tint = wood
      ? [0x281818, 0x985531, zone === 1 ? 0xb87646 : 0xd3aa72]
      : zone === 2
        ? [0x243049, 0x728396, 0xc2d6da]
        : zone === 1
          ? [0x271e28, 0x755455, 0xb78e72]
          : [0x29242b, 0x806c60, 0xc7b69a];
    const slope = graze ? 1.294 : p.point?.drop ? 0.987 : 0.238;
    const heading = (p.yaw < 0 ? -1 : 1) * (slope + 0.378 * (seed() - 0.5));
    const pigment = [];
    function point(a, u, v = 0) {
      const s = Math.sin(a),
        c = Math.cos(a);
      return [u * c - v * s, u * s + v * c];
    }
    function wedge(a, b, c, i, alpha = 0.94) {
      pigment.push({ a, b, c, tint: tint[i], alpha: alpha * (graze ? 0.578 : 1) });
    }
    if (wood) {
      const end = point(heading, reach, 0),
        heel = point(heading, -reach, -width * 0.142);
      const dark = point(heading, -reach * 0.346, width * 0.976),
        lip = point(heading, 0.275 * reach, -width * 1.067);
      wedge(heel, end, dark, 1);
      wedge(heel, lip, end, 2);
      wedge(heel, end, point(heading, -reach * 0.294, width * 0.471), 0);
      wedge(heel, point(heading, 0.116 * reach, -width * 0.374), end, 0);
      for (let j = 0; j < 7; j++) {
        const sign = j % 2 ? 1 : -1;
        const q = point(heading, (seed() - 0.5) * reach * 1.57, -0.16 * width);
        const tip = [q[0] + width * (seed() - 0.5), q[1] + sign * reach * (0.27 + 0.547 * seed())];
        wedge(q, [q[0] + width * 0.41, q[1]], tip, j % 3 ? 1 : 0);
        wedge(q, tip, [q[0] - 0.193 * width, q[1]], 2, 0.813);
      }
    } else {
      // An asymmetric flake shears along the strike direction. Show
      // one bright lower lip and taper the branching fissures quickly.
      const at = (a, b) => point(heading, reach * a, width * b);
      const heel = at(-0.454, -0.342),
        tail = at(-0.217, -1.166),
        toe = at(0.291, -0.162);
      const hinge = at(-0.064, 0.811),
        pit = at(-0.094, -0.542);
      wedge(heel, tail, pit, 2, 0.742);
      wedge(pit, tail, toe, 1);
      wedge(heel, pit, hinge, 0);
      wedge(pit, toe, hinge, 0, 0.824);
      wedge(heel, at(-0.355, 0.454), hinge, 1);
      wedge(hinge, at(0.114, 1.253), toe, 1);
      wedge(hinge, at(0.114, 1.253), at(0.071, 0.747), 2, 0.47);
      function crack(a, sign, length) {
        const kink = point(a, 0.493 * length, width * 0.427);
        const knee = point(a, 0.658 * length, -width * 0.298);
        const tip = point(a, (0.896 + 0.228 * seed()) * length, width * sign);
        wedge([0, 0], point(a, 0.492 * length, -width * 0.152), kink, 0);
        wedge(kink, point(a, 0.427 * length, 0.118 * width), knee, 0);
        wedge(knee, point(a, 0.605 * length, 0.129 * width), tip, 0);
        wedge(knee, point(a, 0.658 * length, -0.562 * width), tip, 2, 0.523);
      }
      crack(heading + 0.249 * seed(), -1, reach);
      crack(heading + pi - 0.286 * seed(), 1, 0.83 * reach);
      if (!shot) crack(heading + 0.967 + seed() * 0.476, -1, 0.693 * reach);
      for (let j = 0; j < 3; j++) {
        const along = (seed() - 0.5) * 0.748,
          edge = (1.371 + seed() * 0.986) * (j === 0 ? 1 : -1);
        wedge(
          at(along, edge),
          at(along + 0.065, edge - 0.318),
          at(along + 0.148, edge - 0.174),
          j === 1 ? 2 : 1,
          0.778,
        );
      }
    }
    return { pigment, reach, dust: tint[2] };
  }

  // A triangle clipped by a depth slab and three edges grows to at
  // most eight vertices. Reuse scratch polygons across the whole burst.
  const corners = () => Array.from({ length: 8 }, () => new T.Vector4());
  const tri = corners(),
    face = corners(),
    left = corners(),
    right = corners();
  function clip(source, n, out, plane) {
    if (n < 3) return 0;
    const { x, y, z, w } = plane;
    let last = source[n - 1],
      gap = x * last.x + y * last.y + z * last.z + w,
      count = 0;
    for (let i = 0; i < n; i++) {
      const p = source[i],
        d = x * p.x + y * p.y + z * p.z + w;
      if (gap >= 0 !== d >= 0) out[count++].lerpVectors(last, p, gap / (gap - d));
      if (d >= 0) out[count++].copy(p);
      gap = d;
      last = p;
    }
    return count;
  }
  function printSurface(out, section, origin, basis, pattern, altitude) {
    const level = altitude ? altitude(origin.x, origin.z) : 0;
    const { mesh, begin, end } = section;
    const { index, attributes } = mesh.geometry;
    const project = new T.Matrix4().copy(basis).setPosition(origin).invert().multiply(mesh.matrixWorld);
    const radius = pattern.reach * 1.45;
    const slab = Math.min(0.103, radius * 0.387);
    const front = new T.Vector4(0, 0, -1, slab),
      back = new T.Vector4(0, 0, 1, slab);
    const side = (a, b) => new T.Vector4(a[1] - b[1], b[0] - a[0], 0, a[0] * b[1] - b[0] * a[1]);
    const ink = pattern.pigment.map(({ a, b, c, tint, alpha }) => {
      if ((b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0])) [b, c] = [c, b];
      return { ab: side(a, b), bc: side(b, c), ca: side(c, a), tint, alpha };
    });
    const [a, b, c] = tri;
    const v = new T.Vector3();
    for (let k = begin; k < end; k += 3) {
      for (let i = 0; i < 3; i++) {
        v.fromBufferAttribute(attributes.position, index.getX(k + i));
        tri[i].set(v.x, v.y, v.z, 1).applyMatrix4(project);
        tri[i].w = 0;
      }
      if (
        Math.min(a.x, b.x, c.x) > radius ||
        Math.max(a.x, b.x, c.x) < -radius ||
        Math.min(a.y, b.y, c.y) > radius ||
        Math.max(a.y, b.y, c.y) < -radius
      )
        continue;
      // The terrain shader lifts the original corners before rasterizing.
      // Carry that same linear lift through every clipping intersection.
      if (altitude) {
        for (let i = 0; i < 3; i++) {
          v.fromBufferAttribute(attributes.position, index.getX(k + i));
          tri[i].w = altitude(v.x, v.z) - level;
        }
      }
      const n = clip(left, clip(tri, 3, left, front), face, back);
      if (n < 3) continue;
      for (const { ab, bc, ca, tint, alpha } of ink) {
        const first = clip(face, n, left, ab);
        const second = clip(left, first, right, bc);
        const count = clip(right, second, left, ca);
        if (count < 3) continue;
        const base = out.positions.length / 3;
        for (let i = 0; i < count; i++) {
          v.copy(left[i]).applyMatrix4(basis);
          v.y += left[i].w;
          out.point(v.toArray(), tint, alpha);
        }
        for (let i = 2; i < count; i++) out.indices.push(base, base + i - 1, base + i);
      }
    }
  }
  // Airborne dust and the facets underneath share one translucent,
  // non-emissive draw. A quiet mark is still readable with motion off.
  function terrainEffect(view, p, joint, strength, seed) {
    const { x, y, z, nx, ny, nz, terrain } = joint;
    const fast = view.software || view.quality === "fast";
    if (view.feedback !== 0)
      FrostFX.surface.splinters(view, p, x, y, z, Math.atan2(nx, nz), strength, seed, joint);
    if (view.fx.reduce((n, f) => n + Number(!!f.o.userData.reachScar), 0) >= (fast ? 4 : 8)) return;
    const origin = new T.Vector3(x, y, z);
    const n = new T.Vector3(nx, ny, nz);
    const up = (Math.abs(ny) > 0.97 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0))
      .projectOnPlane(n)
      .normalize();
    const side = new T.Vector3().crossVectors(up, n);
    const basis = new T.Matrix4().makeBasis(side, up, n);
    const pattern = impression(p, terrain.zone, seed);
    const stamp = new Strokes();
    printSurface(stamp, terrain, origin, basis, pattern, view.rangeGround.userData.highlands.altitude);
    const scarVertices = stamp.positions.length / 3;
    if (!scarVertices) return;
    const dust = [];
    const count = view.feedback === 0 ? 0 : p.point?.arm === 3 ? 2 : fast ? 3 : 6;
    const ring = 7;
    for (let i = 0; i < count; i++) {
      const index = stamp.positions.length / 3;
      stamp.point([0, 0, 0], pattern.dust, 0);
      for (let j = 0; j < ring; j++) {
        stamp.point([0, 0, 0], pattern.dust, 0);
        stamp.indices.push(index, index + 1 + j, index + 1 + ((j + 1) % ring));
      }
      const drift = n
        .clone()
        .multiplyScalar(0.563 + 0.973 * seed())
        .addScaledVector(side, (seed() - 0.5) * 1.89)
        .addScaledVector(up, (seed() - 0.39) * 1.81)
        .multiplyScalar(strength);
      dust.push({
        index,
        drift,
        size: pattern.reach * (0.755 + 0.648 * seed()),
        opacity: 0.224 + 0.119 * seed(),
        span: 0.303 + 0.15 * seed(),
      });
    }
    const mesh = stamp.mesh(false);
    mesh.position.copy(origin);
    // Sample the coast’s ambient tint once. Even fresh exposed wood
    // should cool to moonlight at night.
    mesh.material.color.copy(view.rangeGround.userData.highlands.sea);
    mesh.frustumCulled = false;
    mesh.userData.reachScar = p.material;
    mesh.userData.scarVertices = scarVertices;
    Object.assign(mesh.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const { position, color } = mesh.geometry.attributes;
    const life = p.source === "collision" ? 1.428 : 2.731;
    const center = new T.Vector3(),
      spoke = new T.Vector3();
    let clear = false;
    function update(fraction) {
      mesh.visible = !FrostFX.surface.veiled(view, origin);
      mesh.material.opacity = Math.min(1, (1 - fraction) * 4.81);
      const t = life * fraction;
      if (!count || (clear && t >= 0.454)) return;
      clear = true;
      for (const d of dust) {
        const u = Math.min(1, t / d.span);
        color.setW(d.index, d.opacity * (1 - u) ** 2);
        if (u === 1) continue;
        clear = false;
        center
          .copy(n)
          .multiplyScalar(0.027)
          .addScaledVector(d.drift, t * (1 - 0.42 * u));
        center.y += t * t * 0.418;
        const r = d.size * (0.432 + 1.643 * u);
        position.setXYZ(d.index, center.x, center.y, center.z);
        for (let j = 0; j < ring; j++) {
          const a = (j * tau) / ring;
          spoke
            .set(Math.cos(a) * r, Math.sin(a) * r, 0)
            .applyQuaternion(view.camera.quaternion)
            .add(center);
          position.setXYZ(d.index + 1 + j, spoke.x, spoke.y, spoke.z);
        }
      }
      position.needsUpdate = color.needsUpdate = true;
    }
    view.timed(mesh, life, update);
    update(0);
  }
  function burst(view, p) {
    const joint =
      p.caught || p.shieldFace || p.plank
        ? p.point
        : p.bump
          ? FrostFX.surface.fixture(view, p)
          : (FrostFX.surface.resolve(view, p) ?? Art.plates.position(view, p));
    // A visible trim, collar or glove can cover the protective steel.
    // Leave the combat record and simulation materials untouched.
    if (joint?.garment) p = { ...p, material: joint.material };
    const fade =
      p.source.endsWith("Gate") ||
      p.source === "starFire" ||
      p.source === "starArc" ||
      p.source === "sigil" ||
      p.source === "echo" ||
      p.source === "scorch";
    const beast = p.creature && joint?.garment;
    const fibre = joint?.fibre != null;
    const strands = fibre ? [joint.fibre, p.creature === 3 ? 0xc2dced : 0xc7ae8c] : null;
    const quiet = beast && !view.feedback;
    const ally = p.plume?.ally;
    const style = ally
      ? [0x55dcbb, 0xd1ffef]
      : p.caught
        ? p.caught.strong
          ? [0xffab38, 0xfffada]
          : [0x65e8ff, 0xfcfeff]
        : p.star >= 0
          ? school[p.star] || metal
          : school[p.school] || strands || palettes[p.material];
    const [hot, bright] = style;
    const seed = random((++view.impactId * 6539 + p.n * 131) | 0);
    const dot = p.point;
    const seatOfEdge = !p.school && !(p.star >= 0) && joint?.edgeHit && FrostFX.surface.edges.get(joint);
    const plane = seatOfEdge && cuttingPlane(dot, seatOfEdge);
    const hard = FrostPhysics.surfaces[p.material][0] > 0.18;
    const sparks = p.school || p.star >= 0 || (hard && !((plane || beast) && p.material === "bone"));
    const returned = p.source === "riposte";
    const claw =
      p.pincer ?? p.caught?.pincer ?? p.incoming?.pincer ?? p.caught?.ram ?? p.incoming?.ram ?? p.plank;
    const clamp = claw || p.fang;
    const multiplier = clamp
      ? hard
        ? 0.352
        : 0.218
      : ally
        ? 0.52
        : returned
          ? 0.27
          : p.bump
            ? 0.66
            : sparks
              ? 1
              : 0.573;
    const count =
      multiplier * (quiet ? 0.46 : 1) *
      (view.quality === "fast" ? 0.68 : 1) *
      (fade ? 6 : p.broken ? 35 : p.heavy || p.lethal ? 28 : p.crit ? 22 : 16);
    const s = Math.sin(p.angle),
      c = Math.cos(p.angle);
    const distance =
      p.deep != null
        ? [0.464, 0.688, 0.839, 0.817, 0.987][p.deep]
        : p.boss
          ? view.game.zone >= 3
            ? 1.34
            : 0.652
          : 0.298;
    const lift =
      joint?.y ??
      (p.deep != null
        ? [1.171, 1.083, 2.231, 1.588, 1.863][p.deep]
        : p.shell
          ? [0.783, 1.1, 1.472][p.shell - 1]
          : p.creature
            ? [1.16, 0.915, 1.597][p.creature - 1]
            : p.boss
              ? view.game.zone >= 3
                ? 2.47
                : 1.78
              : 1.31);
    const x = joint?.x ?? p.x - s * distance,
      z = joint?.z ?? p.z - c * distance;
    const bite = p.fang ?? p.caught?.bite ?? p.incoming?.bite;
    if (!fade) FrostCadence.contact(view, p);
    if (
      (bite || claw) &&
      (!p.plank || p.force > 0.59) &&
      view.feedback &&
      (view.t >= view.freeAt || view.hold > 0)
    ) {
      const stop = claw
        ? p.boss || p.caught?.boss
          ? 0.046
          : p.caught
            ? 0.031
            : 0.016
        : p.caught
          ? 0.026
          : 0.019;
      view.hold = Math.max(view.hold, stop * (view.feedback === 2 ? 1.28 : 1));
      view.freeAt = view.t + 0.138;
    }
    if (FrostRewind.encounter(view)) FrostRewind.mark(view, p, joint ?? { x, y: lift, z });
    const strength = (p.boss ? 1.16 : 1) * Math.sqrt(p.force) * (p.bump ? 0.821 : 1);
    if (joint?.terrain) {
      // Measured points can live with the recording. Never retain a
      // terrain chunk (or its geometry) through a combat record.
      const { x, y, z, nx, ny, nz } = joint;
      if (dot) surfaces.set(dot, { x, y, z, nx, ny, nz, facet: true, material: p.material });
      return terrainEffect(view, p, joint, strength, seed);
    }
    const spread = dot?.across ? dot.edge : dot?.drop ? p.angle + pi : p.angle;
    if (
      !fade &&
      (!returned || p.part != null) &&
      (p.bump || !sparks || p.heavy || p.crit || p.broken || p.part != null)
    )
      FrostFX.surface.splinters(view, p, x, lift, z, spread, strength, seed, beast ? joint : null);
    const lifetime = fade ? 0.274 : p.heavy || p.lethal ? 0.631 : 0.48;
    const debris = new Strokes();
    const stream = [];
    const origin = { x, y: lift, z };
    const temper = !p.school && !(p.star >= 0) && ["plate", "bell", "bronze"].includes(p.material);
    let glints = view.quality === "fast" ? 2 : 5;
    const facet = p.ground
      ? { nx: 0, ny: 1, nz: 0 }
      : joint?.nx != null
        ? joint
        : p.bump
          ? { nx: s, ny: 0, nz: c }
          : null;
    if (facet && dot && !p.bump) surfaces.set(dot, facet);
    for (let i = 0; i < count; i++) {
      const chip = i % 4 === 3;
      const a =
        (i % 3 === 0 ? seed() * tau : (seed() - 0.5) * (dot?.thrust ? 1.469 : dot?.across ? 1.613 : 2.613)) +
        spread;
      const base = (i % 3 === 0 ? 2 + seed() * 4 : 4 + seed() * 7.8) * strength;
      const speed = (chip ? base * 0.81 : base * 1.23) * (sparks ? 1 : 0.553);
      const dx = Math.sin(a) * speed,
        dz = Math.cos(a) * speed,
        dy =
          (p.ground
            ? 1.57 + seed() * 6.63
            : seed() * 9.6 - 2.46 + (dot?.drop ? -3.24 : dot?.across ? dot.vertical * 3 : 0)) *
          strength *
          (sparks ? 1 : 0.711);
      const len = chip ? 0.023 : seed() * 0.051 + 0.018;
      const width = chip ? 0.044 + seed() * 0.029 : seed() * 0.021 + 0.012;
      const life = (0.49 + seed() * 0.51) * lifetime;
      // A sliding edge combs fine filings along its groove. Chips are
      // heavier and follow the wider spray. Leave every trajectory in
      // the same collision, cooling and floor-sound solver.
      const jet = { dx, dy, dz };
      if (plane && !chip && i % 3) {
        const mix = 0.381 + 0.419 * plane.shear;
        const slide = speed * (0.192 + 0.808 * plane.shear);
        const lift = speed * (0.231 + 0.48 * (1 - plane.shear));
        jet.dx = dx * (1 - mix) + mix * (plane.x.x * slide + plane.n.x * lift);
        jet.dy = dy * (1 - mix) + mix * (plane.x.y * slide + plane.n.y * lift);
        jet.dz = dz * (1 - mix) + mix * (plane.x.z * slide + plane.n.z * lift);
      }
      const velocity = FrostSparks.scatter(jet, facet, p.material);
      const track = FrostSparks.trace(view.game, origin, velocity, life, chip);
      let touch = null;
      if (temper && glints && view.treads?.filing) {
        for (let j = 0; j < track.path.length; j++) {
          const flight = track.path[j],
            target = track.path[j + 1] ?? track.rest;
          if (flight.wall || !target || target.y > FrostSparks.floor + 0.002 || flight.end > life * 0.856)
            continue;
          touch = {
            target,
            material: flight.material,
            angle: Math.atan2(flight.dx, flight.dz),
            energy: flight.heat * (1 - (flight.end / life) * 0.56),
          };
          glints--;
          break;
        }
      }
      stream.push({ track, len, width, life, chip, touch });
      const k = i * 4;
      debris.point([0, 0, 0], chip ? bright : 0xffffff, 1);
      debris.point([0, 0, 0], hot, 1);
      debris.point([0, 0, 0], chip ? hot : bright, 0.96);
      debris.point([0, 0, 0], hot, chip ? 0.93 : 0);
      debris.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    // The FX clock stops with the game. Scrubbing a stored pose or
    // jumping past an expired fragment must not retrigger the sound.
    const notes = temper && !fade && view.filingSound ? FrostSparks.landings(stream) : [];
    let heard = 0;
    const mesh = debris.mesh(!((plane || beast) && !sparks));
    mesh.position.set(x, lift, z);
    mesh.frustumCulled = false;
    const a = mesh.geometry.attributes.position;
    const colors = mesh.geometry.attributes.color;
    const original = temper ? colors.array.slice() : null;
    const point = {},
      tail = {};
    view.timed(mesh, lifetime, (u) => {
      const seconds = u * lifetime;
      while (heard < notes.length && notes[heard].at <= seconds) {
        const note = notes[heard++];
        if (!view.frozen && seconds - note.at < 0.115) view.filingSound?.(note);
      }
      const m = view.camera.matrixWorld.elements;
      for (let i = 0; i < stream.length; i++) {
        const { track, len, width, life, chip, touch } = stream[i],
          k = i * 4;
        if (touch && seconds >= touch.target.at) {
          view.treads.filing(
            touch.target,
            touch.material,
            touch.angle,
            touch.energy,
            seconds - touch.target.at,
          );
          stream[i].touch = null;
        }
        const age = Math.min(seconds, life);
        FrostSparks.sample(track, age, point);
        const { vx, vy, vz, heat, since, flash } = point;
        const px = point.x - x,
          py = point.y - lift,
          pz = point.z - z;
        const angle = chip
          ? seconds * 17 + i
          : Math.atan2(vx * m[4] + vy * m[5] + vz * m[6], vx * m[0] + vy * m[1] + vz * m[2]);
        const w = width * Math.sqrt(heat) * (1 + flash * 0.61);
        // Clip the tail to this flight. A new glint begins at the
        // rebound instead of drawing a diagonal through the floor.
        const trail = Math.min(since, len * (1 - (0.764 * age) / life));
        FrostSparks.sample(track, age - trail, tail);
        const wx = Math.sin(angle) * w,
          wy = -Math.cos(angle) * w;
        const sx = wx * m[0] + wy * m[4],
          sy = wx * m[1] + wy * m[5],
          sz = wx * m[2] + wy * m[6];
        const bead = w * 0.663;
        const tx = tail.x - x - bead * (Math.cos(angle) * m[0] + Math.sin(angle) * m[4]);
        const ty = Math.max(
          FrostSparks.floor - lift,
          tail.y - lift - bead * (Math.cos(angle) * m[1] + Math.sin(angle) * m[5]),
        );
        const tz = tail.z - z - bead * (Math.cos(angle) * m[2] + Math.sin(angle) * m[6]);
        const bx = px * 0.65 + tx * 0.35,
          by = py * 0.65 + ty * 0.35,
          bz = pz * 0.65 + tz * 0.35;
        a.setXYZ(k, px, py, pz);
        a.setXYZ(k + 1, bx + sx, Math.max(FrostSparks.floor - lift, by + sy), bz + sz);
        a.setXYZ(k + 2, bx - sx, Math.max(FrostSparks.floor - lift, by - sy), bz - sz);
        a.setXYZ(k + 3, tx, ty, tz);
        // White core to orange to dull red. Ice crystals, magic, cloth
        // and wood retain their own colour while they settle.
        if (original) {
          const warm = Math.min(1, heat * (1.32 - (0.54 * age) / life) + flash * 0.38);
          const red = 0.48 + warm * 0.52;
          const green = warm * warm,
            blue = green * green;
          for (let j = k; j < k + 4; j++) {
            const off = j * 4;
            colors.setXYZ(j, original[off] * red, original[off + 1] * green, original[off + 2] * blue);
          }
        }
      }
      if (original) colors.needsUpdate = true;
      a.needsUpdate = true;
      mesh.material.opacity = 1 - u * u;
    });
    if (fade || (returned && !p.lethal && !p.broken)) return;
    // Keep damage direction in the screen-edge cue. On a hit, reflect
    // the actual armour or spell colour without bleaching nearby faces.
    const struck = p.defender && !p.caught && !clamp && !ally;
    const light = strength * (clamp ? (hard ? 0.178 : 0.039) : ally ? 0.29 : struck ? (sparks ? 0.259 : 0.102) : 1);
    if (!view.flare || view.flare.strength <= light || view.flare.time > 0.055) {
      const f = (view.flare = {
        x, z, y: lift + (clamp ? 0.203 : 0.82),
        hot: struck ? bright : hot, strength: light, time: 0,
      });
      if (plane) {
        // Put the reflection just outside the pauldron, allowing for
        // the key light's usual 43 cm offset towards the camera.
        f.x += plane.n.x * 0.637;
        f.z += plane.n.z * 0.637 - 0.43;
        f.y = lift + 0.193 + plane.n.y * 0.637;
        f.strength *= sparks ? 0.578 : 0.198;
      }
    }
    if (plane) {
      if (sparks) glint(view, p, seatOfEdge, plane, strength, hot, bright, seed);
      if (!p.caught && (p.broken || p.lethal || p.heavy))
        FrostFX.groundstroke.burst(view, p, hot, bright, seed);
      return;
    }
    if (quiet || (p.bump && !sparks) || (!sparks && !p.lethal && !p.heavy && !p.broken)) return;
    if (clamp && !hard) return;
    const gleam = new Strokes();
    const turns = p.heavy ? 9 : 6;
    for (let j = 0; j < turns; j++) {
      const theta = (j * tau) / turns + (p.heavy ? 1.38 : p.yaw * 0.38) + seed() * 0.067;
      const L = j === 0 || j === turns / 2 ? 1.23 : 0.26 + seed() * 0.4;
      const dx = Math.cos(theta) * L,
        dy = Math.sin(theta) * L;
      gleam.ribbon(
        [
          [0, 0, 0, 0.219],
          [dx * 0.32, dy * 0.25, -dy * 0.2, 0.111],
          [dx, dy * 0.784, -dy * 0.621, 0.002],
        ],
        j === 0 ? bright : hot,
      );
    }
    const star = gleam.mesh();
    star.position.set(x, lift, z);
    star.material.depthTest = !!(ally || clamp);
    star.renderOrder = 6;
    const seat = claw ? Art.carapace.pin(claw) : bite && Art.creature.pin(bite);
    view.timed(star, bite || claw ? 0.061 : p.caught ? 0.125 : p.heavy ? 0.193 : 0.142, (u) => {
      if (seat) seat.joint.localToWorld(star.position.copy(seat.at));
      star.quaternion.copy(view.camera.quaternion).multiply(flatten);
      star.scale.setScalar(
        (p.fang?.leg || claw
          ? 0.226
          : ally
            ? 0.284
            : bite
              ? 0.346
              : p.caught
                ? 0.499
                : p.bump
                  ? 0.43
                  : sparks
                    ? 0.819
                    : 0.594) *
          strength *
          (struck ? 0.746 : 1) *
          (0.63 + 1.46 * u),
      );
      star.material.opacity = (1 - u) ** 1.46;
    });
    if (p.caught || p.bump || clamp || (!p.broken && !p.lethal && !p.heavy)) return;
    FrostFX.groundstroke.burst(view, p, hot, bright, seed);
  }
  function prepare(view, e) {
    const wind = e.wind;
    if (wind.orb) return FrostFX.orbs.wind(view, e);
    const cue = new Strokes();
    const profile = [
      [-0.78, 0xf12113, 0],
      [-0.28, 0xf23b0d, 0.29],
      [-0.057, 0xff6634, 0.66],
      [0, 0xffdfa1, 1],
      [0.061, 0xff4410, 0],
    ];
    if (!wind.ranged) return FrostFX.hostile.tell(view, e);
    cue.ring(0.58, profile);
    cue.ribbon(
      [
        [0, 0, 0.42, 0.2],
        [0, 0, 1.1, 0.09],
        [0, 0, wind.range, 0.023],
      ],
      0xff5329,
      0.62,
    );
    const arc = cue.mesh(false);
    arc.rotation.y = wind.angle;
    view.timed(arc, wind.max + 0.089, (u) => {
      arc.position.set(e.x, 0.086, e.z);
      arc.visible = e.wind === wind && e.hp > 0;
      arc.material.opacity = 0.53 + 0.47 * u;
    });
  }
  // A brass rule beside the landing prints. The current end follows
  // displacement of the feet, including clipping and rebound. These
  // vertices are ordinary replay effects, never a prediction of range.
  function rule(view, kick) {
    const strokes = new Strokes(),
      gold = 0xffcc78,
      jade = 0x89ffe1;
    // Shaft, two endpoint brackets, and a tick every 25 cm.
    const intervals = 16;
    for (let i = 0; i < intervals + 3; i++) {
      const tint = i === 2 ? jade : gold;
      strokes.band(
        1,
        [
          [-1, tint, 0.85],
          [1, tint, 0.9],
        ],
        () => [0, 0, 0],
      );
    }
    const mesh = strokes.mesh(),
      attr = mesh.geometry.attributes.position;
    mesh.frustumCulled = false;
    mesh.position.set(kick.x, 0.067, kick.z);
    mesh.visible = false;
    function strip(i, x, z, w, l) {
      const n = i * 4;
      attr.setXYZ(n, x - w, 0, z - l);
      attr.setXYZ(n + 1, x + w, 0, z - l);
      attr.setXYZ(n + 2, x - w, 0, z + l);
      attr.setXYZ(n + 3, x + w, 0, z + l);
    }
    view.timed(mesh, 0.94, (t) => {
      const d = kick.distance;
      mesh.visible = d > 0.066 && view.game.practice?.displacement === kick;
      if (!mesh.visible) return;
      mesh.rotation.y = kick.angle;
      const side = view.game.practice.dummy === 2 ? 0.678 : 0.584;
      strip(0, side, d * 0.5, 0.008, d * 0.5);
      strip(1, side, 0, 0.114, 0.012);
      strip(2, side, d, 0.117, 0.019);
      const bars = Math.min(intervals, Math.floor((d - 0.044) * 4));
      for (let i = 1; i <= bars; i++)
        strip(2 + i, side, 0.25 * i, i % 4 === 0 ? 0.096 : i % 2 === 0 ? 0.072 : 0.039, 0.009);
      mesh.geometry.setDrawRange(0, (bars + 3) * 6);
      mesh.material.opacity = Math.min(1, 4 * (1 - t));
      attr.needsUpdate = true;
    });
  }
  function event(view, type, p) {
    if (type === "targetDrift") return rule(view, p);
    if (type === "clawGate" || type === "roundGate" || type === "ramGate") {
      const { unit, gate, mark } = p;
      const { index, material, nx, ny, nz, local } = mark.gate;
      const joint = view.monuments?.userData.plank?.(gate, index);
      if (joint && type === "clawGate")
        Art.carapace.seat(mark, { joint, local: new T.Vector3().copy(local) });
      const garment = "第 " + (index + 1) + " 块" + (material === "wood" ? "橡木闸板" : "护门铁箍");
      const point = { ...mark.landing, nx, ny, nz, garment, material };
      const distance = Math.hypot(gate.x - view.game.h.x, gate.z - view.game.h.z);
      burst(view, {
        plank: mark,
        source: type === "ramGate" ? "gateRam" : type === "clawGate" ? "gateClaw" : "gateRound",
        point,
        angle: Math.atan2(nx, nz),
        force: mark.load * (distance < 4 ? 0.986 : 0.413),
        n: 35 + index,
        star: -1,
        bump: true,
        heavy: unit.kind === 2,
        boss: unit.kind === 2,
        material,
        yaw: mark.d,
      });
      return;
    }
    if (type === "deflect" && p.block) {
      const point = FrostFX.surface.parry(view, p);
      if (!point) return;
      const b = p.block;
      p = {
        ...p,
        source: type,
        caught: b,
        point,
        angle: p.angle + b.angle,
        force: (p.strong ? 1.05 : 0.83) * b.load,
        n: 31 + b.id,
        yaw: b.side || 0.13,
        material: point.material,
        star: -1,
        school: 0,
        heavy: p.strong,
      };
      burst(view, p);
      return;
    }
    if (
      type === "contact" &&
      p.defender &&
      view.game.art.block &&
      view.game.art.recoil > 0 &&
      (p.source === "claw" || p.source === "missile")
    )
      return;
    if (type === "guarded") {
      view.text.push({ x: p.x, z: p.z, t: 0, side: 0, s: "格挡", c: "#97e8ff", title: true });
      view.pulse(p, 0x7ddfff, 1.28);
      return;
    }
    if (type === "instrument") {
      const zone = view.game.zone;
      view.pulse(p, [0xffbe63, 0xff4a11, 0x776aff][zone], 2.67);
      if (zone === 1) {
        const link = new Strokes();
        for (let i = 0; i < 28; i++) {
          const x = i / 28;
          const w = i % 2 ? 0.021 : 0.052;
          link.ribbon(
            [
              [x, 0, 0, 0.011],
              [x + 0.013, w, 0, 0.052],
              [x + 0.033, 0, 0, 0.011],
            ],
            0xff703c,
          );
          link.ribbon(
            [
              [x, 0, 0, 0.011],
              [x + 0.013, -w, 0, 0.044],
              [x + 0.033, 0, 0, 0.011],
            ],
            0xffac3a,
          );
        }
        const o = link.mesh(),
          h = view.game.h;
        view.timed(o, p.castLength, (u) => {
          o.visible = p.castTime > 0 && p.hp > 0 && h.inv <= 0 && Frost.distance(p, h) < 8;
          o.position.set(p.x, 1.279, p.z);
          o.scale.x = Frost.distance(p, h);
          o.rotation.y = Math.atan2(p.z - h.z, h.x - p.x);
          o.material.opacity = 0.8 + 0.18 * Math.cos(u * 53);
        });
      }
      return;
    }
    if (type === "readyStrike") return prepare(view, p);
    if (type === "counter") return FrostFX.hostile.finish(view, p);
    if (type === "flank" || type === "blindside") {
      if (view.pc?.numbers !== 2)
        view.text.push({
          x: p.x,
          z: p.z,
          t: 0,
          side: -14,
          s: type === "flank" ? "绕袭 +45%" : "背袭 +26%",
          c: "#fdf3ad",
          title: true,
        });
      return;
    }
    const original = p?.point;
    if (type === "shieldHit") {
      const point = FrostFX.surface.shield(view, p);
      if (point?.edgeHit) surfaces.set(original, point);
      p = { ...p, point };
      if (view.pc?.numbers !== 2)
        view.text.push({
          x: p.e.x,
          z: p.e.z,
          t: 0,
          side: -14,
          s: p.broken ? "盾裂" : (p.source === "shieldDrive" ? "盾击 −" : "盾 −") + p.n,
          c: p.broken ? "#ffdb83" : "#b4eaff",
          title: true,
        });
    } else if (type === "bind") {
      const point = FrostFX.surface.crossing(view, p) ?? p.point;
      p = {
        ...p,
        point,
        source: type,
        x: point.x,
        z: point.z,
        star: -1,
        school: 0,
        n: 42 + p.arm,
        caught: { strong: true },
        material: point.material,
        heavy: true,
      };
      if (view.pc?.numbers !== 2)
        view.text.push({ x: p.e.x, z: p.e.z, t: 0, side: -14, s: "交锋", c: "#ffe9a2", title: true });
    } else if (type === "collision" || type === "obstacle" || type === "groundStrike")
      p = { ...p, source: type, star: -1, school: 0, n: Math.round(p.speed * 11), bump: true };
    else if (type !== "contact") return;
    burst(view, p);
    if (!view.feedback || p.force < 0.48 || p.source.endsWith("Gate")) return;
    // Multiple enemies hit in one sweep share the largest impulse.
    const power =
      (p.bump ? 0.477 : 1) *
      (view.feedback === 2 ? 1.57 : 1) *
      Math.min(1.53, p.force + (p.broken ? 0.39 : p.defender ? 0.131 : 0));
    const duration = p.broken || p.heavy ? 0.223 : 0.16;
    const facet = measured(p.point);
    const motion = facet?.edgeHit && FrostFoley.stroke(p.point, facet, null);
    // A wide swing may hit two foes in one step. Keep the skin of
    // the blow that actually excited the grip instead of stacking
    // another hand response for every secondary victim.
    const grip = view.game.h?.grip;
    if (motion && !p.caught && view.hero && grip?.t === 0 && grip.arm === original.arm && grip.dir === p.yaw) {
      const returns = (view.hero.userData.hiltImpact ??= new WeakMap());
      if (!returns.has(grip))
        returns.set(grip, FrostLimbs.recoil(original, facet.elastic, motion.closing));
    }
    // Scrapes carry little recoil. Preserve the configured camera's
    // maximum excursion even on a dead-on strike with a heavy hammer.
    const kick = motion ? 0.566 + 0.248 * motion.closing + Math.min(0.186, facet.elastic * 0.572) : 1;
    const amount = (p.broken ? 0.189 : p.lethal || p.crit ? 0.124 : 0.069) * power * kick;
    if (!view.impulse || view.impulse.amount < amount || view.impulse.age > 0.089) {
      view.impulse = { age: 0, amount, duration, angle: p.angle + 0.245 * p.yaw };
    }
    if (p.bump) return;
    const hold = p.broken
      ? 0.061
      : p.lethal && p.boss
        ? 0.077
        : p.heavy
          ? 0.044
          : p.crit
            ? 0.03
            : p.source === "blade"
              ? 0.014
              : 0;
    if (hold && (view.t >= view.freeAt || view.hold > 0)) {
      view.hold = Math.max(view.hold, FrostLimbs.beat(p, hold) * (view.feedback === 2 ? 1.24 : 1));
      view.freeAt = view.t + 0.138;
    }
  }
  function camera(view, dt) {
    const j = view.impulse;
    if (!j) return view.focus;
    const u = j.age / j.duration;
    j.age += dt;
    if (u >= 1) {
      view.impulse = null;
      return view.focus;
    }
    const delta = j.amount * Math.cos(u * 10.12) * (1 - u) ** 2;
    return {
      x: view.focus.x + Math.sin(j.angle) * delta,
      z: view.focus.z + Math.cos(j.angle) * delta * 1.33,
    };
  }
  // A single ground mesh in the parry lesson. The same half-angle
  // drives the actual intercept, including an equipped change of board.
  function guardGuide(view) {
    const g = view.game;
    const on = g.practice?.mode === 2 && g.art.brace?.raised;
    let mesh = view.guardArc;
    if (!on) {
      if (mesh) mesh.visible = false;
      return;
    }
    const board = FrostBrace.plate(g);
    if (!mesh || mesh.userData.board !== board) {
      if (mesh) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      const mark = new Strokes();
      const white = 0xf2ffff;
      const half = board.half;
      const at = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), 0, z * Math.cos(a) - x * Math.sin(a)];
      const outer = 1.28;
      const line = [
        [-0.117, white, 0],
        [-0.016, white, 0.38],
        [0, white, 0.94],
        [0.026, white, 0.92],
        [0.053, white, 0],
      ];
      mark.ring(outer, line, -half, half * 2);
      for (const side of [-1, 1]) {
        const a = side * half;
        mark.band(
          1,
          [
            [-0.03, white, 0],
            [-0.014, white, 0.95],
            [0.014, white, 0.95],
            [0.03, white, 0],
          ],
          (u, x) => at(x, 0.779 + u * 0.651, a),
        );
        mark.triangle(at(0, 1.357, a), at(-0.088, outer, a), at(0, 1.212, a), white, 0.95);
        mark.triangle(at(0, 1.357, a), at(0.088, outer, a), at(0, 1.212, a), white, 0.95);
        mark.triangle(at(side * 0.164, 1.342, 0), at(side * 0.052, 1.335, 0), at(0, 1.496, 0), white, 0.87);
      }
      mesh = view.guardArc = mark.mesh();
      mesh.userData.board = board;
      view.scene.add(mesh);
    }
    const { left, limit } = FrostBrace.read(g);
    mesh.visible = true;
    mesh.material.color.set(left < 0.28 * limit ? 0xff932d : g.art.brace.level >= 0.5 ? 0xd8acff : 0x73ecff);
    mesh.position.set(g.h.x, 0.066, g.h.z);
    mesh.rotation.y = g.h.angle;
    mesh.material.opacity = 0.88 + 0.12 * Math.min(1, g.art.recoil * 5);
  }
  return { event, camera, measured, guardGuide };
})();
