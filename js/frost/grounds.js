"use strict";
// The back edge is -Z. Each workshop-sized planter is one patch in the
// ordinary 5×5 construction batch, including its furniture and blossoms.
Art.grounds = (() => {
  const { T, pi, tau, tile, alloy, random } = Art,
    B = FrostBorough,
    { granite, cut, post, oak, pine, iron, trim, bronze } = Art.townKit;
  const { sin, cos, min, max } = Math,
    both = [-1, 1],
    span = 3.72,
    half = span / 2,
    ground = 0.024;
  const wood = tile(0, 0xc49761),
    bark = tile(0, 0x745136),
    heel = tile(4, 0x665747),
    cliff = tile(4, 0x859399),
    pale = tile(4, 0xf9ecce),
    soil = tile(4, 0x60412b),
    moss = tile(4, 0x769258),
    gold = alloy(0xe4bc69),
    patina = alloy(0x659790),
    green = alloy(0x376764),
    copper = alloy(0xb4794b);
  const colours = [0xe2654a, 0x4ebba3, 0x739adb, 0xba6fbd, 0xeebd55, 0x63a460];
  const petals = [0xf46951, 0xf9f4c1, 0x7297f3, 0xe783df, 0xffc337, 0xeaf6da];
  const sandstone = [0xe6b598, 0xc5d5be, 0xc8cdd3, 0xdababe, 0xe2c899, 0xd3cfb1];
  const shingle = [0xc89880, 0x9aafa2, 0x98a3b0, 0xc6a8ac, 0xc9b097, 0xa4b29c];
  const tint = [0xb2d7a1, 0x9cbc71, 0xe9ad72, 0xc4d5ec];
  const time = { value: 0 };
  const code = (t) => t.craft || "000000000";
  // Return the connected edges in the *local* north, east, south, west
  // order. A rotated half of a pond must lose exactly the shared bank.
  function links(t, cells) {
    const style = code(t)[0];
    if (style !== "4" && style !== "3") return 0;
    let bits = 0;
    for (let i = 0; i < 4; i++) {
      const across = cells?.[B.around[t.at]?.[(i + 4 - (t.r || 0)) % 4]];
      if (across?.k === 21 && code(across)[0] === style) bits |= 1 << i;
    }
    return bits;
  }

  // One additional draw for any mixture of dry paving, ice and water.
  // Course spacing and fault lines refer to metres, not quad UV, so
  // rotated slabs and a four-way crossing never reset the water image.
  const beds = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 49,
    specular: 0x6a706f,
  });
  function face(id, tint) {
    return { material: beds, polish: id, tint };
  }
  const wave = face(4, 0x335d69),
    jet = face(6, 0x83bac6);
  function shade(shader) {
    shader.uniforms.groundsTime = time;
    shader.vertexShader =
      "attribute float court; varying vec4 garden;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngarden=vec4(position,court);",
      );
    shader.fragmentShader =
      `
      varying vec4 garden;
      uniform float groundsTime;
      float bedHash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1681,.1799,.1139));
        a+=dot(a,a.yxz+17.71);
        return fract((a.x+a.y)*a.z);
      }
      float graniteNoise(vec2 p){
        vec2 i=floor(p), x=fract(p);
        x=x*x*(3.-2.*x);
        return mix(mix(bedHash(i),bedHash(i+vec2(1.,0.)),x.x),
                   mix(bedHash(i+vec2(0.,1.)),bedHash(i+1.),x.x),x.y);
      }
      // Distance and mineral tint of a single water-smoothed cobble.
      vec2 shingleBed(vec2 p) {
        vec2 k=floor(p),f=fract(p);
        vec2 nearRock=vec2(3.,.5);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 q=vec2(float(x),float(y));
          float r=bedHash(k+q);
          vec2 d=q+vec2(.21)+vec2(r,bedHash(k+q+4.52))*.58-f;
          float v=dot(d,d)*(.88+.24*bedHash(k+q+11.2));
          if(v<nearRock.x) nearRock=vec2(v,r);
        }
        return nearRock;
      }
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec2 p=garden.xz;
      float type=floor(garden.w+.5);
      float grain=graniteNoise(p*7.23);
      float small=graniteNoise(p*59.2);
      float stone=grain*.56+small*.44;
      float bump=0.;
      float liquid=0.;
      float ripple=0.;
      float isJet=0.;
      float detail=1.-smoothstep(.027,.137,length(fwidth(p)));
      if(type==4. || type==6.) {
        liquid=1.;
        isJet=step(5.,type);
        #if COURT_SEASON == 3
          float tick=0.;
          vec3 baseTint=vec3(.722,.807,.931);
        #else
          float tick=groundsTime;
          vec3 baseTint=vec3(1.);
        #endif
        vec2 side=p+vec2(.089,-.073)*tick;
        float bank=graniteNoise(side*1.73);
        float depth=graniteNoise(p*.73+1.86*bank);
        float kelp=smoothstep(.38,.92,graniteNoise(p*1.47+.41*stone));
        vec2 ring=side*vec2(7.87,19.72)+vec2(2.81,2.16)*depth+2.6*bank;
        float echo=sin(ring.y+.57*sin(ring.x)+.56*tick);
        float glint=sin(.76*ring.x+ring.y-tick+grain*4.46);
        ripple=.53*echo+.39*glint+.31*grain;
        bump=.18*ripple+.58*bank;
        diffuseColor.rgb*=baseTint*(.52+.71*depth+.24*ripple+.23*bank)*mix(vec3(.73,.8,1.11),vec3(.92,1.24,.85),kelp);
        float foam=smoothstep(.862,1.14,ripple)*(.21+.79*detail);
        if(type>5.)foam+=.173*(1.+sin(37.*garden.y+tick*9.4+dot(p,vec2(5.76,9.27))));
        diffuseColor.rgb+=vec3(.239,.412,.466)*foam;
        #if COURT_SEASON == 3
          float frost=graniteNoise(p*2.98+bank*.44);
          diffuseColor.rgb=mix(diffuseColor.rgb,baseTint,.32+.173*stone+.17*frost);
          liquid=.66;
        #endif
      } else {
        if(type==1.||type==3.){
          vec2 block=p*vec2(1.613,3.226);
          block.x+=.5*mod(floor(block.y),2.);
          float grit=bedHash(floor(block));
          vec2 tile=abs(fract(block)-.5);
          float bevel=min(.5-tile.x,(.5-tile.y)*.51);
          float edge=smoothstep(.002,.035,bevel+.017*(stone-.5));
          bump=edge*.48+.116*grain+.123*small;
          diffuseColor.rgb*=vec3(.774+grit*.351,.76+grit*.272,.738+grit*.22)*(.732+.32*stone)*(.61+.39*edge);
        }else {
          vec2 v=shingleBed(p*(type==2.?vec2(16.2,20.6):vec2(5.3,7.17)));
          float pebble=1.-smoothstep(.109,.296,v.x+.08*(small-.5));
          float relief=type==2.?detail:1.;
          bump=.122*grain+relief*(.38*pebble+.07*small);
          vec3 ore=mix(vec3(.654,.723,.822),vec3(1.281,1.154,1.042),v.y);
          diffuseColor.rgb*=mix(vec3(.88),ore*(.467+.599*pebble),relief)*(.627+.59*stone);
        }
        #if COURT_SEASON == 3
          float snow=smoothstep(.493,.691,.464*graniteNoise(p*1.22)+.536*stone);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.684,.729,.812),snow*.83);
        #endif
      }
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      #include <normal_fragment_maps>
      vec2 stroke=vec2(dFdx(bump),dFdy(bump));
      normal=normalize(normal+vec3(stroke,0.)*(.219+.216*liquid));
    `,
        )
        .replace(
          "#include <specularmap_fragment>",
          `
      #include <specularmap_fragment>
      specularStrength*=.081+.36*liquid;
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      float edgeLight=isOrthographic?.063:pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
      outgoingLight+=liquid*(.064+.046*ripple+.081*isJet+.16*edgeLight)*vec3(.226,.421,.476);
      #include <opaque_fragment>
    `,
        );
  }
  function finish(group, season = 0) {
    const mesh = group.children.find((o) => o.material === beds);
    if (!mesh) return;
    const g = mesh.geometry,
      tags = g.userData.polish;
    g.setAttribute("court", new T.BufferAttribute(Uint8Array.from(tags || []), 1));
    delete g.userData.polish;
    const material = beds.clone();
    material.defines = { COURT_SEASON: season };
    material.onBeforeCompile = shade;
    mesh.material = material;
  }
  // A narrow engraved rose in the paving stays outside the foundation
  // of any centerpiece. Each of the eight rays has two differently cut faces.
  function compass(f, colour) {
    const p = (a, r, y = 0.029) => [r * sin(a), y, r * cos(a)];
    function ring(mat, r, w, n) {
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          b = (tau * (i + 1)) / n;
        f.face(mat, [p(a, r), p(b, r), p(b, r - w), p(a, r - w)]);
      }
    }
    ring(bronze, 1.581, 0.024, 40);
    ring(gold, 1.478, 0.018, 40);
    ring(green, 1.024, 0.087, 32);
    ring(trim, 0.938, 0.026, 32);
    const paint = alloy(colour);
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 8,
        l = i % 2 ? 0.918 : i % 4 === 0 ? 1.479 : 1.294;
      const tip = p(a, l, 0.034),
        core = p(a, 0.098, 0.034);
      f.face(i % 2 ? copper : paint, [core, p(a + 0.189, 0.549, 0.034), tip]);
      f.face(i % 2 ? gold : green, [core, tip, p(a - 0.189, 0.549, 0.034)]);
      if (i % 4) f.face(paint, [p(a, 1.548), p(a + 0.024, 1.506), p(a, 1.488), p(a - 0.024, 1.506)]);
    }
  }
  function kerb(f, side, linked) {
    const a = (side * pi) / 2,
      u = cos(a),
      v = sin(a);
    const first = side % 2 && !(linked & (side === 3 ? 4 : 1)) ? 0.147 : 0;
    const last = side % 2 && !(linked & (side === 3 ? 1 : 4)) ? 0.147 : 0;
    const stride = (span - first - last) / 7;
    for (let j = 0; j < 7; j++) {
      const x = -half + first + (j + 0.5) * stride,
        z = half - 0.073;
      f.box(
        (j + side) % 3 ? cut : granite,
        x * u + v * z,
        0.043,
        x * v - u * z,
        stride - 0.009,
        0.096,
        0.146,
        0,
        -a,
      );
    }
  }
  // Sprays, stems and seed heads are real crossed facets. The same atlas
  // as the town orchards supplies cut-out foliage between thick branches.
  function spray(f, kind, paint, x, y, z, w, h, angle, lean = 0, needles = false) {
    const u = cos(angle),
      v = sin(angle),
      dx = 0.5 * w * u,
      dz = 0.5 * w * v;
    const tx = x - lean * v,
      tz = z + lean * u;
    f.face(
      needles ? Art.leaf(kind, paint) : { material: Art.orchard, cell: kind, tint: paint },
      [
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [tx + dx, y + h, tz + dz],
        [tx - dx, y + h, tz - dz],
      ],
      undefined,
      [0.58, 0.61, 1, 0.94],
    );
  }
  function flower(f, paint, x, y, z, r, a) {
    const p = (angle, d, h) => [x + r * d * sin(angle), y + h * r, z + r * d * cos(angle)];
    for (let i = 0; i < 5; i++) {
      const v = a + (i * tau) / 5,
        h = 0.27 + 0.46 * sin(v);
      f.face(
        paint,
        [[x, y - 0.17 * r, z], p(v - 0.51, 0.87, h), p(v, 1.09, h + 0.14), p(v + 0.51, 0.87, h)],
        undefined,
        [0.39, 0.88, 1, 0.84],
      );
    }
    f.face(0xffd654, [p(a, 0.362, 0.08), p(a + 2.09, 0.362, 0.16), p(a + 4.18, 0.37, 0.12)]);
  }
  function bouquet(q, x, y, z, size, seed) {
    const { f, c, winter, fast } = q,
      n = fast ? 4 : 7;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.56 + seed;
      spray(f, 0, winter ? 0x99afaa : 0xc7da93, x, y, z, 0.391 * size, 0.267 * size, a, 0.135 * size);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed,
        r = (0.034 + (0.14 * i) / n) * size,
        h = (0.307 + 0.052 * sin(a * 3)) * size;
      const u = x + r * cos(a),
        v = z + r * sin(a);
      if (!fast)
        f.face(0x487131, [
          [x, y, z],
          [u + 0.011, y + h, v],
          [u - 0.012, y + h, v + 0.014],
        ]);
      flower(
        f,
        winter ? (i % 3 ? 0xe9331d : 0xe7f7ee) : i % 4 ? petals[c] : 0xffefc5,
        u,
        y + h,
        v,
        size * (winter ? 0.031 : 0.052 + 0.019 * sin(i)),
        a,
      );
    }
  }
  function shrub(q, x, y, z, w, h, seed) {
    const { f, season, winter } = q,
      leaf = [0xafd677, 0x7bba62, 0xdf8440, 0x75957b][season];
    f.rock(winter ? 0x3c584c : 0x445e2e, x, y + h * 0.38, z, w * 0.53, h * 0.651, w * 0.52, 0, seed);
    for (let n = 0; n < 6; n++) {
      const a = seed + n * 2.4;
      spray(
        f,
        n === 2 && season === 0 ? 1 : 0,
        n === 2 && season === 0 ? 0xffffff : leaf,
        x - 0.3 * w * sin(a),
        y + 0.056 * h,
        z + 0.3 * w * cos(a),
        w * 0.79,
        h * (0.83 + 0.11 * sin(a * 3)),
        a,
        (n % 2 ? -0.32 : -0.117) * w,
      );
    }
    if (winter) f.rock(0xd5e6ee, x, y + 0.765 * h, z, w * 0.74, h * 0.22, w * 0.6, 0.03, seed, -0.11);
  }
  function rockery(q, x, y, z, s, seed) {
    const { f, winter } = q;
    f.rock(heel, x, y + 0.103 * s, z, 0.526 * s, 0.331 * s, 0.38 * s, 0.167, seed);
    f.rock(cliff, x - 0.038 * s, y + 0.221 * s, z, 0.387 * s, 0.523 * s, 0.352 * s, -0.26, seed, -0.329);
    f.rock(
      winter ? 0xd5e6ed : moss,
      x - 0.02 * s,
      y + 0.391 * s,
      z - 0.013 * s,
      0.329 * s,
      0.116 * s,
      0.311 * s,
      -0.28,
      seed,
      -0.208,
    );
    f.rock(granite, x + 0.176 * s, y + 0.09 * s, z + 0.064 * s, 0.251 * s, 0.189 * s, 0.254 * s, 0.14, seed);
    spray(f, 0, winter ? 0xa2adab : 0xb9c884, x - 0.197 * s, y, z + 0.096 * s, 0.174 * s, 0.19 * s, seed);
  }
  function bench(q, x, y, z, dir) {
    const { f, col } = q;
    for (const i of both) {
      const u = x + i * 0.387;
      for (const j of both) {
        f.beam(iron, [u, y + 0.002, z + dir * 0.171 * j], [u, y + 0.358, z + dir * 0.13 * j], 0.046);
        f.box(bronze, u, y + 0.033, z + dir * 0.17 * j, 0.069, 0.065, 0.073);
      }
      f.box(iron, u, y + 0.355, z, 0.056, 0.051, 0.423);
      f.beam(iron, [u, y + 0.325, z - dir * 0.162], [u, y + 0.82, z - dir * 0.259], 0.04);
      if (!q.fast)
        f.sweep(
          iron,
          [
            [u, y + 0.374, z + dir * 0.126, 0.019],
            [u, y + 0.563, z + dir * 0.13, 0.022],
            [u, y + 0.594, z + dir * 0.065, 0.021],
            [u, y + 0.59, z - dir * 0.205, 0.019],
          ],
          5,
        );
    }
    for (let j = -1; j <= 1; j++) f.box(j ? pine : wood, x, y + 0.389, z + j * 0.139, 1.057, 0.05, 0.129);
    for (let i = 0; i < 2; i++) {
      f.box(
        i ? col : wood,
        x,
        y + 0.591 + i * 0.146,
        z - dir * (0.178 + 0.028 * i),
        1.061,
        0.122,
        0.044,
        -0.195 * dir,
      );
      if (!q.fast)
        for (const side of both)
          f.rock(
            gold,
            x + side * 0.386,
            y + 0.591 + i * 0.146,
            z - dir * (0.155 + 0.028 * i),
            0.035,
            0.034,
            0.019,
          );
    }
  }
  function cypress(q, x, y, z, s, seed) {
    const { f, winter } = q;
    f.box(bark, x, y + 0.224 * s, z, 0.087, 0.452 * s, 0.086);
    for (let n = 0; n < 4; n++) {
      const a = seed + n * 1.694,
        v = y + (0.127 + 0.258 * n) * s,
        w = 0.613 - 0.077 * n;
      const paint = winter ? 0x49635b : [0x32503c, 0x426339, 0x496d42, 0x5e8242][n];
      f.rock(paint, x, v + 0.259 * s, z, w * 0.533, 0.546 * s, w * 0.56, 0.03, a);
      for (let j = 0; j < 6; j++) {
        const t = a + (j * tau) / 6,
          r = w * 0.316;
        spray(
          f,
          winter ? 1 : 0,
          winter ? 0xd9efee : 0xc5e7ad,
          x - r * sin(t),
          v,
          z + r * cos(t),
          w * 0.761,
          0.537 * s,
          t,
          -r * 0.748,
          true,
        );
      }
      if (n === 3)
        for (let j = 0; j < 3; j++)
          spray(
            f,
            winter ? 1 : 0,
            0xdbe6be,
            x,
            v + 0.19 * s,
            z,
            0.39,
            0.563 * s,
            a + (j * pi) / 3,
            0.025,
            true,
          );
      if (winter) f.rock(0xc9dae3, x, v + 0.424 * s, z, w * 0.825, 0.187 * s, w * 0.8, 0.043, a, -0.16);
    }
  }
  function ornament(q, k, i) {
    const { f, kit, col, wet } = q;
    const x = ((i % 3) - 1) * 1.197,
      z = i < 3 ? -1.177 : 1.229,
      y = wet ? 0.117 : 0.022;
    const seed = i * 0.746 + q.seed;
    // Keep the middle of a street-facing arcade visible behind large pots.
    const s = i === 4 && q.center ? 0.72 : 1;
    if (wet) {
      if (k === 3 || k === 1) f.box(cut, x, y * 0.5, z, k === 3 ? 1.117 : 0.936, y, 0.563);
      else
        f.turn(
          cut,
          x,
          0,
          z,
          [
            [0.006, 0.318],
            [0.083, 0.329],
            [y, 0.282],
            [y, 0.001],
          ],
          1,
          8,
        );
    }
    if (k === 1) {
      f.box(soil, x, y + 0.04, z, 0.842, 0.089, 0.405);
      for (const side of both) {
        f.box(oak, x, y + 0.058, z + side * 0.214, 0.903, 0.117, 0.036);
        f.box(wood, x + side * 0.435, y + 0.057, z, 0.048, 0.113, 0.398);
        bouquet(q, x + side * 0.193, y + 0.078, z, 0.877, seed + side);
      }
    } else if (k === 2) shrub(q, x, y, z, 0.673, 0.697, seed);
    else if (k === 3) bench(q, x, y, z, i < 3 ? 1 : -1);
    else if (k === 4) {
      f.turn(
        iron,
        x,
        y,
        z,
        [
          [0, 0.151],
          [0.124, 0.14],
          [0.22, 0.071],
          [0.87 * s, 0.04],
          [0.957 * s, 0.089],
        ],
        1,
        7,
      );
      f.turn(
        col,
        x,
        y,
        z,
        [
          [0.13, 0.134],
          [0.211, 0.101],
          [0.255, 0.067],
        ],
        1,
        7,
      );
      f.turn(
        gold,
        x,
        y,
        z,
        [
          [0.893 * s, 0.063],
          [0.939 * s, 0.073],
        ],
        1,
        7,
      );
      kit.lantern(f, x, y + 1.136 * s, z, 0.82 * s);
    } else if (k === 5) rockery(q, x, y, z, 1.05, seed);
    else if (k === 6) cypress(q, x, y, z, s, seed);
    else if (k === 7) {
      f.turn(
        col,
        x,
        y,
        z,
        [
          [0, 0.127],
          [0.036, 0.142],
          [0.072, 0.116],
          [0.164, 0.196],
          [0.297, 0.215],
          [0.359, 0.166],
          [0.38, 0.197],
        ],
        1,
        9,
      );
      f.turn(
        bronze,
        x,
        y,
        z,
        [
          [0.353, 0.169],
          [0.369, 0.216],
          [0.403, 0.218],
          [0.407, 0.166],
        ],
        1,
        9,
      );
      f.rod(soil, x, y + 0.384, z, 0.369, 0.027, 0.369);
      bouquet(q, x, y + 0.389, z, 1.184, seed);
    }
  }
  function boundary(q, k) {
    const { f, wet, winter, col } = q,
      z = -1.677;
    if (wet) f.box(heel, 0, 0.061, z, 3.588, 0.124, 0.225);
    if (k === 1) {
      for (const y of [0.27, 0.68]) f.box(post, 0, y, z - 0.061, 3.547, 0.088, 0.078);
      for (let j = 0; j < 17; j++) {
        const x = (j - 8) * 0.209,
          h = j % 4 ? 0.824 : 0.975;
        f.box(j % 4 ? pine : post, x, h / 2, z, 0.121, h, 0.06);
        f.face(j % 4 ? pine : col, [
          [x - 0.06, h, z + 0.03],
          [x + 0.06, h, z + 0.03],
          [x, h + 0.128, z + 0.03],
        ]);
        f.face(j % 4 ? oak : col, [
          [x + 0.06, h, z - 0.03],
          [x - 0.06, h, z - 0.03],
          [x, h + 0.128, z + 0.03],
        ]);
        for (const i of both)
          f.face(j % 4 ? pine : col, [
            [x + 0.06 * i, h, z + 0.03],
            [x + 0.06 * i, h, z - 0.03],
            [x, h + 0.128, z + 0.03],
          ]);
        if (!q.fast) for (const y of [0.27, 0.68]) f.rock(bronze, x, y, z + 0.033, 0.03, 0.028, 0.016);
      }
    } else if (k === 2) {
      f.box(0x395238, 0, 0.357, z, 3.46, 0.676, 0.207);
      for (let j = 0; j < 12; j++) {
        const x = (j - 5.5) * 0.292,
          h = 0.691 + 0.065 * sin(j);
        for (const side of both) {
          spray(
            f,
            j % 4 === 0 && !winter ? 2 : 0,
            winter ? 0x96aaa2 : 0xb9d78c,
            x,
            0.014,
            z + 0.121 * side,
            0.477,
            h,
            0.011 * j,
          );
          spray(
            f,
            0,
            winter ? 0x96aaa2 : 0xc7da88,
            x,
            0.521,
            z + 0.116 * side,
            0.42,
            0.282,
            0.127 * sin(j),
            -0.079 * side,
          );
        }
        if (winter) f.rock(0xcbd6e1, x, 0.741, z, 0.476, 0.156, 0.32, 0.054, 0.05);
      }
    } else if (k === 3) {
      f.box(granite, 0, 0.129, z, 3.512, 0.239, 0.242);
      f.box(cut, 0, 0.598, z, 3.512, 0.129, 0.22);
      for (let j = 0; j < 13; j++) {
        const x = (j - 6) * 0.275;
        if (j % 6 === 0) {
          f.box(granite, x, 0.465, z, 0.222, 0.629, 0.24);
          f.box(pale, x, 0.788, z, 0.288, 0.098, 0.29);
          f.box(trim, x, 0.851, z, 0.199, 0.037, 0.209);
          f.tip(cut, x, 0.918, z, 0.267, 0.126, 0.267);
        } else
          f.turn(
            cut,
            x,
            0.228,
            z,
            [
              [0, 0.077],
              [0.079, 0.096],
              [0.203, 0.05],
              [0.326, 0.075],
            ],
            1,
            6,
          );
      }
    } else if (k === 4) {
      for (const x of [-1.64, 0, 1.64]) {
        f.box(post, x, 0.958, z, 0.128, 1.9, 0.143);
        f.box(col, x, 1.713, z, 0.151, 0.116, 0.173);
        f.box(bronze, x, 0.172, z, 0.163, 0.292, 0.157);
      }
      for (const y of [0.229, 1.786]) f.box(oak, 0, y, z, 3.565, 0.103, 0.117);
      for (const side of both) {
        for (let j = -3; j <= 3; j++) {
          const x = 0.82 + j * 0.407,
            lo = max(0, x - 0.751),
            hi = min(1.64, x + 0.751);
          for (const m of both)
            f.beam(
              wood,
              [side * lo, 1.013 + m * (lo - x), z + 0.021 * m],
              [side * hi, 1.013 + m * (hi - x), z + 0.021 * m],
              0.033,
              0.024,
            );
        }
      }
      for (let i = 0; i < 13; i++) {
        const x = (i - 6) * 0.266,
          h = 1.452 + 0.193 * sin(i * 1.6);
        spray(
          f,
          winter ? 0 : i % 2 ? 1 : 2,
          winter ? 0x687f77 : 0xffefdd,
          x,
          h,
          z + 0.109,
          0.488,
          1.934 - h,
          0.11 * cos(i),
        );
        if (i % 3) spray(f, 0, 0xc3d190, x, h - 0.257, z + 0.092, 0.367, 0.373, -0.103 * sin(i), 0.038);
        if (winter) f.rock(0xe2edf3, x, 1.826, z, 0.43, 0.123, 0.266);
      }
    } else if (k === 5) {
      f.box(granite, 0, 0.104, z, 3.518, 0.177, 0.217);
      for (const y of [0.278, 0.819]) f.box(iron, 0, y, z, 3.503, 0.047, 0.068);
      for (let j = 0; j < 21; j++) {
        const x = (j - 10) * 0.17;
        if (j % 5 === 0) {
          f.box(iron, x, 0.597, z, 0.091, 1.014, 0.092);
          f.box(col, x, 1.064, z, 0.126, 0.077, 0.121);
          f.rock(gold, x, 1.159, z, 0.147, 0.151, 0.15);
        } else {
          f.box(iron, x, 0.581, z, 0.028, 0.787, 0.036);
          f.tip(gold, x, 0.983, z, 0.079, 0.192, 0.062);
          if (j % 5 === 2) f.hoop(bronze, x + 0.088, 0.622, z, 0.162, 0.015, 0, 0, 0, 8);
        }
      }
    }
  }
  // Strong stems and tapering secondary branches remain legible in
  // winter. The spring blossom turns to red berries above russet leaves.
  function rowan(q, h) {
    const { f, winter, season } = q,
      rng = random(q.seed * 121239);
    const main = [
      [0, h, 0, 0.186],
      [-0.099, h + 0.419, -0.042, 0.157],
      [-0.025, h + 1.249, 0.019, 0.128],
      [0.113, h + 1.957, -0.095, 0.091],
      [-0.048, h + 2.539, 0.082, 0.047],
      [0.062, h + 3.182, 0.117, 0.018],
    ];
    f.sweep(bark, main, 9);
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7;
      f.sweep(
        bark,
        [
          [0.446 * cos(a), h, 0.446 * sin(a), 0.021],
          [0.207 * cos(a), h + 0.079, 0.207 * sin(a), 0.082],
          [-0.057, h + 0.382, -0.021, 0.133],
        ],
        5,
      );
    }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + q.seed,
        r = 0.832 - 0.036 * i + 0.116 * rng();
      const y = h + 2.066 + i * 0.081 + 0.203 * rng(),
        x = r * sin(a),
        z = r * cos(a);
      const start = main[i < 7 ? 2 : i < 10 ? 3 : 4];
      const branch = [
        [start[0], start[1], start[2], i < 7 ? 0.071 : 0.045],
        [x * 0.48, y - 0.581, z * 0.61, 0.054],
        [x * 0.857, y - 0.27, z * 0.814, 0.032],
        [x, y, z, 0.011],
      ];
      f.sweep(bark, branch, 5);
      const u = x + 0.364 * cos(a),
        v = z - 0.364 * sin(a);
      f.sweep(
        bark,
        [
          [x * 0.47, y - 0.529, z * 0.6, 0.027],
          [u * 0.78, y - 0.379, v * 0.798, 0.019],
          [u, y + 0.039, v, 0.006],
        ],
        4,
      );
      if (winter) {
        f.sweep(
          0xcbdbe8,
          [
            [x * 0.48, y - 0.556, z * 0.61, 0.035],
            [x * 0.849, y - 0.244, z * 0.814, 0.024],
            [x, y + 0.006, z, 0.01],
          ],
          4,
        );
        for (let j = -1; j < 2; j++)
          f.beam(
            bark,
            [x * 0.863, y - 0.268, z * 0.813],
            [x + 0.157 * j, y + 0.211 + 0.084 * sin(i + j), z + 0.149 * cos(i + j)],
            0.012,
          );
      } else {
        const paint = season === 2 ? (i % 2 ? 0xee9b42 : 0xffda6f) : i % 3 ? 0xfcfff1 : 0xdaef99;
        const w = 1.024 - 0.014 * i;
        for (let j = 0; j < (q.fast ? 4 : 6); j++) {
          const kind = season === 0 && (i + j) % 3 === 1 ? 1 : 0;
          spray(
            f,
            kind,
            kind === 1 ? 0xffecd6 : paint,
            x,
            y - 0.301 + 0.073 * rng(),
            z,
            w,
            w * 0.701,
            a + j * 0.956,
            0.368 - 0.137 * j,
          );
        }
        // Underside of spreading foliage, visible from the town map.
        spray(
          f,
          season === 0 ? 1 : 0,
          paint,
          x + 0.482 * cos(a),
          y - 0.126,
          z + 0.482 * sin(a),
          w,
          0.185,
          a + pi / 2,
          0.985,
        );
      }
      if (season === 2 || winter) {
        for (let k = 0; k < 4; k++)
          f.rock(
            k % 2 ? 0xd0381b : 0xfa6331,
            u + 0.053 * sin(k * 1.9),
            y + 0.015 - 0.019 * k,
            v + 0.049 * cos(k * 1.9),
            0.071,
            0.081,
            0.072,
          );
      }
    }
  }
  function arbor(q, h) {
    const { f, winter, col } = q,
      r = 0.808,
      y = h + 1.576;
    for (const side of both) {
      const x = side * r;
      f.box(cut, x, h + 0.128, 0, 0.301, 0.252, 0.61);
      f.box(trim, x, h + 0.277, 0, 0.314, 0.057, 0.64);
      for (const e of both) {
        f.box(post, x, h + 0.916, e * 0.218, 0.1, 1.309, 0.097);
        f.box(col, x, h + 1.502, e * 0.218, 0.143, 0.083, 0.143);
      }
      for (let i = 0; i < 4; i++) {
        const v = h + 0.361 + 0.29 * i;
        f.beam(oak, [x, v, -0.214], [x, v + 0.266, 0.214], 0.032);
        f.beam(oak, [x, v, 0.214], [x, v + 0.266, -0.214], 0.032);
      }
    }
    for (const z of [-0.218, 0.218]) {
      const points = [];
      for (let j = 0; j <= 16; j++) {
        const a = (j * pi) / 16;
        points.push([r * cos(a), y + r * sin(a), z, 0.055]);
      }
      f.sweep(oak, points, 6);
    }
    for (let j = -4; j <= 20; j++) {
      const a = (min(16, max(0, j)) * pi) / 16,
        x = r * cos(a),
        v = y + r * sin(a) - max(0, Math.abs(j - 8) - 8) * 0.257;
      if (j >= 0 && j <= 16 && j % 2 === 0) f.box(pine, x, v, 0, 0.077, 0.095, 0.758, 0, 0, a);
      for (const side of both) {
        spray(
          f,
          winter ? 0 : j % 4 === 1 ? 2 : 0,
          winter ? 0x678273 : 0xe5e7b5,
          x,
          v - 0.172,
          side * 0.255,
          0.436,
          0.347,
          0.248 * sin(j * 1.73),
          0.132 * side,
        );
        if (j % 2 === 0 && !winter) flower(f, petals[q.c], x, v + 0.061, 0.393 * side, 0.113, a);
      }
      if (winter && j >= 0 && j <= 16) f.rock(0xe2ecf2, x, v + 0.118, 0, 0.256, 0.157, 0.717, 0, 0.177, a);
    }
  }
  // A harbour tern in bronze. Opposite sides of each flight feather
  // meet on a raised spine, casting small shadows across the patina.
  function tern(q, h) {
    const { f, col } = q;
    f.turn(
      granite,
      0,
      h,
      0,
      [
        [0, 0.568],
        [0.127, 0.561],
        [0.18, 0.472],
        [0.239, 0.464],
        [0.279, 0.282],
        [0.929, 0.238],
        [1.001, 0.377],
        [1.101, 0.387],
        [1.124, 0.001],
      ],
      1,
      8,
      0,
      pi / 8,
    );
    f.turn(
      gold,
      0,
      h,
      0,
      [
        [0.132, 0.57],
        [0.171, 0.552],
        [0.187, 0.46],
      ],
      1,
      8,
      0,
      pi / 8,
    );
    f.turn(
      col,
      0,
      h,
      0,
      [
        [0.756, 0.256],
        [0.901, 0.248],
      ],
      1,
      8,
      0,
      pi / 8,
    );
    f.box(bronze, 0, h + 0.582, 0.259, 0.343, 0.256, 0.058);
    f.box(gold, 0, h + 0.581, 0.29, 0.169, 0.167, 0.017, 0, 0, pi / 4);
    // A wave curls up from the plinth to carry the breast.
    for (let j = -1; j <= 1; j++)
      f.sweep(
        j ? green : patina,
        [
          [j * 0.196, h + 1.087, 0.14, 0.141],
          [j * 0.159, h + 1.31, -0.135, 0.125],
          [j * 0.075, h + 1.54, -0.112, 0.113],
          [j * 0.071, h + 1.614, 0.158, 0.066],
          [j * 0.133, h + 1.493, 0.267, 0.031],
        ],
        7,
      );
    const y = h + 1.758;
    f.sweep(
      green,
      [
        [0, y - 0.062, -0.469, 0.059],
        [0, y - 0.018, -0.211, 0.144],
        [0, y + 0.008, 0.117, 0.167],
        [0, y + 0.05, 0.276, 0.09],
        [0, y + 0.131, 0.409, 0.089],
      ],
      9,
    );
    f.rock(patina, 0, y + 0.13, 0.42, 0.235, 0.231, 0.241);
    f.sweep(
      gold,
      [
        [0, y + 0.119, 0.5, 0.061],
        [0, y + 0.103, 0.734, 0.004],
      ],
      6,
    );
    for (const d of both) {
      f.rock(iron, d * 0.093, y + 0.153, 0.46, 0.044, 0.043, 0.049);
      const elbow = [d * 0.439, y + 0.386, 0.014],
        base = [d * 0.042, y + 0.067, 0.13],
        rear = [d * 0.093, y, -0.265];
      f.face(green, [base, elbow, rear]);
      f.face(patina, [base, [d * 0.416, y + 0.431, 0.107], elbow]);
      const tip = [d * 1.153, y + 0.692, -0.47];
      f.face(green, [
        [d * 0.125, y + 0.031, -0.213],
        [d * 0.456, y + 0.393, 0.041],
        [d * 0.932, y + 0.496, -0.279],
        [d * 0.458, y + 0.168, -0.53],
      ]);
      f.face(patina, [elbow, [d * 0.732, y + 0.489, -0.024], tip, [d * 0.871, y + 0.441, -0.251]]);
      f.sweep(
        green,
        [
          [...base, 0.069],
          [d * 0.416, y + 0.398, 0.059, 0.067],
          [d * 0.73, y + 0.492, -0.026, 0.042],
          [...tip, 0.009],
        ],
        6,
      );
      for (let j = 0; j < 8; j++) {
        const u = j / 7,
          p = [d * (0.125 + 0.329 * u), y + 0.031 + 0.33 * u, -0.213 + 0.258 * u];
        const v = [d * (0.457 + 0.709 * u), y + 0.169 + 0.52 * u, -0.556 + 0.191 * u - 0.095 * u * u];
        const shape = (dx) => [v[0] + d * dx, v[1] + 0.6 * dx, v[2] + dx * 0.367];
        f.face(j % 2 ? patina : green, [p, shape(-0.073), [v[0], v[1], v[2] - 0.082]]);
        f.face(j === 7 ? gold : patina, [p, [v[0], v[1], v[2] - 0.082], shape(0.068)]);
      }
      f.face(green, [
        [d * 0.106, y + 0.023, -0.286],
        [d * 0.246, y + 0.086, -0.821],
        [0, y - 0.083, -0.569],
        [0, y - 0.126, -0.33],
      ]);
    }
  }
  function drop(f, x, y, z, w, h) {
    const top = [x, y + h, z],
      a = [x - w, y, z - w],
      b = [x + w, y, z - w],
      c = [x, y, z + w];
    f.face(jet, [top, b, a]);
    f.face(jet, [top, c, b]);
    f.face(jet, [top, a, c]);
    f.face(jet, [a, b, c]);
  }
  function fountain(q, h) {
    const { f, col, winter } = q;
    const rim = (paint, profile, n = 16) => f.turn(paint, 0, h, 0, profile, 1, n);
    rim(heel, [
      [0, 0.763],
      [0.106, 0.754],
      [0.13, 0.664],
    ]);
    rim(pale, [
      [0.1, 0.666],
      [0.249, 0.751],
      [0.279, 0.778],
      [0.335, 0.776],
      [0.353, 0.717],
      [0.318, 0.673],
      [0.204, 0.613],
    ]);
    rim(col, [
      [0.24, 0.752],
      [0.258, 0.767],
      [0.285, 0.783],
    ]);
    rim(
      wave,
      [
        [0.297, 0.685],
        [0.297, 0.002],
      ],
      24,
    );
    rim(cut, [
      [0.276, 0.29],
      [0.339, 0.291],
      [0.408, 0.167],
      [0.523, 0.139],
      [0.602, 0.199],
      [0.68, 0.192],
    ]);
    rim(gold, [
      [0.509, 0.149],
      [0.559, 0.2],
      [0.618, 0.201],
    ]);
    for (let n = 0; n < 2; n++) {
      const y = 0.597 + n * 0.414,
        r = 0.488 - n * 0.188;
      rim(n ? col : patina, [
        [y, 0.136],
        [y + 0.103, r * 0.816],
        [y + 0.197, r],
        [y + 0.239, r],
        [y + 0.241, r - 0.048],
      ]);
      rim(gold, [
        [y + 0.169, r * 0.96],
        [y + 0.202, r + 0.011],
        [y + 0.222, r + 0.009],
      ]);
      rim(wave, [
        [y + 0.218, r - 0.011],
        [y + 0.218, 0.012],
      ]);
      rim(
        bronze,
        [
          [y + 0.197, 0.132],
          [y + 0.254, 0.107],
          [y + 0.305, 0.066],
          [y + 0.487, 0.063],
        ],
        10,
      );
      for (let i = 0; i < (q.fast ? 5 : 8); i++) {
        const a = ((i + n * 0.5) * tau) / (q.fast ? 5 : 8),
          arc = [];
        for (let j = 0; j <= 6; j++) {
          const u = j / 6,
            v = r - 0.066 + (0.239 - 0.045 * n) * u;
          const fall = (n ? 0.689 : 0.786) * u * u;
          arc.push([
            v * sin(a),
            y + 0.214 + 0.222 * u - fall,
            v * cos(a),
            (0.026 - 0.014 * u) * (winter ? 1.461 : 1),
          ]);
        }
        f.sweep(jet, arc, 4);
        if (winter || q.fast) continue;
        const [x, , z] = arc.at(-1),
          v = h + (n ? 0.816 : 0.301);
        for (let j = 0; j < 4; j++) {
          const u = j * 2.399 + i;
          drop(f, x + 0.038 * sin(u), v + 0.015 + 0.017 * cos(3 * u), z + 0.035 * cos(u), 0.013, 0.032);
        }
        for (let j = -1; j <= 1; j++) {
          const a = arc[4 + j];
          drop(
            f,
            a[0] + 0.024 * sin(i + j),
            a[1] + 0.038 * cos(i * 3 + j),
            a[2] + 0.026 * cos(i + j),
            0.009,
            0.028,
          );
        }
      }
    }
    rim(
      gold,
      [
        [1.404, 0.078],
        [1.451, 0.096],
        [1.498, 0.092],
        [1.511, 0.068],
      ],
      9,
    );
    rim(
      jet,
      [
        [1.48, 0.056],
        [1.574, 0.031],
        [1.622, 0.04],
        [1.666, 0.017],
      ],
      6,
    );
    if (!winter)
      for (let j = 0; j < 7; j++) {
        const a = (j * tau) / 7,
          r = 0.16 + 0.035 * sin(a * 3);
        f.sweep(
          jet,
          [
            [0, h + 1.56, 0, 0.025],
            [0.037 * sin(a), h + 1.639, 0.037 * cos(a), 0.017],
            [0.087 * sin(a), h + 1.66, 0.087 * cos(a), 0.011],
            [r * sin(a), h + 1.551, r * cos(a), 0.005],
          ],
          4,
        );
        for (let k = 0; k < 3; k++)
          drop(f, (r + 0.016 * k) * sin(a), h + 1.512 - 0.092 * k, (r + 0.014 * k) * cos(a), 0.009, 0.027);
      }
  }
  function pavilion(q, h) {
    const { f, c, col, kit } = q;
    const level = (paint, profile) => f.turn(paint, 0, h, 0, profile, 1, 8, 0, pi / 8);
    level(cut, [
      [0, 0.828],
      [0.104, 0.819],
      [0.123, 0.762],
      [0.167, 0.751],
      [0.171, 0.001],
    ]);
    level(wood, [
      [0.151, 0.764],
      [0.188, 0.76],
      [0.188, 0.001],
    ]);
    level(post, [
      [1.914, 0.931],
      [2.049, 0.931],
      [2.049, 0.276],
      [2.092, 0.173],
    ]);
    level(col, [
      [1.929, 0.939],
      [1.962, 0.941],
    ]);
    // Each face is slightly concave from the turned-up eaves to the finial.
    level(kit.slates[c], [
      [2.006, 1.151],
      [2.08, 1.136],
      [2.262, 0.759],
      [2.541, 0.396],
      [2.883, 0.189],
      [3.103, 0.081],
      [3.153, 0.001],
    ]);
    level(bronze, [
      [1.988, 1.153],
      [2.049, 1.162],
      [2.071, 1.151],
    ]);
    level(gold, [
      [2.991, 0.154],
      [3.111, 0.113],
      [3.193, 0.143],
      [3.248, 0.093],
      [3.411, 0.019],
    ]);
    kit.lantern(f, 0, h + 1.763, 0, 0.872);
    for (let j = 0; j < 8; j++) {
      const a = pi / 8 + (j * pi) / 4,
        u = sin(a),
        v = cos(a);
      const postPoint = (r, y, dx = 0) => [r * u + dx * v, h + y, r * v - dx * u];
      f.box(post, ...postPoint(0.683, 1.05), 0.094, 1.781, 0.091, 0, a);
      for (const y of [0.311, 1.81]) {
        f.box(bronze, ...postPoint(0.683, y), 0.129, 0.193, 0.128, 0, a);
        f.box(gold, ...postPoint(0.683, y + 0.086), 0.132, 0.035, 0.139, 0, a);
      }
      for (const dir of both)
        f.beam(wood, postPoint(0.684, 1.593), postPoint(0.596, 1.951, dir * 0.263), 0.061);
      f.sweep(
        trim,
        [
          [...postPoint(1.16, 2.081), 0.032],
          [...postPoint(0.764, 2.277), 0.028],
          [...postPoint(0.405, 2.548), 0.028],
          [...postPoint(0.199, 2.89), 0.022],
          [...postPoint(0.102, 3.084), 0.024],
        ],
        5,
      );
      f.rock(gold, ...postPoint(1.157, 2.069), 0.091, 0.128, 0.091);
    }
  }
  function chandelier(q, h) {
    const { f, col, kit } = q;
    const column = (mat, profile) => f.turn(mat, 0, h, 0, profile, 1, 9);
    column(cut, [
      [0, 0.338],
      [0.108, 0.322],
      [0.174, 0.259],
      [0.223, 0.26],
      [0.289, 0.171],
    ]);
    column(iron, [
      [0.21, 0.171],
      [0.276, 0.201],
      [0.394, 0.143],
      [0.761, 0.12],
      [0.885, 0.079],
      [1.626, 0.059],
      [1.734, 0.093],
      [1.813, 0.059],
      [2.11, 0.055],
      [2.189, 0.145],
    ]);
    column(col, [
      [0.33, 0.178],
      [0.38, 0.158],
      [0.684, 0.131],
      [0.733, 0.148],
      [0.758, 0.127],
    ]);
    column(gold, [
      [0.757, 0.132],
      [0.802, 0.145],
      [0.859, 0.103],
    ]);
    column(bronze, [
      [1.542, 0.08],
      [1.595, 0.115],
      [1.671, 0.09],
      [1.699, 0.079],
    ]);
    for (const side of both) {
      const arm = (path) => path.map(([x, y, r]) => [side * x, h + y, 0, r]);
      f.sweep(
        iron,
        arm([
          [0.024, 1.279, 0.039],
          [0.212, 1.365, 0.044],
          [0.422, 1.604, 0.043],
          [0.549, 1.671, 0.062],
          [0.552, 1.814, 0.062],
        ]),
        7,
      );
      f.sweep(
        bronze,
        arm([
          [0.011, 1.815, 0.035],
          [0.132, 1.834, 0.036],
          [0.263, 1.719, 0.025],
          [0.397, 1.677, 0.026],
          [0.437, 1.736, 0.03],
          [0.391, 1.783, 0.02],
        ]),
        5,
      );
      kit.lantern(f, 0.548 * side, h + 2.003, 0, 1.153);
    }
    kit.lantern(f, 0, h + 2.389, 0, 1.289);
    kit.slab(f, { material: Art.spill, tint: 0xf3a44b }, 0, h + 0.025, 0, 2.718, 2.718);
  }
  function crag(q, h) {
    const { f, winter } = q;
    f.rock(heel, 0, h + 0.232, 0, 1.322, 0.659, 0.886, -0.082, 0.185, 0.131);
    f.rock(cliff, -0.196, h + 0.73, -0.113, 0.832, 1.859, 0.858, -0.078, 0.193, -0.287);
    f.rock(granite, 0.296, h + 0.493, 0.113, 0.686, 1.21, 0.616, 0.081, 0.212, -0.498);
    f.rock(winter ? 0xdfedfa : moss, -0.083, h + 1.394, -0.174, 0.544, 0.254, 0.625, -0.053, 0.143, -0.237);
    for (const side of both) {
      rockery(q, side * 0.439, h, 0.338, 0.832, 0.754 * side);
      shrub(q, side * 0.487, h, -0.301, 0.656, 0.579, q.seed + side);
    }
  }
  // A low enamel plaque faces the street between two planting slots.
  // Even the rear edge is below the visitor's collision slice. Two stone
  // feet also support it where the last row stands over shallow water.
  function publicMark(f) {
    const a = 0.634,
      c = cos(a),
      s = sin(a);
    const p = (u, v, lift = 0) => [0.599 + u, 0.111 + c * lift - s * v, 1.585 + s * lift + c * v];
    for (const x of both) {
      f.box(heel, 0.599 + x * 0.273, 0.053, 1.597, 0.089, 0.106, 0.099);
    }
    f.box(bronze, ...p(0, 0), 0.798, 0.056, 0.21, a);
    f.box(gold, ...p(0, 0, 0.03), 0.812, 0.031, 0.225, a);
    f.box(green, ...p(0, 0, 0.042), 0.778, 0.017, 0.188, a);
    // The same gilded sprout and two ears on every public garden.
    const point = (x, z) => p(x, z, 0.053);
    for (const d of both) {
      f.face(gold, [
        point(0, 0.065),
        point(0.093 * d, 0.033),
        point(0.116 * d, -0.025),
        point(0.043 * d, -0.007),
      ]);
      for (let j = 0; j < 4; j++) {
        const u = d * (0.137 + j * 0.057);
        for (const i of both)
          f.face(gold, [
            point(u, 0),
            point(u + 0.034 * d, 0.047 * i),
            point(u + 0.071 * d, 0.061 * i),
            point(u + 0.028 * d, 0.008 * i),
          ]);
      }
    }
    f.face(gold, [point(0, 0.037), point(-0.027, -0.031), point(0, -0.084), point(0.027, -0.031)]);
  }
  function turf(q, kind) {
    const { f, kit, season, seed, wet, winter } = q;
    const slab = (paint) => kit.slab(f, paint, 0, ground, 0, span, span);
    if (kind === 0) slab(kit.patch(0, tint[season]));
    else if (wet) slab(wave);
    else slab(face(kind, kind === 1 ? sandstone[q.c] : kind === 3 ? 0x958e83 : shingle[q.c]));
    if (kind === 3 && !q.painted) compass(f, colours[q.c]);
    if (wet || kind === 3) {
      for (let i = 0; i < 4; i++)
        if (!(kit.links & (1 << i))) {
          if (wet) kerb(f, i, kit.links);
          else {
            const a = (i * pi) / 2;
            f.box(bronze, 1.812 * sin(a), 0.024, -1.812 * cos(a), 3.585, 0.009, 0.023, 0, -a);
          }
        }
    }
    if (kind === 0 && !winter) {
      for (let i = 0; i < 13; i++) {
        const a = seed + i * 2.4,
          r = q.plate?.w > 2
            ? (1.616 + 0.064 * sin(i * 17)) / Math.max(Math.abs(sin(a)), Math.abs(cos(a)))
            : 1.431 + 0.185 * sin(i * 17);
        const x = r * sin(a),
          z = r * cos(a);
        if (q.plate?.tilt && Math.abs(x - q.plate.x) < 0.38 && Math.abs(z - q.plate.z) < 0.38) continue;
        spray(f, 0, season === 2 ? 0xf9cb83 : 0xb5d571, x, 0.019, z, 0.314, 0.121, a, 0.074);
        if (i % 2) flower(f, petals[q.c], x, 0.097, z, 0.042, a);
      }
    }
    if (wet && !winter) {
      // No plants in open water, just small lily patches along the bank.
      for (const d of both)
        if (!(kit.links & (d === 1 ? 2 : 8))) {
          for (let j = 0; j < 5; j++) {
            const a = j * 2.4 + seed,
              x = d * (1.429 + 0.127 * sin(a)),
              z = 0.351 * d + 0.183 * cos(a);
            const r = 0.076 + 0.056 * sin(j * 1.7);
            for (let k = 0; k < 7; k++) {
              const point = (step) => [
                x + r * cos(a + (step * pi) / 4),
                0.034 + j * 0.001,
                z + r * sin(a + (step * pi) / 4),
              ];
              f.face(j % 2 ? 0x467951 : 0x82a34e, [[x, 0.028, z], point(k + 1), point(k)]);
            }
            if (j === 1) flower(f, petals[q.c], x, 0.064, z, 0.086, a);
          }
        }
    }
  }
  const centerpieces = [null, rowan, arbor, tern, fountain, pavilion, chandelier, crag];
  function build(f, t, season, kit) {
    const chars = code(t),
      kind = +chars[0],
      center = +chars[1],
      rear = +chars[2],
      c = t.c || 0;
    const q = {
      f,
      kit,
      center,
      c,
      season,
      col: alloy(colours[c]),
      seed: ((t.at || 0) * 0.517) % tau,
      wet: kind === 4,
      winter: season === 3,
      fast: Art.detail === "fast",
    };
    q.plate = chars.length > 9 ? Art.faience.aim(t) : null;
    q.painted = q.plate && !q.plate.tilt;
    turf(q, kind);
    if (q.painted) Art.faience.court(f, t, q.plate);
    for (const part of f.parts.values()) part.paving = part.idx.length;
    if (kit.bare) return;
    if (q.plate && !q.painted) Art.faience.court(f, t, q.plate);
    if (t.l === 2) publicMark(f);
    if (rear) boundary(q, rear);
    if (center) {
      let h = 0.022;
      if (q.wet) {
        h = 0.11;
        if (center === 2) f.box(cut, 0, 0.051, 0, 2.109, 0.118, 0.814);
        else {
          const r = [0, 0.67, 0, 0.663, 0.821, 0.849, 0.434, 0.736][center];
          f.turn(
            cut,
            0,
            0,
            0,
            [
              [0, r],
              [h, r - 0.014],
              [h, 0.001],
            ],
            1,
            12,
          );
        }
      }
      centerpieces[center](q, h);
    }
    for (let i = 0; i < 6; i++) {
      const k = +chars[i + 3];
      if (k) ornament(q, k, i);
    }
  }
  return { links, build, finish, time };
})();
