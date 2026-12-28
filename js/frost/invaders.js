"use strict";
// Keep the combat snapshot read-only. The normal shore creatures supply
// every joint, tooth, gun pivot and wet-shell material. Only their display
// vertices are copied into the district, never their AI or damage state.
Art.invaders = (() => {
  const { T, tau } = Art;
  const { sin, cos, abs, hypot, min, max, sqrt, exp, PI } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const ease = (x) => (x = clamp(x)) * x * (3 - 2 * x);
  const scale = [0.704, 1, 0.526];
  const widths = [1.805, 1.478, 3.305];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const at = (o) => V(o.x, o.y, o.z);
  const forward = (a) => V(sin(a), 0, cos(a));
  const actors = [0, 1, 2];

  // Below a pixel per cell, cluster only within each rigid part. A jaw
  // can never weld to an eye, nor the flag to the moving deck. Keep real
  // source vertices and normals, not averages between dissimilar parts.
  function compact(g, parts, step, anchors) {
    const samples = [], dist = [], local = new Map();
    const pos = g.attributes.position.array, src = g.index.array;
    const remap = new Uint32Array(pos.length / 3);
    const triangles = [], drawn = new Set();
    for (const part of parts) {
      local.clear();
      const end = part.indexStart + part.indexCount;
      for (let i = part.indexStart; i < end; i++) {
        const k = src[i], j = k * 3;
        const x = pos[j] / step, y = pos[j + 1] / step, z = pos[j + 2] / step;
        const a = Math.round(x), b = Math.round(y), c = Math.round(z);
        // Distal leg points must remain the endpoints of their triangles.
        // Give each point its own cell even at full map zoom.
        const bucket = anchors.has(j) ? 1e10 + j : a * 1048576 + b * 1024 + c;
        const d = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2;
        let slot = local.get(bucket);
        if (slot == null) {
          slot = samples.length;
          local.set(bucket, slot);
          samples.push(k);
          dist.push(d);
        } else if (dist[slot] > d) {
          samples[slot] = k;
          dist[slot] = d;
        }
        remap[k] = slot;
      }
      for (let i = part.indexStart; i < end; i += 3) {
        const a = remap[src[i]], b = remap[src[i + 1]], c = remap[src[i + 2]];
        if (a === b || b === c || c === a) continue;
        // Adjacent rivets can collapse to exactly the same triangle.
        const low = min(a, b, c), high = max(a, b, c);
        const key = low + 65536 * (a + b + c - low - high + 65536 * high);
        if (drawn.has(key)) continue;
        drawn.add(key);
        triangles.push(a, b, c);
      }
    }
    return {
      count: samples.length, ids: new Uint32Array(samples),
      indices: samples.length > 65535 ? new Uint32Array(triangles) : new Uint16Array(triangles),
    };
  }
  function rig(kind) {
    const model = Art.carapace(kind);
    const surface = model.userData.hitSurface, g = surface.geom;
    const full = { count: g.attributes.position.count, ids: null, indices: g.index.array };
    // The lowest vertex of each walking-leg joint in the level rest
    // pose is its planted toe. Track this same vertex through the gait.
    const tips = new Map(), p = g.attributes.position.array;
    if (kind !== 1) for (const part of surface.parts) {
      let low = tips.get(part.joint);
      for (let j = part.offset; j < part.offset + part.p.length; j += 3)
        if (p[j + 1] < 0.06 && abs(p[j]) > 0.34 && (low == null || p[j + 1] < p[low + 1])) low = j;
      if (low != null) tips.set(part.joint, low);
    }
    const toes = new Set(tips.values()), anchors = new Set(toes);
    // Retain the forwardmost point of the weapon, tips of the outer
    // appendages and the crest of the carapace in the strategic view.
    for (let i = 0; i < 3; i++) {
      let low = 0, high = 0;
      for (let j = 3; j < p.length; j += 3) {
        if (p[j + i] < p[low + i]) low = j;
        if (p[j + i] > p[high + i]) high = j;
      }
      anchors.add(low);
      anchors.add(high);
    }
    // A distinct tip alone can still become an isolated point when its
    // narrow base collapses. Preserve the complete cap around each toe.
    const indices = full.indices;
    for (let j = 0; j < indices.length; j += 3) {
      if (toes.has(3 * indices[j]) || toes.has(3 * indices[j + 1]) || toes.has(3 * indices[j + 2]))
        for (let n = j; n < j + 3; n++) anchors.add(indices[n] * 3);
    }
    const far = compact(g, surface.parts, [0.097, 0.089, 0.167][kind], anchors);
    const distant = compact(g, surface.parts, [0.164, 0.181, 0.322][kind], anchors);
    return { kind, model, surface, full, far, distant, tips: [...toes], pool: [] };
  }
  function copy(a, src, ids, n = 3) {
    if (!ids) a.set(src);
    else for (let i = 0, j = 0; i < ids.length; i++) {
      const offset = ids[i] * n;
      for (let k = 0; k < n; k++) a[j++] = src[offset + k];
    }
  }
  function skin(base, level) {
    const g = new T.BufferGeometry(), ref = base.surface.geom;
    g.setIndex(new T.BufferAttribute(level.indices, 1));
    g.boundingSphere = ref.boundingSphere.clone();
    for (const name of ["position", "normal", "color", "rest", "finish"]) {
      const a = ref.attributes[name], width = a.itemSize;
      const constant = name === "rest" || name === "finish";
      const b = new T.BufferAttribute(new Float32Array(level.count * width), width);
      if (constant) copy(b.array, a.array, level.ids, width);
      else b.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, b);
    }
    return g;
  }
  function body(base) {
    const group = new T.Group(), k = base.kind;
    const low = skin(base, base.far);
    const mesh = new T.Mesh(low, base.surface.draw.material);
    const shade = Art.shadow(k === 1 ? 2.38 : widths[k] * 1.431, k === 1 ? 2.76 : widths[k] * 1.308);
    shade.position.y = 0.021;
    mesh.scale.setScalar(scale[k]);
    mesh.receiveShadow = true;
    group.add(shade, mesh);
    return { base, group, mesh, shade, low, high: null, reduced: null, arrows: new Map(), toes: base.tips.map(() => V()) };
  }
  function refresh(row, fine, tiny) {
    const { base, mesh } = row, level = fine ? base.full : tiny ? base.distant : base.far;
    const g = mesh.geometry = fine ? (row.high ??= skin(base, level)) :
      tiny ? (row.reduced ??= skin(base, level)) : row.low;
    const { ids } = level;
    const attrs = base.surface.geom.attributes;
    for (const key of ["position", "normal", "color"]) {
      const part = g.attributes[key];
      copy(part.array, attrs[key].array, ids);
      part.needsUpdate = true;
    }
    if (fine) for (let i = 0; i < base.tips.length; i++)
      row.toes[i].fromArray(attrs.position.array, base.tips[i]).multiplyScalar(scale[base.kind]);
    mesh.position.y = base.model.position.y * scale[base.kind];
    row.shade.material.opacity = 0.807 * clamp(1 + mesh.position.y * 0.71);
    row.fine = fine;
    row.tiny = tiny;
  }
  function footsteps(m, row, e) {
    const twist = cos(e.yaw), turn = sin(e.yaw);
    const width = e.kind === 2 ? 0.539 : 0.314;
    for (const tip of row.toes) {
      const pressure = clamp(1 - tip.y / (width * 0.37));
      if (pressure < 0.051) continue;
      const point = V(e.x + twist * tip.x + turn * tip.z, e.y + 0.019, e.z - turn * tip.x + twist * tip.z);
      write(m.vfx.soot, point, flat, width, width, 1, 0x0a0408, pressure * 0.93);
    }
  }
  // The windup and the release use the same pivot. The firing pitch is
  // signed, in radians, from the ballistic solution for this particular shot.
  function attack(u, a) {
    const pre = max(0, a.wind - a.t), post = max(0, a.t - a.wind);
    const ready = clamp(a.t / a.wind);
    const tail = clamp(post / max(0.001, a.span - a.wind));
    if (a.kind === "shoot") {
      const guns = [{ d: 1, j: 0, yaw: 0, pitch: a.pitch ?? -0.342 }];
      if (pre) u.aim = { kind: 1, t: pre, max: a.wind, guns };
      else {
        u.swing = 0.53 * (1 - tail);
        u.broadside = guns;
      }
    } else if (u.kind === 2) {
      if (pre) u.aim = { kind: 2, t: pre, max: a.wind,
        ram: { elapsed: a.t, delay: a.wind, speed: 1, v: ease((ready - 0.61) * 2.59) } };
      else {
        u.swing = 0.566 * (1 - tail);
        u.brake = { k: 1, power: 1, side: u.id % 2 ? 1 : -1 };
      }
    } else {
      // Open the claws, sweep the two serrated jaws, and ease back
      // into the travelling rig. The teeth meet on the strike tick.
      if (ready < 0.33) u.aim = { kind: 0, t: 0.33 - ready, max: 0.33, clutch: null };
      u.claws = {
        k: 0.912 * clamp((ready - 0.29) / 0.71) + 0.088 * ease(tail * 4),
        release: 0.224 * max(1 - ready / 0.31, (tail - 0.145) / 0.855, 0),
        contacts: [null, null],
      };
    }
  }
  function recoil(u, e, event, t, feedback) {
    const span = 0.295, age = event ? t - event.time : span * (1 - e.hit);
    if (!(age >= 0 && age < 0.48)) return;
    const dx = event?.vx ?? (e.x - (event?.x ?? e.x));
    const dz = event?.vz ?? (e.z - (event?.z ?? e.z));
    const bearing = hypot(dx, dz) > 0.003 ? Math.atan2(dx, dz) : e.yaw + PI + (e.id % 2 ? 0.351 : -0.351);
    const side = sin(bearing - e.yaw), local = abs(side) < 0.138 ? 0 : -Math.sign(side);
    const fire = event?.source === "fire" || event?.source === "oil";
    const force = (feedback ? 1 : 0.29) * clamp(0.58 + 1.41 * sqrt((event?.n || 1) / max(1, e.max)), 0.51, 1.711);
    const point = { push: bearing, speed: force, mass: e.kind === 2 ? 2.41 : 1.057,
      vertical: event?.vy == null ? (fire ? 0.43 : -0.32) : event.vy / hypot(1, event.vy), elastic: 0.287 };
    const hit = { point, part: local, local, side, force, forward: cos(bearing - e.yaw),
      facing: e.yaw, yaw: side || 0.13, school: fire ? 1 : 0 };
    if (age < span) u.reaction = { span, life: span - age, hit };
    if (feedback) {
      FrostLimbs.strike(u, hit);
      FrostLimbs.step(u, age);
    }
  }
  function pose(row, e, t, event, feedback) {
    const k = e.kind;
    const u = {
      kind: k, id: e.id, angle: e.yaw, carapace: true, walk: e.moved * [4.91, 3.43, 2.683][k],
      gait: e.stun || e.hp <= 0 ? 0 : clamp(e.speed / [2.48, 1.9, 1.631][k]),
      fall: e.hp <= 0 ? max(0.002, e.down) : 0, breach: e.stun,
    };
    if (e.action && !u.fall && !e.stun) attack(u, e.action);
    if (event || e.hit > 0) recoil(u, e, event, t, feedback);
    row.base.model.userData.pose(u, t + 0.217 * e.id);
  }

  // One draw per physical projectile type and one per optical layer,
  // independent of how many defenders fire in this frame.
  const up = V(0, 1, 0), azimuth = V(0, 0, 1);
  const flat = new T.Quaternion().setFromAxisAngle(V(1), -PI / 2);
  const q = new T.Quaternion(), spin = q.clone(), mat = new T.Matrix4();
  const size = V(), rgb = new T.Color();
  const ink = V(), trail = V();
  function solid(shell) {
    const f = new Art.Form();
    if (!shell) Art.parapet.shaft(f);
    else {
      f.orb(0x351b16, 0, 0, 0, 0.164, 0.164, 0.164);
      for (const z of [-0.042, 0, 0.042])
        f.hoop(z ? 0xd98c47 : 0xffef9d, 0, 0, z, z ? 0.068 : 0.081, 0.009, 0, 0, 0, 12);
      f.rod(0x4a2528, 0, 0, -0.075, 0.069, 0.043, 0.069, PI / 2);
    }
    const object = f.bake();
    Art.articulate(object, true)();
    return object.userData.hitSurface.geom;
  }
  const kernels = {
    tail: ".402+.224*vUV.y",
    glow: "pow(max(0., 1.-r), 2.)",
    ring: "(1.-smoothstep(.011,.052,abs(r-.91))) * (.78+.22*cos(16.*atan(v.y, v.x)))",
    soot: "(1.-smoothstep(.24,.97,r+.081*sin(7.*v.x+2.*v.y)*sin(9.*v.y)))",
  };
  function material(k) {
    return new T.ShaderMaterial({
      vertexShader: `
        attribute vec4 ink;
        varying vec4 vInk;
        varying vec2 vUV;
        void main(){
          vInk=ink;
          vUV=uv;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec4 vInk;
        varying vec2 vUV;
        void main(){
          vec2 v=2.*vUV-1.;
          float r=length(v);
          float falloff=${kernels[k]};
          gl_FragColor=vec4(vInk.rgb, falloff*vInk.a);
          #include <colorspace_fragment>
        }
      `,
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      blending: k === "soot" ? T.NormalBlending : T.AdditiveBlending,
    });
  }
  function salvo(root) {
    function batch(geo, m, capacity, order = 0) {
      const mesh = new T.InstancedMesh(geo, m, capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (order) geo.setAttribute("ink", new T.InstancedBufferAttribute(
        new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage));
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.count = 0;
      root.add(mesh);
      return mesh;
    }
    const plane = () => new T.PlaneGeometry(1, 1);
    const brass = () => new T.MeshPhongMaterial({ vertexColors: true, shininess: 42, specular: 0x805b45 });
    return {
      bolts: batch(solid(false), brass(), 128),
      shells: batch(solid(true), brass(), 32),
      chips: batch(new T.OctahedronGeometry(1), new T.MeshLambertMaterial(), 192),
      soot: batch(plane(), material("soot"), 228, 1),
      rings: batch(plane(), material("ring"), 24, 2),
      tails: batch(new T.CylinderGeometry(0.5, 0.469, 1, 6, 1, true), material("tail"), 512, 3),
      glow: batch(plane(), material("glow"), 224, 4),
    };
  }
  function write(list, center, quat, w, h = w, d = w, tint = 0xffffff, a = 1) {
    const n = list.count;
    if (n >= list.instanceMatrix.count || a <= 0.002 || w <= 0.0001) return;
    list.setMatrixAt(n, mat.compose(center, quat, size.set(w, h, d)));
    rgb.set(tint);
    const color = list.geometry.attributes.ink;
    if (color) color.setXYZW(n, rgb.r, rgb.g, rgb.b, a);
    else list.setColorAt(n, rgb);
    list.count++;
  }
  function flush(batch) {
    batch.visible = batch.count > 0;
    if (!batch.visible) return;
    for (const a of [batch.instanceMatrix, batch.instanceColor, batch.geometry.attributes.ink]) if (a) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, batch.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
  function ball(m, point, width, tint, a, smoke = false) {
    write(smoke ? m.vfx.soot : m.vfx.glow, point, m.lens, width, width, 1, tint, a);
  }
  function ray(m, a, b, width, color, alpha) {
    trail.subVectors(b, a);
    const span = trail.length();
    if (span < 0.002) return;
    q.setFromUnitVectors(up, trail.multiplyScalar(1 / span));
    write(m.vfx.tails, ink.copy(a).lerp(b, 0.5), q, width, span, width, color, alpha);
  }
  function arrow(m, point, direction, twist, fire, embedded = false) {
    const width = m.zoom * (fire ? 1.61 : 1);
    q.setFromUnitVectors(azimuth, direction).multiply(spin.setFromAxisAngle(azimuth, twist));
    write(m.vfx.bolts, point, q, width, width, fire ? 1.57 : 1, fire ? 0xffbd76 : 0xffefd4);
    if (!embedded) {
      const spark = point.clone().addScaledVector(direction, -0.048);
      ball(m, spark, width * 0.422, fire ? 0xff931e : 0xbff8ff, 1.41);
    }
  }
  // Integrate backwards from the observed centre and instantaneous
  // velocity. Never extend a trail behind the actual release point.
  function flight(m, shot) {
    const current = at(shot), fire = shot.kind === "fire", shell = shot.kind === "shell";
    const dir = V(shot.vx, shot.vy, shot.vz).normalize();
    const width = m.zoom, t = shot.age;
    if (shell) {
      const grow = width * 1.44;
      q.setFromUnitVectors(azimuth, dir).multiply(spin.setFromAxisAngle(azimuth, 13.67 * t));
      write(m.vfx.shells, current, q, grow);
      ball(m, current, width * 0.812, 0xff621b, 1.173);
      ball(m, current, width * 0.297, 0xffde65, 1.11);
    } else arrow(m, current, dir, t * 7, fire);
    const n = shell ? 11 : fire ? 8 : 4;
    const span = min(t, (shell ? 0.249 : fire ? 0.162 : 0.082) * (m.feedback ? 1 : 0.55));
    const p = current.clone(), old = current.clone();
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n, s = span * k;
      p.set(shot.x - shot.vx * s, shot.y - (shot.vy + 0.5 * shot.gravity * s) * s, shot.z - shot.vz * s);
      const color = shell ? (k < 0.18 ? 0xffcb56 : 0xfb541b) : fire ? (k < 0.31 ? 0xfffbc4 : 0xff9922) : 0x99efff;
      ray(m, p, old, width * (shell ? 0.156 : fire ? 0.098 : 0.048) * (1.14 - k * 0.769), color, 1.046 - k);
      if (m.feedback && i % 2) {
        if (shell) ball(m, p, 0.23 + k * 0.448, 0x5c3730, 0.55 * (1 - k), true);
        if (fire) {
          const ember = p.clone();
          ember.x += 0.247 * k * sin(i + shot.id);
          ember.z += 0.247 * k * cos(i + shot.id);
          ember.y += 0.136 * k;
          ball(m, ember, width * 0.163, 0xffac2a, 1.31 - k);
        }
      }
      old.copy(p);
    }
  }

  // An arrow may stay in a moving jaw, but never in the air following
  // an abstract health label. Trace once against the full moving skin
  // and retain the touched joint, rather than another animated body.
  const cast = new T.Raycaster();
  function seat(row, e, p) {
    const { surface, kind } = row.base;
    const direction = V(p.vx, p.vy ?? -0.17, p.vz).normalize();
    if (direction.lengthSq() < 0.99) return null;
    const trace = (target) => {
      const origin = target.sub(e).multiplyScalar(1 / scale[kind]);
      cast.set(origin.addScaledVector(direction, -5), direction);
      cast.far = 7.31;
      return cast.intersectObject(surface.draw, false)[0];
    };
    // Use the actual moving-target interception first. A valid glancing
    // hit on the gameplay capsule may miss a gap between the narrow legs.
    const exact = p.aimX != null && trace(V(p.aimX, p.aimY, p.aimZ));
    const mark = exact || trace(at(p));
    if (!mark) return null;
    const part = surface.parts.find(h => mark.faceIndex * 3 >= h.indexStart &&
      mark.faceIndex * 3 < h.indexStart + h.indexCount);
    if (!part) return null;
    const joint = part.joint, world = mark.point.clone().multiplyScalar(scale[kind]).add(e);
    const local = joint.worldToLocal(mark.point);
    const axis = direction.transformDirection(mat.copy(joint.matrixWorld).invert());
    return { joint, local, axis, world, time: p.time };
  }
  function stuck(m, row, e, time) {
    for (const [id, a] of row.arrows) {
      const age = time - a.time;
      if (age > 1.061 || age < 0) { row.arrows.delete(id); continue; }
      const head = a.local.clone().applyMatrix4(a.joint.matrixWorld).multiplyScalar(scale[e.kind]).add(e);
      const direction = a.axis.clone().transformDirection(a.joint.matrixWorld);
      const vibration = m.feedback ? 0.159 * exp(-19 * age) * sin(72 * age) : 0;
      direction.y += vibration;
      direction.normalize();
      head.addScaledVector(direction, 0.088 + ease((age - 0.891) / 0.17) * 0.59);
      if (head.y > e.y + 0.06) arrow(m, head, direction, 0, false, true);
    }
  }
  const random = (id) => {
    const x = sin(37.17 * id + 11.173) * 48729.1581;
    return x - Math.floor(x);
  };
  function debris(m, point, bias, age, id, n, hit, power) {
    if (age >= 0.81 || !m.feedback) return;
    for (let i = 0; i < n; i++) {
      const seed = 23 * id + i, a = tau * random(seed);
      const chip = !hit || i % 3 === 1;
      const life = (chip ? 0.38 : 0.143) * (1 + random(seed + 7));
      if (age > life) continue;
      const t = age / life, k = 1 - t;
      const pace = (1.41 + 2.67 * random(seed + 3)) * power;
      const velocity = V(sin(a), 0.462 + 0.959 * random(seed + 9), cos(a))
        .multiplyScalar(pace).addScaledVector(bias, 0.727 * power);
      const travel = (1 - exp(-2.362 * age)) / 2.362;
      const p = point.clone().addScaledVector(velocity, travel);
      p.y -= 4.905 * age * age;
      if (p.y <= 0.081) continue;
      if (chip) {
        const r = power * (0.023 + 0.058 * random(seed + 1)) * (1 - ease((t - 0.64) / 0.36));
        q.setFromAxisAngle(velocity.normalize(), age * (17 + i) + a);
        const hue = hit ? (i % 2 ? 0xc77c37 : 0xffdb93) : (i % 2 ? 0x74271a : 0xc45532);
        write(m.vfx.chips, p, q, 1.47 * r, 0.61 * r, 0.87 * r, hue);
      } else {
        velocity.y -= age * 9.81;
        ray(m, p.clone().addScaledVector(velocity, -min(0.061, age)), p, 0.046 * k * m.zoom,
          i % 2 ? 0xffe0a6 : 0xff7435, k);
      }
    }
  }
  // The town sea lies at -0.119 in world coordinates. Foam trails
  // behind the legs at that level, even while they climb the quay.
  function wake(m, e, time) {
    const k = e.kind === 2 ? 1.48 : e.kind === 1 ? 0.8 : 1;
    const wet = 1 - ease((e.y + 0.517) / 0.621);
    if (wet < 0.005) return;
    const waterline = -0.094 - m.root.position.y, travel = forward(e.yaw);
    const p = at(e).addScaledVector(travel, -0.238 * k);
    p.y = waterline;
    const pulse = 1 + 0.067 * sin(time * 16 + e.id);
    write(m.vfx.rings, p, flat, 1.77 * k * pulse, 1.82 * k, 1, 0x9cded9, 0.512 * wet);
    if (!m.feedback) return;
    for (let i = 0; i < 14; i++) {
      const age = (time * 1.9 + random(e.id * 41 + i)) % 1;
      const flank = forward(e.yaw + (i % 2 ? 1 : -1) * (0.612 + random(i + 91) * 1.012));
      const range = (0.391 + age * 0.68) * k;
      const a = p.clone().addScaledVector(flank, range).addScaledVector(travel, -age * 0.66);
      a.y += 1.29 * age * (1 - age) * k;
      const b = a.clone().addScaledVector(flank, 0.089 * k).addScaledVector(travel, -0.094);
      b.y += 0.171 * (1 - 2 * age) * k;
      ray(m, a, b, 0.067 * k * m.zoom, i % 3 ? 0xe8ffff : 0x95fbff, 0.917 * wet * (1 - age));
    }
  }
  function collapse(m, e) {
    if (e.down > 0.83 || !m.feedback) return;
    const large = e.kind === 2, k = large ? 1.53 : 1;
    const dust = at(e), push = forward(e.yaw).negate();
    dust.y += 0.438 * k;
    debris(m, dust, push, e.down, e.id, large ? 17 : 9, false, k);
    if (e.down < 0.137) ball(m, dust, k * 1.31, 0xff9955, 1 - e.down / 0.137);
    const age = e.down - 0.214;
    if (age <= 0) return;
    for (let j = 0; j < 4; j++) {
      const p = dust.clone().addScaledVector(forward(j * 1.57 + e.id), (0.35 + age * 1.2) * k);
      p.y = e.y + 0.17 + age * 0.39;
      ball(m, p, k * (0.693 + age * 1.051), 0xac8970, 0.512 * (1 - ease(age * 1.68)), true);
    }
  }
  function smoke(m, point, age, id, blast) {
    if (!(age < 1.038) || !m.feedback) return;
    for (let i = 0; i < (blast ? 8 : 3); i++) {
      const t = age - 0.038 * (i % 3);
      if (t < 0 || t > 0.862) continue;
      const strength = 1 - t / 0.862;
      const yaw = id + 3.71 * i, w = 0.327 + random(id + i) * 0.756;
      const rise = t * (0.73 + 1.441 * random(i + id + 2));
      const p = point.clone().addScaledVector(forward(yaw), w * (0.057 + 0.841 * (1 - exp(-5 * t))));
      p.x += 0.253 * t;
      p.y += rise + 0.092;
      const size = (blast ? 1.66 : 0.634) * (w + 0.63 * t);
      ball(m, p, size, i % 2 ? 0x473d3c : 0x726466, 0.678 * strength, true);
      if (blast && i % 2 && t < 0.339)
        ball(m, p, size * 1.21, 0xff4f13, 1.042 * (1 - t / 0.339));
    }
  }
  function impact(m, p, t, showers) {
    const age = t - p.time;
    if (age < 0 || age > 1.048) return;
    const row = m.bodies.get(p.who);
    const point = row?.arrows.get(p.id)?.world || at(p);
    const push = V(p.vx || 0, 0, p.vz || 0);
    const near = m.zoom;
    if (p.kind === "wound") {
      const spark = p.source === "fire" || p.source === "oil" ? 0xff8b37 : p.source === "bolt" ? 0xcefbff : 0xffd397;
      const secondary = p.source === "shell" || p.source === "fire" || p.source === "oil" || p.source === "order";
      // Avoid adding a second fireball per victim of a single broadside.
      if (age < 0.165) ball(m, point, near * (secondary ? 0.31 : 0.61), spark, (1 - age / 0.165) * 1.533);
      if (showers < 9) debris(m, point, push, age, p.id, secondary ? 2 : 6, true, secondary ? 0.67 : 1);
    } else if (p.kind === "burst") {
      const fraction = clamp(age / 0.314), strength = (1 - fraction) ** 2;
      const size = (0.727 + ease(fraction * 2.1)) * near;
      ball(m, point, size * 2.31, 0xff741a, strength * (m.feedback ? 1.732 : 0.759));
      ball(m, point, size, 0xfff4a8, strength * 1.72);
      smoke(m, point, age, p.id, true);
      debris(m, point, push, age, p.id, 15, true, 1.53);
    } else if (p.kind === "block" && age < 0.201) {
      const pulse = 1 - age / 0.201;
      ball(m, point, 0.295, 0xffedb7, pulse * pulse * (m.feedback ? 1.67 : 0.51));
      debris(m, point, push, age, p.id, 4, true, 0.61);
    } else if (p.kind === "knock" && age < 0.414) {
      const k = age / 0.414, h = (p.radius || 2.3) * 2.18 * (1 - (1 - k) ** 2);
      const center = point.clone();
      center.y += 0.077;
      write(m.vfx.rings, center, flat, h, h, 1, 0x63edff, 0.83 * (1 - k * k));
      ball(m, center, 1.621, 0x8affff, (1 - k) ** 3);
    } else if (p.kind === "launch" && age < 0.66) {
      if (p.source === "shell") {
        smoke(m, point, age, p.id, false);
        if (age < 0.108) {
          const shell = m.r.shots.find(s => s.kind === "shell" && s.source?.id === p.who);
          if (shell) push.y = (shell.vy + shell.gravity * shell.age) / max(0.01, hypot(shell.vx, shell.vz));
          else push.y = 0.29;
          const hot = 1 - age / 0.108;
          ball(m, point, 1.342 * near, 0xff9138, (m.feedback ? 1.8 : 0.93) * hot);
          if (m.feedback) for (let i = 0; i < 8; i++) {
            const fraction = (i + 1) / 8;
            const end = point.clone().addScaledVector(push, fraction * (0.344 + age * 4));
            end.y += fraction * 0.068 * sin(i + p.id);
            ball(m, end, 0.086 + 0.458 * (1 - fraction), i < 5 ? 0xffde73 : 0xff8d31, hot * 1.61);
          }
        }
      } else if (age < 0.107 && (p.source === "bolt" || p.source === "fire"))
        ball(m, point, near * 0.647, p.source === "bolt" ? 0xc3fff9 : 0xffc045, 1 - age / 0.107);
    }
  }

  function open(d, r) {
    const root = new T.Group();
    root.name = "城下海袭";
    root.position.y = Art.parcels.worldY;
    d.life.add(root);
    const vfx = salvo(root);
    return {
      root, r, bodies: new Map(), rigs: [], vfx, lists: Object.values(vfx), epoch: 0,
      view: new T.Frustum(), bounds: new T.Sphere(), lens: new T.Quaternion(), recent: new Map(),
      last: -1, time: -1, feedback: true, zoom: 1,
    };
  }
  function drop(d) {
    const m = d.invaders;
    if (!m) return;
    for (const base of m.rigs) if (base) {
      // All display meshes borrow the wet finish from exactly one rig.
      for (const row of base.pool) {
        row.mesh.removeFromParent();
        row.low.dispose();
        row.high?.dispose();
        row.reduced?.dispose();
      }
      Art.release(base.model);
    }
    Art.release(m.root);
    d.invaders = null;
  }
  function acquire(m, e) {
    const base = m.rigs[e.kind] ??= rig(e.kind);
    let row = base.pool.find(item => !item.unit);
    if (!row) {
      row = body(base);
      base.pool.push(row);
      m.root.add(row.group);
    }
    row.unit = e;
    row.arrows.clear();
    row.last = -1;
    row.tick = -1;
    row.fine = row.tiny = false;
    row.event = -1;
    row.group.name = FrostBastion.units[e.kind] + " " + e.id;
    m.bodies.set(e.id, row);
    return row;
  }
  function step(d, r, dt) {
    if (!r || !d.life) return drop(d);
    if (d.invaders && (d.invaders.r !== r || d.invaders.root.parent !== d.life || d.invaders.time > r.time))
      drop(d);
    const m = d.invaders ??= open(d, r);
    const t = r.time, camera = d.camera;
    if (camera) {
      m.lens.copy(camera.quaternion);
      m.view.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    const pixels = (d.view?.h || 720) / (d.pose?.h || 60);
    m.feedback = !!(d.view?.feedback ?? 1);
    m.zoom = clamp(31 / pixels, 1, 2.51);
    m.epoch++;
    for (const mesh of m.lists) mesh.count = 0;
    // Stagger rig construction over the planning view. A large wave
    // still constructs at most one skeleton of each species.
    if (r.phase === "plan" && !r.foes.length) {
      const next = actors.find(k => !m.rigs[k]);
      if (next != null) m.rigs[next] = rig(next);
    }
    m.recent.clear();
    const events = r.phase === "plan" ? [] : r.events;
    for (const event of events) {
      if (event.kind !== "wound" || event.side !== "foe") continue;
      m.recent.set(event.who, event);
    }
    for (const e of r.foes) {
      const row = m.bodies.get(e.id) || acquire(m, e);
      row.epoch = m.epoch;
      const group = row.group, k = e.kind;
      group.position.copy(e);
      group.rotation.y = e.yaw;
      m.bounds.center.set(e.x, e.y + m.root.position.y + widths[k] * 0.42, e.z);
      m.bounds.radius = widths[k] * 1.167;
      group.visible = (e.hp > 0 || e.down < 1.013) && (!camera || m.view.intersectsSphere(m.bounds));
      if (!group.visible) { row.last = -1; continue; }
      const wound = m.recent.get(e.id);
      const width = widths[k] * pixels;
      const fine = width > (row.fine ? 53 : 67);
      const tiny = width < (row.tiny ? 36 : 29);
      const changed = row.fine !== fine || row.tiny !== tiny || row.feedback !== m.feedback;
      const tick = Math.floor(t * (d.view?.software ? 16 : 24) + e.id * 0.391);
      const animate = fine || e.action || e.stun || e.down || e.hit || row.arrows.size ||
        row.tick !== tick || row.event !== wound?.id;
      if (row.last < 0 || changed ||
          (animate && t !== row.last) || row.arrows.size) {
        pose(row, e, t, wound, m.feedback);
        if (row.last !== t || changed) refresh(row, fine, tiny);
        row.feedback = m.feedback;
        row.event = wound?.id;
        row.tick = tick;
        row.last = t;
        if (wound && wound.id > m.last) for (const mark of events) {
          if (mark.id <= m.last || mark.kind !== "wound" || mark.who !== e.id ||
              mark.source !== "bolt") continue;
          const pin = seat(row, e, mark);
          if (pin) row.arrows.set(mark.id, pin);
        }
        if (row.arrows.size) stuck(m, row, e, t);
      }
      if (row.fine && e.hp > 0) footsteps(m, row, e);
      if (e.landing && e.hp > 0) wake(m, e, t);
      if (e.hp <= 0) collapse(m, e);
    }
    for (const [id, row] of m.bodies) if (row.epoch !== m.epoch) {
      row.unit = null;
      row.group.visible = false;
      row.arrows.clear();
      m.bodies.delete(id);
    }
    for (const shot of r.shots) flight(m, shot);
    let showers = 0;
    for (const p of events) {
      m.last = max(m.last, p.id);
      impact(m, p, t, showers);
      if (p.kind === "wound" && t - p.time < 0.414) showers++;
    }
    for (const mesh of m.lists) flush(mesh);
    m.time = t;
  }
  return { step, drop };
})();
