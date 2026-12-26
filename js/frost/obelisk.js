"use strict";
// The tide gate. Each side of the opening follows a circular segment
// centred on the opposite springer. Parallel ribs have a common summit
// and individual voussoirs, with no face covering the opening.
Art.obelisk = (() => {
  const { T, alloy, lit, tile, Form } = Art;
  const { PI, cos, sin, acos, sqrt } = Math;
  const pulse = (t) => 18.3 + 2.171 * sin(t * 1.69) + 0.85 * sin(t * 3.14 + 0.52);
  const stone = tile(2, 0x9c9290),
    slate = tile(4, 0x726869),
    salt = tile(2, 0xc3b6a0);
  const iron = alloy(0x36363c),
    brass = alloy(0xb9874b),
    gilt = alloy(0xe9b86c),
    green = alloy(0x3d5d5b);
  const bone = tile(4, 0xc9bca2),
    wax = 0xb29975,
    ice = lit(0x92d4d3),
    fire = lit(0xffc268);
  const sides = [-1, 1];
  const spring = 1.857,
    base = 0.363,
    r = 1.052;
  const key = spring + r * sqrt(3);
  function arch(s, t, d, z) {
    const radius = 2 * r + d;
    const a = t * acos(r / radius);
    return [s * (radius * cos(a) - r), spring + radius * sin(a), z];
  }
  function ring(f, material, x, z, height, radius, depth, ratio = 1) {
    f.turn(
      material,
      x,
      height,
      z,
      [
        [-0.02, radius * 0.96],
        [0.014, radius],
        [depth - 0.017, radius],
        [depth, radius - 0.019],
      ],
      ratio,
      8,
    );
  }
  function stairs(f) {
    for (let i = 0; i < 3; i++) {
      const a = 2.188 - i * 0.165,
        b = i * 0.113;
      f.turn(
        i === 1 ? slate : stone,
        0,
        b,
        0,
        [
          [0.0, a - 0.05],
          [0.024, a],
          [0.097, a],
          [0.121, a - 0.017],
          [0.121, 0],
        ],
        1,
        32,
      );
      f.rod(i === 1 ? brass : iron, 0, b + 0.067, 0, 2 * a + 0.017, 0.021, 2 * a + 0.017);
    }
    for (let n = 0; n < 3; n++) {
      f.hoop(
        n === 0 ? iron : brass,
        0,
        base + 0.007,
        0,
        1.732 - n * 0.114,
        n === 2 ? 0.026 : 0.013,
        PI / 2,
        0,
        0,
        52,
      );
    }
    for (let j = 0; j < 44; j++) {
      const a = (Math.PI * j) / 22;
      f.rock(
        j % 11 === 0 ? ice : brass,
        1.62 * sin(a),
        base + 0.014,
        1.62 * cos(a),
        0.052,
        0.043,
        j % 11 === 0 ? 0.188 : 0.115,
        0,
        a,
      );
    }
    for (const s of sides)
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        f.box(slate, s * (1.49 - 0.17 * t), base + 0.071 * t, 0.71 * t, 0.5, 0.093, 0.42, 0, s * 0.08);
      }
  }
  // Bevelled outer stones. Each side has an iron rail on the inner
  // wall and tarnished bronze just inside the joints.
  function ribs(f, s, seed) {
    const front = 0.221,
      back = -0.321;
    for (let j = 0; j < 13; j++) {
      const a = (j + 0.027) / 13,
        b = (j + 0.968) / 13;
      const z = front + 0.018 * seed();
      const c = [stone, salt, stone, slate, stone, stone][j % 6];
      const block = [arch(s, a, 0, z), arch(s, a, 0.481, z), arch(s, b, 0.481, z), arch(s, b, 0, z)];
      const deep = block.map(([x, y]) => [x, y, back]);
      const side = (paint, points) => f.face(paint, s < 0 ? points.reverse() : points);
      side(c, block.slice());
      side(slate, deep.slice().reverse());
      for (let n = 0; n < 4; n++) {
        const k = (n + 1) % 4;
        side(n % 2 ? slate : stone, [block[n], deep[n], deep[k], block[k]]);
      }
      if (j % 3 === 0) {
        const [x, y] = arch(s, (a + b) * 0.5, 0.281, z + 0.052);
        f.rock(brass, x, y, z + 0.051, 0.151, 0.226, 0.171, 0, 0, s * b);
        f.orb(gilt, x, y, z + 0.12, 0.08, 0.08, 0.06);
      }
    }
    for (const [d, z, size, mat] of [
      [-0.036, 0.271, 0.052, green],
      [0.019, 0.34, 0.028, gilt],
      [0.08, 0.27, 0.069, brass],
      [0.16, 0.28, 0.042, iron],
      [0.364, 0.255, 0.052, brass],
      [0.466, 0.202, 0.066, slate],
      [0.506, 0.261, 0.031, brass],
      [0.011, -0.271, 0.076, iron],
      [-0.061, 0.17, 0.016, ice],
    ]) {
      const path = Array.from({ length: 31 }, (_, j) => [...arch(s, j / 30, d, z), size]);
      path.unshift([s * (r + d), base, z, size]);
      f.sweep(mat, path, 7);
    }
    for (let j = 0; j < 17; j++) {
      const a = (j + 0.48) / 17;
      const stem = arch(s, a, 0.212, 0.266);
      f.beam(j % 4 === 2 ? ice : brass, stem, arch(s, a + 0.014, 0.316, 0.266), 0.022, 0.035);
      if (j % 3 !== 0) f.beam(gilt, stem, arch(s, a - 0.017, 0.285, 0.266), 0.018, 0.027);
    }
  }
  function lancet(f, s) {
    const x = s * 1.477;
    const y = 0.395,
      z = 0.016;
    f.box(slate, s * 1.302, (spring + base) / 2, -0.024, 0.503, spring - base, 0.555);
    f.box(iron, x, 1.37, z, 0.335, 1.96, 0.684);
    for (let k = 0; k < 4; k++) {
      const b = 0.458 + k * 0.368;
      f.box(k % 2 ? stone : salt, x, b + 0.181, z, 0.51, 0.348, 0.757);
      f.box(slate, x, b + 0.166, 0.365, 0.331, 0.373, 0.071);
      f.box(iron, x, b + 0.17, 0.414, 0.241, 0.346, 0.056);
    }
    for (let i = 0; i < 3; i++) {
      const u = x + s * (i - 1) * 0.133;
      const depth = 0.425 - (i - 1) ** 2 * 0.052;
      f.turn(
        i === 1 ? brass : green,
        u,
        0.488,
        depth,
        [
          [0, 0.09],
          [0.17, 0.081],
          [0.25, 0.059],
          [1.29, 0.056],
          [1.38, 0.08],
          [1.518, 0.09],
        ],
        1,
        9,
      );
    }
    for (const t of [y, 0.596, 1.774, 1.972]) {
      const w = t === y ? 0.313 : 0.281;
      f.box(slate, x, t, 0.01, 2 * w, 0.177, 0.978);
      f.box(brass, x, t + 0.086, 0.013, 2 * w + 0.02, 0.043, 1.011);
      f.box(iron, x, t - 0.06, 0.019, 2 * w - 0.01, 0.051, 0.991);
    }
    f.turn(
      stone,
      x,
      1.972,
      z,
      [
        [0, 0.311],
        [0.16, 0.34],
        [0.409, 0.238],
        [0.742, 0.229],
        [0.995, 0.149],
      ],
      0.971,
      7,
    );
    for (const p of sides) {
      const u = x + p * 0.19;
      f.turn(
        green,
        u,
        2,
        0.204,
        [
          [0.11, 0.074],
          [0.76, 0.065],
          [0.77, 0.092],
          [0.814, 0.085],
          [1.23, 0.002],
        ],
        1,
        7,
      );
      f.rod(brass, u, 2.68, 0.206, 0.154, 0.04, 0.154);
    }
    for (const [u, v, w] of [
      [0.101, 0.409, 0.051],
      [0.729, 0.308, 0.097],
      [0.896, 0.296, 0.064],
      [0.982, 0.243, 0.132],
    ])
      ring(f, brass, x, z, 2 + u, v, w);
    f.box(iron, x, 2.47, 0.217, 0.266, 0.51, 0.096);
    for (let n = -1; n < 2; n++) {
      const u = x + 0.078 * n;
      f.box(n === 0 ? ice : green, u, 2.48, 0.271, 0.041, n === 0 ? 0.368 : 0.259, 0.032);
    }
    f.turn(
      green,
      x,
      3.018,
      z,
      [
        [0, 0.237],
        [0.143, 0.224],
        [0.332, 0.134],
        [0.668, 0.071],
        [0.96, 0.034],
        [1.247, 0.001],
      ],
      1,
      8,
    );
    f.rod(brass, x, 3.181, z, 0.412, 0.062, 0.412);
    f.rock(gilt, x, 3.762, z, 0.174, 0.358, 0.158);
    f.sweep(brass, [
      [x - s * 0.102, 3.213, 0.112, 0.047],
      [x - s * 0.191, 3.44, 0.021, 0.042],
      [x - s * 0.196, 3.79, 0.035, 0.008],
    ]);
    f.rock(brass, x, 1.418, 0.486, 0.308, 0.444, 0.15);
    f.rock(ice, x, 1.432, 0.535, 0.115, 0.246, 0.092);
  }
  function finial(f) {
    f.turn(
      green,
      0,
      key,
      0.066,
      [
        [-0.146, 0.329],
        [0.244, 0.403],
        [0.516, 0.203],
        [0.649, 0.136],
        [0.847, 0.024],
      ],
      0.821,
      8,
    );
    f.rock(iron, 0, key + 0.244, 0.319, 0.804, 0.982, 0.38);
    f.hoop(brass, 0, key + 0.235, 0.484, 0.264, 0.047, 0, 0, 0, 24);
    f.hoop(gilt, 0, key + 0.235, 0.49, 0.164, 0.014);
    f.rock(ice, 0, key + 0.252, 0.511, 0.161, 0.298, 0.103);
    for (const s of sides) {
      f.sweep(brass, [
        [s * 0.047, key + 0.035, 0.449, 0.034],
        [s * 0.24, key + 0.152, 0.426, 0.083],
        [s * 0.428, key + 0.431, 0.336, 0.057],
        [s * 0.431, key + 0.655, 0.314, 0.003],
      ]);
      for (let i = 0; i < 2; i++) {
        const u = s * (0.194 + i * 0.138);
        f.sweep(gilt, [
          [0, key - 0.029, 0.444, 0.054],
          [u, key - 0.294, 0.419, 0.037],
          [u * 0.462, key - 0.498 - i * 0.096, 0.342, 0.004],
        ]);
      }
    }
    f.glow(0, key + 0.236, 0.582, 0x6ea9b8, 1.118, 0.419);
  }
  function votives(f, s, seed) {
    const u = s * 1.276,
      z = 0.934;
    // Bronze dishes with the two islanders' offerings. Wax flows follow
    // the cylinder surface down to the holder below the live wick.
    ring(f, iron, u, z, 0.298, 0.341, 0.098);
    f.turn(
      brass,
      u,
      0.374,
      z,
      [
        [0, 0.322],
        [0.048, 0.315],
        [0.079, 0.211],
        [0.299, 0.144],
        [0.391, 0.146],
        [0.461, 0.329],
        [0.488, 0.332],
      ],
      1,
      12,
    );
    ring(f, green, u, z, 0.47, 0.233, 0.048);
    ring(f, gilt, u, z, 0.669, 0.173, 0.049);
    f.rod(iron, u, 0.88, z, 0.622, 0.058, 0.622);
    for (let j = 0; j < 9; j++) {
      const a = (2 * PI * j) / 9;
      const outer = j < 5;
      const x = outer ? u + 0.201 * sin(a * 2) : s * (0.641 + seed() * 0.399);
      const w = outer ? z + 0.188 * cos(a * 2) : 1.074 + 0.273 * seed();
      const bottom = outer ? 0.9 : base;
      const h = outer ? 0.168 + 0.278 * seed() : 0.107 + 0.14 * seed(),
        d = outer ? 0.075 : 0.053;
      f.rod(j % 2 ? wax : bone, x, bottom + h * 0.5, w, d, h, d);
      f.rod(iron, x, bottom + h, w, 0.013, 0.076, 0.013);
      f.sweep(wax, [
        [x, bottom + h, w + d * 0.37, 0.016],
        [x - 0.012, bottom + h * 0.658, w + d * 0.514, 0.009],
        [x, bottom + h * 0.373, w + d * 0.5, 0.002],
      ]);
      f.sweep(
        fire,
        [
          [x, bottom + h, w, 0.004],
          [x, bottom + h + 0.054, w, 0.03],
          [x + 0.017 * s, bottom + h + 0.136, w, 0.001],
        ],
        6,
      );
      f.orb(lit(0xffffcd), x, bottom + h + 0.05, w + 0.011, 0.028, 0.071, 0.066);
    }
    f.glow(u, 1.197, z + 0.2, 0xff7825, 1.921, 0.591);
    f.glow(u, 1.206, z + 0.203, 0xffc352, 0.744, 0.816);
  }
  // Far veil in the opening. Interpolate a wrapping, seeded noise field
  // in the shader. The streams at the jambs move against the central
  // tide and the horizon remains stationary behind them.
  function curtain() {
    const seed = Art.random(20843),
      size = 128;
    const data = Uint8Array.from({ length: size * size * 4 }, () => Math.floor(seed() * 256));
    const fog = new T.DataTexture(data, size, size);
    fog.wrapS = fog.wrapT = T.RepeatWrapping;
    fog.minFilter = fog.magFilter = T.LinearFilter;
    fog.needsUpdate = true;
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { clouds: { value: fog }, phase: { value: 0 } },
      vertexShader: `
       varying vec2 at;
       void main(){
         at=position.xy;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      fragmentShader: `
       varying vec2 at;
       uniform sampler2D clouds;
       uniform float phase;
       // Two derivatives of the same flow bend neighbouring waves.
       vec3 mist(vec2 p){
         vec3 drift=texture2D(clouds,p*.024).rgb-.5;
         drift+=.542*(texture2D(clouds,p*.061).gbr-.5);
         drift+=.294*(texture2D(clouds,p*.142).brg-.5);
         drift+=.143*(texture2D(clouds,p*.39).rgb-.5);
         return drift;
       }
       void main(){
          vec2 p=at-vec2(0.,1.887);
          vec2 q=at-vec2(0.,1.857);
          float rim=2.104-length(vec2(1.052+abs(q.x),max(0.,q.y)));
          float t=.127*phase;
          vec2 flow=vec2(p.x*1.56,p.y-.92*t);
          vec3 warp=mist(flow*.613);
          vec3 mistA=mist(flow*vec2(1.212,.679)+.463*warp.xy);
          vec3 mistB=mist(p*vec2(3.06,.812)+.331*warp.zx+vec2(.123*t,.83*t));
          float braid=.54*warp.y+.24*mistA.x+.17*mistB.z;
          float tide=smoothstep(.021,.796,.322+braid);
          float sky=smoothstep(-1.31,.31,p.y);
          vec3 shade=mix(vec3(.012,.031,.044),vec3(.003,.009,.028),sky);
          float fogLine=exp(-2.73*abs(p.y+.351+.11*warp.x));
          float foam=exp(-4.93*max(0.,rim+.223*braid));
          float near=exp(-12.71*max(0.,rim+.057*mistB.x));
          vec3 beam=vec3(.071,.246,.251);
          shade+=beam*(.222*tide+.491*fogLine*(.498+tide)+.883*foam);
          shade+=vec3(.018,.045,.092)*(.5+mistA.x+.88*mistB.y);
          float thread=abs(rim-.17-.045*sin(t*.7+p.y*3.)+.346*braid);
          float silk=1.-smoothstep(.0,.069,thread);
          shade+=vec3(.067,.331,.278)*(.79*silk+.135*tide+near*.684);
          shade+=vec3(.149,.292,.24)*pow(near,3.);
          vec2 n=p-vec2(0.,.31);
          float s=sqrt(dot(n,n));
          vec3 star=vec3(.71,.735,.531)*(.461+sin(t*2.)*.048);
          shade+=star*.96*exp(-7.46*s);
          shade+=star*.91*(exp(-47.*s)+exp(-5.3*abs(n.y)-122.*abs(n.x))+exp(-14.*abs(n.x)-132.*abs(n.y)));
          shade*=.314+.686*smoothstep(.335,1.037,at.y);
          gl_FragColor=vec4(shade,1.);
          #include <colorspace_fragment>
       }`,
    });
    // Dispose the generated map with the unique gate material on zone exit.
    material.addEventListener("dispose", () => fog.dispose());
    const polygon = new T.Shape();
    const low = 0.356;
    polygon.moveTo(-r, low);
    polygon.lineTo(r, low);
    for (const s of [1, -1])
      for (let j = 0; j <= 40; j++) {
        if (s < 0 && j === 0) continue;
        const [x, y] = arch(s, s > 0 ? j / 40 : 1 - j / 40, 0, 0);
        polygon.lineTo(x, y);
      }
    polygon.closePath();
    const surface = new T.Mesh(new T.ShapeGeometry(polygon), material);
    surface.position.z = 0.225;
    return surface;
  }
  // A fixed brass mariner's instrument stands proud of the fog. Its left
  // and right rails are attached to the jambs, independent of its needle.
  function astrolabe(f) {
    const h = 2.201;
    for (const s of sides) {
      f.sweep(green, [
        [s * 0.989, 1.447, 0.354, 0.031],
        [s * 0.866, 1.738, 0.383, 0.024],
        [s * 0.712, 1.918, 0.439, 0.017],
        [s * 0.425, h, 0.455, 0.027],
      ]);
      f.sweep(brass, [
        [s * 0.989, 1.624, 0.354, 0.014],
        [s * 0.804, 1.887, 0.391, 0.015],
        [s * 0.679, 2.167, 0.427, 0.018],
        [s * 0.407, h, 0.455, 0.014],
      ]);
      f.sweep(brass, [
        [0, 3.561, 0.348, 0.022],
        [s * 0.112, 3.03, 0.396, 0.012],
        [s * 0.029, 2.611, 0.469, 0.016],
      ]);
    }
    for (const d of [0.408, 0.443]) f.hoop(brass, 0, h, 0.449, d, 0.017, 0, 0, 0, 32);
    for (let i = 0; i < 16; i++) {
      const a = (PI * i) / 8;
      f.rock(
        i % 4 ? gilt : ice,
        sin(a) * 0.425,
        h + cos(a) * 0.425,
        0.466,
        0.051,
        i % 4 ? 0.086 : 0.19,
        0.041,
        0,
        0,
        -a,
      );
    }
    for (const d of [-1, 1]) {
      const y = h - d * 0.433;
      f.rock(gilt, 0, y, 0.457, 0.094, 0.306, 0.088);
      f.rock(green, 0, y - 0.236 * d, 0.456, 0.043, 0.217, 0.058);
    }
  }
  function sparks() {
    const count = 58,
      pos = new Float32Array(count * 3),
      phase = new Float32Array(count * 4);
    const seed = Art.random(718);
    for (let i = 0; i < count; i++) {
      phase[4 * i] = seed();
      phase[4 * i + 1] = seed();
      phase[4 * i + 2] = seed();
      phase[4 * i + 3] = seed();
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.BufferAttribute(pos, 3));
    shape.setAttribute("drift", new T.BufferAttribute(phase, 4));
    const material = new T.ShaderMaterial({
      uniforms: { phase: { value: 0 } },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
         attribute vec4 drift;
         uniform float phase;
         varying float intensity;
         void main(){
           float rise=fract(.032*phase*(.96+drift.y)+drift.x);
           float gate=sin(3.14159265*rise);
           float lift=rise*2.925;
           float side=drift.z*1.9-.95;
           float u=side*(1.-.245*lift+.362*gate)+.16*gate*sin(phase*.611+21.625*drift.y);
           gl_Position=projectionMatrix*modelViewMatrix*vec4(u,.428+lift,.333+drift.w*.362,1.);
           gl_PointSize=(1.+drift.y*1.52)*(.527+.79*gate);
           intensity=gate*(.62+.36*sin(phase*1.64+drift.x*7.));
         }`,
      fragmentShader: `
         varying float intensity;
         void main(){
            vec2 v=gl_PointCoord-.5;
            float hot=max(0.,1.-4.*dot(v,v));
            gl_FragColor=vec4(.433,.844,.848,hot*intensity*.75);
            #include <colorspace_fragment>
         }`,
    });
    const object = new T.Points(shape, material);
    shape.boundingSphere = new T.Sphere(new T.Vector3(0, 1.931, 0.338), 2.066);
    return object;
  }
  function gate(spot = Frost.portal) {
    const seed = Art.random(87017);
    const f = new Form();
    stairs(f);
    for (const s of sides) {
      ribs(f, s, seed);
      lancet(f, s);
      votives(f, s, seed);
    }
    finial(f);
    // Hardware uses normal depth testing. The cached panorama stores
    // masonry but no live glass. Keep the brass over the glass in both.
    const body = Art.patina ? Art.patina.bake(f) : f.bake();
    body.position.set(spot.x, 0, spot.z);
    body.rotation.y = -0.342;
    const mirror = curtain(),
      snow = sparks();
    const brasswork = new Form();
    astrolabe(brasswork);
    brasswork.glow(0, 2.205, 0.778, 0x9ed7c5, 1.4, 0.464);
    brasswork.glow(0, 1.08, 0.835, 0x447e99, 3.19, 0.369);
    const rotor = new T.Group();
    rotor.position.copy(body.position);
    rotor.rotation.copy(body.rotation);
    rotor.add(mirror, brasswork.bake(), snow);
    const needle = new Form();
    needle.hoop(gilt, 0, 0, 0, 0.286, 0.009, 0, 0, 0, 24);
    for (const s of sides) {
      needle.rock(brass, 0.256 * s, 0, 0, 0.388, 0.061, 0.029);
      needle.rock(ice, 0.156 * s, 0, 0, 0.218, 0.031, 0.035);
    }
    const dial = needle.bake();
    dial.position.set(0, 2.202, 0.482);
    rotor.add(dial);
    body.userData.rotor = rotor;
    body.userData.spin = (t) => {
      const phase = t % 8192;
      mirror.material.uniforms.phase.value = snow.material.uniforms.phase.value = phase;
      dial.rotation.z = 0.21 * phase + 0.142 * sin(phase * 0.346);
    };
    return body;
  }
  return { pulse, gate };
})();
