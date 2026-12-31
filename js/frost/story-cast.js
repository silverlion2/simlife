"use strict";
// Pin visible rank fittings to the same exported joints as the weapons.
const FrostCast = (() => {
  const colors = ["#ff9537", "#a8f362", "#79dcff", "#fdcf70", "#ff8b4f", "#e7abff"];
  const accent = ["#ffdf73", "#78ffe3", "#eef4ff", "#98f6ff", "#fff1a0", "#ffc98a"];
  const tau = 2 * Math.PI;
  const saturate = (n) => Math.max(0, Math.min(1, n));
  const fade = (p) => Math.sin(Math.PI * saturate(p));
  function poly(c, color, points, edge = null, width = 1) {
    c.fillStyle = color;
    c.beginPath();
    for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
    c.closePath();
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function line(c, color, w, x, y, dx, dy) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(dx, dy);
    c.stroke();
  }
  function disc(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function halo(c, color, x, y, r, power = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#fff8de");
    g.addColorStop(0.12, color + "d7");
    g.addColorStop(0.48, color + "52");
    g.addColorStop(1, color + "00");
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= saturate(power);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function arc(c, x, y, r, from, to, color, width) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(x, y, r, from, to);
    c.stroke();
  }
  function crystal(c, x, y, size, color, side = "#315076") {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    poly(c, color, [0, -1.5, 1, -0.1, 0.28, 1.05, -1, 0.19]);
    poly(c, side, [0.22, -0.07, 1, -0.1, 0.28, 1.05, -1, 0.19]);
    poly(c, "#f3ffff", [0, -1.5, 0.22, -0.07, -1, 0.19]);
    c.restore();
  }
  function petal(c, x, y, theta, r, col) {
    c.save();
    c.translate(x, y);
    c.rotate(theta);
    poly(c, col, [0, 0, 0.27 * r, -0.22 * r, r, -0.2 * r, 0.56 * r, 0.06 * r]);
    line(c, "#fff7c9ae", Math.max(0.7, r * 0.059), 0, 0, r * 0.78, -r * 0.143);
    c.restore();
  }
  function note(c, x, y, theta, r, col) {
    c.save();
    c.translate(x, y);
    c.rotate(theta);
    disc(c, -r * 0.14, r * 0.21, r * 0.26, col);
    line(c, col, r * 0.18, r * 0.04, r * 0.18, r * 0.04, -r * 0.83);
    poly(c, col, [0, -0.83 * r, 0.61 * r, -0.48 * r, 0.64 * r, -0.18 * r, 0.04 * r, -0.45 * r]);
    c.restore();
  }

  // The atlas exposes both ends of the actual instrument. Work in stage
  // units, so a clasp keeps the same scale as its wearer in the tiny card.
  const alloys = [
    { rim: "#4d261f", body: "#955231", face: "#c78249", shine: "#f1c38c" },
    { rim: "#242a38", body: "#455363", face: "#8399ac", shine: "#dce6de" },
    { rim: "#422021", body: "#85502d", face: "#c99348", shine: "#f5d893" },
  ];
  const talent = (actor) => (actor.trait === 1 ? accent : colors)[actor.id];
  function setting(c, x, y, r, metal, tone) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    // Gold cut rim, recessed bed and the returning facet of the stone.
    poly(c, metal.face, [0, -1.41, 1.19, -0.24, 0.67, 0.87, -0.28, 1.32, -1.17, 0.14], metal.rim, 0.36);
    poly(c, "#211c21", [0, -1.15, 0.97, -0.19, 0.55, 0.78, -0.25, 1.06, -0.93, 0.08]);
    poly(c, tone, [0, -0.95, 0.78, -0.18, 0.17, 0.85, -0.73, 0.09]);
    poly(c, "#150e2299", [-0.73, 0.09, 0.19, -0.11, 0.78, -0.18, 0.17, 0.85]);
    poly(c, "#fff8d6dd", [0, -0.95, 0.08, -0.31, -0.73, 0.09]);
    c.restore();
  }
  function band(c, x, y, r, w, metal, color = metal.face) {
    // Sheet rolled around a circular shaft. The thin dark lip keeps the
    // silver strip legible on top of an already sunlit iron barrel.
    const l = x - w * 0.5;
    c.fillStyle = metal.rim;
    c.fillRect(l - 0.47, y - r, w + 0.94, 2 * r);
    c.fillStyle = color;
    c.fillRect(l, y - r * 0.85, w, 1.39 * r);
    c.fillStyle = "#20151f5c";
    c.fillRect(l, y + 0.04 * r, w, 0.46 * r);
    c.fillStyle = metal.shine;
    c.fillRect(l - 0.12, y - r * 0.69, w + 0.24, r * 0.32);
  }
  function brooch(c, actor, metal, tone, small) {
    const { rank, id } = actor;
    const wing = rank >= 5;
    if (small) {
      // Fewer than nine pixels across in the watch. Keep the stepped
      // silhouette and branch colour rather than subpixel scratchwork.
      if (wing) poly(c, metal.body, [-11, 1, -13, -4, -7, -3, -8, -8, 1, -6, -2, 4], metal.face, 1);
      disc(c, 0, 0, rank < 4 ? 6 : 7, metal.rim);
      disc(c, 0, -0.6, rank < 4 ? 4.9 : 5.8, metal.face);
      disc(c, 0, 0, rank < 4 ? 3.7 : 4.4, "#23232a");
      crystal(c, 0, 0, rank < 6 ? 2.12 : 2.87, tone, metal.body);
      return;
    }
    const shield = id === 3;
    // A shoulder clasp is mounted on the near pauldron, never the face.
    c.rotate(-0.12);
    if (wing) {
      if (id === 4) {
        for (let j = 0; j < 3; j++) {
          const x = -10.8 + j * 2.72,
            y = -2 + j * 1.31;
          line(c, "#241819", 3.4, x, y + 4, x + 3.4, y - 3.69);
          line(c, metal.face, 2.2, x, y + 4, x + 3.4, y - 3.69);
          line(c, metal.shine, 0.81, x - 0.4, y + 2.56, x + 2.78, y - 3.32);
          line(c, metal.rim, 1.34, x + 2.32, y - 2.4, x + 4.13, y - 1.48);
        }
      } else if (id === 2) {
        for (let j = 0; j < 3; j++) {
          const x = -10.16 + j * 3.91,
            y = -3.83 - 2.33 * j;
          poly(c, metal.face, [-6, 3, x, y, 1.35, -1], metal.rim, 0.88);
          poly(c, j === 1 ? tone : metal.shine, [-4, 1, x, y, x + 3, y + 2]);
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const x = -13.12 + j * (id === 1 ? 1.47 : 2.17),
            y = 0.93 - j * 3.4;
          if (id === 5) {
            line(c, metal.rim, 2.28, x + 1, y, -1, -1);
            line(c, metal.face, 1.24, x + 1, y, -1, -1);
            disc(c, x + 1.75, y, 1.26, j === 1 ? tone : metal.shine);
          } else {
            poly(c, metal.body, [-3, 5, x + 2, y + 3, x, y, -4, -2], metal.rim, 0.99);
            poly(c, id === 1 ? "#65794d" : metal.face, [x, y, x + 5, y + 1.86, -3, 0, -4, -2]);
            line(c, metal.shine, 0.73, x + 0.35, y + 0.25, -4, -0.25 - j * 0.88);
          }
        }
      }
    }
    const rim = shield
      ? [-6.7, -4.4, 0, -7.27, 6.6, -4.2, 5.75, 2.44, 0, 8.6, -5.79, 2.28]
      : [-6.37, -2.61, -1.48, -6.73, 3.39, -5.49, 6.45, -1.02, 4.9, 4.1, -1.53, 6.46, -6.21, 2.92];
    if (rank < 4) c.scale(0.81, 0.81);
    c.translate(0.31, 0.78);
    poly(c, "#251820bb", rim, "#1c1820a6", 1.03);
    c.translate(-0.31, -0.78);
    const edge = c.createLinearGradient(-4, -5.2, 2.8, 6.4);
    edge.addColorStop(0, metal.shine);
    edge.addColorStop(0.34, metal.face);
    edge.addColorStop(0.73, metal.body);
    edge.addColorStop(1, metal.rim);
    poly(c, edge, rim, metal.rim, 0.67);
    line(c, metal.face, 0.89, rim[8], rim[9], rim[10], rim[11]);
    line(c, metal.shine, 1.13, rim[0], rim[1], rim[2], rim[3]);
    line(c, metal.shine, 0.75, rim[2], rim[3], rim[4], rim[5]);
    c.scale(0.75, 0.75);
    const recess = c.createRadialGradient(-1.9, -2.1, 0, 0, 0, 7);
    recess.addColorStop(0, tone + "86");
    recess.addColorStop(0.68, "#302429");
    recess.addColorStop(1, metal.rim);
    poly(c, recess, rim, metal.shine, 0.42);
    if (rank >= 4 && !small) {
      for (let j = 0; j < (rank % 2 ? 3 : 2); j++) {
        const a = -2.53 + 1.11 * j;
        disc(c, 5.78 * Math.cos(a), 5.78 * Math.sin(a), 0.82, metal.shine);
      }
    }
    setting(c, 0, 0, rank >= 7 ? 4.16 : rank >= 3 ? 3.28 : 2.46, metal, tone);
    if (rank === 8 && !small) line(c, "#fff4d8", 0.64, -1.91, -1.39, 0.94, -2.97);
  }
  // Both ends of the bow are exported nocks. Its bent handle sits 7.13
  // units forward of their centre. Fit each limb independently of the draw.
  function nocks(c, rank, m, tone) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      poly(
        c,
        m.body,
        [-2.26, 38.91, -1.3, 42.81, 1.15, 47.4, 1.9, 44.9, 0.21, 41.21, 0.18, 38.12],
        m.rim,
        0.68,
      );
      line(c, m.shine, 0.92, 1.1, 46.3, -0.49, 40.64);
      if (rank >= 5) {
        poly(c, m.face, [0.19, 39.4, -0.59, 33.99, 2.71, 27.6, 3, 34.1], m.rim, 0.63);
        poly(c, tone, [0, 35.36, 2.48, 28.57, 1.92, 33.4]);
        for (let j = 0; j < 2; j++) line(c, m.shine, 0.82, -2.2, 39.09 + j * 1.57, 0.52, 39.53 + j * 1.57);
      }
      if (rank >= 7) {
        poly(c, m.body, [6.82, 11, 10.6, 9.64, 12.4, 16.6, 8, 24.9, 8.4, 16.5], m.rim, 0.77);
        poly(c, m.shine, [9.4, 11.5, 11.6, 16.6, 8.3, 23.9, 10.3, 15.8]);
        setting(c, 8.7, 13.49, 1.93, m, tone);
      }
      c.restore();
    }
  }
  function cage(c, rank, m, tone) {
    band(c, -17.31, 0, 3.1, 3.1, m);
    if (rank >= 5) band(c, -11.9, 0, 4.3, 2.51, m, tone);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(1, s);
      poly(c, m.body, [-15.4, 0.4, -11.94, 5.6, -3.6, 9, 2.76, 8.4, -5.79, 5.4], m.rim, 0.66);
      poly(c, m.shine, [-13.55, 3, -3.65, 7.6, 2.76, 8.4, -4.8, 8.3]);
      if (rank >= 7) {
        poly(c, m.face, [-8, 4.3, -4.6, 8.7, 2.92, 12.2, -0.43, 7.6], m.rim, 0.53);
        poly(c, tone, [-5.5, 6.5, 0.17, 9.4, 1.64, 11.1, -2.92, 8.9]);
      }
      c.restore();
    }
    if (rank >= 5) setting(c, -2, 0, 3.8, m, tone);
  }
  // Cut out the near arm before gilding the shield or soundbox behind it.
  // Each occluder clips separately, so crossing two bones doesn't reopen
  // a hole at the elbow. No pixel readback from the viewport or atlas.
  function cover(c, x, y, u, v, r, cx, cy, reach) {
    const dx = u - x,
      dy = v - y;
    const at = saturate(((cx - x) * dx + (cy - y) * dy) / Math.max(0.01, dx * dx + dy * dy));
    if ((x + at * dx - cx) ** 2 + (y + at * dy - cy) ** 2 > (r + reach) ** 2) return;
    const a = Math.atan2(v - y, u - x) - Math.PI / 2;
    c.beginPath();
    const margin = reach + 3;
    c.moveTo(cx - margin, cy - margin);
    c.lineTo(cx + margin, cy - margin);
    c.lineTo(cx + margin, cy + margin);
    c.lineTo(cx - margin, cy + margin);
    c.closePath();
    c.moveTo(u + Math.cos(a) * r, v + Math.sin(a) * r);
    c.arc(u, v, r, a, a + Math.PI);
    c.arc(x, y, r, a + Math.PI, a + tau);
    c.closePath();
    c.clip("evenodd");
  }
  function sleeve(c, pose, x, y, reach) {
    cover(c, pose[4], -pose[5], pose[6], -pose[7], 4.64, x, y, reach);
  }
  function quarter(c, frame, pose) {
    const yaw = pose[8],
      roll = pose[9];
    c.translate(frame[10], -frame[11] - roll * 8.12 * Math.sin(yaw));
    c.rotate(-roll);
    c.scale(Math.cos(yaw), 1);
  }

  function behindArm(c, frame, pose, r) {
    const [, , , , ex, ey, hx, hy] = pose;
    const tx = frame[8],
      ty = frame[9],
      x = frame[10],
      y = -frame[11];
    cover(c, frame[6], -frame[7], ex, -ey, 5.31, x, y, r);
    sleeve(c, pose, x, y, r);
    cover(c, hx - 0.416 * (tx - hx), -hy + 0.416 * (ty - hy), tx, -ty, 2.25, x, y, r);
    cover(c, tx - 2, -ty, tx + 2, -ty, 8.5, x, y, r);
    quarter(c, frame, pose);
  }
  function buckler(c, frame, pose, rank, m, tone) {
    c.save();
    behindArm(c, frame, pose, 21);
    const n = rank >= 7 ? 8 : 4;
    for (let i = 0; i < n; i++) {
      const r = i % (n / 2) === 0 ? (rank >= 5 ? 20 : 14) : i % 2 === 0 ? 11 : 9.8;
      poly(c, m.face, [-2.38, -6.2, -2.78, -r * 0.63, 0, -r, 2.68, -r * 0.66, 1.93, -5.61], m.rim, 0.58);
      poly(c, m.shine, [0, -r, -2.45, -r * 0.65, -1.49, -7, 0, -8.1]);
      c.rotate(tau / n);
    }
    disc(c, 0, 0, 7.6, m.rim);
    arc(c, 0, 0, 6.8, 0, tau, m.face, 1.65);
    arc(c, 0, 0, 6.72, -2.98, -1.05, m.shine, 1.3);
    if (rank >= 5)
      for (let j = 0; j < 8; j++)
        disc(c, 5.29 * Math.sin((j * tau) / 8), 5.29 * Math.cos((j * tau) / 8), 0.7, m.shine);
    setting(c, 0, 0, rank >= 7 ? 4.5 : 3.6, m, tone);
    c.restore();
    if (rank >= 5) setting(c, frame[8], -frame[9], rank >= 7 ? 2.9 : 2.19, m, tone);
  }
  function rose(c, rank, m, tone) {
    // Bridge and strings keep their natural wood. Inlay only the pegbox,
    // the exposed half of the rim and the rose under the plucking hand.
    arc(c, 1.8, 0, 11.1, 1.8, 4.7, m.rim, 1.73);
    arc(c, 1.8, 0, 11.3, 1.8, 4.7, m.face, 1.06);
    if (rank >= 5) {
      arc(c, 6.42, 0, 5, 0, tau, m.rim, 1.78);
      for (let i = 0; i < 6; i++) {
        const q = (i * tau) / 6;
        arc(c, 6.42 + 2.22 * Math.cos(q), 2.22 * Math.sin(q), 2.21, 0, tau, i % 2 ? tone : m.shine, 0.59);
      }
      arc(c, 6.42, 0, 4.97, 0, tau, m.face, 1);
      for (let j = 0; j < 3; j++) line(c, "#ffe5b48a", 0.44, -4.1, j * 1.44 - 1.41, 19.5, j * 1.39 - 1.39);
    }
    for (let i = 0; i < (rank >= 7 ? 6 : 2); i++) {
      const x = 48.2 - i * 1.14,
        y = i % 2 === 0 ? -5.2 : 5.2;
      line(c, m.rim, 1.62, x, 0, x, y);
      disc(c, x, y, 1.76, m.body);
      disc(c, x - 0.35, y - 0.4, 1.11, i < 2 ? tone : m.shine);
    }
    if (rank >= 7) setting(c, 49.7, 0, 2.15, m, tone);
  }
  // At a 175px watch the original nock and cutting edge can be thinner
  // than half a pixel. Follow actual projected tool pins. No enlarged
  // weapon silhouettes, additive flashes or coloured outlines.
  function smallTool(c, id, frame, pose) {
    const x = frame[8],
      y = -frame[9];
    let u = frame[10],
      v = -frame[11];
    if (id === 3) {
      // The other pin is the kite shield. Start at the mace hand.
      u = pose[6];
      v = -pose[7];
    }
    const length = Math.hypot(x - u, y - v);
    if (length < 8) return;
    c.save();
    c.translate(u, v);
    c.rotate(Math.atan2(y - v, x - u));
    if (id === 1) {
      c.scale(length / 89.6, 1);
      for (const end of [0, 1]) {
        c.save();
        c.translate(end ? 89.6 : 0, 0);
        c.scale(end ? -1 : 1, 1);
        c.beginPath();
        c.moveTo(3, 0);
        c.bezierCurveTo(15, 4, 22, 13, 37, 10);
        c.strokeStyle = "#d7b67bbd";
        c.lineWidth = 2.4;
        c.stroke();
        c.restore();
      }
    } else {
      const start = id === 3 ? 4 : id === 5 ? length * 0.33 : 2;
      const end = id === 3 ? length - 7 : length - 1;
      const drop = id === 4 ? -1.6 : 0;
      line(c, "#241c20a8", 4.1, start, 1.7 + drop, end, 1.7);
      line(c, id === 0 || id === 2 ? "#daeeeeca" : "#e6bd84bc", 2.4, start, -0.7 + drop, end, -0.7);
    }
    c.restore();
  }
  function equipment(c, actor, frame, pose, small = false, clasp) {
    if (!actor) return;
    if (small) smallTool(c, actor.id, frame, pose);
    if (actor.rank < 2) return;
    const { rank, id } = actor;
    const m = alloys[rank < 4 ? 0 : rank < 6 ? 1 : 2],
      tone = talent(actor);
    const tx = frame[8],
      ty = -frame[9],
      hx = frame[10],
      hy = -frame[11];
    const angle = Math.atan2(ty - hy, tx - hx);
    const length = Math.hypot(tx - hx, ty - hy);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    c.save();
    const [x, h, u, v, facing] = clasp;
    sleeve(c, pose, x, -h, 17);
    c.translate(x, -h);
    if (!small) {
      // Foreshorten the fitting along the projected face normal.
      // Keep the branch legible as the raised arm turns away.
      const tilt = 0.73 / (1 + Math.max(0, facing));
      c.transform(1 - tilt * u * u, tilt * u * v, tilt * u * v, 1 - tilt * v * v, 0, 0);
      c.globalAlpha *= saturate((facing + 0.08) / 0.39);
      const scale = [0.846, 0.711, 0.742, 0.87, 0.808, 0.726][id];
      c.scale(scale, scale);
    }
    c.rotate((frame[6] - pose[4]) / 75);
    brooch(c, actor, m, tone, small);
    c.restore();
    if (rank >= 3) {
      c.save();
      switch (id) {
        case 0:
          c.translate(hx, hy);
          c.rotate(angle);
          if (rank >= 5) {
            poly(c, m.rim, [2, -1.65, length * 0.8, 0, 2, 1.66]);
            poly(c, rank >= 7 ? tone : m.face, [5, -0.83, length * 0.75, 0, 5, 0.54]);
            line(c, m.shine, 0.67, 6.4, -1.61, length * 0.61, -0.44);
          }
          for (const side of [-1, 1]) {
            c.save();
            c.scale(1, side);
            poly(c, m.body, [0, 1.82, -2.67, 6.6, 0, 11.1, 1.44, 8.2, 5.4, 2.05], m.rim, 0.71);
            poly(c, m.shine, [0, 11.1, -1.13, 6.1, 2.24, 1.86, 1.52, 6.47]);
            if (rank >= 7) line(c, tone, 0.83, 1.52, 7.5, 5.5, 2.64);
            c.restore();
          }
          setting(c, 2.86, 0, rank >= 7 ? 3.6 : 2.83, m, tone);
          break;
        case 1:
          c.translate((hx + tx) / 2, (hy + ty) / 2);
          c.rotate(angle + Math.PI / 2);
          c.scale(1, length / 89.6);
          nocks(c, rank, m, tone);
          break;
        case 2:
          c.translate(tx, ty);
          c.rotate(angle);
          cage(c, rank, m, tone);
          break;
        case 3:
          buckler(c, frame, pose, rank, m, tone);
          break;
        case 4:
          c.translate(tx, ty);
          c.rotate(angle + Math.atan2(3.799, 58.61));
          if (rank >= 5) band(c, -15.76, 0, 4.2, 2.5, m);
          if (rank >= 7) {
            band(c, -23.61, 0, 3.8, 1.79, m, tone);
            line(c, m.shine, 0.79, -23.79, -2.68, -5.3, -2.72);
          }
          band(c, -9.8, 0, 4.3, 2.17, m, tone);
          band(c, -4.9, 0, 5.42, 1.88, m);
          band(c, -1.27, 0, 6.44, 2.48, m);
          line(c, "#211a20", 1.09, -0.07, -3.1, -0.07, 3.12);
          break;
        case 5:
          sleeve(c, pose, hx, hy, 53);
          c.translate(hx, hy);
          c.rotate(angle);
          rose(c, rank, m, tone);
          break;
      }
      c.restore();
      if (rank === 8) {
        // Pinpoint catch light on the metal only. Leave the surrounding
        // silhouette dark enough to distinguish an actual release.
        const h = id === 5 || id === 3 || id === 0;
        const x = h ? hx : tx,
          y = h ? hy : ty;
        halo(c, tone, x, y, id === 3 ? 8.5 : 6.1, small ? 0.36 : 0.44);
      }
    }
    c.restore();
  }

  function bowSight(c, x, y, u, trait, mini) {
    if (trait !== 1 || u <= 0) return;
    const r = 9.4 + 12.6 * (1 - u);
    c.save();
    c.globalAlpha *= fade(u) * 0.73;
    for (const k of [-1, 1]) {
      const start = k < 0 ? Math.PI : 0;
      arc(c, x, y, r, start - 0.67, start + 0.67, "#b4e9c4", mini ? 2 : 1.16);
      line(c, "#c0e1b3", 1.286, x + k * (r + 2.7), y, x + k * (r - 3.314), y);
    }
    c.restore();
  }
  function frost(c, x, y, u, trait, tone, mini) {
    const focus = 0.37 + 0.63 * u;
    c.save();
    c.translate(x, y);
    c.globalAlpha *= focus;
    halo(c, tone, 0, 0, 11 + 7 * focus, focus * 0.531);
    if (trait === 1) {
      c.rotate(-0.44 + u * 0.94);
      const r = 19 - 5 * u;
      c.beginPath();
      c.moveTo(r * 0.11, -r);
      c.bezierCurveTo(r * 1.31, -r * 0.484, r * 1.42, r * 0.477, -r * 0.18, r);
      c.bezierCurveTo(r * 0.885, r * 0.293, r * 0.84, -r * 0.386, r * 0.11, -r);
      c.fillStyle = "#a6ceffcd";
      c.fill();
      arc(c, -r * 0.057, 0, r * 1.031, -0.573, 0.691, "#e1ffff", 0.81);
    } else if (trait === 0) {
      c.rotate(0.51 - u * 0.72);
      for (let n = 0; n < 6; n++) {
        c.rotate(tau / 6);
        const r = n % 2 ? 10 : 16.3;
        poly(c, n === 2 ? "#99dfff" : "#a6dbff", [-1.35, -5, 0, -r * focus - 3, 1.51, -5]);
      }
    }
    for (let n = 0; n < (mini ? 2 : 4); n++) {
      const turn = n * 1.56 + u * 0.966;
      const r = 7 + 17 * (1 - u) + (n % 2) * 3;
      c.save();
      c.rotate(turn);
      crystal(c, 0, -r, 1.631 + 0.922 * u, tone);
      c.restore();
    }
    c.restore();
  }
  function report(c, x, y, a, sx, sy, d, tone, trait, mini) {
    const fire = saturate(1 - d / 0.077);
    if (fire > 0) {
      // The short jet recoils with the muzzle; the detached powder cloud
      // stays where the charge fired. The pan flashes at the breech.
      c.save();
      c.translate(x, y);
      c.rotate(a);
      const length = fire * (trait === 1 ? 40 : 33);
      c.globalAlpha *= Math.sqrt(fire);
      halo(c, "#db6029", 3, 0, 19, 0.74);
      halo(c, tone, -53, 1, 9, 0.58);
      poly(c, "#dc6a28c0", [
        0,
        -3.61,
        length * 0.4,
        -7.91,
        length * 0.37,
        -3,
        length,
        0,
        length * 0.42,
        3,
        length * 0.58,
        6.8,
        1,
        2.26,
      ]);
      poly(c, "#ffe5ad", [
        0,
        -2.892,
        length * 0.36,
        -2.23,
        length * 0.83,
        0,
        length * 0.19,
        1.746,
        0,
        2.31,
      ]);
      c.restore();
    }
    if (mini || d >= 0.36) return;
    const alpha = c.globalAlpha;
    for (let n = 0; n < 5; n++) {
      const t = saturate((d - 0.016 * n) / 0.286);
      if (t === 0 || t === 1) continue;
      const h = sx + 9 + n * 4 + (11 + 2.1 * n) * t,
        v = sy - (21 + 3 * n) * t + 5 * Math.sin(n * 2.942 + t * 2);
      const r = (4 + 13 * t) * (0.83 + 0.09 * n);
      const smoke = c.createRadialGradient(h, v, 0, h, v, r);
      smoke.addColorStop(0, t < 0.292 ? "#ffbb7f" : "#bbb0a7");
      smoke.addColorStop(0.546, "#a39c94a9");
      smoke.addColorStop(1, "#b5b0a500");
      c.globalAlpha = alpha * fade(t) * 0.25;
      c.fillStyle = smoke;
      c.fillRect(h - r, v - r, r * 2, r * 2);
    }
    for (let i = 0; i < (trait === 1 ? 8 : 5); i++) {
      const t = saturate(d / (0.154 + i * 0.023));
      if (t === 1) continue;
      const back = trait === 0 && i === 2;
      const vx = back ? -22 : 31 + 16 * Math.sin(3.533 * i);
      const h = sx + (back ? -54 : 5) + vx * t,
        v = sy - (back ? 32 : 18 * Math.cos(1.843 * i)) * t + 17 * t * t;
      c.globalAlpha = alpha * (1 - t);
      line(c, i % 2 ? "#f9a35e" : tone, 0.88, h, v, h - vx * 0.079, v + 1.23);
    }
  }
  function strings(c, frame, pose, x, y, age, tone, mini) {
    const phase = age < 0 ? saturate(age / 0.254 + 1) : saturate(1 - age / 0.192);
    if (phase <= 0) return;
    c.save();
    c.translate(x, y);
    sleeve(c, pose, frame[10], -frame[11], 28);
    c.translate(frame[10], -frame[11]);
    c.rotate(Math.atan2(frame[11] - frame[9], frame[8] - frame[10]));
    c.globalAlpha *= phase;
    const swing = age < 0 ? phase : Math.sin(age * 114) * phase;
    for (const k of [-1, 1]) {
      c.beginPath();
      c.moveTo(-4.7, k * 1.52);
      c.quadraticCurveTo(8, k * 1.78 + 4.9 * swing, 27, k * 1.7);
      c.strokeStyle = k === 1 ? tone : "#ffe5ab";
      c.lineWidth = mini ? 1.259 : 0.852;
      c.stroke();
    }
    halo(c, tone, 6, 0, 9, 0.422);
    c.restore();
  }
  // Draw from the hand while winding up, then leave the free projectile
  // and its smoke at the actual release point, independent of recovery.
  function support(c, actor, frame, pose, x, y, sx, sy, ex, ey, d, feedback, mini) {
    if (!feedback) return;
    const { id, trait } = actor,
      tone = talent(actor);
    const u = saturate((d + 0.26) / 0.26);
    c.save();
    c.lineCap = "round";
    if (id === 1 && d < 0) bowSight(c, ex, ey, u, trait, mini);
    if (id === 2 && d < 0) frost(c, sx, sy, u, trait, tone, mini);
    if (id === 4 && d >= 0) {
      const a = Math.atan2(frame[11] - frame[9], frame[8] - frame[10]) + Math.atan2(3.799, 58.61);
      report(c, x + frame[12], y - frame[13], a, sx, sy, d, tone, trait, mini);
    }
    if (id === 5) strings(c, frame, pose, x, y, d, tone, mini);
    c.restore();
  }

  // The barrier springs from the front rail of the kite shield. Its
  // curvature, pitch and occlusion are those of the actual wooden board.
  function ward(c, frame, pose, u, mini, feedback) {
    if (u <= 0 || u >= 1) return;
    c.save();
    behindArm(c, frame, pose, 38);
    const strength = fade(u);
    const spread = 2.4 + 5 * strength;
    const r = 17.7 - 4.71 * Math.tan(pose[8]);
    const edge = c.createLinearGradient(-6, -29, 8, 37);
    edge.addColorStop(0, "#519cb010");
    edge.addColorStop(0.21, "#78d4fa");
    edge.addColorStop(0.4, "#d1f9ff");
    edge.addColorStop(0.67, "#86dcfe");
    edge.addColorStop(1, "#1c609012");
    c.globalAlpha *= strength * (feedback ? 0.89 : 0.49);
    c.beginPath();
    c.moveTo(-3, -31);
    c.quadraticCurveTo(r + spread + 7, -19, r + spread, -3);
    c.quadraticCurveTo(r + spread - 2, 19, -3, 36);
    c.quadraticCurveTo(r - 1, 12, r - 1, -17);
    c.closePath();
    const glass = c.createLinearGradient(-3, 4, r + spread, 4);
    glass.addColorStop(0, "#10305100");
    glass.addColorStop(0.52, "#278ec642");
    glass.addColorStop(0.84, "#75c8fb62");
    glass.addColorStop(1, "#e3ffff10");
    c.fillStyle = glass;
    c.fill();
    c.beginPath();
    c.moveTo(-3, -31);
    c.quadraticCurveTo(r + spread + 7, -19, r + spread, -3);
    c.quadraticCurveTo(r + spread - 2, 19, -3, 36);
    c.strokeStyle = edge;
    c.lineWidth = mini ? 2.83 : 1.56;
    c.stroke();
    if (!mini && feedback) {
      c.beginPath();
      c.moveTo(8, -25);
      c.quadraticCurveTo(r + spread + 8.5, -15, r + spread + 3, -4);
      c.quadraticCurveTo(r + spread + 2, 7, r - 3, 19);
      c.lineWidth = 0.73;
      c.stroke();
    }
    c.restore();
  }
  function front(c, actor, frame, pose, x, y, shot, d, block, feedback, mini) {
    if (!shot && block < 0) return;
    const { trait, id } = actor;
    const col = talent(actor);
    c.save();
    c.translate(x, y);
    c.lineCap = "round";
    if (id === 3 && (trait === 1 || block >= 0)) {
      const u = block >= 0 ? 0.27 + 0.73 * block : (d + 0.21) / 0.44;
      ward(c, frame, pose, u, mini, feedback);
    }
    if (shot && d >= -0.364 && d < 0.171) {
      const charge = d < 0 ? 1 + d / 0.364 : 1 - d / 0.171;
      const strength = charge ** (shot.finish ? 0.62 : 1.8);
      c.globalAlpha *= strength * (feedback ? 0.89 : 0.386);
      const x = frame[8],
        y = -frame[9];
      if (id === 0) {
        const a = frame[10],
          b = -frame[11];
        const g = c.createLinearGradient(a, b, x, y);
        g.addColorStop(0, col + "00");
        g.addColorStop(0.36, col + "7a");
        g.addColorStop(0.87, col);
        g.addColorStop(1, "#fff2c9");
        line(c, g, shot.finish ? 2.626 : 1.116, a, b, x, y);
      }
      if (feedback) {
        halo(
          c,
          col,
          x,
          y,
          shot.finish ? 14 : id === 3 ? 7 : 5,
          0.26 + 0.35 * saturate(Math.abs(d) / 0.052),
        );
        if (id === 3 && trait === 0 && d >= 0) {
          const u = d / 0.171;
          arc(c, x + 2, y, 4 + 16 * u, -1.344, 0.96, col, (mini ? 3.1 : 1.784) * (1 - u) + 0.38);
        }
      }
    }
    c.restore();
  }

  // Each energy transfer spans two actual strikes by the named partners.
  // Draw behind the line so the equipment and contact pose stay legible.
  function transfer(c, cast, plan, x, y, p, mini, feedback, text) {
    const pair = cast.pairs.find((a) => a.at <= p && p < a.end);
    if (!pair) return;
    const { from, to, index, name } = pair;
    const u = (p - pair.at) / (pair.end - pair.at),
      light = fade(u);
    const a = x + plan.orders.offset[from.lane],
      b = x + plan.orders.offset[to.lane];
    const mid = (a + b) * 0.5,
      rise = 176 + Math.abs(a - b) * 0.122;
    const hue = colors[from.id],
      tone = colors[to.id];
    const draw = (q, dy = 0) => [a + (b - a) * q, y - 81 - dy - 4 * q * (1 - q) * (rise - 81)];
    c.save();
    const edge = c.createLinearGradient(a, y, b, y);
    edge.addColorStop(0, hue);
    edge.addColorStop(0.48, "#fff7d8");
    edge.addColorStop(1, tone);
    c.globalAlpha = 0.67 * light;
    c.beginPath();
    c.moveTo(a, y - 81);
    c.quadraticCurveTo(mid, y - 2 * rise + 81, b, y - 81);
    c.lineWidth = mini ? 7 : 4.8;
    c.strokeStyle = hue + "66";
    c.stroke();
    c.lineWidth = mini ? 3 : 1.83;
    c.strokeStyle = edge;
    c.stroke();
    const turn = saturate((p - pair.at) / Math.max(0.12, to.at - pair.at));
    const [h, v] = draw(turn);
    if (feedback) halo(c, tone, h, v, 19, 1);
    c.globalAlpha = Math.min(1, light * 1.86);
    for (let j = 0; j < (mini ? 2 : 5); j++) {
      const q = turn - j * 0.071;
      if (q < 0.03 || q > 0.991) continue;
      const [dx, dy] = draw(q, feedback ? Math.sin(j * 7 + q * 8) * 5 : 0),
        color = j ? hue : tone;
      if (index === 0 || index === 5) petal(c, dx, dy, 3.03 - 0.42 * j, 18 - j * 1.81, color);
      else if (index === 3) note(c, dx, dy, 0.18 + j * 0.22, 14 - j * 1.24, color);
      else if (index === 1) disc(c, dx, dy, 5 - j * 0.41, color);
      else crystal(c, dx, dy, 6 - j * 0.58, color);
    }
    if (!mini && text) {
      const baseline = y - rise - 11 - 7 * light;
      const label = c.createLinearGradient(mid - 55, 0, mid + 55, 0);
      label.addColorStop(0, "#080c1600");
      label.addColorStop(0.47, "#080c16ef");
      label.addColorStop(1, "#080c1600");
      c.fillStyle = label;
      c.fillRect(mid - 55, baseline - 25, 110, 34);
      for (const k of [-1, 1])
        poly(c, k < 0 ? tone : hue, [
          mid + 38 * k,
          baseline - 10,
          mid + 30 * k,
          baseline - 14,
          mid + 30 * k,
          baseline - 6,
        ]);
      text(c, name, mid, baseline, 22, "#fff1c6");
    }
    c.restore();
  }
  return { equipment, support, front, transfer, poly, disc, line, halo, arc, crystal, petal, note, talent };
})();
