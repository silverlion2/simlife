"use strict";
// The buried port. The district is a real mesh all the way down to the
// quay wall. The grid only controls the walkable footprint. Roofs, lamps,
// trusses, windows, channels and circlets are laid out in world metres.
Art.canals = (() => {
  const { T, Form, pi, tau, alloy, tile, lit, random } = Art,
    C = FrostCatacomb,
    { world: cell, point, column, row, N } = C,
    { sin, cos } = Math;
  const r = cell / 2,
    signs = [-1, 1];
  const gold = alloy(0xe2a858),
    brass = alloy(0xa27540),
    copper = alloy(0x834835),
    blue = alloy(0x3c7378),
    iron = alloy(0x344251),
    black = alloy(0x1d2027);
  const pine = tile(0, 0x885639),
    oak = tile(0, 0x553631),
    bleach = tile(0, 0xb18c68);
  const brick = tile(2, 0x6d7680),
    ash = tile(2, 0x333b48),
    chalk = tile(2, 0xb4a78e);
  const ivory = lit(0xffeca6),
    sunset = lit(0xff9123),
    aqua = lit(0x89f9df);
  const surface = (material, cell, tint = 0xffffff, scale = 1) => ({ material, cell, cols: 2, tint, scale });
  const hues = [
    {
      water: [0x061318, 0x134248, 0x50b9a6],
      mortar: 0x9fbdc3,
      light: 0x78ffdb,
      spire: 0x28505a,
      banner: 0x733b32,
      flag: 0x91b8bb,
    },
    {
      water: [0x190f18, 0x502021, 0xf5782e],
      mortar: 0xae8d8b,
      light: 0xffad44,
      spire: 0x544049,
      banner: 0xa94125,
      flag: 0xc6a293,
    },
    {
      water: [0x0e1226, 0x202948, 0x698ebb],
      mortar: 0xb4acda,
      light: 0x89cbff,
      spire: 0x354375,
      banner: 0x392460,
      flag: 0xbcbed3,
    },
  ];
  // The district spans 103 m from bank to bank. Even the most
  // distant spire must be inside the *toe* of the nearest island.
  // Anchor all three rings in the world so walls can never be hidden
  // by a hill which follows the player around the map.
  function sound(sky) {
    const islands = sky.children.find((node) => node.geometry?.attributes.face);
    islands.scale.set(2.482, 2.156, 2.482);
    islands.position.y = 0.338;
    sky.userData.reach = 384;
    return sky;
  }
  // Preserve a stratified skyline instead of flattening every building
  // beyond the normal arena fog into the same ink. Both rendering paths
  // apply the thin layer of sea smoke in the output colour space.
  const haar = `
    vec3 tidalMist(vec3 rgb, vec3 at, float depth) {
      float distanceBand=smoothstep(23.,114.,depth);
      float eddy=sin(at.z*.256+sin(at.x*.169)*1.57)+.45*sin(dot(at.xz,vec2(.471,.229)));
      float veil=1.-smoothstep(.15,8.59+eddy*1.46,at.y);
      vec3 silver=vec3(.568,.626,.691)+vec3(.033,.036,.046)*eddy;
      float stripe=.23*veil*smoothstep(16.,52.,depth);
      return mix(rgb, silver, .52*distanceBand+stripe);
    }
  `;

  // Derive tiny bevels from the same cracks that are visible in the
  // albedo. Pooled water is locked to the ground under both cameras.
  function materials(n, clock = { value: 0 }) {
    const floor = new T.MeshPhongMaterial({
      map: Art.maps[9],
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 22,
      bumpMap: Art.maps[9],
      bumpScale: 0.104,
      specular: 0x2e323d,
    });
    floor.onBeforeCompile = (shader) => {
      shader.uniforms.tideClock = clock;
      shader.uniforms.waterTint = { value: new T.Color([0x58959d, 0x9c6642, 0x608bc6][n]) };
      shader.vertexShader =
        "varying vec3 vPlace;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvPlace=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader =
        `varying vec3 vPlace; uniform vec3 waterTint; uniform float tideClock;
         float rainHash(vec2 p){
           vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
           q+=dot(q,q.yzx+33.33);
           return fract((q.x+q.y)*q.z);
         }
         float rain(vec2 p){
           vec2 h=floor(p),f=fract(p);f=f*f*(3.-2.*f);
           return mix(mix(rainHash(h),rainHash(h+vec2(1.,0.)),f.x),
           mix(rainHash(h+vec2(0.,1.)),rainHash(h+1.),f.x),f.y);
         }\n` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec2 p=vPlace.xz;
        float b=rain(p*.357);
        float pore=rain(p*3.68)*.6+rain(p*1.389)*.4;
        float rock=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
        float pool=b*.71+pore*.29-.408*rock+.028*rain(p*22.);
        float wet=smoothstep(.526,.706,pool);
        float edge=1.-smoothstep(.004,.021,abs(pool-.65));
        // Damp flags darken before they begin to reflect. As the eye
        // descends, disturbed reflections of windows cross the grooves.
        float nv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        float grazing=pow(1.-nv,2.631);
        float drift=.049*sin(tideClock*.852+p.x*3.312+pore*4.);
        vec3 eye=normalize(cameraPosition-vPlace);
        vec2 mirror=p+eye.xz*(pore+.357)*1.971+vec2(drift,-drift);
        float fenestration=smoothstep(.681,.969,sin(mirror.x*3.64+rain(mirror*.34)*4.11));
        float line=pow(max(0.,cos(mirror.y*16.561+pore*8.726+tideClock*.38)),5.);
        outgoingLight*=mix(.947,1.176,pore)*(1.-wet*.249);
        outgoingLight+=wet*(.018+.486*grazing)*waterTint*(.411+pore+.52*line);
        outgoingLight+=vec3(1.,.523,.226)*wet*fenestration*(.019+.198*grazing)*(.657+.52*line);
        outgoingLight+=edge*waterTint*.026;
        #include <opaque_fragment>
      `,
        );
    };
    const walls = new T.MeshPhongMaterial({
      map: Art.maps[10],
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 12,
      bumpMap: Art.maps[10],
      bumpScale: 0.045,
      specular: 0x222631,
    });
    walls.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        if(vMapUv.x>.505 && vMapUv.y<.495){
          float glass=smoothstep(.09,.37,sampledDiffuseColor.r-sampledDiffuseColor.b);
          outgoingLight+=glass*sampledDiffuseColor.rgb*vec3(1.42,.95,.32);
        }
        #include <opaque_fragment>
      `,
      );
    };
    return { floor, walls };
  }
  function canalBed(time, palette) {
    const shader = new T.ShaderMaterial({
      uniforms: {
        clock: time,
        low: { value: new T.Color(palette.water[0]) },
        tide: { value: new T.Color(palette.water[1]) },
        crest: { value: new T.Color(palette.water[2]) },
      },
      vertexShader: `varying vec3 wPos;
        void main(){wPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);}`,
      fragmentShader: `varying vec3 wPos;
        uniform float clock;
        uniform vec3 low,tide,crest;
        float chop(vec2 p){
          vec2 v=sin(p*vec2(1.,1.33)+p.yx*.27);
          return v.x*v.y;
        }
        void main(){
          float t=clock*.61;
          vec2 p=wPos.xz;
          vec2 k=vec2(p.x*1.89+sin(p.y*.442-t),p.y*3.373+sin(p.x*.591+t));
          float waves=chop(k-vec2(t,t*.451))*.388+chop(k*2.031+t*.774)*.221+chop(k*4.11-t*1.17)*.135;
          float beam=.42+.249*sin(p.y*.61+p.x*.431+waves)-.279*cos(p.x*.68+waves);
          vec3 water=mix(low,tide,clamp(beam+waves*.59,0.,1.));
          float shine=smoothstep(.326,.694,waves)*(.148+.17*beam);
          float glints=smoothstep(.963,1.,cos(p.x*1.379+waves*2.612+sin(p.y*.26)));
          vec3 color=water+shine*crest+vec3(.11,.051,.012)*glints*max(.04,waves+.11);
          if(!isOrthographic){
            float haze=smoothstep(12.,55.,distance(cameraPosition,wPos));
            color=mix(color,tide,haze*.622);
          }
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
      side: T.DoubleSide,
    });
    const m = new T.Mesh(new T.PlaneGeometry(242, 242), shader);
    m.rotation.x = -pi / 2;
    m.position.y = -1.436;
    // Let the solid quay fill depth before shading the water below it.
    m.renderOrder = 1;
    return m;
  }
  const xz = (x, y, z, w, d) => [
    [x - w, y, z + d],
    [x + w, y, z + d],
    [x + w, y, z - d],
    [x - w, y, z - d],
  ];
  const bloom = (tint, scale) => ({ material: Art.spill, tint, scale });
  function flare(f, x, y, z, c, R, level = 0.663) {
    const ink = bloom(c, level);
    f.face(ink, [
      [x - R, y - R, z],
      [x + R, y - R, z],
      [x + R, y + R, z],
      [x - R, y + R, z],
    ]);
    f.face(ink, [
      [x, y - R, z + R],
      [x, y - R, z - R],
      [x, y + R, z - R],
      [x, y + R, z + R],
    ]);
    f.face(bloom(c, level * 0.514), xz(x, y, z, R, R));
  }
  function light(f, x, y, z, c, width = 0.372) {
    const d = width;
    f.rod(black, x, y - d * 0.84, z, d * 1.38, d * 0.231, d * 1.38);
    f.rod(brass, x, y - d * 0.671, z, d * 1.32, d * 0.151, d * 1.32);
    f.rod(lit(c), x, y, z, d, d * 1.187, d);
    f.rod(gold, x, y + d * 0.691, z, d * 1.23, d * 0.166, d * 1.23);
    f.tip(iron, x, y + d * 1.064, z, d * 1.67, d * 0.764, d * 1.67);
    f.orb(gold, x, y + d * 1.56, z, d * 0.342, d * 0.474, d * 0.342);
    for (let i = 0; i < 4; i++)
      f.box(
        brass,
        x + cos((i * pi) / 2 + 0.78) * d * 0.512,
        y,
        z + sin((i * pi) / 2 + 0.78) * d * 0.512,
        d * 0.119,
        d * 1.329,
        d * 0.119,
      );
    flare(f, x, y, z, c, d * 4.937, 0.776);
  }
  function wash(f, x, z, c, range) {
    f.face(bloom(c, 0.493), xz(x, 0.026, z, range, range));
  }
  function soil(s, x, z) {
    let ao = 1;
    for (let j = z; j <= z + 1; j++)
      for (let i = x; i <= x + 1; i++) {
        const n = C.hash(i, j);
        if (!s.tiles[n]) ao -= 0.174;
        else if (s.blocks[n] === 1) ao -= 0.366;
      }
    return (
      (0.81 + 0.154 * sin(x * 0.787 + z * 0.441) + 0.083 * sin(x * 0.446 - z * 1.226)) * Math.max(0.233, ao)
    );
  }
  function flags(f, s, id, m, p) {
    const x = column(id),
      z = row(id),
      { x: X, z: Z } = point(id),
      t = s.tiles[id];
    const q = s.rooms[s.owners[id]];
    const emblem = q && Math.max(Math.abs(q.cx - x), Math.abs(q.cz - z)) <= 1;
    const material = emblem ? 3 : t === 2 ? 1 : t === 3 ? 2 : 0;
    const length = material === 2 ? 2 : material === 1 ? 4 : 3;
    const u = (emblem ? 1 + x - q.cx : x % length) / length;
    const v = 1 - (1 + (emblem ? 1 + z - q.cz : z % length)) / length;
    const l = 1 / length;
    const tint = emblem ? 0xd6c19b : material === 1 ? 0xc9a995 : t === 5 ? 0xbba893 : p.flag;
    f.face(
      surface(m.floor, material, tint, material === 0 ? 0.984 : 1.026),
      xz(X, 0.008, Z, r, r),
      [
        [u, v],
        [u + l, v],
        [u + l, v + l],
        [u, v + l],
      ],
      [soil(s, x - 1, z), soil(s, x, z), soil(s, x, z - 1), soil(s, x - 1, z - 1)],
    );
  }
  const vectors = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  function edges(f, s, id, m, p, rng) {
    const { x, z } = point(id);
    const wood = s.tiles[id] === 2;
    for (let i = 0; i < 4; i++) {
      if (s.tiles[id + C.directions[i]]) continue;
      const [dx, dz] = vectors[i],
        a = x + dx * r,
        b = z + dz * r;
      const w = dx ? 0.258 : cell + 0.013,
        h = dz ? 0.258 : cell + 0.013;
      const X = dz * r,
        Z = -dx * r;
      const shore = surface(m.walls, s.floor === 1 ? 2 : 0, p.mortar);
      f.face(
        shore,
        [
          [a - X, -1.71, b - Z],
          [a + X, -1.71, b + Z],
          [a + X, -0.014, b + Z],
          [a - X, -0.014, b - Z],
        ],
        [
          [0, 0],
          [0.51, 0],
          [0.51, 0.53],
          [0, 0.53],
        ],
        [0.108, 0.108, 0.98, 0.98],
      );
      f.box(wood ? pine : brick, a, -0.086, b, w, 0.242, h);
      const corner = !s.tiles[id + C.directions[(i + 1) % 4]];
      if (wood) {
        f.box(oak, a, -0.593, b, w, 0.79, h);
        if (!corner && rng() > 0.41) {
          const x1 = a + dx * 0.182,
            z1 = b + dz * 0.182;
          f.rod(oak, x1, -0.531, z1, 0.278, 2.42, 0.278);
          f.rod(iron, x1, 0.509, z1, 0.307, 0.127, 0.307);
          f.rod(bleach, x1, 0.679, z1, 0.259, 0.039, 0.259);
        }
      } else if (rng() < 0.614) {
        f.box(ash, a, 0.156, b, w * 1.156, 0.31, h * 1.156);
        f.box(rng() < 0.673 ? brick : chalk, a, 0.323, b, w * 1.253, 0.086, h * 1.253);
      }
      if (rng() < 0.126) {
        const offset = rng() - 0.5;
        f.rock(
          ash,
          a + dx * 0.288 + X * offset,
          -1.371,
          b + dz * 0.288 + Z * offset,
          0.724,
          1.136,
          0.842,
          rng(),
          i,
          rng(),
        );
      }
    }
  }
  function barrel(f, x, y, z, k = 1) {
    f.sweep(
      pine,
      [
        [x, y, z, 0.276 * k],
        [x, y + 0.459 * k, z, 0.341 * k],
        [x, y + 0.864 * k, z, 0.276 * k],
      ],
      9,
    );
    for (const a of [0.116, 0.72]) f.rod(iron, x, y + a * k, z, 0.642 * k, 0.071 * k, 0.642 * k);
    f.rod(bleach, x, y + 0.861 * k, z, 0.555 * k, 0.053 * k, 0.555 * k);
    f.box(oak, x, y + 0.894 * k, z, k * 0.34, 0.038, k * 0.086, 0.0, x);
  }
  function crate(f, x, y, z, k, rot = 0) {
    f.box(pine, x, y + k / 2, z, k, k, k, 0, rot);
    const a = k * 0.469,
      b = k * 0.092;
    for (const i of signs)
      for (const j of signs) {
        f.box(bleach, x + a * i, y + k / 2, z + a * j, b, k * 1.019, b);
        f.box(oak, x, y + k * 0.5 + i * a, z + a * j, k * 1.096, b, b);
      }
    for (const i of signs) {
      f.beam(bleach, [x - a, y + 0.021, z + i * a], [x + a, y + k, z + i * a], b, b);
      f.box(iron, x + a * i * 0.551, y + k + 0.018, z, b, 0.036, k * 1.112);
    }
  }
  function columnBase(f, p, x, z, h, w = 0.89) {
    for (const [y, k, a, m] of [
      [0.147, 1.464, 0.329, ash],
      [0.391, 1.283, 0.186, brick],
      [0.581, 1.11, 0.186, brass],
      [h - 0.22, 1.26, 0.274, brick],
      [h, 1.523, 0.178, ash],
    ]) {
      f.box(m, x, y, z, w * k, a, w * k);
    }
    f.rod(brick, x, h * 0.5, z, w, h, w);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      f.box(
        i % 2 ? iron : chalk,
        x + w * 0.421 * sin(a),
        h / 2,
        z + w * 0.421 * cos(a),
        w * 0.148,
        h - 0.614,
        w * 0.223,
        0,
        a,
      );
    }
    f.rod(brass, x, h - 0.445, z, w * 1.171, 0.098, w * 1.171);
    f.rod(lit(p.light), x, h - 0.549, z, w * 1.038, 0.056, w * 1.038);
  }
  function cover(f, p, s, q, m, rng) {
    const { x, z } = q;
    if (q.kind === 1) {
      const h = s.floor === 2 ? 2.881 : 1.88 + rng() * 0.591;
      columnBase(f, p, x, z, h, 0.872);
      if (q.id % 3 === 0) light(f, x, h + 0.423, z, s.floor === 0 ? 0xffc652 : p.light, 0.361);
      else f.tip(iron, x, h + 0.281, z, 0.693, 0.581, 0.693);
    } else if (q.kind !== 2) {
      for (let i = 0; i < 7; i++) {
        const y = i * 0.197;
        const k = 1 - 0.079 * i;
        f.rock(
          rng() < 0.317 ? brick : ash,
          x + sin(i * 1.51) * 0.32,
          y,
          z + cos(i * 1.4) * 0.319,
          k * 1.351,
          k * 1.131,
          k * 1.16,
          rng(),
          rng() * 3,
          rng() * 0.663,
        );
      }
      if (s.floor === 1) {
        f.box(surface(m.walls, 2, 0x9d8576), x, 0.958, z + 0.187, 1.381, 1.182, 0.721, 0.114, 0.22, 0.134);
      } else if (s.floor === 2) {
        for (let i = -1; i <= 1; i++)
          f.tip(
            Art.ice(0xadf6ff),
            x + 0.301 * i,
            1,
            z + 0.243,
            0.572,
            2.18 - 0.531 * Math.abs(i),
            0.652,
            0.117,
            0,
            -0.278 * i,
          );
      }
    }
  }
  // An irregular roof line is more legible than a row of identical
  // cubes. The maximum eave height comes from the distance to the next
  // street to the north, so roofs do not cover the walkable bank.
  function house(f, p, m, x, z, w, d, h, n, rng) {
    const gable = n !== 1 && rng() < 0.59;
    const church = n === 2 || rng() < 0.117;
    const works = n === 1;
    const body = surface(m.walls, church ? 3 : works ? 2 : 1, n === 1 ? 0xbca090 : 0xc0ae99);
    const footing = surface(m.walls, 0, p.mortar);
    const eave = h * (works ? 0.81 : church ? 0.671 : 0.628);
    f.box(footing, x, -0.617, z, w + 0.131, 2.449, d + 0.131);
    f.box(ash, x, 0.601, z, w + 0.212, 0.272, d + 0.212);
    const layers = eave > 6 ? 2 : 1;
    const rise = (eave - 0.621) / layers;
    const endZ = z + d / 2;
    const trim = works ? brass : oak;
    for (let j = 0; j < layers; j++) {
      const b = 0.64 + rise * j;
      f.box(body, x, b + rise * 0.5, z, w, rise, d);
      f.box(trim, x, b + 0.065, z, w + 0.218, 0.185, d + 0.218);
      if (!works && !church) {
        const gap = w * 0.233;
        for (const a of signs) {
          const y = b + rise * 0.527,
            u = x + gap * a;
          f.box(oak, u, y, endZ + 0.062, w * 0.214, rise * 0.577, 0.127);
          f.box(rng() < 0.586 ? lit(0xffa148) : 0x172533, u, y, endZ + 0.141, w * 0.16, rise * 0.486, 0.042);
          f.box(oak, u, y, endZ + 0.184, w * 0.035, rise * 0.539, 0.071);
          f.box(oak, u, y, endZ + 0.187, w * 0.196, rise * 0.043, 0.061);
          f.box(brick, u, y - rise * 0.265, endZ + 0.187, w * 0.249, rise * 0.078, 0.334);
        }
      }
    }
    for (const a of signs)
      for (const b of signs)
        f.box(
          church ? chalk : trim,
          x + a * w * 0.483,
          eave * 0.5,
          z + b * d * 0.483,
          0.212,
          eave + 0.175,
          0.212,
        );
    f.box(ash, x, eave, z, w + 0.369, 0.224, d + 0.336);
    const height = h - eave;
    if (works) {
      for (let j = -1; j <= 1; j++) {
        const u = x + j * w * 0.301;
        f.rod(iron, u, eave + height * 0.363, z, w * 0.212, height * 0.931, w * 0.212);
        f.rod(brass, u, eave + height * 0.768, z, w * 0.221, height * 0.196, w * 0.221);
        f.rod(lit(0xe76725), u, eave + height * 0.881, z, w * 0.146, 0.081, w * 0.146);
        f.beam(copper, [u, eave - 0.537, endZ + 0.214], [u, -1.151, endZ + 0.214], 0.225, 0.225, true);
      }
      for (const y of [0.972, eave - 0.297]) f.box(brass, x, y, endZ + 0.226, w + 0.326, 0.115, 0.358);
      return;
    }
    const roof = tile(1, rng() < 0.212 ? p.banner : p.spire, 1.093);
    const l = x - w * 0.557,
      right = x + w * 0.557,
      north = z - d * 0.566,
      south = z + d * 0.566;
    const a = [l, eave, south],
      b = [right, eave, south],
      c = [right, eave, north],
      u = [l, eave, north],
      top = [x, h, z];
    if (gable && !church) {
      const q = [x, h, north],
        v = [x, h, south];
      f.face(roof, [a, v, q, u]);
      f.face(roof, [v, b, c, q]);
      f.face(body, [a, b, v]);
      f.face(body, [c, u, q]);
      for (const t of [a, b]) f.beam(oak, t, v, 0.184);
      f.beam(oak, q, v, 0.173);
      f.beam(oak, [x, eave, south], v, 0.166);
      f.box(footing, x + w * 0.261, h - 0.718, z - 0.341, 0.514, 1.64, 0.591);
      f.box(ash, x + w * 0.261, h + 0.117, z - 0.341, 0.672, 0.194, 0.671);
    } else {
      for (const [i, j] of [
        [a, b],
        [b, c],
        [c, u],
        [u, a],
      ]) {
        f.face(
          roof,
          [i, j, top],
          [
            [0, 0],
            [1, 0],
            [0.5, 1],
          ],
        );
        f.beam(church ? brass : iron, i, top, 0.124);
      }
      f.rod(brass, x, h + 0.244, z, 0.118, 0.824, 0.118);
      f.tip(gold, x, h + 0.766, z, 0.271, 0.541, 0.271);
    }
    if (church) {
      for (const a of signs) {
        const u = x + a * w * 0.456;
        f.box(footing, u, eave * 0.395, endZ + 0.434, 0.382, eave * 0.866, 0.94);
        f.tip(chalk, u, eave * 0.917, endZ + 0.43, 0.62, eave * 0.285, 1.26);
      }
    }
  }
  function skyline(s, m, p, rng) {
    const occupied = new Uint8Array(C.tiles);
    const f = new Form();
    const reach = (x, z, w, d) => {
      let top = 8;
      for (let i = x - 1; i <= x + w; i++)
        for (let j = z; j < z + d; j++) {
          const id = C.hash(i, j);
          if (occupied[id] || s.tiles[id]) return 0;
        }
      for (let i = x - 1; i <= x + w; i++)
        for (let j = 1; j <= 8 && z - j >= 0; j++) if (s.tiles[C.hash(i, z - j)]) top = Math.min(top, j - 1);
      return Math.min(11, (top + d * 0.416) * cell * 0.711);
    };
    for (let k = 0; k < 736; k++) {
      const w = 2 + Math.floor(rng() * 3),
        d = 2 + Math.floor(rng() * 2);
      const x = 1 + Math.floor(rng() * (N - 1 - w)),
        z = Math.floor(rng() * (N - d - 1));
      const high = reach(x, z, w, d);
      if (high < 3.621) continue;
      const X = C.axis(x + (w - 1) * 0.5),
        Z = C.axis(z + (d - 1) * 0.5);
      const keep = s.rooms[C.keep];
      if (Math.abs(X - keep.x) < 16.67 && Z < keep.z - 8.881) continue;
      const height = Math.min(high, cell * w * (1.002 + rng() * 1.184));
      house(f, p, m, X, Z, w * cell - 0.394, cell * d - 0.372, height, s.floor, rng);
      for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) occupied[C.hash(i, j)] = 1;
    }
    for (let i = -10; i <= 10; i++) {
      const x = i * 5.749 + rng();
      house(
        f,
        p,
        m,
        x,
        -(Math.abs(i) < 4 ? 62 : 58) - rng() * 3.1,
        4.265 + rng(),
        4.76,
        6.51 + Math.pow(rng(), 2) * 13,
        s.floor,
        rng,
      );
      if (Math.abs(i) < 10)
        for (const a of signs) {
          house(f, p, m, a * (57 + 2 * rng()), x, 5.001, 5.127, 6.03 + rng() * 7.93, s.floor, rng);
        }
    }
    return f.bake();
  }
  function arch(f, p, x, z, wide, height, major = false) {
    const gate = wide,
      height0 = height,
      rise = wide * 1.054;
    const dx = major ? 0.686 : 0.444;
    for (const side of signs) {
      const X = x + side * (wide + dx * 0.5);
      columnBase(f, p, X, z, height, dx * 1.58);
      f.box(brick, X, height + 0.02, z, dx * 2.27, 0.296, dx * 2.33);
      f.box(chalk, X, height + 0.191, z, dx * 2.396, 0.137, dx * 2.431);
      for (let j = 0; j < 12; j++) {
        const k = (j * pi) / 24,
          l = ((j + 1) * pi) / 24;
        const a = x + side * gate * cos(k),
          b = x + side * gate * cos(l);
        const u = height0 + rise * sin(k),
          v = height0 + rise * sin(l);
        f.beam(j % 2 ? brick : ash, [a, u, z], [b, v, z], dx, dx * 1.79);
        f.beam(brass, [a, u, z + dx * 0.931], [b, v, z + dx * 0.931], 0.089, 0.108);
      }
      if (major) {
        f.box(brick, X, height + 0.842, z, 0.806, 1.669, 0.816);
        f.tip(blue, X, height + 2.029, z, 1.1, 1.682, 1.092);
      }
      light(f, X, height * 0.696, z + dx * 1.142, major ? 0xffbc4d : p.light, 0.338);
    }
    f.box(brass, x, height + rise, z, 0.817, 0.918, dx * 2.343, 0, 0, 0.179);
    f.light(p.light, x, height + rise, z + dx * 1.241, 0.367, 0.387, 0.146, 0, 0, 0.785);
    flare(f, x, height + rise, z + dx * 1.33, p.light, 1.624, 0.538);
  }
  function scene(g) {
    const d = g.delve,
      s = d.map,
      p = hues[s.floor],
      time = { value: 0 },
      m = materials(s.floor, time),
      rng = random(s.seed ^ 412324);
    const root = new T.Group();
    root.userData.seaTime = time;
    root.add(canalBed(time, p), skyline(s, m, p, rng));
    const f = new Form();
    for (let i = 0; i < C.tiles; i++) {
      if (!s.tiles[i]) continue;
      flags(f, s, i, m, p);
      edges(f, s, i, m, p, rng);
    }
    for (const q of s.columns) cover(f, p, s, q, m, rng);
    for (const b of s.bridges) {
      if (b.a === C.keep) {
        arch(f, p, b.x, b.z, 2.398, 3.471, true);
        continue;
      }
      if (b.vertical && b.r === 1 && rng() < 0.329) {
        const x = C.cell(b.x),
          z = C.cell(b.z);
        if (!s.tiles[C.hash(x - 2, z)] && !s.tiles[C.hash(x + 2, z)])
          arch(f, p, b.x, b.z, r * 3 + 0.097, 2.667);
      }
    }
    for (const room of s.rooms) {
      const n = room.id;
      const z = room.z;
      for (const side of signs) {
        const x = room.x + side * (room.rx + 0.167) * cell;
        const b = z - 2.689;
        if (C.free(s, C.index(x + side * r, b))) continue;
        const color = n % 2 || s.floor === 1 ? 0xffb659 : p.light;
        f.rod(iron, x, 1.006, b, 0.161, 2.128, 0.161);
        f.rod(brass, x, 0.327, b, 0.309, 0.622, 0.309);
        light(f, x, 2.414, b, color, 0.452);
        wash(f, x - side * 0.381, b, color, 3.751);
      }
    }
    root.add(f.bake(), Art.precinct.square(s, m, p));
    return root;
  }
  return { scene, materials, flare, wash, light, columnBase, barrel, crate, arch, hues, surface, sound, haar };
})();
