"use strict";
// Reduce vertex work in the software perspective camera. Buildings and
// paving share material batches that extend across an entire district, so
// the renderer's per-object bounds alone cannot reject a hidden street.
Art.depthPass = (() => {
  const { T } = Art;
  const cache = new WeakMap();
  function partition(mesh) {
    const g = mesh.geometry,
      index = g.index;
    if (
      !index ||
      index.count < 1500 ||
      g.groups.length ||
      mesh.material.transparent ||
      g.drawRange.start !== 0 ||
      Number.isFinite(g.drawRange.count)
    )
      return;
    const source = index.array.slice(),
      position = g.attributes.position;
    const cells = new Map();
    const point = new T.Vector3();
    const add = (box, i) =>
      box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    for (let i = 0; i < source.length; i += 3) {
      const a = source[i],
        b = source[i + 1],
        c = source[i + 2];
      const x = Math.floor((position.getX(a) + position.getX(b) + position.getX(c)) / 18);
      const z = Math.floor((position.getZ(a) + position.getZ(b) + position.getZ(c)) / 18);
      const key = x * 2048 + z;
      let r = cells.get(key);
      if (!r) {
        r = { box: new T.Box3(), points: [], shown: true };
        cells.set(key, r);
      }
      r.points.push(a, b, c);
      // A tower or beam can cross several cells. Use the full bounds
      // of its assigned triangles, not the footprint of the cell.
      add(r.box, a);
      add(r.box, b);
      add(r.box, c);
    }
    if (cells.size < 2) return;
    const groups = Array.from(cells.values(), (row) => ({
      ...row,
      points: index.array.constructor.from(row.points),
    }));
    return { g, source, index, groups, active: false };
  }
  // The software follow camera keeps the original masonry and floor
  // textures. Project the key light once per vertex, with a single
  // shadow comparison per visible fragment. The inlaid boss court and
  // moving fixtures retain their own material programs.
  function coating(view, root, canals, backdrop) {
    const shaders = new Map(),
      surfaces = [];
    const { sun, rim, sky, scene } = view;
    const power = (q, c = q.color) => c.clone().multiplyScalar(q.intensity / Math.PI);
    // The arena lamps are static. Their falloff is sampled at the
    // vertices of the masonry. Torches and light sprites keep their own pass.
    const lamps = canals ? [] : scene.children.filter((o) => o.isPointLight && o.distance > 0 && o.visible);
    const base = {
      lamps: {
        value: lamps.map((l) => new T.Vector4(l.position.x, l.position.y, l.position.z, 1 / l.distance ** 2)),
      },
      heat: { value: lamps.map((l) => power(l)) },
      band: { value: new T.Vector2(scene.fog.near, scene.fog.far) },
      sky: { value: power(sky) },
      soil: { value: power(sky, sky.groundColor) },
      sunlight: { value: power(sun) },
      shine: { value: power(rim) },
      key: { value: sun.position.clone().normalize() },
      rim: { value: rim.position.clone().normalize() },
      depth: { value: null },
      sunMatrix: { value: sun.shadow.matrix },
      fog: { value: scene.fog.color },
      eye: { value: new T.Vector3() },
      clock: view.seaTime || { value: 0 },
      damp: { value: new T.Color([0x58959d, 0x9c6642, 0x608bc6][view.game.zone] ?? 0x608bc6) },
    };
    function make(src, far) {
      const map = src.map;
      // The gilded court uses its own coordinate mapping.
      if (
        !src.vertexColors ||
        src.alphaTest ||
        src.isShaderMaterial ||
        src.isMeshBasicMaterial ||
        (map && ![Art.maps[0], Art.maps[9], Art.maps[10]].includes(map))
      )
        return null;
      const flags = map === Art.maps[9],
        walls = map === Art.maps[10];
      const material = new T.ShaderMaterial({
        uniforms: { ...base, picture: { value: map } },
        side: src.side,
        vertexColors: true,
        defines: {
          LAMPS: far ? 0 : lamps.length,
          ...(flags ? { FLAGS: 1 } : walls ? { WALL: 1 } : {}),
          ...(canals ? { DISTRICT: 1 } : {}),
          ...(far ? { DISTANT: 1 } : {}),
          ...(!map ? { SOLID: 1 } : {}),
          ...(src.shininess >= 30 ? { STEEL: 1 } : {}),
        },
        vertexShader: `
          varying vec2 at;
          varying vec4 point;
          varying vec3 shade,keyShade,shadowAt;
          uniform vec3 sky,soil,sunlight,shine,key,rim;
          uniform mat4 sunMatrix;
          #if LAMPS > 0
            uniform vec4 lamps[LAMPS];
            uniform vec3 heat[LAMPS];
          #endif
          void main(){
             vec4 world=modelMatrix*vec4(position,1.);
             vec4 p=viewMatrix*world;
             vec3 n=normalize(mat3(modelMatrix)*normal);
             shade=color*(mix(soil,sky,n.y*.5+.5)+shine*max(0.,dot(rim,n)));
             keyShade=color*sunlight*max(0.,dot(key,n));
             #if LAMPS > 0
               for(int i=0;i<LAMPS;i++){
                 vec3 d=lamps[i].xyz-world.xyz;
                 float l2=max(.01,dot(d,d)),a=l2*lamps[i].w;
                 float b=max(.0,1.-a*a);
                 shade+=color*heat[i]*(max(.0,dot(d,n))*b*b*inversesqrt(l2)/max(.13,pow(l2,.825)));
               }
             #endif
             #ifdef STEEL
               vec3 viewDir=normalize(cameraPosition-world.xyz);
               float r=1.-min(1.,abs(dot(n,viewDir)));
               float s=max(0.,1.-abs(reflect(-viewDir,n).y-.26)*2.2);
               shade+=color*(vec3(.65,.84,1.05)*s*s*s+vec3(.42,.6,.8)*r*r*r)+vec3(.035,.05,.08)*r*r*r;
             #endif
             shadowAt=(sunMatrix*vec4(world.xyz+n*.027,1.)).xyz;
             at=uv;
             point=vec4(world.xyz,-p.z);
             gl_Position=projectionMatrix*p;
          }
        `,
        fragmentShader: `
          ${view.game.delve ? Art.canals.haar : ""}
          #include <packing>
          varying vec2 at;
          varying vec4 point;
          varying vec3 shade,keyShade,shadowAt;
          uniform sampler2D picture,depth;
          uniform vec3 eye,fog,damp;
          uniform vec2 band;
          uniform float clock;
          void main(){
             #if !defined(FLAGS) && !defined(DISTANT)
               if(point.y>.175){
                  vec3 boom=eye-cameraPosition;
                  vec3 sight=point.xyz-cameraPosition;
                  float f=dot(sight,boom)/max(.0001,dot(boom,boom));
                  if(f<1.07){
                     vec3 q=sight-clamp(f,0.,1.)*boom;q.y*=.72;
                     float r=mix(.82,1.88,smoothstep(.03,.81,f));
                     #ifdef DISTRICT
                       if(f<.524)discard;
                       r+=.632+1.312*(1.-smoothstep(.52,1.,f));
                     #endif
                     if(smoothstep(r-.26,r+.31,length(q))<fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296))))discard;
                  }
               }
             #endif
             #ifdef SOLID
               vec3 tex=vec3(1.);
             #else
               vec3 tex=texture2D(picture,at).rgb;
             #endif
             #ifdef DISTANT
               float sun=1.;
             #else
               float sd=unpackRGBAToDepth(texture2D(depth,shadowAt.xy));
               float sun=step(shadowAt.z-.00009,sd);
             #endif
             vec3 c=(shade+sun*keyShade)*tex;
             #ifdef WALL
               if(at.x>.505&&at.y<.495)c+=smoothstep(.09,.37,tex.r-tex.b)*tex*vec3(1.42,.95,.32);
             #endif
             #ifdef FLAGS
                vec2 q=point.xz;
                float grain=dot(tex,vec3(.21,.72,.07));
                float sheet=.5+.147*sin(q.x*1.16+q.y*1.5)+.121*cos(q.y*2.32+sin(q.x*1.482)*3.);
                float wet=smoothstep(.521,.712,sheet-grain*.42);
                float r=1.-min(1.,abs(cameraPosition.y-point.y)/max(.16,point.w));
                float ripple=cos(q.y*17.77+clock*.483+grain*4.);
                float sill=smoothstep(.62,.91,sin(q.x*3.52+sheet*2.68+grain*1.74));
                c*=1.036+grain*.287-.281*wet;
                c+=wet*(.05+r*r*r*.487)*(damp+vec3(.37,.184,.053)*sill)*(.794+.316*ripple);
             #endif
             float fogAmt=smoothstep(band.x,band.y,point.w);
             gl_FragColor=vec4(mix(c,fog,fogAmt),1.);
             #include <colorspace_fragment>
             ${view.game.delve ? "gl_FragColor.rgb=tidalMist(gl_FragColor.rgb,point.xyz,point.w);" : ""}
          }
        `,
      });
      return material;
    }
    const visit = (node, far = false) =>
      node.traverse((o) => {
        if (!o.isMesh || o.material.transparent || o.userData.solidGround) return;
        const src = o.material;
        if (!shaders.has(src)) shaders.set(src, make(src, far));
        const mat = shaders.get(src);
        if (mat) surfaces.push({ o, mat, src, order: o.renderOrder });
      });
    visit(root);
    if (backdrop) visit(backdrop, true);
    let active = false;
    function use(on) {
      if (active === on) return;
      active = on;
      for (const { o, mat, src, order } of surfaces) {
        o.material = on ? mat : src;
        o.renderOrder = on && mat.defines.FLAGS ? -1 : order;
      }
    }
    return {
      update() {
        const texture = view.sun.shadow.map?.texture;
        base.depth.value = texture;
        base.band.value.set(scene.fog.near, scene.fog.far);
        const h = view.game.h;
        base.eye.value.set(h.x, 1.186, h.z);
        use(view.quality !== "fine" && !!texture);
      },
      reset() {
        use(false);
      },
      dispose() {
        use(false);
        for (const m of shaders.values()) m?.dispose();
      },
    };
  }
  // Split the CPU cost by layer. Scenery carries its own depth texture,
  // so a moving actor can still vanish behind a pillar. Keep ALL actors,
  // fixtures, ground indicators and effects in the main, sharper pass.
  function scenery(view, root) {
    const gl = view.gl;
    const scene = new T.Scene(),
      matrix = new T.Matrix4(),
      last = matrix.clone();
    const camera = new T.Camera();
    const target = new T.WebGLRenderTarget(1, 1, {
      colorSpace: T.SRGBColorSpace,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    });
    const image = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { picture: { value: target.texture }, distanceMap: { value: target.depthTexture } },
        depthTest: true,
        depthWrite: true,
        depthFunc: T.AlwaysDepth,
        vertexShader: `varying vec2 p;
          void main(){ p=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `varying vec2 p; uniform sampler2D picture,distanceMap;
          void main(){
             gl_FragDepth=texture2D(distanceMap,p).x;
             gl_FragColor=texture2D(picture,p);
             #include <colorspace_fragment>
          }`,
      }),
    );
    image.frustumCulled = false;
    scene.add(image);
    const size = new T.Vector2();
    let age = -1e3,
      lastCover = 0,
      stable = false;
    function render(cam) {
      const world = view.scene,
        sky = view.chase.sky;
      if (view.quality === "fine" || gl.getRenderTarget() || gl.shadowMap.needsUpdate) {
        stable = false;
        Art.lighting.render(view, world, cam);
        return;
      }
      gl.getDrawingBufferSize(size);
      const limit = view.quality === "fast" ? 163840 : 332800;
      const ratio = Math.min(1, Math.sqrt(limit / (size.x * size.y)));
      const w = Math.max(1, Math.round(size.x * ratio)),
        h = Math.max(1, Math.round(size.y * ratio));
      matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      // A fixed camera can still see the swell rolling past the hull,
      // or the moon moving across the sun as the keeper casts.
      const coverage = sky.userData.air?.coverage?.value || 0;
      const fresh =
        stable &&
        Math.abs(coverage-lastCover)<.043 &&
        view.t >= age &&
        view.t - age < (view.game?.boarding ? .144 : 1.141) &&
        target.width === w &&
        target.height === h &&
        last.elements.every((v, i) => Math.abs(v - matrix.elements[i]) < 0.00011);
      if (!fresh) {
        target.setSize(w, h);
        const dynamic = world.children.filter((o) => o.visible && !o.isLight && o !== root && o !== sky);
        try {
          for (const o of dynamic) o.visible = false;
          gl.setRenderTarget(target);
          gl.render(world, cam);
        } finally {
          gl.setRenderTarget(null);
          for (const o of dynamic) o.visible = true;
        }
        last.copy(matrix);
        age = view.t;
        lastCover = coverage;
        stable = true;
      }
      const bg = world.background,
        clear = gl.autoClear;
      try {
        gl.render(scene, camera);
        gl.autoClear = false;
        root.visible = false;
        sky.visible = false;
        world.background = null;
        gl.render(world, cam);
      } finally {
        gl.autoClear = clear;
        root.visible = true;
        sky.visible = true;
        world.background = bg;
      }
    }
    return {
      render,
      invalidate() {
        stable = false;
      },
      dispose() {
        target.dispose();
        image.geometry.dispose();
        image.material.dispose();
      },
    };
  }
  function create(world, view, canals = true, backdrop = null) {
    const flat = view.gl ? scenery(view, world) : null;
    const paint = coating(view, world, canals, backdrop);
    let rows = cache.get(world);
    if (!rows) {
      rows = [];
      world.updateWorldMatrix(true, true);
      // An index shared by two building instances cannot be shortened
      // using only one building's transform.
      const known = new Set(),
        shared = new Set();
      world.traverse((o) => {
        if (!o.isMesh) return;
        const index = o.geometry.index;
        if (known.has(index)) shared.add(index);
        else known.add(index);
      });
      world.traverse((o) => {
        if (
          !o.isMesh ||
          o.isInstancedMesh ||
          o.isSkinnedMesh ||
          shared.has(o.geometry.index) ||
          Array.isArray(o.material)
        )
          return;
        const q = partition(o);
        if (q) rows.push(q);
      });
      cache.set(world, rows);
    }
    const matrix = new T.Matrix4(),
      frustum = new T.Frustum();
    function update(cam) {
      paint.update();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const r of rows) {
        let changed = false;
        for (const group of r.groups) {
          const shown = frustum.intersectsBox(group.box);
          if (group.shown !== shown) changed = true;
          group.shown = shown;
        }
        if (!changed) continue;
        r.active = true;
        let length = 0;
        for (const { points, shown } of r.groups) {
          if (!shown) continue;
          r.index.array.set(points, length);
          length += points.length;
        }
        r.g.setDrawRange(0, length);
        r.index.clearUpdateRanges();
        if (length) r.index.addUpdateRange(0, length);
        r.index.needsUpdate = true;
      }
    }
    // Shadow maps, the still camera and the orthographic panorama all
    // require the complete index again, including off-screen casters.
    function restore() {
      flat?.invalidate();
      paint.reset();
      for (const r of rows) {
        if (!r.active) continue;
        for (const group of r.groups) group.shown = true;
        r.active = false;
        r.index.array.set(r.source);
        r.index.clearUpdateRanges();
        r.index.needsUpdate = true;
        r.g.setDrawRange(0, Infinity);
      }
    }
    return {
      update,
      render: flat?.render,
      restore,
      dispose() {
        restore();
        paint.dispose();
        flat?.dispose();
      },
    };
  }
  return { create };
})();
