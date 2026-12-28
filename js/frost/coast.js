"use strict";
// The sunken breakwater, and a player-built beacon on the city's north pier.
Object.assign(
  Art,
  (() => {
    const { T, pi, tau, Form, lit, alloy, tile, random, polar } = Art;
    const black = alloy(0x292b38),
      green = alloy(0x367971),
      bronze = alloy(0xae7038),
      gold = alloy(0xe4b464),
      salt = tile(2, 0xc0c6c5),
      iron = tile(5, 0x7389ac),
      block = tile(2, 0x929fae),
      slate = tile(4, 0x7c8c9b),
      night = tile(5, 0x363f52),
      ember = lit(0xffd28a),
      surf = lit(0x89fffb);
    const sides = [-1, 1];
    // A turbulent shore with two counterpropagating wave trains. The cached
    // pass writes the same visibility tag for glints as the water in the port.
    function surfWater(f, storm = false, offshore = false, polar = false) {
      const noise = Art.waveNoise(),
        time = { value: 0 };
      noise.repeat.set(8, 11);
      f.group.userData.seaTime = time;
      const m = new T.MeshBasicMaterial({ map: noise });
      m.defines = { CACHED: Art.software ? 1 : 0, GALE: storm ? 1 : 0, OFFSHORE: offshore ? 1 : 0, POLAR: polar ? 1 : 0 };
      m.onBeforeCompile = (s) => {
        s.uniforms.tide = time;
        if (storm) {
          s.vertexShader =
            "uniform float tide;\n" +
            s.vertexShader.replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
            vec2 p=position.xy;
            float wave=sin(p.x*1.32-p.y*.64+tide*2.4)*.36+sin(p.y*1.38+tide*2.21)*.42+sin(dot(p,vec2(.61,2.7))+tide*3.1)*.22;
            transformed.z+=wave*mix(.194,.54,smoothstep(10.,21.,length(p))); `,
            );
        }
        s.fragmentShader =
          "uniform float tide;\n" +
          s.fragmentShader
            .replace(
              "#include <map_fragment>",
              `
        vec2 pos=(vMapUv/vec2(8.,11.)-.5)*120.;
        vec2 coast=abs(pos)-vec2(10.66,9.67);
        float shore=length(max(vec2(0.),coast))+min(max(coast.x,coast.y),0.);
        #if POLAR == 1
          shore=length(pos)-9.42;
        #endif
        vec2 current=vec2(.024,-.032)*tide;
        vec3 longWave=texture2D(map,vMapUv*.63-current*.61).rgb-.5;
        vec3 swell=texture2D(map,vMapUv+current+longWave.xy*.069).rgb-.5;
        vec3 ripples=texture2D(map,mat2(-1.23,1.31,-1.55,-1.9)*vMapUv-current*1.41).rgb-.5;
        vec3 chop=texture2D(map,mat2(2.27,4.36,-4.08,2.21)*vMapUv+current*2.34+swell.xy*.114).rgb-.5;
        vec3 lace=texture2D(map,mat2(6.85,3.47,-2.34,8.59)*vMapUv-current*3.05+ripples.xy*.138).rgb-.5;
        vec2 slope=swell.xy*.82+longWave.xy*.51+ripples.xy*.52+chop.xy*.39+lace.xy*.27;
        float crest=swell.z+longWave.z*.8+ripples.z*.55+chop.z*.34;
        float glint=smoothstep(.263,.641,slope.y*.82+slope.x*.76+.49*crest);
        float depth=smoothstep(.19,10.,shore+longWave.z*4.3+swell.z);
        vec3 water=mix(vec3(.005,.133,.155),vec3(.002,.012,.061),depth);
        water*=.66+.72*crest+.47*slope.x;
        float curl=abs(sin(shore*4.3+tide*1.68+crest*1.9+slope.x*.53));
        float boil=exp(-max(0.,shore-.42)*.84);
        float foamSeed=crest+.24*slope.y+.92*chop.z+.52*lace.y;
        float flecks=smoothstep(.44,.475,foamSeed+.22*lace.x);
        float band=smoothstep(.65,.958,curl+chop.x*.38+slope.y*.372);
        float foam=clamp(.55*smoothstep(.441,.6,foamSeed)+boil*band*(.54+.33*lace.z)*smoothstep(-.24,.21,foamSeed),0.,1.);
        foam+=.47*flecks*smoothstep(.1,.26,crest)+boil*.22*step(.05,lace.r)*band;
        float sky=smoothstep(.1,.43,slope.y*.82+slope.x*.42-chop.z);
        water+=vec3(.031,.08,.131)*sky+vec3(.65,.81,.94)*pow(glint,5.);
        water+=vec3(.53,.81,.89)*foam+vec3(.16,.34,.49)*glint*.45;
        #if GALE == 1
          float sun=clamp(.5+.43*sin(atan(pos.x+6.,pos.y+13.)*4.)+.55*depth,.0,1.);
          water=water*vec3(.61,.84,.77)+vec3(.046,.22,.19)*(1.-depth)*max(.06,.4+crest);
          water+=vec3(.54,.131,.046)*glint*sun*.78+vec3(.4,.13,.031)*pow(glint,5.)+.15*foam;
        #endif
        float lamp=abs(mod(pos.y+.16+3.27,6.54)-3.27);
        float warm=exp(-abs(lamp+slope.y*1.1)*2.-max(0.,shore)*.51)*smoothstep(.012,.34,crest);
        #if OFFSHORE == 1
          water=water*vec3(.359,.402,.567)+vec3(.001,.014,.021);
          warm*=.506;
        #endif
        #if POLAR == 1
          vec2 q=pos+slope*.94;
          float north=.29+.53*smoothstep(.23,.8,swell.y+depth+crest*.71);
          float pool=exp(-max(shore,0.)*.432);
          float curtain=sin(q.x*1.033+sin(q.y*.71+tide*.635)+swell.z*2.3);
          water*=vec3(.452,.81,.891);
          water+=vec3(.0,.123,.153)*pool;
          water+=vec3(.045,.293,.246)*(.48+.31*curtain)*north*max(0.,.47+chop.z+depth*.14);
          water+=vec3(.16,.39,.36)*pow(glint,3.)+.29*foam;
          warm+=exp(-abs(abs(q.x)-12.89)*1.37)*step(.54,q.y)*smoothstep(.11,.82,.21+crest+.17*chop.x);
        #endif
        diffuseColor.rgb=water+vec3(.98,.361,.09)*warm;
      `,
            )
            .replace(
              "#include <opaque_fragment>",
              `
        #include <opaque_fragment>
        #if CACHED == 1
          gl_FragColor.a=.5;
        #endif
      `,
            );
      };
      const cuts = storm ? (Art.software ? 88 : 164) : 1;
      const geo = new T.PlaneGeometry(120, 120, cuts, cuts);
      const sea = new T.Mesh(geo, m);
      sea.rotation.x = -pi / 2;
      sea.position.y = -0.62;
      f.group.add(sea);
    }
    function paving() {
      const { x, z } = Frost.shore;
      const w = x * 2 + 1.62,
        h = z * 2 + 1.62;
      const m = new T.MeshPhongMaterial({ map: Art.maps[0], shininess: 36, specular: 0x273849 });
      m.onBeforeCompile = (s) => {
        s.uniforms.span = { value: new T.Vector2(w, h) };
        s.fragmentShader =
          "uniform vec2 span;\n" +
          s.fragmentShader
            .replace(
              "#include <map_fragment>",
              `
        vec2 p=(vMapUv-.5)*span;
        vec2 grid=p/vec2(1.41,.91);
        grid.x+=mod(floor(grid.y),2.)*.5;
        vec2 cell=floor(grid);
        float key=fract(sin(dot(cell,vec2(35.74,22.86)))*433.771);
        vec2 uv=abs(fract(p*.121+key)*2.-1.);
        vec2 uv2=abs(fract(mat2(.15,.033,-.033,.15)*p+.2)*2.-1.);
        vec2 uv3=abs(fract(p*.061)*2.-1.);
        vec3 slate=texture2D(map,uv*vec2(.318,.48)+vec2(.341,.01)).rgb;
        vec3 basalt=texture2D(map,uv2*vec2(.318,.48)+vec2(.676,.01)).rgb;
        float wet=texture2D(map,uv3*vec2(.318,.48)+vec2(.341,.01)).g;
        vec2 cut=(.5-abs(fract(grid)-.5))*vec2(1.41,.91);
        float seam=min(cut.x,cut.y)+.073*(slate.g-.19);
        float gap=smoothstep(.003,.032,seam);
        float bevel=1.-smoothstep(.032,.068,seam);
        float slab=clamp(.36+.41*key+basalt.g,.18,1.);
        vec3 base=mix(slate,basalt,.49)*vec3(.43,.55,.73)*slab*.842;
        float channel=min(abs(abs(p.x)-8.38),abs(abs(p.y)-7.59));
        float pool=1.-smoothstep(.14,.306,wet+.052*slab+.033*slate.g);
        base*=mix(.69,1.07,gap)-.08*pool;
        base=mix(base,vec3(.014,.027,.047),.71*(1.-smoothstep(.12,.16,channel)));
        base+=vec3(.12,.086,.034)*(1.-smoothstep(.01,.027,abs(channel-.19)));
        float lamp=abs(mod(p.y+3.27,6.54)-3.27);
        float flare=exp(-abs(lamp+2.*(slate.g-.162))*.94-abs(abs(p.x)-10.)*.431);
        diffuseColor.rgb=base;
        totalEmissiveRadiance+=vec3(.57,.237,.07)*flare*pool;
        totalEmissiveRadiance+=vec3(.005,.026,.059)*pool*(.61+.52*basalt.r);
        float relief=slate.r*.337+basalt.r*.28+gap*.095-bevel*.046;
      `,
            )
            .replace(
              "#include <normal_fragment_maps>",
              `
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),0.)*2.1);
      `,
            );
      };
      const ground = new T.Mesh(new T.PlaneGeometry(w, h), m);
      ground.rotation.x = -pi / 2;
      ground.receiveShadow = true;
      return ground;
    }
    function rose(f) {
      const { band } = Art;
      const gilt = tile(5, 0xf4bb6b, 1.53);
      const banding = tile(5, 0x889aaf);
      for (const [r, k, c, gap] of [
        [0.04, 0.48, gilt, 0],
        [0.49, 0.66, green, 0],
        [0.74, 0.79, bronze, 0],
        [1.66, 1.707, bronze, 0],
        [2.25, 2.37, gilt, 0.01],
        [2.4, 2.86, banding, 0.023],
        [2.9, 2.971, gilt, 0],
        [3.04, 3.067, green, 0],
        [5.69, 5.733, green, 0],
        [5.75, 5.81, bronze, 0],
        [6.71, 6.78, gilt, 0.101],
      ]) {
        band(f, c, r, k, 0.011, 72, gap);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16,
          r = i % 4 === 0 ? 6.85 : i % 2 === 0 ? 5.44 : 3.789;
        for (const side of sides) {
          const end = polar(r, a, 0.017),
            c = polar(1.05, a + side * 0.235, 0.017),
            b = polar(0.71, a, 0.017);
          const mid = polar(r * 0.63, a + side * 0.058, 0.017);
          f.face(side === 1 ? banding : gilt, [b, c, mid, end]);
          f.beam(bronze, c, mid, 0.047, 0.039);
          f.beam(bronze, mid, end, 0.05, 0.041);
        }
        const [x, , z] = polar(2.631, a, 0.024);
        f.box(black, x, 0.023, z, 0.197, 0.022, 0.328, 0, a + pi / 4);
        f.box(i % 2 ? green : bronze, x, 0.039, z, 0.142, 0.011, 0.212, 0, a + pi / 4);
        if (i % 2 === 0) {
          for (let j = 0; j < 5; j++) {
            const b = a + 0.183 + j * 0.106;
            const [x, , z] = polar(5.61, b, 0.021);
            f.box(j === 2 ? gold : bronze, x, 0.02, z, 0.042, 0.022, j === 2 ? 0.36 : 0.157, 0, b);
          }
        }
      }
    }
    function firebowl(f, x, y, z, scale = 1) {
      const place = (dy, r, h, c) => f.rod(c, x, y + dy * scale, z, 2 * r * scale, h * scale, 2 * r * scale);
      place(0.072, 0.43, 0.179, black);
      place(0.191, 0.419, 0.056, gold);
      place(0.251, 0.484, 0.078, bronze);
      place(0.287, 0.403, 0.096, lit(0xff650e));
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        const at = (h, w, l) => [
          x + Math.sin(a) * w * scale,
          y + h * scale,
          z + Math.cos(a) * w * scale,
          l * scale,
        ];
        f.sweep(bronze, [at(0.141, 0.394, 0.074), at(0.34, 0.476, 0.048), at(0.573, 0.526, 0.003)], 6);
        f.sweep(
          i % 2 ? lit(0xff7a0f) : ember,
          [at(0.272, 0.226, 0.14), at(0.55, 0.143, 0.108), at(0.81 + Math.sin(i * 8) * 0.19, 0.217, 0.002)],
          6,
        );
      }
      f.orb(lit(0xfff6b7), x, y + 0.45 * scale, z, 0.35 * scale, 0.62 * scale, 0.37 * scale);
      f.glow(x, y + 0.61 * scale, z, 0xff6c23, 4.55 * scale, 0.968);
      f.glow(x, y + 0.66 * scale, z, 0xffbe54, 1.76 * scale, 0.939);
      f.group.userData.firepots.push({ x, y: y + 0.779 * scale, z });
    }
    function chain(f, x, y, z, u, v, w, sag, links = 26) {
      const yaw = Math.atan2(w - z, u - x);
      for (let i = 0; i < links; i++) {
        const a = i / (links - 1);
        const h = y + (v - y) * a - sag * 4 * a * (1 - a);
        const r = (Math.hypot(x - u, z - w) / (links - 1)) * 0.609;
        const g = new T.TorusGeometry(r, 0.023, 4, 9);
        f.mesh(
          g,
          i % 4 ? black : bronze,
          x + (u - x) * a,
          h,
          z + (w - z) * a,
          1,
          0.693,
          1,
          new T.Quaternion().setFromEuler(new T.Euler(i % 2 ? 0.157 : 1.447, -yaw, 0, "YXZ")),
        );
        g.dispose();
      }
    }
    function buttress(f, x, z, k, high) {
      const h = high ? 3.76 * k : 1.44 * k;
      f.box(slate, x, -0.386, z, 1.97, 0.891, 1.92);
      f.box(block, x, h * 0.5, z, 1.263, h, 1.247);
      for (const y of [0.046, 0.236, h - 0.141, h])
        f.box(y === h ? salt : iron, x, y, z, 1.552, 0.179, 1.492);
      f.box(bronze, x, h - 0.219, z, 1.534, 0.071, 1.453);
      for (const s of sides)
        for (const d of sides) {
          f.rod(black, x + s * 0.569, h * 0.5, z + d * 0.576, 0.237, h + 0.052, 0.237);
          for (const y of [0.338, h - 0.26])
            f.rod(gold, x + s * 0.569, y, z + d * 0.576, 0.293, 0.074, 0.293);
        }
      if (high) {
        f.rod(iron, x, h + 0.23, z, 1.392, 0.423, 1.392);
        f.tip(black, x, h + 1.69, z, 1.26, 2.611, 1.26);
        f.tip(bronze, x, h + 2.671, z, 0.421, 1.18, 0.421);
        for (const s of sides) {
          f.box(night, x, h * 0.47, z + s * 0.652, 0.66, h * 0.556, 0.117);
          f.box(green, x, h * 0.47, z + s * 0.721, 0.484, h * 0.513, 0.045);
          f.rock(gold, x, h * 0.49, z + s * 0.758, 0.422, 0.659, 0.119);
        }
      } else firebowl(f, x, h + 0.096, z, 0.921);
      return h;
    }
    function wreck(f, s) {
      const hull = new Form();
      Art.ship(hull, 0, 0, s, s === 1 ? 0 : 1);
      const g = hull.bake();
      g.position.set(15.22 * s, -1.186, s === 1 ? -9.17 : -3.63);
      g.rotation.set(0.31 * s, s * 0.852, -0.593 * s);
      f.group.add(g);
    }
    function seaFort() {
      const f = new Form(),
        rand = random(714);
      f.group.userData.firepots = [];
      surfWater(f);
      f.box(night, 0, -0.841, 0, 20.891, 1.551, 19.093);
      f.group.add(paving());
      rose(f);
      for (const s of sides) {
        // Low, broken southern edge leaves the whole playable deck visible.
        for (let j = -10; j <= 10; j++) {
          const z = s * 9.693;
          f.box(block, j, -0.59, z, 0.989, 1.218, 0.578, 0, rand() * 0.04);
          f.box(iron, j, 0.046, z, 0.954, 0.168, 0.545);
          if (j % 2 === 0) f.box(bronze, j, 0.148, z, 0.107, 0.058, 0.574);
          if (j % 3 === 0) {
            f.rock(slate, j, -0.34, z + s * 0.67, 1.25 + rand(), 1.37, 1.536);
            f.rock(block, j + 0.48, -0.532, z + s * 1.235, 1.04, 0.8, 0.991);
          }
        }
        const x = 10.627 * s;
        for (let i = -9; i <= 9; i++) {
          f.box(block, x, -0.647, i, 0.68, 1.361, 0.986, 0, rand() * 0.045);
          f.box(iron, x, 0.062, i, 0.717, 0.179, 0.95);
          if (i % 2 === 0) {
            f.rock(slate, x + s * 0.57, -0.41, i + 0.039, 1.543, 0.929, 0.915, 0, i);
            f.box(green, x, 0.161, i, 0.727, 0.043, 0.117);
          }
        }
        for (let i = -1; i <= 1; i++) {
          const z = i * 6.54;
          buttress(f, x, z, 1, false);
          if (i < 1) chain(f, x, 1.27, z + 0.62, x, 1.27, z + 5.93, 0.817, 26);
          else chain(f, x, 1.226, z + 0.63, x, 0.25, 9.732, 0.26, 13);
          if (i === -1) chain(f, x, 0.45, -9.532, x, 1.34, z - 0.703, 0.319, 12);
        }
        for (let i = 0; i < 2; i++) {
          const ax = s * (4.331 + 4.023 * i);
          buttress(f, ax, -10.39, 1.068 + i * 0.226, true);
          if (i === 0) {
            const mid = ax + 2.015 * s;
            for (let j = 0; j < 17; j++) {
              const a = ((j - 8) * pi) / 17;
              f.box(
                j % 3 ? salt : iron,
                mid + Math.sin(a) * 2.035,
                2.706 + Math.cos(a) * 2.261,
                -10.394,
                0.381,
                0.635,
                0.961,
                0,
                0,
                -a,
              );
              f.box(
                bronze,
                mid + Math.sin(a) * 2.076,
                2.706 + Math.cos(a) * 2.292,
                -9.886,
                0.334,
                0.064,
                0.107,
                0,
                0,
                -a,
              );
            }
            f.sweep(bronze, [
              [ax, 3.594, -9.646, 0.044],
              [mid, 4.525, -9.628, 0.057],
              [ax + 4.018 * s, 3.586, -9.672, 0.033],
            ]);
            for (let j = 0; j < 3; j++) {
              const v = (j - 1) * 0.473;
              f.rod(black, mid + v, 3.937, -9.631, 0.034, 0.84, 0.034);
              f.rock(lit(0xffb45a), mid + v, 3.351, -9.636, 0.157, 0.412, 0.157);
            }
            f.glow(mid, 3.39, -9.585, 0xff914a, 2.14, 0.718);
          }
        }
        buttress(f, s * 1.414, -10.241, 0.864, false);
        chain(f, s * 1.33, 1.14, -10.24, s * 4.415, 2.934, -10.24, 0.429, 16);
        // Unlit ruins, roofs and sea stacks fade under the marine layer.
        for (let j = 0; j < 41; j++) {
          const far = rand() * 14;
          const x = s * (13 + rand() * 13);
          const z = j % 2 === 0 ? rand() * 37 - 22 : -14.5 - far;
          const k = 1.19 + rand() * 3.348;
          f.rock(slate, x, -0.538, z, k, 1.17 + k * 0.51, k * 1.31, 0.1, -k, rand() * 0.73);
          if (j % 3 === 0 && Math.abs(z) > 10.4) {
            const h = k * (0.42 + rand() * 0.899);
            f.turn(
              iron,
              x,
              -1,
              z,
              [
                [0, k * 0.465],
                [h + 0.4, k * 0.241],
                [h + 1, 0.581],
                [h * 2.05, 0.017],
              ],
              1,
              6,
              0.08,
              0.31,
              rand() * 0.3,
            );
          }
        }
        for (let j = 0; j < 5; j++) {
          const x = s * (1.782 + j * 5.3),
            z = -19.99 + rand() * 4.227;
          const high = rand() > 0.256;
          const h = high ? 1.05 + rand() * 1.241 : 0.327;
          Art.tower(f, x, z, 4.517 * h, 0x295573);
          f.rock(slate, x, -0.81, z, 5, 3.51, 5);
        }
        wreck(f, s);
      }
      for (let j = 0; j < 122; j++) {
        const s = j % 2 ? 1 : -1,
          w = 0.085 + rand() * 0.364;
        const x = j < 58 ? s * (9.66 - rand() * 0.974) : rand() * 19 - 9.5;
        const z = j < 58 ? rand() * 17.4 - 8.7 : s * (8.85 - rand() * 1.024);
        f.rock(slate, x, 0.033, z, w, 0.477 * w, 0.988 * w, 0, rand() * tau);
      }
      return f.bake();
    }
    const beaconFinishes = [
      { roof: 0x53c7bd, trim: 0x16625d, light: 0x57fff2, cloth: 0x22636a },
      { roof: 0xff7c3a, trim: 0xa52e15, light: 0xffbf52, cloth: 0x9c2520 },
      { roof: 0xbf8ad5, trim: 0x602b66, light: 0xc599ff, cloth: 0x732f63 },
    ];
    function turretRoof(f, x, y, z, r, h, style, cap) {
      const tileRoof = tile(3, style.roof, 1.61);
      const n = cap ? 16 : 8;
      const roof = (metal, base, top, a, b) =>
        f.turn(
          metal,
          x,
          y,
          z,
          [
            [h * base, r * a],
            [h * top, r * b],
          ],
          1,
          n,
        );
      roof(black, -0.071, 0.028, 0.952, 1.03);
      roof(gold, 0.004, 0.058, 1.05, 1.028);
      roof(tileRoof, 0.056, 0.43, 1.016, 0.534);
      roof(alloy(style.trim), 0.421, 0.466, 0.562, 0.523);
      roof(tileRoof, 0.465, 0.93, 0.522, 0.109);
      roof(bronze, 0.918, 0.982, 0.144, 0.112);
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n;
        const point = (rad, u, w) => [x + r * rad * Math.sin(a), y + u * h, z + r * rad * Math.cos(a), w * r];
        f.sweep(
          i % 2 === 0 ? gold : alloy(style.trim),
          [point(1.036, 0.054, 0.026), point(0.534, 0.437, 0.022), point(0.121, 0.929, 0.018)],
          5,
        );
        if (cap && i % 2 === 0) {
          f.rock(gold, ...point(0.857, 0.201, 0).slice(0, 3), 0.187, 0.256, 0.141, -0.58, a);
          f.rock(lit(style.light), ...point(0.898, 0.215, 0).slice(0, 3), 0.082, 0.119, 0.097, -0.58, a);
        }
      }
      f.rod(gold, x, y + h * 0.97, z, r * 0.221, h * 0.039, r * 0.22);
      f.orb(gold, x, y + h, z, r * 0.21, r * 0.21, r * 0.21);
      f.tip(bronze, x, y + h + r * 0.36, z, r * 0.169, r * 0.728, r * 0.169);
    }
    // World height and radius are passed independently so the stone courses,
    // leaded windows and galleries survive upgrades without being stretched.
    function beacon(tide, studio = false, tint = 0) {
      const f = new Form(),
        level = Math.max(tide.tower, 1);
      const style = {...beaconFinishes[tide.style]};
      if (tint) style.light = tint;
      const trim = alloy(style.trim),
        gem = lit(style.light);
      const linen = tile(1, 0xffefd3),
        stone = tile(2, 0xe4dfc9);
      const h = 5.648 + level * 1.073;
      const r = (y) => 1.773 - (0.933 * y) / h;
      const ring = (paint, y, radius, height) =>
        f.turn(
          paint,
          0,
          y,
          0,
          [
            [-height * 0.5, radius],
            [height * 0.5, radius],
          ],
          1,
          20,
        );
      const local = (a, x, y, z) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
      const skin = (paint, y, rad, depth, n = 18, shift = 0) => {
        for (let i = 0; i < n; i++) {
          const a = ((i + shift) * tau) / n;
          f.box(paint, ...polar(rad, a, y), 2 * rad * Math.tan(pi / n) * 0.978, depth, 0.198, 0, a);
        }
      };
      const frames = (a, y, w, k, door = false) => {
        const point = (x, t, z) => local(a, x * w, y + t * k, r(y + t * k) + z);
        const box = (paint, x, t, z, u, b, d) => f.box(paint, ...point(x, t, z), u * w, b * k, d, -0.118, a);
        box(black, 0, 0.418, 0.056, 1.048, 0.846, 0.105);
        box(door ? tile(0, 0x904f24) : ember, 0, 0.448, 0.114, 0.747, 0.84, 0.062);
        for (const side of sides) {
          box(iron, side * 0.492, 0.42, 0.141, 0.164, 0.886, 0.138);
          box(door ? gold : bronze, side * 0.38, 0.416, 0.167, 0.065, 0.784, 0.091);
          if (door) {
            for (let i = 0; i < 3; i++)
              box(black, side * 0.223, 0.18 + i * 0.242, 0.154, 0.313, 0.032, 0.086);
            f.hoop(gold, ...point(side * 0.116, 0.481, 0.234), 0.053, 0.02, 0, a);
          }
          const c = point(side * 0.49, 0.814, 0.174),
            peak = point(0, 1.09, 0.176);
          f.beam(stone, c, peak, 0.148 * w, 0.149);
          f.face(black, [point(0, 0.778, 0.118), point(side * 0.45, 0.779, 0.118), point(0, 1.078, 0.114)]);
          f.face(door ? tile(0, 0x97482b) : ember, [
            point(0, 0.788, 0.151),
            point(side * 0.346, 0.788, 0.151),
            point(0, 1.012, 0.151),
          ]);
          f.beam(gold, point(side * 0.4, 0.803, 0.195), point(0, 1.056, 0.191), 0.037);
        }
        box(bronze, 0, 0.476, 0.179, 0.047, 0.917, 0.065);
        box(stone, 0, 0.017, 0.14, 1.297, 0.079, 0.219);
        if (!door) {
          for (let i = 0; i < 2; i++) box(black, 0, 0.36 + 0.27 * i, 0.16, 0.76, 0.048, 0.072);
          f.glow(...point(0, 0.53, 0.24), 0xff982e, w * 2.18, 0.51).userData.isLamp = true;
        }
      };
      // A stepped plinth, fluted limestone taper and toothed copper gallery.
      ring(iron, 0.09, 2.239, 0.46);
      skin(stone, 0.279, 2.212, 0.267, 24);
      ring(bronze, 0.418, 2.198, 0.072);
      f.turn(
        linen,
        0,
        0,
        0,
        [
          [0.295, r(0.295)],
          [h, r(h)],
        ],
        1,
        24,
      );
      for (let i = 0; i < 5; i++) {
        const y = 0.553 + i * 0.257;
        skin(i % 2 ? salt : block, y, r(y) + 0.041, 0.244, 18, (i % 2) * 0.49);
      }
      for (const y of [1.736, 3.597, h - 1.175]) {
        ring(iron, y - 0.101, r(y) + 0.103, 0.183);
        ring(trim, y, r(y) + 0.138, 0.14);
        ring(gold, y + 0.105, r(y) + 0.119, 0.063);
        ring(bronze, y + 0.198, r(y) + 0.023, 0.032);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        if (i % 2 === 0) {
          frames(a, 0.441, 0.936, 1.919, true);
          const at = (x, y, z) => local(a, x, y, z);
          for (let j = 0; j < 4; j++)
            f.box(
              i ? slate : salt,
              ...at(0, 0.046 + j * 0.106, 2.617 - j * 0.176),
              1.394,
              0.124,
              0.248,
              0,
              a,
            );
          f.beam(bronze, at(-0.76, 2.329, 1.83), at(0.76, 2.329, 1.83), 0.133);
          for (const d of sides) {
            f.beam(trim, at(d * 0.717, 2.286, 1.81), at(0, 2.872, 1.473), 0.154);
            f.rod(black, ...at(d * 0.666, 1.874, 1.898), 0.064, 0.937, 0.064);
            f.orb(ember, ...at(d * 0.663, 1.54, 1.948), 0.154, 0.221, 0.154);
          }
        } else {
          const x = 2.018 * Math.sin(a),
            z = 2.018 * Math.cos(a);
          f.rod(block, x, 1.12, z, 0.738, 2.12, 0.738);
          f.rod(iron, x, 2.13, z, 0.883, 0.233, 0.883);
          turretRoof(f, x, 2.32, z, 0.579, 1.19, style, false);
          f.beam(salt, polar(2.074, a, 1.331), polar(1.31, a, 3.578), 0.391, 0.38);
          for (const s of sides) {
            const u = a + s * 0.654;
            f.box(ember, x + 0.349 * Math.sin(u), 1.671, z + 0.349 * Math.cos(u), 0.142, 0.47, 0.08, 0, u);
          }
        }
        if (i % 2 === 0) frames(a, 2.8, 0.441, 0.629);
        frames(a, h - 2.77, 0.41, 1.238);
        const b = a + pi / 8;
        f.beam(stone, polar(r(1.792), b, 1.792), polar(r(h), b, h), 0.11, 0.13, true);
        f.beam(bronze, polar(r(1.791) + 0.059, b, 1.813), polar(r(h) + 0.069, b, h), 0.04, 0.04, true);
        for (const y of [1.963, 3.593, h - 1.141])
          f.rod(gold, ...polar(r(y) + 0.077, b, y), 0.163, 0.112, 0.162);
      }
      if (level >= 2) {
        // External flying braces and their hanging lanterns appear at level two.
        for (let i = 0; i < 4; i++) {
          const a = pi / 4 + (i * pi) / 2;
          const pt = (u, y) => polar(u, a, y);
          const post = pt(2.966, 0.177);
          ringBrace(f, post[0], post[2], a, h, style, level);
          const k = h - 1.06;
          f.sweep(
            iron,
            [
              [...pt(2.971, 3.429), 0.187],
              [...pt(2.796, 4.122), 0.231],
              [...pt(2.259, k - 0.551), 0.187],
              [...pt(1.247, k), 0.181],
            ],
            8,
          );
          f.sweep(
            gold,
            [
              [...pt(2.943, 3.662), 0.058],
              [...pt(2.847, 4.303), 0.059],
              [...pt(2.342, k - 0.348), 0.061],
              [...pt(1.248, k + 0.15), 0.051],
            ],
            7,
          );
          f.beam(salt, pt(2.971, 3.365), pt(1.329, 4.306), 0.195, 0.199);
          f.rod(black, ...pt(2.031, k - 1.051), 0.044, 1, 0.045);
          f.rock(gem, ...pt(2.032, k - 1.73), 0.312, 0.592, 0.311);
          f.glow(...pt(2.03, k - 1.736), style.light, 1.423, 0.653);
        }
      }
      for (let j = 0; j < 24; j++) {
        const a = (j * pi) / 12;
        if (j % 2 === 0) {
          f.beam(salt, polar(1, a, h - 0.947), polar(1.523, a, h - 0.225), 0.188, 0.244);
          f.beam(bronze, polar(1.138, a, h - 0.889), polar(1.57, a, h - 0.213), 0.076);
        }
        f.rod(black, ...polar(1.541, a, h + 0.351), 0.062, 0.788, 0.063);
        f.orb(gold, ...polar(1.541, a, h + 0.74), 0.108, 0.126, 0.112);
      }
      ring(slate, h - 0.258, 1.384, 0.169);
      ring(bronze, h - 0.153, 1.626, 0.101);
      skin(stone, h - 0.051, 1.555, 0.146, 24);
      for (const y of [0.171, 0.427, 0.711])
        f.hoop(y > 0.69 ? gold : bronze, 0, h + y, 0, 1.548, 0.037, pi / 2, 0, 0, 44);
      ring(iron, h + 0.114, 1.123, 0.241);
      ring(gold, h + 0.281, 1.101, 0.092);
      const light = h + 1.138;
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10;
        const [x, , z] = polar(1.016, a, 0);
        f.rod(trim, x, light, z, 0.124, 1.731, 0.123);
        f.rod(gold, x, light + 0.749, z, 0.18, 0.088, 0.181);
        f.rod(bronze, x, light - 0.717, z, 0.181, 0.115, 0.18);
        f.beam(black, polar(1.015, a, light + 0.482), polar(1.015, a + tau / 20, light + 0.813), 0.056);
        f.beam(black, polar(1.015, a, light + 0.482), polar(1.015, a - tau / 20, light + 0.813), 0.056);
      }
      for (let j = 0; j < 15; j++) {
        const t = j / 14,
          radius = 0.756 + 0.094 * Math.sin(pi * t);
        ring(j % 2 ? gem : lit(0xfffacb), h + 0.374 + 1.464 * t, radius, 0.096);
      }
      for (const y of [light - 0.764, light + 0.758]) f.hoop(bronze, 0, y, 0, 0.968, 0.049, pi / 2, 0, 0, 28);
      ring(iron, h + 2.048, 1.21, 0.247);
      turretRoof(f, 0, h + 2.184, 0, 1.46, 2.053, style, true);
      const blaze = f.glow(0, light, 0.03, style.light, 7.838, 0.941);
      const lens = f.glow(0, light, 0.05, 0xffefbf, 3.618, 0.913);
      for (const sprite of [blaze,lens]) {
        sprite.renderOrder = 3;
        if (studio) sprite.material.depthTest = false;
        else {
          // The beacon is under glass. In street perspective put the
          // halo on the *near* face of the lantern, keeping its screen
          // centre and size. A nearby worker or wall now writes nearer
          // depth. Orthographic town views keep the old overlay exactly.
          // Both sprites own their materials. No camera transition
          // mutates a shared blend state or leaves a depth override.
          sprite.material.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace("#include <logdepthbuf_vertex>",`
              if (abs(gl_Position.z) <= gl_Position.w) {
                if (isPerspectiveMatrix(projectionMatrix)) {
                  vec4 pane = projectionMatrix * vec4(0.,0.,min(-.07,mvPosition.z + 1.13),1.);
                  gl_Position.z = gl_Position.w * pane.z / pane.w;
                } else {
                  gl_Position.z = -.99999 * gl_Position.w;
                }
              }
              #include <logdepthbuf_vertex>
            `);
          };
        }
      }
      // An astrolabe around the lamp rather than a plain conical cap.
      for (let i = 0; i < level; i++)
        f.hoop(gold, 0, light, 0, 1.368 + i * 0.179, 0.039, 0.64 + i * 0.59, 0.41 * i, 0.56, 48);
      if (level === 3) {
        const peak = h + 5.447;
        f.hoop(gold, 0, peak, 0, 0.487, 0.057, 0, 0, 0, 36);
        f.rock(gem, 0, peak, 0, 0.437, 0.768, 0.456);
        f.glow(0, peak, 0.147, style.light, 2.561, 0.925);
        for (const s of sides) {
          f.sweep(gold, [
            [0, peak - 0.566, 0, 0.117],
            [s * 0.492, peak - 0.387, 0, 0.094],
            [s * 0.826, peak + 0.051, 0, 0.054],
            [s * 0.866, peak + 0.469, 0, 0.003],
          ]);
        }
      }
      if (!studio) footing(f, level);
      const g = f.bake();
      g.userData.focalHeight = light;
      g.userData.flare = { blaze, lens };
      return g;
    }
    function ringBrace(f, x, z, a, h, style, level) {
      const k = level === 3 ? 4.239 : 3.867;
      f.rod(iron, x, 0.379, z, 0.943, 0.685, 0.943);
      f.rod(block, x, k / 2, z, 0.717, k, 0.717);
      f.rod(bronze, x, 0.818, z, 0.831, 0.124, 0.831);
      for (const y of [k - 0.306, k]) f.rod(salt, x, y, z, 0.925, 0.221, 0.925);
      for (const s of sides) {
        const b = a + s * 0.571;
        f.box(black, x + 0.356 * Math.sin(b), k - 1.311, z + 0.356 * Math.cos(b), 0.197, 0.928, 0.084, 0, b);
        f.box(ember, x + 0.383 * Math.sin(b), k - 1.31, z + 0.383 * Math.cos(b), 0.126, 0.799, 0.079, 0, b);
      }
      turretRoof(f, x, k + 0.12, z, 0.584, level === 3 ? 1.992 : 1.332, style, false);
      if (level === 3) {
        const px = x + Math.sin(a) * 0.38,
          pz = z + Math.cos(a) * 0.38;
        f.box(tile(1, style.cloth), px, 1.436, pz, 0.624, 1.116, 0.074, 0, a);
        f.rock(gold, x + Math.sin(a) * 0.425, 1.59, z + Math.cos(a) * 0.425, 0.398, 0.529, 0.086, 0, a);
        f.beam(gold, [px, 1.99, pz], polar(3.34, a, h * 0.191), 0.048);
      }
    }
    function footing(f, level) {
      const rand = random(824),
        r = 3.812;
      f.turn(
        slate,
        0,
        0,
        0,
        [
          [-1.16, 4.38],
          [-0.08, 4.12],
          [0.179, 3.927],
        ],
        1,
        24,
      );
      f.rod(iron, 0, 0.167, 0, 7.725, 0.049, 7.725);
      for (let j = 0; j < 32; j++) {
        const a = (tau * j) / 32,
          [x, , z] = polar(r, a, 0);
        f.box(block, x, 0.218, z, 0.743, 0.248, 0.386, 0, a);
        if (j > 1 && j < 31) {
          f.box(salt, x, 0.477, z, 0.72, 0.401, 0.221, 0, a);
          f.box(iron, x, 0.701, z, 0.738, 0.091, 0.324, 0, a);
          if (j % 2 === 0) {
            f.box(block, x, 0.85, z, 0.418, 0.239, 0.272, 0, a);
            f.rod(bronze, x, 1.02, z, 0.231, 0.135, 0.231);
            if (j % 8 === 0) Art.lantern(f, x, z, 1.97);
          }
          const radius = 4.289 + rand() * 0.794;
          const k = rand() * 1.134 + 0.69;
          f.rock(slate, ...polar(radius, a, 0.016), k, 1 + rand() * 0.92, k * 1.464, 0, a);
          f.rock(tile(4, 0x698795), ...polar(radius + 0.831, a, -0.166), 1.351, 0.353, 1.691, 0, a);
          if (level > 1 && j % 6 === 1) {
            f.tip(green, ...polar(radius - 0.17, a, 1.027), 0.45, 1.526, 0.444, 0.19, a);
            f.rock(surf, ...polar(radius - 0.106, a, 1.526), 0.197, 0.489, 0.196, 0.142, a);
          }
        }
      }
      // Existing planks end at world Z -27.9. The stairs overlap the pier
      // lip but leave the two old lanterns at the entrance untouched.
      for (let i = 0; i <= 6; i++) {
        f.box(tile(0, 0xc9ad85), 0, 0.257 + i * 0.022, 3.291 + i * 0.211, 2.49, 0.115, 0.207);
        for (const s of sides)
          f.box(bronze, s * 0.98, 0.324 + i * 0.022, 3.29 + i * 0.211, 0.058, 0.028, 0.214);
      }
      for (const s of sides) {
        for (let i = 0; i < 2; i++) f.rod(iron, s * 1.213, 0.427, 3.421 + i * 1.098, 0.178, 1.302, 0.178);
        f.beam(gold, [s * 1.21, 1.076, 3.429], [s * 1.21, 1.081, 4.53], 0.091, 0.092, true);
        Art.barrel(f, s * 2.583, 1.74, 0.225, 0.278);
      }
    }
    function searchlight(tide, tint = 0) {
      const rig = new T.Group(),
        base = new T.Color(tint || beaconFinishes[tide.style].light);
      for (const d of sides) {
        const length = d < 0 ? 9.5 : 15.43;
        const beam = new T.CylinderGeometry(0.311, 1.77, length, 22, 8, true);
        const colors = [];
        const v = beam.attributes.uv;
        for (let j = 0; j < v.count; j++) {
          const h = v.getY(j);
          colors.push(base.r, base.g, base.b, (d < 0 ? 0.081 : 0.128) * h * h * h);
        }
        beam.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
        const mesh = new T.Mesh(
          beam,
          new T.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            side: T.DoubleSide,
            depthWrite: false,
            forceSinglePass: true,
            blending: T.AdditiveBlending,
          }),
        );
        mesh.position.set(0, -length * 0.056, d * length * 0.5);
        mesh.rotation.x = -d * (pi / 2 - 0.111);
        mesh.renderOrder = 1;
        rig.add(mesh);
      }
      return rig;
    }
    return { seaFort, surfWater, beacon, beaconFinishes, searchlight };
  })(),
);
