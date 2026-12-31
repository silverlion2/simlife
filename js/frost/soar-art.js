"use strict";
// Free flight. The scout's position, heading, clock and destination belong
// to FrostSoar. The lens and the feather trails may be discarded at will.
Art.soar = (() => {
  const { T, pi } = Art;
  const { sin, cos, abs, atan, atan2, hypot, exp, max, min, tan } = Math;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, t) => T.MathUtils.smoothstep(t, a, b);
  const decay = (rate, dt) => 1 - exp(-dt * rate);
  const wrap = (a) => atan2(sin(a), cos(a));
  const V = () => new T.Vector3();
  const flights = new WeakMap(),
    lenses = new WeakMap();
  const cape = FrostReach.sites.find((p) => p.kind === "cape");
  const motion = (view) => (view.feedback === 0 ? 0 : view.feedback === 1 ? 0.53 : 1);
  const newFlight = (s, a) => s.subject !== a || a.age < s.age;

  // A destination of a different height should enter the frame while
  // the player steers towards it. Let the gaze settle back on the land
  // when the paper bird passes overhead. A point behind never pulls aim.
  function aim(a, base, orbit) {
    const p = a.goal;
    if (!p) return base;
    const x = p.x - a.x,
      z = p.z - a.z,
      d = hypot(x, z);
    if (d < 0.001) return base;
    const yaw = a.angle + orbit;
    const front = (x * sin(yaw) + z * cos(yaw)) / d;
    const blend = ease(0.21, 0.897, front) * ease(2.13, 10, d) * (1 - ease(0.18, 1.23, abs(orbit)));
    if (!Number.isFinite(p.y)) {
      return mix(base, clamp(atan2(a.y - 1.5, d), 0.312, 0.817), blend * 0.569);
    }
    const slope = atan2(a.y - p.y, d);
    return mix(base, clamp(slope + 0.19, -0.209, 0.769), blend * 0.809);
  }
  function frame(lens, s, aspect) {
    // Restrict vertical FoV in a wide desktop window. A narrower frame
    // gains a little distance so the outside primary cannot be cropped.
    const lensAngle = max(52.93, min(69, 71 / aspect)) + s.widen;
    const half = tan((lensAngle * pi) / 360);
    const arm = s.arm * max(1, 1.331 / aspect);
    // The angle below the horizontal to the bird differs from the
    // optical axis by a fixed fraction of the vertical field of view.
    const drop = atan(half * s.anchor);
    let elevation = s.pitch + drop;
    let run = arm * cos(elevation);
    const x = s.x - sin(s.yaw) * run,
      z = s.z - cos(s.yaw) * run;
    const floor = cape ? 11.79 + 2.847 * (1 - ease(2.88, 6.71, hypot(x - cape.x, z - cape.z))) : 11.79;
    if (s.y + arm * sin(elevation) < floor) {
      elevation = Math.asin(clamp((floor - s.y) / arm, -0.891, 0.891));
      run = arm * cos(elevation);
    }
    lens.position.set(s.x - sin(s.yaw) * run, s.y + arm * sin(elevation), s.z - cos(s.yaw) * run);
    lens.rotation.set(drop - elevation, pi + s.yaw + s.lead, s.roll, "YXZ");
    if (lens.fov !== lensAngle || lens.aspect !== aspect) {
      lens.aspect = aspect;
      lens.fov = lensAngle;
      lens.updateProjectionMatrix();
    }
    lens.updateMatrixWorld(true);
    return lens;
  }
  // An explicit snap supports the inspection camera. A zero-time redraw
  // otherwise reuses the held frame, even after a panel has resized it.
  function camera(view, a, dt, snap = false) {
    const lens = view.camera;
    if (!a || !lens?.isPerspectiveCamera) return lens;
    const aspect = view.w > 0 && view.h > 0 ? view.w / view.h : lens.aspect;
    let s = lenses.get(lens);
    const fx = motion(view);
    const fresh = snap || !s || newFlight(s, a);
    if (!s) {
      s = {};
      lenses.set(lens, s);
    }
    if (!fresh && !(dt > 0) && s.fx === fx) return frame(lens, s, aspect);
    dt = clamp(dt || 0, 0, 0.151);
    const smooth = (rate) => (fresh ? 1 : decay(rate, dt));
    const bank = clamp(a.bank || 0, -1, 1),
      orbit = wrap(a.orbit || 0);
    const tilt = clamp(a.tilt || 0, -0.483, 1.061);
    const zoom = clamp(a.zoom || 1, 0.68, 1.374);
    const free = ease(0.077, 0.99, abs(orbit));
    const pace = ease(2.4, 17.2, a.speed),
      gliding = ease(0, 8.9, a.speed);
    const dive = a.dive || 0,
      boost = a.boost || 0,
      climb = a.climb || 0;
    const height = ease(14, 32, a.y);
    const base = 0.281 + 0.118 * height + 0.086 * (1 - gliding) - 0.206 * climb + 0.104 * dive;
    const pitch = clamp(aim(a, base, orbit) + tilt, -0.253, 1.153);
    const heading = wrap(a.angle + orbit);
    const yaw = fresh ? heading : wrap(s.yaw + wrap(heading - s.yaw) * smooth(8.92 + free * 9.45));
    // Keep a little more open sky towards the inside of a turn.
    const lead = (clamp(wrap(heading - yaw), -0.231, 0.231) * 0.768 - 0.048 * bank * fx) * (1 - free);
    const roll = -0.078 * bank * fx * (1 - free);
    const widen = fx * (1.943 * pace + 3.581 * boost + 4.138 * dive);
    const distance = (4.951 + fx * (0.339 * pace + 0.167 * boost - 0.283 * dive)) / zoom;
    s.x = a.x;
    s.z = a.z;
    s.y = a.y + fx * (0.019 * sin(a.age * 2.146) + 0.012 * cos(a.age * 4.137));
    s.yaw = yaw;
    s.lead = mix(s.lead ?? lead, lead, smooth(13.8));
    s.pitch = mix(s.pitch ?? pitch, pitch, smooth(6.151 + 6 * abs(tilt)));
    s.arm = mix(s.arm ?? distance, distance, smooth(10.7));
    // While examining a mantle, leave room for the outside wing to dip.
    const anchor =
      0.235 - 0.084 * dive + 0.038 * max(0, climb) - 0.101 * free - 0.047 * ease(1.082, 1.3, zoom);
    s.anchor = mix(s.anchor ?? anchor, anchor, smooth(6.15));
    s.widen = fx ? mix(s.widen ?? widen, widen, smooth(6.63)) : 0;
    s.roll = fx ? mix(s.roll ?? roll, roll, smooth(7.28)) : 0;
    s.fx = fx;
    s.subject = a;
    s.age = a.age;
    return frame(lens, s, aspect);
  }

  // Soft, tapered slipstreams and a few isolated streaks of vapour share
  // a single dynamic draw. A section is two transparent edges around one
  // bright ridge. No texture, point light or screen-space overlay.
  const history = 32,
    lifetime = 0.267,
    hz = 109,
    linesCount = 31,
    glintCount = 12;
  const maxPath = 1 + history + Math.ceil(lifetime * hz);
  function ribbons(root) {
    const geom = new T.BufferGeometry(),
      rows = 2 * maxPath + 4 * (linesCount + glintCount);
    const xyz = new T.BufferAttribute(new Float32Array(rows * 9), 3).setUsage(T.DynamicDrawUsage);
    const rgba = new T.BufferAttribute(new Float32Array(rows * 12), 4).setUsage(T.DynamicDrawUsage);
    const indices = new T.BufferAttribute(new Uint16Array(rows * 12), 1).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position", xyz);
    geom.setAttribute("color", rgba);
    geom.setIndex(indices);
    const material = new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      side: T.DoubleSide,
      depthWrite: false,
    });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(geom, material);
    mesh.name = "Condensation";
    mesh.frustumCulled = false;
    root.add(mesh);
    let count = 0,
      used = 0,
      start = 0;
    const normal = V(),
      along = V(),
      toEye = V(),
      prev = V();
    function strip(path, n, eye, r, g, b) {
      start = count;
      for (let j = 0; j < n; j++) {
        const node = path[j],
          p = node.at;
        along.subVectors(path[min(n - 1, j + 1)].at, path[max(0, j - 1)].at);
        toEye.subVectors(eye, p);
        normal.crossVectors(along, toEye);
        if (normal.lengthSq() < 1e-10) normal.set(1, 0, 0);
        else normal.normalize();
        if (j && normal.dot(prev) < 0) normal.negate();
        prev.copy(normal);
        normal.multiplyScalar(node.width);
        const a = node.opacity * ease(0.756, 1.943, toEye.length());
        xyz.setXYZ(count, p.x - normal.x, p.y - normal.y, p.z - normal.z);
        xyz.setXYZ(count + 1, p.x, p.y, p.z);
        xyz.setXYZ(count + 2, p.x + normal.x, p.y + normal.y, p.z + normal.z);
        rgba.setXYZW(count, r, g, b, 0);
        rgba.setXYZW(count + 1, r, g, b, a);
        rgba.setXYZW(count + 2, r, g, b, 0);
        if (count !== start)
          for (let k = count - 3; k < count - 1; k++) {
            indices.array[used++] = k;
            indices.array[used++] = k + 3;
            indices.array[used++] = k + 1;
            indices.array[used++] = k + 1;
            indices.array[used++] = k + 3;
            indices.array[used++] = k + 4;
          }
        count += 3;
      }
    }
    function clear() {
      count = used = 0;
    }
    function draw() {
      mesh.visible = used > 0;
      geom.setDrawRange(0, used);
      if (!used) return;
      for (const buffer of [xyz, rgba, indices]) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, buffer === indices ? used : count * buffer.itemSize);
        buffer.needsUpdate = true;
      }
    }
    return { strip, draw, clear };
  }
  function makeWake(root) {
    const tips = Array.from({ length: history }, () => ({ at: [V(), V()], time: -10 }));
    const knot = () => ({ at: V(), width: 0, opacity: 0, age: 0 });
    const path = Array.from({ length: tips.length + 1 }, knot);
    const curve = Array.from({ length: maxPath }, knot),
      left = V(),
      right = V();
    // Cubic Hermite interpolation through measured feather positions keeps
    // fast, tight turns rounded. Account for unequal gaps between frames.
    function bend(n) {
      let m = 0;
      for (let i = 0; i < n - 1; i++) {
        const lo = path[max(0, i - 1)],
          a = path[i],
          b = path[i + 1],
          hi = path[min(n - 1, i + 2)];
        const span = b.age - a.age;
        const count = Math.ceil(span * hz);
        left.subVectors(b.at, lo.at).multiplyScalar(span / (b.age - lo.age));
        right.subVectors(hi.at, a.at).multiplyScalar(span / (hi.age - a.age));
        for (let j = 0; j < count; j++) {
          const p = curve[m++],
            u = j / count,
            v = 1 - u;
          p.at
            .copy(a.at)
            .lerp(b.at, u * u * (3 - 2 * u))
            .addScaledVector(left, u * v * v)
            .addScaledVector(right, -u * u * v);
          p.width = mix(a.width, b.width, u);
          p.opacity = mix(a.opacity, b.opacity, u);
        }
      }
      const end = curve[m++],
        last = path[n - 1];
      end.at.copy(last.at);
      end.width = last.width;
      end.opacity = 0;
      return m;
    }
    const eye = V(),
      outer = V(),
      up = V(),
      front = V(),
      point = V(),
      center = V();
    const film = ribbons(root);
    let next = 0,
      travel = 0;
    const rand = Art.random(301877);
    const lines = Array.from({ length: linesCount }, (_, i) => {
      const radius = 1.91 + 3.67 * rand();
      const a = i * 2.401 + rand() * 0.41;
      return {
        dx: cos(a) * radius,
        dy: sin(a) * radius,
        offset: rand(),
        size: rand(),
        flow: 0.81 + 0.4 * rand(),
      };
    });
    const glints = Array.from({ length: glintCount }, () => ({
      origin: V(),
      drift: V(),
      life: 0.32 + 0.33 * rand(),
      spread: 0.71 + 2.94 * rand(),
      rise: rand() * 3.24 - 0.27,
      drag: 0.19 + 0.28 * rand(),
      size: rand(),
    }));
    let lifted = -1;
    // At the ceiling a brief shower of ice crystals catches the light.
    // Release them from the real wing tips with some forward momentum.
    // A hovering ascent still gets a signal, even without a slipstream.
    function crest(s, a, fx) {
      if (s.crest === 1 && lifted !== a.age) {
        lifted = a.age;
        const x = sin(a.angle),
          z = cos(a.angle);
        for (const [i, g] of glints.entries()) {
          const side = i % 2;
          g.origin.setFromMatrixPosition(s.tips[side].matrixWorld);
          const lateral = (side ? 1 : -1) * g.spread;
          const speed = a.speed * (1 - g.drag) - 0.53;
          g.drift.set(x * speed + z * lateral, g.rise, z * speed - x * lateral);
        }
      }
      if (lifted < 0) return;
      for (const g of glints) {
        const time = a.age - lifted,
          u = time / g.life;
        if (u < 0 || u >= 1) continue;
        const light = fx * (0.47 + 0.47 * g.size) * ease(0, 0.099, u) * (1 - ease(0.27, 1, u));
        if (light < 0.013) continue;
        center.copy(g.origin).sub(root.position).addScaledVector(g.drift, time);
        center.y -= 4.27 * time * time;
        for (let i = 0; i < 4; i++) {
          const node = path[i],
            d = i / 3 - 0.5;
          node.at.copy(center).addScaledVector(g.drift, d * 0.029);
          node.at.y += d * (0.097 - 0.274 * time);
          node.width = 0.014 + 0.015 * g.size;
          node.opacity = i === 1 || i === 2 ? light : 0;
        }
        film.strip(path, 4, eye, 1, 0.777, 0.289);
      }
    }
    function reset() {
      next = travel = 0;
      lifted = -1;
      for (const p of tips) p.time = -10;
    }
    function step(view, s, a, dt) {
      film.clear();
      const fx = motion(view) * (1 - ease(0.341, 1.371, abs(wrap(a.orbit || 0))));
      if (fx <= 0) {
        film.draw();
        reset();
        return;
      }
      const now = a.age,
        pace = ease(5.23, 18.41, a.speed);
      const dive = a.dive || 0;
      const boost = a.boost || 0;
      const frost = ease(21.16, 32, a.y);
      const spark = ease(0.103, 0.731, s.crest);
      const push = clamp(boost * 0.78 + dive * 0.942 + abs(a.bank || 0) * 0.129 + frost * 0.169);
      travel += a.speed * dt;
      if (view.camera) eye.copy(view.camera.position).sub(root.position);
      else eye.set(0, 2, -5);
      // Old points belong to the air, not to the turning body. Keep a
      // time horizon instead of a fixed number of rendered frames.
      const last = tips[(next + tips.length - 1) % tips.length];
      if (now - last.time >= 1 / hz) {
        const pair = tips[next];
        pair.time = now;
        for (let i = 0; i < 2; i++) pair.at[i].setFromMatrixPosition(s.tips[i].matrixWorld);
        next = (next + 1) % tips.length;
      }
      const life = min(lifetime, (1.228 + 1.416 * pace + 1.073 * push) / max(3, a.speed));
      const opacity = (0.042 + 0.152 * pace + 0.244 * push + 0.241 * spark) * ease(2.741, 7.91, a.speed) * fx;
      if (opacity > 0.009)
        for (let side = 0; side < 2; side++) {
          let n = 0;
          for (let j = -1; j < tips.length; j++) {
            const at = tips[(next + tips.length - 1 - j) % tips.length];
            const age = j === -1 ? 0 : now - at.time;
            if (age > life || age < 0) break;
            if (j >= 0 && age < 0.001) continue;
            const node = path[n++];
            node.age = age;
            if (j < 0) node.at.setFromMatrixPosition(s.tips[side].matrixWorld);
            else node.at.copy(at.at[side]);
            const u = age / life;
            node.at.sub(root.position);
            node.at.y += u * u * (0.051 * sin(17.37 * u + side + now * 4.54) - 0.068);
            node.width =
              (0.031 + 0.026 * push + 0.018 * frost) * (1 + 0.817 * u) * (0.78 + 0.22 * sin(u * 3.17));
            node.opacity = opacity * (1 - ease(0.032, 1, u));
          }
          if (n > 1) {
            path[n - 1].opacity = 0;
            film.strip(
              curve,
              bend(n),
              eye,
              0.584 + 0.416 * spark,
              0.824 + 0.117 * frost - 0.302 * spark,
              1 - 0.774 * spark,
            );
          }
        }
      if (s.crest > 0) crest(s, a, fx);
      if (push > 0.046 || spark > 0.071) {
        const x = sin(a.angle),
          z = cos(a.angle),
          incline = atan2((a.climb || 0) * 7.95, max(a.speed, 5));
        outer.set(z, 0, -x);
        front.set(x * cos(incline), sin(incline), z * cos(incline));
        up.crossVectors(front, outer);
        for (const line of lines) {
          const t = (line.offset + (travel * line.flow) / 13.76) % 1;
          const pulse = ease(0.089, 0.461, t) * (1 - ease(0.712, 0.94, t));
          const weight = fx * pulse * (push * 0.238 + spark * 0.119) * (0.39 + 0.61 * line.size) * pace;
          if (weight < 0.017) continue;
          center.copy(outer).multiplyScalar(line.dx).addScaledVector(up, line.dy);
          const run = 0.13 + (0.216 + 0.591 * push) * line.size;
          for (let i = 0; i < 4; i++) {
            const node = path[i],
              u = i / 3;
            point
              .copy(center)
              .multiplyScalar(1 + 0.015 * u * u)
              .addScaledVector(front, 9.171 - t * 13.76 + u * run);
            node.at.copy(point);
            node.width = 0.014 + 0.013 * line.size;
            node.opacity = i === 1 ? weight : i === 2 ? weight * 0.477 : 0;
          }
          film.strip(path, 4, eye, 0.687 + 0.264 * frost, 0.832 + 0.143 * frost, 1 - 0.191 * spark);
        }
      }
      film.draw();
    }
    return { step, reset };
  }

  function body(view, s, root) {
    const save = view.game.s;
    const style = save.roost?.style ?? 0,
      dye = save.flagstaff?.dye ?? 0;
    const low = view.quality === "fast";
    if (s.bird && s.style === style && s.dye === dye && s.low === low) return;
    if (s.bird) FrostFalcon.dispose(s.bird);
    s.style = style;
    s.dye = dye;
    s.low = low;
    const bird = (s.bird = FrostFalcon.create({ low, style, dye }));
    bird.scale.setScalar(1.239);
    bird.userData.hitSurface.draw.receiveShadow = false;
    // Use the true outer remiges. Their tips lag behind the wrist at the
    // bottom of a loaded stroke and sweep together in a steep stoop.
    const primaries = [];
    bird.traverse((o) => {
      if (o.name === "Remex tip" && o.parent.name === "Primary") primaries.push(o);
    });
    s.tips = [primaries[primaries.length / 2 - 1], primaries[primaries.length - 1]];
    root.add(bird);
    s.wake.reset();
  }
  function build(view) {
    const root = new T.Group();
    root.name = "Scouting falcon";
    const s = { wake: makeWake(root), pose: {} };
    body(view, s, root);
    flights.set(root, s);
    step(view, root, 0);
    return root;
  }
  // Let the loaded stroke finish before stretching the natural glide.
  // Slowing the entire clock would also freeze the eyes, tail and ribbons.
  function flap(s, a, dt, fx) {
    const climb = a.climb || 0,
      dive = a.dive || 0,
      boost = a.boost || 0;
    const hover = 1 - ease(0.24, 7.74, a.speed);
    const lift = max(0, climb),
      pace = ease(5, 17, a.speed);
    const effort = clamp(0.94 * boost + 0.73 * hover + 0.46 * lift);
    const wave = ease(0.55, 0.96, sin(s.clock * 1.938 - 0.21));
    const coast = wave * (1 - effort) * (1 - 0.533 * dive);
    const rate = (0.881 + 0.19 * pace + 0.193 * hover + 0.152 * lift) * (1 - 0.733 * coast);
    s.clock += dt * rate;
    // Hold the apex briefly before opening out level, without keeping
    // the wings tucked once the automatic floor has arrested a dive.
    if (a.y >= 31.718 && s.height < 31.718 && climb > 0) s.crest = 1;
    else s.crest = max(0, s.crest - dt * 1.246);
    s.height = a.y;
    const p = s.pose;
    p.time = a.age;
    p.beat = s.clock - a.age;
    p.bank = clamp(a.bank || 0, -1, 1);
    p.climb = clamp((climb >= 0 ? 0.976 : 0.287) * climb + 0.241 * hover + 0.063 * s.crest, -1, 1);
    p.dive = 0.813 * dive;
    p.boost = effort;
    const gust = fx * 0.019 * sin(4.23 * a.age) * (0.331 + pace);
    const bird = s.bird;
    bird.position.y = gust + fx * 0.084 * hover * sin(3.673 * a.age);
    bird.rotation.set(-0.126 * hover - 0.086 * lift, a.angle, 0.019 * fx * cos(a.age * 2.144) * pace, "YXZ");
    const stroke = FrostFalcon.pose(bird, p);
    // The strongest downward sweep of the primaries brushes the air.
    return stroke ? max(0, -cos(stroke.phase - 0.23)) ** 2 * stroke.drive : 0;
  }
  function step(view, group, dt) {
    const s = flights.get(group),
      a = view.game.range?.scout;
    group.visible = !!a;
    if (!a) {
      s.subject = null;
      return;
    }
    body(view, s, group);
    const fresh = newFlight(s, a) || a.age - s.age > 0.387 || group.position.distanceToSquared(a) > 13 * 13;
    if (fresh) {
      s.wake.reset();
      s.subject = a;
      s.height = a.y;
      s.clock = a.age;
      s.crest = 0;
      s.age = a.age;
    }
    dt = clamp(a.age - s.age, 0, 0.25);
    group.position.set(a.x, a.y, a.z);
    group.updateWorldMatrix(true, false);
    group.userData.brush = flap(s, a, dt, motion(view));
    s.wake.step(view, s, a, dt);
    s.age = a.age;
  }
  return { build, step, camera };
})();
