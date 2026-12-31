"use strict";
// Architecture and floor inlays for the three expedition arenas.
Object.assign(
  Art,
  (() => {
    const { T, pi, tau, lit, ice, alloy, tile, random, polar, band, pine } = Art;
    const stone = tile(2, 0xadaeb6),
      limestone = tile(2, 0xe2d1bb),
      granite = tile(4, 0x8b909c),
      oak = tile(0, 0x8c705b),
      brass = alloy(0xb48a50),
      iron = alloy(0x373748),
      silver = alloy(0x7993ac);
    // Recessed waymarks are part of the walkway. A circular brass
    // setting reads as masonry even when seen from a grazing angle.
    function waymark(f, angle, color) {
      const stone = tile(4, 0x363848, 0.84);
      const gem = new T.Color(color).multiplyScalar(0.45);
      const at = (a, r, y) => {
        const p = polar(8.53, angle, y * 0.3);
        p[0] += Math.sin(angle + a) * r;
        p[2] += Math.cos(angle + a) * r;
        return p;
      };
      const band = (m, a, b, l, r, y, high = y) =>
        f.face(m, [at(a, l, y), at(a, r, high), at(b, r, high), at(b, l, y)]);
      for (let i = 0; i < 24; i++) {
        const a = (i * tau) / 24,
          b = ((i + 1) * tau) / 24;
        band(iron, a, b, 0.082, 0.502, 0.0197);
        band(i % 3 === 0 ? iron : brass, a, b, 0.424, 0.465, 0.023, 0.0206);
        band(stone, a, b, 0.201, 0.391, 0.022);
        band(brass, a, b, 0.149, 0.178, 0.025, 0.023);
        const paint = lit(gem.clone().multiplyScalar(i < 11 ? 0.79 : 1));
        f.face(paint, [at(a, 0, 0.03), at(a, 0.107, 0.026), at(b, 0.107, 0.026)]);
        if (i % 3 === 0) {
          const w = i % 6 ? 0.327 : 0.393;
          f.face(brass, [
            at(a, 0.201, 0.027),
            at(a - 0.13, 0.272, 0.026),
            at(a, w, 0.024),
            at(a + 0.13, 0.272, 0.026),
          ]);
        }
      }
    }
    function seal(f, zone) {
      const rand = random(854),
        color = [0x87efb1, 0xff9542, 0x7cd6ff][zone],
        hot = zone === 1;
      const trim = [0xb7bc8d, 0xe7945c, 0xc7dfef][zone];
      const border = [0x4f7260, 0x5f413d, 0x4b698b][zone];
      // A standing sole rests 11 mm above the reference plane. Keep the
      // whole setting below 9 mm, including the outside paving markers.
      for (const [r, w, n] of [
        [3.12, 0.28, 36],
        [6.37, 0.16, 64],
        [8.24, 0.63, 56],
        [9.05, 0.26, 64],
        [10.27, 0.51, 84],
      ]) {
        band(f, 0x141219, r - 0.025, r + w + 0.025, 0.0016, n);
        band(f, () => tile(4, border, 1.14 + rand()), r, r + w, 0.0031, n, 0.014, [0.8, 0.78, 1, 1]);
        band(f, tile(5, trim, 1.8), r, r + 0.046, 0.0044, n, 0.024);
        if (n === 56 || hot)
          band(
            f,
            lit(new T.Color(color).multiplyScalar(hot ? 0.68 : 0.36)),
            r + w + 0.062,
            r + w + 0.079,
            0.0043,
            84,
            0.07
          );
      }
      // A hairline of coloured glass set into dark metal. Only the centre
      // catches light continuously. Individual sockets keep their worn lips.
      const metal = tile(5, trim, 2.32);
      const bronze = tile(5, hot ? 0xbd7947 : 0xae905f, 1.7);
      const enamel = lit(new T.Color(color).multiplyScalar(0.492));
      const patina = tile(5, border, 1.48);
      const distress = random(84702 + zone);
      for (const [r, s] of [
        [3.055, 3.086],
        [3.391, 3.431],
      ]) {
        band(f, patina, r - 0.012, s + 0.012, 0.0053, 60, 0.035, [0.41, 1.03, 0.83, 0.46]);
        for (let i = 0; i < 60; i++) {
          const a = ((i + 0.082) * tau) / 60,
            b = ((i + 0.918) * tau) / 60;
          const q = 0.62 + 0.35 * distress();
          const inner = polar(r, a, 0.0065),
            outer = polar(s, a, 0.0065);
          const innerB = polar(r, b, 0.0065),
            outerB = polar(s, b, 0.0065);
          const ridge = polar(r + (s - r) * q * 0.6, a, 0.0078),
            end = polar(r + (s - r) * 0.615, b, 0.0078);
          f.face(enamel, [inner, ridge, end, innerB], undefined, [0.18, q * 1.47, 0.86, 0.27]);
          f.face(metal, [ridge, outer, outerB, end], undefined, [1.16, 0.45, 0.48, 0.84]);
        }
      }
      for (let i = 0; i < 48; i++) {
        const a = (i * tau) / 48,
          major = i % 6 === 0;
        const tip = (r, da, y) => polar(r, a + da, y);
        const w = major ? 0.037 : 0.0115;
        const corners = [
          tip(3.127, 0, 0.0054),
          tip(3.25, -w, 0.0054),
          tip(3.368, 0, 0.0054),
          tip(3.25, w, 0.0054),
        ];
        if (major) {
          // Eight coloured lozenges survive as the battle bearings.
          // A continuous bronze rim encloses the four facets of each stone.
          const inset = [
            tip(3.156, 0, 0.0066),
            tip(3.25, -0.026, 0.0066),
            tip(3.341, 0, 0.0066),
            tip(3.25, 0.026, 0.0066),
          ];
          const centre = tip(3.231, -0.004, 0.0089);
          for (let j = 0; j < 4; j++) {
            const k = (j + 1) % 4;
            f.face(
              j & 1 ? bronze : metal,
              [corners[j], corners[k], inset[k], inset[j]],
              undefined,
              [0.34, 0.73, 1.33, 1.16]
            );
            f.face(enamel, [inset[j], inset[k], centre], undefined, [
              0.23,
              0.49,
              [0.77, 1.32, 1.08, 0.46][j],
            ]);
          }
        } else {
          f.face(metal, [corners[0], corners[1], corners[2]], undefined, [0.61, 1.55, 0.75]);
          f.face(bronze, [corners[0], corners[2], corners[3]], undefined, [0.42, 0.84, 0.74]);
        }
      }
      for (let i = 0; i < 32; i++) {
        const a = (i * tau) / 32;
        if (!(i % 4)) waymark(f, a, color);
        for (const s of [-1, 1]) {
          const at = a + s * 0.062;
          f.face(metal, [
            polar(8.39, at - 0.01, 0.0057),
            polar(8.78, at - 0.002, 0.0057),
            polar(8.78, at + 0.007, 0.0057),
            polar(8.39, at + 0.001, 0.0057),
          ]);
        }
      }
      // The inner seal is recessed into the pavement material.
    }
    function brazier(f, x, z, h, zone) {
      const c = [0xff9a44, 0xff6423, 0xffae6b][zone];
      f.turn(
        stone,
        x,
        0,
        z,
        [
          [0, 0.77],
          [0.19, 0.77],
          [0.27, 0.703],
          [0.39, 0.604],
          [0.54, 0.513],
          [h - 0.28, 0.44],
          [h - 0.24, 0.58],
          [h, 0.61],
        ],
        1,
        8,
      );
      for (const y of [0.426, h - 0.236, h - 0.086]) f.rod(iron, x, y, z, 1.263, 0.085, 1.263);
      f.turn(
        zone === 2 ? alloy(0x6c89a3) : brass,
        x,
        h,
        z,
        [
          [0, 0.384],
          [0.23, 0.58],
          [0.272, 0.601],
          [0.346, 0.653],
          [0.427, 0.622],
        ],
        1,
        10,
      );
      f.rod(lit(c), x, h + 0.373, z, 1.08, 0.024, 1.08);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8,
          dx = Math.sin(a),
          dz = Math.cos(a);
        f.rod(iron, x + 0.492 * dx, h * 0.51, z + 0.492 * dz, 0.096, h * 0.86, 0.096);
        f.tip(iron, x + 0.524 * dx, h + 0.46, z + 0.524 * dz, 0.148, 0.46, 0.138, dx * 0.11);
        // Coals stay solid when looking down into the live flame.
        const r=i%3===0?.257:.386;
        f.rock(granite,x+r*dx,h+.385,z+r*dz,.228,.136,.251,.18,a);
        f.rock(lit(c),x+.78*r*dx,h+.446,z+.78*r*dz,.165,.04,.094,.14,a+.217);
      }
      f.glow(x, h + 0.686, z + 0.23, c, 3.39, 0.67);
    }
    // A mineral has a tapered, irregular section and separate split faces at its
    // termination. Keep planes sharp, with the chips lit from within at the tip.
    function crystal(f, x, y, z, h, r, dx, dz, rand) {
      const foot = [],
        shoulder = [],
        tip = [x + dx, y + h, z + dz];
      const phase = rand() * tau;
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6 + phase,
          u = Math.sin(a) * r,
          v = Math.cos(a) * r;
        const m = 0.71 + rand() * 0.18;
        foot.push([x + u * 1.13, y, z + v * 1.13]);
        shoulder.push([x + dx * m + u * 0.81, y + h * m, z + dz * m + v * 0.81]);
      }
      const tints = [0x74cadf, 0x408ab9, 0x346196, 0x596e9b, 0x5397c5, 0x4683ad];
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6,
          a = foot[i],
          b = foot[j],
          c = shoulder[j],
          d = shoulder[i];
        f.face(ice(tints[i]), [a, b, c, d], undefined, [0.052, 0.097, 0.65, 0.46]);
        f.face(
          ice(i % 2 ? 0xb9f6ff : 0x6bbce0),
          [d, c, tip],
          [
            [0, 0],
            [1, 0],
            [0.5, 1],
          ],
          [0.26, 0.59, 1],
        );
      }
    }
    function geode(f, x, z, h, rand) {
      const dx = rand() - 0.5,
        dz = rand() - 0.5;
      crystal(f, x, 0.17, z, h, 0.396 + rand() * 0.26, dx * h * 0.45, dz * h * 0.49, rand);
      for (let j = 0; j < 4; j++) {
        const a = j * pi * 0.5 + rand() * 0.81,
          u = Math.sin(a),
          v = Math.cos(a),
          s = h * (0.32 + rand() * 0.53);
        crystal(
          f,
          x + u * 0.53,
          0.36,
          z + v * 0.53,
          s,
          0.167 + rand() * 0.202,
          u * s * 0.44,
          v * s * 0.39,
          rand,
        );
      }
    }
    function basalt(f, x, z, h, r, rand) {
      const low = [],
        edge = [],
        cap = [],
        phase = rand() * tau,
        tilt = h * (rand() - 0.5) * 0.33;
      for (let i = 0; i < 6; i++) {
        const a = phase + (i * tau) / 6,
          u = Math.sin(a) * r,
          v = Math.cos(a) * r,
          y = h * (0.89 + rand() * 0.11);
        low.push([x + u, -0.28, z + v]);
        edge.push([x + tilt + u * 0.85, y - 0.11, z + v * 0.85]);
        cap.push([x + tilt + u * 0.69, y, z + v * 0.69]);
      }
      const skin = tile(4, 0x796463),
        crust = tile(4, 0x927774);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        f.face(skin, [low[i], low[j], edge[j], edge[i]], undefined, [0.33, 0.49, 0.83, 0.98]);
        f.face(crust, [edge[i], edge[j], cap[j], cap[i]]);
        f.face(skin, [cap[i], cap[j], [x + tilt, h * 0.95, z]]);
      }
      // A winding crack follows the actual face. Its core stays narrower than
      // the dark-red margin, including on a tilted column.
      if (rand() < 0.42) return;
      const i = Math.floor(rand() * 6),
        j = (i + 1) % 6;
      const point = (s, t) =>
        low[i].map(
          (v, k) => ((1 - s) * v + s * low[j][k]) * (1 - t) + ((1 - s) * edge[i][k] + s * edge[j][k]) * t,
        );
      const path = Array.from({ length: 8 }, (_, i) => [
        ...point(0.25 + rand() * 0.44, i / 7),
        0.041 - i * 0.004,
      ]);
      f.sweep(lit(0xe74b0d), path, 5);
      f.sweep(
        lit(0xffbe45),
        path.map(([u, y, v, r]) => [
          u + 0.026 * Math.sign(u - x - (tilt * y) / h),
          y,
          v + 0.024 * Math.sign(v - z),
          r * 0.42,
        ]),
        4,
      );
    }
    function lancet(f, x, y, z, angle, w, h, color) {
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const project = (u, v, d = 0) => [x + u * dx + d * dz, y + v, z - u * dz + d * dx];
      const rise = Math.min(w * 1.8, h * 0.42),
        top = h - rise;
      const frame = w * 0.097;
      const glass = lit(color);
      for (const s of [-1, 1]) {
        const points = [
          project((s * w) / 2, 0),
          project((s * w) / 2, top),
          project(s * w * 0.345, top + rise * 0.56),
          project(0, h),
        ];
        for (let i = 0; i < 3; i++) {
          f.beam(silver, points[i], points[i + 1], frame, frame * 1.61);
          f.face(glass, [project(0, 0), points[i], points[i + 1]], undefined, [
            0.19,
            0.54 + i * 0.13,
            0.75 + i * 0.12,
          ]);
        }
      }
      f.beam(iron, project(-w * 0.62, 0), project(w * 0.62, 0), frame * 1.44, frame * 2.33);
      const t = w * 0.052;
      f.beam(iron, project(0, 0, 0.017), project(0, h, 0.017), t);
      const n = Math.round(top / w);
      for (let i = 0; i < n; i++) {
        const a = (i * top) / n,
          b = ((i + 1) * top) / n;
        for (const s of [-1, 1]) {
          const m = project(s * w * 0.49, (a + b) / 2, 0.023);
          f.beam(iron, project(0, a, 0.023), m, t);
          f.beam(iron, m, project(0, b, 0.023), t);
        }
      }
      f.rock(brass, ...project(0, top, 0.044), w * 0.25, w * 0.331, w * 0.19);
    }
    function spire(f, x, y, z, a, rand) {
      const slate = tile(3, 0x5e91c4, 1.69);
      f.turn(
        silver,
        x,
        y,
        z,
        [
          [0, 0.89],
          [0.12, 1.08],
          [0.213, 1.08],
          [0.272, 1.01],
        ],
        1,
        8,
        0,
        a,
      );
      for (let i = 0; i < 8; i++) {
        const ang = a + (tau * i) / 8,
          ang2 = ang + tau / 8;
        const pt = (u, r, h) => [x + Math.sin(u) * r, y + h, z + Math.cos(u) * r];
        // Overlapping courses of ridge tile turn up just above the eaves.
        for (let j = 0; j < 4; j++) {
          const r = [1.074, 0.795, 0.548, 0.341, 0.103][j],
            s = [0.75, 0.506, 0.297, 0.103][j];
          const low = 0.25 + j * 0.63;
          f.face(
            slate,
            [pt(ang, r, low), pt(ang2, r, low), pt(ang2, s, low + 0.67), pt(ang, s, low + 0.67)],
            undefined,
            [0.84, 0.92, 0.68, 0.62],
          );
          f.beam(silver, pt(ang, r, low), pt(ang, s, low + 0.68), 0.049);
          f.beam(j === 0 ? brass : iron, pt(ang, r, low), pt(ang2, r, low), 0.041);
        }
        if (!(i % 2)) {
          f.turn(
            silver,
            ...pt(ang, 0.905, 0.08),
            [
              [0, 0.155],
              [0.27, 0.117],
              [0.43, 0.146],
              [0.99, 0.006],
            ],
            1,
            7,
          );
        } else {
          const p = pt(ang, 1.027, 0);
          crystal(f, p[0], p[1], p[2], -0.27 - rand() * 0.35, 0.088, 0, 0, rand);
        }
      }
      f.rod(brass, x, y + 2.756, z, 0.24, 0.341, 0.24);
      crystal(f, x, y + 2.832, z, 0.64, 0.179, 0, 0, rand);
      f.glow(x, y + 3.026, z, 0x62e4ff, 1.38, 0.58);
    }
    function citadel(f, rand) {
      for (let i = 0; i < 6; i++) {
        const x = 4.36 * (i - 2.5);
        const z = -12.93 + Math.abs(x) * 0.242;
        f.box(tile(2, 0x7f8fad), x, 4.45, z, 4.6, 9, 1.3);
        for (const h of [0.54, 1.41, 7.74, 8.81]) {
          f.box(silver, x, h, z, 4.65, 0.18, 1.62);
          f.box(stone, x, h - 0.21, z, 4.62, 0.22, 1.51);
        }
        for (const s of [-1, 1]) {
          f.box(stone, x + s * 1.82, 4.45, z + 0.564, 0.61, 9.46, 1.13);
          f.box(silver, x + s * 1.82, 4.43, z + 1.12, 0.224, 9.47, 0.181);
          f.turn(
            stone,
            x + s * 1.82,
            0,
            z + 0.867,
            [
              [0, 0.589],
              [1, 0.59],
              [2, 0.45],
              [2.16, 0.48],
              [2.3, 0.32],
              [6.2, 0.29],
              [6.4, 0.38],
              [6.5, 0.29],
              [8.89, 0.258],
            ],
            1,
            8,
          );
          for (let j = 0; j < 5; j++) {
            const a = j * pi * 0.099,
              b = (j + 1) * pi * 0.099;
            const p = (u) => [x + s * 1.43 * Math.cos(u), 5.29 + 2.18 * Math.sin(u), z + 0.91];
            f.beam(limestone, p(a), p(b), 0.191, 0.31);
            f.rock(silver, ...p(a), 0.221, 0.274, 0.47);
          }
        }
        for (let j = -1; j <= 1; j++) {
          lancet(
            f,
            x + j * 0.802,
            1.56,
            z + 0.689,
            0,
            0.689,
            5.25 - Math.abs(j) * 1.13,
            j ? 0x4a91cd : 0x72edff,
          );
        }
        for (let j = -2; j <= 2; j++) {
          const u = x + j * 0.83;
          f.box(stone, u, 9.16, z, 0.496, 0.68, 1.32);
          f.box(limestone, u, 9.53, z, 0.66, 0.127, 1.458);
          if (j !== 0) crystal(f, u, 9.46, z + 0.7, -0.41 - rand() * 0.76, 0.132, 0, 0, rand);
        }
        f.glow(x, 4.33, z + 1.24, 0x5ecbff, 5.03, 0.47);
      }
    }
    function fetters(f, x, z, a, h) {
      const plate = tile(5, 0xd3914e, 2.2);
      for (const height of [0.71, h * 0.698, h + 0.17]) {
        f.turn(
          iron,
          x,
          height,
          z,
          [
            [-0.196, 0.884],
            [-0.115, 0.93],
            [0.161, 0.93],
            [0.212, 0.84],
          ],
          1,
          8,
          0,
          a + pi / 8,
        );
        f.turn(
          plate,
          x,
          height,
          z,
          [
            [-0.12, 0.941],
            [0.11, 0.941],
          ],
          1,
          8,
          0,
          a + pi / 8,
        );
        f.turn(
          lit(0xff750e),
          x,
          height,
          z,
          [
            [-0.028, 0.949],
            [0.028, 0.949],
          ],
          1,
          8,
          0,
          a + pi / 8,
        );
        for (let i = 0; i < 8; i++) {
          const b = a + (i * pi) / 4;
          f.rock(iron, x + Math.sin(b) * 0.866, height, z + Math.cos(b) * 0.866, 0.174, 0.228, 0.182);
        }
      }
      for (let j = 0; j < 4; j++) {
        const b = a + (j * pi) / 2;
        const p = (u, d, v) => [
          x + Math.cos(b) * u + Math.sin(b) * d,
          v,
          z - Math.sin(b) * u + Math.cos(b) * d,
        ];
        for (const d of [-1, 1]) f.beam(iron, p(d * 0.486, 0.59, 0.29), p(d * 0.486, 0.59, h + 0.281), 0.107);
        f.box(iron, ...p(0, 0.597, h * 0.424), 0.67, 0.93, 0.168, 0, b);
        for (let k = -1; k < 2; k++) {
          f.light(0xf36c1c, ...p(0.181 * k, 0.69, h * 0.424), 0.089, k === 0 ? 0.728 : 0.55, 0.033, 0, b);
        }
        f.sweep(
          iron,
          [
            [...p(0, 0.581, h + 0.22), 0.213],
            [...p(0, 0.647, h + 0.63), 0.144],
            [...p(0, 0.793, h + 1), 0.023],
          ],
          6,
        );
        f.rock(plate, ...p(0, 0.639, h + 0.443), 0.413, 0.141, 0.423);
      }
      f.turn(
        iron,
        x,
        h + 0.31,
        z,
        [
          [0, 0.573],
          [0.088, 0.476],
          [0.186, 0.429],
          [0.213, 0.44],
        ],
        1,
        12,
      );
      f.rod(lit(0xff6721), x, h + 0.543, z, 0.71, 0.045, 0.71);
      f.glow(x, h + 0.68, z, 0xff4d0a, 2.49, 0.61);
      if (z > 5.7) return;
      // Anchored at two adjacent pillar collars. Each link alternates its plane.
      const b = a + tau / 10;
      const endX = Math.sin(b) * 11.94,
        endZ = Math.cos(b) * 11.94;
      if (endZ > 8) return;
      const link = new T.TorusGeometry(0.147, 0.036, 5, 12);
      for (let i = 0; i <= 30; i++) {
        const u = i / 30,
          y = h * 0.698 - 0.88 * 4 * u * (1 - u);
        const rx = i % 2 ? pi / 2 : 0,
          ry = i % 2 ? 0 : (a + b) * 0.5;
        f.mesh(
          link,
          i % 7 === 0 ? brass : alloy(0x62585a),
          x + (endX - x) * u,
          y,
          z + (endZ - z) * u,
          1,
          1,
          0.94,
          rx,
          ry,
          0,
        );
      }
    }
    function overgrowth(f, x, z, h, a, rand) {
      const p = (u, d, v) => [x + Math.cos(a) * u + Math.sin(a) * d, v, z - Math.sin(a) * u + Math.cos(a) * d];
      f.turn(
        tile(4, 0x79947d),
        x,
        h + 0.33,
        z,
        [
          [0, 0.98],
          [0.128, 1.03],
          [0.31, 0.868],
          [0.345, 0.039],
        ],
        1,
        8,
      );
      for (let i = 0; i < 5; i++) {
        const root = [],
          ang = (i * tau) / 5 + a;
        for (let j = 0; j <= 12; j++) {
          const y = (j * (h + 0.602)) / 12,
            b = ang + (2.195 * j) / 12 + 0.16 * Math.sin(j);
          const r = j === 0 ? 1.469 : j < 11 ? 0.803 : 1.043;
          const u = x + Math.sin(b) * r,
            v = z + Math.cos(b) * r;
          const thickness = (i % 2 ? 0.05 : 0.136) * (1.23 - (0.684 * j) / 12);
          root.push([u, y, v, thickness]);
          if (j % 3 === 0 || rand() < 0.26) {
            const seed = Math.floor(25312 * x + 20318 * z + y * 117) + i * 411 + j;
            Art.churchyard.shoots(f, u, y - 0.079, v, 0.38 + rand() * 0.61, 0.33 + rand() * 0.37, seed);
          }
        }
        f.sweep(i % 2 ? oak : tile(0, 0x75624a), root, 7);
      }
      for (let i = 0; i < 4; i++) {
        const b = a + (i * pi) / 2,
          u = x + 0.62 * Math.sin(b),
          v = z + 0.62 * Math.cos(b);
        f.hoop(brass, u, h * 0.56, v, 0.31, 0.045, 0, b);
        for (let j = 0; j < 4; j++) {
          const d = b + (j * pi) / 2;
          f.rock(lit(0x61c998), u, h * 0.56, v, 0.133, 0.39, 0.132, 0.33 * Math.cos(d), 0, -0.33 * Math.sin(d));
        }
      }
      for (const s of [-1, 1]) {
        f.sweep(
          oak,
          [
            [...p(0.68 * s, -0.57, h * 0.68), 0.126],
            [...p(0.49 * s, -0.56, h + 0.87), 0.184],
            [...p(0.92 * s, -0.48, h + 1.24), 0.081],
            [...p(0.87 * s, -0.56, h + 1.84), 0.004],
          ],
          7,
        );
        f.sweep(
          oak,
          [
            [...p(0.74 * s, -0.51, h + 1.06), 0.104],
            [...p(1.34 * s, -0.48, h + 1.46), 0.006],
          ],
          6,
        );
      }
    }
    function pier(f, x, z, a, h, zone, rand) {
      const hot = zone === 1,
        frozen = zone === 2,
        cap = hot ? iron : frozen ? silver : brass;
      const count = Math.ceil(h / 0.62),
        gap = h / count;
      for (let i = 0; i < count; i++) {
        f.box(hot ? granite : stone, x, (i + 0.5) * gap, z, 1.16, gap - 0.013, 1.16, 0, a + rand() * 0.027);
      }
      for (const [height, r, s, material] of [
        [0.32, 1.64, 0.64, granite],
        [0.7, 1.41, 0.117, cap],
        [h - 0.13, 1.278, 0.13, cap],
        [h + 0.096, 1.38, 0.32, stone],
        [h + 0.24, 1.53, 0.119, cap],
        [h + 0.361, 1.568, 0.128, limestone],
      ]) {
        f.box(material, x, height, z, r, s, r, 0, a);
      }
      if (frozen) {
        for (let i = 0; i < 4; i++) {
          const b = a + (i * pi) / 2,
            dx = Math.sin(b),
            dz = Math.cos(b);
          if (h > 3) lancet(f, x + dx * 0.606, h * 0.377, z + dz * 0.606, b, 0.414, h * 0.51, 0x59cefa);
          const u = x + dx * 0.561 + dz * 0.561,
            v = z + dz * 0.561 - dx * 0.561;
          f.turn(
            silver,
            u,
            0,
            v,
            [
              [0, 0.198],
              [1, 0.188],
              [1.12, 0.104],
              [h - 0.236, 0.106],
              [h - 0.136, 0.169],
              [h, 0.185],
            ],
            1,
            6,
          );
        }
        spire(f, x, h + 0.369, z, a, rand);
      } else if (hot) fetters(f, x, z, a, h);
      else overgrowth(f, x, z, h, a, rand);
    }
    function sanctuary(f, zone, rand) {
      seal(f, zone);
      const hot = zone === 1,
        frozen = zone === 2;
      const firepots = (f.group.userData.firepots = []);
      for (let i = 0; i < 46; i++) {
        const a = (i * tau) / 46,
          r = 13.8 + rand() * 1.89;
        const x = Math.sin(a) * r,
          z = Math.cos(a) * r;
        const height = (1.23 + rand() * 4.1) * (z > 8 ? 0.51 : 1);
        f.rock(
          tile(4, frozen ? 0x97b1d0 : hot ? 0x685659 : 0x858c81),
          x,
          0.36,
          z,
          3.52,
          height,
          3.33,
          0.046,
          a,
        );
        if (hot) {
          for (let j = 0; j < 3; j++) {
            const u = x + (rand() - 0.5) * 1.67,
              v = z + (rand() - 0.5) * 1.56,
              h = height * (0.7 + rand() * 0.84);
            basalt(f, u, v, h, 0.44 + rand() * 0.55, rand);
          }
        } else if (frozen) {
          geode(f, x, z, height + rand() * 1.13, rand);
          if (i % 3 === 0) geode(f, x * 0.894, z * 0.894, 0.76 + rand() * 1.185, rand);
        } else if (!(i % 2)) {
          // The shoulder camera sees the spruce from below. Use the quay's
          // crosswise sprays without drawing more samples from the scene RNG.
          pine(f, x, z, height + 3.24, false, rand, 0, false, true);
        }
      }
      for (let j = 0; j < 20; j++) {
        const a = ((j + 0.5) * tau) / 20,
          x = Math.sin(a) * 11.94,
          z = Math.cos(a) * 11.94;
        if (j % 2 === 1 || j === 0 || j === 18) {
          if (zone === 0) {
            Art.churchyard.beacon(f, j, a);
            continue;
          }
          const height = z > 8 ? 1.17 : 2.7;
          brazier(f, x, z, height, zone);
          firepots.push({ x, z, y: height + 0.58 });
        } else {
          const h = z > 8 ? 1.42 : frozen ? 6.24 : hot ? 3.9 : 3.33 + rand() * 2.84;
          pier(f, x, z, a, h, zone, rand);
        }
      }
      if (zone === 0) Art.churchyard.perimeter(f);
      else for (let i = 0; i < 96; i++) {
        const a = (i * tau) / 96,
          x = Math.sin(a) * 11.21,
          z = Math.cos(a) * 11.21;
        f.box(hot ? granite : stone, x, 0.212, z, 0.719, 0.426, 0.67, 0, a);
        f.box(hot ? tile(5, 0x976347, 1.9) : limestone, x, 0.462, z, 0.711, 0.13, 0.74, 0, a);
        if (hot && i % 4 === 0) {
          f.box(iron, x * 0.973, 0.313, z * 0.973, 0.46, 0.281, 0.137, 0, a);
          f.box(lit(0xff800e), x * 0.968, 0.323, z * 0.968, 0.33, 0.127, 0.148, 0, a);
          f.rock(brass, x, 0.541, z, 0.138, 0.083, 0.138);
        }
      }
      Art.cloister.stonework(f,zone);
      if (frozen) citadel(f, rand);
    }
    return { sanctuary, crystal };
  })(),
);
