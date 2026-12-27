"use strict";
// Landmarks of the three drowned roads. Spans, apertures, and the footprint
// of a locked room all follow the walk graph in trail.js.
(() => {
  const { T, pi, tau, Form, lit, alloy, tile, polar, band, random, ice } = Art;
  const { half, link, span } = FrostTrail;
  const bronze = alloy(0x916236),
    gold = alloy(0xeac77b),
    iron = alloy(0x32303d);
  const oak = tile(0, 0xa97752),
    dark = tile(0, 0x5b4240),
    stone = tile(2, 0x6f7485),
    moss = tile(2, 0x637864);
  const glow = [0x83ffd3, 0xff8c3d, 0x8fdfff];
  // Inlay the chapter symbol and individual split paving stones over the biome
  // pigment. One texture per journey, shared by all nine floors.
  function paving(n) {
    const map = Art.texture(1024, (c, size) => {
      const rng = random(380 + n),
        source = Art.maps[1].image,
        s = source.width / 2;
      const mark = (i, u, k) => {
        c.save();
        c.translate(size / 2, size / 2);
        c.rotate(u);
        c.globalAlpha = k;
        c.drawImage(
          source,
          (i % 2) * s,
          Math.floor(i / 2) * s,
          s,
          s,
          -size * 0.76,
          -size * 0.76,
          size * 1.52,
          size * 1.52,
        );
        c.restore();
      };
      mark(1, -0.23, 1);
      mark([1, 2, 3][n], 0.32, [0.47, 0.52, 0.66][n]);
      c.fillStyle = ["#2038318f", "#361e1a87", "#2023457e"][n];
      c.fillRect(0, 0, size, size);
      c.translate(512, 512);
      const edge = (x, y, w, h) => {
        c.fillStyle =
          rng() > 0.48 ? "rgba(215,233,230," + rng() * 0.069 + ")" : "rgba(7,5,8," + rng() * 0.152 + ")";
        c.beginPath();
        c.roundRect(x, y, w, h, 1 + rng() * 4);
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = "#110f1982";
        c.stroke();
        c.strokeStyle = "#c5deed40";
        c.beginPath();
        c.moveTo(x + 3, y + h - 5);
        c.lineTo(x + 3, y + 3);
        c.lineTo(x + w - 3, y + 3);
        c.stroke();
      };
      const step = [64, 56, 80][n];
      for (let j = -10; j < 10; j++)
        for (let i = -9; i < 8; i++)
          edge(i * step * 1.42 + (j % 2) * step * 0.71, j * step, step * 1.42, step);
      const ring = (radius, width, color) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(0, 0, radius, 0, tau);
        c.stroke();
      };
      const ink = "#100e1990",
        trim = ["#d7c18d92", "#dba361a4", "#bdd7f5ab"][n];
      ring(294, 41, ink);
      ring(274, 3, trim);
      ring(278, 1, trim);
      ring(313, 2, trim);
      for (let i = 0; i < 80; i++) {
        c.rotate(tau / 80);
        c.fillStyle = trim;
        c.fillRect(-1, 279, 2, i % 5 ? 12 : 31);
        if (i % 5 === 0) {
          c.beginPath();
          c.moveTo(-13, 313);
          c.lineTo(0, 346);
          c.lineTo(13, 313);
          c.lineTo(0, 303);
          c.closePath();
          c.fill();
        }
      }
      ring(161, 4, ink);
      ring(170, 1.5, trim);
      ring(149, 2, trim);
      const rays = [3, 8, 6][n];
      for (let i = 0; i < rays; i++) {
        c.rotate(tau / rays);
        c.strokeStyle = trim;
        c.lineWidth = 3;
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(-20, 95);
        if (!n) {
          c.bezierCurveTo(-90, 142, -41, 201, 0, 249);
          c.bezierCurveTo(54, 205, 80, 139, 20, 95);
        } else {
          c.lineTo(-27, 166);
          c.lineTo(0, i % 2 && n === 1 ? 203 : 250);
          c.lineTo(27, 166);
          c.lineTo(20, 95);
        }
        c.lineTo(0, 40);
        c.closePath();
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(0, 51);
        c.lineTo(0, 180);
        c.stroke();
        if (n === 2) {
          c.beginPath();
          c.moveTo(-49, 201);
          c.lineTo(0, 163);
          c.lineTo(49, 201);
          c.stroke();
        }
      }
      const g = c.createRadialGradient(0, 0, 290, 0, 0, 633);
      g.addColorStop(0, "#0c0a1400");
      g.addColorStop(0.67, "#10101c46");
      g.addColorStop(1, "#080616e5");
      c.fillStyle = g;
      c.fillRect(-512, -512, 1024, 1024);
      // Pits and chipped tile edges catch the sidelighting.
      for (let i = 0; i < 13573; i++) {
        const x = rng() * 1024 - 512,
          z = rng() * 1024 - 512,
          r = 0.67 + Math.pow(rng(), 6) * 6.7;
        c.fillStyle = "#e5d9d533";
        c.fillRect(x, z, r, r * 0.6);
        c.fillStyle = "#110f1aaa";
        c.fillRect(x + 0.7, z + 0.8, r, r * 0.63);
      }
    });
    map.anisotropy = 4;
    const material = new T.MeshPhongMaterial({ map, vertexColors: true, specular: 0x161922, shininess: 18 });
    return { material, tint: 0xffffff };
  }
  function stones(f, n, base, rand) {
    const edge = half + 0.19,
      cut = edge - 1.52;
    const outline = [
      [cut, edge],
      [edge, cut],
      [edge, -cut],
      [cut, -edge],
      [-cut, -edge],
      [-edge, -cut],
      [-edge, cut],
      [-cut, edge],
    ];
    const fill = tile(2, [0x84948a, 0x806b60, 0x8a9bba][n]);
    const trim = tile(5, [0xb09062, 0x926343, 0x95b6d6][n]);
    for (let i = 0; i < 8; i++) {
      const [x, z] = outline[i],
        [u, v] = outline[(i + 1) % 8];
      f.face(
        base,
        [
          [0, 0, 0],
          [x, 0, z],
          [u, 0, v],
        ],
        [
          [0.5, 0.5],
          [0.5 + x / 13, 0.5 - z / 13],
          [0.5 + u / 13, 0.5 - v / 13],
        ],
      );
      const a = Math.atan2(v - z, u - x),
        run = Math.hypot(u - x, v - z);
      const bricks = Math.ceil(run / 1.33);
      for (let j = 0; j < bricks; j++) {
        const k = (j + 0.5) / bricks,
          w = run / bricks;
        const xx = x + (u - x) * k,
          zz = z + (v - z) * k;
        f.box(fill, xx, -0.37, zz, w - 0.016, 0.79, 0.37, 0, -a);
        f.box(trim, xx * 0.96, 0.012, zz * 0.96, w * 0.96, 0.027, 0.047, 0, -a);
        if (j % 2) f.box(trim, xx * 0.983, -0.12, zz * 0.983, 0.08, 0.3, 0.52, 0, -a);
      }
      for (const [y, h, w, color] of [
        [-1.02, 0.62, 0.41, stone],
        [-1.34, 0.18, 0.64, trim],
        [-3.73, 4.68, 0.46, tile(2, 0x505663)],
      ]) {
        f.box(color, (x + u) / 2, y, (z + v) / 2, run + 0.058, h, w, 0, -a);
      }
    }
    for (let i = 0; i < 82; i++) {
      const a = rand() * tau,
        r = 2 + rand() * 4.07;
      const size = rand() ** 3 * 0.26 + 0.035;
      f.rock(
        rand() > 0.5 ? fill : stone,
        r * Math.sin(a),
        0.002,
        r * Math.cos(a),
        size,
        0.44 * size,
        size * 0.77,
        0,
        a,
      );
    }
  }
  function deer(f, x, z, k) {
    // Split tines either side of a verdigris disc.
    f.rod(moss, x, k * 0.5, z, 0.64, k, 0.64);
    f.rod(bronze, x, k, z, 0.81, 0.23, 0.81);
    f.hoop(bronze, x, k + 0.5, z, 0.46, 0.066);
    f.orb(lit(0x6adfa3), x, k + 0.51, z, 0.37, 0.37, 0.37);
    for (const s of [-1, 1]) {
      const point = (w, h, r) => [x + s * w, k + h, z, r];
      f.sweep(
        tile(0, 0xc9b07c),
        [
          point(0.13, 0.16, 0.113),
          point(0.6, 0.4, 0.083),
          point(0.88, 0.84, 0.08),
          point(0.79, 1.29, 0.059),
          point(0.91, 1.78, 0.004),
        ],
        6,
      );
      f.sweep(gold, [point(0.78, 0.77, 0.059), point(1.25, 1.15, 0.044), point(1.3, 1.62, 0.004)], 5);
      f.sweep(gold, [point(0.81, 1.3, 0.042), point(0.48, 1.68, 0.004)], 5);
      f.sweep(gold, [point(0.6, 0.4, 0.056), point(1.09, 0.5, 0.033), point(1.37, 0.79, 0.004)], 5);
    }
  }
  function cauldron(f, x, z, h) {
    f.turn(
      iron,
      x,
      0,
      z,
      [
        [0, 0.69],
        [0.39, 0.52],
        [h * 0.67, 0.41],
        [h, 0.68],
        [h + 0.12, 0.68],
        [h + 0.12, 0.49],
        [0.8 * h, 0.32],
      ],
      1,
      10,
    );
    for (const k of [0.05, 0.52, 0.96])
      f.rod(bronze, x, h * k, z, k > 0.8 ? 1.38 : 1.24, 0.13, k > 0.8 ? 1.38 : 1.24);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        xx = x + Math.sin(a) * 0.46,
        zz = z + Math.cos(a) * 0.46;
      f.light(0xff570a, xx, h * 0.62, zz, 0.055, h * 0.3, 0.11, 0, a);
      f.tip(
        lit(i % 2 ? 0xff6319 : 0xffb439),
        x + 0.24 * Math.sin(a),
        h + 0.15,
        z + 0.24 * Math.cos(a),
        0.41,
        0.53 + Math.cos(3 * a) * 0.4,
        0.32,
        0.24,
        a,
      );
    }
    f.orb(lit(0xffdd8c), x, h + 0.028, z, 0.85, 0.64, 0.85);
    f.glow(x, h + 0.27, z, 0xff640f, 3.54, 0.77);
  }
  function shelves(f, x, z, h, a) {
    // Archive lecterns, book spines in rows, brass stops and icy hoods.
    const local = (u, y, v) => [
      x + u * Math.cos(a) + v * Math.sin(a),
      y,
      z - u * Math.sin(a) + v * Math.cos(a),
    ];
    const box = (c, u, y, v, w, b, d) => f.box(c, ...local(u, y, v), w, b, d, 0, a);
    box(dark, 0, h * 0.5, 0, 2.45, h, 0.47);
    for (const s of [-1, 1]) box(bronze, s * 1.17, h * 0.5, 0.39, 0.13, h, 0.28);
    const rows = Math.floor(h / 0.57);
    for (let j = 0; j < rows; j++) {
      const y = 0.1 + j * 0.57;
      box(oak, 0, y, 0.32, 2.48, 0.118, 0.6);
      for (let i = 0; i < 10; i++) {
        const c = [0x753631, 0x724c39, 0x394d66, 0xad875a, 0x43535d][(i * 3 + j * 4) % 5];
        const b = 0.28 + 0.127 * Math.cos(i * j * 0.31 + 0.44);
        box(c, -0.95 + i * 0.211, y + 0.087 + b * 0.5, 0.356, 0.192, b, 0.331);
        box(gold, -0.95 + i * 0.211, y + b + 0.019, 0.526, 0.171, 0.028, 0.017);
      }
    }
    box(bronze, 0, h - 0.098, 0.19, 2.69, 0.163, 0.84);
    box(0xa9caee, 0, h, 0.15, 2.69, 0.108, 0.88);
  }
  function spire(f, x, z, h, k) {
    const color = ice(k % 2 ? 0x659ee0 : 0x99d6ff);
    f.sweep(
      color,
      [
        [x, -0.57, z, 0.49],
        [x + 0.08, h * 0.54, z, 0.46],
        [x + 0.16, h * 0.81, z, 0.32],
        [x + 0.31, h, z - 0.074, 0.013],
      ],
      5,
    );
    f.sweep(
      ice(0x3879d1),
      [
        [x, -0.31, z, 0.34],
        [x - 0.4, h * 0.33, z, 0.3],
        [x - 0.69, h * 0.63, z, 0.013],
      ],
      5,
    );
    f.rock(0xc9deed, x, -0.17, z, 1.21, 0.92, 1.18);
  }
  function decorate(f, r, n, rand) {
    const high = r.z < 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx * (half - 0.46),
          z = sz * (half - 0.46);
        const h = (sz > 0 ? 0.43 : 0.82) * (1.94 + rand() * 3.42);
        // Keep the lower edge low, so a player at a south exit stays visible.
        f.rod(stone, x, -0.64, z, 1.77, 1.69, 1.77);
        f.rod(bronze, x, 0.09, z, 1.85, 0.16, 1.85);
        if (sx !== sz && rand() > 0.57 && r.kind !== "vault") {
          f.rock(n === 2 ? ice(0xb5deff) : stone, x, 0.19, z, 1.74, 0.76, 1.62);
          for (let j = 0; j < 4; j++)
            f.rock(
              n === 0 ? moss : n === 1 ? iron : 0xc8def1,
              x + rand() - 0.43,
              0.47 + rand() * 0.211,
              z + rand() - 0.52,
              0.77,
              0.83,
              0.75,
              0.34,
              rand() * pi,
            );
          continue;
        }
        if (!n) {
          if (sz < 0 && r.kind === "vault") deer(f, x, z, 1.64);
          else Art.pine(f, x, z, h * 1.14, false, rand);
          for (let i = 0; i < 10; i++) {
            const a = tau * rand(),
              q = 0.38 + rand() * 1.46;
            Art.bush(
              f,
              x - sx * Math.abs(Math.sin(a)) * q,
              z - sz * Math.abs(Math.cos(a)) * q,
              0.98,
              0.46 + rand() * 0.36,
              i % 2 ? 2 : 3,
              a,
            );
          }
        } else if (n === 1) {
          cauldron(f, x, z, h * 0.48);
          if (sz < 0)
            for (let j = 0; j < 6; j++)
              f.hoop(
                iron,
                x + sx * 0.53,
                0.24 + j * 0.4,
                z - 0.41,
                0.247,
                0.057,
                0,
                ((j % 2) * pi) / 2,
                0,
                9,
              );
        } else spire(f, x, z, h * 1.06, Math.round(rand() * 4));
        for (let i = 0; i < 8; i++) {
          const a = tau * rand(),
            w = 0.17 + rand() * 0.59,
            q = 0.43 + rand() * 0.71;
          f.rock(
            n === 2 ? 0xc8def1 : n === 1 ? iron : moss,
            x + q * Math.sin(a),
            -0.071,
            z + q * Math.cos(a),
            w,
            w * 0.92,
            w * 1.2,
            0.07,
            a,
          );
        }
      }
    // Crooked roots, buried slabs and leaf litter break the symmetry. Keep
    // every cluster outside the walkable line through a span.
    for (let k = 0; k < 7; k++) {
      const sx = rand() > 0.5 ? 1 : -1,
        sz = rand() > 0.5 ? 1 : -1;
      const x = sx * (3.4 + rand() * 1.68),
        z = sz * (3.4 + rand() * 1.68);
      const y = rand() * 0.45;
      if (n === 0) {
        f.sweep(
          tile(0, 0x675349),
          [
            [sx * 5.8, 0.1, sz * 5.8, 0.17],
            [x, 0.07, z, 0.097],
            [x * 0.82, 0.03, z * 0.796, 0.042],
            [x * 0.66, 0.018, z * 0.68, 0.01],
          ],
          6,
        );
        for (let i = 0; i < 6; i++)
          Art.bush(f, x + rand() - 0.5, z + rand() - 0.5, 1.06, 0.48 + rand() * 0.29, 2, rand() * pi);
      } else if (n === 1) {
        if (y > 0.19)
          for (let j = 0; j < 4; j++)
            f.hoop(
              j % 2 ? bronze : iron,
              x - sx * j * 0.29,
              0.082,
              z - sz * j * 0.16,
              0.179,
              0.044,
              j % 2 ? pi / 2 : 0.17,
              0.52,
              0,
              8,
            );
        else f.box(tile(5, 0x9f8875), x, 0.071, z, 0.72, y, 0.52, 0.23, rand() * 0.52);
      } else {
        for (let i = 0; i < 4; i++) {
          const u = x + rand() - 0.5,
            v = z + rand() - 0.5;
          f.box([0x854941, 0x396078, 0xb58e59][i % 3], u, 0.043, v, 0.423, 0.089, 0.55, 0, rand() * pi);
          f.box(tile(1, 0xffdea7), u + 0.14, 0.054, v + 0.396, 0.391, 0.03, 0.548, 0, rand() * pi);
        }
      }
      for (let i = 0; i < 9; i++) {
        const u = x + rand() * 2.1 - 1.21,
          v = z + rand() * 2.1 - 1.21;
        const w = 0.044 + rand() * (n === 2 ? 0.52 : 0.19);
        f.rock(
          [i % 2 ? 0xa68031 : 0x7d9134, i % 3 ? iron : lit(0xff6a19), 0xd1ecff][n],
          u,
          0.017,
          v,
          w,
          0.04,
          w * 1.49,
          0.07,
          pi * rand(),
        );
      }
    }
    const steps = [3, 1, -3, -1];
    for (let i = 0; i < 4; i++) {
      const a = (tau * i) / 4,
        c = Math.cos(a),
        s = Math.sin(a);
      const open = r.links.includes(r.id + steps[i]);
      const local = (u, y, v) => [u * c + v * s, y, -u * s + v * c];
      const inward = i === 2;
      for (const side of [-1, 1]) {
        const start = open ? link + 0.22 : 0,
          w = 4.93 - start;
        const here = (u, y) => local(u, y, half + 0.058);
        const b = (paint, y, h, d) => f.box(paint, ...here(side * (start + w / 2), y), w, h, d, 0, a);
        b(n === 1 ? iron : stone, 0.118, 0.222, 0.37);
        b(n === 1 ? bronze : 0xb09f83, 0.241, 0.049, 0.39);
        for (let j = 0; j < 2; j++) {
          const u = side * (open ? start + j * w * 0.56 : 1 + j * 2.31);
          f.box(n === 1 ? iron : stone, ...here(u, 0.333), 0.39, 0.66, 0.39, 0, a);
          f.box(bronze, ...here(u, 0.64), 0.41, 0.1, 0.41, 0, a);
          f.rock(lit(glow[n]), ...here(u, 0.75), 0.22, 0.22, 0.22);
        }
        if (i !== 0) {
          const [x, , z] = local(side * (open ? 3.62 : 2.65), 0, half + 0.17);
          if (n === 2 && (!open || inward)) shelves(f, x, z, inward ? 2.59 : 1.4, a + pi);
          else if (!n && (!open || inward)) {
            if (inward && (!open || high)) deer(f, x, z, 0.78);
            else Art.pine(f, x, z, 1.75 + rand() * 1.2, false, rand);
          } else if (n === 1 && inward) {
            for (const j of [0, 1, 2]) {
              const p = x + (j - 1) * 0.62,
                h = 1 + rand() * 1.46;
              f.rod(iron, p, h * 0.49, z, 0.52, h, 0.52);
              for (const k of [0.34, 0.7, 0.91]) f.rod(bronze, p, h * k, z, 0.59, 0.092, 0.59);
              f.rod(lit(0xff5021), p, h, z, 0.43, 0.036, 0.43);
            }
          }
        }
      }
      if (inward && !open) {
        if (n === 0) Art.pine(f, 0, -half - 0.32, 4.28, false, rand);
        if (n === 2) spire(f, 0, -half - 0.32, 3.52, 1);
        if (n === 1) cauldron(f, 0, -half - 0.16, 2.46);
      }
    }
  }
  function spans(t) {
    const f = new Form(),
      n = t.region;
    for (const { x, z, vertical } of t.spans) {
      const a = vertical ? 0 : pi / 2,
        L = span * 0.5 - half;
      const p = (u, y, v) => (vertical ? [x + u, y, z + v] : [x + v, y, z - u]);
      f.box(n === 0 ? dark : stone, x, -0.37, z, link * 2 + 0.42, 0.51, L * 2, 0, a);
      for (let i = 0; i < 10; i++) {
        const s = (i - 4.5) * 0.2 * L;
        f.box(
          [i % 3 ? oak : dark, tile(5, i % 2 ? 0x83838b : 0x616371), tile(4, 0x94b8dc)][n],
          ...p(0, -0.046, s),
          link * 2 + 0.32,
          0.129,
          L * 0.192,
          0,
          a,
        );
        for (const d of [-1, 1]) {
          f.box(n === 1 ? gold : bronze, ...p(d * (link - 0.27), 0.026, s), 0.085, 0.031, L * 0.19, 0, a);
          f.rod(bronze, ...p(d * (link - 0.391), 0.042, s), 0.12, 0.051, 0.12);
        }
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          f.box(
            n === 0 ? dark : iron,
            ...p(s * (link + 0.1), 0.12, L * 0.95 * (j - 1)),
            0.22,
            1.46,
            0.186,
            0,
            a,
          );
          f.box(bronze, ...p(s * (link + 0.1), 0.78, L * 0.95 * (j - 1)), 0.27, 0.12, 0.23, 0, a);
          f.rock(lit(glow[n]), ...p(s * (link + 0.1), 0.92, L * 0.95 * (j - 1)), 0.19, 0.28, 0.19);
        }
        for (const y of [0.41, 0.68])
          f.box(n === 0 ? oak : bronze, ...p(s * (link + 0.1), y, 0), 0.124, 0.089, L * 2, 0, a);
        f.beam(stone, p(s * link, -1.66, -L), p(s * link, -0.45, 0.13), 0.27);
        f.beam(stone, p(s * link, -1.66, L), p(s * link, -0.45, -0.13), 0.27);
      }
    }
    return f.bake();
  }
  function depths(t, rng) {
    const n = t.region,
      f = new Form(),
      grove = new Form();
    const map = Art.texture(768, (c, w) => {
      const im = Art.maps[1].image,
        s = im.width / 2;
      c.fillStyle = ["#0b302f", "#300f0e", "#0f1c3c"][n];
      c.fillRect(0, 0, w, w);
      c.globalAlpha = [0.27, 0.82, 0.46][n];
      c.drawImage(im, n === 1 ? 0 : s, n === 0 ? 0 : s, s, s, 0, 0, w, w);
      c.globalAlpha = 1;
      for (let i = 0; i < 780; i++) {
        const x = rng() * w,
          y = rng() * w;
        c.fillStyle = ["#69c69b65", "#ffab57c3", "#8edaff85"][n];
        c.fillRect(x, y, 1 + rng() * (n === 1 ? 3 : 17), rng() * 1.7);
      }
    });
    map.wrapT = map.wrapS = T.RepeatWrapping;
    map.repeat.set(7, 7);
    const deep = new T.Mesh(
      new T.PlaneGeometry(136, 144),
      new T.MeshBasicMaterial({ map, color: [0x78beb4, 0xffb196, 0x83b9ff][n] }),
    );
    deep.rotation.x = -pi / 2;
    deep.position.y = -3.1;
    f.group.add(deep);
    for (let i = 0; i < 320; i++) {
      const x = rng() * 82 - 41,
        z = rng() * 83 - 43,
        r = Math.max(Math.abs(x), Math.abs(z));
      if (r < 23.9) continue;
      const w = 1.41 + rng() * 3.9;
      const y = -2.17 + Math.min(1, (r - 24) / 7) * rng() * 2.51;
      f.rock([moss, iron, stone][n], x, y - 2.3, z, w, 6, w * 0.91, 0.07, rng() * pi);
      if (n === 1) {
        const h = (r - 23) * rng() * 0.58;
        f.rod(iron, x, y - 3, z, w * 0.47, h + 4, w * 0.47);
        if (h > 1.8) f.rod(lit(0xff5314), x, y - 1.24 + 0.5 * h, z, w * 0.51, 0.203, w * 0.51);
      } else if (n === 2) {
        f.rock(0xbdd9ef, x, y - 0.24, z, w * 0.92, 2, w * 0.83, 0, rng() * pi);
        f.tip(ice(0x6baaff), x, y - 0.32, z, 2.1, rng() * 8, 2.11, 0, 0, rng() * 0.64 - 0.34);
      } else if (i % 2 === 0) {
        Art.pine(grove, x, z, 2.59 + Math.min(5, (r - 23) * 0.51) * rng(), false, rng);
      }
    }
    if (!n) {
      const pines = grove.bake();
      pines.position.y = -1.58;
      f.group.add(pines);
    }
    for (let i = 0; i < 900; i++) {
      const x = rng() * 58 - 29,
        z = rng() * 58 - 29;
      f.rock(lit(glow[n]), x, -2.94 + 2.8 * rng(), z, 0.04, 0.066, 0.05);
    }
    return f.bake();
  }
  function crossing(t) {
    const n = t.region,
      rand = random(t.seed + 207);
    const scene = new T.Group(),
      floor = paving(n);
    scene.add(depths(t, rand), spans(t));
    for (const r of t.rooms) {
      const room = new Form();
      stones(room, n, floor, rand);
      decorate(room, r, n, rand);
      const o = room.bake();
      o.position.set(r.x, 0, r.z);
      scene.add(o);
    }
    return scene;
  }
  function reliquary(f, open) {
    f.box(dark, 0, 0.54, 0, 1.94, 0.91, 1.13);
    f.box(bronze, 0, 0.18, 0, 2.09, 0.19, 1.21);
    for (const s of [-1, 1]) {
      f.box(gold, s * 0.71, 0.65, 0, 0.147, 0.89, 1.2);
      f.hoop(gold, s * 0.99, 0.6, 0, 0.176, 0.039, 0, pi / 2);
    }
    for (let j = 0; j < 9; j++) {
      const a = pi * ((j + 0.5) / 9 - 0.5);
      const y = 0.52 * Math.cos(a),
        z = 0.56 * Math.sin(a);
      const center = open ? [0, 1.54 + 0.92 * z + 0.412 * y, -0.63 - 0.92 * y + 0.412 * z] : [0, 1 + y, z];
      const angle = a - (open ? 1.146 : 0);
      f.box(oak, ...center, 1.98, 0.14, 0.236, angle);
      for (const s of [-1, 1]) f.box(gold, s * 0.71, center[1], center[2], 0.16, 0.199, 0.239, angle);
    }
    f.box(gold, 0, 0.872, 0.632, 0.32, 0.391, 0.11);
    f.rock(iron, 0, 0.866, 0.71, 0.11, 0.18, 0.071);
    if (!open) {
      f.light(0xffdf7a, 0, 0.939, 0.576, 1.84, 0.059, 0.01);
      f.glow(0, 1.08, 0.63, 0xffbc30, 2.49, 0.68);
    } else {
      for (let i = 0; i < 19; i++)
        f.rod(
          gold,
          Math.sin(i * 1.52) * 0.7,
          1 + 0.004 * i,
          Math.cos(i * 3.86) * 0.42,
          0.31,
          0.056,
          0.31,
          0.05 * i,
        );
    }
  }
  function lamp(f, litUp, n) {
    f.turn(
      stone,
      0,
      0,
      0,
      [
        [0, 1.1],
        [0.18, 1.06],
        [0.22, 0.78],
        [0.37, 0.78],
        [0.44, 0.54],
        [0.97, 0.41],
        [1.17, 0.68],
        [1.39, 0.77],
      ],
      1,
      8,
    );
    for (const [y, r] of [
      [0.24, 0.83],
      [0.456, 0.56],
      [0.93, 0.49],
      [1.36, 0.81],
    ])
      f.rod(bronze, 0, y, 0, r * 2, 0.13, r * 2);
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      f.beam(gold, polar(0.72, a, 1.41), polar(0.53, a, 2.51), 0.068);
      f.tip(gold, ...polar(0.73, a, 1.46), 0.24, 0.6, 0.22, 0.28, a);
    }
    f.rod(bronze, 0, 2.57, 0, 1.17, 0.14, 1.17);
    f.tip(iron, 0, 2.95, 0, 1.38, 0.84, 1.38);
    f.tip(gold, 0, 3.39, 0, 0.22, 0.56, 0.22);
    f.orb(litUp ? lit(0xffeda7) : ice(0x3c495c), 0, 1.87, 0, 0.97, 1.48, 0.97);
    if (litUp) {
      f.glow(0, 2.1, 0.1, glow[n], 5.51, 0.97);
      f.glow(0, 1.9, 0.47, 0xffe157, 2.96, 0.92);
      f.rod(lit(0xffd670), 0, 4.32, 0, 0.047, 2.38, 0.047);
    }
  }
  function cage(f, open) {
    f.rod(dark, 0, 0.216, 0, 2.64, 0.27, 2.64);
    for (const y of [0.39, 2.44]) f.hoop(bronze, 0, y, 0, 1.2, 0.094, pi / 2);
    f.tip(iron, 0, 2.87, 0, 2.79, 0.93, 2.79);
    f.hoop(gold, 0, 3.57, 0, 0.341, 0.058);
    for (let i = 0; i < 12; i++)
      if (!open || (i >= 2 && i <= 10)) f.rod(iron, ...polar(1.18, (tau * i) / 12, 1.47), 0.085, 2.37, 0.085);
    if (!open) {
      f.orb(0xd8a16b, 0, 1.53, 0, 0.59, 0.79, 0.63);
      f.tip(tile(1, 0x377489), 0, 0.98, 0, 1.05, 1.56, 1);
      f.rod(0x663c29, 0, 1.78, 0, 0.69, 0.31, 0.678);
      f.box(gold, 0, 1.05, 1.19, 0.43, 0.63, 0.17);
      f.glow(0, 1.51, 0.42, 0xf59a59, 2.86, 0.51);
    }
  }
  function font(f, fresh) {
    for (const [y, r] of [
      [0.088, 1.44],
      [0.29, 1.27],
      [0.48, 1.11],
    ]) {
      f.rod(stone, 0, y, 0, r * 2, 0.217, r * 2);
      f.hoop(bronze, 0, y + 0.09, 0, r, 0.041, pi / 2);
    }
    f.rod(fresh ? lit(0x4cbde4) : iron, 0, 0.618, 0, 2.09, 0.064, 2.09);
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      f.tip(gold, ...polar(1.19, a, 0.71), 0.219, 0.481, 0.219);
      if (fresh)
        f.sweep(
          lit(0xa6fffc),
          [...Array(10)].map((_, j) => [
            ...polar(1.02 - j * 0.111, a, 0.661 + Math.sin((j * pi) / 9) * (0.75 + i * 0.07)),
            0.025,
          ]),
          5,
        );
    }
    if (fresh) f.glow(0, 0.77, 0, 0x47efef, 4.27, 0.811);
  }
  function seal(f, isOpen, n) {
    f.turn(
      stone,
      0,
      0,
      0,
      [
        [0, 1.51],
        [0.19, 1.42],
        [0.245, 1.11],
        [0.41, 1.1],
      ],
      1,
      10,
    );
    const color = isOpen ? glow[n] : 0xff6146;
    for (const s of [-1, 1]) {
      f.hoop(bronze, 0, 1.84, s * 0.13, 1.49, 0.154);
      f.hoop(lit(color), 0, 1.84, s * 0.26, 1.49, 0.042);
      if (!isOpen) {
        for (let i = 0; i < 13; i++)
          f.hoop(
            i % 2 ? bronze : gold,
            ...[s * (i - 6) * 0.19, 1.84 + (i - 6) * 0.18, 0.16 * s],
            0.197,
            0.041,
            (i % 2) * 0.83,
            0,
            0,
            10,
          );
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      f.rock(gold, 1.56 * Math.sin(a), 1.84 + 1.56 * Math.cos(a), 0, 0.34, 0.68, 0.38, 0, 0, -a);
    }
    f.glow(0, 1.83, 0.14, color, 4.39, isOpen ? 0.78 : 0.38);
  }
  function toll(t) {
    const group = new T.Group();
    const marks = new Map();
    let epoch = -1;
    const hunter = t.night ? Art.bellWake(t) : null;
    if (hunter) {
      group.add(hunter);
      group.userData.hunter = hunter;
    }
    group.userData.advance = (time, hero) => {
      hunter?.userData.advance(time, hero);
      if (epoch !== t.visible) {
        epoch = t.visible;
        for (const r of t.rooms) {
          const active = t.active === r.id,
            old = marks.get(r);
          const key = [r.cleared, active, r.kind === "vault" && FrostTrail.vaultOpen(t)].join("/");
          if (old?.key === key) continue;
          if (old) Art.release(old.o);
          const f = new Form();
          const color = active ? 0xef5336 : r.cleared ? 0xffcf6b : glow[t.region];
          if (active) {
            for (const i of r.links) {
              const p = t.rooms[i],
                a = Math.atan2(p.x - r.x, p.z - r.z),
                x = half * Math.sin(a),
                z = half * Math.cos(a);
              for (let j = 0; j < 3; j++)
                f.light(color, x, 0.14 + j * 0.34, z, 2 * link + 0.44, 0.056, 0.09, 0, a);
            }
          } else if (r.kind === "spring") font(f, !r.cleared);
          else if (r.kind === "chest") reliquary(f, r.cleared);
          else if (r.kind === "light") lamp(f, r.cleared, t.region);
          else if (r.kind === "rescue") cage(f, r.cleared);
          else if (r.kind === "vault" && !r.cleared) seal(f, FrostTrail.vaultOpen(t), t.region);
          else if (r.kind === "dock") {
            band(f, bronze, 0.94, 1.04, 0.021);
            for (let i = 0; i < 8; i++) {
              const a = (i * tau) / 8;
              f.face(gold, [
                polar(0.21, a, 0.029),
                polar(0.86, a - 0.16, 0.029),
                polar(i % 2 ? 1.46 : 1.95, a, 0.029),
                polar(0.86, a + 0.16, 0.029),
              ]);
            }
          }
          if (!r.cleared || r.kind === "light" || r.kind === "dock") {
            band(f, lit(color), 1.84, 1.88, 0.034, 49, 0.16);
            band(f, bronze, 1.91, 2, 0.029, 24, 0.05);
          }
          const o = f.bake();
          group.add(o);
          o.position.set(r.x, 0, r.z);
          marks.set(r, { o, key });
        }
      }
      // Lower scenery near the character to keep weapons and the hero visible.
      for (const [r, { o }] of marks) {
        o.visible = Math.max(Math.abs(r.x - hero.x), Math.abs(r.z - hero.z)) < 22.81;
        if (o.visible && r.id !== t.active) {
          const overlap = Math.abs(r.x - hero.x) < 1.91 && hero.z > r.z - 3.57 && hero.z < r.z + 0.51;
          o.scale.y += ((overlap ? 0.235 : 1) - o.scale.y) * 0.22;
        }
      }
    };
    return group;
  }
  Object.assign(Art, { crossing, toll });
})();
