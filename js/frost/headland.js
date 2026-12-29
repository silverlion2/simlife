"use strict";
// 沉帆海岬. Metres throughout. The engraved table, tide, wind and spray are
// visual scenery only. In particular nothing changes ground or attack reach.
Art.headland = (() => {
  const { T, Form, tau, pi, random, tile, alloy, lit } = Art;
  const { sin, cos, abs } = Math;
  const sides = [-1, 1];
  const radius = 10.94;
  const bearing = [0.281, 0.059, -1];
  const morning = [
    0x0d172c, 0x456484, 0xffc293, 0xfbae70, 0x262a3b, 0x8892a5, 0x102133, 0x9caeba, 0x73828c,
  ];
  const squall = [0x050d21, 0x192846, 0x795e73, 0xbb644b, 0x14192e, 0x464967, 0x0b1524, 0x647491, 0x47617b];
  const iron = alloy(0x394150),
    brass = alloy(0xb38546),
    trim = alloy(0xe1b474);
  const oak = tile(0, 0x87583d),
    tar = tile(0, 0x563d34),
    grey = tile(0, 0x888278);
  const rope = 0xb49262,
    wet = 0x67513e;
  const rock = [0x30404e, 0x3c4c59, 0x485862, 0x4d6570, 0x596571];
  const ivory = tile(4, 0xead3a9, 1.41),
    tooth = tile(4, 0xffefce, 1.61);
  const at = (r, a, y) => [r * sin(a), y, r * cos(a)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const fixed = (o) => {
    o.castShadow = o.receiveShadow = false;
  };
  function channels() {
    const rng = random(81915);
    const salt = new T.DataTexture(
      Uint8Array.from({ length: 256 * 256 * 2 }, () => rng() * 256),
      256,
      256,
      T.RGFormat
    );
    salt.wrapS = salt.wrapT = T.RepeatWrapping;
    salt.magFilter = T.LinearFilter;
    salt.minFilter = T.LinearMipmapLinearFilter;
    salt.generateMipmaps = salt.needsUpdate = true;
    return {
      salt: { value: salt },
      dawn: { value: new T.Vector3(...bearing).normalize() },
      clock: { value: 0 },
      storm: { value: 0 },
      air: { value: new T.Color(morning[8]) },
    };
  }

  // Red cuts into the stone, green is salvaged bronze, blue is oyster shell.
  // The compass is drawn once in centimetres and follows actual north (-Z).
  function dial(c, width) {
    const rng = random(3327);
    c.fillStyle = "#000000";
    c.fillRect(0, 0, width, width);
    c.translate(width / 2, width / 2);
    c.scale(width / (radius * 200), width / (radius * 200));
    c.lineJoin = "round";
    c.lineCap = "round";
    function line(p, color, w) {
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke(p);
    }
    function arc(r, a = 0, b = tau) {
      const p = new Path2D();
      p.arc(0, 0, r, a, b);
      return p;
    }
    function band(p, w, color = "#00b100") {
      line(p, "#bd0000", w + 3);
      line(p, color, w);
    }
    function repeat(n, fn) {
      c.save();
      for (let i = 0; i < n; i++) {
        fn(i);
        c.rotate(tau / n);
      }
      c.restore();
    }
    function inlay(p, color) {
      c.fillStyle = color;
      c.fill(p);
      line(p, "#6f0000", 1.7);
    }
    // Split slate in staggered concentric courses. Many grooves stop
    // short of a joint, with only a few crossing the entire slab.
    const courses = [123, 251, 347, 453, 576, 684, 783, 891, 963, 1084];
    for (const [i, r] of courses.entries()) {
      const inner = courses[i - 1] || 0;
      const count = i ? Math.floor(r / 129) * 8 : 4;
      c.save();
      c.rotate(rng() * tau);
      line(arc(r), "#a20000", 3.8);
      repeat(count, () => {
        const p = new Path2D();
        p.moveTo(0, inner);
        p.lineTo((rng() - 0.5) * 4, (r + inner) / 2);
        p.lineTo(0, r);
        line(p, "#aa0000", 2.8);
        if (rng() < 0.43) {
          const a = Math.max(3.6, inner) + rng() * (r - inner);
          const crack = new Path2D();
          crack.moveTo(0, a);
          let x = 0,
            y = a;
          for (let j = 0; j < 6; j++) {
            x += rng() * 8;
            y += rng() * 12 - 6;
            crack.lineTo(x, y);
          }
          line(crack, "#8b0000", 1.5);
        }
      });
      c.restore();
    }
    for (let i = 0; i < 36; i++) {
      c.save();
      c.rotate(rng() * tau);
      c.translate(0, 132 + rng() * 901);
      c.rotate(rng() * pi);
      const n = 2 + Math.floor(rng() * 7);
      for (let j = 0; j < n; j++) {
        const p = new Path2D();
        const end = 34 + rng() * 287;
        p.moveTo(-end / 2, 0);
        p.quadraticCurveTo(0, -3 - end * 0.076, end / 2, 0);
        line(p, "#870000", 0.72 + rng() * 1.12);
        c.translate(0, rng() * 3.5);
      }
      c.restore();
    }
    for (const r of [123, 131, 248, 256, 681, 781, 789, 959, 972, 1051, 1078]) {
      band(arc(r), r > 950 ? 5.6 : 2.9);
    }
    repeat(144, (i) => {
      const major = i % 9 === 0,
        half = i % 3 === 0;
      const p = new Path2D();
      p.moveTo(0, -979);
      p.lineTo(0, major ? -1042 : half ? -1018 : -997);
      band(p, major ? 6.6 : half ? 3.6 : 2.3, major ? "#00a0c3" : "#00b100");
      if (major) {
        inlay(new Path2D("M0 -953 L24 -907 L0 -884 L-24 -907 Z"), "#006052");
        inlay(new Path2D("M0 -934 L9 -910 L0 -901 L-9 -910 Z"), "#0015e3");
      }
    });
    // Two weights of rhumb line, a north arrow and eight split points.
    repeat(32, (i) => {
      band(new Path2D("M0 -696 L0 -762"), 2.3, i % 2 ? "#006800" : "#008454");
      if (i % 2 === 0) {
        const p = new Path2D("M0 -149 L0 -232 M0 -264 L0 -671");
        line(p, "#005200", 2.7);
      }
    });
    repeat(8, (i) => {
      c.save();
      if (i % 2) c.scale(0.73, 0.68);
      inlay(new Path2D("M0 -646 L0 -135 L-58 -201 Z"), "#006000");
      inlay(new Path2D("M0 -646 L58 -201 L0 -135 Z"), "#009824");
      c.restore();
      band(arc(743, 0.089, pi / 4 - 0.089), 2.8, "#005500");
      inlay(new Path2D("M0 -781 L21 -744 L0 -696 L-21 -744 Z"), "#00a07c");
    });
    inlay(new Path2D("M0 -951 L53 -828 L0 -854 L-53 -828 Z"), "#00a543");
    // The negative space in the whale's flukes points back to the ship.
    const fluke = new Path2D(
      "M0 -37 Q38 -85 104 -66 Q66 -45 54 -17 Q47 -4 17 4 Q17 35 0 82 Q-17 35 -17 4 Q-47 -4 -54 -17 Q-66 -45 -104 -66 Q-38 -85 0 -37 Z"
    );
    inlay(fluke, "#00ab30");
    band(new Path2D("M0 41 L0 -19 M-12 -20 Q-29 -47 -62 -54 M12 -20 Q29 -47 62 -54"), 2.9, "#001c96");
    for (let i = 0; i < 43; i++) {
      c.save();
      c.rotate(rng() * tau);
      c.translate(0, 363 + rng() * 660);
      const p = new Path2D();
      p.moveTo(0, 0);
      for (let j = 1; j < 12; j++) p.lineTo(j * 6.3 + rng() * 3, j * 12.4 + rng() * 8);
      line(p, "#630000", 0.7 + rng() * 1.7);
      c.restore();
    }
  }
  function table(u) {
    const map = Art.texture(Art.software && Art.detail !== "fine" ? 1536 : 2048, dial);
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    const m = Art.software
      ? new T.MeshPhongMaterial({ map, specular: 0x56646d, shininess: 41 })
      : new T.MeshStandardMaterial({ map, roughness: 0.49, metalness: 0.07 });
    m.defines = { BIOME: 1 };
    m.customProgramCacheKey = () => "headland/compass";
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u, { grain: { value: Art.maps[1] } });
      shader.fragmentShader =
        `
        uniform sampler2D grain, salt;
        uniform float storm;
      ` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          vec2 grid=(vMapUv-.5)*21.88;
          vec3 mark=texture2D(map,vMapUv).rgb;
          vec3 stone=texture2D(grain,.479*abs(fract(grid*.164)-.5)*2.+vec2(.01,.51)).rgb;
          vec2 q=mat2(.147,.238,-.238,.147)*grid;
          vec3 sand=texture2D(grain,.479*abs(fract(q)-.5)*2.+vec2(.51,.01)).rgb;
          vec2 dust=texture2D(salt,q*.032).rg;
          float noise=.5+.27*sin(grid.x*1.24+sin(grid.y*2.9))+.23*sin(grid.y*.91+sin(grid.x*2.23));
          float groove=mark.r, metal=mark.g, enamel=mark.b;
          float facet=.68+stone.r*.73+stone.g*.83+sand.r*.47+sand.b*.54+dust.x*.138;
          float basinGlow=smoothstep(.51,.97,noise+.11*dust.g);
          vec3 base=mix(vec3(.072,.108,.121),vec3(.137,.176,.192),.24+basinGlow*.56);
          base*=facet*(.93-.082*storm);
          vec3 bronze=mix(vec3(.092,.072,.044),vec3(.43,.254,.083),metal);
          base=mix(base,bronze*(.44+facet*.62),clamp(metal*1.6,0.,1.));
          base=mix(base,vec3(.38,.544,.51)*facet,enamel);
          base*=1.-smoothstep(8.6,10.94,length(grid))*.34;
          base*=1.-.88*smoothstep(.08,.69,groove);
          float cut=.104*stone.g+.14*sand.b+.06*dust.x+.27*metal+.19*enamel-.68*groove;
          diffuseColor.rgb*=base;
        `
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          normal=normalize(normal+vec3(-dFdx(cut),-dFdy(cut),0.)*.88);
        `
          )
          .replace(
            "#include <metalnessmap_fragment>",
            `
          #include <metalnessmap_fragment>
          metalnessFactor=.08+.58*metal;
        `
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(.614-.28*basinGlow+.27*groove-.121*metal-.074*storm,.22,.92);
        `
          );
    };
    const plate = new T.Mesh(new T.CircleGeometry(radius, 168).rotateX(-pi / 2), m);
    plate.name = "Whale compass";
    plate.receiveShadow = plate.userData.solidGround = true;
    return plate;
  }

  // Subdivide the first 16 m beyond the cliffs. The silhouette of the
  // breakers needs real depth from a low camera, the horizon does not.
  function tide(u) {
    const count = 144,
      rows = 32;
    const g = new T.RingGeometry(9.78, 80, count, rows).rotateX(-pi / 2);
    const p = g.attributes.position;
    for (let row = 0; row <= rows; row++) {
      const r = 9.78 + (row < 27 ? row * 0.59 : 15.93 + (row - 27) ** 2 * 2.36);
      for (let i = 0; i <= count; i++) {
        const a = (i * tau) / count;
        p.setXYZ(row * (count + 1) + i, r * cos(a), -2.14, -r * sin(a));
      }
    }
    const material = new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
        uniform float clock,storm;
        varying vec3 sea;
        varying float height;
        void main(){
          vec3 p=position;
          float d=length(p.xz);
          float s=sin(dot(p.xz,vec2(-.92,.624))+clock*1.71);
          float t=cos(dot(p.xz,vec2(-.57,-1.19))+clock*1.94);
          float q=sin(d*1.786+clock*2.44+.77*s);
          height=.296*s+.149*t+.183*q*(1.-smoothstep(12.,22.,d));
          p.y+=height*(.72+.67*storm)*(1.-smoothstep(26.,42.,d));
          sea=p;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader: `
        uniform float clock,storm;
        uniform sampler2D salt;
        uniform vec3 air,dawn;
        varying vec3 sea;
        varying float height;
        void main(){
          vec2 p=sea.xz;
          float d=length(p);
          vec2 slide=vec2(-.011,.00284)*clock;
          vec2 a=texture2D(salt,p*.0043+slide*.22).rg;
          vec2 b=texture2D(salt,mat2(.012,.006,-.004,.021)*p-.007*a+slide*.41).rg;
          vec2 c=texture2D(salt,p*vec2(.047,.064)+.013*b+slide*.84).rg;
          vec2 f=texture2D(salt,p*vec2(.089,.156)+.033*b+slide*1.92).rg;
          float bank=d-12.17-.912*a.x-1.29*b.x-.29*c.x;
          float breaker=sin(bank*2.91+clock*2.45+.53*a.y);
          float froth=exp(-abs(bank)*.44)*(.56+.41*breaker+.33*height);
          float wake=.39*a.y+.26*b.x+.216*c.y+.134*f.x+.21*height;
          float crests=smoothstep(.706,.867,wake+.037*storm);
          float surf=smoothstep(.579,.93,froth+.31*c.x+.17*f.y+.073*storm);
          vec3 n=normalize(vec3(.77*a.x+.48*b.x+.243*c.x+.092*f.x-.797,1.,
                                .88*a.y+.47*b.y+.337*c.y+.109*f.y-.895));
          vec3 eye=isOrthographic ? normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z))
                                  : normalize(cameraPosition-sea);
          vec3 h=normalize(eye+dawn);
          float glint=pow(max(.0,dot(n,h)),93.);
          float grazing=pow(1.-abs(dot(eye,n)),3.);
          vec3 blue=mix(vec3(.006,.021,.041),vec3(.036,.188,.204),
                        smoothstep(.246,.937,wake+.154*grazing+.094*froth));
          blue=mix(blue,vec3(.128,.249,.301),.54*grazing);
          blue+=vec3(.39,.673,.722)*(surf*.82+crests*(.21+.47*f.y)+froth*.122);
          blue+=vec3(.922,.513,.294)*glint*(.476+grazing*2.05);
          blue*=1.-storm*.15;
          gl_FragColor=vec4(mix(blue,air,smoothstep(24.,68.,d)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    material.addEventListener("dispose", () => u.salt.value.dispose());
    const sea = new T.Mesh(g, material);
    sea.name = "Undercliff surf";
    sea.userData.solidGround = true;
    return sea;
  }

  // Curved strips at two real distances. In front of the rocks only the
  // low, narrow spray receives the fast wave, never the playable surface.
  function banks(u, spray) {
    const geometry = new T.BufferGeometry(),
      p = [],
      uv = [],
      index = [];
    const rng = random(spray ? 226 : 1477);
    const runs = spray ? 14 : 2;
    for (let j = 0; j < runs; j++) {
      const a = spray ? 1.11 + (4.2 * j) / runs : 0;
      const r = spray ? 13.17 + 0.85 * rng() : 21.4 + 13.03 * j;
      const width = spray ? 0.26 + 0.15 * rng() : tau;
      const n = spray ? 9 : 96;
      const base = spray ? -2.94 : -2.72;
      const h = spray ? 1.82 + 1.3 * rng() : 5.19 + 3.7 * j;
      for (let i = 0; i <= n; i++) {
        const s = i / n,
          b = a + s * width;
        const t = p.length / 3;
        p.push(...at(r, b, base), ...at(r + (spray ? 1.6 : 0), b, h));
        uv.push(s, 0, s, 1);
        if (i) index.push(t - 2, t, t + 1, t - 2, t + 1, t - 1);
      }
    }
    geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const mat = new T.ShaderMaterial({
      uniforms: u,
      defines: { SPRAY: +spray },
      side: T.DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 rock;
        varying vec2 veil;
        void main(){
          rock=position;
          veil=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec3 rock;
        varying vec2 veil;
        uniform vec3 air,dawn;
        uniform sampler2D salt;
        uniform float clock,storm;
        void main(){
          float v=veil.y;
          vec3 direction=normalize(rock);
          vec2 flow=vec2(-.0027,.0004)*clock;
          vec2 q=rock.xz;
          float sun=dot(normalize(q),dawn.xz);
          float warmth=smoothstep(.73,.989,sun);
          #if SPRAY
            // Along-shore distance and height stay independent even at
            // grazing angles. A horizontal projection stretches the foam.
            float heading=atan(q.x,-q.y);
            vec2 p=vec2(.511*heading-.012*rock.y,.042*rock.y-.017*heading)+flow*6.;
            vec2 a=texture2D(salt,p*vec2(.47,.61)).rg;
            vec2 b=texture2D(salt,p+.013*a+flow*7.).rg;
            vec2 c=texture2D(salt,2.74*p+.031*b+flow*12.).rg;
            float crest=.28+.164*sin(clock*2.19-1.03*q.x+.28*q.y+1.04*a.r);
            float tip=crest+.27*a.x+.159*b.x+.114*c.r+.095*storm;
            float cover=smoothstep(.0,.225,tip-v)*smoothstep(.067,.47,v);
            cover*=smoothstep(.0,.28,.5-abs(veil.x-.5))*(.39+.61*c.y);
            vec3 col=mix(vec3(.431,.699,.744),vec3(.973,.754,.543),warmth*.46);
            gl_FragColor=vec4(col,cover*(.433+.285*storm));
          #else
            vec2 p=(q-vec2(1.46,-2.19)*rock.y)*.0018+flow;
            float n=texture2D(salt,p).r*.49;
            n+=texture2D(salt,p*2.13+flow*.3).r*.33;
            n+=texture2D(salt,p*5.32+flow*1.07).r*.18;
            float farBank=smoothstep(21.,33.,length(q));
            float crown=exp(-abs(v-(.19+.23*n))*(6.16-1.73*storm));
            float ray=direction.x-.399*direction.y;
            float beams=texture2D(salt,vec2(ray*.117-clock*.00049,.41)).r;
            beams+=.44*texture2D(salt,vec2(ray*.324-clock*.00031,.17)).y;
            float shafts=smoothstep(.31,1.18,beams)*smoothstep(.871,.993,sun)*smoothstep(.0,.52,v);
            float cover=(.123+.46*n+.19*storm+.089*farBank)*crown+.13*shafts;
            cover*=smoothstep(.0,.15,v)*(1.-smoothstep(.52,1.,v));
            vec3 col=mix(air,vec3(1.,.624,.33),.39*warmth+.49*shafts);
            gl_FragColor=vec4(col,cover);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const bank = new T.Mesh(geometry, mat);
    bank.name = spray ? "Breaking spindrift" : "Dawn in the straits";
    return bank;
  }

  // Irregular basalt columns, not a ring of scaled spheres. Chips and a
  // lighter shoulder expose the dry stone above the darker tideline.
  function column(f, rng, x, z, y, w, d, tilt = 0) {
    const n = 5 + (rng() > 0.52 ? 1 : 0),
      a = rng() * pi;
    const color = rock[Math.floor(rock.length * rng())];
    const cap = tile(4, color, 2.04),
      edge = tile(4, color, 1.49);
    const lower = tile(4, color, 0.92);
    const base = -3.62,
      lip = Math.min(0.24 * w, 0.085 * (y - base));
    const ring = [];
    for (let i = 0; i < n; i++) {
      const t = a + ((i + 0.3 * rng()) * tau) / n;
      const u = sin(t) * w,
        v = cos(t) * d;
      const top = y - lip * rng() + 0.17 * u;
      const offset = tilt * (y - base);
      ring.push([
        [x + u * 1.23, base, z + v * 1.16],
        [x + u + offset, top - lip, z + v],
        [x + u * 0.77 + offset, top, z + v * 0.84],
      ]);
    }
    // The tallest cliffs split at two old waterlines. Shared cross
    // sections keep the sheet continuous through the weathered seams.
    const high = y > 1.37 && w > 0.76;
    const seams = high
      ? ring.map(([bottom, rim], i) => {
          const q = 0.48 + 0.041 * sin(a + 2 * i);
          const offset = (t, k) => [
            lerp(bottom[0], rim[0], t) + (bottom[0] - x) * k,
            lerp(bottom[1], rim[1], t),
            lerp(bottom[2], rim[2], t) + (bottom[2] - z) * k,
          ];
          return [
            bottom,
            offset(q - 0.063, 0.018),
            offset(q, -0.063),
            offset(q + 0.026, 0.009),
            offset(q + 0.291, 0.063),
            offset(q + 0.327, -0.002),
            rim,
          ];
        })
      : null;
    for (let i = 0; i < n; i++) {
      const b = ring[i],
        c = ring[(i + 1) % n];
      if (seams) {
        const u = seams[i],
          v = seams[(i + 1) % n];
        for (let j = 1; j < u.length; j++) {
          const light = j === 2 || j === 5;
          f.face(
            light ? cap : j === 1 ? lower : edge,
            [u[j - 1], v[j - 1], v[j], u[j]],
            undefined,
            j === 3 ? [0.3, 0.3, 0.62, 0.65] : [0.67, 0.76, 1, 0.974]
          );
        }
      } else f.face(lower, [b[0], c[0], c[1], b[1]], undefined, [0.26, 0.26, 0.97, 1]);
      f.face(edge, [b[1], c[1], c[2], b[2]]);
      f.face(cap, [[x + tilt * (y - base), y - lip * 0.42, z], b[2], c[2]]);
    }
  }
  function ledge(f, rng) {
    const n = 84;
    const blue = tile(4, 0x607784, 1.49),
      slate = tile(4, 0x4f6372, 1.31);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        b = ((i + 1) * tau) / n;
      const mid = (a + b) / 2;
      const s = a + 0.0017,
        t = b - 0.0017;
      const r = 11.376 + rng() * 0.141;
      const y = 0.013 + 0.015 * rng();
      const paint = i % 3 ? blue : slate;
      f.face(slate, [at(10.88, a, -3.71), at(10.88, b, -3.71), at(10.88, b, -0.009), at(10.88, a, -0.009)]);
      f.face(iron, [
        at(10.837, a, -0.013),
        at(11.31, a, -0.013),
        at(11.31, b, -0.013),
        at(10.837, b, -0.013),
      ]);
      f.face(paint, [at(10.912, s, y), at(r, s, y), at(r - 0.031, t, y), at(10.912, t, y)]);
      f.face(slate, [at(r + 0.11, s, -0.194), at(r + 0.08, t, -0.194), at(r - 0.031, t, y), at(r, s, y)]);
      f.face(paint, [
        at(r, s, -0.777),
        at(r - 0.028, t, -0.777),
        at(r + 0.08, t, -0.194),
        at(r + 0.11, s, -0.194),
      ]);
      f.face(iron, [at(11.02, s, -0.074), at(11.02, t, -0.074), at(11.02, t, 0.037), at(11.02, s, 0.037)]);
      f.face(brass, [
        at(10.91, s, y + 0.012),
        at(11.038, s, y + 0.012),
        at(11.038, t, y + 0.012),
        at(10.91, t, y + 0.012),
      ]);
      if (i % 3 === 0) {
        f.box(brass, ...at(11.205, mid, y), 0.178, 0.043, 0.576, 0, mid);
        for (const d of sides) f.rock(trim, ...at(11.223 + 0.143 * d, mid, y + 0.026), 0.092, 0.044, 0.092);
      }
      // South is kept below the sightline, even when the hero backs
      // right up to the lip. The high reef is to the north.
      const high = cos(mid) < -0.374 ? 0.731 : 0;
      const h = -0.523 + 0.357 * rng() + high * rng();
      column(f, rng, 11.746 * sin(mid), 11.746 * cos(mid), h, 0.571, 0.582);
      if (rng() < 0.84) {
        const rr = 12.27 + rng() * 0.71;
        const w = 0.366 + rng() * 0.412;
        column(f, rng, rr * sin(a), rr * cos(a), h - 0.94 * rng(), w, w * 0.914);
      }
    }
  }
  function stacks(f, rng) {
    for (const [x, z, y, w] of [
      [-24, -17, 5.89, 1.85],
      [-18, -32, 3.82, 1.66],
      [-11, -24, 2.98, 1.62],
      [-1.7, -28, 2.36, 1.3],
      [6.71, -35, 0.19, 1.63],
      [13, -32, 4.71, 1.47],
      [19, -28, 9.3, 2.68],
      [21.71, -11.6, 4.81, 1.4],
      [19, 2.8, 2.6, 1.5],
      [21, 19, 8.8, 2.15],
      [11, 29, 4.2, 1.7],
      [7, 18, 0.5, 1.53],
      [-4, 24, 5.76, 2.1],
      [-13, 22, 2.4, 1.3],
      [-25, 7.8, 4.75, 1.64],
    ]) {
      const tilt = -0.093 + rng() * 0.2;
      column(f, rng, x, z, y, w, w * 1.3, tilt);
      for (let i = 0; i < 9; i++) {
        const a = (tau * (i + rng() * 0.29)) / 9,
          rr = w * (0.96 + rng() * 1.36);
        const h = y - (y + 2.31) * (0.11 + rng() * 0.93);
        const k = w * (0.21 + rng() * 0.723);
        column(f, rng, x + sin(a) * rr, z + cos(a) * rr, h, k, k * 0.89, tilt);
      }
    }
  }
  function cable(f, a, b, sag, thickness = 0.024, color = wet) {
    const path = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      path.push([
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t) - sag * 4 * t * (1 - t),
        lerp(a[2], b[2], t),
        thickness,
      ]);
    }
    f.sweep(color, path, 4);
  }
  // A flensing ship lies on its side. Her bow and stern have settled at
  // different angles. Keep the shot-through gaps between the strakes.
  function whaler(f, rng) {
    const strakes = [tar, oak, tar, grey, tar, oak, tile(0, 0x8e3b2e), oak];
    const paint = (d, t, k) => {
      const belly = Math.pow(Math.max(0, sin(pi * t)), 0.62);
      const dy = 0.61 + 1.171 * (1 - t) ** 3 - 1.12 * t;
      const beam = (0.523 + 1.565 * belly) * (0.37 + 0.63 * sin(pi * 0.55 * k));
      const z = -12.46 - 4.71 * t;
      return [-15.92 + t * 14.746, dy - (1 - k) * 3.13 + d * beam * 0.18, z + d * beam];
    };
    const timbers = 17;
    for (const d of sides) {
      for (let i = 0; i < timbers; i++) {
        const t = i / timbers,
          t1 = (i + 1) / timbers;
        const base = paint(d, t, 0.257),
          peak = paint(d, t, 1.14 + 0.034 * sin(i));
        const broken = d > 0 && i > 6 && i < 11;
        for (let j = 1; j < 8; j++) {
          if (j > 4 && broken && rng() < 0.79) continue;
          const k = j / 8,
            top = k + 0.124;
          const a = paint(d, t, k),
            b = paint(d, t1, k),
            c = paint(d, t1, top),
            e = paint(d, t, top);
          f.face(strakes[j], [a, b, c, e], undefined, [0.66, 0.69, 0.93, 1]);
          if (j === 6 || j === 7) {
            f.beam(j === 6 ? brass : tar, c, e, 0.096, 0.16);
            if (j === 7) f.rock(brass, c[0], c[1], c[2] + d * 0.07, 0.111, 0.096, 0.077);
          }
        }
        f.beam(tar, base, broken ? paint(d, t, 0.841) : peak, 0.133, 0.211);
        if (!broken) {
          const p = paint(d, t, 1),
            q = paint(d, t1, 1);
          f.beam(oak, p, q, 0.162, 0.27);
          f.rock(trim, ...peak, 0.14, 0.116, 0.17);
        }
        if (d < 0 && i % 2 === 0) {
          f.beam(oak, paint(1, t, 0.911), paint(-1, t, 0.911), 0.24, 0.216);
        }
      }
      f.beam(tar, paint(d, 1, 0.38), [-0.734, 0.994, -17.314], 0.27, 0.34);
      f.beam(brass, paint(d, 0, 1.08), [-15.97, 2.916, -12.44], 0.174);
    }
    // Stern gallery. Some of the copper lattice remains in the glazing.
    for (let i = 0; i < 5; i++) {
      const x = -15.74 + 0.567 * i,
        z = -11.87 + 0.043 * i,
        y = 2.037 - 0.043 * i;
      f.box(oak, x, y, z, 0.576, 1.713, 1.682, 0, -0.077, -0.062);
      f.box(iron, x, y + 0.19, z + 0.85, 0.519, 0.718, 0.073);
      f.box(
        i === 1 || i === 4 ? lit(0xffb56d) : alloy(0x405263),
        x,
        y + 0.19,
        z + 0.903,
        0.401,
        0.501,
        0.043
      );
      f.box(brass, x, y + 0.19, z + 0.933, 0.037, 0.523, 0.047);
      f.box(brass, x, y + 0.22, z + 0.933, 0.459, 0.035, 0.047);
      f.box(tar, x, y + 0.93, z, 0.587, 0.256, 2.012, 0.051, -0.071, -0.061);
      f.box(brass, x, y + 0.824, z + 0.992, 0.596, 0.087, 0.117);
    }
    const heel = [-10.94, -2.2, -13.71],
      top = [-13.36, 8.98, -14.64];
    const stick = (t, r) => [...heel.map((x, i) => lerp(x, top[i], t)), r];
    f.sweep(tar, [stick(0, 0.284), stick(0.76, 0.189), stick(1, 0.127)], 9);
    for (const h of [0.237, 0.371, 0.593, 0.739, 0.763, 0.932]) {
      f.sweep(brass, [stick(h, 0.306 - h * 0.135), stick(h + 0.012, 0.306 - h * 0.135)], 8);
    }
    const yard = [
      [-16.614, 7.977, -13.79],
      [-8.867, 4.943, -14.571],
    ];
    f.beam(oak, ...yard, 0.213, 0.213, true);
    const rail = [-7.471, 0.734, -13.121];
    cable(f, top, rail, 0.481, 0.037);
    cable(f, top, [-15.57, 2.944, -10.866], 0.479, 0.027);
    cable(f, top, [-2.79, 0.12, -16.118], 1.081, 0.026);
    for (const end of yard) cable(f, top, end, 0.14);
    cable(f, yard[0], [-14.53, 2.98, -11.921], 0.318);
    cable(f, yard[1], rail, 0.543, 0.034, rope);
    for (let i = 0; i < 6; i++) {
      const p = paint(1, 0.288 + i * 0.029, 1.028);
      cable(f, stick(0.749, 0), p, 0.247, 0.017);
    }
    // A torn square of rain-dark canvas hangs below the tilted yard.
    let last;
    for (let i = 0; i < 17; i++) {
      const t = i / 16;
      const [x, y, z] = yard[0].map((v, j) => lerp(v, yard[1][j], t));
      const row = [
        [x, y - 0.04, z],
        [x + 0.24, y - 0.83 + 0.12 * sin(i), z - 0.37],
        [x + 0.613, y - 1.08 - (i < 6 ? 1.93 : 0.76) * rng(), z + 0.153 * sin(i)],
      ];
      if (i) {
        const mat = i % 4 ? tile(0, 0xb1a48d) : tile(0, 0x804238);
        f.face(mat, [last[0], last[1], row[1], row[0]], undefined, [0.59, 1, 0.81, 0.59]);
        if (rng() > 0.23) f.face(mat, [last[1], last[2], row[2], row[1]]);
      }
      last = row;
    }
    f.beam(tar, [-2.616, -1.931, -16.762], [-6.572, 4.748, -16.119], 0.28, 0.276, true);
    for (let i = 0; i < 5; i++) {
      f.beam(
        oak,
        [-6.391, 4.407, -16.116],
        [-6.5 - rng() * 0.554, 4.711 + rng() * 0.572, -16.15 + rng() * 0.2],
        0.069
      );
    }
    cable(f, [-6.38, 4.397, -16.04], [-0.734, 0.994, -17.314], 0.882, 0.037, rope);
    return paint;
  }
  function skeleton(f, rng, deck) {
    // The vertebral column bends along the stranded boat. Each rib sweeps
    // from the same vertebra and falls outboard to its own broken end.
    function spine(t, z = 0, dy = 0) {
      return [-10.792 + t * 7.874, 1.693 + 1.31 * sin(pi * (0.12 + t * 0.711)) + dy, -13.71 - t * 2.09 + z];
    }
    for (let j = 0; j < 14; j++) {
      const t = j / 13,
        p = spine(t);
      f.rock(j % 3 ? ivory : tooth, ...p, 0.958, 0.739, 0.791, 0.31, 0.217, 0.074);
      f.sweep(
        ivory,
        [
          [...p, 0.191],
          [...spine(t - 0.015, 0, 0.409), 0.119],
          [...spine(t - 0.035, 0, 0.612 + 0.253 * rng()), 0.042],
        ],
        6
      );
      for (const d of sides) {
        const span = (0.887 + 1.074 * sin(0.203 + t * pi * 0.819)) * d;
        const length = 1.067 + sin(t * pi) + rng() * 0.754;
        const rib = [
          [...spine(t, 0.147 * d, 0), 0.18],
          [...spine(t - 0.022, span * 0.626, -0.094), 0.157],
          [...spine(t - 0.044, span, -0.271 * length), 0.137],
          [...spine(t - 0.069, span * 1.071, -0.6 * length), 0.109],
        ];
        if (rng() > 0.183) {
          rib.push([...spine(t - 0.081, span * 0.831, -0.887 * length), 0.083]);
          rib.push([...spine(t - 0.074, span * 0.51, -length), 0.037]);
        }
        f.sweep(j % 4 ? ivory : tooth, rib, 7);
      }
    }
    for (const t of [0.139, 0.411, 0.723, 0.938]) {
      // The whalers secured the catch to a pair of canted cradles.
      const k = 0.347 + t * 0.531;
      const a = deck(-1, k, 1.09),
        b = deck(1, k, 1.09);
      const v = spine(t, 0, -0.141);
      f.beam(grey, a, b, 0.218, 0.239);
      for (const end of [a, b]) f.beam(tar, end, v, 0.171, 0.151);
      for (const side of sides) {
        const u = 1.963 * side;
        const end = side === 1 ? b : a;
        f.sweep(
          rope,
          [
            [...end, 0.041],
            [...spine(t - 0.03, u, -0.72), 0.039],
            [...spine(t, u * 0.66, 0.064), 0.039],
            [...spine(t, 0, 0.281), 0.041],
          ],
          5
        );
      }
    }
    // A broad braincase, eye sockets, the long divided rostrum and
    // separated lower jaws. Harpoon cuts interrupt the baleen plates.
    f.rock(ivory, -2.489, 2.09, -15.79, 2.347, 1.92, 2.474, 0.13, 0.022, -0.21);
    f.rock(tooth, -1.687, 2.087, -15.87, 2.001, 1.22, 1.934, 0.012, 0.074, -0.119);
    for (const d of sides) {
      const z = -15.843 + d * 0.97;
      const brow = [
        [-3.26, 2.294, z - d * 0.26, 0.28],
        [-2.771, 2.56, z, 0.23],
        [-1.841, 2.434, z + d * 0.083, 0.189],
        [-1.42, 2.072, z + d * 0.11, 0.131],
      ];
      f.sweep(tooth, brow, 9);
      f.rock(0x322c27, -2.034, 2.084, z + d * 0.066, 0.72, 0.45, 0.327, 0, 0, -0.154);
      f.sweep(
        ivory,
        [
          [-2.42, 1.94, z + d * 0.082, 0.13],
          [-1.944, 1.78, z + d * 0.08, 0.096],
          [-1.52, 2.011, z, 0.119],
          [-1.271, 2.056, z, 0.174],
        ],
        7
      );
      f.sweep(
        tooth,
        [
          [-2.36, 2.331, z - 0.41 * d, 0.41],
          [-1.33, 2.164, z - 0.27 * d, 0.344],
          [-0.52, 1.827, z - 0.48 * d, 0.233],
          [0.615, 1.369, z - 0.784 * d, 0.143],
          [1.851, 0.878, z - 0.959 * d, 0.086],
        ],
        9
      );
      f.sweep(
        ivory,
        [
          [-2.742, 1.849, z - 0.21 * d, 0.298],
          [-1.943, 1.072, z - 0.121 * d, 0.283],
          [-1.12, 0.756, z + 0.112 * d, 0.206],
          [0.271, 0.457, z, 0.184],
          [1.718, 0.536, z - 0.867 * d, 0.091],
        ],
        8
      );
      for (let i = 0; i < 12; i++) {
        if (i === 3 || i === 7) continue;
        f.beam(
          ivory,
          [-1.149 + i * 0.186, 1.992 - i * 0.081, z + d * (-0.267 - 0.047 * i)],
          [-1.112 + i * 0.185, 1.491 - i * 0.073 + 0.253 * rng(), z + d * (-0.267 - 0.047 * i)],
          0.048,
          0.053
        );
      }
    }
  }
  const poles = [
    [-10.941, -7.642, 4.16],
    [4.487, -10.968, 3.011],
    [10.52, -6.663, 4.23],
  ];
  function lantern(f, x, y, z) {
    const fire = lit(0xffda94);
    f.turn(
      iron,
      x,
      y,
      z,
      [
        [-0.549, 0.031],
        [-0.284, 0.223],
        [-0.222, 0.204],
      ],
      1,
      7
    );
    f.turn(
      brass,
      x,
      y,
      z,
      [
        [0.189, 0.316],
        [0.297, 0.213],
        [0.478, 0.063],
      ],
      1,
      7
    );
    f.rod(fire, x, y, z, 0.366, 0.463, 0.366);
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7;
      f.box(iron, x + 0.194 * sin(a), y, z + 0.194 * cos(a), 0.039, 0.532, 0.042);
    }
    f.hoop(trim, x, y - 0.224, z, 0.218, 0.022, pi / 2, 0, 0, 10);
    f.glow(x, y, z, 0xff922f, 2.612, 0.53);
  }
  function lookouts(f, rng) {
    for (const [i, [x, z, y]] of poles.entries()) {
      const d = i === 0 ? 1 : -1;
      column(f, rng, x, z, 0.122, 0.79, 0.716);
      f.turn(
        iron,
        x,
        0,
        z,
        [
          [-0.373, 0.361],
          [0.24, 0.341],
          [0.411, 0.163],
          [0.764, 0.145],
        ],
        1,
        8
      );
      f.turn(
        oak,
        x,
        0,
        z,
        [
          [0.46, 0.134],
          [y - 0.141, 0.089],
          [y + 0.127, 0.072],
        ],
        1,
        9
      );
      f.rod(trim, x, y + 0.103, z, 0.213, 0.13, 0.211);
      f.tip(brass, x, y + 0.384, z, 0.269, 0.531, 0.247);
      for (const h of [0.226, 0.529, 0.746, y - 1.297, y - 0.713, y - 0.071]) {
        const r = h < 0.4 ? 0.777 : h < 1 ? 0.352 : 0.248;
        f.rod(brass, x, h, z, r, 0.069, r);
      }
      for (const j of sides) {
        f.beam(tar, [x, 1.364, z], [x + 0.584 * j, 0.013, z - 0.276], 0.143, 0.134);
        f.box(iron, x + 0.537 * j, 0.094, z - 0.268, 0.211, 0.174, 0.218);
      }
      if (i !== 1) {
        const lamp = [x + 0.807 * d, 1.663, z + 0.236];
        f.beam(tar, [x - 0.166 * d, 2.512, z], [x + 0.971 * d, 2.512, z + 0.293], 0.162, 0.144);
        f.beam(brass, [x, 1.868, z], [x + 0.577 * d, 2.479, z + 0.163], 0.071, 0.071);
        f.beam(iron, [lamp[0], 2.542, lamp[2]], lamp, 0.052);
        lantern(f, ...lamp);
      }
    }
  }
  function pennantSheet() {
    // Embroidered with the three hunting marks, then salt-weathered.
    const map = Art.texture(768, (c) => {
      const rng = random(731066),
        crest = document.createElement("canvas");
      crest.width = crest.height = 256;
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(0, i * 256);
        c.fillStyle = ["#b34627", "#2084a2", "#834779"][i];
        c.fillRect(0, 0, 768, 256);
        c.fillStyle = "#daac63";
        c.fillRect(0, 12, 768, 5);
        c.fillRect(0, 233, 768, 5);
        c.fillRect(14, 0, 9, 256);
        c.fillRect(39, 0, 4, 256);
        for (let n = 0; n < 4; n++) {
          c.strokeStyle = "#e2af6e";
          c.lineWidth = n % 2 ? 2.8 : 6.1;
          const p = new Path2D("M-56 -89 L59 0 L-56 88");
          c.save();
          c.translate(472 + 54 * n, 126);
          c.stroke(p);
          c.restore();
        }
        FrostFlagstaffArt.seal(crest, i + 3);
        c.drawImage(crest, 91, 40, 273, 176);
        c.fillStyle = "#3d30263a";
        for (let v = 0; v < 256; v += 4) c.fillRect(0, v, 768, 1);
        for (let n = 0; n < 342; n++) {
          c.fillStyle = n % 2 ? "#18121138" : "#fbf2d71a";
          c.fillRect(rng() * 766, rng() * 251, 6 + 67 * rng(), 1 + rng() * 6);
        }
        c.fillStyle = "#2e1e13";
        c.globalCompositeOperation = "destination-out";
        for (let n = 0; n < 81; n++) {
          const x = 336 + rng() * 422,
            y = 24 + 195 * rng();
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + rng() * 87, y - 1 - rng() * 6);
          c.lineTo(x + 11, y + 2);
          c.fill();
        }
        c.restore();
      }
    });
    map.anisotropy = 4;
    return map;
  }
  // Every hoist is pinned. Gusts travel outwards along the free selvedge.
  function pennants(u) {
    const g = new T.BufferGeometry(),
      p = [],
      uv = [],
      marks = [],
      idx = [];
    const columns = 28,
      rows = 18,
      rng = random(642);
    for (const [i, [x, z, y]] of poles.entries()) {
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const tail = 0.672 + 0.261 * abs(2 * v - 1) + 0.121 * rng() - (j % 5 === 0 ? 0.179 : 0);
        for (let k = 0; k <= columns; k++) {
          const s = k / columns,
            a = s < 0.44 ? s : lerp(0.44, Math.min(1, tail), (s - 0.44) / 0.56);
          const n = p.length / 3;
          p.push(x + 0.099 + a * 2.71, y - 1.37 * v, z - 0.926 * a);
          uv.push(a, v);
          marks.push(i);
          if (j && k) {
            idx.push(n - columns - 2, n - 1, n, n - columns - 2, n, n - columns - 1);
          }
        }
      }
    }
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("badge", new T.Float32BufferAttribute(marks, 1));
    g.setIndex(idx);
    const cloth = pennantSheet();
    const mat = new T.ShaderMaterial({
      uniforms: { ...u, cloth: { value: cloth } },
      side: T.DoubleSide,
      vertexShader: `
        uniform float clock,storm;
        attribute float badge;
        varying vec2 stitch;
        varying vec3 fold;
        varying float gust;
        void main(){
          float v=uv.y,s=uv.x;
          float time=clock*3.77+badge*2.349;
          float angle=s*7.447+v*.689-time;
          float ripple=sin(s*19.971+.623*v-time*2.171);
          gust=sin(angle+.512*sin(time*.718));
          float stretch=s*s*(.196+.061*storm);
          vec3 p=position;
          p.x+=stretch*(.42*gust-.521+.41*storm);
          p.y+=s*(.099*gust+.043*ripple)+stretch*(.764*storm-.979);
          p.z+=s*((.243+.132*storm)*gust+.113*ripple+.07*sin(v*8.+angle));
          fold=p;
          stitch=vec2(s,1.-(badge+.016+.968*v)/3.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader: `
        uniform sampler2D cloth;
        uniform vec3 air;
        varying vec2 stitch;
        varying vec3 fold;
        varying float gust;
        void main(){
          vec4 field=texture2D(cloth,stitch);
          if(field.a<.48 || length(cameraPosition-fold)<2.38)discard;
          vec3 normal=normalize(cross(dFdx(fold),dFdy(fold)));
          float light=abs(dot(normal,normalize(vec3(-.811,.391,.859))));
          vec3 tint=field.rgb*(.497+.118*gust+.726*light);
          gl_FragColor=vec4(mix(tint,air,.086),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    mat.addEventListener("dispose", () => cloth.dispose());
    const mesh = new T.Mesh(g, mat);
    mesh.name = "Three storm-worn pennants";
    mesh.userData.ownShutter = true;
    return mesh;
  }
  // Alternating link planes follow the tangent of the catenary, so the
  // chain hangs from the ring to the windlass rather than through its stock.
  function chain(f, a, b, links, sag) {
    function point(t) {
      return new T.Vector3(
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t) - sag * sin(pi * t),
        lerp(a[2], b[2], t)
      );
    }
    const up = new T.Vector3(0, 1, 0);
    for (let j = 0; j < links; j++) {
      const start = point(j / links),
        end = point((j + 1) / links);
      const axis = end.clone().sub(start),
        center = start.clone().lerp(end, 0.5);
      const r = axis.length() * 0.5 + 0.073;
      axis.normalize();
      const across = axis.clone().cross(up).normalize();
      if (j % 2 === 0) across.cross(axis).normalize();
      const loop = [];
      for (let k = 0; k <= 10; k++) {
        const t = (tau * k) / 10;
        const p = center
          .clone()
          .addScaledVector(axis, r * sin(t))
          .addScaledVector(across, 0.103 * cos(t));
        loop.push([p.x, p.y, p.z, 0.032]);
      }
      f.sweep(j % 7 === 0 ? brass : iron, loop, 4);
    }
  }
  function mooring(f, rng) {
    const bronze = alloy(0x946349),
      salt = alloy(0x759398);
    const x = 11.945,
      z = -12.893;
    // A grounded bower anchor with a broken stock. The tide has wedged
    // one fluke under the rock and lifted the other clear of the sea.
    for (let i = 0; i < 16; i++) {
      const b = (i * tau) / 16;
      column(
        f,
        rng,
        x + 2.31 * sin(b),
        z + 1.72 * cos(b),
        -0.38 + 0.319 * sin(b),
        0.77 + rng() * 0.48,
        0.91,
        0.057
      );
    }
    column(f, rng, x, z, 0.176, 2.213, 1.695, 0.047);
    const point = (dx, dy, dz = 0) => [
      x + dx * 0.927 - dy * 0.373,
      0.414 + dy * 0.927 + dx * 0.373,
      z + dz + 0.056 * dx,
    ];
    const shaft = (u, v, r) => [...point(u, v), r];
    f.sweep(
      iron,
      [shaft(0, -0.31, 0.28), shaft(0, 0.29, 0.362), shaft(0, 3.78, 0.219), shaft(0, 4.527, 0.171)],
      8
    );
    f.sweep(bronze, [shaft(0, 3.516, 0.332), shaft(0, 4.061, 0.289)], 7);
    f.beam(grey, point(-1.879, 3.83), point(2.04, 3.83), 0.281, 0.419);
    f.beam(brass, point(-1.853, 3.91, 0.211), point(2.037, 3.91, 0.211), 0.062);
    f.beam(salt, point(0, 0.53, 0.346), point(0, 3.624, 0.215), 0.061);
    for (const d of sides) {
      f.sweep(
        iron,
        [
          shaft(0, 0, 0.33),
          shaft(d * 0.853, 0.26, 0.278),
          shaft(d * 1.38, 0.69, 0.212),
          shaft(d * 1.799, 1.465, 0.158),
        ],
        7
      );
      f.sweep(bronze, [shaft(d * 0.87, 0.277, 0.281), shaft(d * 1.033, 0.41, 0.292)], 7);
      for (const e of sides) {
        const a = point(d * 1.181, 1.484),
          b = point(d * 2.217, 1.118),
          c = point(d * 1.935, 2.197),
          p = point(d * 1.748, 1.438, e * 0.232);
        f.face(iron, [a, b, p]);
        f.face(salt, [b, c, p]);
        f.face(bronze, [c, a, p]);
      }
      for (const u of [0.366, 1.699]) {
        f.beam(iron, point(d * u, 3.633), point(d * u, 4.008), 0.218, 0.457);
      }
    }
    f.hoop(iron, ...point(0, 4.872), 0.457, 0.119, 0.121, 0.131, 0.11, 14);
    f.hoop(brass, ...point(0, 4.871, 0.048), 0.417, 0.062, 0.121, 0.131, 0.11, 14);
    f.rock(trim, ...point(0, 3.81, 0.314), 0.25, 0.261, 0.141);
    column(f, rng, x - 0.78, z + 0.939, 0.481, 0.84, 0.878, 0.024);
    for (const side of sides) {
      for (let i = 0; i < 6; i++) {
        const u = (0.621 + i * 0.172) * side,
          p = point(u, 3.744, 0.219);
        f.rock(i % 2 ? brass : trim, ...p, 0.071, 0.072, 0.031);
      }
    }
    for (let i = 0; i < 53; i++) {
      const u = 0.727 * sin(2.127 * i),
        k = 0.069 + 0.091 * rng();
      f.rock(i % 4 ? ivory : 0x739b92, ...point(u, 0.146 + 0.114 * sin(i), 0.269), k, k * 0.842, k);
    }
    const base = [15.16, -0.067, -8.33];
    column(f, rng, base[0], base[2], 0.016, 1.693, 1.42);
    f.turn(
      tar,
      ...base,
      [
        [-0.119, 0.683],
        [0.184, 0.616],
        [0.39, 0.349],
        [1.033, 0.436],
        [1.188, 0.651],
        [1.54, 0.57],
        [1.54, 0],
      ],
      1,
      12
    );
    for (const y of [0.212, 0.316, 0.42, 0.524, 0.61, 0.7]) {
      f.hoop(y < 0.56 ? wet : rope, base[0], y, base[2], 0.421, 0.071, pi / 2, 0, 0, 10);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      f.box(oak, base[0] + 0.83 * sin(a), 1.26, base[2] + 0.83 * cos(a), 0.112, 0.119, 1.283, 0, a);
    }
    chain(f, point(0.313, 4.684), [base[0], 0.854, base[2] + 0.381], 29, 1.563);
  }
  function derrick(f, rng) {
    // Reverse view. A leaning salvage boom and snapped pier frame the
    // low sky, far enough south to leave the entire lip in projection.
    const x = -2.891,
      z = 18.578;
    column(f, rng, x, z, -0.461, 2.77, 1.71);
    for (let i = -4; i <= 8; i++) {
      if (i === 4 || i === 5) continue;
      f.box(
        i % 3 ? tar : oak,
        x + i * 0.52,
        -0.313 + 0.041 * rng(),
        z,
        0.487,
        0.241,
        2.341 + rng() * 0.573,
        rng() * 0.133,
        0,
        0.026
      );
    }
    const end = [x + 6.671, 4.086, z - 1.74];
    const top = [x - 1.272, 4.63, z];
    f.beam(tar, [x - 0.71, -1.49, z], top, 0.412, 0.337);
    for (const d of sides) {
      const edge = z + d * 1.286;
      f.beam(tar, [x - 2.14, -0.613, edge], [x + 4.76, -0.617, edge], 0.244, 0.287);
      for (let i = 0; i < 3; i++) {
        const ox = x - 1.93 + i * 2.93;
        f.beam(oak, [ox + d * 0.277, -2.94, edge], [ox, 0.663, edge], 0.324, 0.337);
        f.rod(brass, ox, 0.487, edge, 0.431, 0.089, 0.431);
      }
      f.beam(oak, [x - 0.09, -0.45, edge], [x - 1.09, 2.743, z], 0.164, 0.127);
    }
    f.beam(oak, [x - 1.67, 0.664, z], end, 0.314, 0.232);
    f.beam(tar, [x - 1.057, 3.74, z], [x + 2.784, 2.501, z - 0.94], 0.213);
    cable(f, top, end, 0.521, 0.043, rope);
    cable(f, top, [x - 3.411, -2.25, z], 0.93);
    const axle = [x - 0.954, 1.789, z - 0.464];
    f.hoop(oak, ...axle, 0.911, 0.149, 0, 0, 0, 14);
    f.hoop(brass, ...axle, 0.897, 0.033, 0, 0, 0, 14);
    for (let i = 0; i < 6; i++) {
      f.box(grey, ...axle, 1.964, 0.072, 0.064, 0, 0, (i * pi) / 6);
    }
    f.rod(brass, ...axle, 0.454, 0.871, 0.456, pi / 2);
    f.rod(iron, ...end, 0.613, 0.541, 0.613, pi / 2);
    for (const d of sides) {
      f.hoop(brass, end[0], end[1], end[2] + d * 0.281, 0.241, 0.043, 0, 0, 0, 10);
      f.rod(tar, end[0], end[1], end[2] + d * 0.294, 0.376, 0.044, 0.376, pi / 2);
      f.rod(trim, end[0], end[1], end[2] + d * 0.336, 0.129, 0.101, 0.129, pi / 2);
      f.rod(iron, axle[0], axle[1], axle[2] + d * 0.469, 0.293, 0.146, 0.293, pi / 2);
    }
    f.beam(rope, end, [end[0], 1.591, end[2]], 0.061);
    lantern(f, end[0], 1.296, end[2]);
    cable(f, [x + 3.978, 0.483, z - 1.286], [8.192, -1.933, 18.612], 0.943, 0.031);
  }
  function coast(root, live, u) {
    const shore = new Form(),
      distant = new Form(),
      rng = random(931114);
    ledge(shore, rng);
    stacks(distant, rng);
    const wreck = new Form();
    const deck = whaler(wreck, rng);
    skeleton(wreck, rng, deck);
    lookouts(shore, rng);
    mooring(wreck, rng);
    derrick(wreck, rng);
    live.add(pennants(u));
    const hull = wreck.bake();
    hull.name = "The stranded whaler";
    root.add(hull);
    const far = distant.bake();
    far.traverse(fixed);
    far.name = "Pinnacles at low tide";
    root.add(shore.bake(), far);
  }

  function scene(g) {
    const root = new T.Group(),
      live = new T.Group();
    const u = channels();
    u.storm.value = g.gale.phase / 2;
    root.name = "沉帆海岬";
    live.name = "Headland weather";
    const ground = table(u);
    const sea = tide(u),
      mist = banks(u, false),
      spray = banks(u, true);
    const paving = Art.paving.attach(ground);
    const rain = paving.rain();
    rain.name = "Rain over the dial";
    ground.userData.excludeFromMirror = [sea, mist, spray, rain];
    live.add(rain, spray);
    root.add(ground, sea, mist, live);
    coast(root, live, u);
    Object.assign(root.userData, { paving, seaTime: u.clock, firepots: [], live, u, rain });
    return root;
  }
  function light(view, add) {
    view.planSignature = "headland";
    const { scene, sky, rim, sun, headland } = view;
    const { live, u } = headland.userData;
    // Only masonry and the low tide belong in the software backdrop.
    if (view.software) scene.add(live);
    scene.fog.color.copy(u.air.value);
    scene.background.copy(scene.fog.color);
    sky.color.set(0xbedbf2);
    sky.groundColor.set(0x52646c);
    sky.intensity = 1.342;
    sun.color.set(0xffdbad);
    sun.position.set(-7.6, 14.4, 3.41);
    sun.intensity = 1.87;
    rim.color.set(0xffb273);
    rim.position.set(3.934, 2.77, -14);
    rim.intensity = 2.2;
    for (const d of sides) add(d * 9.75, 2.17, -6.19, 0xff984b, 39, 7.98);
  }
  function backdrop(g) {
    const sky = Art.fjord(morning);
    const pigments = [
      "zenith",
      "midair",
      "horizon",
      "light",
      "under",
      "fringe",
      "shade",
      "glacier",
      "fogColor",
    ];
    const colors = pigments.map((key) => sky.userData.air[key].value);
    const dark = squall.map((n) => new T.Color(n));
    const dawn = morning.map((n) => new T.Color(n));
    const update = sky.userData.advance,
      gale = g.gale;
    let last = 0,
      storm = gale.phase / 2;
    sky.userData.advance = (t) => {
      update(t, 0);
      sky.userData.sun.fromArray(bearing).normalize();
      storm = lerp(storm, gale.phase / 2, t > last ? Math.min(1, (t - last) * 1.41) : t ? 0 : 1);
      last = t;
      for (let i = 0; i < colors.length; i++) colors[i].lerpColors(dawn[i], dark[i], storm);
    };
    sky.userData.advance(0);
    return sky;
  }
  const clearAir = new T.Color(morning[8]),
    darkAir = new T.Color(squall[8]);
  const amber = new T.Color(0xffb273),
    pearl = new T.Color(0x98d6ff);
  function step(view, dt) {
    const { u, rain } = view.headland.userData;
    const phase = view.game.gale.phase / 2;
    const t = view.feedback ? view.t : 0;
    u.clock.value = t;
    u.storm.value = lerp(u.storm.value, phase, view.feedback ? Math.min(1, dt * 1.41) : 1);
    const storm = u.storm.value;
    u.air.value.lerpColors(clearAir, darkAir, storm);
    view.scene.fog.color.copy(u.air.value);
    view.sky.intensity = 1.342 - 0.196 * storm;
    view.sun.intensity = 1.87 - 0.329 * storm;
    view.rim.color.lerpColors(amber, pearl, storm);
    rain.userData.advance(t, storm > 0.12 ? view.feedback : 0, view.quality);
  }
  return { scene, light, backdrop, step };
})();
