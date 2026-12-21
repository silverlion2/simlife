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
  ];
  const baseLine = [402, 356, 373, 362];
  const names = ["游魂斥候", "黑铁守卫", "星殿遗魂", "潮翼幼龙"];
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
    const atlas = index >= 12 ? company : sheet;
    if (!atlas.naturalWidth) return;
    const [sx, sy, w, h, ax, ay] = frames[index];
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.fillStyle = "#050911aa";
    c.beginPath();
    c.ellipse(0, 0, 62, 6, 0, 0, tau);
    c.fill();
    c.drawImage(atlas, sx, sy, w, h, (sx - ax) * 0.394, (sy - ay) * 0.394, w * 0.394, h * 0.394);
    if (index === 16) bow(c);
    c.restore();
  }
  function ally(c, isMage, x, y, ex, time, phase, walk) {
    const t = (phase + (isMage ? 0.68 : 0.17)) % 1;
    const slot = walk ? Math.floor(time * 9) % 2 : t < 0.14 || t > 0.78 ? 2 : t < 0.38 ? 3 : 4;
    const scale = isMage ? 1.05 : 0.974;
    sprite(c, (isMage ? 17 : 12) + slot, x, y, scale);
    if (walk) return;
    const color = isMage ? "#50bdff" : "#cdf788";
    if (isMage && slot === 3) light(c, x + 46, y - 120, 24, color, 0.91);
    const q = (t - 0.38) / 0.228;
    if (q >= 0 && q <= 1) {
      const start = x + 62;
      const px = start + (ex - start) * q,
        py = y - (isMage ? 89 : 83) + q * 11 - Math.sin(q * Math.PI) * 16;
      c.save();
      c.translate(px, py);
      c.rotate(-0.08 + 0.23 * q);
      c.strokeStyle = color;
      c.shadowColor = color;
      c.shadowBlur = 8;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-62, 0);
      c.lineTo(4, 0);
      c.stroke();
      if (isMage) light(c, 0, 0, 20, color);
      else {
        c.fillStyle = "#fff5ae";
        c.beginPath();
        c.moveTo(10, 0);
        c.lineTo(-4, -4);
        c.lineTo(-4, 4);
        c.fill();
      }
      c.restore();
    }
    burst(c, ex - 21, y - 69, (t - 0.608) / 0.264, color);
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
  function paint(canvas, s, mini = false) {
    const c = canvas.getContext("2d"),
      k = s.tick,
      l = s.laps;
    const route = Frost.route(s),
      image = backgrounds[route],
      boss = l % 5 === 4;
    if (!mini) canvas.dataset.progress = String(k);
    canvas.dataset.route = String(route);
    const compact = !mini && innerWidth <= 550;
    const width = compact ? 818 : 1200,
      skip = (1200 - width) / 2;
    if (!mini && canvas.width !== width * 1.5) canvas.width = width * 1.5;
    const walk = k < 0.26 || k > 0.92,
      progress = clamp((k - 0.26) / 0.66) * 4;
    const hit = Math.floor(progress + 0.62);
    const a = clamp(k / 0.26),
      t = ((l % 1000) + k) * 8;
    const y = baseLine[route],
      phase = progress % 1;
    const reach = Math.max(0, Math.sin(phase * tau));
    const x = 226 + a * 300 + Math.max(0, k - 0.92) * 672;
    const ex = 931 - a * 222 + Math.sin(phase * Math.PI) * 9;
    const enemy = (phase + 0.554) % 1;
    const heavy = route === 1 || boss;
    c.save();
    c.scale(canvas.width / width, canvas.height / (mini ? 412 : 480));
    c.translate(-skip, 0);
    if (mini) c.translate(0, -53);
    c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, 1200, 480);
    if (image.naturalWidth) c.drawImage(image, -a * 40, 0, 1240, 480);
    if (route === 3) foam(c, t, a * 40, mini);
    air(c, route, t);
    if (s.party >= 4) ally(c, true, x - 236, y - 5, ex, t, phase, walk);
    if (s.party >= 2) ally(c, false, x - 124, y - 2, ex, t, phase, walk);
    const pose = walk
      ? Math.floor(t * 12) % 4
      : phase < 0.17 || phase > 0.79
        ? 4
        : phase < 0.33
          ? 5
          : phase < 0.56
            ? 6
            : 7;
    const hx = x + reach * 37;
    sprite(c, pose, hx, y, 1.17);
    if (k < 0.92) {
      const frame = heavy
        ? walk
          ? 22 + (Math.floor(t * 8) % 2)
          : enemy < 0.24 || enemy > 0.74
            ? 24
            : enemy < 0.44
              ? 25
              : 26
        : walk
          ? 8
          : enemy < 0.36 || enemy > 0.84
            ? 9
            : enemy < 0.65
              ? 10
              : 11;
      const recoil = Math.max(0, Math.sin((phase - 0.39) * Math.PI * 5)) * (phase < 0.61 ? 18 : 0);
      const fade = clamp((0.92 - k) / 0.06);
      c.save();
      c.globalAlpha = fade;
      if (route === 3) fly(c, ex + recoil, y, t, enemy, walk, boss);
      else sprite(c, frame, ex + recoil, y, boss ? 1.57 : 1.12, -1);
      c.restore();
      if (!walk) {
        if (route !== 3) slash(c, ex, y - 65, (enemy - 0.39) / 0.33, "#ff6327", false);
        slash(c, hx, y - 59, (phase - 0.297) / 0.31, "#ffa530", true);
        burst(c, ex - 49, y - 68, (phase - 0.34) / 0.4, "#ffb13c");
      }
      const top = route === 3 ? (boss ? 86 : 111) : y - (boss ? 222 : 167);
      c.fillStyle = "#0b0a0ce8";
      c.fillRect(ex - 72, top, 144, 14);
      c.fillStyle = "#75604c";
      c.fillRect(ex - 69, top + 3, 138, 8);
      c.fillStyle = boss ? "#ff8137" : "#e1463b";
      c.fillRect(ex - 69, top + 3, 138 * (1 - hit / 4), 8);
      text(
        c,
        boss ? (route === 3 ? "深海翼龙" : "熔甲魔将") : names[route],
        ex,
        top - 9,
        compact ? 26 : 22,
        boss ? "#ffce7f" : "#fff3d2",
      );
      if (!walk && phase > 0.36) {
        const q = (phase - 0.36) / 0.64;
        c.globalAlpha = clamp(2 - 2 * q);
        text(c, "−" + (24 + s.party * 5 + hit), ex + 107, top + 45 - 71 * q, 32, "#fff7c4");
        c.globalAlpha = 1;
      }
    } else {
      const v = (k - 0.92) / 0.08;
      burst(c, ex, y - 80, v, "#ffab29");
      text(
        c,
        route === 3 ? "潮晶 ＋" + (boss ? 3 : 1) : "击破",
        ex,
        y - 102 - v * 39,
        32,
        route === 3 ? "#a6ffeb" : "#ffd478",
      );
    }
    if (!mini) {
      c.fillStyle = "#0a101ba9";
      c.fillRect(0, 0, 1200, 51);
      text(
        c,
        Frost.jobs[route].name + "　·　第 " + (l + 1) + " 战",
        skip + 19,
        35,
        compact ? 27 : 23,
        "#ffe9b7",
        "left",
      );
      text(
        c,
        s.paused
          ? "已休整"
          : route === 3
            ? "潮晶  " + s.tide.glass + "　·　" + (boss ? "首领战" : "自动战斗")
            : boss
              ? "首领战 · 额外符文"
              : "自动战斗",
        1181 - skip,
        35,
        compact ? 27 : 23,
        "#aeebcc",
        "right",
      );
      c.fillStyle = "#91ecbc";
      c.fillRect(skip, 472, k * width, 8);
    }
    c.restore();
  }
  // A reduced live card instead of a second copy of a large embedded texture.
  paint.postcard = (canvas, route) => {
    const image = backgrounds[route];
    if (canvas.dataset.route === String(route) || !image.naturalWidth) return;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.dataset.route = String(route);
  };
  paint.ready = () => Promise.all([...backgrounds, sheet, company, drakes].map((image) => image.decode()));
  return paint;
})();
