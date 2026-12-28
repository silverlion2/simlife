"use strict";
// A brass astrolabe set into individual courses of obsidian, drawn in cm.
// Separate channels drive the grout, the roughness of the metal and glass
// and the strength of the returning light. No texture fetches off device.
Art.meridian = (() => {
  const { T, tau, pi, texture, random } = Art;
  const { sin, cos } = Math;
  const radius = 10.58;
  const line = "#e30000",
    groove = "#790000",
    metal = "#16C300",
    electrum = "#13f01a",
    bronze = "#277903",
    jade = "#2537d5",
    crystal = "#2965fc";
  function mosaic(level, fast = false) {
    const rng = random(145133 + level * 39821);
    const sheet = texture(fast ? 1536 : 2048, (c, w) => {
      c.fillStyle = "#000000";
      c.fillRect(0, 0, w, w);
      c.translate(w / 2, w / 2);
      c.scale(w / (200 * radius), w / (200 * radius));
      c.lineJoin = "round";
      c.lineCap = "round";
      const fan = (n, fn, angle = 0) => {
        c.save();
        c.rotate(angle);
        for (let i = 0; i < n; i++) {
          fn(i);
          c.rotate(tau / n);
        }
        c.restore();
      };
      const rotate = (d, fn) => {
        c.save();
        c.rotate(d);
        fn();
        c.restore();
      };
      function round(r, x = 0, y = 0) {
        const p = new Path2D();
        p.arc(x, y, r, 0, tau);
        return p;
      }
      function ink(p, a, length) {
        c.lineWidth = length;
        c.strokeStyle = a;
        c.stroke(p);
      }
      function cut(p, a = bronze, length = 1.91) {
        if (typeof p === "string") p = new Path2D(p);
        ink(p, groove, length + 3.9);
        ink(p, line, length + 1.9);
        ink(p, a, length);
      }
      function cell(p, a = bronze, length = 2.3, trim = metal) {
        if (typeof p === "string") p = new Path2D(p);
        c.fillStyle = a;
        c.fill(p);
        cut(p, trim, length);
      }
      function dot(x, y, r, gem = crystal) {
        cell(round(r, x, y), gem, 1.81, electrum);
      }
      function slab(j, r, R, u, v) {
        const path = new Path2D();
        path.arc(0, 0, r, u, v, false);
        path.lineTo(R * cos(v), R * sin(v));
        path.arc(0, 0, R, v, u, true);
        path.closePath();
        // Slight field-to-field differences in polish survive mipmapping.
        c.fillStyle = "rgb(0,0," + Math.floor(rng() * 14) + ")";
        c.fill(path);
        ink(path, groove, 2.117);
        ink(path, line, 1.296);
        if (j % 7 === 3) return;
        const s = rng() > 0.5 ? 1 : -1;
        rotate(u, () => {
          c.fillStyle = rng() > 0.214 ? "#980000" : "#cf0000";
          c.fill(new Path2D(`M${r} 0 l${rng() * 8} ${s * rng() * 7} ${rng() * 12 + 5} ${-s * rng() * 5}Z`));
        });
      }
      let r = 0.01;
      for (const [R, n] of [
        [137, 8],
        [272, 18],
        [375, 24],
        [485, 27],
        [641, 33],
        [761, 40],
        [836, 44],
        [941, 48],
        [1018, 60],
        [1060, 60],
      ]) {
        const start = rng() * tau;
        for (let i = 0; i < n; i++) slab(i, r, R, start + (tau * i) / n, start + (tau * (i + 1)) / n);
        r = R;
      }
      // Tide marks, alternating tall and short decans. The last stripe is
      // just inside the collision rim, so a player can judge the wall.
      cut(round(1050), metal, 5);
      cut(round(1021), bronze, 7);
      cut(round(1007), electrum, 2);
      cut(round(989), metal, 5.3);
      cut(round(967), bronze, 3);
      cut(round(949), electrum, 1.6);
      cut(round(926), metal, 2.1);
      cut(round(841), bronze, 2.3);
      cut(round(827), metal, 2.2);
      fan(240, (i) => {
        cut("M0 1027 L0 1046", i % 4 === 0 ? electrum : bronze, i % 4 === 0 ? 3.52 : 1.7);
        if (i % 5 !== 0) cut("M0 926L0 943", i % 2 ? metal : bronze, 1.55);
      });
      fan(48, (i) => {
        if (i % 3 === 0) {
          cell("M0 809L29 898 0 995 -29 898Z", bronze);
          cell("M0 844L16 900 0 963 -16 900Z", i % 6 ? jade : crystal, 1.7, electrum);
          cut("M0 849V956", metal, 1.36);
        } else {
          cut("M0 859 Q29 896 0 945 Q-29 896 0 859", metal, 2.67);
          dot(0, 895, 6.6, i % 2 ? metal : jade);
        }
      });
      fan(16, () => {
        for (const d of [-1, 1]) {
          c.save();
          c.scale(d, 1);
          cut("M27 891 C66 865 90 868 99 881 S125 925 166 869", bronze, 3.33);
          cut("M35 913 C56 893 87 893 94 917 C101 938 72 947 72 924", metal, 1.44);
          c.restore();
        }
      });
      for (const r of [759, 648, 278, 261]) cut(round(r), bronze, 1.47);
      fan(24, (i) => {
        cut("M0 650 L0 745 M-8 690 L0 673 8 690", bronze, 1.31);
        if (i % 3 === 0) cell("M0 688L23 751 0 817 -23 751Z", "#060000");
      });
      // Three lamp meridians. The three separate lamp trays are drawn on
      // the pavement, while their live trigger radius can still grow.
      fan(3, (i) => {
        for (const d of [-1, 1]) {
          c.save();
          c.scale(d, 1);
          cut("M20 210 Q207 250 204 455 T377 726", bronze, 1.352);
          cut("M189 452 Q207 610 62 657 L16 734", metal, 2.1);
          cut("M8 726 L7 828", metal, 1.381);
          c.restore();
        }
        c.save();
        c.translate(0, 448);
        cut(round(94), bronze, 2.77);
        cut(round(77), metal, 2.211);
        fan(8, () => cut("M0 94L8 109 0 121 -8 109Z", bronze));
        dot(0, 0, 19);
        c.restore();
      });
      cut(round(226), metal, 2);
      cut(round(211), electrum, 1.48);
      cut(round(179), bronze, 4.19);
      fan(120, (i) => {
        cut(i % 10 ? "M0 189L0 203" : "M0 181L0 207", i % 10 ? bronze : metal, i % 5 ? 1.1 : 2.9);
      });
      fan(12, (i) => {
        cell("M0 94L21 161 0 186 -21 161Z", "#08161a", 1.5, i % 3 ? bronze : electrum);
        cut("M0 164V127", metal, 2.4);
        if (i % 3 === 0) dot(0, 169, 5.67);
      });
      cut(round(111), metal, 2.73);
      c.fillStyle = "#090911";
      c.fill(round(105));
      if (level === 0) {
        // Two tines of a stag framing a pilot lamp.
        for (const d of [-1, 1]) {
          c.save();
          c.scale(d, 1);
          cut(
            "M8 20 C78 11 73 -29 52 -76 M54 1 Q96 -7 89 -33 M59 -12 Q35 -17 37 -54 M20 15 Q37 -2 26 -26",
            metal,
            4.68,
          );
          cut("M4 30 Q44 39 66 21 L49 45 Q28 51 21 86 M13 38L8 78", bronze, 3.5);
          c.restore();
        }
        cell("M0 -79 L15 -36 0 -6 -15 -36Z", crystal, 3.2, electrum);
        dot(0, 26, 7);
      } else if (level === 1) {
        cell("M-38 -81 C-115 20 -15 117 68 47 C-2 72 -53 -6 -38 -81Z", bronze, 3.88, electrum);
        fan(7, () => cut("M0 82L0 96", metal, 2));
        c.save();
        c.translate(28, -24);
        dot(0, 0, 23, jade);
        fan(8, () => cut("M0 25L0 42", metal, 2.36));
        c.restore();
      } else {
        fan(8, () => {
          cell("M0 12 L11 55 0 96 -11 55Z", jade, 2.11, electrum);
          cut("M-19 72L0 51 19 72", metal, 2);
        });
        dot(0, 0, 12);
      }
      // Hairline fissures across stone and solder. Limit them near the
      // centre so that a live weapon stroke remains easy to distinguish.
      for (let i = 0; i < 144; i++) {
        const angle = rng() * tau,
          d = 247 + rng() * 828;
        let x = d * sin(angle),
          y = d * cos(angle);
        const a = rng() * tau,
          l = 3 + rng() * 9;
        const crack = new Path2D();
        for (let k = 0; k < l; k++) {
          if (!k) crack.moveTo(x, y);
          const h = rng() * 16;
          x += h * cos(a) + rng() * 11 - 5.5;
          y += h * sin(a) + rng() * 11 - 5.5;
          crack.lineTo(x, y);
        }
        ink(crack, "#570000", 0.82 + rng() * 0.81);
      }
    });
    sheet.colorSpace = T.NoColorSpace;
    sheet.anisotropy = 4;
    return sheet;
  }

  const floors = [
    [0x263c47, 0xd6954e, 0x26cfad, 0xa7ffee],
    [0x3a303a, 0xf6a654, 0xf4673c, 0xffd69c],
    [0x273249, 0x95aab9, 0x2b9fea, 0xc9faff],
  ];
  // Both Phong and physically-based shaders read the engraving in the same
  // local plane. The normal is perturbed by the height of the channel, so
  // bevels take a travelling specular highlight when the camera turns.
  const stone = `
  vec2 grid=(vMapUv-.5)*21.16;
  vec3 maskStone=texture2D(map,vMapUv).rgb;
  float joint=maskStone.r;
  float metal=maskStone.g;
  float enamel=maskStone.b;
  vec2 shard1=abs(fract(grid*.1031+0.14)-.5)*.48+.01;
  vec2 shard2=abs(fract(mat2(.161,.272,-.272,.161)*grid)-.5)*.48+.01;
  vec3 pock=texture2D(dolomite,shard1+vec2(0.,.5)).rgb;
  vec3 quartz=texture2D(dolomite,shard2+vec2(.5,.0)).rgb;
  float gust=sin(grid.x*.83-.51*grid.y+.65*cos(grid.y*1.822));
  float thread=sin(grid.y*4.7+2.85*gust+quartz.g*3.32);
  float vein=pow(max(0.,thread),18.)*quartz.g;
  float facet=.79+1.11*quartz.r+.19*gust;
  float glint=sin(grid.x*1.731+2.*sin(grid.y*3.6)+17.*pock.g);
  // The glass is darkest in the crowded inner five metres.
  vec3 base=darkGlass*(.77+vein*.76+pock.b*1.43+.44*facet)+.05*pock.b;
  #if TIDEMARK
    // The stone is porous. Only the smooth tracks of the old wheels
    // and low spots in the mortar hold a continuous film of seawater.
    float wear=clamp(.41+.29*gust+quartz.r*.43-.23*pock.g,0.,1.);
    float salt=smoothstep(.34,.71,wear+.147*glint);
    float wetLevel=smoothstep(.29,.74,wear+.176*metal+.12*enamel);
    base=mix(base*(.647+.29*facet),darkGlass*(.91+1.66*pock.g+1.09*quartz.r),salt);
    base+=vec3(.085,.031,.019)*smoothstep(.55,.87,thread)*vein;
    base*=.88+.196*glint+.46*metal+.054*enamel;
  #endif
  base=mix(base,bronze*(.44+.82*facet+.19*glint),smoothstep(.047,.77,metal));
  base=mix(base,stoneLight*(.37+.38*facet+.23*glint),smoothstep(.1,.81,enamel));
  base*=1.-.84*smoothstep(.24,.81,joint);
  base*=1.-.33*smoothstep(9.71,10.66,length(grid));
  float stepHeight=.086*pock.g+.16*quartz.g+.114*metal+.218*enamel-.642*joint;
  diffuseColor.rgb*=base;
 `;
  function plate(level, shore = null) {
    const appearance = shore?.mask ?? mosaic(level, Art.software && Art.detail !== "fine");
    const [a, b, c] = shore?.palette ?? floors[level],
      brushed = Art.software;
    const material = brushed
      ? new T.MeshPhongMaterial({ map: appearance, specular: 0x4d646d, shininess: 54 })
      : new T.MeshStandardMaterial({ map: appearance, roughness: 0.333, metalness: 0.245 });
    material.defines = { BIOME: 4, TIDEMARK: Number(!!shore) };
    material.customProgramCacheKey = () => "meridian/v1/" + Number(brushed);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        darkGlass: { value: new T.Color(a) },
        bronze: { value: new T.Color(b) },
        stoneLight: { value: new T.Color(c) },
        dolomite: { value: Art.maps[1] },
      });
      shader.fragmentShader =
        `
       uniform sampler2D dolomite;
       uniform vec3 darkGlass,bronze,stoneLight;
     ` +
        shader.fragmentShader
          .replace("#include <map_fragment>", stone)
          .replace(
            "#include <roughnessmap_fragment>",
            `
       #include <roughnessmap_fragment>
       roughnessFactor=clamp(.247+.13*quartz.g+.24*joint+.25*metal-.118*enamel,.1,.96);
       #if TIDEMARK
          roughnessFactor=mix(.72,.27,wetLevel)+.08*metal;
       #endif
      `,
          )
          .replace(
            "#include <metalnessmap_fragment>",
            `
       #include <metalnessmap_fragment>
       metalnessFactor=.161+.611*metal;
      `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
       #include <normal_fragment_maps>
       normal=normalize(normal+vec3(-dFdx(stepHeight),-dFdy(stepHeight),0.)*.82);
      `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
       #include <emissivemap_fragment>
       totalEmissiveRadiance+=stoneLight*(.066+.169*glint)*enamel*enamel;
      `,
          );
    };
    const road = new T.Mesh(new T.CircleGeometry(radius, 162).rotateX(-pi * 0.5), material);
    road.userData.solidGround = true;
    road.name = "Obsidian meridian • " + level;
    road.receiveShadow = true;
    return road;
  }
  return { mosaic, plate, floors, radius };
})();
