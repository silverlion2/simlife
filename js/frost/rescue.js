"use strict";
// Project all vignettes into Expedition's 1200 x 480 reference frame.
// The object, people, chain, shockwave and shield share the contact clock.
// No timers, offscreen frame buffers, network art or particle histories.
const FrostRescue = (() => {
  const { cos, sin, PI } = Math;
  const tau = 2 * PI;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ink = "#171622",
    gold = "#e3b761";
  const dark = ["#43291b", "#242232", "#353c64", "#242b3c"];
  const shades = ["#915728", "#685255", "#524584", "#795443"];
  const rays = ["#ffd588", "#ff9c54", "#abdbff", "#91edff"];
  function poly(c, fill, points, edge = null, w = 1.32) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function stroke(c, tone, w, ...points) {
    c.strokeStyle = tone;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }
  function oval(c, x, y, r, s, color, edge = null, w = 1.2, rot = 0) {
    c.beginPath();
    c.ellipse(x, y, r, s, rot, 0, tau);
    if (color) {
      c.fillStyle = color;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function graded(c, a, b, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function cargo(c, e, q) {
    if (q.opacity <= 0 || !sheet.naturalWidth) return;
    const i = e.i,
      w = 204,
      h = 256;
    const turn = Math.round(3.5 + 3.495 * sin(q.rotation * 1.12 + e.act * 0.446));
    const ink = ((i % 2) * 8 + turn) * w,
      row = (FrostWayside.passengers.length + (i >> 1)) * h;
    const scale = [0.884, 0.875, 1.016, 0.93][e.act] * 0.753;
    c.save();
    c.globalAlpha *= q.opacity;
    c.translate(q.x, q.y);
    c.rotate(q.rotation);
    c.scale(scale, scale);
    c.drawImage(sheet, ink, row, w, h, -w / 2, -h / 2, w, h);
    c.restore();
  }
  function chain(c, e, q, mini) {
    if (q.local > 0.14) return;
    const letGo = clamp(q.fall * 5);
    c.save();
    c.globalAlpha *= 1 - letGo;
    const mount = q.sx + 18;
    const y = q.sy - 31;
    stroke(c, "#171725", 6, mount, 38, q.sx, y);
    stroke(c, "#ca9353", 2.1, mount - 1.4, 38, q.sx - 1.4, y);
    if (!mini)
      for (let j = 1; j < 6; j++) {
        const k = j / 6;
        oval(c, mount - 18 * k, 38 + (y - 38) * k, 2.2, 5.22, null, "#977e51", 1.4, 0.119);
      }
    for (const side of [-1, 1]) stroke(c, "#b79764", 2.6, q.sx, y, q.sx + side * 26, q.sy - 12);
    c.restore();
  }

  const sheet = new Image();
  sheet.src = "assets/frost/escorts.webp";
  const ready = () => !!sheet.naturalWidth || sheet.complete;
  // Ten real stride poses share a heel baseline. Idle, scan, wave and
  // duck read from the final six cells, also at the same camera angle.
  function runner(c, e, v, y, j) {
    if (v.x > 1255 || v.x < -52 || !sheet.naturalWidth) return;
    const row = FrostWayside.row(e, j);
    const step = ((Math.floor((v.phase * 10) / tau) % 10) + 10) % 10;
    const pose =
      v.stride > 0.27
        ? step
        : v.wave > 0.04
          ? v.wave > 0.71
            ? 13
            : 12
          : v.worry > 0.174
            ? v.worry > 0.6
              ? 15
              : 14
            : 10 + (v.wave > 0.001 || sin(v.phase) > 0.36 ? 1 : 0);
    const w = 204,
      h = 256,
      foot = 232;
    c.save();
    c.translate(v.x, y - j * 5 - 3);
    oval(c, 0, -1, 26, 4.5, "#060918b9");
    const scale = j ? 0.545 : 0.61;
    c.scale(scale * v.face, scale);
    c.drawImage(sheet, w * pose, h * row, w, h, -w / 2, -foot, w, h);
    c.restore();
  }
  function ward(c, e, q, y, light, mini) {
    if (q.ward < 0.004) return;
    const size = q.ward ** 0.52;
    c.save();
    c.translate(q.tx - 18, y - 94);
    c.globalAlpha *= clamp(q.ward * 1.58);
    c.scale(size, size);
    const hue = e.tint;
    const front = e.front === 3;
    const g = graded(c, hue + "08", hue + "9b", -81, -48, 25, 66);
    const outline = [
      -118, -94, -63, -97, -4, -68, 21, -42, 29, 56, 9, 94, -19, 82, 2, 39, -24, -41, -75, -66, -116, -70,
    ];
    poly(c, g, outline, hue, front ? 4.05 : 2.732);
    const edge = front ? "#ffe5a9" : "#c8eeff";
    stroke(c, edge, 3.17, -118, -89, -63, -91, -9, -62, 13, -38, 24, 52, 6, 82);
    const dims = front ? [41, 48] : [30, 38];
    c.translate(6, -13);
    poly(
      c,
      front ? "#153444d9" : "#1337528b",
      [
        0,
        -dims[1],
        dims[0] * 0.61,
        -26,
        dims[0] * 0.57,
        8,
        0,
        dims[1],
        -dims[0] * 0.57,
        8,
        -dims[0] * 0.61,
        -26,
      ],
      edge,
      3,
    );
    if (front) {
      stroke(c, gold, 3, -15, -16, 15, -16);
      stroke(c, gold, 3, 0, -31, 0, 23);
      for (const k of [-1, 1]) stroke(c, gold, 3, 0, 22, k * 15, 5, k * 9, 7);
    } else {
      poly(c, hue, [0, -22, 9, -2, 0, 18, -9, -2], edge);
      stroke(c, "#fff6de", 2.2, 0, -18, 0, 6);
    }
    if (!mini) light(c, 0, 0, 52, hue, 0.274);
    c.restore();
  }
  function hook(c, id, sx, sy, x, y, glow, tint, mini, light) {
    const dx = x - sx,
      dy = y - sy;
    const reach = Math.hypot(dx, dy);
    if (reach < 1) return;
    c.save();
    c.translate(sx, sy);
    c.rotate(Math.atan2(dy, dx));
    c.globalAlpha *= clamp(glow * 1.55);
    const line = graded(c, tint + "00", tint, 0, 0, reach, 0);
    if (id === 1 || id === 4) {
      const drop = id === 4 ? 0 : 14 * (1 - glow);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(reach * 0.47, drop, reach, 0);
      c.lineWidth = id === 4 ? 4.15 : 2.76;
      c.strokeStyle = line;
      c.stroke();
      if (id === 1) {
        poly(c, "#d0eea8", [reach - 26, -2, reach + 3, -3, reach - 3, 8, reach - 4, 1, reach - 24, 2]);
        for (const d of [-1, 1])
          poly(c, tint, [reach - 52, 0, reach - 63, d * 5, reach - 46, d * 4, reach - 39, 0]);
      } else {
        stroke(c, "#fffad1", 1.91, 0, 0, reach, 0);
        for (let j = 0; j < 3; j++) {
          const w = (j - 1) * 19;
          stroke(c, tint, 3.6, reach - 22, w * 0.35, reach - 43, w);
        }
      }
    } else if (id === 5) {
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(reach * 0.24, (k - 1) * 96, reach * 0.63, (1 - k) * 66, reach, 0);
        c.strokeStyle = line;
        c.lineWidth = 3.4;
        c.stroke();
      }
      oval(c, reach, 0, 9, 19, null, "#fae0ff", 2.4);
    } else if (id === 2) {
      for (let j = 0; j < 5; j++) {
        const v = reach * (0.18 + j * 0.171);
        const w = 5 + j * 1.5;
        poly(c, tint, [v - 21, 0, v, -w, v + 22, 0, v, w], "#eafeff", 2.2);
        poly(c, "#effaff", [v - 15, 0, v, -w + 1, v + 11, 0]);
      }
    } else {
      const h = id === 3 ? 22 : 13;
      poly(c, line, [-8, 0, reach * 0.5, -h, reach + 22, 0, reach * 0.5, h]);
      stroke(c, "#fffae3", 3, 0, 0, reach + 1, 0);
    }
    if (!mini) light(c, reach, 0, 39, tint, 0.36);
    c.restore();
  }
  function shock(c, e, q, y, feedback, mini) {
    const u = clamp(q.local / 0.815);
    if (u <= 0 || u >= 1) return;
    const n = mini ? 4 : feedback ? 11 : 6;
    c.save();
    c.globalAlpha *= 1 - u * u;
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + e.seed;
      const high = 38 + 41 * sin(a * 0.76);
      const x = q.tx + u * (24 + cos(a) * (94 + 12 * (i % 3)));
      const h = Math.min(y - 6, q.ty + u * 214 + (u * u - u) * (high + 58) * 5.6);
      c.save();
      c.translate(x, h);
      c.rotate(u * 5.23 + a);
      const width = 3 + (i % 4);
      poly(
        c,
        i % 2 ? shades[e.i] : rays[e.i],
        [-width, -width, 1, -2, width * 1.95, width * 0.74, -width * 0.17, width],
        dark[e.i],
        1.45,
      );
      c.restore();
    }
    c.restore();
  }
  function create({ text, light, pulse, burst }) {
    function behind(c, e, q, y, mini, lens, print = false) {
      c.save();
      c.lineJoin = "round";
      c.lineCap = "round";
      chain(c, e, q, mini);
      for (let j = e.escort - 1; j >= 0; j--) {
        if (mini && j > 0) continue;
        const v = FrostWayside.runner(e, q, j);
        runner(c, e, v, y - 8, j);
        if (!print && !mini && j === 0 && q.d < -0.57 && v.x > 886 && v.x < 1096) {
          const edge = lens ? clamp((1138 - v.x * lens.scale - lens.dx) / 39) : 1;
          c.globalAlpha *= edge * clamp((-0.57 - q.d) * 4);
          const chroma = rays[e.i];
          const a = y - 133 + sin(v.phase) * 3;
          poly(c, chroma, [v.x - 8, a, v.x + 8, a, v.x, a + 9], ink, 1.3);
          text(c, e.role, v.x, a - 11, 19, "#ffecc9");
          c.globalAlpha = 1;
        }
      }
      c.restore();
    }
    function front(c, e, q, x, y, offset, mini, feedback) {
      if (q.opacity <= 0 && q.ward <= 0.001) return;
      c.save();
      c.lineJoin = "round";
      c.lineCap = "round";
      if (q.local > -0.312 && q.local < 0.52) {
        const connect = (h) => {
          const hand = x + offset[h.lane] + [59, 57, 73, 47, 63, 24][h.id];
          const height = y - [87, 82, 96, 75, 83, 73][h.id];
          hook(c, h.id, hand, height, q.tx, q.ty, q.glow, FrostCompany.party[h.id].color, mini, light);
        };
        if (e.pair && !mini) connect(e.pair.from);
        connect(e.main);
      }
      ward(c, e, q, y, light, mini);
      if (!mini && q.local < -0.07 && q.fall > 0.002) {
        const streak = graded(c, rays[e.i] + "00", rays[e.i] + "83", q.x + 67, q.y - 19, q.x, q.y);
        poly(c, streak, [q.x, q.y - 29, q.x + 107, q.y - 33, q.x + 14, q.y + 24]);
      }
      if (e.i === 2 && q.opacity) light(c, q.x, q.y, 55, "#9dc4ff", 0.519 * q.opacity);
      cargo(c, e, q);
      if (q.local >= 0 && q.local < 0.78) {
        const d = q.local / 0.78;
        pulse(c, q.tx, q.ty, e.tint, d, e.cover ? 91 : 57);
        light(c, q.tx, q.ty, 60, e.tint, (1 - d) ** 2 * 0.845);
        if (feedback && !mini) burst(c, q.tx, q.ty, d, rays[e.i]);
      }
      shock(c, e, q, y, feedback, mini);
      c.restore();
    }
    function caption(c, e, q) {
      const i = e.act;
      const outcome = q.d > 0.635;
      const lead = q.local < -0.499;
      const desc = lead ? e.detail : outcome ? e.ending : e.line;
      const tint = lead ? rays[e.i] : outcome ? "#c1eaae" : e.tint;
      c.save();
      c.translate(11, 60);
      const fill = graded(c, "#09121ce2", "#08121a00", 230, 0, 373, 0);
      c.fillStyle = fill;
      c.fillRect(0, 0, 373, 69);
      c.fillStyle = tint;
      c.fillRect(0, 2, 3, 66);
      const kind = e.cover ? "掩护" : "突进";
      text(c, e.title + "  ·  " + kind, 16, 25, 20, tint, "left");
      text(c, desc, 16, 55, 22, "#fff0ce", "left");
      for (let j = 0; j < 4; j++) {
        const x = 202 + j * 17;
        poly(
          c,
          j <= i ? tint : "#19212b",
          [x - 5, 18, x, 13, x + 5, 18, x, 23],
          j === i ? "#ffffff" : "#c4b18d",
        );
      }
      c.restore();
    }
    return { behind, front, caption };
  }
  return { create, ready, sheet };
})();
