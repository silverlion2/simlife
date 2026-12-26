"use strict";
// A short stretch of open ocean for the departure. Reflection is drawn
// with the real camera mirrored about sea level, then projected back onto
// the displaced surface. The normal follows both the swell and the chop.
Art.openwater=(()=>{
  const {T}=Art;
  const vertex=`
    uniform float time;
    varying vec3 ray,at;
    varying vec4 lookup;
    varying vec2 swell;
    uniform mat4 reflected;
    void main(){
      vec2 p=position.xy;
      p.y=-p.y-26.;
      float t=time;
      float a=dot(p,vec2(.681,1.132))+t*1.859;
      float b=dot(p,vec2(-1.082,.672))-t*1.678;
      float c=dot(p,vec2(.14,2.67))+t*2.22;
      float h=.111*sin(a)+.078*cos(b)+.038*sin(c);
      vec3 pt=vec3(p.x,h,p.y);
      swell=.111*cos(a)*vec2(.681,1.132)-.078*sin(b)*vec2(-1.082,.672)+.038*cos(c)*vec2(.14,2.67);
      vec4 planePoint=vec4(p.x,0.,p.y,1.);
      lookup=reflected*planePoint;
      at=pt;
      ray=cameraPosition-pt;
      gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }
  `;
  const fragment=`
    uniform sampler2D chop,mirror;
    uniform vec2 track;
    uniform float time,freedom;
    varying vec3 ray,at;
    varying vec4 lookup;
    varying vec2 swell;
    vec2 water(vec2 p) {
      vec2 a=texture2D(chop,p*vec2(.071,.114)+time*vec2(.017,.023)).rg-.5;
      vec2 b=texture2D(chop,p.yx*vec2(.117,.081)+.21*a-time*vec2(.049,.026)).rg-.5;
      return a*.791+b*.772;
    }
    void main(){
      vec2 p=at.xz;
      float dist=length(ray);
      vec2 slope=.397*swell;
      vec2 curl=water(p);
      slope+=curl*.471+water(p*3.29+curl*.538)*.174;
      vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 eye=normalize(ray);
      vec3 reflectedEye=reflect(-eye,n);
      float c=clamp(dot(n,eye),0.,1.);
      float fresnel=.137+.811*pow(1.-c,3.7);
      vec2 st=lookup.xy/lookup.w*.5+.5;
      vec2 offset=slope*vec2(.087,.317)*smoothstep(.025,.301,st.y);
      vec2 uv=clamp(st+offset,.001,.999);
      vec3 sky=texture2D(mirror,uv).rgb;
      sky+=texture2D(mirror,clamp(uv+.07*offset,.001,.999)).rgb;
      sky*=.5;
      vec3 halfWay=normalize(eye+vec3(.356,.38,-.87));
      float spec=pow(max(.0,dot(halfWay,n)),89.);
      float moon=pow(max(.0,dot(halfWay,n)),413.);
      float peaks=smoothstep(.018,.248,at.y+curl.x*.188);
      vec3 deep=mix(vec3(.003,.014,.039),vec3(.014,.166,.182),peaks*.684);
      vec3 color=mix(deep,sky*vec3(.681,.931,1.),fresnel);
      color+=vec3(.39,.836,.846)*spec*.39+vec3(.67,.916,.811)*moon;
      vec2 wake=(p-track)*vec2(.397,1.039);
      float distanceToEdge=length(wake);
      float trail=smoothstep(1.79,3.99,distanceToEdge)*(1.-smoothstep(4.,5.486,distanceToEdge));
      float ripples=.5+.5*cos(9.*distanceToEdge+curl.y*14.-time*5.872);
      float crest=trail*freedom*(.14+peaks*.61+ripples*.21)*smoothstep(-.38,.41,curl.x);
      color+=crest*vec3(.136,.639,.646);
      color+=vec3(.151,.473,.51)*smoothstep(.297,.371,at.y+curl.y*.361);
      color=mix(color,vec3(.055,.163,.223),smoothstep(28.,71.,dist));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }
  `;
  function create(view,scene) {
    const noise=Art.waveNoise();
    const target=new T.WebGLRenderTarget(640,360);
    const mirror=new T.PerspectiveCamera(), proj=new T.Matrix4();
    const uni={
      chop:{value:noise},mirror:{value:target.texture},time:{value:0},
      reflected:{value:proj},track:{value:new T.Vector2()},freedom:{value:0}
    };
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:uni,side:T.DoubleSide});
    const low=view.quality==="fast"||view.software;
    const n=low?96:224;
    const sea=new T.Mesh(new T.PlaneGeometry(165,102,n,Math.round(n*.817)),material);
    scene.add(sea);
    sea.frustumCulled=false;
    sea.material.addEventListener("dispose",()=>{
      target.dispose();
      noise.dispose();
    });
    const look=new T.Vector3();
    return (t,cam,whale,aim)=>{
      uni.time.value=t;
      uni.track.value.set(whale.x,whale.z);
      uni.freedom.value=Math.min(1,Math.max(0,(7-whale.y)/4.5));
      const width=Math.min(low?446:1024,Math.ceil(view.w*.519));
      const height=Math.floor(width/cam.aspect);
      if(target.width!==width||target.height!==height)target.setSize(width,height);
      mirror.projectionMatrix.copy(cam.projectionMatrix);
      mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      mirror.position.copy(cam.position);
      mirror.position.y*=-1;
      look.copy(aim);
      look.y*=-1;
      mirror.lookAt(look);
      mirror.updateMatrixWorld();
      proj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      sea.visible=false;
      const gl=view.gl, before=gl.getRenderTarget();
      try{
        gl.setRenderTarget(target);
        gl.render(scene,mirror);
      }finally{
        gl.setRenderTarget(before);
        sea.visible=true;
      }
    };
  }
  return {create};
})();
