"use strict";
// Twelve painted wind relics. World and wharf share the same bamboo frame,
// bowed silk, silk painting and streaming tails. Coordinates are in metres,
// with the bridle eye at the origin and the painted face towards +Z.
Art.kite = (() => {
  const { T, Form, pi, tau } = Art;
  const { sin, cos, min, max, abs, sqrt, exp, hypot, atan2 } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => max(0, min(1, x));
  const ease = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const wrap = (x) => atan2(sin(x), cos(x));
  const names = Object.freeze([
    "翠羽衔春",
    "玄燕流霞",
    "丹凤朝阳",
    "青鸾照夜",
    "云鹤凌霜",
    "丹顶映雪",
    "锦鲤戏浪",
    "金鳞逐潮",
    "赤龙衔珠",
    "碧龙揽月",
    "金蝶栖穗",
    "紫蝶绕藤",
  ]);
  // Enamel, hem, highlight, inlay and accent. Repeated shapes have a
  // separate palette, painted centrepiece and choice of metallic thread.
  const pigments = [
    ["#168a7b", "#113849", "#61d9b6", "#f6edc3", "#d23b36"],
    ["#25324c", "#17192d", "#506887", "#eb6251", "#ffbb55"],
    ["#e34923", "#691930", "#ffb53c", "#ffed9a", "#14788a"],
    ["#2660b1", "#171c52", "#51d1e1", "#b5ffef", "#dc5994"],
    ["#f3ecd5", "#153451", "#fff8ec", "#779fbc", "#cd3336"],
    ["#bc3132", "#311838", "#fda68a", "#fff2d0", "#ffbf58"],
    ["#e03f27", "#74282f", "#ff9e56", "#fff2d2", "#1597a0"],
    ["#ffb139", "#173556", "#fff48d", "#334d82", "#b73437"],
    ["#dc3928", "#6d2025", "#ff8853", "#ffda75", "#119e91"],
    ["#168f84", "#123753", "#64d7ad", "#f2f1c9", "#e25447"],
    ["#ef9727", "#422339", "#ffdd62", "#fff2b1", "#2e9591"],
    ["#9351ba", "#2e1c52", "#e28ad5", "#fec8ea", "#6ce1c6"],
  ];
  const colors = Object.freeze(pigments.map((row) => parseInt(row[0].slice(1), 16)));
  const ink = "#161524",
    gold = "#efb84b",
    light = "#fff3c0",
    silk = "#fff7df";
  const width = 5.56,
    height = 4.17;
  const both = [-1, 1];
  const seal = (id) => (id === 3 || id === 4 || id === 9 || id === 11 ? "#ffe8ad" : gold);

  function studio(c, id) {
    const [dye, hem, glow, inlay, jewel] = pigments[id],
      foil = seal(id),
      alt = !!(id % 2);
    c.lineCap = c.lineJoin = "round";
    const paths = new Map();
    const path = (d) => {
      if (typeof d !== "string") return d;
      let item = paths.get(d);
      if (!item) {
        item = new Path2D(d);
        paths.set(d, item);
      }
      return item;
    };
    const fill = (d, color) => {
      c.fillStyle = color;
      c.fill(path(d));
    };
    const line = (d, color, w = 0.018) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke(path(d));
    };
    const rim = (d, color, edge = ink, w = 0.034) => {
      const p = path(d);
      fill(p, color);
      line(p, edge, w);
    };
    const round = (x, y, r, color, edge, w = 0.016, v = r, ang = 0) => {
      c.beginPath();
      c.ellipse(x, y, r, v, ang, 0, tau);
      c.fillStyle = color;
      c.fill();
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = w;
        c.stroke();
      }
    };
    const dot = (x, y, r = 0.023, color = foil) => round(x, y, r, color);
    const here = (x, y, a, w, h, fn) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(w, h);
      fn();
      c.restore();
    };
    const pair = (fn) => {
      for (const sign of both) here(0, 0, 0, sign, 1, () => fn(sign));
    };
    const inside = (d, fn) => {
      c.save();
      c.clip(path(d));
      fn();
      c.restore();
    };
    const wash = (x, y, z, w, ...tones) => {
      const g = c.createLinearGradient(x, y, z, w);
      tones.forEach((v, i) => g.addColorStop(i / (tones.length - 1), v));
      return g;
    };
    const panel = (d, color, fn) => {
      const p = path(d);
      fill(p, color);
      if (fn) inside(p, fn);
      line(p, ink, 0.082);
      line(p, foil, 0.045);
      line(p, hem, 0.017);
    };
    const braid = (d, color = foil, w = 0.017) => {
      const p = path(d);
      line(p, ink, w * 2.25);
      line(p, color, w);
    };
    // Brush from base to tip. The two sides of the nib carry different
    // pigment loads, leaving one silk filament exposed as a highlight.
    const leaf = (x, y, s, t, b, color, tip = foil) => {
      const len = hypot(s - x, t - y);
      here(x, y, atan2(t - y, s - x), len, b, () => {
        fill("M0 0Q.29 1.52 1 0Q.31 -.94 0 0Z", color);
        fill("M0 0Q.41 .27 1 0Q.42 -.09 0 0Z", tip);
      });
    };
    const cloud = (x, y, r, angle = 0, color = foil) => {
      here(x, y, angle, r, r, () => {
        const d =
          "M-.9 -.19Q-.39 -.14 -.62 .04C-.76 .26 -.45 .51 -.19 .4C-.09 .88 .75 .76 .57 .19C.95 .35 1.11 -.12 .72 -.14L-.29 -.18Q-.07 -.08 .06 -.09";
        braid(d, color, 0.059);
        line("M.31 .05C.65 .38 .06 .58 .02 .26C-.02 .06 .28 .04 .24 .24", color, 0.047);
        line("M-.71 -.35Q-.2 -.27 .55 -.29", color, 0.035);
      });
    };
    const flower = (x, y, r, n, color, centre = foil, turn = 0) => {
      here(x, y, turn, r, r, () => {
        for (let j = 0; j < n; j++) {
          here(0, 0, (j * tau) / n, 1, 1, () => {
            rim("M0 .09Q-.52 .52 -.25 .88Q-.13 1 .01 .89Q.19 1 .3 .83Q.41 .52 0 .09", color, hem, 0.053);
            line("M0 .24L-.107 .68M.01 .29L.104 .58", centre, 0.032);
          });
        }
        round(0, 0, 0.266, centre, hem, 0.045);
        round(0, 0, 0.123, hem);
      });
    };
    const star = (x, y, r, color = light) => {
      here(x, y, 0, r, r, () => {
        fill("M0 1Q.08 .03 .73 0Q.08 -.061 0 -1Q-.08 -.061 -.73 0Q-.08 .03 0 1Z", color);
      });
    };
    const eye = (x, y, r, accent = glow) => {
      round(x, y, r, light, ink, 0.031);
      round(x + 0.052 * r, y - 0.01 * r, r * 0.758, accent, hem, 0.014);
      round(x + 0.088 * r, y - 0.03 * r, r * 0.562, ink);
      round(x - r * 0.155, y + 0.156 * r, r * 0.207, silk);
    };
    const medallion = (x, y, r, col = dye) => {
      round(x, y, r, ink, foil, 0.031);
      round(x, y, r * 0.797, col, light, 0.014);
      for (let n = 0; n < 24; n++)
        dot(
          x + 0.901 * r * cos((tau * n) / 24),
          y + 0.901 * r * sin((tau * n) / 24),
          r * 0.043,
          n % 2 ? foil : light
        );
    };
    const moon = (x, y, r) => {
      round(x, y, r, light, hem, 0.02);
      round(x + 0.24 * r, y + 0.21 * r, r * 0.838, hem);
      star(x + 0.22 * r, y + 0.13 * r, r * 0.432);
      star(x + 0.52 * r, y - 0.22 * r, r * 0.173);
    };
    const solar = (x, y, r) => {
      for (let j = 0; j < 16; j++) {
        const a = (j * pi) / 8;
        leaf(
          x + r * cos(a) * 0.78,
          y + r * sin(a) * 0.78,
          x + r * 1.31 * cos(a - 0.095),
          y + r * 1.31 * sin(a - 0.095),
          r * 0.125,
          foil,
          light
        );
      }
      round(x, y, r * 0.852, jewel, foil, 0.031);
      round(x, y, r * 0.631, glow, light, 0.014);
      round(x - r * 0.11, y + r * 0.076, r * 0.409, light);
    };
    const wave = (x, y, r, ang = 0, col = foil) => {
      here(x, y, ang, r, r, () => {
        for (let j = 0; j < 3; j++) {
          const s = 1 - 0.16 * j;
          here(0, -0.38 * j, 0, s, s, () => {
            line(
              "M-1 -.21C-.11 -.04 .08 .72 .62 .49Q.16 .48 .39 .29Q.63 .16 .97 .36Q.65 -.08 .21 .087Q-.12 .18 -1 -.21",
              col,
              0.074
            );
          });
        }
      });
    };
    const scales = (x, y, n, m, step, a = 0) => {
      here(x, y, a, step, step, () => {
        const arc = "M0 0Q.5 -.833 1 0";
        for (let j = 0; j < m; j++)
          for (let i = 0; i < n; i++) {
            here(i - (j % 2) * 0.5, -j * 0.418, 0, 1, 1, () => {
              line(arc, hem, 0.135);
              line(arc, foil, 0.059);
              line("M.29 -.17Q.51 -.354 .71 -.17", light, 0.036);
            });
          }
      });
    };
    // A narrow decorative feather, with enamel eye and a swept central vein.
    const quill = (x, y, s, t, r, color, mark = false) => {
      const len = hypot(s - x, t - y);
      const turn = atan2(t - y, s - x);
      here(x, y, turn, len, r, () => {
        const d = "M0 0C.2 1.42 .72 1.13 1 0Q.76 -.82 .14 -.34Q.02 -.26 0 0Z";
        fill(d, ink);
        fill("M.054 0C.24 1.21 .71 .997 .967 0Q.72 -.52 .17 -.24Q.05 -.17 .054 0Z", color);
        fill("M0 0Q.54 .526 .98 .011Q.61 .25 0 0Z", foil);
        for (let j = 0; j < 5; j++) {
          const p = 0.213 + j * 0.085;
          fill(`M${p} .255 l.111 .469 l-.044 -.436Z`, foil);
        }
      });
      if (mark)
        here(x, y, turn, 1, 1, () => {
          round(len * 0.74, r * 0.181, r * 0.759, foil, ink, 0.016, r * 0.48);
          round(len * 0.771, r * 0.159, r * 0.473, hem, null, 0, r * 0.343);
          round(len * 0.793, r * 0.169, r * 0.218, light);
        });
    };
    return {
      id,
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      line,
      rim,
      round,
      dot,
      here,
      pair,
      inside,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      flower,
      star,
      eye,
      medallion,
      moon,
      solar,
      wave,
      scales,
      quill,
    };
  }

  // Swallow, with a forked tail framing a peony and matching buds in the wings.
  function swallow(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      line,
      dot,
      pair,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      flower,
      eye,
      medallion,
      quill,
    } = b;
    pair(() => {
      panel(
        "M.05 -.13Q.47 -.33 1.61 -1.707Q.69 -1.451 .29 -.946Q.05 -.79 -.1 -.91Z",
        wash(0.21, -0.313, 1.19, -1.5, hem, dye, hem),
        () => {
          quill(0.257, -0.6, 1.442, -1.59, 0.147, inlay);
          leaf(0.237, -0.66, 0.972, -1.38, 0.098, glow);
        }
      );
      panel(
        "M.13 .57C1.32 .683 1.72 1.31 2.59 1.47Q2.46 .259 1.869 -.29Q1.4 -.78 .853 -.609Q.44 -.614 .12 -.766Z",
        wash(0.21, 0.29, 2.35, 0.73, hem, dye, glow),
        () => {
          fill("M.17 .39Q1.69 .52 2.53 1.56L2.08 1.92L-.16 1.16Z", inlay);
          braid("M.208 .469Q1.466 .589 2.536 1.461", foil, 0.023);
          fill("M.82 -.388Q1.847 .3 2.58 1.4L2.79 -1.08L.56 -.85Z", hem);
          for (let j = 0; j < 5; j++) {
            quill(
              0.573 + j * 0.08,
              -0.5 + j * 0.06,
              1.334 + j * 0.286,
              -0.585 + j * 0.399,
              0.126 + j * 0.024,
              j % 2 ? dye : glow,
              j > 2
            );
          }
          braid("M.368 -.413Q.775 -.585 1.58 .245Q1.761 .471 1.988 .502", foil, 0.025);
          cloud(1.67, 0.685, 0.291, 0.449);
          flower(1.035, 0.102, 0.346, 6, alt ? jewel : inlay, alt ? inlay : jewel, 0.2);
          for (let j = 0; j < 6; j++) dot(0.567 + j * 0.192, 0.441 + j * j * 0.0059, 0.027, light);
        }
      );
      leaf(0.272, 0.656, 0.705, 0.962, 0.147, foil);
    });
    panel(
      "M0 1.294Q.451 1.18 .344 .709C.503 .213 1.072 -.66 0 -1.063C-1.072 -.66 -.503 .213 -.344 .709Q-.451 1.18 0 1.294Z",
      wash(0, 1.303, 0, -0.927, ink, dye, ink),
      () => {
        pair(() => {
          fill("M0 .702Q.144 .441 .507 .57L.756 1.03Q.211 1.169 0 .864Z", inlay);
          eye(0.131, 0.972, 0.092, jewel);
          leaf(0.17, 0.841, 0.305, 0.621, 0.074, jewel);
          for (let j = 0; j < 4; j++) leaf(0.04, -0.18, 0.57 - j * 0.06, 0.34 - j * 0.124, 0.085, glow);
        });
        medallion(0, -0.217, 0.573, alt ? hem : jewel);
        flower(0, -0.217, 0.446, 8, alt ? inlay : light, foil);
        flower(0, -0.217, 0.247, 5, alt ? jewel : glow, light, 0.28);
      }
    );
    line("M-.165 1.123Q-.025 1.2 .165 1.123", foil, 0.032);
    fill("M0 1.36L.12 1.138L0 1.072L-.12 1.138Z", foil);
  }
  // The phoenix fans carry individual eyespots. A plume curls back above
  // the crown while the longer three tail feathers continue into ribbons.
  function phoenix(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      line,
      rim,
      pair,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      eye,
      medallion,
      moon,
      solar,
      quill,
    } = b;
    pair(() => {
      panel(
        "M.04 .425Q.573 .748 .89 1.121Q1.24 1.58 2.562 1.78Q2.408 1.349 2.123 1.088Q2.252 1.081 2.59 1.229Q2.483 .84 2.159 .621Q2.382 .637 2.602 .724Q2.446 .414 2.077 .173Q2.36 .196 2.477 .253Q2.24 -.142 1.84 -.322Q1.991 -.366 2.164 -.336Q1.793 -.714 1.206 -.668Q.822 -.751 .434 -.534L.013 -.658Z",
        wash(0.18, -0.2, 2.271, 0.831, hem, dye, glow, hem),
        () => {
          fill("M.276 .577Q1.775 .512 2.517 1.755L2.326 2.079L.348 1.72Z", inlay);
          braid("M.076 .454Q1.52 .596 2.141 1.452", foil);
          const feathers = [
            [2.462, 1.703],
            [2.473, 1.123],
            [2.461, 0.636],
            [2.31, 0.159],
            [1.977, -0.426],
            [1.379, -0.635],
          ];
          for (let j = 0; j < 6; j++) {
            const [x, y] = feathers[j];
            quill(
              0.412 + 0.061 * j,
              0.2 - 0.11 * j,
              x,
              y,
              0.26 - j * 0.009,
              j % 2 ? dye : glow,
              j % 2 === 0
            );
          }
          fill(
            "M.25 .754Q.668 .633 1.468 .722Q1.074 .484 1.42 .219Q1.003 -.011 1.273 -.279Q.906 -.403 1.151 -.648L.071 -.617Z",
            hem
          );
          for (let j = 0; j < 3; j++)
            leaf(0.299, 0.122 - j * 0.163, 1.29 - 0.11 * j, 0.528 - 0.41 * j, 0.205, j === 1 ? jewel : dye);
          cloud(0.934, 0.802, 0.243, 0.451);
          braid("M.466 .685Q1.105 1.171 1.804 1.351", foil, 0.026);
        }
      );
      panel(
        "M0 -.129C.551 -.642 1.059 -.611 1.628 -.836Q1.182 -.856 .952 -.755Q1.207 -.924 1.42 -1.202Q.633 -1.212 .1 -.741Z",
        dye,
        () => quill(0.174, -0.471, 1.362, -1.186, 0.19, jewel, true)
      );
      panel("M0 -.33Q.936 -1.312 .625 -1.76Q.413 -1.19 .06 -1.112Z", hem, () =>
        quill(0.059, -0.547, 0.58, -1.577, 0.133, glow, true)
      );
    });
    panel("M-.119 -.319Q-.466 -1.258 .02 -1.881Q.387 -1.309 .193 -.438Z", hem, () =>
      quill(0.04, -0.529, 0.017, -1.775, 0.258, jewel, true)
    );
    panel(
      "M.034 -.868C-.488 -.694 -.667 -.062 -.181 .513C.041 .813 .043 .996 -.28 1.102L-.666 1.029Q-.351 1.552 .217 1.261Q.617 1.089 .388 .572C.286 .163 1.134 -.309 .034 -.868Z",
      wash(0, -0.784, 0.422, 1.087, hem, dye, glow),
      () => {
        eye(-0.206, 1.218, 0.071, jewel);
        braid("M-.334 1.25Q.168 1.604 .264 1.088Q.391 .751 .064 .451", foil);
        line("M.111 .319Q-.093 .296 -.006 .836Q.588 .659 .234 1.015", inlay, 0.033);
      }
    );
    rim("M-.367 1.164Q-.703 1.137 -.731 .931L-.529 1.045L-.381 1.089Z", foil, ink, 0.018);
    for (let j = 0; j < 3; j++)
      leaf(0.122 + 0.069 * j, 1.224, 0.484 + j * 0.166, 1.767 - j * 0.131, 0.117, j % 2 ? glow : dye);
    medallion(0.022, -0.141, 0.451, hem);
    if (alt) moon(0.022, -0.141, 0.302);
    else solar(0.022, -0.141, 0.246);
  }
  // A long-necked crane. The wing joints sit proud of black-tipped
  // separated flight feathers and the branch carries tiny plum blossoms.
  function crane(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      foil,
      fill,
      line,
      rim,
      pair,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      flower,
      eye,
    } = b;
    pair(() => {
      const feather = alt ? silk : dye;
      for (let j = 0; j < 8; j++) {
        const u = j / 7;
        const x = 0.559 + 1.866 * u,
          y = -1.183 + 0.628 * u + 0.361 * u * u;
        const length = min(1.126 + 0.341 * u, 0.84 - y);
        const d = `M${x - 0.231} ${y + length}Q${x + 0.064} ${y + length - 0.259} ${x + 0.154} ${y + 0.28}Q${x + 0.202} ${y - 0.112} ${x} ${y}Q${x - 0.189} ${y + 0.222} ${x - 0.341} ${y + length}Z`;
        rim(d, feather, hem, 0.031);
        b.inside(d, () => {
          fill(`M${x - 0.4} ${y + 0.204}q.22 .163 .628 .316l.211 -.795l-.943 -.022Z`, hem);
          line(
            `M${x - 0.199} ${y + length}Q${x - 0.11} ${y + 0.413} ${x + 0.05} ${y + 0.067}`,
            foil,
            0.017
          );
        });
      }
      panel(
        "M.042 .245Q.547 1.067 1.728 1.143Q2.346 1.19 2.594 .74Q2.47 .467 2.289 .581Q2.274 .233 1.985 .331Q1.88 .009 1.65 .125Q1.514 -.213 1.282 -.122Q1.026 -.449 .848 -.371Q.508 -.65 .25 -.509Z",
        wash(0, 0.63, 2.074, 0.914, hem, dye, glow),
        () => {
          fill("M.221 .412Q.84 .502 1.66 1.189L-.02 1.15Z", hem);
          cloud(1.649, 0.826, 0.36, 0.111, alt ? hem : ink);
          cloud(1.094, 0.436, 0.224, 0.126, alt ? hem : ink);
          braid("M.392 -.211Q1.524 .047 2.047 .833", foil);
          for (let i = 0; i < 6; i++)
            leaf(0.47 + i * 0.23, -0.212 + i * 0.123, 0.721 + 0.222 * i, 0.083 + 0.142 * i, 0.104, hem);
        }
      );
      braid("M.32 -.513Q.375 -.907 .176 -1.664L.264 -1.824", foil, 0.032);
      leaf(0.023, -0.405, 0.255, -1.19, 0.164, hem);
    });
    panel(
      "M-.28 -.422Q-.536 -.029 -.301 .498C-.069 .768 -.131 1.048 -.334 1.208Q-.473 1.633 .037 1.669Q.294 1.651 .392 1.51Q.244 1.282 -.069 1.254Q.329 .793 .301 .334Q.526 -.312 .01 -.958Z",
      wash(-0.327, 0.06, 0.318, 0.21, hem, silk, inlay),
      () => {
        fill("M-.443 1.38Q-.449 1.881 .077 1.808L.441 1.613Q-.219 1.417 -.251 1.096Z", "#dc3630");
        eye(0.11, 1.48, 0.063, foil);
        braid("M-.384 1.158Q.274 .911 .049 .337", hem, 0.029);
        braid("M-.313 -.34Q-.039 -.387 .279 .249", hem, 0.019);
        for (let j = 0; j < 3; j++)
          flower(-0.144 + j * 0.131, -0.212 + j * 0.16, 0.105, 5, j === 2 ? inlay : dye);
      }
    );
    rim("M.223 1.557L1.016 1.642L.205 1.422Z", foil, ink, 0.021);
  }

  // A leaping river carp with doubled waves in the pectoral fins. Its
  // centreline is an arc, so the rows of scales turn towards the fork.
  function carp(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      line,
      round,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      eye,
      wave,
      scales,
    } = b;
    panel(
      "M-1.343 -.396C-1.768 -.467 -1.898 1.257 -2.629 .669C-2.301 .383 -2.586 -.158 -2.007 -.627Q-2.663 -.797 -2.586 -1.691Q-2.262 -1.402 -1.86 -1.461Q-1.409 -1.22 -1.343 -.396Z",
      wash(-1.22, -0.71, -2.49, -0.241, hem, jewel, inlay),
      () => {
        for (let j = 0; j < 5; j++) {
          line(
            `M-1.41 -.716Q${-1.973 - j * 0.074} ${-0.316 - j * 0.061} ${-2.302 - j * 0.072} ${1.123 - j * 0.18}`,
            hem,
            0.026
          );
          line(
            `M-1.583 -.744Q${-1.854 - j * 0.111} -1.173 ${-2.149 - j * 0.097} ${-1.069 - j * 0.107}`,
            foil,
            0.019
          );
        }
        wave(-2.129, -1.11, 0.339, 0.34);
      }
    );
    panel(
      "M-1.59 -.493Q-1.598 .301 -1.884 .543Q-1.464 .364 -1.185 .583Q-1.297 .841 -1.495 .888Q-1.211 1.131 -.803 .876Q-.782 1.18 -.992 1.456Q-.032 1.419 .618 .57Z",
      wash(-0.264, 0.402, -0.984, 1.136, hem, dye, inlay),
      () => {
        for (let j = 0; j < 10; j++)
          leaf(-1.424 + j * 0.17, 0.16, -1.983 + j * 0.183, 0.666 + j * 0.083, 0.098, glow);
      }
    );
    panel(
      "M-.267 .429Q1.367 1.663 2.282 1.264Q2.192 1.092 2.38 .93Q2.479 .205 1.773 -.401Q.516 -1.51 -1.411 -.933L-1.834 -.766L-1.618 -.459Q-1.472 .411 -.267 .429Z",
      wash(0.104, 0.917, 0.263, -1.191, hem, dye, glow, inlay),
      () => {
        const body =
          "M-1.954 -.361Q-.463 1.13 1.433 .852Q1.018 .172 1.383 -.677L-.372 -1.262L-1.871 -.969Z";
        b.inside(body, () => {
          if (!alt)
            for (const [x, y, m, n] of [
              [0.313, 0.556, 0.49, 0.38],
              [-0.307, -0.539, 0.461, 0.22],
              [-1.124, 0.065, 0.342, 0.762],
            ])
              round(x, y, m, silk, null, 0, n, 0.719);
          scales(-2.263, 0.357, 11, 12, 0.331, 0.209);
          fill("M-1.471 -.865Q.261 -1.08 1.967 -.432L-.297 -1.605Z", inlay);
        });
        fill("M1.194 1.103Q.721 -.171 1.507 -.432Q2.562 .249 2.653 1.539Z", glow);
        braid("M1.366 1.171Q.631 -.091 1.525 -.483", hem, 0.045);
        braid("M1.521 1.276Q.816 -.051 1.654 -.504", foil, 0.027);
        wave(0.501, -0.493, 0.306, 0.31, jewel);
        eye(1.692, 0.603, 0.221, jewel);
        line("M1.391 .81Q1.681 .997 1.968 .912", hem, 0.036);
        braid("M2.291 1.211Q2.321 .936 1.994 .773", foil, 0.036);
      }
    );
    panel(
      "M1.254 -.119Q.706 -.211 .384 -1.566Q1.23 -1.021 1.904 -1.778Q2.051 -.742 1.254 -.119Z",
      wash(1.021, -0.115, 1.276, -1.628, hem, jewel, glow),
      () => {
        for (let j = 0; j < 8; j++)
          leaf(1.306, -0.188, 0.446 + j * 0.191, -1.51 + 0.15 * sin(j * 0.649), 0.066, hem);
        wave(1.32, -1.099, 0.419, -0.139);
      }
    );
    for (const sign of both) {
      const a =
        sign > 0
          ? "M2.181 1.227Q1.46 2.021 .76 1.222Q.677 1.078 .896 1.144"
          : "M2.259 .969Q2.733 .811 2.598 .215Q2.533 .036 2.449 .248";
      braid(a, foil, 0.029);
    }
    cloud(-0.541, 1.019, 0.247, -0.317, hem);
  }
  // A Chinese dragon mask suspended between two banks of curled clouds.
  // The open jaws surround the pearl; the trailing scales are articulated.
  function dragon(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      line,
      rim,
      round,
      dot,
      pair,
      wash,
      panel,
      braid,
      leaf,
      cloud,
      eye,
      medallion,
      moon,
      solar,
      scales,
      quill,
    } = b;
    pair(() => {
      panel(
        "M.243 .643C1.234 1.504 1.79 1.199 2.527 1.668Q2.569 1.169 2.14 .906Q2.941 .871 2.334 .301Q2.756 -.244 2.019 -.333Q1.493 -.442 1.514 -.814Q1.01 -.631 .832 -.874Q.751 -1.017 .868 -1.216Q.113 -1.213 .17 -.426Z",
        wash(0.291, -0.367, 2.281, 1.123, hem, dye, glow, hem),
        () => {
          fill("M.641 .507Q1.029 1.003 2.656 1.124Q1.86 .091 2.49 -.316L.717 -.867Z", hem);
          scales(0.533, 0.976, 6, 7, 0.287, 0.146);
          quill(0.817, 0.772, 2.434, 1.544, 0.253, jewel, true);
          fill("M.583 -.524Q1.626 .523 2.776 .448L2.489 -.525L.671 -1.305Z", jewel);
          braid("M.636 -.598Q1.497 .408 2.657 .412", foil, 0.048);
          cloud(1.918, 0.05, 0.486, 0.316, light);
          cloud(1.117, -0.647, 0.276, 0.612);
          for (let j = 0; j < 6; j++) dot(0.677 + 0.216 * j, -0.78 + 0.192 * j, 0.026, light);
        }
      );
      for (let j = 0; j < 4; j++) {
        leaf(0.377, 0.138 - j * 0.199, 1.591 - 0.151 * j, 0.648 - 0.411 * j, 0.396, ink);
        leaf(0.401, 0.136 - j * 0.199, 1.537 - 0.151 * j, 0.631 - 0.411 * j, 0.339, j % 2 ? dye : glow);
      }
      // Branched gilt antlers.
      rim(
        "M.227 .541Q.713 1.178 .714 1.794Q.912 1.521 .771 1.199Q1.213 1.396 1.317 1.759Q1.461 1.212 .821 .962Q.566 .851 .436 .368Z",
        wash(0.216, 0.436, 1.227, 1.574, hem, foil, light),
        ink,
        0.039
      );
    });
    panel(
      "M0 1.233Q.321 .658 .981 .949Q.718 .512 .993 .068L.554 -.542Q.686 -.979 0 -1.357Q-.686 -.979 -.554 -.542L-.993 .068Q-.718 .512 -.981 .949Q-.321 .658 0 1.233Z",
      wash(-0.06, 0.947, 0.171, -1.023, glow, dye, hem),
      () => {
        scales(-0.933, 0.927, 7, 6, 0.3);
        fill("M-.718 -.417Q-.552 -1.594 .021 -1.281Q.627 -1.306 .679 -.41L.301 -.217L0 -.399Z", ink);
        pair(() => {
          rim("M.318 -.349Q.366 -.648 .499 -.751Q.472 -.505 .599 -.382Z", silk, ink, 0.022);
          leaf(0.111, 0.485, 0.111, 0.983, 0.123, jewel);
        });
      }
    );
    pair(() => {
      rim("M.08 .372C.336 .593 .91 .891 1.029 .614Q.862 -.273 .18 .017Z", ink, foil, 0.047);
      rim("M.139 .376Q.47 .456 .834 .542Q.864 .014 .266 .103Z", silk, hem, 0.023);
      eye(0.486, 0.286, 0.173, jewel);
      rim(
        "M.052 .437Q.461 .723 .921 .755Q1.201 .827 1.104 1.041Q1.391 .922 1.047 .632Q.596 .542 .137 .29Z",
        inlay,
        hem,
        0.029
      );
      line("M.152 .424Q.628 .647 .986 .702", glow, 0.024);
      leaf(0.202, 0.065, 0.853, -0.271, 0.187, foil);
      leaf(0.169, -0.022, 0.631, -0.34, 0.156, jewel);
      braid("M.337 -.227C.952 -.664 1.593 .779 2.104 .497C2.412 .327 2.099 .125 1.93 .308", light, 0.043);
    });
    rim(
      "M0 .383Q.364 -.019 .451 -.094Q.547 -.351 .069 -.286Q-.407 -.351 -.451 -.094Q-.352 -.018 0 .383Z",
      glow,
      hem,
      0.059
    );
    pair(() => round(0.237, -0.133, 0.111, ink, foil, 0.019, 0.054, 0.151));
    medallion(0, -0.826, 0.413, hem);
    if (alt) moon(0, -0.826, 0.262);
    else solar(0, -0.826, 0.233);
    b.star(0, 0.811, 0.219, inlay);
  }
  // Butterfly eyes are surrounded by radiating, separately coloured
  // window panes. The lower fans repeat the hill's wheat or wisteria.
  function butterfly(b) {
    const {
      alt,
      dye,
      hem,
      glow,
      inlay,
      jewel,
      foil,
      fill,
      round,
      dot,
      pair,
      wash,
      panel,
      braid,
      leaf,
      flower,
      medallion,
      star,
    } = b;
    pair(() => {
      panel(
        "M.088 -.153Q.181 .438 .882 1.078Q1.693 1.891 2.463 1.699Q2.723 1.379 2.389 1.086Q2.544 .626 2.171 .48Q2.249 .17 1.872 .087Q1.991 -.206 1.566 -.263Q1.112 -.548 .646 -.396Z",
        wash(0.377, -0.251, 2.164, 1.094, inlay, dye, hem),
        () => {
          for (let j = 0; j < 7; j++) {
            const x = 0.717 + j * 0.267,
              y = 1.511 + 0.246 * sin(j * 0.583);
            leaf(0.217, -0.211, x, y, 0.231, ink);
            leaf(0.259, -0.169, x - 0.071, y - 0.312, 0.146, j % 2 ? glow : inlay);
          }
          fill("M.373 -.074Q1.985 .318 2.472 1.657L2.807 .179L1.96 -.456L.381 -.423Z", hem);
          for (let j = 0; j < 5; j++) {
            leaf(0.274, -0.21, 1.977 - 0.047 * j, 0.85 - 0.246 * j, 0.187, j % 2 ? jewel : glow);
            dot(2.363 - 0.179 * j, 1.372 - 0.333 * j, 0.094, inlay);
            dot(2.454 - 0.184 * j, 1.226 - 0.314 * j, 0.032, light);
          }
          for (let j = 0; j < 6; j++) {
            const px = 0.699 + 0.218 * j,
              py = 0.641 + 0.191 * j - 0.015 * j * j;
            dot(px, py, 0.035 + 0.018 * sin(0.88 * j), foil);
            dot(px + 0.089, py - 0.007, 0.016, light);
          }
          braid("M1.643 1.155Q1.807 1.395 2.312 1.627", foil, 0.017);
          medallion(1.371, 0.799, 0.419, alt ? dye : jewel);
          flower(1.371, 0.799, 0.286, 6, inlay, light, 0.36);
        }
      );
      panel(
        "M.131 -.188Q1.098 .306 1.93 -.352Q2.313 -.663 1.94 -.987Q1.906 -1.266 1.604 -1.279Q1.467 -1.594 1.206 -1.479Q.958 -1.807 .653 -1.503L.365 -1.866Q.311 -1.439 .136 -1.123Z",
        wash(0.286, -0.456, 1.637, -1.379, hem, dye, glow, hem),
        () => {
          for (let j = 0; j < 6; j++) {
            leaf(0.213, -0.319, 0.596 + j * 0.261, -1.503 + j * j * 0.034, 0.232, hem);
            leaf(0.206, -0.282, 0.531 + j * 0.24, -1.356 + j * j * 0.033, 0.139, j % 2 ? inlay : glow);
          }
          medallion(1.182, -0.79, 0.394, ink);
          round(1.182, -0.79, 0.256, dye, foil, 0.024);
          round(1.22, -0.759, 0.187, hem);
          star(1.22, -0.767, 0.161, jewel);
          braid("M.27 -1.471Q.535 -.237 1.197 -.153Q1.604 -.108 1.874 -.514", foil, 0.022);
          for (let j = 0; j < 5; j++) {
            const x = 0.452 + 0.078 * j + 0.023 * j * j,
              y = -1.081 + 0.221 * j - 0.011 * j * j;
            if (alt) flower(x, y, 0.151 - 0.011 * j, 5, glow);
            else {
              leaf(x, y, x + 0.097, y + 0.215, 0.103, light);
              leaf(x - 0.143, y - 0.157, x - 0.151, y + 0.103, 0.094, foil);
            }
          }
        }
      );
      braid("M.03 .301Q.191 .814 .572 .787", foil, 0.027);
    });
    panel(
      "M0 .542Q.276 .402 .151 .056Q.245 -.46 .032 -1.427Q-.227 -.456 -.131 .06Q-.261 .352 0 .542Z",
      hem,
      () => {
        for (let j = 0; j < 6; j++)
          round(0, 0.042 - j * 0.194, 0.176 - j * 0.011, alt ? dye : jewel, foil, 0.018, 0.086);
      }
    );
  }

  const painters = [swallow, phoenix, crane, carp, dragon, butterfly];
  function painting(id, low) {
    const sheet = document.createElement("canvas");
    sheet.width = low ? 640 : 1024;
    sheet.height = sheet.width * 0.75;
    const c = sheet.getContext("2d");
    c.setTransform(
      sheet.width / width,
      0,
      0,
      -sheet.height / height,
      sheet.width * 0.5,
      sheet.height * 0.5
    );
    painters[id >> 1](studio(c, id));
    // Preserve the original alpha mask, including the small spaces in the
    // feathers. The painted threads sit beneath moving highlights.
    c.globalCompositeOperation = "source-atop";
    c.lineWidth = 0.005;
    for (let i = 0; i < 2; i++) {
      c.strokeStyle = i ? "rgba(255,233,171,.148)" : "rgba(23,12,38,.173)";
      c.beginPath();
      for (let j = -214; j <= 214; j++) {
        const v = j * 0.0142;
        c.moveTo(i ? v : -2.84, i ? -2.16 : v);
        c.lineTo(i ? v : 2.84, i ? 2.16 : v);
      }
      c.stroke();
    }
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    map.name = names[id] + " · silk";
    return map;
  }
  // Bow each spar across the central keel and follow the same creases
  // when shaping the canopy, bamboo and enamel details.
  function shell(x, y) {
    const a = abs(x);
    return (
      -0.358 -
      0.121 * a -
      0.096 * a * a +
      0.142 * exp(-3.81 * x * x) +
      0.058 * sin(6.32 * a - 2.06 * y) +
      0.094 * y -
      0.047 * y * y
    );
  }
  function wind(x, y, t) {
    return (
      x * x * (0.027 * sin(t * 2.13 + 0.46 * x) + 0.022 * sin(t * 1.67 + 0.54 * y)) +
      y * y * 0.031 * cos(t * 3.12 + 0.89 * x)
    );
  }
  // Recover the cloth with an upward curl of gold. Both ribbon and
  // canopy use local coordinates so the same moving edge crosses the seam.
  const unweave = `
      if(kiteFold>0.){
        float sweep=sin(3.412*silk.x+silk.y*1.89);
        float grain=.672+.169*silk.y-.044*abs(silk.x)+.063*sweep
          +.034*sin(7.2*silk.x+2.91*silk.y+.89*sweep)
          +.017*cos(18.7*silk.x-4.912*silk.y);
        float left=grain-kiteFold*1.141;
        if(left<0.)discard;
        float gleam=(1.-smoothstep(.0,.159,left));
        outgoingLight+=vec3(2.53,1.09,.328)*gleam*gleam;
      }
      #include <opaque_fragment>
    `;
  function flex(mat, u, painted) {
    mat.customProgramCacheKey = () => "loom-" + Number(painted);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.kiteClock = u.clock;
      shader.uniforms.kiteFold = u.fade;
      shader.vertexShader =
        `
          uniform float kiteClock;
          varying vec3 silk;
        ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          silk=position;
          float a=position.x, b=position.y;
          float t=kiteClock;
          transformed.z+=a*a*(.027*sin(t*2.13+.46*a)+.022*sin(t*1.67+.54*b))
            +b*b*.031*cos(t*3.12+.89*a);
        `
        );
      shader.fragmentShader =
        `
          varying vec3 silk;
          uniform float kiteFold, kiteClock;
        ` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          float thread=sin(9.07*silk.x-1.91*silk.y+1.79*kiteClock);
          float pearl=smoothstep(.81,.996,thread);
          float foil=smoothstep(.259,.849,diffuseColor.r)
             *(1.-smoothstep(.29,.89,diffuseColor.b));
          outgoingLight=mix(outgoingLight,diffuseColor.rgb*(1.231+.147*thread),${painted ? ".53" : ".28"});
          outgoingLight+=vec3(.32,.171,.039)*pearl*foil;
          ${unweave}
        `
        );
    };
    return mat;
  }
  function fabric(u) {
    const n = u.low ? 34 : 52,
      m = u.low ? 26 : 40;
    const v = [],
      uv = [],
      idx = [];
    for (let j = 0; j <= m; j++) {
      const y = (j / m - 0.5) * height;
      for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * width;
        v.push(x, y, shell(x, y));
        uv.push(i / n, j / m);
        if (j && i) {
          const k = j * (n + 1) + i;
          idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
        }
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    const mat = flex(
      new T.MeshPhongMaterial({
        map: painting(u.id, u.low),
        alphaTest: 0.39,
        side: T.DoubleSide,
        shininess: 19,
        specular: 0x453926,
      }),
      u,
      true
    );
    const sheet = new T.Mesh(geom, mat);
    sheet.name = names[u.id] + " · bowed silk";
    geom.computeBoundingSphere();
    geom.boundingSphere.radius += 0.43;
    return sheet;
  }
  // The upper spar follows each silhouette. The mast and the guy lines
  // bend in depth; the little centre ring never moves from local (0,0,0).
  const spars = [
    [
      [0, 0.562],
      [0.63, 0.649],
      [1.533, 0.866],
      [2.481, 1.335],
    ],
    [
      [0, 0.436],
      [0.82, 0.788],
      [1.565, 1.147],
      [2.441, 1.659],
    ],
    [
      [0, 0.231],
      [0.746, 0.688],
      [1.61, 0.977],
      [2.429, 0.815],
    ],
    [
      [-2.231, -0.433],
      [-1.356, -0.619],
      [-0.479, -0.14],
      [0.386, 0.221],
      [1.36, 0.321],
      [2.264, 1.067],
    ],
    [
      [0, 0.748],
      [0.689, 0.926],
      [1.582, 1.124],
      [2.487, 1.578],
    ],
    [
      [0, 0.064],
      [0.626, 0.577],
      [1.347, 1.185],
      [2.211, 1.527],
    ],
  ];
  const orb = new T.SphereGeometry(0.5, 12, 8);
  const seed = new T.SphereGeometry(0.5, 8, 5);
  function mount(u) {
    const { id, low } = u,
      type = id >> 1;
    const [dye, hem, glow, inlay, jewel] = pigments[id],
      foil = seal(id);
    const mat = flex(
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: 74,
        specular: 0x967d51,
        side: T.DoubleSide,
      }),
      u,
      false
    );
    const f = new Form(),
      color = (tint) => ({ material: mat, tint });
    const brass = color(foil),
      bamboo = color("#8e4826"),
      flax = color("#ebcc92");
    const rim = (x, y, z, r, w, paint = brass) => f.hoop(paint, x, y, z, r, w, 0, 0, 0, low ? 12 : 20);
    function ball(x, y, z, w, h, d, tint, angle = 0) {
      f.mesh(w > 0.15 && !low ? orb : seed, color(tint), x, y, z, w, h, d, 0, 0, angle);
    }
    function relief(x, y, r, v, stone) {
      const z = shell(x, y) + 0.026;
      ball(x, y, z, r * 2, v * 2, 0.102, stone);
      rim(x, y, z + 0.027, r, 0.018);
      ball(x - r * 0.27, y + v * 0.26, z + 0.071, r * 0.51, r * 0.36, 0.032, silk);
    }
    function reed(points, s = 1, paint = bamboo, r = 0.021, step = -0.033) {
      const line = [];
      for (let j = 0; j + 1 < points.length; j++) {
        const a = points[j],
          b = points[j + 1];
        const n = max(1, Math.ceil(hypot(a[0] - b[0], a[1] - b[1]) / 0.233));
        for (let i = 0; i < n; i++) {
          const x = s * mix(a[0], b[0], i / n),
            y = mix(a[1], b[1], i / n);
          line.push([x, y, shell(x, y) + step, r]);
        }
      }
      const [x, y] = points.at(-1);
      line.push([s * x, y, shell(x, y) + step, r * 0.74]);
      f.sweep(paint, line, low ? 4 : 6);
    }
    function horn(s, knots, shade = brass) {
      const curve = new T.CatmullRomCurve3(
        knots.map(([x, y, z]) => new T.Vector3(x * s, y, shell(x * s, y) + z))
      );
      const line = [],
        point = new T.Vector3();
      const spans = low ? 2 : 4,
        n = knots.length - 1;
      for (let i = 0; i <= n * spans; i++) {
        const j = min(n - 1, Math.floor(i / spans));
        curve.getPoint(i / (n * spans), point);
        line.push([point.x, point.y, point.z, mix(knots[j][3], knots[j + 1][3], i / spans - j)]);
      }
      f.sweep(shade, line, low ? 5 : 7);
    }
    for (const s of both) {
      if (type !== 3 || s === 1) reed(spars[type], s);
      const x = s * (type === 3 ? 0.406 : 0.206),
        y = type === 3 ? 0.104 : 0.212;
      f.sweep(
        flax,
        [
          [x, y, shell(x, y), 0.0085],
          [0, 0, 0, 0.0076],
          [0.142 * s, -0.275, shell(0.142 * s, -0.275), 0.0061],
        ],
        4
      );
      if (type === 0) {
        relief(0.131 * s, 0.972, 0.052, 0.052, ink);
        relief(1.035 * s, 0.102, 0.059, 0.059, jewel);
        reed(
          [
            [0.205, -0.669],
            [0.741, -1.079],
            [1.431, -1.565],
          ],
          s,
          bamboo,
          0.016
        );
      } else if (type === 1) {
        if (s > 0)
          horn(s, [
            [0.157, 1.191, -0.043, 0.024],
            [0.318, 1.357, 0.066, 0.021],
            [0.569, 1.612, 0.061, 0.008],
          ]);
        horn(s, [
          [0.083, -0.551, -0.062, 0.032],
          [0.413, -0.984, 0.089, 0.023],
          [0.597, -1.534, 0.046, 0.002],
        ]);
      } else if (type === 2) {
        reed(
          [
            [0.183, 0.185],
            [0.548, -0.136],
            [1.262, 0.069],
            [2.236, 0.541],
          ],
          s,
          bamboo,
          0.017
        );
        ball(0.169 * s, -1.629, shell(0.169, -1.629) + 0.051, 0.051, 0.111, 0.062, foil, 0.431 * s);
      } else if (type === 4) {
        horn(s, [
          [0.243, 0.581, -0.084, 0.061],
          [0.287, 0.646, 0.049, 0.087],
          [0.514, 1.009, 0.136, 0.083],
          [0.729, 1.386, 0.228, 0.052],
          [0.713, 1.792, 0.149, 0.003],
        ]);
        horn(s, [
          [0.594, 1.148, 0.151, 0.061],
          [0.926, 1.236, 0.222, 0.065],
          [1.16, 1.419, 0.207, 0.043],
          [1.317, 1.788, 0.126, 0.003],
        ]);
        horn(s, [
          [0.295, -0.183, -0.066, 0.018],
          [0.465, -0.265, 0.068, 0.024],
          [0.741, -0.228, 0.099, 0.021],
          [1.232, 0.111, 0.093, 0.019],
          [1.783, 0.487, 0.068, 0.016],
          [2.094, 0.478, 0.009, 0.006],
        ]);
        horn(
          s,
          [
            [0.422, -0.372, -0.076, 0.049],
            [0.411, -0.445, 0.011, 0.062],
            [0.454, -0.585, 0.049, 0.027],
            [0.511, -0.709, 0.021, 0.002],
          ],
          color(silk)
        );
        relief(s * 0.486, 0.286, 0.105, 0.105, jewel);
        ball(s * 0.486, 0.286, shell(0.486, 0.286) + 0.097, 0.13, 0.163, 0.064, ink);
        ball(s * 0.455, 0.314, shell(0.486, 0.286) + 0.133, 0.051, 0.047, 0.041, silk);
        ball(s * 0.231, -0.112, shell(0.231, -0.112) + 0.023, 0.273, 0.104, 0.118, hem, s * 0.37);
        ball(s * 0.223, -0.113, shell(0.231, -0.112) + 0.062, 0.149, 0.061, 0.131, ink, s * 0.37);
      } else if (type === 5) {
        horn(s, [
          [0.038, 0.397, 0.037, 0.032],
          [0.109, 0.707, 0.076, 0.021],
          [0.354, 0.848, 0.081, 0.018],
          [0.551, 0.795, 0.058, 0.016],
        ]);
        relief(s * 0.561, 0.778, 0.061, 0.061, jewel);
        relief(s * 1.371, 0.799, 0.062, 0.064, foil);
        reed(
          [
            [0.012, -0.37],
            [0.669, -0.328],
            [1.268, -0.344],
            [1.861, -0.467],
          ],
          s,
          bamboo,
          0.019
        );
      }
    }
    if (type !== 3)
      reed(
        [
          [0, [1.147, 1.263, 1.461, 0.51, 1.12, 0.479][type]],
          [0, -0.973],
        ],
        1,
        bamboo,
        0.028,
        -0.053
      );
    if (type === 0) relief(0, -0.217, 0.111, 0.116, glow);
    if (type === 1) relief(0.022, -0.141, 0.106, 0.115, id % 2 ? jewel : light);
    if (type === 2) {
      relief(0.11, 1.48, 0.039, 0.039, ink);
      reed(
        [
          [0.187, 1.495],
          [0.982, 1.631],
        ],
        1,
        brass,
        0.021,
        0.037
      );
    }
    if (type === 3) {
      horn(1, [
        [2.181, 1.213, -0.029, 0.023],
        [1.619, 1.503, 0.071, 0.017],
        [1.147, 1.482, 0.071, 0.014],
        [0.801, 1.233, 0.04, 0.003],
      ]);
      relief(1.692, 0.603, 0.136, 0.136, ink);
      reed(
        [
          [1.072, 0.711],
          [0.628, -0.021],
          [0.379, -0.927],
        ],
        1,
        bamboo,
        0.027
      );
    }
    if (type === 4) {
      if (id % 2 === 0) relief(0, -0.826, 0.162, 0.162, light);
      else relief(0.055, -0.779, 0.061, 0.061, inlay);
      ball(0, 0.842, shell(0, 0.842) + 0.06, 0.109, 0.241, 0.09, inlay);
    }
    if (type === 5) {
      for (let j = 0; j < 6; j++) {
        const y = 0.287 - j * 0.232;
        ball(0, y, shell(0, y) + 0.056, 0.221 - 0.014 * j, 0.243, 0.146, j % 2 ? jewel : foil);
      }
    }
    rim(0, 0, 0, 0.051, 0.012);
    ball(0, -0.065, -0.013, 0.081, 0.046, 0.047, hem);
    const group = f.bake();
    group.name = names[id] + " · gilt and bamboo";
    return group;
  }

  // Every strip is a short chain of equal-length spans. Tangent and cross
  // vector are solved together so a fast roll never stretches the weave.
  function streamers(u) {
    const { id } = u,
      type = id >> 1;
    const [dye, hem, glow, inlay, jewel] = pigments[id];
    const plans = [];
    const ribbon = (x, y, len, w, wind, paint, bows = 0) => {
      plans.push({ x, y, z: shell(x, y) - 0.084, len, w, wind, paint, bows });
    };
    for (const s of both) {
      if (type === 0) {
        ribbon(s * 1.448, -1.526, 1.982, 0.119, 0.191 * s, dye, 3);
        ribbon(s * 1.668, -0.341, 2.357, 0.052, 0.244 * s, inlay);
      } else if (type === 1) {
        ribbon(s * 0.546, -1.441, 2.157, 0.173, 0.32 * s, dye);
        ribbon(s * 1.207, -1.042, 1.799, 0.081, 0.422 * s, jewel, 3);
      } else if (type === 2) {
        ribbon(s * 0.173, -1.539, 2.086, 0.074, 0.215 * s, hem, 3);
        ribbon(s * 1.806, -0.537, 1.956, 0.064, 0.274 * s, id % 2 ? dye : jewel);
      } else if (type === 4) {
        ribbon(s * 0.723, -1.002, 2.43, 0.131, 0.312 * s, dye, 3);
        ribbon(s * 1.669, -0.451, 2.043, 0.083, 0.281 * s, jewel);
      } else if (type === 5) {
        ribbon(s * 0.429, -1.572, 1.836, 0.106, 0.288 * s, glow, 3);
        ribbon(s * 1.633, -1.091, 1.436, 0.061, 0.311 * s, hem);
      }
    }
    if (type === 1) ribbon(0.021, -1.713, 2.052, 0.252, 0.041, inlay, 3);
    if (type === 3) {
      ribbon(-2.368, -1.42, 1.741, 0.147, -0.211, dye);
      ribbon(-2.218, -1.26, 2.269, 0.093, 0.307, jewel, 4);
      ribbon(0.93, -1.191, 2.019, 0.149, -0.399, inlay);
      ribbon(1.606, -1.418, 1.79, 0.083, 0.12, hem, 3);
    }
    if (type === 4) ribbon(0, -1.154, 2.644, 0.396, 0, inlay, 5);
    const indices = [],
      colors = [];
    const n = u.low ? 25 : 40;
    const cross = [-0.5, -0.397, -0.309, 0.034, 0.321, 0.404, 0.5];
    const stride = cross.length;
    const color = new T.Color();
    for (const [k, p] of plans.entries()) {
      p.seed = k * 2.448 + id * 0.72;
      p.rows = [];
      p.base = k * (n + 1) * stride;
      const disc = type === 4 && p.bows === 5;
      for (let i = 0; i <= n; i++) {
        const a = i / n;
        const repeat = p.bows * a;
        const wave = 0.5 - 0.5 * cos(repeat * tau);
        const band = disc ? 0.193 + 0.819 * sqrt(max(0, wave - 0.071)) : 1 + 0.867 * wave ** 3;
        const w = p.w * band * (a > 0.917 ? 1 - (0.46 * (a - 0.917)) / 0.083 : 1);
        p.rows.push(w);
        for (let j = 0; j < stride; j++) {
          const edge = j === 0 || j === stride - 1;
          const wire = j === 1 || j === stride - 2;
          const field = disc ? (wave < 0.514 ? dye : jewel) : p.paint;
          const hue = edge ? hem : wire ? gold : disc && wave > 0.949 && j === 3 ? light : field;
          color.set(hue);
          color.multiplyScalar(0.841 + 0.302 * cos(j * 0.712 - a * 11.731));
          colors.push(color.r, color.g, color.b);
          if (i && j) {
            const t = p.base + i * stride + j;
            indices.push(t - stride - 1, t - 1, t, t - stride - 1, t, t - stride);
          }
        }
      }
    }
    const geo = new T.BufferGeometry();
    const pos = new T.BufferAttribute(new Float32Array(colors.length), 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, -1.76, -0.941), 4.28);
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    mat.customProgramCacheKey = () => "loom-streamers";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.kiteFold = u.fade;
      shader.vertexShader =
        "varying vec3 silk;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsilk=position;");
      shader.fragmentShader =
        "varying vec3 silk;\nuniform float kiteFold;\n" +
        shader.fragmentShader.replace("#include <opaque_fragment>", unweave);
    };
    const mesh = new T.Mesh(geo, mat);
    mesh.name = names[id] + " · streamers";
    const step = (t) => {
      for (const p of plans) {
        const len = p.len / n;
        let x = p.x,
          y = p.y,
          z = p.z + wind(p.x, p.y, t);
        for (let i = 0; i <= n; i++) {
          const v = i / n;
          const phase = t * 3.261 - v * 5.12 + p.seed;
          const dx = p.wind + 0.151 * sin(phase) + 0.094 * sin(1.788 * t + p.seed * 0.843);
          const dz = -0.306 + 0.172 * cos(phase * 0.786 + 0.134 * p.seed);
          const dy = -sqrt(max(0.058, 1 - dx * dx - dz * dz));
          if (i) {
            x += dx * len;
            y += dy * len;
            z += dz * len;
          }
          const twist = 0.849 * sin(phase + 0.122 * p.seed);
          const sideX = cos(twist),
            sideZ = sin(twist),
            sideY = -(sideX * dx + sideZ * dz) / dy;
          const unit = p.rows[i] / sqrt(1 + sideY * sideY);
          for (let j = 0; j < stride; j++) {
            const f = cross[j] * unit;
            const barb = i === n ? (0.5 - abs(cross[j])) * p.w : 0;
            pos.setXYZ(p.base + i * stride + j, x + f * sideX, y + f * sideY + barb, z + f * sideZ);
          }
        }
      }
      pos.needsUpdate = true;
    };
    return { mesh, step };
  }
  function prepare(group) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = false;
      o.raycast = () => {};
      o.userData.ownShutter = true;
    });
    return group;
  }
  function fair(view, id) {
    if (!Number.isInteger(id) || id < 0 || id >= names.length) return null;
    const group = new T.Group(),
      pivot = new T.Group();
    group.name = names[id];
    group.add(pivot);
    const u = (group.userData.kite = {
      id,
      pivot,
      low: view.software || view.quality === "fast",
      clock: { value: 0 },
      fade: { value: 0 },
      stamp: -1,
    });
    u.ribbons = streamers(u);
    pivot.add(fabric(u), mount(u), u.ribbons.mesh);
    wave(view, group, 0);
    return prepare(group);
  }
  function wave(view, group, t) {
    const u = group.userData.kite;
    const time = view.feedback === 0 ? u.id * 1.273 : t + u.id * 1.273;
    if (u.stamp === time) return;
    u.stamp = u.clock.value = time;
    u.pivot.rotation.set(
      -0.294 + 0.13 * cos(time * 1.417),
      0.181 * sin(time * 0.993) + 0.055 * cos(time * 2.224),
      0.078 * cos(time * 1.91) + 0.042 * sin(time * 3.61),
      "YXZ"
    );
    u.ribbons.step(time);
  }
  // Little cut-paper lozenges turn to edge as the recovered sail unravels.
  // The burst uses one bounded buffer per flight, including rapid collections.
  function scatter() {
    const colors = [],
      indices = [],
      seeds = [];
    const count = 22;
    const raw = new T.BufferAttribute(new Float32Array(12 * count), 3).setUsage(T.DynamicDrawUsage);
    const color = new T.Color();
    for (let i = 0; i < count; i++) {
      const a = i * 2.399;
      seeds.push([sin(a), cos(a), 0.8 + 0.524 * sin(i * 7.107), 0.164 + 0.063 * sin(i * 1.56)]);
      for (const hue of [light, i % 2 ? gold : silk, light, "#e88429"]) {
        color.set(hue);
        colors.push(color.r, color.g, color.b);
      }
      const k = i * 4;
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", raw);
    shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    shape.setIndex(indices);
    const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const mesh = new T.Mesh(shape, paint);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.name = "Paper petals";
    const animate = (t) => {
      const life = t / 0.754;
      for (let i = 0; i < count; i++) {
        const [dx, dy, s, r] = seeds[i];
        const radius = (0.66 + 2.46 * (1 - (1 - life) ** 2)) * s;
        const x = radius * dx,
          y = radius * dy + 1.47 * life - 1.84 * life * life;
        const z = sin(i * 1.33 + t) * s * 1.173;
        const phase = i * 2.699 + t * 7.633;
        const d = r * (1 - ease((life - 0.323) / 0.667));
        const c = cos(phase) * d,
          b = sin(phase) * d,
          k = 4 * i;
        raw.setXYZ(k, x - c, y - b, z);
        raw.setXYZ(k + 1, x + b * 0.323, y - c * 0.323, z + 0.52 * d);
        raw.setXYZ(k + 2, x + c, y + b, z);
        raw.setXYZ(k + 3, x - b * 0.323, y + c * 0.323, z - 0.19 * d);
      }
      raw.needsUpdate = true;
    };
    return { mesh, animate, age: 1 };
  }
  function build(view) {
    const root = new T.Group();
    root.name = "Sky kites";
    const sites = FrostSoar.spots.map((p) => {
      const socket = new T.Group();
      socket.name = names[p.id];
      socket.position.set(p.x, p.y, p.z);
      socket.visible = false;
      root.add(socket);
      return { socket, p, group: null, age: 1 };
    });
    const petals = scatter();
    root.add(petals.mesh);
    root.userData.kites = {
      sites,
      petals,
      flight: null,
      mask: view.game.s?.kites?.mask || 0,
      map: new T.Matrix4(),
      lens: new T.Frustum(),
      area: new T.Sphere(new T.Vector3(), 7),
    };
    root.visible = false;
    return prepare(root);
  }
  function step(view, root, dt) {
    const g = view.game,
      a = g.range?.scout;
    const u = root.userData.kites;
    const mask = g.s?.kites?.mask || 0;
    root.visible = !!a;
    if (!a) {
      u.flight = null;
      u.mask = mask;
      return;
    }
    const fresh = u.flight !== a;
    // Launching directly underneath a low kite can register a catch
    // before the first paint. Keep its petals without rebuilding the sail.
    const first = fresh && a.report && a.pass > 3.15 ? 1 << a.report.id : 0;
    const collected = fresh ? first : mask & ~u.mask;
    const fx = view.feedback !== 0,
      petals = u.petals;
    const sight = (view.scene?.fog?.far || 71) + 13;
    const camera = view.camera;
    if (camera)
      u.lens.setFromProjectionMatrix(
        u.map.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      );
    u.flight = a;
    u.mask = mask;
    if (fresh) petals.age = 1;
    for (const site of u.sites) {
      const { p, socket } = site,
        bit = 1 << p.id;
      const x = a.x - p.x,
        z = a.z - p.z,
        y = a.y - p.y;
      const distance = hypot(x, z, y);
      if (fresh) site.age = 1;
      const seen = socket.visible && !fresh;
      socket.visible = false;
      if (distance > sight) continue;
      // Leave a wide margin for incoming turns. Do not paint kites
      // hidden behind the camera on the first frame of a flight.
      if (camera && distance > 12) {
        u.area.center.copy(socket.position);
        if (view.rangeGround?.userData.highlands?.altitude) u.area.center.y += Art.hills.offset(view, p);
        if (!u.lens.intersectsSphere(u.area)) continue;
      }
      if (mask & bit) {
        if (collected & bit && fx && distance < 8) {
          if (seen) site.age = 0;
          petals.age = 0;
          petals.mesh.position.set(p.x, p.y, p.z);
        }
        if (!fx || site.age >= 0.397 || !site.group) continue;
        site.age += dt;
        const k = ease(site.age / 0.397);
        site.group.userData.kite.fade.value = k;
        site.group.position.y = k * 0.74;
        site.group.scale.setScalar(1 - k * 0.976);
        site.group.rotation.z = k * 0.76;
        socket.visible = true;
        continue;
      }
      // The first flight pays only for the handful of paintings that
      // can break through the haze. Keep those meshes for return visits.
      const group = site.group ?? (site.group = fair(view, p.id));
      if (group.parent !== socket) socket.add(group);
      socket.visible = true;
      group.scale.setScalar(1);
      group.rotation.z = 0;
      group.position.y = fx ? 0.126 * sin(a.age * 1.133 + p.id) : 0;
      group.userData.kite.fade.value = 0;
      const yaw = atan2(x, z);
      const wind = 0.218 * sin(p.id * 15.3);
      const rate = seen ? 1 - exp(-dt * 2.56) : 1;
      const turn = !seen || distance > 4.2 ? wrap(yaw + wind - socket.rotation.y) * rate : 0;
      const tilt = 0.21 + max(-0.69, min(0.69, -atan2(y, max(4, hypot(x, z)))));
      socket.rotation.set(tilt, wrap(socket.rotation.y + turn), 0, "YXZ");
      wave(view, group, a.age);
    }
    petals.age += dt;
    petals.mesh.visible = fx && petals.age < 0.754;
    if (petals.mesh.visible) petals.animate(petals.age);
  }
  return { names, colors, build, step, fair, wave };
})();
