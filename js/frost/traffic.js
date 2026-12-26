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
      if (outer) {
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
    Art.seasonal?.decorate(f, s);
    Art.patrol.posts(f, s);
    return Art.patina?.bake(f) ?? f.bake();
  }

  function trolley(kind, ward) {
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
      wheel.rod(bronze, 0, 0, 0, 0.145, 0.126, 0.151, 0, 0, pi / 2);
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
    else payload(cart, body, kind);
    cart.add(body.bake());
    cart.userData.roll = (distance, turn = 0) => {
      for (const m of wheels) m.rotation.x = (distance - m.position.x * turn) / 0.338;
    };
    return cart;
  }
  // Two glazed water jars are slung beside a short coopered butt.
  // Every part sits on the same deck in both map and walking views.
  function waterJars(f) {
    const z = -0.126;
    f.turn(
      oak,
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
      post,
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
  function payload(cart, body, kind) {
    if (kind === "food") {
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
  function journey(group, delivery, index) {
    const source = delivery.way ?? C.path(delivery.nodes);
    const way = source.filter(
      (p, i) => !i || Math.hypot(p.x - source[i - 1].x, p.z - source[i - 1].z) > 0.0001,
    );
    if (way.length === 1) way.push({ ...way[0], z: way[0].z + 1.784 });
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
      rest = 0.971,
      moving = length / speed + rest * stops.length;
    const half = moving + pause,
      lane = delivery.lane ?? 0.21;
    const trolleyModel = trolley(delivery.kind, delivery.ward);
    trolleyModel.position.set(0, 0, 1.177);
    group.add(trolleyModel);
    const motion = (group.userData.haul = {
      cart: trolleyModel,
      distance: 0,
      pace: 0,
      heading: 0,
      cycle: half * 2,
      phase: 0,
      depot: 0,
      pivot: 0,
      speed,
    });
    const stagger = (((index + 3) * 0.347) % 1) * half * 2;
    const ease = (q) => q * q * (3 - 2 * q);
    const smooth = (q) => Math.max(0, Math.min(1, q));
    return (time, probe = null) => {
      const stamp = time + stagger,
        cycle = Math.floor(stamp / (half * 2)),
        tick = stamp - cycle * (half * 2);
      const back = tick >= half,
        t = back ? tick - half : tick;
      const delay = smooth((t - moving) / pause);
      const turn = ease(smooth((delay - 0.118) / 0.764));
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
      const yaw = roll + (back ? pi : 0) + pi * turn;
      const co = Math.cos(yaw),
        si = Math.sin(yaw);
      // On the southern quay both the driver and the cart are smaller.
      // Follow the same centre line in world metres, count revolutions
      // and strides in local metres so neither tyre nor foot slides.
      const scale = group.scale.z;
      const pivot = 0.5885 * scale;
      const px = x + lane * co - pivot * si,
        pz = z - lane * si - pivot * co;
      // A waiting vehicle needs the swept shape of a bend, including
      // depot turns. Read the same centre line without moving any joint,
      // clock or wheel. Ordinary travel takes the direct path below.
      if (probe) {
        probe.x = px;
        probe.z = pz;
        probe.x1 = px + 1.177 * si * scale;
        probe.z1 = pz + 1.177 * co * scale;
        return;
      }
      group.position.set(px, 0.024, pz);
      motion.pivot = pivoting;
      group.rotation.y = yaw;
      const arc = cycle * 2 * length + (back ? 2 * length - along : along);
      const yawTotal = cycle * tau + yaw - legs[0].yaw;
      const turns = cycle * 2 * (swing + pi) + (back ? swing * 2 - bearing + pi : bearing) + pi * turn;
      motion.distance = (arc - lane * yawTotal) / scale;
      motion.heading = yawTotal;
      motion.depot = delay;
      motion.pace = pace;
      motion.phase = ((arc / scale + 0.473 * turns) * tau) / 1.094;
      trolleyModel.userData.roll(motion.distance, yawTotal);
      group.userData.knee = Math.cos(motion.phase) * motion.pace;
      return Math.sin(motion.phase) * motion.pace;
    };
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
  return { streets, journey, standard, trolley, payload, spray };
})();
