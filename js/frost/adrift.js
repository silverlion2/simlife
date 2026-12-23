"use strict";
// A snapped convoy barque. The chamfered perimeter matches the movement
// limits, leaving an uninterrupted deck between the broken spars.
Art.adrift = (() => {
  const { Form, tile, T, pi, tau, alloy, lit, random } = Art;
  const { mount, chain, crest, leaf } = Art.craft;
  const { cos, sin } = Math;
  const signs = [-1, 1];
  const wood = tile(0, 0x8d624a),
    oak = tile(0, 0xad7548),
    tar = tile(0, 0x402e2a),
    chip = tile(0, 0xd4a069);
  const rope = 0xac8059,
    hide = 0x71402a,
    wet = 0x463639;
  const steel = alloy(0x2a3040),
    slate = alloy(0x4f586a),
    gold = alloy(0xdd9d50),
    brass = alloy(0x996036),
    marine = alloy(0x417c78);
  const pale = lit(0xffdf8c),
    lamp = lit(0xff9a33),
    soot = 0x171522;
  const merchant = [0x256953, 0xa13625, 0xd98934, 0x305998];
  const north = 10.797,
    east = 10.933,
    bevel = 2.469;
  const shape = [
    [-east + bevel, -north],
    [east - bevel, -north],
    [east, -north + bevel],
    [east, north - bevel],
    [east - bevel, north],
    [-east + bevel, north],
    [-east, north - bevel],
    [-east, -north + bevel],
  ];
  function deck(time) {
    const points = [],
      uv = [],
      index = [];
    for (const [j, [x, z]] of shape.entries()) {
      points.push(x, 0, z);
      uv.push(0.5 + x / (2 * east), 0.5 - z / (2 * north));
      if (j > 1) index.push(0, j, j - 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mat = new T.MeshPhongMaterial({ map: Art.maps[8], specular: 0x6f89a8, shininess: 69 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.downpour = time;
      s.uniforms.damp = { value: Art.maps[0] };
      s.fragmentShader =
        `
        uniform float downpour;
        uniform sampler2D damp;
        vec3 spray(vec2 p){
          return texture2D(damp,vec2(.341,.011)+abs(fract(p*.5)-.5)*vec2(.639,.954)).rgb;
        }
        float drops(vec2 p){
          vec2 cell=floor(p);
          float h=fract(sin(dot(cell,vec2(8.71,39.201)))*314.71);
          vec2 v=fract(p)-.29-h*.426;
          float t=fract(downpour*(1.773+.761*h)+h*17.);
          float d=length(v);
          float dx=d-t*.262;
          return sin(dx*86.)*exp(-abs(dx)*36.)*(1.-t)*step(.521,h);
        }
      ` +
        s.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          vec2 p=(vMapUv-.5)*vec2(21.866,21.594);
          vec3 board=diffuseColor.rgb;
          float luminancePlank=dot(board,vec3(.23,.68,.09));
          vec3 pore=spray(p*.83+.27);
          vec3 puddle=spray(p*.169+.257);
          vec3 grain=spray(p*vec2(.447,1.352)+.639);
          float wet=1.-smoothstep(.132,.213,puddle.g+pore.r*.209+grain.b*.104);
          float ripple=drops(1.017*p)+drops(p*1.613+.471);
          float edge=max(abs(p.x),abs(p.y));
          float ring=1.-smoothstep(3.82,4.19,length(p+vec2(0.,-.252)));
          float iron=smoothstep(.42,.614,board.b/(board.r+.023));
          float sky=(.106+.782*wet)*(.63+.55*grain.g);
          float flicker=.939+.089*sin(8.36*downpour);
          float amber=exp(-.928*abs(11.-abs(p.x))-.966*abs(mod(p.y+3.338,6.676)-3.338+(pore.r-.164)*3.8));
          float relief=luminancePlank*(.758-.536*wet)+pore.g*.116+.192*ripple*wet+.031*iron;
          vec3 silver=vec3(.057,.148,.217)*(1.+.578*ripple);
          diffuseColor.rgb=mix(board,vec3(luminancePlank),.432-.21*ring)*vec3(.47,.509,.576);
          diffuseColor.rgb*=(.92-.352*wet)*(1.-.381*smoothstep(9.,11.12,edge));
          totalEmissiveRadiance+=silver*sky*.646;
          totalEmissiveRadiance+=amber*vec3(1.,.289,.057)*flicker*(.287+.687*wet);
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),0.)*1.086);
        `,
          )
          .replace(
            "#include <specularmap_fragment>",
            `
          #include <specularmap_fragment>
          specularStrength*=.073+.309*iron+.715*wet;
        `,
          );
    };
    const plane = new T.Mesh(geo, mat);
    plane.receiveShadow = true;
    return plane;
  }
  function cable(f, c, a, b, sag, w = 0.043) {
    const pts = Array.from({ length: 11 }, (_, i) => {
      const u = i / 10;
      return [
        a[0] + (b[0] - a[0]) * u,
        a[1] + (b[1] - a[1]) * u - sin(pi * u) * sag,
        a[2] + (b[2] - a[2]) * u,
        w,
      ];
    });
    f.sweep(c, pts, 6);
  }
  function lampPost(f, x, z, h) {
    f.turn(
      brass,
      x,
      0,
      z,
      [
        [-0.359, 0.37],
        [0.073, 0.385],
        [0.145, 0.324],
        [0.387, 0.212],
        [h - 0.301, 0.164],
        [h - 0.158, 0.223],
        [h - 0.073, 0.201],
        [h, 0.358],
      ],
      1,
      10,
    );
    f.rod(steel, x, h, z, 0.924, 0.094, 0.923);
    f.turn(
      lamp,
      x,
      h,
      z,
      [
        [0.024, 0.324],
        [0.364, 0.398],
        [0.743, 0.344],
        [0.838, 0.267],
      ],
      1,
      8,
    );
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8,
        y = sin(a),
        v = cos(a);
      f.sweep(
        j % 2 ? steel : brass,
        [
          [x + y * 0.316, h - 0.008, z + 0.316 * v, 0.041],
          [x + y * 0.404, h + 0.416, z + v * 0.404, 0.035],
          [x + y * 0.33, h + 0.842, z + 0.33 * v, 0.042],
        ],
        6,
      );
      f.beam(
        pale,
        [x + y * 0.346, h + 0.242, z + 0.346 * v],
        [x + y * 0.365, h + 0.673, z + 0.365 * v],
        0.034,
      );
    }
    f.turn(
      marine,
      x,
      h,
      z,
      [
        [0.841, 0.467],
        [0.909, 0.472],
        [1.174, 0.143],
        [1.226, 0.137],
        [1.397, 0.008],
      ],
      1,
      8,
    );
    for (const [y, r] of [
      [-0.391, 0.201],
      [-0.111, 0.235],
      [0.072, 0.374],
      [0.802, 0.371],
      [0.933, 0.447],
      [1.167, 0.162],
    ])
      f.hoop(gold, x, h + y, z, r, 0.029, pi / 2);
    f.glow(x, h + 0.466, z, 0xff8026, 3.04, 0.872);
    f.glow(x, h + 0.474, z, 0xffd584, 1.318, 0.682);
  }
  function gunnel(f, rng) {
    for (const [i, [x, z]] of shape.entries()) {
      const [xx, zz] = shape[(i + 1) % 8],
        dx = xx - x,
        dz = zz - z;
      const span = Math.hypot(dx, dz);
      const at = (t, h, w = 0) => [x + dx * t - (w * dz) / span, h, z + dz * t + (w * dx) / span];
      for (let j = 0; j < 5; j++) {
        const y = -0.172 - 0.344 * j,
          w = 0.064 - 0.057 * j;
        f.beam(j % 2 ? wood : tar, at(-0.008, y, w), at(1.008, y, w), 0.449, 0.452);
      }
      f.beam(oak, at(0, 0.016), at(1, 0.016), 0.299, 0.295);
      f.beam(gold, at(0, 0.158, 0.119), at(1, 0.158, 0.119), 0.071, 0.063);
      for (let j = 0; j < Math.round(span / 0.38); j++) {
        const u = j / Math.round(span / 0.38);
        f.rock(j % 4 ? steel : brass, ...at(u, 0.167), 0.081, 0.077, 0.083);
      }
      const n = i % 2 ? 2 : 8;
      for (let j = 0; j < n; j++) {
        const u = j / n,
          v = (j + 1) / n;
        const p = at(u, 0);
        const h = i === 0 ? 0.142 : j === 3 || j === 6 ? 0.22 : 0.832;
        f.beam(tar, at(u, -1.097), at(u, h + 0.168), 0.266, 0.273);
        for (const d of [0.184, h + 0.094]) f.box(steel, p[0], d, p[2], 0.308, 0.113, 0.327);
        f.rod(brass, p[0], h + 0.137, p[2], 0.336, 0.109, 0.333);
        if (h > 0.43 && j !== 2 && j !== 5) {
          f.beam(wood, at(u, 0.749), at(v, 0.749), 0.176, 0.171);
          cable(f, rope, at(u, 0.621, 0.018), at(v, 0.621, 0.018), 0.224, 0.041);
          if (j % 2 === 0) chain(f, brass, at(u, 0.693, -0.041), at(v, 0.693, -0.041), 0.189, 0.086, 12);
        } else if (i === 0 || j === 2 || j === 5) {
          for (let k = 0; k < 5; k++) {
            const q = u + (0.049 + 0.897 * rng()) / n;
            const tan = rng() - 0.5;
            f.beam(
              k % 2 ? chip : tar,
              at(q, 0.118),
              at(q + tan * 0.039, 0.128 + rng() * 0.517, -0.556 * rng()),
              0.089 + 0.113 * rng(),
              0.135,
            );
          }
        }
        if (j % 2 === 1) {
          f.hoop(brass, p[0], h * 0.519, p[2], 0.226, 0.054, 0, (i * pi) / 4);
          f.hoop(steel, p[0], h * 0.488 - 0.176, p[2], 0.191, 0.041, 0, pi / 2 + (i * pi) / 4);
        }
      }
    }
  }
  function swivel(f, s, z) {
    const x = s * 11.519;
    f.box(tar, x, -0.076, z, 1.482, 0.347, 2.019);
    f.rod(steel, x, 0.198, z, 1.433, 0.434, 1.423);
    f.hoop(gold, x, 0.383, z, 0.681, 0.041, pi / 2);
    for (const k of signs) {
      f.box(wood, x, 0.768, z + 0.451 * k, 1.348, 0.713, 0.193, 0, 0, s * 0.157);
      f.rod(brass, x, 0.877, z + 0.563 * k, 0.392, 0.136, 0.392, pi / 2);
      f.rock(slate, x, 0.884, z + 0.666 * k, 0.187, 0.211, 0.177);
    }
    f.turn(
      steel,
      x,
      0.942,
      z,
      [
        [-0.804, 0.096],
        [-0.648, 0.354],
        [-0.133, 0.421],
        [0.436, 0.384],
        [1.317, 0.268],
        [1.692, 0.293],
        [1.791, 0.334],
        [1.814, 0.244],
        [1.526, 0.203],
        [1.494, 0.013],
      ],
      1,
      16,
      0,
      0,
      -s * (pi * 0.5 - 0.119),
    );
    for (const j of [-0.413, 0.117, 1.422, 1.764])
      f.hoop(
        j === 1.422 ? brass : gold,
        x + j * s,
        0.942 + j * 0.118,
        z,
        j < 1 ? 0.41 : 0.299,
        0.042,
        0,
        pi / 2,
        0.119 * s,
      );
    for (let j = 0; j < 4; j++)
      f.orb(
        steel,
        x + 0.213 * s * (j % 2),
        0.222 + 0.34 * (j === 3),
        z + 0.974 - (j % 3) * 0.342,
        0.373,
        0.373,
        0.373,
      );
    cable(f, rope, [s * 10.869, 0.339, z - 1.11], [x, 0.543, z - 0.347], 0.291);
  }
  function mast(f, s, rng) {
    const x = s * 11.049,
      z = -7.493;
    const a = [x, -1.31, z],
      b = [14.271 * s, 5.816, -7.963];
    const at = (u) => a.map((v, k) => v + (b[k] - v) * u);
    f.beam(wood, a, b, 0.872, 0.871, true);
    for (const u of [0.166, 0.264, 0.288, 0.521, 0.771, 0.804]) {
      f.beam(steel, at(u), at(u + 0.022), 0.933, 0.93, true);
      f.beam(brass, at(u + 0.021), at(u + 0.029), 0.946, 0.946, true);
    }
    for (let j = 0; j < 14; j++) {
      const a = (j * tau) / 14,
        u = 0.962 + rng() * 0.154;
      const e = at(0.927);
      e[0] += 0.294 * sin(a);
      e[2] += 0.314 * cos(a);
      const end = at(u);
      end[0] += 0.418 * sin(a);
      end[2] += 0.447 * cos(a);
      f.beam(j % 2 ? oak : chip, e, end, 0.176, 0.144);
    }
    f.beam(tar, [s * 12.287, 3.422, -11.097], [s * 14.411, 4.691, -3.779], 0.22, 0.217, true);
    // Hanging halyards and torn strips of sail lie entirely outboard.
    for (let j = 0; j < 12; j++) {
      const a = j / 12,
        b = (j + 1) / 12,
        h = 1.183 + rng() * 0.981;
      const p = (u, k) => [
        s * (12.286 + 2.126 * u + k * 0.964),
        3.36 + 1.268 * u - k * h,
        -11.025 + u * 7.217 - 0.816 * k,
      ];
      f.face(j % 4 ? 0x722630 : 0x9f4032, [p(a, 0), p(b, 0), p(b, 1), p(a, 0.753 + rng() * 0.468)]);
    }
    for (const d of [-1, 1]) {
      cable(f, rope, at(0.796), [s * 10.911, 0.421, z + 8.503 * d], 1.311, 0.059);
      cable(f, hide, at(0.787), [s * 11.007, 0.469, z + 10.983 * d], 1.316, 0.04);
      cable(f, wet, at(0.518), [s * 10.921, 0.596, z + d * 6.256], 0.82, 0.034);
    }
    f.hoop(brass, x, 0.461, z, 0.517, 0.076, pi / 2);
    for (let j = 0; j < 4; j++)
      f.hoop(rope, x + 0.163 * s, 0.346 + j * 0.127, z, 0.513, 0.067, pi / 2, 0.117, -0.366 * s);
  }
  function wreckage(f, rng, port) {
    for (const s of signs) {
      mast(f, s, rng);
      for (const z of [-6.611, 0, 6.611]) lampPost(f, 10.943 * s, z, z ? 1.431 : 1.713);
      for (const z of [-4.172, 3.06]) swivel(f, s, z);
      for (let i = 0; i < 7; i++) {
        const x = s * (6.183 + rng() * 1.903),
          z = 11.611 + rng() * 1.542;
        f.box(i % 2 ? wood : tar, x, -0.107, z, 0.379, 0.231, 3.834, -0.462, s * (rng() * 0.519 - 0.257));
      }
      f.beam(wood, [s * 4.262, -0.311, 10.572], [s * 6.123, 1.193, 16.381], 0.51, 0.548, true);
      f.hoop(rope, s * 6.52, 0.093, 10.269, 0.369, 0.051, pi / 2);
      f.hoop(rope, s * 6.57, 0.084, 10.272, 0.271, 0.044, pi / 2);
      f.hoop(rope, s * 6.674, 0.089, 10.233, 0.154, 0.038, pi / 2);
      const x = s * 6.91;
      for (let j = 0; j < 17; j++) {
        const h = rng() * 0.541,
          z = -11.89 - rng() * 3.6;
        f.box(
          j % 3 ? wood : oak,
          x - j * 0.788 * s,
          -0.15 + h * 0.311,
          z,
          0.424 + rng() * 0.214,
          0.261,
          5.067,
          0.168 + rng() * 0.232,
          0.143 * sin(j),
          0.038,
        );
      }
      const y = port === 0 ? 4.82 : port === 3 ? 7.618 : 5.792;
      f.beam(wood, [s * 7.019, -0.53, -11.069], [s * 8.959, y, -14.621], 0.747, 0.742, true);
      f.beam(steel, [s * 8.399, y - 0.852, -14.076], [s * 8.526, y - 0.62, -14.28], 0.824, 0.828, true);
      f.hoop(brass, s * 8.957, y - 0.217, -14.584, 0.503, 0.063, pi / 2);
      f.tip(chip, s * 8.976, y + 0.475, -14.608, 0.669, 1.264, 0.643, -0.422, 0, -s * 0.537);
      const a = [s * 8.69, y - 0.583, -14.109];
      for (const end of [
        [s * 5.59, 0.234, -10.772],
        [s * 1.423, -0.112, -13.719],
        [s * 11.321, 1.977, -8.012],
      ]) {
        cable(f, rope, a, end, 1.108, 0.042);
      }
      lampPost(f, s * 7.11, -10.878, 1.937);
    }
    for (let i = 0; i < 97; i++) {
      const x = rng() * 36 - 18,
        z = rng() * 40 - 20;
      if (Math.abs(x) < 11.81 && Math.abs(z) < 11.116) continue;
      if (i % 5 === 1) {
        for (let j = 0; j < 3; j++)
          f.rock(
            j % 2 ? 0x263248 : 0x475858,
            x + rng(),
            -1.311,
            z + rng(),
            1.713 + rng() * 1.872,
            1.113 + rng() * 2.783,
            2.746,
            rng(),
            0.19,
            0.469 * rng(),
          );
      } else {
        f.box(
          i % 2 ? wood : tar,
          x,
          -0.379,
          z,
          0.204 + rng() * 0.223,
          0.418,
          1.098 + rng() * 2.7,
          0.224,
          rng() * pi,
          0.118,
        );
      }
    }
  }
  function merchantShip(f, port, broken) {
    const body = attachHull();
    function attachHull() {
      const scores = [
        [-8.17, 0, 1.97],
        [-7.36, 1.246, 1.201],
        [-5.147, 2.047, 1.107],
        [-2.232, 2.378, 0.907],
        [2.91, 2.265, 0.971],
        [5.318, 2.03, 1.512],
        [6.843, 1.607, 2.281],
        [7.252, 1.448, 2.46],
      ];
      const v = (s, i, h) => [
        s * scores[i][1] * (0.69 + 0.31 * h),
        scores[i][2] * h - (1 - h) * 1.932,
        scores[i][0],
      ];
      for (const s of signs) {
        for (let i = 0; i < scores.length - 1; i++) {
          const j = i + 1;
          for (let k = 0; k < 4; k++)
            f.face(k % 2 ? tar : wood, [
              v(s, i, k / 4),
              v(s, j, k / 4),
              v(s, j, (k + 1) / 4),
              v(s, i, (k + 1) / 4),
            ]);
          for (const k of [0.61, 0.913, 1]) f.beam(k === 1 ? brass : tar, v(s, i, k), v(s, j, k), 0.134);
          f.face(oak, [v(1, i, 1), v(-1, i, 1), v(-1, j, 1), v(1, j, 1)]);
        }
        f.box(merchant[port], s * 0.752, 2.071, 5.181, 1.516, 0.861, 2.632);
        f.box(tar, s * 0.775, 2.66, 5.163, 1.631, 0.327, 2.854);
        f.box(pale, s * 1.107, 2.024, 6.588, 0.893, 0.293, 0.123);
        f.rock(lamp, 1.818 * s, 1.612, -5.313, 0.194, 0.468, 0.22);
      }
      f.beam(oak, [0, 1.316, -6.557], [0, 2.943, -11.263], 0.214, 0.218, true);
      return f;
    }
    const rng = random(447 + port);
    for (let i = 0; i < 3; i++) {
      const z = i * 3.61 - 3.411;
      const height = [9.287, 11.618, 7.887][i],
        a = broken ? 0.318 * i : 0.036;
      const v = (h) => [sin(a) * h, h * cos(a) + 0.718, z - 0.116 * h];
      const n = i === 1 ? 3 : 2;
      f.beam(tar, v(0), v(height), 0.219, 0.222, true);
      for (let k = 0; k < n; k++) {
        const y = height - k * 2.938 - 0.917,
          w = (i === 1 ? 2.774 : 2.369) + k * 0.343;
        const q = (t, b) => [
          v(y)[0] + w * (t * 2 - 1) - 0.466 * b,
          v(y)[1] - 2.396 * b + 0.198 * sin(pi * t) + 0.127 * t,
          v(y)[2] - 0.863 * sin(pi * t) * (0.342 + 0.783 * sin(pi * b)) - 0.092 * b,
        ];
        f.beam(oak, q(-0.114, 0), q(1.114, 0), 0.134, 0.133, true);
        for (let j = 0; j < 9; j++) {
          const t = j / 9,
            u = (j + 1) / 9;
          const sail =
            j === 0 || j === 8 || k === 0 ? merchant[port] : [0xa9b9ab, 0xc59067, 0xd5a576, 0xa7b5cc][port];
          if (broken && rng() < 0.255) continue;
          for (let b = 0; b < 4; b++) {
            const end = b === 3 && broken ? 0.739 + rng() * 0.374 : (b + 1) / 4;
            f.face(sail, [q(t, b / 4), q(u, b / 4), q(u, end), q(t, end)]);
          }
        }
      }
      for (const s of signs) cable(f, wet, [s * 2.091, 1.143, z - 1.438], v(height - 0.512), 0.714, 0.039);
      cable(f, wet, v(height - 0.116), [0, 2.184, i === 0 ? -10.187 : 6.889], 0.311, 0.04);
      const [x, y, b] = v(height);
      f.face(merchant[port], [
        [x, y, b],
        [x, y - 0.916, b],
        [x + 2.317, y - 0.246, b + 0.327],
      ]);
    }
    return body.bake();
  }
  return function adrift(g) {
    const f = new Form(),
      port = g.wreck.port;
    const rng = random(96724 + port);
    Art.surfWater(f, true, true);
    f.group.add(deck(f.group.userData.seaTime));
    gunnel(f, rng);
    wreckage(f, rng, port);
    for (const [i, [x, z, a, turn]] of [
      [-22.438, -14.123, 0.76, -0.682],
      [17.219, -23.314, -1.231, 0.121],
      [23.221, 5.647, -0.887, 0.517],
      [-8.241, 26.331, 1.446, -0.116],
      [-21.714, 11.691, -0.762, 0.291],
    ].entries()) {
      const ship = merchantShip(new Form(), port, i % 2 === 0);
      ship.position.set(x, -0.521 - Math.abs(turn) * 1.18, z);
      ship.rotation.set(0.063, a, turn, "YXZ");
      f.group.add(ship);
    }
    return f.bake();
  };
})();
