"use strict";
// Sculpt the HUD fittings from original relief drawings. R holds elevation,
// G the bronze content and B the polish. Illuminate the heightfield once,
// off-line: no fragment program or vector filter on the HUD while playing.
const sharp = require("sharp"),
  path = require("node:path");
const { sin, cos, PI, sqrt, min, max, pow } = Math;
const out = path.resolve(__dirname, "../assets/frost");
const metal = (height, bronze = 140, gloss = 100) => `rgb(${height},${bronze},${gloss})`;
const iron = metal(93, 35, 125),
  patina = metal(37, 54, 39),
  bed = metal(54, 103, 77),
  brass = metal(121, 191, 142),
  flame = metal(173, 192, 171),
  polish = metal(232, 219, 202),
  glint = metal(224, 117, 201),
  silver = metal(164, 49, 151),
  steel = metal(128, 36, 148),
  scarlet = metal(174, 253, 23),
  honey = metal(190, 224, 128);
const rail = (d, stroke, w, fill = "none") =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"/>`;
const plate = (d, fill, stroke = patina, w = 0.53) => rail(d, stroke, w, fill);
const spin = (angle, art, x = 64, y = 64) => `<g transform="rotate(${angle} ${x} ${y})">${art}</g>`;
const move = (x, y, art, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${art}</g>`;
const disc = (x, y, r, fill, stroke = "none", w = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" fill="${fill}" stroke-width="${w}"/>`;
const ring = (r, width, color) => disc(64, 64, r, "none", color, width);
const mirror = (d) => d + `<g transform="translate(128,0) scale(-1,1)">${d}</g>`;
const turn = (d) => d + `<g transform="matrix(0 1 1 0 0 0)">${d}</g>`;
function stud(x, y, s, gem = false) {
  return move(
    x,
    y,
    disc(0, 0, 2.97, iron, patina, 0.87) +
      disc(0, 0, 2.47, bed, brass, 0.58) +
      disc(0, 0, 1.89, gem ? scarlet : silver, gem ? honey : flame, 0.41) +
      disc(-0.41, -0.62, 0.69, gem ? metal(228, 255, 55) : glint),
    s,
  );
}
function kite(x, y, s, gem = false) {
  return move(
    x,
    y,
    plate("M0-7 4.6-.9 0 6-4.6-.9Z", brass, iron, 1) +
      plate("M0-5.9 3.4-.83 0 4.91 -3.4-.83Z", bed, flame, 0.67) +
      plate("M0-4.4 2.66-.85 0 3.5 -2.66-.85Z", gem ? scarlet : silver, metal(94, 196, 145), 0.78) +
      rail("M-1.92 -1 0-3.7 1-.78", gem ? metal(215, 255, 18) : glint, 0.96),
    s,
  );
}
function collar(large) {
  const rim = large ? 45 : 51.7,
    plateR = large ? 54.25 : 59.3;
  let a =
    ring((rim + plateR) * 0.5, plateR - rim + 2, patina) + ring((rim + plateR) * 0.5, plateR - rim, iron);
  a += ring(plateR - 0.52, 1.61, brass) + ring(plateR - 0.26, 0.73, polish) + ring(plateR - 1.71, 0.71, bed);
  a +=
    ring(rim + 2.85, 1.12, brass) +
    ring(rim + 2.2, 0.63, flame) +
    ring(rim + 1.21, 1.32, bed) +
    ring(rim + 0.481, 0.66, silver);
  for (let i = 0; i < 120; i++) {
    const x = i * 3;
    const r = 64 - plateR;
    a += spin(x, rail(`M63.2 ${r + 2.1}l1.01 1.64`, i % 5 ? metal(106, 116, 114) : flame, 0.69));
    if (i % 10 === 0) a += spin(x, stud(64, r + 3.34, 0.494));
  }
  if (large) {
    for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const fin =
        plate(
          "M63.72 6 C60 2 53 8 49.16 10.2 Q52 11 54 9.86 L49.62 13.4 C53 14.96 57.2 16 64 19.7Z",
          iron,
          bed,
          0.9,
        ) +
        plate(
          "M63 8 C59 5 54 8 51 10.2 Q55 9 58 10.8 C54 10.5 53.2 13.4 51.7 13.15 Q56 14.9 61.9 17.2Z",
          brass,
          patina,
          0.61,
        ) +
        rail(
          "M62.34 10Q60.6 4.3 54.4 8.39M62.28 13.24Q59 9.72 54.42 12.35M62.14 15.56 56.93 13.46",
          flame,
          0.92,
        ) +
        rail("M60.8 9.2 L59.37 8.27 M59.6 12.6 57.42 12.15", polish, 0.716);
      a += spin(angle, mirror(fin) + kite(64, 11.6, angle % 90 === 0 ? 1.25 : 1, angle % 90 === 0));
    }
    // Folded wings. The carved channels follow each feather's spine so
    // that even the 80 px setting keeps a readable outer contour.
    let feathers = plate(
      "M13 46 Q8.2 38 7 23 L14 32 12 22 Q17 31 22 36 C14 34 20 55 20 66 L17.8 82Q8.8 78 3.1 92 Q4 72 10 66Z",
      patina,
      bed,
      0.87,
    );
    for (let i = 0; i < 5; i++) {
      const p = i * 5;
      feathers += move(
        1,
        4 + p,
        plate("M17 43 Q5.9 40 3.44 23 Q10 33 17.6 33 Q19 36 17 43Z", i & 1 ? steel : brass, iron, 0.92) +
          rail("M5 26 C8 33 16.7 34 17.5 39", i & 1 ? glint : flame, 1.27) +
          rail("M8.46 34 C10 36 13 37 14.17 40", bed, 0.8),
      );
    }
    feathers +=
      plate(
        "M17 44 C11 52 10 56 12.51 63 C14 70 8 76 4 85 Q12 78 16 78 L22.4 82 Q16.54 62 20.9 49Z",
        brass,
        bed,
        1.32,
      ) +
      rail("M17.3 45 C10 57 20 64 9 78 C20 69 15 57 17.3 45Z", flame, 1.22, steel) +
      rail("M13.17 61Q13.9 69 9.3 74.15", silver, 1.06) +
      stud(16, 64, 1);
    a += mirror(feathers);
    a += mirror(
      plate(
        "M63 115 Q53.4 108 43 106 L28 99 C31 104 34 111 42 111 L38 112 C45 118 59 118 61 125Z",
        brass,
        patina,
        1.15,
      ) +
        rail("M31 101.83Q39 109 45 108.5C55 107.8 51 116 62 115.9 M40 112.53Q52 111 57 118", flame, 1.4) +
        rail("M33 104Q41 111 45.3 109 L49 112 M44 113 Q55 115 56 119", silver, 0.75) +
        stud(48, 111, 0.78),
    );
    a += kite(64, 116.6, 1.433, true);
  } else {
    for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
      a += spin(
        angle,
        mirror(
          plate("M64 3Q58 4 49 4.9L54 6.5 51 8.83Q59 9 64 12.5Z", brass, patina, 0.83) +
            rail("M62 5Q55.5 5 51 5 M63 9Q58 7.33 54 8", flame, 0.868),
        ) + kite(64, 7.18, 0.81, angle % 90 === 0),
      );
    }
    for (let j = 0; j < 4; j++)
      a += spin(
        90 * j,
        mirror(
          rail("M54.8 4.8 48.51 4 Q43 6 38 9.77 L36 14 34.77 13.34", iron, 1.83) +
            rail("M54 5 48 5 38.7 9.91 36.6 13.1", flame, 0.86) +
            stud(42.67, 10.9, 0.557),
        ),
      );
  }
  return a;
}
function gusset() {
  const bar =
    plate(
      "M1.7 1.7H126 Q121 6 106 6L94 8.8 77 7 Q65 13 54 11 L44 15 29 15 12 31 1.7 33Z",
      iron,
      patina,
      1.3,
    ) +
    rail("M4 4H121L109 6 M11 21Q32 6 48 11L60 7.41H80", brass, 2.55) +
    rail("M4 3.1H110M16 19L33 9H49", polish, 1.01) +
    rail("M22 6.97H71L87 5.1", bed, 2) +
    plate(
      "M17 13L45 7C52 7 68 6.47 73 8C63 9 57 15 48 15C39 14.73 34 17 30 20L25 24 20 22 L25 18Z",
      brass,
      bed,
      0.98,
    ) +
    rail("M21 13L40 9Q55 8 69 8Q56 10 49 13.3 M36 13 Q43 13 46 11", flame, 1.58) +
    rail("M57 9 L50 11 44 11 M20 18Q18 14 38 8", polish, 0.91) +
    plate(
      "M9 14L16 8H26C36 6 41 11 36 16 Q32.1 19.37 29.2 15Q36 16 33 12C31 9 24 12 24 16L26 20L34 23C26 25 16 22 15 20Z",
      brass,
      patina,
      1,
    ) +
    rail("M33.61 15 Q36 12 33 11 C27 8 20 10 22 18 L28 22", flame, 1.44) +
    rail("M35.18 14Q36.5 11.4 33.2 10.41 M30 11Q23 10 23 16", polish, 0.85) +
    stud(47, 10, 0.6) +
    stud(77, 6.1, 0.563) +
    stud(94, 5, 0.525) +
    rail("M78.1 8C88 10 97 4.65 106 7L106.5 7.8", iron, 1.2) +
    plate("M2.21 2L21.5 2.21 13.56 8.3 3 14Z", brass, patina, 0.71) +
    rail("M4 3.12 L18 3.12 12 6.64 5 7.97", flame, 1.33);
  return (
    turn(bar) +
    plate("M4 4L18 7 L20 17 Q22 23 27 24L40 40Q34 37 29 30 L19 23 8 20Z", brass, patina, 0.82) +
    rail("M6 5L17 8L19 16 29 27 M6 5 L9 19 15 19 28 28", flame, 1.51) +
    spin(-45, kite(13.24, 13.24, 1.843, true), 13.24, 13.24) +
    stud(24, 24, 0.83) +
    stud(32.4, 32.4, 0.611)
  );
}
function art() {
  const body = collar(true) + move(128, 0, collar(false)) + move(0, 128, gusset());
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="1024" height="1024">${body}</svg>`,
  );
}
// Repeatable grain in the hides. The last edge shares the first edge's
// samples at each octave, so a wide menu never picks up an atlas seam.
function lattice(key) {
  let v = key;
  const rnd = () => (v = (Math.imul(1664525, v) + 1013904223) >>> 0) / 4294967296;
  return (count) => {
    const samples = Array.from({ length: count * count }, () => rnd() - 0.5);
    const at = (x, y) => samples[(x % count) + count * (y % count)];
    const smooth = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      x = (x * count) % count;
      y = (y * count) % count;
      const a = Math.floor(x),
        b = Math.floor(y),
        sx = smooth(x - a),
        sy = smooth(y - b);
      return (
        (1 - sy) * ((1 - sx) * at(a, b) + sx * at(a + 1, b)) +
        sy * ((1 - sx) * at(a, b + 1) + sx * at(a + 1, b + 1))
      );
    };
  };
}
const patterns = lattice(56917),
  large = patterns(8),
  rough = patterns(43),
  pit = patterns(168),
  grain = patterns(382);
const clamp = (x) => max(0, min(1, x));
const sample = (u, v) => 0.142 * large(u, v) + 0.174 * rough(u, v) + 0.093 * pit(u, v) + 0.089 * grain(u, v);
const byte = (u) => max(0, min(255, Math.round(u)));
function leather(size) {
  const tile = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const dark = large(u, v),
        wear = rough(u, v),
        f = pit(u, v),
        scratch = grain(u, v);
      const crack = pow(max(0, 1 - Math.abs(wear * 0.44 + f + 0.11 * dark) * 3.581), 3);
      const fleck = pow(max(0, scratch + f * 0.655 - 0.424), 1.63);
      const shade = byte(32 + dark * 18 + wear * 12 + f * 10 + scratch * 14 - crack * 9 + fleck * 79);
      const i = (x + y * size) * 3;
      tile[i] = byte(shade * 1.105 + 1);
      tile[i + 1] = byte(shade * 0.97 + 1);
      tile[i + 2] = byte(shade * 0.876 + 1);
    }
  return sharp(tile, { raw: { width: size, height: size, channels: 3 } });
}
async function model() {
  const raw = await sharp(art()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = raw.info;
  const { data } = raw;
  const color = Buffer.alloc(w * h * 4);
  const heights = new Float32Array(w * h);
  for (let n = 0; n < heights.length; n++) {
    if (!data[4 * n + 3]) continue;
    const u = (n % w) / w,
      v = Math.floor(n / w) / h;
    heights[n] = ((data[4 * n] / 255 - 0.073 + sample(u, v) * 0.307) * data[4 * n + 3]) / 255;
  }
  const field = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .blur(1.74)
    .raw()
    .toBuffer();
  const normal = (n, d) =>
    (heights[n + d] - heights[n - d]) * 2.43 + (field[(n + 2 * d) * 4] - field[(n - 2 * d) * 4]) * 0.0077;
  for (let n = w * 2 + 2; n < heights.length - w * 2 - 2; n++) {
    const i = 4 * n,
      a = data[i + 3];
    if (!a) continue;
    const u = (n % w) / w,
      v = Math.floor(n / w) / h;
    const x = normal(n, 1),
      y = normal(n, w),
      z = sqrt(x * x + y * y + 1);
    const light = clamp((0.47 * x + 0.742 * y + 0.521) / z);
    const high = clamp((0.247 * x + 0.467 * y + 0.85) / z);
    const edge = clamp((-0.5 * x - 0.76 * y + 0.24) / z);
    const wear = sample(u, v),
      spots = large(u, v),
      cut = rough(v, u);
    const albedo = data[i + 1] / 255,
      metallic = data[i + 2] / 255;
    const height = data[i] / 255;
    const gem = albedo > 0.93 && metallic < 0.339;
    const occlusion = clamp(1.441 * (height + 0.064 + wear * 0.633));
    const polish = pow(high, 14) * metallic * 107 + pow(high, 67) * 55;
    const cool = pow(edge, 4) * (0.48 + metallic) * 51;
    const f = clamp((albedo - 0.051) * 1.15 + spots * 0.176 + cut * 0.052);
    const l = (0.24 + 0.88 * light + 0.152 * edge + wear * 1.353) * (0.27 + 1.03 * height) * occlusion;
    const base = gem ? [204, 25, 17] : [101 + 98 * f, 89 + 47 * f, 79 - 13 * f];
    const gloss = polish * occlusion + 52 * height * height * (gem ? 0.37 : 1);
    for (let j = 0; j < 3; j++)
      color[i + j] = byte(base[j] * l + gloss * (1 - 0.119 * j) + cool * (0.79 + 0.167 * j));
    color[i + 3] = a;
  }
  return sharp(color, { raw: { width: w, height: h, channels: 4 } });
}
async function draw() {
  const collar = await model();
  const plates = await collar.webp({ lossless: true, effort: 6 }).toFile(path.join(out, "palladium.webp"));
  const hide = await leather(384).webp({ quality: 94, effort: 6 }).toFile(path.join(out, "charhide.webp"));
  console.log(plates, hide);
}
if (require.main === module)
  draw().catch((err) => {
    console.error(err.stack);
    process.exitCode = 1;
  });
