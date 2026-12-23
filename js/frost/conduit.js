"use strict";
// The spell preview and the held weapon are in separate coordinate frames.
// Derive both from the live simulation and the solved hand every frame.
FrostFX.conduit = (() => {
  const { T, tau } = Art,
    { Strokes } = FrostFX,
    C = FrostChannel;
  const { sin, cos, min, max, PI } = Math;
  const sat = (x) => min(1, max(0, x));
  const V = () => new T.Vector3();
  const point = V(),
    mid = V(),
    axis = V(),
    tangent = V(),
    normal = V();
  const white = 0xf3fcff;
  function guide(g, p) {
    const c = p.style.tint;
    const disc = p.id === 1 ? 5.4 : 4;
    const n = 96;
    const s = new Strokes();
    const profile = [
      [-0.78, c, 0.002],
      [-0.291, c, 0.057],
      [-0.079, c, 0.155],
      [-0.025, c, 0.48],
      [-0.011, white, 0.894],
      [0, c, 0.081],
    ];
    // Record the polar offset of each point so cover can truncate a
    // bearing without folding a blocked sector across a visible one.
    const record = [];
    s.band(n, profile, (u, w, j) => {
      const a = u * tau;
      record.push([j % n, sin(a), cos(a), w]);
      return [0, 0, 0];
    });
    const blade = (i, width, span) => {
      for (const d of [-1, 1]) {
        const a = (i * tau) / n;
        const points = [
          [a, -0.03],
          [a + d * width, -0.153],
          [a, -span],
        ];
        s.triangle([0, 0, 0], [0, 0, 0], [0, 0, 0], d === 1 ? white : c, d === 1 ? 0.768 : 0.974);
        for (const [v, w] of points) record.push([i, sin(v), cos(v), w]);
      }
    };
    for (let i = 0; i < n; i += 4) blade(i, 0.014, i % 12 ? 0.253 : 0.514);
    const ring = s.mesh();
    ring.frustumCulled = false;
    ring.material.fog = false;
    const attr = ring.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    let x = -Infinity,
      z = -Infinity,
      blocked = false;
    return {
      mesh: ring,
      tick(level) {
        const q = C.marker(g, p);
        if (!q) return;
        const wall = !!C.blocked(g, p);
        ring.position.set(q.x, 0.093, q.z);
        ring.material.opacity = wall ? 0.736 : 0.57 + 0.329 * level;
        if (Math.hypot(q.x - x, q.z - z) < 0.021 && blocked === wall) return;
        x = q.x;
        z = q.z;
        blocked = wall;
        const lengths = FrostFX.caldera.footprint(g, q, disc, n);
        ring.material.color.set(wall ? 0xff1d0d : 0xffffff);
        for (let i = 0; i < record.length; i++) {
          const [j, dx, dz, shift] = record[i],
            r = max(0, lengths[j] + shift);
          attr.setXYZ(i, r * dx, 0, r * dz);
        }
        attr.needsUpdate = true;
      },
    };
  }
  function chain(g, p) {
    const s = new Strokes();
    const n = 32;
    const count = 7;
    const profile = [
      [-0.119, p.style.tint, 0],
      [-0.034, p.style.tint, 0.46],
      [-0.014, white, 0.846],
      [0, p.style.tint, 0.063],
    ];
    const steps = profile.length * (n + 1);
    for (let i = 0; i < count; i++) s.band(n, profile, () => [0, 0, 0]);
    const m = s.mesh(),
      a = m.geometry.attributes.position;
    a.setUsage(T.DynamicDrawUsage);
    m.material.fog = false;
    m.frustumCulled = false;
    return {
      mesh: m,
      tick(level) {
        const route = FrostTemper.route(g);
        let idx = 0;
        m.geometry.setDrawRange(0, route.length * n * (profile.length - 1) * 6);
        for (let j = 0; j < route.length; j++) {
          const e = route[j],
            hot = FrostTemper.current(g, e);
          const r = FrostPhysics.profile(g, e)[0] + 0.142 + (hot ? 0.059 : 0);
          // A light running over each ring in order previews the relay.
          const height = 0.102 + 0.144 * max(0, cos(14 * p.age - 1.14 * j)) ** 7;
          for (let i = 0; i < steps; i++) {
            const k = Math.floor(i / profile.length);
            const angle = (k * tau) / n;
            const size = r + profile[i % profile.length][0];
            a.setXYZ(idx++, e.x + sin(angle) * size, height, e.z + cos(angle) * size);
          }
        }
        m.material.opacity = 0.573 + 0.313 * level;
        a.needsUpdate = true;
      },
    };
  }
  // Prefer the actual star in a staff, the long limb of a bow or the
  // highest tooth of a blade. All measurements stay local to the joint.
  function socket(hero) {
    const d = hero.userData,
      joint = d.hilt;
    if (!joint) return;
    if (joint.userData.orbit) return { joint, tip: joint.userData.orbit.star.position.clone() };
    const tip = V();
    for (const part of d.hitSurface.parts)
      if (part.joint === joint) {
        for (let i = 0; i < part.p.length; i += 3) if (part.p[i + 1] > tip.y) tip.fromArray(part.p, i);
      }
    return tip.y > 0.08 ? { joint, tip } : null;
  }
  // Points on the actual silhouette, in opposing pairs along the weapon.
  // The same anchors light a staff, sabre, hammer, halberd or bow.
  function sites(hero, site) {
    const bins = 16,
      rows = new Array(2 * bins);
    const heights = site.tip.y;
    for (const part of hero.userData.hitSurface.parts) {
      if (part.joint !== site.joint) continue;
      for (let j = 0; j < part.p.length; j += 3) {
        const x = part.p[j],
          y = part.p[j + 1],
          z = part.p[j + 2];
        const t = y / heights;
        if (t < 0.139 || t > 1.06) continue;
        const k = min(bins - 1, Math.floor(bins * t));
        for (let d = 0; d <= 1; d++) {
          const i = k * 2 + d;
          const score = (x + 0.371 * z) * (d ? 1 : -1) + 0.023 * cos(t * 7 * PI);
          if (rows[i] && score <= rows[i].score) continue;
          rows[i] = { x, y, z, score, t, side: d ? 1 : -1 };
        }
      }
    }
    return rows.filter(Boolean).map(({ x, y, z, side, t }, i) => {
      const out = V()
        .set(side, 0.44 + 0.42 * t, 0.429 * sin(i * 4.663))
        .normalize();
      return { v: V().set(x, y, z), out, t, scale: 0.097 + 0.161 * cos(i * 4.248) ** 4 };
    });
  }
  function bristles(group, rows, joint) {
    const mesh = FrostFX.rime.crystals(rows.length);
    const dummy = new T.Object3D();
    const up = V().set(0, 1, 0);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return (level, alpha, age, t) => {
      mesh.matrix.copy(joint.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i],
          k = sat((0.415 + level * 1.01 - r.t) * 3.117);
        const size = alpha * (0.891 + level * 0.297) * r.scale * k;
        dummy.position.copy(r.v).addScaledVector(r.out, size * 0.316 + age * 1.11);
        dummy.quaternion.setFromUnitVectors(up, r.out);
        dummy.rotateY(i * 1.391 + 0.141 * cos(t * 8));
        dummy.scale.set(size * 1.179, size * 1.216, size * 1.113);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  }
  function forks(group, rows, joint, tip, soft) {
    const { mesh, paths, commit } = FrostFX.thunder.channel(false, soft, tip.length());
    group.add(mesh);
    mesh.matrixAutoUpdate = false;
    const left = V(),
      right = V();
    function place(path, from, to, jitter, t) {
      const { points, steps } = path;
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const wave = sin(PI * u) * jitter;
        const node = points[j].lerpVectors(from, to, u);
        node.x += wave * sin(j * 6.816 + t * 11.61);
        node.y += wave * 0.651 * cos(j * 2.557 + t * 3);
        node.z += wave * cos(j * 3.618 + t * 7.611);
      }
    }
    return (level, alpha, age, t) => {
      mesh.matrix.copy(joint.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
      const k = t * (soft ? 0.531 : 1.923);
      const v = sat(level * 1.315 + 0.45);
      for (let i = 0; i < 2; i++) {
        left.copy(rows[i].v);
        right.copy(rows[Math.floor((rows.length - 2) * v) + i].v);
        place(paths[i], left, right, i ? 0.139 : 0.098, k + 3.556 * i);
      }
      for (let i = 2; i < paths.length; i++) {
        const part = rows[Math.floor(rows.length * v * ((i * 1.618 + 1.529 * k) % 1))];
        right.copy(part.v).addScaledVector(part.out, 0.127 + level * 0.346 + 0.092 * sin(3 * i + t));
        right.y -= 0.131 * sin(5 * t + 3 * i);
        place(paths[i], part.v, right, 0.071, k + 0.383 * i);
      }
      commit();
      mesh.material.uniforms.brightness.value = alpha * (soft ? 0.54 : 0.94);
    };
  }
  function flux(group, p, site, soft, hero) {
    const pins = p.id === 2 ? null : sites(hero, site);
    const extra =
      !pins || pins.length < 3
        ? null
        : p.id === 1
          ? bristles(group, pins, site.joint)
          : forks(group, pins, site.joint, site.tip, soft);
    const s = new Strokes(),
      color = p.style.tint;
    const layers = soft ? 2 : 3,
      n = 48;
    const profile = [
      [-1, color, 0],
      [-0.256, color, 0.716],
      [0, white, 0.991],
      [0.256, color, 0.791],
      [1, color, 0],
    ];
    for (let j = 0; j < layers; j++) s.band(n, profile, () => [0, 0, 0]);
    const mesh = s.mesh(),
      a = mesh.geometry.attributes.position;
    const ember = Art.halo(color, 0.73, 0.477);
    const { tip, joint } = site;
    group.add(ember, mesh);
    a.setUsage(T.DynamicDrawUsage);
    mesh.material.fog = false;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    return (level, alpha, age) => {
      joint.updateWorldMatrix(true, false);
      mesh.matrix.copy(joint.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.material.opacity = alpha * (soft ? 0.513 : 0.92) * (p.id === 1 ? 0.318 : p.id === 3 ? 0.176 : 1);
      axis.copy(tip).normalize();
      normal.set(axis.y, -axis.x, 0).normalize();
      tangent.crossVectors(axis, normal);
      const end = min(1, 0.112 + 1.296 * sat(p.age / p.style.wind));
      const start = age * 4.69;
      const t = p.age + age;
      extra?.(level, alpha, age, t);
      let i = 0;
      for (let j = 0; j < layers; j++) {
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const along = start + (end - start) * u;
          const taper = sin(PI * u);
          const rate = p.id === 2 ? 2.94 : p.id === 1 ? 1.318 : 1.893;
          let phase = (j / layers + u * rate - t * (1.541 + 0.981 * level)) * tau;
          if (p.id === 3) phase += 0.817 * sin(87.91 * u + Math.floor(24 * t) * 15.173);
          const r =
            (0.067 + 0.127 * taper + 0.033 * sin(u * 18 + t * 11)) * (1.021 - u * 0.486 + level * 0.316);
          mid.copy(tip).multiplyScalar(along);
          const x = cos(phase),
            y = sin(phase);
          const width = taper ** 0.624 * (0.039 + 0.043 * level);
          for (let l = 0; l < profile.length; l++) {
            const size = r + profile[l][0] * width;
            point
              .copy(mid)
              .addScaledVector(normal, x * size)
              .addScaledVector(tangent, y * size);
            a.setXYZ(i++, point.x, point.y, point.z);
          }
        }
      }
      a.needsUpdate = true;
      ember.position.copy(tip).multiplyScalar(end).applyMatrix4(joint.matrixWorld);
      ember.scale.setScalar(0.468 + 0.483 * level + 0.106 * sin(t * 41));
      ember.material.opacity = alpha * (soft ? 0.417 : 0.731);
      return ember.position;
    };
  }
  function gather(v, p) {
    const g = v.game,
      hero = v.hero;
    if (!hero) return;
    const site = socket(hero);
    if (!site) return;
    const soft = v.feedback === 0;
    const family = new T.Group();
    const arc = flux(family, p, site, soft, hero);
    const marker = p.id === 3 ? chain(g, p) : guide(g, p);
    family.add(marker.mesh);
    family.visible = false;
    // A timed group remains responsible for releasing all GPU resources
    // after cancellation, interrupted targets or a change of equipment.
    v.timed(family, p.style.full + 0.32, () => {
      const open = C.active(g) === p;
      const age = open ? 0 : p.committed && p.committed === g.art.casting.echo ? p.committed.age : 1;
      family.visible = age < 0.18 && v.hero === hero && !g.result;
      if (!family.visible) return;
      const level = open ? C.gather(p) : p.level;
      const alpha = sat(p.age / (p.style.wind * 0.756)) * sat(1 - age / 0.18);
      const glow = arc(level, alpha, age);
      if (v.light && open && !v.flare && level > 0) {
        point.copy(glow).lerp(mid.set(g.h.x, 2.17, g.h.z), 0.364);
        v.light.position.lerp(point, level);
        v.light.color.lerp(v.frostTint.set(p.style.tint), level * 0.831);
        v.light.intensity += (soft ? 3.17 : 6.37) * level;
      }
      marker.mesh.visible = open && (p.age > 0.161 || !!p.point);
      if (marker.mesh.visible) marker.tick(level);
    });
  }
  return { gather, socket };
})();
