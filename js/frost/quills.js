"use strict";
// Ice cut into individual vanes. +Z points along the shaft. The tip,
// rather than the halo or tail, reaches the leading collision radius.
FrostFX.quills = (() => {
  const { T, pi, tau, Form, lit } = Art;
  const { min, max, abs, sin, cos, atan2, hypot, exp } = Math;
  const { Strokes } = FrostFX;
  const P = FrostPlume;
  const ease = (x) => {
    const k = max(0, min(1, x));
    return k * k * (3 - 2 * k);
  };
  const cyan = 0x79f4ff,
    white = 0xedffff,
    amber = 0xffcf73;
  function crystal(back = false, ally = false) {
    const f = new Form();
    const light = lit(ally ? 0x86d4c5 : white),
      dark = lit(back ? 0x9b493c : ally ? 0x126d79 : 0x265aa8),
      rim = lit(back ? amber : ally ? 0x50e9ad : cyan);
    f.sweep(
      light,
      [
        [0, 0.033, -0.928, 0.003],
        [0, 0, -0.461, 0.032],
        [0, 0, -0.133, 0.049],
        [0, 0, 0.031, 0.062],
        [0, 0, P.radius, 0.001],
      ],
      6,
    );
    for (const d of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const k = i / 10;
        const width = 0.058 + 0.122 * sin(pi * k);
        const z = 0.069 - k * 0.671;
        const tip = z - 0.157 - 0.189 * sin(pi * k);
        const h = 0.041 * (k - 0.29);
        const a = [0, -0.008, z],
          b = [d * width, h, tip];
        const c = [d * width * 0.49, h + 0.022, (z + tip) * 0.5 - 0.089];
        const e = [0, 0.009, z - 0.122];
        const shard = i % 3 ? rim : light;
        f.face(shard, [a, b, c]);
        f.face(dark, [c, b, a]);
        f.face(dark, [a, c, e]);
        f.face(shard, [e, c, a]);
        if ((i & 1) === 1)
          f.sweep(
            light,
            [
              [0, 0.016, z, 0.016],
              [d * width * 0.54, h + 0.022, (z + tip) * 0.5, 0.011],
              [d * width, h, tip, 0.001],
            ],
            4,
          );
      }
      f.sweep(
        rim,
        [
          [0, 0, P.radius - 0.023, 0.004],
          [0.077 * d, 0.006, -0.027, 0.035],
          [0.024 * d, 0.025, -0.272, 0.013],
          [0, 0.025, -0.725, 0.002],
        ],
        5,
      );
    }
    return f.bake();
  }
  function wake(back, ally = false) {
    const s = new Strokes();
    const hue = back ? amber : ally ? 0x68ffd1 : cyan;
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3;
      const points = [];
      for (let i = 0; i <= 12; i++) {
        const f = i / 12,
          theta = a - f * 1.753,
          r = 0.098 + 0.049 * sin(f * pi);
        points.push([sin(theta) * r, cos(theta) * r, -0.164 - 1.41 * f, 0.064 * (1 - f * f) + 0.002]);
      }
      s.ribbon(points, hue, ally ? 0.246 : 0.476);
    }
    s.ribbon(
      [
        [0, 0, 0.099, 0.135],
        [0, 0, -0.532, 0.192],
        [0, 0, -1.768, 0.003],
      ],
      hue,
      ally ? 0.312 : 0.574,
    );
    return s.mesh();
  }
  const stops = new WeakMap();
  function projectile(p) {
    const g = new T.Group(),
      q = p.plume;
    const spin = new T.Group();
    const mark = new Strokes();
    mark.band(
      46,
      [
        [-0.21, cyan, 0],
        [-0.058, cyan, 0.165],
        [-0.018, cyan, 0.59],
        [0, white, 0.831],
        [0.032, cyan, 0],
      ],
      (k, w) => [sin(k * tau) * (p.flight.r + w), 0, cos(k * tau) * (p.flight.r + w)],
    );
    const ground = mark.mesh();
    const shaft = crystal(false, q.ally),
      trail = wake(false, q.ally),
      halo = Art.halo(q.ally ? 0x2ef5b9 : 0x2aa5ff, 0.983, q.ally ? 0.351 : 0.719);
    if (q.ally) {
      shaft.scale.set(0.665, 0.665, 1);
      trail.scale.set(0.612, 0.612, 0.7);
      halo.scale.multiplyScalar(0.463);
      ground.visible = false;
    }
    spin.add(shaft, trail, halo);
    g.add(ground, spin);
    let returned = false,
      streak;
    const axis = new T.Vector3(),
      travel = new T.Vector3();
    g.userData.pin = spin;
    g.userData.animate = () => {
      if (q.outbound && !returned) {
        returned = true;
        shaft.visible = trail.visible = halo.visible = ground.visible = false;
        streak = wake(true);
        spin.add(crystal(true), streak, Art.halo(amber, 1.16, 0.784));
      }
      const pitch = -atan2(P.slope(q), hypot(p.vx, p.vz));
      spin.rotation.set(
        pitch,
        atan2(p.vx, p.vz),
        q.age * 4.386 + (q.ally ? (q.i - 2) * 0.709 : (q.i - 1) * 0.641),
        "YXZ",
      );
      ground.position.y = 0.104 - p.y;
      if (!returned) trail.scale.z = 0.36 + 0.64 * ease(q.age / 0.155);
      else {
        // The shaft reverses at the shield. Reveal only as much of the
        // golden shaft and its afterimage as has cleared the contact.
        const root = stops.get(q.catch) ?? q.origin;
        spin.position
          .copy(root)
          .sub(q.origin)
          .multiplyScalar(1 - ease(q.age / 0.153));
        axis.set(0, 0, 1).applyQuaternion(spin.quaternion);
        const length = max(0, travel.copy(p).add(spin.position).sub(root).dot(axis));
        const scale = min(1, length / 0.957);
        spin.visible = scale > 0.001;
        spin.scale.setScalar(max(scale, 0.001));
        streak.scale.z = min(1, length / (1.804 * max(0.001, scale)));
      }
    };
    g.userData.animate();
    return g;
  }
  // Follow the two wrist crystals and the bill as the bird draws up.
  // Finish at the three locked launch sockets, even on a turning target.
  function cock(view, e, p) {
    const g = new T.Group(),
      wings = p.flights.map(({ a, length }, i) => {
        const m = crystal();
        const s = P.socket(i, length);
        const x = p.x + sin(p.angle + a) * s.d,
          z = p.z + cos(p.angle + a) * s.d;
        g.add(m);
        return { m, x, y: s.y, z, a: p.angle + a, i };
      });
    g.userData.drawFeathers = p;
    const toward = new T.Vector3();
    function tick() {
      g.visible = e.hunt === p && !p.fired && e.hp > 0;
      if (!g.visible) return;
      const u = FrostWild.charge(p);
      const actor = view.units?.get(e);
      const pins = actor?.userData.pinion;
      const k = ease((u - 0.387) / 0.613);
      for (const { m, x, y, z, a, i } of wings) {
        const socket = pins?.[i];
        if (socket) {
          if (i === 1) m.position.set(0, -0.126, 0.538);
          else m.position.set(0, 0.057, 0.034);
          socket.localToWorld(m.position);
        } else m.position.set(x, y, z);
        m.position.lerp(toward.set(x, y, z), k);
        m.position.y += sin(pi * k) * (i === 1 ? 0.046 : 0.202);
        const trace = -atan2(P.slope(P.curve(i)), P.speed);
        m.rotation.set((1 - k) * -0.519 + k * trace, a, (i - 1) * (0.641 + (1 - k) * 0.947), "YXZ");
        m.scale.setScalar(0.007 + 0.993 * ease((u - 0.089) / 0.784));
      }
    }
    view.timed(g, p.max + 0.215, tick);
    tick();
  }
  // Each wrist sends two feathers, the bill one. Interpolate from
  // the actual joints to the *current* world sockets, even when the
  // owl retargets during the draw.
  function gather(view, pet) {
    const cast = pet.craft;
    const group = new T.Group();
    const feathers = FrostPartners.featherAngles.map((_, i) => {
      const blade = crystal(false, true);
      group.add(blade);
      return { blade, i };
    });
    const goal = new T.Vector3();
    group.userData.fan = cast;
    function update() {
      group.visible = pet.craft === cast && !cast.released && view.game.pet === pet;
      if (!group.visible) return;
      const pins = view.companion?.rig.userData.pinion;
      const u = FrostWild.charge(cast);
      for (const { blade, i } of feathers) {
        const slot = i < 2 ? 0 : i === 2 ? 1 : 2;
        const outer = i === 0 || i === 4;
        const q = FrostPartners.socket(pet, i, view.game);
        const grip = pins?.[slot];
        if (grip) {
          if (slot === 1) blade.position.set(0, -0.126, 0.538);
          else
            blade.position.set(
              (i < 2 ? -1 : 1) * (outer ? 0.246 : 0.028),
              outer ? 0.082 : 0.021,
              outer ? -0.056 : 0.084,
            );
          grip.localToWorld(blade.position);
        } else blade.position.copy(q);
        const begin = outer ? 0.129 : 0.294;
        const t = ease((u - begin) / (1 - begin));
        blade.position.lerp(goal.copy(q), t);
        blade.position.y += sin(pi * t) * (outer ? 0.151 : 0.047);
        const slope = -atan2(P.slope(q.plume), FrostPartners.featherSpeed);
        blade.rotation.set(-0.514 * (1 - t) + slope * t, q.yaw, (i - 2) * (0.709 + (1 - t) * 0.615), "YXZ");
        const scale = 0.003 + 0.997 * ease((u - 0.043) / 0.882);
        blade.scale.set(scale * 0.665, scale * 0.665, scale);
      }
    }
    view.timed(group, cast.max + 0.188, update);
    update();
  }
  // Fragments use the same facet normal, material, floor and wall
  // restitution as hot chips. Each stop uses one small instance buffer.
  function shards(view, mark, point = mark, material = "ice", retained = false) {
    if (view.feedback === 0) return;
    const fast = view.quality === "fast",
      count = retained ? (fast ? 3 : 6) : fast ? 7 : 14;
    const gold = mark.outbound;
    const tints = gold
      ? [0xffb653, 0xffffdb, 0xf38639]
      : mark.ally
        ? [0x80ffcb, 0xf0fff9, 0x3dd4e1]
        : [0x8feafa, 0xedffff, 0x3792ef];
    const materialKey = material === "ice" ? "crystal" : material;
    const life = retained ? 0.47 : 0.73;
    const geom = new T.OctahedronGeometry(1, 0);
    const mat = new T.MeshPhongMaterial({
      color: 0xffffff,
      emissive: gold ? 0x61310e : 0x103356,
      specular: 0xc4ffff,
      shininess: 65,
      flatShading: true,
    });
    const mesh = new T.InstancedMesh(geom, mat, count);
    mesh.frustumCulled = false;
    mesh.userData.iceShards = true;
    const dummy = new T.Object3D(),
      sample = {};
    const dir = atan2(-mark.vx, -mark.vz);
    const parts = [];
    const hard = FrostPhysics.surfaces[materialKey][0] > 0.2;
    for (let i = 0; i < count; i++) {
      const a = dir + i * 2.39996,
        u = (i * 0.618034) % 1,
        s = (hard ? 2.26 : 1.05) * (0.32 + 0.91 * u);
      const v = FrostSparks.scatter(
        {
          dx: sin(a) * s + mark.vx * 0.327,
          dy: 0.68 + 1.61 * u + mark.vy * 0.136,
          dz: cos(a) * s + mark.vz * 0.327,
        },
        point,
        materialKey,
      );
      const path = FrostSparks.trace(view.game, point, v, life, true);
      parts.push({ a, path, w: 0.012 + 0.019 * u, l: 0.039 + 0.108 * (1 - u) });
      mesh.setColorAt(i, new T.Color(tints[i % 3]));
    }
    function update(t) {
      const age = max(0, t) * life;
      for (let i = 0; i < count; i++) {
        const { a, path, w, l } = parts[i];
        FrostSparks.sample(path, age, sample);
        const u = min(1, (1 - t) * 4.74);
        const v = min(1, max(0, (sample.y - 0.014) / l));
        const spin = a + age * (18 + (i % 4) * 5);
        dummy.rotation.set(v * sin(spin) * 1.12, a + age * 7.67, spin * 0.76, "YXZ");
        dummy.scale.set(w * u, w * 0.738 * u, l * u);
        dummy.position.set(
          sample.x,
          max(sample.y, w * u + 0.003, l * u * abs(sin(dummy.rotation.x))),
          sample.z,
        );
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    view.timed(mesh, life, update);
    update(0);
  }
  function stop(view, mark, point, actor, spot, deflect = false) {
    if (!mark) return;
    stops.set(mark, { x: point.x, y: point.y, z: point.z });
    if (deflect) return;
    const soft = FrostPhysics.surfaces[point.material][0] < 0.2;
    shards(view, mark, point, point.material, soft);
    if (!spot || view.feedback === 0) return;
    const g = new T.Group(),
      blade = crystal(mark.outbound, mark.ally);
    // Hold the shaft in the struck joint briefly. The feather pulls out
    // of mail and shatters sooner than it does against hide or leather.
    g.userData.fixedTo = actor;
    g.userData.plumeMark = mark;
    const axis = new T.Vector3(mark.vx, mark.vy, mark.vz).normalize();
    const anchor = spot.joint;
    const rot = anchor.getWorldQuaternion(new T.Quaternion()).invert();
    const rest = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis.applyQuaternion(rot));
    g.matrixAutoUpdate = false;
    g.add(blade);
    const life = soft ? 0.581 : 0.136;
    const toe = new T.Vector3();
    function update(t) {
      g.visible = !!actor.parent && actor.visible;
      if (!g.visible) return;
      const age = t * life;
      g.matrix.copy(anchor.matrixWorld);
      g.matrixWorldNeedsUpdate = true;
      blade.quaternion.copy(rest);
      blade.rotateX(0.214 * sin(age * 61) * exp(-age * 9.9));
      // Penetrating feathers leave a splinter on each new victim.
      const s = (mark.ally ? 0.387 : 1) * (soft ? 1 - ease((t - 0.66) / 0.34) : 1 - ease((t - 0.14) / 0.86));
      const width = mark.ally ? 0.665 * s : s;
      blade.scale.set(width, width, s);
      toe.set(0, 0, P.radius * s).applyQuaternion(blade.quaternion);
      blade.position.copy(spot.local).sub(toe);
    }
    view.timed(g, life, update);
    update(0);
  }
  const altitude = (mark) => stops.get(mark)?.y ?? mark.y;
  return { cock, gather, projectile, stop, shards, altitude, seated: (mark) => stops.has(mark) };
})();
