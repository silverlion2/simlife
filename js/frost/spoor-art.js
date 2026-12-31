"use strict";
// The stone seal is quiet until both halves of its oath are known. In
// battle the outline and each rising tooth use the simulation's footprint.
Art.spoor = (() => {
  const { T, Form, alloy, lit, tau, pi } = Art;
  const { sin, cos, max, min, abs, ceil } = Math;
  const S = FrostSpoor;
  const clamp = (t) => max(0, min(1, t));
  const sides = [-1, 1];
  const brass = alloy(0xb77b35),
    gold = alloy(0xffcf73),
    silver = alloy(0xc9dcdf),
    steel = alloy(0x26313e);
  const dark = 0x302531,
    clay = 0x59443a;
  const shine = [0xbbff82, 0xff8637, 0x91e6ff];
  const points = (x, y, z, r, angle) => [x + r * sin(angle), y, z + r * cos(angle)];
  function make(f, name) {
    const o = f.bake();
    o.name = name;
    o.traverse((c) => {
      if (!c.isMesh) return;
      c.userData.ownShutter = true;
      c.castShadow = false;
      c.raycast = () => {};
    });
    return o;
  }
  function arc(f, paint, x, y, z, r, from, to, size, n = 12) {
    const row = [];
    for (let k = 0; k <= n; k++) row.push([...points(x, y, z, r, from + ((to - from) * k) / n), size]);
    f.sweep(paint, row, 5);
  }
  function horn(f, s, bloom, t = 1) {
    const x = s * t;
    const branch = (row, c) =>
      f.sweep(
        c,
        row.map(([a, y, z, r]) => [x * a, t * y, t * z, t * r]),
        8
      );
    branch(
      [
        [0.22, 0.22, 0.01, 0.082],
        [0.39, 0.43, -0.058, 0.068],
        [0.629, 0.626, -0.067, 0.058],
        [0.872, 0.731, -0.15, 0.046],
        [1.04, 0.971, -0.182, 0.031],
        [1.16, 1.09, -0.229, 0.001],
      ],
      brass
    );
    branch(
      [
        [0.622, 0.622, -0.067, 0.052],
        [0.77, 0.842, -0.121, 0.034],
        [0.757, 1.15, -0.182, 0.002],
      ],
      gold
    );
    branch(
      [
        [0.92, 0.788, -0.16, 0.032],
        [1.14, 0.891, -0.12, 0.018],
        [1.28, 1.066, -0.11, 0.001],
      ],
      gold
    );
    branch(
      [
        [0.842, 0.713, -0.143, 0.035],
        [0.964, 0.668, 0.047, 0.028],
        [1.13, 0.727, 0.126, 0.001],
      ],
      gold
    );
    branch(
      [
        [0.405, 0.473, 0.006, 0.012],
        [0.641, 0.651, -0.017, 0.011],
        [0.857, 0.766, -0.12, 0.009],
        [1.005, 0.963, -0.167, 0.001],
      ],
      bloom
    );
    f.hoop(gold, x * 0.894, 0.676 * t, -0.071 * t, 0.081 * t, 0.012 * t, 0, 0, 0.28 * s, 10);
    f.turn(
      silver,
      0.895 * x,
      0.561 * t,
      -0.063 * t,
      [
        [-0.056 * t, 0.078 * t],
        [-0.042 * t, 0.081 * t],
        [0.011 * t, 0.067 * t],
        [0.062 * t, 0.027 * t],
      ],
      1,
      10
    );
    f.rock(bloom, 0.893 * x, 0.49 * t, -0.061 * t, 0.059 * t, 0.067 * t, 0.065 * t);
  }
  function crown(id) {
    const f = new Form(),
      jewel = lit(shine[id]);
    if (id === 0) {
      for (const d of sides) {
        horn(f, d, jewel);
        f.sweep(gold, [
          [d * 0.028, 0.289, 0.276, 0.025],
          [d * 0.199, 0.337, 0.219, 0.035],
          [d * 0.312, 0.36, 0.092, 0.029],
          [d * 0.47, 0.42, 0, 0.01],
        ]);
      }
      f.rock(jewel, 0, 0.311, 0.273, 0.117, 0.162, 0.071);
    } else if (id === 1) {
      // A rotating chamber already drives the beast's valves. Carry the
      // vent crown with it so pressure and release cannot lag a frame.
      // Leave the dial uncovered at the front and the two chimneys
      // free to kick their spring caps back under load.
      for (const a of [-2.76, -1.46, -1.025, -0.524, 0.524, 1.025, 1.46, 2.76, pi]) {
        const x = sin(a),
          z = cos(a);
        const y = 0.72 + 0.142 * cos(a * 3);
        f.sweep(
          brass,
          [
            [x * 0.416, 0.122, z * 0.38, 0.106],
            [x * 0.564, 0.376, z * 0.563, 0.079],
            [x * 0.587, y, z * 0.636, 0.043],
            [x * 0.47, y + 0.191, z * 0.546, 0.003],
          ],
          7
        );
        f.sweep(
          jewel,
          [
            [x * 0.648, 0.298, z * 0.607, 0.012],
            [x * 0.655, 0.411, z * 0.657, 0.025],
            [x * 0.628, y, z * 0.677, 0.018],
            [x * 0.528, y + 0.142, z * 0.601, 0.002],
          ],
          6
        );
        f.rock(gold, x * 0.57, 0.48, z * 0.623, 0.131, 0.21, 0.127, a, 0, a);
      }
      arc(f, brass, 0, 0.468, 0, 0.602, 0.53, tau - 0.53, 0.034, 32);
      arc(f, jewel, 0, 0.511, 0, 0.606, 0.53, tau - 0.53, 0.012, 32);
      for (const d of sides) {
        f.sweep(gold, [
          [0.309 * d, 0.476, 0.519, 0.026],
          [0.218 * d, 0.531, 0.492, 0.022],
          [0.099 * d, 0.573, 0.351, 0.015],
          [0.081 * d, 0.587, 0.276, 0.012],
        ]);
      }
      f.turn(
        steel,
        0,
        0.57,
        0.015,
        [
          [0, 0.32],
          [0.03, 0.333],
          [0.19, 0.22],
          [0.22, 0.269],
          [0.241, 0.27],
        ],
        1,
        16
      );
      f.hoop(gold, 0, 0.782, 0.015, 0.263, 0.012, pi / 2, 0, 0, 18);
      f.rod(jewel, 0, 0.817, 0.015, 0.376, 0.038, 0.376);
      f.rock(lit(0xffcf6e), 0, 0.909, 0.015, 0.279, 0.292, 0.279);
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6;
        f.sweep(
          i % 2 ? brass : steel,
          [
            [...points(0, 0.769, 0.015, 0.227, a), 0.041],
            [...points(0, 0.891, 0.015, 0.159, a + 0.164), 0.031],
            [...points(0, 0.964, 0.015, 0.127, a + 0.31), 0.024],
            [...points(0, 1.055, 0.015, 0.114, a + 0.486), 0.002],
          ],
          5
        );
      }
    } else {
      // Crescent with a blue enamel heart and seven split pinions.
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.337;
        const x = sin(a),
          y = cos(a),
          h = 0.934 - 0.12 * abs(k % 2);
        f.sweep(
          silver,
          [
            [x * 0.28, y * 0.309, -0.097, 0.063],
            [x * 0.56, y * 0.58, -0.141, 0.085],
            [x * h, y * h, -0.16, 0.002],
          ],
          6
        );
        f.sweep(
          jewel,
          [
            [x * 0.345, y * 0.34, -0.032, 0.041],
            [x * 0.51, y * 0.561, -0.052, 0.054],
            [x * (h - 0.038), y * (h - 0.038), -0.099, 0.001],
          ],
          5
        );
      }
      for (const d of sides) {
        f.sweep(
          gold,
          [
            [0, 0.284, 0.418, 0.035],
            [0.186 * d, 0.314, 0.378, 0.051],
            [0.305 * d, 0.459, 0.352, 0.039],
            [0.298 * d, 0.544, 0.352, 0.023],
            [0.261 * d, 0.638, 0.358, 0.001],
          ],
          7
        );
      }
      f.hoop(silver, 0, 0.51, 0.38, 0.137, 0.018, 0, 0, 0, 16);
      f.rock(jewel, 0, 0.51, 0.38, 0.144, 0.232, 0.139);
    }
    const o = make(f, "Oath regalia " + id);
    o.matrixAutoUpdate = false;
    return o;
  }
  function emblem(f, id, glow) {
    const y = 0.073;
    const line = (paint, path, w) =>
      f.sweep(
        paint,
        path.map(([x, z]) => [x, y, z, w]),
        6
      );
    if (id === 0) {
      for (const s of sides) {
        line(
          gold,
          [
            [0, 0.56],
            [s * 0.28, 0.16],
            [s * 0.216, -0.216],
            [s * 0.55, -0.474],
            [s * 0.606, -0.81],
          ],
          0.052
        );
        line(
          glow,
          [
            [s * 0.34, -0.311],
            [s * 0.323, -0.604],
            [s * 0.206, -0.711],
          ],
          0.026
        );
        line(
          brass,
          [
            [s * 0.28, 0.156],
            [s * 0.631, -0.029],
            [s * 0.713, -0.19],
          ],
          0.041
        );
      }
      f.rock(glow, 0, y, -0.052, 0.165, 0.046, 0.35);
    } else if (id === 1) {
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6;
        arc(f, gold, 0, y, 0, 0.583, a - 0.299, a + 0.299, 0.041, 5);
        f.beam(brass, points(0, y, 0, 0.2, a), points(0, y, 0, 0.771, a), 0.072, 0.064);
        f.rock(glow, ...points(0, y + 0.009, 0, 0.576, a), 0.153, 0.057, 0.186, 0, a);
      }
      f.hoop(glow, 0, y, 0, 0.212, 0.027, pi / 2);
    } else {
      arc(f, silver, 0, y, -0.173, 0.697, -2.023, 2.023, 0.073, 22);
      arc(f, glow, 0, y, -0.245, 0.68, -1.98, 1.98, 0.035, 22);
      for (let i = 0; i < 4; i++) {
        const a = (tau * i) / 4;
        f.rock(glow, ...points(0, y, -0.2, 0.205, a), 0.161, 0.056, 0.476, 0, a);
      }
    }
  }
  function seal(l) {
    const f = new Form(),
      g = lit(shine[l.id]);
    f.turn(
      dark,
      0,
      0,
      0,
      [
        [-0.09, 1.69],
        [0.026, 1.462],
        [0.039, 0.994],
        [0.042, 0],
      ],
      1,
      40
    );
    f.hoop(brass, 0, 0.045, 0, 0.943, 0.019, pi / 2, 0, 0, 48);
    for (let k = 0; k < 12; k++) {
      const a = (tau * k) / 12;
      arc(f, k % 3 ? clay : gold, 0, 0.051, 0, 1.184, a - 0.218, a + 0.218, 0.077, 5);
      arc(f, g, 0, 0.065, 0, 1.042, a - 0.183, a + 0.183, 0.016, 6);
      for (const s of sides) {
        f.beam(brass, points(0, 0.04, 0, 1.265, a + 0.21 * s), points(0, 0.054, 0, 1.433, a), 0.049, 0.035);
      }
      if (k % 3 === 0) {
        f.rock(steel, ...points(0, 0.071, 0, 1.387, a), 0.387, 0.188, 0.458, 0, a);
        f.rock(g, ...points(0, 0.157, 0, 1.387, a), 0.139, 0.071, 0.236, 0, a);
      }
    }
    emblem(f, l.id, g);
    const o = make(f, "Paired oath seal");
    o.position.set(l.x, 0, l.z);
    return o;
  }
  function threshold(l) {
    const f = new Form();
    const n = 88;
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      const p = points(l.x, 0.044, l.z, l.escape, a);
      if (!FrostReach.free(p[0], p[2], 0.17)) continue;
      f.beam(
        lit(0xe1b578),
        points(l.x, 0.04, l.z, l.escape, a - 0.021),
        points(l.x, 0.04, l.z, l.escape, a + 0.021),
        0.023,
        0.046
      );
      if (i % 4 === 0) f.rock(lit(shine[l.id]), p[0], 0.053, p[2], 0.154, 0.053, 0.344, 0, a);
    }
    return make(f, "Return line");
  }

  // Parameterise a warning directly on the bounds of its strike. Signed
  // distances in metres give its inner and outer edges the same visual
  // weight despite the very different widths of claws and feather fans.
  function warning(view, id, zones) {
    const p = zones[0],
      g = new T.BufferGeometry();
    const positions = [],
      uv = [],
      indices = [];
    const inclined = !!view.rangeGround?.userData.highlands?.altitude;
    // One long quad would cut through a crest or float above a hollow.
    for (const zone of zones) {
      const steps = inclined ? max(1, ceil((zone.outer - zone.inner) / 0.6)) : 1;
      const n = zone.scar ? (inclined ? max(1, ceil((2 * zone.span) / 0.6)) : 1) : max(12, ceil(24 * zone.span));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= steps; j++) {
          const a = positions.length / 3;
          const v = S.location(zone, i / n, j / steps);
          positions.push(v.x, 0.052, v.z);
          uv.push(i / n, j / steps);
          const prev = a - steps - 2;
          if (i && j) indices.push(prev, prev + 1, a - 1, a - 1, prev + 1, a);
        }
      }
    }
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    const coast = view.rangeGround?.userData.highlands?.tracks;
    const m = new T.ShaderMaterial({
      uniforms: {
        coast: coast || { value: null },
        pivot: { value: new T.Vector2(p.x, p.z) },
        charge: { value: 0 },
        stroke: { value: 0 },
        gilt: { value: 0 },
        drain: { value: 0 },
        crossCut: { value: new T.Vector3() },
        fadeOut: { value: 1 },
        span: { value: new T.Vector4(p.inner, p.outer - p.inner, 2 * p.span, p.scar ? 1 : 0) },
        flare: { value: new T.Color([0xff802a, 0xff501e, 0xd459ff][id]) },
      },
      defines: coast ? { ABOVE_TIDE: 1 } : {},
      vertexShader: `
       varying vec2 local,world;
       void main(){
         local=uv;
         world=position.xz;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      fragmentShader: `
       uniform sampler2D coast;
       uniform vec2 pivot;
       uniform vec4 span;
       uniform vec3 flare;
       uniform float charge,stroke,fadeOut,gilt,drain;
       uniform vec3 crossCut;
       varying vec2 local,world;
       void main(){
         #ifdef ABOVE_TIDE
           vec2 at=.5+2.*world/vec2(textureSize(coast,0));
           if(texture2D(coast,at).g<.525)discard;
         #endif
         float radius=span.x+span.y*local.y;
         float width=span.z*mix(radius,1.,span.w);
         vec2 edge=min(local,1.-local)*vec2(width,span.y);
         if(span.z>6.27){
           edge.x=9.;
           if(span.x<.01)edge.y=span.y*(1.-local.y);
         }
         float d=min(edge.x,edge.y);
         float px=max(.008,.71*fwidth(d));
         float bright=1.-smoothstep(.037-px,.043+px,abs(d-.061));
         float shadow=1.-smoothstep(.093,.16,d);
         // Antialiased in world metres. The shape itself is never cut
         // away. A low, continuous wash always marks the full hit volume.
         float advance=span.w>.5?abs(local.x-.5)*2.:1.-local.y;
         float sweep=(advance-charge)*(span.w>.5?.5*width:span.y);
         float band=1.-smoothstep(.014,.067+px,abs(sweep));
         float ahead=1.-smoothstep(-.18,.47,sweep);
         float danger=smoothstep(.42,1.,charge);
         vec2 q=vec2((local.x-.5)*width,radius);
         float mark,stamp,weight;
         if(span.w>.5){
           // A split runner with paired thorns and amber leaf nodes.
           float stem=q.x+.066*sin(4.2*q.y)+.022*sin(12.6*q.y);
           float lengthwise=abs(q.y)+stem*.37;
           float tip=abs(stem);
           float cut=abs(fract(lengthwise*1.417-tip*(1.23+.31*tip)+.21)-.5)*.41;
           float vine=min(abs(tip-.033),max(cut,tip-.466));
           float seed=length(vec2(stem,fract(lengthwise*1.417+.21)-.5));
           mark=min(vine,abs(seed-.094));
           stamp=.021;
           weight=.84;
         }else if(span.z>6.27){
           // Basalt schist broken into irregular cells. Trace a flash of
           // fire along their edges from the rim to the centre.
           vec2 g=(world-pivot)*1.32;
           g+=.089*sin(4.37*g.yx)+.108*sin(g.yx*2.1);
           vec2 cell=floor(g),frac=fract(g),pair=vec2(8.);
           for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
             vec2 off=vec2(x,y);
             vec2 lattice=cell+off;
             vec3 h=fract(lattice.xyx*vec3(.1031,.103,.0973));
             h+=dot(h,h.yzx+33.33);
             vec2 seed=.16+.68*fract((h.xx+h.yz)*h.zy);
             vec2 delta=off-frac+seed;
             float k=dot(delta,delta);
             pair=vec2(min(pair.x,k),min(max(pair.x,k),pair.y));
           }
           float crack=(pair.y-pair.x)*.30;
           float ring=abs(radius-span.x-.837*span.y);
           float rivet=fract(atan(world.y-pivot.y,world.x-pivot.x)*2.54648+.5);
           mark=min(crack,min(ring,abs(length(vec2((rivet-.5)*1.26,ring))-.131)));
           stamp=.017;
           weight=.93;
         }else{
           // The vane points toward the opening of the fan. A fine band
           // inside each edge makes the three safe passages easy to see.
           float barb=abs(q.x);
           float shaft=abs(barb-.028);
           float along=q.y-barb*.91;
           float quill=abs(fract(1.3*along+.045*sin(along*2.))- .5)*.53;
           float taper=max(barb-(radius*.329-.23),.025-radius*.012);
           mark=min(shaft,min(max(quill,taper),abs(edge.x-.174)));
           stamp=.0195;
           weight=.79;
         }
         float edgeInk=abs(d-.212);
         float cover=max(.009,px*.93);
         float glow=1.-smoothstep(.004,.167+cover,mark);
         float thread=1.-smoothstep(max(0.,stamp-cover),stamp+cover,mark);
         thread*=min(1.,.068/cover);
         float guide=1.-smoothstep(.002,.032+cover,edgeInk);
         float wick=max(thread*smoothstep(.125,.33,d)*weight,guide*.77);
         float heat=wick*(.41+.43*ahead+.16*danger);
         vec3 ink=mix(vec3(.29,.021,.016),flare,.36+.46*danger);
         vec3 fill=mix(ink,vec3(.072,.006,.021),shadow);
         fill+=flare*(.111+.18*ahead)*glow;
         fill=mix(fill,flare+.38*vec3(1.,.66,.21),min(1.,bright+.53*band+.73*heat));
         fill+=vec3(.65,.47,.27)*(stroke*(.24+heat)+.18*band*heat);
         float amount=.221+.142*danger+.497*shadow+.20*band+.173*stroke+.42*heat;
         if(gilt>0.) {
           // First strike is spent. Cut the whole of the overlapping
           // second claw out of the return mark, including its rim.
           float delta=abs(dot(world-pivot,crossCut.xy))-crossCut.z;
           if(span.w>.5&&delta<=0.)discard;
           float trim=span.w>.5?min(d,delta):d;
           float gilded=1.-smoothstep(.021,.071+px,abs(trim-.044));
           float inlay=1.-smoothstep(.009,.049+px,abs(trim-.162));
           float tracer=span.w>.5?abs(radius)/3.80:local.y;
           float shimmer=1.-smoothstep(.022,.18,abs(tracer-(1.-drain)));
           float etched=clamp(.72*thread+.49*glow,0.,1.);
           vec3 verdigris=mix(vec3(.006,.085,.095),vec3(.014,.487,.34),.47*etched+.38*shimmer);
           vec3 leafGold=mix(vec3(.941,.504,.052),vec3(1.47,1.32,.678),max(shimmer,gilded));
           fill=mix(verdigris,leafGold,clamp(gilded+.81*inlay+.86*etched+.23*shimmer,0.,1.));
           amount=.61+.32*max(gilded,etched)+.23*shimmer;
         }
         gl_FragColor=vec4(fill,clamp(amount,0.,.99)*fadeOut);
         #include <colorspace_fragment>
       }`,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    m.forceSinglePass = true;
    const mesh = new T.Mesh(g, m);
    mesh.name = "Guardian strike boundary";
    if (inclined) Art.hills.range(mesh, view.rangeGround.userData.highlands);
    mesh.userData.ownShutter = true;
    mesh.renderOrder = 2;
    mesh.raycast = () => {};
    return mesh;
  }
  // Share a batch for the entire volley. Each branch has a buried length
  // and a release time. Move real, rigid points through the ground instead
  // of vertically stretching all of them at once. All motion is sampled
  // from the combat clock so a stopped frame holds every chip in the air.
  function teeth(id, zones) {
    const f = new Form(),
      glow = lit(shine[id]),
      rand = Art.random(643127 + id);
    const spans = new Map();
    function mark(motion) {
      for (const [mat, part] of f.parts) {
        if (!spans.has(mat)) spans.set(mat, []);
        const list = spans.get(mat),
          from = list.at(-1)?.end ?? 0;
        if (from < part.p.length) list.push({ from, end: part.p.length, motion });
      }
    }
    const pick = (items) => items[Math.floor(items.length * rand())];
    const dirt = [0x6c4931, 0x473125, 0x917052, 0x493126];
    const shell = [0x292332, 0x55353a, 0x723c2c, 0x332330];
    const frost = [0x70a6b6, 0xd1eafa, 0x91b5d5, 0x4f798d];
    for (const zone of zones) {
      const count = [15, 25, 9][id];
      for (let i = 0; i < count; i++) {
        const u = (i + 0.19 + 0.62 * rand()) / count;
        const v = id === 0 ? u : id === 1 ? 0.53 + rand() * 0.37 : 0.365 + rand() * 0.565;
        const q = S.location(zone, id === 0 ? 0.177 + 0.646 * rand() : u, v);
        const { x, z } = q;
        if (!FrostReach.free(x, z, 0.132)) continue;
        const turn = zone.angle + (id === 0 ? (v > 0.5 ? 0 : pi) : (2 * u - 1) * zone.span);
        const yaw = turn + (rand() - 0.5) * [1.28, 0.71, 0.47][id];
        const dx = sin(yaw),
          dz = cos(yaw);
        const size = 0.73 + 0.49 * rand(),
          side = rand() < 0.5 ? 1 : -1;
        const delay = 0.003 + rand() * 0.013 + 0.029 * (id === 0 ? abs(2 * v - 1) : v);
        const h = [0.728, 0.61, 0.82][id] * size * (i % 3 === 1 ? 1.23 : 0.916);
        const point = (fore, across, y, r) => [
          x + size * (dx * fore + dz * across),
          h * y,
          z + size * (dz * fore - dx * across),
          r * size,
        ];
        if (id === 0) {
          // Torn bark, two hooked barbs and a thin line of sap on the
          // inside bend. Stagger the roots on either side of the fault.
          const bark = pick([0x4c2f25, 0x47251a, 0x6f4229, 0x503428]);
          const bend = side * (0.057 + rand() * 0.06);
          f.sweep(
            bark,
            [
              point(-0.065, 0, -0.21, 0.151),
              point(-0.035, 0, 0.143, 0.145),
              point(-0.071, bend, 0.38, 0.106),
              point(-0.048, bend, 0.61, 0.089),
              point(0.034, 0.61 * bend, 0.815, 0.057),
              point(0.129, 0, 0.945, 0.027),
              point(0.213, -0.36 * bend, 1, 0.002),
            ],
            8
          );
          for (const d of sides) {
            f.sweep(
              d === side ? 0x846344 : 0x696144,
              [
                point(-0.071, bend + 0.01 * d, 0.42, 0.061),
                point(-0.108, bend + 0.105 * d, 0.49, 0.045),
                point(-0.117, bend + 0.174 * d, 0.63, 0.027),
                point(-0.109, bend + 0.21 * d, 0.726, 0.002),
              ],
              5
            );
            f.sweep(
              glow,
              [
                point(-0.033, d * 0.139, 0.034, 0.012),
                point(-0.073, bend + d * 0.104, 0.38, 0.018),
                point(-0.05, bend + d * 0.088, 0.61, 0.012),
                point(0.036, 0.62 * bend + d * 0.054, 0.814, 0.003),
              ],
              4
            );
          }
          f.rock(pick(dirt), x, 0.003, z, 0.448, 0.211, 0.375, 0.3, yaw);
        } else if (id === 1) {
          // A black cap tears away from a hotter core. Put the bright
          // part at the crack so the two annuli can be read independently.
          const tilt = (rand() - 0.5) * 0.16;
          f.rock(pick(shell), x, 0.079, z, 0.47, 0.27, 0.423, 0.31, yaw);
          f.sweep(
            glow,
            [
              point(0, 0, -0.087, 0.184),
              point(0.02, tilt, 0.19, 0.148),
              point(0.08, tilt, 0.435, 0.068),
              point(0.159, 0, 0.713, 0.009),
            ],
            6
          );
          for (const d of sides) {
            f.sweep(
              pick(shell),
              [
                point(0, d * 0.107, -0.09, 0.124),
                point(0.018, tilt + d * 0.158, 0.29, 0.108),
                point(0.103, tilt + d * 0.18, 0.57, 0.053),
                point(0.164, tilt + d * 0.18, 0.57 + 0.394 * rand(), 0.004),
              ],
              5
            );
          }
        } else {
          // Split mineral faces around a long blue spine. Each pair points
          // along its own sector. Keep the lanes between feathers open.
          const tilt = (rand() - 0.5) * 0.093;
          f.sweep(
            pick(frost),
            [
              point(0, 0, -0.135, 0.133),
              point(0.061, tilt, 0.32, 0.154),
              point(0.192, tilt, 0.71, 0.081),
              point(0.298, 0, 1, 0.001),
            ],
            5
          );
          f.sweep(
            glow,
            [
              point(-0.083, 0, 0.035, 0.021),
              point(-0.07, tilt, 0.315, 0.019),
              point(0.134, tilt, 0.71, 0.016),
              point(0.306, 0, 1.015, 0.004),
            ],
            4
          );
          f.sweep(
            silver,
            [
              point(0, 0.058 * side, -0.048, 0.066),
              point(0.087, 0.172 * side, 0.291, 0.082),
              point(0.181, 0.244 * side, 0.562, 0.001),
            ],
            5
          );
        }
        mark({ drop: 0.154 + h, delay, time: 0.063 + 0.039 * rand() });
        for (let j = 0; j < (id === 0 ? 4 : 3); j++) {
          const a = yaw + (rand() - 0.5) * 4.765;
          const speed = 0.426 + 1.03 * rand();
          const lift = 0.059 + 0.127 * rand(),
            r = 0.041 + 0.071 * rand();
          const chip = j === 0 ? glow : pick([dirt, shell, frost][id]);
          const cx = x + 0.127 * sin(a),
            cz = z + 0.127 * cos(a);
          f.rock(chip, cx, lift, cz, r, r * (0.73 + 0.87 * rand()), r * 0.7, rand() * 2, a);
          mark({
            cx,
            cz,
            delay,
            time: 0.2 + 0.133 * rand(),
            vx: sin(a) * speed,
            vz: cos(a) * speed,
            gravity: 15 + 5 * rand(),
            spin: (rand() < 0.5 ? 1 : -1) * (6 + rand() * 11),
          });
        }
      }
    }
    const root = make(f, "Oath strike");
    root.position.y = 0.055;
    const motion = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      const p = g.attributes.position;
      p.setUsage(T.DynamicDrawUsage);
      g.computeBoundingSphere();
      g.boundingSphere.radius += 0.83;
      motion.push({ p, bind: p.array.slice(), blocks: spans.get(o.material) });
    });
    const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
    let last = NaN,
      settings = -1;
    root.userData.burst = (age, reduced) => {
      if (age === last && reduced === settings) return;
      last = age;
      settings = reduced;
      for (const { p, bind, blocks } of motion) {
        const a = p.array;
        for (const { from, end, motion: m } of blocks) {
          const local = age - m.delay;
          if (m.drop) {
            const rise = 1 - Math.pow(1 - clamp(local / m.time), 3);
            const settle = 1 - ease((age - 0.146 - m.delay) / (0.219 - m.delay));
            const dy = m.drop * (rise * settle * (reduced ? 0.55 : 1) - 1);
            for (let k = from; k < end; k += 3) a[k + 1] = bind[k + 1] + dy;
          } else {
            const t = clamp(local / m.time) * m.time;
            const alive = (1 - ease((t / m.time - 0.79) / 0.21)) * ease(t * 85);
            const jump = m.gravity * t * (m.time - t) * 0.5;
            const height = jump - 0.175 * (1 - alive);
            const x = m.cx + m.vx * t,
              z = m.cz + m.vz * t;
            const c = cos(t * m.spin),
              s = sin(t * m.spin);
            for (let k = from; k < end; k += 3) {
              const u = bind[k] - m.cx,
                v = bind[k + 2] - m.cz;
              a[k] = x + (c * u - s * v) * alive;
              a[k + 2] = z + (s * u + c * v) * alive;
              a[k + 1] = reduced ? -0.19 : bind[k + 1] * alive + height;
            }
          }
        }
        p.needsUpdate = true;
      }
    };
    return root;
  }
  function showVolley(view, state) {
    const root = new T.Group();
    const stages = [];
    for (const time of [state.first, state.last]) {
      const zones = state.zones.filter((p) => p.time === time);
      const stripe = warning(view, state.id, zones);
      if (time === state.first && zones[0].scar) {
        const across = state.zones.find((p) => p.time === state.last);
        stripe.material.uniforms.crossCut.value.set(cos(across.angle),-sin(across.angle),across.span);
      }
      const strike = teeth(state.id, zones);
      root.add(stripe, strike);
      stages.push({ time, stripe, strike });
    }
    root.userData.stages = stages;
    return root;
  }
  function displayVolley(view, row, c) {
    // A read-only replay copies the moving clock but shares one set of
    // immutable strike outlines. Rebuild meshes only on a new volley.
    if (c && c.zones === row.cast?.zones) row.cast = c;
    if (c !== row.cast) {
      if (row.volley) Art.release(row.volley);
      row.volley = null;
      row.cast = c;
      if (!c) return;
      row.volley = showVolley(view, c);
      row.group.add(row.volley);
    }
    if (!c) return;
    for (const { time, stripe, strike } of row.volley.userData.stages) {
      const start = time === c.first ? 0 : c.first;
      const local = c.age - time;
      const first = time === c.first;
      const safe = first && (S.signing(c) || !!c.traced);
      const left = c.traced ? clamp(1-(c.age-c.traced)/.239) : 1;
      stripe.visible = safe ? c.age < c.last && left > 0 : c.age >= start && local < 0.36;
      const u = stripe.material.uniforms;
      u.charge.value = clamp((c.age - start) / (time - start));
      u.gilt.value = Number(safe);
      u.drain.value = view.feedback ? clamp((c.age-c.first)/(c.last-c.first)) : .44;
      u.fadeOut.value = safe ? left : clamp(1 - local / 0.36);
      u.stroke.value = local < 0 ? 0 : clamp(1 - local / 0.23);
      strike.visible = local >= 0 && local < 0.364;
      if (strike.visible) strike.userData.burst(local, view.feedback === 0 || view.feedback === false);
    }
  }
  // A single reusable triangle stream. The crossing stays at its surveyed
  // position while the far end follows the moving keeper. Evaluate from
  // simulation time for exact pause, replay and different render rates.
  function filament(id) {
    const maxQuads = 192;
    const geometry = new T.BufferGeometry();
    const p = new T.BufferAttribute(new Float32Array(maxQuads*12),3);
    const c = new T.BufferAttribute(new Float32Array(maxQuads*16),4);
    geometry.setAttribute("position",p.setUsage(T.DynamicDrawUsage));
    geometry.setAttribute("color",c.setUsage(T.DynamicDrawUsage));
    const faces = [];
    for(let i=0;i<maxQuads;i++){
      const n=4*i;
      faces.push(n,n+1,n+2,n+2,n+3,n);
    }
    geometry.setIndex(faces);
    const material=new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,side:T.DoubleSide,
      depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
    });
    material.forceSinglePass=true;
    const mesh = new T.Mesh(geometry,material);
    mesh.name="Return over the spent seal";
    mesh.renderOrder=7;
    mesh.raycast=()=>{};
    mesh.frustumCulled=false;
    mesh.userData.ownShutter=true;
    const gold=new T.Color(0xffc34d),ice=new T.Color(0xd8fff8);
    const tip=new T.Color(shine[id]);
    const lift=[1.49,1.43,2.03][id];
    let count=0;
    function point(x,y,z,ink,mix){
      p.setXYZ(count,x,y,z);
      c.setXYZW(count,ink.r,ink.g,ink.b,clamp(mix));
      count++;
    }
    function rosette(x,y,z,rise,r,arm,turn,alpha,n,spread){
      const segments=n*2;
      for(let j=0;j<segments;j++){
        const a=turn+tau*j/segments,b=turn+tau*(j+1)/segments;
        const color=j%4<2?gold:tip;
        const r1=r*(j%2?1:1+arm),r2=r*(j%2?1+arm:1);
        const core=r*(1-spread);
        point(x+core*sin(a),y,z+core*cos(a),color,alpha*.254);
        point(x+r1*sin(a),y+(j%2?0:rise),z+r1*cos(a),ice,alpha);
        point(x+r2*sin(b),y+(j%2?rise:0),z+r2*cos(b),color,alpha*.87);
        point(x+core*sin(b),y,z+core*cos(b),color,alpha*.49);
      }
    }
    function pose(s,reduced){
      const e=s.foe,r=s.ribbon;
      count=0;
      const t=s.age-r.at;
      const struck=r.hit!=null;
      const age=struck?s.age-r.hit:0;
      const score=struck?clamp(1-age/.42):clamp(e.opening/.267);
      if(!score){
        geometry.setDrawRange(0,0);
        return;
      }
      const dx=e.x-r.x,dz=e.z-r.z;
      const length=Math.max(.01,Math.hypot(dx,dz));
      const a=dx/length,b=dz/length;
      const phase=reduced?0:t*2.8;
      if(t<.48&&!reduced){
        const u=clamp(t/.45);
        rosette(r.x,.063,r.z,.093, .286+.652*u,.39,phase*.53,score*(1-u),12,.157);
        for(let k=0;k<3;k++){
          const turn=tau*k/3;
          const ink=k===1?tip:gold;
          // Smoothly trail the front of the spiral without rotating
          // either end away from its anchor.
          const high=clamp(1.723*u-k*.091),low=clamp(1.821*u-.877);
          let tx,tz,ty,w,opacity;
          for(let j=0;j<=20;j++){
            const v=j/20;
            const f=low+v*(high-low);
            const theta=turn-5.38*f+1.391*phase;
            const envelope=sin(pi*f),leaf=sin(pi*v);
            const across=sin(theta)*envelope*.398;
            const x=r.x+dx*f+across*b,z=r.z+dz*f-across*a;
            const y=.114+f*(lift-.114)+(.269*cos(theta)+.55)*envelope;
            const width=leaf*(k?.039:.082);
            const alpha=leaf*score*min(1,(1-u)*3);
            if(j){
              point(tx-b*w,ty+w*.6,tz+a*w,ink,opacity);
              point(tx+b*w,ty-w*.6,tz-a*w,ice,opacity*.768);
              point(x+b*width,y-width*.6,z-a*width,ice,alpha);
              point(x-b*width,y+width*.6,z+a*width,ink,alpha*.793);
            }
            tx=x;ty=y;tz=z;w=width;opacity=alpha;
          }
        }
      }
      const x=struck?r.hitX:e.x,z=struck?r.hitZ:e.z;
      const bloom=reduced||!struck?0:1-score;
      rosette(x,.111,z,.236,.657+.855*bloom,.387,phase*.29,score*.893,9,.102);
      if(!struck||!reduced){
        const pieces=struck?19:6;
        const liftIn=reduced?1:clamp(t/.231);
        const fade=score*liftIn;
        for(let k=0;k<pieces;k++){
          const a=tau*k/pieces+phase*.55,sn=sin(a),cs=cos(a);
          const front=.677+.117*(k%2)+bloom*(1.041+(k%5)*.127);
          const x0=x+sn*front,z0=z+cs*front;
          const y=.162+liftIn*(.19+.128*(k%2))+bloom*(lift*.5+(k%3)*.43);
          const w=(struck?.059:.046)*fade;
          const rise=(struck?.38:.174)*fade;
          point(x0-cs*w,y,z0+sn*w,tip,fade);
          point(x0+bloom*sn*.34,y+rise,z0+bloom*cs*.34,ice,fade*.62);
          point(x0+cs*w,y,z0-sn*w,gold,fade);
          point(x0,y-rise*.39,z0,gold,fade*.45);
        }
      }
      p.needsUpdate=c.needsUpdate=true;
      geometry.setDrawRange(0,count/4*6);
    }
    mesh.userData.pose=pose;
    return mesh;
  }
  function returned(row,s,view) {
    const next = s?.ribbon;
    const active = next && (next.hit!=null?s.age-next.hit<.42:s.foe.turned&&s.foe.opening>0);
    if(!active){
      if(row.fibre)row.fibre.visible=false;
      return;
    }
    if(!row.fibre){
      row.fibre=filament(s.id);
      row.group.add(row.fibre);
    }
    row.fibre.visible=true;
    row.fibre.userData.pose(s,!view.feedback);
  }
  function build(view) {
    const root = new T.Group();
    root.name = "The oath keepers";
    root.userData.spoor = S.lairs.map((l) => {
      const group = new T.Group();
      group.name = l.name;
      group.visible = false;
      root.add(group);
      return { group, l, cast: null, volley: null };
    });
    step(view, root, 0);
    return root;
  }
  function step(view, root, dt) {
    const g = view.game,
      s = g.range?.spoor,
      scout = g.range?.scout,
      focus = scout || g.h;
    const reach = scout ? min(72, view.scene?.fog?.far || 82) : view.camera?.isPerspectiveCamera ? 56 : 31;
    if (s?.storm || root.userData.tempest) Art.storm.step(view, root, s);
    for (const row of root.userData.spoor) {
      const { l, group } = row;
      const active = s?.id === l.id;
      group.visible = active || (FrostReach.gap(focus, l) < reach && S.marked(g.s, l.id));
      if (!group.visible) {
        if (row.volley) displayVolley(view, row, null);
        if (row.fibre) row.fibre.visible=false;
        continue;
      }
      if (!row.seal) {
        row.seal = seal(l);
        row.regalia = crown(l.id);
        row.ring = threshold(l);
        group.add(row.seal, row.regalia, row.ring);
      }
      row.seal.visible = !active;
      row.ring.visible = active;
      row.regalia.visible = false;
      returned(row,active?s:null,view);
      displayVolley(view, row, active ? s.cast : null);
      if (!active) continue;
      crest(row, s, view.units.get(s.foe));
    }
  }
  function crest(row, s, actor) {
      const { l } = row;
      const rig = actor?.userData;
      const anchor = l.id === 0 ? rig?.fangs?.head : l.id === 1 ? rig?.tack : rig?.pinion?.[1];
      if (anchor) {
        anchor.updateWorldMatrix(true, false);
        row.regalia.matrix.copy(anchor.matrixWorld);
        row.regalia.userData.forGuardian = { x: s.foe.x, z: s.foe.z };
        row.regalia.matrixWorldNeedsUpdate = true;
        row.regalia.visible = true;
      }
  }

  // The paused live world keeps its own crown, ground scars, lightning,
  // light and buffers. A take has one private group for the entire scrub.
  function witness(view, ui, s) {
    if (!s.alive) {
      if (ui.keeper) ui.keeper.group.visible = false;
      return;
    }
    if (!ui.keeper) {
      const l = S.lairs[s.id], group = new T.Group();
      const regalia = crown(s.id);
      group.add(threshold(l), regalia);
      ui.group.add(group);
      ui.keeper = { group, l, regalia, cast: null, volley: null };
    }
    const row = ui.keeper;
    row.group.visible = true;
    row.regalia.visible = false;
    returned(row, s, view);
    displayVolley(view, row, s.cast);
    crest(row, s, ui.tape.enemies[0][1]);
    // The replayed light already includes the original flash.
    if (s.storm || row.group.userData.tempest) Art.storm.step(view, row.group, s, false);
  }
  // Borrow the creature's own loading and recovery poses without publishing
  // a fake hunt to damage, targeting, ordinary combat warnings or replays.
  function pose(e, g) {
    const s = g.range?.spoor;
    if (!s || e !== s.foe || !s.cast || e.hp <= 0 || e.stun > 0) return e;
    const c = s.cast,
      span = 0.274;
    const second = c.age >= c.first + span;
    const end = second ? c.last : c.first,
      start = second ? c.first + span : 0;
    if (c.age >= end + span) return e;
    const attack = FrostWild.beasts[s.id];
    return {
      ...e,
      hunt: {
        id: e.creature,
        x: e.x,
        z: e.z,
        angle: c.angle,
        r: attack.r,
        inner: 0,
        length: attack.reach,
        time: max(0, end - c.age),
        max: end - start,
        active: max(0, c.age - end),
        fired: c.age >= end,
        span,
        coil: 0,
      },
    };
  }
  return { build, step, pose, witness };
})();
