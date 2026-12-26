"use strict";
// Material response for the three courts. grid.y is -world.z. Project
// reflections from the real camera so armour, enemies and spell effects
// stay attached to their sources. The view is never flipped on screen.
Art.paving=(()=>{
  const {T}=Art;
  const header=`
    uniform float coat,seconds;
    uniform sampler2D reflectedScene;
    uniform mat4 reflectionProjection;
    vec2 rainHash(vec2 p) {
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1099,.1241));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.xx+p3.yz)*p3.zy);
    }
    // One drop per cell. The wake dies before reaching the boundary.
    vec2 wake(vec2 p, float t) {
      vec2 n=rainHash(floor(p));
      vec2 v=fract(p)-.5-(n-.5)*.29;
      float k=fract(n.x*7.59+n.y*4.9+t*(.63+.84*n.y));
      float r=length(v);
      float d=r-.339*k;
      float wave=sin(d*112.)*exp2(-68.*abs(d));
      return wave*v/max(.017,r)*smoothstep(0.,.04,k)*(1.-smoothstep(.31,.97,k));
    }
  `;
  const layer=`
    if(coat>.01){
      vec4 pos=reflectionProjection*vec4(grid.x,0.,-grid.y,1.);
      vec2 st=pos.xy/pos.w*.5+.5;
      vec3 gaze=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      float slope=1.-abs(dot(gaze,normal));
      float edge=pow(max(slope,0.),3.);
      float reliefGrad=dot(base,vec3(.3,.52,.18))-.057;
      vec2 grit=clamp(vec2(dFdx(reliefGrad),dFdy(reliefGrad)),-.15,.15);
      float distUv=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
      float mask=smoothstep(.0,.03,distUv);
      vec2 offset=grit*.057;
      float gloss=0.;
      float rough=0.;
      vec3 tint=vec3(1.);
      #if BIOME == 1
        // Water settles in the lower patches of moss, away from raised brass.
        float basin=.42+.22*cos(2.06*grid.y+sin(grid.x*3.67))+
          .26*cos(grid.x*1.27+1.32*cos(grid.y*1.28))-.43*reliefGrad;
        float wet=smoothstep(.44,.626,basin+noise*.091);
        vec2 ripple=wake(grid*.72,seconds*.71)+wake(grid*.994+.87,seconds*.477)*.46;
        offset+=vec2(ripple.x,-ripple.y)*.006;
        float sparkle=pow(length(ripple),1.331)*wet;
        outgoingLight+=vec3(.12,.234,.191)*sparkle;
        gloss=(.062+.63*edge)*(.29+.884*wet);
        rough=1.3-.89*wet;
        tint=vec3(.762,.914,.944);
      #elif BIOME == 2
        // The lower iron is blackened. Light breaks through at the joints.
        float breathing=.66+.17*sin(seconds*1.34-grid.x*.9)+
          .17*sin(seconds*1.8+grid.y*.93+grid.x*.38);
        float seamHeat=clamp(max(0.,lava.r-lava.g*1.43)*1.954,0.,1.);
        outgoingLight+=vec3(.46,.082,.019)*seamHeat*breathing*(.09+.86*hot);
        gloss=(.041+.38*edge)*smoothstep(.008,.124,reliefGrad+.063);
        rough=1.32;
        tint=vec3(.97,.724,.613);
      #elif BIOME == 4
        // A polished volcanic glass plate. Metal seams are masked below.
        gloss=.261+.571*edge;
        rough=.21+.81*joint;
        tint=mix(vec3(.798,.876,.941),sqrt(stoneLight),.14);
        offset*=.261;
      #else
        // Bare ice is a sharp mirror. Frost scatters the reflection.
        float frostLine=smoothstep(.082,.313,frost.r*.578+snow.g*.194+.111*crust);
        gloss=(.142+.675*edge)*(1.-frostLine*.978);
        offset*=.58;
        rough=.075+frostLine*1.93;
        tint=vec3(.749,.912,.994);
      #endif
      gloss*=mix(1.,.23,clamp(metal+.9*enamel,0.,1.));
      vec3 coatLight=texture2D(reflectedScene,clamp(st+offset,.001,.999),rough).rgb*tint;
      outgoingLight=mix(outgoingLight,coatLight,mask*gloss);
    }
    #include <opaque_fragment>
  `;
  function attach(ground){
    const m=ground.material;
    const shade=m.onBeforeCompile;
    const u={
      coat:{value:0},seconds:{value:0},
      reflectedScene:{value:null},
      reflectionProjection:{value:new T.Matrix4()}
    };
    m.onBeforeCompile=(shader,gl)=>{
      shade(shader,gl);
      Object.assign(shader.uniforms,u);
      shader.fragmentShader=header+shader.fragmentShader.replace("#include <opaque_fragment>",layer);
    };
    let target=null;
    let mirror=null;
    const size=new T.Vector2();
    const dir=new T.Vector3();
    function dispose(){
      u.coat.value=0;
      u.reflectedScene.value=null;
      if(target) target.dispose();
      target=mirror=null;
    }
    m.addEventListener("dispose",dispose);
    function reflect(view,cam){
      const gl=view.gl;
      const dest=gl.getRenderTarget();
      const active=cam.isPerspectiveCamera||!!dest;
      if(!active||view.quality!=="fine"||!ground.visible||!view.landscape.visible||cam.position.y<.04){
        u.coat.value=0;
        return;
      }
      if(!target) {
        target=new T.WebGLRenderTarget(1,1,{
          colorSpace:T.SRGBColorSpace,
          generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
        });
        u.reflectedScene.value=target.texture;
      }
      if(!mirror||mirror.type!==cam.type)mirror=cam.clone();
      if(dest) size.set(dest.width,dest.height);
      else gl.getDrawingBufferSize(size);
      const allowance=dest?2304000:view.software?300000:1098000;
      const ratio=Math.min(dest ? .69 : .63,Math.sqrt(allowance/size.x/size.y));
      target.setSize(Math.max(1,Math.ceil(size.x*ratio)),Math.max(1,Math.ceil(size.y*ratio)));
      cam.updateMatrixWorld();
      mirror.copy(cam,false);
      mirror.position.y*=-1;
      cam.getWorldDirection(dir);
      dir.y*=-1;
      mirror.up.setFromMatrixColumn(cam.matrixWorld,1);
      mirror.up.y*=-1;
      mirror.lookAt(dir.add(mirror.position));
      mirror.updateMatrixWorld();
      u.reflectionProjection.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const {autoUpdate,needsUpdate}=gl.shadowMap;
      const hidden=[ground,view.ring,view.weather,view.silhouette,...(ground.userData.excludeFromMirror||[])].filter(o=>o?.visible);
      try{
        for(const o of hidden)o.visible=false;
        gl.shadowMap.autoUpdate=false;
        gl.setRenderTarget(target);
        gl.render(view.scene,mirror);
      } finally{
        gl.setRenderTarget(dest);
        for(const o of hidden)o.visible=true;
        gl.shadowMap.autoUpdate=autoUpdate;
        gl.shadowMap.needsUpdate=needsUpdate;
      }
      u.seconds.value=view.t;
      u.coat.value=1;
    }
    return {dispose,reflect};
  }
  return {attach};
})();
