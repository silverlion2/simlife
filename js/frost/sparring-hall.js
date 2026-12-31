"use strict";
// The two sparring tables share their stonework and inlay. Only the flame
// clock, lights and shadow masks belong to the individual replay.
const FrostSparringHall = (() => {
  const { T, tau, Form, random } = Art;
  const { sin, cos, max, min, sqrt, PI } = Math;
  const radius = 8.34;
  const extent = 15.36;
  const field = 12.8;
  const span = tau / 14;
  const north = Math.atan2(1.7, 5.6);
  const position = (bay, r, y) => [r * sin(north + bay * span), y, r * cos(north + bay * span)];
  const fires = [1.5, 5.5, 8.5, 11.5];
  const ring = [0, 3, 7, 10];
  const windowsAt = [1, 2, 4, 6, 8, 9, 11, 13];

  // Coursed slate, scarfed bronze and the eight points of a harbour rose.
  // Work in metres, with the engraving and the lip of each block written
  // to the same relief map. No coplanar meshes under the fighters' feet.
  function pavement(c, n) {
    const rng = random(781371);
    const at = (r, a) => [r * cos(a), r * sin(a)];
    const paint = (points, fill, ink, width = 0.01) => {
      c.beginPath();
      for (const p of points) c.lineTo(...p);
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (ink) {
        c.strokeStyle = ink;
        c.lineWidth = width;
        c.stroke();
      }
    };
    const trim = (r, w, color, a = 0, b = tau) => {
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    };
    const bronze = c.createLinearGradient(-4, -3, 3, 4);
    for (const [t, col] of [
      [0, "#705744"],
      [0.18, "#bb9064"],
      [0.37, "#79583a"],
      [0.49, "#c4a170"],
      [0.6, "#796246"],
      [0.78, "#bd9262"],
      [1, "#74503a"],
    ])
      bronze.addColorStop(t, col);
    const ink = "#201c1a",
      brass = "#aa875c",
      light = "#d7ba80",
      low = "#594636",
      verdigris = "#407171";
    c.fillStyle = "#1e2026";
    c.fillRect(0, 0, n, n);
    c.translate(n / 2, n / 2);
    c.scale(n / extent, n / extent);
    c.rotate(-north);
    c.lineJoin = "round";
    const courses = [0, 0.44, 1.04, 1.58, 1.87, 2.5, 2.84, 3.51, 4.15, 4.95, 5.84, 6.52, 7.64, 8.62];
    for (let i = 1; i < courses.length; i++) {
      const inner = courses[i - 1],
        outer = courses[i],
        count = [0, 1, 8, 12, 24, 20, 24, 27, 32, 35, 40, 45, 49, 56][i];
      const angle = tau / count;
      const dark = i === 4 || i === 6;
      for (let j = 0; j < count; j++) {
        const a = (j + (i % 2) * 0.5) * angle;
        const tone = (dark ? 44 : 86) + (rng() - 0.46) * 17;
        c.beginPath();
        c.arc(0, 0, outer, a, a + angle);
        if (inner) c.arc(0, 0, inner, a + angle, a, true);
        c.closePath();
        c.fillStyle = `rgb(${tone},${tone + 4 + 4 * rng()},${tone + 9})`;
        c.fill();
        c.strokeStyle = "#979491";
        c.lineWidth = 0.038;
        c.stroke();
        c.strokeStyle = "#212126";
        c.lineWidth = 0.019;
        c.stroke();
        if (rng() < 0.7 && inner) {
          const gap = a + rng() * angle;
          let r = inner,
            shift = 0;
          const pts = [at(r, gap)];
          for (let h = 0; h < 11; h++) {
            r += 0.042 * rng();
            shift += 0.047 * (rng() - 0.6);
            pts.push(at(r, gap + shift / r));
          }
          paint(pts, null, "#141a2266", 0.01);
        }
      }
    }
    for (const [r, w] of [
      [0.38, 0.055],
      [0.48, 0.027],
      [1.59, 0.035],
      [1.83, 0.068],
      [2.51, 0.047],
      [2.78, 0.102],
      [2.9, 0.019],
      [4.16, 0.048],
      [5.84, 0.042],
    ]) {
      trim(r, w + 0.046, ink);
      trim(r, w + 0.018, low);
      trim(r, w, bronze);
      trim(r - w * 0.37, 0.011, light);
    }
    for (let i = 0; i < 96; i++) {
      const a = (i * tau) / 96;
      const long = i % 6 === 0;
      if (long) {
        for (const r of [1.71, 2.62]) {
          const peak = at(r + 0.12, a),
            tail = at(r - 0.1, a);
          const end = at(r, a + 0.087 / r),
            start = at(r, a - 0.087 / r);
          paint([peak, end, tail, start], low, ink, 0.03);
          paint([peak, start, tail], light);
          paint([peak, end, tail], brass);
          paint([end, peak, tail], null, ink, 0.012);
        }
      } else {
        paint([at(1.65, a - 0.031), at(1.76, a), at(1.65, a + 0.031)], null, brass, 0.017);
        const tip = i % 2 ? 2.67 : 2.69;
        paint([at(i % 2 ? 2.6 : 2.56, a), at(tip, a)], null, brass, i % 2 ? 0.016 : 0.029);
      }
      if (i % 3 === 0) {
        trim(2.784, 0.056, ink, a - 0.008, a + 0.008);
        trim(2.79, 0.026, light, a - 0.004, a + 0.004);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      const tip = at(i % 2 ? 1.22 : 1.49, a);
      const shoulder = (d) => at(0.62, a + d * 0.21);
      const inside = at(0.31, a);
      paint([inside, shoulder(1), tip, shoulder(-1)], ink, ink, 0.068);
      paint([inside, shoulder(1), tip], low, brass, 0.024);
      paint([inside, shoulder(-1), tip], bronze, light, 0.014);
      paint([at(0.57, a), at(0.64, a - 0.093), at(0.98, a)], verdigris, ink);
      const peak = at(1.52, a + PI / 8);
      for (const d of [-1, 1]) {
        const b = a + PI / 8;
        const t = [
          at(0.53, b),
          at(1.08, b + d * 0.091),
          at(1.17, b + d * 0.19),
          at(1.29, b + d * 0.21),
          peak,
        ];
        paint(t, null, low, 0.034);
        paint(t, null, brass, 0.012);
        paint([t[2], at(1.35, b + d * 0.097), at(1.23, b + d * 0.097)], low);
      }
    }
    trim(0.19, 0.34, "#243138");
    trim(0.29, 0.076, bronze);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      paint([[0, 0], at(0.22, a), at(0.085, a + 0.35)], i % 2 ? brass : light);
      paint([[0, 0], at(0.22, a), at(0.085, a - 0.35)], low);
    }
    // The inner stone is scuffed by training blades. Keep the darker
    // chips of old brass and highlight only the exposed edges.
    for (let i = 0; i < 680; i++) {
      const a = rng() * tau;
      const [x, y] = at(3.75 * sqrt(rng()), a);
      const d = rng() * PI,
        w = 0.018 + 0.25 * rng() ** 3;
      paint(
        [
          [x, y],
          [x + cos(d) * w, y + sin(d) * w],
        ],
        null,
        rng() < 0.3 ? "#fff3db4b" : "#15141555",
        0.004 + 0.014 * rng()
      );
    }
    // Dust on the outer course catches the silhouettes of the eight
    // triplets of lancets. The hardware at the centre remains in shade.
    c.save();
    c.rotate(north);
    c.globalCompositeOperation = "screen";
    const glass = c.createLinearGradient(0, 2.35, 0, 6.75);
    for (const [t, alpha] of [
      [0, 0],
      [0.14, 0.045],
      [0.3, 0.19],
      [0.53, 0.26],
      [0.83, 0.11],
      [1, 0],
    ])
      glass.addColorStop(t, "rgba(93,172,221," + alpha + ")");
    for (const i of windowsAt) {
      c.save();
      c.rotate(-north - i * span);
      c.fillStyle = glass;
      const xy = (x, z) => [x * (1.36 - z * 0.076) + 0.16 * (z - 5), z];
      for (const u of [-0.575, 0, 0.575]) {
        c.save();
        const y = u ? 3.03 : 2.61;
        c.beginPath();
        c.moveTo(...xy(u, y - 0.353));
        for (const p of [
          [u - 0.237, y],
          [u - 0.237, 6.8],
          [u + 0.237, 6.8],
          [u + 0.237, y],
        ])
          c.lineTo(...xy(...p));
        c.closePath();
        c.clip();
        c.fillRect(-2, 2.41, 4, 4.41);
        for (let k = 0; k < 5; k++) {
          const z = 2.88 + k * 0.757;
          paint([xy(u - 0.27, z), xy(u, z - 0.368), xy(u + 0.27, z), xy(u, z + 0.368)], "#678ac41f");
        }
        c.restore();
      }
      c.restore();
    }
    c.restore();
    const edge = c.createRadialGradient(0, 0, 0.65, 0, 0, 7.67);
    for (const [t, a] of [
      [0, 0.033],
      [0.25, 0.136],
      [0.48, 0.3],
      [0.72, 0.57],
      [1, 0.87],
    ])
      edge.addColorStop(t, "rgba(6,10,17," + a + ")");
    c.fillStyle = edge;
    c.fillRect(-10, -10, 20, 20);
  }

  // Project a sparse sample of each restored skin along the warm key.
  // No second pose, shadow camera or full-resolution render target. A small
  // single-channel mask follows the moving feet, shield, hem and horns.
  function shadowMask(scene, key) {
    const n = 192;
    const src = new Uint8Array(n * n),
      horizontal = new Uint8Array(n * n),
      pixels = new Uint8Array(n * n);
    const map = new T.DataTexture(pixels, n, n, T.RedFormat);
    map.minFilter = map.magFilter = T.LinearFilter;
    const dx = key.position.x / key.position.y,
      dz = key.position.z / key.position.y;
    let lo, hi;
    function stamp(draw) {
      const p = draw.geometry.attributes.position.array;
      const m = draw.matrixWorld.elements;
      const scale = n / field;
      // Combine the actor transform and projection onto y=0 once per
      // actor. The loop below samples at most 8192 vertices per skin.
      const xx = (m[0] - m[1] * dx) * scale,
        xy = (m[4] - m[5] * dx) * scale,
        xz = (m[8] - m[9] * dx) * scale;
      const zx = (m[2] - m[1] * dz) * scale,
        zy = (m[6] - m[5] * dz) * scale,
        zz = (m[10] - m[9] * dz) * scale;
      const x0 = (m[12] - m[13] * dx) * scale + n * 0.5 - 0.5,
        z0 = (m[14] - m[13] * dz) * scale + n * 0.5 - 0.5;
      const stride = 3 * max(1, Math.ceil(p.length / (8192 * 3)));
      for (let j = 0; j < p.length; j += stride) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        const a = (xx * x + xy * y + xz * z + x0) | 0,
          b = (zx * x + zy * y + zz * z + z0) | 0;
        if (a < 3 || a >= n - 4 || b < 3 || b >= n - 4) continue;
        lo = min(lo, b);
        hi = max(hi, b);
        const i = b * n + a;
        src[i] = src[i + 1] = src[i + n] = src[i + n + 1] = 255;
      }
    }
    function soften(from, to, d, start, end) {
      for (let j = start; j < end; j++)
        to[j] = (from[j - 2 * d] + 3 * from[j - d] + 4 * from[j] + 3 * from[j + d] + from[j + 2 * d]) / 12;
    }
    return {
      map,
      step() {
        src.fill(0);
        lo = n;
        hi = -1;
        for (const actor of scene.children) {
          const data = actor.userData.hitSurface;
          if (actor.visible && data) stamp(data.draw);
        }
        horizontal.fill(0);
        pixels.fill(0);
        // Only convolve touched rows and their two-texel penumbra.
        soften(src, horizontal, 1, lo * n, (hi + 2) * n);
        soften(horizontal, pixels, n, max(2, lo - 2) * n, min(n - 2, hi + 4) * n);
        map.needsUpdate = true;
      },
    };
  }

  function floor(kit, mask) {
    const { map, slab } = kit;
    map.anisotropy = Art.software ? 1 : 4;
    // In software, keep the inlay, moving reflections and shadows,
    // but omit the extra texture reads for relief and specularity.
    const economical = Art.software && Art.detail !== "fine";
    const mat = economical
      ? new T.MeshLambertMaterial({ map })
      : new T.MeshPhongMaterial({
          map,
          bumpMap: map,
          bumpScale: 0.009,
          specularMap: map,
          specular: 0x424046,
          shininess: 21,
        });
    // A glancing ray can see the blue lancets or the four braziers
    // reflected in polished slate. The light sources never multiply with
    // the number of physical windows in the room.
    // Opposite windows share an axis. Resolve the nearest source first
    // so two glossy lobes replace twelve separate powers per floor pixel.
    const lobes = (list, spread) => {
      const nearest = list
        .filter((i) => !list.includes(i - 7))
        .map((i) => {
          const [x, , z] = position(i, 1, 0);
          const dot = `dot(hit,vec2(${x.toFixed(6)},${z.toFixed(6)}))`;
          return list.includes(i + 7) ? "abs(" + dot + ")" : dot;
        })
        .reduce((a, b) => "max(" + a + "," + b + ")");
      return `pow(${nearest},${spread}.)`;
    };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.slate = { value: Art.maps[0] };
      shader.uniforms.umbra = { value: mask.map };
      shader.fragmentShader =
        "uniform sampler2D slate, umbra;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          vec2 stoneP=vec2(vMapUv.x-.5,.5-vMapUv.y)*${extent};
          vec2 grainUv=vec2(.34,.009)+abs(fract(stoneP*.083+.177)*2.-1.)*vec2(.32,.48);
          float grain=texture2D(slate,grainUv).r;
          vec2 pits=texture2D(slate,vec2(.67,.011)+abs(fract(stoneP*.224)*2.-1.)*vec2(.32,.48)).rb;
          float gilt = smoothstep(.02,.21,diffuseColor.r-diffuseColor.b);
          float pock = 1.-smoothstep(.093,.175,pits.r+grain*.11);
          diffuseColor.rgb*=clamp(.525+grain*1.76+pits.r*1.04,.49,1.53);
          diffuseColor.rgb*=mix(vec3(.67,.77,.85),vec3(.96,.83,.77),gilt);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.037,.095,.09),gilt*pock*.78);
        `
          )
          .replace(
            "#include <opaque_fragment>",
            `
          vec2 eye=normalize(stoneP-cameraPosition.xz);
          float b=dot(eye,stoneP);
          float dist=sqrt(max(0.,b*b+50.41-dot(stoneP,stoneP)))-b;
          vec2 hit=normalize(stoneP+eye*dist+vec2(pits.r-.15,grain-.17)*vec2(.57,.39));
          float fire=${lobes(fires, 145)};
          float pane=${lobes(windowsAt, 155)};
          float fresnel=1.-abs(dot(normalize(vViewPosition),normal));
          float glint=fresnel*fresnel*(.21+pits.r*2.9+grain*1.19);
          float height=dist*cameraPosition.y/max(.1,length(stoneP-cameraPosition.xz));
          float lightwell=.29+.71*smoothstep(.67,1.8,height)*(1.-smoothstep(2.4,4.1,height));
          outgoingLight+=glint*lightwell*(fire*vec3(.226,.071,.018)+pane*vec3(.046,.085,.123));
          float shade = texture2D(umbra, stoneP / ${field} + .5).r;
          outgoingLight *= vec3(1.) - vec3(.66,.56,.43) * shade;
          #include <opaque_fragment>
        `
          );
    };
    const floor = new T.Mesh(slab, mat);
    floor.rotation.x = -PI / 2;
    return floor;
  }

  const stone = (tint, scale = 1) => Art.tile(4, tint, scale);
  const metal = (tint, scale = 1) => Art.tile(5, tint, scale);
  const timber = (tint, scale = 1) => Art.tile(0, tint, scale);
  const raw = (tint, scale = 1) => Art.tile(1, tint, scale);
  const ashlar = stone(0x8293b4),
    shadow = stone(0x414967),
    iron = metal(0x62758c),
    bronze = metal(0xc39561),
    silver = metal(0xc7d3df),
    oak = timber(0x877978),
    black = raw(0x0c111b);
  const signs = [-1, 1];

  // Hand-laid stone. Each course cuts a new run of joints and brings a
  // narrow upper bevel into the window light. Only the reveal is visible.
  function coursed(f, x, y, z, width, height, rows, count) {
    const h = height / rows,
      step = width / count;
    const tint = [0x7388a5, 0x8796a9, 0x8992a1, 0x667795];
    for (let j = 0; j < rows; j++) {
      const shift = j % 2 && count > 1 ? 0.5 : 0;
      for (let k = 0; k < count + shift; k++) {
        const a = x + max(0, k - shift) * step + 0.01;
        const b = x + min(count, k + 1 - shift) * step - 0.01;
        const top = y + h * (1 + j) - 0.008,
          bot = y + h * j + 0.008;
        const d = z + 0.013 * Math.sin(25 * j + k * 13);
        const slab = stone(tint[(2 * k + 3 * j) % 4]);
        const points = [
          [a, bot, d],
          [b, bot, d],
          [b, top - 0.029, d],
          [a, top - 0.029, d],
        ];
        const cap = [points[3], points[2], [b, top, z - 0.019], [a, top, z - 0.019]];
        const uv = points.map(([x, y]) => [0.5 + x * 0.233, 0.08 + y * 0.232]);
        f.face(slab, points, uv, [0.48, 0.41, 0.95, 0.91]);
        f.face(slab, cap, uv, [0.84, 0.89, 1.34, 1.19]);
      }
    }
  }
  // The foot of the gate and the bases of the lancets share the same fittings.
  function trimPanel(f, x, y, z, w, h) {
    const strip = (dx, dy, width, height, face, mat) =>
      f.face(mat, [
        [x + dx, y + dy, z + face],
        [x + dx + width, y + dy, z + face],
        [x + dx + width, y + dy + height, z + face],
        [x + dx, y + dy + height, z + face],
      ]);
    strip(-w * 0.5, -h * 0.5, w, h, 0, iron);
    strip(-w * 0.5, -h * 0.5, w, 0.022, 0.013, bronze);
    strip(-w * 0.5, h * 0.5 - 0.022, w, 0.022, 0.013, bronze);
    for (const sign of signs)
      for (let i = 0; i < 3; i++) {
        const u = x + sign * w * (0.183 + 0.132 * i);
        f.face(
          silver,
          [
            [u - 0.024, y, z + 0.03],
            [u, y - 0.024, z + 0.03],
            [u + 0.024, y, z + 0.03],
            [u, y + 0.024, z + 0.03],
          ],
          undefined,
          [0.91, 0.32, 1, 1.4]
        );
      }
  }
  function archivolt(f, center, spring, r, width, rise, z, paint, count) {
    const arc = (i, edge, depth) => [
      center + (r + edge) * cos((i * PI) / count),
      spring + (rise + edge) * sin((i * PI) / count),
      z + depth,
    ];
    for (let i = 0; i < count; i++) {
      const a = i + 0.017,
        b = i + 0.983;
      const w = i === count >> 1 ? width * 1.19 : width;
      const block = [arc(a, 0, 0), arc(a, w, 0), arc(b, w, 0), arc(b, 0, 0)];
      const uv = block.map(([x, y]) => [0.5 + x * 0.214, 0.06 + y * 0.228]);
      f.face(paint, block, uv, [0.41, 1.09, 0.89, 0.49]);
      f.face(shadow, [block[0], block[3], arc(b, 0, -0.18), arc(a, 0, -0.18)]);
      f.face(paint, [block[3], block[2], arc(b, w, -0.029), arc(b, 0, -0.029)]);
    }
  }

  // Each bay is built in the same local frame. The viewer looks down
  // the central nave toward one of the closed ironbound oak gates.
  function portal(f) {
    f.box(shadow, 0, 1.87, -0.49, 3.85, 4.1, 0.22);
    for (const d of signs) {
      f.box(shadow, d * 1.39, 1.56, -0.12, 0.98, 3.04, 0.32);
      coursed(f, d * 1.44 - 0.45, 0.32, 0.074, 0.9, 2.74, 7, 1);
      f.box(shadow, d * 1.145, 1.28, 0.061, 0.295, 2.36, 0.35);
      f.box(ashlar, d * 1.12, 1.21, 0.2, 0.18, 2.13, 0.18);
      coursed(f, d * 1.12 - 0.104, 0.35, 0.32, 0.208, 1.51, 4, 1);
      f.box(bronze, d * 1.024, 1.21, 0.24, 0.036, 2.13, 0.063);
      f.box(iron, d * 1.13, 1.88, 0.25, 0.39, 0.11, 0.21);
      f.box(iron, d * 1.13, 0.55, 0.22, 0.4, 0.16, 0.33);
      for (let j = 0; j < 7; j++) {
        const x = (j + 0.55) / 7;
        const h = 1.76 + sqrt(1 - x * x);
        f.box(timber(0x8c7582, 0.68 + (j % 3) * 0.094), d * x, h / 2 + 0.19, -0.04, 0.135, h, 0.19);
      }
      f.box(iron, d * 0.061, 1.55, 0.083, 0.08, 2.62, 0.061);
      trimPanel(f, d * 0.527, 0.465, 0.111, 0.87, 0.157);
      for (const y of [0.68, 1.17, 1.86, 2.26]) {
        const z = 0.099;
        f.box(iron, d * 0.542, y, z, 0.79, 0.066, 0.068);
        for (let k = 0; k < 3; k++) {
          const x = d * (0.448 + k * 0.164);
          f.face(
            silver,
            [
              [x - 0.024, y, z + 0.04],
              [x, y - 0.024, z + 0.04],
              [x + 0.024, y, z + 0.04],
              [x, y + 0.024, z + 0.04],
            ],
            undefined,
            [0.74, 0.34, 0.78, 1.34]
          );
        }
        f.box(bronze, d * 0.32, y, z + 0.041, 0.083, 0.083, 0.02, 0, 0, PI / 4);
        f.box(bronze, d * 0.92, y, z + 0.031, 0.127, 0.118, 0.026, 0, 0, PI / 4);
      }
      f.box(bronze, d * 0.16, 1.51, 0.162, 0.16, 0.21, 0.088, 0, 0, PI / 4);
      f.hoop(bronze, d * 0.163, 1.42, 0.222, 0.071, 0.015, 0, 0, 0, 10);
    }
    archivolt(f, 0, 1.9, 0.99, 0.265, 1, 0.318, ashlar, 13);
    archivolt(f, 0, 1.9, 0.949, 0.04, 0.949, 0.23, bronze, 13);
    // Inlaid keystone with two flanking brackets.
    for (const d of signs) {
      f.beam(iron, [d * 0.135, 2.923, 0.349], [d * 0.57, 2.749, 0.349], 0.086, 0.04);
      f.box(bronze, d * 0.57, 2.749, 0.38, 0.093, 0.093, 0.041, 0, 0, PI / 4);
    }
    f.box(iron, 0, 2.938, 0.25, 0.36, 0.38, 0.3, 0, 0, PI / 4);
    f.box(bronze, 0, 2.938, 0.42, 0.17, 0.17, 0.05, 0, 0, PI / 4);
    f.box(iron, 0, 2.938, 0.447, 0.066, 0.066, 0.021, 0, 0, PI / 4);
    f.box(shadow, 0, 3.844, -0.03, 2.4, 1.81, 0.11);
  }

  function windows(f) {
    f.box(shadow, 0, 2.1, -0.46, 3.89, 4.48, 0.26);
    f.box(shadow, 0, 0.51, -0.04, 3.82, 1.07, 0.42);
    coursed(f, -1.91, 0.299, 0.231, 3.82, 0.607, 2, 5);
    f.box(shadow, 0, 0.929, 0.18, 3.73, 0.081, 0.38);
    f.box(ashlar, 0, 1.01, 0.11, 3.76, 0.111, 0.64);
    for (const d of signs) {
      f.box(shadow, d * 1.36, 1.81, -0.12, 1.1, 3.86, 0.34);
      coursed(f, d * 1.36 - 0.51, 1.064, 0.109, 1.02, 2.47, 6, 1);
      f.box(shadow, d * 0.966, 1.77, 0.086, 0.2, 1.58, 0.37);
      f.box(ashlar, d * 0.98, 2.49, 0.111, 0.29, 0.12, 0.47);
      trimPanel(f, d * 0.967, 1.2, 0.278, 0.222, 0.125);
      trimPanel(f, d * 0.967, 2.39, 0.278, 0.244, 0.114);
    }
    archivolt(f, 0, 2.49, 0.87, 0.21, 0.99, 0.288, ashlar, 11);
    for (const x of [-0.477, 0, 0.477]) {
      const high = x ? 2.33 : 2.69;
      const w = 0.191;
      // Diamond leadwork is recessed behind a splayed stone reveal.
      f.face(
        raw(x ? 0x7abff4 : 0x87d3f9, 1.32),
        [
          [x - w, 1.06, -0.25],
          [x + w, 1.06, -0.25],
          [x + w, high, -0.25],
          [x - w, high, -0.25],
        ],
        undefined,
        [0.16, 0.08, 1.17, 0.96]
      );
      f.face(raw(0x79bfe3, 1.31), [
        [x + w, high, -0.25],
        [x, high + 0.295, -0.25],
        [x - w, high, -0.25],
      ]);
      for (const d of signs) {
        const p = x + d * w;
        f.beam(iron, [p, high, -0.23], [x, high + 0.306, -0.23], 0.033);
        f.box(black, p, 1.89, -0.074, 0.02, 1.66, 0.36);
        for (let k = 0; k < 4; k++) {
          const y = 1.059 + (k * (high - 1.059)) / 4;
          const h = (high - 1.059) / 8;
          const pts = [
            [p, y, -0.201],
            [x, y + h, -0.201],
            [p, y + h * 2, -0.201],
          ];
          for (let j = 0; j < 2; j++) {
            const next = ([a, b, z]) => [a, b + 0.026, z];
            const a = pts[j],
              b = pts[j + 1];
            // Wind both diagonal lead strips towards the room.
            f.face(iron, a[0] > b[0] ? [a, next(a), next(b), b] : [b, next(b), next(a), a]);
          }
        }
      }
      f.box(iron, x, 1.85, -0.174, 0.013, 1.55, 0.023);
      if (!x) {
        // A lozenge of pale glass in the centre of each triplet.
        const z = -0.225,
          y = 2.08;
        f.face(
          raw(0x9cf0ff, 1.51),
          [
            [x - 0.184, y, z],
            [x, y - 0.193, z],
            [x + 0.184, y, z],
            [x, y + 0.196, z],
          ],
          undefined,
          [0.89, 0.73, 0.96, 1.2]
        );
      }
      f.box(bronze, x, 1.753, -0.118, 0.092, 0.092, 0.043, 0, 0, PI / 4);
      f.box(iron, x, 1.71, -0.114, 0.4, 0.029, 0.029);
      archivolt(f, x, high + 0.051, 0.2, 0.072, 0.32, 0.095, ashlar, 7);
    }
    for (const d of signs) {
      f.box(ashlar, d * 0.238, 1.76, 0.005, 0.104, 1.52, 0.24);
      f.box(iron, d * 0.238, 1.145, 0.068, 0.143, 0.16, 0.23);
      f.box(iron, d * 0.238, 2.347, 0.068, 0.143, 0.124, 0.19);
    }
    // A hidden upper row explains the fan of cool light grazing the paving.
    f.box(iron, 0, 3.73, -0.115, 1.77, 0.252, 0.25);
  }

  function sentry(f, hot) {
    // Octagonal masonry columns. Faces next to the hearth catch its
    // light without per-brazier point lights or shadow passes.
    f.box(shadow, 0, 2.26, -0.18, 0.97, 4.81, 0.59);
    f.turn(
      ashlar,
      0,
      0,
      0.12,
      [
        [0.26, 0.54],
        [0.43, 0.54],
        [0.48, 0.49],
        [0.72, 0.49],
        [0.77, 0.4],
        [0.89, 0.36],
        [2.57, 0.35],
        [2.72, 0.46],
        [2.74, 0.53],
        [2.86, 0.53],
        [3.06, 0.43],
        [4.4, 0.41],
      ],
      1,
      10
    );
    for (const [y, r] of [
      [0.87, 0.395],
      [2.6, 0.4],
      [2.87, 0.55],
    ])
      f.turn(
        iron,
        0,
        y,
        0.12,
        [
          [-0.047, r],
          [-0.034, r + 0.026],
          [0.034, r + 0.026],
          [0.047, r],
        ],
        1,
        10
      );
    if (hot) {
      // A cast-iron fire basket with a flared bowl, bent tines and
      // several layers of red coals underneath the visible flames.
      f.box(iron, 0, 0.67, 0.649, 0.154, 0.152, 0.72);
      f.beam(bronze, [0, 0.58, 0.55], [0, 0.936, 0.97], 0.103);
      const bowl = (p, shape) => f.turn(p, 0, 0, 0.964, shape, 1, 10);
      bowl(iron, [
        [0.145, 0.16],
        [0.21, 0.167],
        [0.28, 0.093],
        [0.85, 0.071],
        [0.93, 0.159],
        [1.02, 0.16],
        [1.065, 0.24],
        [1.206, 0.282],
      ]);
      bowl(bronze, [
        [1.12, 0.273],
        [1.143, 0.298],
        [1.177, 0.298],
        [1.196, 0.285],
      ]);
      bowl(raw(0xff580b, 1.8), [
        [1.155, 0.18],
        [1.269, 0.271],
        [1.31, 0.21],
        [1.344, 0],
      ]);
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9;
        f.beam(
          iron,
          [0.195 * cos(a), 0.98, 0.964 + 0.195 * sin(a)],
          [0.314 * cos(a), 1.342, 0.964 + 0.314 * sin(a)],
          0.042,
          0.037
        );
        f.rock(black, 0.218 * cos(a), 1.279, 0.964 + 0.218 * sin(a), 0.114, 0.078, 0.119);
      }
      return;
    }
    // Claret standards carry the same eight-point rose as the paving.
    f.box(bronze, 0, 2.83, 0.691, 0.854, 0.048, 0.049);
    const pt = (u, v) => [u * 0.339, v, 0.68 + sin(u * 7) * 0.042 + 0.025 * sin(v * 3 + u)];
    for (let i = 0; i < 10; i++) {
      const a = i / 5 - 1,
        b = a + 0.2;
      const hem = (x) => 0.76 + (1 - Math.abs(x)) * 0.46;
      const dyed = i === 0 || i === 9;
      f.face(
        dyed ? bronze : raw(0x72262a),
        [pt(a, hem(a)), pt(b, hem(b)), pt(b, 2.822), pt(a, 2.822)],
        undefined,
        [0.36, 0.4, 0.94, 0.83]
      );
    }
    // Sew the compass into the folds, following the crown of each pleat.
    const thread = (a, r) => {
      const x = sin(a) * r * 0.53,
        y = 2.015 + cos(a) * r;
      return [x, y, 0.729 + 0.033 * sin(x * 20)];
    };
    const pivot = thread(0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (PI * i) / 4;
      const r = i % 2 ? 0.316 : i % 4 ? 0.451 : 0.462;
      const tip = thread(a, r);
      f.face(raw(0xb88654), [pivot, tip, thread(a - 0.393, 0.185)], undefined, [0.59, 1.22, 0.58]);
      f.face(raw(0xf1c27a), [pivot, thread(a + 0.393, 0.185), tip], undefined, [0.74, 1.04, 1.26]);
    }
    for (const d of signs) {
      const x = d * 0.259;
      f.beam(bronze, [x, 0.927, 0.739], [0, 1.279, 0.723], 0.021);
      f.beam(bronze, [x, 1.001, 0.739], [0, 1.349, 0.723], 0.014);
      f.box(bronze, d * 0.226, 2.827, 0.695, 0.057, 0.129, 0.069);
    }
  }

  function armoury(f) {
    f.box(shadow, 0, 2.02, -0.31, 3.86, 4.36, 0.29);
    for (const y of [0.46, 1.59]) f.box(oak, 0, y, 0.46, 2.46, 0.121, 0.27);
    for (const d of signs) {
      f.box(oak, d * 1.184, 0.93, 0.46, 0.13, 1.61, 0.21);
      f.box(iron, d * 1.179, 1.562, 0.46, 0.16, 0.09, 0.29);
      f.box(ashlar, d * 1.525, 1.56, -0.066, 0.41, 3.24, 0.35);
      for (let j = 0; j < 4; j++) {
        const x = d * (0.42 + j * 0.202);
        const top = 2.18 + sin(j * 34 + d) * 0.23;
        f.beam(oak, [x, 0.32, 0.524], [x * 0.93, top, 0.26], 0.049);
        f.box(iron, x * 0.93, top, 0.264, 0.081, 0.159, 0.081);
        for (const s of signs) {
          const blade = [
            [x * 0.93, top, 0.299],
            [x * 0.93 + s * 0.078, top + 0.153, 0.277],
            [x * 0.93, top + 0.464, 0.223],
          ];
          f.face(s > 0 ? iron : silver, s > 0 ? blade : blade.reverse());
        }
      }
    }
    f.rod(iron, 0, 1.26, 0.628, 1.09, 0.14, 1.09, PI / 2);
    f.hoop(bronze, 0, 1.26, 0.673, 0.508, 0.05, 0, 0, 0, 14);
    f.turn(
      iron,
      0,
      1.26,
      0.699,
      [
        [0, 0.254],
        [0.048, 0.23],
        [0.051, 0.164],
        [0.164, 0.089],
        [0.192, 0],
      ],
      1,
      15,
      PI / 2
    );
    for (let k = 0; k < 12; k++) {
      const a = (k * tau) / 12;
      const tip = (r, o) => [r * sin(a + o), 1.26 + r * cos(a + o), 0.714];
      f.face(
        k % 3 ? bronze : silver,
        [tip(0.208, 0.18), tip(0.469, 0), tip(0.208, -0.18)],
        undefined,
        [0.86, 1.37, 0.45]
      );
    }
    archivolt(f, 0, 1.74, 1.24, 0.26, 1.18, 0.189, ashlar, 13);
  }

  function aisle(f) {
    const pt = (i, r, h) => [r * sin(span * i), h, -r * cos(span * i)];
    for (const [r, y] of [
      [6.76, 0.098],
      [7.08, 0.198],
      [7.45, 0.319],
    ]) {
      for (let i = -3; i < 3; i++) {
        const a = i / 6,
          b = a + 0.1666;
        const edge = (a, b, d, h, s, y) => [pt(a, d, h), pt(b, d, h), pt(b, s, y), pt(a, s, y)];
        f.face(shadow, edge(a, b, r, y - 0.115, r, y - 0.025));
        f.face(ashlar, edge(a, b, r, y - 0.025, r + 0.03, y));
        f.face(
          stone(0x70788a, i % 2 ? 1 : 0.84),
          edge(a, b, r + 0.03, y, r + (y > 0.3 ? 1.25 : 0.39), y),
          undefined,
          [1, 1, 0.49, 0.43]
        );
      }
    }
  }

  const basket = radius / cos(span / 2) - 0.964;
  function gallery() {
    // Build six small templates, then batch once. Lighting is baked in
    // world space, including the colour and falloff from each fire basket.
    const firelight = fires.map((i) => position(i, basket - 0.018, 1.46));
    const p = [],
      uv = [],
      idx = [],
      c = [];
    function bays(sculpt, ids, r) {
      const shape = new Form();
      sculpt(shape);
      const b = shape.parts.values().next().value;
      for (const id of ids) {
        const a = north + id * span + PI;
        const s = sin(a),
          k = cos(a);
        const [x, , z] = position(id, r, 0);
        const base = p.length / 3;
        for (let j = 0; j < b.p.length; j += 3) {
          const u = x + k * b.p[j] + s * b.p[j + 2];
          const v = z + k * b.p[j + 2] - s * b.p[j];
          const h = b.p[j + 1];
          const nx = b.n[j],
            ny = b.n[j + 1],
            nz = b.n[j + 2];
          const ao = min(1, max(0.32, h * 1.61));
          const light = (0.147 + 0.34 * Math.abs(nz) + 0.55 * max(ny, 0) + 0.096 * nx) * ao;
          let warm = 0;
          for (const lamp of firelight) {
            const dx = lamp[0] - u,
              dh = lamp[1] - h,
              dz = lamp[2] - v;
            const d = dx * dx + dh * dh + dz * dz;
            if (d > 8) continue;
            const diffuse = (k * nx + s * nz) * dx + ny * dh + (k * nz - s * nx) * dz;
            warm += ((0.31 + max(0, diffuse) / sqrt(d + 0.08)) * (1 - d / 8)) / (0.24 + d);
          }
          p.push(u, h, v);
          c.push(
            b.c[j] * (light * 0.65 + 2.47 * warm),
            b.c[j + 1] * (light * 0.877 + 0.84 * warm),
            b.c[j + 2] * (light * 1.225 + 0.21 * warm)
          );
        }
        for (const i of b.idx) idx.push(base + i);
        for (const q of b.uv) uv.push(q);
      }
    }
    const all = Array.from({ length: 14 }, (_, i) => i);
    const post = radius / cos(span / 2);
    bays(aisle, all, 0);
    bays(portal, ring, radius);
    bays(windows, windowsAt, radius);
    bays(armoury, [5, 12], radius);
    bays((f) => sentry(f, true), fires, post);
    bays(
      (f) => sentry(f, false),
      all.map((i) => i + 0.5).filter((i) => !fires.includes(i)),
      post
    );
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.setIndex(idx);
    const gallery = new T.MeshBasicMaterial({
      vertexColors: true,
      map: Art.maps[0],
    });
    // The study camera can orbit outside the room when the fighters are far
    // apart. Cut away the nearest wall only. Its reflections stay on the
    // polished floor, just as they do for sources outside the frame.
    gallery.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        if(dot(cameraPosition.xz,position.xz)>5.83*length(position.xz))
          gl_Position.z = -gl_Position.w-25.;
      `
      );
    };
    return new T.Mesh(g, gallery);
  }

  // A single plume draw also carries cinders and the pale shafts from
  // high windows. Every motion is periodic over a complete four-second
  // study. Scrubbing never starts a new particle or consumes random state.
  function air() {
    const p = [],
      data = [],
      idx = [],
      rng = random(3320);
    function patch(center, shape, phase) {
      const n = p.length / 3;
      for (const [x, y] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        p.push(...center);
        data.push(x, y, shape, phase);
      }
      idx.push(n, n + 1, n + 2, n + 2, n + 3, n);
    }
    for (const i of fires) {
      const center = position(i, basket - 0.043, 1.247);
      patch(center, 0, rng());
      patch(center, 1, rng());
      for (let k = 0; k < 9; k++) patch(center, 2, rng());
      patch(center, 4, rng());
    }
    for (const i of windowsAt) {
      patch(position(i, radius - 0.196, 0), 3, rng());
      for (let j = 0; j < 12; j++) {
        const h = 0.5 + rng() * 2.27;
        patch(position(i + (rng() - 0.5) * 0.55, 4.21 + h * 1.18, h), 5, rng());
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("patchData", new T.Float32BufferAttribute(data, 4));
    g.setIndex(idx);
    return g;
  }
  function flame() {
    return new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { seconds: { value: 0 } },
      vertexShader: `
        uniform float seconds;
        attribute vec4 patchData;
        varying vec4 brush;
        varying float haze;
        void main(){
          float x=patchData.x,y=patchData.y,kind=patchData.z,seed=patchData.w;
          brush=patchData;
          float t=seconds*1.570796327;
          vec4 p=modelViewMatrix*vec4(position,1.);
          if(kind<.5) {
            p.xy+=vec2(x*1.08,(y-.5)*1.86+.23);
          }else if(kind<1.5){
            p.xy+=vec2(x*.362,y*.72);
          }else if(kind<2.5){
            float a=fract(seconds*.25*(2.+floor(seed*3.))+seed*5.);
            p.x+=.182*cos(seed*89. + a*.97)+a*.124*sin(seed*29.+a*4.);
            p.y+=a*(.53+seed*.73)+.117;
            p.xy+=vec2(x*.009,(y-.5)*.042);
            brush.w=(1.-a);
          }else if(kind<3.5){
            vec2 n=normalize(position.xz);
            vec3 ray=vec3(0.,.02+y*2.96,0.);
            ray.xz=n*(3.51+4.72*y)+vec2(-n.y,n.x)*(x*(1.47-.602*y)+.224*(1.-y));
            p=modelViewMatrix*vec4(ray,1.);
          }else if(kind<4.5){
            p.xy+=vec2(.655*x,y*2.075+.135);
          }else{
            float s=t+seed*27.8;
            p.xy+=vec2(x*.019+(sin(s)+.327*sin(2.*s))*.105,(y-.5)*.033+.173*sin(s+.372)+.09*cos(s*2.));
            brush.w=.49+.47*cos(3.*s);
          }
          haze=1.-.54*smoothstep(13.4,17.7,-p.z);
          gl_Position=projectionMatrix*p;
          if(dot(cameraPosition.xz,position.xz)>5.83*length(position.xz))
            gl_Position.z = -gl_Position.w-25.;
        }
      `,
      fragmentShader: `
        uniform float seconds;
        varying vec4 brush;
        varying float haze;
        void main(){
          float x=brush.x,y=brush.y,kind=brush.z,seed=brush.w;
          float t=seconds*1.570796327+seed*6.2831853;
          vec3 light;
          if(kind<.5){
            vec2 r=vec2(x,2.*y-1.);
            light=vec3(.32,.116,.023)*max(0.,exp(-4.37*dot(r,r))-.013)*(.89+.089*sin(t*11.));
          }else if(kind<1.5){
            float dx=x+.13*y*sin(t*9.+y*10.)+.29*y*y*cos(t*4.+7.*y);
            float rise=.6+.073*cos(t*11.+x+y*3.)+.093*sin(11.*dx+t*6.+2.6*y)+.081*cos(13.*dx-t*7.);
            float coal=(1.-dx*dx*2.02)*rise-y;
            float a=smoothstep(-.026,.063,coal);
            light=(vec3(.81,.236,.028)+vec3(.14,.45,.283)*smoothstep(.04,.52,coal))*a;
          }else if(kind<2.5){
            light=vec3(1.,.54,.084)*seed*(1.-abs(x))*sin(y*3.14159);
          }else if(kind<3.5){
            float mask=(1.-smoothstep(.68,1.,abs(x)))*(.19+y*.81)*smoothstep(.0,.15,y);
            float bars=1.-.55*smoothstep(.076,.162,abs(abs(x)-.38));
            light=vec3(.051,.106,.179)*mask*(bars+.038*sin(t+x*9.));
          }else if(kind<4.5){
            float u=(x+.137*y*cos(t*3.+7.*y)+.22*y*sin(t*4.-5.*y))/(.255+y*.601);
            float roll=.71+.12*sin(13.*u-23.*y+5.*t)+.16*cos(9.*u+18.*y-8.*t);
            light=vec3(.056,.064,.084)*smoothstep(.061,.247,y)*(1.-y)*(1.-smoothstep(.09,1.,abs(u)))*roll;
          }else{
            light=vec3(.281,.324,.39)*seed*max(0.,1.-x*x-(2.*y-1.)*(2.*y-1.));
          }
          gl_FragColor=vec4(light*haze,1.);
        }
      `,
    });
  }

  let cache = null;
  function light(scene) {
    const kit = (cache ??= {
      map: Art.texture(1536, pavement),
      slab: new T.PlaneGeometry(extent, extent),
      bays: gallery(),
      air: air(),
      refs: 0,
    });
    kit.refs++;
    const old = { background: scene.background, fog: scene.fog };
    scene.background = new T.Color(0x0e141f);
    scene.fog = new T.Fog(0x0b1622, 7.6, 24.5);
    const room = new T.Group();
    const heat = flame();
    const key = new T.DirectionalLight(0xffe0b8, 2.92);
    const rim = new T.DirectionalLight(0x89ceff, 3.71);
    key.position.set(5.15, 6.84, 2.91);
    rim.position.set(-4.96, 4.2, -5.28);
    const mask = shadowMask(scene, key);
    const ground = floor(kit, mask);
    room.add(ground, kit.bays.clone(), new T.Mesh(kit.air, heat));
    // FrostDaylight reads the direct light children for polished metal,
    // dyed cloth and skin. Keep the raised steel in the same light as the slate.
    const sky = new T.HemisphereLight(0xd3e6ff, 0x73594d, 0.93);
    scene.add(room, key, rim, sky);
    let live = true;
    return {
      step(time) {
        heat.uniforms.seconds.value = time % 4;
        mask.step();
      },
      dispose() {
        if (!live) return;
        live = false;
        scene.remove(room, key, rim, sky);
        Object.assign(scene, old);
        heat.dispose();
        ground.material.dispose();
        mask.map.dispose();
        if (--kit.refs) return;
        kit.map.dispose();
        kit.slab.dispose();
        kit.bays.material.dispose();
        kit.bays.geometry.dispose();
        kit.air.dispose();
        cache = null;
      },
    };
  }
  return { light };
})();
