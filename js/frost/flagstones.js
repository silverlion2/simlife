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
  const millAngle = 0.157,
    millSpan = 1.457,
    millRise = 1.109;
  function mill(c, rng) {
    c.save();
    c.rotate(millAngle);
    const size = millSpan,
      rise = millRise;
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
        // The upper end of the batch channel is reserved for forged iron.
        // Anchor a pair of stepped keepers on opposite edges of each slab.
        for (const d of [-1, 1]) {
          const vertical = (i + 3 * j) & 1;
          const bar = (a, b) =>
            vertical ? [d < 0 ? u + b : x - b, v + a * rise] : [u + a * size, d < 0 ? v + b : y - b];
          const strap = path(
            [
              bar(0.066, 0.077),
              bar(0.105, 0.071),
              bar(0.161, 0.098),
              bar(0.837, 0.098),
              bar(0.895, 0.071),
              bar(0.934, 0.077),
              bar(0.934, 0.146),
              bar(0.895, 0.177),
              bar(0.841, 0.158),
              bar(0.161, 0.158),
              bar(0.105, 0.177),
              bar(0.066, 0.146),
            ],
            true
          );
          stroke(c, strap, face(109, 124), 0.067);
          c.fillStyle = face(207, 228);
          c.fill(strap);
          stroke(c, strap, face(171, 210), 0.023);
          stroke(c, path([bar(0.177, 0.114), bar(0.815, 0.114)]), face(227, 250), 0.017);
        }
        for (const px of [u + 0.134, x - 0.134])
          for (const py of [v + 0.126, y - 0.126]) {
            const head = new Path2D();
            head.arc(px, py, 0.049, 0, tau);
            stroke(c, head, face(68, 141), 0.031);
            c.fillStyle = face(242, 245);
            c.fill(head);
            stroke(
              c,
              path([
                [px - 0.022, py - 0.013],
                [px + 0.022, py + 0.013],
              ]),
              face(165, 209),
              0.019
            );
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
    #if BIOME == 2
      shift*=.21;
    #endif
    vec3 block=texture2D(stonePlate,(grid+shift)/24.+.5).rgb;
    float apron=smoothstep(3.137,3.416,dist)*(1.-smoothstep(10.43,11.531,dist));
    float groove=(1.-smoothstep(.137,.643,block.r))*apron;
    float blockTone=(block.g-.5)*apron;
    float veinlet=block.b*apron;
    // The large plate carries course height and joints. Re-use a small
    // stone cell of the existing biome texture for fine material close to
    // the lens. Fold the UV at its margins and filter before it can shimmer.
    float crisp=0., grain=.101;
    if(!isOrthographic && stoneDetail>0){
      crisp=1.-smoothstep(6.1,13.75,vViewPosition.z);
      vec2 gritCell=abs(fract(mat2(.684,-.397,.397,.684)*grid+.193)*2.-1.);
      vec3 fines=texture2D(map,gritCell*.473+vec2(.014,.513)).rgb;
      grain=dot(fines,vec3(.4,.45,.15));
    }
    float pore=clamp(3.1*(grain-.101),-.308,.412)*crisp;
    float nick=(1.-smoothstep(.016,.064,grain))*crisp;

    #if BIOME == 1
      // Cool limestone flags over a bed of earth. Fissures keep their
      // green stains after the faces have dried.
      base*=vec3(.976,1.023,1.097)+blockTone*vec3(.77,.636,.54);
      vec3 earth=vec3(.021,.031,.016)+moss*.142;
      base=mix(base,earth,clamp(.57*groove+.249*veinlet,0.,1.));
      base*=1.-.467*groove;
      base*=1.+pore*.85;
      base=mix(base,earth,nick*(.113+.27*groove));
    #elif BIOME == 2
      // Near the follow camera a centimetre-wide bevel is
      // smaller than a texel on the course mask. Reconstruct the same
      // staggered grid in metres and blend back to the mask in the distance.
      float pixelPitch=max(length(dFdx(grid)),length(dFdy(grid)));
      float closeIron=crisp*(1.-smoothstep(.012,.034,pixelPitch))*apron;
      // A software follow camera can use the baked ironwork. Resolve the
      // rivets only at the shorter distances available in the photo lens.
      if(stoneDetail<2)closeIron*=1.-smoothstep(2.21,3.23,vViewPosition.z);
      float keeper=apron*smoothstep(.718,.827,block.g);
      float crown=smoothstep(.798,.938,block.r);
      float scoria=smoothstep(.101,.267,grain)*crisp;
      float rivet=0., socket=0., lip=0., bevelHeight=0.;
      float draft=veinlet, scaleWear=1.;
      if(closeIron>.001){
        // Canvas Y runs opposite to the ground UV. Undo its rotation.
        vec2 working=mat2(${cos(millAngle).toFixed(7)},-${sin(millAngle).toFixed(7)},
                         -${sin(millAngle).toFixed(7)},-${cos(millAngle).toFixed(7)})*(grid+shift);
        vec2 pitch=vec2(${millSpan},${millRise});
        vec2 blank=working/pitch;
        blank.x-=.5*mod(floor(blank.y),2.);
        float vertical=mod(dot(floor(blank),vec2(1.)),2.);
        vec2 localM=fract(blank)*pitch;
        vec2 inset=min(localM,pitch-localM);
        vec2 strip=mix(inset,inset.yx,vertical);
        float aa=clamp(.54*pixelPitch,.0017,.014);
        float mark=fract(dot(floor(blank),vec2(.414,.727)));
        float wear=clamp(.24+noise*.58+1.84*dust.r+.25*mark,0.,1.);
        scaleWear=mix(1.,.41+.76*wear,closeIron);
        // Soft hammered edges around an octagonal rivet and its seat.
        vec2 pinXY=inset-vec2(.134,.126);
        vec2 seat=abs(pinXY);
        float collar=max(max(seat.x,seat.y),.707*(seat.x+seat.y));
        float taper=abs(strip.y-.126)-.035+.006*mark;
        float edgeM=min(collar-.051,max(taper,.096-strip.x))-.0037*pore;
        float rail=1.-smoothstep(-aa,aa,edgeM);
        keeper=mix(keeper,rail,closeIron);
        socket=(1.-smoothstep(0.,.011+aa,edgeM))*closeIron;
        float sideLight=mix(.46,.96,step(.126,strip.y));
        float stock=(1.-smoothstep(.003,.012+aa,abs(edgeM+.005)))*sideLight*wear;
        float pin=1.-smoothstep(.029-aa,.034+aa,collar);
        vec2 keyway=mix(pinXY,pinXY.yx,step(.5,mark));
        float cut=1.-smoothstep(.001,.004+aa,abs(dot(keyway,vec2(.572,.82))));
        float bevel=1.-smoothstep(.002,.008+aa,abs(collar-.023));
        rivet=pin*closeIron*(.37+bevel*.63)*(1.-.97*cut);
        lip=stock*closeIron;
        crown=mix(crown,max(.84*pin,stock),closeIron);
        bevelHeight=.0034*(keeper+.67*rivet+.51*lip);

        vec2 slot=abs(localM-vec2(.5*pitch.x,.539));
        float row=min(slot.y,abs(slot.y-.184));
        float slit=length(vec2(max(0.,slot.x-.2175),row));
        float vent=smoothstep(.011,.23,veinlet)*closeIron;
        float opening=1.-smoothstep(.002,.03+aa,slit);
        float coal=clamp(.23+lava.r*.99+2.79*dust.r+.36*noise,0.,1.37);
        draft=mix(draft,opening*sqrt(veinlet)*coal,vent);
        base*=1.-.84*vent;
        bevelHeight-=vent*opening*.007;
      }
      vec3 ashIron=vec3(.043,.054,.066)+vec3(.034,.036,.041)*crown;
      ashIron+=vec3(.041,.036,.033)*scoria;
      ashIron+=vec3(.174,.126,.066)*rivet+vec3(.063,.052,.036)*lip;
      ashIron*=scaleWear;
      base*=1.+.573*blockTone+.79*pore;
      base*=1.-.681*groove;
      base*=1.-.72*socket;
      base=mix(base,ashIron*(1.+.96*pore),keeper);
      base+=vec3(.043,.037,.029)*apron*scoria*(1.-keeper);
      totalEmissiveRadiance*=1.-.958*keeper;
      totalEmissiveRadiance+=draft*vec3(.764,.112,.014)*(.43+.67*hot);
    #else
      // New breaks are pale; light attenuates on its way through the
      // older submerged splits. Snow hides them at the edge of the ice.
      float clearIce=1.-crust*.766;
      base*=1.+.596*blockTone*clearIce;
      base=mix(base,vec3(.023,.074,.122),.759*groove*clearIce);
      base+=vec3(.041,.077,.094)*veinlet*clearIce;
      base*=1.+pore*(.286+.52*crust);
      base+=vec3(.017,.033,.046)*nick*(.246+veinlet)*clearIce;
    #endif
  `;
  const reliefLight = `
    // Evaluate a surface gradient in view space. The depth is in metres,
    // independent of resolution and incidence, including a grazing orbit.
    vec3 strideX=dFdx(-vViewPosition), strideY=dFdy(-vViewPosition);
    vec3 rowX=cross(strideY,normal),rowY=cross(normal,strideX);
    float area=dot(strideX,rowX);
    float stoneHeight=(block.r-.68)*apron*.023 + .0048*etch;
    stoneHeight+=(pore-.12*nick)*.0014;
    #if BIOME == 2
      stoneHeight+=bevelHeight;
    #endif
    vec3 bevel=(rowX*dFdx(stoneHeight)+rowY*dFdy(stoneHeight))*sign(area)/max(.0000001,abs(area));
    normal=normalize(normal-bevel/max(1.,length(bevel)*1.417));
  `;
  function shade(shader, mask, zone) {
    shader.uniforms.stonePlate = { value: course(mask, zone) };
    // A change of preset keeps the arena and the material alive.
    shader.uniforms.stoneDetail = {
      get value() {
        return Art.detail === "fast" ? 0 : Art.software && Art.detail !== "fine" ? 1 : 2;
      },
    };
    shader.fragmentShader =
      "uniform sampler2D stonePlate;\nuniform int stoneDetail;\n" +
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
          roughnessFactor=mix(clamp(.603+.33*groove+.25*blockTone,.4,.923),.449-.116*crown,keeper);
        #else
          roughnessFactor=clamp(.297+.408*crust+.33*groove+.26*blockTone,.208,.823);
        #endif
        roughnessFactor=clamp(roughnessFactor-.121*pore,.194,.991);
      `
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `
          #include <metalnessmap_fragment>
          #if BIOME == 2
            metalnessFactor=mix(metalnessFactor,.657,keeper);
          #endif
        `
        );
  }
  return { shade, relief };
})();
