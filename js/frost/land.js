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
      const wet = pasture ? { value: new T.Color(0.367, 0.144, 0.046) } : null;
      const eastLamp = pasture ? { value: new T.Vector2(2.83, 5.51) } : null;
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
          // Each granite course follows its street into the old compass.
          // The stones remain the same size at street and planning scales.
          vec2 lane=abs(grid.x)-2.8>abs(grid.y)-2.45?grid.yx:grid;
          vec2 cut=lane*vec2(1.887,2.93);
          vec2 dd=fwidth(cut);
          float focus=1.-smoothstep(.31,1.13,max(dd.x,dd.y));
          vec2 gouge=abs(fract((grid*mat2(.307,-.138,.138,.307)+vec2(.49,.27))*.5)*2.-1.);
          vec3 gravel=texture2D(map,gouge*.481+vec2(.009,.51)).rgb;
          float chip=dot(gravel,vec3(1.27,3.18,1.19))-.507;
          cut.y+=.047*chip+.018*sin(lane.x*5.11+lane.y*.893);
          float row=floor(cut.y);
          cut.x+=mod(row,2.)*.5+.313*cos(row*7.18)+.061*chip;
          vec2 seams=abs(fract(cut)-.5)*vec2(1.511,1.);
          // Recess the joints while keeping the worn shoulders broad.
          vec2 apron=max(vec2(.0),seams-vec2(.615,.36));
          float gap=.14-length(apron)+.025*chip;
          float edge=max(.017,dd.y*.396);
          float cap=smoothstep(.003-edge,.069+edge,gap);
          float rise=smoothstep(.039-edge,.102+edge,gap);
          float ruling=mix(.92,.377+.447*cap+.236*rise,focus);
          vec2 sl=floor(cut);
          vec3 bit=fract(vec3(sl.xyx)*vec3(.143,.264,.1021));
          bit+=dot(bit,bit.zyx+23.39);
          float tone=fract((bit.x+bit.y)*bit.z)-.5;
          vec3 bedding=mix(base,gravel,.497);
          bedding=mix(bedding,vec3(.118,.114,.112),.219);
          bedding*=vec3(.898,.931,1.011)+tone*vec3(.362,.299,.22);
          float drain=smoothstep(.369,.851,noise+.082*chip+tone*.09)*(1.-growth);
          drain*=1.-.861*oldHarborGrass.a;
          float spray=drain*(.777-.271*rise);
          base=mix(bedding*ruling*(1.-spray*.537),moss*oldHarborGrass.rgb,growth*.925);
          if(oldHarborGrass.a>0.){
            // Salt and footfall keep the avenue clear. Snow lies in the
            // unworked margins and catches on raised tufts, not on paving.
            vec3 snow=texture2D(map,b+vec2(.5,0.)).rgb;
            float drift=smoothstep(-.13,.89,side+noise*.78-moss.g*.94);
            float dust=clamp(.11+.99*drift-.22*moss.r,0.,.93);
            base=mix(base,snow*vec3(.87,.96,1.),dust*oldHarborGrass.a);
          }
          // The herbs take root in the two joints alongside the curb.
          // Keep their contact shade out of the central lane.
          float bank=abs(abs(grid.x)-3.262)+.116*chip;
          float planted=smoothstep(3.71,4.89,abs(grid.y))*(1.-smoothstep(15.3,17.1,abs(grid.y)));
          float contact=planted*(1.-smoothstep(.076,.536,bank))*(.612+.358*noise);
          base*=1.-.379*contact;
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
        #if BIOME == 0
          relief+=(.087*rise+.143*cap+.173*max(0.,chip))*focus*(1.-growth);
          normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),0.)*(1.532-spray*.511));
        #else
          normal = normalize(normal + vec3(-dFdx(relief),-dFdy(relief),0.)*1.13);
        #endif
      `,
          );
        if (pasture) {
          shader.uniforms.oldHarborGrass = pasture;
          shader.uniforms.wetLamp = wet;
          shader.uniforms.eastLamp = eastLamp;
          shader.fragmentShader =
            "uniform vec4 oldHarborGrass; uniform vec3 wetLamp; uniform vec2 eastLamp;\n" +
            shader.fragmentShader
              .replace(
                "#include <roughnessmap_fragment>",
                "#include <roughnessmap_fragment>\nroughnessFactor=clamp(.866-spray*.661,.377,.953);",
              )
              .replace(
                "#include <opaque_fragment>",
                `
              // At grazing angles the wet stone catches the paired quay
              // lamps. Match their actual world coordinates. No extra draw.
              vec3 walkEye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
              vec3 shine=(vec4(reflect(-walkEye,normal),0.)*viewMatrix).xyz;
              vec2 waterMark=grid+vec2(shine.x,-shine.z)*2.478/max(shine.y,.19);
              // Plane UVs run north. Only the south-east lens can move.
              vec2 source=waterMark.x>0.&&waterMark.y<0.?eastLamp:vec2(2.83,5.51);
              vec2 ray=abs(waterMark)-source;
              float wisp=1.-smoothstep(.0,2.196,length(ray*vec2(1.09,.693)));
              float along=1.-clamp(abs(dot(walkEye,normal)),0.,1.);
              float silver=along*along*along;
              outgoingLight+=spray*vec3(.057,.071,.093)*(.117+.886*silver);
              outgoingLight+=spray*wetLamp*wisp*wisp*(.328+silver);
              #include <opaque_fragment>
            `,
              );
        }
        if (mask) Art.intaglio.shaderSource(shader, mask);
      };
      const ground = new T.Mesh(new T.PlaneGeometry(zone === -1 ? 38 : 96, zone === -1 ? 42.4 : 96), m);
      ground.rotation.x = -pi / 2;
      ground.receiveShadow = true;
      ground.renderOrder = 2;
      if (pasture) {
        ground.userData.pasture = pasture;
        ground.userData.eastLamp = eastLamp.value;
        ground.userData.streetGlow = (tint, amount) => {
          if (tint) wet.value.set(tint).multiplyScalar(amount * 0.416);
          else wet.value.setRGB(0.367, 0.144, 0.046).multiplyScalar(amount);
        };
      }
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
    function pine(f, x, z, h, snow, rand, base = 0, close = false, port = false, trim) {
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
          const reach = h * (0.277 - 0.224 * u) * (0.76 + rand() * 0.44);
          // One circle encloses both wings and the drooping fork below.
          // Shorten the whole branch before drawing it, preserving its UVs.
          const r = trim ? reach * trim(x + 0.11 * u, z,
            0.59 * reach * Math.sin(a), 0.59 * reach * Math.cos(a), 0.89 * reach) : reach;
          const gust = port ? Math.sin(5.63 * a + 1.496 * j) : 0;
          const y = base + h * (0.212 + 0.78 * u + 0.032 * rand() + 0.019 * gust);
          const out = (distance, rise, side) => [
            x + 0.11 * u + r * (distance * Math.sin(a) + side * Math.cos(a)),
            y + r * rise,
            z + r * (distance * Math.cos(a) - side * Math.sin(a)),
          ];
          const rise = close
            ? -0.576 + u * 0.687 + rand() * 0.524
            : -0.48 + u * 0.91 + slope + (port ? 0.135 * gust - 0.119 * u : 0);
          const paint = leaf(snow && rand() < 0.21 + offset + 0.31 * u ? 1 : 0, color);
          // From the quay the highest boughs are seen edge-on. A second
          // drooping spray in alternating forks bridges the winter gaps.
          // Keep the old seed stream and the same forest silhouette above.
          if (port && (k % 2 === 0 || j > 7)) {
            const dip = 0.719 + 0.292 * u;
            const fall = Math.max(-dip, -(y - base - h * 0.061) / r);
            f.face(
              paint,
              [
                out(-0.172, fall, 0.077 + 0.373 * gust),
                out(-0.117, dip * 0.77, -0.122 - 0.217 * gust),
                out(0.923, rise + 0.548, -0.073),
                out(1.167, Math.max(rise - 0.384, fall), 0.094),
              ],
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
              [0.324, 0.631, 0.949, 0.789],
            );
          }
          // Denser branches for the woods at ground level.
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
        bush(
          f,
          x + 0.11,
          z,
          h * (close ? 0.11 : port ? 0.15 : 0.18) * (trim?.(x + 0.11, z, 0, 0, h * 0.077) ?? 1),
          h * (port ? 0.251 : 0.24),
          snow ? 1 : 0,
          (j * pi) / 4,
          base + (port ? 0.781 : 0.808) * h,
        );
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
    // The same sprig atlas supplies fir tips and the low plants in front
    // of the lamps. Remove the pale matte only from the low plants. At
    // distance the mip under a dry stalk otherwise becomes a solid disk.
    function reedEdges(shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        if(vMapUv.y<.5){
          vec3 pigment=sampledDiffuseColor.rgb;
          float pale=min(min(pigment.r,pigment.g),pigment.b);
          // Preserve thin, translucent seed heads. Their stored RGB is
          // diluted by the light backdrop long before alpha reaches it.
          float straw=smoothstep(.051,.561,pale);
          float fringe=smoothstep(.249,.746,pale);
          diffuseColor.a*=1.-.809*fringe;
          diffuseColor.rgb*=mix(vec3(1.124,1.093,1.018),vec3(.277,.202,.159),straw);
        }
        `,
      );
    }
    function waterfront(group) {
      const sprigs = group.children.find((o) => o.material?.map === Art.maps[2]);
      if (sprigs) {
        const material = sprigs.material.clone();
        material.onBeforeCompile = reedEdges;
        sprigs.material = material;
      }
      return sprigs;
    }
    // One tall fan leans downwind. Lower crossed leaves are still
    // visible edge-on and share a buried root with the main fan.
    function reeds(f, x, z, w, h, id, a, canopy = false) {
      const wind = Math.sin(5.67 * x + 3.14 * z);
      const first = f.plants && (f.parts.get(leaf(id).material)?.idx.length ?? 0);
      function fan(angle, r, height, spread, lean, kind, tint) {
        const dx = Math.cos(angle) * r,
          dz = Math.sin(angle) * r;
        const px = lean * 0.43 + w * 0.056 * wind,
          pz = -lean;
        const depth = -0.029 - 0.078 * h;
        f.face(
          leaf(kind, tint),
          [
            [x - dx * spread, depth, z - dz * spread],
            [x + dx * spread, depth, z + dz * spread],
            [x + dx + px, height, z + dz + pz],
            [x - dx + px, height, z - dz + pz],
          ],
          undefined,
          [0.198, 0.229, 0.861, 1.12],
        );
      }
      fan(a, w * 0.494, h, 0.779, h * 0.173, id, id === 2 ? 0xe2dfcb : 0xddc7a7);
      fan(
        a + pi * 0.481 + wind * 0.142,
        w * 0.434,
        h * (0.611 + 0.061 * wind),
        0.832,
        -h * 0.211,
        2,
        0xd1c79e,
      );
      // A spreading ground leaf shows behind even a very fine stalk.
      if (!canopy && (h > 0.712 || id === 3))
        fan(a + pi * 0.218, w * 0.363, h * 0.497, 0.831, w * 0.227, 2, 0xc0af7d);
      if (f.plants) f.plants.push({ x, z, r: w * 0.734, first, end: f.parts.get(leaf(id).material).idx.length });
    }
    // Plant around the actual frontage, including porches below the
    // pedestrian eye slice. The bounds rotate with the player's design.
    function planting(sites = []) {
      // Furthest street furniture in local +Z for each trade. Bare site
      // markers reserve their original circle until they have a design.
      const fronts = [2.784, 2.58, 3.154, 3.352, 3.06, 2.76, 2.781, 2.76,
        2.685, 3.192, 2.491, 3.094, 2.961, 3.441, 3.036];
      const beds = sites.filter((b) => fronts[b.type] && Number.isFinite(b.turn)).map((b) => {
        const { w, d, angle } = Frost.townPaths.house(b);
        const side = Math.max(w + 0.412, b.type === 8 ? 2.88 : b.type === 10 ? 3.09 : 0);
        const boxes = [[-side, side, -d - 0.428, Math.max(fronts[b.type], d + (b.level >= 3 ? 0.89 : 0.802))]];
        if (b.type === 1) boxes.push([0.63, 2.57, d, 3.526], [-2.44, -0.848, d, 3.29]);
        if (b.type === 4) boxes.push([-1.919, -0.572, d, 3.781]);
        if (b.ornament === 2) boxes.push([-w - 0.98, w + 0.98, -1.56, 1.56]);
        return { ...Frost.plots[b.site], boxes, c: Math.cos(angle), s: Math.sin(angle) };
      });
      function clear(x, z, reach, edges) {
        for (const p of beds) {
          const dx = p.x - x, dz = p.z - z;
          if (Math.abs(dx) > reach + 4.88 || Math.abs(dz) > reach + 4.88) continue;
          const u = dx * p.c - dz * p.s, v = dx * p.s + dz * p.c;
          for (const [l, r, back, front] of p.boxes) {
            const a = u + Math.max(l, Math.min(r, -u)), b = v + Math.max(back, Math.min(front, -v));
            const gap = Math.hypot(a, b);
            if (gap >= reach) continue;
            if (!edges || gap <= 0.17) return false;
            edges.push({ x: (a * p.c + b * p.s) / gap, z: (b * p.c - a * p.s) / gap, gap: gap - 0.046 });
          }
        }
        return true;
      }
      // The closest point of each wall defines a tangent plane on the
      // trunk side. Only forks that would cross that plane need pruning.
      function trim(x, z, h) {
        const edges = [];
        if (!clear(x, z, h * 0.58, edges)) return null;
        if (!edges.length) return;
        return (ox, oz, dx, dz, radius) => {
          let scale = 1;
          for (const e of edges) {
            const span = dx * e.x + dz * e.z + radius;
            if (span <= 0) continue;
            const available = e.gap - (ox - x) * e.x - (oz - z) * e.z;
            scale = Math.min(scale, available / span);
          }
          return Math.max(0.01, scale);
        };
      }
      return { clear, trim };
    }
    // The stone quay persists across city edits. Keep the original patch
    // indices so moving a house restores exactly the grass that was there.
    function groundCover(geometry, plants) {
      const { index } = geometry, original = index.array.slice();
      return (sites) => {
        const garden = planting(sites);
        let changed = false;
        for (const p of plants) {
          const hidden = !garden.clear(p.x, p.z, p.r);
          if (hidden !== !!p.hidden) changed = true;
          p.hidden = hidden;
        }
        if (!changed) return;
        let start = 0, count = 0;
        for (const p of plants) if (p.hidden) {
          index.array.set(original.subarray(start, p.first), count);
          count += p.first - start;
          start = p.end;
        }
        index.array.set(original.subarray(start), count);
        geometry.setDrawRange(0, count + original.length - start);
        index.needsUpdate = true;
      };
    }
    function grove(sites, season = -1) {
      const f = new Form(),
        rand = random(562), garden = planting(sites);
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
        const trim = garden.trim(x, z, h);
        if (trim === null) continue;
        if (season >= 0 && (index + 1) % 4 < 2) Art.seasonal.tree(f, x, z, h, season, rng, trim);
        else pine(f, x, z, h, season === 3 || season < 0, rng, 0, false, true, trim);
        const m = Art.shadow(h * 0.92, h, 0.81);
        m.position.set(x, 0.018, z);
        group.add(m);
        for (let i = 0; i < 6; i++) {
          const a = tau * rng(),
            r = rng() * 1.77;
          const cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r;
          const height = 0.507 + rng() * 0.414, id = rng() > 0.73 ? 3 : 2;
          if (garden.clear(cx, cz, 1.04)) reeds(f, cx, cz, 1.42, height, id, a, true);
        }
      }
      const canopy = f.bake();
      waterfront(canopy);
      group.add(canopy);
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
            reeds(f, x, p, 0.61 + rand() * 0.42, 0.34 + rand() * 0.33, rand() > 0.62 ? 2 : 3, rand() * pi);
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
          reeds(f, s * (3.38 + rand()), z, 1.29, 0.74 + rand() * 0.49, (i % 2) + 2, rand() * pi);
        }
        Art.tower(f, s * 3.84, -11.2, 4.75, roofs[1], 1, false, true);
        Art.barrel(f, s * 4.38, 4.03);
        Art.barrel(f, s * 4.91, 4.43);
      }
      if (Art.quarterwork) Art.quarterwork.arch(f);
      else for (let i = -9; i < 10; i++) {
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
        Art.quarterwork?.steps(f, k);
      }
    }
    function terrain(zone, omitPoles = false) {
      const f = new Form(),
        rand = random(4877 + zone);
      if (zone === -1) {
        f.quayPennants = true;
        f.plants = [];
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
          if (zone === -1) reeds(f, x, z, w * 2 + 0.411, w * 1.7 + 0.17, j % 3 === 0 ? 3 : 2, r);
          else Art.churchyard.loose(f, x, z, w, random(j * 191 + 83215));
        }
      }
      const group = zone === -1 && Art.patina ? Art.patina.bake(f) : f.bake();
      const road = pavement(zone);
      if (zone === 0) Art.churchyard.washed(group);
      if (zone === -1) {
        if (group.userData.water) {
          group.userData.water.streetGlow = road.userData.streetGlow;
          group.userData.water.eastLamp = road.userData.eastLamp;
        }
        // These are vertex colours on this patch of grass alone. The same
        // sprig atlas is also used in the wild and must stay untouched.
        const sprigs = waterfront(group);
        if (sprigs) group.userData.plant = groundCover(sprigs.geometry, f.plants);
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
    return { terrain, grove, polar, band, pine, bush, sprigEdges: waterfront };
  })(),
);
