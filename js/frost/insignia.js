"use strict";
// Salvage honours. Each fitting is fastened to a joint already used by the
// equipment. Its enamel can pick up the colour of the piece under it.
Art.insignia = (() => {
  const { Form, pi, tau, lit, alloy, chased, lacquer } = Art;
  const { leaf, brooch, mount } = Art.craft;
  const bronze = alloy(0xa36532),
    silver = alloy(0xffe2a7),
    dark = alloy(0x352637);
  const sides = [-1, 1];
  function bind(kit, o) {
    const palettes = [
      [0x15716c, 0x0c414a, 0xe6ae56, 0x58fff2],
      [0x356cb8, 0x202f60, 0xceddf2, 0xaeeaff],
      [0xb43b24, 0x781b1b, 0xffad5a, 0xffcc8c],
    ];
    FrostBastion.prizes.forEach(([, id], i) => {
      if (!(o.badges & (1 << i))) return;
      const p = kit[id];
      const palette = palettes[o.patina];
      p.honor = palette
        ? { c: lacquer(palette[0]), deep: chased(palette[1]), edge: alloy(palette[2]), gem: palette[3] }
        : { c: p.panel, deep: p.steel, edge: p.edge, gem: p.gem };
    });
  }
  // Rows describe a curved band in bind coordinates. Hammered stripes
  // cross the flutes and form a scalloped rim above the darker lining.
  function scales(f, p, point, n = 10, k = 6) {
    const { edge, c, deep } = p;
    let last;
    for (let i = 0; i <= k; i++) {
      const v = i / k,
        row = [];
      for (let j = 0; j <= 2 * n; j++) {
        const u = j / n - 1,
          q = point(u, v, j % 2);
        row.push(q);
        if (!i || !j) continue;
        f.face(i === k ? edge : i === k - 1 ? deep : j % 2 ? c : deep, [last[j - 1], last[j], q, row[j - 1]]);
        if (j === 2 * n || i === k || j === 1) {
          const a = i === k ? q : last[j === 1 ? 0 : j],
            b = row[j === 1 ? 0 : j - (i === k ? 1 : 0)];
          f.beam(bronze, a, b, 0.014);
        }
      }
      last = row;
    }
  }
  function shoulder(f, p, d) {
    const h = p.honor,
      { edge, gem, c, deep } = h;
    const at = (u, v, j) => {
      const a = u * 1.587,
        s = Math.cos(a),
        z = Math.sin(a),
        flute = j ? 0.015 : 0;
      const r = 0.208 + Math.sin(v * 1.98) * 0.196;
      return [
        d * (0.055 + (r + flute) * s),
        0.191 + r * (-0.91 * v + 0.167) + 0.023 * Math.cos(a * 6) * v + flute,
        z * (0.189 + r * 0.446),
      ];
    };
    scales(f, h, at);
    for (let i = 0; i < 2; i++) {
      const angle = (u, v, r) => {
        const a = u * 1.73,
          s = Math.cos(a),
          z = Math.sin(a);
        const size = 0.163 + 0.234 * Math.sin(v * 1.603) + 0.049 * i + (r ? 0.015 : 0);
        return [
          d * (0.081 + s * size),
          0.301 - 0.135 * i - 0.174 * v * v - 0.067 * z * z + 0.044 * s,
          z * (size * 0.503 + 0.101),
        ];
      };
      scales(f, h, angle, 10, 7);
      f.sweep(
        edge,
        Array.from({ length: 15 }, (_, j) => [...angle(j / 7 - 1, 1, 0), 0.022]),
        6,
      );
    }
    for (let j = -2; j <= 2; j++) {
      const z = j * 0.118,
        base = 0.352 - Math.abs(j) * 0.042;
      const x = d * (0.716 - 0.067 * Math.abs(j)),
        y = 0.343 - 0.103 * Math.abs(j);
      const path = [
        [0.238 * d, 0.147, z * 0.83, 0.083],
        [d * base, 0.202, z, 0.079],
        [x * 0.742, y * 0.643 + 0.061, z * 1.139, 0.062],
        [x, y, z * 1.27 - 0.095, 0.004],
      ];
      f.sweep(j % 2 ? edge : c, path, 7);
      f.sweep(
        j % 2 ? silver : edge,
        path.map(([x, y, z, r]) => [x, y + r * 0.858, z, r * 0.226]),
        5,
      );
      f.rock(silver, d * base, 0.27, z, 0.052, 0.053, 0.051);
    }
    for (const s of sides) {
      const x = d * 0.167,
        z = 0.343 * s;
      f.hoop(edge, x, 0.091, z, 0.108, 0.024, 0, d * s * 0.417, 0, 13);
      f.rock(deep, x, 0.113, z, 0.238, 0.219, 0.142);
      f.rock(lit(gem), x + d * 0.024, 0.104, 0.401 * s, 0.107, 0.136, 0.079);
      for (const sign of sides)
        leaf(f, edge, silver, [x + sign * 0.067, -0.01, z], [x + sign * 0.11, -0.173, z * 0.96], 0.026);
    }
    f.turn(
      deep,
      d * 0.123,
      0.208,
      0,
      [
        [0.02, 0.169],
        [0.13, 0.101],
        [0.16, 0.012],
      ],
      1.267,
      8,
    );
    f.hoop(edge, d * 0.124, 0.316, 0, 0.116, 0.024, pi / 2, 0, 0, 12);
    f.rock(lit(gem), d * 0.118, 0.363, 0, 0.104, 0.089, 0.14);
  }
  function crown(f, p) {
    const h = p.honor,
      { edge, gem, c, deep } = h;
    for (const d of sides) {
      // Polished conch sections spiral back around the sallet.
      const path = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          a = t * 5.362 - 0.779;
        const r = 0.254 - 0.16 * t;
        path.push([
          d * (0.184 + 0.162 * t + 0.046 * Math.sin(pi * t)),
          0.199 - r * Math.cos(a),
          -0.071 - r * Math.sin(a) - 0.131 * t,
          0.083 - 0.062 * t,
        ]);
      }
      f.sweep(deep, path, 9);
      for (let i = 0; i < 24; i += 2) {
        const [x, y, z, r] = path[i],
          n = path[i + 1];
        const end = [x + (n[0] - x) * 0.55, y + (n[1] - y) * 0.55, z + (n[2] - z) * 0.55, r * 1.124];
        f.sweep(i % 4 ? edge : bronze, [[x, y, z, r * 1.092], end], 9);
      }
      f.rock(lit(gem), path[24][0], path[24][1], path[24][2], 0.086, 0.11, 0.092);
      f.sweep(
        edge,
        [
          [0.204 * d, -0.006, 0.117, 0.028],
          [0.148 * d, 0.085, 0.24, 0.03],
          [0, 0.132, 0.291, 0.025],
        ],
        7,
      );
      leaf(f, c, edge, [d * 0.201, 0.068, 0.152], [d * 0.24, 0.402, -0.051], 0.072, lit(gem));
      leaf(f, deep, silver, [d * 0.168, 0.094, 0.214], [d * 0.148, 0.547, 0.022], 0.063, edge);
    }
    leaf(f, deep, edge, [0, 0.031, 0.262], [0, 0.649, 0.162], 0.087, edge);
    brooch(f, edge, gem, 0, 0.137, 0.284, 0.077, 7);
    f.rock(lit(gem), 0, 0.393, 0.249, 0.051, 0.163, 0.042);
  }
  function shield(f, p) {
    const h = p.honor,
      { edge, gem, c, deep } = h;
    for (const d of sides) {
      // A curled breaker with a ridge of foam.
      const path = [
        [0.012 * d, -0.36, 0.159, 0.023],
        [0.145 * d, -0.218, 0.236, 0.048],
        [0.239 * d, -0.094, 0.236, 0.091],
        [0.27 * d, 0.067, 0.196, 0.086],
        [0.224 * d, 0.216, 0.209, 0.067],
        [0.09 * d, 0.277, 0.23, 0.042],
        [0.083 * d, 0.183, 0.278, 0.023],
      ];
      f.sweep(c, path, 9);
      for (let j = 0; j < 4; j++)
        leaf(
          f,
          deep,
          edge,
          [d * (0.14 + 0.042 * j), -0.207 + j * 0.082, 0.248],
          [d * (0.457 + 0.026 * j), 0.135 + j * 0.107, 0.163],
          0.067,
          edge,
        );
      f.sweep(
        edge,
        path.map(([x, y, z, r]) => [x, y, z + r, r * 0.273]),
        6,
      );
      f.hoop(silver, d * 0.116, 0.195, 0.267, 0.065, 0.012, 0, 0, 0, 12);
      f.rock(lit(gem), d * 0.106, 0.186, 0.28, 0.071, 0.086, 0.068);
    }
    if (p.device) return;
    leaf(f, edge, silver, [0, -0.396, 0.199], [0, 0.468, 0.225], 0.052, lit(gem));
    brooch(f, edge, gem, 0, 0, 0.339, 0.134, 10);
    f.hoop(edge, 0, 0, 0.349, 0.156, 0.011);
  }
  function greaves(f, p, d) {
    const { edge, gem, c, deep } = p.honor;
    for (let j = 0; j < 4; j++) {
      const y = -0.214 + j * 0.084;
      leaf(
        f,
        j % 2 ? c : deep,
        edge,
        [d * 0.048, y - 0.079, 0.152],
        [d * (0.262 + j * 0.032), y + 0.157, -0.159],
        0.064,
        edge,
      );
      leaf(
        f,
        silver,
        edge,
        [d * 0.103, y + 0.03, 0.094],
        [d * (0.227 + j * 0.032), y + 0.117, -0.152],
        0.026,
      );
    }
    f.sweep(
      edge,
      [
        [0, -0.447, 0.106, 0.021],
        [d * 0.146, -0.139, 0.142, 0.042],
        [d * 0.114, 0.097, 0.143, 0.026],
      ],
      6,
    );
    brooch(f, edge, gem, d * 0.093, -0.039, 0.174, 0.061, 6);
    leaf(f, c, edge, [0, -0.371, 0.13], [d * 0.167, 0.078, 0.111], 0.052, lit(gem));
  }
  function coat(f, p) {
    const { edge, gem, c, deep } = p.honor;
    for (const d of sides) {
      for (let j = 0; j < 4; j++) {
        const y = 1.258 + 0.089 * j;
        leaf(
          f,
          j === 3 ? edge : deep,
          c,
          [d * 0.028, y, 0.304],
          [d * (0.31 + 0.024 * j), y + 0.167, 0.113],
          0.087,
          edge,
        );
        f.beam(edge, [d * 0.064, y - 0.018, 0.311], [d * 0.297, y + 0.079, 0.226], 0.021);
      }
      f.sweep(
        silver,
        [
          [0, 1.407, 0.347, 0.029],
          [d * 0.151, 1.421, 0.339, 0.033],
          [d * 0.21, 1.491, 0.304, 0.016],
        ],
        6,
      );
      leaf(f, edge, silver, [d * 0.151, 1.416, 0.339], [d * 0.213, 1.544, 0.292], 0.045);
      f.rock(lit(gem), d * 0.262, 1.666, 0.247, 0.051, 0.067, 0.043);
    }
    leaf(f, c, edge, [0, 1.267, 0.304], [0, 1.619, 0.336], 0.123, edge);
    f.beam(edge, [0, 1.386, 0.37], [0, 1.616, 0.367], 0.046);
    f.hoop(silver, 0, 1.693, 0.353, 0.077, 0.021, 0, 0, 0, 12);
    brooch(f, edge, gem, 0, 1.547, 0.375, 0.09, 8);
  }
  function sails(root, p) {
    const { edge, gem, c, deep } = p.honor;
    const f = new Form(),
      blades = [];
    f.rod(dark, 0, 1.546, -0.351, 0.402, 0.182, 0.402, pi / 2);
    f.hoop(bronze, 0, 1.514, -0.433, 0.216, 0.026);
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      f.rock(edge, 0.214 * Math.cos(a), 1.514 + 0.214 * Math.sin(a), -0.468, 0.042, 0.048, 0.042);
    }
    f.rock(lit(gem), 0, 1.529, -0.454, 0.269, 0.299, 0.184);
    for (const d of sides) {
      const fan = new Form();
      f.beam(edge, [0, 1.41, -0.39], [d * 0.418, 1.636, -0.389], 0.076);
      f.hoop(edge, d * 0.301, 1.533, -0.453, 0.069, 0.013);
      // Split lateen sails on hinged copper spars. Model the billow and
      // stitching, and pivot at the hinge instead of deforming the cape.
      for (let i = 0; i < 4; i++) {
        const span = 1.061 - i * 0.093;
        const a = 1.128 - i * 0.368;
        const pos = (k, t) => {
          const angle = a - (0.433 - 0.109 * t) * k;
          const r = span * (t * (1 - 0.134 * Math.sin(pi * k)) + 0.167);
          return [
            d * r * Math.cos(angle),
            r * Math.sin(angle),
            -0.568 * t - 0.166 * k * t - 0.093 * Math.sin(pi * k) * Math.sin(pi * t),
          ];
        };
        fan.sweep(
          edge,
          [
            [0, 0, 0, 0.047],
            [...pos(0, 0.724), 0.026],
            [...pos(0, 1), 0.011],
          ],
          6,
        );
        fan.rock(lit(gem), ...pos(0, 0.948), 0.056, 0.081, 0.053);
        for (let j = 0; j < 8; j++)
          for (let k = 0; k < 6; k++) {
            const u = j / 8,
              v = (j + 1) / 8,
              b = k / 6,
              h = (k + 1) / 6;
            fan.face(k === 5 || j === 0 ? edge : j % 3 ? c : deep, [
              pos(u, b),
              pos(u, h),
              pos(v, h),
              pos(v, b),
            ]);
          }
        const start = pos(0.159, 0.801),
          last = pos(0.059, 0.532);
        fan.beam(silver, start, last, 0.009);
        fan.beam(silver, start, pos(0.477, 0.625), 0.009);
        fan.beam(edge, pos(1, 1), pos(0.069, 0.177), 0.017);
      }
      const node = mount(root, fan, 0.165 * d, 1.433, -0.409);
      blades.push(node);
    }
    mount(root, f);
    return (t, run) => {
      for (let i = 0; i < 2; i++) {
        const d = i ? 1 : -1;
        const node = blades[i],
          q = Math.sin(2.7 * t + 0.61 * i);
        node.rotation.y = d * (0.101 + 0.103 * q - 0.139 * run);
        node.rotation.z = d * (-0.114 + 0.047 * q - 0.096 * run);
        node.rotation.x = -0.085 + 0.124 * run;
      }
    };
  }
  return { bind, shoulder, crown, shield, greaves, coat, sails };
})();
