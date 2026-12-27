"use strict";
// Nine courtyards on the drowned road. Build the broken fabric from the
// actual path graph. No collision approximations or painted backboards.
Art.ruins = (() => {
  const { T, Form, pi, tau, random, lit, tile } = Art;
  const { sin, cos, abs, min, max, hypot, floor, atan2, sqrt, exp } = Math;
  const { half, link, span } = FrostTrail;
  const sides = [-1, 1];
  const cut = 2 * half - 1.33;
  const bevel = half - 1.33;
  const landing = span / 2 - half;
  const steps = [3, 1, -3, -1];
  const weather = new WeakMap();
  const flues = new WeakMap();
  const choose = (arr, r) => arr[floor(r() * arr.length)];
  const clamp = (x) => max(0, min(1, x));
  function clock(t) {
    if (!weather.has(t)) weather.set(t, { value: 0 });
    return weather.get(t);
  }
  // A pier only a few blocks across should carry the same ten courses
  // as its wall. Keep mortar joints square even on a high narrow return.
  // Alter the source UVs so the moving software camera sees it too.
  class Stonework extends Form {
    mesh(g, paint, x, y, z, w = 1, h = 1, d = 1, ...turn) {
      super.mesh(g, paint, x, y, z, w, h, d, ...turn);
      if (g.type !== "BoxGeometry" || paint.material?.name !== "ashlar") return;
      const vent = paint.cell === 2;
      if (!vent && paint.cell !== 0) return;
      const { normal, uv } = g.attributes;
      const out = this.parts.get(paint.material).uv;
      const offset = out.length - uv.count * 2;
      const pitch = max(3.923, w, h, d);
      const seat = 0.5 + 0.391 * sin(x * 5.19 + y * 11.74 + z * 0.919);
      const bed = 0.5 + 0.433 * cos(z * 4.83 + y * 3.13 - x * 2.34);
      for (let i = 0; i < uv.count; i++) {
        const width = abs(normal.getX(i)) > 0.5 ? d : w;
        const height = abs(normal.getY(i)) > 0.5 ? d : h;
        let u = uv.getX(i),
          v = uv.getY(i);
        if (vent) {
          // Sample one complete lancet on long thin flue housings.
          if (height > 2.13 * width) u = 0.5 + (u - 0.5) * 0.317;
        } else {
          u = seat + ((u - seat) * width) / pitch;
          v = bed + ((v - bed) * height) / pitch;
        }
        out[offset + i * 2] = this.u0 + this.su * u;
        out[offset + i * 2 + 1] = this.v0 + this.sv * v;
      }
    }
  }
  // Local x runs along a wall, local z runs out into the gulf. Use a
  // single frame for the back, reveal and projecting stonework.
  function bay(x, z, a = 0) {
    const c = cos(a),
      s = sin(a);
    const p = (u, y, v = 0, r) =>
      r === undefined
        ? [x + u * c + s * v, y, z + v * c - s * u]
        : [x + u * c + s * v, y, z + v * c - s * u, r];
    p.a = a;
    p.offset = (u, v, b = 0) => bay(x + u * c + s * v, z + v * c - s * u, a + b);
    return p;
  }
  const pigments = [
    // Ambient sky, reflected light, pale key, counterlight and mist.
    [0xbaccc5, 0x675049, 0xf0dfc6, 0x9cc7d2, 0x344343],
    [0xbeb5c5, 0x804936, 0xe9daed, 0xff934f, 0x4f3533],
    [0xb7c7df, 0x6b5e75, 0xc4dcff, 0xffcb99, 0x454d66],
  ];
  function light(view, point) {
    const { scene, sun, rim, sky } = view;
    const { region: n, night } = view.game.trail;
    const [air, soil, beam, reverse, fog] = pigments[n];
    scene.fog.color.set(fog);
    if (!night) scene.fog.color.multiplyScalar(1.34);
    scene.background.copy(scene.fog.color);
    sky.color.set(air);
    sky.groundColor.set(soil);
    sky.intensity = night ? 0.773 : 0.984;
    sun.color.set(beam);
    sun.position.set(-25, 31, 14);
    sun.intensity = night ? [1.53, 1.27, 1.45][n] : 1.73;
    sun.shadow.normalBias = 0.039;
    sun.shadow.bias = -0.00016;
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, far: 95 });
    sun.shadow.camera.updateProjectionMatrix();
    rim.color.set(reverse);
    rim.position.set(11, 6, -19);
    rim.intensity = [1.87, 2.31, 1.61][n];
    // Fixed sconces at the two jambs of the sealed court. The rest of
    // the heat is baked into the stone and the lamp's own spill.
    for (const s of sides)
      point(s * 4.88, 1.79, -span - half - 0.368, [0xff9744, 0xff681e, 0xff8b3f][n], 16.8, 5.83);
  }
  function painted(sheet, kind, t) {
    const stone = kind === "flags";
    const metal = kind === "iron";
    const m = new T.MeshPhongMaterial({
      vertexColors: true,
      map: Art.maps[sheet],
      side: T.DoubleSide,
      shininess: metal ? 31 : stone ? 19 : 11,
      specular: metal ? 0x62554b : stone ? 0x1b2023 : 0x111215,
    });
    m.name = kind;
    if (!Art.software && Art.detail !== "fast") {
      m.bumpMap = m.map;
      m.bumpScale = metal ? 0.029 : stone ? 0.057 : 0.041;
    }
    if (stone) {
      const region = t.region;
      m.customProgramCacheKey = () => "drowned-road/" + region;
      m.onBeforeCompile = (shader) => {
        shader.uniforms.ore = { value: Art.maps[11] };
        shader.uniforms.tideClock = clock(t);
        shader.vertexShader =
          "varying vec3 roadVertex;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nroadVertex=(modelMatrix*vec4(position,1.)).xyz;",
          );
        shader.fragmentShader =
          `
          uniform sampler2D ore;
          uniform float tideClock;
          varying vec3 roadVertex;
          #define SHORE ${region}
          ` +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          // An unbroken stain across independent ledges. Even the fast
          // profile retains rain pools, furnace grates and wind-packed ice.
          vec2 st=roadVertex.xz;
          vec2 etched=abs(fract(mat2(.124,.066,-.066,.124)*st+.279)*2.-1.);
          vec3 salt=texture2D(ore,vec2(.674,.512)+etched*vec2(.318,.475)).rgb;
          float streak=.158*sin(st.x*1.513+st.y*.94)+.224*cos(st.y*1.21-st.x*.533);
          float acid=clamp(1.924*salt.g-.478*salt.r,0.,1.);
          float grain=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float plane=smoothstep(.015,.067,grain);
          float tarnish=acid+streak;
          // Blown debris builds up against the coping. Wear breaks the
          // band short of a threshold, leaving its brass markers clean.
          vec2 cell=abs(mod(st+8.,16.)-8.);
          float extent=min(6.28-max(cell.x,cell.y),.7071*(11.23-cell.x-cell.y));
          float corner=smoothstep(1.911,3.533,min(cell.x,cell.y));
          float lip=(1.-smoothstep(.031,1.734,extent-streak))*(.277+.723*corner);
          float paving=step(vMapUv.x,.499)*step(.501,vMapUv.y);
          float cranny=paving*lip*(.68+.32*plane);
          #if SHORE == 0
            float slick=smoothstep(.229,.657,tarnish-.656*grain);
            vec3 look=isOrthographic ? vec3(0.,0.,1.)*mat3(viewMatrix) : normalize(cameraPosition-roadVertex);
            float gleam=pow(max(0.,1.-abs(look.y)),3.);
            float gust=.58+.27*cos(st.x*2.82+3.71*salt.r+1.3*st.y)+.15*sin(st.y*20.+st.x*.67+4.*salt.g+tideClock*.51);
            outgoingLight*=1.+.26*acid-.266*slick;
            outgoingLight+=vec3(.144,.207,.203)*slick*gust*(.246+1.161*gleam)*(.34+.66*plane);
            vec2 cobble=mat2(.791,1.837,-1.837,.791)*st;
            vec2 basin=floor(cobble);
            vec3 seed=fract(basin.xyx*vec3(.1031,.103,.0973));
            seed+=dot(seed,seed.yzx+33.33);
            vec2 shift=fract((seed.xx+seed.yz)*seed.zy);
            vec2 strike=fract(cobble)-(.286+.428*shift);
            float phase=fract(shift.x+tideClock*(.687+.742*shift.y));
            float drop=length(strike);
            float splash=1.-smoothstep(.007,.061,abs(drop-(.041+.246*phase)));
            float nearPool=1.-smoothstep(.041,.129,length(fwidth(cobble)));
            outgoingLight+=vec3(.047,.071,.084)*(splash*(1.-phase)*slick*nearPool);
            float moss=smoothstep(.317,.733,acid+cranny*(.27+.388*tarnish));
            vec3 velvet=outgoingLight*vec3(.631,.923,.236)+acid*vec3(.052,.079,.009)*(.352+.648*plane);
            outgoingLight=mix(outgoingLight,velvet,moss*(.23+.77*cranny));
          #elif SHORE == 1
            float burnt=smoothstep(.38,.97,tarnish+.023+.271*lip);
            outgoingLight*=mix(vec3(1.27,1.064,.907),vec3(.762,.681,.663),burnt);
            float scale=cranny*smoothstep(.177,.586,acid);
            outgoingLight+=vec3(.16,.039,.005)*scale*scale;
            float vent=step(vMapUv.x,.499)*step(vMapUv.y,.499);
            float heat=(.837+.163*sin(st.x*1.718+1.72*tideClock))*acid;
            outgoingLight+=vec3(.61,.073,.005)*heat*vent*(1.-smoothstep(.003,.013,grain));
          #else
            float frost=smoothstep(.323,.803,tarnish+grain*.511);
            float drift=smoothstep(.373,.771,acid+cranny*.516)*smoothstep(.09,.348,streak+.151+cranny*.36);
            outgoingLight=outgoingLight*(1.+.19*acid)+(.052*frost+.164*drift)*vec3(.683,.784,1.)*(.419+.58*plane);
          #endif
          #include <opaque_fragment>
        `,
          );
      };
    } else {
      const zone = t.region;
      m.customProgramCacheKey = () => "shaft-stone/" + kind + "/" + zone;
      m.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 shaftWorld;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nshaftWorld=(modelMatrix*vec4(position,1.)).xyz;",
          );
        shader.fragmentShader =
          "varying vec3 shaftWorld;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            if(shaftWorld.y<0.){
              float depth=smoothstep(.04,4.7,-shaftWorld.y);
              float shaft=.755+.245*sin(shaftWorld.x*1.19-shaftWorld.z*.619+depth*.643);
              vec3 shade=${zone === 1 ? "vec3(.196,.031,.005)" : zone === 0 ? "vec3(.036,.063,.063)" : "vec3(.043,.06,.109)"};
              outgoingLight*=1.-.911*depth;
              outgoingLight+=shade*shaft*depth;
            }
            #include <opaque_fragment>
          `,
          );
        if (kind === "ashlar") {
          // A damp runnel carries through successive courses. The colour
          // follows the facing stone, with rime on the upward ledges.
          shader.uniforms.rind = { value: Art.maps[11] };
          shader.fragmentShader =
            "uniform sampler2D rind;\n" +
            shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              `
              vec3 faceWorld=(vec4(normal,0.)*viewMatrix).xyz;
              float ledge=max(0.,faceWorld.y);
              vec2 stainUV=vec2(.237*shaftWorld.x+.219*shaftWorld.z,.079*shaftWorld.y);
              vec2 deposit=texture2D(rind,vec2(.674,.511)+abs(fract(stainUV)-.5)*vec2(.631,.941)).rg;
              float damp=smoothstep(.076,.346,deposit.y);
              float runnel=smoothstep(.093,.298,deposit.x*.722+.747*deposit.y);
              float mist=smoothstep(-.89,.644,shaftWorld.y);
              #if ${zone} == 0
                vec3 crust=outgoingLight*vec3(.694,.978,.511)+vec3(.009,.017,.004);
                float fell=clamp(.414+.781*ledge,0.,1.)*mist;
                outgoingLight=mix(outgoingLight,crust,damp*fell);
                outgoingLight*=.789+.316*runnel;
              #elif ${zone} == 1
                vec3 rust=outgoingLight*vec3(1.07,.747,.593)+vec3(.017,.003,.001);
                outgoingLight=mix(outgoingLight,rust,damp*mist);
                outgoingLight*=1.17-.369*runnel;
              #else
                float rime=smoothstep(.28,.966,ledge+.562*damp)*mist;
                outgoingLight*=.896+.251*runnel;
                outgoingLight+=vec3(.164,.223,.33)*rime*(.157+.724*damp);
              #endif
              #include <opaque_fragment>
            `,
            );
        }
        shader.uniforms.shaftClock = clock(t);
        shader.fragmentShader =
          "uniform float shaftClock;\n" +
          soundings(zone) +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            if(shaftWorld.y<-2.514){
              vec2 sounding=shaftWorld.xz*vec2(1.,-1.);
              sounding+=vec2(.377,1.069)*(shaftWorld.y+${-tideMark});
              vec3 lower=bottomLight(${kind === "ashlar" ? "rind" : "map"},sounding,shaftClock);
              float sink=smoothstep(2.514,${-tideMark},-shaftWorld.y);
              outgoingLight=mix(outgoingLight,lower,sink);
            }
            #include <opaque_fragment>
          `,
          );
      };
    }
    return m;
  }
  // All parts draw from the existing flagstone, ashlar and hammered
  // metal atlases. The patina follows each plate, not the screen.
  function palette(t) {
    const n = t.region;
    const flags = painted(9, "flags", t),
      ashlar = painted(10, "ashlar", t),
      metal = painted(11, "iron", t);
    const cell =
      (material, cols) =>
      (id, tint, scale = 1) => ({ material, cell: id, cols, tint, scale });
    const glass = new T.MeshBasicMaterial({ vertexColors: true, map: Art.maps[11], side: T.DoubleSide });
    glass.name = "fireglass";
    // Reserve a virtual row below the six real cells for hot gas. This
    // keeps tapers, moving iron and coloured glass in the same draw. The
    // base of each tongue stays soldered to the lip of its own brazier.
    glass.customProgramCacheKey = () => "cast-iron/" + n;
    glass.onBeforeCompile = (shader) => {
      shader.uniforms.trickle = clock(t);
      shader.vertexShader =
        "uniform float trickle; varying vec3 molten;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          molten=(modelMatrix*vec4(position,1.)).xyz;
          if(uv.y<0.){
            float h=clamp((uv.y+.494)/.488,0.,1.);
            float burn=2.41*molten.x-.715*molten.z+1.39*molten.y-6.27*h;
            float kick=burn+color.g*7.36/max(color.r,.001);
            float draft=.64*sin(kick+trickle*6.91)+.36*cos(burn*1.571+trickle*13.42);
            float pull=.044*cos(kick*.771+trickle*4.93);
            float swish=sin(burn+trickle*4.83);
            transformed+=h*color.r*vec3(.068*draft+.039*swish,h*(.073*draft+pull),.046*sin(.981*kick+trickle*6.31));
          }
        `,
        );
      shader.fragmentShader =
        "uniform float trickle; varying vec3 molten;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          if(vMapUv.y<0.){
            float h=clamp((vMapUv.y+.494)/.488,0.,1.);
            float scroll=sin(vMapUv.x*38.626+molten.x*.49-h*5.64+trickle*5.37);
            float furl=fract(h*.694+scroll*.113-trickle*.947);
            vec2 uvf=vec2(.681+.298*abs(scroll),.523+abs(furl-.5)*.904);
            float speckle=texture2D(map,uvf).g;
            float hot=clamp(vColor.g/max(.001,vColor.r),0.,1.);
            float inner=clamp(.216+1.341*hot+1.496*speckle-.91*h+.16*scroll,0.,1.);
            float tip=smoothstep(.639,1.047,h-.087*scroll);
            vec3 glow=mix(vec3(.971,.081,.004),vec3(1.718,1.193,.623),inner*inner);
            outgoingLight=mix(glow*.695,glow,smoothstep(0.,.24,h))*(1.-.845*tip);
          }
          // Water in the drinking bowl is confined to the one green
          // mineral cell. Four streams ripple out into separate rings.
          if(vMapUv.x>.664&&vMapUv.y>.501){
            vec2 basin=abs(mod(molten.xz+8.,16.)-8.);
            vec2 strike=vec2(max(basin.x,basin.y)-.707,min(basin.x,basin.y));
            float d=length(strike);
            float slip=trickle*5.83;
            float wave=.5+.5*cos(58.97*d-slip);
            float water=wave*wave*wave*(1.-smoothstep(.151,.493,d));
            float ripple=cos(molten.x*31.11+slip*.673+sin(slip*.283+molten.z*18.55));
            float stream=smoothstep(.688,.819,molten.y);
            float shine=.5+.5*sin(31.7*molten.y+5.6*d+.89*ripple+slip*1.7);
            outgoingLight*=.754+.169*ripple+.267*stream*shine;
            outgoingLight+=vec3(.107,.241,.227)*mix(water,shine*shine,stream);
          }
          #if ${n} == 1
          if(vMapUv.x>.338&&vMapUv.x<.662&&vMapUv.y>.501){
            float across=molten.x+molten.z;
            vec2 p=vec2(.279*across,.193*molten.y+trickle*.347);
            vec2 flow=abs(fract(p)*2.-1.);
            float ore=texture2D(map,vec2(.344,.513)+flow*vec2(.31,.47)).g;
            outgoingLight+=vec3(1.,.382,.087)*ore*1.138;
          }
          #endif
          #include <opaque_fragment>
        `,
        );
    };
    const wall = cell(ashlar, 2),
      plate = cell(metal, 3),
      slab = cell(flags, 2),
      hot = cell(glass, 3);
    const limestone = [0x9caa9f, 0xba9781, 0x98b0df][n];
    return {
      n,
      flags,
      ashlar,
      metal,
      wall,
      plate,
      slab,
      hot,
      fire: [],
      stacks: [],
      motion: clock(t),
      ground: [0xa7a69b, 0x9f8372, 0xa6b2c9][n],
      block: wall(0, [0xbfc0b5, 0xc59684, 0xc0cade][n]),
      dark: wall(0, [0x7d827d, 0x846259, 0x7e8296][n]),
      lining: plate(5, [0x675e54, 0x7e5946, 0x646578][n]),
      stone: plate(5, [0x858e93, 0x936e5c, 0x8b9abb][n]),
      lintel: plate(5, limestone),
      snow: plate(5, 0x95c5ff, 2.074),
      chiseled: wall(0, [0xe3e5d6, 0xd0ad93, 0xd2e3ff][n], 1.427),
      char: plate(0, 0x9d8d89),
      iron: plate(0, 0xe2dcc9, 1.31),
      brass: plate(1, 0xece9d8, 1.42),
      brim: plate(1, 0xb8a995),
      rust: plate(1, 0xb3654c),
      patina: plate(2, 0xbeb27e),
      bronzed: wall(2, 0xedbda8),
      wood: tile(0, 0x956b4f),
      root: tile(0, 0x584139),
      soot: plate(0, 0x6d6c6f),
      leaf: [0x626033, 0x93823c, 0x474422, 0x647049],
      script: plate(5, 0xe1ccb2),
      book: plate(3, 0xc99063),
    };
  }
  function batch(f, m, name, shadows = true) {
    const axles = m.rotor && f.parts.get(m.rotor)?.axles;
    const g = f.bake();
    const green = Art.leaf(2).material;
    g.name = name;
    for (const o of g.children) {
      if (!o.isMesh) continue;
      if (!m.n && o.material === green) o.material = m.reeds ??= rivergrass(green, m.motion);
      if (!shadows || o.material.transparent || o.material.isMeshBasicMaterial || o.material === m.flags)
        o.castShadow = false;
      if (o.material === m.rotor) {
        // The visible spokes turn across the initial mesh partitions.
        // Keep them as a fixed-size batch for the software F2 pass.
        o.geometry.setAttribute("spindle", new T.Float32BufferAttribute(axles, 4));
        o.geometry.setDrawRange(0, o.geometry.index.count);
        o.castShadow = false;
      }
      if (o.material === m.flags) {
        o.userData.solidGround = true;
        o.renderOrder = -2;
      }
    }
    return g;
  }
  // A cut joint occupies real space. Project each loose flag on the
  // common mortar course before beveling its top. The raised edge is
  // below the lowest loot, actor contact shadow and combat marker.
  function polygon(f, c, points, uv, ambient) {
    if (points.length < 3) return;
    if (!uv)
      uv = points.map((_, i) => [
        0.5 + 0.48 * sin((i * tau) / points.length),
        0.5 + 0.48 * cos((i * tau) / points.length),
      ]);
    f.face(c, points, uv, ambient);
  }
  function clip(cell) {
    for (const a of sides)
      for (const b of sides) {
        const ring = [];
        for (let i = 0; i < cell.length; i++) {
          const p = cell[i],
            q = cell[(i + 1) % cell.length];
          const u = p[0] * a + p[1] * b - cut,
            v = q[0] * a + q[1] * b - cut;
          if (u <= 0) ring.push(p);
          if (u * v < 0) {
            const s = u / (u - v);
            ring.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]);
          }
        }
        cell = ring;
      }
    return cell;
  }
  function flag(f, p, paint, q, rng, shade = 1) {
    const size = q.length;
    if (size < 3) return;
    let x = 0,
      z = 0;
    for (const v of q) {
      x += v[0];
      z += v[1];
    }
    x /= size;
    z /= size;
    const y = 0.001 + (0.5 - rng()) * 0.009;
    const ox = (floor(rng() * 3) + 0.025) / 3,
      oz = (floor(rng() * 6) + 0.024) / 6;
    const sx = 0.312 * (rng() > 0.5 ? -1 : 1),
      sz = 0.154 * (rng() > 0.5 ? -1 : 1);
    const crown = [],
      edge = [],
      uv = [],
      tints = [];
    for (const [u, v] of q) {
      const dx = u - x,
        dz = v - z;
      const k = 0.976 - rng() * 0.027;
      edge.push(p(u, -0.019, v));
      crown.push(p(x + dx * k, y + 0.0023 * (rng() - 0.5), z + dz * k));
      uv.push([
        ox + (sx < 0 ? 0.316 : 0) + sx * clamp(0.5 + dx * 0.426),
        oz + (sz < 0 ? 0.158 : 0) + sz * clamp(0.5 + dz * 0.719),
      ]);
      tints.push(shade * (0.914 + 0.173 * rng()));
    }
    polygon(f, paint, crown, uv, tints);
    for (let i = 0; i < size; i++) {
      const j = (i + 1) % size;
      const flank = (q[j][1] - q[i][1]) * 0.47 - (q[j][0] - q[i][0]) * 0.66;
      const k = shade * (0.809 + 0.38 * max(-1, min(1, flank)));
      f.face(
        paint,
        [edge[i], edge[j], crown[j], crown[i]],
        [uv[i], uv[j], uv[j], uv[i]],
        [0.304 * k, 0.34 * k, k, k],
      );
    }
  }
  function paviment(f, m, p, r, rng) {
    const shape = [
      [bevel, half],
      [half, bevel],
      [half, -bevel],
      [bevel, -half],
      [-bevel, -half],
      [-half, -bevel],
      [-half, bevel],
      [-bevel, half],
    ];
    const mortar = m.slab(0, 0x433f41);
    polygon(
      f,
      mortar,
      shape.map(([x, z]) => p(x, -0.018, z)),
    );
    const ash = m.slab(0, m.ground);
    const rows = m.n === 1 ? 13 : 14;
    for (let row = 0; row < rows; row++) {
      const a = -half + (2 * half * row) / rows,
        b = a + (2 * half) / rows,
        gap = 0.007,
        near = a + gap,
        far = b - gap;
      for (let i = -half, col = 0; i < half - 0.003; col++) {
        const len = 1.027 + rng() * 0.714;
        let j = i + len * (row % 2 && !col ? 0.61 : 1);
        if (j > half - 0.521) j = half;
        const lo = i + gap,
          hi = j - gap;
        const nick = 0.022 + 0.183 * rng() ** 3;
        const q = clip([
          [lo, far],
          [hi - nick, far],
          [hi, far - nick * 0.77],
          [hi, near],
          [lo + nick * 0.61, near],
          [lo, near + nick * 0.35],
        ]);
        const x = (i + j) / 2,
          z = (a + b) / 2,
          margin = half - max(abs(x), abs(z));
        const curb = margin < 1.3;
        const at = abs(x) > abs(z) ? (x < 0 ? -1 : 1) : z < 0 ? -3 : 3;
        const walk = r.links.includes(r.id + at) && min(abs(x), abs(z)) < 1.727;
        const age = 0.735 + 0.449 * rng();
        const lane = walk ? 1.18 : curb ? 0.766 : 0.97;
        const cool = 0.942 + 0.091 * sin(x * 2.1 - z * 0.644 + r.id * 3.22);
        flag(f, p, ash, q, rng, age * lane * cool);
        i = j;
      }
    }
  }

  // All exposed coping is on the *far* side of the collision line. A
  // hero running along a chamfer never has to run inside a parapet.
  function course(f, material, p, w, y0, y1, v, low = 0.4, high = 1) {
    f.face(material, [p(-w, y0, v), p(w, y0, v), p(w, y1, v), p(-w, y1, v)], undefined, [
      low,
      low,
      high,
      high,
    ]);
  }
  function ribbon(f, material, p, a, b, c, d, y, ao) {
    f.face(material, [p(a, y, d), p(b, y, d), p(b, y, c), p(a, y, c)], undefined, ao);
  }
  function splinter(f, material, p, x, z, w, d, h, rng, base = 0) {
    const s = 0.18 + 0.533 * rng(),
      tip = p(x + (rng() - 0.5) * w * 0.7, base + h, z + (rng() - 0.5) * d * 0.7);
    const corners = [
      p(x - w, base, z + d * s),
      p(x + w * s, base, z + d),
      p(x + w, base, z - d * s),
      p(x - w * s, base, z - d),
    ];
    for (let i = 0; i < 4; i++)
      polygon(f, material, [corners[i], corners[(i + 1) % 4], tip], undefined, [0.57, 0.51, 1.16]);
  }
  // Thin projecting plates, laid by hand. Triangulate a worn lip and
  // keep its sill so it reads as mass against the shaft below.
  function curb(f, m, p, a, b, d, h, rng) {
    const w = b - a,
      r = min(d * 0.47, w * 0.24);
    const k = 0.31 + 0.63 * rng();
    const top = [
      [a + r * 0.56, d * 0.89],
      [b - r * k, d],
      [b, d - r * k],
      [b, r * (1 - k)],
      [b - r * (1 - k), 0],
      [a + r * 0.65, 0],
      [a, r * 0.61],
      [a, d - r * 0.66],
    ];
    const edge = [],
      cap = [],
      ao = [],
      uv = [];
    for (const [x, v] of top) {
      const u = (x - a) / w;
      const y = h + 0.09 * (rng() - 0.5) - 0.067 * abs(u - 0.5);
      edge.push(p(x, -0.21, v));
      cap.push(p(x, y, v + 0.007));
      ao.push(0.7 + 0.39 * rng());
      uv.push([0.01 + u * 0.978, 0.026 + (0.937 * v) / d]);
    }
    const dust = m.n === 2 && rng() > 0.375;
    const mix = rng();
    const face = mix > 0.838 ? m.lintel : mix > 0.24 ? m.stone : m.lining;
    polygon(f, dust ? m.snow : face, cap, uv, ao);
    for (let j = 0; j < 8; j++) {
      const next = (j + 1) % 8;
      f.face(
        j === 4 ? face : m.lining,
        [edge[j], edge[next], cap[next], cap[j]],
        undefined,
        [0.41, 0.43, 1, 0.983],
      );
    }
  }
  function foundation(f, m, p, w, wide, rng) {
    const cap = wide ? 3 : 1;
    for (let i = 0; i < cap; i++) {
      const q = p.offset((((i + 0.5) / cap) * 2 - 1) * w, 0);
      const grain = m.n === 1 && rng() < 0.34 ? m.bronzed : m.block;
      course(f, grain, q, w / cap, -4, -0.13, 0, 0.16, 0.761);
      course(f, m.dark, q, w / cap, -9, -4, 0, 0.02, 0.27);
    }
    f.box(m.lining, ...p(0, -0.191, 0.009), w * 2, 0.349, 0.081, 0, p.a);
    // The horizontal corbel stays in contact with the voussoirs.
    f.box(m.n === 1 ? m.char : m.stone, ...p(0, -0.524, 0.056), w * 2, 0.2, 0.15, 0, p.a);
    if (!wide) return;
    for (const s of sides) {
      const x = s * 3.66;
      f.box(m.dark, ...p(x, -4.32, 0.152), 0.772, 7.36, 0.409, 0, p.a);
      f.box(m.lining, ...p(x, -0.466, 0.18), 0.915, 0.25, 0.475, 0, p.a);
      f.box(m.stone, ...p(x, -0.284, 0.201), 0.971, 0.154, 0.508, 0, p.a);
    }
  }
  function parapet(f, m, p, a, b, rng) {
    const length = b - a;
    const sill = p.offset((a + b) * 0.5, 0);
    f.box(m.dark, ...sill(0, -0.177, 0.212), length, 0.379, 0.416, 0, p.a);
    // Each terrace has survived differently. A few low missing courses
    // reveal the corbel under the cap instead of identical crenellations.
    let y = 0.167 + 0.26 * rng();
    let x = a;
    while (x < b - 0.012) {
      let next = x + 0.76 + 0.769 * rng();
      if (next > b - 0.66) next = b;
      const depth = 0.325 + 0.158 * rng();
      y = max(0.105, min(0.481, y + 0.205 * (rng() - 0.5)));
      const broken = rng() < 0.21;
      curb(f, m, p, x + 0.009, next - 0.009, depth, broken ? 0.064 : y, rng);
      if (broken) {
        const u = x + (next - x) * 0.42;
        splinter(f, m.lining, p, u, 0.205, 0.217, 0.15, 0.071, rng, 0.061);
        splinter(f, m.stone, p, u + 0.198, 0.171, 0.115, 0.08, 0.093, rng, 0.051);
      }
      x = next;
    }
  }
  // Keep the circular call distance exclusive to a burning lamp.
  // Interrupted keystones and two brass strips point out the span.
  function threshold(f, m, p, rng) {
    ribbon(f, m.char, p, -link, link, -0.309, 0, 0.01);
    for (const s of sides) {
      ribbon(f, m.brim, p, s < 0 ? -link : 0.33, s < 0 ? -0.33 : link, -0.257, -0.213, 0.014);
      for (const x of [0.41, 1.149, 1.944]) {
        const u = s * x;
        ribbon(f, m.iron, p, u - 0.033, u + 0.033, -0.279, -0.021, 0.016);
      }
      const q = p.offset(s * 1.56, -1.02);
      f.face(
        m.char,
        [q(-0.09, 0.01, 0.765), q(0.09, 0.01, 0.765), q(0.09, 0.01, -0.343), q(-0.09, 0.01, -0.343)],
        undefined,
        [0.93, 1, 0.6, 0.64],
      );
      f.face(m.brim, [
        q(-0.027, 0.014, 0.73),
        q(0.027, 0.014, 0.73),
        q(0.027, 0.014, -0.201),
        q(-0.027, 0.014, -0.201),
      ]);
      for (let i = 0; i < 3; i++) {
        const v = -0.431 - i * 0.171;
        polygon(f, i ? m.brim : m.brass, [
          q(0, 0.014, v + 0.094),
          q(0.088, 0.014, v),
          q(0, 0.014, v - 0.041),
          q(-0.088, 0.014, v),
        ]);
      }
    }
    const v = -0.221;
    polygon(f, m.brass, [
      p(0, 0.015, -0.034),
      p(0.411, 0.015, v),
      p(0, 0.015, v - 0.113),
      p(-0.411, 0.015, v),
    ]);
    polygon(f, m.soot, [
      p(0, 0.018, -0.109),
      p(0.203, 0.018, v),
      p(0, 0.018, v - 0.062),
      p(-0.203, 0.018, v),
    ]);
  }
  function perimeter(f, m, p, r, rng) {
    for (let side = 0; side < 4; side++) {
      const a = side * pi * 0.5;
      const edge = p.offset(0, 0, a).offset(0, half);
      foundation(f, m, edge, bevel, true, rng);
      const door = r.links.includes(r.id + steps[side]);
      if (door) {
        parapet(f, m, edge, -bevel, -link, rng);
        parapet(f, m, edge, link, bevel, rng);
        threshold(f, m, edge, rng);
      } else parapet(f, m, edge, -bevel, bevel, rng);
      const knee = p.offset(0, 0, a).offset(half - 0.665, half - 0.665, pi / 4);
      const w = 0.665 * Math.SQRT2;
      foundation(f, m, knee, w, false, rng);
      f.box(m.block, ...knee(0, -3.199, 0.123), w * 1.84, 5.66, 0.542, 0, knee.a);
      parapet(f, m, knee, -w, w, rng);
      for (const s of sides) {
        const end = edge.offset(s * bevel, 0);
        // Fill the half-mitre between the straight and diagonal coping.
        polygon(f, m.lining, [end(0, -0.009, 0), end(0, -0.009, 0.364), end(s * 0.264, -0.009, 0.26)]);
      }
    }
  }

  // An ogive built from two intersecting circular arcs. The inner and
  // outer curves meet on the same keystone even when modules are scaled.
  function lancet(f, c, p, sill, run, rise, width, depth, n, options = {}) {
    const radius = (run * run + rise * rise) / (2 * run),
      shift = radius - run;
    const theta = Math.acos(shift / radius),
      outer = Math.acos(shift / (radius + width));
    const back = options.back ?? depth > 0,
      turn = options.wrap ?? false;
    const flush = options.flush;
    for (const s of sides) {
      const start = s > 0 ? (options.right ?? 1) : (options.left ?? 1);
      const count = min(n, Math.round(n * start));
      const at = (u, w, v) => {
        const a = (u / n) * (w ? outer : theta),
          r = radius + w;
        return p(s * (r * cos(a) - shift), sill + r * sin(a), v);
      };
      for (let i = 0; i < count; i++) {
        const k = i + 1;
        const hue = options.chisel && ((i * 137 + s * 177) % 7 === 0 || i === count - 1) ? options.chisel : c;
        const a = at(i, 0, 0),
          b = at(k, 0, 0),
          d = at(i, width, 0),
          e = at(k, width, 0);
        const shade = 0.924 + 0.109 * sin(i * 1.181 + s * 3.137);
        const u = 0.011 + (i % 3) * 0.245 + (i % 2) * 0.134,
          v = 0.003 + (i % 10) * 0.1;
        const uv = options.blocks
          ? [
              [u, v],
              [u, v + 0.088],
              [u + 0.205, v + 0.088],
              [u + 0.205, v],
            ]
          : undefined;
        const front = [a, d, e, b],
          level = [shade * 0.791, shade, shade * 1.091, shade * 0.88];
        if (s < 0) {
          front.reverse();
          level.reverse();
          uv?.reverse();
        }
        f.face(hue, front, uv, level);
        if (flush !== undefined) {
          f.face(
            options.spandrel ?? c,
            [d, e, [e[0], flush, e[2]], [d[0], flush, d[2]]],
            undefined,
            [0.38, 0.42, 0.68, 0.67],
          );
        }
        if (back) {
          const u = at(i, 0, -depth),
            v = at(k, 0, -depth),
            w = at(i, width, -depth),
            x = at(k, width, -depth);
          if (options.soffit) {
            // The soffit is a separate course. Return the darker
            // voussoirs into the jamb beneath the bright drip mould.
            const x = 0.023 + 0.213 * (i % 4),
              y = 0.017 + 0.243 * (i % 3);
            f.face(
              options.soffit,
              [a, b, v, u],
              [
                [x, y],
                [x + 0.201, y],
                [x + 0.201, y + 0.223],
                [x, y + 0.223],
              ],
              [1.469 * shade, 1.383 * shade, 0.923, 1.126],
            );
          } else f.face(c, [a, b, v, u], uv, [0.61, 0.67, 0.41, 0.38]);
          if (turn) f.face(c, [d, e, x, w], uv);
          if (!options.open) f.face(hue, [u, w, x, v]);
          if (count < n && k === count) f.face(c, [b, e, x, v]);
        }
      }
    }
  }
  // Each link uses a coherent foundation in stone, a local deck surface
  // and two low railings. Telegraph apertures remain on the courtyard side.
  function bridge(f, m, span, rng, rooms) {
    const { x, z, vertical } = span;
    const p = bay(x, z, vertical ? 0 : pi * 0.5);
    f.box(m.dark, ...p(0, -0.248), link * 2, 0.46, landing * 2, 0, p.a);
    for (const s of sides) {
      const q = p.offset(s * (link + 0.183), 0, s * pi * 0.5);
      lancet(f, m.n === 1 ? m.rust : m.stone, q, -2.265, landing - 0.212, 1.497, 0.236, 0.627, 6, {
        open: true,
        flush: -0.319,
        spandrel: m.block,
        chisel: m.n === 1 ? m.iron : m.lintel,
      });
      f.box(m.lining, ...q(0, -0.208, -0.119), landing * 2, 0.297, 0.373, 0, q.a);
      f.box(m.n === 1 ? m.rust : m.stone, ...q(0, -0.073, -0.106), landing * 2, 0.112, 0.439, 0, q.a);
      const bar = m.n === 1 ? m.char : m.n === 2 ? m.lining : m.root;
      for (const side of sides) {
        const u = side * (landing - 0.159);
        f.box(m.block, ...q(u, -1.616, -0.219), 0.338, 2.579, 0.561, 0, q.a);
        f.box(bar, ...q(u, 0.274), 0.232, 0.911, 0.219, 0, q.a);
        f.box(m.brim, ...q(u, 0.638), 0.275, 0.114, 0.241, 0, q.a);
        f.box(m.iron, ...q(u, 0.112), 0.258, 0.234, 0.259, 0, q.a);
        if (isSignal(rooms[side * s > 0 ? span.a : span.b])) {
          const top = lensHeight(m.n);
          f.box(m.iron, ...q(u, top - 0.078), 0.178, 0.104, 0.176, 0, q.a);
          shard(f, m.brim, q, u, top, 0, 0.087, 0.109, 0.087);
        }
        if (m.n === 2) {
          f.box(m.snow, ...q(u, 0.749), 0.256, 0.063, 0.257, 0, q.a);
          if (rng() > 0.27) {
            const h = 0.243 + 0.493 * rng();
            f.sweep(m.snow, [q(u, -0.046, 0.15, 0.092), q(u - 0.04, -h, 0.157, 0.002)], 4);
          }
        }
      }
      if (!m.n) {
        const rope = (height, d) => {
          const catenary = [];
          for (let i = -3; i <= 3; i++) {
            catenary.push(q(i * 0.53, height - 0.227 * (1 - (i * i) / 9), 0.014 * sin(i), d));
          }
          f.sweep(m.root, catenary, 5);
        };
        rope(0.566, 0.039);
        rope(0.407, 0.019);
        for (const k of [-1, 0, 1]) {
          const u = k * 0.787;
          f.box(m.wood, ...q(u, 0.171, 0), 0.057, 0.406, 0.061, 0, q.a);
          f.box(m.brim, ...q(u, 0.32), 0.087, 0.1, 0.083, 0, q.a);
        }
      } else if (m.n === 1) {
        f.box(m.iron, ...q(0, 0.47), 3.19, 0.078, 0.086, 0, q.a);
        f.box(m.rust, ...q(0, 0.401), 3.19, 0.055, 0.106, 0, q.a);
        for (let i = -2; i <= 1; i++) {
          const u = i * 0.754;
          f.beam(m.char, q(u, 0.029), q(u + 0.754, 0.416), 0.051, 0.057);
          f.beam(m.rust, q(u + 0.754, 0.029, 0.039), q(u, 0.416, 0.039), 0.039, 0.061);
        }
      } else {
        f.box(m.stone, ...q(0, 0.498), 3.173, 0.103, 0.132, 0, q.a);
        f.box(m.snow, ...q(-0.314, 0.571), 2.486, 0.067, 0.157, 0, q.a);
        for (let i = -2; i <= 2; i++) {
          const arch = q.offset(0.568 * i, 0.056);
          lancet(f, m.lintel, arch, 0.116, 0.242, 0.315, 0.058, 0, 3);
          if (i < 2) f.box(m.lining, ...q(i * 0.568 + 0.284, 0.194), 0.067, 0.512, 0.061, 0, q.a);
        }
      }
    }
    // Recessed mortises and nails stay below actor shadows (y = 0.031).
    if (!m.n) {
      const boards = 12;
      for (let i = 0; i < boards; i++) {
        const pitch = (2 * landing) / boards,
          z = -landing + pitch * (i + 0.5);
        const tint = [0xc9a487, 0xe1bb97, 0xdda585, 0xd4b796][floor(rng() * 4)];
        const c = m.slab(1, tint, 1.27);
        const a = -link + 0.037 * rng(),
          b = link - 0.033 * rng(),
          u = (i + 2.018) / 16,
          v = 0.012 * rng();
        f.face(
          c,
          [
            p(a, 0.002, z + pitch * 0.477),
            p(b, 0.003, z + pitch * 0.463),
            p(b, 0.002, z - pitch * 0.465),
            p(a, 0.002, z - pitch * 0.471),
          ],
          [
            [u, v],
            [u, v + 0.979],
            [u + 0.061, v + 0.979],
            [u + 0.061, v],
          ],
          [0.786, 1.024, 0.826, 0.998],
        );
        for (const s of sides) {
          const x = s * 1.674;
          ribbon(f, m.iron, p, x - 0.037, x + 0.037, z - 0.031, z + 0.031, 0.014);
        }
      }
      for (const s of sides)
        ribbon(f, m.char, p, s * 1.676 - 0.07, s * 1.676 + 0.07, -landing, landing, 0.009);
    } else if (m.n === 1) {
      for (const s of sides) {
        const q = p.offset(s * 1.031, 0);
        for (let j = 0; j < 2; j++)
          ribbon(
            f,
            m.slab(2, 0xe4d6bf, 1.32),
            q,
            -1.004,
            1.004,
            (j - 1) * landing + 0.024,
            j * landing - 0.024,
            0.002,
          );
        for (const u of [-0.923, 0.932]) {
          ribbon(f, m.iron, q, u - 0.053, u + 0.053, -landing, landing, 0.009);
          for (let j = -2; j <= 2; j++)
            ribbon(f, m.brim, q, u - 0.034, u + 0.034, j * 0.713 - 0.04, j * 0.713 + 0.04, 0.015);
        }
      }
      ribbon(f, m.rust, p, -link, link, -0.058, 0.059, 0.016);
      ribbon(f, m.brass, p, -0.031, 0.031, -landing, landing, 0.017);
    } else {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          const a = -link + j * ((link * 2) / 3) + 0.006,
            b = a + (link * 2) / 3 - 0.014;
          const u = -landing + i * landing * 0.4 + 0.009,
            v = u + landing * 0.4 - 0.018;
          flag(
            f,
            p,
            m.slab(0, 0xb5bfd1),
            [
              [a, v],
              [b, v],
              [b, u],
              [a, u],
            ],
            rng,
            j === 1 ? 1.33 : 1.148,
          );
        }
      for (const s of sides) {
        const u = 1.538 * s;
        ribbon(f, m.brim, p, u - 0.035, u + 0.035, -landing, landing, 0.01);
        for (const d of [-1, 0, 1]) {
          const v = d * 1.098;
          f.face(m.brass, [
            p(u, 0.015, v + 0.165),
            p(u + 0.1, 0.015, v),
            p(u, 0.015, v - 0.154),
            p(u - 0.103, 0.015, v),
          ]);
        }
      }
    }
  }

  const lensHeight = (n) => (n === 2 ? 0.881 : 0.829);
  const isSignal = (r) => r.kind === "light" || r.kind === "vault";
  // Only the bridge ends that actually touch a beacon or the seal have
  // signalling glass. The far post stays dark even on a two-way span.
  function beaconLinks(f, m, t, room) {
    const signal = m.hot(5, 0xffc57c, 1.764);
    for (const id of room.links) {
      const to = t.rooms[id];
      const a = atan2(to.x - room.x, to.z - room.z);
      const row = bay(0, 0, a);
      for (const s of sides) {
        shard(f, signal, row, s * (link + 0.183), lensHeight(m.n), half + 0.159, 0.096, 0.121, 0.096);
        shine(f, row, s * (link - 0.106), half + 0.281, 0.687, 0xff8039, 0.29, 0.021);
      }
    }
  }

  // Stepped polygonal profiles keep ridges hard and the arrises bright.
  // Adjacent facets share their grain. In contrast to round columns,
  // a radial course can be tapered and chipped at either end.
  function profile(f, c, p, x, z, levels, n = 8, start = pi / n) {
    const at = ([y, r], i) => p(x + r * sin(start + (tau * i) / n), y, z + r * cos(start + (tau * i) / n));
    for (let j = 1; j < levels.length; j++) {
      const a = levels[j - 1],
        b = levels[j];
      const low = a[2] ?? 0.73,
        high = b[2] ?? 1;
      for (let i = 0; i < n; i++) {
        const k = 0.967 + 0.09 * cos(i * 2.919 + j);
        if (!b[1]) {
          polygon(f, c, [at(a, i), at(a, i + 1), at(b, i)], undefined, [low * k, low * k, high * k]);
        } else if (!a[1]) {
          polygon(f, c, [at(a, i), at(b, i + 1), at(b, i)], undefined, [low * k, high * k, high * k]);
        } else {
          f.face(c, [at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], undefined, [
            k * low,
            k * low,
            k * high,
            k * high,
          ]);
        }
      }
    }
  }
  function loop(f, c, p, y, r, thickness, n = 24, arc = tau, spin = 0) {
    const point = (i, s) => p(s * sin((i * arc) / n + spin), y, s * cos((i * arc) / n + spin));
    for (let i = 0; i < n; i++) {
      f.face(c, [point(i, r), point(i, r + thickness), point(i + 1, r + thickness), point(i + 1, r)]);
    }
  }
  function seal(f, c, p, y, v, r, w, n = 10, spin = 0) {
    const at = (i, k) => p(k * sin((i * tau) / n + spin), y + k * cos((i * tau) / n + spin), v);
    for (let i = 0; i < n; i++) {
      if (w >= r) polygon(f, c, [at(i, 0), at(i, r), at(i + 1, r)]);
      else f.face(c, [at(i, r - w), at(i, r), at(i + 1, r), at(i + 1, r - w)]);
    }
  }
  // Alternate the planes of interlocking links along a catenary. A
  // bevel catches the torchlight even when the chain is seen end-on.
  function chain(f, m, p, from, to, dip, count, iron = m.iron, width = 1) {
    const [x, y, z] = from,
      [u, v, w] = to;
    const dx = u - x,
      dy = v - y,
      dz = w - z;
    const axis = hypot(dx, dz);
    const nx = axis ? dz / axis : 1,
      nz = axis ? -dx / axis : 0;
    const length = hypot(axis, dy) / count;
    const shape = [
      [0.632, 0.13],
      [0.47, 0.294],
      [-0.47, 0.294],
      [-0.632, 0.13],
      [-0.632, -0.13],
      [-0.47, -0.294],
      [0.47, -0.294],
      [0.632, -0.13],
    ];
    for (let i = 0; i < count; i++) {
      const q = (i + 0.5) / count,
        vy = dy + 4 * (q * 2 - 1) * dip;
      const scale = hypot(axis, vy);
      const tilt = i % 2 ? 1.19 : -0.404;
      const c = cos(tilt),
        s = sin(tilt);
      const tx = (nx * c - (nz * vy * s) / scale) * width,
        ty = (((dx * nz - dz * nx) * s) / scale) * width,
        tz = (nz * c + (nx * vy * s) / scale) * width;
      const project = (u, v, b) =>
        p(
          x + dx * (q + u / count) + length * (tx * v + b * nx),
          y + q * dy - 4 * q * (1 - q) * dip + (u * vy) / count + length * ty * v,
          z + dz * (q + u / count) + length * (tz * v + b * nz),
        );
      const outside = shape.map(([a, b]) => project(a, b, 0));
      const inside = shape.map(([a, b]) => project(0.782 * a, 0.525 * b, 0.043));
      const thick = width > 1.33 ? shape.map(([a, b]) => project(a, b, -0.083)) : null;
      for (let k = 0; k < 8; k++) {
        const j = (k + 1) % 8;
        const shade = 0.799 + 0.541 * cos(0.891 * k - 0.461 * i);
        f.face(i % 5 ? iron : m.brim, [outside[k], outside[j], inside[j], inside[k]], undefined, [
          shade,
          shade + 0.177,
          0.983,
          0.543,
        ]);
        if (thick)
          f.face(iron, [outside[k], outside[j], thick[j], thick[k]], undefined, [1.36, 1.2, 0.48, 0.21]);
      }
    }
  }
  function shine(f, p, x, z, r, tint, scale = 0.42, y = 0.022) {
    ribbon(f, { material: Art.spill, tint, scale }, p, x - r, x + r, z - r, z + r, y);
  }
  function shard(f, c, p, x, y, z, w, h, d) {
    const top = p(x, y + h, z),
      bottom = p(x, y - h, z);
    const base = [p(x + w, y, z), p(x, y, z + d), p(x - w, y, z), p(x, y, z - d)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      polygon(f, c, [base[i], base[j], top], undefined, [0.776, 1.176, 1.314]);
      polygon(f, c, [base[j], base[i], bottom], undefined, [0.934, 0.841, 0.441]);
    }
  }
  // Thin hooked tongues, dark bases and a hot center. No transparent
  // quad sits between the player and the opening of the watch lamp.
  function flame(f, m, p, x, y, z, k = 1) {
    const [a, , b] = p(x, y, z);
    const q = p.offset(x, z, 1.219 * a + 2.43 * b - 1.41 * y);
    const at = (u, v, w, r) => q(u * k, y + v * k, w * k, r * k);
    // Curled side jets peel away from a hot central flame. Give the
    // longest tongue the extra sections, keeping four closed silhouettes.
    f.sweep(
      m.hot(6, 0xe0440e, k),
      [
        at(-0.073, 0, 0.01, 0.054),
        at(-0.101, 0.116, 0.024, 0.063),
        at(-0.156, 0.166, 0.034, 0.039),
        at(-0.142, 0.282, 0.039, 0.021),
        at(-0.176, 0.414, 0.077, 0.001),
      ],
      4,
    );
    f.sweep(
      m.hot(6, 0xff7216, k),
      [
        at(0.091, 0, -0.033, 0.049),
        at(0.098, 0.085, -0.048, 0.063),
        at(0.151, 0.169, -0.072, 0.037),
        at(0.126, 0.342, -0.086, 0.002),
      ],
      4,
    );
    f.sweep(
      m.hot(6, 0xff8a1c, k),
      [
        at(0.018, 0, -0.017, 0.093),
        at(0.012, 0.112, 0.004, 0.112),
        at(0.046, 0.189, 0.016, 0.083),
        at(0.053, 0.272, 0.008, 0.051),
        at(-0.009, 0.353, 0.011, 0.032),
        at(-0.017, 0.433, 0.044, 0.018),
        at(0.036, 0.557, 0.023, 0.001),
      ],
      5,
    );
    f.sweep(
      m.hot(6, 0xffe6a4, k),
      [
        at(-0.024, 0, 0.086, 0.049),
        at(-0.041, 0.063, 0.081, 0.063),
        at(-0.054, 0.147, 0.085, 0.051),
        at(-0.017, 0.216, 0.112, 0.018),
        at(-0.021, 0.312, 0.091, 0.001),
      ],
      4,
    );
  }
  // Ragged pennons are cut along a sagging cord. A second bronze border
  // follows the actual folds instead of floating on a flat icon.
  function pennon(f, m, p, x, y, v, w, h, cloth, rng, k = 7) {
    const point = (i, t, lip = 0) => {
      const u = i / k;
      const billow = 0.067 * sin(u * 10.238 + t * 0.94) + 0.024 * sin(u * 17.19 - t * 0.86);
      return p(
        x + (u - 0.5) * w + w * 0.084 * t * t,
        y - t * h - 0.041 * w * (1 - (2 * u - 1) ** 2),
        v + billow * w + lip,
      );
    };
    const edge = [];
    for (let i = 0; i <= k; i++) {
      const d = abs(i / k - 0.5);
      edge.push(0.983 - 0.754 * d + rng() * 0.212 - (i % 4 === 2 ? 0.179 : 0));
    }
    for (let i = 0; i < k; i++) {
      const a = i + 1;
      const u = i / k,
        z = a / k;
      f.face(
        cloth,
        [point(i, 0.03), point(i, edge[i]), point(a, edge[a]), point(a, 0.03)],
        [
          [u, 0.986],
          [u, 0.016],
          [z, 0.016],
          [z, 0.986],
        ],
        [0.491, 1.187, 0.855, 0.735],
      );
      f.face(m.brim, [
        point(i, 0.11, 0.007),
        point(i, 0.15, 0.007),
        point(a, 0.15, 0.007),
        point(a, 0.11, 0.007),
      ]);
    }
  }

  function skirl(f, c, p, x, y, z, w, h) {
    const q = p.offset(x, z, 0.434 * sin(z * 21 + x * 13));
    f.face(
      c,
      [q(-w, y, h), q(w, y + 0.002, h * 0.944), q(w * 0.937, y, -h), q(-w * 0.764, y, -h * 0.9)],
      undefined,
      [0.729, 0.807, 1, 0.631],
    );
  }
  // Loose finds have a preferred drift direction, as if the wind has
  // blown them out of the adjacent bays. They never spill over the brass
  // sockets around an objective or onto the centre of a causeway.
  function wrack(f, m, p, rng) {
    const areas = 3 + floor(3 * rng());
    for (let i = 0; i < areas; i++) {
      const turn = p.offset(0, 0, i * pi * 0.5);
      const sign = choose(sides, rng);
      const q = turn.offset(
        sign * (2.786 + 1.283 * rng()),
        4.79 + 0.713 * rng(),
        sign * (0.383 + 0.427 * rng()),
      );
      if (m.n === 0) {
        const gold = m.plate(5, 0xd6a64a, 0.706),
          green = m.plate(2, 0xbc9f4d);
        const vein = m.plate(3, 0xbb9063, 1.489);
        const loose = m.plate(5, 0x899344, 0.613);
        const branch = q.offset(0.02, 0.14, (rng() - 0.5) * 1.874);
        let left = branch(-0.051, 0.011, 0.561),
          right = branch(0.062, 0.011, 0.567);
        for (let j = 1; j <= 4; j++) {
          const z = 0.563 - 0.379 * j,
            dx = 0.326 * sin(0.736 * j),
            w = 0.046 - 0.009 * j;
          const a = branch(dx - w, 0.012, z),
            b = branch(dx + w, 0.012, z + 0.03);
          f.face(vein, [left, right, b, a], undefined, [1, 0.713, 0.71, 1]);
          if (j % 2) polygon(f, m.char, [a, b, branch(dx - 0.266, 0.011, z - 0.232)]);
          left = a;
          right = b;
        }
        for (let j = 0; j < 12; j++) {
          const leaf = q.offset(0.857 * (rng() - 0.5) - 0.39 * sign, 0.716 - 2.217 * rng(), rng() * tau);
          const w = 0.04 + 0.067 * rng();
          const end = leaf(0.135 * w, 0.014, -1.636 * w),
            root = leaf(0, 0.012, w);
          const c = choose([gold, green, loose], rng);
          for (const s of sides) {
            polygon(f, c, [root, leaf(s * w, 0.017, 0.071 * w), end], undefined, [
              0.477,
              s < 0 ? 1 : 0.742,
              1.143,
            ]);
          }
        }
      } else if (m.n === 1) {
        const y = 0.012,
          h = 0.071;
        const bent = m.plate(1, 0xb89178, 1.437);
        const slat = 0.317 + 0.749 * rng();
        ribbon(f, bent, q, -h, h, -slat, 0.512, y, [0.26, 0.672, 1.079, 0.794]);
        polygon(f, m.brim, [q(h, y, -0.746 * slat), q(-h, y, -0.877 * slat), q(h * 2.068, y, -slat)]);
        for (const z of [0.352, -0.711 * slat]) {
          polygon(f, m.soot, [
            q(0, 0.015, z + 0.056),
            q(0.046, 0.015, z),
            q(0.009, 0.015, z - 0.056),
            q(-0.051, 0.015, z),
          ]);
        }
        for (let j = 0; j < 12; j++) {
          const z = 0.617 - 2.114 * rng(),
            x = (rng() - 0.5) * 0.922;
          const c = choose([m.char, m.iron, m.rust], rng);
          const k = 0.039 + 0.094 * rng();
          const a = q(x - k, 0.012, z - 0.041),
            b = q(x + 0.933 * k, 0.011, z + 0.031);
          polygon(f, c, [a, b, q(x, 0.016, z - k)], undefined, [0.793, 0.364, 1.179]);
          polygon(f, m.lining, [a, b, q(x, 0.01, z + 0.064)], undefined, [0.617, 0.376, 0.213]);
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const page = q.offset(0.563 * (rng() - 0.5), 0.317 - j * 0.678 * rng(), rng());
          const k = 0.772 + 0.524 * rng(),
            r = k * 0.127,
            h = k * 0.193;
          const torn = m.plate(5, 0xb6bed3, 0.836);
          const at = (x, z, y = 0.013) => page(r * x, y, h * z);
          f.face(torn, [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], undefined, [0.527, 0.816, 1.147, 0.892]);
          polygon(f, m.script, [at(-1, 1, 0.017), at(-0.432, 1, 0.017), at(-1, 0.539, 0.017)]);
          for (let row = 0; row < 6; row++) {
            const z = row * 0.236 - 0.683;
            const end = 0.774 - 0.613 * rng() ** 2;
            f.face(row === 0 ? m.rust : m.lining, [
              at(-0.772, z, 0.016),
              at(end, z, 0.016),
              at(end, z + 0.061, 0.016),
              at(-0.772, z + 0.061, 0.016),
            ]);
          }
        }
      }
    }
  }
  // Thin shards at the tide line, never a tree or a crate inside the
  // combat footprint. The last floor detail ends below the wave crest.
  function scatter(f, m, p, rng) {
    const old = m.plate(5, [0x8e7b54, 0xa85031, 0xa49776][m.n]);
    for (let j = 0; j < 14; j++) {
      const u = 3.03 + 1.466 * rng(),
        v = 4.611 + rng() * 1.422;
      const q = p.offset(u * choose(sides, rng), v * choose(sides, rng), rng() * tau);
      const large = rng() < 0.16;
      for (let i = 0; i < 3; i++) {
        const x = 0.348 * (rng() - 0.5),
          z = 0.577 * (rng() - 0.5);
        const w = (large ? 0.175 : 0.091) * (0.483 + rng() ** 2);
        const c = choose([m.lining, m.soot, m.stone, old], rng);
        f.face(
          c,
          [
            q(x - w, 0.009, z),
            q(x, 0.013, z + w * 0.66),
            q(x + w * 0.891, 0.015, z),
            q(x, 0.011, z - w * 0.49),
          ],
          undefined,
          [0.376, 0.793, 1.133, 0.81],
        );
      }
      if (m.n === 2 && rng() > 0.53) skirl(f, old, q, 0, 0.016, 0, 0.138, 0.08);
      if (m.n === 0 && rng() > 0.669) {
        const branch = [q(0, 0.011, 0, 0.007), q(0.26, 0.011, -0.118, 0.007), q(0.446, 0.012, -0.366, 0.002)];
        f.sweep(m.char, branch, 3);
      }
    }
  }
  function chisel(f, m, p, kind) {
    if (kind === "dock") {
      const r = 2.024;
      const path = [
        [1, 0.681],
        [1, -0.681],
        [0.681, -1],
        [-0.681, -1],
        [-1, -0.681],
        [-1, 0.681],
        [-0.681, 1],
        [0.681, 1],
      ];
      polygon(
        f,
        m.slab(3, 0xb9b0a6, 0.714),
        path.map(([x, z]) => p(x * r, 0.009, z * r)),
        path.map(([x, z]) => [0.5 + x * 0.5, 0.5 - z * 0.5]),
      );
      const at = (i, s, y) => p(path[i % 8][0] * (r + s), y, path[i % 8][1] * (r + s));
      for (let i = 0; i < 8; i++) {
        f.face(m.char, [
          at(i, -0.021, 0.01),
          at(i + 1, -0.021, 0.01),
          at(i + 1, 0.135, 0.01),
          at(i, 0.135, 0.01),
        ]);
        f.face(m.brim, [
          at(i, 0.006, 0.012),
          at(i + 1, 0.006, 0.012),
          at(i + 1, 0.057, 0.012),
          at(i, 0.057, 0.012),
        ]);
      }
      // Loose diamonds read as spikes in a foreshortened F3 view.
      // Use the inset key plates of the eight actual frame joints.
      for (let i = 0; i < 8; i++) {
        const a = path[i][0],
          b = path[i][1];
        const q = p.offset(a * (r + 0.052), b * (r + 0.052), atan2(a, b));
        ribbon(f, m.brim, q, -0.071, 0.071, -0.077, 0.078, 0.015);
        ribbon(f, m.char, q, -0.021, 0.021, -0.024, 0.024, 0.017);
      }
      return;
    }
    const ray = (p, lo, hi, h) => {
      // Dark stone setting, thread of old brass and a small lozenge
      // peened flat into each tip. Never a freestanding marker.
      const w = h * 0.28;
      ribbon(f, m.char, p, -w * 1.774, w * 1.774, lo, hi - 0.053, 0.009);
      ribbon(
        f,
        m.plate(1, 0xb39f75, 0.84),
        p,
        -w,
        w,
        lo + 0.018,
        hi - 0.193,
        0.012,
        [0.989, 0.768, 0.426, 0.836],
      );
      f.face(
        m.brim,
        [
          p(0, 0.014, hi - 0.055),
          p(w * 1.493, 0.014, hi - 0.133),
          p(0, 0.014, hi - 0.234),
          p(-w * 1.493, 0.014, hi - 0.133),
        ],
        undefined,
        [1.188, 0.629, 0.92, 1.041],
      );
      for (const s of sides) {
        polygon(
          f,
          m.brim,
          [
            p(w * 1.53 * s, 0.012, hi - 0.178),
            p(w * 1.53 * s, 0.012, hi - 0.246),
            p(w * 4.348 * s, 0.012, hi - 0.392),
          ],
          undefined,
          [1.003, 0.691, 0.368],
        );
      }
    };
    if (kind === "light") {
      for (let i = 0; i < 8; i++) {
        const q = p.offset(0, 0, i * pi * 0.25);
        ray(q, 0.77, i % 2 ? 1.813 : 2.093, 0.129);
        for (const s of sides) {
          const edge = q.offset(s * 0.351, 1.041, -s * 0.447);
          ribbon(f, m.iron, edge, -0.015, 0.016, -0.016, 0.279, 0.011);
        }
      }
      return;
    }
    if (kind === "vault") {
      for (const s of sides) {
        const pylon = p.offset(2.361 * s, 0);
        for (let i = -3; i < 3; i++) {
          const a = i * 1.041;
          ribbon(f, m.soot, pylon, -0.198, 0.198, a + 0.029, a + 0.991, 0.009);
          for (const u of [-0.162, 0.162])
            ribbon(f, m.brim, pylon, u - 0.021, u + 0.021, a + 0.057, a + 0.988, 0.012);
          ray(pylon, a + 0.177, a + 0.881, 0.079);
        }
        for (const v of [-2.917, 2.948]) {
          const q = p.offset(s * 2.341, v);
          f.face(m.char, [q(0, 0.014, -0.449), q(0.421, 0.014, 0), q(0, 0.014, 0.46), q(-0.421, 0.014, 0)]);
          f.face(m.brim, [q(0, 0.017, -0.319), q(0.239, 0.017, 0), q(0, 0.017, 0.334), q(-0.239, 0.017, 0)]);
        }
      }
      return;
    }
    if (kind === "spring") {
      for (let i = 0; i < 6; i++) {
        const q = p.offset(0, 0, (i * tau) / 6);
        ray(q, 1.103, 1.846, 0.139);
      }
      return;
    }
    if (kind === "rescue" || kind === "chest") {
      for (const s of sides)
        for (const k of sides) {
          const q = p.offset(1.284 * s, 0.977 * k);
          ribbon(f, m.char, q, -0.171, 0.171, -0.173, 0.171, 0.009);
          ribbon(f, m.iron, q, -0.132, 0.132, -0.132, 0.132, 0.013);
          for (const x of [-0.083, 0.083]) {
            ribbon(f, m.brim, q, x - 0.019, x + 0.019, -0.018, 0.019, 0.016);
          }
          const drag = q.offset(0, 0, s * k * 0.027);
          for (const x of [-0.047, 0.091]) {
            polygon(f, m.lining, [
              drag(x, 0.009, 0.178 * k),
              drag(x + 0.031, 0.009, 0.178 * k),
              drag(x + 0.201, 0.009, 1.189 * k),
            ]);
          }
        }
    }
  }
  function drain(f, m, p, r, rng) {
    for (let i = 0; i < 4; i++) {
      const q = p.offset(0, 0, i * pi * 0.5);
      for (const s of sides) {
        const u = s * 4.163,
          v = 4.888;
        const edge = q.offset(u, v, 0);
        const tint = m.n === 0 ? m.patina : m.n === 1 ? m.rust : m.iron;
        if (s === 1 && rng() > (m.n === 1 ? 0.114 : 0.629)) {
          ribbon(f, m.soot, edge, -0.373, 0.378, -0.983, 0.986, 0.009);
          const grate = m.slab(2, m.n === 1 ? 0xba9586 : 0x989f9c);
          for (let j = 0; j < 2; j++) {
            const z = j * 0.967;
            f.face(
              grate,
              [
                edge(-0.31, 0.012, z),
                edge(0.31, 0.012, z),
                edge(0.31, 0.012, z - 0.937),
                edge(-0.31, 0.012, z - 0.937),
              ],
              [
                [0.047, 0.053],
                [0.439, 0.053],
                [0.439, 0.457],
                [0.047, 0.457],
              ],
            );
          }
          for (const k of sides) {
            const h = k * 0.341;
            ribbon(f, tint, edge, h - 0.026, h + 0.026, -0.969, 0.946, 0.014);
          }
        }
        if (i > 1 || r.links.includes(r.id + (s < 0 ? -1 : 1) * steps[(i + 1) % 4])) continue;
        const line = q.offset(s * 4.631, 0);
        const end = s < 0 ? -0.051 : 0.051;
        for (let j = 0; j < 3; j++) {
          const x = -1.291 + j * 1.051;
          const y = x + 0.796 + rng() * 0.213;
          ribbon(f, m.soot, line, -0.114, 0.113, x, y, 0.009);
          ribbon(f, tint, line, end - 0.031, end + 0.032, x + 0.024, y - 0.026, 0.012);
        }
      }
    }
    chisel(f, m, p, r.kind);
    scatter(f, m, p, rng);
    wrack(f, m, p, rng);
  }

  const tideMark = -6.533;
  // The last courses use the same suspended sediment as the water.
  // A square light band on a foundation looks like another walkway.
  function soundings(n) {
    return `
        vec3 dust(sampler2D salt,vec2 p){
          return texture2D(salt,vec2(.674,.51)+abs(fract(p)-.5)*vec2(.639,.973)).rgb;
        }

      vec3 bottomLight(sampler2D ironDust,vec2 stepAt,float fallClock){
        vec3 pigment;
        float drift=fallClock*.011;
        vec3 rock=dust(ironDust,stepAt*mat2(.034,.076,-.076,.034)+vec2(.282,.453+drift));
        vec3 wind=dust(ironDust,stepAt*mat2(.033,-.021,.011,.028)+vec2(.75-drift*.53,.835+drift*.47));
        float veil=clamp(2.34*wind.g+rock.g*.644-.17,0.,1.);
        float air=cos(.766*stepAt.x+stepAt.y*.327+1.824*rock.r)*.15+.883;
        #if ${n} == 1
          float edge=.37-abs(.359-rock.g*.576-wind.r*1.426);
          float lava=pow(smoothstep(.188,.413,edge+.101*rock.r),2.);
          float crack=pow(max(0.,rock.r-rock.g),.68);
          pigment=vec3(.028,.007,.008)+vec3(1.141,.191,.011)*lava*(.166+.779*crack)*air;
          pigment+=vec3(.116,.014,.007)*veil*air;
        #elif ${n} == 2
          pigment=vec3(.009,.012,.028)+vec3(.058,.073,.108)*veil*air+vec3(.063,.069,.108)*rock.g;
        #else
          pigment=vec3(.003,.008,.009)+vec3(.026,.057,.064)*veil*air+vec3(.031,.052,.05)*wind.g;
        #endif
        return pigment*${n === 1 ? "vec3(.76,.56,.442)" : n === 2 ? "vec3(.414,.502,.614)" : "vec3(.591,.538,.516)"};
      }
    `;
  }
  function abyss(t) {
    // The low sea lies under *every* landing, not just below a visible
    // crack. In the book room refracted moonlight replaces the clinker.
    const n = t.region;
    const layer = new T.MeshBasicMaterial({ map: Art.maps[11], side: T.DoubleSide, vertexColors: true });
    layer.name = "drowned-shaft";
    layer.customProgramCacheKey = () => "furnace-bed/" + n;
    layer.onBeforeCompile = (shader) => {
      shader.uniforms.fallClock = clock(t);
      shader.fragmentShader =
        `
        uniform float fallClock;
        ${soundings(n)}
        ` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        outgoingLight=bottomLight(map,vMapUv*104.-52.,fallClock);
        #include <opaque_fragment>
      `,
        );
    };
    const base = new Form();
    ribbon(
      base,
      { material: layer, tint: [0x463e41, 0x961d09, 0x374f75][n] },
      originFrame,
      -52,
      52,
      -52,
      52,
      tideMark,
    );
    const g = base.bake(),
      sheet = g.children[0];
    sheet.userData.solidGround = true;
    sheet.castShadow = sheet.receiveShadow = false;
    g.name = "undercroft";
    return g;
  }
  const originFrame = bay(0, 0);
  function registerFire(m, p, x, y, z, r, brightness = 1) {
    const [u, , v] = p(x, y, z);
    m.fire.push({ x: u, y, z: v, r, brightness });
  }
  // Small architectural lights are finite vertex paints, not a light
  // per torch per building. Index them in five-metre neighbourhoods.
  function bakeHeat(root, m) {
    const blocks = new Map();
    const index = (x, z) => (floor(z * 0.2) + 16) * 32 + floor(x * 0.2);
    for (const source of m.fire) {
      const { x, z, r } = source;
      for (let u = x - r; u <= x + r + 5; u += 5)
        for (let v = z - r; v <= z + r + 5; v += 5) {
          const key = index(u, v);
          if (!blocks.has(key)) blocks.set(key, []);
          blocks.get(key).push(source);
        }
    }
    root.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial) return;
      const { color, position } = o.geometry.attributes;
      const tint = color.array;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        const block = blocks.get(index(x, z));
        if (!block) continue;
        let shine = 0;
        for (const source of block) {
          const dx = source.x - x,
            dy = source.y - y,
            dz = source.z - z,
            r = source.r;
          const f = 1 - (dx * dx + dy * dy + dz * dz) / (r * r);
          if (f > 0) shine += source.brightness * f * f * f;
        }
        if (!shine) continue;
        tint[i * 3] *= 1 + shine * 2.339;
        tint[i * 3 + 1] *= 1 + shine * 0.491;
        tint[i * 3 + 2] *= 1 + shine * 0.074;
      }
    });
  }
  function firecup(f, m, p, x, y, z, k = 1) {
    const lip = 0.204 * k;
    profile(
      f,
      m.char,
      p,
      x,
      z,
      [
        [y - 0.31 * k, 0.074 * k],
        [y - 0.063 * k, lip],
        [y, lip * 0.91],
      ],
      7,
    );
    profile(
      f,
      m.brim,
      p,
      x,
      z,
      [
        [y - 0.106 * k, lip * 1.036],
        [y - 0.063 * k, lip * 1.106],
      ],
      7,
    );
    profile(
      f,
      m.hot(5, 0xf14913, 1.061),
      p,
      x,
      z,
      [
        [y - 0.017 * k, 0.182 * k],
        [y - 0.009 * k, 0],
      ],
      7,
    );
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + 0.176,
        dx = k * sin(a),
        dz = k * cos(a);
      f.beam(
        m.iron,
        p(x + dx * 0.145, y - 0.139 * k, z + dz * 0.145),
        p(x + dx * 0.214, y + 0.154 * k, z + dz * 0.214),
        0.034 * k,
      );
    }
    flame(f, m, p, x, y - 0.01 * k, z, k);
    registerFire(m, p, x, y + 0.109 * k, z, 3.836 * k, 1.26);
    f.glow(...p(x, y + 0.186 * k, z), m.n === 1 ? 0xff6427 : 0xff9736, 1.826 * k, 0.472);
  }

  function pier(f, m, p, w, spring, height, rng, broken = false) {
    const h = min(height - 0.703, spring - 0.234),
      d = w * 0.987;
    const c = m.n === 1 ? m.bronzed : m.block;
    f.box(m.dark, ...p(0, -3.39), w * 1.153, 6.411, d * 1.147, 0, p.a);
    f.box(c, ...p(0, (height - 0.42) * 0.5), w, height + 0.42, d, 0, p.a);
    for (const y of [-0.139, h]) {
      f.box(m.lining, ...p(0, y - 0.091), w * 1.087, 0.224, d * 1.069, 0, p.a);
      f.box(m.stone, ...p(0, y + 0.093), w * 1.162, 0.144, d * 1.166, 0, p.a);
      f.box(m.n === 1 ? m.brim : m.lintel, ...p(0, y + 0.176), w * 1.207, 0.081, d * 1.192, 0, p.a);
    }
    for (const s of sides) {
      const x = s * w * 0.333;
      f.box(m.stone, ...p(x, h * 0.527, d * 0.539), w * 0.179, h, d * 0.217, 0, p.a);
      f.box(m.lining, ...p(x, 0.327, d * 0.551), w * 0.249, 0.438, d * 0.268, 0, p.a);
      f.box(m.lintel, ...p(x, h - 0.212, d * 0.545), w * 0.221, 0.134, d * 0.249, 0, p.a);
    }
    if (height > 1.982) {
      const top = max(0.483, height - h - 0.491);
      f.box(m.stone, ...p(0, h + 0.302 + top * 0.5, d * 0.463), w * 0.416, top, d * 0.267, 0, p.a);
      f.box(m.lining, ...p(0, height - 0.129), w * 1.104, 0.212, d * 1.113, 0, p.a);
    }
    if (broken) {
      for (let j = 0; j < 4; j++) {
        const x = w * (rng() - 0.5) * 0.73,
          z = d * (rng() - 0.5) * 0.73;
        splinter(
          f,
          j === 1 ? m.lintel : m.stone,
          p,
          x,
          z,
          w * (0.153 + 0.279 * rng()),
          d * (0.171 + 0.21 * rng()),
          w * (0.094 + rng() * 0.451),
          rng,
          height - 0.136,
        );
      }
    } else {
      f.box(m.n === 2 ? m.snow : m.lintel, ...p(0, height + 0.031), w * 1.169, 0.117, d * 1.167, 0, p.a);
      profile(
        f,
        m.n === 1 ? m.char : m.stone,
        p,
        0,
        0,
        [
          [height + 0.079, w * 0.474],
          [height + w * 0.304, w * 0.381],
          [height + w * 0.435, w * 0.381],
          [height + w * 1.307, w * 0.048],
        ],
        5,
      );
    }
  }
  function niche(f, m, p, x, sill, w, h, depth) {
    const q = p.offset(x, depth);
    const dark = m.wall(0, 0x484142);
    course(f, dark, q, w, 0, sill, 0, 0.443, 0.662);
    polygon(f, dark, [q(-w, sill), q(w, sill), q(0, sill + h)]);
    for (const s of sides) f.box(m.lining, ...q(s * w, sill * 0.5, 0.021), w * 0.181, sill, 0.144, 0, q.a);
    lancet(f, m.stone, q.offset(0, 0.099), sill, w, h, w * 0.153, 0.125, 5, { open: true });
  }
  function bayWall(f, m, p, run, spring, rise, w, rng, options = {}) {
    const crown = spring + rise;
    const sill = options.sill ?? -0.323;
    const high = m.n === 1 ? m.rust : m.lintel;
    const low = m.n === 1 ? m.iron : m.chiseled;
    const left = options.left ?? 1,
      right = options.right ?? 1;
    const thickness = w * 0.638;
    const depth = options.depth ?? w * 0.846;
    const arc = p.offset(0, depth * 0.573);
    f.box(m.dark, ...p(0, -4.239), run * 2, 8 + 2 * sill, depth * 0.929, 0, p.a);
    f.box(m.block, ...p(0, sill - 0.831), run * 2, 1.687, depth, 0, p.a);
    f.box(m.stone, ...p(0, sill + 0.063), run * 2, 0.174, depth * 1.048, 0, p.a);
    const riseL = options.tower ?? 1.057;
    for (const sign of sides) {
      const good = (sign === -1 ? left : right) > 0.561;
      const side = p.offset(sign * (run + w * 0.476), 0);
      const h = good ? max(spring + 0.5, spring + rise * riseL * 0.479) : spring + 0.212 + rng() * 0.55;
      pier(f, m, side, w, spring, h, rng, !good || options.fractured);
      if (h > 2.842 && run > 1.933) {
        niche(f, m, side, 0, spring * 0.548, w * 0.158, spring * 0.251, w * 0.517);
      }
    }
    const voussoir = { left, right, wrap: true, chisel: high, blocks: m.n !== 1 };
    lancet(f, low, arc, spring, run, rise, thickness, depth, 9, voussoir);
    lancet(
      f,
      m.lining,
      arc.offset(0, 0.066),
      spring,
      run + thickness * 0.713,
      rise + thickness * 0.754,
      thickness * 0.4,
      depth + 0.073,
      9,
      { left, right, wrap: true },
    );
    const rib = p.offset(0, depth * 0.619 + 0.103);
    lancet(f, high, rib, spring, run - 0.092, rise - 0.109, thickness * 0.327, depth + 0.193, 9, {
      left,
      right,
      open: true,
      chisel: low,
      soffit: m.n === 1 ? m.char : m.block,
    });
    lancet(f, high, rib, spring, run + thickness * 0.759, rise + thickness * 0.795, thickness * 0.117, 0, 9, {
      left,
      right,
    });
    for (const v of [depth * 0.419, -depth * 0.318]) {
      lancet(
        f,
        m.n === 1 ? m.rust : m.stone,
        p.offset(0, v),
        spring,
        run - 0.143,
        rise - 0.162,
        0.094,
        0.102,
        9,
        { left, right, chisel: m.n === 1 ? m.brim : m.lintel },
      );
    }
    if (left >= 1 && right >= 1) {
      shard(f, high, p, 0, crown + thickness * 0.49, depth * 0.651, w * 0.21, thickness * 0.763, 0.188);
      f.box(m.lining, ...p(0, crown + thickness * 1.069), w * 0.688, 0.23, depth * 0.937, 0, p.a);
      profile(
        f,
        m.stone,
        p,
        0,
        0,
        [
          [crown + thickness * 1.073, w * 0.241],
          [crown + thickness * 1.797, w * 0.088],
        ],
        6,
      );
    }
    if (m.n === 2) {
      lancet(
        f,
        m.snow,
        arc.offset(0, 0.017),
        spring,
        run + thickness * 1.087,
        rise + thickness * 1.143,
        thickness * 0.146,
        depth * 0.914,
        8,
        { left, right, wrap: true, open: true },
      );
    }
  }
  // Side aisles under the elevated galleries, viewed through broken
  // wall sections from the playable floor. The rear is never a flat sky.
  function sideAisle(f, m, p, rng) {
    const base = -0.419;
    const dark = m.n === 1 ? m.bronzed : m.dark;
    const r = 1.404;
    const spring = 1.216 + 0.673 * rng();
    const height = spring + 1.884;
    f.box(dark, ...p(0, -3.675), 3.064, 6.509, 1.073, 0, p.a);
    f.box(m.lining, ...p(0, base), 3.081, 0.216, 1.146, 0, p.a);
    for (const s of sides) {
      const h = s * 0.97 > 0 ? spring + 0.36 : spring + 0.82;
      f.box(m.block, ...p(s * r, (h + base) / 2), 0.393, h - base, 0.944, 0, p.a);
      f.box(m.stone, ...p(s * r, spring), 0.561, 0.163, 1.013, 0, p.a);
    }
    const end = rng() > 0.367 ? 1 : 0.316;
    lancet(f, m.stone, p.offset(0, 0.433), spring, r - 0.253, height - spring, 0.283, 0.806, 7, {
      right: end,
      left: end === 1 ? 1 : 0.521,
      wrap: true,
      chisel: m.lintel,
    });
    if (end === 1)
      lancet(f, m.lining, p.offset(0, 0.464), spring, r - 0.127, height - spring + 0.119, 0.072, 0, 7);
  }
  function brokenSpan(f, m, p, rng) {
    // A missing graph edge is an unfinished high abutment. Never put a
    // rail or an unbroken horizontal shape across the traversable gap.
    const w = 0.738;
    const left = rng() > 0.5;
    for (const s of sides) {
      const x = s * (1.036 + rng() * 0.322);
      const q = p.offset(0, x);
      f.box(m.dark, ...q(0, -3.591), 2.917, 6.623, w, 0, q.a);
      f.box(m.stone, ...q(0, -0.277), 3.216, 0.262, w + 0.059, 0, q.a);
      for (let i = 0; i < 5; i++) {
        const x = -1.24 + 0.619 * i;
        const high = rng() * 0.439 + 0.169;
        splinter(f, m.stone, q, x, 0, w * 0.62, w * 0.464, high, rng, -0.209);
      }
      if (left === s > 0) f.box(m.lining, ...q(1.203, 0.163), 0.342, 0.773, 0.253, 0, q.a);
    }
  }

  function dress(f, m, p, rng, b) {
    if (m.n === 0) cloister(f, m, p, rng, b);
    if (m.n === 1) furnace(f, m, p, rng, b);
    if (m.n === 2) scriptorium(f, m, p, rng, b);
  }
  function relics(f, m, t) {
    for (const r of t.rooms) {
      const rng = random(t.seed + 397 * r.id + 49008);
      for (let i = 0; i < 4; i++) {
        const a = pi / 4 + (i * pi) / 2;
        const p = bay(r.x, r.z, a).offset(0, (half - 0.665) * Math.SQRT2);
        if (m.n === 0) weeds(f, m, p, rng);
        if (m.n === 1) crucible(f, m, p, rng);
        if (m.n === 2) shattered(f, m, p, rng);
      }
    }
  }

  // Roots, hanging growth and split trees in the old stag sanctuary.
  function frond(f, m, p, x, y, z, k, rng) {
    for (let i = 0; i < 6; i++) {
      const a = 1.648 * i + 0.236 * rng();
      const u = 0.376 + 0.624 * rng(),
        w = k * 0.064;
      const dx = k * sin(a),
        dz = k * cos(a);
      const stalk = p(x, y, z);
      const end = p(x + dx * 0.656 * u, y + k * u * (0.435 + sin(3.71 * i) * 0.361), z + dz * 0.691 * u);
      const cx = x + 0.38 * dx * u,
        cz = z + 0.371 * dz * u;
      const left = p(cx + w * cos(a), y + k * 0.594 * u, cz - w * sin(a));
      const right = p(cx - w * cos(a), y + k * 0.651 * u, cz + w * sin(a));
      const leaf = choose(m.leaf, rng);
      polygon(f, leaf, [stalk, left, end], undefined, [0.57, 0.864, 1.184]);
      polygon(f, leaf, [stalk, end, right], undefined, [0.49, 1.167, 1.464]);
    }
  }
  function moss(f, m, p, x, y, z, k, rng) {
    const reed = m.plate(2, [0xb8af61, 0xb0934e, 0xdbc976][floor(3 * rng())], 1.123);
    f.sweep(
      reed,
      [
        p(x - 0.245 * k, y, z, 0.076 * k),
        p(x - 0.071 * k, y + 0.117 * k, z + 0.066 * k, 0.141 * k),
        p(x + 0.143 * k, y + 0.052 * k, z + 0.044 * k, 0.123 * k),
        p(x + 0.315 * k, y - 0.121 * k, z + 0.067 * k, 0.038 * k),
      ],
      5,
    );
    for (let j = -2; j <= 2; j++) {
      const u = x + 0.126 * j * k;
      const d = (0.148 + 0.957 * rng() ** 2) * k;
      const h = y - 0.02 * k,
        w = 0.051 * k;
      const a = p(u - w, h + 0.057 * k, z + 0.116 * k),
        b = p(u + w, h + 0.06 * k, z + 0.116 * k);
      const tip = p(u + 0.062 * k * sin(j), h - d, z + 0.236 * k);
      polygon(f, reed, [a, b, tip], undefined, [0.929, 1.106, 0.612]);
      if (j === 1 || rng() > 0.628) {
        f.sweep(
          choose(m.leaf, rng),
          [
            p(u, h + 0.08 * k, z + 0.179 * k, 0.021 * k),
            p(u - 0.063 * k, h - d * 0.438, z + 0.192 * k, 0.018 * k),
            p(u + 0.037 * k, h - d * 1.091, z + 0.194 * k, 0.007 * k),
            p(u + 0.023 * k, h - d * 1.241, z + 0.211 * k, 0.001 * k),
          ],
          3,
        );
      }
    }
  }
  function weeds(f, m, p, rng) {
    const mossy = m.plate(2, 0xb5b45f);
    const x = (rng() - 0.5) * 0.447;
    f.sweep(
      m.root,
      [
        p(-0.793, 0.021, 0.428, 0.047),
        p(-0.343, 0.356, 0.414, 0.131),
        p(0.069, 0.252, 0.581, 0.177),
        p(0.413, 0.12, 0.456, 0.094),
        p(0.687, -0.223, 0.463, 0.061),
        p(0.763, -0.66, 0.482, 0.012),
      ],
      6,
    );
    splinter(f, mossy, p, x, 0.618, 0.412, 0.322, 0.389, rng, -0.084);
    moss(f, m, p, x, 0.31, 0.456, 0.606, rng);
    frond(f, m, p, x, 0.216, 0.538, 0.702, rng);
    frond(f, m, p, x - 0.391, 0.183, 0.317, 0.359, rng);
    if (rng() < 0.364) {
      const q = p.offset(0.327, 0.534, -0.06);
      f.sweep(
        m.root,
        [
          q(0, 0.184, 0.032, 0.132),
          q(-0.144, 0.496, 0.035, 0.083),
          q(-0.041, 0.827, 0.098, 0.057),
          q(0.127, 1.002, 0.167, 0.029),
          q(0.116, 1.188, 0.249, 0.002),
        ],
        5,
      );
      f.sweep(
        m.wood,
        [q(-0.143, 0.53, 0.042, 0.028), q(-0.321, 0.766, 0.121, 0.023), q(-0.453, 0.847, 0.253, 0.001)],
        4,
      );
    }
  }
  function rook(f, p, x, y, z, k) {
    // A perched jackdaw. Paired leg, back, head and tapered primaries.
    const plumage = 0x182023;
    const pt = (u, h, v, r) => p(x + u * k, y + h * k, z + v * k, r === undefined ? undefined : r * k);
    for (const s of sides)
      f.beam(0x3c3026, pt(-0.014, 0.02, s * 0.034), pt(-0.043, 0.129, s * 0.037), 0.012 * k);
    f.sweep(
      plumage,
      [
        pt(-0.244, 0.03, 0, 0.009),
        pt(-0.111, 0.122, 0, 0.052),
        pt(0, 0.184, 0, 0.098),
        pt(0.061, 0.248, 0, 0.067),
        pt(0.091, 0.302, 0, 0.067),
        pt(0.122, 0.313, 0, 0.039),
      ],
      6,
    );
    for (const s of sides) {
      polygon(f, 0x323a3e, [
        pt(-0.184, 0.074, s * 0.025),
        pt(0.046, 0.224, s * 0.087),
        pt(-0.061, 0.224, s * 0.071),
      ]);
      polygon(f, 0x463f35, [pt(0.128, 0.279, s * 0.034), pt(0.218, 0.287, 0), pt(0.117, 0.32, 0)]);
    }
  }
  function thorn(f, m, p, k, rng, crow = false) {
    const drift = 0.043 * sin(p(0, 0)[0] * 5.187 + p(0, 0)[2] * 3.77);
    const at = (x, y, z, w) =>
      p(
        (x + drift * y * y * 0.659) * k,
        y * k,
        (z + 0.191 * drift * y) * k,
        w === undefined ? undefined : w * k,
      );
    const bark = m.root;
    const trunk = [
      [0, -0.711, 0, 0.497],
      [0.161, 0.21, 0.074, 0.376],
      [-0.033, 1.512, 0.036, 0.292],
      [0.483, 2.346, 0.147, 0.244],
      [0.39, 3.163, 0.091, 0.171],
      [0.971, 4.011, 0.078, 0.121],
      [0.916, 4.491, 0.109, 0.077],
      [1.234, 5.188, 0.091, 0.041],
      [1.176, 5.623, 0.153, 0.004],
    ];
    f.sweep(
      bark,
      trunk.map((a) => at(...a)),
      8,
    );
    for (const s of sides) {
      f.sweep(
        m.wood,
        trunk
          .slice(0, -2)
          .map(([x, y, z, r]) => at(x + r * (s * 0.6 + 0.21 * sin(y)), y, z + r * 0.711, r * 0.14)),
        4,
      );
      for (let j = 0; j < 2; j++) {
        f.sweep(
          bark,
          [
            at(0, 0.644, 0.041, 0.148),
            at(s * 0.412, 0.033, 0.061 * j, 0.207),
            at(s * (0.702 + 0.17 * j), -0.175, 0.13, 0.114),
            at(s * 1.053, -0.571, 0.277, 0.027),
          ],
          6,
        );
      }
    }
    function fork(x, y, z, a, length, rad, order) {
      a += drift * 7.316 * cos(x * 7.1 + y + order * 0.786);
      const lean = sin(a) * length,
        rise = cos(a) * length;
      const v = (rng() - 0.5) * 0.269;
      const mid = [x + lean * 0.493, y + rise * 0.568, z + v];
      const kink = [x + lean * 0.747, y + rise * 0.802 + 0.188 * (rng() - 0.5), z + v * 0.54];
      const end = [x + lean, y + rise, z + v * 0.841];
      f.sweep(
        bark,
        [at(x, y, z, rad), at(...mid, rad * 0.697), at(...kink, rad * 0.39), at(...end, 0.009)],
        order ? 5 : 3,
      );
      if (order) {
        const d = rng() > 0.381 ? -1 : 1;
        fork(
          ...mid,
          a + d * (0.416 + rng() * 0.61),
          length * (0.453 + 0.225 * rng()),
          rad * 0.443,
          order - 1,
        );
        fork(
          ...kink,
          a - d * (0.71 + rng() * 0.421),
          length * (0.317 + 0.176 * rng()),
          rad * 0.317,
          order - 1,
        );
      }
    }
    fork(-0.014, 1.572, 0.052, -1.131, 1.592, 0.138, 2);
    fork(0.472, 2.36, 0.153, 1.349, 1.738, 0.137, 2);
    fork(0.421, 3.152, 0.171, -0.736, 1.944, 0.135, 2);
    fork(0.956, 4.186, 0.118, 0.642, 1.559, 0.076, 1);
    if (crow) rook(f, p, (0.489 + drift * 2.414 ** 2 * 0.659) * k, 2.423 * k, 0.139 * k, 0.883 * k);
    moss(f, m, p, (0.083 + drift * 1.479 ** 2 * 0.659) * k, 1.479 * k, 0.21 * k, 0.627 * k, rng);
    moss(f, m, p, (0.431 + drift * 2.286 ** 2 * 0.659) * k, 2.286 * k, 0.183 * k, 0.624 * k, rng);
  }
  function ivy(f, m, p, x, y, z, k, rng) {
    // Short woody stems alternate leaves down the inner arch. Placing
    // the first knot above the soffit keeps it rooted on broken arches.
    const bark = m.plate(2, 0x6e7442);
    const color = m.plate(2, [0xc9b46b, 0xb0be65, 0xb79c43][Math.floor(3 * rng())], 1.37);
    const lean = (rng() - 0.5) * 0.249;
    function at(t, dx, dz, r) {
      const u = x + k * (lean * t + 0.041 * sin(t * 11.13 + k) + dx);
      const v = z + k * (0.053 * sin(t * 8.27) - 0.108 * t + dz);
      return p(u, y + k * (0.081 - t), v, r === undefined ? undefined : r * k);
    }
    f.sweep(
      bark,
      [
        at(0, 0, 0, 0.026),
        at(0.243, 0, 0, 0.017),
        at(0.54, 0, 0, 0.014),
        at(0.747, 0, 0, 0.012),
        at(1, 0, 0, 0.002),
      ],
      4,
    );
    for (let j = 1; j < 8; j++) {
      const t = j * 0.109,
        s = j % 2 ? 1 : -1,
        w = 0.156 - 0.124 * t;
      const a = at(t, 0, 0),
        b = at(t + 0.062, w * s, 0.019),
        c = at(t + 0.156, w * s * 0.986, 0.042);
      const tip = at(t + 0.221, w * s * 0.439, 0.062);
      polygon(f, color, [a, b, tip], undefined, [0.628, 1.391, 1.073]);
      polygon(f, color, [a, at(t + 0.067, -w * s * 0.296, 0.044), c], undefined, [0.407, 0.836, 0.771]);
    }
  }
  function cloister(f, m, p, rng, b) {
    const { inside, run, rise, spring, w, left, right, index, south } = b;
    const depth = inside ? 0.933 : w * 0.846;
    const outer = run + w * 0.48;
    for (const s of sides) {
      const x = s * outer;
      const lip = s === -1 ? left : right;
      f.sweep(
        m.root,
        [
          p(x - 0.197, -0.22, depth * 0.601, 0.131),
          p(x + 0.119, 0.423, depth * 0.576, 0.113),
          p(x - 0.061, spring * 0.714, depth * 0.649, 0.089),
          p(x + 0.186, spring + 0.106, depth * 0.631, 0.041),
          p(x + 0.053, spring + 0.422, depth * 0.617, 0.007),
        ],
        6,
      );
      moss(f, m, p, x, spring + 0.025, depth * 0.637, inside ? 0.58 : 0.817, rng);
      const radius = (run * run + rise * rise) / (2 * run);
      const angle = Math.acos((radius - run) / radius);
      const count = inside ? 5 : 8;
      for (let i = 0; i < count; i++) {
        const a = angle * lip * ((i + 0.164 + 0.615 * rng()) / count);
        const u = (radius + w * 0.542) * cos(a) - radius + run;
        const y = spring + (radius + w * 0.542) * sin(a);
        const v = depth * 0.652;
        const k = (inside ? 0.561 : 0.924) * (0.632 + 0.834 * rng());
        moss(f, m, p, s * u, y, v, k, rng);
        if (i % 2 === 0) frond(f, m, p, s * u, y + w * 0.121, v - 0.172, k * 0.747, rng);
      }
      const droop = random(index * 17129 + 19591 * s + 17941);
      const fall = inside ? 2 : 4;
      for (let j = 1; j <= fall; j++) {
        const u = (j + 0.067 - 0.446 * droop()) / (fall + 0.471);
        const a = angle * u * lip;
        const dx = (radius - 0.056) * cos(a) - radius + run;
        const y = spring + (radius - 0.056) * sin(a);
        const length = (inside ? 0.571 : 1.107) * (0.281 + 0.944 * droop());
        ivy(f, m, p, s * dx, y, (droop() - 0.129) * depth * 0.619, length, droop);
      }
      if (!inside) {
        const post = p.offset(x, -0.094);
        if (index % 2 === 0) {
          f.sweep(m.brim, [post(0, spring + 0.38, 0.418, 0.037), post(0, spring + 0.184, 1.083, 0.033)], 4);
          chain(f, m, post, [0, spring + 0.18, 1.073], [0, spring - 1.175, 1.061], 0.023, 10, m.iron, 1.174);
        }
        if (s < 0 || index % 3 === 1)
          thorn(
            f,
            m,
            p.offset(s * 2.296, -0.394, s < 0 ? 0 : pi),
            south ? 0.971 : 0.99 + 0.421 * rng(),
            rng,
            index % 2 === 0,
          );
      }
    }
    if (inside) {
      if (index !== 1) thorn(f, m, p.offset(index % 2 ? 0.536 : -0.531, -0.354), 0.548, rng, index === 3);
      if (index === 1) chain(f, m, p, [-1.783, 1.51, 0.147], [1.798, 1.63, 0.347], 0.798, 21, m.brim);
      for (const s of sides) frond(f, m, p, s * 0.684, -0.983, 0.101, 1.175, rng);
    } else if (left === 1 && right === 1) {
      const length = 2.192 + rng() * 1.409;
      const y = spring + rise - 0.096;
      chain(f, m, p, [0, y, 0.278], [0, y - length, 0.325], 0.041, 14, m.char, 1.19);
      f.box(m.brim, ...p(0, y - length - 0.047, 0.328), 0.173, 0.119, 0.184, 0, p.a);
      if (index === 1) wildCenser(f, m, p.offset(0, 0.326), y - length - 0.038);
    }
  }

  // The chainworks. Iron is washed with cold soot at the top; only the
  // fire mouths, open pots and the falling iron itself burn from within.
  function crucible(f, m, p, rng) {
    const u = rng();
    if (u < 0.484) {
      const h = 0.193 + 0.371 * rng();
      profile(
        f,
        m.char,
        p,
        0,
        0.637,
        [
          [-0.481, 0.337],
          [-0.039, 0.466],
          [h, 0.387],
          [h + 0.011, 0.298],
          [h - 0.167, 0.263],
        ],
        8,
      );
      profile(
        f,
        m.rust,
        p,
        0,
        0.637,
        [
          [h - 0.139, 0.409],
          [h - 0.067, 0.42],
        ],
        8,
      );
      profile(
        f,
        m.brim,
        p,
        0,
        0.637,
        [
          [h - 0.031, 0.407],
          [h + 0.018, 0.402],
        ],
        8,
      );
      profile(
        f,
        m.hot(1, 0xff9b32, 2.4),
        p,
        0,
        0.637,
        [
          [h - 0.033, 0.31],
          [h - 0.017, 0],
        ],
        8,
      );
      for (const s of sides) f.box(m.iron, ...p(s * 0.399, h - 0.109, 0.631), 0.156, 0.14, 0.204, 0, p.a);
      for (let i = 0; i < 5; i++) {
        const x = (rng() - 0.5) * 0.431;
        splinter(
          f,
          i === 1 ? m.hot(5, 0xff7e18) : m.char,
          p,
          x,
          0.563 + rng() * 0.169,
          0.103,
          0.107,
          0.157 * rng(),
          rng,
          h - 0.034,
        );
      }
      registerFire(m, p, 0, h, 0.638, 2.076, 0.88);
    } else {
      const post = p.offset(0.329, 0.559);
      f.box(m.bronzed, ...p(0, 0.104, 0.713), 1.179, 0.33, 0.482, 0, p.a);
      f.box(m.char, ...post(0, 0.296), 0.176, 1.127, 0.19, 0, p.a);
      f.box(m.brim, ...post(0, 0.718), 0.214, 0.095, 0.22, 0, p.a);
      chain(f, m, p, [0.32, 0.668, 0.373], [-0.662, 0.368, 0.486], 0.376, 9, m.brim, 1.13);
      f.box(m.iron, ...p(-0.608, 0.108, 0.571), 0.216, 0.636, 0.194, 0, p.a);
    }
  }
  // One indexed draw per bank of wheels. Their positions and normals
  // turn together about the horizontal spindle. No per-frame traversal
  // or updates to the software plan's cached shadow map are required.
  function rotor(m) {
    const paint = m.metal.clone();
    paint.name = "windlass";
    paint.customProgramCacheKey = () => "kiln-shaft";
    paint.onBeforeCompile = (shader, renderer) => {
      m.metal.onBeforeCompile(shader, renderer);
      shader.uniforms.machineTime = m.motion;
      shader.vertexShader =
        `
        attribute vec4 spindle;
        uniform float machineTime;
        vec3 ratchet(vec3 d,vec3 axis,vec2 phase){
          return phase.x*d+phase.y*cross(axis,d)+axis*dot(axis,d)*(1.-phase.x);
        }
      ` +
        shader.vertexShader
          .replace(
            "#include <beginnormal_vertex>",
            `
        #include <beginnormal_vertex>
        vec3 axle=vec3(sin(spindle.w),0.,cos(spindle.w));
        float stepAt=fract(abs(dot(spindle.xyz,vec3(.391,.621,.717))));
        float drive=(.293+.372*stepAt)*machineTime;
        drive+=.039*sin(5.*drive);
        drive=stepAt>.5?drive:-drive;
        vec2 wheel=vec2(cos(drive),sin(drive));
        objectNormal=ratchet(objectNormal,axle,wheel);
      `,
          )
          .replace(
            "#include <begin_vertex>",
            `
        #include <begin_vertex>
        transformed=spindle.xyz+ratchet(transformed-spindle.xyz,axle,wheel);
      `,
          )
          .replace("shaftWorld=(modelMatrix*vec4(position,", "shaftWorld=(modelMatrix*vec4(transformed,");
    };
    return paint;
  }
  function windlass(f, m, p, y, r, n = 18) {
    const material = (m.rotor ??= rotor(m));
    const paint = (c) => ({ ...c, material });
    const local = {
      iron: paint(m.iron),
      brim: paint(m.brim),
      char: paint(m.char),
      brass: paint(m.brass),
      rust: paint(m.rust),
      plate: (...args) => paint(m.plate(...args)),
    };
    flywheel(f, local, p, y, r, n);
    const b = f.parts.get(material);
    const axles = (b.axles ??= []);
    const [x, , z] = p(0, y);
    for (let i = axles.length / 4; i < b.p.length / 3; i++) axles.push(x, y, z, p.a);
  }
  function flywheel(f, m, p, y, r, n) {
    // The outer rim, flanges, hub and teeth all have actual thickness.
    const iron = m.plate(0, 0xdee3e3, 1.38);
    const step = tau / n;
    const at = (a, k, v) => p(sin(a) * r * k, y + r * k * cos(a), r * v);
    for (const v of [-0.095, 0.095]) {
      seal(f, m.char, p, y, r * v, r, 0.14 * r, n);
      seal(f, m.brim, p, y, r * (v * 1.1), r * 0.893, 0.029 * r, n);
      seal(f, iron, p, y, r * v, r * 0.352, r * 0.351, 10);
    }
    for (let j = 0; j < n; j++) {
      const a = j * step;
      f.face(m.iron, [at(a, 1, -0.102), at(a, 1, 0.102), at(a + step, 1, 0.102), at(a + step, 1, -0.102)]);
      f.face(m.rust, [
        at(a, 0.867, -0.102),
        at(a, 0.867, 0.102),
        at(a + step, 0.867, 0.102),
        at(a + step, 0.867, -0.102),
      ]);
      f.beam(m.rust, at(a, 0.974, 0), at(a, 1.087, 0), r * 0.155, r * 0.143);
      if (j % 3 === 0) f.beam(iron, at(a, 0.217, 0), at(a, 0.913, 0), r * 0.116, r * 0.136);
      if (j % 2)
        shard(
          f,
          m.brim,
          p,
          r * 0.931 * sin(a),
          y + r * 0.931 * cos(a),
          0.103 * r,
          0.048 * r,
          0.048 * r,
          0.041 * r,
        );
    }
    f.rod(iron, ...p(0, y), 0.337 * r, 0.602 * r, 0.337 * r, pi * 0.5, 0, p.a);
    seal(f, m.brass, p, y, 0.305 * r, 0.173 * r, 0.036 * r, 8);
  }
  function smokestack(f, m, p, x, y, z, h, k, rng) {
    if (y + h > 3.9) m.stacks.push(p(x, y + h, z, k));
    f.box(m.dark, ...p(x, (y - 6.814) * 0.5, z), 2.116 * k, 6.83 + y, 2.116 * k, 0, p.a);
    profile(
      f,
      m.bronzed,
      p,
      x,
      z,
      [
        [y, k * 1.121, 0.482],
        [y + h * 0.254, k * 0.916, 1.019],
        [y + h * 0.833, k * 0.583, 0.829],
        [y + h, k * 0.67, 0.561],
      ],
      9,
    );
    for (const [at, r] of [
      [0.244, 0.977],
      [0.271, 0.949],
      [0.641, 0.754],
      [0.854, 0.658],
      [0.974, 0.69],
    ]) {
      const high = y + h * at;
      profile(
        f,
        at > 0.91 ? m.iron : m.char,
        p,
        x,
        z,
        [
          [high - k * 0.163, k * r],
          [high, k * r],
        ],
        9,
      );
    }
    profile(
      f,
      m.char,
      p,
      x,
      z,
      [
        [y + h, k * 0.671],
        [y + h, k * 0.485],
        [y + h * 0.813, k * 0.457],
      ],
      9,
    );
    if (rng() > 0.48)
      profile(
        f,
        m.hot(1, 0xce572e, 1.327),
        p,
        x,
        z,
        [
          [y + h * 0.828, k * 0.438],
          [y + h * 0.828, 0],
        ],
        9,
      );
  }
  function ironfall(f, m, p, k, drops) {
    const at = (u, h, v, w) => p(k * u, h * k, k * v, w === undefined ? undefined : k * w);
    const pit = m.hot(1, 0xff8a2f, 2.43),
      hot = m.hot(5, 0xffaa3b, 1.467);
    const run = 0.659 * k,
      spring = 1.019 * k;
    f.face(pit, [at(-0.66, 0.1, 0.04), at(0.66, 0.1, 0.04), at(0.66, 1.029, 0.04), at(-0.66, 1.029, 0.04)]);
    polygon(f, hot, [
      at(-0.66, 1.016, 0.04),
      at(0.66, 1.016, 0.04),
      at(0.513, 1.596, 0.04),
      at(0, 1.951, 0.04),
      at(-0.524, 1.592, 0.04),
    ]);
    lancet(f, m.rust, p.offset(0, 0.12 * k), spring, run, 0.869 * k, 0.127 * k, 0.251 * k, 6, {
      wrap: true,
      chisel: m.iron,
    });
    for (const s of sides) {
      const x = s * 0.716;
      f.box(m.iron, ...p(k * x, k * 0.468, 0.122 * k), 0.134 * k, 1.063 * k, 0.271 * k, 0, p.a);
      f.box(m.rust, ...p(k * s * 0.593, 0.099 * k, 0.373 * k), 0.136 * k, 0.293 * k, 0.724 * k, 0, p.a);
      f.box(m.brim, ...p(k * s * 0.779, k * 1.044, 0.21 * k), 0.184 * k, 0.122 * k, 0.188 * k, 0, p.a);
    }
    for (let i = -2; i <= 2; i++) {
      f.box(m.char, ...p(i * k * 0.209, k * 0.743, k * 0.128), 0.044 * k, 1.207 * k, 0.096 * k, 0, p.a);
    }
    f.box(m.char, ...p(0, -0.094 * k, 0.386 * k), 1.424 * k, 0.224 * k, 0.829 * k, 0, p.a);
    if (drops) {
      const count = 6;
      for (let i = -count; i <= count; i++) {
        const u = i * 0.079;
        const q = (j, offset) => {
          const h = j / 5;
          return at(
            u + offset + 0.027 * sin(j * 1.6 + i),
            0.188 - 0.124 * h - h * h * 2.221,
            0.143 + 1.018 * (1 - exp(-2.482 * h)),
            0.047 * (1 - 0.16 * h),
          );
        };
        const side = i % 3 ? pit : hot;
        if (!i || i === 3 || i === -4) {
          f.sweep(
            hot,
            Array.from({ length: 6 }, (_, j) => q(j, 0.036)),
            4,
          );
        }
        for (let j = 0; j < 5; j++) {
          const d = 1 - 0.131 * j;
          const x = q(j, 0),
            z = q(j + 1, 0);
          f.face(
            side,
            [
              x,
              [x[0] + 0.095 * k * cos(p.a), x[1], x[2] - 0.095 * k * sin(p.a)],
              [z[0] + 0.095 * k * cos(p.a), z[1], z[2] - 0.095 * k * sin(p.a)],
              z,
            ],
            undefined,
            [d, d * 0.912, d * 0.816, d * 0.707],
          );
        }
        const left = q(5, 0).slice(0, 3),
          right = q(5, 0.095).slice(0, 3);
        const end = p((u + 0.029 * sin(i)) * k, -6.618, 1.399 * k);
        const lip = p((u + 0.071) * k, -6.618, 1.399 * k);
        f.face(side, [left, right, lip, end], undefined, [0.497, 0.514, 0.047, 0.021]);
      }
      profile(
        f,
        m.char,
        p,
        0,
        1.034 * k,
        [
          [-6.861, 0.883 * k],
          [-1.864 * k, 0.691 * k],
          [-1.767 * k, 0.829 * k],
          [-1.761 * k, 0.663 * k],
        ],
        10,
      );
      profile(
        f,
        hot,
        p,
        0,
        1.034 * k,
        [
          [-1.792 * k, 0.672 * k],
          [-1.853 * k, 0],
        ],
        10,
      );
    }
    registerFire(m, p, 0, 0.899 * k, 0.143 * k, 4.513 * k, 1.689);
    f.glow(...p(0, 0.791 * k, 0.24 * k), 0xff5c17, 3.691 * k, 0.492);
  }
  function furnace(f, m, p, rng, b) {
    const { inside, run, rise, spring, w, left, right, index, south } = b;
    const crown = spring + rise;
    const pivot = run + 0.48 * w;
    const steel = m.plate(0, 0xdbdfdb, 1.832);
    const dx = inside ? 0.596 : 0.789;
    for (const s of sides) {
      const x = s * pivot;
      f.box(m.char, ...p(x, spring * 0.448, dx), w * 0.241, spring * 1.049, 0.171, 0, p.a);
      for (let j = 0; j < 4; j++) {
        const y = spring * (0.13 + j * 0.227);
        f.box(m.rust, ...p(x, y, dx + 0.096), w * 0.324, 0.139, 0.104, 0, p.a);
        shard(f, m.brim, p, x, y, dx + 0.166, 0.056, 0.056, 0.056);
      }
      const limit = s > 0 ? right : left;
      for (let i = 0; i < 6 * limit; i++) {
        const u = i / 6;
        const z = inside ? 0.714 : 0.751;
        const radius = (run * run + rise * rise) / (2 * run);
        const angle = Math.acos((radius - run) / radius) * u;
        shard(
          f,
          m.brim,
          p,
          s * ((radius + w * 0.173) * cos(angle) - radius + run),
          spring + (radius + w * 0.173) * sin(angle),
          z,
          0.076,
          0.066,
          0.132,
        );
      }
    }
    if (inside) {
      if (index === 0 || index === 3) {
        const q = p.offset(-0.016, 0.237);
        f.box(m.char, ...q(0, 0.106, -0.234), 0.208, 2.416, 0.42, 0, q.a);
        windlass(f, m, q, 0.876, 1.256, 18);
        f.box(m.bronzed, ...p(0, -0.388, -0.341), 2.116, 1.24, 0.251, 0, p.a);
        chain(f, m, p, [-0.087, crown + 0.111, 0.073], [-0.053, 1.884, 0.082], 0, 10, m.brim);
      } else {
        const q = p.offset(0, 0.254);
        f.box(m.bronzed, ...q(0, 0.043, -0.368), 2.606, 2.811, 0.614, 0, q.a);
        ironfall(f, m, q, 0.811, true);
        f.box(m.char, ...p(0, 1.591, 0.114), 2.416, 0.184, 0.588, 0, p.a);
        smokestack(f, m, p, 0.266, 1.468, -0.112, 1.382, 0.436, rng);
      }
      return;
    }
    const height = south ? 5.477 : 7.372 + 4.3 * rng();
    for (const side of sides) {
      const x = side * (1.489 + rng() * 0.416);
      const y = -0.533,
        z = -3.229 - 0.962 * rng();
      smokestack(f, m, p, x, y, z, height * (0.72 + 0.483 * rng()), 0.922 + 0.241 * rng(), rng);
      if (side > 0 || index % 3 === 2) {
        smokestack(f, m, p, side * 4.173, 0.531, -5.126, height * 0.814, 0.603, rng);
      }
      const pipe = p.offset(side * 1.467, -2.037);
      f.sweep(
        steel,
        [
          pipe(0, 0.631, 0, 0.181),
          pipe(0, 2.34, 0, 0.188),
          pipe(0.264 * side, 2.677, 0, 0.189),
          pipe(1.823 * side, 2.712, -0.377, 0.184),
          pipe(2.321 * side, 2.244, -0.513, 0.168),
          pipe(2.321 * side, -0.704, -0.571, 0.184),
        ],
        7,
      );
      f.box(m.char, ...p(pivot * side, spring - 0.151, 0.762), 0.121, 0.146, 0.738, 0, p.a);
      chain(f, m, p, [pivot * side, spring - 0.171, 1.007], [pivot * side, 0.126, 1.011], 0.09, 14, m.brim);
    }
    const hood = p.offset(0.105, -1.063);
    f.box(m.bronzed, ...hood(0, -0.971, -0.447), 4.079, 5.912, 0.734, 0, p.a);
    f.box(m.char, ...hood(0, 2.314, -0.45), 3.732, 0.221, 1.148, 0, p.a);
    f.box(m.bronzed, ...hood(0, 2.081, -0.411), 3.117, 0.537, 0.648, 0, p.a);
    if (index % 4 === 0 || index === 1) {
      ironfall(f, m, hood, 1.131, true);
    } else {
      const q = hood.offset(0.841, 0.156);
      windlass(f, m, q, 1.436, 1.324, 21);
      ironfall(f, m, hood.offset(-1.158, 0.023), 0.774, false);
    }
    // A suspended servicing walk behind the nave. Leave visible space
    // between the furnaces and the rails instead of painting a grille.
    const ledge = p.offset(0, -1.947);
    f.box(m.char, ...ledge(0, 3.367), 7.66, 0.148, 1.192, 0, p.a);
    for (let i = -4; i <= 4; i++) {
      const u = 0.936 * i;
      f.box(m.iron, ...ledge(u, 3.837, 0.494), 0.048, 0.941, 0.042, 0, p.a);
      if (i % 2 === 0) {
        f.beam(m.rust, ledge(u, 3.319, 0.51), ledge(u - 0.45, 2.059, -0.21), 0.128);
      }
    }
    f.box(m.iron, ...ledge(0, 4.219, 0.484), 7.567, 0.067, 0.072, 0, p.a);
    f.box(m.rust, ...ledge(0, 3.728, 0.49), 7.567, 0.051, 0.064, 0, p.a);
    if (left === 1 && right === 1) {
      const a = crown - 0.193;
      if (index === 1) liftingBeam(f, m, p, spring, rise);
      else {
        chain(f, m, p, [0, a, 0.167], [0, a - 1.931, 0.214], 0.036, 11, m.brim, 1.171);
        pennon(f, m, p, 0, a - 1.861, 0.171, 0.698, 1.118, m.plate(3, 0xff957c, 2.26), rng);
      }
    }
  }

  // Radiating stone tracery with actual open cusps. The moon, drifting
  // folios and remains of the library can be seen through each lobe.
  function quatrefoil(f, m, p, y, r) {
    const n = 28;
    const point = (i, w, d) => {
      const a = (i * tau) / n;
      const f = cos(a - Math.round(a / (pi * 0.5)) * pi * 0.5);
      const k = 0.608 * f + sqrt(0.503 ** 2 - 0.608 ** 2 * (1 - f * f));
      return p(r * sin(a) * (k + w), y + r * cos(a) * (k + w), r * d);
    };
    for (let i = 0; i < n; i++) {
      const j = i + 1;
      f.face(m.stone, [point(i, 0, 0), point(j, 0, 0), point(j, 0.157, 0), point(i, 0.157, 0)]);
      f.face(m.lining, [point(i, 0, 0), point(j, 0, 0), point(j, 0, -0.17), point(i, 0, -0.17)]);
      f.face(m.lintel, [
        point(i, 0.157, 0),
        point(j, 0.157, 0),
        point(j, 0.157, -0.17),
        point(i, 0.157, -0.17),
      ]);
      f.face(m.brim, [
        point(i, 0.069, 0.024),
        point(j, 0.069, 0.024),
        point(j, 0.103, 0.024),
        point(i, 0.103, 0.024),
      ]);
    }
  }
  function mullions(f, m, p, r, sill, rise, rng, partial) {
    const split = r * 0.478,
      depth = 0.063 * r;
    const spring = sill - 0.083 * r;
    const h = 0.589 * rise;
    const crowns = sill + 0.613 * rise;
    const front = p.offset(0, 0.141);
    if (!partial) {
      quatrefoil(f, m, p.offset(0, 0.212), crowns, 0.378 * r);
      const top = sill + rise,
        bottom = crowns - 0.417 * r;
      f.box(
        m.stone,
        ...p(0, (top + crowns + 0.438 * r) * 0.5, 0.134),
        0.074 * r,
        top - crowns - 0.374 * r,
        depth,
        0,
        p.a,
      );
      f.box(
        m.stone,
        ...p(0, (bottom + spring) * 0.5, 0.134),
        0.118 * r,
        bottom - spring + 0.069 * r,
        depth,
        0,
        p.a,
      );
    }
    f.box(m.stone, ...p(0, spring * 0.491), 0.129 * r, spring * 1.071, depth * 2.147, 0, p.a);
    f.box(m.lining, ...p(0, spring * 0.517, 0.136), 0.039 * r, spring, depth, 0, p.a);
    for (const s of sides) {
      const x = s * (r * 0.483);
      const q = front.offset(x, 0);
      const broken = partial && s === 1;
      const rail = broken ? 0.743 : 1;
      lancet(f, m.stone, q, spring, split * 0.816, h * 0.924, r * 0.103, depth, 6, {
        right: rail,
        left: broken ? 0.314 : partial ? 0.61 : 1,
        wrap: true,
        chisel: m.lintel,
        open: true,
      });
      for (const k of sides)
        f.box(
          m.stone,
          ...q(0.851 * k * split, spring * 0.496, -depth * 0.5),
          0.087 * r,
          spring * 1.042,
          depth,
          0,
          q.a,
        );
      const color = m.plate(0, 0xaca6b9);
      for (const d of [-0.35, 0.35]) {
        const section = broken ? 0.56 : 1;
        f.box(
          color,
          ...q(d * split, (spring + h * 0.615) * section * 0.45, 0),
          r * 0.036,
          (spring + h * 0.615) * section * 1.107,
          depth,
          0,
          q.a,
        );
      }
      for (let j = 0; j < (broken ? 1 : 3); j++) {
        f.box(
          color,
          ...q(0, (j + 0.673) * spring * 0.448, 0),
          split * 1.604,
          r * 0.026,
          depth * 0.744,
          0,
          q.a,
        );
      }
      if (!partial) {
        for (let i = 0; i < 2; i++) {
          const z = (i - 0.5) * split * 0.718;
          lancet(f, m.iron, q.offset(z, 0.011), spring * 0.866, split * 0.343, rise * 0.227, r * 0.032, 0, 4);
        }
        const low = spring + h * 0.649;
        seal(f, m.lintel, q, low, 0.076, r * 0.161, r * 0.033, 12);
        for (const k of [-1, 0, 1]) {
          const y = spring * 0.866;
          f.box(
            m.iron,
            ...q(0.701 * k * split, y * 0.499, 0.011),
            0.036 * r,
            y * 1.043,
            depth * 0.78,
            0,
            q.a,
          );
          if (k) {
            f.beam(
              m.stone,
              q(k * 0.356 * split, y + rise * 0.194, 0.018),
              q(k * 0.087 * r, low - 0.094 * r, 0.069),
              0.041 * r,
            );
          }
        }
        f.box(m.lintel, ...q(0, low + 0.212 * r, 0.039), 0.057 * r, 0.187 * r, 0.064 * r, 0, q.a);
        for (const k of sides)
          f.beam(
            m.lintel,
            q(k * 0.115 * r, low + 0.081 * r, 0.064),
            q(k * 0.184 * r, low + 0.151 * r, 0.048),
            0.043 * r,
          );
      }
      if (!broken) {
        // Fragments of leaded glass survive along the edges only.
        for (let j = 0; j < 3; j++) {
          const a = (j - 1) * split * 0.476;
          const y = 0.068 + 0.036 * rng();
          const top = spring * (0.297 + rng() * 0.492);
          const glass = m.plate(2, 0x839bcf, 0.674 + rng() * 0.432);
          polygon(f, glass, [
            q(a - 0.183 * split, y, -0.069),
            q(a + 0.19 * split, y, -0.069),
            q(a + 0.162 * split, top, -0.069),
            q(a - 0.13 * split, top * 0.691, -0.069),
          ]);
        }
      }
    }
  }
  function leaves(f, m, p, x, y, z, k) {
    const q = p.offset(x, z);
    for (const s of sides) {
      const a = q(0, y, 0.141 * k),
        b = q(0, y, -0.141 * k);
      const c = q(0.187 * s * k, y + 0.048 * k, -0.136 * k),
        d = q(0.187 * s * k, y + 0.051 * k, 0.136 * k);
      f.face(
        m.book,
        [a, b, c, d].map(([x, y, z]) => [x, y - 0.034 * k, z]),
      );
      f.face(m.script, [a, b, c, d], undefined, [0.537, 0.611, 1.172, 1.06]);
      for (let j = 0; j < 6; j++) {
        const u = (j - 2.5) * k * 0.032;
        f.face(j === 5 ? m.rust : m.lining, [
          q(0.028 * s * k, y + 0.013 * k, u),
          q(0.148 * s * k, y + 0.044 * k, u),
          q(0.148 * s * k, y + 0.044 * k, u + 0.007 * k),
          q(0.028 * s * k, y + 0.013 * k, u + 0.007 * k),
        ]);
      }
    }
  }
  function books(f, m, p, w, h, rows, rng, base = 0.271) {
    const oak = Art.tile(0, 0x765449);
    const hues = [0x764d3a, 0x992e27, 0x827d59, 0x5895a1, 0xb57544, 0x7b4f51];
    f.box(m.dark, ...p(0, base - 3.314, -0.112), 2 * w + 0.188, 6.641, 0.816, 0, p.a);
    f.box(m.char, ...p(0, base + h * 0.481, -0.127), 2 * w, h, 0.229, 0, p.a);
    for (const s of sides) {
      f.box(oak, ...p(w * s, base + h * 0.473), 0.133, h + 0.213, 0.394, 0, p.a);
      f.box(m.brim, ...p(w * s, base + 0.137), 0.171, 0.137, 0.418, 0, p.a);
    }
    const pitch = h / rows;
    for (let j = 0; j <= rows; j++) {
      const y = base + j * pitch;
      f.box(j === rows ? m.snow : oak, ...p(0, y), 2 * w + 0.154, 0.076, 0.46, 0, p.a);
      if (j === rows) break;
      let u = -w + 0.101;
      for (let k = 0; k < 27 && u < w - 0.094; k++) {
        const gap = 0.081 + 0.126 * rng();
        const a = u + gap * 0.468;
        if (a + gap * 0.46 > w - 0.069) break;
        u += gap;
        if (rng() < 0.239) continue;
        const rise = (pitch - 0.079) * (0.721 + 0.259 * rng());
        const z = 0.083 + rng() * 0.056;
        const book = m.plate(rng() > 0.27 ? 3 : 4, choose(hues, rng), 2.14);
        f.box(book, ...p(a, y + 0.043 + rise * 0.5, z), gap * 0.907, rise, 0.167, 0, p.a);
        const v = y + 0.041 + rise * 0.79;
        f.face(m.brass, [
          p(a - gap * 0.39, v, z + 0.086),
          p(a + gap * 0.39, v, z + 0.086),
          p(a + gap * 0.39, v + 0.016, z + 0.086),
          p(a - gap * 0.39, v + 0.016, z + 0.086),
        ]);
        if (k % 3 === 0)
          ribbon(f, m.script, p, a - gap * 0.391, a + gap * 0.391, z - 0.07, z + 0.068, y + 0.044 + rise);
      }
    }
    const desk = p.offset(-0.818 * w, 0.261, -0.156);
    f.box(oak, ...desk(0, base + 0.289), 0.252, 0.594, 0.353, 0, desk.a);
    f.box(m.iron, ...desk(0, base + 0.578), 0.584, 0.078, 0.436, 0, desk.a);
    leaves(f, m, desk, 0, base + 0.644, 0.022, 1.279);
  }
  function shattered(f, m, p, rng) {
    const x = (rng() - 0.5) * 0.383;
    profile(
      f,
      m.stone,
      p,
      x,
      0.554,
      [
        [-0.611, 0.446],
        [0.2, 0.434],
        [0.297, 0.498],
        [0.344, 0],
      ],
      7,
    );
    if (rng() > 0.452) {
      let y = 0.352;
      for (let j = 0; j < 3; j++) {
        const q = p.offset(x - 0.039 * j, 0.593, 0.21 + rng() * 0.47);
        f.box(m.book, ...q(0, y), 0.578, 0.091, 0.346, 0, q.a);
        f.box(m.script, ...q(0, y - 0.002), 0.561, 0.069, 0.35, 0, q.a);
        y += 0.098;
      }
      leaves(f, m, p, x, y - 0.011, 0.546, 1.076);
    } else {
      const h = 0.591 + rng() * 0.475;
      f.box(m.stone, ...p(x, h * 0.571, 0.514), 0.537, h, 0.526, 0, p.a);
      f.box(m.snow, ...p(x, h * 1.09, 0.534), 0.568, 0.111, 0.628, 0, p.a);
      for (let j = -2; j <= 2; j++) {
        f.sweep(
          m.snow,
          [
            p(x + j * 0.117, h * 1.071, 0.224, 0.051),
            p(x + j * 0.107, h * 0.551 + 0.189 * rng(), 0.233, 0.001),
          ],
          4,
        );
      }
    }
    f.sweep(
      m.snow,
      [
        p(-0.74, 0.254, 0.389, 0.102),
        p(-0.327, 0.258, 0.398, 0.168),
        p(0.082, 0.284, 0.336, 0.133),
        p(0.601, 0.281, 0.37, 0.143),
      ],
      6,
    );
  }
  function scriptorium(f, m, p, rng, b) {
    const { inside, run, spring, rise, index, left, right } = b;
    mullions(f, m, p, run, spring, rise, rng, min(left, right) < 0.8);
    if (!inside && left === 1 && right === 1 && !b.south) roseWindow(f, m, p, b);
    for (const s of sides) {
      const x = s * (run + 0.164);
      for (let j = 0; j < 7; j++) {
        const u = x + 0.551 * (rng() - 0.5);
        const k = 0.146 + 0.481 * rng();
        f.sweep(
          m.snow,
          [
            p(u, spring + 0.03, 0.569, 0.063),
            p(u + 0.019, spring - k * 0.691, 0.55, 0.017),
            p(u + 0.021, spring - k, 0.597, 0.003),
          ],
          4,
        );
      }
    }
    if (inside) {
      if (index === 0 || index === 2) books(f, m, p.offset(0, 0.304), 1.033, 1.164, 3, rng, -0.841);
    } else {
      const q = p.offset(index % 2 ? 1.396 : -1.229, 1.369, 0.066 * (index - 4));
      books(f, m, q, 1.438, 1.926, 4, rng, -0.214);
      const other = p.offset(index % 2 ? -2.167 : 2.353, -3.424, -0.17);
      f.box(m.dark, ...other(0, -2.378, -0.481), 3.206, 5.671, 1.337, 0, other.a);
      f.box(m.wall(3, 0xb3bfd2), ...other(0, 2.348, -0.792), 2.971, 4.515, 0.826, 0, other.a);
      f.box(m.snow, ...other(0, 4.491, -0.723), 3.127, 0.319, 1.114, 0, other.a);
      if (index % 2 === 0 && left === 1 && right === 1) {
        const flag = p.offset(0, 0.42);
        const top = spring + rise - 0.111;
        chain(f, m, flag, [0, top, 0.02], [0, top - 0.97, 0.049], 0.039, 8, m.iron, 1.047);
        pennon(f, m, flag, 0, top - 0.893, 0.071, 0.611, 1.327, m.plate(4, 0x829bb6, 1.734), rng);
      }
    }
  }

  // What remains of the great halls behind the seal. A censer hangs
  // from the long chain. The hoist rides the high railed gantry. In
  // the library, only the pieces caught in their leading survive.
  function wildCenser(f, m, p, h) {
    profile(
      f,
      m.brim,
      p,
      0,
      0,
      [
        [h, 0.107],
        [h - 0.321, 0.216],
        [h - 0.406, 0.391],
        [h - 0.496, 0.441],
      ],
      7,
    );
    profile(
      f,
      m.char,
      p,
      0,
      0,
      [
        [h - 0.973, 0.46],
        [h - 1.091, 0.445],
        [h - 1.228, 0.33],
        [h - 1.351, 0.051],
      ],
      7,
    );
    profile(
      f,
      m.brass,
      p,
      0,
      0,
      [
        [h - 0.909, 0.46],
        [h - 0.962, 0.487],
        [h - 1.004, 0.452],
      ],
      7,
    );
    profile(
      f,
      m.hot(5, 0xff8531, 1.348),
      p,
      0,
      0,
      [
        [h - 0.481, 0.292, 0.272],
        [h - 0.739, 0.274, 1.492],
        [h - 1.033, 0.332, 0.629],
      ],
      7,
    );
    for (let j = 0; j < 7; j++) {
      const q = p.offset(0, 0, (j * tau) / 7);
      f.beam(m.iron, q(0, h - 0.443, 0.381), q(0, h - 0.987, 0.42), 0.067);
      shard(f, m.brim, q, 0, h - 0.93, 0.431, 0.071, 0.124, 0.076);
    }
    for (const s of sides) {
      f.sweep(
        m.patina,
        [
          p(0.196 * s, h - 0.422, 0, 0.072),
          p(0.476 * s, h - 0.314, 0.058, 0.078),
          p(0.641 * s, h - 0.117, 0.037, 0.061),
          p(0.76 * s, h + 0.24, 0.021, 0.013),
        ],
        5,
      );
      f.sweep(
        m.brim,
        [
          p(0.517 * s, h - 0.279, 0.059, 0.051),
          p(0.894 * s, h - 0.149, 0.062, 0.032),
          p(0.974 * s, h + 0.027, 0.021, 0.002),
        ],
        4,
      );
    }
    registerFire(m, p, 0, h - 0.707, 0, 2.158, 0.731);
  }
  function liftingBeam(f, m, p, spring, rise) {
    const y = spring + rise - 1.43;
    const q = p.offset(0, -0.309);
    // The high bridge carries a spreading bolster at either end.
    for (const s of sides) {
      f.beam(m.char, q(3.461 * s, spring, 0.127), q(1.687 * s, y, 0.126), 0.212, 0.289);
      f.beam(m.iron, q(1.831 * s, spring + 0.091, -0.243), q(3.234 * s, y - 0.314, -0.239), 0.157, 0.113);
      f.box(m.bronzed, ...q(s * 3.522, (y + spring) * 0.5, -0.241), 0.617, y - spring + 0.271, 0.619, 0, q.a);
      f.box(m.rust, ...q(0, y + s * 0.204), 7.394, 0.139, 0.577, 0, q.a);
    }
    f.box(m.char, ...q(0, y), 7.22, 0.434, 0.291, 0, q.a);
    for (let i = -5; i <= 5; i++) {
      const x = 0.625 * i;
      f.box(m.iron, ...q(x, y, 0.157), 0.117, 0.444, 0.052, 0, q.a);
      for (const d of sides) shard(f, m.brim, q, x, y + 0.134 * d, 0.188, 0.063, 0.066, 0.059);
    }
    const line = q.offset(-0.718, 0.486);
    f.box(m.char, ...line(0, y), 1.343, 0.917, 0.541, 0, line.a);
    f.box(m.brim, ...line(0, y - 0.483), 1.517, 0.189, 0.606, 0, line.a);
    windlass(f, m, line.offset(0, 0.345), y, 0.552, 15);
    const bowl = y - 2.195;
    for (const s of sides) {
      chain(
        f,
        m,
        line,
        [0.535 * s, y - 0.391, 0.053],
        [0.814 * s, bowl + 0.011, 0.091],
        0.05,
        10,
        m.iron,
        1.145,
      );
      f.box(m.iron, ...line(0.803 * s, bowl, 0.061), 0.288, 0.274, 0.316, 0, line.a);
      shard(f, m.brass, line, 0.804 * s, bowl, 0.266, 0.101, 0.107, 0.078);
    }
    profile(
      f,
      m.char,
      line,
      0,
      0.057,
      [
        [bowl - 0.576, 0.268],
        [bowl - 0.473, 0.596],
        [bowl - 0.113, 0.803],
        [bowl + 0.143, 0.847],
        [bowl + 0.158, 0.736],
      ],
      10,
    );
    profile(
      f,
      m.rust,
      line,
      0,
      0.057,
      [
        [bowl - 0.123, 0.829],
        [bowl - 0.036, 0.848],
      ],
      10,
    );
    profile(
      f,
      m.iron,
      line,
      0,
      0.057,
      [
        [bowl + 0.101, 0.863],
        [bowl + 0.178, 0.873],
      ],
      10,
    );
    profile(
      f,
      m.hot(1, 0xff9233, 1.673),
      line,
      0,
      0.057,
      [
        [bowl + 0.146, 0.749],
        [bowl + 0.133, 0],
      ],
      10,
    );
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.164,
        z = 0.132 * cos(i * 4.69);
      splinter(
        f,
        m.hot(5, 0xff7914),
        line,
        x,
        z,
        0.214,
        0.211,
        0.317 - 0.161 * cos(3.786 * i),
        random(37701 + i),
        bowl + 0.103,
      );
    }
    registerFire(m, line, 0, bowl + 0.276, 0.059, 3.275, 1.516);
  }
  function roseWindow(f, m, p, b) {
    const { index, spring, rise, run } = b;
    const center = index === 1;
    const q = p.offset(0, 0.136);
    const y = spring + 0.613 * rise,
      r = 0.378 * run;
    const rand = random(131179 + 9631 * index);
    const blue = m.hot(4, 0x98c1f8, 2.456),
      dim = m.hot(4, 0x8598cc, 1.449);
    const warm = m.hot(1, 0xfab961, 1.911),
      white = m.hot(5, 0x89bce9, 0.738);
    const color = [blue, dim, blue, white, dim, blue, warm, dim];
    const n = 32;
    function point(i, d, h = 0) {
      const a = (tau * i) / n,
        c = cos(a - pi * 0.5 * Math.round(a / (pi * 0.5)));
      const radius = 0.608 * c + sqrt(0.503 * 0.503 - 0.608 * 0.608 * (1 - c * c));
      return q(sin(a) * r * d * radius, y + cos(a) * r * d * radius, h);
    }
    for (let j = 0; j < n; j++) {
      const cut = center ? 0.107 : 0.542;
      const high = rand() > cut;
      const low = high && rand() > cut + 0.067;
      const a = point(j - 0.5, 1.019),
        d = point(j + 0.5, 1.019);
      const side = j % 4 === 0;
      const leaf = point(j, (j % 2 ? 0.53 : 0.689) + 0.076 * rand());
      if (high) {
        polygon(f, choose(color, rand), [a, leaf, d], undefined, [0.533, 1.148, 0.944]);
        f.beam(m.iron, a, leaf, 0.019);
        f.beam(m.iron, d, leaf, 0.018);
      }
      if (!low) continue;
      const pivot = point(j, side ? 0.227 : 0.274);
      const l = point(j - 0.498, 0.732),
        k = point(j + 0.498, 0.735);
      polygon(f, side ? warm : dim, [l, pivot, k]);
      polygon(f, j % 8 === 0 ? white : j % 4 ? blue : warm, [pivot, point(j - 1, 0.34), point(j + 1, 0.34)]);
      f.beam(m.char, pivot, leaf, 0.016);
      if (side) f.beam(m.brim, point(j, 0.217, 0.021), point(j, 0.704, 0.021), 0.026);
    }
    if (center) {
      for (let i = 0; i < 8; i++) {
        const a = point(i * 4, i % 2 ? 0.667 : 0.533, 0.063);
        const b = point(i * 4 + 1.679, 0.17, 0.076);
        const c = point(i * 4 - 1.679, 0.17, 0.076);
        polygon(f, i % 2 ? m.brass : white, [c, a, b], undefined, [0.543, 0.921, 1.238]);
        f.beam(m.brim, a, c, 0.029);
      }
      seal(f, m.lintel, q, y, 0.07, 0.19, 0.073, 16);
      seal(f, m.hot(1, 0xffad57, 3.117), q, y, 0.066, 0.128, 0.128, 12);
    }
    // Remnant strips down the two lancets. Preserve the actual gaps
    // between panes. The sky should always be visible in the opening.
    for (const sign of sides) {
      const rail = q.offset(sign * run * 0.483, -0.016);
      for (let i = -2; i < 2; i++) {
        const u = (i + 0.5) * run * 0.1673;
        for (let j = 0; j < 3; j++) {
          if (rand() > (center ? 0.418 : 0.185)) continue;
          const h = (j + 0.673) * (spring - 0.083 * run) * 0.448,
            w = run * 0.083;
          const a = rail(u - w, h),
            c = rail(u + w, h);
          const k = (j === 2 ? -1 : 1) * (0.217 + rand() * 0.597);
          const shard = rail(u + 0.84 * w * (rand() - 0.5), h + k);
          polygon(f, choose(color, rand), [a, c, shard]);
          f.beam(m.char, a, shard, 0.019);
        }
      }
    }
  }

  function shoulders(t, m) {
    const f = new Stonework();
    let seq = 0;
    for (const z of sides)
      for (const x of sides) {
        const rng = random(1891 + t.seed + 59093 * seq);
        // An aisle between two parallel decks. In overhead projection it
        // must clear the *next* bridge, even when the northern span exists.
        const p = bay(x * 8, z * 8 + 2.027, -x * pi * 0.5);
        const run = 1.568,
          w = 0.822,
          spring = 1.362,
          rise = 2.136;
        const broken = seq === 1 || seq === 2;
        const left = broken ? 0.66 : 1,
          right = broken ? 0.208 : 1;
        bayWall(f, m, p, run, spring, rise, w, rng, {
          sill: -1.047,
          left,
          right,
          fractured: seq % 3 === 0,
          depth: 0.933,
        });
        coping(f, m, p, run, spring, rise, w, 0.933, left, right, random(7219 + t.seed + 18191 * seq));
        const xPost = -x * (run + w * 0.481);
        f.box(m.brim, ...p(xPost, 0.818, 0.661), 0.112, 0.118, 0.794, 0, p.a);
        f.beam(m.iron, p(xPost, 0.452, 0.473), p(xPost, 0.82, 0.889), 0.081);
        firecup(f, m, p, xPost, 1.174, 0.92, 1.089);
        for (const face of sides) {
          const ledge = bay(x * (8 + face * 3.178), z * 8);
          for (const s of sides) {
            f.box(m.block, ...ledge(s * 1.787, -3.45), 0.576, 6.943, 0.545);
            f.box(m.lining, ...ledge(s * 1.787, -0.559), 0.669, 0.273, 0.614);
          }
          lancet(f, m.block, ledge.offset(0, 0.231), -1.843, 1.538, 1.848, 0.25, 0.506, 6, {
            wrap: true,
            chisel: m.stone,
            left: face > 0 ? 0.442 : 1,
            right: face > 0 ? 0.726 : 1,
          });
          if (face < 0) {
            for (let j = -3; j <= 3; j++) {
              const u = j * 0.469,
                h = 0.184 + 0.321 * rng();
              f.box(m.stone, ...ledge(u, h * 0.417 - 0.036), 0.395, h, 0.511);
            }
          }
        }
        thurible(f, m, x, z, rng, seq);
        dress(f, m, p, rng, { run, w, spring, rise, left, right, index: seq, inside: true });
        seq++;
      }
    for (const r of t.rooms)
      for (const k of [1, 3]) {
        const b = t.rooms[r.id + k];
        if (!b || (k === 1 && b.z !== r.z) || r.links.includes(b.id)) continue;
        const p = bay((r.x + b.x) / 2, (r.z + b.z) / 2, k === 1 ? pi / 2 : 0);
        brokenSpan(f, m, p, random(t.seed + 311 * r.id + 7163 * b.id));
      }
    relics(f, m, t);
    edges(f, m, t);
    return batch(f, m, "cloister-walk");
  }
  function towers(t, m, side) {
    const f = new Stonework();
    const south = side === 2;
    const range = south ? 34.701 : 25.876;
    const plane = originFrame.offset(0, 0, (-side * pi) / 2);
    for (let j = -1; j <= 1; j++) {
      const index = side * 3 + j + 1;
      const p = plane.offset(j * span, -range);
      const rng = random(t.seed + 16927 + 18311 * index);
      const run = 3.051,
        w = 0.986;
      const spring = south ? 1.949 : 2.434 + 1.237 * rng();
      const rise = south ? 3.811 : 4.477 + 1.188 * rng();
      const left = [2, 4, 9].includes(index) ? 0.452 : 1;
      const right = left < 1 ? 0.673 : index === 6 || index === 11 ? 0.326 : 1;
      const frame = { run, w, spring, rise, left, right, index, inside: false, south };
      bayWall(f, m, p, run, spring, rise, w, rng, { left, right, sill: -0.618, fractured: index % 4 === 1 });
      // Seen edge-on from the courts, these outer arches cast the
      // long broken silhouettes across the gulf.
      coping(
        f,
        m,
        p,
        run,
        spring,
        rise,
        w,
        w * 0.846,
        left,
        right,
        random(5848 + t.seed + 26731 * index),
        true,
      );
      for (const s of sides) {
        const q = p.offset(s * 5.576, -0.354 - rng() * 1.836, -s * 0.21);
        sideAisle(f, m, q, rng);
        const approach = plane.offset(j * span + s * 4.88, -span - half - 0.368);
        const hot = side === 0 && j === 0;
        if (!south) {
          f.box(m.block, ...approach(0, -3.426, -0.976), 0.792, 7.156, 2.518, 0, approach.a);
          f.box(m.stone, ...approach(0, 0.079, -0.993), 0.861, 0.232, 2.553, 0, approach.a);
          f.box(
            m.lining,
            ...approach(0, hot ? 0.778 : 0.441, -0.271),
            0.579,
            hot ? 1.39 : 0.74,
            1.106,
            0,
            approach.a,
          );
          if (hot) {
            f.box(m.lintel, ...approach(0, 1.42, -0.265), 0.693, 0.193, 1.198, 0, approach.a);
            reliquary(f, m, approach, s);
            firecup(f, m, approach, 0, 1.782, 0, 1.467);
          } else {
            f.box(m.stone, ...approach(0, 0.842, -0.266), 0.606, 0.163, 1.089, 0, approach.a);
            if ((index + s) % 4 === 0) firecup(f, m, approach, 0, 1.105, -0.137, 1.061);
          }
        }
      }
      dress(f, m, p, rng, frame);
      apron(f, m, p, frame, random(8293 + t.seed + 30503 * index));
    }
    return batch(f, m, "ruined-" + side, !south);
  }

  // The parapets are often the closest thing to the orthographic lens.
  // Accumulate weather on the outside face without stealing floor space.
  function sedge(f, p, h, w, rng, y = 0.176) {
    for (let j = 0; j < 3; j++) {
      const u = (j - 1) * 0.316 * w,
        d = 0.412 + 0.194 * rng();
      const v = h * (0.663 + 0.419 * rng());
      const lean = 0.236 * w * (rng() - 0.5);
      const plant = Art.leaf(j === 2 && rng() > 0.426 ? 3 : 2, j === 0 ? 0xb5c884 : 0xb8af64);
      f.face(
        plant,
        [
          p(u - w * 0.38, y, d),
          p(u + w * 0.38, y, d - 0.056),
          p(u + w * 0.53 + lean, y + v, d + 0.113),
          p(u - w * 0.516 + lean, y + v * 0.946, d + 0.169),
        ],
        undefined,
        [0.28, 0.279, 1.279, 1.413],
      );
    }
  }
  function drifts(f, m, p, w, h, rng, base = 0) {
    let last = null;
    for (let i = -3; i <= 3; i++) {
      const x = (w * i) / 3;
      const v = h * max(0.347, (1 - i * i * 0.096) * (0.894 + 0.238 * rng()));
      const q = [
        p(x, base + 0.043, 0.079),
        p(x, base + v * 0.754, 0.174),
        p(x, base + v + 0.047, 0.376),
        p(x, base + v * 0.791, 0.623),
        p(x, base + 0.056, 0.758),
      ];
      if (last)
        for (let j = 0; j < 4; j++) {
          const d = j === 0 || j === 3;
          f.face(
            m.snow,
            [last[j], q[j], q[j + 1], last[j + 1]],
            undefined,
            d ? [0.311, 0.407, 0.816, 0.919] : [0.916, 1.203, 1.146, 1.071],
          );
        }
      last = q;
      if (i % 2 === 1 && rng() > 0.37)
        f.sweep(m.snow, [p(x, base + v * 0.827, 0.603, 0.051), p(x - 0.012, base - 0.163, 0.684, 0.007)], 4);
    }
  }
  function patina(f, m, p, rng, open) {
    if (!m.n) {
      const high = 0.262 + 0.181 * rng();
      f.sweep(
        m.root,
        [
          p(-1.089, -0.153, 0.614, 0.052),
          p(-0.549, high, 0.373, 0.101),
          p(-0.224, high + 0.073, 0.164, 0.121),
          p(0.374, 0.337, 0.493, 0.068),
          p(0.801, 0.142, 0.773, 0.011),
        ],
        6,
      );
      moss(f, m, p, 0.086, 0.408, 0.233, 0.573 + 0.349 * rng(), rng);
      sedge(f, p, open ? 0.479 : 0.757, 1.211, rng);
      if (!open) frond(f, m, p, -0.661, 0.327, 0.392, 0.453, rng);
    } else if (m.n === 1) {
      if (rng() < 0.56) {
        const k = 0.463 + rng() * 0.226;
        for (const s of sides) {
          f.box(m.char, ...p(s * 0.812, k * 0.37, 0.434), 0.129, 1.179 * k, 0.146, 0, p.a);
          f.box(m.rust, ...p(s * 0.812, k, 0.434), 0.171, 0.113, 0.173, 0, p.a);
        }
        chain(f, m, p, [-0.812, k, 0.444], [0.812, k, 0.446], k * 0.442, 11, m.iron, 1.059);
      } else {
        f.sweep(
          m.rust,
          [
            p(-0.764, -0.43, 0.512, 0.136),
            p(-0.764, 0.167, 0.512, 0.144),
            p(-0.591, 0.397, 0.512, 0.138),
            p(0.422, 0.397, 0.512, 0.136),
            p(0.743, 0.168, 0.512, 0.133),
            p(0.756, -0.633, 0.512, 0.117),
          ],
          8,
        );
        for (const s of sides)
          f.sweep(m.iron, [p(0.29 * s, 0.397, 0.512, 0.181), p(0.396 * s, 0.397, 0.512, 0.184)], 8);
      }
    } else drifts(f, m, p, 0.784 + rng() * 0.298, 0.357 + rng() * 0.234, rng);
  }
  function edges(f, m, t) {
    for (const room of t.rooms) {
      const rng = random(t.seed + 46171 * room.id + 72149);
      const base = bay(room.x, room.z);
      for (let i = 0; i < 4; i++) {
        const open = room.links.includes(room.id + steps[i]);
        const edge = base.offset(0, 0, i * pi * 0.5);
        if (rng() > 0.383 || !open)
          patina(f, m, edge.offset((3.317 + 0.451 * rng()) * choose(sides, rng), half), rng, open);
        if (!open) {
          if (rng() > 0.3) patina(f, m, edge.offset(1.047 - 1.396 * rng(), half), rng, false);
          if (rng() > 0.426) patina(f, m, edge.offset(-2.038 - 0.903 * rng(), half), rng, false);
        }
      }
    }
  }
  function thurible(f, m, x, z, rng, index) {
    const q = bay(x * 8, z * 8 + 4.669),
      rear = q.offset(0, -4.019, pi);
    f.box(m.block, ...q(0, -2.539, -0.197), 1.249, 8.493, 1.149);
    f.box(m.stone, ...q(0, 1.498, -0.071), 1.391, 0.146, 1.154);
    f.box(m.lining, ...q(0, 0.113, -0.137), 1.496, 0.223, 1.44);
    for (const s of sides) {
      const u = s * 0.551;
      f.box(m.lintel, ...q(u, 0.847, 0.46), 0.154, 1.479, 0.22);
      f.box(m.char, ...q(u, 1.272, 0.463), 0.192, 0.146, 0.275);
      f.box(m.lining, ...q(u, 1.809, 0.092), 0.301, 0.289, 0.579);
      f.box(m.stone, ...q(u, 1.984, 0.103), 0.368, 0.143, 0.666);
    }
    niche(f, m, q, 0, 0.831, 0.349, 0.51, 0.407);
    f.box(m.brim, ...q(0, 1.781, 0.466), 1.564, 0.166, 0.126);
    const ink = m.plate(4, [0x9aac76, 0xe67454, 0x9da1cd][m.n], 1.919);
    // A broken return buttresses the far pier. Mount the roots and
    // shutters on this ledge so they never hang loose over the cleft.
    f.box(m.block, ...rear(0, -2.692, 0.551), 1.326, 6.421, 0.456);
    f.box(m.lining, ...rear(0, 0.476, 0.559), 1.436, 0.235, 0.596);
    f.box(m.n === 2 ? m.snow : m.stone, ...rear(0, 0.594, 0.555), 1.527, 0.092, 0.639);
    for (const s of sides) {
      f.box(m.stone, ...rear(s * 0.564, 1.023, 0.547), 0.197, 1.023, 0.367);
      f.box(m.lining, ...rear(s * 0.549, 1.546, 0.533), 0.263, 0.149, 0.441);
    }
    if (m.n === 2) drifts(f, m, rear.offset(0, 0.174), 0.536, 0.27, rng, 0.584);
    if (!m.n) {
      const vine = m.plate(2, 0xffd869);
      for (const s of sides) {
        f.sweep(
          m.root,
          [
            q(0.052 * s, -0.456, 0.558, 0.094),
            q(0.26 * s, 0.72, 0.619, 0.127),
            q(0.584 * s, 1.144, 0.597, 0.094),
            q(0.692 * s, 1.671, 0.409, 0.068),
            q(0.49 * s, 2.193, 0.132, 0.009),
          ],
          6,
        );
        moss(f, m, q, s * 0.477, 1.967, 0.177, 0.664, rng);
        frond(f, m, q, s * 0.398, 1.773, 0.146, 0.711, rng);
        f.sweep(
          vine,
          [
            q(0.034 * s, 1.994, 0.266, 0.035),
            q(0.361 * s, 2.177, 0.216, 0.035),
            q(0.582 * s, 2.577, 0.039, 0.019),
            q(0.712 * s, 2.662, -0.136, 0.006),
          ],
          5,
        );
        sedge(f, rear.offset(s * 0.439, 0), 0.641, 0.716, rng, 0.592);
      }
      f.sweep(
        m.root,
        [
          q(0, 1.719, 0.021, 0.231),
          q(0.113, 2.174, 0.036, 0.171),
          q(-0.204, 2.687, 0.043, 0.112),
          q(-0.271, 3.18, -0.291, 0.056),
          q(-0.414, 3.294, -0.425, 0.002),
        ],
        6,
      );
      f.sweep(
        m.root,
        [q(-0.207, 2.661, 0.04, 0.11), q(0.173, 2.991, 0.12, 0.057), q(0.661, 3.062, 0.083, 0.013)],
        5,
      );
      if (index % 2 === 1) rook(f, q, 0.281, 3.003, 0.134, 1.073);
      pennon(f, m, q, 0, 1.819, 0.572, 0.566, 0.973, ink, rng);
    } else if (m.n === 1) {
      windlass(f, m, q.offset(0, 0.624), 0.837, 0.612, 12);
      f.box(m.bronzed, ...q(0, 1.953, -0.131), 0.8, 1.18, 0.642);
      profile(
        f,
        m.char,
        q,
        0,
        -0.132,
        [
          [2.303, 0.487],
          [2.479, 0.432],
          [2.738, 0.409],
          [2.763, 0.301],
        ],
        8,
      );
      profile(
        f,
        m.hot(1, 0xffac59, 2.914),
        q,
        0,
        -0.132,
        [
          [2.672, 0.339],
          [2.714, 0],
        ],
        8,
      );
      for (const s of sides) {
        f.sweep(
          m.rust,
          [
            q(0.436 * s, 1.72, 0.038, 0.128),
            q(0.709 * s, 1.796, 0.045, 0.13),
            q(0.897 * s, 1.489, -0.021, 0.11),
            q(0.875 * s, 0.087, -0.104, 0.098),
          ],
          8,
        );
      }
      flame(f, m, q, 0, 2.666, -0.13, 1.408);
      registerFire(m, q, 0, 2.754, -0.131, 2.776, 0.842);
    } else {
      drifts(f, m, q.offset(0, -0.136), 0.812, 0.367, rng);
      profile(
        f,
        m.stone,
        q,
        0,
        0.034,
        [
          [1.622, 0.448],
          [2.137, 0.304],
          [2.223, 0.345],
          [2.716, 0.24],
          [3.396, 0.041],
        ],
        6,
      );
      profile(
        f,
        m.snow,
        q,
        0,
        0.034,
        [
          [2.096, 0.331],
          [2.223, 0.391],
          [2.277, 0.296],
        ],
        6,
      );
      for (const s of sides) {
        f.box(m.snow, ...q(0.551 * s, 2.083, 0.107), 0.373, 0.087, 0.667);
        f.box(m.lintel, ...q(0.373 * s, 1.758, 0.446), 0.082, 0.738, 0.119);
      }
      pennon(f, m, q, 0, 1.815, 0.548, 0.701, 0.993, ink, rng);
      quatrefoil(f, m, q.offset(0, 0.583), 1.409, 0.231);
    }
  }

  // Dress the extrados of the nave and its outer bays. This surface is
  // usually edge-on at street height and fills the gap in plan. Each cap
  // follows the same centres and angular joints as the underlying arch.
  function coping(f, m, p, run, spring, rise, w, depth, left, right, rng, outer = false) {
    const thick = w * 0.638;
    run += thick * 0.713;
    rise += thick * 0.754;
    const radius = (run * run + rise * rise) / (2 * run);
    const axis = radius - run;
    const ro = radius + thick * 0.4;
    const step = Math.acos(axis / ro) / 9;
    const lip = m.n === 1 ? m.char : m.n === 2 ? m.snow : m.lining;
    const face = m.n === 1 ? m.iron : m.n === 2 ? m.lintel : m.stone;
    const veil = m.plate(2, 0xadac62);
    for (const side of sides) {
      const count = Math.round(9 * (side < 0 ? left : right));
      function rim(i, d, z) {
        const a = i * step;
        return p(side * ((ro + d) * cos(a) - axis), spring + (ro + d) * sin(a), z);
      }
      for (let i = 0; i < count; i++) {
        const slash = i === count - 1 && count < 9;
        const x = i + 0.026,
          y = i + 0.969;
        const before = 0.073 + rng() * 0.083,
          after = before + 0.037 * (rng() - 0.4);
        const front = depth * 0.591,
          rear = -depth * 0.451;
        const u = rim(x, before, rear),
          v = rim(x, before, front);
        const a = rim(y, after, front),
          b = rim(y, after, rear);
        const iu = rim(x, -0.063, rear),
          iv = rim(x, -0.063, front);
        const ia = rim(y, -0.033, front),
          ib = rim(y, -0.033, rear);
        const paint = m.n === 0 && (i + count) % 3 === 1 ? veil : lip;
        f.face(paint, [u, v, a, b], undefined, [0.866, 1.019, 1.199, 0.944]);
        f.face(face, [iu, iv, v, u], undefined, [0.442, 0.511, 0.927, 0.986]);
        f.face(slash ? m.dark : face, [a, ia, ib, b], undefined, [1.2, 0.46, 0.48, 1.138]);
        f.face(face, [iv, ia, a, v], undefined, [0.619, 0.576, 0.991, 1.103]);
        f.face(face, [ib, iu, u, b], undefined, [0.626, 0.68, 1.067, 1.18]);
        for (const z of [rear + 0.115, front - 0.179]) {
          const d = m.n === 1 ? 0.101 : 0.061;
          const paint = m.n === 1 ? m.rust : m.n === 2 ? m.snow : m.lintel;
          f.face(
            paint,
            [
              rim(x, before + 0.017, z),
              rim(x, before + 0.017, z + d),
              rim(y, after + 0.017, z + d),
              rim(y, after + 0.017, z),
            ],
            undefined,
            [0.711, 1.12, 1.28, 0.909],
          );
        }
        if (slash) {
          // Broken stones project at different depths. A clean cut here
          // reads as a solid plank when the player sights along the aisle.
          const tip = rim(y + 0.471, 0.083, 0.154),
            base = rim(y, -0.39, rear);
          polygon(f, face, [a, b, tip], undefined, [1.103, 0.865, 1.146]);
          polygon(f, lip, [b, base, tip], undefined, [1.074, 0.512, 0.878]);
          polygon(f, face, [rim(y, -0.462, front), a, tip], undefined, [0.721, 0.782, 1.239]);
          polygon(f, face, [tip, base, rim(y, -0.462, front)], undefined, [1.119, 0.737, 0.483]);
          continue;
        }
        if (i % 2 !== 1) continue;
        if (m.n === 1) {
          for (const z of [rear + 0.211, front - 0.261]) {
            const [x0, h0] = [
              side * ((ro + before) * cos((i + 0.61) * step) - axis),
              spring + (ro + before) * sin((i + 0.61) * step),
            ];
            shard(f, m.brim, p, x0, h0, z, 0.078, 0.099, 0.067);
          }
        } else if (m.n === 0) {
          const t = (i + 0.357) * step;
          if (!outer || i === 3) {
            moss(
              f,
              m,
              p,
              side * ((ro + before) * cos(t) - axis),
              spring + (ro + before) * sin(t),
              0.211 * (side + rng() - 0.51),
              outer ? 0.777 : 0.539,
              rng,
            );
          } else {
            const a = rim(i - 0.092, before + 0.018, 0.124);
            polygon(f, veil, [
              a,
              rim(i + 0.853, after + 0.117, -0.061),
              rim(i + 0.632, after + 0.091, 0.415),
            ]);
          }
        } else {
          const z = front - 0.026,
            x = i + 0.242;
          f.sweep(
            m.snow,
            [
              rim(x, before, z).concat(0.049),
              rim(x, before - 0.112, z + 0.054).concat(0.042),
              rim(x - 0.273, before - 0.214, z + 0.059).concat(0.004),
            ],
            4,
          );
        }
      }
    }
  }

  // The secondary buttress continues down into the chasm. Keep a
  // visible break before the terrace. Even end-on this is never a path.
  function apron(f, m, p, b, rng) {
    const { run, w, index } = b;
    for (const s of sides) {
      const q = p.offset(s * (run + 0.476 * w), 0.694);
      f.box(m.dark, ...q(0, -3.046), 0.796, 7.173, 0.936, 0, q.a);
      f.box(m.stone, ...q(0, 0.476), 0.948, 0.146, 1.171, 0, q.a);
      const masonry = m.n === 1 ? m.rust : m.lintel;
      f.box(masonry, ...q(0, -0.297), 0.893, 0.159, 1.013, 0, q.a);
      f.box(m.lining, ...q(0, -0.446), 1.069, 0.168, 1.113, 0, q.a);
      for (const x of [-0.221, 0.221]) {
        f.box(m.lining, ...q(x, -2.24, 0.523), 0.143, 3.481, 0.182, 0, q.a);
      }
      if (m.n === 0) {
        sedge(f, q, 0.654, 1.169, rng, 0.522);
        for (const x of [-0.344, 0.171]) {
          splinter(f, m.stone, q, x, 0.113, 0.177, 0.214, 0.246 * rng(), rng, 0.527);
        }
      } else if (m.n === 1) {
        // Bellows piping bends down over the front of each plinth.
        for (const x of [-0.176, 0.176]) {
          const y = 0.659 + rng() * 0.242;
          f.sweep(
            m.rust,
            [
              q(x, y, -0.362, 0.119),
              q(x, y, 0.393, 0.121),
              q(x, y - 0.249, 0.661, 0.129),
              q(x, -0.221, 0.668, 0.132),
              q(x, -4.484, 0.719, 0.163),
            ],
            6,
          );
          f.sweep(m.iron, [q(x, -0.337, 0.704, 0.177), q(x, -0.203, 0.694, 0.177)], 6);
        }
        f.box(m.char, ...q(0, 0.057, 0.711), 0.802, 0.121, 0.238, 0, q.a);
        shard(f, m.brim, q, 0, 0.069, 0.842, 0.062, 0.062, 0.067);
      } else {
        drifts(f, m, q.offset(0, -0.238), 0.459, 0.287, rng, 0.493);
        for (let i = -2; i <= 2; i++) {
          const h = 0.144 + 0.817 * rng();
          const x = i * 0.168 + 0.021;
          f.sweep(
            m.snow,
            [q(x, 0.572, 0.553, 0.081), q(x, 0.307, 0.679, 0.071), q(x, 0.317 - h, 0.702, 0.009)],
            5,
          );
        }
      }
      // A snapped wing wall leaves a wedge of air between this one
      // and the side chapel. These are glimpsed through the archivolts.
      // The broken backs sit at unequal depths. In the overhead view
      // identical returns would line up into a perfectly straight seam
      // along both outer edges of the gulf.
      const throwback = sin(2.318 * index + s * 1.479);
      const rear = p.offset(s * (3.71 + 0.053 * throwback), -0.723 - 0.384 * throwback);
      f.box(m.dark, ...rear(0, -2.197, -0.752), 0.873, 8.341, 1.996, 0, p.a);
      f.box(m.stone, ...rear(0, 2.016, -0.714), 0.939, 0.241, 2.14, 0, p.a);
      if (m.n !== 0) {
        const broken = (s + index) % 3 !== 0;
        const y = broken ? 0.74 : 1.451;
        f.box(m.n === 2 ? m.stone : m.bronzed, ...rear(0, 2.026 + y * 0.5, -1.315), 0.641, y, 0.687, 0, p.a);
        f.box(m.n === 2 ? m.snow : m.rust, ...rear(0, 2.036 + y, -1.315), 0.763, 0.128, 0.787, 0, p.a);
        if (broken)
          for (let i = 0; i < 4; i++) {
            splinter(
              f,
              m.lining,
              rear,
              (rng() - 0.5) * 0.389,
              -1.088 - 0.442 * rng(),
              0.141,
              0.126,
              0.298 * rng(),
              rng,
              2.092 + y,
            );
          }
      }
    }
  }

  // The two sconces over the last sill use the same relief as the
  // chamber. The front of the ironwork stays behind the last flag.
  function reliquary(f, m, p, side) {
    const metal = m.n === 1 ? m.rust : m.brim;
    f.box(m.char, ...p(0, 0.383, -0.257), 0.631, 0.216, 1.113, 0, p.a);
    f.box(m.lintel, ...p(0, 0.27, -0.267), 0.681, 0.077, 1.185, 0, p.a);
    f.box(m.iron, ...p(0, 1.287, -0.271), 0.644, 0.088, 1.141, 0, p.a);
    f.box(metal, ...p(0, 1.338, -0.273), 0.671, 0.024, 1.179, 0, p.a);
    for (const s of sides) {
      f.box(m.iron, ...p(s * 0.254, 0.833, 0.267), 0.047, 0.911, 0.068, 0, p.a);
      f.box(metal, ...p(s * 0.253, 1.193, 0.284), 0.075, 0.105, 0.082, 0, p.a);
    }
    const field = [m.patina, m.char, m.iron][m.n];
    const point = (u, h, v = 0.302) => p(u * side, h, v);
    const shield = [
      point(-0.181, 1.073),
      point(0, 1.219),
      point(0.181, 1.073),
      point(0.157, 0.733),
      point(0, 0.526),
      point(-0.157, 0.733),
    ];
    polygon(f, field, shield, undefined, [0.91, 0.81, 1.16, 1.327, 0.673, 0.62]);
    for (let j = 0; j < 6; j++) f.beam(metal, shield[j], shield[(j + 1) % 6], 0.029);
    if (!m.n) {
      // The hart's sign, eaten through on the windward face.
      for (const s of sides) {
        const x = s * 0.099;
        f.beam(m.brass, point(0.017, 0.829, 0.331), point(x, 1.067, 0.331), 0.023);
        f.beam(m.brass, point(0.661 * x, 0.936, 0.331), point(1.424 * x, 1.007, 0.331), 0.019);
      }
      f.beam(m.brass, point(0.017, 0.833, 0.331), point(-0.019, 0.687, 0.331), 0.037);
      if (side < 0) {
        const root = p.offset(-0.273, -0.414);
        f.sweep(
          m.root,
          [
            root(-0.104, 0.371, 0.087, 0.031),
            root(-0.052, 0.829, 0.153, 0.029),
            root(-0.117, 1.211, 0.337, 0.027),
            root(-0.078, 1.507, 0.38, 0.021),
            root(0.12, 1.557, 0.362, 0.013),
          ],
          5,
        );
      }
    } else if (m.n === 1) {
      seal(f, m.rust, p, 0.876, 0.319, 0.138, 0.034, 12);
      seal(f, m.brass, p, 0.876, 0.326, 0.052, 0.051, 6);
      for (let i = 0; i < 6; i++) {
        const a = (i * pi) / 3;
        f.beam(m.brim, p(0, 0.876, 0.325), p(0.131 * sin(a), 0.876 + 0.131 * cos(a), 0.323), 0.017);
      }
      for (const x of sides)
        for (let k = 0; k < 3; k++) {
          const u = x * 0.296,
            v = 0.067 - k * 0.218;
          f.box(m.iron, ...p(u, 0.816, v), 0.112, 0.583, 0.073, 0, p.a);
        }
    } else {
      for (let i = 0; i < 8; i++) {
        const a = i * pi * 0.25,
          h = i % 2 ? 0.118 : i % 4 ? 0.16 : 0.264;
        const leaf = (d, r) => point(r * sin(d), 0.881 + r * cos(d), 0.324);
        polygon(f, i % 2 ? m.brim : m.brass, [leaf(a - 0.413, 0.062), leaf(a, h), leaf(a + 0.413, 0.062)]);
      }
      seal(f, m.snow, p, 0.881, 0.33, 0.031, 0.031, 6);
      for (let j = 0; j < 5; j++) {
        const z = 0.153 - j * 0.231;
        const a = -side * 0.284;
        const h = 1.084 - 0.221 * sin(2.312 * j + side * 0.831);
        f.sweep(m.snow, [p(a, 1.413, z, 0.048), p(a * 1.274, 1.344, z, 0.042), p(a * 1.297, h, z, 0.003)], 4);
      }
    }
  }

  const skies = [
    [0x10161e, 0x34494e, 0x95a38e, 0x91a48f, 0x1e2729, 0x78887c, 0x172427, 0x5f786e, 0x344343],
    [0x17101b, 0x573939, 0xb3755e, 0xf38c4d, 0x2a2026, 0x846059, 0x342627, 0x956e5a, 0x4f3533],
    [0x080e22, 0x344369, 0x9697b4, 0xa1aed6, 0x2b3049, 0x828ca8, 0x202638, 0xb7c3de, 0x454d66],
  ];
  function overcast(n) {
    // Use the fjord's persistent two-channel noise and camera-centred
    // sphere. Dense low cloud enters on a separate wind from the veil.
    return `
      varying vec3 dir;
      uniform sampler2D grain;
      uniform vec3 zenith,midair,horizon,light,under,fringe,sun,fogColor;
      uniform float clock,night;
      float fume(vec2 p){
        vec2 wind=vec2(.000064,.000023)*clock;
        mat2 r=mat2(1.647,1.219,-1.219,1.647);
        float a=.451*texture2D(grain,p+wind).r;p=r*p;
        a+=.291*texture2D(grain,p-1.4*wind).g;p=r*p;
        a+=.147*texture2D(grain,p-1.92*wind).r;p=r*p;
        a+=.075*texture2D(grain,p-3.91*wind).g;p=r*p;
        return a+.036*texture2D(grain,p-5.38*wind).r;
      }
      void main(){
        vec3 v=normalize(dir);
        float h=max(0.,v.y);
        float a=length(v-sun);
        vec3 dark=mix(midair,zenith,smoothstep(.21,.86,h));
        vec3 air=mix(horizon,dark,smoothstep(-.111,.42,h));
        float glow=exp(-a*2.31);
        vec2 p=v.xz/(h+.173);
        vec2 d=p*vec2(.031,.021)+vec2(.198,.773);
        float low=fume(d);
        float rim=fume(d+sun.xz*.0013);
        float cirrus=texture2D(grain,p*.017+clock*.00007).g;
        float sheet=.8*low+.2*cirrus;
        float edge=smoothstep(-.065,.104,low-rim);
        vec3 smoke=mix(under,fringe,.091+.56*edge+.153*(1.-sheet));
        #if ${n} == 0
          float moon=1.-smoothstep(.054,.057,a);
          float open=.393*smoothstep(.12,.43,exp(-a*4.));
          air+=light*(.781*glow+1.669*moon+1.259*exp(-a*9.1));
          smoke+=light*(.166+edge*.471)*glow;
          float cover=smoothstep(.279,.672,sheet-open*.493)*smoothstep(-.069,.233,h);
          air=mix(air,smoke,cover*.946);
          air+=light*exp(-a*4.7)*smoothstep(.166,.54,sheet)*.294;
        #elif ${n} == 1
          air+=light*(.62*glow+.44*exp(-a*7.3));
          smoke+=light*(.056+edge*.248)*glow;
          air=mix(air,smoke,smoothstep(.188,.727,sheet)*smoothstep(-.09,.264,h));
          air+=vec3(.286,.057,.014)*pow(1.-h,8.)*cirrus;
        #else
          float moon=1.-smoothstep(.042,.044,a);
          float notch=length(v-normalize(sun+vec3(-.019,.014,-.002)));
          float crescent=moon*mix(.77,smoothstep(.042,.045,notch),night);
          air+=light*(.286*glow+.881*exp(-a*11.));
          air+=vec3(1.56,1.616,1.693)*crescent;
          float frost=texture2D(grain,p*.532).r;
          air+=vec3(.62,.727,.964)*smoothstep(.992,1.,frost)*smoothstep(.113,.52,h)*night;
          smoke+=light*(.042+edge*.192)*glow;
          air=mix(air,smoke,smoothstep(.291,.73,sheet)*smoothstep(.03,.347,h)*smoothstep(.029,.226,a));
        #endif
        air=mix(air,fogColor*(.761+.372*low),smoothstep(.001,.053,-v.y));
        gl_FragColor=vec4(max(vec3(0.),air),1.);
        #include <colorspace_fragment>
      }
    `;
  }
  function fir(f, ink, spray, p, y, h, rng) {
    const at = (x, u, z) => p(x * h, y + u * h, z * h);
    const drift = (rng() - 0.5) * 0.069;
    f.sweep(
      ink,
      [
        p(0, y, 0, h * 0.015),
        p(drift * h * 0.71, y + 0.649 * h, 0, h * 0.009),
        p(drift * h, y + h, 0, h * 0.0011),
      ],
      5,
    );
    // Needles point along the limb. Let the low, older tiers sag, then
    // narrow to an upright leader. Open sky shows through the windbreak.
    const skirt = 0.163 + 0.073 * rng();
    for (let j = 0; j < 16; j++) {
      const old = (16 - j - rng() * 0.623) / 16;
      const y0 = 0.995 - 0.793 * old ** 1.452;
      const phase = j * 1.021 + drift * 7.2;
      for (let i = 0; i < 4; i++) {
        const u = min(0.985, y0 + (rng() - 0.5) * (0.014 + 0.096 * old));
        const a = (i * tau) / 4 + phase + rng() * 0.519;
        const w = skirt * (1 - u) ** 0.717 * (0.646 + 0.729 * rng());
        const dx = sin(a) * w,
          dz = cos(a) * w;
        const x = drift * u;
        const rise = (-0.957 + 0.601 * rng() + 0.548 * u) * w;
        if (i % 2 === 0 && j < 9)
          polygon(f, ink, [
            at(x, u - 0.093 * w, 0),
            at(x, u + 0.041 * w, 0),
            at(x + dx * 1.077, u + rise - 0.016 * w, dz * 1.077),
          ]);
        f.face(
          spray,
          [
            at(x - dx * 0.196, u - w * 0.537, -dz * 0.196),
            at(x - dx * 0.033, u + w * 0.366, -dz * 0.033),
            at(x + dx * 1.107 + dz * 0.231, u + rise + 0.369 * w, dz * 1.107 - dx * 0.231),
            at(x + dx * 1.237 - dz * 0.201, u + rise - 0.609 * w, dz * 1.237 + dx * 0.201),
          ],
          undefined,
          [0.576, 0.816, 1.28, 0.963],
        );
      }
      if (j > 3) {
        const x = drift * y0;
        const w = 0.011 + 0.108 * old;
        const dx = sin(phase) * w,
          dz = cos(phase) * w;
        f.face(spray, [
          at(x - dx, y0 - w * 1.76, -dz),
          at(x + dx, y0 - w * 1.82, dz),
          at(x + dx * 0.594, y0 + 0.041, dz * 0.594),
          at(x - dx * 0.817, y0 + 0.032, -dz * 0.817),
        ]);
      }
    }
    for (let i = 0; i < 3; i++) {
      const angle = (pi * i) / 3,
        dx = 0.027 * sin(angle),
        dz = 0.027 * cos(angle);
      f.face(spray, [
        at(drift - dx, 0.927, -dz),
        at(drift + dx, 0.914, dz),
        at(drift + dx * 0.493, 1.01, dz * 0.493),
        at(drift - dx * 0.448, 1.023, -dz * 0.448),
      ]);
    }
  }
  function monastery(f, p, ink, graphite, ember, rng) {
    const roof = 9.171 + rng() * 2.6;
    f.box(ink, ...p(0, 1.213, -2.42), 9.17, 15.962, 5.134, 0, p.a);
    f.box(graphite, ...p(0, 9.032, -2.42), 9.71, 0.439, 5.804, 0, p.a);
    for (let j = -3; j <= 3; j++) {
      const x = 1.223 * j;
      f.box(graphite, ...p(x, 0.886, 0.19), j % 2 ? 0.399 : 0.813, 15.82, 0.618, 0, p.a);
    }
    f.box(ink, ...p(0, (roof + 8.79) * 0.5, -2.298), 8.33, roof - 8.77, 4.443, 0, p.a);
    for (const s of sides) {
      f.face(ink, [
        p(-4.171, roof, s * 2.391 - 2.29),
        p(4.171, roof, s * 2.391 - 2.29),
        p(4.171, roof + 2.728, -2.29),
        p(-4.171, roof + 2.728, -2.29),
      ]);
      polygon(f, graphite, [
        p(s * 4.17, roof, -4.681),
        p(s * 4.17, roof, 0.101),
        p(s * 4.17, roof + 2.728, -2.29),
      ]);
    }
    for (let i = -2; i <= 2; i++) {
      const main = i === 0;
      const x = i * 2.047,
        z = (i % 2 ? -0.643 : 0.627) - 1.242;
      const w = main ? 1.367 : 0.396 + 0.284 * rng(),
        h = (main ? 16.817 : 11.684) + rng() * 3.617;
      const y = 4.066 + w * 1.012;
      profile(
        f,
        ink,
        p,
        x,
        z,
        [
          [y, w * 1.091],
          [h - 2.269, w],
          [h, w * 1.169],
        ],
        6,
      );
      profile(
        f,
        graphite,
        p,
        x,
        z,
        [
          [h - 0.46, w * 1.245],
          [h - 0.161, w * 1.123],
        ],
        6,
      );
      profile(
        f,
        ink,
        p,
        x,
        z,
        [
          [h - 0.093, w * 1.096],
          [h + 0.486, w * 0.811],
          [h + 2.124 * w, w * 0.481],
          [h + w * 5.24, 0],
        ],
        6,
      );
      for (const side of sides) {
        const u = x + side * w * 0.791;
        f.box(graphite, ...p(u, (h + 7) * 0.5, z + w * 0.464), w * 0.299, h - 7.061, w * 0.413, 0, p.a);
        profile(
          f,
          ink,
          p,
          u,
          z + w * 0.517,
          [
            [h - 0.279, w * 0.256],
            [h + w * 1.923, 0],
          ],
          4,
        );
        const light = rng() > 0.338 ? ember : graphite;
        const at = x + side * 0.242 * w;
        f.box(light, ...p(at, h - 1.424, z + w * 1.044), w * 0.119, 1.079, 0.067, 0, p.a);
        if (main) {
          f.box(graphite, ...p(u, (h + 8.9) * 0.5, z - w * 0.437), w * 0.313, h - 8.633, 0.473, 0, p.a);
          f.beam(ink, p(u, h - 3.759, z), p(u + side * 2.276, roof + 0.416, z), 0.328, 0.379);
        }
      }
    }
  }
  function skyline(n, fog, fumes) {
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
    mat.customProgramCacheKey = () => "shoreline/" + n;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.stratum = fog;
      shader.vertexShader =
        "varying vec3 landmark;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlandmark=(modelMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 landmark;uniform vec3 stratum;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          float range=length(landmark-cameraPosition);
          #ifdef USE_MAP
            // Remove the pale halo of the needles' mipmaps against mist.
            outgoingLight=vColor.rgb*(.338-.193*diffuseColor.a)+outgoingLight*.158;
          #endif
          float cover=smoothstep(13.,68.,range);
          float height=smoothstep(-3.,14.,landmark.y);
          float mist=clamp(.316+cover*.759-.21*height,0.,.953);
          vec3 haze=stratum*(.972+.429*cover+.383*height);
          outgoingLight=mix(outgoingLight,haze,mist);
          #include <opaque_fragment>
        `,
        );
    };
    const ink = { material: mat, tint: [0x142324, 0x25161a, 0x1c243a][n] };
    const graphite = { material: mat, tint: [0x263935, 0x493231, 0x303851][n] };
    const ember = { material: mat, tint: n === 1 ? 0xd1693f : 0xc8a876 };
    let spray;
    if (n === 0) {
      const needles = mat.clone();
      needles.map = Art.maps[2];
      needles.alphaTest = 0.584;
      needles.customProgramCacheKey = mat.customProgramCacheKey;
      needles.onBeforeCompile = mat.onBeforeCompile;
      spray = { material: needles, tint: 0x485d59, cell: 0, cols: 2 };
    }
    const f = new Form(),
      rng = random(49039 + n * 54979);
    const erode = random(4163 + n * 10309);
    // The distant road crosses the old sight line even when the player
    // orbits the island. Missing bays leave sky between the silhouettes.
    const count = 32;
    for (let j = 0; j < count; j++) {
      const a = (j * tau) / count,
        q = originFrame.offset(0, 0, pi + a);
      const p = q.offset(0, -44);
      const h = [5.977, 8.739, 5.138, 7.673][floor(j / 4) % 4];
      if (j % 4 !== 3) {
        const broken = j % 7 === 2;
        const level = h + 4.959;
        for (const s of sides) {
          f.box(ink, ...p(s * 4.242, h * 0.5 - 3.05), 1.379, h + 6.9, 1.397, 0, p.a);
          f.box(graphite, ...p(s * 4.242, h + 0.104), 1.537, 0.432, 1.484, 0, p.a);
        }
        lancet(f, graphite, p, h, 3.661, 3.961, 0.759, 0, 6, {
          left: broken ? 0.319 : 1,
          right: broken ? 0.593 : 1,
          flush: broken ? undefined : level,
        });
        if (!broken) {
          const rust = n === 1;
          f.box(graphite, ...p(0, level + 0.097), 8.764, 0.321, 1.069, 0, p.a);
          const end = j % 4;
          for (let k = -2; k <= 2; k++) {
            const x = k * 1.721,
              down = 0.242 * erode(),
              at = level + 0.242;
            if (erode() > 0.769) continue;
            const high = rust ? 0.973 : 1.041 - down;
            f.box(ink, ...p(x, at + 0.35, 0.216), rust ? 0.157 : 0.369, high, 0.393, 0, p.a);
            if (!rust) f.box(ink, ...p(x, at + high - 0.173, 0.216), 0.491, 0.146, 0.426, 0, p.a);
            if (!n && erode() < 0.572) {
              for (let i = 0; i < 4; i++) {
                const u = x + 0.247 * (i - 1);
                const y = level - 0.483 - erode() * 2.683;
                polygon(f, ink, [
                  p(u - 0.229, level + 0.086, 0.593),
                  p(u + 0.236, level + 0.086, 0.594),
                  p(u + 0.439, y, 0.718),
                ]);
              }
            }
          }
          if (rust) {
            f.box(ink, ...p(0, level + 0.89, 0.258), 8.691, 0.137, 0.246, 0, p.a);
            f.box(ink, ...p(0, level + 0.392, -0.253), 8.609, 0.34, 0.337, 0, p.a);
            if (end === 1) {
              const mast = p.offset(2.523, 0.035);
              f.box(ink, ...mast(0, level + 2.17), 0.283, 4.362, 0.43, 0, p.a);
              f.beam(ink, mast(0, level + 4.109), mast(-4.276, level + 1.419), 0.159);
              f.beam(graphite, mast(0, level + 1.738), mast(3.926, level + 5.213), 0.361);
              f.beam(ink, mast(-0.062, level + 4.096), mast(3.389, level + 4.916), 0.093);
              f.box(ink, ...mast(3.571, level + 3.237), 0.071, 3.499, 0.079, 0, p.a);
            }
          } else if (end !== 1) {
            const sign = end === 2 ? -1 : 1;
            const x = sign * 4.021;
            const height = level + 0.921 + erode() * 0.917;
            f.box(graphite, ...p(x, (height + h) * 0.5), 0.972, height - h + 0.321, 1.574, 0, p.a);
            f.box(ink, ...p(x, height - 0.127), 1.103, 0.209, 1.739, 0, p.a);
            profile(
              f,
              ink,
              p,
              x,
              0,
              [
                [height, 0.644],
                [height + 0.297, 0.411],
                [height + (n ? 2.386 : 1.024), 0],
              ],
              5,
            );
          }
        }
      }
      if (n === 0) {
        for (let k = 0; k < (j % 3 === 1 ? 1 : 3); k++) {
          const close = k === 1;
          const at = q.offset((k - 1) * 2.702 - 0.756 + rng(), -(close ? 34.7 : 39.828) - rng() * 8.634);
          fir(f, close ? ink : graphite, spray, at, -5.786, 11.314 + rng() * 13.719, rng);
        }
      } else if (n === 1) {
        if (j % 4 === 2 || j % 6 === 1) continue;
        for (let k = 0; k < (j % 3 === 0 ? 2 : 1); k++) {
          const x = k === 1 ? 2.17 : -2.177;
          const z = 3.318 - 8.653 * rng(),
            h = 9.626 + rng() * 13.344;
          const w = 0.298 + 0.971 * rng();
          if (k === 0 && h > 14.711) fumes.push(p(x, h - 0.076, z, w));
          profile(
            f,
            ink,
            p,
            x,
            z,
            [
              [-6.8, w * 1.663],
              [h * 0.68, w],
              [h, w * 0.822],
            ],
            6,
          );
          profile(
            f,
            graphite,
            p,
            x,
            z,
            [
              [h - 0.641, w],
              [h, w],
            ],
            6,
          );
          profile(
            f,
            graphite,
            p,
            x,
            z,
            [
              [h * 0.693, w * 1.11],
              [h * 0.693 + 0.257, w * 1.118],
            ],
            6,
          );
          f.box(graphite, ...p(x + w * 0.845, h * 0.5, z), 0.111, h, 0.207, 0, p.a);
          if (j % 3 === 1) continue;
          const top = 2.375 + rng() * 4.226;
          f.box(ink, ...p(x, (top - 6.44) * 0.5, z), 3.96, top + 6.8, 3.807, 0, p.a);
          for (let u = -1; u <= 1; u++) {
            f.box(ember, ...p(x + u * 0.868, top - 0.751, z + 1.922), 0.174, 0.721, 0.071, 0, p.a);
          }
        }
      } else if ([2, 6, 11, 17, 22, 29].includes(j))
        monastery(f, p.offset(0, -4.538), ink, graphite, ember, rng);
    }
    const group = f.bake();
    group.name = "distant-nave";
    for (const o of group.children) o.castShadow = o.receiveShadow = false;
    return group;
  }
  // The fjord is surveyed at sea level. The drowned courtyards stand on
  // an older causeway six metres above the tide, so carry the bottom
  // course of all three cliffs down into the water. A low saddle in
  // one ring can expose the foot of the next one. This private,
  // non-indexed ridge is constructed afresh on each visit to F2.
  function bedrock(sky, n) {
    const cliff = sky.children.find((o) => o.geometry?.attributes.face && o.material?.uniforms?.grain);
    if (!cliff) return;
    cliff.name = "falling-coast";
    const { position: points, face } = cliff.geometry.attributes;
    for (let i = 0; i < points.count; i++) {
      // A few wind-eroded ledges reach below sea level too. Select only
      // the datum of the inner coast and the two more distant profiles.
      const datum = face.getZ(i) === 0 ? -0.89 : -0.97;
      if (abs(points.getY(i) - datum) < 1e-6) points.setY(i, tideMark - 0.331);
    }
    cliff.material.fragmentShader = cliff.material.fragmentShader.replace(
      "#include <colorspace_fragment>",
      `
      if(wall.y<-.31){
        float depth=smoothstep(.31,6.7,-wall.y);
        float silt=texture2D(grain,vec2((wall.x+wall.z)*.0037,wall.y*.0026)).r;
        vec3 stain=fogColor*(.619+.338*silt);
        #if ${n} == 1
          stain+=vec3(.117,.029,.002)*silt*silt;
        #endif
        gl_FragColor.rgb=mix(gl_FragColor.rgb,stain,depth*.922);
      }
      #include <colorspace_fragment>
    `,
    );
  }
  function backdrop(g) {
    const t = g.trail,
      n = t.region;
    // The first walk takes place in the remaining daylight. A night
    // toll changes the same places without rerolling their architecture.
    const illumination = t.night
      ? skies[n]
      : skies[n].map((rgb, i) =>
          new T.Color(rgb).multiplyScalar(i === 8 ? 1.34 : i === 2 || i === 3 ? 1.091 : 1.417),
        );
    const sky = Art.fjord(illumination);
    bedrock(sky, n);
    // Keep the sphere's original grain disposal and the real mountain
    // ridges. Only this expedition's sky gets its own cloud pass.
    const dome = sky.children.find((o) => o.material?.side === T.BackSide && o.material.uniforms?.grain);
    if (dome) dome.material.fragmentShader = overcast(n);
    const fumes = [];
    sky.add(skyline(n, sky.userData.air.fogColor, fumes));
    if (fumes.length) {
      // Stack mouths are in world space. Merge them into the existing
      // smoke pass only while the distant ironworks are in the scene.
      const front = flues.get(t) ?? [];
      // The squat relief pipes stay cold. Only the tall, broad furnace
      // stacks vent above the roof line. Each is drawn exactly once.
      sky.userData.flues = front.filter((p) => p[3] > 0.793).concat(fumes);
    }
    const birds = !n && jackdaws(t);
    if (birds) sky.add(birds);
    const move = sky.userData.advance;
    const air = sky.userData.air;
    const sun = [
      [0.216, 0.392, -1],
      [-0.613, 0.146, -1],
      [0.421, 0.326, -1],
    ][n];
    sky.userData.advance = () => {
      move(clock(t).value, n === 1 ? 0 : t.night ? 2 : 1);
      if (birds) birds.visible = clock(t).value !== 0;
      air.sun.value.fromArray(sun).normalize();
    };
    sky.userData.advance();
    return sky;
  }

  // A single extra draw per climate. The bell wake remains in front.
  // Cards turn in object space; their curl and the smoke billows need
  // only a shared clock, not a per-particle JS update or a new texture.
  function squall(t, g, view) {
    const n = t.region;
    const data = new T.BufferGeometry();
    const count = [1117, 256, 46][n],
      folds = n === 2 ? 5 : 1;
    const row = (folds + 1) * 2;
    const pos = new Float32Array(count * row * 3),
      uv = new Float32Array(count * row * 2);
    const jitter = new Float32Array(count * row * 2);
    const index = [],
      rng = random(181009 + t.seed);
    for (let i = 0; i < count; i++) {
      const x = 55 * (rng() - 0.5),
        z = 55 * (rng() - 0.5),
        y = rng(),
        k = 0.649 + 0.613 * rng(),
        phase = rng();
      for (let j = 0; j < row; j++) {
        const a = i * row + j;
        pos[3 * a] = x;
        pos[3 * a + 1] = y;
        pos[3 * a + 2] = z;
        uv[2 * a] = floor(j / 2) / folds;
        uv[2 * a + 1] = j % 2;
        jitter[2 * a] = k;
        jitter[2 * a + 1] = phase;
        if (j % 2 === 1 && j >= 3) index.push(a - 3, a - 1, a, a - 3, a, a - 2);
      }
    }
    const origins = new T.BufferAttribute(pos, 3);
    data.setAttribute("position", origins);
    data.setAttribute("uv", new T.BufferAttribute(uv, 2));
    data.setAttribute("gust", new T.BufferAttribute(jitter, 2));
    data.setIndex(index);
    data.setDrawRange(0, index.length);
    const uniforms = { travel: clock(t), heart: { value: new T.Vector2() }, soot: { value: Art.maps[11] } };
    const material = new T.ShaderMaterial({
      uniforms,
      defines: { REGION: n },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        attribute vec2 gust;
        uniform vec2 heart;
        uniform float travel;
        varying float strength;
        varying vec2 texel;
        varying vec2 local;
        void main(){
          vec2 uv0=uv-.5;
          vec3 at=position;
          float k=gust.x;
          float seed=gust.y;
          float phase=6.283185*seed;
          texel=uv;
          local=uv;
          vec4 eye;
          #if REGION == 0
            float u=fract(position.y+travel*k*.834);
            at+=vec3(2.038*u,10.2*(1.-u),-.973*u);
            at.y-=position.y;
            eye=viewMatrix*vec4(at,1.);
            vec3 along=(viewMatrix*vec4(.12,-.611,-.052,0.)).xyz;
            eye.xy+=vec2(uv0.x*.021,0.)+along.xy*uv0.y*k;
            strength=.437*smoothstep(.021,.162,u)*(1.-smoothstep(.879,.988,u));
          #elif REGION == 1
            float u=fract(seed+travel*.124*k);
            float billow=sin(phase+travel*.643)*u;
            at+=vec3(6.317*u*u+1.673*billow,8.912*u,-1.063*u-.917*billow);
            eye=viewMatrix*vec4(at,1.);
            eye.xy+=uv0*k*(3.374+u*7.583);
            texel+=vec2(phase+u*.63,.153*travel+seed);
            strength=.897*(1.-smoothstep(.157,.998,u))*smoothstep(.0,.067,u);
          #else
            float u=fract(seed+travel*.103*k);
            float swing=phase+travel*k*.771;
            at.x+=1.357*sin(swing)+3.319*u;
            at.z+=1.171*cos(swing*1.587);
            at.y=6.037*(1.-u)+.38*cos(3.*swing);
            float twist=swing+uv0.x*.61;
            vec3 sheet=vec3(uv0.x*.282,.071*sin(twist*2.61)+uv0.x*uv0.x*.18,uv0.y*.218);
            float tilt=.719*sin(swing*1.23);
            mat2 pitch=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
            mat2 yaw=mat2(cos(swing),sin(swing),-sin(swing),cos(swing));
            sheet.yz=pitch*sheet.yz;
            sheet.xz=yaw*sheet.xz;
            at+=sheet*k;
            eye=viewMatrix*vec4(at,1.);
            strength=.844*smoothstep(.07,.691,at.y)*(1.-smoothstep(5.554,6.192,at.y));
          #endif
          #if REGION == 1
            strength*=smoothstep(1.367,4.541,-eye.z)*(1.-smoothstep(37.,67.,-eye.z));
          #else
            strength*=smoothstep(1.367,4.541,-eye.z)*(1.-smoothstep(24.,53.,-eye.z));
          #endif
          strength*=.083+.917*smoothstep(1.437,4.514,distance(at.xz,heart));
          gl_Position=projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying float strength;
        varying vec2 texel;
        varying vec2 local;
        uniform sampler2D soot;
        void main(){
          if(strength<.017)discard;
          #if REGION == 0
            float a=1.-smoothstep(.142,.521,length(local-.5));
            gl_FragColor=vec4(.393,.524,.548,a*strength);
          #elif REGION == 1
            vec2 q=vec2(.677,.512)+abs(fract(texel*.807)-.5)*vec2(.617,.945);
            vec2 grains=texture2D(soot,q).rg;
            float ash=clamp(.72*grains.r+1.957*grains.g,0.,1.);
            float vapor=1.-smoothstep(.063,.472,length(local-.5)+.097*(.47-ash));
            vec3 vaporLight=mix(vec3(.017,.011,.013),vec3(.109,.042,.027),(.357+.31*ash)*(1.-local.y));
            gl_FragColor=vec4(vaporLight,strength*vapor*(.674+.53*ash));
          #else
            float x=abs(texel.x-.5),y=abs(texel.y-.5);
            float line=step(.4,fract(texel.y*13.))*step(x,.369)*step(y,.367);
            float crease=1.-smoothstep(.043,.441,x);
            vec3 parchment=vec3(.524,.459,.362)*(.696+.313*crease-.191*line);
            gl_FragColor=vec4(parchment,strength);
          #endif
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new T.Mesh(data, material);
    mesh.name = ["sea-drizzle", "kiln-smoke", "loose-pages"][n];
    mesh.frustumCulled = false;
    mesh.renderOrder = -7;
    g.add(mesh);
    let last = null;
    return (hero, eye, motion) => {
      const fast = view?.quality === "fast";
      mesh.visible = motion && (n !== 1 || !!eye);
      if (!mesh.visible) {
        // Drop the distant array when its skydome is no longer in use.
        if (!eye && last) {
          last = null;
          data.setDrawRange(0, data.index.count);
        }
        return;
      }
      if (mesh.visible) uniforms.heart.value.set(hero.x, hero.z);
      let size = fast ? floor(count * 0.422) : count;
      if (n === 1) {
        const slots = view?.chase?.sky?.userData.flues ?? flues.get(t);
        if (!slots?.length) {
          mesh.visible = false;
          return;
        }
        if (slots !== last) {
          // Three staggered curls per working stack, with three more
          // between them on fine. Share the speed at each chimney so a
          // newly formed cloud is always rising behind its predecessor.
          const gust = data.attributes.gust;
          for (let i = 0; i < count; i++) {
            const [x, y, z, radius] = slots[i % slots.length];
            const phase =
              x * 1.392 +
              z * 0.741 +
              floor(i / slots.length) * 0.333333 +
              (i >= 3 * slots.length ? 0.166666 : 0);
            const k = 0.793 + radius * 0.247;
            for (let j = 0; j < row; j++) {
              origins.setXYZ(i * row + j, x, y, z);
              gust.setXY(i * row + j, k, phase - floor(phase));
            }
          }
          origins.needsUpdate = true;
          gust.needsUpdate = true;
          last = slots;
        }
        size = min(count, (fast ? 3 : 6) * slots.length);
      }
      if (data.drawRange.count !== size * folds * 6) data.setDrawRange(0, size * folds * 6);
    };
  }

  function rivergrass(source, time) {
    const grass = source.clone();
    grass.name = "rivergrass";
    grass.customProgramCacheKey = () => "moss-garden";
    grass.onBeforeCompile = (shader) => {
      shader.uniforms.draftTime = time;
      shader.vertexShader =
        "uniform float draftTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          float stem=fract(uv.y*2.);
          float eddy=dot(position.xz,vec2(1.23,.771))-draftTime*1.841;
          float wind=sin(eddy)*.58+.27*cos(2.62*eddy+1.77*draftTime);
          vec3 motion=vec3(.071*wind,-.036*abs(wind),.027*wind);
          transformed+=motion*stem*stem;
        `,
        );
    };
    return grass;
  }
  // Jackdaws circle over the tall thorn trees. Two small flights set
  // off together, shear apart on the turn and fold into a shallow glide.
  // Root, wrist and flight feathers bend at different times. The bodies
  // keep their own heading, well clear of creatures in the combat space.
  function jackdaws(t) {
    const time = clock(t);
    const wing = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    wing.name = "jackdaws";
    wing.customProgramCacheKey = () => "north-rookery";
    wing.onBeforeCompile = (shader) => {
      shader.uniforms.flightTime = time;
      shader.vertexShader =
        "attribute vec4 migration; uniform float flightTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          float phi=migration.w;
          float a=migration.x+flightTime*.166;
          float radial=migration.y+sin(a*3.+phi*.661)*1.124;
          vec3 turn=vec3(sin(a),0.,cos(a));
          vec3 along=vec3(turn.z,0.,-turn.x);
          float stamp=15.918*flightTime+phi;
          float flutter=smoothstep(.143,.943,cos(2.17*flightTime+.68*phi));
          float lift=abs(transformed.z);
          float flap=sin(stamp-2.33*lift);
          float roll=.313+.152*sin(a*2.73+phi*.71);
          float up=.181*lift+.941*flap*lift*flutter;
          transformed.x-=.143*max(0.,lift-.23)*(1.-flap);
          transformed.y+=up-.021*flutter*sin(stamp)-roll*transformed.z;
          transformed.y+=migration.z+.711*sin(3.74*a+phi*.33)-.156*flutter;
          transformed.z*=1.-.36*flutter*flap*flap;
          transformed=along*transformed.x+turn*(radial+transformed.z)+vec3(0.,transformed.y,0.);
        `,
        );
    };
    const f = new Form();
    const blue = { material: wing, tint: 0x17222b };
    const vane = { material: wing, tint: 0x1c292d };
    const black = { material: wing, tint: 0x0d1217 };
    const migration = [];
    const rng = random(t.seed + 71657);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 4 - j; i++) {
        const k = 0.816 + 0.34 * rng();
        const pt = (x, y, z, r) => (r === undefined ? [x * k, y * k, z * k] : [x * k, y * k, z * k, r * k]);
        f.sweep(
          blue,
          [
            pt(-0.214, 0, 0, 0.036),
            pt(-0.047, -0.017, 0, 0.098),
            pt(0.116, 0.017, 0, 0.064),
            pt(0.181, 0.042, 0, 0.057),
            pt(0.224, 0.051, 0, 0.041),
            pt(0.314, 0.052, 0, 0.002),
          ],
          6,
        );
        for (const s of sides) {
          polygon(f, black, [
            pt(-0.106, 0, 0),
            pt(-0.209, 0.004, s * 0.092),
            pt(-0.423, -0.026, s * 0.126),
            pt(-0.379, -0.017, 0),
          ]);
          const root = pt(0.085, 0.037, s * 0.04);
          const wrist = pt(0.147, 0.127, s * 0.291);
          const elbow = pt(-0.124, 0.042, s * 0.367);
          polygon(f, vane, [root, wrist, elbow, pt(-0.146, 0.023, s * 0.047)]);
          for (let a = 0; a < 5; a++) {
            const u = 1 - a / 5,
              v = 1 - (a + 1) / 5;
            const p = (w, d) =>
              pt(
                0.218 * w - 0.133 + d * (w * 0.073 - 0.062),
                0.043 + 0.071 * w - 0.088 * d,
                s * (0.363 - 0.071 * w + d * (0.174 + 0.136 * w)),
              );
            f.face(a % 2 ? blue : black, [p(u, 0), p(v, 0), p(v + 0.071, 1), p(u, 1)]);
          }
        }
        const angle = 0.44 + (j ? 0 : pi) + 0.145 * i;
        const height = 11.859 + 2.933 * rng();
        const radius = 31.734 + 3.517 * rng();
        const phase = 1.213 * i + 1.626 * rng();
        const count = f.parts.get(wing).p.length / 3;
        while (migration.length / 4 < count) migration.push(angle, radius, height, phase);
      }
    }
    const bird = f.bake().children[0];
    bird.geometry.setAttribute("migration", new T.Float32BufferAttribute(migration, 4));
    bird.castShadow = bird.receiveShadow = bird.frustumCulled = false;
    bird.name = "jackdaws";
    return bird;
  }

  function scene(t) {
    const root = new T.Group(),
      m = palette(t);
    root.userData.seaTime = clock(t);
    for (const r of t.rooms) {
      const f = new Stonework();
      const p = bay(r.x, r.z),
        rng = random(t.seed + 31651 + 361 * r.id);
      paviment(f, m, p, r, rng);
      perimeter(f, m, p, r, rng);
      drain(f, m, p, r, rng);
      root.add(batch(f, m, "stone-" + r.id));
    }
    const bridges = new Stonework();
    for (const b of t.spans) bridge(bridges, m, b, random(t.seed + 11321 * b.a + 173009 * b.b), t.rooms);
    root.add(batch(bridges, m, "causeways"));
    root.add(shoulders(t, m));
    for (let i = 0; i < 4; i++) root.add(towers(t, m, i));
    root.add(abyss(t));
    bakeHeat(root, m);
    if (m.stacks.length) flues.set(t, m.stacks);
    return root;
  }
  return {
    scene,
    clock,
    palette,
    light,
    bay,
    batch,
    polygon,
    ribbon,
    lancet,
    profile,
    loop,
    seal,
    chain,
    shine,
    shard,
    flame,
    pennon,
    ivy,
    rook,
    quatrefoil,
    beaconLinks,
    backdrop,
    squall,
  };
})();
