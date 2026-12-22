"use strict";
// A floating astrolabe. Inlaid stones, hour marks, bridges and masonry are
// baked into a static layer. The spinning hands are independent combat FX.
(() => {
  const { T, pi, tau, Form, tile, lit, alloy, band, polar, random } = Art;
  const ink = tile(4, 0x474059),
    obsidian = tile(5, 0x555163),
    bevel = tile(5, 0xb3916d, 1.26);
  const bronze = alloy(0x926038),
    gold = alloy(0xe4ab5c),
    pale = alloy(0xffdd8d);
  const amethyst = Art.ice(0x9272ec),
    spark = lit(0xcbadff),
    flame = lit(0xffbe63);
  function dome() {
    // A two octave warp over six layers of turbulence. Generate once per
    // visit, before uploading, so the void costs a single texture sample.
    const map = Art.texture(1024, (c, size) => {
      const rand = random(4977),
        field = Float32Array.from({ length: 65536 }, rand);
      function noise(x, y) {
        const u = Math.floor(x),
          v = Math.floor(y),
          a = x - u,
          b = y - v;
        const q = a * a * (3 - 2 * a),
          k = b * b * (3 - 2 * b);
        const r = (u & 255) + ((v & 255) << 8),
          s = ((u + 1) & 255) + ((v & 255) << 8);
        return (
          (field[r] * (1 - q) + field[s] * q) * (1 - k) +
          (field[(r + 256) & 65535] * (1 - q) + field[(s + 256) & 65535] * q) * k
        );
      }
      const paint = c.createImageData(size, size);
      for (let i = 0, idx = 0; i < size; i++)
        for (let j = 0; j < size; j++) {
          const x = (j / size - 0.5) * 12,
            z = (i / size - 0.5) * 12;
          const r = Math.hypot(x, z),
            a = Math.atan2(z, x) + r * 0.58;
          const m = 1.77 * noise(x * 1.12, z * 1.12) + 0.51 * noise(x * 4, z * 4);
          const u = x + Math.sin(a) * 0.85 + m,
            v = z + Math.cos(a) - m * 0.411;
          let fog = 0;
          for (let k = 1; k <= 32; k *= 2)
            fog += (noise((u * 0.91 + v * 0.37 + 21.1) * k, (v * 0.91 - u * 0.37) * k) - 0.45) / k;
          const n = Math.max(0, Math.min(1, 0.41 + fog));
          const f = (0.41 + 0.57 * noise(v * 0.7, u * 0.7)) * n,
            lane = Math.pow(Math.max(0, 1 - Math.abs(r - 2.51 + fog) * 0.66), 3);
          const grit = (rand() - 0.5) * 6;
          paint.data[idx++] = 12 + grit + f * 73 + lane * 54;
          paint.data[idx++] = 11 + grit + f * 46 + lane * 38;
          paint.data[idx++] = 30 + grit + f * 116 + lane * 58;
          paint.data[idx++] = 255;
        }
      c.putImageData(paint, 0, 0);
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3920; i++) {
        const x = rand() * size,
          y = rand() * size,
          w = 0.26 + Math.pow(rand(), 7) * 1.32;
        c.fillStyle = i % 3 ? "#efdcff" : "#f5ca90";
        c.globalAlpha = 0.127 + rand() * 0.71;
        c.fillRect(x, y, w, w);
        if (w > 1.49) {
          c.globalAlpha = 0.284;
          c.fillRect(x - 3, y + 0.44, 7, 0.53);
          c.fillRect(x + 0.44, y - 2, 0.53, 6);
          const grad = c.createRadialGradient(x, y, 0, x, y, 7);
          grad.addColorStop(0, "#b983ff");
          grad.addColorStop(1, "#b983ff00");
          c.fillStyle = grad;
          c.fillRect(x - 7, y - 7, 14, 14);
        }
      }
    });
    const stars = new T.Mesh(
      new T.PlaneGeometry(68, 94),
      new T.MeshBasicMaterial({ map, fog: false, depthWrite: false }),
    );
    stars.position.set(0, -9.3, -11.5);
    stars.rotation.x = -pi / 2;
    stars.renderOrder = -5;
    return stars;
  }
  // Each numeral has bevels and serifed ends which catch light differently
  // from the gold leaf tracks underneath.
  function numeral(f, i, r, a) {
    const glyph = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"][i];
    const count = glyph.length;
    const pos = (x, y) => [
      Math.sin(a) * (r + y) - Math.cos(a) * x,
      0.029,
      Math.cos(a) * (r + y) + Math.sin(a) * x,
    ];
    for (let j = 0; j < count; j++) {
      const x = (j + 0.5 - count * 0.5) * 0.376,
        k = glyph[j];
      const leg = (u, v) => {
        f.beam(0x241b28, pos(x + u, -0.438), pos(x + v, 0.438), 0.096, 0.023);
        f.beam(pale, pos(x + u, -0.421), pos(x + v, 0.423), 0.063, 0.028);
        for (const side of [-1, 1]) {
          const dx = x + (side === -1 ? u : v);
          f.beam(gold, pos(dx - 0.089, 0.42 * side), pos(dx + 0.089, 0.42 * side), 0.048, 0.034);
        }
      };
      if (k === "I") leg(0, 0);
      if (k === "V") {
        leg(0, -0.153);
        leg(0, 0.153);
      }
      if (k === "X") {
        leg(-0.159, 0.159);
        leg(0.159, -0.159);
      }
    }
  }
  function dial(f) {
    const rnd = random(8501);
    f.rod(ink, 0, -0.688, 0, 21.3, 1.212, 21.3);
    for (let n = 0; n < 8; n++) {
      const r = [0.016, 1.4, 2.82, 4.39, 5.92, 7.37, 8.77, 10.012, 11.19];
      band(
        f,
        () =>
          tile(n % 3 === 2 ? 5 : 4, n === 6 ? 0x65567d : n % 2 ? 0x616283 : 0x827b94, 0.719 + rnd() * 0.42),
        r[n],
        r[n + 1],
        0,
        [12, 18, 24, 36, 36, 48, 48, 60][n],
        0.004,
        [0.74, 0.84, 1, 0.93],
      );
    }
    for (const [r, w] of [
      [0.394, 0.052],
      [1.337, 0.047],
      [1.457, 0.067],
      [2.796, 0.086],
      [4.28, 0.023],
      [4.39, 0.045],
      [5.862, 0.065],
      [6.034, 0.028],
      [7.232, 0.025],
      [7.392, 0.074],
      [8.631, 0.052],
      [8.72, 0.104],
      [9.94, 0.091],
      [10.129, 0.023],
      [10.45, 0.064],
      [10.764, 0.162],
      [11.068, 0.103],
    ]) {
      band(f, 0x151124, r - 0.072, r + w + 0.058, 0.007, 120);
      band(f, r > 8 ? gold : bevel, r, r + w, 0.012, 120);
    }
    for (let i = 0; i < 120; i++) {
      const a = (i * tau) / 120;
      if (i % 10 === 0) {
        numeral(f, i / 10, 9.384, pi - a);
        f.face(0x231b2e, [
          polar(6.37, a, 0.014),
          polar(7.3, a + 0.049, 0.014),
          polar(8.54, a, 0.014),
          polar(7.3, a - 0.049, 0.014),
        ]);
        for (const s of [-1, 1]) {
          const tip = polar(i % 30 === 0 ? 7.92 : 5.84, a, 0.028);
          f.face(s > 0 ? bevel : 0x684a36, [polar(1.03, a, 0.028), polar(2.46, a + s * 0.162, 0.028), tip]);
          f.face(s > 0 ? gold : bronze, [
            polar(6.82, a, 0.032),
            polar(7.28, a + 0.031 * s, 0.032),
            polar(8.24, a, 0.032),
          ]);
          f.beam(gold, polar(4.39, a, 0.024), polar(5.868, a + s * 0.26, 0.024), 0.023, 0.019);
        }
        f.rock(spark, ...polar(7.39, a, 0.036), 0.118, 0.075, 0.112);
      }
      if (i % 2 === 0 && i % 10 !== 0) {
        const r = 7.97 + 0.219 * Math.sin(a * 7);
        f.rock(i % 6 === 0 ? spark : gold, ...polar(r, a, 0.038), 0.085, 0.033, 0.072);
        if (i % 10 !== 8)
          f.beam(
            bevel,
            polar(r, a, 0.024),
            polar(7.97 + 0.219 * Math.sin((a + tau / 60) * 7), a + tau / 60, 0.024),
            0.021,
          );
        f.beam(0x2e2844, polar(1.64, a, 0.019), polar(7.09, a, 0.019), 0.021);
      }
      f.beam(
        i % 10 ? gold : flame,
        polar(10.65, a, 0.021),
        polar(i % 5 === 0 ? 10.19 : 10.46, a, 0.021),
        i % 10 === 0 ? 0.081 : 0.036,
        0.028,
      );
      if (i % 2 === 0) {
        f.box(ink, ...polar(11.13, a, -0.636), 1.162, 1.22, 0.708, 0, a);
        f.box(bevel, ...polar(11.264, a, -0.616), 1.142, 0.238, 0.68, 0, a);
        f.box(0x221f30, ...polar(11.449, a, -0.274), 0.868, 0.351, 0.161, 0, a);
        f.box(lit(0xaa7445), ...polar(11.54, a, -0.281), 0.593, 0.037, 0.025, 0, a);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      f.face(gold, [
        polar(0.16, a, 0.043),
        polar(0.452, a + 0.315, 0.043),
        polar(i % 2 ? 0.86 : 1.28, a, 0.043),
      ]);
      f.face(bronze, [
        polar(0.16, a, 0.043),
        polar(0.452, a - 0.315, 0.043),
        polar(i % 2 ? 0.86 : 1.28, a, 0.043),
      ]);
    }
  }
  function steeple(f, x, z, height, width, full = false) {
    const w = width;
    const at = (r, a, y) => [x + Math.sin(a) * r * w, y, z + Math.cos(a) * r * w];
    f.turn(
      ink,
      x,
      0,
      z,
      [
        [-10, w * 0.54],
        [-3, w * 0.852],
        [-1.06, w * 1.22],
        [-0.37, w * 0.73],
        [height - 0.26, w * 0.613],
        [height, w * 0.79],
      ],
      1,
      10,
    );
    for (const [y, r, h, p] of [
      [-1.021, 1.222, 0.27, bronze],
      [-0.636, 1.12, 0.422, obsidian],
      [-0.407, 1.041, 0.092, gold],
      [height - 0.451, 0.682, 0.244, bevel],
      [height - 0.36, 0.735, 0.089, gold],
      [height - 0.209, 0.793, 0.167, ink],
      [height, 0.851, 0.167, bevel],
    ]) {
      f.rod(p, x, y, z, w * r * 2, h, w * r * 2);
    }
    if (full) {
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        f.beam(ink, at(0.78, a, -0.47), at(0.65, a, height - 0.412), w * 0.291, w * 0.262);
        f.beam(bevel, at(0.931, a, -0.47), at(0.722, a, height - 0.339), w * 0.112, w * 0.101);
        f.beam(
          lit(0xa686ef),
          at(0.73, a + pi / 8, height - 1.37),
          at(0.677, a + pi / 8, height - 0.57),
          w * 0.092,
        );
      }
      f.turn(
        ink,
        x,
        height,
        z,
        [
          [0.024, 0.781 * w],
          [0.383, w * 0.686],
          [1.19, w * 0.571],
          [1.68, w * 0.032],
        ],
        1,
        8,
      );
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8;
        f.sweep(
          gold,
          [
            [...at(0.774, a, height), 0.043],
            [...at(0.611, a, height + 1.16), 0.059],
            [...at(0.031, a, height + 1.65), 0.031],
          ],
          5,
        );
        f.box(flame, ...at(0.648, a + pi / 8, height + 0.624), w * 0.2, 0.883, 0.105, 0, a + pi / 8);
      }
      f.tip(gold, x, height + 2.039, z, 0.204, 1.46, 0.204);
    } else {
      const y = height + 0.871 * w;
      for (let i = 0; i < 3; i++)
        f.hoop(i === 0 ? gold : bevel, x, y, z, 0.611 * w, 0.029 * w, 0.243 * i, (i * pi) / 3);
      f.rock(amethyst, x, y, z, 0.591 * w, 1.362 * w, 0.592 * w);
      f.rock(spark, x, y, z, 0.339 * w, 1.182 * w, 0.342 * w);
      f.glow(x, y, z + 0.282 * w, 0xc185ff, 2.64 * w, 0.779);
    }
  }
  function cogs(f, x, y, z, r, spin) {
    for (const rad of [0.23, 0.422, 0.905, 1])
      f.hoop(rad === 1 ? bevel : bronze, x, y, z, r * rad, r * 0.071, pi * 0.5, 0, 0, 52);
    const at = (d, a) => [x + Math.sin(a) * d * r, y, z + Math.cos(a) * d * r];
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32 + spin;
      f.box(ink, ...at(1.08, a), 0.118 * r, 0.183 * r, 0.264 * r, 0, a);
      f.box(bevel, ...at(1.072, a), 0.092 * r, 0.21 * r, 0.222 * r, 0, a);
      if (i % 4 === 0) {
        f.beam(bronze, at(0.27, a), at(0.92, a), r * 0.11);
        for (const s of [-1, 1]) f.beam(ink, at(0.513, a), at(0.94, a + 0.19 * s), r * 0.076);
      }
    }
  }
  function zodiac(f) {
    const rng = random(681);
    for (let j = 0; j < 11; j++) {
      const a = (tau * (j + 0.2)) / 11;
      cogs(f, ...polar(14.62 + rng() * 3.51, a, -3.9 - rng() * 3.21), 1.03 + 2.74 * rng(), a);
    }
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      const [x, , z] = polar(12.13, a, 0);
      steeple(f, x, z, 0.11 + Math.max(0, -Math.cos(a) * 1.9), z > 4 ? 0.47 : 0.85);
    }
    // A colonnade of low arches on the north half of the dial.
    const n = 11;
    for (let j = 0; j <= n; j++) {
      const a = pi * 0.47 + (j * pi * 1.06) / n;
      const [x, , z] = polar(15.997, a, 0);
      const h = 3.13 + 0.51 * Math.sin((j / n) * pi);
      steeple(f, x, z, h + (j % 3 === 1 ? 0.92 : 0), 0.966, true);
      if (j < n) {
        const u = (pi * 1.06) / n;
        for (let k = 0; k < 14; k++) {
          const v0 = (k / 14 - 0.5) * pi,
            v1 = ((k + 1) / 14 - 0.5) * pi;
          const p = (v, lift) =>
            polar(15.997, a + u * (0.5 + Math.sin(v) * 0.5), 2.059 + Math.cos(v) * 1.576 + lift);
          f.beam(ink, p(v0, 0), p(v1, 0), 0.631, 0.746);
          f.beam(bevel, p(v0, 0.341), p(v1, 0.341), 0.146, 0.223);
        }
      }
    }
    for (let j = 0; j < 25; j++) {
      const [x, , z] = polar(22.061 + rng() * 11.52, tau * rng(), 0);
      if (z < 0 || Math.abs(x) > 16) steeple(f, x, z, -2.193 + rng() * 8.52, 0.581 + rng() * 0.8, true);
    }
    for (let j = 0; j < 340; j++) {
      const [x, , z] = polar(12 + rng() * 18, tau * rng(), 0);
      const y = rng() * 7.71 - 8.43,
        s = rng() ** 3 * 0.444 + 0.028;
      f.rock(j % 5 === 0 ? amethyst : obsidian, x, y, z, s, s * 1.52, s * 0.72, rng(), rng(), rng());
    }
  }
  Art.observatory = () => {
    const f = new Form();
    f.group.add(dome());
    dial(f);
    zodiac(f);
    return f.bake();
  };
})();
