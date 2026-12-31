"use strict";
// All measurements are in world metres. Rigid assemblies are baked per material, never per brick.
const Art = (() => {
  const T = THREE,
    pi = Math.PI,
    tau = pi * 2;
  const roofs = [0xa94229, 0x355887, 0x1c7770, 0x713e67];
  const shared = new Set();
  function keep(material) {
    shared.add(material);
    return material;
  }
  function random(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  }
  function texture(w, draw) {
    const el = document.createElement("canvas");
    el.width = el.height = w;
    draw(el.getContext("2d"), w);
    const t = new T.CanvasTexture(el);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const haze = texture(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of [
      [0, 1],
      [0.12, 0.72],
      [0.4, 0.2],
      [0.78, 0.035],
      [1, 0],
    ])
      g.addColorStop(p, "rgba(255,255,255," + a + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const contact = texture(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of [
      [0, 1],
      [0.34, 0.86],
      [0.69, 0.37],
      [1, 0],
    ])
      g.addColorStop(p, "rgba(6,4,14," + a + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const paths = [
    "assets/frost/masonry.png",
    "assets/frost/biomes.png",
    "assets/frost/sprigs.png",
    "assets/frost/forgework.png",
    "assets/frost/reef.png",
    "assets/frost/commons.png",
    "assets/frost/orchard.png",
    "assets/frost/undertow.png",
    "assets/frost/gundeck.png",
    "assets/frost/flags.png",
    "assets/frost/ashlar.png",
    "assets/frost/ferrule.png",
    "assets/frost/lintel.png",
    "assets/frost/oathwood.webp",
  ];
  const maps = paths.map(() => {
    const t = new T.Texture();
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  async function ready(progress) {
    await Promise.all(
      paths.map(async (src, i) => {
        const im = new Image();
        im.src = src;
        await im.decode();
        maps[i].image = im;
        maps[i].needsUpdate = true;
        progress?.(paths.length);
      }),
    );
  }
  const surface = keep(
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 10, specular: 0x17171b, side: T.DoubleSide }),
  );
  const spill = keep(
    new T.MeshBasicMaterial({
      vertexColors: true,
      map: haze,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    }),
  );
  const luminous = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const buildings = keep(
    new T.MeshStandardMaterial({ vertexColors: true, map: maps[0], roughness: 0.82, side: T.DoubleSide }),
  );
  const soil = keep(new T.MeshLambertMaterial({ vertexColors: true, map: maps[5], side: T.DoubleSide }));
  function configure(software) {
    Art.software = software;
    foliage.alphaToCoverage = orchard.alphaToCoverage = !software;
    for (const map of maps) map.anisotropy = software ? 1 : 4;
  }
  const foliage = keep(
    new T.MeshLambertMaterial({
      vertexColors: true,
      map: maps[2],
      side: T.DoubleSide,
      alphaTest: 0.54,
      alphaToCoverage: true,
    }),
  );
  const orchard = keep(foliage.clone());
  orchard.map = maps[6];
  const metal = keep(
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x908883,
      shininess: 34,
      side: T.DoubleSide,
    }),
  );
  // Keep the bright horizontal band level with the world on unrigged fittings.
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 incident = isOrthographic ? vec3(0.,0.,-1.) : -normalize(vViewPosition);
      vec3 reflected = (vec4(reflect(incident, normal),0.)*viewMatrix).xyz;
      float strip = pow(max(0.0,1.0-abs(reflected.y-0.26)*2.2),3.0);
      float rim = pow(1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
      outgoingLight += diffuseColor.rgb * (strip * vec3(0.65,0.84,1.05) + rim * vec3(0.42,0.60,0.8));
      outgoingLight += rim * vec3(0.035,0.05,0.08);
      #include <opaque_fragment>
    `,
    );
  };
  // Ice samples the frozen quarter of the biome sheet. Facets use independent
  // coordinates to keep their edges sharp while the interior fissures span faces.
  const quartz = keep(
    new T.MeshBasicMaterial({
      vertexColors: true,
      map: maps[1],
      side: T.DoubleSide,
    }),
  );
  quartz.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vMineral;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vMineral=position;");
    shader.fragmentShader =
      "varying vec3 vMineral;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 veinUV=vec2(vMineral.x+vMineral.z*.36,vMineral.y*.55-vMineral.z*.18+vMineral.x*.41);
      vec2 uvStone=abs(fract(veinUV*.25)*2.-1.)*.47+vec2(.515,.014);
      vec3 grain=texture2D(map,uvStone).rgb;
      vec3 ice=diffuseColor.rgb;
      float bevel=min(vMapUv.x,1.-vMapUv.x);
      float outer=1.-smoothstep(.0,max(fwidth(bevel),.012)*1.2,bevel);
      float line=1.-smoothstep(.0,.014,abs(vMapUv.x-.14));
      float inclusion=smoothstep(.08,.87,grain.b);
      diffuseColor.rgb=ice*(.57+grain*1.19)+vec3(.052,.18,.32)*inclusion;
      diffuseColor.rgb+=ice*(.56*outer+.32*line)+vec3(.018,.064,.112)*outer;
    `,
      );
  };
  function ice(tint) {
    return { material: quartz, tint };
  }
  function lit(tint) {
    return { material: luminous, tint };
  }
  // These tags disappear into the articulated draw. The fractional finish
  // distinguishes burnished steel, chased inlay and chain mail at no draw cost.
  const patina = keep(metal.clone()),
    engraved = keep(metal.clone()),
    mail = keep(metal.clone()),
    enamel = keep(metal.clone()),
    glass = keep(metal.clone()),
    skinTone = keep(surface.clone()),
    wool = keep(surface.clone()),
    feather = keep(surface.clone()),
    keratin = keep(surface.clone()),
    leather = keep(surface.clone());
  const strand = new Set([wool, feather, keratin, leather]);
  const pelt = (tint) => ({ material: wool, tint });
  const quill = (tint) => ({ material: feather, tint });
  const horn = (tint) => ({ material: keratin, tint });
  const hide = (tint) => ({ material: leather, tint });
  function complexion(tint) {
    return { material: skinTone, tint };
  }
  function verdigris(tint) {
    return { material: patina, tint };
  }
  function chased(tint) {
    return { material: engraved, tint };
  }
  function links(tint) {
    return { material: mail, tint };
  }
  function lacquer(tint) {
    return { material: enamel, tint };
  }
  // Glass-filled cells sit on the chased disc. The coloured glass has
  // its own surface response. It must never inherit the gold floral stamp
  // or the shield's bluing, both of which belong to the metal underneath.
  function glaze(tint) {
    return { material: glass, tint };
  }
  function alloy(tint) {
    return { material: metal, tint };
  }
  function tile(cell, tint = 0xffffff, scale = 1) {
    return { material: buildings, tint, cell, scale };
  }
  function leaf(cell, tint = 0xffffff) {
    return { material: foliage, tint, cell };
  }
  const forms = {
    cube: new T.BoxGeometry(),
    stone: new T.IcosahedronGeometry(0.5, 0),
    orb: new T.SphereGeometry(0.5, 12, 8),
    rod: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    spike: new T.ConeGeometry(0.5, 1, 9),
    band: new T.TorusGeometry(0.5, 0.035, 5, 32),
    slope: new T.CylinderGeometry(0.5, 0.5, 1, 3, 1, false, pi),
  };
  const pos = new T.Vector3(),
    normal = new T.Vector3(),
    rot = new T.Quaternion(),
    size = new T.Vector3(),
    matrix = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    color = new T.Color(),
    up = new T.Vector3(0, 1, 0),
    angles = new T.Euler(),
    edge = new T.Vector3(),
    faceNormal = new T.Vector3();
  const square = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  class Form {
    constructor() {
      this.group = new T.Group();
      this.parts = new Map();
    }
    start(paint) {
      const mat = paint.material || surface;
      if (!this.parts.has(mat)) this.parts.set(mat, { p: [], n: [], c: [], uv: [], idx: [] });
      const bucket = this.parts.get(mat);
      this.polish = paint.polish || 0;
      color.set(paint.tint ?? paint).multiplyScalar(paint.scale ?? 1);
      const id = paint.cell,
        cols = paint.cols ?? (mat === foliage || mat === orchard ? 2 : 3);
      if (id !== undefined) {
        // Leave a gutter so the next cell can't bleed into the eaves at oblique angles.
        this.u0 = ((id % cols) + 0.012) / cols;
        this.v0 = (1 - Math.floor(id / cols) + 0.012) / 2;
        this.su = 0.976 / cols;
        this.sv = 0.976 / 2;
      } else {
        this.u0 = this.v0 = 0;
        this.su = this.sv = 1;
      }
      return bucket;
    }
    vertex(b, v, n, u, w, intensity = 1) {
      if (this.polish) {
        if (!b.polish) b.polish = [];
        b.polish[b.p.length / 3] = this.polish;
      }
      b.p.push(v.x, v.y, v.z);
      b.c.push(color.r * intensity, color.g * intensity, color.b * intensity);
      b.n.push(n.x, n.y, n.z);
      b.uv.push(this.u0 + u * this.su, this.v0 + w * this.sv);
    }
    mesh(g, paint, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
      const b = this.start(paint),
        base = b.p.length / 3;
      Art.contours?.section(b, base, g, w, h, d);
      // Keep the density of hairs consistent between the long back,
      // muzzle and toes. Integer wraps keep the back seam closed.
      if (paint.material === wool && g === forms.orb) {
        this.su = Math.max(1, Math.round(Math.max(w, d) * 6.25));
        this.sv = Math.max(0.62, h * 3.16);
      }
      if (rx?.isQuaternion) rot.copy(rx);
      else rot.setFromEuler(angles.set(rx, ry, rz));
      matrix.compose(pos.set(x, y, z), rot, size.set(w, h, d));
      normalMatrix.getNormalMatrix(matrix);
      const { position: a, normal: n, uv } = g.attributes;
      for (let i = 0; i < a.count; i++) {
        pos.fromBufferAttribute(a, i).applyMatrix4(matrix);
        normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
        let u = uv ? uv.getX(i) : 0,
          v = uv ? uv.getY(i) : 0;
        if (g === forms.cube && paint.cell !== undefined && !paint.cols) {
          // Sample only a plank-width of timber on beams. End and side grain follow the long axis.
          const alongX = Math.abs(n.getX(i)) > 0.5,
            alongY = Math.abs(n.getY(i)) > 0.5;
          let width = alongX ? d : w,
            height = alongY ? d : h;
          if (paint.cell === 0 && height > width) {
            [u, v] = [v, u];
            [width, height] = [height, width];
          }
          const repeat = [3.13, 2.9, 3.21, 4.48, 2.66, 1.64][paint.cell];
          const ox = 0.5 + 0.47 * Math.sin(x * 2 + y * 7 + z * 17),
            oy = 0.5 + 0.46 * Math.cos(z * 29 + y * 5 - x * 11);
          u = ox + (u - ox) * Math.min(1, width / repeat);
          v = oy + (v - oy) * Math.min(1, height / repeat);
        }
        this.vertex(b, pos, normal, u, v);
      }
      if (g.index) for (const i of g.index.array) b.idx.push(base + i);
      else for (let i = 0; i < a.count; i++) b.idx.push(base + i);
    }
    add(shape, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, unlit = false) {
      this.mesh(forms[shape], unlit ? lit(c) : c, x, y, z, w, h, d, rx, ry, rz);
    }
    box(...args) {
      this.add("cube", ...args);
    }
    rod(...args) {
      this.add("rod", ...args);
    }
    rock(...args) {
      this.add("stone", ...args);
    }
    orb(...args) {
      this.add("orb", ...args);
    }
    tip(...args) {
      this.add("spike", ...args);
    }
    light(c, ...args) {
      this.box(lit(c), ...args);
    }
    // Counter-clockwise vertex order facing the viewer. Optional per-vertex ambient occlusion.
    face(paint, pts, uv = square, ao, normals) {
      const b = this.start(paint),
        base = b.p.length / 3;
      pos.fromArray(pts[0]);
      faceNormal.fromArray(pts[1]).sub(pos).cross(edge.fromArray(pts[2]).sub(pos)).normalize();
      for (let j = 0; j < pts.length; j++) {
        if (normals) faceNormal.fromArray(normals[j]);
        this.vertex(b, pos.fromArray(pts[j]), faceNormal, uv[j][0], uv[j][1], ao?.[j]);
        if (j > 1) b.idx.push(base, base + j - 1, base + j);
      }
    }
    beam(paint, a, b, width, depth = width, round = false) {
      const v = edge.fromArray(b).sub(pos.fromArray(a)),
        len = v.length();
      if (len < 1e-6) return;
      rot.setFromUnitVectors(up, v.normalize());
      this.mesh(
        round ? forms.rod : forms.cube,
        paint,
        (a[0] + b[0]) * 0.5,
        (a[1] + b[1]) * 0.5,
        (a[2] + b[2]) * 0.5,
        width,
        len,
        depth,
        rot,
      );
    }
    // A swept, tapering tube for horns, plumes, branches and ropes. Path entries are [x,y,z,radius].
    // Recessed piping can omit a continuous arc under its backing.
    // Retain the complete rings so their UVs and LOD grids still match.
    sweep(paint, path, sides = 7, buried = null) {
      const b = this.start(paint),
        base = b.p.length / 3;
      Art.contours?.sweep(b, base, sides, path);
      if (paint.material === wool) {
        this.su = Math.max(1, Math.round(path[0][3] * 15));
      }
      const axis = new T.Vector3(),
        u = new T.Vector3(),
        v = new T.Vector3();
      for (let i = 0; i < path.length; i++) {
        const center = path[i],
          prev = path[Math.max(i - 1, 0)],
          next = path[Math.min(i + 1, path.length - 1)];
        axis.fromArray(next).sub(edge.fromArray(prev)).normalize();
        if (!i) u.set(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0);
        v.crossVectors(axis, u).normalize();
        u.crossVectors(v, axis).normalize();
        for (let j = 0; j <= sides; j++) {
          const a = (j * tau) / sides;
          normal.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
          pos.fromArray(center).addScaledVector(normal, center[3]);
          this.vertex(b, pos, normal, j / sides, i / (path.length - 1));
          if (i && j && !(buried && j > buried[0] && j <= buried[1])) {
            const k = base + i * (sides + 1) + j;
            b.idx.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
          }
        }
      }
    }
    // Profile from bottom to top, [height,radius]. Elliptical section allowed.
    turn(c, x, y, z, profile, ratio = 1, n = 14, rx = 0, ry = 0, rz = 0) {
      const g = new T.LatheGeometry(
        profile.map(([h, r]) => new T.Vector2(r, h)),
        n,
      );
      this.mesh(g, c, x, y, z, 1, 1, ratio, rx, ry, rz);
    }
    hoop(c, x, y, z, r, thick, rx = 0, ry = 0, rz = 0, n = 24) {
      this.mesh(new T.TorusGeometry(r, thick, 5, n), c, x, y, z, 1, 1, 1, rx, ry, rz);
    }
    glow(x, y, z, c, w, a = 0.7) {
      const glow = halo(c, w, a);
      glow.position.set(x, y, z);
      this.group.add(glow);
      return glow;
    }
    bake() {
      for (const [mat, b] of this.parts) {
        if (!b.p.length) continue;
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(b.n, 3));
        g.setAttribute("color", new T.Float32BufferAttribute(b.c, 3));
        if (mat.map || strand.has(mat)) g.setAttribute("uv", new T.Float32BufferAttribute(b.uv, 2));
        g.setIndex(b.idx);
        if (b.polish) g.userData.polish = b.polish;
        Art.contours?.note(b, g);
        const m = new T.Mesh(g, mat);
        m.castShadow = m.receiveShadow = mat !== luminous && mat !== spill;
        this.group.add(m);
      }
      this.parts.clear();
      return this.group;
    }
  }
  function halo(color, width, opacity) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        color,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.scale.setScalar(width);
    return sprite;
  }
  function shadow(w, h = w, a = 0.83) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: contact,
        transparent: true,
        depthWrite: false,
        opacity: a,
      }),
    );
    m.rotation.x = -pi / 2;
    m.position.y = 0.031;
    m.userData.floorContact = true;
    return m;
  }
  // Rigid skinning. A part keeps its local rest pose and its joint, but shares one indexed
  // draw with the other armour plates. No per-bone material or shadow passes are necessary.
  // Each channel is a height field. Keep the animal coats, fletching,
  // growth rings and leather together, including one shared mip pyramid.
  function finishingMap() {
    const width = 256,
      rand = random(85203);
    const grain = Float32Array.from({ length: width * width }, () => rand() * 2 - 1);
    const pixels = new Uint8ClampedArray(width * width * 4);
    const mix = (a, b, k) => a + (b - a) * k;
    const sample = (i, j, cols, rows) =>
      grain[(((j % rows) + rows) % rows) * width + (((i % cols) + cols) % cols)];
    const smooth = (t) => t * t * (3 - 2 * t);
    function noise(x, y, cols, rows) {
      const u = cols * x,
        v = rows * y;
      const i = Math.floor(u),
        j = Math.floor(v),
        a = smooth(u - i),
        b = smooth(v - j);
      return mix(
        mix(sample(i, j, cols, rows), sample(i + 1, j, cols, rows), a),
        mix(sample(i, j + 1, cols, rows), sample(i + 1, j + 1, cols, rows), a),
        b,
      );
    }
    for (let y = 0; y < width; y++)
      for (let x = 0; x < width; x++) {
        const index = y * width + x,
          u = (x + 0.5) / width,
          v = (y + 0.5) / width;
        const broad = noise(u, v, 9, 6),
          flint = grain[index];
        // A kink travels along a lock, independent of the motion of its joint.
        const tuft = u + 0.025 * broad + 0.014 * noise(u, v, 15, 4);
        const hair = noise(tuft, v, 192, 13),
          plume = noise(tuft, v, 79, 5);
        pixels[index * 4] = 126 + 89 * hair + 55 * plume + 42 * noise(tuft, v, 26, 7) + 11 * flint;
        // Barbs grow to either side of the shaft. Short breaks and the
        // darker secondary bands are visible in an owl's spread wing.
        const h = Math.abs(u - 0.5),
          rib = v - 0.562 * h + 0.108 * h * h + 0.006 * broad;
        const barbs = noise(u, rib, 6, 168);
        const spots = noise(u, rib, 7, 20);
        const bars = Math.cos(tau * (v * 3.0 - h * 0.97));
        pixels[index * 4 + 1] =
          133 +
          54 * barbs +
          30 * spots +
          26 * bars -
          52 * Math.max(0, bars) ** 5 +
          99 * (1 - smooth(Math.min(1, h * 55))) +
          8 * flint;
        const ring = v + 0.021 * noise(u, v, 4, 4) + 0.009 * broad;
        pixels[index * 4 + 2] =
          131 +
          27 * noise(u, ring, 68, 3) +
          47 * noise(u, ring, 2, 62) +
          22 * Math.sin(tau * 18 * ring) +
          15 * flint;
        pixels[index * 4 + 3] =
          131 +
          19 * broad +
          42 * noise(u, v, 46, 41) +
          42 * noise(u, v, 92, 117) +
          22 * flint -
          55 * Math.max(0, noise(u, v, 99, 78)) ** 3;
      }
    const t = new T.DataTexture(new Uint8Array(pixels.buffer), width, width);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  // Wrapped strikes of a rounded peen and narrower grinding scratches.
  // Store height in two linear channels. Mips average out distant marks.
  function toolMarks() {
    const size = 256,
      mask = size - 1;
    const rng = random(0xa21b5);
    const pixels = new Uint8ClampedArray(size * size * 2);
    for (let i = 0; i < pixels.length; i += 2) {
      pixels[i] = 214;
      pixels[i + 1] = 127;
    }
    function stamp(x, y, a, b, angle, depth, channel) {
      const co = Math.cos(angle),
        si = Math.sin(angle);
      const w = Math.abs(a * co) + Math.abs(b * si),
        h = Math.abs(a * si) + Math.abs(b * co);
      for (let j = Math.ceil(y - h); j <= y + h; j++)
        for (let i = Math.ceil(x - w); i <= x + w; i++) {
          const near = ((i - x) * co + (j - y) * si) / a;
          const across = ((j - y) * co - (i - x) * si) / b;
          const d = near * near + across * across;
          if (d >= 1) continue;
          const k = ((j & mask) * size + (i & mask)) * 2 + channel;
          const f = 1 - d;
          if (channel) pixels[k] += depth * f * f * (1 - 4.78 * d);
          else pixels[k] = Math.min(pixels[k], 214 - depth * f * (1 + 0.33 * d));
        }
    }
    for (let i = 0; i < 671; i++) {
      const r = 5.18 + rng() * 7.54;
      stamp(rng() * size, rng() * size, r, r * (0.56 + 0.41 * rng()), rng() * pi, 81 + 108 * rng(), 0);
    }
    for (let i = 0; i < 1481; i++) {
      const wide = i < 136;
      const angle = wide ? rng() * pi : pi / 2 + (rng() - 0.5) * 0.096;
      stamp(
        rng() * size,
        rng() * size,
        1.86 + rng() * (wide ? 13 : 23),
        0.493 + rng() * (wide ? 1.26 : 0.43),
        angle,
        -rng() * (wide ? 109 : 49),
        1,
      );
    }
    const tex = new T.DataTexture(new Uint8Array(pixels.buffer), size, size, T.RGFormat);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = tex.needsUpdate = true;
    return tex;
  }
  const toolingMap = toolMarks();
  const fibres = finishingMap();
  // Values below -1.5 carry a parametric coordinate in the existing rest
  // stream. The CPU animation path and all other shaders stay unchanged.
  const lightRoom = FrostDaylight;
  const organic =
    lightRoom.fragment +
    `
    // The surface ID travels with each vertex. Material changes never
    // split an articulated actor into more draws.
    varying float vPolish;
    float method(){return mod(floor(vPolish+.5),8.);}
    float piece(){return floor((vPolish+.5)*.125)-1.;}
    // Vitreous enamel over foil. Diffuse pigment, light returned by the
    // backing, then a narrow untinted reflection from the outer glaze.
    // The contact factor affects the foil more than the surface reflection.
    vec3 vitreous(vec3 diffuse,vec3 pigment,vec3 n){
      vec3 r=roomRay(n);
      vec3 cut=(vec4(n,0.)*viewMatrix).xyz;
      float edge=pow(1.-abs(clamp(n.z,-1.,1.)),4.);
      vec3 dome=mix(roomSoil,roomSky,cut.y*.5+.5);
      vec3 foil=pigment*(.15+.647*dome);
      vec3 body=(1.08*diffuse+foil)*(.32+.68*vContact);
      vec3 glow=roomSky*max(.0,r.y)*(.053+.124*edge);
      glow+=roomKey*roomHighlight(r,roomSun,28.)*.328;
      glow+=roomEdge*roomHighlight(r,roomRim,24.)*.362;
      vec3 excess=max(body-.72,vec3(0.));
      return body-excess+excess/(1.+excess*3.7)+glow;
    }
    float veneer(float kind,vec3 pos){
      if(vPolish<.5)return 1.;
      if(kind>1.19&&kind<1.31)return 1.;
      float id=piece(),mode=method();
      if(mode>.5)return kind>1.31?.52:.095;
      if(id==1.)return .26+.461*smoothstep(.08,.238,abs(pos.x));
      if(id==4.)return .157+.477*smoothstep(.10,.176,abs(pos.x));
      if(id==5.)return .51;
      if(id==9.)return .821;
      return .48;
    }
    uniform sampler2D workMarks;
    // Overlapping blows of the peen and laminated bands, all in the
    // local frame. Filter the small grooves before they become subpixel.
    float workshop(vec3 q,float fade,float cut,vec2 marks){
      float mode=method();
      if(vPolish<.5||mode<.5)return 0.;
      if(mode<1.5)return cut*.115;
      if(mode<2.5)return (marks.x*.564+marks.y*.076)*fade+.126*cut;
      if(mode<3.5)return cut+marks.y*.71;
      vec3 u=q*vec3(26.,16.,37.);
      float direction=sin(u.x+.73*sin(u.z))+.718*sin(u.y+u.z*.62);
      float fold=(u.y+.341*u.x+.621*u.z+direction*.782)*9.76+2.86*sin(dot(u,vec3(1.2,.77,.28)));
      float f=length(vec2(dFdx(fold),dFdy(fold)));
      float grain=.429*cos(fold)+.138*cos(fold*2.1)+.22*sin(fold*.348);
      return (1.-smoothstep(.862,3.286,f))*grain*fade+.113*cut;
    }
    vec3 smith(vec3 color,vec3 base,vec3 r,float face,float textureHeight,float cut,float kind){
      if(vPolish<.5)return color;
      float mode=method();
      float f=pow(clamp(1.-abs(face),0.,1.),4.);
      float horizon=smoothstep(-.174,.32,r.y);
      float windowLight=exp(-61.*abs(r.y-.21+.041*r.x));
      float upper=pow(max(0.,dot(r,normalize(vec3(-.713,.276,.38)))),19.);
      float edge=pow(max(0.,dot(r,normalize(vec3(.565,.147,-.647)))),48.);
      vec3 environment=mix(vec3(.058,.046,.042),vec3(.122,.193,.278),horizon);
      environment+=vec3(.19,.276,.331)*windowLight+vec3(.326,.251,.177)*upper+vec3(.463,.514,.636)*edge;
      float enamel=step(1.319,kind);
      float brass=1.-step(1.,kind);
      vec3 glint=(.041+.338*base)*environment;
      vec3 sheen=mix(vec3(.39,.71,1.),vec3(1.,.614,.296),brass);
      vec3 film=environment*(.285+1.72*base+f*.27);
      vec3 origin=color;
      if(mode<.5){
        color*=mix(.55,1.042,horizon)*mix(.953,1.11,brass);
        color+=glint*1.21+sheen*.044*f;
      }else if(mode<1.5){
        float valley=.327+.736*horizon;
        color=color*valley+film*1.326+sheen*(.216*windowLight+.092*f);
      }else if(mode<2.5){
        vec3 bloom=vec3(.164,.083,.028)*max(0.,-textureHeight);
        color=color*(.913+1.062*textureHeight)+glint*.843+bloom*.49;
        color*=vec3(1.139,.903,.738);
      }else if(mode<3.5){
        vec3 blue=vec3(.026,.057,.088)*horizon;
        float worn=smoothstep(.178,.58,cut)+.66*f;
        color=mix(color*vec3(.113,.142,.216)+blue+glint*.382,color*.794+glint,clamp(worn,0.,1.));
      }else{
        float pale=smoothstep(-.513,.578,textureHeight);
        color=color*(.714+.343*pale)+(.491+.56*pale)*glint+sheen*.033*pale;
      }
      return mix(color,origin,enamel*.41);
    }
    uniform sampler2D fibres;
    // Each swatch is a patch of real material, not a light source. Sample
    // with mirrored repeats inside its cell. Unlit vertex colour selects
    // the alloy before highlighting, so a white hit never changes brass
    // into steel. Bind-space gradients follow the entire rigid part.
    uniform sampler2D foundry;
    vec2 facePlane(vec3 pos){
      vec3 n=abs(cross(dFdx(pos),dFdy(pos)));
      if(n.x>max(n.z,n.y))return pos.zy;
      return n.y>n.z?pos.xz:pos.xy;
    }
    float tooling(float kind,vec2 uv,float fade){
      bool hard=kind>.5;
      float x=hard?(kind<.85?2.:kind<.965?1.:0.):(kind< -4.5?0.:kind< -3.5?2.:1.);
      float repeatScale=kind< -3.5?1.432:hard?1.671:1.094;
      vec2 tile=abs(fract((uv*repeatScale+vec2(.291,.819))*.5)*2.-1.);
      vec2 tc=(vec2(x,hard?1.:0.)+.027+.946*tile)*vec2(1./3.,.5);
      vec3 texel=texture2D(foundry,tc).rgb;
      float luma=dot(texel,vec3(.34,.47,.19));
      float level=hard?(x<.5?.113:x<1.5?.129:.146):(x<.5?.061:x<1.5?.091:.656);
      float height=(sqrt(max(.001,luma)/level)-1.);
      return clamp(height,-.685,.914)*fade;
    }
    vec3 etchedNormal(vec3 n,vec2 uv,float grain,float coat,float metal,vec2 marks){
      if(metal<.5){
        vec2 slope=clamp(vec2(dFdx(grain),dFdy(grain)),vec2(-.65),vec2(.65));
        return normalize(n-vec3(slope,0.)*.221);
      }
      // Work in metres. The projected gradient of a stamped surface
      // follows the plate while the camera and the arm move independently.
      float mode=method();
      float gauge=mode<.5?.00037:mode<1.5?.000053:mode<2.5?.00028:mode<3.5?.000192:.00022;
      float relief=mode<1.5?0.:mode<2.5?.004681:mode<3.5?.000139:.000306;
      float height=grain*gauge+coat*relief;
      // Raking light catches the lengthwise grind. Narrow grooves fade
      // out before the pixel footprint reaches the distance between cuts.
      float grind=uv.x*1068.+uv.y*13.54;
      float fine=1.-smoothstep(.83,3.32,fwidth(grind));
      float lines=sin(grind+.93*sin(uv.x*328.))+.362*sin(grind*1.78-uv.y*6.46);
      height+=lines*fine*gauge*.057+marks.y*gauge*1.43;
      vec3 dx=mat3(viewMatrix)*dFdx(vRoomPoint);
      vec3 dy=mat3(viewMatrix)*dFdy(vRoomPoint);
      vec3 sx=cross(dy,n), sy=cross(n,dx);
      float det=dot(dx,sx);
      vec3 g=(sx*dFdx(height)+sy*dFdy(height))*sign(det)/max(1.e-10,abs(det));
      return normalize(n-g*inversesqrt(1.+dot(g,g)*20.));
    }
    // The film is attached to the opaque, animated globe or lip itself.
    // Use the key, rim and hearth reflected in the current view. Nothing is
    // drawn over a closed eyelid, and no screen-facing sprite is involved.
    vec3 moisture(vec3 ray,float gloss){
      vec3 light=roomKey*roomHighlight(ray,roomSun,gloss);
      light+=roomEdge*roomHighlight(ray,roomRim,gloss)*.87;
      for(int i=0;i<2;i++){
        vec4 lamp=roomGlow[i];
        if(lamp.w<=0.)break;
        vec3 d=roomBulb[i].xyz-vRoomPoint;
        float d2=max(.036,dot(d,d));
        float reach=1.-smoothstep(.126,1.,d2*roomBulb[i].w*roomBulb[i].w);
        float beam=roomHighlight(ray,d*inversesqrt(d2),gloss*1.386);
        light+=lamp.rgb*beam*reach*min(1.424,lamp.w/(1.672+d2));
      }
      return light;
    }
    // The eye film keeps its tiny window reflections. Elsewhere, take
    // the strongest channel through a soft shoulder before bloom sees
    // the skin. Share most of that gain across RGB so a warm lantern
    // still reads as a lantern when the red channel approaches white.
    vec3 skinExposure(vec3 rgb,float layer,float tag){
      if(abs(layer+1.)>.1 || tag>.72)return rgb;
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      float excess=max(0.,peak-.337);
      if(excess<=0.)return rgb;
      float knee=excess/(1.+1.574*excess);
      float gain=(.337+knee)/peak;
      vec3 bright=max(rgb-.337,vec3(0.));
      vec3 soft=min(rgb,vec3(.337))+bright/(1.+1.574*bright);
      return mix(rgb*gain,soft,.183);
    }
    vec3 portraitLight(vec3 lit,vec3 base,vec3 n,float tag,vec3 rest,float density,float pores){
      float detail=1.-smoothstep(.0031,.0136,density);
      if(abs(tag)*detail<.001)return lit;
      vec3 facing=normalize((vec4(n,0.)*viewMatrix).xyz);
      vec3 ray=roomRay(n);
      float grazing=1.-clamp(abs(dot(ray,facing)),0.,1.);
      float sheen=grazing*grazing;
      float sky=smoothstep(.012,.391,ray.y);
      if(tag>.72){
        // Parallel axes on the two corneal caps give a single consistent
        // reflection even as the eyelids close and the pupil turns away.
        vec3 window=moisture(ray,64.);
        vec3 glaze=roomSky*sky*(.063+.108*sheen);
        glaze+=window*(1.047+.561*sheen);
        return mix(lit,lit*.982+glaze,detail);
      }
      if(tag>.23){
        vec3 gloss=moisture(ray,18.);
        return mix(lit,lit*(.961+.068*sky)+gloss*.108+roomSky*sheen*.019,detail);
      }
      // Skin reflects a wide soft lobe. The bridge, brow and cheeks carry
      // a narrower broken sheen. Damp skin is still much rougher than steel.
      float ax=abs(rest.x);
      float brow=smoothstep(.013,.071,rest.y)*(1.-smoothstep(.066,.132,rest.y));
      float bridge=(1.-smoothstep(.015,.046,ax))*(1.-smoothstep(.041,.086,abs(rest.y+.019)));
      float cheek=(1.-smoothstep(.014,.057,abs(ax-.081)))*(1.-smoothstep(.016,.051,abs(rest.y+.032)));
      float oil=clamp(.083+.731*bridge+.354*brow+.39*cheek+.147*roomRain.x,0.,1.);
      float incidence=dot(roomSun,facing);
      float shadow=1.-smoothstep(.02,.573,incidence);
      float band=shadow*smoothstep(-.461,.051,incidence);
      float edge=max(0.,dot(roomRim,facing));
      vec3 soft=roomKey*roomHighlight(ray,roomSun,3.21);
      soft+=roomEdge*.687*roomHighlight(ray,roomRim,3.52);
      vec3 specular=soft*(.029+.029*oil+.048*sheen);
      specular+=moisture(ray,10.286)*(.062*oil+.027*sheen);
      specular+=roomSky*sheen*(.064+.126*sky);
      // Warm light wraps a little further around the terminator while
      // the shadow under the cheek picks up cool diffuse skylight.
      vec3 diffuse=lit*mix(vec3(.877,.891,.917),vec3(1.029,1.016,1.),smoothstep(-.1,.873,incidence));
      diffuse+=roomKey*base*vec3(.164,.048,.013)*band;
      diffuse+=base*roomSky*vec3(.027,.061,.113)*shadow;
      diffuse+=base*roomEdge*vec3(.18,.039,.015)*edge*sheen;
      float seed=clamp(.972+pores*2.17,.583,1.385);
      return mix(lit,diffuse+specular*seed*.652,detail*clamp(-tag,0.,1.));
    }

    // Two reflection lobes follow the fibre direction on a combed lock.
    // The tangent is in world space. Both the camera and the head may turn.
    vec3 strandLight(vec3 shaft,vec3 n,vec3 h,vec3 tint,float shift){
      float face=max(0.,dot(n,h));
      float angle=dot(shaft,h);
      float sharp=angle+shift*face;
      float broad=angle-.134*face;
      float d=1.+51.*sharp*sharp;
      float e=1.+14.*broad*broad;
      return face*face*(vec3(.057/(d*d))+tint*(.046/(e*e)));
    }
    vec3 combedLight(vec3 lit,vec3 base,vec3 n,vec3 coord,float height){
      vec2 u=dFdx(coord.xy), v=dFdy(coord.xy);
      vec3 dx=dFdx(vRoomPoint), dy=dFdy(vRoomPoint);
      float zoom=1.-smoothstep(.0015,.008,max(length(dx),length(dy)));
      vec3 strand=dy*u.x-dx*v.x;
      float span=dot(strand,strand), det=u.x*v.y-u.y*v.x;
      if(zoom<=0. || span<1.e-22 || abs(det)<1.e-13)return lit;
      vec3 shaft=strand*inversesqrt(span)*sign(det);
      vec3 facing=normalize((vec4(n,0.)*viewMatrix).xyz);
      vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-vRoomPoint);
      vec3 tint=sqrt(clamp(base*2.,0.,1.));
      float fine=texture2D(fibres,coord.xy*vec2(1.923,.748)+vec2(.17,.23)).r-.5;
      float flow=clamp(height+.617*fine,-.321,.379);
      float shift=.067+flow*.183;
      vec3 lights=vec3(0.);
      vec3 key=eye+roomSun;
      vec3 rim=eye+roomRim;
      key*=inversesqrt(max(.0001,dot(key,key)));
      rim*=inversesqrt(max(.0001,dot(rim,rim)));
      lights+=strandLight(shaft,facing,key,tint,shift)*roomKey*smoothstep(-.28,.532,dot(facing,roomSun));
      lights+=strandLight(shaft,facing,rim,tint,shift)*roomEdge*smoothstep(-.37,.281,dot(facing,roomRim));
      float breakup=clamp(.781+flow*1.56,.244,1.347);
      return lit+(lights*breakup*(1.+.347*roomRain.x)+lit*(flow*.429-.048))*zoom*coord.z;
    }
    float growth(float kind,vec2 coord){
      vec4 detail=texture2D(fibres,coord);
      float h=kind< -4.5?detail.a:kind< -3.5?detail.b:kind< -2.5?detail.g:detail.r;
      return (h-.5)*(1.-smoothstep(.058,.38,length(fwidth(coord))));
    }
    vec3 scatter(vec3 base, float kind, float profile, float facing){
      float rim=pow(1.-clamp(abs(facing),0.,1.),2.);
      if(kind< -4.5) return base*(.94+.96*profile)+vec3(.052,.04,.029)*rim;
      if(kind< -3.5) return base*(.96+.87*profile)+vec3(.131,.096,.058)*rim;
      vec3 edge=kind< -2.5?vec3(.088,.168,.21):vec3(.14,.112,.082);
      return base*max(.16,.991+profile*1.51)+edge*rim*(.67+profile);
    }
  `;
  const armour = keep(
    new T.MeshPhongMaterial({ vertexColors: true, specular: 0x807166, shininess: 36, side: T.DoubleSide }),
  );
  armour.defaultAttributeValues = { grainWeight: [0] };
  armour.onBeforeRender = lightRoom.sample;
  armour.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lightRoom.uniforms);
    shader.uniforms.fibres = { value: fibres };
    shader.uniforms.foundry = { value: maps[11] };
    shader.uniforms.workMarks = { value: toolingMap };
    shader.uniforms.chasing = { value: maps[3] };
    shader.vertexShader =
      lightRoom.vertex +
      "attribute float finish; attribute float polish; attribute float grainWeight; attribute vec3 rest; varying float vFinish; varying float vPolish; varying vec3 vPlate;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFinish = finish; vPlate=rest; vPolish = finish == -1.0 ? -grainWeight : polish; bodyLight();",
      );
    shader.fragmentShader =
      organic +
      "uniform sampler2D chasing; varying float vFinish; varying vec3 vPlate;\n" +
      shader.fragmentShader
        .replace(
          "#include <lights_pars_begin>",
          `
          #include <lights_pars_begin>
          #if NUM_POINT_LIGHTS > 0
            // The same moving spark lights the visor and the exposed
            // face. Bound the incident energy on skin and fine hair
            // before multiplying by pigment. Specular metal keeps the
            // full falloff, even at the closest distance to the blade.
            void portraitEmitter(const in PointLight lamp, const in vec3 pt, out IncidentLight beam) {
              getPointLightInfo(lamp,pt,beam);
              if(abs(vFinish+1.)<.1 || (abs(vFinish+2.)<.1 && abs(vPlate.z)>.01)){
                float peak=max(beam.color.r,max(beam.color.g,beam.color.b));
                if(peak>1.12){
                  float excess=peak-1.12;
                  float soft=excess/(1.+.693*excess);
                  beam.color*=(1.12+soft)/peak;
                }
              }
            }
            #define getPointLightInfo portraitEmitter
          #endif
          `,
        )
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec3 castAt=vPlate;
        vec2 localUV=vFinish< -1.5?castAt.xy:facePlane(castAt);
        float density=length(fwidth(castAt));
        float grainMask=1.-smoothstep(.009,.053,density);
        float metalDepth=tooling(vFinish,localUV,1.-smoothstep(.018,.104,density));
        vec2 marks=texture2D(workMarks,localUV*1.46).rg-vec2(.42,.498);
        float coat=workshop(castAt,grainMask,metalDepth,marks);
        float fiber=sin(localUV.x*704.)*sin(localUV.y*1060.);
        float thread=sin(dot(castAt,vec3(320.,-365.,225.)));
        float cotton=.93+.145*metalDepth+grainMask*(.123*fiber+.073*thread);
        float coatHeight=0.;
        if(vFinish< -1.5)coatHeight=growth(vFinish,castAt.xy)+(vFinish< -3.5?metalDepth*.493:0.);
        else if(vFinish<-.5)diffuseColor.rgb*=1.+.035*metalDepth;
        else if(vFinish<.5)diffuseColor.rgb*=cotton;
        else if(vFinish<1.5)diffuseColor.rgb*=1.+metalDepth*(.17+.21*grainMask);
        // Reuse a varying only on bare skin. Equipment stamps stay intact.
        // Pores never transfer onto a lip, cornea, hair or townsperson.
        // Sample the existing mip-filtered cellular texture
        // in rest space so a rotating face never swims under the light.
        float complexion=0.;
        float pores=0.;
        if(vPolish<-.001 && vFinish<-.5 && vFinish> -1.5) {
          complexion=-vPolish*(1.-smoothstep(.0018,.0064,density));
          if(complexion>.001) {
            vec2 site=castAt.xy+castAt.z*vec2(.287,-.217);
            vec2 crossSite=castAt.zy+castAt.x*vec2(-.693,.453);
            float grain=texture2D(fibres,site*1.871+vec2(.63,-.38)).a-.51;
            float mottling=texture2D(fibres,crossSite*.441+vec2(.14,.49)).a-.51;
            pores=clamp((grain*.87+mottling*.214)*complexion,-.233,.233);
            diffuseColor.rgb*=1.+.452*pores+vec3(.046,.269,.284)*(mottling*complexion);
          }
        }
        // Project cylindrical armour in the local rest pose so the central vine
        // follows the breastplate as its wearer twists. Planar enamel sits on
        // the shield. Both share the same marks in the studio and the world.
        float chased=0.;
        float chain=0.;
        float lacquer=0.;
        float emboss=0.;
        vec2 relief=vec2(0.);
        if(vFinish>1.06 && vFinish<1.42){
          chain=step(1.19,vFinish)*(1.-step(1.31,vFinish));
          lacquer=step(1.31,vFinish);
          chased=1.-chain;
          float cylinder=atan(castAt.x,castAt.z+.0001)*.213;
          vec2 seat=vec2(cylinder,castAt.y);
          if(lacquer>.5)seat=castAt.xy;
          vec2 cellUV=vec2(.5,.43)+seat*mix(1.73,2.82,chain);
          vec2 pattern=abs(fract(cellUV*.5)*2.-1.);
          vec2 at=pattern*.479+vec2(.009+chain*.5,.01);
          float value=texture2D(chasing,at).g;
          float fine=1.-smoothstep(.009,.036,density);
          float engrave=veneer(vFinish,castAt);
          emboss=mix(.003,value,fine)*engrave;
          relief=vec2(dFdx(value),dFdy(value))*fine*engrave;
          vec3 inlay=vec3(.597,.359,.088);
          float etch=smoothstep(.036,.652,emboss);
          vec3 metalBase=diffuseColor.rgb*(.84+.15*metalDepth);
          vec3 filigree=mix(metalBase,inlay,etch*mix(.614,.312,lacquer));
          vec3 mesh=diffuseColor.rgb*(.315+.71*value)+vec3(.336,.38,.434)*value;
          diffuseColor.rgb=mix(filigree,mesh,chain);
        }
          `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
          #include <normal_fragment_maps>
          if(vFinish>-.5&&vFinish<1.5)normal=etchedNormal(normal,localUV,metalDepth,coat,step(.5,vFinish),marks);
          if(vFinish< -1.5)normal=normalize(normal+vec3(dFdx(coatHeight),dFdy(coatHeight),0.)*.312);
          vec2 micro=clamp(vec2(dFdx(pores),dFdy(pores)),vec2(-.13),vec2(.13));
          if(complexion>0.)normal=normalize(normal-vec3(micro,0.)*.489);
          normal=normalize(normal+vec3(relief*(.284+chain*.563),0.));
        `,
        )
        .replace(
          "#include <specularmap_fragment>",
          "#include <specularmap_fragment>\n specularStrength = vFinish > 0.5 ? 0.63 : (vFinish< -3.5 ? .22 : .06);",
        )
        .replace(
          "#include <opaque_fragment>",
          `
      if(vFinish< -1.5){
        outgoingLight=scatter(outgoingLight,vFinish,coatHeight,dot(normal,normalize(vViewPosition)));
        if(vPlate.z>0.)outgoingLight=combedLight(outgoingLight,diffuseColor.rgb,normal,vPlate,coatHeight);
      }
      else if(vFinish<-.5){
        // Warm bounce on skin, with no woven thread or metallic highlights.
        float softRim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
        outgoingLight+=diffuseColor.rgb*vec3(.087,.051,.034)*(.67+softRim);
        // A thin reddish edge and cool, matte sky fill under the brow.
        outgoingLight+=diffuseColor.rgb*complexion*(vec3(.097,.017,.006)*softRim+vec3(.002,.007,.016));
        outgoingLight=portraitLight(outgoingLight,diffuseColor.rgb,normal,vPolish,castAt,density,pores);
      }
      else if(vFinish>1.5) {
        outgoingLight=jewel(diffuseColor.rgb,normal,castAt,density);
      }
      else if(vFinish>1.42) {
        outgoingLight=vitreous(outgoingLight,diffuseColor.rgb,normal);
      }
      else if(vFinish>0.5) {
        vec3 r=roomRay(normal);
        float face=dot(normal,normalize(vViewPosition));
        float rim=pow(1.-clamp(abs(face),0.,1.),4.);
        float horizon=smoothstep(-.407,.125,r.y);
        float grit=fract(sin(dot(floor(vPlate*135.),vec3(12.15,17.29,74.7)))*3791.71);
        vec3 sky=surroundings(r,diffuseColor.rgb,vFinish,coat,metalDepth,method(),rim);
        outgoingLight=outgoingLight*(.453+horizon*.298)+sky;
        outgoingLight*=1.+.154*grainMask*(grit-.5)+metalDepth*grainMask*.219;
        if(vFinish<.85)outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.91,.87,.51),smoothstep(.06,.59,metalDepth)*.711);
        outgoingLight+=vec3(.49,.351,.162)*chased*(emboss*.241+max(0.,dot(relief,(mat3(viewMatrix)*roomSun).xy))*.29);
        outgoingLight+=vec3(.052,.068,.129)*chain*emboss;
        outgoingLight*=1.-.14*lacquer;
        outgoingLight=smith(outgoingLight,diffuseColor.rgb,r,dot(normal,normalize(vViewPosition)),coat,metalDepth,vFinish);
        outgoingLight*=vContact;
        vec3 excess=max(outgoingLight-.67,vec3(0.));
        outgoingLight+=excess/(1.+excess*3.)-excess;
      }
      if(vFinish<=.5)outgoingLight*=.183+.817*vContact;
      outgoingLight=rainFinish(outgoingLight,normal,localUV,vFinish,metalDepth);
      outgoingLight=powderFinish(outgoingLight,normal,localUV,vFinish,metalDepth);
      outgoingLight=lampWash(outgoingLight,diffuseColor.rgb,normal,vFinish);
      outgoingLight=skinExposure(outgoingLight,vFinish,vPolish);
      #include <opaque_fragment>
    `,
        );
  };
  // The software fallback lights each vertex once. Keep the reflective band and cool back
  // light without sampling a shadow atlas at every moving fragment on the CPU.
  const polished = keep(
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      uniforms: {
        roomMelee: lightRoom.uniforms.roomMelee,
        roomDuel: lightRoom.uniforms.roomDuel,
        roomRain: lightRoom.uniforms.roomRain,
        roomPowder: lightRoom.uniforms.roomPowder,
      },
      vertexShader: lightRoom.border + lightRoom.reflectors + `
      uniform vec2 roomRain;
      uniform vec4 roomPowder;
      attribute float finish;
      attribute float polish;
      varying vec3 tint;
      #ifdef RIME
        attribute vec3 rest;
        uniform float summit;
        varying vec2 vein;
        varying vec4 band;
      #endif
      void main() {
        vec3 n=normalize(normalMatrix*normal);
        vec3 reflection=reflect(vec3(0.,0.,-1.),n);
        float shine=pow(max(0.,1.-abs(reflection.y-.29)*1.75),3.);
        float glint=pow(max(0.,dot(n,normalize(vec3(-.4,.45,.8)))),36.);
        float upper=max(0.,dot(n,normalize(vec3(-.62,.65,.65))));
        float side=max(0.,dot(n,normalize(vec3(.42,.85,-.53))));
        float rim=pow(1.-abs(n.z),3.);
        vec3 env=vec3(.31,.34,.42)+upper*vec3(.99,.87,.69)+side*vec3(.42,.67,.94);
        vec3 steel=color*(env+shine*.81+rim*.65)+glint*.44+vec3(.06,.096,.13)*rim;
        float mode=mod(polish,8.);
        if(polish>.5){
          if(mode<.5)steel*=.789+.255*smoothstep(-.19,.23,reflection.y);
          else if(mode<1.5)steel+=vec3(.226,.294,.391)*(shine+.43*rim);
          else if(mode<2.5)steel*=vec3(1.025,.814,.645);
          else if(mode<3.5)steel=steel*.28+vec3(.07,.127,.213)*(rim+shine);
          else steel=steel*vec3(.77,.866,.984)+vec3(.071,.148,.187)*rim;
        }
        tint=finish>1.5?color:finish>.5?steel:color*env;
        if(finish>1.42&&finish<1.5)
          tint=color*(.193+.921*env)+glint*.32+vec3(.076,.113,.153)*rim;
        tint*=.65+.35*smoothstep(.0,1.,position.y);
        // The fast material keeps broad wet/dry separation at vertex cost.
        if(roomRain.x>0. && finish<1.5 && (finish>-.5 || finish< -1.5)){
          float above=max(0.,(mat3(modelMatrix)*normal).y);
          float hard=step(.5,finish);
          float wet=roomRain.x*(.383+.617*min(1.,above));
          tint*=1.-wet*mix(.313,.074,hard);
          tint+=wet*vec3(.037,.068,.092)*(rim+.52*above)*(.34+.66*hard);
        }
        if(roomPowder.x+roomPowder.y>.0004 && finish<1.5 && abs(finish+1.)>.5){
          vec3 face=(vec4(n,0.)*viewMatrix).xyz;
          vec3 air=normalize(vec3(-.317*roomPowder.z,1.,-.317*roomPowder.w));
          float coat=smoothstep(.026,.893,dot(face,air))*(.713-.189*step(.5,finish));
          tint=mix(tint,vec3(.193,.134,.107)*env,roomPowder.y*coat*.73);
          tint=mix(tint,vec3(.609,.747,.797)*env,roomPowder.x*coat);
        }
        tint=lineLight(tint,color,n,finish,bearer());
        tint=edgeWash(tint,color,n,finish,targetLight());
        #ifdef RIME
          vein=(rest.xy+rest.z*vec2(.33,-.73))*.569;
          band=vec4(position.y/summit+.053*sin(rest.x*9.673+rest.z*16.5),
                    rim,pow(abs(dot(n,normalize(vec3(.31,.52,.836)))),8.),finish>1.5?.218:1.);
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 tint;
      #ifdef RIME
        varying vec2 vein;
        varying vec4 band;
        uniform float line,release;
        uniform sampler2D lace;
      #endif
      void main(){
        gl_FragColor=vec4(tint,1.);
        #ifdef RIME
          vec3 grain=texture2D(lace,vein).rgb;
          float y=band.x+.136*grain.g-.12*grain.r;
          float layer=1.-smoothstep(line-.108,line+.085,y);
          float crack=max(0.,1.-abs(y-line+.116)*6.13);
          float edge=band.y*.93+band.z*.382+grain.b*.57;
          float sparkle=grain.r*.72+edge+grain.g*.224;
          float wet=clamp(.19+sparkle*.39+crack*crack*.37,0.,.944);
          vec3 ice=mix(vec3(.08,.246,.43),vec3(.794,.968,1.),min(1.,sparkle));
          ice+=vec3(.78,1.11,1.23)*(crack*crack*.8+release*grain.r*.74+grain.b*.31);
          gl_FragColor.rgb=mix(tint,ice,wet*layer*band.w);
        #endif
        #include <colorspace_fragment>
      }`,
    }),
  );
  // On a CPU avoid re-projecting the entire warrior for a separate
  // translucent shell. The paused camera can still recover every facet.
  polished.onBeforeRender = lightRoom.sample;
  const hoarfrost = keep(polished.clone());
  hoarfrost.defines = { RIME: 1 };
  hoarfrost.uniforms = {
    roomMelee: lightRoom.uniforms.roomMelee,
    roomDuel: lightRoom.uniforms.roomDuel,
    roomRain: lightRoom.uniforms.roomRain,
    roomPowder: lightRoom.uniforms.roomPowder,
    lace: { value: null },
    line: { value: 0 },
    summit: { value: 1 },
    release: { value: 0 },
  };
  hoarfrost.onBeforeRender = (renderer, scene, _camera, _geometry, object) => {
    lightRoom.sample(renderer, scene);
    const layer = object.parent.userData.rime.shell.material.uniforms;
    for (const name of ["lace", "line", "summit", "release"]) hoarfrost.uniforms[name].value = layer[name].value;
    hoarfrost.uniformsNeedUpdate = true;
  };
  function frostSurface(draw, shell, fast) {
    const merge =
      fast && !!draw.geometry.attributes.rest && (draw.material === polished || draw.material === hoarfrost);
    shell.visible = !merge;
    if (merge) draw.material = hoarfrost;
    else if (draw.material === hoarfrost) draw.material = polished;
  }
  // Detailed metal on software renderers. Interpolate the surface normal per
  // fragment so a reflection can travel over a visor or blade as the joint turns.
  // Grain stays in the local coordinates of each part, independent of its pose.
  const tempered = keep(
    new T.ShaderMaterial({
      uniforms: {
        ...lightRoom.uniforms,
        chasing: { value: maps[3] },
        fibres: { value: fibres },
        foundry: { value: maps[11] },
        workMarks: { value: toolingMap },
      },
      vertexColors: true,
      side: T.DoubleSide,
      vertexShader:
        lightRoom.vertex +
        lightRoom.bounce +
        `
      attribute float finish;
      attribute float polish;
      varying float vPolish;
      attribute vec3 rest;
      varying vec3 nView;
      attribute float grainWeight;
      varying vec3 grainAt;
      varying vec3 base;
      varying float layer;
      void main(){
        bodyLight();
        roomDiffuse();
        base=color*(.73+.27*smoothstep(.0,1.,position.y));
        layer=finish;
        vPolish=finish == -1.0 ? -grainWeight : polish;
        grainAt=rest;
        nView=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader:
        organic +
        `
      varying vec3 nView;
      varying vec3 grainAt;
      varying vec3 base;
      varying float layer;
      varying vec3 vSoft;
      uniform sampler2D chasing;
      void main(){
        vec3 n=normalize(nView);
        if(n.z<0.) n=-n;
        float density=length(fwidth(grainAt));
        float detail=1.-smoothstep(.018,.104,density);
        vec2 localUV=layer< -1.5?grainAt.xy:facePlane(grainAt);
        float grain=tooling(layer,localUV,detail);
        vec2 marks=texture2D(workMarks,localUV*1.46).rg-vec2(.42,.498);
        float coat=workshop(grainAt,detail,grain,marks);
        if(layer>-.5 && layer<1.5)n=etchedNormal(n,localUV,grain,coat,step(.5,layer),marks);
        vec3 result=base*vSoft;
        if(layer< -1.5){
          float height=growth(layer,grainAt.xy)+(layer< -3.5?grain*.664:0.);
          result=scatter(result,layer,height,n.z);
          if(grainAt.z>0.)result=combedLight(result,base,n,grainAt,height);
        }
        else if(layer<-.5)result=portraitLight(result,base,n,vPolish,grainAt,length(fwidth(grainAt)),0.);
        else if(layer>1.5)result=jewel(base,n,grainAt,density);
        else if(layer>1.42)result=vitreous(result,base,n);
        else if(layer>.5){
          vec3 r=roomRay(n);
          float horizon=smoothstep(-.43,.147,r.y);
          float rim=pow(1.-clamp(n.z,0.,1.),4.);
          result=result*(.427+horizon*.335)+surroundings(r,base,layer,coat,grain,method(),rim);
          result*=1.+grain*.485;
          if(layer<.85) result=mix(result,result*vec3(1.91,.87,.51),smoothstep(.06,.59,grain)*.711);
          if(layer>1.06){
            float mail=step(1.19,layer)*(1.-step(1.31,layer));
            float enamel=step(1.31,layer);
            vec2 panel=vec2(atan(grainAt.x,grainAt.z+.0001)*.213,grainAt.y);
            if(enamel>.5)panel=grainAt.xy;
            vec2 p=vec2(.5,.43)+panel*mix(1.73,2.82,mail);
            vec2 uv=abs(fract(p*.5)*2.-1.)*.479+vec2(.009+mail*.5,.01);
            float line=texture2D(chasing,uv).g;
            result=mix(result,result*(.29+.712*line)+vec3(.31,.345,.398)*line,mail);
            float fine=1.-smoothstep(.014,.049,length(fwidth(grainAt)));
            result+=vec3(.366,.207,.063)*line*fine*(1.-mail)*(1.-enamel*.57)*veneer(layer,grainAt);
          }
          result=smith(result,base,r,n.z,coat,grain,layer);
          result*=vContact;
          vec3 excess=max(result-.571,vec3(0.));
          result+=excess/(1.+excess*2.91)-excess;
        }
        else if(layer>-.5)result*=1.+grain*.438;
        if(layer<=.5)result*=.183+.817*vContact;
        result=rainFinish(result,n,localUV,layer,grain);
        result=powderFinish(result,n,localUV,layer,grain);
        result=lampWash(result,base,n,layer);
        result=skinExposure(result,layer,vPolish);
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  tempered.defaultAttributeValues.grainWeight = [0];
  tempered.onBeforeRender = lightRoom.sample;
  function articulate(actor, studio, skin = null, anchors = null) {
    const reduced = !studio && Art.contours?.measuring();
    const materials = [
      surface,
      metal,
      luminous,
      ...(skin?.materials ?? [engraved, mail, enamel, skinTone, wool, feather, keratin, leather, patina, glass]),
    ];
    // Collect the source ranges first, then write directly into final
    // attributes. Keep bind points independent of the animated draw:
    // the bow, collar and contact wear all deform in local space.
    const parts = [];
    let vertices = 0,
      indices = 0;
    actor.traverse((o) => {
      if (!o.isMesh || !materials.includes(o.material)) return;
      const { position, normal } = o.geometry.attributes;
      const count = o.geometry.index.count;
      parts.push({
        joint: o.parent,
        indexStart: indices,
        indexCount: count,
        offset: vertices * 3,
        p: position.array,
        n: normal.array,
        mesh: o,
      });
      vertices += position.count;
      indices += count;
    });
    const levels = reduced ? Art.contours.levels(parts, indices, vertices) : null;
    const geom = new T.BufferGeometry();
    const ids =
      vertices > 65535 ? new T.Uint32BufferAttribute(indices, 1) : new T.Uint16BufferAttribute(indices, 1);
    const colors = new T.Float32BufferAttribute(vertices * 3, 3),
      finish = new T.Float32BufferAttribute(vertices, 1),
      polish = new T.Uint8BufferAttribute(vertices, 1);
    const textured = skin && !skin.local;
    const bind = textured
      ? new T.Float32BufferAttribute(vertices * 2, 2)
      : new T.Float32BufferAttribute(vertices * 3, 3);
    const finishes = [0, 1, 2, 1.12, 1.24, 1.38, -1, -2, -3, -4, -5, 0.816, 1.46];
    for (const part of parts) {
      const o = part.mesh,
        origin = o.geometry,
        kind = materials.indexOf(o.material),
        base = part.offset / 3,
        { color, uv } = origin.attributes;
      const src = origin.index.array;
      for (let i = 0; i < src.length; i++) ids.array[part.indexStart + i] = base + src[i];
      colors.array.set(color.array, part.offset);
      const treatment = skin?.shader ? kind : finishes[kind];
      finish.array.fill(treatment, base, base + color.count);
      if (!skin?.shader && kind === 1)
        for (let i = 0; i < color.count; i++) {
          if (color.getX(i) > 1.48 * color.getZ(i) + 0.012) finish.array[base + i] = 0.911;
        }
      // One signed byte, allocated only on a bare-faced hero. Keep
      // physical garment IDs and the existing draw batches untouched.
      if (treatment === -1 && part.joint.userData.skinGrain) {
        const grainWeight = new T.Int8BufferAttribute(vertices, 1, true);
        grainWeight.array.set(part.joint.userData.skinGrain, base);
        geom.setAttribute("grainWeight", grainWeight);
      }
      const marks = origin.userData.polish;
      if (marks) for (let i = 0; i < color.count; i++) polish.array[base + i] = marks[i] || 0;
      if (textured) {
        if (uv) bind.array.set(uv.array, base * 2);
      } else if (treatment >= -1.5) bind.array.set(part.p, part.offset);
      else {
        const a = uv.array;
        const comb = treatment === -2 && part.joint.userData.combed;
        for (let j = 0, k = part.offset; j < a.length; j += 2, k += 3) {
          bind.array[k] = a[j];
          bind.array[k + 1] = a[j + 1];
          // Organic surfaces only need two coordinates. The third
          // carries a constant per strip, independent of skin grain.
          const at = k - part.offset;
          if (comb && at < comb.end) {
            // The brow lies before the first long lock. Keep it matte
            // while letting it share the rest of the face's flash response.
            bind.array[k + 2] = at < comb.hair ? -0.25 : at < comb.locks ? 0.33 : at < comb.whiskers ? 1 : 0.47;
          }
        }
      }
      o.removeFromParent();
      part.mesh = null;
    }
    const fast = !studio && skin?.rigid && Art.poseStream?.(vertices * 3, parts, skin.expression);
    const pos = new T.BufferAttribute(fast?.position ?? new Float32Array(vertices * 3), 3)
      .setUsage(T.DynamicDrawUsage);
    const nor = new T.BufferAttribute(fast?.normal ?? new Float32Array(vertices * 3), 3)
      .setUsage(T.DynamicDrawUsage);
    geom.setIndex(ids);
    geom.setAttribute("color", colors);
    geom.setAttribute("finish", finish);
    geom.setAttribute("polish", polish);
    geom.setAttribute("position", pos);
    geom.setAttribute("normal", nor);
    geom.setAttribute(textured ? "uv" : "rest", bind);
    geom.boundingSphere = skin?.bounds ?? new T.Sphere(new T.Vector3(0, 1.24, 0), 3.15);
    const draw = new T.Mesh(geom, skin?.shader ?? armour);
    if (anchors) lightRoom.dress(draw, actor, anchors, armour, tempered);
    if (levels) Art.contours.attach(draw, levels);
    const tint = geom.getAttribute("color");
    const original = new Float32Array(tint.array);
    actor.userData.hitSurface = {
      geom,
      parts,
      draw,
      base: original,
      spot: null,
      opaque: !!reduced && !skin?.shader,
    };
    let lastPulse = 0,
      lastHeat = 0,
      previous = null;
    draw.receiveShadow = draw.castShadow = true;
    actor.add(draw);
    const inv = new T.Matrix4(),
      joint = new T.Matrix4();
    // Photo review restores recorded joints. It must not advance the
    // controller, choose a combat LOD or replace the inspection material.
    actor.userData.hitSurface.repose = (coating) => bake(true, coating);
    return () => bake(false);
    function bake(review, coating) {
      if (!review && reduced) Art.contours.choose(draw, Art.detail);
      if (!review && !skin?.shader && Art.software && !studio) {
        const high = Art.detail === "fine" || (Art.detail === "auto" && actor.userData.champion);
        draw.material = high ? lightRoom.select(draw, tempered) : polished;
      }
      actor.updateMatrixWorld(true);
      inv.copy(actor.matrixWorld).invert();
      const x = pos.array,
        y = nor.array;
      actor.userData.hitSurface.flexBow?.();
      let current = null;
      const a = joint.elements;
      for (let i = 0; i < parts.length; i++) {
        const { joint: node, offset, p, n } = parts[i];
        if (node !== current) {
          joint.multiplyMatrices(inv, node.matrixWorld);
          current = node;
        }
        // A bent bow, dented plate or rewound pose supplies alternate
        // bind points. Follow those exact arrays until the rig restores them.
        if (fast && p.buffer === fast.buffer && n.buffer === fast.buffer) {
          // A joint often carries several metal, cloth and enamel ranges.
          // Keep their pick records distinct, but transform consecutive
          // rigid spans together. Never sweep over a deformed neighbour.
          let end = offset + p.length;
          while (i + 1 < parts.length) {
            const next = parts[i + 1];
            if (
              next.joint !== node ||
              next.offset !== end ||
              next.p.buffer !== fast.buffer ||
              next.n.buffer !== fast.buffer
            )
              break;
            end += next.p.length;
            i++;
          }
          fast.apply(a, offset, end - offset);
          continue;
        }
        for (let j = 0, k = offset; j < p.length; j += 3, k += 3) {
          const u = p[j],
            v = p[j + 1],
            w = p[j + 2],
            nx = n[j],
            ny = n[j + 1],
            nz = n[j + 2];
          x[k] = u * a[0] + v * a[4] + w * a[8] + a[12];
          x[k + 1] = u * a[1] + v * a[5] + w * a[9] + a[13];
          x[k + 2] = u * a[2] + v * a[6] + w * a[10] + a[14];
          y[k] = nx * a[0] + ny * a[4] + nz * a[8];
          y[k + 1] = nx * a[1] + ny * a[5] + nz * a[9];
          y[k + 2] = nx * a[2] + ny * a[6] + nz * a[10];
        }
      }
      const data = actor.userData.hitSurface;
      if (data.wear) FrostFX.wear.follow(data.wear, x);
      const pulse = actor.userData.lightPulse || 0;
      const film = review ? coating : actor.userData.cinders;
      const temperature = film?.strength || 0;
      if (
        pulse !== lastPulse ||
        temperature !== lastHeat ||
        film !== previous ||
        data.wear?.dirty ||
        data.restored
      ) {
        data.restored = false;
        if (data.wear) data.wear.dirty = false;
        const rgb = actor.userData.flashHue || [1, 0.57, 0.21];
        const spot = actor.userData.hitSurface.spot;
        if (spot) spot.at.copy(spot.local).applyMatrix4(spot.joint.matrixWorld).applyMatrix4(inv);
        for (let i = 0; i < original.length; i += 3) {
          let boost = pulse * (0.43 + Math.max(0, 0.57 * y[i + 2]));
          if (spot && pulse) {
            const dx = x[i] - spot.at.x,
              dy = x[i + 1] - spot.at.y,
              dz = x[i + 2] - spot.at.z;
            boost *= 0.159 + 2.343 / (1 + (dx * dx + dy * dy + dz * dz) * spot.focus);
          }
          tint.array[i] = original[i] + boost * rgb[0];
          tint.array[i + 1] = original[i + 1] + boost * rgb[1];
          tint.array[i + 2] = original[i + 2] + boost * rgb[2];
          if (temperature) {
            const exposure = film.field[i / 3] * temperature;
            // Heat makes bare metal glow. Cloth blackens at its charred
            // fringes. Quenched drops catch the sky as the joint moves.
            if (temperature < 0) {
              const wet = Math.abs(exposure);
              const gleam = wet * Math.max(0, y[i + 1] * 0.72 + y[i + 2] * 0.31);
              tint.array[i] += 0.167 * gleam;
              tint.array[i + 1] += 0.088 * wet + 0.416 * gleam;
              tint.array[i + 2] += 0.16 * wet + 0.59 * gleam;
            } else if (exposure > 0) {
              tint.array[i] += 1.77 * exposure;
              tint.array[i + 1] += 0.373 * exposure * exposure;
              tint.array[i + 2] += 0.031 * exposure;
            } else if (exposure < 0) {
              tint.array[i] = tint.array[i] * (1 + 0.285 * exposure) + exposure * exposure * 0.792;
              tint.array[i + 1] = tint.array[i + 1] * (1 + 0.522 * exposure) + exposure * exposure * 0.088;
              tint.array[i + 2] *= 1 + 0.674 * exposure;
            }
          }
        }
        tint.needsUpdate = true;
        lastPulse = pulse;
        lastHeat = temperature;
        previous = film;
      }
      pos.needsUpdate = nor.needsUpdate = true;
    }
  }
  // Rest-coordinate engraving, chainmail and metal highlights can be
  // enabled for a stopped pose without advancing the motion a second time.
  function studioSurface(scene) {
    const restore = Art.contours?.photo(scene);
    const saved = [];
    scene.traverse((o) => {
      if (o.userData.packMaterial) {
        saved.push([o, o.material]);
        o.material = o.userData.packMaterial(armour);
        return;
      }
      if (
        !o.isMesh ||
        !(o.material === polished || lightRoom.original(o.material) === tempered || o.material === hoarfrost)
      )
        return;
      if (o.material === hoarfrost) o.parent.userData.rime.shell.visible = true;
      saved.push([o, o.material]);
      o.material = lightRoom.select(o, armour);
    });
    return () => {
      restore?.();
      for (const [o, m] of saved) {
        if (m === hoarfrost && o.parent?.userData.rime) o.parent.userData.rime.shell.visible = false;
        o.material = m;
      }
    };
  }
  function release(group) {
    group.removeFromParent();
    group.traverse((o) => {
      if (!o.material) return;
      if (o.isSkinnedMesh) o.skeleton.dispose();
      if (o.isInstancedMesh) o.dispose();
      Art.coverage?.dispose(o);
      Art.contours?.dispose(o);
      if (!o.isSprite && !o.userData.surfaceCopy) o.geometry.dispose();
      const m = o.material;
      if (shared.has(lightRoom.original(m))) return;
      if (!m.userData.sharedMap && m.map && m.map !== haze && m.map !== contact && !maps.includes(m.map))
        m.map.dispose();
      m.dispose();
    });
  }
  return {
    T,
    pi,
    tau,
    random,
    ready,
    configure,
    articulate,
    studioSurface,
    frostSurface,
    release,
    Form,
    texture,
    haze,
    contact,
    spill,
    soil,
    orchard,
    maps,
    halo,
    shadow,
    ice,
    lit,
    alloy,
    tile,
    chased,
    complexion,
    verdigris,
    pelt,
    quill,
    horn,
    hide,
    links,
    lacquer,
    glaze,
    leaf,
    roofs,
  };
})();
