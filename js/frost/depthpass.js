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
  function coating(view, root) {
    const shaders = new Map(),
      surfaces = [];
    const { sun, rim, sky, scene } = view;
    const power = (q, c = q.color) => c.clone().multiplyScalar(q.intensity / Math.PI);
    const base = {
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
      clock: view.seaTime,
      damp: { value: new T.Color([0x58959d, 0x9c6642, 0x608bc6][view.game.zone]) },
    };
    function make(src) {
      const map = src.map;
      // The gilded court uses its own coordinate mapping.
      if (![Art.maps[0], Art.maps[9], Art.maps[10]].includes(map)) return null;
      const flags = map === Art.maps[9],
        walls = map === Art.maps[10];
      const material = new T.ShaderMaterial({
        uniforms: { ...base, picture: { value: map } },
        side: src.side,
        vertexColors: true,
        defines: flags ? { FLAGS: 1 } : walls ? { WALL: 1 } : {},
        vertexShader: `
          varying vec2 at;
          varying vec4 point;
          varying vec3 shade,keyShade,shadowAt;
          uniform vec3 sky,soil,sunlight,shine,key,rim;
          uniform mat4 sunMatrix;
          void main(){
             vec4 world=modelMatrix*vec4(position,1.);
             vec4 p=viewMatrix*world;
             vec3 n=normalize(mat3(modelMatrix)*normal);
             shade=color*(mix(soil,sky,n.y*.5+.5)+shine*max(0.,dot(rim,n)));
             keyShade=color*sunlight*max(0.,dot(key,n));
             shadowAt=(sunMatrix*vec4(world.xyz+n*.027,1.)).xyz;
             at=uv;
             point=vec4(world.xyz,-p.z);
             gl_Position=projectionMatrix*p;
          }
        `,
        fragmentShader: `
          #include <packing>
          varying vec2 at;
          varying vec4 point;
          varying vec3 shade,keyShade,shadowAt;
          uniform sampler2D picture,depth;
          uniform vec3 eye,fog,damp;
          uniform float clock;
          void main(){
             #ifndef FLAGS
               if(point.y>.175){
                  vec3 boom=eye-cameraPosition;
                  vec3 sight=point.xyz-cameraPosition;
                  float f=dot(sight,boom)/max(.0001,dot(boom,boom));
                  if(f<1.07){
                     if(f<.524)discard;
                     vec3 q=sight-clamp(f,0.,1.)*boom;q.y*=.72;
                     float r=mix(.82,1.88,smoothstep(.03,.81,f))+.632+1.312*(1.-smoothstep(.52,1.,f));
                     if(smoothstep(r-.26,r+.31,length(q))<fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296))))discard;
                  }
               }
             #endif
             vec3 tex=texture2D(picture,at).rgb;
             float sd=unpackRGBAToDepth(texture2D(depth,shadowAt.xy));
             float sun=step(shadowAt.z-.00009,sd);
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
             float fogAmt=smoothstep(9.82,39.85,point.w);
             gl_FragColor=vec4(mix(c,fog,fogAmt),1.);
             #include <colorspace_fragment>
          }
        `,
      });
      return material;
    }
    root.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return;
      const src = o.material;
      if (!shaders.has(src)) shaders.set(src, make(src));
      const mat = shaders.get(src);
      if (mat) surfaces.push({ o, mat, src, order: o.renderOrder });
    });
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
      stable = false;
    function render(cam) {
      const world = view.scene,
        sky = view.chase.sky;
      if (view.quality === "fine" || gl.getRenderTarget() || gl.shadowMap.needsUpdate) {
        stable = false;
        gl.render(world, cam);
        return;
      }
      gl.getDrawingBufferSize(size);
      const limit = view.quality === "fast" ? 163840 : 332800;
      const ratio = Math.min(1, Math.sqrt(limit / (size.x * size.y)));
      const w = Math.max(1, Math.round(size.x * ratio)),
        h = Math.max(1, Math.round(size.y * ratio));
      matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const fresh =
        stable &&
        view.t >= age &&
        view.t - age < 1.141 &&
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
  function create(world, view) {
    const flat = view.gl ? scenery(view, world) : null;
    const paint = coating(view, world);
    let rows = cache.get(world);
    if (!rows) {
      rows = [];
      world.updateWorldMatrix(true, true);
      world.traverse((o) => {
        if (!o.isMesh || Array.isArray(o.material)) return;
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
