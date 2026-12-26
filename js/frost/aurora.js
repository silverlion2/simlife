"use strict";
// The polar light station. Keep all stationary masonry in the normal
// landscape pass. The whale, ballistae and physical chains live in the
// dynamic scene, including when software WebGL caches the shore.
Art.aurora = (() => {
  const { T, Form, pi, tau, lit, alloy, tile, random } = Art;
  const { sin, cos } = Math;
  const dark = alloy(0x202633),
    deep = alloy(0x22474d),
    gold = alloy(0xc78542),
    rim = alloy(0xf4c677),
    iron = alloy(0x566375),
    umber = alloy(0x745335),
    windowLight = lit(0xffb451),
    cold = lit(0x65dadd),
    pale = lit(0xffea9d),
    granite = tile(2, 0x76828b),
    ash = tile(4, 0x424f5e),
    white = tile(2, 0xd7e3ea),
    jade = tile(5, 0x416763),
    charcoal = tile(5, 0x283343),
    pine = tile(0, 0x754e33);
  const sides = [-1, 1],
    circle = (a, r, y) => [r * sin(a), y, r * cos(a)];
  // Each block is cut on a radial grid whose number of segments grows
  // with radius. Tile relief, wet lacquer, brass inlay and a reflected
  // veil of green light share the same tangent-space grooves.
  function platform(time) {
    const m = new T.MeshPhongMaterial({ map: Art.maps[0], specular: 0x769fb8, shininess: 47 });
    m.onBeforeCompile = (s) => {
      s.uniforms.polarTime = time;
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>',`
        #include <map_pars_fragment>
        uniform float polarTime;
        float stroke(float d,float w){
          return 1.-smoothstep(w,w+max(fwidth(d),.009),abs(d));
        }
        vec3 saltStone(vec2 p,vec2 corner){
          return texture2D(map,corner+vec2(.637,.957)*abs(fract(p*.5)-.5)).rgb;
        }
      `)
          .replace(
            "#include <map_fragment>",
            `
        vec2 p=(vMapUv-.5)*18.78;
        float a=atan(p.x,p.y),r=max(.0001,length(p));
        float band=floor((r+.145)/.814);
        float sectors=8.+floor(band*.574)*8.;
        vec2 cell=vec2((r+.145)/.814, (a/6.2831853+.5)*sectors+.5*mod(band,2.));
        float dice=fract(sin(dot(floor(cell),vec2(21.849,174.4)))*742.3);
        vec3 cut=saltStone(p*.637+vec2(dice*.517,0.),vec2(.341,.014));
        vec3 seam=saltStone(p*1.678,vec2(.67,.008));
        vec3 stone=saltStone(p*.258+seam.r*.13,vec2(.008,.508));
        vec2 bevel=(.5-abs(fract(cell)-.5))*vec2(.814,6.2831853*r/sectors);
        float gap=min(bevel.x,bevel.y)+.043*(cut.g-.19);
        float carved=smoothstep(.009,.041,gap);
        float edge=carved*(1.-smoothstep(.061,.12,gap));
        float sea=.46+.54*cos(a*8.);
        float cross=abs(sin(a*4.))*.47;
        float crest=stroke(r-6.636-.14*cos(a*24.),.012);
        crest+=stroke(r-6.636+.14*cos(a*24.),.012);
        float braid=stroke(r-8.483,.043)+stroke(r-7.924,.025)+stroke(r-6.843,.041)
              +stroke(r-6.429,.041)+stroke(r-3.959,.022)+stroke(r-1.514,.051);
        float star=stroke(r-1.75-4.46*pow(sea,18.),.039)+stroke(r-1.531-2.27*pow(sea,4.),.021);
        float scale=stroke(r-1.007,.081)+stroke(r-.698,.017);
        float metal=clamp(braid+.53*star+.723*crest+scale,0.,1.);
        float pock=.48*stone.r+.4*cut.r+.37*seam.g;
        float sheet=1.-smoothstep(.096,.28,pock+sin(p.y*1.31+p.x*.716)*.01);
        float bronze=clamp(.46+.41*dice+cut.g,0.,1.);
        vec3 base=mix(cut,stone,.417)*vec3(.357,.524,.658)*(.62+.57*dice);
        base=mix(base,vec3(.041,.067,.077),.239);
        base=mix(base,vec3(.021,.049,.067),smoothstep(7.46,8.884,r));
        base*=(.53+.46*carved+.13*edge)*(.89+.14*sea);
        base*=1.-.42*stroke(r-6.638,.184);
        base=mix(base,vec3(.37,.219,.073)*bronze,metal);
        float caustic=.61+.33*cos(p.x*1.515+2.63*seam.b+sin(p.y*.457-polarTime*.33));
        float sheen=sheet*(.61+.32*caustic);
        vec3 sky=vec3(.036,.152,.145)*sheen*caustic*smoothstep(-4.,8.,p.y);
        float amber=.72*smoothstep(4.2,9.5,abs(p.x))*exp(-abs(p.y-1.82+seam.g)*.682);
        diffuseColor.rgb=base*(1.-.25*sheet);
        totalEmissiveRadiance+=sky+vec3(.54,.169,.012)*amber*sheen;
        totalEmissiveRadiance+=vec3(.034,.143,.182)*crest+.03*metal;
        float relief=.39*pock+.058*edge+.054*carved-.047*metal;
      `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),0.)*.914);
      `,
          )
          .replace(
            "#include <specularmap_fragment>",
            `
        #include <specularmap_fragment>
        specularStrength*=.12+.61*metal+.747*sheet;
      `,
          );
    };
    const mesh = new T.Mesh(new T.CircleGeometry(9.39, 112), m);
    mesh.rotation.x = -pi / 2;
    mesh.receiveShadow = true;
    return mesh;
  }
  function quay(f) {
    f.turn(
      ash,
      0,
      0,
      0,
      [
        [-2.138, 10.085],
        [-0.984, 9.727],
        [-0.796, 9.622],
        [-0.649, 9.41],
        [-0.254, 9.363],
        [-0.08, 9.294],
      ],
      1,
      72,
    );
    for (const [r, w, h, paint] of [
      [9.41, 0.123, -0.302, dark],
      [9.392, 0.054, -0.137, gold],
      [9.167, 0.055, 0.041, umber],
      [8.985, 0.026, 0.021, rim],
      [8.937, 0.019, 0.022, cold],
    ])
      f.hoop(paint, 0, h, 0, r, w, pi / 2, 0, 0, 112);
    for (let i = 0; i < 80; i++) {
      const a = (tau * i) / 80;
      f.box(
        i % 10 === 0 ? deep : i % 3 === 0 ? ash : granite,
        ...circle(a, 9.35, -0.027),
        0.703,
        0.213,
        0.471,
        0,
        a,
      );
      f.box(
        i % 5 === 0 ? rim : gold,
        ...circle(a, 8.731, 0.013),
        0.058,
        0.016,
        i % 5 === 0 ? 0.419 : 0.232,
        0,
        a,
      );
      if (i % 2 === 0) {
        f.box(dark, ...circle(a, 9.347, 0.093), 0.084, 0.088, 0.487, 0, a);
        f.rock(gold, ...circle(a, 9.39, 0.148), 0.087, 0.071, 0.117);
      }
    }
    // A rose with inlaid points and shield-shaped devices at each port.
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        tip = circle(a, i % 2 ? 2.851 : 3.721, 0.023),
        center = circle(a, 0.21, 0.028);
      const left = circle(a - 0.117, 1.308, 0.024),
        right = circle(a + 0.117, 1.308, 0.024);
      f.face(i % 2 ? dark : umber, [tip, left, center]);
      f.face(i % 2 ? deep : gold, [center, right, tip]);
      f.rock(i % 2 ? iron : cold, ...circle(a, 1.313, 0.047), 0.135, 0.08, 0.14);
      if (i % 2) continue;
      const p = circle(a, 8.25, 0.056);
      f.hoop(umber, ...p, 0.271, 0.046, pi / 2);
      f.hoop(gold, ...p, 0.182, 0.022, pi / 2);
      f.box(i % 4 ? cold : rim, ...circle(a, 8.25, 0.064), 0.175, 0.044, 0.177, 0, a + pi * 0.25);
    }
    f.rod(deep, 0, 0.028, 0, 0.69, 0.062, 0.69);
    f.hoop(rim, 0, 0.067, 0, 0.343, 0.042, pi / 2);
    f.rock(cold, 0, 0.078, 0, 0.31, 0.103, 0.311);
  }

  function cable(f, a, b, sag, r = 0.041, paint = umber) {
    const path = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16;
      path.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
        r,
      ]);
    }
    f.sweep(paint, path, 6);
  }
  function lighthouse(f, x, z, scale, beacon = true) {
    const s = scale;
    const pos = (a, r, y) => [x + s * r * sin(a), y * s, z + s * r * cos(a)];
    const tower = (mat, profile, n = 12) =>
      f.turn(
        mat,
        x,
        0,
        z,
        profile.map(([h, r]) => [s * h, s * r]),
        1,
        n,
      );
    const ring = (mat, r, y, w = 0.06) => f.hoop(mat, x, y * s, z, r * s, w * s, pi / 2, 0, 0, 20);
    tower(
      ash,
      [
        [-2, 2.73],
        [-0.31, 2.42],
        [-0.22, 2.166],
        [0.51, 1.86],
        [0.68, 1.973],
        [0.76, 1.95],
        [0.9, 1.38],
      ],
      14,
    );
    tower(granite, [
      [0.71, 1.347],
      [1.18, 1.324],
      [1.281, 1.186],
      [3.314, 0.883],
      [4.291, 0.712],
      [4.453, 1.027],
      [4.67, 1.194],
    ]);
    tower(deep, [
      [2.45, 1.071],
      [2.63, 1.067],
      [2.675, 1.02],
      [3.274, 0.935],
      [3.43, 0.997],
      [3.535, 0.989],
    ]);
    for (const [r, y] of [
      [1.95, 0.69],
      [1.34, 1.01],
      [1.084, 2.52],
      [0.986, 3.48],
      [1.168, 4.66],
      [0.903, 4.93],
    ])
      ring(gold, r, y, 0.081);
    for (let j = 0; j < 8; j++) {
      const a = (j * pi) / 4;
      f.box(ash, ...pos(a, 1.22, 1.58), 0.311 * s, 1.811 * s, 0.432 * s, -0.183, a);
      f.box(iron, ...pos(a, 1.32, 1.73), 0.123 * s, 1.376 * s, 0.293 * s, -0.218, a);
      f.box(dark, ...pos(a, 1.182, 2.372), 0.173 * s, 0.272 * s, 0.173 * s, 0, a);
      f.rock(gold, ...pos(a, 1.256, 2.381), 0.151 * s, 0.214 * s, 0.184 * s);
      f.box(dark, ...pos(a, 0.872, 3.94), 0.187 * s, 0.54 * s, 0.142 * s, 0, a);
      f.box(windowLight, ...pos(a, 0.947, 3.961), 0.102 * s, 0.399 * s, 0.041 * s, 0, a);
      f.box(iron, ...pos(a, 1.185, 4.872), 0.051 * s, 0.462 * s, 0.051 * s, 0, a);
      f.rock(rim, ...pos(a, 1.185, 5.1), 0.097 * s, 0.098 * s, 0.097 * s);
      f.box(umber, ...pos(a, 0.693, 5.523), 0.091 * s, 1.671 * s, 0.078 * s, 0, a);
      f.beam(gold, pos(a, 0.676, 5.031), pos(a + 0.738, 0.688, 6.004), 0.038 * s);
    }
    ring(umber, 1.175, 5.069, 0.029);
    tower(dark, [
      [4.63, 1.224],
      [4.75, 1.216],
      [4.81, 0.796],
      [4.993, 0.771],
    ]);
    tower(gold, [
      [6.061, 0.738],
      [6.166, 1.127],
      [6.235, 1.116],
      [6.252, 0.973],
    ]);
    tower(jade, [
      [6.254, 0.961],
      [6.715, 0.471],
      [7.192, 0.269],
      [7.445, 0.021],
    ]);
    ring(rim, 0.535, 6.716, 0.069);
    ring(gold, 0.287, 7.196, 0.05);
    f.rod(gold, x, 7.618 * s, z, 0.064 * s, 1.176 * s, 0.063 * s);
    f.hoop(gold, x, 7.681 * s, z, 0.296 * s, 0.05 * s, 0.268, 0.519, 0, 14);
    f.orb(pale, x, 7.716 * s, z, 0.218 * s, 0.276 * s, 0.218 * s);
    tower(beacon ? windowLight : cold, [
      [4.94, 0.368],
      [5.47, 0.587],
      [6.084, 0.387],
    ]);
    ring(bronzeLight(beacon), 0.71, 5.49, 0.073);
    if (beacon) {
      f.glow(x, 5.465 * s, z + 0.54 * s, 0xff9829, 5.436 * s, 0.814);
      f.glow(x, 5.591 * s, z + 0.743 * s, 0xffdd8d, 3.213 * s, 0.914);
    }
  }
  const bronzeLight = (on) => (on ? pale : lit(0xb1fcff));
  function turret(f, s) {
    const x = 10.7 * s,
      z = -1.82;
    f.turn(
      granite,
      x,
      0,
      z,
      [
        [-1.96, 1.977],
        [-0.51, 1.74],
        [0.276, 1.48],
        [0.554, 1.263],
        [0.628, 1.283],
      ],
      1,
      16,
    );
    f.turn(
      iron,
      x,
      0,
      z,
      [
        [0.546, 1.372],
        [0.694, 1.347],
        [0.748, 1.081],
        [0.866, 1.038],
      ],
      1,
      16,
    );
    f.hoop(gold, x, 0.678, z, 1.333, 0.074, pi / 2);
    f.hoop(deep, x, 0.846, z, 0.988, 0.126, pi / 2);
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      f.box(
        i % 2 === 0 ? gold : dark,
        x + sin(a) * 1.139,
        0.69,
        z + cos(a) * 1.139,
        0.132,
        0.438,
        0.347,
        0,
        a,
      );
      f.rock(amber, x + sin(a) * 1.243, 0.92, z + cos(a) * 1.243, 0.118, 0.183, 0.113);
    }
    for (const v of sides) {
      f.beam(pine, [x, 0.315, z + v * 0.443], [s * 8.91, 0.071, z + v * 0.443], 0.242, 0.193);
      f.beam(iron, [x, 0.12, z + v * 0.812], [s * 9.251, 0.012, z + v * 0.722], 0.184, 0.1);
    }
  }
  const amber = lit(0xff9128);
  function island(f, rng, x, z, k = 1) {
    for (let j = 0; j < 15; j++) {
      const a = rng() * tau,
        dist = rng() * 3;
      const cx = x + sin(a) * k * dist,
        cz = z + cos(a) * k * dist;
      const y = k * (rng() * 0.727 - 0.178),
        h = (1.47 + rng() * 0.873) * k,
        w = (0.89 + rng() * 1.07) * k;
      const turn = rng() * pi;
      f.rock(j % 3 ? ash : granite, cx, y - 0.871, cz, w * 1.76, h, w, 0.361, turn, 0.23);
      if (j % 3 === 1)
        f.rock(white, cx, y + h * 0.32 - 0.701, cz, w * 0.977, 0.083 * k, w * 0.681, 0.219, turn, 0.277);
    }
  }
  function entrance(f, s) {
    const a = s * 2.337;
    const [x, , z] = circle(a, 10.102, 0);
    f.turn(ash, x, 0, z, [
      [-1.9, 1.29],
      [-0.112, 0.895],
      [0.086, 0.726],
      [0.291, 0.653],
      [1.601, 0.397],
      [1.736, 0.609],
      [1.88, 0.631],
    ]);
    for (let j = 0; j < 4; j++) {
      const t = a + pi * 0.5 * j;
      f.box(deep, x + sin(t) * 0.461, 1.041, z + cos(t) * 0.461, 0.193, 1.8, 0.17, -0.168, t);
      f.tip(gold, x + sin(t) * 0.498, 2.26, z + cos(t) * 0.498, 0.16, 1.445, 0.16);
    }
    f.hoop(gold, x, 1.816, z, 0.644, 0.063, pi / 2);
    f.hoop(umber, x, 0.346, z, 0.735, 0.076, pi / 2);
    f.rock(windowLight, x, 2.173, z, 0.843, 1.11, 0.811);
    f.rock(pale, x, 2.161, z, 0.767, 0.773, 0.931);
    f.glow(x, 2.213, z + 0.232, 0xff8d2c, 3.197, 0.943);
    return [x, 1.79, z];
  }
  function shore() {
    const f = new Form(),
      rnd = random(46811);
    Art.surfWater(f, true, true, true);
    f.group.add(platform(f.group.userData.seaTime));
    quay(f);
    for (const s of sides) {
      island(f, rnd, s * 13.126, -7.37, 1.416);
      lighthouse(f, s * 13.126, -7.37, 1.071);
      turret(f, s);
      const start = entrance(f, s);
      cable(f, start, [s * 12.147, 3.013, -6.788], 1.31, 0.051);
      cable(f, start, [s * 13.107, 5.481, -7.532], 1.064, 0.043);
      cable(f, [s * 10.776, 0.87, -1.67], [s * 12.89, 3.624, -7.045], 0.933, 0.076);
      for (const a of [0.645, 1.057, 1.319, 2.808]) {
        const b = a * s;
        const [x, , z] = circle(b, 9.461, 0);
        f.turn(iron, x, 0, z, [
          [-0.231, 0.38],
          [0.046, 0.38],
          [0.177, 0.261],
          [0.431, 0.251],
          [0.57, 0.381],
          [0.633, 0.365],
        ]);
        f.hoop(gold, x, 0.193, z, 0.271, 0.046, pi / 2);
        f.rod(deep, x, 0.636, z, 0.51, 0.071, 0.507);
        f.rock(cold, x, 0.704, z, 0.202, 0.144, 0.201);
      }
      cable(f, circle(0.645 * s, 9.46, 0.54), circle(1.057 * s, 9.46, 0.54), 0.29);
      for (let j = 0; j < 4; j++) {
        const a = s * (j * 0.751 + 0.457),
          r = 28 + rnd() * 8;
        const [x, , z] = circle(a, r, 0);
        island(f, rnd, x, z, 1.78);
        lighthouse(f, x, z, j % 2 ? 0.636 : 0.813, false);
      }
    }
    return f.bake();
  }
  const sky = [0x030b21, 0x154966, 0x88e6d8, 0xffce84, 0x16294b, 0x5790a6, 0x083044, 0x96e9ed, 0x193753];
  return { shore, sky, lighthouse, island };
})();
