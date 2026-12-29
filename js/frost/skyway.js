"use strict";
// The painted plate, fixed-depth silhouettes and flight objects use a
// 1600 × 720 projection. Only the caller owns the simulation and clock.
const FrostSkyway = (() => {
  const { PI, abs, min, max, sin, cos, sqrt, floor } = Math;
  const tau = 2 * PI;
  const clamp = (n) => max(0, min(1, n));
  const wrap = (n) => n - floor(n);
  const phase = (x, span) => x - floor(x / span) * span;
  function smooth(n) {
    const k = clamp(n);
    return k * k * (3 - 2 * k);
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  // A local ink seed, even when a second desk is displaying another route.
  const random = (seed) => () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const palettes = [
    {
      deep: "#07141b",
      dim: "#14262b",
      rock: "#284042",
      bevel: "#5e7770",
      edge: "#aabdaa",
      fog: "#a1c4bd",
      ember: "#ff9d4f",
      sky: "#23444b",
    },
    {
      deep: "#160f14",
      dim: "#301c1c",
      rock: "#573029",
      bevel: "#995539",
      edge: "#ffba6d",
      fog: "#c39372",
      ember: "#ff6325",
      sky: "#5a3535",
    },
    {
      deep: "#0b1121",
      dim: "#1b2037",
      rock: "#303852",
      bevel: "#56698a",
      edge: "#b9d6f1",
      fog: "#98a8cd",
      ember: "#ffb968",
      sky: "#353855",
    },
  ];
  function line(c, ink, width, ...p) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke();
  }
  function poly(c, ink, ...p) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
  }
  function oval(c, x, y, w, h, color, edge, width = 1) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    if (color) {
      c.fillStyle = color;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function wash(c, x, y, x1, y1, ...colors) {
    const g = c.createLinearGradient(x, y, x1, y1);
    colors.forEach((ink, i) => g.addColorStop(i / (colors.length - 1), ink));
    return g;
  }
  function tile(kit, key, w, h, render, scale = kit.low ? 0.8 : 1.25) {
    let stamp = kit.tiles.get(key);
    if (stamp) return stamp;
    const el = document.createElement("canvas");
    el.width = Math.ceil(w * scale);
    el.height = Math.ceil(h * scale);
    const c = el.getContext("2d");
    if (!c) throw Error("飞递画布初始化失败");
    c.scale(el.width / w, el.height / h);
    c.lineJoin = "round";
    render(c, w, h);
    stamp = { el, w, h };
    kit.tiles.set(key, stamp);
    return stamp;
  }
  function show(c, stamp, x, y, k = 1) {
    c.drawImage(stamp.el, x, y, k * stamp.w, k * stamp.h);
  }
  function halo(kit, c, x, y, r, color, alpha, h = r) {
    if (alpha < 0.001 || r < 0.01 || h < 0.01) return;
    const light = tile(
      kit,
      "light" + color,
      128,
      128,
      (g) => {
        const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        glow.addColorStop(0, "#ffffdf");
        glow.addColorStop(0.11, color + "ed");
        glow.addColorStop(0.34, color + "73");
        glow.addColorStop(0.68, color + "20");
        glow.addColorStop(1, color + "00");
        g.fillStyle = glow;
        g.fillRect(0, 0, 128, 128);
      },
      1
    );
    c.save();
    c.globalAlpha *= clamp(alpha);
    c.globalCompositeOperation = "lighter";
    c.drawImage(light.el, x - r, y - h, 2 * r, 2 * h);
    c.restore();
  }
  // A repeatable weathering plate is shared by roofs, quarry faces
  // and timber. Six octaves separate surface grain from larger damp areas.
  // All of the sampling happens off the flight clock, once per desk.
  function weathering(kit, g, w, h, distant = true) {
    const { ink } = kit;
    const grain = tile(
      kit,
      "grain",
      192,
      192,
      (c, n) => {
        const rand = random(5189);
        const tone = new Float32Array(n * n);
        const data = c.createImageData(n, n);
        for (let step = 1; step <= 32; step *= 2) {
          const width = n / step;
          const noise = Float32Array.from({ length: width * width }, () => rand() - 0.5);
          for (let y = 0; y < n; y++) {
            const i = floor(y / step),
              fy = y / step - i;
            const top = i * width,
              end = ((i + 1) % width) * width;
            for (let x = 0; x < n; x++) {
              const j = floor(x / step),
                right = (j + 1) % width,
                v = x / step - j;
              tone[y * n + x] += lerp(
                lerp(noise[top + j], noise[top + right], v),
                lerp(noise[end + j], noise[end + right], v),
                fy
              );
            }
          }
        }
        for (let i = 0; i < tone.length; i++) {
          const heat = tone[i],
            k = 4 * i;
          const cold = heat < 0.24;
          data.data[k] = cold ? 6 : 162;
          data.data[k + 1] = cold ? 9 : 149;
          data.data[k + 2] = cold ? 19 : 136;
          data.data[k + 3] = cold ? 38 + 73 * abs(heat) : 44 * (heat - 0.24);
        }
        c.putImageData(data, 0, 0);
      },
      1
    );
    g.save();
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = g.createPattern(grain.el, "repeat");
    g.fillRect(0, 0, w, h);
    g.fillStyle = distant
      ? wash(g, 0, 0, 0, h, ink.fog + "16", ink.sky + "47", ink.sky + "29", ink.deep + "7c")
      : wash(g, 0, 0, 0, h, ink.sky + "13", ink.deep + "06", ink.deep + "18");
    g.fillRect(0, 0, w, h);
    g.restore();
  }

  function create(zone, image, low = false) {
    return { zone, image, low, ink: palettes[zone], tiles: new Map() };
  }
  function dispose(kit) {
    for (const stamp of kit.tiles.values()) stamp.el.width = stamp.el.height = 1;
    kit.tiles.clear();
    kit.image = null;
  }

  // The painting is not tiled or mirrored. Lateral travel stays inside
  // the image, reserving a narrow rim for changes in the bird's altitude.
  function horizon(kit, c, a) {
    const image = kit.image,
      ink = kit.ink;
    const w = image?.naturalWidth ?? image?.width;
    const h = image?.naturalHeight ?? image?.height;
    if (w && h) {
      const scale = min(w / 1600, h / 720) * 0.979;
      const x = (w - 1600 * scale) * (0.035 + 0.93 * clamp(a.progress));
      const y = (h - 720 * scale) * (0.5 + (kit.low ? 0 : (0.33 * (a.bird.y - 360)) / 265));
      c.drawImage(image, x, y, 1600 * scale, 720 * scale, 0, 0, 1600, 720);
      // Only the three commissioned plates carry these landmarks.
      if (w === 2172 && h === 724) {
        c.save();
        c.scale(1 / scale, 1 / scale);
        c.translate(-x, -y);
        embers(kit, c, a.time, x, x + 1600 * scale);
        c.restore();
      }
    } else {
      c.fillStyle = wash(c, 0, 0, 0, 720, ink.deep, ink.sky, ink.fog, ink.sky, ink.dim);
      c.fillRect(0, 0, 1600, 720);
    }
    c.fillStyle = wash(
      c,
      0,
      0,
      0,
      720,
      ink.deep + "21",
      ink.deep + "00",
      ink.deep + "00",
      ink.dim + "04",
      ink.deep + "36"
    );
    c.fillRect(0, 0, 1600, 720);
  }
  function fog(kit, c, a) {
    const { ink, zone } = kit;
    const cloud = tile(
      kit,
      "vapour",
      560,
      132,
      (g, w, h) => {
        const rand = random(7841);
        for (let i = 0; i < 132; i++) {
          const x = 60 + (w - 120) * rand(),
            y = h / 2 + 20 * (rand() - 0.5);
          const radius = 12 + 38 * rand();
          const grad = g.createRadialGradient(x, y, 0, x, y, radius);
          grad.addColorStop(0, ink.fog + "8d");
          grad.addColorStop(1, ink.fog + "00");
          g.fillStyle = grad;
          g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
        }
      },
      0.8
    );
    c.save();
    c.globalCompositeOperation = zone === 1 ? "source-over" : "screen";
    c.globalAlpha *= 0.17;
    for (let i = 0; i < 6; i++) {
      const x = phase(729 * i - a.distance * (0.09 + 0.029 * i), 2500);
      const y = 560 + 56 * sin(13.73 * i + 0.26 * a.time);
      c.drawImage(cloud.el, x - 740, y - 70, 683, 98 + i * 11);
    }
    c.restore();
  }

  // Torches, molten runnels and the glints in the moon's reflection live
  // on the far shore and move with the source plate, never with the HUD.
  const beacons = [
    [
      [149, 234],
      [460, 344],
      [824, 304],
      [1448, 342],
      [2046, 497],
      [1782, 329],
      [477, 551],
      [564, 564],
      [715, 561],
      [865, 578],
      [979, 577],
      [1202, 586],
      [1316, 581],
      [1554, 572],
      [1709, 559],
      [361, 498],
      [1128, 492],
      [1638, 535],
    ],
    [
      [469, 235],
      [490, 279],
      [103, 293],
      [344, 398],
      [917, 350],
      [1094, 410],
      [1922, 334],
      [1964, 392],
      [2075, 389],
      [1796, 463],
      [1681, 584],
    ],
    [
      [1552, 275],
      [2088, 140],
      [1887, 235],
      [1913, 256],
      [1929, 320],
      [1813, 365],
      [1556, 370],
      [1563, 405],
      [1933, 391],
      [2050, 322],
    ],
  ];
  function embers(kit, c, time, left, right) {
    const zone = kit.zone;
    for (const [x, y] of beacons[zone]) {
      if (x < left - 90 || x > right + 90) continue;
      const pulse = 0.43 + 0.07 * sin(x + 4 * time) + 0.054 * sin(3 * y + 11 * time);
      if (zone === 2 && (x === 1552 || x === 2088)) {
        const flash = Math.pow(0.5 + 0.5 * cos(2.41 * time + x), 6);
        halo(kit, c, x, y, 20 + flash * 24, "#77d2ff", 0.38 + flash * 0.54);
        halo(kit, c, x, y, 18 + flash * 83, "#a2e5ff", 0.46 + flash * 0.54, 2);
      } else {
        const r = zone === 1 ? 27 : 9;
        halo(kit, c, x, y, r, zone === 1 ? "#ff692c" : "#ffa955", pulse);
      }
    }
    if (kit.low) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    if (zone === 1) {
      // Each little pour accelerates as it falls down the sluice.
      for (const [x, y, dx, height, w] of [
        [497, 325, 11, 68, 8],
        [524, 492, 12, 126, 11],
        [1508, 395, -8, 81, 8],
        [1797, 448, -33, 111, 23],
        [1847, 392, -26, 193, 23],
        [1845, 495, -15, 110, 17],
        [1980, 298, 0, 63, 10],
      ]) {
        if (x < left - 50 || x > right + 50) continue;
        for (let j = 0; j < 23; j++) {
          const p = wrap(j * 0.72 + x * 0.314 + time * (0.49 + 0.16 * sin(j * 2.6)));
          const u = p * (0.17 + 0.83 * p);
          const tx = x + dx * u + w * cos(j * 9.7 + 2.3 * u);
          const ty = y + height * u;
          c.globalAlpha = (0.077 + 0.11 * sin(j) ** 2) * sin(PI * p);
          line(c, "#ffad64", 1.6, tx, ty, tx + dx * 0.051, ty + 0.065 * height * p);
        }
      }
    } else if (zone === 2 && left < 620) {
      c.fillStyle = "#ddd5ff";
      for (let j = 0; j < 108; j++) {
        const p = wrap(j * 0.8532 + time * (0.166 + 0.06 * sin(j * 37.4)));
        const x = 336 + (52 + 98 * p) * cos(j * 41.9) * sin(j * 1.67);
        c.globalAlpha = 0.39 * sin(PI * p) * (0.5 + 0.5 * cos(4.4 * time + j * 7.66));
        c.fillRect(x, 520 + 206 * p, (6 + 30 * p) * sin(j + 2) ** 2, 0.83 + p * 1.2);
      }
    }
    c.restore();
  }

  // Broken bedding with thin weathered lips, fissures and flakes. Each
  // outcrop is painted once; silhouettes can then cross the frame smoothly.
  function ledge(g, ink, rand, x, y, w, depth, lean = 0) {
    const q = w * 0.35;
    const a = x - w * 0.5,
      b = x + w * 0.5;
    const cap = depth * 0.029 + rand() * min(9, w * 0.18);
    const tail = y + depth;
    const ridge = a + w * (0.2 + rand() * 0.55);
    const lip = x - w * 0.38 + rand() * q;
    const dx = lean * depth;
    const slope = min(19, w * (0.059 + rand() * 0.27));
    const face = wash(g, 0, y, 0, tail, ink.rock, ink.dim, ink.deep);
    const crest = [],
      base = [];
    const cuts = min(15, max(4, floor(w / 5)));
    for (let i = 0; i <= cuts; i++) {
      const v = i / cuts;
      const tx = lerp(a, b, v);
      const rise = tx < lip ? (lip - tx) / max(1, lip - a) : (tx - lip) / (b - lip);
      const ty = y + (rise - 1) * slope + cap * (1 - v) + (rand() - 0.6) * 0.54 * cap;
      crest.push(tx, ty);
      base.unshift(tx - cap * 0.11, ty + cap * (0.31 + 0.87 * rand()));
    }
    poly(g, face, ...crest, b + dx, tail, a + dx, tail);
    poly(
      g,
      ink.deep + "85",
      ridge,
      y + cap,
      b,
      y,
      b + dx,
      tail,
      ridge + dx - 0.16 * w,
      tail,
      ridge + dx * 0.65 + w * 0.06,
      y + depth * 0.64
    );
    poly(g, ink.bevel + "70", ...crest, ...base);
    line(g, ink.edge + "79", min(1.4, w * 0.036), ...crest);
    for (let j = 0; j < cuts; j++) {
      const i = j * 2;
      const tx = crest[i],
        ty = crest[i + 1];
      const length = min(0.58 * depth, (cap + 1) * (0.87 + 3 * rand()));
      const color = rand() < 0.69 ? ink.deep + "7a" : ink.bevel + "4a";
      poly(
        g,
        color,
        tx,
        ty,
        crest[i + 2],
        crest[i + 3],
        tx + length * lean + (rand() - 0.5) * 15,
        ty + length
      );
      const h = rand() * length;
      line(g, ink.edge + "68", 0.8, tx, ty, tx + lean * h, ty + 0.27 * h, tx + h * lean + 1.5, ty + h);
    }
    for (let i = 0; i < 13; i++) {
      const v = rand();
      const tx = a + w * v;
      const h = depth * rand() * 0.77;
      const ty = y + cap * (1 + 0.24 * rand());
      const width = w * (0.012 + 0.05 * rand());
      const color = rand() < 0.57 ? ink.deep + "70" : ink.bevel + "46";
      poly(
        g,
        color,
        tx,
        ty,
        tx + width,
        ty,
        tx + h * lean + width * 2,
        ty + h * 0.97,
        tx + h * lean,
        ty + h
      );
    }
    for (let i = 0; i < 9; i++) {
      const u = rand() * depth * 0.8;
      const tx = a + rand() * w * 0.56 + u * lean;
      const ty = y + cap + u;
      const len = (0.06 + rand() * 0.43) * w;
      line(g, ink.deep + "80", 0.9, tx, ty, tx + len * 0.4, ty + 1, tx + len, ty - 0.08 * len);
      line(g, ink.bevel + "55", 0.7, tx, ty + 1.5, tx + len * 0.46, ty + 2.5);
    }
  }
  function cliff(g, ink, rand, x, y, w, h) {
    const tilt = (rand() - 0.57) * 0.63;
    const z = Math.sign(tilt);
    for (let row = 0; row < 2; row++) {
      let dx = 0;
      while (dx < w) {
        const sz = min(w - dx, w * ((row ? 0.021 : 0.054) + 0.064 * rand()));
        const rate = (dx + sz * 0.5) / w;
        const height = h * sin(PI * rate) ** 0.58 * (row ? 0.38 + rand() * 0.36 : 0.67 + rand() * 0.37);
        if (height > 4)
          ledge(
            g,
            ink,
            rand,
            x + dx + sz * 0.5,
            y - height,
            sz * 1.56,
            height + 15,
            tilt - 0.21 * (rate - 0.5) + z * 0.05 * rand()
          );
        dx += sz;
      }
    }
  }
  function plant(kit, g, rand, x, y, h, close) {
    if (h < 2) return;
    const key = floor(rand() * 3) + (close ? 3 : 0);
    const fir = tile(
      kit,
      "fir" + key,
      96,
      165,
      (t) => {
        const noise = random(4187 + key * 721);
        firCrown(t, kit.ink, noise, 48, 164, 161, close);
      },
      1
    );
    const w = h * (0.49 + 0.19 * rand());
    g.drawImage(fir.el, x - w * 0.5, y - h, w, h);
  }
  function firCrown(g, ink, rand, x, y, height, close) {
    const body = close ? ink.deep : ink.dim;
    const reach = height * (0.135 + 0.093 * rand());
    const lean = height * (rand() - 0.58) * 0.125;
    poly(g, body, x - 0.024 * height, y, x + lean, y - height, x + 0.016 * height, y);
    for (let layer = 0; layer < 19; layer++) {
      const v = (layer + 0.9) / 23;
      const tx = x + lean * (1 - v),
        ty = y - height * (1 - v);
      for (const sign of [1, -1]) {
        const dx = sign * reach * v ** 0.75 * (0.62 + 0.58 * rand());
        const dy = height * (0.05 + 0.093 * v * rand());
        const ex = tx + dx,
          ey = ty + dy;
        poly(
          g,
          body,
          tx,
          ty - height * 0.041,
          tx + 0.54 * dx,
          ty + dy * 0.37,
          ex,
          ey,
          tx + 0.4 * dx,
          ey - 0.13 * dy,
          tx,
          ty + dy * 0.72
        );
        if (height < 54) continue;
        if (sign < 0)
          line(g, ink.bevel + "72", 0.8, tx, ty - height * 0.041, tx + 0.54 * dx, ty + dy * 0.37, ex, ey);
        for (let j = 0; j < 3; j++) {
          const s = 0.31 + j * 0.22,
            from = tx + dx * s;
          const py = ty + dy * s * 0.84;
          poly(
            g,
            body,
            from,
            py,
            from + 0.28 * dx,
            py + dy * (0.54 + rand() * 0.4),
            from - 0.16 * dx,
            py + dy * 0.3
          );
        }
      }
    }
  }

  function timber(g, ink, x, y, ex, ey, w) {
    const angle = Math.atan2(ey - y, ex - x);
    const d = Math.hypot(ey - y, ex - x);
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = ink.deep;
    g.fillRect(0, -w * 0.5, d, w);
    g.fillStyle = ink.bevel + "78";
    g.fillRect(0, -w * 0.47, d, w * 0.42);
    line(g, ink.edge + "80", w * 0.12, 0, -w * 0.5, d, -w * 0.5);
    for (const u of [0.046, 0.954]) {
      g.fillStyle = ink.dim;
      g.fillRect(d * u - w * 0.33, -w * 0.58, w * 0.66, w * 1.16);
      oval(g, d * u, -w * 0.12, w * 0.16, w * 0.17, ink.edge + "b1");
    }
    g.restore();
  }
  // A pointed slit window with a double stone reveal.
  function lightWell(g, ink, x, y, w, h, lit) {
    const r = w / 2;
    for (const i of [1, 0]) {
      const s = r + i * 1.5;
      poly(
        g,
        i ? ink.bevel : ink.deep,
        x - s,
        y,
        x - s,
        y - h + s * 1.77,
        x,
        y - h - 2 * i,
        x + s,
        y - h + s * 1.77,
        x + s,
        y
      );
    }
    if (!lit) return;
    const glass = wash(g, 0, y - h, 0, y, "#ffd192", ink.ember, "#7b3416");
    poly(
      g,
      glass,
      x - 0.72 * r,
      y,
      x - 0.72 * r,
      y - h + r * 1.7,
      x,
      y - h + 1.8,
      x + 0.72 * r,
      y - h + r * 1.7,
      x + 0.72 * r,
      y
    );
    line(g, ink.deep, 1.2, x - r, y - h * 0.61, x + r, y - h * 0.61);
    line(g, ink.dim, 1, x, y, x, y - h + 4);
  }
  function spindle(g, ink, rand, x, y, w, h) {
    const s = w / 2;
    g.save();
    g.translate(x, y);
    poly(g, ink.deep, -s, 0, 0, -h, s, 0, s * 0.7, h * 0.078, -s * 0.65, h * 0.078);
    const tiles = wash(g, -s, 0, s, 0, ink.dim, ink.bevel, ink.rock, ink.deep, ink.dim);
    for (let i = 1; i <= 14; i++) {
      const a = i / 14,
        p = (i - 1) / 14;
      const dx = s * (a * 0.75 + a ** 4 * 0.29);
      const top = s * p * 0.92;
      const v = (a - 1) * h;
      const low = v + h * (0.023 + 0.025 * a);
      poly(g, tiles, -top, v - h / 14, 0, v - h / 14 + h * 0.036, top, v - h / 14, dx, v, 0, low, -dx, v);
      line(g, ink.deep + "bd", 1.5, -dx, v, 0, low, dx, v);
      for (let j = 0; j < 5; j++) {
        const q = rand() * 0.8;
        line(g, ink.edge + "4a", 0.8, -dx * q, low - q * (low - v) - 0.9, -dx * q + 1, low - 3.2);
      }
    }
    line(g, ink.edge + "95", 1, -s, 0, -s * 0.486, -h * 0.46, 0, -h);
    line(g, ink.deep, 2, 0, 4, 0, -h - 18);
    oval(g, 0, -h - 2, 3, 4, ink.edge, ink.dim);
    g.restore();
  }
  function tower(g, ink, rand, x, y, w, h, roof) {
    const s = w / 2,
      top = y - h;
    const stone = wash(g, x - s, top, x + s, top, ink.dim, ink.bevel, ink.rock, ink.dim, ink.deep, ink.dim);
    g.fillStyle = stone;
    g.fillRect(x - s, top, w, h);
    for (let i = 0; i < h / 7; i++) {
      const ty = top + i * 7;
      for (let dx = (i % 2) * 7; dx < w - 13; dx += 14) {
        g.fillStyle = rand() > 0.41 ? ink.dim + "72" : ink.edge + "24";
        g.fillRect(x + dx - s, ty, 13, 6);
      }
      line(g, ink.deep + "71", 0.72, x - s, ty + 6, x + s, ty + 6);
    }
    for (let i = 0; i < 3; i++) {
      const ty = top + (i === 0 ? 0 : i === 1 ? 0.34 : 0.73) * h;
      const k = i ? 2 : 6;
      g.fillStyle = ink.deep;
      g.fillRect(x - s - k, ty, w + 2 * k, 7);
      g.fillStyle = stone;
      g.fillRect(x - s - k, ty, w + 2 * k, 4);
      line(g, ink.edge + "99", 0.93, x - s - k, ty, x + s * 0.48, ty);
      for (const q of [-0.63, 0, 0.63]) {
        lightWell(g, ink, x + q * s, ty + 0.21 * h, w * 0.108, h * 0.132, rand() < 0.51);
      }
    }
    if (roof) spindle(g, ink, rand, x, top, w * 1.34, roof);
    else
      for (let i = 0; i < 5; i++) {
        g.fillStyle = stone;
        g.fillRect(x - s + (w / 4 - 2) * i, top - 8, 8, 10);
      }
  }
  function ribbon(c, color, x, y, span, h, t) {
    let up = y,
      down = y + h,
      lx = x;
    for (let i = 1; i <= 18; i++) {
      const u = i / 18;
      const wave = sin(u * 7 - t * 5.4);
      const top = y + u * (h * 0.19 + 4 * wave) + u * u * 2.8 * cos(u * 5 - t * 7.4);
      const bottom = top + h * (1 - u ** 2 * 0.36 - 0.63 * max(0, 1 - abs(u - 0.92) * 17));
      const tx = x - span * (u + 0.022 * u * wave);
      poly(c, color, lx, up, lx, down, tx - 0.5, bottom, tx - 0.5, top);
      poly(c, wave > 0 ? "#ffcca12e" : "#1016263d", lx, up, lx, down, tx, bottom, tx, top);
      line(c, "#ffeab580", 1, lx, up, tx, top);
      lx = tx;
      up = top;
      down = bottom;
    }
  }

  // Each skyline has one substantial landmark and a second group of
  // country-specific ruins. Their gaps leave the river or quay visible.
  function drum(g, ink, x, y, r, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    oval(g, 0, 0, r, r, null, ink.deep, 7);
    oval(g, 0, 0, r, r, null, ink.bevel, 1.75);
    for (let i = 0; i < 12; i++) {
      g.rotate(PI / 6);
      line(g, ink.deep, r * 0.112, 0, -r, 0, 0);
      line(g, ink.bevel, 0.85, 1, -r, 1, 0);
    }
    oval(g, 0, 0, 7, 7, ink.deep, ink.bevel, 2);
    oval(g, 0, 0, 2, 2, ink.edge);
    g.restore();
  }
  function rope(c, ink, x, y, tx, ty, slack, width = 1.4) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((tx + x) * 0.5, (ty + y) * 0.5 + slack, tx, ty);
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke();
  }
  function mineHead(g, ink, rand, small) {
    if (small) {
      for (let n = 0; n < 3; n++) {
        const x = 240 + n * 68,
          h = [152, 203, 143][n];
        tower(g, ink, rand, x, 307, 39, h, 0);
        oval(g, x, 304 - h, 24, 6, "#f06b32", ink.deep, 4);
        oval(g, x, 302 - h, 18, 2.5, "#ffcd72");
      }
      return;
    }
    // Two trestles, their winding gear and an open ore bucket.
    for (const offset of [0, 262]) {
      const x = 156 + offset;
      for (const side of [-1, 1]) {
        timber(g, ink, x, 54, x + side * 69, 293, 11);
        timber(g, ink, x + side * 55, 246, x - side * 26, 141, 6);
        timber(g, ink, x + side * 23, 141, x - side * 9, 91, 4);
      }
      timber(g, ink, x - 27, 68, x + 27, 68, 8);
      timber(g, ink, x - 40, 138, x + 40, 138, 10);
      drum(g, ink, x, 54, 14, 0);
    }
    for (const i of [0, 1, 2]) {
      const y = 37 + i * 7;
      rope(g, ink.deep, 156, y, 418, y, i ? 16 : 33, 1.8);
      rope(g, ink.deep, 96, 258 + i * 8, 156, y, 12);
      rope(g, ink.deep, 418, y, 497, 259 + i * 8, 19);
    }
    timber(g, ink, 110, 211, 475, 211, 15);
    for (let x = 130; x < 469; x += 36) {
      timber(g, ink, x, 211, x + 26, 270, 7);
      timber(g, ink, x + 36, 211, x + 10, 270, 6);
      line(g, ink.deep, 3, x, 210, x, 189);
    }
    timber(g, ink, 121, 270, 495, 270, 11);
    line(g, ink.deep, 2, 128, 191, 457, 191);
    ledge(g, ink, rand, 141, 239, 155, 127);
    ledge(g, ink, rand, 457, 226, 149, 131);
  }
  function lantern(g, ink, x, y, radius) {
    const w = radius;
    g.fillStyle = "#cddfe6";
    g.fillRect(x - w, y, w * 2, w * 1.24);
    for (const k of [-1, -0.5, 0.5, 1]) line(g, ink.deep, w * 0.132, x + k * w, y, x + k * w, y + 1.3 * w);
    timber(g, ink, x - w * 1.4, y + 1.24 * w, x + w * 1.4, y + 1.24 * w, 6);
    poly(g, ink.deep, x, y - w * 1.32, x - w * 1.39, y, x + w * 1.39, y);
    poly(g, ink.bevel, x, y - w * 1.32, x - w * 1.39, y, x - w * 0.53, y);
  }
  function wreck(g, ink, rand) {
    g.save();
    g.translate(295, 260);
    g.rotate(-0.19);
    for (const i of [1, 0]) {
      const x = i ? -93 : 23,
        y = i ? -138 : -204;
      timber(g, ink, x, y, x, 35, 8);
      timber(g, ink, x - 64, y + 59, x + 59, y + 35, 5);
      line(g, ink.deep, 2, x, y, x + 61, y + 35);
      for (let n = 0; n <= 6; n++) line(g, ink.deep + "bc", 1, x, y + 19, x - 63 + n * 6, 11);
      rope(g, ink.deep, x, y, x - 142, 15, 47);
      rope(g, ink.deep, x, y, x + 142, -23, 30);
      for (let p = 0; p < 54; p++) {
        const v = p / 54,
          px = x - 56 + v * 100;
        const len = (31 + 26 * sin(3.7 * v) ** 2 + 14 * rand()) * (p % 7 ? 1 : 0.37);
        const py = y + 57 - 19 * v;
        poly(
          g,
          p % 5 ? ink.rock : ink.dim,
          px,
          py,
          px + 3,
          py - 0.7,
          px - 13,
          py + len * 0.43,
          px - 12,
          py + len,
          px - 19,
          py + len * 0.43
        );
      }
    }
    poly(g, ink.dim, -211, -16, 110, -9, 147, -26, 116, 9, -126, 71, -190, 20);
    timber(g, ink, -202, -15, 133, -11, 9);
    timber(g, ink, 90, 1, 203, -49, 6);
    for (let x = -155; x < 104; x += 17) {
      g.fillStyle = ink.deep;
      g.fillRect(x, -6, 8, 7);
    }
    g.restore();
  }
  function castle(kit, small) {
    const { ink, zone } = kit;
    return tile(kit, small ? "annex" : "seat", 616, 317, (g) => {
      const rand = random(3598 + zone * 713 + (small ? 71 : 0));
      if (zone === 0) {
        for (let i = 0; i < 46; i++) {
          const x = 57 + rand() * 502;
          plant(kit, g, rand, x, 318, (34 + rand() * 106) * sin((PI * (x - 43)) / 531), false);
        }
        if (small) {
          for (const [x, y, w, h] of [
            [259, 288, 49, 115],
            [314, 243, 43, 138],
            [370, 313, 66, 121],
          ])
            tower(g, ink, rand, x, y + 32, w, h, 0);
        } else {
          tower(g, ink, rand, 341, 274, 69, 130, 66);
          tower(g, ink, rand, 264, 258, 58, 140, 87);
          tower(g, ink, rand, 386, 279, 31, 121, 53);
          tower(g, ink, rand, 294, 281, 37, 127, 39);
        }
      } else if (zone === 1) mineHead(g, ink, rand, small);
      else if (small) wreck(g, ink, rand);
      else {
        tower(g, ink, rand, 249, 274, 54, 107, 44);
        tower(g, ink, rand, 373, 279, 49, 108, 54);
        tower(g, ink, rand, 292, 269, 54, 184, 0);
        lantern(g, ink, 292, 53, 18);
        for (const s of [-1, 1]) {
          timber(g, ink, 292 + 25 * s, 105, 292 + 46 * s, 252, 9);
          rope(g, ink.deep, 292, 32, 292 + 88 * s, 227, 26);
        }
      }
      const base = (zone === 1 && !small) || (zone === 2 && small) ? 44 : small ? 119 : 102;
      cliff(g, ink, rand, 48, 337, 517, base);
      if (zone === 0) {
        for (let n = 0; n < 18; n++) plant(kit, g, rand, 84 + 415 * rand(), 324, 32 + 81 * rand(), true);
      }
      weathering(kit, g, 616, 317);
    });
  }
  function landmark(kit, c, a, x, small) {
    const { zone, ink } = kit,
      t = a.time;
    const k = small ? 0.7 : 0.86;
    c.save();
    c.translate(x - 307 * k, 727 - 317 * k);
    c.scale(k, k);
    show(c, castle(kit, small), 0, 0);
    if (zone === 0) {
      if (!small) ribbon(c, "#843e32", 264, 14, 67, 13, t);
      for (const [x, y] of small
        ? [
            [314, 188],
            [370, 248],
          ]
        : [
            [264, 143],
            [340, 166],
            [294, 177],
          ])
        halo(kit, c, x, y, 23, ink.ember, 0.32 + 0.13 * sin(t * 5.47 + y));
    } else if (zone === 1 && !small) {
      drum(c, ink, 415, 199, 31, -0.34 * t);
      const u = 0.5 + 0.43 * sin(t * 0.53);
      const tx = 156 + u * 262,
        ty = 37 + 66 * u * (1 - u);
      const lift = 42 + 17 * cos(t * 1.12);
      c.translate(tx, ty);
      c.rotate(0.065 * sin(t * 1.6));
      line(c, ink.deep, 2.5, -15, lift, 0, 0, 15, lift);
      oval(c, 0, 0, 5, 5, ink.dim, ink.bevel);
      poly(c, ink.dim, -20, lift, 20, lift, 14, lift + 23, -14, lift + 23);
      oval(c, 0, lift, 19, 5, "#ff9f37", ink.deep, 2);
      line(c, ink.bevel, 3, -16, lift + 14, 16, lift + 14);
      halo(kit, c, 0, lift - 2, 37, ink.ember, 0.61 + 0.1 * sin(t * 6.1));
    } else if (zone === 1) {
      for (let n = 0; n < 3; n++) {
        const x = 240 + n * 68,
          y = 304 - [152, 203, 143][n];
        halo(kit, c, x, y, 53, ink.ember, 0.81 + 0.16 * cos(7 * t + n));
        for (let i = 0; i < 16; i++) {
          const v = wrap(i * 0.317 + t * (0.34 + 0.1 * sin(i * 8.74)));
          c.fillStyle = i % 3 ? "#f37c38" : "#ffcd88";
          c.fillRect(x + 16 * sin(i * 2.83) - 80 * v * v, y - v * (80 + 34 * sin(i)), 1.5, 3);
        }
      }
    } else if (small) ribbon(c, ink.rock, 279, 55, 67, 9, t);
    else {
      const side = cos(t * 1.4);
      const beam = wash(c, 292, 66, 292 + 382 * side, 70, "#a5f4ff46", "#b6edff00");
      poly(c, beam, 292, 59, 292 + 390 * side, 15, 292 + 390 * side, 116, 292, 70);
      halo(kit, c, 292, 64, 53, "#80d7fc", 0.71 + 0.19 * sin(t * 1.4));
      halo(kit, c, 292, 64, 175, "#8cdafd", 0.6 * (1 - side * side), 3);
    }
    c.restore();
  }

  function coast(kit, index) {
    const { ink, zone } = kit;
    return tile(kit, "coast" + index, 808, 216, (g) => {
      const rand = random(1872349 + index * 13427 + 58 * zone);
      const height = (index ? 112 : 153) * (zone === 2 ? 0.75 : 0.89);
      if (zone === 0)
        for (let i = 0; i < (index ? 14 : 31); i++) {
          const x = 80 + rand() * 663;
          const h = sin(((x - 80) / 663) * PI);
          const y = 202 - h * 73;
          const crown = (28 + 91 * rand()) * sqrt(h);
          // Extend the trunk behind the broken crest, including its lowest gaps.
          line(g, ink.deep, max(1.8, crown * 0.049), x, y - 0.19 * crown, x, 229);
          plant(kit, g, rand, x, y, crown, true);
        }
      cliff(g, ink, rand, 38, 232, 727, height);
      if (zone === 1) {
        for (let j = 0; j < 3; j++) {
          const x = 311 + j * 73;
          const y = 117 + j * 5;
          timber(g, ink, x + 2, y + 8, x - 13, y - 49, 13);
          timber(g, ink, x, y, x + 8, y + 107, 14);
          for (let i = 0; i < 4; i++)
            line(g, ink.deep, 2, x - 17 + i, y - 32 + 4 * i, x + i, y - 39 + 4 * i);
          if (j) {
            rope(g, ink.deep, x - 81, y - 35, x - 8, y - 30, 41, 4);
            rope(g, ink.bevel + "aa", x - 81, y - 36, x - 8, y - 31, 41, 1.1);
          }
        }
      }
      if (zone === 2) {
        for (let j = 0; j < 16; j++) {
          const x = 164 + rand() * 436;
          ledge(g, ink, rand, x, 98 + rand() * 73, 18 + rand() * 28, 124, -0.35);
        }
      }
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = wash(g, 0, 61, 0, 216, ink.deep + "00", ink.deep + "99", ink.deep + "cd");
      g.fillRect(0, 0, 808, 216);
      weathering(kit, g, 808, 216, false);
    });
  }
  function crags(kit, c, a) {
    // The three planes have independent periods so that no scenery
    // assembly repeats over a route. Visibility does not alter the seeds.
    const far = a.distance * 0.195;
    const mid = a.distance * 0.413;
    for (let i = 0; i < 2; i++) {
      const x = phase((i ? 16 : 1281) - far + 423, 2933) - 423;
      if (x <= 2030) landmark(kit, c, a, x, !!i);
    }
    fog(kit, c, a);
    for (let i = 0; i < 2; i++) {
      const x = phase((i ? 713 : -609) - mid + 824, 3181) - 824;
      if (x < 1600) {
        const k = i ? 0.76 : 1;
        show(c, coast(kit, i), x, 725 - k * 216, k);
      }
    }
  }
  function nearBranch(g, ink, rand, x, y, angle, depth, len) {
    const dx = cos(angle),
      dy = sin(angle);
    const w = depth * 1.75;
    const ex = x + len * dx,
      ey = y + len * dy;
    poly(
      g,
      ink.deep,
      x - w * dy,
      y + w * dx,
      x + w * dy,
      y - w * dx,
      ex + 0.45 * w * dy,
      ey - 0.45 * w * dx,
      ex - 0.45 * w * dy,
      ey + 0.45 * w * dx
    );
    line(g, ink.dim, 0.9, x - w * dy, y + w * dx, ex - 0.45 * w * dy, ey + 0.45 * w * dx);
    if (depth > 1) {
      for (const s of [-1, 0.21, 1]) {
        nearBranch(
          g,
          ink,
          rand,
          ex,
          ey,
          angle * 0.62 + s * (0.21 + rand() * 0.38),
          depth - 1,
          len * (0.37 + 0.31 * rand())
        );
      }
    } else {
      for (let j = 0; j < 31; j++) {
        const u = rand(),
          tx = lerp(x, ex, u),
          ty = lerp(y, ey, u);
        const s = rand() > 0.43 ? 1 : -1;
        const d = rand() * 16 + 4;
        poly(
          g,
          rand() < 0.87 ? ink.deep : ink.dim,
          tx,
          ty,
          tx + d * (dx - 0.59 * s * dy),
          ty + d * (dy + 0.59 * s * dx),
          tx + 1.86 * dx,
          ty + 1.86 * dy
        );
      }
    }
  }
  function edge(kit, index) {
    const { ink, zone } = kit;
    return tile(kit, "rim" + index, 568, zone === 0 ? 160 : 136, (g) => {
      const rand = random(249784 + 79 * index);
      if (zone === 0) {
        nearBranch(g, ink, rand, 77, -16, 0.265, 5, 142);
        nearBranch(g, ink, rand, 2, -39, 0.17, 5, 186);
      } else if (zone === 1) {
        g.translate(49, 0);
        for (let j = 0; j < 37; j++) {
          g.save();
          const x = j * 13;
          const u = (j - 18) / 18;
          g.translate(x, 67 - 68 * u * u);
          g.rotate(-u * 0.5);
          g.translate(-x, 0);
          oval(g, x, 0, 10, j % 2 ? 6 : 1, null, ink.deep, j % 2 ? 5 : 4);
          line(g, ink.bevel + "8f", 1.4, x - 5, 1 + (j % 2) * 7, x + 4, 1 + (j % 2) * 7);
          g.restore();
        }
      } else {
        // Spray is backlit against the last few inches of dark sea.
        g.translate(0, 136);
        g.scale(1, -1);
        for (let j = 0; j < 92; j++) {
          const x = 279 + (rand() - 0.5) * 417;
          const d = 0.5 + 0.5 * cos((x - 279) * 0.015);
          const w = 8 + 25 * rand(),
            h = d * (17 + 27 * rand());
          oval(g, x, h, w, 17, ink.deep + "ad");
          line(
            g,
            ink.bevel + "ae",
            1.1,
            x - w,
            h,
            x - w * 0.37,
            h + 5.3,
            x + w * 0.19,
            h + 4.2,
            x + w * 0.75,
            h + 2.4
          );
          for (let n = 0; n < 10; n++) {
            g.fillStyle = n % 2 ? ink.edge + "97" : ink.fog + "99";
            g.fillRect(x + rand() * w, h + rand() * 9, 1 + rand() * 4.5, rand() * 2.5);
          }
        }
      }
    });
  }
  function foreground(kit, c, a) {
    const { low, zone } = kit;
    if (low) return;
    const x = phase(651 - a.distance * 1.19 + 556, 2479) - 556;
    const index = floor((a.distance * 1.19 + 1270) / 2479) % 2;
    if (x < 1600) {
      const alpha = c.globalAlpha;
      // Keep the moving wings clear, even while diving through spindrift.
      const near = 1 - smooth((abs(x + 284 - a.bird.x) - 300) / 200);
      c.globalAlpha = alpha * (0.83 - near * 0.47);
      if (zone === 2) show(c, edge(kit, 0), x, 587 + 8 * sin(a.time * 1.56));
      else {
        c.save();
        c.translate(x, index ? (zone === 0 ? 781 : 766) : -27);
        if (index) c.scale(1, -1);
        show(c, edge(kit, index), 0, 0);
        c.restore();
      }
      c.globalAlpha = alpha;
    }
  }
  function weather(kit, c, a) {
    const { zone, low, ink } = kit;
    const t = a.time;
    c.save();
    const count = low ? 32 : zone === 1 ? 153 : 91;
    const alpha = c.globalAlpha;
    for (let j = 0; j < count; j++) {
      const depth = wrap(j * 0.718413);
      const rate = 0.07 + depth * 0.21;
      const p = wrap(t * rate + j * 0.34745);
      const scale = 0.32 + depth * 1.4;
      const x = phase(1787.31 * j - a.distance * scale - 49 * t + 33 * sin(j + t), 1861) - 114;
      if (x < -30 || x > 1615) continue;
      c.globalAlpha = alpha * sin(PI * p) * (0.34 + 0.48 * depth);
      if (zone === 1) {
        const y = 729 - p * (388 + 321 * cos(j * 1.76));
        const k = 1 + 3 * depth;
        line(c, j % 3 ? "#ffae54" : "#ffead0", k * 0.63, x, y, x + k * 1.7, y + k * 0.36);
        if (!low && j % 5 === 1) halo(kit, c, x, y, k * 3.81, "#ff6521", 0.83);
      } else if (zone === 0) {
        const y = 50 + p * (430 + 192 * cos(j)) + 228 * sin(j * 1.4) + 28 * sin(5 * t + j);
        const dx = 3.3 * scale,
          dy = 2.1 * scale * sin(5 * t + 6.7 * j);
        if (j % 6) {
          c.fillStyle = "#ddffc9";
          c.fillRect(x, y, 0.8 * dx, scale);
        } else {
          poly(c, "#ddac61", x - dx, y, x + dx, y + dy, x - dx * 0.3, y + dy + 2.9);
          poly(c, ink.rock, x, y, x + dx, y + dy, x, y + dy + 2.4);
        }
      } else {
        const y = 457 + 137 * cos(j * 1.77) + 156 * p + 32 * sin(2 * t + j);
        line(c, "#a3cefd", 1.17, x, y, x + 4 * scale, y - 2.1 * scale);
        if (!low && j % 5 === 1) halo(kit, c, x, y, 9, "#91caff", 0.47);
      }
    }
    c.restore();
  }

  // The gold inner lips sit exactly 76 units above and below the chest
  // crossing. The far hoop, falcon and near hoop are separate paint passes.
  const jade = "#55f4e3",
    gilt = "#ffbd46";
  function seal(g, x, y, r, mail) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    poly(g, "#141a22", -1, 0, 0, -1.45, 1, 0, 0, 1.45);
    poly(g, "#986139", -0.84, 0, 0, -1.23, 0.84, 0, 0, 1.23);
    poly(g, "#fff4c1", -0.81, 0, 0, -1.23, 0.75, 0, 0, -0.6);
    poly(g, "#30251f", -0.61, 0, 0, -0.85, 0.61, 0, 0, 0.85);
    poly(g, mail ? "#ff962d" : "#35b6bd", -0.41, 0, 0, -0.59, 0.41, 0, 0, 0.59);
    poly(g, mail ? "#ffeea0" : "#c5ffff", -0.41, 0, 0, -0.59, 0.41, 0, 0, 0.15);
    g.restore();
  }
  function gate(kit, mail, front) {
    const light = mail ? gilt : jade;
    const x = mail ? 41 : 34;
    return tile(
      kit,
      (mail ? "post" : "wind") + front,
      166,
      244,
      (g) => {
        g.translate(83, 122);
        g.scale(front ? -1 : 1, 1);
        const rim = (d, style, width, from = -0.5, to = 0.5) => {
          g.beginPath();
          g.ellipse(0, 0, x + d, 83 + d, 0, from * PI, to * PI);
          g.lineWidth = width;
          g.strokeStyle = style;
          g.stroke();
        };
        const brass = wash(
          g,
          0,
          -90,
          0,
          90,
          "#faedbd",
          "#82532c",
          "#edc580",
          "#783e23",
          "#ffdd94",
          "#9c6334",
          "#43251c",
          "#caa570",
          "#997246"
        );
        rim(0, "#11242a", 15);
        rim(0, brass, 11.9);
        rim(0, "#422821", 7.5);
        rim(0, mail ? "#57391e" : "#104346", 5.1);
        rim(0, light, 2.68);
        rim(-5.6, "#fff6c7", 1.42);
        rim(5, "#fff4cc", 1.76, -0.42, -0.23);
        rim(-2, "#fcfff7", 1.4, 0.14, 0.43);
        for (const side of [1, -1]) {
          g.save();
          g.scale(1, side);
          for (let i = 1; i < 8; i++) {
            const t = i * PI * 0.056;
            g.save();
            g.translate(x * cos(t), 83 * sin(t));
            g.rotate(Math.atan2(x * sin(t), 83 * cos(t)));
            if (i === 3 || i === 6) {
              g.fillStyle = "#261812";
              g.fillRect(-8, -3, 16, 6);
              g.fillStyle = brass;
              g.fillRect(-7.5, -1.9, 15, 3.8);
              line(g, "#fff1b7", 1.1, -7.2, -1.4, 7.2, -1.4);
            } else oval(g, 4.8, 0, 0.94, 1.45, "#fff0c2", "#3f3025", 0.53);
            g.restore();
          }
          if (mail) {
            for (let i = 0; i < 3; i++) {
              const tx = 11 + i * 9,
                ty = 88 - i * 7;
              poly(
                g,
                "#301211",
                tx - 10,
                ty - 3,
                tx + 6,
                ty,
                tx + 14,
                ty + 17 - i * 3,
                tx + 2,
                ty + 13 - i * 2,
                tx - 2,
                ty + 9
              );
              poly(g, brass, tx - 6, ty, tx + 5, ty + 1, tx + 12, ty + 15 - i * 3, tx + 1, ty + 10 - i * 2);
            }
          }
          poly(g, "#1a2021", 0, 74, 19, 77, 11, 91, 0, 109);
          poly(g, brass, 0, 76, 16, 78, 8, 89, 0, 103);
          g.restore();
        }
        if (front)
          for (const side of [-1, 1]) {
            seal(g, 0, side * 86, mail ? 14 : 11.7, mail);
            line(g, light, 1.56, 0, side * 100, 0, side * 112);
          }
        seal(g, x, 0, mail ? 11 : 8.7, mail);
      },
      kit.low ? 1 : 1.55
    );
  }
  function letter(kit) {
    return tile(
      kit,
      "letter",
      76,
      82,
      (g) => {
        g.translate(38, 41);
        g.rotate(0.54);
        const gold = wash(g, -12, 0, 12, 0, "#562914", "#df9135", "#fff2b5", "#926432", "#edbe70");
        const roll = wash(g, -10, 0, 10, 0, "#a1672e", "#fff0bb", "#fffcce", "#d8a757", "#69391d");
        poly(g, "#342014", -13, -24, 13, -24, 13, 24, -13, 24);
        g.fillStyle = roll;
        g.fillRect(-10.5, -22, 21, 44);
        for (const side of [-1, 1]) {
          const y = side * 22;
          g.fillStyle = "#311b12";
          g.fillRect(-15, y - 4.6, 30, 9.2);
          g.fillStyle = gold;
          g.fillRect(-14, y - 3.4, 28, 6.8);
          line(g, "#ffe5a9", 1.1, -14, y, 14, y);
          line(g, "#744127", 1.45, -10, y * 0.7, 10, y * 0.7);
          oval(g, 0, y + side * 5.3, 5.5, 2.45, gold, "#41271a");
        }
        line(g, "#70251d", 7, -12, 0, 12, 0);
        poly(g, "#671717", -5, 1, -3, 17, 0, 14, 6, 18, 4, 1);
        oval(g, 0, 0, 9.5, 9.5, "#742119", "#431811", 1.3);
        oval(g, 0, 0, 7.4, 7.4, "#aa3022", "#ef9341", 1.5);
        poly(g, "#ffd77d", -6, -3, -1, -1, 0, -4, 1, -1, 6, -3, 1, 2, 0, 5, -1, 2);
      },
      1.5
    );
  }
  function hoop(kit, c, a, o, front) {
    const miss = o.done === "miss";
    const t = a.time,
      pulse = 0.5 + 0.5 * sin(t * 4.9 + o.id);
    const k = o.r / 76;
    const mail = o.mail,
      color = mail ? gilt : jade;
    const edge = mail ? 41 : 34;
    c.save();
    c.translate(o.x, o.y);
    c.scale(k, k);
    if (miss) c.globalAlpha *= 0.34 * (1 - smooth((t - o.when) / 0.63));
    if (!front && !miss) {
      oval(c, 0, 0, edge, 79, mail ? "#42211496" : "#061f27a4");
      halo(kit, c, 0, 0, edge * 1.53, color, 0.32 + 0.14 * pulse, 95);
    }
    show(c, gate(kit, mail, front), -83, -122);
    if (!miss && front) {
      halo(kit, c, 0, -86, 26, color, 0.82 + 0.17 * pulse);
      halo(kit, c, 0, 86, 26, color, 0.82 + 0.17 * pulse);
    } else if (!miss) {
      if (mail) show(c, letter(kit), -38, -41 + 4 * sin(4 * t));
      else
        for (let i = 0; i < 2; i++) {
          const x = i * 12 - 13 + 1.9 * sin(t * 5 - i * 0.53);
          poly(c, "#152536", x - 2, -16, x + 13, 0, x - 2, 16, x + 3, 0);
          poly(c, "#8eeee6", x, -12, x + 11, 0, x, 12, x + 5, 0);
          poly(c, "#ffffda", x, -12, x + 11, 0, x + 5, 0);
        }
    }
    if (!miss && !kit.low) {
      const sign = front ? -1 : 1;
      halo(kit, c, sign * edge, 0, 18, color, 0.61, 36);
      const sweep = (wrap(0.68 * t + o.id * 0.197) - 0.5) * PI;
      const px = sign * edge * cos(sweep),
        py = (front ? -1 : 1) * 83 * sin(sweep);
      halo(kit, c, px, py, 19, color, 0.93);
      halo(kit, c, px, py, 33, color, 0.78, 2.7);
      c.globalCompositeOperation = "lighter";
      const alpha = c.globalAlpha;
      for (let i = 0; i < 14; i++) {
        const q = wrap(i * 0.6217 + 0.68 * t);
        const angle = (q - 0.5) * PI;
        const radius = edge + 15 + 6 * sin(i * 5.5);
        c.globalAlpha = alpha * (0.51 + 0.34 * sin(i)) * sin(q * PI);
        const x = sign * radius * cos(angle),
          y = (86 + 12 * sin(i)) * sin(angle);
        line(c, color, 1.9, x, y, x + 0.97, y - 2);
      }
    }
    c.restore();
  }

  function arbalest(kit) {
    return tile(kit, "arbalest", 102, 196, (g) => {
      g.translate(0, 98);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(1, side);
        const iron = wash(g, 22, 0, 62, 0, "#1d1218", "#704c3b", "#f9d593", "#57272a", "#251e23");
        poly(g, "#17131b", 104, 75, 58, 37, 36, 6, 104, 0);
        poly(g, iron, 104, 62, 59, 27, 44, 9, 104, 20);
        line(g, "#a3866c", 2.2, 109, 58, 67, 28, 52, 13);
        line(g, "#c39962", 2.2, 47, 17, 91, 0);
        const bow = (color, w) => {
          g.beginPath();
          g.moveTo(26, 0);
          g.bezierCurveTo(30, 35, 64, 45, 57, 77);
          g.strokeStyle = color;
          g.lineWidth = w;
          g.stroke();
        };
        bow("#160e15", 15);
        bow("#914121", 10);
        bow(iron, 6);
        bow("#ffce83", 1.36);
        poly(g, "#191219", 47, 67, 56, 90, 66, 72, 58, 59);
        poly(g, "#de9050", 49, 67, 56, 83, 63, 72, 58, 62);
        oval(g, 56, 71, 3.6, 4, "#6d1914");
        oval(g, 41, 34, 8.4, 7.6, "#301e1e", "#ca8951", 2.3);
        oval(g, 41, 34, 3.4, 3.4, "#f0804b");
        g.restore();
      }
      poly(g, "#0e0f19", 25, -14, 106, -17, 106, 17, 25, 14, 14, 0);
      poly(g, "#583636", 27, -10, 107, -12, 107, 12, 28, 10, 17, 0);
      line(g, "#c7a487", 2.4, 24, -9, 102, -9);
      line(g, "#c7a487", 2.4, 24, 9, 102, 9);
    });
  }
  function quarrel(kit) {
    return tile(
      kit,
      "quarrel",
      143,
      56,
      (g) => {
        g.translate(1, 28);
        const metal = wash(g, 0, -12, 0, 13, "#573331", "#fff0c2", "#aa7153", "#45343a");
        line(g, "#160e16", 11, 17, 0, 123, 0);
        line(g, "#c4693f", 6, 17, 0, 123, 0);
        line(g, "#ffecaa", 1.9, 36, -2, 119, -2);
        for (const s of [-1, 1]) {
          poly(g, "#1c1216", 91, s * 3, 109, s * 14, 137, s * 14, 119, s * 2);
          poly(g, "#ae2130", 95, s * 3, 111, s * 11, 130, s * 11, 118, s * 3);
          line(g, "#ffd395", 0.98, 96, s * 3, 111, s * 11, 123, s * 11);
        }
        poly(g, "#2a1218", 0, 0, 39, -14, 29, 0, 39, 14);
        poly(g, metal, 0, 0, 35, -11, 27, 0, 35, 11);
        poly(g, "#bf172a", 6, 0, 28, -6, 25, 0, 28, 6);
        line(g, "#fff7c7", 2, 1, 0, 29, 0);
        for (const x of [34, 40, 79, 84]) {
          g.fillStyle = metal;
          g.fillRect(x, -5, 3.5, 10);
        }
      },
      1.5
    );
  }
  function counter(a, o) {
    return o.open && a.bird.cool <= 0 && a.bird.attack < 0 && a.bird.hurt <= 0.12;
  }
  // Gold barbs close only in the simulation's actual counter window.
  function barbs(kit, c, a, o, x, y, radius) {
    if (!counter(a, o)) return;
    const size = radius + 9 + 15 * clamp(o.eta / 0.55);
    c.save();
    c.translate(x, y);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      c.translate(0, size);
      halo(kit, c, 0, 0, 32, gilt, 0.89);
      poly(c, "#3b211a", 0, -10, 16, 10, 0, 5, -16, 10);
      poly(c, "#ffac36", 0, -8, 12, 8, 0, 3, -12, 8);
      poly(c, "#fffddb", 0, -8, 11, 5, 0, 0, -11, 5);
      c.restore();
    }
    c.restore();
  }
  function bolt(kit, c, a, o) {
    const { x, y, tell } = o;
    const t = a.time;
    if (!o.fired) {
      const v = smooth(tell * 5);
      c.save();
      c.globalAlpha *= 0.41 + 0.59 * v;
      const lane = wash(c, 0, y - 19, 0, y + 19, "#ff374100", "#93122486", "#ff374100");
      c.fillStyle = lane;
      c.fillRect(0, y - 19, x, 38);
      line(c, "#410916c7", 4.6, 0, y, x, y);
      line(c, "#ff4842", 2.25, 0, y, x, y);
      line(c, "#ffebbd", 1.88, x - x * tell, y, x, y);
      for (let i = 0; i < 9; i++) {
        const tx = phase(170 * i - t * 420, 1530);
        for (const s of [-1, 1]) {
          line(c, "#3a131f", 4.4, tx, y, tx + 12, y + s * 7.1);
          line(c, "#ffb583", 2, tx, y, tx + 12, y + s * 7.1);
        }
      }
      c.restore();
    }
    const retract = o.fired ? smooth((0.69 - o.eta) / 0.24) : 1 - smooth(tell * 5);
    if (retract < 1) {
      const tx = 1510 + 89 * retract;
      const s = o.fired ? 32 + 13 * cos(104 * t) * (1 - retract) : 65 + tell * 27;
      line(c, "#211823", 4, tx + 54, y - 73, tx + s, y, tx + 54, y + 73);
      line(c, "#bf9680", 1.8, tx + 54, y - 73, tx + s, y, tx + 54, y + 73);
      show(c, arbalest(kit), tx, y - 98);
      if (o.fired) halo(kit, c, tx + 13, y, 81, "#ff683e", 1 - retract, 37);
    }
    if (o.fired) {
      const streak = wash(c, x, y, x + 235, y, "#ffde99", "#f12d25c3", "#f12d2500");
      poly(c, streak, x, y, x + 232, y - 16, x + 222, y + 18);
      for (let i = 0; i < 7; i++) {
        const tx = x + 37 + wrap(t * 4.39 + i * 0.369) * 174;
        const ty = y + 14 * sin(t * 16 + i * 7.2);
        line(c, "#ffb178d2", 1.4, tx, ty, tx + 17, ty);
      }
    }
    show(c, quarrel(kit), x - 1, y - 28);
    halo(kit, c, x + 16, y, 46, "#ff3a20", 0.36 + 0.39 * tell);
    barbs(kit, c, a, o, x + 19, y, 17);
  }
  function pursuit(kit, c, a, o, front) {
    if (o.done || !o.tell) return;
    const { x, y, tell, target } = o;
    if (front) return barbs(kit, c, a, o, x, y, 45);
    halo(kit, c, x, y, 96, "#e93146", 0.37 * tell, 67);
    const alpha = c.globalAlpha;
    c.globalAlpha = alpha * tell;
    const axis = wash(c, x, y, x + 170, y, "#f5494f", "#f45b6010");
    for (const s of [-1, 1]) line(c, axis, 3, x + 6, y + s * 21, x + 62, y + s * 31, x + 157, y + s * 27);
    if (x > 411) {
      line(c, "#571820de", 4, x - 46, y, 334, target);
      line(c, "#ff8b79", 1.56, x - 46, y, 334, target);
      poly(c, "#ffc1a2", 325, target, 344, target - 6, 339, target, 344, target + 6);
    }
    c.globalAlpha = alpha;
  }

  function wake(kit, c, a) {
    const b = a.bird,
      t = a.time;
    const speed = abs(b.vy) / 501,
      dive = b.attack < 0 ? 0 : sin(PI * b.attack);
    const dx = (kit.low ? 113 : 173) + 99 * dive + 19 * speed;
    c.save();
    c.translate(b.x, b.y);
    const drift = wash(c, -dx, 0, 0, 0, "#bfedff00", "#d5f1ff46", "#edfaffcf");
    // The wake follows angular lag. A quick check from dive to climb
    // leaves a curved tail, independent of frame rate and seek order.
    const glide = sin(b.tilt),
      slope = b.vy / 501;
    const turn = clamp(0.5 + slope - 1.55 * glide) - 0.5;
    const y = dx * (turn * 0.6 - glide * 0.82);
    const n = kit.low ? 2 : 5;
    for (let i = 0; i < n; i++) {
      const v = (i / (n - 1) - 0.5) * 4;
      const curl = 14 * sin(t * 5 + i * 0.73);
      c.beginPath();
      c.moveTo(-dx, y + v * 17 + curl);
      c.bezierCurveTo(
        -dx * 0.68,
        y + v * 13,
        -dx * 0.41,
        -0.4 * glide * dx + v * 6,
        -14,
        v * 6 + sin(t * 8 + i) * 4 - 12 * glide
      );
      c.lineWidth = 1.28 + 1.56 * dive;
      c.strokeStyle = drift;
      c.stroke();
    }
    if (b.active || dive > 0.05) halo(kit, c, -25, 0, 133, jade, dive * 0.32, 39);
    if (kit.zone === 2) {
      // Let pale feathers read against the moon and its bright reflection.
      const shade = c.createRadialGradient(0, 0, 14, 0, 0, 118);
      shade.addColorStop(0, "#06162984");
      shade.addColorStop(0.62, "#0812302d");
      shade.addColorStop(1, "#11183800");
      c.fillStyle = shade;
      c.fillRect(-118, -118, 236, 236);
    }
    c.restore();
  }
  function talons(kit, c, a) {
    const b = a.bird;
    const ready = a.objects.some((o) => o.visible && counter(a, o));
    if (!b.active && !ready && b.inv <= 0) return;
    c.save();
    c.translate(b.x, b.y);
    if (b.inv > 0) {
      c.save();
      c.globalAlpha *= clamp(b.inv * 3);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(0, 0, 77, 55, b.tilt, s * 1.5 - 0.85, s * 1.5 + 0.85);
        c.lineWidth = 1.8;
        c.strokeStyle = "#ffc59cae";
        c.stroke();
      }
      c.restore();
    }
    if (ready || b.active) {
      const active = b.active;
      const f = active ? clamp((b.attack - 0.09) / 0.59) : 0.5;
      const color = active ? jade : gilt;
      const k = active ? 1 : 0.68;
      c.translate(19, 0);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(k, side * k);
        const y = active ? (f - 0.5) * 141 : 21;
        const x = 96 * sqrt(max(0, 1 - (y / 93) ** 2));
        const edge = wash(c, 7, 0, x, y, color + "00", color + "77", "#fffcd8");
        c.beginPath();
        c.moveTo(6, -91);
        c.quadraticCurveTo(x + 22, -82, x, y);
        c.quadraticCurveTo(x + 3, -73, 6, -91);
        c.fillStyle = edge;
        c.fill();
        halo(kit, c, x, y, active ? 33 : 21, color, 0.99);
        c.restore();
      }
    }
    c.restore();
  }
  // Open a pair of gilded wings at the nearer rim on a precise transit.
  // Launch below high gates so the crest stays clear of the upper rail.
  function flourish(kit, c, high, radius, f) {
    const spread = smooth(f / 0.34);
    c.save();
    c.translate(0, (high ? 1 : -1) * (radius + 2));
    const feather = tile(
      kit,
      "gilded",
      109,
      63,
      (g) => {
        g.translate(2, 38);
        for (let i = 0; i < 4; i++) {
          const x = 103 - i * 16,
            y = -34 + i * 14;
          const t = 4 * i - 8;
          g.beginPath();
          g.moveTo(2, t);
          g.quadraticCurveTo(0.62 * x, y + 14, x, y);
          g.quadraticCurveTo(0.8 * x, y + 21, 3, t + 8);
          g.fillStyle = wash(g, 0, 0, x, 0, "#fff8b0", "#ef9228", "#ffe489", "#ffffdf");
          g.strokeStyle = "#77411e";
          g.lineWidth = 1.28;
          g.stroke();
          g.fill();
          g.beginPath();
          g.moveTo(2, t);
          g.quadraticCurveTo(0.62 * x, y + 14, x, y);
          g.strokeStyle = "#fff9c4";
          g.lineWidth = 1.82;
          g.stroke();
        }
      },
      kit.low ? 1 : 1.5
    );
    halo(kit, c, 0, 0, 139, gilt, 0.77, 42);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s * (0.29 + 0.74 * spread), 0.79 + 0.22 * spread);
      c.rotate(-0.45 + spread * 0.6);
      show(c, feather, -2, -38);
      halo(kit, c, 99, -32, 27, gilt, 0.83);
      c.restore();
    }
    seal(c, 0, 0, 12.5, true);
    halo(kit, c, 0, 0, 33, gilt, 0.92);
    c.restore();
  }
  function feathers(kit, c, e, f) {
    const hurt = e.done === "hurt";
    const n = kit.low ? 3 : 7;
    c.save();
    c.globalAlpha *= 1 - smooth((f - 0.57) / 0.43);
    const t = 1 - (1 - f) ** 2;
    for (let i = 0; i < n; i++) {
      const a = e.id * 0.49 + i * 2.4;
      const s = 0.56 + 0.5 * wrap(i * 0.418 + 0.3);
      c.save();
      c.translate(
        t * (104 * cos(a) + (hurt ? -81 : 57)) - 73 * f * f,
        (115 * sin(a) - 57) * t + f * f * 176
      );
      c.rotate(a + f * (i % 2 ? 5 : -4));
      c.scale(s, s * (0.5 + 0.5 * sin(11 * f + a)));
      poly(c, hurt ? "#eed5a3" : "#160f28", -9, 0, -1, -3.1, 7, -3.2, 14, -0.4, 7, 2, 3, 1.4, 5, 3, 0, 3.2);
      poly(c, hurt ? "#98664f" : "#433750", -9, 0, 14, -0.4, 0, 3.2);
      line(c, hurt ? "#ffdea6" : "#b59085", 0.9, -14, 1, -4, 0, 8, -0.2);
      c.restore();
    }
    c.restore();
  }
  function splinters(c, f) {
    // The iron point and the red fletching part at the wooden shaft.
    c.save();
    c.globalAlpha *= 1 - smooth((f - 0.5) * 2);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(62 + 27 * s + (s * 88 - 64) * f, s * 144 * f + 153 * f * f);
      c.rotate(s * f * 5.4);
      line(c, "#25151d", 6, -23, 0, 23, 0);
      line(c, "#c88856", 2.4, -23, -0.7, 23, -0.7);
      if (s > 0) {
        for (const sign of [-1, 1]) {
          poly(c, "#8b1632", -7, 0, 4, 8 * sign, 24, 8 * sign, 18, 0);
          line(c, "#ffb76e", 1.3, -7, 0, 4, 8 * sign, 17, 8 * sign);
        }
      } else {
        poly(c, "#56211c", -34, 0, -10, -8, -16, 0, -10, 8);
        poly(c, "#ffddba", -34, 0, -10, -8, -16, 0);
      }
      c.restore();
    }
    c.restore();
  }
  // Rebuild the impact from the resolved object's observation, never
  // from a previous paint. Input replays can seek straight into a burst,
  // across a four-second checkpoint, or back to the same frame.
  const spans = { ring: 0.58, mail: 0.77, miss: 0.34, block: 0.54, strike: 0.65, hurt: 0.53 };
  function echo(kit, c, a, e, front) {
    const age = a.time - e.when;
    if (!(age >= 0 && age < spans[e.done])) return;
    const f = age / spans[e.done],
      k = 1 - f;
    const mail = e.done === "mail",
      gate = e.done === "ring" || mail;
    const color = gate ? (mail ? gilt : jade) : e.done === "hurt" ? "#ff533c" : "#ffae53";
    const x = e.done === "miss" ? e.x : e.fromX - a.speed * age * (gate ? 1 : 0.28);
    // Keep the brightest bloom behind the models. Airborne debris and
    // a short contact glint occupy the near plane.
    if (!front) {
      if (gate) halo(kit, c, x, e.fromY, 109 + f * 63, color, k * k * 0.51, 83 + f * 42);
      else if (e.done !== "miss") {
        halo(kit, c, x, e.fromY, 127 * k, color, 0.91 * k, 72 * k);
        halo(kit, c, x, e.fromY, 178 * k, color, 0.87 * k, 5);
      }
      return;
    }
    c.save();
    c.translate(x, e.fromY);
    if (e.done === "miss") {
      c.globalAlpha *= k * 0.77;
      for (const s of [-1, 1]) line(c, "#d49a77", 2.5, -11, s * 11, 11, -s * 11);
      c.restore();
      return;
    }
    if (gate) {
      const dx = (mail ? 41 : 34) + f * 29;
      const dy = 83 + f * 42;
      c.globalAlpha *= k ** 1.5;
      oval(c, 0, 0, dx, dy, null, color, 5.9 * k);
      oval(c, 0, 0, dx, dy, null, "#ffffde", 2.1 * k);
      if (e.perfect) flourish(kit, c, e.fromY < 215, dy, f);
      if (mail) {
        const size = 1 - f * 0.17;
        show(c, letter(kit), f * 95 - 38 * size, -41 * size - 125 * f, size);
        if (e.repair) {
          const tx = 3 + f * 95,
            ty = 51 - f * 127;
          halo(kit, c, tx, ty, 31, "#47eb94", 0.85);
          line(c, "#e1ffdf", 4, tx - 9, ty, tx + 9, ty);
          line(c, "#e1ffdf", 4, tx, ty - 9, tx, ty + 9);
        }
      }
    } else {
      if (e.done === "strike" || e.done === "hurt") feathers(kit, c, e, f);
      if (e.done === "block") splinters(c, f);
      halo(kit, c, 0, 0, 55 * k, color, 0.87 * clamp(1 - 4.6 * f));
    }
    const count = kit.low ? 12 : 31;
    const alpha = c.globalAlpha;
    for (let i = 0; i < count; i++) {
      const r = sqrt(f) * (48 + 111 * wrap(i * 0.3461));
      const angle = i * 2.4 + e.id;
      const dx = cos(angle),
        dy = sin(angle);
      const px = dx * (gate ? 35 + r * 0.6 : r);
      const py = dy * (gate ? 79 + r * 0.65 : r) + f * f * (gate ? 33 : 95);
      const len = 2 + k * (i % 3 ? 7 : 18 + 21 * wrap(i * 0.41));
      const w = 0.56 + 1.76 * k;
      const tx = px + dx * len,
        ty = py + dy * len;
      c.globalAlpha = alpha * k;
      poly(
        c,
        i % 3 ? color : "#fff9d6",
        px,
        py,
        tx - dx * 5 + dy * w,
        ty - dy * 5 - dx * w,
        tx,
        ty,
        tx - dx * 5 - dy * w,
        ty - dy * 5 + dx * w
      );
      if (i % 4 === 0 && !kit.low) halo(kit, c, tx, ty, 17, color, 0.77);
    }
    c.restore();
  }

  function paint(kit, c, a, _events = []) {
    c.save();
    c.lineJoin = "round";
    horizon(kit, c, a);
    crags(kit, c, a);
    weather(kit, c, a);
    for (const o of a.objects) {
      if (!o.visible) continue;
      if (o.kind === "ring") hoop(kit, c, a, o, false);
      if (o.kind === "crow") pursuit(kit, c, a, o, false);
    }
    for (const o of a.objects) if (o.done) echo(kit, c, a, o, false);
    wake(kit, c, a);
    for (const o of a.objects) if (o.visible && o.kind === "bolt") bolt(kit, c, a, o);
    c.restore();
  }
  function front(kit, c, a) {
    c.save();
    c.lineJoin = "round";
    foreground(kit, c, a);
    for (const o of a.objects) {
      if (!o.visible) continue;
      if (o.kind === "ring") hoop(kit, c, a, o, true);
      if (o.kind === "crow") pursuit(kit, c, a, o, true);
    }
    talons(kit, c, a);
    for (const o of a.objects) if (o.done) echo(kit, c, a, o, true);
    c.restore();
  }
  return { create, paint, front, dispose };
})();
