"use strict";
// The reef wyrm. Each moving joint owns a baked assembly. The wing fingers and
// skin share the same spline, including the displacement during the downstroke.
Art.drake = (() => {
  const { T, Form, pi, tau, alloy, lit } = Art;
  const blue = alloy(0x204369),
    black = alloy(0x17283d),
    brass = alloy(0xb37a31),
    pearl = alloy(0xffde99),
    gold = alloy(0xe4ae59),
    teal = alloy(0x388789),
    keel = alloy(0x9b845b),
    foam = lit(0x75ffe9),
    pupil = lit(0xfff8b4);
  const sides = [-1, 1];
  const { steer, spring, rebound } = Art.animalMotion;
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const vec = (a) => new T.Vector3(...a);
  const curve = (p) => new T.CatmullRomCurve3(p.map(vec));
  const attach = (parent, obj, x = 0, y = 0, z = 0) => {
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };
  // A single atlas, with separate response to grazing light on the scales and
  // the thin patagium. Never sample a neighbour across the edges of the atlas.
  function hide(web) {
    const mat = new T.MeshPhongMaterial({
      vertexColors: true,
      map: Art.maps[3],
      side: T.DoubleSide,
      shininess: web ? 20 : 54,
      specular: web ? 0x193331 : 0x4a788f,
    });
    mat.customProgramCacheKey = () => (web ? "reef-wing" : "reef-hide");
    mat.onBeforeCompile = (s) => {
      const map = web
        ? `
        vec3 veins=texture2D(map,vec2(.508)+vec2(.484)*vMapUv).rgb;
        float edge=pow(abs(vMapUv.x-.5)*2.,2.5);
        float distal=smoothstep(.71,1.,vMapUv.y);
        diffuseColor.rgb*=(veins*vec3(.73,.9,1.03)+vec3(.004,.024,.046))*(1.-.56*edge-.17*distal);
        diffuseColor.rgb+=vec3(.05,.25,.15)*(1.-edge)*pow(vMapUv.y,1.28);
      `
        : `
        vec3 scales=texture2D(map,vec2(.008,.508)+vMapUv*.484).rgb;
        diffuseColor.rgb*=scales*1.28+vec3(.012,.028,.058);
      `;
      const edge = web
        ? `
        outgoingLight+=diffuseColor.rgb*.47+vec3(.017,.043,.023)*vMapUv.y;
      `
        : `
        float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.7);
        outgoingLight+=diffuseColor.rgb*vec3(.19,.52,.71)+vec3(.017,.19,.24)*grazing;
      `;
      s.fragmentShader = s.fragmentShader
        .replace("#include <map_fragment>", map)
        .replace("#include <opaque_fragment>", edge + "\n#include <opaque_fragment>");
    };
    return { material: mat, tint: 0xffffff };
  }
  function surface(f, paint, width, height, sample) {
    const geo = new T.BufferGeometry(),
      pos = [],
      uv = [],
      index = [];
    for (let j = 0; j <= height; j++)
      for (let i = 0; i <= width; i++) {
        const a = i / width,
          b = j / height,
          k = j * (width + 1) + i;
        const p = sample(a, b);
        pos.push(p.x, p.y, p.z);
        uv.push(a, b);
        if (j && i) index.push(k - width - 2, k - width - 1, k, k - width - 2, k, k - 1);
      }
    geo.setIndex(index);
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    f.mesh(geo, paint, 0, 0, 0);
    geo.dispose();
  }
  // Sections run tail to snout in the sagittal plane. The seam stays under the belly.
  function body(f, paint, path, density = 1) {
    const centers = curve(path.map(([y, z]) => [0, y, z]));
    const radii = curve(path.map(([, , w, h]) => [w, h, 0]));
    const left = new T.Vector3(1, 0, 0);
    surface(f, paint, 16 * density, (path.length - 1) * 2 * density, (u, t) => {
      const p = centers.getPoint(t),
        up = centers.getTangent(t).cross(left),
        r = radii.getPoint(t);
      return p.addScaledVector(left, Math.sin(u * tau) * r.x).addScaledVector(up, -Math.cos(u * tau) * r.y);
    });
  }
  const smallSphere = new T.SphereGeometry(0.5, 7, 4);
  class FlightForm extends Form {
    orb(paint, x, y, z, w, h, d, rx, ry, rz) {
      this.mesh(smallSphere, paint, x, y, z, w, h, d, rx, ry, rz);
    }
    sweep(paint, path, sides = 7) {
      // Even when the stream is only a pixel wide, keep the complete profile
      // of every joint, hook and horn. Reduce rings around the bone instead.
      const r = path[0][3];
      super.sweep(paint, path, Math.min(sides, r < 0.053 ? 3 : r < 0.116 ? 4 : r < 0.194 ? 5 : 7));
    }
  }
  const assembly = (scale) => (scale.low ? new FlightForm() : new Form());
  // Convex, overlapping scutes. Each row tapers into the following row.
  function plate(f, paint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const g = f instanceof FlightForm ? new T.SphereGeometry(0.5, 6, 4) : new T.SphereGeometry(0.5, 10, 7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        k = p.getZ(i);
      const bulge = 1 - 0.59 * k - 0.71 * k * k;
      p.setXYZ(i, a * bulge, b * bulge * 0.8 + 0.161 * k - 0.39 * a * a, k + 0.97 * Math.max(0, k) ** 3);
    }
    g.computeVertexNormals();
    f.mesh(g, paint, x, y, z, w, h, d, rx, ry, rz);
    g.dispose();
  }
  function barb(f, p, d, r, metal = gold) {
    const v = vec(p);
    const a = (n, h, k) => [v.x + d[0] * n, v.y + d[1] * n + h * r, v.z + d[2] * n, k * r];
    f.sweep(black, [a(-0.1, 0, 0.92), a(0.17, 0.12, 1.04), a(0.33, 0.22, 0.68)], 8);
    f.sweep(metal, [a(0.16, 0.1, 0.94), a(0.39, 0.28, 0.69), a(0.69, 0.26, 0.38), a(1, 0, 0.007)], 8);
  }
  function horn(f, s, base, d, r) {
    const a = (t, k) => [
      s * (base[0] + d[0] * (t + 0.13 * Math.sin(t * tau))),
      base[1] + d[1] * (0.75 * t + 0.25 * t * t) + 0.09 * Math.sin(pi * t * 2),
      base[2] + d[2] * t,
      k * r,
    ];
    f.sweep(
      brass,
      [
        a(-0.06, 1),
        a(0.08, 1.05),
        a(0.19, 0.83),
        a(0.38, 0.7),
        a(0.6, 0.48),
        a(0.74, 0.39),
        a(0.91, 0.2),
        a(1, 0.01),
      ],
      10,
    );
    for (let j = 0; j < 5; j++) {
      const t = 0.16 * j,
        k = 1 - t;
      f.sweep(
        j === 0 ? blue : j === 2 ? gold : pearl,
        [a(t, k * 1.08), a(t + 0.037, k * 1.11), a(t + 0.077, k * 0.94)],
        10,
      );
    }
    f.sweep(pearl, [a(0.75, 0.39), a(0.89, 0.22), a(1, 0)], 8);
  }
  function wing(s, scale, web, density) {
    const f = assembly(scale);
    // shoulder to elbow to carpus, then a fan of five articulated digits
    const wrist = [s * 2.34, 2.15, 0.58];
    const elbow = [s * 1.13, 0.69, -1.03];
    const anchor = [s * 0.02, -0.35, -2.14];
    f.sweep(
      scale,
      [
        [0, 0, 0, 0.37],
        [s * 0.67, 0.45, -0.71, 0.351],
        [...elbow, 0.27],
        [s * 1.6, 1.16, -0.67, 0.209],
        [...wrist, 0.158],
      ],
      12,
    );
    const fingers = [
      [
        [3.62, 2.64, 0.74],
        [4.79, 2.37, 0.63],
        [5.83, 1.05, 0.21],
      ],
      [
        [3.89, 1.9, -0.14],
        [4.91, 1.37, -0.75],
        [5.47, 0.47, -1.93],
      ],
      [
        [3.23, 1.61, -0.72],
        [3.98, 0.74, -2.21],
        [4.26, 0.1, -3.55],
      ],
      [
        [2.53, 1.2, -1.06],
        [2.53, 0.47, -2.77],
        [2.32, -0.27, -4.31],
      ],
      [
        [1.54, 0.94, -0.91],
        [0.7, 0.18, -1.67],
        [0.02, -0.35, -2.14],
      ],
    ].map((ps) => curve([wrist, ...ps.map(([x, y, z]) => [s * x, y, z])]));
    const rim = (sp, t) => sp.getPoint(t);
    for (let i = 0; i < fingers.length - 1; i++) {
      const panel = (u, t) => {
        const pt = rim(fingers[i], t).lerp(rim(fingers[i + 1], t), u);
        const bow = Math.sin(u * pi);
        pt.y += bow * (-0.15 * Math.sin(t * pi) + 0.16 * t * t * t);
        pt.lerp(vec(wrist), bow * (i === 3 ? 0.22 : 0.126) * Math.pow(t, 4));
        return pt;
      };
      surface(f, web, 8 * density, 10 * density, panel);
      for (const [t, r, color] of [
        [1, 0.031, blue],
        [0.963, 0.012, gold],
        [0.89, 0.014, teal],
      ]) {
        const contour = [];
        for (let a = 0; a <= 12; a++) contour.push([...panel(a / 12, t).toArray(), r]);
        f.sweep(color, contour, 5);
      }
      // Dark crescents along the rim are cut into the same curved panels.
      for (let j = 0; j < 3; j++) {
        const u = 0.26 + 0.24 * j;
        const p = panel(u, 0.928);
        plate(f, j === 1 ? gold : black, p.x, p.y, p.z, 0.086, 0.066, 0.1);
      }
    }
    // Small inner web closing the space at the root of the wing.
    surface(f, web, 6, 8, (u, t) => rim(fingers[4], t).lerp(vec(elbow).lerp(vec(anchor), t), u));
    for (let j = 0; j < fingers.length; j++) {
      const sp = fingers[j],
        outer = j === 0;
      const line = (t, r, h = 0) => {
        const p = sp.getPoint(t);
        return [p.x, p.y + h, p.z, r];
      };
      const count = 12 * density;
      for (let i = 0; i <= 1; i++) {
        const path = [];
        for (let k = 0; k <= count; k++) {
          const t = k / count,
            r = (outer ? 0.175 : 0.096) * (1 - 0.84 * t);
          path.push(line(t, r * (i ? 0.28 : 1), i ? r * 0.89 : 0));
        }
        f.sweep(i ? (outer ? gold : teal) : black, path, i ? 5 : 9);
      }
      for (const t of [0.29, 0.63, 0.89]) {
        const r = (outer ? 0.177 : 0.098) * (1 - 0.84 * t);
        f.sweep(
          outer ? gold : brass,
          [line(t - 0.02, r), line(t - 0.006, r * 1.37), line(t + 0.023, r * 1.08)],
          8,
        );
      }
      const p = sp.getPoint(1),
        d = sp.getTangent(1);
      if (j !== 4)
        barb(f, p.toArray(), d.multiplyScalar(outer ? 0.62 : 0.4).toArray(), outer ? 0.066 : 0.05, pearl);
      if (!outer) continue;
      for (let k = 0; k < 6; k++) {
        const t = 0.11 + 0.114 * k,
          p = sp.getPoint(t);
        barb(
          f,
          p.toArray(),
          [s * (0.24 + 0.016 * k), 0.45 - k * 0.044, -0.06],
          0.121 - k * 0.011,
          k % 3 ? blue : gold,
        );
      }
    }
    f.orb(blue, ...elbow, 0.62, 0.63, 0.54);
    f.orb(black, ...wrist, 0.57, 0.56, 0.53);
    for (let j = 0; j < 3; j++) {
      barb(
        f,
        [wrist[0] + s * (0.1 * j - 0.16), wrist[1] + 0.08, wrist[2] + 0.07],
        [s * (-0.36 + j * 0.25), 0.8 - j * 0.11, 0.48 - j * 0.16],
        0.148,
        j === 0 ? pearl : gold,
      );
    }
    for (let j = 0; j < 6; j++) {
      const t = j / 6,
        p = vec(elbow).lerp(vec(wrist), t),
        r = 0.28 - t * 0.12;
      plate(f, j % 2 ? blue : teal, p.x, p.y + 0.08, p.z, r * 2.2, r * 2.6, r * 2.43, -0.63, 0, -s * 0.42);
      barb(f, [p.x, p.y + 0.16, p.z], [s * -0.19, 0.48, -0.22], 0.113, j === 0 ? gold : blue);
    }
    f.orb(gold, wrist[0], 2.24, 0.746, 0.33, 0.44, 0.218, -0.57);
    f.rock(foam, wrist[0], 2.26, 0.797, 0.25, 0.32, 0.219, -0.57);
    // A second bend beyond the wrist. Rest data is retained once, with a
    // continuous influence so the web cannot detach from the fingers.
    const group = f.bake(),
      bend = [];
    for (const mesh of group.children) {
      const geom = mesh.geometry,
        attr = geom.attributes;
      const p = attr.position.array,
        n = attr.normal.array;
      const ids = [];
      for (let i = 0; i < p.length; i += 3) if (p[i] * s > 2.34) ids.push(i);
      if (!ids.length) continue;
      geom.computeBoundingSphere();
      geom.boundingSphere.radius += 1.6;
      bend.push({ attr, ids, rest: p.slice(), restN: n.slice(), p, n });
    }
    group.userData.bend = (angle) => {
      const c = Math.cos(angle),
        a = Math.sin(angle) * s;
      for (const { attr, ids, rest, restN, p, n } of bend) {
        for (const i of ids) {
          const x = rest[i] - wrist[0],
            y = rest[i + 1] - wrist[1];
          const k = Math.min(1, x * s * 0.88);
          p[i] = rest[i] + k * ((c - 1) * x - a * y);
          p[i + 1] = rest[i + 1] + k * ((c - 1) * y + a * x);
          n[i] = restN[i] + k * ((c - 1) * restN[i] - a * restN[i + 1]);
          n[i + 1] = restN[i + 1] + k * ((c - 1) * restN[i + 1] + a * restN[i]);
        }
        attr.position.needsUpdate = attr.normal.needsUpdate = true;
      }
    };
    return group;
  }
  function skull(scale, web, density) {
    const f = assembly(scale),
      lower = assembly(scale);
    // Local origin is the occipital joint. The movable jaw has its own hinge.
    body(
      f,
      scale,
      [
        [0.11, -0.48, 0.1, 0.14],
        [0.12, -0.28, 0.39, 0.36],
        [0.1, 0.09, 0.54, 0.45],
        [0.077, 0.37, 0.478, 0.397],
        [-0.002, 0.58, 0.366, 0.281],
        [-0.052, 0.887, 0.334, 0.204],
        [-0.04, 1.131, 0.286, 0.231],
        [-0.055, 1.244, 0.141, 0.125],
        [-0.068, 1.27, 0.016, 0.009],
      ],
      density,
    );
    body(
      lower,
      blue,
      [
        [-0.02, -0.23, 0.154, 0.09],
        [-0.082, -0.048, 0.409, 0.189],
        [-0.12, 0.27, 0.383, 0.124],
        [-0.132, 0.677, 0.288, 0.093],
        [-0.07, 0.94, 0.251, 0.105],
        [-0.049, 1.074, 0.14, 0.064],
        [-0.01, 1.09, 0.017, 0.015],
      ],
      density,
    );
    f.orb(0x331724, 0, -0.207, 0.576, 0.786, 0.164, 1.21);
    lower.orb(0x491536, 0, -0.032, 0.405, 0.651, 0.091, 1.057);
    lower.sweep(0x9c4363, [
      [0, 0.027, 0.029, 0.14],
      [0, 0.015, 0.314, 0.119],
      [0, -0.013, 0.638, 0.072],
      [0, -0.004, 0.869, 0.013],
    ]);
    plate(lower, keel, 0, -0.117, 0.906, 0.5, 0.287, 0.386, -0.3);
    for (let j = 0; j < 3; j++)
      barb(
        lower,
        [(j - 1) * 0.126, -0.15, 0.89],
        [(j - 1) * 0.121, j === 1 ? -0.46 : -0.32, -0.27],
        0.093,
        j === 1 ? gold : blue,
      );
    const sparks = [];
    for (const s of sides) {
      horn(f, s, [0.326, 0.278, -0.131], [0.658, 0.788, -1.34], 0.176);
      horn(f, s, [0.427, 0.02, -0.171], [0.645, 0.158, -1.11], 0.127);
      // Triangular gill fins close into the neck behind the swept cheek plates.
      const gill = [
        [-0.06, 0.214],
        [0.47, -0.53],
        [0.21, -0.76],
        [-0.16, -0.86],
        [-0.54, -0.66],
        [-0.57, -0.31],
      ];
      for (let i = 1; i < gill.length - 1; i++) {
        const p = (j) => [s * (j ? 0.84 + j * 0.034 : 0.341), ...gill[j]];
        f.face(
          web,
          [p(0), p(i), p(i + 1)],
          [
            [0.5, 0],
            [0, 1],
            [1, 1],
          ],
        );
        f.sweep(gold, [
          [...p(0), 0.076],
          [...p(i), 0.014],
        ]);
      }
      plate(f, blue, s * 0.433, 0.066, 0.073, 0.37, 0.61, 0.755, -0.2, -s * 0.19);
      plate(f, black, s * 0.398, 0.162, 0.451, 0.262, 0.248, 0.46, -0.41, -s * 0.63, -s * 0.63);
      // Eye sockets and independent corneas, visible from above and to the side.
      f.orb(foam, s * 0.404, 0.158, 0.461, 0.198, 0.126, 0.317, -0.534, -s * 0.658, s * 0.245);
      f.orb(pupil, s * 0.437, 0.178, 0.509, 0.141, 0.075, 0.172, -0.19, -s * 0.48, s * 0.17);
      f.orb(0x071328, s * 0.463, 0.175, 0.534, 0.088, 0.107, 0.043, -0.34, -s * 0.831);
      sparks.push(f.glow(s * 0.5, 0.208, 0.59, 0x31ecff, 0.59, 0.61));
      f.sweep(
        gold,
        [
          [s * 0.184, 0.164, 0.801, 0.028],
          [s * 0.332, 0.236, 0.526, 0.085],
          [s * 0.468, 0.372, 0.22, 0.111],
          [s * 0.593, 0.445, -0.017, 0.078],
          [s * 0.712, 0.554, -0.32, 0.004],
        ],
        10,
      );
      f.sweep(
        blue,
        [
          [s * 0.262, 0.109, 0.636, 0.039],
          [s * 0.491, 0.04, 0.387, 0.061],
          [s * 0.601, 0.053, 0.07, 0.107],
          [s * 0.868, 0.136, -0.345, 0.005],
        ],
        9,
      );
      for (let j = 0; j < 3; j++) {
        const x = s * (0.422 + 0.044 * j),
          y = 0.018 - 0.092 * j,
          z = 0.293 - 0.123 * j;
        barb(f, [x, y, z], [s * (0.48 - 0.061 * j), -0.122 * j, -0.8], 0.132, j === 1 ? gold : teal);
      }
      f.orb(blue, s * 0.207, 0.048, 1.058, 0.297, 0.206, 0.371, 0.36, -s * 0.292);
      f.sweep(keel, [
        [s * 0.282, 0.074, 1.16, 0.029],
        [s * 0.216, 0.149, 1.094, 0.039],
        [s * 0.123, 0.149, 0.954, 0.011],
      ]);
      f.orb(0x08101b, s * 0.232, 0.112, 1.102, 0.122, 0.08, 0.143, 0.24, 0, -s * 0.35);
      barb(f, [s * 0.211, 0.085, 1.062], [s * 0.153, 0.22, -0.223], 0.065, brass);
      f.sweep(keel, [
        [s * 0.466, -0.149, 0.263, 0.076],
        [s * 0.36, -0.162, 0.589, 0.056],
        [s * 0.314, -0.18, 0.856, 0.038],
        [s * 0.256, -0.169, 1.113, 0.049],
        [0, -0.154, 1.201, 0.033],
      ]);
      lower.sweep(gold, [
        [s * 0.331, -0.139, 0.037, 0.055],
        [s * 0.309, -0.191, 0.391, 0.04],
        [s * 0.219, -0.139, 0.854, 0.029],
        [0, -0.099, 1.028, 0.031],
      ]);
      for (let i = 0; i < 9; i++) {
        const x = s * (0.355 - 0.016 * i),
          z = 0.372 + i * 0.096;
        const n = i === 1 ? 0.221 : i === 7 ? 0.312 : 0.125 + Math.sin(i * 4) * 0.051;
        f.sweep(
          pearl,
          [
            [x, -0.167, z, 0.056],
            [x * 0.985, -0.19 - n * 0.542, z, 0.033],
            [x * 0.927, -0.19 - n, z - 0.047, 0],
          ],
          8,
        );
        lower.sweep(
          pearl,
          [
            [x * 0.874, -0.089, z - 0.181, 0.046],
            [x * 0.928, 0.04, z - 0.137, 0.024],
            [x, 0.054 + n * 0.19, z - 0.118, 0],
          ],
          7,
        );
      }
      lower.orb(brass, s * 0.367, -0.066, 0.03, 0.178, 0.262, 0.259);
      lower.orb(foam, s * 0.439, -0.056, 0.051, 0.071, 0.112, 0.112);
    }
    for (let i = 0; i < 6; i++) {
      const z = 0.885 - i * 0.234,
        y = 0.155 + 0.351 * Math.sin(0.38 + i * 0.5);
      plate(f, i % 2 ? teal : blue, 0, y - 0.064, z, 0.271 + i * 0.021, 0.189, 0.4, -0.351);
      if (i > 1) barb(f, [0, y, z], [0, (i - 1) * 0.128, -0.36], 0.099, i === 4 ? gold : blue);
    }
    f.rock(gold, 0, 0.357, 0.519, 0.321, 0.269, 0.492, -0.523);
    f.rock(foam, 0, 0.419, 0.561, 0.164, 0.183, 0.301, -0.531);
    const head = f.bake(),
      jaw = attach(head, lower.bake(), 0, -0.179, 0.162);
    const mouth = attach(head, new T.Object3D(), 0, -0.41, 1.291);
    const fire = attach(head, Art.halo(0x48ffff, 1, 0), 0, -0.285, 0.704);
    head.userData = { jaw, mouth, fire, sparks };
    return head;
  }
  function claw(s, rear, scale) {
    const upper = assembly(scale),
      lower = assembly(scale);
    const knee = [s * 0.381, -0.589, rear ? 0.482 : -0.368];
    upper.sweep(
      scale,
      [
        [0, 0.091, 0, 0.241],
        [s * 0.14, -0.085, 0, rear ? 0.398 : 0.31],
        [s * 0.28, -0.357, knee[2] * 0.5, 0.326],
        [...knee, 0.221],
      ],
      10,
    );
    plate(upper, blue, s * 0.138, 0.087, 0, 0.63, 0.618, 0.684);
    plate(upper, teal, s * 0.309, -0.047, 0.051, 0.438, 0.485, 0.679);
    barb(upper, [s * 0.262, 0.072, -0.111], [s * 0.39, 0.39, -0.46], 0.148, brass);
    const a = rear ? -0.25 : 0.38;
    lower.orb(black, 0, 0.012, 0, 0.486, 0.566, 0.44);
    lower.sweep(
      scale,
      [
        [0, 0, 0, 0.235],
        [0, -0.182, a * 0.368, 0.211],
        [0, -0.426, a, 0.148],
        [s * 0.104, -0.554, a + 0.107, 0.192],
      ],
      10,
    );
    for (let j = 0; j < 3; j++) {
      const t = 0.146 * j;
      plate(
        lower,
        j === 0 ? gold : blue,
        s * 0.056,
        -t,
        (a * j) / 3,
        0.461 - t * 0.29,
        0.252,
        0.47 - t * 0.328,
        0.22,
      );
    }
    barb(lower, [s * 0.052, 0, -0.105], [s * 0.126, 0.019, -0.467], 0.115, pearl);
    lower.orb(blue, s * 0.043, -0.613, a + 0.12, 0.465, 0.281, 0.536);
    for (let j = -1; j < 2; j++) {
      const x = j * 0.159 + s * 0.061,
        z = a + 0.363 - 0.046 * Math.abs(j);
      lower.sweep(
        black,
        [
          [s * 0.07, -0.557, a + 0.121, 0.128],
          [x, -0.585, z - 0.116, 0.107],
          [x, -0.645, z, 0.089],
        ],
        8,
      );
      lower.sweep(
        pearl,
        [
          [x, -0.622, z - 0.061, 0.09],
          [x + j * 0.029, -0.687, z + 0.11, 0.076],
          [x + j * 0.043, -0.798, z + 0.194, 0.037],
          [x + j * 0.04, -0.883, z + 0.181, 0],
        ],
        8,
      );
    }
    const leg = upper.bake();
    leg.userData.shin = attach(leg, lower.bake(), ...knee);
    leg.userData.rear = rear;
    return leg;
  }
  function tailSpines(parent, scale, web) {
    const nodes = [];
    for (let j = 0; j < 8; j++) {
      const f = assembly(scale),
        t = j / 8,
        r = 0.433 * (1 - t) + 0.039,
        nr = r - 0.054;
      f.sweep(
        scale,
        [
          [0, 0, 0.098, r],
          [0, 0.01, -0.214, r * 0.969],
          [0, 0, -0.529, nr],
        ],
        11,
      );
      plate(f, j % 2 ? black : blue, 0, r * 0.439, -0.244, r * 1.61, r * 1.24, 0.66);
      barb(f, [0, r * 0.848, -0.133], [0, r + 0.138, -0.423], 0.088 * (1 - t) + 0.041, j % 3 ? teal : gold);
      for (const s of sides) {
        barb(f, [r * s * 0.821, 0, -0.11], [s * r * 0.822, r * 0.335, -0.462], r * 0.222, teal);
        if (j === 7) {
          f.sweep(gold, [
            [0, 0, -0.21, 0.078],
            [s * 0.45, 0.239, -0.626, 0.056],
            [s * 0.638, 0.22, -1.09, 0],
          ]);
          f.face(web, [
            [0, 0, -0.211],
            [s * 0.45, 0.233, -0.624],
            [s * 0.638, 0.226, -1.089],
            [0, 0, -0.832],
          ]);
          f.sweep(blue, [
            [0, 0, -0.3, 0.105],
            [0, 0, -0.833, 0.038],
            [0, 0, -1, 0.002],
          ]);
        }
      }
      parent = attach(parent, f.bake(), 0, j ? 0 : -0.12, j ? -0.47 : -1.89);
      nodes.push(parent);
    }
    return nodes;
  }
  // One draw on software WebGL. Lighting is evaluated in view space, and
  // both textured surfaces use the UVs carried through the joint bake.
  function combatSkin(actor, scale, web) {
    const glow = { value: new T.Vector3() };
    const shader = new T.ShaderMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      uniforms: { atlas: { value: Art.maps[3] }, glow },
      vertexShader: `
        attribute float finish;
        varying vec2 at;
        varying vec3 nView,vBase;
        varying float layer;
        void main(){
          nView=normalMatrix*normal; vBase=color; layer=finish; at=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec2 at;
        varying vec3 nView,vBase;
        varying float layer;
        uniform sampler2D atlas;
        uniform vec3 glow;
        void main(){
          vec3 n=normalize(nView);
          if(n.z<0.)n=-n;
          vec3 key=normalize(vec3(-.53,.69,.63));
          float side=max(0.,dot(n,normalize(vec3(.54,.76,-.42))));
          float rim=pow(1.-abs(n.z),2.5);
          float shine=pow(max(0.,dot(n,normalize(vec3(-.36,.39,.8)))),34.);
          vec3 env=vec3(.239,.331,.471)+max(0.,dot(key,n))*vec3(.791,.937,1.06)+vec3(.473,.94,.917)*side;
          vec3 col=vBase*env;
          if(layer>3.5){
            vec3 veins=texture2D(atlas,.508+at*.484).rgb;
            float edge=pow(abs(at.x-.5)*2.,2.5);
            col=(veins+.018)*(env+.37)*(1.-.56*edge-.17*smoothstep(.71,1.,at.y));
            col+=vec3(.04,.31,.25)*(1.-edge)*at.y+glow*.78;
          } else if(layer>2.5){
            vec3 sc=texture2D(atlas,vec2(.008,.508)+at*.484).rgb;
            col=(sc*1.18+vec3(.009,.019,.041))*(env+vec3(.13,.5,.71));
            col+=vec3(.031,.127,.234)*rim+vec3(.139,.236,.344)*shine+glow;
          }else if(layer>1.5)col=vBase;
          else if(layer>.5){
            vec3 r=reflect(vec3(0.,0.,-1.),n);
            float strip=pow(max(0.,1.-abs(r.y-.24)*1.82),3.);
            col+=vec3(.146,.15,.142)*shine+vBase*(.79*strip+.57*rim)+vec3(.032,.065,.071)*rim+glow*.2;
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }
      `,
    });
    const skin = Art.articulate(actor, false, {
      shader,
      materials: [scale.material, web.material],
      bounds: new T.Sphere(new T.Vector3(0, 3, -1), 10),
    });
    return () => {
      const s = scale.material.emissive,
        w = web.material.emissive;
      glow.value.set(s.r, w.g, w.b);
      skin();
    };
  }
  // Keep references to the low edge in each local patch. The wing skin
  // is deformed in place, so these samples follow the actual moving web
  // in both batched combat and the high-detail studio model.
  function underside(node) {
    const cells = new Map();
    for (const mesh of node.children) {
      const p = mesh.geometry?.attributes.position.array;
      if (!p) continue;
      for (let j = 0; j < p.length; j += 3) {
        const k = 256 * Math.floor(p[j] * 9) + Math.floor(p[j + 2] * 9);
        const prev = cells.get(k);
        if (!prev || p[j + 1] < prev.p[prev.j + 1]) cells.set(k, { p, j });
      }
    }
    return [...cells.values()];
  }
  // Tuck a low claw, lift the inside wing and ripple the correction
  // along the spine. Never displace the mouth or the attack origin.
  function clearance(chest, wings, legs, tail) {
    const toes = legs.map((l) => underside(l.userData.shin)),
      edge = wings.map(underside);
    const up = new T.Vector3(),
      local = new T.Vector3(),
      inverse = new T.Quaternion();
    function down(node, axis) {
      return axis.applyQuaternion(inverse.copy(node.quaternion).invert());
    }
    function lowest(points, h) {
      let low = Infinity;
      for (const { p, j } of points)
        low = Math.min(low, p[j] * local.x + p[j + 1] * local.y + p[j + 2] * local.z);
      return low + h;
    }
    const need = (h) => (h < 0.04 ? 0.11 - h : 0.07 * clamp((0.18 - h) / 0.14) ** 2);
    return () => {
      down(chest, up.set(0, 1, 0));
      const y = chest.position.y;
      for (const [i, leg] of legs.entries()) {
        const shin = leg.userData.shin;
        const hip = y + up.dot(leg.position);
        for (let j = 0; j < 2; j++) {
          const knee = hip + shin.position.dot(down(leg, local.copy(up)));
          down(shin, local);
          const shift = need(lowest(toes[i], knee));
          if (!shift) break;
          leg.rotation.z += Math.sign(leg.position.x) * Math.min(0.313, shift * 1.68);
          shin.rotation.x -= shift * (leg.userData.rear ? 0.134 : 0.486);
        }
      }
      for (const [i, wing] of wings.entries()) {
        const shoulder = y + up.dot(wing.position);
        down(wing, local.copy(up));
        wing.rotation.z += sides[i] * need(lowest(edge[i], shoulder)) * 0.316;
      }
      let h = y,
        reach = 0,
        load = 0,
        rise = 0;
      local.copy(up);
      for (const [i, link] of tail.entries()) {
        h += link.position.dot(local);
        down(link, local);
        const last = i === tail.length - 1;
        const radius = last ? 0.661 * Math.abs(local.x) : 0.48 - 0.054 * i;
        const length = last ? 1.09 : 0.53;
        const bottom = h - radius - length * Math.max(0, local.z);
        load += 1 - i * 0.09;
        rise = Math.max(rise, need(bottom) / (reach + length * load));
        reach += 0.47 * load;
      }
      for (const [i, link] of tail.entries()) link.rotation.x += rise * (1 - i * 0.09) * 1.21;
    };
  }
  return function drake(studio = false) {
    const actor = new T.Group(),
      scale = hide(false),
      web = hide(true),
      d = studio ? 2 : 1;
    scale.low = !studio && Art.software && Art.detail !== "fine";
    const f = assembly(scale),
      throat = assembly(scale);
    body(
      f,
      scale,
      [
        [-0.12, -2.17, 0.371, 0.383],
        [-0.052, -1.837, 0.584, 0.532],
        [0, -1.33, 0.73, 0.614],
        [0.089, -0.622, 0.787, 0.724],
        [0.123, -0.112, 0.877, 0.86],
        [0.144, 0.298, 0.667, 0.782],
        [0.222, 0.513, 0.39, 0.58],
        [0.223, 0.685, 0.063, 0.151],
      ],
      d,
    );
    body(
      throat,
      scale,
      [
        [-0.152, -0.291, 0.589, 0.654],
        [0.087, 0.027, 0.636, 0.697],
        [0.411, 0.282, 0.56, 0.542],
        [0.81, 0.333, 0.487, 0.51],
        [1.103, 0.498, 0.448, 0.41],
        [1.331, 0.788, 0.367, 0.389],
        [1.38, 1.13, 0.3, 0.349],
      ],
      d,
    );
    for (let j = 0; j < 9; j++) {
      const t = j / 8;
      const y = 0.976 - 0.72 * t * t,
        z = 0.09 - t * 1.946;
      plate(f, blue, 0, y - 0.107, z, 0.546 - 0.171 * t, 0.38 - 0.181 * t, 0.547);
      barb(f, [0, y - 0.11, z], [0, 0.448 + 0.216 * (1 - t), -0.541], 0.132 - 0.056 * t, j % 3 ? teal : gold);
      f.orb(j % 2 ? brass : keel, 0, -0.664 + 0.183 * t, z, 0.714 - 0.166 * t, 0.146, 0.451);
      const ny = 1.336 * t,
        nz = 0.628 + t * 0.478 - 0.146 * Math.sin(t * pi);
      plate(throat, j % 2 ? blue : teal, 0, ny - 0.257, nz - 0.083, 0.937 - 0.321 * t, 0.378, 0.46, -0.73);
      for (const s of sides)
        throat.sweep(
          j % 3 === 0 ? gold : brass,
          [
            [0, ny - 0.341, nz + 0.09, 0.041],
            [s * 0.154, ny - 0.299, nz + 0.084, 0.042],
            [s * 0.256, ny - 0.211, nz + 0.043, 0.042],
            [s * 0.374, ny - 0.156, nz - 0.135, 0.018],
          ],
          7,
        );
      throat.rock(j % 3 === 0 ? foam : keel, 0, ny - 0.301, nz + 0.063, 0.107, 0.168, 0.131, -0.245);
      for (const s of sides) {
        plate(
          throat,
          j % 2 ? teal : blue,
          s * (0.543 - 0.194 * t),
          ny,
          0.181 + t * 0.51,
          0.297,
          0.398,
          0.519,
          0.282,
        );
        if (j % 2 === 0)
          barb(
            throat,
            [s * (0.49 - 0.156 * t), ny, 0.131 + t * 0.42],
            [s * 0.227, 0.32, -0.727],
            0.099,
            j % 4 ? blue : gold,
          );
      }
    }
    for (const s of sides) {
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        const x = s * (0.659 - 0.116 * t);
        plate(f, blue, x, 0.336 - 0.223 * t, 0.042 - 1.781 * t, 0.419, 0.619, 0.66);
        barb(
          f,
          [x, 0.585 - 0.223 * t, 0.02 - 1.781 * t],
          [s * 0.249, 0.311, -0.511],
          0.113,
          j % 2 ? blue : brass,
        );
      }
    }
    const pivot = attach(actor, new T.Group());
    const chest = attach(pivot, f.bake());
    const neck = attach(chest, throat.bake(), 0, 0.282, 0.232);
    const head = attach(neck, skull(scale, web, d), 0, 1.346, 1.105);
    const wings = sides.map((s) => attach(chest, wing(s, scale, web, d), s * 0.559, 0.43, -0.239));
    const tail = tailSpines(chest, scale, web);
    const legs = sides.flatMap((s) =>
      [false, true].map((rear) =>
        attach(
          chest,
          claw(s, rear, scale),
          s * (rear ? 0.537 : 0.617),
          rear ? -0.285 : -0.19,
          rear ? -1.561 : 0.221,
        ),
      ),
    );
    const { jaw, mouth, fire, sparks } = head.userData;
    const shade = studio ? null : attach(actor, Art.shadow(7.68, 5.8, 0.93), 0, 0.04, -0.64);
    actor.userData.mouth = mouth;
    Art.plates.drake(actor, chest, neck);
    const lift = clearance(chest, wings, legs, tail);
    const skin = Art.software && !studio ? combatSkin(actor, scale, web) : null;
    const face = steer(5.72, 4.5);
    const bank = { p: 0, v: 0 },
      trail = { p: 0, v: 0 },
      pitch = { p: 0, v: 0 };
    const sting = { p: 0, v: 0 },
      yieldSide = { p: 0, v: 0 },
      press = { p: 0, v: 0 };
    const axes = [bank, trail, pitch, sting, yieldSide, press];
    let cast = null;
    actor.userData.pose = (unit, t) => {
      const dx = (unit.x ?? 0) - actor.position.x,
        dz = (unit.z ?? 0) - actor.position.z;
      actor.position.set(unit.x ?? 0, 0, unit.z ?? 0);
      actor.rotation.y = unit.angle ?? 0;
      const enraged = unit.hp < unit.max * Frost.enrageAt;
      const p = unit.intent,
        u = p ? clamp(1 - p.t / p.max) : 0,
        dive = p?.shape === "dive";
      const m = Art.motion.sample(actor, unit, 2.35);
      const recoil = clamp(1 - (unit.swing || 0) / 0.55);
      const lock = p ? smooth(u / 0.487) : 1 - smooth(recoil / 0.4);
      const turn = face(actor.rotation.y, t, lock, Math.hypot(dx, dz) > 4);
      pivot.rotation.y = turn.lag;
      const flare = clamp((unit.flash || 0) * 6);
      if (turn.reset) {
        for (const a of axes) a.p = a.v = 0;
        cast = null;
      } else if (turn.dt) {
        const { dt, spin, angle } = turn;
        const speed = (dx * Math.sin(angle) + dz * Math.cos(angle)) / dt;
        spring(bank, clamp(spin * 0.32, -1, 1), dt, 14);
        spring(trail, bank.p, dt, 8);
        spring(pitch, p ? 0 : clamp(speed / 3.78, -1, 1), dt, 11);
        spring(sting, flare, dt, 39);
        rebound(yieldSide, m.side, dt, 14.5, 10.7);
        rebound(press, m.k, dt, 18, 12);
      }
      if (p) cast = p.shape;
      else if (recoil === 1) cast = null;
      // The final half of the wind-up uses the authored jaw transform
      // exactly. Carry the high throat through launch, then fold it over
      // the chest. Starting a full recoil pose on the release tick would
      // move the nozzle several metres relative to the flame.
      const free = (1 - lock) * (1 - m.fall);
      const roll = free * (0.126 * bank.p + 0.076 * yieldSide.p);
      const lean = free * (0.078 * pitch.p + 0.046 * press.p);
      const flight = dive ? Math.sin(Math.pow(u, 1.43) * pi) * smooth((1 - u) / 0.096) : 0;
      const breath =
        cast === "fan" ? Math.sin((p ? u : 1) * pi * 0.62) * (p ? 1 : 1 - smooth(recoil / 0.57)) : 0;
      const cry = p?.shape === "ring" ? Math.min(1, u * 7) * (1 - u) : 0;
      const phase = studio ? 2.24 * t : t * 3.56;
      const hit = sting.p * free + flare * (1 - free);
      const crest = cast === "dive" ? 0.251 : 0.357;
      const attack = smooth(recoil / crest) * (1 - smooth((recoil - crest) / (1 - crest)));
      const surge = Math.max(attack + breath * (1 - attack), cry, flight * 0.6);
      const beat = Math.sin(phase);
      chest.position.set(
        roll * 0.94,
        2.16 - 0.164 * beat + flight * 3.24 - attack * 0.22,
        -0.599 + attack * 0.39,
      );
      chest.rotation.set(
        0.046 + 0.046 * Math.sin(t * 2.32) - breath * 0.21 + attack * 0.072 + flight * (u - 0.5) + lean,
        0.037 * Math.sin(t * 1.72),
        0.041 * Math.sin(t * 2.58) + hit * 0.043 - roll,
      );
      if (shade) shade.material.opacity = 0.93 - flight * 0.61;
      neck.rotation.set(
        0.105 +
          0.077 * Math.sin(t * 3.17) -
          0.34 * breath -
          0.284 * cry +
          0.404 * attack -
          0.123 * hit -
          0.56 * lean,
        0.115 * Math.cos(t * 1.724) * (1 - surge) + free * (0.186 * bank.p - 0.062 * trail.p),
        0.071 * Math.cos(t * 2.48) + roll * 0.456,
      );
      head.rotation.set(
        0.178 + 0.072 * Math.sin(t * 2.71) + 0.173 * breath - 0.381 * cry - 0.17 * attack,
        0.07 * Math.sin(t * 2.376) + free * 0.091 * bank.p,
        0.066 * Math.sin(t * 2.35) + roll * 0.274,
      );
      jaw.rotation.x = 0.138 + surge * 0.488 + 0.05 * Math.sin(t * 3.173);
      fire.material.opacity = surge * 0.91;
      fire.scale.setScalar(0.5 + surge * 2.1);
      for (const spark of sparks) spark.material.opacity = 0.59 + 0.27 * surge;
      scale.material.emissive.setRGB(
        (enraged ? 0.097 : 0) + flare * 0.226,
        0.025 * flare,
        enraged ? 0.012 : 0,
      );
      web.material.emissive.setRGB((enraged ? 0.23 : 0) + flare * 0.2, 0.074 * surge, 0.116 * surge);
      const shock = FrostLimbs.sample(unit);
      const sweep = phase - 0.182 * beat;
      wings.forEach((w, i) => {
        const s = sides[i];
        const inside = Math.max(0, s * roll);
        w.rotation.set(
          0.084 * Math.sin(sweep + 0.38) + 0.16 * flight + 0.44 * inside,
          s * (0.135 + 0.167 * Math.cos(sweep) + flight * 0.61 + 0.592 * inside),
          s *
            (Math.sin(sweep) * (studio ? 0.143 : 0.279) +
              0.24 * breath -
              0.125 * flight -
              0.226 * attack +
              0.6 * inside),
        );
        const j = shock?.arms[s < 0 ? 0 : 1];
        if (j) {
          w.rotation.x += j.pitch * 0.44;
          w.rotation.z += j.roll * 0.61;
          w.rotation.y += j.forearm;
        }
        w.userData.bend(
          Math.sin(sweep - 1.7) * (studio ? 0.227 : 0.371) -
            flight * 0.22 +
            (j ? j.tilt * s * 0.76 : 0) +
            s * (0.164 * yieldSide.p - 0.071 * trail.p),
        );
      });
      legs.forEach((leg, i) => {
        const factor = leg.userData.rear;
        const stride = Math.sin(t * 2.51 + pi * ((i % 2) + (i >= 2 ? 1 : 0)));
        leg.rotation.x = (factor ? 0.289 : -0.042) + stride * 0.157 + (factor ? 0.29 : -0.388) * surge;
        leg.rotation.z = (i < 2 ? -1 : 1) * (0.13 * flight + 0.084 * press.p) + roll * 0.42;
        leg.userData.shin.rotation.x =
          (factor ? 0.241 : -0.201) + 0.272 * stride - (factor ? 0.081 : 0.25) * flight;
      });
      tail.forEach((bone, i) => {
        const drag = bank.p + (trail.p - bank.p) * (i / 7);
        bone.rotation.x = -0.064 + 0.089 * Math.sin(t * 2.442 - i * 0.69) - 0.08 * flight;
        bone.rotation.x += 0.047 * attack * Math.sin(recoil * tau - 0.43 * i);
        bone.rotation.y = 0.245 * Math.sin(t * 1.96 - i * 0.519) + 0.047 * (i - 3);
        bone.rotation.y -= drag * 0.084 + yieldSide.p * 0.053;
      });
      head.rotation.x += m.along * 0.178 + m.collapse * 0.32;
      head.rotation.y += m.twist * 0.182;
      chest.position.y -= m.collapse * 1.52 + m.sink * 4.67;
      chest.rotation.z += m.side * -0.141 + m.fall * 0.52;
      neck.rotation.x += m.k * -0.167 + m.collapse * 0.61;
      neck.rotation.y += m.side * 0.147;
      jaw.rotation.x += m.k * 0.36 + m.fall * 0.33;
      if (shock) {
        head.rotation.z += shock.bank;
        neck.rotation.y += shock.yaw;
        head.rotation.x += shock.nod;
        jaw.rotation.x += 0.46 * Math.abs(shock.arms[0].flex + shock.arms[1].flex);
      }
      if (m.fall || m.k)
        for (let i = 0; i < 2; i++) {
          wings[i].rotation.z += sides[i] * (m.k * 0.141 - m.fall * 0.744);
          wings[i].rotation.y += sides[i] * m.fall * 0.749;
        }
      if (!m.fall) lift();
      Art.plates.pose(actor, unit);
      skin?.();
    };
    actor.userData.pose({ hp: 1, max: 1 }, 0);
    return actor;
  };
})();
