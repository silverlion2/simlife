"use strict";
// The bearer of the last light. Six articulated rose windows of leaded
// crystal fold around a floating, gilded figure. Irregular glass catches
// the sky at grazing angles as the leaves rotate past the viewer.
Art.seraph = (() => {
  const { T, Form, tau, pi, alloy, chased, lit, hide } = Art;
  const { mount, leaf, brooch, crest } = Art.craft;
  const { sin, cos } = Math;
  const D = Art.deepfolk;
  const { sides, cap, smooth, chain, cable, collar, rivets, bezel, bronze, gold, pale, black } = D;
  const ivory = Art.horn(0xffeccb),
    umber = hide(0x46314c),
    sky = chased(0x245664),
    violet = chased(0x44316e);
  const lead = alloy(0x322c4a),
    stitch = alloy(0xc98e58),
    silverleaf = alloy(0xc6b79e),
    veil = 0x30244e;
  const linen = 0xbda685,
    cream = 0xd9c8a9,
    flax = 0x8f7358;
  const gem = 0x6cf1ff,
    warm = 0xffc765,
    pearl = lit(0xe3ffff),
    cold = lit(gem),
    ember = lit(warm);
  function glass() {
    return new T.ShaderMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: { glint: { value: 0 }, time: { value: 0 }, focus: { value: new T.Vector3(200, 0, 200) } },
      vertexShader: `
        varying vec3 point, toEye, plane, tint, world;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          plane=normalize(normalMatrix*normal);
          point=position;
          tint=color;
          world=(modelMatrix*vec4(position,1.)).xyz;
          toEye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 point, toEye, plane, tint, world;
        uniform float glint,time;
        uniform vec3 focus;
        void main(){
          vec3 eye=normalize(toEye);
          vec3 n=normalize(plane)*(gl_FrontFacing?1.:-1.);
          float rim=pow(1.-abs(dot(eye,n)),3.);
          vec3 r=reflect(-eye,n);
          float corner=dot(point,vec3(3.,2.5,1.6));
          vec3 dispersion=.5+.5*cos(5.41*r.y+2.17*r.x+corner+vec3(.1,2.1,4.2)+time*.91);
          float sky=pow(max(0.,dot(r,normalize(vec3(.261,.697,.713)))),13.);
          float stripe=pow(max(0.,sin(corner-r.y+time*1.73)),13.);
          vec3 pool=tint*(.61+.48*glint+.291*r.y);
          // Frost in the channels catches the sky but keeps the leaded
          // centre dark enough to see through around a packed wing.
          vec3 jewel=pool+dispersion*(sky*.589+rim*.611+.101*glint)+vec3(.107,.146,.18)*stripe;
          jewel+=vec3(.904,.702,.357)*glint*(.42*stripe+.144);
          // Fade across the knight's projected silhouette in close combat.
          vec3 ray=normalize(world-cameraPosition);
          vec3 toTarget=focus-cameraPosition;
          float off=length(toTarget-ray*dot(ray,toTarget));
          float clear=mix(.14,1.,smoothstep(.46,1.06,off));
          if(length(world-cameraPosition)>length(toTarget))clear=1.;
          gl_FragColor=vec4(jewel,(.721+.23*rim+.041*glint)*clear);
          #include <colorspace_fragment>
        }`,
    });
  }
  const panes = [0x4098a1, 0x324a83, 0x84579d, 0xb381ae, 0x5d83b9, 0x513973, 0xc28a56, 0x90b3bd];
  function wing(d, rank, shader) {
    const f = new Form(),
      a = new Form();
    a.sweep(
      lead,
      [
        [0, 0, 0, 0.124],
        [d * 0.215, 0.099, -0.038, 0.111],
        [d * 0.416, 0.116, -0.143, 0.089],
        [d * 0.677, 0.037, -0.154, 0.052],
      ],
      8,
    );
    a.sweep(
      stitch,
      [
        [d * 0.216, 0.068, 0, 0.051],
        [d * 0.327, -0.091, -0.027, 0.051],
        [d * 0.586, -0.112, -0.063, 0.046],
        [d * 0.67, 0.031, -0.132, 0.034],
      ],
      7,
    );
    leaf(a, silverleaf, gold, [d * 0.051, 0.023, 0.041], [d * 0.481, 0.261, -0.076], 0.092, cold);
    bezel(a, d * 0.181, 0, 0.068, 0.122, bronze, sky, 6);
    brooch(a, pale, gem, d * 0.181, 0.005, 0.096, 0.078);
    const shoulder = a.bake();
    const n = rank === 2 ? 4 : 5;
    const length = [1, 0.938, 0.823][rank];
    const pane = (i) => ({ material: shader, tint: panes[(i + 8) % 8] });
    for (let i = 0; i < n; i++) {
      const v = i / (n - 1);
      const reach = (1.497 + 0.527 * v + 0.163 * sin(pi * v)) * length;
      const bow = 0.102 + 0.286 * v;
      const y0 = -0.096 + 0.257 * v;
      const y1 = (v - 0.414) * [1.206, 1.108, 0.968][rank];
      const z1 = -0.341 + 0.257 * v;
      const h = 0.114 - 0.022 * v;
      // A central ridge splits each lancet. Both sides meet in a
      // single point at the tip, with a lead strip covering each join.
      const point = (t, w = 0, relief = 0) => {
        const r = sin(pi * t) ** 0.641 * h * (1.277 + 0.251 * t) + 0.002;
        return [
          d * (reach * t + (i % 2 ? 0.071 : 0) * t ** 2 - 0.044 * w * y1 * sin(t * pi)),
          y0 + y1 * t + bow * sin(pi * t) * 0.426 + r * w,
          z1 * t - 0.143 * sin(pi * t) - 0.06 * v + relief * r,
        ];
      };
      const knots = [0, 0.114, 0.236, 0.408, 0.561, 0.736, 0.927, 1];
      for (let j = 1; j < knots.length; j++) {
        const s = knots[j - 1],
          t = knots[j];
        for (const sign of sides) {
          const left = point(s, sign),
            right = point(t, sign),
            top = point(t, 0, 0.489),
            base = point(s, 0, 0.489);
          const tone = i + rank * 2 + j;
          f.face(pane(tone), [base, left, top]);
          f.face(pane(tone + (sign < 0 ? -1 : 1)), [left, right, top]);
          if (j % 2 === 0) f.beam(lead, left, top, 0.016, 0.012);
        }
        if (j === 2 || j === 5) f.beam(gold, point(t, -1), point(t, 1), 0.012, 0.014);
      }
      for (const k of sides) {
        f.sweep(
          k === 1 && i === n - 1 ? gold : lead,
          knots.map((t) => [...point(t, k), 0.009 + (1 - t) * 0.011]),
          5,
        );
      }
      f.sweep(
        silverleaf,
        knots.map((t) => [...point(t, 0, 0.533), 0.005 + 0.031 * (1 - t) ** 2]),
        5,
      );
      for (const u of [0.295, 0.547, 0.763]) {
        const p = point(u, 0, 0.62);
        f.rock(gold, ...p, 0.071, 0.059, 0.063);
        f.rock(u > 0.7 ? pearl : cold, p[0], p[1], p[2] + 0.036, 0.04, 0.04, 0.039);
      }
      const stem = point(0.627, 0, 0.532),
        end = point(1, 0, 0.061);
      if (i % 2 !== 0) leaf(f, gold, silverleaf, stem, end, 0.037, ember);
      f.sweep(
        gold,
        [
          [...point(0.881), 0.019],
          [...end, 0.022],
          [d * (reach + 0.126 + (i % 2 ? 0.071 : 0)), end[1] + 0.022, end[2] - 0.044, 0.001],
        ],
        5,
      );
    }
    // A half rose at the hinge and the flared upper rail.
    for (let i = 0; i < 8; i++) {
      const phi = (i * pi) / 4;
      const p = (r) => [d * sin(phi) * r, cos(phi) * r, 0.061 + 0.04 * r];
      leaf(f, gold, bronze, p(0.089), p(0.252), 0.037, i % 2 ? cold : ember);
    }
    f.hoop(stitch, 0, 0, 0.062, 0.221, 0.016, 0, 0, 0, 28);
    f.hoop(ember, 0, 0, 0.056, 0.248, 0.008, 0, 0, 0, 32);
    crest(f, pale, sky, gem, 0, 0, 0.079, 0.145, 8);
    const rail = [
      [0, 0.153, 0],
      [d * 0.362, 0.336, -0.091],
      [d * 0.871, 0.491, -0.171],
      [d * 1.37 * length, 0.606, -0.146],
      [d * 2.164 * length, 0.779, -0.172],
    ];
    cable(f, gold, rail, 0.023, 6);
    for (let j = 1; j <= 3; j++) {
      const [x, y, z] = rail[j];
      leaf(f, silverleaf, gold, [x, y - 0.071, z], [x + d * 0.358, y + 0.148, z - 0.017], 0.061, cold);
    }
    const fan = mount(shoulder, f, d * 0.639, 0.041, -0.149);
    for (const m of fan.children) if (m.material === shader) m.renderOrder = 2;
    return { shoulder, fan, d, rank };
  }
  function mask() {
    const f = new Form();
    f.orb(lead, 0, 0.024, 0, 0.387, 0.517, 0.327);
    f.orb(umber, 0, 0.021, -0.101, 0.447, 0.49, 0.376);
    f.orb(black, 0, 0.013, 0.071, 0.293, 0.369, 0.264);
    for (const d of sides) {
      const rim = [
        [0.019, -0.198, 0.164],
        [0.114, -0.118, 0.199],
        [0.195, 0.096, 0.107],
        [0.162, 0.209, 0.096],
        [0.01, 0.298, 0.064],
      ];
      const panel = rim.map(([x, y, z]) => [x * d, y, z]);
      const shade = [
        [0.027, -0.074, 0.219],
        [0.12, -0.014, 0.216],
        [0.159, 0.067, 0.163],
        [0.122, 0.143, 0.151],
        [0.019, 0.158, 0.197],
      ].map(([x, y, z]) => [x * d, y, z]);
      const ridge = (u, v) => [
        u[0] * 0.6 + v[0] * 0.4,
        u[1] * 0.6 + v[1] * 0.4,
        u[2] * 0.6 + v[2] * 0.4 + 0.019,
      ];
      for (let j = 1; j < 5; j++) {
        const p = panel[j - 1],
          q = panel[j],
          a = shade[j - 1],
          b = shade[j];
        const left = ridge(p, a),
          right = ridge(q, b);
        f.face(j % 2 ? sky : lead, [p, q, right, left], undefined, [0.49, 0.44, 0.91, 0.84]);
        f.face(j % 2 ? silverleaf : ivory, [left, right, b, a], undefined, [1, 0.96, 0.61, 0.66]);
        f.beam(stitch, left, right, 0.009, 0.006);
        f.rock(gold, ...right, 0.019, 0.024, 0.012);
      }
      cable(f, gold, panel, 0.012, 6);
      cable(f, sky, shade, 0.012, 5);
      cable(
        f,
        pale,
        [
          [d * 0.006, -0.191, 0.172],
          [d * 0.061, -0.096, 0.212],
          [d * 0.096, -0.049, 0.226],
        ],
        0.011,
        7,
      );
      f.sweep(
        cold,
        [
          [d * 0.034, 0.026, 0.211, 0.004],
          [d * 0.061, 0.031, 0.218, 0.017],
          [d * 0.102, 0.052, 0.203, 0.01],
          [d * 0.139, 0.104, 0.163, 0.001],
        ],
        7,
      );
      f.rock(pearl, d * 0.062, 0.041, 0.228, 0.017, 0.021, 0.012);
      // Nested sunburst over the recessed eye, with an unbroken
      // shadow at the brow even when a wing lines up behind it.
      f.sweep(
        lead,
        [
          [d * 0.014, 0.069, 0.236, 0.019],
          [d * 0.067, 0.086, 0.227, 0.026],
          [d * 0.119, 0.123, 0.19, 0.017],
          [d * 0.143, 0.181, 0.122, 0.006],
        ],
        6,
      );
      f.sweep(
        stitch,
        [
          [d * 0.016, 0.061, 0.253, 0.004],
          [d * 0.07, 0.067, 0.244, 0.007],
          [d * 0.121, 0.118, 0.206, 0.006],
          [d * 0.142, 0.179, 0.129, 0.002],
        ],
        5,
      );
      for (let k = 0; k < 3; k++) {
        const x = 0.019 * k;
        leaf(
          f,
          stitch,
          sky,
          [d * (0.031 + x), 0.077 + 0.012 * k, 0.248 - 0.006 * k],
          [d * (0.054 + x * 2.1), 0.23 + 0.041 * k, 0.157 - 0.031 * k],
          0.016,
          bronze,
        );
      }
      for (let j = 0; j < 3; j++) {
        const x = 0.027 * j;
        leaf(
          f,
          sky,
          stitch,
          [d * (0.03 + x), -0.006 + 0.004 * j, 0.221 - 0.002 * j],
          [d * (0.031 + x), -0.119 + 0.028 * j, 0.211 + 0.003 * j],
          0.012,
          lead,
        );
      }
      // A curtain of fine wire and dark silk below each earpiece.
      f.rod(bronze, d * 0.178, 0.067, 0, 0.224, 0.099, 0.228, 0, 0, pi * 0.5);
      f.hoop(gold, d * 0.191, -0.112, 0.128, 0.057, 0.007, 0, 0, 0, 14);
      f.sweep(
        violet,
        [
          [d * 0.14, 0.189, -0.146, 0.113],
          [d * 0.224, 0.09, -0.126, 0.088],
          [d * 0.196, -0.138, -0.119, 0.072],
          [d * 0.318, -0.452, -0.231, 0.045],
          [d * 0.362, -0.672, -0.344, 0.003],
        ],
        7,
      );
      f.sweep(
        silverleaf,
        [
          [d * 0.192, -0.082, 0.037, 0.03],
          [d * 0.231, -0.146, 0.064, 0.048],
          [d * 0.258, -0.292, 0.072, 0.019],
          [d * 0.221, -0.462, 0.119, 0.001],
        ],
        7,
      );
      f.rock(ember, d * 0.197, -0.191, 0.117, 0.033, 0.091, 0.046);
      for (let j = 0; j < 3; j++) {
        const y = 0.713 - 0.113 * j,
          x = 0.168 + 0.117 * j;
        const start = [d * (0.053 + 0.034 * j), 0.121 - 0.035 * j, 0.157 - 0.061 * j];
        const end = [d * x, y, -0.122 - 0.127 * j];
        leaf(f, j % 2 ? sky : silverleaf, stitch, start, end, 0.071, j === 1 ? cold : pale, 0.433);
      }
      f.sweep(
        gold,
        [
          [d * 0.061, 0.109, 0.188, 0.017],
          [d * 0.181, 0.271, 0.083, 0.016],
          [d * 0.165, 0.433, -0.031, 0.021],
          [d * 0.084, 0.594, -0.037, 0.002],
        ],
        6,
      );
    }
    f.sweep(
      bronze,
      [
        [0, -0.174, 0.201, 0.016],
        [0, 0.081, 0.24, 0.031],
        [0, 0.317, 0.158, 0.05],
        [0, 0.581, -0.054, 0.002],
      ],
      7,
    );
    brooch(f, sky, warm, 0, 0.193, 0.216, 0.046);
    return f;
  }
  function clock() {
    const f = new Form();
    f.hoop(gold, 0, 0, 0, 0.642, 0.019, 0, 0, 0, 64);
    f.hoop(lead, 0, 0, 0, 0.697, 0.021, 0, 0, 0, 72);
    f.hoop(ember, 0, 0, 0, 0.727, 0.006, 0, 0, 0, 72);
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36;
      const at = (r) => [sin(a) * r, cos(a) * r, 0];
      const major = i % 3 === 0,
        high = i % 9 === 0;
      f.box(
        major ? pale : bronze,
        ...at(0.681),
        major ? 0.038 : 0.014,
        major ? 0.193 : 0.102,
        0.033,
        0,
        0,
        -a,
      );
      if (!major) continue;
      leaf(f, gold, silverleaf, at(0.669), at(high ? 1.066 : 0.901), high ? 0.043 : 0.031, cold);
      f.rock(high ? pearl : ember, ...at(0.719), 0.061, 0.061, 0.062);
    }
    return f;
  }
  function vestments(sashes) {
    const f = new Form();
    f.turn(
      veil,
      0,
      0,
      0,
      [
        [0.827, 0.311],
        [0.969, 0.296],
        [1.238, 0.184],
        [1.488, 0.26],
        [1.68, 0.316],
        [1.788, 0.114],
        [1.896, 0.101],
      ],
      0.804,
      18,
    );
    f.turn(
      sky,
      0,
      0,
      0.036,
      [
        [1.142, 0.223],
        [1.309, 0.204],
        [1.476, 0.268],
        [1.659, 0.297],
      ],
      0.823,
      16,
    );
    f.turn(
      umber,
      0,
      0,
      0,
      [
        [0.865, 0.323],
        [1.032, 0.291],
        [1.239, 0.22],
      ],
      0.816,
      16,
    );
    collar(f, 0, 1.194, 0.014, 0.236, 0.121, gold, pale, 0.848);
    rivets(f, 1.18, 0.261, 0.017, 13, 0.843, pale, 0.024);
    collar(f, 0, 1.79, 0.009, 0.174, 0.182, lead, gold);
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const r = 0.154 + i * 0.061;
        const p = [d * (0.013 + i * 0.027), 1.414 + i * 0.057, 0.244 - i * 0.009];
        const q = [d * r, 1.744 + 0.036 * i, 0.129 - 0.043 * i];
        leaf(f, i % 2 ? ivory : silverleaf, gold, p, q, 0.073, i % 2 ? cold : ember);
      }
      for (let i = 0; i < 3; i++) {
        const x = 0.129 + i * 0.061;
        const y = 0.872 + 0.067 * i;
        leaf(
          f,
          i === 1 ? sky : violet,
          stitch,
          [d * x, 1.256, 0.104],
          [d * (x + 0.16), y, 0.096 - 0.069 * i],
          0.071,
          pale,
        );
      }
      const ribbon = new Form();
      const hem = [
        [0.031, 1.173, 0.208],
        [0.114, 1.02, 0.201],
        [0.164, 0.732, 0.286],
        [0.181, 0.371, 0.301],
        [0.125, 0.218, 0.349],
      ];
      const edge = [
        [0.097, 1.174, 0.172],
        [0.217, 1.008, 0.193],
        [0.243, 0.693, 0.242],
        [0.249, 0.416, 0.25],
        [0.125, 0.219, 0.347],
      ];
      const line = hem.map(([x, y, z]) => [d * x, y, z]);
      const rim = edge.map(([x, y, z]) => [d * x, y, z]);
      for (let i = 1; i < hem.length; i++)
        ribbon.face(i === 1 ? flax : i % 2 ? cream : linen, [line[i - 1], line[i], rim[i], rim[i - 1]]);
      cable(ribbon, gold, line, 0.009, 5);
      cable(ribbon, bronze, rim, 0.011, 5);
      chain(f, [d * 0.09, 1.172, 0.211], [d * 0.313, 1.036, -0.034], 0.007, stitch, 0.065, 0.116);
      ribbon.hoop(gold, d * 0.196, 0.773, 0.299, 0.044, 0.009, 0, 0, 0, 14);
      ribbon.rock(ember, d * 0.196, 0.751, 0.307, 0.031, 0.113, 0.027);
      sashes.push(new T.Group().add(ribbon.bake()));
    }
    brooch(f, pale, gem, 0, 1.17, 0.25, 0.074);
    return f;
  }
  function greave(d) {
    const a = new Form(),
      b = new Form(),
      c = new Form();
    a.turn(
      veil,
      0,
      0,
      0,
      [
        [-0.476, 0.087],
        [-0.293, 0.111],
        [-0.086, 0.134],
        [0.027, 0.157],
      ],
      0.972,
      12,
    );
    b.turn(
      lead,
      0,
      0,
      0,
      [
        [-0.489, 0.062],
        [-0.326, 0.076],
        [-0.178, 0.107],
        [-0.022, 0.114],
        [0.04, 0.094],
      ],
      1.019,
      12,
    );
    for (const j of [-1, 1])
      leaf(b, silverleaf, sky, [j * 0.083, 0.091, 0.091], [j * 0.027, -0.447, 0.073], 0.05, gold);
    leaf(b, ivory, gold, [0, 0.181, 0.096], [0, -0.271, 0.116], 0.095, ember, 0.399);
    brooch(b, gold, gem, 0, -0.041, 0.167, 0.044);
    for (const y of [-0.062, -0.391])
      b.rod(bronze, 0, y, 0, y < -0.1 ? 0.165 : 0.252, 0.029, y < -0.1 ? 0.166 : 0.245);
    c.turn(
      violet,
      0,
      0,
      0.014,
      [
        [-0.089, 0.089],
        [-0.031, 0.101],
        [0.082, 0.081],
      ],
      1.413,
      12,
    );
    c.sweep(
      silverleaf,
      [
        [0, 0.027, 0.011, 0.087],
        [0, -0.036, 0.157, 0.079],
        [0, -0.062, 0.273, 0.032],
        [0, -0.049, 0.327, 0.004],
      ],
      7,
    );
    c.rod(gold, 0, -0.061, -0.056, 0.074, 0.129, 0.088);
    return D.leg(d, a, b, c, 0.129);
  }
  function sceptre() {
    const f = new Form();
    f.rod(lead, 0, 0.031, 0, 0.072, 2.059, 0.079);
    for (const h of [-0.817, -0.661, -0.186, 0.179, 0.327, 0.612, 0.737]) {
      f.rod(gold, 0, h, 0, 0.094, 0.032, 0.091);
      f.rod(silverleaf, 0, h - 0.044, 0, 0.087, 0.013, 0.09);
    }
    for (const d of sides) {
      const a = d < 0 ? bronze : gold;
      f.sweep(
        a,
        [
          [0, 0.577, 0, 0.037],
          [d * 0.173, 0.833, 0.013, 0.041],
          [d * 0.303, 1.061, 0, 0.042],
          [d * 0.272, 1.273, 0.01, 0.023],
          [d * 0.167, 1.431, 0, 0.001],
        ],
        7,
      );
      leaf(f, sky, silverleaf, [d * 0.018, 0.263, 0], [d * 0.177, 0.921, 0.013], 0.069, cold);
      leaf(f, lead, pale, [d * 0.027, -0.681, 0], [d * 0.117, -0.984, 0.013], 0.049, ember);
    }
    f.hoop(pale, 0, 1.118, 0, 0.211, 0.018, 0, 0, 0, 29);
    f.hoop(ember, 0, 1.118, 0, 0.181, 0.008, 0, 0, 0, 28);
    f.rock(cold, 0, 1.118, 0, 0.147, 0.326, 0.145, 0, 0.317);
    f.rock(pearl, 0, 1.121, 0.043, 0.079, 0.226, 0.059);
    f.tip(gold, 0, -1.126, 0, 0.139, 0.401, 0.139, pi);
    return f;
  }
  function sleeve(d) {
    const a = new Form(),
      b = new Form();
    a.turn(
      umber,
      0,
      0,
      0,
      [
        [-0.426, 0.062],
        [-0.287, 0.083],
        [-0.047, 0.107],
        [0.044, 0.129],
      ],
      1.044,
      12,
    );
    for (let j = 0; j < 3; j++) {
      const r = 0.161 + j * 0.023;
      a.turn(
        j % 2 ? lead : sky,
        0,
        -0.121 + j * 0.071,
        0,
        [
          [-0.06, r],
          [0.017, r * 0.963],
          [0.059, r * 0.767],
        ],
        0.96,
        12,
      );
      a.hoop(gold, 0, -0.173 + j * 0.07, 0, r, 0.013, pi / 2, 0, 0, 17);
    }
    for (let i = 0; i < 3; i++) {
      const z = -0.132 + i * 0.104;
      leaf(
        a,
        silverleaf,
        gold,
        [d * 0.062, -0.034, z],
        [d * (0.257 + 0.069 * i), 0.281 - i * 0.041, z - 0.176],
        0.049,
        ember,
      );
    }
    b.turn(
      violet,
      0,
      0,
      0,
      [
        [-0.366, 0.063],
        [-0.29, 0.086],
        [-0.144, 0.118],
        [0.033, 0.081],
      ],
      1,
      12,
    );
    for (const s of sides)
      leaf(b, sky, gold, [s * 0.073, 0.074, 0.037], [s * 0.034, -0.379, 0.047], 0.041, pale);
    leaf(b, silverleaf, ivory, [0, 0.077, 0.087], [0, -0.398, 0.063], 0.073, gold);
    collar(b, 0, -0.308, 0, 0.087, 0.08, bronze, pale);
    const fist = new Form();
    D.grip(fist, d, ivory, true, d > 0);
    const hand = new Form();
    if (d > 0) {
      hand.hoop(gold, 0, -0.212, 0.103, 0.108, 0.013, 0, 0, 0, 19);
      hand.rock(cold, 0, -0.238, 0.108, 0.144, 0.173, 0.123);
    }
    const arm = D.arm(d, a, b, d > 0 ? hand : sceptre(), 0.337, 1.679);
    arm.fist = mount(arm.lower, fist, 0, -0.426, 0);
    return arm;
  }
  function seraph(studio = false) {
    const sashes = [];
    const parts = {
      torso: vestments(sashes),
      hat: mask(),
      arms: sides.map(sleeve),
      legs: sides.map(greave),
      chest: 0.697,
      front: 0.251,
      spine: 1.496,
      top: 2.026,
      shoulder: 0.773,
      gem,
      cape: Art.mantle(0x332544, 0xe5b867, true, true, 1, 1),
    };
    const rig = D.core(parts, studio, 0, 1.246, 2);
    const { actor, body, upper, head, arms, legs } = rig;
    upper.add(parts.cape, ...sashes);
    const halo = mount(upper, clock(), 0, 2.096, -0.488);
    const aurora = Art.halo(0x638dff, 3.779, 0.485);
    halo.add(aurora);
    const shader = glass(),
      fans = [];
    for (const d of sides)
      for (let j = 0; j < 3; j++) {
        const w = wing(d, j, shader);
        w.shoulder.position.set(d * 0.229, 1.736 - j * 0.087, -0.211 - 0.048 * j);
        upper.add(w.shoulder);
        fans.push(w);
      }
    // The heavy leaded fans hinge on the back frame. A refit of the
    // vestments must preserve the sweep and reach of all six spars.
    parts.wings = fans.map((w) => w.shoulder);
    const [orb, free] = arms;
    const emitter = new T.Group(),
      flame = Art.halo(gem, 0.931, 0.811);
    emitter.position.set(0, 1.118, 0);
    emitter.add(flame);
    orb.weapon.add(emitter);
    actor.userData.emitter = emitter;
    const inverse = new T.Quaternion(),
      twist = new T.Quaternion(),
      rot = new T.Euler();
    const aim = new T.Quaternion(),
      hinge = new T.Vector3();
    let tilt = 0.1,
      turn = -0.347,
      rise = 0,
      fold = 0,
      wave = 0,
      spread = 0,
      nod = 0,
      glow = 0;
    // The back wing's downstroke lifts the shin a little later than the
    // thigh. Blend to the solved foot plant for the landing and for a
    // low pass, before the normal armour/knockdown corrections.
    parts.hover = (u, { speed, use, heavy }) => {
      const lift = 1 - smooth((u.fall || 0) / 0.249);
      // Reserve height under both toes for the lowest point of a glide,
      // independent of the old stride clock and the feet's old stamps.
      const clearance = rise - 0.022 - 0.074 * speed - 0.102 * heavy;
      const bend = smooth((0.167 - clearance) / 0.169);
      const open = use.id === 10 ? 0.116 * use.prepare : 0;
      for (const [i, d] of sides.entries()) {
        const { thigh, shin, ankle } = legs[i];
        const hip = -0.079 + d * (0.158 + 0.048 * nod) + 0.126 * speed - 0.167 * fold - 0.284 * bend;
        const knee = 0.337 + 0.089 * d + 0.114 * speed + 0.199 * fold + 0.057 * wave + 0.461 * bend;
        const toe = 0.446 - 0.102 * speed + 0.079 * nod - 0.056 * wave - 0.338 * bend;
        thigh.rotation.x += lift * (hip - thigh.rotation.x);
        thigh.rotation.y += lift * (d * 0.141 - thigh.rotation.y);
        thigh.rotation.z += lift * (d * (0.068 + open) - thigh.rotation.z);
        shin.rotation.x += lift * (knee - shin.rotation.x);
        ankle.rotation.set(
          ankle.rotation.x + lift * (toe - ankle.rotation.x),
          ankle.rotation.y + lift * (d * 0.059 - ankle.rotation.y),
          ankle.rotation.z + lift * (d * 0.036 - ankle.rotation.z),
        );
      }
    };
    function pose(u, m) {
      for (const sash of sashes) sash.quaternion.identity();
      const { use, t, jog, rock, speed } = m;
      const { id, prepare: q, release, recover, age } = use;
      const fire = release ? sin(pi * cap(recover * 1.57)) : 0;
      const feather = id === 9 ? q : 0,
        eclipse = id === 10 ? q : 0,
        ray = id === 11 ? q : 0,
        tide = id === 12 ? q : 0;
      const cast = (feather + ray) * smooth((age - 0.636) / 0.362);
      const forward = ray + feather;
      spread = 0.592 * fire + 0.481 * tide + 0.196 * feather;
      fold = eclipse * 0.941 + 0.46 * ray * (1 - cast);
      nod = sin(t * 2.491 + 1.04);
      wave = sin(t * 2.491);
      rise = 0.219 + 0.081 * wave + 0.262 * eclipse + 0.147 * tide + 0.054 * fire;
      glow = q + 0.54 * fire + (u.phase ? 0.439 : 0);
      body.position.y += rise + 0.069 * speed;
      body.position.z += -0.164 * q + 0.295 * cast - 0.156 * fire;

      upper.rotation.x += -0.038 + 0.079 * speed - 0.097 * eclipse + 0.144 * cast - 0.081 * fire;
      upper.rotation.y += 0.119 - 0.39 * feather - 0.283 * ray + 0.546 * cast - 0.147 * tide;
      upper.rotation.z += 0.061 * sin(t * 1.811) - 0.117 * cast + 0.109 * tide;
      head.rotation.x += 0.17 + 0.171 * eclipse - 0.214 * forward + 0.145 * cast - 0.22 * tide;
      head.rotation.y += -0.129 + 0.316 * forward - 0.463 * cast;
      orb.upper.rotation.set(
        -0.367 - 0.071 * rock - 0.646 * q - 0.788 * cast - 0.512 * tide - 0.343 * eclipse,
        0.128 + 0.124 * forward,
        -0.427 - 0.611 * forward + 0.896 * cast - 0.316 * tide + 0.263 * fold,
      );
      orb.lower.rotation.x = -0.997 - 0.091 * wave + 0.438 * q - 0.466 * fold + 0.251 * cast;
      free.upper.rotation.set(
        -0.423 + 0.083 * jog - 1.193 * fold - 0.721 * ray - 0.998 * tide,
        -0.07 - 0.261 * eclipse,
        0.829 + 0.055 * wave + 0.714 * tide - 0.843 * fold + 0.197 * feather - 0.864 * ray + 0.463 * fire,
      );
      free.lower.rotation.x = -0.571 + 0.161 * nod - 1.146 * eclipse + 0.416 * tide + 0.347 * ray;
      free.weapon.rotation.set(-0.642 + 0.57 * cast, 0.484, -0.502 + 0.413 * fold);
      tilt =
        0.294 + 0.087 * wave + 0.107 * tide + 0.273 * eclipse - 0.617 * forward + 1.416 * cast - 0.493 * fire;
      turn = -1.331 + 0.221 * nod + 1.436 * cast + 0.342 * eclipse;
      parts.cape.userData.fly(t, speed, 0.231 + 0.211 * wave + spread * 0.637);
    }
    function late(u, m, shock) {
      const { t, game } = m;
      const force = Art.motion.sample(actor, u, 1.68);
      const knock = force.k;
      const tuck = force.collapse;
      const pulse = glow * (1 - tuck);
      const lower = force.fall;
      orb.lower.getWorldQuaternion(inverse).invert();
      actor.getWorldQuaternion(twist);
      orb.weapon.quaternion.copy(inverse).multiply(twist);
      orb.weapon.quaternion.multiply(twist.setFromEuler(rot.set(tilt, turn, -0.19 + 0.203 * knock, "YXZ")));
      if (!u.fall && orb.weapon.scale.x > 0.37) Art.motion.stopAtGround(actor, orb.weapon);
      for (const a of arms) a.fist.quaternion.copy(a.weapon.quaternion);
      const spell = shader.uniforms;
      spell.time.value = t;
      spell.glint.value = pulse;
      if (game?.h) spell.focus.value.set(game.h.x, 1.224, game.h.z);
      flame.scale.setScalar(0.796 + 0.216 * sin(5.274 * t) + 0.756 * pulse);
      flame.material.opacity = 0.536 + 0.346 * cap(pulse);
      halo.position.set(0, 2.096, -0.488);
      halo.rotation.set(
        0.047 + 0.138 * wave,
        0.142 * cos(1.22 * t),
        0.224 * t + 1.34 * spread + 0.226 * force.twist,
      );
      halo.scale.setScalar(0.916 + 0.176 * fold + 0.186 * spread + 0.114 * (u.phase || 0) - 0.24 * tuck);
      aurora.material.opacity = 0.196 + 0.368 * cap(pulse);
      for (const w of fans) {
        const { d, rank, shoulder, fan } = w;
        shoulder.position.set(d * 0.229, 1.736 - rank * 0.087, -0.211 - 0.048 * rank);
        const beat = sin(t * 2.491 - 0.473 * rank);
        const lag = sin(t * 2.491 - 0.616 - 0.534 * rank);
        const flinch = knock * (1 + force.side * d * 0.37);
        const open = 0.259 + 0.124 * beat + 0.416 * fold + 0.428 * flinch - 0.416 * spread;
        const fanYaw = 0.13 + 0.164 * lag + 0.614 * fold - 0.481 * spread + 0.321 * knock;
        const pitch = [0.944, 0.174, -0.35][rank] + [0.074, 0.112, 0.019][rank] * beat + 0.046 * knock;
        const foldUp = [0.379, 1.003, 1.316][rank] * fold;
        const snap = sin(rank + 3.249 * knock) * knock;
        const sweep = d * (pitch + foldUp + 0.066 * spread) * (1 - tuck);
        shoulder.rotation.set(
          -0.091 + 0.27 * fold + lower * 0.127,
          d * (open * (1 - tuck) + 1.26 * tuck),
          sweep + d * (0.591 + 0.28 * rank) * tuck,
          "YXZ",
        );
        fan.rotation.set(
          0.087 * nod + 0.132 * snap,
          d * (fanYaw * (1 - tuck) + 0.892 * tuck),
          d * ((0.067 * lag - 0.132 * flinch + 0.208 * fold) * (1 - tuck) + 0.471 * tuck),
          "YXZ",
        );
        if (shock) {
          const a = shock.arms[d < 0 ? 0 : 1];
          shoulder.rotation.x += 0.35 * a.pitch;
          shoulder.rotation.z += 0.45 * [a.roll, d * a.flex, a.tilt][rank];
          fan.rotation.y += a.forearm * 0.57;
          fan.rotation.z += a.tilt * (0.69 - 0.15 * rank);
        }
        if (!u.fall && (rank === 2 || knock || shock)) Art.motion.stopAtGround(actor, shoulder, 0.048);
      }
    }
    let landing;
    // A rigid staff can touch down at either end. Let the wrist yield
    // first, then the elbow and shoulder. The glove must rotate with the
    // hilt even while that arm is the primary support for the body.
    parts.ground = (u) => {
      const { collapse, sink } = actor.userData.resting;
      const ground = (0.009 - sink * 2.6) * rig.scale;
      if (orb.weapon.scale.x > 0.2) Art.motion.stopAtGround(actor, orb.weapon, ground);
      for (const a of arms) {
        a.fist.quaternion.copy(a.weapon.quaternion);
        Art.motion.stopAtGround(actor, a.lower, ground);
        Art.motion.stopAtGround(actor, a.upper, ground);
      }
      // Pointed toes can land before the ankle contact sphere. Raise
      // the pelvis by any residual overlap instead of flipping a nearly
      // straight knee or stretching the ankle away from the greave.
      landing ??= actor.userData.hitSurface.parts.filter(
        ({ joint }) =>
          legs.some((l) => joint === l.ankle) || arms.some((a) => joint === a.fist || joint === a.weapon),
      );
      const dip = ground - Art.motion.support(landing);
      if (dip > 0) {
        body.position.y += dip / rig.scale;
        body.updateMatrixWorld(true);
      }
      for (const sash of sashes) Art.motion.stopAtGround(actor, sash, ground);
      // Settle the six leaded frames in overlapping layers.
      upper.getWorldQuaternion(inverse).invert();
      actor.getWorldQuaternion(twist);
      for (const { d, rank, shoulder, fan } of fans) {
        const target = ground + 0.114 + 0.058 * (2 - rank);
        shoulder.getWorldPosition(hinge);
        if (hinge.y < target) {
          hinge.y = target;
          shoulder.position.copy(upper.worldToLocal(hinge));
        }
        aim.setFromEuler(
          rot.set(1.441 - d * 0.049, d * (0.575 - 0.489 * rank), d * (0.119 - 0.039 * rank), "YXZ"),
        );
        aim.premultiply(twist).premultiply(inverse);
        shoulder.quaternion.slerp(aim, collapse);
        fan.quaternion.slerp(aim.setFromEuler(rot.set(0.034, -d * 0.096, d * 0.034)), collapse);
        Art.motion.stopAtGround(actor, fan, ground + 0.027);
        Art.motion.stopAtGround(actor, shoulder, ground);
      }
      const face = (halo.userData.rim ??= actor.userData.hitSurface.parts.filter((p) => p.joint === halo));
      halo.updateWorldMatrix(true, true);
      const below = ground - Art.motion.support(face);
      if (below > 0) {
        halo.getWorldPosition(hinge);
        hinge.y += below;
        halo.position.copy(upper.worldToLocal(hinge));
      }
    };
    const model = D.bind(rig, pose, late, 5.616);
    // Bind the woven strips in the same frame as the fitted tunic. Move
    // only the pivot to the clasp, preserving each vertex's bind position.
    for (const [j, sash] of sashes.entries()) {
      sash.position.set(sides[j] * 0.041, 1.29, 0.132);
      sash.children[0].position.copy(sash.position).negate();
    }
    return model;
  }
  return seraph;
})();
