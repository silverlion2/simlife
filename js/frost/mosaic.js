"use strict";
// One pixel of the knight's own needlework becomes a cell of enamel.
// Keep the centre of the stitch frame fixed even for an off-centre design.
Art.mosaic = (() => {
  const { alloy, glaze } = Art;
  function grid(dots) {
    const n = FrostStitch.size;
    let extent = n / 2;
    const tiles = [];
    for (let i = 0; i < dots.length; i++) {
      const ink = Number(dots[i]);
      if (!ink) continue;
      const u = i % n,
        row = Math.floor(i / n),
        x = u - (n - 1) / 2,
        y = (n - 1) / 2 - row;
      extent = Math.max(extent, Math.hypot(Math.abs(x) + 0.5, Math.abs(y) + 0.5));
      // Neighbours at bottom, right, top, left, viewed from outside.
      const beside = [
        row < n - 1 ? dots[i + n] : "0",
        u < n - 1 ? dots[i + 1] : "0",
        row > 0 ? dots[i - n] : "0",
        u > 0 ? dots[i - 1] : "0",
      ].map(Number);
      tiles.push({ x, y, ink, beside });
    }
    return { tiles, extent };
  }
  // The silhouette clears both the cape medallion and the circular
  // shield, including all four corners of a completely filled pattern.
  function thread(c, d) {
    const { tiles, extent } = grid(d.dots);
    const unit = 96 / extent,
      pitch = 10;
    c.save();
    c.scale(unit, unit);
    c.fillStyle = "#21131c";
    for (const { x, y } of tiles) c.fillRect(x - 0.625, y - 0.625, 1.25, 1.25);
    const h = FrostStitch.size * 0.5;
    c.translate(-h, h);
    c.scale(1 / pitch, -1 / pitch);
    FrostFlagstaffArt.stitches(c, d.dots, pitch);
    c.restore();
  }
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const normals = [];
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) {
      const slope = 0.191;
      const z = 1 / Math.hypot(x * slope, y * slope, 1);
      normals.push([x * slope * z, y * slope * z, z]);
    }
  function inlay(f, d, frame, radius, base) {
    const { tiles, extent } = grid(d.dots);
    const unit = (radius * 0.825) / extent,
      n = FrostStitch.size;
    const tones = FrostStitch.colors.map((c) => glaze(parseInt(c.slice(1) || "0", 16)));
    const shadow = alloy(0x583922);
    const edge = base + 0.014,
      crown = edge + unit * 0.094;
    const { dots } = d;
    for (const { x, y, ink, beside } of tiles) {
      const face = [],
        bevel = [],
        low = [],
        local = [],
        shade = [];
      for (let j = 0; j < 4; j++) {
        const [dx, dy] = corners[j],
          rx = x + 0.5 * dx,
          ry = y + 0.5 * dy;
        const u = x + (n - 1) / 2 + dx,
          v = (n - 1) / 2 - y - dy;
        const a = beside[dx < 0 ? 3 : 1],
          b = beside[dy < 0 ? 0 : 2];
        const c = u >= 0 && u < n && v >= 0 && v < n ? Number(dots[v * n + u]) : 0;
        // Choose ONE position and normal for each connected pool at
        // this corner. In particular an L elbow has three cells sharing
        // a concave lip. A diagonal contact still consists of two beads.
        const across = +(ink === a),
          up = +(ink === b),
          diagonal = +(ink === c && (across || up) > 0);
        const nx = dx * Math.sign(1 + up - across - diagonal),
          ny = dy * Math.sign(1 + across - up - diagonal);
        const inset = a && b && c ? 0.062 : 0.109;
        face.push([(rx - nx * inset) * unit, (ry - ny * inset) * unit, crown]);
        local.push(normals[4 + nx + 3 * ny]);
        shade.push(1 - 0.082 * (Math.abs(nx) + Math.abs(ny)) + 0.017 * ny);
        bevel.push([rx * unit, ry * unit, edge]);
        low.push([rx * unit, ry * unit, base + 0.001]);
      }
      f.face(tones[ink], face, undefined, shade, local);
      for (let j = 0; j < 4; j++) {
        if (beside[j] === ink) continue;
        const k = (j + 1) % 4;
        f.face(frame, [bevel[j], bevel[k], face[k], face[j]]);
        if (!beside[j]) f.face(shadow, [low[j], low[k], bevel[k], bevel[j]]);
      }
    }
  }
  function icon(dots) {
    const { tiles, extent } = grid(dots);
    const unit = 100 / extent;
    const paths = FrostStitch.colors.map(() => "");
    for (const { x, y, ink } of tiles) paths[ink] += `M${x - 0.5} ${y - 0.5}h1v1h-1Z`;
    return `<g transform="scale(${unit})" shape-rendering="crispEdges">${paths.map((p, i) => (p ? `<path fill="${FrostStitch.colors[i]}" d="${p}"/>` : "")).join("")}</g>`;
  }
  return { grid, thread, inlay, icon };
})();
