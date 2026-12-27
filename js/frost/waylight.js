"use strict";
Art.waylight = (() => {
  const { Form, alloy, lit, halo, T, tau } = Art;
  const { PI, sin, cos, min, max, hypot, exp } = Math;
  const { Strokes } = FrostFX,
    K = FrostKindling;
  const gilt = alloy(0xffcf79),
    copper = alloy(0xc37b3c),
    iron = alloy(0x243148),
    steel = alloy(0x7998ad),
    pearl = alloy(0xc9f5ff),
    silver = alloy(0xecf4e9);
  const pale = [0xfff9ce, 0xe6ffff, 0xfffafd],
    hot = [0xffbe37, 0x5ef7ff, 0xffbe55],
    glass = [0xffd765, 0xff8532, 0x66efff];
  const at = (r, a, y = 0) => [r * sin(a), y, r * cos(a)];
  function group(root, name) {
    const g = new T.Group();
    root.add(g);
    g.name = name;
    return g;
  }
  function unlit(g) {
    g.traverse((o) => (o.castShadow = o.receiveShadow = false));
    return g;
  }
  // Each lantern is modelled around the centre of its blown glass. The
  // eyelet, cage and regional finials turn with the same swinging pivot.
  function lantern(z) {
    const f = new Form(),
      c = lit(glass[z]),
      frame = [gilt, copper, pearl][z];
    const n = [8, 6, 8][z];
    const radius = z === 1 ? 0.277 : 0.224;
    f.turn(
      c,
      0,
      0,
      0,
      [
        [-0.28, 0.061],
        [-0.239, 0.71 * radius],
        [-0.07, radius],
        [0.142, 0.982 * radius],
        [0.249, 0.7 * radius],
        [0.271, 0.001],
      ],
      1,
      n,
    );
    for (const s of [-1, 1]) {
      f.rod(iron, 0, 0.286 * s, 0, radius * 2.26, 0.079, radius * 2.26);
      f.rod(frame, 0, 0.254 * s, 0, radius * 2.19, 0.034, radius * 2.19);
      f.rod(frame, 0, 0.338 * s, 0, radius * 1.62, 0.043, radius * 1.62);
    }
    f.hoop(frame, 0, 0.518, 0, 0.104, 0.023, 0, 0, 0, 16);
    f.rock(frame, 0, -0.412, 0, 0.137, 0.241, 0.137);
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [0.359, 0.249],
        [0.39, 0.226],
        [0.465, 0.079],
        [0.49, 0.044],
      ],
      1,
      n,
    );
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n;
      f.beam(frame, at(radius * 0.91, a, -0.269), at(radius * 1.065, a + 0.096, 0.281), 0.028, 0.036);
      const [x, , u] = at(radius * 1.052, a + 0.046);
      f.rock(frame, x, 0, u, 0.064, 0.117, 0.056, 0, a);
      if (z !== 1) {
        f.beam(frame, [x, 0.019, u], at(radius * 0.933, a + tau / n, 0.24), 0.02);
        f.beam(frame, [x, -0.019, u], at(radius * 0.924, a + tau / n, -0.248), 0.02);
      } else {
        f.box(copper, x, 0.016, u, 0.079, 0.421, 0.058, 0, a, -0.224);
        f.box(gilt, ...at(radius * 1.103, a, 0.03), 0.098, 0.072, 0.071, 0, a);
        for (const s of [-1, 1]) f.rod(iron, ...at(radius * 0.711, a, s * 0.384), 0.061, 0.119, 0.061);
      }
    }
    if (z === 0) {
      for (const s of [-1, 1]) {
        f.sweep(gilt, [
          [s * 0.134, 0.208, 0.02, 0.049],
          [s * 0.278, 0.296, 0.03, 0.047],
          [s * 0.391, 0.483, 0.02, 0.039],
          [s * 0.433, 0.584, -0.039, 0.029],
          [s * 0.413, 0.762, -0.081, 0.003],
        ]);
        for (let j = 0; j < 2; j++) {
          const x = s * (0.296 + 0.104 * j),
            h = 0.342 + 0.142 * j;
          f.sweep(
            gilt,
            [
              [x, h, 0, 0.032],
              [x - s * 0.05, h + 0.099, 0.049, 0.023],
              [x - s * 0.078, h + 0.235, 0.069, 0.001],
            ],
            6,
          );
        }
      }
    }
    if (z === 1) {
      for (const y of [-0.177, 0, 0.177])
        f.hoop(y === 0 ? frame : iron, 0, y, 0, radius + 0.017, 0.021, PI / 2, 0, 0, 12);
      for (const s of [-1, 1]) f.hoop(gilt, s * 0.311, 0.213, 0, 0.088, 0.026);
    }
    if (z === 2) {
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6;
        f.rock(steel, sin(a) * 0.315, cos(a) * 0.37, -0.019, 0.179, 0.387, 0.134, 0, 0, -a);
        f.rock(c, sin(a) * 0.336, cos(a) * 0.39, 0.023, 0.112, 0.259, 0.081, 0, 0, -a);
      }
      f.hoop(silver, 0, 0, 0, 0.379, 0.023);
    }
    f.glow(0, 0.014, 0.048, glass[z], 2.45, 0.84);
    const body = unlit(f.bake());
    body.name = K.names[z];
    return body;
  }
  function awards(view) {
    if (!view.game.s.kindling.best.some(Boolean)) return null;
    const root = group(view.scene, "Returned harbor lights");
    root.position.copy(view.gate.position);
    root.rotation.copy(view.gate.rotation);
    const fixtures = new Form(),
      hinges = [];
    for (const [z, tier] of view.game.s.kindling.best.entries()) {
      if (!tier) continue;
      const x = (z - 1) * 1.803,
        y = z === 1 ? 4.127 : 2.581;
      const bronze = z === 2 ? pearl : copper;
      fixtures.beam(bronze, [x, y - 0.273, 0.446], [x, y, 0.983], 0.067, 0.057);
      fixtures.beam(gilt, [x, y, 0.303], [x, y, 1.064], 0.049, 0.059);
      fixtures.rock(bronze, x, y, 1.062, 0.101, 0.159, 0.113);
      const hinge = group(root, "Hanger");
      hinge.position.set(x, y, 1.012);
      const light = lantern(z);
      light.position.y = -0.632;
      light.scale.setScalar(1.058);
      hinge.add(light);
      const pin = new Form();
      pin.hoop(iron, 0, -0.069, 0, 0.071, 0.018, 0, PI / 2);
      hinge.add(unlit(pin.bake()));
      hinges.push({ hinge, z });
    }
    root.add(unlit(fixtures.bake()));
    return {
      root,hinges,
      step(t) {
        const parent = view.gate.userData.rotor.parent;
        if (parent && root.parent !== parent) parent.add(root);
        for (const { hinge, z } of hinges) {
          hinge.rotation.z = 0.116 * sin(t * 1.839 + z) + 0.029 * cos(t * 4.552 + z * 3);
          hinge.rotation.x = 0.073 * sin(t * 1.074 + z);
          hinge.rotation.y = 0.16 * cos(t * 0.662 + z * 1.027);
        }
      },
    };
  }
  function base(z) {
    const f = new Form();
    if (z === 1) {
      f.turn(
        iron,
        0,
        0,
        0,
        [
          [0.016, 0.82],
          [0.073, 0.82],
          [0.108, 0.786],
          [0.121, 0],
        ],
        1,
        12,
      );
      f.hoop(copper, 0, 0.112, 0, 0.789, 0.031, PI / 2, 0, 0, 12);
      f.rod(steel, 0, 0.116, 0, 1.246, 0.044, 1.246);
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 6;
        f.rod(gilt, ...at(0.691, a, 0.134), 0.076, 0.046, 0.076);
        f.box(iron, ...at(0.435, a, 0.142), 0.135, 0.036, 0.271, 0, a + 0.267);
      }
      f.hoop(lit(0x74f8ff), 0, 0.162, 0, 0.287, 0.023, PI / 2);
    } else if (z === 2) {
      f.rod(iron, 0, 0.061, 0, 1.551, 0.067, 1.551);
      f.hoop(pearl, 0, 0.109, 0, 0.69, 0.039, PI / 2);
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3;
        f.box(lit(0xbbebff), ...at(0.379, a, 0.117), 0.041, 0.021, 0.488, 0, a);
        f.rock(pearl, ...at(0.647, a, 0.132), 0.151, 0.116, 0.366, 0, a);
      }
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4,
          r = 0.19 + 0.069 * sin(i * 1.31);
        f.rock(lit(0xffed7b), ...at(r, a, 0.224 + 0.29 * cos(a * 2.1)), 0.068, 0.142, 0.058, 0, a, 0.652);
      }
    }
    return unlit(f.bake());
  }
  // A clean outside rim is the true edge of contact. The interior motif
  // distinguishes a moving swarm, a weighted valve and the mirror clock.
  function dial(z) {
    const m = new Strokes(),
      c = hot[z],
      s = pale[z];
    m.ring(1, [
      [-0.96, c, 0.212],
      [-0.51, c, 0.088],
      [-0.091, c, 0.242],
      [-0.023, c, 0.586],
      [-0.012, s, 0.988],
      [0.01, s, 1],
      [0.025, c, 0.431],
      [0.132, c, 0],
    ]);
    const n = [5, 12, 6][z];
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      m.ring(
        0.897,
        [
          [-0.014, s, 0.6],
          [0.023, s, 0.83],
        ],
        a + 0.079,
        tau / n - 0.158,
      );
      m.triangle(at(0.991, a - 0.056), at(0.991, a + 0.056), at(z === 2 ? 0.662 : 0.753, a), s, 0.842);
      m.triangle(at(1.006, a - 0.046), at(1.006, a + 0.046), at(1.121, a), c, 0.723);
    }
    const mesh = m.mesh();
    mesh.position.y = 0.124;
    return mesh;
  }
  function arc(z) {
    const m = new Strokes();
    m.ring(
      0.741,
      [
        [-0.036, pale[z], 0.457],
        [-0.027, pale[z], 1],
        [0.017, pale[z], 1],
        [0.041, hot[z], 0.466],
      ],
      -0.001 - PI,
      tau,
    );
    const mesh = m.mesh();
    mesh.position.y = 0.178;
    return mesh;
  }
  // Take one local-space sample of the player's posed geometry. The
  // reflection keeps its weapon and stance even after a mid-fight swap.
  function reflect(hero) {
    const surface = hero.userData.hitSurface;
    if (!surface) return null;
    const m = surface.draw;
    const geometry = new T.BufferGeometry();
    for (const name of ["position", "normal"])
      geometry.setAttribute(name, surface.geom.attributes[name].clone());
    if (surface.geom.index) geometry.setIndex(surface.geom.index.clone());
    const material = new T.ShaderMaterial({
      uniforms: { strength: { value: 1 }, t: { value: 0 } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying float rim,local;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          rim=pow(1.-abs(n.z),2.);
          local=position.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        uniform float t,strength;
        varying float rim,local;
        void main(){
          float band=smoothstep(.946,1.,sin(16.*local-7.*t));
          gl_FragColor=vec4(mix(vec3(.035,.37,.65),vec3(.62,.97,1.),rim+.21*band),
            strength*(.118+.343*rim+.094*band));
          #include <colorspace_fragment>
        }
      `,
    });
    const ghost = new T.Mesh(geometry, material);
    ghost.name = "Mirror of the keeper";
    ghost.rotation.copy(hero.rotation);
    ghost.scale.copy(hero.scale);
    if (m.parent !== hero) ghost.quaternion.copy(m.getWorldQuaternion(new T.Quaternion()));
    return ghost;
  }
  // One dynamic draw carries both the circling sparks and a parabolic
  // answering shot. Point size follows the camera projection in either mode.
  function sparks(root, z) {
    const geo = new T.BufferGeometry(),
      count = 160;
    const a = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("mote", a);
    const mat = new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(hot[z]) }, h: { value: 480 } },
      vertexShader: `
        attribute vec4 mote;
        uniform float h;
        varying float visibility;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(mote.xyz,1.);
          visibility=projectionMatrix[2][3]<0. ? smoothstep(.54,2.06,gl_Position.w) : 1.;
          float size=mote.w*h*projectionMatrix[1][1]/max(.01,gl_Position.w);
          gl_PointSize=max(1.,min(size,72.)*visibility);
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying float visibility;
        void main(){
          vec2 d=2.*gl_PointCoord-1.;
          float a=max(0.,1.-dot(d,d));
          gl_FragColor=vec4(mix(tint,vec3(1.),pow(a,12.)),visibility*(.164*a*a+.813*pow(a,7.)));
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const cloud = new T.Points(geo, mat);
    cloud.name = "Harbor fireflies";
    cloud.frustumCulled = false;
    root.add(cloud);
    return function update(k, view) {
      let i = 0;
      const t = k.age;
      mat.uniforms.h = view.h * Math.min(1.75, view.gl.getPixelRatio());
      for (const [id, p] of k.nodes.entries()) {
        const active = K.target(k) === id;
        if (!active && p.lit < 0) continue;
        const lit = p.lit >= 0 && !active;
        const n = lit ? 8 : z === 0 ? 36 : 21;
        for (let j = 0; j < n; j++) {
          let f = (t * (0.42 + 0.059 * (j % 5)) + j * 0.239) % 1;
          const s = t * (0.926 + 0.013 * j) + j * 8.91;
          let h = 0.053 + 0.943 * f;
          let r = lit ? 0.314 : 1 - f * 0.259;
          if (z === 0) {
            r *= 0.529 + 0.251 * cos(s * 1.826 + t);
            h += 0.431 + 0.373 * sin(j * 0.762 + t * 2.4);
          } else r *= p.r;
          a.setXYZW(i++, p.x + sin(s) * r, h, p.z + cos(s) * r, 0.017 + 0.153 * sin(f * PI));
        }
      }
      const b = k.bolt;
      if (b) {
        const f = min(1, (t - b.born) / b.span);
        for (let j = 0; j < 52; j++) {
          const u = max(0, f - j * 0.012);
          const c = 1 - j / 52,
            w = 0.02 + 0.224 * c;
          a.setXYZW(
            i++,
            b.p.x + (b.e.x - b.p.x) * u + sin(j * 2.13) * w * 0.35,
            0.946 + 0.55 * u + sin(u * PI) * 1.532 + cos(j * 3.3) * w * 0.37,
            b.p.z + (b.e.z - b.p.z) * u + cos(j * 1.23) * w * 0.35,
            w * (j === 0 ? 3 : 1),
          );
        }
      }
      geo.setDrawRange(0, i);
      a.needsUpdate = true;
    };
  }
  // Check the line from the actual eye to the selected body, including
  // panned or rolled portraits. The gold diamond can be closer than the
  // near plane when the orbit goes through a moving cluster of fireflies.
  const aim = new T.Vector3(), local = new T.Vector3();
  function trim(camera, subject, sites, hide, solo = false) {
    const inv = camera.matrixWorldInverse;
    const width = 0.74 * (subject.r || 1);
    const height = 1.41 * (subject.r || 1);
    aim.set(subject.x, subject.y ?? 1.279, subject.z).applyMatrix4(inv);
    const extent = max(0.001, -aim.z);
    // Two support directions of an upright body in the rolled frame.
    const ex = width + Math.abs(inv.elements[4]) * height;
    const ey = width + Math.abs(inv.elements[5]) * height;
    function covers(root, object, radius) {
      local.addVectors(root.position, object.position).applyMatrix4(inv);
      const depth = -local.z;
      if (depth <= -radius || depth > extent + radius * 0.45) return false;
      if (depth < radius + 2.2) return true;
      const fraction = depth / extent;
      return Math.abs(local.x - aim.x * fraction) < radius + ex * fraction &&
        Math.abs(local.y - aim.y * fraction) < radius + ey * fraction;
    }
    for (const { root, fixture, light, ring, progress, pin, aura, swarm } of sites) {
      if (!root.visible) continue;
      if (solo || (pin.visible && covers(root, pin, 0.444))) hide(pin);
      if (solo) {
        hide(ring);
        hide(progress);
      }
      // Ground valves and mirrors stay on the floor. Only the carrier
      // and the orbiting metal housing can cross the sight line.
      if (light.visible && covers(root, light, 0.812 * light.scale.x)) {
        hide(light);
        if (swarm) hide(fixture);
        hide(aura);
      }
    }
  }
  function site(parent, z) {
    const root = group(parent, "Signal");
    const fixture = base(z),
      light = lantern(z),
      ring = dial(z),
      progress = arc(z);
    const arrow = new Form();
    arrow.rock(lit(pale[z]), 0, 0, 0, 0.218, 0.398, 0.216);
    arrow.hoop(gilt, 0, 0, 0, 0.267, 0.033, 0, 0, 0, 4);
    const pin = unlit(arrow.bake());
    const aura = halo(hot[z], 3.397, 0.6);
    root.add(fixture, light, ring, progress, pin, aura);
    function update(k, p, i, t, view) {
      const active = i === K.target(k),
        taken = p.lit >= 0,
        lit = taken && !active;
      const soaring = k.bolt?.i === i;
      root.visible = active || lit;
      if (!root.visible) return;
      root.position.set(p.x, 0, p.z);
      const near = hypot(p.x - view.game.h.x, p.z - view.game.h.z);
      const passed = k.spent > i;
      fixture.position.y = z === 0 ? 0.857 : z === 1 ? -0.086 * (lit ? 1 : k.heat) : 0;
      if (!z) fixture.rotation.y = t * 1.62;
      light.visible = lit || !z;
      const rise = lit ? min(1, (t - p.lit) * 2.47) : 0;
      if (light.visible) {
        const offset = 0.062 * cos(3 * t + i);
        light.position.set(0, 0.882 + offset + rise * 0.218 + (soaring ? 0.17 : 0), 0);
        light.rotation.set(0, t * 0.921 + i * 0.53 + rise * 0.624, 0.129 * cos(t * 2.228 + i));
        light.scale.setScalar(!lit ? 0.73 : passed ? 0.47 : 0.868 + sin(rise * PI) * 0.237);
        if (lit && near < 0.798) light.scale.multiplyScalar(0.42);
      }
      ring.visible = active || !passed;
      ring.scale.setScalar(active ? p.r : 0.674);
      ring.material.opacity = active ? 0.891 + 0.1 * cos(t * 4.012) : 0.278;
      ring.rotation.y = (z ? -1 : 1) * t * 0.159;
      const n = z === 1 ? k.heat : i === 0 && z === 2 && k.wave >= 2 ? k.mirror / K.span(k) : 0;
      progress.visible = n > 0 && k.count !== 2;
      if (progress.visible) {
        progress.scale.setScalar(p.r);
        progress.geometry.setDrawRange(0, Math.floor(96 * n) * 18);
      }
      pin.position.y = 1.669 + 0.134 * sin(t * 3.019);
      pin.visible = active && near > 1.032;
      if (pin.visible) pin.quaternion.copy(view.camera.quaternion);
      aura.position.y = lit ? 1 : 0.222;
      aura.material.opacity = active ? 0.546 + 0.072 * sin(t * 4.07) : passed ? 0.064 : 0.163;
    }
    return { root, fixture, light, ring, progress, pin, aura, swarm: z === 0, update };
  }
  function create(view) {
    const k = view.game.kindling;
    if (!k) return view.game.town ? awards(view) : null;
    const root = group(view.scene, "Seafarers' lights");
    const sites = k.nodes.map(() => site(root, k.zone));
    const fireflies = sparks(root, k.zone);
    let stamp = null,
      mirror = null;
    const suspended = [];
    function restore() {
      for (const object of suspended) object.visible = true;
      suspended.length = 0;
    }
    function hide(object) {
      if (!object.visible) return;
      suspended.push(object);
      object.visible = false;
    }
    return {
      root,
      restore,
      marker(point) {
        const site = sites[k.nodes.indexOf(point)];
        return site?.root.visible && site.pin.visible ? site.pin : null;
      },
      portrait(camera, subject, crop) {
        trim(camera, subject, sites, crop, subject.solo);
        if (subject.solo && mirror) crop(mirror);
      },
      step() {
        restore();
        const t = k.age;
        sites.forEach((part, i) => part.update(k, k.nodes[i], i, t, view));
        if (view.chase) trim(view.camera, view.game.h, sites, hide);
        fireflies(k, view);
        if (k.zone !== 2) return;
        if (stamp !== k.echo) {
          if (mirror) Art.release(mirror);
          stamp = k.echo;
          mirror = stamp && k.mirror > 0 ? reflect(view.hero) : null;
          if (mirror) {
            root.add(mirror);
            mirror.position.set(stamp.x, 0.113, stamp.z);
          }
        }
        if (mirror) {
          const a = hypot(k.echo.x - view.game.h.x, k.echo.z - view.game.h.z);
          mirror.visible = k.mirror > 0 && a > 0.57;
          mirror.material.uniforms.t.value = t;
          mirror.material.uniforms.strength.value = min(1, k.mirror * 2, max(0.08, (a - 0.57) * 1.68));
        }
      },
    };
  }
  function event(view, type, p) {
    const z = view.game.zone;
    if (type === "kindle") {
      const root = new T.Group(),
        m = new Strokes();
      for (const to of p.to || []) {
        const path = [];
        for (let j = 0; j < 21; j++) {
          const u = j / 20;
          path.push([
            p.x + (to.x - p.x) * u,
            0.82 + (to.boss ? 0.662 : 0.09) * u + sin(u * PI) * 0.721,
            p.z + (to.z - p.z) * u,
            0.037 + 0.069 * sin(u * PI),
          ]);
        }
        m.ribbon(path, hot[z], 0.816);
      }
      const flash = m.mesh();
      flash.frustumCulled = false;
      if (p.to?.length) {
        root.add(flash);
        view.timed(root, 0.417, (t) => (flash.material.opacity = (1 - t) ** 2));
      } else Art.release(flash);
      view.pulse(p, hot[z], p.r * 1.36);
    } else if (type === "lightStrike") {
      view.sparks(p, hot[z], 13);
      view.pulse(p, pale[z], 2.38);
    } else if (type === "recallLight") view.pulse(p, hot[z], 1.366);
  }
  const pointer = new T.Vector2(), picker = new T.Raycaster();
  function pick(view, p, x, y) {
    const pin = view.waylight?.marker?.(p);
    if (pin) {
      const a = view.project(p, pin.position.y);
      if (hypot(a[0] - x, a[1] - y) < 17) return true;
      // Up close the moving diamond can extend beyond the usual
      // tolerance. A click on either end should still pick that lamp.
      if (view.chase && a[0] > -1e4) {
        pointer.set(2 * x / view.w - 1, 1 - 2 * y / view.h);
        picker.setFromCamera(pointer, view.camera);
        pin.updateWorldMatrix(true, true);
        if (picker.intersectObject(pin, true).length) return true;
      }
    }
    const b = view.project(p, 0.105);
    return hypot(b[0] - x, b[1] - y) < 14 && !view.combatAt(x, y);
  }
  function awardAt(view,x,y){
    if(!view.game.town||!view.waylight?.hinges)return false;
    const point=new T.Vector3();
    for(const {hinge} of view.waylight.hinges){
      point.set(0,-.625,0);
      hinge.localToWorld(point);
      const [sx,sy]=view.project(point,point.y);
      if(hypot(sx-x,sy-y)<16)return true;
    }
    return false;
  }
  return { lantern, create, event, pick,awardAt };
})();
