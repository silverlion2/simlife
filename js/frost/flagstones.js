"use strict";
// Relief for the three courts. Coordinates are in metres, with +z south.
// Encode the height of the stone, its batch and inclusions as independent
// linear channels. The actual surface remains a single, flat contact plane.
Art.flagstones = (() => {
  const { T, random, tau } = Art;
  const { ceil, sin, cos, hypot } = Math;
  const face = (height, tone, grain = 0) =>
    "rgb(" + Math.round(height) + "," + Math.round(tone) + "," + Math.round(grain) + ")";
  const far = 12,
    edge = 1024;
  const point = (r, a) => [sin(a) * r, cos(a) * r];
  const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function path(pts, closed = false) {
    const p = new Path2D();
    p.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]);
    if (closed) p.closePath();
    return p;
  }

  function stroke(c, p, shade, w) {
    c.strokeStyle = shade;
    c.lineWidth = w;
    c.stroke(p);
  }

  // Chip one side of the block, leaving the adjoining one undisturbed.
  // Angled offsets at the foot of the cut keep it from reading as a dot.
  function chipped(rng, corners, wear) {
    const pts = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i],
        b = corners[(i + 1) % corners.length];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        d = hypot(dx, dz);
      pts.push(a);
      if (d < 0.221 || rng() > wear) continue;
      const s = 0.19 + rng() * 0.611,
        w = 0.017 + rng() * 0.08;
      const lip = between(a, b, s);
      const v = (t, h) => [lip[0] + (w * (t * dx - h * dz)) / d, lip[1] + (w * (t * dz + h * dx)) / d];
      pts.push(v(-0.88, 0.05), v(-0.17, 0.54), v(0.46, 0.317), v(1, 0.02));
    }
    return pts;
  }
  function bed(c, pts, lift, batch, w, inclusions = 0) {
    const p = path(pts, true);
    c.fillStyle = face(lift, batch, inclusions);
    c.fill(p);
    stroke(c, p, face(lift * 0.804, batch, inclusions), w * 2.24);
    stroke(c, p, face(72, batch * 0.78, inclusions), w * 1.37);
    stroke(c, p, face(18, 102, inclusions), w * 0.566);
  }

  // The inner seal already has its own joints. Stagger the courses around
  // it and fit them under each of the existing bronze kerbs.
  function abbey(c, rng) {
    const courses = [
      [3.29, 4.13, 28],
      [4.13, 4.82, 32],
      [4.82, 5.55, 37],
      [5.55, 6.43, 38],
      [6.43, 7.01, 46],
      [7.01, 7.67, 51],
      [7.67, 8.59, 46],
      [8.59, 9.18, 58],
      [9.18, 9.83, 64],
      [9.83, 10.51, 63],
      [10.51, 11.94, 67],
    ];
    for (const [r1, r2, n] of courses) {
      const start = tau * rng(),
        step = tau / n;
      const cuts = Array.from({ length: n }, (_, i) => start + step * (i + 0.31 * rng()));
      cuts.push(tau + cuts[0]);
      for (let i = 0; i < n; i++) {
        const a = cuts[i],
          b = cuts[i + 1];
        const k = 0.017 * (rng() - 0.5);
        const corners = [
          point(r1, a),
          point(r1 + k, (a + b) * 0.5),
          point(r1, b),
          point(r2, b),
          point(r2 - k, (a + b) * 0.5),
          point(r2, a),
        ];
        const broken = rng() < 0.047;
        const tone = 64 + rng() * 136;
        const lift = broken ? 121 : 169 + rng() * 36;
        bed(c, chipped(rng, corners, 0.316), lift, tone, 0.061, broken ? 139 : 0);
        if (broken || rng() < 0.11) {
          const left = point(r1 + 0.021, a + 0.47 * (b - a));
          const right = point(r2 - 0.018, a + 0.804 * (b - a));
          const fault = path([
            left,
            between(left, right, 0.32),
            point(r1 + (r2 - r1) * 0.444, a + 0.408 * (b - a)),
            right,
          ]);
          stroke(c, fault, face(96, tone, 49), 0.061);
          stroke(c, fault, face(39, tone, 90), 0.027);
        }
      }
    }
  }

  // Pairs of iron lock plates over refractory brick. Every fourth run
  // has a narrow firebox underneath it, seen through the worn slots.
  function mill(c, rng) {
    c.save();
    c.rotate(0.157);
    const size = 1.457,
      rise = 1.109;
    for (let j = -11; j <= 10; j++) {
      const v = j * rise;
      for (let i = -9; i <= 8; i++) {
        const u = size * (i + (j & 1 ? 0.5 : 0)),
          x = u + size,
          y = v + rise;
        if (hypot(u + 0.5 * size, v + 0.5 * rise) > 11.754) continue;
        const tone = 66 + rng() * 111;
        const lift = 168 + rng() * 34;
        const corners = [
          [u + 0.077, v],
          [x - 0.077, v],
          [x, v + 0.077],
          [x, y - 0.077],
          [x - 0.077, y],
          [u + 0.077, y],
          [u, y - 0.077],
          [u, v + 0.077],
        ];
        bed(c, corners, lift, tone, 0.059);
        for (const px of [u + 0.134, x - 0.134])
          for (const py of [v + 0.126, y - 0.126]) {
            const head = new Path2D();
            head.arc(px, py, 0.046, 0, tau);
            c.fillStyle = face(241, 211, 0);
            c.fill(head);
            stroke(c, head, face(68, 141), 0.023);
          }
        if ((j + 9) % 4 === 0 && rng() < 0.62) {
          for (let k = 0; k < 3; k++) {
            const z = v + 0.355 + 0.184 * k;
            const pipe = path([
              [u + 0.511, z],
              [x - 0.511, z],
            ]);
            stroke(c, pipe, face(129, 91), 0.123);
            stroke(c, pipe, face(28, 128, k === 1 ? 247 : 169), 0.068);
          }
        } else {
          const pipe = path([
            [u + 0.247, v + 0.097],
            [x - 0.247, v + 0.097],
          ]);
          stroke(c, pipe, face(106, 111), 0.034);
        }
      }
    }
    c.restore();
  }

  // Intersect a slab with the perpendicular bisector of two fracture
  // centres. Starting at the same edge gives neighbouring floes a
  // shared crack without the four-way joints of the foundry.
  function bisect(pts, origin, other) {
    const dx = other[0] - origin[0],
      dz = other[1] - origin[1];
    const half = 0.5 * (dx * dx + dz * dz);
    const toward = (p) => (p[0] - origin[0]) * dx + (p[1] - origin[1]) * dz - half;
    const out = [];
    let a = pts[pts.length - 1],
      u = toward(a);
    for (const b of pts) {
      const v = toward(b);
      if (u > 0 !== v > 0) out.push(between(a, b, u / (u - v)));
      if (v <= 0) out.push(b);
      a = b;
      u = v;
    }
    return out;
  }
  function floes(c, rng) {
    const pitch = 1.43,
      n = ceil(far / pitch) + 2,
      span = 2 * n;
    const seeds = Array.from({ length: span * span }, (_, i) => [
      ((i % span) - n + 0.071 + rng() * 0.858) * pitch,
      (Math.floor(i / span) - n + 0.071 + rng() * 0.858) * pitch,
    ]);
    for (let k = 0; k < seeds.length; k++) {
      const center = seeds[k];
      const [x, z] = center;
      if (hypot(x, z) > 11.997) continue;
      let ice = [
        [x - 2, z - 2],
        [x + 2, z - 2],
        [x + 2, z + 2],
        [x - 2, z + 2],
      ];
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) if (i || j) ice = bisect(ice, center, seeds[k + j * span + i]);
      const tone = 61 + 124 * rng();
      bed(c, ice, 168 + rng() * 41, tone, 0.044);
      if (rng() > 0.643) continue;
      const ix = Math.floor(rng() * ice.length);
      const tip = between(ice[ix], ice[(ix + 1) % ice.length], 0.618);
      const part = between(tip, center, 0.369);
      const elbow = between(part, ice[(ix + 2) % ice.length], 0.186);
      const vein = path([tip, part, elbow, between(elbow, center, 0.547)]);
      stroke(c, vein, face(209, tone, 65), 0.055);
      stroke(c, vein, face(127, tone, 216), 0.018);
      stroke(c, path([elbow, between(part, center, 0.33)]), face(142, tone, 147), 0.017);
    }
  }
  function relief(zone) {
    const panel = document.createElement("canvas");
    panel.width = panel.height = edge;
    const c = panel.getContext("2d", { alpha: false });
    c.fillStyle = face(175, 128);
    c.fillRect(0, 0, edge, edge);
    c.translate(edge / 2, edge / 2);
    c.scale(edge / (2 * far), edge / (2 * far));
    c.lineJoin = c.lineCap = "round";
    [abbey, mill, floes][zone](c, random(14857 + zone * 73));
    const plate = new T.CanvasTexture(panel);
    plate.anisotropy = Art.software ? 1 : 4;
    return plate;
  }

  // A single mask belongs to each terrain even if Three compiles
  // different variants for the fixed lens, follow lens or a shadow.
  const boards = new WeakMap();
  function course(mask, zone) {
    if (!boards.has(mask)) {
      const plate = relief(zone);
      const release = () => {
        mask.removeEventListener("dispose", release);
        boards.delete(mask);
        plate.dispose();
      };
      mask.addEventListener("dispose", release);
      boards.set(mask, plate);
    }
    return boards.get(mask);
  }

  const staining = `
    // Break each edge by a few millimetres with a finer stone texture.
    // Inside the compass the engraving carries its own course joints.
    vec2 shift=clamp(dust.rb*2.-.29,-.45,.65)*.024;
    vec3 block=texture2D(stonePlate,(grid+shift)/24.+.5).rgb;
    float apron=smoothstep(3.137,3.416,dist)*(1.-smoothstep(10.43,11.531,dist));
    float groove=(1.-smoothstep(.137,.643,block.r))*apron;
    float blockTone=(block.g-.5)*apron;
    float veinlet=block.b*apron;
    #if BIOME == 1
      // Cool limestone flags over a bed of earth. Fissures keep their
      // green stains after the faces have dried.
      base*=vec3(.976,1.023,1.097)+blockTone*vec3(.77,.636,.54);
      vec3 earth=vec3(.021,.031,.016)+moss*.142;
      base=mix(base,earth,clamp(.57*groove+.249*veinlet,0.,1.));
      base*=1.-.467*groove;
    #elif BIOME == 2
      base*=1.+.597*blockTone;
      base*=1.-.647*groove;
      base+=vec3(.05,.047,.043)*apron*smoothstep(.809,.96,block.r);
      totalEmissiveRadiance+=veinlet*vec3(.36,.073,.016)*(.351+.67*hot);
    #else
      // New breaks are pale; light attenuates on its way through the
      // older submerged splits. Snow hides them at the edge of the ice.
      float clearIce=1.-crust*.766;
      base*=1.+.596*blockTone*clearIce;
      base=mix(base,vec3(.023,.074,.122),.759*groove*clearIce);
      base+=vec3(.041,.077,.094)*veinlet*clearIce;
    #endif
  `;
  const reliefLight = `
    // Evaluate a surface gradient in view space. The depth is in metres,
    // independent of resolution and incidence, including a grazing orbit.
    vec3 strideX=dFdx(-vViewPosition), strideY=dFdy(-vViewPosition);
    vec3 rowX=cross(strideY,normal),rowY=cross(normal,strideX);
    float area=dot(strideX,rowX);
    float stoneHeight=(block.r-.68)*apron*.023 + .0048*etch;
    vec3 bevel=(rowX*dFdx(stoneHeight)+rowY*dFdy(stoneHeight))*sign(area)/max(.0000001,abs(area));
    normal=normalize(normal-bevel/max(1.,length(bevel)*1.417));
  `;
  function shade(shader, mask, zone) {
    shader.uniforms.stonePlate = { value: course(mask, zone) };
    shader.fragmentShader =
      "uniform sampler2D stonePlate;\n" +
      shader.fragmentShader
        .replace("float etch=", staining + "\nfloat etch=")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + reliefLight)
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        #if BIOME == 1
          roughnessFactor=clamp(.681+.32*groove+.229*blockTone,.45,.946);
        #elif BIOME == 2
          roughnessFactor=clamp(.574+.33*groove+.305*blockTone,.4,.923);
        #else
          roughnessFactor=clamp(.297+.408*crust+.33*groove+.26*blockTone,.208,.823);
        #endif
      `,
        );
  }
  return { shade, relief };
})();
