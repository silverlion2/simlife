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
  ];
  const sheet = load("assets/frost/knights.png"),
    company = load("assets/frost/company.png");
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
  const baseLine = [402, 356, 373];
  const names = ["游魂斥候", "黑铁守卫", "星殿遗魂"];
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
    const color = ["#96eff3", "#ff862f", "#d6adff"][route];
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
    const route = s.route,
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
      sprite(c, frame, ex + recoil, y, boss ? 1.57 : 1.12, -1);
      c.restore();
      if (!walk) {
        slash(c, ex, y - 65, (enemy - 0.39) / 0.33, "#ff6327", false);
        slash(c, hx, y - 59, (phase - 0.297) / 0.31, "#ffa530", true);
        burst(c, ex - 49, y - 68, (phase - 0.34) / 0.4, "#ffb13c");
      }
      const top = y - (boss ? 222 : 167);
      c.fillStyle = "#0b0a0ce8";
      c.fillRect(ex - 72, top, 144, 14);
      c.fillStyle = "#75604c";
      c.fillRect(ex - 69, top + 3, 138, 8);
      c.fillStyle = boss ? "#ff8137" : "#e1463b";
      c.fillRect(ex - 69, top + 3, 138 * (1 - hit / 4), 8);
      text(c, boss ? "熔甲魔将" : names[route], ex, top - 9, compact ? 26 : 22, boss ? "#ffce7f" : "#fff3d2");
      if (!walk && phase > 0.36) {
        const q = (phase - 0.36) / 0.64;
        c.globalAlpha = clamp(2 - 2 * q);
        text(c, "−" + (24 + s.party * 5 + hit), ex + 107, top + 45 - 71 * q, 32, "#fff7c4");
        c.globalAlpha = 1;
      }
    } else {
      const v = (k - 0.92) / 0.08;
      burst(c, ex, y - 80, v, "#ffab29");
      text(c, "击破", ex, y - 102 - v * 39, 32, "#ffd478");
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
        s.paused ? "已休整" : boss ? "首领战 · 额外符文" : "自动战斗",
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
  paint.ready = () => Promise.all([...backgrounds, sheet, company].map((image) => image.decode()));
  return paint;
})();
