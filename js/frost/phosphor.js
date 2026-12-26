"use strict";
// The drowned district uses the same shapes for aim, impact and lingering
// heat. Keep their points in world space even when a body recoils.
FrostFX.phosphor = (() => {
  const { Strokes } = FrostFX;
  const { Form, T, pi, tau, lit, halo, alloy } = Art;
  const { sin, cos, min, max, hypot } = Math;
  const { smooth, cap, sides } = Art.deepfolk;
  const pale = 0xffefc7,
    amber = 0xffb053,
    mint = 0x4affd4,
    ice = 0xceffff;
  // The feather and the ghost flame have distinct silhouettes and trails.
  function bolt(v, p) {
    const light = p.owner.hollow === 1;
    const f = new Form(),
      s = new Strokes();
    const primary = light ? mint : amber,
      core = light ? ice : pale,
      shade = light ? 0x2898fc : 0xe25329;
    const dir = Math.atan2(p.vx, p.vz),
      speed = hypot(p.vx, p.vz);
    const { limit, r } = p.flight;
    const actor = v.units.get(p.owner);
    const tip = actor?.userData.emitter;
    const start = tip
      ? tip.getWorldPosition(new T.Vector3())
      : new T.Vector3(limit.x, light ? 1.17 : 2.81, limit.z);
    // An arm can move beyond the launch disk on the final frame. Bring
    // the head onto the collision path quickly, keeping depth in the wake.
    if (light) {
      f.orb(lit(core), 0, 0, 0.028, 0.205, 0.204, 0.382);
      for (let i = 0; i < 4; i++) {
        const path = [];
        for (let j = 0; j < 9; j++) {
          const u = j / 8,
            a = i * pi * 0.5 + u * 3.814;
          const q = 0.068 + sin(u * pi) * 0.16;
          path.push([sin(a) * q, cos(a) * q, 0.131 - 0.797 * u, 0.005 + 0.044 * sin(u * pi)]);
        }
        f.sweep(lit(i % 2 ? core : primary), path, 5);
        s.ribbon(
          path.map(([x, y, z, w]) => [x, y, z, w * 4.7]),
          shade,
          0.743,
        );
      }
    } else {
      f.sweep(
        lit(core),
        [
          [0, 0, 0.504, 0.002],
          [0, 0, 0.146, 0.075],
          [0, 0, -0.441, 0.026],
          [0, 0, -0.77, 0.003],
        ],
        7,
      );
      for (const d of sides) {
        for (let i = 0; i < 6; i++) {
          const z = 0.255 - i * 0.117;
          const w = d * (0.116 + 0.091 * sin((pi * i) / 6));
          const end = z - 0.296 - 0.173 * (i / 6);
          f.face(lit(i % 2 ? 0xff842c : 0xffb046), [
            [0, 0, z],
            [w * 0.758, 0.062, z - 0.169],
            [w, 0.039, end],
            [0, 0, z - 0.092],
          ]);
          f.sweep(
            alloy(0xf8ce9d),
            [
              [0, 0.009, z, 0.023],
              [w * 0.758, 0.062, z - 0.169, 0.019],
              [w, 0.039, end, 0.001],
            ],
            5,
          );
        }
        s.ribbon(
          [
            [0, 0, 0.412, 0.016],
            [d * 0.147, 0.056, -0.11, 0.208],
            [d * 0.112, 0.007, -0.612, 0.112],
            [d * 0.328, -0.038, -1.69, 0.001],
          ],
          primary,
          0.72,
        );
      }
    }
    s.ribbon(
      [
        [0, 0, 0.197, 0.032],
        [0, 0, 0, 0.338],
        [0, 0, -0.597, 0.212],
        [0, 0, -1.466, 0.002],
      ],
      primary,
      0.976,
    );
    const shaft = s.mesh(),
      heat = halo(primary, 1.943, 0.91);
    shaft.add(f.bake(), heat);
    const footprint = new Strokes();
    footprint.ring(r, [
      [-r, shade, 0.104],
      [-0.119, shade, 0.064],
      [-0.025, primary, 0.491],
      [0, core, 0.617],
      [0.027, shade, 0],
    ]);
    const m = footprint.mesh();
    m.add(shaft);
    m.userData.animate = (t) => {
      const age = (limit.r - p.flight.left) / speed;
      const mix = 1 - smooth(age / 0.178);
      const w = sin(Math.min(1, age / 0.209) * pi);
      m.position.set(p.x, 0.092, p.z);
      shaft.position.set(
        (start.x - p.x) * mix,
        0.849 + mix * (start.y - 0.941) + w * 0.138,
        (start.z - p.z) * mix,
      );
      shaft.rotation.set(
        -0.047 * cos(age * 12),
        dir,
        light ? 10.4 * age : 0.268 + 0.451 * sin(age * 5.178),
        "YXZ",
      );
      shaft.scale.setScalar(0.537 + 0.463 * smooth(age / 0.14));
      heat.scale.setScalar(1.936 + 0.121 * cos(t * 17.12));
      m.material.opacity = 0.616 + 0.178 * sin(5.34 * t);
    };
    return m;
  }

  const C = FrostCatacomb,
    H = FrostHollows;
  // A translucent floor print has its own distance and bearing coordinates.
  // Neither a second animation timer nor a rescaled circle determines when
  // the blade has passed. One material draws all branches of a cast.
  function etching(strokes, coords) {
    const mesh = strokes.mesh(false);
    const g = mesh.geometry;
    g.setAttribute("lane", new T.Float32BufferAttribute(coords, 2));
    g.setAttribute("pigment", g.getAttribute("color"));
    g.deleteAttribute("color");
    mesh.material.dispose();
    mesh.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { focus: { value: 0 }, mode: { value: 0 }, swell: { value: 0 }, phase: { value: 0 } },
      vertexShader: `
         attribute vec2 lane;
         varying vec2 stampXZ;
         attribute vec4 pigment;
         varying vec4 edge;
         varying vec2 axis;
         void main(){
            edge=pigment;
            axis=lane;
            stampXZ=position.xz;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
         }`,
      fragmentShader: FrostFX.cinder + `
         varying vec4 edge;
         varying vec2 axis;
         uniform float focus,swell,mode,phase;
         void main(){
            float a=edge.a;
            float t=mix(axis.x,axis.y,step(1.5,mode));
            float cut=1.-smoothstep(.004,.049,abs(t-focus));
            float flash=smoothstep(.712,1.,focus);
            float f=.71+.262*swell+.23*flash;
            vec3 color=edge.rgb*(f+.241*flash);
            if(mode>.5){
               a*=smoothstep(-.121,-.012,t-focus);
               cut=1.-smoothstep(.008,.092,abs(t-focus));
               color+=vec3(.311,.119,.008);
            }else{
               float wave=pow(max(0.,cos(12.73*t-phase)),9.);
               a+=.074*wave*step(.051,a);
            }
            color=mix(color,vec3(1.,.727,.311),cut*.78);
            a=clamp(a*(.947+.149*swell)+cut*.297*step(.045,a),0.,1.);
            gl_FragColor=bankedGlow(color,a,max(edge.a,cut*.83));
            #include <colorspace_fragment>
         }`,
    });
    mesh.renderOrder = 3;
    return mesh;
  }
  function reach(map, p, angle, length) {
    const vx = sin(angle),
      vz = cos(angle);
    const n = Math.ceil(length / 0.102);
    for (let i = 1; i <= n; i++) {
      const s = (i * length) / n;
      if (!C.inside(map, p.x + s * vx, p.z + s * vz, 0.063)) return ((i - 1) * length) / n;
    }
    return length;
  }
  function floor(map, o) {
    const stamp = new Strokes(),
      coords = [];
    const field = !o.marks;
    const marks = field ? [o] : o.marks;
    const severe = field || o.id === 4 || o.id === 6 || o.id === 7;
    const hue = severe ? 0xff521d : 0xee3c35;
    const tone = severe ? 0xb4290e : 0x981728;
    const edge = severe ? 0xffb433 : 0xfd7139;
    const stain = marks.length > 7 ? 0.153 : 0.211;
    function lane(m) {
      if (!m.length) return;
      const len = m.length,
        r = m.r,
        s = sin(m.angle),
        c = cos(m.angle);
      const point = (x, z) => [m.x + c * x + s * z, 0.103, m.z + c * z - s * x];
      const a = min(r * 0.161, 0.092);
      for (const d of sides) {
        stamp.band(
          9,
          [
            [0, tone, stain],
            [r * 0.721, hue, 0.191],
            [r - 0.121, hue, 0.421],
            [r - 0.063, edge, 0.624],
            [r - 0.029, pale, 0.93],
            [r, hue, 0.916],
          ],
          (u, w) => {
            coords.push(u, 0);
            return point(w * d, len * u);
          },
        );
        const n = Math.max(1, Math.floor(len / 1.276));
        for (let j = 0; j < n; j++) {
          const t = (j + 0.475) / n,
            z = t * len;
          const skip = o.id === 0 && j % 2;
          const w = r * (skip ? 0.274 : 0.574);
          stamp.triangle(
            point(0, z + a * 2),
            point(d * w, z - 0.193),
            point(0, z - 0.026),
            skip ? edge : pale,
            0.449,
          );
          coords.push(t, 0, t, 0, t, 0);
        }
      }
      stamp.band(
        4,
        [
          [-0.216, hue, 0],
          [-0.073, edge, 0.51],
          [-0.033, pale, 0.91],
          [0, hue, 0.851],
        ],
        (u, w) => {
          coords.push(1, 0);
          return point((u * 2 - 1) * r, max(0, len + w));
        },
      );
    }
    function halo(m) {
      const start = m.shape === "arc" ? m.angle - m.span : 0,
        arc = m.shape === "arc" ? (m.extent ?? 2 * m.span) : tau;
      const r = m.r,
        inner = m.inner || 0;
      const n = Math.max(42, Math.ceil(arc * r * 3.78));
      const stops = [];
      for (let i = 0; i <= n; i++) stops.push(reach(map, m, start + (arc * i) / n, r));
      // Preserve true boundary thickness in world metres even for
      // a fourteen-metre eye of a storm or a one-metre steam vent.
      const t = max(0.63, 1 - 0.329 / (r - inner));
      const steps = inner
        ? [
            [0, mint, 0.99],
            [0.012, ice, 0.948],
            [0.034, hue, 0.531],
            [0.181, tone, stain],
          ]
        : [[0, tone, stain]];
      steps.push(
        [t, hue, stain * 0.71],
        [1 - 0.152 / (r - inner), hue, 0.391],
        [1 - 0.082 / (r - inner), edge, 0.611],
        [1 - 0.052 / (r - inner), pale, 0.977],
        [1 - 0.019 / (r - inner), edge, 0.956],
        [1, hue, 0.917],
      );
      stamp.band(n, steps, (u, w, i) => {
        const stop = max(inner, stops[i]),
          d = inner + w * (stop - inner),
          angle = start + u * arc;
        coords.push((d - inner) / (r - inner), u);
        return [m.x + d * sin(angle), 0.103, m.z + d * cos(angle)];
      });
      if (m.shape === "arc")
        for (const d of sides) {
          const yaw = d === -1 ? start : start + arc,
            limit = reach(map, m, yaw, r);
          stamp.band(
            8,
            [
              [-0.176, hue, 0.078],
              [-0.079, edge, 0.641],
              [-0.026, pale, 0.861],
              [0, hue, 0.796],
            ],
            (u, w) => {
              coords.push(u, d === 1 ? 1 : 0);
              return [
                m.x + limit * u * sin(yaw) + cos(yaw) * w * d,
                0.104,
                m.z + limit * u * cos(yaw) - sin(yaw) * w * d,
              ];
            },
          );
        }
    }
    for (const m of marks) m.shape === "ray" ? lane(m) : halo(m);
    if (!field)
      for (const flight of o.flights) {
        const { angle: a, limit: m, r } = flight;
        const h = reach(map, m, a, m.r);
        // Individual lanes are marked through the fan. The narrow part
        // near the source tapers so the whole salvo remains readable.
        stamp.band(
          8,
          [
            [-r, hue, 0],
            [-r * 0.346, edge, 0.147],
            [-0.039, pale, 0.713],
            [0.039, pale, 0.713],
            [r * 0.346, edge, 0.147],
            [r, hue, 0],
          ],
          (u, w) => {
            const off = w * smooth(u * 6);
            coords.push(u, 0);
            return [m.x + sin(a) * u * h + cos(a) * off, 0.106, m.z + cos(a) * u * h - sin(a) * off];
          },
        );
      }
    const mesh = etching(stamp, coords);
    const info = mesh.material.uniforms;
    const hammer = o.id === 4 ? FrostFX.discharge.prepare(o) : null;
    if (hammer) mesh.add(hammer);
    mesh.userData.advance = (v) => {
      hammer?.userData.advance();
      const e = o.source;
      const sweep = e?.sweep?.o === o;
      const rush = e?.rush?.o === o;
      info.phase.value = v.t * 7.184;
      info.swell.value = 0.5 + 0.5 * sin(v.t * 17.74);
      info.mode.value = sweep ? 2 : rush ? 1 : 0;
      info.focus.value = sweep
        ? (H.blade(marks[0], o.progress) - marks[0].angle + marks[0].span) /
          max(0.001, marks[0].extent ?? 2 * marks[0].span)
        : rush
          ? e.rush.cover
          : cap(1 - o.t / o.max);
    };
    return mesh;
  }
  function step(v) {
    const g = v.game,
      saved = v.barrage,
      active = new Set();
    const see = (o) => {
      active.add(o);
      if (!saved.has(o)) {
        const mesh = floor(g.delve.map, o);
        saved.set(o, mesh);
        v.scene.add(mesh);
      }
      saved.get(o).userData.advance(v);
    };
    if (!g.result) {
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        const attack = e.order || e.rush?.o || e.sweep?.o;
        if (attack) see(attack);
      }
      for (const trap of g.delve.fields) see(trap);
    }
    for (const [k, m] of saved)
      if (!active.has(k)) {
        Art.release(m);
        saved.delete(k);
      }
  }
  return { bolt, step, reach };
})();
