"use strict";
// The four captains use 24 baked joint poses per rig. A save never owns
// an image, clock or random stream. A route sheet is requested only when
// its captain first appears, in a battle, a report or a camp screening.
const FrostBalladArt = (() => {
  const { poly, disc, line, halo, arc, crystal, petal } = FrostCast;
  const { sin, cos, PI } = Math,
    tau = 2 * PI;
  const clamp = (q) => Math.max(0, Math.min(1, q));
  const frac = (q) => q - Math.floor(q);
  const fade = (q) => sin(PI * clamp(q));
  const ease = (q) => clamp(q) ** 2 * (3 - 2 * clamp(q));
  const dyes = ["#b84229", "#19868e", "#f0dfbb", "#855293"];
  const tints = ["#a3efab", "#ffb460", "#cbadff", "#7fdfff"];
  const sources = [
    "assets/frost/ballad0.webp",
    "assets/frost/ballad1.webp",
    "assets/frost/ballad2.webp",
    "assets/frost/ballad3.webp",
  ];
  const cache = [];
  function sheet(i) {
    if (!cache[i]) {
      const image = new Image();
      image.src = sources[i];
      cache[i] = image;
    }
    return cache[i];
  }
  const scale = [0.743, 0.713, 0.706, 0.728];
  const heart = [96, 98, 108, 66];
  const heights = [246, 232, 232, 238];
  function gradient(c, x, y, X, Y, ...colors) {
    const g = c.createLinearGradient(x, y, X, Y);
    colors.forEach((h, k) => g.addColorStop(k / (colors.length - 1), h));
    return g;
  }
  function glint(c, x, y, size, color) {
    poly(c, color, [
      x - size,
      y,
      x - 1,
      y - 1,
      x,
      y - size * 1.38,
      x + 1,
      y - 1,
      x + size,
      y,
      x + 1,
      y + 1,
      x,
      y + size * 1.38,
      x - 1,
      y + 1,
    ]);
  }
  function flag(c, x, y, color, t, n) {
    const v = sin(t * 4.67) * 0.116;
    c.save();
    c.translate(x, y);
    c.scale(n, n);
    poly(
      c,
      color,
      [
        -1,
        1,
        -10,
        -0.6,
        -21,
        2 + 4 * v,
        -39,
        1 + 12 * v,
        -32,
        7 + 12 * v,
        -40,
        12 + 12 * v,
        -20,
        14 + 7 * v,
        -8,
        11,
        -1,
        12,
      ],
      "#241918a1",
    );
    line(c, "#fff3c1a6", 1.1, -5, 2, -22, 4 + 4 * v);
    poly(c, "#d5ac6d", [-20, 8, -14, 4, -9, 7, -13, 10]);
    line(c, "#4b2e1d", 2, -1, -2, -1, 14);
    disc(c, -1, -3, 2.23, "#ffe8b6");
    c.restore();
  }
  const seaLamp = (n) =>
    n >= 63 ? "#edf8ff" : n >= 42 ? "#c2a0ff" : n >= 21 ? "#83f1c3" : n >= 7 ? "#ffb857" : "#d8cf9a";
  function lantern(c, x, y, color, r = 1, power = 0.9) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    c.fillStyle = "#5d3724";
    c.fillRect(-5, -6, 10, 13);
    poly(c, "#bf8d4c", [-6, -6, -2, -10, 2, -10, 6, -6]);
    c.fillStyle = color;
    c.fillRect(-3.6, -4.7, 7.2, 9.8);
    line(c, "#3d3139aa", 0.84, 0, -5, 0, 6);
    line(c, "#fcde9b", 1.5, -5, 6, 5, 6);
    circle(c, 0, -10, 1.9);
    halo(c, color, 0, 0, 18, power);
    c.restore();
  }
  function circle(c, x, y, r) {
    arc(c, x, y, r, 0, tau, "#eacb87", 1);
  }
  function figurehead(c, x, y, n) {
    if (!n) return;
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    if (n === 1) {
      poly(c, "#b3d1d4", [-6, 7, -2, -3, 0, -13, 8, -17, 18, -12, 17, -8, 10, -9, 5, -1, 3, 6], "#3d5360");
      line(c, "#f4ffed", 2, 4, -12, 6, -3);
      for (let j = 0; j < 2; j++) {
        const u = 5 - j * 8;
        line(c, "#f6e5c2", 2, u, -14, u - 12, -26);
        line(c, "#f6e5c2", 1.3, u - 4, -17, u - 4, -27);
        line(c, "#f6e5c2", 1.3, u - 8, -22, u - 14, -22);
      }
      disc(c, 9, -13, 1.89, "#425455");
    } else if (n === 2) {
      poly(
        c,
        "#ad4722",
        [-10, 5, -4, -2, -1, -9, -7, -11, -9, -17, 19, -17, 12, -10, 7, -9, 4, -1, 10, 2],
        "#e7ad55",
      );
      line(c, "#ffe1a6", 3, -10, -18, 17, -18);
      crystal(c, 3, -12, 4, "#ffce59", "#903c24");
    } else {
      poly(c, "#d5d1ad", [-6, 5, 3, -19, 17, -22, 19, -15, 27, -11, 27, -7, 11, -9, 3, 2], "#6b5e52");
      for (let j = 0; j < 4; j++) line(c, "#e5c99c", 1.47, 11 + j * 4, -10, 12 + j * 4, -5 + j * 0.67);
      disc(c, 12, -15, 3.4, "#374b64");
      disc(c, 12, -15, 1.51, "#7fe5ff");
      line(c, "#ffeed6", 1.56, 3, -17, -9, -21);
    }
    c.restore();
  }
  // A real rig replaces the unrelated channel silhouette. Her lights
  // retain the earned chapter count and the flagship's navigation awards.
  // The figurehead is a fitted choice. Neither depends on a story ending.
  function vessel(c, cast, t, mini) {
    const { wake: w, pair } = cast;
    const dye = dyes[w.flag],
      lamp = seaLamp(w.marks),
      tone = tints[w.route];
    const u = (1 + sin(t * 0.117 + 0.684)) * 0.5;
    const x = 603 + u * 268,
      y = 310 - u * 8 + 1.6 * sin(t * 3.78);
    c.save();
    c.translate(x, y);
    c.globalAlpha = 0.87;
    const size = 0.74 + 0.085 * sin(t * 0.191);
    c.scale(size, size);
    for (let j = 0; j < (mini ? 7 : 16); j++) {
      const v = frac(t * 0.42 + j * 0.272);
      const sx = -52 - 97 * v,
        sy = 3 + 27 * v + 6 * sin(j * 4.347);
      line(c, j % 3 ? "#bddfea47" : "#a1c6e889", 2, sx, sy, sx - 28 * v, sy + 0.62);
      line(
        c,
        j % 2 ? lamp + "9a" : "#a9d7f445",
        1.79,
        56 + 7 * sin(t * 3 + j),
        3 + j * 2,
        69 + 7 * sin(t * 3 + j),
        3 + j * 2,
      );
    }
    c.rotate(sin(t * 2.72) * 0.035);
    // Painted sheer, split decks and aft cabin.
    poly(
      c,
      "#102333",
      [-79, -37, -55, -31, -44, -24, 24, -22, 84, -35, 61, -5, 33, 0, -53, 0, -72, -12],
      "#061725",
      2,
    );
    poly(c, "#5e3a32", [-69, -16, -28, -14, 63, -20, 51, -8, -58, -7]);
    line(c, "#d6ac6b", 2, -80, -36, -51, -29);
    line(c, "#9a6c45", 3, -66, -16, 57, -20);
    for (let j = 0; j < 9; j++) {
      disc(c, -48 + j * 11, -11 - j * 0.27, 3.4, "#172234");
      disc(c, -49 + j * 11, -12 - j * 0.27, 1.94, j % 2 ? "#e7ad65" : "#f9d597");
    }
    poly(c, "#172739", [-82, -36, -81, -48, -56, -44, -55, -29], "#b79064", 1);
    for (let j = 0; j < 4; j++) line(c, "#ffddac", 3, -78 + 6 * j, -45 + j, -78 + 6 * j, -39 + j);
    line(c, "#a17e5e", 3, 15, -21, 95, -46);
    figurehead(c, 78, -32, w.proa);
    for (const [x, h, n] of [
      [-30, 132, 1],
      [25, 103, 0.83],
    ]) {
      line(c, "#261d23", 4, x, -20, x, -h);
      line(c, "#cab18d", 1, x + 1, -22, x + 1, -h);
      line(c, "#0c1324", 1.16, x, -h + 14, x - 50, -29);
      line(c, "#0c1324", 1.16, x, -h + 16, x + 61, -30);
      for (let j = 0; j < 3; j++) {
        const width = (18 + j * 6.5) * n;
        const top = -h + 16 + j * 26 * n,
          z = 26 * n;
        const f = 5 * sin(t * 3.12 - 1.09 * j + x);
        line(c, "#302221", 2, x - width - 6, top, x + width + 6, top);
        const fill = gradient(c, x - width, top, x + width, top, "#23394d", dye, dye, "#44516a", dye);
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(x - width, top);
        c.quadraticCurveTo(x - width + 6.7 + f, top + z * 0.45, x - width - 4, top + z);
        c.quadraticCurveTo(x + 3, top + z * 0.62 + f * 0.63, x + width + 2, top + z + 0.9);
        c.quadraticCurveTo(x + width + 6 + f, top + z * 0.49, x + width, top);
        c.closePath();
        c.fill();
        c.strokeStyle = "#f4d2a68a";
        c.lineWidth = 1;
        c.stroke();
        if (!mini) {
          c.save();
          c.clip();
          const glow = gradient(c, x, top, x, top + z, "#050f1e99", "#ffe5a22a", "#ffe19f1f", "#010d1dad");
          c.fillStyle = glow;
          c.fillRect(x - width - 4, top, width * 2 + 12, z + 2);
          // Curved bolt ropes and seams follow the belly of each sail.
          for (let seam = -3; seam < 4; seam++) {
            const sx = x + (seam * width) / 3.46;
            c.beginPath();
            c.moveTo(sx, top + 1);
            c.quadraticCurveTo(sx + 7 + f, top + z * 0.41, sx + seam * 0.64, top + z + 2);
            c.lineWidth = seam % 3 === 0 ? 1.86 : 0.86;
            c.strokeStyle = seam % 3 === 0 ? "#17223283" : "#f9e6c792";
            c.stroke();
          }
          line(c, "#efdbab9e", 1.15, x - width, top + 2, x + width, top + 2);
          c.restore();
        }
        if (j === 2) {
          poly(c, "#153048db", [x - 14, top + 5, x, top + 7, x + 14, top + 5, x, top + 19]);
          glint(c, x, top + 11, 5.6, "#ffecbd");
        }
      }
      flag(c, x, -h, dye, t + x, n);
    }
    const sail = gradient(c, 33, -88, 71, -39, dye, "#acafb5", "#5a626f");
    poly(c, sail, [35, -86, 78, -43, 44, -39, 48, -55], "#0c2336");
    for (const n of [0, 1, 2]) line(c, "#34425778", 1.2, 49 + n * 6, -63 + n * 7, 42 + n * 9, -40);
    for (const x of [-38, 17]) {
      line(c, "#242330", 1.23, x - 10, -106, x - 32, -29);
      line(c, "#191e29", 1.3, x - 10, -106, x - 15, -29);
      if (!mini)
        for (let n = 0; n < 12; n++) {
          const y = -31 - 5.6 * n;
          line(c, "#211d259e", 0.86, x - 31 + 1.63 * n, y, x - 15 + 0.381 * n, y);
        }
    }
    for (let i = 0; i < w.wake; i++) disc(c, -20 + i * 8, -22, 2.2, tone);
    lantern(c, -72, -54, lamp, 0.68, 0.77);
    lantern(c, 61, -34, lamp, 0.68, 0.76);
    if (w.marks >= 63) {
      lantern(c, -58, -51, lamp, 0.65);
      lantern(c, 46, -33, lamp, 0.65);
    }
    halo(c, tone, -31, -131, pair ? 23 : 13, 0.53 + 0.3 * cos(t * 3.61));
    c.restore();
  }

  // A field mast is the landward half of the ship's signal. Seven sockets
  // duplicate the deck lights. Each station is made by its local trade.
  function mast(c, cast, i, ground, t, pan, mini) {
    if (!cast.wake || i === 3) return;
    const { wake: w, pair } = cast,
      tone = tints[w.route];
    const lamp = seaLamp(w.marks);
    const x = 178 - pan * 1.25,
      y = ground - 4;
    c.save();
    c.translate(x, y);
    c.globalAlpha = 0.87;
    c.fillStyle = "#131e26";
    c.fillRect(-17, -14, 35, 15);
    line(c, "#ae8253", 1.7, -18, -13, 18, -13);
    line(c, "#2d2422", 12, 0, -10, 0, -148);
    line(c, "#815639", 4, 2, -12, 2, -147);
    line(c, "#e1bd83", 1.47, 4, -13, 4, -146);
    for (let j = 0; j < 7; j++) {
      const sy = -22 - j * 11.5;
      disc(c, -2, sy, 4.54, "#251c19");
      circle(c, -2, sy, 4.23);
      if (j < w.wake) {
        disc(c, -2, sy, 2.98, tone);
        if (!mini) halo(c, tone, -2, sy, 7, 0.53 + 0.44 * sin(t * 2.22 + j));
      }
    }
    line(c, "#443026", 5, -25, -116, 29, -116);
    line(c, "#cda474", 1.76, -26, -118, 28, -118);
    for (const side of [-1, 1]) {
      const dx = side * 21;
      line(c, "#302328", 1.8, dx, -118, dx, -107);
      lantern(c, dx, -98, lamp, 0.87, 0.71);
      if (w.marks >= 63) lantern(c, dx * 0.52, -88, lamp, 0.56, 0.87);
    }
    if (i === 0) {
      for (const s of [-1, 1]) {
        line(c, "#745334", 6, 0, -117, s * 23, -147);
        for (let j = 0; j < 5; j++)
          petal(
            c,
            s * (4 + 3.8 * j),
            -121 - j * 5,
            -PI / 2 + s * (j % 2 ? 0.33 : 1.51),
            15 - j * 0.98,
            j % 2 ? "#558e6b" : "#7ebc80",
          );
      }
    } else if (i === 1) {
      line(c, "#4d2f25", 9, -21, -132, 25, -132);
      for (const side of [-1, 1]) {
        const dx = 21 * side;
        c.fillStyle = "#704a34";
        c.fillRect(dx - 4, -145, 8, 15);
        line(c, "#e8a55d", 2.33, dx - 5, -144, dx + 5, -144);
      }
    } else {
      for (let q = 0; q < 3; q++) {
        c.save();
        c.translate(0, -135);
        c.rotate(t * 0.41 + q * 2.11);
        c.scale(0.49, 1);
        arc(c, 0, 0, 24, 0, tau, "#d4a369", 1.86);
        c.restore();
      }
    }
    flag(c, 0, -166, dyes[w.flag], t, 1.18);
    line(c, "#503f33", 3, 0, -153, 0, -167);
    const pulse = 0.59 + 0.22 * sin(t * 2.79);
    crystal(c, 0, -135, 9, tone);
    halo(c, tone, 0, -135, pair ? 34 : 21, pulse);
    if (pair) {
      for (const s of [-1, 1]) {
        line(c, tone, 1.43, 0, -135, s * 21, -117);
        glint(c, s * 21, -117, 4 + pulse * 3, tone);
      }
    }
    c.restore();
  }
  function lens(c, chapter, p, feedback) {
    if (!feedback) return;
    const key = [
      [0, 1.32, 907, 267],
      [3.37, 1.04, 683, 256],
      [4.47, 1.25, 529, 278],
      [6.19, 1.2, 614, 288],
      [7.82, 1.24, 436, 289],
      [9.23, 1.14, 536, 262],
      [10.74, 1.3, chapter.plan.actors[2] === undefined ? 651 : 331, 274],
      [12.57, 1.13, 588, 266],
      [15.26, 1.4, 623, 294],
      [16.89, 1.17, 784, 264],
      [18.92, 1.27, 827, 263],
      [22, 1.08, 728, 242],
    ];
    const now = chapter.time;
    for (let j = 1; j < key.length; j++) {
      const [t, z1, x1, y1] = key[j];
      if (t < now) continue;
      const [start, z0, x0, y0] = key[j - 1];
      const u = ease((now - start) / (t - start)),
        z = z0 + u * (z1 - z0);
      const x = x0 + u * (x1 - x0),
        y = y0 + u * (y1 - y0);
      c.translate(x * (1 - z), y * (1 - z));
      c.scale(z, z);
      break;
    }
  }
  function bright(c, x, y, r, color) {
    const a = gradient(c, x - r, y, x + r, y, color + "00", color, color + "00");
    c.fillStyle = a;
    c.fillRect(x - r, y - 1, r * 2, 2);
    halo(c, color, x, y, r * 0.64, 0.81);
  }
  // Wind-up and impact share the counter timestamp from FrostCompany.
  // Advance, release and recovery are different shapes for each enemy.
  function answer(c, i, x, y, target, t, d, feedback, mini) {
    if (d < -0.346 || d > 0.31) return;
    const tone = tints[i];
    const u = clamp((d + 0.346) / 0.346),
      v = clamp(d / 0.31),
      delta = target - x;
    c.save();
    c.lineCap = "round";
    if (i === 0) {
      const a = clamp((d + 0.196) / 0.196);
      const x0 = x - 49,
        y0 = y - 129 + 36 * a;
      const ex = x0 + (target - x0) * a - 18 * v,
        ey = y0 + (y - 86 - y0) * a;
      if (d < 0) {
        halo(c, tone, x0, y0, 28 + 28 * u, u * 0.71);
        for (let j = 0; j < 6; j++) {
          const f = (PI * j) / 3 + t * 1.78;
          petal(
            c,
            x0 + (43 - 21 * u) * sin(f),
            y0 + (30 - 19 * u) * cos(f),
            -f,
            15 * (1 + u * 0.33),
            j % 2 ? tone : "#f5cf61",
          );
        }
      }
      c.globalAlpha = (1 - v) * a;
      for (let j = 0; j < (mini ? 2 : 5); j++) {
        const dy = (j - 2) * 10;
        c.beginPath();
        c.moveTo(ex, ey + dy);
        c.quadraticCurveTo(ex + 17, ey + dy - 48 + j * 18, x - 42, y - 75 + dy);
        c.strokeStyle = j % 2 ? "#f6d586" : "#bdefad";
        c.lineWidth = 2.68 - j * 0.23;
        c.stroke();
        petal(c, ex, ey + dy, 3.35 + dy * 0.011, 18 + j * 2, tone);
      }
    } else if (i === 1) {
      const dx = x - 96;
      const at = clamp((d + 0.086) / 0.091);
      if (d < 0.18) {
        c.globalAlpha = u * (1 - v);
        const r = 34 + 45 * (1 - at);
        c.beginPath();
        c.arc(x - 27, y - 73, r, 2.42, 2.46 + 1.88 * u);
        c.lineWidth = 3.5;
        c.strokeStyle = "#ffaf53";
        c.stroke();
      }
      if (d >= -0.086) {
        c.globalAlpha = 1 - v;
        bright(c, dx, y - 4, 47, "#ff9d3c");
        for (let j = 0; j < (mini ? 4 : 10); j++) {
          const q = clamp((at * 8 + 3 * v - j * 0.61) / 2.5);
          const px = dx + (target - dx) * Math.min(1, j * 0.13);
          const h = (j === 7 ? 85 : 22 + 23 * sin(j * 4)) * fade(q);
          poly(c, j % 2 ? "#ffbe65" : "#ff722b", [
            px - 9,
            y - 3,
            px + 6,
            y - 2,
            px + 8,
            y - 7,
            px - 9 + 9 * sin(j * 7),
            y - 4 - h,
          ]);
        }
        c.globalAlpha = at * (1 - v);
        const heat = gradient(c, target, y, target, y - 106, "#ff9325d9", "#ffae316c", "#ff783300");
        poly(c, heat, [target - 12, y, target + 18, y, target + 31, y - 108, target - 31, y - 107]);
      }
    } else if (i === 2) {
      const ax = x - 19,
        ay = y - 104;
      for (let j = 0; j < 5; j++) {
        const q = t * 1.78 + (tau * j) / 5;
        const px = ax + (47 - 28 * u) * sin(q),
          py = ay + (47 - 28 * u) * cos(q);
        crystal(c, px, py, 4.96, "#c6caff");
        line(c, "#a4d9ff91", 1.47, px, py, ax, ay);
      }
      halo(c, "#94c6ff", ax, ay, 19 + 26 * u, u * (1 - v));
      const a = clamp((d + 0.101) / 0.101);
      if (a) {
        c.globalAlpha = a * (1 - v);
        const ex = ax + (target - ax) * a,
          ey = ay + (y - 84 - ay) * a;
        line(c, "#8a6bff8d", 16 * (1 - v), ax, ay, ex, ey);
        line(c, "#acf7ff", 3, ax, ay, ex, ey);
        for (let j = 1; j < 7; j++)
          glint(
            c,
            ex + ((ax - ex) * j) / 7,
            ey + ((ay - ey) * j) / 7 + 15 * sin(t * 9 + j * 2),
            5.65,
            "#e4cdff",
          );
        bright(c, ex, ey, 44, "#e5d5ff");
      }
    } else {
      const a = clamp((d + 0.182) / 0.182);
      const ex = x - 72 + (delta + 72) * a - 9 * v;
      const ey = y - 69 - 27 * Math.sin(a * PI) - 15 * a;
      if (d < 0) {
        c.globalAlpha = 0.57 * u;
        const glow = gradient(c, x - 5, y - 146, target, y - 79, "#ffcf90d8", "#ffe0a400");
        poly(c, glow, [x - 6, y - 151, target - 7, y - 111, target, y - 43, x - 4, y - 146]);
      }
      c.globalAlpha = a * (1 - v);
      arc(c, ex + 35, ey + 3, 31, 2.56, 4.36, "#76dafa", 5);
      arc(c, ex + 34, ey, 37, 2.73, 4.24, "#dafdff", 1.76);
      for (let j = 0; j < (mini ? 5 : 14); j++) {
        const d = frac(j * 0.717 + 3 * t),
          h = (1 - d) * (21 + j);
        disc(
          c,
          ex + (x - ex - 56) * d,
          ey + sin(j * 5.25 + t * 9) * h,
          (j % 4) + 0.74,
          j % 2 ? "#a1e6ff" : "#e0ffff",
        );
      }
    }
    if (feedback && d > 0 && d < 0.21) halo(c, tone, target, y - 84, 45, 1 - d / 0.21);
    c.restore();
  }
  // The four captains have ten distinct reachable profiles. Mark the
  // near rim, antler harness or shield in frames 6..15 relative to their
  // common floor pin. A counter can cross an arrow already in flight.
  const marks = [
    [
      [-24, 96],
      [-21, 96],
      [-18, 96],
      [-18, 96],
      [-33, 96],
      [-34, 93],
      [-34, 96],
      [-34, 96],
      [-33, 96],
      [-20, 96],
    ],
    [
      [-32, 98],
      [-28, 98],
      [-23, 98],
      [-23, 98],
      [-37, 98],
      [-41, 98],
      [-41, 98],
      [-41, 98],
      [-39, 98],
      [-30, 98],
    ],
    [
      [-51, 108],
      [-42, 108],
      [-56, 106],
      [-52, 106],
      [-48, 102],
      [-48, 108],
      [-46, 108],
      [-53, 108],
      [-48, 113],
      [-51, 108],
    ],
    [
      [-57, 82],
      [-57, 82],
      [-56, 86],
      [-55, 88],
      [-61, 82],
      [-51, 82],
      [-51, 82],
      [-46, 82],
      [-38, 82],
      [-57, 82],
    ],
  ];
  function posture(plan, i, x, p, t, last, age) {
    const frame = FrostBallads.posture(plan, p, t, last, age);
    const elapsed = plan.counters.find((q) => p >= q - 0.346 && p < q + 0.31);
    const d = p - elapsed;
    const recoil = last && age < 0.25 ? fade(age / 0.25) * (last.crit ? 10.2 : 5.8) : 0;
    const lean = elapsed === undefined ? 0 : [31, 17, 7, 39][i] * fade((d + 0.217) / 0.445);
    return { frame, elapsed, d, ox: x + recoil - lean };
  }
  function project(plan, i, x, y, hit) {
    const { frame, ox } = posture(plan, i, x, hit.at, 0, hit, 0);
    const [u, v] = marks[i][frame - 6];
    return { x: ox + u, y: y - v };
  }
  function captain(c, image, plan, i, x, y, hx, t, p, last, age, dead, feedback, mini, chapter) {
    if (!image?.naturalWidth) return false;
    if (!chapter && dead === 1) return true;
    const { frame, elapsed, d, ox } = posture(plan, i, x, p, t, last, age);
    const z = scale[i];
    c.save();
    c.globalAlpha = chapter ? 1 : 1 - clamp((dead - 0.624) / 0.376);
    c.fillStyle = "#080d17aa";
    c.beginPath();
    c.ellipse(ox, y, 86, 9, 0, 0, tau);
    c.fill();
    const draw = () =>
      c.drawImage(
        image,
        (frame % 6) * 432,
        Math.floor(frame / 6) * 320,
        432,
        320,
        ox - z * 216,
        y - z * 296,
        z * 432,
        z * 320,
      );
    if (!mini) halo(c, tints[i], ox, y - 96, 128, 0.11);
    draw();
    if (elapsed !== undefined) answer(c, i, ox, y, hx + 55, t, d, feedback, mini);
    if (feedback && last && age >= 0 && age < 0.094) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha *= 0.37 * clamp(1 - age / 0.094);
      draw();
    }
    c.restore();
    return true;
  }

  function bell(c, x, y, turn, size, lit) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(size, size);
    circle(c, 0, -18, 4);
    const brass = gradient(c, -16, -8, 16, 4, "#674022", "#ffc569", "#fff4b4", "#b37036", "#633321");
    poly(c, brass, [-16, 10, -10, 2, -9, -8, -5, -15, 5, -15, 9, -8, 10, 2, 16, 10], "#492e22", 1.44);
    line(c, "#754422", 1.4, -9, 2, 9, 2);
    line(c, "#ffefb4", 2.25, -16, 9, 16, 9);
    disc(c, 5 * sin(turn * 4), 13, 3.73, "#e8b462");
    if (lit) halo(c, "#ffb257", 0, 3, 29, 0.42);
    c.restore();
  }
  function shades(c, x, y, r) {
    c.fillStyle = "#080b11b2";
    c.beginPath();
    c.ellipse(x, y, r, 6, 0, 0, tau);
    c.fill();
  }
  function torch(c, x, y, t) {
    shades(c, x, y, 40);
    line(c, "#593320", 10, x - 28, y - 4, x + 21, y - 10);
    line(c, "#9d5525", 8, x + 28, y - 4, x - 20, y - 10);
    halo(c, "#ff9d32", x, y - 29, 89, 0.5 + 0.16 * sin(t * 9));
    for (let i = 0; i < 11; i++) {
      const u = frac(t * 1.9 + i * 0.617),
        w = 8 + 4 * sin(i);
      const dx = x - 18 + i * 3.6,
        dy = y - 9;
      poly(c, i % 2 ? "#ffd773d9" : "#ff7621ca", [
        dx - w,
        dy,
        dx + 8 * sin(i * 3 + t * 14),
        dy - 16 - 45 * fade(u),
        dx + w,
        dy,
      ]);
      disc(c, dx + 8 * sin(i * t), dy - 24 - 63 * u, (1 - u) * 2.3, "#ffd491");
    }
  }
  function forest(c, v, u, t, y) {
    // The bell leaves the antlers and comes to rest on a cairn.
    const a = ease(u * 2.69);
    const x = 761 + 127 * a,
      gy = y - 105 + 76 * a - 93 * fade(a);
    bell(c, x, gy, (1 - a) * 2 + sin(t * 4) * 0.21, 1.24, true);
    if (u < 0.23) return;
    c.save();
    c.globalAlpha *= ease((u - 0.23) * 4.9);
    const d = ease((u - 0.28) / 0.72);
    if (v === 0) {
      for (let j = 0; j < 5; j++) {
        const ax = 913 + j * 40,
          ay = y - 42 - j * 11 - 7 * sin(t * 2 + j);
        line(c, "#3e3022", 4, ax, y - 3, ax, ay - 15);
        line(c, "#c38844", 1.3, ax + 1, y - 8, ax + 1, ay - 16);
        bell(c, ax, ay, sin(t * 5.5 + j) * 0.36, 0.78, j < d * 6);
        if (j < d * 6) halo(c, "#ecff8e", ax, ay, 33, 0.7 + 0.23 * sin(t * 4 + j));
      }
    } else if (v === 1) {
      for (let k = 0; k < 13; k++) {
        const step = clamp(9 * d - 0.53 * k);
        const x = 903 + 15 * k,
          h = y - 21 - 67 * sin((k * PI) / 14) - (k % 2) * 9;
        c.save();
        c.translate(x, h);
        c.rotate(-0.75 + k * 0.119);
        c.globalAlpha *= step;
        arc(c, 0, 0, 6.8, -0.51, 3.71, "#ffe895", 4.2);
        glint(c, 7, -6, 5 * fade(step), "#f5ffd2");
        c.restore();
      }
    } else if (v === 2) {
      torch(c, 991, y - 4, t);
      for (const k of [0, 1, 2, 3, 4, 5, 6]) {
        const ax = 896 + 29 * k,
          ay = y + 3 + 9 * sin(k * 0.54);
        const boot = gradient(c, ax - 5, ay - 14, ax + 4, ay, "#442e25", "#ad6844");
        poly(
          c,
          boot,
          [
            ax - 4,
            ay - 17,
            ax + 5,
            ay - 17,
            ax + 5,
            ay - 5,
            ax + 10,
            ay - 2,
            ax + 10,
            ay + 2,
            ax - 5,
            ay + 2,
          ],
          "#291e1d",
        );
        line(c, "#d39b63", 2.52, ax - 5, ay - 13, ax + 6, ay - 13);
      }
    } else {
      for (const side of [-1, 1]) {
        const ax = 997 + 66 * side;
        line(c, "#54361d", 7, ax, y, ax, y - 96);
        line(c, "#c99f58", 2, ax - 2, y - 5, ax - 2, y - 94);
        const length = 61 - 39 * d;
        c.beginPath();
        c.moveTo(ax, y - 85);
        c.quadraticCurveTo(ax - side * length, y - 73, ax - side * length * 0.84, y - 36 + 27 * d);
        c.strokeStyle = "#dabc80";
        c.lineWidth = 2.3;
        c.stroke();
        poly(
          c,
          "#995426",
          [ax - 25, y - 107, ax + 19, y - 107, ax + 30, y - 97, ax + 19, y - 87, ax - 25, y - 87],
          "#d6b47a",
          1.6,
        );
        line(c, "#f3e3bb", 2.4, ax - 8, y - 97, ax + 12, y - 97);
        line(c, "#f3e3bb", 2.4, ax + 12, y - 97, ax + 5, y - 102);
      }
    }
    c.restore();
  }
  function foundry(c, v, u, t, y) {
    const d = ease((u - 0.19) * 1.85);
    c.save();
    c.globalAlpha *= ease(u * 7);
    const x = 979;
    if (v === 0) {
      const z = y - 109;
      for (const k of [-1, 1]) {
        line(c, "#26232a", 11, x + 38 * k, y, x + 38 * k, z);
        line(c, "#99694b", 2, x + 42 * k, y, x + 42 * k, z);
      }
      line(c, "#4c3429", 12, x - 52, z, x + 52, z);
      line(c, "#e4a866", 2, x - 52, z - 5, x + 52, z - 5);
      bell(c, x, z + 38, sin(t * 4) * 0.55, 1.81, true);
      for (let k = 0; k < 3; k++)
        arc(c, x, z + 42, 33 + 31 * frac(t * 0.61 + k * 0.34), -0.41, 0.69, "#ffec9a", 1.57);
      for (const q of [-1, 1]) lantern(c, x + 60 * q, y - 17, "#ffaa62", 1.28);
    } else if (v === 1) {
      const lum = gradient(c, x, 38, x, y, "#c4faff00", "#9fcfff37", "#ebecff99");
      poly(c, lum, [x - 119, 55, x - 44, y, x + 33, y, x + 123, 55]);
      halo(c, "#a6d9ff", x, y - 16, 87, 0.65);
      for (let n = 0; n < 23; n++) {
        const a = frac(t * 0.56 + n * 0.72),
          s = sin(n * 4.721);
        const px = x + 60 * s * (0.39 + a),
          py = y - 198 * a;
        c.save();
        c.globalAlpha *= fade(a);
        c.translate(px, py);
        c.rotate(n + 7 * a);
        c.fillStyle = n % 4 ? "#d1efff" : "#835140";
        c.fillRect(-5, -2, 11, n % 4 ? 2 : 6);
        c.restore();
      }
    } else {
      const lift = v === 2;
      const ax = lift ? x : x + 138 * (1 - d);
      const ay = lift ? y - 211 * (1 - d) : y;
      c.save();
      c.translate(ax, ay);
      if (lift) {
        for (const n of [-1, 1]) {
          line(c, "#302427", 3, n * 49, -8, n * 49, -610);
          line(c, "#88542e", 6, n * 47, -8, n * 47, -103);
        }
        line(c, "#764226", 7, -54, -103, 54, -103);
        lantern(c, -31, -84, "#ffb176", 0.9);
        poly(
          c,
          "#161523",
          [-10, -46, -15, -61, -14, -75, -6, -68, 6, -68, 13, -75, 15, -58, 9, -46],
          "#ae7351",
          1.28,
        );
        for (const n of [-1, 1]) disc(c, n * 5, -60, 1.89, "#bbff7a");
      } else {
        for (let n = 0; n < 2; n++) {
          const com = -15 + 37 * n;
          disc(c, com, -53, 11, "#da9961");
          poly(c, n ? "#2b5368" : "#876124", [
            com - 12,
            -64,
            com,
            -72,
            com + 9,
            -68,
            com + 15,
            -58,
            com - 13,
            -57,
          ]);
        }
      }
      const rust = gradient(c, 0, -54, 0, -13, "#674a35", "#342f31", "#4c3026");
      poly(c, rust, [-56, -54, 56, -54, 46, -13, -41, -13], "#a37d59", 2);
      for (let j = -2; j < 3; j++) line(c, "#a4825c", 3.1, j * 20, -52, j * 18, -16);
      for (const n of [-1, 1]) {
        disc(c, n * 30, -11, 11, "#262026");
        arc(c, n * 30, -11, 9, 0, tau, "#b19269", 2);
        disc(c, n * 30, -11, 4.3, "#9e7550");
      }
      lantern(c, -51, -35, "#ffc457", 1.15);
      c.restore();
    }
    c.restore();
  }
  const charts = [
    [
      [-65, 32],
      [-54, -2],
      [-26, -9],
      [-8, -35],
      [15, -16],
      [42, -24],
      [63, 8],
      [26, 14],
      [0, 29],
      [-65, 32],
    ],
    [
      [-177, -36],
      [-154, -19],
      [-119, -8],
      [-68, 2],
      [-62, 21],
      [-17, 24],
      [-11, 44],
      [38, 48],
      [41, 65],
      [78, 68],
    ],
    [
      [-71, 17],
      [66, 17],
      [29, 40],
      [-42, 40],
      [-71, 17],
      [-5, 17],
      [-6, -45],
      [46, 1],
      [-6, 1],
    ],
    [
      [-89, -54],
      [-58, -7],
      [-11, -19],
      [27, -9],
      [37, 52],
      [71, 29],
      [96, -24],
      [27, -9],
    ],
  ];
  function chart(c, v, u, t, y) {
    const d = ease(u * 1.89),
      x = 963,
      cy = y - 117;
    c.save();
    c.globalAlpha *= ease(u * 7);
    c.translate(x, cy);
    if (v === 0 || v === 2) {
      const h = 98 * d;
      const parchment = gradient(c, 0, -61, 0, 64, "#8b6f54", "#f5e2af", "#c2a86f");
      poly(c, parchment, [-h, -61, 0, -58, h, -62, h, 59, 0, 63, -h, 59], "#80502a", 2.6);
      for (const side of [-1, 1]) {
        poly(c, "#71522b", [side * h - 7, -71, side * h + 7, -71, side * h + 7, 70, side * h - 7, 70]);
        line(c, "#efd096", 3.1, side * h - 1, -70, side * h - 1, 68);
      }
      if (d > 0.5) {
        c.save();
        c.globalAlpha *= ease((d - 0.5) * 2);
        arc(c, 0, 0, 39, 0, tau, "#a97137", 1.7);
        for (let j = 0; j < 32; j++) {
          const a = (tau * j) / 32;
          line(c, "#a47a4a", 1, 39 * sin(a), 39 * cos(a), 46 * sin(a), 46 * cos(a));
        }
        c.restore();
      }
    } else if (v === 3) {
      disc(c, 1, -8, 54, "#121831");
      arc(c, 0, -8, 54, 1.3, 5.74, "#f0dcff", 2.65);
      halo(c, "#9979ff", -21, -52, 52, 0.39);
    }
    const path = charts[v],
      z = ease((u - 0.21) * 1.42) * (path.length - 1);
    const tone = v % 2 ? "#b1d9ff" : "#394677";
    for (let j = 0; j <= z; j++) {
      const [a, b] = path[j],
        step = clamp(z - j);
      if (step > 0 && path[j + 1]) {
        const [ex, ey] = path[j + 1];
        line(c, tone, 2, a, b, a + (ex - a) * step, b + (ey - b) * step);
      }
      glint(c, a, b, 6.73 + 1.62 * sin(t * 5.26 + j), tone);
    }
    c.restore();
  }

  function hatchling(c, x, y, t, r) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const px = (13 + j * 6) * side;
        const dx = px + side * 7 + 4 * sin(t * 9 + j);
        line(c, "#ffbb74", 2.89, side * 9, -9, px, -12 + j);
        line(c, "#c86338", 2.89, px, -12 + j, dx, Math.min(0, sin(t * 8 + j * 2 + side) * 5));
      }
      const hand = -23 - 4 * sin(t * 6 + side);
      line(c, "#a7492d", 4, side * 11, -8, side * 19, hand);
      disc(c, side * 19, hand, 6, "#ef713d");
      arc(c, side * 19, hand, 7.26, 0, 3.38, "#ffbc65", 2.84);
    }
    const shell = gradient(c, 0, -23, 0, -2, "#ffcc88", "#bd4e2c");
    poly(c, shell, [-19, -12, -11, -22, 11, -22, 18, -12, 13, -5, -13, -5], "#7a3425", 1.5);
    for (const s of [-1, 1]) {
      disc(c, s * 7, -19, 3.87, "#171627");
      disc(c, s * 7 + 1, -20, 1.29, "#f2fdff");
    }
    c.restore();
  }
  function sea(c, v, u, t, y) {
    const d = ease(u * 1.53);
    c.save();
    c.globalAlpha *= ease(u * 4.24);
    if (v === 0 || v === 2) {
      for (let j = 0; j < 5; j++) {
        const a = ease((u - j * 0.083) * 1.64),
          r = 0.58 + j * 0.09;
        const arrival = v === 2 ? 806 - j * 21 : 861 + j * 56;
        const x = 1100 + j * 39 + a * (arrival - 1100 - j * 39);
        const dy = v === 2 ? 88 * ease((a - 0.38) * 1.67) : 0;
        if (!dy) shades(c, x, y, 22 * r);
        hatchling(c, x, y + 3 - dy - 9 * fade(a) + sin(t * 4 + j) * 1.9, t + j, r);
      }
    } else if (v === 1) {
      const mast = 1015;
      line(c, "#492f1c", 17, mast, y, mast, y - 99);
      line(c, "#be8e4e", 2, mast + 4, y, mast + 4, y - 97);
      line(c, "#fff1a9", 3, 804, y - 63, mast, y - 79);
      flag(c, mast, y - 100, "#df7538", t, 1.18);
      for (let j = 0; j < 4; j++) {
        const a = frac(t * 0.52 + j * 0.25);
        c.save();
        c.globalAlpha *= 1 - a;
        arc(c, mast + 15, y - 130, 44 + 97 * a, -0.67, 0.73, "#c5eeff", 2.7);
        c.restore();
      }
    } else {
      const x = 995,
        cy = y - 21 - 21 * d + 1.83 * sin(t * 2.48);
      for (let j = 0; j < 9; j++) {
        const z = cy + 8 + j * 2.9;
        const rx = x - 48 + 8 * sin(t * 3.27 + j * 0.71);
        line(c, j % 2 ? "#ffda8951" : "#8bd1f457", 1.87, rx, z, rx + 69 + 14 * cos(t * 3 + j), z);
      }
      for (let j = 0; j < 11; j++) {
        const sx = x - 57 + j * 11;
        const sag = 18 + 14 * sin((j * PI) / 10);
        c.beginPath();
        c.moveTo(x - 41 + j * 7, cy - 91 + sag);
        c.quadraticCurveTo(x - 44 + j * 6 + 4 * sin(j + t), cy - 42, sx, cy + 6);
        c.lineWidth = j % 5 ? 0.87 : 2.23;
        c.strokeStyle = "#d5b98b";
        c.stroke();
        c.beginPath();
        c.moveTo(x - 57 + j * 1.61, cy - j * 7.7);
        c.quadraticCurveTo(x, cy - j * 7.7 + 14, x + 57 - 2.28 * j, cy - j * 7.7);
        c.lineWidth = 0.98;
        c.strokeStyle = "#916f49";
        c.stroke();
      }
      poly(
        c,
        gradient(c, x, cy - 13, x, cy + 6, "#876648", "#1d2432", "#50352a"),
        [x - 57, cy - 17, x, cy - 11, x + 56, cy - 17, x + 31, cy + 5, x - 34, cy + 5],
        "#b29968",
        1.58,
      );
      for (let j = -2; j <= 2; j++) disc(c, x + j * 13, cy - 6, 2.46, "#f3c68c");
      line(c, "#5e4c3d", 4.8, x, cy - 72, x, cy - 12);
      const sail = gradient(c, x + 4, cy - 51, x + 29, cy - 23, "#868d8b", "#efe7cc", "#9a7c57");
      poly(c, sail, [x + 4, cy - 70, x + 5, cy - 23, x + 35, cy - 26], "#966f4c", 1);
      line(c, "#63615d", 1.14, x + 6, cy - 63, x + 27, cy - 25);
      flag(c, x, cy - 79, dyes[1], t, 0.63);
      lantern(c, x - 36, cy - 21, "#ffc079");
    }
    c.restore();
  }
  const endings = [forest, foundry, chart, sea];
  function ending(c, chapter, y) {
    const { route, time, state } = chapter;
    if (time <= 15.91) return;
    const v = state.company.formation,
      u = clamp((time - 15.91) / 5.34);
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    endings[route](c, v, u, time, y);
    c.restore();
  }
  return { sheet, heights, heart, project, captain, vessel, mast, lens, ending };
})();
