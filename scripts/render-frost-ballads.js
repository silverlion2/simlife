"use strict";
// Build the four side-view sheets from the original mechanical rigs.
// Input is geometry only. A small orthographic CPU pass with a depth
// buffer lets the offline bake run without WebGL or a display server.
// Chromium is used solely as the project's existing WebP encoder.
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const { chromium } = require("playwright");
const create = require("./frost-ballad-models");
const root = path.join(__dirname, "..");
const out = path.resolve(process.env.FROST_BALLAD_DEST || path.join(root, "assets/frost"));
const width = 432,
  height = 320,
  foot = 296,
  columns = 6,
  poses = 24;
const scaleDefaults = { width, height, foot, origin: width / 2, samples: 2 };
const clamp = (v) => Math.max(0, Math.min(1, v));
const vertex = 9;
// Surface grain is evaluated in the animated part's local coordinates.
// A small fixed noise table avoids camera-space shimmer and frame-to-frame
// differences between the portrait bake and the game.
const grain = Float32Array.from({ length: 256 * 256 }, (_, i) => {
  const q = Math.sin(13.617 * i + 0.413) * 49072.819;
  return q - Math.floor(q);
});
function fleck(x, y) {
  return grain[(Math.floor(x) & 255) + ((Math.floor(y) & 255) << 8)];
}
function enamel(x, y) {
  const metal = fleck(2.49 * x, 2.49 * y);
  const scale = fleck(0.78 * x + 0.17 * y, 0.71 * y - 0.16 * x);
  const brush = fleck(x + 1.67 * y, 0.18 * y);
  const coarse = fleck(0.412 * x, 0.371 * y);
  return 0.546 + 0.247 * metal + 0.234 * scale + 0.239 * brush + 0.169 * coarse - (brush < 0.049 ? 0.254 : 0);
}

function kit(modules = []) {
  const canvas = () => ({
    getContext: () => ({ fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }),
  });
  const context = vm.createContext({ AbortController, console, document: { createElement: canvas } });
  for (const name of ["vendor/three-180.min.js", "js/frost/daylight.js", "js/frost/art.js", ...modules]) {
    const file = path.join(root, name);
    vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  }
  return vm.runInContext("Art", context);
}
// Slightly elevated for a clear view of shoes, fittings and the top of
// the shell. The placement origin is invariant across all 24 poses.
function geometry(Art, rig, frame) {
  const { T } = Art;
  const matrix = new T.Matrix4().makeRotationX(0.064);
  const normal = new T.Matrix3(),
    p = new T.Vector3(),
    n = new T.Vector3();
  const metal = Art.alloy(0).material,
    lit = Art.lit(0).material;
  const pieces = [];
  let left = Infinity,
    right = -Infinity,
    top = -Infinity,
    bottom = Infinity;
  rig.pose(frame);
  rig.root.updateMatrixWorld(true);
  rig.root.traverse((o) => {
    if (!o.isMesh || (rig.opaqueOnly && o.material.transparent)) return;
    const { position, color, normal: normals } = o.geometry.attributes;
    const grain = rig.weave ? (o.geometry.attributes.rest ?? position) : position;
    const density = rig.weave ?? 1;
    const v = new Float32Array(position.count * vertex);
    const world = new T.Matrix4().multiplyMatrices(matrix, o.matrixWorld);
    normal.getNormalMatrix(world);
    const glow = o.material === lit;
    const polish = o.material === metal;
    for (let j = 0; j < position.count; j++) {
      p.fromBufferAttribute(position, j).applyMatrix4(world);
      n.fromBufferAttribute(normals, j).applyMatrix3(normal).normalize();
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.max(top, p.y);
      bottom = Math.min(bottom, p.y);
      const at = j * vertex;
      v[at] = p.x;
      v[at + 1] = p.y;
      v[at + 2] = p.z;
      // Warm high key, blue contour light and small metal highlights.
      if (n.z < 0) n.negate();
      const front = clamp(-0.563 * n.x + 0.664 * n.y + 0.492 * n.z);
      const sky = clamp(0.756 * n.x + 0.621 * n.y - 0.213 * n.z);
      const edge = (1 - n.z) ** 3;
      const spec = polish
        ? 1.376 * clamp(-0.326 * n.x + 0.422 * n.y + 0.845 * n.z) ** 27 +
          0.847 * clamp(0.674 * n.x + 0.442 * n.y + 0.595 * n.z) ** 47
        : 0;
      const base = 0.137 + 0.095 * n.y + 0.037 * n.z;
      const a = glow ? 1.42 : base + front * 1.167 + sky * 0.283;
      const b = glow ? 1.42 : base + front * 1.036 + sky * 0.475;
      const c = glow ? 1.42 : base + front * 0.889 + sky * 0.837;
      const shine = glow
        ? 0
        : edge * (polish ? 0.246 : 0.128) * Math.max(0, 0.241 + n.y * 0.671 + n.x * 0.287);
      v[at + 3] = a * color.getX(j) + spec + shine * 0.49;
      v[at + 4] = b * color.getY(j) + spec * 0.848 + shine * 0.732;
      v[at + 5] = c * color.getZ(j) + spec * 0.657 + shine;
      v[at + 6] = glow ? 1 : 0;
      v[at + 7] = density * (grain.getX(j) + 0.391 * grain.getZ(j));
      v[at + 8] = density * (grain.getY(j) - 0.288 * grain.getZ(j));
    }
    pieces.push({ v, index: o.geometry.index.array });
  });
  return { left, right, top, bottom, pieces };
}
function raster(geo, scale, frame = scaleDefaults) {
  const {width,height,foot,origin,samples} = frame;
  const W=width*samples, H=height*samples;
  const depth = new Float32Array(W * H).fill(-1000);
  const color = new Float32Array(W * H * 6);
  const ratio = scale * samples;
  for (const { v, index } of geo.pieces) {
    for (let i = 0; i < v.length; i += vertex) {
      v[i] = origin * samples + ratio * v[i];
      v[i + 1] = foot * samples - ratio * v[i + 1];
    }
    for (let j = 0; j < index.length; j += 3) {
      const a = index[j] * vertex,
        b = index[j + 1] * vertex,
        c = index[j + 2] * vertex;
      const ax = v[a],
        ay = v[a + 1],
        bx = v[b],
        by = v[b + 1],
        cx = v[c],
        cy = v[c + 1];
      const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(area) < 0.001) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      const ux = (by - cy) / area,
        uy = (cx - bx) / area,
        vx = (cy - ay) / area,
        vy = (ax - cx) / area;
      for (let y = y0; y <= y1; y++) {
        let u = ux * (x0 + 0.5 - cx) + uy * (y + 0.5 - cy),
          w = vx * (x0 + 0.5 - cx) + vy * (y + 0.5 - cy);
        for (let x = x0; x <= x1; x++, u += ux, w += vx) {
          const t = 1 - u - w;
          if (u < 0 || w < 0 || t < 0) continue;
          const pixel = y * W + x,
            z = u * v[a + 2] + w * v[b + 2] + t * v[c + 2];
          if (depth[pixel] >= z) continue;
          depth[pixel] = z;
          for (let d = 0; d < 6; d++)
            color[6 * pixel + d] = u * v[a + 3 + d] + w * v[b + 3 + d] + t * v[c + 3 + d];
        }
      }
    }
  }
  // Contact shadows from the nearest depth discontinuities distinguish
  // separate overlapping arms and the gears inside a casting.
  const rgba = new Uint8ClampedArray(width * height * 4);
  const near = [-2, 2, -2 * W, 2 * W],
    far = [-6 * W - 7, 6 * W - 7, -6 * W + 7, 6 * W + 7, -12 * W, 12 * W];
  const border = [-1, 1, -W, W];
  const key = [3, 7, 12, 19, 29, 43, 59, 84].map((r) => [
    r * W + Math.round(0.84 * r),
    1.43 + (0.812 * r) / ratio,
    0.659 - 0.005 * r,
  ]);
  const gamma = (c) => 255 * Math.pow(Math.max(0, c / (1 + 0.213 * Math.max(0, c - 0.54))), 0.4545);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let j = 0; j < samples; j++)
        for (let k = 0; k < samples; k++) {
          const id = (samples * y + j) * W + samples * x + k,
            h = depth[id];
          if (h === -1000) continue;
          if (x < 2 || x > width - 3 || y < 2 || y > height - 3)
            throw Error("cropped silhouette at " + x + "," + y);
          let ao = 0,
            edge = 0;
          const offset = 6 * id;
          let factor = 1,
            rim = 0;
          if (color[offset + 3] < 0.5) {
            for (const d of near) ao += 0.115 * clamp((depth[id + d] - h - 0.418) / 2.33);
            for (const d of far) ao += 0.044 * clamp((depth[id + d] - h - 1.873) / 6.341);
            for (const d of border) if (Math.abs(depth[id + d] - h) > 3.88) edge++;
            let cover = 0;
            // Directional occlusion beneath raised arms, antlers and
            // overlapping scales. Distant blockers cast softer shadows.
            for (const [step, z, power] of key)
              if (depth[id - step] > h + z) {
                cover = Math.max(cover, power * clamp((depth[id - step] - h - z) / 2));
              }
            const scuff = enamel(color[offset + 4], color[offset + 5]);
            const cast = Math.max(0.173, 1 - ao) * (1 - cover);
            factor = scuff * cast * (edge ? Math.max(0.098, 0.468 - 0.129 * edge) : 1);
            // Catch the key on the lip just inside each worn edge.
            if (!edge && (depth[id - 2] < h - 3.71 || depth[id - 2 * W] < h - 3.71))
              rim = cast * scuff * 0.209;
          }
          r += color[offset] * factor + rim;
          g += color[offset + 1] * factor + 0.91 * rim;
          b += color[offset + 2] * factor + 0.713 * rim;
          n++;
        }
      if (!n) continue;
      const p = (y * width + x) * 4;
      rgba[p] = gamma(r / n);
      rgba[p + 1] = gamma(g / n);
      rgba[p + 2] = gamma(b / n);
      rgba[p + 3] = (255 * n) / (samples * samples);
    }
  return rgba;
}

async function bake() {
  fs.mkdirSync(out, { recursive: true });
  const Art = kit();
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: [
      "--disable-gpu",
      "--disable-webgl",
      "--disable-3d-apis",
      "--disable-software-rasterizer",
      "--disable-accelerated-2d-canvas",
    ],
  });
  try {
    const page = await browser.newPage();
    for (let i = 0; i < 4; i++) {
      if (process.env.FROST_BALLAD_ROUTE && i !== Number(process.env.FROST_BALLAD_ROUTE)) continue;
      const rig = create(Art, i);
      const clips = Array.from({ length: poses }, (_, j) => geometry(Art, rig, j));
      const extrema = (fn, name) => fn(...clips.map((c) => c[name]));
      const w = Math.max(-extrema(Math.min, "left"), extrema(Math.max, "right"));
      const top = extrema(Math.max, "top"),
        bottom = extrema(Math.min, "bottom");
      const scale = Math.min(
        1.517,
        (width / 2 - 6) / w,
        (foot - 6) / top,
        (height - foot - 5) / Math.max(1, -bottom),
      );
      const stride = columns * width * 4;
      const sheet = Buffer.alloc((stride * height * poses) / columns);
      for (let j = 0; j < poses; j++) {
        const row = raster(clips[j], scale);
        const start = Math.floor(j / columns) * stride * height + (j % columns) * width * 4;
        for (let k = 0; k < height; k++)
          sheet.set(row.subarray(k * width * 4, (k + 1) * width * 4), start + k * stride);
      }
      const image = await page.evaluate(
        ({ pixels, w, h }) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const bytes = atob(pixels),
            rgba = new Uint8ClampedArray(bytes.length);
          for (let k = 0; k < bytes.length; k++) rgba[k] = bytes.charCodeAt(k);
          c.getContext("2d").putImageData(new ImageData(rgba, w, h), 0, 0);
          return c.toDataURL("image/webp", 0.924).split(",")[1];
        },
        { pixels: sheet.toString("base64"), w: width * columns, h: (height * poses) / columns },
      );
      const webp = Buffer.from(image, "base64");
      if (webp.toString("ascii", 8, 12) !== "WEBP") throw Error("WebP encoder missing");
      const file = "ballad" + i + ".webp";
      fs.writeFileSync(path.join(out, file), webp);
      console.log(file, Math.ceil(webp.length / 1024) + " KiB", JSON.stringify({ scale, w, top, bottom }));
      Art.release(rig.root);
    }
  } finally {
    await browser.close();
  }
}
module.exports = { kit, geometry, raster, width, height, foot };
if (require.main === module)
  bake().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
