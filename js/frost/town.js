"use strict";
// Buildings share a kit of fittings, but each trade has its own massing, silhouette and street front.
Object.assign(
  Art,
  (() => {
    const { T, pi, tau, Form, lit, alloy, tile, leaf, texture, roofs } = Art;
    const block = tile(2, 0xb5aca7),
      ashlar = tile(2, 0xe1d5c5),
      granite = tile(4, 0xaca59e),
      cut = tile(4, 0xe1d1b6),
      cream = tile(1, 0xf2ddd0),
      post = tile(0, 0x77564a),
      oak = tile(0, 0xb08a72),
      pine = tile(0, 0xffe1bc),
      char = tile(0, 0x493432),
      iron = alloy(0x35323c),
      trim = alloy(0xd0a15d),
      bronze = alloy(0x866040),
      dark = 0x170f15,
      linen = 0xead19e,
      crimson = 0x9f1f28;
    const red = tile(2, 0xd88258),
      glass = lit(0xffab50),
      ember = lit(0xff7623);
    const canvas = (color) => Art.patina?.canvas(color) ?? color;
    function slate(c, town = true) {
      const i = roofs.indexOf(c);
      const dye = town ? [0xe5855e, 0x7997af, 0x66ac9f, 0xb17e99] : [0xff8147, 0x72a1c6, 0x51ccba, 0xcc7caa];
      return tile(3, dye[i] ?? 0x9dabbc, [1.42, 1.13, 1.22, 1.32][i] ?? 1);
    }
    function barrel(f, x, z, y = 0, r = 0.37) {
      f.turn(
        oak,
        x,
        y,
        z,
        [
          [0, 0.82 * r],
          [0.1, 0.96 * r],
          [0.43, r * 1.06],
          [0.86, r * 0.91],
          [0.89, r * 0.87],
          [0.89, 0],
        ],
        1,
        12,
      );
      for (const a of [0.08, 0.217, 0.691, 0.827]) {
        const w = r * (a === 0.08 || a === 0.827 ? 2.01 : 2.125);
        f.rod(iron, x, a + y, z, w, 0.054, w);
      }
      f.rod(pine, x, y + 0.891, z, r * 1.66, 0.022, r * 1.66);
      f.rod(iron, x + 0.13, y + 0.913, z, 0.071, 0.026, 0.071);
    }
    // Small fruit needs a continuous skin more than extra polygons. Both
    // the stall and the handcart use these three rings, so their cargo
    // agrees from the square to the quay without another texture or draw.
    const orchard = [
      [0xa33322, 0xbe4b26, 0x8a2124],
      [0xdfa942, 0xb87929, 0xbf902f],
      [0x86984b, 0x789449, 0xabb35d],
      [0x732d52, 0x754461, 0x572c41],
      [0xbb682d, 0xe2a657, 0xc17430],
    ];
    function harvest(f, x, y, z, kind, seed, size) {
      const pear = kind === 1,
        loaf = kind === 4;
      const r = size * (0.943 + 0.092 * Math.cos(seed * 6.83)),
        rx = r * (loaf ? 1.2 : 1),
        rz = r * (loaf ? 0.821 : 1),
        ry = r * (loaf ? 0.68 : pear ? 1.148 : 0.95);
      const phase = seed * 2.843;
      const n = 6,
        surface = f.start(orchard[kind][seed % 3]);
      const p = new T.Vector3(),
        normal = new T.Vector3();
      const vertex = (a, h, width, vertical, tint) => {
        const sa = Math.sin(a),
          ca = Math.cos(a);
        p.set(x + sa * rx * width, y + ry * h, z + ca * rz * width);
        normal.set((sa * width) / rx, vertical / ry, (ca * width) / rz).normalize();
        f.vertex(surface, p, normal, 0, 0, tint);
      };
      const base = surface.p.length / 3;
      vertex(0, -0.913, 0, -1, 0.472);
      const rings = pear
        ? [
            [-0.618, 0.822, -0.632, 0.676],
            [-0.147, 1, 0.124, 1.076],
            [0.524, 0.564, 0.661, 1.186],
          ]
        : [
            [-0.651, 0.739, -0.737, 0.607],
            [-0.072, 1, 0.003, 1.024],
            [0.651, 0.746, 0.707, 1.162],
          ];
      for (let row = 0; row < rings.length; row++) {
        const [h, width, ny, tone] = rings[row];
        for (let k = 0; k < n; k++) {
          const a = phase + (k * tau) / n;
          vertex(a, h, width, ny, tone + 0.163 * Math.sin(a + 0.63 * seed));
          const j = base + row * n + 1 + k,
            next = j + 1 - (k === n - 1 ? n : 0);
          if (!row) surface.idx.push(base, next, j);
          else surface.idx.push(j - n, next - n, j, next - n, next, j);
        }
      }
      const top = surface.p.length / 3;
      vertex(0, loaf ? 0.964 : 0.851, 0, 1, loaf ? 1.41 : 0.923);
      for (let k = 0; k < n; k++) {
        const j = top - n + k;
        surface.idx.push(j, k === n - 1 ? top - n : j + 1, top);
      }
      if (loaf) {
        for (const side of [-1, 1]) {
          const u = x + rx * 0.28 * side;
          f.face(0xe2b66f, [
            [u - rx * 0.171, y + ry * 0.761, z + rz * 0.491],
            [u + rx * 0.063, y + ry * 0.977, z],
            [u + rx * 0.194, y + ry * 0.776, z - rz * 0.476],
            [u - rx * 0.052, y + ry * 0.977, z],
          ]);
        }
        return;
      }
      const tip = [x + 0.17 * r * Math.sin(phase), y + ry * 1.334, z + 0.17 * r * Math.cos(phase)];
      f.face(0x4a2d15, [[x - r * 0.051, y + ry * 0.789, z], [x + r * 0.061, y + ry * 0.789, z], tip]);
      if (seed % 3 === 1) return;
      const c = seed % 2 ? 0x56652c : 0x486029;
      const leaf = (v, u, h) => [
        x + r * (v * Math.sin(phase) - u * Math.cos(phase)),
        y + ry * h,
        z + r * (v * Math.cos(phase) + u * Math.sin(phase)),
      ];
      const end = leaf(0.954, 0, 0.918);
      for (const d of [-1, 1]) f.face(d < 0 ? c : 0x77843c, [tip, leaf(0.486, d * 0.267, 1.071), end]);
    }
    function crate(f, x, z, y = 0, w = 0.78) {
      const h = w * 0.49;
      f.box(oak, x, y + h, z, w, w, w);
      for (const d of [-1, 1]) {
        f.box(pine, x, y + h + d * 0.41 * w, z, w + 0.04, w * 0.12, w + 0.044);
        f.box(post, x + d * w * 0.43, y + h, z, w * 0.116, w, w + 0.051);
      }
      f.box(pine, x, y + h, z + w * 0.52, w * 1.12, w * 0.107, 0.045, 0, 0, 0.78);
    }
    function lantern(f, x, z, y, tint = 0, arm = null) {
      // Fluted cast iron between two bronze shoes. The flutes and braces
      // sit inside the old shaft's footprint and replace solid capped rings.
      const ferrule = (a, r, s) => {
        f.turn(
          bronze,
          x,
          a,
          z,
          [
            [-0.042, r * 0.754],
            [-0.012, r],
            [0.017, r * s],
            [0.044, r * 0.751],
          ],
          1,
          6,
        );
      };
      f.turn(
        iron,
        x,
        0,
        z,
        [
          [0, 0.245],
          [0.091, 0.241],
          [0.147, 0.186],
          [0.189, 0.141],
          [0.366, 0.115],
          [0.413, 0.156],
          [0.477, 0.09],
          [0.531, 0.067],
        ],
        1,
        8,
      );
      const pillar = (angle, r, h, at) => [
        (at?.x ?? x) + Math.sin(angle) * r, h, (at?.z ?? z) + Math.cos(angle) * r,
      ];
      for (let k = 0; k < 6; k++) {
        const a = (k * tau) / 6;
        for (const d of [-1, 1]) {
          const b = a + (d * tau) / 12;
          // Alternate raised and recessed planes instead of a smooth tube.
          f.face(
            iron,
            [
              pillar(a, 0.061, 0.459),
              pillar(b, 0.047, 0.459),
              pillar(b, 0.037, y - 0.212),
              pillar(a, 0.054, y - 0.212),
            ],
            undefined,
            [0.684, 0.376, 0.929, 1.198],
          );
          f.face(
            bronze,
            [
              pillar(a, 0.052, y - 0.346, arm),
              pillar(a, 0.176, y - 0.073, arm),
              pillar(a + 0.116 * d, 0.088, y - 0.132, arm),
            ],
            undefined,
            [0.274, 1, 0.461],
          );
          f.face(
            iron,
            [pillar(a, 0.206, 0.136), pillar(a + d * 0.123, 0.113, 0.229), pillar(a, 0.146, 0.396)],
            undefined,
            [1, 0.375, 0.871],
          );
        }
      }
      f.turn(
        iron,
        arm?.x ?? x,
        y,
        arm?.z ?? z,
        [
          [-0.272, 0.048],
          [-0.16, 0.098],
          [0, 0.214],
        ],
        1,
        8,
      );
      ferrule(0.144, 0.203, 0.95);
      ferrule(0.414, 0.161, 1.09);
      f.turn(
        bronze,
        x,
        0.626,
        z,
        [
          [-0.039, 0.054],
          [-0.024, 0.083],
          [0.024, 0.078],
          [0.037, 0.054],
        ],
        1,
        6,
      );
      // Reach over the planting bed without moving the shoe or the
      // mounting point for the chain of residents' lanterns.
      if (arm) {
        const point = (t, h) => [x + (arm.x - x) * t, y + h, z + (arm.z - z) * t];
        const bend = (t, h, r) => [...point(t, h), r];
        f.sweep(iron, [
          bend(0, -1.316, 0.067), bend(0.091, -1.119, 0.061), bend(0.28, -1.007, 0.054),
          bend(0.684, -0.929, 0.049), bend(0.89, -0.824, 0.047), bend(0.987, -0.666, 0.048),
          bend(1, -0.386, 0.056), bend(1, -0.225, 0.066),
        ]);
        f.sweep(bronze, [
          bend(0, -0.646, 0.043), bend(0.24, -0.509, 0.036), bend(0.513, -0.463, 0.028),
          bend(0.758, -0.509, 0.032), bend(1, -0.646, 0.041),
        ], 6);
        f.beam(trim, point(0.507, -0.975), point(0.507, -0.464), 0.024);
        f.rock(trim, ...point(0.507, -0.703), 0.142, 0.198, 0.142);
        ferrule(y - 0.226, 0.106, 0.908);
        f.tip(trim, x, y - 0.112, z, 0.136, 0.211, 0.136);
        x = arm.x;
        z = arm.z;
        ferrule(y - 0.644, 0.087, 0.96);
      }
      ferrule(y - 0.199, 0.119, 0.875);
      f.turn(
        trim,
        x,
        y,
        z,
        [
          [-0.07, 0.169],
          [-0.038, 0.215],
          [0.004, 0.166],
        ],
        1,
        8,
      );
      lamp(f, x, y + 0.248, z, 0.96, tint);
    }
    function lamp(f, x, y, z, s = 1, tint = 0) {
      const light = lit(tint || 0xffd278);
      const point = (a, h, r) => [x + s * r * Math.sin(a), y + h * s, z + s * r * Math.cos(a)];
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6,
          b = ((i + 1) * tau) / 6;
        const p = point(a, 0.029, 0.144),
          q = point(b, 0.029, 0.144);
        // Amber chills to brown at the oil cup and under the smoke hood.
        f.face(
          light,
          [point(a, -0.202, 0.119), point(b, -0.202, 0.119), q, p],
          [
            [0, 0],
            [1, 0],
            [1, 0.61],
            [0, 0.61],
          ],
          [0.504, 0.451, 1.047, 1.393],
        );
        f.face(
          light,
          [p, q, point(b, 0.169, 0.15), point(a, 0.169, 0.15)],
          [
            [0, 0.61],
            [1, 0.61],
            [1, 1],
            [0, 1],
          ],
          [1.393, 1.047, 0.611, 0.394],
        );
        const frame = (angle, r, h, u) => [
          x + s * (r * Math.sin(angle) + u * Math.cos(angle)),
          y + s * h,
          z + s * (r * Math.cos(angle) - u * Math.sin(angle)),
        ];
        // A bent strap has two visible faces even in profile.
        for (const d of [-1, 1])
          f.face(iron, [
            frame(a, 0.134, -0.215, 0),
            frame(a, 0.118, -0.215, 0.013 * d),
            frame(a, 0.151, 0.167, 0.013 * d),
            frame(a, 0.174, 0.167, 0),
          ]);
      }
      const crown = (paint, rows, n = 8) =>
        f.turn(
          paint,
          x,
          y,
          z,
          rows.map(([h, r]) => [h * s, r * s]),
          1,
          n,
        );
      crown(iron, [
        [-0.297, 0.062],
        [-0.206, 0.177],
        [-0.185, 0],
      ]);
      crown(iron, [
        [0.154, 0],
        [0.165, 0.24],
        [0.216, 0.24],
        [0.307, 0.118],
        [0.35, 0.07],
        [0.392, 0.043],
      ]);
      f.rod(bronze, x, y + 0.188 * s, z, 0.475 * s, 0.031 * s, 0.475 * s);
      crown(
        trim,
        [
          [0.356, 0.042],
          [0.398, 0.079],
          [0.491, 0],
        ],
        6,
      );

      f.glow(x, y, z + 0.161 * s, tint || 0xff8a2d, 2.95 * s, 0.89).userData.isLamp = true;
      // A small pool of light on cobbles near the lamp. Keep it inside the
      // quay so it never floats on the water or crosses a hull.
      if (Math.abs(x) < 18.2 && Math.abs(z) < 20) {
        const r = 2.76 * s;
        f.face({ material: Art.spill, tint: tint || 0xff782c }, [
          [x - r, 0.045, z + r],
          [x + r, 0.045, z + r],
          [x + r, 0.045, z - r],
          [x - r, 0.045, z - r],
        ]);
      }
    }
    function flag(f, x, z, y, h = 1.98, foot = 0) {
      const top = y - 0.3;
      f.turn(
        iron,
        x,
        0,
        z,
        [
          [foot, 0.0335],
          [y, 0.0335],
        ],
        1,
        12,
      );
      f.turn(
        bronze,
        x,
        y,
        z,
        [
          [-0.206, 0.043],
          [-0.119, 0.069],
          [-0.084, 0.034],
        ],
        1,
        6,
      );
      f.box(bronze, x, y - 0.267, z, 1.26, 0.07, 0.068);
      // A halyard and a folded spear point keep the old harbour silhouette.
      const point = [x, y + 0.259, z],
        heel = [x, y - 0.092, z];
      const a1 = [x, y + 0.042, z + 0.068],
        a2 = [x, y + 0.042, z - 0.068];
      const silk = canvas(0x942533);
      const ripple = (u, v) => 0.028 * Math.sin(8.17 * u + 0.53 * v) + 0.019 * Math.cos(13.39 * u - 0.72 * v);
      const seam = (u, v, face = 0) => [
        x + 0.483 * u,
        top - h * v * (1 - 0.15 * Math.abs(u)),
        z +
          0.118 -
          0.055 * Math.abs(u) +
          (1 - 0.84 * u * u) * (0.026 + 0.412 * Math.sin(pi * v)) * (ripple(u, v) + 0.031) +
          face,
      ];
      for (const d of [-1, 1]) {
        const peak = [x + 0.092 * d, y + 0.034, z];
        f.face(iron, [peak, a2, point]);
        f.face(bronze, [peak, a2, heel]);
        f.face(trim, [peak, a1, point]);
        f.face(bronze, [peak, a1, heel]);
        f.rock(trim, x + 0.63 * d, y - 0.267, z, 0.116, 0.114, 0.116);
        // Each gore has the same continuous fall but its own worn fold.
        // Keep the selvedge stitched to the silhouette through each ripple.
        for (let j = 0; j < 5; j++) {
          const left = d * j * 0.2,
            right = d * (j + 1) * 0.2;
          for (const [start, end] of [
            [0, 0.32],
            [0.32, 0.657],
            [0.657, 1],
          ]) {
            const u0 = j % 2,
              u1 = 1 - u0;
            f.face(
              silk,
              [seam(left, end), seam(right, end), seam(right, start), seam(left, start)],
              [
                [u0, 1 - end],
                [u1, 1 - end],
                [u1, 1 - start],
                [u0, 1 - start],
              ],
              [0.938 + 0.086 * d, 0.781 + 0.175 * d, 1.024 + 0.145 * d, 0.948 - 0.061 * d],
            );
          }
        }
        // Rigid piping along the hem and the fore-edge also preserves the
        // old standing clearance as these banners hang at eye height.
        const a = x + 0.483 * d;
        f.beam(bronze, [x, top - h, z + 0.14], [a, top - h * 0.85, z + 0.08], 0.036);
        f.beam(bronze, [a, top - h * 0.85, z + 0.08], [a, top, z + 0.08], 0.025);
        const u = 0.299 * d;
        f.beam(iron, [x + u, top - 0.111, z + 0.061], [x + u, top + 0.032, z + 0.061], 0.083, 0.118);
        f.face(trim, [
          [x + u - 0.027, top - 0.111, z + 0.121],
          [x + u + 0.027, top - 0.111, z + 0.121],
          [x + u + 0.027, top + 0.029, z + 0.121],
          [x + u - 0.027, top + 0.029, z + 0.121],
        ]);
        // Tapered gold couching around a bronze lodestone. The diamonds
        // are facets of a low relief, with a dark recess behind the tips.
        const p = (u, v, r = 0.172) => [x + d * u * 0.942, top - (0.456 + 0.853 * (v - 0.456)) * h, z + r];
        const front = [p(0, 0.231), p(0.279, 0.465), p(0, 0.685)];
        for (let edge = 0; edge < 2; edge++) {
          const u = edge ? 0.544 * d : 0,
            v = edge ? 0 : 0.544 * d;
          const b0 = seam(u, edge ? 0.503 : 0.264, 0.002),
            b1 = seam(v, edge ? 0.651 : 0.503, 0.002);
          f.face(bronze, [b0, b1, front[edge + 1], front[edge]]);
        }
        f.face(bronze, [p(0, 0.231, 0.163), p(0.26, 0.465, 0.163), p(0, 0.685, 0.163)]);
        f.face(trim, [p(0, 0.231), p(0.279, 0.465), p(0.226, 0.448, 0.183), p(0, 0.304, 0.182)]);
        f.face(trim, [p(0.279, 0.465), p(0, 0.685), p(0, 0.61, 0.182), p(0.226, 0.448, 0.183)]);
        f.face(iron, [p(0, 0.295, 0.179), p(0.239, 0.466, 0.175), p(0, 0.622, 0.173)]);
        f.face(trim, [p(0, 0.215, 0.18), p(0.061, 0.462, 0.188), p(0, 0.46, 0.199)]);
        f.face(trim, [p(0, 0.742, 0.18), p(0.061, 0.462, 0.188), p(0, 0.46, 0.199)]);
        f.face(bronze, [p(0.33, 0.462, 0.17), p(0.052, 0.433, 0.189), p(0.052, 0.489, 0.189)]);
        f.face(trim, [p(0.291, 0.464, 0.172), p(0.052, 0.446, 0.19), p(0.052, 0.474, 0.19)]);
      }
    }
    function tower(f, x, z, y, c, scale = 1, blue = false, port = false) {
      const r = 0.811 * scale;
      const works = port || f.quarter ? Art.quarterwork : null;
      f.turn(
        block,
        x,
        0,
        z,
        [
          [0, r * 1.08],
          [0.413, r * 1.09],
          [0.57, r],
        ],
        1,
        12,
      );
      const rows = Math.ceil((y - 0.57) / 2);
      if (works && port) works.drum(f, x, y, z, r);
      else for (let j = 0; j < rows; j++) {
        const step = (y - 0.57) / rows;
        f.turn(
          block,
          x,
          0.57 + step * j,
          z,
          [
            [0, r],
            [step, r],
          ],
          1,
          12,
        );
      }
      f.turn(
        block,
        x,
        y,
        z,
        [
          [-0.51, r],
          [-0.29, r * 1.11],
          [0, 1.11 * r],
        ],
        1,
        12,
      );
      for (const a of [0.29, y - 1.66, y - 0.265, y - 0.088])
        f.rod(a === 0.29 ? granite : cut, x, a, z, 2.32 * r, 0.116, 2.32 * r);
      if (works && y > 3.91 && scale > 0.84) works.watch(f, x, y, z, r, blue, port);
      else for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8,
          dx = Math.sin(a) * r,
          dz = Math.cos(a) * r;
        f.box(char, x + dx * 0.98, y - 0.936, z + dz * 0.98, 0.31 * scale, 0.849, 0.101, 0, a);
        f.box(
          blue ? lit(0x69e7f5) : glass,
          x + dx * 1.043,
          y - 0.956,
          z + dz * 1.043,
          0.185 * scale,
          0.75,
          0.041,
          0,
          a,
        );
        f.box(dark, x + dx * 1.09, y - 0.917, z + dz * 1.09, 0.222 * scale, 0.048, 0.041, 0, a);
        f.box(cut, x + dx * 1.055, y - 0.481, z + dz * 1.055, 0.44 * scale, 0.112, 0.198, 0, a);
        f.box(oak, x + dx * 1.131, y - 0.059, z + dz * 1.131, 0.137, 0.344, 0.162, 0, a);
      }
      // Swept conical roof with flared skirts and copper ribs.
      // Distant towers outside the city keep their own atlas finish.
      const sh = slate(c, !!f.quayPennants),
        h = 2.35 * scale;
      if (f.roofline && x === 0 && z === 0) return f.spire(y, z, 1.51 * r, h, c);
      if (x < 0 && f.roofTrade != null &&
        Art.guildRoof?.turret(f, x, y, z, r, c)) return;
      f.turn(
        sh,
        x,
        y,
        z,
        [
          [0, 1.51 * r],
          [0.23 * h, 1.02 * r],
          [0.62 * h, 0.496 * r],
          [h, 0.044 * r],
        ],
        1,
        16,
      );
      for (const [u, k] of [
        [0.016, 1.514],
        [0.23, 1.032],
        [0.62, 0.506],
      ])
        f.rod(u < 0.02 ? bronze : iron, x, y + u * h, z, 2 * r * k, 0.055, 2 * r * k);
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8,
          dx = Math.sin(a) * r,
          dz = Math.cos(a) * r;
        f.sweep(
          bronze,
          [
            [x + dx * 1.52, y + 0.01, z + dz * 1.52, 0.024],
            [x + dx * 1.032, y + h * 0.23, z + dz * 1.032, 0.021],
            [x + dx * 0.511, y + h * 0.62, z + dz * 0.511, 0.02],
            [x, y + h, z, 0.017],
          ],
          4,
        );
      }
      f.rod(iron, x, y + h + 0.291, z, 0.068, 0.945, 0.068);
      f.rock(trim, x, y + h - 0.07, z, 0.231, 0.327, 0.231);
      f.tip(trim, x, y + h + 0.829, z, 0.112, 0.322, 0.112);
      if (f.quayPennants) {
        // Wind from the seaward gate curls the lighter end up past the
        // heavier sewn edge. A fork breaks the tail against the skyline.
        const wind = 0.241 * Math.sin(0.47 * x + 0.183 * z);
        const start = works?.offset(f, block);
        const point = (u, v) => {
          const wave = Math.sin(pi * u);
          const notch = u === 1 && v === 0.5 ? 0.158 : 0;
          return [
            x + u * (0.949 - 0.068 * v) - notch,
            y + h + 0.239 + 0.081 * u + v * (0.431 - 0.168 * u) + 0.036 * wave * Math.sin(6.17 * u + wind),
            z - u * (0.183 + 0.051 * v) + 0.048 * wave * Math.sin(12.83 * u + 1.71 * v + wind),
          ];
        };
        for (let i = 0; i < 7; i++) {
          const a = i / 7,
            b = (i + 1) / 7;
          const cloth = canvas(i === 1 ? 0xcd9e62 : 0x942936);
          for (const v of [0, 0.5])
            f.face(
              cloth,
              [point(a, v), point(b, v), point(b, v + 0.5), point(a, v + 0.5)],
              [
                [a, v],
                [b, v],
                [b, v + 0.5],
                [a, v + 0.5],
              ],
              [0.73 + v * 0.27, 0.79 + v * 0.27, 1.073, 0.971],
            );
        }
        works?.mark(f, true, start, x, z);
        return;
      }
      f.face(crimson, [
        [x, y + h + 0.239, z],
        [x + 0.949, y + h + 0.32, z - 0.183],
        [x + 0.881, y + h + 0.583, z - 0.234],
        [x, y + h + 0.67, z],
      ]);
    }
    function pane(f, x, y, z, w = 0.712, h = 1.014, blue = false, shutter = false, alcove = false) {
      if (f.lights && !alcove) return f.window(x, y, z, w, h, shutter);
      const col = blue ? 0x98bec6 : 0xffbb6b;
      f.box(char, x, y, z, w + 0.17, h + 0.15, 0.155);
      f.box(lit(col), x, y, z + 0.081, w, h, 0.042);
      for (const d of [-1, 1]) {
        f.box(oak, x + d * w * 0.5, y, z + 0.116, 0.062, h + 0.1, 0.062);
        f.box(post, x, y + d * h * 0.5, z + 0.132, w + 0.18, 0.076, 0.075);
        if (!f.quarter) f.box(iron, x, y + d * 0.183 * h, z + 0.116, w, 0.036, 0.034);
        if (shutter) {
          const u = x + d * w * 0.806;
          f.box(oak, u, y, z + 0.055, w * 0.405, h, 0.056);
          for (const m of [-1, 1]) f.box(iron, u, y + m * 0.307 * h, z + 0.109, w * 0.42, 0.054, 0.044);
        }
      }
      f.box(post, x, y, z + 0.142, 0.057, h, 0.062);
      if (f.quarter) Art.quarterwork.casement(f, x, y, z, w, h, shutter);
      f.box(cut, x, y - h * 0.5 - 0.08, z + 0.09, w + 0.313, 0.12, 0.31);
      f.glow(x, y, z + 0.25, col, 1.67 * w, 0.43);
    }
    function aperture(f, x, y, z, r) {
      if (f.quarter) return Art.quarterwork.rose(f, x, y, z, r);
      f.rod(char, x, y, z, r * 2.21, 0.11, r * 2.21, pi / 2);
      f.rod(glass, x, y, z + 0.06, r * 1.89, 0.071, r * 1.89, pi / 2);
      f.hoop(bronze, x, y, z + 0.106, r, 0.041, 0, 0, 0, 18);
      for (let j = 0; j < 4; j++) f.box(iron, x, y, z + 0.119, r * 1.9, 0.039, 0.037, 0, 0, (j * pi) / 4);
      f.rock(trim, x, y, z + 0.144, r * 0.43, r * 0.43, 0.108);
      f.glow(x, y, z + 0.169, 0xffae5f, 1.44, 0.5);
    }
    function arch(f, x, y, z, r, thickness, depth, c, n = 13) {
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.5) * pi) / n - pi * 0.5;
        const k = r + thickness * 0.5;
        f.box(
          j === (n - 1) / 2 ? cut : c,
          x + Math.sin(a) * k,
          y + Math.cos(a) * k,
          z,
          ((pi * k) / n) * 0.963,
          thickness * (j === (n - 1) / 2 ? 1.37 : 1),
          depth,
          0,
          0,
          -a,
        );
      }
    }
    function door(f, x, z, r = 0.577) {
      const a = 1.418;
      f.rod(post, x, a, z, 2 * r, 0.166, 2 * r, pi / 2);
      f.box(char, x, 0.778, z, r * 2, 0.778 * 2, 0.166);
      for (let i = -3; i <= 3; i++) {
        const u = i * r * 0.272,
          h = a + Math.sqrt(r * r - u * u);
        f.box(i % 2 ? oak : post, x + u, h / 2, z + 0.107, r * 0.242, h, 0.103);
      }
      arch(f, x, a, z + 0.104, r, 0.187, 0.313, granite);
      for (const d of [-1, 1]) {
        for (let i = 0; i < 5; i++)
          f.box(
            i % 2 ? cut : granite,
            x + d * (r + 0.099),
            (a * (i + 0.5)) / 5,
            z + 0.116,
            0.202,
            a / 5 - 0.013,
            0.316,
          );
        f.box(iron, x, 1.032 + 0.414 * d, z + 0.166, 1.92 * r, 0.078, 0.046);
        for (let i = -2; i <= 2; i++)
          f.rock(bronze, x + i * r * 0.369, 1.032 + 0.414 * d, z + 0.202, 0.047, 0.047, 0.044);
      }
      f.hoop(trim, x + r * 0.43, 1.073, z + 0.239, 0.074, 0.02, 0, 0, 0, 12);
      f.rod(bronze, x + r * 0.43, 1.129, z + 0.224, 0.088, 0.132, 0.088, pi / 2);
      if (f.quarter) Art.quarterwork.transom(f, x, z, r);
      for (let i = 0; i < 3; i++)
        f.box(
          i % 2 ? granite : cut,
          x,
          0.07 + i * 0.119,
          z + 0.728 - i * 0.199,
          1.97 - i * 0.135,
          0.14,
          1.182 - i * 0.114,
        );
    }
    function awning(f, x, y, z, w, primary, anchors) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = x - w * 0.5 + (w * i) / n,
          b = x - w * 0.5 + (w * (i + 1)) / n;
        const col = canvas(i === 2 || i === 6 ? linen : primary);
        f.face(col, [
          [a, y - 0.439, z + 0.996],
          [b, y - 0.439, z + 0.996],
          [b, y - 0.267, z + 0.549],
          [a, y - 0.267, z + 0.549],
        ]);
        f.face(col, [
          [a, y - 0.267, z + 0.549],
          [b, y - 0.267, z + 0.549],
          [b, y, z],
          [a, y, z],
        ]);
        f.face(col, [
          [a, y - 0.439, z + 0.996],
          [b, y - 0.439, z + 0.996],
          [b, y - 0.611, z + 0.996],
          [a, y - 0.611, z + 0.996],
        ]);
        f.face(col, [
          [a, y - 0.611, z + 0.996],
          [b, y - 0.611, z + 0.996],
          [(a + b) / 2, y - 0.709, z + 0.996],
        ]);
      }
      if (anchors) f.box(oak, x, y - 0.494, z + 0.948, w - 0.061, 0.068, 0.074);
      for (const d of [-1, 1]) {
        const anchor = anchors?.[d < 0 ? 0 : 1];
        const u = anchor ? anchor[0] : x + d * (w * 0.5 - 0.069);
        const back = anchor ? anchor[1] : z;
        const tip = anchor?.[2] ?? u;
        if (anchor) f.box(iron, u, y - 1.029, back + 0.024, 0.118, 0.156, 0.057);
        f.beam(oak, [u, y - 1.03, back], [tip, y - 0.49, z + 0.973], 0.077);
        f.box(iron, tip, y - 0.444, z + 0.99, 0.084, 0.114, 0.162);
      }
    }
    function gable(f, y, w, d, rise, c, walls) {
      const sh = slate(c),
        e = w + 0.426,
        z = d + 0.407;
      for (const side of [-1, 1]) {
        const a = side * d;
        f.face(
          walls,
          [
            [-w, y - 0.01, a],
            [w, y - 0.01, a],
            [0, y + rise - 0.08, a],
          ],
          [
            [0, 0],
            [1, 0],
            [0.5, 1],
          ],
        );
        f.box(oak, 0, y + rise * 0.432, a + side * 0.036, 0.126, rise * 0.926, 0.132);
        for (const sign of [-1, 1]) {
          f.beam(
            oak,
            [w * sign, y - 0.027, a + side * 0.032],
            [0, y + rise - 0.04, a + side * 0.032],
            0.129,
            0.15,
          );
          f.beam(
            post,
            [1.28 * sign, y, a + side * 0.093],
            [0.16 * sign, y + rise * 0.531, a + side * 0.093],
            0.102,
          );
          f.box(oak, 0.72 * sign, y + rise * 0.281, a + side * 0.064, 0.085, rise * 0.604, 0.101);
        }
      }
      if (f.gableWindow) f.gableWindow(y, d);
      else aperture(f, 0, y + 0.667, d + 0.127, 0.34);
      for (const k of [-1, 1]) {
        const top = [0, y + rise + 0.093],
          mid = [w * 0.71 * k, y + rise * 0.29 + 0.01],
          bottom = [e * k, y - 0.185];
        for (const [a, b, v, t] of [
          [bottom, mid, 0, 0.31],
          [mid, top, 0.31, 1],
        ]) {
          f.face(
            sh,
            [
              [a[0], a[1], -z],
              [a[0], a[1], z],
              [b[0], b[1], z],
              [b[0], b[1], -z],
            ],
            [
              [0, v],
              [1, v],
              [1, t],
              [0, t],
            ],
            [0.86, 0.86, 1, 1],
          );
          for (const s of [-1, 1]) {
            const u = s * z;
            f.beam(post, [a[0], a[1] - 0.052, u], [b[0], b[1] - 0.052, u], 0.202, 0.185);
            f.beam(
              bronze,
              [a[0], a[1] + 0.058, u + s * 0.102],
              [b[0], b[1] + 0.058, u + s * 0.102],
              0.049,
              0.048,
            );
          }
        }
        for (let j = 0; j < 10; j++) {
          f.box(post, k * (w + 0.13), y - 0.211, (j - 4.5) * z * 0.197, 0.496, 0.159, 0.11, 0, 0, -k * 0.29);
        }
        f.box(char, k * e, y - 0.215, 0, 0.137, 0.138, 2 * z + 0.142);
        f.box(bronze, k * e, y - 0.139, 0, 0.061, 0.052, 2 * z + 0.18);
      }
      f.ridge?.(y, e, z, rise, c, walls);
      if (f.roofline) return;
      f.rod(bronze, 0, y + rise + 0.103, 0, 0.183, z * 2 + 0.58, 0.183, pi / 2);
      for (let j = -5; j <= 5; j++)
        f.rod(iron, 0, y + rise + 0.102, j * z * 0.188, 0.212, 0.048, 0.212, pi / 2);
      for (const s of [-1, 1]) {
        f.rock(trim, 0, y + rise + 0.117, (z + 0.27) * s, 0.274, 0.274, 0.274);
        f.tip(bronze, 0, y + rise + 0.376, (z + 0.29) * s, 0.162, 0.521, 0.162);
      }
    }
    function dormer(f, y, x, z, d, c) {
      const center = x + d * 0.73;
      const wall = x + d * 1.41;
      const sh = slate(c);
      f.box(cream, center, y + 0.47, z, 1.393, 1.12, 1.055);
      f.face(
        cream,
        [
          [wall, y + 0.918, z - 0.513],
          [wall, y + 0.918, z + 0.513],
          [wall, y + 1.54, z],
        ],
        [
          [0, 0],
          [1, 0],
          [0.5, 1],
        ],
      );
      for (const k of [-1, 1]) {
        const u = z + k * 0.711;
        f.face(
          sh,
          [
            [x, y + 0.905, u],
            [wall + d * 0.137, y + 0.905, u],
            [wall + d * 0.137, y + 1.61, z],
            [x, y + 1.61, z],
          ],
          [
            [0.31, 0],
            [0.68, 0],
            [0.68, 0.269],
            [0.31, 0.269],
          ],
        );
        f.beam(oak, [wall + d * 0.137, y + 0.92, u], [wall + d * 0.137, y + 1.61, z], 0.131);
        f.box(post, wall, y + 0.57, z + k * 0.465, 0.12, 0.94, 0.098);
        // Flashing against the steep roof and battens on the dormer cheeks.
        f.box(oak, center, y + 0.899, z + k * 0.534, 1.486, 0.104, 0.094);
        f.box(post, wall - d * 0.068, y + 0.61, z + k * 0.503, 0.116, 0.766, 0.106);
        f.beam(
          post,
          [wall - d * 0.131, y + 0.249, z + k * 0.532],
          [wall - d * 0.702, y + 0.854, z + k * 0.532],
          0.089,
        );
        f.beam(bronze, [wall + d * 0.158, y + 0.924, u], [wall + d * 0.158, y + 1.644, z], 0.063);
      }
      f.box(post, wall, y + 0.557, z, 0.137, 0.91, 0.792);
      f.light(0xffb351, wall + d * 0.075, y + 0.563, z, 0.063, 0.71, 0.566);
      f.box(iron, wall + d * 0.114, y + 0.56, z, 0.044, 0.751, 0.064);
      f.box(iron, wall + d * 0.117, y + 0.59, z, 0.06, 0.064, 0.674);
      f.box(cut, wall, y + 0.141, z, 0.31, 0.113, 1.125);
      f.box(bronze, center, y + 1.618, z, 1.818, 0.09, 0.09);
    }
    function stacks(f, x, z, h, large) {
      const w = large ? 0.874 : 0.561;
      f.box(large ? red : ashlar, x, h / 2, z, w, h, w);
      for (let i = 0; i < 3; i++) {
        const side = w + 0.19 - i * 0.045;
        f.box(i === 1 ? iron : block, x, h - i * 0.188, z, side, 0.146, side);
      }
      f.box(blackened, x, h + 0.077, z, w * 0.741, 0.016, w * 0.741);
      if (large) {
        for (const [i, d] of [
          [0, -1],
          [1, 1],
        ]) {
          f.turn(
            red,
            x + 0.206 * d,
            h,
            z,
            [
              [0, 0.181],
              [0.22 + i * 0.119, 0.19],
              [0.31 + i * 0.119, 0.235],
              [0.365 + i * 0.119, 0.218],
              [0.366 + i * 0.119, 0],
            ],
            1,
            10,
          );
          f.rod(blackened, x + 0.206 * d, h + 0.37 + i * 0.119, z, 0.34, 0.025, 0.34);
        }
        for (let i = 0; i < 3; i++) f.box(iron, x, h - 0.695 - i * 0.714, z, w + 0.043, 0.079, w + 0.043);
      }
    }
    const blackened = 0x231b1a;
    function planter(f, x, y, z, w) {
      f.box(post, x, y, z, w, 0.231, 0.332);
      for (const d of [-1, 1]) f.box(iron, x + w * d * 0.31, y, z, 0.047, 0.234, 0.351);
      // The colour of the wet soil separates the two stems at the rim.
      // Keep the roots inside the box even from a street-level side view.
      const edge = w * 0.441;
      f.face(blackened, [
        [x - edge, y + 0.119, z - 0.128],
        [x - edge, y + 0.119, z + 0.129],
        [x + edge, y + 0.119, z + 0.129],
        [x + edge, y + 0.119, z - 0.128],
      ]);
      for (let i = -1; i < 2; i++) {
        const a = x + w * 0.269 * i,
          h = y + (i ? 0.43 + i * 0.025 : 0.521);
        for (const d of [-1, 1]) {
          const r = d < 0 ? 0.304 : 0.169,
            s = d < 0 ? 0.032 * i : 0.144,
            dz = z - d * 0.038;
          f.face(
            leaf(d < 0 && !i ? 3 : 2, d < 0 ? (i ? 0xd6c994 : 0xdbaa76) : 0xb3ac76),
            [
              [a - 0.477 * r, y + 0.044, dz - 0.469 * s],
              [a + 0.477 * r, y + 0.044, dz + 0.469 * s],
              [a + r + i * 0.074, h - d * 0.068, dz + s + 0.095],
              [a - r + i * 0.074, h - d * 0.068, dz - s + 0.095],
            ],
            undefined,
            [0.271, 0.212, 0.899, 1.11],
          );
        }
      }
    }
    function wallLights(f, b, d, y) {
      const left = !b.type || b.style === 2 || b.level > 2, right = !!b.type && b.style === 2;
      if (f.shuttered) {
        // Night watch uses its original low standards and barricades.
        if (left) flag(f, -0.973, d + 0.464, y + 0.831, Math.min(2.216, y * 0.61));
        if (right) flag(f, 0.963, d + 0.438, y + 0.815, 1.67);
        lamp(f, -0.93, 1.817, d + 0.54, 0.812);
        f.beam(iron, [-0.94, 2.28, d + 0.015], [-0.94, 2.28, d + 0.532], 0.062);
        return;
      }
      const hook = 2.302, light = -0.93, forward = d + 0.54;
      function bracket(x, h, z) {
        f.box(iron, x, h, (d + z) * 0.5, 0.066, 0.068, z - d + 0.07);
        f.box(iron, x, h, d + 0.069, 0.141, 0.108, 0.16);
        f.box(bronze, x, h, z, 0.111, 0.093, 0.111);
      }
      lamp(f, light, 1.817, forward, 0.812);
      bracket(light, hook, forward);
      f.box(iron, light, 2.226, forward, 0.034, 0.158, 0.034);
      f.box(bronze, light, 2.231, forward, 0.073, 0.034, 0.073);
      // Stand the mast on the lantern socket or on a separate wall plate
      // above the shop canopy. A prosperous home's balcony spans the
      // center of the facade, so move both standards to the corner posts.
      const balcony = b.type === 2 && b.standing >= 8, bakery = b.type === 9;
      function standard(side) {
        const x = balcony ? side * 1.938 : side < 0 ? light : bakery ? 1.263 : 0.963;
        const z = side < 0 ? forward : d + (bakery ? 0.681 : 0.459);
        const foot = bakery && side < 0 ? 2.939 : y > 4.38 ? 2.528 : side < 0 ? hook : 2.441;
        const peak = Math.max(foot + 1.394, y + (side < 0 ? 0.831 : 0.815));
        const length = Math.min(side < 0 ? 2.216 : 1.67, peak - foot - 0.401);
        if (foot !== hook || x !== light) bracket(x, foot, z);
        flag(f, x, z, peak, length, foot);
      }
      if (left) standard(-1);
      if (right) standard(1);
    }
    function lodge(f, b, w, d, y, rise, c) {
      const walls = b.style === 1 ? ashlar : b.style === 2 ? red : Art.guildRoof?.infill(f, b) ?? cream;
      const isHall = b.type === 0,
        extra = y > 3.33;
      f.box(block, 0, 0.327, 0, w * 2 + 0.28, 0.667, d * 2 + 0.274);
      f.box(walls, 0, (y + 0.452) * 0.5, 0, w * 2, y - 0.439, d * 2);
      for (const [t, h] of [
        [0.151, 0.183],
        [0.586, 0.127],
        [y - 0.071, 0.198],
      ])
        f.box(t < 0.2 ? granite : post, 0, t, 0, 2 * w + 0.292, h, 2 * d + 0.28);
      if (extra) {
        f.box(oak, 0, 2.363, 0, 2 * w + 0.281, 0.162, 2 * d + 0.251);
        f.box(iron, 0, 2.267, 0, 2 * w + 0.297, 0.053, 2 * d + 0.265);
      }
      const freight = extra && Art.guildRoof?.loading(f, b, w, d, y);
      for (const s of [-1, 1]) {
        for (let j = -2; j <= 2; j++) {
          const x = w * 0.475 * j;
          if (j !== 0) f.box(oak, x, y * 0.5 + 0.216, s * (d + 0.044), 0.16, y - 0.456, 0.168);
          if (extra) {
            f.beam(post, [x, 1.994, s * (d + 0.044)], [x, 2.332, s * (d + 0.343)], 0.109);
            if (j !== 2 && s > 0 && !(freight && (j === -1 || j === 0)))
              pane(f, x + 0.51, y - 0.769, s * (d + 0.118), 0.606, 0.872, isHall && Math.abs(j) === 1);
          }
        }
        for (let i = -1; i <= 1; i++) {
          f.box(post, s * (w + 0.031), y * 0.5, i * d * 0.864, 0.134, y, 0.127);
          if (i === 0) continue;
          const a = i * d * 0.48;
          f.box(oak, s * (w + 0.083), 1.343, a, 0.112, 1.249, 0.85);
          if (f.quarter) Art.quarterwork.sideLight(f, s, w, a);
          else f.light(0xf69e42, s * (w + 0.15), 1.352, a, 0.024, 0.978, 0.667);
          for (let k = -1; k <= 1; k++) f.box(iron, s * (w + 0.17), 1.361 + k * 0.314, a, 0.052, 0.05, 0.71);
          f.box(iron, s * (w + 0.182), 1.353, a, 0.027, 1.014, 0.061);
          f.box(cut, s * (w + 0.13), 0.793, a, 0.312, 0.128, 1.063);
          if (extra && !freight)
            for (const d of [-1, 1])
              f.box(oak, s * (w + 0.053), 0.5 * (y + 2.35), a, 0.081, 0.121, 1.87, d * 0.541);
        }
        if (!(s === 1 && b.type === 1)) {
          pane(f, s * w * 0.704, 1.515, d + 0.097, 0.629, 0.953, false, b.type === 2);
          if (b.type === 2 || isHall) planter(f, s * w * 0.704, 0.885, d + 0.281, 0.951);
        }
        if (b.type === 0 || b.type === 6 || b.level > 2) {
          for (let i = 0; i < 3; i++)
            f.box(bronze, w * s * 0.946, y - 0.223 - i * 0.088, d + 0.122, 0.195, 0.039, 0.12);
        }
      }
      if (y > 4.38) {
        const mid = 2.42 + (y - 3.91) * 0.5;
        f.box(post, 0, y - 1.548, 0, w * 2 + 0.358, 0.116, d * 2 + 0.32);
        for (const s of [-1, 1]) {
          for (const k of [0.256, 0.722]) pane(f, k * w * s, mid, d + 0.119, 0.577, 0.773, false);
          f.box(post, s * 1.067, 2.446, d + 0.427, 2.153, 0.14, 0.759);
          for (let j = 0; j <= 5; j++)
            f.box(oak, s * (0.147 + j * 0.384), 2.729, d + 0.798, 0.062, 0.54, 0.064);
        }
        f.box(pine, 0, 3.02, d + 0.79, 4.17, 0.084, 0.09);
      }
      door(f, 0, d + 0.114, isHall ? 0.701 : 0.574);
      if (!Art.guildRoof?.lay(f, b, w, d, y, c, walls)) {
        gable(f, y, w, d, rise, c, walls);
        for (const s of [-1, 1]) {
          dormer(f, y + 0.28, w * 0.195 * s, 0.106, s, c);
          if (isHall || b.level > 2) dormer(f, y + 0.26, w * 0.196 * s, -1.255, s, c);
        }
      }
      if (b.type !== 1) stacks(f, -1.44, -1.16, y + 2.083, false);
      for (const s of [-1, 1]) {
        f.box(oak, s * 1.41, 1.512, -d - 0.092, 0.827, 1.252, 0.123);
        f.light(0xd49a59, s * 1.41, 1.513, -d - 0.17, 0.631, 1.015, 0.047);
        f.box(iron, s * 1.41, 1.482, -d - 0.206, 0.071, 1.041, 0.038);
        f.box(iron, s * 1.41, 1.617, -d - 0.208, 0.711, 0.075, 0.056);
        for (const k of [-1, 1])
          f.box(post, s * 0.54, 1.493, -d - 0.088, 1.869, 0.114, 0.093, 0, 0, k * 0.916);
      }
      if (b.type === 2) {
        // Bolt the braces into the stone jamb and the corner upright.
        const anchors = f.shuttered ? null : [[0.673, d + 0.355], [w * 0.95, d + 0.11]];
        awning(f, 1.275, 2.288, d + 0.133, 1.746, c, anchors);
        if (!f.shuttered) {
          barrel(f, -1.65, d + 0.983);
          crate(f, -2.31, d + 0.454, 0, 0.641);
        }
      }
      if (isHall || b.style === 1 || b.level >= 3) tower(f, -w + 0.158, -0.929, y + 0.676, c, 0.89);
      if (isHall) tower(f, w - 0.316, -0.528, y + 0.898, c, 1);
      wallLights(f, b, d, y);
      if (f.quarter) Art.quarterwork.frontage(f, b, y, d);
    }
    function smithy(f, w, d, y) {
      const x = f.shuttered ? 1.427 : 1.629,
        z = d + (f.shuttered ? 0.109 : 0.75);
      stacks(f, x, d - 0.419, y + 2.54, true);
      f.group.userData.flue = new THREE.Vector3(x, y + 2.958, d - 0.419);
      f.box(red, x, 0.857, z, 1.631, 1.72, 1.383);
      f.box(block, x, 0.323, z, 1.849, 0.61, 1.51);
      f.box(iron, x, 1.683, z, 1.817, 0.112, 1.475);
      for (let i = 0; i < 4; i++)
        f.box(red, x, 1.738 + i * 0.18, z - 0.133 * i, 1.632 - 0.142 * i, 0.181, 1.417 - 0.099 * i);
      arch(f, x, 0.936, z + 0.759, 0.508, 0.153, 0.236, granite, 9);
      f.rod(dark, x, 0.936, z + 0.75, 1.011, 0.116, 1.009, pi / 2);
      f.box(dark, x, 0.782, z + 0.76, 1.011, 0.357, 0.109);
      if (f.quarter) Art.quarterwork.hearth(f, x, z);
      else for (let i = -4; i <= 4; i++) {
        const a = x + 0.103 * i,
          h = 0.493 - 0.072 * Math.abs(i);
        f.sweep(
          ember,
          [
            [a, 0.673, z + 0.834, 0.054],
            [a, 0.688 + h * 0.756, z + 0.832, 0.043],
            [a + 0.058, 0.748 + h, z + 0.838, 0.002],
          ],
          5,
        );
        f.rock(lit(0xffdb57), a, 0.761, z + 0.861, 0.222, 0.28 * (i % 2 ? 0.71 : 1.12), 0.155);
      }
      f.box(iron, x, 0.644, z + 0.75, 1.77, 0.126, 0.44);
      for (let j = 0; j < 2; j++) f.box(iron, x, 0.79 + j * 0.188, z + 0.94, 1.031, 0.048, 0.056);
      f.glow(x, 0.996, z + 1.037, 0xff5613, 3.816, f.quarter ? 0.776 : 0.93);
      f.glow(x, 0.833, z + 1.096, 0xffaa26, 1.79, f.quarter ? 0.664 : 0.94);
      if (f.shuttered) d -= 0.459;
      else workbench(f, d);
      // The gold anvil-shaped trade sign is readable from the plaza.
      f.box(iron, -w + 0.155, 2.529, d + 0.547, 0.085, 0.084, 1.369);
      for (const s of [-1, 1]) f.rod(iron, -w + 0.155 + s * 0.306, 2.423, d + 1.069, 0.036, 0.432, 0.036);
      f.box(iron, -w + 0.155, 2.624, d + 1.069, 0.8, 0.068, 0.076);
      f.box(post, -w + 0.155, 1.934, d + 1.069, 0.977, 0.557, 0.129);
      if (f.quarter) Art.quarterwork.sign(f, -w + 0.155, d + 1.069);
      else for (const [r, k] of [
        [0.103, 0.64],
        [0, 0.244],
        [-0.11, 0.428],
      ])
        f.box(trim, -w + 0.155, 1.919 + r, d + 1.149, k, 0.102, 0.035);
      if (!f.shuttered) barrel(f, -2.315, d + 0.295);
    }
    function workbench(f, d) {
      // Anvil with a pointed horn on a banded stump and a smith's hammer.
      const a = -1.676,
        b = d + 1.139;
      f.rod(oak, a, 0.275, b, 0.761, 0.549, 0.761);
      for (const h of [0.12, 0.423]) f.rod(iron, a, h, b, 0.804, 0.062, 0.804);
      for (const [k, u] of [
        [0.611, 0.83],
        [0.726, 0.515],
        [0.851, 0.41],
        [0.936, 0.782],
        [1.049, 1.011],
      ])
        f.box(iron, a, k, b, u, 0.148, 0.406);
      f.box(alloy(0x939193), a, 1.143, b, 1.061, 0.083, 0.409);
      f.sweep(iron, [
        [a + 0.45, 1.03, b, 0.172],
        [a + 0.68, 1.063, b, 0.113],
        [a + 0.972, 1.102, b, 0.001],
      ]);
      f.box(pine, a - 0.109, 1.247, b, 0.761, 0.081, 0.089, 0, 0.809);
      f.box(iron, a + 0.139, 1.298, b - 0.263, 0.273, 0.195, 0.318, 0, 0.793);
    }
    function sawmill(f, x, z) {
      const h = 1.125;
      for (const s of [-1, 1]) {
        f.hoop(oak, x, h, z + s * 0.18, 0.972, 0.087, 0, 0, 0, 24);
        for (let i = 0; i < 6; i++) f.box(oak, x, h, z + s * 0.18, 1.899, 0.079, 0.107, 0, 0, (pi * i) / 6);
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12;
        f.box(pine, x + Math.sin(a) * 0.942, h + Math.cos(a) * 0.942, z, 0.251, 0.124, 0.52, 0, 0, -a);
      }
      f.rod(iron, x, h, z, 0.286, 0.873, 0.286, pi / 2);
      if (f.shuttered) return;
      for (let j = 0; j < 6; j++) {
        const dx = -1.884 + (j % 3) * 0.46,
          y = 0.228 + Math.floor(j / 3) * 0.421;
        f.rod(post, dx, y, z - 0.141, 0.45, 1.731, 0.449, pi / 2);
        f.rod(pine, dx, y, z + 0.728, 0.366, 0.056, 0.366, pi / 2);
      }
    }
    function hoist(f, d, lift = 0) {
      const a = -1.28;
      for (const x of [-1, 1]) {
        f.beam(post, [a + x * 0.843, 0, -0.101], [a + x * 0.211, 5.8, 0.28], 0.277);
        f.beam(oak, [a + x * 0.719, 0.211, 2.461], [a + x * 0.141, 5.6, 0.29], 0.208);
      }
      // Keep the pit cage and all four braces on their original footings.
      // The headframe extends as the upper floors rise around it.
      f.box(oak, a, 5.876 + lift, 1.016, 0.252, 0.281, 4.53);
      f.hoop(bronze, a, 5.921 + lift, 3.086, 0.303, 0.051, 0, pi * 0.5);
      if (f.shuttered) {
        f.rod(iron, a, 5.239 + lift * 0.5, 3.329, 0.048, 1.45 + lift, 0.048);
        f.hoop(bronze, a, 4.352, 3.329, 0.179, 0.048);
        return;
      }
      f.rod(iron, a, 3.71 + lift * 0.5, 3.329, 0.048, 4.51 + lift, 0.048);
      f.turn(
        Art.guildRoof ? alloy(0x63534e) : iron,
        a,
        0.517,
        3.25,
        [
          [0, 0.34],
          [0.637, 0.467],
          [0.696, 0],
        ],
        1,
        8,
      );
      for (const s of [-1, 1]) f.beam(iron, [a + s * 0.39, 1.142, 3.28], [a, 1.55, 3.33], 0.027);
      f.box(oak, 1.429, 0.619, d + 0.727, 1.386, 0.775, 0.921);
      for (let j = 0; j < 12; j++)
        f.rock(
          Art.guildRoof && j % 2 ? alloy(j % 3 ? 0x655249 : 0x85827d) : iron,
          1.042 + (j % 4) * 0.21,
          0.945 + (j % 3) * 0.07,
          d + 0.759 + Math.cos(j) * 0.215,
          0.545,
          0.468,
          0.433,
        );
      for (const x of [0.946, 1.916]) f.rod(iron, x, 0.301, d + 1.216, 0.512, 0.106, 0.512, pi / 2);
      Art.guildRoof?.ore(f, d);
    }
    function guildTower(f, b, c) {
      const bell = b.type === 7,
        h = 4.099 + 0.686 * b.level;
      f.box(block, 0, 0.74, 0, 4.51, 1.519, 4.1);
      f.box(cut, 0, 1.49, 0, 4.72, 0.217, 4.321);
      f.box(
        b.style === 2 ? red : b.style === 1 ? ashlar : bell ? cream : tile(2, 0xacbed8),
        0,
        h * 0.5 + 0.503,
        0,
        3.025,
        h - 1.018,
        2.939,
      );
      if (b.style === 2) for (const d of [-1, 1]) flag(f, 1.44 * d, 1.829, h - 0.043, 1.49);
      for (const s of [-1, 1]) {
        for (const d of [-1, 1]) {
          f.box(granite, 1.473 * s, h * 0.55, d * 1.429, 0.34, h * 0.91, 0.343);
          f.tip(slate(c), 1.473 * s, h + 0.526, d * 1.429, 0.965, 1.944, 0.978);
          f.rock(trim, 1.473 * s, h + 1.452, d * 1.429, 0.166, 0.166, 0.166);
        }
        pane(f, s * 0.817, 2.309, 1.506, 0.473, 1.076, !bell);
        for (let j = 0; j < 3; j++) {
          f.box(char, s * 1.521, h - 0.878, j * 0.724 - 0.724, 0.144, 1.218, 0.465);
          f.box(
            lit(bell ? 0xffab43 : 0x59e8e7),
            s * 1.614,
            h - 0.859,
            j * 0.724 - 0.724,
            0.055,
            1.008,
            0.269,
          );
        }
      }
      for (const r of [1.55, h - 1.75, h - 0.17, h])
        f.box(r === h ? bronze : cut, 0, r, 0, 3.46, 0.179, 3.329);
      for (const s of [-1, 1]) {
        f.box(cut, s * 1.473, 1.917, 0, 0.52, 0.272, 3.1);
        for (const dz of [-0.65, 0.65]) {
          f.box(iron, s * 1.554, 2.542, dz, 0.179, 0.972, 0.423);
          f.box(lit(bell ? 0xffba61 : 0x5ddcff), s * 1.657, 2.491, dz, 0.067, 0.741, 0.209);
        }
        f.box(oak, s * 1.663, h - 1.781, 0, 0.172, 0.21, 3.347);
        f.box(iron, s * 1.573, h - 0.88, 0, 0.222, 0.094, 2.797);
      }
      door(f, 0, 2.101, 0.658);
      tower(f, 0, 0, h + 0.404, c, 1.293, !bell);
      f.guild?.(h);
      if (bell) {
        const y = h - 0.976;
        f.rod(iron, 0, y, 1.557, 1.752, 0.244, 1.751, pi / 2);
        f.hoop(trim, 0, y, 1.705, 0.841, 0.074);
        for (let j = 0; j < 12; j++)
          f.box(
            linen,
            Math.sin((j * pi) / 6) * 0.692,
            y + Math.cos((j * pi) / 6) * 0.692,
            1.695,
            0.057,
            0.159,
            0.073,
            0,
            0,
            (-j * pi) / 6,
          );
        f.beam(trim, [0, y, 1.78], [-0.428, y + 0.312, 1.78], 0.048);
        f.beam(trim, [0, y, 1.78], [0.193, y + 0.615, 1.78], 0.034);
        f.rock(trim, 0, y, 1.811, 0.136, 0.139, 0.095);
      } else {
        const y = h - 0.979;
        for (let j = 0; j < 3; j++) f.hoop(trim, 0, y, 1.999, 0.76, 0.033, j * 0.67, j * 0.79);
        f.rock(lit(0x68efff), 0, y, 2, 0.63, 1.083, 0.67);
        f.glow(0, y, 2.742, 0x39e3ff, 3.76, 0.91);
      }
      if (b.style === 1) tower(f, -1.863, -0.7, h - 0.7, c, 0.79, !bell);
      if (b.style === 2) flag(f, 1.713, 2.188, h * 0.78);
      if (!f.shuttered) for (const x of [-1.576, 1.576]) lantern(f, x, 2.502, 1.627);
    }
    // Side-wall fittings sit above the sill of each building type. Both walls
    // receive the same treatment so it is visible on either side of the dock.
    function fittings(f, b, width, depth) {
      const guild = b.type === 5 || b.type === 7;
      const w = guild ? 1.68 : width + 0.182,
        y = guild ? 2.64 : 1.46,
        half = guild ? 0.65 : depth * 0.48;
      const paint = roofs[b.skin],
        bloom = [0xffdf8e, 0xf79a67, 0xffcb68, 0xf6c0da][b.skin];
      for (const side of [-1, 1]) {
        const edge = (x, h, z) => [side * (w + x * (f.shuttered ? 0.714 : 1)), y + h, z];
        const bar = (m, a, c, r) => f.beam(m, edge(...a), edge(...c), r);
        const block = (m, x, h, z, a, t, d) => f.box(m, ...edge(x, h, z), a, t, d);
        if (b.ornament === 1) {
          // Deep wooden window boxes with metal ties and small alpine flowers.
          for (const z of [-half, half]) {
            for (const d of [-1, 1]) {
              block(paint, 0.01, -0.05, z + d * 0.466, 0.093, 0.98, 0.183);
              for (const r of [-0.37, 0.28]) block(bronze, 0.074, r, z + d * 0.466, 0.052, 0.05, 0.19);
            }
            block(oak, 0.15, -0.574, z, 0.365, 0.222, 1.131);
            block(post, 0.15, -0.464, z, 0.396, 0.053, 1.163);
            for (const d of [-1, 1]) block(iron, 0.342, -0.573, z + d * 0.34, 0.039, 0.247, 0.047);
            for (let j = 0; j < 5; j++) {
              const u = z + (j - 2) * 0.2;
              const v = -0.41 + 0.047 * Math.sin(j * 4 + z);
              f.rock(j % 2 ? 0x364627 : 0x688443, ...edge(0.265, v, u), 0.221, 0.22, 0.33, 0, 0.83 * j);
              f.rock(j % 2 ? bloom : 0xcb4644, ...edge(0.34, v + 0.081, u), 0.109, 0.14, 0.142);
            }
          }
        } else if (b.ornament === 2) {
          // A segmented cloth canopy follows the roof palette.
          const span = half + 0.563;
          for (let j = 0; j < 11; j++) {
            const a = span * (j / 5.5 - 1),
              c = span * ((j + 1) / 5.5 - 1);
            const material = canvas(j === 2 || j === 8 ? linen : paint);
            f.face(material, [
              edge(0.01, 0.686, a),
              edge(0.01, 0.686, c),
              edge(0.784, 0.249, c),
              edge(0.784, 0.249, a),
            ]);
            f.face(
              material,
              [
                edge(0.784, 0.25, a),
                edge(0.784, 0.25, c),
                edge(0.784, 0.11, c),
                edge(0.784, 0.058, (a + c) * 0.5),
                edge(0.784, 0.11, a),
              ],
              [
                [0, 1],
                [1, 1],
                [1, 0.26],
                [0.5, 0],
                [0, 0.26],
              ],
            );
          }
          for (const d of [-1, 1]) {
            bar(post, [0, -0.113, d * span], [0.76, 0.25, d * span], 0.058);
            bar(iron, [0, 0.684, d * span], [0.76, 0.25, d * span], 0.042);
          }
          block(bronze, 0.743, 0.27, 0, 0.052, 0.052, span * 2 + 0.115);
        } else if (b.ornament === 3) {
          // Enamel guild sign, brass compass and iron bracket.

          block(post, 0.119, 0.761, 0, 0.257, 0.113, 1.061);
          block(trim, 0.243, 0.705, 0, 0.048, 0.051, 1.094);
          for (const d of [-1, 1]) {
            block(iron, 0.154, 0.628, d * 0.277, 0.046, 0.381, 0.045);
            f.rock(trim, ...edge(0.153, 0.733, d * 0.54), 0.131, 0.126, 0.123);
          }
          block(paint, 0.201, -0.048, 0, 0.072, 1.107, 0.732);
          f.face(paint, [edge(0.241, -0.588, -0.364), edge(0.241, -0.588, 0.364), edge(0.241, -0.876, 0)]);
          for (const d of [-1, 1]) {
            bar(trim, [0.25, 0.492, d * 0.349], [0.25, -0.571, d * 0.349], 0.026);
            bar(trim, [0.25, -0.571, d * 0.349], [0.25, -0.823, 0], 0.026);
            bar(trim, [0.26, 0.311, 0], [0.26, -0.087, d * 0.238], 0.058);
            bar(trim, [0.26, -0.087, d * 0.238], [0.26, -0.451, 0], 0.058);
          }
          f.rock(lit(0xffdb87), ...edge(0.291, -0.064, 0), 0.13, 0.171, 0.134);
          f.glow(...edge(0.365, -0.064, 0), 0xffae46, 0.96, 0.62);
          for (const z of [-half - 0.39, half + 0.39]) {
            block(iron, 0.128, 0.44, z, 0.308, 0.049, 0.075);
            block(iron, 0.286, 0.333, z, 0.031, 0.268, 0.032);
            block(glass, 0.286, 0.046, z, 0.132, 0.26, 0.151);
            f.tip(bronze, ...edge(0.286, 0.226, z), 0.304, 0.175, 0.304);
            block(iron, 0.286, -0.111, z, 0.189, 0.058, 0.2);
            f.glow(...edge(0.377, 0.046, z), 0xffa441, 1.22, 0.66);
          }
        }
      }
    }
    function house(b, options) {
      const f = b.joinery?.some(Boolean) ? Art.joinery.form(b) : new Form(),
        c = roofs[b.skin],
        hall = !b.type;
      // During a night watch the shops pack away complete fixtures. The
      // switch belongs to this drawing only, never to a saved building.
      f.quayPennants = true;
      if (options?.shuttered) f.shuttered = true;
      else if (Art.quarterwork) f.quarter = b;
      const postState = b.type === 6 && !f.shuttered && Art.picket ? options?.companyState : null;
      const h = (hall ? 3.71 : b.type === 1 ? 2.533 : 2.654) + 0.583 * (b.level - 1);
      const { w, d, angle } = Frost.townPaths.house(b);
      if (b.type >= 8) Art.workshop.make(f, b, w, d, h, c);
      else if (b.type === 5 || b.type === 7) guildTower(f, b, c);
      else {
        lodge(f, b, w, d, h, hall ? 2.263 : 1.961, c);
        if (b.type === 1) smithy(f, w, d, h);
        if (b.type === 3) sawmill(f, f.shuttered ? 1.231 : 1.43, d + (f.shuttered ? 0.299 : 0.809));
        if (b.type === 4) hoist(f, d, Art.upworks?.lift(b.level));
        if (b.type === 6) {
          flag(f, 1.311, d + 0.841, h + 1.29);
          if (!f.shuttered) {
            for (let i = 0; i < 5; i++) {
              f.rod(oak, -1.944 + 0.23 * i, 1.36, d + 0.738, 0.053, 2.74, 0.056);
              if (!postState) f.rock(iron, -1.944 + 0.23 * i, 2.747, d + 0.738, 0.163, 0.581, 0.162);
            }
            f.box(post, -1.49, 0.77, d + 0.714, 1.44, 0.372, 0.396);
          }
        }
      }
      if (b.type === 2 && b.standing >= 4) Art.workshop.tenants(f, b, w, d, h, c);
      if (b.type === 9) Art.guildRoof?.oven(f, h);
      if (b.ornament && ![8, 10, 11].includes(b.type)) fittings(f, b, w, d);
      if (b.level > 1) Art.upworks?.improve(f, b, h);
      const g = Art.patina?.bake(f, true) ?? f.bake(),
        p = Frost.plots[b.site];
      g.rotation.y = angle;
      g.position.set(p.x, 0, p.z);
      Art.sprigEdges?.(g);
      if (postState) Art.picket.install(g, b, postState);
      const shade = Art.shadow(9.76, 8.51, 0.89);
      g.add(shade);
      return g;
    }
    function gate() {
      return Art.obelisk.gate();
    }
    function waveNoise() {
      // Periodic swell with a broad directional spectrum. Store analytic surface
      // slopes and height in a mipmapped texture, so distant ripples stay soft.
      const noise = texture(384, (c, w) => {
        const rand = Art.random(913),
          pixels = c.createImageData(w, w);
        const slopeX = new Float32Array(w * w),
          slopeZ = new Float32Array(w * w),
          height = new Float32Array(w * w);
        // Integer wave numbers ensure the two edges of the patch meet.
        const sine = Float64Array.from({ length: w }, (_, i) => Math.sin((i * tau) / w));
        for (let wave = 0; wave < 58; wave++) {
          const group = Math.floor(wave / 15);
          const k = (3 + rand() * 4.5) * 2 ** group;
          const angle = (rand() - 0.5) * 1.76 + 0.71 + (wave % 5 === 1 ? 1.1 : 0);
          const u = Math.round(Math.sin(angle) * k),
            v = Math.round(Math.cos(angle) * k);
          const phase = Math.floor(rand() * w);
          const power = (0.35 + rand() * 0.65) / (1 + group * 0.17);
          for (let j = 0; j < w; j++) {
            let at = (phase + v * j + w * w) % w;
            for (let i = 0; i < w; i++) {
              const p = j * w + i;
              const slope = (sine[(at + w * 0.25) % w] * power) / k;
              slopeX[p] += slope * u;
              slopeZ[p] += slope * v;
              height[p] += (sine[at] * power) / (1 + group);
              at = (at + u + w) % w;
            }
          }
        }
        for (let i = 0; i < w * w; i++) {
          pixels.data.set([128 + 15 * slopeX[i], 128 + 15 * slopeZ[i], 128 + 17 * height[i], 255], 4 * i);
        }
        c.putImageData(pixels, 0, 0);
      });
      noise.colorSpace = T.NoColorSpace;
      noise.wrapS = noise.wrapT = T.RepeatWrapping;
      noise.repeat.set(5.87, 8.15);
      return noise;
    }
    function sea(f) {
      const noise = waveNoise();
      // Keep the original UV density but never shade water beneath the city.
      const geometry = new T.BufferGeometry();
      const pos = [],
        uv = [],
        idx = [];
      for (const [left, right, top, bottom] of [
        [-324, -18.78, -324, 324],
        [18.78, 324, -324, 324],
        [-18.78, 18.78, -324, -21.1],
        [-18.78, 18.78, 21.1, 324],
      ]) {
        const start = pos.length / 3;
        for (const z of [bottom, top])
          for (const x of [left, right]) {
            pos.push(x, -0.119, z);
            uv.push(0.5 + x / 94, 0.5 - z / 94);
          }
        idx.push(start, start + 1, start + 3, start, start + 3, start + 2);
      }
      geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setIndex(idx);
      geometry.computeVertexNormals();
      // Depend on hull position, tide height and two opposing trains of ripples.
      // Only tag visible water in the software pass, so its sparkle points can be
      // sampled without drawing a glint across a mast or an overhanging roof.
      const material = new T.MeshLambertMaterial({ map: noise });
      const time = { value: 0 };
      f.group.userData.seaTime = time;
      const reflection = {
        reflected: { value: null },
        mirrorMatrix: { value: new T.Matrix4() },
        lampLight: { value: 1 },
        perspectiveSea: { value: 0 },
        embankment: { value: 0 },
        star: { value: new T.Vector3() },
        shimmer: { value: new T.Color() },
      };
      material.defines = { WATER_CACHE: Art.software ? 1 : 0 };
      material.onBeforeCompile = (shader) => {
        shader.uniforms.tide = time;
        Object.assign(shader.uniforms, reflection);
        shader.vertexShader =
          "varying vec2 vQuay; varying vec4 vMirror; uniform mat4 mirrorMatrix;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n vQuay = position.xz; vMirror = mirrorMatrix*vec4(position,1.);",
          );
        shader.fragmentShader =
          "varying vec2 vQuay; varying vec4 vMirror; uniform vec3 star,shimmer; uniform float tide,lampLight,perspectiveSea,embankment; uniform sampler2D reflected;\n" +
          shader.fragmentShader
            .replace(
              "#include <map_fragment>",
              `
        vec2 coast=abs(vQuay)-vec2(19.49,21.89);
        float shore=length(max(vec2(0.),coast))+min(max(coast.x,coast.y),0.);
        // The southern shore is the union of the stepped construction
        // bands and the timber bridge. Match the actual grid at the tide line.
        if(embankment>.5 && vQuay.y>24.){
          vec2 bank=vec2(abs(vQuay.x),vQuay.y-64.78);
          float alongBank=abs(bank.y);
          float beach=1.e3;
          for(int i=0;i<4;i++){
            vec2 d=vec2(bank.x-(8.5-float(i))*3.72,alongBank-(3.5+float(i))*3.72);
            if(i==3 && bank.y>0.)d.x+=3.72;
            beach=min(beach,length(max(vec2(0.),d))+min(max(d.x,d.y),0.));
          }
          vec2 span=abs(vQuay-vec2(0.,34.235))-vec2(2.03,6.365);
          float road=length(max(vec2(0.),span))+min(max(span.x,span.y),0.);
          shore=min(shore,min(beach-.377,road));
        }
        vec2 current=vec2(.0086,-.012)*tide;
        vec3 longWave=texture2D(map,vMapUv*.54-current*.61).rgb-.5;
        vec3 swell=texture2D(map,vMapUv+current+longWave.xy*.035).rgb-.5;
        vec3 ripples=texture2D(map,mat2(-1.23,1.31,-1.55,-1.9)*vMapUv-current*1.18).rgb-.5;
        vec2 slope=swell.xy*.88+longWave.xy*.68+ripples.xy*.5;
        float crest=swell.z+longWave.z*.6+ripples.z*.22;
        float glint=smoothstep(.285,.627,slope.y*.82+slope.x*.76+.4*crest);
        float depth=smoothstep(.32,15.3,shore+longWave.z*2.75+swell.z);
        vec3 color=mix(vec3(.012,.137,.155),vec3(.003,.029,.054),depth);
        color*=.85+.56*crest+.46*slope.x;
        // Distances from the waterline, pilings and the three berths on each bank.
        float along=mod(vQuay.y+4.908,11.044)-5.522;
        float pier=abs(along);
        float range=1.-smoothstep(14.6,16.,abs(vQuay.y));
        float hull=length(vec2((coast.x-7.)*2.48,pier))*.37-1.128;
        float gangway=max(pier-.93,coast.x-5.55);
        float skiff=length(vec2((coast.x-1.5)*2.0,abs(vQuay.y)-5.65))*.5-.76;
        float edge=max(0.,min(min(shore,skiff),mix(20.,min(hull,gangway),range)));
        float swellDist=edge+.083*crest+.048*slope.y;
        float curl=abs(sin(swellDist*10.6-tide*.92+longWave.z*.88));
        float foam=(1.-smoothstep(.05,.44,curl))*smoothstep(-.115,.34,crest+ripples.z);
        float contact=exp(-edge*1.93);
        color*=1.-.58*contact;
        color+=vec3(.29,.51,.50)*contact*(foam*.73+glint*.27);
        color+=vec3(.56,.79,.91)*glint*.31;
        float quayLamp=abs(mod(vQuay.y+2.5,5.)-2.5);
        float sideLamp=abs(mod(vQuay.x+3.,6.)-3.);
        float lamp=coast.x>coast.y?quayLamp:sideLamp;
        float warm=exp(-abs(lamp+slope.y*.59)*3.7-max(0.,shore)*.74)*smoothstep(.0,.33,crest);
        totalEmissiveRadiance+=vec3(.97,.33,.061)*warm*lampLight;
        diffuseColor.rgb*=color;
      `,
            )
            .replace(
              "#include <opaque_fragment>",
              `
        // The reflected view is sampled in camera space. Small surface slopes
        // bend a continuous mast silhouette and dissolve it towards deep water.
        vec2 wobble=vec2(slope.x*.011,slope.y*.021+crest*.013);
        vec2 uvMirror=vMirror.xy/max(.0001,vMirror.w)*.5+.5;
        vec2 at=uvMirror+wobble*(.67+.79*smoothstep(0.,3.,edge));
        vec4 image=texture2D(reflected,clamp(at,.001,.999));
        float fade=1.-smoothstep(.456,.497,max(abs(at.x-.5),abs(at.y-.5)));
        float weight=fade*image.a*clamp(.532+.45*slope.y-.14*depth,.16,.79);
        if(perspectiveSea>.5){
           // The street camera sees the sea at a grazing angle. The line of
           // light follows the celestial body, even without a reflection map.
           vec3 ray=normalize(vec3(vQuay.x,-.119,vQuay.y)-cameraPosition);
           vec2 flatRay=normalize(ray.xz);
           float skim=1.-smoothstep(.065,.64,abs(ray.y));
           float offset=length(flatRay-normalize(star.xz)+slope*.118);
           float streak=exp(-offset*11.4);
           float sparks=smoothstep(.04,.45,crest+slope.y*.6);
           weight=perspectiveSea>1.5?fade*clamp(.13+.56*skim+.22*slope.x,.08,.88):0.;
           outgoingLight*=vec3(.66,.72,.84);
           outgoingLight+=shimmer*streak*(.088+skim*.435)*(.26+sparks);
           outgoingLight+=shimmer*exp(-offset*29.)*skim*skim*2.3*sparks;
        }
        vec3 harborReflection=image.rgb*vec3(.89,.87,.82)+vec3(.002,.009,.014);
        outgoingLight=mix(outgoingLight,harborReflection,weight);
        outgoingLight+=vec3(.45,.63,.76)*glint*(.083+warm*.19);
        #include <opaque_fragment>
        #if WATER_CACHE == 1
          if(abs(perspectiveSea)<.5)gl_FragColor.a=.5;
        #endif
      `,
            );
      };
      const sea = new T.Mesh(geometry, material);
      f.group.userData.water = { sea, reflection };
      sea.receiveShadow = true;
      sea.renderOrder = 2;
      f.group.add(sea);
    }
    function ship(f, x, z, s, variant) {
      const sail = [0xa93c29, 0x285f73, 0x9c642c][variant],
        a = variant === 1 ? -1 : 1;
      const hull = [
        [-3.76, 0.018, 1.241],
        [-2.47, 1.106, 0.918],
        [-1, 1.383, 0.796],
        [1.37, 1.325, 0.784],
        [2.53, 1.092, 1.009],
        [3.19, 0.91, 1.135],
      ];
      for (const d of [-1, 1])
        for (let i = 1; i < hull.length; i++) {
          const [v, r, h] = hull[i],
            [u, b, m] = hull[i - 1],
            q = d * s;
          const edge = (z0, w, y, t) => [x + q * w * (0.63 + t * 0.37), -0.15 + (y + 0.15) * t, z + a * z0];
          for (const [lo, hi, c] of [
            [0, 0.47, char],
            [0.47, 0.59, bronze],
            [0.59, 0.89, oak],
            [0.89, 1, post],
          ]) {
            f.face(c, [edge(u, b, m, lo), edge(v, r, h, lo), edge(v, r, h, hi), edge(u, b, m, hi)]);
          }
          f.face(pine, [[x, m, z + u * a], edge(u, b, m, 1), edge(v, r, h, 1), [x, h, z + v * a]]);
          f.beam(bronze, edge(u, b, m, 1), edge(v, r, h, 1), 0.082);
          f.beam(post, edge(u, b, m, 1), [x + q * b, m + 0.218, z + u * a], 0.097);
          f.beam(oak, [x + q * b, m + 0.202, z + u * a], [x + q * r, h + 0.202, z + v * a], 0.056);
        }
      f.box(post, x, 1.067, z + 2.58 * a, 1.829, 0.693, 1.23);
      f.box(oak, x, 1.429, z + 2.58 * a, 1.986, 0.09, 1.37);
      f.box(trim, x, 1.176, z + 3.211 * a, 1.823, 0.069, 0.071);
      for (let j = -2; j <= 2; j++) f.light(0xffb039, x + j * 0.29, 1.081, z + 3.216 * a, 0.13, 0.158, 0.064);
      // Raised stern deck with gunwales, cabin windows, a grating over the
      // hold, working rigging, and a pair of crossed lines to the pier.
      for (let j = -2; j <= 2; j++) {
        f.box(pine, x + 0.36 * j, 1.508, z + 2.58 * a, 0.346, 0.07, 1.28);
        f.box(blackened, x + j * 0.38, 0.852, z + 0.033, 0.071, 0.058, 1.202);
        f.box(post, x, 0.85, z + j * 0.232, 1.66, 0.062, 0.083);
      }
      for (const sign of [-1, 1]) {
        const xx = x + 0.907 * sign;
        for (let i = 0; i < 3; i++) f.rod(post, xx, 1.682, z + a * (2 + i * 0.591), 0.083, 0.367, 0.083);
        f.beam(oak, [xx, 1.864, z + a * 1.968], [xx, 1.864, z + a * 3.217], 0.093);
        f.beam(iron, [x + 0.864 * sign, 0.906, z + 0.607], [x + 0.864 * sign, 0.906, z - 0.607], 0.09);
        f.beam(iron, [x - 0.876, 0.906, z + 0.593 * sign], [x + 0.876, 0.906, z + 0.593 * sign], 0.091);
        f.box(blackened, x + 0.927 * sign, 1.174, z + a * 2.58, 0.041, 0.317, 0.91);
        for (let i = -1; i <= 1; i++)
          f.box(glass, x + 0.961 * sign, 1.168, z + a * (2.58 + i * 0.276), 0.033, 0.18, 0.196);
        for (let j = -1; j <= 1; j++) {
          const u = x + sign * (1.286 - 0.108 * Math.abs(j));
          f.hoop(iron, u, 0.537, z + 0.818 * j, 0.139, 0.028, 0, pi * 0.5, 0, 12);
          f.rod(blackened, u, 0.537, z + 0.818 * j, 0.197, 0.019, 0.197, 0, 0, pi * 0.5);
        }
        f.sweep(
          0x88664a,
          [
            [x - s * 1.24, 0.982, z + sign * 1.81, 0.024],
            [x - s * 1.66, 0.392, z + sign * 1.4, 0.026],
            [x - s * 2.091, 0.752, z + sign * 0.954, 0.025],
          ],
          5,
        );
      }
      // Stern rail, rubbing strakes and an upper course of oak planks.
      for (let i = 0; i < 5; i++) {
        const u = x + (i - 2) * 0.426;
        f.rod(post, u, 1.662, z + a * 3.149, 0.073, 0.359, 0.073);
        f.rock(bronze, u, 1.911, z + a * 3.149, 0.1, 0.086, 0.1);
        f.box(i % 2 ? oak : post, x, 0.127 + i * 0.123, z + 3.149 * a, 1.412 + i * 0.067, 0.12, 0.084);
      }
      f.box(bronze, x, 0.193, z + 3.212 * a, 1.633, 0.083, 0.079);
      f.box(oak, x, 1.86, z + 3.153 * a, 1.901, 0.08, 0.077);
      f.rod(iron, x, 1.762, z + 2.863 * a, 0.156, 0.566, 0.156);
      f.hoop(bronze, x, 2.04, z + 2.865 * a, 0.224, 0.038);
      for (let j = 0; j < 4; j++)
        f.box(iron, x, 2.04, z + 2.865 * a, 0.568, 0.038, 0.039, 0, 0, (j * pi) / 4);
      f.box(pine, x, 0.848, z - a * 2.274, 2.162, 0.111, 0.287);
      f.rod(iron, x, 0.989, z - a * 2.27, 0.57, 0.202, 0.57);
      f.rod(oak, x, 1.103, z - a * 2.27, 0.436, 0.091, 0.436);
      for (let j = 0; j < 3; j++)
        f.hoop(0xb29a72, x + 0.634 * s, 0.972 + j * 0.044, z - 0.081, 0.203, 0.031, pi * 0.5, 0, 0, 14);
      if (variant === 0) {
        for (let i = 0; i < 3; i++) crate(f, x - s * 0.606, z + (0.851 - i * 0.667) * a, 0.828, 0.58);
      } else if (variant === 1) {
        barrel(f, x + 0.56, z - 0.838, 0.839, 0.261);
        barrel(f, x - 0.58, z + 0.837, 0.839, 0.28);
        crate(f, x + 0.602, z + 0.863, 0.847, 0.51);
        lamp(f, x + s * 0.89, 2.133, z + 3.119 * a, 0.68);
      } else {
        for (let i = 0; i < 4; i++)
          f.rod(
            oak,
            x - s * (0.437 + 0.21 * (i % 2)),
            1.011 + (i >> 1) * 0.207,
            z + 0.287,
            0.214,
            2.184,
            0.214,
            pi / 2,
          );
        crate(f, x + 0.46, z + 0.983 * a, 0.823, 0.614);
      }
      for (const d of [-1, 1]) {
        const p = z + a * d * 1.36,
          h = d === 1 ? 4.981 : 5.997;
        if (variant === 2 && d === 1) continue;
        f.rod(oak, x, h * 0.5, p, 0.118, h, 0.119);
        f.rod(trim, x, h + 0.043, p, 0.065, 0.641, 0.065);
        const banner = (u, v) => [
          x + s * u * 1.159,
          h + 0.644 - v * (0.385 - 0.24 * u) - u * 0.248 + 0.083 * Math.sin(7 * u),
          p + u * 0.267 + 0.117 * Math.sin(6.78 * u),
        ];
        for (let i = 0; i < 7; i++) {
          const u = i / 7,
            v = (i + 1) / 7;
          f.face(i === 1 ? linen : sail, [banner(u, 0), banner(v, 0), banner(v, 1), banner(u, 1)]);
        }
        f.rod(bronze, x, h + 0.627, p, 0.102, 0.188, 0.102);
        f.rock(trim, x, h + 0.781, p, 0.142, 0.25, 0.137);
        f.beam(post, [x - 1.623, h - 0.324, p - 0.566 * s], [x + 1.623, h - 0.324, p + 0.566 * s], 0.088);
        for (const k of [-1, 1]) {
          f.beam(blackened, [x, h - 0.192, p], [x + 1.163 * k, 0.78, p], 0.024);
          f.beam(blackened, [x + 0.049, h - 0.561, p], [x, 0.861, z + d * 3.1 * a], 0.024);
        }
        f.rod(iron, x, h - 0.817, p, 0.409, 0.15, 0.409);
        // Ratlines rise from the outer rail in a narrowing ladder.
        for (const k of [-1, 1]) {
          const at = (u, q) => [x + k * (1.26 - 1.18 * u), 0.92 + (h - 1.41) * u, p + q * (1 - u) * 0.613];
          for (const q of [-1, 1]) f.beam(blackened, at(0, q), at(1, q), 0.031);
          for (let i = 1; i < 9; i++) f.beam(0x926e48, at(i * 0.1, -1), at(i * 0.1, 1), 0.025);
        }
        if (variant === 0 && d === 1) {
          for (let i = -5; i < 6; i++) {
            const u = i / 6;
            f.sweep(
              linen,
              [
                [x + u * 1.67, h - 0.493, p + u * 0.52, 0.166],
                [x + (u + 0.185) * 1.67, h - 0.512, p + (u + 0.185) * 0.52, 0.156],
              ],
              6,
            );
            if (i % 2 === 0)
              f.rod(oak, x + u * 1.67, h - 0.493, p + u * 0.52, 0.38, 0.048, 0.38, 0, 0.253, pi * 0.5);
          }
          continue;
        }
        const point = (u, v) => [
          x + 1.458 * u * (1 - 0.124 * v),
          h - 0.386 - v * (h - 2.464) + u * u * 0.125 * v,
          p + 0.49 * s * u + a * (0.353 * v + 0.676 * Math.sin(pi * v) * (1 - 0.32 * u * u)),
        ];
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) f.beam(0x967a52, point(side, i / 7), point(side, (i + 1) / 7), 0.028);
          f.beam(0x5a3b25, point(side, 1), [x + side * 1.242, 0.968, p - a * 0.436], 0.026);
        }
        for (let i = -6; i < 6; i++) {
          const u = i / 6;
          f.beam(oak, point(u, 1), point((i + 1) / 6, 1), 0.053);
          if (i % 2 === 0) {
            f.beam(0x615645, point(u, 0), [x + u * 1.458, h - 0.269, p + 0.506 * s * u], 0.039);
            for (let j = 0; j < 7; j++) f.beam(0xa68d64, point(u, j / 7), point(u, (j + 1) / 7), 0.012);
          }
        }
        for (let i = -6; i < 6; i++)
          for (let j = 0; j < 7; j++) {
            const motif =
              variant === 0 ? i % 3 === 0 : variant === 1 ? i === -1 || i === 0 : j === 1 || j === 5;
            const c = i === -6 || i === 5 || motif ? sail : linen;
            const u = i / 6,
              w = (i + 1) / 6,
              v = j / 7,
              t = (j + 1) / 7;
            f.face(
              c,
              [point(u, v), point(w, v), point(w, t), point(u, t)],
              undefined,
              [0.814, 0.996, 1, 0.835],
            );
          }
      }
      if (variant === 2) {
        for (let j = 0; j < 8; j++) {
          const point = (u) => [x + 0.41 * Math.sin(pi * u), 1.854, z - a * (1.751 + u * 2.623)];
          f.face(j === 0 || j === 7 ? sail : linen, [
            [x, 5.34, z - a * 1.46],
            point(j / 8),
            point((j + 1) / 8),
          ]);
        }
        f.beam(0x8c6b43, [x + 0.174, 1.841, z - a * 1.737], [x, 1.803, z - a * 4.374], 0.057);
        for (let j = 0; j < 5; j++) {
          const u = j / 4;
          f.beam(
            0x98764d,
            [x, 5.34, z - a * 1.46],
            [x + 0.41 * Math.sin(pi * u), 1.854, z - a * (1.751 + u * 2.623)],
            j === 0 || j === 4 ? 0.029 : 0.011,
          );
        }
      }
      f.beam(post, [x, 0.965, z - a * 2.281], [x, 1.79, z - a * 4.789], 0.118);
      f.beam(blackened, [x, 1.79, z - a * 4.789], [x, 5.766, z - a * 1.36], 0.024);
      const shade = Art.shadow(6.24, 10, 0.81);
      shade.position.set(x, -0.079, z);
      f.group.add(shade);
    }
    function skiff(f, x, z, angle) {
      const strakes = [
        [-1.99, 0.009, 0.465],
        [-1.07, 0.591, 0.279],
        [0, 0.67, 0.207],
        [1.07, 0.591, 0.281],
        [1.87, 0.292, 0.37],
      ];
      const point = (u, h, v) => [
        x + u * Math.cos(angle) + v * Math.sin(angle),
        h,
        z + v * Math.cos(angle) - u * Math.sin(angle),
      ];
      for (const d of [-1, 1]) {
        for (let i = 1; i < strakes.length; i++) {
          const [a, v, y] = strakes[i - 1],
            [b, w, k] = strakes[i];
          f.face(oak, [
            point(v * d, y, a),
            point(w * d, k, b),
            point(w * 0.6 * d, -0.11, b),
            point(v * 0.6 * d, -0.11, a),
          ]);
          f.beam(pine, point(v * d, y, a), point(w * d, k, b), 0.087);
          f.face(char, [
            point(0, 0.02, a),
            point(v * d * 0.72, 0.02, a),
            point(w * d * 0.72, 0.02, b),
            point(0, 0.02, b),
          ]);
        }
        const h = d * 0.819;
        f.beam(oak, point(-0.58, 0.202, h), point(0.58, 0.202, h), 0.205);
        f.beam(post, point(d * 0.26, 0.324, 1.17), point(-d * 0.38, 0.362, -0.934), 0.057);
        f.beam(pine, point(-d * 0.38, 0.362, -0.934), point(-d * 0.512, 0.373, -1.404), 0.148);
      }
      const [, beam, rim] = strakes[2];
      return point(-Math.sign(x) * beam, rim, 0);
    }
    function beacon(f, x, z) {
      f.turn(
        block,
        x,
        0,
        z,
        [
          [-0.19, 1.62],
          [0.408, 1.54],
          [0.61, 1.417],
          [1.05, 1.207],
          [1.17, 1.207],
        ],
        1,
        10,
      );
      f.turn(
        ashlar,
        x,
        0,
        z,
        [
          [1.15, 1.06],
          [4.72, 0.711],
          [4.85, 0.711],
        ],
        1,
        10,
      );
      for (let i = 0; i < 3; i++) {
        const y = 1.32 + i * 1.217,
          r = 1.069 - 0.121 * i;
        f.turn(
          red,
          x,
          y,
          z,
          [
            [0, r],
            [0.515, r - 0.051],
          ],
          1,
          10,
        );
      }
      f.rod(cut, x, 4.87, z, 2.161, 0.3, 2.161);
      f.rod(lit(0xffde94), x, 5.41, z, 1.235, 0.978, 1.235);
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        const u = Math.sin(a),
          v = Math.cos(a);
        f.box(iron, x + u * 0.631, 5.41, z + v * 0.631, 0.088, 1.12, 0.094);
        f.rod(iron, x + u * 0.98, 5.196, z + v * 0.98, 0.059, 0.585, 0.061);
        f.box(iron, x + u * 0.934, 2.697, z + v * 0.934, 0.211, 0.449, 0.148, 0, a);
        f.box(glass, x + u * 1.013, 2.697, z + v * 1.013, 0.097, 0.329, 0.044, 0, a);
      }
      f.hoop(bronze, x, 5.461, z, 0.991, 0.041, pi / 2);
      f.turn(
        iron,
        x,
        0,
        z,
        [
          [5.953, 0.962],
          [6.083, 0.952],
          [6.994, 0.12],
          [7.328, 0.062],
        ],
        1,
        10,
      );
      f.rock(trim, x, 7.54, z, 0.216, 0.754, 0.226);
      f.glow(x, 5.42, z + 0.695, 0xff9236, 6.7, 0.96);
    }
    function breakwaters(f) {
      const rand = Art.random(330);
      for (const d of [-1, 1]) {
        const z = 21.217 * d;
        for (let i = -18; i <= 18; i++) {
          const tide = rand() * 0.18;
          f.box(block, i, 0.099, z, 0.992, 0.666, 0.808);
          f.box(cut, i, 0.441, z, 0.982, 0.147, 0.957);
          if (i && i % 4 === 0) f.box(granite, i, 0.628, z, 0.428, 0.606, 0.746);
          if (Math.abs(i) > 3) {
            f.rock(granite, i, 0.026, z + d * (0.619 + tide), 1.551, 0.561, 1.446, 0, tide * 5);
            if (i % 6 === 0) lantern(f, i, z, 1.786);
          }
        }
        for (let i = 0; i < 25; i++)
          f.box(i % 2 ? pine : oak, 0.036, 0.433, z + d * (0.27 + 0.267 * i), 4.38, 0.16, 0.263);
        const edge = 2.073;
        for (const side of [-1, 1]) {
          const x = side * edge;
          for (let i = 0; i < 7; i++) {
            f.rod(post, x, 0.286, z + i * d, 0.256, 1.267, 0.259);
            f.rod(iron, x, 0.811, z + i * d, 0.283, 0.11, 0.281);
          }
          lantern(f, x, z + d * 6.589, 2.59);
          barrel(f, x * 0.612, z + d * 2.061, 0.526, 0.312);
          crate(f, x * 0.617, z + d * 4.71, 0.526, 0.927);
        }
        const near = skiff(f, -3.467 * d, z + d * 3.21, 0.143);
        const far = skiff(f, 4.28 * d, z + d * 4.81, -0.63);
        Art.quarterwork?.mooring(f, -edge * d, z, d, 3, near);
        Art.quarterwork?.mooring(f, edge * d, z, d, 5, far);
        for (const side of [-1, 1]) {
          const x = side * (11.4 + rand() * 2.04),
            zz = (32.27 + rand() * 3.38) * d;
          for (let j = 0; j < 21; j++) {
            const a = (j * tau) / 21,
              r = 0.613 + rand() * 3.26;
            const h = 1.61 + rand() * 1.68;
            f.rock(
              granite,
              x + Math.sin(a) * r,
              0.185 - r * 0.099,
              zz + Math.cos(a) * r,
              h,
              h * 0.87,
              h * 1.213,
              0,
              a,
            );
            const k = r + 1.34;
            f.rock(
              tile(4, 0x5e8d97),
              x + Math.sin(a) * k,
              -0.11,
              zz + Math.cos(a) * k,
              1.29,
              0.28,
              1.398,
              0,
              a,
            );
          }
          if (side === d) beacon(f, x, zz);
          else {
            for (let i = 0; i < 6; i++) {
              const tx = x + rand() * 3.3 - 1.6,
                tz = zz + rand() * 3.3 - 1.6;
              f.turn(
                granite,
                tx,
                0,
                tz,
                [
                  [-0.14, 1.089],
                  [2.04 + rand() * 4, 0.57],
                  [5.79, 0.024],
                ],
                1,
                5,
              );
            }
          }
        }
      }
    }
    function harbor(f) {
      sea(f);
      breakwaters(f);
      for (const s of [-1, 1]) {
        const x = s * 19;
        for (let i = -21; i <= 21; i++) {
          f.box(block, x, 0.128, i, 0.73, 0.816, 0.982);
          f.box(cut, x, 0.555, i, 0.893, 0.139, 0.984);
          if (i % 5 === 0) {
            const lightX = x + s * 0.957;
            f.rod(post, lightX, 0.199, i, 0.347, 1.47, 0.347);
            lantern(f, lightX, i, 2.39);
          }
          if (i % 4 === 0) {
            f.rod(oak, x + s * 0.593, 0.287, i, 0.373, 1.023, 0.372);
            f.rod(iron, x + s * 0.593, 0.675, i, 0.401, 0.088, 0.41);
          }
        }
        for (const k of [-1, 1]) {
          const zz = k * 5.65;
          skiff(f, x + s * 2.02, zz, s * k * 0.26);
          f.sweep(
            0x927453,
            [
              [x + s * 0.59, 0.71, k * 4, 0.04],
              [x + s * 1.24, 0.175, k * 4.61, 0.03],
              [x + s * 1.81, 0.33, zz, 0.03],
            ],
            6,
          );
        }
        // Connect the three berths with a raised plank walk along the
        // coping. Keep the lamps and mooring posts outside its clear lane.
        for (let j = -60; j <= 60; j++) {
          const p = j * 0.343;
          f.box(j % 3 === 0 ? pine : oak, x + s * 0.097, 0.639, p, 1.697, 0.142, 0.333);
          if (j % 3 === 0)
            for (const edge of [-1, 1])
              f.rod(iron, x + s * 0.097 + edge * 0.723, 0.715, p, 0.051, 0.028, 0.051);
        }
        for (const r of [-1, 1]) f.box(post, x + s * 0.1 + r * 0.695, 0.5, 0, 0.218, 0.216, 41.24);
        for (const z of [-19.33, -15, -10.42, -2.34, 0.614, 6.25, 11.668, 19.95]) {
          for (let j = 0; j < 3; j++)
            f.box(j % 2 ? oak : pine, x - s * (0.88 + j * 0.292), 0.446 - 0.176 * j, z, 0.316, 0.233, 1.27);
        }
        let index = 0;
        for (const z of [-10.42, 0.614, 11.668]) {
          for (let i = 0; i < 18; i++) {
            const u = x + s * (0.31 + i * 0.31);
            f.box(i % 2 ? pine : oak, u, 0.25, z, 0.295, 0.257, 2.148);
            if (i % 4 === 0) {
              for (const d of [-1, 1]) {
                f.rod(post, u, 0.311, z + d * 0.97, 0.292, 1.217, 0.293);
                f.rod(bronze, u, 0.783, z + d * 0.97, 0.315, 0.077, 0.315);
                if (i < 16)
                  f.sweep(
                    oak,
                    [
                      [u, 0.731, z + d * 0.961, 0.042],
                      [u + s * 0.61, 0.477, z + d * 0.971, 0.04],
                      [u + s * 1.24, 0.731, z + d * 0.961, 0.042],
                    ],
                    5,
                  );
              }
            }
          }
          crate(f, x + s * 2.471, z + 0.536, 0.386, 0.64);
          barrel(f, x + s * 4.61, z - 0.404, 0.389, 0.289);
          // The middle east berth is rebuilt by View.city as the shipwright
          // changes the flagship, independently of the permanent quay.
          if (s === -1 || index !== 1) ship(f, x + s * 7.49, z, s, index);
          index++;
          // A gangway spans the water gap from the tip of each pier.
          for (let j = 0; j < 7; j++) {
            const u = j / 6;
            f.box(
              pine,
              x + s * (5.35 + 1.127 * u),
              0.444 + 0.441 * u,
              z - 0.488,
              0.216,
              0.078,
              0.736,
              0,
              0,
              s * 0.37,
            );
          }
        }
      }
    }
    const townKit = {
      canvas,
      harvest,
      slate,
      barrel,
      crate,
      lantern,
      lamp,
      flag,
      tower,
      pane,
      aperture,
      arch,
      door,
      awning,
      stacks,
      planter,
      lodge,
      block,
      ashlar,
      granite,
      cut,
      cream,
      post,
      oak,
      pine,
      char,
      iron,
      trim,
      bronze,
      dark,
      linen,
      crimson,
      red,
      glass,
      ember,
    };
    return { barrel, lantern, flag, tower, house, gate, harbor, ship, waveNoise, townKit };
  })(),
);
