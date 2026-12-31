"use strict";
// Each landmark is modelled at its collision anchor in metres. Its doorway
// faces local +Z. A site has one static batch per surface, plus only those
// parts that turn, open or respond to the expedition's progress.
Art.waystones = (() => {
  const { T, Form, pi, tau, tile, lit, alloy, random } = Art;
  const { min, max, sin, cos, sqrt, abs, hypot, exp } = Math;
  const {
    arch,
    door,
    barrel,
    crate,
    pane,
    granite,
    cut,
    ashlar,
    cream,
    block,
    oak,
    pine,
    post,
    char,
    iron,
    trim,
    bronze,
    glass,
    dark,
  } = Art.townKit;
  const both = [-1, 1];
  const slate = tile(3, 0x718eac, 1.3),
    moss = tile(3, 0x65a692, 1.19),
    russet = tile(3, 0xea8356, 1.48),
    frost = 0xd2e3f3,
    whitestone = tile(2, 0xc6dae1, 1.24),
    sand = tile(2, 0xe5b994),
    cliff = tile(4, 0x797174),
    blackrock = tile(4, 0x555568),
    resin = tile(0, 0x75523c),
    bark = tile(0, 0x6d503f),
    cedar = tile(0, 0xb66649),
    brass = alloy(0xdb9f48),
    gold = alloy(0xf1c47d),
    tin = alloy(0xaaafba),
    copper = alloy(0xaa6542),
    verdigris = alloy(0x478985),
    steel = alloy(0x536374),
    dusk = alloy(0x262535),
    ivy = tile(1, 0x608444),
    ember = lit(0xff7926),
    honey = lit(0xffd791),
    pearl = lit(0xc5f6ff),
    rime = lit(0x76d3ff);
  const glints = [0x79ffb8, 0xff944d, 0x82deff];
  const fields = [0x186e69, 0xb13b25, 0x385e97];
  const bud = new T.OctahedronGeometry(0.5);
  const pin = new T.CylinderGeometry(0.5, 0.5, 1, 6);
  const stud = new T.CylinderGeometry(0.5, 0.5, 1, 9);
  class Work extends Form {
    rock(c, x, y, z, w, h, d, ...rot) {
      if (max(w, h, d) < 0.19) this.mesh(bud, c, x, y, z, w, h, d, ...rot);
      else super.rock(c, x, y, z, w, h, d, ...rot);
    }
    rod(c, x, y, z, w, h, d, ...rot) {
      if (max(w, d) < 0.72) this.mesh(w > 0.3 ? stud : pin, c, x, y, z, w, h, d, ...rot);
      else super.rod(c, x, y, z, w, h, d, ...rot);
    }
    hoop(c, x, y, z, r, t, rx = 0, ry = 0, rz = 0, n = 24) {
      const steps = r < 0.13 ? 8 : r < 0.5 ? 13 : r < 1 ? 19 : 28;
      this.mesh(new T.TorusGeometry(r, t, r < 0.7 ? 3 : 5, min(n, steps)), c, x, y, z, 1, 1, 1, rx, ry, rz);
    }
  }
  function bearing(a, f, name, x, y, z, move) {
    const pivot = f.bake();
    pivot.name = name;
    pivot.position.set(x, y, z);
    a.root.add(pivot);
    a.parts.push((t, dt) => move(pivot, t, dt));
    return pivot;
  }

  // The wing of each large foundation is a low rubble apron, not an
  // artificial invisible ring. Its top stays below the player's shins.
  function foundation(f, r, zone, seed, base = granite) {
    const rng = random(seed + 427),
      n = r > 3 ? 16 : 8;
    f.turn(
      base,
      0,
      0,
      0,
      [
        [-0.16, r * 0.94],
        [0.067, r * 0.918],
        [0.132, r * 0.866],
        [0.134, 0],
      ],
      1,
      n,
    );
    for (let i = 0; i < n; i++) {
      const t = ((i + rng() * 0.65) * tau) / n,
        d = r * (0.79 + rng() * 0.088);
      const h = (r > 2 ? 0.32 : 0.14) * (0.5 + rng());
      f.rock(
        zone === 2 && i % 3 ? whitestone : i % 4 ? base : cliff,
        d * sin(t),
        0.07,
        d * cos(t),
        r * (0.117 + rng() * 0.31),
        h,
        r * 0.208,
        0.1,
        t,
        rng() * 0.36,
      );
    }
  }
  function posts(f, x, z, h, r, c, metal = bronze) {
    f.rod(c, x, h * 0.5, z, r * 2, h, r * 2);
    for (const y of [0.26, h - 0.14]) {
      f.rod(metal, x, y, z, 2.45 * r, 0.128, 2.45 * r);
      f.rock(gold, x, y, z + r * 1.19, 0.069, 0.069, 0.069);
    }
  }
  function diamond(f, c, x, y, z, w, h, depth) {
    const p = [x, y, z + depth];
    const edge = [
      [x, y + h, z],
      [x - w, y, z],
      [x, y - h, z],
      [x + w, y, z],
    ];
    for (let i = 0; i < 4; i++) f.face(c, [edge[i], edge[(i + 1) % 4], p]);
  }
  function lamp(f, x, y, z, blue = false) {
    f.turn(
      iron,
      x,
      y,
      z,
      [
        [-0.34, 0.045],
        [-0.26, 0.16],
        [-0.22, 0.16],
        [-0.19, 0.14],
        [0.15, 0.14],
        [0.16, 0.217],
        [0.21, 0.215],
        [0.345, 0.076],
        [0.416, 0.02],
      ],
      1,
      6,
    );
    f.rod(blue ? rime : glass, x, y - 0.015, z, 0.325, 0.33, 0.325);
    for (let i = 0; i < 6; i++) {
      const t = (i * tau) / 6;
      f.box(bronze, x + 0.16 * sin(t), y - 0.012, z + 0.16 * cos(t), 0.023, 0.35, 0.03, 0, t);
    }
    f.rod(trim, x, y - 0.193, z, 0.365, 0.042, 0.365);
    f.glow(x, y, z + 0.14, blue ? 0x54c9fc : 0xff8d30, 1.57, 0.49);
  }
  function fire(a, f, x, y, z, size, litWhen = "always") {
    f.turn(
      dusk,
      x,
      y,
      z,
      [
        [-0.44 * size, 0.11 * size],
        [-0.32 * size, 0.29 * size],
        [-0.061 * size, 0.43 * size],
        [0.013 * size, 0.43 * size],
        [0.032 * size, 0.41 * size],
        [0, 0],
      ],
      1,
      10,
    );
    for (let i = 0; i < 8; i++) {
      const t = (i * pi) / 4;
      f.beam(
        bronze,
        [x + 0.212 * size * sin(t), y - 0.327 * size, z + 0.212 * size * cos(t)],
        [x + 0.499 * size * sin(t), y + 0.167 * size, z + 0.499 * size * cos(t)],
        0.061 * size,
      );
    }
    f.hoop(brass, x, y, z, 0.435 * size, 0.031 * size, pi / 2, 0, 0, 12);
    const light = new Work(),
      cool = litWhen === "beacon";
    const base = cool ? lit(0x18ccbd) : ember,
      core = cool ? pearl : honey;
    light.turn(
      core,
      0,
      0,
      0,
      [
        [0, 0.34],
        [0.17, 0.32],
        [0.84, 0.011],
      ],
      1,
      6,
    );
    for (let i = 0; i < 6; i++) {
      const t = (i * tau) / 6,
        u = cos(t),
        v = sin(t);
      light.sweep(
        i % 2 ? base : core,
        [
          [u * 0.22, 0, v * 0.22, 0.114],
          [u * 0.269, 0.221, v * 0.272, 0.114],
          [u * 0.131, 0.43, v * 0.232, 0.105],
          [0.062 + u * 0.305, 0.68 + 0.164 * cos(i * 3.14) + 0.08 * v, v * 0.247, 0.002],
        ],
        4,
      );
      light.rock(core, u * 0.387, 0.747 + 0.276 * v, v * 0.351, 0.025, 0.101, 0.026);
    }
    const flare = light.glow(0, 0.29, 0, cool ? 0x42ffc3 : 0xff8431, 2.82, 0.89);
    bearing(a, light, "Brazier", x, y, z, (o, t) => {
      o.visible = litWhen === "always" || a.done;
      if (!o.visible) return;
      const pulse = sin(10 * t + x) + 0.67 * cos(16 * t + z);
      o.scale.set(size, size * (1 + 0.115 * pulse), size);
      o.rotation.y = t * 1.11;
      // Shear the column of hot gas, not the iron bowl. All points at
      // y=0 stay on the coals and the glow follows the very same bend.
      o.matrixAutoUpdate = !a.air;
      if (a.air) {
        o.scale.y *= 1 - .089 * a.air.strength;
        o.updateMatrix();
        const bend = o.scale.y * (.213 + .037 * sin(7.25 * t + z));
        o.matrix.elements[4] += bend * a.air.x;
        o.matrix.elements[6] += bend * a.air.z;
      }
      flare.material.opacity = 0.78 + 0.075 * pulse;
    });
  }
  function signal(a, f, x, y, z, h) {
    posts(f, x, z, y + h, 0.132, post);
    f.turn(
      granite,
      x,
      y,
      z,
      [
        [0, 0.397],
        [0.32, 0.34],
        [0.48, 0.255],
        [0.765, 0.204],
        [0.775, 0],
      ],
      1,
      7,
    );
    for (let k = 0; k < 2; k++) f.rod(brass, x, y + 0.733 + 0.079 * k, z, 0.479, 0.046, 0.479);
    fire(a, f, x, y + h + 0.306, z, 0.847, "beacon");
    const facet = new Work();
    diamond(facet, lit(0x8df4dc), 0, 0, 0, 0.089, 0.174, 0.022);
    const p = facet.glow(0, 0, 0, 0x6beed4, 0.9);
    bearing(a, facet, "Beacon glass", x, y + h - 0.51, z + 0.146, (o, t) => {
      o.visible = a.done;
      p.material.opacity = 0.57 + 0.132 * sin(t * 2.4);
    });
  }
  // Vertical bicolour gonfalon carrying one of the coastal pilots' marks.
  function pennant(f, x, y, z, w, h, cloth, sign = true) {
    f.box(post, x, y + 0.06, z, w + 0.18, 0.071, 0.078);
    const tone = tile(1, cloth, 1.35);
    for (const side of both) {
      const tip = x + side * w * 0.5;
      f.rock(trim, tip + side * 0.097, y + 0.06, z, 0.142, 0.135, 0.134);
      f.face(tone, [
        [x, y - h, z + 0.086],
        [tip, y - h + 0.238 * w, z],
        [tip, y, z],
        [x, y, z + 0.086],
      ]);
      f.beam(gold, [tip, y, z], [tip, y - h + w * 0.238, z], 0.026, 0.018);
      f.beam(brass, [x, y - h, z + 0.086], [tip, y - h + w * 0.238, z], 0.031, 0.021);
      if (sign) {
        f.beam(
          gold,
          [x, y - h * 0.646, z + 0.093],
          [x + side * w * 0.315, y - h * 0.37, z + 0.067],
          0.047,
          0.021,
        );
        f.beam(
          gold,
          [x + side * w * 0.315, y - h * 0.37, z + 0.067],
          [x + side * w * 0.142, y - h * 0.384, z + 0.112],
          0.047,
          0.021,
        );
      }
    }
    if (sign) diamond(f, honey, x, y - h * 0.311, z + 0.114, w * 0.092, w * 0.176, 0.038);
  }
  function windsign(a, x, y, z, width, cloth) {
    const f = new Work();
    const n = 10,
      h = width * 0.301;
    const v = (i, k) => [(width * i) / n, h * (k - 0.5) * (1 - (i / n) * 0.98), 0];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        const lo = [0, 0.4, 0.6][k],
          hi = [0.4, 0.6, 1][k];
        f.face(k === 1 ? gold : tile(1, cloth, 1.6), [v(i, lo), v(i + 1, lo), v(i + 1, hi), v(i, hi)]);
      }
    }
    const o = f.bake();
    o.name = "Pilot pennon";
    o.position.set(x, y, z);
    const poses = [];
    for (const mesh of o.children) {
      mesh.castShadow = false;
      const g = mesh.geometry, p = g.attributes.position;
      const station = new Uint8Array(p.count);
      for (let i = 0; i < p.count; i++) station[i] = Math.round(n * p.getX(i) / width);
      p.setUsage(T.DynamicDrawUsage);
      g.attributes.normal.setUsage(T.DynamicDrawUsage);
      g.boundingSphere = new T.Sphere(new T.Vector3(width * .45, 0, 0), width * .75);
      poses.push({ g, p, station, bind: p.array.slice() });
    }
    a.root.add(o);
    // All colours of the pennon follow the same inextensible centre
    // line. Integrating angles keeps the free tip from stretching in a
    // gust and makes seeking a still or culling a tower history-free.
    const edge = Array.from({ length: n + 1 }, () => new T.Vector3());
    let last = -Infinity, previous;
    a.parts.push((t) => {
      const air = a.air;
      if (air) t = Math.floor(t * 45 + 1e-7) / 45;
      o.rotation.y = air?.strength ? Math.atan2(-air.z, air.x) : 0;
      const force = air?.strength ?? -1;
      if (last === t && abs(previous - force) < .02) return;
      last = t;
      previous = force;
      if (air) {
        for (let j = 1; j <= n; j++) {
          const u = j / n, wave = t * 5.31 + .57 * x - u * 8.61;
          const yaw = (.112 + .373 * force) * (sin(wave) + .207 * sin(wave * 1.86));
          const dip = (.207 - .172 * force) * (1.31 - .63 * u) -
            (.045 + .127 * force) * sin(4.49 * t + x - u * 7.374);
          const d = width / n;
          edge[j].set(d * cos(dip) * cos(yaw), -d * sin(dip), d * cos(dip) * sin(yaw)).add(edge[j-1]);
        }
      }
      for (const { g, p, station, bind } of poses) {
        for (let i = 0; i < p.count; i++) {
          if (air) {
            const q = edge[station[i]];
            p.setXYZ(i, q.x, bind[3*i + 1] + q.y, q.z);
          } else {
            const u = bind[3 * i] / width;
            p.setXYZ(i, bind[3*i], bind[3*i+1] + .076*u*sin(t*4.43 - u*7.21), .23*u*sin(t*5.21 - u*11.34));
          }
        }
        p.needsUpdate = true;
        g.computeVertexNormals();
      }
    });
  }

  // Splayed stone piers and oak doors are sized to the two-metre knight.
  // The portals to the three dungeons carry a lit throat instead of doors.
  function passage(f, x, y, z, r, h, wood, light = ember) {
    const mouth = wood ? char : blackrock;
    f.rod(mouth, x, y + h, z, 2 * r, 0.174, 2 * r, pi / 2);
    f.box(mouth, x, y + 0.5 * h, z, r * 2, h + 0.034, 0.17);
    arch(f, x, y + h, z + 0.17, r, 0.291, 0.441, wood ? ashlar : granite, 15);
    for (let d of both) {
      const k = x + d * (r + 0.147);
      for (let j = 0; j < 6; j++) {
        f.box(j % 2 ? cut : granite, k, y + ((j + 0.5) * h) / 6, z + 0.17, 0.305, h / 6 - 0.012, 0.456);
      }
      for (const level of [y + 0.12, y + h - 0.096]) f.box(cut, k, level, z + 0.179, 0.48, 0.247, 0.538);
      for (let i = 0; i < 7; i++) {
        const u = (r * (i + 0.5)) / 7;
        const length = h + sqrt(r * r - u * u);
        if (wood) {
          f.box(i % 2 ? oak : resin, x + d * u, y + 0.5 * length, z + 0.143, r / 7 - 0.012, length, 0.102);
          if (i % 2 === 0)
            for (let b = 0; b < 3; b++)
              f.rock(bronze, x + d * u, y + h * (0.24 + b * 0.348), z + 0.258, 0.072, 0.072, 0.046);
        } else {
          const bar = i % 2 ? 0.892 : 0.673;
          f.box(iron, x + d * u, y + length - 0.5 * bar, z + 0.139, r * 0.077, bar, 0.083);
          f.tip(steel, x + d * u, y + length - bar, z + 0.14, 0.131, 0.241, 0.14, pi);
        }
      }
      if (wood) {
        for (let b = 0; b < 3; b++)
          f.box(iron, x + d * r * 0.53, y + h * (0.24 + b * 0.348), z + 0.219, r * 0.89, 0.134, 0.061);
        f.hoop(trim, x + d * r * 0.19, y + h * 0.55, z + 0.311, 0.115, 0.028, 0, 0, 0, 12);
        f.rock(brass, x + d * r * 0.19, y + h * 0.59, z + 0.272, 0.149, 0.239, 0.143);
        f.beam(
          iron,
          [x + d * r * 0.125, y + h * 0.286, z + 0.209],
          [x + d * r * 0.875, y + h * 0.899, z + 0.209],
          0.116,
          0.072,
        );
      } else {
        f.box(light, x + d * r * 0.928, y + h * 0.5, z + 0.092, 0.044, h, 0.041);
        f.beam(
          light,
          [x + d * r * 0.212, y + 0.03, z + 0.31],
          [x + d * r * 0.777, y + h * 0.764, z + 0.121],
          0.066,
          0.041,
        );
      }
    }
    if (!wood) {
      f.rod(iron, x, y + h * 0.627, z + 0.115, r * 1.19, 0.053, r * 1.19, pi / 2);
      f.hoop(brass, x, y + h * 0.627, z + 0.146, r * 0.598, 0.054);
      diamond(f, light, x, y + h * 0.627, z + 0.178, r * 0.21, r * 0.498, 0.075);
    }
  }
  function stair(f, z, width, n = 4) {
    for (let i = 0; i < n; i++) {
      const y = 0.178 + i * 0.111;
      f.box(i % 2 ? granite : cut, 0, y * 0.5, z - i * 0.295, width - i * 0.148, y, 0.53);
      f.box(
        i % 2 ? cut : ashlar,
        0,
        y - 0.013,
        z - i * 0.295 + 0.218,
        width - i * 0.148 + 0.019,
        0.063,
        0.131,
      );
    }
  }
  function anchor(f, x, y, z, r) {
    f.hoop(brass, x, y, z, r, 0.072 * r);
    f.hoop(gold, x, y + r * 0.53, z + 0.066, 0.157 * r, 0.047 * r);
    f.box(gold, x, y - r * 0.136, z + 0.069, 0.113 * r, r * 1.075, 0.089 * r);
    f.box(gold, x, y + r * 0.211, z + 0.068, r * 0.88, 0.103 * r, 0.089 * r);
    for (const d of both) {
      f.sweep(
        gold,
        [
          [x, y - r * 0.67, z + 0.067, 0.065 * r],
          [x + 0.373 * d * r, y - r * 0.525, z + 0.073, 0.066 * r],
          [x + 0.645 * d * r, y - r * 0.204, z + 0.06, 0.053 * r],
        ],
        5,
      );
      f.tip(
        trim,
        x + d * r * 0.641,
        y - r * 0.213,
        z + 0.067,
        0.237 * r,
        0.284 * r,
        0.131 * r,
        0,
        0,
        -0.39 * d,
      );
    }
  }
  // Offset courses wrap the whole drum, so looking back at the harbour
  // after setting out is as detailed as standing at the portcullis.
  function bastion(f, x, z, h, r) {
    f.turn(
      block,
      x,
      0,
      z,
      [
        [0, 1.084 * r],
        [0.59, 1.09 * r],
        [0.89, r],
        [h * 0.53, r],
        [h - 0.651, 0.966 * r],
        [h - 0.23, 1.172 * r],
        [h, 1.194 * r],
        [h + 0.013, 0],
      ],
      1,
      14,
    );
    for (const [y, w] of [
      [0.384, 1.129],
      [0.875, 1.039],
      [h * 0.497, 1.038],
      [h - 0.682, 1.025],
      [h - 0.155, 1.212],
    ]) {
      f.rod(y === 0.384 ? granite : cut, x, y, z, r * 2 * w, 0.118, r * 2 * w);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      const X = (v) => x + sin(a) * r * v,
        Z = (v) => z + cos(a) * r * v;
      f.box(j % 2 ? granite : ashlar, X(1.049), h + 0.314, Z(1.049), 0.424 * r, 0.661, 0.373, 0, a);
      f.box(cut, X(1.049), h + 0.66, Z(1.049), 0.476 * r, 0.097, 0.424, 0, a);
      f.beam(granite, [X(0.937), h - 1.11, Z(0.937)], [X(1.127), h - 0.257, Z(1.127)], 0.204, 0.25);
      const y = j % 2 ? h * 0.693 : h * 0.25;
      f.box(blackrock, X(0.986), y, Z(0.986), 0.316, 0.899, 0.11, 0, a);
      f.box(j % 3 === 0 ? dark : glass, X(1.021), y, Z(1.021), 0.111, 0.692, 0.062, 0, a);
      f.box(granite, X(1.037), y + 0.509, Z(1.037), 0.452, 0.112, 0.153, 0, a);
    }
  }
  function harbor(a, f) {
    foundation(f, a.site.r, 0, a.site.id);
    const h = 5.834;
    f.box(block, 0, 2.47, -0.337, 6.39, 4.88, 3.79);
    f.box(granite, 0, 2.34, 1.918, 4.468, 4.637, 1.152);
    for (const d of both) {
      const x = d * 3.04;
      bastion(f, x, 0, h, 1.393);
      pennant(f, x, 4.73, 1.446, 1.15, 2.148, 0xa42627);
      posts(f, x, 0, h + 1.945, 0.069, post);
      f.tip(gold, x, h + 2.044, 0, 0.141, 0.297, 0.149);
      windsign(a, x, h + 1.457, 0, 1.803, 0x95362a);
      f.box(cut, d * 1.99, 2.33, 2.144, 0.462, 4.61, 1.008);
      f.box(granite, d * 2.177, 1.11, 2.86, 0.73, 2.188, 0.784);
      f.box(cut, d * 2.177, 2.268, 2.86, 0.874, 0.225, 0.955);
      fire(a, f, d * 2.177, 2.779, 2.86, 1.021);
      f.beam(iron, [d * 2.11, 3.952, 2.7], [d * 1.976, 0.527, 4.118], 0.066);
      f.rod(iron, d * 1.976, 0.401, 4.087, 0.18, 0.664, 0.18);
      f.hoop(trim, d * 2.09, 3.934, 2.744, 0.16, 0.037);
      for (let j = 0; j < 3; j++) {
        const y = j * 1.311 + 0.734;
        f.box(ashlar, d * 2.059, y, -2.114, 0.591, 1.324, 1.141 - j * 0.21);
      }
      lamp(f, d * 1.195, 2.41, -2.396);
    }
    // A lit covered gallery on the seaward face.
    f.box(post, 0, 4.368, -2.428, 4.327, 0.175, 1.272);
    f.box(cream, 0, 5.036, -2.388, 3.99, 1.284, 0.87);
    for (let j = -2; j < 3; j++) {
      const x = j * 0.768;
      f.box(char, x, 5.038, -2.837, 0.621, 0.939, 0.098);
      f.box(glass, x, 5.074, -2.899, 0.483, 0.752, 0.066);
      f.box(iron, x, 5.051, -2.943, 0.052, 0.796, 0.042);
      f.box(iron, x, 5.091, -2.943, 0.493, 0.051, 0.043);
      f.beam(oak, [x, 3.533, -2.16], [x, 4.35, -2.94], 0.155);
    }
    f.box(slate, 0, 5.774, -2.375, 4.505, 0.195, 1.712, -0.36);
    passage(f, 0, 0.62, 2.495, 1.294, 1.976, true);
    f.box(ashlar, 0, 4.527, 1.995, 4.895, 0.398, 1.962);
    f.box(bronze, 0, 4.821, 1.996, 4.916, 0.152, 2.002);
    for (let i = -3; i <= 3; i++) f.box(granite, i * 0.703, 5.106, 2.731, 0.462, 0.695, 0.429);
    f.box(blackrock, 0, 4.484, 2.971, 1.268, 1.344, 0.286, 0, 0, pi / 4);
    anchor(f, 0, 4.49, 3.163, 0.682);
    stair(f, 4.464, 3.716, 6);

    // The standard at the gate belongs to the same character as the
    // knight on the road. Never include it in the scenery's shared maps.
    if (a.s?.flagstaff?.level && typeof FrostFlagstaffArt !== "undefined") {
      const banner = FrostFlagstaffArt.banner(a.s);
      banner.position.set(0, 4.37, 2.702);
      banner.scale.setScalar(1.59);
      banner.userData.wind(0);
      a.root.add(banner);
      a.parts.push((t) => banner.userData.wind(t, a.air));
    } else {
      posts(f, 0, 2.27, 7.2, 0.089, post);
      pennant(f, 0, 7.187, 2.32, 1.472, 1.784, 0xb13c33);
    }
    windows(f, 0, 2.611, -2.258, pi, 1.094, 1.587);
  }

  // A wind-scoured mantle follows the pitch of the roof. Some folds
  // intersect the slate again, exposing courses of shingles below them.
  function drift(f, x, y, z, half, halfDepth, rise, side) {
    const width = hypot(half, rise);
    const n = 10,
      m = 14;
    const ridge = [];
    for (let i = 0; i <= n; i++) {
      const row = [];
      for (let j = 0; j <= m; j++) {
        const u = i / n,
          v = j / m;
        const wave = 0.037 * sin(11 * v + 3.2 * u + side) + 0.029 * cos(j * 2.413 + i * 0.581);
        const leeward = exp(-9 * (u - 0.691) ** 2);
        const clear = leeward * (0.074 + 0.067 * sin(v * 20.717 + side));
        const h = i === n || !j || j === m ? 0.024 : 0.171 + wave - clear;
        const t = 1.13 * u - 0.569;
        row.push([
          x + side * ((0.513 + t) * half + (rise * h) / width),
          y + (0.492 - t) * rise + (half * h) / width,
          z + (v - 0.5) * (2 * halfDepth + 0.569),
        ]);
      }
      ridge.push(row);
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = ridge[i],
          b = ridge[i + 1];
        const A = a[j],
          B = b[j],
          C = b[j + 1],
          D = a[j + 1];
        f.face(frost, [A, B, C]);
        f.face(frost, [A, C, D]);
      }
  }
  function gable(f, x, y, z, half, halfDepth, rise, roof, stucco, beams, ice = false) {
    const top = y + rise,
      angle = Math.atan2(rise, half),
      len = hypot(half, rise);
    for (const d of both) {
      const g = z + d * halfDepth;
      f.face(
        stucco,
        [
          [x - half, y, g],
          [x + half, y, g],
          [x, top, g],
        ],
        [
          [0, 0],
          [1, 0],
          [0.5, 1],
        ],
        [0.91, 0.88, 0.57],
      );
      f.box(beams, x, y + 0.02, g, 2 * half, 0.146, 0.132);
      f.box(beams, x, y + rise * 0.443, g, 0.153, rise * 0.892, 0.17);
      const mid = x + d * half * 0.513;
      f.box(roof, mid, y + rise * 0.492, z, len * 1.14, 0.154, 2 * halfDepth + 0.612, 0, 0, -angle * d);
      if (ice) {
        // Uneven banks above the slate leave a dark vertical break at the
        // gable. The separate tips continue below the line of the eave.
        drift(f, x, y, z, half, halfDepth, rise, d);
        for (let j = 0; j < 11; j++) {
          const u = j / 10,
            v = z + (u - 0.5) * halfDepth * 2;
          const w = 0.19 + 0.073 * cos(j * 13.424);
          f.rock(frost, x + half * d * 1.083, y - 0.07, v, w * 1.44, w, 0.561, 0, 0, -angle * d);
          if (j % 3)
            f.tip(tile(1, 0xa5ddfe, 1.4), x + half * d * 1.104, y - 0.231, v, 0.089, w * 1.711, 0.106, pi);
        }
      }
      f.box(beams, x + half * d * 1.066, y - 0.163, z, 0.139, 0.197, 2 * halfDepth + 0.624);
      for (const s of both) {
        f.beam(beams, [x, y + rise * 0.927, g], [x + s * half, y + 0.021, g], 0.133, 0.135);
        f.beam(
          s === -1 ? oak : pine,
          [x, y + rise * 1.024, g + d * 0.296],
          [x + s * half * 1.11, y - rise * 0.094, g + d * 0.296],
          0.139,
          0.145,
        );
        f.beam(beams, [x + s * half * 0.681, y, g], [x + s * half * 0.042, y + rise * 0.537, g], 0.11, 0.109);
        f.box(bronze, x + s * half * 1.058, y - 0.137, g + d * 0.273, 0.173, 0.208, 0.189, 0, 0, -angle * s);
      }
    }
    f.box(ice ? frost : bronze, x, top + 0.139, z, 0.251, 0.201, 2 * halfDepth + 0.734);
  }
  // Deep-set side and rear windows. The alternate positions light the
  // long elevation when approaching an inn from across the river.
  function windows(f, x, y, z, yaw, w, h, bar = oak, col = glass) {
    const u = cos(yaw),
      v = sin(yaw);
    const piece = (c, dx, dy, dz, b, k, length) =>
      f.box(c, x + u * dx + v * dz, y + dy, z - v * dx + u * dz, b, k, length, 0, yaw);
    piece(char, 0, 0, 0, w + 0.157, h + 0.148, 0.119);
    piece(col, 0, 0, 0.072, w, h, 0.045);
    piece(bar, 0, 0, 0.136, 0.061, h + 0.057, 0.079);
    for (const d of both) {
      piece(post, 0, d * h * 0.476, 0.147, w + 0.232, 0.124, 0.169);
      piece(iron, 0, d * h * 0.154, 0.13, w, 0.042, 0.041);
    }
    piece(granite, 0, -0.52 * h - 0.067, 0.098, w + 0.198, 0.111, 0.319);
  }
  function stag(f, x, y, z, r) {
    f.turn(
      oak,
      x,
      y,
      z,
      [
        [-0.364 * r, 0.083 * r],
        [-0.066 * r, 0.204 * r],
        [0.223 * r, 0.136 * r],
        [0.32 * r, 0.045 * r],
      ],
      0.76,
      6,
    );
    f.rock(trim, x, y - 0.215 * r, z + 0.149 * r, 0.226 * r, 0.161 * r, 0.193 * r);
    for (const d of both) {
      const p = (u, v, w) => [x + d * u * r, y + v * r, z + 0.036 * u, w * r];
      f.rock(gold, x + d * 0.104 * r, y + 0.055 * r, z + 0.112 * r, 0.07 * r, 0.08 * r, 0.116 * r);
      f.rock(bronze, x + d * 0.274 * r, y + 0.133 * r, z, 0.331 * r, 0.107 * r, 0.122 * r, 0, 0, d * 0.483);
      f.sweep(
        pine,
        [
          p(0.102, 0.21, 0.071),
          p(0.34, 0.367, 0.057),
          p(0.561, 0.501, 0.044),
          p(0.659, 0.757, 0.032),
          p(0.624, 0.972, 0.008),
        ],
        5,
      );
      for (const [u, v] of [
        [0.302, 0.369],
        [0.466, 0.441],
        [0.612, 0.629],
      ]) {
        const dir = u > 0.48 ? 1 : -1;
        f.sweep(
          pine,
          [p(u, v, 0.042), p(u + dir * 0.098, v + 0.12, 0.023), p(u + dir * 0.087, v + 0.295, 0.007)],
          5,
        );
      }
    }
  }
  // Three overlapping lengths of the same smoke column. Project the
  // direction for the actual lens (including a tilted still camera), then
  // move the curls up the column rather than moving separate round dots.
  function vapour(material, axis, flow) {
    material.customProgramCacheKey = () => "waystone/flue";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.flueAxis = { value: axis };
      shader.uniforms.flueFlow = { value: flow };
      shader.vertexShader = "uniform vec3 flueAxis;\n" + shader.vertexShader.replace(
        "mvPosition.xy += rotatedPosition;",
        `
        if(dot(flueAxis,flueAxis)>.5){
          vec3 tangent=mat3(viewMatrix)*flueAxis;
          float span=length(tangent.xy);
          vec2 up=span>.012?tangent.xy/span:vec2(0.,1.);
          rotatedPosition=vec2(up.y,-up.x)*alignedPosition.x+
            up*position.y*max(.94*scale.x,span*scale.y);
          mvPosition.z+=tangent.z*alignedPosition.y;
        }
        mvPosition.xy+=rotatedPosition;
        `,
      );
      shader.fragmentShader = "uniform vec2 flueFlow;\n" + shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        if(flueFlow.y<0.){
          #include <map_fragment>
        }else{
          vec2 q=vMapUv*2.-1.;
          float roll=4.14*q.y-flueFlow.x;
          float curl=.13*sin(roll-1.95*q.x)+.061*cos(2.*roll+5.76*q.x);
          float edge=abs(q.x+curl);
          float density=.74+.163*sin(roll+5.41*q.x)+.083*sin(3.*roll-7.2*q.x);
          float body=(1.-smoothstep(.025,.88,edge))*(1.-smoothstep(.05,1.,abs(q.y)));
          if(flueFlow.y<.5)body*=smoothstep(-.486,-.19,q.y);
          if(flueFlow.y>1.5)body*=1.-smoothstep(-.32,.81,q.y);
          diffuseColor.a*=body*density;
        }
        `,
      );
    };
  }
  function plume(a, x, y, z, w, soot = false) {
    const clouds = [];
    const c = cos(a.site.angle), s = sin(a.site.angle);
    for (let j = 0; j < 3; j++) {
      const smoke = new T.Sprite(
        new T.SpriteMaterial({
          map: Art.haze,
          color: soot ? 0x473644 : 0xabb4bc,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      smoke.name = "Flue smoke";
      const axis = new T.Vector3(), flow = new T.Vector2(0,-1);
      vapour(smoke.material, axis, flow);
      clouds.push({ smoke, axis, flow });
      a.root.add(smoke);
    }
    a.parts.push((t) => {
      for (let j = 0; j < clouds.length; j++) {
        const { smoke, axis, flow } = clouds[j], air = a.air;
        if (!a.emit) {
          smoke.material.opacity = 0;
          continue;
        }
        if (air) {
          // The midpoint and chord of each third of a rising parabola.
          // The hot gas starts vertically and then follows the crosswind.
          const k = (j + .5) / 3, mid = k*k + 1/36;
          const rise = 3.105 + w, pull = 3.49 + .32 * w, bend = .198 * air.strength;
          const drift = mid * pull, slope = 2 * k * pull;
          smoke.position.set(
            x + drift * air.x,
            y + rise * (k - mid * bend),
            z + drift * air.z,
          );
          axis.set(slope * (c * air.x + s * air.z), rise * (1 - 2 * bend * k), slope * (c * air.z - s * air.x));
          smoke.scale.set(w * (1.14 + 2.42 * k), axis.length() * 2/3, 1);
          axis.normalize();
          flow.set((t * 2.61 + x - 4.14 * j) % tau, j);
          smoke.material.opacity = (soot ? .431 : .323) * (1 - .541 * k);
          continue;
        }
        axis.set(0,0,0);
        flow.y = -1;
        const k = (0.211 * t + j / 3 + abs(x)) % 1;
        const width = w * (1.753 + 4.051 * k);
        smoke.position.set(
          x + k * k * 1.27 + 0.07 * sin(3.22 * t + j),
          y + k * (3.105 + w),
          z + sin(0.632 * t + j) * k * 0.392,
        );
        smoke.material.opacity = (soot ? 0.61 : 0.441) * sin(pi * k);
        smoke.scale.set(width, width * 1.178, 1);
      }
    });
  }
  function chimney(a, f, x, z, y, w, soot = false) {
    plume(a, x, y + 0.13, z, w, soot);
    f.box(soot ? cliff : granite, x, y * 0.5, z, w, y, w);
    for (let j = 0; j < 2; j++) {
      f.box(j ? cut : block, x, y - 0.16 + j * 0.221, z, w + 0.106 + 0.153 * j, 0.182, w + 0.106 + 0.153 * j);
    }
    f.box(dark, x, y + 0.168, z, w * 0.805, 0.029, w * 0.805);
  }
  function wheel(f, x, y, z, r, gear = false) {
    const rim = gear ? copper : oak;
    f.hoop(rim, x, y, z, r, r * 0.073, 0, 0, 0, 28);
    f.hoop(gear ? brass : iron, x, y, z, r * 1.055, r * 0.033, 0, 0, 0, 28);
    const n = gear ? 8 : 5;
    for (let j = 0; j < n; j++) {
      const angle = (pi * j) / n;
      f.box(gear ? steel : pine, x, y, z, r * 0.083, r * 1.941, r * 0.093, 0, 0, angle);
      if (gear)
        for (const d of both)
          f.box(
            copper,
            x + d * sin(angle) * r * 1.142,
            y + d * cos(angle) * r * 1.142,
            z,
            0.183 * r,
            0.231 * r,
            0.139 * r,
            0,
            0,
            -angle,
          );
    }
    f.rod(iron, x, y, z, r * 0.37, 0.35 * r, r * 0.37, pi / 2);
    f.rod(rim, x, y, z + 0.133 * r, r * 0.256, 0.157 * r, r * 0.256, pi / 2);
  }
  function signboard(a, f, x, y, z) {
    // Scroll iron on the wall; the wood hangs loose on two hooks.
    const q = a.site.zone;
    f.box(iron, x, y + 0.246, z - 0.379, 0.085, 0.105, 1.092);
    f.beam(bronze, [x, y + 0.625, z - 0.851], [x, y + 0.262, z + 0.111], 0.059);
    f.rock(trim, x, y + 0.249, z + 0.197, 0.193, 0.177, 0.196);
    // A fixed axle bridges the two hooks. Their pivot line stays
    // coincident with the axle at every angle of the swinging board.
    const yaw = .238, size = .8;
    f.rod(iron, x, y + .229, z, .061, .734 * size, .061, 0, yaw, pi/2);
    for (const d of both)
      f.rock(brass, x + d*.353*size*cos(yaw), y + .229, z - d*.353*size*sin(yaw), .089, .097, .089);
    const sign = new Work();
    for (const d of both) {
      sign.beam(iron, [d * 0.317, 0, 0], [d * 0.126, -0.245, 0], 0.035);
      sign.hoop(bronze, d * 0.126, -0.237, 0, 0.087, 0.026);
    }
    sign.box(oak, 0, -0.653, 0, 0.937, 0.801, 0.135);
    sign.box(tile(1, fields[q], 1.24), 0, -0.657, 0.065, 0.817, 0.668, 0.047);
    for (const d of both) {
      sign.box(trim, 0, -0.648 + d * 0.379, 0, 1.012, 0.048, 0.16);
      sign.rock(brass, d * 0.383, -0.626, 0.106, 0.073, 0.072, 0.073);
    }
    if (q === 0) stag(sign, 0, -0.721, 0.171, 0.348);
    else if (q === 1) {
      sign.box(pine, -0.053, -0.702, 0.114, 0.069, 0.538, 0.089, 0, 0, -0.607);
      sign.box(gold, 0.049, -0.499, 0.152, 0.531, 0.157, 0.094, 0, 0, -0.607);
    } else {
      for (let i = 0; i < 3; i++) {
        sign.box(pearl, 0, -0.638, 0.107, 0.056, 0.531, 0.041, 0, 0, (i * pi) / 3);
      }
      diamond(sign, brass, 0, -0.638, 0.146, 0.101, 0.147, 0.052);
    }
    bearing(a, sign, "Inn sign", x, y + 0.229, z, (o, t) => {
      const air = a.air;
      const pressure = air ? air.x * sin(yaw) + air.z * cos(yaw) : 0;
      const swing = .159 * sin(t * 1.735 + x) + .047 * sin(t * 2.49);
      const pitch = air ? -.186 * pressure + (.065 + .312 * abs(pressure)) * swing : .07 + swing;
      o.rotation.set(pitch, yaw, 0, "YXZ");
    }).scale.setScalar(size);
  }
  function inn(a, f) {
    const q = a.site.zone,
      snow = q === 2,
      smith = q === 1;
    const top = [4.168, 3.837, 4.101][q],
      rise = [1.93, 1.546, 2.679][q];
    const beams = snow ? resin : smith ? char : post,
      masonry = [ashlar, sand, whitestone][q];
    foundation(f, a.site.r, q, a.site.id);
    f.box(masonry, 0, 1.423, -0.113, 3.938, 2.663, 2.899);
    for (const d of both) {
      f.box(granite, 0, 0.378 + d * 0.134, -0.117, 4.044, 0.193, 3.008);
      f.box(granite, d * 1.821, 1.467, -0.128, 0.333, 2.735, 3.067);
      for (let i = 0; i < 5; i++)
        f.box(i % 2 ? granite : cut, d * 1.819, 0.412 + 0.431 * i, 1.429, 0.389, 0.396, 0.301);
      windows(f, d * 1.961, 1.452, 0.224, (d * pi) / 2, 0.782, 0.918, beams);
      windows(f, d * 0.865, 1.489, -1.579, pi, 0.706, 0.948, beams);
    }
    const h = top - 2.369;
    f.box(beams, 0, 2.36, -0.135, 4.327, 0.277, 3.377);
    f.box(smith ? block : cream, 0, 2.365 + h * 0.5, -0.134, 4.186, h, 3.23);
    for (const d of both) {
      const z = -0.138 + d * 1.614;
      f.box(beams, d * 2.061, 2.389 + h * 0.5, -0.138, 0.166, h, 3.369);
      f.box(oak, d * 2.093, top - 0.096, -0.138, 0.147, 0.158, 3.48);
      f.box(beams, 0, top - 0.115, z, 4.405, 0.186, 0.178);
      f.box(oak, 0, top - h + 0.278, z, 4.347, 0.096, 0.132);
      for (let j = -1; j <= 1; j++) {
        const k = j * 1.641;
        f.box(beams, k, 2.366 + h * 0.5, z, 0.125, h + 0.013, 0.163);
        f.beam(beams, [d * 1.835, 1.926, k * 0.78], [d * 2.147, 2.366, k * 0.78], 0.145, 0.113);
      }
      for (const side of both) {
        const u = side * 1.625;
        f.beam(beams, [u, top - 0.121, z], [u - side * 1.274, top - h + 0.333, z], 0.134, 0.094);
        windows(f, d * 2.097, top - 0.462 * h, -0.141 + side * 0.831, (d * pi) / 2, 0.682, 0.847, beams);
      }
      windows(f, d * 0.887, top - 0.471 * h, -1.744, pi, 0.638, 0.736, beams);
      pane(f, d * 0.899, top - 0.469 * h, 1.548, 0.65, 0.765, false, !smith);
    }
    door(f, 0, 1.413);
    f.box(beams, 0, 2.447, 1.753, 3.19, 0.128, 0.871);
    for (const d of both) {
      posts(f, d * 1.467, 2.047, 2.39, 0.096, beams);
      f.beam(beams, [d * 1.477, 1.873, 2.052], [d * 1.042, 2.408, 2.041], 0.097);
    }
    lamp(f, 1.088, 1.553, 1.715);
    // The solid corner post is clear of all three over-door canopies.
    signboard(a, f, -2.092, 2.358, 1.976);
    gable(f, 0, top, -0.138, 2.14, 1.71, rise, [moss, russet, slate][q], smith ? sand : cream, beams, snow);
    if (q === 0) {
      Art.townKit.awning(f, 0, 2.574, 1.576, 2.404, fields[q]);
      stag(f, 0, top + 0.664, 1.821, 1.062);
      wheel(f, -1.917, 0.827, 1.753, 0.709);
      chimney(a, f, -1.327, -0.917, 5.424, 0.551);
      barrel(f, -2.367, 0.521, 0.132, 0.333);
      crate(f, -2.337, -0.141, 0.127, 0.524);
      // A length of hop vine climbs into the fascia.
      for (let i = 0; i < 3; i++) {
        const x = -2.107 + i * 0.15;
        f.sweep(
          ivy,
          [
            [x - 0.019, 2.511, 1.57, 0.036],
            [x + 0.124, 3.304, 1.67, 0.025],
            [x, 4.047, 1.74, 0.021],
          ],
          4,
        );
        for (let j = 0; j < 8; j++)
          f.rock(
            ivy,
            x + 0.114 * sin(j + 2 * i),
            4.043 - j * 0.176,
            1.739 + 0.073 * cos(j + 3 * i),
            0.165,
            0.265,
            0.131,
            0.466,
            0,
            j * 2.941,
          );
      }
    } else if (smith) {
      chimney(a, f, -1.654, -0.925, 6.239, 0.698, true);
      chimney(a, f, -1.689, 0.146, 5.68, 0.63, true);
      f.box(char, -1.496, 1.534, -0.535, 1.923, 2.198, 1.104);
      f.box(copper, 0, 2.581, 2.045, 3.148, 0.198, 1.298, 0.206);
      const gear = new Work();
      wheel(gear, 0, 0, 0, 0.391, true);
      bearing(a, gear, "Smith's counterweight", 0, top + 0.505, 1.863, (o, t) => {
        o.rotation.z = t * 0.331;
      });
      f.turn(
        iron,
        -2.388,
        0.053,
        1.201,
        [
          [0, 0.459],
          [0.7, 0.403],
          [0.867, 0.42],
          [0.87, 0],
        ],
        1,
        8,
      );
      fire(a, f, -2.388, 1.172, 1.201, 0.821);
      barrel(f, 2.283, -0.957, 0.132, 0.35);
    } else {
      chimney(a, f, 1.399, -0.823, 6.097, 0.523);
      f.box(slate, 0, 2.542, 1.979, 3.245, 0.178, 1.219, 0.249);
      f.box(frost, 0, 2.659, 1.984, 3.253, 0.117, 1.224, 0.249);
      Art.townKit.aperture(f, 0, top + 0.904, 1.754, 0.461);
      pennant(f, -1.806, top + 0.046, 1.819, 0.585, 1.175, 0x8d3838);
      for (let j = 0; j < 7; j++) {
        const z = -1.21 + j * 0.351;
        f.rock(frost, -2.08, 0.192, z, 1.412, 0.626 + 0.347 * cos(j * 3.704), 0.932);
      }
      f.beam(bronze, [-0.315, top + rise + 0.029, 1.971], [0.315, top + rise + 0.831, 1.971], 0.094);
      f.beam(bronze, [0.315, top + rise + 0.029, 1.971], [-0.315, top + rise + 0.831, 1.971], 0.094);
    }
    signal(a, f, 1.953, 0, 1.958, 2.009);
  }

  function crown(f, rng, x, y, z, r) {
    // Low leaves fold over the silhouette of the broken mill. The
    // alternate lean of each fork also reads from the overhead camera.
    for (let j = 0; j < 7; j++) {
      const t = (tau * j) / 7,
        u = sin(t),
        v = cos(t);
      const size = r * (0.79 + 0.247 * rng());
      const leaves = {
        material: Art.orchard,
        cell: 0,
        cols: 2,
        tint: j % 3 ? 0x98cd79 : 0xd9bf57,
        scale: 1.8,
      };
      const tip = (outside, side, h) => [
        x + size * (outside * u + side * v),
        y + size * h,
        z + size * (outside * v - side * u),
      ];
      const high = 0.432 + rng() * 0.474,
        low = -0.78 + rng() * 0.389;
      f.sweep(
        bark,
        [
          [x, y - 1.219 * r, z, 0.159 * r],
          [...tip(0.331, 0, -0.045), 0.088 * r],
          [...tip(0.612, 0, high * 0.281), 0.009],
        ],
        4,
      );
      f.face(
        leaves,
        [tip(1, -0.702, low), tip(1, 0.702, low), tip(0.054, 0.731, high), tip(0.054, -0.731, high)],
        undefined,
        [0.44, 0.52, 1.231, 1.076],
      );
    }
  }
  function rootGate(a, f) {
    const rng = random(3479);
    f.rod(dark, 0, 2.587, 1.036, 3.749, 0.453, 3.749, pi / 2);
    f.rod(verdigris, 0, 2.587, 0.783, 3.273, 0.121, 3.273, pi / 2);
    f.hoop(granite, 0, 2.587, 1.141, 1.824, 0.266, 0, 0, 0, 32);
    f.hoop(verdigris, 0, 2.587, 1.367, 1.672, 0.051, 0, 0, 0, 32);
    f.hoop(brass, 0, 2.587, 1.359, 1.921, 0.053, 0, 0, 0, 32);
    for (let i = 0; i < 24; i++) {
      const t = (i * tau) / 24;
      const x = 1.809 * sin(t),
        y = 2.587 + 1.809 * cos(t);
      f.box(i % 3 ? granite : ashlar, x, y, 1.418, 0.398, i % 3 ? 0.206 : 0.331, 0.204, 0, 0, -t);
      f.rock(
        i % 3 ? brass : lit(0x94ffd7),
        x,
        y,
        1.543,
        i % 3 ? 0.104 : 0.153,
        i % 3 ? 0.159 : 0.236,
        0.135,
        0,
        0,
        -t,
      );
    }
    const disc = new Work();
    wheel(disc, 0, 0, 0, 1.357);
    disc.hoop(verdigris, 0, 0, 0.184, 0.743, 0.079);
    disc.hoop(lit(0x8dffbe), 0, 0, 0.196, 0.678, 0.016);
    for (let i = 0; i < 10; i++) {
      const t = (i * tau) / 10;
      disc.box(oak, 1.467 * sin(t), 1.467 * cos(t), 0, 0.299, 0.325, 0.205, 0.216, 0, -t);
      disc.rock(gold, 0.736 * sin(t), 0.736 * cos(t), 0.271, 0.158, 0.153, 0.102);
    }
    bearing(a, disc, "Thorn wheel", 0, 2.587, 1.415, (o, t) => {
      o.rotation.z = t * 0.101;
    });
    stag(f, 0, 4.533, 1.817, 1.208);
    f.glow(0, 2.587, 1.737, 0x4dfda5, 3.347, 0.49);
    const amber = lit(0xbaffd4);
    diamond(f, amber, 0, 2.587, 1.764, 0.247, 0.501, 0.21);
    // Split ivy-covered trunks form the jambs. Tapered roots return
    // into the wheel rather than intersecting the stairs.
    for (const d of both) {
      f.turn(
        cliff,
        2.11 * d,
        0,
        -0.304,
        [
          [0, 1.047],
          [0.422, 1.017],
          [2.741, 0.571],
          [3.107, 0.527],
          [3.128, 0],
        ],
        1,
        7,
      );
      f.box(granite, 1.679 * d, 2.565, -0.657, 0.984, 5.132, 0.945, 0.019, 0, 0.071 * d);
      f.box(cut, 1.529 * d, 4.941, -0.611, 1.134, 0.412, 1.096, 0, 0, 0.091 * d);
      f.sweep(
        bark,
        [
          [1.847 * d, 0.054, 1.018, 0.569],
          [2.516 * d, 1.261, 1.126, 0.411],
          [2.226 * d, 3.423, 0.838, 0.294],
          [1.347 * d, 4.384, 0.991, 0.237],
          [1.477 * d, 5.798, 1.174, 0.145],
          [0.837 * d, 6.911, 1.296, 0.021],
        ],
        8,
      );
      for (let j = 0; j < 4; j++) {
        const z = 0.445 * j;
        f.sweep(
          bark,
          [
            [2.367 * d, 1.807, 1.105, 0.236],
            [d * (2.286 + 0.129 * j), 0.724, z, 0.184],
            [d * (2.88 - j * 0.322), 0.329, z + 0.396, 0.142],
            [d * (2.886 - j * 0.432), 0.093, z + 0.953, 0.032],
          ],
          6,
        );
      }
      f.sweep(
        oak,
        [
          [2.391 * d, 2.533, 0.974, 0.201],
          [2.669 * d, 3.978, 0.708, 0.144],
          [3.106 * d, 4.547, 1.151, 0.131],
          [3.351 * d, 5.994, 1.113, 0.015],
        ],
        6,
      );
      for (let j = 0; j < 5; j++) {
        const x = (1.493 + j * 0.352) * d,
          y = 5.009 + 0.564 * cos((j * pi) / 2);
        f.sweep(
          ivy,
          [
            [x, y - 0.957 - j * 0.104, 1.24, 0.024],
            [x + 0.143, y, 1.174, 0.051],
            [x - 0.367, y + 0.302, 0.721, 0.132],
          ],
          4,
        );
        crown(f, rng, x * 0.965, y + 0.063, 0.938, 0.516);
        if (j === 1) crown(f, rng, 1.226 * d, 6.227, 1.058, 0.739);
        for (let i = 0; i < 5; i++) {
          f.rock(
            ivy,
            x + cos(i + 3 * j) * 0.102,
            y - i * 0.219 - 0.03 * j,
            1.241,
            0.24,
            0.341,
            0.152,
            0.224,
            0,
            i * 1.956,
          );
        }
      }
      crown(f, rng, d * 2.462, 5.681, 0.393, 0.783);
      lamp(f, d * 1.857, 1.226, 1.784, true);
      stairPier(f, d * 1.609, 2.156, 0.73, 0.22);
    }
    stair(f, 2.853, 3.284, 5);
  }
  function stairPier(f, x, z, h, r) {
    f.box(granite, x, 0.5 * h, z, 1.96 * r, h, 1.88 * r);
    f.box(cut, x, h, z, 2.57 * r, 0.141, 2.48 * r);
    f.rock(brass, x, h + 0.156, z, r, r * 1.158, r);
  }
  function exhaust(f, x, z, h, r) {
    f.turn(
      cliff,
      x,
      0,
      z,
      [
        [0, r * 1.19],
        [1.143, r * 1.201],
        [2.191, r],
        [h * 0.868, r * 0.646],
        [h - 0.487, r * 0.648],
        [h - 0.347, r * 0.811],
        [h - 0.082, r * 0.854],
        [h - 0.077, 0],
      ],
      1,
      10,
    );
    for (let i = 0; i < 5; i++) {
      const fz = i / 4,
        y = 0.813 + (h - 1.069) * fz;
      const w = 2 * r * (i === 4 ? 0.899 : 1.306 - fz * 0.683);
      f.rod(i % 2 ? iron : copper, x, y, z, w, 0.162, w);
    }
    for (let i = 0; i < 7; i++) {
      const t = (i * tau) / 7;
      f.box(iron, x + sin(t) * r * 0.716, h + 0.061, z + cos(t) * r * 0.716, 0.082, 0.839, 0.117, 0, t);
    }
    f.rod(ember, x, h + 0.077, z, r * 1.228, 0.363, r * 1.228);
    f.rod(brass, x, h + 0.379, z, r * 1.77, 0.107, r * 1.77);
    f.glow(x, h + 0.232, z, 0xff571c, 3.6 * r, 0.748);
  }
  function forgeGate(a, f) {
    f.box(blackrock, 0, 2.048, -0.436, 4.523, 3.995, 3.322);
    f.turn(
      cliff,
      0,
      0,
      -0.413,
      [
        [0, 2.818],
        [0.714, 2.938],
        [3.96, 2.304],
        [4.121, 2.355],
        [5.781, 1.336],
        [5.782, 0],
      ],
      0.711,
      12,
    );
    for (let j = -3; j < 4; j++) {
      f.box(iron, j * 0.581, 4.013, 1.313, 0.317, 0.554, 0.437, 0.181);
      f.box(ember, j * 0.581, 4.104, 1.555, 0.186, 0.239, 0.047);
    }
    for (const d of both) {
      const h = d < 0 ? 7.746 : 6.457;
      exhaust(f, 1.449 * d, -0.728, h, 0.766);
      plume(a, 1.449 * d, h + 0.481, -0.728, 0.738, true);
      exhaust(f, 2.534 * d, 0.348, 5.142, 0.412);
      f.sweep(
        copper,
        [
          [2.677 * d, 0.537, 0.881, 0.173],
          [2.522 * d, 2.211, 1.216, 0.173],
          [2.439 * d, 3.541, 1.303, 0.173],
          [2.173 * d, 3.988, 1.476, 0.173],
          [1.279 * d, 4.754, 1.377, 0.177],
          [1.169 * d, 5.064, 0.131, 0.173],
        ],
        8,
      );
      for (let i = 0; i < 5; i++) {
        const u = (1.82 + 0.15 * cos(i * 1.14)) * d;
        f.box(i % 2 ? iron : copper, u, 0.743 + i * 0.642, 1.295, 0.682, 0.612, 0.642, 0, 0, -0.177 * d);
        f.rock(gold, u, 0.743 + i * 0.642, 1.633, 0.124, 0.132, 0.138);
      }
      posts(f, d * 1.741, 2.156, 1.368, 0.172, iron);
      fire(a, f, 1.741 * d, 1.697, 2.156, 0.859);
      f.box(blackrock, d * 1.965, 1.094, -1.774, 1.008, 2.189, 1.226, 0, 0, 0.125 * d);
      f.sweep(
        copper,
        [
          [d * 1.957, 1.666, -2.289, 0.201],
          [d * 1.957, 3.832, -2.142, 0.201],
          [d * 1.414, 4.25, -1.928, 0.201],
          [d * 1.414, 4.291, -0.969, 0.201],
        ],
        7,
      );
    }
    passage(f, 0, 0.498, 1.354, 1.074, 1.765, false);
    stair(f, 2.979, 2.704, 5);
    f.glow(0, 1.552, 1.839, 0xff5314, 2.821, 0.661);
    f.box(copper, 0, 4.387, 1.113, 4.458, 0.147, 0.896);
    for (let j = 0; j < 3; j++) {
      const i = j - 1,
        k = i ? 0.5 : 1;
      const gear = new Work();
      wheel(gear, 0, 0, 0, 0.743 * k, true);
      bearing(a, gear, "Smelter gear", 1.313 * i, 4.626 + abs(i) * 0.222, 1.771, (o, t) => {
        o.rotation.z = i ? -t * 0.836 + 0.188 : t * 0.418;
      });
    }
  }
  function spire(f, x, z, height, r) {
    const y = height - r * 2.684;
    f.turn(
      whitestone,
      x,
      0,
      z,
      [
        [0, r * 1.295],
        [0.462, r * 1.24],
        [0.603, r],
        [y - 0.413, r],
        [y - 0.316, r * 1.266],
        [y, r * 1.266],
      ],
      1,
      8,
    );
    for (let j = 0; j < 8; j++) {
      const t = (tau * j) / 8;
      const u = sin(t) * r,
        v = cos(t) * r;
      f.box(cliff, x + u, y - 1.027, z + v, r * 0.402, 0.906, 0.103, 0, t);
      f.box(j % 2 ? rime : glass, x + 1.076 * u, y - 1.032, z + v * 1.076, r * 0.176, 0.709, 0.049, 0, t);
      f.tip(rime, x + 1.232 * u, y - 0.355, z + 1.232 * v, 0.093, 0.588 + 0.305 * cos(t * 3), 0.087, pi);
    }
    f.turn(
      slate,
      x,
      y,
      z,
      [
        [0, 1.49 * r],
        [0.537 * r, 1.012 * r],
        [2.691 * r, 0.019],
      ],
      1,
      8,
    );
    f.rod(frost, x, y + 0.032, z, 2.931 * r, 0.116, 2.931 * r);
    f.rock(brass, x, height - 0.037, z, 0.184, r * 0.542, 0.198);
    f.tip(gold, x, height + 0.21, z, 0.106, 0.519, 0.105);
  }
  function frostGate(a, f) {
    f.box(whitestone, 0, 2.216, -0.508, 4.235, 4.371, 3.066);
    gable(f, 0, 4.29, -0.456, 2.28, 1.571, 2.385, slate, whitestone, granite, true);
    spire(f, -2.074, 0.211, 6.596, 0.689);
    spire(f, 2.074, 0.211, 7.632, 0.694);
    spire(f, 1.164, -1.953, 5.961, 0.529);
    passage(f, 0, 0.44, 1.19, 1.101, 1.787, false, rime);
    stair(f, 2.92, 2.98, 5);
    const y = 4.848,
      z = 1.513;
    f.rod(blackrock, 0, y, z, 2.233, 0.214, 2.233, pi / 2);
    f.rod(rime, 0, y, z + 0.118, 1.902, 0.092, 1.902, pi / 2);
    for (const r of [0.317, 0.926, 1.127]) f.hoop(bronze, 0, y, z + 0.181, r, 0.062);
    for (let i = 0; i < 8; i++) {
      const t = (tau * i) / 8;
      f.hoop(iron, 0.621 * sin(t), y + 0.621 * cos(t), z + 0.219, 0.294, 0.039);
      f.box(iron, 0.631 * sin(t), y + 0.631 * cos(t), z + 0.192, 0.048, 0.648, 0.041, 0, 0, -t);
      f.rock(i % 2 ? pearl : gold, 1.057 * sin(t), y + 1.057 * cos(t), z + 0.193, 0.197, 0.183, 0.251);
    }
    diamond(f, pearl, 0, y, z + 0.329, 0.174, 0.306, 0.116);
    f.glow(0, y, z + 0.414, 0x64aeff, 2.919, 0.51);
    for (const d of both) {
      const x = 1.782 * d;
      f.box(cut, x, 1.777, 1.451, 0.613, 3.479, 0.801);
      f.box(frost, x, 3.529, 1.451, 0.788, 0.179, 0.981);
      f.tip(slate, x, 4.31, 1.451, 0.674, 1.593, 0.721);
      lamp(f, x, 2.054, 1.991, true);
      for (let j = 0; j < 5; j++) {
        const k = d * (1.604 + j * 0.216);
        f.rock(frost, k, 0.138, 1.893 - j * 0.166, 0.784, 0.859 + 0.327 * sin(j * 3.453), 1.064);
        f.tip(
          tile(1, 0x7ab9db, 1.52),
          k,
          0.667,
          1.871 - j * 0.193,
          0.409,
          1.214 + 0.378 * cos(j * 4.431),
          0.371,
          0,
          0,
          -0.149 * d,
        );
      }
    }
    f.box(blackrock, 0, 2.351, -2.115, 1.099, 3.462, 0.219);
    for (const x of [-0.289, 0, 0.289]) {
      const h = x ? 2.287 : 2.871;
      f.box(rime, x, 2.148, -2.242, 0.218, h, 0.066);
    }
  }
  function ruin(a, f) {
    foundation(f, a.site.r, a.site.zone, a.site.id, a.site.zone === 1 ? cliff : granite);
    [rootGate, forgeGate, frostGate][a.site.zone](a, f);
  }

  // The ray's raised relief is visible over the doorway even when the
  // lantern is above the top of the frame. Read the two brass hooks first.
  function rayBadge(f, x, y, z) {
    f.rod(dusk, x, y, z, 2.109, 0.226, 2.109, pi / 2);
    f.hoop(gold, x, y, z + 0.13, 1.038, 0.059);
    f.hoop(verdigris, x, y, z + 0.141, 0.846, 0.031);
    f.rock(copper, x, y + 0.112, z + 0.201, 0.856, 0.827, 0.278);
    for (const d of both) {
      const center = [x + d * 0.451, y + 0.065, z + 0.359];
      const rim = [
        [x, y + 0.451, z + 0.269],
        [x + d * 0.661, y + 0.375, z + 0.26],
        [x + d * 1.289, y + 0.692, z + 0.184],
        [x + d * 0.879, y - 0.065, z + 0.261],
        [x + d * 0.478, y - 0.158, z + 0.279],
        [x, y - 0.385, z + 0.314],
      ];
      for (let i = 0; i < rim.length - 1; i++) {
        f.face(i % 2 ? brass : trim, [center, rim[i], rim[i + 1]]);
        f.beam(gold, rim[i], rim[i + 1], 0.041, 0.032);
      }
      f.sweep(
        brass,
        [
          [x + d * 0.229, y + 0.26, z + 0.288, 0.049],
          [x + d * 0.43, y + 0.467, z + 0.339, 0.044],
          [x + d * 0.416, y + 0.618, z + 0.345, 0.035],
          [x + d * 0.24, y + 0.713, z + 0.338, 0.006],
        ],
        5,
      );
      f.rock(lit(0x66ffdb), x + d * 0.318, y + 0.136, z + 0.392, 0.166, 0.091, 0.098, 0, 0, d * 0.38);
    }
    f.sweep(
      brass,
      [
        [x, y - 0.194, z + 0.335, 0.095],
        [x - 0.124, y - 0.534, z + 0.243, 0.086],
        [x + 0.098, y - 0.801, z + 0.184, 0.061],
        [x + 0.378, y - 0.867, z + 0.168, 0.043],
        [x + 0.502, y - 0.582, z + 0.169, 0.008],
      ],
      6,
    );
  }
  function cape(a, f) {
    foundation(f, a.site.r, 0, a.site.id);
    const z = -0.59;
    f.turn(
      granite,
      0,
      0,
      z,
      [
        [0, 2.654],
        [0.684, 2.603],
        [1.284, 2.319],
        [2.994, 2.288],
        [3.019, 2.057],
      ],
      1,
      20,
    );
    for (let i = 0; i < 5; i++) {
      const y = 2.949 + 1.153 * i,
        r = 2.094 - 0.158 * i;
      f.turn(
        i % 2 ? tile(2, 0xbf654a, 1.261) : cream,
        0,
        y,
        z,
        [
          [0, r],
          [1.161, r - 0.159],
        ],
        1,
        20,
      );
      f.rod(i ? granite : ashlar, 0, y + 0.011, z, 2.025 * r, 0.087, 2.025 * r);
      for (let j = 0; j < 4; j++) {
        if (!i && !j) continue;
        const t = ((j + i * 0.34) * pi) / 2;
        const u = (r - 0.068) * sin(t),
          v = z + (r - 0.068) * cos(t);
        f.box(blackrock, u, y + 0.594, v, 0.286, 0.696, 0.184, 0, t);
        f.box(
          j === i % 4 ? glass : tin,
          u + 0.101 * sin(t),
          y + 0.594,
          v + 0.101 * cos(t),
          0.137,
          0.519,
          0.044,
          0,
          t,
        );
      }
    }
    for (let i = 0; i < 16; i++) {
      const t = (i * tau) / 16,
        u = sin(t),
        v = cos(t);
      f.beam(copper, [u * 1.447, 8.032, z + v * 1.447], [u * 1.896, 8.738, z + v * 1.896], 0.141);
      f.box(steel, u * 1.966, 9.367, z + v * 1.966, 0.087, 0.894, 0.084);
      if (!i || i === 1 || i === 15) continue;
      f.box(granite, 2.32 * u, 1.321, z + 2.32 * v, 0.271, 2.422, 0.271, 0, t);
      f.box(cut, 2.354 * u, 2.632, z + 2.354 * v, 0.454, 0.219, 0.34, 0, t);
    }
    f.turn(
      bronze,
      0,
      8.631,
      z,
      [
        [0, 1.514],
        [0.184, 2.094],
        [0.405, 2.123],
        [0.405, 0],
      ],
      1,
      16,
    );
    for (const y of [9.402, 9.815]) f.hoop(brass, 0, y, z, 1.96, 0.033, pi / 2);
    for (let j = 0; j < 10; j++) {
      const t = (j * tau) / 10;
      f.box(iron, 1.107 * sin(t), 10.042, z + 1.107 * cos(t), 0.121, 2.089, 0.143, 0, t);
    }
    f.turn(
      verdigris,
      0,
      11.012,
      z,
      [
        [0, 1.424],
        [0.155, 1.423],
        [0.28, 1.192],
        [0.883, 0.998],
        [1.194, 0.588],
        [1.32, 0.246],
        [1.51, 0.086],
        [1.96, 0.053],
        [2.032, 0],
      ],
      1,
      14,
    );
    f.rod(brass, 0, 11.132, z, 2.967, 0.061, 2.967);
    f.rock(gold, 0, 12.963, z, 0.361, 0.344, 0.366);
    windsign(a, 0, 12.708, z, 2.066, 0xb52c27);
    const lens = new Work();
    lens.turn(
      honey,
      0,
      0,
      0,
      [
        [-0.813, 0.312],
        [-0.521, 0.433],
        [0, 0.462],
        [0.55, 0.424],
        [0.817, 0.231],
      ],
      1,
      12,
    );
    for (let j = -3; j <= 3; j++) lens.rod(iron, 0, 0.192 * j, 0, 1.037, 0.061, 1.061);
    for (const d of both) {
      lens.rod(brass, 0, 0, d * 0.464, 1.276, 0.378, 1.301, pi / 2);
      lens.rod(pearl, 0, 0, d * 0.719, 1.123, 0.152, 1.12, pi / 2);
      for (const r of [0.43, 0.528]) lens.hoop(glass, 0, 0, d * 0.821, r, 0.046);
      lens.glow(0, 0, d * 1.05, 0xffdb83, 5.762, 0.957);
    }
    bearing(a, lens, "Twin lantern", 0, 10.064, z, (o, t) => {
      o.rotation.y = 0.861 * t;
    });
    // Eroded boarding at the tower's foot, a mooring bollard on each side.
    f.box(ashlar, 0, 1.923, 1.453, 3.213, 3.72, 1.371);
    f.box(bronze, 0, 3.698, 1.407, 3.686, 0.246, 1.923, 0.083);
    passage(f, 0, 0.492, 2.153, 0.82, 1.643, true);
    stair(f, 3.645, 2.443, 4);
    rayBadge(f, 0, 4.172, 2.473);
    for (const d of both) {
      const x = d * 1.977;
      f.turn(
        iron,
        x,
        0,
        2.159,
        [
          [0, 0.564],
          [0.344, 0.557],
          [0.498, 0.302],
          [1.105, 0.288],
          [1.194, 0.383],
          [1.391, 0.382],
          [1.392, 0],
        ],
        1,
        9,
      );
      for (let j = 0; j < 3; j++) f.hoop(pine, x, 0.699 + j * 0.082, 2.159, 0.331, 0.044, pi / 2);
      lamp(f, d * 1.396, 2.109, 2.315, true);
      const x2 = d * 2.998;
      f.sweep(
        pine,
        [
          [x, 0.756, 2.159, 0.047],
          [x2 - 0.244 * d, 0.367, 1.381, 0.053],
          [x2, 0.872, 0.117, 0.042],
        ],
        6,
      );
      posts(f, x2, 0.117, 1.023, 0.133, resin);
      if (d < 0) barrel(f, -2.521, 0.811, 0.148, 0.323);
      else crate(f, 2.518, 0.886, 0.169, 0.491);
    }
  }

  // Brass dispatch bird with staggered primary feathers. The whole
  // silhouette turns on the upper pin like a weather vane.
  function vane(f, q) {
    f.rock(brass, 0, 0.412, 0, 0.436, 0.547, 0.371, 0.261);
    f.rock(gold, 0, 0.678, 0.102, 0.316, 0.293, 0.319);
    f.sweep(
      iron,
      [
        [0, 0.669, 0.226, 0.091],
        [0, 0.667, 0.38, 0.057],
        [0, 0.56, 0.41, 0.015],
      ],
      5,
    );
    f.tip(copper, 0, 0.28, -0.218, 0.294, 0.671, 0.131, -1.094);
    for (const d of both) {
      f.rock(iron, d * 0.095, 0.698, 0.204, 0.063, 0.051, 0.046);
      f.rock(gold, d * 0.126, 0.133, 0.041, 0.126, 0.226, 0.148);
      f.beam(gold, [d * 0.117, 0.437, 0], [d * 0.541, 0.693, -0.035], 0.145, 0.154);
      for (let i = 0; i < 7; i++) {
        const u = i / 6,
          side = 0.104 + u * 0.457;
        const p = [d * side, 0.336 + 0.304 * u, -0.071];
        const elbow = [d * (side + 0.077), p[1] + 0.152, 0.009];
        const base = [d * (side + 0.151), p[1] - 0.064, -0.081];
        const tip = [d * (0.476 + 0.759 * u), 0.233 + 0.976 * u * u + q * 0.063, -0.157 - u * 0.083];
        f.face(i % 2 ? gold : copper, [p, tip, elbow]);
        f.face(i % 2 ? bronze : brass, [p, base, tip]);
      }
    }
  }
  function roost(a, f) {
    const q = a.site.zone,
      paint = fields[q];
    foundation(f, a.site.r, q, a.site.id);
    const h = [3.757, 4.262, 4.633][q];
    for (const d of both) {
      const x = d * 1.093;
      posts(f, x, -0.197, h, 0.147, resin);
      for (const y of [0.321, 1.907, h - 0.181]) {
        f.box(brass, x, y, -0.197, 0.336, 0.131, 0.325);
        f.rock(gold, x, y, -0.009, 0.067, 0.067, 0.071);
      }
      f.beam(oak, [x, 0.332, 0.082], [x * 0.694, 1.974, 0.081], 0.137);
      f.sweep(
        pine,
        [
          [x, h - 0.371, -0.212, 0.031],
          [x * 1.236, 1.329, -0.703, 0.031],
          [x * 1.441, 0.142, -1.026, 0.033],
        ],
        5,
      );
      f.rod(bronze, x * 1.439, 0.167, -1.025, 0.133, 0.32, 0.133);
      f.tip(trim, x, h + 0.141, -0.197, 0.223, 0.448, 0.219);
    }
    f.box(oak, 0, 2.014, -0.131, 2.676, 0.224, 1.064);
    f.box(tile(0, 0x744832), 0, 1.349, -0.164, 1.626, 1.147, 0.737);
    f.box(post, 0, h - 0.283, -0.221, 2.843, 0.206, 0.239);
    f.rod(brass, 0, h - 0.084, -0.222, 0.549, 0.219, 0.549);
    for (const d of both) {
      f.box(oak, d * 0.437, 1.359, 0.244, 0.741, 0.928, 0.092);
      f.box(dark, d * 0.437, 1.59, 0.308, 0.539, 0.09, 0.067);
      f.box(tin, d * 0.437, 1.631, 0.357, 0.646, 0.052, 0.109, 0.407);
      f.hoop(brass, d * 0.45, 1.197, 0.349, 0.069, 0.018);
      f.box(copper, 0, 1.388 + d * 0.475, 0.312, 1.63, 0.047, 0.061);
    }
    lamp(f, 1.091, 1.389, 0.166, q === 2);
    f.box(pine, 0, 0.642, 0.406, 1.937, 0.173, 1.245);
    for (let i = 0; i < 5; i++) {
      f.rod(tile(1, 0xffecbb), 0.184 * i - 0.528, 0.794, 0.639, 0.136, 0.627, 0.136, pi / 2);
      f.rod(brass, 0.184 * i - 0.528, 0.794, 0.639, 0.146, 0.076, 0.146, pi / 2);
    }
    crate(f, -1.255, 0.686, 0.143, 0.487);
    pennant(f, 0, h - 0.481, 0.054, 1.03, h - 2.739, paint);
    if (q === 0) {
      f.sweep(
        bark,
        [
          [-1.296, 0.158, 0.175, 0.102],
          [-1.339, 1.997, 0.32, 0.129],
          [-1.143, 3.067, 0.293, 0.084],
          [-1.296, h + 0.113, 0.143, 0.074],
          [-1.09, h + 0.719, 0.084, 0.019],
        ],
        7,
      );
      for (let j = 0; j < 9; j++)
        f.rock(
          ivy,
          -1.312 + 0.242 * cos(j),
          3.283 + 0.741 * sin(j * 1.67),
          0.336,
          0.34,
          0.214,
          0.214,
          0,
          0,
          j * 3.86,
        );
    } else if (q === 1) {
      wheel(f, -1.034, 1.274, 0.32, 0.461, true);
      for (const d of both) f.hoop(copper, d * 1.287, 2.611, 0.025, 0.344, 0.041);
    } else {
      for (const d of both) {
        const x = d * 1.088;
        f.hoop(trim, x, 2.879, 0.124, 0.504, 0.041);
        f.box(frost, d * 0.797, h - 0.127, -0.216, 1.045, 0.111, 0.235);
        f.tip(rime, x + 0.113, 2.311, 0.105, 0.105, 0.37, 0.099, pi);
      }
    }
    const bird = new Work();
    vane(bird, q);
    bearing(a, bird, "Falcon vane", 0, h + 0.034, -0.211, (o, t) => {
      const air = a.air;
      const sway = sin(t * .83 + q) * .584 + .122 * cos(1.79 * t);
      o.rotation.y = air?.strength ? Math.atan2(-air.x, -air.z) + (.21 - .137 * air.strength) * sway : sway;
    });
    stair(f, 1.728, 1.668, 3);
  }
  function watch(a, f) {
    const q = a.site.zone,
      h = 3.181 + q * 0.388;
    foundation(f, 1.15, q, a.site.id);
    f.turn(
      [ashlar, sand, whitestone][q],
      0,
      0,
      0,
      [
        [0, 0.996],
        [0.319, 0.933],
        [0.423, 0.77],
        [h - 0.444, 0.509],
        [h - 0.253, 0.86],
        [h - 0.025, 0.867],
        [h, 0],
      ],
      1,
      8,
    );
    for (let i = 0; i < 8; i++) {
      const t = (i * tau) / 8;
      const u = sin(t),
        v = cos(t);
      f.beam(i % 2 ? bronze : cut, [u * 0.873, 0.181, v * 0.873], [u * 0.56, h - 0.398, v * 0.56], 0.135);
      f.beam(iron, [u * 0.659, h - 0.057, v * 0.659], [u * 0.932, h + 0.872, v * 0.932], 0.084);
      f.tip(gold, u * 0.925, h + 0.914, v * 0.925, 0.12, 0.243, 0.125, 0, 0, 0.223 * u);
    }
    f.hoop(brass, 0, h + 0.364, 0, 0.771, 0.062, pi / 2);
    f.hoop(bronze, 0, h - 0.221, 0, 0.876, 0.062, pi / 2);
    f.hoop(granite, 0, 0.621, 0, 0.797, 0.076, pi / 2);
    pennant(f, 0, h - 0.451, 0.786, 0.718, h * 0.511, fields[q]);
    fire(a, f, 0, h + 0.362, 0, 1.16, "beacon");
    const coals = new Work();
    for (let i = 0; i < 7; i++) {
      const t = (i * tau) / 7;
      coals.rock(ember, 0.297 * sin(t), 0, 0.291 * cos(t), 0.267, 0.118, 0.174);
    }
    coals.glow(0, 0.063, 0, 0xff9d45, 1.431, 0.617);
    bearing(a, coals, "Banked coals", 0, h + 0.371, 0, (o, t) => {
      o.visible = !a.done;
      o.scale.y = 0.781 + 0.174 * cos(t * 2.26);
    });
  }

  // Each inscription has a different silhouette. Its cold metal and lit
  // strokes share the same tool path, so discovery never moves the glyph.
  const oaths = [
    // Wolf, feather, cast bell, keeper's lantern, compass, raven.
    [
      [
        [-3, 4],
        [-1, 2],
        [1, 2],
        [3, 4],
        [3, 0],
        [1, -3],
        [0, -4],
        [-1, -3],
        [-3, 0],
        [-3, 4],
      ],
      [
        [-2, 1],
        [0, 0],
        [2, 1],
      ],
      [
        [0, 0],
        [0, -3],
      ],
    ],
    [
      [
        [-2, -4],
        [3, 4],
      ],
      [
        [0, -1],
        [-1, 1],
        [0, 3],
        [3, 4],
        [3, 1],
        [2, -1],
        [0, -2],
      ],
      [
        [-1, 1],
        [1, 1],
      ],
      [
        [1, 0],
        [2, 0],
      ],
    ],
    [
      [
        [-3, -2],
        [-2, 0],
        [-2, 2],
        [0, 3],
        [2, 2],
        [2, 0],
        [3, -2],
        [-3, -2],
      ],
      [
        [0, 4],
        [0, 3],
      ],
      [
        [-1, -3],
        [0, -4],
        [1, -3],
      ],
      [
        [-2, 0],
        [2, 0],
      ],
    ],
    [
      [
        [-3, 1],
        [0, 4],
        [3, 1],
        [-3, 1],
      ],
      [
        [-2, 0],
        [-2, -3],
        [2, -3],
        [2, 0],
      ],
      [
        [0, 0],
        [0, -2],
      ],
      [
        [-2, -4],
        [2, -4],
      ],
    ],
    [
      [
        [0, 4],
        [-1, 1],
        [-3, 0],
        [-1, -1],
        [0, -4],
        [1, -1],
        [3, 0],
        [1, 1],
        [0, 4],
      ],
      [
        [0, 2],
        [0, 0],
        [2, 0],
      ],
    ],
    [
      [
        [-3, 4],
        [-3, 1],
        [0, -2],
        [3, 1],
        [3, 4],
        [1, 1],
        [0, 2],
        [-1, 1],
        [-3, 4],
      ],
      [
        [-2, -2],
        [0, -4],
        [2, -2],
      ],
      [
        [0, 2],
        [0, -2],
      ],
    ],
  ];
  function cairn(a, f) {
    const q = a.site.zone;
    const k = FrostReach.sites.filter((p) => p.kind === "cairn").indexOf(a.site);
    const pattern = oaths[k % oaths.length];
    const litFace = new Work();
    const width = 0.527,
      height = 1.54;
    foundation(f, a.site.r, q, a.site.id);
    f.turn(
      [granite, cliff, whitestone][q],
      0,
      0,
      0,
      [
        [0, 0.799],
        [0.423, 0.724],
        [0.615, 0.624],
        [1.347, 0.608],
        [2.303, 0.603],
        [2.628, 0.511],
        [2.961, 0.208],
        [2.98, 0],
      ],
      0.744,
      7,
    );
    for (const d of both) {
      f.box(blackrock, 0, height, d * 0.443, width * 1.861, 1.418, 0.152);
      for (const side of both) {
        f.box([bark, copper, tin][q], width * side, height, d * 0.463, 0.081, 1.524, 0.104);
        f.box(trim, 0, height + side * 0.741, d * 0.472, 1.104, 0.055, 0.114);
      }
      const p = ([x, y], z) => [d * x * 0.136, height + y * 0.136, d * z];
      for (const path of pattern)
        for (let j = 1; j < path.length; j++) {
          f.beam(bronze, p(path[j - 1], 0.528), p(path[j], 0.528), 0.097, 0.047);
          litFace.beam(lit(glints[q]), p(path[j - 1], 0.554), p(path[j], 0.554), 0.053, 0.017);
        }
      litFace.glow(0, height, d * 0.599, glints[q], 1.578, 0.359);
      diamond(f, gold, 0, height + 0.963, d * 0.429, 0.086, 0.172, d * 0.083);
      f.rock(q === 2 ? frost : granite, d * 0.546, 0.468, 0.238, 0.631, 1.142, 0.611, -0.311, 0, -d * 0.326);
    }
    f.hoop(trim, 0, 2.597, 0, 0.424, 0.033, 0, 0, 0, 14);
    f.rock([ivy, bronze, frost][q], 0, 2.929, 0, 0.798, 0.289, 0.553, 0.079, 0.419, 0.127);
    bearing(a, litFace, "Read inscription", 0, 0, 0, (o) => {
      o.visible = a.done;
    });
    const gem = new Work();
    gem.mesh(bud, lit(glints[q]), 0, 0, 0, 0.239, 0.472, 0.239);
    gem.glow(0, 0, 0, glints[q], 1.191, 0.641);
    bearing(a, gem, "Oath shard", 0, 3.177, 0, (o, t) => {
      o.visible = !a.done;
      o.position.y = 3.177 + 0.114 * sin(2.066 * t);
      o.rotation.y = t;
    });
  }
  function cache(a, f) {
    const q = a.site.zone,
      mark = 2 * q + (a.site.id % 2),
      rng = random(791 + a.site.id);
    const timber = [0xab6743, 0x784f39, 0x844337, 0xa95739, 0x4d627f, 0x57677b][mark];
    const metal = [brass, bronze, copper, copper, tin, steel][mark];
    const edge = [gold, brass, alloy(0xffad73), brass, alloy(0xeafcfe), tin][mark];
    const enamel = alloy([0x17635d, 0x396a40, 0x87251e, 0x365855, 0x3663a4, 0x1d4962][mark]);
    const wood = (light = 1) => tile(0, timber, (0.89 + 0.33 * rng()) * light);
    const lid = new Work();
    const h = 0.659, dep = 0.285, w = 1.104, rise = 0.245;
    const n = mark % 2 ? 12 : 10;
    // Keep the open barrel within the collision circle as well as
    // the closed one. Both the vault and the ends are lined inside.
    const vault = (i, x, b = 0) => {
      const t = pi * i / n;
      return [x, (rise + b) * sin(t), dep + (dep + b) * cos(t)];
    };
    const strap = mark % 2 ? 0.323 : 0.285;
    const stripe = (paint, x, y, z, w, h) => {
      f.face(paint, [[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]]);
    };
    const staves = [-0.508, -strap, strap, 0.508];
    for (let i = 0; i < n; i++) {
      const point = (j, x, b) => vault(i + j, x, b);
      const board = wood(1.18);
      const panel = (paint, a, b, start, end, inner, outer, shade) => {
        lid.face(paint, [
          point(start, a, inner), point(start, b, inner),
          point(end, b, outer), point(end, a, outer),
        ], [[0, 0.21], [0.931, 0.21], [0.931, 0.354], [0, 0.354]], shade);
      };
      panel(board, -0.55, 0.55, 0, 0.057, -0.008, 0, [0.3, 0.25, 1.19, 1.12]);
      panel(board, -0.55, 0.55, 0.057, 0.967, 0, 0, [0.85, 0.88, 1.07, 1.04]);
      panel(char, -0.55, 0.55, 0.967, 1, 0, -0.008);
      panel(wood(0.6), -0.546, 0.546, 1, 0, -0.031, -0.031, [0.85, 0.85, 0.51, 0.46]);
      for (const d of both) {
        const x = d * 0.55;
        lid.face(wood(0.847), [[x, 0, dep], point(0, x), point(1, x)], undefined, [1.02, 0.69, 0.78]);
        lid.face(metal, [point(0, x), point(0, x * 0.994, -0.031),
          point(1, x * 0.994, -0.031), point(1, x)], undefined, [0.63, 1.21, 1.22, 0.63]);
      }
      for (const x of staves) {
        const r = abs(x) > 0.4 ? 0.043 : 0.033;
        panel(metal, x - r, x + r, 0, 1, 0.011, 0.011, [0.67, 1.11, 0.93, 0.79]);
        panel(iron, x - 0.012, x + 0.012, 0, 1, 0.013, 0.013);
        if (abs(x) < 0.4) {
          panel(iron, x - 0.026, x + 0.026, 1, 0, -0.036, -0.036);
          if (i % 3 === 1) lid.rock(metal, ...point(0.5, x, -0.039), 0.026, 0.027, 0.027);
        }
        for (const d of both) {
          const k = x + d * r;
          panel(edge, k - 0.006, k + 0.006, 0, 1, 0.014, 0.014);
          const rim = k + 0.006 * d;
          lid.face(iron, [point(0, rim, 0.014), point(1, rim, 0.014),
            point(1, k, -0.005), point(0, k, -0.005)]);
        }
        if (i % 2 === 0) lid.rock(edge, ...point(0.43, x, 0.013), 0.032, 0.032, 0.032);
      }
    }
    // The lock hangs off the rail, clear of the lid's inner return.
    for (const d of both) {
      lid.box(iron, 0, 0.002, dep * (1 + d) - d * 0.012, w, 0.018, 0.057);
      lid.box(metal, d * 0.538, 0.006, dep, 0.036, 0.029, dep * 2);
      lid.rod(metal, d * 0.558, 0.083, dep, 0.104, 0.018, 0.104, 0, 0, pi / 2);
      lid.rock(edge, d * 0.573, 0.083, dep, 0.047, 0.048, 0.048);
    }
    // Dark seams, bevelled board edges and torn fibres. Work into
    // the same atlas cell and vary the cut across the width.
    f.box(char, 0, 0.089, 0, w, 0.098, dep * 2);
    for (let j = -2; j <= 2; j++) {
      f.box(wood(0.755), j * 0.204, 0.151, 0, 0.201, 0.031, 0.492);
    }
    for (const d of both) {
      f.box(char, 0, 0.392, d * (dep - 0.039), w, 0.502, 0.041);
      f.box(char, d * 0.516, 0.392, 0, 0.047, 0.502, dep * 1.911);
      for (let j = 0; j < 4; j++) {
        const y = 0.185 + j * 0.126;
        const tone = wood();
        f.box(tone, 0, y, d * (dep - 0.008), w, 0.12, 0.024);
        f.box(wood(), d * 0.545, y, 0, 0.029, 0.12, dep * 1.901);
        for (let k = 0; k < 5; k++) {
          const x = rng() * 0.876 - 0.49;
          const z = d * (dep + 0.005);
          const a = y + (rng() - 0.5) * 0.116;
          f.face(k % 2 ? char : oak, [[x, a, z], [x + 0.05 + rng() * 0.137, a + 0.005, z],
            [x + rng() * 0.038, a + 0.001 + rng() * 0.007, z]]);
        }
        const y0 = y + 0.054;
        f.face(wood(1.677), [[-0.55, y0, d * 0.29], [0.55, y0, d * 0.29],
          [0.55, y0 + 0.006, d * 0.288], [-0.55, y0 + 0.006, d * 0.288]]);
      }
      for (const x of staves) {
        const r = abs(x) > 0.4 ? 0.09 : 0.069;
        f.box(metal, x, 0.376, d * dep, r, 0.537, 0.043);
        stripe(iron, x, 0.37, d * 0.308, 0.012, 0.251);
        for (const y of [0.191, 0.397, 0.558]) {
          diamond(f, edge, x, y, d * 0.309, 0.018, 0.017, 0.016 * d);
        }
      }
      for (const y of [0.107, 0.609]) {
        f.box(iron, 0, y, d * dep, 1.158, 0.076, 0.078);
        stripe(metal, 0, y, d * 0.326, 0.568, 0.009);
        f.box(iron, d * 0.549, y, 0, 0.071, 0.078, 0.634);
        const k = d * 0.586;
        f.face(metal, [[k, y - 0.009, -0.312], [k, y + 0.009, -0.312],
          [k, y + 0.009, 0.312], [k, y - 0.009, 0.312]]);
        for (const x of staves) diamond(f, edge, x, y, d * 0.328, 0.022, 0.019, d * 0.014);
      }
      // The side rings are held in clevises. Two short hinge pins
      // straddle the rear bands and stay on the chest as the lid lifts.
      f.box(iron, d * 0.572, 0.426, 0, 0.036, 0.196, 0.169, pi / 4);
      f.rod(metal, d * 0.603, 0.428, 0, 0.132, 0.073, 0.132, 0, 0, pi / 2);
      f.hoop(metal, d * 0.624, 0.337, 0, 0.103, 0.021, 0, pi / 2, 0, 8);
      f.rock(edge, d * 0.642, 0.438, 0, 0.037, 0.049, 0.049);
      f.rod(iron, d * strap, h, -dep, 0.067, 0.232, 0.067, 0, 0, pi / 2);
      for (const k of both)
        f.rod(metal, d * strap + k * 0.074, h, -dep, 0.077, 0.053, 0.077, 0, 0, pi / 2);
      f.rock(cliff, 0.614 * d, 0.027, -0.097, 0.248, 0.178, 0.466, 0.181, 0.257, d * 0.319);
      for (const z of [-0.242, 0.242]) f.box(iron, d * 0.496, 0.049, z, 0.128, 0.097, 0.109);
      // Interior lining and low battens remain visible after looting.
      f.box(wood(0.61), d * 0.482, 0.393, 0, 0.025, 0.466, 0.457);
      for (let i = 0; i < 4; i++) {
        const k = 0.217 + 0.11 * i;
        stripe(wood(0.747 + i * 0.044), 0, k, d * 0.223, 0.477, 0.053);
        for (const x of both) diamond(f, bronze, 0.426 * x, k, d * 0.221, 0.013, 0.011, -0.01 * d);
      }
      for (const x of both) f.box(iron, x * 0.469, 0.398, d * 0.235, 0.041, 0.489, 0.049);
      f.box(metal, d * 0.414, 0.622, 0.224, 0.046, 0.018, 0.042);
    }
    // Gilt leaves, furnace teeth or an ice compass. A chased rim and a
    // dark keyhole remain legible even in the small fieldbook plates.
    const rays = [5, 7, 8, 4, 6, 8][mark];
    const z = 2 * dep + 0.071, y = -0.065;
    lid.box(iron, 0, y + 0.072, z - 0.009, 0.127, 0.263, 0.028);
    lid.box(metal, 0, 0.077, z - 0.075, 0.111, 0.104, 0.143);
    lid.rod(edge, 0, 0.118, z - 0.041, 0.047, 0.181, 0.047, 0, 0, pi / 2);
    const ray = (i, r, dz) => {
      const t = i * tau / rays;
      return [r * sin(t), y + 1.101 * r * cos(t), z + dz];
    };
    const radius = [0.159, 0.171, 0.147, 0.19, 0.168, 0.177][mark];
    for (let j = 0; j < 2 * rays; j++) {
      const ring = (u, k, dz) => ray(0.5 * u, radius * k * (u % 2 ? 0.818 : 1), dz);
      const next = j + 1;
      const bevel = (c, inner, outer, a, b) => lid.face(c,
        [ring(j, inner, a), ring(next, inner, a), ring(next, outer, b), ring(j, outer, b)],
        undefined, [1.14, 1.039, 0.645, 0.792]);
      bevel(iron, 0.989, 1.093, 0.012, -0.012);
      bevel(edge, 0.893, 0.991, 0.017, 0.012);
      lid.face(iron, [ray(0, 0, -0.013), ring(j, 1.093, -0.012), ring(next, 1.093, -0.012)]);
      lid.face(enamel, [ray(0, 0, 0.017), ring(next, 0.894, 0.017), ring(j, 0.894, 0.017)]);
      if (j % 2) continue;
      const i = j / 2, len = mark === 5 && i % 2 ? 0.627 : 0.863;
      for (const d of both) {
        const root = ray(i, 0.048, 0.021), tip = ray(i, radius * len, 0.02);
        const flank = ray(i + d * (q === 0 ? 0.275 : 0.148), 0.089, 0.022);
        const mid = ray(i, 0.09, 0.043);
        lid.face(d === 1 ? edge : metal, [root, flank, tip, mid]);
        if (q === 2) lid.face(edge, [mid, ray(i + d * 0.364, 0.115, 0.024), ray(i, 0.074, 0.024)]);
      }
    }
    lid.rod(metal, 0, y, z + 0.033, 0.119, 0.034, 0.119, pi / 2);
    lid.hoop(edge, 0, y, z + 0.052, 0.052, 0.007);
    lid.rod(iron, 0, y + 0.01, z + 0.055, 0.034, 0.011, 0.034, pi / 2);
    lid.box(iron, 0, y - 0.011, z + 0.058, 0.017, 0.04, 0.008);
    f.box(metal, 0, 0.609, 0.285, 0.128, 0.082, 0.082);
    f.box(iron, 0, 0.651, 0.285, 0.067, 0.004, 0.019);
    const goldDust = new Work();
    for (const d of both) {
      goldDust.box(honey, d * 0.358, 0.652, 0.304, 0.339, 0.006, 0.013);
      for (let j = 0; j < 3; j++)
        goldDust.rock(honey, d * (0.189 + 0.054 * j), 0.85 + 0.087 * sin(j + d), 0.265, 0.017, 0.029, 0.019);
    }
    // Keep the small glint in front of the lock. A billboard through
    // its centre would leave a straight colour boundary on the enamel.
    const glow = [0xffbd6c, 0xff965c, 0xa8e2ff][q];
    const gleam = goldDust.glow(0, 0.654, 0.601, glow, 0.917, 0.139);
    let opening = a.done ? 1 : 0;
    bearing(a, lid, "Hinged lid", 0, h, -dep, (o, t, dt) => {
      opening += (Number(a.done) - opening) * (1 - exp(-9.71 * dt));
      o.rotation.x = -1.874 * opening + 0.143 * sin(9 * opening) * opening * (1 - opening);
    });
    bearing(a, goldDust, "Buried gold", 0, 0, 0, (o, t) => {
      o.visible = !a.done;
      gleam.material.opacity = 0.139 + 0.039 * sin(t * 2.831);
    });
  }

  // Fresh mint, cooling clinker and a hinged fan shell. Root clumps and
  // basalt remain as a record of the harvest until the next outing.
  function mint(f, plant, rng, patch) {
    const count = 5 + patch;
    const pale = tile(1, [0xcada6c, 0x98df99, 0xbdcc72][patch], 1.79);
    const green = tile(1, [0x59a16a, 0x4aa77c, 0x688843][patch], 1.74);
    const colors = [
      [0x974a9f, 0xd071cf, 0xf3b5e4],
      [0x784da6, 0xae8bdc, 0xdebde8],
      [0x885499, 0xc17ca9, 0xedd4df],
    ][patch];
    const teeth = [0, 0.666, 0.614, 0.997, 0.826, 0.913, 0.689, 0.654, 0.393, 0];
    for (let i = 0; i < count; i++) {
      const theta = (tau * (i + 0.087 * rng())) / count,
        u = cos(theta), v = sin(theta);
      const height = 0.733 + 0.242 * rng() + (i % 2 ? -0.055 : 0.013);
      const width = 0.157 + 0.091 * rng();
      const base = (t, a = 0, b = 0, dy = 0) => {
        const r = a + 0.074 + t * width, side = b + 0.042 * sin(t * 4 + i);
        return [u * r - v * side, t * height + dy, v * r + u * side];
      };
      // Serrations vary the silhouette. The two halves curve down
      // away from the vein, with a narrow highlight on the midrib.
      function blade(form, h, turn, length, young) {
        const a = cos(turn), b = sin(turn);
        const bend = (0.18 + 0.29 * rng()) * length;
        const breadth = length * (0.262 + 0.059 * rng());
        const point = (j, d = 0, up = 0) => {
          const t = j / (teeth.length - 1);
          const r = length * t, across = breadth * teeth[j] * d;
          const y = t * length * (young ? 0.462 : 0.285) + bend * sin(pi * t);
          return base(h, a * r - b * across, b * r + a * across, y - abs(across) * 0.476 + up);
        };
        for (const d of both) {
          const side = (j) => point(j, d);
          for (let k = 0; k < teeth.length - 1; k++) {
            const pts = !k ? [point(k), side(k + 1), point(k + 1)] :
              k === teeth.length - 2 ? [point(k), side(k), point(k + 1)] :
              [point(k), side(k), side(k + 1), point(k + 1)];
            const fade = 0.632 + 0.058 * k + (d > 0 ? 0.124 : 0);
            form.face(young ? green : k > 6 ? pale : green, pts, undefined,
              [fade * 0.81, fade * 0.951, fade * 1.206, fade * 0.873]);
          }
          if (young) continue;
          for (const j of [1, 3, 5]) {
            form.face(pale, [point(j, 0, 0.002), point(j + 1, d * 0.842, 0.002),
              point(j, 0.135 * d, 0.0025)]);
          }
        }
        if (young) return;
        for (let j = 1; j < teeth.length; j++) {
          const k = j - 1, m = j;
          const p = (i, d) => {
            const [x, y, z] = point(i, 0, 0.0025);
            const w = (0.0036 - 0.00027 * i) * d;
            return [x - w * (u * b + v * a), y, z + w * (u * a - v * b)];
          };
          form.face(pale, [p(k, -1), p(k, 1), p(m, 1), p(m, -1)]);
        }
      }
      const nodes = [0.073, 0.235, 0.332, 0.426, 0.564, 0.728, 0.87, 0.969];
      plant.sweep(green, nodes.map((t) => [...base(t), 0.016 - 0.009 * t]), 5);
      for (let j = 1; j < 5; j++) {
        const side = j % 2 ? 1 : -1;
        blade(plant, nodes[j], side * (0.453 + rng() * 0.489), 0.243 + 0.049 * rng() - j * 0.016, false);
      }
      // Low shoots and the clipped stems persist after a harvest.
      const low = (t) => base(t, t * 0.475, 0.012);
      f.sweep(ivy, [[...base(0), 0.021], [...low(0.17), 0.016], [...low(0.217), 0.01]], 4);
      f.sweep(green, [[...base(0.034), 0.024], [...base(0.162), 0.016]], 4);
      blade(f, 0.164, -0.227, 0.231, true);
      // Whorls taper upward. The pale lip curls back over a violet
      // throat and the pollen sits inside the last cup.
      for (let k = 0; k < 3; k++) {
        const t = 0.728 + 0.113 * k;
        const span = 0.086 - k * 0.014;
        const petal = (j, r, y) => {
          const angle = tau * j / 5 + k * 0.605 + i;
          return base(t, r * span * cos(angle), r * span * sin(angle), y * span);
        };
        for (let j = 0; j < 5; j++) {
          const root = petal(j, 0.06, -0.251), lip = petal(j, 1, 0.847 + 0.181 * sin(j + i));
          const fold = petal(j, 0.607, 0.47);
          for (const d of both) {
            const edge = petal(j + d * 0.357, 0.855, 0.627);
            plant.face(colors[k], [root, edge, lip, fold], undefined, [0.312, 1.15, 1.74, 0.706]);
            plant.face(colors[k], [root, petal(j + d * 0.256, 0.513, 0.044), edge], undefined,
              [0.289, 0.837, 1.027]);
          }
        }
        plant.rock(k === 2 ? honey : 0xffbe82, ...base(t, 0, 0, 0.034), 0.034, 0.044, 0.033);
      }
    }
    plant.glow(0, 0.681, 0, 0x72fdb1, 1.226, 0.171);
  }
  function ore(f, crystals, rng, patch) {
    const shade = [tile(3, 0x77372b), tile(2, 0xb96535), tile(3, 0x553547)];
    const fire = [alloy(0xff7332), alloy(0xffab54), alloy(0xf48542)];
    const colors = [alloy(0x962b1d), copper, alloy(0xce4533), alloy(0x642333), alloy(0xf18835)];
    const shards = 6 + patch;
    // Every column has its own cleavage plane. Lines of inclusions
    // and fine growth bands lie on that particular plane, so none
    // can be left hanging when a different outcrop is struck.
    function shard(x, z, h, r, lean, angle, index) {
      const phase = rng() * 1.2, n = 5 + (index % 2);
      const u = lean * sin(angle), v = lean * cos(angle);
      const point = (t, j, w) => {
        const a = phase + j * tau / n;
        return [x + u * t + r * w * sin(a), 0.113 + t * h, z + v * t + r * w * cos(a)];
      };
      const shoulder = (j) => 0.708 + 0.091 * cos(j * tau / n + phase);
      const edge = (t, j, delta = 0) => point(t, j, 1.037 - t * 0.142 + delta);
      const crown = (j) => edge(shoulder(j), j);
      const chip = patch === 1 && index % 3 === 0 ? 0.576 : 0.218;
      const top = (j) => point(0.954 + 0.043 * sin(j * tau / n), j, chip);
      for (let j = 0; j < n; j++) {
        const next = j + 1, a = crown(j), b = crown(next);
        const tint = colors[(j + index + patch) % colors.length];
        const peak = (j + index) % 2 ? fire[patch] : brass;
        crystals.face(tint, [edge(0, j), edge(0, next), b, a], undefined, [0.184, 0.278, 0.789, 1.231]);
        crystals.face(peak, [a, b, top(next)], undefined, [0.937, 0.544, 1.486]);
        crystals.face(tint, [a, top(next), top(j)], undefined, [0.803, 1.251, 1.718]);
        crystals.face(fire[patch], [top(j), top(next), point(1.003, 0, 0)], undefined, [0.73, 1.032, 1.237]);
        // Interpolate across a flat facet rather than around a circle.
        const flank = (t, b, bias = 0.013) => {
          const near = edge(t, j, bias), far = edge(t, next, bias);
          return near.map((p, i) => p + b * (far[i] - p));
        };
        const h0 = shoulder(j);
        crystals.face(peak, [flank(0.052, 0), flank(0.356, 0.068), flank(h0, 0)]);
        const vein = 0.4 + 0.111 * sin(4.61 * index + j * 0.22);
        crystals.face(copper, [flank(vein, 0.046), flank(vein - 0.039, 1), flank(vein + 0.022, 0.126)]);
        if (j % 2 === 0) {
          crystals.face(fire[patch], [flank(vein + 0.048, 0.127), flank(vein + 0.012, 0.991),
            flank(vein + 0.024, 0.55)]);
          const fork = flank(0.42, 0.327, 0.02);
          crystals.face(ember, [flank(0.109, 0.669), flank(0.247, 0.409), fork]);
          crystals.face(fire[patch], [fork, flank(0.412, 0.436), flank(min(h0, 0.63), 0.117)]);
          crystals.face(fire[patch], [flank(0.286, 0.466), flank(0.301, 0.455), flank(0.398, 0.743)]);
        }
      }
    }
    for (let i = 0; i < shards; i++) {
      const t = (i + 0.186 * rng()) * tau / shards;
      const u = sin(t), v = cos(t), x = 0.229 * u, z = 0.229 * v;
      const h = 0.418 + 0.386 * rng(), k = 0.084 + 0.052 * rng();
      shard(x, z, h, k, 0.099 + 0.119 * rng(), t, i);
      // The iron-stained foot is permanent. Dark plates, reddish
      // remnants and split seams identify an exhausted vein at dusk.
      f.rock(blackrock, x, 0.139, z, 0.392, 0.366, 0.403, t, -t, u * 0.342);
      f.rock(shade[(i + 2) % 3], x * 1.243, 0.164, z * 1.243, 0.287, 0.16, 0.246, v * 0.523, t, -u * 0.532);
      for (let j = 0; j < 3; j++) {
        const a = t + j * 0.418;
        const r = 0.25 + rng() * 0.136;
        f.rock(shade[j], r * sin(a), 0.244 - j * 0.03, r * cos(a), 0.073, 0.116, 0.094,
          0.192 * j, a, -u * 0.172);
      }
      if (i % 2) shard(1.693 * x, 1.693 * z, 0.198 + rng() * 0.176, 0.052, 0.079, t, i + 1);
    }
    shard(0, 0, [0.913, 0.846, 0.953][patch], 0.164, 0.117, 0.56 + patch * 1.947, 0);
    f.rock(blackrock, 0, 0.145, 0, 0.512, 0.378, 0.47);
    crystals.glow(0, 0.579, 0, 0xfb641f, 1.313, 0.252);
  }
  function shell(f, harvest, _rng, patch) {
    const n = 32 + patch * 4;
    const base = [0x437a88, 0x586998, 0x66877e][patch];
    const crown = tile(1, [0xffcd9f, 0xffc9c1, 0xffddba][patch], 1.61);
    const pool = tile(1, [0xa8dce4, 0xc8c0e3, 0xc4e4d4][patch], 1.622);
    const cold = tile(1, base, 1.37), lip = tile(1, 0xffefd7, 1.51);
    // The two valves grow out of one hinge. Each rib deepens as it
    // approaches the scalloped lip. Pigment follows the growth rings.
    const ages = [0, 0.159, 0.366, 0.577, 0.611, 0.791, 0.845, 0.951, 1];
    for (const d of both) {
      const p = (i, k, b = 0) => {
        const u = ages[k], t = (i / n - 0.5) * (1.914 + 0.057 * patch);
        const crest = cos(i * pi / 2);
        const r = u * (0.584 + u * (0.014 * crest + 0.007 * sin(t * 6)));
        const ridge = u * crest, fold = sin(pi * u);
        const length = cos(t) * r;
        const top = d === 1;
        return [sin(t) * r,
          0.197 + (top ? length * 0.927 + 0.014 * ridge : u * u * 0.065 - 0.043 * fold + 0.012 * ridge - b),
          -0.206 + (top ? length * (0.124 + 0.052 * patch) - 0.066 * fold + 0.016 * ridge - b : length)];
      };
      for (let i = 0; i < n; i++) {
        const bright = i % 4 === 0 || i % 4 === 3;
        const bands = [cold, cold, bright ? pool : cold, crown, pool, bright ? lip : crown, pool, crown];
        const a = bright ? 1.116 : 0.712, b = bright ? 0.914 : 1.023;
        f.face(cold, [p(i, 0), p(i, 1), p(i + 1, 1)], undefined, [0.336, 0.629, 0.671]);
        for (let k = 1; k < bands.length; k++) {
          const near = 0.651 + ages[k] * 0.417;
          f.face(bands[k], [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)],
            undefined, [a * near, a * 1.21, b * 1.16, b * near]);
        }
        const end = ages.length - 1;
        f.face(lip, [p(i, end), p(i, end, 0.018), p(i + 1, end, 0.018), p(i + 1, end)],
          undefined, [1.037, 0.68, 0.66, 1.073]);
        if (i % 4 === 0) {
          f.rock(lip, ...p(i, 6), 0.023, 0.024, 0.022);
          f.rock(crown, ...p(i, 4), 0.016, 0.016, 0.016);
        }
      }
    }
    // The hollow of the mantle survives the pearl. Keep the moving
    // bead seated in its soft ring even at the high point of the tide.
    const x = (patch - 1) * 0.03, z = 0.093, r = [0.17, 0.176, 0.164][patch];
    f.turn(pool, x, 0, z, [[0.143, 0.128], [0.203, 0.164], [0.224, 0.145], [0.213, 0.108],
      [0.201, 0.029], [0.202, 0.001]], 0.939, 18);
    f.hoop(crown, x, 0.214, z, 0.139, 0.012, pi / 2);
    f.rod(cold, 0, 0.191, -0.206, 0.082, 0.324, 0.082, 0, 0, pi / 2);
    for (const d of both) {
      const xx = d * 0.153;
      f.rock(cold, xx, 0.205, -0.209, 0.228, 0.109, 0.152, 0, d * 0.151, 0.028);
      f.rock(crown, xx, 0.235, -0.207, 0.165, 0.067, 0.129, 0, 0, d * 0.063);
    }
    const nacre = alloy([0xc2ecea, 0xf1dacf, 0xd6d4f8][patch]);
    const y = 0.193 + r;
    const around = 22, levels = 13;
    const normal = (i, k) => {
      const a = i * tau / around, b = pi * (k / levels - 0.5);
      return [sin(a) * cos(b), sin(b), cos(a) * cos(b)];
    };
    const point = ([a, b, c]) => [x + r * a, y + r * b, z + r * c];
    const light = ([a, b, c]) => 0.715 + 0.401 * b + 0.047 * c - 0.083 * a;
    for (let i = 0; i < around; i++) {
      for (let k = 0; k < levels; k++) {
        const ns = [normal(i, k), normal(i + 1, k), normal(i + 1, k + 1), normal(i, k + 1)];
        if (!k) ns.shift();
        else if (k === levels - 1) ns.pop();
        harvest.face(nacre, ns.map(point), undefined, ns.map(light), ns);
      }
    }
    // Two small flecks are flush with the curved surface.
    harvest.rock(pearl, ...point(normal(-1.91, 9.031)), 0.032, 0.017, 0.027, 0.124, 0.442, 0.433);
    harvest.rock(pearl, ...point(normal(-1.347, 9.508)), 0.013, 0.012, 0.012);
    harvest.glow(x, y, z, [0x76edff, 0x94e4ff, 0x90fff1][patch], 1.038, 0.343);
  }
  function herb(a, f) {
    const seed = random(3411 + a.site.id), ready = new Work();
    const q = a.site.zone, patch = a.site.id % 3;
    const stone = [tile(4, 0x74614f), cliff, slate][q];
    const fine = [tile(1, 0x567645), blackrock, tile(2, 0xa08882)][q];
    // Damp soil, cooled clinker and a shingle bed stay in the world.
    f.rock(stone, 0, 0.021, 0, 0.684, 0.281, 0.657);
    for (let j = 0; j < 9; j++) {
      const t = (j + 0.236 * seed()) * tau / 9, u = sin(t), v = cos(t);
      const r = 0.268 + 0.027 * seed();
      const y = (q === 2 ? 0.051 : 0.074) + 0.034 * seed();
      f.rock(j % 3 ? stone : fine, r * u, y, r * v, 0.296, q === 2 ? 0.15 : 0.203, 0.327, 0.177, t, v * 0.243);
      f.rock(fine, 0.402 * u, 0.054, 0.402 * v, 0.122, 0.115, 0.183, 0.393, t, 0.183);
      if (q === 0) {
        for (const d of both) {
          const x = 0.359 * u, z = 0.359 * v;
          f.face(ivy, [[x + 0.021 * v, 0.083, z - 0.021 * u], [x - 0.021 * v, 0.073, z + 0.021 * u],
            [x + 0.117 * u + 0.064 * v * d, 0.185 + seed() * 0.151, z + 0.117 * v - 0.064 * u * d]],
            undefined, [0.431, 0.411, 1.627]);
        }
      }
    }
    [mint, ore, shell][q](f, ready, seed, patch);
    const harvest = bearing(a, ready, "Harvest", 0, 0, 0, (o, t) => {
      o.visible = !a.taken;
      if (q === 0) o.rotation.z = 0.071 * sin(t * 2.338);
      if (q === 2) o.position.y = 0.005 * sin(t * 2.741);
    });
    if (q === 2) {
      // The pearl is smaller than a handful of outdoor shadow texels.
      // Keep the sky reflection smooth, while casting onto the valve.
      for (const part of harvest.children) if (part.isMesh) part.receiveShadow = false;
    }
  }

  // Do not shorten the camera to cope with an obstruction. Cut a soft
  // silhouette through the actual vertices in front of the player, even
  // when they step behind two sites. A perspective lens inside a tower
  // also needs the entire near section clear. All uniforms and shader
  // hooks belong to this excursion only, never to the shared town kit.
  const cuts = `
    #include <clipping_planes_fragment>
    if(pole.w>=0. && (vReach.y-siteFloor)>.17) {
      vec3 p=vReach-rider;
      float ahead=dot(p,pole.xyz);
      if(ahead>-.26) {
        float cone=ahead*pole.w;
        if(cone>.485 && (vReach.y-siteFloor)>.29) discard;
        vec3 error=p-pole.xyz*ahead;
        // Cut up to the eaves on the camera side in an overhead view.
        // A circular hole would leave unsupported flags floating above.
        if(pole.w==0.) {
          float lift=max(0.,error.y)*smoothstep(.25,1.6,dot(p.xz,pole.xz));
          error-=(vec3(0.,1.,0.)-pole.xyz*pole.y)*(.86*lift/max(.001,1.-pole.y*pole.y));
        }
        error.y*=.67;
        float radius=1.014+.533*smoothstep(.31,3.2,ahead)+
          2.1*smoothstep(.018,.43,cone);
        float rim=smoothstep(radius-.178,radius+.248,length(error));
        float weight=smoothstep(.17,.286,(vReach.y-siteFloor))*smoothstep(-.24,.155,ahead);
        float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(mix(1.,rim,weight)<=dither) discard;
      }
    }`;
  // Walk-through props can overlap the boots or pack. Ease their silhouette
  // through a narrow sleeve around the rider, including below the aim line.
  function shutter(group, own, walkThrough = false) {
    const sleeve = walkThrough
      ? `
        vec3 offsetToHero=vReach-rider;
        if(pole.w>=0. && (vReach.y-siteFloor)>.092 && dot(offsetToHero.xz,offsetToHero.xz)<.74) {
          float edge=smoothstep(.59,.85,length(offsetToHero.xz));
          float cover=smoothstep(.092,.175,(vReach.y-siteFloor))*(1.-edge);
          float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(cover>noise) discard;
        }`
      : "";
    const ground = { value: 0 };
    const origin = new T.Vector3();
    const axis = new T.Vector4();
    const aim = new T.Vector3();
    const local = new Map();
    group.traverse((m) => {
      if (!m.isMesh || m.userData.ownShutter || m.userData.floorContact || m.userData.solidGround) return;
      m.userData.ownShutter = true;
      const src = m.material;
      let material = local.get(src);
      if (!material) {
        // The weathered kit and embroidered banner are already private.
        // In particular, the banner owns one disposable CanvasTexture.
        const privateMaterial = own.has(src) || m.name === "Hunt cloth";
        material = privateMaterial ? src : src.clone();
        if (!privateMaterial) material.userData.sharedMap = true;
        const compile = src.onBeforeCompile.bind(src);
        const key = (walkThrough ? "camp/" : "waystone/") + src.customProgramCacheKey();
        material.customProgramCacheKey = () => key;
        material.onBeforeCompile = (shader, renderer) => {
          compile(shader, renderer);
          shader.uniforms.rider = { value: origin };
          shader.uniforms.pole = { value: axis };
          shader.uniforms.siteFloor = ground;
          shader.vertexShader =
            "varying vec3 vReach;\n" +
            shader.vertexShader.replace(
              "#include <project_vertex>",
              "#include <project_vertex>\nvReach=(modelMatrix*vec4(transformed,1.)).xyz;",
            );
          shader.fragmentShader =
            "varying vec3 vReach;uniform vec3 rider;uniform vec4 pole;uniform float siteFloor;\n" +
            shader.fragmentShader.replace("#include <clipping_planes_fragment>", cuts + sleeve);
        };
        local.set(src, material);
      }
      m.material = material;
    });
    const point = new T.Vector3();
    function clear(sprite, height = 0) {
      if (!sprite.parent.visible) return;
      if (sprite.material.opacity < 0.002) {
        sprite.visible = false;
        return;
      }
      if (axis.w < 0) {
        sprite.visible = true;
        return;
      }
      sprite.getWorldPosition(point).sub(origin);
      point.y += height;
      const h = point.dot(aim);
      const near = h * axis.w;
      if (point.lengthSq() > 38 * 38) {
        sprite.visible = false;
        return;
      }
      if (walkThrough && point.x * point.x + point.z * point.z < 0.95) {
        sprite.visible = false;
        return;
      }
      if (h < -0.26) {
        sprite.visible = true;
        return;
      }
      const { smoothstep } = T.MathUtils;
      const lift = axis.w ? 0 : smoothstep(point.x * aim.x + point.z * aim.z, 0.25, 1.6);
      point.addScaledVector(aim, -h);
      const rise = (0.86 * max(0, point.y) * lift) / max(0.001, 1 - aim.y * aim.y);
      point.addScaledVector(aim, aim.y * rise);
      point.y = (point.y - rise) * 0.67;
      const rim = 1.21 + 0.533 * smoothstep(h, 0.31, 3.2) + 2.1 * smoothstep(near, 0.018, 0.43);
      sprite.visible = near < 0.485 && point.lengthSq() > rim * rim;
    }
    function update(camera, h, ride, altitude = 0) {
      // A preview with no visible hero has no view to clear. Keep the
      // material and geometry in place while the player orbits the model.
      if (!h) {
        axis.set(0, 0, 0, -1);
        return;
      }
      origin.set(h.x, 1.094 + 0.283 * (ride?.mix || 0), h.z);
      let inverse = 0;
      if (camera.isPerspectiveCamera) {
        aim.copy(camera.position).sub(origin);
        inverse = 1 / max(0.01, aim.length());
        aim.normalize();
      } else camera.getWorldDirection(aim).negate();
      axis.set(aim.x, aim.y, aim.z, inverse);
      ground.value = altitude;
      origin.y += altitude;
    }
    return { clear, update };
  }

  const artisans = { harbor, inn, ruin, cape, roost, watch, cache, cairn, herb };
  const sceneData = new WeakMap();
  function build(view) {
    const group = new T.Group(),
      own = new Set();
    group.name = "Reach landmarks";
    const s = view.game.s;
    const models = FrostReach.sites.map((site) => {
      const root = new T.Group();
      const a = {
        root,
        site,
        s,
        parts: [],
        sprites: [],
        done: FrostReach.done(s, site.id),
        taken: FrostReach.taken(view.game, site.id),
      };
      root.name = site.name;
      root.position.set(site.x, 0, site.z);
      root.rotation.y = site.angle;
      root.userData.site = site.id;
      const f = new Work();
      artisans[site.kind](a, f);
      const aged = Art.patina && site.r >= 2.2;
      const source = aged ? new Set(f.parts.keys()) : null;
      const masonry = aged ? Art.patina.bake(f, true) : f.bake();
      if (aged)
        for (const m of masonry.children) {
          if (m.isMesh && !source.has(m.material)) own.add(m.material);
        }
      root.add(masonry);
      const shadow = Art.shadow(site.r * 2.894, site.r * 2.711, 0.772);
      shadow.userData.solidGround = true;
      root.add(shadow);
      root.traverse((o) => {
        if (o.isSprite) a.sprites.push(o);
        else if (o.isMesh) {
          o.updateMatrix();
          o.matrixAutoUpdate = false;
        }
      });
      root.updateMatrix();
      root.matrixAutoUpdate = false;
      group.add(root);
      const height = site.kind === "cape" ? 13.61 : site.r > 3 ? 9.41 : site.r > 1 ? 5.94 : 1.89;
      a.bounds = new T.Sphere(
        new T.Vector3(site.x, height * 0.5, site.z),
        hypot(height * 0.5, site.r) + 0.56,
      );
      return a;
    });
    const shuttered = shutter(group, own);
    sceneData.set(group, { models, shuttered, frustum: new T.Frustum(), projection: new T.Matrix4() });
    step(view, group, 0);
    return group;
  }
  const exposed = new Set(["harbor", "inn", "ruin", "cape", "roost", "watch"]);
  function step(view, group, dt) {
    const { models, shuttered, frustum, projection } = sceneData.get(group);
    const { camera, game: g } = view;
    const s = g.s, h = g.range?.scout || g.h;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const altitude = view.rangeGround?.userData.highlands?.altitude;
    // A landscape can be taken without any party or with the knight
    // standing before the building. Keep the entire building in both.
    const landscape = view.frozen?.outlook;
    shuttered.update(camera, g.range?.scout || landscape ? null : h, g.range?.ride, altitude?.(h.x,h.z));
    const fogRange = view.scene?.fog?.far ?? 68;
    const distance = camera.isPerspectiveCamera ? min(124, fogRange + 14) : 42;
    for (const a of models) {
      const { site, root } = a;
      const d2 = (h.x - site.x) ** 2 + (h.z - site.z) ** 2;
      // A building just outside the frustum can still throw a shadow
      // across the road. Keep at least its entire height in reserve.
      const reach = site.r + distance;
      const skirt = site.r >= 3 ? 19 : site.r >= 1 ? 14 : 9;
      if (altitude) {
        a.centre ??= a.bounds.center.y;
        a.bounds.center.y = a.centre + Art.hills.offset(view, site);
      }
      root.visible = d2 < reach * reach && (d2 < skirt * skirt || frustum.intersectsSphere(a.bounds));
      if (!root.visible) continue;
      a.done = FrostReach.done(s, site.id);
      a.taken = FrostReach.taken(g, site.id);
      a.emit = view.feedback !== 0 && d2 < 35 * 35;
      if (exposed.has(site.kind))
        a.air = FrostFlagstaffArt.breeze(view, site.angle, a.local ??= {});
      const time = (view.feedback === 0 ? 0 : g.time) + site.id * 1.39;
      for (const run of a.parts) run(time, dt);
      for (const lamp of a.sprites) shuttered.clear(lamp, altitude?.(site.x,site.z));
    }
  }
  // The portable camp follows the same material, flame and camera rules.
  return { build, step, Work, lamp, fire, shutter };
})();
