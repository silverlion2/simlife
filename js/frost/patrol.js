"use strict";
// The three guilds share the articulated pushcart rig, but carry their own
// tools. Colors and badges match the portraits, roadside post and chart.
Art.patrol = (() => {
  const { Form, T, lit, alloy, pi, tau } = Art;
  const { iron, oak, bronze, trim, granite } = Art.townKit;
  const { leaf, mount } = Art.craft;
  const C = FrostCivic,
    W = FrostWatch;
  const coats = [0x702c20, 0x235441, 0x283f57];
  const colors = [0xff963f, 0x76f1b4, 0x8ccfff];
  const copper = alloy(0xc7652b),
    brass = alloy(0xffca69),
    snow = 0xffdfa6;
  const sides = [-1, 1];
  function seal(f, id, x, y, z, r, aspect = 1) {
    f.rod(iron, x, y, z, r * 2.09, 0.041, r * 2.09 * aspect, pi / 2);
    f.rod(coats[id], x, y, z + 0.024, r * 1.84, 0.031, r * 1.84 * aspect, pi / 2);
    if (aspect === 1) f.hoop(trim, x, y, z + 0.042, r * 0.922, r * 0.084, 0, 0, 0, 12);
    else {
      const point = (t) => [
        x + r * 0.922 * Math.cos(t),
        y + r * aspect * 0.922 * Math.sin(t),
        z + 0.042,
        r * 0.076,
      ];
      f.sweep(
        trim,
        Array.from({ length: 15 }, (_, i) => point((tau * i) / 14)),
        4,
      );
    }
    const c = lit(colors[id]);
    const p = (a, b) => [x + r * a, y + r * aspect * b, z + 0.054];
    if (!id) {
      leaf(f, c, snow, p(0, -0.624), p(0.19, 0.785), r * 0.37);
      leaf(f, c, trim, p(-0.17, -0.46), p(-0.56, 0.291), r * 0.137);
      leaf(f, snow, c, p(0.16, -0.485), p(0.538, 0.313), r * 0.124);
    } else if (id === 1) {
      f.beam(c, p(0, -0.64), p(0, 0.64), r * 0.389, 0.023);
      f.beam(c, p(-0.64, 0), p(0.64, 0), r * 0.389, 0.023);
    } else {
      f.beam(c, p(-0.466, -0.58), p(0.31, 0.371), r * 0.253, 0.027);
      f.beam(c, p(-0.08, 0.651), p(0.612, 0.087), r * 0.421, 0.036);
    }
  }
  // A carter keeps the manifest in a gusseted leather case, independent
  // of the actual goods being loaded and unloaded on the cart.
  function manifest(f, close, strap, saddle, scuff, brass) {
    const n = close ? 10 : 4;
    const cut = (w, y, z, arc, v = 0) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (2 * i) / n - 1;
        return [a * w, y + v * Math.abs(a) + 0.006 * a, z + arc * a * a];
      });
    const body = [
      cut(0.114, 0.879, -0.141, 0.041),
      cut(0.121, 0.892, -0.227, 0.022),
      cut(0.135, 0.929, -0.237, 0.018),
      cut(0.138, 1.048, -0.236, 0.022),
      cut(0.131, 1.08, -0.19, 0.012),
      cut(0.119, 1.093, -0.125, 0.012),
    ];
    const lip = [
      cut(0.011, 0.937, -0.246, 0.003),
      cut(0.129, 0.982, -0.253, 0.027, 0.023),
      cut(0.137, 1.059, -0.236, 0.02, -0.006),
      cut(0.133, 1.091, -0.186, 0.011, -0.002),
    ];
    const seam = (path, depth = 0.004) =>
      f.sweep(scuff, path.map(([x, y, z]) => [x, y, z - 0.003, depth]), close ? 5 : 4);
    for (const rows of [body, lip]) {
      for (let j = 1; j < rows.length; j++) {
        const a = rows[j - 1],
          b = rows[j];
        for (let i = 0; i < n; i++)
          f.face(rows === body ? strap : saddle, [a[i], b[i], b[i + 1], a[i + 1]], undefined, [
            0.711 + 0.112 * Math.cos(i * 4.73),
            0.93,
            0.81,
            0.762,
          ]);
        if (rows !== body) continue;
        for (const end of [0, n]) {
          const side = [a[end], b[end], [b[end][0], b[end][1], -0.104], [a[end][0], a[end][1], -0.104]];
          f.face(j === 1 ? strap : saddle, end ? side : side.reverse());
        }
      }
      for (const end of [0, n]) seam(rows.map((r) => r[end]));
    }
    seam(lip[1]);
    for (const d of sides) {
      f.box(strap, 0.093 * d, 1.086, -0.182, 0.047, 0.047, 0.063, -0.162);
      f.box(brass, 0.093 * d, 1.093, -0.212, 0.051, 0.018, 0.013, -0.161);
    }
    f.rod(brass, 0, 0.972, -0.259, 0.057, 0.011, 0.057, pi / 2);
    f.rod(Art.lacquer(0x80251c), 0, 0.972, -0.269, 0.043, 0.014, 0.043, pi / 2);
    if (!close) return;
    f.box(brass, 0, 0.972, -0.277, 0.018, 0.018, 0.006, 0, 0, pi / 4);
    for (const d of sides) {
      f.rock(brass, 0.113 * d, 1.028, -0.235, 0.017, 0.018, 0.013);
      seam(body.map((r) => r[d > 0 ? n - 1 : 1]).slice(1, 3), 0.0028);
      f.box(saddle, 0.141 * d, 0.966, -0.168, 0.009, 0.021, 0.081, 0.143);
    }
    for (let j = 1; j <= n; j++) {
      const a = lip[1][j - 1],
        b = lip[1][j];
      const point = (t) => [
        a[0] + t * (b[0] - a[0]),
        a[1] + t * (b[1] - a[1]) + 0.012,
        a[2] + t * (b[2] - a[2]) - 0.003,
      ];
      f.beam(0xc8a771, point(0.11), point(0.64), 0.0026, 0.0028);
    }
  }
  // The driver bends far enough to show the nape in the inspection
  // camera. Keep the base tucked into all four collars. Narrow the throat
  // just below the jaw and give the two tendons a muted line of light.
  function throat(f, skin, id, close = false) {
    const collar = id === 0 ? 1.236 : id === 2 ? 1.259 : id === 1 ? 1.273 : 1.291;
    const waist = id === 0 ? 0.071 : 0.068;
    const rings = [
      [1.192, 0.094],
      [collar - 0.003, 0.077],
      [1.316, waist],
      [1.369, 0.081],
      [1.394, 0.078],
    ];
    if (close) {
      rings.splice(2, 0, [(1.316 + collar) / 2, waist + 0.003]);
      rings.splice(4, 0, [1.342, waist + 0.004]);
    }
    const b = f.start(skin);
    const start = b.p.length;
    f.turn(skin, 0, 0, 0, rings, 0.968, close ? 18 : 8);
    for (let i = start; i < b.p.length; i += 3) {
      const u = Math.max(0, (b.p[i + 1] - collar) / (1.394 - collar));
      const a = Math.atan2(Math.abs(b.p[i]), b.p[i + 2]) - 0.454 - 1.272 * u;
      const sinew = Math.sin(Math.PI * u) * Math.exp(-7.1 * a * a);
      const value = 0.676 - 0.248 * u + 0.148 * Math.sin(Math.PI * u) + 0.173 * sinew;
      b.p[i] *= 1 + sinew * 0.065;
      b.p[i + 2] += 0.012 * u;
      for (let k = 0; k < 3; k++) b.c[i + k] *= value;
    }
  }
  // Finish the coat from the last ring of the shoulders to the neck.
  // The welt shares both contours of the fabric. A lower crew neck lets
  // the fire officer bend to read a manometer without burying his beard.
  function tailoring(f, id, cloth, rim, close = false) {
    const n = close ? 18 : 12;
    const strip = (paint, profile) => f.turn(paint, 0, 0, 0, profile, 0.757, n);
    const shoulder = [1.203, 0.219];
    if (id === 1) {
      strip(cloth, [shoulder, [1.228, 0.164], [1.252, 0.143], [1.273, 0.107], [1.268, 0.069]]);
    } else {
      const low = id === 0,
        middle = id === 2;
      const hem = low ? [1.21, 0.201] : middle ? [1.237, 0.154] : [1.256, 0.147];
      const lip = low ? [1.225, 0.165] : middle ? [1.249, 0.145] : [1.27, 0.139];
      const height = low ? 1.236 : middle ? 1.259 : 1.291;
      strip(cloth, low ? [shoulder, hem] : [shoulder, [1.229, 0.163], hem]);
      strip(rim, [hem, [hem[0] + 0.002, hem[1] + 0.003], [lip[0] - 0.002, lip[1] + 0.004], lip]);
      strip(cloth, [lip, [height, 0.111], [height - 0.004, 0.071]]);
    }
    // Rear hip pouches stay behind the elbow during the push. Their
    // centres and clasps occupy the same place in both street rigs.
    const leather = Art.hide(0x39201f),
      flap = Art.hide(0x85502f);
    for (const d of sides) {
      f.box(leather, d * 0.17, 0.798, -0.057, 0.084, 0.151, 0.116, 0.031, -0.23 * d, -d * 0.081);
      f.box(flap, d * 0.208, 0.818, -0.062, 0.027, 0.088, 0.117, 0.031, -0.21 * d, -d * 0.122);
      f.box(rim, d * 0.226, 0.796, -0.059, 0.017, 0.026, 0.028);
      if (close) f.beam(leather, [d * 0.128, 0.883, 0.046], [d * 0.201, 0.845, -0.025], 0.034, 0.055);
    }
  }
  // The same cut, button spacing and grade marks must survive a change
  // of detail at street level. Work out the curves on the fitted coat,
  // before Art.neighbor.fit takes the wearer's measurements.
  function uniform(f, id, rank, close = false) {
    const saddle = Art.hide(0x744630),
      strap = Art.hide(0x39251f),
      brass = alloy(0xbc8c4d);
    const scuff = Art.hide(0x9e6845),
      straw = Art.pelt(0xc7a782);
    const fire = id === 0,
      medic = id === 1,
      works = id === 2,
      duty = id != null;
    const line = (paint, points) => f.sweep(paint, points, close ? 6 : 4);
    const seam = medic ? straw : scuff;
    // A waist seam and a rolled, raised edge catch the raking light.
    // Rows are height, half span, front depth, side dart, offset.
    const panel = (paint, rows, edge, thickness = 0.005, end = false) => {
      const cuts = close ? 10 : 6;
      const field = rows.map(([y, h, z, r, offset = 0], j) =>
        Array.from({ length: cuts + 1 }, (_, k) => {
          const a = (2 * k) / cuts - 1,
            fold = Math.sin(10 * a + 0.82 * j);
          return [
            offset + a * h,
            y - (1 - a * a) * (j === 0 ? 0.011 : j === rows.length - 1 ? 0.008 : 0.003),
            z - r * a * a + 0.0026 * fold,
          ];
        }),
      );
      for (let j = 1; j < field.length; j++) {
        const low = field[j],
          high = field[j - 1];
        const dark = j === 1 ? 0.683 : 1.0;
        for (let k = 1; k <= cuts; k++) {
          const crease = 0.891 + 0.084 * Math.cos(2.31 * k + j * 0.549),
            cut = k === 1 || k === cuts ? 0.714 : 1;
          const a = crease * cut,
            b = 0.935 * cut;
          f.face(paint, [low[k - 1], low[k], high[k], high[k - 1]], undefined, [a, b, b * dark, a * dark]);
        }
      }
      for (const k of [0, cuts]) {
        line(
          edge,
          field.map((r) => [...r[k], thickness]),
        );
      }
      const rim = (r) =>
        line(
          edge,
          r.map(([x, y, z]) => [x, y, z + 0.003, thickness * 0.871]),
        );
      rim(field[0]);
      if (end) rim(field.at(-1));
      if (close)
        for (let k = 0; k < cuts; k += 1) {
          const a = field[0][k],
            b = field[0][k + 1];
          const at = (t) => [
            a[0] + t * (b[0] - a[0]),
            a[1] + t * (b[1] - a[1]) - 0.009,
            a[2] + t * (b[2] - a[2]) + 0.002,
          ];
          f.beam(0xc09864, at(0.111), at(0.691), 0.0024, 0.0028);
        }
    };
    // Suspenders bend over the shoulder. Covering the whole strip with
    // metal would make the two leather straps look like stiff rods.
    for (const d of sides) {
      const path = [
        [0.117, 0.861, 0.111],
        [0.133, 0.983, 0.139],
        [0.151, 1.065, 0.149],
        [0.158, 1.147, 0.154],
        [0.153, 1.205, 0.123],
        [0.142, 1.226, 0.076],
        [0.136, 1.238, -0.036],
        [0.144, 1.192, -0.149],
        [0.118, 1.152, -0.176],
        [0.093, 1.087, -0.181],
        [0.093, duty ? 0.926 : 0.894, duty ? -0.204 : -0.149],
      ];
      const a = path.map(([x, y, z]) => [(x - 0.021) * d, y, z + (z < 0 ? -0.006 : 0.008)]);
      const b = path.map(([x, y, z]) => [(x + 0.022) * d, y, z - (z < 0 ? -0.009 : 0.012)]);
      for (let k = 1; k < path.length; k++) {
        const n = [a[k - 1], b[k - 1], b[k], a[k]];
        f.face(medic ? straw : strap, d > 0 ? n : n.reverse(), undefined, [0.941, 0.519, 0.72, 1.054]);
      }
      line(
        seam,
        a.map((q) => [...q, 0.004]),
      );
      if (close)
        line(
          seam,
          b.map((q) => [...q, 0.0037]),
        );
      f.box(brass, d * 0.149, 1.067, 0.155, 0.05, 0.054, 0.013, 0.066, 0.346 * d, -0.177 * d);
      f.box(strap, d * 0.151, 1.068, 0.163, 0.033, 0.034, 0.009, 0.066, 0.346 * d, -0.177 * d);
      // Soft lapels from either side tuck under the apron.
      const cloth = fire ? 0x823526 : medic ? 0x427055 : works ? 0x314964 : 0x845c42;
      const curve = [
        [d * 0.157, fire ? 1.204 : 1.217, fire ? 0.119 : 0.098],
        [d * 0.116, 1.164, 0.175],
        [d * 0.021, 1.065, 0.192],
      ];
      const fold = [
        [d * 0.076, fire ? 1.206 : works ? 1.237 : 1.249, fire ? 0.154 : 0.112],
        [d * 0.041, 1.191, 0.182],
        [d * 0.002, 1.128, 0.198],
      ];
      for (let k = 1; k < 3; k++) {
        const n = [curve[k], curve[k - 1], fold[k - 1], fold[k]];
        f.face(cloth, d > 0 ? n : n.reverse(), undefined, [0.68, 1.17, 0.81, 0.51]);
      }
      line(
        brass,
        curve.map((q) => [...q, 0.00361]),
      );
    }
    if (fire) {
      // Pressed leather, backed by a second yoke at the hot edge.
      f.turn(
        Art.lacquer(0x772518),
        0,
        0,
        0,
        [
          [1.14, 0.258],
          [1.164, 0.259],
          [1.19, 0.239],
          [1.203, 0.224],
          [1.21, 0.201],
        ],
        0.757,
        close ? 18 : 12,
      );
      f.turn(
        brass,
        0,
        0,
        0,
        [
          [1.133, 0.26],
          [1.146, 0.26],
        ],
        0.764,
        close ? 18 : 12,
      );
      panel(
        strap,
        [
          [1.109, 0.084, 0.2, 0.007],
          [1.076, 0.111, 0.203, 0.017],
          [0.959, 0.105, 0.181, 0.022],
          [0.887, 0.076, 0.171, 0.016],
        ],
        saddle,
      );
      panel(
        saddle,
        [
          [0.983, 0.086, 0.196, 0.016],
          [0.944, 0.072, 0.197, 0.021],
          [0.906, 0.034, 0.181, 0.011],
        ],
        scuff,
        0.004,
        true,
      );
      for (const d of sides) f.rock(brass, d * 0.064, 0.96, 0.19, 0.014, 0.013, 0.01);
      f.rod(brass, 0, 1.047, 0.201, 0.076, 0.019, 0.076, pi / 2);
      leaf(f, 0xf26427, 0xffc179, [0, 1.018, 0.216], [0.013, 1.073, 0.216], 0.017);
    } else if (medic) {
      panel(
        straw,
        [
          [1.16, 0.112, 0.205, 0.017],
          [1.061, 0.112, 0.198, 0.021],
          [0.914, 0.105, 0.168, 0.019],
          [0.851, 0.098, 0.164, 0.022],
          [0.694, 0.134, 0.189, 0.024],
          [0.568, 0.151, 0.211, 0.024],
        ],
        0xc69350,
        0.006,
        true,
      );
      f.box(Art.lacquer(0x245943), 0, 1.021, 0.201, 0.025, 0.111, 0.012);
      f.box(Art.lacquer(0x245943), 0, 1.021, 0.201, 0.094, 0.027, 0.014);
    } else if (works) {
      panel(
        saddle,
        [
          [1.114, 0.101, 0.207, 0.011],
          [1.086, 0.132, 0.208, 0.021],
          [0.963, 0.12, 0.188, 0.031],
          [0.861, 0.106, 0.173, 0.02],
        ],
        scuff,
      );
      panel(
        strap,
        [
          [1.023, 0.085, 0.213, 0.007],
          [1.004, 0.084, 0.214, 0.009],
          [0.925, 0.067, 0.206, 0.011],
        ],
        saddle,
        0.004,
        true,
      );
      for (const d of sides) f.rock(brass, d * 0.061, 1.001, 0.213, 0.014, 0.014, 0.012);
    } else {
      // A travelling messenger's folded linen, broad shoulder sling,
      // leather envelope and peaked flap, with a brass fastening.
      line(straw, [
        [-0.084, 1.261, 0.091, 0.03],
        [-0.054, 1.222, 0.159, 0.037],
        [0.007, 1.191, 0.181, 0.034],
        [0.064, 1.219, 0.151, 0.037],
        [0.085, 1.258, 0.084, 0.028],
      ]);
      line(straw, [
        [0.009, 1.202, 0.184, 0.027],
        [0.053, 1.151, 0.187, 0.032],
        [0.036, 1.053, 0.187, 0.022],
      ]);
      panel(
        strap,
        [
          [1.233, 0.026, 0.129, 0.012, 0.13],
          [1.156, 0.027, 0.211, 0.005, 0.111],
          [1.094, 0.029, 0.211, 0.005, 0.053],
          [0.98, 0.028, 0.191, 0.007, -0.11],
          [0.863, 0.024, 0.102, 0.012, -0.169],
        ],
        scuff,
        0.0035,
      );
      panel(
        saddle,
        [
          [1.063, 0.081, 0.214, 0.021, -0.046],
          [1.031, 0.092, 0.226, 0.023, -0.048],
          [0.94, 0.084, 0.219, 0.019, -0.051],
          [0.914, 0.061, 0.202, 0.016, -0.053],
        ],
        strap,
        0.006,
        true,
      );
      panel(
        strap,
        [
          [1.057, 0.092, 0.226, 0.021, -0.046],
          [1.031, 0.093, 0.241, 0.026, -0.047],
          [0.993, 0.018, 0.237, 0.003, -0.051],
        ],
        scuff,
        0.004,
        true,
      );
      f.rock(brass, -0.051, 1.007, 0.241, 0.027, 0.028, 0.019);
      manifest(f, close, strap, saddle, scuff, brass);
      return;
    }
    // Same gilded seal, same chevrons and same grade in either camera.
    // Grade the brooch in the inverse ratio of the fitted shoulders.
    seal(f, id, -0.114, 1.119, 0.153, 0.051, 0.604);
    if (rank > 0) {
      const tab = (x, y, raise = 0) => [x, y, 0.198 + 0.406 * (0.114 - x) + raise];
      const left = 0.089,
        mid = 0.117,
        right = 0.143;
      const foot = 1.14 - 0.021 * Math.min(3, rank);
      f.face(
        strap,
        [tab(left, foot), tab(right, foot), tab(right, 1.151), tab(left, 1.151)],
        undefined,
        [0.709, 0.816, 1.101, 0.844],
      );
      for (let n = 0; n < Math.min(3, rank); n++) {
        const y = 1.141 - 0.021 * n;
        const at = (x, d) => tab(x, y + d, 0.004);
        f.face(brass, [at(left, 0), at(mid, -0.008), at(mid, 0.001), at(left, 0.009)]);
        f.face(brass, [at(mid, -0.008), at(right, 0), at(right, 0.009), at(mid, 0.001)]);
      }
    }
  }
  const bootColor = 0x4a2e21;
  function bottle(f, x, y, z, tint, scale) {
    f.turn(
      Art.lacquer(tint),
      x,
      y,
      z,
      [
        [0, 0.058],
        [0.026, 0.079],
        [0.117, 0.078],
        [0.16, 0.037],
        [0.231, 0.03],
      ].map(([h, r]) => [h * scale, r * scale]),
      1,
      8,
    );
    f.hoop(brass, x, y + 0.077 * scale, z, 0.081 * scale, 0.006 * scale, pi / 2, 0, 0, 8);
    f.orb(lit(tint), x, y + 0.087 * scale, z + 0.063 * scale, 0.047 * scale, 0.052 * scale, 0.036 * scale);
    f.rod(brass, x, y + 0.211 * scale, z, 0.081 * scale, 0.048 * scale, 0.081 * scale);
    f.rod(oak, x, y + 0.24 * scale, z, 0.053 * scale, 0.035 * scale, 0.053 * scale);
  }
  function cargo(f, id) {
    const fabric = coats[id];
    f.box(fabric, 0, 0.635, 0.47, 0.572, 0.301, 0.084);
    seal(f, id, 0, 0.68, 0.518, 0.169);
    for (const d of sides) {
      f.box(fabric, d * 0.35, 0.636, 0.062, 0.04, 0.155, 0.795);
      f.box(trim, d * 0.35, 0.711, 0.062, 0.051, 0.031, 0.811);
    }
    if (!id) {
      // A riveted copper boiler with a brass lever and a coiled hose.
      f.turn(
        copper,
        0,
        0.43,
        0.012,
        [
          [0, 0.214],
          [0.119, 0.27],
          [0.55, 0.27],
          [0.638, 0.169],
          [0.674, 0.107],
          [0.729, 0.107],
        ],
        1,
        12,
      );
      for (const dy of [0.597, 0.862, 0.978, 1.124]) {
        const d = dy > 1 ? 0.251 : 0.565;
        f.rod(trim, 0, dy, 0.012, d, 0.034, d);
      }
      // The same pressure dial, pump lever and fire hose read in the
      // overview. Keep the needle on the brass tube, clear of the handle.
      f.rod(iron, 0, 1.231, 0.012, 0.072, 0.212, 0.071);
      f.rod(bronze, 0, 1.212, 0.012, 0.109, 0.094, 0.109);
      f.rod(iron, 0, 1.321, 0.012, 0.126, 0.118, 0.126, pi / 2);
      f.box(brass, 0, 1.321, 0.012, 0.746, 0.058, 0.068, 0, 0, 0.165);
      for (const d of sides) {
        const u = d * 0.312,
          v = 1.32 + d * 0.052;
        f.rod(bootColor, u, v, 0.012, 0.072, 0.171, 0.072, 0, 0, pi / 2 + 0.165);
        f.rod(bronze, d * 0.222, 1.32 + d * 0.037, 0.012, 0.084, 0.027, 0.084, 0, 0, pi / 2 + 0.165);
        f.rod(iron, 0, 0.887, 0.012 + d * 0.291, 0.21, 0.106, 0.21, pi / 2);
        f.rod(lit(0xffcb75), 0, 0.887, 0.012 + d * 0.348, 0.168, 0.022, 0.168, pi / 2);
        f.hoop(brass, 0, 0.887, 0.012 + d * 0.356, 0.093, 0.013, 0, 0, 0, 16);
        f.beam(iron, [0, 0.887, 0.012 + d * 0.364], [0.039 * d, 0.941, 0.012 + d * 0.364], 0.014);
        for (let j = -2; j <= 2; j++) {
          const a = j * 0.663;
          const at = (r) => [r * Math.sin(a), 0.887 + r * Math.cos(a), 0.012 + d * 0.364];
          f.beam(j === 2 ? 0x652a1f : iron, at(0.058), at(0.077), 0.008);
        }
        for (let j = 0; j < 6; j++) {
          const a = (j * pi) / 3;
          f.rock(
            brass,
            0.273 * Math.sin(a),
            d > 0 ? 0.997 : 0.838,
            0.012 + 0.273 * Math.cos(a),
            0.025,
            0.026,
            0.025,
          );
        }
      }
      const hose = [];
      for (let j = 0; j <= 54; j++) {
        const a = (tau * j) / 18;
        hose.push([Math.cos(a) * 0.203, 0.881 + Math.sin(a) * 0.203, 0.294 + (0.121 * j) / 54, 0.026]);
      }
      f.sweep(0x382421, hose, 6);
      f.sweep(
        bronze,
        [
          [0.203, 0.881, 0.415, 0.031],
          [0.212, 0.956, 0.397, 0.038],
          [0.247, 1.027, 0.343, 0.039],
          [0.218, 1.119, 0.323, 0.061],
        ],
        7,
      );
      f.rod(iron, 0.218, 1.118, 0.323, 0.093, 0.021, 0.094, -0.184, 0, 0.295);
    } else if (id === 1) {
      // The roof protects the glass cabinet, with herbs drying at the side.
      for (const d of sides)
        for (const m of sides) f.box(trim, d * 0.302, 0.878, 0.03 + 0.339 * m, 0.039, 0.809, 0.04);
      for (let j = 0; j < 2; j++) {
        f.box(oak, 0, 0.655 + j * 0.281, 0.026, 0.642, 0.044, 0.715);
        for (let k = -1; k <= 1; k++)
          for (const d of sides)
            bottle(
              f,
              0.174 * k,
              0.682 + j * 0.281,
              0.025 + d * 0.222,
              [0x338969, 0xc38141, 0x549693, 0xac4658][k + 1 + j],
              1 - k * 0.095,
            );
      }
      for (const d of sides) {
        f.box(fabric, d * 0.179, 1.321, 0.028, 0.403, 0.044, 0.869, 0, 0, -d * 0.438);
        f.box(trim, d * 0.358, 1.221, 0.028, 0.038, 0.045, 0.873);
        f.box(oak, d * 0.352, 1.197, 0.028, 0.043, 0.03, 0.878);
        for (const h of sides) {
          f.beam(bronze, [0, 1.406, 0.023 + h * 0.428], [d * 0.355, 1.228, 0.023 + h * 0.428], 0.03);
          f.beam(oak, [d * 0.29, 1.081, 0.031 + h * 0.339], [d * 0.159, 1.29, 0.031 + h * 0.339], 0.029);
        }
        for (let i = 0; i < 6; i++) {
          const z = -0.268 + i * 0.119;
          leaf(
            f,
            0x457331,
            0xb8b951,
            [d * 0.324, 1.195, z],
            [d * 0.44, 0.933 + Math.cos(i * 2) * 0.05, z + 0.023],
            0.051,
          );
        }
      }
      f.box(trim, 0, 1.411, 0.018, 0.037, 0.04, 0.879);
    } else {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          f.box(granite, j * 0.316 - 0.158, 0.534 + 0.152 * i, 0.053, 0.3, 0.147, 0.698);
      for (const d of sides) {
        f.beam(oak, [d * 0.31, 0.619, -0.278], [d * 0.31, 1.143, 0.043], 0.064);
        f.beam(oak, [d * 0.31, 0.619, 0.372], [d * 0.31, 1.143, 0.043], 0.064);
        f.hoop(bronze, d * 0.309, 1.152, 0.053, 0.17, 0.022, 0, pi / 2, 0, 11);
      }
      f.rod(iron, 0, 1.149, 0.052, 0.073, 0.817, 0.076, 0, 0, pi / 2);
      // A single line winds around the timber drum before passing
      // over the forward spar. Both ratchets are pinned to its axle.
      f.rod(oak, 0, 1.149, 0.052, 0.212, 0.531, 0.212, 0, 0, pi / 2);
      const rope = [];
      for (let j = 0; j <= 104; j++) {
        const a = (tau * j) / 13;
        rope.push([
          0.215 - (j * 0.427) / 104,
          1.149 + 0.133 * Math.sin(a),
          0.052 + 0.133 * Math.cos(a),
          0.027,
        ]);
      }
      f.sweep(0x9d7146, rope, 5);
      for (const d of sides) {
        f.rod(iron, d * 0.268, 1.149, 0.052, 0.321, 0.047, 0.321, 0, 0, pi / 2);
        f.rod(bronze, d * 0.362, 1.149, 0.052, 0.128, 0.077, 0.128, 0, 0, pi / 2);
        for (let j = 0; j < 6; j++) {
          const a = (tau * j) / 6;
          const at = (r) => [d * 0.318, 1.149 + r * Math.sin(a), 0.052 + r * Math.cos(a)];
          f.beam(bronze, at(0.014), at(0.159), 0.023);
          f.rock(trim, ...at(0.159), 0.034, 0.037, 0.034);
        }
      }
      f.beam(iron, [-0.379, 1.149, 0.052], [-0.379, 1.03, -0.067], 0.031);
      f.rod(bootColor, -0.428, 1.03, -0.067, 0.036, 0.128, 0.036, 0, 0, pi / 2);
      f.sweep(
        0xaa885c,
        [
          [-0.212, 1.149, 0.185, 0.026],
          [-0.188, 1.109, 0.249, 0.025],
          [-0.147, 1.038, 0.319, 0.026],
          [-0.142, 0.954, 0.369, 0.024],
        ],
        6,
      );
      f.beam(oak, [-0.341, 1.073, 0.319], [0.188, 0.947, 0.302], 0.056);
      f.box(iron, 0.187, 0.956, 0.311, 0.151, 0.276, 0.167, 0, 0, -0.391);
      f.box(trim, 0.199, 0.958, 0.309, 0.164, 0.09, 0.178, 0, 0, -0.391);
    }
  }
  // A single copper canopy can host up to three watch signs.
  function posts(f, s) {
    if (!W.running(s)) return;
    const sites = new Map();
    s.civic.watch.crews.forEach(({ post, rank }, i) => {
      if (!sites.has(post)) sites.set(post, []);
      sites.get(post).push({ i, rank });
    });
    for (const [site, tenants] of sites) {
      const p = C.curb(site),
        d = Math.sign(p.x),
        x = p.x + d * 0.933,
        z = p.z - 1.55;
      const h = 1.91 + tenants.length * 0.378;
      for (const side of sides) {
        f.rod(granite, x, 0.167, z + side * 0.324, 0.236, 0.396, 0.237);
        f.rod(oak, x, h / 2, z + side * 0.324, 0.092, h, 0.089);
        for (const y of [0.401, h - 0.132]) f.rod(trim, x, y, z + side * 0.324, 0.125, 0.079, 0.127);
      }
      f.box(0x442e21, x, 1.033, z, 0.087, 1.621, 0.639);
      for (const side of sides) {
        f.box(0x284853, x + 0.193 * side, h + 0.096, z, 0.509, 0.094, 0.984, 0, 0, -side * 0.411);
        f.box(brass, x + 0.418 * side, h + 0.03, z, 0.049, 0.05, 1.021);
      }
      f.box(copper, x, h + 0.199, z, 0.071, 0.083, 1.048);
      f.turn(
        bronze,
        x,
        h + 0.186,
        z,
        [
          [0, 0.146],
          [0.063, 0.107],
          [0.16, 0.049],
          [0.213, 0.056],
          [0.331, 0.001],
        ],
        1,
        7,
      );
      tenants.forEach(({ i, rank }, j) => {
        const badge = new Form();
        badge.box(coats[i], 0, 0, -0.04, 0.482, 0.46, 0.089);
        seal(badge, i, 0, 0, 0, 0.201);
        for (let k = 0; k < rank; k++)
          badge.box(brass, (k - (rank - 1) / 2) * 0.092, -0.239, 0.017, 0.054, 0.054, 0.048, 0, 0, pi / 4);
        const sign = mount(f.group, badge, x - 0.073 * d, h - 0.372 - j * 0.506, z);
        sign.rotation.y = (-d * pi) / 2;
      });
      f.turn(
        trim,
        x,
        0.394,
        z,
        [
          [0, 0.183],
          [0.262, 0.129],
          [0.284, 0.174],
        ],
        1,
        8,
      );
      f.rod(lit(0xffb647), x, 0.785, z, 0.201, 0.247, 0.194);
      f.glow(x - 0.117 * d, 0.798, z, 0xff8e39, 1.103, 0.456);
      f.tip(bronze, x, 0.974, z, 0.391, 0.171, 0.366);
    }
  }
  function warning(b) {
    const n = Math.max(...(b.risk || [0]));
    return n >= 75 ? b.risk.indexOf(n) : -1;
  }
  // Warnings are transient. They share neither the geometry nor the lifetime
  // of the house, even if a disused plot has recently been rebuilt.
  function notice(site, id, closed) {
    const f = new Form(),
      world = C.curb(site),
      d = Math.sign(world.x),
      color = colors[id];
    const pole = closed ? 1.95 : 1.345;
    f.rod(iron, 0, 0.176, 0, 0.309, 0.34, 0.307);
    f.rod(0x75452b, 0, pole / 2, 0, 0.102, pole, 0.098);
    f.rod(trim, 0, pole, 0, 0.307, 0.067, 0.308);
    f.rod(lit(color), 0, pole + 0.216, 0, 0.173, 0.373, 0.175);
    f.tip(bronze, 0, pole + 0.457, 0, 0.379, 0.182, 0.379);
    const glow = f.glow(0, pole + 0.207, 0.091, color, 1.426, 0.672);
    for (const side of sides) {
      f.rod(trim, side * 0.099, pole + 0.217, 0, 0.028, 0.381, 0.028);
      if (!closed) continue;
      f.beam(oak, [side * 0.837, 0.149, -0.046], [side * 0.721, 0.997, 0.038], 0.084);
      f.beam(trim, [side * 0.58, 0.067, 0.043], [side * 0.75, 0.412, 0.015], 0.059);
      f.rod(trim, side * 0.729, 0.917, 0.016, 0.11, 0.058, 0.117);
    }
    if (closed) {
      for (const side of sides)
        f.beam(coats[id], [side * 0.84, 0.345, 0.064], [-side * 0.84, 0.937, 0.075], 0.143, 0.045);
      for (let j = -3; j <= 3; j++) {
        const x = j * 0.246;
        f.box(snow, x, 0.641 + x * 0.351, 0.099, 0.071, 0.14, 0.013, 0, 0, 0.344);
        f.box(snow, x, 0.641 - x * 0.351, 0.099, 0.071, 0.14, 0.013, 0, 0, -0.344);
      }
      if (id === 1) {
        for (const x of [-0.71, 0.71]) {
          f.box(0x266b4b, x, 1.187, -0.016, 0.378, 0.581, 0.051);
          f.box(snow, x, 1.217, 0.017, 0.069, 0.266, 0.035);
          f.box(snow, x, 1.217, 0.017, 0.242, 0.067, 0.035);
        }
      } else if (id === 2) {
        for (const side of sides) {
          const x = side * 0.863;
          f.beam(oak, [x, 0.388, -0.137], [x, 2.77, -0.262], 0.094);
          f.rod(trim, x, 1.753, -0.198, 0.151, 0.091, 0.149);
          f.beam(0x825a32, [x, 0.844, -0.166], [-x, 1.716, -0.273], 0.093);
        }
        f.box(oak, 0, 1.743, -0.194, 2.041, 0.087, 0.461);
        for (let j = 0; j < 3; j++)
          f.box(granite, 0.356 + 0.148 * j, 1.849 + 0.129 * (j % 2), -0.186, 0.29, 0.131, 0.278);
      }
    }
    seal(f, id, 0, pole - 0.407, 0.122, 0.258);
    const flames = [];
    if (closed && !id) {
      for (let j = 0; j < 7; j++) {
        const spark = new Form();
        const len = 0.486 + 0.347 * (1 + Math.sin(j * 13.43));
        spark.sweep(
          lit(0xff5018),
          [
            [0, 0, 0, 0.109],
            [-0.045, len * 0.24, 0, 0.139],
            [0.035, len * 0.536, 0, 0.079],
            [-0.121, len, 0, 0.005],
          ],
          5,
        );
        spark.tip(lit(0xffce45), 0, 0.211, 0.052, 0.17, 0.524, 0.276);
        flames.push(mount(f.group, spark, (j - 3) * 0.248, 0.26 + 0.093 * (j % 3), -0.281));
      }
      f.glow(0, 0.811, -0.288, 0xff6816, 3.226, 0.835);
    }
    const g = f.bake();
    g.rotation.y = (-d * pi) / 2;
    g.position.set(world.x + d * 0.904, 0.055, world.z + 0.379);
    g.userData.notice = { site, id, closed };
    g.userData.walk = (t) => {
      glow.material.opacity = 0.74 + 0.19 * Math.sin(t * 4.27 + site);
      for (let j = 0; j < flames.length; j++) {
        const k = flames[j],
          v = t * 12 + j * 4;
        k.scale.y = 0.87 + Math.cos(v) * 0.275 + Math.sin(v * 1.814) * 0.186;
        k.rotation.z = Math.sin(v * 0.516) * 0.201;
      }
    };
    return g;
  }
  return { coats, colors, posts, uniform, tailoring, throat, cargo, warning, notice, seal };
})();
