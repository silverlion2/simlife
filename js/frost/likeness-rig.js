"use strict";
// The portrait, the head on the articulated knight and the HUD medallion
// share one sculpt. Helpers below work in thousandths of a model unit.
// The face points along local +Z. No mount, hit box or guard moves here.
Art.likeness = (() => {
  const { T, pi, tau, alloy, lit, complexion, pelt } = Art;
  const { sin, cos, abs, exp, sqrt, min, max } = Math;
  const sides = [-1, 1];
  const clamp = (x) => min(1, max(0, x));
  const cubic = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const bell = (x, w) => exp(-((x / w) ** 2));
  const band = (x, a, b) => cubic((x - a) / (b - a));
  const lerp = (a, b, k) => a + (b - a) * k;
  const shade = (tint, k) => new T.Color(tint).multiplyScalar(k).getHex();
  const mix = (tint, target, k) => new T.Color(tint).lerp(new T.Color(target), k).getHex();
  const mm = (a) => a.map((v) => v * 0.001);
  const strand = (f, paint, pts, n = 6) => f.sweep(paint, pts.map(mm), n);

  // All contiguous sheets are indexed once. Vertex paint gives cheeks,
  // follicles and the iris their detail without additional texture draws.
  function sheet(f, paint, n, m, sample, flip = false, wrap = 1, crown = false) {
    const p = [],
      idx = [],
      rgb = [],
      uv = [];
    for (let j = 0; j <= m; j++) {
      const v = j / m;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const [x, y, z, r = 1, g = r, b = r, s = u * wrap, t = v] = sample(u, v);
        p.push(0.001 * x, 0.001 * y, 0.001 * z);
        uv.push(s, t);
        rgb.push(r, g, b);
        if (i && j) {
          const a = j * (n + 1) + i,
            b = a - n - 1;
          if (crown && j === m) idx.push(b - 1, b, a);
          else if (flip) idx.push(b - 1, a, b, b - 1, a - 1, a);
          else idx.push(b - 1, b, a, b - 1, a, a - 1);
        }
      }
    }
    // A fan closes the crown. Each meridian needs its own UV at the
    // pole, but they all meet at one vertex with one surface normal.
    if (crown) {
      const last = p.length - 3 * (n + 1);
      for (let k = 0; k < 3; k++) {
        let mean = 0;
        for (let i = 0; i < n; i++) mean += p[last + 3 * i + k];
        for (let i = 0; i <= n; i++) p[last + 3 * i + k] = mean / n;
      }
    }
    attach(f, paint, p, idx, rgb, uv);
    if (crown) {
      const { n: normals } = f.parts.get(paint.material);
      for (let i = normals.length - 3 * (n + 1); i < normals.length; i += 3) {
        normals[i] = normals[i + 2] = 0;
        normals[i + 1] = 1;
      }
    }
  }
  function attach(f, paint, p, idx, rgb, uv) {
    const surface = new T.BufferGeometry();
    surface.setIndex(idx);
    surface.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    surface.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    surface.computeVertexNormals();
    f.mesh(surface, paint, 0, 0, 0);
    const colors = f.parts.get(paint.material).c;
    const start = colors.length - rgb.length;
    for (let i = 0; i < rgb.length; i++) colors[start + i] *= rgb[i];
    surface.dispose();
  }

  // Fair a sparse series of measured sections. Using the actual distance
  // between rows avoids a crease at the back of the lower jaw.
  function sampleAt(rows, y) {
    let r = 1;
    while (r < rows.length - 1 && rows[r][0] < y) r++;
    const a = rows[r - 1],
      b = rows[r],
      p = rows[max(r - 2, 0)],
      q = rows[min(r + 1, rows.length - 1)];
    const span = b[0] - a[0],
      t = clamp((y - a[0]) / span);
    return a.slice(1).map((v, i) => {
      const k = i + 1;
      const left = (b[k] - p[k]) / (b[0] - p[0]),
        right = (q[k] - v) / (q[0] - a[0]);
      return lerp(v, b[k], cubic(t)) + span * t * (1 - t) * lerp(left, -right, t);
    });
  }

  // Section heights, half widths, front and back surfaces. The chin
  // rounds under and overhangs the neck. The skull extends behind the jaw.
  const skull = [
    [-177, 0.7, 117.2, 115.8],
    [-173, 30.7, 139.5, 78],
    [-166, 48.7, 149.9, 47],
    [-151, 69.8, 154.1, 10],
    [-135, 86.7, 152.7, -27],
    [-121, 97.6, 153.1, -62],
    [-97, 107.3, 159.9, -107],
    [-68, 113.2, 160.5, -141],
    [-36, 128, 157, -166],
    [-14, 132, 153, -177],
    [14, 131, 151, -181],
    [37, 132, 155, -181],
    [73, 133, 154, -176],
    [110, 126, 143, -162],
    [143, 107, 118, -142],
    [172, 76, 74, -105],
    [189, 38, 26, -65],
    [194, 0.6, -18, -19],
  ];
  // Width, jaw, cheek strength and height, skull height, brow and lip.
  const builds = [
    [0.979, 0.977, 16.45, -27.6, 1.018, 16.13, .931],
    [0.934, 0.91, 11.75, -31.5, 1.039, 11.48, 0.904],
    [0.994, 0.963, 11.75, -34, 1.005, 9.7, 1.11],
    [0.962, 0.917, 18.25, -21.1, 1.024, 13.26, 0.96],
    [1.044, 0.989, 13.11, -29, 1, 14.69, 1.04],
    [0.929, 0.857, 11.51, -24, 1.012, 7.83, 1.128],
  ];
  // The cheek pad, jaw angle and chin are separate landmarks. Narrowing
  // the whole lower half turns every profile into the same pointed jaw.
  // Buccal fullness, mandibular breadth, chin half width and projection.
  const planes = [
    [3.1, 5.7, 43, 11.3],
    [6.7, 2.9, 32, 8.6],
    [8.6, 6.7, 38, 8.8],
    [2.8, 2.1, 36, 10.4],
    [5.6, 5.8, 41, 10.8],
    [6.3, 1.8, 31, 7.8],
  ];
  // Wing placement, length, bridge height, width, upper bridge and tip.
  const noses = [
    [23.8, -50.4, 36.1, 17.4, 3.2, 25.3],
    [20.8, -52.8, 36.2, 16.47, 8.1, 24.6],
    [28.1, -46.2, 25.7, 21, -1, 23.7],
    [23.76, -45.8, 26.4, 21, -2, 30.6],
  ];
  // Width of eye, lift, centre, upper and lower lid heights.
  const eyes = [
    [25.14, 1.68, 3.5, 9.263, 6.761],
    [25.62, 3.753, 4.12, 9.671, 7.111],
    [24.63, 1.198, 3.26, 8.391, 6.394],
    [25.12, 2.31, 3.586, 10.431, 7.69],
    [25.37, -3.428, 3.95, 9.562, 6.654],
  ];
  // Allocate rows by visible curvature. Directly sampling the underside
  // of the ala lets the nostril sit inside the continuous nose surface.
  const facialRings = [
    [0, -177], [.061, -157], [.142, -121], [.219, -94],
    [.283, -77], [.354, -64], [.419, -51], [.479, -34],
    [.561, -9], [.646, 13], [.741, 46], [.818, 94],
    [.913, 155], [.972, 187], [1, 194],
  ];
  // The nostril is a tapering recess under the tip. Its outer end
  // curls upward into the ala. Use these same axes for the cartilage,
  // the interior shadow and the rim that moves when breathing.
  const nostrilY = (r) => -12.53 + 2.65 * r + 0.72 * bell(r - 0.21, 0.51);
  const nostril = (r, h) => (2.71 - 0.41 * r) * r * r + (4.48 - 0.76 * r) * h * h;
  function maps(v, studio) {
    const [breadth, jaw, cheek, high, sy, brow, lip] = builds[v.face];
    const [buccal, angle, chinWidth, prominence] = planes[v.face];
    const [wing, tip, reach, width, hook, point] = noses[v.nose];
    const [half, tilt, level, top, bottom] = eyes[v.eyes];
    const mid = breadth * 56.81;
    const skin = FrostLikeness.tones.skin[v.skin],
      hair = FrostLikeness.tones.tint[v.tint];
    const age = [0, 0.31, 1][v.age],
      mouth = [58.7, 56.98, 58.73, 61.47, 59.31, 57.29][v.face] * breadth;
    const dental = [5.17, 4.27, 6.51, 4.19, 4.28, 4.342][v.face];
    const corner = [-0.66, 0.43, 1.13, -1.32, -0.74, 1.54][v.face] - age * 1.196;
    const tiltLip = [0.94, -1.31, 1.41, 1.17, -1.47, -1.07][v.face];
    const mouthY = (x) => {
      const a = abs(x), axis = x / mouth;
      // The upper lip closes over the centre. Its outer corners lose
      // volume unevenly and never form a ruler-straight seam.
      const centre = 1.131 * sin(0.946 * v.face) - 1.17 * tiltLip;
      const depth = [1.324, 1.271, 1.09, 1.156, 0.951, 1.252][v.face];
      const pillow = 0.853 * bell(a - 18.31 - tiltLip * axis, 13.42);
      const edge = (corner + tiltLip * (axis + 0.177)) * axis * axis;
      return -97.83 - depth * 1.19 * bell(x - centre, 11.784) + pillow
        - 0.625 * bell(a - 37.8, 10.923) + 0.274 * sin(x * 0.148 - v.face) * bell(a - 28, 22)
        + edge + 0.466 * tiltLip * axis + 0.172 * sin(x * 0.267 + v.face * 0.816);
    };
    function section(y) {
      const [w, front, back] = sampleAt(skull, y);
      // Round the cheek into the angle behind the mouth. Taper each
      // corner of the chin before the head meets the existing neck.
      const base = w * breadth * (1 + (jaw - 1) * bell(y + 122, 56));
      let span = base;
      if (y < -24 && y > -175) {
        const anglePad = angle * bell(y + 93, 39) + 0.44 * buccal * bell(y + 62, 27);
        const bevel = (39 - chinWidth) * 0.73 * bell(y + 146, 23);
        span += (anglePad - bevel) * band(y, -175, -151) * band(y, -24, -53);
      }
      return [span, (front + back) / 2, (front - back) / 2, base];
    }
    const neck = (y) => min(1, band(y, -172, -137));
    const round = (k, y) => k + 0.61 * k * (1 - k) * band(y, 162, 55) * neck(y);
    const fold = (y) => wing + 8 - (y - tip + 5) * 0.642 - 0.0051 * (y + 70) ** 2;
    function face(x, y) {
      const a = abs(x),
        d = a - mid;
      const side = x / 100;
      // Ease the medial brow into the glabella. The lateral arch turns
      // down with the temple while the socket continues underneath it.
      const browY = y - 23.8 - d * 0.132 + 0.0046 * d * d - 1.67 * side;
      const ridge = (brow + 1.36) * bell(d + 5, 49) * bell(browY, 18.34)
        + 2.39 * bell(d + 16, 24) * bell(browY + 2.81, 12.89)
        + 4.17 * bell(x, 22.41) * bell(y - 30.84, 19.27)
        - 1.13 * bell(d - 8, 28) * bell(browY + 11, 5.41);
      // Twin oblique furrows along the inner ends of the brows.
      const frown = bell(y-34, 19.2) * (
        1.72 * bell(a-18,10.2) - (0.963 + 1.28 * age) * bell(a-9 - (y-26)*0.109, 5.91)
      );
      const temple = -7.03 * bell(a - 107, 19) * bell(y - 22, 31);
      // A sharp medial socket curves away from the nasal root. At
      // the outside corner there is a broader bony rim and a small,
      // oblique pad directly below the orbital floor.
      const orbitY = y - level - d * .043;
      const orbit = -(v.eyes === 2 ? 18.9 : 14.73) * bell(d, 37.63) * bell(orbitY, 18.73)
        - 4.67 * bell(d + 18.67, 13.63) * bell(orbitY + 1.14, 12.94)
        + 6.37 * bell(d - 31.84, 15.63) * bell(orbitY + 2.452, 21.31);
      const tear = -(2.74 + 1.75 * age) * bell(d + 15.42, 18.91) * bell(y + 15.18 + d * .392, 7.85);
      const bag = bell(d + 3.9, 24.7) * (
        (2.71 + age*1.93) * bell(y + 9.6 - d*.114, 6.71)
        - (1.67 + age*1.082) * bell(y + 17.21 - d*.091, 5.346)
      );
      // Separate the oblique cheek ridge from the softer pad beneath it.
      // A little irregularity at the corner carries through to the lip.
      const pad =
        cheek * 0.736 * bell(a - 77, 40.8) * bell(y - high - d * 0.213, 28.54) +
        (2.43 + cheek * 0.097) * bell(a - 86, 30.3) * bell(y - high - d * 0.36, 19.66) +
        (3.19 + buccal * (1 - 0.61 * age) + 0.86 * side) *
          bell(a - 63 - 0.287 * (y + 65), 36.8) * bell(y + 61 - d * 0.304 + side, 39);
      // The relatively flat masseter at the rear of the jaw is distinct
      // from the cheek and from the diagonal muscle meeting the lip.
      const masseter = (4.138 + 1.138 * age) * bell(a - 104 - (y + 81) * .095, 22) * bell(y + 84, 41);
      const cheekLine = (3.324 - .805 * age) * bell(a - 69 - (y + 69) * .539, 16.53) * bell(y + 68, 32.56);
      const hollow = -(9.57 - buccal * 0.72 + age * 5.23 + (v.face === 3 ? 3.17 : 0)) *
        bell(a - 88 - (y + 76) * .293, 27.9) * bell(y + 76, 36.2);
      const trough = -(1.76 + age * 3.15) * bell(a - fold(y), 8.41) * bell(y + 79, 28);
      // Direct the nasal bones out of a recessed nasion. Build the
      // two lateral cartilages, soft tip, septum and alar grooves in
      // the same skin so their planes read under raking light.
      const shift = (1.76 - .31 * v.nose) * bell(y+21, 25);
      const bridge = bell(x - shift, width + 1.47 + 3.57*bell(y+38,12.4));
      const root = 6.47 * bell(x, 18.87) * bell(y - 14.97, 13.66);
      const bone = reach * (.58 * bell(y + 23.4, 34.9) + .351 * bell(y + 36, 40.2));
      const tipY = y - tip;
      const dorsum = bone + hook * bell(y + 16, 16.53) + (v.nose === 3 ? 0.73 : 2.4) * bell(tipY - 14, 10);
      // A bony bridge that continues all the way to the lip flattens
      // the philtrum. Stop it behind the soft foot of the columella.
      const spine = dorsum * bridge * band(tipY, -27, -9) - root;
      // The paired domes soften the tip in front view. Interrupt the
      // bridge just above them, then turn back sharply under the tip.
      const nose = point * 0.989 * bell(tipY, 15.87) * bell(x, width * 1.191)
        + 2.93 * bell(tipY + 1.27, 9.47) * bell(a - 7.83, 7.44)
        - (v.nose === 3 ? 1.57 : 0.67) * bell(x, width * 0.89) * bell(tipY - 13.9, 6.6)
        - 0.77 * bell(x, 4.79) * bell(tipY, 8.859);
      const ala = a - wing;
      const flares = (15.74 + .103 * wing) * bell(ala, 13.34) * bell(tipY + 5.26 - ala*.111, 12.77)
        - 3.11 * bell(ala - 10.74 + .026 * (tipY + 6.3) ** 2, 5.27) * bell(tipY + 3.31, 10.41)
        - 2.91 * bell(ala + 7.66, 6.12) * bell(tipY - 2.71, 8.79);
      const r = (a / wing - .671) / .536;
      const funnel = abs(r) < 1.64 ? exp(-nostril(r, (tipY - nostrilY(r)) / 7.63)) : 0;
      const septum = 6.82 * bell(x, 9.41) * bell(tipY + 12.35, 7.47) - 5.79 * funnel;
      const groove = bell(y + 77.3, 11.98) * (
        2.41 * bell(a - 9.83 + (y + 78) * 0.294, 6.49)
        - 1.22 * bell(x, 7.417)
      );
      const up = y - mouthY(x);
      const lips =
        dental * bell(x, 57.19) * bell(up - 7.09, 29.72)
        + 4.719 * lip * bell(x, 51.31) * bell(up - 1.93, 19.83)
        + 2.263 * bell(a - 30.81, 16.946) * bell(up - 4.31, 16.89)
        - (3.563 + 0.423 * side) * bell(a - mouth + 0.426 * up, 8.683) * bell(up, 8.927)
        - (0.621 + age * 0.897) * bell(a - mouth - 2.916 + 0.397 * up, 5.784) * bell(up + 9.41, 12.839);
      const jaw =
        (2.24 + 0.273 * buccal) * bell(a - 66, 23) * bell(y + 116, 29.24)
        + 3.54 * bell(a - 90, 22.4) * bell(y + 109, 24.7)
        - 1.66 * bell(a - 54.45, 12.9) * bell(y+120, 18.8);
      const chin =
        (prominence + (v.face===0 || v.face===4 ? 3.378 : 1.41) * bell(a - 14.17, 13.42)) *
          bell(x + 1.32, chinWidth) * bell(y + 143 + 0.0018 * x * x, 22.76)
        - 2.83 * bell(x, 35.166) * bell(y + 121.43 - 0.0022 * x * x, 7.938);
      return (
        ridge +
        frown +
        temple +
        orbit +
        tear +
        bag +
        pad +
        cheekLine +
        masseter +
        hollow +
        trough +
        spine +
        nose +
        flares +
        septum +
        groove +
        lips +
        jaw +
        chin
      );
    }
    function depth(x, y, s = section(y)) {
      const [w, c, h] = s;
      const k = sqrt(max(0, 1 - (x / w) ** 2));
      // The scalp calls this for every lock and its finer strands. At
      // the crown the facial relief has already fallen below a micron.
      const relief = y > 101 || k <= 0.12 ? 0 : face(x, y) * band(k, 0.12, 0.73);
      return c + h * round(k, y) + relief;
    }
    const Y = (y) => sy * y;
    const roots = [109, 112, 115, 102, 111, 108, 0][v.hair] + 9.6 * age;
    function hairline(a) {
      const r = abs(a);
      const peak = v.hair === 0 || v.hair === 5 ? 3.67 : v.hair === 4 ? 6.19 : 8.41;
      const recession = (v.hair === 5 ? 6.91 : 12.7) + age*6.5;
      const fallen = v.hair === 4 ? -3.44*bell(a-.219,.174) + 2.19*bell(a+.386,.217) : 0;
      const hair = roots + recession * bell(r - .562, .282) - peak * bell(a + .051, .287) + fallen;
      const brow = lerp(hair, 68 + 4.61 * sin(6 * a), band(r, 0.54, 0.984));
      // Roll the temple back in two steps. The growth thins as it turns
      // around the front of the ear and stays out of the outer ear fold.
      const temple = lerp(brow, 21.31 + 3.69 * sin(12.63 * a), band(r, .843, 1.079));
      const taper = lerp(temple, [-9,-16,3,-12,-6,-8][v.hair], band(r, .984, 1.157));
      const ear = lerp(taper, 24.866 + 3.442 * sin(9 * a), band(r, 1.191, 1.547));
      const neck =
        [-53, -69, -62, -68, -71, -59][v.hair] -
        (v.hair === 4 ? 19.18 : 12.29) * bell(r - 2.521, 0.282) -
        15.61 * bell(r - pi, 0.323) +
        5.71 * sin(6 * a) +
        3.99 * cos(11 * a + 0.74);
      const broken = (2.43 * sin(17*a + 1.643*sin(a*4.91)) + 1.37 * cos(31 * a + 0.59) + 1.14 * sin(63 * a - 0.85))
        * (1 - 0.38 * band(r, 1.31, 0.71));
      const tuck = v.hair === 0 ? 0.126 : v.hair === 4 || v.hair === 5 ? 0.064 : 0;
      const base = lerp(ear, neck, band(r, 1.556 + tuck * 0.56, 2.104 + tuck));
      const drift = (4.83 * sin(29 * a + sin(17 * a)) + 3.87 * sin(12 * a + 1.6)) * band(r, 1.724, 2.196);
      if (v.beard < 4 || v.helm !== 2 || v.hair === 6) return base + drift + broken;
      // Full beards blend into the sideburn at both mesh resolutions.
      // Stop in front of the ear, leaving the helix and face paint clear.
      const bridge = band(r, 1.059, 1.143) * band(r, 1.362, 1.255);
      const root = -49.8 + max(0, r - 1.156) * 69.1 + 1.81 * sin(46 * a);
      return lerp(base, min(base, root), bridge) + drift + broken;
    }
    return {
      v,
      studio,
      sy,
      Y,
      section,
      depth,
      face,
      fold,
      round,
      skin,
      hair,
      hairline,
      age,
      half,
      tilt,
      level,
      top,
      bottom,
      mid,
      wing,
      tip,
      lip,
      mouth,
      mouthY,
    };
  }

  // Diffuse the skin normals across neighbouring rings, with less
  // filtering at the nostril and lip creases. No positions move, so a
  // pigment sample and the actual skin still meet on the same triangle.
  function soften(bucket, columns, rows, detail) {
    const row = (columns + 1) * 3;
    const start = bucket.n.length - row * (rows + 1);
    const from = new Float32Array(bucket.n.slice(start));
    const light = new T.Vector3(),
      neighbour = new T.Vector3();
    for (let j = 1; j < rows; j++) {
      for (let i = 1; i < columns; i++) {
        const index = row * j + i * 3;
        const k = start + index;
        if (bucket.p[k + 2] < 0.04) continue;
        const nose = bell(bucket.p[k], 0.041) * bell(bucket.p[k + 1] + 0.061, 0.048);
        const gain = (detail ? 0.323 : 0.218) * (1 - 0.73 * nose);
        light.fromArray(from, index);
        for (const step of [row, -row, 3, -3]) {
          neighbour.fromArray(from, index + step);
          light.addScaledVector(neighbour, gain);
        }
        light.normalize().toArray(bucket.n, k);
      }
    }
  }

  // The UVs split at the nape. Share a normal across the two copies
  // of each seam point so that the lighting can travel across it.
  function closeRings({ n }, first, cols, rows) {
    const normal = new T.Vector3();
    for (let j = 0; j <= rows; j++) {
      const a = first + j * (cols + 1) * 3, b = a + cols * 3;
      normal.set(n[a] + n[b], n[a + 1] + n[b + 1], n[a + 2] + n[b + 2]);
      if (normal.lengthSq() < 1e-12) continue;
      normal.normalize().toArray(n, a);
      normal.toArray(n, b);
    }
  }

  function carve(f, m) {
    const { v, skin, section, depth, mid, level, fold, wing, tip, age, Y, studio } = m;
    const n = studio ? 136 : 56,
      rows = studio ? 82 : 32;
    const follicles = new T.Color(v.beardTone ? FrostLikeness.tones.beardTone[v.beardTone] : m.hair);
    const complexionColor = new T.Color(skin);
    const stubble = ["r", "g", "b"].map((k) => Math.min(2.34, follicles[k] / complexionColor[k]));
    // Keep the measured face sections during construction. Eyelids,
    // lips and pigments all blend into the very polygons we draw.
    const cheeks = [];
    const roots = [];
    let vertex = f.parts.get(complexion(0).material)?.p.length ?? 0;
    const chin = vertex;
    const weights = [];
    let s, y;
    sheet(f, complexion(skin), n, rows, (u, t) => {
      // Spend most columns on the front third and align face features
      // with the same cross section regardless of camera distance.
      const r = 2 * u - 1,
        angle = pi * (0.354 * r + 0.253 * r * abs(r) + 0.393 * r ** 3);
      if (!u) {
        y = studio ? sampleAt(facialRings,t)[0] : -177 + 371 * (.79 * t + .21 * t ** 3);
        s = section(y);
      }
      const [w, c, h] = s,
        k = cos(angle),
        x = sin(angle) * w,
        a = abs(x);
      const z = k > 0 ? depth(x, y, s) : c + h * k;
      if (y > -174 && y < 172) {
        if (!u) cheeks.push({ y, row: [] });
        if (k > 0) cheeks.at(-1).row.push([x, z, vertex]);
      }
      vertex += 3;
      const front = band(k, 0.115, 0.645);
      if (v.hair !== 6 && v.helm === 2 && !t) roots.push(m.hairline(angle));
      const cast = roots.length
        ? .241 * band(y, roots[Math.round(u*n)] - 24, roots[Math.round(u*n)] + 6)
        : 0;
      // Only the skin of this face is marked for close-up grain.
      // Fade into smooth eyelids, lips, paint and beard roots.
      const grainWeight = front * (1-.89*bell(a-mid,31)*bell(y-level,17)) *
        (1-.78*bell(y+100,14)*bell(x,48));
      weights.push(grainWeight);
      const blush = bell(a - 76, 48) * bell(y + 42 - (a - 72) * 0.241, 34.6);
      const flush =
        front *
        (1-.318*band(v.skin,3,7)) *
        (.141*blush + .152*bell(x,33)*bell(y-tip,24.9) + .121*bell(a,52)*bell(y+98,19));
      const socket = bell(a - mid, 41) * bell(y - level - (a - mid) * 0.086, 19.8);
      // The lid and the globe carry their own shadow. On the orbital
      // floor leave room for the cool fill, especially on younger faces.
      const lid = (.084 + age*.147)*bell(a-mid+5,30.19)*bell(y+13+(a-mid)*.047,9.63);
      // The jaw is cooler and the sun-facing bridge and cheek are more
      // vascular. Keep the shoulders of each hue broad and irregular.
      const cool = front*(.631*bell(y+126,31.89)*bell(a-39,72) + .491*bell(a-117,23)*bell(y+14,61));
      const sun = front*(.841*bell(y-79.34,37)*bell(x,83) + .442*blush);
      const capillary = (.332*sin(.331*x+.211*y)+.286*cos(.47*y-.327*x)+.091*sin(.737*y+.097*x))*(flush+.069*sun);
      const nasolabial = bell(a - fold(y), 7.53) * bell(y + 76, 28);
      const nose = bell(a - wing * 0.67, 9) * bell(y - tip + 12 - (a - wing * 0.67) * 0.31, 5.86);
      let beard = 0;
      if (v.beard && y < -14 && k > -0.33) {
        const lip = front * bell(a - 27.4, 25.2) * bell(y + 82 + (a - 19) * 0.177, 10.1);
        const jaw = band(y, -37 - 58 * bell(x, 69), -66 - 52 * bell(x, 73)) * band(k, -0.3, 0.44);
        if (v.beard === 1) beard = (jaw + lip * 0.682) * (0.334 + 0.074 * sin(1.112 * x + 0.68 * y));
        else {
          const goatee = front * band(a, 64, 38) * band(y, -106, -121);
          const root = v.beard === 2 ? 0 : v.beard === 3 ? goatee : jaw;
          beard = 0.244 * root + 0.191 * lip;
        }
      }
      const creases =
        (.54 + .46*age) *
        bell(x, 77) *
        (0.112 * bell(y - 62 - cos(0.051 * x) * 1.6, 2.1) + 0.098 * bell(y - 76 + 0.0007 * x * x, 2.4));
      // A deterministic grain, decorrelated across rows. A pair
      // of periodic waves here made diagonal streaks on the forehead.
      const seed = studio ? sin(x*.753431+y*17.159)*4321.6319 : 0;
      const grain = studio ? .061 * (seed - Math.floor(seed) - .5) : 0;
      const dark =
        1 -
        cast -
        0.157 * bell(y + 168, 20) -
        0.194 * bell(y + 125, 41) * (1 - front) -
        0.18 * bell(y - 144, 56) -
        front *
          ((.179 + .126 * age) * socket +
            (0.048 + 0.061 * age) * bell(y + 74, 31.13) * bell(a-85, 36.18) +
            .229 * nose +
            (0.065 + 0.16 * age) * nasolabial +
            .168 * bell(a - m.mouth, 6.39) * bell(y + 101, 7.74) +
            .117 * bell(y + 118, 6.54) * bell(a, 36) +
            creases +
            grain) -
        beard;
      const tone = beard * 0.49;
      return [
        x,
        Y(y),
        z,
        dark*(.977+.291*flush-.493*lid-.074*cool+.041*sun+.071*capillary) + tone*stubble[0],
        dark*(1.032-.531*flush-.794*lid+.016*sun-.214*capillary) + tone*stubble[1],
        dark*(1.122-.267*flush-.291*lid+.091*cool-.064*sun-.251*capillary) + tone*stubble[2],
      ];
    }, false, 1, true);
    const shell = f.parts.get(complexion(0).material);
    soften(shell, n, rows, studio);
    throat(f, m);
    const seam = f.group.userData.throat;
    const mask = new Int8Array(shell.p.length / 3);
    for (let i = 0; i < weights.length; i++) mask[chin/3 + i] = Math.round(127 * weights[i]);
    f.group.userData.skinGrain = mask;
    jawline(shell, chin, seam, studio, mask);
    closeRings(shell, chin, n, rows);
    closeRings(shell, seam.offset, seam.cols, seam.rows);
    for (const d of sides) {
      // Sculpt the folds into a single sheet rolled over its own rim.
      // The two arms of the antihelix rise out of the concha and merge
      // toward the lobe. Turned faces no longer show separate hard tubes.
      const earStart = shell.p.length, columns = studio ? 36 : 16, rings = studio ? 20 : 9;
      sheet(f, complexion(skin), columns, rings, (u, t) => {
        const a = u * tau, r = 0.001 + 0.999 * sin(t * pi * 0.751);
        const axial = cos(a) * r;
        const lateral = sin(a) * r;
        // The front of the helix folds back into the temple above
        // the tragus. Leave a free rim only around the top and rear.
        const root = band(lateral, 0.267, 0.826) * band(axial, 0.843, 0.156);
        const back = max(band(t, 0.572, 0.991), root * band(t, 0.371, 0.714));
        const lobe = bell(axial + 0.771, 0.284);
        const rim = bell(t - 0.507, 0.107) * (1 - 0.621 * lobe);
        const recess = bell(t - 0.376, 0.068) * band(axial, -0.68, -0.19);
        const canal = bell(lateral - 0.153, 0.262) * bell(axial + 0.117, 0.236);
        const notch = bell(axial + 0.17, 0.142) * band(lateral, 0.448, 0.889);
        const arc = lateral + 0.474 - 1.73 * (axial + 0.064) ** 2;
        const ridge = bell(arc, 0.207) * bell(axial + 0.043, 0.513);
        const fork = bell(lateral + 0.481 + 0.481 * (axial - 0.507), 0.148) * bell(axial - 0.386, 0.311);
        const curl = bell(axial - 0.159 - 0.31*lateral, 0.109) * bell(lateral - 0.27, 0.366);
        const tragus = bell(lateral - 0.621, 0.217) * bell(axial + 0.09, 0.187);
        const antitragus = bell(lateral - 0.107, 0.223) * bell(axial + 0.491, 0.166);
        const y = -16.7 + axial * (42.69 + 1.52 * age) + 1.36 * lateral + 1.73*lobe;
        const z = 7.61 + lateral * (23.84 + 4.16 * axial) - 8.83 * axial + 0.98 * rim - 3.81 * notch - 1.31*lobe;
        // Taper into the actual cheek at this height. A constant skull
        // width would leave both lobes sticking out on a narrow jaw.
        const [w, center, radius] = section(y);
        const temple = w * sqrt(max(0, 1 - ((z - center) / radius) ** 2));
        const ridgework = 6.81 * ridge + 4.92 * fork + 4.16 * curl + 6.11 * tragus + 4.87 * antitragus;
        const x =
          (5.43 - 6.78 * lateral + 2.68 * axial + 7.68 * rim - 3.16 * canal + 4.37 * lobe + ridgework) *
          (1 - 0.243 * band(abs(axial), 0.426, 0.952));
        const tint =
          0.623 + 0.233 * rim - 0.169 * recess - 0.372 * canal + 0.267 * lobe - 0.054 * back +
          0.038 * ridgework;
        return [
          (temple + lerp(x, -17, back)) * d,
          Y(y),
          lerp(z, 8 + (z - 8) * 0.65, back),
          tint * (1.087 + 0.129 * rim),
          tint * 0.913,
          tint * 0.912,
        ];
      }, d > 0);
      closeRings(shell, earStart, columns, rings);
    }
    return cheeks;
  }

  // The two neck muscles run from behind the ears towards the notch
  // between the collarbones. The hollow under the chin needs a longer
  // upper section on a long face, even though the collar never moves.
  const throatRows = [
    [-249, 109, 80, -133], [-222, 91, 77.5, -123], [-200, 81, 78, -116],
    [-184, 78, 83, -112], [-172, 78, 98, -111], [-153, 79.5, 125, -113],
    [-124, 84, 111, -117], [-92, 91, 97, -118], [-69, 94, 90, -115],
  ];
  function throat(f, m) {
    const cols = m.studio ? 40 : 18;
    const rows = m.studio ? 17 : 8;
    const offset = f.parts.get(complexion(0).material).p.length;
    f.group.userData.throat = {offset, cols, rows};
    const strength = [1.027, 0.752, 0.851, 1.04, 0.972, 0.828][m.v.face];
    let section, overhang;
    sheet(f, complexion(m.skin), cols, rows, (u, t) => {
      const y = -249 + 180*t;
      const reach = band(y,-233,-171);
      const vertical = y + reach*y*(m.sy-1)*.788 - 22*band(y,-194,-249);
      if (!u) {
        section = sampleAt(throatRows, y);
        overhang = Array.from({length:7}, (_,j) => m.section((vertical+12.5*j)/m.sy));
      }
      const [w, front, back] = section;
      // Give more samples to the tendons and the larynx. Preserve the
      // outer ring of the collar and the seam under the hair at the back.
      const theta = (u - 0.5) * tau;
      const angle = theta - 0.251 * sin(theta);
      const a = abs(angle), k = cos(angle);
      const cord = 0.112 + 1.596 * band(y, -254, -92) + 0.022 * sin(angle);
      const flank = bell(a - cord, m.studio ? 0.206 : 0.274) * bell(y + 163, 73);
      const hollow = bell(a - cord + 0.267, 0.153) * bell(y + 154, 52);
      const blade = bell(a - cord - 0.344, 0.263) * bell(y + 201, 48);
      const nape = bell(a - 2.156, 0.348) * bell(y + 138, 62);
      const notch = bell(a, 0.235) * bell(y + 187 + 7.9 * a, 9.426);
      const cleft = bell(a, 0.209) * bell(y + 202, 6.67);
      const duct = bell(a - 0.241, 0.142) * bell(y + 197, 31);
      const fold = bell(y + 171 - 9 * a, 5.1) * band(a, 1.5, 0.31);
      const cut = strength * (9.17 * flank + 4.15 * blade + 4.13 * nape + 9.462 * notch
        - 3.777 * hollow - 1.819 * cleft + 1.49 * duct - 1.05 * fold);
      const x = sin(angle) * (w + cut + (m.mid - 57) * reach);
      const z = (front + back) * 0.5 + k * ((front - back) * 0.5 + cut);
      const jaw = band(k, 0.276, 0.866) * band(y, -210, -143);
      const muscle = strength * (0.186 * flank - 0.235 * hollow + 0.071 * blade +
        0.162 * notch - 0.159 * cleft - 0.104 * fold + 0.076 * nape);
      const warm = 0.067 * jaw + 0.053 * bell(y + 114, 54) + 0.049 * bell(y + 190, 24) * band(a, 1.55, 0.726);
      // Approximate the sky occluded by the actual jaw above this
      // patch. A narrow chin and a wide one cast different shadows.
      let occlusion=0;
      for (let j=0; j<overhang.length; j++){
        const [width,center,radius]=overhang[j];
        const q=(x/width)**2+((z-center)/radius)**2;
        occlusion=max(occlusion,band(q,1.767,.927)*(1-j/7));
      }
      const shadow = (
        0.642 + 0.203 * bell(y + 167, 49) + 0.122 * bell(y + 103, 31)
        - 0.135 * jaw - 0.117 * bell(y + 211, 22.37) - 0.056 * bell(y + 197, 6.49) * band(a, 1.33, 0.32)
        - 0.173 * band(a, 1.81, 3.02) + muscle
      )*(1-.512*occlusion) * (.658 + .342*band(y,-231,-178));
      return [x, vertical, z, shadow + warm, shadow, shadow - warm*.254];
    });
  }

  // Blend the light where the moving jaw meets the throat. Work on both
  // surfaces at bind time. Their animation, silhouette and contact points
  // stay independent, even after seeking to an earlier recorded frame.
  function jawline({ p, n, c }, first, { offset, cols, rows }, studio, grain) {
    const width = (cols + 1) * 3, count = (rows + 1) * (cols + 1);
    const range = studio ? 0.024 : 0.039;
    const average = new Float32Array(count * 9);
    const normal = new T.Vector3();
    let row = offset;
    for (let i = first; i < offset; i += 3) {
      const y = p[i + 1];
      if (y > -0.047) break;
      if (p[i + 2] > 0.146) continue;
      while (row < p.length && p[row + 1] < y - range) row += width;
      let weight = 0, confidence = 0, x = 0, up = 0, z = 0, red = 0, green = 0, blue = 0;
      for (let j = row; j < p.length && p[j + 1] < y + range; j += 3) {
        const r = (p[i] - p[j]) ** 2 + (y - p[j + 1]) ** 2 + (p[i + 2] - p[j + 2]) ** 2;
        if (r >= range * range) continue;
        const d = 1 - r / (range * range), w = d * d;
        weight += w;
        confidence = max(d, confidence);
        x += w * n[j];
        up += w * n[j + 1];
        z += w * n[j + 2];
        red += w * c[j];
        green += w * c[j + 1];
        blue += w * c[j + 2];
        const k = ((j - offset) / 3) * 9;
        average[k] += w;
        average[k + 1] = max(d, average[k + 1]);
        average[k + 8] += w * grain[i / 3];
        for (let q = 0; q < 3; q++) {
          average[k + q + 2] += w * n[i + q];
          average[k + q + 5] += w * c[i + q];
        }
      }
      if (!weight) continue;
      // Match both sides at the contact itself, then quickly restore
      // each surface's own lighting. The submental crease and skin
      // grain outside the moving seam stay sharp under a low camera.
      const t = band(confidence, 0, 0.914) * (0.471 - 0.021 * band(p[i + 2], 0.021, 0.094));
      normal.set(lerp(n[i], x / weight, t), lerp(n[i + 1], up / weight, t), lerp(n[i + 2], z / weight, t));
      normal.normalize().toArray(n, i);
      c[i] = lerp(c[i], red / weight, t);
      c[i + 1] = lerp(c[i + 1], green / weight, t);
      c[i + 2] = lerp(c[i + 2], blue / weight, t);
      grain[i / 3] = Math.round(grain[i / 3] * (1 - t));
    }
    for (let j = 0; j < count; j++) {
      const k = 9 * j, weight = average[k];
      if (!weight) continue;
      const i = offset + 3 * j;
      const t = band(average[k + 1], 0, 0.914) * (0.563 - 0.017 * band(p[i + 2], 0.021, 0.094));
      grain[i / 3] = Math.round(t * average[k + 8] / weight);
      for (let q = 0; q < 3; q++) {
        n[i + q] = lerp(n[i + q], average[k + q + 2] / weight, t);
        c[i + q] = lerp(c[i + q], average[k + q + 5] / weight, t);
      }
      normal.fromArray(n, i).normalize().toArray(n, i);
    }
  }

  // Reuse the head and chest joints. Interpolate the rotation along the
  // rings before transferring them to the surface used for contacts.
  // The bind mesh is never written to, including during a backwards seek.
  function support(actor, head, bake) {
    const seam = head.userData.throat;
    if (!seam) return bake;
    const {offset, cols, rows} = seam;
    const surface = actor.userData.hitSurface;
    const {position,normal,finish} = surface.geom.attributes;
    const part = surface.parts.find(q => q.joint===head && finish.getX(q.offset/3)===-1);
    const rib = new T.Matrix4(), frame = new T.Matrix4(), turn = new T.Quaternion();
    const half = new T.Vector3();
    const width = (cols+1)*3;
    const weights = Array.from({length:rows+1},(_,j) => band(part.p[offset+j*width+1],-.236,-.081));
    function project() {
      rib.copy(actor.matrixWorld).invert().multiply(head.parent.matrixWorld);
      for(let j=0;j<rows && weights[j]<1;j++) {
        turn.identity().slerp(head.quaternion,weights[j]);
        frame.compose(head.position,turn,head.scale).premultiply(rib);
        const start = offset+j*width;
        for(let i=start;i<start+width;i+=3) {
          const out=part.offset+i;
          half.fromArray(part.p,i).applyMatrix4(frame).toArray(position.array,out);
          half.fromArray(part.n,i).transformDirection(frame).toArray(normal.array,out);
        }
      }
    }
    const repose=surface.repose;
    surface.repose=coating=>{repose(coating);project();};
    return () => {bake();project();};
  }

  // A short mail collar climbs higher at the nape than under the jaw.
  // Set its leather binding inside the links, then run saddle stitches
  // through both edges. The neck extends inside this roll on every pose.
  function collar(f, p) {
    const size = 40;
    const level = a => 1888 - 22.4*cos(a) - 4.7*bell(a,.291);
    const point = (a, r, y, lift=0) => [
      (r+lift)*sin(a),
      y,
      -20 + (r*1.118+lift)*cos(a),
    ];
    const curve=t=>lerp(164,117,t)+7.8*sin(t*pi);
    sheet(f, Art.links(0x414451), size, 5, (u,t) => {
      const a=(u-.5)*tau;
      const lift=0.918*cos(a*20+pi*t*5);
      const r=curve(t);
      const y=lerp(1782,level(a)-5,t);
      const shade = .46+.511*sin(pi*t)-.147*lift;
      return [...point(a,r,y,lift),shade];
    });
    // Work the top course of links into the coif itself. Alternate
    // the lay of the rings with their front edge proud of the fabric.
    for(let j=-19;j<19;j++) {
      const odd = j%2 ? 1 : -1;
      sheet(f,alloy(0x86818a),8,1,(u,t)=>{
        const sn = sin(tau*u), cs = cos(tau*u);
        const a=(j+.5)*tau/38+cs*lerp(.073,.107,t);
        const y=level(a)-21.762+sn*lerp(3.37,6.53,t)+odd*cs*1.543;
        const v=(y-1782)/(level(a)-1787);
        const lift=1.767+1.987*odd*cs;
        return [...point(a,curve(v),y,lift),.791+sn*.281+odd*cs*.239];
      },true);
    }
    const lining = [
      [119,-15,.59],[122,-12,.73],[121,-4,1.14],[118,0,1.16],
      [111,2,.969],[107,-2,.486],[101,3,.508],[94,7,.607],[85,6,.531],[74,0,.295],[54,-16,.155],
    ];
    sheet(f, Art.hide(0x503127), size, lining.length-1, (u,t) => {
      const a=(u-.5)*tau;
      const [r,y,tone] = lining[Math.round(t*(lining.length-1))];
      // Plaited padding at the neck sits higher under the ears and
      // behind the jaw, leaving room for a lowered chin at the front.
      const cuff = band(t,.412,.719);
      const rise = cuff * (6.5*bell(abs(a)-1.54,.576) + 2.6*sin(a*13+.337));
      const left = 1-.544*cuff;
      const shade = tone*(1-.275*cuff-.049*sin(a*13+.757));
      return [...point(a,r,level(a)+y+rise),shade,shade*left,shade*(1-.28*cuff),u*8,t];
    });
    for(let j=-18;j<18;j++){
      const a=(j+.5)*tau/36;
      const left=point(a-.028,121.9,level(a)-10.2,.712);
      const right=point(a+.028,121.4,level(a)-5.6,.744);
      f.beam(0xb79062, mm(left),mm(right),.00168);
    }
    for(const d of sides) {
      const a=.669*d;
      const [x,y,z]=mm(point(a,123,level(a)-7));
      f.rock(p.edge,x,y,z,.008,.009,.008);
    }
  }

  // Intersect the actual cheek triangles, including their shared
  // diagonal. The same design then follows a narrow jaw, a wide one,
  // or the coarser combat mesh without a floating plane over the face.
  function cheekHeight(cheeks, x, y, mark = null) {
    let i = 1,
      top = cheeks.length - 1;
    while (i < top) {
      const mid = (i + top) >>> 1;
      if (cheeks[mid].y < y) i = mid + 1;
      else top = mid;
    }
    const a = cheeks[i - 1],
      b = cheeks[i],
      t = clamp((y - a.y) / (b.y - a.y));
    const span = (i) => lerp(a.row[i][0], b.row[i][0], t);
    let j = 1,
      rightmost = a.row.length - 1;
    while (j < rightmost) {
      const mid = (j + rightmost) >>> 1;
      if (span(mid) < x) j = mid + 1;
      else rightmost = mid;
    }
    const start = span(j - 1),
      end = span(j);
    const cut = lerp(a.row[j - 1][0], b.row[j][0], t);
    const z = lerp(a.row[j - 1][1], b.row[j][1], t);
    if (x < cut) {
      const left = lerp(a.row[j - 1][1], b.row[j - 1][1], t);
      const w = clamp((x - start) / max(1e-4, cut - start));
      if (mark) {
        mark.a = a.row[j - 1][2];
        mark.b = b.row[j - 1][2];
        mark.c = b.row[j][2];
        mark.u = 1 - t;
        mark.v = t * (1 - w);
        mark.w = t * w;
      }
      return lerp(left, z, w);
    }
    const right = lerp(a.row[j][1], b.row[j][1], t);
    const w = clamp((x - cut) / max(1e-4, end - cut));
    if (mark) {
      mark.a = a.row[j - 1][2];
      mark.b = a.row[j][2];
      mark.c = b.row[j][2];
      mark.u = (1 - t) * (1 - w);
      mark.v = (1 - t) * w;
      mark.w = t;
    }
    return lerp(z, right, w);
  }
  // Feather only the outside of an anatomical patch. Reuse the three
  // vertices below it, including their skin pigment and softened normals.
  function softenEdge(f, m, cols, rows, fade, material = complexion(0).material) {
    const { p, n, c } = f.parts.get(material);
    const start = p.length - (cols + 1) * (rows + 1) * 3;
    const grain = material === complexion(0).material && m.seams && f.group.userData.skinGrain;
    const normal = new T.Vector3();
    const mark = {};
    const sample = (a, k) => a[mark.a + k] * mark.u + a[mark.b + k] * mark.v + a[mark.c + k] * mark.w;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const amount = fade(i / cols, j / rows);
        if (!amount) continue;
        const index = start + 3 * (j * (cols + 1) + i);
        if (p[index + 2] < 0.045) continue;
        cheekHeight(m.sections, p[index] * 1000, (p[index + 1] * 1000) / m.sy, mark);
        // Carry the underlying sheen through the outer row as well.
        // Otherwise the skin changes its response to a grazing light
        // along the exact silhouette of a lid or the wing of the nose.
        if (grain) {
          const weight = grain[mark.a / 3] * mark.u + grain[mark.b / 3] * mark.v + grain[mark.c / 3] * mark.w;
          m.seams.push(index / 3, Math.round(weight * amount));
        }
        for (let k = 0; k < 3; k++) {
          c[index + k] = lerp(c[index + k], sample(m.shell.c, k), amount);
          n[index + k] = lerp(n[index + k], sample(m.shell.n, k), amount);
        }
        normal.fromArray(n, index).normalize().toArray(n, index);
      }
    }
  }
  // A freckle receives the same light as the cheek below it. A cut
  // whisker leans away from the jaw, but the apparent normal of a
  // subpixel strand is still mostly skin. Sample in bind space once.
  function markings(f, m, bristles = false) {
    const { sections, shell, Y } = m;
    const mark = {}, normal = new T.Vector3(), base = new T.Vector3();
    const p = [], idx = [], rgb = [], uv = [], normals = [], grain = [];
    const old = f.group.userData.skinGrain;
    const weight = (a, k) => a[mark.a + k] * mark.u + a[mark.b + k] * mark.v + a[mark.c + k] * mark.w;
    const vertex = (x, y, lift, dye, coverage, u, v) => {
      const z = cheekHeight(sections, x, y, mark);
      p.push(0.001 * x, 0.001 * Y(y), 0.001 * (z + lift));
      uv.push(u, v);
      rgb.push(
        lerp(weight(shell.c, 0), dye.r, coverage),
        lerp(weight(shell.c, 1), dye.g, coverage),
        lerp(weight(shell.c, 2), dye.b, coverage),
      );
      normals.push(weight(shell.n, 0), weight(shell.n, 1), weight(shell.n, 2));
      const wet = old[mark.a / 3] * mark.u + old[mark.b / 3] * mark.v + old[mark.c / 3] * mark.w;
      grain.push(Math.round(wet * (1 - coverage * (bristles ? 0.674 : 0.116))));
    };
    function finish(relief = bristles ? 0.127 : 0) {
      if (!idx.length) return;
      const paint = complexion(0xffffff);
      attach(f, paint, p, idx, rgb, uv);
      const { n } = f.parts.get(paint.material);
      const start = n.length - p.length;
      for (let i = 0; i < p.length; i += 3) {
        base.fromArray(normals, i);
        if (relief) base.lerp(normal.fromArray(n, start + i), relief);
        base.normalize().toArray(n, start + i);
      }
      const mask = new Int8Array(n.length / 3);
      mask.set(old);
      mask.set(grain, start / 3);
      f.group.userData.skinGrain = mask;
    }
    return { p, idx, vertex, finish };
  }
  // Freckles share one mesh and deterministic positions. Combat keeps
  // the larger marks. A painted cheek naturally obscures those below it.
  function spots(f, m) {
    const { studio, mid, skin, v } = m;
    const mole = v.scar === 7;
    const n = mole ? 14 : studio ? 8 : 6;
    const { p, idx, vertex, finish } = markings(f, m);
    const pigment = new T.Color(skin).multiply(new T.Color(0.313, 0.191, 0.144));
    let state = 24817 + v.face * 31;
    const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const lay = (x, y, r, tone) => {
      const seed = p.length / 3;
      const stain = (x, y, k) => {
        vertex(x, y, studio ? 0.238 : 0.521, pigment, k, x * 0.003 + 0.5, y * 0.003 + 0.5);
      };
      stain(x, y, tone);
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n;
        // The birthmark follows the same lit skin as a freckle. Vary
        // the pigment at its irregular rim so it is legible in profile
        // without looking like a circular stud under the key light.
        const size = r * (1 + (mole ? 0.047 : 0.121) * sin(3 * a + x - y));
        const rim = mole ? 0.693 + 0.071 * cos(3 * a + 0.778) - 0.061 * sin(a) : 0;
        stain(x + cos(a) * size, y + sin(a) * size * 0.897, rim);
        idx.push(seed, seed + i + 1, seed + ((i + 1) % n) + 1);
      }
    };
    if (mole) {
      pigment.multiplyScalar(0.346);
      lay((-61 * mid) / 57, -72.26, 3.531, 0.981);
    }
    else
      for (let i = 0; i < (studio ? 96 : 32); i++) {
        const d = i % 2 ? 1 : -1;
        const pos = i % 7 === 0 ? rng() * 28 : 33 + 64 * rng();
        const y = -20.53 - 13.341*bell(pos-58,37) + (rng()+rng()-1)*(pos>32?12.841:7.79);
        const r = i < 32 ? 1.291 + rng() * .728 : .697 + rng() * .763;
        lay((d * pos * mid) / 57, y, 1.131 * r, 0.489 + 0.392 * rng());
      }
    finish();
  }
  function warpaint(f, m, cheeks) {
    const { v, studio, Y, mid } = m;
    const base = complexion(FrostLikeness.tones.ink[v.ink]);
    const gold = complexion(FrostLikeness.trim[v.ink]);
    const design = FrostLikeness.marks[v.paint];
    for (const d of sides) {
      if (v.side && (v.side === 1) !== (d === 1)) continue;
      const point = (u, t, light, gilded = false) => {
        const x = (d * (75.2 + 1.78 * (u - 22)) * mid) / 57;
        const y = -39.97 + 1.419 * (16 - t) + 0.313 * (u - 22);
        // At combat resolution the edge crosses a few broad triangles.
        // Follow the outer cheek closely, leaving room beneath the gilt.
        const lift = gilded
          ? studio ? 0.894 : 1.775
          : studio ? 0.518 : 0.903 + 0.289 * band(abs(x), 49, 72);
        return [x, Y(y), cheekHeight(cheeks, x, y) + lift, light];
      };
      // A single raked brush stroke with broken outer bristles. Changing
      // the pigment changes vertex colours only, never the stroke shape.
      sheet(
        f,
        base,
        studio ? 28 : 15,
        studio ? 21 : 10,
        (u, t) => {
          const grain = sin(t * 47.6 + d) + sin(t * 96.1 + u * 1.31);
          const top = 1.75 + 8.25 * (u - 0.52) ** 2 + 1.05 * sin(u * 10.2 + d);
          const bottom = 30.49 - 8.54 * (u - 0.52) ** 2 + 0.69 * sin(u * 15.7);
          // Carry the broken tips along the edges, with a steadier path
          // over the cheek. A full bristle displacement in every column
          // cuts long diagonal triangles through the skin on a turn.
          const rake = 0.221 * sin(13.41 * t + d)
            + grain * (0.087 + 0.304 * band(abs(2 * u - 1), 0.418, 1));
          const x = lerp(2.46 + 5.19 * t + rake * 1.21, 43.86 - 7.21 * t + rake * 1.41, u);
          const fade =
            0.868 + 0.064 * grain + 0.091 * cos(18.43 * t + 2.75 * u) + 0.034 * sin(u * 24 + t * 96);
          return point(x, lerp(top, bottom, t), fade);
        },
        d > 0,
      );
      // Shorter dry second pass, below the swath and above the beard.
      sheet(
        f,
        base,
        studio ? 22 : 11,
        2,
        (u, t) => {
          const x = 7.24 + u * 29.61;
          const y = 32.26 + sin(u * 4.8 + d) * 0.55 + (t - 0.5) * (0.3 + sin(pi * u) ** 0.66 * 2.5);
          return point(x, y, 0.852 + 0.16 * t);
        },
        d > 0,
      );
      for (const line of design) {
        for (let i = 1; i < line.length; i++) {
          const [x, y] = line[i - 1],
            dx = line[i][0] - x,
            dy = line[i][1] - y;
          const length = Math.hypot(dx, dy);
          const n = max(2, Math.ceil(length * (studio ? 0.97 : 0.435)));
          sheet(
            f,
            gold,
            n,
            studio ? 3 : 2,
            (u, t) => {
              const h = i === 1 ? -0.22 : -0.72,
                k = length + (i + 1 === line.length ? 0.21 : 0.72);
              const along = lerp(h, k, u) / length;
              const edge = sin(i * 5.74 + u * 8.35 + d) * 0.117;
              const across = ((t - 0.5) * (2.39 + edge)) / length;
              return point(
                x + dx * along + dy * across,
                y + dy * along - dx * across,
                0.924 + edge + 0.07 * sin(t * pi),
                true,
              );
            },
            d < 0,
          );
        }
      }
    }
  }

  // A single curved aperture owns both lid margins. The short nasal
  // corner sits lower than the arch, the temporal corner is pulled taut.
  // Clamp the cornea to the measured face mesh, including at combat LOD.
  function globe(m, d, lining = 0) {
    const { mid, half, level, tilt, bottom, top, skinAt } = m;
    const rise = level + d * .421;
    // Recess the cornea behind the brow and keep the temple socket
    // upright. The side view sees a little of the sphere below the
    // upper lid, with both corners secured to the orbital wall.
    const center = skinAt(mid * d, rise) + (m.v.eyes === 2 ? 16.49 : 13.87);
    // All rows, lids and four motion targets share the same boundary.
    // Measure each column once while building the mesh, never per frame.
    const columns = new Map();
    function section(u) {
      const cached = columns.get(u);
      if (cached) return cached;
      const r = 2 * u - 1;
      const x = d * (mid + half * r);
      // The temporal canthus rolls under the lid a little before the
      // skin pinches shut. The medial corner turns around the tear duct.
      const arch = max(0.001, 1 - r * r) ** (0.571 + 0.024 * r);
      const duct = bell(r + .831, .165);
      const line = rise + 0.621 * tilt * r - 1.26 * duct + 0.413 * bell(r + 0.226, 0.434)
        - 0.378 * bell(r - 0.89, 0.243);
      // The lower lid is fuller toward the temple. Continue the surface
      // under both lids so the iris can move out of view as a disc.
      const tucked = lining * band(abs(r), 0.891, 0.329);
      const low = -tucked - bottom * (1.061 + 0.176 * r) + 0.627 * duct
        - 1.19 * bell(r - 0.031, 0.601) + 0.578 * bell(r - 0.727, 0.291);
      const high = tucked + top * (0.97 - 0.196 * r) * (1 + 0.039 * d)
        - 1.142 * duct + 0.577 * bell(r + 0.147, 0.471) - 0.609 * bell(r + 0.62, 0.263);
      const column = {
        r, x, arch, line, low, high, tucked, span: arch * (high - low),
        edge: skinAt(x, line) + 0.51 + arch * 8.81,
        blend: band(abs(r), 0.337, 0.964),
      };
      columns.set(u, column);
      return column;
    }
    const height = (c, t) => c.line + c.arch * lerp(c.low, c.high, t);
    // The iris shifts against a stationary lid. Let the pupil travel as
    // a disc and let the margins of the sclera take up the difference.
    // Bound both diagonals together: replay can apply the full vertical
    // and horizontal poses at once. Reserve a strip at each aperture edge.
    const slide = (u) => d * 6.47 / (2 * half) * band(abs(2 * u - 1), 1, 0.352);
    function track(u, source) {
      if (source.track) return source.track;
      const step = slide(u), left = section(u - step), right = section(u + step);
      const span = min(source.span, left.span, right.span);
      const travel = min(3.117, source.span * 0.197, 0.291 * span);
      const low = height(source, 0), high = height(source, 1);
      const loss = max(0, height(left, 0) - low, height(right, 0) - low);
      const drop = max(0, high - height(left, 1), high - height(right, 1));
      // Leave the narrowest of the three columns room to absorb both
      // axes of a diagonal glance without inverting an edge triangle.
      const reserve = span * 0.873;
      const ramp = (shift) => min(0.443, max(0.214, (travel + shift) / reserve));
      const hold = min(1, (0.443 * reserve - travel) / max(0.00001, loss, drop));
      source.track = { travel, low, high, before: ramp(loss), after: ramp(drop), hold };
      return source.track;
    }
    // Round off the end of a linear ramp with matched slopes at both ends.
    function ease(t) {
      return t < 0.9 ? t : t >= 1.1 ? 1 : 1 - 2.5 * (1.1 - t) ** 2;
    }
    return (u, t, azimuth = 0, altitude = 0) => {
      // The studio globe has only eighteen rows, including the covered
      // margins. Pull a few samples toward the circular pupil boundary
      // in the neutral pose, then move those exact rows with the gaze.
      if (lining && m.studio && t > 0 && t < 1 && abs(u - .5) < .292) {
        const neutral = section(u);
        const h = (neutral.x - d * (mid - 1.31)) / 10.62;
        const k = (height(neutral, t) - rise - .147) / 10.57;
        const radius = Math.hypot(h, k);
        const shift = .472 * (.466 - radius) * bell(radius - .466, .217)
          + .266 * (.983 - radius) * bell(radius - .983, .159);
        const weight = band(min(t, 1 - t), .071, .206);
        t += (shift * weight * k * 10.57) / (max(.15, radius) * neutral.span);
      }
      const column = section(u + azimuth * slide(u));
      const { r, x, edge, blend } = column;
      let y = height(column, t);
      if (azimuth || altitude) {
        const source = section(u);
        const { travel, low, high, before, after, hold } = track(u, source);
        const bottom = ease(t / before), top = ease((1 - t) / after);
        if (altitude) y += altitude * travel * bottom * top;
        else {
          const lo = (height(column, 0) - low) * (1 - bottom);
          const hi = (height(column, 1) - high) * (1 - top);
          y = lerp(y, height(source, t) + lo + hi, hold);
        }
      }
      // Keep the visual axes parallel. Using the depth of each local
      // orbital wall to bend the iris makes the eyes appear divergent.
      // The spherical cap instead blends into that wall at the canthi.
      const rr = (half*r + .614)**2 + (y - rise)**2;
      const z = center - rr / (56.7 - rr*.0117) + .651 * bell(rr,124);
      const base = skinAt(x,y);
      // The covered border turns back into the socket beneath the crease.
      const rolled = 0.38 * column.tucked * band(abs(2 * t - 1), 0.662, 1);
      const cap = lerp(z, edge, blend), wall = base + 0.349;
      const offset = cap - wall;
      return [x, y, wall + 0.5 * (offset + sqrt(offset * offset + 0.78 * column.arch)) - rolled];
    };
  }

  // Gaze only slides the interior samples of the globe. The boundary is
  // fixed, so no white, iris or glint can escape into the surrounding skin.
  function iris(f, m, d, eye, azimuth = 0, altitude = 0) {
    const { v, studio, mid, level, Y } = m;
    // Bright irises need a broader limbal shadow so their outer ring
    // remains distinct from the white of the eye under a cold rim light.
    const pigment = new T.Color(FrostLikeness.tones.iris[v.iris]);
    const value = 0.27 * pigment.r + 0.63 * pigment.g + 0.1 * pigment.b;
    const light = band(value, 0.193, 0.443);
    // Cool irises reflect the sky in the film above them. Temper the
    // pigment beneath it so the pupil still reads in a warm interior.
    const cool = band(pigment.b - pigment.r, 0.027, 0.217);
    pigment.lerp(new T.Color(value, value * 0.948, value * 0.936), 0.064 + 0.186 * cool);
    // Keep the sclera and silver irises below the corneal reflection
    // even against the darkest skin. The glint still uses the room light.
    const contrast = band(v.skin, 3, 7);
    pigment.multiplyScalar((1.014 - 0.423 * light - 0.137 * cool) * (1 - 0.279 * contrast));
    // The sclera picks up warmth near both corners. Keep the broad
    // reflection under the upper lid below the pinprick on the cornea.
    const pale = new T.Color(0xe9dfd5).multiplyScalar(0.628 - 0.092 * band(v.skin, 1, 7) - 0.286 * contrast),
      umber = new T.Color(0x362924),
      dark = new T.Color(0x110f14),
      gleam = new T.Color(0xe6f4ff),
      corner = new T.Color(0xb0675c),
      color = new T.Color();
    sheet(
      f,
      complexion(0xffffff),
      studio ? 56 : 32,
      studio ? 18 : 10,
      (u, t) => {
        // Spend more of the existing columns on the pupil and limbus.
        // Sample the same parameters for the globe and every gaze target.
        if (studio) {
          const r = 2 * u - 1;
          u -= 0.069 * sin(pi * r) * bell(r, 0.631);
        }
        const [x, y, z] = eye(u, t, azimuth, altitude);
        // Pigment is bound once. Morph targets carry only positions
        // and normal vectors, so skip repainting every iris fibre.
        if (azimuth || altitude) return [x, Y(y), z];
        // A small convergence toward a subject a few metres away. The
        // optical axis follows the same rise as the corneal centre.
        const h = (x - d * (mid - 1.31)) / 10.62;
        const k = (y - level - d * 0.421 - 0.147) / 10.57;
        const rad = Math.hypot(h, k);
        const angle = Math.atan2(k, h);
        const fibre = studio
          ? 0.186 * sin(angle * 13 + rad) + sin(angle * 29 + rad) * 0.176 + sin(angle * 47 - rad * 2) * 0.099
          : 0;
        // Preserve a narrow dark limbus against the diffuse sclera. The
        // collarette and lower fan pick up colour below the lid shadow.
        const limbus = band(rad, 0.791 - 0.093 * light, 0.968);
        const fan = bell(rad - .638, .197) * band(k, .231, -.632);
        const focus =
          (0.113 + 0.829 * band(t, 0.819, 0.398)) *
          (0.267 + 0.733 * band(abs(2 * u - 1), 0.934, 0.374)) *
          (0.99 - 0.267 * band(t, 0.267, 0));
        color
          .copy(pigment)
          .multiplyScalar(.983 + fibre - .531 * k + fan * (.286 + fibre))
          .lerp(umber, 0.321 * bell(rad - 0.513, 0.056))
          .lerp(umber, 0.928 * limbus)
          .lerp(dark, band(rad, 0.543, 0.388))
          .lerp(pale, band(rad, 0.968, 1.143))
          .lerp(corner, min(0.904, 0.713 * band(u, 0.169, 0.026)
            + 0.423 * band(abs(u - 0.5), 0.277, 0.479) + 0.162 * band(t, 0.182, 0)))
          .multiplyScalar(focus)
          .lerp(
            gleam,
            (studio ? 1 : 0.614) *
              bell(h + .289 + d*.012, studio ? .175 - .023*contrast : .173) *
              bell(k - .246, studio ? .163 : .173) +
              .097 * bell(k - .381 - .128 * h, .121) * bell(h, .751) +
              .139 * bell(h - .437, .097) * bell(k + .264, .113),
          );
        return [x, Y(y), z, color.r, color.g, color.b];
      },
      d < 0,
    );
  }

  function glance(f, m, d, eye, pressed = 0) {
    const { v, skin, hair, age, studio, mid, level, Y, skinAt } = m;
    // Let the upper eyelid cover a little of the iris at rest. Follow
    // the spherical surface inward, keeping the corners, gaze targets
    // and the complete blink unchanged.
    const cover = [0.149, 0.177, 0.116, 0.134, 0.132][v.eyes] + 0.023 * age;
    for (const side of sides) {
      const upper = side > 0;
      const count = studio ? 32 : 16;
      const rows = studio ? 8 : 5;
      const margin = (u) => {
        const ease = pressed ? 0 : band(abs(2 * u - 1), 0.977, 0.231);
        const offset = upper ? cover * (1 - d * 0.019 + 0.096 * (u - 0.37)) : 0.024 + 0.019 * u;
        const [x, y, z] = eye(u, +upper - side * offset * ease);
        if (!pressed) return [x, y, z, y];
        const [, line, arc] = eye(u, 0.237);
        return [x, line - side * 0.334, arc + 1.317, y];
      };
      // The flexible upper lid wraps over the cornea. Blend the rest
      // of the lid into the orbital ridge, including a shallow crease,
      // instead of drawing a second arc over the socket.
      sheet(
        f,
        complexion(skin),
        count,
        rows,
        (u, t) => {
          const [px, a, b, rest] = margin(u);
          const arch = sin(pi * u) ** 0.711;
          const extent = side * (5.384 + (upper ? 11.423 : 12.159) * arch);
          const y = lerp(a, rest + extent, t);
          // Return the corner to the socket behind the lashes. It has
          // to hide the end of the globe even in a profile view.
          const corner = band(abs(2 * u - 1), 0.901, 1);
          const x = px + d * (u - 0.5) * (7.627 * t + 7.641 * corner);
          const past = (y - rest) / extent;
          const outer = skinAt(x, y);
          // The tarsal fold descends to the inner corner. The lower
          // margin has only a soft roll, strongest below the iris.
          const crease = bell(t - (upper ? 0.277 + 0.184 * u + 0.087 * arch : 0.634), upper ? 0.117 : 0.184);
          const arc = arch * sin(pi*t);
          const pad = upper
            ? 1.14 * arc + 1.79 * arch * bell(t - 0.181, 0.137) + 0.617 * arch * bell(t - 0.621, 0.183)
            : 2.73 * arc + 1.173 * arch * bell(t - 0.168, 0.158);
          const transfer = band(past, upper ? -.048 : -.061, upper ? .902 : .967);
          // The upper fold flattens as it draws down over the globe.
          const indentation = upper ? 1.11 - 0.72 * pressed : 0.458;
          const z = lerp(b + 1.13, outer - .193, transfer) + pad - indentation * crease;
          const recess = (upper ? 0.293 : 0.093 + 0.143 * age) * crease * arch;
          const fold = bell(t - .281, .203) * arch;
          const rim = (upper ? 0.317 : 0.114) * bell(t, 0.169) * arch;
          const shade = (upper ? .864 : .931) + (upper ? .097 : .121)*fold - recess - rim;
          // Round the transition onto the socket. A hard intersection
          // here left a triangular highlight as the upper lid lowered.
          const floor = outer + arch * (upper ? 1.37 : 0.953) * band(t, 0.792, 0.327)
            + 0.233 - 0.411 * band(t, 0.738, 0.998);
          const depth = 0.5 * (floor + z + sqrt((floor - z) ** 2 + 1.267 * arch));
          // Bury the last row under the orbital ridge. Interpolating
          // across it at a grazing angle must not open the far eye.
          const seam = lerp(depth, outer - 1.229, corner) - 1.426 * band(t, 0.831, 0.994);
          return [x, Y(y), seam, shade * 0.992, shade * 0.906, shade * 0.953];
        },
        d !== side,
      );
      softenEdge(
        f,
        m,
        count,
        rows,
        (u, t) =>
          1 -
          band(min(u, 1 - u), 0.017, upper ? 0.126 : 0.169) *
          band(t, upper ? 0.865 : 0.809, upper ? 0.476 : 0.313),
      );
      // Soft inner corners, a moist rim below and a thicker lash line
      // that tapers to a fine point just beyond the outside corner.
      const paint = upper ? mix(mix(0x29181a, hair, 0.067), skin, 0.082) : mix(skin, 0xa34d47, 0.316);
      sheet(
        f,
        complexion(paint),
        count,
        studio ? 3 : 2,
        (u, t) => {
          const [x, y, z] = margin(u);
          const arch = sin(pi * u) ** 0.651;
          const span = 0.084 + arch * (upper ? 0.846 + 1.367 * u : 1.731 + 0.291 * cos(7.43 * u));
          if (!upper) {
            const lip = sin(t * pi);
            const wet = bell(t - 0.299, 0.184) * (
              1.849 * bell(u - 0.479 + d * 0.069, 0.157) + 0.713 * bell(u - 0.241, 0.087)
            );
            const shade = 0.646 + 0.352 * lip + wet;
            return [x, Y(y - (t - 0.301) * span), z + (1.521 + lip * 0.574) * arch + 0.481,
              shade, 0.869 * shade + 0.156 * wet, 0.911 * shade + 0.173 * wet];
          }
          const light = 0.696 + 1.178 * t + 0.147 * sin(u * 71.3 + d) + 1.398 * band(u, 0.252, 0.042);
          return [x, Y(y + (t - 0.373) * span), z + (2.021 + 0.243 * sin(pi * t)) * arch + 0.411, light];
        },
        d !== side,
      );
      softenEdge(f, m, count, studio ? 3 : 2, (u, t) => {
        const tip = band(t, 0.296, 1) * (upper ? 0.522 : 0.612);
        const end = 0.861 * band(min(u, 1 - u), upper ? 0.219 : 0.176, 0.026);
        return max(tip, end);
      });
      if (upper && studio) {
        // The lashes leave the outer third of the lid obliquely. Model
        // them in the same channel so even a half blink keeps its roots.
        for (let i = 0; i < 23; i++) {
          const cluster = sin(2.793 * Math.floor(i / 3) + d * 0.514);
          const u = 0.218 + 0.0326 * i + 0.011 * sin(i * 9.334 + d) + .009 * cluster;
          const [x, y, z] = margin(u);
          const fan = 5.621 * (u - 0.273) + 1.063 * sin(3.646 * i + d) + 0.624 * cluster;
          const length = 1.263 + 2.317 * sin(pi * (u - 0.201)) + 0.633 * cos(i * 2.314);
          sheet(f, complexion(mix(paint, skin, 0.061)), 1, 2, (h, t) => {
            const spread = (0.671 + .166 * cluster) * (h - 0.5) * (1 - 0.932 * t);
            return [
              x + d * (spread + (t + .074 * sin(pi*t)) * fan),
              // The fringe rolls over the eye with the lid. At full
              // closure the tips point slightly down, away from the rim.
              Y(y - 0.247 + length * t * (0.189 + 0.752 * t - 1.247 * pressed)),
              z + 2.173 * sin(pi * u) ** 0.651 + 0.494 + (2.365 + 0.854 * pressed) * t,
              1.241 + 1.627 * t,
            ];
          }, d < 0);
        }
      }
    }
    // Tear duct tucked between the two margins. The red fades into
    // sclera before the iris, then folds under a closing eyelid.
    sheet(f, complexion(mix(skin, 0x9a4d41, 0.582)), studio ? 8 : 4, studio ? 4 : 2, (u, v) => {
      const at = 0.003 + 0.114 * u;
      const arch = sin(u * pi) ** 0.816;
      const t = 0.061 + (0.793 - 0.694 * u + 0.057 * arch) * v;
      const [x, y, z] = eye(at, pressed ? 0.237 + (t - 0.396) * 0.086 : t);
      return [x, Y(y), z + 0.174 + 0.131 * arch - 0.377 * band(u, 0.638, 0.985),
        0.416 + 0.127 * u + 0.281 * sin(pi * v)];
    }, d < 0);
    const split = (d === 1 && v.brow === 4) || (d === -1 && v.scar === 1);
    const ink = mix(hair, 0x271919, v.tint < 5 ? 0.417 : 0.538);
    function browline(t, h) {
      const o = v.brow;
      const inward = pressed ? band(t, 0.941, 0.04) : 0;
      // Relax the inner ends without lifting the tail or shifting a
      // scar. The existing expression channel draws them in on effort.
      const release = pressed ? 0 : band(t, 0.703, 0.036);
      const x = d * (mid - 37.628 + 82.116*t + 2.661*h*sin(t*pi*.877) - inward*4.04 + 1.718 * release);
      // The change in growth direction lies above the outer iris.
      // Keep this bend in a relaxed brow while the inner end is free
      // to pull down independently on the original exertion target.
      const rise = [4.17, 8.21, 6.28, 10.14, 7.89][o] * sin(pi * t * (1.001 - 0.209 * t));
      const crest = (1.37 + 0.34 * d) * bell(t - 0.654, 0.173) - 0.736 * bell(t - 0.219, 0.173);
      const y =
        level +
        19.12 - 1.371*band(t,.643,.086) + .399*bell(t-.063,.177) +
        rise + crest +
        [-1.51, 7.638, 3.116, 0.54, 4.087][o] * (t - 0.5) -
        10.17 * t ** 5 -
        inward * 7.39 +
        d * (1.413 - t) + release * (4.12 - 1.19 * age + 0.81 * d);
      const weight =
        [6.49, 6.61, 7.69, 5.78, 6.91][o] * (1.036 + .342 * sin(pi * t) - .927 * t) * band(t, -.127, .163);
      const yy = y + h * (weight + .392 * sin(38.91*t + d) + .227 * sin(76.8*t+d));
      const root = sin(pi * t) ** 0.567 * max(0, 1 - h * h);
      // Broad combat triangles need more clearance at the tapered edges
      // while a brow crosses the sharply angled wall of a deep socket.
      const base = studio ? 0.627 : 1.903 + 0.164 * (1 - root);
      return [x, Y(yy), skinAt(x, yy) + base + 2.114 * root];
    }
    for (const [a, b] of split
      ? [
          [0, 0.683],
          [0.749, 1],
        ]
      : [[0, 1]]) {
      const width = studio ? 26 : 12,
        height = studio ? 5 : 2;
      sheet(
        f,
        pelt(ink),
        width,
        height,
        (u, t) => {
          const k = lerp(a, b, u);
          return [...browline(k, t * 2 - 1), 0.621 + 0.216*t + 0.12*sin(k*38.25 + d + t*3.216) + 0.099*cos(k*67.47+t*4.39)];
        },
        d < 0,
      );
      softenEdge(
        f,
        m,
        width,
        height,
        (u, t) => {
          const edge = band(abs(t - .5), .186, .537);
          const k = lerp(a,b,u);
          return max(edge*.946, .973*band(k,.277,.019), .814*band(k,.783,1));
        },
        pelt(0).material,
      );
    }
    if (studio) {
      // Individual hairs run obliquely across the ridge. A thin ribbon
      // avoids a row of bright pinheads when the side light grazes it.
      for (let i = 1; i <= 53; i++) {
        const t = (i + 0.416 * sin(i * 127.387 + d * 13.423)) / 56;
        if (split && t > 0.603 && t < 0.748) continue;
        const lift = sin(i * 36.841 + d * 4.119);
        const reach = 0.032 + 0.097 * t + 0.021 * lift + 0.016 * sin(i * 29.863);
        const taper = min(band(t,.017,.213), band(t,.974,.782));
        const tone = shade(ink, .887 + .309*lift + .187*cos(i*47.115));
        sheet(f, pelt(mix(tone, skin, 0.042 + (1 - taper) * 0.493)), 1, 2, (u, k) => {
          const medial = band(t, 0.359, 0.032);
          const arch = sin(pi * k);
          const at = clamp(t + reach * k + (u - 0.5) * (0.0091 - 0.0086 * k) - 0.008 * arch * medial);
          const h = lerp(-0.639 + lift * 0.248, 0.437 + 0.446 * medial + lift * 0.439, k)
            + arch * (0.248 + 0.196 * lift);
          const point = browline(at, h);
          point[2] += 0.216 + 0.391 * arch;
          return [...point, 1.063 + 0.527 * k];
        }, d < 0);
        softenEdge(f, m, 1, 2, (_u, k) => 0.173 + 0.128 * k + .131 * (1 - taper), pelt(0).material);
      }
    }
  }

  // Positive pressure draws the lips in. The opposite endpoint opens
  // the central seam on a breath and widens the nostrils a little.
  // One byte travels with the immutable rest surface. Positive values
  // are the pore mask, negative values mark the optical film on the
  // cornea and vermilion. Morphs change position and normal only.
  function film(f, start, strength) {
    const old = f.group.userData.skinGrain;
    if (!old) return; // An expression target only contains the moved part.
    const end = f.parts.get(complexion(0).material).p.length / 3;
    const mask = new Int8Array(end);
    mask.set(old);
    mask.fill(strength, start / 3);
    f.group.userData.skinGrain = mask;
  }

  // The skin, jaw, beard and the lip targets share one pivot. Values in
  // the bind mesh are in model units, the sculpt is in thousandths.
  const jawWeight = (y, z) =>
    band(y, -0.102, -0.143) * band(z, -0.067, 0.089) * band(y, -0.229, -0.174);
  const jawAngle = (amount) => amount * (amount < 0 ? -0.03267 : -0.00613);
  function hingePoint(p, n, k, y, z, ny, nz, angle) {
    // The small angle approximation is also used for the moving skin.
    const square = angle * angle;
    const s = angle * (1 - square / 6), c = 1 - square * 0.5;
    p[k] = y + (y + 0.033) * (c - 1) - (z - 0.012) * s;
    p[k + 1] = z + (z - 0.012) * (c - 1) + (y + 0.033) * s;
    n[k] = ny * c - nz * s;
    n[k + 1] = nz * c + ny * s;
  }
  function features(f, m, pressure = 0) {
    const { v, skin, age, wing, tip, mouth, studio, skinAt, Y } = m;
    const tight = max(0, pressure);
    const inhale = max(0, -pressure);
    const lip = m.lip * [1.024, 1.166, 1.104, 1.061, 1.024, 1.031][v.face] * (1 - 0.282 * tight - 0.046 * inhale) * (1 - age * 0.083);
    const width = mouth * (0.97 + 0.028 * tight - 0.027 * inhale);
    const throat = complexion(mix(shade(skin, 0.134), 0x431d22, 0.413));
    const blush = mix(shade(skin, 0.879), 0xa54651, 0.532 - 0.364 * band(v.skin, 1, 7));
    // Allow more volume below the seam. Keep the upper corners under
    // the moustache and taper both lips before the jaw starts to turn.
    const whiskers = v.beard >= 2;
    const lift = (whiskers ? 1.179 : 2.781) * (1 - 0.457 * age) * (1 - tight);
    const base = studio ? .319 : 1.084;
    for (const d of sides) {
      const n = studio ? 18 : 8, rows = studio ? 8 : 4;
      const flare = wing + .831*tight + 1.34*inhale;
      // The alar rim folds up and in towards an opening cut into the
      // skull. Its soft tissue catches light before turning into shade;
      // respiration opens it outward from the fixed foot of the septum.
      sheet(f, complexion(skin), n, rows, (u,t) => {
        const p = u * 2 - 1, k = t * 2 - 1;
        const x = d * flare * (.671 + .536*p);
        const y = tip + nostrilY(p) + .233*d + k * (7.63 + 1.29*inhale + .541*tight);
        const radial = nostril(p,k);
        const dark = band(radial,1.419,.078);
        const rim = bell(radial - 1.584,.842);
        const wrap = .85*band(k,-.53,.491) + .436*p;
        const plane = .176*band(k,.511,-.691);
        const relief = .667*rim + 1.494*wrap*rim + .822*bell(p-.58,.307)*bell(k,.596);
        const tint = (.987 - plane)*(1 - .873*dark) + .082*rim;
        return [x,Y(y),skinAt(x,y)+base+max(0,relief),tint*1.044,tint*.872,tint*.818];
      }, d < 0);
      softenEdge(f,m,n,rows,(u,t)=> 1 - band(min(u,1-u),.034,.223) * band(min(t,1-t),.011,.287));
      // A recessed fold alongside the wing dissolves into the cheek.
      sheet(f, complexion(shade(skin,.796)), n, 2, (u,t) => {
        const a = 2.643*u - 1.618;
        const radius = 10.932 + .768*u + (t-.5)*(.156 + 4.961*sin(pi*u));
        const x = d*(flare + radius*cos(a));
        const y = tip - 4.72 + .939*radius*sin(a);
        return [x,Y(y),skinAt(x,y)+base+.221*sin(pi*t),.721 + .419*u];
      },d > 0);
      softenEdge(f,m,n,2,(u,t)=>1 - sin(pi*t)*sin(pi*u));
      if (age > 0.4 && studio) {
        // The crow's feet radiate from the outer canthus. Their two
        // slopes catch different amounts of light as the head turns.
        for (let i = 0; i < 3; i++) {
          sheet(
            f,
            complexion(shade(skin, 0.614)),
            9,
            2,
            (u, t) => {
              const x = d * (m.mid + m.half + 0.221 + (18 - i * 2.37) * u);
              const y =
                m.level +
                m.tilt * 0.5 +
                0.28 -
                i * 1.37 +
                (5.74 - 6.19 * i) * u -
                1.46 * u * u +
                (t - 0.5) * (0.43 + 2.63 * sin(pi * u));
              return [x, Y(y), skinAt(x, y) + 0.453 + t * 0.402, 0.954 + 0.221 * t];
            },
            d < 0,
          );
          softenEdge(f, m, 9, 2, (u, t) => 1 - sin(pi * u) * sin(pi * t));
        }
      }
    }
    const line = (u) => {
      const r = 2 * u - 1;
      const x = r * width;
      // The orbicularis retracts at one corner before the opposite
      // corner follows. The upper lip stays nearly still on inhalation.
      const arch = sin(pi * u) ** 0.774;
      const side = r * (v.face % 2 ? -1 : 1);
      const y = m.mouthY(x) + tight * (1.613 - 4.483 * r * r + 1.784 * side)
        - inhale * (0.443 + 2.164 * arch + 0.913 * side);
      // The corners remain closed. Most of the lower lip movement
      // happens between the two peaks of the upper lip.
      // A bite seals the lip edges before the chin is fully raised.
      // Retain a sliver at the join so the inner strip never inverts.
      const opening = 0.113 * arch + (0.194 + inhale * 2.712) * arch ** 2.286
        + 0.287 * bell(abs(x) - 17.2, 7.63) + 0.167 * bell(x + 33.497, 8.002);
      const gap = 0.018 + opening * (1 - 0.829 * tight);
      // Lift the corner through the cheek, then tuck its last few
      // millimetres back into the dimple without raising a sharp point.
      const corner = lift * (1 + 0.438 * side) * band(abs(r), 0.27, 0.853);
      const taper = 1 - 0.371 * band(abs(r), 0.648, 0.961);
      return [x, y, gap, arch * lip * taper, corner];
    };
    const lips = f.parts.get(complexion(0).material).p.length;
    const n = studio ? 42 : 18;
    const rows = studio ? 10 : 5;
    const inner = [[], []];
    for (const d of sides) {
      const upper = d > 0;
      sheet(f, complexion(upper ? blush : shade(blush,1.11)), n, rows, (u,t) => {
        const [x,seam,gap,fat,corner] = line(u);
        const a = abs(x);
        const bow = 1 - 0.121 * bell(x, 7.87) + 0.128 * bell(a - 13.26, 9.37) - 0.094 * bell(a - 33.1, 11.43);
        const height = upper ? 13.57 * bow : 11.157 + 5.373 * bell(x, 28.417);
        // Roll over the pads while the outer rows stay seated on their
        // original jaw triangles, even halfway through a clench at low LOD.
        const free = 1 - t*t;
        const fullness = 1 + free * (upper ? (whiskers ? 0.081 : 0.207) : 0.257);
        const y = seam + free * fat * corner + d * (gap * .931 + t * (.537 + fat * height * fullness));
        // Shallow vertical folds fan out from the middle. Keep the
        // varnish and relief asynchronous so they don't read as stripes.
        const groove = 0.68 * x + 0.739 * sin(x * 0.173 + v.face) - 0.06 * t * x;
        const subtle = studio ? 0.033 * sin(groove + 1.514 * t) + 0.046 * cos(1.035 * x + 0.615 * t) : 0;
        // The central tubercle rolls forward over the lower lip. Its
        // lateral pillows blend into the cheeks; below it the paired
        // pads curve into a single short labiomental fold.
        const pad = upper
          ? 1.661 * bell(x, 10.17) + 1.082 * bell(a - 24.243, 14.473)
          : 1.19 * bell(a - 13.612, 14.723) + 0.42 * bell(x + 4.17, 8.21);
        const crest = upper ? 0.381 - 0.151 * bell(x, 14.186) : 0.344;
        const curve = bell(t - crest, upper ? 0.499 : 0.467);
        const reach = upper ? 3.76 + 0.216 * free : 4.18 + 0.431 * free;
        const turn = band(t, 1.143, 0.261);
        const relief = (reach + pad + subtle) * curve * turn
          + 0.398 * bell(t, 0.218) + (upper ? 0 : 0.216) * bell(t - 0.506, 0.292);
        const bloom = upper ? 0.11 * bow * bell(t - 0.728, 0.124)
          : bell(t - 0.297, 0.187) * (0.329 + subtle) * bell(x - 3, 33.404);
        const fibre = studio ? 0.035 * sin(groove * 1.173 + 0.721 * sin(x)) : 0;
        const edge = (upper ? 0.881 : 0.983) - (0.154 + 0.133 * bell(a - 26.51, 16.89)) * bell(t, 0.158)
          + subtle * 0.613 + fibre + bloom;
        const rim = max(band(t, 0.803, 1), band(min(u, 1 - u), 0.092, 0.022));
        const z = skinAt(x, y) + base + 0.036 + fat * relief - (base + (studio ? 0.474 : 0.963)) * rim;
        const point = [x, Y(y), z, edge * 1.022, edge * 0.891, edge * 0.989];
        if (!t) inner[+upper].push(point);
        return point;
      },d<0);
      softenEdge(f, m, n, rows, (u, t) =>
        1 - band(min(u, 1 - u), 0.023, 0.231) * band(t, 0.968, upper ? 0.575 : 0.551));
    }
    if (!pressure) film(f, lips, -64);
    // Use the actual upper and lower lip edges at both ends. A separate
    // strip behind the mouth lets skin peek through at grazing angles.
    sheet(f, throat, n, 2, (u, t) => {
      const i = Math.round(n * u);
      if (t !== 0.5) {
        const [x, y, z] = inner[t][i];
        return [x, y, z, t ? 0.846 : 1.261];
      }
      const [x, y, , fat] = line(u);
      return [x, Y(y), skinAt(x, y) + base + fat * 1.492, 0.513];
    });
    softenEdge(f, m, n, 2, (u) => band(min(u, 1 - u), 0.204, 0.021));
    // Seat both targets on the jaw after blending with the unposed skin.
    // During playback the mouth channel supplies these positions directly.
    if (pressure) {
      const { p, n } = f.parts.get(complexion(0).material);
      const angle = jawAngle(pressure);
      for (let k = lips + 1; k < p.length; k += 3) {
        const y = p[k], z = p[k + 1];
        const a = angle * jawWeight(y, z);
        if (a) hingePoint(p, n, k, y, z, n[k], n[k + 1], a);
      }
    }
  }

  function history(f, m) {
    const { v, skin, studio } = m;
    if (!v.scar || v.scar >= 6) return;
    const tracks = [
      [],
      [
        [
          [-97, 65],
          [-88, 47],
          [-79, 33],
          [-74, 22],
        ],
        [
          [-67, -11],
          [-63, -23],
          [-57, -38],
        ],
      ],
      [
        [
          [99, -14],
          [85, -26],
          [58, -43],
          [48, -51],
        ],
      ],
      [
        [
          [-53, -27],
          [-31, -20],
          [-4, -17],
          [23, -17],
          [48, -9],
        ],
      ],
      [
        [
          [-83, -74],
          [-73, -95],
          [-66, -106],
          [-53, -119],
          [-38, -127],
        ],
      ],
      [
        [
          [112, -22],
          [93, -41],
          [76, -48],
          [59, -59],
        ],
        [
          [108, -37],
          [94, -49],
          [78, -61],
          [68, -65],
        ],
      ],
    ];
    // A healed cut has a thin pale ridge and a wider, warm furrow.
    // Seat both flanks on the same skin triangles as the cheek paint.
    // They meet along the ridge and taper back to the skin at each tip.
    const surface = f.parts.get(complexion(0).material);
    const { p, idx, vertex, finish } = markings(f, m);
    const dark = new T.Color(skin).multiply(new T.Color(.711, .481, .466));
    const pale = new T.Color(skin).lerp(new T.Color(0xe6ac99), .203).multiplyScalar(1.508);
    const tint = new T.Color();
    for (const line of tracks[v.scar]) {
      const arc = line.map(([x, y], j) => [j, x, y]);
      const rows = studio ? 27 : 11;
      const span = v.scar === 5 ? 3.43 : 4.137;
      const path = [];
      const bridge = v.scar === 3;
      const detail = bridge ? rows * 6 : rows;
      for (let i = 0; i <= detail; i++) {
        const t = i / detail;
        const [x, y] = sampleAt(arc, t * (arc.length - 1));
        const wander = .347 * sin(18 * t) + .113 * sin(29 * t + y * .084);
        const h = y + .291 * sin(17 * t + x * .021);
        path.push([x + wander, h, bridge ? m.skinAt(x + wander, h) : 0]);
      }
      // Spend the same rows where the nose turns most sharply. An even
      // stride would send chords straight through the nasal bridge at
      // combat resolution. Keep lateral sections vertical on that cut.
      if (bridge) {
        while (path.length > rows + 1) {
          let remove = 1, best = Infinity;
          for (let j = 1; j < path.length - 1; j++) {
            const a = path[j - 1], b = path[j + 1], [x, y, z] = path[j];
            const k = (x - a[0]) / (b[0] - a[0]);
            const error = abs(lerp(a[2], b[2], k) - z) + .328 * abs(lerp(a[1], b[1], k) - y)
              + .011 * (b[0] - a[0]);
            if (error < best) { best = error; remove = j; }
          }
          path.splice(remove, 1);
        }
      }
      for (const d of sides) {
        const cols = d < 0 ? 6 : 5;
        const first = (surface.p.length + p.length) / 3;
        Art.contours?.relief(surface, first, cols, rows, [4, rows]);
        for (let i = 0; i <= rows; i++) {
          const t = i / rows, k = sin(pi * t) ** .591;
          const reach = studio ? 4 : 2;
          const a = path[max(i - reach, 0)], b = path[min(i + reach, rows)];
          const dx = b[0] - a[0], dy = bridge ? 0 : b[1] - a[1];
          const breadth = span * (.336 + .664 * k) * (1 + .087 * sin(39 * t) + .051 * cos(23 * t));
          const unit = breadth / Math.hypot(dx, dy);
          const [x, y] = path[i];
          // Coarse rows span several millimetres. A little more room
          // over the bridge and the turn of the cheek keeps the colour
          // continuous as the player switches to a distant camera.
          const stand = studio ? .348 : bridge
            ? .586 + .723 * bell(x, 16.875)
            : .707 + .547 * band(x, 46, 87);
          // Old cuts have short stretches of flatter, less vascular tissue.
          const healed = .132 * (1 + sin(17 * t + x * .084 + y * .137));
          for (let j = 0; j <= cols; j++) {
            const u = j / cols, q = d < 0 ? u - 1 : u;
            const ridge = bell(q, .278 + .044 * sin(33 * t));
            const furrow = bell(q + .378, .239);
            const lift = stand + k * (.487 * ridge - .083 * furrow);
            const coverage = band(abs(q), 1, .398 - .47 * healed) * band(k, 0, .566) * (1 - healed);
            tint.copy(dark).lerp(pale, ridge * (.879 + .117 * sin(41 * t))).multiplyScalar(1 - .212 * furrow);
            vertex(x + unit * dy * q, y - unit * dx * q, lift, tint, coverage, u, t);
            if (!i || !j) continue;
            const v = p.length / 3 - 1, prev = v - cols - 1;
            idx.push(prev - 1, prev, v, prev - 1, v, v - 1);
          }
        }
      }
    }
    finish(.348);
  }

  // A fine, tapered ribbon follows the outside of a larger clump.
  // Its dark edge and narrow lit ridge share the existing fibre draw.
  function wisp(f, tint, path, out = null) {
    const n = path.length - 1;
    const axis = new T.Vector3(),
      side = new T.Vector3(),
      normal = new T.Vector3();
    sheet(f, pelt(tint), 2, n, (u, t) => {
      const i = Math.round(t * n);
      const [x, y, z, width] = path[i];
      if (!u) {
        axis
          .fromArray(path[min(n, i + 1)])
          .sub(normal.fromArray(path[max(i - 1, 0)]))
          .normalize();
        if (out) normal.fromArray(out);
        else normal.set(x, y - 52, z + 13);
        side.crossVectors(axis, normal).normalize();
        normal.crossVectors(side, axis).normalize();
      }
      const along = width * (2 * u - 1);
      const lift = width * sin(pi * u) * 0.412;
      const glow = 0.657 + 0.49 * sin(pi * u) + 0.127 * sin(pi * t);
      return [
        x + side.x * along + normal.x * lift,
        y + side.y * along + normal.y * lift,
        z + side.z * along + normal.z * lift,
        glow,
        glow,
        glow,
        u * .0236,
        t * .421,
      ];
    });
  }
  // A combed lock uses the tangent of its spine and an outward reference
  // to keep the wide face against the scalp even as the hair curls over.
  function lock(f, m, tone, guide, slim = 0.53, out = null, curled = false) {
    const { studio, Y } = m;
    const spine = guide.map(([x, y, z, w], i) => [i, x, Y(y), z, w]);
    const steps = studio ? 3 * guide.length : guide.length;
    const line = Array.from({ length: steps + 1 }, (_, i) =>
      sampleAt(spine, ((spine.length - 1) * i) / steps),
    );
    const point = new T.Vector3(),
      axis = new T.Vector3(),
      up = new T.Vector3(),
      across = new T.Vector3();
    const light = [];
    const dark = [];
    const breakUp = 4.781 * sin(guide[1][0] * 0.361 + guide[0][2] * 0.411);
    const fringe = !out && (m.v.hair === 1 || m.v.hair === 2);
    const tails = curled && studio ? Array.from({ length: 13 }, () => []) : null;
    let j, h;
    sheet(f, pelt(tone), studio ? 14 : 6, steps, (u, v) => {
      if (!u) {
        j = Math.round(v * steps);
        point.fromArray(line[j]);
        axis
          .fromArray(line[min(j + 1, steps)])
          .sub(up.fromArray(line[max(0, j - 1)]))
          .normalize();
        if (out) up.fromArray(out);
        else up.set(point.x, point.y - 52, point.z + 19);
        across.crossVectors(axis, up).normalize();
        up.crossVectors(across, axis).normalize();
        h = max(0.07, line[j][3]);
        if (fringe) h *= .931 + .067*sin(v*10.883+breakUp) + .039*cos(23.719*v-breakUp);
        // Follow the twist around the upturned ends of the moustache.
        // Each strand emerges from the main lock, keeping its own
        // length and curvature as it separates from its neighbours.
        if (tails) {
          for (let k = 0; k < tails.length; k++) {
            const phase = k * 4.793 + breakUp;
            const start = 0.046 + 0.037 * (k % 6);
            const end = 1 - 0.036 * (k % 5);
            if (v < start || v > end) continue;
            const fall = band(v, start, start + 0.19) * band(v, end, end - 0.177);
            const angle = (k - 6) * 0.224 + 0.334 * sin(7.79 * v + phase) + 0.18 * v;
            const spread = (0.92 + 0.126 * fall) * h + fall * (0.623 + 0.723 * cos(10.281 * v + phase));
            const x = sin(angle) * spread;
            const z = cos(angle) * (slim * spread + 0.566 * fall);
            const width = 0.041 + fall * min(0.182 * h, 0.436 + 0.234 * sin(phase));
            tails[k].push([
              point.x + across.x * x + up.x * z,
              point.y + across.y * x + up.y * z,
              point.z + across.z * x + up.z * z,
              width,
            ]);
          }
        }
        if (studio && !out) {
          for (const d of sides) {
            const offset = d * (0.339 + 0.267 * sin(6.168 * v + breakUp + d));
            const b = offset * h;
            const k = h * slim * (1.092 - offset * offset * 0.59) + 1.29 * sin(pi * v);
            (d > 0 ? light : dark).push([
              point.x + across.x * b + up.x * k,
              point.y + across.y * b + up.y * k,
              point.z + across.z * b + up.z * k,
              0.097 + min(1.676, 0.144 * h) * sin(pi * v) ** 0.521,
            ]);
          }
        }
      }
      const s = (u - 0.5) * tau;
      const turn = 0.71 * sin(v * 4.38 + breakUp) + 0.319 * sin(s * 2 + breakUp);
      const split = 0.777 * sin(3.8 * s + 2.419 * v + turn) + 0.221 * cos(5.61 * s - 1.69 * v);
      const ridge = fringe ? .917 + .157*cos(2*s + 4.711*v + turn) + .088*sin(3*s + breakUp + 8.832*v)
        : 0.731 + 0.414 * abs(sin(5 * s + turn));
      const x = h * sin(s) * (0.93 + 0.085 * ridge),
        z = h * slim * cos(s) * (0.61 + ridge * 0.423);
      const root = fringe ? 0.783 + 0.217 * sin(pi * v) + 0.161 * split : 1;
      const glow = ridge * (0.72 + 0.311 * sin(pi * v)) * (0.881 + 0.247 * cos(2 * s + turn)) * root;
      return [
        point.x + across.x * x + up.x * z,
        point.y + across.y * x + up.y * z,
        point.z + across.z * x + up.z * z,
        glow,
        glow,
        glow,
        u * .168 + turn * .0083 + (fringe ? .017*sin(3.77*v + breakUp) : 0),
        v * .616,
      ];
    });
    if (tails) {
      for (const [i, path] of tails.entries()) {
        const highlight = i % 2 ? 0.688 + 0.134 * cos(i) : 1.267 + 0.227 * sin(i);
        wisp(f, shade(tone, highlight), path, out);
      }
    }
    if (light.length) {
      wisp(f, shade(tone, 1.54), light);
      wisp(f, shade(tone, 0.62), dark);
    }
  }
  function hairdo(f, m) {
    const { section, depth, Y, studio, hair, age, hairline } = m;
    const style = m.v.hair;
    if (style === 6) return;
    const short = style === 0,
      part = style === 1,
      curls = style === 3,
      bound = style === 4,
      plaited = style === 5;
    const mass = [12, 29, 32, 35, 14, 11][style];
    const locks = [28, 17, 21, 23, 24, 21][style];
    const pepper = mix(hair, 0xb1aca4, 0.24 * age);
    const burn = m.v.beard >= 4 && m.v.beardTone;
    const ratio = new T.Color(1, 1, 1);
    if (burn) {
      const root = new T.Color(hair),
        lower = new T.Color(FrostLikeness.tones.beardTone[burn]);
      ratio.setRGB(lower.r / root.r, lower.g / root.g, lower.b / root.b);
    }
    // Direction changes over the head. The left and right banks of a
    // side part meet along a curved line. A bound style pulls both the
    // temples and nape up towards the knot. The UVs follow this flow.
    function direction(a, t) {
      const k = sin(t * pi);
      const front = band(cos(a), -0.73, 0.786);
      const sweep = part
        ? 0.679 * sin(a - 0.589) - 0.1 * front
        : bound
          ? -.497 * sin(a) * (.646 + .437 * front) - .073*cos(a + .816)
          : style === 2
            ? 0.288 * sin(a) - 0.119 * front
            : 0.112 * sin(3 * a);
      if (plaited) {
        // Sweep the temple fibres toward the crown on either side of
        // the centre part. Keep a positive spacing across that part:
        // collapsing the two banks into it bends the fibres sideways.
        const part = .142 * sin(2*a) + .278 * sin(a) + .116*sin(3.36*a);
        const wave = .063 * sin(5.611*a + 2.718*t) + .03*cos(12.77*a - 6.56*t);
        const braid = -k * (part + wave) - .169*sin(a)*t;
        const fall = -.287 * sin(a) * k + .033 * sin(2.17*t + 1.4*a) * k - .019 * t;
        return lerp(fall, braid, band(abs(a), .481, 1.416));
      }
      const flick = 0.068 * cos(7 * a + t * 5.77) + 0.117 * sin(3 * a - 4.37 * t);
      return k * (sweep + flick * (short ? .51 : bound ? .264 : 1)) + t * (bound ? -.016 : .241);
    }
    function whorl(t) {
      const turn = [-1.24, 1.058, -0.732, 1.07, -0.117, 0.358][style];
      return turn * (0.718 * band(t, 0.348, 0.982) + 0.461 * band(t, 0.763, 1));
    }
    function cap(a, t) {
      const root = hairline(a),
        y = lerp(root, 194, t);
      const sample = section(y);
      const [w, c, h] = sample;
      const curve = band(y, 67, 194),
        front = cos(a);
      const crown = curve * (0.72 + 0.28 * band(front, -0.89, 0.71));
      // The comb curls around the crown to either side of a parting.
      const edge = plaited ? band(abs(a), .872, .385) * band(t, .847, .512) : 0;
      const phi = a + direction(a, t) + whorl(t) * (1 - edge);
      const swirl = bound
        ? .696*sin(3*phi + .713*t) + .418*cos(7*phi - 1.072*t)
        : 1.114 * sin(3 * phi + 3.241 * t) + 0.636 * cos(7 * phi - t * 2.94);
      const wave = 0.5 + 0.5 * sin(phi * 4 + 3.84 * t + swirl * 0.4);
      const comb = phi * locks * 0.5 + swirl;
      const roots = plaited ? phi + .027 + .019 * sin(4.36*t) : 0;
      let ridge = 0.64 * abs(sin(comb)) + 0.36 * abs(sin(1.98 * comb + 0.76 * cos(33 * phi) + t));
      let strand = 0.72 * sin(33 * phi - 2.59 * t + swirl) + 0.28 * sin(53 * phi + swirl);
      if (edge) {
        const liftLine = roots + .031 * sin(8.61 * roots + .9*t) - .024 * cos(14.31*roots - t);
        ridge = lerp(ridge, .651 * abs(sin(liftLine*16)) + .349 * abs(sin(liftLine*36.412+.713*t)), edge);
        strand = lerp(strand, .663 * sin(liftLine*31.43) + .337 * sin(58.74*roots + 2.41*t), edge);
      }
      const curl = curls ? sin(a * 17 + 2.3 * cos(t * 18)) * cos(t * 35 + 1.91 * cos(a * 14)) : 0;
      const parting = part ? bell(phi - 0.439 - 0.27 * t, 0.052)
        : plaited ? .864 * bell(roots, .048) : 0;
      const temple = band(front, .618, .04)*band(front, -.81, -.184);
      const crop = temple*bell(y-67,61)*(bound ? .37 : curls ? .153 : .429);
      const massAt = ((short ? 4.67 : curls ? 15.8 : 7.74) + mass * crown)*(1-crop);
      const face = curls ? 0.734 + 0.306 * curl : 0.587 + 0.361 * ridge + 0.167 * wave + 0.084 * strand;
      const limit = band(t, 0, short ? .162 : bound ? .227 : .181) * band(t, 1, .819);
      // Sink the first loop under the skin. The locks grow out of this
      // edge. Keep clearance at the nape where the neck moves separately.
      const rootBand = band(front,-.27,.366) * band(t, .098, .007);
      const rim = studio ? .928 - 1.119 * rootBand : 2.181 - 2.378 * rootBand;
      const r = lerp(rim, massAt * (face - 0.323 * parting), limit);
      let xx = sin(a) * w;
      let zz = front > 0 ? depth(xx, y, sample) : c + h * front;
      // At the nape the neck overtakes the curve of the skull. Drape the
      // roots over the union of both surfaces, with a little clearance
      // for the blended turn of the upper neck. The same projection also
      // keeps the fine ends from disappearing into a straight cut line.
      if (front < -0.32 && y < -53) {
        const neckY = Y(y) / (1 + 0.788 * (m.sy - 1));
        const [width, forward, rear] = sampleAt(throatRows, neckY);
        const center = (forward + rear) * 0.5;
        const radius = (forward - rear) * 0.5 + 2.361;
        const span = width + m.mid - 57 + 2.154;
        const k = Math.hypot(xx / span, (zz - center) / radius);
        const overlap = 1 - k;
        const lift = (overlap + sqrt(overlap * overlap + 0.0054)) * 0.5 / max(0.1, k);
        const blend = lift * band(front, -0.32, -0.685) * band(y, -53, -77);
        xx += xx * blend;
        zz += (zz - center) * blend;
      }
      const lift = sin(4.12*phi + .611*sin(9.86*a-3.6*t) + 1.91*t);
      const clump = .584*lift + .416*sin(11.26*phi - 8.16*t+1.1*swirl);
      const radial = r * (1 - 0.493 * curve) *
        (1 + (bound ? .074 : .184)*clump*band(t, .894, .186));
      const top = t ** 3;
      const quiff = style === 2 ? band(front, 0.14, 0.86) * band(t, 0.012, 0.196) * band(t, 1, 0.564) : 0;
      const offY =
        lerp(r * (0.283 + 0.717 * curve), mass - 0.387, top) + quiff * (9.21 + 14.69 * curve + 3.284 * swirl);
      const offX = top * (part ? -14.11 : bound ? -8.34 : 5.47) + quiff * 15.164;
      const offZ = top * (bound ? -39.5 : -11.5) + quiff * (19.743 - 28.67 * t);
      // Flowing, irregular groups are darkened at their shared root.
      // The fibre texture follows each parting and remains coarse enough
      // to read at portrait scale after mip filtering.
      const bunch = .5 + .5 * sin(2*comb + 1.019*sin(phi*19.368-t*4.413));
      const low = band(front,.861,-.891) * band(t,.79,.106);
      const shade = bound ? .183 + .466*face + .089*strand + .131*wave + .147*bunch
        : .183 + .496*face + .151*strand + .171*wave + .153*bunch;
      const value = lerp(.411, shade, band(t,0,.241)) * (1-.531*parting) * (1-.361*low) * (1+.164*clump);
      const lock = .5 + .5 * cos(11 * phi + .93 * cos(7.91 * phi - t * 2.763) + 1.77 * t);
      const hue = value * (1 + .613 * (lock - .5) * band(t, .481, .833));
      const light = lerp(hue * (1 - edge * (.192 + .113 * cos(52.61*roots))), 0.731, band(t, 0.96, 1));
      const blend = burn && abs(a) < 1.38 ? band(y + 3.81 * strand, 2, -42) : 0;
      const x = xx + sin(a)*radial + offX, up = y + offY;
      let z = zz + front*radial + offZ;
      // The analytic skull and the faceted surface meet at slightly
      // different depths. Follow the triangles at the leading edge so
      // the fringe does not alternately disappear and protrude.
      if (t < .137 && front > .267) {
        const seam = band(t,.137,.037)*band(front,.267,.612);
        const lift = lerp(-.411,studio?1.132:1.828,band(t,.001,.038));
        z = lerp(z,m.skinAt(x,up)+lift,seam);
      }
      return [
        x, Y(up), z,
        light * lerp(1, ratio.r, blend),
        light * lerp(1, ratio.g, blend),
        light * lerp(1, ratio.b, blend),
        .20713*phi + (.009*swirl + .0071*sin(3*a+2.371*t)) * (1 - .913*edge),
        t*.722 + wave*.131*(1 - .891*edge),
      ];
    }
    const width = studio ? 147 : 60;
    const rows = studio ? (curls ? 46 : 30) : 12;
    sheet(f, pelt(hair), width, rows, (u, h) => {
      const t = h + .929 * (1 - h) * band(h, .506, 1);
      const a = 2 * u - 1;
      const phi = pi * (a * 0.778 + a ** 3 * 0.222);
      const sample = cap(phi, t);
      // Close the irregular flow at the nape, keeping two complete
      // texture repeats. Add density at the back where the part turns.
      const fade = 0.5 * band(abs(phi), 2.677, pi);
      if (fade > 0) {
        const turn = Math.sign(phi) * tau;
        const alt = cap(phi - turn, t);
        alt[6] += turn * 0.20713;
        for (let i = 0; i < sample.length; i++) sample[i] = lerp(sample[i], alt[i], fade);
      }
      sample[6] += (2 / tau - 0.20713) * (phi - sin(phi));
      return sample;
    }, false, 1, true);
    softenEdge(
      f,
      m,
      width,
      rows,
      (u,t) => band(t,short ? .173 : .167,.016) * (short ? .852 : .821),
      pelt(0).material,
    );
    const capPart = f.parts.get(pelt(0).material);
    const lockStart = capPart.p.length;
    closeRings(capPart, lockStart - 3 * (width + 1) * (rows + 1), width, rows);
    const comb = (points, color = hair, slim = 0.357, out = null) =>
      lock(
        f,
        m,
        color,
        points.map(([x, y, z, w]) => {
          const side = x*m.mid/57;
          if (!(part || style===2)) return [side,y,z,w];
          // The brow curves back on the narrow and older profiles. Draw
          // the last few millimetres of the lock down towards that brow
          // instead of leaving a sharp sliver suspended over the skin.
          const span = section(y)[0];
          const turn = Math.asin(min(.996, max(-.996,side/span)));
          const near = band(y - hairline(turn), 27.18,-4.183)*band(abs(turn),1.491,.46);
          const reach = m.skinAt(side,y) + .771 + .698*w;
          return [side,y,lerp(z,reach,.937*near), w*(1-.249*near)];
        }),
        slim,
        out,
      );
    const warm = shade(hair, m.v.tint >= 6 ? 1.138 : 1.267);
    if (short) {
      // The hair is cut in banks. Anchor each bank in the crown, then
      // measure its taper against the sitter's brow all the way down to
      // the skin. Adjacent tips share a bend without ending in a line.
      const rows = studio ? 13 : 6;
      const columns = studio ? 6 : 3;
      for (let i = -9; i <= 9; i++) {
        const a = i * 0.092 + 0.011 * sin(4.83 * i);
        const k = cos(i * 1.973 + 2.091);
        const roll = sin(4.732 * i + 0.397);
        const lean = 0.173 + 0.038 * cos(8.16 * a) + 0.047 * k;
        const span = 0.072 + 0.016 * k + 0.009 * roll;
        const drop = (2.71 + 3.94 * k + 2.119 * roll + 3.16 * cos(6.61 * a)) * band(abs(a), 0.999, 0.581);
        const rise = 52.1 + 5.7 * k - 11.56 * roll;
        const angle = (t) => a + lean * (1 - t) ** 1.263 + 0.027 * roll * sin(t * pi);
        const edge = (u, t) => {
          const x = 2 * u - 1;
          const sweep = sin(t * pi);
          const width = span * (0.011 + 0.849 * sweep ** 0.729 + 0.159 * (1 - t));
          const b = angle(t) + width * x;
          const level = hairline(b);
          const y = level + rise * (1 - t) ** 1.227 - drop * t * t;
          const [w] = section(y);
          const raw = w * sin(b);
          const [p, h, z] = y > level
            ? cap(b, (y - level) / (194 - level))
            : [raw, Y(y), m.skinAt(raw, y)];
          const curl = sin(7.734 * x + 3.12 * t + roll);
          const ridge = 1 - x * x;
          const top = (0.961 + 1.318 * ridge + 0.146 * curl) * sweep;
          const lift = top + 0.164 + k * 0.171 - 0.976 * band(t, 0.32, 0) - x*x*0.627;
          const light = 0.584 + 0.419 * ridge + 0.187 * curl + 0.173 * roll;
          return [p + sin(b) * lift, h, z + cos(b) * lift, light, light, light, u * 0.077, t * 0.412];
        };
        sheet(f, pelt(roll < -0.827 ? shade(pepper, 0.784) : hair), columns, rows, edge, true);
        softenEdge(f, m, columns, rows, (u, t) =>
          0.763 * band(t, 0.642, 1) + 0.176 * abs(2 * u - 1) ** 4 * band(t, 0.449, 0.776), pelt(0).material);
        if (studio) {
          const points = [];
          for (let j = 0; j <= 9; j++) {
            const t = 0.103 + 0.093 * j;
            const arc = sin(pi * j / 9);
            const [x, h, z] = edge(0.389 + 0.198 * k + 0.173 * arc, t);
            points.push([x, h, z + 0.418 * arc, 0.071 + 0.419 * arc]);
          }
          wisp(f, k > -0.13 ? warm : shade(hair, 0.608), points);
        }
      }
    } else if (part) {
      comb(
        [
          [59, 152, 96, 2],
          [34, 181, 111, 14],
          [-11, 183, 114, 23],
          [-64, 158, 125, 25],
          [-108, 127, 103, 18],
          [-129, 79, 62, 1],
        ],
        shade(hair, 0.91),
      );
      comb(
        [
          [66, 128, 121, 1],
          [34, 149, 147, 11.7],
          [-19, 143, 154, 20],
          [-82, 121, 131, 17.3],
          [-116, 97, 91, 11],
          [-129, 64, 55, 0.368],
        ],
        shade(hair, 1.097),
      );
      comb(
        [
          [54, 131, 133, 4],
          [29, 124, 149, 8.46],
          [-12, 119, 155, 10.23],
          [-45, 105, 145, 4.697],
          [-74, 89, 131, 0.197],
        ],
        warm,
        0.366,
      );
      comb(
        [
          [65, 144, 114, 3],
          [84, 136, 115, 13],
          [114, 101, 102, 15],
          [134, 65, 73, 12],
          [129, 27, 59, 0.5],
        ],
        hair,
      );
      if (studio) {
        comb(
          [
            [38, 171, 109, 1],
            [10, 161, 142, 11],
            [-39, 146, 149, 14],
            [-92, 136, 116, 10],
            [-125, 101, 73, 0.38],
          ],
          warm,
        );
        comb(
          [
            [53, 129, 139, 2.7],
            [42, 117, 149, 6.1],
            [29, 106, 158, 3.71],
            [12, 98, 156, 1.9],
            [-5, 88, 149, 0.146],
          ],
          hair,
          0.414,
        );
      }
      // Thin, separated tips leave the edge of the part. Interleave
      // warm and dark strands with the sculpted locks and tuck their
      // ends into the measured hairline, just clear of the eyebrows.
      if (studio) for(let i=0;i<17;i++){
        const k=(i+.5)/17;
        const wave=sin(i*6.983), bend=cos(i*4.53);
        const path=[];
        const xEnd = 14 - k*118 + wave*7.14;
        const yEnd = 89 + 13.73 * sin(k * pi) - 10.61 * k + bend * 9.74;
        for(let j=0;j<=9;j++){
          const t=j/9;
          const arch=sin(t*pi);
          const x = lerp(58 + 11.12*wave,xEnd,t) + (5-26*k+7*bend)*arch;
          const y = lerp(141+wave*12.74,yEnd,t) + (4+8*wave+19*k)*arch;
          const point = clamp(t*1.061);
          const shell=m.skinAt(x,y/m.sy);
          const top=154-18*k-41*max(0,k-.427)+12.89*arch;
          const z = max(shell+.41,min(shell+1.361+(9.69+3.42*wave)*arch,
            lerp(top+wave*5.61,shell+.796,band(point,.713,1))));
          path.push([x,y,z,.051+(.932+wave*.354)*arch**.771]);
        }
        wisp(f,shade(hair,i%3===1?1.272:.799+.228*bend),path);
      }
    } else if (style === 2) {
      // Follow the raised scalp all the way from the broken fringe to
      // the crown. Individual tufts fan out, then fold back under it.
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.236 + 0.062 * cos(i * 3.66);
        const directionBias = sin(i * 2.487 + 0.728);
        const width = 14.81 + 3.871 * sin(i * 1.794);
        const length = 0.738 + 0.147 * directionBias;
        const path = [];
        for (let j = 0; j <= 6; j++) {
          const h = j / 6,
            t = 0.042 + length * h;
          const b = a + 0.148 * sin(pi * h) * directionBias - 0.837 * direction(a, t);
          const [x, y, z] = cap(b, t);
          const k = sin(pi * h);
          const outward = (5.45 + 1.512 * directionBias) * k - 1.91;
          path.push([
            x + sin(b) * outward,
            (y + outward * 0.776) / m.sy,
            z + cos(b) * (outward + 3.65 * sin(t * tau)),
            0.461 + width * k ** 0.583,
          ]);
        }
        lock(f, m, i % 3 ? hair : warm, path, 0.338);
      }
      // Root the curl in a real tuft. On a narrow or aged forehead the
      // root travels with the scalp instead of hanging in front of it.
      const front = [];
      for (const [a,t,h] of [[-.266,.391,1.281],[-.327,.232,6.463],[-.401,.126,5.219],[-.482,.057,3.061]]) {
        const [x,y,z] = cap(a,t);
        front.push([x,y/m.sy,z + h*.692 - 1.734,h]);
      }
      const [x,y] = front.at(-1);
      front.push([x+2.81,y-12.741,m.skinAt(x+2.81,y-12.741)+.921,.159]);
      lock(f,m,warm,front,.324);
    } else if (curls) {
      // Alternate curl direction and vary the root level. Some locks
      // turn under the outer layer while others break the silhouette.
      const count = studio ? 44 : 24;
      for (let i = 0; i < count; i++) {
        const a = (i / count - 0.5) * tau + 0.027 * cos(i * 5.417);
        const bias = sin(i * 1.794 + 0.228);
        const [x, y, z] = cap(a, 0.089 + 0.037 * bias);
        const r = 11.614 + 4.11 * cos(i * 5.33);
        const path = [];
        for (let j = 0; j <= 10; j++) {
          const t = j / 10;
          const b = (i % 3 ? 1 : -1) * t * (5.638 + 1.173 * bias) + 1.268 + 0.666 * bias;
          const h = r * (1 - 0.58 * t);
          const dx = h * cos(b),
            dy = h * sin(b);
          const lift = 4.152 + 4.86 * sin(t * 3.79) - 2.14 * bias;
          path.push([
            x + dx * cos(a) + sin(a) * lift,
            y + dy - 4.49 + 2.71 * sin(i),
            z + cos(a) * lift - sin(a) * dx,
            lerp(r * 0.648, 0.348, t),
          ]);
        }
        strand(f, pelt(i % 3 ? hair : warm), path, studio ? 7 : 4);
      }
    } else if (style === 4) {
      // Several interlocking loops are tucked under a slanted metal
      // pin. Their long axes tilt in opposite directions around the tie.
      const tie = Art.hide(0x5a2921),
        edge = alloy(0xd49a48);
      strand(
        f,
        pelt(hair),
        [
          [0, Y(139), -64, 51],
          [-5, Y(174), -97, 44],
          [-11, Y(211), -129, 34],
          [-12, Y(228), -143, 21],
        ],
        12,
      );
      strand(
        f,
        tie,
        [
          [-5, Y(167), -92, 53],
          [-7, Y(186), -115, 47],
        ],
        16,
      );
      for (let j = 0; j < 2; j++) {
        const y = Y(169 + 10 * j),
          z = -94 - j * 11;
        strand(
          f,
          edge,
          [
            [-5, y, z, 53 - 4 * j],
            [-5, y + 3.11, z - 3.36, 53 - 4 * j],
          ],
          16,
        );
      }
      // Tilt the coiled knot along the leather tie. Vary both the
      // latitude and the section of each lock so the loops tuck under
      // their neighbours before crossing the pin at the back.
      const loops = studio ? 7 : 5;
      const pin = (a, elevation, radius) => {
        const distance = radius * cos(elevation);
        const h = radius * sin(elevation) * 0.771;
        const z = distance * cos(a);
        return [
          -11.72 + distance * sin(a) - 0.091 * h,
          Y(221.7 + 0.814 * h + 0.581 * z),
          -145.3 - 0.581 * h + 0.814 * z,
        ];
      };
      sheet(f, pelt(shade(hair, 0.619)), studio ? 24 : 13, studio ? 9 : 5, (u, t) =>
        [...pin(tau * u, (t - 0.5) * 3.133, 62.42), 0.746 + 0.156 * sin(u * 4 * tau + t)]);
      for (let i = 0; i < loops; i++) {
        const q = i / (loops - 1);
        const elevation = lerp(-1.044, 1.374, q);
        const turns = studio ? 32 : 17;
        const fleece = [];
        sheet(f, pelt(i % 3 === 1 ? warm : hair), studio ? 10 : 5, turns, (u, t) => {
          const a = tau*t + .816*i;
          const s = tau * (u - 0.5);
          // Adjacent turns share the big sweep. A smaller local deviation
          // carries a single lock below its neighbour and back over it.
          const twist = .278*cos(a-.144*i) + .099*sin(2*a + 1.982*i);
          const curl = 0.071 * sin(11 * a + s * 3);
          const latitude = elevation + twist + (studio ? 0.294 : 0.418) * sin(s);
          const fibre = .291 + .709 * sin(3*s + 1.109 * sin(2*a + i)) ** 2;
          const radius = 64.16 + 4.49 * sin(3 * a - 2.26 * i) + (11.56 + fibre) * cos(s);
          const light = (.782 + .224*cos(s) + curl) * (.559 + .434*fibre);
          if (studio && !u) {
            const h = elevation + twist + 0.103 * cos(a * 4 - 2.781 * i);
            fleece.push([...pin(a, h, radius + 22.79 + 1.663*t), .134 + sin(t*pi) * (1.056 + .294*cos(4*a))]);
          }
          return [...pin(a, latitude, radius), light, light, light, u * 0.653 + 0.02 * cos(a * 2), t * 2];
        }, true);
        if (studio) wisp(f, i % 2 ? shade(hair, 0.583) : shade(hair, 1.299), fleece);
      }
      // Cross the bundled coils with a loose turn of hair and tuck
      // its tapered ends into the mass just above the pin.
      if (studio) for (const side of sides) {
        const path = [];
        for (let j = 0; j <= 6; j++) {
          const t = j / 6;
          const a = side * (0.604 + 1.336 * t + 0.247 * sin(4 * t - side));
          const [x, y, z] = pin(a, -1.27 + 2.87 * t, 51 + 21.86 * sin(pi * t) ** 0.469);
          path.push([x, y / m.sy, z, 1.1 + 12.37 * sin(pi * t)]);
        }
        lock(f, m, side > 0 ? hair : shade(hair, 0.896), path, 0.469);
      }
      strand(
        f,
        edge,
        [
          [-116, Y(213), -144, 4.74],
          [57, Y(236), -127, 4.37],
          [104, Y(242), -122, 0.731],
        ],
        6,
      );
      f.rock(edge, -0.114, Y(0.213), -0.144, 0.033, 0.034, 0.032);
      f.rock(alloy(0xa24e2a), -0.119, Y(0.215), -0.132, 0.019, 0.022, 0.018);
      for (const d of sides) {
        const pts = [
          [109, 103, 88, 4],
          [117, 71, 84, 8],
          [114, 39, 99, 6],
          [116, 7, 80, 3],
          [104, -21, 96, 0.28],
        ];
        comb(
          pts.map(([x, ...rest]) => [d * x, ...rest]),
          d > 0 ? hair : warm,
        );
      }
    } else {
      // Follow the wearer's own cap from the hairline over the crown.
      // The two lower knots then clear the turning neck and tuck under
      // the mail collar. Each plait has its own moving local frame.
      const stations = [
        [0, .237, .004], [.56, .339, .214], [1, .447, .391],
        [1.47, .548, .626], [2, .787, .781], [2.52, 1.226, .871],
        [3, 1.684, .868], [3.54, 2.104, .842], [4, 2.397, .758],
        [5, 2.619, .591], [6, 2.759, .327], [6.9, 2.776, .072],
      ];
      for (const d of sides) {
        const steps = studio ? 68 : 32;
        const braid = stations.map(([s, a, t]) => {
          const theta = d*a + .0177*sin(2.784*s+.831*d);
          const [x, y, z] = cap(theta, t);
          const point = new T.Vector3(x,y,z);
          const normal = new T.Vector3(.706*x, y-38.61, z+17.88).normalize();
          const lift = lerp(-4.742, 7.716, band(s,0,1.443)) + 2.871*band(s,4.81,6.027);
          point.addScaledVector(normal, lift);
          return [s, point.x, point.y, point.z];
        });
        braid.push([7.68, d*44*m.mid/57, Y(-118), -124], [8.5, d*35*m.mid/57,Y(-166),-102],
          [9, d*23*m.mid/57,Y(-197),-88]);
        const turn = (t) => (4.683*t + .063*sin(12.36*t+.18*d))*tau + d*.268;
        // A few fine locks from each bank are gathered into the plait.
        // Both ends tuck into the cap. The crest of the arc catches light.
        if (studio) for (let i=0;i<14;i++) {
          const anchor = stations[1+(i>>1)];
          const inward = i%2 ? -1 : 1;
          const path = [];
          const phase = sin(3.71*i+d);
          const start = .142 + .049*phase;
          for (let j=0;j<=8;j++) {
            const u = j/8, k = 1-u;
            const a = d*(anchor[1] + inward*(.293+.098*phase)*k**1.3);
            const t = max(.003,anchor[2] - k*start);
            const [x,y,z] = cap(a,t);
            const lift = 3.824*sin(pi*u)-1.391;
            path.push([x+lift*sin(a),y+.598*lift,z+lift*cos(a),.083+(1.338+.493*phase)*sin(pi*u)]);
          }
          wisp(f,shade(hair,i%2 ? .683 : 1.088),path);
        }
        const frames = [];
        for (let i=0; i<=steps; i++) {
          const t = i/steps, s = 9*t;
          const p = new T.Vector3().fromArray(sampleAt(braid, s));
          const axis = new T.Vector3().fromArray(sampleAt(braid, s+.126))
            .sub(new T.Vector3().fromArray(sampleAt(braid, s-.126))).normalize();
          const outer = new T.Vector3(.686*p.x,p.y-42.432,p.z+18.71);
          const edge = new T.Vector3().crossVectors(axis,outer).normalize();
          outer.crossVectors(edge,axis).normalize();
          frames.push({p,outer,edge});
        }
        for (let j = 0; j < 3; j++) {
          const path = [];
          for (let i = 0; i <= steps; i++) {
            const t = i / steps, s = 9*t, {p,outer,edge} = frames[i];
            // At each crossing the locks have the same lateral offset.
            // Opposite normal offsets put one over and the other under.
            const phase = turn(t) + j*tau/3;
            const cinch = 1 - .237*bell(s-5,.269) - .317*bell(s-8.42,.228);
            const taper = band(t,1,.927);
            const k = band(t,-.012,.146) * cinch * (.47+.53*taper);
            const lateral = d * (12.127 + .917*sin(2*phase)) * k * sin(phase);
            const height = (7.331 + .733*cos(5*phase + .486*d)) * k * sin(2*phase);
            const q = p.clone().addScaledVector(edge,lateral).addScaledVector(outer,height);
            const width = 3.561+6.427*k + .71*cos(3.277*phase + 1.25*j);
            path.push([q.x,q.y,q.z,width*taper+.088]);
          }
          const tone = shade(hair, [1.028,1.171,.834][j]);
          if (!studio) {
            strand(f,pelt(tone),path,5);
            continue;
          }
          // Plaited hair compresses where it crosses the next lock.
          // Follow the plait's local frame so the elongated fibres turn
          // with it, with a soft dark underside and uneven broken ridges.
          const axis = new T.Vector3(), away = axis.clone(), edge = axis.clone(), last = axis.clone();
          const strokes = [], wisps = [];
          let lift, s, wring;
          sheet(f,pelt(tone),7,steps,(u,t)=>{
            const i = Math.round(t*steps);
            const [x,y,z,r] = path[i];
            if (!u) {
              axis.fromArray(path[min(steps,i+1)]).sub(last.fromArray(path[max(i-1,0)])).normalize();
              away.set(x+d*19*sin(27.31*t+j), y-43.61, z+18.86);
              edge.crossVectors(axis,away).normalize();
              away.crossVectors(edge,axis).normalize();
              wring = turn(t) + j*tau/3;
              s = .774+.066*cos(2*wring-.381);
              lift = .179*sin(wring+.618) + .042*cos(2.37*wring+j);
              const sweep = .471*sin(3*pi*t+j) + lift;
              const arch = band(t,.017,.127) * band(t,.977,.896);
              const w = r*1.12*sin(sweep), h = r*s*cos(sweep)+2.16*arch-1.237;
              if (i%2===0) {
                const angle = sweep - .713 + .138*sin(wring*1.671);
                const lat = r*1.131*sin(angle), high = r*s*cos(angle) + 2.773*arch-1.367;
                wisps.push([
                  x+edge.x*lat+away.x*high,y+edge.y*lat+away.y*high,z+edge.z*lat+away.z*high,
                  .081 + (.617+.162*sin(wring*1.68))*arch,
                ]);
              }
              strokes.push([
                x+edge.x*w+away.x*h, y+edge.y*w+away.y*h, z+edge.z*w+away.z*h,
                .078 + .762*band(t,.024,.102)*band(t,1,.874),
              ]);
            }
            const a = (u-.5)*tau, wave = cos(3*a+2*lift+.217*wring);
            const w = r*1.12*sin(a), h = r*s*cos(a)*(1+.171*wave);
            const value = (.587+.149*wave+.192*cos(a+lift)+.097*sin(2*wring+a))*
              (.781+.239*band(t,0,.134));
            return [
              x+edge.x*w+away.x*h, y+edge.y*w+away.y*h, z+edge.z*w+away.z*h,
              value,value,value, .116*(u+.117*lift), t*1.218,
            ];
          });
          wisp(f,shade(tone,j===2?.681:1.115),strokes);
          wisp(f,shade(tone,j===2?1.073:.547),wisps);
        }
        for (const z of [-162, -106]) {
          const t = z < -120 ? 5 : 8.42,
            [x, y, b] = sampleAt(braid, t);
          const axis = new T.Vector3().fromArray(sampleAt(braid, t + 0.1))
            .sub(new T.Vector3().fromArray(sampleAt(braid, t - 0.1))).normalize();
          const at = (h, w) => [x + axis.x*h, y + axis.y*h, b + axis.z*h, w];
          const radius = z < -120 ? 18.466 : 16.421;
          strand(f, alloy(0xae663a), [at(-5.9, radius), at(6.22, radius)], 10);
          if (studio) for (const edge of sides)
            strand(f, alloy(0xf6c27e), [at(3.11 * edge, radius+.456), at(5.72 * edge, radius+.712)], 10);
        }
      }
    }
    // The centre part feeds both plaits. Curve the fine growth out to
    // each braid, tapering the sweep before the bundles reach the ear.
    const partSweep = (a) => plaited ? .211 * sin(4.96*a + .137) * band(abs(a), .691, .327) : 0;
    // At a temple the hairline can descend more than a whole lock
    // within a few degrees. Evaluate free ends on the skull at their
    // own heights rather than stepping down each neighbouring tuft.
    function templePoint(a, y, t) {
      const s = section(y);
      const front = cos(a), side = sin(a);
      const x = s[0] * side;
      const z = front > 0 ? depth(x, y, s) : s[1] + s[2] * front;
      const lift = (short ? 3.89 : curls ? 7.27 : 5.97) * band(t, 1, .144);
      return [x + lift * side, Y(y) + .239 * lift, z + lift * front];
    }
    function hairlinePoint(a, y, t, temple) {
      if (temple) return templePoint(a, y, t);
      const start = hairline(a);
      if (y > start) return cap(a, (y - start) / (194 - start));
      const x = section(y)[0] * sin(a);
      return [x, Y(y), m.skinAt(x, y)];
    }
    // Fine strands run with the broad flow above. Some escape the
    // hairline, others curl back into the mass long before the crown.
    // In combat retain just the broken temple and fringe silhouette.
    const count = studio ? (curls ? 41 : 71) : curls ? 12 : 21;
    const strokes = studio ? 8 : 3;
    for (let i = 0; i < count; i++) {
      const r = ((i + 0.5) * 2) / count - 1;
      const a = pi * (r * 0.652 + r ** 3 * 0.348) + 0.014 * sin(i * 43.6);
      const k = sin(27.387 * i + 0.835);
      const bias = cos(i * 4.178 - 1.226);
      const tail = band(abs(a), 1.645, 1.963) * (short ? 0.36 : bound || plaited ? 0.674 : 1);
      const fringe = studio ? band(abs(a),1.269,.817) : 0;
      const temple = studio ? band(abs(a), .682, .986) * band(abs(a), 1.571, 1.283) : 0;
      const sweep = fringe * partSweep(a);
      const tip = (3.787 + 3.515 * bias) * (1-.387*fringe) + tail * (9.41 + 7.73 * k);
      const length = .226 + .126*k;
      const width = (studio ? 0.921 - 0.193 * fringe - .274 * temple : 2.154) * (1 + 0.357 * bias + 1.524 * tail);
      const root = temple ? hairline(a) : 0;
      const points = [];
      for (let j = 0; j <= strokes; j++) {
        const u = j / strokes,
          t = length * (1 - u);
        const arc = sin(pi * u);
        const point = [];
        if (temple < 1) {
          const b = a + (0.054 * k + 0.029 * bias) * arc - 0.153 * direction(a, t)
            + (u - 0.5) * (0.072 + fringe * (.096 * k + .053 * sin(4.92 * a))) + sweep * (1 - u);
          const [x, y, z] = cap(b, t);
          const end = u ** (5 - tail * 1.861);
          const s = x + sin(b) * (1.947 - end) + end * k * 2.36;
          const h = y - end * tip;
          const drift = tail * (2.673 + 6.436 * k + 2.139 * bias) * u * u;
          const edge = z > 77 ? m.skinAt(s, h / m.sy) + 1.05 : z + cos(b) * 1.513;
          const loft = z + cos(b) * (-.481 + 2.389 * arc + .519 * sin(3.1 * u + k));
          point.push(s + drift * cos(b), h, lerp(loft, edge, end) - drift * sin(b));
        }
        if (temple) {
          const angle = a + .064 * (1 - u) * k + .016 * bias * arc;
          const fall = templePoint(angle, root + (37.1 + 11.4 * k) * (1 - u) - tip * u, u);
          for (let q = 0; q < 3; q++) point[q] = temple === 1 ? fall[q] : lerp(point[q], fall[q], temple);
        }
        point.push(width * arc ** (.653 + .04 * temple) + .118 - .025 * temple);
        points.push(point);
      }
      const tone = i % 13 === 4 && abs(a) > 0.839 ? pepper : shade(hair, 0.777 + 0.316 * k);
      wisp(f, tone, points);
      // A fine end covers only part of a pixel at the pier. Carry the
      // skin normal and colour up the fine tips, as on the temples.
      if (fringe || temple)
        softenEdge(f,m,2,strokes,(_u,t)=>max(.987*fringe, .891*temple)*band(t,.286,.952),pelt(0).material);
    }
    if (studio) {
      const n = curls ? 23 : 47;
      for (let i = 0; i < n; i++) {
        const a = (i / n - 0.5) * tau + 0.036 * sin(i * 2.14);
        const fine = i % 3 !== 0;
        const k = sin(i * 1.448 + 0.227);
        const points = [];
        const crown = i % 3 === 2;
        const steps = crown ? 20 : 8;
        for (let j = 0; j <= steps; j++) {
          const u = j / steps;
          const rising = .482 + k * .149;
          const t = crown ? lerp(rising, .981 + .012 * k, 1 - (1 - u) ** 1.419)
            : bound ? .029 + (.873 + .073*k)*u : .081 + .041 * k + (.56 + .252 * k) * u;
          const arch = sin(pi * u);
          const b = a - direction(a, t) * (.752 + k*.196) + (bound ? .153*t*sin(a) : 0)
            - whorl(t) * (crown ? .891 + .119*k : .521);
          const [x, y, z] = cap(b, t);
          const lift = arch * (crown ? 2.122 + .517*k : fine ? 1.774 : 2.631) - .621 + (bound ? .491*arch : 0);
          points.push([
            x + lift * sin(b),
            y + lift * (crown ? .894 : .572),
            z + lift * cos(b),
            0.112 + (crown ? 0.78 : fine ? 0.917 : 1.78) * arch ** 0.477,
          ]);
        }
        wisp(f, i % 7 === 0 ? pepper : shade(hair, fine ? (m.v.tint>=6 ? .939 : 1.079) : bound ? .494 : .619), points);
      }
    }

    // Individual short growth along the hairline follows the roots
    // into the part rather than forming a hard edge across the forehead.
    if (studio) {
      const count = 63, steps = 6;
      for (let i=0;i<count;i++) {
        const a = 1.459*(2*(i+.5)/count-1) + .027*sin(49.86*i);
        const turn = sin(17.723*i+.845), curl = cos(31.183*i+1.93);
        const tilt = (part ? -.161 : -.117*sin(2*a)) + .113*turn + partSweep(a);
        const drop = 1.94+2.124*turn+1.423*curl + (bound ? 1.418*cos(7*a) : 0);
        const temple = band(abs(a),.712,1.052);
        const width = (.456+.217*curl)*(1-.223*temple);
        const root = hairline(a);
        const tone = shade(hair, .764+.214*turn+.187*curl);
        sheet(f,pelt(tone),1,steps,(u,t)=>{
          const arc=sin(pi*t);
          const shift = (.0236*curl*arc + tilt*(1-t)**1.37) * (1-.661*temple);
          const span = (u-.5)*width*(.19+arc**.871)*.01736;
          const theta = a+shift+span;
          const y = root + (29.6+14.51*curl)*(1-t)**1.381 - drop*t*t;
          const [x,h,z] = hairlinePoint(theta,y,t,temple);
          const height = .261 + 1.391*arc + .441*turn - .897*band(t,.263,.044);
          const hue = .712+.413*arc;
          return [x+height*sin(theta),h,z+height*cos(theta),hue,hue,hue,.023*u,.286*t];
        },true);
        softenEdge(f,m,1,steps,(_u,t)=>.971*band(t,.346,.969),pelt(0).material);
      }
    }

    // At the temple the broad locks give way to narrower curved wisps.
    // Follow the measured cheek below the roots. A few tips then turn
    // back towards the ear, stopping above any painted cheek insignia.
    const strands = studio ? 22 : 5, steps = studio ? 8 : 4;
    for (const d of sides) for (let i=0;i<strands;i++) {
      const u=(i+.5)/strands;
      const s=sin(23.871*i+1.462*d), k=cos(9.43*i+2.68*d);
      const angle=d*(.909 + .443*u + .019*s);
      const start=angle+d*(.064+.082*k+.031*s);
      const root=hairline(angle);
      const stop=root - (1.718+6.135*(.5+.5*k)+(bound?3.117:2.274)*sin(u*pi));
      const rise=root+39.71+12.88*s+11.12*k;
      const width = (studio ? .573 : 1.652) + .217*k + .173*s;
      const path=[];
      for(let j=0;j<=steps;j++){
        const t=j/steps;
        const a=lerp(start,angle,t) + d*(.0264*k+.017*s)*sin(pi*t);
        const [x,h,z] = templePoint(a,lerp(rise,stop,t),t);
        const arc=sin(pi*t);
        const lift = .327 + (1.374 + .681*s)*arc - 1.239*band(t,.342,.037);
        path.push([x+lift*sin(a),h,z+lift*cos(a),.068+width*arc**.612]);
      }
      // Smooth the small ridges followed by the lock without moving its
      // root or pulling the free end off the side of the cheek.
      if (studio) {
        let previous = path[0];
        for (let j=1; j<steps; j++) {
          const p = path[j], next = path[j+1];
          path[j] = [.22*previous[0]+.56*p[0]+.22*next[0],p[1],
            .22*previous[2]+.56*p[2]+.22*next[2],p[3]];
          previous = p;
        }
      }
      const tint=burn ? mix(hair,FrostLikeness.tones.beardTone[burn],.457*band(stop,0,-51)):hair;
      wisp(f,shade(tint,.719+.237*s),path);
      softenEdge(f,m,2,steps,(_u,t)=>.951*band(t,.344,.948),pelt(0).material);
    }
    return lockStart;
  }

  // Reuse this outline for both the dense beard and the few short
  // whiskers at its upper edge, including wide and narrow jaws.
  function beardEdge(u, chin) {
    const r = abs(u);
    const edge = chin
      ? -113.4 - 16.67 * u * u
      : -117.3 + 38.78 * band(r, 0.191, 0.679) + 44.86 * band(r, 0.641, 0.911) + 20.6 * band(r, 0.872, 1);
    return edge + 1.72 * sin(67 * u + 1.37) + 1.42 * cos(38 * u) + 1.27 * sin(22 * u);
  }

  // A tapered, pigmented blade rooted on the measured skin. The short
  // hairs grow down the jaw and fan towards the sides of the upper lip.
  // This local sequence never advances the loot or encounter RNG.
  function stubble(f, m, hair) {
    const { v, skin, section } = m;
    const full = v.beard === 1;
    const { p, idx, vertex, finish } = markings(f, m, true);
    const skinColor = new T.Color(skin),
      hairColor = new T.Color(hair);
    const shade = new T.Color();
    let seed = 147617;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const place = (x, y, length, side) => {
      const w = 0.379 + rand() * 0.409;
      const index = p.length / 3;
      const lean = (side + (rand()-.43)*.693)*Math.sign(x)*length;
      shade
        .copy(skinColor)
        .multiplyScalar(.473 + rand()*.357)
        .lerp(hairColor, 0.311 + 0.274 * rand());
      for (const tip of [0, 1]) {
        for (const d of sides) {
          const end = x + lean * tip + d * w * (tip ? 0.176 : 1);
          const h = y - tip * length;
          vertex(end, h, 0.243 + tip * 0.553, shade, tip ? 0.372 : 0.861, d > 0 ? 1 : 0, tip);
        }
      }
      idx.push(index, index + 2, index + 1, index + 1, index + 2, index + 3);
    };
    const chin = v.beard === 3;
    const count = full ? 3614 : v.beard === 2 ? 0 : chin ? 273 : 664;
    for (let j = 0; j < count; j++) {
      let x, y, arc;
      if (full) {
        x = (rand() - 0.5) * 242;
        y = -40.3 - rand() * 121.8;
        if (y > -39 - 65.2 * bell(x, 76.3)) continue;
        arc = section(y);
      } else {
        const u = (rand() - 0.5) * (chin ? 1.99 : 1.51);
        y = beardEdge(u, chin) + 9.23 * rand() ** 2 + 2.34 * rand() - 2.11;
        arc = section(y);
        x = arc[3] * sin(u * (chin ? 0.544 : 1.688));
      }
      // Seed on the neutral jaw, then carry each follicle with the
      // shaped cheek. Keep both the layout and the exact hair budget.
      const a = abs(x);
      if (a > .957*arc[3] || (a < 47 && y > -113 + .0021*x*x)) continue;
      place(x*arc[0]/arc[3],y,.859+rand()*1.827,.173);
    }
    for (let i = 0; i < (full ? 194 : 86); i++) {
      const x = (rand() - 0.5) * 94.7;
      if (abs(x) < 4.4) continue;
      const y = -72.34 - .153*abs(x) - rand()*(full ? 14.781 : 6.211);
      place(x,y,.834+rand()*2.348,.433);
    }
    finish();
  }
  function beard(f, m) {
    const { v, skin, studio, age, section, depth, skinAt, Y } = m;
    const hair = v.beardTone ? FrostLikeness.tones.beardTone[v.beardTone] : m.hair;
    const kind = v.beard;
    if (!kind) return;
    const silver = mix(hair, 0xb2afad, age * 0.46);
    const tone = mix(shade(hair, 0.849), skin, 0.017);
    const long = kind === 5;
    if (studio) stubble(f, m, hair);
    if (kind === 1) return;
    if (kind >= 3) {
      const chin = kind === 3;
      const hang = chin ? 33 : long ? 57 : 17;
      const width = chin ? 12.2 : long ? 24 : 16;
      const beardPoint = (u, t) => {
        const r = abs(u);
        const height = clamp((t - 0.138) / 0.862);
        const a = u * (chin ? 0.544 : 1.354 + 0.334 * (1 - height));
        const top = beardEdge(u, chin);
        const low = -171.77 + u * u * (chin ? 12 : 62);
        const y = lerp(low, top, height),
          s = section(y);
        const x = s[0] * sin(a);
        const z = cos(a) > 0 ? depth(x, y, s) : s[1] + s[2] * cos(a);
        const wrap = band(t, 0, 0.138);
        const rooted = band(height, 1, 0.804) * band(r, 1, 0.899);
        const flow = u + sin(7.85 * t + 4.15 * u) * 0.031 + 0.017 * cos(9.61 * t + 15 * u);
        const curl = sin(9.46 * flow - 1.84 * t) + 0.534 * cos(21 * flow + 2.214 * t);
        const clump = 0.763 * abs(sin((chin ? 14 : 29) * flow + curl)) + 0.237 * cos(13.47 * u - t);
        const fibre = sin(121.32 * flow + curl);
        const length = (1 - height) ** 1.61 * (1 - r ** 2) * rooted;
        const under = length * (hang + 6.774 * clump + 3.78 * curl);
        const reach = width * (1.063 - 0.479 * height) + 4.81 * clump + 1.93 * fibre;
        const offset = (1.23 + rooted * reach) * wrap;
        const bend = sin(7.12 * t + 11.29 * u) * 2.614 * rooted;
        const side = (x + sin(a) * offset + u * length * (chin ? 25.1 : 44.19) + bend) * wrap;
        const tip = long ? length * 112 : length * 10.6;
        const yy = Y(lerp(-137, y - under, wrap));
        const zz = lerp(58, z + tip, wrap) + offset * cos(a);
        const light =
          (0.729 + 0.268 * clump + 0.112 * fibre) * (0.756 + 0.244 * wrap) * (0.84 + 0.232 * rooted);
        return [side, yy, zz, light, light, light, (flow+1)*(chin ? .093 : .251), t*.566];
      };
      const n = studio ? (chin ? 52 : 108) : 32,
        rows = studio ? 20 : 9;
      sheet(f, pelt(tone), n, rows, (u, t) => beardPoint(2 * u - 1, t));
      softenEdge(
        f,
        m,
        n,
        rows,
        (u, t) => 0.42 * max(band(t, 0.907, 1), band(abs(u - 0.5), 0.454, 0.5)),
        pelt(0).material,
      );
      const count = studio ? (chin ? 32 : 69) : chin ? 8 : 14;
      const steps = studio ? 9 : 4;
      for (let i = 0; i < count; i++) {
        const a = (i / (count - 1) - 0.5) * 1.879;
        const seed = cos(i * 13.132 + 0.711);
        const pts = [];
        for (let j = 0; j <= steps; j++) {
          const path = j / steps;
          const t = lerp(0.969 + 0.027 * seed, 0.147 + 0.092 * (1 + seed), path);
          const u = a + 0.028 * sin(i + t * 8.89) + 0.013 * cos(3.334 * i + 9.13 * t);
          const [x, y, z] = beardPoint(u, t);
          pts.push([
            x + 1.89 * u * sin(path * pi),
            y + 4.27 * (1 - path) ** 4 - path ** 3 * (6.112 + 3.55 * seed),
            z + 2.54 * sin(pi * path) + 0.588,
            0.122 + (studio ? 1.917 : 3.181) * (1 + 0.428 * seed) * sin(pi * path) ** 0.51,
          ]);
        }
        wisp(f, i % 9 === 0 ? silver : shade(tone, 1.083 + 0.441 * seed), pts, [a, 0, 1]);
      }
      if (long) {
        // The beard rests over the high gorget. Several smaller tufts
        // emerge separately below a pair of narrow beaten-metal rings.
        const bound = [
          [0, -179, 203, 27.6],
          [-1, -201, 253, 31.7],
          [1, -224, 286, 21.1],
          [2, -242, 302, 16.31],
          [-2, -263, 315, 0.53],
        ];
        lock(f, m, tone, bound, 0.744, [0, 0.41, 1]);
        for (let i = 0; i < (studio ? 18 : 7); i++) {
          const a = (i * 2.618 + 0.298) % tau;
          const k = sin(a),
            c = cos(a);
          const path = bound.map(([x, y, z, w], j) => {
            const r = w + (j > 2 ? 3.12 + 5.51 * sin(a * 4.13) : 0);
            return [x + k * r, Y(y + c * r * 0.639 + j * 1.263), z + c * r * 0.541, 0.148 + w * 0.087];
          });
          wisp(f, i % 5 === 0 ? silver : shade(tone, 1.028 + 0.342 * cos(4.18 * i)), path, [0, 0.72, 1]);
        }
        for (let i = 0; i < 2; i++) {
          const y = -220 - i * 7,
            z = 281 + i * 7;
          strand(
            f,
            alloy(i ? 0xba8951 : 0xe1bb79),
            [
              [1, Y(y), z, 24.18 - 1.5 * i],
              [2, Y(y - 4.14), z + 4, 23.728 - 1.5 * i],
            ],
            12,
          );
        }
      }
    }
    for (const d of sides) {
      // The moustache starts in the skin under the nose. Only the ends
      // lift free, curling out or merging into the longer side whiskers.
      const comb = (u, t) => {
        // Part at the philtrum, then fan over the lip in uneven groups.
        // A few long silkier hairs overlap each corner of the mouth.
        const wave = sin(22.81*u + 2.41*d - 2.74*t);
        const curl = cos(48.17*u - 4.73*t + .624*d);
        const x = d * (1.653 + 48.16*u + t*(2.36 + 6.02*sin(pi*u) + .694*wave));
        const line = -73.61 - 15.471*u*u + .531*d + .843*sin(pi*u) + .549*wave;
        const thickness = 7.614 + 11.267*sin(pi*u)**.63 + 1.317*curl + 1.754*wave;
        const y = line - t * thickness;
        const arch = sin(pi * u) ** 0.548;
        const lift = (2.317 + 5.619*sin(pi*t) + 4.419*t + .827*wave)*arch + (4.619*u + 1.83)*t;
        const light = (.816 + .224*wave + .148*curl) * (.884 + .187*sin(pi*t));
        return [x,Y(y),skinAt(x,y)+lift+1.113,light,light,light,u*.107-t*.038,t*.193];
      };
      const cols = studio ? 24 : 13,
        layers = studio ? 6 : 3;
      sheet(f, pelt(hair), cols, layers, comb, d > 0);
      softenEdge(
        f,
        m,
        cols,
        layers,
        (u, t) => max(.619 * band(t, .511, 0), .431*band(u, .112, 0)),
        pelt(0).material,
      );
      const anchor = (x, y, r, reach) => [d * x, y, skinAt(d * x, y) + reach, r];
      const path = [anchor(14,-79.21,1.37,3.72),anchor(30,-84.73,6.17,7.19),anchor(45,-93.47,7.241,8.116)];
      if (kind === 2)
        path.push(
          anchor(57, -98, 5.79, 12.3),
          anchor(73, -98.4 + d, 4.286, 19.3),
          anchor(84 + d, -91.3 + 2.43 * d, 2.26, 24),
          anchor(87 + 2 * d, -83.8 + 2.19 * d, 0.154, 23.8),
        );
      else if (kind === 3) path.push(anchor(52, -101, 5.87, 8), anchor(47, -129, 0.584, 8.37));
      else path.push(anchor(56, -105, 10.73, 15.44), anchor(68, -119, 6.64, 22), anchor(66, -131, 0.417, 23));
      lock(f, m, hair, path, 0.649, [0, 0, 1], kind === 2);
      if (studio) {
        for (let i = 0; i < 17; i++) {
          const seed = cos(52.471*i + .791*d), kink = sin(24.387*i + 2.718*d);
          const u = (i + .613 + .296*seed) / 18;
          const pts = [];
          for (let j = 0; j <= 5; j++) {
            const t = j / 5;
            const b = sin(pi*t);
            const [x, y, z] = comb(u + (.027 + .014*seed)*b, t);
            const end = t**3;
            pts.push([
              x + d*(.796*seed + (3.316+1.916*kink)*t),
              y + 1.319 - t*2 - end*(2.738 + 1.867*seed),
              z + 1.237 + (1.469 + .893*seed)*b - end*1.586,
              .104 + (.834 + .531*kink)*b**.64,
            ]);
          }
          wisp(f, i % 7 ? shade(tone, i % 2 ? 1.426 : 0.683) : silver, pts, [0, 0, 1]);
        }
      }
    }
  }

  // Build the alternate endpoints once. Only moving vertices are kept,
  // with identical topology and pigments. No extra geometry is drawn.
  function shape(f, tracks, channel, render, states = [1]) {
    render(f, 0);
    if (!tracks) return;
    const ends = new Map();
    for (const [material, part] of f.parts) ends.set(material, part.p.length);
    const prepare = () => {
      const poses = states.map((value) => {
        const form = new Art.Form();
        render(form, value);
        return form.parts;
      });
      for (const [material, target] of poses[0]) {
        const start = ends.get(material) - target.p.length;
        const key = material === pelt(0).material ? "brow" : channel;
        tracks.push({ material, key, start, targets: poses.map((p) => p.get(material)) });
      }
    };
    if (tracks.pending) tracks.pending.push(prepare);
    else prepare();
  }

  // Cache only the exposed skin. Cheek emblems, scars, eyelids, hair
  // and metal are separate surfaces, never recoloured by this pass.
  function weathering(m) {
    const offsets = [];
    const tones = [[], [], [], []];
    const { shell, mid } = m;
    for (const section of m.sections) {
      const y = section.y;
      for (const [x, z, i] of section.row) {
        const a = abs(x);
        if (z < 56 || y < -125 || y > 104 || (a < 50 && y < -71)) continue;
        const grain =
          0.596 +
          0.234 * sin(x * 0.861 + y + cos(y * 3.1 + x * 1.73) * 9.47) +
          0.166 * cos(1.88 * x + 0.447 * y);
        const streak = bell(x + 94.3 + y * 0.181, 9.5) * bell(y + 39, 32);
        const brow = bell(x - 58.7 + y * 0.418, 33) * bell(y - 62, 14.4);
        const temple = bell(a - 96, 19) * bell(y - 35, 31);
        const pad = bell(a - 73, 37) * bell(y + 38, 24) * band(y, -13, -23);
        const nose = bell(x, 18) * bell(y - m.tip, 11.6);
        const wind = (pad + 0.77 * nose + 0.324 * temple) * (0.461 + 0.223 * grain);
        const grime = grain * (0.47 * streak + 0.52 * brow + 0.21 * temple + 0.18 * pad);
        const damp = (temple + 0.41 * brow + 0.26 * nose + 0.32 * pad) * grain ** 2.2;
        const tired = 0.827 * bell(a - mid + 6, 27) * bell(y + 21.8, 6.71);
        if (max(wind, grime, damp, tired) < 0.044) continue;
        offsets.push(i);
        const r = shell.c[i],
          g = shell.c[i + 1],
          b = shell.c[i + 2];
        const dark = 1 - 0.19 * tired;
        tones[0].push(r, g, b);
        // Dust and soot, frost-reddened cheeks, salt and perspiration.
        tones[1].push(r * (dark - grime), g * (dark - grime * 0.97), b * (dark - grime * 0.921));
        tones[2].push(r * (dark + wind * 0.186), g * (dark - wind * 0.21), b * dark + damp * 0.073);
        tones[3].push(r * dark + damp * 0.083, g * dark + damp * 0.123, b * dark + damp * 0.164);
      }
    }
    const colors = tones.map((a) => new Float32Array(a));
    return (surface, start, mask) => {
      const strength = ((mask >>> 14) & 3) / 3;
      const source = colors[0],
        target = colors[mask >>> 30];
      for (let i = 0; i < offsets.length; i++)
        for (let k = 0; k < 3; k++) {
          const index = 3 * i + k;
          surface.base[start + offsets[i] + k] = lerp(source[index], target[index], strength);
        }
      // The armour renderer composes impact light and wet metal over
      // its base colours. Keep its pass and the F3 replay in agreement.
      surface.restored = true;
    };
  }
  // The creases below each socket and at the bridge of the nose have
  // a lit and a recessed side. Interpolate against the actual cheek
  // triangles so the fine edge of each fold stays buried in the skin.
  function creases(f, m) {
    const { mid, age, Y, sections, studio } = m;
    if (!studio) return;
    // These narrow sheets have the same pores and wet sheen as the
    // triangular patch underneath, even at glancing angles to the sun.
    const original = f.group.userData.skinGrain;
    const first = f.parts.get(complexion(0).material).p.length / 3;
    const surface = {},
      grain = [];
    const tone = m.shell.c;
    const line = (steps, width, weight, profile) => {
      sheet(f, complexion(0xffffff), steps, 4, (u, t) => {
        const [x, y] = profile(u, (t - 0.5) * width);
        const arc = sin(pi * u) ** 0.778;
        const crest = bell(t - 0.253, 0.203),
          trough = bell(t - 0.584, 0.197);
        const contrast = arc * weight;
        const depth = cheekHeight(sections, x, y, surface);
        const { a, b, c, u: wa, v: wb, w: wc } = surface;
        grain.push(Math.round(original[a / 3] * wa + original[b / 3] * wb + original[c / 3] * wc));
        const z =
          depth +
          (y < 0
            ? 0.153 + contrast * (0.119 * crest - 0.032 * trough)
            : 0.177 + contrast * (0.32 * crest - 0.055 * trough));
        // Carry the local blush and eye-socket shadow into the fold.
        // Unmodulated pigment forms a bright crescent under dark eyes.
        const value = 1 + contrast * (0.056 * crest - 0.384 * trough);
        const channel = (i) => value * (tone[a + i] * wa + tone[b + i] * wb + tone[c + i] * wc);
        return [x, Y(y), z, channel(0), channel(1) * (1 - 0.054 * contrast), channel(2) * (1 - 0.023 * contrast)];
      });
      softenEdge(
        f,
        m,
        steps,
        4,
        (u, t) => 1 - 0.728 * sin(pi * t) ** 0.6 * band(min(u, 1 - u), 0.041, 0.271),
      );
    };
    for (const d of sides) {
      const h = mid * d;
      line(22, 7.41, 0.567 + 0.316 * age, (u, r) => {
        const k = d > 0 ? u : 1 - u;
        return [h + d * (61.54 * k - 29.8), -7.31 - 10.42 * sin(k * pi * 0.926) + 1.39 * d + 2.71 * k + r];
      });
      line(14, 6.56, 0.23 + 0.336 * age, (u, r) => {
        const k = d > 0 ? u : 1 - u;
        return [h + d * (42.17 * k - 19), -15.56 - 7.49 * sin(k * pi * 0.871) + d + 2.17 * k + r];
      });
      line(11, 5.52, 0.227 + 0.314 * age, (u, r) => [
        d * (8.71 + 5.52 * u + 1.661 * sin(pi * u)) - r,
        24.76 + 26.73 * u + d * 2.657,
      ]);
    }
    if (age > 0)
      for (let i = 0; i < 2; i++) {
        line(24, 5.291, 0.123 + 0.368 * age, (u, r) => {
          const x = (u - 0.5) * (121 - i * 21.17);
          return [
            x,
            58.23 +
              i * 16.63 +
              r +
              1.75 * cos(0.063 * x + 1.14 * i) +
              0.5 * sin(0.311 * x - 2.1 * i) -
              0.00141 * x * x,
          ];
        });
      }
    const mask = new Int8Array(first + grain.length);
    mask.set(original);
    mask.set(grain, first);
    f.group.userData.skinGrain = mask;
  }

  function sculpt(f, look, studio, tracks = null) {
    const skin = complexion(0).material, fibre = pelt(0).material;
    const offset = material => f.parts.get(material)?.p.length || 0;
    const first = offset(skin);
    const shapeMap = maps(look, studio);
    if (tracks && studio) tracks.profile = look.face;
    const cheeks = carve(f, shapeMap);
    const m = {
      ...shapeMap,
      sections: cheeks,
      shell: f.parts.get(complexion(0).material),
      skinAt: (x, y) => cheekHeight(cheeks, x, y),
    };
    if (tracks?.pending) {
      // The editor is stationary until the player requests a rehearsal.
      // Retain only the two skin attributes needed by the seam sampler.
      m.shell = { c: new Float32Array(m.shell.c), n: new Float32Array(m.shell.n) };
    } else if (tracks) tracks.exposure = weathering(m);
    creases(f,m);
    if (look.scar >= 6) spots(f, m);
    if (look.paint) warpaint(f, m, cheeks);
    const apertures = sides.map((d) => [d, globe(m, d), globe(m, d, 3.046)]);
    const corneas = offset(skin);
    shape(
      f,
      tracks,
      "gaze",
      (out, axis) => {
        const azimuth = abs(axis) === 1 ? axis : 0;
        const altitude = abs(axis) === 2 ? axis / 2 : 0;
        for (const [d, , surface] of apertures) iris(out, m, d, surface, azimuth, altitude);
      },
      [1, -1, 2, -2],
    );
    film(f, corneas, -127);
    m.seams = [];
    shape(f, tracks, "lids", (out, pressed) => {
      for (const [d, eye] of apertures) glance(out, m, d, eye, pressed);
    });
    shape(f, tracks, "mouth", (out, pressure) => features(out, m, pressure), [1, -1]);
    const pore = new Int8Array(offset(skin) / 3);
    pore.set(f.group.userData.skinGrain);
    for (let j = 0; j < m.seams.length; j += 2) {
      const i = m.seams[j];
      if (pore[i] === 0) pore[i] = m.seams[j + 1];
    }
    f.group.userData.skinGrain = pore;
    m.seams = null;
    const lower = offset(skin);
    history(f, m);
    const hair = offset(fibre);
    const locks = look.helm === 2 ? hairdo(f, m) ?? hair : hair;
    const whiskers = offset(fibre);
    beard(f, m);
    // Only these intervals follow the comb. Leave the brows, lashes
    // and the braid rings in their own original materials.
    f.group.userData.combed = { hair, locks, whiskers, end: offset(fibre) };
    if (tracks) {
      const end = offset(skin);
      tracks.strain = [[first, corneas], [lower, end]];
      tracks.jaw = [
        [skin, first, f.group.userData.throat.offset],
        [skin, lower, end],
        [fibre, whiskers, offset(fibre)],
      ];
    }
  }

  // The gaze is read-only. Follow a marked opponent within the forward
  // arc, otherwise scan for the nearest visible threat. Never issue a
  // target order, even briefly, and never consult the combat RNG.
  const survey = [
    [1.53, 0, 0],
    [2.263, 0.29, -0.17],
    [3.443, 0.426, -0.61],
    [5.82, 0, 0],
    [7.053, -0.167, 0.164],
    [8.58, -0.367, 0.392],
    [9.253, -0.192, -0.084],
    [11.641, 0, 0],
    [12.86, 0.169, -0.319],
  ];
  function attend(state, head, unit, time, world) {
    const phase = time % 12.86;
    const [, idleX, idleY] = survey.find(([end]) => end > phase) || survey[0];
    let x = idleX,
      y = idleY;
    const sitting = unit.atEase > 0 && !world;
    const vigilant = world?.enemies?.length && !world.result && !unit.fall;
    const axis = state.axis;
    state.close = sitting && state.profile !== undefined;
    if (vigilant) {
      // Convert the actual head direction to encounter space, including
      // shoulder turns, recoil and the off-hand during a long sweep.
      axis.set(0, 0, 1);
      for (let node = head; node; node = node.parent) {
        axis.applyQuaternion(node.quaternion);
        if (node.userData.hitSurface) break;
      }
    }
    if (state.close) {
      // The chin is already lowered. Transform the near lens to head
      // space before asking the pupils to settle just below the viewer.
      // The eye's centre of rotation is about 25.6 units behind the
      // cornea. A unit glance moves it 6.47 across or ~3.2 vertically.
      const lens = Art.muster.lens;
      head.worldToLocal(axis.set(0, lens.height, lens.radius));
      axis.y -= 0.004;
      axis.z -= 0.139;
      axis.normalize();
      const near = unit.atEase * band(axis.z, 0.704, 0.939);
      // Short saccades alternate a point between the eyes, the other
      // eye and a brief glance aside. The intervening fixations counter
      // the slow sway of the shoulders without shaking the pupils.
      const cue = (time * (1 + 0.011 * state.profile)) % 12.032;
      const check = band(cue, 1.641, 1.694) * band(cue, 2.332, 2.252);
      const scan = band(cue, 5.141, 5.206) * band(cue, 6.513, 6.454);
      const glance = band(cue, 8.571, 8.668) * band(cue, 9.506, 9.428);
      const side = state.profile % 2 ? -1 : 1;
      const drift = 0.014 * sin(3.519 * time + state.profile) + 0.009 * sin(5.914 * time);
      // Ease off the initial fixation before checking each eye. These
      // tiny changes are resolved only at the close pier camera.
      const rest = band(cue, 0.338, 0.463) * band(cue, 1.415, 1.319);
      const shift = side * (-0.084 * rest + 0.156 * check - 0.116 * scan) + 0.351 * glance + drift;
      // The lips meet more firmly after a glance, then release on
      // the next quiet breath. This never enters the combat rig.
      const pause = band(cue, 1.554, 1.842) * band(cue, 2.494, 2.037);
      const release = band(cue, 8.831, 9.214) * band(cue, 9.981, 9.563);
      state.pressure = near * (0.237 * pause + 0.339 * release);
      const level = -0.094 * rest + 0.118 * check - 0.157 * scan - 0.592 * glance + 0.971 * drift;
      x = lerp(x, 3.731 * axis.x + shift, near);
      y = lerp(y, (25.6 * axis.y - 1.234) / 3.036 + level, near);
    } else if (vigilant) {
      let rank = 12;
      for (const foe of world.enemies) {
        if (!(foe.hp > 0) || foe.shield || foe.fall || foe.veiled) continue;
        const dx = foe.x - unit.x,
          dz = foe.z - unit.z;
        const distance = Math.hypot(dx, dz);
        const forward = dx * axis.x + dz * axis.z;
        if (!(distance > 0.05 && distance < 11.28 && forward > distance * 0.416)) continue;
        const side = (dx * axis.z - dz * axis.x) / distance;
        const preference = foe === world.lock ? 23 : foe === world.sight ? 11 : 0;
        const score = distance + 1.362 * abs(side) - preference;
        if (score >= rank || (world.clearSight && !world.clearSight(unit, foe))) continue;
        rank = score;
        // Both patrols and sparring targets use zero for human opponents.
        const height = foe.kind === 2 || foe.marionette ? 2.72 : foe.creature ? 1.369 : 1.859;
        x = side * 1.493;
        y = ((height - Art.physique.body.head) / distance - axis.y) * 2.887;
      }
    }
    const stats = world?.combatStats;
    const maximum = unit.max || stats?.hp;
    const pain = maximum && unit.hp >= 0 ? band(unit.hp / maximum, 0.668, 0.148) : 0;
    const brace = world?.art?.brace;
    const reserve = brace?.spent && stats?.m ? clamp(brace.spent / FrostBrace.capacity(stats)) : 0;
    const fatigue = max(pain, reserve, brace?.broken > 0 ? 1 : 0);
    const dt = time - state.time;
    const fresh = !(dt >= 0 && dt < 0.342) || state.zone !== world?.zone;
    // In a still portrait, a manual rotation may be the only frame.
    const shift = fresh || (state.close && !dt) ? 1 : 1 - exp(-dt * 31.4);
    state.x = lerp(state.x, min(1, max(-1, x)), shift);
    state.y = lerp(state.y, min(1, max(-1, y)), shift);
    state.tired = lerp(state.tired, fatigue, fresh ? 1 : 1 - exp(-dt * 4.1));
    state.time = time;
    state.zone = world?.zone;
  }

  // An uneven cadence with occasional double blinks. The jaw follows
  // the same inhalation as the breastplate. A hit only closes the eyes
  // once the force reaches the face, never during the attacker's windup.
  // Onset, closing time, lid contact, slower reopening, depth.
  const beats = [
    [2.167, 0.058, 0.018, 0.108, 1],
    [7.013, 0.064, 0.016, 0.141, 1],
    [10.424, 0.052, 0.004, 0.099, 0.827],
    [10.791, 0.061, 0.024, 0.137, 1],
    [15.482, 0.054, 0.013, 0.117, 1],
  ];
  function reflex(u, time, attack, world, state) {
    const phase = time % 19.043;
    let blink = 0;
    if (!u.holdBlink) for (const beat of beats) {
      const dt = phase - beat[0];
      if (dt < 0) break;
      if (dt >= 0.223) continue;
      const rise = (dt - beat[1] - beat[2]) / beat[3];
      blink = beat[4] * cubic(dt / beat[1]) * (1 - cubic(rise));
      break;
    }
    const action = u.action,
      contact = u.reaction;
    const recoil = clamp(action?.recoil || 0);
    const brace = min(band(recoil, 1, 0.772), band(recoil, 0, 0.589));
    // Protect the eyes first. A brow draws in a little later, and the
    // bite lingers as the eyes reopen. Sample the existing contact clock
    // so a held impact cannot advance the face or accumulate any lag.
    let hurt = 0, wince = 0, bite = 0;
    if (contact?.span > 0 && contact.life > 0) {
      const power = clamp(0.53 + 0.364 * (contact.hit?.force || 0));
      const scale = max(1, 0.202 / contact.span);
      const age = (contact.span - contact.life) * scale;
      const tail = contact.life * scale;
      hurt = power * min(cubic(age / 0.052), cubic(tail / 0.139));
      wince = power * min(band(age, 0.008, 0.079), cubic(tail / 0.116));
      bite = power * min(band(age, 0.017, 0.094), cubic(tail / 0.084));
    }
    const guarded = clamp(action?.elevation || action?.guard || 0);
    const swing = u.cut ? sin(pi * clamp((u.cut.age || 0) / (u.cut.life || 1))) : 0;
    const exert = max(
      swing * (u.cut?.combo === 2 ? 0.916 : 0.651),
      attack,
      u.dash > 0 ? 0.72 : 0,
      (action?.weight || 0) * 0.652,
      (action?.strike || 0) * 0.912,
      (action?.drawing || 0) * 0.79,
      0.46 * guarded,
    );
    const fall = cubic((u.fall || 0) * 5.132);
    const dazed = cubic((u.stun || 0) * 4.99);
    // Inhale with the ribcage, then release more slowly. Each crest is
    // slightly different, with an occasional deeper breath at rest.
    const cycle = time * 2.48 - 0.397;
    const inhale = cubic(0.473 + 0.521 * sin(cycle + 0.138 * sin(cycle + 0.613)));
    const weary = state.tired;
    // Glances down carry the upper lid with the iris. Breathing and
    // a held focus subtly change the aperture between complete blinks.
    const downward = band(state.y,-.147,-.813);
    const settle = state.close ? u.atEase * (0.063 + 0.026 * abs(state.x) + 0.036 * band(state.y, 0.55, -0.21)) : 0;
    const rest = 0.019 + 0.021 * inhale + (0.014 + 0.049 * (u.atEase || 0)) * downward +
      weary * (0.112 + inhale * 0.049) + settle;
    const tension = max(rest, fall, hurt, dazed * 0.638, brace * 0.54, exert * 0.23);
    const lids = lerp(tension, 1, blink * (1 - 0.808 * exert));
    state.tension = Math.round(255 * clamp(tension));
    const attention = 0.059 + 0.121 * abs(state.x) + 0.116 * weary + 0.038 * sin(time * 1.72) + 0.031 * downward;
    const brow = max(attention * (state.close ? 1 - 0.406 * u.atEase : 1),
      exert, brace * 0.914, wince, dazed * 0.416) * (1 - fall);
    const pressure = state.close ? state.pressure : 0;
    const tight = clamp(max(exert * 0.854, brace * 0.637, bite, dazed * 0.412, pressure)) * (1 - fall);
    if (state.close) {
      // A slight unequal lift and release over the brow and lower lid.
      // Both eyelids meet exactly, even in a partial turn.
      const study = sin(1.393 * time + state.profile * 0.797) + 0.423 * sin(2.48 * time);
      state.lids = lids;
      state.brow = brow;
      state.bias = (0.019 * study - 0.014 * state.x) * u.atEase;
      state.squint = state.bias * (1 - lids);
      const side = min(1, max(-1, contact?.hit?.side || 0));
      state.lift = ((0.059 * study - 0.043 * state.x) * (1 - wince) + 0.118 * wince * side) * u.atEase;
    }
    const depth = 0.192 + 0.036 * sin(0.846 * time - 0.439) + 0.021 * sin(1.053 * time + 1.317);
    const breath = (depth + (state.close ? 0.085 * u.atEase : 0) + 0.588 * weary) * inhale + 0.128 * weary;
    const mouth = tight - (1 - tight) ** 3 * (breath * (1 - fall) + fall * 0.354);
    // Soot, cold wind or sea spray accrue over the outing and disappear
    // in the harbour. Never accumulate weather in a practice room.
    const zone = world?.zone;
    const exposure = zone >= 0 && !world.practice ? Math.round(3 * clamp((world.time || 0) / 42)) : 0;
    const climate = exposure === 0 ? 0 : zone <= 1 || world.delve ? 1 : zone === 2 || world.finale ? 2 : 3;
    // One unsigned word on the training tape. 8 bits eyelids, 6 brows,
    // 2 exposure, 8 signed mouth, 4 horizontal and 2 vertical gaze,
    // 2 climate. Zero always restores the unaltered sculpt.
    const jaw = Math.round(min(1, abs(mouth)) * 127);
    const look = Math.round(state.x * 7) & 15;
    const vertical = state.y - weary * 0.21;
    const pitch = vertical > 0.303 ? 1 : vertical < -0.72 ? 3 : vertical < -0.263 ? 2 : 0;
    return (
      (Math.round(255 * clamp(lids)) |
        (Math.round(63 * clamp(brow)) << 8) |
        (exposure << 14) |
        ((jaw + (mouth > 0 && jaw ? 128 : 0)) << 16) |
        (look << 24) |
        (pitch << 28) |
        (climate << 30)) >>>
      0
    );
  }
  const masks = { lids: 255, brow: 0x3f00, mouth: 0xff0000, gaze: 0x3f000000 };
  // The mandible, beard roots and low scars follow the same hinge as
  // the lower lip. Keep the throat, hanging braid ends, central seam
  // and every piece of steel out of this transform. The angle is small
  // enough to store one weight per affected vertex and integrate once
  // from neutral even when the film is being scrubbed backwards.
  function mandible(buffers,ranges) {
    const layers = [];
    for (const [mat,first,last] of ranges) {
      const attributes = buffers.get(mat);
      if (!attributes) continue;
      const p = attributes.position.array, n = attributes.normal.array;
      const keys=[], points=[];
      for (let i=first;i<last;i+=3) {
        const y=p[i+1], z=p[i+2];
        const weight = jawWeight(y, z);
        if (weight<.001) continue;
        keys.push(i+1);
        points.push(y,z,n[i+1],n[i+2],weight);
      }
      if (keys.length) layers.push({p,n,keys:Uint32Array.from(keys),points:Float32Array.from(points)});
    }
    return (amount) => {
      const angle = jawAngle(amount);
      for (const {p,n,keys,points} of layers) {
        for (let i=0,j=0; i<keys.length; i++,j+=5) {
          const k=keys[i];
          const y=points[j], z=points[j+1], ny=points[j+2], nz=points[j+3];
          hingePoint(p, n, k, y, z, ny, nz, angle * points[j + 4]);
        }
      }
    };
  }
  // The brow pulls the bridge of the nose in while the cheek lifts
  // toward the lower lid. Apply the same field to the skin, folds, paint
  // and scar ridges. Neither the eye nor the jaw hinge lies in its range.
  function strain({ position, normal }, regions) {
    const p = position.array, n = normal.array, offsets = [];
    for (const [first, last] of regions) {
      for (let i = first; i < last; i += 3) {
        const x = p[i] * 1000, y = p[i + 1] * 1000;
        const a = abs(x);
        if (p[i + 2] < 0.063 || a > 117 || y < -69 || y > 82) continue;
        const side = Math.sign(x);
        // Depth and its local derivatives also bend the normal. Evaluate
        // once in the bind pose. A seek only blends the sparse results.
        let dx, dy, dz, sx, sy;
        if (y < -12 && a > 27) {
          const w = (a - 69) / 22.5, h = (y + 34) / 13.3;
          const lift = bell(w, 1) * bell(h, 1);
          dx = -side * 0.731 * lift;
          dy = 2.619 * lift;
          dz = 1.136 * lift;
          sx = -side * 2 * dz * w / 22.5;
          sy = -2 * dz * h / 13.3;
        } else if (y > 22 && a < 55) {
          const h = (y - 48) / 13.4;
          const pull = bell(h, 1);
          const left = bell(x + 15, 12.3) * pull, right = bell(x - 15, 12.3) * pull;
          const ridge = left + right, crease = bell(x, 9.3) * pull;
          dx = 1.217 * (left - right);
          dy = -2.152 * ridge - 0.907 * crease;
          dz = 0.827 * ridge - 0.76 * crease;
          sx = -1.654 * ((x + 15) * left + (x - 15) * right) / (12.3 ** 2)
            + 1.52 * crease * x / (9.3 ** 2);
          sy = -2 * dz * h / 13.4;
        } else continue;
        if (abs(dy) < 0.036) continue;
        offsets.push(
          i, p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2],
          dx * 0.001, dy * 0.001, dz * 0.001, -sx * n[i + 2], -sy * n[i + 2],
        );
      }
    }
    // Vertex offset, neutral position and normal, translation, normal XY.
    const data = new Float32Array(offsets);
    let previous = 0;
    return (brow) => {
      const squeeze = band(brow, 0.17, 0.95);
      if (previous === squeeze) return;
      previous = squeeze;
      for (let k = 0; k < data.length; k += 12) {
        const i = data[k];
        p[i] = data[k + 1] + data[k + 7] * squeeze;
        p[i + 1] = data[k + 2] + data[k + 8] * squeeze;
        p[i + 2] = data[k + 3] + data[k + 9] * squeeze;
        const x = data[k + 4] + data[k + 10] * squeeze, y = data[k + 5] + data[k + 11] * squeeze;
        const z = data[k + 6];
        const inv = squeeze ? 1 / (sqrt(x * x + y * y + z * z) || 1) : 1;
        n[i] = x * inv;
        n[i + 1] = y * inv;
        n[i + 2] = z * inv;
      }
    };
  }
  function animate(head, tracks) {
    // Art.articulate keeps these arrays as the head's local bind pose.
    // Always interpolate from immutable neutral data. Seeking backwards
    // through a hit cannot accumulate drift, even across a gear swap.
    const buffers = new Map();
    for (const node of head.children) {
      if (node.material === complexion(0).material || node.material === pelt(0).material)
        buffers.set(node.material, node.geometry.attributes);
    }
    const channels = [];
    let hinge, frown;
    function bindChannels() {
      if (tracks.pending) {
        for (const prepare of tracks.pending) prepare();
        tracks.pending = null;
      }
      for (const { material, start, targets, key } of tracks) {
        const { position, normal } = buffers.get(material);
        const end = start + targets[0].p.length;
        const p = position.array.subarray(start, end),
          n = normal.array.subarray(start, end);
        const poses = targets.map((target) => ({
          p: new Float32Array(target.p),
          n: new Float32Array(target.n),
        }));
        channels.push({ key, p, n, p0: p.slice(), n0: n.slice(), poses });
      }
      if (tracks.jaw) hinge = mandible(buffers, tracks.jaw);
      if (tracks.strain) frown = strain(buffers.get(complexion(0).material), tracks.strain);
      buffers.clear();
      tracks.length = 0;
    }
    if (!tracks.pending) bindChannels();
    const expose = tracks.exposure;
    let packed = 0;
    let precise = false;
    let paint;
    function restore(next = 0, lens = null) {
      // Only a close sitting needs sub-pixel tracking. Preserve the
      // compact training tape and the sparse updates of combat models.
      const changed = (packed ^ next) | (precise || lens ? masks.gaze | masks.brow | masks.lids : 0);
      precise = !!lens;
      if (!changed) return;
      if (tracks.pending) bindChannels();
      if (changed & 0xc000c000) paint?.(next);
      if (changed & masks.brow) frown?.(lens?.brow ?? ((next >>> 8) & 63) / 63);
      for (const { key, p, n, p0, n0, poses } of channels) {
        if (!(changed & masks[key])) continue;
        let amount = 0,
          lift = 0;
        if (key === "lids") amount = (next & 255) / 255;
        else if (key === "brow") amount = ((next >>> 8) & 63) / 63;
        else if (key === "mouth") {
          const jaw = (next >>> 16) & 255;
          amount = (jaw & 127) / (jaw > 127 ? 127 : -127);
          hinge?.(amount);
        } else {
          amount = ((next << 4) >> 28) / 7;
          lift = [0, 1, -0.517, -1][(next >>> 28) & 3];
        }
        let bias = 0;
        if (lens) {
          if (key === "gaze") {
            amount = lens.x;
            lift = lens.y;
          } else if (key === "lids") {
            amount = lens.lids;
            bias = lens.squint;
          } else if (key === "brow") {
            amount = lens.brow;
            bias = lens.lift;
          }
        }
        if (!amount && !lift && !bias) {
          p.set(p0);
          n.set(n0);
          continue;
        }
        const primary = poses[amount < 0 ? 1 : 0];
        const secondary = lift ? poses[lift < 0 ? 3 : 2] : primary;
        const strength = min(1, abs(amount)), h = abs(lift);
        const left = clamp(strength - bias), right = clamp(strength + bias);
        const lids = key === "lids", brow = key === "brow";
        for (let i = 0; i < p.length; i += 3) {
          let t = bias ? p0[i] < 0 ? left : right : strength;
          // The upper lid leads and the lower margin gathers beneath it.
          // A straight line would give both margins identical timing.
          if (lids) t += t * (1 - t) * (primary.p[i + 1] < p0[i + 1] ? 0.119 : -0.472);
          let length = 0;
          for (let k = i; k < i + 3; k++) {
            p[k] = lerp(p0[k], primary.p[k], t) + (secondary.p[k] - p0[k]) * h;
            const v = lerp(n0[k], primary.n[k], t) + (secondary.n[k] - n0[k]) * h;
            n[k] = v;
            length += v * v;
          }
          // The inner brow follows the rounded orbital ridge. The
          // correction for the arc vanishes exactly at both endpoints.
          if (brow) {
            const dx = primary.p[i] - p0[i], dy = primary.p[i + 1] - p0[i + 1];
            p[i + 2] += t * (1 - t) * 30.5 * (dx * dx + dy * dy);
          }
          const inv = 1 / (sqrt(length) || 1);
          n[i] *= inv;
          n[i + 1] *= inv;
          n[i + 2] *= inv;
        }
      }
      packed = next;
    }
    const state = {
      axis: new T.Vector3(), time: NaN, zone: null, tired: 0, x: 0, y: 0,
      close: false, profile: tracks.profile, tension: 0, frame: 0,
    };
    return {
      get packed() {
        return packed;
      },
      bind(surface) {
        for (const part of surface.parts) {
          if (part.joint !== head) continue;
          const tag = surface.geom.attributes.finish.getX(part.offset / 3);
          if (tag === -1 || tag === -2) part.expression = true;
          if (expose && tag === -1) paint = (word) => expose(surface, part.offset, word);
        }
        if (packed) paint?.(packed);
      },
      restore,
      // A field portrait or a quick postcard can catch a blink. Keep
      // guard, hurt, focus and fatigue, then restore the exact pose. A
      // camera must never advance the hinges, cloth, replay or clock.
      holdBlink(rig) {
        if (packed !== state.frame || (packed & 255) <= state.tension) return;
        const live = packed, still = ((packed & ~255) | state.tension) >>> 0;
        const lens = precise ? state : null;
        const lids = state.tension / 255;
        const change = (word, focus) => {
          restore(word, focus);
          rig.hitSurface.repose(rig.cinders);
        };
        change(still, lens && { ...lens, lids, squint: lens.bias * (1 - lids) });
        return () => {
          if (packed === still && state.frame === live) change(live, lens);
        };
      },
      pose(u, time, attack = 0, world = null) {
        attend(state, head, u, time, world);
        state.frame = reflex(u, time, attack, world, state);
        restore(state.frame, state.close ? state : null);
      },
    };
  }

  // Build an independent set of buffers for one frozen frame. The
  // actor's bind points, collision ranges and live LOD remain untouched.
  // Keep the draw order of every garment and every vertex of a dent.
  function portraitSurface(field, fine) {
    const finish = (surface, part) => surface.geom.attributes.finish.getX(part.offset / 3);
    const replacements = new Map();
    for (const part of fine.parts)
      if (part.expression) replacements.set(finish(fine, part), part);

    const sections = [];
    let vertices = 0, indices = 0;
    for (const source of field.parts) {
      const part = source.expression ? replacements.get(finish(field, source)) : source;
      if (!part) return;
      const geom = source.expression ? fine.geom : field.geom;
      const start = part.offset / 3, count = part.p.length / 3;
      sections.push({ geom, part, start, count });
      vertices += count;
      indices += part.indexCount;
    }
    const geometry = new T.BufferGeometry();
    geometry.boundingSphere = field.geom.boundingSphere.clone();
    for (const [name, attribute] of Object.entries(field.geom.attributes)) {
      const size = attribute.itemSize;
      const data = new attribute.array.constructor(vertices * size);
      let at = 0;
      for (const { geom, start, count } of sections) {
        const source = geom.attributes[name].array;
        data.set(source.subarray(start * size, (start + count) * size), at);
        at += count * size;
      }
      geometry.setAttribute(name, new T.BufferAttribute(data, size, attribute.normalized));
    }
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let base = 0, at = 0;
    for (const { geom, part, start, count } of sections) {
      const source = geom.index.array, shift = base - start;
      const end = part.indexStart + part.indexCount;
      for (let i = part.indexStart; i < end; i++) index[at++] = source[i] + shift;
      base += count;
    }
    geometry.setIndex(new T.BufferAttribute(index, 1));
    return { draw: field.draw, geometry };
  }

  // The HUD sitting has already carved the studio likeness, including
  // on software where only a closed helmet uses a cheaper material.
  // Keep one CPU-only model. It has its own bind points and no references
  // to the sitting, live knight, scene or renderer.
  let template;
  function forget() {
    if (template) Art.release(template.model);
    template = null;
  }
  function remember(key, source, tracks) {
    forget();
    const head = new T.Group(), rib = new T.Group(), model = new T.Group();
    head.userData.throat = { ...source.userData.throat };
    head.userData.combed = { ...source.userData.combed };
    head.userData.skinGrain = source.userData.skinGrain.slice();
    for (const mesh of source.children) {
      if (mesh.material === complexion(0).material || mesh.material === pelt(0).material)
        head.add(new T.Mesh(mesh.geometry.clone(), mesh.material));
    }
    rib.matrixAutoUpdate = false;
    rib.add(head);
    model.add(rib);
    template = { key, head, rib, model, expression: animate(head, tracks) };
  }

  // Art.studioSurface restores all of the field triangles. For a bare
  // or open helm, apply this frame's expression to the same finer face.
  // Use the actual parent transform: a lunge can turn the shoulders and
  // the jaw independently. A previous photo's hit light must never carry.
  function still(actor) {
    const rig = actor?.userData;
    if (!rig?.expression || !rig.appearance?.helm || rig.cinders?.strength) return;
    const field = rig.hitSurface;
    const source = field.parts.find((part) => part.expression)?.joint;
    if (!source || field.draw.geometry !== field.geom) return;
    const key = FrostLikeness.key(rig.appearance);
    if (template?.key !== key) {
      const form = new Art.Form(), tracks = [];
      sculpt(form, rig.appearance, true, tracks);
      remember(key, form.bake(), tracks);
    }
    const { head, rib, model, expression } = template;
    head.position.copy(source.position);
    head.quaternion.copy(source.quaternion);
    head.scale.copy(source.scale);
    rib.matrix.copy(actor.matrixWorld).invert().multiply(source.parent.matrixWorld);
    if (!model.userData.hitSurface) {
      const bake = Art.articulate(model, true, { local: true });
      support(model, head, bake);
      expression.bind(model.userData.hitSurface);
    }
    const fine = model.userData.hitSurface;
    expression.restore(rig.expression.packed);
    model.userData.lightPulse = rig.lightPulse;
    model.userData.flashHue = rig.flashHue?.slice();
    const spot = field.spot;
    fine.spot = spot && rig.lightPulse
      ? { at: new T.Vector3(), joint: model, local: spot.at.clone(), focus: spot.focus }
      : null;
    fine.restored = true;
    fine.repose();
    return portraitSurface(field, fine);
  }

  // A raised brow, padded cheek hinges and a flared nape replace the
  // visor. The rest of the helm still uses the player's actual crest,
  // dye, surface treatment, plume, wings or horns.
  function openFrame(f, p) {
    const { steel, edge, panel } = p;
    const padding = Art.hide(0x322327),
      shadow = alloy(0x292c34);
    f.turn(
      steel,
      0,
      0,
      -0.006,
      [
        [0.069, 0.186],
        [0.081, 0.193],
        [0.113, 0.188],
        [0.154, 0.17],
        [0.197, 0.126],
        [0.225, 0.067],
        [0.233, 0.039],
        [0.234, 0.001],
      ],
      1.186,
      32,
    );
    f.turn(
      padding,
      0,
      0,
      -0.006,
      [
        [0.047, 0.123],
        [0.052, 0.162],
        [0.067, 0.188],
        [0.085, 0.185],
      ],
      1.186,
      32,
    );
    f.turn(
      panel,
      0,
      0,
      -0.006,
      [
        [0.074, 0.194],
        [0.096, 0.195],
        [0.113, 0.191],
      ],
      1.186,
      32,
    );
    for (const y of [0.068, 0.111]) {
      f.turn(
        edge,
        0,
        y,
        -0.006,
        [
          [0, 0.19],
          [0.003, 0.197],
          [0.009, 0.197],
          [0.013, 0.191],
        ],
        1.186,
        32,
      );
    }
    const skirt = (u, t) => {
      const bevel = 0.707 + 0.212 * bell(t - 0.58, 0.304) - 0.138 * bell(t, 0.263);
      const a = lerp(bevel, tau - bevel, u);
      const lip = band(abs(a - pi), 1.43, 2.523);
      const y = lerp(-172 - 29 * lip, 79, t);
      const w = 177 + 14 * t + 13 * bell(t, 0.119);
      return [sin(a) * w, y, cos(a) * w * 1.154 - 11];
    };
    sheet(f, steel, 36, 12, skirt);
    const roll = [];
    for (let i = 0; i <= 36; i++) roll.push([...skirt(i / 36, 0), 7]);
    strand(f, edge, roll);
    for (const d of sides) {
      const inner = [],
        trim = [],
        lace = [];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12,
          [x, y, z] = skirt(0, t);
        inner.push([d * (x - 9), y, z - 18, 19]);
        trim.push([d * x, y, z, 6.93]);
        lace.push([d * (x + 4), y, z - 4, 3.2]);
      }
      strand(f, padding, inner);
      strand(f, edge, trim);
      strand(f, shadow, lace);
      f.rod(p.edge, 0.188 * d, -0.009, 0.016, 0.134, 0.035, 0.134, 0, 0, pi / 2);
      f.rod(shadow, 0.208 * d, -0.009, 0.016, 0.107, 0.018, 0.107, 0, 0, pi / 2);
      f.rod(panel, 0.219 * d, -0.009, 0.016, 0.084, 0.011, 0.084, 0, 0, pi / 2);
      f.rock(edge, 0.231 * d, -0.009, 0.016, 0.039, 0.069, 0.069);
      f.rock(p.inlay, 0.244 * d, -0.009, 0.016, 0.022, 0.036, 0.033);
      for (let i = 0; i < 4; i++) {
        const a = 0.299 + i * 0.264;
        const id = d < 0 && i > 0 ? p.runes[i - 1] : undefined;
        if (id === undefined)
          f.rock(edge, d * 0.196 * sin(a), 0.093, 0.232 * cos(a) - 0.006, 0.016, 0.016, 0.018);
        else {
          // A raised visor leaves the eyes uncovered. Move the set
          // stones to the temple band, preserving their socket order.
          const tint = Number.parseInt(FrostArsenal.stones[id][4].slice(1), 16);
          f.rock(edge, d * 0.193 * sin(a), 0.093, 0.23 * cos(a) - 0.006, 0.039, 0.031, 0.042);
          f.rock(lit(tint), d * 0.206 * sin(a), 0.093, 0.244 * cos(a) - 0.006, 0.023, 0.019, 0.024);
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = 0.948 + i * 0.17;
        f.rock(edge, d * 0.186 * sin(a), -0.145 + i * 0.02, 0.213 * cos(a) - 0.011, 0.019, 0.021, 0.021);
      }
      strand(f, edge, [
        [d * 69, 117, 211, 7],
        [d * 86, 159, 166, 8],
        [d * 81, 197, 116, 6],
        [d * 53, 220, 38, 4],
        [d * 46, 217, -65, 0.8],
      ]);
      strand(f, panel, [
        [d * 142, -153, 121, 9],
        [d * 172, -84, 76, 14],
        [d * 191, -41, 48, 7],
      ]);
    }
    // Seat the runes on the raised brow, rather than in the empty visor.
    for (const [j, rune] of p.runes.entries()) {
      const a = (j - 0.5 * (p.runes.length - 1)) * 0.242;
      const color = Number.parseInt(FrostArsenal.stones[rune][4].slice(1), 16);
      const x = 0.2 * sin(a),
        z = 0.233 * cos(a) - 0.006;
      f.rock(shadow, x, 0.089, z, 0.043, 0.039, 0.026);
      f.rock(lit(color), x, 0.089, z + 0.011, 0.028, 0.027, 0.018);
    }
  }

  // The editor plays a single guard-and-recover phrase on request.
  // Use the live response curves, with no world or damage events. Finish
  // at exactly the neutral sculpt so before/after comparisons still work.
  const duration = 3.18;
  function rehearsal(head, upper, expression, bake) {
    const rest = upper.position.y;
    return (sample) => {
      const u = sample?.rehearsal;
      if (!(u > 0 && u < 1)) {
        head.rotation.set(0, 0, 0);
        upper.rotation.set(0, 0, 0);
        upper.position.y = rest;
        expression.restore(0);
      } else {
        const t = u * duration;
        const alert = band(t, 0.073, 0.253) * band(t, 1.321, 1.086);
        const raised = band(t, 0.46, 0.987) * band(t, 1.971, 1.432);
        const follow = band(t, 1.381, 1.576) * band(t, 2.896, 2.554);
        const inhale = band(t, 1.318, 1.731) * band(t, 3.085, 2.372);
        const exert = band(t, 0.562, 1.28) * band(t, 1.741, 1.318);
        const recoil = t < 1.178 ? 0 : clamp(1 - (t - 1.178) / 0.444);
        const touch = min(band(recoil, 1, 0.812), band(recoil, 0, 0.718));
        const glance = 0.784 * alert - 0.481 * follow;
        const turn = band(t, 0.19, 0.644) * band(t, 1.747, 1.314);
        const check = band(t, 1.484, 1.947) * band(t, 3.018, 2.472);
        const action = { elevation: raised, recoil };
        const state = { x: glance, y: -0.51 * check, tired: inhale * 0.733 };
        expression.restore(reflex({ action }, t + 0.857, 0.874 * exert, null, state));
        head.rotation.set(
          0.046 * raised - 0.095 * touch + 0.034 * inhale,
          0.196 * turn - 0.102 * check,
          -0.035 * raised + 0.069 * touch,
        );
        upper.rotation.set(0.012 * inhale - 0.018 * touch, 0.049 * raised - 0.054 * touch, -0.017 * raised);
        upper.position.y = rest + 0.007 * raised + 0.008 * inhale - 0.01 * touch;
      }
      bake();
    };
  }

  // The same head and pauldrons at portrait range. Omit the weapons so
  // the bow string and tower shield can never obstruct the eye line.
  function bust(kit, look, helm, breastplate, arm, audition = false, badgeFast = false, raidBadge = 0) {
    const actor = new T.Group(),
      upper = breastplate(kit[1], false, !!look?.helm),
      hat = new Art.Form();
    Art.attire.chest(upper, kit[1]);
    Art.physique.chest(upper);
    if (raidBadge) Art.raidBadge?.pin(upper,raidBadge);
    for (const d of sides) {
      const shoulder = arm(kit[5], d, kit[6], kit[5], 5);
      Art.physique.shoulder(shoulder,d);
      upper.add(shoulder);
    }
    const key = !audition && look?.helm ? FrostLikeness.key(look) : null;
    const capture = key && template?.key !== key ? [] : null;
    const tracks = audition && look?.helm ? Object.assign([], { pending: [] }) : null;
    helm(hat, kit[4], look, true, tracks || capture);
    const head = hat.bake();
    if (capture) remember(key, head, capture);
    const expression = tracks ? animate(head, tracks) : null;
    Art.physique.helm(head,look);
    upper.add(head);
    actor.add(upper);
    actor.userData.appearance = look;
    // At 74 displayed pixels a software renderer can light a closed
    // steel mask with the same vertex pass used by the world. Keep
    // every visible skin tone and all studio previews at full detail.
    const bake = support(actor, head, Art.articulate(actor, !badgeFast));
    if (expression) actor.userData.pose = rehearsal(head, upper, expression, bake);
    bake();
    // Fit the actual crest, including an awarded helm or an appearance
    // override. Keep this camera-only measurement off the saved look.
    if (look?.helm !== 2) {
      const p = actor.userData.hitSurface.geom.attributes.position.array;
      let y = Art.physique.body.head;
      for (let i = 1; i < p.length; i += 3) y = Math.max(y, p[i]);
      actor.userData.appearance = { ...look, crown: y - Art.physique.body.head };
    }
    return actor;
  }

  // Keep the face at a consistent size while changing hairstyles. Raise
  // the top of the view for exceptional crests while keeping the lower
  // edge below the beard and allowing a margin for the feathered mask.
  function frame(look) {
    const bare = look?.helm === 2;
    const tall = bare && look.hair === 4;
    if (bare && look.beard === 5)
      return { height: tall ? 0.622 : 0.571, center: tall ? 2.284 : 2.26 };
    const height = bare ? (tall ? 0.59 : 0.532) : Math.max(0.632, (look?.crown || 0) + 0.342);
    const center = Art.physique.body.head + (bare ? (tall ? 0.026 : -0.005) : height / 2 - 0.278);
    return { height, center };
  }

  function light(scene) {
    for (const lamp of scene.children) {
      if (lamp.isDirectionalLight) {
        if (lamp.position.z > 0) {
          lamp.position.set(-4.12, 4.51, 6.25);
          lamp.color.set(0xffebd6);
          lamp.intensity = 2.49;
        } else {
          lamp.position.set(4.2, 3, -4.53);
          lamp.color.set(0x82cfff);
          lamp.intensity = 3.303;
        }
      }
    }
    const bounce = new T.DirectionalLight(0xc0d4ee, 0.464);
    bounce.position.set(2.67, 0.45, 3.63);
    scene.add(bounce);
  }

  // Reuse the same studio and a handful of flat, cropped impressions.
  // Only visible materials enter the key. Locks, rolls, inventory moves
  // and swapping weapons never make the game forge another helmet.
  const impressions = new Map();
  function finish(item) {
    const m = item.imprint;
    return [
      item.tier, item.plus > 0, item.soul, m?.skin, m?.dye, m?.polish, m?.stones, m?.lining, m?.hallmark,
      FrostLivery.detail(item),
    ];
  }
  function avatar(view) {
    const host = document.querySelector("#avatar i.art");
    if (!host) return;
    const s = view.game.s,
      look = FrostLikeness.read(s);
    if (template && template.key !== FrostLikeness.key(look)) forget();
    const gear = FrostLivery.wear(s);
    const badgeFast = !look.helm && view.software && view.quality !== "fine";
    const key = JSON.stringify([
      badgeFast,
      look.helm ? look : null,
      s.tide.crest,
      s.tide.style,
      s.bastion.badges,
      s.bastion.patina,
      Art.raidBadge?.worn(s),
      finish(gear[1]), finish(gear[2]), look.helm === 2 ? null : finish(gear[4]), finish(gear[5]),
    ]);
    const stamp = impressions.get(key);
    if (stamp) {
      if (host.firstElementChild !== stamp) {
        impressions.delete(key);
        impressions.set(key, stamp);
        host.replaceChildren(stamp);
      }
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 180;
    canvas.className = "kn-portrait";
    canvas.setAttribute("aria-hidden", "true");
    const model = Art.warrior(-1, -1, gear, true, s.tide, {
      regalia: s.bastion,
      portrait: true,
      raidBadge: Art.raidBadge?.worn(s),
      badgeFast,
      likeness: look,
    });
    const size = view.studio?.getSize(new T.Vector2());
    const scene = view.studioScene(canvas, model);
    try {
      light(scene);
      // A crest and the shoulders frame a closed visor. For bare faces
      // give the eyes more room above the circular level badge.
      model.traverse((o) => {
        if (o.isSprite || o.material?.blending === T.AdditiveBlending) o.visible = false;
      });
      const center = [2.293,2.278,2.261][look.helm];
      const h = [.354,.295,.243][look.helm];
      const cam = new T.OrthographicCamera(-h, h, h, -h, 0.1, 32);
      cam.position.set(0, center + 0.344, 9);
      cam.lookAt(0, center, 0);
      model.rotation.y = look.helm ? 0.256 : 0.347;
      view.studio.render(scene, cam);
      canvas.getContext("2d").drawImage(view.studio.domElement, 0, 0);
      host.replaceChildren(canvas);
      if (impressions.size >= 10) impressions.delete(impressions.keys().next().value);
      impressions.set(key, canvas);
    } finally {
      Art.release(scene);
      if (size) view.studio.setSize(size.x, size.y, false);
    }
  }
  return { sculpt, animate, openFrame, bust, frame, light, avatar, duration, support, collar, still };
})();
