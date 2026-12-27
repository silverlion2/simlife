"use strict";
// Spatial resolve for the scene only. No history buffers, so a rapidly
// moving blade does not leave a ghost. Text, reticles and menus are drawn
// afterwards. Preserve HDR input to the independent bloom calculation.
Art.antialias = (() => {
  const { T } = Art;
  const kernel = `
    float localLight(vec4 v){
      #ifdef FLAT_WORLD
        // A cached backdrop is behind this premultiplied layer. Detect
        // silhouette edges even where the foreground is dark leather.
        return dot(v.rgb,vec3(.2126,.7152,.0722))+.263*(1.-v.a);
      #else
        return sqrt(max(0.,dot(min(vec3(1.),v.rgb),vec3(.2126,.7152,.0722))));
      #endif
    }
    vec4 resolveEdges(vec4 raw){
      vec4 north=texture2D(image,at+vec2(0.,px.y));
      vec4 south=texture2D(image,at-vec2(0.,px.y));
      vec4 east=texture2D(image,at+vec2(px.x,0.));
      vec4 west=texture2D(image,at-vec2(px.x,0.));
      float c=localLight(raw), n=localLight(north), s=localLight(south);
      float e=localLight(east), w=localLight(west);
      float high=max(c,max(max(n,s),max(e,w)));
      float change=high-min(c,min(min(n,s),min(e,w)));
      vec2 slope=abs(vec2(e-w,n-s));
      #ifdef FLAT_WORLD
        vec4 cover=vec4(north.a,south.a,east.a,west.a);
        float range=max(max(abs(cover.x-raw.a),abs(cover.y-raw.a)),
                         max(abs(cover.z-raw.a),abs(cover.w-raw.a)));
        change=max(change,range*.599);
        slope=max(slope,abs(vec2(east.a-west.a,north.a-south.a))*.598);
      #endif
      float threshold=max(.044,.123*high);
      if(change<=threshold)return raw;
      slope/=change;
      // A diagonal step spans two axes. A foil, pin or specular detail can
      // be a single pixel across. Keep more of its intensity than a step's.
      float corner=min(slope.x,slope.y);
      float sharp=max(slope.x,slope.y);
      float ratio=(.34*(1.-sharp)+.18*(sharp-corner)+.48*corner)
                   *smoothstep(threshold,threshold*2.35,change);
      #ifdef FLAT_WORLD
        return mix(raw,(north+south+east+west)*.25,ratio);
      #else
        // Soft clipping only in the coverage estimate avoids widening a
        // hot spark. Blend between radiometric and perceptual averages.
        vec3 a=min(north.rgb,vec3(1.)),b=min(south.rgb,vec3(1.));
        vec3 d=min(east.rgb,vec3(1.)),f=min(west.rgb,vec3(1.));
        vec3 mid=min(raw.rgb,vec3(1.));
        vec3 lit=mix(raw.rgb,(a+b+d+f)*.25,ratio);
        vec3 arc=mix(sqrt(max(mid,vec3(0.))),
          .25*(sqrt(max(vec3(0.),a))+sqrt(max(vec3(0.),b))+
               sqrt(max(vec3(0.),d))+sqrt(max(vec3(0.),f))),ratio);
        return vec4(mix(lit,arc*arc+(raw.rgb-mid)*(1.-ratio),.41),raw.a);
      #endif
    }
  `;
  // On a software context the combat layer is rendered straight into
  // the canvas over a separately cached scene. Copy the live pixels
  // once on the device. This path needs neither a depth texture nor HDR.
  // The city and the stage behind an orthographic fight are already
  // cached. Shade the union of tiles around living rigs (including
  // their weapons and falling bodies). A close camera still sees the
  // whole moving stage. Each tile can occur at most once, even in a pack.
  function field() {
    const nx = 36,
      ny = 24;
    const seen = new Uint8Array(nx * ny);
    const point = new T.Vector3();
    const geometry = new T.PlaneGeometry(2, 2, nx, ny);
    const index = geometry.index.setUsage(T.DynamicDrawUsage);
    const src = index.array.slice();
    let full = true;
    function include(actor, camera) {
      if (!actor?.visible) return;
      const scale = Math.max(1, actor.matrixWorld.getMaxScaleOnAxis());
      point.setFromMatrixPosition(actor.matrixWorld);
      point.y += 1.24 * scale;
      point.project(camera);
      const dx = 3.15 * scale * camera.projectionMatrix.elements[0];
      const dy = 2.89 * scale * camera.projectionMatrix.elements[5];
      const l = Math.max(0, Math.floor((1 + point.x - dx) * nx * 0.5));
      const r = Math.min(nx, Math.ceil((1 + point.x + dx) * nx * 0.5));
      if (l >= r) return;
      const bottom = Math.min(ny, Math.ceil((1 - point.y + dy) * ny * 0.5));
      const top = Math.max(0, Math.floor((1 - point.y - dy) * ny * 0.5));
      for (let y = top; y < bottom; y++) seen.fill(1, y * nx + l, y * nx + r);
    }
    function frame(view) {
      const { camera, hero, units } = view;
      if (!camera?.isOrthographicCamera || !hero?.matrixWorld || !units) {
        if (!full) {
          index.array.set(src);
          index.needsUpdate = true;
          geometry.setDrawRange(0, src.length);
          full = true;
        }
        return true;
      }
      full = false;
      seen.fill(0);
      include(hero, camera);
      include(view.companion?.rig, camera);
      for (const actor of units.values()) include(actor, camera);
      let n = 0;
      for (let tile = 0; tile < seen.length; tile++) {
        if (!seen[tile]) continue;
        const at = tile * 6;
        for (let i = 0; i < 6; i++) index.array[n++] = src[at + i];
      }
      if (!n) return false;
      geometry.setDrawRange(0, n);
      index.needsUpdate = true;
      return true;
    }
    return { geometry, frame };
  }
  const flat = new WeakMap();
  function copyPass(gl) {
    const context = gl.getContext();
    if (context.getContextAttributes()?.antialias) return null;
    const camera = new T.Camera(),
      stage = new T.Scene();
    const { geometry, frame } = field();
    const px = new T.Vector2();
    const image = { value: null };
    const material = new T.ShaderMaterial({
      uniforms: { image, px: { value: px } },
      defines: { FLAT_WORLD: 1 },
      vertexShader: `varying vec2 at; void main(){
        at=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
      fragmentShader: `varying vec2 at;
        uniform vec2 px;
        uniform sampler2D image;
        ${kernel}
        void main(){gl_FragColor=resolveEdges(texture2D(image,at));}
      `,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      toneMapped: false,
    });
    const screen = new T.Mesh(geometry, material);
    screen.frustumCulled = false;
    stage.add(screen);
    return {
      draw(view) {
        if (!frame(view)) return;
        const w = context.drawingBufferWidth,
          h = context.drawingBufferHeight;
        if (!w || !h) return;
        if (w !== image.value?.image.width || h !== image.value?.image.height) {
          image.value?.dispose();
          image.value = new T.FramebufferTexture(w, h);
          px.set(1 / w, 1 / h);
        }
        gl.copyFramebufferToTexture(image.value);
        const clear = gl.autoClear;
        gl.autoClear = false;
        try {
          gl.render(stage, camera);
        } finally {
          gl.autoClear = clear;
        }
      },
      dispose() {
        image.value?.dispose();
        geometry.dispose();
        material.dispose();
        stage.clear();
      },
    };
  }
  function resolve(view) {
    const { gl } = view;
    if (gl.getRenderTarget() || gl.getContext().isContextLost()) return;
    if (!flat.has(gl)) flat.set(gl, copyPass(gl));
    flat.get(gl)?.draw(view);
  }
  function release(gl) {
    flat.get(gl)?.dispose();
    flat.delete(gl);
  }
  return { kernel, resolve, release };
})();
