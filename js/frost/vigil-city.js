"use strict";
// A watch takes place on tonight's actual plots. Once the bell rings the
// traders bring in their stock. The same stone foundations are the collision
// map, even after a roof is lifted for the camera or a software panorama.
Art.vigilCity = (() => {
  const { T, Form, pi, tau, tile, lit, alloy, random } = Art;
  const { sin, cos, abs, min, max, round } = Math;
  const A = FrostAlleys;
  const sides = [-1, 1];
  const salt = tile(2, 0x98a6ae),
    granite = tile(4, 0x778491),
    dark = tile(4, 0x404655),
    pine = tile(0, 0x995d41),
    plank = tile(0, 0x6e523f),
    copper = alloy(0xa66b42),
    gilt = alloy(0xe5ae65),
    iron = alloy(0x373b47),
    glass = lit(0xffb35e),
    ember = lit(0xed7b39);
  const watch = new WeakMap();
  const prepared = new WeakMap();
  const floor = 0.292;
  const moon = new T.Vector3(0.149, 0.163, -1).normalize();

  // One draw per house, retaining the player's kit, timber/stone atlas,
  // roof dye, facade and turn. Glass and metal use the same depth pass.
  // The custom tint also leaves Art.depthPass free to simplify the quay
  // without replacing the amber pane shader on a software follow camera.
  function paint(shader) {
    shader.uniforms.vigilTag = this.userData.vigilTag;
    shader.uniforms.vigilCell = this.userData.vigilCell;
    shader.vertexShader =
      `
      uniform vec4 vigilCell;
      attribute vec4 nightTint;
      attribute float wick;
      varying vec4 enamel;
      varying vec2 hearth;
    ` +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          `
      #include <begin_vertex>
      enamel=nightTint*3.;
      hearth=vec2(wick,position.y);
    `,
        )
        .replace(
          "#include <project_vertex>",
          `
        #include <project_vertex>
        if(isOrthographic){
          gl_Position.xy+=vigilCell.xy*gl_Position.w;
          gl_Position.z=dot(vigilCell.zw,gl_Position.zw);
        }
      `,
        );
    shader.fragmentShader =
      `
      uniform float vigilTag;
      varying vec4 enamel;
      varying vec2 hearth;
    ` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        float tile=1.-step(.5,abs(enamel.w-1.));
        float brass=1.-step(.5,abs(enamel.w-2.));
        float lantern=step(2.5,enamel.w);
        vec3 tint=enamel.rgb*mix(vec3(1.),texture2D(map,vMapUv).rgb,tile);
        float wet=1.-smoothstep(.21,1.13,hearth.y);
        diffuseColor.rgb=tint*(1.-lantern)*(.972-.39*wet);
        vec3 amber=vec3(.68,.193,.031)*hearth.x;
        totalEmissiveRadiance+=amber*(tint*.57+.053)*(1.-lantern);
        totalEmissiveRadiance+=lantern*mix(tint,vec3(1.13,.46,.084),.233*step(tint.b,tint.r));
      `,
        )
        .replace(
          "#include <specularmap_fragment>",
          `
        #include <specularmap_fragment>
        specularStrength*=(.087+.64*brass+.27*wet)*(1.-lantern);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        #include <opaque_fragment>
        if(isOrthographic)gl_FragColor.a=vigilTag;
      `,
        );
  }
  // Eaves can project slightly above head height. Compress only the
  // outer corner trim when rotating a facade onto its storm plinth.
  function inset(q, limit) {
    const bend = limit - 0.198,
      span = abs(q) - bend;
    return span <= 0 ? q : Math.sign(q) * (bend + (0.198 * span) / (0.198 + span));
  }
  function prepare(b, wall, key) {
    const dye = (v) => round(21845 * min(3, max(0, v)));
    const coord = (u) => round(65535 * min(1, max(0, u)));
    const g = Art.contours.actor(() => Art.house(b, { shuttered: true }));
    const yaw = g.rotation.y,
      c = cos(yaw),
      s = sin(yaw);
    const scale = b.type === 8 ? 0.895 : b.type === 10 || b.type === 5 || b.type === 7 ? 0.768 : 0.851;
    g.rotation.y = 0;
    g.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    const v = new T.Vector3(),
      n = new T.Vector3(),
      normal = new T.Matrix3();
    const pos = [],
      norm = [],
      tint = [],
      uv = [],
      index = [],
      windows = [];
    g.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || m.transparent || m.alphaTest) return;
      const geo = o.geometry;
      const kind = m.isMeshBasicMaterial ? 3 : m.map ? 1 : m.shininess >= 30 ? 2 : 0;
      const { position: p, normal: q, uv: u, color } = geo.attributes;
      normal.getNormalMatrix(o.matrixWorld);
      // Freeze the sails and spindle in their fixed, lashed poses.
      const id = new Int32Array(p.count);
      id.fill(-1);
      const indices = [];
      Art.contours.append(indices, geo, 0, !!Art.software);
      function emit(i) {
        if (id[i] !== -1) return id[i];
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(q, i).applyNormalMatrix(normal);
        const y = floor + scale * v.y;
        const reach = wall.r - 0.027 + 0.217 * min(1, max(0, y - 2.186));
        const dx = inset((c * v.x + s * v.z) * scale, reach);
        const dz = inset((c * v.z - s * v.x) * scale, reach);
        const j = pos.length / 3;
        pos.push(c * dx - s * dz, y, c * dz + s * dx);
        norm.push(round(n.x * 127), round(n.y * 127), round(n.z * 127));
        tint.push(dye(color.getX(i)), dye(color.getY(i)), dye(color.getZ(i)), kind * 21845);
        if (u) uv.push(coord(u.getX(i)), coord(u.getY(i)));
        else uv.push(32768, 32768);
        id[i] = j;
        return j;
      }
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i],
          e = indices[i + 1],
          d = indices[i + 2];
        const k = emit(a),
          l = emit(e),
          j = emit(d);
        index.push(k, l, j);
        if (kind !== 3 || windows.length >= 12 || tint[k * 4 + 2] > tint[k * 4]) continue;
        const x = (pos[3 * k] + pos[3 * l] + pos[3 * j]) / 3,
          y = (pos[3 * k + 1] + pos[3 * l + 1] + pos[3 * j + 1]) / 3,
          z = (pos[3 * k + 2] + pos[3 * l + 2] + pos[3 * j + 2]) / 3;
        if (y < 0.71 || windows.some((w) => (w.x - x) ** 2 + (w.z - z) ** 2 + (w.y - y) ** 2 < 0.595))
          continue;
        windows.push({ x, y, z });
      }
    });
    Art.release(g);
    // A low-frequency warm bounce on the timbers closest to a real pane.
    // No additional point lights or per-frame probes.
    const wick = new Uint8Array(pos.length / 3);
    for (let i = 0; i < pos.length; i += 3) {
      let d = 1.71;
      for (const w of windows) {
        const x = pos[i] - w.x,
          y = pos[i + 1] - w.y,
          z = pos[i + 2] - w.z;
        d = min(d, x * x + y * y + z * z);
      }
      wick[i / 3] = 0.5 + 255 * (1 - d / 1.71) ** 3;
    }
    const panes = windows
      .filter((w) => w.y < 3.62)
      .map((w) => ({ x: wall.x + c * w.x + s * w.z, z: wall.z + c * w.z - s * w.x }));
    const outline = skyline(pos, index, c, s);
    // Retain exact positions. Atlas coordinates are normalized, and the
    // three-unit range of the tint leaves room for bright copper and
    // the four integral material flags. No GPU object lives in this cache.
    const plan = {
      key,
      panes,
      outline,
      yaw,
      wick,
      pos: new Float32Array(pos),
      norm: new Int8Array(norm),
      uv: new Uint16Array(uv),
      tint: new Uint16Array(tint),
      index: pos.length / 3 < 65535 ? new Uint16Array(index) : new Uint32Array(index),
    };
    prepared.set(b, plan);
    return plan;
  }
  function shelter(b, wall) {
    const key = [
      Art.software,
      b.site,
      b.type,
      b.style,
      b.turn,
      b.skin,
      b.level,
      b.ornament,
      b.joinery?.join(""),
      b.standing,
      b.harborQuarter,
      wall.r,
      wall.x,
      wall.z,
    ].join("/");
    const prior = prepared.get(b);
    const plan = prior?.key === key ? prior : prepare(b, wall, key);
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.BufferAttribute(plan.pos, 3));
    geom.setAttribute("normal", new T.BufferAttribute(plan.norm, 3, true));
    geom.setAttribute("uv", new T.BufferAttribute(plan.uv, 2, true));
    geom.setAttribute("nightTint", new T.BufferAttribute(plan.tint, 4, true));
    geom.setAttribute("wick", new T.BufferAttribute(plan.wick, 1, true));
    // F2 may shorten an index in-place. Replays and new watches need
    // independent index buffers, visibility, materials and lifetimes.
    geom.setIndex(new T.BufferAttribute(plan.index.slice(), 1));
    geom.computeBoundingBox();
    const material = new T.MeshPhongMaterial({
      map: Art.maps[0],
      side: T.DoubleSide,
      specular: 0x919bb2,
      shininess: 42,
    });
    const tag = (material.userData.vigilTag = { value: 1 });
    const cell = new T.Vector4(0, 0, 1, 0);
    material.userData.vigilCell = { value: cell };
    material.onBeforeCompile = paint;
    const roof = new T.Mesh(geom, material);
    roof.name = "vigil-house";
    roof.castShadow = roof.receiveShadow = true;
    roof.position.set(wall.x, 0, wall.z);
    roof.rotation.y = plan.yaw;
    roof.userData.site = wall.site;
    return {
      roof,
      wall,
      panes: plan.panes,
      tag,
      cell,
      outline: plan.outline,
      height: geom.boundingBox.max.y,
      hidden: false,
    };
  }

  // The grating over the storm cellar and its sill remain visible in
  // cutaway. The outermost block ends at the exact collision rectangle.
  function cellar(f, b, w) {
    const { x, z, r } = w;
    const trim = alloy(Art.roofs[b.skin] || 0x7d6258);
    f.box(dark, x, 0.103, z, 2 * r, 0.218, 2 * r);
    f.box(granite, x, 0.222, z, 2 * r - 0.047, 0.128, 2 * r - 0.047);
    f.box(plank, x, 0.267, z, 2 * r - 0.29, 0.064, 2 * r - 0.29);
    for (const side of sides) {
      const p = (r - 0.139) * side;
      f.box(salt, x + p, 0.303, z, 0.244, 0.083, 2 * r - 0.025);
      f.box(salt, x, 0.303, z + p, 2 * r - 0.509, 0.083, 0.244);
      f.box(copper, x + p, 0.355, z, 0.048, 0.021, 2 * r - 0.253);
      f.box(copper, x, 0.355, z + p, 2 * r - 0.281, 0.021, 0.048);
      for (const d of sides) {
        const q = (r - 0.239) * d;
        f.box(iron, x + q, 0.358, z + p, 0.42, 0.037, 0.247);
        f.box(gilt, x + q, 0.381, z + p, 0.143, 0.017, 0.07);
      }
      f.box(trim, x, 0.325, z + side * 0.976, 2.14, 0.047, 0.161);
      f.box(iron, x + side * 1.031, 0.326, z, 0.118, 0.059, 1.835);
    }
    f.box(dark, x, 0.313, z, 1.954, 0.028, 1.801);
    f.box(ember, x, 0.333, z, 1.087, 0.023, 0.706);
    for (let j = -3; j <= 3; j++) f.box(iron, x + j * 0.158, 0.362, z, 0.113, 0.044, 0.783);
    for (const side of sides) f.box(copper, x, 0.367, z + side * 0.389, 1.228, 0.063, 0.061);
  }

  // All six lamp sockets exist before a household agrees to light one.
  // Interrupted bands have an open side facing the avenue, not a glowing
  // circle that could be mistaken for a lingering attack.
  function socket(f, i) {
    const { x, z } = FrostNightfall.pos(i);
    const at = (a, r, y = 0.012) => [x + sin(a) * r, y, z + cos(a) * r];
    const n = 24;
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        b = ((j + 1) * tau) / n;
      f.face(dark, [at(a, 0.174), at(a, 0.652), at(b, 0.652), at(b, 0.174)]);
      f.face(j % 4 ? copper : gilt, [
        at(a, 0.415, 0.016),
        at(a, 0.452, 0.016),
        at(b, 0.452, 0.016),
        at(b, 0.415, 0.016),
      ]);
      if (j !== (x > 0 ? 18 : 6) && j !== (x > 0 ? 17 : 5))
        f.face(copper, [at(a, 0.648), at(a, 0.701), at(b, 0.701), at(b, 0.648)]);
      if (!(j % 3)) {
        const r = j % 6 ? 0.771 : 0.972;
        f.face(gilt, [
          at(a - 0.117, 0.582, 0.019),
          at(a, r, 0.019),
          at(a + 0.117, 0.582, 0.019),
          at(a, 0.48, 0.019),
        ]);
      }
    }
  }

  // Two channels sampled by the street instead of a uniform array of
  // per-window lights. Red is contact shade, green is reflected firelight.
  // World +Z corresponds to decreasing V on the horizontal plane.
  function doorstep(blocks) {
    const width = 288,
      height = 328,
      scale = 8;
    const data = new Uint8Array(width * height * 2);
    // Every window projects the same falloff. Blit a small kernel into
    // green rather than recalculating the curve for each pane at dusk.
    const fire = new Uint8Array(65 * 65);
    for (let i = -32; i <= 32; i++)
      for (let j = -32; j <= 32; j++) {
        const d = (i * i + j * j) / (scale * scale);
        fire[(i + 32) * 65 + j + 32] = Math.round((255 * max(0, 1 - d * 0.064) ** 3) / (1 + 0.39 * d));
      }
    function glow(x, z) {
      const cx = Math.floor(width * 0.5 + x * scale),
        cz = Math.floor(height * 0.5 - z * scale);
      for (let j = max(0, cz - 32); j <= min(height - 1, cz + 32); j++) {
        let i = max(0, cx - 32);
        const last = min(width - 1, cx + 32);
        let dst = (j * width + i) * 2 + 1,
          src = (j - cz + 32) * 65 + i - cx + 32;
        for (; i <= last; i++, dst += 2, src++) if (data[dst] < fire[src]) data[dst] = fire[src];
      }
    }
    function shade(x, z, r) {
      const cx = width * 0.5 + x * scale - 0.5,
        cz = height * 0.5 - z * scale - 0.5;
      const span = (r + 1.57) * scale;
      for (let j = max(0, Math.ceil(cz - span)); j <= min(height - 1, cz + span); j++) {
        const dz = max(0, abs(j - cz) / scale - r);
        for (let i = max(0, Math.ceil(cx - span)); i <= min(width - 1, cx + span); i++) {
          const dx = max(0, abs(i - cx) / scale - r);
          const d = dx * dx + dz * dz;
          const k = (j * width + i) * 2;
          data[k] = max(data[k], Math.round(255 * max(0, 1 - d * 0.434) ** 4));
        }
      }
    }
    for (const { wall, panes } of blocks) {
      shade(wall.x, wall.z, wall.r);
      for (const pane of panes) glow(pane.x, pane.z);
    }
    const t = new T.DataTexture(data, width, height, T.RGFormat);
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // The street has a fixed stone grid. Surface relief, pools, grease along
  // the wheel ruts and reflections of actual windows share the same UVs.
  function street(time, water, blocks) {
    const stain = doorstep(blocks);
    const m = new T.MeshPhongMaterial({ map: Art.maps[9], specular: 0x88a6b2, shininess: 34 });
    m.addEventListener("dispose", () => stain.dispose());
    m.onBeforeCompile = (shader) => {
      shader.uniforms.drizzle = time;
      shader.uniforms.swell = { value: water };
      shader.uniforms.sills = { value: stain };
      shader.uniforms.lunar = { value: moon };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <map_pars_fragment>",
          `
        #include <map_pars_fragment>
        uniform float drizzle;
        uniform sampler2D swell,sills;
        uniform vec3 lunar;
        float channel(float v,float width) {
          return 1.-smoothstep(width,width+max(fwidth(v),.009),abs(v));
        }
        vec3 cutStone(vec2 v,vec2 cell) {
          return texture2D(map,cell+vec2(.006)+.973*abs(fract(v*.5)-.5)).rgb;
        }
      `,
        )
        .replace(
          "#include <map_fragment>",
          `
          vec2 p=(vMapUv-.5)*vec2(36.,-41.);
          vec2 q=p-vec2(0.,1.7);
          vec2 ax=abs(p);
          float line=ax.x-2.21;
          vec2 plots=vec2(abs(ax.x-11.28),abs(mod(q.y,7.5)-3.75));
          float edge=min(18.-ax.x,20.5-ax.y);
          vec2 sill=texture2D(sills,vMapUv).rg;

          // Long slate on the avenue, narrow drains, a worn rose in the
          // middle crossing and salt-blackened planks at the sea wall.
          vec2 lane=vec2(p.x/3.72,(p.y-1.7)/2.52);
          vec3 slab=cutStone(lane,vec2(0.,.5));
          vec3 base=slab*vec3(.688,.798,.851);
          float brass=.0;
          if(line>.021){
            vec2 side=vec2(p.y/2.31,(ax.x-2.21)/1.42);
            base=cutStone(side,vec2(0.,.5))*vec3(.523,.584,.677);
            float drain=abs(mod(q.y+1.875,3.75)-1.875);
            if(line<.528&&drain>.806) {
              base=cutStone(vec2(line/.51,(drain-.806)/.54)*.5,vec2(0.))*.69;
              brass=.286;
            }
            base*=.81+.134*smoothstep(.0,.738,min(plots.x,plots.y));
          }else if(max(abs(q.x),abs(q.y))<1.91) {
            vec3 crest=cutStone(q/3.82+.5,vec2(.5,0.));
            brass=smoothstep(.043,.32,crest.r-crest.b);
            base=crest*vec3(.434,.462,.51);
          }
          if(edge<1.315) {
            vec2 pier=18.-ax.x<20.5-ax.y?p.xy:p.yx;
            base=cutStone(pier/vec2(2.25,5.48),vec2(.5))*.61;
          }
          float rim=channel(line,.022)+channel(line-.53,.017)+channel(edge-1.309,.035);
          float gutters=channel(line-.102,.094)+channel(line-.454,.051);
          brass=clamp(brass+rim,0.,1.);
          base=mix(base,vec3(.307,.156,.056)*(.67+slab.r),min(1.,rim));
          float rut=channel(ax.x-1.142,.063)+channel(ax.x-1.331,.048);
          base*=1.-.142*rut-.218*gutters;
          vec3 vein=texture2D(swell,p*.034).rgb;
          vec3 grain=texture2D(swell,p*.189+vein.xy*.072).rgb;
          float valley=.38*vein.r+.42*vein.b+.2*grain.b-.417*base.g;
          float pool=smoothstep(.549,.639,valley+.026*rut);
          float lip=channel(valley-.594,.008);
          float relief=(.713*base.g+.17*base.r+.053*grain.g)*(1.-.819*pool)-.023*gutters;
          float shade=1.-sill.r*.627;
          diffuseColor.rgb=base*(.802+.278*vein.b)*(1.-.37*pool)*shade;

          vec3 eye=isOrthographic?vec3(0.,.73,.683):normalize(cameraPosition-vec3(p.x,0.,p.y));
          float grazing=pow(1.-max(0.,eye.y),2.);
          float stir=sin(p.y*15.73+grain.b*3.8+drizzle*1.18+vein.g*5.31);
          vec2 ray=-eye.xz/max(.46,eye.y);
          vec2 reflected=p+ray*(1.627+.32*stir)+.34*(grain.rg-.5);
          float glow=texture2D(sills,vec2(.5)+reflected/vec2(36.,-41.)).g;
          float gap=abs(eye.x+lunar.x*max(.0,eye.z)+.128*(grain.r-.5));
          float ribbon=(1.-smoothstep(.0,.254,gap))*smoothstep(.41,.91,eye.z);
          vec3 veil=vec3(.056,.117,.192)*(.5+grazing*1.17);
          veil+=vec3(.281,.063,.022)*ribbon*(.74+.26*stir);
          veil+=vec3(.587,.213,.051)*glow*(.48+.37*stir+.47*grazing);
          totalEmissiveRadiance+=veil*pool*shade*(.417+.73*grain.b);
          totalEmissiveRadiance+=vec3(.157,.044,.009)*sill.g*(.478+.538*grain.r);
          totalEmissiveRadiance+=vec3(.021,.042,.053)*lip*shade+vec3(.044,.019,.006)*brass;
        `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
          #include <normal_fragment_maps>
          normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.)*1.349);
        `,
        )
        .replace(
          "#include <specularmap_fragment>",
          `
          #include <specularmap_fragment>
          specularStrength*=.094+.317*brass+.525*pool;
        `,
        );
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(36, 41), m);
    mesh.rotation.x = -pi / 2;
    mesh.receiveShadow = true;
    mesh.name = "vigil-street";
    return mesh;
  }

  function tide(time, water) {
    water.repeat.set(1, 1);
    const m = new T.MeshBasicMaterial({ map: water });
    m.defines = { CACHED: Art.software ? 1 : 0 };
    m.onBeforeCompile = (shader) => {
      shader.uniforms.wind = time;
      shader.uniforms.lunar = { value: moon };
      shader.fragmentShader =
        `
        uniform float wind;
        uniform vec3 lunar;
      ` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          vec2 p=(vMapUv-.5)*vec2(176.,-176.);
          vec2 edge=abs(p)-vec2(18.,20.5);
          float reach=length(max(edge,0.))+min(max(edge.x,edge.y),0.);
          vec2 d=vec2(.013,.036)*wind;
          vec3 a=texture2D(map,p*.056-d*.56).rgb-.5;
          vec3 b=texture2D(map,p*.157+d+a.xy*.071).rgb-.5;
          vec3 c=texture2D(map,p*mat2(.397,.29,.186,-.489)-d*1.89+b.xy*.123).rgb-.5;
          vec3 slope=.924*a+.618*b+.41*c;
          float crest=slope.z+.25*slope.x;
          float pool=exp(-max(.0,reach)*.41);
          vec3 sea=mix(vec3(.008,.022,.056),vec3(.014,.118,.147),pool)*(.82+.73*crest);
          float breaker=.5+.5*cos(reach*3.6+crest*2.71+wind*1.77);
          float foam=smoothstep(.67,1.,breaker+.371*crest+c.z*.42)*pool;
          float spray=smoothstep(.37,.75,crest+b.x*.32+b.y*.22);
          sea+=vec3(.209,.432,.51)*(foam+.48*spray);
          float facet=smoothstep(.092,.583,dot(slope,vec3(.451,.574,.761)));
          vec3 eye=isOrthographic?vec3(0.,.73,.683):normalize(cameraPosition-vec3(p.x,-.74,p.y));
          float gap=abs(eye.x+eye.z*lunar.x+slope.x*.179);
          float copper=(1.-smoothstep(.052,.373,gap))*smoothstep(.36,.87,eye.z);
          vec3 glint=mix(vec3(.246,.471,.764),vec3(1.18,.396,.149),copper);
          float deep=smoothstep(.25,3.7,reach);
          sea+=glint*(.64*pow(facet,4.)+.212*facet+.084*copper)*deep;
          float posts=1.-smoothstep(.02,1.38,abs(mod((edge.x>edge.y?p.y:p.x)+4.2,8.4)-4.2+slope.x*.91));
          sea+=vec3(.652,.184,.027)*pool*posts*facet;
          diffuseColor.rgb=sea;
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
    const mesh = new T.Mesh(new T.PlaneGeometry(176, 176), m);
    mesh.name = "vigil-sea";
    mesh.rotation.x = -pi / 2;
    mesh.position.y = -0.74;
    return mesh;
  }

  // The runners have cleared both ends of the avenue. Only low coping,
  // tie-downs and iron flood marks remain outside the playable rectangle.
  function quay(f) {
    f.box(dark, 0, -0.662, 0, 36, 1.312, 41);
    for (const east of [true, false]) {
      const edge = east ? 17.803 : 20.318,
        span = east ? 20.5 : 18;
      const count = east ? 19 : 17;
      const length = (span * 2) / count;
      for (const s of sides) {
        const x = (p, k = 0) => (east ? s * (edge + k) : p),
          z = (p, k = 0) => (east ? p : s * (edge + k));
        function block(color, p, y, w, h, d, k = 0) {
          f.box(color, x(p, k), y, z(p, k), east ? d : w, h, east ? w : d);
        }
        for (let j = 0; j < count; j++) {
          const p = (j + 0.5) * length - span;
          block(j % 2 ? salt : granite, p, 0.047, length - 0.015, 0.096, 0.364);
          block(dark, p, -0.253, length - 0.009, 0.464, 0.413, 0.034);
          if (j % 2 === 0) {
            block(copper, p, 0.072, 0.179, 0.123, 0.393);
            block(iron, p, -0.313, 0.269, 0.757, 0.408, 0.082);
          }
        }
        for (let i = -2; i <= 2; i++) {
          const p = i * 8.4;
          block(iron, p, 0.181, 0.621, 0.258, 0.363);
          block(copper, p, 0.316, 0.741, 0.057, 0.428);
          block(glass, p, 0.24, 0.374, 0.067, 0.384);
          for (const j of sides) {
            block(iron, p + j * 0.188, 0.213, 0.057, 0.224, 0.397);
            block(gilt, p + j * 0.297, 0.348, 0.058, 0.018, 0.369);
          }
        }
      }
    }
  }

  // Shallow-draft guard ships stand off the bar. The armed brig carries
  // two reefed sails. The smaller boats repeat its forked mast signal.
  function brig(f, x, z, yaw, k, signal, chapter) {
    const c = cos(yaw),
      s = sin(yaw);
    const point = (u, h, v) => [x + k * (c * u + s * v), k * h - 0.74, z + k * (c * v - s * u)];
    const flag = 0x943437,
      navy = 0x202e43,
      rope = 0x443739;
    // Weight free canvas only. A lashing, the corners and the top edge
    // stay fast to the same rigging as the rest of the moving ship.
    function cloth(color, points, free, uv) {
      const b = f.start(color);
      const start = b.p.length / 3;
      f.face(color, points, uv);
      b.free ??= [];
      for (let i = 0; i < free.length; i++) {
        b.free[start + i] = free[i];
        if (uv) (b.stamp ??= [])[start + i] = true;
      }
    }
    const ribs = [
      [-5.41, 1.127, 2.12],
      [-4.58, 1.556, 1.83],
      [-3.37, 1.804, 1.636],
      [1.247, 1.765, 1.328],
      [3.164, 1.226, 1.503],
      [4.77, 0.473, 2.064],
      [5.832, 0.062, 3.31],
    ];
    for (const d of sides) {
      const at = (i, t) => {
        const [u, w, h] = ribs[i];
        return point(u * (0.91 + 0.09 * t), t ? -0.23 + (h + 0.23) * t : -0.493, d * w * (0.615 + 0.385 * t));
      };
      for (let i = 1; i < ribs.length; i++) {
        for (const [lo, hi, color] of [
          [0, 0.41, dark],
          [0.41, 0.461, copper],
          [0.461, 0.82, plank],
          [0.82, 1, navy],
        ])
          f.face(color, [at(i - 1, lo), at(i, lo), at(i, hi), at(i - 1, hi)]);
        f.beam(copper, at(i - 1, 1), at(i, 1), 0.094 * k);
        f.face(plank, [
          at(i - 1, 1),
          at(i, 1),
          point(ribs[i][0], ribs[i][2], 0),
          point(ribs[i - 1][0], ribs[i - 1][2], 0),
        ]);
      }
      for (let j = 0; j < 8; j++) {
        const h = 1.035 - j * 0.029,
          u = -3.047 + j * 0.582;
        f.box(iron, ...point(u, h, 1.585 * d), 0.313 * k, 0.257 * k, 0.181 * k, 0, yaw);
        f.box(j % 4 ? glass : ember, ...point(u, h, 1.601 * d), 0.22 * k, 0.172 * k, 0.19 * k, 0, yaw);
      }
      for (let j = 0; j < 3; j++) {
        const a = -4.928 + j * 0.552;
        f.box(
          j === 1 ? glass : ember,
          ...point(a, 2.529, d * 1.343),
          0.359 * k,
          0.359 * k,
          0.056 * k,
          0,
          yaw,
        );
        f.box(iron, ...point(a, 2.529, d * 1.378), 0.045 * k, 0.415 * k, 0.037 * k, 0, yaw);
      }
      f.beam(gilt, point(-5.38, 2.266, d * 1.371), point(-3.204, 2.266, d * 1.371), 0.076 * k);
      f.beam(rope, point(-5.4, 2.95, d), point(-1.86, 9.583, 0), 0.041 * k);
      f.beam(rope, point(-1.86, 8.75, 0), point(0.081, 1.516, 1.751 * d), 0.032 * k);
      f.beam(pine, point(-5.36, 2.759, d * 1.261), point(-5.36, 3.781, d * 1.261), 0.091 * k);
      f.box(signal, ...point(-5.36, 3.667, d * 1.261), 0.206 * k, 0.326 * k, 0.206 * k, 0, yaw);
      f.tip(iron, ...point(-5.36, 3.892, d * 1.261), 0.339 * k, 0.244 * k, 0.338 * k);
      for (const u of [-1.86, 2.184]) {
        const aft = u < 0,
          high = aft ? 7.704 : 6.891;
        const stay = (side, t) =>
          point(
            u + (d > 0 ? 0.966 + side * 0.461 : side * 0.651) * (1 - t),
            (aft ? 1.566 : 1.429) + high * t,
            d * (d > 0 ? 0.748 : aft ? 1.741 : 1.452) * (1 - t),
          );
        for (const j of sides) f.beam(rope, stay(j, 0), stay(j, 1), 0.036 * k);
        if (k > 1) for (let j = 1; j <= 11; j++) f.beam(rope, stay(-1, j / 15), stay(1, j / 15), 0.027 * k);
      }
    }
    f.beam(rope, point(7.214, 3.914, 0), point(2.184, 8.224, 0), 0.042 * k);
    f.beam(rope, point(-1.86, 9.677, 0), point(2.184, 8.323, 0), 0.039 * k);
    f.box(plank, ...point(-4.316, 2.093, 0), 2.039 * k, 1.692 * k, 2.67 * k, 0, yaw);
    f.box(iron, ...point(-4.316, 2.934, 0), 2.57 * k, 0.166 * k, 2.93 * k, 0, yaw);
    f.beam(copper, point(4.31, 1.661, 0), point(7.249, 3.943, 0), 0.149 * k);
    const jib = [point(2.204, 7.561, 0), point(6.785, 3.858, 0), point(3.975, 3.212, 0.584)];
    for (let i = 0; i < 3; i++) {
      cloth(i === 2 ? 0x364157 : navy, [jib[i], jib[(i + 1) % 3], point(4.318, 4.812, 0.583)], [0, 0, 0.756]);
      f.beam(rope, jib[i], jib[(i + 1) % 3], 0.044 * k);
    }
    f.beam(rope, jib[1], point(6.863, 3.641, 0), 0.054 * k);
    f.beam(rope, jib[2], point(4.08, 1.956, 0.45), 0.054 * k);
    for (const [u, h, half] of [
      [-1.86, 10.031, 2.538],
      [2.184, 8.463, 1.668],
    ]) {
      f.beam(plank, point(u, 1.39, 0), point(u, h, 0), 0.152 * k);
      f.box(signal, ...point(u, h + 0.034, 0), 0.264 * k, 0.233 * k, 0.243 * k, 0, yaw);
      const pennon = (j, v) =>
        point(u - 2.18 * j, h - 0.18 - 0.26 * j + v * 0.339 + 0.14 * sin(j * 9), 0.078 * cos(j * 6));
      for (let j = 0; j < 7; j++) {
        const a = j / 7,
          b = (j + 1) / 7;
        cloth(
          j === 1 || (chapter > 0 && j === 4) ? gilt : flag,
          [pennon(a, 0), pennon(a, 1), pennon(b, 1), pennon(b, 0)],
          [-a, -a, -b, -b],
        );
      }
      const sail = (a, v) =>
        point(
          u + 0.769 * a * half * (1 - 0.091 * v),
          h - 1 - v * (h - 4.8) - 0.29 * (1 - a * a) * v,
          0.15 + 0.605 * a * half + 0.831 * sin(pi * v) + 0.234 * (1 - a * a),
        );
      f.beam(pine, sail(-1.19, 0), sail(1.19, 0), 0.111 * k);
      for (let j = -4; j < 4; j++)
        for (let row = 0; row < 6; row++) {
          const a = j / 4,
            b = (j + 1) / 4,
            v = row / 6,
            w = (row + 1) / 6;
          const canvas = j === -1 || j === 0 ? flag : j % 2 ? 0x586d82 : 0x515f72;
          const free = (a, v) => (1 - a * a) * sin(pi * v);
          cloth(
            canvas,
            [sail(a, v), sail(a, w), sail(b, w), sail(b, v)],
            [free(a, v), free(a, w), free(b, w), free(b, v)],
            [
              [a, v],
              [a, w],
              [b, w],
              [b, v],
            ],
          );
          if (row === 5) f.beam(0x946b42, sail(a, 1), sail(b, 1), 0.053 * k);
        }
      for (const j of sides) {
        f.beam(rope, sail(j * 1.13, 0), point(u, h - 0.267, 0), 0.035 * k);
        for (let row = 0; row < 6; row++) f.beam(rope, sail(j, row / 6), sail(j, (row + 1) / 6), 0.042 * k);
      }
      f.beam(rope, sail(-1, 1), point(u - 0.78, 1.456, -1.477), 0.045 * k);
      f.beam(rope, sail(1, 1), point(u + 0.78, 1.456, 1.477), 0.045 * k);
    }
  }
  function watchtower(f, x, z, h) {
    const rnd = random(4113);
    for (let i = 0; i < 15; i++) {
      const a = (i * tau) / 15,
        r = 1.46 + rnd() * 0.96;
      f.rock(
        i % 3 ? granite : dark,
        x + r * cos(a),
        -0.27,
        z + r * sin(a),
        1.264 + rnd(),
        1.48 + rnd(),
        1.791,
        a,
        0,
        0.341,
      );
    }
    f.turn(
      salt,
      x,
      0,
      z,
      [
        [-1, 2.476],
        [1.265, 1.895],
        [1.476, 1.469],
        [h, 1.071],
      ],
      1,
      14,
    );
    for (const y of [1.086, 1.37, h - 0.673, h - 0.211, h]) {
      const width = y <= 1.37 ? 4.04 : 2.798;
      f.rod(y === h ? copper : dark, x, y, z, width, 0.184, width);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      f.rod(iron, x + sin(a) * 0.848, h + 0.884, z + cos(a) * 0.848, 0.123, 1.819, 0.123);
      if (!(i % 2)) {
        f.box(ember, x + sin(a) * 1.313, h * 0.65, z + cos(a) * 1.313, 0.281, 0.869, 0.071, 0, a);
        f.rock(gilt, x + sin(a) * 1.084, h - 0.489, z + cos(a) * 1.084, 0.26, 0.46, 0.26);
      }
    }
    f.rod(glass, x, h + 0.864, z, 1.583, 1.602, 1.583);
    f.turn(
      iron,
      x,
      h,
      z,
      [
        [1.662, 1.312],
        [1.747, 1.365],
        [2.125, 0.67],
        [2.793, 0.22],
        [3.168, 0.066],
      ],
      1,
      12,
    );
    f.rod(copper, x, h + 1.795, z, 2.693, 0.109, 2.693);
    f.rock(ember, x, h + 3.179, z, 0.252, 0.499, 0.251);
  }
  // Out at anchor beyond the fighting. A single draw covers all three
  // escorts, their rigging, side-lights and wind-flexed cloth. Bob and
  // heel about each ship's own waterline, never about the city centre.
  function fleet(time, chapter) {
    const positions = [],
      normals = [],
      uv = [],
      tints = [],
      moorings = [],
      index = [];
    for (const [x, z, yaw, k, signal] of [
      [-4.89, -35.4, 0.17, 1.131, glass],
      [14.9, -39.6, -0.49, 0.844, lit(0x7fe6fc)],
      [-35.1, 0.4, -1.38, 0.956, ember],
    ]) {
      const f = new Form();
      brig(f, x, z, yaw, k, signal, chapter);
      for (const [mat, part] of f.parts) {
        const base = positions.length / 3;
        const kind = mat.isMeshBasicMaterial ? 3 : mat.map ? 1 : mat.shininess >= 30 ? 2 : 0;
        for (let j = 0; j < part.p.length; j += 3) {
          positions.push(part.p[j], part.p[j + 1], part.p[j + 2]);
          normals.push(part.n[j], part.n[j + 1], part.n[j + 2]);
          tints.push(part.c[j], part.c[j + 1], part.c[j + 2], part.stamp?.[j / 3] ? -1 : kind);
          moorings.push(x, z, yaw, part.free?.[j / 3] ?? 0);
          uv.push(part.uv[(j / 3) * 2], part.uv[(j / 3) * 2 + 1]);
        }
        for (const i of part.idx) index.push(base + i);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setAttribute("berth", new T.Float32BufferAttribute(moorings, 4));
    geometry.setAttribute("sailTint", new T.Float32BufferAttribute(tints, 4));
    geometry.setIndex(index);
    const material = new T.MeshPhongMaterial({
      side: T.DoubleSide,
      map: Art.maps[0],
      specular: 0x685c51,
      shininess: 23,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tide = time;
      shader.vertexShader =
        `
        attribute vec4 berth,sailTint;
        uniform float tide;
        varying vec4 sail;
      ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        sail=sailTint;
        vec2 span=position.xz-berth.xy;
        float t=tide+berth.x*.471;
        vec2 tilt=vec2(.014*sin(t*1.31),.019*cos(t*1.59));
        transformed.xz-=(position.y+.74)*tilt;
        transformed.y+=.105*sin(t*1.633)+.057*cos(t*.914)+dot(span,tilt);
        if(berth.w!=0.) {
          vec2 across=vec2(sin(berth.z),cos(berth.z));
          float run=dot(vec2(across.y,-across.x),span);
          float billow=.158*sin(t*2.347+.342*run)+.087*sin(t*3.719+run*1.183+position.y);
          float pennant=.221*sin(t*5.916+run*2.863);
          transformed.xz+=across*(max(berth.w,0.)*billow-min(berth.w,0.)*pennant);
          transformed.y+=min(berth.w,0.)*.093*sin(t*4.25+run*2.321);
        }
      `,
        );
      shader.fragmentShader =
        `varying vec4 sail;\n` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          vec3 cloth=sail.rgb;
          if(abs(sail.w-1.)<.45)cloth*=texture2D(map,vMapUv).rgb;
          if(sail.w<-.5){
            // Woven compass and copper piping, bent with the canvas.
            vec2 p=abs((vMapUv-vec2(.0,.445))*vec2(.847,2.236));
            float r=length(p);
            float w=min(.119,max(.005,fwidth(r)));
            float ring=1.-smoothstep(.013,.013+w,abs(r-.282));
            float needle=1.-smoothstep(.351,.351+w,max(p.x,p.y)+3.26*min(p.x,p.y));
            float hem=1.-smoothstep(.006,.006+w*.381,abs(vMapUv.y-.91));
            float gilt=max(hem*.68,max(ring,needle));
            cloth=mix(cloth,vec3(.612,.38,.155),gilt*(1.-smoothstep(.05,.112,w)));
            cloth*=.914+.086*cos(vMapUv.x*25.13274);
          }
          diffuseColor.rgb=cloth*(1.-step(2.5,sail.w));
          totalEmissiveRadiance+=cloth*(step(2.5,sail.w)+.031);
        `,
          )
          .replace(
            "#include <specularmap_fragment>",
            `
          #include <specularmap_fragment>
          specularStrength*=mix(.043,.72,1.-step(.45,abs(sail.w-2.)));
        `,
          );
    };
    const ship = new T.Mesh(geometry, material);
    ship.name = "vigil-fleet";
    return ship;
  }

  const fog = [0x273853, 0x244058, 0x352f4c];
  function backdrop(g) {
    const chapter = g.vigil.chapter ?? 0;
    const ridge = Art.fjord([
      0x07081b,
      [0x1b2c52, 0x152e4a, 0x2e203d][chapter],
      [0x80545b, 0x505875, 0x974e53][chapter],
      0x88402e,
      0x181728,
      0x664054,
      0x0b1021,
      0x667998,
      fog[chapter],
    ]);
    const advance = ridge.userData.advance;
    ridge.userData.advance = (t) => {
      advance(t, 2);
      ridge.userData.sun.copy(moon);
    };
    ridge.userData.advance(0);
    // Reuse the actual islands, high clouds and stars of the harbor.
    // The iron moon waxes over three watches. Its penumbra stays in world
    // space, so heading, reflection, sail and horizon agree while panning.
    const sky = ridge.children.find((o) => o.material?.side === T.BackSide).material;
    sky.uniforms.uncovered = { value: [0.607, 1.13, 1.716][chapter] };
    sky.fragmentShader =
      "uniform float uncovered;\n" +
      sky.fragmentShader.replace(
        "#include <colorspace_fragment>",
        `
      vec2 disc=(v.xy-sun.xy)*vec2(12.65,12.11);
      float r=length(disc);
      if(v.z<0.&&r<3.) {
        float edge=1.-smoothstep(.976,1.01,r);
        float umbra=1.-smoothstep(.951,1.,length(disc+vec2(uncovered,.105)));
        vec2 uv=disc*.049+vec2(.615,.793);
        float dust=cloud(uv)+.12*texture2D(grain,uv*8.73).g;
        float pits=clamp(.683+.88*(dust-.5)+.074*disc.y,.23,1.);
        vec3 ore=mix(vec3(.719,.116,.042),vec3(1.762,.814,.391),pits*pits);
        ore=mix(ore,vec3(.072,.027,.038)*(.76+pits*.42),umbra);
        float crust=exp(-59.*abs(r-.974));
        float halo=exp(-2.86*abs(r-1.));
        float mist=cloud(v.xy*vec2(.19,1.17)+vec2(.591+clock*.00078,.521));
        float strands=smoothstep(.536,.736,mist)*.61;
        vec3 wax=ore*(1.-strands)+vec3(.369,.154,.074)*strands;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,wax,edge);
        gl_FragColor.rgb+=vec3(1.,.239,.082)*(.659*crust+.224*halo)*(1.-strands);
      }
      #include <colorspace_fragment>
    `,
      );
    return ridge;
  }

  // Instanced strips of ground mist and cinders advect across the alleys.
  // Animation uses the combat clock. A pause never advances the pattern.
  function squall(time, smoke, festive) {
    const count = smoke ? 18 : 146;
    const geom = new T.InstancedBufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geom.setIndex([0, 1, 2, 0, 2, 3]);
    const stream = [],
      direction = [],
      rnd = random(smoke ? 149 : 537);
    for (let i = 0; i < count; i++) {
      // Follow open corridors even on a completely built island. On a
      // cached camera there is no depth buffer to hide an ember which
      // would otherwise appear to fly through a house.
      const along = rnd() < 0.51,
        sign = i % 2 ? 1 : -1;
      const lane = smoke || rnd() < 0.49 ? 11.4 : 3.67;
      const x = sign * (along ? lane + rnd() * 0.31 - 0.155 : smoke ? 7 + rnd() * 6 : 1 + rnd() * 12.39);
      const z = along ? 31.66 * rnd() - 15.83 : 7.5 * Math.floor(rnd() * 5) - 17.05 + 0.31 * rnd() - 0.155;
      stream.push(x, (smoke ? 0.381 : 1.9) * (0.16 + rnd()), z, rnd());
      direction.push(along ? 0 : 1, along ? 1 : 0);
    }
    geom.setAttribute("origin", new T.InstancedBufferAttribute(new Float32Array(stream), 4));
    geom.setAttribute("drift", new T.InstancedBufferAttribute(new Float32Array(direction), 2));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: smoke ? T.NormalBlending : T.AdditiveBlending,
      defines: { MIST: smoke ? 1 : 0 },
      uniforms: { clock: time, festive: { value: festive ? 1 : 0 } },
      vertexShader: `
        uniform float clock;
        attribute vec4 origin;
        attribute vec2 drift;
        varying vec2 p;
        varying vec3 air;
        void main() {
          p=position.xy;
          float phase=origin.w;
          float seed=fract(phase*17.619);
          float t=clock*(.78+seed*.43);
          vec3 world=origin.xyz;
          #if MIST == 1
            float life=fract(phase+.059*t);
            float reach=7.31*(life-.5);
            float gust=.574*sin(life*3.1+seed*6.28);
            world.y+=.462*life;
            vec2 size=vec2(3.21+seed*3.21,.58+.617*life);
          #else
            float life=fract(phase+.212*t);
            float reach=6.28*(life-.5)+.332*sin(t*2.93);
            float gust=.447*cos(seed*7.+t*1.523);
            world.y+=.091+life*.8+.237*sin(t*3.+phase*5.);
            vec2 size=vec2(.038+seed*.046,.009+.012*phase);
          #endif
          world.xz+=reach*drift+gust*drift.yx;
          vec4 clip=modelViewMatrix*vec4(world,1.);
          float fade=smoothstep(1.14,4.37,-clip.z)*(1.-smoothstep(36.,61.,-clip.z));
          air=vec3(phase,seed,sin(life*3.14159)*fade);
          vec2 tangent=normalize((viewMatrix*vec4(drift.x,.263*cos(t*4.36),drift.y,0.)).xy+vec2(.001));
          #if MIST == 1
            tangent=vec2(1.,0.);
          #endif
          clip.xy+=mat2(tangent.x,tangent.y,-tangent.y,tangent.x)*(p*size);
          gl_Position=projectionMatrix*clip;
        }
      `,
      fragmentShader: `
        varying vec2 p;
        varying vec3 air;
        uniform float clock,festive;
        void main(){
          float core=max(0.,1.-dot(p,p));
          #if MIST == 1
            float thread=sin(p.x*11.+p.y*2.+air.y*6.2+clock*.39);
            float veil=.53+.34*sin(p.y*4.5+thread)+.13*thread;
            gl_FragColor=vec4(vec3(.157,.262,.394),core*core*air.z*(.084+.169*veil));
          #else
            vec3 c=mix(vec3(.287,.368,.476),vec3(1.,.337,.061),step(.483,air.x));
            c=mix(c,vec3(1.,.714,.291),festive*step(.648,air.y));
            gl_FragColor=vec4(c,core*air.z*.697);
          #endif
          #include <colorspace_fragment>
        }
      `,
    });
    const obj = new T.Mesh(geom, m);
    obj.name = smoke ? "vigil-mist" : "vigil-cinders";
    obj.frustumCulled = false;
    return obj;
  }

  let wavePattern;
  function scene(g) {
    const plots = new Map(g.s.buildings.map((b) => [b.site, b]));
    const walls = g.vigil.map?.walls ?? A.make(g.s.buildings).walls;
    const f = new Form(),
      blocks = [];
    for (const wall of walls) {
      const b = plots.get(wall.site);
      cellar(f, b, wall);
      blocks.push(shelter(b, wall));
    }
    for (let i = 0; i < 6; i++) socket(f, i);
    quay(f);
    watchtower(f, 31.87, -21.095, 8.398);
    watchtower(f, -24.09, 34.801, 6.491);
    const terrain = f.bake();
    terrain.name = "vigil-city";
    // Keep the deterministic 384 px source between watches. Only the
    // clone enters WebGL and is released with this battle's landscape.
    const time = { value: 0 },
      water = (wavePattern ??= Art.waveNoise()).clone();
    terrain.userData.seaTime = time;
    terrain.add(tide(time, water), street(time, water, blocks), fleet(time, g.vigil.chapter));
    for (const b of blocks) terrain.add(b.roof);
    watch.set(terrain, blocks);
    return terrain;
  }

  // An upright panorama can see two or three houses in one pixel. Pack
  // each complete silhouette into a separate rectangle of the existing
  // first readback. Integer translations in clip space preserve the exact
  // sample grid, shadow UVs, surface shading, fog and texture derivatives.
  // The second readback is the unbroken street, with the same shadows.
  function layout(blocks, camera, w, h) {
    const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const clip = new T.Matrix4();
    const boxes = [];
    for (const { roof, wall, cell } of blocks) {
      const p = roof.geometry.getAttribute("position").array;
      const m = clip.multiplyMatrices(vp, roof.matrixWorld).elements;
      let left = 1,
        right = -1,
        low = 1,
        high = -1;
      for (let i = 0; i < p.length; i += 3) {
        const x = m[0] * p[i] + m[4] * p[i + 1] + m[8] * p[i + 2] + m[12];
        const y = m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13];
        left = min(left, x);
        right = max(right, x);
        low = min(low, y);
        high = max(high, y);
      }
      const x = Math.floor((left + 1) * w * 0.5) - 1;
      const y = Math.floor((low + 1) * h * 0.5) - 1;
      const x1 = Math.ceil((right + 1) * w * 0.5) + 1;
      const y1 = Math.ceil((high + 1) * h * 0.5) + 1;
      // Narrow, cropped and partial views retain the regular opaque pass.
      if (x < 0 || y < 0 || x1 > w || y1 > h) return null;
      boxes.push({ x, y, width: x1 - x, height: y1 - y, z: wall.z, site: wall.site, cell });
    }
    boxes.sort((a, b) => b.height - a.height);
    let x = 0,
      y = 0,
      line = 0;
    for (const box of boxes) {
      if (x + box.width > w) {
        y += line;
        x = line = 0;
      }
      if (y + box.height > h) return null;
      box.dx = x - box.x;
      box.dy = y - box.y;
      x += box.width;
      line = max(line, box.height);
    }
    // Only after the entire layout fits. Bring the atlas in front of any
    // original quay while retaining depth ordering within each house.
    for (const b of boxes) b.cell.set((2 * b.dx) / w, (2 * b.dy) / h, 0.103, -0.889);
    return new Map(boxes.map((b) => [b.site, b]));
  }
  // The sea's 127/128 tag and the rest of the opaque ground are untouched.
  const roofID = (a) => (a < 7 || a > 81 || (a & 3) === 2 ? -1 : (a - 6) >> 2);
  function capture(rgba, baseRGBA, width, height, atlas) {
    const boxes = [];
    for (let y = 0; y < height; y++) {
      let j = y * width * 4 + 3;
      for (let x = 0; x < width; x++, j += 4) {
        const site = roofID(rgba[j]);
        if (site < 0 || (atlas && !boxes[site] && !atlas.has(site))) continue;
        const b = (boxes[site] ??= { site, x, y, right: x, top: y });
        if (x < b.x) b.x = x;
        if (x > b.right) b.right = x;
        b.top = y;
      }
    }
    const tiles = [],
      layers = [];
    let pixels = 0;
    // The fixed camera looks along -Z. The quay layout guarantees
    // separated footprints; nearer rows composite over distant ones.
    if (atlas) boxes.sort((a, b) => atlas.get(a.site).z - atlas.get(b.site).z);
    for (const b of boxes) {
      if (!b) continue;
      const { site } = b,
        slot = atlas?.get(site);
      const x = b.x - (slot?.dx ?? 0),
        y = b.y - (slot?.dy ?? 0);
      const w = b.right - b.x + 1,
        h = b.top - b.y + 1;
      const sprite = document.createElement("canvas");
      sprite.width = w;
      sprite.height = h * 2;
      const ctx = sprite.getContext("2d");
      const tile = ctx.createImageData(w, h * 2);
      const d = tile.data,
        stride = w * h * 4;
      for (let row = 0; row < h; row++) {
        let dst = row * w * 4;
        let src = ((row + b.y) * width + b.x) * 4,
          at = ((row + y) * width + x) * 4;
        for (let col = 0; col < w; col++, src += 4, dst += 4, at += 4) {
          const id = roofID(rgba[src + 3]);
          if (id === site) {
            for (let k = 0; k < 3; k++) d[dst + k] = rgba[src + k];
            d[dst + 3] = 255;
          }
          const under = atlas || id >= 0 ? baseRGBA : rgba;
          for (let k = 0; k < 3; k++) d[stride + dst + k] = under[at + k];
          d[stride + dst + 3] = 255;
        }
      }
      ctx.putImageData(tile, 0, 0);
      pixels += w * h * 2;
      tiles.push({ sprite, site, x, y, w, h, mix: 1 });
      if (atlas) layers.push(d);
    }
    // Replace the temporary atlas with the complete panorama in-place.
    if (atlas) {
      rgba.set(baseRGBA);
      for (const [i, tile] of tiles.entries()) {
        const { x, y, w, h, site } = tile,
          d = layers[i];
        for (let row = 0; row < h; row++) {
          let dst = ((row + y) * width + x) * 4,
            src = row * w * 4;
          for (let col = 0; col < w; col++, src += 4, dst += 4) {
            if (!d[src + 3]) continue;
            for (let k = 0; k < 3; k++) rgba[dst + k] = d[src + k];
            rgba[dst + 3] = 8 + 4 * site;
          }
        }
      }
    }
    return { pixels, tiles, last: null, signature: null };
  }
  // The overhead camera has a fixed inclination. Measure each roof's
  // projected silhouette in narrow strips once. A bell tower must not
  // make the low roof next to its spire hide half a street too soon.
  const incline = 23 / 18.23,
    strips = 48,
    center = strips / 2,
    resolution = 7;
  function skyline(pos, index, c, s) {
    const lo = new Float32Array(strips).fill(Infinity);
    const hi = new Float32Array(strips).fill(-Infinity);
    const u = new Float32Array(pos.length / 3),
      v = new Float32Array(u.length);
    function add(k, d) {
      if (d < lo[k]) lo[k] = d;
      if (d > hi[k]) hi[k] = d;
    }
    for (let i = 0; i < u.length; i++) {
      const x = pos[i * 3],
        y = pos[i * 3 + 1],
        z = pos[i * 3 + 2];
      u[i] = (c * x + s * z) * resolution + center;
      v[i] = c * z - s * x - y * incline;
      add(u[i] | 0, v[i]);
    }
    function edge(a, b) {
      const start = u[a] | 0,
        end = u[b] | 0;
      if (start === end) return;
      const slope = (v[b] - v[a]) / (u[b] - u[a]),
        last = max(start, end);
      for (let i = min(start, end) + 1; i <= last; i++) {
        const y = v[a] + slope * (i - u[a]);
        add(i - 1, y);
        add(i, y);
      }
    }
    for (let i = 0; i < index.length; i += 3) {
      edge(index[i], index[i + 1]);
      edge(index[i + 1], index[i + 2]);
      edge(index[i + 2], index[i]);
    }
    return { lo, hi };
  }
  function coversProfile(row, p) {
    const x = p.x - row.wall.x,
      z = p.z - row.wall.z;
    const ease = row.hidden ? 0.234 : 0,
      boss = p.kind === 2;
    const radius = (boss ? 0.748 : 0.459) + ease;
    if (z > row.wall.r + radius || abs(x) > row.wall.r + radius + 0.19) return false;
    const first = max(0, Math.floor((x - radius) * resolution + center));
    const last = min(strips - 1, Math.floor((x + radius) * resolution + center));
    const boots = z - floor * incline + 0.088 + ease,
      head = z - (boss ? 3.3 : 1.96) * incline - 0.088 - ease;
    for (let i = first; i <= last; i++) {
      if (row.outline.lo[i] <= boots && row.outline.hi[i] >= head) return true;
    }
    return false;
  }
  // Intersect the camera ray to each fighter's boots with the expanded
  // footprint and measured height of a real house. Orthographic rays are
  // parallel. A follow camera can be inside, or even behind, a second
  // building. A slightly larger exit margin avoids toggling on a corner.
  function blocksSight(row, cam, p) {
    const m = cam.matrixWorld.elements;
    if (cam.isOrthographicCamera && abs(m[8]) < 0.0001 && abs(m[10] / m[9] - incline) < 0.001)
      return coversProfile(row, p);
    const dx = cam.isOrthographicCamera ? m[8] * 112 : m[12] - p.x;
    const dz = cam.isOrthographicCamera ? m[10] * 112 : m[14] - p.z;
    const dy = cam.isOrthographicCamera ? m[9] * 112 : m[13] - 0.292;
    const b = row.wall,
      r = b.r + (p.kind === 2 ? 0.729 : 0.44) + (row.hidden ? 0.297 : 0);
    if ((abs(dx) < 1e-6 && abs(p.x - b.x) > r) || (abs(dz) < 1e-6 && abs(p.z - b.z) > r)) return false;
    const tx = abs(dx) < 1e-6 ? 0 : (b.x - p.x) / dx,
      tz = abs(dz) < 1e-6 ? 0 : (b.z - p.z) / dz;
    const sx = abs(dx) < 1e-6 ? Infinity : r / abs(dx),
      sz = abs(dz) < 1e-6 ? Infinity : r / abs(dz);
    const start = max(0, tx - sx, tz - sz),
      end = min(1, tx + sx, tz + sz);
    return end > start && end * end * (dx * dx + dz * dz) > 0.0036 && start * dy + 0.292 < row.height + 0.07;
  }
  function cover(view, blocks) {
    let forced,
      signature = "";
    const vp = new T.Matrix4(),
      frustum = new T.Frustum(),
      at = new T.Vector3();
    const subjects = [];
    function mask(camera, h, foes, focus) {
      if (forced !== undefined) return signature;
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(vp);
      subjects.length = 0;
      subjects.push(h);
      if (focus && Number.isFinite(focus.x + focus.z) && focus !== h) subjects.push(focus);
      for (const e of foes ?? []) {
        if (e === focus || e.hp <= 0) continue;
        const d = (e.x - h.x) ** 2 + (e.z - h.z) ** 2;
        if (d > (e.kind === 2 ? 196 : 95)) continue;
        if (frustum.containsPoint(at.set(e.x, 1, e.z))) subjects.push(e);
      }
      let next = "";
      for (const row of blocks) {
        let hide = false;
        for (const unit of subjects) {
          if (!blocksSight(row, camera, unit)) continue;
          hide = true;
          break;
        }
        row.hidden = hide;
        row.roof.visible = !hide;
        if (hide) next += (next ? "." : "") + row.wall.site;
      }
      if (next !== signature) {
        signature = next;
        if (view.gl && (!view.software || camera.isPerspectiveCamera)) view.gl.shadowMap.needsUpdate = true;
      }
      return signature;
    }
    // Direct rendering and F2 use untouched geometry. Compute the atlas
    // only after Three has updated every matrix for the panorama pass.
    let atlas;
    function arrange(renderer, scene, camera) {
      if (!forced || atlas !== undefined || !camera.isOrthographicCamera) return;
      const target = renderer.getRenderTarget();
      if (target) atlas = layout(blocks, camera, target.width, target.height);
    }
    if (view.software) for (const row of blocks) row.roof.onBeforeRender = arrange;
    // Neither pass disturbs the actual cover or its hysteresis. In the
    // street pass cast the same shadows but draw the roofs out of frame.
    function setRoofs(visible) {
      forced = visible;
      if (visible) atlas = undefined;
      const cast = visible === false && !!atlas;
      for (const row of blocks) {
        row.roof.visible = cast || (visible ?? !row.hidden);
        row.cell.set(cast ? 4 : 0, 0, 1, 0);
        row.tag.value = visible && view.software ? (8 + 4 * row.wall.site) / 255 : 1;
      }
    }
    const bySite = new Map(blocks.map((row) => [row.wall.site, row]));
    function updateBackdrop(canvas, cuts, t) {
      const dt = cuts.last === null ? Infinity : t - cuts.last;
      cuts.last = t;
      if (cuts.signature === signature) return;
      const jump = dt <= 0 || dt > 0.19 || view.feedback === 0;
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      cuts.signature = signature;
      // Advance *all* opacities before compositing any pixels. A reversal
      // half-way through a transition resumes from its actual opacity.
      for (const tile of cuts.tiles) {
        const target = bySite.get(tile.site)?.hidden ? 0 : 1;
        tile.dirty = tile.mix !== target;
        if (!tile.dirty) continue;
        tile.mix = jump
          ? target
          : tile.mix + Math.sign(target - tile.mix) * min(abs(target - tile.mix), dt / 0.11);
        if (tile.mix !== target) cuts.signature = null;
      }
      for (const tile of cuts.tiles) {
        if (!tile.dirty) continue;
        const { x, y, w, h, sprite } = tile;
        ctx.globalAlpha = 1;
        ctx.drawImage(sprite, 0, h, w, h, x, y, w, h);
        // Clip all contributing layers to the changed rectangle. This
        // restores a far window instead of revealing a patch of street
        // through it when a nearer steeple is lifted out of view.
        for (const other of cuts.tiles) {
          if (!other.mix) continue;
          const u = max(x, other.x),
            v = max(y, other.y);
          const width = min(x + w, other.x + other.w) - u;
          const height = min(y + h, other.y + other.h) - v;
          if (width <= 0 || height <= 0) continue;
          ctx.globalAlpha = other.mix;
          ctx.drawImage(other.sprite, u - other.x, v - other.y, width, height, u, v, width, height);
        }
      }
      ctx.restore();
    }
    return {
      mask,
      setRoofs,
      updateBackdrop,
      capture(rgba, base, w, h) {
        const result = capture(rgba, base, w, h, atlas);
        atlas = undefined;
        return result;
      },
    };
  }
  function lights(v, chapter) {
    const { sun, sky, rim, scene } = v;
    scene.background.set(fog[chapter]);
    scene.fog.color.copy(scene.background);
    sky.color.set(0x8eabd9);
    sky.groundColor.set(0x795970);
    sky.intensity = 1.056;
    sun.color.set(0xa1c9ff);
    sun.intensity = 1.764;
    sun.position.set(-19, 34, -23);
    Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, far: 94 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.000124;
    rim.color.set([0xfb905b, 0x78dce8, 0xee705f][chapter]);
    rim.intensity = [0.932, 1.197, 1.051][chapter];
    rim.position.set(13, 5, 7);
    if (v.gl) v.gl.shadowMap.needsUpdate = true;
  }
  function create(v, terrain) {
    const blocks = watch.get(terrain);
    const time = terrain.userData.seaTime;
    const { chapter = 0, festive } = v.game.vigil;
    lights(v, chapter);
    const smoke = squall(time, true, festive),
      ash = squall(time, false, festive);
    const air = new T.Group();
    air.add(smoke, ash);
    v.scene.add(air);
    let closed = false;
    function update(t, dt, camera) {
      time.value = t;
      const small = v.quality === "fast" || (v.software && v.quality !== "fine");
      const calm = v.feedback === 0;
      smoke.geometry.instanceCount = small ? 8 : 18;
      ash.geometry.instanceCount = small ? 53 : 146;
      ash.visible = !calm;
      smoke.visible = !calm || !!camera?.isPerspectiveCamera;
    }
    update(v.t ?? 0, 0, v.camera);
    return {
      ...cover(v, blocks),
      update,
      dispose() {
        if (closed) return;
        closed = true;
        Art.release(air);
        watch.delete(terrain);
      },
    };
  }
  return { scene, create, backdrop };
})();
