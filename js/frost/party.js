"use strict";
// The clock is shared with offline settlement. Sample the same attack phases at any frame rate.
const Expedition = (() => {
  const load = (src) => {
    const image = new Image();
    image.src = src;
    return image;
  };
  const backgrounds = [
    document.getElementById("loadingVista"),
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
    const lx = 1030 - pan,
      ly = 48;
    light(c, lx, ly, 55 + 38 * (0.5 + 0.5 * Math.cos(t * 2.03)), "#ffbd61", 0.76);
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
    c.globalAlpha = 0.85 * (1 - t * t);
    c.fillStyle = color;
    c.rotate(-0.42 + t * 0.89);
    c.shadowColor = color;
    c.shadowBlur = 9;
    c.beginPath();
    c.moveTo(18, -111);
    c.bezierCurveTo(117, -91, 145, -39, 135, 47);
    c.bezierCurveTo(135, 1, 117, -67, 18, -111);
    c.fill();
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
  function bow(c) {
    // The archer keeps the bow extended after the arrow is released.
    c.lineCap = "round";
    c.strokeStyle = "#c78c42";
    c.beginPath();
    c.moveTo(50, -125);
    c.lineTo(50, -37);
    c.stroke();
    c.beginPath();
    c.moveTo(50, -125);
    c.bezierCurveTo(52, -110, 74, -112, 62, -83);
    c.bezierCurveTo(74, -58, 55, -58, 50, -37);
    c.lineWidth = 5;
    c.strokeStyle = "#5c3618";
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#f7bc62";
    c.stroke();
  }
  function sprite(c, index, x, y, scale = 1, face = 1) {
    const atlas = index >= 42 ? foes : index >= 27 ? companions : index >= 12 ? company : sheet;
    if (!atlas.naturalWidth) return;
    const [sx, sy, w, h, ax, ay] = frames[index];
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.fillStyle = "#050911aa";
    c.beginPath();
    c.ellipse(0, 0, 62, 6, 0, 0, tau);
    c.fill();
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
    if (index === 16) bow(c);
    c.restore();
  }
  const Q = FrostCompany;
  const start = [0, 12, 17, 27, 32, 37],
    sizes = [1.18, 1.035, 1.125, 1.165, 1.12, 1.125];
  const combatFrame = (id, v) => start[id] + (id === 0 ? 2 : 0) + v;
  function soldier(c, id, v, x, y, stance = false) {
    const index = stance ? combatFrame(id, v) : start[id] + v;
    sprite(c, index, x, y, sizes[id]);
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
      c.fillStyle = "#dced9e";
      c.fillRect(-51, -1, 50, 2);
    }
    c.restore();
  }
  function support(c, id, x, y, ex, ey, t, p, plan, walk) {
    if (walk) {
      soldier(c, id, Math.floor(t * 9) % 2, x, y);
      return;
    }
    const color = Q.party[id].color;
    const shot = plan.hits.find((h) => h.id === id && p > h.launch - 0.26 && p < h.at + 0.23);
    const d = shot ? p - shot.launch : -1;
    const frame = !shot ? 2 : d < 0 ? 3 : d < 0.32 ? 4 : 2;
    const recoil = frame === 4 && id === 4 ? Math.sin((d * Math.PI) / 0.32) * 7 : 0;
    soldier(c, id, frame, x - recoil, y, true);
    if (!shot) return;
    const sx = x + (id === 1 ? 61 : id === 4 ? 75 : id === 2 ? 89 : 30),
      sy = y - (id === 1 ? 77 : id === 4 ? 78 : id === 2 ? 87 : 72);
    if (d < 0) {
      if (id === 2) light(c, x + 55, y - 134, 29, color, clamp(4 * (d + 0.25)));
      if (id === 5) pulse(c, x + 5, y - 74, color, (d + 0.26) / 0.31, 49);
    }
    if (id === 4) {
      burst(c, sx, sy, d / 0.31, "#ed9229");
      flare(c, sx, sy, color, d / 0.16, 0.8);
    }
    if (id === 5) pulse(c, sx - 20, sy, color, d / 0.46, 80);
    projectile(c, id, sx, sy, ex, ey, d / (shot.at - shot.launch));
  }
  function duel(c, plan, x, y, t, p, walking, advance) {
    const id = plan.actors[0],
      shot = plan.hits.find((h) => h.lane === 0 && p > h.at - 0.39 && p < h.at + 0.43);
    const counter = plan.counters.find((a) => p >= a && p < a + 0.24);
    const d = shot ? p - shot.at : 2;
    const forward = d < 0 ? clamp((d + 0.105) / 0.09) : 1 - clamp((d - 0.05) / 0.276);
    const hurt = counter === undefined ? 0 : Math.sin(((p - counter) / 0.24) * Math.PI);
    const hx = x + forward * (id === 0 ? 36 : 50) - hurt * (plan.guard ? 8 : 19) - 6 * clamp((-d - 0.1) * 4);
    if (walking) soldier(c, id, Math.floor(t * (id === 0 ? 12 : 9)) % (id === 0 ? 4 : 2), x + advance, y);
    else {
      const frame = !shot ? 2 : d < -0.034 ? 3 : d < 0.18 || id !== 0 ? 4 : 5;
      if (d < -0.04 && shot?.finish) {
        const r = (d + 0.38) / 0.34;
        light(c, hx - 3, y - 141, 57, "#ffac46", 0.5);
        pulse(c, hx, y - 74, "#ffbc63", r, 93);
      }
      soldier(c, id, frame, hx, y, true);
      if (!id) slash(c, hx - 3, y - 58, (d + 0.082) / 0.288, shot?.finish ? "#fff3a4" : "#ff9b31", true);
      else if (shot) slash(c, hx - 15, y - 71, (d + 0.108) / 0.293, "#ffe0a1", true);
    }
    if (counter !== undefined) {
      const u = (p - counter) / 0.26,
        sx = x + 55,
        sy = y - 81;
      if (plan.guard) {
        pulse(c, sx, sy, "#83ebff", u, 43);
        text(c, "格挡", x - 5, y - 154 - 32 * u, 20, "#81e7ff");
      }
      burst(c, sx, sy, u, plan.guard ? "#7cddff" : "#fe9948");
    }
  }
  function adversary(c, plan, route, x, y, t, p, walk, age, dead) {
    const hurt = clamp(age / 0.225);
    const attack = plan.counters.find((a) => p > a - 0.33 && p < a + 0.271);
    const d = attack === undefined ? 1 : p - attack;
    const wind = attack !== undefined && d < -0.047;
    const step = d < 0 ? clamp((d + 0.095) / 0.082) : 1 - clamp((d - 0.03) / 0.22);
    const struck = age < 0.172 && Math.abs(d) > 0.08;
    const recoil = hurt > 0 && hurt < 1 ? Math.sin((0.1 + 0.9 * hurt) * Math.PI) * 23 : 0;
    const rx = x - step * 37 + recoil + 52 * dead;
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
      sprite(c, index, rx, y + dy, plan.boss ? 1.55 : route === 2 ? 1.35 : 1.167, -1);
      if (attack) slash(c, rx + 5, y - 57, (d + 0.097) / 0.279, route === 2 ? "#5fe1fd" : "#fc5726", false);
    }
    c.restore();
    return rx;
  }
  function impact(c, plan, x, y, p, mini) {
    for (const hit of plan.hits) {
      const d = p - hit.at;
      if (d < 0 || d > 0.6) continue;
      const color = Q.party[hit.id].color,
        amount = hit.finish ? 1.55 : hit.crit ? 1.26 : 1;
      burst(c, x - 41, y, d / 0.32, color);
      flare(c, x - 35, y, color, d / 0.213, amount);
      if (hit.crit || hit.finish) pulse(c, x - 35, y, color, d / 0.32, 97);
      if (hit.finish) burst(c, x + 16, y - 31, (d - 0.044) / 0.4, "#ffd880");
      if (mini && hit.lane) continue;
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
  function air(c, route, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const color = ["#96eff3", "#ff862f", "#d6adff", "#61e8eb"][route];
    c.fillStyle = color;
    for (let i = 0; i < 84; i++) {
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
    const sx = (frame % 8) * sheetWidth,
      sy = (2 * i + (frame >> 3)) * sheetHeight;
    const anchor = [246, 254, 247, 252][i],
      size = scale * [0.934, 0.931, 1.117, 0.887][i];
    c.drawImage(
      hides,
      sx,
      sy,
      sheetWidth,
      sheetHeight,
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
  function huntLedger(c, plan, i, p, last, age, mini) {
    const h = plan.hunt,
      spec = H.beasts[i];
    const act = h.responses.filter((a) => p >= a.at).at(-1),
      latest = act && (!last || act.at > last.at) ? act : last;
    const morale = latest?.resolve ?? h.morale,
      guard = latest?.poise ?? h.armor;
    const hp = last?.hp ?? plan.health;
    const lag = Math.min(1, (hp + (last?.amount || 0) * (1 - clamp(age / 0.241))) / plan.health);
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
      const status =
        act && p < act.at + 0.445
          ? act.broken
            ? "破防打断"
            : act.parry
              ? "架挡反击"
              : "士气 −" + act.amount
          : next && p > next.at - 0.44
            ? spec.attack + "　蓄势"
            : "";
      if (status) text(c, status, 169, y + 51, 25, act && act.parry ? "#a5f9ef" : "#ffca88");
      if (p < h.finish)
        text(
          c,
          H.titles[h.tier] + "　·　" + (p < 0 ? "遭遇" : Math.min(4, 1 + Math.floor(p)) + " / 4 回合"),
          600,
          103,
          22,
          "#f0d79f",
        );
    }
    if (p >= h.finish) {
      const label = h.win ? "悬赏达成　" + spec.mark + " +" + h.prize : h.resolve ? "目标逃走" : "士气耗尽";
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
  const scenes = new WeakMap();
  function paint(canvas, s, mini = false, cue = null, feedback = 1) {
    const c = canvas.getContext("2d"),
      k = s.tick,
      l = s.laps,
      route = Frost.route(s),
      image = backgrounds[route];
    const site = s.relics?.sites[route];
    const key = [
      route,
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
      s.quarry.tier,
    ].join("/");
    let scene = scenes.get(canvas);
    if (!scene || key !== scene.key) {
      scene = { key, plan: FrostRelics.battle(s, route) || H.fight(s, route), tick: k };
      scenes.set(canvas, scene);
    }
    const { plan } = scene,
      { boss, hunt, search } = plan;
    if (!mini) {
      canvas.dataset.progress = String(k);
      canvas.dataset.formation = plan.orders.name;
    }
    canvas.dataset.route = String(route);
    canvas.dataset.hunt = String(hunt?.tier || 0);
    canvas.dataset.search = String(search ? search.at + 1 : 0);
    const width = 1200;
    if (!mini && canvas.width !== width * 1.5) canvas.width = width * 1.5;
    const p = (k - 0.208) / 0.172;
    const stats = search ? sentries.roll(search, plan, p) : null;
    const last = plan.hits.filter((h) => h.at <= p).at(-1);
    const age = last ? p - last.at : 1;
    const dead = last?.finish ? clamp((age - 0.066) / 0.345) : 0;
    const walk = k < 0.208 || dead >= 1 || stats?.retreat > 0;
    const a = clamp(k / 0.208),
      t = ((l % 1000) + k) * 8;
    const y = baseLine[route];
    const x =
      255 + a * 285 + plan.orders.offset[0] - (hunt ? 34 : search ? 17 : 0) - (stats?.retreat || 0) * 131;
    const ex = 965 - a * (hunt ? 231 : search ? 224 : 246);
    const advance = stats?.stopped ? 0 : clamp((k - 0.91) / 0.09) * 94;
    const ey =
      y -
      (hunt ? [96, 101, 138, 76][route] : search ? (boss ? 103 : 78) : route === 3 ? 110 : boss ? 101 : 75);
    const shake =
      !mini && last && (last.crit || last.finish) && age < 0.132 ? feedback * 3 * (1 - age / 0.132) : 0;
    const prev = (scene.tick - 0.208) / 0.172;
    if (!s.paused && cue && k >= scene.tick && k - scene.tick < 0.13) {
      if (search?.treasure && p >= search.pitch + 0.307 && prev < search.pitch + 0.307) cue(-3);
      else if (last && last.at > prev && age < 0.2) cue(last.id, last.finish, last.crit, last.absorbed);
      else if (plan.counters.some((h) => prev < h && p >= h && p - h < 0.2)) cue(-1, false, plan.guard);
      else if (plan.hits.some((h) => h.id === 4 && prev < h.launch && p >= h.launch)) cue(-2);
    }
    scene.tick = k;
    c.save();
    c.scale(canvas.width / width, canvas.height / (mini ? 412 : 480));
    c.translate(0, mini ? -53 : 0);
    c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, 1200, 480);
    c.save();
    c.translate(Math.sin(97 * age) * shake, Math.cos(age * 145) * shake * 0.76);
    if (image.naturalWidth) c.drawImage(image, -9 - a * 31, -6, 1250, 491);
    if (route === 3) foam(c, t, 9 + a * 31, mini);
    air(c, route, t);
    for (let lane = 2; lane >= 1; lane--) {
      const id = plan.actors[lane];
      if (id === undefined) continue;
      const ax = x + plan.orders.offset[lane] + advance,
        ay = y - (lane === 1 ? 3 : 7);
      support(c, id, ax, ay, ex - 34, ey, t + lane * 0.431, p, plan, walk);
    }
    if (search && sentries.assets())
      sentries.strike(c, plan, route, ex, y, x, t, p, age, dead, last, mini, stats);
    else if (dead < 1) {
      if (hunt) quarry(c, plan, route, ex, y, x, t, p, age, dead, last, mini);
      else adversary(c, plan, route, ex, y, t, p, walk, age, dead);
    }
    duel(c, plan, x, y, t, p, walk, advance);
    if (search) sentries.lamp(c, plan, route, y, x, t, p, stats, mini);
    impact(c, plan, ex, ey, p, mini);
    if (search) {
      if (!stats.ended || (stats.hp && !stats.retreat))
        sentries.health(c, plan, route, ex, y, stats, age, last, mini);
      sentries.treasure(c, plan, route, ex, y, t, p, stats, mini);
    } else if (hunt) huntLedger(c, plan, route, p, last, age, mini);
    else if (!last?.finish) {
      const top = route === 3 ? (boss ? 93 : 113) : y - (boss ? 221 : 183);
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
      if (dead > 0.39)
        text(
          c,
          Q.names[route] +
            " +" +
            plan.bounty +
            (mini ? "" : route === 3 ? "　潮晶 +" + (boss ? 3 : 1) : boss ? "　首领击破" : ""),
          ex + 30,
          y - 99 - v * 31,
          29,
          Q.colors[route],
        );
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
              : Q.names[route] + " " + s.company.loot[route] + "　·　" + (boss ? "首领战" : "自动战斗"),
        1181,
        35,
        23,
        Q.colors[route],
        "right",
      );
      c.fillStyle = "#91ecbc";
      c.fillRect(0, 472, k * width, 8);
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
  paint.member = (canvas, id, stance = 2) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(canvas.width / 2, canvas.height * 0.935);
    const scale = Math.min(canvas.height / 165, canvas.width / 151);
    c.scale(scale, scale);
    soldier(c, id, stance, 0, 0, true);
    c.restore();
  };
  // A reduced live card instead of a second copy of a large embedded texture.
  paint.postcard = (canvas, route) => {
    const image = backgrounds[route];
    if (canvas.dataset.route === String(route) || !image.naturalWidth) return;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.dataset.route = String(route);
  };
  paint.ready = () =>
    Promise.all(
      [...backgrounds, sheet, company, companions, foes, drakes, hides].map((image) => image.decode()),
    );
  return paint;
})();
