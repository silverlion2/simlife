"use strict";
// Salvage honours. Each fitting is fastened to a joint already used by the
// equipment. Its enamel can pick up the colour of the piece under it.
Art.insignia = (() => {
  const { Form, pi, tau, lit, alloy, chased, lacquer } = Art;
  const { leaf, brooch, mount } = Art.craft;
  const bronze = alloy(0xa36532),
    silver = alloy(0xd0b689),
    dark = alloy(0x352637);
  const sides = [-1, 1];
  function bind(kit, o) {
    const palettes = [
      [0x15484c, 0x102c35, 0xb28346, 0x6cccb9],
      [0x334b71, 0x202a45, 0xaab9c0, 0xaccded],
      [0x7b2a26, 0x491b21, 0xc58041, 0xf6b779],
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
    const { edge, gem, c, deep } = p.honor;
    for (const d of sides) {
      // Keep the temple clear for the cheek plate. The coiled shell
      // narrows towards its raised spire, behind the eye and brow.
      const path = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26,
          a = t * 5.36 - 0.779;
        const r = 0.198 - 0.131 * t;
        path.push([
          d * (0.186 + 0.138 * t + 0.031 * Math.sin(pi * t)),
          0.174 - r * Math.cos(a),
          -0.054 - r * Math.sin(a) - 0.128 * t,
          0.063 - 0.049 * t,
        ]);
      }
      f.sweep(deep, path, 12);
      for (let i = 0; i < 26; i += 2) {
        const [x, y, z, r] = path[i],
          n = path[i + 1];
        const end = [x + (n[0] - x) * 0.373, y + (n[1] - y) * 0.373, z + (n[2] - z) * 0.373, r * 1.104];
        f.sweep(i % 4 ? edge : bronze, [[x, y, z, r * 1.066], end], 11);
      }
      const [x, y, z] = path[26];
      f.rock(edge, x, y, z, 0.06, 0.068, 0.059);
      f.rock(lit(gem), x + d * 0.011, y, z + 0.01, 0.036, 0.045, 0.036);
      // Paired ogives over the brow. The lower scallops follow the
      // fluted cap and the rolled rim tips back up at the centre.
      const brow = [
        [d * 0.217, 0.024, 0.095, 0.011],
        [d * 0.186, 0.061, 0.179, 0.014],
        [d * 0.156, 0.118, 0.223, 0.014],
        [d * 0.093, 0.121, 0.262, 0.012],
        [0, 0.151, 0.293, 0.017],
      ];
      f.sweep(edge, brow, 9);
      const socket = [d * 0.203, 0.076, 0.143, 0.018];
      const finial = [d * 0.142, 0.398, 0.008, 0.003];
      const peak = [0, 0.472, 0.081, 0.004];
      f.sweep(deep, [socket, [d * 0.183, 0.193, 0.099, 0.029], [d * 0.156, 0.275, 0.038, 0.016], finial], 10);
      f.sweep(
        edge,
        [
          [d * 0.173, 0.091, 0.172, 0.009],
          [d * 0.184, 0.203, 0.127, 0.012],
          [d * 0.16, 0.289, 0.063, 0.007],
          finial,
        ],
        7,
      );
      f.sweep(
        edge,
        [
          [d * 0.161, 0.154, 0.219, 0.008],
          [d * 0.105, 0.222, 0.216, 0.011],
          [d * 0.079, 0.31, 0.187, 0.009],
          [d * 0.021, 0.342, 0.157, 0.011],
          peak,
        ],
        7,
      );
      f.sweep(
        bronze,
        [
          [d * 0.091, 0.12, 0.251, 0.009],
          [d * 0.066, 0.184, 0.245, 0.008],
          [d * 0.091, 0.228, 0.221, 0.008],
          [d * 0.162, 0.24, 0.101, 0.004],
        ],
        6,
      );
      leaf(f, c, edge, [d * 0.156, 0.226, 0.105], [d * 0.143, 0.382, 0.026], 0.025, deep);
      f.rock(edge, d * 0.098, 0.221, 0.226, 0.04, 0.035, 0.033);
      f.rock(lit(gem), d * 0.097, 0.221, 0.239, 0.021, 0.023, 0.018);
      f.rock(bronze, d * 0.215, 0.046, 0.105, 0.044, 0.044, 0.043);
    }
    leaf(f, deep, edge, [0, 0.106, 0.283], [0, 0.476, 0.079], 0.044, edge, 0.417);
    f.sweep(
      bronze,
      [
        [0, 0.046, 0.258, 0.009],
        [0, 0.151, 0.286, 0.011],
        [0, 0.331, 0.178, 0.008],
        [0, 0.471, 0.081, 0.003],
      ],
      7,
    );
    brooch(f, edge, gem, 0, 0.144, 0.286, 0.05, 10);
    f.rock(lit(gem), 0, 0.309, 0.198, 0.023, 0.062, 0.019);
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
  // The award is a pair of miniature lateen sails. Tension on the
  // shield opens the hinge pins successively, starting with the head
  // of the sail. Each spar and its attached cloth pivot as a rigid
  // section. Keep the ship's colours and the mantle device readable.
  function sails(root, p) {
    const { edge, gem, c, deep } = p.honor;
    const f = new Form(),
      vanes = [];
    const pivot = 0.177,
      at = 1.49,
      z = -0.486;
    const bossZ = z - 0.011;
    f.rod(dark, 0, at, -0.342, 0.271, 0.286, 0.271, pi / 2, 0, 0, 22);
    f.hoop(bronze, 0, at, bossZ, 0.138, 0.015, 0, 0, 0, 24);
    f.hoop(edge, 0, at, bossZ - 0.008, 0.109, 0.007, 0, 0, 0, 28);
    f.rock(deep, 0, at, bossZ, 0.192, 0.193, 0.054);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12,
        x = Math.cos(a),
        y = Math.sin(a);
      f.rock(i % 3 ? bronze : edge, x * 0.134, at + y * 0.134, bossZ - 0.019, 0.016, 0.016, 0.013);
      if (i % 3 === 0)
        leaf(
          f,
          edge,
          bronze,
          [x * 0.034, at + y * 0.034, bossZ - 0.044],
          [x * 0.11, at + y * 0.11, bossZ - 0.026],
          0.017,
        );
    }
    f.rock(lit(gem), 0, at, bossZ - 0.061, 0.078, 0.103, 0.056);
    for (const d of sides) {
      f.sweep(
        dark,
        [
          [d * 0.025, at - 0.079, z + 0.12, 0.061],
          [d * pivot, at, z, 0.037],
          [d * 0.253, at + 0.114, z + 0.104, 0.026],
        ],
        10,
      );
      f.hoop(edge, d * pivot, at, z - 0.032, 0.045, 0.008, 0, 0, 0, 14);
      f.rod(bronze, d * pivot, at, z, 0.062, 0.138, 0.062, pi / 2);
      for (let i = 0; i < 3; i++) {
        const fan = new Form();
        const point = (v, t, relief = 0) => {
          const pitch = i + v;
          const scoop = Math.sin(pi * v);
          // Curved luff, ridge along each rib, scalloped leech.
          const depth = 0.443 + 0.067 * pitch - 0.046 * pitch * pitch;
          const h = 0.69 - 0.281 * pitch;
          const x = 0.277 + 0.065 * pitch - 0.012 * pitch * pitch;
          const tuck = t * (1 - 0.128 * scoop);
          const fill = 0.054 * Math.sin(pi * t) * scoop;
          return [
            d * (x * tuck + 0.016 * Math.sin(pi * t)),
            h * tuck - 0.056 * t * scoop,
            -depth * tuck - 0.079 * t * t - 0.013 * i - fill - relief,
          ];
        };
        for (let j = 0; j < 6; j++)
          for (let k = 1; k < 8; k++) {
            const u = j / 6,
              v = (j + 1) / 6,
              a = k / 8,
              b = (k + 1) / 8;
            fan.face(j === 0 || j === 5 || k === 7 ? deep : c, [
              point(u, a),
              point(u, b),
              point(v, b),
              point(v, a),
            ]);
          }
        // The lower section carries the trailing rib.
        for (const v of i === 2 ? [0, 1] : [0]) {
          fan.sweep(
            dark,
            [
              [...point(v, 0), 0.028],
              [...point(v, 0.417), 0.022],
              [...point(v, 0.81), 0.015],
              [...point(v, 1.064), 0.004],
            ],
            7,
          );
          fan.sweep(
            edge,
            [
              [...point(v, 0.071, 0.017), 0.008],
              [...point(v, 0.519, 0.019), 0.007],
              [...point(v, 1.051), 0.002],
            ],
            5,
          );
          fan.rock(bronze, ...point(v, 0.736), 0.037, 0.033, 0.036);
          fan.rock(edge, ...point(v, 0.928), 0.032, 0.045, 0.037);
          fan.rock(lit(gem), ...point(v, 0.931, 0.018), 0.018, 0.026, 0.017);
        }
        // Bound edge and short ivory stitches.
        for (const b of [0.853, 1]) {
          const path = Array.from({ length: 10 }, (_, j) => [
            ...point(j / 9, b, b === 1 ? 0 : 0.009),
            b === 1 ? 0.007 : 0.0042,
          ]);
          fan.sweep(b === 1 ? bronze : edge, path, 5);
        }
        fan.sweep(
          silver,
          [
            [...point(0.131, 0.72, 0.013), 0.003],
            [...point(0.517, 0.58, 0.013), 0.004],
            [...point(0.869, 0.729, 0.013), 0.003],
          ],
          5,
        );
        const node = mount(root, fan, d * pivot, at, z);
        node.userData.lateen = i;
        vanes.push({ d, i, node });
      }
    }
    mount(root, f);
    const smooth = (x) => {
      x = Math.max(0, Math.min(1, x));
      return x * x * (3 - 2 * x);
    };
    return (t, run, elapsed = -1) => {
      for (const { i, d, node } of vanes) {
        const q = Math.sin(2.69 * t + 0.36 * d + 0.155 * i);
        const h = elapsed - 0.024 * i;
        const lift = smooth(h / 0.139) * (1 - smooth((h - 0.202) / 0.489));
        node.rotation.set(
          -0.081 + 0.119 * run + 0.032 * q + 0.041 * lift,
          d * (0.046 + 0.029 * q + 0.173 * run - (0.67 + 0.037 * i) * lift),
          d * (-0.013 + 0.032 * q - 0.063 * run + (0.144 - 0.161 * i) * lift),
          "YXZ",
        );
      }
    };
  }
  return { bind, shoulder, crown, shield, greaves, coat, sails };
})();
