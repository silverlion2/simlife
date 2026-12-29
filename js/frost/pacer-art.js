"use strict";
// A memory of the opening loadout. It owns no world entity, casts no
// shadow and contributes neither a hit volume nor a mark to the rewind.
// Motion is a function of the recorded path and the simulation clock.
const FrostPacerArt = (() => {
  const { T, Form, alloy, lit, hide, tau } = Art;
  const { sin, cos, min, max, abs, hypot, sqrt, PI, floor } = Math;
  const hands = [-1, 1];
  const clamp = (u, lo = 0, hi = 1) => min(hi, max(lo, u));
  const mix = (a, b, t) => a + (b - a) * t;
  // Match the decoder at exact half turns as well as across the seam.
  const wrap = (a) => a - tau * Math.round(a / tau);
  function ease(u, a = 0, b = 1) {
    const x = clamp((u - a) / (b - a));
    return x * x * (3 - 2 * x);
  }
  const V = (...a) => new T.Vector3(...a);
  const distance = (a, b) => hypot(b.x - a.x, b.z - a.z);
  const steel = alloy(0x438da2),
    inset = alloy(0x244269),
    face = alloy(0x67bed2);
  const dusk = 0x1b355c,
    mail = 0x295b80,
    silk = hide(0x316599);
  const silver = lit(0x81e4e0),
    pale = lit(0xe8fff2),
    glow = lit(0x8fffee);
  const gleam = Art.chased(0xcffff9);
  const colors = [0xffd69b, 0x8bdaff, 0xe0bcff];
  const cloth = (c) => hide(c);
  const shape = (r, i) => r?.suit?.[i]?.[1] || 0;
  const legLength = 0.555;
  function attach(parent, child, name, x = 0, y = 0, z = 0) {
    child.name = name;
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }
  const joint = (p, name, ...a) => attach(p, new T.Bone(), name, ...a);
  const mount = (p, f, name, ...a) => attach(p, f.bake(), name, ...a);

  // The white thread, silver plate and dark mail have different
  // opacities. No depth-writing silhouette pass, even in chase view.
  // Taper in camera space around the living hero as well as at the feet.
  function spirit(flag = false) {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      forceSinglePass: true,
      side: T.DoubleSide,
      vertexColors: true,
      uniforms: {
        hero: { value: V() },
        pulse: { value: new T.Vector4() },
        wind: { value: new T.Vector4() },
      },
      defines: flag ? { PENNON: 1 } : {},
      vertexShader: `
        uniform vec3 hero;
        uniform vec4 pulse, wind;
        attribute float finish;
        attribute vec3 rest;
        varying vec3 pigment;
        varying vec4 weights;
        void main() {
          vec3 p = position;
          float t = pulse.x;
          float opacity = pulse.y;
          float trim = 1.-step(.5,abs(finish-2.));
          float silk = 1.-step(.5,abs(finish-3.));
          float sigil = step(3.5,finish);
          float panel = 1.-step(.5,abs(finish-1.));
          if(silk>.5) {
            #ifdef PENNON
              float u = max(0.,rest.x);
              p.z += u*(.16*sin(8.3*u-5.8*t)+.073*cos(13.9*u-3.6*t));
              p.y += u*.074*sin(5.1*u-6.*t);
              trim = smoothstep(.3,.78,color.g);
            #else
              float u = clamp(-rest.y*.805,0.,1.);
              vec2 drift = vec2(.082*sin(7.3*u-4.4*t)+wind.x*.22*u,
                -.13-.47*wind.y-.071*cos(8.3*u-3.7*t));
              p.xz += u*mat2(wind.w,-wind.z,wind.z,wind.w)*drift;
              p.y += u*u*(.118+.26*wind.y+.095*sin(7.1*u-4.6*t));
              trim = smoothstep(.32,.75,color.g);
              opacity *= 1.-.49*u*u;
            #endif
          }
          vec4 mv = modelViewMatrix*vec4(p,1.);
          if(sigil>.5) {
            mv = modelViewMatrix*vec4(p-rest,1.);
            mv.xy += rest.xy;
            mv.y += .038*sin(t*3.67);
            trim = 1.;
            opacity *= 1.49;
          }
          vec4 nearHero = viewMatrix*vec4(hero,1.);
          vec3 n = normalize(normalMatrix*normal);
          vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(-mv.xyz);
          vec2 gap = isOrthographic ? mv.xy-nearHero.xy :
            mv.xy*nearHero.z/min(-.02,mv.z)-nearHero.xy;
          opacity *= smoothstep(.23,.91,length(gap*vec2(1.,.57)));
          opacity *= smoothstep(.94,2.87,-mv.z);
          float edge = 1.-abs(dot(n,eye));
          edge *= edge;
          float sheen = .68+.34*abs(dot(n,vec3(.38,.82,.41)));
          float thread = pulse.z*exp(-24.*abs(fract(p.y*.284-t*.37)-.5));
          pigment = color*vec3(.83,.943,1.29)*(sheen+.38*panel+.59*thread) +
            vec3(.274,.803,1.)*(edge*.73+.07*thread+.14*pulse.w+.101*panel);
          weights = vec4(opacity,trim,.12+.083*panel+.312*edge+.173*silk+.043*thread,silk);
          gl_Position = projectionMatrix*mv;
        }
      `,
      fragmentShader: `
        varying vec3 pigment;
        varying vec4 weights;
        void main() {
          float face = gl_FrontFacing ? 1. : mix(.29,1.,weights.w);
          float alpha = weights.x*mix(weights.z*face,.562,weights.y);
          if(alpha<.006) discard;
          gl_FragColor=vec4(pigment,alpha);
          #include <colorspace_fragment>
        }
      `,
    });
  }
  function merge(node, material, radius) {
    const pose = Art.articulate(node, false, {
      local: true,
      rigid: true,
      materials: [silk.material, gleam.material],
      shader: material,
      bounds: new T.Sphere(V(0, 1.38, 0), radius),
    });
    const { draw } = node.userData.hitSurface;
    draw.castShadow = draw.receiveShadow = false;
    draw.renderOrder = -3;
    return pose;
  }

  // Faceted, bevelled plates with a thin second edge facing the light.
  function lozenge(f, paint, a, b, c, d, ridge) {
    const ring = [a, b, c, d];
    for (let i = 0; i < 4; i++) f.face(i < 2 ? paint : steel, [ring[i], ring[(i + 1) % 4], ridge]);
  }
  function emblem(f, x, y, z, w, h, paint = pale) {
    for (const d of hands) {
      f.sweep(
        paint,
        [
          [x, y + h, z, 0.009],
          [x + d * w, y, z, 0.014],
          [x, y - h, z, 0.008],
        ],
        4
      );
      f.face(glow, [
        [x, y + h * 0.553, z],
        [x + d * w * 0.418, y, z],
        [x, y - h * 0.553, z],
      ]);
    }
  }
  function cuirass(actor, r) {
    const f = new Form(),
      cut = shape(r, 1),
      w = [0.251, 0.276, 0.232][cut];
    f.turn(
      cut === 2 ? mail : steel,
      0,
      0,
      0,
      [
        [-0.124, 0.209],
        [0.094, 0.164],
        [0.251, 0.185],
        [0.48, w],
        [0.634, w * 0.977],
        [0.737, 0.108],
        [0.871, 0.084],
      ],
      0.78,
      12
    );
    f.turn(
      inset,
      0,
      0,
      0,
      [
        [0.019, 0.217],
        [0.123, 0.188],
        [0.189, 0.19],
      ],
      0.768,
      10
    );
    f.turn(
      silver,
      0,
      0,
      0,
      [
        [0.067, 0.214],
        [0.091, 0.209],
      ],
      0.798,
      10
    );
    f.turn(
      face,
      0,
      0,
      0,
      [
        [0.669, 0.151],
        [0.73, 0.206],
        [0.773, 0.203],
      ],
      0.85,
      10
    );
    for (const d of hands) {
      const a = [0, 0.286, 0.177],
        b = [d * w * 0.893, 0.466, 0.128];
      const c = [d * w * 0.94, 0.672, 0.091],
        q = [0, 0.608, 0.217];
      lozenge(f, face, a, b, c, q, [0.126 * d, 0.518, 0.226]);
      f.sweep(
        silver,
        [
          [...c, 0.014],
          [d * 0.164, 0.535, 0.211, 0.019],
          [...a, 0.009],
        ],
        4
      );
      f.sweep(
        face,
        [
          [0, 0.108, 0.18, 0.015],
          [0.139 * d, 0.201, 0.128, 0.023],
          [0.165 * d, 0.383, 0.107, 0.022],
        ],
        4
      );
      if (cut === 1)
        for (let j = 0; j < 3; j++) {
          const x = 0.057 + 0.052 * j;
          f.sweep(
            silver,
            [
              [d * x, 0.59, 0.205, 0.016],
              [d * (x + 0.035), 0.428, 0.185, 0.004],
            ],
            4
          );
        }
    }
    emblem(f, 0, 0.505, 0.241, 0.063, 0.136);
    f.rock(pale, 0, 0.077, 0.167, 0.082, 0.089, 0.038);
    return mount(actor, f, "Cuirass");
  }
  function helmet(body, r) {
    const f = new Form(),
      kind = shape(r, 4);
    f.turn(
      inset,
      0,
      0,
      0,
      [
        [-0.222, 0.067],
        [-0.157, 0.129],
        [0.015, 0.159],
        [0.147, 0.114],
        [0.216, 0.018],
      ],
      1.074,
      12
    );
    f.turn(
      steel,
      0,
      0,
      -0.015,
      [
        [0.02, 0.168],
        [0.114, 0.152],
        [0.189, 0.098],
        [0.217, 0.051],
        [0.226, 0.001],
      ],
      1.139,
      12
    );
    for (const d of hands) {
      const top = [0, 0.058, 0.195],
        brow = [d * 0.149, 0.079, 0.089];
      const cheek = [d * 0.117, -0.132, 0.086],
        chin = [0, -0.198, 0.167];
      lozenge(f, face, top, brow, cheek, chin, [d * 0.047, -0.048, 0.204]);
      f.sweep(
        pale,
        [
          [0, 0.008, 0.21, 0.017],
          [d * 0.097, 0.031, 0.183, 0.023],
          [d * 0.151, 0.049, 0.088, 0.007],
        ],
        4
      );
      f.sweep(
        silver,
        [
          [...chin, 0.011],
          [...cheek, 0.018],
          [d * 0.165, 0.036, -0.062, 0.011],
        ],
        4
      );
      if (kind === 1) {
        for (let j = 0; j < 3; j++) {
          const h = 0.31 - j * 0.092;
          f.sweep(
            j ? face : silver,
            [
              [d * 0.135, -0.067, 0.018, 0.035],
              [d * 0.212, h * 0.452, -0.068 - 0.045 * j, 0.048],
              [d * (0.298 + 0.017 * j), h, -0.111 - 0.088 * j, 0.001],
            ],
            5
          );
        }
      } else if (kind === 2) {
        f.sweep(
          silver,
          [
            [d * 0.113, 0.017, 0, 0.068],
            [d * 0.252, 0.102, -0.035, 0.046],
            [d * 0.304, 0.231, 0.014, 0.033],
            [d * 0.223, 0.337, 0.064, 0.003],
          ],
          6
        );
      }
    }
    f.sweep(
      silver,
      [
        [0, -0.183, 0.181, 0.009],
        [0, 0.067, 0.202, 0.019],
        [0, 0.179, 0.124, 0.023],
        [0, 0.228, -0.056, 0.012],
      ],
      5
    );
    if (!kind)
      for (let j = 0; j < 3; j++)
        f.sweep(
          j ? face : silver,
          [
            [0, 0.185, 0, 0.039],
            [0, 0.337, -0.081, 0.066],
            [0.034 * j, 0.34 - 0.047 * j, -0.292, 0.036],
            [0.056 * j, 0.2 - 0.064 * j, -0.484, 0.001],
          ],
          6
        );
    return mount(body, f, "Visor", 0, 0.939, 0.019);
  }
  function mantle(body, r) {
    const f = new Form(),
      cut = shape(r, 8);
    // The same thread of light is woven along both hems. The two tails
    // part from the shoulders and lift as the recorded pace increases.
    const hem = cloth(0xaaeee3);
    const point = (x, t) => {
      const slit =
        cut === 1
          ? max(0, 1 - abs(x) * 3.6) * 0.486
          : cut === 2
            ? 0.215 * abs(sin(x * PI * 2.5))
            : 0.119 * abs(x);
      return [
        x * (0.256 + 0.119 * t),
        -t * (1.357 - slit),
        -0.201 * t + 0.037 * cos(x * 10) - 0.043 * sin(PI * t),
      ];
    };
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 10; j++) {
        const a = i / 6 - 1,
          b = (i + 1) / 6 - 1;
        const u = j / 10,
          v = (j + 1) / 10;
        const trim =
          i === 0 ||
          i === 11 ||
          j === 9 ||
          (j > 1 && j < 5 && i === j + 1) ||
          (j > 1 && j < 5 && i === 10 - j);
        f.face(trim ? hem : silk, [point(a, u), point(b, u), point(b, v), point(a, v)]);
      }
    return mount(body, f, "Split mantle", 0, 0.689, -0.184);
  }

  function leg(actor, r, d) {
    const f = new Form(),
      h = new Form(),
      foot = new Form();
    const l = legLength;
    f.turn(
      mail,
      0,
      0,
      0,
      [
        [-l, 0.073],
        [-0.386, 0.102],
        [-0.081, 0.127],
        [0.033, 0.104],
      ],
      1.14,
      8
    );
    for (let i = 0; i < 3; i++) {
      const p = -0.059 - i * 0.086;
      f.turn(
        i & 1 ? inset : steel,
        d * 0.013,
        p,
        0.004,
        [
          [-0.138, 0.146 - i * 0.01],
          [-0.092, 0.158 - i * 0.009],
          [0.044, 0.125],
        ],
        1.073,
        8
      );
    }
    f.sweep(
      silver,
      [
        [d * 0.142, -0.011, 0.041, 0.012],
        [d * 0.134, -0.22, 0.069, 0.016],
        [d * 0.091, -0.415, 0.041, 0.003],
      ],
      4
    );
    h.turn(
      steel,
      0,
      0,
      0,
      [
        [-l, 0.066],
        [-0.382, 0.06],
        [-0.187, 0.097],
        [-0.078, 0.092],
        [0.011, 0.062],
      ],
      1.234,
      8
    );
    h.rock(face, 0, -0.017, 0.051, 0.228, 0.252, 0.203);
    h.sweep(
      silver,
      [
        [0, 0.042, 0.143, 0.021],
        [0, -0.227, 0.116, 0.019],
        [0, -0.477, 0.07, 0.004],
      ],
      4
    );
    h.turn(
      face,
      0,
      -l,
      0,
      [
        [0.041, 0.094],
        [0.123, 0.077],
      ],
      1.1,
      8
    );
    foot.turn(
      inset,
      0,
      -0.126,
      0.069,
      [
        [0, 0.092],
        [0.039, 0.103],
        [0.105, 0.079],
      ],
      2.068,
      9
    );
    foot.turn(
      steel,
      0,
      -0.088,
      0.006,
      [
        [0, 0.086],
        [0.155, 0.081],
      ],
      1.28,
      8
    );
    foot.sweep(
      face,
      [
        [0, -0.043, 0.042, 0.076],
        [0, -0.067, 0.171, 0.056],
        [0, -0.101, 0.301, 0.016],
      ],
      6
    );
    if (shape(r, 3) === 2)
      foot.sweep(
        silver,
        [
          [d * 0.068, -0.041, 0, 0.018],
          [d * 0.111, 0.071, -0.169, 0.006],
        ],
        4
      );
    const thigh = mount(actor, f, "Tasset"),
      shin = mount(thigh, h, "Greave", 0, -l);
    const ankle = mount(shin, foot, "Sabaton", 0, -l);
    return { d, thigh, shin, ankle, target: V(), start: V() };
  }

  function arm(body, r, d) {
    const f = new Form(),
      h = new Form(),
      cut = shape(r, 5);
    f.turn(
      mail,
      0,
      0,
      0,
      [
        [-0.48, 0.067],
        [-0.164, 0.084],
        [0.024, 0.093],
      ],
      1.08,
      8
    );
    f.turn(
      steel,
      d * 0.036,
      0,
      0,
      [
        [-0.161, 0.14],
        [-0.094, 0.169],
        [0.069, 0.146],
        [0.141, 0.051],
        [0.147, 0],
      ],
      1.035,
      10,
      0,
      0,
      d * 0.181
    );
    f.turn(
      silver,
      d * 0.047,
      -0.104,
      0,
      [
        [0, 0.168],
        [0.021, 0.17],
      ],
      1.05,
      10,
      0,
      0,
      d * 0.18
    );
    if (cut === 2)
      for (let i = 0; i < 3; i++)
        f.sweep(
          !i ? silver : face,
          [
            [d * 0.136, -0.049, 0.032, 0.047],
            [d * 0.201, 0.059, -0.053 * i, 0.048],
            [d * 0.306, 0.204 - i * 0.054, -0.063 - i * 0.081, 0.003],
          ],
          5
        );
    if (cut === 1)
      for (const x of hands)
        f.sweep(
          silver,
          [
            [d * 0.091, 0.031, x * 0.069, 0.052],
            [d * 0.201, 0.167, x * 0.11, 0.006],
          ],
          5
        );
    h.turn(
      face,
      0,
      0,
      0,
      [
        [-0.419, 0.069],
        [-0.309, 0.067],
        [-0.082, 0.097],
        [-0.069, 0.111],
        [0.054, 0.066],
      ],
      1.076,
      8
    );
    h.turn(
      silver,
      0,
      -0.323,
      0,
      [
        [-0.017, 0.076],
        [0.015, 0.078],
      ],
      1.072,
      8
    );
    h.rock(mail, 0, -0.413, 0, 0.151, 0.208, 0.196);
    h.sweep(
      face,
      [
        [d * 0.054, -0.383, -0.041, 0.035],
        [d * 0.068, -0.42, 0.033, 0.042],
        [d * 0.044, -0.467, 0.048, 0.024],
      ],
      5
    );
    h.sweep(
      steel,
      [
        [d * 0.084, -0.058, -0.031, 0.028],
        [d * 0.078, -0.308, 0.021, 0.008],
      ],
      4
    );
    const upper = mount(body, f, "Pauldron", d * 0.246, 0.619, 0);
    const lower = mount(upper, h, "Vambrace", 0, -0.467);
    const hand = joint(lower, "Grip", 0, -0.414);
    // The same rigid two-link constraint as the legs, reversed for
    // the elbow. Both wrists can then meet a single shaft or string.
    const chain = {
      l1: -lower.position.y,
      l2: -hand.position.y,
      tilt: 0,
      turn: 0,
      leg: { thigh: upper, shin: lower, ankle: hand },
    };
    return { upper, lower, hand, d, chain };
  }

  function board(hand, kind) {
    const f = new Form(),
      round = kind === 1;
    const w = [0.352, 0.324, 0.368][kind],
      h = [0.491, 0.324, 0.596][kind];
    const outline = round
      ? Array.from({ length: 16 }, (_, i) => [sin((i * tau) / 16), cos((i * tau) / 16)])
      : kind === 2
        ? [
            [0, 1],
            [0.9, 0.875],
            [0.914, -0.84],
            [0, -1],
            [-0.914, -0.84],
            [-0.9, 0.875],
          ]
        : [
            [0, 1],
            [1, 0.619],
            [0.77, -0.284],
            [0, -1],
            [-0.77, -0.284],
            [-1, 0.619],
          ];
    const path = outline.map(([x, y]) => [x * w, y * h, 0.037]);
    for (let j = 0; j < path.length; j++)
      f.face(j % 2 ? face : inset, [path[(j + 1) % path.length], path[j], [0, 0, 0.142]]);
    f.sweep(
      silver,
      path.concat([path[0]]).map((p) => [...p, 0.022]),
      5
    );
    emblem(f, 0, 0, 0.137, 0.133, 0.202);
    return mount(hand, f, "Shield", 0, 0, 0.066);
  }
  // Opening grip and armour shapes come exclusively from the receipt.
  // No current loadout, borrowed blades, inventory lookups or weapon FX.
  function armament(hand, kind) {
    const f = new Form(),
      pole = kind === 5,
      bow = kind === 3,
      wand = kind === 4;
    const h = [0.997, 0.786, 0.802, 0.919, 1.074, 1.235, 0.707][kind];
    if (bow) {
      f.rock(face, 0, 0, 0.016, 0.104, 0.221, 0.141);
      for (const d of hands) {
        f.sweep(
          steel,
          [
            [0, 0, 0, 0.045],
            [0, d * 0.161, 0.046, 0.052],
            [0, d * 0.428, 0.008, 0.037],
            [0, d * 0.732, -0.209, 0.021],
            [0, d * h, -0.217, 0.012],
          ],
          6
        );
        f.sweep(
          glow,
          [
            [0, d * 0.539, -0.035, 0.012],
            [0, d * 0.716, -0.175, 0.019],
            [0, d * h, -0.217, 0.004],
          ],
          4
        );
      }
      for (const d of hands)
        f.sweep(
          silver,
          [
            [0, d * 0.169, 0.041, 0.055],
            [0, d * 0.217, 0.038, 0.056],
          ],
          6
        );
    } else {
      const heel = pole ? -0.89 : wand ? -0.588 : -0.192;
      f.sweep(
        kind === 0 || kind === 6 ? inset : steel,
        [
          [0, heel, 0, 0.021],
          [0, -0.143, 0, 0.033],
          [0, 0.141, 0, 0.038],
          [0, kind === 0 || kind === 6 ? 0.193 : h, 0, 0.027],
        ],
        7
      );
      f.rock(silver, 0, heel, 0, 0.108, 0.116, 0.099);
      if (kind === 0 || kind === 6) {
        const top = h + 0.286,
          w = kind === 0 ? 0.071 : 0.049;
        const side = kind === 6 ? 0.134 : 0;
        for (const d of hands) {
          const x = d * w;
          f.sweep(
            silver,
            [
              [0, 0.143, 0, 0.049],
              [d * 0.192, 0.196, 0, 0.031],
              [d * 0.236, 0.251, 0, 0.006],
            ],
            5
          );
          for (const flank of hands) {
            const line = [
              [0, 0.174, flank * 0.047],
              [x, 0.209, 0],
              [x + side * 0.49, h, 0],
              [side, top, 0],
            ];
            if (flank * d < 0) line.reverse();
            lozenge(f, face, ...line, [side * 0.31, h * 0.774, flank * 0.047]);
          }
          f.sweep(
            pale,
            [
              [x, 0.241, 0, 0.012],
              [x + side * 0.49, h, 0, 0.015],
              [side, top, 0, 0.005],
            ],
            4
          );
        }
        f.sweep(
          glow,
          [
            [0, 0.193, 0.043, 0.021],
            [side * 0.332, h * 0.813, 0.047, 0.002],
          ],
          4
        );
      } else if (kind === 2) {
        f.turn(
          inset,
          0,
          h - 0.057,
          0,
          [
            [-0.254, 0.18],
            [0, 0.162],
            [0.254, 0.18],
          ],
          1,
          8,
          PI / 2
        );
        for (const d of hands) {
          const tilt = (d * PI) / 2;
          f.turn(
            face,
            0,
            h - 0.057,
            0,
            [
              [0.159, 0.152],
              [0.225, 0.192],
              [0.298, 0.197],
            ],
            1,
            8,
            tilt
          );
          f.turn(
            pale,
            0,
            h - 0.057,
            0,
            [
              [0.297, 0.199],
              [0.323, 0.169],
              [0.324, 0],
            ],
            1,
            8,
            tilt
          );
          f.turn(
            silver,
            0,
            h - 0.057,
            0,
            [
              [0.097, 0.171],
              [0.118, 0.174],
            ],
            1,
            8,
            tilt
          );
        }
        f.rock(glow, 0, h + 0.112, 0, 0.109, 0.216, 0.112);
      } else if (wand) {
        for (const d of hands)
          f.sweep(
            silver,
            [
              [0, h - 0.038, 0, 0.036],
              [d * 0.165, h + 0.198, 0, 0.031],
              [0, h + 0.454, 0, 0.005],
            ],
            5
          );
        f.rock(pale, 0, h + 0.214, 0, 0.161, 0.277, 0.188);
        f.hoop(steel, 0, h + 0.216, 0, 0.111, 0.013, 0.418, 0.29, 0, 10);
      } else {
        for (const d of pole ? [1] : hands) {
          const low = [0, h - 0.314, d * 0.342],
            tip = [0, h + 0.159, d * 0.286];
          const b = [0, h - 0.091, d * 0.39];
          for (const flank of hands) {
            const line = [[0, h - 0.112, 0], low, b, tip];
            if (flank * d > 0) line.reverse();
            lozenge(f, face, ...line, [flank * 0.068, h - 0.062, d * 0.211]);
            f.sweep(
              silver,
              [
                [flank * 0.038, h - 0.116, 0, 0.019],
                [flank * 0.07, h - 0.062, d * 0.211, 0.013],
                [...tip, 0.008],
              ],
              4
            );
          }
          f.face(face, [[0, h - 0.112, 0], tip, [0, h + 0.041, 0]]);
          f.sweep(
            silver,
            [
              [0, h + 0.041, 0, 0.018],
              [...tip, 0.007],
            ],
            4
          );
          f.sweep(
            pale,
            [
              [...low, 0.006],
              [...b, 0.026],
              [...tip, 0.006],
            ],
            5
          );
        }
        f.sweep(
          silver,
          [
            [0, h - 0.047, 0, 0.064],
            [0, h + 0.101, 0, 0.061],
            [0, h + (pole ? 0.527 : 0.208), 0, 0.003],
          ],
          6
        );
      }
    }
    const weapon = mount(
      hand,
      f,
      ["Longsword", "Battleaxe", "Maul", "Longbow", "Wand", "Glaive", "Sabre"][kind]
    );
    if (bow)
      for (const d of hands) {
        const line = new Form();
        line.sweep(
          silver,
          [
            [0, 0, 0, 0.007],
            [0, 1, 0, 0.007],
          ],
          4
        );
        mount(weapon, line, "Bowstring", 0, d * h, -0.217);
      }
    return weapon;
  }

  // Cache a short arc-length table and the intervals of like gestures.
  // A pause, a hidden competitor, and seeking backwards all land on the
  // same foot without integrating velocity from the last rendered frame.
  function trace(line) {
    const knots = [],
      clips = [],
      points = line.points;
    let meters = 0,
      previous = points[0];
    for (const [i, p] of points.entries()) {
      const last = points[i - 1];
      if (last) {
        const cuts = min(6, 1 + floor(distance(p, last) / 0.412));
        for (let j = 1; j < cuts; j++) {
          const q = FrostPacesetter.at(line, mix(last.ms, p.ms, j / cuts));
          meters += distance(previous, q);
          knots.push({ ...q, meters });
          previous = q;
        }
        meters += distance(previous, p);
      }
      knots.push({ ...p, meters });
      previous = p;
      if (!last || last.move !== p.move) clips.push({ ms: p.ms, end: line.duration, move: p.move });
      clips.at(-1).end = points[i + 1]?.ms ?? line.duration;
    }
    // Unwrap once. Integrate piecewise-linear headings rather than
    // filtering previous frames or averaging across the ±π seam.
    for (const [i, k] of knots.entries()) {
      const a = knots[i - 1];
      k.bearing = i ? a.bearing + wrap(k.angle - a.angle) : k.angle;
      k.area = i ? a.area + (k.ms - a.ms) * (a.bearing + k.bearing) * 0.5 : 0;
    }
    for (const k of knots) k.face = facing(knots, k.ms);
    return { knots, clips, line };
  }
  function preceding(list, key, value) {
    let lo = 0,
      hi = list.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid][key] <= value) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  function facing(knots, ms) {
    function integral(t) {
      const i = preceding(knots, "ms", t),
        a = knots[i],
        b = knots[i + 1];
      const dt = t - a.ms,
        slope = !b || dt <= 0 ? 0 : (b.bearing - a.bearing) / (b.ms - a.ms);
      return a.area + dt * (a.bearing + 0.5 * dt * slope);
    }
    // A recorded half-turn may only take one sample. The eyes lead
    // into the turn, then the shoulders, hips and the loose cloak.
    return (integral(ms + 57) - integral(ms - 147)) / 204;
  }
  function mark(path, meters, d) {
    const { knots } = path;
    const i = preceding(knots, "meters", meters);
    const a = knots[i],
      b = knots[i + 1] || a;
    const u = clamp((meters - a.meters) / (b.meters - a.meters || 1));
    const heading = mix(a.face, b.face, u);
    return {
      x: mix(a.x, b.x, u) + d * 0.179 * cos(heading),
      z: mix(a.z, b.z, u) - d * 0.179 * sin(heading),
      heading,
    };
  }
  function action(path, p) {
    const { line, clips, knots } = path,
      { ms } = p;
    const a = FrostPacesetter.at(line, ms - 94),
      b = FrostPacesetter.at(line, ms + 78);
    const speed = ((distance(p, a) + distance(p, b)) * 1000) / max(1, b.ms - a.ms);
    const pace = ease(speed, 0.032, 3.81);
    const angle = facing(knots, ms);
    const turn = clamp(facing(knots, ms + 51) - facing(knots, ms - 64), -1, 1);
    const yaw = -0.134 * turn;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const span = hypot(dx, dz) || 1;
    const forward = (dx * sin(angle) + dz * cos(angle)) / span;
    const sideways = (dx * cos(angle) - dz * sin(angle)) / span;
    const knot = knots[preceding(knots, "ms", ms)];
    const meters = knot.meters + distance(knot, p);
    const stride = meters / 2.56,
      step = sin((stride + 0.089) * tau) * pace;
    const clip = clips[preceding(clips, "ms", ms)];
    const length = max(1, clip.end - clip.ms),
      u = clamp((ms - clip.ms) / length);
    // Long runs of attack samples indicate a held button. Reconstruct
    // the rhythm, never a new hit, projectile, spell sound or aim marker.
    const rounds = max(1, Math.round(length / (p.move === 2 ? 485 : 674)));
    const phase = (u * rounds) % 1;
    // An interrupted cast can last just one simulation tick. Show the
    // intent, not the entire swing compressed into a single frame.
    const cycle = sin(PI * phase),
      intent = ease(length / rounds, 12, 238);
    const power = cycle * (0.234 + 0.766 * cycle) * intent;
    const stroke = p.move === 2 ? power : 0;
    const wind = stroke * (1 - ease(phase, 0.32, 0.601));
    const cut = stroke - wind;
    const spell = p.move === 3 ? power : 0;
    const flex = ease(length, 8, 117);
    const rush = p.move === 4 ? sin(PI * u) * flex : 0;
    const guard = p.move === 5 ? ease(u, 0, 0.19) * (1 - ease(u, 0.78, 1)) * flex : 0;
    const recoil = p.move === 6 ? sin(PI * ease(u, 0, 1) ** 0.68) * flex : 0;
    const shot = p.move === 2 || p.move === 3 ? intent : 0;
    const lift = shot * ease(phase, 0, 0.353) * (1 - ease(phase, 0.698, 1));
    return {
      t: ms * 0.001,
      p,
      pace,
      step,
      stride,
      turn,
      yaw,
      angle,
      forward,
      sideways,
      phase,
      lift,
      shot,
      stroke,
      wind,
      cut,
      spell,
      rush,
      guard,
      recoil,
    };
  }
  function foot(path, a, sole) {
    const { stride, pace, p, rush, guard } = a,
      d = sole.leg.d;
    const phase = (stride + (d > 0 ? 0.5 : 0)) % 1;
    const stance = 0.328;
    const center = (stride + stance * 0.5 - phase) * 2.56;
    const front = mark(path, center, d);
    const swing = clamp((phase - stance) / (1 - stance));
    const next = swing ? mark(path, center + 2.56, d) : front;
    const u = ease(swing);
    const x = mix(front.x, next.x, u) - p.x,
      z = mix(front.z, next.z, u) - p.z;
    const c = cos(a.angle),
      s = sin(a.angle);
    const wave = sin(PI * swing) * pace;
    const spread = 0.193 + 0.065 * guard;
    const across = d * clamp(d * (c * x - s * z), 0.101, 0.461);
    const along = clamp(s * x + c * z, -0.544, 0.527);
    const turn = wrap(front.heading + u * wrap(next.heading - front.heading) - a.angle);
    Art.footing.fit(
      {
        x: mix(d * spread, across, pace),
        z: mix(d * 0.102, along, pace) + d * (0.04 * guard + 0.085 * rush),
        turn: 0.108 * d + 0.821 * clamp(turn, -0.482, 0.482) * pace,
        clearance: wave * (0.181 + 0.089 * (1 - swing) + 0.071 * rush),
        pitch: wave * (0.206 + 0.595 * cos(PI * swing)),
      },
      sole,
      0.017
    );
  }
  function plant(rig, path, a) {
    const { pace, step, recoil, yaw, turn, rush, guard, cut, t } = a;
    const seat = rig.body.position;
    const bob = (0.52 - step * step) * 0.084 * pace;
    seat.set(
      0.031 * step + 0.044 * turn,
      1.213 + bob + 0.011 * sin(2.371 * t) - 0.063 * pace - 0.236 * rush - 0.126 * recoil - 0.086 * guard,
      0.041 * cut - 0.044 * recoil
    );
    // Use the actual outline of each shoe and keep both thigh lengths,
    // even on a recording where a change of direction was compressed.
    for (const sole of rig.soles) {
      foot(path, a, sole);
      const d = sole.leg.d,
        target = sole.target,
        start = sole.leg.start;
      start.set(seat.x + 0.132 * d, 0, seat.z - d * (0.132 * yaw + 0.027 * step));
      const span = (start.x - target.x) ** 2 + (start.z - target.z) ** 2;
      seat.y = min(seat.y, target.y + sqrt(max(0.016, (legLength * 2 - 0.002) ** 2 - span)));
    }
    for (const sole of rig.soles) {
      const { leg } = sole;
      leg.start.y = seat.y;
      leg.thigh.position.copy(leg.start);
      Art.footing.bend(sole, leg.start, sole.target, sole.turn + leg.d * 0.089);
    }
  }
  const euler = new T.Euler(),
    aim = new T.Quaternion();
  const rear = V(),
    fore = V(),
    shaft = V();
  function reach(arm, target, turn) {
    Art.footing.bend(arm.chain, arm.upper.position, target, turn, -1);
  }
  function archery(rig, a) {
    const [right, left] = rig.arms,
      { step, rush, recoil, guard, pace, phase: u, lift, shot } = a;
    const draw = shot * ease(u, 0.167, 0.501);
    const finger = draw * (1 - ease(u, 0.702, 0.962));
    const tension = ease(shot, 0.875, 1) * ease(u, 0.128, 0.157) * (1 - ease(u, 0.559, 0.643));
    const touch = shot * ease(u, 0, 0.157) * (1 - ease(u, 0.545, 0.702));
    // Hold the stave out with the forward shoulder. The string tracks
    // the other palm up to release; the hand lingers beside the cheek.
    fore
      .set(
        0.396 + 0.047 * pace + 0.142 * guard,
        0.081 + 0.103 * pace + 0.141 * guard,
        0.289 - 0.126 * step - 0.158 * rush + 0.076 * guard
      )
      .lerp(shaft.set(0.537, 0.548, 0.771), lift);
    reach(left, fore, -0.714);
    aim.setFromEuler(
      euler.set(
        0.135 - 0.107 * lift,
        0.891 - 0.053 * lift,
        -0.593 + 0.547 * lift - 0.421 * rush - 0.173 * guard,
        "YXZ"
      )
    );
    left.hand.quaternion.multiply(aim);
    const nock = shaft.set(0, 0, -0.217).applyQuaternion(aim).add(fore);
    rear
      .set(
        -0.128 - 0.114 * recoil - 0.161 * rush,
        0.059 + 0.117 * pace + 0.145 * guard,
        0.349 + 0.123 * step + 0.144 * rush
      )
      .lerp(nock, touch);
    rear.lerp(shaft.set(-0.267, 0.538, 0.123), finger);
    reach(right, rear, 0.721);
    const point = rig.temp.subVectors(rear, fore).applyQuaternion(aim.invert());
    point.lerp(shaft.set(0, 0, -0.217), 1 - tension);
    for (const cord of rig.weapon.children) {
      shaft.subVectors(point, cord.position);
      cord.scale.y = shaft.length();
      cord.quaternion.setFromUnitVectors(rig.axis, shaft.normalize());
    }
  }
  function polearm(rig, a) {
    const [right, left] = rig.arms,
      { step, wind, cut, spell, guard, recoil, rush } = a;
    // Both palms share a staff. Load it upright before driving the point
    // out, the trailing hand sliding forward as the shoulders uncoil.
    rear.set(
      -0.262 - 0.092 * wind + 0.047 * cut - 0.081 * recoil,
      0.066 + 0.015 * step + 0.127 * wind + 0.147 * cut + 0.183 * spell + 0.099 * guard,
      0.247 + 0.041 * step - 0.141 * wind + 0.105 * cut - 0.064 * rush
    );
    shaft
      .set(
        0.59 - 0.052 * wind - 0.257 * cut + 0.267 * guard,
        0.476 + 0.64 * wind - 0.397 * cut + 0.683 * spell - 0.311 * rush + 0.069 * step,
        0.497 + 0.584 * cut - 0.31 * guard - 0.225 * recoil
      )
      .normalize();
    // Intersect the shaft with the forward arm's reach sphere. At the
    // end of a moving thrust the palm must slide, never leave the haft.
    const reach2 = (left.chain.l1 + left.chain.l2 - 0.012) ** 2;
    fore.subVectors(left.upper.position, rear);
    const base = fore.dot(shaft);
    const limit = base + sqrt(max(0, base * base + reach2 - fore.lengthSq()));
    fore.copy(rear).addScaledVector(shaft, min(limit, 0.631 - 0.213 * cut));
    reach(right, rear, 0.801);
    reach(left, fore, -0.826);
    rig.weapon.quaternion.setFromUnitVectors(rig.axis, shaft);
  }
  function handsPose(rig, a) {
    const { kind, arms } = rig;
    if (kind === 3) return archery(rig, a);
    if (kind === 5) return polearm(rig, a);
    const { step, pace, spell, wind, cut, recoil, rush, guard, t, stroke } = a;
    const twins = kind === 6;
    const motion = 1 - max(guard, spell, rush, stroke, recoil);
    for (const { d, upper, lower, hand } of arms) {
      const lead = d < 0;
      const armed = lead || twins;
      const load = lead ? wind + cut : 0;
      const reach = armed ? cut * 0.958 : guard * 0.868;
      const lift = lead ? spell * 1.237 + wind * 1.149 : guard * 0.268 + spell * 0.537;
      const swing = step * motion * d * (armed ? 0.382 : 0.547);
      upper.rotation.set(
        -0.271 + swing - reach - lift - 0.357 * rush * d + 0.264 * recoil,
        -0.042 * d + (lead ? 0.236 * cut - 0.532 * wind : -0.366 * guard),
        d * (0.194 + 0.07 * pace + 0.35 * recoil + 0.276 * spell + 0.18 * load) - 0.106 * guard,
        "YXZ"
      );
      lower.rotation.set(
        -0.823 -
          0.238 * pace * motion -
          0.252 * wind +
          0.66 * cut * Number(armed) -
          0.225 * guard +
          0.023 * sin(3.21 * t + d) -
          0.533 * spell * Number(!lead),
        0.073 * d,
        -d * (0.101 + 0.216 * guard + 0.131 * cut),
        "YXZ"
      );
      let pitch =
        0.624 +
        0.18 * pace +
        0.093 * swing -
        1.292 * wind +
        0.991 * cut -
        0.838 * spell -
        0.54 * guard +
        0.57 * rush +
        0.429 * recoil;
      let yaw = -0.254 + 0.573 * cut - 0.317 * wind;
      let roll = -d * (0.424 + 0.182 * pace) + 0.326 * wind - 0.744 * cut;
      if (!armed) {
        pitch = -0.218 - 0.193 * guard;
        yaw = 0.947 - 0.944 * guard - 0.139 * pace;
        roll = -0.113 + 0.358 * step;
      } else if (twins && !lead) {
        pitch = 0.798 + wind * 0.723 - cut * 0.559;
        yaw = 0.246 - 0.54 * cut;
      }
      // The wrist follows the arm but keeps the blade in its fighting plane.
      hand.quaternion
        .copy(upper.quaternion)
        .multiply(lower.quaternion)
        .invert()
        .multiply(aim.setFromEuler(euler.set(pitch, yaw, roll, "YXZ")));
    }
  }
  function knight(root, r) {
    const kind = r?.grip ?? shape(r, 0);
    const actor = attach(root, new T.Group(), "Recorded rider");
    const pivot = joint(actor, "Gait bearing");
    const body = cuirass(pivot, r),
      head = helmet(body, r);
    const legs = hands.map((d) => leg(pivot, r, d));
    const arms = hands.map((d) => arm(body, r, d));
    const weapon = armament(arms[kind === 3 ? 1 : 0].hand, kind);
    if (kind === 6) armament(arms[1].hand, 6);
    else if (kind < 3 || kind === 4) board(arms[1].hand, shape(r, 9));
    mantle(body, r);
    // A single hollow knot, legible above a crowded fight from either
    // camera. Its accent matches the old pennon, not an enemy health bar.
    const knot = new Form();
    for (const d of hands) {
      knot.face(gleam, [
        [0, 0.169, 0],
        [0.119 * d, 0.037, 0],
        [0.073 * d, 0.037, 0],
        [0, 0.106, 0],
      ]);
      knot.face(gleam, [
        [0.119 * d, 0.037, 0],
        [0, -0.101, 0],
        [0, -0.038, 0],
        [0.073 * d, 0.037, 0],
      ]);
      knot.face(gleam, [
        [0.091 * d, -0.063, 0],
        [0, -0.181, 0],
        [0, -0.119, 0],
      ]);
    }
    knot.face(Art.chased(colors[(r?.hunt?.[0] ?? -1) % 3] || 0xeafff7), [
      [0, 0.086, 0],
      [0.033, 0.037, 0],
      [0, -0.012, 0],
      [-0.033, 0.037, 0],
    ]);
    mount(actor, knot, "Pace knot", 0, 2.931);
    const material = spirit(),
      redraw = merge(actor, material, 3.56);
    actor.updateMatrixWorld(true);
    const soles = legs.map((leg) => ({
      l1: legLength,
      l2: legLength,
      leg,
      target: leg.target,
      rim: Art.footing.rim(actor.userData.hitSurface.parts, leg.ankle),
    }));
    return {
      actor,
      pivot,
      body,
      arms,
      head,
      soles,
      material,
      redraw,
      kind,
      weapon,
      temp: V(),
      axis: V(0, 1, 0),
    };
  }
  function pose(rig, path, a) {
    const { actor, body, head } = rig;
    const { p, yaw, turn, pace, step, forward, sideways, rush, recoil, guard, wind, cut, spell, t } = a;
    actor.position.set(p.x, 0, p.z);
    actor.rotation.y = p.angle;
    rig.pivot.rotation.y = wrap(a.angle - p.angle);
    plant(rig, path, a);
    const strike =
      rig.kind === 3 ? -0.692 * a.lift : -0.401 * wind + (rig.kind === 5 ? 0.104 : 0.516) * cut;
    const twist = yaw + 0.124 * step + strike + 0.159 * guard;
    body.rotation.set(
      0.051 +
        0.016 * sin(2.38 * t) +
        pace * forward * 0.183 +
        0.382 * rush +
        0.21 * cut +
        0.126 * guard -
        0.187 * recoil -
        0.136 * wind -
        0.104 * spell,
      twist,
      -0.061 * step - 0.117 * turn - 0.128 * sideways * pace + 0.219 * recoil,
      "YXZ"
    );
    head.rotation.set(
      0.031 + 0.059 * pace - 0.108 * rush - 0.164 * recoil,
      -0.693 * twist + 0.114 * turn,
      -body.rotation.z * 0.642,
      "YXZ"
    );
    handsPose(rig, a);
    rig.redraw();
  }

  // A torn, forked pennon on a short pin. No radius, tether, landing
  // reticle or other sign which could invite the player into a false ward.
  function pennon(root, standard) {
    const pole = attach(root, new T.Group(), "Memory of the standard");
    const f = new Form(),
      thread = cloth(0x8ef6f4),
      color = lit(colors[standard] || colors[0]);
    f.sweep(
      face,
      [
        [0, 0.067, 0, 0.018],
        [0, 1.334, 0, 0.031],
        [0, 1.446, 0, 0.017],
      ],
      6
    );
    for (const d of hands) {
      f.sweep(
        silver,
        [
          [0, 1.353, 0, 0.016],
          [d * 0.078, 1.481, 0, 0.019],
          [0, 1.659, 0, 0.005],
        ],
        4
      );
      f.sweep(
        silver,
        [
          [0, 0.084, 0, 0.011],
          [d * 0.084, 0.23, 0, 0.014],
          [0, 0.314, 0, 0.004],
        ],
        4
      );
    }
    f.rock(color, 0, 1.488, 0, 0.083, 0.188, 0.087);
    const edge = (u, v) => {
      const x = u * (0.461 + 0.217 * abs(2 * v - 1));
      return [x, 1.341 - 0.401 * v - 0.119 * x - 0.051 * sin(6.51 * x), 0];
    };
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 8; j++) {
        const a = i / 11,
          b = (i + 1) / 11,
          c = j / 8,
          d = (j + 1) / 8;
        const binding = !j || j === 7 || i === 10 || i === 1 || i === 4 + floor(abs(j - 3.5));
        f.face(binding ? thread : silk, [edge(a, c), edge(b, c), edge(b, d), edge(a, d)]);
      }
    mount(pole, f, "Pennon");
    const material = spirit(true),
      redraw = merge(pole, material, 1.86);
    redraw();
    return { pole, material };
  }

  // Weave two tapering threads along the last fraction of a second
  // of the *recorded* route. Dissolve across stops and hard cuts. The
  // time and the direction of the bends do not depend on frame rate.
  function afterimage(root, low) {
    const rows = low ? 11 : 21;
    const g = new T.BufferGeometry();
    const pos = new T.Float32BufferAttribute((rows + 1) * 6 * 3, 3).setUsage(T.DynamicDrawUsage);
    const col = new T.Float32BufferAttribute((rows + 1) * 6 * 4, 4).setUsage(T.DynamicDrawUsage);
    const ids = [];
    for (let i = 0; i < rows; i++)
      for (const j of [0, 1, 3, 4]) {
        const a = i * 6 + j;
        ids.push(a, a + 1, a + 6, a + 1, a + 7, a + 6);
      }
    g.setIndex(ids);
    g.setAttribute("position", pos);
    g.setAttribute("color", col);
    const material = new T.MeshBasicMaterial({
      transparent: true,
      forceSinglePass: true,
      vertexColors: true,
      depthWrite: false,
      depthTest: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
    const mesh = attach(root, new T.Mesh(g, material), "Silk wake");
    mesh.frustumCulled = false;
    mesh.renderOrder = -4;
    return (line, a, h, opacity) => {
      const { p, pace, rush, t } = a;
      mesh.visible = opacity * pace > 0.028;
      if (!mesh.visible) return;
      let prev = p,
        count = ids.length,
        vx = cos(a.angle),
        vz = -sin(a.angle);
      for (let i = 0; i <= rows; i++) {
        const u = i / rows,
          m = p.ms - (408 + 109 * rush) * u;
        const q = i ? FrostPacesetter.at(line, m) : p;
        const length = distance(prev, q);
        if (length > 0.92) {
          count = max(0, i - 1) * 24;
          break;
        }
        if (length > 0.003) {
          const x = (prev.z - q.z) / length,
            z = (q.x - prev.x) / length;
          const sign = vx * x + vz * z < 0 ? -1 : 1;
          vx = sign * x;
          vz = sign * z;
        }
        const near = ease(distance(h, q), 0.354, 1.187);
        const fade = 0.634 * opacity * pace * near * (1 - u) ** 1.12 * ease(m, 0, 36);
        const wave = t * 4.12 - u * 6.6;
        for (let j = 0; j < 2; j++) {
          const d = hands[j],
            k = i * 6 + j * 3;
          const spread = d * (0.204 + u * 0.183 * cos(wave + d));
          const w = (0.078 + 0.035 * rush) * (1 - 0.79 * u);
          const x = q.x + spread * vx,
            z = q.z + spread * vz;
          const y = 0.323 - 0.175 * u + 0.103 * sin(wave + d) + 0.096 * rush;
          pos.setXYZ(k, x - vx * w, y - w * 0.426, z - vz * w);
          pos.setXYZ(k + 1, x, y, z);
          pos.setXYZ(k + 2, x + vx * w, y + w * 0.426, z + vz * w);
          col.setXYZW(k, 0.061, 0.361, 0.921, 0);
          col.setXYZW(k + 1, 0.394, 0.923, 1, fade);
          col.setXYZW(k + 2, 0.14, 0.56, 0.879, 0);
        }
        prev = q;
      }
      pos.needsUpdate = col.needsUpdate = true;
      g.setDrawRange(0, count);
    };
  }

  function clear(view) {
    if (!view.pacer) return;
    Art.release(view.pacer.root);
    view.pacer = null;
  }
  function create(view, rival) {
    const root = attach(view.scene, new T.Group(), "Pace rival");
    const { record, line } = rival;
    const path = trace(line),
      rider = knight(root, record);
    const flag = pennon(root, (record?.hunt?.[0] ?? view.game.moot.standard) % 3);
    const wake = afterimage(root, view.quality === "fast" || view.software);
    return { root, path, rider, flag, wake, record };
  }
  // Even in the tight camera, a ribbon or shield may never take
  // precedence over a living combatant or a telegraphed attack.
  const focus = V(),
    target = V();
  function visibility(view, point, height) {
    const { game: g, camera } = view;
    const chase = camera?.isPerspectiveCamera;
    if (chase) focus.set(point.x, height, point.z).applyMatrix4(camera.matrixWorldInverse);
    let room = ease(distance(g.h, point), 0.153, 1.132);
    for (const enemy of g.enemies || []) {
      const r = enemy.kind === 2 ? 1.24 : 0.643;
      room = min(room, 0.31 + 0.69 * ease(distance(enemy, point), r * 0.35, r * 1.48));
      if (chase && focus.z < -0.1) {
        // In pursuit a rival several metres ahead of the boss can
        // still cover its wind-up. Compare at the enemy's eye plane.
        const lift = enemy.kind === 2 ? 1.39 : 1.057;
        target.set(enemy.x, lift, enemy.z).applyMatrix4(camera.matrixWorldInverse);
        if (target.z > focus.z + r) continue;
        const scale = target.z / focus.z;
        const gap = hypot(focus.x * scale - target.x, (focus.y * scale - target.y) * 0.672);
        const depth = 1 - ease(target.z - focus.z, 0, r);
        room = min(room, 1 - 0.776 * depth * (1 - ease(gap, r * 0.193, r * 1.673)));
      }
    }
    for (const hazard of g.danger || []) {
      const r = hazard.r || 0;
      if (r && distance(point, hazard) < r + 0.21) room = min(room, 0.432);
    }
    return room;
  }
  function update(view, dt) {
    const g = view.game,
      m = g.moot,
      rival = m?.rival,
      line = rival?.line;
    if (
      view.pacer &&
      (view.pacer.path.line !== line ||
        view.pacer.record !== rival?.record ||
        view.pacer.root.parent !== view.scene)
    )
      clear(view);
    const ms = 1000 * g.time;
    if (
      !line?.points?.length ||
      !(ms >= 0 && ms < line.duration) ||
      g.town ||
      g.result ||
      view.frozen ||
      m.draft ||
      rival.hide
    ) {
      if (view.pacer) view.pacer.root.visible = false;
      return;
    }
    const state = (view.pacer ??= create(view, rival));
    const { root, path, rider, flag, wake } = state;
    root.visible = true;
    const p = FrostPacesetter.at(line, ms),
      a = action(path, p);
    const fade = ease(line.duration - ms, 0, 244);
    const opacity = fade * visibility(view, p, 1.237);
    const flow = view.feedback !== 0;
    const clock = flow ? a.t : 0;
    const u = rider.material.uniforms;
    u.hero.value.set(g.h.x, 1.195, g.h.z);
    u.pulse.value.set(clock, opacity, +flow, max(a.spell, a.cut, a.rush));
    u.wind.value.set(a.turn, a.pace, sin(a.angle - p.angle), cos(a.angle - p.angle));
    pose(rider, path, a);
    rider.actor.visible = opacity > 0.023;
    wake(line, a, g.h, flow ? opacity : 0);
    const { pole } = flag,
      f = p.flag;
    pole.visible = !!f;
    if (!f) return;
    const b = flag.material.uniforms;
    const live = m.field?.flag;
    const separate = !live ? 1 : ease(distance(f, live), 0.392, 1.114);
    const alpha = min(ease(ms - f.ms, 0, 78), ease(f.until - ms, 0, 151));
    const weight = alpha * fade * visibility(view, f, 0.982) * separate;
    pole.position.set(f.x, 0.125 * (1 - alpha), f.z);
    pole.rotation.y = 0.219 + 0.071 * sin(clock * 3.41);
    pole.visible = weight > 0.023;
    b.hero.value.copy(u.hero.value);
    b.pulse.value.set(clock, weight * 0.82, +flow, 0);
  }
  return { update, clear };
})();
