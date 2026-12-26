"use strict";
// The close camera reveals the eyes, expressions and clothes that were a
// handful of pixels in the town. Use the same proportions, dyes and bones.
// All dimensions below the neck and above it are still in world metres.
Art.visage = (() => {
  const { T, pi, tau, alloy, complexion } = Art;
  const { sin, cos, abs, exp, sqrt, min, max, pow } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const soft = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const hump = (a, b, c) => exp(-(((a - b) / c) ** 2));
  const sides = [-1, 1];
  const gold = alloy(0xe9b860),
    pearl = alloy(0xf9e3b2),
    brass = alloy(0xb87738);
  const tint = (color, w) => new T.Color(color.tint ?? color).multiplyScalar(w).getHex();
  const blend = (a, b, r) => new T.Color(a.tint ?? a).lerp(new T.Color(b.tint ?? b), r).getHex();
  // Width, chin breadth, cheek projection, brow, eye width, nose base,
  // length of bridge, corners of the mouth, youthful/aged.
  const heads = [
    [1.043, 1.26, 0.0087, 0.0103, 0.0236, 0.0194, 1.139, -0.00063, 0.866],
    [1.071, 1.153, 0.0117, 0.0037, 0.0238, 0.0228, 0.864, 0.00687, 0.356],
    [0.994, 0.993, 0.0096, 0.0041, 0.0244, 0.0171, 0.996, 0.00286, 0.124],
    [1.002, 1.108, 0.0082, 0.0069, 0.0232, 0.0163, 1.105, -0.00417, 0.557],
    [1.031, 1.162, 0.0099, 0.0079, 0.0229, 0.0238, 1.194, 0.00701, 1],
    [1.007, 1.004, 0.0102, 0.0053, 0.0251, 0.0169, 1.003, 0.00051, 0.226],
  ];
  // Width of the temple, fullness below the cheek, projection of chin,
  // socket depth, width and bend of the bridge, mass of the nose, canthus.
  // A baker's broad cheeks, a young herbalist's flatter brow and a
  // tailor's gathered jaw are visible in profile as well as face-on.
  const planes = [
    [-0.034, 0.021, 0.0139, 0.0177, 0.0167, 0.00263, 0.0279, 0.00083],
    [0.003, 0.066, 0.0091, 0.0132, 0.0153, 0.00041, 0.0254, 0.00261],
    [0.023, -0.012, 0.0107, 0.0093, 0.0132, -0.00104, 0.0232, 0.00347],
    [-0.024, -0.016, 0.0134, 0.0143, 0.0149, -0.00192, 0.0234, 0.00054],
    [-0.045, 0.057, 0.0086, 0.0169, 0.0151, 0.00177, 0.0314, -0.00164],
    [-0.027, 0.003, 0.0128, 0.0141, 0.0138, -0.00058, 0.0268, 0.00279],
  ];
  const ratios = [
    [-0.147, 0.008, 0.009, 0.062],
    [-0.144, 0.031, 0.051, 0.045],
    [-0.139, 0.043, 0.072, 0.029],
    [-0.127, 0.058, 0.084, 0.023],
    [-0.108, 0.076, 0.091, 0.018],
    [-0.084, 0.092, 0.102, 0.012],
    [-0.048, 0.107, 0.114, 0.008],
    [-0.021, 0.113, 0.118, 0.006],
    [0.011, 0.111, 0.115, 0.005],
    [0.043, 0.114, 0.119, 0.005],
    [0.079, 0.116, 0.117, 0.003],
    [0.111, 0.106, 0.108, -0.004],
    [0.151, 0.073, 0.084, -0.018],
    [0.161, 0.048, 0.056, -0.016],
    [0.171, 0.008, 0.011, -0.011],
  ];
  // Smooth interpolation along the jaw and temples, avoiding any foldover
  // at the top of the skull. Local +Z looks along the actor's gaze.
  function profile(y, field) {
    let j = 1;
    while (j < ratios.length - 1 && ratios[j][0] < y) j++;
    const p = ratios[Math.max(0, j - 2)],
      a = ratios[j - 1],
      b = ratios[j],
      q = ratios[Math.min(ratios.length - 1, j + 1)];
    const r = b[0] - a[0],
      t = clamp((y - a[0]) / r);
    const u = (b[field] - p[field]) / (b[0] - p[0]);
    const v = (q[field] - a[field]) / (q[0] - a[0]);
    return a[field] + (b[field] - a[field]) * soft(t) + r * t * (1 - t) * ((1 - t) * u - t * v);
  }
  const mix = (a, b, t) => a + (b - a) * t;
  // Interpolate on the tessellated face itself. With the long, oblique
  // triangles at the temple, the analytic surface can be far enough away
  // for a lash or a freckle to float in a three-quarter view.
  function sampler(positions, normals, rgb, columns, rows) {
    const pitch = (columns + 1) * 3;
    const sample = (a, b, t) => mix(positions[a], positions[b], t);
    return (x, y, n = null, c = null) => {
      let lo = 0,
        hi = rows;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (positions[mid * pitch + 1] < y) lo = mid;
        else hi = mid;
      }
      const a = lo * pitch,
        b = hi * pitch;
      const t = clamp((y - positions[a + 1]) / (positions[b + 1] - positions[a + 1]));

      // Each row begins behind the ear. Restrict the search to the
      // monotone side of both points of maximum breadth.
      lo = columns / 6;
      hi = columns - lo;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (sample(a + 3 * mid, b + 3 * mid, t) < x) lo = mid;
        else hi = mid;
      }
      const i = a + lo * 3,
        j = b + hi * 3;
      const split = sample(i, j, t);
      const right = x >= split;
      const left = right ? i : j - 3;
      const q = clamp((x - split) / (positions[left + 3] - positions[left]), -t, 1 - t);
      const read = (arr, k) => mix(arr[i + k], arr[j + k], t) + q * (arr[left + k + 3] - arr[left + k]);
      if (n) n.set(read(normals, 0), read(normals, 1), read(normals, 2)).normalize();
      if (c) c.setRGB(read(rgb, 0), read(rgb, 1), read(rgb, 2));
      return read(positions, 2);
    };
  }
  // Small indexed patches share an existing draw. Store just the two
  // poses of the flexible parts. Blinking moves the lids over the cornea
  // while the skin remains attached at the rim of the socket.
  function sheet(f, paint, columns, rows, point, motion = null) {
    const b = f.start(paint);
    const first = b.p.length;
    const count = (columns + 1) * (rows + 1);
    const primary = new Float32Array(count * 3),
      ns = new Float32Array(count * 3);
    const u = new T.Vector3(),
      v = new T.Vector3(),
      n = new T.Vector3();
    const store = (dst, a, at) => {
      dst[at] = a[0];
      dst[at + 1] = a[1];
      dst[at + 2] = a[2];
    };
    const build = (positions, normals, amount) => {
      const samples = [];
      for (let y = 0; y <= rows; y++)
        for (let x = 0; x <= columns; x++) {
          const p = point(x / columns, y / rows, amount);
          store(positions, p, 3 * samples.length);
          samples.push(p);
        }
      const vertical = (columns + 1) * 3;
      for (let y = 0; y <= rows; y++)
        for (let x = 0; x <= columns; x++) {
          const i = y * (columns + 1) + x,
            k = 3 * i,
            p = samples[i];
          const xy = u
            .fromArray(positions, x < columns ? k + 3 : k)
            .sub(v.fromArray(positions, x ? k - 3 : k));
          const verticalStep = v
            .fromArray(positions, y < rows ? k + vertical : k)
            .sub(n.fromArray(positions, y ? k - vertical : k));
          n.crossVectors(xy, verticalStep);
          if (n.lengthSq() < 1e-22) n.set(0, 0, 1);
          else n.normalize();
          if (n.z < 0) n.multiplyScalar(-1);
          if (p[4]) n.lerp(p[4], p[5]).normalize();
          n.toArray(normals, k);
          if (amount) continue;
          f.vertex(b, u.fromArray(positions, k), n, x / columns, y / rows);
          const tint = p[3],
            j = b.c.length - 3;
          if (typeof tint === "number") {
            b.c[j] *= tint;
            b.c[j + 1] *= tint;
            b.c[j + 2] *= tint;
          } else if (tint) {
            b.c[j] = tint.r;
            b.c[j + 1] = tint.g;
            b.c[j + 2] = tint.b;
          }
          if (x && y) {
            const k = first / 3 + i;
            const h = 3 * i,
              j = h - 3 * (columns + 2);
            const facing =
              (positions[j + 3] - positions[j]) * (positions[h + 1] - positions[j + 1]) -
              (positions[j + 4] - positions[j + 1]) * (positions[h] - positions[j]);
            if (facing >= 0) b.idx.push(k - columns - 2, k - columns - 1, k, k - columns - 2, k, k - 1);
            else b.idx.push(k - columns - 2, k, k - columns - 1, k - columns - 2, k - 1, k);
          }
        }
    };
    build(primary, ns, 0);
    if (!motion) return;
    const next = new Float32Array(primary.length),
      normals = new Float32Array(primary.length);
    build(next, normals, 1);
    for (let j = 0; j < next.length; j++) {
      next[j] -= primary[j];
      normals[j] -= ns[j];
    }
    (f.group.userData.motion ??= []).push({
      first,
      primary,
      ns,
      next,
      normals,
      motion,
      paint: paint.material,
    });
  }
  // Resolve before articulation takes ownership of the attribute arrays.
  // No allocations, UV writes, colour upload or geometry replacement in a
  // facial pose. A held look with the eyes open only moves the iris samples.
  function expressions(head, eyes, chin, mouth) {
    // The compact and speaking rigs use the same lid anchor.
    const tracks = [],
      groups = [head, eyes, chin, mouth];
    for (const group of groups) {
      const set = group.userData.motion;
      if (!set) continue;
      delete group.userData.motion;
      for (const track of set) {
        const mesh = group.children.find((o) => o.isMesh && o.material === track.paint);
        const { position, normal } = mesh.geometry.attributes;
        tracks.push({ ...track, p: position.array, n: normal.array, previous: 0 });
      }
    }
    if (!tracks.length) return null;
    return (shut, look, voice) => {
      chin.position.y = -voice * drop;
      mouth.scale.y = 1 + voice * opening;
      mouth.position.y = 0.081 * (mouth.scale.y - 1);
      for (const a of tracks) {
        const amount = a.motion === "lid" ? shut : a.motion === "gaze" ? look : voice;
        if (amount === a.previous) continue;
        a.previous = amount;
        for (let i = 0, k = a.first; i < a.primary.length; i++, k++) {
          a.p[k] = a.primary[i] + amount * a.next[i];
          a.n[k] = a.ns[i] + amount * a.normals[i];
        }
      }
    };
  }
  const lids = [0.008, 0.011, 0.009, 0.01, 0.017, 0.009];
  function slit(eyes, i, open) {
    eyes.scale.y = open;
    eyes.position.y = (lids[i] - 0.0017) * (1 - open);
  }
  // Per-driver phase prevents two carters sharing a sculpt from
  // blinking together. Hold the lids open during a still inspection.
  function crewBlink(eyes, skull, t, index, still = false) {
    const at = (t + skull * 0.451 + index * 0.749 + 0.69) % (3.143 + 0.164 * skull);
    const open = still ? 1 : clamp(abs(at - 0.193) * 9.7, 0.076, 1);
    slit(eyes, skull, open);
    return open;
  }
  // The street mesh retains the cheek, lid, bridge and jaw planes of
  // the conversation rig. Only six unpainted sources exist. Form.mesh
  // copies their arrays, so neither a new dye nor a pose can reach them.
  const molds = [];
  const knots = (bridge, eyes) => [
    -0.147,
    -0.135,
    -0.118,
    -0.106,
    -0.093,
    -0.081,
    -0.071,
    -0.061,
    bridge - 0.01,
    bridge - 0.005,
    bridge,
    bridge + 0.008,
    -0.016,
    eyes - 0.015,
    eyes - 0.005,
    eyes + 0.001,
    eyes + 0.009,
    eyes + 0.017,
    eyes + 0.028,
    0.057,
    0.084,
    0.122,
    0.17,
  ];
  function sculpture(i) {
    const [size, jaw, cheeks, brows, , nose, reach, smile, age] = heads[i];
    const [templeCut, fullness, chinDepth, cavity, span, shift, round, tilt] = planes[i];
    const eyes = lids[i];
    const center = [0.0461, 0.0442, 0.0467, 0.0453, 0.0443, 0.0458][i] * size;
    const bridge = -0.037 * reach;
    const width = (y) =>
      profile(y, 1) *
      size *
      (1 +
        (jaw - 1) * hump(y, -0.106, 0.034) +
        fullness * hump(y, -0.066, 0.032) +
        templeCut * hump(y, 0.036, 0.027));
    const cleft = (y) => nose + 0.009 - (y + 0.042) * (0.438 + fullness) - 0.861 * (y + 0.082) ** 2;
    const seat = (u, y) => y - eyes - ((u - center) * tilt) / 0.0224;
    const trough = i === 2 ? 0.366 : i === 5 ? 0.714 : i === 1 ? 0.812 : 1;
    const lips = [0.006, 0.0097, 0.0062, 0.0054, 0.0053, 0.0089][i];
    const browLift = i === 4 ? 0.0033 : i === 0 ? -0.0012 : 0.00034;
    const joy = soft(smile / 0.0063);
    const taut = clamp(0.764 - 4.73 * fullness);
    const planesAt = (u, y) => hump(u, 0.061 - 0.22 * (y + 0.064), 0.021) * hump(y, -0.072, 0.034);
    let at;
    function shape(x, y, w, curve) {
      const u = abs(x),
        a = u - center,
        side = x / size;
      const brow = eyes + 0.0248 + 0.091 * a + 0.016 * side + browLift * (0.57 + u * 6.8);
      const socket = seat(u, y);
      const arch =
        (brows + 0.0023) * hump(a, -0.005, 0.038) * hump(y, brow, 0.0129) +
        0.0024 * hump(a, -0.017, 0.026) * hump(y, brow - 0.004, 0.009) -
        0.00187 * trough * hump(a, 0.005, 0.023) * hump(y, brow - 0.012, 0.0049);
      const scowl =
        age *
        hump(y, 0.041, 0.022) *
        (0.00411 * hump(u, 0.017, 0.0073) - 0.00312 * hump(u, 0.008 + 0.103 * (y - 0.028), 0.0042));
      const temple = -(0.0025 + 0.0058 * age) * hump(u / w, 0.938, 0.147) * hump(y, 0.018, 0.035);
      const forehead =
        (0.0051 - 0.0093 * age) * hump(y, 0.088, 0.054) * hump(u, 0.006, 0.093) -
        0.0032 * age * hump(y, 0.042, 0.019) * hump(u, 0.085, 0.029);
      const orbit = -cavity * hump(a, 0, 0.035) * hump(socket, 0, 0.0181);
      const tear =
        -trough *
        (0.00263 + 0.00228 * age) *
        hump(a, -0.015, 0.016) *
        hump(socket + 0.255 * a, -0.016, 0.0077);
      const crescent =
        (0.00094 + 0.00211 * age) *
        hump(a, 0, 0.026) *
        (hump(socket, -0.0115, 0.0047) - 0.833 * hump(socket, -0.0181, 0.0046));
      // A broad zygomatic plane slopes towards the alar fold. A small
      // rise behind the hollow locates the jaw joint below the temple.
      const bone = cheeks * hump(u, 0.063, 0.034) * hump(y - 0.233 * a, -0.025 + 0.007 * joy, 0.0222);
      const high = 0.0041 * hump(u, 0.082, 0.026) * hump(y - 0.356 * a, -0.013, 0.0148);
      const cheek = (0.00428 + 0.083 * fullness) * hump(u, 0.056, 0.031) * hump(y - 0.294 * a, -0.049, 0.032);
      const hollow =
        -(0.0034 + 0.0087 * age) *
        taut *
        hump(u, 0.081 + 0.333 * (y + 0.076), 0.023) *
        hump(y, -0.071, 0.026);
      const joint = 0.0043 * hump(u / w, 0.919, 0.154) * hump(y, -0.082, 0.034);
      const fold =
        -(0.00072 + 0.00293 * age + 0.00116 * joy) * hump(u, cleft(y), 0.0067) * hump(y, -0.064, 0.025);
      const plane =
        (0.0014 + 0.0012 * age + 0.00187 * joy) * hump(u, cleft(y) + 0.011, 0.0123) * hump(y, -0.058, 0.018);
      const jowl =
        age ** 2 * (0.00324 * planesAt(u, y) - 0.0021 * hump(u, 0.047, 0.007) * hump(y, -0.101, 0.012));
      const dimple = -0.0024 * joy * hump(u, 0.047, 0.0068) * hump(y, -0.078, 0.0074);
      const bend = x - shift * hump(y, -0.017, 0.033);
      const ridge = 0.02183 * reach * trough ** 0.315 * hump(bend, 0, span) * hump(y, -0.009, 0.043);
      const tip = round * reach * hump(x, 0, nose * 0.823) * hump(y, bridge, 0.0147);
      const wing =
        (0.0137 + nose * 0.136) * hump(u, nose * 0.908, 0.0094) * hump(y, bridge - 0.0048, 0.0103) -
        0.0023 * hump(u, nose + 0.009, 0.0051) * hump(y, bridge - 0.002, 0.009);
      const septum = 0.0072 * hump(x, 0, 0.0071) * hump(y, bridge - 0.012, 0.0076);
      const nostril = -0.0026 * hump(u, nose * 0.716, 0.0067) * hump(y, bridge - 0.01, 0.0041);
      const lip = lips * hump(x, 0, 0.041) * hump(y, -0.078, 0.0198);
      const filtrum = 0.0027 * hump(u, 0.0057, 0.0039) * hump(y, -0.061, 0.0096);
      const chin =
        chinDepth * hump(x, 0, 0.036) * hump(y, -0.117, 0.0144) -
        0.0031 * hump(x, 0, 0.028) * hump(y, -0.097, 0.0058) -
        (i === 5 || i === 3 ? 0.00217 : 0) * hump(x, 0, 0.0061) * hump(y, -0.119, 0.009);
      const features =
        arch +
        scowl +
        temple +
        forehead +
        orbit +
        tear +
        crescent +
        bone +
        high +
        cheek +
        hollow +
        joint +
        fold +
        plane +
        jowl +
        dimple +
        ridge +
        tip +
        wing +
        septum +
        nostril +
        lip +
        filtrum +
        chin;
      const flat =
        curve + 0.311 * curve * (1 - curve) * soft((0.148 - y) / 0.067) * soft((y + 0.146) / 0.052);
      return profile(y, 3) + profile(y, 2) * flat + soft(curve * 2.173) * features;
    }
    function cast({ mesh, tints, n, m }, form, paint) {
      form.mesh(mesh, paint, 0, 0, 0);
      const buffer = form.parts.get(paint.material).c;
      const start = buffer.length - tints.length;
      for (let k = 0; k < tints.length; k++) buffer[start + k] *= tints[k];
      at = sampler(mesh.attributes.position.array, mesh.attributes.normal.array, buffer.slice(start), n, m);
    }
    function skin(form, skin, street = false) {
      if (street && molds[i]) return cast(molds[i], form, skin);
      const mesh = new T.BufferGeometry(),
        xyz = [],
        idx = [],
        tints = [];
      // Concentrate the knots over the moving face. Spare rings on the
      // back of a cap would never be visible through the folded cloth.
      const rings = street ? knots(bridge, eyes) : null;
      const n = street ? 36 : 96,
        m = street ? rings.length - 1 : 72;
      const circles = [];
      for (let k = 0; k <= n; k++) {
        const u = (k / n - 0.5) * 3;
        const angle = pi * 0.5 * (abs(u) > 1 ? Math.sign(u) * (abs(u) * 2 - 1) : u * (0.519 + 0.481 * u * u));
        circles.push([sin(angle), cos(angle)]);
      }
      for (let j = 0; j <= m; j++) {
        const y = street
          ? rings[j]
          : j <= 10
            ? mix(-0.147, -0.107, j / 10)
            : j <= 27
              ? mix(-0.107, -0.051, (j - 10) / 17)
              : j <= 57
                ? mix(-0.051, 0.042, (j - 27) / 30)
                : j <= 65
                  ? mix(0.042, 0.106, (j - 57) / 8)
                  : mix(0.106, 0.17, (j - 65) / 7);
        const w = width(y),
          z = profile(y, 3);
        for (let k = 0; k <= n; k++) {
          const [sw, front] = circles[k];
          const x = w * sw,
            u = abs(x);
          const zz = front > 0 ? shape(x, y, w, front) : z + front * profile(y, 2);
          xyz.push(x, y, zz);
          if (j && k) {
            const q = j * (n + 1) + k;
            idx.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1);
          }
          const shade = soft(front * 2.14),
            curve = seat(u, y);
          const eye = hump(u, center, 0.034) * hump(curve, 0.003, 0.0138);
          const trough = hump(u, center - 0.009, 0.024) * hump(curve + 0.237 * (u - center), -0.015, 0.0074);
          const lid = hump(u, center + 0.004, 0.021) * hump(curve, -0.0108, 0.005);
          const fold = hump(u, cleft(y), 0.0054) * hump(y, -0.068, 0.025) * (0.23 + age);
          const nostril = hump(u, 0.721 * nose, 0.006) * hump(y, bridge - 0.0101, 0.0047);
          const blush =
            shade *
            ((0.128 + 0.106 * age) * hump(x, 0, nose * 1.44) * hump(y, bridge, 0.017) +
              0.178 * hump(u, 0.064, 0.029) * hump(y - 0.268 * (u - center), -0.031, 0.025));
          const crag = hump(y, -0.109, 0.0087) * hump(u, 0, 0.033);
          const root = hump(y, 0.083, 0.026) + 1.74 * hump(y, -0.138, 0.014);
          const shadow =
            shade *
              (0.369 * eye +
                (0.128 + 0.032 * age) * trough -
                0.061 * lid +
                0.113 * fold +
                0.568 * nostril +
                0.159 * crag) +
            0.113 * root;
          const heat = shade * (0.027 + 0.053 * hump(u, 0.061, 0.032));
          const pores = 0.987 + 0.029 * sin(621 * x + 92 * y) * cos(119 * x + 718 * y);
          const wear = shade * (0.047 + 0.103 * age) * hump(u, 0.068, 0.031) * hump(y, -0.063, 0.026);
          const shadeIn = soft((-0.084 + 0.068 * (u / 0.108) ** 1.78 - y) / 0.031);
          const beard = i === 0 ? 0.722 * shadeIn : i === 2 ? 0.123 * shadeIn : i === 4 ? 0.223 * shadeIn : 0;
          const value = pores * max(0.162, 1 - shadow - wear - beard);
          tints.push(
            value * (1 + 0.579 * blush + heat),
            value * (1 - 0.766 * blush),
            value * (1 - 0.57 * blush + 0.124 * trough),
          );
        }
      }
      mesh.setIndex(idx);
      mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      mesh.computeVertexNormals();
      const mold = { mesh, tints: street ? new Float32Array(tints) : tints, n, m };
      cast(mold, form, skin);
      if (street) molds[i] = mold;
      else mesh.dispose();
    }
    const depth = (x, y, n, c) =>
      at ? at(x, y, n, c) : shape(x, y, width(y), sqrt(max(0, 1 - (x / width(y)) ** 2)));
    return { skin, width, depth, center, eyes, bridge, age, smile, nose, cleft, tilt };
  }
  // The upper lid is broader at the nose. The lower one is pulled up
  // towards the temple, with a short, warm shadow at the tear duct.
  function glance(i, d, m, f, p, parts) {
    const [skin, hair, , , , , iris] = p;
    const { depth, eyes, age, center } = m;
    const half = heads[i][4] * 0.946;
    const tilt = m.tilt;
    const size =
      [0.00672, 0.00736, 0.00657, 0.00691, 0.00642, 0.00786][i] * (1 + (i === 3 ? 0.061 : 0.022) * d);
    const lower = size * (0.651 - 0.031 * age);
    const middle = eyes + 0.0006 + 0.00069 * d;
    const rest = eyes - 0.0017;
    const globe = (u, v) => {
      const r = 2 * u - 1,
        a = max(0, 1 - r * r);
      const x = d * (center + half * r);
      const wet = hump(r, -0.792, 0.169);
      const y0 = middle + tilt * r - 0.00121 * wet;
      const curve = pow(a, i === 2 ? 0.929 : i === 4 ? 0.839 : 0.763);
      const low = -lower * (1 + 0.247 * r) - 0.00041 * wet;
      const high = size * (1 - 0.213 * r) - 0.00214 * wet;
      const y = y0 + curve * mix(low, high, v);
      const wheel = depth(x, y0) + 0.00038 + curve * ((i === 2 ? 0.00813 : 0.00991) - 43.3 * (y - y0) ** 2);
      return [x, y, max(depth(x, y) + 0.0004, wheel), curve];
    };
    const irisColor = new T.Color(iris);
    const white = new T.Color(0xe5d6c6).multiplyScalar(i === 1 ? 0.571 : 0.777);
    const dark = new T.Color(0x170e13),
      pupil = new T.Color(0x0a070a);
    const red = new T.Color(0x9e5237);
    // Slide only the inner samples for a glance. Keep both corners fixed
    // and avoid stretching the whites beyond the lids.
    sheet(
      parts.eyes,
      skin,
      parts.portrait ? 36 : 16,
      parts.portrait ? 12 : 4,
      (u, v, turn) => {
        const [x, y, z, a] = globe(u, v);
        const dx = x - d * (center - 0.00054),
          dy = y - middle - 0.00143;
        const radius = Math.hypot(dx, dy) / (i === 2 ? 0.0087 : i === 4 ? 0.00841 : 0.00921);
        const angle = Math.atan2(dy, dx);
        const fibres =
          0.938 + 0.157 * cos(29 * angle + 0.549 * radius) + 0.116 * sin(17 * angle - 1.376 * radius);
        const pigment = irisColor.clone().multiplyScalar(fibres * (2.79 - 1.798 * v));
        pigment.lerp(dark, 0.918 * soft((radius - 0.73) / 0.249));
        pigment.lerp(pupil, 1 - soft((radius - 0.384) / 0.106));
        pigment.lerp(white, soft((radius - 0.959) / 0.116));
        pigment.lerp(red, 0.881 * hump(u, 0.049, 0.106) + 0.212 * hump(u, 0.969, 0.091));
        pigment.multiplyScalar((0.32 + 0.651 * a) * (0.978 - 0.58 * soft((v - 0.404) / 0.652)));
        const gloss =
          0.861 * hump(dx, -0.00326, 0.00173) * hump(dy, 0.00332, 0.00163) +
          0.236 * hump(dx, 0.0046, 0.0013) * hump(dy, -0.00271, 0.00122);
        pigment.r += gloss;
        pigment.g += gloss * 0.96;
        pigment.b += gloss * 0.894;
        const offset = 0.00179 * turn * a * soft((0.516 - abs(v - 0.5)) / 0.229);
        return [x + offset, y, z - offset * (0.36 * d + 0.594 * (2 * u - 1)), pigment];
      },
      parts.portrait ? "gaze" : null,
    );
    const high = new T.Color(skin.tint),
      crease = new T.Color(0x693125);
    const lash = new T.Color(hair).multiplyScalar(0.327);
    for (const direction of sides) {
      const up = direction > 0;
      const margin = (u) => globe(u, up ? 1 : 0);
      const lid = (u, t, shut) => {
        const [x0, y0, z0, span] = margin(u);
        const line = rest + tilt * (2 * u - 1) - 0.00121 * sin(pi * u);
        const cover = shut * span;
        const y1 = mix(y0, line - 0.00074 * direction, shut);
        const edge = y0 + direction * (0.0045 + span * (up ? 0.0112 : 0.0102));
        const x = x0 + d * (u - 0.5) * 0.0058 * t;
        const y = mix(y1, edge, t);
        const skinNormal = new T.Vector3(),
          skinColor = new T.Color();
        const base = depth(x, y, skinNormal, skinColor);
        const lidZ = mix(z0, globe(u, 0.416)[2] + 0.00074, shut) + 0.00137;
        const gather = soft((t - 0.069) / 0.904);
        const fold =
          hump(t, up ? 0.39 + 0.142 * u : 0.553, up ? 0.147 : 0.166) *
          span *
          (1 - 0.661 * cover) *
          (i === 2 ? 0.582 : 1);
        const bulge = span * sin(pi * t) * (up ? 0.00232 : 0.00116);
        const z = max(
          base + span * 0.00163 * (1 - soft((t - 0.127) / 0.721)) - 0.000072,
          mix(lidZ, base - 0.00012, gather) + bulge - fold * (up ? 0.00061 : 0.00028),
        );
        const edgeFade = soft((t - 0.617) / 0.366);
        const shade =
          0.874 +
          (up ? 0.183 : 0.134) * hump(t, 0.223, 0.166) -
          (up ? 0.434 : 0.166 + age * 0.078) * fold -
          (up ? 0.43 : 0.177) * hump(t, 0, 0.116) * span;
        const col = high
          .clone()
          .lerp(crease, 0.207 + 0.229 * fold)
          .multiplyScalar(shade);
        if (!up) col.lerp(red, 0.396 * hump(t, 0.012, 0.11));
        col.lerp(skinColor, edgeFade);
        return [x, y, z, col, skinNormal, edgeFade];
      };
      sheet(f, skin, parts.portrait ? 24 : 8, parts.portrait ? 8 : 2, lid, "lid");
      sheet(
        f,
        skin,
        parts.portrait ? 24 : 8,
        parts.portrait ? 2 : 1,
        (u, t, closed) => {
          const [x, y, z, c] = lid(u, 0, closed);
          const r = pow(max(0, sin(pi * u)), 0.618);
          const w = up ? 0.000915 + 0.000931 * r : 0.00043 + 0.00032 * r;
          const ink = up ? lash.clone().multiplyScalar(0.62 + u * 0.393) : red.clone().multiplyScalar(0.741);
          ink.lerp(c, 0.612 * (1 - r));
          return [x, y + direction * w * (t - 0.369), z + 0.00118 + 0.00056 * sin(pi * t), ink];
        },
        "lid",
      );
      if (!up || !parts.portrait) continue;
      const rng = Art.random(9811 + d + i * 613);
      for (let k = 0; k < 17; k++) {
        const u = 0.154 + (k + 0.532 * rng()) * 0.048;
        const len = 0.00169 + 0.00317 * rng();
        sheet(
          f,
          skin,
          1,
          1,
          (s, t, closed) => {
            const [x, y, z] = lid(u + 0.016 * s, 0, closed);
            return [
              x + d * len * t * (0.516 + u),
              y + len * t * (0.793 - 0.857 * closed),
              z + 0.00139 + len * t,
              lash,
            ];
          },
          "lid",
        );
      }
    }
    brow(i, d, m, p, parts);
  }
  function brow(i, d, m, p, parts) {
    const [skin, hair, highlight] = p;
    const { eyes, age, depth } = m;
    const shade = new T.Color(hair).multiplyScalar(0.621);
    const softHair = new T.Color(hair),
      glint = new T.Color(highlight);
    const lift = [-0.0012, 0.0017, 0.0001, 0.0021 * d, -0.0014, 0.0017][i];
    const arch = [0.0101, 0.0139, 0.0064, 0.0083, 0.0119, 0.0127][i];
    const line = (u, v) => {
      const x = d * (0.0123 + 0.0756 * u);
      const sweep = sin(pi * (0.139 + 0.827 * u));
      const depthShift = (i === 2 ? 0.0057 : i === 4 ? -0.0038 : 0.0018) * (u - 0.51);
      const seat = eyes + 0.0198 + lift + arch * sweep + depthShift - 0.0028 * age + 0.00139 * d;
      const gap = i === 0 && d < 0 ? 0.73 * hump(u, 0.673, 0.037) : 0;
      const width =
        (0.0097 + 0.0081 * age - gap * 0.012) *
        (0.492 + 0.617 * sweep) *
        (1 - 0.593 * u) *
        (0.212 + 0.788 * soft(u / 0.116));
      const y = seat + (v - 0.46) * width;
      const z = depth(x, y) + 0.00046 + 0.00181 * sin(pi * v) * sweep;
      return [x, y, z];
    };
    const rng = Art.random(16725 + i * 57 + d);
    const eyebrow = parts.brows;
    sheet(eyebrow, skin, parts.portrait ? 22 : 8, parts.portrait ? 4 : 2, (u, v) => {
      const [x, y, z] = line(u, v);
      const shadeFactor = 0.433 + 0.521 * sin(v * pi) + 0.246 * sin(pi * u);
      return [
        x,
        y,
        z,
        shade
          .clone()
          .multiplyScalar(shadeFactor)
          .lerp(new T.Color(skin.tint), 0.56 * (1 - soft(u / 0.13))),
      ];
    });
    if (!parts.portrait) return;
    for (let j = 0; j < 49; j++) {
      const a = (j + 0.7 * rng()) * 0.0196;
      const span = 0.041 + 0.103 * rng();
      const v0 = -0.182 + 0.796 * rng();
      const range = 0.45 + 0.376 * rng();
      const color = softHair.clone().lerp(glint, 0.236 * rng() ** 3);
      const hue = 0.572 + rng() * 0.652;
      const width = 0.0051 + 0.0093 * rng();
      sheet(eyebrow, skin, 1, 2, (s, t) => {
        const u = min(1, a + span * t + (s - 0.5) * width * (1 - 0.898 * t));
        const [x, y, z] = line(u, v0 + t * range);
        return [
          x,
          y,
          z + 0.00119 + 0.00126 * sin(t * pi),
          color.clone().multiplyScalar(hue * (0.617 + 0.672 * t)),
        ];
      });
    }
  }
  // Give the jaw its own hinge. Keep the corners attached to the cheeks
  // and the teeth just behind the upper lip as the lower edge rolls down.
  const drop = 0.0069,
    opening = 0.151;
  function speak(i, m, f, p, parts) {
    const [skin] = p;
    const flesh = new T.Color(skin.tint);
    const rose = new T.Color([0x753527, 0x7c3228, 0xac5750, 0xa24b37, 0x864530, 0xa44232][i]);
    rose.lerp(flesh, 0.296);
    const { depth, smile, age } = m;
    const reach = [0.04, 0.046, 0.0397, 0.0374, 0.0431, 0.0398][i];
    const full = [0.862, 1.369, 0.986, 0.886, 0.778, 1.224][i];
    const seam = (u) => {
      const w = abs(u);
      const bow = (i === 5 ? 0.00158 : 0.00081) * hump(w, 0.292, 0.19) - 0.00058 * hump(u, 0, 0.161);
      return -0.081 + smile * w * w + bow + (i === 1 || i === 2 ? 0.00134 : 0.00068) * u;
    };
    const arc = (u) => pow(max(0, 1 - u * u), 0.839);
    const cavity = new T.Color(0x35141b);
    const tooth = new T.Color(0xbf9c79);
    sheet(
      parts.mouth,
      skin,
      parts.portrait ? 32 : 12,
      parts.portrait ? 6 : 2,
      (s, t, opened) => {
        const u = s * 2 - 1,
          w = abs(u),
          x = u * reach,
          loft = arc(u);
        const y = seam(u) + loft * (t * 0.0029 - 0.00145 - (1 - t) * opened * drop);
        const top = soft((t - 0.511) / 0.174) * (1 - soft((w - 0.318) / 0.295));
        const pigment = cavity.clone().lerp(tooth, 0.879 * top);
        pigment.multiplyScalar((0.625 + 0.288 * (1 - t)) * (1 - 0.924 * w * w) + 0.161);
        const z = depth(x, y) + 0.00031 + 0.00152 * loft;
        return [x, (y + 0.081) / (1 + opening * opened) - 0.081, z, pigment];
      },
      "voice",
    );
    for (const sign of sides) {
      const up = sign > 0;
      sheet(
        up ? f : parts.chin,
        skin,
        parts.portrait ? 32 : 12,
        parts.portrait ? 8 : 3,
        (s, t, opened) => {
          const u = s * 2 - 1,
            w = abs(u),
            x = u * reach,
            loft = arc(u);
          const bow = hump(w, i === 5 ? 0.261 : 0.296, i === 5 ? 0.189 : 0.263);
          const thick = full * loft * (up ? 0.0067 + 0.00265 * bow : 0.01052);
          const base = seam(u);
          const open = up ? 0 : opened * drop;
          const flex = open * loft * (1 - soft((t - 0.093) / 0.814));
          const y = base + sign * (0.00036 * loft + (thick + 0.00123) * t) - flex;
          const n = new T.Vector3(),
            c = new T.Color();
          const seat = depth(x, y, n, c);
          const swell = 0.00334 + sin(pi * t) * (up ? 0.00187 : 0.00243);
          const taper = 1 - soft((t - 0.237) / 0.743);
          const z = seat - 0.000102 + (0.00027 + loft * swell) * taper;
          const transfer = 1 - (1 - soft((t - 0.389) / 0.517)) * soft(loft / 0.234);
          const sheen = up ? 0.798 + 0.141 * bow : 1.06 + 0.257 * hump(t, 0.359, 0.257);
          const grain = 0.974 + 0.033 * sin(x * 2997 + 0.394 * t);
          const shade = sheen * grain * (0.543 + 0.492 * loft) * (0.638 + 0.411 * soft(t / 0.374));
          const pigment = rose.clone().multiplyScalar(shade).lerp(c, transfer);
          const soften = transfer + (1 - transfer) * (up ? 0.236 : 0.347) * (1 - age * 0.33);
          // Art.articulate applies the hinge in the same draw. Returning the
          // rest position here cancels it at the fixed mouth corners only.
          return [x, y + open, z, pigment, n, soften];
        },
        up ? null : "voice",
      );
    }
  }
  // Blend a shallow cut into the actual shading of the cheek. Sampling
  // the two banks independently keeps the mark on the face as it turns.
  function crease(f, skin, m, stroke, radius, strength, cut = false) {
    const warm = new T.Color(0x9b463a),
      light = new T.Color(0xf7c2a1);
    sheet(f, skin, cut ? 21 : 13, 4, (u, v) => {
      const [x0, y0] = stroke(u);
      const [x1, y1] = stroke(clamp(u + 0.008));
      const [x2, y2] = stroke(clamp(u - 0.008));
      const len = Math.hypot(x1 - x2, y1 - y2) || 1;
      const a = pow(sin(pi * u), 0.625);
      const off = radius * (0.141 + 0.859 * a) * (2 * v - 1);
      const x = x0 - ((y1 - y2) * off) / len,
        y = y0 + ((x1 - x2) * off) / len;
      const n = new T.Vector3(),
        c = new T.Color(),
        base = m.depth(x, y, n, c);
      const rim = hump(v, 0.303, 0.133),
        shadow = hump(v, 0.661, 0.141);
      const factor = sin(pi * v) * a * strength;
      c.lerp(warm, shadow * factor * 0.341);
      if (cut) c.lerp(light, rim * 0.61 * factor);
      c.multiplyScalar(1 + factor * (0.226 * rim - 0.612 * shadow));
      const offset = 0.000081 + sin(pi * v) * (0.000216 + a * (cut ? 0.000449 : 0.000071) * rim);
      return [x, y, base + offset, c, n, 0.763 + 0.237 * (1 - factor)];
    });
  }
  function complexionMarks(f, i, d, m, skin, rng) {
    const { bridge, nose, eyes, age, depth } = m;
    // Each nostril cuts back into the alar plane, with a warm inner
    // rim and a soft occluded area towards the septum.
    const red = new T.Color(0x782d24),
      umber = new T.Color(0x2e0d11);
    sheet(f, skin, 14, 6, (s, t) => {
      const u = s * 2 - 1,
        v = t * 2 - 1;
      const x = d * nose * (0.697 + 0.318 * u);
      const span = pow(max(0, 1 - u * u), 0.663);
      const y = bridge - 0.0104 + 0.00102 * u + 0.00091 * span + 0.00247 * span * v;
      const n = new T.Vector3(),
        c = new T.Color(),
        base = depth(x, y, n, c);
      const shadow = span * sin(pi * t);
      c.lerp(red, 0.41 * shadow).lerp(umber, 0.963 * soft(shadow * 1.28));
      return [x, y, base + 0.000057 + 0.000332 * shadow, c, n, 0.916];
    });
    for (let k = 0; k < (i === 3 ? 57 : 18); k++) {
      const a = 0.023 + 0.068 * rng(),
        b = -0.019 - rng() * 0.022 + 0.007 * sin(k);
      const r = 0.00064 + 0.00136 * rng(),
        w = 0.151 + 0.344 * rng();
      sheet(f, skin, 2, 2, (u, t) => {
        const x = d * (a + r * (2 * u - 1)),
          y = b + 0.8 * r * (2 * t - 1);
        const n = new T.Vector3(),
          c = new T.Color(),
          z = depth(x, y, n, c);
        const fall = w * sin(pi * u) * sin(pi * t);
        c.multiplyScalar(1 - fall).lerp(red, fall * 0.238);
        return [x, y, z + 0.000091 + fall * 0.000137, c, n, 1];
      });
    }
    if (i === 0 || i === 3 || i === 4) {
      // Short crow's feet out of the outer canthus, never the temple.
      for (let k = 0; k < 3; k++) {
        const l = 0.0162 + 0.0041 * sin(k * 0.7 + i);
        crease(
          f,
          skin,
          m,
          (t) => [
            d * (0.0695 + l * t + 0.0028 * k),
            eyes - 0.0017 - 0.0029 * k + t * (0.0087 - k * 0.0056) - 0.0013 * sin(pi * t + 0.12 * d),
          ],
          0.00146,
          0.084 + 0.454 * age,
        );
      }
      for (let k = 0; k < 2; k++)
        crease(
          f,
          skin,
          m,
          (t) => [
            d * (0.0038 + 0.0587 * t),
            0.054 + 0.008 * k + 0.0029 * sin(4 * t + d) + 0.00043 * sin(19 * t + i),
          ],
          0.00195,
          0.451 * age,
        );
    }
    // A dusting on the baker's cheek, and the weathering from the
    // captain's night shifts or a lifetime of squinting over a needle.
    if (i === 1 && d < 0) {
      const flour = new T.Color(0xf5d9ba);
      for (let k = 0; k < 31; k++) {
        const u = rng(),
          r = 0.00063 + 0.00178 * rng() ** 2;
        const a = d * (0.069 + 0.021 * rng()),
          b = -0.039 - 0.023 * u + 0.014 * rng();
        const w = 0.097 + 0.548 * rng() ** 2;
        sheet(f, skin, 2, 2, (u, v) => {
          const x = a + (2 * u - 1) * r,
            y = b + (2 * v - 1) * r;
          const n = new T.Vector3(),
            c = new T.Color(),
            z = depth(x, y, n, c);
          return [x, y, z + 0.00022, c.lerp(flour, w * sin(pi * u) * sin(pi * v)), n, 1];
        });
      }
    }
    if (i === 0 || i === 4 || i === 3) {
      for (let k = 0; k < (i === 4 ? 2 : 1); k++)
        crease(
          f,
          skin,
          m,
          (t) => [
            d * (0.0241 + 0.048 * t + 0.0034 * k),
            m.eyes - 0.0091 - 0.00817 * sin(pi * t) - 0.0035 * t - 0.0042 * k,
          ],
          0.00221,
          0.578 * age,
        );
      crease(
        f,
        skin,
        m,
        (t) => [d * (0.0083 + 0.0045 * t + 0.00131 * sin(8.6 * t + 1.13 * d)), 0.028 + 0.038 * t],
        0.00268,
        0.68 * age,
      );
    }
    if (i === 4 && d > 0)
      for (let k = 0; k < 3; k++)
        crease(
          f,
          skin,
          m,
          (t) => [
            -0.061 + 0.126 * t,
            0.063 +
              k * 0.0091 +
              0.0033 * sin(4.6 * t + k * 0.5) -
              0.0021 * sin(8.3 * t + k * 0.58) +
              0.00099 * cos(23.9 * t),
          ],
          0.0026,
          0.749 - k * 0.079,
        );
    if (i === 0 || i === 4 || i === 1) {
      crease(
        f,
        skin,
        m,
        (t) => {
          const y = m.bridge - 0.004 - (i === 4 ? 0.061 : 0.048) * t;
          return [d * (m.cleft(y) + 0.0057 * sin(pi * t)), y];
        },
        0.00274,
        0.721 * (i === 1 ? 0.647 : age),
      );
      if (i !== 0)
        crease(
          f,
          skin,
          m,
          (t) => [d * (0.045 + 0.0071 * sin(2.71 * t) + 0.0022 * t), -0.076 - 0.027 * t],
          0.00219,
          0.592 * age,
        );
    }
    // Healed scars distinguish the watch captain and the gunner.
    if ((i === 0 && d < 0) || (i === 3 && d > 0)) {
      const high = i === 0 ? 0.055 : -0.012;
      crease(
        f,
        skin,
        m,
        (t) => [
          d * ((i === 0 ? 0.084 : 0.092) - 0.031 * t + 0.0018 * sin(10 * t) + 0.00063 * sin(26 * t)),
          high - (i === 0 ? 0.041 : 0.035) * t,
        ],
        0.00314,
        0.934,
        true,
      );
    }
  }
  // Greying sideburns meet below the chin; a single scalp under the
  // wisps keeps the dark silhouette solid from either side of the street.
  function salt(f, m, p) {
    const [, hair, highlight] = p;
    const rng = Art.random(7903);
    const dark = tint(hair, 0.481),
      gloss = blend(hair, highlight, 0.748);
    const clump = (u, t) => {
      const a = (u - 0.5) * 3.02,
        s = sin(a),
        c = cos(a),
        arc = abs(s);
      const root = -0.1017 + 0.069 * arc ** 1.71 + 0.0034 * sin(16 * a) - 0.0046 * cos(11 * a);
      const tip = -0.118 - 0.066 * c ** 1.46 + 0.0042 * sin(19 * a) - 0.0024 * cos(31 * a);
      const ripples = 0.00172 * sin(49 * a + 8 * t + 0.61 * sin(t * 7)) + 0.00251 * sin(24 * a - 6 * t);
      const y = mix(root, tip, t) + 0.00086 * sin(34 * a + 6 * t);
      const x0 = m.width(root) * s * 0.974;
      const x =
        mix(x0, 0.092 * s + 0.003 * sin(12 * a), t) +
        sin(pi * t) * (0.016 * s + ripples + 0.0026 * sin(a * 17 + 8 * t));
      const w = 0.891 * soft(t / 0.267) + 0.109 * soft(t / 0.72);
      const cover = m.depth(x0, root) - 0.00012;
      const mass = 0.021 + 0.106 * c + 0.0159 * sin(pi * (0.04 + t * 0.9)) - 0.0201 * t ** 6;
      const z = mix(cover, mass + ripples, w);
      return [x, y, z];
    };
    sheet(f, Art.pelt(hair), 72, 13, (u, t) => {
      const [x, y, z] = clump(u, t);
      const c = 0.697 + 0.224 * sin(pi * t) + 0.121 * sin(157 * u - 3 * t) + 0.229 * cos(89 * u + 4 * t);
      const base = new T.Color(hair).multiplyScalar(c * (1 - 0.447 * t ** 3));
      if (t === 0) {
        const root = new T.Color();
        m.depth(x, y, null, root);
        base.lerp(root, 0.916);
      }
      return [x, y, z, base];
    });
    // Turn the underside back towards the neck so the silhouette stays
    // continuous on a low-angle inspection through the left shoulder.
    sheet(f, dark, 54, 4, (u, v) => {
      const [x, y, z] = clump(u, 1);
      return [
        x * (1 - 0.173 * v),
        y + 0.051 * v * v - 0.0043 * sin(pi * v),
        z * (1 - 0.98 * v),
        0.869 - 0.572 * v,
      ];
    });
    for (let k = 0; k < 158; k++) {
      const u0 = 0.008 + (0.984 * (k + 0.681 * rng())) / 158,
        width = 0.000431 + 0.00127 * rng() ** 2;
      const start = -0.12 + 0.317 * rng(),
        end = 0.32 + 0.741 * rng();
      const a = tau * rng(),
        drift = 0.012 - 0.024 * rng(),
        tuft = 0.00281 * rng();
      const hue = rng() ** 3;
      const color = blend(dark, gloss, hue * 0.559 + 0.081 * rng() + 0.233 * hump(u0, 0.5, 0.091));
      const line = [];
      for (let j = 0; j < 7; j++) {
        const t = j / 6;
        const u = clamp(u0 + drift * t + 0.0051 * sin(a + 6.72 * t));
        const v = mix(start, end, t);
        let [x, y, z] = clump(u, clamp(v));
        if (v < 0) {
          y -= v * 0.083;
          z = m.depth(x, y) + 0.00033;
        }
        const q = tuft * sin(pi * t);
        line.push([
          x + (u - 0.5) * q,
          y - 0.128 * max(0, v - 1),
          z + 0.00032 + q - 0.07 * max(0, v - 1),
          width * (0.382 + 0.77 * sin(pi * t)) * (1 - 0.941 * t ** 5),
        ]);
      }
      f.sweep(color, line, 3);
    }
    // A small separate patch below the lower lip follows its curve.
    sheet(f, hair, 14, 6, (u, t) => {
      const w = sin(pi * u),
        x = (u - 0.5) * (0.021 + 0.013 * t);
      const y = -0.0986 - 0.0172 * t + 0.00177 * cos(11.17 * u);
      return [x, y, m.depth(x, y) + 0.0032 * w + 0.00051 * sin(67 * u + 6 * t), 0.741 + 0.422 * sin(39 * u)];
    });
  }
  function whiskers(f, i, m, p) {
    const [, hair, highlight] = p;
    const tailor = i === 4;
    const dark = tint(hair, tailor ? 0.638 : 0.471),
      silver = blend(hair, highlight, tailor ? 0.739 : 0.177);
    const rng = Art.random(14107 + i);
    for (const d of sides) {
      const bow = (u, t) => {
        const part = soft(u / 0.34);
        const length = tailor ? 0.09 : 0.073;
        const curl = soft((u - 0.623) / 0.377);
        const split = 0.00049 + 0.00121 * (1 - t);
        const x = d * (split + length * u - 0.00162 * curl);
        const arc = sin(pi * u);
        const center =
          -0.0689 + 0.00179 * part - 0.0241 * u * u + curl * (tailor ? 0.021 : 0.0021) + 0.00171 * d * arc;
        const width = (0.0114 + 0.0173 * pow(arc, 0.788)) * (1 - 0.863 * u ** 3);
        const y = center + width * (t - 0.548) + 0.00084 * sin(16 * u + 0.41 * d);
        const rise = 0.00477 + 0.0071 * arc;
        const z = m.depth(x, y) + 0.0013 + rise * (0.71 + 0.62 * sin(pi * t)) + 0.0057 * curl;
        return [x, y, z];
      };
      sheet(f, Art.pelt(hair), 23, 7, (u, t) => {
        const [x, y, z] = bow(u, t);
        return [x, y, z, 0.46 + 0.286 * sin(pi * t) + 0.164 * t + 0.112 * sin(28 * t + 6 * u)];
      });
      for (let k = 0; k < 39; k++) {
        const begin = 0.004 + 0.641 * rng() ** 2,
          end = min(1, begin + 0.278 + 0.646 * rng());
        const amount = 0.803 * rng() + 0.112;
        const fall = 0.849 * rng() - 0.146;
        const width = 0.00061 + 0.00087 * rng();
        const color = blend(dark, silver, 0.083 * rng() + 0.813 * rng() ** 2);
        const line = [];
        for (let j = 0; j < 6; j++) {
          const a = j / 5;
          const u = mix(begin, end, a);
          const v = clamp(amount + 0.11 * sin(8 * u + k) + fall * (0.342 - a), -0.096, 1.054);
          const [x, y, z] = bow(u, v);
          line.push([
            x,
            y,
            z + 0.00107 * sin(pi * a) - 0.00023,
            width * (0.629 + 0.429 * sin(pi * a)) * (1 - 0.84 * a ** 6),
          ]);
        }
        f.sweep(color, line, 3);
      }
    }
  }
  // A small hank and the loose hairs on its lit side share control
  // points. The broad shape reads at street distance, individual strands
  // break up the silhouette when a resident turns towards the visitor.
  function locks(f, i, p, m) {
    const [, hair, shine] = p;
    const rng = Art.random(7127 + i * 137);
    const veteran = i === 0 || i === 3,
      old = i === 4;
    const long = i === 2;
    function hank(path, color, count = 1) {
      f.sweep(Art.pelt(color), path, 6);
      for (let k = 0; k < count; k++) {
        const a = tau * rng(),
          wave = 0.671 + rng() * 0.281;
        const part = k % 2 === 1 ? 0.42 : 0.89;
        const accent = rng() ** 2 * (old ? 0.409 : 0.243);
        const stroke = path.map(([x, y, z, w], j) => {
          const t = j / (path.length - 1);
          return [
            x + sin(a + 3.21 * t) * w * 0.51,
            y + 0.0031 * sin(a + 4 * t),
            z + part * w * (wave + 0.24 * sin(9 * t + a)),
            (0.00019 + w * 0.101) * (1 - 0.749 * t * t * t),
          ];
        });
        f.sweep(blend(color, shine, accent), stroke, 3);
      }
    }
    // Locks escape the nape of the beret and curl under the comb.
    // The backs of the heads remain visible on the inspection route.
    if (i >= 3 || i === 1) {
      const radius = i === 3 ? 0.116 : 0.137;
      const depth = i === 3 ? 0.091 : 0.111;
      const count = i === 3 ? 10 : 18;
      for (let k = 0; k < count; k++) {
        const angle = ((k - (count - 1) * 0.5) * 2.93) / count;
        const phase = rng() * tau;
        const path = [];
        for (let j = 0; j <= 12; j++) {
          const t = j / 12;
          const y = (i === 3 ? 0.044 : 0.097) - (0.18 + 0.039 * sin(phase)) * t;
          const curl = sin(t * 14.91 + phase);
          const span = 0.89 + 0.122 * sin(pi * t) - 0.673 * t ** 4;
          const a = angle + 0.062 * curl + 0.137 * sin(t * pi);
          const r = (0.021 + 0.008 * rng()) * (1 - t ** 6);
          path.push([
            radius * span * sin(a),
            y,
            (i === 3 ? -0.027 : -0.052) - depth * span * cos(a) + 0.0089 * curl,
            r + 0.00019,
          ]);
        }
        hank(path, old ? blend(hair, shine, 0.235 + 0.49 * rng()) : tint(hair, 0.739 + 0.628 * rng()), 1);
      }
    }
    const roots = long ? 0 : old ? 5 : veteran ? 4 : 7;
    for (const d of sides) {
      // Tied at the nape, or curling over the top of the ear.
      for (let k = 0; k < roots; k++) {
        const q = (k + 0.381 * rng()) / roots;
        const root = (old ? 0.038 : 0.02) + 0.055 * rng();
        const drop = (long ? 0.258 : old ? 0.126 : 0.14) * (0.673 + 0.58 * rng());
        const amplitude = old ? 0.018 : veteran ? 0.0067 : 0.0091,
          phase = rng() * tau;
        const path = [];
        for (let j = 0; j <= 12; j++) {
          const t = j / 12,
            wave = sin(9.73 * t + phase);
          const a = q * 1.39 + 0.45 * t;
          const x =
            d * ((0.104 + 0.029 * sin(pi * t) + wave * amplitude) * cos(a) + 0.007 * sin(11 * t + phase));
          const y = root - t * drop + 0.0057 * wave;
          const z = 0.004 - (0.107 + 0.009 * cos(8 * t + phase)) * sin(a) - 0.011 * sin(7 * t);
          const r = (old ? 0.0251 : 0.0211) * (0.811 + 0.281 * sin(pi * t)) * (1 - 0.996 * t ** 7);
          path.push([x, y, z, r]);
        }
        hank(path, tint(hair, 0.743 + 0.791 * rng()));
      }
      if (!veteran && !old) {
        // The hairline and loose strands have the same parting. The
        // roots cut back over the temple and disappear inside the cap.
        const part = i === 2 ? 0.021 : i === 5 ? -0.037 : 0.013;
        const start = i === 2 ? 0.125 : 0.099;
        if (d < 0) {
          sheet(f, Art.pelt(hair), 38, 10, (u, v) => {
            const r = u * 2 - 1;
            const edge =
              start - 0.078 * abs(r) ** 1.71 - 0.0161 * hump(r, 0.08, 0.154) + 0.0022 * sin(20 * r);
            const y = mix(edge, 0.1699, v);
            const x = r * (m.width(y) + 0.0047);
            const z =
              m.depth(x * 0.939, y) + 0.0066 + 0.00631 * sin(pi * v) + 0.0016 * cos(17 * r + v * 4.66);
            return [x, y, z, 0.87 + 0.126 * cos(47 * r + 4.811 * v) + 0.14 * sin(26 * r + 7.2 * v)];
          });
        }
        for (let k = 0; k < 6; k++) {
          const path = [];
          const root = part + 0.0137 * k * d;
          const wave = 0.00231 + 0.00367 * rng();
          const fall = (0.081 + 0.061 * rng()) * (1 + 0.13 * d);
          for (let j = 0; j <= 12; j++) {
            const t = j / 12;
            const x = mix(root, (0.115 + 0.00141 * k) * d, 1 - (1 - t) ** 1.83) + d * wave * sin(10 * t + k);
            const y = start - 0.011 + 0.0047 * k - fall * t ** 1.54 + 0.00341 * cos(11 * t + k);
            const z = m.depth(x * 0.948, y) + 0.00947 + 0.00921 * sin(pi * t) + 0.032 * t ** 5;
            path.push([x, y, z, (0.00482 + 0.00411 * sin(t * pi)) * (1 - 0.99 * t ** 5)]);
          }
          hank(path, tint(hair, 0.716 + 0.843 * rng()), 2);
        }
      }
      // Long broken waves on the navigator, wiry silver curls for the
      // tailor, short windblown locks under both war helms.
      const waves = old ? 8 : veteran ? 3 : 6;
      const sweep = old ? 1 : i === 1 ? 0.88 : i === 5 ? 0.813 : i === 2 ? 0.343 : 0.589;
      for (let k = 0; k < waves; k++) {
        const u = (k + 0.72 * rng()) / waves;
        const x0 = old ? 0.088 : veteran ? 0.077 : 0.07;
        const root = (veteran ? 0.071 : 0.096) - 0.012 * u;
        const dx = (old ? 0.138 : 0.117) - x0;
        const length = (veteran ? 0.084 : long ? 0.218 : old ? 0.124 : 0.158) * (0.762 + 0.425 * rng());
        const phase = 0.631 * d + u * 3.718;
        const shade = old ? blend(hair, shine, 0.146 + 0.593 * rng()) : tint(hair, 0.719 + 0.746 * rng());
        const path = [];
        for (let j = 0; j <= 16; j++) {
          const t = j / 16;
          const a = phase + (old ? 13.8 : long ? 7.11 : 12.57) * t;
          const wind = sin(a),
            full = sin(pi * t);
          const x = d * (x0 + 0.014 * u + dx * (1 - (1 - t) ** 2.1) + 0.012 * sweep * wind * full);
          const y = root - t * length + 0.01 * sweep * cos(a) * full;
          const z = 0.091 - 0.04 * u - 0.049 * t + 0.016 * sweep * cos(a + 0.46) * full;
          const w =
            (k === 0 ? 0.0043 : old ? 0.0094 : 0.0128) *
            (0.592 + 0.391 * full + 0.607 * u) *
            (1 - 0.994 * t ** 3);
          path.push([x, y, z, w]);
        }
        hank(path, shade, 2);
      }
      for (let k = 0; k < 7; k++) {
        const phase = tau * rng(),
          path = [];
        const high = veteran ? 0.067 : 0.083;
        const a = 0.076 + 0.013 * rng(),
          length = (veteran ? 0.074 : 0.133) * (0.677 + 0.549 * rng());
        for (let j = 0; j <= 12; j++) {
          const t = j / 12;
          const x = d * (a + 0.041 * t + 0.0081 * sin(9.31 * t + phase));
          const y = high - t * length + 0.006 * sin(13.39 * t + phase) * sweep;
          const z = m.depth(x, y) + 0.00451 + 0.023 * t;
          path.push([x, y, z, 0.00097 * (1 - 0.95 * t * t)]);
        }
        f.sweep(blend(hair, shine, 0.176 * rng()), path, 3);
      }
    }
  }
  function face(f, i, p, parts) {
    const m = sculpture(i);
    const [skin] = p;
    const close = parts.portrait;
    m.skin(f, skin, !close);
    const blush = complexion(blend(skin, 0xa44734, 0.45));
    const rng = Art.random(31176 + i * 7311);
    for (const d of sides) {
      glance(i, d, m, f, p, parts);
      if (close) complexionMarks(f, i, d, m, skin, rng);
      const ear = m.width(-0.024) * d;
      if (!close) {
        f.rock(skin, ear, -0.019, 0.002, 0.054, 0.082, 0.049, -0.234, 0, -d * 0.31);
        f.rock(blush, ear + 0.008 * d, -0.016, 0.017, 0.023, 0.051, 0.018, -0.31, 0, -d * 0.24);
      } else {
        f.orb(skin, ear, -0.019, 0.002, 0.052, 0.079, 0.047, -0.234, 0, -d * 0.31);
        f.orb(blush, ear + 0.008 * d, -0.016, 0.018, 0.023, 0.051, 0.018, -0.31, 0, -d * 0.24);
        f.orb(blush, ear + 0.001 * d, -0.052, 0.009, 0.029, 0.029, 0.033);
      }
      // Cast bronze with a pearl or a pendant.
      if (i === 1 || i === 3 || i === 5) {
        const x = ear + 0.012 * d;
        f.rock(gold, x, -0.056, 0.024, 0.012, 0.012, 0.014);
        f.hoop(gold, x, -0.079, 0.021, i === 3 ? 0.014 : 0.021, 0.0029, 0.08, d * 0.24, 0, close ? 24 : 10);
        if (i === 3) f.rock(gold, x, -0.103, 0.019, 0.014, 0.033, 0.013);
        else if (close) f.orb(pearl, x, -0.101, 0.021, 0.008, 0.01, 0.008);
        else f.rock(pearl, x, -0.101, 0.021, 0.009, 0.011, 0.009);
      }
    }
    if (close) {
      locks(f, i, p, m);
      if (i === 0) salt(f, m, p);
      if (i === 0 || i === 4) whiskers(f, i, m, p);
    }
    speak(i, m, f, p, parts);
  }
  // A gathered linen blouse, an overlap under the hood, a cravat
  // gathered at a pin and a sailor's wrap share the same hand-sewn edge.
  // The right shoulder (local +X) remains free for the seasonal badge.
  function neckline(f, i) {
    const lace = i === 1,
      herb = i === 2,
      tie = i === 4,
      sailor = i === 5;
    const linen = lace ? 0xb59a73 : herb ? 0x92866b : tie ? 0xb0987a : 0x8e826b;
    const edge = lace ? 0x885238 : herb ? 0x706247 : tie ? 0x725435 : 0x61554a;
    const tilt = lace ? 0.003 : herb ? -0.011 : tie ? 0.005 : 0.024;
    const hem = lace ? 1.269 : herb ? 1.304 : tie ? 1.318 : 1.321;
    const spot = (u, v) => {
      const a = (2 * u - 1) * 1.48;
      const s = sin(a),
        c = cos(a);
      const b = 1 - v;
      const rise = 0.054 * s * s + 0.0019 * cos(9.73 * u + 3 * v);
      const gather = lace
        ? sin(75.3 * u + 5.93 * sin(9.1 * u) + v)
        : sin(14.93 * v + 2.75 * sin(6.87 * u + 1.93 * v));
      const depth = (lace ? 0.0047 : 0.0092) * gather;
      const w = lace ? 0.148 : herb ? 0.119 : tie ? 0.15 : 0.121;
      const y =
        hem +
        (lace ? 0.077 : herb ? 0.083 : tie ? 0.073 : 0.079) * v +
        rise * (sailor ? 0.355 : 1) +
        tilt * s;
      return [
        (w + (lace ? 0.046 : herb ? 0.028 : sailor ? 0.021 : 0.044) * b + depth) * s,
        y + 0.00176 * gather,
        c *
          ((lace ? 0.143 : herb ? 0.142 : tie ? 0.139 : 0.103) +
            (lace ? 0.053 : herb ? 0.064 : sailor ? 0.022 : 0.059) * b +
            depth) +
          (lace ? 0.013 : 0.0036),
        0.965 + gather * (lace ? 0.072 : 0.112) - 0.235 * hump(v, 0.021, 0.138),
      ];
    };
    sheet(f, Art.pelt(linen), 46, 11, spot);
    // Roll the edge back into the neck, including the two sides where
    // the fabric disappears behind a shoulder in the frontal view.
    const tuck = (u, v) => {
      const a = (2 * u - 1) * 1.48;
      const [x, y, z] = spot(u, 1);
      return [
        mix(x, 0.075 * sin(a), v),
        y - 0.0181 * v + 0.0034 * sin(v * pi),
        mix(z, 0.084 * cos(a), v),
        0.734 + 0.331 * cos(v * pi),
      ];
    };
    sheet(f, tint(linen, 0.84), 32, 4, tuck);
    for (const u of [0, 1]) {
      const d = u ? 1 : -1;
      function wing(r, v) {
        const [x, y, z] = spot(u, r);
        return [mix(x, d * 0.071, v), mix(y, 1.327 + r * 0.052, v), mix(z, -0.074, v)];
      }
      for (let j = 0; j < 11; j++) {
        const a = j / 11,
          b = (j + 1) / 11;
        const q = [wing(a, 0), wing(b, 0), wing(b, 1), wing(a, 1)];
        f.face(tint(linen, 0.798), d < 0 ? q : q.reverse());
      }
      f.face(tint(linen, 0.62), [tuck(u, 0), tuck(u, 1), wing(1, 1)]);
    }
    const seam = (u, v, r, raised = 0.0016) => {
      const [x, y, z] = spot(u, v);
      return [x, y, z + raised, r];
    };
    for (const v of [0, 0.081, 0.902, 1]) {
      const path = Array.from({ length: 47 }, (_, k) =>
        seam(k / 46, v, v === 0 || v === 1 ? 0.0045 : 0.0017),
      );
      f.sweep(v === 0.081 || v === 0.902 ? edge : tint(linen, 0.96), path, 6);
    }
    if (lace) {
      for (let k = 0; k < 32; k++) {
        const u = 0.092 + 0.0255 * k;
        f.sweep(0x784531, [seam(u, 0.887, 0.0011, 0.0039), seam(u + 0.0094, 0.977, 0.0016, 0.0041)], 4);
      }
      for (const d of sides) {
        const edge = 0.5 + 0.04 * d;
        for (let k = 0; k < 4; k++) {
          const v = 0.154 + k * 0.193;
          f.sweep(
            0x855133,
            [
              seam(edge, v, 0.0017, 0.004),
              seam(0.5, v + 0.097, 0.0024, 0.007),
              seam(1 - edge, v + 0.193, 0.0018, 0.004),
            ],
            5,
          );
        }
      }
    } else if (tie) {
      // Cravat fabric spreads into the neckband at the shoulders,
      // following each fold down to the lower edge of the brooch.
      for (const d of sides) {
        const pleat = (u, v) => {
          const spread = sin(pi * v);
          const s = u - 0.5;
          const w = 0.038 + 0.041 * v + 0.027 * hump(v, 0.16, 0.149);
          const roll = sin(11.1 * u + 3.6 * v + 1.87 * sin(3.59 * v)) * spread;
          return [
            d * (0.009 + 0.061 * v ** 2.18 + s * w + 0.013 * hump(v, 0.12, 0.187)),
            1.137 + 0.207 * v + 0.019 * s,
            0.188 + 0.027 * spread - 0.025 * v ** 2 + 0.009 * roll - 0.008 * d * s,
            0.92 + 0.141 * roll - 0.186 * hump(v, 0.342, 0.106),
          ];
        };
        sheet(f, Art.pelt(linen), 14, 21, pleat);
        const fold = Array.from({ length: 22 }, (_, k) => [...pleat(0.95, k / 21).slice(0, 3), 0.0028]);
        f.sweep(tint(linen, 0.84), fold, 6);
      }
    } else if (!herb) {
      for (let k = 3; k < 28; k++) {
        f.sweep(
          0x836746,
          [seam(k / 31, 0.849, 0.0019, 0.0033), seam((k + 0.62) / 31, 0.864, 0.0019, 0.0031)],
          4,
        );
      }
    }
  }
  function tailoring(f, i) {
    if (i === 0 || i === 3) return;
    neckline(f, i);
    if (i === 1) {
      // A lace-neck blouse and a heavy apron with a hand-sewn ear of wheat.
      for (let r = 0; r < 3; r++)
        for (let j = 0; j < 28; j++) {
          const x = -0.12 + j * 0.0086;
          const y = 1.212 - 0.006 * r;
          f.beam(r === 1 ? 0xaa5738 : 0xc19663, [x, y, 0.1846], [x + 0.0045, y + 0.002, 0.185], 0.0021);
        }
      for (const d of sides) {
        // The latch sits over the riveted end of the apron strap.
        f.rod(brass, d * 0.116, 1.242, 0.192, 0.037, 0.012, 0.037, pi / 2);
        f.rod(gold, d * 0.116, 1.242, 0.199, 0.023, 0.008, 0.023, pi / 2);
        f.rod(0x652711, d * 0.116, 1.242, 0.204, 0.012, 0.005, 0.012, pi / 2);
        for (let k = 0; k < 5; k++) {
          const x = d * 0.076,
            y = 1.119 + k * 0.011;
          f.sweep(
            0xb26637,
            [
              [x, y, 0.19, 0.002],
              [x - 0.012 * d, y + 0.012, 0.19, 0.0028],
              [x - 0.013 * d, y + 0.014, 0.19, 0.0005],
            ],
            5,
          );
          f.sweep(
            0xc5843e,
            [
              [x, y + 0.006, 0.19, 0.002],
              [x + 0.012 * d, y + 0.018, 0.19, 0.0028],
              [x + 0.013 * d, y + 0.02, 0.19, 0.0005],
            ],
            5,
          );
        }
      }
      f.sweep(0xb26637, [
        [-0.076, 1.158, 0.191, 0.0008],
        [-0.076, 1.106, 0.191, 0.0015],
        [0, 1.076, 0.193, 0.0025],
        [0.076, 1.106, 0.191, 0.0015],
        [0.076, 1.158, 0.191, 0.0008],
      ]);
    }
  }

  // Software WebGL shades the portrait vertices and retains local wear on
  // cloth and armour. The grain stays attached when a speaker turns.
  function lighting(mood) {
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      uniforms: {
        sunlight: {
          value: [
            new T.Vector3(1.02, 0.83, 0.744),
            new T.Vector3(1.06, 1, 0.94),
            new T.Vector3(0.879, 0.852, 1),
          ][mood],
        },
        sky: {
          value: [
            new T.Vector3(0.365, 0.311, 0.313),
            new T.Vector3(0.326, 0.379, 0.453),
            new T.Vector3(0.222, 0.265, 0.368),
          ][mood],
        },
      },
      vertexShader: `
        uniform vec3 sunlight,sky;
        attribute float finish;
        attribute vec3 rest;
        varying vec3 tint;
        varying vec3 warp;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          vec3 light=normalize(vec3(-.59,.561,.64));
          float key=max(dot(n,light),0.);
          float bounce=max(dot(n,normalize(vec3(.752,.327,-.551))),0.);
          float edge=pow(1.-min(1.,abs(n.z)),3.);
          float lobe=max(0.,dot(n,normalize(light+vec3(0.,0.,1.))));
          float reflectance=pow(lobe,19.);
          vec3 fill=sky+vec3(.447,.541,.688)*bounce;
          vec3 warm=key*sunlight;
          tint=color*(fill+warm);
          if(finish>1.5)tint=color;
          else if(finish>.5){
            // A warm, narrow ridge on hand-worn brass. Dark steel picks
            // up the cool sky along the outer bevel instead.
            float polished=clamp((color.r-color.b)*2.23,0.,1.);
            float glint=pow(lobe,52.);
            float band=1.-smoothstep(.053,.192,abs(n.y-.119));
            vec3 alloy=mix(vec3(.618,.704,.802),vec3(.899,.731,.454),polished);
            tint=color*(fill+.962*warm+.419*reflectance+.279*band+.198*edge)
              +alloy*(.253*glint+.056*edge);
          }else if(finish< -1.5){
            float leather=step(finish,-4.5);
            float anisotropic=.38+.62*abs(n.y);
            tint=color*(fill+warm*(.952+.317*reflectance)+vec3(.26,.21,.143)*edge)
              +(.011+.023*leather)*reflectance*anisotropic+.008*edge;
          }else if(finish<-.5){
            vec3 soft=vec3(.732,.339,.216)*(.074+.237*edge);
            tint=color*(fill+warm*1.031+soft)+.024*reflectance+.008*edge;
          }
          warp=vec3(rest.xy+vec2(.49,-.43)*rest.z,finish);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying vec3 warp;
        float grain(vec2 p){
          vec3 h=fract(floor(p.xyx)*vec3(.1031,.11369,.13787));
          h+=dot(h,h.yzx+19.19);
          return fract((h.x+h.y)*h.z);
        }
        void main(){
          vec3 dye=tint;
          vec2 rate=fwidth(warp.xy);
          float span=max(rate.x,rate.y);
          float threads=1.-smoothstep(.0013,.0042,span);
          if(warp.z< -1.5){
            // Hair and leather carry the strand's own coordinates.
            float cord=sin(372.74*warp.x+2.16*sin(21.3*warp.y));
            float weave=1.-smoothstep(.004,.017,rate.x);
            float stroke=grain(warp.xy*vec2(149.,77.));
            dye*=.978+weave*(.074*cord+.162*(stroke-.49));
          }else if(warp.z<-.5){
            // Keep pores and freckles fixed on the rest skin; they fade
            // before a pixel spans multiple samples.
            vec2 p=warp.xy*mat2(.899,-.437,.437,.899);
            float pores=(grain(p*347.)-.5)*threads;
            float fleck=(grain(p*145.)-.5)*(1.-smoothstep(.0031,.0092,span));
            dye*=(1.+.112*pores)+vec3(.022,.064,.083)*fleck;
          }else if(warp.z<.5){
            float thread=sin(warp.x*928.)*sin(warp.y*1172.);
            float fold=sin(169.*warp.y+44.*warp.x+sin(73.*warp.x));
            dye*=1.+.114*thread*threads+.047*fold;
          }else if(warp.z<1.5){
            vec2 q=mat2(.853,.522,-.522,.853)*warp.xy;
            float nick=grain(q*vec2(19.,257.));
            float scar=1.-smoothstep(.027,.29,abs(fract(q.y*257.)-.5));
            float ends=1.-smoothstep(.162,.471,abs(fract(q.x*19.)-.5));
            float mark=smoothstep(.746,.909,nick)*ends*scar;
            float grind=sin(q.y*1118.7+2.74*sin(q.x*29.)+sin(q.x*137.));
            float pit=grain(q*132.)-.5;
            dye*=.962+.099*pit+threads*(.126*grind+.175*(nick-.5));
            dye+=vec3(.046,.059,.072)*mark*threads;
          }
          gl_FragColor=vec4(dye,1.);
          #include <colorspace_fragment>
        }`,
    });
  }
  // A handful of object-space depth fields in the neutral pose. This
  // shades the gap under a brim, the folds of a collar and the underside
  // of each braid without baking light or the camera into a texture.
  function occlude(person) {
    const { base, geom } = person.userData.hitSurface;
    const { position, normal, color, finish } = geom.attributes;
    const xyz = position.array,
      ns = normal.array;
    const size = 196;
    const n = position.count;
    const sum = new Float32Array(n),
      mass = new Float32Array(n);
    const key = new Int32Array(n),
      z = new Float32Array(n);
    const depth = new Float32Array(size * size);
    const ray = [
      [-0.345, 0.893, 0.28],
      [0.382, 0.847, 0.379],
      [-0.078, 0.58, 0.8],
      [0.83, 0.194, 0.526],
      [-0.83, 0.194, 0.526],
      [0.035, 0.77, -0.636],
      [-0.469, 0.652, -0.577],
      [0.453, 0.731, -0.503],
    ];
    for (const row of ray) {
      const d = new T.Vector3(...row).normalize();
      const bx = new T.Vector3(0, 1, 0).cross(d).normalize(),
        by = new T.Vector3().crossVectors(d, bx);
      depth.fill(-100);
      for (let j = 0; j < n; j++) {
        key[j] = -1;
        const i = j * 3,
          X = xyz[i],
          Y = xyz[i + 1] - 1.36,
          Z = xyz[i + 2];
        if (Y < -0.51) continue;
        const u = Math.floor(143 * (X * bx.x + Y * bx.y + Z * bx.z) + 98);
        const v = Math.floor(143 * (X * by.x + Y * by.y + Z * by.z) + 98);
        if (u <= 1 || u >= size - 2 || v <= 1 || v >= size - 2) continue;
        const k = (key[j] = u + size * v);
        const h = (z[j] = X * d.x + Y * d.y + Z * d.z);
        if (depth[k] < h) depth[k] = h;
      }
      for (let j = 0; j < n; j++) {
        const i = j * 3,
          k = key[j];
        if (k < 0) continue;
        const incidence = d.x * ns[i] + d.y * ns[i + 1] + d.z * ns[i + 2];
        if (incidence < -0.13) continue;
        const w = incidence + 0.19;
        const bias = 0.008 + 0.005 * (1 - incidence);
        let cover = 0;
        for (let ix = -1; ix <= 1; ix++)
          for (let iy = -size; iy <= size; iy += size) {
            const delta = depth[k + ix + iy] - z[j] - bias;
            if (delta > 0 && delta < 0.277) cover += min(1, delta * 94) * min(1, 1.51 - 5.42 * delta);
          }
        sum[j] += cover * w;
        mass[j] += 9 * w;
      }
    }
    for (let j = 0; j < n; j++) {
      if (finish.array[j] > 1.5 || mass[j] < 1) continue;
      const occlusion = sum[j] / (mass[j] + 2);
      const r = 1 - occlusion * (finish.array[j] < -0.5 ? 0.504 : 0.642);
      for (let c = 0; c < 3; c++) {
        const k = j * 3 + c;
        color.array[k] = base[k] *= r;
      }
    }
    color.needsUpdate = true;
  }
  function plait(f, root, hair, shine, sign) {
    const cord = new T.CatmullRomCurve3([
      new T.Vector3(...root),
      new T.Vector3(0.117 * sign, 1.486, -0.084),
      new T.Vector3(0.16 * sign, 1.432, -0.022),
      new T.Vector3(0.188 * sign, 1.406, 0.12),
      new T.Vector3(0.188 * sign, 1.323, 0.18),
      new T.Vector3(0.162 * sign, 1.224, 0.207),
      new T.Vector3(0.146 * sign, 1.116, 0.221),
      new T.Vector3(0.124 * sign, 1.058, 0.216),
    ]);
    const frame = cord.computeFrenetFrames(78, false);
    // Three strands pass alternately above and below one another.
    const P = new T.Vector3();
    let end;
    for (let q = 0; q < 3; q++) {
      const locks = [],
        strand = [],
        edge = [];
      for (let j = 0; j <= 78; j++) {
        const t = j / 78,
          r = 0.035 * (1 - 0.331 * t);
        cord.getPointAt(t, P);
        const a = 5.46 * pi * t + (q * tau) / 3;
        const x = sin(a),
          z = sin(2 * a);
        const n = frame.normals[j],
          b = frame.binormals[j];
        const point = (u, v, w) => [
          P.x + r * (u * n.x + v * b.x),
          P.y + r * (u * n.y + v * b.y),
          P.z + r * (u * n.z + v * b.z),
          w * r,
        ];
        locks.push(point(x, 0.667 * z, 0.851));
        strand.push(point(x + 0.524, 0.667 * z + 0.638, 0.104));
        edge.push(point(x - 0.318, 0.667 * z - 0.737, 0.069));
        if (j === 78) end = P.toArray();
      }
      f.sweep(tint(hair, 0.761 + 0.45 * q), locks, 9);
      f.sweep(blend(hair, shine, 0.618), strand, 5);
      f.sweep(blend(hair, shine, 0.441), edge, 5);
    }
    const [x, y, z] = end;
    f.rod(brass, x, y, z, 0.094, 0.041, 0.092);
    for (const d of sides) f.hoop(gold, x, y + 0.018 * d, z, 0.047, 0.003, pi / 2);
    for (let j = -2; j <= 2; j++) {
      f.sweep(
        j % 2 ? hair : blend(hair, shine, 0.28),
        [
          [x + 0.011 * j, y - 0.01, z, 0.014],
          [x + 0.014 * j, y - 0.053, z + 0.002 * j, 0.018],
          [x + 0.021 * j - 0.013 * sign, y - 0.101 + 0.007 * abs(j), z - 0.01 * j, 0.009],
          [x + 0.018 * j - 0.021 * sign, y - 0.127 + 0.017 * abs(j), z + 0.004 * j, 0.0005],
        ],
        6,
      );
    }
  }
  // Radially pleated garments retain their seam as the arm rises or the
  // brim tilts. The pleats are actual surface normals on the fitted cloth.
  function fabric(f, color, rows, x, y, z, rx, rz, pattern, tip, ratio = 1) {
    const n = 72;
    const geometry = new T.LatheGeometry(
      rows.map(([h, r]) => new T.Vector2(r, h)),
      n,
    );
    const vertex = geometry.attributes.position;
    const shade = [];
    for (let k = 0; k < vertex.count; k++) {
      const j = Math.floor(k / rows.length),
        q = k % rows.length,
        u = (tau * j) / n;
      const [h, r, scale] = rows[q];
      const p = q / (rows.length - 1);
      const wave = cos(pattern * u + 1.84 * p + 0.308 * sin(7 * u + 0.93 * p));
      const crinkle =
        (0.018 * wave + 0.027 * cos(pattern * 0.5 * u - 4.049 * p) + 0.009 * sin(29 * u + 3.48 * p)) * scale;
      const size = r * (1 + crinkle);
      vertex.setXYZ(k, sin(u) * size + tip * p, h + 0.0023 * wave * scale, cos(u) * size * ratio);
      shade.push(1 + min(crinkle, 0) * 4.383 + 0.019 * wave);
    }
    geometry.computeVertexNormals();
    // Share normals across the UV seam on the front.
    const norm = geometry.attributes.normal,
      off = n * rows.length;
    for (let k = 0; k < rows.length; k++) {
      const a = new T.Vector3()
        .fromBufferAttribute(norm, k)
        .add(new T.Vector3().fromBufferAttribute(norm, k + off))
        .normalize();
      norm.setXYZ(k, a.x, a.y, a.z);
      norm.setXYZ(k + off, a.x, a.y, a.z);
    }
    f.mesh(geometry, color, x, y, z, 1, 1, 1, rx, 0, rz);
    const buffer = f.start(color).c;
    const at = buffer.length - shade.length * 3;
    for (let j = 0; j < shade.length; j++) for (let k = 0; k < 3; k++) buffer[at + 3 * j + k] *= shade[j];
    geometry.dispose();
  }
  function sleeve(f, i, d, p, base) {
    const [, , , , trim, lining] = p;
    if (i === 0 || i === 3) {
      // The shoulder plates cover the upper arm. Reserve the dense
      // folds for the sleeves that can actually be seen.
      f.turn(
        base,
        0,
        0,
        0,
        [
          [-0.203, 0.078],
          [-0.182, 0.085],
          [-0.147, 0.088],
          [-0.091, 0.096],
          [0.027, 0.063],
        ],
        0.961,
        17,
        0,
        0,
        0.158 * d,
      );
      return;
    }
    fabric(
      f,
      base,
      [
        [-0.204, 0.079, 0.11],
        [-0.191, 0.085, 0.21],
        [-0.171, 0.085, 0.81],
        [-0.147, 0.098, 0.93],
        [-0.112, 0.103, 1.19],
        [-0.066, 0.105, 1.085],
        [-0.028, 0.098, 1.1],
        [0, 0.094, 0.967],
        [0.026, 0.085, 0.64],
        [0.057, 0.068, 0.53],
        [0.071, 0.042, 0.217],
        [0.078, 0.012, 0],
        [0.078, 0, 0],
      ],
      0,
      0,
      0,
      0,
      0.158 * d,
      16,
      -0.017 * d,
      0.953,
    );
    const edge = i === 1 ? 0xa04d2e : lining;
    for (const [r, h, s] of [
      [0.084, -0.18, 0.006],
      [0.101, -0.133, 0.004],
      [0.098, -0.143, 0.0019],
    ]) {
      f.hoop(edge, -d * h * 0.158, h, 0, r, s, pi / 2, 0, 0, 32);
    }
    // A small stitched pattern, offset so the facing arm shows half of
    // the motif and the silhouette follows the sleeve.
    for (let j = 0; j < 22; j++) {
      const a = (tau * j) / 22;
      const pt = (u, y, r) => [sin(u) * r - 0.158 * d * y, y, cos(u) * r * 0.954];
      f.beam(edge, pt(a, -0.152, 0.098), pt(a + 0.102, -0.166, 0.094), 0.0026);
      f.beam(trim, pt(a + 0.102, -0.166, 0.094), pt(a + 0.212, -0.15, 0.098), 0.0028);
    }
  }
  // Start at the forehead seam and take the same cut of cloth around the
  // nape. Folding the whole pattern keeps the rim and embroidery together.
  function hood(f, p, medic) {
    const [, , , coat, trim] = p;
    const hem = medic ? 0xa48a5f : 0x7c683d;
    const lining = tint(coat, 0.508);
    const base = new T.CatmullRomCurve3(
      [
        [0, 0.177, 0.136],
        [0.072, 0.166, 0.142],
        [0.118, 0.128, 0.123],
        [0.154, 0.052, 0.112],
        [0.161, -0.035, 0.102],
        [0.151, -0.108, 0.116],
        [0.154, -0.176, 0.084],
        [0.164, -0.25, 0.071],
      ].map((v) => new T.Vector3(...v)),
    );
    const steps = 34,
      rows = 17;
    for (const d of sides) {
      function fold(u, v) {
        const { x, y, z } = base.getPoint(u);
        const angle = v * pi * 0.5,
          tail = sin(angle),
          side = cos(angle);
        const crest = sin(u * 32.4 - v * 3.5 + 1.43 * sin(u * 8.9 + v * 5.6));
        const roll = sin(u * 21.7 - v * 4.7 + sin(v * 6.4)) + 0.419 * crest;
        const bias = hump(u, 0.83, 0.24);
        const rise = hump(u, 0.24, 0.392);
        const pressure = 1 + 0.062 * sin(v * pi) + (0.027 + 0.028 * bias) * roll + 0.009 * crest * d;
        return [
          d * x * sqrt(1 - tail ** 4) * pressure,
          y * (1 - 0.033 * v) +
            0.053 * sin(v * pi) * rise -
            0.084 * tail ** 3 * rise -
            0.019 * tail * u +
            0.0063 * roll * rise,
          z * side -
            (0.202 + 0.028 * rise) * tail +
            0.0083 * roll -
            (0.0091 * cos(9.43 * u + v) * bias * d * side * x) / 0.159,
          0.921 + 0.091 * roll + 0.083 * crest - 0.206 * hump(v, 0.099, 0.043),
        ];
      }
      const mesh = new T.BufferGeometry(),
        xyz = [],
        uv = [],
        rgb = [],
        faces = [];
      for (let j = 0; j <= steps; j++)
        for (let k = 0; k <= rows; k++) {
          const u = j / steps,
            v = k / rows;
          const [x, y, z, w] = fold(u, v);
          xyz.push(x, y, z);
          uv.push((1 - v) * 0.72, 1 - u);
          rgb.push(w);
          if (!k || !j) continue;
          const n = j * (rows + 1) + k;
          const a = n - rows - 2,
            b = n - rows - 1;
          if (d === 1) faces.push(a, n - 1, n, a, n, b);
          else faces.push(a, n, n - 1, a, b, n);
        }
      mesh.setIndex(faces);
      mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      mesh.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      mesh.computeVertexNormals();
      const cloth = Art.pelt(coat);
      f.mesh(mesh, cloth, 0, 0, 0);
      mesh.dispose();
      const color = f.parts.get(cloth.material).c;
      const first = color.length - 3 * rgb.length;
      for (let j = 0; j < rgb.length; j++) for (let h = 0; h < 3; h++) color[first + 3 * j + h] *= rgb[j];
      const bead = (u, v, r, offset = 0) => {
        const [x, y, z] = fold(u, v);
        return [
          x + d * offset * sin(pi * u * 0.61),
          y + offset * cos(pi * u * 0.61),
          z + 0.0018 + offset * 0.189,
          r,
        ];
      };
      for (const [band, r, v] of [
        [lining, 0.0124, 0.006],
        [tint(coat, 1.24), 0.0098, 0.006],
        [medic ? 0xa38a60 : hem, 0.0026, 0.014],
        [lining, 0.0024, 0.104],
      ]) {
        const path = Array.from({ length: steps + 1 }, (_, j) =>
          bead(j / steps, v, r, r < 0.004 ? 0.011 : 0.003),
        );
        f.sweep(band, path, 7);
      }
      for (let j = 0; j < 17; j++) {
        const u = (j + 0.321) / 17;
        const color = j % 3 ? tint(hem, 0.842) : trim;
        f.sweep(
          color,
          [
            bead(u, 0.011, 0.0012, 0.0096),
            bead(u + 0.017, 0.059, 0.0016, 0.0081),
            bead(u + 0.031, 0.087, 0.0004, 0.0027),
          ],
          4,
        );
      }
    }
  }
  function headcloth(f, i, p) {
    const [, , , coat, trim, lining] = p;
    const tilt = i === 5 ? -0.139 : i === 4 ? 0.161 : 0.128;
    fabric(
      f,
      coat,
      [
        [-0.019, 0.136, 0.1],
        [-0.007, 0.146, 0.19],
        [0.007, 0.15, 0.31],
        [0.039, 0.159, 0.62],
        [0.052, 0.163, 1.164],
        [0.063, i === 4 ? 0.184 : 0.168, 0.981],
        [0.073, i === 4 ? 0.19 : 0.171, 0.961],
        [0.085, i === 4 ? 0.186 : 0.171, 1.051],
        [0.096, 0.161, 1.28],
        [0.117, 0.121, 1.33],
        [0.132, 0.072, 0.718],
        [0.142, 0, 0],
      ],
      0,
      0.085,
      -0.018,
      -0.17,
      tilt,
      16,
      i === 4 ? -0.049 : -0.022,
      1.067,
    );
    for (let k = 0; k < 5; k++) {
      const path = [];
      const band = k === 0 || k === 4;
      for (let j = 0; j <= 44; j++) {
        const u = (tau * j) / 44,
          x = 0.158 * sin(u),
          z = 0.165 * cos(u);
        path.push([
          x,
          0.088 + k * 0.007 + 0.17 * z + tilt * x + 0.002 * cos(5 * u),
          z - 0.022,
          band ? 0.0032 : 0.0053,
        ]);
      }
      f.sweep(band ? blend(coat, trim, 0.479) : tint(lining, 1.326 - 0.141 * k), path, 8);
    }
    if (i === 5) {
      // A cockle shell with a scalloped lip beside the anchor.
      const point = (u, t) => {
        const a = (u - 0.5) * 1.91;
        const fan = 0.0061 + 0.026 * t;
        const ridge = cos(14 * pi * u);
        return [
          0.061 + fan * sin(a),
          0.114 + fan * cos(a) + ridge * 0.00184 * t,
          0.151 + 0.0071 * ridge * t - 0.006 * a * t + 0.0036 * sin(pi * t),
          0.891 + 0.263 * ridge,
        ];
      };
      sheet(f, brass, 28, 6, point);
      for (let k = 0; k <= 7; k++) {
        const p = Array.from({ length: 7 }, (_, j) => [...point(k / 7, j / 6).slice(0, 3), 0.00149]);
        f.sweep(gold, p, 4);
      }
      return;
    }
    // A double-folded knot and a tapering loose end. The irregular
    // folded edge is the same one seen from the rear on the G route.
    f.orb(Art.pelt(tint(coat, 0.713)), -0.124, 0.088, -0.114, 0.11, 0.077, 0.104, 0.414, 0.562, 0.369);
    for (let side = 0; side < 2; side++) {
      const point = (u, t) => {
        const fold = sin(14.97 * u + 3.67 * t) + 0.42 * sin(26.59 * u - 5.57 * t);
        const edge = (u - 0.5) * (0.043 + 0.067 * sin(1.64 * t));
        return [
          -0.123 - 0.046 * t - 0.024 * sin(3.8 * t) + edge - 0.014 * fold + 0.021 * side,
          0.091 - (0.283 + 0.051 * side) * t - 0.031 * t * t * cos(8.7 * u) + 0.029 * edge,
          -0.122 + 0.029 * u - 0.033 * t - 0.026 * side + 0.019 * fold,
          0.928 + 0.18 * fold,
        ];
      };
      sheet(f, Art.pelt(tint(coat, side ? 0.594 : 0.894)), 16, 12, point);
      const edge = Array.from({ length: 17 }, (_, j) => [...point(j / 16, 0.969).slice(0, 3), 0.00187]);
      f.sweep(tint(coat, 1.26), edge, 4);
    }
  }
  // Portrait additions share the town rig's attachment points.
  return {
    face,
    tailoring,
    sculpture,
    lighting,
    occlude,
    plait,
    sleeve,
    headcloth,
    hood,
    fabric,
    expressions,
    slit,
    crewBlink,
  };
})();
