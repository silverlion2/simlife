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
    #include <packing>
    uniform sampler2D keyDepth;
    uniform mat4 viewToKey;
    uniform vec4 altitude;
    uniform vec3 toSun;
    uniform float airWeight;
    // Integrate a low layer of air along the *visible* segment of a ray.
    // A trunk, roof or person in the real directional shadow map can block
    // the light. The hero in the foreground also terminates the ray early.
    // The orthographic map has parallel rays with separate origins.
    vec2 aerial(vec3 p) {
      if(airWeight<=0.)return vec2(0.);
      vec3 eye=vec3(p.xy*(1.-perspect),0.);
      vec3 beam=p-eye;
      float lengthM=max(.001,length(beam));
      if(lengthM<1.82 || lengthM>110.)return vec2(0.);
      beam/=lengthM;
      // Restrict the integration to a short reach of the moving light
      // volume. Above a flying scout there is no ground mist to scatter.
      float rise=dot(altitude.xyz,beam);
      float startHeight=dot(altitude,vec4(eye,1.));
      float low=rise<-.015?max(0.,(startHeight-11.5)/max(.015,-rise)):0.;
      float high=min(lengthM,low+36.);
      if(high<=low)return vec2(0.);
      float stride=(high-low)/float(AIR_SAMPLES);
      float offset=.075+.85*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 origin=(viewToKey*vec4(eye,1.)).xyz;
      vec3 delta=mat3(viewToKey)*beam;
      float lit=0., column=0.;
      for(int i=0;i<AIR_SAMPLES;i++){
        float t=low+(float(i)+offset)*stride;
        float y=startHeight+rise*t;
        float density=1.-smoothstep(1.07,11.5,y);
        density*=smoothstep(.35,3.81,t);
        vec3 q=origin+t*delta;
        vec3 inside=.5-abs(q-.5);
        float weight=density*smoothstep(.012,.134,min(min(inside.x,inside.y),inside.z));
        float hit=unpackRGBAToDepth(texture2D(keyDepth,clamp(q.xy,0.,1.)));
        lit+=weight*smoothstep(-.00031,.00183,hit-q.z);
        column+=weight;
      }
      float mu=clamp(dot(beam,toSun),0.,1.);
      float silver=mu*mu;silver*=silver;
      float forward=.14+.81*silver+1.37*pow(silver,4.);
      float fade=airWeight*(1.-smoothstep(51.,86.,lengthM));
      return fade*vec2(forward*lit*stride*.00337,column*stride*.00365);
    }

    vec3 slope(vec3 p, vec2 st, vec2 delta) {
      vec3 a=p-unproject(st-delta), b=unproject(st+delta)-p;
      return abs(a.z)<abs(b.z) ? a : b;
    }
    void main() {
      vec2 st = (floor(at/px)+.5)*px;
      vec3 p = unproject(st);
      float dist = -p.z;
      if(texture2D(depthMap,st).r>.99999 || dist>72.) {
        gl_FragColor=vec4(0.,dist,0.,0.);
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
      gl_FragColor=vec4(value/float(SPOKES),dist,aerial(p));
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
    uniform vec3 skyTint,keyTint;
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
    vec3 obscurance() {
      float here=-unproject(at).z;
      vec4 sums=vec4(0.);
      float dz=.028+.0023*here;
      vec2 cell=at/low-.5;
      vec2 center=floor(cell+.5);
      vec2 delta=center-cell;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 off=vec2(float(x),float(y));
        vec4 texel=texture2D(shade,(center+off+.5)*low);
        float edge=(texel.g-here)/dz;
        vec2 fade=delta+off;
        float w=exp2(-.867*dot(fade,fade))/(1.+edge*edge);
        sums+=vec4(texel.rba,1.)*w;
      }
      return smoothstep(0.,.05,sums.w)*sums.xyz/max(.00001,sums.w);
    }
    vec3 glowAt(sampler2D layer,vec2 d) {
      vec2 a=d*vec2(1.,-1.);
      return .25*(texture2D(layer,at-d).rgb+texture2D(layer,at+d).rgb+
                  texture2D(layer,at-a).rgb+texture2D(layer,at+a).rgb);
    }
    void main() {
      vec3 c=portrait(resolveEdges(texture2D(image,at)).rgb);
      vec3 ground=obscurance();
      float occlusion=min(.53,ground.x*contact);
      c*=1.-occlusion*vec3(1.,.956,.874);
      vec3 scatter=glowAt(fringe,px*2.41)*.344+
                   glowAt(halo,px*5.73)*.371+
                   glowAt(veil,px*11.41)*.433;
      // The extra transmittance is tiny close to the player. The
      // existing warning shapes and emissive armour retain their hues.
      c=mix(c,skyTint,clamp(ground.z,0.,.096));
      c+=keyTint*min(.156,ground.y);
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
        format:T.RGBAFormat,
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
    const ao=program(occlude,{
      ...common,focal:1,perspect:1,keyDepth:null,airWeight:0,
      viewToKey:new T.Matrix4(),altitude:new T.Vector4(),toSun:new T.Vector3()
    },{SPOKES:fine?14:8,AIR_SAMPLES:fine?16:9});
    const extract=program(reduce,{image:frame.texture,stride:new T.Vector2()},{FIRST:1});
    const blur=program(reduce,{image:null,stride:new T.Vector2()});
    const finish=program(compose,{
      ...common,image:frame.texture,shade:shade.texture,low:new T.Vector2(),
      fringe:levels[0].texture,halo:levels[1].texture,veil:levels[2].texture,
      glow:.193,contact:2.34,focus:0,skyTint:new T.Color(),keyTint:new T.Color()
    });
    const mesh=new T.Mesh(geometry,finish);
    mesh.frustumCulled=false;
    scene.add(mesh);
    function paint(pass,out) {
      mesh.material=pass;
      gl.setRenderTarget(out);
      gl.render(scene,camera);
    }
    function illuminate(view,world,eye){
      const air=ao.uniforms;
      air.airWeight.value=0;
      air.keyDepth.value=null;
      const sun=view.sun;
      if(world!==view.scene || !world.fog || !sun?.castShadow || !sun.shadow.map ||
         !gl.shadowMap?.enabled || !view.game || view.south || view.parley)return;
      const {range,town}=view.game;
      if(!range&&!town)return;
      const m=eye.matrixWorld.elements;
      air.viewToKey.value.multiplyMatrices(sun.shadow.matrix,eye.matrixWorld);
      air.altitude.value.set(m[1],m[5],m[9],m[13]);
      air.toSun.value.subVectors(sun.position,sun.target.position).transformDirection(eye.matrixWorldInverse);
      air.airWeight.value=range ? (range.scout ? .76 : 1) : (view.mood===2 ? .42 : .71);
      air.keyDepth.value=sun.shadow.map.texture;
      finish.uniforms.keyTint.value.copy(sun.color).multiplyScalar(Math.min(1.22,sun.intensity*.54));
      finish.uniforms.skyTint.value.copy(world.fog.color).multiplyScalar(.83);
    }
    function draw(view,world,eye,w,h,focus=0) {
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
        const water=world===view.scene && view.rangeGround?.userData.highlands?.water;
        if(water)water.reflect(view,eye,w,h);
        gl.setRenderTarget(frame);
        gl.render(world,eye);
        illuminate(view,world,eye);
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
    if(view.game?.range && scene===view.scene && view.rangeGround?.userData.highlands?.altitude)
      return Art.hills.render(view,camera,()=>shadeScene(view,scene,camera));
    return shadeScene(view,scene,camera);
  }
  function shadeScene(view,scene,camera) {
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
      next.draw(view,scene,camera,size.x,size.y,focus);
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
