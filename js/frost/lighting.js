"use strict";
// A single renderer owns the scene depth, highlight pyramid and obscurance
// buffers. Keep UI, labels, the aiming reticle and damage numbers out of them.
Art.lighting = (() => {
  const { T } = Art;
  const vertexShader = `
    varying vec2 at;
    void main() {
      at=position.xy*.5+.5;
      gl_Position=vec4(position.xy,0.,1.);
    }`;
  const depth = `
    varying vec2 at;
    uniform sampler2D depthMap;
    uniform vec2 px;
    uniform mat4 cameraInverse;
    vec3 unproject(vec2 uv) {
      float d=texture2D(depthMap,uv).x;
      vec4 p=cameraInverse*vec4(uv*2.-1.,d*2.-1.,1.);
      return p.xyz/p.w;
    }`;
  // Recover normals from the shorter of the two adjacent depth slopes.
  // A cliff edge or a sword crossing the far wall must not slope into it.
  // All distances (including the bias for thin filigree) are in metres.
  const occlude = depth + `
    uniform float focal, perspect;
    vec3 slope(vec3 p, vec2 st, vec2 delta) {
      vec3 a=p-unproject(st-delta), b=unproject(st+delta)-p;
      return abs(a.z)<abs(b.z) ? a : b;
    }
    void main() {
      vec2 st = (floor(at/px)+.5)*px;
      vec3 p = unproject(st);
      float dist = -p.z;
      if(texture2D(depthMap,st).r>.99999 || dist>72.) {
        gl_FragColor=vec4(0., dist, 0., 1.);
        return;
      }
      vec3 v=slope(p,st,vec2(px.x,0.));
      vec3 w=slope(p,st,vec2(0.,px.y));
      vec3 n=cross(v,w);
      n *= inversesqrt(max(1.e-20,dot(n,n)));
      // Keep the kernel stable under pans. A four-by-four interleave
      // prevents the single-sample spokes from turning into dark rings.
      vec2 cell=mod(floor(gl_FragCoord.xy),4.);
      float a=dot(cell,vec2(2.30882,3.9938));
      vec2 orbit=vec2(cos(a),sin(a));
      float scale=mix(1.,dist,perspect)/focal;
      float radius=clamp(.64/scale, 2.75, 108.);
      float lift=max(.007,.93*scale);
      float value=0.;
      for(int i=0;i<SPOKES;i++) {
        float f=(float(i)+.497)/float(SPOKES);
        vec2 pos=st+orbit*px*(1.15+f*f*radius);
        vec3 v=unproject(clamp(pos,px,1.-px))-p;
        float q=dot(v,v);
        float cosine=(dot(v,n)-lift)*inversesqrt(max(q,.000001));
        float fading=1.-smoothstep(.0012,.466,q);
        value+=clamp(cosine-.075,0.,.78)*fading;
        orbit=mat2(-.737369,.67549,-.67549,-.737369)*orbit;
      }
      gl_FragColor=vec4(value/float(SPOKES),dist,0.,1.);
    }`;
  const reduce = `
    varying vec2 at;
    uniform sampler2D image;
    uniform vec2 stride;
    vec3 tap(vec2 d) {
      vec3 c=clamp(texture2D(image, at+d*stride).rgb,0.,12.);
      #ifdef FIRST
        // Retain amber, blue and red equal-energy sparks. Use a soft
        // threshold for emissive bands which occupy less than one pixel.
        float peak=max(max(c.r,c.b),c.g);
        c*=smoothstep(.5,1.54,peak)*min(1.,3.7/max(peak,.1));
      #endif
      return c;
    }
    void main() {
      vec3 c=4.*tap(vec2(0.));
      c+=2.*(tap(vec2(1.,0.))+tap(vec2(0.,1.))+tap(vec2(-1.,0.))+tap(vec2(0.,-1.)));
      c+=tap(vec2(1.,1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(-1.,-1.));
      gl_FragColor=vec4(c/16.,1.);
    }`;
  const compose = depth + `
    uniform sampler2D image,shade,fringe,halo,veil;
    uniform vec2 low;
    uniform float glow,contact,focus;
    ${Art.antialias.kernel}
    // Focus in metres for conversations and solo field portraits.
    // Nearby player-facing surfaces must not bleed into the sky.
    vec3 portrait(vec3 here) {
      if (focus<=0.) return here;
      float farZ=-unproject(at).z;
      float amount=smoothstep(0.29,2.75,farZ-focus);
      if(amount<.001) return here;
      vec2 ray=vec2(1.,0.);
      mat2 twist=mat2(-.73737,.67549,-.67549,-.73737);
      vec3 sum=here;
      float mass=1.;
      for(int k=0;k<14;k++) {
        ray=twist*ray;
        float radius=sqrt((float(k)+.5)/14.)*.00416*amount;
        vec2 uv=at+ray*radius*vec2(px.x/px.y,1.);
        float valid=smoothstep(.14,.92,-unproject(uv).z-focus);
        sum+=texture2D(image,uv).rgb*valid;
        mass+=valid;
      }
      return sum/mass*mix(vec3(1.),vec3(.798,.829,.879),amount);
    }
    float obscurance() {
      float here=-unproject(at).z;
      vec2 sums=vec2(0.);
      float dz=.028+.0023*here;
      vec2 cell=at/low-.5;
      vec2 center=floor(cell+.5);
      vec2 delta=center-cell;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 off=vec2(float(x),float(y));
        vec2 texel=texture2D(shade,(center+off+.5)*low).rg;
        float edge=(texel.g-here)/dz;
        vec2 fade=delta+off;
        float w=exp2(-.867*dot(fade,fade))/(1.+edge*edge);
        sums+=vec2(texel.r,1.)*w;
      }
      return smoothstep(0.,.05,sums.y)*sums.x/max(.00001,sums.y);
    }
    vec3 glowAt(sampler2D layer,vec2 d) {
      vec2 a=d*vec2(1.,-1.);
      return .25*(texture2D(layer,at-d).rgb+texture2D(layer,at+d).rgb+
                  texture2D(layer,at-a).rgb+texture2D(layer,at+a).rgb);
    }
    void main() {
      vec3 c=portrait(resolveEdges(texture2D(image,at)).rgb);
      float occlusion=min(.53,obscurance()*contact);
      c*=1.-occlusion*vec3(1.,.956,.874);
      vec3 scatter=glowAt(fringe,px*2.41)*.344+
                   glowAt(halo,px*5.73)*.371+
                   glowAt(veil,px*11.41)*.433;
      c+=glow*scatter;
      // The shoulder leaves the midtones intact. Preserve detail on
      // hot metal without dimming a warning painted on the arena floor.
      vec3 v=max(vec3(0.),c-.612);
      c=min(c,vec3(.612))+.388*(1.-exp(-v/.388));
      vec2 uv=at*2.-1.;
      c*=1.-.076*smoothstep(.63,1.96,dot(uv,uv));
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`;

  // Exporting a 4K image should not allocate another set of 4K targets
  // for subsequent live frames. All resources are tied to one GL context.
  function pipeline(gl,fine) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
    const camera = new T.Camera();
    const scene = new T.Scene();
    const targets = [];
    const passes = [];
    const half = T.HalfFloatType;
    const shrink = fine ? 2:3;
    const pixels = new T.Vector2();
    const inverse = new T.Matrix4();
    const frame = new T.WebGLRenderTarget(1,1,{
      type:half,
      depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
      depthBuffer:true,
      // At fine quality the game already renders above display resolution.
      // Keep the memory budget bounded when the drawing buffer is large.
      samples:0
    });
    targets.push(frame);
    function buffer(divisor,contact=false) {
      const target=new T.WebGLRenderTarget(1,1,{
        type:half,depthBuffer:false,
        format:contact ? T.RGFormat : T.RGBAFormat,
        minFilter:contact ? T.NearestFilter:T.LinearFilter,
        magFilter:contact ? T.NearestFilter:T.LinearFilter
      });
      target.userData={divisor};
      targets.push(target);
      return target;
    }
    const shade=buffer(shrink,true);
    const levels=[4,8,16].map(n=>buffer(n));
    function program(fragmentShader,fields,defines={}) {
      const uniforms={};
      for(const [key,value] of Object.entries(fields))uniforms[key]={value};
      const mat=new T.ShaderMaterial({
        defines,uniforms,vertexShader,fragmentShader,
        depthTest:false,depthWrite:false,toneMapped:false
      });
      passes.push(mat);
      return mat;
    }
    const common={px:pixels,depthMap:frame.depthTexture,cameraInverse:inverse};
    const ao=program(occlude,{...common,focal:1,perspect:1},{SPOKES:fine?14:8});
    const extract=program(reduce,{image:frame.texture,stride:new T.Vector2()},{FIRST:1});
    const blur=program(reduce,{image:null,stride:new T.Vector2()});
    const finish=program(compose,{
      ...common,image:frame.texture,shade:shade.texture,low:new T.Vector2(),
      fringe:levels[0].texture,halo:levels[1].texture,veil:levels[2].texture,
      glow:.193,contact:2.34,focus:0
    });
    const mesh=new T.Mesh(geometry,finish);
    mesh.frustumCulled=false;
    scene.add(mesh);
    function paint(pass,out) {
      mesh.material=pass;
      gl.setRenderTarget(out);
      gl.render(scene,camera);
    }
    function draw(world,eye,w,h,focus=0) {
      finish.uniforms.focus.value=focus;
      for(const rt of targets) {
        const d=rt.userData?.divisor||1;
        rt.setSize(Math.max(1,Math.ceil(w/d)),Math.max(1,Math.ceil(h/d)));
      }
      pixels.set(1/w,1/h);
      inverse.copy(eye.projectionMatrixInverse);
      ao.uniforms.focal.value=Math.abs(eye.projectionMatrix.elements[5])*h*.5;
      ao.uniforms.perspect.value=eye.isPerspectiveCamera?1:0;
      finish.uniforms.low.value.set(1/shade.width,1/shade.height);
      const dest=gl.getRenderTarget();
      try{
        gl.setRenderTarget(frame);
        gl.render(world,eye);
        paint(ao,shade);
        for (let i=0;i<3;i++){
          const src=levels[i-1]||frame;
          const mat=i?blur:extract;
          mat.uniforms.image.value=src.texture;
          const width=i?1.181:1.396;
          mat.uniforms.stride.value.set(width/src.width,width/src.height);
          paint(mat,levels[i]);
        }
        paint(finish,dest);
      }finally{
        if(gl.getRenderTarget()!==dest)gl.setRenderTarget(dest);
      }
    }
    function dispose(){
      for(const pass of passes)pass.dispose();
      geometry.dispose();
      for(const rt of targets)rt.dispose();
      scene.clear();
    }
    return {draw,dispose,fine};
  }
  const cache = new WeakMap();
  const unavailable = new WeakSet();
  function release(view) {
    Art.antialias.release(view.gl);
    const last=cache.get(view.gl);
    if(last) {
      last.dispose();
      cache.delete(view.gl);
    }
  }
  function enabled(view) {
    if(view.quality==="fast" || (view.software && view.quality!=="fine"))return false;
    const gl=view.gl;
    return !unavailable.has(gl)&&!!gl.extensions?.has("EXT_color_buffer_float");
  }
  const size=new T.Vector2();
  function render(view, scene,camera) {
    const {gl}=view;
    if(!enabled(view))return gl.render(scene,camera);
    const dest=gl.getRenderTarget();
    if(dest)size.set(dest.width,dest.height);
    else gl.getDrawingBufferSize(size);
    if(!size.x||!size.y)return;
    const fine=view.quality==="fine";
    let next=cache.get(gl);
    try{
      if(next && next.fine!==fine) {
        release(view);
        next=null;
      }
      if(!next) {
        next=pipeline(gl,fine);
        cache.set(gl,next);
      }
      if(scene===view.scene)view.paving?.reflect(view,camera);
      const focus = view.parley?.camera === camera
        ? (view.parley.exhibit >= 0 ? 2.37 : 1.84)
        : view.frozen?.solo && scene === view.scene && camera === view.camera
          ? view.frozen.radius + Math.min(1.4, 0.56 * view.frozen.r)
          : 0;
      next.draw(scene,camera,size.x,size.y,focus);
    } catch(err) {
      release(view);
      if(gl.getContext().isContextLost())return;
      view.paving?.dispose();
      unavailable.add(gl);
      console.warn("霜港已切换到常规光照",err);
      gl.render(scene,camera);
    } finally {
      if(dest) release(view);
    }
  }
  return {enabled,release,render};
})();
