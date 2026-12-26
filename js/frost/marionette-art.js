"use strict";
// The figure uses two articulated drawings. The six freely moving lamp
// weights and their silk lines cannot catch a sword meant for the body.
// Every moving part derives from the encounter clock, including collapse.
Art.marionette = (() => {
  const { T, Form, alloy, chased, lacquer, lit, horn, tau } = Art;
  const M = FrostMarionette;
  const { sin, cos, sqrt, atan2, hypot, max, min, abs, exp, PI } = Math;
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const side = [-1, 1];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const up = V(0, 1, 0),
    forward = V(0, 0, 1);
  const black = alloy(0x211c27),
    gunmetal = alloy(0x41424d),
    bright = alloy(0xebf8ff),
    blue = alloy(0xa4b9cc),
    brass = chased(0xb27436),
    gold = alloy(0xefad4e),
    straw = alloy(0xffde8c),
    umber = alloy(0x72351f),
    jade = lacquer(0x276768),
    white = Art.complexion(0xf4eddf),
    wood = horn(0x84502f),
    walnut = horn(0x4b2e25),
    heartwood = horn(0xb9814f),
    blackwood = horn(0x251922),
    ivory = horn(0xd6b47e),
    amber = horn(0xa56839),
    wine = 0x9c202f,
    velvet = 0x5c1426,
    silk = 0xd72032,
    fold = 0x6f1428,
    ruby = lacquer(0xb71c2d),
    pitch = alloy(0x110e1c),
    scarlet = lit(0xff4831),
    ember = lit(0xffaa37),
    candle = lit(0xffe9a8),
    glint = lit(0x9bffed);
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const o = new T.Group();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function join(parent, f, name) {
    const o = f.bake();
    o.name = name;
    parent.add(o);
    return o;
  }
  // Rest coordinates, rather than a world-space height test, keep a
  // porcelain contact on the mask even after the head folds to the road.
  function covering(actor, spot, q) {
    const tag = Math.round(actor.userData.hitSurface.geom.attributes.finish.getX(spot.match / 3) * 1000);
    const name = spot.part.joint.name;
    const ceramic = name === "瓷面" || name === "瓷颌";
    const enamel = tag === 1380;
    const edge = name === "剪锋" || name === "剪鞘";
    const garment = ceramic && spot.local.y > 0.142 ? "瓷额" : name || "护扣";
    const material =
      tag === -4000
        ? "wood"
        : tag === 0
          ? "cloth"
          : ceramic && tag === -1000
            ? "crystal"
            : edge && tag === 1000
              ? "plate"
              : "bronze";
    const coating =
      material === "wood"
        ? "漆木"
        : material === "cloth"
          ? "朱丝"
          : material === "crystal"
            ? "白釉"
            : material === "plate"
              ? "磨刃"
              : enamel
                ? "嵌釉"
                : tag === 1120
                  ? "錾纹铜"
                  : "黄铜";
    return { ...q, material, coating, garment, elastic: FrostPhysics.surfaces[material][0] };
  }
  // Small turned fittings use flat-sided ferrules and concentric rims.
  function boss(f, x, y, z, r, paint = brass, inlay = gold) {
    f.turn(
      paint,
      x,
      y,
      z,
      [
        [-0.36 * r, 0.71 * r],
        [-0.19 * r, r],
        [0.18 * r, 0.97 * r],
        [0.39 * r, 0.69 * r],
        [0.41 * r, 0.29 * r],
      ],
      1,
      9,
      PI / 2,
    );
    f.rock(inlay, x, y, z + 0.34 * r, 1.04 * r, 1.04 * r, 0.74 * r);
  }
  function star(f, paint, x, y, z, r, angle = 0) {
    const pts = [];
    for (let j = 0; j < 8; j++) {
      const a = angle + (j * tau) / 8,
        len = j % 2 ? r * 0.279 : r;
      pts.push([x + cos(a) * len, y + sin(a) * len, z]);
    }
    for (let j = 0; j < 8; j++) f.face(paint, [pts[j], pts[(j + 1) % 8], [x, y, z + r * 0.29]]);
  }
  // A raised strip follows a curved surface. The thicker central rib
  // carries the highlights while the darker reverse stays visible above.
  function strip(f, paint, back, path) {
    for (let j = 1; j < path.length; j++) {
      const [l, m, r] = path[j - 1],
        [ll, mm, rr] = path[j];
      f.face(paint, [l, m, mm, ll]);
      f.face(paint, [m, r, rr, mm]);
      f.face(back, [ll, rr, r, l]);
    }
  }
  function wheel(f, x, y, z, r, count = 9) {
    f.turn(
      gunmetal,
      x,
      y,
      z,
      [
        [-0.21 * r, 0.26 * r],
        [-0.13 * r, 0.95 * r],
        [0.22 * r, 0.95 * r],
        [0.24 * r, 0.693 * r],
      ],
      1,
      count * 2,
      PI / 2,
    );
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count,
        s = sin(a),
        c = cos(a);
      f.box(brass, x + r * c, y + r * s, z + 0.02 * r, r * 0.24, (r * 1.94) / count, r * 0.438, 0, 0, a);
      if (j % 2 === 0)
        f.beam(
          gold,
          [x + 0.26 * r * c, y + 0.26 * r * s, z + 0.157 * r],
          [x + 0.73 * r * c, y + 0.73 * r * s, z + 0.157 * r],
          r * 0.117,
          r * 0.126,
        );
    }
    boss(f, x, y, z + 0.11 * r, 0.447 * r);
  }
  // Instead of a spherical head, a continuous sculpted oval with brow,
  // nose bridge, recessed eye sockets, cheek and a narrow split jaw.
  function masque(head) {
    function skin(x, y) {
      const sq = (x, y) => x * x + y * y;
      const bell = (x, y, w, h) => exp(-sq(x / w, y / h));
      const u = abs(x),
        radius = 0.364 * (1 - 0.26 * ease((-y - 0.082) / 0.33));
      const orb = sqrt(max(0, 1 - sq(x / radius, (y - 0.018) / 0.477)));
      return (
        0.054 +
        0.316 * orb +
        0.026 * bell(u - 0.16, y + 0.084, 0.126, 0.086) -
        0.068 * bell(u - 0.159, y - 0.029, 0.092, 0.063) +
        0.041 * bell(x, y, 0.044, 0.177) +
        0.084 * bell(x, y + 0.074, 0.055, 0.061) +
        0.023 * bell(u - 0.056, y + 0.099, 0.039, 0.031) +
        0.039 * bell(x, y + 0.19, 0.143, 0.079) +
        0.022 * bell(x, y + 0.327, 0.101, 0.053)
      );
    }
    const f = new Form();
    f.orb(blackwood, 0, 0.071, -0.061, 0.787, 0.931, 0.576);
    f.orb(blackwood, 0, -0.162, 0.141, 0.472, 0.396, 0.282);
    const jaw = joint(head, "下颌铰链", 0, -0.194, 0.028);
    function cheek(parent, start, end, n, lower) {
      const g = new Form(),
        b = g.start(white);
      const cols = 50;
      for (let j = 0; j <= n; j++) {
        const a = j / n;
        for (let i = 0; i <= cols; i++) {
          // Follow the mouth and a tiny upturn at each corner. The
          // mouth opens into a recessed cavity on a real chin hinge.
          const u = i / cols,
            lateral = sin((u - 0.5) * 2.92);
          const seam =
            -0.217 +
            0.018 * ease((abs(lateral) - 0.166) / 0.349) -
            0.021 * ease((abs(lateral) - 0.591) / 0.409);
          const y = lower ? mix(start, seam - 0.0003, a) : mix(seam, end, a);
          const w =
            0.362 * (1 - 0.26 * ease((-y - 0.082) / 0.33)) * sqrt(max(0, 1 - ((y - 0.018) / 0.477) ** 2));
          const x = lateral * w,
            z = skin(x, y);
          const normal = V(
            skin(x - 0.002, y) - skin(x + 0.002, y),
            skin(x, y - 0.002) - skin(x, y + 0.002),
            0.004,
          ).normalize();
          g.vertex(b, V(x, y, z), normal, u, a, 0.686 + 0.314 * normal.z);
          if (j && i) {
            const k = j * (cols + 1) + i;
            b.idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
          }
        }
      }
      function path(paint, list, depth = 0.008, n = 6) {
        g.sweep(
          paint,
          list.map(([x, y, r]) => [x, y, skin(x, y) + depth, r]),
          n,
        );
      }
      if (lower) {
        path(umber, [
          [-0.111, -0.226, 0.006],
          [-0.046, -0.242, 0.019],
          [0, -0.243, 0.022],
          [0.047, -0.242, 0.016],
          [0.111, -0.225, 0.004],
        ]);
        path(
          gold,
          [
            [-0.102, -0.218, 0.004],
            [-0.048, -0.232, 0.018],
            [0, -0.233, 0.021],
            [0.047, -0.232, 0.017],
            [0.098, -0.217, 0.004],
          ],
          0.018,
        );
        path(
          straw,
          [
            [-0.028, -0.228, 0.005],
            [0, -0.228, 0.007],
            [0.024, -0.227, 0.003],
          ],
          0.036,
        );
        path(gold, [
          [0.034, -0.274, 0.006],
          [0.042, -0.315, 0.008],
          [0.019, -0.351, 0.006],
          [0.028, -0.398, 0.003],
        ]);
        path(black, [
          [0.078, -0.33, 0.002],
          [0.046, -0.316, 0.004],
          [0.019, -0.352, 0.004],
          [0.039, -0.375, 0.002],
        ]);
        for (const d of side)
          path(umber, [
            [d * 0.247, -0.264, 0.015],
            [d * 0.199, -0.33, 0.012],
            [d * 0.133, -0.384, 0.01],
            [d * 0.081, -0.422, 0.006],
          ]);
      } else {
        for (const d of side) {
          // Opera paint deliberately narrows towards the painted tear.
          const flank = (paint, path2, depth) =>
            path(
              paint,
              path2.map(([x, y, r]) => [d * x, y, r]),
              depth,
            );
          flank(umber, [
            [0.031, 0.101, 0.004],
            [0.099, 0.143, 0.011],
            [0.183, 0.159, 0.013],
            [0.236, 0.148, 0.009],
            [0.274, 0.129, 0.003],
          ]);
          flank(gold, [
            [0.031, 0.095, 0.006],
            [0.099, 0.133, 0.011],
            [0.183, 0.147, 0.012],
            [0.236, 0.139, 0.011],
            [0.277, 0.118, 0.004],
          ]);
          flank(
            ruby,
            [
              [0.189, -0.013, 0.006],
              [0.192, -0.044, 0.008],
              [0.187, -0.094, 0.015],
              [0.179, -0.126, 0.022],
              [0.174, -0.148, 0.014],
              [0.174, -0.153, 0.006],
            ],
            0.012,
          );
          flank(
            0xf26748,
            [
              [0.185, -0.071, 0.002],
              [0.18, -0.096, 0.004],
              [0.173, -0.118, 0.002],
            ],
            0.028,
          );
          flank(
            walnut,
            [
              [0.015, -0.119, 0.003],
              [0.032, -0.114, 0.009],
              [0.043, -0.107, 0.012],
              [0.058, -0.105, 0.008],
              [0.066, -0.111, 0.002],
            ],
            0.004,
          );
          flank(umber, [
            [0.061, -0.126, 0.001],
            [0.074, -0.116, 0.004],
            [0.076, -0.098, 0.003],
            [0.066, -0.085, 0.001],
          ]);
          flank(brass, [
            [0, -0.196, 0.019],
            [0.033, -0.187, 0.021],
            [0.079, -0.195, 0.014],
            [0.128, -0.19, 0.006],
          ]);
          flank(
            gold,
            [
              [0, -0.198, 0.013],
              [0.031, -0.189, 0.016],
              [0.079, -0.196, 0.011],
              [0.131, -0.194, 0.004],
            ],
            0.024,
          );
          flank(
            walnut,
            [
              [0, -0.215, 0.008],
              [0.054, -0.21, 0.007],
              [0.103, -0.205, 0.005],
              [0.134, -0.193, 0.003],
            ],
            0.021,
          );
          // A central crescent set into the brow.
          flank(
            gold,
            [
              [0, 0.176, 0.022],
              [0.047, 0.192, 0.017],
              [0.084, 0.224, 0.011],
              [0.099, 0.271, 0.004],
            ],
            0.017,
          );
          flank(walnut, [
            [0.013, 0.414, 0.006],
            [0.074, 0.422, 0.032],
            [0.148, 0.39, 0.048],
            [0.233, 0.316, 0.031],
            [0.291, 0.238, 0.016],
          ]);
        }
        star(g, brass, 0, 0.268, skin(0, 0.268) + 0.009, 0.043);
        path(gold, [
          [-0.029, 0.461, 0.007],
          [0.007, 0.424, 0.013],
          [-0.014, 0.354, 0.011],
          [0.014, 0.321, 0.009],
          [0.004, 0.281, 0.012],
          [0.027, 0.216, 0.006],
          [0.014, 0.187, 0.001],
        ]);
        path(black, [
          [-0.107, 0.414, 0.009],
          [-0.131, 0.351, 0.008],
          [-0.098, 0.296, 0.006],
          [-0.123, 0.258, 0.004],
          [-0.138, 0.186, 0.008],
          [-0.113, 0.144, 0.003],
        ]);
        path(gold, [
          [-0.076, 0.31, 0.002],
          [-0.097, 0.297, 0.005],
          [-0.119, 0.258, 0.006],
          [-0.139, 0.183, 0.003],
        ]);
        path(black, [
          [0.065, -0.164, 0.001],
          [0.097, -0.138, 0.005],
          [0.136, -0.144, 0.004],
          [0.168, -0.09, 0.006],
          [0.159, -0.05, 0.002],
        ]);
        path(gold, [
          [0.131, -0.142, 0.004],
          [0.173, -0.087, 0.004],
          [0.156, -0.057, 0.003],
        ]);
        path(umber, [
          [0.097, -0.136, 0.004],
          [0.094, -0.102, 0.003],
          [0.083, -0.086, 0.001],
        ]);
      }
      const piece = join(parent, g, lower ? "瓷颌" : "瓷面");
      if (lower) piece.position.copy(jaw.position).multiplyScalar(-1);
    }
    cheek(head, -0.217, 0.468, 34, false);
    cheek(jaw, -0.441, -0.219, 13, true);
    const eyes = [],
      pins = [];
    for (const d of side) {
      const socket = joint(head, "眼窠", d * 0.158, 0.025, 0.327);
      socket.rotation.set(-0.062, d * 0.326, d * 0.201, "YXZ");
      const f = new Form();
      f.orb(horn(0x0b070f), 0, 0, 0, 0.254, 0.131, 0.067);
      f.sweep(
        gold,
        [
          [d * -0.131, -0.011, 0.008, 0.007],
          [d * -0.061, 0.043, 0.026, 0.015],
          [d * 0.033, 0.063, 0.018, 0.014],
          [d * 0.103, 0.054, 0.003, 0.012],
          [d * 0.178, 0.08, -0.006, 0.004],
        ],
        6,
      );
      f.sweep(
        umber,
        [
          [d * -0.124, -0.013, 0.009, 0.002],
          [d * -0.051, -0.051, 0.025, 0.009],
          [d * 0.039, -0.057, 0.021, 0.012],
          [d * 0.113, -0.034, 0.011, 0.003],
        ],
        5,
      );
      join(socket, f, "眼窠");
      const iris = joint(socket, "琉璃瞳", 0, 0, 0.031),
        g = new Form();
      g.orb(scarlet, 0, 0, 0, 0.111, 0.052, 0.022);
      g.rod(ember, 0, 0, 0.008, 0.067, 0.018, 0.067, PI / 2);
      g.rock(pitch, 0, 0, 0.022, 0.037, 0.072, 0.018);
      g.rock(candle, -d * 0.019, 0.013, 0.026, 0.026, 0.026, 0.017);
      join(iris, g, "琉璃瞳");
      eyes.push(iris);
      const p = new Form();
      boss(p, 0, 0, 0, 0.132, blackwood, ruby);
      p.hoop(gold, 0, 0, 0.067, 0.101, 0.011, 0, 0, 0, 15);
      p.hoop(brass, 0, 0, 0.059, 0.118, 0.012, 0, 0, 0, 15);
      star(p, gold, 0, 0, 0.092, 0.061);
      p.rock(straw, 0, 0, 0.093, 0.063, 0.041, 0.027);
      p.hoop(gold, 0, -0.082, 0, 0.102, 0.012, 0, 0, 0, 15);
      const ear = join(head, p, "耳珰");
      ear.position.set(d * 0.381, 0.054, 0.116);
      ear.rotation.y = d * 0.743;
      ear.scale.setScalar(0.879);
      const r = new Form();
      r.sweep(
        gold,
        [
          [0, 0, 0, 0.019],
          [0, -0.235, 0, 0.012],
        ],
        5,
      );
      r.rock(straw, 0, -0.064, 0, 0.082, 0.096, 0.082);
      r.rock(ruby, 0, -0.219, 0, 0.09, 0.198, 0.099);
      r.rock(ember, 0, -0.212, 0.044, 0.023, 0.069, 0.024);
      const pin = join(head, r, "耳珰");
      pin.position.set(d * 0.43, -0.088, 0.133);
      pins.push(pin);
    }
    // A rigid diadem disappears behind the upper edge of the mask,
    // two swept horn-like fins hold the suspension pins on either side.
    for (const d of side) {
      // Carved ringlets frame the mask, each with its own gilded edge.
      for (let k = 0; k < 4; k++) {
        const ring = [],
          fillet = [];
        const y = 0.247 - 0.158 * k,
          x = 0.36 + 0.057 * sin(k * 0.887);
        const r = 0.162 - 0.008 * k;
        for (let i = 0; i <= 19; i++) {
          const a = 0.65 + i * 0.369,
            w = r * (1 - (0.71 * i) / 19);
          const px = d * (x + cos(a) * w);
          const py = y + sin(a) * w;
          const z = -0.046 + 0.139 * sin(i * 0.19) + 0.012 * k;
          const h = 0.067 - (0.041 * i) / 19;
          ring.push([px, py, z, h]);
          fillet.push([px + 0.01 * d, py - 0.012, z + h, 0.006 + 0.002 * cos(i * 0.24)]);
        }
        f.sweep(k % 2 ? blackwood : walnut, ring, 7);
        f.sweep(k % 2 ? brass : amber, fillet, 4);
      }
      f.sweep(
        blackwood,
        [
          [d * 0.188, 0.378, 0.137, 0.043],
          [d * 0.292, 0.317, 0.171, 0.055],
          [d * 0.331, 0.231, 0.181, 0.054],
          [d * 0.35, 0.19, 0.197, 0.037],
          [d * 0.417, 0.207, 0.208, 0.014],
          [d * 0.426, 0.233, 0.196, 0.009],
        ],
        7,
      );
      f.sweep(
        brass,
        [
          [d * 0.223, 0.361, 0.182, 0.005],
          [d * 0.29, 0.309, 0.233, 0.008],
          [d * 0.331, 0.23, 0.232, 0.006],
          [d * 0.356, 0.183, 0.233, 0.005],
          [d * 0.395, 0.199, 0.226, 0.002],
        ],
        5,
      );
      f.hoop(gold, d * 0.231, 0.413, 0.105, 0.056, 0.014, 0, d * 0.398, 0, 10);
      f.sweep(walnut, [
        [0.021 * d, 0.431, 0.191, 0.023],
        [0.091 * d, 0.45, 0.144, 0.066],
        [0.192 * d, 0.411, 0.124, 0.074],
        [0.288 * d, 0.381, 0.09, 0.057],
        [0.419 * d, 0.343, 0.045, 0.009],
      ]);
      f.sweep(
        brass,
        [
          [0.019 * d, 0.447, 0.221, 0.008],
          [0.129 * d, 0.457, 0.219, 0.011],
          [0.236 * d, 0.416, 0.168, 0.012],
          [0.317 * d, 0.383, 0.132, 0.005],
        ],
        5,
      );
      f.sweep(blackwood, [
        [0.283 * d, -0.234, -0.109, 0.09],
        [0.354 * d, 0.053, -0.142, 0.095],
        [0.317 * d, 0.264, -0.141, 0.094],
        [0.232 * d, 0.382, -0.174, 0.066],
        [0.183 * d, 0.422, -0.194, 0.003],
      ]);
    }

    join(head, f, "发冠");
    return { jaw, eyes, pins };
  }
  // Two rows of gathered silk have different wavelengths and a hem
  // running through the valleys of every pleat. The longer back folds
  // flare behind the shoulders rather than obscuring the hinged jaw.
  function ruff(body) {
    const pieces = [];
    for (let i = 0; i < 2; i++) {
      const f = new Form(),
        edge = [];
      const count = i ? 14 : 17;
      let before = null;
      for (let j = 0; j <= count * 4; j++) {
        const t = j / (count * 4),
          a = t * tau;
        const gathering = cos((j * PI) / 2 + i * 0.589);
        const hem = [];
        for (let k = 0; k <= 3; k++) {
          const u = k / 3,
            th = a + 0.14 * u * u;
          const x = 0.218 + 0.023 * gathering + u * (i ? 0.428 : 0.613) + 0.041 * u * gathering;
          const z = x * (i ? 0.821 : 0.676);
          const y =
            0.159 +
            0.087 * i -
            u * u * (i ? 0.093 : 0.264) +
            u * 0.092 * gathering -
            0.074 * cos(a) +
            u * 0.038 * sin(a * 3 + 0.412);
          hem.push([sin(th) * x, y, cos(th) * z]);
        }
        if (before) {
          const shade = gathering > 0.17 ? (i ? 0xcb3041 : 0x9d1b30) : gathering < -0.16 ? velvet : wine;
          for (let k = 0; k < 3; k++) {
            const face = [before[k], before[k + 1], hem[k + 1], hem[k]];
            f.face(shade, face, undefined, [
              0.672 + 0.094 * k,
              0.782 + 0.083 * k,
              0.901 + 0.041 * k,
              0.781 + 0.067 * k,
            ]);
            f.face(fold, face.reverse());
          }
          if ((j + 1) % 8 === 0) {
            const [x, y, z] = hem[2];
            f.rock(brass, x, y + 0.003, z, 0.032, 0.021, 0.033);
          }
        }
        edge.push([...hem[3], i ? 0.009 : 0.013]);
        before = hem;
      }
      f.sweep(i ? gold : brass, edge, 4);
      const p = join(body, f, "绯绸领");
      p.position.set(0, 0.493, -0.043);
      pieces.push(p);
    }
    return pieces;
  }
  function trunk(actor, body) {
    const f = new Form();
    // Warm heartwood and an open register of brass ribs. The gaps are
    // intentional; a swinging pendulum can be seen through the cage.
    f.turn(
      walnut,
      0,
      0,
      -0.053,
      [
        [-0.604, 0.18],
        [-0.529, 0.247],
        [-0.296, 0.25],
        [-0.081, 0.389],
        [0.194, 0.482],
        [0.394, 0.547],
        [0.51, 0.386],
        [0.578, 0.213],
      ],
      0.759,
      17,
    );
    f.turn(
      black,
      0,
      0,
      -0.032,
      [
        [-0.623, 0.211],
        [-0.534, 0.269],
        [-0.459, 0.274],
        [-0.43, 0.217],
      ],
      0.88,
      16,
    );
    f.turn(
      brass,
      0,
      0.46,
      0.063,
      [
        [0.014, 0.334],
        [0.094, 0.293],
        [0.111, 0.208],
        [0.212, 0.179],
        [0.245, 0.203],
        [0.279, 0.116],
      ],
      0.91,
      16,
      0.203,
    );
    f.turn(
      heartwood,
      0,
      -0.027,
      0.154,
      [
        [-0.322, 0.261],
        [-0.178, 0.315],
        [0.091, 0.351],
        [0.294, 0.424],
        [0.328, 0.328],
      ],
      0.59,
      14,
    );
    for (const d of side) {
      for (let j = 0; j < 4; j++) {
        const y = -0.256 + 0.157 * j,
          w = 0.328 + 0.05 * j,
          z = 0.34 + j * 0.016;
        f.sweep(
          j === 3 ? gold : brass,
          [
            [0, y, z, 0.032],
            [d * w * 0.56, y + 0.023, z - 0.012, 0.044],
            [d * w * 0.901, y + 0.127, z - 0.069, 0.059],
            [d * w, y + 0.184, 0.088, 0.064],
            [d * w * 0.79, y + 0.114, -0.228, 0.053],
            [d * w * 0.47, y + 0.087, -0.323, 0.041],
            [0, y + 0.07, -0.351, 0.024],
          ],
          6,
        );
      }
      f.beam(black, [0.151 * d, -0.452, 0.141], [0.225 * d, 0.428, 0.296], 0.091, 0.079);
      f.sweep(
        gold,
        [
          [d * 0.121, -0.396, 0.189, 0.015],
          [d * 0.214, 0.083, 0.325, 0.018],
          [d * 0.233, 0.483, 0.291, 0.021],
        ],
        5,
      );
      f.sweep(ruby, [
        [d * 0.212, -0.382, 0.194, 0.041],
        [d * 0.296, -0.105, 0.27, 0.035],
        [d * 0.367, 0.207, 0.256, 0.032],
        [d * 0.358, 0.483, 0.214, 0.017],
      ]);
      // Layered shoulder guards and detachable clasps.
      f.orb(blackwood, d * 0.489, 0.408, -0.033, 0.441, 0.456, 0.476);
      f.turn(
        brass,
        d * 0.514,
        0.397,
        -0.025,
        [
          [-0.151, 0.185],
          [-0.118, 0.236],
          [0.074, 0.226],
          [0.18, 0.17],
          [0.221, 0.046],
        ],
        0.94,
        11,
        0,
        0,
        -d * 0.488,
      );
      f.sweep(heartwood, [
        [0.356 * d, 0.582, 0.055, 0.104],
        [0.575 * d, 0.567, 0.027, 0.104],
        [0.749 * d, 0.491, -0.044, 0.062],
        [0.88 * d, 0.55, -0.063, 0.009],
      ]);
      f.sweep(gold, [
        [0.373 * d, 0.647, 0.143, 0.024],
        [0.566 * d, 0.64, 0.098, 0.027],
        [0.729 * d, 0.539, 0.012, 0.018],
        [0.867 * d, 0.551, -0.021, 0.004],
      ]);
      f.orb(brass, 0.443 * d, 0.012, 0.036, 0.302, 0.296, 0.311);
      f.rock(straw, 0.459 * d, 0.033, 0.187, 0.12, 0.121, 0.067);
      const sashes = new Form();
      sashes.sweep(silk, [
        [0.312 * d, 0.419, 0.196, 0.054],
        [0.246 * d, 0.552, 0.257, 0.052],
        [0.114 * d, 0.54, 0.318, 0.047],
        [0, 0.472, 0.383, 0.041],
      ]);
      sashes.sweep(fold, [
        [0.321 * d, 0.408, 0.191, 0.059],
        [0.114 * d, 0.467, 0.341, 0.056],
        [0, 0.439, 0.382, 0.047],
      ]);
      join(body, sashes, "领绦");
    }
    f.sweep(brass, [
      [0, -0.53, -0.242, 0.051],
      [0, -0.118, -0.386, 0.084],
      [0, 0.315, -0.46, 0.112],
      [0, 0.612, -0.402, 0.089],
      [0, 1.041, -0.409, 0.082],
    ]);
    for (let j = 0; j < 5; j++) f.rock(gold, 0, -0.341 + j * 0.211, -0.358 - 0.039 * j, 0.119, 0.131, 0.13);
    // Waist brake pins and a kite-shaped lower bearing.
    f.turn(
      brass,
      0,
      -0.424,
      -0.031,
      [
        [-0.093, 0.296],
        [-0.065, 0.326],
        [0.009, 0.329],
        [0.032, 0.309],
        [0.039, 0.261],
      ],
      0.929,
      19,
    );
    for (let j = 0; j < 11; j++) {
      const a = (tau * j) / 11;
      f.rock(straw, sin(a) * 0.319, -0.44, cos(a) * 0.295 - 0.026, 0.041, 0.065, 0.037);
    }
    boss(f, 0, -0.428, 0.286, 0.094, brass, scarlet);
    join(body, f, "木胎");
    const drive = joint(body, "走马盘", 0, 0.211, 0.378);
    const g = new Form();
    wheel(g, 0, 0, 0, 0.242, 12);
    g.hoop(gold, 0, 0, 0.058, 0.171, 0.017);
    for (let j = 0; j < 5; j++)
      star(g, ember, 0.135 * cos((tau * j) / 5), 0.135 * sin((tau * j) / 5), 0.07, 0.029, (tau * j) / 5);
    join(drive, g, "走马盘");
    const bearings = Art.plates.palette(4, 0xff9741, 2);
    bearings.inlay = walnut;
    bearings.trim = brass;
    bearings.gold = gold;
    for (const d of side)
      Art.plates.pin(
        actor,
        body,
        bearings,
        d,
        [0.531 * d, 0.405, 0.157],
        [-0.238, 0.497 * d, -0.36 * d],
        1.008,
      );
    Art.plates.pin(actor, body, bearings, 0, [0, -0.143, 0.37], [-0.124, 0, 0], 0.927);
    const bell = joint(body, "悬钟", 0, -0.492, 0.034);
    const b = new Form();
    b.turn(
      black,
      0,
      0,
      0,
      [
        [-0.688, 0.047],
        [-0.453, 0.13],
        [-0.292, 0.097],
        [0, 0.048],
      ],
      1,
      11,
    );
    b.turn(
      ember,
      0,
      0,
      0,
      [
        [-0.58, 0.096],
        [-0.493, 0.143],
        [-0.401, 0.142],
        [-0.298, 0.086],
      ],
      1,
      12,
    );
    b.turn(
      brass,
      0,
      0,
      0,
      [
        [-0.701, 0.063],
        [-0.624, 0.135],
        [-0.592, 0.141],
        [-0.567, 0.106],
      ],
      1,
      12,
    );
    b.turn(
      gold,
      0,
      0,
      0,
      [
        [-0.39, 0.125],
        [-0.344, 0.167],
        [-0.308, 0.127],
        [-0.213, 0.08],
      ],
      1,
      12,
    );
    b.rock(ruby, 0, -0.735, 0, 0.106, 0.168, 0.111);
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5;
      b.sweep(
        brass,
        [
          [0.126 * sin(a), -0.609, 0.126 * cos(a), 0.018],
          [0.169 * sin(a), -0.474, 0.169 * cos(a), 0.021],
          [0.129 * sin(a), -0.35, 0.129 * cos(a), 0.016],
        ],
        5,
      );
    }
    join(bell, b, "悬钟");
    const skirt = [];
    // Eleven individually hinged varnished panels. A triangular opening
    // between the two front panels leaves the bell visible in silhouette.
    for (let j = 0; j < 11; j++) {
      const a = (tau * (j + 0.5)) / 11,
        h = 0.739 - 0.119 * cos(a) + 0.052 * cos(3 * a);
      const p = joint(body, "裙叶销", 0.262 * sin(a), -0.476, 0.244 * cos(a) - 0.026);
      const leaf = new Form();
      const path = [
        [0, 0.003, 0.079],
        [-h * 0.23, 0.111, 0.097],
        [-h * 0.527, 0.19, 0.126],
        [-h * 0.864, 0.198, 0.107],
        [-h, 0.253, 0.009],
      ];
      strip(
        leaf,
        j % 2 ? wine : velvet,
        fold,
        path.map(([y, z, r]) => [
          [r, y, z - 0.009],
          [0, y, z + 0.037],
          [-r, y, z - 0.009],
        ]),
      );
      for (const d of side)
        leaf.sweep(
          brass,
          path.map(([y, z, r], i) => [r * d, y, z - 0.009, i === 4 ? 0.008 : 0.016]),
          4,
        );
      leaf.sweep(
        j % 2 ? gold : brass,
        path.map(([y, z, r], i) => [0, y, z + 0.036, i === 4 ? 0.005 : 0.011]),
        4,
      );
      leaf.rock(j % 2 ? ruby : jade, 0, -h * 0.712, 0.234, 0.099, 0.173, 0.049, 0.068);
      leaf.rock(straw, 0, -h * 0.722, 0.263, 0.043, 0.062, 0.034, 0.068);
      join(p, leaf, "裙甲");
      skirt.push({ p, a });
    }
    return { drive, bell, skirt };
  }
  function ribbon(body, d) {
    const stream = [];
    let p = body;
    for (let i = 0; i < 4; i++) {
      const h = i ? 0.329 : 0.315;
      const s = joint(p, "飘带", i ? 0 : 0.369 * d, i ? -0.322 : 0.114, i ? 0 : -0.196);
      const f = new Form();
      const a = 0.091 - 0.008 * i,
        b = a * 0.75;
      strip(f, silk, fold, [
        [
          [a, 0.016, 0],
          [0, 0.016, 0.022],
          [-a, 0.016, 0],
        ],
        [
          [a, -h * 0.453, 0.018],
          [0, -h * 0.453, 0.039],
          [-a, -h * 0.453, 0],
        ],
        [
          [b, -h, 0.008],
          [0, -h, 0.026],
          [-b, -h, 0.007],
        ],
      ]);
      for (const k of side)
        f.beam(k === d ? straw : gold, [k * a * 0.91, 0.017, 0.003], [k * b * 0.91, -h, 0.011], 0.009, 0.01);
      if (i === 3) {
        f.rock(gold, 0, -h + 0.007, 0.019, 0.081, 0.12, 0.036);
        for (let j = 0; j < 4; j++)
          f.sweep(
            j % 2 ? silk : fold,
            [
              [j * 0.021 - 0.031, -h, 0, 0.01],
              [j * 0.026 - 0.037, -h - 0.099 - 0.031 * cos(j), 0.027, 0.004],
            ],
            4,
          );
      }
      join(s, f, "绶带");
      stream.push(s);
      p = s;
    }
    return stream;
  }
  // Interrupted sectors are individually forged. The bevel follows the
  // fracture line, with a few proud trunnions crossing the inlaid band.
  function sector(parent, d, top) {
    const p = joint(parent, "残月"),
      f = new Form();
    const rows = top ? 13 : 17;
    const start = top ? 0.113 : 0.987,
      end = top ? 0.898 : 2.811;
    const cut = (a, r, z) => [d * sin(a) * r, cos(a) * r, z];
    const wire = [],
      border = [],
      edge = [],
      high = [];
    let prev;
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      const a = mix(start, end, u);
      const taper = top ? 0.61 + 0.39 * sin(PI * u) : 0.997 - 0.61 * ease((u - 0.563) / 0.437);
      const r = 1.009 + 0.037 * sin(a * 2);
      const h = 0.131 * taper;
      const k = j === 0 || j === rows ? (j ? 1 : -1) : 0;
      const profile = [
        cut(a + k * 0.012, r - h, -0.064),
        cut(a + k * 0.012, r - h, 0.036),
        cut(a + k * 0.043, r - h * 0.81, 0.083),
        cut(a - k * 0.007, r + h * 0.66, 0.095),
        cut(a + k * 0.021, r + h, 0.038),
        cut(a + k * 0.021, r + h, -0.068),
      ];
      function place(paint, pts, flip = false) {
        f.face(paint, d === (flip ? -1 : 1) ? pts : pts.reverse());
      }
      if (prev) {
        for (let i = 0; i < 6; i++) {
          const next = (i + 1) % 6;
          place([blackwood, gold, brass, straw, wood, walnut][i], [
            prev[next],
            prev[i],
            profile[i],
            profile[next],
          ]);
        }
      }
      if (k) {
        place(heartwood, [profile[0], profile[1], profile[2], profile[5]], k > 0);
        place(heartwood, [profile[2], profile[3], profile[4], profile[5]], k > 0);
      }
      wire.push([...cut(a, r, 0.104), 0.019 * taper]);
      edge.push([...cut(a, r - h * 0.655, 0.099), 0.012]);
      border.push([...cut(a, r + h * 0.76, 0.086), 0.011]);
      high.push([...cut(a, r - h - 0.04, 0.003), 0.009]);
      if (j % 3 === 1) {
        const [x, y, z] = cut(a, r, 0.104);
        f.rock(j % 2 ? blue : gold, x, y, z, 0.086, 0.067, 0.041, 0, 0, -d * a);
        f.rock(candle, x, y, z + 0.017, 0.033, 0.051, 0.029, 0, 0, -d * a);
      }
      if (top ? j === 8 : j === 5 || j === 10) {
        const [x, y, z] = cut(a, r + h * 0.619, 0.047);
        const [x1, y1, z1] = cut(a + 0.119, r + h + 0.096, 0.027);
        const [x2, y2, z2] = cut(a + 0.159, r + h + 0.163, 0.013);
        f.sweep(brass, [
          [x, y, z, 0.067],
          [x1, y1, z1, 0.046],
          [x2, y2, z2, 0.004],
        ]);
        boss(f, x, y, z + 0.046, 0.069, black, brass);
      }
      prev = profile;
    }
    f.sweep(jade, wire, 5);
    f.sweep(straw, edge, 4);
    f.sweep(gold, border, 4);
    const detail = new Form();
    detail.sweep(ember, high, 4);
    const wick = join(p, detail, "月轮刻线");
    // The two cut faces are not a perfect circle split cleanly in half.
    for (let j = 0; j < 3; j++) {
      const a = top ? end : start,
        r = 0.982 + j * 0.078,
        dl = (top ? 1 : -1) * (0.027 + 0.037 * sin(j + 1));
      f.sweep(
        j === 1 ? straw : brass,
        [
          [...cut(a, r, 0.012), 0.041],
          [...cut(a + dl, r - 0.011, 0.02), 0.004],
        ],
        4,
      );
    }
    join(p, f, "残月");
    return { p, d, top, wick };
  }
  function rigging(actor) {
    const halo = joint(actor, "破月轮", 0, 2.661, -0.594);
    const f = new Form();
    f.turn(
      walnut,
      0,
      0,
      0,
      [
        [-0.073, 0.143],
        [-0.054, 0.268],
        [0.073, 0.239],
        [0.119, 0.186],
      ],
      1,
      14,
      PI / 2,
    );
    for (const d of side) {
      f.sweep(black, [
        [d * 0.051, -0.131, 0, 0.086],
        [d * 0.319, -0.571, -0.014, 0.067],
        [d * 0.684, -0.737, -0.038, 0.051],
      ]);
      f.sweep(brass, [
        [d * 0.037, -0.172, -0.066, 0.027],
        [d * 0.321, -0.601, -0.063, 0.024],
        [d * 0.666, -0.773, -0.081, 0.032],
      ]);
      f.sweep(gold, [
        [d * 0.17, 0.02, -0.048, 0.034],
        [d * 0.544, 0.112, -0.064, 0.031],
        [d * 0.949, 0.213, -0.05, 0.016],
      ]);
      f.beam(walnut, [0, 0.023, -0.046], [d * 0.831, 0.644, -0.027], 0.077, 0.079);
      f.beam(silk, [0, 0.162, 0], [d * 0.158, 0.974, 0], 0.019, 0.02);
    }
    wheel(f, 0, 0, -0.121, 0.287, 12);
    join(halo, f, "月轴");
    const arcs = side.flatMap((d) => [sector(halo, d, true), sector(halo, d, false)]);
    const cross = joint(actor, "提线十字", 0, 3.184, -0.371);
    const lever = new Form();
    lever.turn(
      walnut,
      0,
      0,
      0,
      [
        [-0.949, 0.021],
        [-0.796, 0.079],
        [-0.216, 0.117],
        [0.461, 0.083],
        [0.556, 0.029],
      ],
      0.891,
      9,
    );
    for (const y of [-0.806, -0.611, -0.232, 0.216, 0.418])
      lever.turn(
        brass,
        0,
        y,
        0,
        [
          [-0.026, 0.093],
          [-0.012, 0.119],
          [0.024, 0.122],
          [0.033, 0.087],
        ],
        0.953,
        9,
      );
    lever.rock(straw, 0, 0.503, 0, 0.157, 0.242, 0.169);
    lever.hoop(brass, 0, 0.438, 0, 0.142, 0.019, 0, 0, 0, 14);
    wheel(lever, 0, 0, 0.079, 0.191, 10);
    boss(lever, 0, -0.58, 0.096, 0.139, brass, scarlet);
    join(cross, lever, "机枢");
    const hooks = [],
      booms = [];
    for (const d of side) {
      const carrier = joint(cross, "提线杆", d * 0.055, 0.201, -0.013);
      const g = new Form();
      g.turn(
        wood,
        0,
        0,
        0,
        [
          [0.036, 0.09],
          [0.419, 0.103],
          [0.761, 0.068],
          [1.049, 0.079],
          [1.311, 0.065],
          [1.678, 0.052],
          [1.908, 0.081],
          [1.987, 0.047],
        ],
        0.927,
        8,
        0,
        0,
        (-d * PI) / 2,
      );
      for (const k of side)
        g.beam(
          k === d ? gold : brass,
          [d * 0.119, 0.077, k * 0.047],
          [d * 1.908, 0.054, k * 0.036],
          0.022,
          0.019,
        );
      g.sweep(
        silk,
        [
          [0.135 * d, 0.124, 0, 0.016],
          [0.811 * d, 0.129, 0.025, 0.015],
          [1.193 * d, 0.041, 0.024, 0.016],
          [1.491 * d, 0.113, 0.013, 0.015],
          [1.829 * d, 0.067, 0, 0.014],
        ],
        5,
      );
      g.beam(brass, [d * 1.047, 0.02, 0], [d * 1.788, -0.153, 0], 0.033, 0.052);
      g.beam(walnut, [d * 1.892, 0.046, -0.008], [d * 1.779, -0.157, 0], 0.066, 0.041);
      g.rock(gold, d * 1.94, 0, 0, 0.216, 0.149, 0.147);
      [1.602, 1.247, 1.918].forEach((len, i) => {
        const slot = i * 2 + (d > 0 ? 1 : 0);
        const x = len * d,
          y = i === 0 ? -0.123 : -0.052;
        const reel = joint(carrier, "绕线轮", x, y, 0.048);
        const h = new Form();
        h.rod(black, 0, 0, -0.021, 0.171, 0.131, 0.171, PI / 2);
        h.rod(silk, 0, 0, 0.016, 0.202, 0.079, 0.202, PI / 2);
        wheel(h, 0, 0, 0.066, 0.114, 7);
        join(reel, h, "绕线轮");
        g.rod(brass, x, 0.02, 0, 0.177, 0.167, 0.177, 0, 0, PI / 2);
        hooks[slot] = { carrier, reel, x, y, d, slot };
      });
      join(carrier, g, "提线杆");
      booms.push({ carrier, d });
    }
    return { halo, arcs, cross, booms, hooks };
  }
  // A hollow scabbard and a rigid moving wedge. The cutting tip has a
  // measurable length in both configurations; no scaling of the blade.
  function scissors(grip, d) {
    function profile(f, rows, blade) {
      const top = [],
        reverse = [],
        rim = [],
        flute = [];
      for (const [z, x, w, h] of rows) {
        const left = [x + w, 0, z],
          right = [x - w, 0, z];
        top.push([left, [x, h, z], right]);
        reverse.push([right, [x, -h * 0.72, z], left]);
        rim.push([x - d * w * 0.91, 0.006, z, 0.011]);
        flute.push([x - d * w * 0.193, h * 0.914, z, blade ? 0.009 : 0.013]);
      }
      for (const list of [top, reverse]) {
        for (let j = 1; j < list.length; j++) {
          const [l, m, r] = list[j - 1],
            [ll, mm, rr] = list[j];
          f.face(blade ? bright : blue, [l, m, mm, ll]);
          f.face(blade ? blue : gunmetal, [m, r, rr, mm]);
        }
      }
      f.sweep(bright, rim, 5);
      f.sweep(blade ? straw : brass, flute, 5);
    }
    const h = new Form();
    h.rod(walnut, 0, 0, -0.036, 0.103, 0.547, 0.101, PI / 2);
    h.rod(brass, 0, 0, -0.243, 0.143, 0.129, 0.143, PI / 2);
    h.rock(straw, 0, 0, -0.314, 0.114, 0.122, 0.166);
    h.sweep(brass, [
      [-0.289, -0.022, 0.211, 0.004],
      [-0.228, -0.006, 0.137, 0.043],
      [-0.143, 0, 0.119, 0.051],
      [0, 0, 0.163, 0.072],
      [0.149, 0, 0.119, 0.053],
      [0.211, 0.023, 0.14, 0.039],
      [0.291, 0.033, 0.194, 0.004],
    ]);
    h.rod(straw, 0, 0, 0.191, 0.183, 0.063, 0.184, PI / 2);
    h.rock(ruby, 0, 0.077, 0.153, 0.131, 0.118, 0.133);
    profile(
      h,
      [
        [0.172, 0, 0.042, 0.028],
        [0.235, 0, 0.128, 0.053],
        [0.334, -d * 0.009, 0.143, 0.057],
        [0.496, -d * 0.032, 0.118, 0.054],
        [0.729, -d * 0.048, 0.103, 0.054],
        [0.851, -d * 0.049, 0.076, 0.036],
      ],
      false,
    );
    h.sweep(
      black,
      [
        [0, -0.003, 0.232, 0.037],
        [-0.016 * d, 0, 0.457, 0.052],
        [-0.036 * d, -0.004, 0.849, 0.059],
      ],
      7,
    );
    h.sweep(
      ruby,
      [
        [0, 0.055, 0.231, 0.017],
        [-0.022 * d, 0.061, 0.39, 0.024],
        [-0.054 * d, 0.055, 0.673, 0.019],
        [-0.047 * d, 0.044, 0.826, 0.008],
      ],
      5,
    );
    for (let i = 0; i < 3; i++)
      h.rock(straw, -d * (0.007 + i * 0.022), 0.066, 0.294 + i * 0.156, 0.039, 0.02, 0.054);
    join(grip, h, "剪鞘");
    const p = new Form();
    profile(
      p,
      [
        [0, -d * 0.051, 0.051, 0.023],
        [0.162, -d * 0.033, 0.067, 0.029],
        [0.379, -d * 0.027, 0.083, 0.028],
        [0.592, d * 0.003, 0.088, 0.026],
        [0.749, d * 0.034, 0.076, 0.019],
        [0.869, 0, 0.001, 0.002],
      ],
      true,
    );
    p.sweep(
      scarlet,
      [
        [-d * 0.046, 0.029, 0.054, 0.007],
        [-d * 0.022, 0.034, 0.399, 0.013],
        [d * 0.021, 0.025, 0.674, 0.012],
        [0, 0.003, 0.868, 0.003],
      ],
      5,
    );
    return join(grip, p, "剪锋");
  }
  function gauntlet(grip, d, high) {
    const palm = new Form();
    palm.orb(blackwood, 0, 0, 0, 0.238, 0.251, 0.193);
    palm.rod(brass, 0, 0, -0.061, 0.25, 0.141, 0.253, PI / 2);
    palm.rod(walnut, 0, 0, 0.008, 0.21, 0.061, 0.213, PI / 2);
    if (high) {
      palm.hoop(gold, 0, 0, 0.034, 0.106, 0.018, 0, 0, 0, 10);
    } else {
      palm.rod(silk, 0, 0, 0.027, 0.234, 0.149, 0.234, PI / 2);
      palm.rod(brass, 0, 0, 0.119, 0.303, 0.046, 0.303, PI / 2);
    }
    for (let j = 0; j < 4; j++) {
      const k = (j - 1.5) * 0.707 * d,
        a = k + (high ? PI / 2 : 0);
      const c = cos(a),
        s = sin(a),
        r = high ? 0.108 : 0.15;
      const path = [
        [r, -0.063, 0.037],
        [r * 1.27, 0.037, 0.036],
        [r * 1.19, high ? 0.097 : 0.142, 0.027],
        [r * 0.9, high ? 0.103 : 0.199, 0.009],
      ];
      palm.sweep(
        j % 2 ? ivory : heartwood,
        path.map(([w, z, t]) => [c * w, s * w, z, t]),
        6,
      );
      palm.rock(straw, r * 1.256 * c, r * 1.256 * s, 0.048, 0.06, 0.049, 0.067);
    }
    palm.sweep(brass, [
      [d * -0.039, -0.077, -0.074, 0.051],
      [d * 0.079, -0.134, 0.011, 0.047],
      [d * 0.112, -0.106, 0.124, 0.027],
      [d * 0.087, -0.081, 0.169, 0.009],
    ]);
    join(grip, palm, "指节");
    if (high) return {};
    const bobbin = new Form();
    wheel(bobbin, 0, 0, 0.149, 0.124);
    const reel = join(grip, bobbin, "绕线轴");
    const lamp = new Form();
    lamp.hoop(glint, 0, 0, 0.17, 0.159, 0.017, 0, 0, 0, 17);
    star(lamp, candle, 0, 0, 0.214, 0.115);
    const mark = join(grip, lamp, "绕线轴");
    return { reel, mark };
  }
  function limb(actor, d, high) {
    const shoulder = V(d * (high ? 0.518 : 0.424), high ? 0.397 : 0.012, high ? -0.004 : 0.056);
    const upper = joint(actor, "臂骨"),
      lower = joint(actor, "尺骨"),
      grip = joint(actor, high ? "持剪" : "执丝");
    const h = high ? 1.119 : 0.766,
      l = high ? 1.202 : 0.874;
    for (const [i, bone] of [upper, lower].entries()) {
      const f = new Form();
      const length = i ? l : h,
        w = high ? 1 : 0.859;
      f.orb(i ? brass : black, 0, 0, 0, w * 0.244, w * 0.274, w * 0.236);
      f.rod(black, 0, 0, 0, w * 0.189, w * 0.284, w * 0.189, 0, 0, PI / 2);
      for (const k of side) {
        f.rod(brass, k * 0.123 * w, 0, 0, 0.143 * w, 0.052, 0.143 * w, 0, 0, PI / 2);
        f.rock(straw, k * 0.158 * w, 0, 0, 0.051, 0.091 * w, 0.098 * w);
      }
      f.turn(
        i ? ivory : heartwood,
        0,
        0,
        0,
        [
          [0.087, 0.065 * w],
          [0.176, 0.098 * w],
          [length * 0.41, 0.084 * w],
          [length * 0.811, 0.061 * w],
          [length * 0.93, 0.069 * w],
          [length, 0.05 * w],
        ],
        0.876,
        8,
      );
      f.turn(
        brass,
        0,
        0,
        0,
        [
          [0.082, 0.097 * w],
          [0.123, 0.122 * w],
          [0.209, 0.118 * w],
          [0.237, 0.083 * w],
        ],
        0.946,
        8,
      );
      f.turn(
        brass,
        0,
        length,
        0,
        [
          [-0.169, 0.061 * w],
          [-0.147, 0.08 * w],
          [-0.101, 0.082 * w],
          [-0.092, 0.07 * w],
        ],
        0.938,
        8,
      );
      for (const k of side) {
        f.sweep(
          k === d ? gold : amber,
          [
            [0.098 * k * w, 0.192, 0, 0.022],
            [0.103 * k * w, 0.336, 0, 0.021],
            [0.071 * k * w, length * 0.729, 0, 0.016],
            [0.07 * k * w, length - 0.123, 0, 0.014],
          ],
          5,
        );
      }
      f.beam(silk, [0, 0.181, 0.134 * w], [0, length - 0.077, 0.112 * w], 0.023, 0.024);
      f.sweep(
        gold,
        [
          [0, 0.217, -0.089 * w, 0.022],
          [0, length * 0.51, -0.065 * w, 0.013],
          [0, length - 0.142, -0.054 * w, 0.011],
        ],
        4,
      );
      f.rock(jade, 0, 0.179, -0.103 * w, 0.092, 0.149, 0.045);
      f.rock(straw, 0, 0.177, -0.129 * w, 0.052, 0.063, 0.031);
      if (i) {
        f.rod(blue, 0, length - 0.021, 0, 0.077, 0.231, 0.077);
        // A shallow shroud is open at the elbow. The push rod slides
        // beneath it if a heavy recoil takes the wrist past full reach.
        f.sweep(blackwood, [
          [0, 0.197, 0.069 * w, 0.062],
          [0, length * 0.495, 0.077 * w, 0.084],
          [0, length * 0.669, 0.075 * w, 0.054],
          [0, length * 0.741, 0.051 * w, 0.018],
        ]);
        f.sweep(brass, [
          [0, 0.198, 0.113 * w, 0.018],
          [0, length * 0.496, 0.151 * w, 0.025],
          [0, length * 0.664, 0.111 * w, 0.013],
          [0, length * 0.767, 0.086 * w, 0.003],
        ]);
      }
      join(bone, f, i ? "肘节" : "肩节");
    }
    const cardan = new Form();
    cardan.rod(blue, 0, -0.149, 0, 0.067, 0.336, 0.067);
    cardan.rod(brass, 0, -0.032, 0, 0.114, 0.076, 0.114);
    const sleeve = join(actor, cardan, "腕销");
    const hand = gauntlet(grip, d, high);
    const edge = high ? scissors(grip, d) : null;
    return { d, high, upper, lower, grip, shoulder, h, l, edge, sleeve, ...hand };
  }
  // Law-of-cosines with an outboard elbow pole. The grasp and the
  // contact point stay constrained even if a recoil compresses the chest.
  const shaft = V(),
    jointNormal = V(),
    pole = V(),
    tangent = V(),
    normal = V(),
    origin = V(),
    elbow = V();
  const frame = new T.Matrix4(),
    transport = new T.Quaternion();
  function bone(node, from, to) {
    node.position.copy(from);
    tangent.subVectors(to, from).normalize();
    normal.crossVectors(jointNormal, tangent).normalize();
    node.quaternion.setFromRotationMatrix(frame.makeBasis(jointNormal, tangent, normal));
  }
  function aimArm(arm, body, fall) {
    const { upper, lower, grip, sleeve, shoulder, d, h, l, high } = arm;
    origin.copy(shoulder).applyMatrix4(body.matrix);
    const r = shaft.subVectors(grip.position, origin).length();
    shaft.multiplyScalar(1 / max(0.0001, r));
    // Transport the outboard pole with the grip on its forward arc.
    // Projecting a constant pole would flip an elbow as the shears
    // pass the sternum and cross the opposite side of the chest.
    transport.setFromUnitVectors(forward, shaft);
    pole
      .set(d * (high ? 1.137 : 1.073), mix(high ? 0.853 : -0.831, 0.236, fall), 0)
      .normalize()
      .applyQuaternion(transport);
    jointNormal.crossVectors(shaft, pole).normalize();
    const reach = clamp(r, abs(l - h) + 0.001, l + h - 0.001);
    const along = (reach * reach + h * h - l * l) / (2 * reach);
    const outward = sqrt(max(0, h * h - along * along));
    elbow.copy(origin).addScaledVector(shaft, along).addScaledVector(pole, outward);
    bone(upper, origin, elbow);
    bone(lower, elbow, grip.position);
    sleeve.position.copy(grip.position);
    sleeve.quaternion.copy(lower.quaternion);
  }
  function silkLine(parent, n, paint, width) {
    const nodes = [];
    for (let j = 0; j < n; j++) {
      const f = new Form();
      f.sweep(
        paint,
        [
          [0, 0, 0, width],
          [0, 1, 0, width],
        ],
        5,
      );
      nodes.push(join(parent, f, "牵线"));
    }
    const delta = V(),
      point = V();
    return (start, end, sag = 0, sway = 0, weight = 1) => {
      point.copy(start);
      for (let j = 0; j < n; j++) {
        const p = nodes[j],
          t = (j + 1) / n;
        p.position.copy(point);
        point.lerpVectors(start, end, t);
        const dip = 4 * t * (1 - t);
        point.y = max(0.018, point.y - dip * sag);
        point.x += dip * sway;
        const len = delta.subVectors(point, p.position).length();
        if (len > 1e-7) p.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / len));
        p.scale.set(weight, max(0.00001, len), weight);
      }
    };
  }
  function lantern(parent, slot) {
    const id = slot >> 1;
    const lamp = joint(parent, "吊灯");
    const f = new Form();
    const n = [8, 7, 6][id],
      r = [0.157, 0.176, 0.139][id],
      h = [0.207, 0.227, 0.183][id];
    const outline = [
      [-0.773 * h, 0.704 * r],
      [-0.62 * h, 0.869 * r],
      [0.522 * h, 0.995 * r],
      [0.731 * h, 0.906 * r],
    ];
    f.turn(walnut, 0, 0, 0, outline, 0.98, n);
    f.turn(
      black,
      0,
      0,
      0,
      [
        [0.54 * h, 0.647 * r],
        [0.614 * h, r * 1.133],
        [0.769 * h, r * 1.026],
        [1.012 * h, 0.438 * r],
        [1.125 * h, 0.339 * r],
      ],
      1,
      n,
    );
    f.turn(
      gold,
      0,
      0,
      0,
      [
        [0.576 * h, 0.848 * r],
        [0.627 * h, r * 1.179],
        [0.711 * h, r * 1.153],
        [0.733 * h, r * 1.049],
      ],
      1,
      n,
    );
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [-h, 0.283 * r],
        [-0.841 * h, 0.73 * r],
        [-0.701 * h, 0.941 * r],
        [-0.631 * h, 0.89 * r],
        [-0.627 * h, 0.498 * r],
      ],
      1,
      n,
    );
    f.hoop(brass, 0, h + 0.021, 0, 0.057, 0.013, 0, 0, 0, 9);
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n;
      const at = (y, k, w) => [sin(a) * r * k, y * h, cos(a) * r * k, w];
      f.sweep(
        umber,
        [
          at(-0.743, 0.781, 0.019),
          at(-0.563, 0.954, 0.013),
          at(0.433, 1.097, 0.014),
          at(0.676, 1.064, 0.021),
        ],
        5,
      );
      for (const k of [-1, 1]) {
        const path = [];
        for (let t = 0; t <= 5; t++) {
          const theta = a + (k * ((0.714 * t) / 5) * PI) / n;
          const y = 0.512 - 0.147 * t,
            radius = (0.911 + 0.149 * y) * r;
          path.push([sin(theta) * radius, h * y, cos(theta) * radius, 0.009 - (0.004 * t) / 5]);
        }
        f.sweep(blackwood, path, 4);
      }
      f.rock(straw, ...at(0.661, 1.131, 0.049), 0.037, 0.051);
      if (j % 2 === 0)
        f.sweep(
          ruby,
          [
            at(0.691, 1.048, 0.016),
            at(0.133, 1.109, 0.014),
            at(-0.12, 1.124, 0.024),
            at(-0.279, 1.095, 0.003),
          ],
          4,
        );
    }
    join(lamp, f, "提灯");
    const g = new Form();
    g.turn(
      scarlet,
      0,
      0,
      0,
      outline.map(([y, x]) => [y, x * 1.044]),
      1,
      n,
    );
    g.turn(
      ember,
      0,
      0,
      0,
      [
        [-0.577 * h, 0.933 * r],
        [-0.293 * h, 0.967 * r],
        [0.203 * h, 1.023 * r],
      ],
      1,
      n,
    );
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + 0.5)) / n;
      g.rock(candle, sin(a) * 0.892 * r, -0.179 * h, cos(a) * 0.892 * r, 0.047, 0.139, 0.044);
    }
    g.turn(
      scarlet,
      0,
      0,
      0,
      [
        [0.217 * h, 1.032 * r],
        [0.341 * h, 1.054 * r],
        [0.637 * h, 0.933 * r],
      ],
      1,
      n,
    );
    const fire = join(lamp, g, "灯芯");
    const fringe = new Form();
    fringe.rock(gold, 0, -0.016, 0, 0.087, 0.099, 0.082);
    for (let j = 0; j < 4; j++) {
      const a = (j * tau) / 4;
      fringe.sweep(
        j % 2 ? silk : fold,
        [
          [0, -0.027, 0, 0.023],
          [0.025 * cos(a), -0.079, 0.025 * sin(a), 0.016],
          [0.036 * cos(a), -0.163 - 0.026 * cos(j), 0.036 * sin(a), 0.003],
        ],
        5,
      );
    }
    const tassel = join(lamp, fringe, "灯穗");
    tassel.position.y = -h;
    return {
      id,
      slot,
      lamp,
      fire,
      tassel,
      h,
      silk: silkLine(parent, 5, scarlet, 0.01),
      safety: silkLine(parent, 3, umber, 0.007),
      offcut: silkLine(parent, 2, silk, 0.011),
    };
  }
  const anchor = (p, x = 0, y = 0, z = 0) => V(x, y, z).applyMatrix4(p.matrix);
  function hanging(kit, holder, q) {
    const { lamp, h, id, slot, tassel, fire } = kit;
    const { rig, t, actor, a, s, fall, drop } = q;
    const { carrier, reel, d, x, y } = holder;
    const cut = s ? M.released(s, id) : -1;
    const snap = max(ease(cut / 0.081), q.collapse);
    const broken = max(ease(cut / 0.313), q.collapse);
    const hook = anchor(carrier, x, y, 0.117).applyMatrix4(rig.cross.matrix);
    const len = [1.814, 2.372, 0.826][id],
      stop = h + 0.212;
    const wave = t * sqrt(9.81 / len) + slot * 1.472;
    const flick = cut >= 0 ? sin(cut * 16.76) * exp(-3.177 * cut) : 0;
    const swing = (0.087 + 0.122 * q.run) * sin(wave) + 0.211 * flick + 0.106 * q.kick * d;
    const strike = a?.id === 1 ? a.falls.find((f) => f.slot === slot) : null;
    const signal = id === q.id && !a.frayed ? q.charge : 0;
    const hoist =
      (strike
        ? len * 0.617 * ease((a.elapsed - strike.track) / (strike.lock - strike.track)) * (1 - q.recovery)
        : 0) +
      0.189 * signal;
    const height = max(0.172, len + 0.283 * broken - hoist);
    const phase = wave * 0.821;
    const drift = 0.093 * sin(phase) + 0.061 * d * q.run;
    const point = lamp.position;
    point.copy(hook);
    point.x += height * sin(swing) + d * (0.057 + 0.062 * broken);
    point.z += height * sin(drift) - 0.109 * id;
    point.y = max(stop, hook.y - height * cos(swing) * cos(drift));
    let lift = 0,
      velocity = 0;
    if (strike) {
      // The release and impact positions are the same simulation marks
      // as the falling red disc. The arc includes real gravitational sag.
      const elapsed = a.elapsed,
        remaining = strike.land - strike.lock;
      const at = clamp((elapsed - strike.lock) / remaining);
      const repeal = q.recovery;
      lift = ease((elapsed - strike.track) / (strike.lock - strike.track)) * (1 - at) * (1 - repeal);
      const collect = 1 - ease((max(0, elapsed - strike.land) + q.after) / 0.693);
      velocity = 4 * at * (1 - at) * collect;
      point.y += 0.392 * lift;
      if (elapsed >= strike.lock) {
        const target = M.local(actor, strike.x, strike.z);
        const high = 0.5 * 9.81 * remaining * remaining * at * (1 - at);
        const k = at * collect;
        point.x = mix(point.x, target.x, k);
        point.z = mix(point.z, target.z, k);
        point.y = mix(point.y, stop, k) + high * collect;
      }
    }
    point.y = mix(point.y, stop, drop);
    point.x += drop * d * (0.29 + 0.092 * id);
    point.z += drop * (id - 1) * 0.413;
    lamp.rotation.set(
      -drift - 0.317 * velocity + 0.119 * broken,
      phase * 0.263,
      swing + d * (0.429 * broken + 0.189 * velocity) + 0.817 * d * drop,
    );
    tassel.rotation.set(
      0.141 * sin(phase - 0.71),
      0,
      -0.071 * sin(wave - 0.861) - d * (0.226 * broken + 0.163 * drop),
    );
    const ignition = 1 - snap;
    const pulse = 0.006 * sin(t * 9.87 + slot * 1.59) + 0.011 * signal + 0.014 * lift;
    fire.scale.setScalar(0.673 + ignition * (0.327 + pulse));
    kit.power = ignition * (0.461 + 0.088 * sin(t * 7.43 + slot * 2.31) + 0.373 * signal + 0.367 * lift);
    // After the red silk parts, a separate safety leash catches the dark
    // lamp. Both loose ends whip before the spring settles.
    lamp.updateMatrix();
    const top = anchor(lamp, 0, h + 0.058, 0);
    const cutA = V().lerpVectors(hook, top, 0.341);
    cutA.x += d * (0.103 * flick + 0.044 * snap);
    cutA.z += 0.098 * broken;
    const free = V().lerpVectors(top, hook, 0.294);
    free.x += d * 0.163 * flick;
    free.y -= 0.812 * broken;
    free.y = max(0.117, free.y);
    const loose = hook.distanceTo(top);
    kit.silk(hook, V().lerpVectors(top, cutA, snap), 0.043 * (1 + flick), 0.016 * sin(phase));
    kit.offcut(top, free, 0.046, 0.064 * sin(phase), max(0.0001, snap));
    kit.safety(
      hook,
      top,
      min(0.171, loose * 0.147) * (1 - broken),
      -0.059 * (1 - broken) * d,
      max(0.0001, broken),
    );
    reel.rotation.z =
      phase * 0.089 - d * (0.431 * signal + 1.842 * lift + loose * 6.79 * velocity + 0.341 * flick);
    if (fall) lamp.position.y += 0.074 * fall;
  }
  function scissorPose(arm, q) {
    const { t, id, a, run, actor, prep, kick, buckle, collapse, fall, recovery } = q;
    const { d, edge, grip } = arm;
    const wave = t * 2.17 + 0.396 * d;
    const lift = id === 1 ? prep : 0;
    const reel = id === 2 ? prep : 0;
    const snap = q.hit === d ? kick : 0;
    grip.position.set(
      d * (1.263 + 0.093 * cos(wave) - 0.142 * buckle + 0.254 * reel),
      1.837 + 0.094 * sin(wave) + 0.229 * run + 0.612 * lift - 0.371 * reel - 0.543 * buckle - 0.187 * snap,
      0.542 + 0.098 * sin(wave * 0.746) - 0.118 * run - 0.473 * lift + 0.117 * snap,
    );
    const point = V(
      d * (0.811 - 0.263 * lift),
      0.592 + 0.231 * lift - 0.96 * reel - 0.699 * buckle,
      0.31 + 0.217 * sin(wave * 0.457) + 0.122 * run,
    );
    point.normalize();
    // The first cut leaves a shortened blade and a visibly slack wrist.
    const damaged = q.loss[0];
    grip.position.y -= 0.214 * damaged;
    point.y -= 0.534 * damaged;
    point.normalize();
    let length = mix(1.236, 1.061, damaged),
      roll = d * (0.692 + 0.091 * sin(wave) + 0.529 * reel);
    const active = id === 0 ? a.tracks.find((t) => t.side === d) : null;
    if (active) {
      // Approach the actual tangent at the attack's angular speed and
      // follow through past the far endpoint. During contact, both the
      // cutting height and both ends are fixed to the simulation segment.
      const at = a.elapsed - a.tell;
      const before = max(0, a.span * active.first - at),
        after = max(0, at - a.span * active.last);
      const dt = (active.last - active.first) * a.span;
      const lead = ((after * exp(-after * 8.64) - before * exp(-before * 8.64)) * active.arc) / dt;
      const weight = (1 - ease(before / 0.691)) * (1 - ease(after / 0.542)) * (1 - recovery) * (1 - collapse);
      const wind = ease(a.prep / 0.41) * (1 - weight) * (1 - recovery) * (1 - ease(after / 0.237));
      grip.position.y += 0.578 * wind;
      grip.position.z -= 0.469 * wind;
      const line = M.segment(a, active);
      const yaw = line.angle + lead;
      const x = a.x + sin(yaw) * active.heel,
        z = a.z + cos(yaw) * active.heel;
      const target = M.local(actor, x, z);
      grip.position.lerp(V(target.x, line.y, target.z), weight);
      length = mix(length, active.tip - active.heel, weight);
      point.lerp(V(sin(yaw - actor.angle), 0, cos(yaw - actor.angle)), weight).normalize();
      roll = mix(roll, d * 0.223, weight);
    }
    const place = V(d * (1.587 - 0.276 * d), 0.179, 0.621 + d * 0.507);
    grip.position.lerp(place, fall);
    point.lerp(V(d * 0.878, 0.043, 0.447), fall).normalize();
    roll = mix(roll, d * 0.092, fall);
    grip.quaternion.setFromUnitVectors(forward, point);
    grip.rotateZ(roll);
    edge.position.z = length - 0.869;
  }
  function spindlePose(arm, q) {
    const { t, id, a, prep, kick, run, fall, buckle, recovery, collapse } = q;
    const { d, grip, reel, mark } = arm;
    const wave = t * 2.931 + 0.635 * d;
    const light = id === 2 && a.side === d && !a.frayed;
    const expose = light
      ? ease(a.prep / M.spindle.from) *
        (1 - ease((a.at - M.spindle.until) / 0.354)) *
        (1 - recovery) *
        (1 - collapse)
      : 0;
    const f = id === 1 ? a.falls.find((p) => d === (p.slot % 2 ? 1 : -1)) : null;
    let raise = 0,
      pull = 0;
    if (f) {
      const winding = clamp((a.elapsed - f.track) / (f.lock - f.track));
      const flying = clamp((a.elapsed - f.lock) / (f.land - f.lock));
      raise = ease(winding) * (1 - ease(flying / 0.49)) * (1 - recovery);
      pull = sin(flying * PI) * (1 - recovery);
    }
    const thread = id === 2 ? prep : 0;
    const shear = id === 0 ? prep : 0;
    const uncoil = thread * (a?.at || 0);
    const dragged = q.hit === d ? kick : 0;
    grip.position.set(
      d * (0.927 + 0.064 * sin(wave * 0.51) + 0.493 * thread - 0.281 * shear + 0.246 * pull),
      1.139 +
        0.079 * sin(wave) -
        0.327 * buckle +
        0.837 * raise -
        0.219 * pull +
        0.326 * thread -
        0.169 * dragged,
      0.712 +
        0.093 * cos(wave) -
        0.089 * run -
        0.453 * shear +
        0.327 * raise +
        0.418 * pull -
        0.336 * thread +
        0.644 * uncoil,
    );
    grip.position.lerp(V(1.02 * d, 0.199, 1.333), fall);
    grip.rotation.set(
      -0.574 - 0.491 * raise + 0.169 * pull - 0.761 * fall,
      d * (0.348 + 0.381 * thread + 0.083 * sin(wave)),
      d * (0.17 - 0.44 * raise),
    );
    // The exposed point is the centre of the moving spindle, rather
    // than the wrist underneath it. It is also the cue used on a cut.
    const hub = V(M.spindle.x * d, M.spindle.y, M.spindle.z).sub(
      V(0, 0, 0.169).applyQuaternion(grip.quaternion),
    );
    grip.position.lerp(hub, expose);
    reel.rotation.z = d * (t * 0.817 + raise * 3.61 + pull * 4.23 + uncoil * 19.84);
    mark.scale.setScalar(max(0.0001, expose * (0.962 + 0.043 * sin(t * 14.883))));
    mark.rotation.z = d * t * 3.434;
  }
  function animateTrunk(kit, q) {
    const { body, head, jaw, eyes, pins, drive, bell, skirt, ribbons } = kit;
    const { t, m, run, a, id, prep, charge, kick, buckle, fall, collapse, hit } = q;
    const breathe = sin(t * 2.653),
      awake = 1 - fall;
    const phase = sin(t * 1.569);
    const draw = id === 1 ? charge : 0;
    const reel = id === 2 ? prep : 0;
    let swing = 0,
      thrust = 0;
    if (id === 0)
      for (const b of a.tracks) {
        const u = clamp((a.at - b.first) / (b.last - b.first));
        swing += b.side * sin(u * PI) * prep;
        thrust += sin(u * PI) * prep;
      }
    const tuck = max(0, buckle - 0.41) * q.flatten;
    const tilt = 0.123 * run + 0.247 * buckle + 0.176 * m.along - 0.186 * draw + 0.169 * thrust - 0.14 * reel;
    body.position.set(
      awake * (0.057 * phase + 0.114 * m.side + 0.073 * kick * hit),
      mix(
        1.671 +
          0.067 * breathe -
          0.214 * buckle -
          0.157 * tuck +
          0.099 * draw +
          0.079 * reel +
          0.056 * thrust,
        0.819,
        fall,
      ),
      0.037 + 0.117 * m.along + 0.09 * thrust - 0.197 * buckle,
    );
    body.rotation.set(
      mix(tilt, 1.257, fall),
      (0.059 * sin(t * 1.413) + 0.168 * m.twist - 0.258 * swing) * awake,
      (0.049 * cos(t * 1.663) + 0.142 * m.side + 0.089 * swing + 0.114 * kick * hit) * awake - 0.228 * fall,
      "YXZ",
    );
    body.updateMatrix();
    const blink = ease((0.094 - abs((t % 5.53) - 2.671)) / 0.069) * (1 - charge);
    head.rotation.set(
      -0.337 + 0.061 * breathe - 0.446 * tilt + 0.099 * charge + 0.342 * buckle + 0.267 * collapse,
      -0.531 * body.rotation.y + 0.101 * sin(t * 1.169) - 0.182 * kick * hit,
      -0.069 * phase - 0.214 * kick * hit + 0.149 * buckle - 0.184 * collapse,
    );
    kit.frill.forEach((p, j) => {
      p.rotation.set(
        0.041 * sin(t * 2.118 + j) + 0.154 * abs(kick) + 0.217 * run,
        0.031 * cos(t * 2.377 + j) - 0.109 * swing,
        0.056 * hit * kick,
      );
    });
    head.updateMatrix();
    jaw.rotation.x = max(
      0.001,
      0.002 +
        0.001 * cos(t * 3.763) +
        0.346 * thrust +
        0.367 * kick +
        0.117 * draw +
        0.163 * reel +
        0.473 * collapse,
    );
    for (const [j, p] of eyes.entries()) {
      p.position.x = 0.023 * sin(t * 1.16) - 0.017 * swing;
      const open = 0.013 + 0.987 * max(charge, abs(kick) * 0.539);
      p.position.z = 0.022 + 0.014 * open;
      p.scale.set(open, max(0.001, (1 - blink) * (1 - collapse) * (1 + 0.166 * charge) * open), open);
      pins[j].rotation.set(
        0.217 * sin(t * 4.26 + j) + 0.325 * kick - 0.426 * collapse,
        0,
        0.128 * cos(t * 4.024 + j) + 0.246 * m.side + 0.219 * hit * kick,
      );
    }
    // A snapped weight brake lets the central clock run down.
    const coast = q.s ? max(0, M.released(q.s, 1)) : 0;
    const time = t - coast + (1 - exp(-coast * 3.19)) / 3.19;
    drive.rotation.z = -time * 0.953 - 1.227 * charge + 1.084 * swing;
    bell.rotation.set(
      -0.243 * run + 0.191 * cos(t * 3.31) + 0.241 * m.along - 0.085 * collapse,
      0,
      0.112 * phase + 0.284 * sin(t * 3.173) + 0.217 * m.side + 0.201 * swing + 0.277 * q.loss[1],
    );
    for (const { p, a } of skirt) {
      const flutter = 0.033 * sin(t * 3.763 + a);
      p.rotation.set(
        -0.051 - 0.166 * charge - 0.114 * run + flutter + 0.23 * collapse,
        a + 0.088 * thrust,
        0.074 * flutter,
        "YXZ",
      );
    }
    ribbons.forEach((stream, j) => {
      const d = side[j];
      for (let k = 0; k < stream.length; k++) {
        const wave = t * 4.184 - k * 0.721 + j;
        stream[k].rotation.set(
          (k ? 0 : 0.341 + 0.611 * run + 0.253 * charge + 0.394 * collapse) +
            0.131 * sin(wave) +
            0.087 * thrust,
          d * (0.119 + 0.179 * cos(wave * 0.526)),
          d * ((k ? -0.137 : 0.518) + 0.194 * charge + 0.119 * sin(wave * 0.793)) + 0.076 * hit * kick,
        );
      }
    });
  }
  function animateFrame(q) {
    const { t, rig, charge, buckle, id, a, kick, hit, run, fall, drop } = q;
    const { halo, arcs, cross, booms } = rig;
    const moon = id === 2 ? charge : 0;
    const snap = sin(q.drop * PI);
    const release = (a?.side || 1) * (a?.at || 0);
    halo.rotation.set(
      -0.168 + 0.065 * sin(t * 1.71) + 0.173 * kick - 0.197 * buckle - 1.109 * fall,
      0.068 * sin(t * 1.139) + 0.097 * hit * kick,
      0.076 * sin(t * 1.411) + moon * release * 2.571 + 0.097 * kick * hit - 0.281 * fall,
    );
    halo.position.set(
      0.041 * sin(t * 1.362),
      mix(2.661 + 0.057 * sin(t * 2.29) - 0.266 * buckle, 0.537, fall),
      -0.594 - 0.081 * run - 0.316 * fall,
    );
    halo.updateMatrix();
    for (const { p, d, top, wick } of arcs) {
      const crack = q.loss[2];
      wick.scale.setScalar(1 + crack * 0.091);
      wick.position.z = -0.016 * crack;
      const split = top ? 0.087 : 0.151;
      p.position.set(
        d * (split * moon + 0.171 * fall + 0.071 * kick + 0.106 * crack),
        top ? 0.031 * moon + 0.016 * fall - 0.035 * crack : -0.04 * moon - 0.071 * fall - 0.13 * crack,
        top ? 0.034 : 0,
      );
      p.rotation.set(
        (top ? 0.072 : -0.035) * moon,
        0.09 * fall * d,
        d * ((top ? 0.081 : -0.115) * (moon + crack) + 0.031 * kick),
      );
    }
    const y = 3.162 + 0.044 * sin(t * 2.653 + 0.431) - 0.121 * buckle + 0.083 * moon;
    const rebound = clamp(q.since - M.dropDuration, 0, 0.241);
    const bounce = 4.905 * rebound * (0.241 - rebound);
    cross.position.set(
      0.051 * cos(t * 1.418),
      mix(y, 0.286, drop) + 0.081 * snap + bounce,
      -0.334 - 0.819 * drop,
    );
    cross.rotation.set(
      -0.082 + 0.041 * sin(t * 1.672) + drop * 1.653,
      0.042 * sin(t * 1.413) - 0.261 * drop,
      0.044 * cos(t * 1.171) + 0.066 * hit * kick + 0.091 * moon * release,
      "YXZ",
    );
    cross.updateMatrix();
    for (const { d, carrier } of booms) {
      const broken = q.s ? M.released(q.s, d > 0 ? 1 : 0) : -1;
      const fold = 0.041 + 0.064 * charge + 0.071 * ease(broken / 0.346);
      carrier.rotation.set(
        0,
        -d * (0.084 + 0.057 * run) * (1 - drop),
        d * mix(-fold + 0.039 * sin(t * 2.36 + d * 0.319) + 0.09 * moon, -0.056, drop),
      );
      carrier.updateMatrix();
    }
  }
  function suspension(sling, arm, displayReach) {
    const { d, high, grip } = arm;
    const slot = (high ? 0 : 4) + (d > 0 ? 1 : 0);
    const drive = silkLine(sling, 4, silk, 0.013);
    const knot = silkLine(sling, 2, gold, 0.007);
    const cast = high ? null : silkLine(sling, 1, scarlet, 0.019);
    const inside = high ? null : silkLine(sling, 2, silk, 0.014);
    return (q) => {
      const { rig, t, drop, s, a, id, actor } = q;
      const { carrier, x, y } = rig.hooks[slot];
      const cut = s ? M.released(s, slot >> 1) : -1;
      const sever = ease(cut / 0.268);
      const slack = max(sever, drop);
      const hook = anchor(carrier, x, y, 0.059).applyMatrix4(rig.cross.matrix);
      const brace = grip.position;
      const hang = V().lerpVectors(hook, brace, mix(1, 0.366, slack));
      if (slash(cut)) {
        hang.z += 0.368 * sin(cut * PI * 3.16);
        hang.x += d * 0.317 * sin(cut * PI * 4.92);
      }
      hang.y = max(0.243, hang.y);
      const pull = max(0.0001, 1 - drop);
      drive(hook, hang, 0.047 + 0.253 * slack, 0.079 * sin(t * 4.16 + d), pull);
      knot(hook, hang, 0.009, 0.047 * cos(t * 3.14 + d), pull);
      if (!cast || !inside) return;
      const thread = id === 2 ? a.tracks.find((v) => v.side === d) : null;
      if (!thread) {
        inside(brace, brace, 0, 0, 0.0001);
        cast(brace, brace, 0, 0, 0.0001);
        return;
      }
      const growth = ease((a.prep - 0.419) / 0.381) * (1 - q.recovery) * (1 - q.collapse);
      const line = M.segment(a, thread);
      const origin = M.local(actor, line.x, line.z),
        tip = M.local(actor, line.xx, line.zz);
      const heel = V(origin.x, line.y, origin.z),
        end = V(tip.x, line.y, tip.z);
      // A cutaway on the turntable retains the moving start of the
      // cord. Its full street-length sweep is drawn in the plan view.
      if (Number.isFinite(displayReach)) {
        const k = min(1, displayReach / Math.hypot(end.x, end.z));
        end.x *= k;
        end.z *= k;
      }
      const wind = sin(a.prep * PI);
      inside(brace, heel, 0.082 * wind, 0.07 * wind * d, max(0.0001, growth));
      cast(heel, V().lerpVectors(heel, end, growth), 0, 0, max(0.0001, growth));
    };
    function slash(t) {
      return t >= 0 && t < 0.637;
    }
  }
  // A thin glaze shares the posed mask's position and normal arrays.
  // Crazing is calculated in the kiln shape so the hairlines follow
  // a moving jaw. Only reflected light moves with the camera.
  function enamel(actor) {
    const data = actor.userData.hitSurface,
      geo = new T.BufferGeometry();
    const indices = [];
    for (const p of data.parts) {
      if (p.joint.name !== "瓷面" && p.joint.name !== "瓷颌") continue;
      if (data.geom.attributes.finish.getX(p.offset / 3) !== -1) continue;
      for (let j = 0; j < p.indexCount; j++) indices.push(data.geom.index.array[p.indexStart + j]);
    }
    for (const key of ["position", "normal", "rest"]) geo.setAttribute(key, data.geom.attributes[key]);
    geo.setIndex(indices);
    const mat = new T.ShaderMaterial({
      uniforms: FrostDaylight.uniforms,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetUnits: -1,
      polygonOffsetFactor: -0.239,
      vertexShader: `
        attribute vec3 rest;
        varying vec3 screenEye, worldNormal, biscuit;
        void main(){
          vec4 world=modelMatrix*vec4(position,1.);
          screenEye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):cameraPosition-world.xyz;
          worldNormal=mat3(modelMatrix)*normal;
          biscuit=rest;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        uniform vec3 roomSky, roomSoil, roomSun, roomKey, roomRim, roomEdge;
        varying vec3 screenEye, worldNormal, biscuit;
        vec2 point(vec2 id){
          vec3 seed=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          return .13+.74*fract((seed.xx+seed.yz)*seed.zy);
        }
        float fracture(vec2 p){
          vec2 cell=floor(p);
          float near=10., next=10.;
          for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
            vec2 id=cell+vec2(float(i),float(j));
            vec2 d=id+point(id)-p;
            float w=dot(d,d);
            next=min(next,max(w,near));
            near=min(w,near);
          }
          return sqrt(next)-sqrt(near);
        }
        void main(){
          vec3 n=normalize(worldNormal), eye=normalize(screenEye);
          vec2 p=biscuit.xy*12.+biscuit.z*vec2(.76,1.41);
          p+=.09*sin(p.yx*1.93)+.024*cos(p.yx*7.91);
          float aa=max(.004,length(fwidth(p)));
          float edge=fracture(p);
          float grain=(1.-smoothstep(.029,.154,aa));
          float crack=(1.-smoothstep(.24*aa,.012+aa,edge))*grain;
          float flake=.46+.32*sin(p.x+p.y*.041)+.21*cos(p.y*1.83);
          vec3 ray=reflect(-eye,n);
          vec3 sky=mix(roomSoil,roomSky,smoothstep(-.121,.386,ray.y));
          float fresnel=pow(1.-clamp(dot(n,eye),.0,1.),3.41);
          float sun=max(0.,dot(roomSun,ray));
          float rim=max(0.,dot(roomRim,ray));
          float sparkle=pow(sun,87.)+.716*pow(rim,91.);
          vec3 reflected=roomKey*(.247*pow(sun,8.)+2.19*pow(sun,79.))
                        +roomEdge*(.17*pow(rim,9.)+1.51*pow(rim,114.));
          vec3 glaze=sky*.918+vec3(.373,.315,.28)+reflected*1.117;
          float stain=crack*(.129+.416*flake);
          vec3 tone=mix(glaze,vec3(.099,.031,.016),stain);
          gl_FragColor=vec4(tone,.214+.234*fresnel+.369*sparkle+.157*stain);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mat.onBeforeRender = FrostDaylight.sample;
    const film = new T.Mesh(geo, mat);
    film.name = "瓷釉";
    film.frustumCulled = false;
    actor.add(film);
  }
  // Light in the hanging cages is one depth-tested draw. Occlusion is
  // handled by the actual metalwork and the actor's arms, so the filaments
  // cannot glow through a shield. The amber cools as each pair is severed.
  function filaments(sling, lamps) {
    const geometry = new T.BufferGeometry();
    const points = [],
      indices = [];
    const c = lamps.map(({ slot }) => {
      points.push(-1, -1, slot, 1, -1, slot, 1, 1, slot, -1, 1, slot);
      const i = 4 * slot;
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
      return new T.Vector4();
    });
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { bulbs: { value: c } },
      vertexShader: `
        uniform vec4 bulbs[6];
        varying vec2 offset;
        varying float power;
        void main(){
          vec4 p=bulbs[int(position.z)];
          power=p.w;
          offset=position.xy;
          vec4 v=modelViewMatrix*vec4(p.xyz,1.);
          v.xy+=position.xy*vec2(.581,.641);
          v.z+=.067;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader: `
        varying vec2 offset;
        varying float power;
        void main(){
          float r2=dot(offset,offset);
          float scale=max(0.,1.-r2);
          float glow=scale*scale/(1.+5.53*r2);
          vec3 tone=mix(vec3(1.,.036,.003),vec3(1.,.379,.061),exp(-9.1*r2));
          gl_FragColor=vec4(tone,glow*power);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const flame = new T.Mesh(geometry, mat);
    flame.name = "灯晕";
    flame.frustumCulled = false;
    sling.add(flame);
    return () => {
      let lit = false;
      for (const lamp of lamps) {
        const p = lamp.lamp.position;
        c[lamp.slot].set(p.x, p.y, p.z, lamp.power);
        if (lamp.power > 0.012) lit = true;
      }
      flame.visible = lit;
    };
  }
  function create(studio = false, displayReach = Infinity) {
    const actor = new T.Group();
    actor.name = M.name;
    actor.userData.champion = true;
    const body = joint(actor, "主躯", 0, 1.671, 0.037);
    const head = joint(body, "瓷首", 0, 0.981, 0.236);
    const kit = {
      body,
      head,
      frill: ruff(body),
      ...trunk(actor, body),
      ...masque(head),
      ribbons: side.map((d) => ribbon(body, d)),
    };
    const arms = side.flatMap((d) => [limb(actor, d, true), limb(actor, d, false)]);
    const rig = rigging(actor);
    const shadow = Art.shadow(3.628, 2.59, 0.771);
    actor.add(shadow);
    const sling = new T.Group();
    sling.name = "悬丝";
    sling.userData.champion = true;
    sling.add(rig.cross);
    const lamps = rig.hooks.map((h) => lantern(sling, h.slot));
    const wires = arms.map((arm) => suspension(sling, arm, displayReach));
    const stays = side.map(() => silkLine(sling, 3, scarlet, 0.011));
    const guides = side.map(() => silkLine(sling, 3, gold, 0.009));
    const bake = Art.articulate(actor, studio, { local: true, bounds: new T.Sphere(V(0, 1.731, 0), 3.84) });
    const weights = Art.articulate(sling, studio, { local: true, bounds: new T.Sphere(V(0, 1.76, 0), 35) });
    // A cage or blade of silk can be a whole street away. Clicking
    // the pavement beneath one should dodge it, not charge its owner.
    // Keep its real cast shadow without adding it to combat picking.
    sling.userData.hitSurface.draw.raycast = () => {};
    actor.add(sling);
    enamel(actor);
    const lampsLit = filaments(sling, lamps);
    actor.userData.marionette = { ...kit, arms, rig, sling, lamps };
    actor.userData.covering = (spot, q) => covering(actor, spot, q);
    const data = actor.userData.hitSurface,
      restore = data.repose;
    data.repose = (coating) => {
      restore(coating);
      sling.userData.hitSurface.repose();
    };
    let last = null;
    actor.userData.pose = (e, time = 0) => {
      const live = M.read(e);
      if (live && live.phase !== "dead") last = { ...live };
      const s = live && live.phase !== "dead" ? live : e.fall || e.hp === 0 ? last : null;
      const t = (s?.clock ?? time) + (e.fall || 0);
      const m = Art.motion.sample(actor, e, 1.31);
      const { fall, collapse } = m;
      const a = s?.action;
      const after = s?.phase === "recover" ? s.age : 0;
      const recovery = ease(after / (s?.reason === "rest" ? 0.749 : 0.423));
      const prep = (a?.prep || 0) * (1 - recovery) * (1 - collapse);
      const graze = s?.graze,
        elapsed = t - (graze?.clock || 0);
      const kick = graze ? clamp(graze.force, 0.64, 1.73) * sin(elapsed * 18.413) * exp(-elapsed * 7.421) : 0;
      const hit = graze?.side || 1;
      const since = s?.count === 3 ? t - max(...s.cutAt) : -1;
      const fallTime = clamp(since, 0, M.dropDuration);
      const launch = 2.876 / M.dropDuration - 4.905 * M.dropDuration;
      const drop = max(fall, (fallTime * (launch + 4.905 * fallTime)) / 2.876);
      const loss = [0, 1, 2].map((i) => (s ? ease(M.released(s, i) / 0.321) : 0));
      const flatten = ease(since / 0.641);
      const buckle = max(Art.motion.stagger(e), (s?.stumble || 0) * ease((s?.age || 0) / 0.142)) * (1 - fall);
      const run = clamp(s?.pace || 0) * (1 - fall);
      // The watchman can dodge around the puppet as it picks a target.
      // Finish facing him by the first exposed frame, even after a U-turn.
      const settle = a?.id === 2 ? M.spindle.from : 0.353;
      const correction = (a?.turn || 0) * (1 - ease((a?.prep || 0) / settle)) * (1 - recovery);
      actor.position.set(e.x || 0, -m.sink * 2.41, e.z || 0);
      actor.rotation.y = (e.angle || 0) + correction;
      const q = {
        s,
        a,
        id: a?.id ?? -1,
        t,
        since,
        loss,
        prep,
        after,
        recovery,
        rig,
        kick,
        hit,
        run,
        drop,
        flatten,
        buckle,
        m,
        fall,
        collapse,
        charge: ease(prep),
        actor: { x: actor.position.x, z: actor.position.z, angle: actor.rotation.y },
      };
      animateTrunk(kit, q);
      animateFrame(q);
      for (const arm of arms) {
        if (arm.high) scissorPose(arm, q);
        else spindlePose(arm, q);
        aimArm(arm, body, fall);
      }
      const shade = ease((since - 2.491) / 0.526);
      sling.position.y = -shade * 2.571;
      sling.visible = shade < 1;
      if (sling.visible) {
        for (const lamp of lamps) hanging(lamp, rig.hooks[lamp.slot], q);
        lampsLit();
        for (const move of wires) move(q);
        for (const [j, d] of side.entries()) {
          const top = anchor(rig.cross, d * 0.147, 0.39, 0.043);
          const base = anchor(rig.halo, d * 0.732, 0.711, 0.062);
          stays[j](top, base, 0.014, 0.018 * d, max(0.0001, 1 - drop));
          const pin = anchor(head, d * 0.231, 0.416, 0.105).applyMatrix4(body.matrix);
          guides[j](top, pin, 0.027, 0.018 * d, max(0.0001, 1 - drop));
        }
      }
      shadow.material.opacity = (0.737 + 0.059 * buckle) * (1 - m.sink);
      Art.plates.pose(actor, e);
      bake();
      if (sling.visible) weights();
    };
    actor.userData.pose({ x: 0, z: 0, angle: 0, hp: 1, max: 1 });
    return actor;
  }
  return { create };
})();
