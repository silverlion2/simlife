"use strict";
// Convert a crop of the game's own framebuffer to a fixed size painting.
// Every canvas here is local. The album never has to fetch a texture.
const FrostPigment = (() => {
  const G = FrostGallery,
    { width: w, height: h } = G;
  const clamp = (x, l = 0, r = 1) => Math.min(r, Math.max(l, x));
  function canvas(width = w, height = h) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    return c;
  }
  function place(source, v) {
    const { width: sw, height: sh } = source;
    const scale = Math.min(sw / w, sh / h) / clamp(v.zoom, 1, 3);
    const width = w * scale,
      height = h * scale;
    // Offsets are fractions of the source, so dragging works through every
    // aspect ratio including a square viewport and a 32:9 landscape.
    v.x = clamp(v.x, width / (2 * sw), 1 - width / (2 * sw));
    v.y = clamp(v.y, height / (2 * sh), 1 - height / (2 * sh));
    return { left: v.x * sw - width * 0.5, top: v.y * sh - height * 0.5, width, height };
  }
  function project(target, source, v) {
    const { left, top, width, height } = place(source, v);
    const ctx = target.getContext("2d", { alpha: false });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, left, top, width, height, 0, 0, target.width, target.height);
    return { width, height };
  }
  function capture(source, v) {
    const c = canvas();
    project(c, source, v);
    return G.pack(c.getContext("2d").getImageData(0, 0, w, h).data);
  }
  function tones(o) {
    const pixels = G.unpack(o.ink);
    if (!pixels) throw Error("画作不完整");
    const tc = o.medium;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      const grey = 0.268 * r + 0.642 * g + 0.09 * b;
      const l = grey / 255;
      if (tc === 0) {
        // Keep low violet and cyan glows distinct on cold night scenes.
        const lift = 6 * l * (1 - l);
        pixels[i] = r + (r - grey) * 0.095 + lift;
        pixels[i + 1] = g + (g - grey) * 0.087 + lift;
        pixels[i + 2] = b + (b - grey) * 0.078 + 1.51 * (1 - l);
      } else if (tc === 1) {
        pixels[i] = 9 + Math.pow(l, 0.78) * 253 + 0.138 * (r - grey);
        pixels[i + 1] = 5 + Math.pow(l, 0.94) * 228 + 0.094 * (g - grey);
        pixels[i + 2] = 8 + Math.pow(l, 1.23) * 184 + 0.084 * (b - grey);
      } else {
        pixels[i] = 8 + Math.pow(l, 1.39) * 226 + 0.068 * (r - grey);
        pixels[i + 1] = 14 + Math.pow(l, 0.89) * 234 + 0.096 * (g - grey);
        pixels[i + 2] = 30 + Math.pow(l, 0.72) * 216 + 0.137 * (b - grey);
      }
    }
    return pixels;
  }
  function paint(o, scale = 4) {
    const pixels = tones(o);
    const paper = canvas();
    paper.getContext("2d").putImageData(new ImageData(pixels, w, h), 0, 0);
    if (scale === 1) return paper;
    const sheet = canvas(w * scale, h * scale);
    const ctx = sheet.getContext("2d", { alpha: false, willReadFrequently: true });
    ctx.drawImage(paper, 0, 0, sheet.width, sheet.height);
    // The first pass follows edges in the original scene, with shorter
    // strokes near silhouettes. The second picks out small specular details.
    let seed = 0x7ec6b;
    const next = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const light = (i) => pixels[i] * 0.25 + pixels[i + 1] * 0.625 + pixels[i + 2] * 0.125;
    for (const broad of [true, false]) {
      const strokes = broad ? 5580 : 13872;
      ctx.globalAlpha = broad ? 0.27 : 0.42;
      for (let j = 0; j < strokes; j++) {
        const a = Math.floor(next() * (w - 2)) + 1,
          b = Math.floor(next() * (h - 2)) + 1;
        const x = (a + 0.27 + next() * 0.46) * scale,
          y = (b + 0.27 + next() * 0.46) * scale;
        const i = (b * w + a) * 4;
        const dx = light(i + 4) - light(i - 4),
          dy = light(i + 4 * w) - light(i - 4 * w);
        const d = Math.sqrt(dx * dx + dy * dy);
        const r = (d < 6 ? -0.63 : Math.atan2(dx, -dy)) + (next() - 0.5) * (broad ? 0.77 : 1.34);
        const stretch = ((broad ? 2.71 : 1.06) * scale * (0.64 + next() * 0.72)) / (1 + d * 0.012);
        const rx = Math.cos(r) * stretch,
          ry = Math.sin(r) * stretch;
        const rise = (broad ? 0.33 : 0.237) * (0.65 + next() * 0.72);
        const v = (next() - 0.51) * (broad ? 14 : 23);
        ctx.fillStyle =
          "rgb(" + (pixels[i] + v) + "," + (pixels[i + 1] + v) + "," + (pixels[i + 2] + v) + ")";
        ctx.beginPath();
        ctx.moveTo(x - rx, y - ry);
        ctx.lineTo(x - ry * rise - rx * 0.21, y + rx * rise - ry * 0.21);
        ctx.lineTo(x + rx, y + ry);
        ctx.lineTo(x + ry * rise + rx * 0.52, y - rx * rise + ry * 0.52);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    const cloth = ctx.getImageData(0, 0, sheet.width, sheet.height);
    const data = cloth.data;
    let i = 0;
    for (let y = 0; y < sheet.height; y++) {
      const ny = ((y + 0.5) / sheet.height) * 2 - 1,
        yy = ny * ny;
      for (let x = 0; x < sheet.width; x++, i += 4) {
        const nx = ((x + 0.5) / sheet.width) * 2 - 1;
        const grain = (next() - 0.5) * 9.8 + (x & 1 ? 1.18 : -1.18) + (y & 1 ? 1.37 : -1.37);
        const lift = 1 - 0.049 * (nx * nx + yy) ** 2;
        data[i] = data[i] * lift + grain;
        data[i + 1] = data[i + 1] * lift + grain;
        data[i + 2] = data[i + 2] * lift + grain;
      }
    }
    ctx.putImageData(cloth, 0, 0);
    return sheet;
  }
  return { capture, project, place, paint };
})();
