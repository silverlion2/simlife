"use strict";
// Street furnishings and shared tracks. Service area, cart signs and workers
// are all derived from the current city, including after a relocation.
Art.traffic = (() => {
  const { T, pi, tau, Form, lit, alloy, tile } = Art;
  const {
    block,
    ashlar,
    granite,
    cut,
    oak,
    pine,
    iron,
    post,
    trim,
    bronze,
    crimson,
    lamp,
    flag,
    lantern,
    crate,
    slate,
  } = Art.townKit;
  const C = FrostCivic;
  const both = [-1, 1];
  // The water clears the brass lip at r = .364 and reaches the basin
  // at r = .571, y = .455. Droplet highlights use this same trajectory.
  const spout = (u) => 0.259 + 0.312 * u;
  const jet = (u) => 1.272 + 0.594 * u - 1.411 * u * u;
  function water(f, x, z, i) {
    const angle = (tau * i) / 6 + 0.228,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const axis = (r, y, w) => [x + c * r, y, z + s * r, w];
    f.sweep(bronze, [axis(0.161, 1.237, 0.041), axis(0.227, 1.254, 0.036), axis(0.259, 1.272, 0.042)], 6);
    const path = [];
    for (let j = 0; j <= 9; j++) {
      const u = j / 9;
      path.push(axis(spout(u), jet(u), 0.008 + 0.011 * (1 - u) ** 3));
    }
    f.sweep(alloy(0x43626b), path, 3);
    // Narrow broken reflections run on the lee side of the falling water.
    const streak = (u, offset) => {
      const r = spout(u) + 0.009,
        side = offset + 0.0049 * Math.sin(17 * u + i);
      return [x + c * r - s * side, jet(u) + 0.008, z + s * r + c * side];
    };
    for (let j = 0; j < 9; j++) {
      const a = j / 9,
        b = (j + 1) / 9;
      f.face(
        lit(j < 2 ? 0xb3c4c8 : 0x8baeb5),
        [streak(a, -0.005), streak(a, 0.007), streak(b, 0.004), streak(b, -0.005)],
        undefined,
        [0.29, 0.73, 0.35 + 0.23 * Math.sin(i - j), 0.18],
      );
    }
    // Only the crests break the surface. A complete glowing ring reads
    // as a painted symbol when the camera is just above the water.
    const ripple = (a, r) => [
      x + c * spout(1) + Math.cos(a) * r,
      0.454 + 0.0031 * Math.sin(4 * a + i),
      z + s * spout(1) + Math.sin(a) * r,
    ];
    for (let j = 0; j < 11; j++) {
      const a = (j * tau) / 11 + angle,
        b = a + 0.559;
      const r = j < 6 ? 0.048 : 0.067;
      f.face(
        lit(j < 6 ? 0x769292 : 0x92afae),
        [ripple(a, r), ripple(a, r + 0.011), ripple(b, r + 0.008), ripple(b, r)],
        undefined,
        [0.51, 0.19, 0.44, 0.96],
      );
    }
  }
  function fountain(f, x, z) {
    for (const [y, r, h, m] of [
      [0.044, 0.882, 0.087, granite],
      [0.123, 0.813, 0.12, cut],
      [0.249, 0.726, 0.231, ashlar],
      [0.337, 0.781, 0.067, bronze],
      [0.381, 0.744, 0.091, cut],
      [0.409, 0.652, 0.083, alloy(0x2c535b)],
    ])
      f.rod(m, x, y, z, r * 2, h, r * 2);
    f.turn(
      cut,
      x,
      0.364,
      z,
      [
        [0, 0.248],
        [0.29, 0.132],
        [0.64, 0.087],
        [0.767, 0.298],
        [0.829, 0.364],
        [0.894, 0.364],
        [0.897, 0.272],
        [0.81, 0.152],
      ],
      1,
      16,
    );
    f.rod(trim, x, 1.219, z, 0.732, 0.051, 0.732);
    f.orb(trim, x, 1.311, z, 0.194, 0.312, 0.194);
    for (let i = 0; i < 6; i++) water(f, x, z, i);
  }
  const waterlight = new T.Color(0xbcd5d9),
    amber = new T.Color(0xeacc99);
  // Advance only while at street level, in sight of a working fountain.
  // A bead's streak follows its actual downward velocity through the arc.
  function spray(stream, camera, t) {
    stream.open(camera);
    const eye = camera.position;
    for (const d of both) {
      const x = d * 2.782,
        z = 3.318;
      if (Math.hypot(eye.x - x, eye.z - z) > 9.5) continue;
      for (let i = 0; i < 6; i++) {
        const angle = (tau * i) / 6 + 0.228,
          c = Math.cos(angle),
          s = Math.sin(angle),
          seed = i * 0.271 + d * 0.076;
        for (let k = 0; k < 3; k++) {
          const u = (1 + seed + t * 1.871 + k / 3) % 1;
          const r = spout(u) + 0.008;
          stream.spark(
            x + c * r,
            jet(u),
            z + s * r,
            0.016,
            i === 3 ? amber : waterlight,
            0.547,
            0.015 * c,
            0.048 * (0.594 - 2.822 * u),
            0.015 * s,
          );
        }
        const v = (1 + t * 4.1 + seed) % 1;
        const r = spout(1) - v * 0.072;
        stream.spark(
          x + c * r,
          0.463 + 0.208 * v * (1 - v),
          z + s * r,
          0.027,
          waterlight,
          0.521 * (1 - v),
          -c * 0.014,
          0.036 * (1 - 2 * v),
          -s * 0.014,
        );
      }
    }
    stream.finish();
  }
  // The city-side approach fans around the gate. The warehouse apron
  // doubles as a loading bay. Both join the span outside the existing
  // lamps. Each course is [Z, walking height, near X, far X], mirrored.
  const apron = [
    [
      [17.66, 0.089, 0.647, 2.784], [18.39, 0.148, 0.681, 3.728],
      [18.88, 0.237, 0.806, 4.323], [19.617, 0.406, 1.18, 5.397],
      [20.031, 0.497, 1.535, 5.625], [20.636, 0.641, 2.273, 5.739],
      [20.84, 0.668, 2.273, 5.799], [21.572, 0.668, 2.273, 5.849],
    ],
    [
      [17.981, 0.086, 10.961, 11.606], [18.436, 0.207, 10.676, 11.635],
      [18.871, 0.299, 10.228, 11.896], [19.19, 0.377, 9.981, 12.162],
      [19.536, 0.438, 9.86, 12.216], [20.264, 0.487, 9.857, 12.234],
      [20.933, 0.668, 10.112, 11.772], [21.572, 0.668, 9.931, 11.772],
    ],
    [
      [21.572, 0.668, 2.273, 11.772], [22.37, 0.668, 2.357, 11.714],
      [23.58, 0.668, 2.733, 11.333], [24.573, 0.668, 3.803, 10.244],
    ],
  ];
  function slipway(x, z, ease = 0) {
    const u = Math.abs(x);
    const rows = apron[z >= 21.572 ? 2 : u < 7 ? 0 : 1];
    if (z < rows[0][0] - ease || z > rows[rows.length - 1][0]) return 0;
    let i = 1;
    while (z > rows[i][0]) i++;
    const a = rows[i - 1], b = rows[i];
    const t = Math.max(0, (z - a[0]) / (b[0] - a[0]));
    const left = a[2] + (b[2] - a[2]) * t, right = a[3] + (b[3] - a[3]) * t;
    const margin = Math.min(u - left, right - u, z - rows[0][0]);
    const y = a[1] + (b[1] - a[1]) * t;
    if (!ease) return margin < 0 ? 0 : y;
    // The visitor can cross the side of the ramp. Ease from the stones
    // in that case. A wheel on the timber stays on the actual grade.
    const q = Math.max(0, Math.min(1, 0.5 + margin / ease));
    return y * q * q * (3 - 2 * q);
  }
  function timberQuay(f, d) {
    const damp = tile(0, 0x735449), heart = tile(0, 0x936e56);
    const band = alloy(0x82776a), nail = alloy(0xa58662);
    const palette = [oak, heart, damp, heart, oak, heart, heart];
    let count = 0;
    // Each skewed cross-board has its own end grain, caulked seam and
    // wear. No unmodelled cracks for the point sampler to fall through.
    for (const rows of apron) for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      const n = Math.max(1, Math.round((b[0] - a[0]) / 0.249));
      const point = (t, u, drop = 0) => {
        const l = a[2] + t * (b[2] - a[2]);
        const r = a[3] + t * (b[3] - a[3]);
        return [d * (l + (r - l) * u), a[1] + t * (b[1] - a[1]) - drop, a[0] + t * (b[0] - a[0])];
      };
      const face = (m, pts) => f.face(m, d > 0 ? pts : pts.reverse());
      for (let j = 0; j < n; j++) {
        const t = j / n, h = (j + 1) / n;
        const inset = t + 0.043 / n;
        const m = ++count;
        const joints = rows === apron[2] ? (m % 2 ? [0, 0.41, 0.75, 1] : [0, 0.26, 0.64, 1]) : [0, 1];
        face(post, [point(t, 0), point(inset, 0), point(inset, 1), point(t, 1)]);
        for (let p = 1; p < joints.length; p++) {
          const u = joints[p - 1], v = joints[p];
          const paint = palette[(m + 2 * p) % palette.length];
          const pts = [point(inset, u), point(h, u), point(h, v), point(inset, v)];
          const row = ((m * 3 + p) % 7) * 0.119;
          const uv = [[0, row], [0, row + 0.151], [1, row + 0.151], [1, row]];
          f.face(paint, d > 0 ? pts : pts.reverse(), d > 0 ? uv : uv.reverse(), [0.78, 1, 1.08, 0.84]);
        }
        for (const u of [0, 1]) {
          const edge = [point(t, u), point(t, u, 0.132), point(h, u, 0.132), point(h, u)];
          face(m % 2 ? damp : heart, u === 0 ? edge : edge.reverse());
          if (m % 3 !== 1) continue;
          const pin = point((j + 0.5) / n, u ? 0.97 : 0.03, -0.002);
          f.box(nail, ...pin, 0.034, 0.009, 0.034);
        }
      }
      for (const u of [0, 1]) {
        f.beam(post, point(0, u, 0.154), point(1, u, 0.154), 0.161, 0.147);
        f.beam(band, point(0, u, 0.028), point(1, u, 0.028), 0.048, 0.039);
      }
      // Keep the cleats at the sides of the ramps below ankle height.
      if (a[1] < b[1]) for (const u of [0, 1]) {
        const pt = point(0.5, u, 0.094);
        f.box(iron, ...pt, 0.184, 0.217, 0.085);
        f.box(band, ...pt, 0.194, 0.044, 0.097);
      }
    }
    f.box(post, 7.024 * d, 0.524, 24.546, 6.668, 0.219, 0.168);
    f.box(heart, 7.024 * d, 0.59, 24.566, 6.513, 0.101, 0.163);
    f.box(band, 7.024 * d, 0.654, 24.555, 6.48, 0.043, 0.093);
    f.box(damp, 7.89 * d, 0.578, 21.567, 4.119, 0.144, 0.098);
    // Leave the bow of the sheltered skiff clear under the west quay.
    const knots = [[2.259, 22.166], [3.773, 24.528], [5.957, 24.603], [8.143, 24.603], [10.28, 24.52], [11.8, 22.166]];
    for (let i = 0; i < knots.length; i++) {
      const [u, z] = knots[i], x = u * d;
      const hull = d < 0 && i === 1;
      const mooring = i !== 2 && i !== 3;
      const base = hull ? 0.457 : -0.543, top = mooring ? 0.987 : 0.787;
      f.rod(post, x, (top + base) / 2, z, 0.217, top - base, 0.217);
      f.rod(iron, x, top - 0.051, z, 0.246, 0.088, 0.246);
      f.rod(band, x, top - 0.017, z, 0.252, 0.024, 0.252);
      if (mooring) f.rod(bronze, x, 0.751, z, 0.233, 0.051, 0.233);
      if (!hull) {
        f.beam(heart, [x, -0.182, z], [x + (u < 7 ? 1 : -1) * d * 0.691, 0.481, z - 0.384], 0.139);
        f.rod(iron, x, 0.204, z, 0.232, 0.081, 0.232);
      }
    }
    for (const u of [3.768, 10.316]) {
      const s = u < 7 ? -d : d;
      const x = u * d;
      f.sweep(heart, [[x, 0.852, 24.553, 0.032], [x + 0.462 * s, 0.729, 24.034, 0.027],
        [x + 0.91 * s, 0.773, 23.654, 0.024]], 5);
      f.rod(post, x + 0.91 * s, 0.607, 23.654, 0.168, 0.511, 0.168);
      f.rod(band, x + 0.91 * s, 0.832, 23.654, 0.187, 0.05, 0.187);
    }
  }
  function streets(g) {
    const s = g.s,
      c = s.civic;
    const f = new Form();
    // Pavers beside every improved lot remain when the building moves.
    for (let i = 0; i < C.plots.length; i++) {
      const p = C.plots[i];
      if (p.need > g.hall) continue;
      const curb = C.curb(i),
        r = Math.sign(curb.x),
        outer = Math.abs(curb.x) > 5;
      const improved = c.paving[i];
      const x = curb.x,
        z = curb.z;
      if (outer || improved) {
        for (let j = -5; j <= 5; j++) {
          const dz = z + j * 0.671;
          f.box(improved ? cut : granite, x, 0.037, dz, 1.097, 0.062, 0.639);
          if (improved) for (const d of both) f.box(bronze, x + 0.481 * d, 0.075, dz, 0.051, 0.014, 0.682);
        }
        if (improved) {
          f.box(iron, x, 0.091, z, 0.503, 0.042, 0.503, 0, pi * 0.25);
          f.box(trim, x, 0.109, z, 0.339, 0.044, 0.339, 0, pi * 0.25);
          f.rock(iron, x, 0.139, z, 0.255, 0.074, 0.255);
        }
      }
      if (outer && z < 15) {
        const zz = C.crossing(z);
        // Cross the avenue through the same gates used by deliveries.
        for (let j = 0; j < 14; j++)
          f.box(improved ? ashlar : granite, r * (2.597 + j * 0.628), 0.048, zz, 0.601, 0.082, 0.756);
      }
    }
    if (c.works[0]) for (const d of both) fountain(f, d * 2.782, 3.318);
    if (c.works[1]) {
      for (const d of both) {
        f.rod(oak, d * 2.368, 1.937, 16.697, 0.227, 3.881, 0.226);
        f.rod(granite, d * 2.368, 0.46, 16.697, 0.413, 0.961, 0.413);
        f.beam(post, [d * 2.36, 2.35, 16.697], [d * 1.403, 3.431, 16.697], 0.146);
        lamp(f, d * 1.829, 2.929, 16.736, 1.12);
        flag(f, d * 2.366, 16.69, 3.61, 1.846);
      }
      f.box(oak, 0, 3.623, 16.7, 5.276, 0.299, 0.558);
      f.box(trim, 0, 3.633, 16.989, 5.334, 0.063, 0.081);
      for (const d of both)
        f.box(slate(Art.roofs[1]), 0, 4.011, 16.701 + d * 0.286, 5.434, 0.117, 1.114, d * 0.931);
      f.hoop(trim, 0, 3.313, 17.087, 0.413, 0.057);
      f.rock(lit(0xf4ad43), 0, 3.323, 17.079, 0.312, 0.483, 0.231);
    }
    if (c.works[2]) {
      for (const d of both)
        for (const k of [-1, 1]) {
          const x = 18.981 * d,
            z = k * 7.711;
          f.rod(post, x, 1.482, z, 0.127, 3.001, 0.127);
          f.sweep(bronze, [
            [x, 2.931, z, 0.084],
            [x + d * 0.616, 3.742, z, 0.059],
            [x + d * 2.01, 4.212, z, 0.012],
          ]);
          flag(f, x, z, 2.711, 3.128);
          f.box(0x15565b, x, 1.551, z, 0.098, 1.739, 1.123);
          for (let j = -1; j <= 1; j++) f.rock(trim, x, 1.463 + j * 0.443, z, 0.18, 0.297, 0.438);
          lamp(f, x + d * 1.849, 4.049, z, 1.27);
        }
    }
    if (c.festival) {
      for (const z of [-5.4, 5.5, 12.04]) {
        for (const d of both) f.rod(post, d * 2.933, 2.257, z, 0.091, 4.511, 0.091);
        const node = (t) => [t * 2.927, 3.712 + t * t * 0.77, z];
        const colors = [
          [0xc83b67, 0xfed5bd, 0x26605b, 0xd8a049],
          [0x227c77, 0xeee2ae, 0x295684, 0xce5830],
          [crimson, 0xdab253, 0x356881, 0xea8843],
          [0x2d506d, 0xd1e8ed, 0x31827c, 0xaf3245],
        ][C.season(c)];
        for (let i = 0; i < 16; i++) {
          const v = i * 0.125 - 1;
          const a = node(v),
            b = node(v + 0.125),
            u = node(v + 0.063);
          f.beam(bronze, a, b, 0.029);
          if (i % 4 === 1) lamp(f, u[0], u[1] - 0.23, z, 0.671);
          else
            f.face(
              Art.townKit.canvas(colors[i % 4]),
              [a, b, [u[0], u[1] - 0.494, z + 0.106]],
              [
                [0, 1],
                [1, 1],
                [0.5, 0],
              ],
            );
        }
      }
    }
    if (g.hall >= 4 && c.open) for (const d of both) timberQuay(f, d);
    Art.seasonal?.decorate(f, s);
    Art.patrol.posts(f, s);
    return Art.patina?.bake(f) ?? f.bake();
  }

  function trolley(kind, ward, cargo = null) {
    const cart = new T.Group(),
      body = new Form(),
      wheels = [];
    for (const d of both) {
      const x = d * 0.234;
      body.box(oak, x, 0.386, 0.012, 0.072, 0.083, 0.902);
      body.beam(oak, [x, 0.396, -0.398], [x, 0.793, -0.818], 0.067, 0.07, true);
      body.beam(0x8b5134, [x, 0.793, -0.814], [x, 0.797, -1.032], 0.05, 0.05, true);
      body.rod(trim, x, 0.797, -1.037, 0.067, 0.036, 0.067, pi / 2);
      body.rod(bronze, x, 0.792, -0.803, 0.074, 0.055, 0.074, pi / 2);
      body.box(post, d * 0.359, 0.473, 0.066, 0.052, 0.172, 0.883);
      body.box(bronze, d * 0.374, 0.567, 0.066, 0.063, 0.051, 0.911);
      body.box(post, 0, 0.501, 0.066 + d * 0.434, 0.743, 0.157, 0.073);
      const wheel = new Form();
      for (const [r, m] of [
        [0.307, iron],
        [0.27, oak],
      ])
        wheel.hoop(m, 0, 0, 0, r, 0.031, 0, pi / 2, 0, 17);
      wheel.rod(bronze, -0.012 * d, 0, 0, 0.145, 0.102, 0.151, 0, 0, pi / 2);
      for (let j = 0; j < 4; j++) {
        const a = (pi * j) / 4,
          y = 0.27 * Math.sin(a),
          z = 0.27 * Math.cos(a);
        wheel.beam(oak, [0, y, z], [0, -y, -z], 0.034);
      }
      const m = wheel.bake();
      m.position.set(d * 0.431, 0.339, 0.078);
      wheels.push(m);
      cart.add(m);
    }
    body.box(pine, 0, 0.392, 0.061, 0.721, 0.086, 0.903);
    if (ward != null) Art.patrol.cargo(body, ward);
    else if (cargo != null) cart.userData.hold = stow(cart, cargo);
    else payload(cart, body, kind);
    cart.add(body.bake());
    cart.userData.roll = (distance, turn = 0) => {
      for (const m of wheels) m.rotation.x = (distance - m.position.x * turn) / 0.338;
    };
    return cart;
  }
  // Two glazed water jars are slung beside a short coopered butt.
  // Every part sits on the same deck in both map and walking views.
  function waterJars(f, removable = false) {
    const z = -0.126;
    f.turn(
      removable ? Art.hide(0x755035) : oak,
      0,
      0.433,
      z,
      [
        [0, 0.152],
        [0.04, 0.174],
        [0.267, 0.191],
        [0.493, 0.167],
        [0.512, 0.16],
        [0.512, 0],
      ],
      1,
      11,
    );
    for (const h of [0.052, 0.151, 0.397, 0.476]) {
      const r = h < 0.06 || h > 0.47 ? 0.18 : 0.191;
      f.turn(
        iron,
        0,
        0.433 + h,
        z,
        [
          [0, r],
          [0.026, r],
        ],
        1,
        11,
      );
    }
    f.turn(
      removable ? Art.hide(0x462b1e) : post,
      0,
      0.943,
      z,
      [
        [0, 0.137],
        [0.011, 0.135],
        [0.011, 0],
      ],
      1,
      11,
    );
    f.box(bronze, 0.043, 0.963, z + 0.032, 0.043, 0.033, 0.052, 0, -0.28);
    for (const d of both) {
      const a = d * 0.152,
        b = 0.242,
        glaze = d < 0 ? 0x366177 : 0x315970;
      f.turn(
        glaze,
        a,
        0.434,
        b,
        [
          [0, 0.091],
          [0.042, 0.119],
          [0.276, 0.132],
          [0.342, 0.121],
          [0.389, 0.087],
          [0.405, 0.053],
          [0.444, 0.053],
        ],
        1,
        10,
      );
      f.turn(
        bronze,
        a,
        0.856,
        b,
        [
          [0, 0.06],
          [0.027, 0.065],
          [0.032, 0.055],
        ],
        1,
        10,
      );
      f.turn(
        0x976043,
        a,
        0.862,
        b,
        [
          [0, 0.041],
          [0.041, 0.05],
          [0.048, 0],
        ],
        1,
        7,
      );
      for (const y of [0.582, 0.731])
        f.turn(
          y < 0.6 ? 0x744431 : 0xb49362,
          a,
          y,
          b,
          [
            [0, 0.133],
            [0.019, 0.133],
          ],
          1,
          10,
        );
      f.sweep(
        iron,
        [
          [a, 0.752, b - 0.126, 0.013],
          [a, 0.909, b - 0.121, 0.012],
          [a, 0.969, b - 0.064, 0.01],
          [a, 0.969, b + 0.064, 0.01],
          [a, 0.909, b + 0.121, 0.012],
          [a, 0.752, b + 0.126, 0.013],
        ],
        4,
      );
      f.beam(0x885137, [a, 0.968, b - 0.059], [a, 0.968, b + 0.059], 0.033, 0.038);
      for (const side of both) {
        f.box(bronze, a, 0.749, b + side * 0.124, 0.038, 0.038, 0.019, 0, 0, pi / 4);
        const x = a + side * 0.128;
        f.face(0xc9b68a, [
          [x, 0.718, b],
          [x, 0.654, b + 0.036],
          [x, 0.619, b],
          [x, 0.654, b - 0.036],
        ]);
      }
    }
  }
  // A shallow carrier sits between the cart rails in either level of
  // detail. Keep the load's centre inside the wheelbase. Flour and salt
  // are too fine to read from above, so the shape of the load comes first.
  const rope = Art.hide(0xb58851),
    flaxen = Art.pelt(0xd0b47a),
    willow = Art.hide(0x8c5630);
  function wheatBags(f, fine) {
    // Leave one sack open for inspection. The tied tops and bent ears
    // distinguish a grain wagon from the smaller merchant sacks.
    for (const d of both)
      for (const side of both) {
        const x = d * 0.148,
          z = 0.053 + side * 0.179;
        const seam = side > 0 ? 0x966637 : 0xb38a54;
        const open = d === 1 && side === 1;
        f.turn(
          Art.pelt(seam),
          x,
          0.438,
          z,
          [
            [0, 0.106],
            [0.08, 0.137],
            [0.207, 0.126],
            [0.276, open ? 0.124 : 0.089],
            [0.308, open ? 0.109 : 0.039],
            [0.352, open ? 0.091 : 0.052],
          ],
          1.154,
          fine ? 11 : 8,
        );
        if (!open) {
          f.turn(
            flaxen,
            x,
            0.753,
            z,
            [
              [0, 0.038],
              [0.062, 0.094],
              [0.06, 0.056],
              [0.025, 0.016],
              [0, 0],
            ],
            1,
            fine ? 8 : 6,
          );
          f.rod(willow, x, 0.752, z, 0.111, 0.016, 0.114);
          f.beam(rope, [x, 0.753, z + 0.039], [x + 0.041, 0.638, z + 0.151], 0.019);
        } else {
          f.turn(
            flaxen,
            x,
            0.762,
            z,
            [
              [0, 0.108],
              [0.027, 0.106],
              [0.031, 0.088],
              [0.018, 0.081],
            ],
            1.143,
            fine ? 11 : 8,
          );
          f.turn(
            0xd6a03f,
            x,
            0.782,
            z,
            [
              [0, 0.086],
              [0.024, 0.055],
              [0.038, 0],
            ],
            1.157,
            fine ? 9 : 7,
          );
          for (let j = -1; j <= 1; j++) {
            const stalk = (h, dx = 0, dz = 0) => [x + j * (h - 0.711) * 0.422 + dx, h, z - j * 0.031 + dz];
            const tip = 0.99 - Math.abs(j) * 0.021;
            f.beam(0xddad4b, stalk(0.784), stalk(tip), 0.007);
            for (let k = 0; k < 5; k++) {
              const q = tip - 0.038 - k * 0.018,
                dir = k % 2 ? 1 : -1;
              const blade = k % 2 ? 0xe3ad43 : 0xffdc72;
              f.face(blade, [
                stalk(q - 0.022),
                stalk(q + 0.017, dir * 0.016),
                stalk(q + 0.038, dir * 0.019),
                stalk(q + 0.006),
              ]);
              if (fine) f.rock(blade, ...stalk(q, dir * 0.009), 0.022, 0.043, 0.022, 0.09, 0, -0.413 * dir);
            }
          }
        }
      }
  }
  function hamper(f, fine) {
    f.box(willow, 0, 0.451, 0.059, 0.589, 0.031, 0.717);
    for (const d of both) {
      f.box(willow, d * 0.283, 0.543, 0.059, 0.027, 0.181, 0.707);
      f.box(willow, 0, 0.543, 0.059 + d * 0.343, 0.581, 0.181, 0.021);
      f.box(rope, d * 0.283, 0.618, 0.059, 0.039, 0.033, 0.726);
      f.box(rope, 0, 0.618, 0.059 + d * 0.343, 0.581, 0.033, 0.035);
      if (fine)
        for (const r of both) {
          f.box(rope, d * 0.283, 0.557, 0.059 + r * 0.231, 0.031, 0.183, 0.026);
          f.box(rope, 0.171 * r, 0.557, 0.059 + 0.343 * d, 0.022, 0.183, 0.03);
        }
    }
  }
  function bread(f, fine, column = -1) {
    if (column < 0) hamper(f, fine);
    // The upper loaves bridge the gaps between the lower ones.
    for (const d of both)
      for (let k = 0; k < 5; k++) {
        if (column >= 0 && k !== column) continue;
        const x = [-0.174, 0, 0.174, -0.087, 0.087][k],
          y = k > 2 ? 0.672 : 0.544,
          z = 0.058 + d * 0.164;
        f.turn(
          column < 0 ? (k % 2 ? 0xce762d : 0xdf8f38) : [0xc77334, 0xcf8139, 0xdc9c51][(k + d + 2) % 3],
          x,
          y,
          z,
          [
            [-0.155, 0],
            [-0.129, 0.059],
            [0, 0.089],
            [0.13, 0.057],
            [0.156, 0],
          ],
          0.923,
          fine ? 11 : 7,
          pi / 2,
        );
        if (fine && column >= 0) {
          for (const side of both) {
            for (let j = -2; j <= 2; j++) {
              const v = 0.154 - 0.008 * Math.abs(j);
              f.rock(0xedb175, x + j * 0.019, y + 0.025 - 0.004 * j * j, z + d * (v - 0.013),
                0.032, 0.007, 0.017, 0, 0.217, side * 0.31);
            }
            f.rock(0xe8a855, x + side * 0.052, y + 0.049, z - d * 0.071,
              0.018, 0.009, 0.034, 0.19, 0.48, 0);
          }
        }
        if (!fine && k < 3) continue;
        for (const j of both) {
          f.rock(0xffce7b, x, y + 0.075, z + j * 0.04, 0.119, 0.017, 0.036, 0, 0.37);
          if (fine) f.rock(0x864620, x, y + 0.081, z + j * 0.04, 0.089, 0.008, 0.013, 0, 0.37);
        }
      }
  }
  function catchOfDay(f, fine, column = -1) {
    if (column < 0) hamper(f, fine);
    const scales = alloy(0x9ab4b9),
      back = alloy(0x3d6577),
      fins = alloy(0x677f8d);
    for (let i = 0; i < 5; i++) {
      if (column >= 0 && i !== column) continue;
      const x = [-0.177, 0, 0.177, -0.089, 0.089][i],
        y = i > 2 ? 0.647 : 0.528;
      const d = i % 2 ? -1 : 1;
      const q = (u, h, k) => [x + u * d, y + h, 0.056 + k * d];
      f.turn(
        scales,
        x,
        y,
        0.056,
        [
          [-0.32, 0],
          [-0.236, 0.074],
          [-0.143, 0.086],
          [0.039, 0.055],
          [0.168, 0.022],
          [0.227, 0],
        ],
        0.824,
        fine ? 11 : 7,
        (d * pi) / 2,
      );
      f.face(fins, [q(-0.019, 0, 0.158), q(0, 0.023, 0.274), q(0.019, 0, 0.158)]);
      for (const side of both) {
        const fin = [q(0, 0.024, 0.252), q(0.079 * side, 0.042, 0.328), q(0, 0.016, 0.166)];
        f.face(fins, side < 0 ? fin.reverse() : fin);
        if (fine) f.beam(0xb68563, q(side * 0.063, 0.029, -0.219), q(side * 0.067, 0.027, -0.148), 0.012);
      }
      f.sweep(
        back,
        [
          [...q(0, 0.044, -0.267), 0.014],
          [...q(0, 0.055, -0.146), 0.024],
          [...q(0, 0.038, 0.052), 0.017],
          [...q(0, 0.012, 0.225), 0.005],
        ],
        fine ? 6 : 4,
      );
      f.rock(0x201921, ...q(-0.031, 0.059, -0.229), 0.034, 0.022, 0.034);
      if (fine) f.rock(0xf8d799, ...q(-0.036, 0.067, -0.231), 0.013, 0.009, 0.013);
    }
    if (fine && column < 0)
      for (const d of both)
        for (let i = 0; i < 7; i++)
          f.rock(
            0xbcd9d2,
            d * (0.226 + 0.005 * Math.cos(i)),
            0.593 + 0.014 * Math.sin(4 * i),
            -0.222 + 0.091 * i,
            0.072,
            0.059,
            0.081,
            0,
            2.21 * i,
          );
  }
  function jugPair(f, z, fine) {
    const rim = Art.lacquer(0x546c72);
    f.box(willow, 0, 0.529, z, 0.022, 0.173, 0.304);
    for (const d of both) {
      f.box(willow, 0, 0.501, z + d * 0.139, 0.596, 0.128, 0.022);
      f.box(rope, 0, 0.554, z + d * 0.139, 0.597, 0.022, 0.028);
    }
    for (const d of both) {
      const x = d * 0.152,
        y = 0.439;
      const glaze = Art.lacquer(d < 0 ? 0xcbb897 : 0x4e8683);
      f.turn(
        glaze,
        x,
        y,
        z,
        [
          [0, 0.085],
          [0.04, 0.091],
          [0.152, 0.136],
          [0.211, 0.115],
          [0.248, 0.073],
          [0.306, 0.065],
          [0.327, 0.08],
          [0.343, 0.079],
          [0.327, 0.057],
          [0.264, 0.039],
        ],
        1,
        fine ? 13 : 8,
      );
      f.turn(
        rim,
        x,
        y,
        z,
        [
          [0.151, 0.137],
          [0.171, 0.131],
          [0.189, 0.125],
        ],
        1,
        fine ? 13 : 8,
      );
      f.rod(0x674228, x, y + 0.318, z, 0.116, 0.042, 0.107);
      f.sweep(
        glaze,
        [
          [x, y + 0.292, z - 0.052, 0.016],
          [x, y + 0.29, z - 0.125, 0.015],
          [x, y + 0.212, z - 0.149, 0.016],
          [x, y + 0.165, z - 0.111, 0.021],
        ],
        fine ? 7 : 4,
      );
      if (fine)
        for (let i = 0; i < 10; i++) {
          const a = (i * tau) / 10;
          f.rock(rim, x + 0.096 * Math.cos(a), y + 0.228, z + 0.096 * Math.sin(a), 0.02, 0.028, 0.02);
        }
    }
  }
  // Wind the cloth around visible unfinished rods and add the same
  // tension straps seen on a smaller bale at a shipyard.
  function bolt(f, z, y, dye, fine) {
    const pigment = Art.pelt(dye);
    f.rod(pigment, 0, y, z, 0.211, 0.529, 0.212, 0, 0, pi / 2);
    f.rod(0xc39d75, 0, y, z, 0.057, 0.594, 0.057, 0, 0, pi / 2);
    for (const d of both) {
      f.rod(rope, d * 0.171, y, z, 0.214, 0.021, 0.217, 0, 0, pi / 2);
      if (fine) f.rod(0xebcc99, d * 0.263, y, z, 0.125, 0.009, 0.126, 0, 0, pi / 2);
    }
  }
  function merchant(f, z, spice, fine) {
    if (spice) {
      for (const d of both) {
        const x = d * 0.149;
        f.turn(
          flaxen,
          x,
          0.441,
          z,
          [
            [0, 0.103],
            [0.065, 0.121],
            [0.176, 0.137],
            [0.239, 0.118],
            [0.261, 0.131],
            [0.277, 0.121],
            [0.268, 0.097],
            [0.241, 0.094],
          ],
          1,
          fine ? 13 : 8,
        );
        const pigment = d < 0 ? 0xb14b22 : 0xf4b530;
        f.turn(
          pigment,
          x,
          0.7,
          z,
          [
            [-0.016, 0.112],
            [0.03, 0.069],
            [0.071, 0],
          ],
          1,
          fine ? 11 : 7,
        );
        if (fine)
          for (let i = 0; i < 11; i++) {
            const u = i * 2.39996,
              r = 0.033 * Math.sqrt(i);
            f.rock(
              i % 2 ? pigment : d < 0 ? 0x8f2116 : 0xcf7926,
              x + r * Math.cos(u),
              0.776 - r * 0.746,
              z + r * Math.sin(u),
              0.023,
              0.022,
              0.023,
            );
          }
      }
    } else {
      // Raw clay is traded as bound cakes; the ceramicist does the firing.
      for (let j = 0; j < 3; j++)
        for (const d of both)
          f.box(j === 1 ? 0x875541 : 0xa26046, d * 0.122, 0.479 + 0.079 * j, z, 0.235, 0.078, 0.242);
      for (const d of both) f.box(rope, d * 0.186, 0.56, z, 0.024, 0.251, 0.263);
    }
  }
  function flax(f, z, fine) {
    for (const d of both) {
      const h = 0.532 + (d + 1) * 0.077;
      f.turn(
        flaxen,
        0,
        h,
        z,
        [
          [-0.286, 0.088],
          [-0.17, 0.047],
          [0, 0.08],
          [0.152, 0.053],
          [0.274, 0.091],
        ],
        1,
        fine ? 11 : 7,
        0,
        0,
        pi / 2,
      );
      for (const side of both) {
        f.rod(willow, side * 0.157, h, z, 0.123, 0.031, 0.127, 0, 0, pi / 2);
        f.rod(d < 0 ? 0xb1a673 : 0xd1be86, side * 0.271, h, z, 0.169, 0.021, 0.17, 0, 0, pi / 2);
        for (let i = 0; i < (fine ? 17 : 8); i++) {
          const a = i * 2.3999632,
            r = 0.079 * Math.sqrt((i + 1) / (fine ? 17 : 8));
          const u = h + r * Math.sin(a),
            v = z + r * Math.cos(a);
          const points = [
            [0.252 * side, u - 0.012, v],
            [(0.287 + 0.022 * Math.sin(i * 3)) * side, u, v + 0.012],
            [0.252 * side, u + 0.012, v + 0.018],
          ];
          f.face(i % 2 ? 0xceaa57 : 0x9b8b4a, side > 0 ? points : points.reverse());
        }
      }
    }
  }
  // Freight uses the eight goods bits of the civic ledger. A well is
  // independent of the storehouse and delivers from a ninth, local bit.
  const waterLoad = 1 << 8;
  function stow(parent, cargo, fine = false) {
    if (!cargo) return null;
    if (cargo.batch != null) {
      const f = new Form();
      if (cargo.batch === 1) {
        hamper(f, fine);
        if (fine) wicker(f);
      }
      Art.harvest.load(f, cargo.batch, cargo.total, fine);
      return bundle(parent, f, "南堤货物");
    }
    if (typeof cargo === "object") return victuals(parent, cargo, fine);
    // Legacy route previews carry just a mask. Live markets also
    // supply delivery.portion so a half-loaf is never rounded up here.
    if (cargo === (2 | 64)) return victuals(parent, { kind: "food", bread: 1, fish: 1, total: 2 }, fine);
    const f = new Form();
    if (cargo === waterLoad) waterJars(f, true);
    else if (cargo === 1) wheatBags(f, fine);
    else if (cargo === 2) bread(f, fine);
    else if (cargo === 64) catchOfDay(f, fine);
    else if (cargo & (8 | 32)) {
      // A shipyard order pairs cut fabric for sails with a pair of jars.
      const cloth = !!(cargo & 8),
        pottery = !!(cargo & 32);
      if (pottery) jugPair(f, -0.122, fine);
      if (!cloth) jugPair(f, 0.234, fine);
      else if (pottery) {
        bolt(f, 0.137, 0.548, 0x3e6b72, fine);
        bolt(f, 0.35, 0.548, 0x84442d, fine);
        bolt(f, 0.244, 0.732, 0xd2bc8b, fine);
      } else {
        for (let j = 0; j < 5; j++)
          bolt(
            f,
            [-0.181, 0.065, 0.311, -0.058, 0.188][j],
            j < 3 ? 0.548 : 0.722,
            [0xa35735, 0x3f796f, 0x665270, 0x952e29, 0x365273][j],
            fine,
          );
      }
    } else {
      // Either half of a merchant load can be missing when stores fill.
      const spice = cargo & 128,
        raw = cargo & (4 | 16);
      if (spice) merchant(f, raw ? 0.232 : 0.061, true, fine);
      if (raw === 4) flax(f, spice ? -0.109 : 0.061, fine);
      if (raw === 16) merchant(f, spice ? -0.109 : 0.061, false, fine);
    }
    return bundle(parent, f, "南堤货物");
  }
  function stitching(f) {
    for (const d of both) {
      for (const side of both) {
        const x = d * 0.148, z = 0.053 + side * 0.179;
        const open = d === 1 && side === 1;
        const trim = open ? 0.112 : 0.058;
        for (let j = 0; j < 2; j++) {
          const dye = j ? 0x6c472a : 0xdac797;
          const tilt = 0.037 * Math.sin(x * 4 + side) + 0.027 * j;
          const path = (h, width, thickness) =>
            [x + tilt, 0.438 + h, z + side * width * 1.155, thickness];
          f.sweep(dye, [
            path(0.005, 0.106, 0.008), path(0.079, 0.137, 0.01),
            path(0.201, 0.128, 0.01), path(0.282, open ? 0.124 : 0.085, 0.009),
            path(0.304, trim, 0.007),
          ], 4);
        }
        if (open) {
          for (let i = 0; i < 18; i++) {
            const r = 0.017 + (i % 5) * 0.013;
            const a = 2.33 * i;
            f.rock(i % 2 ? 0xd6963f : 0xf5cd65, x + r * Math.cos(a), 0.823 - 0.358 * r,
              z + r * Math.sin(a), 0.016, 0.018, 0.028, 0, i * 0.422);
          }
        } else {
          for (let j = 0; j < 2; j++)
            f.hoop(j ? rope : 0x986d47, x, 0.741 + j * 0.016, z, 0.056, 0.009, pi / 2, 0, 0, 8);
          f.rock(rope, x, 0.746, z + 0.064 * side, 0.043, 0.044, 0.027);
        }
      }
    }
  }
  function wicker(f) {
    for (const d of both) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.104, z = 0.059 + d * 0.359;
        f.box(0x532a18, x + 0.009, 0.534, z, 0.004, 0.129, 0.009);
        for (const y of [0.487, 0.59]) f.rock(bronze, x, y, z, 0.017, 0.021, 0.019);
      }
      for (let i = -1; i <= 1; i++) {
        const y = 0.539 + i * 0.035;
        f.box(i ? 0xac7841 : 0x643e22, 0, y, 0.059 + d * 0.357, 0.587, 0.021, 0.013);
        f.box(i ? 0xac7841 : 0x643e22, d * 0.299, y, 0.059, 0.013, 0.021, 0.702);
      }
      for (const k of both) {
        f.box(rope, 0.174 * k, 0.541, 0.059 + d * 0.369, 0.022, 0.169, 0.013);
        f.box(rope, 0.314 * k, 0.538, 0.059 + d * 0.23, 0.016, 0.187, 0.018);
      }
    }
  }
  // Keep the actual basket and both possible fillings bound to the cart.
  // Tomorrow's ration can change halfway through a visit. Replacing the
  // driver would also lose the planted stride and the visitor's lens.
  function victuals(parent, cargo, fine) {
    const f = new Form();
    if (cargo.kind === "wheat") {
      wheatBags(f, fine);
      if (fine) stitching(f);
      const grain = bundle(parent, f, "麦袋");
      return (amount) => grain(cargo.total ? amount : 0);
    }
    hamper(f, fine);
    if (fine) wicker(f);
    const basket = bundle(parent, f, "配给篮");
    const fill = (kind, fn, k) => {
      const form = new Form();
      fn(form, fine, k);
      return bundle(parent, form, kind + k);
    };
    const crust = [], catchment = [];
    for (let k = 0; k < 5; k++) {
      crust.push(fill("烤饼", bread, k));
      if (cargo.kind === "food") catchment.push(fill("鲜鱼", catchOfDay, k));
    }
    // Start on the bottom row. Expose at least one portion of each food
    // on a mixed run, even when one half came from yesterday's counter.
    return (amount) => {
      const count = Math.min(5, Math.ceil(2 * cargo.total));
      const loaves = cargo.fish
        ? cargo.bread ? Math.max(1, Math.min(count - 1, Math.round(count * cargo.bread / cargo.total))) : 0
        : count;
      basket(count ? amount : 0);
      for (let k = 0; k < 5; k++) {
        crust[k](k < loaves ? amount : 0);
        catchment[k]?.(k >= loaves && k < count ? amount : 0);
      }
    };
  }
  function bundle(parent, f, name) {
    const joint = f.bake();
    joint.name = name;
    parent.add(joint);
    // Most pieces join the driver's single skinned draw. Their parent
    // visibility alone would leave them in mid-air on an empty return.
    // Tuck the folded joint inside the oak bed and lift at handover.
    let previous = -1;
    return (amount) => {
      if (amount === previous) return;
      previous = amount;
      const size = Math.min(1, Math.max(0.0001, amount * 4));
      const lift = amount > 0 && amount < 1 ? Math.sin(amount * pi) : 0;
      joint.visible = amount > 0;
      joint.scale.setScalar(size);
      joint.position.set(-0.037 * lift, (1 - size) * 0.413 + 0.069 * lift + 0.007 * size, (1 - size) * 0.056);
      joint.rotation.z = 0.056 * lift;
    };
  }
  function pantry(loaves, stack) {
    const f = new Form();
    hamper(f, true);
    wicker(f);
    for (let k = 0; k < [0, 1, 3, 5][stack]; k++) (loaves ? bread : catchOfDay)(f, true, k);
    const g = f.bake();
    g.name = loaves ? "面包篮" : "鲜鱼篮";
    return g;
  }
  function payload(cart, body, kind) {
    if (kind === "wash") {
      // The bathhouse returns with its own copper basin and towels.
      body.turn(
        alloy(0x984821),
        0,
        0.441,
        0.223,
        [
          [0, 0.18],
          [0.061, 0.24],
          [0.171, 0.286],
          [0.18, 0.295],
          [0.196, 0.292],
          [0.188, 0.276],
          [0.079, 0.22],
          [0.063, 0],
        ],
        0.68,
        12,
      );
      for (const d of both) {
        body.box(trim, 0.274 * d, 0.613, 0.223, 0.054, 0.041, 0.113);
        body.box(flaxen, 0, 0.651 + d * 0.034, 0.213, 0.32, 0.065, 0.175);
        body.box(0x40656b, 0.107 * d, 0.651 + d * 0.034, 0.213, 0.021, 0.069, 0.179);
      }
      bolt(body, -0.191, 0.549, 0xddd1b9, false);
      bolt(body, -0.191, 0.758, 0x647a70, false);
    } else if (kind === "food") {
      // Low oak dividers keep fruit from rolling onto the road. The second
      // layer fits between four pieces, not directly on their centres.
      for (const s of both) body.box(0x49301f, 0.106 * s, 0.512, 0.061, 0.018, 0.182, 0.798);
      for (let j = 0; j < 4; j++)
        for (let i = -1; i <= 1; i++) {
          const index = 3 * j + i + 1;
          const x = i * 0.208 + 0.008 * Math.cos(3 * index),
            z = -0.249 + j * 0.203;
          Art.townKit.harvest(body, x, 0.546, z, [1, 0, 2][i + 1], index, 0.103);
          if (j < 3 && i < 1 && (j - i) % 2)
            Art.townKit.harvest(body, x + 0.103, 0.679, z + 0.1, (index + 2) % 3, index + 8, 0.094);
        }
    } else if (kind === "wheat") {
      for (const side of both)
        for (let j = 0; j < 3; j++) {
          const x = side * 0.153,
            z = j * 0.261 - 0.198;
          const origin = 0.436,
            color = j % 2 ? 0xba8035 : 0xcf9a46;
          body.turn(
            color,
            x,
            origin,
            z,
            [
              [0, 0.099],
              [0.108, 0.129],
              [0.178, 0.079],
              [0.263, 0.115],
              [0.292, 0.016],
            ],
            1,
            7,
          );
          body.turn(
            0x73532f,
            x,
            origin,
            z,
            [
              [0.144, 0.109],
              [0.168, 0.099],
              [0.182, 0.092],
            ],
            1,
            7,
          );
          for (let k = 0; k < 7; k++) {
            const a = ((k + 0.386 * j) * tau) / 7,
              sa = Math.sin(a),
              ca = Math.cos(a);
            const P = (d, u, h) => [x + sa * d + ca * u, origin + h, z + ca * d - sa * u];
            const leaf = k % 2 ? 0xd6a249 : 0x956834;
            body.face(leaf, [
              P(0.088, 0, 0.107),
              P(0.117, -0.026, 0.256),
              P(0.135, 0, 0.31 + 0.038 * Math.sin(27 * a)),
              P(0.118, 0.023, 0.247),
            ]);
          }
        }
    } else if (kind === "cloth") {
      for (let j = 0; j < 5; j++)
        body.rod(
          [0xd78b44, 0x368e8e, 0x674b85, 0xa32031, 0x293866][j],
          0,
          0.564 + (j > 2 ? 0.196 : 0),
          -0.193 + (j % 3) * 0.259 + (j > 2 ? 0.134 : 0),
          0.237,
          0.66,
          0.249,
          0,
          0,
          pi / 2,
        );
    } else if (kind === "books") {
      for (const d of both)
        for (let j = 0; j < 5; j++) {
          const z = 0.057 + d * 0.208,
            y = 0.498 + j * 0.098;
          body.box(0xe8dbb8, 0, y, z, 0.453, 0.079, 0.287);
          body.box([0x4b3c64, 0x245777, 0x92542c][(j + 1 + d) % 3], 0, y + 0.046, z, 0.481, 0.033, 0.317);
          body.box(trim, 0.229, y, z, 0.026, 0.063, 0.153);
        }
      for (const s of both) body.box(post, s * 0.173, 0.958, 0.063, 0.039, 0.037, 0.731);
    } else if (kind === "music") {
      for (const d of both) {
        body.rod(0x9a2533, 0, 0.679, 0.083 + d * 0.193, 0.403, 0.324, 0.398, 0, 0, pi * 0.5);
        for (const j of both) {
          body.rod(trim, j * 0.169, 0.679, 0.081 + d * 0.194, 0.419, 0.043, 0.422, 0, 0, pi * 0.5);
          body.rod(0xf9dbae, j * 0.193, 0.679, 0.081 + d * 0.194, 0.349, 0.026, 0.348, 0, 0, pi * 0.5);
        }
        body.beam(oak, [-0.292, 0.836, 0.317 * d], [0.297, 0.872, -0.266 * d], 0.039);
        body.rock(trim, 0.299, 0.875, -0.27 * d, 0.074, 0.082, 0.072);
      }
    } else if (kind === "water") {
      waterJars(body);
    } else crate(body, 0, 0.061, 0.443, 0.563);
  }
  // Payload geometry is identical in both street views.
  // The service itinerary remains an arc-length clock shared with the
  // south quay and bridge. Pivot about the midpoint between driver and axle,
  // rather than swinging the load in a full circle around planted feet.
  // The last row has a real breakwater and deep, rotating shop fronts.
  // The carts pass one another on two curved plank tracks outboard of
  // the lamps. Each approach starts and ends on its original stone road.
  const slip = 17.76, dock = 3.235, quayLine = 11.014, bendZ = 21.002;
  // A through delivery still has to pass a shop on either side of
  // the old kerb. Probe the actual masonry after a city edit, once
  // per waterfront, then hold that line until the next rebuild.
  const loading = new WeakMap();
  function access(paving, side) {
    if (!paving?.high) return 11.4;
    let pair = loading.get(paving);
    if (!pair) loading.set(paving, (pair = []));
    const i = Number(side > 0);
    if (pair[i] != null) return pair[i];
    let pick = 11.4, cost = Infinity;
    for (let j = -6; j <= 6; j++) {
      const x = 11.4 + j * 0.073;
      let total = Math.abs(j) * 0.004;
      for (const z of [15.833, 16.721, 17.606, 18.491]) {
        const obstacle = paving.high(x * side, z, 0.482);
        total += Math.max(0, obstacle - (z > 18 ? 0.352 : 0.193));
      }
      if (total < cost) {
        pick = x;
        cost = total;
      }
    }
    return (pair[i] = pick);
  }
  const tracks = [];
  function track(inside) {
    const id = Number(inside);
    if (tracks[id]) return tracks[id];
    const a = inside ? 5 : 2.965, u = inside ? 1.617 : 1.503;
    const b = quayLine;
    const radius = inside ? 1.31 : 2.742, bend = inside ? 20.932 : 21.008;
    const last = bendZ;
    const other = bend + radius - last;
    const line = [];
    let length = 0;
    function push(x, z, yaw) {
      const prev = line[line.length - 1];
      if (prev) length += Math.hypot(x - prev.x, z - prev.z);
      line.push({ x, z, yaw, at: length });
    }
    // Flare the entrance lanes around the existing masonry bollard.
    for (let j = 0; j <= 32; j++) {
      const t = j / 32;
      const flare = inside ? 0.49 : -0.49;
      const arc = Math.sin(pi * t) ** 2;
      const slope = pi * Math.sin(2 * pi * t) * (1 - t) - arc;
      const angle = Math.atan2((a - u) * 6 * t * (1 - t) + flare * slope, bend - slip);
      push(u + (a - u) * t * t * (3 - 2 * t) + flare * arc * (1 - t), slip + (bend - slip) * t, angle);
    }
    for (let j = 1; j <= 24; j++) {
      const angle = (j * pi) / 48;
      push(a + radius * (1 - Math.cos(angle)), bend + radius * Math.sin(angle), angle);
    }
    for (let j = 24; j <= 48; j++) {
      const angle = (j * pi) / 48;
      push(b - other * (1 + Math.cos(angle)), last + other * Math.sin(angle), angle);
    }
    push(b, slip, pi);
    return (tracks[id] = { line, length });
  }
  function plankRoute(legs, lane, length) {
    const segments = [];
    let origin = -1, endstop = Infinity;
    let offset = 0, start = 0, outward = 0, inward = 0, turn = 0;
    for (const { a, b, len } of legs) {
      if (a.z < slip && b.z >= slip) start = offset + (slip - a.z);
      if (a.z >= slip && b.z < slip) {
        const end = offset + (a.z - slip);
        const side = Math.sign(a.x), outer = Math.abs(a.x) > 5;
        const span = end - start;
        // End-of-line cargo goes to the outer lot's new loading apron.
        // Only through traffic needs to pass between the shop fronts.
        const terminal = outer ? length - end < 1.061 : start < 1.061;
        if (terminal && outer) endstop = end;
        if (terminal && !outer) origin = start;
        const cut = terminal ? dock : 0;
        const near = track(true).length - cut - span + pi * lane;
        const far = track(false).length - cut - span - pi * lane;
        segments.push({ start, end, span, side, outer, near, far, cut });
        outward += outer === (side > 0) ? near : far;
        inward += outer !== (side > 0) ? near : far;
        turn += outer === (side > 0) ? pi : -pi;
      }
      offset += len;
    }
    return { segments, outward, inward, turn, origin, endstop };
  }
  function plankPose(road, out, cycle, along, back, lane) {
    // One clock for both tracks. Keep every original unloading time and
    // count revolutions over the distance actually covered on each track.
    let extra = cycle * (road.outward + road.inward) + (back ? road.outward : 0);
    let turn = back ? road.turn : 0;
    out.berth = along <= road.origin || along >= road.endstop;
    out.on = false;
    out.shift = out.swing = 0;
    for (let i = 0; i < road.segments.length; i++) {
      const seg = road.segments[i];
      const d = back ? seg.end - along : along - seg.start;
      if (d <= 0) continue;
      const forward = seg.outer !== back;
      const inside = forward === (seg.side > 0);
      if (d >= seg.span) {
        extra += inside ? seg.near : seg.far;
        turn += inside ? pi : -pi;
        continue;
      }
      const rail = track(inside);
      const run = rail.length - seg.cut;
      const at = run * (forward ? d / seg.span : 1 - d / seg.span);
      let lo = 0, hi = rail.line.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (rail.line[mid].at > at) hi = mid;
        else lo = mid;
      }
      const a = rail.line[lo], b = rail.line[hi];
      const k = (at - a.at) / (b.at - a.at);
      const yaw = a.yaw + k * (b.yaw - a.yaw);
      const old = Math.acos(Math.cos(out.yaw)) * (inside ? 1 : -1);
      out.x = seg.side * (a.x + k * (b.x - a.x));
      out.z = a.z + k * (b.z - a.z);
      out.yaw += seg.side * (forward ? yaw : yaw - pi) - old;
      out.on = true;
      out.street = !seg.cut && at >= rail.line[rail.line.length - 2].at;
      // Move the turn centre towards the axle on the bends. The load
      // should clear the lights as readily as the wheels do.
      const fade = Math.min(1, at * 0.44, (run - at) * 1.28);
      turn += old;
      out.swing = pi * d / seg.span - Math.abs(old);
      out.shift = 0.225 * fade * fade * (3 - 2 * fade);
      extra -= out.shift;
      extra += (run / seg.span - 1) * d + lane * old;
    }
    out.stride = extra - lane * turn;
    return extra;
  }
  // Aim the shafts through the actual missing blocks of the parapet.
  // The eastern and western quays have matching openings. The one by
  // the lantern is only 95 cm at the feet, so centre the axle and line
  // up well before the leading corner reaches the post on either trip.
  const fair = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const pinch = (z) => fair((2.94 - Math.abs(z)) / 2.15);
  function through(x, z, out, lane = 0.21) {
    out.x = x;
    out.z = z;
    out.width = 1;
    const u = Math.abs(x);
    if (u >= 7.89 || z > slip) return;
    const alley = fair((7.89 - u) / 1.98), bend = fair((7.89 - u) / 5.21);
    const arch = fair((z - 16.7) / 1.06);
    const lamp = pinch(z - 6.27);
    const verge = 0.461 * fair((Math.abs(z) - 1.68) / 2.82);
    const pull = Math.max(
      verge + Math.max(0.411 * pinch(z + 9.55), 0.318 * pinch(z + 5.8), 0.411 * pinch(z - 12.97), 0.589 * lamp),
      0.895 * fair((4.36 - Math.abs(z - 3.318)) / 2.31),
      1.176 * fair((z - 13.6) / 2.22),
    );
    out.x -= Math.sign(x) * (pull * (1 - arch) + 0.38 * arch) * Math.min(1, u / 1.94) * bend;
    out.z -= 0.052 * alley * lamp;
    // The centre of the compass is the homecoming point. The cross street
    // follows its outer ring and bends inwards around the fountain lips.
    // Fade before the next service junction on each side. Both the
    // odometer table and the preview of a waiting handcart use this map.
    if (z > -5.8 && z < 6.27 && u < 3.1) {
      const plaza = fair((3.1 - u) / 1.16);
      const neck = fair((1.5 - Math.abs(z - 1.7)) / 1.06);
      const crossing = fair((z + 5.8) / 7.5) * fair((6.27 - z) / 4.57);
      out.x -= Math.sign(x) * Math.sin(Math.min(u / 1.94, 1) * pi * 0.5) * 0.319 * neck * plaza;
      out.z += 0.913 * crossing * plaza;
    }
    out.width = (1 - fair((u - 1.94) / 0.531) * alley) * (1 - arch * (1 - 0.057 / lane));
  }
  // Keep the same route, load clock and stops, but count the metres
  // actually rolled and walked. Build this small arc table only once.
  function alleys(legs, length) {
    const n = Math.ceil(length * 8);
    const metres = new Float32Array(n + 1);
    const line = { x: 0, z: 0, width: 1, adjust };
    let first = 0, index = 0, correction = 0;
    let px, pz, ox, oz;
    for (let i = 0; i <= n; i++) {
      const along = length * i / n;
      while (index + 1 < legs.length && along > first + legs[index].len) first += legs[index++].len;
      const { a, b, len } = legs[index];
      const k = (along - first) / len;
      const x = a.x + k * (b.x - a.x), z = a.z + k * (b.z - a.z);
      through(x, z, line);
      if (i && z <= slip && oz <= slip) {
        correction += Math.hypot(px - line.x, pz - line.z) - Math.hypot(ox - x, oz - z);
      }
      px = line.x;
      pz = line.z;
      ox = x;
      oz = z;
      metres[i] = correction;
    }
    function adjust(along, back, cycle) {
      const k = along * n / length;
      const i = Math.min(n - 1, Math.max(0, Math.floor(k)));
      const shift = metres[i] + (k - i) * (metres[i + 1] - metres[i]);
      return (cycle + Number(back)) * 2 * metres[n] + (back ? -shift : shift);
    }
    return line;
  }
  function journey(group, delivery, index) {
    const source = delivery.way ?? C.path(delivery.nodes);
    const way = source.filter(
      (p, i) => !i || Math.hypot(p.x - source[i - 1].x, p.z - source[i - 1].z) > 0.0001,
    );
    if (way.length === 1) {
      // A local watch still reverses on its short beat. At the two
      // fountain lots use the cross street instead of turning in the basin.
      const p = way[0];
      const across = !delivery.way && Math.abs(p.x) === 1.94 && p.z === 1.7;
      way.push(across ? { x: p.x - Math.sign(p.x) * 1.784, z: p.z } : { ...p, z: p.z + 1.784 });
    }
    const line = [way[0]];
    const toward = (p, b) => {
      const k = Math.min(0.71 / Math.hypot(b.x - p.x, b.z - p.z), 0.39);
      return { x: p.x + (b.x - p.x) * k, z: p.z + (b.z - p.z) * k };
    };
    for (let j = 1; j < way.length - 1; j++) {
      const p = way[j],
        a = toward(p, way[j - 1]),
        b = toward(p, way[j + 1]);
      const ax = p.x - a.x,
        az = p.z - a.z,
        bx = b.x - p.x,
        bz = b.z - p.z;
      // The route may visit one frontage and double back over the same
      // kerb. A curve through those three coordinates has zero tangent.
      if (ax * bx + az * bz < -0.758 * Math.hypot(ax, az) * Math.hypot(bx, bz)) {
        line.push(p);
        continue;
      }
      for (let i = 0; i <= 4; i++) {
        const u = i * 0.25,
          v = 1 - u;
        line.push({
          x: v * v * a.x + 2 * v * u * p.x + u * u * b.x,
          z: v * v * a.z + 2 * v * u * p.z + u * u * b.z,
        });
      }
    }
    line.push(way.at(-1));
    const legs = [],
      stops = [];
    let length = 0,
      swing = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        len = Math.hypot(dx, dz);
      if (len < 0.0001) continue;
      const prev = legs.at(-1),
        az = Math.atan2(dx, dz);
      const da = prev ? Math.atan2(Math.sin(az - prev.yaw), Math.cos(az - prev.yaw)) : 0;
      const yaw = prev ? prev.yaw + da : az;
      const pivot = Math.abs(da) > 2.43;
      // Unwrap crossing -π and blend the two neighboring tangents across
      // the join. Heading, wheel rotation and hands are continuous there.
      const r = prev && !pivot ? Math.min(len * 0.5, prev.len * 0.5, 0.291) : 0;
      if (pivot) stops.push({ at: length, leg: legs.length, a, yaw: prev.yaw, angle: da, swing });
      else if (prev) {
        prev.out = r;
        prev.turnOut = da;
      }
      swing += Math.abs(da);
      legs.push({ a, b, len, yaw, in: r, out: 0, turnIn: da, turnOut: 0, swing });
      length += len;
    }
    const speed = delivery.speed ?? 1.472 + 0.153 * (index % 3);
    const pause = 1.27,
      turnaround = 0.118,
      rest = 0.971,
      moving = length / speed + rest * stops.length;
    const half = moving + pause,
      // Ordinary market runs share a road in both directions. Leave two
      // wheel widths between their centres until the parapet narrows.
      lane = delivery.lane ?? (delivery.aisle ? 0.547 : 0.21);
    // The drawbridge extends a city itinerary by three private waypoints.
    // Keep its narrower lane until it meets the shared plank entrance.
    const town = delivery.bridge || (!delivery.way && delivery.lane == null);
    const chicane = town && source.some((p) => Math.abs(p.x) < 7.89) ? alleys(legs, length) : null;
    const ramp = town && source.some((p) => p.z > 20)
      ? plankRoute(legs, lane, length) : null;
    const pose = ramp ? { x: 0, z: 0, yaw: 0, on: false, street: false, berth: false, shift: 0, swing: 0, stride: 0 } : null;
    const trolleyModel = trolley(delivery.kind, delivery.ward, delivery.portion ?? delivery.cargo);
    trolleyModel.position.set(0, 0, 1.177);
    group.add(trolleyModel);
    const motion = (group.userData.haul = {
      cart: trolleyModel,
      waterfront: !!ramp,
      distance: 0,
      pace: 0,
      freePace: 0,
      heading: 0,
      cycle: half * 2,
      phase: 0,
      depot: 0,
      returning: false,
      load: 0,
      pivot: 0,
      speed,
    });
    const stagger = (((index + 3) * 0.347) % 1) * half * 2;
    const ease = (q) => q * q * (3 - 2 * q);
    const smooth = (q) => Math.max(0, Math.min(1, q));
    const travel = (time, probe = null) => {
      const stamp = time + stagger,
        cycle = Math.floor(stamp / (half * 2)),
        tick = stamp - cycle * (half * 2);
      const back = tick >= half,
        t = back ? tick - half : tick;
      const delay = smooth((t - moving) / pause);
      const turn = ease(smooth((delay - turnaround) / (1 - turnaround * 2)));
      let along, roll, bearing, x, z, pace, pivoting;
      let clock = back ? Math.max(0, moving - t) : Math.min(t, moving);
      let first = 0,
        last = legs.length - 1,
        start = 0,
        finish = length,
        halt = null;
      // A reverse trip replays the same physical road backwards. Time at
      // a sharp bend is rotation, not fictitious distance on the odometer.
      for (const stop of stops) {
        const contact = stop.at / speed;
        if (clock < contact) {
          last = stop.leg - 1;
          finish = stop.at;
          break;
        }
        if (clock < contact + rest) {
          halt = stop;
          break;
        }
        clock -= rest;
        first = stop.leg;
        start = stop.at;
      }
      if (halt) {
        const pivot = ease(smooth((clock - halt.at / speed) / rest));
        along = halt.at;
        roll = halt.yaw + halt.angle * pivot;
        bearing = halt.swing + Math.abs(halt.angle) * pivot;
        x = halt.a.x;
        z = halt.a.z;
        pace = Math.sin(pivot * pi) * 0.84;
        pivoting = pivot;
      } else {
        const raw = Math.min(Math.max(clock * speed, start), finish);
        const end = Math.min(raw - start, finish - raw);
        const u = smooth(end / Math.min((finish - start) * 0.259, speed * 0.206));
        along = raw + (raw < (start + finish) * 0.5 ? -1 : 1) * end * (1 - u) * (1 - u);
        let dist = along - start;
        let step = legs[first];
        // The summed decimal lengths can exceed their re-subtracted
        // remainder by a few ulps at a depot. Clamp to the final endpoint
        // instead of wrapping to the start of the final segment.
        for (let i = first; i <= last; i++) {
          step = legs[i];
          if (i === last || dist <= step.len) break;
          dist -= step.len;
        }
        const { a, b, len } = step;
        dist = Math.max(0, Math.min(len, dist));
        const k = dist / len;
        const s0 = step.in && dist < step.in ? ease(0.5 - (0.5 * dist) / step.in) : 0;
        const s1 = step.out && len - dist < step.out ? ease(0.5 - (0.5 * (len - dist)) / step.out) : 0;
        roll = step.yaw - step.turnIn * s0 + step.turnOut * s1;
        bearing = step.swing - Math.abs(step.turnIn) * s0 + Math.abs(step.turnOut) * s1;
        x = a.x + (b.x - a.x) * k;
        z = a.z + (b.z - a.z) * k;
        pace = Math.max(ease(u), Math.sin(turn * pi) * 0.84);
        pivoting = turn;
      }
      const original = roll + (back ? pi : 0) + pi * turn;
      let yaw = original, extra = 0, offset = lane;
      if (ramp) {
        pose.yaw = original;
        extra = plankPose(ramp, pose, cycle, along, back, lane);
        if (pose.on) {
          x = pose.x;
          z = pose.z;
          yaw = pose.yaw;
          offset = 0;
          if (pose.street) {
            const side = Math.sign(x);
            const sweep = side * (access(group.parent?.userData.paving, side) - quayLine);
            const q = smooth((bendZ - z) / 2.183);
            x += sweep * ease(q);
            yaw -= Math.atan(sweep * 6 * q * (1 - q) / 2.183);
          }
        } else if (Math.abs(x) > 9.87 && z > 15.05) {
          if (pose.berth) z += dock;
          const neck = ease(smooth((Math.abs(x) - 9.87) / 1.53)) * ease(smooth((z - 15.05) / 1.65));
          const side = Math.sign(x);
          const depot = pose.berth
            ? quayLine + 0.044 * ease(smooth((slip + dock - z) / 1.06))
            : access(group.parent?.userData.paving, side);
          x += side * (depot - 11.4) * neck;
          offset *= 1 - neck;
        }
      }
      if (chicane && !pose?.on) {
        through(x, z, chicane, lane);
        x = chicane.x;
        z = chicane.z;
        offset *= chicane.width;
      }
      const co = Math.cos(yaw),
        si = Math.sin(yaw);
      // On the southern quay both the driver and the cart are smaller.
      // Follow the same centre line in world metres, count revolutions
      // and strides in local metres so neither tyre nor foot slides.
      const scale = group.scale.z;
      const pivot = 0.5885 * scale + (pose?.shift || 0);
      const px = x + offset * co - pivot * si,
        pz = z - offset * si - pivot * co;
      // A waiting vehicle needs the swept shape of a bend, including
      // depot turns. Read the same centre line without moving any joint,
      // clock or wheel. Ordinary travel takes the direct path below.
      if (probe) {
        probe.x = px;
        probe.z = pz;
        // The bed is centred 6.6 cm beyond the chassis pivot.
        probe.x1 = px + 1.243 * si * scale;
        probe.z1 = pz + 1.243 * co * scale;
        probe.sin = si;
        probe.cos = co;
        return;
      }
      group.position.set(px, 0.024, pz);
      motion.pivot = pivoting;
      motion.tick = tick;
      motion.departure = moving * 0.417;
      group.rotation.y = yaw;
      const arc = cycle * 2 * length + (back ? 2 * length - along : along) + (chicane?.adjust(along, back, cycle) || 0);
      const yawTotal = cycle * tau + yaw - legs[0].yaw;
      const turns = cycle * 2 * (swing + pi) + (back ? swing * 2 - bearing + pi : bearing) + pi * turn;
      motion.distance = (arc - lane * (cycle * tau + original - legs[0].yaw) + extra) / scale;
      motion.heading = yawTotal;
      motion.depot = delay;
      // Transfer during the stop, while the shafts turn through the
      // kerb. A hairpin on the road is never a delivery. Both camera
      // distances read this exact clock, including a wait at a crossing.
      const turned = turn >= 0.5;
      motion.returning = back !== turned;
      if (trolleyModel.userData.hold) {
        // The handover occupies the whole stop. The cart is unloaded
        // before it turns and reloaded only after it faces the road.
        motion.transfer = delay > 0 ? (back ? 1 : -1) : 0;
        motion.load = delivery.cargo?.total === 0 ? 0 : ease(smooth(((back ? delay : 1 - delay) - 0.682) / 0.223));
        trolleyModel.userData.hold(motion.load);
      }
      motion.freePace = pace;
      motion.pace = pace * (motion.rate ?? 1);
      motion.phase = (((arc + (pose?.stride || 0)) / scale + 0.473 * (turns + (pose?.swing || 0))) * tau) / 1.094;
      trolleyModel.userData.roll(motion.distance, yawTotal);
      group.userData.knee = Math.cos(motion.phase) * motion.pace;
      return Math.sin(motion.phase) * motion.pace;
    };
    motion.probe = (time, point) => travel(time, point);
    // Only the two waterfront passages can move a driver's horizontal
    // path after a rebuild. Expose their lateral offsets, never the ground
    // mesh itself, so an actor can reuse a route across unrelated edits.
    if (ramp) {
      const west = source.some((p) => p.x < -9.87), east = source.some((p) => p.x > 9.87);
      motion.kerb = (side) => (side < 0 ? west : east) ? access(group.parent?.userData.paving, side) : 11.4;
    }
    // A step must end before the driver can set down a load or reverse
    // the shafts. Report the moving portions of one trip in tick time,
    // including a hairpin on the way home. Neither query advances a wheel.
    motion.sections = (visit) => {
      const sample = (tick, point) => travel(tick - stagger, point);
      const both = (a, b) => {
        visit(a, b, sample);
        visit(half + moving - b, half + moving - a, sample);
      };
      let start = 0;
      for (let i = 0; i < stops.length; i++) {
        const arrival = stops[i].at / speed + i * rest;
        both(start, arrival);
        both(arrival, arrival + rest);
        start = arrival + rest;
      }
      both(start, moving);
      for (const t of [moving, half + moving])
        visit(t + pause * turnaround, t + pause * (1 - turnaround), sample);
    };
    if (delivery.way) motion.coast = travel;
    return travel;
  }
  // Bind the canvas, braid and badges together by rest coordinates, even
  // where they share a draw call with a ring or the rigid pole. Two cached
  // modes bend the hem and turn the normals with it. No clock integration,
  // extra draw calls or material variants are needed on software renderers.
  function suspend(pole, fixed) {
    const batches = [];
    for (const mesh of pole.children) {
      if (!mesh.isMesh || mesh.material.transparent) continue;
      const g = mesh.geometry;
      const first = 3 * (fixed.get(mesh.material) ?? 0);
      const { position, normal } = g.attributes;
      const count = position.array.length - first;
      if (!count) continue;
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.25;
      function channel(attr) {
        attr.setUsage(T.DynamicDrawUsage);
        const base = attr.array.slice(first);
        const sway = new Float32Array(count),
          gust = new Float32Array(count);
        batches.push({ attr, first, base, sway, gust });
        return { base, sway, gust };
      }
      const p = channel(position),
        n = channel(normal);
      for (let i = 0; i < count; i += 3) {
        const v = (2.8 - p.base[i + 1]) / 1.85;
        if (v <= 0) continue;
        const phase = p.base[i] * 3.3 + v * 2.7;
        const c = Math.cos(phase),
          s = Math.sin(phase);
        p.sway[i] = 0.092 * v;
        p.sway[i + 2] = 0.021 * v * c;
        p.gust[i] = 0.016 * v * v;
        p.gust[i + 1] = 0.025 * v * v;
        p.gust[i + 2] = (0.171 * v + 0.031) * v;
        // First-order inverse transpose of the two deformation gradients.
        const nx = n.base[i],
          ny = n.base[i + 1],
          nz = n.base[i + 2];
        n.sway[i] = nz * 0.021 * v * s * 3.3;
        n.sway[i + 1] = (nx * 0.092 + nz * 0.021 * (c - 2.7 * v * s)) / 1.85;
        n.gust[i + 1] = ((nx * 0.032 + ny * 0.05 + nz * 0.342) * v + nz * 0.031) / 1.85;
      }
    }
    let last;
    pole.userData.wind = (time) => {
      if (!Number.isFinite(time) || time === last) return;
      last = time;
      const a = 0.69 * Math.sin(time * 1.587) + 0.31 * Math.sin(time * 2.7 - 1.3);
      const b = 0.59 + 0.24 * Math.sin(time * 1.54 - 1.157) + 0.17 * Math.cos(time * 3.06 + 0.273);
      for (const { attr, first, base, sway, gust } of batches) {
        const out = attr.array;
        for (let i = 0; i < base.length; i++) out[first + i] = base[i] + a * sway[i] + b * gust[i];
        attr.clearUpdateRanges();
        attr.addUpdateRange(first, base.length);
        attr.needsUpdate = true;
      }
    };
    // Reserve the full cloth sweep in street view, even if the party
    // marker was lowered by the tactical camera when walking started.
    // The shaft is within the envelope and the yard is above eye level.
    pole.userData.survey = (map) => {
      const transform = new T.Matrix4().compose(pole.position, pole.quaternion, new T.Vector3(1, 1, 1));
      if (pole.parent) {
        pole.parent.updateWorldMatrix(true, false);
        transform.premultiply(pole.parent.matrixWorld);
      }
      map.mesh(
        [-0.748, 1.5, -0.052, 0.748, 1.5, -0.052, 0.748, 1.5, 0.447, -0.748, 1.5, 0.447],
        [0, 1, 2, 0, 2, 3],
        transform.elements,
      );
    };
    return pole;
  }
  // Marks the rally point, so the equipped pennant remains visible after
  // leaving the register. All four blazons follow the folds of the fabric.
  function standard(company, badge = 0) {
    const id = company.banner,
      level = company.pennants[id],
      f = badge & 3 ? Art.joinery.form({ joinery: [0, 0, 0, badge & 3, (badge >> 2) & 3] }) : new Form();
    const pattern = company.weave && FrostCompany.fitting(company);
    const mixed = !!pattern?.share;
    const cloth = (i) => tile(1, [0x186944, 0xb92b13, 0x623593, 0x155caa][i]);
    const thread = (i) => lit([0x91ffc2, 0xffb741, 0xf1dbff, 0x95ffff][i]);
    const fabric = cloth(id);
    const edge = alloy(0xffc668),
      pearl = alloy(0xfff3c2),
      ink = thread(id);
    const facing = mixed ? cloth(pattern.other) : fabric;
    const split = mixed ? pattern.seam : 12;
    const seam = split * 0.053;
    const trimInk = mixed ? thread(pattern.other) : ink;
    const z = (u, y) =>
      0.14 +
      0.021 * Math.sin(u * 17 + 0.5 * y) +
      0.036 * Math.sin(u * 8 - y * 1.33) +
      0.07 * Math.cos(y * 1.59);
    const p = (x, y, d = 0) => [x, y, z(x, y) + d];
    f.rod(iron, 0, 0.086, 0, 0.67, 0.15, 0.67);
    f.rod(bronze, 0, 0.176, 0, 0.551, 0.08, 0.551);
    f.rod(oak, 0, 1.697, 0, 0.096, 3.15, 0.096);
    for (const [height, r, h] of [
      [0.27, 0.219, 0.16],
      [0.41, 0.182, 0.069],
      [0.64, 0.14, 0.045],
      [2.98, 0.17, 0.14],
      [3.25, 0.17, 0.09],
    ]) {
      f.rod(edge, 0, height, 0, r, h, r);
    }
    f.box(bronze, 0, 3.081, 0, 1.97, 0.097, 0.093);
    for (const s of both) {
      f.tip(edge, s * 1.009, 3.081, 0, 0.172, 0.275, 0.172, 0, 0, (-s * pi) / 2);
      f.hoop(edge, s * 0.803, 3.035, 0, 0.07, 0.021, 0, pi / 2, 0, 12);
      f.sweep(
        edge,
        [
          [s * 0.804, 3.058, 0, 0.015],
          [s * 0.863, 2.868, 0.032, 0.013],
          [s * 0.786, 2.623, 0.111, 0.013],
        ],
        6,
      );
      f.orb(bronze, s * 0.786, 2.604, 0.12, 0.081, 0.107, 0.083);
      f.tip(edge, s * 0.789, 2.484, 0.126, 0.111, 0.239, 0.111);
    }
    f.tip(edge, 0, 3.452, 0, 0.214, 0.447, 0.214);
    f.orb(ink, 0, 3.075, 0.081, 0.145, 0.142, 0.163);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.289;
      f.hoop(edge, x, 3.02, 0.051, 0.095, 0.021, 0, pi / 2);
      f.beam(edge, [x, 3.04, 0.143], p(x, 2.807), 0.074, 0.029);
    }
    // A rigid brooch on the yard, raised clear of the largest gust.
    // Stamp it before recording fixed vertices so the enamel never flaps.
    if (badge & 3) {
      f.rod(bronze, 0, 3.097, 0.198, 0.184, 0.281, 0.184, pi / 2);
      f.shield(0, 3.097, 0.341, 0.251);
    }
    const fixed = new Map(Array.from(f.parts, ([material, batch]) => [material, batch.p.length / 3]));
    const bottom = (x) => 1.327 - 0.51 * Math.abs(x);
    const stitch = (color, a, b, r = 0.018) => f.beam(color, p(...a, 0.021), p(...b, 0.021), r, r);
    for (let i = -12; i < 12; i++) {
      const x = i * 0.053,
        b = x + 0.053;
      const row = (x, k) => p(x, bottom(x) + ((2.968 - bottom(x)) * k) / 13);
      for (let n = 0; n < 13; n++)
        f.face(i < split ? fabric : facing, [row(x, n), row(b, n), row(b, n + 1), row(x, n + 1)]);
      for (const height of [2.922, 2.804]) stitch(edge, [x, height], [b, height]);
      for (const off of [0.023, 0.086])
        stitch(edge, [x, bottom(x) + off], [b, bottom(b) + off], off * 0.21 + 0.009);
    }
    for (const s of both)
      for (const x of [0.553, 0.616]) {
        const u = s * x,
          min = bottom(u);
        for (let i = 0; i < 12; i++) {
          const at = (v) => [u, min + ((2.964 - min) * v) / 12];
          stitch(edge, at(i), at(i + 1), x === 0.616 ? 0.031 : 0.014);
        }
      }
    if (mixed) {
      const at = (n) => [seam, bottom(seam) + 0.04 + ((2.876 - bottom(seam)) * n) / 14];
      for (let n = 0; n < 14; n++) stitch(edge, at(n), at(n + 1), 0.027);
      for (let n = 2; n <= 12; n += 2) {
        const [x, y] = at(n);
        f.rock(pearl, ...p(x, y, 0.036), 0.043, 0.079, 0.04);
      }
    }
    const line = stitch;
    // Cut the appliqué at the same vertical folds as the cloth. In
    // particular a single long face for the hammer handle would run
    // straight through two folds, hiding its centre in silhouette.
    function ribbon(material, coords) {
      const xs = coords.map((point) => point[0]);
      const first = Math.floor(Math.min(...xs) / 0.053 + 1e-6) + 1;
      const last = Math.ceil(Math.max(...xs) / 0.053 - 1e-6) - 1;
      if (first > last) {
        const points = coords.map(([x, y]) => p(x, y, 0.027));
        for (let i = 2; i < points.length; i++) f.face(material, [points[0], points[i - 1], points[i]]);
        return;
      }
      const x = Math.floor((first + last) / 2) * 0.053;
      const sides = [[], []];
      for (let i = 0; i < coords.length; i++) {
        const u = coords[i],
          v = coords[(i + 1) % coords.length];
        if (u[0] <= x + 1e-8) sides[0].push(u);
        if (u[0] >= x - 1e-8) sides[1].push(u);
        if (Math.min(u[0], v[0]) < x - 1e-8 && Math.max(u[0], v[0]) > x + 1e-8) {
          const at = [x, u[1] + ((v[1] - u[1]) * (x - u[0])) / (v[0] - u[0])];
          sides[0].push(at);
          sides[1].push(at);
        }
      }
      for (const half of sides) if (half.length >= 3) ribbon(material, half);
    }
    function crest(id, side) {
      const center = (side * 0.548 + seam) / 2;
      const width = (0.548 - side * seam) / 1.096;
      const map = ([x, y]) =>
        mixed ? [center + x * width, 2.188 + (y - 2.188) * Math.min(0.88, width * 1.31)] : [x, y];
      const patch = (material, coords) => {
        const points = coords.map(map);
        for (let j = 2; j < points.length; j++) ribbon(material, [points[0], points[j - 1], points[j]]);
      };
      const stitch = (m, a, b, r) => line(m, map(a), map(b), mixed ? r * 0.77 : r);
      if (id === 0) {
        for (let i = 0; i < 4; i++) {
          const u = 0.169 + i * 0.088,
            y = 2.618 - i * 0.18;
          for (const d of both)
            patch(edge, [
              [0, y + 0.1],
              [u * d, y - 0.254],
              [d * 0.04, y - 0.134],
              [0, y - 0.183],
            ]);
        }
        stitch(edge, [0, 2.56], [0, 1.606], 0.058);
      } else if (id === 1) {
        const rot = ([x, y]) => [x * 0.785 + y * 0.62, y * 0.785 - x * 0.62 + 2.094];
        const block = (x, y, w, h, color) =>
          patch(
            color,
            [
              [x - w, y - h],
              [x + w, y - h],
              [x + w, y + h],
              [x - w, y + h],
            ].map(rot),
          );
        block(0.047, 0, 0.491, 0.059, edge);
        block(-0.197, 0, 0.138, 0.372, edge);
        for (const d of both) block(-0.197, d * 0.316, 0.161, 0.05, pearl);
        block(-0.197, 0, 0.068, 0.075, pearl);
      } else if (id === 2) {
        for (let k = 0; k < 8; k++) {
          const a = (k * tau) / 8,
            r = k % 2 ? 0.291 : 0.475;
          const pt = (t, u) => [Math.sin(t) * u, 2.269 + Math.cos(t) * u];
          patch(pearl, [[0, 2.269], pt(a - 0.642, 0.122), pt(a, r), pt(a + 0.642, 0.122)]);
        }
        const moon = (i, v) => [Math.sin(i * 0.108) * 0.41, 2.05 - Math.cos(i * 0.108) * (0.33 + v * 0.1)];
        for (let i = -12; i < 12; i++) patch(edge, [moon(i, 0), moon(i, 1), moon(i + 1, 1), moon(i + 1, 0)]);
      } else {
        for (const s of both) {
          patch(edge, [
            [0, 1.821],
            [0, 2.2],
            [0.22 * s, 2.439],
            [0.486 * s, 2.457],
          ]);
          patch(edge, [
            [0, 1.823],
            [0.486 * s, 2.456],
            [0.316 * s, 2.139],
            [0.088 * s, 2.011],
          ]);
        }
        const q = (j, n) => [j * 0.075, 1.702 + 0.094 * n + 0.05 * Math.cos(j * 1.1 + n)];
        for (let n = 0; n < 2; n++) for (let j = -6; j < 6; j++) stitch(pearl, q(j, n), q(j + 1, n), 0.037);
      }
    }
    crest(id, -1);
    if (mixed) crest(pattern.other, 1);
    for (let i = 0; i < level; i++) {
      const right = mixed && i >= pattern.rank;
      const x = mixed
        ? right
          ? seam + ((i - pattern.rank + 0.5) * (0.51 - seam)) / pattern.share
          : -0.51 + ((i + 0.5) * (0.51 + seam)) / pattern.rank
        : (i - (level - 1) / 2) * 0.136;
      f.rock(right ? trimInk : ink, ...p(x, 1.485, 0.034), 0.075, 0.108, 0.045);
    }
    f.glow(0, 3.096, 0.136, [0x4affaa, 0xff7724, 0x9b51ff, 0x51caff][id], 0.698, 0.44);
    const pole = suspend(f.bake(), fixed);
    pole.userData.badge = badge;
    return pole;
  }
  return { streets, slipway, journey, standard, trolley, payload, stow, pantry, waterLoad, spray };
})();
