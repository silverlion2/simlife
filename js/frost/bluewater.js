"use strict";
// One wind sea, two shorter wave trains and cross-channel chop. Long waves
// drive the keel as well as the rendered surface. The outer mesh expands
// with distance so nearby bow waves have substantially more vertices.
Art.bluewater=(()=>{
  const {T}=Art;
  const {sin,cos,min,max,hypot,round}=Math;
  const height=(x,z,t,k=1)=>k*(
    .132*sin(.329*x+.712*z+1.787*t)+
    .104*cos(-.676*x+.357*z-1.494*t)+
    .055*sin(.162*x+1.71*z+2.231*t)+
    .181*sin(-.196*x+.139*z+1.041*t)
  );
  function buoy(p,t,k=1,length=2.1,width=1.06){
    const x=p.x,z=p.z,sa=sin(p.angle),ca=cos(p.angle);
    const bow=height(x+sa*length,z-ca*length,t,k),aft=height(x-sa*length,z+ca*length,t,k);
    const port=height(x-ca*width,z-sa*width,t,k),star=height(x+ca*width,z+sa*width,t,k);
    return {y:(bow+aft+port+star)*.25,pitch:Math.atan2(aft-bow,2*length),
      roll:Math.atan2(port-star,2*width)};
  }
  // Rasterize distance to the actual rock skirts once. White water hugs
  // those skirts at all camera angles and the sand lightens underwater.
  function shoals(map,extent){
    const size=512,field=new Uint8Array(size*size);
    for(const rock of map.rocks){
      const scale=size/(2*extent),cx=rock.x*scale+size/2-.5,cy=rock.z*scale+size/2-.5;
      const span=(rock.r+13)*scale+2;
      const x0=max(0,round(cx-span)),x1=min(size-1,round(cx+span));
      const z0=max(0,round(cy-span)),z1=min(size-1,round(cy+span));
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
        const d=hypot(i-cx,j-cy)/scale-rock.r;
        const n=j*size+i;
        field[n]=max(field[n],min(255,round((13-d)*17)));
      }
    }
    const tex=new T.DataTexture(field,size,size,T.RedFormat);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
    return tex;
  }
  const vertex=`
    uniform vec2 origin;
    uniform float clock,swell,level;
    uniform mat4 mirrorProj;
    varying vec4 st;
    varying vec3 surface,eye;
    varying vec2 slope;
    void main(){
      vec2 p=position.xy+origin;
      float a=.329*p.x+.712*p.y+1.787*clock;
      float b=-.676*p.x+.357*p.y-1.494*clock;
      float c=.162*p.x+1.71*p.y+2.231*clock;
      float d=-.196*p.x+.139*p.y+1.041*clock;
      float h=.132*sin(a)+.104*cos(b)+.055*sin(c)+.181*sin(d);
      slope=swell*(.132*cos(a)*vec2(.329,.712)-.104*sin(b)*vec2(-.676,.357)
        +.055*cos(c)*vec2(.162,1.71)+.181*cos(d)*vec2(-.196,.139));
      surface=vec3(p.x,level+h*swell,p.y);
      eye=cameraPosition-surface;
      st=mirrorProj*vec4(p.x,level,p.y,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
    }
  `;
  const fragment=`
    uniform float clock,swell,extent,haze,flash,hasMirror,level;
    uniform sampler2D noiseMap,coast,reflection;
    uniform vec3 deep,shoal,light,fog,sun;
    uniform vec4 craft;
    uniform vec2 course;
    varying vec4 st;
    varying vec3 surface,eye;
    varying vec2 slope;
    vec2 chop(vec2 p){
      vec2 a=texture2D(noiseMap,p*vec2(.043,.059)+clock*vec2(.014,.019)).rg;
      vec2 b=texture2D(noiseMap,p.yx*vec2(.061,.023)+.16*a-clock*vec2(.017,.009)).rg;
      return (a+b-1.)*.883;
    }
    void main(){
      vec2 p=surface.xz;
      float dist=length(eye);
      vec3 v=normalize(eye);
      vec2 curls=chop(p);
      vec2 detail=chop(3.1*p+curls*.963);
      vec2 s=.71*slope+(.51*curls+.266*detail)*(.632+.49*swell);
      vec3 n=normalize(vec3(-s.x,1.,-s.y));
      float facing=max(.0,dot(n,v));
      float fresnel=.133+.813*pow(1.-facing,4.12);
      vec3 lobe=normalize(sun+v);
      float facet=max(.0,dot(lobe,n));
      float peak=smoothstep(-.153,.389,(surface.y-level)/swell+.17*curls.x);
      float bank=13.-texture2D(coast,.5+p/(2.*extent)).r*15.;
      float edge=bank+2.41*curls.x+.957*detail.y;
      float shallow=(1.-smoothstep(.3,11.6,edge));
      float foam=(1.-smoothstep(-.62,2.27,edge+.526*sin(3.7*edge+clock*2.1)));
      foam*=.38+.72*smoothstep(-.284,.193,curls.y+detail.x);
      float longWave=.5+.5*sin(.245*p.x-.173*p.y+clock*1.1+curls.y*.82);
      vec3 radiance=mix(deep,shoal,.053+.213*peak+.714*shallow+.061*longWave);
      vec3 mirrorSky=mix(fog*.884,shoal+deep,clamp(facing*.794,0.,1.));
      if(hasMirror>.0&&st.w>.0){
        vec2 uv=st.xy/st.w*.5+.5;
        vec2 ripple=s*vec2(.109,.202)*clamp(12./dist,.136,1.);
        float inFrame=smoothstep(.0,.085,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
        vec3 reflected=texture2D(reflection,clamp(uv+ripple,.001,.999)).rgb;
        mirrorSky=mix(mirrorSky,reflected,inFrame);
      }
      vec2 delta=p-craft.xy;
      vec2 ship=vec2(dot(delta,vec2(-course.y,course.x)),dot(delta,course));
      float shape=length(ship/vec2(1.625,3.27));
      float waterline=(1.-smoothstep(.63,1.64,shape+.32*detail.x))*craft.w;
      radiance*=1.-.621*waterline;
      float curl=1.-smoothstep(.179,.925,abs(shape-1.08)*3.37+.36*curls.y);
      foam+=curl*craft.z*craft.w*smoothstep(-2.92,.19,ship.y)*(.457+peak*.53);
      float whitecap=smoothstep(.328,.633,slope.y+.69*curls.x+.66*detail.y);
      foam+=whitecap*(.247+swell*.183)*peak;
      vec3 color=mix(radiance,mirrorSky,fresnel);
      color+=light*(.102*pow(facet,12.)+.511*pow(facet,79.)+2.31*pow(facet,384.));
      color+=light*.129*peak*(1.-facing);
      color=mix(color,light*.536+vec3(.256,.342,.359),clamp(foam,0.,.93));
      color+=flash*.24;
      float far=1.-exp(-haze*haze*dist*dist*.918);
      color=mix(color,fog,far);
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
      #include <colorspace_fragment>
    }
  `;
  function create(view,scene,map,level=0){
    const low=view.software||view.quality==="fast";
    const count=low?108:view.quality==="fine"?268:204;
    const grid=new T.PlaneGeometry(2,2,count,count),a=grid.attributes.position;
    const stretch=x=>x*(36+155*x*x*x*x);
    for(let i=0;i<a.count;i++)a.setXY(i,stretch(a.getX(i)),stretch(a.getY(i)));
    const extent=max(map.x,map.z)+24,mask=shoals(map,extent),chop=Art.waveNoise();
    const target=new T.WebGLRenderTarget(8,8),mirror=new T.PerspectiveCamera(),proj=new T.Matrix4();
    const v=value=>({value});
    const uniforms={
      clock:v(0),level:v(level),swell:v(1),extent:v(extent),haze:v(.019),flash:v(0),hasMirror:v(0),
      deep:v(new T.Color(0x043058)),shoal:v(new T.Color(0x207e87)),fog:v(new T.Color(0x91bbd9)),
      light:v(new T.Color(0xffdda2)),sun:v(new T.Vector3(1,.43,-.72).normalize()),
      origin:v(new T.Vector2()),course:v(new T.Vector2(0,-1)),craft:v(new T.Vector4(0,0,0,0)),
      mirrorProj:v(proj),noiseMap:v(chop),coast:v(mask),reflection:v(target.texture)
    };
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms});
    const sea=new T.Mesh(grid,material);
    sea.frustumCulled=false;
    sea.renderOrder=2;
    material.addEventListener("dispose",()=>{mask.dispose();chop.dispose();target.dispose();});
    scene.add(sea);
    const plane=new T.Plane(),c=new T.Vector4(),q=new T.Vector4(),aim=new T.Vector3();
    function render(cam,still=false){
      uniforms.hasMirror.value=0;
      if(!still&&low)return;
      const {gl}=view;
      const pos=cam.position;
      if(pos.y<level+.2)return;
      mirror.position.set(pos.x,2*level-pos.y,pos.z);
      cam.getWorldDirection(aim);
      mirror.lookAt(aim.set(aim.x,-aim.y,aim.z).add(mirror.position));
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(cam.projectionMatrix);
      plane.normal.set(0,1,0);plane.constant=-level+.054;
      plane.applyMatrix4(mirror.matrixWorldInverse);
      c.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
      const a=mirror.projectionMatrix.elements;
      q.set((Math.sign(c.x)+a[8])/a[0],(Math.sign(c.y)+a[9])/a[5],-1,(1+a[10])/a[14]);
      if(c.dot(q)<=.002)return;
      c.multiplyScalar(2/c.dot(q));
      a[2]=c.x;a[6]=c.y;a[10]=c.z+1;a[14]=c.w;
      proj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const width=still?min(view.w,1536):min(view.quality==="fine"?1098:790,Math.ceil(view.w*.587));
      target.setSize(width,max(1,round(width/cam.aspect)));
      const {autoUpdate,needsUpdate}=gl.shadowMap;
      const before=gl.getRenderTarget();
      try{
        gl.shadowMap.autoUpdate=gl.shadowMap.needsUpdate=false;
        gl.setRenderTarget(target);sea.visible=false;
        gl.render(scene,mirror);
        uniforms.hasMirror.value=1;
      }finally{
        sea.visible=true;
        gl.setRenderTarget(before);
        gl.shadowMap.autoUpdate=autoUpdate;gl.shadowMap.needsUpdate=needsUpdate;
      }
    }
    function update(t,mood,b=null){
      const u=uniforms;
      u.clock.value=t;
      u.haze.value=mood.haze;u.swell.value=mood.swell;
      u.deep.value.set(mood.deep);u.shoal.value.set(mood.shoal);u.light.value.copy(mood.light);
      u.fog.value.copy(scene.fog.color);
      u.sun.value.copy(mood.sun);
      u.flash.value=mood.flash;
      if(b){
        u.origin.value.set(b.x,b.z);
        u.course.value.set(sin(b.angle),-cos(b.angle));
        u.craft.value.set(b.x,b.z,min(1,b.speed*.154),1);
      }
    }
    return {sea,uniforms,update,render};
  }
  return {create,height,buoy,shoals};
})();
