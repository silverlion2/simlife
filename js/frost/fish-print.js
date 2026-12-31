"use strict";
// A plate for a measured catch. The press shares the skiff's seven
// liveries and proportions. Centimetre marks and scales use no world RNG.
const FrostFishPrint = (() => {
  const { cos, sin, PI, sqrt, min, max, floor, round, pow, abs } = Math;
  const tau = PI * 2;
  const ink = "#172f33",
    paper = "#f6e8bb",
    red = "#a53b21",
    foil = "#efc370";
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  function seed(id) {
    let state = id;
    return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  }
  function oval(c, x, y, w, h, col, r = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, r, 0, tau);
    c.fillStyle = col;
    c.fill();
  }
  function line(c, coords, tint, width = 1) {
    c.beginPath();
    c.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    c.strokeStyle = tint;
    c.lineWidth = width;
    c.stroke();
  }
  function ramp(c, a, b, x, y, ...stops) {
    const p = c.createLinearGradient(a, b, x, y);
    stops.forEach((col, i) => p.addColorStop(i / (stops.length - 1), col));
    return p;
  }
  function fill(c, p, color, edge = "", width = 1) {
    if (color) {
      c.fillStyle = color;
      c.fill(p);
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function mark(c, text, x, y, size, color, align = "left", weight = 600) {
    c.font = weight + " " + size + 'px "Georgia","Noto Serif CJK SC","Source Han Serif SC",SimSun,serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(text, x, y);
  }
  function spline(k, t) {
    const i = min(k.length - 2, max(0, floor(t))),
      u = min(1, max(0, t - i));
    const a = k[i],
      b = k[i + 1],
      s = (b - k[max(0, i - 1)]) * 0.5,
      z = (k[min(i + 2, k.length - 1)] - a) * 0.5;
    return a + s * u + (3 * (b - a) - 2 * s - z) * u * u + (2 * (a - b) + s + z) * u * u * u;
  }
  function anatomy(id) {
    const [top, flank, belly, fin, stripe, h] = FrostShoals.coats[id];
    const crown = id === 6,
      carp = id === 3,
      rock = id === 4,
      cod = id === 5;
    const bulk = h * 1020;
    const stations = crown
      ? [0.047, 0.198, 0.544, 0.91, 1, 0.934, 0.82, 0.65, 0.46, 0.267, 0.18]
      : carp
        ? [0.13, 0.496, 0.84, 1, 0.986, 0.911, 0.79, 0.592, 0.374, 0.258, 0.375]
        : rock
          ? [0.167, 0.667, 0.913, 1, 0.962, 0.914, 0.81, 0.665, 0.479, 0.348, 0.396]
          : cod
            ? [0.113, 0.56, 0.934, 1, 0.96, 0.91, 0.81, 0.672, 0.54, 0.336, 0.244]
            : [0.108, 0.594, 0.914, 1, 0.968, 0.911, 0.78, 0.61, 0.38, 0.254, 0.372];
    const mid = (x) =>
      spline(
        crown
          ? [32, 25, 11, 0, -12, -16, -11, -4, 3, 0, -17]
          : carp
            ? [12, 0, -16, -22, -19, -8, 5, 10, 5, 1, -8]
            : rock
              ? [-7, 1, 2, -11, -13, -7, 1, 7, 4, 1, -6]
              : [5, -3, -14, -20, -16, -4, 5, 8, 0, -7, -14],
        x / 102
      );
    const radius = (x) => max(2, bulk * spline(stations, x / 102));
    const y = (x, t) => mid(x) + radius(x) * t;
    const body = new Path2D();
    body.moveTo(0, y(0, -1));
    for (let x = 3; x <= 1020; x += 3) body.lineTo(x, y(x, -1));
    for (let x = 1020; x >= 0; x -= 3) body.lineTo(x, y(x, 1));
    body.quadraticCurveTo(-9, mid(0) + 6, 0, y(0, -1));
    body.closePath();
    return {
      id,
      crown,
      carp,
      rock,
      cod,
      back: hex(top),
      side: hex(flank),
      under: hex(belly),
      bone: hex(fin),
      band: hex(stripe),
      bulk,
      mid,
      y,
      radius,
      body,
    };
  }
  // Each ray has a tendon at the root, a translucent vane, and two
  // fine engraved strokes. Sharp dorsal spines break the edge of the web.
  function vane(c, a, n, root, end, tint, spines = false) {
    const path = new Path2D();
    const rays = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        [x, y] = root(u),
        [X, Y] = end(u);
      const dx = X - x,
        dy = Y - y;
      const cx = mix(x, X, 0.52) - abs(dy) * 0.116,
        cy = mix(y, Y, 0.48);
      const len = spines ? 0.81 + 0.13 * sin(u * PI) : 0.957;
      const tip = [x + dx * len, y + dy * len];
      if (!i) {
        path.moveTo(x, y);
        path.quadraticCurveTo(cx, cy, ...tip);
      } else {
        const last = rays[i - 1].tip;
        path.quadraticCurveTo(
          mix(last[0], tip[0], 0.56) - dx * 0.051,
          mix(last[1], tip[1], 0.53) - dy * 0.073,
          ...tip
        );
      }
      rays.push({ x, y, X, Y, cx, cy, tip });
    }
    for (let i = n; i >= 0; i--) path.lineTo(...root(i / n));
    path.closePath();
    const axle = rays[floor(n * 0.46)];
    const fade = ramp(
      c,
      axle.x,
      axle.y,
      axle.X,
      axle.Y,
      a.back,
      tint,
      tint + "ee",
      a.band + "c9",
      tint + "eb"
    );
    fill(c, path, fade, ink, 2.5);
    for (let i = 0; i <= n; i++) {
      const { x, y, X, Y, cx, cy } = rays[i];
      const stroke = new Path2D();
      stroke.moveTo(x, y);
      stroke.quadraticCurveTo(cx, cy, X, Y);
      fill(c, stroke, null, ink + "bf", spines ? 5.7 : 2.7);
      fill(c, stroke, null, spines ? foil + "cf" : paper + "ac", spines ? 2.6 : 1.1);
      if (i < n) {
        const p = rays[i + 1];
        const notch = new Path2D();
        notch.moveTo(x, y);
        notch.quadraticCurveTo((p.cx + cx) / 2, (p.cy + cy) / 2, mix(p.X, X, 0.5), mix(p.Y, Y, 0.5));
        fill(c, notch, null, ink + "72", 0.88);
      }
    }
  }
  function fins(c, a) {
    const { y, cod, crown, rock, bone, id, carp } = a;
    const sail = (s, w, h, rake, sharp = false, n = 14) => {
      const dir = h > 0 ? 1 : -1;
      vane(
        c,
        a,
        n,
        (t) => [s + t * w, y(s + t * w, dir * 0.86)],
        (t) => [
          s + rake + t * (w - rake * 0.27),
          y(s + t * w, dir * (0.9 + 0.03 * sin(PI * t))) +
            h *
              spline(
                sharp
                  ? [0.44, 1, 0.96, 0.89, 0.832, 0.774, 0.69, 0.567, 0.62, 0.235]
                  : [0.49, 1, 0.86, 0.586, 0.389, 0.28, 0.228],
                t * (sharp ? 9 : 6)
              ),
        ],
        bone,
        sharp
      );
    };
    // Tail fork and leading lobes. The sturgeon has an elongated upper lobe.
    vane(
      c,
      a,
      32,
      (t) => [958 + sin(t * PI) * 22, y(972, t * 1.5 - 0.75)],
      (t) => {
        const q = t * 2 - 1;
        const offset = crown
          ? spline([272, 221, 153, 113, 93, 97, 146, 176, 173], t * 8)
          : rock || cod
            ? 199 + 33 * sin(t * PI)
            : 206 + 47 * abs(q) - 59 * sin(t * PI);
        return [
          984 + offset,
          y(995, q * (cod ? 3.5 : rock ? 2.6 : crown ? 5.95 : 3.41)) -
            (crown ? 54 * max(0, -q) : 13) +
            sin(t * PI) * 6,
        ];
      },
      bone
    );
    if (cod) {
      sail(240, 177, -87, 56);
      sail(448, 231, -72, 58);
      sail(723, 175, -65, 54);
      sail(382, 283, 47, 96);
      sail(698, 187, 49, 56);
    } else {
      if (rock || id === 0) {
        sail(251, 362, rock ? -114 : -97, 45, true, 13);
        sail(598, 210, rock ? -80 : -109, 78);
      } else if (crown) sail(648, 176, -93, 66);
      else {
        sail(carp ? 304 : 402, carp ? 398 : 224, carp ? -93 : -111, 82, false, carp ? 21 : 14);
        if (!carp) sail(809, 68, -39, 23, false, 6);
      }
      sail(crown ? 798 : 663, crown ? 86 : 143, crown ? 55 : 87, 73, false, 11);
    }
    if (!crown) sail(cod ? 138 : 383, 79, cod ? 47 : 79, 91, false, 9);
  }
  function scales(c, a, rnd) {
    const { body, y, mid, radius, carp, rock, crown, bulk, id, cod } = a;
    const rx = carp ? 28 : rock ? 17 : crown ? 14 : cod ? 13 : id === 0 ? 21 : 15;
    const rows = carp ? 10 : rock ? 14 : crown ? 14 : cod ? 16 : 14;
    for (let j = 0; j < rows; j++) {
      const v = sin(((j + 0.5) / rows - 0.5) * PI);
      const spread = cos(((j + 0.5) / rows - 0.5) * PI);
      for (let x = 1020 - (j % 2) * rx * 0.52; x > 90; x -= rx * (0.85 + rnd() * 0.29)) {
        const z = y(x, v) + rnd() * 2,
          dx = rx * (1.3 + rnd() * 0.18);
        const dy = ((radius(x) * spread) / rows) * 1.95 + 1.6;
        const edge = new Path2D();
        edge.moveTo(x - dx, z - dy);
        edge.bezierCurveTo(x, z - dy * 0.77, x + dx * 0.13, z + dy * 0.63, x - dx, z + dy);
        const mag = 1 - abs(v);
        fill(
          c,
          edge,
          (rnd() > 0.53 ? ink : paper) + (rnd() > 0.72 ? "21" : "0d"),
          ink + "89",
          0.9 + mag * 0.57
        );
        c.save();
        c.translate(-1.8, 1.5);
        fill(c, edge, null, paper + (rnd() > 0.64 ? "b7" : "65"), 0.8 + rnd());
        c.restore();
        if (rnd() > 0.46) oval(c, x - dx * 0.482, z - 1.8, 2.21, 0.83, paper + "c5", -0.43);
        if (dy > 7) line(c, [x - dx * 0.83, z - 4, x - dx * 0.529, z], ink + "64", 0.87);
      }
    }
    // Spotted trout, parr marks, barred rockfish, and a frosted cod.
    if ([1, 2, 4, 5].includes(id)) {
      for (let j = 0; j < (rock ? 12 : 9); j++) {
        const x = 253 + j * (rock ? 62 : 81);
        oval(
          c,
          x,
          y(x, -0.493),
          rock ? 38 : 31,
          bulk * (rock ? 0.89 : 0.65),
          ink + (rock ? "61" : "2f"),
          -0.298 + 0.43 * rnd()
        );
      }
      for (let i = 0; i < 192; i++) {
        const x = 133 + rnd() * 842,
          t = -1 + rnd() * (rock || cod ? 1.69 : 1.338),
          z = y(x, t);
        const q = 1.3 + sqrt((1 - abs(t)) * radius(x)) * (0.239 + rnd() * 0.496);
        if (cod || id === 1) oval(c, x, z, q * 1.46, q * 1.36, paper + "87");
        oval(
          c,
          x,
          z,
          q * 1.093,
          q,
          rnd() < (id === 1 ? 0.3 : 0.073) ? red + "ea" : ink + "af",
          rnd() - 0.5
        );
      }
    }
    for (const j of crown ? [-0.9, -0.1, 0.72] : id === 0 ? [-0.45, -0.23, 0, 0.21] : [-0.109]) {
      const strip = new Path2D();
      for (let x = 127; x < 1016; x += 4) strip.lineTo(x, y(x, j) + 5 * cos(x * 0.016));
      fill(c, strip, null, crown ? ink : id === 0 ? a.back + "9a" : ink + "6a", crown ? 7 : 4);
      fill(c, strip, null, a.band, crown ? 4 : 1.87);
      for (let x = 200; x < 1020; x += crown ? 37 : 13) {
        const z = y(x, j) + 5 * cos(x * 0.016);
        if (crown) {
          const b = 7 + radius(x) * 0.092;
          const scute = new Path2D();
          scute.moveTo(x - b, z);
          scute.lineTo(x, z - b * 0.792);
          scute.lineTo(x + b * 1.6, z - 4);
          scute.lineTo(x + 1, z + b * 0.754);
          scute.closePath();
          fill(c, scute, ramp(c, x, z - b, x, z + b, paper, foil, "#7a4428"), ink, 2);
          line(c, [x - b, z, x + b, z - 4], paper, 2.39);
        } else oval(c, x, z, 2.3, 2, ink + "bf");
      }
    }
  }
  function head(c, a, rnd) {
    const { crown, carp, rock, cod, id, y, mid, back, side, band, under, bulk } = a;
    const x = crown ? 214 : carp ? 102 : rock ? 118 : 91,
      z = y(x, -0.38);
    const gill = crown ? 320 : rock ? 283 : 238;
    // Contour behind the operculum, overlapping nacreous plates and
    // branchial slits. The clipping path fixes the snout to its species.
    for (let j = 0; j < 3; j++) {
      const w = gill - j * 18;
      const p = new Path2D();
      p.moveTo(-12, -230);
      p.lineTo(w - 89, -230);
      p.bezierCurveTo(w - 59, y(w, -0.737), w + 82, 11, w - 29, y(w, 0.819));
      p.quadraticCurveTo(w - 71, y(w, 0.95), 71, 209);
      p.lineTo(-10, 210);
      p.closePath();
      const grad = ramp(
        c,
        w * 0.85,
        -bulk,
        w * 0.45,
        bulk,
        back,
        j === 1 ? ink : side,
        j === 2 ? band : paper,
        under
      );
      fill(c, p, grad, ink + "cb", j === 1 ? 5 : 2.4);
      c.save();
      c.translate(-4, 0);
      fill(c, p, null, paper + "8c", 2.9);
      c.restore();
    }
    for (let i = 0; i < 14; i++) {
      const x0 = carp ? 100 : crown ? 202 : 109,
        ex = gill - 27;
      const p = new Path2D();
      p.moveTo(x0, 18 + 2.5 * i);
      p.quadraticCurveTo(ex - 1, mid(x0) + 60, ex - 2 * i, y(ex, 0.126 + i * 0.069));
      fill(c, p, null, ink + "69", 0.75 + (i % 3) * 0.19);
    }
    for (let i = 0; i < 77; i++) {
      const u = 15 + rnd() * (gill - 47),
        b = y(u, -0.96 + 0.86 * rnd());
      oval(c, u, b, 1.91 + rnd() * 2, 1 + rnd() * 2, ink + "86");
    }
    // Maxilla and split lower lip.
    const jaw = crown ? 129 : carp ? 4 : 2;
    const gape = crown ? 61 : carp ? 60 : rock ? 174 : 128;
    const k = y(jaw, crown ? 0.75 : -0.17);
    const mouth = new Path2D();
    mouth.moveTo(jaw, k);
    mouth.bezierCurveTo(
      jaw + 27,
      k + 13,
      jaw + gape * 0.81,
      y(jaw + gape, 0.18),
      jaw + gape,
      k + (crown ? 8 : 34)
    );
    mouth.quadraticCurveTo(jaw + gape + 9, k + 46, jaw + gape - 26, k + 31);
    mouth.quadraticCurveTo(jaw + 22, k + 15, jaw, k + 6);
    fill(c, mouth, back, ink, 3.8);
    c.save();
    c.translate(0, 7);
    fill(c, mouth, null, under, 2.6);
    c.restore();
    oval(c, crown ? 154 : 34, y(crown ? 154 : 34, -0.26), 5, 2.62, ink, -0.48);
    const r = crown ? 12 : carp ? 17 : rock ? 31 : cod ? 20 : 19;
    for (let i = 0; i < 6; i++)
      oval(
        c,
        x,
        z,
        r * (1.416 - i * 0.13),
        r * (1.33 - i * 0.11),
        [ink + "c4", back, under, ink, foil, band][i]
      );
    for (let i = 0; i < 60; i++) {
      const t = (i * tau) / 60,
        d = r * 0.935,
        v = d * (0.678 + 0.13 * rnd());
      line(
        c,
        [x + cos(t) * d, z + sin(t) * d, x + cos(t) * v, z + sin(t) * v],
        i % 2 ? ink + "9e" : paper,
        1.3
      );
    }
    oval(c, x - 1, z, r * 0.647, r * 0.655, "#071d20");
    oval(c, x - 3, z - 6, r * 0.214, r * 0.135, "#fff9da", 0.59);
    oval(c, x + 4, z - 2, 1.9, 1.8, paper);
    if (rock) {
      for (let i = 0; i < 5; i++) {
        const x0 = x + r + i * 17;
        line(c, [x0, y(x0, -0.65), x0 + 13, y(x0, -0.77), x0 + 14, y(x0, -0.6)], foil, 3);
      }
    }
  }
  function specimen(c, id, known) {
    const a = anatomy(id),
      { body, mid, y, under, back, side, band, bulk, carp, crown, rock, cod } = a;
    const rnd = seed(1770 + id);
    c.save();
    if (!known) c.globalAlpha = 0.43;
    fins(c, a);
    if (!known) {
      fill(c, body, ink);
      c.restore();
      return;
    }
    const skin = ramp(c, 0, -bulk - 7, 0, bulk - 7, ink, back, side, band, under, under);
    fill(c, body, skin, ink, 4.47);
    c.save();
    c.clip(body);
    if (id === 1 || id === 2) {
      const rose = new Path2D();
      for (let x = 0; x < 1020; x += 6) rose.lineTo(x, y(x, 0.035));
      fill(c, rose, null, id === 1 ? "#ca626b9d" : "#b73d1f9e", bulk * 0.438);
    }
    scales(c, a, rnd);
    head(c, a, rnd);
    // A soft band of burnished foil follows the lateral curvature.
    for (let j = 0; j < 25; j++) {
      const path = new Path2D();
      for (let x = 18; x < 1005; x += 6) path.lineTo(x, y(x, 0.169 + j * 0.012));
      fill(c, path, null, paper + "0e", 0.8 + 5.19 * sin((j * PI) / 25));
    }
    for (let j = 0; j < 65; j++) {
      const x = 144 + rnd() * 833,
        b = y(x, rnd() * 0.56 - 0.35);
      line(c, [x, b, x + rnd() * 24, b - 2.55], paper + "99", 0.7);
    }
    c.restore();
    if (carp || cod || crown) {
      let n = crown ? 4 : carp ? 2 : 1;
      while (n--) {
        const x = crown ? 66 + 15 * n : carp ? 17 + 32 * n : 35,
          b = y(x, 0.683);
        const tendril = new Path2D();
        tendril.moveTo(x, b);
        tendril.bezierCurveTo(x - 22, b + 73, x + 43, b + 99 - 8 * n, x + 26, b + 134 - 21 * n);
        fill(c, tendril, null, ink, 5.2);
        fill(c, tendril, null, foil, 2.37);
      }
    }
    // A folding ventral fan in front of the gill cover.
    const px = crown ? 344 : rock ? 270 : 224,
      pz = y(px, 0.37);
    vane(
      c,
      a,
      rock ? 21 : 14,
      (t) => [px + t * 11, pz + t * 37],
      (t) => [px + 122 + cos(t * PI) * 53 + 54 * sin(PI * t), pz - 38 + sin(t * PI * 0.55) * 146 + 20 * t],
      a.bone
    );
    for (let i = 0; i < 15; i++)
      oval(c, px + 14 + rnd() * 72, pz + rnd() * 30, 3, 1.43, foil + "ac", 0.662);
    if (crown)
      for (let x = 190; x < 997; x += 32) {
        const p = new Path2D(),
          z = y(x, -1);
        p.moveTo(x - 16, z + 8);
        p.lineTo(x + 6, z - 12);
        p.lineTo(x + 11, z + 5);
        p.lineTo(x, z + 12);
        p.closePath();
        fill(c, p, foil, ink, 1.78);
      }
    c.restore();
  }
  // Two retreating heights, fishing sails and engraved water on rag paper.
  function harbor(c, id, rnd) {
    const warm = [2, 3, 4].includes(id),
      night = id === 6;
    const shade = warm ? "#865035" : "#295860",
      sky = night ? "#a1b9b2" : warm ? "#e8bd84" : "#c3ccc0";
    c.fillStyle = ramp(c, 0, 0, 0, 900, sky, "#faeaba", "#f8e7bb", "#f9e7c0", "#b2c1af");
    c.fillRect(0, 0, 1600, 900);
    const sx = 1081 + 39 * cos(id * 2.4),
      sy = 208;
    const sun = ramp(
      c,
      sx,
      51,
      sx,
      358,
      night ? "#ffe9b2" : warm ? "#be4828" : "#ce6038",
      night ? "#fff7da" : "#e5894b",
      paper
    );
    oval(c, sx, sy, 149, 149, sun);
    for (let i = 0; i < 43; i++) {
      const y = 106 + rnd() * 212,
        x = rnd() * 1732 - 90;
      line(c, [x, y, x + 17 + rnd() * 392, y], paper + "b6", 1 + rnd() * 5);
    }
    c.save();
    c.globalAlpha = 0.763;
    const ridges = [
      [
        -0.26, 0.23, 0.69, 0.86, 0.13, 0.5, 0.71, 0.1, 0.08, 0.45, 0.62, 0.32, -0.08, 0.12, 0.311, 0.73,
        0.63, 1, 0.17, 0.22, 0.41,
      ],
      [
        0.33, 0.51, 0.61, 0.42, 0.24, 0.33, 0.222, 0.178, 0.48, 0.27, 0.3, 0.002, 0.22, 0.16, 0.23, 0.46,
        0.2, 0.74, 0.552, 0.445, 0.59,
      ],
    ];
    for (let j = 0; j < 2; j++) {
      const peak = new Path2D();
      peak.moveTo(-9, 476);
      for (let i = 0; i <= 160; i++) {
        const b = spline(ridges[j], i / 8) * 149;
        const py = 332 + j * 49 - b + 12 * rnd() + 6 * sin(i * 0.63);
        peak.lineTo(i * 10, py);
        if (i % 2 === 0) line(c, [i * 10, py, i * 10 - 35, py + 33], shade + "47", 2);
      }
      peak.lineTo(1604, 476);
      peak.closePath();
      fill(
        c,
        peak,
        ramp(c, 0, 194, 0, 415, shade + (j ? "fa" : "a8"), j ? shade + "bc" : sky, paper + "51"),
        shade + "4c"
      );
      c.save();
      c.clip(peak);
      for (let n = 0; n < 1100; n++) {
        const x = rnd() * 1610,
          y = rnd() * 250 + 190;
        line(c, [x, y, x - 35, y + rnd() * 48], paper + "47", 0.95);
      }
      c.restore();
    }
    c.restore();
    for (let i = 0; i < 9; i++) {
      const x = sx - 217 - rnd() * 298,
        y = 84 + rnd() * 103,
        q = rnd() * 6 + 4;
      line(
        c,
        [
          x - q * 2,
          y - q,
          x - q * 0.73,
          y - q * 0.72,
          x,
          y,
          x + q * 0.8,
          y - q * 0.87,
          x + q * 2.56,
          y - q * 0.99,
        ],
        ink,
        1.6
      );
    }
    for (let i = 0; i < 6; i++) {
      const x = 56 + rnd() * 224,
        y = 323 + rnd() * 82,
        w = 10 + rnd() * 22;
      const ship = new Path2D();
      ship.moveTo(x - w, y);
      ship.lineTo(x, y - 3.2 * w);
      ship.lineTo(x, y - 3);
      ship.moveTo(x + 2, y - 2 * w);
      ship.lineTo(x + w * 0.74, y - 1);
      ship.lineTo(x + 2, y - 2);
      fill(c, ship, paper, shade, 1.28);
      line(c, [x - w * 1.24, y + 2, x + w, y + 2], ink, 3.68);
    }
    // The lower wash has no writing on top of the specimen itself.
    c.fillStyle = ramp(
      c,
      0,
      361,
      0,
      775,
      paper + "21",
      paper + "af",
      paper + "cd",
      paper + "0c",
      shade + "52"
    );
    c.fillRect(0, 360, 1600, 449);
    for (let i = 0; i < 207; i++) {
      const x = rnd() * 1800 - 134,
        y = 363 + rnd() * 424;
      line(
        c,
        [x, y, x + 28 + rnd() * 186, y],
        (rnd() > 0.46 ? paper : shade) + (y > 661 ? "67" : "3a"),
        rnd() * 1.8 + 0.46
      );
    }
    for (let j = 0; j < 3; j++) {
      const wash = new Path2D();
      wash.moveTo(0, 910);
      for (let u = 0; u <= 400; u++) {
        const x = u * 4,
          z =
            728 +
            j * 35 +
            sin(0.017 * x + 4 * j) * 9 +
            sin(0.063 * x) * 2 +
            cos(u * 0.008 + 2 * j) * 21 -
            59 * pow(abs(x - 800) / 800, 4);
        wash.lineTo(x, z);
      }
      wash.lineTo(1610, 910);
      wash.closePath();
      fill(c, wash, [shade + "73", shade + "bc", shade + "e8"][j], paper + "b2", 3);
      c.save();
      c.clip(wash);
      for (let i = 0; i < 512; i++) {
        const x = rnd() * 1690 - 103,
          y = rnd() * 156 + 637 + j * 27;
        const arc = new Path2D();
        arc.moveTo(x, y);
        arc.quadraticCurveTo(x + 38, y - 8, x + 91, y - 2 + rnd() * 7.8);
        fill(c, arc, null, rnd() > 0.71 ? ink + "7c" : paper + "a4", rnd() * 1.3 + 0.84);
      }
      c.restore();
    }
    c.fillStyle = ink + "dc";
    c.fillRect(0, 806, 1600, 112);
  }
  function compass(c, x, y) {
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(0, 0, 60 + i * 6, 0, tau);
      c.strokeStyle = ink + "a7";
      c.lineWidth = i === 2 ? 1.84 : 0.87;
      c.stroke();
    }
    for (let i = 0; i < 64; i++) {
      const a = (tau * i) / 64;
      line(c, [60 * cos(a), 60 * sin(a), 66 * cos(a), 66 * sin(a)], ink + "af", 1);
    }
    for (let j = 0; j < 8; j++) {
      c.rotate(PI / 4);
      const p = new Path2D();
      p.moveTo(-9, 0);
      p.lineTo(0, j % 2 ? -84 : -48);
      p.lineTo(9, 0);
      fill(c, p, paper, ink, 1.78);
      const tip = new Path2D();
      tip.moveTo(-9, 0);
      tip.lineTo(0, j % 2 ? -84 : -48);
      tip.lineTo(0, 0);
      fill(c, tip, j === 7 ? red : ink);
    }
    oval(c, 0, 0, 9, 9, ink);
    oval(c, 0, 0, 6, 6, foil);
    c.restore();
  }
  function press(c, id, cm, pigment) {
    const rnd = seed(13 + id * 631);
    const f = FrostShoals.species[id];
    c.lineJoin = "round";
    c.lineCap = "round";
    harbor(c, id, rnd);
    const label = ["北门浅湾", "鹿饮潭", "断帆外滩", "麦浪岬", "铜砂潭", "月沉寒湾", "洄游潮带"][id];
    // Vertical nicks on a copper-edged chart. Measured length is the
    // actual saved record, independent of the current fish in the creel.
    mark(c, "霜 港 鱼 拓", 93, 93, 27, red);
    mark(c, f.name, 86, 176, 76, ink);
    mark(c, "卷 " + ["壹", "贰", "叁", "肆", "伍", "陆", "柒"][id], 357, 168, 26, ink);
    line(c, [294, 80, 449, 80], red, 1.4);
    for (let x = 320; x < 454; x += 14) line(c, [x, 77, x, 84], red);
    c.save();
    c.translate(488, 141);
    c.rotate(-0.073);
    c.fillStyle = red;
    c.fillRect(-23, -41, 44, 86);
    for (const [i, ch] of ["南", "湾"].entries()) mark(c, ch, 0, -5 + i * 37, 32, paper, "center", 600);
    c.restore();
    compass(c, 1421, 145);
    const length = cm || f.max;
    const known = !!cm;
    const left = 172,
      span = 1256;
    c.save();
    c.translate(left, 482);
    specimen(c, id, known);
    c.restore();
    if (known) {
      for (let j = 0; j <= length; j++) {
        const x = left + (span * j) / length,
          k = j % 10 === 0;
        line(c, [x, 748, x, 748 + (k ? 19 : j % 5 === 0 ? 13 : 7)], ink + "d9", k ? 2.31 : 1.29);
        if (k && (j === 0 || ((length - j) * span) / length > 58)) mark(c, j, x, 795, 24, paper, "center");
      }
      line(c, [left, 748, left + span, 748], ink, 2.73);
      mark(c, length, left + span, 795, 29, paper, "center");
    }
    mark(c, "常 见 水 域    /    " + label, 91, 858, 27, paper, "left", 400);
    mark(
      c,
      known ? "个 人 纪 录     " + length + "  厘米" : "尚 未 钓 获",
      1503,
      858,
      30,
      known ? foil : paper,
      "right"
    );
    for (let i = 0; i < 3; i++) {
      const u = [15, 22, 29][i];
      c.strokeStyle = [ink + "cd", paper + "ca", ink + "9b"][i];
      c.lineWidth = i === 0 ? 6 : 1.7;
      c.strokeRect(u, u, 1600 - 2 * u, 900 - 2 * u);
    }
    if (pigment) grain(c, id);
  }
  function grain(c, id) {
    const { width, height } = c.canvas;
    const map = c.getImageData(0, 0, width, height),
      b = map.data,
      rnd = seed(3037 + id);
    for (let n = 0; n < b.length; n += 4) {
      const x = (n >> 2) % width,
        y = floor((n >> 2) / width);
      const edge = max(abs((x * 2) / width - 1), abs((y * 2) / height - 1));
      const tone = (rnd() + rnd() - 1) * 13.2 - max(0, edge - 0.884) * 137;
      b[n] += tone;
      b[n + 1] += tone;
      b[n + 2] += tone;
    }
    c.putImageData(map, 0, 0);
  }
  function print(id, cm, width = 2048) {
    const f = Number.isInteger(id) && FrostShoals.species[id];
    if (!f || !Number.isInteger(cm) || (cm !== 0 && (cm < f.min || cm > f.max))) return null;
    const card = document.createElement("canvas");
    card.width = width;
    card.height = round((width * 9) / 16);
    const c = card.getContext("2d", { willReadFrequently: true });
    c.scale(width / 1600, card.height / 900);
    press(c, id, cm, width >= 1440);
    return card;
  }
  const icons = new Map();
  function sample(id) {
    if (icons.has(id)) return icons.get(id);
    const a = anatomy(id);
    const thumb = document.createElement("canvas");
    thumb.width = 208;
    thumb.height = 92;
    const c = thumb.getContext("2d");
    c.translate(6, 47);
    c.scale(0.156, 0.156);
    fins(c, a);
    fill(c, a.body, ramp(c, 0, -a.bulk, 0, a.bulk, a.back, a.side, a.band, a.under), "#e5dab9", 4);
    c.save();
    c.clip(a.body);
    head(c, a, seed(8221 + id));
    c.restore();
    const x = a.crown ? 203 : 97,
      z = a.y(x, -0.35);
    oval(c, x, z, 25, 25, foil);
    oval(c, x, z, 16, 16, ink);
    icons.set(id, thumb);
    return thumb;
  }
  return { print, sample };
})();
