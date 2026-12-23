"use strict";
// Forks share the model's chosen contacts. No random arc can deal damage.
// Both ends are read after posing so a recoiling foe can carry the current.
FrostFX.thunder = (() => {
  const { T, tau, random } = Art;
  const { min, max, sin, cos, hypot } = Math;
  const V = () => new T.Vector3();
  const probe = V(),
    near = V();
  function origin(view, actor, to) {
    const d = actor.userData,
      joint = d.hilt;
    if (!joint || !d.hitSurface) return;
    joint.updateWorldMatrix(true, false);
    const local = V();
    let best = -Infinity;
    const dx = to.x - view.game.h.x,
      dz = to.z - view.game.h.z;
    const distance = max(0.01, hypot(dx, dz));
    for (const part of d.hitSurface.parts) {
      if (part.joint !== joint) continue;
      for (let k = 0; k < part.p.length; k += 3) {
        probe.fromArray(part.p, k).applyMatrix4(joint.matrixWorld);
        const align = ((probe.x - actor.position.x) * dx + (probe.z - actor.position.z) * dz) / distance;
        const score = 0.513 * probe.y + 0.686 * align;
        if (score > best) {
          best = score;
          local.fromArray(part.p, k);
        }
      }
    }
    if (Number.isFinite(best)) return { joint, local };
  }
  function socket(view, e, other) {
    const g = view.game,
      m = e === g.h ? view.hero : view.units.get(e);
    const [radius, mass, chest, cap] = FrostPhysics.profile(g, e);
    const a = Math.atan2(other.x - e.x, other.z - e.z);
    const fallback = V().set(e.x, e.kind == null && e !== g.h ? 0.932 : chest, e.z);
    if (!m?.userData.hitSurface) return { fixed: fallback };
    if (e === g.h) {
      const tip = origin(view, m, other);
      if (tip) return tip;
    }
    // Prefer a facet facing the incoming contact. An electrical branch
    // must never change the selected facet of a simultaneous blade hit.
    const x = e.x + sin(a) * radius * 0.866,
      z = e.z + cos(a) * radius * 0.866;
    const face = FrostFX.surface.find(
      m,
      { x, y: chest + (cap - chest) * 0.43, z, normal: a, vertical: 0, mass },
      null,
      false,
    );
    if (face) return { joint: face.joint, local: face.local };
    return { joint: m, local: m.worldToLocal(fallback) };
  }
  function sample(p, out) {
    if (p.fixed) return out.copy(p.fixed);
    p.joint.updateWorldMatrix(true, false);
    return out.copy(p.local).applyMatrix4(p.joint.matrixWorld);
  }
  // Each row owns two vertices per point. Recompute the camera-facing
  // width in the vertex program for the tactical, chase and still lenses.
  function channel(power, fast, length) {
    const paths = [],
      vertices = [],
      tangent = [],
      side = [],
      indices = [];
    function add(steps, width, fade = 0) {
      const start = vertices.length / 3,
        points = [];
      for (let i = 0; i <= steps; i++) {
        const index = start + i * 2;
        points.push(V());
        for (const d of [-1, 1]) {
          vertices.push(0, 0, 0);
          tangent.push(0, 0, 0);
          side.push(d, width * (1 - (fade * i) / steps), i / steps);
        }
        if (i) indices.push(index - 2, index - 1, index, index - 1, index + 1, index);
      }
      paths.push({ start, points, steps });
    }
    const count = min(115, max(14, Math.ceil(length * (fast ? 4.36 : 7.63))));
    add(count, power ? 0.162 : 0.133);
    add(count, 0.041, 0.19);
    const branches = fast ? 3 : min(10, 4 + Math.round(length * 0.91));
    for (let i = 0; i < branches; i++) add(6, 0.058, 0.975);
    if (power) {
      add(14, 0.064, 0.45);
      for (let i = 0; i < (fast ? 2 : 5); i++) add(6, 0.052, 0.963);
    }
    const geo = new T.BufferGeometry();
    const pos = new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage);
    const along = new T.Float32BufferAttribute(tangent, 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("along", along);
    geo.setAttribute("ray", new T.Float32BufferAttribute(side, 3));
    geo.setIndex(indices);
    const mat = new T.ShaderMaterial({
      uniforms: {
        brightness: { value: 1 },
        core: { value: new T.Color(power ? 0x7afffa : 0xebc4ff) },
        surge: { value: new T.Color(power ? 0x386cff : 0x9b38ff) },
      },
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        attribute vec3 along,ray;
        varying vec2 key;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          vec3 t=mat3(modelViewMatrix)*along;
          vec2 n=vec2(-t.y,t.x);
          n=length(n)>.0001?normalize(n):vec2(1.,0.);
          p.xy+=n*ray.x*ray.y*.54;
          gl_Position=projectionMatrix*p;
          key=ray.xz;
        }`,
      fragmentShader: `
        varying vec2 key;
        uniform float brightness;
        uniform vec3 core,surge;
        void main(){
          float w=abs(key.x);
          float f=max(.052,fwidth(key.x)*.673);
          float centre=(1.-smoothstep(.094,.14+f,w))*min(1.,.592/f);
          float edge=max(0.,1.-w);
          vec3 tint=mix(surge,core*1.58,centre);
          float alpha=brightness*(centre*.96+edge*edge*.652);
          gl_FragColor=vec4(tint,clamp(alpha,.0,.99));
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.name = "Conduction";
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.renderOrder = 8;
    function commit() {
      for (const { start, points, steps } of paths) {
        for (let i = 0; i <= steps; i++) {
          const p = points[i],
            k = start + 2 * i;
          near.subVectors(points[min(steps, i + 1)], points[max(0, i - 1)]);
          for (let j = k; j <= k + 1; j++) {
            pos.setXYZ(j, p.x, p.y, p.z);
            along.setXYZ(j, near.x, near.y, near.z);
          }
        }
      }
      pos.needsUpdate = along.needsUpdate = true;
    }
    return { mesh, paths, branches, commit };
  }
  const start = V(),
    end = V(),
    base = V(),
    dir = V(),
    across = V(),
    up = V(),
    temp = V();
  function bolt(view, event) {
    const rebound = event.rebound && FrostFX.surface.clashes.get(event.rebound);
    const { a, b } = event,
      g = view.game;
    const hot = event.power ?? (b.kind != null ? FrostTemper.current(g, b) : 0);
    const from = rebound ? { fixed: V().copy(rebound) } : socket(view, a, b);
    const to = socket(view, b, a);
    const limited = FrostPhysics.training(g) || !!g.delve || !!g.trail;
    const fast = view.quality === "fast";
    const length = Frost.distance(a, b);
    const { mesh, paths, branches, commit } = channel(hot, fast, length);
    const muted = view.feedback === 0;
    const seed = 35468 + Math.floor((g.time * 1.183 + b.x * 137.1 + b.z * 213.21) * 1511);
    const rand = random(seed);
    const forks = paths.map((path, i) => ({
      ratio: min(0.958, 0.127 + (0.743 * (i + rand() - 2)) / branches),
      spin: rand() * tau,
      size: 0.28 + rand() * 0.63,
      noise: Array.from({ length: path.points.length }, () => rand() * tau),
    }));
    const light = Art.halo(hot ? 0x71deff : 0xbd66ff, hot ? 1.87 : 1.585, 0.66);
    mesh.add(light);
    function fit(p, anchor) {
      p.y = max(0.061, p.y);
      if (limited && !g.combatFloor(p.x, p.z)) {
        p.x = anchor.x;
        p.z = anchor.z;
      }
    }
    function tick(u) {
      sample(from, start);
      sample(to, end);
      dir.subVectors(end, start).normalize();
      across.set(dir.z, 0, -dir.x);
      if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
      across.normalize();
      up.crossVectors(dir, across);
      const t = muted ? u * 2.341 : u * 9.117;
      const size = min(1.23, 0.389 + 0.153 * length) * (limited ? 0.61 : 1);
      function draw(k, left, right, spread) {
        const { steps, points } = paths[k];
        const noise = forks[k].noise;
        points[0].copy(left);
        points[steps].copy(right);
        for (let i = 1; i < steps; i++) {
          const f = i / steps;
          const w = spread * Math.pow(sin(f * Math.PI), 0.613);
          const m = noise[i];
          const offset = 0.51 * sin(m + t) + 0.46 * cos(f * 13.2 + sin(t * 0.793) + k);
          const lift = 0.68 * cos(m - t * 0.791) + 0.65 * sin(f * 17.13 + t * 0.965);
          base.lerpVectors(left, right, f);
          const p = points[i]
            .copy(base)
            .addScaledVector(across, w * offset)
            .addScaledVector(up, w * lift);
          fit(p, base);
        }
      }
      draw(0, start, end, 0.281 * size);
      draw(1, start, end, 0.414 * size);
      const trunk = paths[0];
      for (let i = 0; i < branches; i++) {
        const k = i + 2,
          q = forks[k];
        const anchor = trunk.points[Math.round(trunk.steps * q.ratio)];
        const f = q.size * size;
        temp
          .copy(anchor)
          .addScaledVector(dir, 0.421 * f)
          .addScaledVector(across, f * sin(q.spin))
          .addScaledVector(up, f * cos(q.spin));
        fit(temp, anchor);
        draw(k, anchor, temp, 0.164 * f);
      }
      if (hot) {
        const foot = branches + 2;
        const land = V().set(b.x, 0.074, b.z);
        draw(foot, end, land, 0.19);
        for (let k = foot + 1; k < paths.length; k++) {
          const q = forks[k];
          temp.set(land.x + q.size * sin(q.spin) * 1.68, 0.087, land.z + q.size * cos(q.spin) * 1.68);
          fit(temp, land);
          draw(k, land, temp, 0.147);
        }
      }
      commit();
      const shine = (1 - u * u) * (muted ? 0.692 : 0.832 + 0.124 * cos(u * 27.41) + 0.073 * sin(u * 9.3));
      mesh.material.uniforms.brightness.value = shine;
      light.position.copy(end);
      light.material.opacity = shine * 0.643;
    }
    tick(0);
    view.looseSound?.("arc", b.x, b.z, hot ? 1.3 : 1, hot ? 1.141 : 0.897);
    view.timed(mesh, hot ? 0.453 : 0.378, tick);
  }
  return { bolt, sample, socket, channel };
})();
