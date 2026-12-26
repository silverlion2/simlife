"use strict";
// Registration is in the original atlas pixel grid, with both heels as
// origin. Each entry locates the nearest shoulder and the moving business
// end of the weapon. The sword also records its guard. The sprite poses
// are never bent or stretched to make worn fittings appear to move.
const FrostCast = (() => {
  const anchors = [
    [
      [-11, -225, 147, -221, 10, -155],
      [31, -216, -115, -64, -44, -151],
      [32, -226, -127, -79, -43, -169],
      [17, -222, 168, -229, 53, -160],
      [-24, -225, 128, -307, 56, -184],
      [-27, -237, -166, -266, -25, -302],
      [20, -200, 246, -201, 139, -201],
      [13, -215, 189, -51, 76, -127],
    ],
    [
      [18, -207, 122, -225],
      [20, -204, 123, -229],
      [-2, -200, 58, -291],
      [3, -202, 81, -300],
      [3, -197, 116, -321],
    ],
    [
      [11, -192, 110, -188],
      [19, -209, 118, -202],
      [-15, -211, 79, -264],
      [-10, -216, 118, -299],
      [11, -212, 181, -222],
    ],
    [
      [-10, -210, -102, -110, 85, -175],
      [-17, -210, -105, -126, 86, -170],
      [-29, -208, -101, -80, 70, -174],
      [-9, -212, -82, -283, 78, -179],
      [39, -197, 168, -196],
    ],
    [
      [-17, -191, 138, -194],
      [-18, -189, 136, -198],
      [-40, -193, 114, -220],
      [-20, -165, 169, -177],
      [-55, -170, 126, -236],
    ],
    [
      [-21, -210, 100, -223, 21, -166],
      [-24, -206, 97, -227, 23, -170],
      [-22, -227, 89, -239, 17, -174],
      [-24, -228, 110, -235, 25, -178],
      [-26, -193, 145, -210, 37, -147],
    ],
  ];
  const starts = [0, 12, 17, 27, 32, 37];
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

  // Each rank family is visible on the shoulder, with the chosen talent
  // repeated in the gem. Tint the fittings, never the face or clothes.
  function brooch(c, actor, x, y, metal) {
    const { rank, id, trait } = actor;
    const tint = trait === 1 ? accent[id] : colors[id];
    c.save();
    c.translate(x, y);
    if (rank >= 4 && id === 1) {
      for (let j = 0; j < 3; j++) petal(c, -3, -2, 3.26 + j * 0.387, 41 - j * 5, j % 2 ? tint : "#427456");
    } else if (rank >= 4 && id === 2) {
      for (let j = 0; j < 3; j++)
        crystal(c, -17 + j * 13, -13 - j * 2, 9 + 5 * (j % 2), j % 2 ? tint : "#6b8cb7");
    } else if (rank >= 4 && id === 5) {
      for (let j = 0; j < 3; j++) {
        const phase = j * 0.71;
        line(c, "#d6bc74", 2.43, -6, -4, -23 - 9 * Math.cos(phase), -11 - j * 7);
        disc(c, -23 - 9 * Math.cos(phase), -11 - j * 7, 3.72, tint);
      }
    } else if (rank >= 4 && id === 4) {
      for (let j = 0; j < 3; j++) {
        line(c, "#452517", 7.386, -21 + j * 7, -13 + j * 5, -30 + j * 7, 5 + j * 5);
        line(c, "#ebcb85", 4.671, -21 + j * 7, -13 + j * 5, -30 + j * 7, 5 + j * 5);
      }
    } else if (rank >= 5) {
      for (let n = 0; n < 3; n++) {
        const high = n * 10;
        poly(
          c,
          metal,
          [-4, 8 - high * 0.35, -30 + high * 0.35, -1 - high, -15 + high * 0.29, -3 - high, 4, -6],
          "#321e15",
          1.45,
        );
        line(c, "#ffebbd", 1.75, -28 + high * 0.34, -1 - high, -4, -2 - high * 0.35);
      }
    }
    const crest =
      id === 3
        ? [-17, -15, 15, -17, 19, 1, 0, 24, -20, 5]
        : [-20, 0, -11, -16, 10, -19, 23, -8, 15, 9, 3, 19, -14, 11];
    poly(c, metal, crest, "#331f21", 2.45);
    poly(c, "#171e2b", [-13, -1, -3, -12, 14, -9, 12, 1, 4, 11, -9, 7]);
    line(c, "#fff0b8", 2.41, -11, -14, 8, -16);
    crystal(c, 2, -0.7, rank > 5 ? 8.9 : 6.95, tint);
    if (rank === 8) halo(c, tint, 2, 0, 24, 0.51);
    if (rank >= 3)
      for (let n = 0; n < ((rank - 1) % 3) + 1; n++) disc(c, 1 + 6 * n, 14 - 3 * n, 2.4, "#feecb7");
    c.restore();
  }
  function equipment(c, actor, index) {
    if (!actor || actor.rank < 2) return;
    const { rank, id, trait } = actor;
    const pose = index - starts[id],
      points = anchors[id][pose];
    if (!points) return;
    const [x, y, tx, ty, hx, hy] = points;
    const tint = trait === 1 ? accent[id] : colors[id];
    const metal = c.createLinearGradient(-17, -15, 21, 21);
    metal.addColorStop(0, rank < 4 ? "#c17b42" : rank < 6 ? "#52769d" : "#dc8f34");
    metal.addColorStop(0.35, rank < 4 ? "#cba476" : rank < 6 ? "#f5ffff" : "#fff1a7");
    metal.addColorStop(0.64, rank < 4 ? "#77432b" : rank < 6 ? "#718eaf" : "#ce7530");
    metal.addColorStop(1, rank < 4 ? "#563734" : rank < 6 ? "#37516d" : "#6f321c");
    c.save();
    c.scale(0.394, 0.394);
    c.lineJoin = "round";
    c.lineCap = "round";
    brooch(c, actor, x, y, metal);
    if (rank >= 3) {
      const gold = rank < 6 ? "#dfc798" : "#ffe199";
      switch (id) {
        case 0: {
          const turn = Math.atan2(ty - hy, tx - hx),
            d = Math.hypot(tx - hx, ty - hy);
          c.save();
          c.translate(hx, hy);
          c.rotate(turn);
          if (rank >= 6) {
            poly(c, "#ffae414d", [8, -7, d, 0, 8, 8]);
            line(c, tint, 2.8, 9, -5, d, 0);
          }
          poly(c, gold, [-6, -2, -8, -25, 6, -15, 15, 0, 6, 15, -8, 25, -6, 2], "#7d3d1a", 2);
          crystal(c, 3, 0.25, 7, tint, "#87382a");
          c.restore();
          break;
        }
        case 1:
          petal(c, tx, ty, -2.44, 22, gold);
          petal(c, tx, ty, -1.71, 17, tint);
          if (rank >= 5) petal(c, tx, ty, -3.21, 17, "#87c56c");
          break;
        case 2:
          if (rank >= 5) arc(c, tx, ty, 22, -2.7, 1.6, gold, 2.7);
          crystal(c, tx, ty, rank >= 6 ? 17 : 12, tint);
          break;
        case 3:
          if (hx !== undefined) {
            c.save();
            c.translate(hx, hy);
            c.scale(0.59, 1);
            arc(c, 0, 0, 34, 0, tau, gold, 4.1);
            for (let j = 0; j < 6; j++) {
              c.rotate(tau / 6);
              poly(c, gold, [0, -46, 7, -25, -7, -25]);
            }
            crystal(c, 0, 0, 12, tint);
            c.restore();
          }
          if (rank >= 5)
            for (let j = 0; j < 4; j++)
              crystal(c, tx + 11 * Math.cos(j * 1.57), ty + 11 * Math.sin(j * 1.57), 5, tint);
          break;
        case 4:
          c.save();
          c.translate(tx, ty);
          c.rotate([-0.34, -0.36, -0.59, -0.054, -0.37][pose]);
          for (let j = 0; j < (rank >= 6 ? 3 : 2); j++) {
            const r = 10 + 2 * j;
            line(c, "#673317", 7, -15 * j, -r, -15 * j, r);
            line(c, j === 1 ? tint : gold, 3.6, -15 * j, -r, -15 * j, r);
          }
          c.restore();
          break;
        case 5:
          arc(c, hx, hy, 24, 0, tau, gold, 2.48);
          if (rank >= 5)
            for (let j = 0; j < 8; j++)
              disc(c, hx + 24 * Math.cos((j * tau) / 8), hy + 24 * Math.sin((j * tau) / 8), 3, tint);
          petal(c, tx, ty, -1.6, 20, tint);
          petal(c, tx, ty, -1.04, 15, gold);
          break;
      }
      if (rank >= 7) halo(c, tint, tx, ty, rank === 8 ? 33 : 21, rank === 8 ? 0.8 : 0.5);
    }
    c.restore();
  }

  function support(c, actor, sx, sy, ex, ey, shot, p, feedback, mini) {
    const { id, trait } = actor;
    const d = p - shot.launch,
      v = saturate(d / (shot.at - shot.launch));
    const focus = saturate((d + 0.26) / 0.26);
    const tone = trait === 1 ? accent[id] : colors[id];
    const cx = sx + (ex - sx) * v,
      cy = sy + (ey - sy) * v;
    if (mini && !feedback) return;
    c.save();
    c.lineCap = "round";
    if (d < 0 && id === 1) {
      const x = sx - 55 + 47 * focus;
      line(c, tone, 2.1, x - 17, sy, x + 2, sy);
      if (trait === 1) {
        const r = 9 + 23 * (1 - focus);
        arc(c, ex, ey, r, 0, tau, "#a7f8bdc2", 1.6);
        for (let n = 0; n < 4; n++) {
          const q = (n * Math.PI) / 2;
          line(
            c,
            tone,
            1.4,
            ex + (r + 4) * Math.sin(q),
            ey + (r + 4) * Math.cos(q),
            ex + (r - 5) * Math.sin(q),
            ey + (r - 5) * Math.cos(q),
          );
        }
      }
    }
    if (d < 0 && id === 2) {
      const x = sx - 36,
        y = sy - 36;
      c.globalAlpha *= focus;
      if (trait === 1) {
        arc(c, x, y, 23, -2.45, 1.39, tone, 3);
        arc(c, x - 3, y, 28, -2.68, 1.26, tone, 1.4);
      } else if (trait === 0) {
        for (let n = 0; n < 4; n++) {
          const q = (n * tau) / 4 + 0.41 * focus;
          petal(c, x, y, q, n % 2 ? 19 : 28, "#b2f3ff");
        }
      }
      for (let n = 0; n < 3; n++) {
        const q = (n * tau) / 3 + focus * 1.55;
        crystal(c, x + 31 * Math.sin(q), y + 22 * Math.cos(q), 4, tone);
      }
    }
    if (d >= 0 && id === 4) {
      const age = saturate(d / 0.33);
      if (feedback && !mini) {
        for (let n = 0; n < 5; n++) {
          const u = saturate((age - n * 0.06) * 1.22);
          const r = (3 + 12 * u) * (1 + n * 0.08);
          c.globalAlpha = 0.39 * fade(u);
          disc(
            c,
            sx + 16 * u + n * 8,
            sy - 34 * u + 7 * Math.sin(n * 28 + u),
            r,
            trait === 1 ? "#ffbe81" : "#cedbea",
          );
        }
        if (trait === 0)
          for (let j = 0; j < 2; j++) {
            const u = saturate((d - j * 0.062) / 0.27);
            c.save();
            c.translate(sx - 61 - u * 44, sy - 7 - 46 * Math.sin(u * 3.1) + 55 * u * u);
            c.rotate(u * 8 + j);
            c.globalAlpha = fade(u);
            c.fillStyle = "#7e401e";
            c.fillRect(-5, -3, 10, 6);
            c.fillStyle = "#ffe49a";
            c.fillRect(-5, -2, 10, 3);
            c.restore();
          }
      }
      if (trait === 1 && age < 1) {
        c.globalAlpha = fade(age) * 0.83;
        for (let n = 0; n < 4; n++) {
          const h = (n - 1.5) * Math.sin(age * 2.71) * 14;
          line(c, "#f9cc8d", 1.6, sx + 15, sy - h * 0.16, sx + 57 + 13 * n, sy + h);
        }
      }
    }
    if (feedback && d >= 0 && v < 1) {
      c.globalAlpha = fade(v);
      if (id === 1) {
        const a = cy - 17 * Math.sin(v * Math.PI);
        if (trait === 0)
          for (let n = 0; n < (mini ? 2 : 6); n++)
            petal(
              c,
              cx - 26 - n * 11,
              a + Math.sin(v * 7 + n * 2) * (n * 2 + 7),
              2.89 + Math.cos(n) * 0.64,
              14 - 0.95 * n,
              tone,
            );
        else if (trait === 1) for (const k of [-1, 1]) line(c, tone, 2, cx - 42, a + k * 9, cx - 18, a);
      }
      if (id === 2 && trait === 1) {
        const x = cx - 22,
          y = cy - 39 * Math.sin(v * Math.PI);
        arc(c, x, y, 26, -1.35, 1.35, "#b39aff", 4);
        arc(c, x, y, 28, -1.23, 1.23, "#cfffff", 2);
      }
      if (id === 5) {
        for (let j = 0; j < (mini ? 2 : 5); j++) {
          const u = saturate(v - j * 0.035);
          const x = sx + (ex - sx) * u - 23,
            y = sy + (ey - sy) * u;
          const swing = Math.sin(u * 6 + j * 1.4);
          if (trait === 1) note(c, x, y + 36 * swing, 0.24 + swing * 0.48, 13, tone);
          else if (trait === 0)
            arc(c, x - 27 * j, y + swing * 12, 22 + 18 * u, -0.69, 0.69, "#a88bec", 3 - j * 0.43);
          else if (j < 3) note(c, x, y + 21 * swing, 0.075 + swing * 0.32, 9, tone);
        }
      }
    }
    c.restore();
  }
  function front(c, actor, x, y, ex, ey, shot, d, feedback, mini) {
    if (!shot || d < -0.21 || d > 0.23) return;
    const { trait, id } = actor,
      col = trait === 1 ? accent[id] : colors[id];
    c.save();
    c.lineCap = "round";
    if (id === 3 && trait === 1) {
      const u = saturate((d + 0.21) / 0.44);
      c.globalAlpha = 0.96 * fade(u);
      for (let n = 0; n < 4; n++) {
        const a = -0.96 + n * 0.49;
        const b = a + 0.408;
        const r = 47 + 7 * fade(u),
          cx = x + 21,
          cy = y - 78;
        const points = [
          cx + r * Math.cos(a),
          cy + r * Math.sin(a),
          cx + (r + 6) * Math.cos(a),
          cy + (r + 6) * Math.sin(a),
          cx + (r + 6) * Math.cos(b),
          cy + (r + 6) * Math.sin(b),
          cx + r * Math.cos(b),
          cy + r * Math.sin(b),
        ];
        poly(c, "#7ad2fde0", points, "#e2f9ff", 1.31);
      }
    } else if (id === 0 && trait === 0) {
      const u = saturate((d + 0.11) / 0.3);
      c.globalAlpha = 0.83 * fade(u);
      for (const k of [-1, 1]) {
        const a = -1.04 + 1.15 * u;
        arc(c, x - 12, y - 72, 91 + 9 * k, a, a + 0.65, "#ffe5a8", 1.95);
      }
    } else if (trait >= 0 && d >= 0) {
      const u = saturate(d / 0.23);
      c.globalAlpha = fade(u);
      for (let n = 0; n < (mini ? 4 : 7); n++) {
        const a = (n - 3) * 0.36;
        if (id === 3) {
          arc(c, ex, ey, 14 + u * (52 + 13 * n), a - 0.135, a + 0.14, col, 3.8 * (1 - u) + 0.49);
        } else {
          const x = ex + u * (50 + 37 * Math.cos(n * 13)) * Math.cos(a),
            y = ey + 95 * u * Math.sin(a);
          poly(c, col, [x - 12, y - 4, x + 13 * Math.cos(a), y + 13 * Math.sin(a), x - 7, y + 3]);
          if (feedback && !mini) line(c, "#fff0b7", 1.4, x, y, x - 28 * Math.cos(a), y - 28 * Math.sin(a));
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
    if (!mini) {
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
  return { equipment, support, front, transfer, poly, disc, line, halo, arc, crystal, petal };
})();
