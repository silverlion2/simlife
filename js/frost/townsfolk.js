"use strict";
// Portrait-specific street rigs. Local +Z faces the visitor. Cloth, hair and
// tools are attached to the same bones as the walk and greeting animations.
Art.neighbor = (() => {
  const { T, pi, tau, Form, alloy, chased, lit } = Art;
  const { leaf, brooch, chain, mount, crest } = Art.craft;
  const gold = alloy(0xdba458),
    bronze = chased(0xb77b38),
    pearl = alloy(0xe8c98a),
    steel = chased(0x718298),
    leather = 0x42261d,
    saddle = 0x7c482b,
    black = 0x201820,
    paper = 0xe7cca3,
    ink = 0x2c191b;
  const both = [-1, 1];
  // Skin, mane, highlights, coat, trim, lining, iris, stature, shoulder breadth.
  const styles = [
    [0xc7895e, 0x302521, 0x948778, 0x1c3975, 0xc99b50, 0x122643, 0x48311b, 1.073, 1.12],
    [0x985335, 0x231514, 0x533024, 0x9e4122, 0xf4d596, 0x61201a, 0x301c12, 0.967, 1.017],
    [0xe6a974, 0x211719, 0x492b1b, 0x274737, 0xc3ad66, 0x152b21, 0x42271c, 1.04, 0.927],
    [0xe7a171, 0x86361e, 0xe47b33, 0xa7591c, 0xe0be7d, 0x512220, 0x365558, 1.037, 1.025],
    [0xb5774e, 0x827262, 0xdec8ac, 0x772132, 0xc59046, 0x471a22, 0x3b291e, 0.934, 1.016],
    [0xd58c66, 0x402620, 0x97502a, 0x10474d, 0xc7914d, 0x132d38, 0x412219, 0.984, 0.91],
  ];
  styles.forEach((style) => {
    style[0] = Art.complexion(style[0]);
  });
  function braid(f, p, hair, shine, s) {
    let pre = p;
    for (let j = 0; j < 10; j++) {
      const t = (j + 1) * 0.1;
      const a = [
        p[0] + s * (0.056 * Math.sin(t * pi) + 0.014 * (j % 2 ? 1 : -1)),
        p[1] - t * 0.413,
        p[2] + Math.sin(t * 1.69) * 0.337,
      ];
      const size = 0.092 - 0.028 * t;
      f.beam(hair, pre, a, size, size, true);
      f.rock(hair, ...a, size * 1.16, 0.112, size * 1.27, 0.43, j * 1.218, s * (j % 2 ? 0.53 : -0.53));
      f.rock(
        shine,
        a[0] + 0.018 * (j % 2 ? 1 : -1),
        a[1],
        a[2] + size * 0.47,
        0.036,
        0.075,
        0.024,
        0.24,
        0,
        s * (j % 2 ? 0.56 : -0.56),
      );
      pre = a;
    }
    f.rod(gold, ...pre, 0.074, 0.04, 0.079);
    f.sweep(hair, [
      [...pre, 0.029],
      [pre[0], pre[1] - 0.058, pre[2], 0.039],
      [pre[0] - 0.027 * s, pre[1] - 0.118, pre[2] + 0.017, 0.002],
    ]);
  }
  function face(i, palette = null, duty = -1, features = null) {
    const [skin, hair, shine, coat, trim, lining, iris] = palette || styles[i];
    const old = i === 4,
      guard = i === 0 || i === 3,
      wide = i === 0 || i === 1 || old,
      woman = i === 1 || i === 3 || i === 5 || duty === 1;
    const f = new Form(),
      tone = Art.complexion(old ? 0x8c4c35 : i === 1 ? 0x673222 : 0xc47b58);
    const w = wide ? 1.071 : 1;
    if(features?.portrait){
      Art.visage.face(f,i,palette,features);
    }else{
    // A jaw narrower than the brow and a continuous cheek from ear to mouth.
    const cheek = new T.LatheGeometry(
      [
        [-0.147, 0.021],
        [-0.139, 0.055],
        [-0.11, 0.091 * w],
        [-0.061, 0.107 * w],
        [-0.019, 0.119 * w],
        [0.025, 0.115 * w],
        [0.057, 0.12 * w],
        [0.106, 0.107 * w],
        [0.161, 0.072],
        [0.173, 0],
      ].map(([h, r]) => new T.Vector2(r, h)),
      24,
    );
    const verts = cheek.attributes.position;
    for (let n = 0; n < verts.count; n++) {
      const u = Math.max(0, -verts.getY(n) * 7.1);
      verts.setZ(n, verts.getZ(n) + u * u * 0.026);
    }
    cheek.computeVertexNormals();
    f.mesh(cheek, skin, 0, 0, 0.008, 1, 1, wide ? 0.984 : 1.032);
    for (const d of both) {
      f.orb(skin, d * 0.119 * w, -0.026, -0.005, 0.056, 0.083, 0.047, -0.18, 0, -d * 0.18);
      f.rock(tone, d * 0.132 * w, -0.023, 0.014, 0.023, 0.048, 0.018);
      const x = d * 0.049 * w;
      const eyeZ = 0.123 - (i === 2 ? 0.003 : 0);
      const rise = i === 2 ? 0.169 * d : 0.058 * d;
      const ex = old ? 0.009 : 0;
      const eyes=features?.eyes??f;
      eyes.orb(ink, x, 0.013 + ex, eyeZ - 0.001, 0.064, 0.025, 0.015, -0.064, d * 0.408, rise);
      eyes.orb(0xffebc8, x, 0.009 + ex, eyeZ, 0.056, i === 2 ? 0.013 : 0.019, 0.014, -0.041, d * 0.408, rise);
      eyes.orb(iris, x - d * 0.003, 0.01 + ex, eyeZ + 0.007, 0.021, 0.021, 0.009, 0, d * 0.387);
      eyes.rock(black, x - d * 0.003, 0.011 + ex, eyeZ + 0.012, 0.013, 0.017, 0.006);
      eyes.rock(lit(0xffffef), x - d * 0.005, 0.015 + ex, eyeZ + 0.016, 0.0045, 0.0045, 0.0045);
      const tip = guard ? 0.043 : 0.029;
      f.sweep(
        hair,
        [
          [d * 0.017, (guard ? 0.033 : 0.041) + ex, 0.139, woman ? 0.003 : 0.006],
          [x, 0.048 + ex, 0.127, woman ? 0.006 : 0.01],
          [d * 0.077 * w, tip + 0.006 + ex, 0.108, 0.008],
          [d * 0.093 * w, 0.034 + ex, 0.093, 0.002],
        ],
        6,
      );
      // Raised cheekbones, dimples and weathered creases on older faces.
      f.orb(skin, d * 0.057, -0.026, 0.061, 0.087, 0.062, 0.068, 0, d * 0.51);
      if (i === 0 || old) {
        f.sweep(
          tone,
          [
            [x, -0.01, 0.122, 0.001],
            [d * 0.077, -0.016, 0.113, 0.0025],
            [d * 0.094, -0.009, 0.096, 0.0006],
          ],
          5,
        );
        f.beam(tone, [d * 0.029, -0.05, 0.129], [d * 0.065, -0.078, 0.103], 0.004);
      }
      if (woman) {
        f.hoop(gold, d * 0.138, -0.083, 0.013, i === 3 ? 0.012 : 0.021, 0.0035, 0, d * 0.26, 0, 12);
        f.rock(pearl, d * 0.138, -0.065, 0.014, 0.013, 0.012, 0.012);
        if (i === 3) f.rock(gold, d * 0.138, -0.12, 0.014, 0.017, 0.038, 0.019);
      }
    }
    const bridge = old ? 0.151 : 0.144;
    f.sweep(skin, [
      [0, 0.047, 0.127, 0.009],
      [0, -0.017, 0.131, 0.012],
      [0, -0.035, bridge, 0.019],
      [0, -0.046, 0.132, 0.025],
    ]);
    f.orb(skin, 0, -0.038, bridge, old ? 0.066 : 0.036, 0.033, 0.035);
    for (const d of both) f.rock(tone, 0.016 * d, -0.049, bridge + 0.002, 0.013, 0.006, 0.012);
    const smile = old || i === 1 ? 0.014 : i === 3 ? -0.004 : 0.004;
    f.sweep(
      woman ? 0x823e32 : 0x78402b,
      [
        [-0.045, -0.081 + smile, 0.106, 0.002],
        [-0.017, -0.074, 0.12, 0.006],
        [0, -0.076, 0.12, 0.005],
        [0.017, -0.074, 0.12, 0.006],
        [0.045, -0.081 + smile, 0.106, 0.002],
      ],
      6,
    );
    (features?.mouth??f).sweep(
      ink,
      [
        [-0.046, -0.081 + smile, 0.108, 0.002],
        [0, -0.081, 0.124, 0.003],
        [0.046, -0.081 + smile, 0.108, 0.002],
      ],
      5,
    );
    (features?.chin??f).orb(tone, 0, -0.086, 0.11, 0.061, 0.019, 0.027);
    }
    if (i === 0) {
      f.orb(hair, 0, -0.129, 0.002, 0.253, 0.156, 0.263);
      for (let j = 0; j < 25; j++) {
        const a = (j / 24 - 0.5) * 3.26,
          d = Math.sin(a),
          o = Math.cos(a),
          x = 0.113 * d,
          z = 0.121 * o;
        f.sweep(
          j % 4 === 0 ? 0x59483d : hair,
          [
            [x, -0.069, z, 0.015],
            [x * 1.088, -0.119, z + 0.014, 0.025],
            [x * 0.924, -0.184 + 0.039 * Math.abs(d), z, 0.02],
            [x * 0.85, -0.225 + 0.058 * Math.abs(d) + 0.014 * Math.sin(11 * j), z * 0.871, 0.003],
          ],
          6,
        );
        if (j % 2)
          f.sweep(
            shine,
            [
              [x, -0.094, z + 0.019, 0.001],
              [x * 1.15, -0.124, z + 0.032, 0.005],
              [x * 0.954, -0.167 + 0.039 * Math.abs(d), z + 0.021, 0.002],
            ],
            5,
          );
      }
    }
    if (i === 0 || old)
      for (const d of both) {
        f.sweep(hair, [
          [0, -0.062, 0.13, 0.01],
          [d * 0.034, -0.065, 0.137, 0.021],
          [d * 0.061, -0.081, 0.119, 0.015],
          [d * 0.093, -0.08, 0.078, 0.008],
          [d * 0.102, -0.052, 0.067, 0.001],
        ]);
        f.sweep(
          shine,
          [
            [d * 0.008, -0.063, 0.147, 0.002],
            [d * 0.04, -0.067, 0.151, 0.003],
            [d * 0.073, -0.082, 0.114, 0.001],
          ],
          5,
        );
      }
    f.orb(hair, 0, 0.047, -0.054, 0.273, 0.31, 0.219);
    const waves = old || i === 5 || i === 1;
    for (const d of both) {
      for (let j = 0; j < (waves ? 8 : 5); j++) {
        const a = 0.086 + 0.202 * j,
          x = 0.117 * Math.cos(a) * w * d,
          z = -0.107 * Math.sin(a) + 0.011;
        const len = waves ? 0.075 + 0.031 * (j % 4) : i === 2 ? 0.37 : 0.146;
        if (waves) f.rock(hair, x, 0.022 - 0.013 * j, z, 0.078, 0.11, 0.105, 0.24, j * 0.43);
        f.sweep(
          hair,
          [
            [x * 0.765, guard ? 0.079 : 0.142, z + 0.057, 0.022],
            [x * 1.02, guard ? 0.039 : 0.066, z + 0.064, 0.026],
            [x * 1.141, 0.013, z + 0.041, 0.022],
            [x, -len * 0.53, z, 0.026],
            [x * 1.23, -len * 0.926, z - 0.039, 0.028],
            [x, -len, z - 0.076, 0.005],
          ],
          6,
        );
        if (j % 2 === 0)
          f.sweep(
            shine,
            [
              [x, 0.093, z + 0.077, 0.005],
              [x * 1.2, 0.023, z + 0.05, 0.004],
              [x, -len * 0.54, z + 0.014, 0.001],
            ],
            5,
          );
      }
    }
    if (i === 2 || i === 5 || i === 1) {
      if (i === 2) f.orb(hair, 0, 0.133, 0.029, 0.242, 0.131, 0.177);
      for (const d of both)
        for (let j = 0; j < 5; j++) {
          const x = j * 0.013;
          f.sweep(
            j % 4 === 0 ? shine : hair,
            [
              [x * d - 0.036, 0.106, 0.057, 0.018],
              [x * d, 0.091, 0.106, 0.023],
              [d * (0.071 + x * 0.43), 0.085 - 0.005 * j, 0.112, 0.013],
              [d * (0.1 + x * 0.423), 0.066 - j * 0.013, 0.073, 0.01],
              [d * 0.112, 0.049 - j * 0.024, 0.088, 0.002],
            ],
            6,
          );
        }
    }
    // Helm, doctor's hood, flour-dusted kerchief, soft beret and sailor's badge.
    if (guard) {
      const armor = duty === 0 ? chased(0xb35c29) : i === 0 ? steel : chased(0x926339),
        crown = i === 0 ? pearl : gold;
      f.turn(
        armor,
        0,
        0,
        0,
        [
          [0.049, 0.181],
          [0.062, 0.18],
          [0.106, 0.147],
          [0.155, 0.131],
          [0.203, 0.08],
          [0.219, 0.03],
          [0.22, 0],
        ],
        1.059,
        22,
        -0.093,
      );
      f.hoop(crown, 0, 0.056, 0, 0.181, 0.007, pi * 0.5 - 0.093);
      f.sweep(
        crown,
        [
          [0, 0.073, 0.188, 0.011],
          [0, 0.144, 0.127, 0.01],
          [0, 0.206, 0.052, 0.008],
          [0, 0.22, -0.011, 0.009],
          [0, 0.192, -0.081, 0.006],
        ],
        7,
      );
      if (i === 3 || duty === 0) crest(f, gold, pearl, 0xffbe5d, 0, 0.125, 0.157, 0.033, 8);
      if (duty === 0) {
        f.sweep(
          gold,
          [
            [0, 0.118, 0.147, 0.009],
            [0, 0.248, 0.086, 0.027],
            [0, 0.255, -0.046, 0.028],
            [0, 0.148, -0.137, 0.012],
          ],
          8,
        );
        f.hoop(gold, 0, 0.089, 0, 0.161, 0.006, pi * 0.5 - 0.093);
        return f;
      }
      brooch(f, gold, 0xda9241, -0.149, 0.127, 0.012, 0.034);
      const plume = i === 0 ? 0xffecc1 : 0xbd2e1d;
      for (let j = -2; j <= 2; j++) {
        const h = 0.031 * j;
        f.sweep(
          plume,
          [
            [-0.158, 0.122, 0.004, 0.012],
            [-0.19 + h * 0.32, 0.214, 0.017, 0.026],
            [-0.28 + h * 0.17, 0.226 + h, -0.042, 0.035],
            [-0.336 + h, 0.194 + h, -0.105, 0.026],
            [-0.348 + h, 0.119 + 1.33 * h, -0.193, 0.002],
          ],
          6,
        );
      }
    } else if (i === 2) {
      f.turn(
        coat,
        0,
        0,
        -0.079,
        [
          [-0.202, 0.174],
          [-0.102, 0.149],
          [0.093, 0.156],
          [0.15, 0.142],
          [0.215, 0.053],
          [0.232, 0],
        ],
        0.712,
        14,
      );
      for (const d of both) {
        const points = [
          [0, 0.211, 0.071],
          [d * 0.109, 0.168, 0.089],
          [d * 0.171, 0.064, 0.08],
          [d * 0.19, -0.076, 0.053],
          [d * 0.176, -0.162, 0.093],
          [d * 0.211, -0.282, 0.012],
        ];
        f.sweep(
          trim,
          points.map((p) => [...p, 0.008]),
        );
        for (let j = 1; j < points.length; j++) {
          const a = points[j - 1],
            b = points[j];
          f.face(coat, [a, b, [b[0] * 0.95, b[1] - 0.035, -0.151], [a[0] * 0.95, a[1] - 0.035, -0.151]]);
        }
      }
    } else {
      const cap = i === 1 && !palette ? 0xbc4a1b : coat;
      if(features?.portrait)Art.visage.headcloth(f,i,palette);
      else{
      f.turn(
        cap,
        0,
        0.085,
        -0.018,
        [
          [0, 0.143],
          [0.042, 0.149],
          [0.066, old ? 0.211 : 0.175],
          [0.107, 0.157],
          [0.131, 0.067],
          [0.132, 0],
        ],
        1.067,
        16,
        -0.17,
        0,
        i === 5 ? -0.139 : 0.128,
      );
      f.hoop(
        i === 1 && !palette ? 0xffb45b : lining,
        0,
        0.109,
        -0.021,
        0.158,
        0.013,
        pi * 0.5 - 0.176,
        i === 5 ? 0.09 : -0.131,
      );
      }
      if (i === 5) {
        brooch(f, gold, 0xffce7b, 0.062, 0.133, 0.148, 0.028);
        f.hoop(pearl, 0.113, 0.137, 0.119, 0.008, 0.003);
        f.beam(gold, [0.113, 0.129, 0.122], [0.113, 0.101, 0.122], 0.007);
        f.sweep(gold, [
          [0.092, 0.116, 0.131, 0.004],
          [0.113, 0.098, 0.123, 0.005],
          [0.132, 0.118, 0.095, 0.004],
        ]);
      } else {
        f.rock(lining, -0.13, 0.096, -0.128, 0.119, 0.105, 0.104);
        f.sweep(cap, [
          [-0.119, 0.095, -0.15, 0.046],
          [-0.163, -0.013, -0.115, 0.055],
          [-0.155, -0.138, -0.136, 0.048],
          [-0.217, -0.242, -0.155, 0.009],
        ]);
      }
    }
    if (old) {
      for (const d of both) {
        f.hoop(gold, d * 0.061, 0.013, 0.157, 0.041, 0.0035, 0.11, 0.131 * d, 0, 20);
        f.beam(bronze, [d * 0.106, 0.008, 0.149], [d * 0.136, 0.013, 0.004], 0.006);
      }
      f.beam(gold, [-0.017, 0.012, 0.157], [0.017, 0.012, 0.157], 0.006);
    }
    return f;
  }
  function torso(i, style = styles[i],portrait=false) {
    const [skin, hair, shine, coat, trim, lining] = style;
    const armor = i === 0 || i === 3;
    const f = new Form(),
      base = armor ? steel : i === 1 ? 0xd68e50 : coat;
    f.turn(
      base,
      0,
      0,
      0,
      [
        [0.704, 0.208],
        [0.803, 0.197],
        [0.912, 0.156],
        [1.067, 0.153],
        [1.235, 0.224],
        [1.308, 0.217],
        [1.338, 0.174],
        [1.385, 0.085],
      ],
      0.728,
      14,
    );
    f.rod(skin, 0, 1.424, 0, 0.174, 0.197, 0.159);
    f.turn(
      coat,
      0,
      0,
      0,
      [
        [0.627, 0.252],
        [0.774, 0.243],
        [0.97, 0.165],
      ],
      0.753,
      14,
    );
    if (i !== 1)
      f.turn(
        trim,
        0,
        0,
        0,
        [
          [0.62, 0.255],
          [0.647, 0.255],
        ],
        0.769,
        14,
      );
    for (const d of both) {
      if (i === 1) continue;
      f.beam(trim, [d * 0.041, 0.624, 0.189], [d * 0.01, 0.918, 0.154], 0.015);
      // Separate lapels taper from the shoulder to the belt.
      f.sweep(armor ? gold : lining, [
        [d * 0.211, 1.302, 0.06, 0.022],
        [d * 0.164, 1.268, 0.116, 0.027],
        [d * 0.089, 1.167, 0.161, 0.032],
        [d * 0.019, 1.06, 0.129, 0.024],
        [d * 0.014, 0.936, 0.125, 0.013],
      ]);
      for (let j = 0; j < 3; j++)
        f.rock(gold, d * (0.028 + 0.022 * j), 1.079 + j * 0.056, 0.16, 0.025, 0.025, 0.022);
    }
    if (armor) {
      f.turn(
        steel,
        0,
        0,
        0,
        [
          [0.956, 0.178],
          [1.126, 0.212],
          [1.236, 0.237],
          [1.278, 0.223],
        ],
        0.804,
        16,
      );
      for (const d of both)
        for (let j = 0; j < 3; j++)
          leaf(
            f,
            gold,
            bronze,
            [0, 1.036 + j * 0.052, 0.18],
            [d * (0.123 + j * 0.027), 1.169 + j * 0.049, 0.146],
            0.014,
          );
      f.turn(
        Art.links(0x79818d),
        0,
        0,
        0,
        [
          [0.589, 0.239],
          [0.712, 0.207],
        ],
        0.739,
        12,
      );
      // Slung sword and bronze scabbard mouth.
      f.beam(leather, [0.225, 1.008, 0.008], [0.23, 0.441, -0.392], 0.084, 0.061);
      f.beam(gold, [0.213, 0.51, -0.349], [0.23, 0.424, -0.394], 0.091, 0.064);
      f.beam(saddle, [0.222, 0.964, -0.028], [0.219, 1.114, 0.093], 0.047, 0.051, true);
      f.rock(gold, 0.219, 1.119, 0.1, 0.072, 0.067, 0.073);
      f.beam(bronze, [0.22, 0.897, 0.094], [0.218, 1.051, -0.114], 0.044);
    }
    if (i === 1) {
      // Flour sack apron, pocket, stitched hem and apron ties.
      f.turn(
        coat,
        0,
        0,
        0,
        [
          [0.234, 0.276],
          [0.437, 0.274],
          [0.747, 0.228],
          [0.984, 0.168],
        ],
        0.93,
        17,
      );
      for (const d of both) f.beam(paper, [0.148 * d, 1.36, 0.063], [0.118 * d, 1.19, 0.193], 0.041, 0.023);
      for (const [h, w, z, s, r, t] of [
        [1.216, 0.122, 0.182, 0.965, 0.135, 0.195],
        [0.965, 0.135, 0.195, 0.643, 0.185, 0.231],
        [0.643, 0.185, 0.231, 0.372, 0.219, 0.283],
      ]) {
        f.face(paper, [
          [-r, s, t],
          [r, s, t],
          [w, h, z],
          [-w, h, z],
        ]);
        for (const d of both) f.beam(0xb68654, [d * w, h, z], [d * r, s, t], 0.013);
      }
      f.box(0xdab487, 0, 0.712, 0.233, 0.216, 0.154, 0.019, 0.057);
      f.box(paper, 0, 0.773, 0.249, 0.229, 0.021, 0.024);
      for (let j = 0; j < 4; j++) f.rock(0xffdea3, -0.059 + j * 0.039, 0.783, 0.254, 0.016, 0.016, 0.011);
    } else {
      f.turn(
        lining,
        0,
        0,
        -0.054,
        [
          [1.159, 0.227],
          [1.294, 0.239],
          [1.379, 0.131],
          [1.396, 0.111],
        ],
        0.718,
        12,
      );
      f.turn(
        i === 0 ? coat : paper,
        0,
        1.329,
        0,
        [
          [-0.088, 0.216],
          [0.017, 0.195],
          [0.047, 0.165],
          [0.081, 0.141],
        ],
        0.94,
        14,
        0.279,
        0,
        -0.142,
      );
      f.sweep(i === 3 ? coat : i === 0 ? 0x244890 : 0xcda778, [
        [-0.19, 1.285, 0.107, 0.058],
        [-0.079, 1.224, 0.192, 0.057],
        [0.103, 1.268, 0.16, 0.052],
        [0.165, 1.311, 0.109, 0.041],
      ]);
      f.beam(leather, [-0.204, 1.334, 0.126], [0.172, 0.954, 0.132], 0.091, 0.062);
      for (const d of both)
        f.beam(
          saddle,
          [-0.179 + d * 0.029, 1.334 + d * 0.029, 0.161],
          [0.18 + d * 0.029, 0.964 + d * 0.029, 0.161],
          0.007,
        );
      brooch(f, bronze, i === 5 ? 0x46bc95 : 0xe19330, -0.147, 1.296, 0.176, 0.051);
      if (i === 5) {
        f.hoop(pearl, 0, 1.203, 0.228, 0.069, 0.007);
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          leaf(
            f,
            pearl,
            bronze,
            [0, 1.203, 0.23],
            [Math.sin(a) * 0.078, 1.203 + Math.cos(a) * 0.078, 0.232],
            0.013,
          );
        }
        f.rock(lit(0xffd47e), 0, 1.203, 0.249, 0.027, 0.027, 0.027);
      }
    }
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [0.886, 0.201],
        [0.963, 0.196],
      ],
      0.832,
      16,
    );
    if (i !== 1) {
      f.box(bronze, 0, 0.926, 0.189, 0.116, 0.092, 0.045);
      f.box(leather, 0, 0.926, 0.214, 0.085, 0.068, 0.014);
      f.beam(gold, [0, 0.926, 0.228], [0.053, 0.926, 0.218], 0.014);
    }
    f.box(saddle, -0.193, 0.843, 0.073, 0.135, 0.155, 0.157);
    f.box(leather, -0.195, 0.88, 0.107, 0.15, 0.088, 0.109);
    f.rock(gold, -0.201, 0.85, 0.168, 0.034, 0.036, 0.013);
    if (i === 1 || i === 3)
      (portrait?Art.visage.plait:braid)(f, [i === 1 ? 0.138 : -0.143, 1.492, -0.114], hair, shine, i === 1 ? 1 : -1);
    if (i === 2 || i === 5) {
      f.box(saddle, 0, 1.087, -0.209, 0.369, 0.464, 0.196);
      f.box(leather, 0, 1.209, -0.263, 0.391, 0.186, 0.115);
      for (const d of both) f.box(leather, 0.127 * d, 1.073, -0.31, 0.042, 0.446, 0.033);
      for (let j = 0; j < 3; j++) {
        const y = 1.328 + j * 0.084;
        const x = (j - 1) * 0.096;
        if (i === 2 && j > 0) {
          for (let k = 0; k < 3; k++) {
            const a = [x, 1.203, -0.247],
              b = [x - 0.09 + k * 0.088, y + k * 0.047, -0.328];
            f.beam(0x698243, a, b, 0.018);
            for (let z = 0; z < 5; z++) {
              const h = (z + 1) / 5;
              const p = [x + (b[0] - x) * h, 1.203 + (b[1] - a[1]) * h, -0.248 - 0.08 * h];
              if (z > 2) f.rock(0xbf8dde, ...p, 0.042, 0.078, 0.033);
              else
                leaf(
                  f,
                  0x8c9e53,
                  0x57713a,
                  p,
                  [p[0] + (z % 2 ? 0.056 : -0.056), p[1] + 0.051, p[2] - 0.031],
                  0.024,
                );
            }
          }
        } else {
          const twist = (j - 1) * -0.14;
          f.rod(paper, x, y - 0.08, -0.238, 0.104, 0.301, 0.111, 0, 0, twist);
          f.rod(saddle, x - 0.04 * twist, y - 0.032, -0.238, 0.109, 0.018, 0.119, 0, 0, twist);
          f.rod(0x915e36, x - 0.15 * twist, y + 0.071, -0.238, 0.064, 0.009, 0.067, 0, 0, twist);
        }
      }
      if (i === 2)
        for (const d of both) {
          f.turn(
            d < 0 ? 0x258069 : 0x8946a1,
            0.196 * d,
            0.811,
            0.163,
            [
              [-0.061, 0.014],
              [-0.031, 0.048],
              [0.019, 0.043],
              [0.038, 0.021],
              [0.062, 0.018],
            ],
            1,
            8,
          );
          f.rod(gold, 0.196 * d, 0.865, 0.163, 0.058, 0.021, 0.057);
        }
    } else if (i === 4) {
      for (const d of both) {
        f.beam(trim, [d * 0.167, 1.31, 0.178], [d * 0.152, 0.766, 0.201], 0.061, 0.014);
        for (let j = 0; j < 22; j++)
          f.box(
            ink,
            d * (0.166 - j * 0.000625),
            1.297 - j * 0.024,
            0.19 + j * 0.001,
            j % 4 ? 0.021 : 0.044,
            0.005,
            0.005,
          );
      }
      chain(f, gold, [0.04, 0.932, 0.199], [0.218, 0.912, 0.104], 0.128, 0.007, 11);
      for (let j = 0; j < 5; j++) {
        const x = 0.096 + 0.014 * j;
        f.beam(steel, [0.101, 1.071, 0.168], [x, 1.144, 0.208], 0.004);
        f.rock(j % 2 ? pearl : coat, x, 1.147, 0.208, 0.016, 0.017, 0.016);
      }
    } else if (armor) {
      // Gold-edged split mantle lies outside the breastplate at the back.
      for (const d of both) {
        const a = [d * 0.226, 1.287, -0.087],
          b = [d * 0.235, 0.483, -0.288],
          c = [d * 0.017, 0.517, -0.242],
          q = [0, 1.36, -0.151];
        f.face(coat, [a, b, c, q]);
        f.face(coat, [q, c, b, a]);
        f.beam(gold, b, c, 0.027);
        f.beam(lining, b, a, 0.017);
        leaf(f, bronze, gold, [0, 0.742, -0.239], [d * 0.13, 1.073, -0.222], 0.023);
      }
    }
    return f;
  }
  function arm(i, d, parent, style = styles[i],portrait=false) {
    const [skin, , , coat, trim, lining] = style,
      guard = i === 0 || i === 3;
    const f = new Form(),
      lower = new Form();
    const base = i === 1 ? 0xdeb485 : coat;
    f.beam(base, [0, 0.011, 0], [0.051 * d, -0.32, 0], 0.141, 0.138, true);
    if(portrait)Art.visage.sleeve(f,i,d,style,base);
    else f.turn(
      base,
      0,
      0,
      0,
      [
        [-0.199, 0.083],
        [-0.128, 0.109],
        [-0.048, 0.111],
        [0.035, 0.093],
        [0.073, 0.044],
        [0.081, 0],
      ],
      0.974,
      10,
      0,
      0,
      0.158 * d,
    );
    if (guard) {
      f.turn(
        steel,
        0,
        0,
        0,
        [
          [-0.104, 0.139],
          [-0.036, 0.128],
          [0.057, 0.094],
          [0.087, 0.023],
          [0.09, 0],
        ],
        1.124,
        12,
        0,
        0,
        0.21 * d,
      );
      f.hoop(gold, 0.02 * d, -0.102, 0, 0.143, 0.009, pi / 2, 0, 0, 14);
      f.rock(bronze, 0.078 * d, -0.053, 0.109, 0.057, 0.075, 0.039);
    }
    f.rod(trim, 0.035 * d, -0.192, 0, 0.172, 0.021, 0.173);
    lower.turn(
      guard ? steel : i === 1 ? skin : base,
      0,
      0,
      0,
      [
        [-0.244, 0.053],
        [-0.133, 0.063],
        [-0.055, 0.069],
        [0, 0.076],
        [0.051, 0.038],
      ],
      1,
      9,
    );
    for (const y of [-0.203, -0.056]) {
      lower.rod(guard ? bronze : leather, 0, y, 0, 0.141, 0.035, 0.145);
      lower.rod(trim, 0, y + 0.018, 0, 0.143, 0.009, 0.146);
    }
    const palm = i === 1 || i === 4 || i === 5 ? skin : leather;
    lower.orb(palm, 0, -0.29, 0.012, 0.106, 0.128, 0.142);
    lower.rock(palm, -0.039 * d, -0.29, 0.073, 0.047, 0.083, 0.056);
    for (let j = 0; j < 4; j++)
      lower.rod(palm, -0.016 * d, -0.336, -0.032 + j * 0.03, 0.045, 0.06, 0.036, 0.32, 0, -0.361 * d);
    if (i === 0 && d === -1) {
      lower.beam(saddle, [0, -1.084, -0.097], [0, 0.843, 0.172], 0.036, 0.046, true);
      leaf(lower, steel, pearl, [0, 0.782, 0.16], [0, 1.069, 0.222], 0.047);
      for (const h of [0.731, 0.806, -0.218, -0.409])
        lower.rod(bronze, 0, h, 0.047 + 0.14 * h, 0.053, 0.04, 0.051, 0.14);
      lower.face(coat, [
        [0, 0.771, 0.137],
        [0, 0.621, 0.133],
        [-0.072, 0.553, -0.09],
      ]);
    }
    if (i === 5 && d === 1) {
      lower.rod(saddle, 0, -0.312, 0.098, 0.067, 0.315, 0.064, pi / 2);
      lower.rod(bronze, 0, -0.312, 0.28, 0.077, 0.167, 0.081, pi / 2);
      for (let j = 0; j < 3; j++) lower.rod(gold, 0, -0.312, 0.23 + j * 0.061, 0.084, 0.018, 0.088, pi / 2);
      lower.rod(0x306288, 0, -0.312, 0.373, 0.063, 0.008, 0.067, pi / 2);
    }
    const arm = mount(parent, f, d * 0.219, 1.266, 0);
    const hand = mount(arm, lower, d * 0.049, -0.297, 0);
    return { arm, hand };
  }
  function leg(i, d, parent) {
    const f = new Form(),
      shin = new Form();
    f.rod(0x39303a, 0, -0.172, 0, 0.159, 0.392, 0.165);
    shin.rock(0x493438, 0, 0.006, 0, 0.167, 0.192, 0.174);
    shin.turn(
      leather,
      0,
      -0.02,
      0,
      [
        [-0.294, 0.056],
        [-0.194, 0.068],
        [-0.128, 0.078],
        [-0.045, 0.082],
        [-0.025, 0.092],
        [0.021, 0.084],
      ],
      1,
      9,
    );
    shin.rod(saddle, 0, -0.052, 0, 0.184, 0.078, 0.177);
    shin.rod(gold, 0, -0.028, 0, 0.185, 0.011, 0.179);
    shin.box(gold, 0.082 * d, -0.06, 0, 0.027, 0.029, 0.048);
    shin.orb(leather, 0, -0.338, 0.055, 0.16, 0.127, 0.268);
    shin.box(black, 0, -0.39, 0.052, 0.146, 0.041, 0.26);
    shin.box(saddle, 0, -0.302, 0.036, 0.156, 0.029, 0.106, 0.378);
    const thigh = mount(parent, f, d * 0.105, 0.801, 0);
    const boot = mount(thigh, shin, 0, -0.39, 0);
    return { thigh, boot };
  }
  function neighbor(i, style = styles[i], portrait=false) {
    const g = new T.Group(),
      hips = new T.Group();
    const features={eyes:new Form(), mouth:new Form(),chin:new Form(),portrait,brows:portrait?new Form():null};
    const chest=torso(i,style,portrait);
    if(portrait)Art.visage.tailoring(chest,i,style);
    const body = mount(hips, chest),
      head = mount(body, face(i, style,-1,features), 0, 1.543, 0);
    const eyes=mount(head,features.eyes), mouth=mount(head,features.mouth),chin=mount(head,features.chin);
    const brow=i===4?.020:.011;
    const brows=portrait?mount(head,features.brows):null;
    g.userData.expression={head,eyes,mouth,chin,brows};
    const arms = both.map((d) => arm(i, d, body, style,portrait)),
      legs = both.map((d) => leg(i, d, hips));
    g.add(hips);
    if(!portrait)g.add(Art.shadow(1.164,0.892,0.922));
    const size = style[7];
    g.scale.set(size * style[8], size, size);
    const skin = Art.articulate(g, false);
    g.userData.coat = body;
    g.userData.neighbor = i;
    g.userData.stride = (time, phase, strength = 1, look = 0, greet = 0, rests = 0, kneel = 0) => {
      // Keep the eyelid axis level with each character's own brow.
      const speak=g.userData.speak;
      const clock=(time+i*.783)%(3.14+i*.203);
      const shut=Math.max(.092, Math.min(1,Math.abs(clock-.127)*10.9));
      eyes.scale.y=shut;
      eyes.position.y=brow*(1-shut);
      const volume=speak?.open||0;
      if(brows){
        brows.position.y=.0073*(speak?.emphasis||0)-.0021*(1-shut);
        brows.rotation.z=(speak?.tilt||0)*.19;
        eyes.position.x=.0018*Math.sin(2.11*time+i)*Math.cos(3*time);
      }
      mouth.scale.y=1+volume*1.45;
      mouth.position.y=.081*(mouth.scale.y-1)-.0037*volume;
      chin.position.y=-volume*(portrait?.0069:.009);
      const step = Math.sin(phase) * strength * (i === 1 ? 0.566 : 1);
      hips.position.y = (Math.abs(step) * 0.028 - 0.027) * strength + 0.013;
      body.rotation.y = -step * 0.122 + Math.sin(time * 0.81 + i) * 0.047;
      body.rotation.z = Math.cos(phase) * 0.037 * strength;
      body.rotation.x = 0.017 * Math.sin(time * 2.74 + i) + 0.047 * strength + (i === 4 ? 0.049 : 0);
      head.rotation.y = 0.51 * look + Math.sin(time * 1.27 + i) * 0.124 + step * 0.049;
      head.rotation.x =
        -0.054 + Math.sin(phase * 2) * 0.017 * strength - greet * 0.079 + Math.sin(time * 1.98) * 0.04;
      for (let j = 0; j < 2; j++) {
        const d = both[j],
          { arm, hand } = arms[j],
          { thigh, boot } = legs[j],
          carry = !j && i === 0;
        const wave = j ? greet : 0;
        const bend = Math.max(0, Math.cos(phase) * d) * strength;
        thigh.rotation.x = -step * 0.437 * d - 0.262 * bend;
        boot.rotation.x = bend * 0.559 + 0.104 * strength;
        arm.rotation.x = carry
          ? -0.158
          : step * 0.318 * d - 0.038 - wave * (0.596 + Math.cos(7 * time) * 0.085);
        arm.rotation.z = d * (0.061 + wave * 0.411);
        hand.rotation.x = carry ? 0.294 : -0.211 - wave * 1.489 - (i === 5 && j ? 0.515 : 0);
        hand.rotation.z = wave * Math.sin(7 * time) * 0.229;
        if(kneel){
          // One knee on the ground, other boot staying under the raised knee.
          // Keep the leg bend in step with the lowering of the hips.
          const kneeAngle=Math.acos(Math.max(0,1-kneel*.731));
          thigh.rotation.x-=j?kneeAngle:0;
          boot.rotation.x+=j?kneeAngle:Math.acos(1-kneel*.981);
          arm.rotation.x-=kneel*(j?.633:.39);
          hand.rotation.x-=kneel*(j?.336:1.13);
        }
        if (rests) {
          arm.rotation.x -= 0.318 * rests;
          arm.rotation.z -= d * 0.338 * rests;
          hand.rotation.x -= 0.737 * rests;
          hand.rotation.z -= d * 0.279 * rests;
        }
      }
      if(speak){
        const {nod,tilt,emphasis,armLift}=speak;
        head.rotation.x+=nod;
        head.rotation.z=tilt;
        body.rotation.y+=emphasis*.095;
        body.rotation.x+=nod*.24;
        const gesture=arms[1];
        gesture.arm.rotation.x-=armLift*(i===5?.18:.314);
        gesture.arm.rotation.z+=armLift*.19;
        gesture.hand.rotation.x-=armLift*(i===5?.42:.89);
        gesture.hand.rotation.z-=emphasis*.169;
      }else head.rotation.z=0;
      if(kneel){
        hips.position.y-=.286*kneel;
        body.rotation.x+=.124*kneel;
        head.rotation.x+=.164*kneel;
      }
      if (rests) {
        head.rotation.x += 0.311 * rests;
        body.rotation.x += 0.113 * rests;
      }
      skin();
    };
    g.userData.stride(0, 0, 0);
    if(portrait)Art.visage.occlude(g);
    return g;
  }
  return Object.assign(neighbor, { face, leg });
})();
