"use strict";
// Private houses use the same weathered materials as the public quay.
// A facade is drawn looking into +Z, then quarter-turned by the parcel
// assembler. Nothing is attached to a private Three object or draw list.
Art.manor = (() => {
  const { Form, pi, tile, alloy } = Art,
    B = FrostBorough;
  const { block, ashlar, granite, cut, cream, post, oak, pine, char, iron, trim, bronze, red, glass } =
    Art.townKit;
  const both = [-1, 1],
    origin = -0.128;
  const rails = [1.913, 3.214, 4.515, 5.816];
  const gradeOf = (t) => B.deeds.building({ k: 1, l: t.l || 1, h: t.h || 0 });
  const walls = [cream, tile(2, 0xf1bf83), red, tile(1, 0x8bcdbe), tile(4, 0x9ca7bb), tile(0, 0xd29869)];
  const pewter = alloy(0x6a8793),
    honey = tile(0, 0xe4ab70),
    smoke = tile(0, 0x69473d);
  // The camera and flue share the same measurements as the structure.
  // Both can be queried before the district meshes are assembled.
  function measure(t) {
    const [roof, fixed, wall, frame, door, pane, crown, left, right] = Array.from(String(t.craft).slice(0,9), Number);
    const levels = fixed || 1 + gradeOf(t);
    const eaves = rails[levels - 1],
      rise = [1.243, 1.981, 1.304, 1.554, 2.146][roof];
    const peak = eaves + rise;
    const skyline = peak + [0.118, roof === 4 ? 0.118 : 0.264, 0.118, 1.022, 1.241][crown];
    return { roof, levels, wall, frame, door, pane, crown, left, right, eaves, rise, peak, skyline };
  }
  const height = (t) => measure(t).skyline;
  function flue({ roof, skyline }) {
    const x = [-0.82, -0.399, -0.683, -0.779, -1.039][roof];
    const z = [-0.425, -0.672, -0.389, -0.468, -0.62][roof];
    return [x, skyline - (roof === 4 ? 0.83 : 0), origin + z];
  }
  function vent(t, fire) {
    const m = measure(t);
    if (!fire) return m.crown === 1 && t.h ? flue(m) : null;
    const x = [0.047, 1.12, 0.079, 1.081, 0.067][m.roof];
    const z = [1.055, 0.46, 1.071, 1.113, 1.056][m.roof];
    const dx = 1.342 + (m.levels - 1) * 0.033,
      dz = dx - 0.05;
    const depth = m.roof === 1 ? x / dx : m.roof === 3 ? Math.min(x / dx, z / dz) : z / dz;
    const apron = m.roof === 4 ? (0.603 * (dz - z)) / (dz - 0.644) : m.rise * (1 - depth);
    return [x, m.eaves + apron - 0.017, origin + z];
  }

  // Flush straps need just one visible face. Heavier projecting
  // joinery gets a solid profile, including the soffit and returns.
  function strip(f, c, x, y, z, w, h, ao = [0.69, 0.81, 1, 0.88]) {
    const a = x - w / 2,
      b = x + w / 2,
      l = y - h / 2,
      u = y + h / 2;
    f.face(
      c,
      [
        [a, l, z],
        [b, l, z],
        [b, u, z],
        [a, u, z],
      ],
      undefined,
      ao,
    );
  }
  function inlay(f, c, x, y, a, b, z, w) {
    const d = (w * 0.5) / Math.hypot(a - x, b - y);
    const u = (y - b) * d,
      v = (a - x) * d;
    f.face(
      c,
      [
        [x - u, y - v, z],
        [a - u, b - v, z],
        [a + u, b + v, z],
        [x + u, y + v, z],
      ],
      undefined,
      [0.65, 0.71, 1.2, 1],
    );
  }
  function diamond(f, c, x, y, z, w, h) {
    f.face(
      c,
      [
        [x - w, y, z],
        [x, y - h, z],
        [x + w, y, z],
        [x, y + h, z],
      ],
      undefined,
      [0.76, 0.52, 1.16, 1],
    );
  }
  const amber = [1.16, 0.948, 0.597, 0.659];
  const cool = [0.426, 0.615, 1.19, 0.916];
  const interior = Art.windowlight?.pane(glass) ?? glass;
  const lite = (lit, pane = glass) => (lit ? pane : 0x394955);

  function casement(f, x, y, z, w, h, lit) {
    // Muntins sit in front of the panes. A sliver of the shaded frame
    // remains visible on each side, even at an oblique street camera angle.
    f.box(smoke, x, y, z + 0.021, w + 0.055, h + 0.048, 0.082);
    strip(f, lite(lit, interior), x, y, z + 0.064, w - 0.042, h - 0.062, lit ? amber : cool);
    f.box(char, x, y, z + 0.073, 0.035, h, 0.036);
    f.box(post, x, y + h * 0.116, z + 0.075, w, 0.032, 0.043);
    f.box(post, x, y + h * 0.5, z + 0.036, w + 0.131, 0.071, 0.118);
    f.box(cut, x, y - h * 0.5, z + 0.058, w + 0.136, 0.077, 0.148);
  }
  function shutters(f, x, y, w, h, paint) {
    for (const d of both) {
      const a = x + d * (w * 0.722 + 0.042),
        width = w * 0.409;
      f.box(paint, a, y, 0.038, width, h + 0.004, 0.072);
      strip(f, char, a, y, 0.076, 0.007, h);
      for (const q of both) {
        const b = y + q * h * 0.312;
        strip(f, iron, a - 0.013 * d, b, 0.077, width - 0.026, 0.028);
        diamond(f, trim, a + d * width * 0.188, b, 0.079, 0.015, 0.019);
        f.box(bronze, a - d * width * 0.438, b, 0.082, 0.028, 0.072, 0.017);
      }
    }
  }
  // Two-centred lancets meet in a small quatrefoil. Rounded glass
  // and the pointed arch share the same spring points and reveal.
  function lancet(f, x, y, w, h, lit) {
    const l = y - h / 2,
      r = w * 0.456,
      top = y + 0.536 * h,
      spring = top - r * 1.15;
    const sheet = (a, b) => [x + a, spring + b, 0.082];
    f.box(char, x, (spring + l) / 2, 0.022, 2 * r + 0.11, spring - l + 0.021, 0.096);
    strip(f, lite(lit, interior), x, (spring + l) / 2, 0.075, 2 * r, spring - l, lit ? amber : cool);
    const point = (d, k) => sheet(d * r * (1 - k * k), r * k * (1.28 - 0.13 * k));
    for (const d of both) {
      f.box(cut, x + d * (r + 0.026), (spring + l) / 2, 0.073, 0.062, spring - l, 0.086);
      for (let j = 0; j < 3; j++) {
        const a = point(d, j / 3),
          b = point(d, (j + 1) / 3);
        f.face(lite(lit), [sheet(0, 0), d > 0 ? a : b, d > 0 ? b : a], undefined, lit ? amber : cool);
        f.beam(cut, a, b, 0.062, 0.077);
      }
      inlay(f, post, x + d * r, spring - 0.087, x + d * r * 0.525, spring + 0.064, 0.093, 0.032);
    }
    f.box(post, x, (l + spring) / 2, 0.084, 0.035, spring - l, 0.033);
    for (const d of both) inlay(f, post, x, spring, x + d * r * 0.525, spring + 0.064, 0.097, 0.029);
    diamond(f, bronze, x, spring + r * 0.565, 0.096, r * 0.37, r * 0.411);
    diamond(f, lit ? glass : pewter, x, spring + r * 0.565, 0.099, r * 0.238, r * 0.268);
    f.box(cut, x, l, 0.054, w + 0.169, 0.082, 0.173);
  }
  function oriel(f, x, y, w, h, lit, m) {
    const a = w * 0.691,
      b = w * 0.424,
      z = 0.237,
      l = y - h / 2,
      u = y + h / 2;
    const pts = [
      [-a, 0],
      [-b, z],
      [b, z],
      [a, 0],
    ];
    for (let j = 0; j < 4; j++) {
      const [p, d] = pts[j];
      f.box(post, x + p, y, d, 0.05, h, 0.056);
      if (j === 3) break;
      const [q, e] = pts[j + 1];
      const corner = (s, t, h) => [x + s, h, t];
      f.face(
        lite(lit, j === 1 ? interior : glass),
        [corner(p, d, l), corner(q, e, l), corner(q, e, u), corner(p, d, u)],
        undefined,
        lit ? amber : cool,
      );
      const bar = (mat, t, width, depth) => f.beam(mat, corner(p, d, t), corner(q, e, t), width, depth);
      bar(post, y + 0.087, 0.031, 0.035);
      bar(oak, u, 0.059, 0.068);
      bar(cut, l, 0.072, 0.091);
      const cap = (s, t) => corner(s * 1.09, t * 1.19, u + 0.033);
      f.face(m.slate, [cap(p, d), cap(q, e), corner(0, 0, u + 0.169)], undefined, [0.72, 0.8, 1.1]);
    }
    f.box(post, x, y, z + 0.009, 0.032, h, 0.036);
    f.face(smoke, pts.map(([u, v]) => [x + u, l, v]).reverse());
    for (const d of both) f.beam(smoke, [x + d * b, l - 0.162, 0], [x + d * b, l - 0.029, z - 0.022], 0.057);
  }
  function balcony(f, x, y, w, m) {
    f.box(smoke, x, y, 0.212, w, 0.1, 0.449);
    f.box(m.paint, x, y + 0.007, 0.43, w + 0.044, 0.109, 0.053);
    const n = w > 1 ? 6 : 3;
    for (let j = 0; j <= n; j++) {
      const a = x + (j / n - 0.5) * (w - 0.069);
      const end = j === 0 || j === n;
      f.box(end ? post : iron, a, y + 0.238, 0.406, end ? 0.066 : 0.027, 0.435, end ? 0.069 : 0.026);
      if (end) {
        f.box(trim, a, y + 0.468, 0.406, 0.081, 0.051, 0.081);
        f.box(post, a, y + 0.433, 0.199, 0.057, 0.052, 0.409);
        f.beam(oak, [a, y - 0.198, 0], [a, y - 0.029, 0.377], 0.082);
      }
      if (j > 0) {
        const mid = a - (w - 0.069) / (2 * n);
        for (const d of both) inlay(f, bronze, mid + d * 0.113, y + 0.232, mid, y + 0.41, 0.41, 0.019);
      }
    }
    f.box(honey, x, y + 0.43, 0.403, w, 0.061, 0.068);
    f.box(iron, x, y + 0.232, 0.408, w, 0.024, 0.036);
  }

  // voussoirs continue behind the arch to meet the plaster. The keystone
  // comes forward so its bevel catches the same light as the jambs.
  function arch(f, x, occupied) {
    const y = 1.168;
    for (let j = 0; j < 11; j++) {
      const center = j === 5;
      const outer = center ? 0.474 : 0.439,
        depth = center ? 0.201 : 0.173;
      const q = (i, r, z) => [x + Math.cos((pi * i) / 11) * r, y + Math.sin((pi * i) / 11) * r, z];
      const a = j + 0.009,
        b = j + 0.991;
      f.face(
        center ? cut : j % 2 ? ashlar : block,
        [q(a, 0.332, depth), q(a, outer, depth), q(b, outer, depth), q(b, 0.332, depth)],
        undefined,
        [0.61, 1.15, 1.09, 0.81],
      );
      f.face(granite, [q(a, outer, depth), q(a, outer, 0), q(b, outer, 0), q(b, outer, depth)]);
      f.face(granite, [q(a, 0.332, 0), q(a, 0.332, depth), q(b, 0.332, depth), q(b, 0.332, 0)]);
      f.face(
        lite(occupied),
        [[x, y, 0.113], q(j, 0.34, 0.113), q(j + 1, 0.34, 0.113)],
        undefined,
        [0.82, 0.317, 0.336],
      );
      if (j % 2 === 0 && j !== 0) f.beam(post, [x, y, 0.128], q(j, 0.342, 0.128), 0.024);
    }
    f.box(char, x, y, 0.119, 0.684, 0.069, 0.058);
  }
  function porch(f, m) {
    const x = -0.458,
      code = m.door,
      archway = code === 1;
    const high = archway ? 1.172 : 1.552;
    const centre = (high + 0.211) * 0.5;
    const h = high - 0.211;
    f.box(granite, x, 0.124, 0.323, 1.035, 0.108, 0.661);
    f.box(cut, x, 0.199, 0.213, 0.946, 0.096, 0.442);
    f.box(char, x, centre, 0.033, 0.796, h, 0.119);
    // Six edge-bevelled boards and two tapering wrought straps.
    for (let j = 0; j < 6; j++) {
      const a = x + (j - 2.5) * 0.106;
      f.box([oak, honey, oak][j % 3], a, centre, 0.084, 0.103, h - 0.024, 0.026);
      inlay(f, smoke, a - 0.045, centre - h / 2 + 0.012, a - 0.045, centre + h / 2 - 0.012, 0.099, 0.011);
      for (const d of both) diamond(f, trim, a, centre + 0.383 * h * d, 0.101, 0.012, 0.014);
    }
    for (const d of both) {
      const a = x + d * 0.386,
        b = centre + 0.272 * h * d;
      f.box(archway ? ashlar : post, a, centre, 0.081, 0.113, h, 0.164);
      f.box(cut, a, 0.296, 0.09, 0.169, 0.133, 0.19);
      f.box(archway ? cut : honey, a, high - 0.028, 0.092, 0.148, 0.096, 0.194);
      f.box(iron, x - 0.055, b, 0.121, 0.526, 0.043, 0.043);
      diamond(f, bronze, x + 0.202, b, 0.149, 0.074, 0.053);
      f.box(iron, x - 0.312, b, 0.142, 0.037, 0.119, 0.035);
      for (const p of [-0.244, -0.052, 0.201]) diamond(f, trim, x + p, b, 0.152, 0.014, 0.016);
    }
    diamond(f, iron, x + 0.208, centre + 0.036, 0.116, 0.083, 0.117);
    f.box(trim, x + 0.208, centre + 0.064, 0.14, 0.029, 0.033, 0.067);
    f.hoop(trim, x + 0.208, centre + 0.009, 0.166, 0.054, 0.011, 0, 0, 0, 9);
    if (archway) arch(f, x, m.lit);
    else f.box(code ? oak : cut, x, high, 0.087, 0.927, 0.117, 0.192);
    if (code === 3) m.kit.linenCanopy(f, x, 1.748, 0.069, 1.029, 0.169, 0.564, 5, m.color);
    if (code === 2 || code === 4) {
      const columns = code === 4,
        eave = columns ? 0.703 : 0.573;
      const edge = columns ? 1.64 : 1.511;
      f.face(
        m.slate,
        [
          [x - 0.548, edge, eave],
          [x + 0.548, edge, eave],
          [x + 0.548, 1.796, 0],
          [x - 0.548, 1.796, 0],
        ],
        [
          [0, 0],
          [0.431, 0],
          [0.431, 0.347],
          [0, 0.347],
        ],
        [0.861, 1, 0.629, 0.594],
      );
      f.box(columns ? m.paint : post, x, edge - 0.046, eave - 0.022, 1.11, 0.096, 0.07);
      f.box(honey, x, edge - 0.099, eave - 0.007, 1.099, 0.024, 0.048);
      for (const d of both) {
        const a = x + d * 0.467,
          u = x + d * 0.529;
        f.beam(post, [u, edge - 0.039, eave], [u, 1.76, 0], 0.069);
        if (columns) {
          f.box(block, a, 0.249, eave - 0.103, 0.172, 0.356, 0.192);
          f.box(ashlar, a, 1.006, eave - 0.103, 0.119, 1.181, 0.128);
          for (const y of [0.443, 1.482]) f.box(cut, a, y, eave - 0.103, 0.168, 0.111, 0.176);
          f.beam(honey, [a, 1.314, eave - 0.105], [x + d * 0.237, 1.563, eave - 0.109], 0.063);
        } else f.beam(oak, [a, 1.126, 0], [a, edge - 0.067, eave - 0.038], 0.072);
      }
    }
    const hookX = 0.128;
    f.box(iron, hookX, 1.674, 0.163, 0.032, 0.039, 0.336);
    f.box(bronze, hookX, 1.645, 0.292, 0.023, 0.08, 0.025);
    m.kit.lantern(f, hookX, 1.485, 0.292, 0.467);
  }

  function frame(f, m, a, l, h, street, single) {
    if (!m.frame) return;
    const top = l + h - 0.059;
    if (!single) f.box(post, street ? 0.107 : 0, l + 0.5 * h, 0.015, 0.097, h, 0.095);
    const bottom = street ? l + 0.099 : l + 0.063;
    for (const d of both) {
      if (street && d < 0) continue;
      if (m.frame === 1) {
        const x = d * (a - 0.102);
        f.box(oak, x, l + 0.484 * h, 0.02, 0.064, 0.913 * h, 0.068);
      } else if (m.frame === 2) {
        const wide = single ? 0.496 : 0.369;
        f.beam(post, [d * (a - 0.015), top - 0.387, 0.019], [d * (a - wide), top, 0.019], 0.071);
        f.beam(post, [d * (a - 0.019), bottom + 0.309, 0.019], [d * (a - wide), bottom, 0.019], 0.071);
      } else {
        const outside = d * (a - 0.042),
          inside = d * (a - (single ? 0.5 : 0.295)),
          mid = (outside + inside) / 2;
        const centre = (top + bottom) / 2;
        for (const y of [top, bottom]) {
          f.beam(post, [outside, centre, 0.017], [mid, y, 0.017], 0.069);
          f.beam(smoke, [inside, centre, 0.017], [mid, y, 0.017], 0.066);
        }
        diamond(f, m.paint, mid, centre, 0.003, 0.047, 0.118);
        diamond(f, trim, mid, centre, 0.006, 0.024, 0.067);
      }
    }
  }

  function planter(f, m) {
    f.box(block, 0, 0.18, 0.296, 1.496, 0.223, 0.383);
    f.box(oak, 0, 0.36, 0.297, 1.656, 0.208, 0.428);
    f.box(char, 0, 0.461, 0.294, 1.606, 0.043, 0.383);
    f.box(honey, 0, 0.451, 0.502, 1.67, 0.054, 0.051);
    for (const d of both) f.box(iron, d * 0.613, 0.363, 0.298, 0.049, 0.235, 0.452);
    if (m.winter) {
      f.box(snow, 0, 0.497, 0.284, 1.593, 0.045, 0.386);
      return;
    }
    // Folded blades with two different faces. Spring and autumn share
    // the same stalks but not the blooms. In winter the trough is bare.
    const warm = m.season === 2;
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.173,
        h = 0.578 + 0.133 * Math.sin(i * 3.473) ** 2;
      const z = 0.309 + 0.064 * Math.sin(i * 4.37);
      for (const d of both) {
        const y = h - (d > 0 ? 0.004 : 0.067);
        const c = warm ? 0xa28139 : 0x638052;
        const pt = [x, 0.467, z],
          b = [x + d * 0.067, y - 0.023, z + 0.067],
          v = [x + d * 0.116, y + 0.025, z + 0.039];
        f.face(c, [pt, b, v], undefined, [0.4, 1.1, 0.719]);
        f.face(c, [pt, v, b], undefined, [0.67, 1.2, 1.42]);
      }
      f.beam(warm ? 0xad7134 : 0x355c37, [x, 0.46, z], [x + 0.023, h, z], 0.014);
      f.rock(warm ? 0xe48932 : i % 3 ? m.color : 0xffd599, x + 0.023, h, z, 0.102, 0.109, 0.107);
    }
  }
  function casks(f, m) {
    f.box(oak, 0, 0.166, 0.291, 1.659, 0.098, 0.479);
    for (const d of both) f.box(char, d * 0.549, 0.107, 0.295, 0.14, 0.086, 0.455);
    m.kit.cask(f, -0.559, 0.297, 0.214, 0.213);
    m.kit.cask(f, -0.084, 0.31, 0.186, 0.213);
    m.kit.crate(f, 0.466, 0.3, 0.426, 0.213);
  }
  function firewood(f) {
    f.box(char, 0, 0.131, 0.28, 1.593, 0.125, 0.463);
    for (const d of both) f.box(post, d * 0.735, 0.581, 0.444, 0.101, 1.021, 0.106);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6 - j; i++) {
        const x = (i - 2.5 + j * 0.5) * 0.224,
          y = 0.295 + j * 0.188,
          z = 0.496 + 0.04 * Math.sin(i * 13 - j * 7);
        const tip = (k, t, r = 0.117) => [
          x + r * Math.cos(((k * 2 + j) * pi) / 6),
          y + r * Math.sin(((k * 2 + j) * pi) / 6),
          t,
        ];
        for (let k = 0; k < 6; k++) {
          f.face(k % 3 ? post : smoke, [tip(k, 0.054), tip(k + 1, 0.054), tip(k + 1, z), tip(k, z)]);
          f.face(
            (i + j) % 4 ? honey : pine,
            [[x, y, z], tip(k, z), tip(k + 1, z)],
            undefined,
            [0.97, 0.664, 0.877],
          );
        }
        inlay(f, post, x, y, x + 0.082 * Math.cos(x * 4), y + 0.074 * Math.sin(x * 4), z + 0.002, 0.009);
      }
    f.box(smoke, 0, 1.163, 0.288, 1.853, 0.067, 0.684, 0.289);
    for (let i = -3; i <= 3; i++) f.box(i % 2 ? oak : post, 0.256 * i, 1.197, 0.302, 0.249, 0.034, 0.641, 0.289);
    f.box(iron, 0, 1.097, 0.605, 1.868, 0.059, 0.065);
  }
  function annex(f, m) {
    f.box(granite, 0, 0.234, 0.243, 1.579, 0.33, 0.532);
    f.box(m.plaster, 0, 0.924, 0.211, 1.477, 1.117, 0.489);
    for (const d of both) {
      const a = d * 0.702;
      f.box(post, a, 0.936, 0.434, 0.103, 1.127, 0.107);
      casement(f, d * 0.315, 0.976, 0.456, 0.419, 0.714, d < 0 && m.lit);
      const end = new Form();
      casement(end, 0, 0.968, 0, 0.197, 0.623, m.lit);
      m.kit.append(f, end, d * 0.74, 0, 0.207, d);
      f.beam(post, [d * 0.796, 1.651, 0], [d * 0.796, 1.422, 0.572], 0.075);
    }
    f.box(m.paint, 0, 0.922, 0.471, 0.062, 1.114, 0.07);
    f.box(smoke, 0, 1.427, 0.534, 1.688, 0.091, 0.128);
    for (const d of both) {
      const x = 0.734 * d,
        a = d > 0 ? 0.452 : 0,
        b = 0.452 - a;
      f.face(post, [
        [x, 1.45, a],
        [x, 1.45, b],
        [x, 1.674 - b * 0.375, b],
        [x, 1.674 - a * 0.375, a],
      ]);
    }
    f.face(
      m.slate,
      [
        [-0.837, 1.471, 0.586],
        [0.837, 1.471, 0.586],
        [0.805, 1.697, 0],
        [-0.805, 1.697, 0],
      ],
      [
        [0, 0],
        [0.62, 0],
        [0.62, 0.37],
        [0, 0.37],
      ],
      [0.981, 0.965, 0.534, 0.526],
    );
    f.box(pewter, 0, 1.461, 0.576, 1.71, 0.042, 0.061);
  }
  function windows(f, m, side, level, half, l, h) {
    const street = !level && !side,
      single = side % 2 === 1;
    const wing = level ? 0 : side === 1 ? m.right : side === 3 ? m.left : 0;
    if (wing === 4) return annex(f, m);
    if (wing === 3) return firewood(f);
    if (wing === 2) casks(f, m);
    if (wing === 1) planter(f, m);
    frame(f, m, half, l, h, street, single);
    if (street) porch(f, m);
    const style = side && m.pane > 1 ? (m.pane === 2 && side === 2 ? 2 : 0) : m.pane;
    const y = level ? l + 0.648 : 1.102;
    const x = street ? 0.611 : half * 0.492;
    const w = single ? 0.582 : 0.477;
    const high = level ? 0.693 : wing ? 0.552 : 0.768;
    for (const slot of single ? [0] : street ? [1] : both) {
      const a = x * slot;
      const lit = m.lit && (!side || (side + level + slot + m.at) % 3 !== 0);
      if (style === 2) lancet(f, a, y, w, high, lit);
      else if (style === 3) oriel(f, a, y, w, high, lit, m);
      else {
        casement(f, a, y, 0, w, high, lit);
        if (style === 1) shutters(f, a, y, w, high, m.paint);
      }
    }
    if (style === 4) balcony(f, street ? x : 0, street ? 0.423 : l + 0.079, street ? 0.924 : 2.064, m);
  }
  function shell(f, m) {
    f.box(granite, 0, 0.201, origin, 2.442, 0.277, 2.354);
    f.box(cut, 0, 0.341, origin, 2.489, 0.091, 2.377);
    // An upper storey is jettied by 33 mm on each side. Each facade
    // ends at a common corner post rather than adding a second post.
    for (let i = 0; i < m.levels; i++) {
      const dx = 1.15 + i * 0.033,
        dz = 1.1 + i * 0.033;
      const a = i ? rails[i - 1] : 0.359,
        b = rails[i],
        h = b - a;
      f.box(m.plaster, 0, a + h / 2, origin, 2 * dx, h, 2 * dz);
      f.box(m.frame ? smoke : block, 0, b - 0.053, origin, 2 * dx + 0.153, 0.113, 2 * dz + 0.141);
      f.box(m.frame ? oak : cut, 0, b + 0.012, origin, 2 * dx + 0.182, 0.038, 2 * dz + 0.194);
      for (const d of both)
        for (const q of both) {
          const x = d * (dx - 0.021),
            z = origin + q * (dz - 0.021);
          if (m.frame) {
            f.box(post, x, a + 0.5 * h, z, 0.126, h - 0.058, 0.129);
            f.box(m.frame === 3 ? m.paint : oak, x, b - 0.188, z, 0.168, 0.146, 0.171);
          } else {
            for (let j = 0; j < 4; j++) {
              const y = a + 0.246 * h * j;
              f.box(
                j % 2 ? block : ashlar,
                x - 0.034 * d,
                y + h * 0.119,
                z - 0.034 * q,
                j % 2 ? 0.304 : 0.204,
                0.234 * h,
                j % 2 ? 0.198 : 0.314,
              );
            }
          }
        }
      for (let side = 0; side < 4; side++) {
        const panel = new Form();
        windows(panel, m, side, i, side % 2 ? dz : dx, a, h);
        m.kit.append(f, panel, [0, dx, 0, -dx][side], 0, origin + [dz, 0, -dz, 0][side], side);
      }
    }
  }

  // Roof points use a local origin at the centre of the wall plate.
  // These quarter turns preserve vertex winding and slate direction.
  const snow = tile(1, 0xd7edfa, 1.45);
  const quarter = (q, x, y, z) =>
    q === 0 ? [x, y, z] : q === 1 ? [z, y, -x] : q === 2 ? [-x, y, -z] : [-z, y, x];
  function eye(f, r, y, z, lit) {
    const at = (a, k, depth) => [Math.cos(a) * r * k, y + Math.sin(a) * r * k, z + depth];
    for (let j = 0; j < 12; j++) {
      const a = (j * pi) / 6,
        b = ((j + 1) * pi) / 6;
      f.face(
        lite(lit),
        [[0, y, z + 0.036], at(a, 0.91, 0.036), at(b, 0.91, 0.036)],
        undefined,
        [1.34, 0.69, 0.754],
      );
      f.face(
        ashlar,
        [at(a, 0.875, 0.08), at(a, 1.163, 0.087), at(b, 1.163, 0.087), at(b, 0.875, 0.08)],
        undefined,
        [0.568, 1.16, 1.09, 0.688],
      );
      f.face(block, [at(a, 1.163, 0.087), at(a, 1.163, 0), at(b, 1.163, 0), at(b, 1.163, 0.087)]);
      f.face(char, [at(a, 0.875, 0.013), at(a, 0.875, 0.08), at(b, 0.875, 0.08), at(b, 0.875, 0.013)]);
      if (!(j % 2)) {
        const l = at(a, 0.883, 0.067);
        inlay(f, post, 0, y, l[0], l[1], 0.064, 0.023);
      }
    }
    diamond(f, trim, 0, y, z + 0.084, r * 0.25, r * 0.223);
  }
  function gable(f, m, q, a, b) {
    const end = new Form(),
      h = m.rise;
    const face = b - 0.192;
    end.face(
      m.plaster,
      [
        [-a, 0, 0],
        [a, 0, 0],
        [0, h, 0],
      ],
      undefined,
      [0.683, 0.798, 0.827],
    );
    end.box(post, 0, 0.076, 0.029, a * 2 - 0.131, 0.096, 0.122);
    const eyeY = h * 0.347;
    const r = Math.min(0.276, h * 0.183);
    for (const d of both) {
      end.beam(post, [d * (a - 0.042), 0.02, 0.038], [0, h - 0.052, 0.038], 0.093, 0.094);
      end.beam(honey, [d * (a - 0.19), 0.033, 0.046], [d * 0.387, h * 0.574, 0.051], 0.046, 0.071);
      const right = d * a * 0.355;
      end.box(m.frame === 3 ? m.paint : oak, right, h * 0.325, 0.022, 0.085, h * 0.589, 0.092);
      // The front and back verge boards cover the thickness of the
      // returning soffit. Their projecting tips reach the actual gutter.
      end.beam(smoke, [d * (a + 0.021), -0.046, 0.19], [0, h - 0.036, 0.19], 0.107, 0.103);
      end.beam(oak, [d * (a + 0.023), 0.004, 0.238], [0, h + 0.018, 0.238], 0.06, 0.03);
      end.beam(trim, [d * (a - 0.037), -0.092, 0.231], [0, h - 0.114, 0.231], 0.016, 0.024);
      for (let j = 1; j < 5; j++)
        diamond(end, trim, d * (1 - j / 5) * a, (j * h) / 5 + 0.008, 0.255, 0.027, 0.031);
    }
    eye(end, r, eyeY, 0, m.lit);
    const low = eyeY + r * 1.151;
    end.box(post, 0, (low + h) / 2, 0.03, 0.105, h - low + 0.024, 0.109);
    diamond(end, m.paint, 0, h - 0.107, 0.247, 0.108, 0.174);
    diamond(end, trim, 0, h - 0.097, 0.252, 0.059, 0.108);
    m.kit.append(f, end, ...quarter(q, 0, 0, face), q);
  }
  function gutter(f, m, q, a, b) {
    const band = (material, y, z, width, depth, len = a) =>
      f.beam(material, quarter(q, -len, y, z), quarter(q, len, y, z), width, depth);
    band(smoke, -0.055, b - 0.017, 0.111, 0.116);
    band(m.winter ? snow : pewter, 0.002, b + 0.037, 0.044, 0.062, a + 0.008);
    for (let j = -2; j <= 2; j++) {
      const x = j * a * 0.41;
      f.beam(oak, quarter(q, x, -0.146, b - 0.159), quarter(q, x, -0.086, b - 0.028), 0.055, 0.071);
    }
  }
  function ridge(f, m, q, a) {
    const cap = (mat, y, r) => f.beam(mat, quarter(q, -a, y, 0), quarter(q, a, y, 0), r, r);
    cap(smoke, m.rise + 0.021, 0.122);
    cap(m.winter ? snow : m.slate, m.rise + 0.084, 0.068);
    for (const d of both) {
      const [x, y, z] = quarter(q, d * (a - 0.138), m.rise + 0.051, 0);
      f.box(bronze, x, y, z, q % 2 ? 0.149 : 0.033, 0.129, q % 2 ? 0.033 : 0.149);
    }
  }
  function sloping(f, m, dx, dz) {
    const endOn = m.roof === 1,
      a = endOn ? dz : dx,
      b = endOn ? dx : dz,
      h = m.rise;
    for (const q of endOn ? [1, 3] : [0, 2]) {
      const p = (x, y, z) => quarter(q, x, y, z);
      const pts = [p(-a, 0, b), p(a, 0, b), p(a, h, 0), p(-a, h, 0)];
      f.face(m.slate, pts, undefined, [0.746, 0.821, 1.046, 1.109]);
      f.face(smoke, pts.map(([x, y, z]) => [x, y - 0.031, z]).reverse());
      gutter(f, m, q, a, b);
    }
    for (const q of endOn ? [0, 2] : [1, 3]) gable(f, m, q, b, a);
    ridge(f, m, +endOn, a + 0.068);
  }
  // Each of the two planes on one cross gable stops exactly at its
  // valley. No buried rectangular roof slices or overlapping tile sheets.
  function crossed(f, m, dx, dz) {
    const peak = [0, m.rise, 0];
    for (let q = 0; q < 4; q++) {
      const a = q % 2 ? dz : dx,
        b = q % 2 ? dx : dz;
      gable(f, m, q, a, b);
      const nose = quarter(q, 0, m.rise, b);
      for (const d of both) {
        const low = quarter(q, a * d, 0, b);
        const face = d === 1 ? [low, peak, nose] : [low, nose, peak];
        f.face(
          m.slate,
          face,
          [
            [d < 0 ? 0.581 : 0, 0],
            [0, 1],
            [0.581, 1],
          ],
          [0.627, 0.974, 1.087],
        );
        f.face(smoke, face.map(([x, y, z]) => [x, y - 0.044, z]).reverse());
        if (d === 1) f.beam(pewter, low, peak, 0.042, 0.049);
      }
    }
    ridge(f, m, 0, dx + 0.058);
    ridge(f, m, 1, dz + 0.058);
  }
  // The short hipped ends meet the long slopes below a pair of clipped
  // gables. A tower uses this same cut as an apron under its octagon.
  function hipped(f, m, dx, dz, tower = false) {
    const h = tower ? 0.603 : m.rise,
      topX = tower ? 0.671 : 0.646;
    const topZ = tower ? 0.644 : dz * 0.365,
      hip = tower ? h : h * 0.635;
    for (let q = 0; q < 4; q++) {
      const side = q % 2,
        a = side ? dz : dx,
        b = side ? dx : dz;
      const top = side ? topZ : topX,
        back = side ? topX : topZ;
      const p = (x, y, z) => quarter(q, x, y, z);
      const cap = (i) => p(i * top, hip, back);
      const edge = (i) => p(i * a, 0, b);
      const u = (a - top) / (2 * a),
        v = tower ? 0.461 : hip / m.rise;
      if (side || tower) {
        f.face(
          m.slate,
          [edge(-1), edge(1), cap(1), cap(-1)],
          [
            [0, 0],
            [1, 0],
            [1 - u, v],
            [u, v],
          ],
          [0.71, 0.813, 1.06, 1],
        );
        if (!tower) {
          f.face(m.plaster, [cap(-1), cap(1), p(0, h, back)], undefined, [0.69, 0.82, 1.07]);
          f.beam(post, cap(-1), cap(1), 0.093);
          for (const i of both) f.beam(oak, cap(i), p(0, h, back), 0.077);
          f.beam(smoke, p(0, hip, back), p(0, h, back), 0.076);
        }
      } else {
        const high = (i) => p(i * top, m.rise, 0);
        // Two trapezoids share UVs and the exact upper line of the hip.
        f.face(
          m.slate,
          [edge(-1), edge(1), cap(1), cap(-1)],
          [
            [0, 0],
            [1, 0],
            [1 - u, v],
            [u, v],
          ],
          [0.71, 0.813, 0.924, 0.934],
        );
        f.face(
          m.slate,
          [cap(-1), cap(1), high(1), high(-1)],
          [
            [u, v],
            [1 - u, v],
            [1 - u, 1],
            [u, 1],
          ],
          [0.934, 0.924, 1.09, 1.086],
        );
      }
      f.beam(m.winter ? snow : pewter, edge(1), cap(1), 0.075);
      gutter(f, m, q, a, b);
    }
    if (!tower) ridge(f, m, 0, topX + 0.082);
  }
  function tower(f, m, dx, dz) {
    hipped(f, m, dx, dz, true);
    f.box(m.frame ? post : ashlar, 0, 0.612, 0, 1.394, 0.133, 1.354);
    const head = m.crown === 4 ? 0.361 : 0.083;
    const at = (k, h, r) => [r * Math.sin(((k - 0.5) * pi) / 4), h, r * Math.cos(((k - 0.5) * pi) / 4)];
    for (let q = 0; q < 8; q++) {
      const ring = (c, y, b, h, a) =>
        f.face(
          c,
          [at(q, y, b), at(q + 1, y, b), at(q + 1, h, a), at(q, h, a)],
          undefined,
          [0.733, 0.73, 1.086, 1.024],
        );
      ring(m.plaster, 0.643, 0.703, 1.271, 0.703);
      const bay = new Form();
      const lit = m.lit && q % 3 !== 1;
      bay.box(char, 0, 0.946, 0, 0.281, 0.429, 0.048);
      strip(bay, lite(lit), 0, 0.939, 0.026, 0.208, 0.346, lit ? amber : cool);
      strip(bay, post, 0, 0.939, 0.031, 0.033, 0.36);
      strip(bay, post, 0, 0.986, 0.033, 0.217, 0.031);
      bay.box(cut, 0, 0.736, 0.017, 0.352, 0.071, 0.089);
      m.kit.append(f, bay, ...at(q + 0.5, 0, 0.651), q * 0.5);
      f.beam(m.paint, at(q, 0.66, 0.699), at(q, 1.267, 0.699), 0.071);
      ring(post, 1.188, 0.731, 1.246, 0.878);
      ring(pewter, 1.246, 0.878, 1.292, 0.879);
      ring(m.slate, 1.292, 0.879, 1.504, 0.537);
      ring(m.slate, 1.504, 0.537, m.rise, head);
      f.beam(bronze, at(q, 1.292, 0.879), at(q, 1.504, 0.539), 0.024);
      f.beam(bronze, at(q, 1.504, 0.539), at(q, m.rise, head), 0.022);
    }
    if (m.crown === 4) f.box(post, 0, m.rise + 0.004, 0, 0.681, 0.123, 0.681);
    else f.rod(m.winter ? snow : trim, 0, m.rise + 0.036, 0, 0.194, 0.164, 0.194);
  }

  // The charter hangs outside the left jamb. An unmodified residence
  // has different setbacks from a designed one. Both variants leave
  // the step, lamp and the full width of the door unobstructed.
  function seal(f, t) {
    if (!(t.l > 1)) return;
    const smith = t.permit === 1,
      trade = t.permit === 2;
    const grade = gradeOf(t);
    const postX = t.craft ? -1.122 : -1.155 - 0.0495 * grade;
    const wall = t.craft ? origin + 1.1 : 0.89 + 0.062 * grade;
    const x = -1.363,
      y = 1.233,
      z = wall + 0.46;
    const s = 0.791 + 0.108 * (t.l - 2);
    const field = alloy(smith ? 0x8f2a22 : trade ? 0x165780 : B.colors[t.c]);
    const border = t.l === 2 ? pewter : trim;
    const symbol = alloy(t.l === 4 ? 0xffd37a : 0xfee3b8);
    const a = [postX, 1.608, wall],
      b = [x, 1.608, z];
    f.box(iron, postX, 1.463, wall + 0.073, 0.081, 0.357, 0.11);
    f.beam(iron, a, b, 0.073);
    f.beam(bronze, [postX, 1.363, wall + 0.099], [x, 1.609, z - 0.015], 0.045);
    f.box(iron, x, 1.608, z, 0.589 * s, 0.06, 0.07);
    for (const d of both) {
      const mark = x + 0.142 * s * d;
      f.box(border, mark, 1.498, z, 0.024, 0.229, 0.028);
      f.box(border, x + d * 0.273 * s, 1.608, z, 0.039, 0.079, 0.083);
    }
    // A brass bevel returns over the edge of a thick wooden escutcheon.
    const outline = [
      [0, -0.267],
      [0.172, -0.149],
      [0.231, -0.026],
      [0.231, 0.182],
      [0, 0.227],
      [-0.231, 0.182],
      [-0.231, -0.026],
      [-0.172, -0.149],
    ];
    const edge = (i, k, d) => [x + k * s * outline[i % 8][0], y + k * s * outline[i % 8][1], z + d];
    for (let i = 0; i < 8; i++) {
      f.face(oak, [edge(i, 1, -0.037), edge(i + 1, 1, -0.037), edge(i + 1, 1, 0.017), edge(i, 1, 0.017)]);
      f.face(border, [
        edge(i, 1, 0.017),
        edge(i + 1, 1, 0.017),
        edge(i + 1, 0.876, 0.046),
        edge(i, 0.876, 0.046),
      ]);
      f.face(
        field,
        [[x, y, z + 0.036], edge(i, 0.885, 0.036), edge(i + 1, 0.885, 0.036)],
        undefined,
        [1.27, 0.739, 0.779],
      );
      f.face(post, [[x, y, z - 0.037], edge(i + 1, 1, -0.037), edge(i, 1, -0.037)]);
    }
    const line = (u, v, a, b, w) =>
      inlay(f, symbol, x + u * s, y + v * s, x + a * s, y + b * s, z + 0.053, w * s);
    const point = (u, v) => [x + u * s, y + v * s, z + 0.057];
    if (smith) {
      // Forging hammer above the anvil horn.
      line(-0.117, 0.019, 0.068, 0.099, 0.031);
      line(0.039, 0.153, 0.104, 0.047, 0.063);
      f.face(symbol, [point(-0.087, -0.052), point(0.067, -0.052), point(0.168, 0.002), point(-0.158, 0.002)]);
      line(-0.013, -0.102, -0.013, -0.043, 0.089);
      line(-0.119, -0.104, 0.099, -0.104, 0.032);
    } else if (trade) {
      // Beam, pin and hanging scales, readable from either corner.
      line(0, -0.129, 0, 0.119, 0.023);
      line(-0.158, 0.074, 0.158, 0.074, 0.021);
      line(-0.087, -0.114, 0.087, -0.114, 0.031);
      for (const d of both) {
        const u = d * 0.105;
        for (const side of both) line(u, 0.084, u + side * 0.068, -0.025, 0.013);
        f.face(symbol, [point(u, -0.073), point(u + 0.071, -0.026), point(u - 0.071, -0.026)]);
      }
      diamond(f, symbol, x, y + 0.116 * s, z + 0.061, 0.032, 0.035);
    } else {
      for (let i = 0; i < 4; i++)
        line(0, 0, 0.138 * Math.cos((i * pi) / 2), 0.138 * Math.sin((i * pi) / 2), 0.034);
      diamond(f, symbol, x, y, z + 0.062, 0.097 * s, 0.096 * s);
    }
    if (t.l >= 3) {
      for (const d of both) {
        diamond(f, symbol, x + d * 0.174 * s, y + 0.132 * s, z + 0.06, 0.018, 0.021);
        f.beam(border, [x, 1.674, z], [x + d * 0.175, 1.608, z], 0.021);
      }
      f.rock(symbol, x, 1.676, z, 0.069, 0.106, 0.059);
    }
    if (t.l === 4) {
      for (const d of both) {
        const foot = x + d * 0.196;
        f.face(field, [
          [foot - 0.046, 0.904, z - 0.024],
          [foot + 0.046, 0.904, z - 0.023],
          [foot + 0.046, 1.196, z - 0.056],
          [foot - 0.046, 1.196, z - 0.056],
        ]);
        f.beam(border, [foot, 1.121, z - 0.055], [foot, 1.218, z], 0.028);
        diamond(f, symbol, foot, 0.958, z - 0.017, 0.027, 0.04);
      }
      f.rock(trim, x, y - 0.259, z, 0.051, 0.092, 0.05);
    }
  }

  // An attic window has cheeks cut to the slope below, with the front
  // sill just proud of the tiling. No floating eaves on the tower skirt.
  function dormer(f, m, scale, slope) {
    const a = 0.236 * scale,
      h = 0.419 * scale,
      u = 0.586 * scale;
    f.box(m.plaster, 0, h * 0.49, -0.056, 2 * a, h * 1.115, 0.114);
    f.face(m.plaster, [
      [-a, h, 0.002],
      [a, h, 0.002],
      [0, u, 0.002],
    ]);
    casement(f, 0, h * 0.529, 0.006, a * 1.194, h * 0.769, m.lit);
    for (const d of both) {
      const x = a * d,
        reach = (h + 0.02) / slope;
      const floor = [x, -0.027, 0],
        front = [x, h, 0],
        back = [x, h, -reach];
      f.face(m.plaster, d > 0 ? [floor, back, front] : [floor, front, back]);
      const lip = 1.271 * x,
        ridge = [0, u, 0.112],
        eave = [lip, h, 0.112];
      const end = [lip, h, -reach],
        apex = [0, u, -(u + 0.019) / slope];
      f.face(
        m.slate,
        d > 0 ? [eave, end, apex, ridge] : [end, eave, ridge, apex],
        [
          [0, 0],
          [0.259, 0],
          [0.259, 0.168],
          [0, 0.168],
        ],
        [0.877, 0.924, 1, 1.061],
      );
      f.beam(post, eave, ridge, 0.059);
      f.beam(oak, eave, end, 0.041);
      f.box(post, x, h * 0.492, 0.013, 0.045, h, 0.052);
    }
  }
  function roofLights(f, m, dx, dz) {
    for (const d of both) {
      const q = m.roof === 1 || m.roof === 3 ? (d > 0 ? 1 : 3) : 0;
      const side = q % 2;
      const reach = side ? dx : dz;
      const pitch = m.roof === 4 ? 0.603 / (dz - 0.644) : m.rise / reach;
      const depth = reach * [0.657, 0.681, 0.654, 0.543, 0.911][m.roof];
      const x = m.roof === 3 ? -d * 0.997 : d * (m.roof === 4 ? 0.475 : 0.534);
      const y = pitch * (reach - depth);
      const lamp = new Form();
      dormer(lamp, m, [1, 1.09, 0.977, 0.857, 0.707][m.roof], pitch);
      m.kit.append(f, lamp, ...quarter(q, x, y, depth), q);
    }
  }
  function vane(f, y) {
    const rail = y + 0.422;
    f.rod(pewter, 0, y + 0.427, 0, 0.047, 0.931, 0.047);
    f.turn(
      bronze,
      0,
      y,
      0,
      [
        [0.049, 0.093],
        [0.187, 0.082],
        [0.228, 0.044],
        [0.342, 0.036],
        [0.397, 0.079],
      ],
      1,
      8,
    );
    f.box(trim, 0, rail, 0, 1.058, 0.039, 0.051);
    // A brass cutter on the wind. Hollow of the two sails meets at
    // a sheet-metal fold, with the hull projecting on both sides.
    for (const d of both) {
      const raised = d > 0 ? trim : bronze;
      const sheet = (c, points) =>
        f.face(
          c,
          (d > 0 ? points : points.reverse()).map(([x, a, z]) => [x, y + a, d * z]),
        );
      sheet(raised, [
        [0.377, 0.315, 0.018],
        [0.69, 0.422, 0.018],
        [0.377, 0.529, 0.018],
      ]);
      sheet(raised, [
        [-0.569, 0.289, 0.017],
        [-0.312, 0.372, 0.017],
        [-0.312, 0.471, 0.017],
        [-0.569, 0.552, 0.017],
      ]);
      sheet(bronze, [
        [-0.248, 0.487, 0.012],
        [0.238, 0.487, 0.012],
        [0.384, 0.594, 0.013],
        [-0.363, 0.594, 0.013],
      ]);
      sheet(raised, [
        [-0.283, 0.636, 0.017],
        [-0.035, 0.61, 0.019],
        [-0.035, 0.971, 0.018],
      ]);
      sheet(raised, [
        [0.025, 0.611, 0.015],
        [0.254, 0.663, 0.042],
        [0.025, 0.849, 0.015],
      ]);
    }
    f.box(trim, 0, y + 0.589, 0, 0.748, 0.035, 0.042);
    f.rock(trim, 0, y + 0.975, 0, 0.089, 0.096, 0.091);
  }
  function belfry(f, y, m) {
    f.box(post, 0, y + 0.114, 0, 0.639, 0.127, 0.641);
    f.box(cut, 0, y + 0.176, 0, 0.698, 0.076, 0.708);
    f.beam(iron, [-0.263, y + 0.609, 0], [0.263, y + 0.609, 0], 0.044);
    f.rock(bronze, 0, y + 0.297, 0, 0.089, 0.109, 0.086);
    f.turn(
      trim,
      0,
      y,
      0,
      [
        [0.354, 0.062],
        [0.315, 0.175],
        [0.344, 0.175],
        [0.405, 0.126],
        [0.499, 0.112],
        [0.544, 0.08],
        [0.572, 0.043],
        [0.638, 0.036],
      ],
      1,
      10,
    );
    for (let q = 0; q < 4; q++) {
      const p = (d, h, r) => quarter(q, d * r, y + h, r);
      f.beam(m.paint, p(1, 0.158, 0.264), p(1, 0.667, 0.264), 0.079);
      f.face(
        m.slate,
        [p(-1, 0.673, 0.407), p(1, 0.673, 0.407), p(1, 0.979, 0.044), p(-1, 0.979, 0.044)],
        [
          [0, 0],
          [0.369, 0],
          [0.216, 0.223],
          [0.15, 0.223],
        ],
      );
      f.beam(bronze, p(1, 0.673, 0.407), p(1, 0.979, 0.044), 0.03);
    }
    f.box(m.winter ? snow : oak, 0, y + 0.649, 0, 0.793, 0.068, 0.787);
    f.rod(trim, 0, y + 1.033, 0, 0.051, 0.215, 0.051);
    f.rock(trim, 0, y + 1.136, 0, 0.111, 0.214, 0.111);
  }
  function build(f, t, season, kit) {
    const m = measure(t);
    const design = {
      ...m,
      kit,
      season,
      at: t.at || 0,
      winter: season === 3,
      lit: !!t.h,
      plaster: walls[m.wall],
      color: B.colors[t.c],
      paint: tile(0, B.colors[t.c], 1.732),
      slate: kit.slates[t.c],
    };
    shell(f, design);
    seal(f, t);
    if(t.craft?.length>9&&B.architect.pattern(t.craft))Art.faience.house(f,t);
    const top = new Form();
    const dx = 1.342 + (m.levels - 1) * 0.033,
      dz = dx - 0.05;
    [sloping, sloping, hipped, crossed, tower][m.roof](top, design, dx, dz);
    if (m.crown === 1) {
      const [x, y, z] = flue(m),
        h = 1.317;
      kit.chimney(f, x, y - h * 0.504 - 0.058, z, 0.316, h);
    }
    if (m.crown === 2) roofLights(top, design, dx, dz);
    if (m.crown === 3) vane(top, m.rise);
    if (m.crown === 4) belfry(top, m.rise, design);
    kit.append(f, top, 0, m.eaves, origin);
  }
  return { build, height, vent, seal };
})();
