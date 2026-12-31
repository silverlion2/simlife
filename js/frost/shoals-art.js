"use strict";
// Fishing in world metres. A school shares one articulated instance draw;
// the surface wakes, float tether and droplets share a dynamic ribbon.
Art.shoals = (() => {
  const { T, Form, tau, pi, alloy, lit } = Art,
    S = FrostShoals;
  const { sin, cos, min, max, abs, hypot, atan2 } = Math;
  const sea = -0.4;
  const V = () => new T.Vector3();
  const sides = [-1, 1];
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (t) => min(1, max(0, t));
  const ease = (t) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };
  const smooth = (a, b, x) => ease((x - a) / (b - a));
  const { coats } = S;
  function form(id, material) {
    const f = new Form(),
      paint = (tint) => ({ material, tint });
    const [back, flank, belly, fin, stripe, h, w] = coats[id],
      rare = id === 6;
    const top = new T.Color(back),
      side = new T.Color(flank),
      under = new T.Color(belly),
      band = new T.Color(stripe);
    const body = f.start(paint(flank));
    const count = 14;
    const outline = [
      [-0.39, 0.011, 0.03],
      [-0.317, 0.021, 0.177],
      [-0.271, 0.009, 0.251],
      [-0.184, 0.005, 0.47],
      [-0.088, 0.006, 0.647],
      [0.029, 0.012, 0.861],
      [0.12, 0.019, 0.982],
      [0.222, 0.016, 1],
      [0.309, 0.009, 0.936],
      [0.376, 0.002, 0.778],
      [0.431, -0.009, 0.523],
      [0.487, -0.015, 0.216],
      [0.5, -0.014, 0.019],
    ];
    const c = new T.Color(),
      axis = V();
    for (let i = 0; i < outline.length; i++) {
      const [z, y, r] = outline[i],
        start = body.p.length / 3;
      const prev = outline[max(0, i - 1)],
        next = outline[min(i + 1, outline.length - 1)];
      const slope = ((prev[2] - next[2]) * h) / (next[0] - prev[0]);
      for (let j = 0; j < count; j++) {
        const a = (tau * j) / count,
          v = sin(a),
          u = cos(a);
        const mark = smooth(0.068, 0.004, abs(v - 0.004));
        c.copy(side).lerp(top, smooth(0.19, 0.96, v));
        c.lerp(under, smooth(0.17, 0.81, -v));
        c.lerp(band, mark * (rare ? 0.91 : 0.47));
        if (id === 4 || id === 2) c.lerp(top, 0.53 * smooth(0.21, 0.86, sin(i * 2.93 + 0.71 * v)));
        const nose = rare && z > 0.365 ? 0.74 : 1;
        body.p.push(w * u * r * nose, y + v * r * h * nose, z);
        axis.set(u * 0.98, (v * w) / h, slope).normalize();
        body.n.push(axis.x, axis.y, axis.z);
        body.c.push(c.r, c.g, c.b);
        if (i) {
          const first = start + j,
            b = start + ((j + 1) % count);
          body.idx.push(first - count, b - count, b, first - count, b, first);
        }
      }
    }
    function finWeb(origin, edge, middle, tip) {
      // A band of rays separates the translucent panels of each fin.
      for (let i = 0; i + 1 < edge.length; i++) {
        const p = edge[i],
          q = edge[i + 1];
        f.face(paint(i % 3 ? middle : tip), [origin, p, q]);
        f.beam(paint(tip), origin, p, 0.0052, 0.0041);
      }
    }
    const fork = id === 3 ? 0.024 : id === 5 ? 0.018 : rare ? 0.042 : 0.053;
    for (const s of sides) {
      const ray = rare && s > 0 ? 0.065 : 0;
      const rear = rare && s > 0 ? -0.54 : -0.5;
      finWeb(
        [0, 0.019, -0.267],
        [
          [0, 0.019, -0.443 + fork],
          [0.007, 0.019 + 0.044 * s, -0.458 + fork * 0.4],
          [0, 0.019 + 0.077 * s, -0.479],
          [0, 0.019 + (0.122 + ray) * s, rear],
          [0, 0.019 + 0.106 * s, -0.418],
          [0, 0.019 + 0.048 * s, -0.349],
          [0, 0.019 + 0.017 * s, -0.315],
        ],
        fin,
        stripe
      );
      finWeb(
        [s * w * 0.84, -h * 0.26, 0.265],
        [
          [s * w * 1.14, -h * 0.21, 0.199],
          [s * w * 1.73, -h * 0.37, 0.131],
          [s * w * 2, -h * 0.66, 0.089],
          [s * w * 1.46, -h * 0.67, 0.137],
          [s * w * 0.93, -h * 0.59, 0.177],
        ],
        fin,
        flank
      );
      f.sweep(
        paint(back),
        [
          [s * w * 0.61, h * 0.61, 0.339, 0.003],
          [s * w * 0.989, 0.009, 0.295, 0.007],
          [s * w * 0.901, -h * 0.39, 0.285, 0.006],
          [s * w * 0.592, -h * 0.68, 0.317, 0.002],
        ],
        5
      );
      const eyeX = s * w * (rare ? 0.474 : 0.674);
      f.orb(paint(0xffce6f), eyeX, h * 0.18, 0.393, 0.021, 0.042, 0.046);
      f.orb(paint(0x102026), eyeX + s * 0.006, h * 0.18, 0.398, 0.021, 0.033, 0.032);
      f.rock(paint(0xffffff), eyeX + s * 0.016, h * 0.23, 0.401, 0.006, 0.008, 0.009);
      f.sweep(
        paint(0x241a1c),
        [
          [0, -0.018, 0.503, 0.003],
          [s * w * 0.331, -0.023, 0.469, 0.004],
          [s * w * 0.55, -0.034, 0.423, 0.001],
        ],
        5
      );
      if (id === 3 || rare)
        f.sweep(
          paint(stripe),
          [
            [s * 0.018, -0.018, 0.47, 0.003],
            [s * 0.051, -0.076, 0.481, 0.004],
            [s * 0.071, -0.119, 0.337, 0.001],
          ],
          4
        );
      if (rare) {
        for (let j = 0; j < 9; j++) {
          const x = w * [0.896, 0.978, 1, 0.983, 0.916, 0.849, 0.722, 0.625, 0.446][j] * s;
          f.rock(
            paint(stripe),
            x,
            0.016,
            0.324 - j * 0.058,
            0.025,
            0.04,
            0.062,
            0,
            s * (0.13 + (0.27 * j) / 8),
            0.121
          );
        }
      }
    }
    const dorsal = id === 4 ? 1.88 : rare ? 1.66 : 1.52;
    const crest = rare ? -0.122 : 0.132;
    const spine = rare ? h * 0.66 : h;
    const serrations = [];
    for (let j = 0; j <= 8; j++) {
      const b = j / 8;
      serrations.push([
        0.007 * sin(j * 0.59),
        spine * (0.87 + (dorsal - 0.71) * sin(pi * b * 0.95) + 0.21 * b),
        crest + b * 0.189 - 0.126,
      ]);
    }
    finWeb([0, spine * 0.61, crest - 0.049], serrations, fin, rare ? stripe : flank);
    if (id === 4 || rare)
      for (let j = 0; j < 5; j++) {
        const [x, y, z] = serrations[j + 2];
        f.sweep(
          paint(stripe),
          [
            [x, y * 0.56, z, 0.013],
            [x, y, z, 0.007],
            [x, y + 0.043, z - 0.037, 0.001],
          ],
          5
        );
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(body.p, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(body.c, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(body.n, 3));
    geo.setIndex(body.idx);
    return geo;
  }
  function schoolBatch(id) {
    const mat = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      shininess: 53,
      specular: 0x91a6a9,
    });
    mat.forceSinglePass = true;
    const bright = id === 6;
    mat.customProgramCacheKey = () => "coastal-scales-" + Number(bright);
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        `
       attribute vec4 pose;
       varying float depth,fade,lustre;
       varying vec3 restFish;
     ` +
        shader.vertexShader
          .replace(
            "#include <begin_vertex>",
            `
       #include <begin_vertex>
       restFish=position;
       float flex=max(0.,.463-position.z);
       float beat=pose.x+flex*5.87;
       transformed.x+=flex*flex*pose.y*sin(beat);
       transformed.y+=.02*flex*pose.y*cos(beat);
       fade=pose.w;
       lustre=pose.z;
     `
          )
          .replace(
            "#include <project_vertex>",
            `
       vec4 shoal=modelMatrix*instanceMatrix*vec4(transformed,1.);
       depth=max(0.,-.39-shoal.y);
       // Keep the original diving depth for light absorption. Refraction
       // brings the back into the thin transparent surface of the water.
       if(shoal.y<-.337)shoal.y=-.337-.054*(1.-exp((shoal.y+.337)*15.));
       vec4 mvPosition=viewMatrix*shoal;
       gl_Position=projectionMatrix*mvPosition;
     `
          );
      shader.fragmentShader =
        `
       varying float depth,fade,lustre;
       varying vec3 restFish;
     ` +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
        #include <color_fragment>
        vec2 p=restFish.zy*vec2(56.,75.);
        float scale=1.-smoothstep(.167,1.19,length(fwidth(p)));
        p.x+=step(1.,mod(floor(p.y),2.))*.5;
        vec2 cell=fract(p)-.5;
        float edge=(1.-smoothstep(.015,.144,abs(length(cell)-.44)))*smoothstep(.03,.36,-cell.x);
        float cleft=sin(53.*restFish.z+12.*restFish.y);
        float spot=smoothstep(.63,.902,cleft*cos(109.*restFish.y));
        float band=smoothstep(.018,.063,abs(restFish.x))*(1.-smoothstep(.31,.371,restFish.z));
        diffuseColor.rgb*=1.+band*(scale*(edge-.076)*.403-spot*.26);
      `
          )
          .replace(
            "#include <opaque_fragment>",
            `
        float veil=1.-exp(-depth*5.12);
        vec3 tint=vec3(.024,.175,.196);
        float bright=` +
              (bright ? "1." : "0.") +
              `;
        vec3 glint=mix(vec3(.13,.54,.57),vec3(1.,.648,.12),bright);
        float submerged=smoothstep(.0,.081,depth);
        float flash=submerged*smoothstep(.48,.94,lustre);
        float sheen=1.-smoothstep(.019,.052,abs(restFish.y-.022));
        outgoingLight+=.083*diffuseColor.rgb;
        outgoingLight=mix(outgoingLight,tint,.34*veil);
        outgoingLight+=glint*(.043*bright+.078*lustre+submerged*(.197+.327*lustre)+sheen*.231*flash);
        outgoingLight+=vec3(.144,.157,.129)*flash;
        diffuseColor.a*=fade*(1.-.423*veil);
        #include <opaque_fragment>
      `
          );
    };
    const cap = S.sites.length * 5 + 1;
    const geom = form(id, mat);
    const pose = new T.InstancedBufferAttribute(new Float32Array(4 * cap), 4).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("pose", pose);
    const mesh = new T.InstancedMesh(geom, mat, cap);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.userData.ownShutter = true;
    mesh.raycast = () => {};
    mesh.name = S.species[id].name;
    mesh.renderOrder = 4;
    mesh.count = 0;
    return mesh;
  }
  function fish(u, id, x, y, z, size, yaw, pitch, roll, t, beat, glint, fade = 1) {
    let mesh = u.batches[id];
    if (!mesh) {
      mesh = u.batches[id] = schoolBatch(id);
      u.root.add(mesh);
    }
    const fish = u.fish;
    fish.position.set(x, y, z);
    fish.rotation.set(pitch, yaw, roll, "YXZ");
    fish.scale.setScalar(size);
    fish.updateMatrix();
    mesh.setMatrixAt(mesh.count, fish.matrix);
    mesh.geometry.attributes.pose.setXYZW(mesh.count, t, beat, glint, fade);
    mesh.count++;
  }

  // One buffer for animated water rings, spindrift and the tapered line.
  // This also keeps an indefinitely waiting bobber allocation-free.
  function surface() {
    const capacity = 1160;
    const geometry = new T.BufferGeometry(),
      triangles = [];
    const pos = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage);
    const color = new T.BufferAttribute(new Float32Array(capacity * 16), 4).setUsage(T.DynamicDrawUsage);
    const rgb = new T.Color();
    for (let n = 0; n < capacity; n++) {
      const k = 4 * n;
      triangles.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    geometry.setAttribute("position", pos);
    geometry.setAttribute("color", color);
    geometry.setIndex(triangles);
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    mat.forceSinglePass = true;
    const mesh = new T.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.userData.ownShutter = true;
    mesh.name = "Monofilament and rise rings";
    mesh.renderOrder = 7;
    let cursor = 0;
    function band(x, y, z, ex, ey, ez, dx, dy, dz, tint, alpha) {
      if (cursor >= capacity * 4 || alpha < 0.002) return;
      pos.setXYZ(cursor, x + dx, y + dy, z + dz);
      pos.setXYZ(cursor + 1, x - dx, y - dy, z - dz);
      pos.setXYZ(cursor + 2, ex - dx, ey - dy, ez - dz);
      pos.setXYZ(cursor + 3, ex + dx, ey + dy, ez + dz);
      rgb.set(tint);
      for (let i = 0; i < 4; i++) color.setXYZW(cursor++, rgb.r, rgb.g, rgb.b, alpha);
    }
    function ring(x, z, r, w, start, span, tint, alpha, n = 22) {
      for (let k = 0; k < n; k++) {
        const u = k / n,
          v = (k + 1) / n,
          a = start + span * u,
          b = start + span * v;
        const mid = 0.5 * (a + b);
        const weight = 0.22 + 0.78 * sin(pi * u);
        const d = 0.96 + 0.04 * cos(mid * 5.05 + start);
        band(
          x + sin(a) * r * d,
          sea + 0.015,
          z + cos(a) * r * d,
          x + sin(b) * r * d,
          sea + 0.015,
          z + cos(b) * r * d,
          w * sin(mid),
          0,
          w * cos(mid),
          tint,
          alpha * weight
        );
      }
    }
    function splash(x, z, t, size, rare = false) {
      if (t < 0 || t >= 0.65) return;
      const c = rare ? 0xffdb89 : 0xc6fcff;
      const f = t / 0.65;
      ring(x, z, size * (0.11 + 0.86 * f), 0.036 * (1 - f * 0.79), 0, tau, c, 0.92 * (1 - f));
      ring(x, z, size * (0.03 + 0.49 * f), 0.018, 0.86, tau, c, 0.72 * (1 - f));
      for (let i = 0; i < 17; i++) {
        const a = i * 2.398;
        const v = (1.61 + 0.89 * cos(i * 2.97)) * size;
        const vy = 2.11 + 1.01 * sin(7.36 * i);
        const drop = vy * t - 4.91 * t * t;
        if (drop <= 0) continue;
        const xx = x + v * t * sin(a),
          yy = sea + drop * size,
          zz = z + v * t * cos(a);
        const w = 0.012 + 0.008 * size;
        band(
          xx,
          yy,
          zz,
          xx + 0.039 * v * sin(a),
          yy + 0.043 * (vy - 9.82 * t),
          zz + 0.039 * v * cos(a),
          cos(a) * w,
          0,
          -sin(a) * w,
          c,
          0.91 - f * 0.59
        );
      }
    }
    return {
      mesh,
      ring,
      splash,
      band,
      reset() {
        cursor = 0;
      },
      submit() {
        mesh.visible = cursor > 0;
        geometry.setDrawRange(0, cursor * 1.5);
        if (!cursor) return;
        for (const v of [pos, color]) {
          v.clearUpdateRanges();
          v.addUpdateRange(0, cursor * v.itemSize);
          v.needsUpdate = true;
        }
      },
    };
  }
  function floater() {
    const f = new Form();
    const gold = alloy(0xf5bf67),
      red = lit(0xff551d),
      ivory = lit(0xfff4c1);
    f.turn(
      0x442518,
      0,
      0,
      0,
      [
        [-0.117, 0.006],
        [-0.074, 0.067],
        [0.025, 0.085],
        [0.071, 0.065],
        [0.097, 0.02],
      ],
      1,
      12
    );
    f.turn(
      ivory,
      0,
      0,
      0,
      [
        [0.01, 0.086],
        [0.057, 0.083],
        [0.073, 0.065],
      ],
      1,
      12
    );
    f.turn(
      red,
      0,
      0,
      0,
      [
        [0.073, 0.068],
        [0.104, 0.046],
        [0.121, 0.024],
      ],
      1,
      12
    );
    f.rod(gold, 0, 0.151, 0, 0.036, 0.078, 0.036);
    f.hoop(gold, 0, 0.216, 0, 0.034, 0.009, 0, 0, 0, 12);
    f.rod(0x24434b, 0, -0.122, 0, 0.027, 0.093, 0.027);
    const o = f.bake();
    o.name = "Painted cork";
    o.traverse((m) => {
      m.castShadow = false;
      m.userData.ownShutter = true;
      m.raycast = () => {};
    });
    return o;
  }
  const catchLength = (a) => (S.species[a.fish].min + S.species[a.fish].max) / 143;
  const hookedYaw = (a, t) => a.angle + pi * 0.99 + 0.151 * sin(t * 6.12);
  // One of the visible fish takes the bait. It dives under the splash,
  // curves towards the float, then turns into the pull just before a bite.
  // The first frame of the retrieve continues from the same jaw and tail.
  function approach(u, a, t, x, y, z, size, yaw, beat, light, alpha) {
    const nibble = a.phase === "bite";
    const at = nibble ? 1 : clamp(a.age / a.wait);
    const speed = smooth(0.063, 0.954, at);
    const rise = smooth(0.527, 1, at);
    const head = hookedYaw(a, t);
    const radius = 0.497 * catchLength(a);
    const px = a.x - sin(head) * radius;
    const pz = a.z - cos(head) * radius;
    const py = sea - 0.064 + sin(14.33 * a.age) * 0.021;
    const turn = (from, to, f) => from + f * atan2(sin(to - from), cos(to - from));
    const nose = turn(yaw, atan2(px - x, pz - z), smooth(0.014, 0.431, at));
    const depth = mix(y, py, speed) - sin(pi * speed) * 0.203;
    const pitch = mix(-0.227, -0.127 + 0.073 * sin(t * 6.71), rise);
    fish(
      u,
      a.fish,
      mix(x, px, speed),
      depth + rise * sin(pitch) * radius,
      mix(z, pz, speed),
      mix(size, radius / 0.497, speed),
      turn(nose, head, smooth(0.567, 0.988, at)),
      pitch,
      rise * 0.125 * sin(5.27 * t),
      turn(beat, t * 16, rise),
      0.135 + 0.048 * rise,
      mix(light, 0.896, rise),
      mix(alpha, 1, rise)
    );
  }
  function schools(view, u, a, t) {
    const h = view.game.h,
      scout = view.game.range?.scout,
      focus = scout || h,
      chase = view.camera.isPerspectiveCamera;
    // Keep shoals readable at the highest glide, but limit their ripples
    // to a small patch of water. Only the physical hull disturbs the fish.
    const range = scout ? 48 : chase ? 42 : max(16, view.camera.right + 6);
    const water = u.surface,
      moving = view.feedback !== 0;
    for (const p of S.sites) {
      const d = hypot(focus.x - p.x, focus.z - p.z, scout?.y || 0);
      if (d > range) continue;
      const fade = 1 - smooth(range - 8, range, d);
      const selected = a?.site === p.id,
        cast = selected && a.phase !== "turn" && a.phase !== "cast";
      const id = selected ? a.fish : S.fishAt(view.game, p);
      const rare = id === 6,
        coral = rare ? 0xffdf88 : 0xaae8e3;
      const river = p.id >= 1 && p.id <= 8,
        side = p.x < 0 ? -1 : 1;
      const clock = t + p.id * 3.109;
      for (let k = 0; k < 5; k++) {
        const phase = k * 1.247 + p.id;
        const flow = clock * (0.75 + 0.063 * cos(phase)) + phase;
        const sx = (river ? 0.85 : 1.47) + k * 0.116;
        const sz = 1.42 + 0.571 * cos(phase * 1.823);
        const z = p.z + cos(flow) * sz;
        const x = (river ? FrostReach.channel(side, z) : p.x) + sin(flow) * sx;
        const dz = -sin(flow) * sz;
        const dx =
          cos(flow) * sx +
          (river ? dz * (0.316 * cos(z * 0.079 + side * 0.4) + 0.2755 * cos(0.19 * z)) : 0);
        const yaw = atan2(dx, dz);
        const beat = clock * 7 + phase * 11;
        // A fish breaks the surface, clears its tail, and slips back into
        // the same current. Nearby hulls push the school into deeper water.
        const jump = (clock + 1.23 * k) % 6.31;
        const leap = moving && !cast ? max(0, jump * (0.49 - jump) * 5.42) : 0;
        const sink = view.game.range?.skiff ? 1 - smooth(0.71, 2.63, hypot(h.x - x, h.z - z)) : 0;
        const light = clamp(0.641 + 0.26 * cos(clock * 1.46 + phase));
        const alpha = fade * (1 - 0.73 * sink) * (cast ? 0.65 : 1);
        const y = sea - 0.072 - 0.112 * (1 - light) + leap - 0.421 * sink;
        const pitch = leap ? clamp(leap * 12) * (jump - 0.245) * 2.7 : 0;
        const size = (0.652 + k * 0.048) * (rare ? 1.19 : 1);
        if (cast && k === 4) {
          if (a.phase === "wait" || a.phase === "bite")
            approach(u, a, t, x, y, z, size, yaw, beat, light, alpha);
          continue;
        }
        fish(u, id, x, y, z, size, yaw, pitch, 0.13 * sin(beat * 0.42), beat, 0.135, light, alpha);
        if (moving && jump > 0.47 && jump < 1.12 && !cast && sink < 0.4)
          water.splash(x, z, jump - 0.47, 0.515, rare);
        if (y > sea - 0.106 && sink < 0.22) {
          water.ring(x, z, 0.239, 0.02, yaw + 1.11, tau - 2.22, coral, 0.517 * alpha, 11);
        }
      }
      // Broken crescents identify the extent of the shoal from the bank.
      for (let j = 0; j < 3; j++) {
        const angle = (j * tau) / 3 - clock * 0.167;
        const swell = sin(clock * 1.33 + j * 1.85);
        const width = 1.839 + 0.173 * swell;
        const strength = fade * (rare ? 0.69 : 0.48);
        water.ring(p.x, p.z, width, 0.026, angle, 1.29 + 0.31 * swell, coral, strength, 14);
        water.ring(p.x, p.z, width + 0.14, 0.014, angle + 0.161, 0.616, coral, strength * 0.64, 7);
      }
    }
  }
  function filament(u, eye, a, start, end, t, slack) {
    const z = u.gaze;
    eye.getWorldDirection(z);
    const side = u.side.subVectors(end, start).cross(z);
    if (side.lengthSq() < 0.00001) side.setFromMatrixColumn(eye.matrixWorld, 0);
    side.normalize();
    const tint = a.brake > 0 ? 0xffb665 : a.tension > 0.72 ? 0xffc973 : 0xffedbc;
    const w = eye.isPerspectiveCamera ? 0.0086 : 0.013;
    const tied = a.phase === "fight" || a.phase === "lift" || a.phase === "show";
    let x = start.x,
      y = start.y,
      p = start.z;
    for (let i = 1; i <= 22; i++) {
      const f = i / 22;
      const keel = 4 * f * (1 - f);
      const drift = keel * slack * 0.26 * sin(t * 3.27 + f * 3.7);
      const nx = mix(start.x, end.x, f) + drift * side.x;
      const ny = max(sea + 0.009, mix(start.y, end.y, f) - keel * slack);
      const nz = mix(start.z, end.z, f) + drift * side.z;
      // Attach the float to a knot in the actual curved line even during a surge.
      if (tied && i === 10) {
        u.bob.position.set(nx, ny, nz);
        z.set(x - nx, y - ny, p - nz);
        if (z.lengthSq() > 0.000001) u.bob.quaternion.setFromUnitVectors(u.up, z.normalize());
      }
      u.surface.band(x, y, p, nx, ny, nz, side.x * w, side.y * w, side.z * w, tint, 0.94);
      x = nx;
      y = ny;
      p = nz;
    }
  }
  function hooked(u, a, t, fx) {
    const p = u.hook,
      origin = a.origin,
      angle = a.angle;
    const dx = sin(angle),
      dz = cos(angle);
    const raising = a.phase === "lift" || a.phase === "show";
    const lifted = a.phase === "show" ? 1 : raising ? ease(a.age / S.timing.lift) : 0;
    const draw = smooth(0, 1, a.progress);
    const sway = sin(t * 3.98 + 0.62 * sin(t)) * sin(pi * draw) * (0.36 + (a.rush ? 0.46 : 0));
    const x = mix(a.x, origin.x + 2.416 * dx, draw) + sway * dz;
    const z = mix(a.z, origin.z + 2.416 * dz, draw) - sway * dx;
    const surge = S.surge(a);
    const leap = fx && !raising && surge > 0 ? max(0, surge * (0.536 - surge) * 5.54) : 0;
    const swing = 0.125 * sin(5.27 * t);
    const gap = 0.469 + swing;
    const stern = 0.21 + 0.06 * sin(3.77 * t);
    p.set(
      mix(x, u.tip.x + dz * gap - stern * dx, lifted),
      mix(sea + 0.023 + leap, u.tip.y - 0.836 + 0.497 * gap * gap, lifted) + sin(pi * lifted) * 0.47,
      mix(z, u.tip.z - dx * gap - stern * dz, lifted)
    );
    const spin = smooth(0.03, 0.65, lifted);
    const yaw = mix(hookedYaw(a, t), angle + pi * 0.99 + 1.861 + 0.354 * cos(t * 3.56), spin);
    const pitch = mix(-0.127, -1.231, lifted) + 0.132 * sin(t * 6.71);
    const f = S.species[a.fish];
    const target = (a.cm || 0) / 100;
    const size = mix(catchLength(a), 0.321 + 0.928 * target, smooth(0, 0.76, lifted));
    const radius = 0.497 * size;
    fish(
      u,
      a.fish,
      p.x - sin(yaw) * cos(pitch) * radius,
      p.y + sin(pitch) * radius,
      p.z - cos(yaw) * cos(pitch) * radius,
      size,
      yaw,
      pitch,
      swing + 0.27 * lifted * sin(t * 3.67),
      t * 16,
      mix(0.183, 0.117, lifted),
      0.896
    );
    if (!raising) {
      if (fx && surge > 0.477) u.surface.splash(p.x, p.z, surge - 0.477, 0.85, f.rare);
      u.surface.ring(p.x, p.z, 0.48, 0.034, t * 0.6, tau, 0xe8fcff, 0.641);
    } else if (fx && lifted < 1) u.surface.splash(x, z, a.age - 0.043, 1.08, f.rare);
    return lifted;
  }

  function tackle(view, u, a, t) {
    const { hook, bob, tip, surface, anchor } = u;
    bob.visible = false;
    const socket = view.rangeSkiff?.userData.tip;
    if (!a || a.phase === "turn" || a.time < 0.109 || !socket) {
      u.cast = null;
      return;
    }
    const fx = view.feedback !== 0;
    tip.copy(socket);
    if (u.cast !== a || (a.phase === "cast" && a.age <= S.timing.release)) {
      anchor.copy(tip);
      anchor.y -= 0.292;
      u.cast = a;
    }
    let slack = 0.048;
    const lifting = a.phase === "lift" || a.phase === "show";
    const inWater = a.phase !== "cast" && !lifting;
    if (a.phase === "cast") {
      const w = clamp((a.age - S.timing.release) / (S.timing.cast - S.timing.release));
      hook.set(
        mix(anchor.x, a.x, w),
        mix(anchor.y, sea, w) + 4 * w * (1 - w) * 0.81,
        mix(anchor.z, a.z, w)
      );
      slack = 0.026 + 0.146 * sin(pi * w);
      bob.position.copy(hook);
    } else if (a.phase === "fight" || lifting) {
      const raised = hooked(u, a, t, fx);
      slack = (1 - raised) * (0.137 - 0.119 * a.tension) + 0.019;
      bob.position.copy(hook);
    } else {
      const nibble = a.phase === "bite" ? sin(a.age * 14.33) : 0.172 * sin(a.age * 6.55);
      hook.set(a.x + 0.024 * sin(t * 2), sea + 0.003 + 0.064 * nibble, a.z + 0.028 * cos(t * 2.5));
      bob.position.copy(hook);
      slack = 0.254;
      if (fx && a.phase === "wait") surface.splash(a.x, a.z, a.age, 0.741);
      if (fx && a.phase === "bite") surface.splash(a.x, a.z, a.age, 0.643, true);
    }
    const jig = a.phase === "bite" ? 1 : 0.31;
    bob.visible = true;
    bob.scale.setScalar(lifting ? 0.64 : 1);
    bob.rotation.z = jig * 0.231 * sin(7.81 * t);
    bob.rotation.x = jig * 0.152 * cos(6.91 * t);
    if (a.phase !== "fight" && !lifting) {
      hook.set(0, 0.218, 0).applyQuaternion(bob.quaternion).add(bob.position);
    }
    filament(u, view.camera, a, tip, hook, t, slack);
    if (inWater && a.phase !== "fight") {
      const k = (t * 0.779) % 1;
      surface.ring(a.x, a.z, 0.13 + 0.461 * k, 0.022, 0, tau, 0xe9f6ef, 0.61 * (1 - k));
    }
  }
  function build(view) {
    const root = new T.Group();
    root.name = "Fishing grounds";
    const u = (root.userData.shoals = {
      root,
      surface: surface(),
      batches: [],
      fish: new T.Object3D(),
      bob: floater(),
      tip: V(),
      hook: V(),
      gaze: V(),
      side: V(),
      up: V().set(0, 1, 0),
      anchor: V(),
      cast: null,
    });
    root.add(u.surface.mesh, u.bob);
    step(view, root, 0);
    return root;
  }
  function step(view, root, dt) {
    const u = root.userData.shoals;
    const a = view.game.range?.angling;
    const t = view.game.time || 0;
    u.surface.reset();
    for (const b of u.batches) if (b) b.count = 0;
    schools(view, u, a, view.feedback === 0 ? 0 : t);
    tackle(view, u, a, view.feedback === 0 ? 0 : t);
    u.surface.submit();
    for (const b of u.batches) {
      if (!b) continue;
      b.visible = b.count > 0;
      if (!b.visible) continue;
      for (const attr of [b.instanceMatrix, b.geometry.attributes.pose]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, b.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  return { build, step };
})();
