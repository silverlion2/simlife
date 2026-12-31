"use strict";
// A surveyor's plan uses the same rectangular footprints as construction.
// The north bridge and each coordinate occupy a fixed place on the paper,
// independent of camera rotation and desktop magnification.
const FrostFolioChart = (() => {
  const B = FrostBorough;
  const W = 526,
    H = 340,
    dx = 26,
    dy = 22,
    left = 42,
    top = 27;
  const at = (x, z) => [left + dx * x, top + dy * z];
  const tile = (x, z) => B.index(Math.floor((x - left) / dx), Math.floor((z - top) / dy));
  function point(e, map) {
    const a = map.getBoundingClientRect();
    return tile(((e.clientX - a.left) * W) / a.width, ((e.clientY - a.top) * H) / a.height);
  }
  function paint(c, model) {
    const dark = "#162732",
      ink = "#101f26",
      gilt = "#ffdb8d",
      shell = "#e3d2a8";
    const block = model.block,
      trial = model.trial;
    const palette = ["#cc573a", "#27938a", "#4774ac", "#9a5b7b", "#df9540", "#59906a"];
    function poly(color, points, stroke, w = 0.74) {
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c[i ? "lineTo" : "moveTo"](points[i], points[i + 1]);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = w;
        c.stroke();
      }
    }
    function line(color, w, ...p) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](p[i], p[i + 1]);
      c.stroke();
    }
    function box(x, y, w, h, fill, edge) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
      if (edge) {
        c.lineWidth = 0.77;
        c.strokeStyle = edge;
        c.strokeRect(x, y, w, h);
      }
    }
    function dot(x, y, r, fill, edge) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      c.fillStyle = fill;
      c.fill();
      if (edge) {
        c.lineWidth = 0.86;
        c.strokeStyle = edge;
        c.stroke();
      }
    }
    function text(x, z, t, fill = shell, size = 10) {
      c.fillStyle = fill;
      c.textAlign = "center";
      c.font = "bold " + size + "px Georgia,serif";
      c.fillText(t, x, z);
    }
    const sea = c.createRadialGradient(W * 0.5, H * 0.37, 29, W * 0.5, H * 0.38, W * 0.59);
    sea.addColorStop(0, "#317580");
    sea.addColorStop(0.79, "#143640");
    sea.addColorStop(1, "#0c1f2c");
    box(0, 0, W, H, sea);
    // Hairline currents outside the quay. A fixed seed keeps the paper
    // still under the mouse, including when a new delivery arrives.
    for (let i = 1; i < 285; i++) {
      const u = (i * 163.191) % W,
        v = (i * 29.076) % H;
      const w = 3 + ((i * 77.89) % 11);
      line(i % 3 ? "#7fbeb435" : "#a2e9d54d", 0.61, u - w * 0.5, v, u, v - 1, u + w * 0.5, v);
    }
    c.save();
    c.translate(54, 58);
    for (let i = 0; i < 4; i++) {
      dot(0, 0, 17 + i * 4, "#0000", "#c2ae784d");
      c.rotate(Math.PI / 2);
      poly("#eed5a8bd", [0, -(i === 3 ? 28 : 23), 5, -1, 0, 0, -5, -1]);
      poly("#885a32df", [0, -(i === 3 ? 28 : 23), 5, -1, 0, 0]);
    }
    dot(0, 0, 4, dark, gilt);
    dot(0, 0, 1.4, gilt);
    c.restore();
    text(54, 26, "N", gilt, 11);
    c.lineJoin = "round";
    for (const i of B.ground) {
      const [x, z] = at(...B.xy(i));
      box(x - 2, z - 2, dx + 4, dy + 7, "#132028d9");
      box(x - 1, z - 1, dx + 2, dy + 2, "#bcaf82");
    }
    // Plots and their stone edges.
    for (const i of B.ground) {
      const [u, v] = B.xy(i),
        [x, z] = at(u, v);
      const edge = B.options[i].length < 4;
      box(x, z, dx, dy, edge ? "#456054" : (i * 7) % 13 < 4 ? "#344e49" : "#37524b", "#69806a");
      for (let j = 0; j < 5; j++) {
        const a = (i * 7.77 + j * 4.377) % 20,
          b = (i * 2.94 + j * 12.21) % 16;
        line(j === 1 ? "#76906c8c" : "#18392884", 0.84, x + 3 + a, z + 3 + b, x + 6 + a, z + 1.8 + b);
      }
      if (edge)
        for (const [du, dv] of [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ]) {
          if (B.land(B.index(u + du, v + dv))) continue;
          const sx = x + dx * (du + 1) * 0.5,
            sy = z + dy * (dv + 1) * 0.5;
          for (const [k, col, wt] of [
            [0, "#d3bf87", 2.15],
            [2, "#cfdbb8a9", 0.68],
            [4, "#77cbc291", 0.6],
          ]) {
            const a = sx + du * k,
              b = sy + dv * k;
            line(col, wt, a - dv * dx * 0.48, b - du * dy * 0.48, a + dv * dx * 0.48, b + du * dy * 0.48);
          }
        }
    }
    for (let i = 0; i < B.width; i++)
      text(left + dx * (0.5 + i), i === 8 ? H - 7 : 15, String.fromCharCode(65 + i), "#d2cb9fbe");
    for (let j = 0; j < B.height; j++)
      text(j === 1 ? W - 18 : 24, top + dy * (0.5 + j) + 3, 1 + j, "#d2cb9ff0");
    let [bx, by] = at(...B.xy(B.gate));
    box(bx + 4, 0, 18, by, "#886944", ink);
    for (let y = 0; y < by; y += 4) box(bx + 5, y, 16, 2.9, "#c2a272");
    for (const x of [bx + 2, bx + 21]) {
      box(x, 0, 3, by, "#edd6a3", dark);
      dot(x + 1, by - 3, 3.3, gilt, dark);
    }
    const tree = (x, y, s = 1) => {
      box(x - s, y - 6 * s, 2 * s, 6 * s, "#59412b");
      dot(x, y - 7 * s, s * 5, "#396b48", "#152e29");
      dot(x - 1 * s, y - 8 * s, s * 3.55, "#6d985b");
      dot(x - 2 * s, y - 9 * s, s * 1.96, "#a6bc72");
    };
    function modelTile(t, other, blocked) {
      const [x, z] = at(...B.xy(t.at)),
        [w, h] = B.sizeOf(t.k, t.r),
        a = w * dx,
        b = h * dy;
      const paint = palette[t.c],
        k = t.k;
      c.save();
      if (other) c.globalAlpha = 0.44;
      if (k === 0 || k === 17) {
        box(x + 0.4, z + 0.4, dx - 0.8, dy - 0.8, t.l > 1 ? "#bcad93" : "#b79969", "#725433");
        for (let j = 0; j < 4; j++) {
          line("#776449", 0.67, x + 1, z + 5.25 * (j + 1), x + 25, z + 5.25 * (j + 1));
          const a = x + 7 + (j % 2) * 6;
          line("#786751a6", 0.78, a, z + 5.25 * j, a, z + 5.25 * (j + 1));
        }
      }
      if (k === 10 || k === 21) {
        box(x + 1, z + 1, a - 2, b - 2, "#88a568", "#244831");
        box(x + 4, z + 3, a - 8, b - 6, "#b6ba84", "#6e8e61");
        if (t.craft?.[1] === "2" || k === 10) dot(x + 16, z + 11, 5.1, "#346d77", shell);
        tree(x + 9, z + 16, 1.12);
        tree(x + 18, z + 20, 0.73);
      } else if (k === 4) {
        box(x + 1, z + 1, a - 2, b - 2, "#895233", dark);
        for (let n = 4; n < a - 1; n += 5)
          box(x + n - 1, z + 3, 3.35, b - 6, n % 2 ? "#e6b348" : "#b6a348");
        tree(x + 7, z + b - 3);
      } else if (k === 2) {
        box(x + 1, z + 1, a - 2, b - 2, "#849684", dark);
        dot(x + 13, z + 11, 8.56, "#ddd5af", dark);
        dot(x + 13, z + 11, 6.4, "#226879", ink);
        dot(x + 12, z + 10, 3.8, "#498ea1");
        line("#ebd099", 1, x + 9, z + 10, x + 12, z + 9);
      } else if (k > 0) {
        c.save();
        c.translate(x + a * 0.5, z + b * 0.5);
        c.rotate((-t.r * Math.PI) / 2);
        const u = (t.r % 2 ? b : a) * 0.397,
          v = (t.r % 2 ? a : b) * 0.334;
        box(-u + 2, -v + 2, u * 2 + 1, v * 2 + 3, "#1124219c");
        box(-u, -v, u * 2, v * 2, "#dfc393", dark);
        if (k >= 16 && k <= 18) {
          box(-u, -v, u * 2, v * 2, "#9b9e98", ink);
          box(-u + 3, -v + 3, u * 2 - 6, v * 2 - 6, k === 17 ? "#775130" : "#555b5b", shell);
          for (const a of [-1, 1])
            for (const b of [-1, 1]) box(a * (u - 1) - 2, b * (v - 1) - 2, 4, 4, shell, dark);
        } else {
          const m = v * 0.63,
            slope = k === 1 ? Math.min(u * 0.43, v * 0.68) : u * 0.285;
          box(-u - 0.7, -v - 1, 2 * u + 1.4, v + m, paint, dark);
          poly("#0004", [-u, -v, u, -v, u, m, -u, m]);
          poly(paint, [-u, -v, u, -v, u - slope, 0, -u + slope, 0], ink);
          poly("#ffedc23b", [-u, -v, u, -v, u - slope, 0, -u + slope, 0]);
          line("#f7c892c4", 0.98, -u + 0.3, -v - 0.2, u - 0.3, -v - 0.2);
          line(shell, 0.77, -u + slope, 0, u - slope, 0);
          for (let i = 3; i < u * 2 - 1; i += 5) line("#2b1b1b88", 0.55, i - u, m, i - u, 1.2);
          box(-2, m - 0.2, 4, v - m + 0.35, dark);
          if (k === 1 || k === 7 || k === 5) box(-u * 0.5 - 1, -v - 2.3, 2.9, 5, "#f5e1be", ink);
          if (v >= 11)
            for (let i = 5; i < u; i += 6)
              for (const d of [-1, 1]) box(i * d - 1, m + 0.5, 2.57, 3.3, gilt, dark);
        }
        for (let i = 0; i < t.l - 1; i++) dot(u - 1 - 4 * i, -v + 1.2, 1.86, gilt, ink);
        c.restore();
      }
      if (B.architect.pattern(t.craft))
        poly(gilt, [x + 1, z + 5, x + 5, z + 1, x + 9, z + 5, x + 5, z + 9], ink);
      if (blocked) {
        box(x + 0.5, z + 0.5, a - 1, b - 1, "#751d25a8", "#ffa278");
        line("#ffc192", 1.86, x + 5, z + b - 5, x + a - 5, z + 5);
      }
      c.restore();
    }
    if (model.background) for (const t of model.background) modelTile(t, true, false);
    for (const t of model.tiles) {
      const skipped = trial && t.at !== B.gate && !trial.placed.has(t.at);
      modelTile(t, false, !!(skipped || block?.bad.has(t.at)));
    }
    if (block) {
      const [x, z] = at(block.left, block.top),
        a = dx * block.width,
        b = dy * block.height;
      const edge = block.reason ? "#ffa98e" : gilt;
      box(x - 1, z - 1, a + 2, b + 2, "#ffebbe0b", dark);
      box(x, z, a, b, "#fff0", edge);
      for (const u of [x, x + a]) for (const v of [z, z + b]) box(u - 2, v - 2, 4, 4, edge, dark);
    }
    const d = 17;
    for (const x of [6, W - 6])
      for (const z of [6, H - 6])
        line("#cdb784af", 0.81, x + (x === 6 ? d : -d), z, x, z, x, z + (z === 6 ? d : -d));
  }
  function render(map, model) {
    const c = map.getContext("2d", { alpha: false });
    c.save();
    c.setTransform(map.width / W, 0, 0, map.height / H, 0, 0);
    paint(c, model);
    c.restore();
  }
  return { W, H, point, render, at };
})();
