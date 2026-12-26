"use strict";
// The clock is shared with offline settlement. Sample the same attack phases at any frame rate.
const Expedition = (() => {
  const load = (src) => {
    const image = new Image();
    image.src = src;
    return image;
  };
  const backgrounds = [
    // The title panorama can change independently from the walkable bridge.
    load("assets/frost/path.png"),
    load("assets/frost/mine.png"),
    load("assets/frost/stars.png"),
    load("assets/frost/strait.png"),
  ];
  const sheet = load("assets/frost/knights.png"),
    company = load("assets/frost/company.png"),
    companions = load("assets/frost/companions.png"),
    foes = load("assets/frost/foes.png"),
    hides = load("assets/frost/quarry.png"),
    drakes = load("assets/frost/drakes.png");
  const Scenic = FrostScenic;
  const Tales = FrostBallads,
    Cast = FrostCast,
    Stage = FrostBalladArt;
  const tau = Math.PI * 2;
  const clamp = (n) => Frost.clamp(n, 0, 1);
  // Atlas rectangles followed by the ankle midpoint. All poses share a single scale.
  const frames = [
    [0, 0, 350, 340, 191, 330],
    [356, 0, 307, 340, 520, 330],
    [720, 0, 340, 338, 889, 329],
    [1077, 0, 371, 340, 1265, 330],
    [0, 370, 322, 337, 168, 697],
    [332, 351, 331, 357, 520, 697],
    [670, 414, 444, 288, 832, 697],
    [1074, 394, 370, 312, 1232, 697],
    [0, 738, 362, 318, 132, 1046],
    [367, 720, 331, 340, 533, 1046],
    [701, 751, 399, 309, 822, 1046],
    [1102, 736, 340, 324, 1253, 1046],
    // Archer, arcanist and foundry guardian. Each clip shares a foot baseline,
    // including follow-through frames that extend beyond the stance.
    [0, 0, 317, 316, 162, 306],
    [327, 0, 304, 316, 485, 306],
    [646, 0, 289, 316, 797, 309],
    [952, 0, 317, 316, 1097, 309],
    [1275, 0, 330, 316, 1426, 309],
    [0, 336, 312, 303, 159, 622],
    [326, 332, 299, 307, 481, 630],
    [645, 332, 277, 311, 792, 635],
    [965, 317, 273, 324, 1092, 635],
    [1270, 335, 349, 306, 1409, 635],
    [0, 655, 324, 316, 136, 952],
    [327, 657, 315, 314, 457, 952],
    [643, 655, 312, 316, 773, 952],
    [962, 642, 282, 329, 1089, 956],
    [1247, 656, 372, 315, 1386, 951],
    // The three volunteers. One common scale, pivots on the ground plane.
    [13, 0, 266, 320, 155, 310],
    [350, 0, 254, 320, 488, 307],
    [669, 0, 251, 320, 806, 310],
    [994, 0, 257, 320, 1126, 310],
    [1291, 0, 328, 320, 1427, 310],
    [20, 330, 293, 308, 150, 623],
    [347, 326, 298, 310, 477, 617],
    [686, 332, 252, 308, 801, 625],
    [970, 364, 315, 276, 1090, 625],
    [1319, 350, 290, 291, 1460, 625],
    [3, 644, 286, 327, 146, 958],
    [334, 641, 277, 330, 476, 958],
    [665, 640, 256, 331, 795, 960],
    [974, 644, 287, 327, 1118, 960],
    [1284, 667, 327, 304, 1438, 960],
    // Northern adversaries. Last slot per row is a genuine recoil pose.
    [8, 0, 309, 312, 155, 305],
    [335, 0, 310, 312, 480, 307],
    [650, 0, 302, 311, 807, 307],
    [957, 3, 356, 310, 1115, 307],
    [1314, 3, 299, 310, 1457, 307],
    [7, 344, 322, 285, 152, 620],
    [330, 339, 315, 290, 473, 622],
    [646, 311, 286, 317, 802, 622],
    [931, 348, 373, 281, 1097, 622],
    [1296, 351, 316, 278, 1476, 622],
    [0, 632, 301, 339, 133, 958],
    [301, 631, 320, 340, 464, 958],
    [619, 628, 301, 343, 780, 960],
    [928, 645, 386, 326, 1094, 960],
    [1292, 639, 327, 332, 1464, 960],
  ];
  const baseLine = [402, 356, 373, 362];
  // The shoulder is the flight anchor. The wings may extend above or below
  // this point. Two of the strike frames share a gutter with the next tail.
  const wings = [
    [0, 0, 507, 500, 209, 303],
    [507, 0, 511, 500, 714, 293],
    [1019, 0, 517, 504, 1238, 268],
    [12, 509, 475, 502, 201, 809],
    [435, 635, 590, 355, 702, 823],
    [1025, 522, 511, 485, 1230, 808],
  ];
  function fly(c, x, y, t, phase, walk, boss) {
    const up = (Math.cos(t * 10.3) + 1) / 2;
    const wing = up > 0.7 ? 0 : up < 0.24 ? 2 : 1;
    const index = walk || phase < 0.124 || phase > 0.84 ? wing : phase < 0.34 ? 3 : phase < 0.55 ? 4 : 5;
    const [sx, sy, w, h, ax, ay] = wings[index];
    const strike = index === 4 ? Math.sin(((phase - 0.34) / 0.21) * Math.PI) : 0;
    const px = x + (boss ? 36 : 20) - strike * 26;
    const py = y - (boss ? 122 : 105) + Math.sin(t * 5.15) * 6 + strike * 7;
    c.fillStyle = "#04142477";
    c.beginPath();
    c.ellipse(px, y, 74, 7, 0, 0, tau);
    c.fill();
    c.save();
    c.translate(px, py);
    const scale = boss ? 0.513 : 0.423;
    c.scale(scale, scale);
    if (index === 3 || index === 4) {
      c.beginPath();
      if (index === 3) {
        c.moveTo(-ax, -ay);
        c.lineTo(434 - ax, -ay);
        c.lineTo(434 - ax, 803 - ay);
        c.lineTo(495 - ax, 814 - ay);
        c.lineTo(495 - ax, 1024 - ay);
        c.lineTo(-ax, 1024 - ay);
      } else {
        c.moveTo(438 - ax, -ay);
        c.lineTo(1025 - ax, -ay);
        c.lineTo(1025 - ax, 1024 - ay);
        c.lineTo(498 - ax, 1024 - ay);
        c.lineTo(498 - ax, 808 - ay);
        c.lineTo(438 - ax, 805 - ay);
      }
      c.closePath();
      c.clip();
    }
    c.drawImage(drakes, sx, sy, w, h, sx - ax, sy - ay, w, h);
    c.restore();
    if (index === 3) light(c, px - 154 * scale, py - 141 * scale, 17 + phase * 60, "#16d8dc", 0.85);
    if (index === 4) {
      const q = (phase - 0.34) / 0.21;
      const x0 = px - 240 * scale,
        y0 = py - 70 * scale;
      light(c, x0, y0, 32, "#55edff", 0.78);
      for (let i = 0; i < 5; i++) {
        const a = (q + i * 0.2) % 1;
        light(c, x0 - a * 88, y0 + a * (40 + 8 * Math.sin(t * 19 + i)), (1 - a) * 23 + 7, "#0ddfc8", 0.88);
      }
    }
  }
  function foam(c, t, pan, mini) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = "#64fdf2";
    for (let i = 0; i < (mini ? 35 : 122); i++) {
      const u = (i * 0.1643 + t * (0.28 + (i % 6) * 0.066)) % 1;
      const v = Math.sin(Math.PI * u);
      c.globalAlpha = v * 0.51;
      const x = ((i * 51.177) % 1240) + Math.sin(i * 14.1) * u * 31 - pan;
      if (x > 198 && x < 1000) continue;
      const y = 349 - v * (11 + 21 * Math.sin(i * 4.6)) * 2;
      c.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
    }
    c.strokeStyle = "#bfebff";
    c.lineWidth = 1;
    c.beginPath();
    c.globalAlpha = 0.27;
    for (let i = 0; i < (mini ? 29 : 120); i++) {
      const y = (i * 71.1 + t * (223 + (i % 11) * 16)) % 480;
      const x = ((i * 185.73) % 1382) - y * 0.32;
      c.moveTo(x, y);
      c.lineTo(x - 2, y + 6);
    }
    c.stroke();
    c.restore();
  }
  function light(c, x, y, r, color, intensity = 1) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= intensity;
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "#ffffe6");
    gradient.addColorStop(0.23, color + "ab");
    gradient.addColorStop(1, color + "00");
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function slash(c, x, y, t, color, right) {
    if (t < 0 || t > 1) return;
    c.save();
    c.translate(x, y);
    c.scale(right ? 1 : -1, 1);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.77 * (1 - t * t);
    c.rotate(-0.42 + t * 0.89);
    const edge = c.createLinearGradient(15, -111, 135, 47);
    edge.addColorStop(0, color + "0c");
    edge.addColorStop(0.37, color + "b8");
    edge.addColorStop(0.68, "#fff9df");
    edge.addColorStop(1, color + "47");
    c.shadowColor = color;
    c.shadowBlur = 8;
    c.fillStyle = edge;
    c.beginPath();
    c.moveTo(18, -111);
    c.bezierCurveTo(117, -91, 145, -39, 135, 47);
    c.bezierCurveTo(135, 1, 125, -71, 18, -111);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = edge;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.lineWidth = 1.8 - i * 0.48;
      c.moveTo(12 + i * 8, -114 + i * 6);
      c.bezierCurveTo(110 - i * 17, -100 + i * 9, 147 - i * 7, -46, 138 - i * 4, 33 + i * 4);
      c.stroke();
    }
    c.restore();
  }
  function burst(c, x, y, t, color) {
    if (t < 0 || t > 1) return;
    light(c, x, y, 50, color, 1 - t);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 1 - t;
    c.strokeStyle = color;
    for (let j = 0; j < 18; j++) {
      const a = j * 2.39,
        r = (24 + j * 4) * Math.sqrt(t);
      const dx = Math.cos(a),
        dy = Math.sin(a);
      c.lineWidth = 1 + (j % 2);
      c.beginPath();
      c.moveTo(x + dx * r, y + dy * r + 34 * t * t);
      c.lineTo(x + dx * (r + 11), y + dy * (r + 11) + 34 * t * t);
      c.stroke();
    }
    c.restore();
  }
  function bow(c, released) {
    // The atlas pose keeps the firing hand extended without a bow.
    // The grip is anchored to the hand and the string stays on the nocks.
    c.save();
    c.lineCap = "round";
    const kick = released < 0 ? 0 : Math.exp(-12 * released);
    const snap = kick * Math.sin(86 * released);
    const tip = 46 + 2.6 * snap;
    const string = 46 - 25 * kick * Math.cos(86 * released);
    c.lineWidth = 1.01;
    c.strokeStyle = "#f8e9c5b8";
    c.beginPath();
    c.moveTo(tip, -127);
    c.lineTo(string, -80);
    c.lineTo(tip, -32);
    c.stroke();
    const wood = c.createLinearGradient(43, -91, 68, -106);
    wood.addColorStop(0, "#c39553");
    wood.addColorStop(0.47, "#583815");
    wood.addColorStop(0.81, "#b28247");
    wood.addColorStop(1, "#ffe9ac");
    c.beginPath();
    c.moveTo(tip, -127);
    c.bezierCurveTo(tip - 4, -117, 74, -112, 59, -91);
    c.quadraticCurveTo(54, -80, 59, -69);
    c.bezierCurveTo(75, -52, tip - 3, -42, tip, -32);
    c.strokeStyle = "#27170b";
    c.lineWidth = 4.7;
    c.stroke();
    c.strokeStyle = wood;
    c.lineWidth = 3.1;
    c.stroke();
    c.strokeStyle = "#edc480";
    c.lineWidth = 0.72;
    c.stroke();
    for (const side of [-1, 1]) {
      c.fillStyle = "#c19149";
      c.fillRect(tip - 3, -81 + side * 46.5, 6, 2);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = i === 1 ? "#fff1a4" : "#c19149";
        c.fillRect(56 + i, -81 + side * (10 + i * 2), 6, 1.1);
      }
      c.save();
      c.translate(58, -80 + side * 32);
      c.rotate(-side * 0.55);
      c.fillStyle = "#352819";
      c.fillRect(-2, -4, 4, 8);
      c.fillStyle = "#83c393";
      c.beginPath();
      c.ellipse(0.9, 0.2, 1.55, 3.7, 0.06, 0, tau);
      c.fill();
      c.fillStyle = "#fff7c5";
      c.fillRect(0.2, -2, 1.32, 1.86);
      c.restore();
    }
    c.restore();
  }
  function sprite(c, index, x, y, scale = 1, face = 1, air = 0, actor = null, released = -1) {
    const atlas = index >= 42 ? foes : index >= 27 ? companions : index >= 12 ? company : sheet;
    if (!atlas.naturalWidth) return;
    const [sx, sy, w, h, ax, ay] = frames[index];
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.fillStyle = air > 12 ? "#05091169" : "#050911aa";
    c.beginPath();
    c.ellipse(0, 0, 62 - air * 0.41, 6 - air * 0.04, 0, 0, tau);
    c.fill();
    if (air) c.translate(0, -air / scale);
    // Adjacent blade tips and a crown share one narrow diagonal gutter.
    if (index >= 55) {
      const mask =
        index === 55
          ? [
              [928, 645],
              [1314, 645],
              [1314, 732],
              [1295, 790],
              [1295, 971],
              [928, 971],
            ]
          : [
              [1314, 639],
              [1619, 639],
              [1619, 971],
              [1295, 971],
              [1295, 790],
              [1314, 732],
            ];
      c.beginPath();
      for (const [u, v] of mask) c.lineTo((u - ax) * 0.394, (v - ay) * 0.394);
      c.closePath();
      c.clip();
    }
    c.drawImage(atlas, sx, sy, w, h, (sx - ax) * 0.394, (sy - ay) * 0.394, w * 0.394, h * 0.394);
    if (index === 16) bow(c, released);
    if (actor) Cast.equipment(c, actor, index);
    c.restore();
  }
  const Q = FrostCompany;
  const start = [0, 12, 17, 27, 32, 37],
    sizes = [1.18, 1.035, 1.125, 1.165, 1.12, 1.125];
  const combatFrame = (id, v) => start[id] + (id === 0 ? 2 : 0) + v;
  function soldier(c, id, v, x, y, stance = false, air = 0, actor = null, released = -1) {
    const index = stance ? combatFrame(id, v) : start[id] + v;
    sprite(c, index, x, y, sizes[id], 1, air, actor, released);
  }
  function flare(c, x, y, color, u, wide = 1) {
    if (u < 0 || u > 1) return;
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= (1 - u) * (1 - u);
    c.rotate(-0.36 + u * 0.8);
    for (let j = 0; j < 6; j++) {
      c.rotate(Math.PI / 3);
      const h = wide * (u + 0.43) * (j % 3 === 0 ? 104 : 57);
      c.beginPath();
      c.moveTo(-5, 0);
      c.lineTo(0, h);
      c.lineTo(5, 0);
      c.fillStyle = j % 2 ? color : "#ffefb6";
      c.fill();
    }
    c.restore();
  }
  function pulse(c, x, y, color, u, size = 55) {
    if (u < 0 || u > 1) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= (1 - u) * 0.8;
    c.strokeStyle = color;
    c.lineWidth = 5 * (1 - u) + 0.4;
    c.beginPath();
    c.arc(x, y, 9 + size * Math.sqrt(u), 0, tau);
    c.stroke();
    c.restore();
  }
  function projectile(c, id, x, y, ex, ey, q) {
    if (q < 0 || q > 1) return;
    const color = Q.party[id].color;
    const px = x + (ex - x) * q,
      py = y + (ey - y) * q;
    if (id === 5) {
      for (let i = 0; i < 3; i++) {
        const a = q - i * 0.078;
        if (a <= 0) continue;
        const cx = x + (ex - x) * a,
          cy = y + (ey - y) * a;
        light(c, cx, cy, 23, color, 0.65);
        c.save();
        c.lineWidth = 4 - i;
        c.strokeStyle = color;
        c.shadowColor = "#ad6cff";
        c.shadowBlur = 6;
        c.beginPath();
        c.arc(cx - 17, cy, 22 + 8 * a, -0.86, 0.86);
        c.stroke();
        c.restore();
      }
      return;
    }
    const arc = id === 1 ? 17 : id === 2 ? 39 : 0;
    const y0 = py - arc * Math.sin(q * Math.PI);
    c.save();
    c.translate(px, y0);
    c.rotate(Math.atan2(ey - y - arc * Math.PI * Math.cos(q * Math.PI), ex - x));
    c.globalCompositeOperation = "lighter";
    const g = c.createLinearGradient(-92, 0, 0, 0);
    g.addColorStop(0, color + "00");
    g.addColorStop(1, color);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-97, 0);
    c.lineTo(0, -3);
    c.lineTo(0, 3);
    c.closePath();
    c.fill();
    if (id === 2) {
      light(c, 0, 0, 26, color, 0.9);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = k ? "#61d7ff" : "#d9ffff";
        c.beginPath();
        c.moveTo(13, 0);
        c.lineTo(-3, -7);
        c.lineTo(-36, 0);
        c.lineTo(-6, 4);
        c.closePath();
        c.fill();
        c.translate(-14, k ? 29 : -14);
        c.scale(0.69, 0.69);
      }
    } else if (id === 4) {
      light(c, 0, 0, 15, color);
      c.fillStyle = "#ffed99";
      c.fillRect(-73, -1, 73, 2);
    } else {
      c.fillStyle = "#fffec1";
      c.beginPath();
      c.moveTo(10, 0);
      c.lineTo(-7, -4);
      c.lineTo(-4, 0);
      c.lineTo(-7, 4);
      c.fill();
      c.fillStyle = "#675329";
      c.fillRect(-49, -1.92, 45, 3.84);
      c.fillStyle = "#e3f7a7";
      c.fillRect(-51, -1, 50, 2);
      for (const k of [-1, 1]) {
        c.fillStyle = k < 0 ? "#e2f3bd" : "#5aa876";
        c.beginPath();
        c.moveTo(-32, 0);
        c.lineTo(-43, 5 * k);
        c.lineTo(-52, 5 * k);
        c.lineTo(-47, 0);
        c.fill();
      }
      c.fillStyle = "#ffd771";
      c.fillRect(-9, -1.82, 3.61, 3.64);
    }
    c.restore();
  }
  function support(c, actor, x, y, ex, ey, t, p, plan, walk, feedback, mini) {
    const id = actor.id;
    if (walk) {
      soldier(c, id, Math.floor(t * 9) % 2, x, y, false, 0, actor);
      return;
    }
    const color = Q.party[id].color;
    const shot = plan.hits.find((h) => h.id === id && p > h.launch - 0.26 && p < h.at + 0.23);
    const d = shot ? p - shot.launch : -1;
    const frame = !shot ? 2 : d < 0 ? 3 : d < 0.32 ? 4 : 2;
    const recoil = frame === 4 && id === 4 ? Math.sin((d * Math.PI) / 0.32) * 7 : 0;
    soldier(c, id, frame, x - recoil, y, true, 0, actor, d);
    if (!shot) return;
    const sx = x + (id === 1 ? 61 : id === 4 ? 75 : id === 2 ? 89 : 30),
      sy = y - (id === 1 ? 81 : id === 4 ? 78 : id === 2 ? 99 : 72);
    if (d < 0) {
      if (id === 2) light(c, x + 55, y - 134, 29, color, clamp(4 * (d + 0.25)));
      if (id === 5) pulse(c, x + 5, y - 74, color, (d + 0.26) / 0.31, 49);
    }
    if (id === 4) {
      burst(c, sx, sy, d / 0.31, "#ed9229");
      flare(c, sx, sy, color, d / 0.16, 0.8);
    }
    if (id === 5) pulse(c, sx - 20, sy, color, d / 0.46, 80);
    Cast.support(c, actor, sx, sy, ex, ey, shot, p, feedback, mini);
    projectile(c, id, sx, sy, ex, ey, d / (shot.at - shot.launch));
  }
  function duel(c, plan, x, y, t, p, walking, advance, ex, ey, actor, feedback, mini) {
    const id = plan.actors[0],
      shot = plan.hits.find((h) => h.lane === 0 && p > h.at - 0.39 && p < h.at + 0.43);
    const counter = plan.counters.find((a) => p >= a && p < a + 0.24);
    const defended = plan.hunt
      ? plan.hunt.responses.some((a) => a.at === counter && a.parry && !a.broken)
      : plan.guard;
    const d = shot ? p - shot.at : 2;
    const { stride, air, reach, tip } = Scenic.lunge(id, ex - x, y - ey, d);
    const hurt = counter === undefined ? 0 : Math.sin(((p - counter) / 0.24) * Math.PI);
    const hx = x + stride - hurt * (defended ? 8 : 19) - 6 * clamp((-d - 0.1) * 4);
    if (walking)
      soldier(
        c,
        id,
        Math.floor(t * (id === 0 ? 12 : 9)) % (id === 0 ? 4 : 2),
        x + advance,
        y,
        false,
        0,
        actor,
      );
    else {
      const frame = !shot ? 2 : d < -0.034 ? 3 : d < 0.18 || id !== 0 ? 4 : 5;
      if (d < -0.04 && shot?.finish) {
        const r = (d + 0.38) / 0.34;
        light(c, hx - 3, y - 141, 57, "#ffac46", 0.5);
        pulse(c, hx, y - 74, "#ffbc63", r, 93);
      }
      soldier(c, id, frame, hx, y, true, air, actor);
      Cast.front(c, actor, hx, y - air, ex, ey, shot, d, feedback, mini);
      if (frame === 4 && d < 0.16)
        light(c, hx + reach, y - air - tip, 16, "#ffba69", clamp(1 - Math.abs(d) / 0.16));
      if (!id)
        slash(c, hx - 3, y - air - 58, (d + 0.082) / 0.288, shot?.finish ? "#fff3a4" : "#ff9b31", true);
      else if (shot) slash(c, hx - 29, y - air - 71, (d + 0.108) / 0.293, "#ffe0a1", true);
    }
    if (counter !== undefined) {
      const u = (p - counter) / 0.26,
        sx = x + 55,
        sy = y - 81;
      if (defended) {
        pulse(c, sx, sy, "#83ebff", u, 43);
        text(c, plan.search ? "护灯" : "格挡", x - 5, y - 154 - 32 * u, 20, "#81e7ff");
      }
      burst(c, sx, sy, u, defended ? "#7cddff" : "#fe9948");
    }
  }
  function adversary(c, plan, route, x, y, t, p, walk, age, dead, last) {
    const hurt = clamp(age / 0.225);
    const attack = plan.counters.find((a) => p > a - 0.33 && p < a + 0.271);
    const d = attack === undefined ? 1 : p - attack;
    const wind = attack !== undefined && d < -0.047;
    const step = d < 0 ? clamp((d + 0.095) / 0.082) : 1 - clamp((d - 0.03) / 0.22);
    const struck = age < 0.172 && Math.abs(d) > 0.08;
    const force =
        (last?.finish ? 1.34 : last?.crit ? 1.19 : last?.lane ? 0.72 : 1) *
        (plan.boss ? 0.62 : route === 1 ? 0.73 : 1),
      recoil = hurt > 0 && hurt < 1 ? Math.sin((0.1 + 0.9 * hurt) * Math.PI) * 23 * force : 0;
    const settle = 1 - clamp((age - 0.1) / 0.27);
    const heel = settle * Math.sin(clamp((age - 0.09) / 0.28) * Math.PI);
    const rx = x - step * 37 + recoil - heel * force * 7 + 52 * dead;
    c.save();
    c.globalAlpha = 1 - dead * dead;
    if (dead > 0) c.translate(0, 25 * dead);
    if (route === 3) {
      fly(c, rx, y, t, attack === undefined ? 0.05 : 0.36 + d, walk, plan.boss);
    } else {
      const ancient = route === 2 || (route === 0 && plan.boss);
      const iron = route === 1;
      const index = ancient
        ? (route === 0 ? 42 : plan.boss ? 52 : 47) +
          (walk ? 0 : struck || dead ? 4 : wind ? 2 : attack ? 3 : 1)
        : iron
          ? walk
            ? 22 + (Math.floor(t * 8) % 2)
            : wind
              ? 25
              : attack
                ? 26
                : 24
          : walk
            ? 8
            : wind
              ? 9
              : attack
                ? 10
                : struck
                  ? 11
                  : 9;
      const dy = walk && !iron ? -Math.abs(Math.sin(t * 9)) * 5 : 0;
      if (wind) light(c, x - 31, y - 136, 57, route === 2 ? "#7be3ff" : "#ff8443", 0.32);
      c.save();
      c.translate(rx, y + dy - recoil * (iron ? 0.033 : 0.146) + heel * 3.4);
      c.rotate(recoil * (iron ? 0.0031 : 0.0044) - heel * force * 0.065 + dead * 0.302);
      sprite(c, index, 0, 0, plan.boss ? 1.55 : route === 2 ? 1.35 : 1.167, -1);
      c.restore();
      if (attack) slash(c, rx + 5, y - 57, (d + 0.097) / 0.279, route === 2 ? "#5fe1fd" : "#fc5726", false);
    }
    c.restore();
    return rx;
  }
  // A fragment's position is sampled from the encounter phase, not an
  // accumulating particle list. Reopening the canvas, pausing or rendering
  // the picture-in-picture cannot replay physics or advance any rewards.
  const chips = [
    ["#744322", "#e5b36a", "#fff2bd"],
    ["#913c1a", "#ff9337", "#fff2c2"],
    ["#7342b0", "#bc95ff", "#e7dcff"],
    ["#19658f", "#58c9ce", "#e7ffec"],
  ];
  function fragments(c, hit, route, x, y, ground, d, feedback) {
    if (d < 0 || d > 0.545 || feedback <= 0) return;
    const type = hit.absorbed ? 1 : route;
    const [dark, tone, flash] = chips[type],
      heavy = hit.crit || hit.finish || hit.shatter;
    const size = heavy ? 1.3 : 1,
      num = heavy ? 15 : 8;
    c.save();
    for (let j = 0; j < num; j++) {
      const hash = j * 9.373 + hit.id * 3.15 + hit.at * 6.36;
      const v = 0.5 + 0.5 * Math.sin(hash * 4.315);
      const u = d / (0.366 + 0.17 * v);
      if (u >= 1) continue;
      const h = ground - y + Math.sin(hash * 14) * 3;
      const vx = (j % 5 ? 1 : -1) * (31 + 109 * v) * size;
      const vy = -(18 + 102 * (0.5 + Math.cos(hash * 1.72) * 0.5)) * size;
      const gravity = 266;
      const bounce = (Math.sqrt(vy * vy + 4 * gravity * h) - vy) / (2 * gravity);
      const onFloor = u >= bounce,
        delta = u - bounce;
      const dy = onFloor
        ? Math.min(h, h - (vy + 2 * gravity * bounce) * 0.31 * delta + gravity * delta * delta)
        : vy * u + gravity * u * u;
      const dx = vx * (onFloor ? bounce + delta * 0.61 : u);
      const radius = (1.18 + v * 1.93) * size;
      c.save();
      c.globalAlpha = clamp((1 - u) * 2.19) * Math.min(1, feedback);
      c.translate(x + dx, y + dy);
      if (type === 1) {
        // Tangential streaks follow the instantaneous velocity, reversing
        // on a hard bounce. Alloy sparks cool from white to rust.
        c.rotate(
          Math.atan2(
            onFloor ? -(vy + 2 * gravity * bounce) * 0.31 + 2 * gravity * delta : vy + 2 * gravity * u,
            vx,
          ),
        );
        c.globalCompositeOperation = "lighter";
        c.fillStyle = u < 0.23 ? flash : u < 0.71 ? tone : dark;
        c.beginPath();
        c.moveTo(-radius * (7 - 5 * u), 0);
        c.lineTo(0, -radius * 0.44);
        c.lineTo(2, 0);
        c.lineTo(0, radius * 0.44);
        c.fill();
      } else {
        c.rotate(hash + (9 + 4 * v) * u);
        c.scale(radius, radius);
        const len = type === 0 ? 3.22 : type === 2 ? 2.5 : 1.66;
        c.fillStyle = dark;
        c.beginPath();
        c.moveTo(-len, 0);
        c.lineTo(-0.571, -0.923);
        c.lineTo(len, 0);
        c.lineTo(0, 1);
        c.fill();
        c.fillStyle = j % 3 ? tone : flash;
        c.beginPath();
        c.moveTo(-len, 0);
        c.lineTo(0, -0.816);
        c.lineTo(len, 0);
        c.fill();
        if (type === 3) {
          c.strokeStyle = flash;
          c.lineWidth = 0.269;
          c.beginPath();
          c.arc(0, -0.288, 1.057, 0, Math.PI);
          c.stroke();
        }
      }
      c.restore();
    }
    c.restore();
  }
  function freight(c, s, route, scene, k) {
    const w = s.tideworks,
      W = FrostTideworks;
    if (w?.stage !== 3) return;
    const i = w.shift,
      shift = W.shifts[i];
    const info = (scene.freight ??= W.inspect(s, i, route));
    const count = W.ready(w),
      full = count === W.capacity(w, i),
      current = full ? shift.load : w.load[i] % shift.load;
    const predicted = full || s.paused ? current : Math.min(shift.load - current, info.pace) + current;
    const color = W.frames[i].tint,
      seal = predicted >= shift.load;
    const step = clamp((k - 0.871) / 0.129);
    c.save();
    c.translate(17, 417);
    const fade = c.createLinearGradient(0, 0, 590, 0);
    fade.addColorStop(0, "#090e19ef");
    fade.addColorStop(0.87, "#0d171fd9");
    fade.addColorStop(1, "#0d171f00");
    c.fillStyle = fade;
    c.fillRect(0, 0, 590, 47);
    // A small moving brass cart rides the projected section of the track.
    c.fillStyle = "#5c5042";
    c.fillRect(181, 20, 113, 7);
    c.fillStyle = color;
    c.fillRect(181, 20, (113 * current) / shift.load, 7);
    const x = 181 + (113 * (current + (predicted - current) * step)) / shift.load;
    c.fillStyle = "#ffdd90";
    c.fillRect(181 + (113 * current) / shift.load, 20, (113 * (predicted - current) * step) / shift.load, 7);
    c.fillStyle = seal ? "#ffe7ae" : "#ece2cc";
    c.fillRect(x - 6, 11, 12, 9);
    c.fillStyle = "#7b5435";
    c.fillRect(x - 4, 13, 8, 5);
    for (const d of [-1, 1]) {
      c.beginPath();
      c.arc(x + 4 * d, 21, 2.6, 0, tau);
      c.fill();
    }
    text(c, "北堤 · " + shift.name + "班", 12, 31, 21, color, "left");
    text(
      c,
      full
        ? "满舱　" + count + " 单待领"
        : (s.paused ? "休整中" : seal && step > 0.19 ? "本战后到港" : "每战装载 +" + info.pace) +
            "　可领 " +
            count +
            " 单",
      314,
      31,
      20,
      full ? "#ffdf8c" : "#f0dec0",
      "left",
    );
    c.restore();
  }
  // The contact clock intentionally holds a heavy blow. The bright
  // edge should finish during that pause. Sample the unheld expedition
  // time so a paused frame and a replay still show exactly the same hit.
  function sentryGlint(c, hit, x, y, age, color, feedback, mini) {
    const duration = feedback ? (hit.finish ? 0.107 : hit.crit ? 0.089 : 0.068) : 0.037;
    if (age >= duration || age < 0) return;
    const u = age / duration;
    const size = (hit.finish ? 1.302 : hit.crit ? 1.151 : 1) * (mini ? 0.88 : 1);
    const tint = hit.absorbed ? "#88e9ff" : color;
    c.save();
    c.translate(x - 39, y + 11);
    c.rotate(hit.lane ? 0.38 + hit.lane * 0.149 : -0.629);
    c.scale(size, size);
    const glow = feedback ? (feedback > 1 ? 0.712 : 0.593) : 0.288;
    light(c, 0, 0, 26, tint, glow * (1 - u) ** 2);
    if (feedback) {
      c.globalAlpha *= glow;
      flare(c, 0, 0, tint, u, 0.582);
      if (hit.finish || hit.crit) pulse(c, 0, 0, tint, u, 31);
    }
    c.restore();
  }
  function impact(c, plan, x, y, p, mini, route, ground, feedback, chapter, elapsed) {
    for (const hit of plan.hits) {
      const d = p - hit.at;
      if (d < 0 || d > 0.6) continue;
      const color = Q.party[hit.id].color,
        amount = hit.finish ? 1.55 : hit.crit ? 1.26 : 1;
      if (!mini) fragments(c, hit, route, x - 36, y, ground, d, feedback);
      if (plan.search) sentryGlint(c, hit, x, y, elapsed - hit.at, color, feedback, mini);
      else {
        burst(c, x - 41, y, d / 0.32, color);
        flare(c, x - 35, y, color, d / 0.213, amount);
        if (hit.crit || hit.finish) pulse(c, x - 35, y, color, d / 0.32, 97);
        if (hit.finish) burst(c, x + 16, y - 31, (d - 0.044) / 0.4, "#ffd880");
      }
      if (chapter || (mini && hit.lane)) continue;
      const q = d / 0.6;
      c.save();
      c.globalAlpha *= clamp(1.88 - 1.95 * q);
      text(
        c,
        hit.absorbed && !hit.amount ? "甲 −" + hit.absorbed : (hit.crit ? "暴击 " : "−") + hit.amount,
        x + (plan.hunt ? 220 : mini ? 140 : 142) + 23 * q + hit.lane * 19,
        plan.hunt ? Math.max(175, y + 55 - 38 * q - hit.lane * 47) : y - 3 - 46 * q - hit.lane * 55,
        (mini ? 44 : 27) * amount,
        hit.absorbed && !hit.amount ? "#98eaff" : hit.crit ? "#ffda78" : color,
      );
      c.restore();
    }
  }
  function air(c, route, t, mini) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const color = ["#96eff3", "#ff862f", "#d6adff", "#61e8eb"][route];
    c.fillStyle = color;
    for (let i = 0; i < (mini ? 27 : 58); i++) {
      const speed = 0.51 + ((i * 67) % 120) * 0.008;
      const u = t * speed;
      const x = ((i * 149.41 + u * 5) % 1200) + 13 * Math.cos(u + i);
      const y = route === 1 ? 386 - ((i * 49.61 + u * 39) % 362) : 74 + ((i * 39.83 + u * 21) % 280);
      const scale = 1 + 0.9 * Math.sin(u * 1.86 + i);
      c.globalAlpha = 0.16 + 0.33 * scale;
      c.fillRect(x, y, 1.32 * scale, route === 1 ? 3 * scale : 1.23 * scale);
    }
    c.restore();
  }
  function text(c, value, x, y, size, color, align = "center") {
    c.font = "700 " + size + 'px "Noto Serif CJK SC",serif';
    c.textAlign = align;
    c.fillStyle = color;
    c.strokeStyle = "#090c17";
    c.lineWidth = 3;
    c.strokeText(value, x, y);
    c.fillText(value, x, y);
  }
  // Each row-pair contains a walk, hovering idle, wind-up, follow-through,
  // two impact strengths and the fully rigged fall. The pivot doesn't drift.
  const H = FrostQuarry,
    sheetWidth = 384,
    sheetHeight = 272;
  function hide(c, i, frame, x, y, scale = 1) {
    const density = hides.naturalWidth === 3840 ? 1.25 : 1;
    const sx = (frame % 8) * sheetWidth,
      sy = (2 * i + (frame >> 3)) * sheetHeight;
    const anchor = [246, 254, 247, 252][i],
      size = scale * [0.934, 0.931, 1.117, 0.887][i];
    c.drawImage(
      hides,
      sx * density,
      sy * density,
      sheetWidth * density,
      sheetHeight * density,
      x - 192 * size,
      y - anchor * size,
      sheetWidth * size,
      sheetHeight * size,
    );
  }
  function quarry(c, plan, i, x, y, hero, t, p, age, dead, last, mini) {
    const h = plan.hunt,
      spec = H.beasts[i],
      ended = p >= h.finish;
    const walk = p < 0,
      retreat = !h.win && ended ? clamp((p - h.finish) / 0.6) : 0;
    const attack = h.responses.find((a) => p > a.at - 0.394 && p < a.at + 0.31);
    const d = attack ? p - attack.at : 8,
      ready = attack && !attack.broken;
    const step = d < 0 ? clamp((d + 0.166) / 0.139) : 1 - clamp((d - 0.05) / 0.253);
    const stagger = last?.shatter && age < 0.35;
    const hurt = stagger || age < 0.151;
    const leap = ready ? (i === 0 ? step : i === 2 ? step * 0.761 : 0.251 * step) : 0;
    const hit = ready && d > -0.092 && d < 0.152;
    const frame =
      dead > 0.283
        ? 15
        : hurt && !hit
          ? last.crit || stagger || last.finish
            ? 14
            : 13
          : walk || retreat
            ? Math.floor(t * 11) % 4
            : ready
              ? d < -0.102
                ? 7 + Math.min(2, Math.floor((d + 0.394) * 10.24))
                : d < -0.03
                  ? 10
                  : d < 0.08
                    ? 11
                    : 12
              : 4 + (Math.floor(t * 6) % 3);
    const ox =
        x +
        retreat * 227 +
        (hurt ? Math.sin(Math.PI * clamp(age / (stagger ? 0.35 : 0.151))) * (stagger ? 29 : 18) : 0) -
        leap * 66,
      oy = y - Math.sin(leap * Math.PI) * 26 + dead * 16;
    c.save();
    c.globalAlpha = (1 - dead * dead) * (1 - retreat);
    c.fillStyle = "#0906179c";
    c.beginPath();
    c.ellipse(ox, y + 2, (i === 2 ? 80 : 125) * (1 - 0.27 * leap), 10, 0, 0, tau);
    c.fill();
    const tone = spec.hue;
    if (!mini) light(c, ox, y - 87, 175, tone, 0.118);
    if (ready && d < -0.03) {
      const u = clamp((d + 0.39) / 0.363);
      light(c, ox - 59, oy - (i === 2 ? 162 : 81), 99, "#ff5228", 0.53 * u);
      if (!mini) pulse(c, ox - 44, oy - 96, "#ff9b58", 1 - u, 87);
    }
    hide(c, i, frame, ox, oy);
    if (ready) {
      if (i === 2 || i === 1) {
        const q = (d + 0.304) / 0.304;
        if (q > 0 && q <= 1) {
          const start = ox - 37,
            end = hero + 59;
          for (let j = -1; j <= 1; j++) {
            const v = clamp(q - 0.053 * Math.abs(j));
            const a = start + (end - start) * v,
              b = oy - (i === 2 ? 143 : 89) * (1 - v) - 79 * v + j * 32 * Math.sin(v * Math.PI);
            c.save();
            c.translate(a, b);
            c.rotate(i === 2 ? -0.389 : j * 0.18);
            light(c, 0, 0, i === 2 ? 29 : 37, tone, 0.851);
            c.fillStyle = i === 2 ? "#d8f5ff" : "#ffeec3";
            c.beginPath();
            c.moveTo(-28, 0);
            c.lineTo(10, -5);
            c.lineTo(24, 0);
            c.lineTo(10, 5);
            c.fill();
            c.restore();
          }
        }
      } else if (hit) slash(c, ox - 43, oy - (i === 0 ? 59 : 47), (d + 0.092) / 0.244, tone, false);
    }
    c.restore();
    if (stagger) {
      const u = clamp(age / 0.36);
      for (let j = 0; j < 8; j++) {
        const vx = Math.cos(j * 7.1) * u * 105;
        const vy = -Math.sin(Math.PI * u) * (0.3 + j * 0.079) * 143 + 66 * u;
        c.save();
        c.translate(ox - 22 + vx, oy - 87 + vy);
        c.rotate(j + 11 * u);
        c.fillStyle = tone;
        c.globalAlpha = 1 - u * u;
        c.fillRect(-5, -11, 9, 18);
        c.restore();
      }
      if (!mini) text(c, "破防", ox + 20, oy - 167 - u * 31, 26, "#ffdd8d");
    }
  }
  function meter(c, x, y, w, h, u, tint, lag = u) {
    c.fillStyle = "#050914ea";
    c.fillRect(x - 3, y - 3, w + 6, h + 6);
    c.fillStyle = "#4e3541";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#ffe3bc";
    c.fillRect(x, y, lag * w, h);
    c.fillStyle = tint;
    c.fillRect(x, y, u * w, h);
    c.fillStyle = "#ffffff5c";
    c.fillRect(x, y, u * w, 2);
  }
  function huntLedger(c, plan, i, p, last, age, mini, replay, marks) {
    const h = plan.hunt,
      spec = H.beasts[i];
    const act = h.responses.filter((a) => p >= a.at).at(-1),
      latest = act && (!last || act.at > last.at) ? act : last;
    const morale = latest?.resolve ?? h.morale,
      guard = latest?.poise ?? h.armor;
    const hp = last?.hp ?? plan.health;
    const prior = last ? (plan.hits[plan.hits.indexOf(last) - 1]?.hp ?? plan.health) : hp;
    const lag = (hp + (prior - hp) * (1 - clamp(age / 0.241))) / plan.health;
    const y = mini ? 99 : 109;
    const w = mini ? 287 : 285;
    const name = (mini ? "" : H.traits[h.trait] + " · ") + spec.name;
    text(c, name, 1163, y - 9, mini ? 35 : 25, spec.hue, "right");
    if (!mini) text(c, hp, 1163 - w, y - 9, 22, "#ffe6be", "left");
    meter(c, 1163 - w, y, w, 12, hp / plan.health, "#d4463a", lag);
    meter(c, 1163 - w, y + 18, w, 6, guard / h.armor, "#f9bb5a");
    meter(c, 37, y, mini ? 214 : 259, 12, morale / h.morale, "#58ccc8");
    text(
      c,
      "士气" + (mini ? "" : "　" + morale + " / " + h.morale),
      37,
      y - 9,
      mini ? 33 : 23,
      "#b4fbdf",
      "left",
    );
    if (!mini) {
      const next = h.responses.find((a) => p < a.at);
      const heal = latest === last && last?.id === 5 && age < 0.37 ? Scenic.morale(plan, last) : 0;
      const reply = act && p < act.at + 0.445;
      const status = heal
        ? "士气 +" + heal
        : reply
          ? act.broken
            ? "破防打断"
            : act.parry
              ? "架挡成功"
              : "士气 −" + -Scenic.morale(plan, act)
          : next && p > next.at - 0.44
            ? spec.attack + "　蓄势"
            : "";
      if (status)
        text(
          c,
          status,
          169,
          y + 51,
          25,
          heal || (reply && (act.parry || act.broken)) ? "#a5f9ef" : "#ffca88",
        );
      if (p < h.finish)
        text(
          c,
          H.titles[h.tier] + "　·　" + (p < 0 ? "遭遇" : 1 + (last?.turn ?? 0) + " / 4 回合"),
          600,
          103,
          22,
          "#f0d79f",
        );
    }
    if (p >= h.finish) {
      const label = h.win
        ? replay?.trial
          ? "试演 · 击破"
          : "悬赏达成　" + (marks ? spec.mark + " +" + marks : "仓库已满")
        : h.resolve
          ? "目标逃走"
          : "士气耗尽";
      const tint = h.win ? "#ffdd93" : "#ffc2a3";
      c.save();
      const bg = c.createLinearGradient(360, 0, 840, 0);
      bg.addColorStop(0, "#150e1100");
      bg.addColorStop(0.22, "#0d111bf2");
      bg.addColorStop(0.78, "#0d111bf2");
      bg.addColorStop(1, "#150e1100");
      c.fillStyle = bg;
      c.fillRect(360, 69, 480, 64);
      text(c, label, 600, 111, mini ? 37 : 30, tint);
      c.restore();
    }
  }
  const sentries = FrostSentries.create({ text, light, burst, slash, pulse, clamp });
  const rescue = FrostRescue.create({ text, light, burst, pulse });
  const scenes = new WeakMap();
  function paint(canvas, s, mini = false, cue = null, feedback = 1, replay = null) {
    const c = canvas.getContext("2d"),
      k = s.tick,
      l = s.laps,
      route = Frost.route(s),
      image = backgrounds[route];
    const site = s.relics?.sites[route];
    const chapter = replay?.chapter ? replay : null;
    const trail = replay ? "" : Q.itinerary.trail(s);
    const handoff = replay ? null : Q.itinerary.handoff(s);
    const leaving = !!trail && Q.itinerary.current(s).legs[0][2] === 1;
    const trace = Tales.signal(s);
    const badge = replay && s.badge !== undefined ? s.badge : Q.badge(s);
    const key = [
      route,
      trail,
      handoff?.from,
      leaving,
      site?.running,
      site?.level,
      site?.ways,
      site?.at,
      site?.light,
      l,
      s.party,
      s.company.active,
      s.company.rank,
      s.company.trait,
      s.company.formation,
      s.company.pennants,
      s.company.banner,
      s.company.weave?.ties,
      s.company.drill,
      badge,
      s.company.wins[route] === Q.goals[0],
      s.quarry.tier,
      s.tideworks?.shift,
      s.tideworks?.frame,
      s.tideworks?.stage,
      s.tideworks?.built,
      trace?.wake,
      trace?.flag,
      trace?.proa,
      trace?.marks,
      trace?.route,
    ].join("/");
    let scene = scenes.get(canvas);
    if (!scene || key !== scene.key || replay !== scene.replay) {
      const plan = Tales.decorate(
        s,
        route,
        replay?.plan || FrostRelics.battle(s, route) || H.fight(s, route),
      );
      const cast = Tales.cast(s, route, plan);
      scene = {
        key,
        replay,
        plan,
        cast,
        incident: chapter ? null : FrostWayside.arrange(s, route, plan, cast),
        tick: k,
        signal: trail || handoff ? { Q, trail, post: handoff, route, leaving } : null,
        image: plan.elite ? Stage.sheet(route) : null,
        fleet: cast.wake && route === 3 ? (c, t, mini) => Stage.vessel(c, cast, t, mini) : null,
      };
      scenes.set(canvas, scene);
    }
    const { plan, cast, incident } = scene,
      { boss, hunt, search, elite } = plan;
    // Pausing an expedition should free the canvas budget. A freshly
    // decoded sheet, changed wallet or resized window still gets a redraw.
    if (
      s.paused &&
      !replay &&
      [image, sheet, company, companions, foes, hides, drakes].every(
        (img) => img.complete && img.naturalWidth,
      ) &&
      (!elite || scene.image?.complete) &&
      (!incident || FrostRescue.ready()) &&
      (!search || sentries.assets()) &&
      !c.isContextLost?.()
    ) {
      const still = [
        k,
        mini,
        feedback,
        canvas.width,
        canvas.height,
        s.tideworks?.load,
        s.quarry.marks[route],
        s.company.loot[route],
        site?.shards,
        s.tide.glass,
      ].join("/");
      if (scene.still === still) return;
      scene.still = still;
      scene.freight = null;
    } else scene.still = null;
    if (!mini) {
      canvas.dataset.progress = String(k);
      canvas.dataset.formation = plan.orders.name;
    }
    canvas.dataset.banner = String(s.company.banner);
    canvas.dataset.badge = String(s.company.banner >= 0 ? badge : 0);
    canvas.dataset.weave = String(s.company.weave?.ties[s.company.banner] ?? 0);
    canvas.dataset.captain = elite ? plan.name : "";
    canvas.dataset.incident = incident?.title || "";
    canvas.dataset.rescue = String(incident?.mode || 0);
    canvas.dataset.interceptor = String(incident?.main.id ?? -1);
    canvas.dataset.pairs = cast.pairs.map((p) => p.name).join(" ");
    canvas.dataset.beacon = cast.call?.skill || "";
    canvas.dataset.route = String(route);
    canvas.dataset.trail = trail;
    canvas.dataset.transfer = handoff && k < 0.66 ? handoff.from + ":" + route : "";
    canvas.dataset.hunt = String(hunt?.tier || 0);
    canvas.dataset.search = String(search ? search.at + 1 : 0);
    const width = 1200;
    if (!mini && canvas.width !== width * 1.5) canvas.width = width * 1.5;
    const elapsed = Scenic.beat(k);
    const p = Scenic.contact(plan, elapsed, feedback);
    const stats = search ? sentries.roll(search, plan, p) : null;
    const last = plan.hits.filter((h) => h.at <= p).at(-1);
    const age = last ? p - last.at : 1;
    const dead = last?.finish ? clamp((age - 0.066) / 0.345) : 0;
    const walk = elapsed < 0 || (!chapter && dead >= 1 && k >= 0.91) || stats?.retreat > 0;
    const a = clamp(k / Scenic.tick(0)),
      pan = 9 + 31 * a,
      weather = chapter ? chapter.time + route * 3.82 : ((l % 1000) + k) * 8,
      t = chapter ? 7 + chapter.time * 0.71 : ((l % 1000) + Scenic.tick(p)) * 8;
    const y = baseLine[route];
    const x =
      255 + a * 285 + plan.orders.offset[0] - (hunt ? 34 : search ? 17 : 0) - (stats?.retreat || 0) * 131;
    const enemy = 965 - a * (hunt ? 231 : search ? 224 : elite ? 212 : 246);
    const rescueFrame = incident ? FrostWayside.sample(incident, p, x, enemy, y) : null;
    const ex = enemy + (rescueFrame?.impulse ?? 0);
    const advance = chapter || stats?.stopped ? 0 : clamp((k - 0.91) / 0.09) * 94;
    const ey =
      y -
      (elite
        ? Stage.heart[route]
        : hunt
          ? [96, 101, 138, 76][route]
          : search
            ? boss
              ? 103
              : 78
            : route === 3
              ? 110
              : boss
                ? 101
                : 75);
    const shake =
      !mini && last && (last.crit || last.finish) && age < 0.132 ? feedback * 3 * (1 - age / 0.132) : 0;
    const prev = Scenic.beat(scene.tick);
    if (!replay && !s.paused && cue && k >= scene.tick && k - scene.tick < 0.13) {
      if (search?.treasure && elapsed >= search.pitch + 0.307 && prev < search.pitch + 0.307) cue(-3);
      else if (last && last.at > prev && age < 0.2) cue(last.id, last.finish, last.crit, last.absorbed);
      else if (plan.counters.some((h) => prev < h && elapsed >= h && elapsed - h < 0.2))
        cue(
          -1,
          false,
          hunt
            ? hunt.responses.some((h) => h.at > prev && h.at <= elapsed && !h.broken && h.parry)
            : plan.guard,
        );
      else if (plan.hits.some((h) => h.id === 4 && prev < h.launch && elapsed >= h.launch)) cue(-2);
    }
    scene.tick = k;
    c.save();
    c.scale(canvas.width / width, canvas.height / (mini ? 412 : 480));
    c.translate(0, mini ? -53 : 0);
    c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, 1200, 480);
    c.save();
    if (chapter) Stage.lens(c, chapter, p, feedback);
    c.translate(Math.sin(97 * age) * shake, Math.cos(age * 145) * shake * 0.76);
    if (shake) {
      const impulse = 1 + shake * (last.finish ? 0.0041 : 0.0026);
      c.translate(ex, ey);
      c.scale(impulse, impulse);
      c.translate(-ex, -ey);
    }
    if (image.naturalWidth) c.drawImage(image, -pan, -6, 1250, 491);
    Scenic.horizon(c, route, weather, pan, y, mini, s.tideworks?.stage === 3, scene.fleet);
    Stage.mast(c, cast, route, y, weather, pan, mini);
    if (scene.signal) Scenic.relay(c, scene.signal, pan, y, weather, k, s.paused, mini, feedback);
    if (route === 3) foam(c, weather, pan, mini);
    air(c, route, weather, mini);
    if (incident) rescue.behind(c, incident, rescueFrame, y, mini);
    Cast.transfer(c, cast, plan, x, y, p, mini, feedback, text);
    const banner = s.company.banner;
    if (banner >= 0 && s.company.pennants[banner]) {
      const rear = plan.actors.length - 1;
      Scenic.standard(
        c,
        banner,
        s.company.pennants[banner],
        x + plan.orders.offset[rear] + advance,
        y - (rear === 2 ? 7 : rear === 1 ? 3 : 0),
        t,
        k,
        stats?.retreat || 0,
        mini,
        Q.fitting(s.company),
        badge,
      );
    }
    if (walk && (!stats?.stopped || stats.retreat)) Scenic.footfall(c, route, x + advance, y, t, 0.81, mini);
    for (let lane = 2; lane >= 1; lane--) {
      const id = plan.actors[lane];
      if (id === undefined) continue;
      const ax = x + plan.orders.offset[lane] + advance,
        ay = y - (lane === 1 ? 3 : 7);
      support(c, cast.actors[lane], ax, ay, ex - 34, ey, t + lane * 0.431, p, plan, walk, feedback, mini);
    }
    if (search && sentries.assets())
      sentries.strike(c, plan, route, ex, y, x, t, p, age, dead, last, mini, stats);
    else if (elite && scene.image.naturalWidth)
      Stage.captain(c, scene.image, plan, route, ex, y, x, t, p, last, age, dead, feedback, mini, chapter);
    else if (dead < 1) {
      if (hunt) quarry(c, plan, route, ex, y, x, t, p, age, dead, last, mini);
      else adversary(c, plan, route, ex, y - (rescueFrame?.lift ?? 0), t, p, walk, age, dead, last);
    }
    duel(c, plan, x, y, t, p, walk, advance, ex - 35, ey, cast.actors[0], feedback, mini);
    if (incident) rescue.front(c, incident, rescueFrame, x, y, plan.orders.offset, mini, feedback);
    if (chapter) Stage.ending(c, chapter, y);
    if (search) sentries.lamp(c, plan, route, y, x, t, p, stats, mini);
    Scenic.foreground(c, route, weather, pan, mini);
    impact(c, plan, ex, ey, p, mini, route, y, feedback, chapter, elapsed);
    if (chapter) {
      c.restore();
      c.restore();
      return;
    }
    if (search) {
      if (!stats.ended || (stats.hp && !stats.retreat))
        sentries.health(c, plan, route, ex, y, stats, age, last, mini);
      if (!replay?.trial) {
        const amount = search.treasure
          ? (replay?.shards ?? Q.credit(site.shards, search.treasure))
          : (replay?.spoils ?? Q.credit(s.company.loot[route], plan.bounty));
        sentries.treasure(c, plan, route, ex, y, t, p, stats, mini, amount);
      } else if (stats.ended) {
        c.fillStyle = "#080e1aeb";
        c.fillRect(466, 78, 268, 56);
        text(c, stats.hp ? "试演 · 撤回" : "试演 · 通过本室", 600, 116, 26, "#ffe4a6");
      }
    } else if (hunt)
      huntLedger(
        c,
        plan,
        route,
        p,
        last,
        age,
        mini,
        replay,
        replay?.marks ?? Q.credit(s.quarry.marks[route], hunt.prize),
      );
    else if (!last?.finish) {
      // Keep the readout above the falling load through the whole shot.
      const top = incident
        ? 95
        : elite
          ? y - Stage.heights[route]
          : route === 3
            ? boss
              ? 93
              : 113
            : y - (boss ? 221 : 183);
      const hp = plan.hits.reduce((v, h) => (h.at <= p ? v - h.amount : v), plan.health);
      const trail = Math.min(1, (hp + (last?.amount || 0) * (1 - clamp(age / 0.236))) / plan.health);
      const size = boss ? 210 : 162;
      c.fillStyle = "#0b0a0cea";
      c.fillRect(ex - size / 2 - 3, top, size + 6, 14);
      c.fillStyle = "#514355";
      c.fillRect(ex - size / 2, top + 3, size, 8);
      c.fillStyle = "#ffd18b";
      c.fillRect(ex - size / 2, top + 3, size * trail, 8);
      c.fillStyle = boss ? "#f77832" : "#c94439";
      c.fillRect(ex - size / 2, top + 3, (size * hp) / plan.health, 8);
      text(c, plan.name + (mini ? "" : "  " + hp), ex, top - 9, 22, boss ? "#ffce7f" : "#fff3d2");
    } else if (dead > 0) {
      const v = clamp(age / 0.76);
      light(c, ex, y - 34, 55, "#ffb240", 1 - v * 0.76);
      for (let j = 0; j < 7; j++) {
        const px = ex + Math.sin(j * 32.86) * v * 89,
          py = y - 9 - Math.abs(Math.sin(Math.PI * Math.min(1, v * (1 + 0.081 * j)))) * (47 + j * 8);
        c.fillStyle = "#ffd16d";
        c.beginPath();
        c.ellipse(px, py, 3.3 + Math.cos(j + v * 12), 5.4, j + v * 6, 0, tau);
        c.fill();
      }
      if (dead > 0.39) {
        const spoils = replay?.spoils ?? Q.credit(s.company.loot[route], plan.bounty);
        const glass = route === 3 ? (replay?.glass ?? Q.credit(s.tide.glass, boss ? 3 : 1)) : 0;
        text(
          c,
          Q.names[route] +
            (spoils ? " +" + spoils : "已满") +
            (mini ? "" : route === 3 ? "　潮晶" + (glass ? " +" + glass : "已满") : boss ? "　首领击破" : ""),
          ex + 30,
          y - 99 - v * 31,
          29,
          Q.colors[route],
        );
      }
    }
    c.restore();
    if (search) sentries.bar(c, s, plan, route, stats, k, mini);
    else if (!mini) {
      c.fillStyle = "#0a101bd6";
      c.fillRect(0, 0, 1200, 51);
      text(c, Frost.jobs[route].name + "　·　第 " + (l + 1) + " 战", 19, 35, 23, "#ffe9b7", "left");
      text(
        c,
        plan.orders.name + "　·　" + plan.actors.map((id) => Q.party[id].name).join("  "),
        600,
        34,
        20,
        "#ddd6bc",
      );
      text(
        c,
        s.paused
          ? "已休整"
          : hunt
            ? H.beasts[route].mark + " " + s.quarry.marks[route] + "　·　悬赏战"
            : s.quarry.tier[route]
              ? H.titles[s.quarry.tier[route]] + "　·　再战 " + (4 - (l % 5)) + " 场遇首领"
              : Q.names[route] +
                " " +
                s.company.loot[route] +
                "　·　" +
                (boss ? "首领战" : replay ? "回放" : "自动战斗"),
        1181,
        35,
        23,
        Q.colors[route],
        "right",
      );
      if (!hunt) freight(c, s, route, scene, k);
      if (incident) rescue.caption(c, incident, rescueFrame);
      c.fillStyle = "#91ecbc";
      c.fillRect(0, 472, k * width, 8);
    }
    // Award the story only after the fifth actual deposit. A trial, a
    // seek in the battle ledger or a mini view cannot announce an unlock.
    if (!mini && !replay && !s.paused && !search && s.company.wins[route] === Q.goals[0] && k < 0.61) {
      c.save();
      c.globalAlpha *= clamp((0.61 - k) * 7);
      const ribbon = c.createLinearGradient(325, 0, 875, 0);
      for (const [stop, tone] of [
        [0, "#0b121800"],
        [0.16, "#0b1218ee"],
        [0.84, "#0b1218ee"],
        [1, "#0b121800"],
      ])
        ribbon.addColorStop(stop, tone);
      c.fillStyle = ribbon;
      c.fillRect(325, 53, 550, 48);
      text(c, "见闻已解锁　·　编队与见闻 › " + Tales.books[route].title, 600, 85, 21, Q.colors[route]);
      c.restore();
    }
    if (replay?.trial) {
      c.fillStyle = "#301c13";
      c.fillRect(975, 0, 225, search ? 55 : 51);
      text(c, "战术试演", 1087, 36, 24, "#ffcf8f");
    }
    c.restore();
  }
  paint.quarry = (canvas, i, n = 5) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    hide(
      c,
      i,
      n,
      canvas.width * 0.5,
      canvas.height * 0.861,
      Math.min(canvas.width / 331, canvas.height / 222),
    );
  };
  paint.member = (canvas, id, stance = 2, s = null) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(canvas.width / 2, canvas.height * 0.935);
    const scale = Math.min(canvas.height / 165, canvas.width / 151);
    c.scale(scale, scale);
    soldier(c, id, stance, 0, 0, true, 0, s ? { id, rank: s.company.rank[id], trait: Q.skill(s, id) } : null);
    c.restore();
  };
  // A reduced live card instead of a second copy of a large embedded texture.
  paint.postcard = (canvas, route) => {
    const image = backgrounds[route];
    if (canvas.dataset.route === String(route) || !image.naturalWidth) return;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.dataset.route = String(route);
  };
  paint.ready = (progress) => {
    const sheets = [...backgrounds, sheet, company, companions, foes, drakes, hides, FrostRescue.sheet];
    return Promise.all(sheets.map(async (image) => {
      await image.decode();
      progress?.(sheets.length);
    }));
  };
  return paint;
})();
