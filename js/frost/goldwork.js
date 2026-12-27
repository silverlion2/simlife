"use strict";
// Embossed relief for the lion harness. Dimensions in the engraver's
// local millimetres, centred on the sternum before the suit is fitted.
// The field view, the chest in a case and close-ups share the metalwork.
Art.goldwork = (() => {
  const { T, tau } = Art;
  const both = [-1, 1];
  const { min, max, abs, cos, sin, pow } = Math;
  const xyz = ([x, y, z]) => new T.Vector3(x * 0.001, 1.541 + y * 0.001, z * 0.001);
  // A cubic through each drawn row. Keep control points at even
  // samples so the simpler drawing has the original lid and lip edges.
  function curve(p, t) {
    const last = p.length - 1;
    const i = max(0, min(last - 1, Math.floor(t)));
    const s = t - i;
    const a = p[max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[min(last, i + 2)];
    return b.map((value, k) => {
      const l = (c[k] - a[k]) * 0.5,
        r = (d[k] - value) * 0.5,
        q = c[k] - value;
      return value + s * (l + s * (3 * q - 2 * l - r + s * (l + r - 2 * q)));
    });
  }
  // Author indexed patches inside the existing polished material. The
  // normals at a rolled rim must agree at the azimuth seam. Give every
  // patch its own tone for the oxidised hollows beneath the brow and fur.
  function plate(
    f,
    paint,
    cols,
    rows,
    sample,
    { normal, fast, wrap = false, reverse = false, cap = false } = {},
  ) {
    const count = (cols + 1) * (rows + 1);
    const points = new Array(count),
      tones = new Array(count);
    const at = (j, i) => j * (cols + 1) + i;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const v = sample(i, j);
        points[at(j, i)] = xyz(v);
        tones[at(j, i)] = max(0.055, v[3] ?? 1);
      }
    const bucket = f.start(paint),
      base = bucket.p.length / 3;
    Art.contours.relief(bucket, base, cols, rows, normal, fast);
    const triangle = reverse
      ? (i, j, k) => bucket.idx.push(base + i, base + k, base + j)
      : (i, j, k) => bucket.idx.push(base + i, base + j, base + k);
    const tangent = new T.Vector3(),
      normalV = new T.Vector3();
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const index = at(j, i);
        const left = i ? i - 1 : wrap ? cols - 1 : 0;
        const right = i < cols ? i + 1 : wrap ? 1 : cols;
        tangent.subVectors(points[at(j, right)], points[at(j, left)]);
        normalV.subVectors(points[at(min(rows, j + 1), i)], points[at(max(0, j - 1), i)]);
        tangent.cross(normalV).normalize();
        if (reverse) tangent.negate();
        f.vertex(bucket, points[index], tangent, i / cols, j / rows, tones[index]);
        if (i && j) {
          triangle(index - cols - 2, index - cols - 1, index);
          triangle(index - cols - 2, index, index - 1);
        }
      }
    if (cap) for (let i = 1; i < cols - 1; i++) triangle(at(rows, 0), at(rows, i), at(rows, i + 1));
  }
  // A rim proceeds inward from its buried edges in concentric rings.
  function rim(f, paint, n, profiles, map, fast, options) {
    const last = profiles.length - 1;
    const normal = [max(6, Math.floor(n * 0.75)), last];
    plate(
      f,
      paint,
      n,
      last,
      (i, j) => {
        const a = (tau * i) / n;
        const [x, y, z, shade] = profiles[j];
        return [...map(x * cos(a), y * sin(a), z, a), shade];
      },
      { wrap: true, cap: true, fast, normal, ...options },
    );
  }
  // A lock is a ragged double ridge with a cut shadow between flutes.
  // Width follows the tangent in the breastplate's plane. The last
  // value in a row is the roll onto the underlying curve of the chest.
  const grooves = [
    [-1, -1, 0.172],
    [-0.897, -0.434, 0.391],
    [-0.68, -0.129, 0.847],
    [-0.51, -0.263, 0.218],
    [-0.147, -0.132, 0.584],
    [0.18, 0.038, 1.164],
    [0.431, -0.085, 0.721],
    [0.886, -0.615, 0.267],
    [1, -1, 0.16],
  ];
  function lock(f, paint, d, path, weight = 1, small = false) {
    const last = path.length - 1,
      rows = last * 2;
    const cuts = [];
    for (let j = 0; j <= rows; j++) {
      const k = j * 0.5;
      const [x, y, z, w, h, roll] = curve(path, k);
      const before = curve(path, max(0, k - 0.03)),
        after = curve(path, min(last, k + 0.03));
      const a = Math.atan2(after[1] - before[1], after[0] - before[0]);
      const scale = j === 0 ? 0.39 : j === rows ? 0.65 : 1;
      cuts.push(
        grooves.map(([u, v, t]) => [
          d * (x + sin(a) * u * w),
          y - cos(a) * u * w,
          z + v * h + u * roll,
          t * weight * scale,
        ]),
      );
    }
    plate(f, paint, 8, rows, (i, j) => cuts[j][i], {
      reverse: d < 0,
      normal: [small ? 4 : 6, rows],
      fast: small ? null : [4, last],
    });
  }
  const tresses = [
    [
      [57, 82, 309, 26, 43, -4],
      [107, 124, 338, 40, 49, -17],
      [164, 146, 304, 33, 64, -17],
      [201, 144, 249, 28, 44, -22],
      [262, 165, 152, 1, 11, 0],
    ],
    [
      [89, 67, 300, 39, 46, -21],
      [161, 93, 339, 35, 63, -14],
      [223, 108, 263, 39, 51, -15],
      [268, 101, 218, 25, 44, -20],
      [305, 127, 143, 1, 9, 0],
    ],
    [
      [122, 46, 292, 33, 35, -13],
      [164, 60, 341, 45, 66, 4],
      [227, 54, 286, 40, 76, 12],
      [284, 33, 225, 32, 53, -9],
      [312, 62, 126, 1, 8, 0],
    ],
    [
      [119, 15, 272, 42, 43, -11],
      [174, 22, 333, 46, 65, 18],
      [226, 8, 304, 32, 79, 15],
      [255, -24, 264, 36, 63, 20],
      [304, -30, 153, 1, 9, 0],
    ],
    [
      [109, -11, 288, 32, 36, 9],
      [165, -13, 333, 46, 56, 15],
      [206, -43, 298, 42, 66, 23],
      [234, -86, 252, 27, 62, 22],
      [284, -105, 146, 2, 9, 0],
    ],
    [
      [86, -26, 293, 32, 46, 5],
      [141, -45, 336, 46, 76, 24],
      [179, -98, 293, 41, 61, 16],
      [192, -141, 261, 24, 64, 13],
      [226, -173, 162, 1, 9, 0],
    ],
    [
      [58, -47, 305, 29, 48, 6],
      [104, -75, 344, 38, 65, 16],
      [131, -129, 309, 33, 62, 11],
      [134, -171, 287, 24, 59, 8],
      [162, -207, 203, 1, 13, 0],
    ],
    [
      [36, -79, 298, 21, 45, 3],
      [78, -107, 353, 33, 51, 11],
      [86, -158, 322, 28, 53, 8],
      [75, -185, 306, 17, 41, 3],
      [83, -219, 268, 1, 13, 0],
    ],
  ];
  const curls = [
    [
      [4, 83, 376, 19, 27, -4],
      [32, 110, 368, 22, 26, -9],
      [73, 126, 357, 17, 35, -7],
      [118, 121, 331, 1, 12, 0],
    ],
    [
      [48, 95, 355, 17, 29, 2],
      [87, 116, 349, 18, 31, -7],
      [99, 145, 314, 17, 31, -11],
      [145, 157, 276, 1, 10, 0],
    ],
    [
      [103, 38, 335, 26, 44, -3],
      [132, 47, 367, 27, 29, 8],
      [142, 76, 361, 15, 35, 1],
      [179, 99, 324, 2, 13, 0],
    ],
    [
      [106, 27, 338, 21, 42, -4],
      [139, 26, 368, 26, 28, 5],
      [173, 29, 355, 24, 54, 0],
      [194, 53, 334, 22, 39, 2],
      [234, 61, 279, 1, 18, 0],
    ],
    [
      [94, 12, 349, 16, 42, -13],
      [122, 0, 375, 21, 31, 7],
      [150, -15, 365, 24, 36, 10],
      [193, -15, 340, 18, 34, 5],
      [224, -2, 288, 2, 17, 0],
    ],
    [
      [100, 0, 351, 12, 27, -5],
      [126, -18, 378, 21, 34, 6],
      [155, -26, 359, 23, 37, 12],
      [164, -58, 347, 19, 38, 7],
      [200, -78, 298, 2, 14, 0],
    ],
    [
      [87, -21, 356, 17, 40, -4],
      [107, -38, 386, 19, 36, 8],
      [131, -53, 356, 23, 36, 8],
      [135, -92, 344, 21, 37, 11],
      [158, -134, 280, 1, 13, 0],
    ],
    [
      [70, -35, 348, 24, 30, -11],
      [80, -59, 376, 17, 32, 8],
      [111, -82, 366, 22, 34, 5],
      [99, -123, 354, 19, 33, 8],
      [114, -173, 295, 1, 16, 0],
    ],
    [
      [64, -64, 338, 18, 46, -5],
      [67, -87, 365, 15, 34, 0],
      [84, -114, 368, 14, 36, 6],
      [72, -154, 348, 18, 38, 8],
      [58, -188, 299, 1, 13, 0],
    ],
    [
      [21, -102, 342, 21, 31, -4],
      [38, -119, 373, 24, 25, 11],
      [42, -147, 356, 21, 55, 9],
      [27, -178, 314, 2, 18, 1],
    ],
  ];
  function mane(f, p) {
    for (const d of both) {
      tresses.forEach((path, i) => lock(f, p.edge, d, path, i % 2 ? 0.263 : 0.412));
      curls.forEach((path, j) => lock(f, p.edge, d, path, j % 3 === 0 ? 0.734 : 0.612, true));
    }
  }
  // From the join of the lower jaw up to the crest. The eye sits in
  // a deep notch, under the fold between rows six and seven. Mirroring
  // the section before interpolation keeps the bridge seamless.
  const sections = [
    [
      [0, -124, 301, 0.18],
      [14, -122, 303, 0.2],
      [41, -121, 302, 0.26],
      [57, -116, 296, 0.21],
      [74, -110, 291, 0.15],
      [83, -101, 284, 0.21],
      [91, -90, 268, 0.26],
      [96, -77, 216, 0.14],
    ],
    [
      [0, -84, 338, 0.14],
      [23, -85, 337, 0.16],
      [48, -88, 334, 0.18],
      [68, -83, 338, 0.24],
      [91, -86, 334, 0.32],
      [113, -81, 324, 0.43],
      [125, -66, 298, 0.32],
      [132, -60, 234, 0.18],
    ],
    [
      [0, -60, 361, 0.25],
      [33, -61, 366, 0.22],
      [56, -58, 369, 0.38],
      [75, -66, 362, 0.47],
      [89, -60, 355, 0.44],
      [119, -54, 348, 0.69],
      [138, -44, 323, 0.35],
      [147, -39, 236, 0.16],
    ],
    [
      [0, -34, 402, 0.84],
      [31, -33, 394, 0.8],
      [51, -34, 370, 0.28],
      [67, -34, 373, 0.6],
      [95, -35, 384, 1.14],
      [122, -27, 369, 1.06],
      [141, -18, 343, 0.61],
      [152, -21, 232, 0.21],
    ],
    [
      [0, -10, 396, 1.03],
      [26, -8, 398, 1.09],
      [46, -12, 370, 0.43],
      [65, -10, 373, 0.86],
      [91, -7, 378, 1.13],
      [117, 1, 370, 0.98],
      [139, 6, 345, 0.54],
      [156, 2, 241, 0.18],
    ],
    [
      [0, 15, 389, 0.74],
      [27, 10, 395, 1.04],
      [43, 3, 365, 0.24],
      [67, 3, 353, 0.12],
      [93, 10, 358, 0.19],
      [112, 20, 365, 0.71],
      [137, 28, 347, 0.66],
      [153, 25, 243, 0.17],
    ],
    [
      [0, 33, 382, 0.39],
      [23, 24, 396, 0.68],
      [43, 14, 389, 0.48],
      [66, 21, 382, 0.2],
      [91, 29, 377, 0.28],
      [111, 37, 368, 0.64],
      [133, 42, 353, 0.73],
      [145, 47, 259, 0.2],
    ],
    [
      [0, 51, 387, 0.63],
      [21, 46, 404, 1.12],
      [40, 30, 414, 1.25],
      [70, 38, 408, 1.13],
      [101, 52, 395, 1.11],
      [114, 61, 377, 0.94],
      [126, 58, 339, 0.37],
      [133, 62, 272, 0.24],
    ],
    [
      [0, 70, 387, 0.81],
      [25, 62, 399, 1.04],
      [46, 47, 404, 1.03],
      [68, 51, 393, 0.9],
      [93, 67, 379, 0.91],
      [103, 77, 365, 0.77],
      [114, 78, 348, 0.52],
      [126, 79, 286, 0.22],
    ],
    [
      [0, 92, 383, 1.1],
      [19, 83, 384, 0.98],
      [41, 73, 379, 0.72],
      [60, 74, 376, 0.89],
      [81, 85, 367, 0.91],
      [92, 90, 357, 0.68],
      [102, 91, 345, 0.38],
      [118, 96, 284, 0.22],
    ],
    [
      [0, 112, 366, 0.86],
      [17, 107, 366, 0.91],
      [31, 102, 365, 0.85],
      [47, 100, 364, 0.86],
      [64, 103, 356, 0.72],
      [78, 109, 344, 0.52],
      [91, 110, 335, 0.43],
      [104, 111, 277, 0.19],
    ],
    [
      [0, 130, 324, 0.39],
      [12, 129, 321, 0.32],
      [21, 127, 327, 0.35],
      [38, 125, 326, 0.44],
      [53, 124, 321, 0.4],
      [71, 122, 310, 0.38],
      [84, 120, 305, 0.3],
      [91, 119, 254, 0.17],
    ],
    [
      [0, 141, 231, 0.25],
      [9, 141, 231, 0.2],
      [19, 139, 231, 0.21],
      [31, 138, 230, 0.2],
      [42, 137, 229, 0.22],
      [54, 132, 228, 0.2],
      [66, 129, 227, 0.2],
      [75, 126, 227, 0.21],
    ],
  ];
  const mask = sections.map((line) => [
    ...line
      .slice(1)
      .reverse()
      .map(([x, y, z, v]) => [-x, y, z, v]),
    ...line,
  ]);
  const cheeks = Array.from({ length: 29 }, (_, i) => mask.map((line) => curve(line, i * 0.5)));
  function head(f, p) {
    plate(f, { ...p.edge, scale: 0.64 }, 28, 24, (i, j) => curve(cheeks[i], j * 0.5), {
      normal: [22, 20],
      fast: [14, 12],
    });
    for (const d of both) {
      // Thick half-round ears rising out of the mane.
      const ear = [
        [50, 54, 281, 0.19],
        [47, 47, 328, 0.58],
        [41, 41, 350, 1.22],
        [35, 33, 357, 0.9],
        [30, 31, 351, 0.5],
        [22, 22, 331, 0.27],
        [11, 9, 327, 0.22],
      ];
      rim(
        f,
        p.edge,
        16,
        ear,
        (x, y, z) => [d * (111 + x * 0.81 + y * 0.13), 88 + y * 0.86, z - x * 0.33 - 7],
        [8, 4],
        { reverse: d < 0 },
      );
    }
  }
  function lion(f, p) {
    const deep = { ...p.edge, scale: 0.124 };
    head(f, p);
    mane(f, p);
    face(f, p, deep);
  }
  function chase(f, p, deep, d) {
    // The temple and eyelid meet in a sharp, tear-shaped line. These
    // wrinkles are compact enough to omit on a floor drop.
    const brow = [
      [
        [9, 60, 372, 5, 22, 2],
        [27, 40, 404, 8, 12, 0],
        [46, 32, 418, 9, 11, -3],
        [73, 39, 412, 12, 17, -8],
        [101, 54, 395, 11, 19, 1],
        [126, 71, 359, 1, 15, 0],
      ],
      [
        [27, 0, 379, 4, 10, 0],
        [40, -6, 388, 6, 14, 0],
        [64, -8, 381, 7, 12, 4],
        [91, 0, 382, 8, 13, 5],
        [117, 24, 364, 2, 11, 0],
      ],
      [
        [28, 97, 358, 9, 27, -5],
        [48, 83, 384, 14, 17, 1],
        [61, 69, 390, 13, 21, 4],
        [99, 75, 376, 5, 18, 0],
      ],
      [
        [78, -17, 363, 9, 28, 3],
        [94, -11, 387, 8, 15, 2],
        [112, -20, 379, 12, 22, 5],
        [124, -43, 352, 2, 16, 0],
      ],
      [
        [43, -53, 372, 13, 25, -1],
        [78, -44, 396, 14, 24, 0],
        [87, -63, 381, 11, 33, 4],
        [109, -74, 347, 1, 14, 0],
      ],
    ];
    brow.forEach((line, i) => lock(f, p.edge, d, line, i > 1 ? 0.54 : 0.78, true));
    const lid = [
      [31, 6, 398],
      [42, 15, 401],
      [65, 23, 395],
      [88, 29, 384],
      [109, 39, 372],
    ];
    f.sweep(
      deep,
      lid.map(([x, y, z]) => [d * x * 0.001, 1.541 + y * 0.001, z * 0.001, 0.0036]),
      5,
    );
  }
  function face(f, p, deep) {
    const { edge, inlay } = p;
    for (const d of both) {
      const eye = (x, y, z) => [
        d * (68 + x * 0.845),
        11 + y * 0.78 + x * 0.243 + Math.abs(x) * 0.073,
        z - x * 0.31,
      ];
      const cut = { reverse: d < 0 };
      rim(
        f,
        deep,
        16,
        [
          [45, 16, 354, 0.26],
          [40, 14, 381, 0.79],
          [34, 11, 388, 0.31],
          [23, 10, 389, 0.39],
        ],
        eye,
        [8, 3],
        cut,
      );
      rim(
        f,
        { ...inlay, polish: edge.polish },
        16,
        [
          [25, 8, 390, 0.42],
          [18, 7, 394, 1],
          [7, 5, 395, 0.94],
        ],
        eye,
        [8, 1],
        cut,
      );
      rim(
        f,
        deep,
        10,
        [
          [6, 7, 396, 0.5],
          [3, 2, 397, 0.31],
        ],
        eye,
        null,
        cut,
      );
      chase(f, p, deep, d);
    }

    // Lower jaw, dark open mouth and the rolled lower lip. The mouth
    // turns around the cheek on both sides to sit beneath the whiskers.
    rim(
      f,
      edge,
      22,
      [
        [79, 58, 304, 0.19],
        [76, 56, 351, 0.76],
        [60, 51, 381, 1],
        [49, 44, 402, 0.89],
        [46, 38, 406, 0.55],
        [38, 31, 383, 0.28],
      ],
      (x, y, z) => [x, -86 + y, z - 0.003 * x * x],
      [12, 4],
    );
    rim(
      f,
      deep,
      18,
      [
        [64, 41, 373, 0.21],
        [57, 38, 397, 0.28],
        [38, 36, 404, 0.93],
        [27, 32, 403, 0.35],
        [17, 21, 392, 0.2],
      ],
      (x, y, z) => [x, -81 + y, z - 0.0014 * x * x],
      [10, 3],
    );
    for (const d of both) {
      const cut = { reverse: d < 0 };
      const ivory = { ...edge, tint: 0xf1d8a0 };
      function fang(x, y, w, h, z, r) {
        const path = Array.from({ length: 6 }, (_, j) => {
          const t = j / 5;
          return [
            d * (x + r * t * t) * 0.001,
            1.541 + (y + h * t * 0.835) * 0.001,
            (z + sin(Math.PI * t) * 7 - 2 * t) * 0.001,
            (w * (1 - t * t) * (1 - 0.31 * t) + 0.55) * 0.001,
          ];
        });
        f.sweep(ivory, path, 7);
      }
      fang(42, -71, 10, -50, 405, -8);
      fang(26, -117, 7, 20, 403, -2);
      for (let i = 0; i < 3; i++) fang(4 + i * 8, -113 - 2 * i, 4, 7 + 2 * i, 402, 0);
      // Each upper lip rolls out then back underneath the nose.
      const cushion = [
        [59, 38, 358, 0.38],
        [54, 33, 387, 0.63],
        [48, 30, 401, 0.87],
        [42, 26, 413, 1.07],
        [34, 22, 422, 1.16],
        [24, 14, 428, 0.99],
        [11, 6, 431, 0.78],
      ];
      rim(
        f,
        { ...edge, scale: 0.824 },
        18,
        cushion,
        (x, y, z) => [d * (42 + x * 1.11), -55 + y * 0.92 + x * 0.249, z - 0.107 * x - 0.001 * x * x],
        [10, 5],
        cut,
      );
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3 - i; j++) {
          const x = 28 + i * 16 + j * 8,
            y = -61 + i * 3 - j * 7;
          rim(
            f,
            deep,
            6,
            [
              [2.85, 1.93, 423, 0.44],
              [2.11, 1.66, 434, 0.43],
            ],
            (a, b, z) => [d * (x + a), y + b, z - 0.15 * (x - 38) - j * 1.83],
            null,
            cut,
          );
        }
    }
    // Emboss the bridge beyond the muzzle, then sink the nostrils
    // inside the lip of a shield-shaped blackened nose.
    rim(
      f,
      edge,
      18,
      [
        [38, 55, 363, 0.42],
        [36, 45, 394, 0.99],
        [35, 34, 410, 1.17],
        [24, 24, 421, 0.87],
        [11, 17, 423, 0.82],
      ],
      (x, y, z) => [x, -21 + y, z - y * 0.536],
      [10, 4],
    );
    const dark = { ...p.edge, tint: 0x584133 };
    rim(
      f,
      dark,
      18,
      [
        [44, 22, 410, 0.26],
        [45, 23, 429, 0.66],
        [43, 22, 443, 1.04],
        [39, 20, 446, 0.91],
        [22, 13, 448, 0.88],
        [9, 4, 447, 0.69],
      ],
      (x, y, z, a) => [
        x * 1.178,
        -35 + y * 0.81 + pow(abs(cos(a)), 3) * 7 - max(0, -y) * 0.134,
        z - 0.0021 * x * x,
      ],
      [10, 3],
    );
    for (const d of both)
      rim(
        f,
        deep,
        10,
        [
          [14, 7, 442, 0.35],
          [13, 6, 451, 0.63],
          [8, 4, 452, 0.21],
        ],
        (x, y, z) => [d * (25 + x), -36 + y + x * 0.32, z - 0.163 * x],
        [6, 1],
        { reverse: d < 0 },
      );
  }
  // The harbour order crowns the top of the harness. Each yoke is
  // fitted to a different breast, clear of the necklace and of both
  // lateral soul stones. The enamel is laid between two rolled lips.
  const collars = [
    [
      [0, 100, 358],
      [43, 110, 339],
      [93, 124, 303],
      [155, 143, 269],
      [209, 158, 227],
      [265, 175, 181],
    ],
    [
      [0, 77, 405],
      [48, 96, 391],
      [94, 114, 366],
      [154, 138, 331],
      [211, 156, 275],
      [265, 171, 190],
    ],
    [
      [0, 33, 315],
      [52, 55, 305],
      [104, 83, 287],
      [163, 113, 263],
      [209, 145, 234],
      [262, 174, 185],
    ],
  ];
  function harbor(f, p) {
    const metal = (v) => ({ ...v, polish: p.edge.polish });
    const deep = metal(p.honor.deep),
      edge = metal(p.honor.edge),
      enamel = metal(p.honor.c);
    const glass = metal(Art.lit(p.honor.gem));
    const curveSide = collars[p.skin];
    const [x, y, z] = curveSide[0];
    const gem = (x, y, z, w, h, slant = 0) => {
      const paint = (u, v, k) => [x + u, y + v, z + k - slant * u];
      const inset = [
        [w, h, -24, 0.27],
        [w, h, -3, 0.93],
        [w * 0.872, h * 0.905, 1.6, 1.26],
        [w * 0.729, h * 0.747, 1, 0.46],
      ];
      rim(f, edge, 8, inset, paint, [8, 3]);
      rim(
        f,
        glass,
        8,
        [
          [w * 0.732, h * 0.733, 1.7, 0.49],
          [w * 0.298, h * 0.48, 10, 1],
        ],
        paint,
        [8, 1],
      );
    };
    for (const d of both) {
      const sample = (t, dy, dz) => {
        const [x, y, z] = curve(curveSide, t);
        return [d * x, y + dy, z + dz - dy * 0.265];
      };
      const band = (face, u, v, z, h, a, b) =>
        plate(f, face, 10, 1, (i, j) => [...sample(i * 0.5, j ? v : u, j ? h : z), j ? b : a], {
          reverse: d < 0,
          fast: [5, 1],
        });
      band(deep, 0, 0, -51, -4, 0.13, 0.48);
      band(edge, 0, 6, -4, 3, 0.46, 1.214);
      band(edge, 6, 10, 3, 0, 1.17, 0.9);
      band(enamel, 10, 31, 0, 0, 0.594, 1.14);
      band(edge, 31, 35, 0, 2, 0.95, 1.28);
      band(edge, 35, 40, 2, -4, 1.236, 0.86);
      band(deep, 40, 40, -4, -65, 0.69, 0.16);
      // Enamel finials with small pointed leaves protecting the
      // hinge between the centre stone and the collar catches.
      for (let j = 0; j < 2; j++) {
        const t = 1.23 + 1.05 * j;
        const path = [
          sample(t - 0.18, 12, 3),
          sample(t, 32, 7),
          sample(t + 0.152, 54 - 5 * j, 10),
          sample(t + 0.34, 73 - 12 * j, -10),
        ];
        const point = ([x, y, z]) => [x * 0.001, 1.541 + y * 0.001, z * 0.001];
        Art.craft.leaf(f, edge, deep, point(path[0]), point(path[3]), 0.021, edge);
        const p = sample(t + 0.16, 27, 6);
        gem(...p, 11, 16, d * 0.35);
      }
      for (const k of [0.826, 1.885, 2.998, 3.494, 3.991, 4.465]) {
        const pos = xyz(sample(k, 20, 2));
        f.rock(edge, pos.x, pos.y, pos.z, 0.014, 0.013, 0.012);
      }
    }
    gem(x, y + 22, z + 12, 34, 49);
    // Two overlapping side plates leave the moving pendant free. Each
    // rib curves back into the flank well before the armhole.
    for (const d of both)
      for (let j = 0; j < 2; j++) {
        const body = p.skin === 1;
        const path = [
          [65 + j * 27, -309 + j * 69, body ? 291 : 277, 4, 29, 0],
          [127 + j * 16, -278 + j * 70, body ? 271 : 252, 23, 35, -7],
          [201 + j * 7, -239 + j * 74, body ? 234 : 217, 30, 40, -8],
          [261 + j * 9, -196 + j * 78, body ? 184 : 162, 23, 48, -13],
          [281 + j * 16, -131 + j * 76, body ? 116 : 86, 1, 16, -4],
        ];
        lock(f, j ? deep : enamel, d, path, 1);
        f.sweep(
          edge,
          path.map(([x, y, z]) => [x * d * 0.001, 1.541 + y * 0.001, z * 0.001, 0.005]),
          5,
        );
      }
  }
  return { lion, harbor };
})();
