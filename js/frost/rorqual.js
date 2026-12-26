"use strict";
// A rorqual in metres, facing +X, back upwards. The backbone starts behind
// the skull. One set of weights bends both halves of the tail, the pleats,
// the tubercles and all the scars with the skin.
Art.rorqual = (() => {
  const { T, Form, pi, tau, random, lit } = Art;
  const { sin, cos, abs, sqrt, pow } = Math;
  const sides = [-1, 1];
  const mix = (x, y, t) => x + (y - x) * t;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  // Longitudinal stations are [x, spine height, vertical, half breadth].
  // The ridge in front of the narrow peduncle carries the dorsal fin.
  const stations = [
    [-9.1, 0.29, 0.055, 0.068],
    [-8.62, 0.31, 0.243, 0.403],
    [-8.14, 0.335, 0.351, 0.485],
    [-7.43, 0.261, 0.53, 0.445],
    [-6.18, 0.235, 0.703, 0.588],
    [-5.57, 0.185, 0.83, 0.691],
    [-4.39, 0.26, 1.185, 0.949],
    [-3.35, 0.21, 1.346, 1.15],
    [-1.68, 0.148, 1.726, 1.416],
    [0.24, 0.07, 2.062, 1.719],
    [2.2, 0.041, 2.28, 1.923],
    [3.81, 0.02, 2.212, 1.946],
    [4.68, -0.05, 2.03, 1.86],
    [6.12, -0.19, 1.68, 1.678],
    [7.7, -0.035, 1.245, 1.329],
    [8.82, 0.258, 0.896, 0.914],
    [9.56, 0.58, 0.49, 0.535],
    [9.89, 0.738, 0.176, 0.25],
    [9.961, 0.77, 0.031, 0.047],
  ];
  // Cubic Hermite interpolation with slopes measured in metres. Adjacent
  // stations share the same tangent even around the short nose intervals.
  function section(x) {
    let hi = 1;
    while (hi < stations.length - 1 && x > stations[hi][0]) hi++;
    const a = stations[hi - 1],
      b = stations[hi],
      prev = stations[Math.max(0, hi - 2)],
      next = stations[Math.min(stations.length - 1, hi + 1)];
    const length = b[0] - a[0],
      u = clamp((x - a[0]) / length),
      v = 1 - u;
    const read = (i) =>
      a[i] +
      (b[i] - a[i]) * u * u * (3 - 2 * u) +
      length *
        u *
        v *
        (((b[i] - prev[i]) / (b[0] - prev[0])) * v - ((next[i] - a[i]) / (next[0] - a[0])) * u);
    return [read(1), read(2), read(3)];
  }
  // Angle is measured from the upper ridge towards the near flank. An
  // engraved seam follows the lower jaw, slightly wider than the rostrum.
  const jaw = (x) => 1.986 - 0.91 * smooth(4.42, 9.88, x) + 0.063 * sin(1.69 * x);
  function at(x, theta, lift = 0) {
    const [y, h, w] = section(x);
    const angle = abs(theta),
      d = angle - jaw(x),
      lip = smooth(4.1, 5.27, x);
    const throat = smooth(-1.64, 1.18, x) * smooth(9.92, 7.9, x) * smooth(2.018, 2.38, angle);
    const gully = 0.025 * cos(48 * angle + sin(x * 0.43) * 0.31) * throat;
    const swell =
      lift + gully + lip * (0.067 * smooth(0.19, 0.01, abs(d - 0.093)) - 0.049 * smooth(0.092, 0, abs(d)));
    return [
      x,
      y + (h + swell) * cos(theta),
      (w + swell) * sin(theta) * (1 - 0.085 * lip * smooth(0.1, -0.065, d)),
    ];
  }
  const color = (c) => new T.Color(c);
  // Positions and analytic tangents are evaluated on the actual surface.
  // The seam therefore shares smooth normals even with a split UV domain.
  function patch(f, rows, cols, point, paint, flip = false) {
    const b = f.start(0xffffff),
      base = b.p.length / 3;
    const a = new T.Vector3(),
      d = new T.Vector3(),
      q = new T.Vector3(),
      e = 0.00019;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const u = i / rows,
          v = j / cols;
        const p = point(u, v);
        a.fromArray(point(clamp(u + e), v)).sub(q.fromArray(point(clamp(u - e), v)));
        d.fromArray(point(u, v + e)).sub(q.fromArray(point(u, v - e)));
        a.cross(d).normalize();
        if (flip) a.negate();
        const c = paint(u, v, p);
        b.p.push(...p);
        b.n.push(a.x, a.y, a.z);
        b.c.push(c.r, c.g, c.b);
        b.uv.push(u, v);
        if (i && j) {
          const k = base + i * (cols + 1) + j,
            l = k - cols - 1;
          if (flip) b.idx.push(l - 1, k, l - 1 + cols + 1, l - 1, l, k);
          else b.idx.push(l - 1, k - 1, k, l - 1, k, l);
        }
      }
    }
  }
  const xAt = (u) => mix(-9.1, 9.961, (1 - cos(pi * u)) * 0.5);
  const thetaAt = (v) => (v - 0.5) * tau;
  const midnight = color(0x102338),
    blue = color(0x155568),
    belly = color(0x75acb4),
    silk = color(0xbcd7cf);
  function mantle(f, fine) {
    patch(
      f,
      fine ? 161 : 98,
      fine ? 144 : 96,
      (u, v) => at(xAt(u), thetaAt(v)),
      (u, v, [x]) => {
        const a = abs(thetaAt(v));
        const freckles = sin(x * 2.43 + sin(8 * a)) * cos(a * 4.2 - x * 0.27);
        const mark = a + 0.084 * sin(x * 1.28 + 1.427 * sin(x * 2.37)) + 0.033 * freckles;
        const jawline = mix(2.325, jaw(x) + 0.051, smooth(1.8, 5.9, x));
        const y = midnight.clone().lerp(blue, smooth(0.024, 1.682, mark));
        y.lerp(belly, smooth(jawline - 0.23, jawline + 0.26, mark) * smooth(-8.735, -3.12, x));
        y.lerp(silk, smooth(2.189, 3.12, a) * 0.542);
        y.multiplyScalar(0.86 + 0.102 * freckles + 0.083 * sin(x * 0.75 + a * 16));
        return y;
      },
      true,
    );
    // Paired ventral folds run along the surface. Each has a cast
    // shadow in the groove and a desaturated crest on the forward edge.
    for (const s of sides) {
      for (let i = 0; i < 13; i++) {
        const a = pi - (i + 0.5) * 0.084;
        const path = [],
          outline = [];
        for (let k = 0; k <= 30; k++) {
          const t = k / 30,
            x = mix(-1.658 + i * 0.24, 9.64 - i * 0.11, t),
            w = 0.023 * pow(sin(pi * t), 0.53);
          const angle =
            mix(a, jaw(x) + 0.185 + (12 - i) * 0.073, smooth(4.3, 9.87, x) * 0.76) +
            0.017 * cos(x * 0.53 + i * 0.185);
          path.push([...at(x, s * angle, 0.004), w + 0.002]);
          outline.push([...at(x, s * (angle + 0.023), 0.011), w * 0.81 + 0.002]);
        }
        f.sweep(0x2a5b68, path, 5);
        if (fine || i % 2 === 0) f.sweep(0xadcdbe, outline, 5);
      }
      const lip = [],
        lower = [],
        upper = [];
      for (let k = 0; k <= 40; k++) {
        const t = k / 40,
          x = mix(4.231, 9.956, t),
          a = jaw(x),
          r = 0.061 * pow(sin(t * pi), 0.29);
        lip.push([...at(x, s * a, 0.076), r + 0.027]);
        lower.push([...at(x, s * (a + 0.071), 0.075), r + 0.009]);
        upper.push([...at(x, s * (a - 0.062), 0.048), r + 0.011]);
      }
      f.sweep(0x041224, lip, 8);
      f.sweep(0x97c9cc, lower, 8);
      f.sweep(0x245469, upper, 7);
    }
    f.orb(0x396578, 9.953, 0.761, 0, 0.043, 0.084, 0.106);
  }

  // The pectorals sweep back as the animal banks. The leading edges
  // have large rounded tubercles. Tail flukes have a much shallower
  // section and are not merely rescaled pectorals.
  function plane(u, v, s, tail, offset = 0) {
    const a = v * tau;
    const wave = sin(u * pi);
    const tip = pow(Math.max(0.000059, 1 - u), 0.49);
    if (tail) {
      const z = s * (0.012 + 3.84 * u);
      const width = (1.01 + 0.906 * pow(wave, 1.2)) * pow(Math.max(0.00018, 1 - u), 0.73);
      const x = -8.452 - 0.982 * u - 1.128 * u * u + 0.31 * cos(5.92 * u) * smooth(0.24, 0, u);
      const scallop = 0.041 * sin(101 * u) * sin(pi * u) * Math.max(0, -cos(a));
      const y = 0.292 - 0.22 * sin(pi * u) + 0.34 * pow(u, 2.7);
      return [
        x + cos(a) * (width + offset) + scallop,
        y + sin(a) * (0.238 * tip + offset) + 0.125 * cos(a) * tip,
        z,
      ];
    }
    const lump = 0.068 * pow(0.5 + 0.5 * cos(59 * u), 2) * Math.max(0, cos(a)) * (1 - u);
    const x = 2.365 - 3.76 * u - 1.59 * u * u;
    const y = -0.478 - 0.615 * sin(u * 2.75) - 0.097 * u;
    const thickness = (0.278 - 0.135 * u) * tip + offset;
    const width = (0.757 + 0.701 * wave) * tip + offset + lump;
    return [x + width * cos(a), y + thickness * sin(a) + 0.297 * cos(a) * tip, s * (1.355 + 4.65 * u)];
  }
  function fin(f, s, tail, fine) {
    const dark = color(0x102439),
      ventral = color(0xa8c7cc),
      edge = color(0x70dfd6);
    const ring = (u, v) => plane(u, v, s, tail);
    const count = fine ? 78 : 48;
    patch(
      f,
      count,
      fine ? 26 : 18,
      ring,
      (u, v) => {
        const a = tau * v;
        const c = dark.clone().lerp(blue, 0.85 * u);
        const ref = sin(a) + 0.11 * sin(21 * u + 0.8 * cos(80 * u));
        c.lerp(ventral, 0.91 * smooth(0.1, -0.75, ref));
        return c.lerp(
          edge,
          (0.75 + 0.22 * sin(48 * u)) * Math.max(smooth(0.931, 1, abs(cos(a))), smooth(0.839, 1, u)),
        );
      },
      s === 1,
    );
    const front = [],
      luminous = [],
      back = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const r = 0.04 - 0.031 * u;
      front.push([...ring(u, 0), r * 1.24]);
      back.push([...ring(u, 0.5), r * 0.77]);
      luminous.push([...plane(u, 0.031, s, tail, 0.01), r * 0.38]);
    }
    f.sweep(0x6db7b5, front, 6);
    f.sweep(0x458290, back, 5);
    f.sweep(lit(0x75f9f2), luminous, 5);
    const rng = random(tail ? 804 : 612);
    for (let k = 0; k < (fine ? 81 : 45); k++) {
      const u = 0.078 + rng() * 0.831,
        v = 0.328 + 0.142 * rng(),
        r = (0.019 + 0.037 * rng()) * (1 - u * 0.71);
      f.rock(k % 5 ? 0x8bd3c8 : lit(0xa1fff7), ...plane(u, v, s, tail, 0.009), r * 1.53, r * 0.83, r * 1.27);
    }
    if (!tail)
      for (let k = 1; k < 10; k++) {
        const u = 0.1064 * k,
          r = 0.149 * (1 - u * 0.74);
        f.orb(0x79aaa8, ...ring(u, 0.008), r * 1.185, r * 0.822, r * 1.369);
      }
  }
  function dorsal(f) {
    // A swept leading edge with a scooped trailing margin. Make the
    // lowermost section disappear into the flank, including on a dive.
    const outline = (u, v) => {
      const a = v * tau,
        w = 0.006 + 1.34 * pow(1 - u, 1.45);
      const x = -4.22 - 0.56 * u * u + 0.164 * sin(pi * u);
      return [
        x + w * cos(a),
        0.938 + 1.37 * u + 0.167 * (1 - u) * cos(a),
        (0.008 + 0.298 * (1 - u)) * sin(a),
      ];
    };
    patch(f, 28, 18, outline, (u, v) =>
      midnight
        .clone()
        .lerp(blue, 0.31 + 0.52 * u)
        .lerp(belly, 0.52 * smooth(0.71, 0.97, u) * smooth(0.4, 0.96, abs(cos(v * tau)))),
    );
    const crest = [];
    for (let k = 0; k <= 16; k++) crest.push([...outline(k / 16, 0), 0.013 + 0.017 * (1 - k / 16)]);
    f.sweep(0x4cacae, crest, 6);
  }
  function features(f, s, fine) {
    const rng = random(s === 1 ? 93 : 154),
      [x, y, z] = at(4.21, 1.674 * s, 0.04);
    // Oval orbit, nictitating membrane and a gold iris with a dark pupil.
    f.orb(0x11243a, x, y, z, 0.805, 0.462, 0.227, 0, 0.073 * s, 0.213);
    f.orb(0x030e1f, x + 0.074, y - 0.019, z + s * 0.082, 0.58, 0.338, 0.19, 0, 0.12 * s, 0.21);
    f.orb(lit(0xffac46), x + 0.119, y + 0.007, z + s * 0.15, 0.238, 0.197, 0.116);
    f.orb(0x100f1b, x + 0.143, y + 0.003, z + s * 0.191, 0.143, 0.148, 0.061);
    f.orb(lit(0xfeefb8), x + 0.201, y + 0.045, z + s * 0.217, 0.056, 0.056, 0.041);
    f.orb(lit(0x66f8f5), x + 0.061, y + 0.042, z + s * 0.197, 0.05, 0.046, 0.043);
    for (const d of sides) {
      const line = [],
        rim = [];
      for (let k = 0; k <= 30; k++) {
        const u = k / 30,
          px = 3.201 + 1.95 * u;
        const a = 1.672 - 0.12 * d * pow(sin(pi * u), 2) + 0.054 * cos(u * pi) + d * 0.027 * cos(u * tau);
        const r = 0.014 + 0.049 * sin(u * pi);
        line.push([...at(px, s * a, 0.099), r]);
        rim.push([...at(px, s * (a - 0.057 * d), 0.081), r * 0.45]);
      }
      f.sweep(0x285366, line, 7);
      f.sweep(d === 1 ? 0x77c1c1 : 0x112736, rim, 6);
    }
    // Blowholes with soft, paired lips.
    const spiracle = at(4.41, s * 0.164, 0.021);
    f.orb(0x315669, ...spiracle, 0.77, 0.146, 0.241, 0, s * 0.31, -0.147);
    f.orb(0x071628, spiracle[0], spiracle[1] + 0.056, spiracle[2], 0.45, 0.081, 0.119, 0, s * 0.31, -0.147);
    for (let band = 0; band < 4; band++) {
      const n = [7, 9, 12, 8][band];
      for (let j = 0; j < n; j++) {
        const t = (j + rng() * 0.375) / n;
        const x = mix(5.74 + band * 0.281, 9.85, t),
          a = Math.min(jaw(x) - 0.124, 0.08 + band * 0.392 + rng() * 0.268);
        const r = (0.146 + 0.093 * rng()) * (1 - 0.52 * t);
        const p = at(x, s * a, 0.023);
        f.rock(band === 0 ? 0x22475a : 0x497380, ...p, 1.26 * r, r * 0.9, r, 0, 0, -0.36);
        if (j % 3 === 0)
          f.rock(lit(0x9beee6), ...at(x, s * a, r * 0.45 + 0.021), r * 0.38, r * 0.23, r * 0.24);
      }
    }
    // Speckles gather in a broken current along the back, rather than
    // moving as screen-space particles when the player turns the camera.
    for (let j = 0; j < (fine ? 351 : 179); j++) {
      const x = mix(-8.08, 8.42, rng()),
        theta = 0.853 + 0.192 * sin(0.96 * x) + 0.122 * cos(1.56 * x) + 0.583 * pow(rng(), 2);
      const r = (0.024 + 0.087 * pow(rng(), 4)) * (0.53 + 0.47 * smooth(-8, -2, x));
      f.rock(
        j % 6 ? 0x6fbab8 : lit(0x73f4f3),
        ...at(x, s * theta, 0.012),
        r * 1.63,
        r,
        r,
        0.036,
        -s * 0.145,
        0.116 * sin(x),
      );
    }
    for (let j = 0; j < 9; j++) {
      const wave = [],
        start = rng() * 13.4 - 7.25,
        duration = 0.239 + rng() * 1.67;
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        wave.push([
          ...at(start + duration * t, s * (0.81 + j * 0.096 + 0.189 * sin(t * 2 + j)), 0.018),
          0.005 + 0.019 * sin(t * pi),
        ]);
      }
      f.sweep(j % 3 ? 0x57929e : 0x78babc, wave, 4);
    }
  }

  function pelagic() {
    const m = new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x3b6879,
      shininess: 47,
      side: T.DoubleSide,
    });
    const light = { value: 0 };
    m.userData.swells = light;
    m.customProgramCacheKey = () => "whalebone-v1";
    m.onBeforeCompile = (shader) => {
      shader.uniforms.whalePulse = light;
      shader.vertexShader =
        `
      attribute float phosphor;
      varying vec3 whaleRest;
      varying float glowMark;
      ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        whaleRest=position;
        glowMark=phosphor;`,
        );
      shader.fragmentShader =
        `
        varying vec3 whaleRest;
        varying float glowMark;
        uniform float whalePulse;
        float seaHash(vec3 p){
          p=fract(p*vec3(.1331,.1377,.0983));
          p+=dot(p,p.yzx+19.31);
          return fract((p.x+p.y)*p.z);
        }
        float kelp(vec3 q) {
          vec3 f=fract(q),r=floor(q);
          f=f*f*(3.-2.*f);
          vec3 d=vec3(0.,0.,1.);
          float a=mix(seaHash(r),seaHash(r+d.zyy),f.x);
          float b=mix(seaHash(r+d.yzy),seaHash(r+d.zzy),f.x);
          float c=mix(seaHash(r+d),seaHash(r+d.zyz),f.x);
          float e=mix(seaHash(r+d.yzz),seaHash(r+d.zzz),f.x);
          return mix(mix(a,b,f.y),mix(c,e,f.y),f.z);
        }
      ` +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
        #include <color_fragment>
        float drift=kelp(whaleRest*vec3(1.91,2.21,2.76));
        float dapple=kelp(whaleRest*vec3(4.32,9.36,7.41)+drift*1.82);
        float grain=kelp(whaleRest*vec3(17.6,29.7,19.21)+dapple);
        float spot=smoothstep(.57,.79,dapple*.49+grain*.26+drift*.25);
        diffuseColor.rgb*=(.62+.51*drift+.36*dapple+.19*grain);
        diffuseColor.rgb+=vec3(.043,.125,.123)*spot;
      `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
        vec3 watcher=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        float contour=pow(max(0.,1.-abs(dot(normal,watcher))),2.21);
        float edge=pow(max(0.,1.-abs(dot(normal,watcher))),6.14);
        float backlight=clamp(.36+whaleRest.y*.27,.16,1.);
        float ripple=.63+.33*sin(whaleRest.x*.87+whalePulse*1.19);
        float fleck=smoothstep(.762,.863,grain+.065*dapple);
        outgoingLight+=contour*vec3(.048,.407,.459)*(.386+backlight)
                     +edge*vec3(.142,.607,.746)*(.492+backlight)
                     +vec3(.146,.779,.837)*fleck*backlight*ripple;
        outgoingLight=mix(outgoingLight,vColor.rgb*(1.36+.32*ripple),glowMark);
        #include <opaque_fragment>
      `,
          );
    };
    return m;
  }
  const links = 15,
    armLinks = 5,
    start = 2.365,
    length = 11.286;
  const finAt = (s, u) => [
    start - 3.76 * u - 1.59 * u * u,
    -0.478 - 0.615 * sin(u * 2.75) - 0.097 * u,
    s * (1.355 + 4.65 * u),
  ];
  // Bind independent pectorals to the base of the rigid skull. Their
  // roots overlap the flank slightly, allowing a full downstroke.
  function skeleton() {
    const bones = [];
    const bone = (parent, pos) => {
      const b = new T.Bone();
      b.position.fromArray(pos);
      if (parent) parent.add(b);
      bones.push(b);
      return b;
    };
    let parent = bone(null, [start, 0, 0]);
    for (let i = 1; i <= links; i++) parent = bone(parent, [-length / links, 0, 0]);
    for (const s of sides) {
      let prev = [start, 0, 0];
      parent = bones[0];
      for (let i = 0; i <= armLinks; i++) {
        const xyz = finAt(s, i / armLinks);
        parent = bone(
          parent,
          xyz.map((v, j) => v - prev[j]),
        );
        prev = xyz;
      }
    }
    return bones;
  }
  const spine = (x) => clamp((start - x) / length) * links;
  function make(fine = false) {
    const form = new Form(),
      bones = skeleton();
    mantle(form, fine);
    dorsal(form);
    for (const s of sides) {
      features(form, s, fine);
      fin(form, s, true, fine);
    }
    const position = [],
      normal = [],
      color = [],
      glow = [],
      index = [],
      weight = [],
      joint = [];
    const compile = (f, arm) => {
      for (const [mat, b] of f.parts) {
        const base = position.length / 3;
        for (const j of b.idx) index.push(base + j);
        for (let k = 0; k < b.p.length; k += 3) {
          const u = arm ? clamp((abs(b.p[k + 2]) - 1.355) / 4.65) * armLinks : spine(b.p[k]);
          const l = Math.min((arm ? armLinks : links) - 1, Math.floor(u)),
            v = u - l;
          const i = arm ? links + 1 + l + (arm === 1 ? armLinks + 1 : 0) : l;
          joint.push(i, i + 1, 0, 0);
          weight.push(1 - v, v, 0, 0);
          position.push(b.p[k], b.p[k + 1], b.p[k + 2]);
          normal.push(b.n[k], b.n[k + 1], b.n[k + 2]);
          color.push(b.c[k], b.c[k + 1], b.c[k + 2]);
          glow.push(mat === lit(0).material ? 1 : 0);
        }
      }
      f.parts.clear();
    };
    compile(form, 0);
    for (const s of sides) {
      fin(form, s, false, fine);
      compile(form, s);
    }
    const geometry = new T.BufferGeometry();
    geometry.setIndex(index);
    const add = (name, data, n = 3) => geometry.setAttribute(name, new T.Float32BufferAttribute(data, n));
    add("position", position);
    add("normal", normal);
    add("color", color);
    add("phosphor", glow, 1);
    geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(joint, 4));
    add("skinWeight", weight, 4);
    const mesh = new T.SkinnedMesh(geometry, pelagic());
    mesh.name = "负灯巨鲸 · 躯干与鳍";
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), 13.75);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.pose = (time, bank = 0, strain = 0) => {
      mesh.material.userData.swells.value = time;
      // Cetaceans drive the flukes up and down. A travelling wave grows
      // towards the tail and rolls off as it reaches the tips.
      for (let i = 1; i <= links; i++) {
        const u = i / links,
          t = 1.916 * time - u * 4.24;
        const push = (0.012 + 0.054 * u * u) * (1 + 0.41 * strain);
        bones[i].rotation.set(
          0.005 * cos(t * 0.79) + 0.009 * sin(t + 1.78 * bank),
          -0.0143 * bank + 0.014 * cos(t * 0.496 + u),
          push * sin(t) + 0.013 * strain * cos(4 * t) - 0.005,
        );
      }
      for (let s = 0; s < 2; s++) {
        const side = sides[s],
          pivot = links + 1 + s * (armLinks + 1);
        for (let i = 0; i <= armLinks; i++) {
          const u = i / armLinks,
            t = 1.312 * time - u * 0.893 + s * 0.434;
          bones[pivot + i].rotation.set(
            side * (i === 0 ? 0.137 + 0.294 * sin(t) + 0.179 * strain : 0.048 * sin(t - 0.27)) - 0.067 * bank,
            side * (i === 0 ? 0.086 * cos(t + 1.68) : 0.017 * sin(t)),
            0.041 * sin(t + 1.67),
          );
        }
      }
    };
    // Follow the ring on the nearest vertebra in its own rest space.
    // Returns a socket on the unrotated body, ready for a rigid fitting.
    mesh.userData.socket = (x) => {
      const i = Math.round(spine(x));
      const a = new T.Group();
      a.position.set(x - start + (i * length) / links, section(x)[0], 0);
      bones[i].add(a);
      return a;
    };
    return mesh;
  }
  return { make, section, at };
})();
