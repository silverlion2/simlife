"use strict";
// Material response for the three courts. grid.y is -world.z. Project
// reflections from the real camera so armour, enemies and spell effects
// stay attached to their sources. The view is never flipped on screen.
Art.paving=(()=>{
  const {T}=Art;
  // Map metres to the same broad depressions used by the ground shader.
  // A thin film changes the sound and spray, never the grip in the model.
  const wakes=6;
  function depth(x,z){
    const y=-z;
    const noise=.5+.27*Math.sin(x*1.24+Math.sin(y*2.9))+.23*Math.sin(y*.91+Math.sin(x*2.23));
    const level=.42+.22*Math.cos(2.06*y+Math.sin(x*3.67))+
          .26*Math.cos(x*1.27+1.32*Math.cos(y*1.28))+noise*.091;
    const h=Math.max(0,Math.min(1,(level-.457)/.192));
    return h*h*(3-2*h) || 0;
  }
  // Every chord of rain runs on the same world grid as its expanding
  // wave. Use integer cell labels so the vertex and fragment stages
  // agree even when a cold cell falls right on the phase boundary.
  const shower = `
    uniform float seconds;
    uniform float precipitation;
    vec2 sheet(float band){
      return mix(vec2(.72,0.),vec2(.994,.87),band);
    }
    vec4 dropPhase(vec2 cell,float band) {
      ivec2 s=ivec2(cell)+ivec2(32);
      int j=s.x*251+s.y*169+71*s.x*s.y;
      int k=s.x*273+s.y*551+139*s.y*s.y+33*s.x*s.y;
      vec2 n=vec2((j^(k>>3))&1023,(k^(j>>2))&1023)/1024.;
      float rate=mix(.71,.477,band)*(.63+.84*n.y);
      return vec4(.5+(n-.5)*.29,fract(n.x*7.59+n.y*4.9+seconds*rate),rate);
    }
  `;
  const header=shower+`
    uniform float coat;
    uniform sampler2D reflectedScene;
    uniform mat4 reflectionProjection;
    #if BIOME==1
      uniform vec4 soleWaves[${wakes}];
      uniform float wetBed;
      vec2 bootWash(vec2 at) {
        vec2 ripple=vec2(0.);
        for(int i=0;i<${wakes};++i){
          vec4 mark=soleWaves[i];
          float age=seconds-mark.z;
          if(mark.w<=0. || age<0. || age>=.612) continue;
          vec2 relative=at-mark.xy;
          float d2=dot(relative,relative);
          if(d2>1.61) continue;
          float distanceM=sqrt(d2);
          float r=.066+age*(1.23+.357*mark.w-.531*age);
          float advance=distanceM-r;
          float farWave=sin(advance*65.)*exp2(-32.*abs(advance));
          float reverse=sin(advance*47.)*exp2(-24.*abs(advance+.121));
          float fade=(1.-smoothstep(.033,.612,age))*smoothstep(0.,.034,age);
          ripple+=relative/max(.035,distanceM)*(farWave-.39*reverse)*fade*mark.w;
        }
        return ripple;
      }
    #endif
    // One drop per cell. The wake dies before reaching the boundary.
    vec2 wake(vec2 grid,float band) {
      vec2 q=sheet(band);
      vec2 p=grid*q.x+q.y;
      vec4 f=dropPhase(floor(p),band);
      vec2 v=fract(p)-f.xy;
      float r=length(v);
      float d=r-.339*f.z;
      float wave=sin(d*112.)*exp2(-68.*abs(d));
      return wave*v/max(.017,r)*smoothstep(0.,.04,f.z)*(1.-smoothstep(.31,.97,f.z));
    }
  `;
  const layer=`
    #if BIOME == 1
      float basin=.42+.22*cos(2.06*grid.y+sin(grid.x*3.67))+
          .26*cos(grid.x*1.27+1.32*cos(grid.y*1.28))+noise*.091;
      float wet=smoothstep(.457,.649,basin);
      // The same waterline remains visible in a static backdrop or a
      // reduced-effects shot where the mirror pass is disabled.
      vec3 damp=mix(vec3(.96,.978,.991),vec3(.671,.794,.843),wet);
      outgoingLight=mix(outgoingLight,outgoingLight*damp+vec3(.003,.009,.013)*wet,wetBed);
    #endif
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
        float sheen=clamp(wet-.43*reliefGrad,0.,1.);
        vec2 ripple=precipitation*(wake(grid,0.)+.46*wake(grid,1.));
        if(wetBed>.5 && wet>.012 && precipitation>.0)ripple+=bootWash(grid)*wet;
        offset+=vec2(ripple.x,-ripple.y)*.006;
        float sparkle=pow(length(ripple),1.331)*wet;
        outgoingLight+=vec3(.12,.234,.191)*sparkle;
        gloss=(.062+.63*edge)*(.29+.884*sheen);
        rough=1.3-.89*sheen;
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
        #if TIDEMARK
          gloss=mix(.027,.165+.644*edge,wetLevel)*(1.-.72*joint);
          rough+=.857*(1.-wetLevel);
          offset+=grit*.044;
        #endif
      #else
        // Bare ice is a sharp mirror. Frost scatters the reflection.
        float frostLine=smoothstep(.082,.313,frost.r*.578+snow.g*.194+.111*crust);
        gloss=(.142+.675*edge)*(1.-frostLine*.978);
        offset*=.58;
        rough=.075+frostLine*1.93;
        tint=vec3(.749,.912,.994);
      #endif
      #if BIOME != 4
        // A seam scatters its reflection, even where the plate is wet.
        rough+=groove*.81;
        gloss*=1.-.47*groove;
      #endif
      gloss*=mix(1.,.23,clamp(metal+.9*enamel,0.,1.));
      vec3 coatLight=texture2D(reflectedScene,clamp(st+offset,.001,.999),rough).rgb*tint;
      outgoingLight=mix(outgoingLight,coatLight,mask*gloss);
    }
    #include <opaque_fragment>
  `;

  // One instanced batch of short strokes. Width is narrow at play
  // distance and tapers off near the lens. The leading tip reaches y=0
  // exactly when the linked water displacement starts.
  function rain(u){
    const cells=[];
    for(let band=0;band<=1;band++)
      for(let i=-13;i<=13;i++)
        for(let j=-13;j<=13;j++)
          if(Math.hypot(i+.5,j+.5)<=(band?12.9:9.3))cells.push(i,j,band);
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));
    geo.setAttribute("cell",new T.InstancedBufferAttribute(new Float32Array(cells),3));
    geo.setIndex([0,1,2,0,2,3]);
    geo.instanceCount=cells.length/3;
    const film=new T.ShaderMaterial({
      uniforms:{seconds:u.seconds,precipitation:u.precipitation},
      side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
      vertexShader:shower+`
        attribute vec3 cell;
        varying vec2 distanceToTips;
        varying vec4 streak;
        void main(){
          float band=cell.z;
          vec4 f=dropPhase(cell.xy,band);
          vec2 grid=(cell.xy+f.xy-sheet(band).y)/sheet(band).x;
          float radius=length(grid);
          float speed=6.4+7.5*f.w;
          float y=(1.-f.z)*speed/f.w;
          float trail=.042+speed*.012;
          float gust=sin(.91*seconds+grid.y*.43+grid.x*.37);
          vec3 slant=vec3(-.118-.032*gust,1.,.048);
          vec3 p=vec3(grid.x,0.,-grid.y)+slant*(y+position.y*trail);
          vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz;
          vec2 line=(mat3(modelViewMatrix)*slant).xy;
          vec2 side=vec2(line.y,-line.x)/max(.012,length(line));
          eye.xy+=side*position.x*(.0082-.0024*band);
          float alpha=(.38-.123*band)*smoothstep(.0,.045,f.z);
          alpha*=1.-smoothstep(5.6,9.17,y);
          alpha*=smoothstep(1.4,3.72,-eye.z)*(1.-smoothstep(9.49,11.19,radius));
          // A quiet centre keeps the seal, weapon and warning legible.
          alpha*=.512+.488*smoothstep(2.17,6.64,radius);
          float warm=smoothstep(6.2,10.42,radius)*(1.-smoothstep(2.,4.31,y));
          vec3 tone=mix(vec3(.416,.612,.721),vec3(1.,.675,.358),warm);
          distanceToTips=position.xy;
          streak=vec4(tone,alpha*precipitation);
          gl_Position=projectionMatrix*vec4(eye,1.);
        }
      `,
      fragmentShader:`
        varying vec2 distanceToTips;
        varying vec4 streak;
        void main(){
          float along=1.-distanceToTips.y;
          float across=1.-distanceToTips.x*distanceToTips.x;
          gl_FragColor=vec4(streak.rgb,streak.a*along*across);
          #include <colorspace_fragment>
        }
      `,
    });
    const drops=new T.Mesh(geo,film);
    drops.name="Rain on the hospice";
    drops.frustumCulled=false;
    drops.userData.advance=(t,feedback,quality)=>{
      drops.visible=feedback!==0&&quality!=="fast";
      u.precipitation.value=+drops.visible;
      u.seconds.value=t;
    };
    return drops;
  }
  function attach(ground){
    const m=ground.material;
    const shade=m.onBeforeCompile;
    // The player's two recent landings have their own slots. A pack of
    // guards can displace each other's oldest wake but not the player's.
    const marks=Array.from({length:wakes},()=>new T.Vector4(0,0,-2,0));
    let own=0, other=0;
    function disturb(x,z,time,force,hero){
      if(!u.wetBed.value || !(force>0) || !Number.isFinite(time+x+z+force))return;
      const i=hero ? own++ % 2 : 2+(other++ % (wakes-2));
      marks[i].set(x,-z,time,Math.min(1.72,force));
    }
    const u={
      coat:{value:0},seconds:{value:0},precipitation:{value:0},
      wetBed:{value:0},soleWaves:{value:marks},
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
    return {
      dispose,reflect,disturb,
      depth:(x,z)=>u.wetBed.value ? depth(x,z) : 0,
      rain(){
        u.wetBed.value=1;
        return rain(u);
      }
    };
  }
  return {attach};
})();
