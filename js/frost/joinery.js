"use strict";
// The joiner's copy of the town kit. Existing buildings keep the original
// Form and mesh layout. A finished building draws into the same few shared
// material buffers as the kit. A private palette never recolours a neighbour.
Art.joinery = (() => {
  const { Form, pi, tile, lit, alloy } = Art;
  const K = Art.townKit;
  const { block, ashlar, granite, cut, cream, red, post, oak, char, trim, bronze, iron, glass } = K;
  const sides = [-1, 1];
  const radial = (a, r, y, z) => [Math.sin(a) * r, y, z + Math.cos(a) * r];
  const metals = [
    [trim, bronze, iron],
    [0xffd671, 0xd78a32, 0x68351a].map(alloy),
    [0xf6fbff, 0xb1ccdc, 0x415475].map(alloy),
    [0x9ef3c3, 0x4aab99, 0x1b4751].map(alloy),
  ];
  const windows = [0xffab50, 0xffce61, 0x73e6ff, 0xff878b];
  // Only window glass, not flames, alchemy, splashing water or street lamps.
  const panes = new Set([
    0x99e9e9, 0xffad4e, 0xffae5f, 0xf69e42, 0xd49a59, 0xffb351, 0xffab43, 0x59e8e7, 0xffba61, 0x5ddcff,
    0x69e7f5,
  ]);
  const facings = [
    null,
    [
      tile(1, 0xfff4d1, 1.21),
      tile(4, 0xe1c9a8),
      tile(4, 0xcd956b),
      tile(4, 0xffedcc),
      tile(0, 0x86462e),
      tile(0, 0xbf7948),
    ],
    [
      tile(2, 0x96afc9, 1.24),
      tile(2, 0x657995),
      tile(4, 0x566681),
      tile(4, 0xe6ebe2),
      tile(0, 0x495365),
      tile(0, 0x8097aa),
    ],
    [
      tile(0, 0xcb6547, 1.44),
      tile(2, 0x83534a),
      tile(4, 0x70535a),
      tile(4, 0xe3b382),
      tile(0, 0x602f27),
      tile(0, 0xc6894d),
    ],
  ];
  // A framed ribbon of inlaid metal, drawn in two triangles. Used only
  // for flush tracery. The mullions, frames and bosses have real depth.
  function inlay(f, material, point, a, b, w) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy);
    const u = (dy * w * 0.5) / len,
      v = (-dx * w * 0.5) / len;
    f.face(material, [
      point(a[0] + u, a[1] + v),
      point(b[0] + u, b[1] + v),
      point(b[0] - u, b[1] - v),
      point(a[0] - u, a[1] - v),
    ]);
  }
  class Finish extends Form {
    constructor(b) {
      super();
      this.b = b;
      [this.roofline, this.facing, this.lights, this.arms, this.edging] = b.joinery;
      this.metal = metals[this.edging];
      this.glassTint = windows[this.lights];
      this.paneTint = lit(this.glassTint);
      const finish = this.facing && facings[this.facing];
      this.coat = new Map([
        [trim, this.metal[0]],
        [bronze, this.metal[1]],
        [iron, this.metal[2]],
      ]);
      if (finish) {
        for (const m of [cream, ashlar, red]) this.coat.set(m, finish[0]);
        [block, granite, cut, post, oak].forEach((m, i) => this.coat.set(m, finish[i + 1]));
        // On upgraded halls, towers and flags can both be present. Keep
        // a stone frame or a red lintel distinct even in the same facing.
        if (b.style === 1) this.coat.set(post, tile(4, 0x988979));
        if (b.style === 2) this.coat.set(post, tile(0, 0x993a31));
      }
    }
    mesh(geometry, paint, ...args) {
      // Resolve timber before Form chooses the long axis for the grain.
      super.mesh(geometry, this.coat.get(paint) ?? paint, ...args);
    }
    start(paint) {
      if (this.lights && (paint === glass || (paint.material === glass.material && panes.has(paint.tint))))
        return super.start(this.paneTint);
      if (this.facing && paint.tint === 0xacbed8) return super.start(facings[this.facing][0]);
      return super.start(this.coat.get(paint) ?? paint);
    }
    glow(x, y, z, color, w, a) {
      return super.glow(x, y, z, this.lights && panes.has(color) ? this.glassTint : color, w, a);
    }
    // Lead sits INSIDE the original window and sill. The first-person
    // collision raster is independent of the choice of panes or material.
    window(x, y, z, w, h, shutter) {
      this.box(char, x, y, z, w + 0.17, h + 0.15, 0.155);
      this.box(this.paneTint, x, y, z + 0.081, w, h, 0.042);
      const line = (a, b, t = 0.04) =>
        inlay(this, iron, (u, v) => [x + u * w, y + v * h, z + 0.117], a, b, t);
      for (const s of sides) {
        this.box(oak, x + s * w * 0.5, y, z + 0.116, 0.062, h + 0.1, 0.062);
        this.box(post, x, y + s * h * 0.5, z + 0.132, w + 0.18, 0.076, 0.075);
        if (shutter) {
          const u = x + s * w * 0.806;
          this.box(oak, u, y, z + 0.055, w * 0.405, h, 0.056);
          for (const m of sides) this.box(bronze, u, y + m * 0.307 * h, z + 0.109, w * 0.42, 0.054, 0.044);
        }
      }
      if (this.lights === 1) {
        // Honey glass, three pointed lights with small gilt heads.
        for (const s of sides) {
          this.box(iron, x + s * w * 0.162, y - h * 0.109, z + 0.119, 0.034, h * 0.742, 0.026);
          for (const j of [-1, 0, 1]) line([j * 0.322, 0.442], [j * 0.322 + s * 0.164, 0.232], 0.045);
        }
        this.box(bronze, x, y + 0.2 * h, z + 0.132, w, 0.058, 0.028);
      } else if (this.lights === 2) {
        for (const j of [-1, 0, 1])
          for (const s of sides) {
            line([s * 0.474, j * 0.322], [0, j * 0.322 - 0.164]);
            line([s * 0.474, j * 0.322], [0, j * 0.322 + 0.164]);
          }
        this.rock(trim, x, y, z + 0.126, 0.126, 0.153, 0.041);
      } else {
        // A fanlight over two tall sashes.
        this.box(iron, x, y - 0.164 * h, z + 0.127, 0.044, h * 0.649, 0.034);
        this.box(iron, x, y + 0.118 * h, z + 0.117, w, 0.051, 0.034);
        for (const end of [
          [-0.45, 0.316],
          [-0.246, 0.469],
          [0.246, 0.469],
          [0.45, 0.316],
        ])
          line([0, 0.126], end, 0.048);
        this.rock(trim, x, y + 0.126 * h, z + 0.135, 0.201, 0.189, 0.043);
      }
      this.box(cut, x, y - h * 0.5 - 0.08, z + 0.09, w + 0.313, 0.12, 0.31);
      this.glow(x, y, z + 0.25, this.glassTint, 1.67 * w, 0.43);
    }
    // Relief shield. The local tangent lets the same device sit flush
    // against a gable, the curved mill drum or the water tower.
    shield(x, y, z, r, yaw = 0) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const p = (u, v, d = 0.141) => [x + r * (c * u + s * d), y + r * v, z + r * (c * d - s * u)];
      const edge = [
        [0, -1.039],
        [0.715, -0.573],
        [0.905, 0.119],
        [0.831, 0.793],
        [0, 1.008],
        [-0.831, 0.793],
        [-0.905, 0.119],
        [-0.715, -0.573],
      ];
      const enamel = [0, 0x13324b, 0x81222b, 0x10564d][this.arms];
      for (let i = 0; i < edge.length; i++) {
        const [u, v] = edge[i],
          [m, n] = edge[(i + 1) % edge.length];
        this.face(iron, [p(u, v, -0.263), p(m, n, -0.263), p(m, n, 0.07), p(u, v, 0.07)]);
        this.face(bronze, [
          p(u, v, 0.07),
          p(m, n, 0.07),
          p(m * 0.84, n * 0.84, 0.129),
          p(u * 0.84, v * 0.84, 0.129),
        ]);
        this.face(enamel, [p(0, 0, 0.129), p(u * 0.84, v * 0.84, 0.129), p(m * 0.84, n * 0.84, 0.129)]);
        this.face(iron, [p(0, 0, -0.263), p(m, n, -0.263), p(u, v, -0.263)]);
      }
      const glyph = lit([0, 0xffdf8f, 0xffc365, 0xd6ffff][this.arms]);
      const stroke = (a, b, t) => inlay(this, glyph, p, a, b, t);
      if (this.arms === 1) {
        stroke([0, 0.291], [0, -0.563], 0.143);
        stroke([-0.378, 0.151], [0.378, 0.151], 0.113);
        for (const k of sides) {
          stroke([0, -0.571], [k * 0.411, -0.314], 0.154);
          this.face(glyph, [p(k * 0.265, -0.21), p(k * 0.492, -0.429), p(k * 0.532, -0.066)]);
        }
        this.hoop(glyph, ...p(0, 0.422, 0.164), r * 0.147, r * 0.061, 0, yaw, 0, 9);
      } else if (this.arms === 2) {
        this.rock(glyph, ...p(0, 0, 0.163), r * 0.588, r * 0.588, r * 0.176, 0, yaw);
        for (let i = 0; i < 8; i++) {
          const a = (i * pi) / 4,
            u = Math.sin(a),
            v = Math.cos(a);
          this.face(glyph, [
            p(u * 0.354 - v * 0.092, v * 0.354 + u * 0.092),
            p(u * 0.354 + v * 0.092, v * 0.354 - u * 0.092),
            p(u * 0.683, v * 0.683),
          ]);
        }
      } else {
        stroke([0, 0.499], [0, -0.603], 0.124);
        for (let i = 0; i < 3; i++) {
          const width = 0.312 + 0.098 * i,
            h = 0.692 - i * 0.319;
          this.face(glyph, [p(-width, h - 0.451), p(width, h - 0.451), p(0, h)]);
        }
      }
      this.rock(trim, ...p(0, -0.893, 0.128), r * 0.24, r * 0.245, r * 0.242);
    }
    // Replace the small gable aperture only when a shield or projecting
    // stepped end needs the space. The old rose window is otherwise kept.
    gableWindow(y, d) {
      const stepped = this.roofline === 1;
      if (this.arms) {
        const aboveSign = this.b.type === 12;
        this.shield(
          0,
          y + (aboveSign ? 1.051 : 0.715),
          d + (stepped ? 0.601 : 0.151),
          aboveSign ? 0.445 : 0.548,
        );
      } else K.aperture(this, 0, y + 0.667, d + (stepped ? 0.614 : 0.127), 0.34);
    }
    eaves(y, x, z) {
      if (!this.edging) return;
      for (const k of sides) {
        this.box(bronze, k * (x - 0.016), y - 0.106, 0, 0.131, 0.127, z * 2 + 0.256);
        this.box(trim, k * (x + 0.023), y - 0.042, 0, 0.083, 0.04, z * 2 + 0.299);
        for (let i = -2; i <= 2; i++)
          this.box(iron, k * (x - 0.021), y - 0.091, z * i * 0.491, 0.173, 0.142, 0.067);
      }
    }
    // Projecting stepped gable ends and an inlaid stone cap. No part
    // below the eaves extends the ground footprint, even on the smithy.
    steps(y, e, z, rise, wall) {
      const w = e / 4.48;
      for (const k of sides)
        for (let j = -4; j <= 4; j++) {
          const h = rise + 0.427 - Math.max(0, Math.abs(j) - 0.412) * rise * 0.248;
          const a = k * (z + 0.024);
          this.box(wall, j * w, y + (h - 0.104) * 0.5, a, w + 0.001, h + 0.104, 0.285);
          this.box(cut, j * w, y + h, a, w + 0.086, 0.134, 0.344);
          this.box(bronze, j * w, y + h + 0.078, a, w + 0.099, 0.056, 0.355);
          if (k > 0 && Math.abs(j) > 1)
            this.box(post, j * w, y + h * 0.455, a + 0.16, 0.076, h * 0.805, 0.063);
        }
      this.box(bronze, 0, y + rise + 0.123, 0, 0.205, 0.183, z * 2);
      for (const k of sides) {
        this.rock(trim, 0, y + rise + 0.566, k * (z + 0.024), 0.297, 0.351, 0.296);
        this.tip(bronze, 0, y + rise + 0.744, k * (z + 0.024), 0.158, 0.321, 0.159);
      }
    }
    // A vaulted lantern over the ridge. Strips of coloured glass are
    // framed by ribbed hoops and a leaded fanlight on each end.
    lantern(y, z) {
      const r = 0.731,
        cy = y - 0.384,
        end = z + 0.079;
      const arc = (i, d) => [Math.sin(pi * (i / 8 - 0.5)) * r, cy + Math.cos(pi * (i / 8 - 0.5)) * r, d];
      for (const s of sides) {
        this.box(char, r * s, cy - 0.194, 0, 0.091, 0.398, end * 2);
        this.box(bronze, r * s, cy - 0.02, 0, 0.117, 0.159, end * 2 + 0.054);
        this.beam(trim, [-r, cy, s * end], [r, cy, s * end], 0.072);
      }
      for (let j = 0; j < 8; j++) {
        const fill = 0.09 + 0.27 * Math.sin(((j + 0.5) * pi) / 8);
        this.face(this.paneTint, [arc(j, -end), arc(j, end), arc(j + 1, end), arc(j + 1, -end)], undefined, [
          fill,
          fill,
          fill + 0.037,
          fill + 0.037,
        ]);
        if (j) this.beam(j % 2 ? iron : bronze, arc(j, -end), arc(j, end), j === 4 ? 0.106 : 0.039);
        for (const s of sides) {
          const d = end * s,
            center = [0, cy, d];
          this.face(this.paneTint, [center, arc(j + 1, d), arc(j, d)], undefined, [0.837, 0.361, 0.361]);
          this.beam(iron, center, arc(j, d), 0.044);
        }
      }
      for (let j = -3; j <= 3; j++) {
        const strip = Array.from({ length: 9 }, (_, i) => [...arc(i, (j * end) / 3), j % 3 ? 0.033 : 0.068]);
        this.sweep(j % 3 ? bronze : trim, strip, 4);
      }
      this.rock(trim, 0, cy, end + 0.044, 0.276, 0.297, 0.117);
    }
    vent(y, z, c) {
      const len = 2 * z + 0.092;
      this.box(char, 0, y - 0.063, 0, 1.038, 0.823, len);
      for (const s of sides) {
        for (const h of [0.036, 0.167, 0.301])
          this.box(oak, s * 0.535, y + h, 0, 0.146, 0.072, len, 0, 0, s * 0.301);
        this.beam(bronze, [-0.516, y + 0.369, s * z], [0.516, y + 0.369, s * z], 0.141);
        this.box(iron, 0, y + 0.044, s * (z + 0.077), 1.013, 0.496, 0.076);
        for (let j = -1; j <= 1; j++)
          this.box(this.paneTint, 0, y + 0.038 + j * 0.122, s * (z + 0.124), 0.793, 0.052, 0.046);
        for (let j = -2; j <= 2; j++)
          this.box(bronze, s * 0.557, y + 0.171, z * j * 0.49, 0.129, 0.491, 0.055);
      }
      this.box(K.slate(c), 0, y + 0.414, 0, 1.376, 0.186, len + 0.186);
      // Standing seams on a slate cap, with the gilt confined to the lip.
      // A solid sheet of bright metal would wash out the moving sign from
      // the high planning camera. The two grilles feed the louvres below.
      const edge = len / 2 + 0.096;
      for (const s of sides) {
        this.box(trim, 0.656 * s, y + 0.496, 0, 0.078, 0.052, edge * 2);
        this.box(trim, 0, y + 0.495, (edge - 0.038) * s, 1.316, 0.052, 0.076);
        this.box(bronze, 0.504 * s, y + 0.497, 0, 0.052, 0.067, edge * 2 - 0.124);
        const d = (edge - 0.418) * s;
        this.box(iron, 0, y + 0.509, d, 0.925, 0.051, 0.485);
        for (let k = -1; k <= 1; k++) this.box(bronze, 0, y + 0.542, d + k * 0.136, 0.812, 0.044, 0.071);
      }
      Art.automata.make(this, this.b.type, y + 0.543, 0.292, this.metal, this.glassTint);
    }
    ridge(y, e, z, rise, c, wall) {
      this.eaves(y, e, z);
      if (this.roofline === 1) this.steps(y, e, z, rise, wall);
      if (this.roofline === 2) this.lantern(y + rise, z);
      if (this.roofline === 3) this.vent(y + rise, z, c);
    }
    // Round roofs have their own profiles. A stepped parapet surrounds
    // the guild spire, a glass dome sits on a lead drum, or a short cupola
    // supports the trade sign. All share the original skirt radius.
    spire(y, z, r, h, c) {
      const ring = (m, v, k, t) => this.rod(m, 0, y + v * h, z, 2 * r * k, t, 2 * r * k);
      const curve = (m, profile) =>
        this.turn(
          m,
          0,
          y,
          z,
          profile.map(([v, k]) => [v * h, r * k]),
          1,
          16,
        );
      const point = (i, v, k) => radial((i * pi) / 8, r * k, y + v * h, z);
      const slate = K.slate(c);
      curve(slate, [
        [0, 1],
        [0.079, 0.997],
        [0.219, 0.737],
      ]);
      ring(bronze, 0.043, 1.019, 0.099);
      ring(trim, 0.209, 0.762, 0.083);
      if (this.roofline === 1) {
        curve(ashlar, [
          [0.211, 0.727],
          [0.391, 0.748],
          [0.4, 0.587],
        ]);
        ring(cut, 0.392, 0.799, 0.104);
        curve(slate, [
          [0.382, 0.624],
          [0.617, 0.431],
          [1.038, 0.042],
        ]);
        for (let j = 0; j < 16; j += 2) {
          this.box(cut, ...point(j, 0.419, 0.689), r * 0.311, 0.337, r * 0.192, 0, (j * pi) / 8);
          this.box(
            bronze,
            ...point(j, 0.419 + 0.161 / h, 0.689),
            r * 0.337,
            0.052,
            r * 0.212,
            0,
            (j * pi) / 8,
          );
          this.beam(trim, point(j, 0.391, 0.642), point(j, 1.051, 0.038), 0.046);
        }
      } else if (this.roofline === 2) {
        curve(slate, [
          [0.219, 0.737],
          [0.347, 0.671],
          [0.363, 0.656],
        ]);
        ring(bronze, 0.361, 0.697, 0.122);
        const shape = [
          [0.361, 0.651],
          [0.594, 0.652],
          [0.748, 0.571],
          [0.885, 0.389],
          [0.961, 0.106],
        ];
        for (let j = 0; j < 16; j++) {
          for (let k = 0; k < shape.length - 1; k++) {
            const a = shape[k],
              b = shape[k + 1],
              intensity = 0.18 + 0.084 * (j % 2);
            this.face(
              this.paneTint,
              [point(j, ...a), point(j + 1, ...a), point(j + 1, ...b), point(j, ...b)],
              undefined,
              [intensity, intensity, intensity + 0.128, intensity + 0.128],
            );
          }
          this.sweep(
            j % 2 ? iron : bronze,
            shape.map((step) => [...point(j, ...step), j % 2 ? 0.023 : 0.046]),
            4,
          );
        }
        ring(trim, 0.595, 0.662, 0.046);
        ring(bronze, 0.958, 0.169, 0.113);
      } else {
        curve(slate, [
          [0.218, 0.739],
          [0.519, 0.406],
          [0.531, 0.364],
        ]);
        curve(char, [
          [0.523, 0.371],
          [0.678, 0.371],
        ]);
        for (let i = 0; i < 16; i += 2) {
          this.beam(bronze, point(i, 0.218, 0.746), point(i, 0.526, 0.42), 0.056);
          this.beam(trim, point(i, 0.517, 0.375), point(i, 0.687, 0.375), 0.063);
        }
        ring(iron, 0.56, 0.399, 0.058);
        ring(bronze, 0.68, 0.465, 0.121);
        Art.automata.make(this, this.b.type, y + 0.68 * h + 0.093, z, this.metal, this.glassTint);
        return;
      }
      this.rod(iron, 0, y + 1.012 * h, z, 0.059, 0.606, 0.059);
      this.rock(trim, 0, y + 1.059 * h, z, 0.28, 0.336, 0.28);
      this.tip(trim, 0, y + 1.055 * h + 0.319, z, 0.154, 0.39, 0.154);
    }
    guild(h) {
      if (this.arms) {
        this.box(post, 0, h - 0.007, 1.723, 1.029, 0.253, 0.392);
        this.shield(0, h + 0.234, 1.916, 0.539);
      }
    }
    mill(h, z) {
      if (this.arms)
        for (const s of sides) {
          const yaw = s * pi * 0.25,
            y = (h + 2.351) * 0.5;
          this.box(post, ...radial(yaw, 1.285, y, z), 0.193, 0.466, 0.313, 0, yaw);
          this.shield(...radial(yaw, 1.426, y, z), 0.418, yaw);
        }
    }
    pennant(x, y, z, h) {
      this.box(bronze, x, y, z, 0.675, 0.072, 0.116);
      this.box(K.crimson, x, y - h * 0.5, z, 0.456, h, 0.035);
      this.face(K.crimson, [
        [x - 0.229, y - h, z],
        [x, y - h - 0.136, z],
        [x + 0.229, y - h, z],
      ]);
      for (const s of sides) {
        this.beam(trim, [x + s * 0.202, y, z + 0.026], [x + s * 0.202, y - h, z + 0.026], 0.031);
        this.beam(trim, [x + s * 0.129, y - h * 0.322, z + 0.022], [x, y - h * 0.74, z + 0.022], 0.036);
      }
    }
    reservoir(h) {
      if (this.roofline && this.b.style === 2)
        for (const s of sides) this.pennant(s * 0.917, h - 0.199, 0.494, 0.934);
      if (this.arms) {
        this.box(post, 0, h + 0.857, 0.838, 0.326, 0.192, 0.427);
        this.shield(0, h + 0.845, 1.038, 0.399);
      }
      if (this.lights) {
        this.box(post, 0, h - 0.538, 0.183, 1.234, 0.104, 0.237);
        this.window(0, h - 0.923, 0.214, 0.78, 0.704, false);
      }
    }
    // The market has no masonry gable. Shape the actual canopy sections
    // and use a shared girder for the mechanical scale across the two tents.
    canopy(k, top) {
      if (this.roofline === 1) return top * (k <= 0.334 ? 1 - 0.702 * k : (1 - k) * 1.149);
      if (this.roofline === 2) return top * Math.sqrt(Math.max(0, 1 - k * k));
      return top * (1 - k) - 0.179 * Math.sin(pi * k);
    }
    market(t, top) {
      const z = -0.482,
        peak = t + top;
      if (this.roofline && (this.b.style === 2 || this.b.level >= 3))
        for (const s of sides) {
          this.beam(iron, [s * 2.138, t - 0.196, 0.782], [s * 2.138, t - 0.087, 1.532], 0.076);
          this.pennant(s * 2.138, t - 0.087, 1.532, 0.413);
        }
      if (this.roofline === 1)
        for (const s of sides) {
          const x = s * 1.221,
            y = t + this.canopy(0.333, top);
          this.turn(
            cut,
            x,
            y,
            z,
            [
              [-0.156, 0.646],
              [0, 0.619],
              [0.149, 0.631],
              [0.16, 0.301],
            ],
            1.442,
            12,
          );
          this.rod(bronze, x, y + 0.124, z, 1.287, 0.091, 1.868);
          for (let j = 0; j < 8; j++) {
            const a = (j * pi) / 4;
            this.box(
              bronze,
              x + 0.552 * Math.sin(a),
              y + 0.208,
              z + 0.802 * Math.cos(a),
              0.239,
              0.16,
              0.142,
              0,
              a,
            );
          }
        }
      if (this.roofline === 3) {
        this.box(post, 0, peak + 0.039, z, 2.725, 0.248, 0.368);
        this.box(bronze, 0, peak + 0.175, z, 2.817, 0.097, 0.427);
        for (const s of sides)
          this.beam(trim, [1.266 * s, peak - 0.486, z], [0.271 * s, peak + 0.018, z], 0.096);
        Art.automata.make(this, 10, peak + 0.233, z, this.metal, this.glassTint);
      }
      if (this.lights) for (const s of sides) this.window(s * 1.221, t - 0.162, 1.746, 0.926, 0.359, false);
      // The higher market hangs this same shield above its new street scales.
      if (this.arms && !(Art.upworks && this.b.level >= 2)) {
        this.box(post, 0, t + 0.176, 1.238, 2.463, 0.174, 0.223);
        for (const s of sides) this.beam(bronze, [s * 1.124, t + 0.12, 1.237], [0, t + 0.636, 1.237], 0.063);
        this.shield(0, t + 0.417, 1.396, 0.477);
      }
    }
  }
  return { form: (b) => new Finish(b) };
})();
