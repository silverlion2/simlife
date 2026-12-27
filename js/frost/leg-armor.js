"use strict";
// Foot armour is fitted on a left or a right shoemaker's last. All rows
// below are millimetres in the ankle frame before the height and breadth
// adjustments in physique.js. The outsole supplies the floor contact.
Art.legArmor = (() => {
  const { T, pi, tau } = Art;
  const { sin, cos, abs, min, max } = Math;
  const side = [-1, 1];
  const xyz = ([x, y, z]) => new T.Vector3(x * 0.001, y * 0.001, z * 0.001);
  const inMetres = (pt) => pt.map((x) => x * 0.001);
  const sheet = (f, shade, n, m, fn, normal, fast, wrap = false, reverse = true) =>
    Art.craft.relief(xyz, f, shade, n, m, fn, { normal, fast, wrap, reverse });
  // Rear to front. Distance, half width, height of crown, lateral shift,
  // lower seam, rise of outsole. Narrow both sides under the ankle and
  // carry the shell further forward over the big toe on the inside.
  const last = [
    [-168, 7, -550, 0, -577, 7],
    [-152, 63, -505, 0, -578, 3],
    [-119, 95, -454, 0, -578, 0],
    [-66, 108, -413, 0, -574, 0],
    [-7, 104, -407, -3, -565, 4],
    [46, 109, -423, -4, -566, 5],
    [90, 114, -446, -4, -573, 3],
    [133, 123, -465, -1, -581, 1],
    [177, 129, -478, 1, -584, 0],
    [220, 125, -486, 1, -584, 0],
    [251, 118, -492, -2, -584, 1],
  ];
  const styles = [
    [
      [281, 101, -498, -6, -584, 1],
      [316, 78, -507, -11, -583, 4],
      [352, 47, -518, -15, -581, 5],
      [385, 21, -533, -16, -580, 9],
      [405, 4, -556, -17, -580, 16],
    ],
    [
      [281, 117, -490, -4, -582, 1],
      [319, 109, -495, -7, -580, 3],
      [350, 93, -506, -10, -581, 5],
      [374, 62, -523, -12, -581, 8],
      [381, 6, -547, -13, -581, 14],
    ],
    [
      [281, 115, -494, -6, -583, 1],
      [312, 99, -500, -10, -581, 3],
      [348, 76, -513, -15, -581, 5],
      [373, 45, -527, -18, -581, 8],
      [392, 5, -552, -18, -581, 15],
    ],
  ].map((toe) => last.concat(toe));

  // A curved upper, broad sidewall and almost flat sole. The lower arc
  // remains inside the tread even at its outer corners. The lighter rolled
  // lips use the same cross sections, so they meet the upper at both ends.
  function pattern(p, d) {
    const form = styles[p.skin];
    return (q, angle, extra = 0, tone = 1) => {
      const k = min(14, Math.floor(q)),
        t = q - k;
      const a = form[k],
        b = form[k + 1];
      const get = (j) => a[j] + (b[j] - a[j]) * t;
      const c = cos(angle),
        s = sin(angle),
        facing = max(0, c);
      const bottom = get(4);
      const curve = c >= 0 ? c ** 0.793 : 0;
      const y =
        c >= 0 ? bottom + (get(2) - bottom) * curve : bottom + (-616 + get(5) - bottom) * (-c) ** 0.48;
      const x = d * get(3) + s * (get(1) + extra);
      const rise = get(0);
      const toe = max(0, min(1, (q - 13) * 0.5));
      return [
        x,
        y + c * extra * (1 - toe * 0.63),
        rise + extra * toe + facing * max(0, 1 - abs(q - 8) / 4) * 4,
        tone,
      ];
    };
  }
  // Use a continuous strip all around the boot. Give the heel and the
  // tip their own turn. Two disconnected strips leave open seams exactly
  // where the characteristic silhouette of the shoe is most visible.
  function welt(f, p, d) {
    const form = styles[p.skin];
    function outline(i, height, r, light) {
      const k = i <= 15 ? i : i >= 17 && i <= 32 ? 32 - i : i === 16 ? 15 : 0;
      const [z, w, , x, bottom] = form[k];
      const across = i === 16 || i === 33;
      const lateral = across ? 0 : i <= 15 || i === 34 ? 1 : -1;
      const outside = k === 15 ? 0.53 : k === 14 ? 0.84 : 1;
      const turn =
        k === 15 ? 0.938 : k === 14 ? 0.673 : k === 13 ? 0.278 : k === 0 ? -0.717 : k === 1 ? -0.375 : 0;
      return [
        d * x + lateral * (w + outside * r),
        bottom + height,
        z + turn * r + (across ? (i === 16 ? 5 : -5) : 0),
        light,
      ];
    }
    function strip(paint, levels) {
      const m = levels.length - 1;
      sheet(f, paint, 34, m, (i, j) => outline(i, ...levels[j]), [34, min(3, m)], [17, 2], true, false);
    }
    strip(p.hide, [
      [0.5, 1, 0.443],
      [4, 8, 0.725],
      [-2, 12, 0.993],
      [-16, 10, 0.842],
      [-26, -1, 0.576],
      [-26, -14, 0.52],
    ]);
    strip(p.welt, [
      [5, 5, 0.755],
      [6, 13, 1.279],
      [1, 14, 0.92],
      [-3, 11, 0.661],
    ]);
    if (p.skin === 1)
      strip(p.edge, [
        [1.9, 13, 0.782],
        [0.6, 14.4, 1.12],
        [-1.4, 14, 0.924],
        [-2, 12, 0.838],
      ]);
  }
  function pin(f, p, x, y, z, r = 1) {
    f.rock(p.edge, x * 0.001, y * 0.001, z * 0.001, 0.014 * r, 0.014 * r, 0.014 * r);
    if (p.tier > 1)
      f.rock(p.steel, x * 0.001, (y + 1) * 0.001, (z + 4) * 0.001, 0.007 * r, 0.007 * r, 0.008 * r);
  }
  function lames(f, p, point) {
    const heavy = p.skin === 1,
      wing = p.skin === 2;
    // The outer tip of each overlapping plate lies a little behind its
    // centre. A dark lip stands above the low edge of the next plate.
    const edges = heavy
      ? [4.23, 5.911, 7.474, 9.08]
      : wing
        ? [4.26, 5.602, 6.877, 8.081, 9.261, 10.58]
        : [4.25, 5.681, 7.098, 8.54, 9.99];
    function edge(q, u) {
      const center = 1 - abs(u);
      return q + center * (0.317 + center * (wing ? 0.277 : 0.133));
    }
    for (let j = 1; j < edges.length; j++) {
      const end = edges[j];
      const sample = (u, t, h, tone) => {
        const start = edge(edges[j - 1], u) - 0.09,
          q = start + t * (edge(end, u) - start);
        const flute = max(0, 1 - abs(u) * 5);
        const ridge = flute * (heavy ? 4 : 8);
        const roll = (1 - u * u) * t * t;
        const pt = point(q, u * (1.437 + 0.058 * t), h + ridge, tone * (1 + 0.317 * flute + 0.097 * roll));
        return pt;
      };
      const strip = (paint, rows) => {
        const m = rows.length - 1;
        sheet(f, paint, 12, m, (k, r) => sample((k - 6) / 6, ...rows[r]), [10, min(2, m)], [6, 1]);
      };
      const contrast = j === 1 || (wing && j === 3);
      strip(contrast ? p.panel : j % 2 ? p.sabaton : p.steel, [
        [-0.09, -1, 0.53],
        [0.057, 5, 0.782],
        [0.427, 8, 0.922],
        [0.924, 12, 1.084],
      ]);
      strip(p.edge, [
        [0.9, 11, 0.8],
        [0.966, 13, 1.216],
        [1, 11, 0.914],
      ]);
      strip(p.hide, [
        [1, 11, 0.43],
        [1.01, -1, 0.317],
      ]);
      for (const s of side) {
        const [x, y, z] = sample(s * 0.664, 0.68, 11, 1);
        pin(f, p, x, y, z, heavy ? 1.13 : 0.889);
      }
    }
    return edges.at(-1);
  }
  function toeCap(f, p, d, point, q0) {
    const heavy = p.skin === 1,
      wing = p.skin === 2;
    const arched = (u, t, h, tone = 1) => {
      const start = q0 - 0.34 + (0.381 + 0.121 * wing) * (1 - abs(u));
      const q = start + (15 - start) * t;
      const flute = max(0, 1 - abs(u) * (heavy ? 3 : 5));
      const curl = max(0, 1 - abs(abs(u) - 0.56) * 7);
      const height = (1 - 0.72 * t) * (flute * (heavy ? 4 : 11) + curl * (heavy ? 7 : wing ? 5 : 0));
      return point(q, u * 1.556, h + height, tone * (1 + 0.112 * flute - 0.067 * curl));
    };
    const cap = heavy ? p.steel : p.sabaton;
    sheet(
      f,
      cap,
      16,
      8,
      (i, j) => arched((i - 8) / 8, j / 8, 4 + Math.sin((pi * j) / 8) * 5, j ? 1 : 0.57),
      [12, 6],
      [8, 4],
    );
    // Roll the leading edge down into the welt above the outsole.
    sheet(
      f,
      cap,
      16,
      3,
      (k, j) => {
        const u = (k - 8) / 8;
        const [x, y, z] = arched(u, 1, 4);
        const [, , , center, lower] = styles[p.skin][15];
        const w = [0, 0.158, 0.741, 1][j];
        const crown = cos((u * pi) / 2);
        return [
          x + w * (x - d * center) * 0.184,
          y + (lower - y - 5) * w,
          z + [0, 4, 5, 1][j] * (0.644 + 0.356 * crown),
          [1, 1.071, 0.853, 0.517][j],
        ];
      },
      [12, 2],
      [8, 1],
    );
    // The centre ridge runs down over the leading edge of the last.
    const stripe = (paint, width, t0, t1, h) => {
      const length = 6;
      sheet(
        f,
        paint,
        4,
        length,
        (k, j) => {
          const t = t0 + ((t1 - t0) * j) / length;
          const u = (k - 2) * width * 0.5 * (0.71 + 0.35 * t);
          return arched(u, t, h + 5 * sin(t * pi) + (k === 2 ? 2 : 0), k === 2 ? 1.2 : 0.9);
        },
        [4, 4],
        [2, 3],
      );
    };
    stripe(p.edge, heavy ? 0.095 : wing ? 0.127 : 0.168, 0.12, 0.996, 6);
    for (const s of side) {
      const arc = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const u = s * (heavy ? 0.629 - 0.186 * t : 0.629 - 0.314 * t);
        const v = arched(u, t, 5 + 5 * sin(pi * t));
        arc.push([...v.slice(0, 3), j === 0 || j === 8 ? 1.4 : heavy ? 2.1 : 3.25].map((n) => n * 0.001));
      }
      f.sweep(wing ? p.edge : p.welt, arc, 5);
      for (let j = 0; j < p.tier; j++) {
        const [x, y, z] = arched(s * (0.861 - 0.052 * j), 0.219 + 0.178 * j, 10);
        pin(f, p, x, y, z, 0.756);
      }
    }
    if (heavy) {
      const trim = [
        [0.42, 7, 0.87],
        [0.44, 12, 1.145],
        [0.492, 11, 1],
        [0.51, 6, 0.717],
      ];
      sheet(f, p.edge, 16, 3, (k, j) => arched((k - 8) / 8, ...trim[j]), [12, 3], [8, 1]);
    }
  }
  function heel(f, p, point) {
    // Counter over the heel cup, with a rolled strip that follows the
    // highest point of the arch at the ankle. The bottom tucks into the welt.
    sheet(
      f,
      p.steel,
      16,
      6,
      (i, j) => {
        const u = i / 8 - 1,
          v = j / 6;
        const retreat = max(0, 1 - abs(u) * 1.34);
        return point(0.73 + v * (3.85 - retreat), 1.501 * u, 5 + sin(v * pi) * 4, 0.79 + 0.22 * sin(v * pi));
      },
      [12, 4],
      [8, 3],
    );
    for (const s of side) {
      const border = [];
      for (let j = 0; j <= 6; j++) {
        const q = 0.77 + (3.797 * j) / 6;
        border.push(inMetres([...point(q, s * 1.207, j === 0 ? 5 : 9).slice(0, 3), 4]));
      }
      f.sweep(p.edge, border, 5);
      const [x, y, z] = point(3.814, s * 1.386, 9);
      pin(f, p, x, y, z, 1.32);
    }
  }
  // Swept steel pinions nest behind the outer ankle. Each feather has
  // its own folded vane and midrib with a recessed, dark reverse face.
  function wings(f, p, d) {
    const pivot = [d * 122, -501, -11];
    for (let l = 0; l < 4; l++) {
      const tip = [d * (160 + l * 19), -248 - l * 54, -192 - l * 19];
      const line = (t, u) => {
        const s = sin(pi * t);
        const w = (6 * (1 - t) + 0.981 + 24 * s ** 0.85) * u;
        const keel = max(0, 1 - abs(u) * 2.9);
        return [
          pivot[0] + d * (17 * s + keel * (4 + 5 * s)) + (tip[0] - pivot[0]) * t,
          pivot[1] + (tip[1] - pivot[1]) * t - 12 * s + w * (0.686 + l * 0.131),
          pivot[2] + (tip[2] - pivot[2]) * t - 18 * s + w * (0.822 - l * 0.143),
          0.673 + 0.46 * keel + 0.168 * abs(u) + t * 0.18,
        ];
      };
      const shade = l % 2 ? p.steel : p.sabaton;
      sheet(f, shade, 6, 6, (i, j) => line(j / 6, (i - 3) / 3), [4, 4], [2, 3], false, d > 0);
      const rim = [];
      for (let t = 0; t <= 6; t++) {
        const [x, y, z] = line(t / 6, 0);
        rim.push(inMetres([x + d * 1.2, y, z, t === 6 ? 1 : 3.76]));
      }
      f.sweep(p.edge, rim, 5);
      const back = (u, t) => {
        const [x, y, z] = line(t, u);
        return [x - d * 1.956, y, z, 0.51 + 0.12 * t];
      };
      sheet(f, p.steel, 2, 3, (i, j) => back(i - 1, j / 3), [2, 3], [1, 2], false, d < 0);
    }
    f.rod(p.edge, d * 0.121, -0.495, -0.015, 0.089, 0.048, 0.089, 0, 0, pi / 2);
    f.rod(p.steel, d * 0.143, -0.494, -0.015, 0.074, 0.017, 0.074, 0, 0, pi / 2);
    f.rock(p.inlay, d * 0.151, -0.493, -0.015, 0.034, 0.048, 0.049);
  }
  // Rank and file move in packs. Fold the lower courses, counters
  // and overlapping plates into one continuous skin on the same last.
  // Keep the bearing points at the same height as the articulated boots.
  function march(f, zone, d, t, sole) {
    const skin = 2 - zone,
      model = styles[skin],
      point = pattern({ skin }, d);
    const cap = zone === 0 ? t.skin : t.steel;
    const crown = (q, u, high, tone) => {
      const middle = 1 - abs(u);
      const crease = max(0, 1 - abs(u) * 4);
      const sweep = min(1, q * 0.27, (15 - q) * 0.33);
      const rise = (high + (zone === 2 ? 10 : 4) * crease * sweep) * middle;
      return point(
        q + middle * sweep * 0.417,
        (u * pi) / 2,
        5 + rise,
        tone * (0.79 + 0.22 * middle + crease * 0.14),
      );
    };
    const panel = (paint, rows) => {
      const length = rows.length - 1;
      sheet(
        f,
        paint,
        8,
        length,
        (i, j) => {
          const [q, h, light] = rows[j];
          return crown(q, i / 4 - 1, h, light);
        },
        [6, length],
        [4, length],
      );
    };
    panel(cap, [
      [0, 0, 0.47],
      [1, 4, 0.83],
      [2, 7, 1],
      [3, 5, 0.91],
      [4, -2, 0.528],
    ]);
    const lames = [t.dark, cap, zone === 1 ? t.paint : t.dark];
    for (let i = 0; i < lames.length; i++) {
      const q = 4 + i * 2;
      const start = [q, -2, 0.528],
        crest = [q + 1.736, 12, 1.18];
      panel(lames[i], [start, [q + 1, 6, 0.935], crest]);
      panel(t.band, [crest, [q + 2, -2, 0.528]]);
    }
    const end = [
      [10, -2, 0.528],
      [11, 6, 0.91],
      [12, 9, 1.113],
      [13, 7, 1.02],
      [14, 4, 0.94],
      [15, 0, 0.536],
    ];
    panel(zone === 0 ? t.band : cap, end);
    // A central ice rib or three copper flutes. Interpolate between
    // vertices on the actual cap before turning each edge underneath it.
    if (zone)
      for (const s of zone === 1 ? [-1, 0, 1] : [0]) {
        const forge = zone === 1;
        const width = forge
          ? [0.042, 0.146, 0.162, 0.168, 0.151, 0.092]
          : [0.031, 0.093, 0.333, 0.202, 0.159, 0.037];
        sheet(
          f,
          forge ? t.band : t.trim,
          2,
          5,
          (i, j) => {
            const u = s * 0.5,
              [q, h] = end[j],
              a = crown(q, u, h, 1),
              b = crown(q, u + (i - 1) * 0.5, h, 1);
            const apex = i === 1;
            const k = apex ? 0 : width[j] * 2;
            const lift = (apex ? (forge ? 13 : 21) : -2) * [0.07, 0.76, 1, 1, 0.77, 0.04][j];
            return [
              a[0] + k * (b[0] - a[0]) + sin(u) * lift,
              a[1] + k * (b[1] - a[1]) + cos(u) * lift,
              a[2] + k * (b[2] - a[2]) + lift * j * 0.075,
              apex ? 1.23 : 0.381,
            ];
          },
          [2, 5],
          [2, 3],
        );
      }
    // The sides meet along the underside. Stations are shared with
    // the skin, and the tread is level at the four bearing positions.
    function edge(i, q) {
      const s = i < 3 ? 1 : -1,
        k = s > 0 ? i : 5 - i;
      const [z, w, , x, y, rise] = model[q];
      return [
        d * x + s * (w + [5, 9, -2][k]),
        k === 2 ? -616 + rise : y - 10 * k,
        z + 5 * max(0, (q - 13) * 0.5),
        [1.165, 0.822, 0.625][k],
      ];
    }
    sheet(f, sole, 3, 15, (i, j) => edge(i + 1, j), [3, 15], [3, 15]);
    for (const k of [0, 4]) sheet(f, t.band, 1, 15, (i, j) => edge(i + k, j), [1, 15], [1, 15]);
    for (const q of [0, 15]) {
      const rim = Array.from({ length: 9 }, (_, j) => crown(q, j / 4 - 1, 0, 1));
      for (let j = 1; j < 5; j++) rim.push(edge(j, q));
      const [z, , , x, y] = model[q];
      const centre = [d * x, y, z + (q ? 8 : -3)];
      for (let i = 0; i < rim.length; i++) {
        const tri = [centre, rim[i], rim[(i + 1) % rim.length]].map((p) => inMetres(p.slice(0, 3)));
        f.face(i < 8 ? cap : sole, q ? tri.reverse() : tri);
      }
    }
    // One bevel per plate end, seated on the outer surface of the boot.
    for (const q of [5.28, 7.28, 9.28]) {
      const [x, y, z] = crown(q, d * 0.686, 9, 1);
      f.rock(t.border, x * 0.001, y * 0.001, z * 0.001, 0.016, 0.018, 0.018);
    }
  }
  function forge(f, p, d) {
    const point = pattern(p, d);
    sheet(
      f,
      p.hide,
      20,
      15,
      (i, j) => {
        const a = (i * tau) / 20 - pi;
        return point(j, a, 0, 0.56 + 0.275 * max(0, cos(a)));
      },
      [16, 12],
      [10, 10],
      true,
    );
    // Close the pattern at both ends rather than leaving an open nose
    // visible when the foot is tipped over in the cobbler's tray.
    for (const j of [0, 15]) {
      const outline = Array.from({ length: 20 }, (_, i) =>
        inMetres(point(j, (i * tau) / 20 - pi).slice(0, 3)),
      );
      const [x, y, z] = point(j, pi / 2);
      const axis = inMetres([x - styles[p.skin][j][1], y, z]);
      for (let i = 0; i < 20; i++) {
        const tri = [axis, outline[i], outline[(i + 1) % 20]];
        f.face(p.hide, j ? tri.reverse() : tri);
      }
    }
    welt(f, p, d);
    heel(f, p, point);
    const seam = lames(f, p, point);
    toeCap(f, p, d, point, seam);
    if (p.skin === 2 && !p.knell) wings(f, p, d);
  }
  // Follow the taper of the steel cuff at every buckle, not the radius of
  // a single horizontal ring. The upper strap passes over the low tongue,
  // the second slopes under the ankle towards the counter.
  function ankle(f, p, d) {
    const rings = [
      [-531, 93, 0.52],
      [-517, 114, 0.7],
      [-498, 115, 0.79],
      [-425, 109, 0.87],
      [-347, 102, 0.942],
      [-315, 116, 1.012],
      [-283, 125, 1.08],
      [-246, 118, 0.96],
      [-241, 109, 0.837],
      [-244, 99, 0.423],
      [-278, 91, 0.26],
      [-326, 83, 0.21],
    ];
    const radius = (y) => {
      for (let k = 1; k < 8; k++) {
        const [from, a] = rings[k - 1],
          [to, b] = rings[k];
        if (y <= to) return a + ((b - a) * (y - from)) / (to - from);
      }
      return 118;
    };
    const trace = (a, y, r, tone) => [r * sin(a), y, 8 + 1.051 * r * cos(a), tone];
    sheet(
      f,
      p.steel,
      20,
      rings.length - 1,
      (k, j) => {
        const [y, r, tone] = rings[j];
        return trace((k * tau) / 20, y, r, tone);
      },
      [16, 9],
      [10, 7],
      true,
      false,
    );
    // A turned lining closes the gap between the boot and the calf.
    f.rod(0x141318, 0, -0.286, 0.009, 0.185, 0.008, 0.195);
    const band = (paint, profile) => {
      sheet(
        f,
        paint,
        20,
        profile.length - 1,
        (k, j) => {
          const [y, r, tone] = profile[j];
          return trace((k * tau) / 20, y, r, tone);
        },
        [16, profile.length - 1],
        [10, min(2, profile.length - 1)],
        true,
        false,
      );
    };
    band(p.panel, [
      [-331, 108, 0.44],
      [-321, 117, 0.68],
      [-273, 131, 1],
      [-258, 128, 0.946],
      [-255, 118, 0.57],
    ]);
    for (const [y, r] of [
      [-325, 117],
      [-259, 127],
    ]) {
      band(p.edge, [
        [y - 6, r - 4, 0.62],
        [y - 4, r + 7, 1],
        [y + 2, r + 8, 1.235],
        [y + 6, r + 5, 0.92],
        [y + 6.4, r - 6, 0.52],
      ]);
    }
    // The embossed facing meets the lower catch near the outer ankle.
    for (let lane = 0; lane < 2; lane++) {
      const at = (a, dy, q, tone) => {
        const y = -376 - 57 * lane + (lane ? -13 : 14) * cos(a - d * 0.34) + dy;
        return trace(a, y, radius(y) + q, tone);
      };
      const leather = [
        [-15, -1, 0.422],
        [-14, 7, 0.659],
        [-11, 8, 1.128],
        [10, 8, 0.936],
        [14, 7, 1.111],
        [15, -1, 0.442],
      ];
      sheet(f, p.hide, 20, 5, (k, j) => at((k * tau) / 20, ...leather[j]), [16, 4], [10, 3], true, false);
      const center = d * (1.141 + 0.188 * lane);
      const locate = (r, h = 0, w = 12) => at(center + r * d, h, w, 1).slice(0, 3);
      const clasp = [
        [-0.22, -9],
        [-0.18, -17],
        [0.15, -17],
        [0.19, -10],
        [0.19, 11],
        [0.15, 18],
        [-0.18, 17],
        [-0.22, 9],
        [-0.22, -9],
      ].map(([r, y]) => inMetres([...locate(r, y), 4.1]));
      f.sweep(p.edge, clasp, 6);
      f.beam(p.edge, inMetres(locate(-0.215, 0, 14)), inMetres(locate(0.129, 0, 11)), 0.006, 0.005);
      for (let j = 1; j <= 3; j++) {
        const [x, y, z] = locate(0.214 + j * 0.176, 0, 7);
        f.rock(j === 1 ? p.edge : p.welt, x * 0.001, y * 0.001, z * 0.001, 0.009, 0.009, 0.009);
      }
    }
    if (!p.soul && !p.hallmark) Art.craft.brooch(f, p.edge, p.gem, 0, -0.286, 0.151, 0.035);
    // With a large seal at the front the coloured stones sit on the sides.
    else
      for (const side of [-1, 1]) {
        f.rod(p.edge, side * 0.131, -0.289, 0.008, 0.046, 0.009, 0.046, 0, 0, pi / 2);
        f.rock(p.inlay, side * 0.137, -0.289, 0.008, 0.015, 0.035, 0.035);
      }
  }
  // A fan is bolted into the outer hinge. The short grey vanes and the
  // longer enamelled award use the same connection. Sweep aft to leave
  // room for the other knee during a crossing step.
  function pinions(f, p, d, award) {
    const { c, deep, edge, gem } = award || { c: p.panel, deep: p.steel, edge: p.edge, gem: p.gem };
    const span = award ? 1 : 0.788;
    const leaves = award ? 5 : 4;
    for (let k = 0; k < leaves; k++) {
      const r = k / (leaves - 1);
      const start = [d * (104 + r * 11), -51 - r * 114, 87 + r * 15];
      const tip = [d * (231 + 68 * r), 167 - r * 282, -165 - 32 * r];
      const relief = (u, t, back) => {
        const ridge = max(0, 1 - abs(u) * 2);
        const arch = sin(pi * t);
        const width = (1 - t) * 10 + 31 * arch + 1.081;
        const v = width * u;
        const shift = t * span;
        const x = start[0] + (tip[0] - start[0]) * shift;
        const y = start[1] + (tip[1] - start[1]) * shift;
        const z = start[2] + (tip[2] - start[2]) * shift;
        return [
          x + d * (31 * arch + 0.191 * v + (back ? -4 : ridge * (15 + 7 * arch))),
          y + v - 14 * arch,
          z + v * (0.704 - r * 0.498) + 18 * arch,
          back ? 0.316 + 0.349 * ridge : 0.72 + 0.337 * ridge + 0.117 * abs(u),
        ];
      };
      sheet(
        f,
        k % 2 ? c : deep,
        8,
        6,
        (i, j) => relief((i - 4) / 4, j / 6, false),
        [6, 4],
        [4, 3],
        false,
        d > 0,
      );
      sheet(f, deep, 2, 6, (i, j) => relief(i - 1, j / 6, true), [2, 4], [2, 3], false, d < 0);
      for (const edgeSide of side) {
        sheet(f, edge, 1, 6, (i, j) => relief(edgeSide, j / 6, !!i), null, null, false, d === edgeSide);
      }
      const tipRow = [];
      for (let j = 0; j < 7; j++) {
        const [x, y, z] = relief(0, j / 6, false);
        tipRow.push(inMetres([x + d * 2, y, z, 5.114 - 0.651 * j]));
      }
      f.sweep(edge, tipRow, 5);
    }
    const enamel = award ? Art.lit(gem) : p.inlay;
    f.sweep(
      deep,
      [
        [d * 0.092, -0.197, 0.099, 0.024],
        [d * 0.137, -0.117, 0.097, 0.032],
        [d * 0.142, -0.057, 0.074, 0.048],
        [d * 0.141, -0.01, 0.052, 0.04],
        [d * 0.118, 0.024, 0.044, 0.027],
      ],
      9,
    );
    f.rod(edge, 0.15 * d, -0.043, 0.074, 0.119, 0.026, 0.119, 0, 0, pi / 2);
    f.rod(c, 0.166 * d, -0.043, 0.074, 0.094, 0.018, 0.094, 0, 0, pi / 2);
    f.rock(enamel, d * 0.175, -0.043, 0.074, 0.035, 0.064, 0.061);
  }
  // Ivory teeth sit in three separate bezels. The root is broad and
  // dark, then the point turns back towards the shin. Keep the tip of
  // even the long fang above the strap crossing the top of the boot.
  function fangs(f, p) {
    const ivory = Art.alloy(p.field ? 0xc2b297 : 0xe1c699);
    for (const k of [-1, 0, 1]) {
      const short = abs(k);
      const x = k * 69;
      const h = -136 + short * 22;
      const z = 175 - short * 14;
      const gum = (u, v, scale = 1, tone = 1) => {
        const t = Math.sign(v) * abs(v) ** 1.22;
        const r = (21.81 - short * 2) * (1 - t * 0.879) * scale;
        return [
          x + k * (16 * sin(pi * t) - 8 * t) + sin(u) * r,
          h - v * (98 - 12 * short) - 3.6 * cos(u),
          z + 19 * sin(pi * v) - 27 * t + cos(u) * r * 0.914,
          tone,
        ];
      };
      sheet(
        f,
        ivory,
        12,
        7,
        (i, j) => {
          const shade = 0.649 + 0.37 * min(1, j * 0.357) + 0.078 * cos(i * pi * 0.667);
          return gum((i * tau) / 12, j / 7, 1, shade);
        },
        [8, 5],
        [6, 4],
        true,
        true,
      );
      sheet(
        f,
        p.edge,
        12,
        4,
        (i, j) => {
          const q = [
            [-0.039, 1.37, 0.694],
            [0.024, 1.39, 1.112],
            [0.124, 1.343, 0.786],
            [0.146, 1.148, 0.918],
            [0.148, 0.94, 0.64],
          ][j];
          return gum((i * tau) / 12, ...q);
        },
        [8, 3],
        [6, 2],
        true,
        true,
      );
      f.rock(p.panel, x * 0.001, (h + 6) * 0.001, (z - 4) * 0.001, 0.071, 0.064, 0.073);
      f.rock(p.edge, x * 0.001, (h + 10) * 0.001, (z + 28) * 0.001, 0.026, 0.017, 0.017);
      f.rock(p.inlay, x * 0.001, (h + 10) * 0.001, (z + 34) * 0.001, 0.017, 0.011, 0.009);
    }
  }
  function guard(f, p, d) {
    // A central flute spanning the calf and lower edge of the poleyn.
    const band = [
      [-364, 4, 105, 0.611],
      [-322, 24, 122, 0.839],
      [-251, 42, 139, 1.008],
      [-186, 66, 158, 1.101],
      [-141, 73, 174, 0.897],
      [-113, 77, 194, 1.061],
      [-84, 68, 211, 1],
    ];
    const sample = (k, u) => {
      const [y, w, z, tint] = band[k],
        t = abs(u);
      const crest = max(0, 1 - t * 4);
      return [w * u, y - 14 * t, z - t * t * w * 0.703 + 6 * crest, tint * (0.94 + 0.37 * crest)];
    };
    sheet(
      f,
      p.skin === 1 || p.tailored ? p.panel : p.steel,
      12,
      band.length - 1,
      (i, j) => sample(j, (i - 6) / 6),
      [8, 6],
      [4, 4],
      false,
      false,
    );
    for (const s of side) {
      const trim = band.map((_, k) => inMetres([...sample(k, s).slice(0, 3), k === 0 ? 2 : 5]));
      f.sweep(p.edge, trim, 5);
      for (let j = 0; j < p.tier; j++) {
        const [x, y, z] = sample(2 + j, 0.711 * s);
        pin(f, p, x, y, z, 1.173);
      }
    }
    if (p.skin === 1) fangs(f, p);
    else if (p.skin === 2) {
      if (!p.honor) pinions(f, p, d);
      if (!p.soul && !p.hallmark) Art.craft.brooch(f, p.edge, p.gem, 0, -0.036, 0.231, 0.064);
    } else {
      const ridge = band.map((_, k) => inMetres([...sample(k, 0).slice(0, 3), k < 2 ? 4 : 6]));
      f.sweep(p.tailored ? Art.lit(p.gem) : p.edge, ridge, 5);
    }
  }
  return { forge, march, ankle, guard, pinions };
})();
