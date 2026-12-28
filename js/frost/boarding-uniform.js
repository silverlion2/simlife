"use strict";
// Officers wear the same materials and articulated breakaway pins as
// the ranks ashore. Their pattern is cut to a common, unscaled figure.
// +Z is the front, +X the wearer's left, the lower ribs are the origin.
Art.boarding = (() => {
  const { T, Form, alloy, links, hide, chased, lacquer, pelt, quill, horn } = Art;
  const { sin, cos, max, min, PI, abs } = Math;
  const sides = [-1, 1],
    tau = PI * 2;
  const { clamp } = FrostBoardSteel;
  const ease = (t) => {
    const u = clamp(t);
    return u * u * (3 - 2 * u);
  };
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const val = {
    lead: alloy(0x334251),
    ink: alloy(0x20212c),
    band: alloy(0x708498),
    frost: alloy(0xb1d0dd),
    steel: alloy(0x526278),
    pearl: alloy(0xeee6c6),
    brass: alloy(0xbb7840),
    gold: alloy(0xfac570),
    leaf: chased(0xa0612b),
    teal: Art.verdigris(0x387776),
    seal: lacquer(0x11646c),
    ruby: lacquer(0xa32927),
    dark: hide(0x281a21),
    leather: hide(0x613726),
    welt: hide(0x975e3c),
    palm: hide(0x4c2b21),
    pitch: hide(0x352321),
    rope: horn(0xc39a69),
    oak: horn(0x966449),
    tar: horn(0x463524),
    slate: 0x293447,
    blue: 0x233043,
    indigo: 0x181e29,
    cyan: 0x37606f,
    chalk: 0xe9d4ae,
    blood: 0x692327,
    rust: 0x914437,
    black: 0x1a1721,
  };
  const {
    lead,
    ink,
    band,
    steel,
    pearl,
    brass,
    gold,
    leaf,
    seal,
    ruby,
    dark,
    leather,
    welt,
    palm,
    pitch,
    slate,
    blue,
    indigo,
    cyan,
    chalk,
    blood,
    rust,
    black,
  } = val;
  function joint(parent, name, x = 0, y = 0, z = 0, f = null) {
    const node = f ? f.bake() : new T.Group();
    node.name = name;
    node.position.set(x, y, z);
    parent?.add(node);
    return node;
  }
  // Rows describe an elliptical section [height, width, depth, fore, port].
  // Keep the grain continuous while shifting the centre at each seam.
  function lantern(f, c, rows, n = 18) {
    const b = f.start(c),
      start = b.p.length / 3,
      at = V(),
      normal = V(),
      r = V(),
      l = V();
    const ring = (out, [h, w, d, z = 0, x = 0], a) => out.set(x + w * sin(a), h, z + d * cos(a));
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j],
        lo = rows[max(0, j - 1)],
        hi = rows[min(rows.length - 1, j + 1)];
      for (let i = 0; i <= n; i++) {
        const a = (tau * i) / n;
        ring(at, row, a);
        const dy = ring(r, hi, a).sub(ring(l, lo, a));
        // The pole of a closed section has no azimuthal tangent. Keep
        // its normal finite and continuous all the way around the cap.
        if (!row[1] && !row[2]) normal.set(0, j ? 1 : -1, 0);
        else normal.set(row[1] * cos(a), 0, -row[2] * sin(a)).cross(dy).normalize();
        f.vertex(b, at, normal, i / n, j / (rows.length - 1), 0.945 + 0.055 * cos(a * 2));
        if (j && i) {
          const k = start + j * (n + 1) + i;
          b.idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
        }
      }
    }
  }
  function pin(f, c, x, y, z, r = 0.013, dz = 0.015) {
    f.turn(
      c,
      x,
      y,
      z,
      [
        [0, r],
        [dz * 0.64, r],
        [dz, r * 0.69],
        [dz * 1.052, 0],
      ],
      1,
      7,
      PI / 2,
    );
  }
  function seam(f, c, r, ...p) {
    f.sweep(
      c,
      p.map(([x, y, z]) => [x, y, z, r]),
      5,
    );
  }
  function wings(f, x, y, z, k) {
    for (const d of sides) {
      const row = (...points) => points.map(([a, b, c = 0]) => [x + k * d * a, y + k * b, z + k * c]);
      f.face(gold, row([0, 0], [0.12, 0.135], [0.23, 0.188], [0.144, 0.111]));
      f.face(brass, row([0, 0], [0.143, 0.111], [0.097, 0.044], [0.036, -0.014]));
      f.face(pearl, row([0.038, -0.022], [0.119, 0.061], [0.187, 0.087], [0.083, -0.018]));
      f.face(gold, row([0.045, -0.034], [0.132, 0.013], [0.108, -0.023], [0.053, -0.049]));
    }
    f.rock(seal, x, y, z + 0.01 * k, 0.078 * k, 0.159 * k, 0.041 * k);
  }
  // Build the face before the separate cap. Facial motion can then
  // update the lids, beard and gaze without moving even one hat vertex.
  function portrait(body, mate, studio) {
    const look = {
      ...FrostLikeness.base,
      helm: 1,
      ...(mate
        ? { age: 1, face: 3, skin: 5, brow: 4, nose: 2, eyes: 1, tint: 0, iris: 1, scar: 6, beard: 2 }
        : {
            age: 2,
            face: 4,
            skin: 1,
            brow: 2,
            nose: 1,
            eyes: 2,
            tint: 6,
            iris: 4,
            scar: 5,
            beard: 5,
            beardTone: 8,
          }),
    };
    const f = new Form(),
      tracks = [];
    Art.likeness.sculpt(f, look, studio, tracks);
    const head = joint(body, "面颊", 0, 0.89, 0.049, f);
    const eyes = Art.likeness.animate(head, tracks);
    head.scale.setScalar(mate ? 1.031 : 1.055);
    const c = new Form();
    const hair = mate ? 0x342024 : 0xa9a99d;
    // Combed nape, sideburns and the windward braid.
    for (let i = -7; i <= 7; i++) {
      const k = i / 7,
        a = k * 1.453,
        dx = sin(a),
        dz = -cos(a);
      const h = (1 - abs(k) * 0.78) * 0.136 + 0.076;
      c.sweep(
        pelt(i % 2 === 0 ? hair : mate ? 0x251e22 : 0x757273),
        [
          [dx * 0.113, 0.111, dz * 0.146 - 0.024, 0.028],
          [dx * 0.135, 0.009, dz * 0.165 - 0.028, 0.026],
          [dx * 0.122, -h * 0.697, dz * 0.157 - 0.016, 0.022],
          [dx * 0.112, -h, dz * 0.179 + 0.011, 0.001],
        ],
        6,
      );
    }
    for (const d of sides) {
      c.hoop(gold, d * 0.151, -0.054, 0.01, 0.026, 0.005, 0, 0.34 * d, 0, 12);
      c.rock(mate ? seal : gold, d * 0.152, -0.086, 0.014, 0.021, 0.033, 0.017);
    }
    if (mate) cap(c);
    else bicorne(c);
    const hat = joint(head, mate ? "赤毡帽" : "双角帽", 0, 0, 0, c);
    return { head, hat, eyes };
  }
  function cap(f) {
    lantern(f, blood, [
      [0.061, 0.145, 0.18, -0.016],
      [0.138, 0.146, 0.152, -0.026],
      [0.202, 0.14, 0.121, -0.03, -0.027],
      [0.259, 0.089, 0.082, -0.061, -0.076],
      [0.274, 0.001, 0.001, -0.058, -0.12],
    ]);
    for (let i = 0; i < 23; i++) {
      const a = (tau * i) / 23,
        x = sin(a),
        z = cos(a);
      seam(
        f,
        i % 3 ? 0x81302b : rust,
        0.0043,
        [0.145 * x, 0.1, 0.175 * z - 0.015],
        [0.147 * x - 0.015, 0.174, 0.143 * z - 0.028],
        [0.112 * x - 0.058, 0.24, 0.098 * z - 0.054],
        [0.009 * x - 0.118, 0.273, 0.011 * z - 0.054],
      );
    }
    f.turn(
      0x8c3026,
      0,
      0,
      -0.013,
      [
        [0.045, 0.14],
        [0.05, 0.153],
        [0.068, 0.161],
        [0.107, 0.156],
        [0.114, 0.145],
      ],
      1.24,
      22,
    );
    for (const y of [0.054, 0.099])
      f.turn(
        0xc97e49,
        0,
        y,
        -0.013,
        [
          [0, 0.156],
          [0.006, 0.158],
        ],
        1.238,
        24,
      );
    // Rifle goggles parked above the brow. The amber lenses have
    // separate bevels and a crossing bridge, never hiding the eyes.
    for (const d of sides) {
      const a = d * 0.387,
        x = 0.071 * d,
        z = 0.166;
      f.hoop(ink, x, 0.131, z, 0.059, 0.013, 0.074, a, 0, 16);
      f.hoop(brass, x, 0.131, z + 0.004, 0.054, 0.008, 0.074, a, 0, 16);
      f.orb(lacquer(0x6e3422), x, 0.131, z, 0.101, 0.101, 0.037, 0.074, a);
      seam(
        f,
        pearl,
        0.0039,
        [x - 0.024, 0.134, z + 0.015],
        [x - 0.018, 0.15, z + 0.017],
        [x - 0.005, 0.159, z + 0.015],
      );
      f.beam(leather, [d * 0.12, 0.124, 0.14], [d * 0.16, 0.119, 0.079], 0.023, 0.027);
      pin(f, gold, d * 0.133, 0.118, 0.137, 0.01, 0.009);
    }
    f.box(brass, 0, 0.138, 0.187, 0.045, 0.014, 0.018);
    // A soot-black braid weighted by the gunner's copper tally.
    for (let j = 0; j < 9; j++) {
      const y = 0.062 - j * 0.032;
      f.orb(
        pelt(0x261824),
        -0.145 + sin((j * PI) / 2) * 0.013,
        y,
        -0.081 - 0.011 * j,
        0.068 - 0.003 * j,
        0.073,
        0.062,
        0.31,
        0,
        0.28 * (j % 2 ? 1 : -1),
      );
    }
    f.rod(leaf, -0.144, -0.201, -0.172, 0.04, 0.035, 0.043);
  }
  function bicorne(f) {
    // Blocked crown and two steep folded cheeks. Rolled front and rear
    // meet at the horns, with brass braid and a pale split quill.
    f.turn(
      pitch,
      0,
      0,
      -0.024,
      [
        [0.06, 0.149],
        [0.081, 0.164],
        [0.174, 0.153],
        [0.215, 0.13],
        [0.23, 0.096],
        [0.234, 0],
      ],
      1.19,
      24,
    );
    f.turn(
      blood,
      0,
      0,
      -0.019,
      [
        [0.093, 0.169],
        [0.152, 0.156],
      ],
      1.141,
      24,
    );
    for (const d of sides) {
      const rail = [],
        braid = [],
        seamline = [];
      let prev;
      for (let j = -12; j <= 12; j++) {
        const v = j / 12,
          k = abs(v);
        const x = v * 0.39,
          r = 0.147 + 0.125 * (1 - k ** 1.3) + 0.023 * cos(k * 6.283);
        const z = d * (0.228 - 0.136 * k * k) - 0.012;
        const b = [x * 0.976, 0.085 + 0.044 * k * k, z * 1.004],
          u = [x, r, z * 0.86];
        const q = [x, r - 0.026, z * 0.91];
        const w = [x, 0.125 + 0.019 * k * k, z * 0.991];
        if (prev) {
          const [a, c] = prev;
          f.face(indigo, [a, b, u, c], undefined, [0.69, 0.71, 1, 1]);
        }
        rail.push([...u, 0.014]);
        braid.push([...q, 0.0069]);
        seamline.push([...w, 0.005]);
        prev = [b, u];
      }
      f.sweep(d < 0 ? brass : gold, rail, 6);
      f.sweep(brass, braid, 5);
      f.sweep(black, seamline, 5);
      const tip = [d * 0.39, 0.162, -0.009];
      f.beam(brass, [tip[0], 0.145, -0.104], [tip[0], 0.145, 0.072], 0.019, 0.023);
      f.rock(gold, ...tip, 0.058, 0.061, 0.075);
      seam(
        f,
        pitch,
        0.029,
        [d * 0.39, 0.125, -0.063],
        [d * 0.248, 0.09, -0.106],
        [d * 0.142, 0.092, -0.018],
        [d * 0.305, 0.097, 0.103],
        [d * 0.39, 0.126, 0.042],
      );
    }
    wings(f, 0, 0.177, 0.237, 0.587);
    f.hoop(gold, 0, 0.182, 0.229, 0.047, 0.007, 0, 0, 0, 18);
    f.rock(seal, 0, 0.173, 0.245, 0.068, 0.103, 0.048);
    for (const d of sides)
      for (let i = 0; i < 4; i++) {
        const x = 0.147 + 0.049 * i;
        pin(f, gold, d * x, 0.139, 0.212 - 0.088 * (x / 0.356) ** 2, 0.008, 0.012);
      }
    // A sprig of sea eagle feathers, secured by a red cockade.
    for (let j = 0; j < 3; j++) {
      let left, right;
      const spine = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const x = 0.239 + (0.086 + 0.095 * j) * k - 0.049 * sin(k * PI),
          y = 0.152 + 0.326 * k - 0.047 * j * k - 0.037 * k * k;
        const z = 0.136 - 0.28 * k + 0.034 * j;
        const w = (0.022 + 0.011 * cos(PI * k)) * sin(PI * k) ** 0.57 * (i === 6 && j === 1 ? 0.53 : 1);
        const l = [x - w, y + w * 0.4, z],
          r = [x + w, y - w * 0.4, z + 0.016];
        if (left)
          f.face(quill(j === 2 ? 0x4696a8 : 0xf3e2c6), [left, right, r, l], undefined, [0.8, 0.94, 1, 0.9]);
        left = l;
        right = r;
        spine.push([x, y, z + 0.01, 0.0048 * (1 - k) + 0.001]);
      }
      f.sweep(horn(0xd6b584), spine, 5);
    }
    f.rod(blood, 0.245, 0.157, 0.154, 0.113, 0.032, 0.122, PI / 2, 0.31);
    f.hoop(brass, 0.25, 0.158, 0.173, 0.037, 0.006, 0, 0.32, 0, 14);
    pin(f, gold, 0.25, 0.16, 0.177, 0.014, 0.018);
  }
  // A lined double-breasted cut. Lapels sit on the fitted surface, even
  // where the ribcage comes forward, instead of cutting across a box.
  function tunic(f, mate) {
    const plain = mate ? 0x542523 : indigo,
      inner = mate ? 0xc5ad83 : 0x24444a;
    const rows = [
      [-0.056, 0.261, 0.192, 0.011],
      [0.097, 0.261, 0.197, 0.008],
      [0.197, 0.279, 0.216, 0],
      [0.356, 0.325, 0.242, 0.015],
      [0.455, 0.353, 0.239, 0.023],
      [0.573, 0.364, 0.211, 0.003],
      [0.645, 0.29, 0.173],
      [0.697, 0.185, 0.16],
    ];
    lantern(f, plain, rows, 24);
    // Shifted gold piping follows each rolled lapel.
    for (const d of sides) {
      const points = [],
        trim = [],
        buttons = [];
      let prior = null;
      for (const [y, r, h, z = 0] of rows.slice(1)) {
        const v = clamp((y - 0.153) / 0.54);
        const angle = 0.177 + 0.667 * v;
        const point = (a, off = 0) => [(r + 0.013 + off) * sin(d * a), y, z + (h + 0.013 + off) * cos(a)];
        const a = point(angle),
          b = point(v * 0.59 - 0.016);
        if (prior) f.face(inner, [prior[0], prior[1], b, a]);
        prior = [a, b];
        trim.push([...a, 0.011]);
        points.push([...b, 0.005]);
        if (y > 0.14 && y < 0.62) buttons.push(point(angle + 0.103, 0.002));
      }
      f.sweep(mate ? welt : brass, trim, 6);
      f.sweep(mate ? chalk : gold, points, 5);
      for (const p of buttons) pin(f, gold, ...p, 0.019, 0.014);
    }
    // An iron undercoat on the admiral, a leather powder sash on the mate.
    if (!mate) {
      lantern(
        f,
        links(0x55616e),
        [
          [0.13, 0.252, 0.207],
          [0.294, 0.288, 0.236, 0.014],
          [0.452, 0.312, 0.244, 0.032],
          [0.566, 0.292, 0.233, 0.006],
          [0.63, 0.215, 0.204],
        ],
        18,
      );
      for (const d of sides) {
        f.sweep(
          chased(0x334c64),
          [
            [d * 0.289, 0.617, 0.134, 0.041],
            [d * 0.261, 0.538, 0.185, 0.052],
            [d * 0.2, 0.446, 0.225, 0.043],
            [d * 0.091, 0.343, 0.246, 0.032],
          ],
          9,
        );
        for (let j = 0; j < 3; j++)
          pin(f, gold, d * (0.147 + 0.041 * j), 0.397 + j * 0.05, 0.25 - 0.011 * j, 0.013, 0.008);
      }
      f.turn(
        leaf,
        0,
        0.198,
        0,
        [
          [-0.038, 0.277],
          [-0.01, 0.293],
          [0.012, 0.294],
          [0.027, 0.279],
        ],
        0.838,
        22,
        0.039,
      );
    } else {
      seam(
        f,
        welt,
        0.046,
        [-0.241, 0.624, 0.13],
        [-0.18, 0.551, 0.201],
        [-0.079, 0.44, 0.264],
        [0.101, 0.29, 0.242],
        [0.21, 0.162, 0.125],
      );
      for (let i = 0; i < 4; i++) {
        const x = 0.165 - i * 0.039,
          y = 0.206 + 0.036 * i;
        f.rod(brass, x, y, 0.202 + 0.012 * i, 0.035, 0.102, 0.035, 0, 0, -0.787);
        f.rock(gold, x + 0.031, y + 0.034, 0.205 + 0.012 * i, 0.039, 0.037, 0.032);
      }
    }
    f.turn(
      mate ? cyan : blood,
      0,
      0,
      0,
      [
        [0.015, 0.271],
        [0.033, 0.28],
        [0.081, 0.28],
        [0.14, 0.269],
        [0.167, 0.281],
      ],
      0.825,
      22,
      0,
      0,
      mate ? -0.123 : 0.069,
    );
    f.turn(
      palm,
      0,
      0.058,
      0.013,
      [
        [-0.043, 0.283],
        [-0.037, 0.29],
        [0.033, 0.29],
        [0.042, 0.281],
      ],
      0.772,
      24,
      0.017,
      0.02,
      0.012,
    );
    f.box(ink, 0, 0.048, 0.234, 0.165, 0.087, 0.031);
    f.box(brass, 0, 0.049, 0.251, 0.152, 0.078, 0.021);
    f.box(dark, 0, 0.051, 0.264, 0.113, 0.052, 0.016);
    f.box(gold, 0, 0.05, 0.278, 0.061, 0.014, 0.011);
    for (const d of sides) {
      const x = d * 0.264;
      f.box(palm, x, 0.039, 0.032, 0.087, 0.085, 0.168, 0, 0.031, -d * 0.145);
      f.box(leather, x * 1.056, 0.006, 0.043, 0.082, 0.168, 0.183, 0, 0, -d * 0.123);
      f.box(welt, x * 1.078, 0.052, 0.051, 0.082, 0.084, 0.195, 0.042, 0, -d * 0.15);
      f.rod(gold, d * 0.333, 0.044, 0.079, 0.033, 0.014, 0.033, 0, 0, PI / 2);
      if (!mate) {
        // A laced axe-loop and a pair of stops for the lowered half-cloak.
        f.hoop(brass, x, 0.033, -0.133, 0.052, 0.008, 0.173, d * 0.72, 0, 14);
        for (let i = 0; i < 3; i++) f.box(lead, x, 0.03 - i * 0.024, -0.143, 0.043, 0.018, 0.024);
      }
    }
  }
  function collar(f, mate) {
    f.turn(
      mate ? 0x274c53 : 0x84272f,
      0,
      0.687,
      0.021,
      [
        [-0.088, 0.148],
        [-0.04, 0.207],
        [0.029, 0.187],
        [0.055, 0.126],
      ],
      1.015,
      20,
    );
    f.turn(
      mate ? 0x486767 : 0xb03d33,
      0,
      0.665,
      0.028,
      [
        [-0.015, 0.194],
        [0.011, 0.204],
        [0.034, 0.167],
      ],
      1.015,
      20,
      0,
      0,
      -0.116,
    );
    const light = mate ? 0xc4b491 : 0x9a9891,
      dawn = mate ? 0xc39869 : 0x7e8a96;
    // Otter collar with individual tapered tips and a visible underpelt.
    const run = [];
    for (let i = 0; i <= 28; i++) {
      const a = 0.819 + ((tau - 1.638) * i) / 28;
      const x = sin(a),
        z = cos(a),
        h = 0.655 - z * 0.053;
      const y = 0.238 * x;
      run.push([y, h, z * 0.213, 0.097]);
      const extent = (0.82 + 0.21 * sin(i * 9.7)) * (z < 0 ? 0.89 : 1.03);
      f.sweep(
        pelt(i % 3 ? light : dawn),
        [
          [y, h + 0.02, z * 0.203, 0.058],
          [0.29 * x, h + 0.047, z * 0.261, 0.047],
          [x * (0.253 + 0.089 * extent), h - 0.049, z * (0.225 + 0.069 * extent), 0.008],
        ],
        6,
      );
    }
    f.sweep(pelt(dawn), run, 9);
  }
  function waist(f, mate) {
    lantern(
      f,
      mate ? 0x4a3129 : 0x222235,
      [
        [-0.214, 0.146, 0.145],
        [-0.166, 0.273, 0.191],
        [-0.041, 0.277, 0.196],
        [0.02, 0.254, 0.186],
      ],
      16,
    );
    // Back tails can open in a lunge, leaving the leading boot clear.
    for (let i = 0; i < 17; i++) {
      const a = 0.63 + ((tau - 1.26) * i) / 17,
        c = 0.63 + ((tau - 1.26) * (i + 1)) / 17;
      const p = (u, t) => [
        (0.266 + 0.118 * t) * sin(u),
        -0.017 - t * ((mate ? 0.279 : 0.422) - 0.072 * cos(u)),
        (0.204 + 0.143 * t) * cos(u) - t * 0.052,
      ];
      f.face(
        i % 3 ? (mate ? blood : blue) : mate ? 0x4f221e : indigo,
        [p(a, 0), p(c, 0), p(c, 1), p(a, 1)],
        undefined,
        [0.76, 0.88, 1, 0.91],
      );
      f.beam(mate ? welt : brass, p(a, 0.927), p(c, 0.927), 0.014);
    }
  }
  function parka(root, mate, studio) {
    const f = new Form(),
      belt = new Form();
    tunic(f, mate);
    collar(f, mate);
    waist(belt, mate);
    const body = joint(root, mate ? "衬毛短袄" : "冰浪长衣", 0, 1.012, 0, f);
    const hip = joint(root, "腰摆", 0, 1.012, 0, belt);
    const { head, hat, eyes } = portrait(body, mate, studio);
    const pins = {
      ...Art.plates.palette(mate ? 1 : 2, mate ? 0xffb874 : 0x7affde, mate ? 0 : 2),
      inlay: mate ? ruby : seal,
      trim: brass,
      gold,
    };
    return { body, head, hat, eyes, hip, pins };
  }
  // Limb frames point down their -Y axis, with the front of a cuff on
  // +Z. Upper and lower pieces overlap through a separate joint collar.
  function trouser(f, mate, d) {
    const c = mate ? 0x353446 : slate;
    lantern(
      f,
      c,
      [
        [-0.459, 0.111, 0.11, 0.006],
        [-0.33, 0.128, 0.136],
        [-0.151, 0.152, 0.154],
        [-0.056, 0.146, 0.151],
        [0.054, 0.119, 0.109],
      ],
      13,
    );
    for (let j = 0; j < 3; j++) {
      const r = 0.122 + j * 0.013;
      f.turn(
        j === 1 ? palm : mate ? blue : indigo,
        0,
        -0.318 + 0.084 * j,
        0.006,
        [
          [-0.019, r],
          [0, r + 0.011],
          [0.014, r],
        ],
        1.089,
        13,
        0.02,
        0,
        d * (j === 1 ? 0.114 : -0.072),
      );
    }
    if (!mate) {
      f.box(lead, d * 0.119, -0.199, 0.052, 0.052, 0.17, 0.12, 0.213, 0.332 * d, -0.085 * d);
      f.box(leaf, d * 0.148, -0.166, 0.055, 0.036, 0.044, 0.133, 0.209, 0.29 * d, -0.12 * d);
    }
  }
  function boot(f, mate, d) {
    lantern(
      f,
      pitch,
      [
        [-0.495, 0.085, 0.088, 0.006],
        [-0.364, 0.09, 0.096, 0.009],
        [-0.199, 0.121, 0.136, -0.017],
        [-0.079, 0.122, 0.121],
        [0.01, 0.117, 0.112],
      ],
      14,
    );
    // Distinct leather tops, riveted heel clips and knee guards.
    const fold = mate ? welt : brass;
    f.turn(
      mate ? leather : band,
      0,
      -0.097,
      -0.012,
      [
        [-0.061, 0.128],
        [-0.029, 0.135],
        [0.034, 0.133],
        [0.051, 0.146],
        [0.065, 0.146],
        [0.057, 0.127],
      ],
      1.064,
      15,
      -0.095,
    );
    f.turn(
      fold,
      0,
      -0.132,
      -0.011,
      [
        [-0.012, 0.137],
        [0.005, 0.141],
        [0.012, 0.136],
      ],
      1.053,
      15,
      -0.095,
    );
    for (const y of [-0.378, -0.325]) {
      f.turn(
        mate ? palm : dark,
        0,
        y,
        0.003,
        [
          [-0.014, 0.103],
          [0.011, 0.107],
        ],
        1.019,
        14,
        0.038,
        0,
        0.127 * d,
      );
      pin(f, brass, d * 0.058, y, 0.083, 0.012, 0.013);
    }
    if (mate) {
      for (let i = 0; i < 3; i++)
        seam(f, welt, 0.008, [-0.056, -0.212 - 0.043 * i, 0.092], [0.061, -0.236 - 0.041 * i, 0.096]);
      f.orb(hide(0x503529), 0, -0.018, 0.066, 0.204, 0.161, 0.137);
    } else {
      lantern(
        f,
        steel,
        [
          [-0.337, 0.056, 0.021, 0.101],
          [-0.185, 0.103, 0.032, 0.111],
          [-0.148, 0.104, 0.032, 0.122],
        ],
        12,
      );
      f.beam(gold, [0, -0.33, 0.123], [0, -0.156, 0.148], 0.013);
      f.orb(lead, 0, -0.017, 0.086, 0.244, 0.18, 0.176);
      f.rock(seal, 0, -0.003, 0.124, 0.217, 0.163, 0.145);
      pin(f, gold, 0, -0.009, 0.194, 0.023, 0.008);
    }
  }
  function sole(f, mate, d) {
    const leather = mate ? palm : dark;
    // The ankle socket is 126 mm above the deck. Tapered soles and a
    // round nose keep the foot looking planted as it tips over the toe.
    lantern(
      f,
      leather,
      [
        [-0.093, 0.105, 0.193, 0.081],
        [-0.057, 0.111, 0.189, 0.079],
        [-0.024, 0.112, 0.172, 0.076],
        [0.023, 0.101, 0.106, 0.017],
        [0.073, 0.086, 0.089, 0],
      ],
      15,
    );
    lantern(
      f,
      black,
      [
        [-0.126, 0.102, 0.193, 0.077],
        [-0.118, 0.111, 0.197, 0.078],
        [-0.088, 0.11, 0.194, 0.077],
      ],
      15,
    );
    f.turn(
      welt,
      0,
      -0.089,
      0.077,
      [
        [-0.008, 0.11],
        [0.007, 0.111],
      ],
      1.767,
      16,
    );
    f.box(dark, 0, -0.075, -0.013, 0.182, 0.092, 0.17);
    if (!mate) {
      f.orb(lead, 0, -0.047, 0.178, 0.193, 0.098, 0.186, 0.173);
      f.turn(
        brass,
        0,
        -0.044,
        0.152,
        [
          [-0.01, 0.083],
          [0.014, 0.086],
        ],
        1.053,
        14,
        PI / 2,
      );
      f.box(brass, d * 0.086, -0.056, -0.064, 0.042, 0.038, 0.115);
    } else
      for (let j = 0; j < 3; j++)
        f.beam(
          welt,
          [-0.051, 0.009 - j * 0.008, 0.072 + 0.025 * j],
          [0.051, 0.009 - j * 0.008, 0.092 + 0.025 * j],
          0.013,
        );
  }
  function leg(root, mate, d) {
    const a = new Form(),
      b = new Form(),
      c = new Form();
    trouser(a, mate, d);
    boot(b, mate, d);
    sole(c, mate, d);
    return {
      d,
      upper: joint(root, "马裤", 0, 0, 0, a),
      lower: joint(root, "长靴", 0, 0, 0, b),
      foot: joint(root, "靴底", 0, 0, 0, c),
    };
  }
  function pad(f, mate, d) {
    const trim = mate ? welt : brass;
    if (mate) {
      f.orb(pelt(0xb07951), 0, 0.011, 0.004, 0.331, 0.202, 0.361);
      f.turn(
        blood,
        0,
        0.01,
        0,
        [
          [0.026, 0.16],
          [0.066, 0.151],
          [0.102, 0.112],
          [0.117, 0.043],
          [0.113, 0],
        ],
        1.131,
        16,
        0,
        0,
        -0.143 * d,
      );
      for (let j = 0; j < 6; j++) {
        const t = j / 5;
        f.sweep(
          pelt(j % 2 ? 0xe7ce9e : 0xc7a06e),
          [
            [d * 0.125, 0.047, 0.117 - 0.21 * t, 0.044],
            [d * 0.159, 0.015, 0.124 - 0.228 * t, 0.031],
            [d * 0.189, -0.056, 0.144 - 0.24 * t, 0.004],
          ],
          6,
        );
      }
      return;
    }
    lantern(
      f,
      chased(0x283849),
      [
        [-0.119, 0.18, 0.191],
        [-0.069, 0.207, 0.202],
        [0.035, 0.212, 0.21],
        [0.116, 0.166, 0.163],
        [0.142, 0.099, 0.102],
        [0.158, 0.011, 0.051],
      ],
      19,
    );
    for (const y of [-0.114, -0.056, 0.074]) {
      const r = y < -0.1 ? 0.191 : y < 0 ? 0.212 : 0.202;
      f.turn(
        trim,
        0,
        y,
        0,
        [
          [-0.012, r - 0.016],
          [0, r + 0.005],
          [0.015, r + 0.002],
        ],
        1,
        20,
        0,
        0,
        -0.057 * d,
      );
    }
    // Epaulettes and bullion tassels cast a broken silhouette over the
    // upper arm. A separate pin sits on the forward chamfer.
    for (let j = 0; j < 10; j++) {
      const a = 0.76 + j * 0.189,
        x = sin(a) * d,
        z = cos(a);
      f.sweep(
        j % 2 ? brass : gold,
        [
          [0.172 * x, 0.103, 0.174 * z, 0.013],
          [0.212 * x, 0.058, 0.212 * z, 0.016],
          [0.223 * x, -0.009, 0.221 * z, 0.009],
          [0.226 * x, -0.049 - 0.02 * sin(j * 8), 0.225 * z, 0.016],
        ],
        5,
      );
    }
    f.turn(
      leaf,
      0,
      0.12,
      0,
      [
        [-0.021, 0.167],
        [0, 0.17],
        [0.017, 0.159],
        [0.029, 0.105],
      ],
      1.027,
      18,
    );
    pin(f, pearl, 0, 0.154, 0.087, 0.026, 0.015);
  }
  function sleeve(f, mate, d) {
    const color = mate ? blood : blue;
    f.orb(color, 0, -0.106, 0, 0.289, 0.346, 0.274);
    lantern(
      f,
      color,
      [
        [-0.393, 0.092, 0.105],
        [-0.354, 0.108, 0.111],
        [-0.272, 0.113, 0.127],
        [-0.136, 0.143, 0.138],
        [-0.096, 0.136, 0.128],
      ],
      13,
    );
    for (const y of [-0.28, -0.224]) {
      f.turn(
        mate ? 0x7f3428 : indigo,
        0,
        y,
        0,
        [
          [-0.014, 0.116],
          [0.003, 0.133],
          [0.023, 0.119],
        ],
        1.05,
        13,
        0,
        0,
        d * 0.072,
      );
    }
    f.turn(
      mate ? welt : brass,
      0,
      -0.213,
      0.003,
      [
        [-0.014, 0.139],
        [0.01, 0.141],
      ],
      1.031,
      14,
      0,
      0,
      d * 0.079,
    );
    f.orb(mate ? leather : steel, 0, -0.38, 0.002, 0.216, 0.218, 0.207);
    if (!mate) {
      f.rod(leaf, d * 0.095, -0.371, 0, 0.132, 0.035, 0.132, 0, 0, (d * PI) / 2);
      f.rod(brass, d * 0.118, -0.371, 0, 0.094, 0.024, 0.094, 0, 0, (d * PI) / 2);
    }
  }
  function bracer(f, mate, d) {
    lantern(
      f,
      mate ? leather : links(0x525866),
      [
        [-0.384, 0.072, 0.068],
        [-0.324, 0.077, 0.074],
        [-0.206, 0.093, 0.095],
        [-0.113, 0.103, 0.109],
        [-0.044, 0.102, 0.113],
        [0.016, 0.086, 0.099],
      ],
      13,
    );
    if (!mate)
      lantern(
        f,
        d === 1 ? leaf : lead,
        [
          [-0.311, 0.088, 0.087],
          [-0.22, 0.11, 0.105],
          [-0.058, 0.121, 0.127],
          [-0.022, 0.116, 0.107],
        ],
        14,
      );
    for (const [y, r] of [
      [-0.32, 0.091],
      [-0.273, 0.097],
      [-0.085, 0.124],
      [-0.051, 0.123],
    ]) {
      f.turn(
        mate ? welt : gold,
        0,
        y,
        0,
        [
          [-0.012, r],
          [0.002, r + 0.005],
          [0.012, r],
        ],
        1.041,
        13,
      );
      pin(f, mate ? brass : gold, d * 0.035, y, r * 0.956, 0.01, 0.009);
    }
    if (mate) {
      f.turn(
        dark,
        0,
        -0.342,
        0.003,
        [
          [-0.016, 0.092],
          [0.007, 0.089],
        ],
        1.017,
        13,
      );
      f.box(leather, d * 0.093, -0.166, 0.006, 0.051, 0.121, 0.11);
      f.box(welt, d * 0.111, -0.149, 0.008, 0.043, 0.082, 0.124);
    } else if (d === 1) {
      // The port gauntlet contains the wrist winch. Stators are fixed
      // to the forearm. The separate toothed drum pays out real cable.
      for (const x of [-0.103, 0.014]) {
        f.rod(lead, x, -0.166, -0.019, 0.283, 0.048, 0.282, 0, 0, PI / 2);
        f.rod(brass, x, -0.166, -0.016, 0.251, 0.055, 0.253, 0, 0, PI / 2);
      }
      for (const a of [-1.13, -0.189, 0.748, 1.39]) {
        const y = -0.166 + 0.145 * sin(a),
          z = -0.014 + 0.145 * cos(a);
        f.rod(gold, 0.104, y, z, 0.035, 0.146, 0.035, 0, 0, PI / 2);
        f.rod(ink, 0.177, y, z, 0.023, 0.018, 0.023, 0, 0, PI / 2);
      }
      f.box(lead, 0.102, -0.295, 0.053, 0.147, 0.064, 0.096);
      f.hoop(brass, 0.11, -0.307, 0.065, 0.049, 0.01, -PI / 2, 0, 0, 12);
    } else {
      f.box(leaf, -0.086, -0.173, 0.027, 0.061, 0.142, 0.129, 0.061);
      f.rod(gold, -0.117, -0.178, 0.033, 0.074, 0.023, 0.071, 0, 0, PI / 2);
    }
  }
  function drum(parent) {
    const f = new Form();
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [-0.048, 0.123],
        [-0.025, 0.124],
        [-0.022, 0.084],
        [0.049, 0.086],
        [0.051, 0.131],
        [0.07, 0.13],
        [0.084, 0.086],
        [0.091, 0.068],
      ],
      1,
      20,
      0,
      0,
      -PI / 2,
    );
    f.rod(gold, 0.084, 0, 0, 0.103, 0.049, 0.103, 0, 0, PI / 2);
    f.rod(seal, 0.112, 0, 0, 0.075, 0.026, 0.075, 0, 0, PI / 2);
    f.hoop(gold, 0.072, 0, 0, 0.109, 0.005, 0, PI / 2, 0, 16);
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      f.box(i % 2 ? brass : lead, 0.054, 0.128 * cos(a), 0.128 * sin(a), 0.035, 0.023, 0.024, a);
      if (i % 2) f.rod(band, 0.091, 0.079 * cos(a), 0.079 * sin(a), 0.021, 0.015, 0.021, 0, 0, PI / 2);
    }
    for (let i = 0; i < 3; i++) f.hoop(band, -0.011 + 0.024 * i, 0, 0, 0.094, 0.011, 0, PI / 2, 0, 16);
    return joint(parent, "拖索鼓", 0.081, -0.168, -0.013, f);
  }
  // The grip centre is the hand's origin. A short opening in the curled
  // fingers lets the same knuckles hold either a rammer or a shank.
  function glove(f, mate, d) {
    const tone = mate ? palm : dark;
    f.orb(tone, d * 0.053, 0, 0, 0.105, 0.161, 0.174);
    for (let i = 0; i < 4; i++) {
      const z = 0.059 - i * 0.039,
        bend = 0.056 - 0.012 * abs(i - 1);
      f.sweep(
        tone,
        [
          [d * 0.038, 0.059, z, 0.023],
          [-d * 0.027, 0.047, z, 0.022],
          [-d * 0.051, 0.01, z - 0.001, 0.019],
          [-d * 0.044, -bend, z - 0.004, 0.016],
        ],
        6,
      );
      if (!mate) f.box(i === 0 ? brass : steel, d * 0.02, 0.071, z, 0.057, 0.019, 0.03, 0.1);
    }
    f.sweep(
      mate ? welt : palm,
      [
        [d * 0.069, -0.001, -0.048, 0.036],
        [d * 0.024, -0.049, -0.052, 0.026],
        [-d * 0.029, -0.051, -0.017, 0.024],
      ],
      8,
    );
    f.orb(mate ? leather : lead, d * 0.082, 0.009, -0.004, 0.06, 0.132, 0.141);
  }
  function arm(root, mate, d) {
    const a = new Form(),
      b = new Form(),
      c = new Form(),
      p = new Form();
    pad(p, mate, d);
    sleeve(a, mate, d);
    bracer(b, mate, d);
    glove(c, mate, d);
    const pauldron = joint(root, mate ? "羊皮护肩" : "金穗肩甲", 0, 0, 0, p);
    const upper = joint(root, "袖臂", 0, 0, 0, a),
      lower = joint(root, d === 1 && !mate ? "索匣" : "箍腕", 0, 0, 0, b);
    const grip = joint(root, "短指手套", 0, 0, 0, c);
    return { d, pauldron, upper, lower, grip, spool: d === 1 && !mate ? drum(lower) : null };
  }
  function dress(actor, root, mate, studio) {
    const kit = parka(root, mate, studio);
    const arms = sides.map((d) => arm(root, mate, d));
    const legs = sides.map((d) => leg(root, mate, d));
    const { pins, body } = kit;
    for (const a of arms) {
      const d = a.d;
      Art.plates.pin(
        actor,
        a.pauldron,
        pins,
        d,
        [0.061 * d, -0.011, mate ? 0.139 : 0.176],
        [-0.24, d * 0.363, -d * 0.094],
        mate ? 0.552 : 0.679,
      );
    }
    Art.plates.pin(
      actor,
      body,
      pins,
      0,
      [0, 0.427, mate ? 0.269 : 0.287],
      [0.158, 0, mate ? -0.126 : 0],
      mate ? 0.581 : 0.799,
    );
    return { ...kit, arms, legs };
  }
  function covering(actor, spot, q) {
    const tag = Math.round(actor.userData.hitSurface.geom.attributes.finish.getX(spot.match / 3) * 1000);
    const garment = spot.part.joint.name || "护扣";
    const [material, coating] =
      tag === -5000
        ? ["leather", "鞣革"]
        : tag === -4000
          ? ["wood", "栎木"]
          : tag === -3000
            ? ["cloth", "尾翎"]
            : tag === -2000
              ? ["hide", "绒毛"]
              : tag === -1000
                ? ["hide", "皮肤"]
                : tag === 0
                  ? ["cloth", "呢料"]
                  : tag === 1240
                    ? ["plate", "链甲"]
                    : tag === 1000
                      ? ["plate", "锻钢"]
                      : [
                          "bronze",
                          tag === 1380 ? "嵌釉" : tag === 816 ? "铜锈" : tag === 1120 ? "錾铜" : "黄铜",
                        ];
    return { ...q, material, coating, garment, elastic: FrostPhysics.surfaces[material][0] };
  }
  return { dress, covering, joint, lantern, pin, seam, wings, val, V, ease, sides };
})();
