"use strict";
Object.assign(
  Art,
  (() => {
    const { T, pi, tau, Form, lit, alloy, tile, leaf, random, roofs } = Art;
    const stone = tile(2, 0xadaeb6),
      limestone = tile(2, 0xe2d1bb),
      granite = tile(4, 0x8b909c),
      oak = tile(0, 0x8c705b),
      brass = alloy(0xb48a50),
      iron = alloy(0x373748);
    // Surface UVs are world anchored. Secondary coordinates break up repetition across a street.
    function pavement(zone) {
      const m = Art.software
        ? new T.MeshLambertMaterial({ map: Art.maps[1] })
        : new T.MeshStandardMaterial({ map: Art.maps[1], roughness: 0.78, metalness: 0.058 });
      m.defines = { BIOME: zone + 1 };
      const mask = zone < 0 ? null : Art.intaglio.stamp(zone);
      // A per-ground uniform keeps the original colour before the charter.
      // Toggling the season does not compile four versions of every terrain.
      const pasture = zone === -1 ? { value: new T.Vector4(0.61, 0.78, 0.62, 0) } : null;
      if (mask) m.addEventListener("dispose", () => mask.dispose());
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
        #if BIOME == 0
          vec2 grid=(vMapUv-.5)*vec2(38.,42.4);
        #else
          vec2 grid=(vMapUv-.5)*96.;
        #endif
        vec2 local=grid/6.2;
        float dist=length(grid);
        float noise=.5+.27*sin(grid.x*1.24+sin(grid.y*2.9))+.23*sin(grid.y*.91+sin(grid.x*2.23));
        vec2 a=abs(fract(local*.5)*2.-1.)*.484+.008;
        vec2 b=abs(fract(mat2(.39,.53,-.53,.39)*local+.37)*2.-1.)*.484+.008;
        vec3 base=texture2D(map,a+vec2(0.,.5)).rgb;
        vec3 moss=texture2D(map,b+vec2(.5,.5)).rgb;
        #if BIOME == 0
          float side=min(abs(grid.x)-2.8,abs(grid.y)-2.45);
          float growth=smoothstep(-.48,1.19,side+noise*.89-moss.g*.76);
          base=mix(base*vec3(.98,1.,1.06),moss*oldHarborGrass.rgb,growth*.9);
          if(oldHarborGrass.a>0.){
            // Salt and footfall keep the avenue clear. Snow lies in the
            // unworked margins and catches on raised tufts, not on paving.
            vec3 snow=texture2D(map,b+vec2(.5,0.)).rgb;
            float drift=smoothstep(-.13,.89,side+noise*.78-moss.g*.94);
            float dust=clamp(.11+.99*drift-.22*moss.r,0.,.93);
            base=mix(base,snow*vec3(.87,.96,1.),dust*oldHarborGrass.a);
          }
          base*=1.-.53*(1.-smoothstep(2.66,3.97,dist));
        #elif BIOME == 1
          vec3 old=texture2D(map,a+vec2(.5,.5)).rgb;
          // Mottled serpentine and peat under worn flags, with green
          // confined to the mortar. The pools reflect actual braziers.
          vec3 grit=base*vec3(.84,.823,.75);
          float moisture=clamp(.48+noise*.26-old.g*.87,0.,1.);
          vec3 humid=mix(old,moss,smoothstep(.24,.68,noise)*.6);
          base=mix(grit,humid*vec3(.72,.764,.69),moisture);
          base*=.69+.18*smoothstep(6.1,8.6,dist);
        #elif BIOME == 2
          vec3 lava=texture2D(map,a).rgb;
          vec3 ash=texture2D(map,b).rgb;
          float hot=smoothstep(7.2,10.2,dist+noise);
          float vein=max(0.,lava.r-lava.g*1.5);
          totalEmissiveRadiance+=vec3(1.,.196,.032)*vein*(.228+hot*1.78);
          base=mix(base*vec3(.58,.46,.41),lava,.49+.4*hot);
          base+=ash*hot*.117;
        #else
          vec3 frost=texture2D(map,a+vec2(.5,0.)).rgb;
          vec3 snow=texture2D(map,b+vec2(.5,0.)).rgb;
          float crust=smoothstep(5.,9.4,dist+noise*1.43);
          base=mix(frost,snow,.47*noise)*(.276+.46*crust);
          base=mix(base,texture2D(map,b+vec2(0.,.5)).rgb*vec3(.45,.62,.95),.54*(1.-crust));
        #endif
        #if BIOME > 0
          // Dirt gathers against the encircling kerb and at the feet of
          // buttresses. Leave the ring and telegraph surfaces uncovered.
          vec2 gritUV=fract(grid*vec2(.419,.376)+vec2(.347,.189))*.474+.013;
          vec3 dust=texture2D(map,gritUV+vec2(0.,.5)).rgb;
          float attrition=smoothstep(9.,12.1,dist+1.2*noise);
          base*=mix(.864,1.134,clamp(2.37*dust.g,0.,1.));
          base*=1.-attrition*.55;
        #endif
        diffuseColor.rgb*=base*(.85+noise*.28);
      `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
        #include <normal_fragment_maps>
        float relief = dot(base,vec3(.3,.5,.2));
        normal = normalize(normal + vec3(-dFdx(relief),-dFdy(relief),0.)*1.13);
      `,
          );
        if (pasture) {
          shader.uniforms.oldHarborGrass = pasture;
          shader.fragmentShader = "uniform vec4 oldHarborGrass;\n" + shader.fragmentShader;
        }
        if (mask) Art.intaglio.shaderSource(shader, mask);
      };
      const ground = new T.Mesh(new T.PlaneGeometry(zone === -1 ? 38 : 96, zone === -1 ? 42.4 : 96), m);
      ground.rotation.x = -pi / 2;
      ground.receiveShadow = true;
      ground.renderOrder = 2;
      if (pasture) ground.userData.pasture = pasture;
      return ground;
    }
    const polar = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    function band(f, c, r, s, y, n = 96, gap = 0, ao) {
      for (let i = 0; i < n; i++) {
        const a = ((i + gap) * tau) / n,
          b = ((i + 1 - gap) * tau) / n;
        f.face(
          typeof c === "function" ? c(i) : c,
          [polar(r, a, y), polar(s, a, y), polar(s, b, y), polar(r, b, y)],
          [
            [0, 0.1],
            [1, 0.1],
            [1, 0.76],
            [0, 0.76],
          ],
          ao,
        );
      }
    }
    function compass(f) {
      const rand = random(572),
        copper = tile(5, 0xe0a258, 1.43),
        bronze = tile(5, 0xd9af74, 1.86);
      for (const [r, s, k] of [
        [0.02, 0.75, 12],
        [0.75, 1.61, 24],
        [1.61, 2.42, 32],
        [2.45, 2.91, 48],
        [2.97, 3.38, 48],
      ]) {
        band(
          f,
          () => tile(4, k === 48 ? 0x8c9297 : 0x8391a5, 0.67 + rand() * 0.53),
          r,
          s,
          0.008,
          k,
          0.015,
          [0.65, 0.94, 1, 0.77],
        );
      }
      for (const [r, w] of [
        [0.46, 0.035],
        [0.57, 0.018],
        [0.81, 0.048],
        [1.22, 0.019],
        [1.35, 0.019],
        [1.87, 0.026],
        [2.36, 0.012],
        [2.46, 0.055],
        [2.57, 0.016],
        [2.9, 0.044],
        [3.02, 0.018],
        [3.34, 0.025],
      ]) {
        band(f, 0x241d1b, r - 0.028, r + w + 0.026, 0.012);
        band(f, r === 2.46 || r === 0.81 ? bronze : copper, r, r + w, 0.016);
      }
      for (let i = 0; i < 96; i++) {
        const a = (i * tau) / 96;
        if (i % 6 === 0) {
          const radius = i % 24 === 0 ? 2.84 : i % 12 === 0 ? 2.34 : 1.77;
          const inner = i % 12 === 0 ? 0.46 : 0.84;
          const tip = polar(radius, a, 0.024),
            bottom = polar(inner, a, 0.024);
          for (const d of [-1, 1]) {
            f.face(d === 1 ? bronze : tile(5, 0xb8793b), [bottom, polar(0.99, a + d * 0.142, 0.024), tip]);
            f.face(d === 1 ? 0xe8c076 : 0x7c573b, [
              tip,
              polar(1.01, a + d * 0.153, 0.025),
              polar(1.01, a + d * 0.133, 0.025),
            ]);
          }
        }
        if (i % 24 === 0) continue;
        if (i % 6 === 0) f.rock(brass, ...polar(2.734, a, 0.023), 0.132, 0.038, 0.132);
        else {
          const r = i % 3 === 0 ? 2.606 : 2.713;
          f.face(copper, [
            polar(r, a - 0.008, 0.022),
            polar(2.874, a - 0.008, 0.022),
            polar(2.874, a + 0.008, 0.022),
            polar(r, a + 0.008, 0.022),
          ]);
        }
        if (i % 2 === 0)
          f.face(i % 4 ? 0xc69862 : 0x654f34, [
            polar(1.242, a, 0.019),
            polar(1.296, a + 0.044, 0.019),
            polar(1.348, a, 0.019),
            polar(1.294, a - 0.044, 0.019),
          ]);
      }
    }
    // Each tree has layered sprays on a tapered trunk. Wings slope down at their tips.
    function pine(f, x, z, h, snow, rand, base = 0, close = false) {
      f.sweep(
        oak,
        [
          [x, base, z, 0.041 * h],
          [x, base + 0.38 * h, z, 0.031 * h],
          [x + 0.11, base + h * 0.96, z, 0.004 * h],
        ],
        6,
      );
      const start = rand() * tau,
        slope = rand() * 0.17;
      const offset = rand() * 0.22;
      const layers = close ? 17 : 10;
      for (let j = 0; j < layers; j++) {
        const u = j / layers;
        const count = u < 0.5 ? 7 : 5;
        const color = new T.Color(0xe8f5ff).multiplyScalar((0.45 + 0.66 * u) * (snow ? 0.83 : 0.93));
        for (let k = 0; k < count; k++) {
          const a = start + (tau * k) / count + 1.478 * j + rand() * 0.28;
          const r = h * (0.277 - 0.224 * u) * (0.76 + rand() * 0.44);
          const y = base + h * (0.212 + 0.78 * u + 0.032 * rand());
          const out = (distance, rise, side) => [
            x + 0.11 * u + r * (distance * Math.sin(a) + side * Math.cos(a)),
            y + r * rise,
            z + r * (distance * Math.cos(a) - side * Math.sin(a)),
          ];
          const rise = close ? -0.576 + u * 0.687 + rand() * 0.524 : -0.48 + u * 0.91 + slope;
          const paint = leaf(snow && rand() < 0.21 + offset + 0.31 * u ? 1 : 0, color);
          // Viewed from below the branch plane, hanging sprays hide
          // the open joints between whorls. Avoid extra overdraw in
          // the town or the large groves seen from the fixed camera.
          if (close && k % 2 === 0) {
            f.face(paint, [
              out(-0.03, -0.56, 0.02),
              out(0.053, 0.46, -0.03),
              out(1, rise + 0.366, -0.061),
              out(1.164, rise - 0.403, 0.03),
            ], [[0,0],[1,0],[1,1],[0,1]], [0.403,0.696,1,0.906]);
          }
          for (const s of [-1, 1]) {
            f.face(
              paint,
              [
                out(-0.08, 0, 0),
                out(-0.05, -0.13, s * 0.59),
                out(1.26, rise - 0.17, s * 0.51),
                out(1.38, rise, 0),
              ],
              [
                [0.5, 0],
                [0.5 + s * 0.5, 0],
                [0.5 + s * 0.5, 1],
                [0.5, 1],
              ],
              [0.41, 0.77, 1, 1],
            );
          }
        }
      }
      for (let j = 0; j < 4; j++)
        bush(f, x + 0.11, z, h * (close ? 0.11 : 0.18), h * 0.24, snow ? 1 : 0, (j * pi) / 4, base + 0.808 * h);
    }
    function bush(f, x, z, w, h, id, a, y = 0.002) {
      const dx = Math.cos(a) * w * 0.5,
        dz = Math.sin(a) * w * 0.5;
      const sx = 0.15 * dz,
        sz = -0.15 * dx;
      f.face(
        leaf(id),
        [
          [x - dx, y, z - dz],
          [x + dx, y, z + dz],
          [x + dx + sx, y + h, z + dz + sz],
          [x - dx + sx, y + h, z - dz + sz],
        ],
        undefined,
        [0.34, 0.34, 1, 1],
      );
    }
    function grove(sites, season = -1) {
      const f = new Form(),
        rand = random(562);
      const trees = [
        [-5.43, 8.58, 4.46],
        [5.95, 8.73, 5.02],
        [7.72, 8.05, 5.83],
        [-7.34, 7.5, 5.56],
        [7.91, -5.32, 6.91],
        [9.35, -3.47, 4.33],
        [-8.83, -1.83, 4.66],
      ];
      for (const site of Frost.plots)
        if (Math.abs(site.x) > 8 || site.z < -9 || site.z > 13) {
          trees.push(
            [site.x - 0.78, site.z - 0.86, 4.51 + rand() * 2.11],
            [site.x + 1.32, site.z + 0.96, 3.32 + rand() * 1.8],
          );
        }
      const group = new T.Group();
      for (const [index, [x, z, h]] of trees.entries()) {
        if (sites.some((b) => Math.hypot(Frost.plots[b.site].x - x, Frost.plots[b.site].z - z) < 3.56))
          continue;
        // Placing a building should not shuffle every tree on the other
        // side of town. Outside an open market keep the old seed stream.
        const rng = season < 0 ? rand : random(37715 + index * 37);
        if (season >= 0 && (index + 1) % 4 < 2) Art.seasonal.tree(f, x, z, h, season, rng);
        else pine(f, x, z, h, season === 3 || season < 0, rng);
        const m = Art.shadow(h * 0.92, h, 0.81);
        m.position.set(x, 0.018, z);
        group.add(m);
        for (let i = 0; i < 6; i++) {
          const a = tau * rng(),
            r = rng() * 1.77;
          bush(
            f,
            x + Math.sin(a) * r,
            z + Math.cos(a) * r,
            1.51,
            0.6 + rng() * 0.55,
            rng() > 0.73 ? 3 : 2,
            a,
          );
        }
      }
      group.add(f.bake());
      return group;
    }
    function quay(f, rand, separateLights) {
      Art.harbor(f);
      for (const s of [-1, 1]) {
        for (let i = -9; i <= 9; i++) {
          const z = i * 1.76;
          if (Math.abs(z) < 3.8) continue;
          f.box(tile(4, 0xd2c4aa), s * 2.56, 0.026, z, 0.26, 0.111, 1.69, 0, rand() * 0.026);
          f.box(tile(4, 0x9a9686), s * 2.83, 0.039, z, 0.207, 0.127, 1.72);
          for (let j = 0; j < 3; j++) {
            const x = s * (3.16 + rand() * 0.23),
              p = z + rand() * 1.53;
            bush(f, x, p, 0.61 + rand() * 0.42, 0.34 + rand() * 0.33, rand() > 0.62 ? 2 : 3, rand() * pi);
          }
        }
        for (const j of [-1, 1]) {
          const z = j * 5.51;
          if (!separateLights) Art.lantern(f, s * 2.83, z, 2.23);
          for (let k = 0; k < 7; k++) {
            // Two breaks through the parapet connect the outer cross-streets.
            if ((j < 0 && k === 2) || (j > 0 && k === 5)) continue;
            const p = z + j * (1.76 + k * 1.14);
            f.box(tile(2, 0xc3bbac), s * 3.61, 0.306, p, 1.03, 0.612, 1.129);
            f.box(iron, s * 3.61, 0.615, p, 1.07, 0.065, 1.139);
            f.box(limestone, s * 3.61, 0.732, p, 1.16, 0.16, 1.125);
            if (k % 3 === 0) {
              f.box(granite, s * 3.61, 0.86, p, 0.86, 0.33, 0.92);
              f.rod(brass, s * 3.61, 1.024, p, 0.64, 0.075, 0.64);
              f.orb(stone, s * 3.61, 1.266, p, 0.53, 0.566, 0.53);
            }
          }
        }
        for (let i = 0; i < 5; i++) {
          const z = 4.25 + 0.32 * i;
          f.rock(
            granite,
            s * (3.7 + rand()),
            0.18,
            z,
            0.47 + rand() * 0.72,
            0.4 + rand() * 0.48,
            0.71,
            0,
            rand() * pi,
          );
          bush(f, s * (3.38 + rand()), z, 1.29, 0.74 + rand() * 0.49, (i % 2) + 2, rand() * pi);
        }
        Art.tower(f, s * 3.84, -11.2, 4.75, roofs[1]);
        Art.barrel(f, s * 4.38, 4.03);
        Art.barrel(f, s * 4.91, 4.43);
      }
      // The shade on each voussoir widens towards its inner edge.
      for (let i = -9; i < 10; i++) {
        const a = (i * pi) / 19;
        f.box(
          i % 2 ? stone : limestone,
          Math.sin(a) * 3.69,
          3.34 + Math.cos(a) * 3.69,
          -11.2,
          0.65,
          1.16,
          1.41,
          0,
          0,
          -a,
        );
        f.box(
          i % 2 ? iron : brass,
          Math.sin(a) * 3.69,
          3.34 + Math.cos(a) * 3.69,
          -10.45,
          0.122,
          1.04,
          0.15,
          0,
          0,
          -a,
        );
      }
      for (let k = 0; k < 6; k++) {
        for (let i = -2; i <= 2; i++)
          f.box(tile(4, 0xafac9f), i * 1.166, 0.017 + k * 0.064, -8.1 - k * 0.39, 1.151, 0.142, 0.452);
        f.box(iron, 0, 0.043 + k * 0.064, -7.872 - k * 0.39, 5.75, 0.054, 0.017);
      }
    }
    function terrain(zone, omitPoles = false) {
      const f = new Form(),
        rand = random(4877 + zone);
      if (zone === -1) {
        compass(f);
        quay(f, rand, omitPoles);
        if (!omitPoles) for (const s of [-1, 1]) Art.flag(f, s * 3.38, -6.49, 4.16);
      } else {
        Art.sanctuary(f, zone, rand);
      }
      for (let j = 0; j < 780; j++) {
        const x = rand() * 38 - 19,
          z = rand() * 38 - 19;
        const r = Math.hypot(x, z);
        if (
          zone < 0
            ? r < 3.6 || Math.hypot(x - Frost.portal.x, z - Frost.portal.z) < 2.37
            : r < 8.6 || r > 13.6
        )
          continue;
        const wild = zone < 0 ? Math.abs(x) > 2.84 && Math.abs(z) > 2.67 : r > 9.33;
        const w = 0.035 + rand() * (wild ? 0.389 : 0.101);
        f.rock(
          zone === 2 ? 0x92abc2 : zone === 1 ? iron : granite,
          x,
          0.018,
          z,
          w,
          w * 0.49,
          w * 0.84,
          0,
          rand() * pi,
        );
        if (wild && rand() > 0.61 && zone < 1) {
          for (let k = 0; k < 3; k++)
            bush(f, x, z, w * 2 + 0.411, w * 1.7 + 0.17, j % 3 === 0 ? 3 : 2, (k * pi) / 3 + r);
        }
      }
      const group = f.bake();
      const road = pavement(zone);
      if (zone === -1) {
        // These are vertex colours on this patch of grass alone. The same
        // sprig atlas is also used in the wild and must stay untouched.
        const sprigs = group.children.find((o) => o.material?.map === Art.maps[2]);
        const shades = sprigs?.geometry.attributes.color;
        let neutral,
          season = -1;
        group.userData.year = (next, soil, grass) => {
          if (season === next) return;
          season = next;
          road.userData.pasture.value.fromArray(soil);
          if (!shades) return;
          neutral ??= shades.array.slice();
          for (let i = 0; i < neutral.length; i++) shades.array[i] = neutral[i] * grass[i % 3];
          shades.needsUpdate = true;
        };
      }
      if (zone >= 0 && zone < 3) group.userData.paving = Art.paving.attach(road);
      group.add(road);
      return group;
    }
    return { terrain, grove, polar, band, pine, bush };
  })(),
);
