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
  function sheet(f, paint, n, m, sample, flip = false, wrap = 1) {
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
          if (flip) idx.push(b - 1, a, b, b - 1, a - 1, a);
          else idx.push(b - 1, b, a, b - 1, a, a - 1);
        }
      }
    }
    attach(f, paint, p, idx, rgb, uv);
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
    [-177, 0.7, 123, 121],
    [-173, 31, 139, 83],
    [-166, 51, 150, 53],
    [-148, 82, 157, 8],
    [-126, 101, 155, -37],
    [-96, 111, 161, -87],
    [-68, 119, 162, -132],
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
    [1, .961, 15, -28, 1.012, 17, .916],
    [0.943, 0.956, 9, -34, 1.036, 11, 0.88],
    [1.024, 0.992, 11, -36, 0.996, 9, 1.12],
    [0.977, 0.932, 16, -22, 1.022, 11, 0.96],
    [1.077, 1.006, 11, -28, 0.993, 14, 1.04],
    [0.947, 0.851, 9, -29, 0.996, 5, 1.19],
  ];
  // Wing placement, length, bridge height, width, upper bridge and tip.
  const noses = [
    [25, -49.1, 36, 17.3, 5, 25],
    [19, -47.6, 33.41, 15.47, 6.64, 24],
    [28, -41, 25, 21, -1, 23],
    [23, -40, 26, 19, -2, 34],
  ];
  // Width of eye, lift, centre, upper and lower lid heights.
  const eyes = [
    [25.51, 3.36, 3.5, 6.94, 5.06],
    [25.41, 7.12, 4.8, 7.38, 4.83],
    [24.67, 1.76, 3.4, 6.91, 4.56],
    [25.54, 3.52, 3.3, 8.3, 5.84],
    [25.45, -4.92, 4.1, 7.62, 5.17],
  ];
  function maps(v, studio) {
    const [breadth, jaw, cheek, high, sy, brow, lip] = builds[v.face];
    const [wing, tip, reach, width, hook, point] = noses[v.nose];
    const [half, tilt, level, top, bottom] = eyes[v.eyes];
    const mid = breadth * 58.4;
    const skin = FrostLikeness.tones.skin[v.skin],
      hair = FrostLikeness.tones.tint[v.tint];
    const age = [0, 0.31, 1][v.age],
      mouth = (56.7 + (v.face === 4 ? 4 : 0)) * breadth;
    const corner = [-1.18, -2.43, 1.43, -1.81, -0.26, 1.58][v.face] - age * 1.133;
    const tiltLip = [0.94, -1.31, 1.41, 1.17, -1.47, -1.07][v.face];
    const mouthY = (x) =>
      -94 -
      1.429 * bell(x, 9.81) +
      0.962 * bell(abs(x) - 14, 8.31) -
      0.879 * bell(abs(x) - 34.62, 9.32) +
      (corner + tiltLip * (x / mouth)) * (x / mouth) ** 2;
    function section(y) {
      const [w, front, back] = sampleAt(skull, y);
      const span = w * breadth * (1 + (jaw - 1) * bell(y + 122, 56));
      return [span, (front + back) / 2, (front - back) / 2];
    }
    const neck = (y) => min(1, band(y, -172, -137));
    const round = (k, y) => k + 0.61 * k * (1 - k) * band(y, 162, 55) * neck(y);
    const fold = (y) => wing + 8 - (y - tip + 5) * 0.642 - 0.0051 * (y + 70) ** 2;
    function face(x, y) {
      const a = abs(x),
        d = a - mid;
      const side = x / 100;
      const browY = y - 20.7 - d * 0.143 - 1.73 * side;
      const ridge = (brow + 2.77) * bell(d + 7, 46) * bell(browY, 14.8)
        + 2.87 * bell(d + 14, 22) * bell(browY + 3.41, 9.87)
        - 1.52 * bell(d - 7, 24) * bell(browY + 11, 4.88);
      // Twin oblique furrows along the inner ends of the brows.
      const frown = bell(y-34, 19.2) * (
        2.437 * bell(a-18,8.77) - (1.415 + 1.11 * age) * bell(a-9 - (y-26)*0.109, 4.97)
      );
      const temple = -7.03 * bell(a - 107, 19) * bell(y - 22, 31);
      const orbit = -(v.eyes === 2 ? 19.75 : 16.24) * bell(d, 38) * bell(y - level - d * 0.091, 16.47);
      const tear = -(2.614 + 1.49 * age) * bell(d + 17, 18) * bell(y + 12 + d * 0.247, 7.8);
      const bag = (1.66 + age*1.37) * bell(d+2,23) *
        (bell(y+9 - d*.114, 6.57) - bell(y+16 - d*.071, 4.961));
      // Separate the oblique cheek ridge from the softer pad beneath it.
      // A little irregularity at the corner carries through to the lip.
      const pad =
        cheek * 0.789 * bell(a - 78, 37.8) * bell(y - high - d * 0.229, 25.37) +
        (2.56 + cheek * 0.093) * bell(a - 86, 29.3) * bell(y - high - d * 0.403, 16.77) +
        (4.29 - 2.64 * age) * bell(a - 62, 33) * bell(y + 69 - d * 0.508, 39);
      // The relatively flat masseter at the rear of the jaw is distinct
      // from the cheek and from the diagonal muscle meeting the lip.
      const masseter = (4.138 + 1.138 * age) * bell(a - 104 - (y + 81) * .095, 22) * bell(y + 84, 41);
      const cheekLine = (3.324 - .805 * age) * bell(a - 69 - (y + 69) * .539, 16.53) * bell(y + 68, 32.56);
      const hollow = -(10.186 + age * 4.937 + (v.face === 3 ? 3.17 : 0)) *
        bell(a - 88 - (y + 76) * .293, 26.4) * bell(y + 76, 33.5);
      const trough = -(1.884 + age * 2.26) * bell(a - fold(y), 9.19) * bell(y + 79, 28);
      const shift = 1.417 * bell(y+22, 26);
      const spine = (reach * bell(y + 15, 46) + hook * bell(y + 7, 19)) * bell(x - shift, width + 1.83);
      const nose = point * .877 * bell(y - tip, 15.58) * bell(x, width * 1.249);
      const flares = (18.05 + 0.116 * wing) * bell(a - wing, 12.37) * bell(y - tip + 4.23, 13.97)
        - 3.471 * bell(a - wing - 11.293, 4.82) * bell(y - tip + 2.22, 10.67);
      const septum = 9.83 * bell(x, 8.19) * bell(y - tip + 13.43, 10.51);
      const groove = 1.93 * bell(a - 7.31 + (y + 72) * 0.201, 5.57) * bell(y + 74, 13.93);
      const lips =
        6.534 * lip * bell(x, 42) * bell(y + 93, 21.8) +
        2.09 * bell(a - 28, 15) * bell(y + 89, 18) -
        (2.551 + 0.486 * side) * bell(a - mouth, 8.1) * bell(y + 95, 9.76);
      const jaw =
        2.413 * bell(a - 61, 23) * bell(y + 122, 31) +
        3.17 * bell(a - 91, 26.4) * bell(y + 108, 23);
      const chin =
        (8.19 + (v.face===0 || v.face===4 ? 3.312 : 1.666) * bell(a - 17.19, 13.44)) * bell(x, 41.36) * bell(y + 141, 20.2) -
        2.516 * bell(x, 37) * bell(y + 117, 10.33);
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
      return c + h * round(k, y) + face(x, y) * band(k, 0.12, 0.73);
    }
    const Y = (y) => sy * y;
    const roots = [111, 114, 115, 102, 115, 111, 0][v.hair] + 9.6 * age;
    function hairline(a) {
      const r = abs(a);
      const peak = v.hair === 0 || v.hair === 5 ? 3.67 : 8.41;
      const hair = roots + (12.7 + age * 6.5) * bell(r - 0.583, 0.241) - peak * bell(a + 0.041, 0.253);
      const brow = lerp(hair, 68 + 4.61 * sin(6 * a), band(r, 0.54, 0.984));
      const taper = lerp(brow, [-14, -25, 2, -21, -9, -13][v.hair], band(r, 0.96, 1.143));
      const ear = lerp(taper, 34 + 4.337 * sin(9 * a), band(r, 1.18, 1.426));
      const neck =
        [-53, -69, -62, -68, -71, -59][v.hair] -
        (v.hair === 4 ? 19.18 : 12.29) * bell(r - 2.521, 0.282) -
        15.61 * bell(r - pi, 0.323) +
        5.71 * sin(6 * a) +
        3.99 * cos(11 * a + 0.74);
      const broken = 2.43 * sin(17*a + 1.643*sin(a*4.91)) + 1.37 * cos(31 * a + 0.59) + 1.14 * sin(63 * a - 0.85);
      const base = lerp(ear, neck, band(r, 1.677, 2.284));
      if (v.beard < 4 || v.helm !== 2 || v.hair === 6) return base + broken;
      // Full beards blend into the sideburn at both mesh resolutions.
      // Stop in front of the ear, leaving the helix and face paint clear.
      const bridge = band(r, 1.059, 1.143) * band(r, 1.362, 1.255);
      const root = -49.8 + max(0, r - 1.156) * 69.1 + 1.81 * sin(46 * a);
      return lerp(base, min(base, root), bridge) + broken;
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
    let s;
    sheet(f, complexion(skin), n, rows, (u, t) => {
      // Spend most columns on the front third and align face features
      // with the same cross section regardless of camera distance.
      const r = 2 * u - 1,
        angle = pi * (0.48 * r + 0.52 * r ** 3);
      const y = -177 + 371 * (0.79 * t + 0.21 * t ** 3);
      if (!u) s = section(y);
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
        ? 0.233 * band(y, roots[Math.round(u * n)] - 17, roots[Math.round(u * n)] + 4)
        : 0;
      // Only the skin of this face is marked for close-up grain.
      // Fade into smooth eyelids, lips, paint and beard roots.
      const grainWeight = front * (1-.89*bell(a-mid,31)*bell(y-level,17)) *
        (1-.73*bell(y+93,13)*bell(x,52));
      weights.push(grainWeight);
      const blush = bell(a - 79, 46) * bell(y + 35 - (a - 72) * 0.204, 29.6);
      const flush =
        front *
        (1-.318*band(v.skin,3,7)) *
        (0.126 * blush + 0.107 * bell(x, 36) * bell(y - tip, 23.5) + 0.086 * bell(a, 55) * bell(y + 93, 18));
      const socket = bell(a - mid, 41) * bell(y - level - (a - mid) * 0.086, 19.8);
      const lid = (0.232 + age * 0.177) * bell(a - mid + 5, 30) * bell(y + 13 + (a-mid)*.047, 7.63);
      const nasolabial = bell(a - fold(y), 7.53) * bell(y + 76, 28);
      const nose = bell(a - wing * 0.68, 9) * bell(y - tip + 11, 7);
      let beard = 0;
      if (v.beard && y < -14 && k > -0.33) {
        const lip = front * bell(a - 27.4, 25.2) * bell(y + 76 + (a - 19) * 0.177, 9.6);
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
      const grain = studio ? 0.093 * (seed - Math.floor(seed) - .5) : 0;
      const dark =
        1 -
        cast -
        0.157 * bell(y + 168, 20) -
        0.194 * bell(y + 125, 41) * (1 - front) -
        0.18 * bell(y - 144, 56) -
        front *
          ((0.443 + 0.063 * age) * socket +
            0.147 * bell(y + 74, 26.13) * bell(a-85, 33.18) +
            0.341 * nose +
            (0.166 + 0.127 * age) * nasolabial +
            0.157 * bell(a - m.mouth, 6.85) * bell(y + 96, 6.8) +
            0.143 * bell(y + 114, 9.33) * bell(a, 44) +
            creases +
            grain) -
        beard;
      const tone = beard * 0.49;
      return [
        x,
        Y(y),
        z,
        dark * (1 + 0.43 * flush - 0.65 * lid) + tone * stubble[0],
        dark * (1 - 0.676 * flush - 0.91 * lid) + tone * stubble[1],
        dark * (1 - 0.571 * flush - 0.47 * lid) + tone * stubble[2],
      ];
    });
    const shell = f.parts.get(complexion(0).material);
    const mask = new Uint8Array(chin/3 + weights.length);
    for(let i=0;i<weights.length;i++)mask[chin/3+i] = Math.round(255*weights[i]);
    f.group.userData.skinGrain = mask;
    soften(shell, n, rows, studio);
    throat(f, m);
    jawline(f.parts.get(complexion(0).material), chin, f.group.userData.throat, studio);
    for (const d of sides) {
      // Sculpt the folds into a single sheet rolled over its own rim.
      // The two arms of the antihelix rise out of the concha and merge
      // toward the lobe. Turned faces no longer show separate hard tubes.
      sheet(f, complexion(skin), studio ? 36 : 16, studio ? 20 : 9, (u, t) => {
        const a = u * tau, r = 0.001 + 0.999 * sin(t * pi * 0.751);
        const axial = cos(a) * r;
        const lateral = sin(a) * r;
        const back = band(t, 0.589, 0.993);
        const lobe = bell(axial + 0.768, 0.239);
        const rim = bell(t - 0.537, 0.123);
        const recess = bell(t - 0.39, 0.073) * band(axial, -0.66, -0.15);
        const canal = bell(lateral - 0.112, 0.297) * bell(axial + 0.123, 0.361);
        const notch = bell(axial + 0.17, 0.142) * band(lateral, 0.448, 0.889);
        const arc = lateral + 0.425 - 1.14 * (axial + 0.094) ** 2;
        const ridge = bell(arc, 0.173) * bell(axial + 0.074, 0.53);
        const fork = bell(lateral + 0.413 + 0.207 * (axial - 0.507), 0.14) * bell(axial - 0.386, 0.266);
        const tragus = bell(lateral - 0.627, 0.19) * bell(axial + 0.055, 0.197);
        const antitragus = bell(lateral - 0.177, 0.223) * bell(axial + 0.493, 0.181);
        const y = -16.7 + axial * 43.62;
        const z = 8.31 + lateral * (22.76 + 4.8 * axial) - 8.41 * axial + 2.42 * rim - 4.29 * notch;
        // Taper into the actual cheek at this height. A constant skull
        // width would leave both lobes sticking out on a narrow jaw.
        const [w, center, radius] = section(y);
        const temple = w * sqrt(max(0, 1 - ((z - center) / radius) ** 2));
        const ridgework = 6.49 * ridge + 4.47 * fork + 5.73 * tragus + 4.83 * antitragus;
        const x =
          (4.17 - 8.41 * lateral + 2.83 * axial + 8.54 * rim - 3.23 * canal + 2.91 * lobe + ridgework) *
          (1 - 0.284 * band(abs(axial), 0.426, 0.952));
        const tint =
          0.637 + 0.263 * rim - 0.158 * recess - 0.339 * canal + 0.208 * lobe - 0.166 * back +
          0.032 * ridgework;
        return [
          (temple + lerp(x, -17, back)) * d,
          Y(y),
          lerp(z, 8 + (z - 8) * 0.65, back),
          tint * (1.093 + 0.143 * rim),
          tint * 0.904,
          tint * 0.824,
        ];
      }, d > 0);
    }
    return cheeks;
  }

  // The two neck muscles run from behind the ears towards the notch
  // between the collarbones. The hollow under the chin needs a longer
  // upper section on a long face, even though the collar never moves.
  const throatRows = [
    [-249, 109, 80, -133], [-211, 91, 79, -129], [-192, 85, 83, -129],
    [-175, 86, 101, -129], [-154, 90, 121, -127], [-123, 92, 110, -125],
    [-92, 93, 98, -119], [-69, 94, 90, -115],
  ];
  function throat(f, m) {
    const cols = m.studio ? 40 : 18;
    const rows = m.studio ? 17 : 8;
    const offset = f.parts.get(complexion(0).material).p.length;
    f.group.userData.throat = {offset, cols, rows};
    const strength = m.v.face === 0 || m.v.face === 4 ? 1.1 : 0.879;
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
      const angle = (u-.5)*tau;
      const a = abs(angle), k=cos(angle);
      const cord = .324 + 1.376*band(y,-232,-94);
      const flank = bell(a-cord,.218) * bell(y+177,67);
      const hollow = bell(a-cord+.294,.15)*bell(y+178,36);
      const backLine = bell(a-1.938,.371)*bell(y+117,54);
      const notch = bell(a,.174)*bell(y+188,8.721);
      const cut = strength*(6.47*flank+2.71*backLine+5.729*notch-3.229*hollow);
      const x = sin(angle)*(w+cut+(m.mid-57)*reach);
      const z = (front+back)*.5 + k*((front-back)*.5+cut);
      const jaw = band(k, .276, .866) * band(y,-210,-143);
      const muscle = (.149*flank-.127*hollow + .088*notch)*strength;
      const warm = 0.047*jaw + 0.039*bell(y+114,54);
      // Approximate the sky occluded by the actual jaw above this
      // patch. A narrow chin and a wide one cast different shadows.
      let occlusion=0;
      for (let j=0; j<overhang.length; j++){
        const [width,center,radius]=overhang[j];
        const q=(x/width)**2+((z-center)/radius)**2;
        occlusion=max(occlusion,band(q,1.767,.927)*(1-j/7));
      }
      const shadow = (
        .614 + .227*bell(y+167,41) + .126*bell(y+103,31) -
        .147*jaw - .158*bell(y+210,12.82) - .072*bell(y+196,4.9)*band(a,1.33,.32) - .163*band(a,1.81,3.02) + muscle
      )*(1-.49*occlusion);
      return [x, vertical, z, shadow + warm, shadow, shadow - warm*.254];
    });
  }

  // Blend the light where the moving jaw meets the throat. Work on both
  // surfaces at bind time. Their animation, silhouette and contact points
  // stay independent, even after seeking to an earlier recorded frame.
  function jawline({ p, n, c }, first, { offset, cols, rows }, studio) {
    const width = (cols + 1) * 3, count = (rows + 1) * (cols + 1);
    const range = studio ? 0.024 : 0.039;
    const average = new Float32Array(count * 8);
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
        const k = ((j - offset) / 3) * 8;
        average[k] += w;
        average[k + 1] = max(d, average[k + 1]);
        for (let q = 0; q < 3; q++) {
          average[k + q + 2] += w * n[i + q];
          average[k + q + 5] += w * c[i + q];
        }
      }
      if (!weight) continue;
      const t = confidence * (0.424 - 0.111 * band(p[i + 2], 0.021, 0.094));
      normal.set(lerp(n[i], x / weight, t), lerp(n[i + 1], up / weight, t), lerp(n[i + 2], z / weight, t));
      normal.normalize().toArray(n, i);
      c[i] = lerp(c[i], red / weight, t);
      c[i + 1] = lerp(c[i + 1], green / weight, t);
      c[i + 2] = lerp(c[i + 2], blue / weight, t);
    }
    for (let j = 0; j < count; j++) {
      const k = 8 * j, weight = average[k];
      if (!weight) continue;
      const i = offset + 3 * j, t = average[k + 1] * (0.518 - 0.097 * band(p[i + 2], 0.021, 0.094));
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
      [111,2,.991],[106,1,.706],[99,-4,.542],[91,-13,.371],[61,-18,.293],[47,-30,.217],
    ];
    sheet(f, Art.hide(0x503127), size, lining.length-1, (u,t) => {
      const a=(u-.5)*tau;
      const [r,y,tone] = lining[Math.round(t*(lining.length-1))];
      return [...point(a,r,level(a)+y),tone,tone,tone,u*8,t];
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
        for (let k = 0; k < 3; k++) {
          c[index + k] = lerp(c[index + k], sample(m.shell.c, k), amount);
          n[index + k] = lerp(n[index + k], sample(m.shell.n, k), amount);
        }
        normal.fromArray(n, index).normalize().toArray(n, index);
      }
    }
  }
  // Freckles share one mesh and deterministic positions. Combat keeps
  // the larger marks. A painted cheek naturally obscures those below it.
  function spots(f, m, cheeks) {
    const { studio, mid, Y, skin, v } = m;
    const mole = v.scar === 7;
    const n = mole ? 14 : studio ? 8 : 6;
    const p = [],
      idx = [],
      rgb = [],
      uv = [];
    let state = 24817 + v.face * 31;
    const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const lay = (x, y, r, tone) => {
      const seed = p.length / 3;
      const vertex = (x, y, k) => {
        p.push(...mm([x, Y(y), cheekHeight(cheeks, x, y) + (studio ? 0.252 : 0.54)]));
        rgb.push(k, k * 0.96, k * 0.91);
        uv.push(x * 0.003 + 0.5, y * 0.003 + 0.5);
      };
      vertex(x, y, tone);
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n;
        const size = r * (mole ? 1 : 1 + 0.121 * sin(3 * a + x - y));
        vertex(x + cos(a) * size, y + sin(a) * size * 0.897, mole ? 0.168 : 0.941);
        idx.push(seed, seed + i + 1, seed + ((i + 1) % n) + 1);
      }
    };
    if (mole) lay((-61 * mid) / 57, -72.26, 3.38, 0.092);
    else
      for (let i = 0; i < (studio ? 96 : 32); i++) {
        const d = i % 2 ? 1 : -1;
        const pos = i % 7 === 0 ? rng() * 28 : 33 + 64 * rng();
        const y = -17 - 10 * bell(pos - 63, 39) + (rng() + rng() - 1) * (pos > 32 ? 16.3 : 8.8);
        const r = i < 32 ? 1.746 + rng() * 0.87 : 0.816 + rng() * 0.761;
        lay((d * pos * mid) / 57, y, r, 0.293 + 0.242 * rng());
      }
    attach(f, complexion(skin), p, idx, rgb, uv);
  }
  function warpaint(f, m, cheeks) {
    const { v, studio, Y, mid } = m;
    const base = complexion(FrostLikeness.tones.ink[v.ink]);
    const gold = complexion(FrostLikeness.trim[v.ink]);
    const design = FrostLikeness.marks[v.paint];
    for (const d of sides) {
      if (v.side && (v.side === 1) !== (d === 1)) continue;
      const point = (u, t, h, light) => {
        const x = (d * (75.2 + 1.78 * (u - 22)) * mid) / 57;
        const y = -37.75 + 1.445 * (16 - t) + 0.347 * (u - 22);
        return [x, Y(y), cheekHeight(cheeks, x, y) + h, light];
      };
      // A single raked brush stroke with broken outer bristles. Changing
      // the pigment changes vertex colours only, never the stroke shape.
      const under = studio ? 0.465 : 0.915;
      sheet(
        f,
        base,
        studio ? 28 : 15,
        studio ? 21 : 10,
        (u, t) => {
          const grain = sin(t * 47.6 + d) + sin(t * 96.1 + u * 1.31);
          const top = 1.75 + 8.25 * (u - 0.52) ** 2 + 1.05 * sin(u * 10.2 + d);
          const bottom = 30.49 - 8.54 * (u - 0.52) ** 2 + 0.69 * sin(u * 15.7);
          const x = lerp(2.46 + 5.19 * t + grain * 1.21, 43.86 - 7.21 * t + grain * 1.41, u);
          const fade =
            0.868 + 0.064 * grain + 0.091 * cos(18.43 * t + 2.75 * u) + 0.034 * sin(u * 24 + t * 96);
          return point(x, lerp(top, bottom, t), under, fade);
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
          return point(x, y, under, 0.852 + 0.16 * t);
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
                studio ? 0.894 : 1.691,
                0.924 + edge + 0.07 * sin(t * pi),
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
  function globe(m, d) {
    const { mid, half, level, tilt, bottom, top, skinAt } = m;
    const rise = level + d * 0.316;
    const vault = m.v.eyes === 2 ? 18.76 : 15.248;
    return (u, t) => {
      const r = 2 * u - 1;
      const x = d * (mid + half * r);
      const arch = max(0.001, 1 - r * r) ** (0.792 + 0.093 * r);
      const duct = bell(r + 0.857, 0.147);
      const line = rise + 0.5 * tilt * r - 1.247 * duct;
      // The upper lid peaks just inside the visual axis. Its lower
      // counterpart falls away most on the other side of the iris.
      const low = -bottom * (0.918 + 0.428 * r) - 0.539 * duct - 0.439 * bell(r - 0.334, 0.397);
      const high = top * (0.863 - 0.232 * r) * (1 + 0.034 * d) - 1.94 * duct;
      const y = line + arch * lerp(low, high, t);
      const z = skinAt(x, line) + 0.444 + arch * (vault - 0.041 * (y - line) ** 2);
      return [x, y, max(z, skinAt(x, y) + 0.296)];
    };
  }

  // Gaze only slides the interior samples of the globe. The boundary is
  // fixed, so no white, iris or glint can escape into the surrounding skin.
  function iris(f, m, d, azimuth = 0, altitude = 0) {
    const { v, studio, half, mid, level, Y } = m;
    const eye = globe(m, d);
    // Bright irises need a broader limbal shadow so their outer ring
    // remains distinct from the white of the eye under a cold rim light.
    const pigment = new T.Color(FrostLikeness.tones.iris[v.iris]);
    const light = band(0.27 * pigment.r + 0.63 * pigment.g + 0.1 * pigment.b, 0.193, 0.443);
    pigment.multiplyScalar((1 - 0.392 * light) * (1 - 0.208 * band(v.skin, 4, 7)));
    const pale = new T.Color(0xe1d9d4).multiplyScalar(0.772 - 0.392 * band(v.skin, 1, 7)),
      umber = new T.Color(0x362924),
      dark = new T.Color(0x110f14),
      gleam = new T.Color(0xe0f1ff),
      corner = new T.Color(0xb0675c),
      color = new T.Color();
    sheet(
      f,
      complexion(0xffffff),
      studio ? 56 : 32,
      studio ? 18 : 10,
      (u, t) => {
        const [x, y, z] = eye(u, t);
        const h = (x - d * (mid - 0.428)) / 10.64;
        const k = (y - level - d * 0.316 - 0.19) / 10.64;
        const rad = Math.hypot(h, k);
        const angle = Math.atan2(k, h);
        const fibre = studio
          ? 0.186 * sin(angle * 13 + rad) + sin(angle * 29 + rad) * 0.176 + sin(angle * 47 - rad * 2) * 0.099
          : 0;
        const limbus = band(rad, 0.729 - 0.061 * light, 0.941);
        const focus =
          (0.217 + 0.746 * band(t, 0.936, 0.307)) *
          (0.24 + 0.713 * band(abs(2 * u - 1), 1, 0.283)) *
          (0.983 - 0.207 * band(t, 0.174, 0.001));
        color
          .copy(pigment)
          .multiplyScalar(1.091 + fibre - 0.773 * k)
          .lerp(umber, 0.184 * bell(rad - 0.536, 0.049))
          .lerp(umber, 0.864 * limbus)
          .lerp(dark, band(rad, 0.498, 0.423))
          .lerp(pale, band(rad, 0.963, 1.074))
          .lerp(corner, 0.681 * band(u, 0.179, 0.047))
          .multiplyScalar(focus)
          .lerp(
            gleam,
            (studio ? 0.997 : 0.53) *
              bell(h + 0.337 + d * 0.015, studio ? 0.147 : 0.154) *
              bell(k - 0.147, studio ? 0.123 : 0.133) +
              0.181 * bell(h - 0.412, 0.104) * bell(k + 0.292, 0.084),
          );
        if (azimuth || altitude) {
          const q = u + ((d * azimuth * 6.47) / (2 * half)) * band(abs(2 * u - 1), 1, 0.352);
          const at = t + 0.224 * altitude * sin(t * pi);
          const [xx, yy, zz] = eye(q, at);
          return [xx, Y(yy), zz, color.r, color.g, color.b];
        }
        return [x, Y(y), z, color.r, color.g, color.b];
      },
      d < 0,
    );
  }

  function glance(f, m, d, pressed = false) {
    const { v, skin, hair, age, studio, mid, level, Y, skinAt } = m;
    const eye = globe(m, d);
    for (const side of sides) {
      const upper = side > 0;
      const count = studio ? 32 : 16;
      const rows = studio ? 8 : 5;
      const margin = (u) => {
        const [x, y, z] = eye(u, +upper);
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
          const extent = side * (4.24 + (upper ? 11.47 : 10.36) * arch);
          const y = lerp(a, rest + extent, t);
          const x = px + d * (u - 0.5) * 5.12 * t;
          const past = (y - rest) / extent;
          const outer = skinAt(x, y);
          const bulge = arch * (upper ? 2.743 : 1.534) * sin(pi * t);
          const crease = bell(t - (upper ? 0.411 + u * 0.122 : 0.567), upper ? 0.121 : 0.164);
          const transfer = band(past, upper ? -0.079 : -0.099, upper ? 0.904 : 0.956);
          const z = lerp(b + 1.037, outer - 0.169, transfer) + bulge - (upper ? 0.613 : 0.297) * crease;
          const shade =
            0.933 + (upper ? 0.146 : 0.094) * bell(t - 0.221, 0.213) -
            (upper ? 0.429 : 0.238 + 0.088 * age) * crease * arch -
            (upper ? 0.313 : 0.155) * bell(t, 0.128) * arch;
          const floor = outer + arch * (upper ? 1.364 : 0.993) * band(t, 0.816, 0.298) - 0.144;
          return [x, Y(y), max(floor, z), shade * .931, shade * .841, shade * .873];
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
          band(min(u, 1 - u), 0.011, upper ? 0.162 : 0.228) *
          band(t, upper ? 0.931 : 0.923, upper ? 0.491 : 0.303),
      );
      // Soft inner corners, a moist rim below and a thicker lash line
      // that tapers to a fine point just beyond the outside corner.
      const paint = upper ? mix(0x2b1b19, hair, 0.039) : mix(skin, 0xa45651, 0.316);
      sheet(
        f,
        complexion(paint),
        count,
        studio ? 3 : 2,
        (u, t) => {
          const [x, y, z] = margin(u);
          const arch = sin(pi * u) ** 0.651;
          const span = 0.133 + arch * (upper ? 0.843 + 1.604 * u : 1.816);
          if (!upper) {
            const lip = sin(t * pi);
            const shade = 0.692 + 0.297 * lip + 0.259 * bell(u - 0.418, 0.132);
            return [x, Y(y - (t - 0.146) * span), z + (1.36 + lip * 0.694) * arch + 0.32, shade, 0.926 * shade, 0.947 * shade];
          }
          const light = 0.843 + 1.137 * t + 5.91 * band(u, 0.261, 0.053);
          return [x, Y(y + (t - 0.332) * span), z + 1.762 * arch + 0.27, light];
        },
        d !== side,
      );
      if (upper && studio) {
        // The lashes leave the outer third of the lid obliquely. Model
        // them in the same channel so even a half blink keeps its roots.
        for (let i = 0; i < 17; i++) {
          const u = 0.333 + 0.0374 * i + 0.0088 * sin(i * 10);
          const [x, y, z] = margin(u);
          const splay = 0.62 + 0.637 * sin(3.62 * i + d);
          const length = 1.021 + 1.64 * sin(pi * (u - 0.248)) + 0.643 * cos(i * 22.433);
          sheet(f, complexion(mix(paint,skin,.043)), 1, 2, (h, t) => {
            const spread = 0.614 * (h - 0.5) * (1 - 0.968 * t);
            return [
              x + d * (spread + t * (splay + 3.967 * (u - 0.493))),
              Y(y + 0.357 + length * t * (0.49 + 0.593 * t)),
              z + 1.892 * sin(pi * u) ** 0.651 + 0.154 + 1.311 * t,
              1.08 + 1.37 * t,
            ];
          }, d < 0);
        }
      }
    }
    // Tear duct tucked between the two margins. The red fades into
    // sclera before the iris, then folds under a closing eyelid.
    sheet(f, complexion(mix(skin, 0x9a4d41, 0.582)), studio ? 8 : 4, studio ? 4 : 2, (u, v) => {
      const at = 0.009 + 0.086 * u;
      const arch = sin(u * pi) ** 0.816;
      const t = 0.39 + 0.067 * u + (v - 0.5) * 0.727 * arch;
      const [x, y, z] = eye(at, pressed ? 0.237 + (t - 0.396) * 0.086 : t);
      return [x, Y(y), z + 0.325 + 0.344 * arch, 0.718 + 0.187 * u + 0.243 * sin(pi * v)];
    }, d < 0);
    const split = (d === 1 && v.brow === 4) || (d === -1 && v.scar === 1);
    const ink = mix(hair, 0x271919, v.tint < 5 ? 0.243 : 0.514);
    function browline(t, h) {
      const o = v.brow;
      const inward = pressed ? band(t, 0.941, 0.04) : 0;
      const x = d * (mid - 38.4 + 80.1 * t - inward * 4.39);
      const rise = [5.317, 8.4, 6, 12.4, 7][o] * sin(pi * t * (1.04 - 0.191 * t));
      const y =
        level +
        19.41 - 3.818 * band(t,.626,.068) +
        rise +
        [-0.94, 10.1, 4, 0.56, 4.85][o] * (t - 0.5) -
        10.28 * t ** 5 -
        inward * 7.39 +
        d * (0.921 - t);
      const weight =
        [4.86, 5.46, 7.92, 4.31, 6.34][o] * (0.762 + 0.533 * sin(pi * t) - 0.649 * t) * band(t, -0.026, 0.129);
      const yy = y + h * (weight + 0.762 * sin(53.4 * t + d));
      const root = sin(pi * t) ** 0.567 * (1 - h * h);
      return [x, Y(yy), skinAt(x, yy) + (studio ? 0.739 : 1.881) + 2.817 * root];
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
          return [...browline(k, t * 2 - 1), 0.544 + 0.317 * t + 0.352 * sin(k * 101.3 + d + t * 3.216)];
        },
        d < 0,
      );
      softenEdge(
        f,
        m,
        width,
        height,
        (u, t) => {
          const edge = band(abs(t - 0.5), 0.247, 0.516);
          return max(edge * 0.574, 0.643 * band(lerp(a, b, u), 0.161, 0));
        },
        pelt(0).material,
      );
    }
    if (studio) {
      // Individual hairs run obliquely across the ridge. A thin ribbon
      // avoids a row of bright pinheads when the side light grazes it.
      for (let i = 1; i <= 41; i++) {
        const t = i / 44;
        if (split && t > 0.603 && t < 0.748) continue;
        const lift = sin(i * 36.841 + d * 4.119);
        const reach = 0.028 + 0.039 * t + 0.012 * lift;
        sheet(f, pelt(shade(ink, i % 3 ? 0.511 : 1.066)), 1, 2, (u, k) => {
          const at = clamp(t + reach * k + (u - 0.5) * (0.0091 - 0.0083*k));
          const h = lerp(-0.861 + lift * 0.35, 0.773 + lift * 0.407, k);
          const point = browline(at, h);
          point[2] += 0.821 + 0.423 * sin(k * pi);
          return [...point, 0.72 + 0.437 * k];
        }, d < 0);
      }
    }
  }

  // Positive pressure draws the lips in. The opposite endpoint opens
  // the central seam on a breath and widens the nostrils a little.
  function features(f, m, pressure = 0) {
    const { v, skin, age, wing, tip, mouth, studio, skinAt, Y } = m;
    const tight = max(0, pressure);
    const inhale = max(0, -pressure);
    const lip = m.lip * (1 - 0.392 * tight - 0.067 * inhale);
    const width = mouth * (1 + 0.012 * tight - 0.041 * inhale);
    const throat = complexion(mix(shade(skin, 0.119), 0x4c2124, 0.433));
    const blush = mix(shade(skin, 0.822), 0x9c5149, 0.363 - 0.271 * band(v.skin, 1, 6));
    const base = studio ? 0.368 : 1.241;
    for (const d of sides) {
      const n = studio ? 16 : 8;
      const rows = studio ? 6 : 4;
      const flare = wing + 0.839 * tight + 1.052 * inhale;
      sheet(
        f,
        throat,
        n,
        rows,
        (u, t) => {
          const arch = sin(pi * u) ** 0.713;
          const x = d * flare * (0.273 + 0.881 * u);
          const line = tip - 13.11 + 2.71 * u + 1.296 * arch * u + 0.281 * d;
          const y = line + (t - 0.472) * (0.184 + arch * (6.47 + 1.376 * inhale + 0.817 * tight));
          return [x, Y(y), skinAt(x, y) + base, 0.786 + 0.38 * u + 0.318 * (1 - t)];
        },
        d < 0,
      );
      softenEdge(
        f,
        m,
        n,
        rows,
        (u, t) => 1 - band(min(u, 1 - u), 0.031, 0.322) * band(min(t, 1 - t), 0.037, 0.349),
      );
      sheet(
        f,
        complexion(shade(skin, 0.761)),
        n,
        2,
        (u, t) => {
          const a = 2.091 * u - 1.529;
          const radius = 10.927 + 1.06 * u + (t - 0.5) * (0.249 + 3.417 * sin(pi * u));
          const x = d * (flare + radius * cos(a));
          const y = tip - 4.841 + 0.841 * radius * sin(a);
          return [x, Y(y), skinAt(x, y) + base, 0.831 + 0.432 * u];
        },
        d > 0,
      );
      softenEdge(f, m, n, 2, (u, t) => 1 - sin(pi * t) * sin(pi * u));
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
      const arch = sin(pi * u) ** 0.816;
      const y =
        m.mouthY(x) + tight * (1.21 - 4.36 * r * r + r * 0.54) - inhale * (0.984 + 1.684 * arch + 0.584 * r);
      const gap = 0.079 + 0.296 * arch + 0.276 * bell(abs(x) - 14, 22) + 3.261 * arch ** 2.1 * inhale;
      return [x, y, gap, arch * lip];
    };
    const n = studio ? 42 : 18;
    const rows = studio ? 9 : 5;
    for (const d of sides) {
      sheet(
        f,
        complexion(d > 0 ? blush : shade(blush, 1.127)),
        n,
        rows,
        (u, t) => {
          const [x, lineY, gap, fat] = line(u);
          const a = abs(x);
          const bow = 1 - 0.179 * bell(x, 8.103) + 0.149 * bell(a - 13, 8.571);
          const height = d > 0 ? 9.471 * bow : 10.81 + 1.412 * bell(x, 21);
          const y = lineY + d * (gap * 0.862 + t * (1.482 + fat * height));
          // Three mounds on the upper lip meet two softer pads below.
          // Preserve their silhouette as the jaw opens and the lips thin.
          const pads = d > 0
            ? 1.934 * bell(x, 11.327) + 1.127 * bell(a - 23.8, 12.96)
            : 1.511 * bell(a - 12.56, 12.71);
          const crown = sin(pi * t) ** 0.913;
          const grain = studio ? 0.137 * cos(x * 1.291 + 2.432 * t) * crown : 0;
          const curve = 1.643 + (d > 0 ? 2.741 : 3.684) * crown;
          const left = (1 - t * t) * (1 - 0.337 * t * t);
          const z = skinAt(x, y) + base + 0.112 + fat * left * (curve + pads + grain);
          const edge = 1 - 0.346 * bell(t, 0.173) + grain * 0.269;
          const glow = d < 0 ? bell(t - 0.416, 0.183) * 0.098 * bell(a, 31) : 0;
          return [x, Y(y), z, edge + glow, edge * 0.914 + glow, edge * 0.972 + glow];
        },
        d < 0,
      );
      softenEdge(f, m, n, rows, (u, t) => 1 - band(min(u, 1 - u), 0.006, 0.209) * band(t, 0.937, 0.429));
    }
    sheet(f, throat, n, 2, (u, t) => {
      const [x, y, gap, fat] = line(u);
      const h = y + gap * (t * 2 - 1) * 1.147;
      return [x, Y(h), skinAt(x, h) + base + fat * 2.15, 0.543 + (1 - t) * 0.817];
    });
    softenEdge(f, m, n, 2, (u) => band(min(u, 1 - u), 0.139, 0.013));
  }

  function history(f, m) {
    const { v, skin, depth, studio, Y } = m;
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
    for (const line of tracks[v.scar]) {
      const arc = line.map(([x, y], j) => [j, x, y]);
      const xs = studio ? 27 : 11;
      const scale = v.scar === 5 ? 1.49 : 1.79;
      const lower = [],
        upper = [];
      for (let i = 0; i <= xs; i++) {
        const t = i / xs,
          k = sin(pi * t) ** 0.644;
        const [px, py] = sampleAt(arc, t * (arc.length - 1));
        const x = px + 0.54 * sin(28 * t);
        const z = depth(x, py) + (studio ? 1.19 : 2.418);
        lower.push([x, Y(py), z, scale * k + 0.092]);
        upper.push([x + 0.51, Y(py + 0.6), z + scale * k, scale * 0.522 * k + 0.077]);
      }
      strand(f, complexion(mix(skin, 0x73302e, 0.674)), lower);
      strand(f, complexion(shade(mix(skin, 0xde9588, 0.24), 1.457)), upper, 5);
    }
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
        u * 0.083,
        t,
      ];
    });
  }
  // A combed lock uses the tangent of its spine and an outward reference
  // to keep the wide face against the scalp even as the hair curls over.
  function lock(f, m, tone, guide, slim = 0.53, out = null) {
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
      const ridge = 0.731 + 0.414 * abs(sin(5 * s + turn));
      const x = h * sin(s) * (0.93 + 0.085 * ridge),
        z = h * slim * cos(s) * (0.61 + ridge * 0.423);
      const glow = ridge * (0.72 + 0.311 * sin(pi * v)) * (0.881 + 0.247 * cos(2 * s + turn));
      return [
        point.x + across.x * x + up.x * z,
        point.y + across.y * x + up.y * z,
        point.z + across.z * x + up.z * z,
        glow,
        glow,
        glow,
        u * 0.773 + turn * 0.031,
        v,
      ];
    });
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
      bound = style === 4;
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
          ? 0.221 * sin(a) * (1 - 1.84 * front)
          : style === 2
            ? 0.288 * sin(a) - 0.119 * front
            : 0.112 * sin(3 * a);
      const flick = 0.068 * cos(7 * a + t * 5.77) + 0.117 * sin(3 * a - 4.37 * t);
      return k * (sweep + flick * (short || bound ? 0.51 : 1)) + t * (bound ? 0.127 : 0.241);
    }
    function cap(a, t) {
      const root = hairline(a),
        y = lerp(root, 194, t);
      const [w, c, h] = section(y);
      const curve = band(y, 67, 194),
        front = cos(a);
      const crown = curve * (0.72 + 0.28 * band(front, -0.89, 0.71));
      const phi = a + direction(a, t);
      const swirl = 1.114 * sin(3 * phi + 3.241 * t) + 0.636 * cos(7 * phi - t * 2.94);
      const wave = 0.5 + 0.5 * sin(phi * 4 + 3.84 * t + swirl * 0.4);
      const comb = phi * locks * 0.5 + swirl;
      const ridge = 0.64 * abs(sin(comb)) + 0.36 * abs(sin(1.98 * comb + 0.76 * cos(33 * phi) + t));
      const strand = 0.72 * sin(33 * phi - 2.59 * t + swirl) + 0.28 * sin(53 * phi + swirl);
      const curl = sin(a * 17 + 2.3 * cos(t * 18)) * cos(t * 35 + 1.91 * cos(a * 14));
      const parting = part ? bell(phi - 0.439 - 0.27 * t, 0.052) : 0;
      const massAt = (short ? 4.67 : curls ? 15.8 : 7.74) + mass * crown;
      const face = curls ? 0.734 + 0.306 * curl : 0.587 + 0.361 * ridge + 0.167 * wave + 0.084 * strand;
      const limit = band(t, 0, short ? 0.149 : bound ? 0.214 : 0.142) * band(t, 1, 0.819);
      const r = lerp(studio ? 1.36 : 2.46, massAt * (face - 0.323 * parting), limit);
      let xx = sin(a) * w;
      let zz = front > 0 ? depth(xx, y) : c + h * front;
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
      const radial = r * (1 - 0.493 * curve);
      const top = t ** 3;
      const quiff = style === 2 ? band(front, 0.14, 0.86) * band(t, 0.012, 0.196) * band(t, 1, 0.564) : 0;
      const offY =
        lerp(r * (0.283 + 0.717 * curve), mass - 0.387, top) + quiff * (9.21 + 14.69 * curve + 3.284 * swirl);
      const offX = top * (part ? -14.11 : bound ? -8.34 : 5.47) + quiff * 15.164;
      const offZ = top * (bound ? -39.5 : -11.5) + quiff * (19.743 - 28.67 * t);
      const shade = 0.368 + 0.462 * face + 0.182 * strand + 0.194 * wave;
      const light = lerp(0.392, shade, band(t, 0, 0.174)) * (1 - 0.437 * parting);
      const blend = burn && abs(a) < 1.38 ? band(y + 3.81 * strand, 2, -42) : 0;
      return [
        xx + sin(a) * radial + offX,
        Y(y + offY),
        zz + front * radial + offZ,
        light * lerp(1, ratio.r, blend),
        light * lerp(1, ratio.g, blend),
        light * lerp(1, ratio.b, blend),
        0.852 * phi + 0.031 * swirl,
        t * 1.38 + wave * 0.13,
      ];
    }
    const width = studio ? 156 : 60;
    const rows = studio ? (curls ? 46 : 30) : 12;
    sheet(f, pelt(hair), width, rows, (u, t) => {
      const a = 2 * u - 1;
      return cap(pi * (a * 0.778 + a ** 3 * 0.222), t);
    });
    softenEdge(
      f,
      m,
      width,
      rows,
      (u, t) => band(t, short ? 0.094 : 0.083, 0) * (short ? 0.59 : 0.449),
      pelt(0).material,
    );
    const comb = (points, color = hair, slim = 0.357, out = null) =>
      lock(
        f,
        m,
        color,
        points.map(([x, y, z, w]) => [(x * m.mid) / 57, y, z, w]),
        slim,
        out,
      );
    const warm = shade(hair, m.v.tint >= 6 ? 1.163 : 1.337);
    if (short) {
      // A broken, tapered fringe avoids an unbroken ridge across the
      // forehead. Short, overlapping clumps lie against the temples.
      for (let i = -7; i <= 7; i++) {
        const a = i * 0.121 + 0.03 * sin(7.82 * i);
        const [x, y, z] = cap(a + 0.063, 0.294);
        const [p, q, r] = cap(a, 0.069);
        const [u, h, j] = cap(a - 0.033, 0.004);
        const w = 3.881 + 1.94 * cos(2.74 * i);
        const end = h - (4.99 + 4.372 * cos(i * 1.91));
        const tip = u - 4.62 + 6.46 * sin(3.653 * i);
        wisp(f, i % 2 ? shade(hair, 0.746) : warm, [
          [x, y, z - 1.27, 0.34],
          [lerp(x, p, 0.642) + 1.57, lerp(y, q, 0.571), lerp(z, r, 0.671) + 2.74, w],
          [p, q, r + 2.86, w * 0.897],
          [u, h, j + 1.915, w * 0.527],
          [tip, end, m.skinAt(tip, end / m.sy) + 0.973, 0.11],
        ]);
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
          [34, 143, 153, 13],
          [-19, 137, 157, 22],
          [-82, 119, 131, 19],
          [-116, 97, 91, 11],
          [-129, 64, 55, 0.368],
        ],
        shade(hair, 1.097),
      );
      comb(
        [
          [54, 131, 133, 4],
          [29, 121, 156, 9],
          [-12, 114, 164, 11],
          [-45, 104, 155, 6.8],
          [-75, 82, 130, 0.23],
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
            [53, 128, 142, 3],
            [42, 116, 152, 7],
            [27, 101, 163, 4.11],
            [8, 93, 162, 2.14],
            [-14, 82, 156, 0.146],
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
        const xEnd = 10 - k*119 + wave*8;
        const yEnd = 85 + 23.23*sin(k*pi)-15.61*k + bend*9.24;
        for(let j=0;j<=9;j++){
          const t=j/9;
          const arch=sin(t*pi);
          const x = lerp(58 + 11.12*wave,xEnd,t) + (5-26*k+7*bend)*arch;
          const y = lerp(141+wave*12.74,yEnd,t) + (4+8*wave+19*k)*arch;
          const point = clamp(t*1.061);
          const shell=m.skinAt(x,y/m.sy);
          const top=154-18*k-41*max(0,k-.427)+12.89*arch;
          const z = max(shell+.7,min(shell+1.361+18.396*arch,lerp(top+wave*5.61,shell+.925,band(point,.734,1))));
          path.push([x,y,z,.082+(1.31+wave*.527)*arch**.623]);
        }
        wisp(f,shade(hair,i%3===1?1.58:.689+.291*bend),path);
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
      const front = [
        [-44, 124, 141, 3],
        [-50, 136, 152, 7],
        [-68, 122, 148, 5.24],
        [-77, 104, 128, 3.26],
        [-72, 88, 133, 0.18],
      ];
      comb(front, warm);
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
          const a = tau * t + 0.936 * i;
          const s = tau * (u - 0.5);
          const twist = 0.194 * cos(a - i * 0.779) + 0.144 * sin(2 * a + 1.42 * i);
          const curl = 0.071 * sin(11 * a + s * 3);
          const latitude = elevation + twist + (studio ? 0.294 : 0.418) * sin(s);
          const fibre = 0.387 + 0.613 * sin(4.01 * s + 1.289 * sin(2 * a + i)) ** 2;
          const radius = 64.16 + 4.49 * sin(3 * a - 2.26 * i) + (11.56 + fibre) * cos(s);
          const light = (0.829 + 0.257 * cos(s) + curl) * (0.623 + 0.411 * fibre);
          if (studio && !u) {
            const h = elevation + twist + 0.103 * cos(a * 4 - 2.781 * i);
            fleece.push([...pin(a, h, radius + 22.79), 0.148 + sin(t * pi) * (1.09 + 0.279 * cos(4 * a))]);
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
      // Three intertwined locks run from the forehead to the nape.
      // Both braids tuck under the collar and stay clear of the shoulders.
      for (const d of sides) {
        const steps = studio ? 76 : 28;
        const braid = [
          [0, 32, 116, 142],
          [1, 54, 159, 114],
          [2, 67, 187, 54],
          [3, 81, 182, -34],
          [4, 86, 143, -123],
          [5, 75, 89, -166],
          [6, 58, 14, -188],
          [7, 53, -73, -153],
          [8, 45, -134, -118],
          [9, 23, -197, -88],
        ];
        for (let j = 0; j < 3; j++) {
          const path = [];
          for (let i = 0; i <= steps; i++) {
            const t = i / steps,
              [x, y, z] = sampleAt(braid, t * 9);
            const phase = 5.77 * t * tau + (j * tau) / 3 + d * 0.247,
              k = band(t, -0.02, 0.123);
            const a = lerp(0.52, 3.89, t);
            const tail = band(t, 1, 0.894);
            path.push([
              d * (x * m.mid / 57 + (9.477 + 2.881 * tail) * k * sin(phase)),
              Y(y + 6.51 * k * sin(a) * cos(2 * phase)),
              z + 6.51 * k * cos(a) * cos(2 * phase),
              (5.146 + 7.459 * k) * tail + 0.254,
            ]);
          }
          strand(f, pelt(j === 1 ? warm : j === 2 ? shade(hair, 0.722) : hair), path, studio ? 8 : 5);
          if (studio) {
            const axis = new T.Vector3(), outward = axis.clone(), last = axis.clone();
            const accent = path.map(([x, y, z, r], i) => {
              const t = i / steps;
              axis.fromArray(path[min(steps, i + 1)]).sub(last.fromArray(path[max(0, i - 1)])).normalize();
              outward.set(x + d * 27 * sin(28 * t + j), y - 48, z + 22);
              outward.addScaledVector(axis, -outward.dot(axis)).normalize().multiplyScalar(r * 1.014);
              return [x + outward.x, y + outward.y, z + outward.z, 0.117 + 1.352 * sin(pi * t) ** 0.541];
            });
            wisp(f, shade(hair, j ? 1.284 : 0.667), accent);
          }
        }
        for (const z of [-162, -106]) {
          const t = z < -120 ? 5 : 8.42,
            [x, y, b] = sampleAt(braid, t);
          const axis = new T.Vector3().fromArray(sampleAt(braid, t + 0.1))
            .sub(new T.Vector3().fromArray(sampleAt(braid, t - 0.1))).normalize();
          const at = (h, w) => [d * (x * m.mid / 57 + axis.x * h), Y(y + axis.y * h), b + axis.z * h, w];
          strand(f, alloy(0xae663a), [at(-5.9, 24.6), at(6.22, 24.6)], 10);
          if (studio) for (const edge of sides)
            strand(f, alloy(0xf6c27e), [at(3.11 * edge, 25), at(5.72 * edge, 25.3)], 10);
        }
      }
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
      const tip = 5.541 + 5.16 * bias + (abs(a) > 2.184 ? 3.719 : 0);
      const length = 0.181 + 0.091 * k;
      const width = (studio ? 1.354 : 2.77) * (1 + 0.318 * bias);
      const points = [];
      for (let j = 0; j <= strokes; j++) {
        const u = j / strokes,
          t = length * (1 - u);
        const b = a + (0.054 * k + 0.029 * bias) * sin(pi * u) - 0.153 * direction(a, t) + (u - 0.5) * 0.072;
        const [x, y, z] = cap(b, t);
        const end = u ** 5;
        const s = x + sin(b) * (1.947 - end) + end * k * 2.36;
        const h = y - end * tip;
        const edge = z > 77 ? m.skinAt(s, h / m.sy) + 1.05 : z + cos(b) * 1.513;
        points.push([
          s,
          h,
          lerp(z + cos(b) * (2.74 + 1.31 * sin(3.1 * u + k)), edge, end),
          width * sin(pi * u) ** 0.653 + 0.118,
        ]);
      }
      const tone = i % 13 === 4 && abs(a) > 0.839 ? pepper : shade(hair, 0.911 + 0.519 * k);
      wisp(f, tone, points);
    }
    if (studio) {
      const n = curls ? 23 : 47;
      for (let i = 0; i < n; i++) {
        const a = (i / n - 0.5) * tau + 0.036 * sin(i * 2.14);
        const fine = i % 3 !== 0;
        const k = sin(i * 1.448 + 0.227);
        const points = [];
        const steps = 11;
        for (let j = 0; j <= steps; j++) {
          const u = j / steps;
          const t = 0.081 + 0.041 * k + (0.56 + 0.252 * k) * u;
          const arch = sin(pi * u);
          const b = a - direction(a, t) * (0.752 + k * 0.196);
          const [x, y, z] = cap(b, t);
          const lift = arch * (fine ? 2.811 : 3.941) - 0.648;
          points.push([
            x + lift * sin(b),
            y + lift * 0.572,
            z + lift * cos(b),
            0.112 + (fine ? 0.917 : 1.78) * arch ** 0.477,
          ]);
        }
        wisp(f, i % 7 === 0 ? pepper : shade(hair, fine ? (m.v.tint>=6 ? 1.211 : 1.539) : 0.653), points);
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
      const start=angle+d*(.084+.112*k);
      const root=hairline(angle);
      const stop=root - (7.48+11.271*(.5+.5*k) + (bound?8.73:5.417)*sin(u*pi));
      const rise=max(69+13.71*s,root+36+23.01*k);
      const width = (studio ? 1.271 : 2.183) + .547*k + .317*s;
      const path=[];
      for(let j=0;j<=steps;j++){
        const t=j/steps;
        const a=lerp(start,angle,t) + d*(.0444*k+.021*s)*sin(pi*t);
        const y=lerp(rise,stop,t);
        const limit=hairline(a);
        const [w]=section(y);
        const raw = sin(a)*w;
        const [x,h,z] = y>limit ? cap(a,(y-limit)/(194-limit)) : [raw,Y(y),depth(raw,y)];
        const arc=sin(pi*t);
        const lift = 1.517+1.82*arc+1.03*s*arc;
        path.push([x+lift*sin(a),h,z+lift*cos(a),.068+width*arc**.612]);
      }
      const tint=burn ? mix(hair,FrostLikeness.tones.beardTone[burn],.457*band(stop,0,-51)):hair;
      wisp(f,shade(tint,1.13+.679*s),path);
      softenEdge(f,m,2,steps,(_u,t)=>.53*band(t,.712,1),pelt(0).material);
    }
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
    const { v, skin, section, Y, skinAt } = m;
    const full = v.beard === 1;
    const p = [],
      idx = [],
      uv = [],
      rgb = [];
    const skinColor = new T.Color(skin),
      hairColor = new T.Color(hair);
    const shade = new T.Color();
    let seed = 147617;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const place = (x, y, length, side) => {
      const w = 0.34 + rand() * 0.463;
      const index = p.length / 3;
      const lean = (side + rand() * 0.326) * Math.sign(x) * length;
      shade
        .copy(skinColor)
        .multiplyScalar(0.391 + rand() * 0.342)
        .lerp(hairColor, 0.311 + 0.274 * rand());
      for (const tip of [0, 1]) {
        for (const d of sides) {
          const end = x + lean * tip + d * w * (tip ? 0.176 : 1);
          const h = y - tip * length;
          p.push(end * 0.001, Y(h) * 0.001, (skinAt(end, h) + 0.297 + tip * 0.689) * 0.001);
          uv.push(d > 0 ? 1 : 0, tip);
          rgb.push(shade.r, shade.g, shade.b);
        }
      }
      idx.push(index, index + 2, index + 1, index + 1, index + 2, index + 3);
    };
    const chin = v.beard === 3;
    const count = full ? 3614 : v.beard === 2 ? 0 : chin ? 273 : 664;
    for (let j = 0; j < count; j++) {
      let x, y;
      if (full) {
        x = (rand() - 0.5) * 242;
        y = -40.3 - rand() * 121.8;
        if (y > -39 - 65.2 * bell(x, 76.3)) continue;
      } else {
        const u = (rand() - 0.5) * (chin ? 1.99 : 1.51);
        y = beardEdge(u, chin) + 9.23 * rand() ** 2 + 2.34 * rand() - 2.11;
        x = section(y)[0] * sin(u * (chin ? 0.544 : 1.688));
      }
      const a = abs(x);
      if (a > 0.957 * section(y)[0] || (a < 48 && y > -106)) continue;
      place(x, y, 1.329 + rand() * 2.135, 0.143);
    }
    for (let i = 0; i < (full ? 194 : 86); i++) {
      const x = (rand() - 0.5) * 94.7;
      if (abs(x) < 4.4) continue;
      const y = -68 - 0.147 * abs(x) - rand() * (full ? 11.9 : 5.92);
      place(x, y, 1.6 + rand() * 2.4, 0.522);
    }
    attach(f, complexion(0xffffff), p, idx, rgb, uv);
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
        return [side, yy, zz, light, light, light, (flow + 1) * (chin ? 0.637 : 1.906), t * 0.936];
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
        const x = d * (1.73 + 48.86 * u + t * (4.372 + 3.433 * sin(pi * u)));
        const line = -69.416 - 17.167 * u * u + 0.763 * d + 1.313 * sin(pi * u);
        const thickness = 3.114 + 14.617 * sin(pi * u) ** 0.56;
        const y = line - t * thickness;
        const arch = sin(pi * u) ** 0.548;
        const lift = (4.734 + 5.283 * sin(pi * t) + 2.671 * t) * arch + 7.126 * u * t;
        const light = 0.831 + 0.159 * sin(24.719 * u - 2.771 * t) + 0.119 * cos(49.1 * u - 5.76 * t);
        return [x, Y(y), skinAt(x, y) + lift + 1.113, light, light, light, u * 0.621 - t * 0.103, t * 0.512];
      };
      const cols = studio ? 24 : 13,
        layers = studio ? 6 : 3;
      sheet(f, pelt(hair), cols, layers, comb, d > 0);
      softenEdge(
        f,
        m,
        cols,
        layers,
        (u, t) => max(0.479 * band(t, 0.489, 0), 0.267 * band(u, 0.133, 0)),
        pelt(0).material,
      );
      const anchor = (x, y, r, reach) => [d * x, y, skinAt(d * x, y) + reach, r];
      const path = [anchor(13, -76, 2.34, 4), anchor(29, -80, 8.19, 7.62), anchor(44, -88, 9.472, 8.327)];
      if (kind === 2)
        path.push(
          anchor(59, -96, 7.1, 14.8),
          anchor(74, -93, 5.71, 21.9),
          anchor(82, -82, 2.72, 26),
          anchor(78, -76, 0.21, 23.8),
        );
      else if (kind === 3) path.push(anchor(52, -101, 5.87, 8), anchor(47, -129, 0.584, 8.37));
      else path.push(anchor(56, -105, 10.73, 15.44), anchor(68, -119, 6.64, 22), anchor(66, -131, 0.417, 23));
      lock(f, m, hair, path, 0.649, [0, 0, 1]);
      if (studio) {
        for (let i = 0; i < 17; i++) {
          const u = (i + 0.5) / 18;
          const pts = [];
          for (let j = 0; j <= 5; j++) {
            const t = j / 5;
            const [x, y, z] = comb(u + (0.031 + 0.017 * cos(i)) * sin(t * pi), t);
            pts.push([x, y + 1.531 - t * 2, z + 1.283 * sin(pi * t), 0.159 + 0.953 * sin(pi * t)]);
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
  function creases(f,m) {
    const {skin,mid,age,Y,skinAt,studio} = m;
    if(!studio)return;
    const line = (steps,width,weight,profile) => {
      sheet(f,complexion(skin),steps,4,(u,t)=>{
        const [x,y] = profile(u,(t-.5)*width);
        const arc = sin(pi*u)**.778;
        const crest = bell(t-.253,.203), trough = bell(t-.584,.197);
        const contrast = arc*weight;
        const z = skinAt(x,y)+(y<0 ? .068+contrast*(.076*crest-.026*trough) : .177+contrast*(.476*crest-.064*trough));
        const value = 1 + contrast*(.024*crest-.549*trough);
        return [x,Y(y),z,value,value*(1-.078*contrast),value*(1-.034*contrast)];
      });
      softenEdge(f,m,steps,4,(u,t)=>1-.728*sin(pi*t)**.6*band(min(u,1-u),.041,.271));
    };
    for(const d of sides) {
      const h=mid*d;
      line(22,7.41,.567+.316*age,(u,r)=>{
        const k=d>0?u:1-u;
        return [h+d*(61.54*k-29.8),-7.31-10.42*sin(k*pi*.926)+1.39*d+2.71*k+r];
      });
      line(14,6.56,.23+.336*age,(u,r)=>{
        const k=d>0?u:1-u;
        return [h+d*(42.17*k-19),-15.56-7.49*sin(k*pi*.871)+d+2.17*k+r];
      });
      line(11,5.52,.227+.314*age,(u,r)=>[d*(8.71+5.52*u+1.661*sin(pi*u))-r,24.76+26.73*u+d*2.657]);
    }
    if (age>0)for(let i=0;i<2;i++) {
      line(24,5.291,.123+.368*age,(u,r)=>{
        const x=(u-.5)*(121-i*21.17);
        return [x,58.23+i*16.63+r+1.75*cos(.063*x+1.14*i)+.5*sin(.311*x-2.1*i)-.00141*x*x];
      });
    }
  }

  function sculpt(f, look, studio, tracks = null) {
    const shapeMap = maps(look, studio);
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
    if (look.scar >= 6) spots(f, m, cheeks);
    if (look.paint) warpaint(f, m, cheeks);
    shape(
      f,
      tracks,
      "gaze",
      (out, axis) => {
        for (const d of sides) iris(out, m, d, abs(axis) === 1 ? axis : 0, abs(axis) === 2 ? axis / 2 : 0);
      },
      [1, -1, 2, -2],
    );
    shape(f, tracks, "lids", (out, pressed) => {
      for (const d of sides) glance(out, m, d, pressed);
    });
    shape(f, tracks, "mouth", (out, pressure) => features(out, m, pressure), [1, -1]);
    history(f, m);
    if (look.helm === 2) hairdo(f, m);
    beard(f, m);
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
    if (sitting || vigilant) {
      // Convert the actual head direction to encounter space, including
      // shoulder turns, recoil and the off-hand during a long sweep.
      axis.set(0, 0, 1);
      for (let node = head; node; node = node.parent) {
        axis.applyQuaternion(node.quaternion);
        if (node.userData.hitSurface) break;
      }
    }
    if (sitting) {
      // At the pier the portrait lens sits on +Z, a little below the
      // eyes. Track it over a small arc only. During a turn to profile
      // the knight looks ahead again, not out of the corners of the eyes.
      const near = unit.atEase * band(axis.z, 0.714, 0.945);
      x += near * (-2.578 * axis.x - 0.654 * idleX);
      const pitch = unit.pierRelax ? 0.212 : 0.014;
      y += near * (-3.32 * (axis.y + pitch) - 0.742 * idleY);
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
        const height = foe.kind === 2 || foe.marionette ? 2.72 : foe.creature != null ? 1.369 : 1.859;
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
    const shift = fresh || (sitting && !dt) ? 1 : 1 - exp(-dt * 31.4);
    state.x = lerp(state.x, min(1, max(-1, x)), shift);
    state.y = lerp(state.y, min(1, max(-1, y)), shift);
    state.tired = lerp(state.tired, fatigue, fresh ? 1 : 1 - exp(-dt * 4.1));
    state.time = time;
    state.zone = world?.zone;
  }

  // An uneven cadence with occasional double blinks. The jaw follows
  // the same inhalation as the breastplate. A hit only closes the eyes
  // once the force reaches the face, never during the attacker's windup.
  const beats = [2.167, 7.013, 10.424, 10.791, 15.482];
  function reflex(u, time, attack, world, state) {
    const phase = time % 19.043;
    let blink = 0;
    for (const t of beats) {
      const dt = phase - t;
      if (dt >= 0 && dt < 0.171) blink = min(cubic(dt / 0.056), cubic((0.171 - dt) / 0.097));
    }
    const action = u.action,
      contact = u.reaction;
    const recoil = clamp(action?.recoil || 0);
    const brace = min(band(recoil, 1, 0.772), band(recoil, 0, 0.589));
    const lean = contact ? min(cubic((contact.span - contact.life) / 0.069), cubic(contact.life / 0.139)) : 0;
    const hurt = lean * clamp(0.53 + 0.364 * (contact?.hit?.force || 0));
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
    const inhale = cubic(0.428 + 0.573 * sin(time * 2.48 - 0.397));
    const weary = state.tired;
    const rest = 0.031 + 0.019 * inhale + weary * (0.109 + inhale * 0.051);
    const lids = max(
      rest,
      fall,
      blink * (1 - 0.808 * exert),
      hurt,
      dazed * 0.638,
      brace * 0.54,
      exert * 0.23,
    );
    const attention = 0.037 + 0.078 * abs(state.x) + 0.116 * weary + 0.036 * sin(time * 1.72);
    const brow = max(attention, exert, brace * 0.914, hurt, dazed * 0.416) * (1 - fall);
    const tight = clamp(max(exert * 0.854, brace * 0.637, hurt, dazed * 0.412)) * (1 - fall);
    const breath = (0.257 + 0.537 * weary) * inhale + 0.128 * weary;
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
      buffers.clear();
      tracks.length = 0;
    }
    if (!tracks.pending) bindChannels();
    const expose = tracks.exposure;
    let packed = 0;
    let paint;
    function restore(next = 0) {
      const changed = packed ^ next;
      if (!changed) return;
      if (tracks.pending) bindChannels();
      if (changed & 0xc000c000) paint?.(next);
      for (const { key, p, n, p0, n0, poses } of channels) {
        if (!(changed & masks[key])) continue;
        let amount = 0,
          lift = 0;
        if (key === "lids") amount = (next & 255) / 255;
        else if (key === "brow") amount = ((next >>> 8) & 63) / 63;
        else if (key === "mouth") {
          const jaw = (next >>> 16) & 255;
          amount = (jaw & 127) / (jaw > 127 ? 127 : -127);
        } else {
          amount = ((next << 4) >> 28) / 7;
          lift = [0, 1, -0.517, -1][(next >>> 28) & 3];
        }
        if (!amount && !lift) {
          p.set(p0);
          n.set(n0);
          continue;
        }
        const primary = poses[amount < 0 ? 1 : 0];
        const secondary = lift ? poses[lift < 0 ? 3 : 2] : primary;
        const t = min(1, abs(amount)),
          h = abs(lift);
        for (let i = 0; i < p.length; i += 3) {
          let length = 0;
          for (let k = i; k < i + 3; k++) {
            p[k] = lerp(p0[k], primary.p[k], t) + (secondary.p[k] - p0[k]) * h;
            const v = lerp(n0[k], primary.n[k], t) + (secondary.n[k] - n0[k]) * h;
            n[k] = v;
            length += v * v;
          }
          const inv = 1 / (sqrt(length) || 1);
          n[i] *= inv;
          n[i + 1] *= inv;
          n[i + 2] *= inv;
        }
      }
      packed = next;
    }
    const state = { axis: new T.Vector3(), time: NaN, zone: null, tired: 0, x: 0, y: 0 };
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
      pose(u, time, attack = 0, world = null) {
        attend(state, head, u, time, world);
        restore(reflex(u, time, attack, world, state));
      },
    };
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
  function bust(kit, look, helm, breastplate, arm, audition = false, badgeFast = false) {
    const actor = new T.Group(),
      upper = breastplate(kit[1], false, !!look?.helm),
      hat = new Art.Form();
    Art.attire.chest(upper, kit[1]);
    Art.physique.chest(upper);
    for (const d of sides) {
      const shoulder = arm(kit[5], d, kit[6], kit[5], 5);
      Art.physique.shoulder(shoulder,d);
      upper.add(shoulder);
    }
    const tracks = audition && look?.helm ? Object.assign([], { pending: [] }) : null;
    helm(hat, kit[4], look, true, tracks);
    const head = hat.bake();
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
    const gear = FrostLivery.wear(s);
    const badgeFast = !look.helm && view.software && view.quality !== "fine";
    const key = JSON.stringify([
      badgeFast,
      look.helm ? look : null,
      s.tide.crest,
      s.tide.style,
      s.bastion.badges,
      s.bastion.patina,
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
  return { sculpt, animate, openFrame, bust, frame, light, avatar, duration, support, collar };
})();
