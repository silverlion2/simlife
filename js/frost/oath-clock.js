"use strict";
// One turn of the barrel drives the scene above the chapter ring. The
// setting wheels can slip the hands independently of the going train.
Art.oathClock = (() => {
  const { T, Form, pi, tau, alloy, chased, glaze, lit, tile } = Art;
  const { sin, cos, abs, min, max, sqrt } = Math;
  const { mount, leaf } = Art.craft;
  const period = 12, faceY = -0.169, pitch = 0.0064;
  const sides = [-1, 1];
  const gold = alloy(0xd49b4b), sun = alloy(0xffda82), copper = alloy(0x9b5831);
  const antique = chased(0xaf7b40), iron = alloy(0x282631), dusk = alloy(0x493126);
  const silver = alloy(0xdce5db), ivory = 0xffebc3, deep = 0x171527;
  const walnut = tile(0, 0x773d26), root = tile(0, 0x432123), cherry = tile(0, 0xa35630);
  // Recess, high-fire enamel, light enamel, bright point.
  const stones = [
    [0x102932, 0x176660, 0x52c7a1, 0xeaffbe],
    [0x202944, 0x2d6087, 0x8abfe3, 0xfff4cb],
    [0x391b24, 0x942e22, 0xeb7a31, 0xffdb71],
    [0x0c283b, 0x175676, 0x54c7d3, 0xffc854],
    [0x0c303d, 0x116e7c, 0x38bcc1, 0xffd87e],
    [0x281b38, 0x613676, 0xaa71be, 0xffb188],
  ];
  const row = (n, fn) => Array.from({ length: n }, (_, j) => fn(j));
  const polar = (x, y, t, r) => [x + r * cos(t), y + r * sin(t)];
  const flip = (pts, side) => pts.map(([x, y]) => [x * side, y]);
  const reflect = pts => [...pts, ...flip(pts, -1).reverse()];
  const bezier = (a, b, c, n) => row(n + 1, j => {
    const t = j / n, k = 1 - t;
    return a.map((x, i) => x * k * k + b[i] * 2 * k * t + c[i] * t * t);
  });
  function part(parent, form, name, x = 0, y = 0, z = 0) {
    const node = mount(parent, form, x, y, z);
    node.name = name;
    return node;
  }
  // A solid die with a return on the unseen side. Triangulate the two
  // planes independently of the edge strip, including concave profiles.
  function relief(f, paint, path, back, front, lip = 0.055, side = paint) {
    const poly = path.map(([x, y]) => new T.Vector2(x, y));
    if (T.ShapeUtils.isClockWise(poly)) poly.reverse();
    const triangles = T.ShapeUtils.triangulateShape(poly, []);
    const n = poly.length;
    const center = poly.reduce((q, a) => q.add(a), new T.Vector2()).multiplyScalar(1 / n);
    const z = front - min((front - back) * 0.39, lip * 0.179);
    const rear = poly.map(q => [q.x, q.y, back]);
    const shoulder = poly.map(q => [q.x, q.y, z]);
    const top = poly.map(q => [q.x + (center.x - q.x) * lip, q.y + (center.y - q.y) * lip, front]);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      f.face(side, [rear[k], rear[j], shoulder[j], shoulder[k]], undefined, [0.49, 0.49, 0.813, 0.813]);
      if (lip)
        f.face(paint, [shoulder[k], shoulder[j], top[j], top[k]], undefined, [0.817, 0.817, 1.16, 1.16]);
    }
    const normal = new T.Vector3(0, 0, 1), vertex = new T.Vector3();
    const b = f.start(paint), first = b.p.length / 3;
    for (const p of top) f.vertex(b, vertex.fromArray(p), normal, 0.5 + p[0] * 0.72, 0.5 + p[1] * 0.72);
    normal.z = -1;
    for (const p of rear) f.vertex(b, vertex.fromArray(p), normal, 0.5 + p[0] * 0.72, 0.5 + p[1] * 0.72, 0.824);
    for (const [a, c, d] of triangles)
      b.idx.push(first + a, first + c, first + d, first + d + n, first + c + n, first + a + n);
  }
  function line(f, paint, path, z, radius, count = 6) {
    f.sweep(paint, path.map(([x, y]) => [x, y, z, radius]), count);
  }
  function rim(f, paint, path, z, radius, scale = 1) {
    const outline = path.map(([x, y]) => [x * scale, y * scale]);
    line(f, paint, [...outline, outline[0]], z, radius);
  }
  // Profiles run along the shaft from the wall towards the visitor.
  function disc(f, paint, x, y, z, r, thick, n = 18) {
    const b = min(thick * 0.3, r * 0.106);
    f.turn(paint, x, y, z, [[0, 0], [0, r - b], [b, r], [thick - b, r],
      [thick, r - b], [thick, 0]], 1, n, pi / 2);
  }
  function screw(f, x, y, z, r = 0.012) {
    disc(f, gold, x, y, z - 0.003, r, 0.008, 10);
    f.box(iron, x, y, z + 0.005, r * 1.31, 0.002, 0.001, 0, 0, x * 8.2 + y * 6.23);
  }
  function star(f, x, y, z, radius, stone = sun, n = 4) {
    const span = row(n * 2, j => polar(x, y, pi / 2 + j * pi / n, radius * (j % 2 ? 0.308 : 1)));
    for (let k = 0; k < n * 2; k++) {
      const a = span[k], b = span[(k + 1) % (n * 2)];
      f.face(k % 2 ? stone : gold, [[...a, z], [...b, z], [x, y, z + radius * 0.32]]);
    }
  }
  // Equal circular pitch on every wheel. The spaces at the root are
  // wider than the tips, leaving backlash even on the twelve-tooth pinions.
  function wheel(teeth) {
    const f = new Form(), r = pitch * teeth, bore = r - 0.028;
    const paint = teeth === 16 ? copper : gold;
    const outer = [];
    for (let j = 0; j < teeth; j++)
      for (const k of [-0.329, -0.148, 0.148, 0.329]) {
        const a = tau * (j + k) / teeth;
        const edge = r + (abs(k) < 0.2 ? 0.009 : -0.0115);
        outer.push([a, edge]);
      }
    for (let j = 0; j < outer.length; j++) {
      const point = ([a, rad], z, off) => [...polar(0, 0, a, off === null ? bore : rad - off), z];
      const a = outer[j], b = outer[(j + 1) % outer.length];
      const section = (z, off, y, end, mat, lo, hi) =>
        f.face(mat, [point(a, z, off), point(b, z, off), point(b, y, end), point(a, y, end)],
          undefined, [lo, lo, hi, hi]);
      section(0, null, 0, 0, dusk, 0.61, 0.72);
      section(0, 0, 0.018, 0, copper, 0.48, 0.84);
      section(0.018, 0, 0.022, 0.003, sun, 0.79, 1.16);
      section(0.022, 0.003, 0.022, null, paint, 0.99, 0.84);
      section(0.022, null, 0, null, antique, 0.92, 0.54);
    }
    const large = teeth === 48;
    const bars = large ? 8 : teeth === 16 ? 6 : 4;
    for (let k = 0; k < bars; k++) {
      const a = k * tau / bars;
      const arm = (n, h) => [...polar(0, 0, a, n), h];
      f.beam(large ? dusk : paint, arm(0.008, 0.011), arm(bore + 0.004, 0.011), large ? 0.023 : 0.013, 0.013);
      if (large) continue;
      f.beam(sun, arm(0.019, 0.019), arm(bore - 0.003, 0.019), 0.0039);
      f.rock(silver, ...arm(bore + 0.0086, 0.023), 0.0073, 0.0073, 0.004);
    }
    if (!large) {
      f.hoop(sun, 0, 0, 0.022, bore, 0.0027, 0, 0, 0, teeth * 2);
      disc(f, antique, 0, 0, 0.001, 0.026, 0.023, 16);
      disc(f, dusk, 0, 0, 0.024, 0.02, 0.004, 12);
      f.rock(sun, 0.017, 0, 0.029, 0.007, 0.007, 0.003);
    } else disc(f, copper, 0, 0, 0, 0.042, 0.021, 20);
    return f;
  }
  function train(k) {
    const { moving, frame, shade, gem } = k;
    const wheels = [];
    function gear(n, x, y, rate, offset) {
      const axle = part(moving, wheel(n), "wheel-" + n, x, y, 0.127);
      wheels.push({ axle, rate, offset });
      if (n === 48) return;
      disc(frame, iron, x, y, 0.075, n * pitch + 0.015, 0.024, 32);
      disc(frame, shade, x, y, 0.099, n * pitch - 0.005, 0.008, 32);
      disc(frame, antique, x, y, 0.103, 0.023, 0.021, 16);
      disc(frame, gold, x, y, 0.119, 0.014, 0.045, 16);
      disc(frame, copper, x, y, 0.157, 0.017, 0.012, 12);
      frame.rock(gem, x, y, 0.168, 0.022, 0.022, 0.013);
      for (let j = 0; j < 8; j++) {
        const a = tau * (j + 0.5) / 8;
        frame.beam(copper, [...polar(x, y, a, 0.019), 0.11],
          [...polar(x, y, a, n * pitch - 0.022), 0.11], 0.004);
      }
    }
    gear(48, 0, faceY, -1, 0);
    for (const d of sides) {
      const x = d * pitch * 64;
      gear(16, x, faceY, 3, pi / 16);
      for (const side of sides) gear(12, x, faceY + side * pitch * 28, -4, 0);
    }
    return a => {
      for (const w of wheels) w.axle.rotation.z = a * w.rate + w.offset;
    };
  }
  function pendulum(k) {
    const f = new Form();
    const shaft = -0.334, span = 0.235;
    f.box(antique, 0, -span / 2, 0, 0.024, span, 0.012);
    for (const d of sides) f.box(sun, 0.011 * d, -span / 2, 0.005, 0.003, span, 0.006);
    disc(f, antique, 0, -span, -0.012, 0.054, 0.023, 24);
    disc(f, k.gem, 0, -span, 0.011, 0.045, 0.006, 24);
    f.hoop(sun, 0, -span, 0.015, 0.044, 0.003, 0, 0, 0, 24);
    star(f, 0, -span, 0.017, 0.038, silver, 8);
    const bob = part(k.moving, f, "pendulum", 0, shaft, 0.107);
    return a => { bob.rotation.z = 0.337 * cos(6 * a); };
  }
  // Stroke-cut ivory figures stay upright around the dial. No font atlas
  // or text sprites are needed, including on the small fireplace copy.
  const figures = [
    [[0.5, 0], [0.9, 0.17], [1, 0.5], [0.9, 0.83], [0.5, 1], [0.1, 0.83], [0, 0.5], [0.1, 0.17], [0.5, 0]],
    [[0, 0.76], [0.56, 1], [0.56, 0]],
    [[0, 0.78], [0.23, 0.986], [0.738, 0.986], [1, 0.79], [0.911, 0.53], [0, 0], [1, 0]],
    [[0, 0.932], [0.44, 1], [0.852, 0.921], [0.937, 0.72], [0.43, 0.526], [0.914, 0.437],
      [1, 0.195], [0.708, 0.011], [0.271, 0], [0, 0.139]],
    [[0.785, 0], [0.785, 1], [0, 0.343], [1.043, 0.343]],
    [[1, 1], [0.122, 1], [0.079, 0.561], [0.676, 0.603], [1, 0.433], [0.923, 0.151],
      [0.615, 0], [0.12, 0.038], [0, 0.146]],
    [[0.881, 1], [0.358, 0.894], [0.046, 0.611], [0, 0.293], [0.181, 0.073],
      [0.561, 0], [0.945, 0.157], [1, 0.411], [0.633, 0.582], [0.1, 0.479]],
    [[0, 0.791], [0, 1], [1, 1], [0.24, 0]],
    [[0.479, 0.517], [0.098, 0.733], [0.164, 0.897], [0.45, 1], [0.809, 0.934],
      [0.924, 0.733], [0.512, 0.52], [0.012, 0.334], [0.081, 0.117], [0.476, 0],
      [0.923, 0.121], [0.963, 0.333], [0.478, 0.531]],
  ];
  function number(f, x, y, n) {
    const digits = String(n);
    for (let k = 0; k < digits.length; k++) {
      const digit = Number(digits[k]);
      const cx = x + (k + 0.5 - digits.length * 0.5) * 0.031;
      const mul = digit === 9 ? -1 : 1;
      const points = figures[digit === 9 ? 6 : digit].map(([u, v]) =>
        [cx + mul * 0.021 * (u - 0.5), y + mul * 0.037 * (v - 0.5)]);
      line(f, ivory, points, 0.204, 0.00376, 6);
      if (digit === 1) f.box(ivory, cx + 0.001, y - 0.018, 0.204, 0.021, 0.0052, 0.0054);
    }
  }
  function hand(k, long) {
    const f = new Form(), metal = long ? silver : alloy(0xffc554);
    const z = long ? 0.258 : 0.219;
    const path = reflect(long
      ? [[0.008, 0.189], [0.016, 0.172], [0.011, 0.153], [0.008, 0.042],
        [0.012, 0.027], [0.012, -0.033], [0.019, -0.052], [0.008, -0.072]]
      : [[0.004, 0.171], [0.045, 0.104], [0.019, 0.074], [0.014, 0.047],
        [0.024, 0.032], [0.017, -0.022], [0.011, -0.043]]);
    relief(f, iron, path.map(([x, y]) => [x + 0.004 * Math.sign(x), y * 1.034]), 0, 0.006);
    relief(f, metal, path, 0.005, 0.013, 0.073, long ? iron : copper);
    if (long) {

      // An open eye frames the chosen hour, including the two-digit
      // figures. On a coincident setting the gold barbs still show.
      f.box(0xcdffff, 0, 0.113, 0.014, 0.006, 0.147, 0.003);
      f.hoop(iron, 0, 0.224, 0.009, 0.0365, 0.0066, 0, 0, 0, 32);
      f.hoop(silver, 0, 0.224, 0.015, 0.0369, 0.0044, 0, 0, 0, 32);
      leaf(f, silver, 0xe1fcff, [0, 0.253, 0.018], [0, 0.273, 0.017], 0.0081);
      disc(f, iron, 0, -0.052, 0.013, 0.0117, 0.0041, 12);
      f.rock(k.spark, 0, -0.052, 0.017, 0.013, 0.013, 0.007);
    } else {
      leaf(f, gold, sun, [0, 0.051, 0.014], [0, 0.176, 0.014], 0.028);
      leaf(f, glaze(0xb53815), 0xff9627, [0, 0.076, 0.022], [0, 0.14, 0.023], 0.014);
      f.rock(lit(0xffb64f), 0, 0.107, 0.033, 0.012, 0.017, 0.009);
    }
    const arm = part(k.moving, f, long ? "minute" : "hour", 0, faceY, z);
    return arm;
  }
  function dial(k) {
    const { frame: f, gem, shade } = k, y = faceY;
    disc(f, dusk, 0, y, 0.151, 0.291, 0.018, 72);
    f.turn(antique, 0, y, 0.166, [[0, 0.288], [0.008, 0.296], [0.014, 0.296],
      [0.027, 0.286], [0.032, 0.282], [0.034, 0.275], [0.038, 0.272], [0.029, 0.267]], 1, 72, pi / 2);
    disc(f, shade, 0, y, 0.169, 0.275, 0.032, 72);
    for (const [r, size, m] of [[0.288, 0.005, gold], [0.271, 0.0043, sun],
      [0.19, 0.0043, gold], [0.179, 0.002, copper], [0.077, 0.0047, gold], [0.061, 0.0026, sun]])
      f.hoop(m, 0, y, 0.204, r, size, 0, 0, 0, 72);
    for (let j = 0; j < 60; j++) {
      const a = pi / 2 - tau * j / 60;
      const [x, z] = polar(0, y, a, 0.259);
      if (j % 5) {
        f.box(sun, x, z, 0.205, 0.0112, 0.0037, 0.006, 0, 0, a);
      } else {
        const mark = j % 15 ? 0.008 : 0.011;
        f.rock(j % 15 ? sun : ivory, x, z, 0.205, mark * 2, mark * 1.57, 0.012, 0, 0, a);
        number(f, ...polar(0, y, a, 0.224), j ? j / 5 : 12);
        const at = (d, r) => [...polar(0, y, a + d, r), 0.203];
        const tip = j % 15 ? 0.138 : 0.167;
        leaf(f, dusk, copper, at(0, 0.051), at(0, tip), 0.017);
        for (const d of sides) {
          const curl = bezier(at(0, 0.151), at(0.105 * d, 0.174), at(0.262 * d, 0.146), 8);
          f.sweep(copper, curl.map(q => [...q, 0.0021]), 5);
          leaf(f, k.hue, gem, at(0, 0.087), at(0.206 * d, 0.128), 0.0078);
        }
        f.rock(gem, ...at(pi / 12, 0.159), 0.011, 0.017, 0.008);
      }
    }
    disc(f, antique, 0, y, 0.201, 0.053, 0.01, 36);
    disc(f, gold, 0, y, 0.204, 0.013, 0.067, 20);
    disc(f, dusk, 0, y, 0.268, 0.032, 0.007, 24);
    disc(f, sun, 0, y, 0.275, 0.029, 0.006, 24);
    f.rock(gem, 0, y, 0.282, 0.045, 0.045, 0.028);
    const minute = hand(k, true), hour = hand(k, false);
    return (t, hands) => {
      minute.rotation.z = -(hands ? hands[0] : 2 + t) * pi / 6;
      hour.rotation.z = -(hands ? hands[1] : 10 + t / 12) * pi / 6;
    };
  }
  const crests = [
    [[0.028, 0.628], [0.118, 0.596], [0.256, 0.524], [0.316, 0.486], [0.415, 0.512], [0.459, 0.327]],
    [[0.048, 0.599], [0.19, 0.564], [0.309, 0.495], [0.43, 0.457], [0.601, 0.537], [0.546, 0.327]],
    [[0.064, 0.625], [0.307, 0.546], [0.382, 0.482], [0.497, 0.482], [0.497, 0.421], [0.455, 0.394]],
    [[0.056, 0.639], [0.154, 0.559], [0.283, 0.513], [0.387, 0.403], [0.454, 0.421], [0.457, 0.317]],
    [[0.037, 0.571], [0.208, 0.542], [0.371, 0.476], [0.405, 0.416], [0.441, 0.441], [0.411, 0.318]],
    [[0.021, 0.636], [0.147, 0.586], [0.281, 0.509], [0.373, 0.414], [0.501, 0.554], [0.478, 0.298]],
  ];
  function cabinet(k) {
    const { timber, frame: f, id, shade, hue, gem } = k;
    const edge = reflect([...crests[id],
      [0.472, 0.227], [0.547, 0.144], [0.593, 0.123], [0.599, 0.063],
      [0.576, 0.031], [0.588, -0.093], [0.615, -0.147], [0.615, -0.206],
      [0.577, -0.266], [0.565, -0.363], [0.597, -0.395], [0.591, -0.433],
      [0.465, -0.463], [0.357, -0.477], [0.273, -0.532], [0.193, -0.538],
      [0.126, -0.612], [0.061, -0.635],
    ]);
    const scaled = a => edge.map(([x, y]) => [a * x, a * y]);
    relief(timber, root, edge, 0.012, 0.053, 0.021);
    relief(timber, walnut, scaled(0.969), 0.051, 0.081, 0.028, cherry);
    rim(f, antique, edge, 0.052, 0.0067, 0.976);
    rim(f, copper, edge, 0.08, 0.0046, 0.94);
    // The back is visible on the rotating workbench. Twin battens sit
    // flush on the wall, with a recessed iron eye and a service hatch.
    for (const d of sides) {
      timber.box(root, d * 0.332, -0.017, 0.01, 0.043, 0.77, 0.02);
      for (const y of [-0.349, 0.33])
        f.box(antique, d * 0.332, y, 0.006, 0.046, 0.063, 0.01);
    }
    disc(f, iron, 0, 0.493, 0.005, 0.054, 0.01, 24);
    f.hoop(copper, 0, 0.495, 0.005, 0.029, 0.0034);
    disc(f, deep, 0, 0.495, 0.002, 0.014, 0.005, 16);
    disc(timber, walnut, 0, faceY, 0.006, 0.249, 0.019, 48);
    f.hoop(copper, 0, faceY, 0.005, 0.227, 0.0038, 0, 0, 0, 48);
    for (let j = 0; j < 8; j++) {
      const [x, y] = polar(0, faceY, j * tau / 8, 0.206);
      disc(f, gold, x, y, 0.002, 0.0097, 0.009, 10);
    }
    for (const d of sides) {
      f.box(antique, d * 0.069, faceY, 0.005, 0.108, 0.017, 0.008);
      disc(f, gold, d * 0.105, faceY, 0.002, 0.024, 0.009);
    }
    // The rear access plate has a flush key and engraved spokes. Their
    // heads are shallower than the two battens that touch the wall.
    f.hoop(antique, 0, faceY, 0.0045, 0.177, 0.0022, 0, 0, 0, 40);
    f.hoop(gold, 0, faceY, 0.0037, 0.148, 0.0025, 0, 0, 0, 40);
    for (let j = 0; j < 16; j++) {
      const t = j * pi / 8;
      const mark = (a, r) => [...polar(0, faceY, a, r), 0.004];
      for (const side of sides) f.beam(j % 2 ? copper : gold,
        mark(t + side * pi / 16, 0.149), mark(t, 0.177), 0.0032);
    }
    for (const d of sides) {
      for (const y of [-0.349, 0.33]) {
        f.box(copper, d * 0.285, y, 0.009, 0.047, 0.033, 0.011);
        disc(f, gold, d * 0.279, y, 0.001, 0.0087, 0.006, 10);
      }
      const scroll = bezier([0.02, 0.232], [0.143, 0.391], [0.231, 0.331], 16);
      line(f, copper, flip(scroll, d), 0.011, 0.0032);
      for (let j = 3; j < 16; j += 3) {
        const [x, y] = scroll[j];
        f.beam(antique, [x * d, y, 0.011], [(x + 0.016) * d, y + 0.048, 0.011], 0.0044);
        f.beam(gold, [x * d, y, 0.011], [(x + 0.033) * d, y - 0.018, 0.011], 0.0037);
      }
    }
    const window = reflect([[0.061, 0.551], [0.153, 0.53], [0.247, 0.492], [0.317, 0.437],
      [0.363, 0.367], [0.392, 0.248], [0.384, 0.164], [0.317, 0.13],
      [0.221, 0.104], [0.069, 0.082]]);
    relief(f, shade, window, 0.078, 0.104, 0.039, dusk);
    rim(f, antique, window, 0.103, 0.011);
    rim(f, sun, window, 0.114, 0.0034);
    for (const d of sides) {
      const x = 0.556 * d;
      timber.turn(cherry, x, faceY, 0.116, [[-0.256, 0], [-0.256, 0.036],
        [-0.228, 0.035], [-0.188, 0.024], [-0.137, 0.029], [0, 0.024],
        [0.121, 0.032], [0.164, 0.027], [0.21, 0.039], [0.249, 0.028], [0.253, 0]], 1, 16);
      for (const y of [-0.413, -0.363, -0.074, 0.012, 0.069])
        f.turn(antique, x, y, 0.116, [[-0.015, 0.027], [-0.01, 0.038],
          [0.002, 0.04], [0.009, 0.034], [0.012, 0.027]], 1, 14);
      for (const t of [-0.909, 0, 0.909])
        f.beam(gold, [x + 0.025 * sin(t), -0.359, 0.115 + 0.025 * cos(t)],
          [x + 0.029 * sin(t), -0.073, 0.115 + 0.029 * cos(t)], 0.0048);
      f.turn(gold, x, 0.083, 0.116, [[0, 0.021], [0.016, 0.03], [0.033, 0.023],
        [0.06, 0.017], [0.082, 0.024], [0.104, 0]], 1, 12);
      f.rock(gem, x, 0.212, 0.116, 0.041, 0.089, 0.041);
      // Curved bridges support the free ends of the pinion shafts. The
      // moving teeth are behind them, and the closed shutters in front.
      for (const top of sides) {
        const y = faceY + top * 28 * pitch;
        const beam = bezier([0.4096, y], [0.461, y + top * 0.069],
          [0.553, y + top * 0.042], 9);
        line(f, antique, flip(beam, d), 0.162, 0.0089);
        line(f, sun, flip(beam, d), 0.17, 0.0028);
        disc(f, gold, x, y + top * 0.042, 0.144, 0.019, 0.028, 12);
        screw(f, x, y + top * 0.042, 0.173, 0.009);
      }
      const petal = bezier([0.429, -0.439], [0.373, -0.388], [0.286, -0.357], 11);
      line(f, gold, flip(petal, d), 0.095, 0.0056);
      for (let j = 2; j < 11; j += 2) {
        const [x, y] = petal[j];
        leaf(f, copper, gem, [x * d, y, 0.092], [(x + 0.018) * d, y + 0.036, 0.096], 0.009);
      }
      const arc = [[0.324, -0.403], [0.406, -0.452], [0.273, -0.497],
        [0.169, -0.51], [0.216, -0.446], [0.286, -0.385]];
      relief(f, hue, flip(arc, d), 0.078, 0.113, 0.113, antique);
      rim(f, gold, flip(arc, d), 0.112, 0.0054);
      for (let j = 0; j < 4; j++) {
        const xx = d * (0.225 + 0.033 * j);
        leaf(f, antique, sun, [xx, -0.484 + 0.008 * j, 0.118],
          [xx + 0.044 * d, -0.436 + 0.004 * j, 0.12], 0.011);
      }
      for (const [at, y] of [[0.567, 0.106], [0.541, -0.399], [0.42, -0.436]])
        screw(f, d * at, y, 0.088);
    }
    disc(f, dusk, 0, faceY, 0.079, 0.282, 0.028, 60);
    disc(f, antique, 0, faceY, 0.102, 0.061, 0.057, 24);
    disc(f, copper, 0, -0.334, 0.078, 0.023, 0.037);
  }
  function cameo(f, paint, outline, z, depth = 0.021, width = 0.0037) {
    relief(f, paint, outline, z, z + depth, 0.076, copper);
    rim(f, gold, outline, z + depth - 0.003, width);
  }
  function branches(f, x, y, z, h, paint) {
    f.box(copper, x, y + h * 0.46, z, 0.012, h * 0.92, 0.015);
    for (let n = 0; n < 5; n++) {
      const top = y + h * (0.441 + n * 0.139), w = h * (0.235 - n * 0.026);
      for (const d of sides) {
        const pt = [x + d * w, top - h * 0.274, z + 0.015];
        const bud = [x, top, z + 0.009];
        leaf(f, n % 2 ? paint : gold, paint, bud, pt, w * 0.32);
      }
    }
  }
  function theatre(k) {
    const { timber, frame: f, id, hue, gem, spark } = k;
    timber.box(root, 0, 0.168, 0.158, 0.705, 0.039, 0.158);
    f.box(antique, 0, 0.169, 0.239, 0.692, 0.022, 0.013);
    f.box(sun, 0, 0.183, 0.236, 0.734, 0.008, 0.017);
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.038;
      f.box(j % 2 ? hue : gem, x, 0.169, 0.246, 0.011, 0.011, 0.004, 0, 0, pi / 4);
    }
    for (const d of sides) {
      const x = d * 0.425;
      f.box(copper, 0.384 * d, 0.167, 0.137, 0.081, 0.044, 0.119);
      disc(f, antique, x, 0.182, 0.081, 0.067, 0.084, 24);
      disc(f, hue, x, 0.182, 0.163, 0.054, 0.018, 24);
      f.hoop(sun, x, 0.182, 0.183, 0.049, 0.0038);
      star(f, x, 0.182, 0.182, 0.042, silver, id + 4);
      f.rock(spark, x, 0.182, 0.197, 0.021, 0.021, 0.01);
      for (let j = 0; j < 8; j++) {
        const x = (0.032 + 0.038 * j) * d;
        const y = 0.482 - 0.126 * (j / 7) ** 2 + 0.037 * sin(11 * j + d);
        star(f, x, y, 0.107, j % 3 ? 0.008 : 0.016, spark);
      }
    }
    return [wolf, falcon, striker, lantern, schooner, raven][id](k);
  }
  function wolf(k) {
    const { frame: f, moving, hue, gem, spark } = k;
    for (const d of sides) {
      const x = d * 0.421;
      branches(f, x, 0.217, 0.091, 0.353, hue);
      branches(f, d * 0.505, 0.162, 0.095, 0.23, gem);
      branches(f, d * 0.307, 0.177, 0.12, 0.163, hue);
    }
    disc(f, gold, 0.245, 0.423, 0.101, 0.079, 0.022, 36);
    disc(f, ivory, 0.245, 0.423, 0.122, 0.068, 0.004, 32);
    const crescent = row(27, j => polar(0.245, 0.423, 0.765 + 4.753 * j / 26, 0.063));
    const inner = bezier(crescent[0], [0.163, 0.411], crescent[26], 19);
    relief(f, 0xa4c5cd, [...crescent, ...inner.slice(1, -1).reverse()], 0.126, 0.13, 0.011);
    star(f, 0.211, 0.442, 0.131, 0.014, spark);
    f.hoop(sun, 0.245, 0.423, 0.124, 0.077, 0.0036, 0, 0, 0, 36);
    relief(f, hue, [[-0.342, 0.178], [-0.342, 0.26], [-0.211, 0.418], [-0.115, 0.324],
      [-0.044, 0.361], [0.324, 0.186]], 0.106, 0.126);
    relief(f, silver, [[-0.292, 0.313], [-0.211, 0.418], [-0.139, 0.337], [-0.208, 0.376],
      [-0.223, 0.332], [-0.241, 0.354]], 0.125, 0.133);
    // Far legs, near legs and the raised ruff occupy separate casting
    // planes. The neck axle passes into the shoulder, behind the cheek.
    cameo(f, hue, [[-0.145, 0.317], [0.058, 0.345], [0.097, 0.218], [0.128, 0.203],
      [0.129, 0.184], [0.067, 0.184], [0.025, 0.268], [-0.098, 0.268],
      [-0.116, 0.222], [-0.094, 0.197], [-0.094, 0.185], [-0.156, 0.184]], 0.135);
    cameo(f, silver, [[-0.157, 0.318], [-0.22, 0.284], [-0.268, 0.207], [-0.319, 0.204],
      [-0.31, 0.246], [-0.272, 0.291], [-0.206, 0.331]], 0.148);
    const shape = [[-0.209, 0.295], [-0.184, 0.334], [-0.118, 0.354], [-0.01, 0.343],
      [0.081, 0.392], [0.129, 0.324], [0.098, 0.281], [0.079, 0.297], [0.047, 0.242],
      [0.044, 0.211], [0.073, 0.201], [0.073, 0.184], [0.012, 0.184], [0.001, 0.271],
      [-0.091, 0.291], [-0.157, 0.262], [-0.185, 0.21], [-0.16, 0.195], [-0.161, 0.185],
      [-0.224, 0.185], [-0.229, 0.213], [-0.207, 0.259]];
    cameo(f, 0xd2e6d6, shape, 0.157, 0.038, 0.005);
    for (let j = 0; j < 6; j++) {
      const x = -0.044 + j * 0.022;
      leaf(f, j % 2 ? hue : silver, gem, [x + 0.04, 0.347 + 0.004 * j, 0.197],
        [x - 0.046, 0.297 - j * 0.005, 0.202], 0.0124);
    }
    leaf(f, gem, silver, [-0.144, 0.33, 0.198], [-0.205, 0.233, 0.195], 0.024);
    for (let n = 0; n < 4; n++) {
      const shift = n * 0.009;
      leaf(f, silver, n % 2 ? gem : ivory, [-0.193, 0.331 - shift, 0.17],
        [-0.318 + 0.009 * n, 0.25 - n * 0.015, 0.173], 0.0076);
      leaf(f, n % 2 ? 0xd5eacb : gem, hue, [-0.116 + n * 0.026, 0.342, 0.197],
        [-0.191 + n * 0.018, 0.327 - shift, 0.196], 0.009);
    }
    // Creases taper down a raised haunch into the near hock. A line of
    // separate claws and a contrasting inset throw the foreleg forward.
    leaf(f, silver, ivory, [-0.181, 0.309, 0.198], [-0.136, 0.302, 0.198], 0.019);
    leaf(f, silver, gem, [0.045, 0.315, 0.198], [0.023, 0.217, 0.199], 0.013);
    for (const at of [-0.194, 0.034])
      for (let j = 0; j < 3; j++)
        f.beam(copper, [at + j * 0.011, 0.186, 0.197],
          [at + j * 0.011 - 0.003, 0.196, 0.197], 0.0024);
    const upper = new Form();
    cameo(upper, silver, [[-0.069, -0.028], [-0.043, 0.048], [-0.086, 0.023],
      [-0.029, 0.094], [-0.06, 0.158], [0.006, 0.125], [0.045, 0.155],
      [0.052, 0.118], [0.086, 0.096], [0.106, 0.07], [0.17, 0.08],
      [0.177, 0.051], [0.108, 0.032], [0.067, 0.009], [0.047, -0.041]], 0, 0.026, 0.0034);
    leaf(upper, hue, gem, [-0.048, 0.148, 0.026], [0.022, 0.068, 0.028], 0.013);
    leaf(upper, iron, hue, [0.007, 0.066, 0.028], [0.099, 0.091, 0.029], 0.014);
    upper.rock(iron, 0.17, 0.071, 0.025, 0.03, 0.024, 0.024);
    for (let n = 0; n < 5; n++) {
      const q = n / 4;
      leaf(upper, n % 2 ? silver : gem, ivory, [0.035 + 0.024 * q, 0.081 - 0.064 * q, 0.028],
        [-0.066 + 0.054 * q, 0.044 - 0.095 * q, 0.029], 0.0121);
    }
    leaf(upper, ivory, silver, [0.039, 0.09, 0.032], [0.137, 0.066, 0.033], 0.011);
    leaf(upper, silver, 0x529794, [0.016, 0.039, 0.042], [0.114, 0.05, 0.035], 0.011);
    upper.rock(iron, 0.063, 0.08, 0.041, 0.027, 0.022, 0.014);
    upper.rock(spark, 0.068, 0.082, 0.049, 0.014, 0.012, 0.008);
    for (const x of [0.112, 0.143])
      leaf(upper, ivory, silver, [x, 0.041 + x * 0.047, 0.023],
        [x - 0.005, 0.022 + x * 0.047, 0.022], 0.0039);
    screw(upper, 0, 0, 0.027, 0.014);
    const head = part(moving, upper, "howl", 0.064, 0.341, 0.198);
    const lower = new Form();
    cameo(lower, 0xb2c9cc, [[-0.012, -0.012], [0.059, 0.007], [0.102, 0.023],
      [0.094, 0.01], [0.051, -0.011], [0.011, -0.03]], 0, 0.013, 0.003);
    const jaw = part(head, lower, "jaw", 0.065, 0.023, 0.005);
    return a => {
      const lift = 0.5 + 0.5 * cos(2 * a - pi / 3);
      head.rotation.z = -0.14 + 0.886 * lift;
      jaw.rotation.z = -0.278 * lift * lift;
    };
  }
  function falcon(k) {
    const { frame: f, moving, hue, gem, spark } = k;
    for (const d of sides) {
      for (let j = 0; j < 6; j++) {
        const end = [d * (0.634 - 0.023 * j), 0.545 - 0.067 * j, 0.128];
        leaf(f, copper, sun, [d * 0.392, 0.204, 0.113], end, 0.042, gold);
        leaf(f, hue, gem, [d * 0.415, 0.238, 0.134],
          [end[0] - 0.023 * d, end[1] - 0.021, 0.146], 0.028);
      }
      const mountain = [[0, 0.189], [0.207, 0.376], [0.297, 0.311], [0.34, 0.188]];
      relief(f, hue, flip(mountain, d), 0.11, 0.121);
      relief(f, silver, flip([[0.121, 0.29], [0.207, 0.376], [0.281, 0.315],
        [0.221, 0.338], [0.198, 0.317], [0.185, 0.333]], d), 0.119, 0.123);
    }
    disc(f, antique, 0, 0.406, 0.104, 0.112, 0.017, 32);
    f.hoop(sun, 0, 0.406, 0.119, 0.104, 0.0042, 0, 0, 0, 32);
    const wings = [], flights = [];
    for (const d of sides) {
      const wing = new Form();
      const contour = [[-0.017, -0.018], [0.017, 0.053], [0.098, 0.132], [0.218, 0.149],
        [0.329, 0.124], [0.23, 0.095], [0.329, 0.054], [0.208, 0.053], [0.306, 0.002],
        [0.182, 0.021], [0.256, -0.036], [0.144, -0.004], [0.185, -0.062], [0.071, -0.036]];
      cameo(wing, hue, flip(contour, d), 0, 0.019);
      for (let j = 0; j < 5; j++) {
        const [x, y] = contour[4 + j * 2];
        leaf(wing, silver, j % 2 ? 0x748ba7 : gem,
          [d * (0.086 - 0.013 * j), 0.084 - 0.019 * j, 0.019],
          [x * d, y, 0.021], 0.024 - 0.0013 * j, sun);
      }
      for (let j = 0; j < 5; j++)
        leaf(wing, gold, silver, [d * 0.006, 0.017, 0.033],
          [d * (0.143 - 0.014 * j), 0.113 - 0.034 * j, 0.033], 0.018);
      wings.push(part(moving, wing, "pinion", d * 0.056, 0.357, 0.151));
      // Outer flights hinge independently of the gold shoulder plates.
      const tips = new Form();
      for (let j = 0; j < 4; j++) {
        const start = [d * 0.019, 0.018 - j * 0.013, 0];
        const end = [d * (0.211 - 0.011 * j * j), 0.088 - 0.057 * j, 0];
        leaf(tips, j % 2 ? silver : gem, hue, start, end, 0.022, gold);
      }
      const hinge = part(wings[wings.length - 1], tips, "flight", d * 0.153, 0.051, 0.012);
      flights.push(hinge);
      f.rod(copper, d * 0.056, 0.357, 0.164, 0.026, 0.102, 0.026, pi / 2);
      leaf(f, copper, sun, [d * 0.032, 0.321, 0.168], [d * 0.097, 0.189, 0.174], 0.037);
      f.box(antique, d * 0.024, 0.232, 0.215, 0.017, 0.093, 0.021);
      for (const off of [-0.014, 0, 0.014]) {
        const x = d * 0.024 + off;
        f.sweep(sun, [[x, 0.205, 0.213, 0.008], [x * 1.21, 0.191, 0.242, 0.007],
          [x * 1.21, 0.177, 0.25, 0.002]], 6);
      }
    }
    cameo(f, ivory, reflect([[0.023, 0.416], [0.078, 0.372], [0.071, 0.311],
      [0.033, 0.249], [0.01, 0.239]]), 0.2, 0.027);
    for (const d of sides)
      for (let j = 0; j < 4; j++)
        leaf(f, hue, gem, [d * (0.068 - 0.011 * j), 0.367 - 0.026 * j, 0.228],
          [0.004 * d, 0.34 - 0.026 * j, 0.229], 0.009);
    cameo(f, 0x647c99, [[-0.056, 0.382], [-0.049, 0.441], [-0.018, 0.461],
      [0.028, 0.457], [0.061, 0.424], [0.032, 0.39], [-0.017, 0.361]], 0.197, 0.042);
    leaf(f, ivory, silver, [-0.039, 0.428, 0.244], [0.055, 0.441, 0.244], 0.012);
    f.rock(deep, 0.026, 0.424, 0.244, 0.035, 0.018, 0.013);
    f.rock(spark, 0.032, 0.423, 0.252, 0.014, 0.014, 0.008);
    cameo(f, sun, [[0.046, 0.43], [0.094, 0.409], [0.082, 0.372],
      [0.074, 0.392], [0.038, 0.402]], 0.219, 0.024);
    return a => {
      const stroke = -0.12 + 0.355 * cos(6 * a + 0.317 * sin(6 * a));
      wings[0].rotation.z = -stroke;
      wings[1].rotation.z = stroke;
      const flex = 0.172 * sin(6 * a - 0.731);
      flights[0].rotation.z = flex;
      flights[1].rotation.z = -flex;
    };
  }
  function striker(k) {
    const { frame: f, timber, moving, hue, gem, spark } = k;
    timber.box(cherry, 0, 0.462, 0.119, 0.877, 0.059, 0.092);
    for (const d of sides) {
      const x = d * 0.421;
      timber.turn(walnut, x, 0.211, 0.123, [[0, 0.046], [0.024, 0.058],
        [0.058, 0.041], [0.176, 0.037], [0.207, 0.051], [0.237, 0.048]], 1, 14);
      f.beam(antique, [x, 0.471, 0.138], [0, 0.604, 0.139], 0.041);
      f.beam(sun, [x, 0.477, 0.16], [0, 0.611, 0.16], 0.009);
      for (let j = 0; j < 5; j++) screw(f, d * (0.067 + j * 0.088), 0.461, 0.165);
      for (const y of [0.251, 0.389, 0.429])
        f.turn(gold, x, y, 0.126, [[-0.014, 0.039], [-0.007, 0.056],
          [0.009, 0.056], [0.017, 0.038]], 1, 14);
      star(f, x, 0.315, 0.164, 0.042, gem, 6);
    }
    f.hoop(antique, 0, 0.462, 0.172, 0.043, 0.012);
    f.box(gold, 0, 0.439, 0.188, 0.022, 0.122, 0.022);
    f.turn(gold, 0, 0, 0.19, [[0.248, 0.098], [0.249, 0.112], [0.266, 0.112],
      [0.274, 0.101], [0.291, 0.083], [0.311, 0.071], [0.371, 0.063],
      [0.388, 0.056], [0.405, 0.029], [0.416, 0.029], [0.422, 0]], 0.66, 36);
    for (const y of [0.262, 0.308, 0.365, 0.386]) {
      const r = y < 0.27 ? 0.115 : y < 0.33 ? 0.076 : 0.066;
      f.turn(y === 0.365 ? hue : sun, 0, y, 0.19, [[-0.006, r - 0.004],
        [-0.003, r], [0.003, r], [0.006, r - 0.004]], 0.66, 32);
    }
    // Finely ribbed bronze follows the curvature of the bell's lip.
    for (let j = -5; j <= 5; j++) {
      const a = j * 0.265;
      const turns = [[0.275, 0.102], [0.292, 0.083], [0.307, 0.074]];
      f.sweep(antique, turns.map(([y, r]) =>
        [sin(a) * r, y, 0.19 + r * 0.66 * cos(a), 0.0024]), 5);
      if (abs(j) > 1) {
        const x = sin(a) * 0.069, z = 0.19 + 0.046 * cos(a);
        leaf(f, copper, sun, [x, 0.317, z], [x * 0.942, 0.355, z], 0.0053);
      }
    }
    for (const d of sides) {
      const arch = bezier([0.061, 0.41], [0.274, 0.389], [0.312, 0.224], 12);
      line(f, copper, flip(arch, d), 0.117, 0.0069);
      for (let j = 1; j < 10; j++) {
        const [x, y] = arch[j];
        f.rock(j % 2 ? gem : gold, d * x, y, 0.126, 0.016, 0.016, 0.009);
      }
      leaf(f, gold, sun, [0.322 * d, 0.481, 0.17], [0, 0.556, 0.17], 0.009);
    }
    disc(f, gold, 0, 0.557, 0.069, 0.052, 0.069, 20);
    disc(f, hue, 0, 0.557, 0.137, 0.044, 0.02, 20);
    star(f, 0, 0.557, 0.158, 0.042, spark, 8);
    star(f, 0, 0.337, 0.236, 0.027, gem, 6);
    const clapper = new Form();
    clapper.box(iron, 0, -0.044, 0, 0.012, 0.088, 0.012);
    clapper.orb(antique, 0, -0.085, 0, 0.046, 0.049, 0.045);
    const tongue = part(moving, clapper, "clapper", 0, 0.301, 0.189);
    const hammers = [];
    for (const d of sides) {
      const x = d * 0.27, y = 0.207;
      disc(f, copper, x, y, 0.108, 0.042, 0.076, 24);
      const hammer = new Form(), end = -0.131 * d;
      hammer.beam(antique, [0, 0, 0], [end, 0.076, 0], 0.023, 0.022);
      hammer.beam(sun, [0, 0, 0.013], [end, 0.076, 0.013], 0.006);
      hammer.box(iron, end, 0.076, 0, 0.045, 0.065, 0.053);
      hammer.box(gold, end, 0.076, 0, 0.013, 0.071, 0.059);
      hammer.box(sun, end - d * 0.021, 0.076, 0, 0.006, 0.048, 0.049);
      disc(hammer, gold, 0, 0, -0.014, 0.031, 0.031, 16);
      hammer.rock(spark, 0, 0, 0.021, 0.037, 0.037, 0.018);
      hammers.push(part(moving, hammer, "hammer", x, y, 0.19));
    }
    return a => {
      tongue.rotation.z = 0.18 * cos(6 * a);
      for (let j = 0; j < 2; j++) {
        // Fast downstroke, long return. Right hammer on even seconds.
        const beat = (6 * a / tau + 2 + (1 - j) * 0.5) % 1;
        const lift = beat < 0.74 ? (beat / 0.74) ** 0.64 : (1 - beat) / 0.26;
        hammers[j].rotation.z = -sides[j] * 1.12 * sin(pi * lift / 2);
      }
    };
  }
  function surf(f, paint, y, z, w) {
    const wave = row(49, j => [(j / 24 - 1) * w,
      y + 0.012 * sin(j * pi / 6) + 0.007 * sin(j * pi / 3)]);
    relief(f, paint, [[-w, 0.181], ...wave, [w, 0.181]], z, z + 0.012, 0.029);
    line(f, silver, wave, z + 0.012, 0.0038);
  }
  function lantern(k) {
    const { frame: f, moving, hue, gem, spark } = k;
    for (const d of sides) {
      const x = d * 0.424;
      relief(f, antique, flip([[0.374, 0.205], [0.406, 0.353], [0.444, 0.353], [0.493, 0.205]], d),
        0.077, 0.146);
      f.box(spark, x, 0.389, 0.116, 0.047, 0.079, 0.064);
      for (const side of sides)
        f.box(gold, x + 0.028 * side, 0.389, 0.143, 0.01, 0.079, 0.011);
      f.turn(copper, x, 0.427, 0.117, [[0, 0.056], [0.009, 0.057], [0.069, 0]], 1, 8);
      f.rock(sun, x, 0.493, 0.119, 0.029, 0.074, 0.026);
    }
    f.turn(0xdfcdad, 0, 0, 0.191, [[0.179, 0.126], [0.204, 0.116], [0.213, 0.096],
      [0.351, 0.067], [0.375, 0.093], [0.38, 0.082]], 0.654, 14);
    for (const [y, r] of [[0.212, 0.113], [0.275, 0.085], [0.357, 0.079], [0.374, 0.101]])
      f.turn(y === 0.275 ? hue : antique, 0, y, 0.191, [[-0.013, r], [-0.01, r + 0.003],
        [0.011, r], [0.013, r - 0.005]], 0.654, 16);
    f.box(iron, 0, 0.243, 0.25, 0.04, 0.051, 0.016);
    f.box(spark, 0, 0.32, 0.238, 0.017, 0.033, 0.008);
    f.turn(copper, 0, 0.48, 0.19, [[0, 0], [0, 0.103], [0.012, 0.106],
      [0.055, 0.046], [0.084, 0.02], [0.096, 0]], 0.893, 12);
    f.turn(gold, 0, 0.49, 0.19, [[0, 0.109], [0.008, 0.109], [0.013, 0.096]], 0.91, 12);
    f.rock(spark, 0, 0.579, 0.19, 0.033, 0.069, 0.033);
    const beacon = new Form();
    beacon.turn(spark, 0, 0, 0, [[-0.047, 0.048], [-0.041, 0.056],
      [0.041, 0.056], [0.047, 0.048]], 1, 12);
    for (let j = 0; j < 6; j++) {
      const a = pi * j / 3;
      beacon.rod(gold, 0.061 * cos(a), 0, 0.061 * sin(a), 0.012, 0.097, 0.012);
    }
    for (const a of [0, -pi / 3, pi / 3]) {
      beacon.box(hue, 0.057 * sin(a), 0, -0.057 * cos(a), 0.051, 0.089, 0.009, 0, -a);
      beacon.rock(sun, 0.064 * sin(a), 0, -0.064 * cos(a), 0.023, 0.052, 0.017, 0, -a);
    }
    beacon.hoop(antique, 0, 0, 0.061, 0.034, 0.005, 0, 0, 0, 24);
    beacon.orb(spark, 0, 0, 0.063, 0.054, 0.059, 0.032);
    const skywheel = new Form();
    skywheel.hoop(copper, 0, 0, 0, 0.138, 0.0027, 0, 0, 0, 40);
    for (let j = 0; j < 9; j++) {
      const a = j * tau / 9;
      star(skywheel, ...polar(0, 0, a, 0.138), 0.002, j % 3 ? 0.013 : 0.025, spark, 4);
    }
    const sky = part(moving, skywheel, "constellation", 0, 0.381, 0.121);
    const lens = part(moving, beacon, "lens", 0, 0.433, 0.19);
    const rays = [];
    for (const d of sides) {
      const flash = new Form();
      for (const h of [-1, 0, 1]) {
        const end = [d * (h === 0 ? 0.237 : 0.198), -0.062 + h * 0.047, 0];
        leaf(flash, gold, spark, [0, 0, 0], end, 0.011);
      }
      star(flash, 0.211 * d, -0.034, 0.004, 0.029, spark);
      rays.push(part(moving, flash, "beam", d * 0.066, 0.429, 0.149));
    }
    surf(f, hue, 0.237, 0.13, 0.311);
    f.box(antique, 0, 0.181, 0.248, 0.524, 0.018, 0.058);
    surf(f, gem, 0.205, 0.265, 0.257);
    return a => {
      lens.rotation.y = 4 * a;
      sky.rotation.z = -a;
      const direct = sin(4 * a);
      rays[0].scale.x = 0.186 + 0.814 * ((1 - direct) / 2) ** 2;
      rays[1].scale.x = 0.186 + 0.814 * ((1 + direct) / 2) ** 2;
    };
  }
  // Camber increases towards the belly of a sail. The bolt ropes and
  // reef lines sample that same surface rather than floating on a plane.
  function canvas(f, x, d, size, colour) {
    const point = (u, v, lift = 0) => {
      const w = 0.172 * size * (1 - v) ** 1.398 + 0.001;
      const camber = sin(u * pi) * (0.013 + 0.019 * sin(pi * v));
      return [x + d * (w * u + 0.003 * sin(pi * v)), 0.033 + size * (0.202 * v + 0.021 * sin(pi * u) * (1 - v)),
        0.008 + size * camber * (1 - v) + lift];
    };
    const normal = (u, v) => {
      const dir = (a, b) => new T.Vector3(...point(u + a, v + b)).sub(new T.Vector3(...point(u, v)));
      return dir(0.001, 0).cross(dir(0, v > 0.99 ? -0.001 : 0.001))
        .normalize().multiplyScalar(d * (v > 0.99 ? -1 : 1)).toArray();
    };
    for (let j = 0; j < 8; j++) {
      for (let k = 0; k < 9; k++) {
        const corners = [[k, j], [k + 1, j], [k + 1, j + 1], [k, j + 1]];
        if (d < 0) corners.reverse();
        const sample = fn => corners.map(([u, v]) => fn(u / 9, v / 8));
        f.face(colour, sample(point), undefined,
          sample((u, v) => 0.781 + 0.18 * sin(u * pi) + 0.081 * sin(v * pi)),
          sample(normal));
      }
    }
    for (const edge of [0, 1]) {
      const rope = row(12, j => [...point(edge, j / 11, 0.002), 0.0036]);
      f.sweep(gold, rope, 6);
    }
    for (const h of [0, 0.27, 0.557])
      f.sweep(h ? antique : sun, row(10, j =>
        [...point(j / 9, h, 0.00081), h ? 0.00123 : 0.003]), 5);
    if (size === 1) {
      const [x, y, z] = point(0.451, 0.394, 0.002);
      star(f, x, y, z, 0.023, glaze(0x105873));
    }
  }
  function schooner(k) {
    const { frame: f, moving, hue, gem, spark } = k;
    for (const d of sides) {
      const rise = bezier([d * 0.383, 0.228], [d * 0.532, 0.197], [d * 0.606, 0.423], 12);
      const crest = bezier([d * 0.606, 0.423], [d * 0.489, 0.369], [d * 0.421, 0.272], 12);
      cameo(f, hue, rise.concat(crest.slice(1)), 0.075, 0.061, 0.008);
      line(f, sun, crest, 0.143, 0.0068);
      for (let i = 0; i < 3; i++) {
        leaf(f, copper, gem, [0.53 * d, 0.355, 0.152],
          [(0.547 + 0.046 * i) * d, 0.474 - i * 0.047, 0.159], 0.021);
      }
      f.hoop(sun, d * 0.481, 0.291, 0.144, 0.03, 0.004);
    }
    surf(f, hue, 0.258, 0.115, 0.325);
    f.box(antique, 0, 0.238, 0.122, 0.042, 0.093, 0.021);
    const ship = new Form();
    ship.rod(copper, 0, 0, -0.046, 0.024, 0.116, 0.024, pi / 2);
    ship.box(gold, 0.009, 0.133, 0, 0.014, 0.305, 0.015);
    ship.box(gold, -0.123, 0.081, 0, 0.012, 0.222, 0.014);
    ship.beam(sun, [-0.21, 0.019, 0], [0.009, 0.266, 0], 0.004);
    ship.beam(sun, [0.009, 0.267, 0], [0.238, 0.013, 0], 0.004);
    for (const [x, d, size, color] of [[0.017, 1, 1, ivory], [-0.001, -1, 0.646, gem],
      [-0.129, -1, 0.477, 0xd6aa6f]]) {
      canvas(ship, x, d, size, color);
    }
    cameo(ship, hue, [[0.007, 0.277], [-0.119, 0.258], [-0.089, 0.236],
      [-0.129, 0.219], [0.007, 0.231]], 0.001, 0.013);
    cameo(ship, copper, [[-0.23, 0.042], [-0.082, 0.009], [0.13, 0.012], [0.249, 0.057],
      [0.183, -0.043], [0.098, -0.076], [-0.119, -0.067], [-0.183, -0.034]], 0, 0.042, 0.007);
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.043, y = -0.016 + j * j * 0.0011;
      ship.hoop(sun, x, y, 0.047, 0.012, 0.0036, 0, 0, 0, 12);
      disc(ship, j % 2 ? spark : iron, x, y, 0.041, 0.01, 0.008, 12);
    }
    f.box(antique, 0, 0.181, 0.251, 0.674, 0.018, 0.064);
    surf(f, gem, 0.237, 0.258, 0.338);
    surf(f, hue, 0.208, 0.273, 0.257);
    const rail = bezier([-0.193, 0.006], [-0.039, -0.053], [0.219, 0.026], 15);
    line(ship, sun, rail, 0.045, 0.0039);
    line(ship, gold, rail.map(([x, y]) => [x, y + 0.022]), 0.046, 0.0026);
    ship.beam(antique, [0.124, 0.021, 0.021], [0.287, 0.088, 0.026], 0.009);
    ship.beam(sun, [0.009, 0.255, 0.003], [0.286, 0.088, 0.025], 0.0028);
    leaf(ship, copper, spark, [0.212, 0.032, 0.044], [0.248, 0.094, 0.043], 0.016);
    const hull = part(moving, ship, "schooner", 0, 0.278, 0.184);
    return a => {
      hull.position.y = 0.278 + 0.016 * sin(3 * a);
      hull.rotation.z = 0.119 * sin(3 * a + 0.731) + 0.022 * cos(6 * a);
    };
  }
  function raven(k) {
    const { frame: f, moving, hue, gem, spark } = k;
    const black = 0x1a1b32, slate = glaze(0x414362);
    for (const d of sides) {
      const x = d * 0.446;
      for (let j = 0; j < 5; j++) {
        const tip = [x + 0.035 * d * j, 0.574 - j * 0.073, 0.125];
        leaf(f, gold, hue, [x - 0.034 * d, 0.224, 0.111], tip, 0.033, copper);
        leaf(f, gem, slate, [x - 0.025 * d, 0.229, 0.138],
          [tip[0] - 0.008 * d, tip[1] - 0.028, 0.138], 0.021);
      }
      const frame = bezier([0.032 * d, 0.591], [0.309 * d, 0.449], [0.308 * d, 0.199], 16);
      line(f, gold, frame, 0.117, 0.005);
      for (const y of [0.22, 0.32, 0.42])
        star(f, d * (0.196 + (0.42 - y) * 0.54), y, 0.127, 0.024, gem);
    }
    for (const x of [0, 0.081]) {
      f.beam(antique, [x, 0.253, 0.167], [x - 0.007, 0.191, 0.195], 0.017);
      for (const p of [-0.033, -0.011, 0.012])
        f.sweep(sun, [[x, 0.211, 0.198, 0.007], [x + p, 0.19, 0.228, 0.006],
          [x + p - 0.011, 0.175, 0.249, 0.002]], 6);
    }
    for (let j = 0; j < 4; j++)
      leaf(f, hue, slate, [0.072, 0.36, 0.143], [0.29 + j * 0.009,
        0.203 + 0.014 * j, 0.153], 0.031, gold);
    const body = [[-0.112, 0.443], [-0.023, 0.447], [0.032, 0.407], [0.142, 0.363],
      [0.212, 0.268], [0.108, 0.252], [0.032, 0.239], [-0.061, 0.267], [-0.119, 0.328]];
    cameo(f, black, body, 0.147, 0.041, 0.0042);
    for (let j = 0; j < 5; j++) {
      leaf(f, j % 2 ? gem : hue, slate, [-0.017 + 0.006 * j, 0.401 - 0.018 * j, 0.192],
        [0.264 - 0.033 * j, 0.264 - 0.003 * j, 0.19], 0.026, antique);
    }
    for (let j = 0; j < 4; j++)
      leaf(f, copper, gem, [-0.041, 0.394 - j * 0.018, 0.212],
        [0.103 - 0.024 * j, 0.357 - j * 0.028, 0.203], 0.015);
    for (let j = 0; j < 4; j++) {
      const x = -0.098 + 0.022 * j;
      leaf(f, slate, gem, [x, 0.379 - j * 0.016, 0.196],
        [x + 0.042, 0.297 - j * 0.013, 0.194], 0.013);
    }
    for (let j = 0; j < 4; j++) {
      const x = 0.034 + 0.035 * j;
      leaf(f, hue, copper, [x, 0.338 + 0.019 * sin(j), 0.216],
        [x + 0.089, 0.304 - j * 0.014, 0.209], 0.007, gold);
    }
    line(f, antique, bezier([-0.19, 0.188], [0.123, 0.187], [0.236, 0.199], 14), 0.206, 0.009);
    const skull = new Form();
    const cap = [[-0.004, -0.053], [-0.069, 0.011], [-0.068, 0.062], [-0.026, 0.101],
      [0.043, 0.104], [0.094, 0.065], [0.081, 0.033], [0.113, -0.029], [0.061, -0.011]];
    cameo(skull, slate, cap, 0, 0.027, 0.003);
    cameo(skull, 0x151727, [[-0.045, 0.063], [-0.116, 0.052], [-0.164, 0.018],
      [-0.158, -0.003], [-0.138, 0.011], [-0.042, 0.009]], 0.004, 0.025, 0.0035);
    skull.beam(gold, [-0.157, 0.018, 0.033], [-0.047, 0.024, 0.033], 0.0029);
    leaf(skull, hue, gem, [-0.036, 0.069, 0.033], [0.081, 0.084, 0.032], 0.012);
    disc(skull, black, -0.017, 0.053, 0.026, 0.021, 0.007, 16);
    skull.rock(spark, -0.017, 0.054, 0.035, 0.024, 0.021, 0.011);
    skull.rock(iron, -0.021, 0.056, 0.04, 0.012, 0.009, 0.006);
    leaf(skull, gem, silver, [-0.043, 0.044, 0.033], [-0.128, 0.044, 0.033], 0.0047);
    for (let j = 0; j < 3; j++)
      leaf(skull, hue, gem, [0.008, 0.031 + j * 0.012, 0.033],
        [0.098, 0.006 + j * 0.017, 0.031], 0.0085);
    screw(skull, 0, 0, 0.031, 0.012);
    const head = part(moving, skull, "raven", -0.079, 0.379, 0.208);
    const key = new Form();
    key.hoop(sun, 0, -0.019, 0, 0.022, 0.0047);
    key.rod(gold, 0, -0.083, 0, 0.013, 0.096, 0.013);
    for (const y of [-0.104, -0.121]) key.box(sun, -0.015, y, 0, 0.03, 0.011, 0.012);
    key.rock(gem, 0, -0.041, 0, 0.024, 0.023, 0.017);
    const gift = part(head, key, "key", -0.133, 0.017, 0.029);
    return a => {
      const bob = cos(3 * a);
      head.rotation.z = -0.074 - 0.324 * bob;
      gift.rotation.z = -head.rotation.z + 0.28 * sin(3 * a - 0.417) + 0.053 * sin(9 * a);
    };
  }
  // The unwound version has two deep shutters and a locking bridge
  // across the lower dial. Keep the whole theatre and most figures visible.
  function shutter(k) {
    const { frame: f, timber, hue } = k;
    for (const d of sides) {
      const door = flip([[0.308, 0.052], [0.393, 0.105], [0.507, 0.078], [0.527, 0.021],
        [0.52, -0.335], [0.469, -0.411], [0.383, -0.426], [0.289, -0.356],
        [0.275, -0.273], [0.307, -0.2], [0.309, -0.128], [0.286, -0.049]], d);
      relief(timber, walnut, door, 0.181, 0.211, 0.069);
      rim(f, antique, door, 0.207, 0.009);
      for (const y of [0.016, -0.344]) {
        f.box(gold, d * 0.513, y, 0.172, 0.031, 0.064, 0.092);
        f.box(antique, d * 0.463, y, 0.222, 0.121, 0.032, 0.017);
        for (const x of [0.437, 0.499]) screw(f, d * x, y, 0.231);
      }
      const x = d * 0.4096;
      disc(f, antique, x, faceY, 0.21, 0.087, 0.019, 36);
      disc(f, hue, x, faceY, 0.227, 0.071, 0.008, 32);
      star(f, x, faceY, 0.236, 0.064, silver, 8);
      for (const t of sides)
        leaf(f, gold, sun, [x, faceY + t * 0.081, 0.218], [x, faceY + t * 0.134, 0.218], 0.023);
      const bridge = flip([[0.067, -0.382], [0.34, -0.296], [0.399, -0.304],
        [0.269, -0.413], [0.081, -0.457]], d);
      relief(f, antique, bridge, 0.225, 0.249, 0.075);
      rim(f, gold, bridge, 0.246, 0.0051);
      for (let j = 1; j <= 4; j++)
        screw(f, d * (0.098 + 0.048 * j), -0.413 + j * 0.018, 0.25);
    }
    disc(f, copper, 0, -0.411, 0.224, 0.108, 0.033, 42);
    disc(f, gold, 0, -0.411, 0.253, 0.096, 0.012, 42);
    f.hoop(sun, 0, -0.411, 0.265, 0.081, 0.004);
    disc(f, dusk, 0, -0.391, 0.264, 0.027, 0.007, 20);
    relief(f, dusk, reflect([[0.012, -0.397], [0.023, -0.459]]), 0.264, 0.27);
  }
  function create(id, awake) {
    const [shade, hue, gem, spark] = stones[id];
    const g = new T.Group(), moving = new T.Group();
    const k = { id, moving, frame: new Form(), timber: new Form(), shade, hue: glaze(hue),
      gem: glaze(gem), spark: awake ? lit(spark) : gold };
    cabinet(k);
    const gears = train(k), hands = dial(k), swing = pendulum(k);
    const act = theatre(k);
    if (!awake) shutter(k);
    // Only the movement needs a fresh vertex stream. The wood retains
    // the house's grain, while fixed brass and enamel share a static draw.
    const bounds = new T.Sphere(new T.Vector3(0, 0, 0.157), 0.964);
    const frame = k.frame.bake();
    Art.articulate(frame, false, { local: true, bounds })();
    const shell = frame.userData.hitSurface.draw;
    shell.name = "casework";
    moving.name = "movement";
    g.add(Art.patina.bake(k.timber), shell, moving);
    const bake = Art.articulate(moving, false, { local: true, bounds, rigid: true });
    let time, long, short, quality;
    function pose(t, setting) {
      // A held shot can be redrawn under a new camera. The movement
      // lives in case coordinates and needs no second vertex upload.
      const a = setting?.[0], b = setting?.[1];
      if (t === time && long === a && short === b && quality === Art.detail) return;
      time = t;
      long = a;
      short = b;
      quality = Art.detail;
      const angle = ((t % period + period) % period) * tau / period;
      gears(angle);
      hands(t % (12 * period), setting);
      swing(awake ? angle : pi / 12);
      act(awake ? angle : pi / 6);
      bake();
    }
    pose(0);
    g.userData.pose = awake ? pose : () => {};
    return g;
  }
  return { create, period };
})();
